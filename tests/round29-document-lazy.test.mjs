// Round 29 worker B: Document Studio lazy structural split.
// Before (gzip-9, static graph of js/tools/document.js minus homepage
// graph, same method as tests/round28-image-lazy.test.mjs):
//   document lazy extra 52,336 gz (margin 2,664 under the 55,000 budget)
//     js/tools/document.js 19,531 + lib/i18n-document.js 8,628
//     + lib/analysis-document.js 14,593 + lib/analysis-shared.js 1,737
//     + lib/zip.js 5,333 + lib/hash.js 2,514
// After: 29,057 gz (document.js 20,429 incl. loader glue +
// i18n-document 8,628) — a 23,279 gz saving, margin 25,943. The
// verdict/report builders moved verbatim into four per-tool-group
// modules (document-analysis-pdf-ops/inspect/render/records.js),
// dynamically imported on file pick via createLazyLoader (Round 28
// pattern: loading state, honest failure copy + Retry, superseded
// guard); zip.js/hash.js are likewise deferred to the clicks/picks
// that need them. Vendored pdf-lib/pdf.js loadLib loading is
// unchanged. Budgets not raised.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as barrel from '../js/lib/analysis-document.js';
import * as pdfOps from '../js/lib/document-analysis-pdf-ops.js';
import * as inspect from '../js/lib/document-analysis-inspect.js';
import * as render from '../js/lib/document-analysis-render.js';
import * as records from '../js/lib/document-analysis-records.js';
import {documentTools} from '../js/tools/document.js';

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

