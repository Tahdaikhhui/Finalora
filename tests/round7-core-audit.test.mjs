import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Round 7 hostile audit of the core shell (ui/app/store/pages): regression
// tests for silent failures — dropped attributes, URL-scheme bypasses,
// invisible focus stops, storage writes reported as saved when they were
// not, and the lazy Passport import. DOM-stub style like ui-el.test.mjs;
// app.js/pages.js run top-level DOM code, so their fixes are guarded by
// labelled source checks (browser behaviour itself is not exercised here).
class FakeEl{
  constructor(tag){this.tagName=tag.toUpperCase();this.nodeType=1;this.attrs={};this.dataset={};
    this.children=[];this.className='';this.textContent='';this.listeners={};
    this._value='';this._classes=new Set();
    this.classList={add:c=>this._classes.add(c),remove:c=>this._classes.delete(c),
      contains:c=>this._classes.has(c)};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return k in this.attrs?this.attrs[k]:null;}
  removeAttribute(k){delete this.attrs[k];}
  addEventListener(k,f){this.listeners[k]=f;}
  append(...c){this.children.push(...c);}
  replaceChildren(...c){this.children=[...c];}
  contains(node){return this.children.includes(node);}
  focus(){this.focused=true;}
  click(){this.listeners.click?.({target:this,preventDefault(){}});}
  get options(){return this.children.filter(c=>c.tagName==='OPTION');}
  // Browser semantics: a select value with no matching option is dropped.
  set value(v){
    if(this.tagName==='SELECT'&&!this.options.some(o=>o.attrs.value===String(v)))this._value='';
    else this._value=v;
  }
  get value(){return this._value;}
}
const liveRegion=new FakeEl('p');
let rafQueue=[];
globalThis.document={
  createElement:t=>new FakeEl(t),
  createTextNode:t=>({nodeType:3,textContent:String(t)}),
  getElementById:id=>id==='route-announcer'?liveRegion:null,
  body:new FakeEl('body'),
};
globalThis.requestAnimationFrame=cb=>{rafQueue.push(cb);return rafQueue.length;};
const flushRaf=()=>{const q=rafQueue;rafQueue=[];q.forEach(cb=>cb());};

// Controllable localStorage stub (failKeys simulates quota/blocked writes).
const lsData=new Map();let lsFailKeys=new Set();
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>{if(lsFailKeys.has(k))throw new Error('QuotaExceededError');lsData.set(k,String(v));},
  removeItem:k=>lsData.delete(k),
};
globalThis.window={}; // no indexedDB initially: fallback paths first
const {el,filePicker,field,announce}=await import('../js/ui.js');
const {prefs,projects}=await import('../js/store.js');
const resetLs=()=>{lsData.clear();lsFailKeys=new Set();};

test('el blocks URL schemes browsers would normalise into javascript:/data:text/html',()=>{
  for(const href of ['java\tscript:alert(1)','java\nscript:alert(1)',
      '\u0001javascript:alert(1)','  javascript:alert(1)','da\tta:text/html,<script>1</script>',
      'vbscript:msgbox(1)']){
    assert.equal(el('a',{href},'x').attrs.href,'#',JSON.stringify(href));
  }
  assert.equal(el('a',{href:'#/tools'},'x').attrs.href,'#/tools');
  assert.equal(el('img',{src:'data:image/png;base64,AAAA'}).attrs.src,'data:image/png;base64,AAAA');
  assert.equal(el('a',{href:'blob:https://example.invalid/id'},'x').attrs.href,'blob:https://example.invalid/id');
});

test('el never emits srcdoc or string inline handlers',()=>{
  assert.equal(el('iframe',{srcdoc:'<script>alert(1)</script>'}).attrs.srcdoc,'');
  const btn=el('button',{onclick:'alert(1)'},'x');
  assert.equal(btn.attrs.onclick,undefined);
  assert.equal(btn.listeners.click,undefined);
  const ok=el('button',{onclick:()=>{}},'x');
  assert.equal(typeof ok.listeners.click,'function');
});

