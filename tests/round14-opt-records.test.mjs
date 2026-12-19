// Round 14 child B: image-optimization record producer (I01/I05) +
// Passport import/read. Pure logic + injected storage stubs + static
// wiring assertions (no browser; rendered QA is not claimed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeOptRecord,normalizeOptRecords,mergeOptRecords,
  matchOptRecord,optRecordToFacts,loadOptRecords,saveOptRecords,
  addOptRecords,clearOptRecords,OPT_RECORDS_STORAGE_KEY,OPT_RECORDS_MAX}
  from '../js/lib/opt-records.js';
import {normalizeProject,applyOptRecordsToProject,
  imageOptimizationRecords} from '../js/passport.js';

const base=(over={})=>({tool:'I01',originalName:'photo.png',
  outputName:'photo-finalora.jpg',originalSizeBytes:2000,
  optimizedSizeBytes:500,optimizedFormat:'image/jpeg',
  optimizedWidth:1280,optimizedHeight:720,quality:85,...over});
const stored=(over={})=>makeOptRecord(base({
  id:'opt-test-1',createdAt:'2026-12-18T10:00:00.000Z',...over}));

function stubStorage(initial={}){
  const map=new Map(Object.entries(initial));
  return {map,
    getItem:k=>map.has(k)?map.get(k):null,
    setItem:(k,v)=>map.set(k,String(v)),
    removeItem:k=>map.delete(k)};
}

// ---- makeOptRecord ---------------------------------------------------------
test('make: measured record shape, format normalized, savings computed',()=>{
  const r=stored();
  assert.equal(r.v,1);assert.equal(r.tool,'I01');
  assert.equal(r.optimizedFormat,'jpeg'); // MIME -> short form
  assert.equal(r.savingsPct,75);
  assert.equal(r.quality,85);
  assert.equal(makeOptRecord(base({optimizedFormat:'jpg'})).optimizedFormat,
    'jpeg');
  assert.equal(makeOptRecord(base({optimizedFormat:'webp'})).optimizedFormat,
    'webp');
  // PNG: quality not applicable -> null, never invented.
  assert.equal(makeOptRecord(base({optimizedFormat:'image/png',
    quality:null})).quality,null);
  // Larger output is honest negative savings, not clamped away.
  assert.equal(makeOptRecord(base({optimizedSizeBytes:3000})).savingsPct,-50);
  // Generated identity when the producer does not supply one.
  const gen=makeOptRecord(base());
  assert.match(gen.id,/^opt-/);assert.ok(Date.parse(gen.createdAt)>0);
});

test('make: invalid measured values return null (documented, no throw)',()=>{
  for(const bad of [
    null,undefined,'x',[],{},
    base({tool:'I02'}),base({tool:'I15'}),
    base({originalName:''}),base({outputName:'   '}),
    base({originalName:42}),
    base({originalSizeBytes:0}),base({optimizedSizeBytes:-5}),
    base({originalSizeBytes:NaN}),base({optimizedSizeBytes:Infinity}),
    base({originalSizeBytes:'2000'}),base({optimizedSizeBytes:12.5}),
    base({optimizedWidth:0}),base({optimizedHeight:-1}),
    base({optimizedWidth:100001}),
    base({optimizedFormat:'image/svg+xml'}),base({optimizedFormat:''}),
    base({quality:0}),base({quality:101}),base({quality:'85'}),
    base({v:2}),
  ])assert.equal(makeOptRecord(bad),null,JSON.stringify(bad));
  // Long names are capped, control characters stripped.
  const long=makeOptRecord(base({outputName:'a'.repeat(500)+'.jpg',
    originalName:'pho\u0000to.png'}));
  assert.equal(long.outputName.length,300);
  assert.equal(long.originalName,'photo.png');
});

