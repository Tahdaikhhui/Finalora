// Round 43 worker A: audit fixes flagged in Round 42 — Passport
// audio-decode timeout (new catalogued key), OPFS restore size cap,
// main-thread fallback inactivity timeout, Passport persist
// read-back strengthening. Browser behaviour (real decode hang,
// real OPFS, real IndexedDB) is NOT verified here — logic, fakes
// and wiring only. Catalogue pin updates for the one new key live
// in tests/round25-i18n.test.mjs (passport 516->517, total
// 3466->3467, placeholder keys 814->815), documented there.
import {test} from 'node:test';
import assert from 'node:assert/strict';

const lsData=new Map();
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>lsData.set(k,String(v)),
  removeItem:k=>lsData.delete(k)};
globalThis.document={querySelectorAll:()=>[]};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {inspectAsset,persistProject,projectReadBackMatches}
  =await import('../js/passport.js');
const {projects}=await import('../js/store.js');
const {readSnapshot,OPFS_MAX_SNAPSHOT_BYTES}
  =await import('../js/lib/opfs-backup.js');
const {createBatchClient,BatchTimeoutError}
  =await import('../js/lib/batch.js');
const {PASSPORT_MESSAGES_EN}=await import('../js/lib/i18n-passport.js');

// --- 1. Passport audio-decode timeout ---
const audioFile=(over={})=>({name:'song.mp3',type:'audio/mpeg',size:3,
  arrayBuffer:async()=>new TextEncoder().encode('abc').buffer,
  slice:()=>({arrayBuffer:async()=>new ArrayBuffer(0)}),...over});
function fakeAudioContext(decode){
  const state={closed:false,decodeCalls:0};
  globalThis.window={AudioContext:class{
    decodeAudioData(buf){state.decodeCalls++;return decode(buf);}
    async close(){state.closed=true;}
  }};
  return state;
}
test('round43: hanging audio decode is time-bounded, not measured',async()=>{
  const state=fakeAudioContext(()=>new Promise(()=>{}));
  try{
    const asset=await Promise.race([
      inspectAsset(audioFile(),{decodeTimeoutMs:40}),
      sleep(1500).then(()=>{throw new Error('hung');})]);
    assert.match(asset.facts.inspectionError,/song\.mp3/);
    assert.match(asset.facts.inspectionError,/timed out/);
    assert.match(asset.facts.inspectionError,/not measured/);
    assert.equal(asset.facts.durationSec,undefined,
      'no duration invented for a timed-out decode');
    assert.ok(asset.sha256,'hash still recorded');
    assert.equal(state.closed,true,'context closed after timeout');
  }finally{delete globalThis.window;}
});
test('round43: hanging audio read before decode is bounded too',async()=>{
  const state=fakeAudioContext(async()=>{throw new Error('unreachable');});
  let reads=0;
  const file=audioFile({arrayBuffer:()=>{
    reads++; // first read is the hash; the decode read wedges
    return reads===1
      ?Promise.resolve(new TextEncoder().encode('abc').buffer)
      :new Promise(()=>{});}});
  try{
    const asset=await Promise.race([
      inspectAsset(file,{decodeTimeoutMs:40}),
      sleep(1500).then(()=>{throw new Error('hung');})]);
    assert.match(asset.facts.inspectionError,/timed out/);
    assert.equal(state.decodeCalls,0);
    assert.equal(state.closed,true);
  }finally{delete globalThis.window;}
});
test('round43: successful audio decode still measures facts',async()=>{
  const state=fakeAudioContext(async()=>({
    numberOfChannels:1,sampleRate:8000,duration:0.1,
    getChannelData:()=>new Float32Array(800)}));
  try{
    const asset=await inspectAsset(audioFile(),{decodeTimeoutMs:5000});
    assert.equal(asset.facts.inspectionError,undefined);
    assert.equal(asset.facts.durationSec,0.1);
    assert.equal(asset.facts.sampleRate,8000);
    assert.equal(state.closed,true);
  }finally{delete globalThis.window;}
});
test('round43: audio timeout copy is catalogued with placeholders',()=>{
  const s=PASSPORT_MESSAGES_EN['passport.inspect.audioDecodeTimeout'];
  assert.ok(s,'new key exists');
  assert.match(s,/\{name\}/);assert.match(s,/\{seconds\}/);
  assert.match(s,/Nothing uploaded/);
});

