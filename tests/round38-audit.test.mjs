// Round 38 worker A: Round-37 flagged audit items.
// 1) Import/restore over a degraded project list needs an explicit
//    confirm (cancel = no write) — backup file, OPFS snapshot restore
//    and deleted-project restore all merge over the readable subset,
//    so an id matching an unseen live project could overwrite it.
// 2) Image decode is time-bounded (size-scaled, generous) with late
//    results disposed and object URLs revoked at timeout.
// 3) OPFS snapshots are size-capped; oversize writes refuse before
//    touching OPFS (no false "saved", existing snapshots untouched).
// 4) Cross-tab changes announce (aria-live) on screens that can be
//    stale; nothing is auto-overwritten or re-routed.
// Browser behaviour (real decode hang, real second tab) is NOT
// verified here — logic + wiring only. New shell catalogue keys: 3
// (storage.importDegradedConfirm, storage.crossTabNotice,
// storage.imageDecodeTimeout); shell 517 -> 520, bn inventory
// 3450 -> 3453, placeholder-carrying keys 805 -> 807. Existing
// exact-count pins (round25/round26) need that delta applied by
// their owner; this file asserts the new totals.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';

const lsData=new Map();
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>lsData.set(k,String(v)),
  removeItem:k=>lsData.delete(k)};
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const {degradedImportGate,crossTabShouldAnnounce}=await import('../js/passport.js');
const {imageDecodeTimeoutMs,raceDecodeTimeout}=await import('../js/tools/image.js');
const {writeSnapshot,listSnapshots,snapshotSizeCheck,
  OPFS_MAX_SNAPSHOT_BYTES}=await import('../js/lib/opfs-backup.js');
const {projects,onCrossTabChange}
  =await import('../js/store.js');
const {MESSAGES,t}=await import('../js/lib/i18n.js');

// --- 1) Degraded-import gate ---
test('round38: degraded gate passes silently only on a complete read',()=>{
  let calls=0;const confirmFn=()=>{calls++;return true;};
  assert.equal(degradedImportGate(null,confirmFn),true);
  assert.equal(calls,0,'no confirm when the list read was complete');
});
test('round38: degraded gate warns with the read error; cancel blocks',()=>{
  const err={source:'indexeddb',message:'IndexedDB could not be read (blocked)'};
  let seen='';
  assert.equal(degradedImportGate(err,m=>{seen=m;return false;}),false,
    'cancel must block the import write');
  assert.match(seen,/could not be fully read/);
  assert.ok(seen.includes(err.message),'warning carries the real error');
  assert.match(seen,/Cancel writes nothing/);
  assert.equal(degradedImportGate(err,()=>true),true,
    'explicit continue proceeds');
  assert.equal(degradedImportGate(err,null),false,
    'no confirm available = fail closed, never silent overwrite');
});
test('round38: every merge-over-list path is gated before writing',()=>{
  const s=src('js/passport.js');
  // Shared backup-import + snapshot-restore flow.
  const runImport=s.slice(s.indexOf('const runImport='));
  assert.ok(runImport.indexOf('degradedImportGate(lastProjectLoadError)')
    <runImport.indexOf('persistProject(p,null)'),
    'runImport gate precedes any persist');
  assert.match(runImport.slice(0,400),
    /if\(!degradedImportGate\(lastProjectLoadError\)\)\{st\.warn\(cancelled\);return;\}/);
  // Deleted-project restore.
  const restore=s.slice(s.indexOf('function deletedProjectsSection'));
  assert.ok(restore.indexOf('degradedImportGate(lastProjectLoadError)')
    <restore.indexOf('persistProject(restored,st)'),
    'trash-restore gate precedes persist');
  assert.match(restore,/restoreCancelled/);
  // Snapshot save over a degraded list warns incomplete, like export.
  // Round 52: sources-cap excess joins the same warn condition
  // (strengthened, not weakened) — pin updated to the combined form.
  assert.match(s,/degradedLoadWarning\(\)\s*\|\|sourcesCapWarning\(\)\?'warn':'ok'/);
  assert.match(s,/passport\.projects\.backupIncomplete/);
});

