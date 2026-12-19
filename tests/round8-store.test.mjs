import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Round 8: store honesty + cross-tab favorites/recent merge.
// (1) projects.list() must distinguish "IndexedDB failed, showing fallback"
//     from a genuinely empty list (listWithStatus/lastListError), keeping
//     list()'s array shape for existing callers.
// (2) Favorites/recent are LWW registers {v:2,add:{id:ts},del:{id:ts}}:
//     union merge on read + 'storage' event, tombstones, legacy migration.
const lsData=new Map();let lsFailKeys=new Set();
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>{if(lsFailKeys.has(k))throw new Error('QuotaExceededError');lsData.set(k,String(v));},
  removeItem:k=>lsData.delete(k),
};
const storageHandlers=[];
globalThis.window={addEventListener:(type,fn)=>{if(type==='storage')storageHandlers.push(fn);}};
const fireStorage=e=>storageHandlers.forEach(fn=>fn(e));
const {prefs,projects,normalizeFavoriteState,mergeFavoriteStates,favoriteIds}
  =await import('../js/store.js');
const stored=key=>JSON.parse(lsData.get('finalora:'+key));
// Clearing LS then reading respects the external clear and resets caches.
const resetLs=()=>{lsData.clear();lsFailKeys=new Set();void prefs.favorites;void prefs.recent;};

// ---------- Pure merge logic ----------
test('legacy array migrates preserving order, tiny timestamps',()=>{
  const s=normalizeFavoriteState(['b','a','b','',42,'c']);
  assert.deepEqual(favoriteIds(s),['b','a','c']);
  assert.ok(Math.max(...Object.values(s.add))<1000);
  // Any real tombstone/add afterwards beats migrated entries.
  assert.deepEqual(favoriteIds(mergeFavoriteStates(s,{v:2,add:{},del:{a:Date.now()}})),['b','c']);
});

test('union merge keeps disjoint adds from both tabs',()=>{
  const merged=mergeFavoriteStates(
    {v:2,add:{x:100,y:200},del:{}},
    {v:2,add:{z:150},del:{}});
  assert.deepEqual(favoriteIds(merged),['x','z','y']);
});

test('tombstone beats older add, tie goes to tombstone',()=>{
  assert.deepEqual(favoriteIds(mergeFavoriteStates(
    {v:2,add:{x:100},del:{}},{v:2,add:{},del:{x:200}})),[]);
  assert.deepEqual(favoriteIds(mergeFavoriteStates(
    {v:2,add:{x:100},del:{}},{v:2,add:{},del:{x:100}})),[]);
});

test('newer re-add beats tombstone',()=>{
  const merged=mergeFavoriteStates(
    {v:2,add:{},del:{x:200}},{v:2,add:{x:300},del:{}});
  assert.deepEqual(favoriteIds(merged),['x']);
  assert.deepEqual({...merged.del},{});
});

test('merge is idempotent and order-independent',()=>{
  const a={v:2,add:{x:100,y:400},del:{z:300}};
  const b={v:2,add:{z:200,w:50},del:{x:150}};
  const ab=mergeFavoriteStates(a,b),ba=mergeFavoriteStates(b,a);
  assert.deepEqual(favoriteIds(ab),favoriteIds(ba));
  assert.deepEqual(favoriteIds(mergeFavoriteStates(ab,b)),favoriteIds(ab));
  assert.deepEqual(favoriteIds(ab),['w','y']); // x,z tombstoned by newer dels
});

test('normalize rejects poisoned entries (bad ids, far-future ts, proto keys safe)',()=>{
  // Via JSON.parse, as stored data arrives: '__proto__' is then an own key.
  const s=normalizeFavoriteState(JSON.parse(JSON.stringify({v:2,
    add:{ok:100,bad:'x',future:Date.now()+10*86400000,'':300},del:{ok:50}})
    .replace('"ok":100','"ok":100,"__proto__":200')));
  assert.deepEqual(favoriteIds(s).sort(),['__proto__','ok']);
  assert.equal({}.polluted,undefined);
  assert.deepEqual(favoriteIds(normalizeFavoriteState('garbage')),[]);
  assert.deepEqual(favoriteIds(normalizeFavoriteState(null)),[]);
});

test('caps: alive evicted oldest into tombstones, tombstones capped newest',()=>{
  const add={},del={};
  for(let i=0;i<210;i++)add['T'+i]=1000+i;
  for(let i=0;i<600;i++)del['D'+i]=1000+i;
  const s=normalizeFavoriteState({v:2,add,del});
  assert.equal(Object.keys(s.add).length,200);
  assert.ok(!('T0'in s.add));
  assert.ok(Object.keys(s.del).length<=500);
  assert.ok('D599'in s.del&&!('D0'in s.del)); // newest tombstones kept
  // A stale tab re-merging the evicted add cannot resurrect it: either its
  // eviction tombstone survived, or the alive cap re-evicts it as oldest.
  assert.ok(!favoriteIds(mergeFavoriteStates(s,{v:2,add:{T0:1000},del:{}})).includes('T0'));
  // Without tombstone overflow, eviction leaves a tombstone at the add ts.
  const small=normalizeFavoriteState({v:2,
    add:Object.fromEntries(Array.from({length:201},(_,i)=>['T'+i,1000+i])),del:{}});
  assert.ok(!('T0'in small.add)&&small.del.T0===1000);
});

