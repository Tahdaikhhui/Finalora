// Round 20 workstream B: Passport asset drag-reorder (§20).
// Stored order is the project.assets array order; moveAsset() is the
// one mutation behind drag-drop and Move up/Move down. A real move
// clears check results + writes history like rename/sort; a no-op
// (already first/last, drop on self) keeps them and says so. Exports
// iterate the array and stamp a derived 1-based position; import
// preserves given order and never trusts an imported position field.
// Pure logic + static UI wiring assertions (no browser; rendered QA
// is not claimed).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeProject,parseProjectImport,buildBackupPayload,runChecks,
  moveAsset,sortAssets,markExport,
  designatedThumbnail,applyOptRecordsToProject,
  PASSPORT_LIMITATIONS} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildManifest,buildInventoryCsv,buildSummaryCsv,buildReportHtml,
  buildPassportPdf,buildPackageReadme} from '../js/lib/passport-exports.js';
import {makeOptRecord} from '../js/lib/opt-records.js';

const SHA='a'.repeat(64),SHA2='b'.repeat(64),SHA3='c'.repeat(64);
const asset=(over={})=>({id:'a-1',name:'one.mp4',size:1000,
  type:'video/mp4',kind:'video',addedAt:'2026-12-18T00:00:00.000Z',
  sha256:SHA,recordSource:'device-inspection',
  facts:{width:1920,height:1080,aspect:'16:9'},...over});
const three=()=>[
  asset(),
  asset({id:'a-2',name:'two.png',type:'image/png',kind:'image',
    sha256:SHA2,facts:{width:1280,height:720,aspect:'16:9'}}),
  asset({id:'a-3',name:'three.mp3',type:'audio/mpeg',kind:'audio',
    sha256:SHA3,facts:{}})];
const project=(over={})=>normalizeProject({id:'p-r20',name:'Launch film',
  presetId:'youtube',createdAt:1766016000000,updatedAt:1766016000000,
  assets:three(),checklist:[],sources:[],history:[],checks:{},
  ...over}).project;
const ids=p=>p.assets.map(a=>a.id);

test('moveAsset: moves by id, returns position, only order changes',()=>{
  const p=project({thumbnailAssetId:'a-2'});
  const before=structuredClone(p.assets);
  const r=moveAsset(p,'a-1',2);
  assert.equal(r.ok,true);assert.equal(r.changed,true);
  assert.equal(r.fromIndex,0);assert.equal(r.toIndex,2);
  assert.equal(r.position,3);assert.equal(r.total,3);
  assert.deepEqual(ids(p),['a-2','a-3','a-1']);
  // Every asset record is byte-identical, just re-sequenced; the
  // id-based thumbnail designation follows its asset.
  assert.deepEqual([...p.assets].sort((x,y)=>x.id.localeCompare(y.id)),
    [...before].sort((x,y)=>x.id.localeCompare(y.id)));
  assert.equal(p.thumbnailAssetId,'a-2');
  assert.equal(designatedThumbnail(p).id,'a-2');
  // Move back up one step (keyboard Move up semantics).
  const up=moveAsset(p,'a-1',1);
  assert.equal(up.position,2);assert.deepEqual(ids(p),['a-2','a-1','a-3']);
  // Adjacent swap and move-to-front.
  moveAsset(p,'a-3',0);assert.deepEqual(ids(p),['a-3','a-2','a-1']);
});

