import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
// Round 47 security audit pass 3 — regression tests for the defects fixed
// in this pass, plus static sink/network inventories so new surfaces
// cannot appear unreviewed. Prior passes: tests/security.test.mjs
// (CSP/SRI/vendor/XSS/prototype) and tests/security-fuzz.test.mjs.

// Minimal DOM stub for ui.js el()/downloadBlob() and passport.js imports.
class FakeEl{
  constructor(tag){this.tagName=tag.toUpperCase();this.attrs={};this.dataset={};
    this.children=[];this.className='';this.textContent='';this.listeners={};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  addEventListener(k,f){this.listeners[k]=f;}
  append(...c){this.children.push(...c);}
  remove(){this.removed=true;}
  click(){this.clicked=true;}
}
const body=new FakeEl('body');
globalThis.document={createElement:t=>new FakeEl(t),body,
  createTextNode:t=>({nodeType:3,textContent:String(t)})};
const lsData=new Map();
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>lsData.set(k,String(v)),
  removeItem:k=>lsData.delete(k),
};
const {el,isUnsafeUrl,downloadBlob}=await import('../js/ui.js');
const {parseSubtitles,serializeSubtitles,analyzeCues,cuesToText}
  =await import('../js/lib/captions.js');
const {sanitizeFilename,slugifyFilename,csvEscape}
  =await import('../js/lib/text.js');
const {sanitizeZipPath,planZipEntries}=await import('../js/lib/zip.js');
const {normalizeProject}=await import('../js/passport.js');
const {buildReportHtml,csvCell}=await import('../js/lib/passport-exports.js');
const {mdSafe,reportExports}=await import('../js/lib/analysis-shared.js');

// ---------- Captions: quadratic tag stripper (hostile-file DoS) ----------
test('captions: tag stripping is linear on many-< no-> hostile text',()=>{
  const hostile='<a'.repeat(100000); // 200 KB, no '>' anywhere
  const started=Date.now();
  const txt=cuesToText([{index:1,start:0,end:1000,text:hostile}]);
  const a=analyzeCues([{index:1,start:0,end:1000,text:hostile}]);
  assert.ok(Date.now()-started<2000,
    'stripTags must not rescan to end-of-string per < (was >10 s)');
  assert.equal(txt.trim(),hostile); // no tag ever closed: literal text
  assert.equal(a.rows[0].chars,200000);
  // Semantics unchanged for real tags and edge cases.
  assert.equal(cuesToText([{index:1,start:0,end:1,
    text:'<b>Hi</b> <> <i>x</i> a < b'}]).trim(),'Hi <> x a < b');
});

test('captions: VTT cue ids NOTE/STYLE/REGION/WEBVTT cannot swallow cues',()=>{
  for(const id of ['NOTE evil','STYLE','REGION x','WEBVTT','NOTE']){
    const out=serializeSubtitles([
      {index:1,id,start:0,end:1000,text:'one'},
      {index:2,id:'fine',start:2000,end:3000,text:'two'},
    ],'vtt');
    const back=parseSubtitles(out,'vtt');
    assert.equal(back.cues.length,2,`id ${id} must not eat a cue: ${out}`);
    assert.equal(back.cues[0].text,'one');
  }
});

test('captions: entities decode hex, refuse controls/surrogates',()=>{
  const out=cuesToText([{index:1,start:0,end:1,
    text:'&#x41; &#X42; &#27; &#xD800; &#0; &#x110000;'}]);
  assert.ok(out.includes('A B'),out);
  assert.ok(!out.includes('\u001b'),'ESC must not reach txt exports');
  assert.ok(!/[\uD800-\uDFFF]/.test(out),'no lone surrogates');
});

// ---------- Filenames / CSV ----------
test('filenames: bidi override extension spoofing is stripped',()=>{
  assert.equal(sanitizeFilename('invoice\u202Efdp.exe'),'invoicefdp.exe');
  assert.equal(sanitizeFilename('a\u2066b\u2069c.txt'),'abc.txt');
  assert.equal(sanitizeZipPath('dir/invoice\u202Efdp.exe'),
    'dir/invoicefdp.exe');
  assert.equal(slugifyFilename('CON.txt'),'con-file.txt');
  assert.equal(slugifyFilename('aux'),'aux-file');
  assert.equal(slugifyFilename('con.txt',{maxLength:3}),'con-file.txt');
});

