// Round 5 worker-engine slice: 'zip' + 'audio' batch jobs.
// The fake worker below speaks the real protocol and runs the same
// shared logic js/worker.js runs (runZipPackaging / runAudioAnalysis);
// Node has no module Web Worker, so js/worker.js itself is syntax- and
// statically checked here and by the existing batch tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  JOB_TYPES,validateJobMessage,decideEngine,engineLabel,
  normalizeZipOptions,normalizeAudioOptions,runZipPackaging,
  runAudioAnalysis,createBatchClient,BatchCancelledError,
  MAX_WORKER_AUDIO_SAMPLES,
} from '../js/lib/batch.js';
import {crc32,createCrc32,createZipBlobParts,buildZipBlob,planZipEntries}
  from '../js/lib/zip.js';
import {analyzeChannels,clippingStats,silenceRegions}
  from '../js/lib/audio-math.js';
import {measureLoudness} from '../js/lib/loudness.js';

const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const CAPS={offscreenCanvas:true,createImageBitmap:true,convertToBlob:true};
const bytes=n=>Uint8Array.from({length:n},(_,i)=>(i*31+7)%251);
const concatParts=parts=>{
  const total=parts.reduce((s,p)=>s+p.length,0),out=new Uint8Array(total);
  let off=0;for(const p of parts){out.set(p,off);off+=p.length;}
  return out;
};

class FakeWorker{
  constructor(handler,{throwOnJob=null}={}){
    this.handler=handler;this.listeners=new Map();this.received=[];
    this.terminated=false;this.throwOnJob=throwOnJob;
    queueMicrotask(()=>this.emit({kind:'ready',capabilities:CAPS}));
  }
  addEventListener(kind,fn){
    if(!this.listeners.has(kind))this.listeners.set(kind,[]);
    this.listeners.get(kind).push(fn);
  }
  emit(data){for(const fn of this.listeners.get('message')||[])fn({data});}
  postMessage(msg,transfer){
    this.received.push({msg,transfer});
    if(this.throwOnJob&&msg.kind==='job')throw new Error(this.throwOnJob);
    this.handler?.(msg,this,transfer);
  }
  terminate(){this.terminated=true;}
}
// Mirrors js/worker.js zip/audio handling, including cooperative cancel.
function zipAudioHandler(){
  const cancelled=new Set();
  return async(msg,worker)=>{
    if(msg.kind==='cancel'){cancelled.add(msg.id);return;}
    if(msg.kind!=='job')return;
    try{
      const run=msg.type==='zip'
        ?runZipPackaging(msg.payload.items,msg.payload.options,{
            isCancelled:()=>cancelled.has(msg.id),
            onProgress:p=>worker.emit({kind:'progress',id:msg.id,...p})})
        :runAudioAnalysis(msg.payload.channels,msg.payload.sampleRate,
            msg.payload.options,{
            isCancelled:()=>cancelled.has(msg.id),
            onProgress:p=>worker.emit({kind:'progress',id:msg.id,
              done:p.done,total:p.total,unit:p.unit})});
      const result=await run;
      if(cancelled.has(msg.id))throw new BatchCancelledError();
      worker.emit({kind:'result',id:msg.id,result});
    }catch(e){
      if(e instanceof BatchCancelledError||cancelled.has(msg.id))
        worker.emit({kind:'cancelled',id:msg.id});
      else worker.emit({kind:'error',id:msg.id,error:{
        name:e.name,message:e.message,code:e.code||'worker-error'}});
    }finally{cancelled.delete(msg.id);}
  };
}
function makeClient(handler=zipAudioHandler(),{throwOnJob,...opts}={}){
  const workers=[],spawns=[];
  const client=createBatchClient({env:{},...opts,
    workerFactory:(url,o)=>{spawns.push({url,o});
      const w=new FakeWorker(handler,{throwOnJob});workers.push(w);return w;}});
  return {client,workers,spawns};
}
const tone=(seconds=1,sr=48000,freq=1000,amp=0.5)=>{
  const ch=new Float32Array(Math.round(seconds*sr));
  for(let i=0;i<ch.length;i++)
    ch[i]=amp*Math.sin(2*Math.PI*freq*i/sr);
  return ch;
};

