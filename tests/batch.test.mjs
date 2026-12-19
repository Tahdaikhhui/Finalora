import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {
  JOB_TYPES,resolveWorkerUrl,validateJobMessage,validateWorkerMessage,
  normalizeImageOptions,createProgressAggregator,combineProgress,
  createJobLifecycle,decideEngine,engineLabel,createHashSession,
  summarizeCaptionItem,runCaptionValidation,processImageItems,
  createBatchClient,BatchCancelledError,
} from '../js/lib/batch.js';
import {parseSubtitles,analyzeCues} from '../js/lib/captions.js';

const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const sha256=data=>createHash('sha256').update(data).digest('hex');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CAPS={offscreenCanvas:true,createImageBitmap:true,convertToBlob:true};

// Minimal in-process worker double speaking the real protocol. It uses
// the same pure session/validation logic js/worker.js uses; the worker
// file itself is syntax-checked and statically scanned below (Node has
// no module Web Worker to run it in).
class FakeWorker{
  constructor(handler,{caps=CAPS,ready=true,startError=null,
      throwOnJob=null}={}){
    this.handler=handler;this.listeners=new Map();this.received=[];
    this.terminated=false;this.throwOnJob=throwOnJob;
    queueMicrotask(()=>{
      if(startError)this.emitError(startError);
      else if(ready)this.emit({kind:'ready',capabilities:caps});
    });
  }
  addEventListener(kind,fn){
    if(!this.listeners.has(kind))this.listeners.set(kind,[]);
    this.listeners.get(kind).push(fn);
  }
  emit(data){for(const fn of this.listeners.get('message')||[])fn({data});}
  emitError(message){
    for(const fn of this.listeners.get('error')||[])fn({message});}
  postMessage(msg,transfer){
    this.received.push({msg,transfer});
    if(this.throwOnJob&&msg.kind==='job')throw new Error(this.throwOnJob);
    this.handler?.(msg,this,transfer);
  }
  terminate(){this.terminated=true;}
}
function makeClient(handler,{caps,ready,startError,throwOnJob,env={},
    ...clientOpts}={}){
  const workers=[],spawns=[];
  const client=createBatchClient({env,...clientOpts,
    workerFactory:(url,opts)=>{
      spawns.push({url,opts});
      const w=new FakeWorker(handler,{caps,ready,startError,throwOnJob});
      workers.push(w);return w;
    }});
  return {client,workers,spawns};
}
function hashHandler(){
  const sessions=new Map();
  return (msg,worker)=>{
    if(msg.kind==='job'&&msg.type==='hash')
      sessions.set(msg.id,createHashSession(msg.payload.items));
    else if(msg.kind==='hash-chunk'){
      const s=sessions.get(msg.id);
      const {progress,completed,index}=s.addChunk(
        msg.itemIndex,new Uint8Array(msg.buffer));
      worker.emit({kind:'progress',id:msg.id,done:progress.done,
        total:progress.total,unit:'bytes',itemIndex:index});
      if(completed)worker.emit({kind:'item',id:msg.id,index,result:completed});
    }else if(msg.kind==='hash-end'){
      const s=sessions.get(msg.id);sessions.delete(msg.id);
      worker.emit({kind:'result',id:msg.id,result:{rows:s.finish()}});
    }else if(msg.kind==='cancel'){
      sessions.delete(msg.id);
      worker.emit({kind:'cancelled',id:msg.id});
    }
  };
}
function captionHandler(){
  const cancelled=new Set();
  return async(msg,worker)=>{
    if(msg.kind==='cancel'){
      cancelled.add(msg.id);
      worker.emit({kind:'cancelled',id:msg.id});
    }else if(msg.kind==='job'&&msg.type==='captions'){
      try{
        const results=await runCaptionValidation(msg.payload.items,{
          isCancelled:()=>cancelled.has(msg.id),
          onProgress:p=>worker.emit({kind:'progress',id:msg.id,
            done:p.done,total:p.total,unit:'items',itemIndex:p.itemIndex})});
        worker.emit({kind:'result',id:msg.id,result:{results}});
      }catch(e){
        if(e instanceof BatchCancelledError)
          worker.emit({kind:'cancelled',id:msg.id});
        else throw e;
      }
    }
  };
}
// Fake main-thread canvas platform environment.
function canvasEnv({width=400,height=200,encodeType=null}={}){
  return {Blob,
    createImageBitmap:async()=>({width,height,close(){}}),
    document:{createElement:()=>({
      width:0,height:0,
      getContext:()=>({fillRect(){},drawImage(){},
        imageSmoothingQuality:''}),
      toBlob(cb,type){cb(new Blob(['encoded'],{type:encodeType||type}));},
    })}};
}

