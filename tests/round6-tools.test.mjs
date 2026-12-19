// Round 6: custom workflow presets (validation, storage, import/export,
// built-in immutability) + Document Lab pure helpers (page ranges,
// metadata sanitising, bulk page ops, checklist export, inventory).
import test from 'node:test';
import assert from 'node:assert/strict';
import {WORKFLOW_PRESETS,CHECK_DEFS,CUSTOM_PRESET_LIMITS,
  CUSTOM_PRESET_STORAGE_KEY,slugifyPresetId,validatePreset,
  loadCustomPresets,saveCustomPreset,deleteCustomPreset,allPresets,
  findPreset,exportCustomPresets,importCustomPresets}
  from '../js/lib/presets.js';
import {parsePageRanges,sanitizePdfMetadata,bulkRotatePages,
  bulkRemovePages,reversePageOrder,documentChecklistExport,
  summarizeInventory,inventoryMarkdown} from '../js/tools/document.js';

const fakeStorage=()=>{const d=new Map();return{
  getItem:k=>d.has(k)?d.get(k):null,
  setItem:(k,v)=>d.set(k,String(v)),
  removeItem:k=>d.delete(k),_d:d};};

test('validatePreset normalises a good preset',()=>{
  const {ok,errors,preset}=validatePreset(
    {name:'  Client   Video Handover ',checks:['hash','hash','inventory'],
     guidance:'  Ship it. '},{now:'2026-12-18T10:00:00Z'});
  assert.equal(ok,true);assert.deepEqual(errors,[]);
  assert.equal(preset.id,'client-video-handover');
  assert.equal(preset.name,'Client Video Handover');
  assert.deepEqual(preset.checks,['hash','inventory']); // deduped
  assert.equal(preset.guidance,'Ship it.');
  assert.equal(preset.custom,true);
  assert.equal(preset.version,'Custom · 2026-12-18');
  assert.equal(preset.updatedAt,'2026-12-18T10:00:00.000Z');
  assert.equal(preset.createdAt,preset.updatedAt);
});

test('validatePreset preserves a stored updatedAt when now is not given',()=>{
  const {preset}=validatePreset({name:'Old One',checks:['hash'],
    updatedAt:'2026-01-02T03:04:05Z',createdAt:'2025-12-31T00:00:00Z'});
  assert.equal(preset.version,'Custom · 2026-01-02');
  assert.equal(preset.createdAt,'2025-12-31T00:00:00.000Z');
});

test('validatePreset rejects bad name, checks, guidance, id',()=>{
  const bad=(input,pattern,opts)=>{const r=validatePreset(input,opts);
    assert.equal(r.ok,false);assert.equal(r.preset,null);
    assert.match(r.errors.join(' '),pattern);};
  bad(null,/must be an object/);
  bad({name:'x',checks:['hash']},/Name must be/);
  bad({name:'n'.repeat(61),checks:['hash']},/Name must be/);
  bad({name:'Good Name',checks:[]},/at least 1 check/);
  bad({name:'Good Name',checks:['hash','nope']},/Unknown check id.*nope/);
  bad({name:'Good Name',checks:'hash'},/list of check ids/);
  bad({name:'Good Name',checks:['hash'],guidance:'g'.repeat(501)},
    /Guidance must be at most 500/);
  bad({name:'Good Name',checks:['hash'],id:'Bad Id!'},/lowercase slug/);
  bad({name:'YouTube',checks:['hash']},/built-in preset id/);
  bad({name:'Taken Name',checks:['hash']},/already exists/,
    {existingIds:['taken-name']});
  // Every known check at once is allowed (cap = number of CHECK_DEFS).
  const all=validatePreset({name:'Everything',checks:Object.keys(CHECK_DEFS)});
  assert.equal(all.ok,true);
  assert.equal(all.preset.checks.length,CUSTOM_PRESET_LIMITS.checksMax);
});

test('slugifyPresetId folds accents and punctuation',()=>{
  assert.equal(slugifyPresetId('Café Über Flow!'),'cafe-uber-flow');
  assert.equal(slugifyPresetId('  --A  B-- '),'a-b');
  assert.equal(slugifyPresetId('!!!'),'');
});

test('custom presets: save/load/edit/delete round-trip',()=>{
  const s=fakeStorage();
  const saved=saveCustomPreset({name:'My Flow',checks:['hash']},
    {storage:s,now:'2026-12-18T09:00:00Z'});
  assert.equal(saved.id,'my-flow');
  assert.deepEqual(loadCustomPresets(s).map(p=>p.id),['my-flow']);
  assert.ok(s._d.has(CUSTOM_PRESET_STORAGE_KEY));
  // Edit: same id upserts, createdAt preserved, updatedAt/version bump.
  const edited=saveCustomPreset(
    {id:'my-flow',name:'My Flow v2',checks:['hash','manifest']},
    {storage:s,now:'2026-12-19T09:00:00Z'});
  assert.equal(edited.createdAt,'2026-12-18T09:00:00.000Z');
  assert.equal(edited.version,'Custom · 2026-12-19');
  assert.equal(loadCustomPresets(s).length,1);
  assert.equal(findPreset('my-flow',s).name,'My Flow v2');
  assert.equal(deleteCustomPreset('my-flow',s),true);
  assert.equal(deleteCustomPreset('my-flow',s),false);
  assert.deepEqual(loadCustomPresets(s),[]);
});

