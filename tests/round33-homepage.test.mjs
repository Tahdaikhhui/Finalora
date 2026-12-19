// Round 33 worker A: homepage JS structural split.
// js/ui.js imported only {formatBytes} from js/lib/text.js, dragging
// the whole text/rename/readability module (3,469 gz) onto the
// homepage graph. formatBytes moved verbatim to tiny
// js/lib/format.js; ui.js imports it from there and lib/text.js
// re-exports it, so every existing importer (tools, Passport,
// tests) keeps working with the identical function. Behaviour is
// unchanged; no budget was raised.
//
// Measured (node zlib gzip-9 per file, static graph of js/app.js —
// `import`/`export ... from` followed, dynamic import() not):
//   homepage JS 51,635 -> 48,615 gz (budget 54,000, margin
//   2,365 -> 5,385); homepage total 68,229 -> 65,209 gz
//   (budget 72,000). lib/text.js is now lazy-only: it
//   runtime-caches after first tool/Passport use (the tool modules
//   themselves are not precached either, so precaching text.js
//   alone never enabled an offline first tool visit), and
//   lib/format.js is precached instead as shell-critical.
//   index.html modulepreload unchanged: format.js is second-level
//   (via preloaded ui.js), like presets.js before it.
//   Lazy-extra accounting (studio minus homepage) grows by
//   text.js's 3,451 gz per route; the round28/29/30 lazy targets
//   and round23 Passport cap were re-baselined by that shift with
//   slack preserved (documented in each file); the 55,000 studio
//   budget and homepage budgets are untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {formatBytes} from '../js/lib/format.js';
import * as text from '../js/lib/text.js';
import * as ui from '../js/ui.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

// Same static-graph method as tests/round27-compaction.test.mjs.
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

test('round33: homepage graph excludes lib/text.js, margin >= 3,500 (Round-56 split; 54k budget unchanged)',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/text.js'),
    'lib/text.js must stay off the homepage graph');
  assert.ok(homeJs.includes('js/lib/format.js'),
    'lib/format.js is the shell-critical replacement');
  assert.ok(!homeJs.some(f=>f.startsWith('js/tools/')),
    'no tool module on the homepage path');
  const total=sumGz(homeJs);
  // Round 56: floor raised 1,800 -> 3,500 after the command-
  // center + secondary-pages lazy split (homepage JS 52,092 ->
  // 49,947 gz, margin 4,053; 54,000 budget unchanged). See
  // tests/round56-homepage.test.mjs.
  assert.ok(54_000-total>=3_500,
    `homepage JS gz ${total} leaves margin ${54_000-total} < 3500`);
  const homeTotal=sumGz(['index.html','css/styles.css',...homeJs]);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  // ui.js reaches formatBytes only via the tiny module (Round 39
  // also formatLimitMB for GiB limit labels, same tiny module).
  assert.match(read('js/ui.js'),
    /import \{formatBytes,formatLimitMB\} from '\.\/lib\/format\.js';/);
  assert.doesNotMatch(read('js/ui.js'),/from '\.\/lib\/text\.js'/);
  // Every modulepreload target is really on the homepage graph
  // (a text.js/tool preload would silently undo the split).
  const preloads=[...read('index.html')
    .matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(preloads.length>0,'modulepreload list present');
  for(const p of preloads)
    assert.ok(homeJs.includes(p),`preloaded but not homepage: ${p}`);
});

test('round33: formatBytes identity across format/text/ui exports',()=>{
  assert.equal(text.formatBytes,formatBytes);
  assert.equal(ui.formatBytes,formatBytes);
  // lib/text.js re-exports rather than carrying a second copy.
  assert.match(read('js/lib/text.js'),
    /import \{formatBytes\} from '\.\/format\.js';\nexport \{formatBytes\};/);
  assert.doesNotMatch(read('js/lib/text.js'),
    /export function formatBytes/);
  // The rest of lib/text.js is untouched for its lazy importers.
  for(const name of ['textStats','num','sanitizeFilename','fileStem',
    'slugifyFilename','renameFiles','formatDuration','gcd',
    'aspectRatio','csvEscape','toCsv','escapeHtml','countSyllables',
    'readabilityStats','topWords'])
    assert.equal(typeof text[name],'function',`text.js lost ${name}`);
});

test('round33: formatBytes behaviour table (verbatim move)',()=>{
  const cases=[
    [0,'0 B'],[1,'1 B'],[512,'512 B'],[1023,'1023 B'],
    [0.4,'0 B'],[1023.6,'1024 B'],
    [1024,'1.0 KB'],[1536,'1.5 KB'],[10240,'10.0 KB'],
    [102400,'100 KB'],[1048575,'1024 KB'],
    [1048576,'1.0 MB'],[1572864,'1.5 MB'],
    [1073741824,'1.0 GB'],[1099511627776,'1.0 TB'],
    [1125899906842624,'1024 TB'], // ladder caps at TB
    [-1,'-1 B'],[-512,'-512 B'],[-1536,'-1.5 KB'],
    [-1048576,'-1.0 MB'],
    [NaN,'—'],[Infinity,'—'],[-Infinity,'—'],
    [undefined,'—'],[null,'—'],['1024','—'],
  ];
  for(const [input,expected] of cases)
    assert.equal(formatBytes(input),expected,`formatBytes(${String(input)})`);
});

test('round33: SW precaches format.js, not lazy text.js',()=>{
  const sw=read('sw.js');
  const block=sw.match(/const PRECACHE=\[([\s\S]*?)\];/);
  assert.ok(block,'PRECACHE list present');
  const list=[...block[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  assert.ok(list.includes('js/lib/format.js'),
    'shell-critical format.js precached');
  assert.ok(!list.includes('js/lib/text.js'),
    'lazy-only text.js runtime-caches after first tool use');
});