test('batch: worker URL resolves to js/worker.js from js/lib/batch.js',()=>{
  const url=resolveWorkerUrl();
  assert.ok(url.pathname.endsWith('/js/worker.js'),url.pathname);
  assert.ok(existsSync(new URL('../js/worker.js',import.meta.url)));
  assert.deepEqual([...JOB_TYPES],['hash','captions','images','zip','audio']);
});

test('batch: job message validation accepts real jobs, rejects malformed',()=>{
  assert.equal(validateJobMessage({kind:'job',id:'a',type:'hash',
    payload:{items:[{name:'f.bin',size:3,type:'application/octet-stream'}]}}).ok,true);
  assert.equal(validateJobMessage({kind:'job',id:'a',type:'captions',
    payload:{items:[{name:'a.srt',text:'x',format:'srt'}]}}).ok,true);
  const img=validateJobMessage({kind:'job',id:'a',type:'images',
    payload:{items:[{name:'a.png',buffer:new ArrayBuffer(2)}],
      options:{format:'image/webp',quality:0.8,maxWidth:800}}});
  assert.equal(img.ok,true);
  assert.equal(img.value.payload.options.background,null);
  assert.equal(validateJobMessage({kind:'cancel',id:'a'}).ok,true);
  assert.equal(validateJobMessage({kind:'hash-chunk',id:'a',itemIndex:0,
    buffer:new ArrayBuffer(4)}).ok,true);

  for(const badMsg of [
    null,{},{kind:'job',type:'hash',payload:{items:[{name:'x',size:1}]}},
    {kind:'job',id:'a',type:'nope',payload:{items:[{name:'x'}]}},
    {kind:'job',id:'a',type:'hash',payload:{items:[]}},
    {kind:'job',id:'a',type:'hash',payload:{items:[{name:'x',size:-1}]}},
    {kind:'job',id:'a',type:'hash',payload:{items:[{name:'x',size:1.5}]}},
    {kind:'job',id:'a',type:'captions',
      payload:{items:[{name:'x',text:'t',format:'ass'}]}},
    {kind:'job',id:'a',type:'captions',payload:{items:[{name:'x'}]}},
    {kind:'job',id:'a',type:'images',payload:{items:[{name:'x.png'}]}},
    {kind:'job',id:'a',type:'images',
      payload:{items:[{name:'x.png',buffer:new ArrayBuffer(1)}],
        options:{format:'image/gif'}}},
    {kind:'job',id:'a',type:'images',
      payload:{items:[{name:'x.png',buffer:new ArrayBuffer(1)}],
        options:{quality:2}}},
    {kind:'hash-chunk',id:'a',itemIndex:-1,buffer:new ArrayBuffer(1)},
    {kind:'hash-chunk',id:'a',itemIndex:0,buffer:new Uint8Array(1)},
    {kind:'wat',id:'a'},
  ])assert.equal(validateJobMessage(badMsg).ok,false,JSON.stringify(badMsg));
});

test('batch: worker message validation and image option normalisation',()=>{
  assert.deepEqual(validateWorkerMessage({kind:'ready',
    capabilities:{offscreenCanvas:true}}).value.capabilities,
    {offscreenCanvas:true,createImageBitmap:false,convertToBlob:false});
  assert.equal(validateWorkerMessage({kind:'progress',id:'a',
    done:2,total:5,unit:'bytes'}).ok,true);
  assert.equal(validateWorkerMessage({kind:'progress',id:'a',
    done:-1,total:5}).ok,false);
  assert.equal(validateWorkerMessage({kind:'item',id:'a',index:0,
    result:{ok:true}}).ok,true);
  assert.equal(validateWorkerMessage({kind:'mystery',id:'a'}).ok,false);

  const jpeg=normalizeImageOptions({});
  assert.equal(jpeg.format,'image/jpeg');
  assert.equal(jpeg.background,'#ffffff'); // JPEG has no transparency
  assert.equal(normalizeImageOptions({format:'image/png'}).background,null);
  assert.throws(()=>normalizeImageOptions({maxWidth:4}),/Max width/);
  assert.throws(()=>normalizeImageOptions({quality:-1}),/quality/);
});