// ---------- Favorites integration (public API unchanged) ----------
test('legacy favorites read migrates storage to v2 in place',()=>{
  resetLs();
  lsData.set('finalora:favorites',JSON.stringify(['V01','I02']));
  assert.deepEqual(prefs.favorites,['V01','I02']);
  const s=stored('favorites');
  assert.equal(s.v,2);
  assert.deepEqual(Object.keys(s.add).sort(),['I02','V01']);
});

test('toggle/isFavorite/clear keep boolean+array API; clear tombstones all',()=>{
  resetLs();
  assert.equal(prefs.toggleFavorite('A'),true);
  assert.equal(prefs.isFavorite('A'),true);
  assert.equal(prefs.toggleFavorite('B'),true);
  assert.deepEqual(prefs.favorites,['A','B']);
  assert.equal(prefs.toggleFavorite('A'),false);
  assert.deepEqual(prefs.favorites,['B']);
  assert.equal(prefs.clearFavorites(),true);
  assert.deepEqual(prefs.favorites,[]);
  const s=stored('favorites');
  assert.deepEqual({...s.add},{});
  assert.ok(s.del.A>0&&s.del.B>0); // tombstones, not an empty array
  // Stale tab state from before the clear cannot resurrect either id.
  lsData.set('finalora:favorites',JSON.stringify(
    {v:2,add:{A:1,B:2},del:{}}));
  assert.deepEqual(prefs.favorites,[]); // read-merge with cache tombstones
  // But deliberately re-adding after clear works (newer timestamp).
  assert.equal(prefs.toggleFavorite('A'),true);
  assert.deepEqual(prefs.favorites,['A']);
});

test('cross-tab clobber converges via storage event union + write-back',()=>{
  resetLs();
  prefs.toggleFavorite('MINE');
  // Other tab, starting from empty, adds THEIRS and clobbers our write.
  const theirs=JSON.stringify({v:2,add:{THEIRS:Date.now()},del:{}});
  lsData.set('finalora:favorites',theirs);
  fireStorage({key:'finalora:favorites',newValue:theirs});
  assert.deepEqual(prefs.favorites.sort(),['MINE','THEIRS']);
  assert.deepEqual(Object.keys(stored('favorites').add).sort(),['MINE','THEIRS']);
});

test('read-merge repairs a clobbered value even without a storage event',()=>{
  resetLs();
  prefs.toggleFavorite('KEEP');
  lsData.set('finalora:favorites',JSON.stringify({v:2,add:{OTHER:Date.now()},del:{}}));
  assert.deepEqual(prefs.favorites.sort(),['KEEP','OTHER']);
  assert.deepEqual(Object.keys(stored('favorites').add).sort(),['KEEP','OTHER']);
});

test('external clear (storage key null / value null) resets, no resurrection',()=>{
  resetLs();
  prefs.toggleFavorite('A');
  lsData.clear();
  fireStorage({key:null,newValue:null});
  assert.deepEqual(prefs.favorites,[]);
  assert.equal(lsData.has('finalora:favorites'),false); // not written back
  prefs.toggleFavorite('B');
  lsData.delete('finalora:favorites');
  fireStorage({key:'finalora:favorites',newValue:null});
  assert.deepEqual(prefs.favorites,[]);
});

test('favorites cap parity: newest kept, oldest evicted with tombstone',()=>{
  resetLs();
  lsData.set('finalora:favorites',JSON.stringify(
    Array.from({length:200},(_,i)=>'T'+i)));
  assert.equal(prefs.toggleFavorite('NEW'),true);
  assert.equal(prefs.favorites.length,200);
  assert.ok(prefs.favorites.includes('NEW'));
  assert.ok(!prefs.favorites.includes('T0'));
  assert.ok(stored('favorites').del.T0>0);
});

test('failed favorites write is reported via storageOk/clear return, not hidden',()=>{
  resetLs();
  lsFailKeys=new Set(['finalora:favorites']);
  prefs.toggleFavorite('A');
  assert.equal(prefs.storageOk,false);
  assert.equal(prefs.clearFavorites(),false);
  lsFailKeys=new Set();
  assert.equal(prefs.clearFavorites(),true);
  assert.equal(prefs.storageOk,true);
});

test('corrupt stored favorites are not overwritten by a mere read',()=>{
  resetLs();
  lsData.set('finalora:favorites','{not json');
  assert.deepEqual(prefs.favorites,[]);
  assert.equal(lsData.get('finalora:favorites'),'{not json');
});