test('allPresets merges built-ins first; built-ins are immutable',()=>{
  const s=fakeStorage();
  saveCustomPreset({name:'Mine',checks:['hash']},s);
  const all=allPresets(s);
  assert.equal(all.length,WORKFLOW_PRESETS.length+1);
  assert.deepEqual(all.slice(0,8).map(p=>p.id),
    WORKFLOW_PRESETS.map(p=>p.id));
  assert.equal(all[8].custom,true);
  assert.ok(Object.isFrozen(WORKFLOW_PRESETS));
  assert.ok(Object.isFrozen(WORKFLOW_PRESETS[0]));
  assert.ok(Object.isFrozen(WORKFLOW_PRESETS[0].checks));
  assert.throws(()=>{WORKFLOW_PRESETS[0].name='Hacked';},TypeError);
  assert.throws(()=>{WORKFLOW_PRESETS.push({id:'x'});},TypeError);
  assert.throws(()=>deleteCustomPreset('youtube',s),/built-in/);
  assert.throws(()=>saveCustomPreset({id:'youtube',name:'YT2',
    checks:['hash']},s),/built-in/);
  // Mutating a returned custom copy does not touch storage.
  all[8].checks.push('manifest');all[8].name='Changed';
  assert.deepEqual(loadCustomPresets(s)[0].checks,['hash']);
  assert.equal(loadCustomPresets(s)[0].name,'Mine');
});

test('storage guards: corrupt data dropped, cap enforced, no-storage honest',()=>{
  const s=fakeStorage();
  s.setItem(CUSTOM_PRESET_STORAGE_KEY,'{not json');
  assert.deepEqual(loadCustomPresets(s),[]);
  s.setItem(CUSTOM_PRESET_STORAGE_KEY,JSON.stringify([
    {name:'Good One',checks:['hash']},
    {name:'Bad Checks',checks:['nope']},
    {id:'youtube',name:'Impostor',checks:['hash']},
    {name:'Good One',checks:['manifest']}, // duplicate id
    'garbage']));
  assert.deepEqual(loadCustomPresets(s).map(p=>p.id),['good-one']);
  // Cap: seed a full store, a new save must refuse, an edit must work.
  const full=fakeStorage();
  for(let i=0;i<CUSTOM_PRESET_LIMITS.maxPresets;i++)
    saveCustomPreset({name:`Preset ${i}`,checks:['hash']},full);
  assert.throws(()=>saveCustomPreset({name:'One More',checks:['hash']},full),
    /limit reached/);
  saveCustomPreset({id:'preset-0',name:'Preset 0 edited',checks:['hash']},full);
  assert.equal(loadCustomPresets(full).length,CUSTOM_PRESET_LIMITS.maxPresets);
  // Node has no localStorage: reads are empty/built-ins, writes throw.
  assert.deepEqual(loadCustomPresets(),[]);
  assert.equal(allPresets().length,WORKFLOW_PRESETS.length);
  assert.throws(()=>saveCustomPreset({name:'No Store',checks:['hash']}),
    /storage is unavailable/);
  const blocked={getItem:()=>null,setItem:()=>{throw new Error('quota');}};
  assert.throws(()=>saveCustomPreset({name:'Blocked',checks:['hash']},blocked),
    /full or blocked/);
});

test('export/import round-trip with duplicate and invalid skips',()=>{
  const a=fakeStorage(),b=fakeStorage();
  saveCustomPreset({name:'Alpha',checks:['hash']},a);
  saveCustomPreset({name:'Beta',checks:['inventory','manifest'],
    guidance:'g'},a);
  const exported=exportCustomPresets(a);
  assert.equal(exported.format,'finalora-custom-presets');
  assert.equal(exported.presets.length,2);
  const first=importCustomPresets(JSON.stringify(exported),b);
  assert.equal(first.added.length,2);assert.deepEqual(first.skipped,[]);
  assert.deepEqual(loadCustomPresets(b).map(p=>p.id),['alpha','beta']);
  // Re-import: duplicates skipped, never overwritten.
  const again=importCustomPresets(exported,b);
  assert.equal(again.added.length,0);
  assert.equal(again.skipped.length,2);
  assert.match(again.skipped[0].reason,/already exists/);
  // Bare array + invalid entries.
  const mixed=importCustomPresets([
    {name:'Gamma',checks:['captions']},
    {name:'Bad',checks:['nope']},
    {id:'youtube',name:'Impostor',checks:['hash']}],b);
  assert.deepEqual(mixed.added.map(p=>p.id),['gamma']);
  assert.equal(mixed.skipped.length,2);
  assert.throws(()=>importCustomPresets('{oops',b),/not valid JSON/);
  assert.throws(()=>importCustomPresets({nope:1},b),/No preset list/);
});

