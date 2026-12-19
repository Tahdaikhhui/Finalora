// Finalora batch worker — plain module worker, zero-build.
//
// Loaded by js/lib/batch.js via new URL('../worker.js', import.meta.url)
// (this file is js/worker.js) with {type:'module'}. Same-origin, so the
// index.html CSP worker-src 'self' permits it; no blob: worker is used.
//
// Jobs (protocol + validation live in js/lib/batch.js, shared with the
// client and the Node tests):
//   hash     — client streams each file in transferable ArrayBuffer
//              chunks; this worker hashes incrementally (pure Sha256 from
//              js/lib/hash.js) and acknowledges every chunk with real
//              byte progress, so neither side holds a whole large file.
//   captions — parse/validate many SRT/VTT texts with the pure logic in
//              js/lib/captions.js (no DOM code is imported here).
//   images   — decode with createImageBitmap, resize/compress with
//              OffscreenCanvas.convertToBlob, transfer result buffers
//              back. If those APIs are missing in this worker, the ready
//              handshake says so and the client falls back to the main
//              thread with that reason — nothing is simulated here.
//   zip      — store-only ZIP packaging. Blob inputs arrive by
//              reference; bounded slices are CRC-scanned for real byte
//              progress, then the archive Blob is composed from header
//              parts + the input Blobs (js/lib/zip.js buildZipBlob), so
//              this worker's JS heap never holds the whole archive or
//              all inputs as ArrayBuffers. The composed Blob clones
//              back to the client by reference.
//   audio    — analysis of already-decoded PCM (transferable
//              Float32Array copies): peak/RMS/correlation, clipping,
//              silence, BS.1770 loudness via the pure logic in
//              js/lib/audio-math.js + js/lib/loudness.js. WebAudio
//              decoding itself is main-thread-only and stays there.
//
// Cancellation is cooperative: a cancel message flags the job and the
// loops below stop between chunks/items (they yield between items so the
// message can be delivered) and acknowledge with a cancelled message.
// One single long synchronous step (one huge caption parse, one encode)
// cannot be interrupted from inside; the client terminates and respawns
// the worker if no acknowledgement arrives within its grace period.

import {validateJobMessage,createHashSession,runCaptionValidation,
  processImageItems,runZipPackaging,runAudioAnalysis,
  BatchCancelledError} from './lib/batch.js';
import {Sha256} from './lib/hash.js';
import {parseSubtitles,analyzeCues} from './lib/captions.js';

const capabilities={
  offscreenCanvas:typeof OffscreenCanvas==='function',
  createImageBitmap:typeof createImageBitmap==='function',
  convertToBlob:typeof OffscreenCanvas==='function'&&
    typeof OffscreenCanvas.prototype?.convertToBlob==='function',
};

const cancelled=new Set();
const hashSessions=new Map();
const active=new Set();

const post=(msg,transfer)=>self.postMessage(msg,transfer||[]);
const postError=(id,e)=>post({kind:'error',id,error:{
  name:e?.name||'Error',message:e?.message||String(e),
  code:e?.code||'worker-error'}});
const postProgress=(id,p)=>post({kind:'progress',id,done:p.done,
  total:p.total,unit:p.unit,itemIndex:p.itemIndex});

// Image platform backed by OffscreenCanvas. Sizing, pixel guards, format
// honesty (no mislabelled PNG-for-WebP) live in processImageItems, shared
// with the main-thread fallback so both engines produce the same results.
const workerImagePlatform={
  async decode(item){
    const blob=item.blob||new Blob([item.buffer],{type:item.type||''});
    let bmp;
    try{bmp=await createImageBitmap(blob);}
    catch{
      throw Object.assign(new Error(
        `Browser could not decode "${item.name}" in the worker.`),
        {code:'decode-failed'});
    }
    return {source:bmp,width:bmp.width,height:bmp.height,
      dispose:()=>{try{bmp.close?.();}catch{/* closed */}}};
  },
  async encode({source,width,height,format,quality,background}){
    const canvas=new OffscreenCanvas(width,height);
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('OffscreenCanvas 2D context is not available in this worker.');
    if(background){ctx.fillStyle=background;ctx.fillRect(0,0,width,height);}
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(source,0,0,width,height);
    return canvas.convertToBlob({type:format,quality});
  },
};

async function runCaptionsJob(id,payload){
  const results=await runCaptionValidation(payload.items,{
    parse:parseSubtitles,analyze:analyzeCues,
    isCancelled:()=>cancelled.has(id),
    onProgress:p=>postProgress(id,p)});
  if(cancelled.has(id))throw new BatchCancelledError();
  post({kind:'result',id,result:{results}});
}