// --- 2) Image decode bound ---
test('round38: decode timeout is generous and size-scaled with a cap',()=>{
  assert.equal(imageDecodeTimeoutMs(0),30000); // 30s base
  assert.equal(imageDecodeTimeoutMs(undefined),30000);
  assert.equal(imageDecodeTimeoutMs(NaN),30000);
  assert.equal(imageDecodeTimeoutMs(512*1024),31000);
  assert.equal(imageDecodeTimeoutMs(10*1024*1024),50000);
  assert.equal(imageDecodeTimeoutMs(50*1024*1024),120000,'cap at 120s');
  assert.equal(imageDecodeTimeoutMs(500*1024*1024),120000,'cap holds');
});
test('round38: race resolves fast decodes and bounds hung ones',async()=>{
  const err=()=>Object.assign(new Error('timed out'),{code:'decode-timeout'});
  assert.equal(await raceDecodeTimeout(Promise.resolve('bmp'),1000,err),'bmp');
  let released=false;
  await assert.rejects(
    raceDecodeTimeout(new Promise(()=>{}),20,err,
      {onTimeout:()=>{released=true;}}),
    e=>e.code==='decode-timeout');
  assert.equal(released,true,'object URL release runs at timeout');
});
test('round38: late decode results are disposed, late errors swallowed',async()=>{
  const err=()=>Object.assign(new Error('timed out'),{code:'decode-timeout'});
  let closed=false;
  const late=new Promise(r=>setTimeout(()=>r({close:()=>{closed=true;}}),40));
  await assert.rejects(
    raceDecodeTimeout(late,10,err,{onLate:v=>v.close()}),
    /timed out/);
  await new Promise(r=>setTimeout(r,60));
  assert.equal(closed,true,'late bitmap closed, not leaked');
  // A late rejection must not become an unhandled rejection.
  const lateBad=new Promise((_,rej)=>setTimeout(()=>rej(new Error('x')),30));
  await assert.rejects(raceDecodeTimeout(lateBad,10,err),/timed out/);
  await new Promise(r=>setTimeout(r,50));
});
test('round38: decode wiring — shared deadline, no double-wait fallback',()=>{
  const s=src('js/tools/image.js');
  assert.match(s,/storage\.imageDecodeTimeout/);
  assert.match(s,/code:'decode-timeout'/);
  // Timeout does not fall through to the <img> path or JXL relabel.
  assert.match(s,/if\(e\?\.code==='decode-timeout'\)throw e;/g);
  assert.equal((s.match(/decode-timeout'\)throw e/g)||[]).length,2);
  assert.match(s,/deadline-Date\.now\(\)/);
});

// --- 3) OPFS snapshot cap ---
function fakeRoot(){
  const files=new Map();
  const dir={
    async getFileHandle(name,opts={}){
      if(!files.has(name)&&!opts.create)throw new Error('NotFoundError');
      if(!files.has(name))files.set(name,'');
      return {kind:'file',name,
        async createWritable(){let buf='';
          return {async write(x){buf+=x;},
            async close(){files.set(name,buf);},async abort(){}};},
        async getFile(){const text=files.get(name);
          return {async text(){return text;}};}};
    },
    async *values(){for(const name of files.keys())yield {kind:'file',name};},
    async removeEntry(name){if(!files.delete(name))throw new Error('NotFoundError');},
  };
  return {files,async getDirectoryHandle(){return dir;}};
}
const backup=(n,pad=0)=>({backupVersion:3,projects:Array.from({length:n},
  (_,i)=>({id:'p'+i,name:'P'+i,note:'x'.repeat(pad)}))});
test('round38: snapshot size check is byte-accurate at the boundary',()=>{
  assert.equal(OPFS_MAX_SNAPSHOT_BYTES,10*1024*1024);
  assert.deepEqual(snapshotSizeCheck('abc',3),{ok:true,bytes:3,cap:3});
  assert.equal(snapshotSizeCheck('abcd',3).ok,false);
  assert.equal(snapshotSizeCheck('é',1).bytes,2,'UTF-8 bytes, not chars');
  assert.equal(snapshotSizeCheck(null).bytes,0);
});
test('round38: oversize snapshot refused, existing snapshots untouched',async()=>{
  const root=fakeRoot();
  const good=await writeSnapshot(backup(2),root,new Date(Date.UTC(2026,0,1)));
  assert.equal(good.projectCount,2);
  const before=[...root.files.keys()];
  // ~11 MB of project records: over the 10 MiB cap.
  await assert.rejects(
    ()=>writeSnapshot(backup(200,60000),root,new Date(Date.UTC(2026,0,2))),
    /over the 10 MB snapshot cap; it was not saved/);
  assert.deepEqual([...root.files.keys()],before,
    'no new/partial file, prune did not run');
  assert.deepEqual(await listSnapshots(root),[good.name]);
  // Under-cap write still works and prunes as before.
  const r2=await writeSnapshot(backup(1),root,new Date(Date.UTC(2026,0,3)));
  assert.equal(r2.projectCount,1);
  assert.equal((await listSnapshots(root)).length,2);
});

// --- 4) Cross-tab notice ---
test('round38: cross-tab announce scope (Passport routes, lazy)',()=>{
  assert.equal(crossTabShouldAnnounce('projects','#/passport'),true);
  assert.equal(crossTabShouldAnnounce('projects','#/passport/p-1'),true);
  assert.equal(crossTabShouldAnnounce('projects','#/projects'),true);
  assert.equal(crossTabShouldAnnounce('projects','#/workspace'),false,
    'workspace is covered by the app.js storage-event notice');
  assert.equal(crossTabShouldAnnounce('projects','#/'),false);
  assert.equal(crossTabShouldAnnounce('projects','#/tool/I01'),false);
  assert.equal(crossTabShouldAnnounce('settings','#/passport'),false);
  assert.equal(crossTabShouldAnnounce(null,'#/passport'),false);
  // app.js side: workspace/settings via storage events, compact inline.
  const app=src('js/app.js');
  assert.match(app,/kind==='projects'&&h\.startsWith\('#\/workspace'\)/);
  assert.match(app,/kind!=='projects'&&h\.startsWith\('#\/settings'\)/);
  assert.match(app,/finalora:\(projects-\|theme\|settings\|favorites\|recent\)/);
});
test('round38: explicit writes broadcast; foreign posts are received',async()=>{
  if(typeof BroadcastChannel==='undefined')return; // browser-only path
  const external=new BroadcastChannel('finalora-data');
  const received=new Promise(r=>external.addEventListener('message',
    e=>r(e.data),{once:true}));
  await projects.save({id:'p-ct',name:'CT',assets:[]}); // IDB/fallback write
  const msg=await Promise.race([received,
    new Promise((_,rej)=>setTimeout(()=>rej(new Error('no broadcast')),2000))]);
  assert.equal(msg.kind,'projects');
  assert.equal(typeof msg.tab,'string');
  const heard=new Promise(r=>onCrossTabChange(r));
  external.postMessage({kind:'projects',tab:'another-tab'});
  assert.equal(await Promise.race([heard,
    new Promise((_,rej)=>setTimeout(()=>rej(new Error('not heard')),2000))]),
    'projects');
  external.close();
});
test('round38: app wiring announces only, throttled, never re-routes',()=>{
  const app=src('js/app.js'),pass=src('js/passport.js');
  assert.match(pass,/onCrossTabChange\(kind=>/);
  assert.match(pass,/announce\(t\('storage\.crossTabNotice'\)\)/);
  assert.match(app,/announce\(t\('storage\.crossTabNotice'\)\)/);
  assert.match(app,/now-ctAt>=15000/);
  assert.match(pass,/now-lastCrossTabNotice>=15000/);
  const notice=app.slice(app.indexOf('const ctNotice'),
    app.indexOf("window.addEventListener('storage'"));
  assert.doesNotMatch(notice,/routeSafe|location\.hash=/,
    'notice must not destroy unsaved state by re-routing');
});

// --- Catalogue + homepage budget ---
test('round38: three new shell keys, exact count delta',()=>{
  const en=MESSAGES.en;
  assert.equal(Object.keys(en).length,549,'shell 543 + 6 (Round 55: offline/slow-load/load-failed keys)');
  for(const k of ['storage.importDegradedConfirm','storage.crossTabNotice',
      'storage.imageDecodeTimeout'])
    assert.equal(typeof en[k],'string',k);
  assert.match(t('storage.importDegradedConfirm',{error:'E'}),/\(E\)/);
  assert.match(t('storage.imageDecodeTimeout',{name:'a.png',seconds:'30'}),
    /30s/);
  assert.doesNotMatch(en['storage.crossTabNotice'],/\{\w+\}/,
    'no placeholders: bn placeholder delta is +2, not +3');
});
test('round38: homepage JS stays within the 54,000 gz budget',()=>{
  // Measured delta vs Round-37 baseline (49,552 gz, margin 4,448):
  // the three shell strings + cross-tab wiring cost real homepage
  // bytes; the Round-33 margin>=4,000 pin needs re-baselining or a
  // consolidation pass by its owner (reported, not edited here).
  const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
  const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;
  const seen=new Set(),queue=[resolve(root,'js/app.js')];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  const files=[...seen].map(f=>relative(root,f)).sort();
  const total=files.reduce((a,f)=>a+gz(f),0);
  console.log(`round38 homepage JS gz ${total} (margin ${54000-total})`);
  assert.ok(total<=54000,`homepage JS gz ${total} over budget`);
});
