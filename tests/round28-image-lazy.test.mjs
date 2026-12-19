// Round 28 worker A: Image Studio lazy compaction.
// Before (gzip-9, static graph of js/tools/image.js minus homepage
// graph, same method as tests/round7-design-i18n.test.mjs):
//   image lazy extra 53,800 gz (margin 1,200 under the 55,000 budget)
//     js/tools/image.js 23,358 + lib/i18n-image.js 9,598
//     + lib/analysis-image.js 16,397 + lib/analysis-shared.js 1,737
//     + lib/image-math.js 2,710
// After: 33,769 gz (image.js 24,171 incl. loader glue + i18n-image
// 9,598) — a 20,031 gz saving, margin 21,231. The verdict/report
// builders moved verbatim into four per-tool-group modules
// (image-analysis-encode/geometry/inspect/compose.js) plus
// image-math.js, dynamically imported on file pick via
// createLazyLoader (Round 27 V10 pattern: loading state, honest
// failure copy + Retry, superseded-pick guard). Budgets not raised.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as barrel from '../js/lib/analysis-image.js';
import * as encode from '../js/lib/image-analysis-encode.js';
import * as geometry from '../js/lib/image-analysis-geometry.js';
import * as inspect from '../js/lib/image-analysis-inspect.js';
import * as compose from '../js/lib/image-analysis-compose.js';
import {imageTools} from '../js/tools/image.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

// Static graph: `import ... from` and `export ... from` both load the
// target eagerly, so both count; dynamic import() is lazy and is
// deliberately not followed (round27-compaction method).
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const sumGz=files=>files.reduce((a,f)=>a+gz(f),0);