// --- 2. OPFS restore size cap ---
function fakeOpfs(files){
  const dir={async getFileHandle(name){
    if(!files.has(name))throw new Error('not found');
    const entry=files.get(name);
    return {kind:'file',name,
      async getFile(){return {size:entry.size,
        text:async()=>{entry.textCalls++;return entry.text;}};}};
  }};
  return {getDirectoryHandle:async()=>dir};
}
const SNAP='finalora-backup-2026-12-18T00-00-00-000Z.json';
test('round43: oversized snapshot refused before text is read',async()=>{
  const entry={size:OPFS_MAX_SNAPSHOT_BYTES+1,text:'{}',textCalls:0};
  const root=fakeOpfs(new Map([[SNAP,entry]]));
  await assert.rejects(()=>readSnapshot(SNAP,root),
    /over the 10 MB snapshot cap; it was not restored/);
  assert.equal(entry.textCalls,0,'text never read for oversized file');
});
test('round43: lying declared size caught by byte check pre-parse',async()=>{
  const entry={size:10,text:'x'.repeat(OPFS_MAX_SNAPSHOT_BYTES+1),
    textCalls:0};
  const root=fakeOpfs(new Map([[SNAP,entry]]));
  await assert.rejects(()=>readSnapshot(SNAP,root),
    /over the 10 MB snapshot cap; it was not restored/,
    'cap error, not a JSON parse error');
});
test('round43: snapshot exactly at cap and normal snapshot restore',async()=>{
  const base=JSON.stringify({backupVersion:3,projects:[{id:'p1'}],
    pad:''});
  const text=JSON.stringify({backupVersion:3,projects:[{id:'p1'}],
    pad:'x'.repeat(OPFS_MAX_SNAPSHOT_BYTES-base.length)});
  assert.equal(new TextEncoder().encode(text).length,
    OPFS_MAX_SNAPSHOT_BYTES);
  const root=fakeOpfs(new Map([[SNAP,
    {size:OPFS_MAX_SNAPSHOT_BYTES,text,textCalls:0}]]));
  assert.equal((await readSnapshot(SNAP,root)).projects.length,1);
  const small=fakeOpfs(new Map([[SNAP,{size:undefined,textCalls:0,
    text:JSON.stringify({backupVersion:3,projects:[]})}]]));
  assert.deepEqual((await readSnapshot(SNAP,small)).projects,[]);
});

// --- 3. Main-thread fallback inactivity timeout ---
const hashFile=(size,readSlice)=>({name:'big.bin',size,
  type:'application/octet-stream',
  slice:(s,e)=>({arrayBuffer:()=>readSlice(s,e)})});
test('round43: wedged fallback hash fails honestly, not hangs',async()=>{
  const client=createBatchClient({env:{}});
  const progress=[];
  const p=client.hashFiles(
    [hashFile(100,()=>new Promise(()=>{}))],
    {timeoutMs:50,onProgress:x=>progress.push(x)});
  await assert.rejects(Promise.race([p,
    sleep(1500).then(()=>{throw new Error('hung');})]),
    e=>e instanceof BatchTimeoutError&&e.code==='timeout'
      &&/no progress/.test(e.message)&&/main thread/.test(e.message));
  assert.deepEqual(progress,[]);
});
test('round43: progress resets watchdog — long streaming job survives',
  async()=>{
    // 8 chunks x 25ms = ~200ms total, well over the 70ms inactivity
    // budget; per-chunk progress/polls keep resetting it, exactly
    // the GB-streaming case that must not be killed for duration.
    const client=createBatchClient({env:{},chunkBytes:1024});
    const progress=[];
    const out=await client.hashFiles(
      [hashFile(8192,async(s,e)=>{await sleep(25);
        return new ArrayBuffer(e-s);})],
      {timeoutMs:70,onProgress:x=>progress.push(x)});
    assert.equal(out.engine,'main-thread');
    assert.ok(out.rows[0].sha256);
    assert.equal(progress.length,8);
  });
