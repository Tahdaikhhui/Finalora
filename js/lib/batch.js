// Phase C batch engine client + pure job logic.
//
// A plain module Web Worker (js/worker.js, zero-build) runs five job types
// off the main thread: SHA-256 hashing (streamed to the worker in
// transferable ArrayBuffer chunks, so neither side holds a whole large file),
// caption batch validation (pure js/lib/captions.js logic), image batch
// resize/compress (OffscreenCanvas + createImageBitmap in the worker),
// store-only ZIP packaging (Blob inputs cross by reference; the worker
// CRC-scans bounded slices and composes the archive Blob from parts, so
// its JS heap never holds the whole archive or all inputs — see
// js/lib/zip.js buildZipBlob), and decoded-audio analysis (transferable
// Float32Array copies analysed with the pure js/lib/audio-math.js +
// js/lib/loudness.js logic; WebAudio decoding itself stays on the main
// thread, because decodeAudioData is not available in workers).
//
// Honesty contract:
//  - The worker is spawned lazily, only when a job actually runs, and must
//    answer a ready handshake before any payload is sent. Module-worker
//    support therefore never has to be guessed: if construction, the
//    handshake, or the worker's own capability report says the worker path
//    is unavailable, the same job runs on the main thread and the caller is
//    told the exact reason (engine label "Main thread fallback — <reason>").
//  - Progress is always real counts: bytes actually hashed (acknowledged by
//    the worker per chunk), or items actually finished. No timers, no
//    estimated percentages.
//  - Cancellation is cooperative first: an AbortSignal sends a cancel
//    message and the worker stops between chunks/items and acknowledges.
//    Only if no acknowledgement arrives within the cancel grace period
//    (e.g. one very long encode) is the worker terminated; the next job
//    then respawns a fresh worker. Cancel/timeout never silently re-run
//    the job on the main thread — that would defeat the user's intent.
//  - Main-thread fallback jobs carry the same inactivity timeout as
//    worker jobs (progress resets it; silence fails honestly), so a
//    wedged fallback decode/encode/read cannot hang forever, while a
//    long GB streaming job that keeps reporting progress is not
//    killed for its total duration.
//  - A worker that fails to start is remembered for the page session so
//    every later job goes straight to the fallback instead of respawning
//    into the same failure. Reloading the page retries.
//
// This module is imported by js/worker.js for the shared pure logic
// (message validation, hash session, caption summary, image item loop), so
// nothing at module top level may touch the DOM or spawn anything.

import {Sha256} from './hash.js';
import {parseSubtitles,analyzeCues} from './captions.js';
import {detectCapabilities} from './capabilities.js';
import {buildZipBlob} from './zip.js';
import {clippingStats,silenceRegions,peakOf,rmsOf,dbfs}
  from './audio-math.js';
import {measureLoudness} from './loudness.js';

export const JOB_TYPES=Object.freeze(['hash','captions','images','zip','audio']);
export const BATCH_CHUNK_BYTES=1024*1024;          // 1 MiB hash chunks
export const DEFAULT_HANDSHAKE_TIMEOUT_MS=5000;
export const DEFAULT_JOB_TIMEOUT_MS=10*60*1000;    // inactivity, not total
export const DEFAULT_CANCEL_GRACE_MS=2000;
// Inactivity timeout: 0/Infinity explicitly disable it; NaN/negative
// are caller bugs and must fall back to the default, never silently
// disable the only guard against a wedged worker.
export const normalizeJobTimeoutMs=v=>v===undefined||Number.isNaN(Number(v))
  ||Number(v)<0?DEFAULT_JOB_TIMEOUT_MS
  :Math.min(Number(v),2147483647);
const MAX_HASH_ITEMS=10000,MAX_CAPTION_ITEMS=1000,MAX_IMAGE_ITEMS=2000;
const MAX_ZIP_ITEMS=65535,MAX_AUDIO_CHANNELS=32;
// Above this many decoded samples the Float32Array copy sent to the
// worker would exceed 1 GiB; the job then runs on the main thread with
// that reason labelled instead of failing (see analyzeAudio).
export const MAX_WORKER_AUDIO_SAMPLES=256*1024*1024;
const MAX_CAPTION_CHARS=64*1024*1024,MAX_CHUNK_BYTES=16*1024*1024;
// Item/chunk caps (docs/LARGE-FILES.md): none caps one hash/ZIP file's
// bytes — those stream one chunk in flight, so GB files cost small-file
// heap, only more time. Caps bound lists, messages, decoded copies.
export const BATCH_LIMITS=Object.freeze({
  hashItems:MAX_HASH_ITEMS,captionItems:MAX_CAPTION_ITEMS,
  captionChars:MAX_CAPTION_CHARS,imageItems:MAX_IMAGE_ITEMS,
  zipItems:MAX_ZIP_ITEMS,audioChannels:MAX_AUDIO_CHANNELS,
  chunkBytes:BATCH_CHUNK_BYTES,maxChunkBytes:MAX_CHUNK_BYTES,
  workerAudioSamples:MAX_WORKER_AUDIO_SAMPLES});
const IMAGE_FORMATS=Object.freeze(['image/jpeg','image/png','image/webp']);

export class BatchCancelledError extends Error{
  constructor(message='Batch job cancelled.'){
    super(message);this.name='AbortError';this.code='cancelled';}
}
export class BatchTimeoutError extends Error{
  constructor(message='Batch job timed out.'){
    super(message);this.name='BatchTimeoutError';this.code='timeout';}
}
export class BatchUnavailableError extends Error{
  constructor(message,code='worker-unavailable'){
    super(message);this.name='BatchUnavailableError';this.code=code;}
}
const errText=e=>(e&&e.message)?String(e.message):String(e);
const isFn=v=>typeof v==='function';
const yieldTurn=()=>new Promise(r=>setTimeout(r,0));
const later=(fn,ms)=>setTimeout(fn,ms);

// js/lib/batch.js -> ../worker.js is js/worker.js, relative to this module
// (not the page), so hash routing and the GitHub Pages subpath cannot break
// it. CSP worker-src 'self' permits this same-origin module worker.
export function resolveWorkerUrl(base=import.meta.url){
  return new URL('../worker.js',base);
}

// ---- Pure: job message validation (shared by client tests and worker) ----
const bad=error=>({ok:false,error});
const good=value=>({ok:true,value});
const isId=v=>typeof v==='string'&&v.length>0&&v.length<=128;
const isName=v=>typeof v==='string'&&v.length<=1000;
const isSize=v=>Number.isSafeInteger(v)&&v>=0;

export function normalizeImageOptions(options={}){
  const o=options||{};
  const format=o.format===undefined?'image/jpeg':o.format;
  if(!IMAGE_FORMATS.includes(format))
    throw new TypeError(`Image format must be one of ${IMAGE_FORMATS.join(', ')}.`);
  const quality=o.quality===undefined?0.85:Number(o.quality);
  if(!Number.isFinite(quality)||quality<0||quality>1)
    throw new TypeError('Image quality must be a number between 0 and 1.');
  const maxWidth=o.maxWidth===undefined?1920:Number(o.maxWidth);
  if(!Number.isFinite(maxWidth)||maxWidth<16||maxWidth>16384)
    throw new TypeError('Max width must be between 16 and 16384 px.');
  const maxCanvasPixels=o.maxCanvasPixels===undefined
    ?64*1024*1024:Number(o.maxCanvasPixels);
  const maxPixels=o.maxPixels===undefined?100*1024*1024:Number(o.maxPixels);
  if(!Number.isFinite(maxCanvasPixels)||maxCanvasPixels<1)
    throw new TypeError('Canvas pixel limit must be positive.');
  if(!Number.isFinite(maxPixels)||maxPixels<1)
    throw new TypeError('Image pixel limit must be positive.');
  const background=o.background===undefined
    ?(format==='image/jpeg'?'#ffffff':null):o.background;
  if(background!==null&&typeof background!=='string')
    throw new TypeError('Background must be a CSS colour string or null.');
  return {format,quality,maxWidth:Math.floor(maxWidth),
    maxCanvasPixels:Math.floor(maxCanvasPixels),
    maxPixels:Math.floor(maxPixels),background};
}

