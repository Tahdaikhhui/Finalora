// Round 44 worker A: Passport lazy split. The export builders
// (manifest/CSV/README/HTML/PDF) moved verbatim from js/passport.js
// to js/lib/passport-exports.js, loaded via createLazyLoader only on
// the first export click; pdf-writer.js (only buildPassportPdf uses
// it) leaves the Passport static graph with them. Before the split
// the passport lazy extra (static graph of js/passport.js minus the
// homepage graph, round23 method) was 102,490 gz against the 102,500
// cap — a 10-byte margin. The cap is NOT raised; this file pins the
// structural margin (>=3,000 gz, extra <=99,500), that the builders
// are genuinely off both static graphs (no static import, no
// re-export), that export bytes are identical to the pre-split
// baseline, and that a lazy-load failure surfaces honestly before
// anything is marked exported, with a genuine retry.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as passport from '../js/passport.js';
import * as builders from '../js/lib/passport-exports.js';
import {createLazyLoader} from '../js/lib/load-module.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
// Same static-graph + gzip method as tests/round23-i18n.test.mjs.
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const gz=f=>gzipSync(readFileSync(resolve(root,f))).length;

test('round44 passport: builders + pdf-writer off the static graphs, margin >=3000 gz',()=>{
  const homeJs=staticGraph('js/app.js');
  const passportGraph=staticGraph('js/passport.js');
  for(const lazy of ['js/lib/passport-exports.js','js/lib/pdf-writer.js']){
    assert.ok(!passportGraph.includes(lazy),
      `${lazy} must not be in the passport static graph`);
    assert.ok(!homeJs.includes(lazy),
      `${lazy} must not be in the homepage graph`);
  }
  const extra=passportGraph.filter(f=>!homeJs.includes(f));
  const extraGz=extra.reduce((a,f)=>a+gz(f),0);
  // Round 44 target, stricter than the unchanged 102,500 cap
  // (round23): at least 3,000 gz of headroom, not 10 bytes.
  assert.ok(extraGz<=99_500,
    `passport lazy extra gz ${extraGz} > 99500 round44 target`);
  assert.ok(102_500-extraGz>=3_000,
    `margin ${102_500-extraGz} gz < 3000`);
  // Genuinely lazy, not accounting: no static import and no
  // re-export of the builders module in passport.js (a re-export
  // would still load it with the route in the browser), and the
  // only reference is the createLazyLoader dynamic import.
  const src=read('js/passport.js');
  assert.ok(!/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'[^']*passport-exports\.js'/m
    .test(src),'no static import of passport-exports.js');
  assert.ok(!/^\s*export\s+[^'"]*from\s*'[^']*passport-exports\.js'/m
    .test(src),'no re-export of passport-exports.js');
  assert.ok(!/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'[^']*pdf-writer\.js'/m
    .test(src),'no static import of pdf-writer.js');
  assert.match(src,/const loadPassportExports=createLazyLoader\(\s*\(\)=>import\('\.\/lib\/passport-exports\.js'\)\)/,
    'builders load via createLazyLoader dynamic import');
  // The builders module itself statically pulls pdf-writer (that is
  // the point: it arrives with the first export click, not before)
  // and shares helpers from passport.js instead of duplicating them.
  const exportsSrc=read('js/lib/passport-exports.js');
  assert.match(exportsSrc,/from '\.\/pdf-writer\.js'/);
  assert.match(exportsSrc,/from '\.\.\/passport\.js'/);
  // SW precache untouched by this round: neither module is listed
  // there (runtime-cached after first use, like passport.js itself).
  assert.ok(!read('sw.js').includes('passport-exports'));
});

test('round44 passport: builders live in the lazy module only',()=>{
  for(const name of ['csvCell','buildInventoryCsv','buildSourcesCsv',
      'buildSummaryCsv','buildPackageReadme','buildManifest',
      'buildReportHtml','buildPassportPdf']){
    assert.equal(typeof builders[name],'function',`${name} in passport-exports.js`);
    assert.equal(passport[name],undefined,
      `${name} no longer exported from passport.js`);
  }
  // Shared helpers the builders import are exported for that purpose.
  for(const name of ['isoOrNull','presetOf','presetVersionOf','thumbnailDetail'])
    assert.equal(typeof passport[name],'function',name);
});