async function runImagesJob(id,payload){
  if(!capabilities.offscreenCanvas||!capabilities.createImageBitmap||
     !capabilities.convertToBlob){
    // The client normally learns this from the ready handshake and never
    // sends the job; if it does anyway, refuse honestly so it can fall
    // back instead of producing partial or simulated output.
    throw Object.assign(new Error(
      'OffscreenCanvas image processing is not available in this worker.'),
      {code:'unsupported'});
  }
  const results=await processImageItems(payload.items,payload.options,
    workerImagePlatform,{
      isCancelled:()=>cancelled.has(id),
      onProgress:p=>postProgress(id,p),
      onItem:(result,index)=>{
        if(result.ok){
          // Transfer the encoded bytes back zero-copy; the worker keeps
          // no copy (result.data is detached by the transfer).
          const buffer=result.data.buffer;
          post({kind:'item',id,index,result:{...result,data:buffer}},
            [buffer]);
        }else{
          post({kind:'item',id,index,result});
        }
      }});
  if(cancelled.has(id))throw new BatchCancelledError();
  post({kind:'result',id,result:{count:results.length}});
}

async function runZipJob(id,payload){
  const result=await runZipPackaging(payload.items,payload.options,{
    isCancelled:()=>cancelled.has(id),
    onProgress:p=>postProgress(id,p)});
  if(cancelled.has(id))throw new BatchCancelledError();
  // Blob clones back by reference; entries/totalBytes/archiveBytes are
  // plain data the client cross-checks against the Blob's real size.
  post({kind:'result',id,result});
}

async function runAudioJob(id,payload){
  const result=await runAudioAnalysis(payload.channels,payload.sampleRate,
    payload.options,{
      isCancelled:()=>cancelled.has(id),
      onProgress:p=>postProgress(id,p)});
  if(cancelled.has(id))throw new BatchCancelledError();
  post({kind:'result',id,result});
}

self.addEventListener('message',async event=>{
  const checked=validateJobMessage(event?.data);
  if(!checked.ok){
    const id=event?.data?.id;
    if(typeof id==='string'&&id)
      postError(id,Object.assign(new Error(checked.error),
        {code:'invalid-message'}));
    return;
  }
  const msg=checked.value;

  if(msg.kind==='cancel'){
    cancelled.add(msg.id);
    if(hashSessions.delete(msg.id)||!active.has(msg.id)){
      // Hash jobs stop immediately (the client has stopped sending
      // chunks); unknown/finished jobs acknowledge so the client never
      // waits out its grace period for a job that is already over.
      post({kind:'cancelled',id:msg.id});
      cancelled.delete(msg.id);
    }
    // Caption/image/zip/audio jobs acknowledge from their loop once it
    // observes the flag between items/slices/stages.
    return;
  }

  if(msg.kind==='hash-chunk'){
    const session=hashSessions.get(msg.id);
    if(!session){
      if(!cancelled.has(msg.id))
        postError(msg.id,new Error('Hash chunk arrived for an unknown job.'));
      return;
    }
    try{
      const {progress,completed,index}=session.addChunk(
        msg.itemIndex,new Uint8Array(msg.buffer));
      // Progress first: it is the client's per-chunk acknowledgement
      // (backpressure), then the finished item's digest if any.
      postProgress(msg.id,{...progress,itemIndex:index});
      if(completed)post({kind:'item',id:msg.id,index,result:completed});
    }catch(e){
      hashSessions.delete(msg.id);
      if(e instanceof BatchCancelledError||cancelled.has(msg.id))
        post({kind:'cancelled',id:msg.id});
      else postError(msg.id,e);
      cancelled.delete(msg.id);
    }
    return;
  }

  if(msg.kind==='hash-end'){
    const session=hashSessions.get(msg.id);
    hashSessions.delete(msg.id);
    if(cancelled.has(msg.id)){
      cancelled.delete(msg.id);
      post({kind:'cancelled',id:msg.id});
      return;
    }
    if(!session){
      postError(msg.id,new Error('Hash job ended before it started.'));
      return;
    }
    try{
      post({kind:'result',id:msg.id,result:{rows:session.finish()}});
    }catch(e){postError(msg.id,e);}
    return;
  }

  // kind === 'job'
  const {id,type,payload}=msg;
  // A duplicate id would overwrite a live session/job and let the
  // first job's finally delete the second's cancel/active state.
  if(active.has(id)||hashSessions.has(id)){
    postError(id,Object.assign(new Error(`Duplicate job id: ${id}`),
      {code:'invalid-message'}));
    return;
  }
  cancelled.delete(id);
  if(type==='hash'){
    // No initial progress message: progress messages are chunk
    // acknowledgements, and an unsolicited one would release the
    // client's backpressure early. First progress = first chunk hashed.
    try{
      hashSessions.set(id,createHashSession(payload.items,
        {Sha256Class:Sha256}));
    }catch(e){postError(id,e);} // never an unhandled rejection + hang
    return;
  }
  active.add(id);
  try{
    if(type==='captions')await runCaptionsJob(id,payload);
    else if(type==='images')await runImagesJob(id,payload);
    else if(type==='zip')await runZipJob(id,payload);
    else if(type==='audio')await runAudioJob(id,payload);
  }catch(e){
    if(e instanceof BatchCancelledError||cancelled.has(id))
      post({kind:'cancelled',id});
    else postError(id,e);
  }finally{
    active.delete(id);
    cancelled.delete(id);
  }
});

// Ready handshake: posting this proves the module worker actually loaded
// (imports resolved, no CSP block) and reports real worker capabilities.
post({kind:'ready',capabilities});