test('round5: job types and protocol validation for zip/audio',()=>{
  assert.deepEqual([...JOB_TYPES],
    ['hash','captions','images','zip','audio']);
  const zip=validateJobMessage({kind:'job',id:'a',type:'zip',payload:{
    items:[{name:'d/a.txt',blob:new Blob(['hi'])},
           {name:'b.bin',data:bytes(3),size:3}],
    options:{maxTotalBytes:1000,compress:false}}});
  assert.equal(zip.ok,true);
  assert.deepEqual(zip.value.payload.options,{maxTotalBytes:1000,compress:false});
  const audio=validateJobMessage({kind:'job',id:'a',type:'audio',payload:{
    channels:[new Float32Array(4)],sampleRate:48000,
    options:{clippingThresholds:[0.999],silence:{thresholdDb:-45}}}});
  assert.equal(audio.ok,true);
  assert.deepEqual(audio.value.payload.options,
    {analysis:true,loudness:true,clippingThresholds:[0.999],
     silence:{thresholdDb:-45,minSeconds:0.3}});

  for(const badMsg of [
    {kind:'job',id:'a',type:'zip',payload:{items:[]}},
    {kind:'job',id:'a',type:'zip',payload:{items:[{name:'x'}]}},
    {kind:'job',id:'a',type:'zip',payload:{items:[
      {name:'x',blob:new Blob(['a']),data:bytes(1)}]}},
    {kind:'job',id:'a',type:'zip',payload:{items:[
      {name:'x',data:bytes(2),size:3}]}},
    {kind:'job',id:'a',type:'zip',payload:{items:[
      {name:'',data:bytes(1)}]}},
    {kind:'job',id:'a',type:'zip',payload:{
      items:[{name:'x',data:bytes(1)}],options:{maxTotalBytes:0}}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:[],sampleRate:48000}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:[new Float64Array(2)],sampleRate:48000}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:[new Float32Array(2)],sampleRate:0}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:[new Float32Array(2)],sampleRate:48000,
      options:{analysis:false,loudness:false}}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:[new Float32Array(2)],sampleRate:48000,
      options:{clippingThresholds:[1.5]}}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:[new Float32Array(2)],sampleRate:48000,
      options:{silence:{thresholdDb:3}}}},
    {kind:'job',id:'a',type:'audio',payload:{
      channels:Array.from({length:33},()=>new Float32Array(1)),
      sampleRate:48000}},
  ])assert.equal(validateJobMessage(badMsg).ok,false,
    JSON.stringify(badMsg,(k,v)=>v instanceof Blob?'Blob':v));

  assert.deepEqual(normalizeZipOptions({}),{compress:false});
  assert.throws(()=>normalizeZipOptions({maxTotalBytes:-1}),/positive/);
  assert.throws(()=>normalizeAudioOptions({loudness:'yes'}),/booleans/);
  assert.deepEqual(normalizeAudioOptions({analysis:false,loudness:false,
    silence:{}}).silence,{thresholdDb:-45,minSeconds:0.3});
});

