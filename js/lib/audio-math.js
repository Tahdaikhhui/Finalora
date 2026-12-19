// Pure audio sample math on Float32Array-like channel data.
export const dbfs=lin=>!(lin>0)?-Infinity:20*Math.log10(lin);
export function peakOf(ch){let p=0;for(let i=0;i<ch.length;i++){const a=Math.abs(ch[i]);if(a>p)p=a;}return p;}
export function rmsOf(ch){if(!ch.length)return 0;let s=0,n=0;
  for(let i=0;i<ch.length;i++){if(Number.isFinite(ch[i])){s+=ch[i]*ch[i];n++;}}
  return n?Math.sqrt(s/n):0;}
export function analyzeChannels(channels,sampleRate){
  const sr=Number.isFinite(sampleRate)&&sampleRate>0?sampleRate:0;
  const per=channels.map(ch=>{const peak=peakOf(ch),rms=rmsOf(ch);
    return {peak,peakDb:dbfs(peak),rms,rmsDb:dbfs(rms)};});
  const peak=Math.max(...per.map(p=>p.peak),0);
  let correlation=null;
  if(channels.length>=2){const[a,b]=channels;let ab=0,aa=0,bb=0;const n=Math.min(a.length,b.length);
    for(let i=0;i<n;i++){if(!Number.isFinite(a[i])||!Number.isFinite(b[i]))continue;
      ab+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
    correlation=(aa&&bb)?Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb))):0;}
  return {perChannel:per,peak,peakDb:dbfs(peak),correlation,
    duration:channels[0]&&sr?channels[0].length/sr:0,
    // Integrated loudness ESTIMATE: RMS-based with -0.691 offset convention.
    // This is NOT a validated BS.1770 LUFS measurement (no K-weighting/gating).
    loudnessEstimateDb:per.length?dbfs(Math.sqrt(per.reduce((s,p)=>s+p.rms*p.rms,0)/per.length))-0.691:-Infinity};
}
export function clippingStats(channels,threshold=0.999){
  threshold=Number.isFinite(threshold)?Math.min(1,Math.max(0,threshold)):0.999;
  let count=0,total=0,longest=0;
  for(const ch of channels){let run=0;for(let i=0;i<ch.length;i++){total++;
    if(Math.abs(ch[i])>=threshold){count++;run++;if(run>longest)longest=run;}else run=0;}}
  return {count,total,percent:total?count/total*100:0,longestRun:longest,threshold};
}
export function silenceRegions(channels,sampleRate,{thresholdDb=-45,minSeconds=0.3}={}){
  if(!channels.length||!Number.isFinite(sampleRate)||sampleRate<=0) return [];
  thresholdDb=Number.isFinite(thresholdDb)?Math.min(0,Math.max(-120,thresholdDb)):-45;
  minSeconds=Number.isFinite(minSeconds)?Math.max(0,minSeconds):0.3;
  const thr=Math.pow(10,thresholdDb/20),n=channels[0]?.length||0,win=Math.max(1,Math.floor(sampleRate*0.01));
  const regions=[];let start=null;
  for(let i=0;i<n;i+=win){
    let peak=0;for(const ch of channels)for(let j=i;j<Math.min(i+win,ch.length);j++){const a=Math.abs(ch[j]);if(a>peak)peak=a;}
    if(peak<thr){if(start===null)start=i;}
    else if(start!==null){if((i-start)/sampleRate>=minSeconds)regions.push({start:start/sampleRate,end:i/sampleRate});start=null;}
  }
  if(start!==null&&(n-start)/sampleRate>=minSeconds)regions.push({start:start/sampleRate,end:n/sampleRate});
  return regions;
}
export function normalizeGain(peak,targetDb=-1){
  targetDb=Number.isFinite(targetDb)?Math.min(0,targetDb):-1; // never target above 0 dBFS
  return peak>0?Math.pow(10,targetDb/20)/peak:1;
}
export function applyGain(channels,gain){
  gain=Number.isFinite(gain)&&gain>=0?gain:1;
  return channels.map(ch=>{const o=new Float32Array(ch.length);
    for(let i=0;i<ch.length;i++)o[i]=Math.max(-1,Math.min(1,(ch[i]||0)*gain));return o;});
}
export function fadeChannels(channels,sampleRate,{fadeIn=0,fadeOut=0,curve='linear'}={}){
  // 's-curve' = smoothstep (gentle at both ends); unknown curves = linear.
  const shape=x=>curve==='equal-power'?Math.sin(x*Math.PI/2)
    :curve==='s-curve'?x*x*(3-2*x):x;
  const clampSec=v=>Number.isFinite(v)?Math.max(0,v):0;
  return channels.map(ch=>{const o=Float32Array.from(ch);const n=o.length;
    // Fades longer than the clip are clamped; overlapping in/out fades compound.
    const fi=Math.min(n,Math.floor(clampSec(fadeIn)*sampleRate));
    const fo=Math.min(n,Math.floor(clampSec(fadeOut)*sampleRate));
    for(let i=0;i<fi;i++)o[i]*=shape(fi>1?i/(fi-1):0);
    for(let i=0;i<fo;i++)o[n-1-i]*=shape(fo>1?i/(fo-1):0);
    return o;});
}
export function trimChannels(channels,sampleRate,startSec,endSec){
  const s=Math.max(0,Math.floor((Number.isFinite(startSec)?startSec:0)*sampleRate));
  const e=Math.max(s,Math.ceil((Number.isFinite(endSec)?endSec:0)*sampleRate));
  return channels.map(ch=>ch.slice(Math.min(s,ch.length),Math.min(ch.length,e)));
}
export function encodeWav(channels,sampleRate,{bitDepth=16}={}){ // 16/24-bit PCM
  const nCh=channels.length,n=channels[0]?.length||0;
  if(!nCh) throw new Error('No audio channels to export.');
  if(!n) throw new Error('No audio samples to export — the selected range is empty.');
  if(channels.some(ch=>ch.length!==n))
    throw new Error('Audio channels have different lengths; refusing to pad with silence silently.');
  if(!Number.isFinite(sampleRate)||sampleRate<=0) throw new Error('Invalid sample rate.');
  const bps=bitDepth===24?3:2,bytes=44+n*nCh*bps;
  if(bytes>0xFFFFFFFF) throw new Error('Export would exceed the 4 GB WAV (RIFF) limit. Trim the audio first.');
  const buf=new ArrayBuffer(bytes),v=new DataView(buf);
  const wstr=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
  wstr(0,'RIFF');v.setUint32(4,bytes-8,true);wstr(8,'WAVEfmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,nCh,true);v.setUint32(24,sampleRate,true);
  v.setUint32(28,sampleRate*nCh*bps,true);v.setUint16(32,nCh*bps,true);v.setUint16(34,bps*8,true);
  wstr(36,'data');v.setUint32(40,n*nCh*bps,true);
  let o=44;for(let i=0;i<n;i++)for(let c=0;c<nCh;c++){
    const raw=channels[c][i];const s=Number.isFinite(raw)?Math.max(-1,Math.min(1,raw)):0;
    if(bps===3){const q=Math.round(s<0?s*0x800000:s*0x7FFFFF);
      v.setUint8(o,q&0xff);v.setUint8(o+1,(q>>8)&0xff);v.setUint8(o+2,(q>>16)&0xff);o+=3;}
    else{v.setInt16(o,s<0?s*0x8000:s*0x7FFF,true);o+=2;}}
  return new Uint8Array(buf);
}
export function waveformPeaks(ch,buckets=800){
  buckets=Math.max(1,Math.floor(Number.isFinite(buckets)?buckets:800));
  const count=Math.min(buckets,ch.length),out=[];
  for(let b=0;b<count;b++){
    const from=Math.floor(b*ch.length/count),to=Math.max(from+1,Math.floor((b+1)*ch.length/count));
    let mn=Infinity,mx=-Infinity;
    for(let j=from;j<to;j++){const v=ch[j];if(v<mn)mn=v;if(v>mx)mx=v;}
    out.push([Number.isFinite(mn)?mn:0,Number.isFinite(mx)?mx:0]);
  }
  return out;
}

// Mono mixdown: mean of channels (no gain compensation beyond averaging,
// so correlated stereo drops ~6 dB vs a single channel — labelled in UI).
export function mixdownMono(channels){
  if(!channels.length)throw new Error('No audio channels to mix down.');
  const n=Math.min(...channels.map(c=>c.length)),out=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(const ch of channels)s+=Number.isFinite(ch[i])?ch[i]:0;
    out[i]=Math.max(-1,Math.min(1,s/channels.length));}
  return [out];
}
// Linear-interpolation resample. Honest quality note: no anti-alias filter,
// so downsampling can alias; the UI prefers OfflineAudioContext (browser
// resampler) and labels this fallback when used. Pure + unit-tested.
export function resampleLinear(channels,fromRate,toRate){
  if(!Number.isFinite(fromRate)||fromRate<=0||!Number.isFinite(toRate)||toRate<=0)
    throw new Error('Invalid sample rate for resampling.');
  if(fromRate===toRate)return channels.map(ch=>Float32Array.from(ch));
  const ratio=toRate/fromRate;
  return channels.map(ch=>{
    const n=Math.max(1,Math.round(ch.length*ratio)),out=new Float32Array(n);
    for(let i=0;i<n;i++){const pos=i/ratio,j=Math.floor(pos),f=pos-j;
      const a=ch[Math.min(j,ch.length-1)]||0,b=ch[Math.min(j+1,ch.length-1)]||0;
      out[i]=a+(b-a)*f;}
    return out;});
}

