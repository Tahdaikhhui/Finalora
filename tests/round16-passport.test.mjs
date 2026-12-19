// Round 16 workstream A: Passport compliance partials — designated
// thumbnail inspection, PDF page count via lazy vendored pdf-lib,
// BS.1770 loudness (legacy estimate compat), project delete undo trash.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeProject,runChecks,passportCompleteness,
  thumbnailInspection,imageFormatOf,
  designatedThumbnail,shapeLoudnessFacts,shapePdfPageCountFacts,
  measurePdfPageCount,prepareRestoredProject,parseProjectImport,
  PASSPORT_LIMITATIONS,PASSPORT_LIMITS} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildManifest,buildSummaryCsv,buildReportHtml}
  from '../js/lib/passport-exports.js';
import {normalizeDeletedProjects,planDeletedProjectTrash,
  DELETED_PROJECT_LIMITS} from '../js/store.js';
import {measureLoudness} from '../js/lib/loudness.js';

const SHA='a'.repeat(64);
const asset=(over={})=>({id:'a-1',name:'thumb.png',size:500000,type:'image/png',
  kind:'image',addedAt:'2026-12-18T00:00:00.000Z',sha256:SHA,
  recordSource:'device-inspection',facts:{width:1280,height:720,aspect:'16:9'},
  ...over});
const project=(over={})=>normalizeProject({id:'p-test1',name:'Launch film',
  presetId:'youtube',createdAt:1766016000000,updatedAt:1766016000000,
  assets:[asset()],checklist:[],sources:[],history:[],checks:{},...over}).project;

test('thumbnail: designated asset inspected with measured facts + guidance verdicts',()=>{
  const p=project({thumbnailAssetId:'a-1'});
  const t=thumbnailInspection(p);
  assert.equal(t.designated,true);
  assert.equal(t.assetName,'thumb.png');
  assert.equal(t.width,1280);assert.equal(t.height,720);
  assert.equal(t.aspect,'16:9');assert.equal(t.megapixels,0.9);
  assert.equal(t.format,'PNG');
  assert.equal(t.meetsGuidance,true);
  assert.match(t.guidance,/guidance, not platform policy/);
  assert.match(t.note,/never|not judged/);
  assert.equal(runChecks(p).thumbnail.state,'Passed');
  assert.match(runChecks(p).thumbnail.detail,/Designated thumbnail/);
  const sec=passportCompleteness(p).find(s=>s.id==='thumbnail');
  assert.equal(sec.status,'present');
  assert.match(sec.detail,/thumb\.png/);
  const m=buildManifest(p);
  assert.equal(m.thumbnail.designated,true);
  assert.equal(m.project.thumbnailAssetId,'a-1');
  assert.match(buildSummaryCsv(p),/thumbnail,designated,true/);
  assert.match(buildReportHtml(p),/<h2>Thumbnail<\/h2>/);
});

test('thumbnail: wrong size and >2MB designated asset warn, never pass',()=>{
  const big=project({thumbnailAssetId:'a-1',
    assets:[asset({size:3*1024*1024})]});
  assert.equal(thumbnailInspection(big).meetsGuidance,false);
  assert.match(thumbnailInspection(big).sizeVerdict,/over the 2 MB size guidance \(guidance, not policy\)/);
  assert.equal(runChecks(big).thumbnail.state,'Warning');
  const small=project({thumbnailAssetId:'a-1',
    assets:[asset({facts:{width:640,height:360,aspect:'16:9'}})]});
  assert.match(thumbnailInspection(small).dimensionsVerdict,/not the 1280×720 guidance size/);
  assert.equal(runChecks(small).thumbnail.state,'Warning');
  const nodims=project({thumbnailAssetId:'a-1',assets:[asset({facts:{}})]});
  assert.equal(runChecks(nodims).thumbnail.state,'Unsupported');
});

test('thumbnail: undesignated falls back to presence logic; designation cleared when asset gone',()=>{
  const p=project();
  assert.equal(thumbnailInspection(p).designated,false);
  assert.equal(runChecks(p).thumbnail.state,'Passed'); // 1280×720 present
  assert.match(runChecks(p).thumbnail.detail,/No thumbnail designated/);
  // Dangling designation (asset removed / hostile import) is dropped.
  const gone=normalizeProject({id:'p-x',name:'x',presetId:'youtube',
    thumbnailAssetId:'a-1',assets:[asset({id:'a-2',kind:'video',name:'v.mp4'})]});
  assert.equal(gone.project.thumbnailAssetId,null);
  assert.match(gone.warnings.join(' '),/Designated thumbnail/);
  assert.equal(designatedThumbnail(gone.project),null);
  // Duplicate asset ids are regenerated so designation stays unambiguous.
  const dup=project({assets:[asset(),asset({name:'other.png'})]});
  assert.notEqual(dup.assets[0].id,dup.assets[1].id);
  // Manifest round-trip preserves the designation.
  const designated=project({thumbnailAssetId:'a-1'});
  const {projects:[back]}=parseProjectImport(
    JSON.parse(JSON.stringify(buildManifest(designated))));
  assert.equal(back.thumbnailAssetId,'a-1');
});