// ---- normalize / merge -----------------------------------------------------
test('normalize: drops invalid/hostile, dedupes, caps 100 newest-first',()=>{
  const hostile=JSON.parse('{"__proto__":{"polluted":true},"v":1,'
    +'"id":"opt-evil","createdAt":"2026-12-18T10:00:00.000Z","tool":"I01",'
    +'"originalName":"a.png","outputName":"a.jpg","originalSizeBytes":10,'
    +'"optimizedSizeBytes":5,"optimizedFormat":"jpeg",'
    +'"optimizedWidth":10,"optimizedHeight":10,"quality":80}');
  const out=normalizeOptRecords([hostile,stored(),
    {...stored(),id:'opt-ctor',constructor:{x:1}},
    {...stored(),id:undefined},               // no identity -> dropped
    {...stored(),createdAt:'not-a-date'},     // no provenance -> dropped
    'junk',null,42]);
  assert.deepEqual(out.map(r=>r.id),['opt-test-1']);
  assert.equal({}.polluted,undefined);
  assert.deepEqual(normalizeOptRecords('nope'),[]);
  assert.deepEqual(normalizeOptRecords(null),[]);

  const many=Array.from({length:130},(_,i)=>stored({
    id:`opt-${i}`,
    createdAt:new Date(Date.UTC(2026,11,18,10,0,i)).toISOString()}));
  const capped=normalizeOptRecords(many);
  assert.equal(capped.length,OPT_RECORDS_MAX);
  assert.equal(capped[0].id,'opt-129'); // newest first
  assert.ok(!capped.some(r=>r.id==='opt-0'));
  // Duplicate id: newest wins.
  const dup=normalizeOptRecords([stored({optimizedSizeBytes:111}),
    stored({optimizedSizeBytes:222,
      createdAt:'2026-12-18T11:00:00.000Z'})]);
  assert.equal(dup.length,1);assert.equal(dup[0].optimizedSizeBytes,222);
});

test('merge: incoming wins id conflicts, result normalized + capped',()=>{
  const a=stored({id:'opt-a'}),b=stored({id:'opt-b',
    createdAt:'2026-12-18T09:00:00.000Z'});
  const bNew=stored({id:'opt-b',optimizedSizeBytes:999,
    createdAt:'2026-12-18T12:00:00.000Z'});
  const merged=mergeOptRecords([a,b],[bNew]);
  assert.deepEqual(merged.map(r=>r.id),['opt-b','opt-a']);
  assert.equal(merged[0].optimizedSizeBytes,999);
  assert.deepEqual(mergeOptRecords(null,null),[]);
});

// ---- matching --------------------------------------------------------------
test('match: exact name+size preferred, name-only labelled weaker',()=>{
  const exact=stored({id:'opt-exact'});
  const sameNameOtherSize=stored({id:'opt-other',optimizedSizeBytes:700,
    createdAt:'2026-12-18T11:00:00.000Z'});
  const m=matchOptRecord([sameNameOtherSize,exact],
    {name:'photo-finalora.jpg',sizeBytes:500});
  assert.equal(m.match,'exact');assert.equal(m.record.id,'opt-exact');
  // Size differs (file re-encoded/renamed copy): single name match is
  // returned but honestly labelled name-only.
  const weak=matchOptRecord([exact],
    {name:'photo-finalora.jpg',sizeBytes:12345});
  assert.equal(weak.match,'name-only');assert.equal(weak.record.id,'opt-exact');
  // Unknown asset size can only ever be name-only.
  assert.equal(matchOptRecord([exact],
    {name:'photo-finalora.jpg'}).match,'name-only');
});

test('match: ambiguity is reported, never guessed; no match is null',()=>{
  const a=stored({id:'opt-a'});
  const b=stored({id:'opt-b',originalSizeBytes:4000,
    createdAt:'2026-12-18T11:00:00.000Z'});
  // Two exact name+size records with different originals: ambiguous.
  const amb=matchOptRecord([a,b],{name:'photo-finalora.jpg',sizeBytes:500});
  assert.equal(amb.match,'ambiguous');assert.equal(amb.record,null);
  assert.equal(amb.candidateCount,2);
  // Two name-only candidates: ambiguous too.
  assert.equal(matchOptRecord([a,b],
    {name:'photo-finalora.jpg',sizeBytes:1}).match,'ambiguous');
  assert.equal(matchOptRecord([a],{name:'other.jpg',sizeBytes:500}),null);
  assert.equal(matchOptRecord([a],{name:'',sizeBytes:500}),null);
  assert.equal(matchOptRecord(null,{name:'x.jpg'}),null);
  // Case-sensitive: a differently-cased name is not a match.
  assert.equal(matchOptRecord([a],
    {name:'Photo-Finalora.jpg',sizeBytes:500}),null);
});

// ---- facts -----------------------------------------------------------------
test('facts: only the Passport OPT_KEYS, quality omitted when null',()=>{
  assert.deepEqual(optRecordToFacts(stored()),{
    originalSizeBytes:2000,optimizedSizeBytes:500,optimizedFormat:'jpeg',
    optimizedWidth:1280,optimizedHeight:720,quality:85,tool:'I01'});
  const png=optRecordToFacts(stored({optimizedFormat:'image/png',
    quality:null}));
  assert.ok(!('quality' in png));assert.equal(png.optimizedFormat,'png');
  assert.deepEqual(optRecordToFacts(null),{});
  assert.deepEqual(optRecordToFacts({tool:'I01'}),{});
});