test('round28 image lazy: analysis groups out of the studio graph',()=>{
  const home=new Set(staticGraph('js/app.js'));
  const extra=staticGraph('js/tools/image.js').filter(f=>!home.has(f));
  for(const lazy of ['js/lib/analysis-image.js','js/lib/analysis-shared.js',
      'js/lib/image-math.js','js/lib/image-analysis-encode.js',
      'js/lib/image-analysis-geometry.js',
      'js/lib/image-analysis-inspect.js',
      'js/lib/image-analysis-compose.js'])
    assert.ok(!extra.includes(lazy),lazy+' must not load with the studio');
  const total=sumGz(extra);
  assert.ok(total<=55_000,`image lazy extra gz ${total} > 55000 budget`);
  // Round 33 re-baseline: lib/text.js (3,451 gz) moved from the
  // homepage graph to lazy-only, so this extra (studio minus
  // homepage) grows by that accounting shift alone; route bytes
  // are unchanged. Target raised by the shift, slack preserved;
  // the 55,000 budget above is untouched.
  assert.ok(total<=40_500,
    `image lazy extra gz ${total} > 40500 Round-38 target (decode-timeout wiring; was 53800)`);
  const image=read('js/tools/image.js');
  for(const mod of ['image-analysis-encode','image-analysis-geometry',
      'image-analysis-inspect','image-analysis-compose','image-math'])
    assert.ok(image.includes(`import('../lib/${mod}.js')`),
      mod+' is dynamically imported');
  assert.doesNotMatch(image,
    /^\s*import[^;]*from\s+'\.\.\/lib\/(analysis-image|image-math|image-analysis-)/m,
    'no static analysis/image-math import remains');
  // Loading + honest failure + working Retry (existing i18n keys only),
  // superseded pick / Reset guard, and build errors still surface.
  assert.match(image,/createLazyLoader\(\(\)=>import\('\.\.\/lib\/image-analysis-encode\.js'\)\)/);
  assert.match(image,/t\('common\.loading'\)/);
  assert.match(image,/t\('tool\.loadFailed'\)/);
  assert.match(image,/t\('tool\.loadFailedHint'\)/);
  assert.match(image,/t\('common\.retry'\)/);
  assert.match(image,/if\(!box\.isConnected\)return null;/);
  assert.match(image,/await build\(\{loaded,out:container,st,registerDisposer\}\);/);
  // Every one of the 15 tools lazy-loads its group on file pick.
  // Round 49: handler bodies moved to lazy per-group build modules
  // (image-encode/geometry/inspect/compose.js), so count there; the
  // image.js wrapper adds one more loadAnalysis for the build group.
  const builds=['encode','geometry','inspect','compose']
    .map(g=>read(`js/tools/image-${g}.js`)).join('');
  assert.equal((builds.match(/await loadAnalysis\(load/g)||[]).length,15);
  assert.equal((image.match(/await loadAnalysis\(load/g)||[]).length,1);
  assert.deepEqual(Object.keys(imageTools).sort(),
    Array.from({length:15},(_,i)=>'I'+String(i+1).padStart(2,'0')));
});

test('round28 image lazy: barrel exports unchanged, groups partition them',()=>{
  const groups=[encode,geometry,inspect,compose];
  const names=groups.flatMap(g=>Object.keys(g));
  assert.equal(names.length,33);
  assert.equal(new Set(names).size,33,'no export duplicated across groups');
  assert.deepEqual([...names].sort(),Object.keys(barrel).sort());
  for(const g of groups)
    for(const [name,fn] of Object.entries(g))
      assert.equal(barrel[name],fn,name+' is the same function via barrel');
});

test('round28 image lazy: export bytes pinned (fixed-input hashes; pins updated Round 31/36/40/41/43/44/45/47 deepening (72: I03 pass-67; 71: I07 pass-66; 67: I01 pass-62; 64: I03 pass-59; 59: I08/I15 pass-58; 58: I07 pass-57; 57: I01 pass-56; 54: I03/I07 pass-53; 50: I03/I07 pass-49; 76: I05 pass-71; 48: I05 pass-47; 52: I01 pass-51; 47: I01 pass-46))',()=>{
  const at='2026-12-19T00:00:00.000Z';
  const h=x=>createHash('sha256')
    .update([x.json,x.csv,x.markdown,x.txt].join('\n--\n')).digest('hex');
  // One builder per lazy group (+ trial exports); hashes of the
  // pre-split analysis-image.js output for these exact inputs.
  // Round 47 pass 46: I01 fractional/tiny guards + fuller exports changed bytes on purpose.
  assert.equal(h(encode.compressTargetExports(
    {width:1920,height:1080,sizeBytes:800000,targetBytes:500000,
     format:'image/jpeg'},{fileName:'a.jpg',generatedAt:at})),
    'ea4459943fe2fdc053017c6b1de858410944e2100b18eb6ff2863cc4b98a55cf');
  assert.equal(h(encode.trialEncodeExports(
    [{label:'JPEG q85',format:'image/jpeg',quality:85,bytes:400000},
     {label:'PNG',format:'image/png',quality:null,bytes:900000}],
    800000,{targetBytes:500000,fileName:'a.jpg',generatedAt:at})),
    '870cc0458c9cf6086434a256d4f1a570cad07dd40d7c57de9f90aa64dacf16fa');
  assert.equal(h(geometry.resizeExports(
    {srcW:1920,srcH:1080,width:1280,height:720},
    {fileName:'a.jpg',generatedAt:at})),
    'b4a6e074649a27e171f98258ecc292a1902d3dde155bc1fbe0121e660af954c9'); // Round 72 pass 67: I03 resize deepening changed bytes on purpose
  assert.equal(h(inspect.thumbnailCheckExports(
    {width:1280,height:720,sizeBytes:1500000},
    {fileName:'t.jpg',generatedAt:at})),
    '54c6ff1f85fd397cd5004ede6b40ff5ae7fa196a6a016b35893508885225003f');
  // Round 41 pass 40: I05 derived-not-trusted totals/passed-reason changed bytes on purpose.
  assert.equal(h(compose.batchImageExports(
    [{name:'a.jpg',width:4000,height:3000,size:2000000},
     {name:'b.jpg',width:800,height:600,size:200000}],
    {ext:'jpg',maxWidth:1920,format:'image/jpeg',quality:85,
     generatedAt:at})),
    'b3b90be27ed4080d2e37db5442c92188a29c43e2144068e5eee2b8465f2db074'); // Round 76 pass 71: I05 deepening changed bytes on purpose
});