test('moveAsset: real move clears checks/exports + history; no-op keeps them',()=>{
  const p=project();
  p.checks=runChecks(p);markExport(p,['manifest']);
  const histBefore=p.history.length;
  const r=moveAsset(p,'a-3',0);
  assert.equal(r.changed,true);
  assert.deepEqual(p.checks,{});assert.deepEqual(p.exports,{});
  assert.equal(p.history.length,histBefore+1);
  assert.match(p.history.at(-1).event,
    /Asset moved: three\.mp3 from position 3 to position 1 of 3 \(manual\/custom order\)/);
  // No-ops: drop on self, Move up on first, Move down on last
  // (out-of-range targets clamp onto the current index).
  p.checks=runChecks(p);markExport(p,['manifest']);
  const hist2=p.history.length;
  for(const [id,to] of [['a-3',0],['a-3',-1],['a-2',3],['a-2',99],['a-1',1]]){
    const noop=moveAsset(p,id,to);
    assert.equal(noop.ok,true,`${id}->${to}`);
    assert.equal(noop.changed,false,`${id}->${to}`);
  }
  assert.deepEqual(ids(p),['a-3','a-1','a-2']);
  assert.ok(Object.keys(p.checks).length&&p.exports.manifestAt);
  assert.equal(p.history.length,hist2);
  // Clamping is a real move when the asset is not already at that end.
  assert.equal(moveAsset(p,'a-2',-50).position,1);
  assert.deepEqual(ids(p),['a-2','a-3','a-1']);
  assert.equal(moveAsset(p,'a-2',50).position,3);
  assert.deepEqual(ids(p),['a-3','a-1','a-2']);
});

test('moveAsset: hostile inputs refused, nothing changes',()=>{
  const p=project();
  p.checks=runChecks(p);
  const hist=p.history.length;
  for(const [proj,id,to] of [
      [p,'a-nope',0],[p,'',0],[p,null,0],[p,42,0],[p,{},0],
      [p,'a-1',NaN],[p,'a-1',Infinity],[p,'a-1',-Infinity],
      [p,'a-1',1.5],[p,'a-1','1'],[p,'a-1',null],[p,'a-1',{}],
      [null,'a-1',0],[undefined,'a-1',0],[{},'a-1',0],
      [{assets:'nope'},'a-1',0],[{assets:null},'a-1',0]]){
    const r=moveAsset(proj,id,to);
    assert.equal(r.ok,false,JSON.stringify([id,String(to)]));
    assert.equal(r.changed,false);
    assert.ok(r.error);
  }
  assert.deepEqual(ids(p),['a-1','a-2','a-3']);
  assert.ok(Object.keys(p.checks).length);
  assert.equal(p.history.length,hist);
  // Single-asset project: every move is a no-op.
  const solo=project({assets:[asset()]});
  assert.equal(moveAsset(solo,'a-1',5).changed,false);
  assert.equal(moveAsset(solo,'a-1',0).position,1);
});