// ---- storage ---------------------------------------------------------------
test('storage: save/load/add/clear round-trip via injected stub',()=>{
  const s=stubStorage();
  assert.deepEqual(loadOptRecords(s),{ok:true,records:[]});
  const added=addOptRecords([stored()],s);
  assert.equal(added.ok,true);assert.equal(added.added,1);
  assert.ok(s.map.has(OPT_RECORDS_STORAGE_KEY));
  const loaded=loadOptRecords(s);
  assert.equal(loaded.ok,true);assert.equal(loaded.records.length,1);
  assert.equal(loaded.records[0].outputName,'photo-finalora.jpg');
  const more=addOptRecords([stored({id:'opt-2',tool:'I05',
    createdAt:'2026-12-18T12:00:00.000Z'})],s);
  assert.equal(more.added,1);assert.equal(more.records.length,2);
  assert.equal(saveOptRecords([],s).ok,true);
  assert.deepEqual(loadOptRecords(s).records,[]);
  addOptRecords([stored()],s);
  assert.deepEqual(clearOptRecords(s),{ok:true,records:[]});
  assert.deepEqual(loadOptRecords(s).records,[]);
});

test('storage: failures are honest {ok:false}, never a claimed save',()=>{
  const quota={getItem:()=>null,
    setItem:()=>{throw new Error('QuotaExceededError');},
    removeItem:()=>{throw new Error('blocked');}};
  const saved=saveOptRecords([stored()],quota);
  assert.equal(saved.ok,false);assert.deepEqual(saved.records,[]);
  assert.match(saved.error,/could not be saved/);
  const added=addOptRecords([stored()],quota);
  assert.equal(added.ok,false);assert.equal(added.added,0);
  assert.equal(clearOptRecords(quota).ok,false);

  const unreadable={getItem:()=>{throw new Error('denied');},
    setItem:()=>{},removeItem:()=>{}};
  assert.equal(loadOptRecords(unreadable).ok,false);
  // addOptRecords must not overwrite what it could not read.
  let wrote=false;
  const corrupt=stubStorage({[OPT_RECORDS_STORAGE_KEY]:'{not json'});
  corrupt.setItem=()=>{wrote=true;};
  const res=addOptRecords([stored()],corrupt);
  assert.equal(res.ok,false);assert.equal(wrote,false);
  assert.match(res.error,/corrupted/);
  const wrongShape=stubStorage({[OPT_RECORDS_STORAGE_KEY]:'{"a":1}'});
  assert.equal(loadOptRecords(wrongShape).ok,false);
  // No storage at all (Node default): honest failure, no throw.
  assert.equal(loadOptRecords(null).ok,false);
  assert.equal(saveOptRecords([stored()],null).ok,false);
  assert.equal(addOptRecords([],stubStorage()).ok,false);
});

// ---- Passport apply --------------------------------------------------------
const SHA='a'.repeat(64);
const imgAsset=(over={})=>({name:'photo-finalora.jpg',size:500,
  type:'image/jpeg',kind:'image',addedAt:'2026-12-18T10:05:00.000Z',
  sha256:SHA,recordSource:'device-inspection',
  facts:{width:1280,height:720},...over});
const projectWith=assets=>normalizeProject({id:'p-r14',name:'Launch',
  presetId:'youtube',createdAt:Date.parse('2026-12-18T09:00:00Z'),
  updatedAt:Date.parse('2026-12-18T11:00:00Z'),assets,
  checklist:[],sources:[],history:[],checks:{}}).project;

