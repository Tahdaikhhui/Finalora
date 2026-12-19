import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Round 37 hostile audit pass 3: silent failures, false success,
// leaks, races, swallowed errors, storage corruption. DOM-stub style
// like round7; app/pages/passport/sw guarded by labelled source checks.
class FakeEl{
  constructor(tag){this.tagName=tag.toUpperCase();this.nodeType=1;
    this.attrs={};this.dataset={};this.children=[];this.className='';
    this.textContent='';this.listeners={};this.style={};this.isConnected=false;
    this._classes=new Set();
    this.classList={add:c=>this._classes.add(c),
      remove:c=>this._classes.delete(c),contains:c=>this._classes.has(c),
      toggle:(c,on)=>on?this._classes.add(c):this._classes.delete(c)};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return k in this.attrs?this.attrs[k]:null;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
  removeEventListener(k,f){this.listeners[k]=(this.listeners[k]||[])
    .filter(x=>x!==f);}
  append(...c){this.children.push(...c);}
  replaceChildren(...c){this.children=[...c];}
  contains(n){return this.children.includes(n);}
  querySelectorAll(){return[];}
  focus(){this.focused=true;}
  remove(){this.removed=true;}
  click(){if(globalThis.__clickThrows)throw new Error('click blocked');
    for(const f of this.listeners.click||[])f({target:this,preventDefault(){}});}
}
const lsData=new Map();
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>lsData.set(k,String(v)),
  removeItem:k=>lsData.delete(k)};
globalThis.window={addEventListener(){},removeEventListener(){}};
globalThis.document={createElement:t=>new FakeEl(t),
  createTextNode:t=>({nodeType:3,textContent:String(t)}),
  getElementById:()=>null,body:new FakeEl('body'),activeElement:null};
globalThis.requestAnimationFrame=cb=>{cb();return 1;};
const {downloadBlob}=await import('../js/ui.js');
const {prefs,projects}=await import('../js/store.js');
const {loadOrganize,saveOrganize,assign,emptyState,ORGANIZE_KEY}
  =await import('../js/lib/project-organize.js');
const {writeSnapshot,listSnapshots,snapshotName}
  =await import('../js/lib/opfs-backup.js');
const {createBatchClient}=await import('../js/lib/batch.js');
const {probeModuleWorker}=await import('../js/lib/capabilities.js');
const {mountInstallSection}=await import('../js/lib/install.js');
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

// --- Storage corruption must never be overwritten silently ---
test('favorites toggle preserves corrupt/future stored data',()=>{
  for(const raw of ['{corrupt','{"v":3,"add":{"X":1},"del":{}}','42']){
    lsData.clear();lsData.set('finalora:favorites',raw);
    assert.equal(prefs.toggleFavorite('T1'),true); // session state works
    assert.equal(prefs.isFavorite('T1'),true);
    assert.equal(prefs.storageOk,false); // but save honestly failed
    assert.equal(lsData.get('finalora:favorites'),raw); // untouched
    assert.equal(prefs.clearFavorites(),false);
    assert.equal(lsData.get('finalora:favorites'),raw);
  }
  lsData.clear(); // cleared elsewhere: register recovers
  assert.deepEqual(prefs.favorites,[]);
  assert.equal(prefs.toggleFavorite('T2'),true);
  assert.equal(prefs.storageOk,true);
});

test('loadOrganize reports corrupt/future data as unreadable',()=>{
  const fake={getItem:k=>lsData.get(k)??null,
    setItem:(k,v)=>lsData.set(k,v)};
  lsData.clear();
  assert.equal(loadOrganize(fake).ok,true); // absent is fine
  for(const raw of ['{corrupt','{"version":99,"entries":{}}','[]','"x"']){
    lsData.set(ORGANIZE_KEY,raw);
    const r=loadOrganize(fake);
    assert.equal(r.ok,false,raw);
    assert.deepEqual(r.state,emptyState());
  }
  assert.equal(saveOrganize(assign(emptyState(),'p1',{folder:'F'}),fake),true);
  assert.equal(loadOrganize(fake).ok,true);
});

