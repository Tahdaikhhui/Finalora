// Round 49 worker A: Image Studio lazy structural split.
// Before (node zlib gzip-9 per file, static import graph of
// js/tools/image.js minus homepage graph — round28 method):
//   image lazy extra 40,486 gz (margin 14 under the 40,500 target)
//     js/tools/image.js 26,670 + lib/i18n-image.js 9,955
//     + lib/text.js 3,861
// After: 26,472 gz (image.js 12,613 + i18n-image 9,998 + text
// 3,861), margin 14,028 vs the unchanged 40,500 target and 28,575
// vs the unchanged 55,000 budget. The 15 handler bodies moved
// verbatim into four per-tool-group build modules (same groups as
// the Round 28 analysis split), dynamically imported on first file
// pick in a tool of that group. The picker shell stays in image.js
// and renders on tool open exactly as before, so first paint is
// unchanged; opening one tool no longer downloads the other 14
// handlers. Honest cost: first pick in a group downloads that
// group's build chunk (encode 3,661 / geometry 4,346 / inspect
// 6,494 / compose 5,835 gz) before the tool body renders, with the
// existing loading state and honest failure + Retry; the group's
// analysis module loads in parallel, as it did on pick before.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {imageTools} from '../js/tools/image.js';
import {builds as encode} from '../js/tools/image-encode.js';
import {builds as geometry} from '../js/tools/image-geometry.js';
import {builds as inspect} from '../js/tools/image-inspect.js';
import {builds as compose} from '../js/tools/image-compose.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

// Static graph: `import ... from` / `export ... from` count; dynamic
// import() is lazy and deliberately not followed (round28 method).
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

test('round49 image lazy: build groups out of the studio graph, margin >=3000',()=>{
  const home=new Set(staticGraph('js/app.js'));
  const extra=staticGraph('js/tools/image.js').filter(f=>!home.has(f));
  for(const g of ['encode','geometry','inspect','compose'])
    assert.ok(!extra.includes(`js/tools/image-${g}.js`),
      `image-${g}.js must not load with the studio`);
  const total=extra.reduce((a,f)=>a+gz(f),0);
  assert.ok(total<=55_000,`image lazy extra gz ${total} > 55000 budget`);
  assert.ok(40_500-total>=3_000,
    `image lazy margin ${40_500-total} < 3000 vs unchanged 40500 target`);
  const image=read('js/tools/image.js');
  for(const g of ['encode','geometry','inspect','compose']){
    assert.ok(image.includes(
      `createLazyLoader(()=>import('./image-${g}.js'))`),
      `image-${g}.js dynamically imported via createLazyLoader`);
    // Group modules import the shared shell from image.js; image.js
    // never statically imports them back, so there is no cycle.
    assert.match(read(`js/tools/image-${g}.js`),
      /from '\.\/image\.js';/,`image-${g}.js imports shared shell`);
  }
  assert.doesNotMatch(image,
    /^\s*import[^;]*from\s+'\.\/image-(encode|geometry|inspect|compose)\.js'/m,
    'no static build-group import remains');
});

test('round49 image lazy: handlers 15/15, builds partition them, shell first',()=>{
  assert.deepEqual(Object.keys(imageTools).sort(),
    Array.from({length:15},(_,i)=>'I'+String(i+1).padStart(2,'0')));
  const groups={encode,geometry,inspect,compose};
  const expected={encode:['buildI01','buildI02','buildI15'],
    geometry:['buildI03','buildI04','buildI09','buildI12'],
    inspect:['buildI06','buildI07','buildI08','buildI10','buildI11'],
    compose:['buildI05','buildI13','buildI14']};
  const names=[];
  for(const [g,builds] of Object.entries(groups)){
    assert.deepEqual(Object.keys(builds).sort(),expected[g],g+' builds');
    for(const fn of Object.values(builds))
      assert.equal(typeof fn,'function',g+' build is a function');
    names.push(...Object.keys(builds));
  }
  assert.equal(new Set(names).size,15,'no build duplicated across groups');
  const image=read('js/tools/image.js');
  // Picker shell renders immediately (imageTool called by the wrapper
  // before any group load); the build group loads on file pick through
  // loadAnalysis (loading state, honest failure + Retry, superseded
  // pick returns null — pinned in round28), analysis in parallel.
  assert.match(image,/const lazyTool=\(loadBuilds,loadGroupAnalysis,id,multiple=false,\s*seedOnly=false\)=>\s*\n\s*\(r,tool\)=>imageTool\(r,tool,async ctx=>\{/); // Round 68 seedOnly
  assert.match(image,/loadGroupAnalysis\(\)\.catch\(\(\)=>\{/);
  assert.match(image,/const m=await loadAnalysis\(loadBuilds,ctx\.out\);/);
  assert.match(image,/if\(!m\)return;/);
  assert.match(image,/await m\.builds\['build'\+id\]\(ctx\);/);
  // Multi-file tools keep their multiple flag; the rest stay single.
  for(const id of ['I05','I14'])
    assert.match(image,new RegExp(`${id}:lazyTool\\([^)]*,true\\),`),
      id+' stays multiple');
  // Round 68: I11 multiple + seedOnly (compare needs two images).
  assert.match(image,/I11:lazyTool\([^)]*,true,true\),/,'I11 seedOnly');
  assert.equal((image.match(/:lazyTool\(/g)||[]).length,15,
    'every handler is a lazy wrapper');
  assert.equal((image.match(/,true\),/g)||[]).length,3,
    'I05/I14 ,true) + I11 ,true,true) second flag');
});