test('batch: progress aggregation is monotonic, clamped, weighted',()=>{
  const agg=createProgressAggregator(10,'bytes');
  assert.deepEqual(agg.update(3),{done:3,total:10,unit:'bytes',
    fraction:0.3,percent:30});
  assert.equal(agg.update(2).done,3);      // never goes backwards
  assert.equal(agg.update(99).done,10);    // never exceeds total
  assert.equal(agg.update(Number.NaN).done,10);
  const zero=createProgressAggregator(0,'bytes');
  assert.equal(zero.snapshot().fraction,0);
  assert.equal(zero.update(0).percent,0);
  const combined=combineProgress([{done:5,total:10},{done:30,total:30},
    {done:99,total:10}],'bytes');
  assert.equal(combined.done,45);
  assert.equal(combined.total,50);
  assert.equal(combined.percent,90);
});

test('batch: job lifecycle cancel state machine',()=>{
  const job=createJobLifecycle('job-1','hash');
  assert.equal(job.state,'pending');
  assert.equal(job.transition('done'),false); // cannot skip running
  assert.equal(job.transition('running'),true);
  assert.equal(job.requestCancel(),true);
  assert.equal(job.state,'cancelling');
  assert.equal(job.requestCancel(),false);    // already cancelling
  assert.equal(job.transition('cancelled'),true);
  assert.equal(job.settled,true);
  assert.deepEqual(job.history,['pending','running','cancelling','cancelled']);

  const pending=createJobLifecycle('job-2','images');
  assert.equal(pending.requestCancel(),true);
  assert.equal(pending.state,'cancelled');

  const finished=createJobLifecycle('job-3','captions');
  finished.transition('running');finished.transition('done');
  assert.equal(finished.requestCancel(),false);
  assert.equal(finished.state,'done');
});

test('batch: fallback decision matrix is honest about unknowns',()=>{
  assert.deepEqual(decideEngine({jobType:'hash',workerPresent:false}),
    {engine:'main-thread',
      reason:'Web Workers are not available in this browser.'});
  assert.equal(decideEngine({jobType:'hash',workerPresent:true,
    workerFailureReason:'Module worker could not start (CSP).'}).engine,
    'main-thread');
  // Module-worker support is unknown until the handshake: try, don't guess.
  assert.equal(decideEngine({jobType:'images',workerPresent:true}).engine,
    'try-worker');
  assert.equal(decideEngine({jobType:'hash',workerPresent:true,
    workerCapabilities:{offscreenCanvas:false,createImageBitmap:false,
      convertToBlob:false}}).engine,'worker'); // hashing needs no canvas
  const noCanvas=decideEngine({jobType:'images',workerPresent:true,
    workerCapabilities:{offscreenCanvas:false,createImageBitmap:true,
      convertToBlob:false}});
  assert.equal(noCanvas.engine,'main-thread');
  assert.match(noCanvas.reason,/OffscreenCanvas/);
  assert.match(decideEngine({jobType:'images',workerPresent:true,
    workerCapabilities:{offscreenCanvas:true,createImageBitmap:false,
      convertToBlob:true}}).reason,/createImageBitmap/);
  assert.equal(engineLabel('worker',null,'images'),'Worker (OffscreenCanvas)');
  assert.equal(engineLabel('worker',null,'hash'),'Worker');
  assert.equal(engineLabel('main-thread','No workers.','hash'),
    'Main thread fallback \u2014 No workers.');
});

test('batch: hash session chunked digests, order/size/cancel guards',()=>{
  const session=createHashSession([
    {name:'abc.txt',size:3,type:'text/plain'},{name:'empty',size:0}]);
  let r=session.addChunk(0,new TextEncoder().encode('ab'));
  assert.equal(r.completed,null);
  assert.equal(r.progress.done,2);
  r=session.addChunk(0,new TextEncoder().encode('c'));
  assert.equal(r.completed.sha256,sha256('abc'));
  r=session.addChunk(1,new Uint8Array(0));
  assert.equal(r.completed.sha256,sha256(''));
  assert.deepEqual(session.finish().map(x=>x.name),['abc.txt','empty']);

  const outOfOrder=createHashSession([{name:'a',size:1},{name:'b',size:1}]);
  assert.throws(()=>outOfOrder.addChunk(1,new Uint8Array(1)),/out of order/);
  const overflow=createHashSession([{name:'a',size:1}]);
  assert.throws(()=>overflow.addChunk(0,new Uint8Array(2)),/exceed/);
  const incomplete=createHashSession([{name:'a',size:5}]);
  incomplete.addChunk(0,new Uint8Array(2));
  assert.throws(()=>incomplete.finish(),/finished early/);
  const cancelled=createHashSession([{name:'a',size:5}]);
  cancelled.cancel();
  assert.throws(()=>cancelled.addChunk(0,new Uint8Array(1)),
    e=>e.code==='cancelled');
});

