// Round 13 worker C: Passport §19/§22 completeness + tool deepening pass 12
// (A12/D12/V10 pure logic; E08/E09/E11 pure logic wired in delivery.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeProject,runChecks,remainingWarnings,inspectionSummary,
  imageOptimizationRecords,passportCompleteness,PASSPORT_LIMITATIONS}
  from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildManifest,buildSummaryCsv,buildReportHtml,buildPassportPdf}
  from '../js/lib/passport-exports.js';
import {WORKFLOW_PRESETS,CHECK_DEFS,CHECK_STATES,PRESET_VERSION,
  presetProvenance,validatePreset} from '../js/lib/presets.js';
import {audioQualityVerdict,audioQualityExports,documentReportAnalysis,
  documentReportExports,segmentExportPlan,zipPackagePlan,zipPackageExports,
  sourceRegisterAnalysis,sourceRegisterExports,checklistAnalysis,
  checklistExports} from '../js/lib/tool-analysis.js';

const SHA='a'.repeat(64);
const asset=(over={})=>({name:'master.mp4',size:1000,type:'video/mp4',
  kind:'video',addedAt:'2026-12-18T10:00:00.000Z',sha256:SHA,
  recordSource:'device-inspection',
  facts:{width:1920,height:1080,aspect:'16:9'},...over});
const project=(over={})=>normalizeProject({id:'p-r13',name:'Launch film',
  presetId:'youtube',presetVersion:PRESET_VERSION,
  createdAt:Date.parse('2026-12-18T09:00:00Z'),
  updatedAt:Date.parse('2026-12-18T11:00:00Z'),
  assets:[asset(),
    asset({name:'thumb.png',kind:'image',type:'image/png',
      sha256:'b'.repeat(64),addedAt:'2026-12-18T10:05:00.000Z',
      facts:{width:1280,height:720}}),
    asset({name:'subs.srt',kind:'captions',type:'text/plain',
      sha256:'c'.repeat(64),facts:{format:'srt',cues:10,errors:0,overlaps:0,avgCps:12}})],
  checklist:[{label:'Final',done:true},{label:'Backup',done:false}],
  sources:[{asset:'clip.mp4',origin:'Own camera',licence:'Own work',
    attribution:'',recordedAt:'2026-12-18T10:10:00.000Z'}],
  history:[],checks:{},...over}).project;

// ---- §22 presets ------------------------------------------------------------
test('§22: exactly 8 workflow presets, each versioned/dated/sourced, no policy claim',()=>{
  assert.equal(WORKFLOW_PRESETS.length,8);
  assert.deepEqual(WORKFLOW_PRESETS.map(p=>p.id),
    ['youtube','documentary','freelancer','social-image','podcast',
     'subtitle-qc','document','photography']);
  for(const p of WORKFLOW_PRESETS){
    assert.equal(p.custom,false,p.id);
    assert.equal(p.version,PRESET_VERSION,p.id);
    assert.match(p.guidanceDate,/^\d{4}-\d{2}-\d{2}$/,p.id);
    assert.match(p.source,/not platform policy/,p.id);
    assert.match(p.source,/not a guarantee/,p.id);
    assert.ok(p.checks.length>=3,p.id);
    for(const c of p.checks)assert.ok(Object.hasOwn(CHECK_DEFS,c),`${p.id}:${c}`);
    const prov=presetProvenance(p);
    assert.equal(prov.id,p.id);assert.equal(prov.guidanceDate,p.guidanceDate);
    assert.deepEqual(prov.checks,p.checks);
  }
  assert.deepEqual(CHECK_STATES,
    ['Passed','Warning','Failed','Not tested','Unsupported','Not applicable']);
});

