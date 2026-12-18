// Pure audio sample math on Float32Array-like channel data.
export const dbfs=lin=>lin<=0?-Infinity:20*Math.log10(lin);
export function peakOf(ch){let p=0;for(let i=0;i<ch.length;i++){const a=Math.abs(ch[i]);if(a>p)p=a;}return p;}
export function rmsOf(ch){if(!ch.length)return 0;let s=0;for(let i=0;i<ch.length;i++)s+=ch[i]*ch[i];return Math.sqrt(s/ch.length);}
export function analyzeChannels(channels,sampleRate){
  const per=channels.map(ch=>({peak:peakOf(ch),peakDb:dbfs(peakOf(ch)),rms:rmsOf(ch),rmsDb:dbfs(rmsOf(ch))}));
  const peak=Math.max(...per.map(p=>p.peak),0);
  let correlation=null;
  if(channels.length>=2){const[a,b]=channels;let ab=0,aa=0,bb=0;const n=Math.min(a.length,b.length);
    for(let i=0;i<n;i++){ab+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
    correlation=(aa&&bb)?ab/Math.sqrt(aa*bb):0;}
  return {perChannel:per,peak,peakDb:dbfs(peak),correlation,
    duration:channels[0]?channels[0].length/sampleRate:0,
    // Integrated loudness ESTIMATE: RMS-based with -0.691 offset convention.
    // This is NOT a validated BS.1770 LUFS measurement (no K-weighting/gating).
    loudnessEstimateDb:per.length?dbfs(Math.sqrt(per.reduce((s,p)=>s+p.rms*p.rms,0)/per.length))-0.691:-Infinity};
}
export function clippingStats(channels,threshold=0.999){
  let count=0,total=0,longest=0;
  for(const ch of channels){let run=0;for(let i=0;i<ch.length;i++){total++;
    if(Math.abs(ch[i])>=threshold){count++;run++;if(run>longest)longest=run;}else run=0;}}
  return {count,total,percent:total?count/total*100:0,longestRun:longest,threshold};
}
export function silenceRegions(channels,sampleRate,{thresholdDb=-45,minSeconds=0.3}={}){
  const thr=Math.pow(10,thresholdDb/20),n=channels[0]?.length||0,win=Math.max(1,Math.floor(sampleRate*0.01));
  const regions=[];let start=null;
  for(let i=0;i<n;i+=win){
    let peak=0;for(const ch of channels)for(let j=i;j<Math.min(i+win,n);j++){const a=Math.abs(ch[j]);if(a>peak)peak=a;}
    if(peak<thr){if(start===null)start=i;}
    else if(start!==null){if((i-start)/sampleRate>=minSeconds)regions.push({start:start/sampleRate,end:i/sampleRate});start=null;}
  }
  if(start!==null&&(n-start)/sampleRate>=minSeconds)regions.push({start:start/sampleRate,end:n/sampleRate});
  return regions;
}
export function normalizeGain(peak,targetDb=-1){return peak>0?Math.pow(10,targetDb/20)/peak:1;}
export function applyGain(channels,gain){return channels.map(ch=>{const o=new Float32Array(ch.length);for(let i=0;i<ch.length;i++)o[i]=Math.max(-1,Math.min(1,ch[i]*gain));return o;});}
export function fadeChannels(channels,sampleRate,{fadeIn=0,fadeOut=0,curve='linear'}={}){
  const shape=x=>curve==='equal-power'?Math.sin(x*Math.PI/2):x;
  return channels.map(ch=>{const o=Float32Array.from(ch);const n=o.length;
    const fi=Math.min(n,Math.floor(fadeIn*sampleRate)),fo=Math.min(n,Math.floor(fadeOut*sampleRate));
    for(let i=0;i<fi;i++)o[i]*=shape(fi?i/fi:1);
    for(let i=0;i<fo;i++)o[n-1-i]*=shape(fo?i/fo:1);
    return o;});
}
export function trimChannels(channels,sampleRate,startSec,endSec){
  const s=Math.max(0,Math.floor(startSec*sampleRate));
  return channels.map(ch=>ch.slice(s,Math.min(ch.length,Math.ceil(endSec*sampleRate))));
}
export function encodeWav(channels,sampleRate){ // 16-bit PCM
  const nCh=channels.length,n=channels[0]?.length||0,bytes=44+n*nCh*2;
  const buf=new ArrayBuffer(bytes),v=new DataView(buf);
  const wstr=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
  wstr(0,'RIFF');v.setUint32(4,bytes-8,true);wstr(8,'WAVEfmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,nCh,true);v.setUint32(24,sampleRate,true);
  v.setUint32(28,sampleRate*nCh*2,true);v.setUint16(32,nCh*2,true);v.setUint16(34,16,true);
  wstr(36,'data');v.setUint32(40,n*nCh*2,true);
  let o=44;for(let i=0;i<n;i++)for(let c=0;c<nCh;c++){
    const s=Math.max(-1,Math.min(1,channels[c][i]||0));
    v.setInt16(o,s<0?s*0x8000:s*0x7FFF,true);o+=2;}
  return new Uint8Array(buf);
}
export function waveformPeaks(ch,buckets=800){
  const out=[],per=Math.max(1,Math.floor(ch.length/buckets));
  for(let i=0;i<ch.length;i+=per){let mn=1,mx=-1;for(let j=i;j<Math.min(i+per,ch.length);j++){if(ch[j]<mn)mn=ch[j];if(ch[j]>mx)mx=ch[j];}out.push([mn,mx]);}
  return out;
}