test('round29 document lazy: analysis groups out of the studio graph',()=>{
  const home=new Set(staticGraph('js/app.js'));
  const extra=staticGraph('js/tools/document.js').filter(f=>!home.has(f));
  for(const lazy of ['js/lib/analysis-document.js',
      'js/lib/analysis-shared.js','js/lib/zip.js','js/lib/hash.js',
      'js/lib/document-analysis-pdf-ops.js',
      'js/lib/document-analysis-inspect.js',
      'js/lib/document-analysis-render.js',
      'js/lib/document-analysis-records.js'])
    assert.ok(!extra.includes(lazy),lazy+' must not load with the studio');
  const total=sumGz(extra);
  assert.ok(total<=55_000,`document lazy extra gz ${total} > 55000 budget`);
  assert.ok(total<=44_200, // Round 68: playground wiring +16 keys, measured 43,665
    `document lazy extra gz ${total} > 40000 Round-29 target (was 52336)`);
  const doc=read('js/tools/document.js');
  for(const mod of ['document-analysis-pdf-ops',
      'document-analysis-inspect','document-analysis-render',
      'document-analysis-records','zip','hash'])
    assert.ok(doc.includes(`import('../lib/${mod}.js')`),
      mod+' is dynamically imported');
  assert.doesNotMatch(doc,
    /^\s*import[^;]*from\s+'\.\.\/lib\/(analysis-document|document-analysis-|zip|hash)/m,
    'no static analysis/zip/hash import remains');
  // Loading + honest failure + working Retry (existing i18n keys only),
  // superseded pick / Reset guard.
  assert.match(doc,/createLazyLoader\(\(\)=>import\('\.\.\/lib\/document-analysis-pdf-ops\.js'\)\)/);
  assert.match(doc,/t\('common\.loading'\)/);
  assert.match(doc,/t\('tool\.loadFailed'\)/);
  assert.match(doc,/t\('tool\.loadFailedHint'\)/);
  assert.match(doc,/t\('common\.retry'\)/);
  assert.match(doc,/if\(!box\.isConnected\)return null;/);
  // Every one of the 12 tools lazy-loads its group (D03/D08 also load
  // zip on the download click; D09 loads behind its textarea).
  assert.equal((doc.match(/loadAnalysis\(load[A-Z]/g)||[]).length,14);
  assert.deepEqual(Object.keys(documentTools).sort(),
    Array.from({length:12},(_,i)=>'D'+String(i+1).padStart(2,'0')));
  // Vendored pdf-lib/pdf.js loading preserved exactly (SRI + worker).
  assert.match(doc,/src:'vendor\/pdf-lib-1\.17\.1\.min\.js',\s*\n\s*integrity:'sha384-weMABwrltA6jWR8DDe9Jp5blk\+tZQh7ugpCsF3JwSA53WZM9\/14PjS5LAJNHNjAI',global:'PDFLib'/);
  assert.match(doc,/src:'vendor\/pdfjs-3\.11\.174\.min\.js',\s*\n\s*integrity:'sha384-\/1qUCSGwTur9vjf\/z9lmu\/eCUYbpOTgSjmpbMQZ1\/CtX2v\/WcAIKqRv\+U1DUCG6e',global:'pdfjsLib',\s*\n\s*worker:'vendor\/pdfjs-3\.11\.174\.worker\.min\.js'/);
  assert.match(doc,/lib\.GlobalWorkerOptions\.workerSrc=VENDOR\.pdfJs\.worker/);
});

test('round29 document lazy: barrel exports unchanged, groups partition them',()=>{
  const groups=[pdfOps,inspect,render,records];
  const names=groups.flatMap(g=>Object.keys(g));
  assert.equal(names.length,24);
  assert.equal(new Set(names).size,24,'no export duplicated across groups');
  assert.deepEqual([...names].sort(),Object.keys(barrel).sort());
  for(const g of groups)
    for(const [name,fn] of Object.entries(g))
      assert.equal(barrel[name],fn,name+' is the same function via barrel');
});

test('round29 document lazy: export bytes pinned (fixed-input hashes; pins updated Round 31/36/41/43/44/45 deepening (74: D03 pass-69; 73: D06 pass-68; 72: D02 pass-67; 67: D12 pass-62; 66: D09 pass-61; 64: D07 pass-59; 59: D03 pass-58; 58: D02 pass-57; 56: D10 pass-55; 55: D01 pass-54; 53: D06 pass-52; 51: D12 pass-50; 50: D03 pass-49; 49: D10 pass-48; 48: D01 pass-47; 45: D11 pass-44))',()=>{
  const at='2026-12-19T00:00:00.000Z';
  const h=x=>createHash('sha256')
    .update([x.json,x.csv,x.markdown,x.txt].join('\n--\n')).digest('hex');
  // Builders from every lazy group; hashes of the pre-split
  // analysis-document.js output for these exact inputs.
  assert.equal(h(pdfOps.mergePlanExports(
    [{name:'a.pdf',pages:3,sizeBytes:100000},
     {name:'b.pdf',pages:2,sizeBytes:50000}],
    {title:'Combined',generatedAt:at})),
    'd0f8aaf1a7c0e0bf290a9797fe86580b030652291acd4d9a2d475e14bb9fdadd'); // Round 72 pass 67: D02 merge deepening changed bytes on purpose
  assert.equal(h(pdfOps.splitExports(
    {mode:'ranges',total:10,parts:[{from:1,to:4,label:'pages-1-4'},
     {from:5,to:10,label:'pages-5-10'}]},
    {fileName:'a.pdf',generatedAt:at})),
    '230f8c9809e79fde1c58d905821cbd00cb58f1de528be31e29bcceda64c040e9'); // Round 74 pass 69: D03 split deepening changed bytes on purpose
  assert.equal(h(inspect.pdfMetadataExports(
    {pages:12,sizeBytes:240000,title:'Report',author:'',subject:'',
     keywords:'',creator:'Tool',producer:'',distinctSizeCount:1,
     scannedPages:12},{fileName:'a.pdf',generatedAt:at})),
    'f3d6e26cab579b46e805734c07aa8fd893da6d7e84d0cd56a2b757f2c58ff272');
  assert.equal(h(inspect.documentReportExports(
    {pages:12,sizeBytes:240000,title:'Report',author:'A',
     firstPagePoints:{width:595,height:842}},
    {fileName:'a.pdf',generatedAt:at})),
    '4980182b7c8c87e784e03b9ded81110b8f98404b913fb09f13d6c38f1b10df0b');
  // Round 47 pass 46: D07 non-number/tiny/rotation guards + fuller exports changed bytes on purpose.
  assert.equal(h(render.pagePreviewExports(
    {page:2,total:12,pageWidthPt:595,pageHeightPt:842,
     requestedScale:1.4,scale:1.4,widthPx:833,heightPx:1178,dpi:101,
     rotation:0,canvasWidthPx:833,canvasHeightPx:1178},
    {fileName:'a.pdf',generatedAt:at})),
    'c33562c5ecd68e6a51f1ac216123e7b3de1882276f6ff5f10df8f1e544284f45'); // Round 64 pass 59: D07 page-preview deepening changed bytes on purpose
  assert.equal(h(render.imagePdfExports(
    {pages:[{name:'a.png',imgWidth:800,imgHeight:600,pageWidthPt:595,
       pageHeightPt:842,placedWidthPt:523,placedHeightPt:392,
       scalePct:65.4,croppedPct:0,upscaled:false}],unreadable:[],
     pageSize:'a4',orientation:'auto',fitMode:'fit',margin:36,
     background:'white'},{generatedAt:at})),
    '4aeb0d012a16218b54c6156c4792a77ba0fd9e2e39800379e13f20df6845b846');
  assert.equal(h(records.documentInventoryExports(
    [{name:'a.pdf',size:1000,type:'application/pdf',modified:at,
      sha256:'aa'.repeat(32)},
     {name:'b.pdf',size:1000,type:'application/pdf',modified:at,
      sha256:'aa'.repeat(32)}],{generatedAt:at})),
    '93c1ef225e464a2cd26f64f5405c7a254055aefb9c2d8e1842b6bbf6c97fa0b4');
  assert.equal(h(records.textExports(
    {statistics:{characters:120,charactersNoSpaces:100,words:20,
       sentences:2,paragraphs:1,lines:3,avgWordLength:5,
       readingMinutes:0.1,speakingMinutes:0.13},
     readability:{readingEase:70,gradeLevel:7,band:'fairly easy',
       wordsPerSentence:10,syllablesPerWord:1.4},
     topWords:[{word:'money',count:3}]},{generatedAt:at})),
    'fdac706e8d3d5d8485434954cea0dd4a5947fe72218882f76fc3b86978ea94c9');
  // Round 41 pass 40: D10 malformed/absurd-fact guard + fuller exports changed bytes on purpose.
  assert.equal(h(records.docChecklistExports(
    {files:[{name:'a.pdf',size:1000,type:'application/pdf'}],
     items:[{label:'Final version',done:true},
      {label:'Backup',done:false}]},{generatedAt:at})),
    '62ce07c4bb7d159b9e84e190594c01d37bafb0925e90e84f9a56b7be1709a829');
});