test('el keeps false where false is a value, drops it where it means absent',()=>{
  const b=el('button',{'aria-pressed':false,'aria-expanded':false,draggable:false,disabled:false,hidden:false},'x');
  assert.equal(b.attrs['aria-pressed'],'false');
  assert.equal(b.attrs['aria-expanded'],'false');
  assert.equal(b.attrs.draggable,'false');
  assert.equal(b.attrs.disabled,undefined);
  assert.equal(b.attrs.hidden,undefined);
});

test('el applies select/textarea value after children exist',()=>{
  const s=el('select',{value:'b'},
    el('option',{value:'a'},'A'),el('option',{value:'b'},'B'));
  assert.equal(s.value,'b');
  const ta=el('textarea',{value:'real'},'placeholder-ish child');
  assert.equal(ta.value,'real');
  const input=el('input',{type:'text',value:'v'});
  assert.equal(input.value,'v');
});

test('el skips boolean children instead of rendering "true"/"false"',()=>{
  const d=el('div',{},true,'yes',false,null,undefined,0);
  assert.deepEqual(d.children.map(c=>c.textContent),['yes','0']);
});

test('filePicker input is not a second invisible keyboard/SR stop',()=>{
  const drop=filePicker({label:'Choose',onFiles(){}});
  const input=drop.children.find(c=>c.tagName==='INPUT');
  assert.equal(input.attrs.tabindex,'-1');
  assert.equal(input.attrs['aria-hidden'],'true');
  assert.equal(drop.children.find(c=>c.tagName==='BUTTON').children[0].textContent,'Choose');
});

test('filePicker drop respects multiple=false',()=>{
  let got=null;
  const drop=filePicker({label:'Choose',multiple:false,onFiles:f=>{got=f;}});
  drop.listeners.drop({preventDefault(){},
    dataTransfer:{files:[{name:'a.png'},{name:'b.png'}]}});
  assert.deepEqual(got.map(f=>f.name),['a.png']);
  let gotMany=null;
  const dropMany=filePicker({label:'Choose',multiple:true,onFiles:f=>{gotMany=f;}});
  dropMany.listeners.drop({preventDefault(){},
    dataTransfer:{files:[{name:'a.png'},{name:'b.png'}]}});
  assert.equal(gotMany.length,2);
});

test('field does not duplicate aria-describedby on re-wrap',()=>{
  const control=el('input',{type:'text'});
  field('Name',control,'Hint');
  field('Name',control,'Hint');
  const tokens=control.attrs['aria-describedby'].split(/\s+/);
  assert.equal(new Set(tokens).size,tokens.length);
});

test('announce: a stale queued frame cannot overwrite a newer message',()=>{
  announce('first');announce('second');
  flushRaf();
  assert.equal(liveRegion.textContent,'second');
});

test('favorites cap keeps the newest, never silently drops the just-added',()=>{
  resetLs();
  lsData.set('finalora:favorites',JSON.stringify(
    Array.from({length:200},(_,i)=>'T'+i)));
  assert.equal(prefs.toggleFavorite('NEW'),true);
  assert.equal(prefs.favorites.length,200);
  assert.ok(prefs.favorites.includes('NEW'));
  assert.ok(!prefs.favorites.includes('T0')); // oldest evicted, not the new one
});

test('projects.save fails loudly when a tombstone cannot be cleared',async()=>{
  resetLs();
  lsData.set('finalora:projects-deleted',JSON.stringify(['p-1']));
  lsFailKeys=new Set(['finalora:projects-deleted']);
  await assert.rejects(()=>projects.save({id:'p-1',name:'Ghost'}),/could not be saved/);
  // And nothing was written to the fallback either (no invisible save).
  assert.equal(lsData.has('finalora:projects-fallback'),false);
});

test('projects.save/list round-trip via localStorage fallback without IndexedDB',async()=>{
  resetLs();
  await projects.save({id:'p-2',name:'Kept'});
  const list=await projects.list();
  assert.deepEqual(list.map(p=>p.id),['p-2']);
});