test('§22: custom presets are customizable and carry their own provenance',()=>{
  const {ok,preset}=validatePreset({name:'My handover',checks:['hash','hash','inventory'],
    guidance:'mine'},{now:'2026-12-19T00:00:00Z'});
  assert.ok(ok);
  assert.equal(preset.custom,true);
  assert.equal(preset.guidanceDate,'2026-12-19');
  assert.match(preset.source,/User-created/);
  assert.match(preset.source,/not Finalora or platform guidance/);
  assert.deepEqual(presetProvenance(preset).checks,['hash','inventory']);
  // Unknown preset shapes get honest nulls, never invented provenance.
  const unknown=presetProvenance({id:'nope',name:'Nope',checks:[]});
  assert.equal(unknown.version,null);assert.equal(unknown.source,null);
  assert.equal(presetProvenance(null),null);
});

// ---- §19 passport completeness ---------------------------------------------
test('§19: completeness map covers every directive section with honest status',()=>{
  const p=project();p.checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
  const secs=passportCompleteness(p);
  assert.deepEqual(secs.map(s=>s.id),
    ['project','inventory','video-specs','thumbnail','image-optimization',
     'audio','subtitles','documents','integrity','sources','checklist',
     'warnings','limitations','dates','preset','exports']);
  const byId=Object.fromEntries(secs.map(s=>[s.id,s]));
  assert.equal(byId.project.status,'present');
  assert.equal(byId['video-specs'].status,'present');
  assert.equal(byId.thumbnail.status,'present');
  assert.equal(byId.audio.status,'not-applicable');
  assert.equal(byId.documents.status,'not-applicable');
  assert.equal(byId.integrity.status,'present');
  assert.equal(byId.checklist.status,'partial'); // Backup unchecked
  assert.equal(byId.exports.status,'missing'); // nothing exported yet
  // Image present but no optimization facts: honestly not-recorded.
  assert.equal(byId['image-optimization'].status,'not-recorded');
  for(const s of secs)assert.ok(s.detail.length>0,s.id);
});

test('§19: image optimization records only from measured facts',()=>{
  const none=imageOptimizationRecords(project());
  assert.equal(none.status,'not-recorded');
  assert.equal(none.records[0].savingsPct,null);
  const p=project();p.assets[1].facts={width:1280,height:720,
    originalSizeBytes:2000,optimizedSizeBytes:500,optimizedFormat:'webp',quality:82};
  const rec=imageOptimizationRecords(p);
  assert.equal(rec.status,'recorded');
  assert.equal(rec.records[0].savingsPct,75);
  assert.equal(imageOptimizationRecords(project({assets:[asset()]})).status,
    'not-applicable');
});

test('§19: remaining warnings aggregate checks, checklist and sources',()=>{
  const p=project();p.checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
  const w=remainingWarnings(p);
  assert.ok(w.some(x=>/^Not tested: Audio peak/.test(x)),w.join(' | '));
  assert.ok(w.some(x=>/Checklist not done: Backup/.test(x)));
  assert.ok(w.every(x=>!/Not applicable/.test(x)));
  assert.equal(new Set(w).size,w.length); // deduplicated
  const bad=project({sources:[{asset:'x.mp4',origin:'',licence:''}]});
  assert.ok(remainingWarnings(bad)
    .some(x=>/Source record incomplete \(x\.mp4\): missing origin, licence/.test(x)));
});

test('§19: inspection summary stamps creation, inspection and check-run dates',()=>{
  const p=project();p.checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
  const s=inspectionSummary(p,{exportedAt:'2026-12-18T13:00:00.000Z'});
  assert.equal(s.projectCreatedAt,'2026-12-18T09:00:00.000Z');
  assert.equal(s.assetsInspectedFrom,'2026-12-18T10:00:00.000Z');
  assert.equal(s.assetsInspectedTo,'2026-12-18T10:05:00.000Z');
  assert.equal(s.lastCheckRunAt,'2026-12-18T12:00:00.000Z');
  assert.equal(s.exportedAt,'2026-12-18T13:00:00.000Z');
  assert.deepEqual(s.guidanceVersions,[PRESET_VERSION]);
  assert.equal(s.byRecordSource['device-inspection'],3);
});