const VALID_SRT='1\n00:00:01,000 --> 00:00:03,000\nHello world\n\n'+
  '2\n00:00:04,000 --> 00:00:06,500\nSecond cue here\n';
const INVALID_VTT='00:00:05.000 --> 00:00:04.000\nBackwards cue\n';

test('batch: caption summary against captions.js logic directly',()=>{
  const ok=summarizeCaptionItem({name:'a.srt',text:VALID_SRT});
  assert.equal(ok.valid,true);
  assert.equal(ok.format,'srt');
  assert.equal(ok.cueCount,2);
  assert.equal(ok.errorCount,0);
  // Same numbers the caption tools would compute from the same parse.
  const direct=analyzeCues(parseSubtitles(VALID_SRT).cues);
  assert.equal(ok.avgCps,direct.avgCps);
  assert.equal(ok.tooFast,direct.tooFast);

  const bad=summarizeCaptionItem({name:'b.vtt',text:INVALID_VTT,format:'vtt'});
  assert.equal(bad.valid,false);
  assert.ok(bad.errors.some(e=>/WEBVTT/.test(e.message)));
  assert.ok(bad.errors.some(e=>/not after/.test(e.message)));

  const fast=summarizeCaptionItem({name:'c.srt',
    text:'1\n00:00:00,000 --> 00:00:00,500\n'+'word '.repeat(20)+'\n'});
  assert.equal(fast.tooFast,1);
});

test('batch: caption validation progress + cancel between items',async()=>{
  const progress=[];
  const results=await runCaptionValidation(
    [{name:'a.srt',text:VALID_SRT},{name:'b.vtt',text:INVALID_VTT,format:'vtt'}],
    {onProgress:p=>progress.push([p.done,p.total])});
  assert.deepEqual(progress,[[1,2],[2,2]]);
  assert.deepEqual(results.map(r=>r.valid),[true,false]);

  let cancelled=false;
  await assert.rejects(runCaptionValidation(
    [{name:'a.srt',text:VALID_SRT},{name:'b.srt',text:VALID_SRT}],
    {onProgress:()=>{cancelled=true;},isCancelled:()=>cancelled}),
    e=>e.code==='cancelled');
});

test('batch: image item loop sizing, guards, per-item failures',async()=>{
  const seen=[];
  const platform={
    decode:async item=>{
      if(item.name==='bad.png')throw Object.assign(
        new Error('cannot decode'),{code:'decode-failed'});
      return {source:{},width:4000,height:2000,dispose(){}};
    },
    encode:async({width,height,format,background})=>{
      seen.push({width,height,format,background});
      return new Blob(['x'.repeat(10)],{type:format});
    },
  };
  const progress=[];
  const results=await processImageItems(
    [{name:'big.png',size:999},{name:'bad.png',size:5}],
    {format:'image/jpeg',quality:0.8,maxWidth:1000},platform,
    {onProgress:p=>progress.push(p.done)});
  assert.equal(results[0].ok,true);
  assert.deepEqual([results[0].width,results[0].height],[1000,500]);
  assert.equal(results[0].originalSize,999);
  assert.equal(seen[0].background,'#ffffff');
  assert.equal(results[1].ok,false);
  assert.equal(results[1].code,'decode-failed');
  assert.deepEqual(progress,[1,2]);

  // Mislabelled encode (PNG bytes for a WebP request) is a failure,
  // never a silently wrong file.
  const lying={decode:platform.decode,
    encode:async()=>new Blob(['x'],{type:'image/png'})};
  const [mismatch]=await processImageItems([{name:'a.png'}],
    {format:'image/webp'},lying);
  assert.equal(mismatch.ok,false);
  assert.match(mismatch.error,/cannot encode image\/webp/);
});

test('batch: no-Worker fallback hashes identically, with reason label',async()=>{
  const client=createBatchClient({env:{},chunkBytes:1024});
  const data=new Uint8Array(2500).map((_,i)=>i%251);
  const progress=[],engines=[];
  const out=await client.hashBuffers(
    [{name:'a.bin',buffer:data.buffer},{name:'b.txt',
      buffer:new TextEncoder().encode('abc').buffer}],
    {onProgress:p=>progress.push(p.done),
     onEngine:e=>engines.push(e.label)});
  assert.equal(out.engine,'main-thread');
  assert.match(out.label,/^Main thread fallback \u2014 Web Workers are not available/);
  assert.deepEqual(engines,[out.label]);
  assert.equal(out.rows[0].sha256,sha256(data));
  assert.equal(out.rows[1].sha256,sha256('abc'));
  // Real chunk counts: 1024+1024+452 for a.bin, then 3 for b.txt.
  assert.deepEqual(progress,[1024,2048,2500,2503]);
  // Caller's buffer was chunk-copied, never detached.
  assert.equal(data.buffer.byteLength,2500);
});