test('round5: incremental CRC and zip assembly equal createZipBlobParts',async()=>{
  const data=bytes(5000),crc=createCrc32();
  crc.update(data.subarray(0,1)).update(data.subarray(1,4096))
     .update(data.subarray(4096));
  assert.equal(crc.digest(),crc32(data));
  assert.equal(crc.digest(),crc32(data)); // digest is non-destructive

  const date=new Date(2026,0,2,3,4,6);
  const files=[
    {name:'delivery/notes.txt',data:new TextEncoder().encode('héllo')},
    {name:'delivery/notes.txt',data:bytes(5000)}, // duplicate -> -2
    {name:'../escape/empty.bin',data:new Uint8Array(0)},
    {name:'big.bin',data},
  ];
  const expected=concatParts(createZipBlobParts(files,{date}));
  const progress=[];
  const built=await buildZipBlob(
    files.map(f=>({name:f.name,blob:new Blob([f.data])})),
    {date,chunkBytes:1024,onProgress:p=>progress.push({...p})});
  assert.deepEqual(new Uint8Array(await built.blob.arrayBuffer()),expected);
  assert.equal(built.archiveBytes,expected.length);
  assert.equal(built.totalBytes,files.reduce((s,f)=>s+f.data.length,0));
  assert.deepEqual(built.entries.map(e=>e.name),
    ['delivery/notes.txt','delivery/notes-2.txt','escape/empty.bin','big.bin']);
  assert.deepEqual(built.entries.map(e=>e.crc),
    files.map(f=>crc32(f.data)));
  // Real byte progress: monotonic, ends exactly at total input bytes.
  assert.ok(progress.length>files.length);
  for(let i=1;i<progress.length;i++)
    assert.ok(progress[i].done>=progress[i-1].done);
  assert.equal(progress.at(-1).done,built.totalBytes);
  assert.equal(progress.at(-1).total,built.totalBytes);
  assert.ok(progress.every(p=>p.unit==='bytes'));

  // data-input path produces the same archive too.
  const viaData=await buildZipBlob(files,{date,chunkBytes:1024});
  assert.deepEqual(new Uint8Array(await viaData.blob.arrayBuffer()),expected);

  // Guards: total-size cap and ZIP32 planning fail before assembly.
  await assert.rejects(buildZipBlob(files,{maxTotalBytes:10}),
    e=>e.code==='output-too-large');
  assert.throws(()=>planZipEntries([{name:'x',size:0x100000000}]),
    /too large for ZIP32/);
  await assert.rejects(buildZipBlob([]),/Nothing to put/);
});

test('round5: zip worker job, fallback, clone-failure and guard',async()=>{
  const items=[{name:'d/a.txt',blob:new Blob(['alpha'])},
               {name:'d/b.bin',data:bytes(3000)}];
  const {client,workers}=makeClient();
  const engines=[],progress=[];
  const out=await client.packageZip(items,{
    maxTotalBytes:1024*1024,
    onEngine:i=>engines.push(i),
    onProgress:p=>progress.push(p.done)});
  assert.equal(out.engine,'worker');
  assert.equal(out.label,'Worker');
  assert.deepEqual(engines.map(e=>e.engine),['worker']);
  assert.equal(out.totalBytes,3005);
  assert.equal(out.blob.size,out.archiveBytes);
  assert.deepEqual(out.entries.map(e=>[e.name,e.size]),
    [['d/a.txt',5],['d/b.bin',3000]]);
  assert.equal(out.entries[1].crc,crc32(bytes(3000)));
  assert.equal(progress.at(-1),3005);
  // Blob input was sent as a Blob (by reference), not as copied bytes.
  const job=workers[0].received.find(m=>m.msg.kind==='job');
  assert.ok(job.msg.payload.items[0].blob instanceof Blob);
  client.dispose();

  // No worker in env: same archive via labelled main-thread fallback.
  const fallback=createBatchClient({env:{}});
  const fb=await fallback.packageZip(items,{});
  assert.equal(fb.engine,'main-thread');
  assert.match(fb.label,/Main thread fallback — Web Workers are not available/);
  assert.equal(fb.blob.size,out.blob.size);
  assert.deepEqual(fb.entries,out.entries);
  fallback.dispose();

  // Worker refuses the payload pre-start (clone failure): one fallback,
  // labelled with that reason, caller's data bytes still usable.
  const dataItems=[{name:'x.bin',data:bytes(64)}];
  const {client:cloneClient}=makeClient(zipAudioHandler(),
    {throwOnJob:'DataCloneError'});
  const cloned=await cloneClient.packageZip(dataItems,{});
  assert.equal(cloned.engine,'main-thread');
  assert.match(cloned.label,/could not be sent to the worker/);
  assert.equal(cloned.entries[0].crc,crc32(bytes(64)));
  cloneClient.dispose();

  // Total-size guard throws before spawning anything.
  const {client:guardClient,spawns}=makeClient();
  await assert.rejects(
    guardClient.packageZip(items,{maxTotalBytes:100}),
    e=>e.code==='output-too-large');
  assert.equal(spawns.length,0);
  guardClient.dispose();
});

