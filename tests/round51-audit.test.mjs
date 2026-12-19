// Round 51 hostile audit pass 5 — regression tests.
// Each test pins a defect that previously produced a silent failure,
// a false success, data loss, a leak, or unbounded time.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {textStats} from '../js/lib/text.js';
import {planZipEntries} from '../js/lib/zip.js';
import {serializeSubtitles,shiftCues,mergeCues,resolveOverlaps,
  cuesToText} from '../js/lib/captions.js';
import {planDeletedProjectTrash} from '../js/store.js';
import {createBatchClient,createHashSession,processImageItems}
  from '../js/lib/batch.js';
import {normalizeProject,runChecks,markExport,snapshotExportState,
  restoreExportState} from '../js/passport.js';
import {writeSnapshot} from '../js/lib/opfs-backup.js';
import {createPdfDocument,wrapText} from '../js/lib/pdf-writer.js';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// --- textStats: quadratic sentence regex ---
test('round51: textStats sentence count matches legacy regex semantics',()=>{
  const legacy=t=>{
    const terminated=(t.match(/[^.!?…]+[.!?…]+/g)||[]).length;
    const tail=t.replace(/[^.!?…]+[.!?…]+/g,'');
    return terminated+(/[\p{L}\p{N}]/u.test(tail)?1:0);};
  const samples=['','Hello','Hello.','Hello. World','Hello...world',
    '. Hello. . World','...','3.14 is pi. Yes! Really? …maybe',
    'No terminator at all here','One!Two?Three.','  .  ',
    'End with space. ','123 456','Wait… what?! Done'];
  for(const s of samples)
    assert.equal(textStats(s).sentences,legacy(s),JSON.stringify(s));
});
test('round51: textStats is linear on punctuation-free text',()=>{
  const t0=Date.now();
  const s=textStats('word '.repeat(40000)); // 200k chars, no terminators
  assert.equal(s.sentences,1);
  assert.equal(s.words,40000);
  assert.ok(Date.now()-t0<2000,'must not hang (was quadratic)');
});

// --- zip dedupe: quadratic duplicate scan ---
test('round51: zip dedupe naming unchanged, incl. pre-existing suffixes',()=>{
  const names=planZipEntries([
    {name:'a.txt',size:1},{name:'a.txt',size:1},{name:'a-3.txt',size:1},
    {name:'a.txt',size:1},{name:'A.TXT',size:1},{name:'b',size:1},
    {name:'b',size:1}]).entries.map(e=>e.name);
  assert.deepEqual(names,['a.txt','a-2.txt','a-3.txt','a-4.txt',
    'A-5.TXT','b','b-2']);
});
test('round51: zip dedupe is linear-ish on many duplicates',()=>{
  const t0=Date.now();
  const {entries}=planZipEntries(
    Array.from({length:8000},()=>({name:'a.txt',size:1})));
  assert.equal(entries.length,8000);
  assert.equal(entries[7999].name,'a-8000.txt');
  assert.ok(Date.now()-t0<2000,'must not hang (was quadratic)');
});

// --- captions: silent cue loss / invalid input ---
test('round51: serializeSubtitles refuses non-finite cue times',()=>{
  assert.throws(()=>serializeSubtitles(
    [{start:0,end:1000,text:'ok'},{start:NaN,end:2000,text:'lost'}],'srt'),
    /Cue 2 has no valid/);
  assert.throws(()=>serializeSubtitles(null,'srt'),TypeError);
  assert.match(serializeSubtitles(
    [{start:0,end:1000,text:'ok'}],'srt'),/ok/);
});
test('round51: shiftCues/mergeCues refuse invalid times and offsets',()=>{
  assert.throws(()=>shiftCues([{start:NaN,end:1000,text:'x'}],0),
    /has no valid/);
  assert.throws(()=>mergeCues(
    [{cues:[{start:0,end:1,text:'x'}],offsetMs:NaN}]),
    /finite/);
  // Missing offset still means 0.
  assert.equal(mergeCues([{cues:[{start:5,end:9,text:'x'}]}])[0].start,5);
});
test('round51: resolveOverlaps negative gap cannot fake a resolution',()=>{
  const r=resolveOverlaps(
    [{index:1,start:0,end:2000,text:'a'},{index:2,start:1000,end:3000,text:'b'}],
    {gapMs:-500,minMs:400});
  assert.ok(r.cues[0].end<=1000,'trimmed cue must not still overlap');
});
test('round51: cuesToText missing text is empty, not "undefined"',()=>{
  assert.equal(cuesToText([{start:0,end:1}]),'\n');
  assert.equal(cuesToText(null),'\n');
});