test('batch: fallback hashFiles slices Blobs; cancel stops mid-file',async()=>{
  const blob=new Blob(['hello world']);
  const file={name:'hello.txt',size:blob.size,type:'text/plain',
    slice:(s,e)=>blob.slice(s,e)};
  const client=createBatchClient({env:{}});
  const out=await client.hashFiles([file]);
  assert.equal(out.rows[0].sha256,sha256('hello world'));
  assert.equal(out.rows[0].type,'text/plain');

  const controller=new AbortController();
  const big=new Uint8Array(5000);
  const cancelling=createBatchClient({env:{},chunkBytes:1024});
  await assert.rejects(cancelling.hashBuffers(
    [{name:'big.bin',buffer:big.buffer}],
    {signal:controller.signal,
     onProgress:()=>controller.abort()}),
    e=>e.code==='cancelled');
});

test('batch: worker hash streaming with transferable chunks + progress',async()=>{
  const {client,workers,spawns}=makeClient(hashHandler(),
    {chunkBytes:1024});
  const data=new Uint8Array(2500).map((_,i)=>(i*7)%256);
  const progress=[];
  const out=await client.hashBuffers(
    [{name:'a.bin',buffer:data.buffer},{name:'empty',buffer:new ArrayBuffer(0)}],
    {onProgress:p=>progress.push([p.done,p.total,p.unit])});
  assert.equal(out.engine,'worker');
  assert.equal(out.label,'Worker');
  assert.equal(out.fallbackReason,null);
  assert.equal(out.rows[0].sha256,sha256(data));
  assert.equal(out.rows[1].sha256,sha256(''));
  assert.deepEqual(progress,[[1024,2500,'bytes'],[2048,2500,'bytes'],
    [2500,2500,'bytes'],[2500,2500,'bytes']]);
  // Spawned lazily as a module worker at the resolved URL.
  assert.equal(spawns.length,1);
  assert.ok(spawns[0].url.pathname.endsWith('/js/worker.js'));
  assert.deepEqual(spawns[0].opts,{type:'module'});
  const chunks=workers[0].received.filter(r=>r.msg.kind==='hash-chunk');
  assert.equal(chunks.length,4); // 3 data chunks + 1 empty-file chunk
  for(const c of chunks){
    assert.ok(c.msg.buffer instanceof ArrayBuffer);
    assert.deepEqual(c.transfer,[c.msg.buffer]); // transferred, not copied
  }
  client.dispose();
});

test('batch: worker caption validation path',async()=>{
  const {client}=makeClient(captionHandler());
  const progress=[];
  const out=await client.validateCaptions(
    [{name:'a.srt',text:VALID_SRT},
     {name:'b.vtt',text:INVALID_VTT,format:'vtt'}],
    {onProgress:p=>progress.push(p.done)});
  assert.equal(out.engine,'worker');
  assert.deepEqual(out.results.map(r=>r.valid),[true,false]);
  assert.deepEqual(progress,[1,2]);
  client.dispose();
});

test('batch: handshake failure falls back once and is remembered',async()=>{
  for(const opts of [{ready:false},{startError:'CSP blocked'},
      {throwOnJob:null}]){
    const {client,workers}=makeClient(hashHandler(),
      {...opts,handshakeTimeoutMs:20});
    if(opts.throwOnJob===null&&!opts.ready&&!opts.startError)continue;
    const out=await client.hashBuffers(
      [{name:'a.txt',buffer:new TextEncoder().encode('abc').buffer}]);
    assert.equal(out.engine,'main-thread');
    assert.equal(out.rows[0].sha256,sha256('abc'));
    assert.match(out.label,/^Main thread fallback \u2014 Module worker/);
    const again=await client.hashBuffers(
      [{name:'a.txt',buffer:new TextEncoder().encode('abc').buffer}]);
    assert.equal(again.engine,'main-thread');
    assert.equal(workers.length,1); // no respawn into the same failure
    client.dispose();
  }
  const throwing=createBatchClient({env:{},
    workerFactory:()=>{throw new Error('no module workers');}});
  const out=await throwing.hashBuffers(
    [{name:'a.txt',buffer:new TextEncoder().encode('abc').buffer}]);
  assert.equal(out.engine,'main-thread');
  assert.match(out.fallbackReason,/could not start \(no module workers\)/);
  assert.equal(out.rows[0].sha256,sha256('abc'));
});