test('parsePageRanges parses and bounds-checks',()=>{
  assert.deepEqual(parsePageRanges('1-3, 5, 8-10',10),[[1,3],[5,5],[8,10]]);
  assert.throws(()=>parsePageRanges('',10),/at least one/);
  assert.throws(()=>parsePageRanges('a-b',10),/Cannot parse/);
  assert.throws(()=>parsePageRanges('0-2',10),/outside 1–10/);
  assert.throws(()=>parsePageRanges('9-11',10),/outside 1–10/);
  assert.throws(()=>parsePageRanges('5-3',10),/outside 1–10/);
});

test('sanitizePdfMetadata cleans, caps and dedupes keywords',()=>{
  const m=sanitizePdfMetadata({title:'  A\n\tTitle  ',author:'x'.repeat(300),
    subject:'s'.repeat(600),keywords:'Money, coins; money, ,Coins, history'});
  assert.equal(m.title,'A Title');
  assert.equal(m.author.length,200);
  assert.equal(m.subject.length,500);
  assert.deepEqual(m.keywords,['Money','coins','history']);
  assert.deepEqual(sanitizePdfMetadata({}),
    {title:'',author:'',subject:'',keywords:[]});
  const many=sanitizePdfMetadata(
    {keywords:Array.from({length:30},(_,i)=>'k'+i)});
  assert.equal(many.keywords.length,20);
});

test('bulk page ops are pure and range-aware',()=>{
  const order=[1,2,3,4].map(page=>({page,rotate:0,remove:false}));
  const rotated=bulkRotatePages(order,[[2,3]],90);
  assert.deepEqual(rotated.map(o=>o.rotate),[0,90,90,0]);
  assert.deepEqual(order.map(o=>o.rotate),[0,0,0,0]); // input untouched
  assert.deepEqual(bulkRotatePages(order,null,-90).map(o=>o.rotate),
    [270,270,270,270]);
  assert.throws(()=>bulkRotatePages(order,null,45),/multiple of 90/);
  const removed=bulkRemovePages(order,[[4,4]],true);
  assert.deepEqual(removed.map(o=>o.remove),[false,false,false,true]);
  assert.deepEqual(bulkRemovePages(removed,null,false).map(o=>o.remove),
    [false,false,false,false]);
  assert.deepEqual(reversePageOrder(order).map(o=>o.page),[4,3,2,1]);
  assert.deepEqual(order.map(o=>o.page),[1,2,3,4]);
});

test('documentChecklistExport produces txt/md/json from one state',()=>{
  const exp=documentChecklistExport({
    files:[{name:'a.pdf',size:2048}],
    items:[{label:'One',done:true},{label:'Two',done:false}],
    generatedAt:'2026-12-18T00:00:00.000Z'});
  assert.match(exp.text,/\[x\] One/);assert.match(exp.text,/1\/2 complete/);
  assert.match(exp.markdown,/# Document Publishing Checklist/);
  assert.match(exp.markdown,/- \[ \] Two/);
  assert.equal(exp.json.complete,1);assert.equal(exp.json.total,2);
  assert.deepEqual(exp.json.files,[{name:'a.pdf',sizeBytes:2048}]);
});

test('summarizeInventory + inventoryMarkdown',()=>{
  const rows=[
    {name:'a.PDF',size:100,type:'application/pdf',sha256:'h1'},
    {name:'b.pdf',size:50,type:'application/pdf',sha256:'h1'},
    {name:'notes',size:10,type:'text/plain',sha256:'h2'},
    {name:'we|rd.txt',size:5,type:'text/plain',sha256:'h3'}];
  const sum=summarizeInventory(rows);
  assert.equal(sum.fileCount,4);assert.equal(sum.totalBytes,165);
  assert.deepEqual(sum.byExtension[0],{extension:'pdf',count:2,bytes:150});
  assert.ok(sum.byExtension.some(e=>e.extension==='(none)'));
  assert.deepEqual(sum.duplicateGroups,[{sha256:'h1',names:['a.PDF','b.pdf']}]);
  const md=inventoryMarkdown(rows,{generatedAt:'T'});
  assert.match(md,/# Document inventory/);
  assert.match(md,/we\\\|rd\.txt/); // pipe escaped in table
  assert.match(md,/Exact duplicates/);
  assert.match(inventoryMarkdown([rows[2]],{generatedAt:'T'}),
    /1 file\(s\)/);
});