test('projects.save refuses to overwrite a corrupt fallback (no IDB)',async()=>{
  lsData.clear();
  lsData.set('finalora:projects-fallback','{corrupt');
  await assert.rejects(()=>projects.save({id:'p-x',name:'X'}),
    /corrupted/);
  assert.equal(lsData.get('finalora:projects-fallback'),'{corrupt');
});

test('deleteDeletedPermanently never deletes a live same-id project',async()=>{
  lsData.clear();
  const live={id:'p-live',name:'Restored',updatedAt:5,assets:[]};
  lsData.set('finalora:projects-fallback',JSON.stringify([live]));
  const now=Date.now();
  lsData.set('finalora:projects-trash',JSON.stringify(
    [{project:live,deletedAt:now,expiresAt:now+86400000}]));
  const r=await projects.deleteDeletedPermanently('p-live');
  assert.equal(r.ok,true);
  assert.deepEqual((await projects.list()).map(p=>p.id),['p-live']);
  assert.deepEqual(projects.deletedList().entries,[]);
});

// Fake IndexedDB (put/delete/getAll), installed after the no-IDB tests.
function installFakeIdb(){
  const store=new Map();
  const db={objectStoreNames:{contains:()=>true},createObjectStore(){},
    close(){},
    transaction(){const t={objectStore:()=>({
      put(p){store.set(p.id,p);return{result:p.id};},
      delete(id){store.delete(id);return{result:undefined};},
      getAll(){return{result:[...store.values()]};}})};
      queueMicrotask(()=>t.oncomplete?.());return t;}};
  globalThis.window.indexedDB={open(){const req={result:db};
    queueMicrotask(()=>req.onsuccess?.());return req;}};
  globalThis.indexedDB=globalThis.window.indexedDB;
  return store;
}
test('IDB save preserves corrupt fallback; remove reports unverified',async()=>{
  installFakeIdb();
  lsData.clear();
  lsData.set('finalora:projects-fallback','{corrupt');
  await projects.save({id:'p-idb',name:'In IDB'});
  assert.equal(lsData.get('finalora:projects-fallback'),'{corrupt');
  const status=await projects.listWithStatus();
  assert.equal(status.degraded,true);
  assert.deepEqual(status.projects.map(p=>p.id),['p-idb']);
  assert.equal(await projects.remove('p-idb'),false);
  assert.equal(lsData.get('finalora:projects-fallback'),'{corrupt');
  // Tombstone recorded, so the project cannot resurrect on merge.
  assert.deepEqual((await projects.list()).map(p=>p.id),[]);
});

// --- OPFS snapshot integrity ---
function fakeOpfs({failWrite=false}={}){
  const files=new Map();
  const dir={
    async getFileHandle(name,opts={}){
      if(!files.has(name)&&!opts.create)throw new Error('NotFoundError');
      if(!files.has(name))files.set(name,'');
      return{kind:'file',name,
        async createWritable(){let buf='';return{
          async write(s){if(failWrite)throw new Error('quota');buf+=s;},
          async close(){files.set(name,buf);},async abort(){}};},
        async getFile(){const text=files.get(name);
          return{size:text.length,async text(){return text;}};}};},
    async *values(){for(const name of files.keys())
      yield{kind:'file',name};},
    async removeEntry(name){if(!files.delete(name))
      throw new Error('NotFoundError');}};
  return{files,async getDirectoryHandle(){return dir;}};
}
const backup=n=>({backupVersion:2,
  projects:Array.from({length:n},(_,i)=>({id:'p'+i,name:'P'+i}))});

test('opfs failed write leaves no empty snapshot behind',async()=>{
  const root=fakeOpfs({failWrite:true});
  await assert.rejects(()=>writeSnapshot(backup(1),root),/quota/);
  assert.deepEqual(await listSnapshots(root),[]);
  const circular=backup(1);circular.projects[0].self=circular;
  const root2=fakeOpfs();
  await assert.rejects(()=>writeSnapshot(circular,root2));
  assert.deepEqual(await listSnapshots(root2),[]);
});