test('round43: late fallback progress after timeout is suppressed',
  async()=>{
    const client=createBatchClient({env:{}});
    const progress=[];
    const p=client.hashFiles(
      [hashFile(3,async()=>{await sleep(150);
        return new ArrayBuffer(3);})],
      {timeoutMs:50,onProgress:x=>progress.push(x)});
    await assert.rejects(p,e=>e.code==='timeout');
    await sleep(250); // underlying read finishes in background
    assert.deepEqual(progress,[],
      'discarded work must not report progress after failure');
  });
test('round43: wedged fallback ZIP and image encode time out',async()=>{
  const zipClient=createBatchClient({env:{}});
  const wedgedBlob=new Blob(['x'.repeat(100)]);
  wedgedBlob.slice=()=>({arrayBuffer:()=>new Promise(()=>{})});
  await assert.rejects(zipClient.packageZip(
    [{name:'a.bin',blob:wedgedBlob}],
    {timeoutMs:50}),e=>e.code==='timeout');
  const env={Blob,
    createImageBitmap:async()=>({width:10,height:10,close(){}}),
    document:{createElement:()=>({width:0,height:0,
      getContext:()=>({drawImage(){},fillRect(){}}),toBlob:()=>{}})}};
  const imgClient=createBatchClient({env});
  await assert.rejects(imgClient.processImages(
    [{name:'a.png',blob:new Blob(['x'])}],{},{timeoutMs:50}),
    e=>e.code==='timeout');
});
test('round43: fallback captions/audio succeed under watchdog',async()=>{
  const client=createBatchClient({env:{}});
  const caps=await client.validateCaptions(
    [{name:'a.srt',text:'1\n00:00:01,000 --> 00:00:02,000\nHi\n'}],
    {timeoutMs:5000});
  assert.equal(caps.engine,'main-thread');
  assert.equal(caps.results[0].cueCount,1);
  const audio=await client.analyzeAudio(
    [new Float32Array(800)],8000,{},{timeoutMs:5000});
  assert.equal(audio.engine,'main-thread');
  assert.ok(audio.analysis);
});
test('round43: timeout 0 disables, NaN does not instant-fail',async()=>{
  const client=createBatchClient({env:{}});
  const slow=()=>hashFile(3,async()=>{await sleep(90);
    return new ArrayBuffer(3);});
  assert.ok((await client.hashFiles([slow()],{timeoutMs:0}))
    .rows[0].sha256);
  assert.ok((await client.hashFiles([slow()],{timeoutMs:NaN}))
    .rows[0].sha256,'NaN falls back to default, guard stays armed');
});
test('round43: wedged main-thread image retry times out',async()=>{
  const env={Blob,
    createImageBitmap:async()=>({width:10,height:10,close(){}}),
    document:{createElement:()=>({width:0,height:0,
      getContext:()=>({drawImage(){},fillRect(){}}),toBlob:()=>{}})}};
  const client=createBatchClient({env,workerFactory:()=>{
    const listeners=[];
    queueMicrotask(()=>listeners.forEach(fn=>fn({data:{kind:'ready',
      capabilities:{offscreenCanvas:true,createImageBitmap:true,
        convertToBlob:true}}})));
    return {addEventListener:(k,fn)=>{if(k==='message')listeners.push(fn);},
      terminate(){},
      postMessage(msg){
        const emit=data=>listeners.forEach(fn=>fn({data}));
        if(msg.kind==='job'){
          emit({kind:'item',id:msg.id,index:0,result:{ok:false,index:0,
            name:'a.png',outputName:'a.png',originalSize:1,
            error:'worker decode failed',code:'decode-failed'}});
          emit({kind:'result',id:msg.id,result:{count:1}});
        }else if(msg.kind==='cancel')
          emit({kind:'cancelled',id:msg.id});
      }};
  }});
  await assert.rejects(Promise.race([
    client.processImages([{name:'a.png',blob:new Blob(['x'])}],{},
      {timeoutMs:60}),
    sleep(1500).then(()=>{throw new Error('hung');})]),
    e=>e.code==='timeout');
});