test('batch: image job falls back when worker lacks OffscreenCanvas',async()=>{
  const {client,workers}=makeClient(()=>{},
    {caps:{offscreenCanvas:false,createImageBitmap:true,convertToBlob:false},
     env:canvasEnv()});
  const out=await client.processImages(
    [{name:'a.png',blob:new Blob(['png'],{type:'image/png'})}],
    {format:'image/jpeg',quality:0.85,maxWidth:1920});
  assert.equal(out.engine,'main-thread');
  assert.match(out.label,
    /^Main thread fallback \u2014 OffscreenCanvas is not available/);
  assert.equal(out.results[0].ok,true);
  assert.equal(new TextDecoder().decode(out.results[0].data),'encoded');
  // The job was never sent to a worker that cannot do it.
  assert.equal(workers[0].received.filter(r=>r.msg.kind==='job').length,0);
  client.dispose();
});

test('batch: clone failure before start falls back to main thread',async()=>{
  const {client}=makeClient(()=>{},
    {throwOnJob:'DataCloneError: Blob could not be cloned',
     env:canvasEnv()});
  const out=await client.processImages(
    [{name:'a.png',blob:new Blob(['png'],{type:'image/png'})}],
    {format:'image/png'});
  assert.equal(out.engine,'main-thread');
  assert.match(out.fallbackReason,/could not be sent to the worker/);
  assert.equal(out.results[0].ok,true);
  client.dispose();
});

test('batch: worker image success + main-thread retry of failures',async()=>{
  const handler=(msg,worker)=>{
    if(msg.kind!=='job')return;
    const data=new TextEncoder().encode('worker-bytes');
    worker.emit({kind:'progress',id:msg.id,done:1,total:2,unit:'items'});
    worker.emit({kind:'item',id:msg.id,index:0,result:{ok:true,index:0,
      name:'a.png',outputName:'a.jpg',originalSize:100,size:data.length,
      type:'image/jpeg',width:400,height:200,data:data.buffer}});
    worker.emit({kind:'progress',id:msg.id,done:2,total:2,unit:'items'});
    worker.emit({kind:'item',id:msg.id,index:1,result:{ok:false,index:1,
      name:'b.svg',outputName:'b.jpg',originalSize:50,
      error:'Browser could not decode "b.svg" in the worker.',
      code:'decode-failed'}});
    worker.emit({kind:'result',id:msg.id,result:{count:2}});
  };
  const {client}=makeClient(handler,{env:canvasEnv()});
  const engines=[];
  const out=await client.processImages([
    {name:'a.png',blob:new Blob(['png'],{type:'image/png'})},
    {name:'b.svg',blob:new Blob(['<svg/>'],{type:'image/svg+xml'})}],
    {format:'image/jpeg',quality:0.85,maxWidth:1920},
    {onEngine:e=>engines.push(e.label)});
  assert.equal(out.engine,'worker');
  assert.equal(out.mainThreadRetries,1);
  assert.match(out.label,/^Worker \(OffscreenCanvas\); 1 item\(s\) retried/);
  assert.equal(engines.at(-1),out.label);
  assert.equal(new TextDecoder().decode(out.results[0].data),'worker-bytes');
  assert.equal(out.results[1].ok,true); // rescued by main-thread decode
  assert.equal(new TextDecoder().decode(out.results[1].data),'encoded');
  client.dispose();
});

test('batch: main-thread image fallback revokes object URLs',async()=>{
  const revoked=[];
  class FakeImage{
    set src(v){this._src=v;this.naturalWidth=120;this.naturalHeight=60;
      queueMicrotask(()=>this.onload?.());}
  }
  const env={Blob,
    createImageBitmap:async()=>{throw new Error('no bitmap decode');},
    Image:FakeImage,
    URL:{createObjectURL:()=>'blob:test-1',
      revokeObjectURL:u=>revoked.push(u)},
    document:canvasEnv().document};
  const client=createBatchClient({env});
  const out=await client.processImages(
    [{name:'a.svg',blob:new Blob(['<svg/>'],{type:'image/svg+xml'})}],
    {format:'image/png'});
  assert.equal(out.engine,'main-thread');
  assert.equal(out.results[0].ok,true);
  assert.deepEqual([out.results[0].width,out.results[0].height],[120,60]);
  assert.deepEqual(revoked,['blob:test-1']);
});

