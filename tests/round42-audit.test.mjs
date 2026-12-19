// Round 42 worker A: hostile audit pass 4 (data loss / false success /
// leaks / races / corrupt-storage overwrite / gigabyte-path hazards).
// Browser behaviour (real decode hang, real second tab, real SW) is
// NOT verified here — logic, fakes and wiring only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const lsData=new Map();let throwGet=false;
globalThis.localStorage={
  getItem:k=>{if(throwGet)throw new Error('blocked');
    return lsData.has(k)?lsData.get(k):null;},
  setItem:(k,v)=>lsData.set(k,String(v)),
  removeItem:k=>lsData.delete(k)};
globalThis.document={querySelectorAll:()=>[]};
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const {prefs}=await import('../js/store.js');
const {sha256Hex,sha256HexBytes}=await import('../js/lib/hash.js');
const {writeSnapshot}=await import('../js/lib/opfs-backup.js');
const {createOrganizeUI,ORGANIZE_KEY,assign,emptyState,
  serializeOrganize,loadOrganize}=await import('../js/lib/project-organize.js');
const {createBatchClient,mainThreadImagePlatform,normalizeJobTimeoutMs}
  =await import('../js/lib/batch.js');
const {inspectAsset}=await import('../js/passport.js');

// --- store: a throwing read is not a clear ---
test('round42: favorites survive a throwing localStorage read',()=>{
  lsData.clear();
  assert.equal(prefs.toggleFavorite('V01'),true);
  throwGet=true;
  try{assert.deepEqual(prefs.favorites,['V01'],
    'blocked storage must not wipe the session cache');}
  finally{throwGet=false;}
  assert.deepEqual(prefs.favorites,['V01']);
  prefs.toggleFavorite('V01');
});