export function normalizeZipOptions(options={}){
  const o=options||{};
  const maxTotalBytes=o.maxTotalBytes===undefined?undefined:Number(o.maxTotalBytes);
  if(maxTotalBytes!==undefined&&
     (!Number.isSafeInteger(maxTotalBytes)||maxTotalBytes<=0))
    throw new TypeError('ZIP maxTotalBytes must be a positive integer.');
  const compress=o.compress===undefined?false:o.compress;
  if(typeof compress!=='boolean')
    throw new TypeError('ZIP compress option must be a boolean.');
  return {...(maxTotalBytes===undefined?{}:{maxTotalBytes}),compress};
}
export function normalizeAudioOptions(options={}){
  const o=options||{};
  const analysis=o.analysis===undefined?true:o.analysis;
  const loudness=o.loudness===undefined?true:o.loudness;
  if(typeof analysis!=='boolean'||typeof loudness!=='boolean')
    throw new TypeError('Audio analysis/loudness options must be booleans.');
  const clippingThresholds=o.clippingThresholds===undefined?[]
    :o.clippingThresholds;
  if(!Array.isArray(clippingThresholds)||clippingThresholds.length>8||
     clippingThresholds.some(v=>!Number.isFinite(v)||v<0||v>1))
    throw new TypeError('Clipping thresholds must be up to 8 numbers between 0 and 1.');
  let silence=null;
  if(o.silence!==undefined&&o.silence!==null){
    const thresholdDb=o.silence.thresholdDb===undefined?-45
      :Number(o.silence.thresholdDb);
    const minSeconds=o.silence.minSeconds===undefined?0.3
      :Number(o.silence.minSeconds);
    if(!Number.isFinite(thresholdDb)||thresholdDb<-120||thresholdDb>0)
      throw new TypeError('Silence threshold must be between -120 and 0 dBFS.');
    if(!Number.isFinite(minSeconds)||minSeconds<0||minSeconds>3600)
      throw new TypeError('Silence minimum length must be between 0 and 3600 s.');
    silence={thresholdDb,minSeconds};
  }
  if(!analysis&&!loudness&&!clippingThresholds.length&&!silence)
    throw new TypeError('Audio job needs at least one analysis stage.');
  return {analysis,loudness,clippingThresholds:[...clippingThresholds],silence};
}

function validateItems(type,items){
  if(!Array.isArray(items)||items.length===0)
    return bad('Job payload needs a non-empty items array.');
  if(type==='hash'){
    if(items.length>MAX_HASH_ITEMS)return bad(`Too many hash items (max ${MAX_HASH_ITEMS}).`);
    for(const [i,it] of items.entries()){
      if(!it||!isName(it.name)||!isSize(it.size))
        return bad(`Hash item ${i} needs a name and a non-negative integer size.`);
      if(it.type!==undefined&&typeof it.type!=='string')
        return bad(`Hash item ${i} type must be a string.`);
    }
  }else if(type==='captions'){
    if(items.length>MAX_CAPTION_ITEMS)return bad(`Too many caption items (max ${MAX_CAPTION_ITEMS}).`);
    let chars=0;
    for(const [i,it] of items.entries()){
      if(!it||!isName(it.name)||typeof it.text!=='string')
        return bad(`Caption item ${i} needs a name and text.`);
      if(it.format!==undefined&&!['srt','vtt'].includes(it.format))
        return bad(`Caption item ${i} format must be "srt" or "vtt".`);
      chars+=it.text.length;
    }
    if(chars>MAX_CAPTION_CHARS)return bad('Caption batch is too large to validate at once.');
  }else if(type==='images'){
    if(items.length>MAX_IMAGE_ITEMS)return bad(`Too many image items (max ${MAX_IMAGE_ITEMS}).`);
    for(const [i,it] of items.entries()){
      if(!it||!isName(it.name))return bad(`Image item ${i} needs a name.`);
      if(it.outputName!==undefined&&!isName(it.outputName))
        return bad(`Image item ${i} outputName must be a string.`);
      const hasBlob=!!it.blob&&isSize(it.blob.size)&&isFn(it.blob.arrayBuffer);
      const hasBuffer=it.buffer instanceof ArrayBuffer;
      if(!hasBlob&&!hasBuffer)
        return bad(`Image item ${i} needs a Blob/File or an ArrayBuffer.`);
      if(it.size!==undefined&&!isSize(it.size))
        return bad(`Image item ${i} size must be a non-negative integer.`);
    }
  }else if(type==='zip'){
    if(items.length>MAX_ZIP_ITEMS)return bad(`Too many ZIP items (max ${MAX_ZIP_ITEMS}).`);
    for(const [i,it] of items.entries()){
      if(!it||!isName(it.name)||!it.name)
        return bad(`ZIP item ${i} needs a name.`);
      const hasBlob=!!it.blob&&isSize(it.blob.size)&&isFn(it.blob.arrayBuffer)&&
        isFn(it.blob.slice);
      const hasData=it.data instanceof Uint8Array||it.data instanceof ArrayBuffer;
      if(hasBlob===hasData)
        return bad(`ZIP item ${i} needs exactly one of a Blob/File or data bytes.`);
      const actual=hasBlob?it.blob.size
        :(it.data instanceof Uint8Array?it.data.byteLength:it.data.byteLength);
      if(it.size!==undefined&&(!isSize(it.size)||it.size!==actual))
        return bad(`ZIP item ${i} size does not match its bytes.`);
    }
  }
  return good(items);
}

// Messages from client to worker: job / hash-chunk / hash-end / cancel.
export function validateJobMessage(msg){
  if(!msg||typeof msg!=='object')return bad('Message must be an object.');
  if(!isId(msg.id))return bad('Message needs a non-empty string id.');
  if(msg.kind==='cancel'||msg.kind==='hash-end')
    return good({kind:msg.kind,id:msg.id});
  if(msg.kind==='hash-chunk'){
    if(!Number.isSafeInteger(msg.itemIndex)||msg.itemIndex<0)
      return bad('hash-chunk needs a non-negative integer itemIndex.');
    if(!(msg.buffer instanceof ArrayBuffer))
      return bad('hash-chunk buffer must be an ArrayBuffer.');
    if(msg.buffer.byteLength>MAX_CHUNK_BYTES)
      return bad(`hash-chunk exceeds the ${MAX_CHUNK_BYTES}-byte chunk limit.`);
    return good({kind:msg.kind,id:msg.id,itemIndex:msg.itemIndex,buffer:msg.buffer});
  }
  if(msg.kind!=='job')return bad(`Unknown message kind: ${String(msg.kind)}`);
  if(!JOB_TYPES.includes(msg.type))
    return bad(`Job type must be one of ${JOB_TYPES.join(', ')}.`);
  const payload=msg.payload;
  if(!payload||typeof payload!=='object')return bad('Job needs a payload object.');
  if(msg.type==='audio'){
    const channels=payload.channels;
    if(!Array.isArray(channels)||!channels.length||
       channels.length>MAX_AUDIO_CHANNELS)
      return bad(`Audio job needs 1-${MAX_AUDIO_CHANNELS} channels.`);
    for(const [i,ch] of channels.entries())
      if(!(ch instanceof Float32Array))
        return bad(`Audio channel ${i} must be a Float32Array.`);
    if(!Number.isFinite(payload.sampleRate)||payload.sampleRate<=0||
       payload.sampleRate>1000000)
      return bad('Audio job needs a positive sampleRate (Hz).');
    let options;
    try{options=normalizeAudioOptions(payload.options);}
    catch(e){return bad(e.message);}
    return good({kind:'job',id:msg.id,type:msg.type,
      payload:{channels,sampleRate:payload.sampleRate,options}});
  }
  const items=validateItems(msg.type,payload.items);
  if(!items.ok)return items;
  let options;
  try{
    if(msg.type==='images')options=normalizeImageOptions(payload.options);
    else if(msg.type==='zip')options=normalizeZipOptions(payload.options);
  }catch(e){return bad(e.message);}
  return good({kind:'job',id:msg.id,type:msg.type,
    payload:{items:payload.items,...(options?{options}:{})}});
}

// Messages from worker to client: ready / progress / item / result /
// error / cancelled. The client ignores anything that fails this.
export function validateWorkerMessage(msg){
  if(!msg||typeof msg!=='object')return bad('Message must be an object.');
  if(msg.kind==='ready'){
    const c=msg.capabilities||{};
    return good({kind:'ready',capabilities:{
      offscreenCanvas:c.offscreenCanvas===true,
      createImageBitmap:c.createImageBitmap===true,
      convertToBlob:c.convertToBlob===true}});
  }
  if(!isId(msg.id))return bad('Message needs a non-empty string id.');
  if(msg.kind==='cancelled')return good({kind:'cancelled',id:msg.id});
  if(msg.kind==='progress'){
    if(!Number.isFinite(msg.done)||!Number.isFinite(msg.total)||
       msg.done<0||msg.total<0)
      return bad('Progress needs non-negative finite done/total.');
    return good({kind:'progress',id:msg.id,done:msg.done,total:msg.total,
      unit:typeof msg.unit==='string'?msg.unit:'items',
      itemIndex:Number.isSafeInteger(msg.itemIndex)?msg.itemIndex:undefined});
  }
  if(msg.kind==='item'){
    if(!Number.isSafeInteger(msg.index)||msg.index<0)
      return bad('Item message needs a non-negative integer index.');
    if(!msg.result||typeof msg.result!=='object')
      return bad('Item message needs a result object.');
    return good({kind:'item',id:msg.id,index:msg.index,result:msg.result});
  }
  if(msg.kind==='result')
    return good({kind:'result',id:msg.id,result:msg.result??null});
  if(msg.kind==='error'){
    const e=msg.error||{};
    return good({kind:'error',id:msg.id,error:{
      name:typeof e.name==='string'?e.name:'Error',
      message:typeof e.message==='string'?e.message:'Worker job failed.',
      code:typeof e.code==='string'?e.code:'worker-error'}});
  }
  return bad(`Unknown message kind: ${String(msg.kind)}`);
}

