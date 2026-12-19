// Round 64: Provenance & Prior-Upload Checker (hosted in E09).
//
// HONEST SCOPE, by construction: this module reads only bytes the user
// picked on this device. It inventories provenance EMBEDDED in the file
// (EXIF/IPTC/XMP, C2PA/JUMBF markers, ID3, MP4 metadata boxes, ...),
// computes local fingerprints (SHA-256 lives in lib/hash.js; dHash/aHash
// below), and builds reverse-search handoff URLs the USER may click.
//
// It cannot, and does not claim to, search every channel/website, detect
// every prior upload, or prove a file was never uploaded. Absence of
// embedded provenance is reported as exactly that — "no embedded
// provenance found" — never as "never uploaded". Nothing here performs
// network I/O: handoff URLs are strings until the user clicks one, and
// a local file still has to be uploaded by the user on that site (the
// URL builders only carry a public image URL the user pasted in).
// AcoustID/MusicBrainz audio fingerprint lookup is deliberately NOT
// implemented: it needs a Chromaprint fingerprint plus a network query
// disclosing that fingerprint to a third party, which this privacy-first
// local tool does not do silently or behind a dead button.
//
// Pure functions only (no DOM, no imports) so Node tests exercise the
// exact code the browser handler runs. Lazy-loaded from E09 via
// createLazyLoader; never on the studio-open graph. All parsers are
// bounded and tolerant: malformed/truncated input yields partial
// findings plus an explicit truncation note, never a crash or a guess.

const asBytes=b=>b instanceof Uint8Array?b
  :ArrayBuffer.isView(b)?new Uint8Array(b.buffer,b.byteOffset,b.byteLength)
  :new Uint8Array(b);
const latin1=(b,o,n)=>{let s='';for(let i=0;i<n&&o+i<b.length;i++)
  s+=String.fromCharCode(b[o+i]);return s;};