// --- hash: invalid input + stream cancel ---
test('round42: sha256HexBytes refuses non-byte input',()=>{
  assert.throws(()=>sha256HexBytes('abc'),TypeError);
  assert.throws(()=>sha256HexBytes(123),TypeError);
  assert.throws(()=>sha256HexBytes(null),TypeError);
  assert.equal(sha256HexBytes(new TextEncoder().encode('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
test('round42: abort interrupts a pending stream read',async()=>{
  const ac=new AbortController();
  const blob={size:100,slice:()=>({arrayBuffer:async()=>new ArrayBuffer(0)}),
    stream:()=>{let settle;return{getReader:()=>({
      read:()=>new Promise(r=>{settle=r;}),
      // Spec: cancelling a reader settles a pending read as done.
      cancel:async()=>settle?.({done:true}),releaseLock(){}})};}};
  const p=sha256Hex(blob,{signal:ac.signal});
  setTimeout(()=>ac.abort(),20);
  await assert.rejects(
    Promise.race([p,sleep(1000).then(()=>{throw new Error('hung');})]),
    e=>e.code==='cancelled');
});

// --- OPFS: concurrent writes never overwrite each other ---
function fakeOpfs(){
  const files=new Map();
  const dir={kind:'directory',
    async getFileHandle(name,opts){await sleep(5);
      if(!files.has(name)){if(!opts?.create)throw new Error('not found');
        files.set(name,'');}
      return {async createWritable(){let buf='';return{
          async write(t){buf+=t;await sleep(5);},
          async close(){files.set(name,buf);},async abort(){}};},
        async getFile(){return{text:async()=>files.get(name),
          size:files.get(name).length};}};},
    async removeEntry(n){files.delete(n);},
    async *values(){for(const n of files.keys())yield{kind:'file',name:n};}};
  return {files,root:{getDirectoryHandle:async()=>dir}};
}
test('round42: concurrent same-millisecond snapshots both survive',async()=>{
  const {files,root}=fakeOpfs();
  const when=new Date(Date.UTC(2026,0,1));
  const [a,b]=await Promise.all([
    writeSnapshot({backupVersion:3,projects:[{id:'a'}]},root,when),
    writeSnapshot({backupVersion:3,projects:[{id:'b'}]},root,when)]);
  assert.notEqual(a.name,b.name);
  assert.equal(files.size,2);
  assert.deepEqual([...files.values()]
    .map(v=>JSON.parse(v).projects[0].id).sort(),['a','b']);
});

// --- project-organize UI (fake DOM; helpers are injected by design) ---
function fakeEl(tag,attrs={},...kids){
  const n={tag,attrs,kids,children:[],value:attrs.value??'',
    textContent:attrs.text??'',dataset:attrs.dataset||{},disabled:false,
    setAttribute(k,v){this.attrs[k]=v;},addEventListener(){},
    replaceChildren(...c){this.children=c;},focus(){}};
  if(attrs.onclick)n.onclick=attrs.onclick;
  return n;
}
const field=(label,control)=>fakeEl('div',{},control);
const selectInput=(opts,val)=>fakeEl('select',{value:val});
const walk=n=>!n||typeof n!=='object'?[]
  :[n,...(n.kids||[]).flatMap(walk),...(n.children||[]).flatMap(walk)];
function organizeSave(ui,project,folder){
  const nodes=walk(ui.card(project));
  nodes.filter(n=>n.tag==='input')[0].value=folder;
  nodes.find(n=>n.onclick
    &&n.attrs['aria-label']?.startsWith('Save folder')).onclick();
  return walk(ui.node).map(n=>n.textContent).join(' ');
}
test('round42: organise save never overwrites corrupt/future data',()=>{
  const raw='{"version":99,"entries":{"p1":{"folder":"Future","tags":[]}}}';
  lsData.clear();lsData.set(ORGANIZE_KEY,raw);
  const ui=createOrganizeUI(fakeEl,field,selectInput,
    ()=>[{id:'p1',name:'P1'}],()=>{});
  const status=organizeSave(ui,{id:'p1',name:'P1'},'NewFolder');
  assert.equal(lsData.get(ORGANIZE_KEY),raw,'stored data left untouched');
  assert.match(status,/left untouched for recovery/);
});
test('round42: organise cap refusal is not reported as saved/cleared',()=>{
  lsData.clear();
  let st=emptyState();
  for(let i=0;i<500;i++)st=assign(st,'p'+i,{folder:'F'+i});
  lsData.set(ORGANIZE_KEY,serializeOrganize(st));
  const ui=createOrganizeUI(fakeEl,field,selectInput,
    ()=>[{id:'newp',name:'New'}],()=>{});
  const status=organizeSave(ui,{id:'newp',name:'New'},'MyFolder');
  assert.match(status,/was not saved: the 500-entry/);
  assert.ok(!lsData.get(ORGANIZE_KEY).includes('newp'));
});
test('round42: organise save merges fresh cross-tab entries',()=>{
  lsData.clear();
  lsData.set(ORGANIZE_KEY,serializeOrganize(
    assign(emptyState(),'p1',{folder:'Old'})));
  const ui=createOrganizeUI(fakeEl,field,selectInput,
    ()=>[{id:'p1',name:'P1'}],()=>{});
  // Another tab adds p2 after this screen loaded.
  const fresh=loadOrganize().state;
  lsData.set(ORGANIZE_KEY,serializeOrganize(
    assign(fresh,'p2',{folder:'Theirs'})));
  organizeSave(ui,{id:'p1',name:'P1'},'Mine');
  const stored=loadOrganize().state;
  assert.equal(stored.entries.p1.folder,'Mine');
  assert.equal(stored.entries.p2.folder,'Theirs',
    'stale snapshot must not erase the other tab');
});

// --- batch: decode timeout, timeout normalisation, guard bytes ---
test('round42: main-thread img decode times out and revokes URL',async()=>{
  const revoked=[];
  const env={Blob,Image:class{set src(v){}},
    URL:{createObjectURL:()=>'blob:x',revokeObjectURL:u=>revoked.push(u)}};
  const plat=mainThreadImagePlatform(env,{decodeTimeoutMs:30});
  await assert.rejects(
    plat.decode({name:'x.png',blob:new Blob(['x'])}),/timed out/);
  assert.deepEqual(revoked,['blob:x']);
});
test('round42: late bitmap after decode timeout is closed',async()=>{
  let closed=false;
  const env={Blob,
    createImageBitmap:()=>sleep(80).then(()=>({width:10,height:10,
      close(){closed=true;}})),
    Image:class{set src(v){this.onerror?.();}},
    URL:{createObjectURL:()=>'blob:y',revokeObjectURL(){}}};
  const plat=mainThreadImagePlatform(env,{decodeTimeoutMs:30});
  await assert.rejects(
    plat.decode({name:'x.png',blob:new Blob(['x'])}),/could not decode/);
  await sleep(120);
  assert.equal(closed,true,'late bitmap must not leak');
});
test('round42: job timeout normalisation keeps the guard armed',()=>{
  assert.equal(normalizeJobTimeoutMs(undefined),600000);
  assert.equal(normalizeJobTimeoutMs(NaN),600000);
  assert.equal(normalizeJobTimeoutMs(-5),600000);
  assert.equal(normalizeJobTimeoutMs(0),0); // explicit disable
  assert.equal(normalizeJobTimeoutMs(Infinity),2147483647);
  assert.equal(normalizeJobTimeoutMs(5000),5000);
});
test('round42: output guard counts actual bytes, not claimed size',async()=>{
  const client=createBatchClient({env:{},workerFactory:()=>{
    const listeners=[];
    queueMicrotask(()=>listeners.forEach(fn=>fn({data:{kind:'ready',
      capabilities:{offscreenCanvas:true,createImageBitmap:true,
        convertToBlob:true}}})));
    return {addEventListener:(k,fn)=>{if(k==='message')listeners.push(fn);},
      terminate(){},
      postMessage(msg){
        const emit=data=>listeners.forEach(fn=>fn({data}));
        if(msg.kind==='job'){
          emit({kind:'item',id:msg.id,index:0,result:{ok:true,index:0,
            name:'a.jpg',outputName:'a.jpg',originalSize:10,size:1,
            type:'image/jpeg',width:1,height:1,
            data:new ArrayBuffer(100)}});
          emit({kind:'result',id:msg.id,result:{count:1}});
        }else if(msg.kind==='cancel')
          emit({kind:'cancelled',id:msg.id});
      }};
  }});
  // ready handshake
  const p=client.processImages(
    [{name:'a.jpg',blob:new Blob(['x'])}],{},
    {maxTotalOutputBytes:50});
  await assert.rejects(p,e=>e.code==='output-too-large');
});

// --- passport inspectAsset: cancel during decode, decode timeout ---
const fakeImageFile=()=>({name:'x.png',type:'image/png',size:3,
  arrayBuffer:async()=>new TextEncoder().encode('abc').buffer,
  slice:()=>({arrayBuffer:async()=>new ArrayBuffer(0)})});
test('round42: cancel during image decode drops the asset',async()=>{
  let resolveBmp;
  globalThis.createImageBitmap=()=>new Promise(r=>{resolveBmp=r;});
  try{
    const ac=new AbortController();
    const p=inspectAsset(fakeImageFile(),{signal:ac.signal});
    // Round 45: inspection is lazy-loaded, so decode may start
    // after a fixed sleep; wait until it has actually started so
    // this still tests cancel-during-decode (assertion unchanged).
    for(let i=0;i<200&&!resolveBmp;i++)await sleep(10);
    assert.equal(typeof resolveBmp,'function','decode started');
    ac.abort();
    resolveBmp({width:10,height:10,close(){}});
    await assert.rejects(p,e=>e.code==='cancelled');
  }finally{delete globalThis.createImageBitmap;}
});
test('round42: hanging image decode is time-bounded, late bitmap closed',
  async()=>{
    let closed=false;
    globalThis.createImageBitmap=()=>sleep(90).then(()=>({width:10,
      height:10,close(){closed=true;}}));
    try{
      const asset=await Promise.race([
        inspectAsset(fakeImageFile(),{decodeTimeoutMs:30}),
        sleep(1500).then(()=>{throw new Error('hung');})]);
      assert.ok(asset.facts.inspectionError,'timeout recorded honestly');
      await sleep(130);
      assert.equal(closed,true);
    }finally{delete globalThis.createImageBitmap;}
  });

// --- wiring: guards that need a real browser to exercise ---
test('round42: SW revalidated runtime copy is not shadowed by shell',()=>{
  const s=src('sw.js');
  assert.ok(s.indexOf('await cache.match(request)')
    <s.indexOf('await shell.match(request)'),
    'runtime (fresh) checked before precached shell (stale)');
  assert.match(s,/new Request\(path,\{cache:'reload'\}\)/,
    'precache bypasses HTTP cache');
});
test('round42: app/pages/ui failure and race guards are wired',()=>{
  // Round 56 pin update: motion toggle in command-center.js,
  // settings hash guard in pages-secondary.js.
  const app=src('js/app.js')+src('js/command-center.js'),
    pages=src('js/pages.js')+src('js/pages-secondary.js'),ui=src('js/ui.js');
  assert.match(app,/motion\.announceOff'\)\s*\+\(prefs\.storageOk\?'':t\('common\.saveWarningSuffix'\)\)/,
    'motion toggle warns when the save failed');
  assert.match(app,/while\(scrollMemory\.size>50\)/);
  assert.match(pages,/if\(e\.currentTarget\.disabled\)return; \/\/ double-click guard/);
  assert.match(pages,/workspace\\\/\?\$.*test\(location\.hash\)/s);
  assert.match(pages,/settings\\\/\?\$.*test\(location\.hash\)/s);
  assert.match(ui,/Promise\.resolve\(onFiles\(files\)\)\.catch/,
    'file handler rejections are announced, not unhandled');
});
test('round42: passport double-submit and no-op guards are wired',()=>{
  const s=src('js/passport.js');
  assert.match(s,/if\(assetBusy\)\{st\.warn\(t\('passport\.assets\.inspecting'\)\);return;\}/);
  assert.match(s,/finally\{assetBusy=false;\}/);
  assert.match(s,/if\(exportBusy\)return;/);
  assert.match(s,/if\(importBusy\)return;/);
  assert.match(s,/if\(busy\)return;busy=true; \/\/ double-click: one restore/); // Round 46 busy-flag
  const e09=s.slice(s.indexOf("passport.sources.importButton")-1600);
  assert.ok(e09.indexOf('if(!added){st.warn')
    <e09.indexOf('sourcesImported'),
    'no-op E09 import returns before invalidating checks');
});