// ---- Pure: progress aggregation (monotonic, clamped, real counts) ----
export function createProgressAggregator(total,unit='items'){
  const safeTotal=Number.isFinite(total)&&total>0?total:0;
  let done=0;
  const snapshot=()=>({done,total:safeTotal,unit,
    fraction:safeTotal>0?done/safeTotal:(done>0?1:0),
    percent:safeTotal>0?Math.round(done/safeTotal*1000)/10:(done>0?100:0)});
  return {
    update(next){
      if(Number.isFinite(next))
        done=Math.max(done,safeTotal>0?Math.min(next,safeTotal):Math.max(next,0));
      return snapshot();
    },
    snapshot,
  };
}
// Weighted combination of per-part {done,total} snapshots.
export function combineProgress(parts,unit='items'){
  const list=(parts||[]).filter(p=>p&&Number.isFinite(p.done)&&Number.isFinite(p.total));
  const total=list.reduce((s,p)=>s+Math.max(0,p.total),0);
  const done=list.reduce((s,p)=>s+Math.min(Math.max(0,p.done),Math.max(0,p.total)),0);
  const agg=createProgressAggregator(total,unit);
  return agg.update(done);
}

// ---- Pure: job lifecycle / cancel state machine ----
const TRANSITIONS={
  pending:['running','cancelled','failed'],
  running:['cancelling','done','failed','timed-out'],
  cancelling:['cancelled','done','failed','timed-out'],
  done:[],cancelled:[],failed:[],'timed-out':[],
};
export function createJobLifecycle(id,type){
  let state='pending';
  const history=['pending'];
  return {
    id,type,
    get state(){return state;},
    get history(){return [...history];},
    get settled(){return TRANSITIONS[state].length===0;},
    transition(next){
      if(!TRANSITIONS[state].includes(next))return false;
      state=next;history.push(next);return true;
    },
    // Abort is only meaningful before a terminal state; aborting a
    // pending job cancels it outright, aborting a running job moves it
    // to cancelling until the worker acknowledges (or grace expires).
    requestCancel(){
      if(state==='pending')return this.transition('cancelled');
      if(state==='running')return this.transition('cancelling');
      return false;
    },
  };
}

// ---- Pure: engine / fallback decision ----
// Returns engine 'worker' (known good), 'try-worker' (spawn + handshake
// will decide — module-worker support is unknowable synchronously), or
// 'main-thread' with the honest reason shown to the user.
export function decideEngine({jobType,workerPresent,workerFailureReason,
    workerCapabilities}={}){
  if(workerFailureReason)
    return {engine:'main-thread',reason:workerFailureReason};
  if(!workerPresent)
    return {engine:'main-thread',
      reason:'Web Workers are not available in this browser.'};
  if(jobType==='images'&&workerCapabilities){
    if(!workerCapabilities.offscreenCanvas)
      return {engine:'main-thread',
        reason:'OffscreenCanvas is not available in this browser\u2019s worker.'};
    if(!workerCapabilities.createImageBitmap)
      return {engine:'main-thread',
        reason:'createImageBitmap is not available in this browser\u2019s worker.'};
    if(!workerCapabilities.convertToBlob)
      return {engine:'main-thread',
        reason:'OffscreenCanvas.convertToBlob is not available in this browser\u2019s worker.'};
    return {engine:'worker',reason:null};
  }
  if(workerCapabilities)return {engine:'worker',reason:null};
  return {engine:'try-worker',reason:null};
}
export function engineLabel(engine,reason,jobType){
  if(engine==='worker'){
    if(jobType==='images')return 'Worker (OffscreenCanvas)';
    // Decoding (WebAudio) is main-thread-only; never imply otherwise.
    if(jobType==='audio')
      return 'Worker analysis (decoding stayed on the main thread)';
    return 'Worker';
  }
  if(engine==='none')return 'No items to process';
  return `Main thread fallback \u2014 ${reason||'worker unavailable.'}`;
}

// ---- Pure: streaming SHA-256 session (worker + fallback share this) ----
// Items are hashed strictly in order, chunk by chunk. A chunk that would
// overflow the declared size, arrive out of order, or arrive after cancel
// is an error, never silently absorbed — a wrong digest must be impossible
// to produce quietly. Sha256Class is injectable so the worker can pass the
// class it imported directly from js/lib/hash.js.
export function createHashSession(items,{Sha256Class=Sha256}={}){
  const list=(items||[]).map(it=>{
    // Declared sizes may be multi-GB (metadata only); they must still
    // be exact integers or progress/completion accounting would lie.
    if(!Number.isSafeInteger(it?.size)||it.size<0)
      throw new TypeError('Hash item needs a non-negative integer size.');
    return {name:String(it.name??''),
    size:it.size,type:typeof it.type==='string'?it.type:'unknown',
    hash:new Sha256Class(),received:0,sha256:null};});
  const total=list.reduce((s,it)=>s+it.size,0);
  const agg=createProgressAggregator(total,'bytes');
  let current=0,doneBytes=0,cancelled=false;
  const progress=()=>agg.update(doneBytes);
  return {
    get totalBytes(){return total;},
    get cancelled(){return cancelled;},
    cancel(){cancelled=true;},
    addChunk(itemIndex,bytes){
      if(cancelled)throw new BatchCancelledError('Hashing cancelled.');
      // Non-byte input must not coerce: new Uint8Array('abc') is empty
      // and new Uint8Array(5) is five zero bytes — either would mint a
      // valid-looking digest of bytes nobody supplied.
      if(!(bytes instanceof Uint8Array)&&!(bytes instanceof ArrayBuffer)
          &&!ArrayBuffer.isView(bytes))
        throw new TypeError('Hash chunk must be bytes (Uint8Array/ArrayBuffer).');
      const view=bytes instanceof Uint8Array?bytes
        :bytes instanceof ArrayBuffer?new Uint8Array(bytes)
        :new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      if(itemIndex!==current||current>=list.length)
        throw new Error(`Hash chunk for item ${itemIndex} arrived out of order (expected item ${current}).`);
      const item=list[current];
      if(item.received+view.length>item.size)
        throw new Error(`Hash chunks for "${item.name}" exceed its declared size (${item.size} bytes).`);
      item.hash.update(view);
      item.received+=view.length;doneBytes+=view.length;
      let completed=null;
      if(item.received===item.size){
        item.sha256=item.hash.digestHex();
        completed={name:item.name,size:item.size,type:item.type,sha256:item.sha256};
        current++;
      }
      return {progress:progress(),completed,index:itemIndex};
    },
    finish(){
      if(cancelled)throw new BatchCancelledError('Hashing cancelled.');
      if(current<list.length)
        throw new Error(`Hashing finished early: item ${current} ("${list[current].name}") received ${list[current].received} of ${list[current].size} bytes.`);
      return list.map(it=>({name:it.name,size:it.size,type:it.type,sha256:it.sha256}));
    },
    progress,
  };
}

// ---- Pure: caption batch validation ----
// Summary only (counts, errors, analysis aggregates) — full cue lists stay
// with the caller, which already has the texts. parse/analyze are
// injectable so the worker passes the functions it imported directly from
// js/lib/captions.js; the defaults are the same functions.
export function summarizeCaptionItem(item,
    {parse=parseSubtitles,analyze=analyzeCues}={}){
  const name=String(item?.name??'');
  try{
    const parsed=parse(String(item?.text??''),item?.format);
    const analysis=analyze(parsed.cues);
    return {name,format:parsed.format,cueCount:parsed.cues.length,
      errors:parsed.errors,errorCount:parsed.errors.length,
      valid:parsed.errors.length===0,
      overlaps:analysis.overlaps,overlapCount:analysis.overlaps.length,
      tooFast:analysis.tooFast,longLineCues:analysis.longLineCues,
      avgCps:analysis.avgCps};
  }catch(e){
    return {name,format:item?.format||null,cueCount:0,
      errors:[{block:0,message:errText(e)}],errorCount:1,valid:false,
      overlaps:[],overlapCount:0,tooFast:0,longLineCues:0,avgCps:0};
  }
}
export async function runCaptionValidation(items,
    {onProgress,isCancelled,parse,analyze}={}){
  const agg=createProgressAggregator(items.length,'items');
  const results=[];
  for(let i=0;i<items.length;i++){
    if(isCancelled?.())throw new BatchCancelledError('Caption validation cancelled.');
    results.push(summarizeCaptionItem(items[i],{parse,analyze}));
    onProgress?.({...agg.update(i+1),itemIndex:i});
    // Yield so a cancel message can actually be delivered between items.
    // One single huge file's parse itself is synchronous and cannot be
    // interrupted mid-item; the client's cancel grace + terminate covers it.
    if(i+1<items.length)await yieldTurn();
  }
  if(isCancelled?.())throw new BatchCancelledError('Caption validation cancelled.');
  return results;
}