test('round44 passport: export bytes identical to pre-split baseline',()=>{
  // Fixture + hashes captured from js/passport.js immediately before
  // the split (same project, fixed exportedAt). The manifest is
  // excluded from the hash pin only because normalizeProject
  // generates asset ids for id-less assets (pre-existing
  // nondeterminism, unrelated to the split); every other export —
  // including the PDF bytes — must hash exactly as before.
  const SHA='a'.repeat(64);
  const p=passport.normalizeProject({id:'p-test1',
    name:'Launch film — বাংলা',presetId:'youtube',
    presetVersion:'Finalora guidance v1.0 · 2026-12-18',
    createdAt:1766016000000,updatedAt:1766016000000,
    assets:[{name:'master.mp4',displayName:'Hero',size:1000,
      type:'video/mp4',kind:'video',addedAt:'2026-12-18T00:00:00.000Z',
      sha256:SHA,recordSource:'device-inspection',
      facts:{width:1920,height:1080}},
     {name:'thumb.png',size:500,type:'image/png',kind:'image',
      addedAt:'2026-12-18T01:00:00.000Z',sha256:'b'.repeat(64),
      recordSource:'device-inspection',facts:{width:1280,height:720}}],
    thumbnailAssetId:null,checklist:[{label:'Final',done:true}],
    sources:[{asset:'master.mp4',origin:'Own',licence:'Own',
      attribution:'Hope',recordedAt:'2026-12-18T00:00:00.000Z'}],
    history:[{at:'2026-12-18T00:00:00.000Z',event:'Created'}],
    checks:{},metadataDecision:'removed'}).project;
  p.checks=passport.runChecks(p,new Date('2026-12-18T12:00:00Z'));
  const at='2026-12-18T12:00:00.000Z';
  const m=builders.buildManifest(p,{exportedAt:at});
  const hash=v=>createHash('sha256').update(v).digest('hex')
    +':'+Buffer.byteLength(v);
  assert.equal(hash(builders.buildInventoryCsv(p)),
    'e63189d2167da0d539e8818046dae807cf0b325865bd729ea366353d4cc34a23:449');
  assert.equal(hash(builders.buildSourcesCsv(p)),
    '36eec81eec5f70b3a16dd91effec0c18637249a3fe371af4270346f0fc700de6:96');
  assert.equal(hash(builders.buildSummaryCsv(p,{exportedAt:at})),
    '21098db33a99b4170ac3b0be8cf8a3b1d414cf69ec0acf6270976304a3d55e9a:7149');
  assert.equal(hash(builders.buildPackageReadme(p,m)),
    'f28ccf3fd3f908aedb8b0df73c137e1bad6a8e482615a96b3d8d74c6095275d2:3369');
  // Round 47 security pass 3: HTML report gained a CSP meta (defence in
  // depth for shared/hosted reports); hash re-pinned for that line only.
  assert.equal(hash(builders.buildReportHtml(p,{exportedAt:at})),
    'cb1bde1fd851ae02cbd7e61ecabbc365b1b737ef9010aa6a7af60bb3966cf909:9200');
  const pdf=builders.buildPassportPdf(p,{exportedAt:at});
  assert.equal(hash(Buffer.from(pdf).toString('base64')),
    '6a558c5c129ba7566efc71249223857b2e5c222f435b7f358156036d7c622e5d:60836');
  // Manifest: deterministic once asset ids are fixed, same shape.
  p.assets.forEach((a,i)=>{a.id='a-'+(i+1);});
  const m1=JSON.stringify(builders.buildManifest(p,{exportedAt:at}),null,2);
  const m2=JSON.stringify(builders.buildManifest(p,{exportedAt:at}),null,2);
  assert.equal(m1,m2,'manifest deterministic for a fixed project');
  assert.equal(JSON.parse(m1).assets[0].position,1);
  // Error behaviour unchanged: PDF builder refuses a missing project
  // with the same catalogue message (key moved with the builders,
  // catalogue itself unchanged).
  assert.throws(()=>builders.buildPassportPdf(null),
    /A project is required to build a Passport PDF report\./);
});

test('round44 passport: lazy-load failure is honest, unmarked, retryable',async()=>{
  const src=read('js/passport.js');
  // In exportOnce the builders load BEFORE markExport, and a load
  // failure surfaces the existing export-failed error and returns —
  // no mark, no persist, no silent swallow.
  const once=src.slice(src.indexOf('const exportOnce='));
  const loadAt=once.indexOf('await loadPassportExports()');
  const markAt=once.indexOf('markExport(project,kinds)');
  assert.ok(loadAt>0&&markAt>loadAt,
    'builders load before anything is marked exported');
  assert.match(once.slice(0,markAt),
    /catch\(e\)\{\s*st\.error\(t\('passport\.export\.failed',\{error:e\.message\|\|e\}\)\);\s*return;\s*\}/,
    'load failure surfaces passport.export.failed and returns');
  // The double-click guard still wraps the whole flow, load included.
  assert.match(src,/if\(exportBusy\)return;/);
  // Retry is genuine: createLazyLoader never caches a rejection, so
  // the next press re-attempts the import (and a success is cached).
  let attempts=0;
  const load=createLazyLoader(async()=>{
    attempts++;
    if(attempts<2)throw new Error('offline');
    return {ok:true};
  },{retries:0,delay:0});
  await assert.rejects(load(),/offline/);
  assert.deepEqual(await load(),{ok:true});
  assert.deepEqual(await load(),{ok:true});
  assert.equal(attempts,2,'success cached, failure was not');
});
