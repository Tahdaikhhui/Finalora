// Publishing Passport asset inspection (Round 45 lazy split).
// inspectAsset/measurePdfPageCount moved verbatim from
// js/passport.js (loudness path adjusted; shared helpers under
// passport* aliases) so opening a project no longer statically
// ships hash.js/captions.js/audio-math.js, which only inspection
// uses. passport.js loads this via createLazyLoader (retries,
// never caches a rejection) on the first asset add; a load
// failure rejects the wrapper, the add handler records it in its
// per-file failures, nothing is added, re-picking retries.
// Helpers stay in passport.js, imported from there: a one-way
// cycle resolved by the dynamic import (passport.js never
// statically imports this module, so it has fully initialised —
// i18n catalogue registered — before this evaluates; direct test
// imports evaluate passport.js first). Same pattern as
// passport-exports.js (Round 44).
import {formatLimitMB} from './format.js';
import {aspectRatio} from './text.js';
import {parseSubtitles,analyzeCues} from './captions.js';
import {analyzeChannels,silenceRegions} from './audio-math.js';
import {sha256Hex} from './hash.js'; // streaming + non-secure-context fallback
import {t} from './i18n.js';
import {PASSPORT_LIMITS,passportAssetGate,detectKind,
  shapeLoudnessFacts,shapePdfPageCountFacts,
  passportStr,passportFiniteNum,passportGenId,passportSanitizeFacts}
  from '../passport.js';

// Vendored pdf-lib, loaded ONLY when a PDF asset is inspected in Passport
// (same same-origin file + SRI pin as Document Lab, js/tools/document.js;
// no third-party origin, file contents never leave the device). Passport
// itself stays lazy-loaded off the homepage, and this library is one more
// lazy step behind an explicit PDF add.
const PDF_LIB={src:'vendor/pdf-lib-1.17.1.min.js',
  integrity:'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI',
  global:'PDFLib'};
