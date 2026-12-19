// Round 64: privacy metadata cleaning + voice enhancement DSP.
//
// Pure functions only (no DOM, no imports) so Node tests exercise the
// exact code the browser handlers run. Lazy-loaded from the A01/A07/V01
// handlers via createLazyLoader; never on the studio-open graph.
//
// Privacy framing, honestly: these helpers remove container metadata
// (tags, location/date boxes) from the user's OWN files before sharing.
// They do not remove copyright ownership, watermarks or content ID, and
// must not be used to strip rights information from other people's work.
// Audio/video essence is preserved byte-for-byte where a container strip
// is offered (MP3 frames, WAV data chunk, MP4 mdat); anything we cannot
// strip safely is refused, never faked.

const ascii=(b,o,n)=>{let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(b[o+i]);return s;};
const u32be=(b,o)=>((b[o]<<24)|(b[o+1]<<16)|(b[o+2]<<8)|b[o+3])>>>0;
const u32le=(b,o)=>(b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;
const asBytes=b=>b instanceof Uint8Array?b:new Uint8Array(b);

// ---------------------------------------------------------------- audio
// ID3v2 frame inventory: ids + sizes only (tag VALUES are the user's
// private data; the inventory never echoes them back).
function id3v2Info(b){
  if(b.length<10||ascii(b,0,3)!=='ID3')return null;
  const major=b[3],flags=b[5];
  if(major<2||major>4)throw new Error('Unrecognised ID3v2 version; refusing to guess.');
  if([6,7,8,9].some(i=>b[i]&0x80))
    throw new Error('Malformed ID3v2 size (not synchsafe); refusing to strip.');
  const tagSize=((b[6]&0x7f)<<21)|((b[7]&0x7f)<<14)|((b[8]&0x7f)<<7)|(b[9]&0x7f);
  const total=10+tagSize+((flags&0x10)&&major===4?10:0); // v2.4 footer
  if(total>b.length)throw new Error('ID3v2 tag extends past end of file; refusing to strip.');
  const frames=[];let p=10;const end=10+tagSize;
  if(flags&0x40){ // extended header
    if(major===3&&p+4<=end)p+=4+u32be(b,p);
    else if(major===4&&p+4<=end)
      p+=((b[p]&0x7f)<<21)|((b[p+1]&0x7f)<<14)|((b[p+2]&0x7f)<<7)|(b[p+3]&0x7f);
  }
  while(p<end){
    if(major===2){
      if(p+6>end||b[p]===0)break;
      const size=(b[p+3]<<16)|(b[p+4]<<8)|b[p+5];
      if(p+6+size>end)break;
      frames.push({id:ascii(b,p,3),bytes:size});p+=6+size;
    }else{
      if(p+10>end||b[p]===0)break;
      const id=ascii(b,p,4);
      if(!/^[A-Z0-9]{4}$/.test(id))break;
      const size=major===4
        ?((b[p+4]&0x7f)<<21)|((b[p+5]&0x7f)<<14)|((b[p+6]&0x7f)<<7)|(b[p+7]&0x7f)
        :u32be(b,p+4);
      if(p+10+size>end)break;
      frames.push({id,bytes:size});p+=10+size;
    }
  }
  return {major,total,frames,unparsedBytes:Math.max(0,end-p)};
}
function id3v1Info(b){
  if(b.length<128||ascii(b,b.length-128,3)!=='TAG')return null;
  const fields=[['title',3,30],['artist',33,30],['album',63,30],
    ['year',93,4],['comment',97,28],['genre byte',127,1]];
  const present=fields.filter(([,o,n])=>{
    for(let i=0;i<n;i++){const c=b[b.length-128+o+i];if(c>32)return true;}
    return false;}).map(([name])=>name);
  return {total:128,fields:present};
}
function apeInfo(b,endExclusive){
  // APEv2 footer is 32 bytes ending at endExclusive (before any ID3v1).
  const f=endExclusive-32;
  if(f<0||ascii(b,f,8)!=='APETAGEX')return null;
  const size=u32le(b,f+12),flags=u32le(b,f+20);
  const total=size+((flags&(1<<29))?32:0); // size includes footer, not header
  if(size<32||total>endExclusive)
    throw new Error('Malformed APEv2 tag size; refusing to strip.');
  return {total,start:endExclusive-total};
}
const WAV_KEEP=new Set(['fmt ','data','fact','ds64','cue ','plst','smpl','inst','acid','wavl','slnt']);
function wavChunks(b){
  if(b.length<12||ascii(b,0,4)!=='RIFF'||ascii(b,8,4)!=='WAVE')return null;
  const chunks=[];let p=12;
  while(p+8<=b.length){
    const id=ascii(b,p,4),size=u32le(b,p+4),total=8+size+(size%2);
    if(p+total>b.length)
      throw new Error(`WAV chunk "${id.trim()}" extends past end of file; refusing to strip.`);
    chunks.push({id,start:p,size,total});p+=total;
  }
  if(!chunks.some(c=>c.id==='fmt ')||!chunks.some(c=>c.id==='data'))
    throw new Error('WAV file has no fmt/data chunk; refusing to strip.');
  return chunks;
}
function wavInfoSubIds(b,chunk){
  if(chunk.id!=='LIST'||chunk.size<4||ascii(b,chunk.start+8,4)!=='INFO')return [];
  const ids=[];let p=chunk.start+12;const end=chunk.start+8+chunk.size;
  while(p+8<=end){const size=u32le(b,p+4);ids.push(ascii(b,p,4));
    p+=8+size+(size%2);}
  return ids;
}

export function inventoryAudioMetadata(input){
  const b=asBytes(input),findings=[];
  const wav=wavChunks(b);
  if(wav){
    for(const c of wav)if(!WAV_KEEP.has(c.id)){
      const sub=wavInfoSubIds(b,c);
      findings.push({kind:`WAV ${c.id.trim()} chunk`,bytes:c.total,
        detail:sub.length?`INFO fields: ${sub.join(', ')}`:'metadata chunk'});}
    return {format:'wav',findings,checked:'WAV RIFF chunks',
      note:'fmt/data and structural chunks are kept; every other chunk is metadata and is removed by the cleaned copy.'};
  }
  const v2=id3v2Info(b);
  const v1=id3v1Info(b);
  const ape=apeInfo(b,b.length-(v1?128:0));
  if(v2)findings.push({kind:`ID3v2.${v2.major} tag`,bytes:v2.total,
    detail:v2.frames.length
      ?`${v2.frames.length} frame(s): ${v2.frames.map(f=>f.id).join(', ')}`
      :'no readable frames'});
  if(ape)findings.push({kind:'APEv2 tag',bytes:ape.total,detail:'trailing tag'});
  if(v1)findings.push({kind:'ID3v1 tag',bytes:128,
    detail:v1.fields.length?`fields present: ${v1.fields.join(', ')}`:'empty fields'});
  if(v2||v1||ape)return {format:'mp3',findings,
    checked:'ID3v2, APEv2 and ID3v1 tags',
    note:'The cleaned MP3 keeps every audio frame byte-for-byte; only the tags above are removed.'};
  const magic=b.length>=4?ascii(b,0,4):'';
  const known={'fLaC':'FLAC','OggS':'Ogg','FORM':'AIFF'}[magic]
    ||(magic.slice(0,3)==='ID3'?'MP3':null)
    ||(b.length>=8&&ascii(b,4,4)==='ftyp'?'MP4/M4A container':null);
  return {format:'other',findings,checked:'ID3v2, APEv2, ID3v1 and WAV chunks',
    note:known
      ?`${known} tag stripping is not implemented here, so no same-format cleaned copy is offered. The metadata-free WAV re-encode below still works.`
      :'No ID3/APEv2 tag or WAV metadata chunk was found. Other containers are not inspected, so this is not proof the file carries no metadata.'};
}

// Same-format cleaned copy. Returns {supported:false,...} instead of
// an invented file when the container cannot be stripped safely.
export function stripAudioMetadata(input){
  const b=asBytes(input),inv=inventoryAudioMetadata(b);
  if(inv.format==='wav'){
    const chunks=wavChunks(b),kept=chunks.filter(c=>WAV_KEEP.has(c.id));
    const removed=chunks.filter(c=>!WAV_KEEP.has(c.id));
    const body=4+kept.reduce((a,c)=>a+c.total,0);
    const out=new Uint8Array(8+body);let p=0;
    out.set(b.subarray(0,12),0);p=12;
    new DataView(out.buffer).setUint32(4,body,true);
    for(const c of kept){out.set(b.subarray(c.start,c.start+c.total),p);p+=c.total;}
    return {supported:true,format:'wav',bytes:out,
      removed:removed.map(c=>({kind:`WAV ${c.id.trim()} chunk`,bytes:c.total})),
      essencePreserved:true};
  }
  if(inv.format==='mp3'){
    const v2=id3v2Info(b),v1=id3v1Info(b);
    const ape=apeInfo(b,b.length-(v1?128:0));
    const start=v2?v2.total:0;
    const end=ape?ape.start:b.length-(v1?128:0);
    if(end<=start)throw new Error('Nothing but tags in this file; refusing to strip.');
    const removed=[];
    if(v2)removed.push({kind:`ID3v2.${v2.major} tag`,bytes:v2.total});
    if(ape)removed.push({kind:'APEv2 tag',bytes:ape.total});
    if(v1)removed.push({kind:'ID3v1 tag',bytes:128});
    // Slice, never re-encode: audio frames stay byte-identical.
    return {supported:true,format:'mp3',bytes:b.slice(start,end),
      removed,essencePreserved:true};
  }
  return {supported:false,format:inv.format,bytes:null,removed:[],
    reason:inv.note};
}

// ---------------------------------------------------------------- video
const MP4_META=new Set(['udta','meta','uuid']);
const MP4_CONTAINERS=new Set(['moov','trak','mdia','minf','stbl','edts',
  'dinf','mvex','moof','traf','mfra','udta','meta']);
const MP4_TIME_BOXES=new Set(['mvhd','tkhd','mdhd']);
function mp4Boxes(b,start,end,path,out){
  let p=start;
  while(p<end){
    if(p+8>end)throw new Error('Malformed MP4: truncated box header; refusing to strip.');
    let size=u32be(b,p);const type=ascii(b,p+4,4);let header=8;
    if(size===1){ // 64-bit largesize
      if(p+16>end)throw new Error('Malformed MP4: truncated largesize; refusing to strip.');
      const hi=u32be(b,p+8),lo=u32be(b,p+12);
      if(hi>0x1fffff)throw new Error('MP4 box too large to process safely; refusing to strip.');
      size=hi*2**32+lo;header=16;
    }else if(size===0){ // extends to end of parent (only sane for mdat)
      if(type!=='mdat'||path!=='')
        throw new Error(`Malformed MP4: size-0 ${type} box; refusing to strip.`);
      size=end-p;
    }
    if(size<header||p+size>end)
      throw new Error(`Malformed MP4: ${type} box overruns its parent; refusing to strip.`);
    const box={type,start:p,size,header,path:path?`${path}/${type}`:type};
    out.push(box);
    if(MP4_CONTAINERS.has(type)&&!MP4_META.has(type)){
      // meta has 4 bytes of version/flags before children, but meta is
      // removed whole, so only plain containers are recursed into.
      mp4Boxes(b,p+header,p+size,box.path,out);
    }
    p+=size;
  }
  if(p!==end)throw new Error('Malformed MP4: boxes do not tile the file; refusing to strip.');
  return out;
}
function mp4Parse(b){
  if(b.length<16||ascii(b,4,4)!=='ftyp')return null;
  const boxes=mp4Boxes(b,0,b.length,'',[]);
  if(!boxes.some(x=>x.type==='moov')||!boxes.some(x=>x.type==='mdat'))
    throw new Error('MP4 file has no moov/mdat box; refusing to strip.');
  return boxes;
}
function mp4TimeFields(b,box){
  const c=box.start+box.header,version=b[c];
  if(version===1)return [{at:c+4,n:8},{at:c+12,n:8}];
  if(version===0)return [{at:c+4,n:4},{at:c+8,n:4}];
  return [];
}
export function inventoryVideoMetadata(input){
  const b=asBytes(input),boxes=mp4Parse(b);
  if(!boxes)return {format:'other',findings:[],checked:'MP4/MOV boxes',
    note:'Only MP4/MOV (ISO-BMFF) box metadata can be inspected and removed here. WebM/MKV/AVI are not supported, so no cleaned copy is offered for them.'};
  const findings=[];
  for(const box of boxes){
    if(MP4_META.has(box.type))
      findings.push({kind:`${box.type} box`,bytes:box.size,
        detail:`at ${box.path} (tags, location, encoder and similar data live here)`});
    else if(box.type==='free'||box.type==='skip'){
      let nonzero=false;
      for(let i=box.start+box.header;i<box.start+box.size;i++)
        if(b[i]){nonzero=true;break;}
      if(nonzero)findings.push({kind:`${box.type} box payload`,bytes:box.size-box.header,
        detail:'padding box carrying non-zero bytes; payload is zeroed'});
    }else if(MP4_TIME_BOXES.has(box.type)){
      const set=mp4TimeFields(b,box).some(({at,n})=>{
        for(let i=0;i<n;i++)if(b[at+i])return true;return false;});
      if(set)findings.push({kind:`${box.type} creation/modification times`,
        bytes:0,detail:'timestamps are zeroed in the cleaned copy'});
    }
  }
  return {format:'mp4',findings,checked:'MP4/MOV top-level and moov/trak boxes',
    note:'mdat media data is preserved byte-for-byte and chunk offsets are adjusted. Structural boxes (codecs, timing, dimensions) stay, because the file would not play without them.'};
}
export function stripVideoMetadata(input){
  const b=asBytes(input),boxes=mp4Parse(b);
  if(!boxes)return {supported:false,format:'other',bytes:null,removed:[],
    reason:inventoryVideoMetadata(b).note};
  if(boxes.some(x=>x.type==='sidx'))
    throw new Error('Fragmented MP4 with a segment index (sidx) cannot be offset-adjusted safely here; refusing to strip.');
  const removedBoxes=boxes.filter(x=>MP4_META.has(x.type));
  // A metadata box nested inside another removed box is already gone.
  const topRemoved=removedBoxes.filter(x=>!removedBoxes.some(y=>
    y!==x&&x.start>=y.start&&x.start+x.size<=y.start+y.size));
  const ranges=topRemoved.map(x=>[x.start,x.start+x.size]);
  const shiftFor=offset=>{
    let shift=0;
    for(const[s,e]of ranges){
      if(offset>=e)shift-=e-s;
      else if(offset>s)throw new Error('A chunk offset points inside a metadata box; refusing to strip.');
    }
    return shift;
  };
  const byStart=new Map(boxes.map(x=>[x.start,x]));
  const build=(start,end)=>{
    const parts=[];let p=start;
    while(p<end){
      const box=byStart.get(p);
      if(!box)throw new Error('Malformed MP4 structure; refusing to strip.');
      if(MP4_META.has(box.type)){/* dropped */}
      else if(MP4_CONTAINERS.has(box.type)){
        const inner=build(p+box.header,p+box.size);
        const head=b.slice(p,p+box.header);
        const dv=new DataView(head.buffer,head.byteOffset,head.byteLength);
        if(box.header===16){const s=16+inner.length;
          dv.setUint32(8,Math.floor(s/2**32));dv.setUint32(12,s>>>0);}
        else dv.setUint32(0,8+inner.length);
        parts.push(head,inner);
      }else{
        const copy=b.slice(p,p+box.size);
        if(box.type==='free'||box.type==='skip')
          copy.fill(0,box.header);
        else if(MP4_TIME_BOXES.has(box.type))
          for(const{at,n}of mp4TimeFields(b,box))
            copy.fill(0,at-p,at-p+n);
        else if(box.type==='stco'||box.type==='co64'){
          const dv=new DataView(copy.buffer,copy.byteOffset,copy.byteLength);
          const count=u32be(b,p+box.header+4),wide=box.type==='co64';
          if(p+box.header+8+count*(wide?8:4)>p+box.size)
            throw new Error('Malformed chunk-offset table; refusing to strip.');
          for(let i=0;i<count;i++){
            const at=box.header+8+i*(wide?8:4);
            const value=wide?u32be(b,p+at)*2**32+u32be(b,p+at+4):u32be(b,p+at);
            const moved=value+shiftFor(value);
            if(moved<0)throw new Error('Chunk offset would go negative; refusing to strip.');
            if(wide){dv.setUint32(at,Math.floor(moved/2**32));
              dv.setUint32(at+4,moved>>>0);}
            else dv.setUint32(at,moved>>>0);
          }
        }
        parts.push(copy);
      }
      p+=box.size;
    }
    const total=parts.reduce((a,x)=>a+x.length,0),out=new Uint8Array(total);
    let o=0;for(const part of parts){out.set(part,o);o+=part.length;}
    return out;
  };
  const out=build(0,b.length);
  const removed=topRemoved.map(x=>({kind:`${x.type} box`,bytes:x.size}));
  return {supported:true,format:'mp4',bytes:out,removed,
    essencePreserved:true};
}

// ------------------------------------------------------------------ DSP
export function measureChannels(channels){
  let peak=0,sq=0,n=0;
  for(const ch of channels)for(let i=0;i<ch.length;i++){
    const v=Number.isFinite(ch[i])?ch[i]:0;
    if(Math.abs(v)>peak)peak=Math.abs(v);sq+=v*v;n++;}
  const rms=n?Math.sqrt(sq/n):0;
  const db=v=>v>0?20*Math.log10(v):-Infinity;
  return {peak,peakDb:db(peak),rms,rmsDb:db(rms)};
}
// Iterative radix-2 FFT, in place on Float64Arrays.
export function fftInPlace(re,im,inverse=false){
  const n=re.length;
  if(n<2||(n&(n-1)))throw new Error('FFT size must be a power of two.');
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1;
    for(;j&bit;bit>>=1)j^=bit;
    j^=bit;
    if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}
  }
  for(let len=2;len<=n;len<<=1){
    const ang=(inverse?2:-2)*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);
    for(let i=0;i<n;i+=len){
      let cwr=1,cwi=0;
      for(let k=0;k<len/2;k++){
        const a=i+k,b2=a+len/2;
        const vr=re[b2]*cwr-im[b2]*cwi,vi=re[b2]*cwi+im[b2]*cwr;
        re[b2]=re[a]-vr;im[b2]=im[a]-vi;re[a]+=vr;im[a]+=vi;
        const nwr=cwr*wr-cwi*wi;cwi=cwr*wi+cwi*wr;cwr=nwr;
      }
    }
  }
  if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
}
// RBJ biquad coefficients (normalised, a0=1).
export function biquadCoefficients(type,sampleRate,freq,q=0.7071,gainDb=0){
  const w=2*Math.PI*Math.min(Math.max(freq,10),sampleRate*0.45)/sampleRate;
  const alpha=Math.sin(w)/(2*q),cos=Math.cos(w),A=Math.pow(10,gainDb/40);
  let b0,b1,b2,a0,a1,a2;
  if(type==='highpass'){b0=(1+cos)/2;b1=-(1+cos);b2=(1+cos)/2;
    a0=1+alpha;a1=-2*cos;a2=1-alpha;}
  else if(type==='peaking'){b0=1+alpha*A;b1=-2*cos;b2=1-alpha*A;
    a0=1+alpha/A;a1=-2*cos;a2=1-alpha/A;}
  else if(type==='highshelf'){const s=2*Math.sqrt(A)*alpha;
    b0=A*((A+1)+(A-1)*cos+s);b1=-2*A*((A-1)+(A+1)*cos);
    b2=A*((A+1)+(A-1)*cos-s);a0=(A+1)-(A-1)*cos+s;
    a1=2*((A-1)-(A+1)*cos);a2=(A+1)-(A-1)*cos-s;}
  else throw new Error(`Unknown biquad type ${type}.`);
  return {b0:b0/a0,b1:b1/a0,b2:b2/a0,a1:a1/a0,a2:a2/a0};
}
export function applyBiquad(channel,c){
  const out=new Float32Array(channel.length);
  let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<channel.length;i++){
    const x=Number.isFinite(channel[i])?channel[i]:0;
    const y=c.b0*x+c.b1*x1+c.b2*x2-c.a1*y1-c.a2*y2;
    out[i]=y;x2=x1;x1=x;y2=y1;y1=y;
  }
  return out;
}
// STFT spectral noise reduction. The noise profile is measured from the
// quietest frames of THIS recording (no model, no upload): a Wiener-style
// magnitude gain with a floor, smoothed across time and frequency to
// limit musical-noise artefacts. Continuous speech with no pauses makes
// the profile include some voice, so strong settings can thin the voice —
// the UI says so.
export function spectralNoiseReduce(channel,sampleRate,
    {strength='balanced'}={}){
  const presets={gentle:{alpha:1.0,floor:0.18},
    balanced:{alpha:1.7,floor:0.1},strong:{alpha:2.6,floor:0.05}};
  const {alpha,floor}=presets[strength]||presets.balanced;
  const n=channel.length;
  const size=sampleRate>=32000?2048:1024,hop=size/4,bins=size/2+1;
  if(n<size)return {channel:Float32Array.from(channel),
    noiseFrames:0,note:'too short for spectral analysis; unchanged'};
  const win=new Float64Array(size);
  for(let i=0;i<size;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(size-1));
  const frames=Math.floor((n-size)/hop)+1;
  const energies=new Float64Array(frames);
  for(let f=0;f<frames;f++){
    let sq=0;const base=f*hop;
    for(let i=0;i<size;i+=4){const v=channel[base+i]||0;sq+=v*v;}
    energies[f]=sq;
  }
  const sorted=[...energies].sort((a,b)=>a-b);
  const threshold=sorted[Math.min(frames-1,Math.floor(frames*0.2))];
  const noiseMag=new Float64Array(bins);let noiseFrames=0;
  const re=new Float64Array(size),im=new Float64Array(size);
  const loadFrame=f=>{const base=f*hop;
    for(let i=0;i<size;i++){re[i]=(channel[base+i]||0)*win[i];im[i]=0;}};
  for(let f=0;f<frames;f++){
    if(energies[f]>threshold&&noiseFrames>=4)continue;
    if(noiseFrames>=400)break;
    loadFrame(f);fftInPlace(re,im);
    for(let k=0;k<bins;k++)noiseMag[k]+=Math.hypot(re[k],im[k]);
    noiseFrames++;
  }
  if(noiseFrames)for(let k=0;k<bins;k++)noiseMag[k]/=noiseFrames;
  const out=new Float64Array(n),norm=new Float64Array(n);
  const prevGain=new Float64Array(bins).fill(1);
  const gains=new Float64Array(bins);
  for(let f=0;f<frames;f++){
    loadFrame(f);fftInPlace(re,im);
    for(let k=0;k<bins;k++){
      const mag=Math.hypot(re[k],im[k]);
      const ratio=mag>1e-12?noiseMag[k]/mag:1;
      let g=Math.max(floor,1-alpha*ratio*ratio);
      g=0.65*prevGain[k]+0.35*g; // temporal smoothing
      gains[k]=g;prevGain[k]=g;
    }
    // 3-bin frequency smoothing, applied as a second pass.
    let prev=gains[0];
    for(let k=1;k<bins-1;k++){
      const cur=gains[k];
      gains[k]=(prev+2*cur+gains[k+1])/4;prev=cur;
    }
    for(let k=0;k<size;k++){
      const g=gains[k<bins?k:size-k];
      re[k]*=g;im[k]*=g;
    }
    fftInPlace(re,im,true);
    const base=f*hop;
    for(let i=0;i<size;i++){
      out[base+i]+=re[i]*win[i];norm[base+i]+=win[i]*win[i];
    }
  }
  const result=new Float32Array(n);
  for(let i=0;i<n;i++)
    result[i]=norm[i]>1e-8?out[i]/norm[i]:(channel[i]||0);
  // Samples past the last full frame keep their (high-passed) values.
  const covered=(frames-1)*hop+size;
  for(let i=covered;i<n;i++)result[i]=channel[i]||0;
  const noiseRms=Math.sqrt(sorted[Math.floor(frames*0.1)]/(size/4));
  return {channel:result,noiseFrames,
    noiseFloorDb:noiseRms>0?20*Math.log10(noiseRms):-Infinity};
}
// Linked soft-knee compressor: one envelope from the loudest channel so
// the stereo image does not wander.
export function compressChannels(channels,sampleRate,
    {thresholdDb=-18,ratio=3,kneeDb=6,attackMs=5,releaseMs=160,
     makeupDb=0}={}){
  const n=channels[0]?.length||0;
  const attack=Math.exp(-1/(sampleRate*attackMs/1000));
  const release=Math.exp(-1/(sampleRate*releaseMs/1000));
  const makeup=Math.pow(10,makeupDb/20);
  const out=channels.map(()=>new Float32Array(n));
  const gains=new Float64Array(n);
  let env=0,maxGr=0,grSum=0,grCount=0;
  for(let i=0;i<n;i++){
    let peak=0;
    for(const ch of channels)peak=Math.max(peak,Math.abs(ch[i]||0));
    const coeff=peak>env?attack:release;
    env=coeff*env+(1-coeff)*peak;
    const envDb=env>1e-9?20*Math.log10(env):-180;
    const over=envDb-thresholdDb;let grDb=0;
    if(over>kneeDb/2)grDb=over*(1-1/ratio);
    else if(over>-kneeDb/2)
      grDb=(1-1/ratio)*((over+kneeDb/2)**2)/(2*kneeDb);
    if(grDb>maxGr)maxGr=grDb;
    if(grDb>0.1){grSum+=grDb;grCount++;}
    gains[i]=Math.pow(10,-grDb/20)*makeup;
  }
  // 5 ms lookahead: gain reaches each transient before it lands, so the
  // first peak is compressed too instead of slipping through the attack.
  const look=Math.min(n-1,Math.round(sampleRate*0.005));
  for(let i=0;i<n;i++){
    const gain=gains[Math.min(n-1,i+look)];
    channels.forEach((ch,c)=>{out[c][i]=(ch[i]||0)*gain;});
  }
  return {channels:out,maxGainReductionDb:maxGr,
    meanGainReductionDb:grCount?grSum/grCount:0};
}
export function normalizePeakChannels(channels,targetDb=-1){
  const {peak}=measureChannels(channels);
  if(!(peak>0))return {channels:channels.map(c=>Float32Array.from(c)),gainDb:0};
  const gain=Math.pow(10,targetDb/20)/peak;
  return {gainDb:20*Math.log10(gain),
    channels:channels.map(ch=>{const o=new Float32Array(ch.length);
      for(let i=0;i<ch.length;i++)
        o[i]=Math.max(-1,Math.min(1,(ch[i]||0)*gain));
      return o;})};
}
// mode 'voice': high-pass + noise reduction + presence EQ + compression
// + peak normalize. mode 'noise': high-pass + noise reduction + peak
// normalize only. Classical DSP, not AI source separation.
export function enhanceVoice(channels,sampleRate,
    {mode='voice',strength='balanced',targetDb=-1}={}){
  if(!channels.length||!channels[0].length)
    throw new Error('No audio samples to enhance.');
  const before=measureChannels(channels);
  const hp=biquadCoefficients('highpass',sampleRate,80,0.7071);
  let stage=channels.map(ch=>applyBiquad(ch,hp));
  let noiseFloorDb=null,noiseFrames=0;
  stage=stage.map(ch=>{
    const r=spectralNoiseReduce(ch,sampleRate,{strength});
    noiseFloorDb=r.noiseFloorDb??noiseFloorDb;
    noiseFrames=Math.max(noiseFrames,r.noiseFrames);
    return r.channel;
  });
  let maxGr=0,meanGr=0;
  if(mode==='voice'){
    const presence=biquadCoefficients('peaking',sampleRate,3500,0.9,3);
    const air=biquadCoefficients('highshelf',sampleRate,8000,0.7071,2);
    stage=stage.map(ch=>applyBiquad(applyBiquad(ch,presence),air));
    const comp=compressChannels(stage,sampleRate,{});
    stage=comp.channels;maxGr=comp.maxGainReductionDb;
    meanGr=comp.meanGainReductionDb;
  }
  const norm=normalizePeakChannels(stage,targetDb);
  const after=measureChannels(norm.channels);
  return {channels:norm.channels,report:{mode,strength,targetDb,
    beforePeakDb:before.peakDb,beforeRmsDb:before.rmsDb,
    afterPeakDb:after.peakDb,afterRmsDb:after.rmsDb,
    maxGainReductionDb:maxGr,meanGainReductionDb:meanGr,
    normalizeGainDb:norm.gainDb,noiseFloorDb,noiseFrames}};
}