test('round5: zip cancel paths (worker and fallback) never re-run',async()=>{
  const big=[{name:'big.bin',blob:new Blob([bytes(3*1024*1024)])}];
  const {client}=makeClient();
  const controller=new AbortController(),engines=[];
  await assert.rejects(client.packageZip(big,{
    signal:controller.signal,
    onEngine:i=>engines.push(i.engine),
    onProgress:()=>controller.abort(),
  }),e=>e.code==='cancelled');
  assert.deepEqual(engines,['worker']); // no silent fallback re-run
  client.dispose();

  const fallback=createBatchClient({env:{}});
  const c2=new AbortController();
  await assert.rejects(fallback.packageZip(big,{
    signal:c2.signal,onProgress:()=>c2.abort(),
  }),e=>e instanceof BatchCancelledError);
  fallback.dispose();

  // Direct logic: cancel flag observed between slices.
  let seen=0;
  await assert.rejects(runZipPackaging(big,{},{
    chunkBytes:1024*1024,
    isCancelled:()=>++seen>1,
  }),e=>e instanceof BatchCancelledError);
});

test('round5: audio analysis equals direct pure-logic numbers',async()=>{
  const sr=48000,left=tone(1,sr,1000,0.5),right=tone(1,sr,1000,0.25);
  left[100]=1;left[101]=-1;left[102]=0.9995;      // clipping samples
  for(let i=20000;i<32000;i++){left[i]=0;right[i]=0;} // silence region
  const channels=[left,right];
  const options={analysis:true,loudness:true,
    clippingThresholds:[0.999,0.99],
    silence:{thresholdDb:-45,minSeconds:0.1}};
  const progress=[];
  const out=await runAudioAnalysis(channels,sr,options,{
    onProgress:p=>progress.push({...p})});
  assert.deepEqual(out.analysis,analyzeChannels(channels,sr));
  assert.deepEqual(out.clipping,
    [clippingStats(channels,0.999),clippingStats(channels,0.99)]);
  assert.deepEqual(out.silenceRegions,
    silenceRegions(channels,sr,options.silence));
  assert.deepEqual(out.loudness,measureLoudness(channels,sr));
  assert.ok(progress.length>=6); // per-channel + stage progress
  for(let i=1;i<progress.length;i++)
    assert.ok(progress[i].done>progress[i-1].done);
  assert.equal(progress.at(-1).done,progress.at(-1).total);
  assert.ok(progress.every(p=>p.unit==='sample-passes'));

  // Silence: -Infinity levels survive identically on both paths.
  const silent=[new Float32Array(4800)];
  const quiet=await runAudioAnalysis(silent,sr,{});
  assert.deepEqual(quiet.analysis,analyzeChannels(silent,sr));
  assert.equal(quiet.analysis.peakDb,-Infinity);
  assert.equal(quiet.loudness.integratedLufs,-Infinity);

  // Stage selection: only requested keys are produced.
  const clipOnly=await runAudioAnalysis(channels,sr,
    {analysis:false,loudness:false,clippingThresholds:[0.999]});
  assert.deepEqual(Object.keys(clipOnly),['clipping']);
});

