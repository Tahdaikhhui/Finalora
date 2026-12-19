// Pure image math: palette from RGBA pixels, preset comparisons.
export function extractPalette(rgba,{colors=6,sampleStep=4}={}){
  colors=Math.max(1,Math.min(32,Math.floor(Number.isFinite(colors)?colors:6)));
  sampleStep=Math.max(1,Math.floor(Number.isFinite(sampleStep)?sampleStep:4));
  const buckets=new Map();
  for(let i=0;i+3<rgba.length;i+=4*sampleStep){
    if(rgba[i+3]<128) continue;
    const r=rgba[i]>>4,g=rgba[i+1]>>4,b=rgba[i+2]>>4,key=(r<<8)|(g<<4)|b;
    const e=buckets.get(key)||{count:0,r:0,g:0,b:0};
    e.count++;e.r+=rgba[i];e.g+=rgba[i+1];e.b+=rgba[i+2];buckets.set(key,e);
  }
  const sorted=[...buckets.values()].sort((a,b)=>b.count-a.count);
  const total=sorted.reduce((s,e)=>s+e.count,0)||1;
  const picked=[];
  for(const e of sorted){
    const r=Math.round(e.r/e.count),g=Math.round(e.g/e.count),b=Math.round(e.b/e.count);
    if(picked.some(p=>Math.abs(p.r-r)+Math.abs(p.g-g)+Math.abs(p.b-b)<48)) continue;
    picked.push({r,g,b,hex:'#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase(),
      percent:Math.round(e.count/total*1000)/10});
    if(picked.length>=colors) break;
  }
  return picked;
}
export const VIDEO_PRESETS=[
 {name:'1080p landscape',w:1920,h:1080},{name:'1440p landscape',w:2560,h:1440},
 {name:'4K UHD landscape',w:3840,h:2160},{name:'720p landscape',w:1280,h:720},
 {name:'Vertical 1080×1920',w:1080,h:1920},{name:'Square 1080×1080',w:1080,h:1080},
 {name:'Portrait 4:5 1080×1350',w:1080,h:1350}];
export function comparePreset(w,h,p){
  const exact=w===p.w&&h===p.h;
  const sameAspect=w>0&&h>0&&p.w>0&&p.h>0&&Math.abs(w/h-p.w/p.h)<0.01;
  return {...p,exact,sameAspect,verdict:exact?'Exact match':sameAspect?'Same aspect, different size':'Different aspect'};
}
export function estimateSizeBytes(durationSec,videoMbps,audioKbps){
  const d=Math.max(0,Number.isFinite(durationSec)?durationSec:0);
  const v=Math.max(0,Number.isFinite(videoMbps)?videoMbps:0);
  const a=Math.max(0,Number.isFinite(audioKbps)?audioKbps:0);
  return d*(v*1e6+a*1e3)/8;
}
export function bitrateMbps(fileBytes,durationSec){
  return durationSec>0&&Number.isFinite(durationSec)&&fileBytes>=0?fileBytes*8/durationSec/1e6:0;
}

// ---- Round 5: measured image facts (pure, testable) ----
// Alpha statistics over sampled RGBA pixels. Sampling is explicit so the
// UI can state "sampled" honestly instead of implying a full scan.
export function alphaStats(rgba,{sampleStep=4}={}){
  sampleStep=Math.max(1,Math.floor(Number.isFinite(sampleStep)?sampleStep:4));
  let sampled=0,transparent=0,translucent=0,opaque=0;
  for(let i=3;i<rgba.length;i+=4*sampleStep){
    sampled++;
    if(rgba[i]===0)transparent++;
    else if(rgba[i]<255)translucent++;
    else opaque++;
  }
  const pct=n=>sampled?Math.round(n/sampled*1000)/10:0;
  return {sampled,transparent,translucent,opaque,
    transparentPercent:pct(transparent),translucentPercent:pct(translucent),
    hasAlpha:transparent+translucent>0};
}
// Binary-search encoder quality (1..100) for a target byte size using a
// caller-supplied measured encode. Returns the best measured result at or
// under target when one exists; otherwise the smallest measured result,
// flagged reached:false. Never estimates: every size is an actual encode.
export async function findQualityForTarget(encodeAt,targetBytes,
    {minQuality=5,maxQuality=95,steps=7,onStep}={}){
  if(typeof encodeAt!=='function')throw new TypeError('encodeAt must be a function.');
  if(!Number.isFinite(targetBytes)||targetBytes<=0)
    throw new TypeError('Target size must be a positive number of bytes.');
  let lo=Math.max(1,Math.min(100,Math.floor(minQuality)));
  let hi=Math.max(lo,Math.min(100,Math.floor(maxQuality)));
  const tried=new Map();
  const measure=async q=>{
    if(!tried.has(q)){
      const r=await encodeAt(q);
      const size=typeof r==='number'?r:r?.size;
      if(!Number.isFinite(size)||size<0)
        throw new Error('Encoder returned no measurable size.');
      tried.set(q,{quality:q,size,result:r});
      onStep?.({quality:q,size,attempt:tried.size});
    }
    return tried.get(q);
  };
  // Probe the floor first: if even minimum quality exceeds the target,
  // say so honestly instead of searching a range that cannot succeed.
  const floor=await measure(lo);
  if(floor.size>targetBytes)
    return {...floor,reached:false,attempts:tried.size,
      note:'Even minimum quality exceeds the target at these dimensions — reduce dimensions (I03) or raise the target.'};
  let best=floor;
  for(let s=0;s<steps&&lo<=hi;s++){
    const mid=Math.floor((lo+hi)/2);
    const m=await measure(mid);
    if(m.size<=targetBytes){best=m;lo=mid+1;}
    else hi=mid-1;
  }
  return {...best,reached:true,attempts:tried.size,
    note:'Highest measured quality at or under the target.'};
}
// Centre-crop dimensions to reach a target ratio, with retained area.
export function cropToRatio(w,h,ratio){
  if(!(w>0&&h>0&&ratio>0))return null;
  let cw=w,ch=Math.round(w/ratio);
  if(ch>h){ch=h;cw=Math.round(h*ratio);}
  cw=Math.max(1,Math.min(w,cw));ch=Math.max(1,Math.min(h,ch));
  return {width:cw,height:ch,
    x:Math.floor((w-cw)/2),y:Math.floor((h-ch)/2),
    retainedPercent:Math.round(cw*ch/(w*h)*1000)/10,
    croppedPercent:Math.round((1-cw*ch/(w*h))*1000)/10};
}
// Thumbnail technical facts (guidance-labelled, not platform policy).
export function thumbnailFacts(w,h,fileBytes){
  const mp=w*h/1e6;
  return {megapixels:Math.round(mp*100)/100,
    bytesPerPixel:w*h>0?Math.round(fileBytes/(w*h)*100)/100:0,
    is1280x720:w===1280&&h===720,
    is16x9:Math.abs(w/h-16/9)<0.02,
    under2MB:fileBytes<2*1024*1024,
    minWidth640:w>=640,
    upscaleTo1280:w>0?Math.round(1280/w*100)/100:0};
}