// ---- Image item loop (platform injected: worker OffscreenCanvas or
// main-thread canvas; identical sizing/encoding rules either way) ----
export async function processImageItems(items,options,platform,
    {onProgress,onItem,isCancelled}={}){
  const opts=normalizeImageOptions(options);
  const agg=createProgressAggregator(items.length,'items');
  const results=[];
  for(let i=0;i<items.length;i++){
    if(isCancelled?.())throw new BatchCancelledError('Image batch cancelled.');
    const item=items[i];
    let decoded=null,result;
    try{
      decoded=await platform.decode(item);
      const {source,width,height}=decoded;
      if(!Number.isFinite(width)||!Number.isFinite(height)
          ||width<=0||height<=0)
        throw Object.assign(new Error(`"${item.name}" decoded with no dimensions (a viewBox-only SVG?). Rasterise it first.`),
          {code:'decode-failed'});
      if(width*height>opts.maxPixels)
        throw new Error(`"${item.name}" is ${width}\u00d7${height} (${Math.round(width*height/1e6)} MP) \u2014 over the ${Math.round(opts.maxPixels/1e6)} MP local-processing guard. Resize it in a desktop editor first.`);
      const scale=Math.min(1,opts.maxWidth/width);
      const w=Math.max(1,Math.round(width*scale));
      const h=Math.max(1,Math.round(height*scale));
      if(w*h>opts.maxCanvasPixels)
        throw new Error(`Output would be ${w}\u00d7${h} \u2014 too large to render safely in this browser. Reduce the size.`);
      const blob=await platform.encode({source,width:w,height:h,
        format:opts.format,quality:opts.quality,background:opts.background});
      if(!blob)throw new Error('Encoding failed \u2014 canvas may be too large for this browser.');
      // Some browsers silently encode PNG when WebP was requested but is
      // unsupported — never hand back a mislabelled file.
      if(blob.type!==opts.format)
        throw new Error(`This browser cannot encode ${opts.format} (it produced ${blob.type||'another format'} instead). Choose JPEG or PNG.`);
      const data=new Uint8Array(await blob.arrayBuffer());
      if(data.length===0)
        throw new Error('Image encoder returned an empty file.');
      result={ok:true,index:i,name:item.name,
        outputName:item.outputName||item.name,
        originalSize:isSize(item.size)?item.size:(item.blob?.size??data.length),
        size:data.length,type:blob.type,width:w,height:h,
        sourceWidth:width,sourceHeight:height,data};
    }catch(e){
      if(e instanceof BatchCancelledError)throw e;
      result={ok:false,index:i,name:item.name,
        outputName:item.outputName||item.name,
        originalSize:isSize(item.size)?item.size:(item.blob?.size??0),
        error:errText(e),code:e?.code||'process-failed'};
    }finally{
      try{decoded?.dispose?.();}catch{/* already released */}
    }
    results.push(result);
    onItem?.(result,i);
    onProgress?.({...agg.update(i+1),itemIndex:i});
    if(i+1<items.length)await yieldTurn();
  }
  if(isCancelled?.())throw new BatchCancelledError('Image batch cancelled.');
  return results;
}

// ---- ZIP packaging (worker + fallback share buildZipBlob) ----
// Blob inputs cross to the worker by reference (structured clone of a
// Blob does not copy its bytes into either JS heap); data inputs are
// copied once by structured clone, so Blob inputs are preferred for
// large files. Either way the archive Blob is composed from parts —
// see js/lib/zip.js for the memory contract and why OPFS intermediates
// are not used. Progress is input bytes actually CRC-scanned.
export async function runZipPackaging(items,options={},
    {onProgress,isCancelled,chunkBytes}={}){
  const {maxTotalBytes,compress}=normalizeZipOptions(options);
  try{
    return await buildZipBlob(items,{onProgress,isCancelled,chunkBytes,
      maxTotalBytes,compress,yieldControl:yieldTurn});
  }catch(e){
    if(e?.code==='cancelled')throw new BatchCancelledError(e.message);
    throw e;
  }
}