let pdfLibLoading=null;
function loadPdfLib(){
  if(typeof window!=='undefined'&&window[PDF_LIB.global])
    return Promise.resolve(window[PDF_LIB.global]);
  if(pdfLibLoading)return pdfLibLoading;
  pdfLibLoading=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    const timer=setTimeout(()=>{pdfLibLoading=null;s.remove();
      reject(new Error(t('passport.inspect.pdfLibTimeout')));},30000);
    s.src=PDF_LIB.src;s.integrity=PDF_LIB.integrity;
    s.onload=()=>{clearTimeout(timer);const lib=window[PDF_LIB.global];
      if(lib)resolve(lib);
      else{pdfLibLoading=null;
        reject(new Error(t('passport.inspect.pdfLibNoInit')));}};
    s.onerror=()=>{clearTimeout(timer);pdfLibLoading=null;s.remove();
      reject(new Error(t('passport.inspect.pdfLibLoadFailed')));};
    document.head.append(s);
  });
  return pdfLibLoading;
}
// Count PDF pages with pdf-lib. Loader is injectable for tests. The size
// cap is checked before any parse; the timeout guards a hanging parse
// promise (it cannot cancel CPU work already running in pdf-lib, which is
// why the cap matters). Every failure returns honest not-measured facts.
export async function measurePdfPageCount(file,{loadLib=loadPdfLib,
    timeoutMs=60000}={}){
  let headerValid=false;
  try{
    const head=new TextDecoder('latin1')
      .decode(await file.slice(0,1024).arrayBuffer());
    headerValid=head.startsWith('%PDF-');
  }catch{/* unreadable head: not measured, reported below */}
  if(!headerValid||file.size>PASSPORT_LIMITS.pdfPageCountMB*1024*1024)
    return shapePdfPageCountFacts({sizeBytes:file.size,headerValid});
  try{
    const {PDFDocument}=await loadLib();
    let timer;
    const doc=await Promise.race([
      PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:false}),
      new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error(
        t('passport.inspect.pdfCountTimeout',
          {seconds:String(Math.round(timeoutMs/1000))}))),timeoutMs);}),
    ]).finally(()=>clearTimeout(timer));
    return shapePdfPageCountFacts({sizeBytes:file.size,headerValid,
      pageCount:doc.getPageCount()});
  }catch(e){
    return shapePdfPageCountFacts({sizeBytes:file.size,headerValid,
      error:t('passport.inspect.pdfParseFailed',{error:e?.message||e})});
  }
}
// Exported for tests. Decode steps are time-bounded and a cancel
// during decode is honoured before the asset is returned — the hash
// signal alone left image/audio decode uncancellable and unbounded.
export async function inspectAsset(file,{signal,onProgress,decodeTimeoutMs}={}){
  const decodeMs=Number.isFinite(decodeTimeoutMs)&&decodeTimeoutMs>0
    ?decodeTimeoutMs
    :Math.min(120000,30000+Math.ceil((file.size||0)/(512*1024))*1000);
  // Deadline starts at first decode (hashing must not consume it),
  // shared across fallbacks; timeoutError = audio copy (Round 43).
  let decodeDeadline=null;
  const raceDecode=(promise,onLate,timeoutError)=>new Promise((resolve,reject)=>{
    decodeDeadline??=Date.now()+decodeMs;
    let settled=false;
    const timer=setTimeout(()=>{if(settled)return;settled=true;
      reject(new Error(timeoutError?timeoutError(decodeMs)
        :t('storage.imageDecodeTimeout',
          {name:file.name,seconds:String(Math.round(decodeMs/1000))})));},
      Math.max(0,decodeDeadline-Date.now()));
    Promise.resolve(promise).then(v=>{clearTimeout(timer);
      if(settled){try{onLate?.(v);}catch{/* already gone */}return;}
      settled=true;resolve(v);},
    err=>{clearTimeout(timer);if(!settled){settled=true;reject(err);}});
  });
  const asset={id:passportGenId(),name:passportStr(file.name,300),displayName:null,
    size:file.size,type:file.type||t('passport.inspect.typeUnknown'),
    addedAt:new Date().toISOString(),sha256:null,kind:detectKind(file),
    recordSource:'device-inspection',facts:{}};
  const gate=passportAssetGate(asset.kind,file.size);
  try{asset.sha256=await sha256Hex(file,{signal,onProgress});}
  catch(e){
    // Cancel stops the whole add: the half-inspected asset is not
    // recorded and no success is claimed for it.
    if(e?.code==='cancelled'||e?.name==='AbortError')throw e;
    asset.facts.hashError=t('passport.inspect.hashFailed',
      {error:e.message||e});}
  try{
    if(!gate.decode&&(asset.kind==='image'||asset.kind==='video')){
      // Over the decode cap: hash + size recorded above; dimensions/
      // duration are stated as not measured, never guessed.
      asset.facts={...asset.facts,inspectionNote:
        asset.kind==='image'
          ?t('passport.inspect.imageTooLarge',
            {limit:formatLimitMB(gate.decodeMB)})
          :t('passport.inspect.videoTooLarge',
            {limit:formatLimitMB(gate.decodeMB)})};
    }else if(asset.kind==='image'){
      let width,height;
      let bitmapOk=false;
      if(typeof createImageBitmap==='function'){
        try{
          const bmp=await raceDecode(createImageBitmap(file),
            late=>late?.close?.());
          width=bmp.width;height=bmp.height;bmp.close?.();
          bitmapOk=!!(width&&height);
        }catch{bitmapOk=false;} // e.g. some SVG/AVIF: try <img> below
      }
      if(!bitmapOk){
        const url=URL.createObjectURL(file);
        try{const img=new Image();
          await raceDecode(new Promise((res,rej)=>{img.onload=res;img.onerror=()=>rej(new Error(t('passport.inspect.imageDecodeFailed')));img.src=url;}));
          width=img.naturalWidth;height=img.naturalHeight;
        }finally{URL.revokeObjectURL(url);}
      }
      if(!width||!height)throw new Error(t('passport.inspect.zeroDimensions'));
      asset.facts={...asset.facts,width,height,aspect:aspectRatio(width,height),
        megapixels:Math.round(width*height/1e5)/10,
        orientation:width>height?t('passport.inspect.orientationLandscape')
          :width<height?t('passport.inspect.orientationPortrait')
          :t('passport.inspect.orientationSquare')};
    }else if(asset.kind==='video'){
      const v=document.createElement('video');v.preload='metadata';v.muted=true;
      const url=URL.createObjectURL(file);
      try{
        await new Promise((res,rej)=>{
          const timer=setTimeout(()=>rej(new Error(t('passport.inspect.videoTimeout'))),15000);
          v.onloadedmetadata=()=>{clearTimeout(timer);res();};
          v.onerror=()=>{clearTimeout(timer);rej(new Error(t('passport.inspect.videoDecodeFailed')))};
          v.src=url;
        });
        const duration=passportFiniteNum(v.duration);
        asset.facts={...asset.facts,width:v.videoWidth||null,height:v.videoHeight||null,
          durationSec:duration,aspect:aspectRatio(v.videoWidth,v.videoHeight),
          ...(duration&&duration>0?{avgBitrateMbps:Math.round(file.size*8/duration/1e4)/100}:{}),
          ...(duration===null?{durationNote:t('passport.inspect.durationNote')}:{})};
      }finally{URL.revokeObjectURL(url);v.removeAttribute('src');v.load?.();}
    }else if(asset.kind==='audio'){
      if(!gate.decode){
        asset.facts={...asset.facts,inspectionNote:
          t('passport.inspect.audioTooLarge',
            {mb:String(PASSPORT_LIMITS.audioDecodeMB)})};
      }else{
        const Ctx=window.AudioContext||window.webkitAudioContext;
        if(!Ctx)throw new Error(t('passport.inspect.webAudioUnavailable'));
        const ctx=new Ctx();
        try{
          // Read + decode time-bounded (Round 43): wedged decoder
          // cannot hang the add; late result discarded, not measured.
          const buf=await raceDecode((async()=>
            ctx.decodeAudioData(await file.arrayBuffer()))(),null,
            ms=>t('passport.inspect.audioDecodeTimeout',
              {name:file.name,seconds:String(Math.round(ms/1000))}));
          const channels=Array.from({length:buf.numberOfChannels},(_,c)=>buf.getChannelData(c));
          const a=analyzeChannels(channels,buf.sampleRate);
          const regions=silenceRegions(channels,buf.sampleRate,{thresholdDb:-45,minSeconds:0.3});
          // True BS.1770 integrated LUFS on the already-decoded audio.
          // js/lib/loudness.js is imported lazily here — only when an
          // audio asset is actually inspected — so neither the homepage
          // nor a Passport visit without audio pays for it. A load or
          // measurement failure records loudness as not measured; peak
          // and silence facts above remain valid.
          let loudnessFacts;
          try{
            const {measureLoudness}=await import('./loudness.js');
            loudnessFacts=shapeLoudnessFacts(
              measureLoudness(channels,buf.sampleRate));
          }catch(e){
            loudnessFacts={loudnessLufs:null,
              loudnessNote:t('passport.inspect.loudnessFailed',
                {error:e?.message||e})};
          }
          asset.facts={...asset.facts,durationSec:Math.round(buf.duration*100)/100,
            sampleRate:buf.sampleRate,channels:buf.numberOfChannels,
            peakDbfs:isFinite(a.peakDb)?Math.round(a.peakDb*100)/100:null,
            ...loudnessFacts,
            silenceRegionCount:regions.length,
            silenceTotalSec:Math.round(regions.reduce((s,r)=>s+(r.end-r.start),0)*10)/10};
        }finally{try{await Promise.race([ctx.close?.(),
            new Promise(r=>setTimeout(r,2000))]);}
          catch{/* already closed; close must not re-hang a timeout */}}
      }
    }else if(asset.kind==='captions'){
      if(!gate.decode){
        asset.facts={...asset.facts,inspectionNote:
          t('passport.inspect.captionTooLarge',
            {mb:String(PASSPORT_LIMITS.captionInspectMB)})};
      }else{
        const p=parseSubtitles(await file.text()),a=analyzeCues(p.cues);
        asset.facts={...asset.facts,format:p.format,cues:p.cues.length,errors:p.errors.length,
          overlaps:a.overlaps.length,avgCps:a.avgCps,tooFast:a.tooFast,longLineCues:a.longLineCues,
          ...(p.cues.length?{firstCueMs:p.cues[0].start,lastCueMs:p.cues[p.cues.length-1].end}:{}),
          ...(p.errors.length?{firstErrors:p.errors.slice(0,3).map(e=>e.message).join('; ')}:{})};
      }
    }else if(asset.kind==='document'){
      // Loads vendored pdf-lib from this site (only now, only for a PDF)
      // and counts pages locally; see measurePdfPageCount for cap,
      // timeout and honest not-measured outcomes.
      asset.facts={...asset.facts,...await measurePdfPageCount(file)};
    }else{
      const ext=(file.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase()
        ||t('passport.inspect.extensionNone');
      asset.facts={...asset.facts,extension:ext,
        inspectionNote:t('passport.inspect.noDeepInspection')};
    }
  }catch(e){
    asset.facts={...asset.facts,
      inspectionError:t('passport.inspect.failed',{error:e.message||e})};
  }
  // Cancel pressed during decode (after hashing): the half-inspected
  // asset is dropped, never added as if the cancel had not happened.
  if(signal?.aborted)throw Object.assign(
    new Error('cancelled'),
    {name:'AbortError',code:'cancelled'});
  asset.facts=passportSanitizeFacts(asset.facts);
  return asset;
}