test('batch: output-size guard cancels the worker job, no partial result',async()=>{
  const handler=(msg,worker)=>{
    if(msg.kind==='job'){
      const data=new Uint8Array(100);
      worker.emit({kind:'item',id:msg.id,index:0,result:{ok:true,index:0,
        name:'a.png',outputName:'a.jpg',originalSize:10,size:100,
        type:'image/jpeg',width:10,height:10,data:data.buffer}});
      // then keeps working until cancelled
    }else if(msg.kind==='cancel')
      worker.emit({kind:'cancelled',id:msg.id});
  };
  const {client,workers}=makeClient(handler,{env:canvasEnv()});
  await assert.rejects(client.processImages(
    [{name:'a.png',blob:new Blob(['png'],{type:'image/png'})},
     {name:'b.png',blob:new Blob(['png'],{type:'image/png'})}],
    {format:'image/jpeg'},
    {maxTotalOutputBytes:50,
     maxTotalMessage:'Batch output exceeds the 200 MB local ZIP guard.'}),
    e=>e.code==='output-too-large'&&/200 MB/.test(e.message));
  assert.ok(workers[0].received.some(r=>r.msg.kind==='cancel'));
  client.dispose();
});

test('batch: cooperative cancel ack reuses worker; grace expiry respawns',async()=>{
  let mode='hang';
  const captions=captionHandler();
  const handler=(msg,worker)=>{
    if(mode==='hang'&&msg.kind==='job')return; // never replies
    if(mode==='hang'&&msg.kind==='cancel'){
      worker.emit({kind:'cancelled',id:msg.id});return;
    }
    if(mode==='ignore-cancel')return;          // never replies at all
    captions(msg,worker);
  };
  const {client,workers}=makeClient(handler,{cancelGraceMs:30});
  const first=new AbortController();
  const job1=client.validateCaptions([{name:'a.srt',text:VALID_SRT}],
    {signal:first.signal});
  await sleep(10);first.abort();
  await assert.rejects(job1,e=>e.code==='cancelled');
  assert.equal(workers[0].terminated,false); // acknowledged, reusable

  mode='ok';
  const out=await client.validateCaptions([{name:'a.srt',text:VALID_SRT}]);
  assert.equal(out.engine,'worker');
  assert.equal(workers.length,1);

  mode='ignore-cancel';
  const second=new AbortController();
  const job2=client.validateCaptions([{name:'a.srt',text:VALID_SRT}],
    {signal:second.signal});
  await sleep(10);second.abort();
  await assert.rejects(job2,e=>e.code==='cancelled');
  assert.equal(workers[0].terminated,true); // grace expired -> terminate

  mode='ok';
  const out2=await client.validateCaptions([{name:'a.srt',text:VALID_SRT}]);
  assert.equal(out2.engine,'worker');
  assert.equal(workers.length,2);           // respawned fresh
  client.dispose();
});

test('batch: inactivity timeout terminates a wedged worker job',async()=>{
  const {client,workers}=makeClient(()=>{}); // ready, then silence
  await assert.rejects(client.validateCaptions(
    [{name:'a.srt',text:VALID_SRT}],{timeoutMs:25}),
    e=>e.code==='timeout');
  assert.equal(workers[0].terminated,true);
  client.dispose();
});

test('batch: empty batches and pre-aborted signals spawn nothing',async()=>{
  const {client,workers}=makeClient(hashHandler());
  assert.deepEqual((await client.hashFiles([])).rows,[]);
  assert.equal((await client.validateCaptions([])).engine,'none');
  assert.equal((await client.processImages([],{})).engine,'none');
  const controller=new AbortController();controller.abort();
  await assert.rejects(client.hashBuffers(
    [{name:'a',buffer:new ArrayBuffer(1)}],{signal:controller.signal}),
    e=>e.code==='cancelled');
  assert.equal(workers.length,0);
  client.dispose();
});

test('batch: worker file is a real module worker, syntax-valid, DOM-free',()=>{
  const worker=src('../js/worker.js');
  execFileSync(process.execPath,
    ['--check',new URL('../js/worker.js',import.meta.url).pathname]);
  execFileSync(process.execPath,
    ['--check',new URL('../js/lib/batch.js',import.meta.url).pathname]);
  assert.match(worker,/from '\.\/lib\/captions\.js'/);
  assert.match(worker,/from '\.\/lib\/hash\.js'/);
  assert.match(worker,/from '\.\/lib\/batch\.js'/);
  assert.match(worker,/OffscreenCanvas/);
  assert.match(worker,/createImageBitmap/);
  assert.match(worker,/convertToBlob/);
  assert.match(worker,/kind:'ready'/);
  assert.doesNotMatch(worker,/\bdocument\.|\bwindow\./);
  const batch=src('../js/lib/batch.js');
  assert.match(batch,/new URL\('\.\.\/worker\.js',base\)/);
  assert.match(batch,/type:'module'/);
  for(const code of [worker,batch])
    assert.doesNotMatch(code,/TODO|FIXME|fake progress|setInterval/);
});