// ---- Decoded-audio analysis (worker + fallback share this) ----
// Channels arrive already decoded (WebAudio decoding is main-thread
// only). The same pure primitives the tools used inline are called
// here — peakOf/rmsOf/dbfs per channel (the exact functions
// analyzeChannels uses), clippingStats per channel aggregated,
// silenceRegions and measureLoudness (BS.1770) unchanged — so reported
// numbers are identical whichever engine runs; tests assert equality
// against direct analyzeChannels/clippingStats/measureLoudness calls.
//
// Progress unit is "sample-passes": each stage that scans the samples
// accounts its planned sample count when it actually finishes (per
// channel for peak/RMS and clipping, so progress moves channel by
// channel; silence and loudness are single synchronous scans in their
// pure modules and account as one stage each). Cancellation is checked
// between channels/stages and the loop yields there so a cancel
// message can be delivered; one long silence/loudness scan cannot be
// interrupted from inside — the client's cancel grace + terminate
// covers that, exactly as for one huge caption parse.
export async function runAudioAnalysis(channels,sampleRate,options={},
    {onProgress,isCancelled}={}){
  const opts=normalizeAudioOptions(options);
  const lengths=channels.map(ch=>ch.length);
  const sumLengths=lengths.reduce((a,b)=>a+b,0);
  const minLength=lengths.length?Math.min(...lengths):0;
  const planned=
    (opts.analysis?sumLengths+(channels.length>=2?minLength:0):0)+
    opts.clippingThresholds.length*sumLengths+
    (opts.silence?sumLengths:0)+
    (opts.loudness?channels.length*minLength:0);
  const agg=createProgressAggregator(planned,'sample-passes');
  let done=0;
  const stage=async(samples)=>{
    done+=samples;
    onProgress?.(agg.update(done));
    await yieldTurn();
    if(isCancelled?.())throw new BatchCancelledError('Audio analysis cancelled.');
  };
  const check=()=>{if(isCancelled?.())
    throw new BatchCancelledError('Audio analysis cancelled.');};
  const out={};
  check();
  if(opts.analysis){
    const perChannel=[];
    for(const ch of channels){
      check();
      const peak=peakOf(ch),rms=rmsOf(ch);
      perChannel.push({peak,peakDb:dbfs(peak),rms,rmsDb:dbfs(rms)});
      await stage(ch.length);
    }
    let correlation=null;
    if(channels.length>=2){
      check();
      const [a,b]=channels;let ab=0,aa=0,bb=0;const n=minLength;
      for(let i=0;i<n;i++){if(!Number.isFinite(a[i])||!Number.isFinite(b[i]))continue;
        ab+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
      correlation=(aa&&bb)?Math.max(-1,Math.min(1,ab/Math.sqrt(aa*bb))):0;
      await stage(minLength);
    }
    const peak=Math.max(...perChannel.map(x=>x.peak),0);
    const sr=Number.isFinite(sampleRate)&&sampleRate>0?sampleRate:0;
    out.analysis={perChannel,peak,peakDb:dbfs(peak),correlation,
      duration:channels[0]&&sr?channels[0].length/sr:0,
      loudnessEstimateDb:perChannel.length
        ?dbfs(Math.sqrt(perChannel.reduce((sum,x)=>sum+x.rms*x.rms,0)/
          perChannel.length))-0.691:-Infinity};
  }
  if(opts.clippingThresholds.length){
    out.clipping=[];
    for(const threshold of opts.clippingThresholds){
      let count=0,total=0,longestRun=0,usedThreshold=threshold;
      for(const ch of channels){
        check();
        const one=clippingStats([ch],threshold);
        count+=one.count;total+=one.total;
        longestRun=Math.max(longestRun,one.longestRun);
        usedThreshold=one.threshold;
        await stage(ch.length);
      }
      out.clipping.push({threshold:usedThreshold,count,total,
        percent:total?count/total*100:0,longestRun});
    }
  }
  if(opts.silence){
    check();
    out.silenceRegions=silenceRegions(channels,sampleRate,opts.silence);
    await stage(sumLengths);
  }
  if(opts.loudness){
    check();
    out.loudness=measureLoudness(channels,sampleRate);
    await stage(channels.length*minLength);
  }
  check();
  return out;
}

// Main-thread image platform. Decode prefers createImageBitmap and falls
// back to an <img> object URL (the path that still handles some SVG/AVIF
// cases); the object URL is always revoked by dispose().
export function mainThreadImagePlatform(env=globalThis,{decodeTimeoutMs}={}){
  const e=env||{};
  // Decode is time-bounded (size-scaled like the Image Studio guard):
  // a decoder that never settles must not hang the batch forever with
  // Cancel unobservable. Late bitmaps are closed, late URLs revoked.
  const timeoutFor=blob=>Number.isFinite(decodeTimeoutMs)&&decodeTimeoutMs>0
    ?decodeTimeoutMs
    :Math.min(120000,30000+Math.ceil((blob.size||0)/(512*1024))*1000);
  const raceDecode=(promise,ms,onLate)=>new Promise((resolve,reject)=>{
    let settled=false;
    const timer=setTimeout(()=>{if(settled)return;settled=true;
      reject(Object.assign(new Error('Image decode timed out.'),
        {code:'decode-failed'}));},ms);
    Promise.resolve(promise).then(v=>{clearTimeout(timer);
      if(settled){try{onLate?.(v);}catch{/* already gone */}return;}
      settled=true;resolve(v);},
    err=>{clearTimeout(timer);if(!settled){settled=true;reject(err);}});
  });
  return {
    async decode(item){
      const blob=item.blob||new e.Blob([item.buffer],{type:item.type||''});
      if(isFn(e.createImageBitmap)){
        try{
          const bmp=await raceDecode(e.createImageBitmap(blob),
            timeoutFor(blob),late=>late?.close?.());
          if(!bmp.width||!bmp.height){
            try{bmp.close?.();}catch{/* closed */}
            throw new Error('empty bitmap');
          }
          return {source:bmp,width:bmp.width,height:bmp.height,
            dispose:()=>{try{bmp.close?.();}catch{/* closed */}}};
        }catch{/* fall through to <img> decode */}
      }
      if(!isFn(e.Image)||!e.URL||!isFn(e.URL.createObjectURL))
        throw Object.assign(new Error(`Browser could not decode "${item.name}". Supported here: PNG, JPEG, WebP, GIF, BMP (AVIF depends on browser).`),
          {code:'decode-failed'});
      return new Promise((resolve,reject)=>{
        const url=e.URL.createObjectURL(blob),img=new e.Image();
        let settled=false;
        const timer=setTimeout(()=>{if(settled)return;settled=true;
          e.URL.revokeObjectURL(url);
          reject(Object.assign(new Error(
            `Browser could not decode "${item.name}" (decode timed out).`),
            {code:'decode-failed'}));},timeoutFor(blob));
        const done=fn=>v=>{if(settled)return;settled=true;
          clearTimeout(timer);fn(v);};
        img.onload=done(()=>{
          if(!img.naturalWidth||!img.naturalHeight){
            e.URL.revokeObjectURL(url);
            reject(Object.assign(new Error(`"${item.name}" decoded with no dimensions (a viewBox-only SVG?). Rasterise it first.`),
              {code:'decode-failed'}));return;}
          resolve({source:img,width:img.naturalWidth,height:img.naturalHeight,
            dispose:()=>e.URL.revokeObjectURL(url)});
        });
        img.onerror=done(()=>{
          e.URL.revokeObjectURL(url);
          reject(Object.assign(new Error(`Browser could not decode "${item.name}". Supported here: PNG, JPEG, WebP, GIF, BMP (AVIF depends on browser).`),
            {code:'decode-failed'}));
        });
        img.src=url;
      });
    },
    async encode({source,width,height,format,quality,background}){
      if(!e.document||!isFn(e.document.createElement))
        throw Object.assign(new Error('Canvas is not available in this browser.'),
          {code:'unsupported'});
      const c=e.document.createElement('canvas');
      c.width=width;c.height=height;
      const x=c.getContext('2d');
      if(!x)throw new Error('Canvas 2D context is not available in this browser.');
      if(background){x.fillStyle=background;x.fillRect(0,0,width,height);}
      x.imageSmoothingQuality='high';
      x.drawImage(source,0,0,width,height);
      return new Promise((resolve,reject)=>{
        if(!isFn(c.toBlob))
          return reject(Object.assign(new Error('Canvas encoding is not available in this browser.'),
            {code:'unsupported'}));
        c.toBlob(b=>b?resolve(b)
          :reject(new Error('Encoding failed \u2014 canvas may be too large for this browser.')),
          format,quality);
      });
    },
  };
}

// ---- Client ----
export function createBatchClient({
  env=globalThis,workerFactory=null,
  handshakeTimeoutMs=DEFAULT_HANDSHAKE_TIMEOUT_MS,
  jobTimeoutMs=DEFAULT_JOB_TIMEOUT_MS,
  cancelGraceMs=DEFAULT_CANCEL_GRACE_MS,
  chunkBytes=BATCH_CHUNK_BYTES,
  maxWorkerAudioSamples=MAX_WORKER_AUDIO_SAMPLES,
}={}){
  const e=env||{};
  const chunkSize=Math.max(1024,Math.min(MAX_CHUNK_BYTES,
    Math.floor(chunkBytes)||BATCH_CHUNK_BYTES));
  // NaN/Infinity timers fire immediately (overflow), which would cache
  // a bogus worker failure / instant-cancel; normalise to defaults.
  const posMs=(v,d)=>Number.isFinite(v)&&v>0?Math.min(v,2147483647):d;
  handshakeTimeoutMs=posMs(handshakeTimeoutMs,DEFAULT_HANDSHAKE_TIMEOUT_MS);
  cancelGraceMs=posMs(cancelGraceMs,DEFAULT_CANCEL_GRACE_MS);
  jobTimeoutMs=normalizeJobTimeoutMs(jobTimeoutMs);
  let worker=null,capabilities=null,failureReason=null,nextId=0;
  let handshake=null; // in-flight spawn promise, shared by concurrent jobs
  const pending=new Map();

  const workerPresent=()=>isFn(workerFactory)||detectCapabilities(e).worker;

  function settle(entry,fn,value){
    if(entry.settled)return;
    entry.settled=true;
    clearTimeout(entry.timer);clearTimeout(entry.cancelTimer);
    if(entry.signal&&entry.onAbort)
      entry.signal.removeEventListener?.('abort',entry.onAbort);
    pending.delete(entry.id);
    fn(value);
  }
  function rejectAllPending(error){
    for(const entry of [...pending.values()]){
      entry.lifecycle.transition(
        error.code==='cancelled'?'cancelled':'failed');
      settle(entry,entry.reject,error);
    }
  }
  function terminateWorker(){
    try{worker?.terminate?.();}catch{/* already gone */}
    worker=null;capabilities=null;
    // Wake handshake waiters: left pending they would hang until the
    // handshake timeout, then cache a failure dispose never caused.
    const hs=handshake;handshake=null;hs?.cancel?.();
  }
  function onWorkerMessage(event){
    const checked=validateWorkerMessage(event?.data);
    if(!checked.ok)return;
    const msg=checked.value;
    if(msg.kind==='ready')return; // handled by the handshake waiter
    const entry=pending.get(msg.id);
    if(!entry)return;
    entry.started=true;
    armInactivity(entry);
    if(msg.kind==='progress'){
      entry.progressAgg.update(msg.done);
      safeCall(entry.onProgress,{done:msg.done,total:msg.total,
        unit:msg.unit,itemIndex:msg.itemIndex,
        fraction:msg.total>0?Math.min(1,msg.done/msg.total):0});
      entry.chunkWaiter?.resolve(msg);entry.chunkWaiter=null;
    }else if(msg.kind==='item'){
      entry.items.set(msg.index,msg.result);
      safeCall(entry.onItem,msg.result,msg.index);
      // Item messages do not release hash-chunk backpressure; only the
      // progress acknowledgement for that chunk does (it is sent first).
    }else if(msg.kind==='result'){
      if(entry.lifecycle.state==='cancelling'){
        // The job finished before the worker saw the cancel; the user's
        // cancel still wins and the results are discarded.
        entry.lifecycle.transition('cancelled');
        settle(entry,entry.reject,new BatchCancelledError());
        return;
      }
      entry.lifecycle.transition('done');
      settle(entry,entry.resolve,{result:msg.result,items:entry.items});
    }else if(msg.kind==='cancelled'){
      entry.lifecycle.transition('cancelled');
      settle(entry,entry.reject,new BatchCancelledError());
    }else if(msg.kind==='error'){
      entry.lifecycle.transition('failed');
      const err=new BatchUnavailableError(msg.error.message,msg.error.code);
      err.name=msg.error.name||err.name;
      err.started=entry.started&&entry.items.size>0;
      settle(entry,entry.reject,err);
    }
  }
  function onWorkerError(event){
    const message=event?.message||'worker error';
    if(handshake?.fail){handshake.fail(message);return;}
    // A crashed worker is not respawned in a loop: remember the failure
    // and let later jobs use the fallback with this reason.
    failureReason=`The batch worker stopped unexpectedly (${message}).`;
    const err=new BatchUnavailableError(failureReason);
    terminateWorker();
    rejectAllPending(err);
  }
  function safeCall(fn,...args){
    try{fn?.(...args);}catch{/* caller callbacks must not break routing */}
  }
  function armInactivity(entry){
    clearTimeout(entry.timer);
    if(!Number.isFinite(entry.timeoutMs)||entry.timeoutMs<=0)return; // 0/Infinity = no inactivity timeout
    entry.timer=later(()=>{
      entry.lifecycle.transition('timed-out');
      const err=new BatchTimeoutError(
        `Batch job produced no progress for ${Math.round(entry.timeoutMs/1000)}s and was stopped. Try fewer or smaller files.`);
      // The worker may be wedged; terminate it. Other pending jobs lose
      // their worker too and are rejected rather than left hanging.
      terminateWorker();
      settle(entry,entry.reject,err);
      rejectAllPending(new BatchUnavailableError(
        'The batch worker was terminated after another job timed out.'));
    },entry.timeoutMs);
  }
  // Main-thread fallback inactivity watchdog (Round 43): worker jobs
  // already had armInactivity, but a fallback job wedged on a
  // never-settling decode/encode/read hung forever. Progress (and
  // cooperative cancellation polls between slices/items/stages)
  // reset the timer, so a legitimately long GB streaming job that
  // keeps reporting progress is never killed for total duration;
  // only silence fails, honestly as BatchTimeoutError. Timeout
  // aborts a cooperative signal the fallback polls, and late
  // progress/items are suppressed by the call-site wrappers. It
  // cannot preempt synchronous CPU work or a promise that never
  // settles — that work may finish in the background, but its
  // result is discarded and never reported as success.
  async function runFallbackWatchdog(timeoutMs,run){
    const ms=timeoutMs===undefined?jobTimeoutMs
      :normalizeJobTimeoutMs(timeoutMs);
    const ac=new AbortController();
    let timer=null,active=true,rejectTimeout;
    const timedOut=new Promise((_,rej)=>{rejectTimeout=rej;});
    const activity=()=>{if(!active||!(ms>0))return; // 0 = disabled
      clearTimeout(timer);
      timer=later(()=>{if(!active)return;active=false;ac.abort();
        rejectTimeout(new BatchTimeoutError(
          `Batch job produced no progress for ${Math.round(ms/1000)}s on the main thread and was stopped. Try fewer or smaller files.`));},ms);};
    activity();
    try{return await Promise.race([run(activity,ac.signal),timedOut]);}
    finally{active=false;clearTimeout(timer);}
  }
  // Fallback progress/item callback: counts as activity, suppressed
  // after a watchdog timeout so late work cannot report progress
  // for a job already failed honestly.
  const fbCallback=(activity,fbSignal,fn)=>(...args)=>{
    activity();if(!fbSignal?.aborted)safeCall(fn,...args);};
  // Fallback cancellation poll: reaching the poll is itself proof
  // the loop is alive between slices/items/stages, so it resets
  // the inactivity timer exactly like a progress report.
  const fbCancelled=(activity,fbSignal,external)=>()=>{
    activity();return !!external?.aborted||!!fbSignal?.aborted;};

  // Spawn (once, lazily) and wait for the ready handshake. Resolves
  // {worker,capabilities} or {fallbackReason}; never rejects. A
  // handshake cancelled by terminateWorker (dispose/timeout/cancel
  // grace) resolves {retry:true} and ensureWorker re-decides: with a
  // cached failureReason that is the fallback, otherwise a respawn.
  function ensureWorker(jobType){
    const decision=decideEngine({jobType,workerPresent:workerPresent(),
      workerFailureReason:failureReason,workerCapabilities:capabilities});
    if(decision.engine==='main-thread')
      return Promise.resolve({fallbackReason:decision.reason});
    if(worker&&capabilities)return Promise.resolve({worker,capabilities});
    if(handshake)return handshake.promise.then(()=>ensureWorker(jobType));
    let resolvePromise;
    const promise=new Promise(r=>{resolvePromise=r;});
    const hs={promise,fail:null,cancel:null};
    handshake=hs; // assigned before spawn: a synchronous error event
    // from the factory/worker must find fail(), not hang the promise
    let spawned;
    try{
      const url=resolveWorkerUrl();
      spawned=isFn(workerFactory)?workerFactory(url,{type:'module'})
        :new e.Worker(url,{type:'module'});
    }catch(err){
      failureReason=`Module worker could not start (${errText(err)}).`;
      handshake=null;
      return Promise.resolve({fallbackReason:failureReason});
    }
    worker=spawned;
    let done=false,timer=null;
    const finish=result=>{
      if(done)return;done=true;clearTimeout(timer);
      if(handshake===hs)handshake=null;
      resolvePromise(result);
    };
    hs.cancel=()=>finish({retry:true});
    timer=later(()=>{
      failureReason='Module worker did not respond (it may be unsupported or blocked in this browser).';
      terminateWorker(); // cancels hs -> retry -> fallback above
    },handshakeTimeoutMs);
    hs.fail=message=>{
      failureReason=`Module worker could not start (${message}).`;
      terminateWorker();
    };
    const onReady=event=>{
      if(worker!==spawned)return; // stale worker, already replaced
      const checked=validateWorkerMessage(event?.data);
      if(!checked.ok||checked.value.kind!=='ready')return;
      capabilities=checked.value.capabilities;
      // Re-decide now that real worker capabilities are known (image
      // jobs need OffscreenCanvas inside the worker, not just a worker).
      const after=decideEngine({jobType,workerPresent:true,
        workerCapabilities:capabilities});
      if(after.engine==='main-thread')
        finish({fallbackReason:after.reason});
      else finish({worker,capabilities});
    };
    // Identity-guarded: messages/errors from a terminated predecessor
    // must not fail or feed its replacement.
    const onMsg=event=>{if(worker===spawned){onReady(event);onWorkerMessage(event);}};
    const onErr=event=>{if(worker===spawned)onWorkerError(event);};
    if(isFn(spawned.addEventListener)){
      spawned.addEventListener('message',onMsg);
      spawned.addEventListener('error',onErr);
    }else{
      spawned.onmessage=onMsg;
      spawned.onerror=onErr;
    }
    return promise.then(r=>r.retry?ensureWorker(jobType):r);
  }

  // Run one job on the worker. `stream(api)` optionally feeds hash chunks;
  // api.sendChunk resolves when the worker acknowledges that chunk.
  function runWorkerJob({type,payload,transfer=[],onProgress,onItem,
      signal,timeoutMs,stream}){
    return new Promise((resolve,reject)=>{
      if(signal?.aborted)return reject(new BatchCancelledError());
      const id=`job-${++nextId}`;
      const lifecycle=createJobLifecycle(id,type);
      const entry={id,lifecycle,resolve,reject,onProgress,onItem,signal,
        timeoutMs:timeoutMs===undefined?jobTimeoutMs
          :normalizeJobTimeoutMs(timeoutMs),
        items:new Map(),started:false,settled:false,chunkWaiter:null,
        timer:null,cancelTimer:null,onAbort:null,
        progressAgg:createProgressAggregator(0,'items')};
      pending.set(id,entry);
      entry.onAbort=()=>{
        if(!lifecycle.requestCancel())return;
        // Arm the grace timer before posting cancel: an acknowledgement
        // that arrives synchronously (or re-entrantly) must be able to
        // clear it via settle(), or it would fire later and terminate
        // the worker in the middle of an unrelated job.
        entry.cancelTimer=later(()=>{
          if(entry.settled)return;
          // No acknowledgement within the grace period: the worker is
          // stuck inside one long synchronous step. Terminate it; the
          // next job respawns a fresh worker.
          terminateWorker();
          lifecycle.transition('cancelled');
          settle(entry,entry.reject,new BatchCancelledError());
          rejectAllPending(new BatchUnavailableError(
            'The batch worker was terminated to complete a cancellation.'));
        },cancelGraceMs);
        try{worker?.postMessage({kind:'cancel',id});}catch{/* gone */}
      };
      signal?.addEventListener?.('abort',entry.onAbort,{once:true});
      lifecycle.transition('running');
      armInactivity(entry);
      try{
        worker.postMessage({kind:'job',id,type,payload},transfer);
      }catch(err){
        // e.g. DataCloneError for a Blob the browser will not clone into
        // a worker: nothing has started, so the caller may fall back.
        lifecycle.transition('failed');
        const wrapped=new BatchUnavailableError(
          `Job could not be sent to the worker (${errText(err)}).`,'clone-failed');
        wrapped.started=false;
        settle(entry,reject,wrapped);
        return;
      }
      if(stream){
        const api={
          sendChunk:(itemIndex,buffer)=>new Promise((res,rej)=>{
            if(entry.settled)return rej(new BatchCancelledError());
            entry.chunkWaiter={resolve:res,reject:rej};
            try{worker.postMessage({kind:'hash-chunk',id,itemIndex,buffer},
              [buffer]);}
            catch(err){entry.chunkWaiter=null;rej(err);}
          }),
          end:()=>{try{worker?.postMessage({kind:'hash-end',id});}catch{/* gone */}},
        };
        // If the job settles while streaming (cancel/timeout/error),
        // unblock a chunk waiter so the stream loop can exit.
        const origResolve=entry.resolve,origReject=entry.reject;
        entry.resolve=v=>{entry.chunkWaiter?.reject(new BatchCancelledError());
          entry.chunkWaiter=null;origResolve(v);};
        entry.reject=err=>{entry.chunkWaiter?.reject(err);
          entry.chunkWaiter=null;origReject(err);};
        Promise.resolve().then(()=>stream(api)).catch(err=>{
          if(entry.settled)return;
          try{worker?.postMessage({kind:'cancel',id});}catch{/* gone */}
          lifecycle.transition(err?.code==='cancelled'?'cancelled':'failed');
          settle(entry,entry.reject,err);
        });
      }
    });
  }

  const FALLBACK_CODES=new Set(['worker-unavailable','unsupported','clone-failed']);
  // Decide engine, announce it, run worker or fallback. `runWorker` may
  // throw a pre-start unavailability error, which also falls back (once).
  async function dispatch(jobType,{signal,onEngine,forceFallbackReason,
      timeoutMs},runWorker,fallbackFn){
    if(signal?.aborted)throw new BatchCancelledError();
    const ensured=forceFallbackReason
      ?{fallbackReason:forceFallbackReason}
      :await ensureWorker(jobType);
    if(signal?.aborted)throw new BatchCancelledError();
    if(ensured.fallbackReason){
      safeCall(onEngine,{engine:'main-thread',
        label:engineLabel('main-thread',ensured.fallbackReason,jobType),
        reason:ensured.fallbackReason});
      const out=await runFallbackWatchdog(timeoutMs,fallbackFn);
      return {...out,engine:'main-thread',fallbackReason:ensured.fallbackReason,
        label:engineLabel('main-thread',ensured.fallbackReason,jobType)};
    }
    safeCall(onEngine,{engine:'worker',
      label:engineLabel('worker',null,jobType),reason:null});
    try{
      const out=await runWorker();
      return {...out,engine:'worker',fallbackReason:null,
        label:engineLabel('worker',null,jobType)};
    }catch(err){
      if(FALLBACK_CODES.has(err?.code)&&!err.started&&!signal?.aborted){
        const reason=err.message;
        safeCall(onEngine,{engine:'main-thread',
          label:engineLabel('main-thread',reason,jobType),reason});
        const out=await runFallbackWatchdog(timeoutMs,fallbackFn);
        return {...out,engine:'main-thread',fallbackReason:reason,
          label:engineLabel('main-thread',reason,jobType)};
      }
      throw err;
    }
  }

  // Sources abstract File/Blob slicing and in-memory buffers so worker
  // streaming and main-thread fallback read identical bytes in identical
  // chunks. readSlice must return a fresh ArrayBuffer (it is transferred).
  async function hashSources(sources,opts={}){
    const {onProgress,onEngine,signal,timeoutMs}=opts;
    if(!sources.length)
      return {rows:[],engine:'none',fallbackReason:null,
        label:engineLabel('none')};
    const meta=sources.map(s=>({name:s.name,size:s.size,type:s.type||'unknown'}));
    const total=meta.reduce((sum,s)=>sum+s.size,0);
    const feedChunks=async(send,checkCancelled)=>{
      for(let i=0;i<sources.length;i++){
        const src=sources[i];
        if(src.size===0){
          checkCancelled?.();
          await send(i,new ArrayBuffer(0));
          continue;
        }
        for(let off=0;off<src.size;off+=chunkSize){
          checkCancelled?.();
          const end=Math.min(src.size,off+chunkSize);
          const buffer=await src.readSlice(off,end);
          // A short/overlong slice means the file changed under us;
          // hashing it anyway would produce a digest of other bytes.
          if(!buffer||buffer.byteLength!==end-off)
            throw new Error(`"${src.name}" changed size while hashing.`);
          checkCancelled?.();
          await send(i,buffer);
        }
      }
    };
    return dispatch('hash',{signal,onEngine,timeoutMs},
      async()=>{
        const {result,items}=await runWorkerJob({
          type:'hash',payload:{items:meta},signal,timeoutMs,
          onProgress:p=>safeCall(onProgress,{...p,total}),
          stream:async api=>{
            await feedChunks((i,buffer)=>api.sendChunk(i,buffer),
              ()=>{if(signal?.aborted)throw new BatchCancelledError();});
            api.end();
          }});
        const rows=items.size===meta.length
          ?meta.map((_,i)=>items.get(i))
          :(result?.rows||[]);
        if(rows.length!==meta.length||rows.some(r=>!r?.sha256))
          throw new Error('Worker returned incomplete hash results.');
        return {rows};
      },
      async(activity,fbSignal)=>{
        const session=createHashSession(meta);
        const rows=[];
        const isCancelled=fbCancelled(activity,fbSignal,signal);
        await feedChunks(async(i,buffer)=>{
          const {progress,completed}=session.addChunk(i,buffer);
          if(completed)rows.push(completed);
          activity(); // per-chunk progress resets the watchdog
          if(!fbSignal.aborted)
            safeCall(onProgress,{...progress,itemIndex:i});
          await yieldTurn(); // keep the UI responsive + cancellable
        },()=>{if(isCancelled()){session.cancel();
          throw new BatchCancelledError();}});
        session.finish();
        return {rows};
      });
  }

  return {
    hashFiles(files,opts={}){
      const sources=(files||[]).map(f=>({
        name:f.name??'file',size:f.size,type:f.type||'unknown',
        readSlice:(start,end)=>f.slice(start,end).arrayBuffer()}));
      // Validate before dispatch: an invalid size/name would fail in
      // the worker as an opaque protocol error (or hash wrongly on
      // the fallback) instead of one honest caller error.
      if(sources.length){
        const checked=validateJobMessage({kind:'job',id:'validate',
          type:'hash',payload:{items:sources.map(s=>(
            {name:String(s.name),size:s.size,type:s.type}))}});
        if(!checked.ok)throw new TypeError(checked.error);
      }
      return hashSources(sources,opts);
    },
    // Buffers are chunk-copied before transfer, so the caller's buffers
    // are never detached and remain usable if the job falls back.
    hashBuffers(items,opts={}){
      const sources=(items||[]).map(it=>{
        if(!(it?.buffer instanceof Uint8Array)
            &&!(it?.buffer instanceof ArrayBuffer)
            &&!ArrayBuffer.isView(it?.buffer))
          throw new TypeError('Hash buffer must be bytes (Uint8Array/ArrayBuffer).');
        const bytes=it.buffer instanceof Uint8Array?it.buffer
          :it.buffer instanceof ArrayBuffer?new Uint8Array(it.buffer)
          :new Uint8Array(it.buffer.buffer,it.buffer.byteOffset,
            it.buffer.byteLength);
        return {name:it.name??'buffer',size:bytes.byteLength,
          type:it.type||'unknown',
          readSlice:async(start,end)=>bytes.slice(start,end).buffer};
      });
      return hashSources(sources,opts);
    },
    async validateCaptions(items,opts={}){
      const {onProgress,onEngine,signal,timeoutMs}=opts;
      const list=(items||[]).map(it=>({name:it.name??'captions',
        text:String(it.text??''),...(it.format?{format:it.format}:{})}));
      if(!list.length)
        return {results:[],engine:'none',fallbackReason:null,
          label:engineLabel('none')};
      const checked=validateJobMessage({kind:'job',id:'validate',
        type:'captions',payload:{items:list}});
      if(!checked.ok)throw new TypeError(checked.error);
      return dispatch('captions',{signal,onEngine,timeoutMs},
        async()=>{
          const {result}=await runWorkerJob({type:'captions',
            payload:{items:list},signal,timeoutMs,onProgress});
          if(!Array.isArray(result?.results)||
             result.results.length!==list.length)
            throw new Error('Worker returned incomplete caption results.');
          return {results:result.results};
        },
        async(activity,fbSignal)=>({results:await runCaptionValidation(list,{
          onProgress:fbCallback(activity,fbSignal,
            p=>safeCall(onProgress,p)),
          isCancelled:fbCancelled(activity,fbSignal,signal)})}));
    },
    async processImages(items,options={},opts={}){
      const {onProgress,onItem,onEngine,signal,timeoutMs,
        maxTotalOutputBytes,maxTotalMessage,
        retryFailuresOnMainThread=true}=opts;
      const list=items||[];
      if(!list.length)
        return {results:[],engine:'none',fallbackReason:null,
          label:engineLabel('none'),mainThreadRetries:0};
      const normalized=normalizeImageOptions(options);
      // Same item contract the worker protocol enforces, checked
      // before dispatch: without it an over-cap or malformed batch
      // failed opaquely in the worker yet ran unbounded on fallback.
      if(list.length>MAX_IMAGE_ITEMS)
        throw new TypeError(`Too many image items (max ${MAX_IMAGE_ITEMS}).`);
      for(const [i,it] of list.entries()){
        if(!it||!isName(it.name)
            ||(it.outputName!==undefined&&!isName(it.outputName)))
          throw new TypeError(`Image item ${i} needs a name.`);
        const hasBlob=!!it.blob&&isSize(it.blob.size)
          &&isFn(it.blob.arrayBuffer);
        const hasBuffer=it.buffer instanceof ArrayBuffer
          ||it.buffer instanceof Uint8Array;
        if(!hasBlob&&!hasBuffer)
          throw new TypeError(`Image item ${i} needs a Blob/File or an ArrayBuffer.`);
        if(it.size!==undefined&&!isSize(it.size))
          throw new TypeError(`Image item ${i} size must be a non-negative integer.`);
      }
      // Internal controller lets the output-size guard cancel the job
      // exactly like the user's Cancel button does.
      const controller=new AbortController();
      const onExternalAbort=()=>controller.abort();
      if(signal?.aborted)throw new BatchCancelledError();
      signal?.addEventListener?.('abort',onExternalAbort,{once:true});
      let outputBytes=0,guardError=null;
      const guardOnItem=(result,index,phase)=>{
        if(result?.ok){
          // Count the bytes actually received, not the claimed size:
          // a wrong size field must not bypass the output guard.
          outputBytes+=result.data?.byteLength??result.size??0;
          if(maxTotalOutputBytes&&outputBytes>maxTotalOutputBytes&&!guardError){
            guardError=Object.assign(new Error(maxTotalMessage||
              'Batch output exceeds the local size guard. Process fewer images at a time.'),
              {code:'output-too-large'});
            controller.abort();
          }
        }
        safeCall(onItem,result,index,phase);
      };
      try{
        const out=await dispatch('images',
          {signal:controller.signal,onEngine,timeoutMs},
          async()=>{
            const transfer=[];
            const payloadItems=list.map(it=>{
              if(it.blob)return {name:it.name,outputName:it.outputName,
                size:it.size??it.blob.size,type:it.type||it.blob.type||'',
                blob:it.blob};
              const copy=(it.buffer instanceof Uint8Array
                ?it.buffer.slice().buffer:it.buffer.slice(0));
              transfer.push(copy);
              return {name:it.name,outputName:it.outputName,
                size:it.size??copy.byteLength,type:it.type||'',buffer:copy};
            });
            const {items:byIndex}=await runWorkerJob({type:'images',
              payload:{items:payloadItems,options:normalized},transfer,
              signal:controller.signal,timeoutMs,
              onProgress:p=>safeCall(onProgress,{...p,phase:'worker'}),
              onItem:(result,index)=>{
                const normalizedResult=result?.ok
                  ?{...result,data:result.data instanceof Uint8Array
                      ?result.data:new Uint8Array(result.data)}
                  :result;
                guardOnItem(normalizedResult,index,'worker');
              }});
            const results=list.map((_,i)=>byIndex.get(i));
            if(results.some(r=>!r))
              throw new Error('Worker returned incomplete image results.');
            return {results:results.map(r=>r.ok
              ?{...r,data:r.data instanceof Uint8Array?r.data:new Uint8Array(r.data)}
              :r)};
          },
          async(activity,fbSignal)=>({results:await processImageItems(
            list,normalized,mainThreadImagePlatform(e),{
              onProgress:fbCallback(activity,fbSignal,
                p=>safeCall(onProgress,{...p,phase:'main-thread'})),
              onItem:fbCallback(activity,fbSignal,
                (r,i)=>guardOnItem(r,i,'main-thread')),
              isCancelled:fbCancelled(activity,fbSignal,
                controller.signal)})}));
        // Items the worker could not decode/encode get one main-thread
        // attempt (e.g. SVG that only <img> decode handles, or a format
        // OffscreenCanvas cannot encode but canvas can). This preserves
        // the pre-worker tool behaviour instead of regressing it.
        let retries=0;
        if(out.engine==='worker'&&retryFailuresOnMainThread&&
           isFn(e.document?.createElement)){
          const failed=out.results.filter(r=>!r.ok);
          if(failed.length){
            if(controller.signal.aborted)throw new BatchCancelledError();
            retries=failed.length;
            const retryItems=failed.map(r=>list[r.index]);
            // The main-thread retry gets the same inactivity
            // watchdog as a fallback job (Round 43): a wedged
            // encode fails honestly instead of hanging the batch.
            const retried=await runFallbackWatchdog(timeoutMs,
              (activity,fbSignal)=>processImageItems(retryItems,
                normalized,mainThreadImagePlatform(e),{
                  onProgress:fbCallback(activity,fbSignal,
                    p=>safeCall(onProgress,
                      {...p,phase:'main-thread-retry'})),
                  // Retry successes count toward the same output guard.
                  onItem:fbCallback(activity,fbSignal,
                    (r,j)=>guardOnItem(r,failed[j].index,
                      'main-thread-retry')),
                  isCancelled:fbCancelled(activity,fbSignal,
                    controller.signal)}));
            retried.forEach((r,j)=>{
              const index=failed[j].index;
              out.results[index]=r.ok
                ?{...r,index}
                :{...r,index,workerError:failed[j].error};
            });
            out.label=`${out.label}; ${retries} item(s) retried on main thread`;
            safeCall(onEngine,{engine:'worker',label:out.label,reason:null,
              mainThreadRetries:retries});
          }
        }
        return {...out,mainThreadRetries:retries};
      }catch(err){
        if(guardError)throw guardError;
        throw err;
      }finally{
        signal?.removeEventListener?.('abort',onExternalAbort);
      }
    },
    // ZIP packaging. Items: {name, blob} (preferred; crosses to the
    // worker by reference) or {name, data:Uint8Array|ArrayBuffer}
    // (copied once by structured clone; the caller's bytes are never
    // detached, so the fallback can reuse them). maxTotalBytes is the
    // caller's honest total-size guard, enforced before any work and
    // again inside buildZipBlob on whichever engine runs.
    async packageZip(items,opts={}){
      const {onProgress,onEngine,signal,timeoutMs,maxTotalBytes,compress}=opts;
      const list=items||[];
      if(!list.length)
        return {blob:null,entries:[],totalBytes:0,archiveBytes:0,
          engine:'none',fallbackReason:null,label:engineLabel('none')};
      const normalized=normalizeZipOptions({maxTotalBytes,compress});
      const checked=validateJobMessage({kind:'job',id:'validate',
        type:'zip',payload:{items:list,options:normalized}});
      if(!checked.ok)throw new TypeError(checked.error);
      const totalBytes=list.reduce((sum,it)=>sum+(it.blob?it.blob.size
        :(it.data instanceof Uint8Array?it.data.byteLength
          :it.data.byteLength)),0);
      if(normalized.maxTotalBytes&&totalBytes>normalized.maxTotalBytes)
        throw Object.assign(new Error(
          `Total ${totalBytes} bytes exceeds the ${normalized.maxTotalBytes}-byte local ZIP guard. Package in smaller batches.`),
          {code:'output-too-large'});
      return dispatch('zip',{signal,onEngine,timeoutMs},
        async()=>{
          const {result}=await runWorkerJob({type:'zip',
            payload:{items:list,options:normalized},signal,timeoutMs,
            onProgress:p=>safeCall(onProgress,{...p,total:totalBytes})});
          if(!result?.blob||typeof result.blob.size!=='number'||
             result.blob.size!==result.archiveBytes||
             !Array.isArray(result.entries)||
             result.entries.length!==list.length)
            throw new Error('Worker returned an incomplete ZIP archive.');
          return result;
        },
        async(activity,fbSignal)=>runZipPackaging(list,normalized,{
          onProgress:fbCallback(activity,fbSignal,
            p=>safeCall(onProgress,p)),
          isCancelled:fbCancelled(activity,fbSignal,signal),
          chunkBytes:chunkSize}));
    },
    // Decoded-audio analysis. Channels are copied into fresh
    // Float32Arrays whose buffers are transferred to the worker, so
    // the caller's decoded channels are never detached and remain
    // usable for waveforms/exports and for the fallback. The copy
    // transiently doubles PCM memory; above MAX_WORKER_AUDIO_SAMPLES
    // the job runs on the main thread instead, labelled with that
    // reason, rather than failing. Decoding stays on the main thread
    // (WebAudio) in all cases.
    async analyzeAudio(channels,sampleRate,options={},opts={}){
      const {onProgress,onEngine,signal,timeoutMs}=opts;
      const list=channels||[];
      const normalized=normalizeAudioOptions(options);
      // Validate shape with placeholder-free checks mirroring the
      // protocol, without copying samples we may not send.
      if(!list.length||list.length>MAX_AUDIO_CHANNELS)
        throw new TypeError(`Audio job needs 1-${MAX_AUDIO_CHANNELS} channels.`);
      for(const [i,ch] of list.entries())
        if(!ch||typeof ch.length!=='number')
          throw new TypeError(`Audio channel ${i} must be sample data.`);
      if(!Number.isFinite(sampleRate)||sampleRate<=0||sampleRate>1000000)
        throw new TypeError('Audio job needs a positive sampleRate (Hz).');
      const totalSamples=list.reduce((sum,ch)=>sum+ch.length,0);
      const forceFallbackReason=totalSamples>maxWorkerAudioSamples
        ?`Decoded audio is too large to copy to the worker `+
         `(${totalSamples.toLocaleString()} samples); analysed here instead.`
        :null;
      return dispatch('audio',{signal,onEngine,forceFallbackReason,
        timeoutMs},
        async()=>{
          const copies=list.map(ch=>new Float32Array(ch));
          const {result}=await runWorkerJob({type:'audio',
            payload:{channels:copies,sampleRate,options:normalized},
            transfer:copies.map(ch=>ch.buffer),signal,timeoutMs,
            onProgress});
          if(!result||typeof result!=='object'||
             (normalized.analysis&&!result.analysis)||
             (normalized.loudness&&!result.loudness)||
             (normalized.clippingThresholds.length&&!Array.isArray(result.clipping))||
             (normalized.silence&&!Array.isArray(result.silenceRegions)))
            throw new Error('Worker returned incomplete audio analysis.');
          return result;
        },
        async(activity,fbSignal)=>runAudioAnalysis(
          list.map(ch=>ch instanceof Float32Array?ch:new Float32Array(ch)),
          sampleRate,normalized,{
            onProgress:fbCallback(activity,fbSignal,
              p=>safeCall(onProgress,p)),
            isCancelled:fbCancelled(activity,fbSignal,signal)}));
    },
    // Terminate the worker (tests / teardown). Later jobs respawn unless
    // a start failure was cached.
    dispose(){
      terminateWorker();
      rejectAllPending(new BatchCancelledError('Batch client disposed.'));
    },
    getState:()=>({workerActive:!!worker,capabilities,failureReason,
      pendingJobs:pending.size}),
  };
}

// Shared lazy singleton for the tools; creating it spawns nothing.
export const batchClient=createBatchClient();
export const hashFilesInBatch=(files,opts)=>batchClient.hashFiles(files,opts);
export const hashBuffersInBatch=(items,opts)=>batchClient.hashBuffers(items,opts);
export const validateCaptionsInBatch=(items,opts)=>
  batchClient.validateCaptions(items,opts);
export const processImagesInBatch=(items,options,opts)=>
  batchClient.processImages(items,options,opts);
export const packageZipInBatch=(items,opts)=>batchClient.packageZip(items,opts);
export const analyzeAudioInBatch=(channels,sampleRate,options,opts)=>
  batchClient.analyzeAudio(channels,sampleRate,options,opts);
