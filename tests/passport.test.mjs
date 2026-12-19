import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeProject,parseProjectImport,runChecks,summarizeChecks,
  invalidateChecks,markExport,projectWarnings,persistProject,PASSPORT_LIMITS} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildManifest,buildInventoryCsv,buildReportHtml,csvCell}
  from '../js/lib/passport-exports.js';

const SHA='a'.repeat(64),SHA2='b'.repeat(64);
const asset=(over={})=>({name:'master.mp4',size:1000,type:'video/mp4',kind:'video',
  addedAt:'2026-12-18T00:00:00.000Z',sha256:SHA,recordSource:'device-inspection',
  facts:{width:1920,height:1080,aspect:'16:9'},...over});
const project=(over={})=>normalizeProject({id:'p-test1',name:'Launch film',
  presetId:'youtube',presetVersion:'Finalora guidance v1.0 · 2026-12-18',
  createdAt:1766016000000,updatedAt:1766016000000,assets:[asset()],
  checklist:[{label:'Final',done:true}],sources:[],history:[],checks:{},...over}).project;

test('passport normalize: corrupt and hostile records become safe shapes',()=>{
  assert.equal(normalizeProject(null).project,null);
  assert.equal(normalizeProject('nope').project,null);
  const hostile=JSON.parse('{"id":"p-x","name":"<script>alert(1)</script>",'
    +'"presetId":"youtube","assets":[{"name":"a.mp4","size":"big","sha256":"<script>",'
    +'"kind":"evil","facts":{"width":1920,"nested":{"x":1},"inf":1e999}}],'
    +'"checks":{"hash":{"state":"Passed-ish","detail":"x"},"bogus":{"state":"Passed"}},'
    +'"__proto__":{"polluted":true}}');
  const {project:p}=normalizeProject(hostile);
  assert.equal({}.polluted,undefined);
  assert.equal(p.assets[0].size,0);
  assert.equal(p.assets[0].sha256,null);
  assert.equal(p.assets[0].kind,'file');
  assert.deepEqual(p.assets[0].facts,{width:1920});
  assert.deepEqual(p.checks,{});
  const unknown=normalizeProject({id:'p-y',name:'x',presetId:'nope',assets:[]});
  assert.match(unknown.warnings.join(' '),/Unknown workflow preset/);
  assert.deepEqual(runChecks(unknown.project),{});
});

test('passport checks: Passed only after a real evaluation of all assets',()=>{
  const p=project({assets:[asset(),
    asset({name:'thumb.png',kind:'image',type:'image/png',sha256:SHA2,
      facts:{width:1280,height:720,aspect:'16:9'}}),
    asset({name:'subs.srt',kind:'captions',type:'text/plain',sha256:'c'.repeat(64),
      facts:{format:'srt',cues:10,errors:0,overlaps:0,avgCps:12}})]});
  const checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
  assert.equal(checks['video-specs'].state,'Passed');
  assert.equal(checks.thumbnail.state,'Passed');
  assert.equal(checks.captions.state,'Passed');
  assert.equal(checks.hash.state,'Passed');
  assert.equal(checks['audio-peak'].state,'Not tested');
  assert.equal(checks['video-specs'].checkedAt,'2026-12-18T12:00:00.000Z');
  assert.ok(checks['video-specs'].guidanceVersion);
  // A second, low-resolution video must not hide behind the first.
  p.assets.push(asset({name:'small.mp4',sha256:'d'.repeat(64),
    facts:{width:640,height:360,aspect:'16:9'}}));
  assert.equal(runChecks(p)['video-specs'].state,'Warning');
  // A second, broken subtitle file must fail the captions check.
  p.assets.push(asset({name:'bad.srt',kind:'captions',sha256:'e'.repeat(64),
    facts:{format:'srt',cues:3,errors:2,overlaps:0,avgCps:9}}));
  assert.equal(runChecks(p).captions.state,'Failed');
});