test('thumbnail format: MIME/extension honesty, mismatch flagged not resolved',()=>{
  assert.deepEqual(imageFormatOf({name:'a.png',type:'image/png'}).format,'PNG');
  const mismatch=imageFormatOf({name:'a.jpg',type:'image/png'});
  assert.equal(mismatch.format,'PNG');
  assert.equal(mismatch.formatMismatch,true);
  assert.match(mismatch.formatSource,/mismatch/);
  const extOnly=imageFormatOf({name:'a.webp',type:'unknown'});
  assert.equal(extOnly.format,'WebP');
  assert.match(extOnly.formatSource,/extension only/);
  assert.equal(imageFormatOf({name:'a',type:'unknown'}).format,null);
});

test('pdf pages: facts shaping — measured only when actually parsed',()=>{
  const ok=shapePdfPageCountFacts({sizeBytes:1000,headerValid:true,pageCount:12});
  assert.equal(ok.pageCount,12);
  assert.match(ok.pageCountSource,/vendored pdf-lib/);
  const enc=shapePdfPageCountFacts({sizeBytes:1000,headerValid:true,
    error:'encrypted'});
  assert.equal(enc.pageCount,null);
  assert.match(enc.pageCountNote,/Not measured/);
  const over=shapePdfPageCountFacts({
    sizeBytes:(PASSPORT_LIMITS.pdfPageCountMB+1)*1024*1024,headerValid:true,
    pageCount:5});
  assert.equal(over.pageCount,null); // cap wins even if a count is offered
  assert.match(over.pageCountNote,/over 100 MB are not parsed/);
  const noHead=shapePdfPageCountFacts({sizeBytes:10,headerValid:false});
  assert.equal(noHead.pdfHeaderValid,false);
  assert.equal(noHead.pageCount,null);
});

const fakePdfFile=(bytes=1000,head='%PDF-1.7')=>({size:bytes,name:'doc.pdf',
  slice:()=>({arrayBuffer:async()=>new TextEncoder().encode(head).buffer}),
  arrayBuffer:async()=>new ArrayBuffer(bytes)});

test('pdf pages: measurePdfPageCount with injected loader (success/failure/cap/timeout)',async()=>{
  const ok=await measurePdfPageCount(fakePdfFile(),{loadLib:async()=>({
    PDFDocument:{load:async()=>({getPageCount:()=>7})}})});
  assert.equal(ok.pageCount,7);
  const enc=await measurePdfPageCount(fakePdfFile(),{loadLib:async()=>({
    PDFDocument:{load:async()=>{throw new Error('encrypted');}}})});
  assert.equal(enc.pageCount,null);
  assert.match(enc.pageCountNote,/encrypted\/password-protected/);
  let loaderCalled=false;
  const over=await measurePdfPageCount(
    fakePdfFile((PASSPORT_LIMITS.pdfPageCountMB+1)*1024*1024),
    {loadLib:async()=>{loaderCalled=true;return {};}});
  assert.equal(over.pageCount,null);
  assert.equal(loaderCalled,false); // cap checked before loading pdf-lib
  const noHead=await measurePdfPageCount(fakePdfFile(100,'not a pdf'),
    {loadLib:async()=>{loaderCalled=true;return {};}});
  assert.equal(noHead.pdfHeaderValid,false);
  assert.equal(loaderCalled,false);
  const slow=await measurePdfPageCount(fakePdfFile(),{timeoutMs:20,
    loadLib:async()=>({PDFDocument:{load:()=>new Promise(()=>{})}})});
  assert.equal(slow.pageCount,null);
  assert.match(slow.pageCountNote,/timed out/);
});

