// Round 19 workstream B: Passport asset display-name rename (§20).
// Display name is a label only — original filename, measured facts and
// SHA-256 never change, provenance is explicit wherever the label shows,
// exports carry both fields distinctly, hostile imports are sanitised,
// and matching (opt-records / duplicates / thumbnail / filename /
// format) keeps using the original name/hash/id. Pure logic + static UI
// wiring assertions (no browser; rendered QA is not claimed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeProject,parseProjectImport,buildBackupPayload,runChecks,
  renameAssetDisplayName,
  sanitizeDisplayName,assetDisplayLabel,thumbnailInspection,
  designatedThumbnail,imageFormatOf,imageOptimizationRecords,
  applyOptRecordsToProject,sortAssets,markExport,
  PASSPORT_LIMITS,PASSPORT_LIMITATIONS} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildManifest,buildInventoryCsv,buildSummaryCsv,buildReportHtml,
  buildPassportPdf,buildPackageReadme} from '../js/lib/passport-exports.js';
import {makeOptRecord} from '../js/lib/opt-records.js';

const SHA='a'.repeat(64),SHA2='b'.repeat(64);
const asset=(over={})=>({id:'a-1',name:'IMG_4021-final.mp4',size:1000,
  type:'video/mp4',kind:'video',addedAt:'2026-12-18T00:00:00.000Z',
  sha256:SHA,recordSource:'device-inspection',
  facts:{width:1920,height:1080,aspect:'16:9'},...over});
const project=(over={})=>normalizeProject({id:'p-r19',name:'Launch film',
  presetId:'youtube',createdAt:1766016000000,updatedAt:1766016000000,
  assets:[asset()],checklist:[],sources:[],history:[],checks:{},
  ...over}).project;
const img=(over={})=>asset({id:'a-img',name:'thumb-final.png',size:500000,
  type:'image/png',kind:'image',sha256:SHA2,
  facts:{width:1280,height:720,aspect:'16:9'},...over});

test('sanitize/label: cap, control+bidi strip, non-strings dropped',()=>{
  assert.equal(PASSPORT_LIMITS.maxAssetDisplayName,200);
  assert.equal(sanitizeDisplayName('  Hero   cut  '),'Hero cut');
  assert.equal(sanitizeDisplayName(''),null);
  assert.equal(sanitizeDisplayName('   '),null);
  assert.equal(sanitizeDisplayName(null),null);
  assert.equal(sanitizeDisplayName(undefined),null);
  for(const bad of [42,{},[],['x'],{__proto__:{polluted:true}},true])
    assert.equal(sanitizeDisplayName(bad),null,JSON.stringify(bad));
  assert.equal({}.polluted,undefined);
  // Control chars and bidi overrides (provenance spoofing) are stripped.
  assert.equal(sanitizeDisplayName('a\u0000b\u001fc\u007fd'),'a b c d');
  assert.equal(sanitizeDisplayName('x\u202e)eman lanimir\u202c'),'x )eman lanimir');
  assert.equal(sanitizeDisplayName('\ufeffHero'),'Hero');
  // Cap is in code points: 250 emoji -> 200 whole emoji, no lone surrogate.
  const capped=sanitizeDisplayName('🎬'.repeat(250));
  assert.equal(Array.from(capped).length,200);
  assert.equal(sanitizeDisplayName('x'.repeat(500)).length,200);
  // Label always pairs display name with the original filename.
  assert.equal(assetDisplayLabel({name:'a.mp4',displayName:'Hero'}),
    'Hero (display name; original filename: a.mp4)');
  assert.equal(assetDisplayLabel({name:'a.mp4',displayName:null}),'a.mp4');
  assert.equal(assetDisplayLabel({name:'a.mp4'}),'a.mp4');
  assert.equal(assetDisplayLabel(null),'unnamed asset');
  // A hostile hand-built displayName is cleaned in the label too.
  assert.equal(assetDisplayLabel({name:'a.mp4',displayName:{x:1}}),'a.mp4');
});