const u16be=(b,o)=>((b[o]<<8)|b[o+1])>>>0;
const u32be=(b,o)=>((b[o]<<24)|(b[o+1]<<16)|(b[o+2]<<8)|b[o+3])>>>0;
const u32le=(b,o)=>(b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;
const hex=(b,o,n)=>[...b.subarray(o,Math.min(b.length,o+n))]
  .map(x=>x.toString(16).padStart(2,'0')).join('');
// Embedded strings are untrusted input: strip controls, cap length.
export const cleanEmbedded=(s,max=300)=>String(s??'')
  .replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim()
  .slice(0,max);
const utf8=(b,o,n)=>{try{return new TextDecoder('utf-8',{fatal:false})
  .decode(b.subarray(o,Math.min(b.length,o+n)));}catch{return latin1(b,o,n);}};
const utf16=(b,o,n,le)=>{let s='';for(let i=0;i+1<n&&o+i+1<b.length;i+=2){
  const c=le?(b[o+i]|(b[o+i+1]<<8)):((b[o+i]<<8)|b[o+i+1]);
  if(c)s+=String.fromCharCode(c);}return s;};

const URL_RE=/https?:\/\/[^\s"'<>\\)\]]+/gi;
const ID_RE=/(?:xmp\.did:|xmp\.iid:|urn:uuid:)[0-9a-zA-Z-]{8,}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
function collect(findings,text){
  const urls=new Set(),ids=new Set();
  const scan=s=>{for(const m of String(s).matchAll(URL_RE))
      urls.add(cleanEmbedded(m[0].replace(/[.,;]+$/,''),500));
    for(const m of String(s).matchAll(ID_RE))ids.add(cleanEmbedded(m[0],120));};
  for(const f of findings){scan(f.detail||'');
    for(const v of f.values||[])scan(v);}
  if(text)scan(text);
  return {urls:[...urls].slice(0,50),ids:[...ids].slice(0,50)};
}

// ------------------------------------------------------------ format sniff
export function detectMediaFormat(input,{fileName='',mime=''}={}){
  const b=asBytes(input);
  const starts=(...sig)=>sig.every((v,i)=>b[i]===v);
  let format='unknown',kind='other';
  if(starts(0xff,0xd8,0xff)){format='jpeg';kind='image';}
  else if(starts(0x89,0x50,0x4e,0x47)){format='png';kind='image';}
  else if(latin1(b,0,6).startsWith('GIF8')){format='gif';kind='image';}
  else if(latin1(b,0,4)==='RIFF'&&latin1(b,8,4)==='WEBP'){format='webp';kind='image';}
  else if(latin1(b,0,4)==='RIFF'&&latin1(b,8,4)==='WAVE'){format='wav';kind='audio';}
  else if(latin1(b,0,3)==='ID3'||starts(0xff,0xfb)||starts(0xff,0xf3)||starts(0xff,0xf2)){
    format='mp3';kind='audio';}
  else if(latin1(b,0,4)==='fLaC'){format='flac';kind='audio';}
  else if(latin1(b,0,4)==='OggS'){format='ogg';kind='audio';}
  else if(b.length>=8&&latin1(b,4,4)==='ftyp'){
    const brand=latin1(b,8,4);
    format=/M4[ABPV]/.test(brand)?'m4a':'mp4';
    kind=format==='m4a'?'audio':'video';}
  else if(starts(0x1a,0x45,0xdf,0xa3)){format='webm/mkv';kind='video';}
  else{ // fall back to the user's own labels, stated as such by caller
    const ext=String(fileName).toLowerCase().split('.').pop();
    const byExt={jpg:['jpeg','image'],jpeg:['jpeg','image'],png:['png','image'],
      gif:['gif','image'],webp:['webp','image'],mp3:['mp3','audio'],
      wav:['wav','audio'],flac:['flac','audio'],ogg:['ogg','audio'],
      m4a:['m4a','audio'],mp4:['mp4','video'],mov:['mp4','video'],
      webm:['webm/mkv','video'],mkv:['webm/mkv','video']}[ext];
    if(byExt)[format,kind]=byExt;
    else if(String(mime).startsWith('image/'))kind='image';
    else if(String(mime).startsWith('audio/'))kind='audio';
    else if(String(mime).startsWith('video/'))kind='video';
  }
  return {format,kind};
}

// ------------------------------------------------------- perceptual hashes
// Pure math on grayscale pixels (0-255, row-major). Box-average resize
// to the hash grid, so any source size works and tests need no decoder.
function resizeGray(gray,w,h,tw,th){
  if(!gray||gray.length<w*h||!(w>0)||!(h>0))
    throw new TypeError('grayscale pixels with positive width/height required');
  const out=new Float64Array(tw*th);
  for(let y=0;y<th;y++)for(let x=0;x<tw;x++){
    const x0=Math.floor(x*w/tw),x1=Math.max(x0+1,Math.floor((x+1)*w/tw));
    const y0=Math.floor(y*h/th),y1=Math.max(y0+1,Math.floor((y+1)*h/th));
    let sum=0,n=0;
    for(let yy=y0;yy<y1&&yy<h;yy++)for(let xx=x0;xx<x1&&xx<w;xx++){
      sum+=gray[yy*w+xx];n++;}
    out[y*tw+x]=n?sum/n:0;
  }
  return out;
}
const bitsToHex=bits=>{let s='';for(let i=0;i<bits.length;i+=4)
  s+=parseInt(bits.slice(i,i+4).join('').padEnd(4,'0'),2).toString(16);return s;};
// dHash: 9x8 grid, bit = pixel brighter than its right neighbour.
// Similar images (resized/recompressed) usually differ in few bits;
// it is a similarity fingerprint, not proof of identity or upload.
export function dHashFromGray(gray,w,h){
  const g=resizeGray(gray,w,h,9,8),bits=[];
  for(let y=0;y<8;y++)for(let x=0;x<8;x++)bits.push(g[y*9+x]>g[y*9+x+1]?1:0);
  return bitsToHex(bits);
}
// aHash: 8x8 grid, bit = pixel at/above the grid mean.
export function aHashFromGray(gray,w,h){
  const g=resizeGray(gray,w,h,8,8);
  const mean=g.reduce((a,v)=>a+v,0)/64;
  return bitsToHex([...g].map(v=>v>=mean?1:0));
}
export function hammingDistanceHex(a,b){
  if(!/^[0-9a-f]+$/i.test(a)||!/^[0-9a-f]+$/i.test(b)||a.length!==b.length)
    throw new TypeError('equal-length hex hashes required');
  let d=0;
  for(let i=0;i<a.length;i++){
    let x=parseInt(a[i],16)^parseInt(b[i],16);
    while(x){d+=x&1;x>>=1;}
  }
  return d;
}

// ------------------------------------------------------------ XMP mining
// Extract the provenance-bearing XMP properties verbatim (capped).
// Presence of a packet is reported even when none of these parse.
const XMP_PROPS=['xmpMM:DocumentID','xmpMM:InstanceID',
  'xmpMM:OriginalDocumentID','dc:rights','dc:creator','dc:source',
  'photoshop:Credit','photoshop:Source','xmpRights:WebStatement',
  'xmpRights:Marked','Iptc4xmpCore:CreatorContactInfo','plus:ImageSupplier'];
// Linear tag strip (same semantics as lib/text.js stripTagsLinear,
// duplicated small here so this lazy module keeps importing
// nothing): a '<...>' run becomes one space; a lone '<' or '<>'
// is kept verbatim. No quadratic tag regex on untrusted XMP.
function stripTagsLinearLocal(s){
  const str=String(s);let out='',i=0;
  while(i<str.length){
    const lt=str.indexOf('<',i);
    if(lt===-1){out+=str.slice(i);break;}
    const gt=str.indexOf('>',lt+1);
    if(gt===-1){out+=str.slice(i);break;}
    if(gt===lt+1){out+=str.slice(i,lt+1);i=lt+1;continue;}
    out+=str.slice(i,lt)+' ';i=gt+1;
  }
  return out;
}
export function mineXmp(xml){
  const text=String(xml??''),found=[];
  for(const prop of XMP_PROPS){
    const esc=prop.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const attr=new RegExp(esc+'\\s*=\\s*"([^"]{1,500})"').exec(text);
    const elem=new RegExp('<'+esc+'[^>]*>([\\s\\S]{1,800}?)</'+esc+'>').exec(text);
    const raw=attr?.[1]??elem?.[1];
    if(raw){const value=cleanEmbedded(stripTagsLinearLocal(raw),300);
      if(value)found.push({property:prop,value});}
  }
  return found;
}
function xmpFinding(xml,where){
  const props=mineXmp(xml);
  return {kind:'XMP packet',where,
    detail:props.length
      ?props.map(p=>`${p.property}=${p.value}`).join('; ')
      :'XMP present, no creator/rights/document-ID properties parsed',
    values:props.map(p=>p.value)};
}

// ------------------------------------------------------------- EXIF / TIFF
const TIFF_TAGS={0x010e:'ImageDescription',0x010f:'Make',0x0110:'Model',
  0x0112:'Orientation',0x0131:'Software',0x0132:'DateTime',0x013b:'Artist',
  0x8298:'Copyright',0x02bc:'XMLPacket(XMP)',0x8649:'PhotoshopIRB',
  0x8769:'ExifIFD',0x8825:'GPSIFD',0x9003:'DateTimeOriginal',
  0x9004:'DateTimeDigitized',0xa420:'ImageUniqueID',0xa430:'CameraOwnerName',
  0xa431:'BodySerialNumber',0xa432:'LensSpecification',0xa435:'LensSerialNumber'};
function parseTiff(b,start,end){
  const out=[];
  if(start+8>end)return out;
  const le=latin1(b,start,2)==='II';
  if(!le&&latin1(b,start,2)!=='MM')return out;
  const u16=o=>le?(b[o]|(b[o+1]<<8)):u16be(b,o);
  const u32=o=>le?u32le(b,o):u32be(b,o);
  if(u16(start+2)!==42)return out;
  const seen=new Set();
  const walk=(off,depth)=>{
    if(depth>3||off<0||start+off+2>end||seen.has(off))return;
    seen.add(off);
    const count=Math.min(u16(start+off),512);
    for(let i=0;i<count;i++){
      const e=start+off+2+i*12;
      if(e+12>end)break;
      const tag=u16(e),type=u16(e+2),n=u32(e+4);
      const sizes={1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8};
      const total=(sizes[type]||1)*n;
      const valOff=total<=4?e+8:start+u32(e+8);
      const name=TIFF_TAGS[tag];
      if(tag===0x8769||tag===0x8825||tag===0xa005){walk(u32(e+8),depth+1);
        if(name)out.push({tag:name,value:tag===0x8825?'GPS data present (values not shown)':'present'});
        continue;}
      if(!name||valOff<start||valOff>=end)continue;
      let value='';
      if(type===2)value=cleanEmbedded(latin1(b,valOff,Math.min(n,end-valOff,300)));
      else if(type===7&&tag===0x02bc)value=cleanEmbedded(
        utf8(b,valOff,Math.min(n,end-valOff,2000)),300);
      else if(n<=8)value=String(u32(e+8));
      else value=`${n} value(s) present`;
      if(value)out.push({tag:name,value});
    }
    const nextOff=start+off+2+count*12;
    if(nextOff+4<=end){const next=u32(nextOff);if(next)walk(next,depth+1);}
  };
  walk(u32(start+4),0);
  return out;
}

// ------------------------------------------------------------------- JPEG
function jpegFindings(b){
  const findings=[],checked=['JPEG APPn segments','EXIF','XMP','IPTC','C2PA/JUMBF (APP11)'];
  let p=2,truncated=false;
  while(p+4<=b.length){
    if(b[p]!==0xff){p++;continue;}
    const marker=b[p+1];
    if(marker===0xd9||marker===0xda)break; // EOI / SOS: entropy data follows
    if(marker>=0xd0&&marker<=0xd7){p+=2;continue;}
    const len=u16be(b,p+2);
    if(len<2)break;
    const segStart=p+4,segEnd=Math.min(b.length,p+2+len);
    if(p+2+len>b.length)truncated=true;
    const head=latin1(b,segStart,Math.min(40,segEnd-segStart));
    if(marker===0xe1&&head.startsWith('Exif\0\0')){
      const tags=parseTiff(b,segStart+6,segEnd);
      findings.push({kind:'EXIF',where:'JPEG APP1',
        detail:tags.length?tags.map(t=>`${t.tag}=${t.value}`).join('; ')
          :'EXIF block present, no provenance tags parsed',
        values:tags.map(t=>t.value)});
    }else if(marker===0xe1&&head.startsWith('http://ns.adobe.com/xap/1.0/')){
      findings.push({...xmpFinding(utf8(b,segStart,segEnd-segStart),'JPEG APP1')});
    }else if(marker===0xe1&&head.startsWith('http://ns.adobe.com/xmp/extension/')){
      findings.push({kind:'XMP extension packet',where:'JPEG APP1',
        detail:'extended XMP present (continuation of the main packet)'});
    }else if(marker===0xed&&head.startsWith('Photoshop 3.0')){
      findings.push({kind:'Photoshop IRB / IPTC',where:'JPEG APP13',
        detail:iptcSummary(b,segStart,segEnd)});
    }else if(marker===0xeb){ // APP11: JPEG Universal Metadata Box Format
      const isC2pa=latin1(b,segStart,Math.min(200,segEnd-segStart))
        .toLowerCase().includes('c2pa')
        ||latin1(b,segStart,Math.min(200,segEnd-segStart)).includes('jumd');
      findings.push({kind:isC2pa?'C2PA/JUMBF manifest marker':'APP11 (JUMBF) segment',
        where:'JPEG APP11',
        detail:isC2pa?'APP11 carries JUMBF/C2PA content credentials data (presence only; signature not verified here)'
          :'APP11 segment present; no c2pa/jumd marker in its head'});
    }else if(marker===0xfe){
      findings.push({kind:'JPEG comment',where:'JPEG COM',
        detail:cleanEmbedded(utf8(b,segStart,segEnd-segStart))});
    }else if(marker===0xe2&&head.startsWith('ICC_PROFILE')){
      findings.push({kind:'ICC profile',where:'JPEG APP2',detail:'colour profile embedded'});
    }
    p+=2+len;
    if(truncated)break;
  }
  return {findings,checked,truncated};
}
// IPTC-IIM datasets inside a Photoshop IRB (resource 0x0404) or raw.
function iptcSummary(b,start,end){
  const names={5:'ObjectName',25:'Keywords',55:'DateCreated',80:'Byline',
    85:'BylineTitle',90:'City',95:'State',100:'Country',105:'Headline',
    110:'Credit',115:'Source',116:'Copyright',120:'Caption'};
  const found=[];
  for(let i=start;i+5<end;i++){
    if(b[i]!==0x1c||b[i+1]!==0x02)continue;
    const ds=b[i+2];let len=u16be(b,i+3),hdr=5;
    if(len&0x8000){const n=len&0x7fff;if(n>4||i+5+n>end)continue;
      len=0;for(let k=0;k<n;k++)len=len*256+b[i+5+k];hdr=5+n;}
    if(i+hdr+len>end||len>2000)continue;
    if(names[ds])found.push(`${names[ds]}=${cleanEmbedded(utf8(b,i+hdr,len),200)}`);
    i+=hdr+len-1;
  }
  return found.length?found.join('; ')
    :'Photoshop IRB present, no IPTC caption/credit/copyright datasets parsed';
}

// -------------------------------------------------------------------- PNG
function pngFindings(b){
  const findings=[],checked=['PNG chunks','eXIf','XMP (iTXt)','C2PA (caBX)'];
  let p=8,truncated=false;
  while(p+12<=b.length){
    const len=u32be(b,p),type=latin1(b,p+4,4);
    const dataStart=p+8,dataEnd=Math.min(b.length,dataStart+len);
    if(dataStart+len>b.length)truncated=true;
    if(type==='tEXt'||type==='iTXt'||type==='zTXt'){
      const nul=b.indexOf(0,dataStart);
      const keyword=nul>dataStart&&nul<dataEnd?latin1(b,dataStart,nul-dataStart):'';
      let value='';
      if(type==='tEXt'&&nul>=0)value=cleanEmbedded(utf8(b,nul+1,dataEnd-nul-1),500);
      else if(type==='iTXt'&&nul>=0){
        // keyword\0 compressionFlag compressionMethod lang\0 translated\0 text
        let q=nul+3;const compressed=b[nul+1]===1;
        const skip=()=>{const z=b.indexOf(0,q);q=z>=0&&z<dataEnd?z+1:dataEnd;};
        skip();skip();
        value=compressed?'compressed iTXt (not decoded here)'
          :cleanEmbedded(utf8(b,q,dataEnd-q),500);
      }else if(type==='zTXt')value='compressed text (not decoded here)';
      if(keyword==='XML:com.adobe.xmp'&&value&&!value.startsWith('compressed'))
        findings.push(xmpFinding(value,'PNG iTXt'));
      else if(keyword)findings.push({kind:`PNG ${type} text`,where:'PNG chunk',
        detail:`${cleanEmbedded(keyword,80)}=${value}`,values:[value]});
    }else if(type==='eXIf'){
      const tags=parseTiff(b,dataStart,dataEnd);
      findings.push({kind:'EXIF',where:'PNG eXIf',
        detail:tags.length?tags.map(t=>`${t.tag}=${t.value}`).join('; ')
          :'eXIf chunk present, no provenance tags parsed',
        values:tags.map(t=>t.value)});
    }else if(type==='caBX'){
      findings.push({kind:'C2PA manifest marker',where:'PNG caBX',
        detail:'caBX chunk carries C2PA content credentials data (presence only; signature not verified here)'});
    }else if(type==='tIME'){
      findings.push({kind:'PNG tIME',where:'PNG chunk',
        detail:'last-modification time embedded'});
    }else if(type==='iCCP'){
      findings.push({kind:'ICC profile',where:'PNG iCCP',detail:'colour profile embedded'});
    }
    if(type==='IEND')break;
    p=dataStart+len+4;
    if(truncated)break;
  }
  return {findings,checked,truncated};
}

// -------------------------------------------------------------- GIF / WebP
function gifFindings(b){
  const findings=[];
  const text=latin1(b,0,Math.min(b.length,1<<20));
  if(text.includes('XMP DataXMP'))findings.push({kind:'XMP packet',where:'GIF application extension',
    detail:'XMP application extension present'});
  // Comment extensions: 0x21 0xFE then sub-blocks. Scan bounded.
  for(let i=13;i+2<b.length&&findings.length<20;i++){
    if(b[i]===0x21&&b[i+1]===0xfe){
      let p=i+2,s='';
      while(p<b.length&&b[p]!==0){s+=latin1(b,p+1,b[p]);p+=b[p]+1;}
      if(s.trim())findings.push({kind:'GIF comment',where:'GIF comment extension',
        detail:cleanEmbedded(s)});
    }
  }
  return {findings,checked:['GIF comment/XMP extensions'],truncated:false};
}
function webpFindings(b){
  const findings=[];let p=12,truncated=false;
  while(p+8<=b.length){
    const type=latin1(b,p,4),len=u32le(b,p+4);
    const dataStart=p+8,dataEnd=Math.min(b.length,dataStart+len);
    if(dataStart+len>b.length)truncated=true;
    if(type==='EXIF'){
      const tags=parseTiff(b,dataStart,dataEnd);
      findings.push({kind:'EXIF',where:'WebP EXIF chunk',
        detail:tags.length?tags.map(t=>`${t.tag}=${t.value}`).join('; ')
          :'EXIF chunk present, no provenance tags parsed',values:tags.map(t=>t.value)});
    }else if(type==='XMP '){
      findings.push(xmpFinding(utf8(b,dataStart,dataEnd-dataStart),'WebP XMP chunk'));
    }else if(type==='ICCP'){
      findings.push({kind:'ICC profile',where:'WebP ICCP chunk',detail:'colour profile embedded'});
    }
    p=dataStart+len+(len%2);
    if(truncated)break;
  }
  return {findings,checked:['WebP EXIF/XMP/ICCP chunks'],truncated};
}

// -------------------------------------------------------------------- ID3
const ID3_TEXT={TIT2:'Title',TPE1:'Artist',TALB:'Album',TYER:'Year',TDRC:'Date',
  TCOM:'Composer',TPUB:'Publisher',TCOP:'Copyright',TENC:'EncodedBy',
  TSSE:'EncoderSettings',ISRC:'ISRC',TPE2:'AlbumArtist'};
function id3Text(b,o,n){
  if(n<1)return '';
  const enc=b[o];
  if(enc===1)return cleanEmbedded(utf16(b,o+1,n-1,b[o+1]===0xff),500);
  if(enc===2)return cleanEmbedded(utf16(b,o+1,n-1,false),500);
  return cleanEmbedded(utf8(b,o+1,n-1),500);
}
function id3Findings(b,tail){
  const findings=[],checked=['ID3v2 frames (incl. URL/UFID)','ID3v1'];
  if(b.length>=10&&latin1(b,0,3)==='ID3'){
    const major=b[3];
    const tagSize=((b[6]&0x7f)<<21)|((b[7]&0x7f)<<14)|((b[8]&0x7f)<<7)|(b[9]&0x7f);
    const end=Math.min(b.length,10+tagSize);
    let p=10;
    if(b[5]&0x40){ // extended header
      if(major===3&&p+4<=end)p+=4+u32be(b,p);
      else if(major===4&&p+4<=end)
        p+=((b[p]&0x7f)<<21)|((b[p+1]&0x7f)<<14)|((b[p+2]&0x7f)<<7)|(b[p+3]&0x7f);
    }
    while(p+10<=end&&b[p]!==0){
      const id=latin1(b,p,4);
      if(!/^[A-Z0-9]{4}$/.test(id))break;
      const size=major===4
        ?((b[p+4]&0x7f)<<21)|((b[p+5]&0x7f)<<14)|((b[p+6]&0x7f)<<7)|(b[p+7]&0x7f)
        :u32be(b,p+4);
      const dataStart=p+10,dataEnd=Math.min(end,dataStart+size);
      if(size<0||dataStart+size>end+0&&size>end)break;
      if(ID3_TEXT[id])findings.push({kind:`ID3 ${id}`,where:'ID3v2',
        detail:`${ID3_TEXT[id]}=${id3Text(b,dataStart,size)}`});
      else if(id.startsWith('W')&&id!=='WXXX')findings.push({kind:`ID3 ${id} URL`,
        where:'ID3v2',detail:cleanEmbedded(latin1(b,dataStart,size),500)});
      else if(id==='WXXX'||id==='TXXX'){
        const raw=id3Text(b,dataStart,size);
        findings.push({kind:`ID3 ${id}`,where:'ID3v2',detail:raw});
      }else if(id==='UFID'){
        const nul=b.indexOf(0,dataStart);
        const owner=nul>dataStart?latin1(b,dataStart,nul-dataStart):'';
        findings.push({kind:'ID3 UFID (unique file identifier)',where:'ID3v2',
          detail:`owner=${cleanEmbedded(owner,200)} id=${hex(b,(nul>=0?nul+1:dataStart),Math.min(64,dataEnd-(nul>=0?nul+1:dataStart)))}`});
      }else if(id==='PRIV'){
        const nul=b.indexOf(0,dataStart);
        findings.push({kind:'ID3 PRIV (private frame)',where:'ID3v2',
          detail:`owner=${cleanEmbedded(nul>dataStart?latin1(b,dataStart,nul-dataStart):'',200)} (${size} bytes, payload not shown)`});
      }else if(id==='COMM'||id==='USLT'){
        findings.push({kind:`ID3 ${id}`,where:'ID3v2',
          detail:id3Text(b,dataStart+3,Math.max(0,size-3))});
      }else if(id==='APIC'){
        findings.push({kind:'ID3 APIC',where:'ID3v2',detail:'embedded picture present'});
      }
      p=dataStart+size;
    }
    if(!findings.length)findings.push({kind:'ID3v2 tag',where:'file head',
      detail:`ID3v2.${major} tag present, no provenance frames parsed`});
  }
  const t=tail&&tail.length>=128?tail:b;
  if(t.length>=128&&latin1(t,t.length-128,3)==='TAG'){
    const base=t.length-128,fields=[['Title',3,30],['Artist',33,30],
      ['Album',63,30],['Year',93,4],['Comment',97,28]];
    const present=fields.map(([n,o,len])=>[n,cleanEmbedded(latin1(t,base+o,len),100)])
      .filter(([,v])=>v);
    findings.push({kind:'ID3v1 tag',where:'file tail',
      detail:present.length?present.map(([n,v])=>`${n}=${v}`).join('; ')
        :'ID3v1 tag present, fields empty'});
  }
  return {findings,checked,truncated:false};
}

// --------------------------------------------------------- FLAC / WAV tags
function flacFindings(b){
  const findings=[];let p=4,truncated=false;
  while(p+4<=b.length){
    const last=(b[p]&0x80)!==0,type=b[p]&0x7f;
    const len=(b[p+1]<<16)|(b[p+2]<<8)|b[p+3];
    const dataStart=p+4,dataEnd=Math.min(b.length,dataStart+len);
    if(dataStart+len>b.length)truncated=true;
    if(type===4){ // Vorbis comment
      let q=dataStart;
      const readU32=()=>{const v=u32le(b,q);q+=4;return v;};
      if(q+4<=dataEnd){const vlen=readU32();q+=vlen;
        if(q+4<=dataEnd){const count=Math.min(readU32(),256);
          for(let i=0;i<count&&q+4<=dataEnd;i++){
            const n=readU32();if(q+n>dataEnd)break;
            const entry=utf8(b,q,n);q+=n;
            const eq=entry.indexOf('=');
            if(eq>0)findings.push({kind:'Vorbis comment',where:'FLAC',
              detail:`${cleanEmbedded(entry.slice(0,eq),60)}=${cleanEmbedded(entry.slice(eq+1),300)}`});
          }}}
    }else if(type===6)findings.push({kind:'FLAC picture block',where:'FLAC',
      detail:'embedded picture present'});
    p=dataStart+len;
    if(last||truncated)break;
  }
  return {findings,checked:['FLAC Vorbis comments/picture'],truncated};
}
function wavFindings(b){
  const findings=[];let p=12,truncated=false;
  while(p+8<=b.length){
    const type=latin1(b,p,4),len=u32le(b,p+4);
    const dataStart=p+8,dataEnd=Math.min(b.length,dataStart+len);
    if(dataStart+len>b.length)truncated=true;
    if(type==='LIST'&&latin1(b,dataStart,4)==='INFO'){
      let q=dataStart+4;
      while(q+8<=dataEnd){
        const sub=latin1(b,q,4),slen=u32le(b,q+4);
        findings.push({kind:`WAV INFO ${sub.trim()}`,where:'WAV LIST/INFO',
          detail:cleanEmbedded(utf8(b,q+8,Math.min(slen,dataEnd-q-8)),300)});
        q+=8+slen+(slen%2);
      }
    }else if(type==='bext'){
      findings.push({kind:'WAV bext (Broadcast Wave)',where:'WAV chunk',
        detail:cleanEmbedded(utf8(b,dataStart,Math.min(256,dataEnd-dataStart)),300)});
    }else if(type==='id3 '||type==='ID3 '){
      const sub=id3Findings(b.subarray(dataStart,dataEnd),null);
      findings.push(...sub.findings);
    }
    if(type==='data'&&dataStart+len>b.length)break;
    p=dataStart+len+(len%2);
    if(truncated&&type!=='data')break;
    if(type==='data')break; // metadata after audio data is not scanned
  }
  return {findings,checked:['WAV LIST/INFO','bext','embedded ID3'],truncated};
}

// -------------------------------------------------------------------- MP4
const C2PA_MP4_UUID='d8fec3d61b0e483c929758287e7ec481';
const XMP_MP4_UUID='be7acfcb97a942e89c71999491e3afac';
const MP4_META_LABELS={'\xa9too':'Encoder (©too)','\xa9nam':'Title (©nam)',
  '\xa9ART':'Artist (©ART)','aART':'Album artist','\xa9day':'Date (©day)',
  '\xa9cmt':'Comment (©cmt)','\xa9cpy':'Copyright (©cpy)','desc':'Description',
  'ldes':'Long description','\xa9gen':'Genre','cprt':'Copyright (cprt)',
  'XMP_':'XMP box','covr':'Cover art'};
function mp4Findings(b){
  const findings=[],checked=['MP4/MOV boxes (udta/meta/©too…)','C2PA uuid','XMP uuid'];
  let truncated=false;
  const containers=new Set(['moov','trak','mdia','minf','stbl','edts','dinf',
    'mvex','moof','traf','udta']);
  const walk=(start,end,path,depth)=>{
    let p=start;
    while(p+8<=end&&depth<=6){
      let size=u32be(b,p);const type=latin1(b,p+4,4);let header=8;
      if(size===1){if(p+16>end){truncated=true;return;}
        const hi=u32be(b,p+8),lo=u32be(b,p+12);
        size=hi*2**32+lo;header=16;}
      else if(size===0)size=end-p; // to end of parent (mdat)
      if(size<header)return;
      const boxEnd=p+size;
      const availEnd=Math.min(boxEnd,end,b.length);
      if(boxEnd>b.length)truncated=true;
      const here=path?`${path}/${type}`:type;
      if(type==='uuid'&&availEnd>=p+header+16){
        const uuid=hex(b,p+header,16);
        if(uuid===C2PA_MP4_UUID)findings.push({kind:'C2PA manifest marker',
          where:here,detail:'uuid box carries C2PA content credentials data (presence only; signature not verified here)'});
        else if(uuid===XMP_MP4_UUID)findings.push(
          xmpFinding(utf8(b,p+header+16,availEnd-p-header-16),here));
        else findings.push({kind:'MP4 uuid box',where:here,
          detail:`user type ${uuid} (${size} bytes)`});
      }else if(type==='meta'){
        // version/flags (4) then children, usually hdlr + ilst.
        walk(p+header+4,availEnd,here,depth+1);
        if(!findings.some(f=>f.where?.startsWith(here)))
          findings.push({kind:'MP4 meta box',where:here,
            detail:'metadata box present, no readable tags parsed'});
      }else if(type==='ilst'){
        walk(p+header,availEnd,here,depth+1);
      }else if(MP4_META_LABELS[type]||path.endsWith('udta')||path.includes('ilst')){
        // ilst items wrap a 'data' atom; udta items may hold raw text.
        let value='';
        if(latin1(b,p+header+4,4)==='data'&&p+header+16<=availEnd)
          value=cleanEmbedded(utf8(b,p+header+16,availEnd-p-header-16),300);
        else if(type!=='covr')
          value=cleanEmbedded(utf8(b,p+header,Math.min(availEnd-p-header,512)),300);
        findings.push({kind:`MP4 ${MP4_META_LABELS[type]||type}`,where:here,
          detail:type==='covr'?'cover art embedded':(value||'present')});
      }else if(containers.has(type)){
        if(type==='udta'&&availEnd<=p+header)
          findings.push({kind:'MP4 udta box',where:here,detail:'empty user-data box'});
        walk(p+header,availEnd,here,depth+1);
      }
      if(boxEnd>b.length)return; // later boxes are beyond the scanned head
      p=boxEnd;
    }
  };
  walk(0,b.length,'',0);
  return {findings,checked,truncated};
}

// ------------------------------------------------------------- inventory
// bytes: the scanned head (whole file when small). totalSize/tailBytes
// let the caller scan a huge file's head + tail with bounded memory and
// say so honestly instead of pretending the whole file was inspected.
export function inventoryProvenance(input,{fileName='',mime='',
    totalSize=null,tailBytes=null}={}){
  const b=asBytes(input);
  const {format,kind}=detectMediaFormat(b,{fileName,mime});
  const tail=tailBytes?asBytes(tailBytes):null;
  let result={findings:[],checked:[],truncated:false};
  if(format==='jpeg')result=jpegFindings(b);
  else if(format==='png')result=pngFindings(b);
  else if(format==='gif')result=gifFindings(b);
  else if(format==='webp')result=webpFindings(b);
  else if(format==='mp3')result=id3Findings(b,tail);
  else if(format==='flac')result=flacFindings(b);
  else if(format==='wav')result=wavFindings(b);
  else if(format==='mp4'||format==='m4a')result=mp4Findings(b);
  else result={findings:[],checked:[],
    truncated:false,unsupported:true};
  const scannedBytes=b.length;
  const partial=totalSize!=null&&totalSize>scannedBytes;
  const {urls,ids}=collect(result.findings);
  return {format,kind,findings:result.findings,checked:result.checked,
    embeddedUrls:urls,embeddedIds:ids,
    scannedBytes,totalSize:totalSize??scannedBytes,
    partialScan:partial||result.truncated,
    unsupported:!!result.unsupported,
    // The only honest absence statement this tool ever makes.
    summary:result.findings.length
      ?`${result.findings.length} embedded provenance item(s) found in the scanned bytes.`
      :'No embedded provenance found in the scanned bytes. That does not prove the file was never uploaded — uploads usually strip or ignore embedded metadata, and copies elsewhere would not change this file.'};
}

// ------------------------------------------------- reverse-search handoffs
// Strings only. A handoff carries a URL only when the user pasted a
// PUBLIC image URL; a local file cannot be searched by link, so those
// handoffs point at the service's upload page and say the user must
// upload there themselves. Nothing is sent by building these.
export function reverseSearchHandoffs({kind='image',imageUrl=''}={}){
  if(kind!=='image')return {handoffs:[],reason:kind==='audio'
    ?'No reliable public reverse search exists for a local audio file. AcoustID/MusicBrainz lookup is not implemented here: it would need a Chromaprint fingerprint sent to a third-party service, and this tool sends nothing anywhere.'
    :'No reliable public reverse search exists for a local video file. Frame-by-frame image search is possible manually: extract a still frame, then use the image handoffs on that frame. This tool sends nothing anywhere.'};
  const url=String(imageUrl||'').trim();
  let parsed=null;
  if(url){
    try{parsed=new URL(url);}catch{throw new Error('That public image URL is not a valid URL.');}
    if(parsed.protocol!=='http:'&&parsed.protocol!=='https:')
      throw new Error('Only http(s) public image URLs can be handed to a reverse image search.');
  }
  const enc=parsed?encodeURIComponent(parsed.href):null;
  const services=[
    {service:'Google Lens',withUrl:`https://lens.google.com/uploadbyurl?url=${enc}`,
      uploadPage:'https://lens.google.com/'},
    {service:'TinEye',withUrl:`https://tineye.com/search?url=${enc}`,
      uploadPage:'https://tineye.com/'},
    {service:'Yandex Images',withUrl:`https://yandex.com/images/search?rpt=imageview&url=${enc}`,
      uploadPage:'https://yandex.com/images/'},
  ];
  return {reason:parsed
      ?'Each link opens that service in a new tab with the public image URL you pasted. Finalora sends nothing; the service fetches the URL when you click.'
      :'Your file is local, so no link can search it directly. Each link opens that service in a new tab, where you would upload the image yourself. Finalora uploads nothing.',
    handoffs:services.map(s=>({service:s.service,
      url:parsed?s.withUrl:s.uploadPage,requiresUpload:!parsed}))};
}

// ------------------------------------------------------------------ report
export const PROVENANCE_HONESTY=[
  'No tool can accurately search all channels and websites, and this one does not claim to.',
  'Embedded provenance is evidence about this copy of the file, not a guarantee about copies elsewhere.',
  'Finding no embedded provenance does not prove a file was never uploaded.',
  'Nothing was sent anywhere by this check. Reverse-search links act only when you click them, and a local file must be uploaded by you on that site.',
];
export function provenanceReport({fileName='',size=null,sha256='',
    dHash='',aHash='',inventory=null,generatedAt=new Date().toISOString()}={}){
  const data={tool:'Finalora E09 Provenance & Prior-Upload Checker',
    generatedAt,file:String(fileName),sizeBytes:size,sha256:sha256||null,
    perceptualHash:dHash?{dHash,aHash:aHash||null,
      note:'Similarity fingerprint for images; small Hamming distance suggests similar pictures, not identity or prior upload.'}:null,
    inventory,honesty:PROVENANCE_HONESTY};
  const lines=[data.tool,`Generated: ${generatedAt}`,`File: ${data.file}`,
    `Size: ${size??'unknown'} bytes`,`SHA-256: ${sha256||'not computed'}`];
  if(dHash)lines.push(`dHash: ${dHash}`,`aHash: ${aHash||'not computed'}`);
  if(inventory){
    lines.push(`Format: ${inventory.format} (${inventory.kind})`,
      `Scanned: ${inventory.scannedBytes} of ${inventory.totalSize} bytes${inventory.partialScan?' (partial scan — metadata beyond the scanned range was not inspected)':''}`,
      `Checked: ${inventory.checked.join(', ')||'no parser for this format'}`,
      '',inventory.summary,'');
    for(const f of inventory.findings)
      lines.push(`- ${f.kind}${f.where?` [${f.where}]`:''}: ${f.detail}`);
    if(inventory.embeddedUrls.length)
      lines.push('','Embedded URLs:',...inventory.embeddedUrls.map(u=>`- ${u}`));
    if(inventory.embeddedIds.length)
      lines.push('','Embedded IDs:',...inventory.embeddedIds.map(u=>`- ${u}`));
  }
  lines.push('','Honesty limits:',...PROVENANCE_HONESTY.map(s=>`- ${s}`));
  return {data,json:JSON.stringify(data,null,2),txt:lines.join('\n')+'\n'};
}

// ------------------------------------------------------------- E09 section
// UI builder lives here so it lazy-loads with the parsers and stays off
// the Delivery Studio static graph; delivery.js passes its UI helpers
// in (no import cycle: this module imports nothing). It renders only
// after the lazy load succeeds; delivery.js states a load failure.
// Round 64 E09 provenance & prior-upload checker. Local evidence only:
// embedded-metadata inventory + SHA-256 + image perceptual hashes, and
// reverse-search links that act only on the user's click (a local file
// must be uploaded by the user on that site; nothing is sent here).
// Head/tail scan bounds keep memory flat on huge audio/video; the
// partial scan is stated, and SHA-256 still streams the whole file.
export const PROV_HEAD_BYTES=8*1024*1024,PROV_TAIL_BYTES=256*1024;
async function perceptualHashes(file){
  if(typeof createImageBitmap!=='function')return null;
  let bmp=null;
  try{
    bmp=await createImageBitmap(file);
    const canvas=document.createElement('canvas');
    canvas.width=32;canvas.height=32;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return null;
    ctx.drawImage(bmp,0,0,32,32);
    const px=ctx.getImageData(0,0,32,32).data,gray=new Float64Array(32*32);
    for(let i=0;i<gray.length;i++)
      gray[i]=0.299*px[i*4]+0.587*px[i*4+1]+0.114*px[i*4+2];
    return {dHash:dHashFromGray(gray,32,32),
      aHash:aHashFromGray(gray,32,32)};
  }catch{return null;}
  finally{bmp?.close?.();}
}
export function provenanceSection(st,{el,filePicker,resultTable,dataTable,
    downloadText,field,textInput,formatBytes,t,sha256Hex}={}){
  const out=el('div',{class:'tool-out'});
  const urlInput=textInput('',{placeholder:t('delivery.e09.provUrlPlaceholder')});
  let generation=0;
  const picker=filePicker({label:t('delivery.e09.provChoose'),
    accept:'image/*,audio/*,video/*,.mp4,.mov,.m4a,.mp3,.wav,.flac,.ogg,.jpg,.jpeg,.png,.gif,.webp',
    multiple:false,limitMB:8192,onFiles:async files=>{
    const gen=++generation,[file]=files;
    if(!file)return;
    out.replaceChildren(el('p',{role:'status',class:'hint'},
      t('delivery.e09.provChecking')));
    try{
      const head=new Uint8Array(await file
        .slice(0,Math.min(file.size,PROV_HEAD_BYTES)).arrayBuffer());
      const tail=file.size>PROV_HEAD_BYTES
        ?new Uint8Array(await file
          .slice(file.size-PROV_TAIL_BYTES).arrayBuffer()):null;
      const inventory=inventoryProvenance(head,{fileName:file.name,
        mime:file.type,totalSize:file.size,tailBytes:tail});
      const sha256=await sha256Hex(file);
      const perceptual=inventory.kind==='image'
        ?await perceptualHashes(file):null;
      if(gen!==generation)return;
      // Handoff builder validates the pasted URL; an invalid one is a
      // stated error, and no link is rendered from it.
      const reverse=reverseSearchHandoffs({kind:inventory.kind,
        imageUrl:urlInput.value});
      const report=provenanceReport({fileName:file.name,
        size:file.size,sha256,dHash:perceptual?.dHash||'',
        aHash:perceptual?.aHash||'',inventory});
      const rows=[[t('delivery.common.file'),file.name],
        [t('delivery.e09.provFormat'),`${inventory.format} (${inventory.kind})`],
        [t('delivery.e09.provScanned'),t('delivery.e09.provScannedValue',
          {scanned:formatBytes(inventory.scannedBytes),
           total:formatBytes(inventory.totalSize)})],
        [t('delivery.e09.provSha'),sha256]];
      if(perceptual)rows.push([t('delivery.e09.provDhash'),perceptual.dHash],
        [t('delivery.e09.provAhash'),perceptual.aHash]);
      const children=[resultTable(rows)];
      if(inventory.partialScan)children.push(el('p',
        {role:'status',class:'status warn'},t('delivery.e09.provPartial')));
      if(inventory.unsupported)children.push(el('p',
        {role:'status',class:'status warn'},t('delivery.e09.provUnsupported')));
      else children.push(el('p',{class:'hint'},
        `${t('delivery.e09.provChecked')}: ${inventory.checked.join(', ')}`));
      if(inventory.findings.length)children.push(dataTable(
        [t('delivery.e09.provFinding'),t('delivery.e09.provDetail')],
        inventory.findings.map(f=>[f.where?`${f.kind} [${f.where}]`:f.kind,
          f.detail])));
      else if(!inventory.unsupported)children.push(el('p',
        {role:'status',class:'status warn'},t('delivery.e09.provNoFindings')));
      if(inventory.embeddedUrls.length)children.push(
        el('h3',{},t('delivery.e09.provUrls')),
        dataTable([t('delivery.e09.provUrls')],
          inventory.embeddedUrls.map(u=>[u])));
      if(inventory.embeddedIds.length)children.push(
        el('h3',{},t('delivery.e09.provIds')),
        dataTable([t('delivery.e09.provIds')],
          inventory.embeddedIds.map(u=>[u])));
      if(inventory.kind==='image')children.push(el('p',{class:'hint'},
        perceptual?t('delivery.e09.provHashNote')
          :t('delivery.e09.provNoPerceptual')));
      if(reverse.handoffs.length)children.push(
        el('h3',{},t('delivery.e09.provReverseTitle')),
        el('p',{class:'hint'},reverse.reason),
        el('div',{class:'controls'},...reverse.handoffs.map(h=>
          el('a',{href:h.url,target:'_blank',rel:'noopener noreferrer',
            class:'btn'},h.requiresUpload
              ?t('delivery.e09.provReverseUpload',{service:h.service})
              :t('delivery.e09.provReverseUrl',{service:h.service})))));
      else children.push(el('p',{class:'hint'},
        t('delivery.e09.provAudioVideoNote')),el('p',{class:'hint'},
        reverse.reason));
      children.push(el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>downloadText(report.json,
          'provenance-report.json','application/json')},
          t('delivery.common.downloadReportJson')),
        el('button',{class:'btn',onclick:()=>downloadText(report.txt,
          'provenance-report.txt','text/plain;charset=utf-8')},
          t('delivery.common.downloadReportTxt'))));
      out.replaceChildren(...children);
      st.ok(t('delivery.e09.provDone'));
    }catch(e){if(gen===generation){
      out.replaceChildren();st.error(e.message);}}
  }});
  return el('div',{},el('h3',{},t('delivery.e09.provTitle')),
    el('p',{class:'hint'},t('delivery.e09.provHint')),
    el('div',{class:'controls'},
      field(t('delivery.e09.provUrlField'),urlInput)),
    picker,out);
}