test('pdf-pages check + completeness reflect measured/not-measured honestly',()=>{
  const doc=(facts)=>asset({id:'d-1',name:'doc.pdf',kind:'document',
    type:'application/pdf',facts});
  const p=project({presetId:'document',assets:[doc({pdfHeaderValid:true,
    pageCount:3,pageCountSource:'vendored pdf-lib'})]});
  assert.equal(runChecks(p)['pdf-pages'].state,'Passed');
  assert.match(runChecks(p)['pdf-pages'].detail,/3 page\(s\)/);
  assert.equal(passportCompleteness(p).find(s=>s.id==='documents').status,
    'present');
  const enc=project({presetId:'document',assets:[doc({pdfHeaderValid:true,
    pageCount:null,pageCountNote:'Not measured: encrypted.'})]});
  assert.equal(runChecks(enc)['pdf-pages'].state,'Unsupported');
  assert.match(runChecks(enc)['pdf-pages'].detail,/Not measured: encrypted/);
  assert.equal(passportCompleteness(enc).find(s=>s.id==='documents').status,
    'partial');
  const old=project({presetId:'document',assets:[doc({pdfHeaderValid:true})]});
  assert.equal(runChecks(old)['pdf-pages'].state,'Not tested');
});

test('loudness: BS.1770 fact shaping, silence is null with reason',()=>{
  const sr=48000,n=sr*2;
  const sine=Float32Array.from({length:n},
    (_,i)=>0.25*Math.sin(2*Math.PI*1000*i/sr));
  const facts=shapeLoudnessFacts(measureLoudness([sine,sine],sr));
  assert.ok(Number.isFinite(facts.loudnessLufs));
  assert.ok(facts.loudnessLufs>-20&&facts.loudnessLufs<-8,
    `sine LUFS sane: ${facts.loudnessLufs}`);
  assert.match(facts.loudnessMethod,/BS\.1770 integrated \(not a certified broadcast meter\)/);
  const silence=shapeLoudnessFacts(
    measureLoudness([new Float32Array(n)],sr));
  assert.equal(silence.loudnessLufs,null);
  assert.match(silence.loudnessNote,/silent or entirely below the −70 LUFS/);
});

test('loudness check: BS.1770, legacy estimate, silence, missing — id unchanged',()=>{
  const audio=(facts)=>asset({id:'au-1',name:'ep.wav',kind:'audio',
    type:'audio/wav',facts:{peakDbfs:-3,...facts}});
  const bs=project({presetId:'podcast',assets:[audio({loudnessLufs:-16.2,
    loudnessMethod:'BS.1770 integrated (not a certified broadcast meter)'})]});
  const bsCheck=runChecks(bs)['loudness-estimate'];
  assert.equal(bsCheck.state,'Passed');
  assert.match(bsCheck.detail,/-16\.2 LUFS \(BS\.1770 integrated, not a certified broadcast meter\)/);
  assert.equal(passportCompleteness(bs).find(s=>s.id==='audio').status,'present');
  const legacy=project({presetId:'podcast',
    assets:[audio({loudnessEstimateDb:-16})]});
  const legacyCheck=runChecks(legacy)['loudness-estimate'];
  assert.equal(legacyCheck.state,'Passed'); // backward compat, labelled
  assert.match(legacyCheck.detail,/legacy RMS-based estimate, not LUFS/);
  assert.match(legacyCheck.detail,/re-add the file\(s\) to measure LUFS/);
  assert.equal(passportCompleteness(legacy).find(s=>s.id==='audio').status,
    'partial');
  const silent=project({presetId:'podcast',assets:[audio({loudnessLufs:null,
    loudnessNote:'No integrated loudness value: silent.'})]});
  assert.equal(runChecks(silent)['loudness-estimate'].state,'Warning');
  assert.match(runChecks(silent)['loudness-estimate'].detail,/no LUFS value/);
  const missing=project({presetId:'podcast',assets:[audio({})]});
  assert.equal(runChecks(missing)['loudness-estimate'].state,'Unsupported');
  const loud=project({presetId:'podcast',assets:[audio({loudnessLufs:-5})]});
  assert.equal(runChecks(loud)['loudness-estimate'].state,'Warning');
});