test('rename/clear: only displayName changes; facts/hash/id untouched',()=>{
  const p=project({assets:[asset(),img()],thumbnailAssetId:'a-img'});
  const before=structuredClone(p.assets[0]);
  const r=renameAssetDisplayName(p,'a-1','  Hero opening  ');
  assert.equal(r.ok,true);assert.equal(r.changed,true);
  assert.equal(r.displayName,'Hero opening');
  assert.equal(r.previousDisplayName,null);
  const after=p.assets[0];
  assert.equal(after.displayName,'Hero opening');
  for(const k of ['id','name','size','type','kind','addedAt','sha256',
      'recordSource','facts'])
    assert.deepEqual(after[k],before[k],k);
  assert.equal(p.thumbnailAssetId,'a-img');
  // Clear via empty string and via null are the same state.
  assert.equal(renameAssetDisplayName(p,'a-1','').displayName,null);
  assert.equal(p.assets[0].displayName,null);
  renameAssetDisplayName(p,'a-1','Hero');
  assert.equal(renameAssetDisplayName(p,'a-1',null).changed,true);
  assert.equal(p.assets[0].displayName,null);
  assert.equal(p.assets[0].name,before.name);
  assert.equal(p.assets[0].sha256,SHA);
});

test('rename: check invalidation + history like other mutations; no-op keeps checks',()=>{
  const p=project();
  p.checks=runChecks(p);markExport(p,['manifest']);
  assert.ok(Object.keys(p.checks).length&&p.exports.manifestAt);
  const histBefore=p.history.length;
  const r=renameAssetDisplayName(p,'a-1','Hero opening');
  assert.equal(r.changed,true);
  assert.deepEqual(p.checks,{});assert.deepEqual(p.exports,{});
  assert.equal(p.history.length,histBefore+1);
  assert.match(p.history.at(-1).event,/Asset display name set: "Hero opening"/);
  assert.match(p.history.at(-1).event,/original filename: IMG_4021-final\.mp4/);
  assert.match(p.history.at(-1).event,/file itself not renamed/);
  // No-op rename (same cleaned value) keeps fresh check results.
  p.checks=runChecks(p);
  const noop=renameAssetDisplayName(p,'a-1',' Hero   opening ');
  assert.equal(noop.changed,false);
  assert.ok(Object.keys(p.checks).length);
  // Clearing when none set is also a no-op; a real clear invalidates.
  renameAssetDisplayName(p,'a-1',null);
  assert.deepEqual(p.checks,{});
  assert.match(p.history.at(-1).event,/display name cleared/);
  p.checks=runChecks(p);
  assert.equal(renameAssetDisplayName(p,'a-1','').changed,false);
  assert.ok(Object.keys(p.checks).length);
  // Unknown asset / non-text input: refused, nothing changes.
  const bad=renameAssetDisplayName(p,'a-nope','X');
  assert.equal(bad.ok,false);assert.match(bad.error,/no longer/);
  assert.equal(renameAssetDisplayName(p,'a-1',{x:1}).ok,false);
  assert.ok(Object.keys(p.checks).length);
});

test('import: hostile displayName sanitised, original name preserved',()=>{
  const hostile=JSON.parse('{"id":"p-h","name":"x","presetId":"youtube",'
    +'"assets":[{"id":"a-1","name":"real.mp4","size":10,"kind":"video",'
    +'"sha256":"'+SHA+'","displayName":"'+'y'.repeat(500)+'","facts":{}},'
    +'{"id":"a-2","name":"two.mp4","kind":"video",'
    +'"displayName":{"__proto__":{"polluted":true}},"facts":{}},'
    +'{"id":"a-3","name":"three.mp4","kind":"video","displayName":42,'
    +'"facts":{}}],"__proto__":{"polluted":true}}');
  const {projects:[p]}=parseProjectImport({projects:[hostile]});
  assert.equal({}.polluted,undefined);
  assert.equal(p.assets[0].name,'real.mp4');
  assert.equal(p.assets[0].displayName.length,200);
  assert.equal(p.assets[0].sha256,SHA);
  assert.equal(p.assets[1].displayName,null);
  assert.equal(p.assets[2].displayName,null);
  // Control/bidi-laden label is cleaned on the local normalize path too.
  const local=project({assets:[asset({displayName:'a\u0007b\u202ec'})]});
  assert.equal(local.assets[0].displayName,'a b c');
  // Older records without the field normalize to null (never invented).
  assert.equal(project().assets[0].displayName,null);
});

