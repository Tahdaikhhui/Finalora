// Pure image math: palette from RGBA pixels, preset comparisons.
export function extractPalette(rgba,{colors=6,sampleStep=4}={}){
  const buckets=new Map();
  for(let i=0;i<rgba.length;i+=4*sampleStep){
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
  const exact=w===p.w&&h===p.h, sameAspect=Math.abs(w/h-p.w/p.h)<0.01;
  return {...p,exact,sameAspect,verdict:exact?'Exact match':sameAspect?'Same aspect, different size':'Different aspect'};
}
export function estimateSizeBytes(durationSec,videoMbps,audioKbps){
  return durationSec*(videoMbps*1e6+audioKbps*1e3)/8;
}
export function bitrateMbps(fileBytes,durationSec){
  return durationSec>0?fileBytes*8/durationSec/1e6:0;
}