test('round5: audio worker job copies PCM, labels decoding honestly',async()=>{
  const sr=48000,channels=[tone(0.5,sr),tone(0.5,sr,500,0.25)];
  const {client,workers}=makeClient();
  const out=await client.analyzeAudio(channels,sr,
    {analysis:true,loudness:true,clippingThresholds:[0.999]});
  assert.equal(out.engine,'worker');
  assert.match(out.label,/Worker analysis \(decoding stayed on the main thread\)/);
  assert.deepEqual(out.analysis,analyzeChannels(channels,sr));
  assert.deepEqual(out.loudness,measureLoudness(channels,sr));
  // Sent channels are copies whose buffers were transferred; the
  // caller's decoded channels are untouched and still usable.
  const job=workers[0].received.find(m=>m.msg.kind==='job');
  assert.equal(job.transfer.length,2);
  job.msg.payload.channels.forEach((copy,i)=>{
    assert.ok(copy instanceof Float32Array);
    assert.notEqual(copy.buffer,channels[i].buffer);
    assert.equal(job.transfer[i],copy.buffer);
  });
  assert.equal(channels[0].length,sr/2);
  client.dispose();

  // Fallback: identical numbers, labelled reason + decoding note is
  // added by the tool panel (label itself carries the fallback reason).
  const fallback=createBatchClient({env:{}});
  const fb=await fallback.analyzeAudio(channels,sr,{});
  assert.equal(fb.engine,'main-thread');
  assert.match(fb.label,/Main thread fallback/);
  assert.deepEqual(fb.analysis,out.analysis);
  assert.deepEqual(fb.loudness,out.loudness);
  fallback.dispose();

  // Oversized decoded audio: labelled main-thread run, not a failure.
  const {client:smallCap,spawns}=makeClient(zipAudioHandler(),
    {maxWorkerAudioSamples:1000});
  const capped=await smallCap.analyzeAudio(channels,sr,{});
  assert.equal(capped.engine,'main-thread');
  assert.match(capped.label,/too large to copy to the worker/);
  assert.equal(spawns.length,0);
  assert.ok(MAX_WORKER_AUDIO_SAMPLES>=256*1024*1024);
  smallCap.dispose();

  await assert.rejects(client.analyzeAudio([],sr,{}),/channels/);
  await assert.rejects(client.analyzeAudio(channels,0,{}),/sampleRate/);
  await assert.rejects(client.analyzeAudio(channels,sr,
    {analysis:false,loudness:false}),/at least one/);
});

test('round5: audio cancel between stages; engine decision labels',async()=>{
  const sr=48000;
  const channels=Array.from({length:8},()=>tone(0.25,sr));
  const {client}=makeClient();
  const controller=new AbortController(),engines=[];
  await assert.rejects(client.analyzeAudio(channels,sr,{},{
    signal:controller.signal,
    onEngine:i=>engines.push(i.engine),
    onProgress:()=>controller.abort(),
  }),e=>e.code==='cancelled');
  assert.deepEqual(engines,['worker']);
  client.dispose();

  let calls=0;
  await assert.rejects(runAudioAnalysis(channels,sr,{},{
    isCancelled:()=>++calls>2,
  }),e=>e instanceof BatchCancelledError);

  assert.equal(decideEngine({jobType:'zip',workerPresent:true,
    workerCapabilities:CAPS}).engine,'worker');
  assert.equal(decideEngine({jobType:'audio',workerPresent:true,
    workerCapabilities:CAPS}).engine,'worker');
  assert.equal(engineLabel('worker',null,'zip'),'Worker');
  assert.match(engineLabel('worker',null,'audio'),/decoding stayed/);
  assert.match(engineLabel('main-thread','no worker.','audio'),
    /Main thread fallback — no worker\./);
});

test('round5: wiring is present and OPFS intermediates are not faked',()=>{
  const worker=src('../js/worker.js');
  assert.match(worker,/runZipJob/);
  assert.match(worker,/runAudioJob/);
  assert.match(worker,/type==='zip'/);
  assert.match(worker,/type==='audio'/);
  const delivery=src('../js/tools/delivery.js')+src('../js/lib/i18n-delivery.js'); // Round 19 catalogue
  assert.match(delivery,/packageZipInBatch/);
  assert.match(delivery,/Packaging engine:/);
  const audio=src('../js/tools/audio.js')+src('../js/lib/i18n-audio.js'); // Round 18 catalogue
  assert.match(audio,/analyzeAudioInBatch/);
  assert.match(audio,/Decoding \(WebAudio\) always runs on the main thread/);
  for(const id of ['A03','A04','A05','A11','A12'])
    assert.match(audio,new RegExp(id+':'));
  // No OPFS intermediate storage was introduced in this slice.
  for(const file of ['../js/lib/batch.js','../js/lib/zip.js',
                     '../js/worker.js'])
    assert.doesNotMatch(src(file),/getDirectory|createSyncAccessHandle/);
});