test('delete undo trash: expiry, caps, oversize refusal, eviction reported',()=>{
  const now=1766016000000;
  const entry=(id,deletedAt,expiresAt,pad='')=>({deletedAt,expiresAt,
    project:{id,name:'P'+id+pad,assets:[]}});
  const kept=normalizeDeletedProjects([
    entry('p-a',now-1000,now+100000),
    entry('p-expired',now-999999,now-1),
    entry('p-a',now-5000,now+100000), // older duplicate loses
    {junk:true},null,'nope',
  ],now);
  assert.deepEqual(kept.map(e=>e.project.id),['p-a']);
  assert.equal(kept[0].deletedAt,now-1000);
  // Count cap evicts oldest.
  const many=Array.from({length:DELETED_PROJECT_LIMITS.maxEntries+3},
    (_,i)=>entry('p-'+i,now-i*1000,now+86400000));
  assert.equal(normalizeDeletedProjects(many,now).length,
    DELETED_PROJECT_LIMITS.maxEntries);
  // Plan: expiry is retentionDays out; oversize single project refused.
  const plan=planDeletedProjectTrash([],{id:'p-new',name:'New',assets:[]},now);
  assert.equal(plan.ok,true);
  assert.equal(plan.entry.expiresAt-now,
    DELETED_PROJECT_LIMITS.retentionDays*86400000);
  const huge=planDeletedProjectTrash([],
    {id:'p-huge',name:'x'.repeat(DELETED_PROJECT_LIMITS.maxBytes+10)},now);
  assert.equal(huge.ok,false);
  assert.match(huge.reason,/undo cap/);
  // Byte cap evicts older entries and reports the count.
  const pad='x'.repeat(600000);
  const existing=[entry('p-old1',now-2000,now+86400000,pad),
    entry('p-old2',now-3000,now+86400000,pad),
    entry('p-old3',now-4000,now+86400000,pad)];
  const planned=planDeletedProjectTrash(existing,
    {id:'p-new',name:'New'+pad,assets:[]},now);
  assert.equal(planned.ok,true);
  assert.ok(planned.evicted>=1);
  assert.ok(planned.bytes<=DELETED_PROJECT_LIMITS.maxBytes);
  assert.equal(planned.entries[0].project.id,'p-new');
});

test('restore: re-validated, checks reset, id clash renamed, never overwrites',()=>{
  const entry={deletedAt:1,expiresAt:2,project:{id:'p-gone',name:'Gone',
    presetId:'youtube',thumbnailAssetId:'a-1',assets:[asset()],
    checks:{hash:{state:'Passed',detail:'trust me'}},
    exports:{manifestAt:'2026-12-18T00:00:00.000Z'}}};
  const {project:restored,renamed}=prepareRestoredProject(entry,new Set());
  assert.equal(renamed,false);
  assert.equal(restored.id,'p-gone');
  assert.deepEqual(restored.checks,{});
  assert.deepEqual(restored.exports,{});
  assert.equal(restored.assets[0].recordSource,'imported-record');
  assert.equal(restored.thumbnailAssetId,'a-1');
  assert.match(restored.history.at(-1).event,/Restored from deleted projects/);
  const clash=prepareRestoredProject(entry,new Set(['p-gone']));
  assert.equal(clash.renamed,true);
  assert.notEqual(clash.project.id,'p-gone');
  assert.equal(prepareRestoredProject({project:null}).project,null);
});

test('lazy loading: no static loudness/vendor import; SRI matches Document Lab',()=>{
  // Round 45: inspection (incl. the loudness dynamic import and
  // the pdf-lib loader/SRI) moved verbatim to the lazy
  // js/lib/passport-inspect.js; the pins follow the code there.
  // Assertions unchanged in strength.
  const src=readFileSync(new URL('../js/passport.js',import.meta.url),'utf8');
  const insp=readFileSync(new URL('../js/lib/passport-inspect.js',
    import.meta.url),'utf8');
  for(const s of [src,insp]){
    assert.ok(!/^import[^;]*loudness/m.test(s),
      'loudness.js must not be statically imported');
    assert.ok(!/^import[^;]*vendor/m.test(s));
  }
  assert.match(insp,/await import\('\.\/loudness\.js'\)/);
  assert.match(insp,/vendor\/pdf-lib-1\.17\.1\.min\.js/);
  const doc=readFileSync(new URL('../js/tools/document.js',import.meta.url),
    'utf8');
  const sri=s=>s.match(/sha384-[A-Za-z0-9+/=]+/g);
  assert.ok(sri(insp).some(h=>doc.includes(h)),
    'pdf-lib SRI pin must match Document Lab');
  // Limitations copy tells the new truth.
  const lim=PASSPORT_LIMITATIONS.join(' ');
  assert.match(lim,/BS\.1770 integrated LUFS/);
  assert.match(lim,/not a certified broadcast meter/);
  assert.match(lim,/legacy RMS-based estimate/);
  assert.match(lim,/vendored pdf-lib/);
  assert.match(lim,/never judges visual quality/);
  assert.ok(!/RMS-based estimate, not a validated/.test(lim));
});