test('exports: manifest/CSV/HTML/PDF/README carry both names distinctly',()=>{
  const p=project({assets:[asset(),img()],thumbnailAssetId:'a-img'});
  renameAssetDisplayName(p,'a-1','Hero opening');
  renameAssetDisplayName(p,'a-img','=Hero thumb');
  const m=buildManifest(p,{exportedAt:'2026-12-18T12:00:00.000Z'});
  assert.equal(m.assets[0].name,'IMG_4021-final.mp4');
  assert.equal(m.assets[0].displayName,'Hero opening');
  assert.equal(m.assets[1].name,'thumb-final.png');
  assert.equal(m.assets[1].displayName,'=Hero thumb');
  assert.equal(m.thumbnail.assetName,'thumb-final.png');
  assert.equal(m.thumbnail.assetDisplayName,'=Hero thumb');
  assert.ok(m.limitations.some(l=>/display names are optional labels/i.test(l)));
  // Unrenamed assets export displayName:null, not a missing field.
  const plain=buildManifest(project());
  assert.ok('displayName' in plain.assets[0]);
  assert.equal(plain.assets[0].displayName,null);
  // Hand-built hostile project cannot export an oversized/object label.
  const evil=buildManifest({id:'p',name:'n',presetId:'youtube',
    assets:[{name:'a.mp4',kind:'video',size:1,displayName:'z'.repeat(999)},
      {name:'b.mp4',kind:'video',size:1,displayName:{x:1}}],
    checks:{},sources:[],checklist:[],history:[],exports:{}});
  assert.equal(evil.assets[0].displayName.length,200);
  assert.equal(evil.assets[1].displayName,null);

  const csv=buildInventoryCsv(p);
  assert.match(csv,/^name,display_name,kind,/);
  assert.match(csv,/IMG_4021-final\.mp4,Hero opening,video,/);
  assert.match(csv,/'=Hero thumb/); // formula-injection guard on label too

  const summary=buildSummaryCsv(p);
  assert.match(summary,/asset,IMG_4021-final\.mp4,display name: Hero opening \(original filename: IMG_4021-final\.mp4\)/);
  assert.match(summary,/thumbnail,asset,thumb-final\.png/);
  assert.match(summary,/thumbnail,displayName,'?=Hero thumb/);

  const html=buildReportHtml(p);
  assert.match(html,/<th>Original filename<\/th><th>Display name \(label only\)<\/th>/);
  assert.ok(html.includes('<td>IMG_4021-final.mp4</td><td>Hero opening</td>'));
  assert.ok(html.includes('<td>thumb-final.png</td><td>=Hero thumb</td>'));

  const pdf=Buffer.from(buildPassportPdf(p)).toString('latin1');
  // PDF table cells wrap (and parentheses are escaped), so assert the
  // label pieces rather than one unwrapped string.
  assert.ok(pdf.includes('Hero opening \\(display name;'));
  assert.ok(pdf.includes('original filename:'));
  assert.ok(pdf.includes('IMG_4021-final.mp4'));
  assert.ok(pdf.includes('thumb-final.png'));

  const readme=buildPackageReadme(p,m);
  assert.match(readme,/Hero opening \(display name; original filename: IMG_4021-final\.mp4\)/);
  assert.match(readme,/Display names below are Passport labels only/);
  assert.match(readme,new RegExp('SHA-256: '+SHA));
});

test('exports: hostile label escaped in HTML; round-trips preserve both names',()=>{
  const p=project();
  renameAssetDisplayName(p,'a-1','<script>alert(1)</script>');
  const html=buildReportHtml(p);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  // Passport JSON round-trip: both names survive, checks still reset.
  p.checks=runChecks(p);
  const {projects:[back]}=parseProjectImport(
    JSON.parse(JSON.stringify(buildManifest(p))));
  assert.equal(back.assets[0].name,'IMG_4021-final.mp4');
  assert.equal(back.assets[0].displayName,'<script>alert(1)</script>');
  assert.deepEqual(back.checks,{});
  // Backup round-trip likewise.
  const {projects:[restored]}=parseProjectImport(
    JSON.parse(JSON.stringify(buildBackupPayload([p],null))));
  assert.equal(restored.assets[0].displayName,'<script>alert(1)</script>');
  assert.equal(restored.assets[0].sha256,SHA);
});

test('matching unaffected: opt-records use original name+size, never label',()=>{
  const rec=makeOptRecord({tool:'I01',originalName:'photo.png',
    outputName:'photo-finalora.jpg',originalSizeBytes:2000,
    optimizedSizeBytes:500,optimizedFormat:'jpeg',optimizedWidth:1280,
    optimizedHeight:720,quality:85,id:'opt-r19',
    createdAt:'2026-12-18T10:00:00.000Z'});
  const p=project({assets:[img({id:'a-i',name:'photo-finalora.jpg',
    size:500,type:'image/jpeg'})]});
  renameAssetDisplayName(p,'a-i','Totally different label.jpg');
  const report=applyOptRecordsToProject(p,[rec]);
  assert.equal(report.exact,1); // matched despite the label
  assert.equal(report.details[0].asset,'photo-finalora.jpg');
  assert.equal(report.details[0].displayName,'Totally different label.jpg');
  const read=imageOptimizationRecords(p);
  assert.equal(read.records[0].asset,'photo-finalora.jpg');
  assert.equal(read.records[0].displayName,'Totally different label.jpg');
  // A record whose outputName equals only the DISPLAY name must not match.
  const decoy=makeOptRecord({tool:'I01',originalName:'x.png',
    outputName:'Totally different label.jpg',originalSizeBytes:2000,
    optimizedSizeBytes:500,optimizedFormat:'jpeg',optimizedWidth:1280,
    optimizedHeight:720,quality:85,id:'opt-decoy',
    createdAt:'2026-12-18T10:01:00.000Z'});
  const p2=project({assets:[img({id:'a-i',name:'photo-finalora.jpg',
    size:500,type:'image/jpeg'})]});
  renameAssetDisplayName(p2,'a-i','Totally different label.jpg');
  assert.equal(applyOptRecordsToProject(p2,[decoy]).matched,0);
});

test('matching unaffected: duplicates by hash, thumbnail by asset, filename/format by original',()=>{
  // Same display name, different hashes: not duplicates.
  const sameLabel=project({presetId:'photography',assets:[
    img({id:'a-1'}),img({id:'a-2',name:'other.png',sha256:'c'.repeat(64)})]});
  renameAssetDisplayName(sameLabel,'a-1','Hero');
  renameAssetDisplayName(sameLabel,'a-2','Hero');
  assert.equal(runChecks(sameLabel).duplicates.state,'Passed');
  // Different display names, same hash: still exact duplicates.
  const sameHash=project({presetId:'photography',assets:[
    img({id:'a-1'}),img({id:'a-2',name:'other.png'})]}); // img() same SHA2
  renameAssetDisplayName(sameHash,'a-1','One');
  renameAssetDisplayName(sameHash,'a-2','Two');
  assert.equal(runChecks(sameHash).duplicates.state,'Warning');
  // Thumbnail designation follows the asset across a rename.
  const p=project({assets:[img()],thumbnailAssetId:'a-img'});
  renameAssetDisplayName(p,'a-img','Hero thumb');
  assert.equal(designatedThumbnail(p).id,'a-img');
  const t=thumbnailInspection(p);
  assert.equal(t.designated,true);
  assert.equal(t.assetName,'thumb-final.png');
  assert.equal(t.assetDisplayName,'Hero thumb');
  assert.match(runChecks(p).thumbnail.detail,
    /Hero thumb \(display name; original filename: thumb-final\.png\)/);
  // Filename check: tidy label cannot hide a messy original…
  const messy=project({assets:[asset({name:'untitled final-final (1).mp4'})]});
  renameAssetDisplayName(messy,'a-1','clean-hero');
  const messyCheck=runChecks(messy).filename;
  assert.equal(messyCheck.state,'Warning');
  assert.match(messyCheck.detail,/Review original filenames/);
  assert.match(messyCheck.detail,/clean-hero \(display name; original filename: untitled/);
  // …and a messy label is not a filename problem.
  const clean=project();
  renameAssetDisplayName(clean,'a-1','untitled final-final (1)');
  assert.equal(runChecks(clean).filename.state,'Passed');
  // Image format comes from the original extension, not the label.
  assert.equal(imageFormatOf({name:'photo.jpg',type:'',displayName:'x.png'}).format,'JPEG');
  // Check details show label + original (provenance), never label alone.
  const labelled=project();
  renameAssetDisplayName(labelled,'a-1','Hero opening');
  assert.match(runChecks(labelled)['video-specs'].detail,
    /Hero opening \(display name; original filename: IMG_4021-final\.mp4\): 1920×1080/);
  // Sort by name uses the visible name, tie-broken by original.
  const sorted=sortAssets([
    {name:'zebra.mp4',displayName:'Apple'},
    {name:'apple.mp4',displayName:null},
    {name:'mango.mp4',displayName:'Apple'}],'name');
  assert.deepEqual(sorted.map(a=>a.name),
    ['mango.mp4','zebra.mp4','apple.mp4']);
});

test('UI wiring: per-asset controls, aria labels, focus-safe, aria-live status',()=>{
  const src=readFileSync(new URL('../js/passport.js',import.meta.url),'utf8')+readFileSync(new URL('../js/lib/i18n-passport.js',import.meta.url),'utf8'); // R23 catalogue
  // Per-asset input + set/clear, capped, labelled by original filename.
  assert.match(src,/maxlength:PASSPORT_LIMITS\.maxAssetDisplayName/);
  assert.match(src,/'aria-label':t\('passport\.assets\.displayNameAria'/); assert.match(src,/Display name for asset \{position\} \(original filename: \{name\}\)/);
  assert.match(src,/'aria-label':t\('passport\.assets\.setDisplayNameAria'/);
  assert.match(src,/'aria-label':t\('passport\.assets\.clearDisplayNameAria'/);
  assert.match(src,/field\(t\('passport\.assets\.displayNameField',\s*\{label:assetDisplayLabel\(a\)\}\),displayInput\)/);
  assert.match(src,/renameAssetDisplayName\(project,a\.id,raw\)/);
  assert.match(src,/e\.key==='Enter'/);
  // Honest status copy through the aria-live statusBox (st.ok/st.warn).
  assert.match(src,/The file itself was not renamed: original filename, measured facts and SHA-256 are unchanged\. Check results were cleared/);
  assert.match(src,/Nothing changed; check results were kept/);
  // Inventory + remove/thumbnail present the provenance label.
  assert.match(src,/project\.assets\.map\(a=>\[assetDisplayLabel\(a\),a\.kind/);
  assert.match(src,/passport\.assets\.removeButton/);
  assert.match(src,/passport\.assets\.removeButton/);
  assert.ok(PASSPORT_LIMITATIONS.some(l=>/matching always uses the original filename\/hash/.test(l)));
});