test('passport checks: missing facts never pass; manifest/report need a real export',()=>{
  const p=project({presetId:'freelancer',assets:[
    asset({name:'img.png',kind:'image',facts:{inspectionError:'decode failed'}})]});
  let checks=runChecks(p);
  assert.equal(checks.manifest.state,'Not tested');
  assert.equal(checks.report.state,'Not tested');
  assert.equal(checks.inventory.state,'Passed');
  markExport(p,['manifest','report'],'2026-12-18T12:00:00.000Z');
  checks=runChecks(p);
  assert.equal(checks.manifest.state,'Passed');
  assert.equal(checks.report.state,'Passed');
  invalidateChecks(p);
  assert.deepEqual(p.checks,{});
  assert.deepEqual(p.exports,{});
  assert.equal(runChecks(p).manifest.state,'Not tested');

  const img=project({presetId:'social-image',assets:[
    asset({name:'img.png',kind:'image',facts:{}})]});
  assert.equal(runChecks(img)['image-size'].state,'Unsupported');
  const subs=project({presetId:'subtitle-qc',assets:[
    asset({name:'s.srt',kind:'captions',facts:{format:'srt',cues:2,errors:0}})]});
  const sc=runChecks(subs);
  assert.equal(sc['reading-speed'].state,'Unsupported');
  assert.equal(sc.overlaps.state,'Unsupported');
  const noHash=project({assets:[asset({sha256:null})]});
  assert.equal(runChecks(noHash).hash.state,'Warning');
});

test('passport checks: imported records cannot Pass until re-inspected',()=>{
  const {projects:[p]}=parseProjectImport({projects:[{
    id:'p-imp',name:'Imported',presetId:'youtube',
    assets:[asset()],checks:{hash:{state:'Passed',detail:'trust me'}}}]});
  assert.deepEqual(p.checks,{}); // imported passes are discarded
  assert.equal(p.assets[0].recordSource,'imported-record');
  const checks=runChecks(p);
  assert.equal(checks['video-specs'].state,'Warning');
  assert.match(checks['video-specs'].detail,/imported records/);
  assert.equal(checks.hash.state,'Warning');
  assert.ok(projectWarnings(p).some(w=>/imported/.test(w)));
});

test('passport checks: audio, sources, checklist, duplicates, metadata honesty',()=>{
  const audio=project({presetId:'podcast',assets:[
    asset({name:'ep.mp3',kind:'audio',facts:{peakDbfs:-0.5,
      silenceRegionCount:2,silenceTotalSec:1.5,loudnessEstimateDb:-16}})]});
  let checks=runChecks(audio);
  assert.equal(checks['audio-peak'].state,'Warning'); // <1 dB headroom
  assert.equal(checks['audio-silence'].state,'Passed');
  assert.equal(checks['loudness-estimate'].state,'Passed');
  assert.match(checks['loudness-estimate'].detail,/not LUFS/);
  audio.assets[0].facts.peakDbfs=-3;
  assert.equal(runChecks(audio)['audio-peak'].state,'Passed');

  const doc=project({presetId:'documentary',assets:[asset()],
    sources:[{asset:'clip.mp4',origin:'',licence:''}]});
  assert.equal(runChecks(doc).sources.state,'Warning');
  doc.sources=[{asset:'clip.mp4',origin:'Own camera',licence:'Own work'}];
  assert.equal(runChecks(doc).sources.state,'Passed');

  const empty=project({presetId:'freelancer',checklist:[]});
  assert.equal(runChecks(empty).checklist.state,'Warning');
  const photo=project({presetId:'photography',assets:[
    asset({name:'a.jpg',kind:'image'}),asset({name:'b.jpg',kind:'image',sha256:null})]});
  assert.equal(runChecks(photo).duplicates.state,'Warning'); // unhashed asset
  assert.equal(runChecks(photo).metadata.state,'Not tested');
  photo.metadataDecision='removed';
  assert.equal(runChecks(photo).metadata.state,'Passed');
});