test('csv: BOM/zero-width-prefixed formulas are neutralised',()=>{
  assert.equal(csvEscape('\uFEFF=cmd'),'\'\uFEFF=cmd');
  assert.equal(csvEscape('\u200B+cmd'),'\'\u200B+cmd');
  assert.equal(csvEscape('-123'),'-123'); // plain numbers stay numeric
  assert.equal(csvCell('\uFEFF=cmd'),csvEscape('\uFEFF=cmd'),
    'passport csvCell is the same guard, not a drifting copy');
});

test('zip: NFC/NFD name spellings de-duplicate (extraction collision)',()=>{
  const plan=planZipEntries([
    {name:'caf\u00e9.txt',size:1},   // composed
    {name:'cafe\u0301.txt',size:1},  // decomposed: same APFS name
  ]);
  assert.notEqual(plan.entries[0].name.normalize('NFC').toLowerCase(),
    plan.entries[1].name.normalize('NFC').toLowerCase());
  assert.match(plan.entries[1].name,/-2\.txt$/);
});

// ---------- ui.js el(): case-variant attr bypass + download names ----------
test('el: HREF/OnClick/SRCDOC/poster hit the same guards as lowercase',()=>{
  assert.equal(el('a',{HREF:'javascript:alert(1)'}).attrs.href,'#');
  assert.equal(el('a',{href:'JaVaScRiPt:alert(1)'}).attrs.href,'#');
  assert.equal(el('video',{poster:'javascript:alert(1)'}).attrs.poster,'#');
  assert.equal(el('blockquote',{cite:'data:text/html,<script>1</script>'})
    .attrs.cite,'#');
  const strHandler=el('button',{OnClick:'alert(1)'});
  assert.equal(strHandler.attrs.onclick,undefined,
    'string handler must never become an inline-handler attribute');
  assert.equal(strHandler.listeners.click,undefined);
  const fn=()=>{};
  assert.equal(el('button',{OnClick:fn}).listeners.click,fn);
  assert.equal(el('iframe',{SRCDOC:'<script>1</script>'}).attrs.srcdoc,'');
  assert.ok(isUnsafeUrl('java\tscript:alert(1)'));
});

test('downloadBlob: filename cannot spoof extension or hide',()=>{
  const realCreate=URL.createObjectURL,realRevoke=URL.revokeObjectURL;
  URL.createObjectURL=()=>'blob:fake';URL.revokeObjectURL=()=>{};
  const realSetTimeout=globalThis.setTimeout;
  globalThis.setTimeout=()=>0; // 60 s revoke timer must not hold Node open
  try{
    const grab=name=>{
      body.children.length=0;
      downloadBlob(new Blob(['x']),name);
      return body.children[0].attrs.download;
    };
    assert.equal(grab('invoice\u202Efdp.exe'),'invoicefdp.exe');
    assert.equal(grab('.hidden.txt'),'hidden.txt');
    assert.equal(grab('report.txt...   '),'report.txt');
    assert.equal(grab('CON.txt'),'CON-.txt');
    assert.equal(grab('a/b\\c.txt'),'a_b_c.txt');
  }finally{URL.createObjectURL=realCreate;URL.revokeObjectURL=realRevoke;
    globalThis.setTimeout=realSetTimeout;}
});

// ---------- Passport import: label-field control/bidi cleaning ----------
test('passport import: labels cleaned, asset filename kept as provenance',()=>{
  const {project}=normalizeProject({id:'p-r47',presetId:'youtube',
    name:'Launch\nProject ID: forged\u202E',
    assets:[{name:'master\u202Efdp.mp4',size:1,kind:'video'}],
    sources:[{asset:'a',origin:'x\nInjected: y',licence:'own',
      attribution:'me\u001b[31m'}],
    checklist:[{label:'Do\nit',done:false}],
    history:[{at:'2026-12-18T00:00:00.000Z',event:'Created\nforged'}],
  });
  assert.equal(project.name,'Launch Project ID: forged');
  assert.ok(!project.sources[0].origin.includes('\n'));
  assert.ok(!project.sources[0].attribution.includes('\u001b'));
  assert.equal(project.checklist[0].label,'Do it');
  assert.equal(project.history[0].event,'Created forged');
  // Original filename is provenance (paired with display labels in UI);
  // it is deliberately not rewritten by normalisation.
  assert.equal(project.assets[0].name,'master\u202Efdp.mp4');
});