test('§19: JSON/CSV/HTML/PDF exports carry warnings, limitations, dates, provenance',()=>{
  const p=project();p.checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
  const at='2026-12-18T13:00:00.000Z';
  const m=buildManifest(p,{exportedAt:at});
  assert.equal(m.preset.id,'youtube');
  assert.match(m.preset.source,/not platform policy/);
  assert.equal(m.inspection.lastCheckRunAt,'2026-12-18T12:00:00.000Z');
  assert.ok(m.remainingWarnings.length>0);
  assert.equal(m.completeness.length,16);
  assert.ok(m.limitations.some(l=>/No guarantee of copyright/.test(l)));
  assert.equal(m.imageOptimization.status,'not-recorded');

  const csv=buildSummaryCsv(p,{exportedAt:at});
  for(const needle of ['remainingWarning','limitation','lastCheckRunAt',
      '2026-12-18T12:00:00.000Z','guidanceDate','not platform policy',
      'completeness','Image optimization records','checkCounts'])
    assert.ok(csv.includes(needle),needle);
  assert.ok(csv.startsWith('section,item,value\r\n'));

  const html=buildReportHtml(p,{exportedAt:at});
  for(const needle of ['Remaining warnings','Passport completeness',
      'Image optimization records','Last check run','Preset provenance',
      'Limitations','No guarantee of copyright'])
    assert.ok(html.includes(needle),needle);

  const pdf=buildPassportPdf(p,{exportedAt:at});
  assert.ok(pdf instanceof Uint8Array&&pdf.length>1000);
  assert.equal(new TextDecoder('latin1').decode(pdf.slice(0,5)),'%PDF-');
});