test('passport import: formats, id collisions, caps, rejection',()=>{
  const existing=new Set(['p-imp']);
  const {projects,renamed,checksReset}=parseProjectImport({backupVersion:1,projects:[
    {id:'p-imp',name:'One',presetId:'youtube',assets:[],
     checks:{hash:{state:'Passed'}}},
    {id:'p-two',name:'Two',presetId:'podcast',assets:[]}]},existing);
  assert.equal(projects.length,2);
  assert.equal(renamed,1);
  assert.notEqual(projects[0].id,'p-imp');
  assert.equal(checksReset,1);
  assert.ok(projects[0].importedAt);
  // Single Passport JSON export round-trips as one project.
  const manifest=buildManifest(project());
  const round=parseProjectImport(JSON.parse(JSON.stringify(manifest)));
  assert.equal(round.projects.length,1);
  assert.equal(round.projects[0].name,'Launch film');
  assert.equal(round.projects[0].presetId,'youtube');
  assert.throws(()=>parseProjectImport({hello:1}),/Not a Finalora/);
  assert.throws(()=>parseProjectImport({projects:[]}),/no projects/);
  assert.throws(()=>parseProjectImport({projects:Array.from(
    {length:PASSPORT_LIMITS.maxImportedProjects+1},
    (_,i)=>({id:'p-'+i,name:'x',assets:[]}))}),/safety limit/);
});

test('passport exports: manifest completeness, CSV safety, HTML escaping',()=>{
  const p=project({name:'<script>alert(1)</script>',
    assets:[asset({name:'=2+5,"evil"\nname.mp4'})],
    history:[{at:'2026-12-18T00:00:00.000Z',event:'Created <b>now</b>'}]});
  p.checks=runChecks(p);
  const m=buildManifest(p,{exportedAt:'2026-12-18T12:00:00.000Z'});
  assert.equal(m.passportVersion,2);
  assert.equal(m.project.id,'p-test1');
  assert.equal(m.project.presetId,'youtube');
  assert.ok(m.project.presetGuidanceVersion);
  assert.equal(m.summary.assetCount,1);
  assert.ok(m.summary.totalBytes>0);
  assert.ok(m.limitations.length>=4);
  assert.ok(Array.isArray(m.warnings));
  assert.equal(summarizeChecks(p.checks).total,Object.keys(p.checks).length);

  assert.equal(csvCell('=cmd'),"'=cmd");
  assert.equal(csvCell('@SUM(A1)'),"'@SUM(A1)");
  assert.equal(csvCell('a"b'),'"a""b"');
  const csv=buildInventoryCsv(p);
  assert.match(csv,/'=2\+5/); // formula guard applied
  assert.ok(csv.includes('\r\n'));
  assert.match(csv,/record_source/);
  assert.match(csv,/facts_json/);

  const html=buildReportHtml(p,{exportedAt:'2026-12-18T12:00:00.000Z'});
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('Created <b>now</b>'));
  for(const section of ['Assets','Checks','Source','checklist','History','Limitations'])
    assert.ok(html.toLowerCase().includes(section.toLowerCase()),section);
  assert.ok(html.includes('p-test1'));
  assert.ok(html.includes('2026-12-18T12:00:00.000Z'));
  // A hostile hash value in a hand-built project is escaped too.
  const evil=project();evil.assets[0].sha256='<img src=x onerror=alert(1)>';
  assert.ok(!buildReportHtml(evil).includes('<img src=x'));
});

test('passport persist: storage failure is reported, never thrown or faked',async()=>{
  // Node has no IndexedDB/localStorage, so store.save() throws here exactly
  // as it does in a browser with full/blocked storage.
  const messages=[];
  const st={error:m=>messages.push(['error',m]),warn:m=>messages.push(['warn',m]),
    ok:m=>messages.push(['ok',m])};
  const saved=await persistProject(project(),st);
  assert.equal(saved,false);
  assert.ok(messages.some(([kind])=>kind==='error'));
  assert.ok(!messages.some(([kind])=>kind==='ok'));
});