test('batch: real worker module protocol under a stubbed self',async()=>{
  // Node has no module Web Worker, but js/worker.js only needs
  // self.addEventListener/postMessage, so its actual message handling
  // (hash session, caption validation, honest unsupported-images error)
  // can run in-process. OffscreenCanvas is absent in Node, which is
  // exactly the unsupported case the handshake must report.
  const sent=[];let listener=null;
  globalThis.self={
    addEventListener:(kind,fn)=>{if(kind==='message')listener=fn;},
    postMessage:(msg,transfer)=>sent.push({msg,transfer}),
  };
  try{
    await import('../js/worker.js?batch-protocol-test=1');
    assert.equal(typeof listener,'function');
    assert.equal(sent[0].msg.kind,'ready');
    assert.equal(sent[0].msg.capabilities.offscreenCanvas,false);

    await listener({data:{kind:'job',id:'h1',type:'hash',
      payload:{items:[{name:'a.txt',size:3,type:'text/plain'}]}}});
    await listener({data:{kind:'hash-chunk',id:'h1',itemIndex:0,
      buffer:new TextEncoder().encode('abc').buffer}});
    await listener({data:{kind:'hash-end',id:'h1'}});
    const hashMsgs=sent.filter(s=>s.msg.id==='h1').map(s=>s.msg);
    assert.deepEqual(hashMsgs.map(m=>m.kind),['progress','item','result']);
    assert.equal(hashMsgs[0].done,3);
    assert.equal(hashMsgs[1].result.sha256,sha256('abc'));
    assert.equal(hashMsgs[2].result.rows[0].sha256,sha256('abc'));

    await listener({data:{kind:'job',id:'c1',type:'captions',
      payload:{items:[{name:'a.srt',text:VALID_SRT},
        {name:'b.vtt',text:INVALID_VTT,format:'vtt'}]}}});
    const captionResult=sent.find(s=>s.msg.id==='c1'&&s.msg.kind==='result');
    assert.deepEqual(captionResult.msg.result.results.map(r=>r.valid),
      [true,false]);

    await listener({data:{kind:'job',id:'i1',type:'images',
      payload:{items:[{name:'a.png',buffer:new ArrayBuffer(1)}],
        options:{format:'image/png'}}}});
    const imageError=sent.find(s=>s.msg.id==='i1'&&s.msg.kind==='error');
    assert.equal(imageError.msg.error.code,'unsupported');

    await listener({data:{kind:'job',id:'x1',type:'nope',payload:{}}});
    assert.equal(sent.find(s=>s.msg.id==='x1').msg.error.code,
      'invalid-message');
    await listener({data:{kind:'cancel',id:'never-ran'}});
    assert.equal(sent.find(s=>s.msg.id==='never-ran').msg.kind,'cancelled');
  }finally{
    delete globalThis.self;
  }
});

test('batch: CSP allows the same-origin module worker',()=>{
  const html=src('../index.html');
  const csp=html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(csp,/worker-src 'self'/);
});

test('batch: I05 and E03 integration points are wired honestly',()=>{
  // Round 49: handler bodies in lazy per-group modules; read them too.
  const image=src('../js/tools/image.js')
    +['encode','geometry','inspect','compose']
      .map(g=>src(`../js/tools/image-${g}.js`)).join('')
    +src('../js/lib/i18n-image.js'); // Round 21 catalogue
  assert.match(image,/processImagesInBatch/);
  assert.match(image,/Worker \(OffscreenCanvas\) if available, otherwise main-thread fallback/);
  assert.match(image,/'Engine: \{label\}'/); // Round 21: catalogue string + t() interpolation
  assert.match(image,/controller\?\.abort\(\)/); // Cancel button
  assert.match(image,/maxTotalOutputBytes:MAX_BATCH_BYTES/);
  assert.match(image,/Batch cancelled\. Nothing was saved\./);

  const delivery=src('../js/tools/delivery.js')+src('../js/lib/i18n-delivery.js'); // Round 19 catalogue
  assert.match(delivery,/hashFilesInBatch/);
  assert.match(delivery,/'Hashing engine: \{label\}'/); // Round 19: catalogue string + t() interpolation
  assert.match(delivery,/Cancel hashing/);
  assert.match(delivery,/Duplicate check cancelled\. No results were produced\./);
  // E04 keeps main-thread hashing (Round 39: via hashWithCancel,
  // AbortSignal + progress, still no batch worker).
  assert.match(delivery,/E04:.*hashWithCancel\(files,out,st\)/s);
});