// Minimal fake IndexedDB: enough for store.js tx() (put/delete/getAll).
function installFakeIdb({blockedFirst=false}={}){
  const store=new Map();let closed=false,opens=0;
  const db={objectStoreNames:{contains:()=>true},createObjectStore(){},
    close(){closed=true;},
    transaction(){const t={objectStore:()=>({
      put(p){store.set(p.id,p);return{result:p.id};},
      delete(id){store.delete(id);return{result:undefined};},
      getAll(){return{result:[...store.values()]};}})};
      queueMicrotask(()=>t.oncomplete?.());return t;}};
  globalThis.window.indexedDB={open(){opens++;const req={result:db};
    queueMicrotask(()=>{
      if(blockedFirst&&opens===1){req.onblocked?.();req.onsuccess?.();}
      else req.onsuccess?.();
    });return req;}};
  globalThis.indexedDB=globalThis.window.indexedDB;
  return{store,get closed(){return closed;}};
}

test('blocked IndexedDB open does not leak an orphan connection',async()=>{
  resetLs();
  const fake=installFakeIdb({blockedFirst:true});
  // First save: open blocks -> rejects -> localStorage fallback still saves.
  await projects.save({id:'p-3',name:'Fallback'});
  assert.equal(fake.closed,true); // late success was closed, not leaked
  // Retry reaches the (now unblocked) database.
  await projects.save({id:'p-4',name:'In IDB'});
  assert.ok(fake.store.has('p-4'));
});

test('projects.remove reports failure when the fallback copy cannot be cleared',async()=>{
  resetLs();
  lsData.set('finalora:projects-fallback',
    JSON.stringify([{id:'p-5',name:'Stale copy',updatedAt:1}]));
  lsFailKeys=new Set(['finalora:projects-fallback']);
  // IDB delete succeeds (fake above), fallback write fails: must not claim ok.
  assert.equal(await projects.remove('p-5'),false);
  // Tombstone was recorded so the stale copy cannot resurrect in list().
  lsFailKeys=new Set();
  assert.deepEqual((await projects.list()).map(p=>p.id).includes('p-5'),false);
});

// --- Source checks for app.js/pages.js (top-level DOM; not Node-importable) ---
const appSrc=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const pagesSrc=readFileSync(new URL('../js/pages.js',import.meta.url),'utf8')+readFileSync(new URL('../js/lib/i18n-passport.js',import.meta.url),'utf8'); // R23 catalogue

test('app.js loads passport lazily, not on the homepage path',()=>{
  assert.ok(!/^import[^;]*from '\.\/passport\.js'/m.test(appSrc),
    'static passport import must not return');
  assert.ok(appSrc.includes("import('./passport.js')"));
  assert.ok(appSrc.includes('if(!isCurrent())break;')); // route-race guard
});

test('app.js #main skip target is handled before cleanup/generation bump',()=>{
  const guard=appSrc.indexOf("rawHash==='#main'&&!firstRoute");
  const cleanup=appSrc.indexOf("dispatchEvent(new CustomEvent('finalora:cleanup'))");
  assert.ok(guard>0&&cleanup>guard);
});

test('app.js view-transition swap and stale-error title are generation-guarded',()=>{
  assert.ok(appSrc.includes('const swap=()=>{if(!isCurrent())return;'));
  // Round 55: error title uses the conditional head key (lazy-chunk
  // router.loadFailed vs generic somethingWrongHeading); the
  // isCurrent() generation guard on the title set is unchanged.
  assert.ok(appSrc.includes("const head=loadFailed?'router.loadFailed':'router.somethingWrongHeading';"));
  assert.ok(appSrc.includes('if(isCurrent())title=setTitle(t(head));'));
});

test('pages.js workspace distinguishes storage failure from no projects',()=>{
  assert.ok(pagesSrc.includes('listFailed'));
  assert.ok(pagesSrc.includes('Projects could not be loaded'));
});