test('opfs prune never deletes the just-written snapshot (clock back)',async()=>{
  const root=fakeOpfs();
  for(let i=0;i<5;i++)
    await writeSnapshot(backup(i),root,new Date(Date.UTC(2027,0,1+i)));
  const r=await writeSnapshot(backup(9),root,new Date(Date.UTC(2020,0,1)));
  const listed=await listSnapshots(root);
  assert.equal(listed.length,5);
  assert.ok(listed.includes(r.name),'just-written snapshot survives');
  assert.ok(!r.pruned.includes(r.name));
});

test('opfs name-collision exhaustion overwrites nothing',async()=>{
  const root=fakeOpfs();
  const base=new Date(Date.UTC(2026,0,1));
  for(let i=0;i<=1000;i++)
    root.files.set(snapshotName(new Date(base.getTime()+i)),'keep'+i);
  await assert.rejects(()=>writeSnapshot(backup(1),root,base),
    /free snapshot name/);
  assert.equal(root.files.get(snapshotName(base)),'keep0');
});

// --- Batch worker lifecycle races ---
class FakeWorker{
  constructor({ready=true}={}){this.listeners=new Map();
    this.terminated=false;
    if(ready)queueMicrotask(()=>this.emit({kind:'ready',capabilities:{
      offscreenCanvas:true,createImageBitmap:true,convertToBlob:true}}));}
  addEventListener(k,f){(this.listeners.get(k)??this.listeners.set(k,[])
    .get(k)).push(f);}
  emit(data){for(const f of this.listeners.get('message')||[])f({data});}
  postMessage(msg){
    if(msg.kind==='job')queueMicrotask(()=>this.emit(
      {kind:'result',id:msg.id,result:{results:[{valid:true}]}}));}
  terminate(){this.terminated=true;}
}
test('batch dispose during handshake respawns instead of hanging',async()=>{
  const workers=[];
  const client=createBatchClient({env:{},handshakeTimeoutMs:5000,
    workerFactory:()=>{const w=new FakeWorker({ready:workers.length>0});
      workers.push(w);return w;}});
  const job=client.validateCaptions([{name:'a.srt',text:'x'}]);
  await new Promise(r=>setTimeout(r,10)); // handshake in flight
  client.dispose();
  const out=await job; // must settle promptly, not at the 5s timeout
  assert.equal(out.engine,'worker');
  assert.equal(workers.length,2);
  assert.equal(workers[0].terminated,true);
  assert.equal(client.getState().failureReason,null);
  client.dispose();
});
test('batch NaN handshake timeout does not cache a bogus failure',async()=>{
  const client=createBatchClient({env:{},handshakeTimeoutMs:NaN,
    cancelGraceMs:Infinity,
    workerFactory:()=>new FakeWorker()});
  const out=await client.validateCaptions([{name:'a.srt',text:'x'}]);
  assert.equal(out.engine,'worker');
  client.dispose();
});
test('capabilities probe Infinity timeout still waits for the worker',async()=>{
  class SlowWorker{
    postMessage(){setTimeout(()=>this.onmessage?.(),20);}
    terminate(){this.terminated=true;}
  }
  let revoked=false;
  const env={Worker:SlowWorker,Blob,
    URL:{createObjectURL:()=>'blob:x',
      revokeObjectURL:()=>{revoked=true;}}};
  assert.equal(await probeModuleWorker(env,{timeoutMs:Infinity}),true);
  assert.equal(revoked,true);
});