test('exports respect stored order and stamp derived position',()=>{
  const p=project({thumbnailAssetId:'a-2'});
  moveAsset(p,'a-1',2); // two.png, three.mp3, one.mp4
  assert.deepEqual(ids(p),['a-2','a-3','a-1']);
  const m=buildManifest(p,{exportedAt:'2026-12-18T12:00:00.000Z'});
  assert.deepEqual(m.assets.map(a=>a.name),
    ['two.png','three.mp3','one.mp4']);
  assert.deepEqual(m.assets.map(a=>a.position),[1,2,3]);
  // A stale/hostile position already on an asset cannot disagree
  // with the array order in the export.
  p.assets[0].position=99;
  assert.equal(buildManifest(p).assets[0].position,1);
  delete p.assets[0].position;
  // Inventory CSV: existing columns keep their places, position last,
  // rows in stored order.
  const csv=buildInventoryCsv(p).trimEnd().split('\r\n');
  assert.match(csv[0],/^name,display_name,kind,.*facts_json,position$/);
  assert.deepEqual(csv.slice(1).map(r=>r.split(',')[0]),
    ['two.png','three.mp3','one.mp4']);
  assert.deepEqual(csv.slice(1).map(r=>r.split(',').at(-1)),['1','2','3']);
  // Summary CSV asset rows in order with positions.
  const summary=buildSummaryCsv(p);
  const assetRows=summary.split('\r\n').filter(r=>r.startsWith('asset,'));
  assert.deepEqual(assetRows.map(r=>r.split(',')[1]),
    ['two.png','three.mp3','one.mp4']);
  assert.match(assetRows[0],/position 1 of 3/);
  assert.match(assetRows[2],/position 3 of 3/);
  // HTML report: Position column, rows in stored order.
  const html=buildReportHtml(p);
  assert.match(html,/<th>Position<\/th><th>Original filename<\/th>/);
  assert.ok(html.indexOf('<td>1</td><td>two.png</td>')
    <html.indexOf('<td>2</td><td>three.mp3</td>'));
  assert.ok(html.indexOf('<td>2</td><td>three.mp3</td>')
    <html.indexOf('<td>3</td><td>one.mp4</td>'));
  // ZIP README numbered in stored order (ZIP itself is assembled in
  // the UI from manifest/inventory/report/readme — see wiring test).
  const readme=buildPackageReadme(p,m);
  assert.match(readme,/Assets \(in Passport order/);
  assert.ok(readme.indexOf('1. two.png')<readme.indexOf('2. three.mp3'));
  assert.ok(readme.indexOf('2. three.mp3')<readme.indexOf('3. one.mp4'));
  // PDF built from the same manifest: names present, order in the
  // content stream follows the manifest order.
  const pdf=Buffer.from(buildPassportPdf(p)).toString('latin1');
  assert.ok(pdf.indexOf('two.png')<pdf.indexOf('three.mp3'));
  assert.ok(pdf.indexOf('three.mp3')<pdf.indexOf('one.mp4'));
  assert.ok(PASSPORT_LIMITATIONS.some(l=>/1-based position/.test(l)));
});

test('import/normalize preserve given order; position never trusted',()=>{
  // Old backup shape (no position anywhere) imports in given order.
  const old={backupVersion:2,projects:[{id:'p-old',name:'Old',
    presetId:'youtube',assets:three().reverse()}]};
  const {projects:[p1]}=parseProjectImport(structuredClone(old));
  assert.deepEqual(ids(p1),['a-3','a-2','a-1']);
  assert.ok(!('position' in p1.assets[0])); // derived, never stored
  // Hostile position fields contradicting array order are dropped;
  // the array order wins and positions re-derive on export.
  const hostile=structuredClone(old);
  hostile.projects[0].assets.forEach((a,i)=>{a.position=3-i;});
  const {projects:[p2]}=parseProjectImport(hostile);
  assert.deepEqual(ids(p2),['a-3','a-2','a-1']);
  assert.deepEqual(buildManifest(p2).assets.map(a=>a.position),[1,2,3]);
  assert.deepEqual(buildManifest(p2).assets.map(a=>a.id),
    ['a-3','a-2','a-1']);
  // Passport JSON round-trip keeps the manual order.
  const p=project();moveAsset(p,'a-2',0);
  const {projects:[back]}=parseProjectImport(
    JSON.parse(JSON.stringify(buildManifest(p))));
  assert.deepEqual(ids(back),['a-2','a-1','a-3']);
  // Backup round-trip keeps it too (whole project incl. array order
  // is what persistence stores).
  const {projects:[restored]}=parseProjectImport(
    JSON.parse(JSON.stringify(buildBackupPayload([p],null))));
  assert.deepEqual(ids(restored),['a-2','a-1','a-3']);
  // Local normalize (IndexedDB read-back path) preserves order.
  assert.deepEqual(ids(normalizeProject(p).project),['a-2','a-1','a-3']);
});

test('matching unaffected by position: thumbnail, opt-records, duplicates',()=>{
  const p=project({thumbnailAssetId:'a-2'});
  moveAsset(p,'a-2',2);
  assert.equal(designatedThumbnail(p).id,'a-2');
  // Optimization records match by original name+size wherever the
  // image now sits.
  const rec=makeOptRecord({tool:'I01',originalName:'two-original.png',
    outputName:'two.png',originalSizeBytes:2000,optimizedSizeBytes:500,
    optimizedFormat:'jpeg',optimizedWidth:1280,optimizedHeight:720,
    quality:85,id:'opt-r20',createdAt:'2026-12-18T10:00:00.000Z'});
  p.assets.find(a=>a.id==='a-2').size=500;
  assert.equal(applyOptRecordsToProject(p,[rec]).exact,1);
  // Duplicates are by SHA-256 regardless of order.
  const dup=project({presetId:'photography',
    assets:[asset(),asset({id:'a-9',name:'copy.mp4'})]});
  moveAsset(dup,'a-9',0);
  assert.equal(runChecks(dup).duplicates.state,'Warning');
  // Manual/custom is not a sort: sortAssets leaves order untouched.
  assert.deepEqual(sortAssets(p.assets,'manual').map(a=>a.id),ids(p));
  assert.deepEqual(sortAssets(p.assets,'custom').map(a=>a.id),ids(p));
});

test('UI wiring: draggable rows, keyboard move, focus, aria-live, sort honesty',()=>{
  const src=readFileSync(new URL('../js/passport.js',import.meta.url),'utf8')+readFileSync(new URL('../js/lib/i18n-passport.js',import.meta.url),'utf8'); // R23 catalogue
  // Draggable asset rows with the full HTML5 drag event set; dragging
  // from a control does not start a reorder; external drags ignored.
  assert.match(src,/class:'controls asset-row',draggable:'true'/);
  assert.match(src,/ondragstart:e=>\{/);
  assert.match(src,/closest\?\.\('input,button,textarea,select,a'\)/);
  assert.match(src,/ondragover:e=>\{\s*\n\s*if\(!dragAssetId\)return;/);
  assert.match(src,/ondrop:e=>\{[\s\S]*?applyAssetMove\(draggedId,i\)/);
  assert.match(src,/ondragend:e=>\{dragAssetId=null;/);
  assert.match(src,/e\.dataTransfer\.effectAllowed='move'/);
  assert.match(src,/dropEffect='move'/);
  // Keyboard/touch alternative: Move up/down naming the asset, never
  // disabled at the ends (no-op message instead), dataset id refocus.
  assert.match(src,/moveBtn\('up',-1,t\('passport\.assets\.moveUp'\)\)/); assert.match(src,/'passport\.assets\.moveUp':'Move up'/);
  assert.match(src,/'aria-label':t\('passport\.assets\.moveAria',\s*\{action:text,label:assetDisplayLabel\(a\)\}\)/);
  assert.match(src,/dataset:\{assetMove:a\.id,assetMoveDir:dir\}/);
  assert.doesNotMatch(src,/moveBtn[\s\S]{0,300}disabled/);
  // Focus retained after a keyboard move (refocus same direction by
  // asset id, queued after render's own focus restore).
  assert.match(src,/querySelectorAll\('\[data-asset-move\]'\)/);
  assert.match(src,/n\.dataset\.assetMove===assetId/);
  assert.match(src,/btn\.focus\(\{preventScroll:true\}\)/);
  // aria-live announcement of new position via the statusBox, and an
  // honest no-op message that keeps check results.
  assert.match(src,/Moved \"\{label\}\" to position \{position\} of \{total\} \(manual\/custom order\)\. Check results were cleared/);
  assert.match(src,/is already at position \{position\} of \{total\}\. Nothing changed; check results were kept/);
  // Sort UI is action buttons (no persistent select claiming a sort);
  // copy states stored/manual order honestly.
  assert.match(src,/t\('passport\.assets\.sortBy',\{key\}\)/); assert.match(src,/'passport\.assets\.sortBy':'Sort by \{key\}'/);
  assert.match(src,/moving an asset by hand afterwards makes it a manual\/custom order again/);
  assert.match(src,/that is now the stored order \(drag a row or use Move up\/Move down for a manual\/custom order\)/);
  // Reorder saves through the existing verified persist flow, which
  // now also verifies the read-back asset id sequence (order).
  // Round 43 pin update: read-back strengthened from name + asset-id
  // sequence to exact canonical content match (array order still
  // significant, so reorder verification is subsumed, not weakened).
  assert.match(src,/const saved=await persistProject\(project,st\);[\s\S]{0,400}passport\.assets\.moved/);
  assert.match(src,/projectReadBackMatches\(project,back\)/);
  assert.match(src,/canonicalProject\(written\)===canonicalProject\(read\)/);
  // ZIP package is assembled from the order-respecting builders.
  assert.match(src,/buildPackageReadme\(project,manifest\)/);
  assert.match(src,/inventory\.csv',data:enc\.encode\('\\uFEFF'\+buildInventoryCsv\(project\)\)/); // Round 39 BOM
});