// --- store trash: undo copy evicted yet success reported ---
test('round51: trash plan fails when the new undo copy itself is evicted',()=>{
  const now=Date.now();
  const existing=[{project:{id:'old',name:'x'.repeat(2100000)},
    deletedAt:now+60000,expiresAt:now+60000+86400000}];
  const plan=planDeletedProjectTrash(existing,{id:'new',name:'n'},now);
  assert.equal(plan.ok,false);
  // Normal case still plans fine.
  const ok=planDeletedProjectTrash([],{id:'new',name:'n'},now);
  assert.equal(ok.ok,true);
  assert.equal(ok.entries[0].project.id,'new');
});

// --- batch: non-byte hash input minted false digests ---
test('round51: hashBuffers rejects string/number buffers',async()=>{
  const client=createBatchClient({env:{}});
  await assert.rejects(async()=>client.hashBuffers([{name:'x',buffer:'abc'}]),
    /must be bytes/);
  await assert.rejects(async()=>client.hashBuffers([{name:'y',buffer:5}]),
    /must be bytes/);
  const ok=await client.hashBuffers(
    [{name:'z',buffer:new TextEncoder().encode('abc')}]);
  assert.equal(ok.rows[0].size,3);
});
test('round51: hash session addChunk rejects non-bytes',()=>{
  const s=createHashSession([{name:'a',size:3}]);
  assert.throws(()=>s.addChunk(0,'abc'),/must be bytes/);
  assert.throws(()=>s.addChunk(0,3),/must be bytes/);
});
test('round51: processImages validates items before dispatch',async()=>{
  const client=createBatchClient({env:{}});
  await assert.rejects(client.processImages(
    Array.from({length:2001},(_,i)=>({name:'a'+i+'.png',
      buffer:new ArrayBuffer(1)}))),
    /Too many image items/);
  await assert.rejects(client.processImages([{name:'a.png'}]),
    /needs a Blob\/File or an ArrayBuffer/);
});
test('round51: zero-byte encode / bad dimensions are failures',async()=>{
  const platform={decode:async()=>({source:{},width:10,height:10}),
    encode:async()=>new Blob([],{type:'image/png'})};
  const results=await processImageItems(
    [{name:'a.png',size:5}],{format:'image/png'},platform);
  assert.equal(results[0].ok,false);
  assert.match(results[0].error,/empty file/);
  const badDims={decode:async()=>({source:{},width:-5,height:10}),
    encode:async()=>new Blob(['x'],{type:'image/png'})};
  const r2=await processImageItems(
    [{name:'a.png',size:5}],{format:'image/png'},badDims);
  assert.equal(r2[0].ok,false);
});

// --- passport: impossible facts passed checks ---
test('round51: negative caption facts cannot pass passport checks',()=>{
  const {project}=normalizeProject({id:'p1',name:'P',
    presetId:'subtitle-qc',assets:[{id:'a1',name:'c.srt',kind:'captions',
      size:10,facts:{errors:-5,cues:-2,avgCps:-1,overlaps:-3}}]});
  const checks=runChecks(project);
  assert.notEqual(checks.captions.state,'Passed');
  assert.notEqual(checks['reading-speed'].state,'Passed');
  assert.notEqual(checks.overlaps.state,'Passed');
});
test('round51: sane caption facts still pass',()=>{
  const {project}=normalizeProject({id:'p1',name:'P',
    presetId:'subtitle-qc',assets:[{id:'a1',name:'c.srt',kind:'captions',
      size:10,facts:{errors:0,cues:12,avgCps:10,overlaps:0}}]});
  const checks=runChecks(project);
  assert.equal(checks.captions.state,'Passed');
  assert.equal(checks['reading-speed'].state,'Passed');
  assert.equal(checks.overlaps.state,'Passed');
});