// Fit-inside (letterbox) and fill (centre-crop) geometry of a source
// frame against a delivery preset: the scaled size, the pad bars a
// letterbox would add, and how much a fill-crop would retain. Pure
// geometry — no re-encode is implied.
export function presetFit(w,h,p){
  if(!(w>0&&h>0&&p?.w>0&&p?.h>0))return null;
  const fitScale=Math.min(p.w/w,p.h/h);
  const fitW=Math.max(1,Math.round(w*fitScale));
  const fitH=Math.max(1,Math.round(h*fitScale));
  const crop=cropToRatio(w,h,p.w/p.h);
  return {fitScale,fitW,fitH,
    padX:Math.max(0,Math.round((p.w-fitW)/2)),
    padY:Math.max(0,Math.round((p.h-fitH)/2)),
    fillCropW:crop.width,fillCropH:crop.height,
    fillRetainedPercent:crop.retainedPercent};
}

// ---- Round 36: JPEG XL decode verification (pure) ----
// Decode-only by platform reality: some browsers decode JPEG XL
// (Chrome 155+, Firefox 158+, Safari 17+ stills per
// docs/RESEARCH-NEXT-PHASE.md) but no browser encodes it, so exports
// stay JPEG/PNG/WebP. Name/type alone never proves a file is JPEG XL
// (renamed files are common), so the verdict combines the claim
// (isJxlFile) with the actual signature bytes (sniffJxlSignature)
// and whether this browser really decoded it.
// Claim check: image/jxl type (parameters tolerated) or .jxl name.
export function isJxlFile(file){
  if(!file||typeof file!=='object')return false;
  const type=String(file.type||'').toLowerCase().split(';')[0].trim();
  if(type==='image/jxl')return true;
  return /\.jxl$/i.test(String(file.name||'').trim());
}
// Signature check on the first bytes: raw codestream starts FF 0A;
// the ISO-BMFF container starts with the 12-byte 'JXL ' box signature
// 00 00 00 0C 4A 58 4C 20 0D 0A 87 0A. A truncated container prefix is
// NOT a match (only the full 12 bytes prove it), and a lone FF is not
// a codestream. Returns 'codestream' | 'container' | null.
const JXL_CONTAINER_SIG=[0x00,0x00,0x00,0x0C,0x4A,0x58,0x4C,0x20,
  0x0D,0x0A,0x87,0x0A];
export function sniffJxlSignature(bytes){
  if(!bytes||typeof bytes.length!=='number')return null;
  if(bytes.length>=2&&bytes[0]===0xFF&&bytes[1]===0x0A)
    return 'codestream';
  if(bytes.length>=JXL_CONTAINER_SIG.length
    &&JXL_CONTAINER_SIG.every((v,i)=>bytes[i]===v))return 'container';
  return null;
}
// Verdict for the load flow / inspector. Statuses:
//   'decoded'            real JXL signature, this browser decoded it
//   'unsupported'        real JXL signature, decode failed here
//   'signature-mismatch' claims .jxl/image/jxl but signature is not
//                        JPEG XL (decoded flag says whether the
//                        browser decoded whatever it really is)
//   'not-jxl'            no claim and no signature; generic handling
export function jxlVerdict({file,signature=null,decoded=false}={}){
  const claimed=isJxlFile(file);
  const sig=(signature==='codestream'||signature==='container')
    ?signature:null;
  if(sig)return {claimed,signature:sig,
    status:decoded?'decoded':'unsupported'};
  if(claimed)return {claimed,signature:null,
    status:'signature-mismatch'};
  return {claimed,signature:null,status:'not-jxl'};
}