// ---- Pass 12 tools -----------------------------------------------------------
test('A12: verdict reasons, headroom/crest, silence honesty, exports',()=>{
  const good=audioQualityVerdict({peakDbfs:-3,clippingSamples:0,
    integratedLufs:-16,rmsDbfs:[-20,-21],shortTermMaxLufs:-12});
  assert.match(good.verdict,/^Passed/);
  assert.equal(good.headroomDb,3);assert.equal(good.crestFactorDb,17);
  assert.equal(good.loudnessRangeDb,4);
  const clip=audioQualityVerdict({peakDbfs:0,clippingSamples:42,integratedLufs:-8});
  assert.match(clip.verdict,/^Failed/);
  assert.ok(clip.reasons.some(r=>/42 clipping/.test(r)));
  const silent=audioQualityVerdict({peakDbfs:null,clippingSamples:0,integratedLufs:null});
  assert.match(silent.verdict,/^Warning/);
  assert.equal(silent.headroomDb,null);
  const ex=audioQualityExports({peakDbfs:-3,clippingSamples:0,integratedLufs:-16},
    {fileName:'ep.mp3',generatedAt:'2026-12-18T00:00:00Z'});
  assert.match(ex.csv,/verdict,\"Passed/);
  assert.match(ex.markdown,/not a certified broadcast meter/);
  assert.equal(JSON.parse(ex.json).tool,'Finalora A12 Audio Quality Report');
});

test('D12: page-size naming, metadata completeness, verdict, exports',()=>{
  const a=documentReportAnalysis({pages:10,sizeBytes:100000,
    firstPagePoints:{width:595,height:842},title:'T',author:'A'});
  assert.equal(a.pageSize.namedSize,'A4');
  assert.equal(a.pageSize.orientation,'portrait');
  assert.equal(a.bytesPerPage,10000);
  assert.deepEqual(a.metadataMissing,['subject','keywords','creator','producer']);
  assert.match(a.verdict,/^Passed/);
  const bad=documentReportAnalysis({pages:0,firstPagePoints:{width:500,height:500}});
  assert.match(bad.verdict,/^Failed/);
  assert.ok(bad.reasons.some(r=>/No document title/.test(r)));
  const ex=documentReportExports({pages:2,sizeBytes:2000,
    firstPagePoints:{width:612,height:792},title:'T',author:'A'},
    {fileName:'doc.pdf'});
  assert.match(ex.markdown,/Letter/);
  assert.match(ex.csv,/namedPageSize,Letter/);
});

test('V10: segment plan length/realtime/labelled estimate and cap warnings',()=>{
  const plan=segmentExportPlan({durationSec:100,startSec:10,endSec:25,sourceBytes:1000000});
  assert.equal(plan.ready,true);
  assert.equal(plan.lengthSec,15);assert.equal(plan.pctOfSource,15);
  assert.equal(plan.realtimeExportSec,15);
  assert.equal(plan.estimatedBytes,150000);
  assert.match(plan.estimateNote,/will differ/);
  const over=segmentExportPlan({durationSec:1000,startSec:0,endSec:700});
  assert.equal(over.ready,false);
  assert.ok(over.warnings.some(w=>/over the 600s cap/.test(w)));
  assert.equal(segmentExportPlan({durationSec:10,startSec:5,endSec:5}).ready,false);
  assert.throws(()=>segmentExportPlan({durationSec:'x',startSec:0,endSec:1}),
    /finite/);
});

test('E08: ZIP plan mirrors sanitise/dedupe, guard and stored-media warnings',()=>{
  const plan=zipPackagePlan([
    {name:'clip.mp4',size:900},{name:'clip.mp4',size:900},
    {name:'notes.txt',size:0}],{folder:'delivery',maxTotalBytes:1000});
  assert.deepEqual(plan.entries.map(e=>e.entryName),
    ['delivery/clip.mp4','delivery/clip-2.mp4','delivery/notes.txt']);
  assert.equal(plan.renamed,1);assert.equal(plan.emptyCount,1);
  assert.equal(plan.overGuard,true);
  assert.ok(plan.warnings.some(w=>/exceeds/.test(w)));
  assert.ok(plan.warnings.some(w=>/already-compressed/.test(w)));
  const ex=zipPackageExports(plan,{generatedAt:'2026-12-18T00:00:00Z'});
  assert.match(ex.csv,/delivery\/clip-2\.mp4/);
  assert.match(ex.markdown,/Plan only/);
  assert.equal(JSON.parse(ex.json).count,3);
});

test('E09: register completeness, duplicates, attribution export',()=>{
  const entries=[
    {asset:'a.jpg',origin:'Unsplash',licence:'Unsplash Licence',
     attribution:'Photo by X',recordedAt:'2026-12-01T00:00:00Z'},
    {asset:'b.mp3',origin:'',licence:'',attribution:'',recordedAt:''},
    {asset:'a.jpg',origin:'Unsplash',licence:'Unsplash Licence',
     attribution:'Photo by X',recordedAt:'2026-12-02T00:00:00Z'}];
  const a=sourceRegisterAnalysis(entries);
  assert.equal(a.complete,2);assert.equal(a.duplicates,1);
  assert.equal(a.byLicence['Unsplash Licence'],2);
  assert.match(a.verdict,/^Warning/);
  assert.ok(a.reasons.some(r=>/#2 missing origin\/licence/.test(r)));
  const ex=sourceRegisterExports(entries);
  assert.match(ex.attributionTxt,/a\.jpg — Photo by X/);
  assert.ok(!ex.attributionTxt.includes('b.mp3'));
  assert.match(ex.markdown,/not proof of ownership/);
  assert.equal(sourceRegisterAnalysis([]).verdict,
    'Not tested — register is empty');
});

test('E11: checklist verdict, remaining labels, all export formats',()=>{
  const items=[{label:'Files included',done:true},
    {label:'Backup archived',done:false},{label:'Backup archived',done:false}];
  const a=checklistAnalysis(items);
  assert.equal(a.done,1);assert.equal(a.remaining,2);assert.equal(a.pct,33.33);
  assert.equal(a.duplicates,1);
  assert.match(a.verdict,/2 item\(s\) still unchecked/);
  const ex=checklistExports(items,{generatedAt:'2026-12-18T00:00:00Z'});
  assert.match(ex.txt,/\[ \] Backup archived/);
  assert.match(ex.markdown,/- \[x\] Files included/);
  assert.match(ex.csv,/label,done/);
  const json=JSON.parse(ex.json);
  assert.deepEqual(json.remaining,['Backup archived','Backup archived']);
  assert.match(json.limitations,/does not verify/);
  assert.equal(checklistAnalysis([{label:'x',done:true}]).verdict,
    'Passed — every item checked');
});