// --- passport: export rollback was a no-op (shallow snapshot) ---
test('round51: export snapshot/restore actually rolls back marks',()=>{
  const {project}=normalizeProject({id:'p1',name:'P',
    presetId:'youtube',assets:[]});
  project.checks={manifest:{state:'Not tested',detail:'x'}};
  const historyBefore=project.history.length;
  const snap=snapshotExportState(project);
  markExport(project,['manifest']);
  assert.ok(project.exports.manifestAt);
  restoreExportState(project,snap);
  assert.equal(project.exports.manifestAt,undefined);
  assert.equal(project.checks.manifest.state,'Not tested');
  assert.equal(project.history.length,historyBefore);
});
test('round51: passport asset add enforces maxAssets before inspecting',()=>{
  const src=read('js/passport.js');
  const at=src.indexOf('PASSPORT_LIMITS.maxAssets-target.assets.length');
  assert.ok(at>0,'cap check present');
  assert.ok(at<src.indexOf('target.assets.push(asset)'),
    'cap enforced before push');
});

// --- scaffolds: cleanup dispatch on replace/reset ---
test('round51: document/video scaffolds dispatch cleanup on replace',()=>{
  const doc=read('js/tools/document.js');
  const docTool=doc.slice(doc.indexOf('function docTool'),
    doc.indexOf('function checkFilesAllowEmpty'));
  assert.equal((docTool.match(/finalora:cleanup/g)||[]).length,3,
    'replace + reset + session-remove/teardown dispatch (Round 68)');
  const vid=read('js/tools/video.js');
  const videoTool=vid.slice(vid.indexOf('function videoTool'),
    vid.indexOf('function exportEnginePanel'));
  // Round 67: unloadTool() (defined earlier) also dispatches; the
  // replace-path dispatch is the one inside loadFile, after load.
  const loadFn=videoTool.slice(videoTool.indexOf('async function loadFile'));
  const loadAt=loadFn.indexOf('await loadVideo(file)');
  const cleanAt=loadFn.indexOf("dispatchEvent(new CustomEvent('finalora:cleanup'))");
  const disposeAt=loadFn.indexOf('dispose();',cleanAt);
  assert.ok(cleanAt>loadAt&&disposeAt>cleanAt,
    'cleanup after successful load, before dispose');
});

// --- OPFS: any error treated as name-free could overwrite ---
test('round51: OPFS non-NotFound probe error does not overwrite',async()=>{
  const files=new Map();
  const dir={async getFileHandle(name,opts={}){
      if(!opts.create)throw Object.assign(
        new Error('permission denied'),{name:'NotAllowedError'});
      files.set(name,'overwritten');
      return{async createWritable(){return{
        async write(){},async close(){},async abort(){}};},
        async getFile(){return{text:async()=>'',size:0};}};},
    async removeEntry(n){files.delete(n);},
    async *values(){for(const n of files.keys())yield{kind:'file',name:n};}};
  const root={getDirectoryHandle:async()=>dir};
  await assert.rejects(
    writeSnapshot({backupVersion:3,projects:[{id:'a'}]},root),
    /permission denied/);
  assert.equal(files.size,0,'nothing written over an existing snapshot');
});

// --- PDF writer: hostile geometry infinite loop ---
test('round51: pdf table with negative leading terminates',()=>{
  const doc=createPdfDocument();
  doc.table({columns:[{label:'A very long header label that wraps '
      .repeat(10),width:20},{label:'B',width:20}],
    rows:[['x','y'],['z','w']],fontSize:-3,leading:-5});
  const bytes=doc.build();
  assert.ok(bytes.length>0);
});
test('round51: wrapText hostile geometry is normalised',()=>{
  assert.ok(wrapText('hello world',0,{size:0}).length>=1);
  assert.ok(wrapText('hello world',-50,{size:-2}).length>=1);
});