// --- 4. Passport persist read-back strengthening ---
const richProject=()=>({id:'p-r43',name:'Launch',presetId:'youtube',
  presetVersion:'1.0',createdAt:1000,updatedAt:2000,importedAt:null,
  metadataDecision:'removed',thumbnailAssetId:'a1',
  assets:[
    {id:'a1',name:'thumb.png',displayName:null,size:10,type:'image/png',
      kind:'image',addedAt:null,sha256:'a'.repeat(64),
      recordSource:'device-inspection',facts:{width:1280,height:720}},
    {id:'a2',name:'film.mp4',displayName:'Final',size:20,
      type:'video/mp4',kind:'video',addedAt:null,sha256:'b'.repeat(64),
      recordSource:'device-inspection',facts:{durationSec:60}}],
  checks:{filenames:{state:'Passed',detail:'ok',checkedAt:null,
    guidanceVersion:'1.0',presetId:'youtube'}},
  exports:{manifestAt:'2026-12-18T00:00:00.000Z'},
  sources:[{asset:'film.mp4',origin:'own',licence:'own',
    attribution:'',recordedAt:null}],
  checklist:[{label:'Final version confirmed',done:true}],
  history:[{at:'2026-12-18T00:00:00.000Z',event:'Created'}]});
const clone=v=>JSON.parse(JSON.stringify(v));
test('round43: read-back matches only identical content',()=>{
  const p=richProject();
  assert.equal(projectReadBackMatches(p,clone(p)),true);
  const newer=clone(p);newer.updatedAt=p.updatedAt+5000;
  assert.equal(projectReadBackMatches(p,newer),true,
    'same content, newer stamp still verifies');
  const older=clone(p);older.updatedAt=p.updatedAt-1;
  assert.equal(projectReadBackMatches(p,older),false);
  assert.equal(projectReadBackMatches(p,null),false);
  assert.equal(projectReadBackMatches(p,[]),false);
  // Key order is not content; undefined vs absent is JSON storage.
  const reordered=Object.fromEntries(Object.entries(clone(p)).reverse());
  assert.equal(projectReadBackMatches(p,reordered),true);
  const withUndef={...clone(p),extra:undefined};
  assert.equal(projectReadBackMatches(withUndef,clone(p)),true);
});
test('round43: every content field mismatch is unverified',()=>{
  const p=richProject();
  const mutations={
    name:b=>{b.name='Other';},
    preset:b=>{b.presetId='podcast';},
    thumbnail:b=>{b.thumbnailAssetId=null;},
    metadata:b=>{b.metadataDecision='retained';},
    assetOrder:b=>{b.assets.reverse();},
    assetFacts:b=>{b.assets[0].facts.width=640;},
    assetHash:b=>{b.assets[1].sha256='c'.repeat(64);},
    checklist:b=>{b.checklist[0].done=false;},
    sources:b=>{b.sources[0].licence='unknown';},
    checks:b=>{b.checks.filenames.state='Warning';},
    exports:b=>{b.exports={};},
    history:b=>{b.history[0].event='Edited';},
    extraField:b=>{b.surprise=true;},
    missingField:b=>{delete b.checklist;},
  };
  for(const [label,mutate]of Object.entries(mutations)){
    const back=clone(p);mutate(back);
    assert.equal(projectReadBackMatches(p,back),false,label);
  }
});
test('round43: persist verifies real save, warns on mismatch',async()=>{
  lsData.clear();
  const messages=[];
  const st={warn:m=>messages.push(['warn',m]),
    error:m=>messages.push(['error',m]),ok:m=>messages.push(['ok',m])};
  assert.equal(await persistProject(richProject(),st),true,
    'localStorage-fallback save reads back identical');
  assert.deepEqual(messages,[]);
  // Simulate a partial/stale write: read-back differs in checklist.
  const realGet=projects.get;
  projects.get=async id=>{const back=await realGet.call(projects,id);
    return back?{...back,checklist:[{label:'Final version confirmed',
      done:false}]}:back;};
  try{
    assert.equal(await persistProject(richProject(),st),false,
      'mismatch is not reported as saved');
    assert.ok(messages.some(([k,m])=>k==='warn'
      &&/could not be verified/.test(m)),'warning surfaced');
  }finally{projects.get=realGet;}
  projects.get=async()=>null;
  try{
    assert.equal(await persistProject(richProject(),st),false,
      'missing read-back is unverified');
  }finally{projects.get=realGet;}
});