// --- Leaks: download URL, install listeners ---
test('downloadBlob schedules revoke even when click throws',()=>{
  const revoked=[];let timerFn=null;
  const realSetTimeout=globalThis.setTimeout;
  const realCreate=URL.createObjectURL,realRevoke=URL.revokeObjectURL;
  URL.createObjectURL=()=>'blob:fake';
  URL.revokeObjectURL=u=>revoked.push(u);
  globalThis.setTimeout=fn=>{timerFn=fn;return 1;};
  globalThis.__clickThrows=true;
  try{assert.throws(()=>downloadBlob(new Blob(['x']),'a.txt'),/click/);
    assert.equal(typeof timerFn,'function');
    timerFn();}
  finally{globalThis.__clickThrows=false;
    globalThis.setTimeout=realSetTimeout;
    URL.createObjectURL=realCreate;URL.revokeObjectURL=realRevoke;}
  assert.deepEqual(revoked,['blob:fake']);
});
test('install section disposes listeners on route cleanup',()=>{
  const listeners=new Map();
  const win={navigator:{},
    addEventListener(k,f){(listeners.get(k)??listeners.set(k,[])
      .get(k)).push(f);},
    removeEventListener(k,f){listeners.set(k,
      (listeners.get(k)||[]).filter(x=>x!==f));},
    matchMedia:()=>({matches:false})};
  const box=new FakeEl('div'); // never connected: mounted after leaving
  mountInstallSection(box,{win,nav:{}});
  assert.equal(listeners.get('beforeinstallprompt').length,1);
  for(const f of [...listeners.get('finalora:cleanup')])f();
  assert.equal(listeners.get('beforeinstallprompt').length,0);
  assert.equal(listeners.get('appinstalled').length,0);
});

// --- Source checks: DOM/router/worker paths not Node-importable ---
test('pages workspace surfaces degraded list, skips organise prune',()=>{
  // Round 56 pin update: Settings needles moved to pages-secondary.js.
  const pages=src('js/pages.js')+src('js/pages-secondary.js');
  assert.ok(pages.includes('projects.listWithStatus()'));
  assert.ok(pages.includes("t('passport.persist.loadDegraded'"));
  // Round 55: organize load wrapped in loadOrganize() for in-place
  // retry; still defined and invoked only under if(!loadError), so
  // a degraded list still skips organise (prune) entirely.
  assert.ok(pages.includes('if(!loadError){\n      const loadOrganize=()=>import('));
  assert.ok(pages.includes('loadOrganize();}}'));
  // Settings: combined write result, controls reflect persisted state.
  assert.ok(pages.includes('fn()!==false&&prefs.storageOk'));
  assert.ok(pages.includes('theme.value=prefs.theme'));
});
test('app route/locale failures surface; prefetch is guarded',()=>{
  const app=src('js/app.js');
  assert.ok(app.includes('const routeSafe=()=>route().catch('));
  assert.ok(app.includes('refreshLocaleSafe'));
  assert.ok(app.includes("prefetch('passport',loadPassport)"));
  assert.ok(app.includes("prefetch('longform',loadLongform)"));
  assert.ok(!app.includes('loadPassport().catch(()=>{})'));
});
test('passport false-success and stale-index fixes stay',()=>{
  const p=src('js/passport.js');
  // Round 52: E09 import status also warns when the sources cap
  // dropped records (strengthened) — pin follows the combined form.
  assert.ok(p.includes("const saved=await persistProject(project,st);\n        st[saved&&!droppedCap?'ok':'warn']("));
  assert.ok(p.includes('project.assets.indexOf(a)'));
  assert.ok(p.includes('project.checklist.indexOf(item)'));
  assert.ok(p.includes('project.sources.indexOf(s)'));
  assert.ok(p.includes('if(busy)return;busy=true; // double-click: one restore')); // Round 46 busy-flag keeps focus
  assert.ok(p.includes('loaded.ok&&saveOrganize(result.state)'));
});
test('worker duplicate ids and hash-session errors are reported',()=>{
  const w=src('js/worker.js');
  assert.ok(w.includes('active.has(id)||hashSessions.has(id)'));
  assert.ok(w.includes('catch(e){postError(id,e);}'));
});
test('sw navigation cache put is waitUntil-guarded',()=>{
  assert.ok(src('sw.js').includes(
    "event.waitUntil(cache.put('index.html',fresh.clone())"));
});