// ---------- Markdown / HTML exports ----------
test('markdown exports: raw HTML, image-beacon and code injection escaped',()=>{
  assert.equal(mdSafe('<img src=x onerror=alert(1)>'),
    '\\<img src=x onerror=alert(1)\\>');
  assert.equal(mdSafe('![x](https://tracker.example/p.png)'),
    '!\\[x\\](https://tracker.example/p.png)');
  assert.equal(mdSafe('a|b`c\nd'),'a\\|b\\`c d');
  const r=reportExports({title:'T',tool:'T',fileName:'<b>.mp4',
    analysis:{verdict:'Ready',reasons:['File <script> is [linked](x)']},
    csv:'',lines:[],limitations:'None.'});
  assert.ok(!r.markdown.includes('<script>'),r.markdown);
  assert.ok(!r.markdown.includes('[linked]'),r.markdown);
  assert.ok(r.txt.includes('File <script> is [linked](x)'),
    'txt export keeps the measured reason verbatim');
});

test('passport HTML report carries a no-script CSP meta',()=>{
  const {project}=normalizeProject({id:'p-r47b',name:'X <script>1</script>',
    presetId:'youtube',assets:[],sources:[],checklist:[],history:[]});
  const html=buildReportHtml(project);
  assert.match(html,/Content-Security-Policy" content="default-src 'none';/);
  assert.ok(!html.includes('<script>1</script>'));
});

// ---------- Static inventories: sinks and network ----------
const jsFiles=[];
const walk=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})){
  const p=new URL(e.name,dir);
  if(e.isDirectory())walk(new URL(e.name+'/',dir));
  else if(e.name.endsWith('.js'))jsFiles.push(p);}};
walk(new URL('../js/',import.meta.url));
const read=u=>readFileSync(u,'utf8');
// Repo-relative path, independent of the checkout directory name:
// CI checks out to .../Finalora/Finalora/, local dev to .../finalora/ —
// splitting on a hard-coded folder name yields undefined in CI.
const rootPath=decodeURIComponent(new URL('../',import.meta.url).pathname);
const rel=u=>decodeURIComponent(u.pathname).slice(rootPath.length);

test('inventory: no eval/Function/document.write/insertAdjacentHTML',()=>{
  for(const f of jsFiles){
    const src=read(f);
    assert.ok(!/\beval\s*\(|new Function|document\.write|insertAdjacentHTML|outerHTML\s*=/.test(src),
      rel(f)+' gained a code/HTML sink');
  }
});

test('inventory: innerHTML only for static authored SVG in shell files',()=>{
  const sites=jsFiles.filter(f=>/\.innerHTML\s*=/.test(read(f)))
    .map(rel).sort();
  assert.deepEqual(sites,['js/app.js','js/pages.js']);
});

test('inventory: no network APIs in js/ (fetch lives only in sw.js)',()=>{
  for(const f of jsFiles){
    const src=read(f);
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(src),
      rel(f)+' gained a network call — privacy claim needs re-review');
  }
  const sw=read(new URL('../sw.js',import.meta.url));
  assert.match(sw,/url\.origin!==self\.location\.origin/,
    'service worker stays same-origin only');
});

test('inventory: 404 page ships no script',()=>{
  const html=read(new URL('../404.html',import.meta.url));
  assert.ok(!/<script/i.test(html));
});

// Integration fixes (parent, Round 47): flagged items from worker A.
test('stripTagsLinear: linear on hostile text, regex-equivalent matches',async()=>{
  const {stripTagsLinear}=await import('../js/lib/text.js');
  const hostile='<a'.repeat(100000);
  const t0=Date.now();
  assert.equal(stripTagsLinear(hostile),hostile);
  assert.ok(Date.now()-t0<1000,'hostile strip must be linear');
  assert.equal(stripTagsLinear('a<b>c</b>d<>e'),'acd<>e');
  assert.equal(stripTagsLinear('a<b>c',' '),'a c');
  // No quadratic tag regex remains in shipped code (comments aside).
  for(const f of jsFiles){
    const src=read(f).split('\n').filter(l=>!l.trim().startsWith('//')).join('\n');
    assert.ok(!src.includes('<[^>]+>'),rel(f)+' still has quadratic tag regex');
  }
});

test('sw: only shell navigations refresh cached index.html',()=>{
  const sw=read(new URL('../sw.js',import.meta.url));
  assert.match(sw,/isShell/);
  assert.match(sw,/fresh\.ok&&isShell/);
});

test('delivery report CSP + E10 manifest caps present',()=>{
  const src=read(new URL('../js/tools/delivery.js',import.meta.url));
  assert.match(src,/Content-Security-Policy" content="default-src 'none'/);
  assert.match(src,/list\.slice\(0,100000\)/);
  assert.match(src,/x\.name\.length>1024/);
});