// ---------- Recent: same register, MRU-first ----------
test('recent legacy migration, MRU order, cap 12, clear tombstones',()=>{
  resetLs();
  lsData.set('finalora:recent',JSON.stringify(['newest','mid','oldest']));
  assert.deepEqual(prefs.recent,['newest','mid','oldest']);
  prefs.pushRecent('mid'); // moves to front
  assert.deepEqual(prefs.recent,['mid','newest','oldest']);
  for(let i=0;i<15;i++)prefs.pushRecent('R'+i);
  assert.equal(prefs.recent.length,12);
  assert.equal(prefs.recent[0],'R14');
  assert.equal(prefs.clearRecent(),true);
  assert.deepEqual(prefs.recent,[]);
  assert.ok(Object.keys(stored('recent').del).length>=12);
  // Stale pre-clear copy cannot resurrect cleared entries.
  lsData.set('finalora:recent',JSON.stringify({v:2,add:{R14:1,mid:2},del:{}}));
  assert.deepEqual(prefs.recent,[]);
});

test('recent cross-tab union via storage event',()=>{
  resetLs();
  prefs.pushRecent('MINE');
  const theirs=JSON.stringify({v:2,add:{THEIRS:Date.now()+1000},del:{}});
  lsData.set('finalora:recent',theirs);
  fireStorage({key:'finalora:recent',newValue:theirs});
  assert.deepEqual(prefs.recent,['THEIRS','MINE']); // MRU by timestamp
});

// ---------- projects.list honesty ----------
// Order matters: no IDB -> failing IDB -> working IDB (success is cached).
test('listWithStatus: no IndexedDB = degraded fallback-only, not fake-empty',async()=>{
  resetLs();
  const empty=await projects.listWithStatus();
  assert.deepEqual(empty.projects,[]);
  assert.equal(empty.idbOk,false);
  assert.equal(empty.degraded,true);
  assert.equal(empty.source,'fallback-only');
  assert.equal(empty.errors[0].source,'indexeddb');
  assert.equal(projects.lastListError.source,'indexeddb');
  // list() keeps its array shape for existing callers.
  assert.deepEqual(await projects.list(),[]);
  // Fallback projects still show, honestly labelled degraded.
  await projects.save({id:'p-fb',name:'Fallback project'});
  const withFb=await projects.listWithStatus();
  assert.deepEqual(withFb.projects.map(p=>p.id),['p-fb']);
  assert.equal(withFb.fallbackCount,1);
  assert.equal(withFb.degraded,true);
});

test('listWithStatus: corrupted fallback JSON is an error, not empty',async()=>{
  resetLs();
  lsData.set('finalora:projects-fallback','{broken');
  const r=await projects.listWithStatus();
  assert.ok(r.errors.some(e=>e.source==='localstorage-fallback'));
  assert.equal(r.degraded,true);
});

test('listWithStatus: IndexedDB open failure is reported with its message',async()=>{
  resetLs();
  globalThis.window.indexedDB={open(){const req={};
    queueMicrotask(()=>{req.error=new Error('IDB exploded');req.onerror?.();});
    return req;}};
  globalThis.indexedDB=globalThis.window.indexedDB;
  const r=await projects.listWithStatus();
  assert.equal(r.idbOk,false);
  assert.match(r.errors[0].message,/IDB exploded/);
  assert.match(r.errors[0].message,/not been deleted/);
});

test('listWithStatus: working IndexedDB = complete read, real empty is empty',async()=>{
  resetLs();
  const store=new Map();
  const db={objectStoreNames:{contains:()=>true},createObjectStore(){},close(){},
    transaction(){const t={objectStore:()=>({
      put(p){store.set(p.id,p);return{result:p.id};},
      delete(id){store.delete(id);return{result:undefined};},
      getAll(){return{result:[...store.values()]};}})};
      queueMicrotask(()=>t.oncomplete?.());return t;}};
  globalThis.window.indexedDB={open(){const req={result:db};
    queueMicrotask(()=>req.onsuccess?.());return req;}};
  globalThis.indexedDB=globalThis.window.indexedDB;
  const empty=await projects.listWithStatus();
  assert.deepEqual(empty.projects,[]);
  assert.equal(empty.idbOk,true);
  assert.equal(empty.degraded,false);
  assert.deepEqual(empty.errors,[]);
  assert.equal(empty.source,'indexeddb+fallback');
  assert.equal(projects.lastListError,null); // cleared after a complete read
  await projects.save({id:'p-idb',name:'In IDB'});
  assert.deepEqual((await projects.list()).map(p=>p.id),['p-idb']);
  assert.equal(projects.lastListError,null);
});

// Passport surfaces the degraded state (source check: passport.js needs DOM).
test('passport.js surfaces degraded list instead of fake-empty/complete backup',()=>{
  const src=readFileSync(new URL('../js/passport.js',import.meta.url),'utf8')+readFileSync(new URL('../js/lib/i18n-passport.js',import.meta.url),'utf8');
  assert.ok(src.includes('projects.listWithStatus()'));
  assert.ok(src.includes('degradedLoadWarning()'));
  assert.match(src,/may be INCOMPLETE/);
  assert.match(src,/does not mean you have no projects/);
});
