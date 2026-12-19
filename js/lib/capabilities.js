// Capability detection, injectable `env` for tests. Honesty contract:
// interface presence is NOT proof a codec/config works — true=probed
// supported, false=absent/refused, null=present but not probed (render
// as unknown, never support). No DOM/uploads/encoding; only probes are
// isConfigSupported queries and opt-in probeModuleWorker().

const isFn=v=>typeof v==='function';
const errText=e=>(e&&e.message)?String(e.message):String(e);

// WebCodecs probe configs (720p30 representative target; results are
// per-configuration, never a blanket codec claim).
export const WEBCODECS_PROBE_CONFIGS=Object.freeze([
  Object.freeze({id:'h264',label:'H.264 (avc1)',
    config:Object.freeze({codec:'avc1.42001F',width:1280,height:720,
      bitrate:2_500_000,framerate:30})}),
  Object.freeze({id:'vp9',label:'VP9 (vp09)',
    config:Object.freeze({codec:'vp09.00.31.08',width:1280,height:720,
      bitrate:2_500_000,framerate:30})}),
  Object.freeze({id:'av1',label:'AV1 (av01)',
    config:Object.freeze({codec:'av01.0.04M.08',width:1280,height:720,
      bitrate:2_500_000,framerate:30})}),
]);

// MediaRecorder candidates for V10, best-first. Extension is what the
// downloaded file should be called if that mime type is the one used.
export const MEDIA_RECORDER_CANDIDATES=Object.freeze([
  Object.freeze({mimeType:'video/webm;codecs=vp9',extension:'webm'}),
  Object.freeze({mimeType:'video/webm;codecs=vp8',extension:'webm'}),
  Object.freeze({mimeType:'video/webm',extension:'webm'}),
  Object.freeze({mimeType:'video/mp4',extension:'mp4'}),
]);

// Synchronous presence detection. No probing side effects.
export function detectCapabilities(env=globalThis){
  const e=env||{};
  const nav=e.navigator||{};
  const storage=nav.storage||{};
  const cryptoObj=e.crypto||{};
  const subtle=cryptoObj.subtle||{};
  const mediaRecorderPresent=isFn(e.MediaRecorder);
  return {
    secureContext:typeof e.isSecureContext==='boolean'?e.isSecureContext:null,
    webCodecs:{
      videoEncoder:isFn(e.VideoEncoder),
      videoDecoder:isFn(e.VideoDecoder),
      audioEncoder:isFn(e.AudioEncoder),
      audioDecoder:isFn(e.AudioDecoder),
      // isConfigSupported presence only; per-codec support needs the
      // async probe below and is never inferred from this flag.
      videoEncoderConfigProbe:isFn(e.VideoEncoder)&&
        isFn(e.VideoEncoder.isConfigSupported),
    },
    mediaRecorder:{
      present:mediaRecorderPresent,
      mimeProbe:mediaRecorderPresent&&isFn(e.MediaRecorder.isTypeSupported),
    },
    // Presence only; opening OPFS can be refused — not "storage available".
    opfs:isFn(storage.getDirectory),
    offscreenCanvas:isFn(e.OffscreenCanvas),
    worker:isFn(e.Worker),
    // Unknown synchronously; see opt-in probeModuleWorker().
    moduleWorker:null,
    webCrypto:{
      present:!!e.crypto,
      subtleDigest:isFn(subtle.digest),
      getRandomValues:isFn(cryptoObj.getRandomValues),
    },
  };
}

// MediaRecorder mime probe: supported true/false, or null = unknown
// (never treat null as usable).
export function probeMediaRecorderMimeTypes(env=globalThis,
    candidates=MEDIA_RECORDER_CANDIDATES){
  const e=env||{};
  const list=(candidates||[]).map(c=>typeof c==='string'
    ?{mimeType:c,extension:c.includes('mp4')?'mp4':'webm'}:c);
  const canProbe=isFn(e.MediaRecorder)&&isFn(e.MediaRecorder.isTypeSupported);
  return list.map(({mimeType,extension})=>{
    if(!canProbe)return {mimeType,extension,supported:null,
      error:'MediaRecorder.isTypeSupported is not available in this browser.'};
    try{
      return {mimeType,extension,
        supported:e.MediaRecorder.isTypeSupported(mimeType)===true,error:null};
    }catch(err){
      return {mimeType,extension,supported:null,error:errText(err)};
    }
  });
}

// First candidate the browser affirmatively supports, or null. Unknown
// (null) rows are skipped: V10 must only record with a confirmed encoder.
export function firstSupportedMimeType(env=globalThis,
    candidates=MEDIA_RECORDER_CANDIDATES){
  return probeMediaRecorderMimeTypes(env,candidates)
    .find(r=>r.supported===true)||null;
}

// Per-config WebCodecs probe: creates no encoder, never throws; each
// row's supported is true/false/null (null = could not ask).
export async function probeWebCodecsConfig(env=globalThis,
    configs=WEBCODECS_PROBE_CONFIGS){
  // Allow probeWebCodecsConfig(configs) with the env omitted.
  if(Array.isArray(env)){configs=env;env=globalThis;}
  const e=env||{};
  const available=isFn(e.VideoEncoder);
  const probeable=available&&isFn(e.VideoEncoder.isConfigSupported);
  const list=(configs||[]).map(c=>c&&c.config?c
    :{id:String(c?.codec||'config'),label:String(c?.codec||'config'),config:c});
  const results=[];
  for(const {id,label,config} of list){
    const row={id,label,codec:config?.codec||null,config,
      supported:null,supportedConfig:null,error:null};
    if(!available){
      row.error='VideoEncoder is not available in this browser.';
    }else if(!probeable){
      row.error='VideoEncoder.isConfigSupported is not available, so codec support cannot be checked.';
    }else{
      try{
        const res=await e.VideoEncoder.isConfigSupported(config);
        row.supported=!!(res&&res.supported===true);
        // The browser may return a normalised config; keep it verbatim
        // for display/debugging, but never claim it was used to encode.
        row.supportedConfig=(res&&res.config)||null;
      }catch(err){
        row.error=errText(err);
      }
    }
    results.push(row);
  }
  return {available,probeable,results};
}

// Opt-in module-worker check (throwaway worker, always terminated);
// null = could not determine, not proof of no support. Never throws.
export async function probeModuleWorker(env=globalThis,{timeoutMs=3000}={}){
  // NaN/Infinity would fire immediately / overflow; clamp to a real wait
  // so a silent worker cannot retain the probe worker + object URL.
  timeoutMs=Number.isFinite(timeoutMs)
    ?Math.min(30000,Math.max(0,timeoutMs)):3000;
  const e=env||{};
  if(!isFn(e.Worker)||!isFn(e.Blob)||!e.URL||!isFn(e.URL.createObjectURL))
    return null;
  let worker=null,url=null;
  try{
    url=e.URL.createObjectURL(new e.Blob(
      ["self.onmessage=()=>self.postMessage('ok');"],
      {type:'text/javascript'}));
    worker=new e.Worker(url,{type:'module'});
    return await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(null),timeoutMs);
      worker.onmessage=()=>{clearTimeout(timer);resolve(true);};
      worker.onerror=()=>{clearTimeout(timer);resolve(null);};
      try{worker.postMessage('ping');}
      catch{clearTimeout(timer);resolve(null);}
    });
  }catch{
    return null;
  }finally{
    try{worker?.terminate?.();}catch{/* already gone */}
    try{if(url)e.URL.revokeObjectURL?.(url);}catch{/* best effort */}
  }
}