// Per-channel DC offset / zero-crossing rate and stereo mid/side facts
// (A06). DC offset is the mean sample value (a healthy recording sits at
// ~0); zero-crossing rate is crossings per second. Mid = (L+R)/2 is what
// a mono mixdown hears; side = (L-R)/2 is the stereo-only content, so
// side/mid level shows how much survives mono playback.
export function channelStats(channels,sampleRate){
  const sr=Number.isFinite(sampleRate)&&sampleRate>0?sampleRate:0;
  return channels.map(ch=>{
    let sum=0,count=0,crossings=0,prev=0;
    for(let i=0;i<ch.length;i++){
      const v=ch[i];if(!Number.isFinite(v))continue;
      sum+=v;count++;
      if(count>1&&((prev<0&&v>=0)||(prev>=0&&v<0)))crossings++;
      prev=v;
    }
    return {dcOffset:count?sum/count:0,
      zeroCrossings:crossings,
      zeroCrossingRate:sr&&count?crossings/(count/sr):0};
  });
}
export function stereoStats(channels){
  if(!channels||channels.length<2)return null;
  const [l,r]=channels,n=Math.min(l.length,r.length);
  let midSq=0,sideSq=0,monoPeak=0,count=0;
  for(let i=0;i<n;i++){
    if(!Number.isFinite(l[i])||!Number.isFinite(r[i]))continue;
    const mid=(l[i]+r[i])/2,side=(l[i]-r[i])/2;
    midSq+=mid*mid;sideSq+=side*side;count++;
    const a=Math.abs(mid);if(a>monoPeak)monoPeak=a;
  }
  if(!count)return null;
  const midRms=Math.sqrt(midSq/count),sideRms=Math.sqrt(sideSq/count);
  return {midRms,sideRms,monoPeak,monoPeakDb:dbfs(monoPeak),
    widthDb:midRms>0?dbfs(sideRms/midRms):-Infinity};
}