test('passport apply: exact/name-only/unmatched/ambiguous counts + facts',()=>{
  const project=projectWith([
    imgAsset(),                                            // exact
    imgAsset({name:'batch.jpg',size:999,sha256:'b'.repeat(64)}), // name-only
    imgAsset({name:'lonely.jpg',size:10,sha256:'c'.repeat(64)}), // unmatched
    imgAsset({name:'dupe.jpg',size:300,sha256:'d'.repeat(64)}),  // ambiguous
    {name:'clip.mp4',size:1000,type:'video/mp4',kind:'video',
     addedAt:null,sha256:'e'.repeat(64),
     recordSource:'device-inspection',facts:{width:1920,height:1080}},
  ]);
  const records=[stored(),
    stored({id:'opt-batch',tool:'I05',originalName:'batch.png',
      outputName:'batch.jpg',optimizedSizeBytes:400,
      createdAt:'2026-12-18T10:01:00.000Z'}),
    stored({id:'opt-dupe-1',outputName:'dupe.jpg',optimizedSizeBytes:300,
      createdAt:'2026-12-18T10:02:00.000Z'}),
    stored({id:'opt-dupe-2',outputName:'dupe.jpg',optimizedSizeBytes:300,
      originalSizeBytes:9000,createdAt:'2026-12-18T10:03:00.000Z'})];
  const report=applyOptRecordsToProject(project,records);
  assert.deepEqual({matched:report.matched,exact:report.exact,
    nameOnly:report.nameOnly,unmatched:report.unmatched,
    ambiguous:report.ambiguous},
    {matched:2,exact:1,nameOnly:1,unmatched:1,ambiguous:1});

  const [exactAsset,weakAsset,lonely,dupe]=project.assets;
  assert.equal(exactAsset.facts.originalSizeBytes,2000);
  assert.equal(exactAsset.facts.optimizedSizeBytes,500);
  assert.equal(exactAsset.facts.optimizationSource,'image-studio-record');
  assert.equal(exactAsset.facts.optimizationMatch,'exact');
  assert.equal(exactAsset.facts.width,1280); // inspection facts preserved
  assert.equal(weakAsset.facts.optimizationMatch,'name-only');
  assert.equal(lonely.facts.originalSizeBytes,undefined);
  assert.equal(dupe.facts.originalSizeBytes,undefined); // not guessed

  // Facts survive a normalizeProject round-trip (sanitizeFacts allows
  // the provenance keys) and the reader reports them honestly.
  const round=projectWith(project.assets);
  assert.equal(round.assets[0].facts.optimizationSource,
    'image-studio-record');
  const read=imageOptimizationRecords(round);
  assert.equal(read.status,'partial');
  assert.equal(read.records[0].status,'recorded');
  assert.equal(read.records[0].savingsPct,75);
  assert.equal(read.records[1].optimizationMatch,'name-only');
  assert.match(read.records[1].note,/filename only/);
  assert.match(read.records[2].note,/I01\/I05/);
});

// ---- static wiring ---------------------------------------------------------
test('wiring: explicit producer buttons in I01/I05, I02 unchanged',()=>{
  // Round 49: I01/I05 bodies in lazy group modules; read them too.
  const src=readFileSync(new URL('../js/tools/image.js',import.meta.url),'utf8')
    +['encode','geometry','inspect','compose'].map(g=>readFileSync(
      new URL(`../js/tools/image-${g}.js`,import.meta.url),'utf8')).join('')
    +readFileSync(new URL('../js/lib/i18n-image.js',import.meta.url),
    'utf8'); // Round 21 catalogue
  assert.match(src,/Save optimization record for Passport/);
  assert.match(src,/Save optimization records for Passport/);
  // encodeControls is opt-in; only I01 passes the tool id.
  assert.match(src,/optRecordTool=null/);
  assert.equal((src.match(/optRecordTool:'I01'/g)||[]).length,1);
  assert.ok(!/optRecordTool:'I02'/.test(src));
  // Target-size path and I05 batch both offer the save.
  assert.match(src,/showOptRecordSave\(targetOptBox/);
  assert.match(src,/showOptRecordSave\(optBox,okResults\.map/);
  assert.match(src,/tool:'I05'/);
  // Saving happens only inside the button handler, never automatically:
  // addOptRecords is called exactly once, in showOptRecordSave's onclick.
  assert.equal((src.match(/addOptRecords\(/g)||[]).length,1);
  const handler=src.slice(src.indexOf('function showOptRecordSave'),
    src.indexOf('function encodeControls'));
  assert.ok(handler.indexOf('btn.onclick')<handler.indexOf('addOptRecords('));
  // PNG quality is recorded as null in every producer path (I01 target,
  // I01 encode, I05 batch plan — Round 22 added the third).
  assert.equal((src.match(/quality:fmt\.value==='image\/png'\?null/g)||[])
    .length,3);
});

test('wiring: Passport import/clear UI with honest counts',()=>{
  const src=readFileSync(new URL('../js/passport.js',import.meta.url),
    'utf8')+readFileSync(new URL('../js/lib/i18n-passport.js',import.meta.url),'utf8'); // Round 23: UI copy in lazy catalogue
  assert.match(src,/Import optimization records from Image Studio/);
  assert.match(src,/Clear stored optimization records/);
  assert.match(src,/optimization record\(s\) stored locally/);
  assert.match(src,/ambiguous \(not applied\)/);
  assert.match(src,/Name-only match\(es\), weaker evidence/);
  // Import is gated on image assets and goes through the existing
  // invalidate/history/persist path.
  assert.match(src,/project\.assets\.some\(a=>a\.kind==='image'\)/);
  const section=src.slice(src.indexOf('Image optimization records: explicit'),
    src.indexOf('// Checklist'));
  assert.ok(section.indexOf('applyOptRecordsToProject')
    <section.indexOf('invalidateChecks(project)'));
  assert.ok(section.includes('persistProject(project,st)'));
});
