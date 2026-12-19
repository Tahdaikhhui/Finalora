import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Round 11 security audit pass 2: CSP/SRI pinning, XSS sinks, prototype
// pollution, storage corruption/quota. Round 12: PDF libraries vendored
// same-origin under vendor/ — hash-pinned here, no CDN anywhere.
// Fuzz-ish parser cases live in tests/security-fuzz.test.mjs.

// Minimal DOM stub for ui.js el() (same shape as tests/ui-el.test.mjs).
class FakeEl{
  constructor(tag){this.tagName=tag.toUpperCase();this.attrs={};this.dataset={};
    this.children=[];this.className='';this.textContent='';this.listeners={};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(k,f){this.listeners[k]=f;}
  append(...c){this.children.push(...c);}
}
globalThis.document={createElement:t=>new FakeEl(t),
  createTextNode:t=>({nodeType:3,textContent:String(t)})};
// Controllable localStorage for store.js (imported below).
const lsData=new Map();let lsFail=false;
globalThis.localStorage={
  getItem:k=>lsData.has(k)?lsData.get(k):null,
  setItem:(k,v)=>{if(lsFail)throw new Error('QuotaExceededError');
    lsData.set(k,String(v));},
  removeItem:k=>lsData.delete(k),
};
const {el,isUnsafeUrl}=await import('../js/ui.js');
const {escapeHtml,csvEscape}=await import('../js/lib/text.js');
const {validatePreset,importCustomPresets}=await import('../js/lib/presets.js');
const {normalizeProject,parseProjectImport,summarizeChecks}
  =await import('../js/passport.js');
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
const {buildManifest,buildReportHtml}
  =await import('../js/lib/passport-exports.js');
const {prefs,normalizeRegister}=await import('../js/store.js');
const {translate}=await import('../js/lib/i18n.js');
const {icon}=await import('../js/icons.js');
const {statusColor,STATUS_COLORS}=await import('../js/lib/pdf-writer.js');
const {contactSheetPlan}=await import('../js/tools/image.js');
const {imagePageLayout}=await import('../js/tools/document.js');

// ---------- CSP + vendored-library pins (Round 12: pdf-lib/pdf.js are
// vendored same-origin under vendor/; hashes below were verified against
// the CDN-served files in Round 11 and re-verified after copying — see
// SECURITY.md and vendor/README.md) ----------
const indexHtml=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const csp=indexHtml.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
const directives=Object.fromEntries(csp.split(';').map(d=>d.trim()).filter(Boolean)
  .map(d=>{const [k,...v]=d.split(/\s+/);return [k,v.join(' ')];}));

test('CSP: no unsafe-inline/eval scripts, tightened connect/img/frame/base',()=>{
  assert.ok(!/unsafe-inline|unsafe-eval/.test(directives['script-src']));
  assert.equal(directives['script-src-attr'],"'none'");
  assert.equal(directives['connect-src'],"'self'",
    'no external origin may be a connect-src (exfil) destination');
  // Round 12: no external origins anywhere in the policy (vendored libs).
  assert.ok(!/https?:\/\//.test(csp),
    'CSP must contain no external origins: '+csp);
  assert.equal(directives['worker-src'],"'self' blob:",
    "blob: is only for the opt-in capability probe; workers are same-origin");
  assert.equal(directives['img-src'],"'self' blob:");
  assert.equal(directives['frame-src'],"'none'");
  assert.equal(directives['object-src'],"'none'");
  assert.equal(directives['base-uri'],"'none'");
  assert.equal(directives['font-src'],"'self'");
  // frame-ancestors/report-uri/sandbox are ignored in a meta CSP; they
  // must not be present pretending to protect (documented in SECURITY.md).
  assert.ok(!('frame-ancestors' in directives));
  assert.ok(!('report-uri' in directives));
});

test('CSP: inline pre-paint script hash matches the shipped script',()=>{
  const inline=indexHtml.match(/<script>([\s\S]*?)<\/script>/)[1];
  const hash='sha256-'+createHash('sha256').update(inline).digest('base64');
  assert.ok(directives['script-src'].includes(`'${hash}'`),
    `script-src must pin ${hash}`);
});

test('URL inventory: no CDN; GitHub + Round-64 reverse-search handoffs only',()=>{
  const urls=new Set();
  const walk=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})){
    const p=new URL(e.name,dir);
    if(e.isDirectory())walk(new URL(e.name+'/',dir));
    else if(e.name.endsWith('.js'))
      for(const m of readFileSync(p,'utf8').matchAll(/https:\/\/[^\s"'`)\\]+/g))
        urls.add(m[0]);}};
  walk(new URL('../js/',import.meta.url));
  // Round 64 allowlist, with justification: the E09 provenance
  // checker builds reverse-image-search handoff URLs (Google
  // Lens / TinEye / Yandex Images) as strings only — nothing is
  // fetched, sent or uploaded by Finalora; a link acts only on
  // the user's click, carries only a public image URL the user
  // pasted (upload-page links otherwise), and opens with
  // rel=noopener noreferrer. The example.com entry is the E09
  // public-URL field placeholder text, never requested. No CDN,
  // no other external origin may appear in shipped JS.
  assert.deepEqual([...urls].sort(),[
    'https://example.com/your-image.jpg',
    'https://github.com/Vanilagy/mediabunny',
    'https://lens.google.com/',
    'https://lens.google.com/uploadbyurl?url=${enc}',
    'https://tineye.com/',
    'https://tineye.com/search?url=${enc}',
    'https://yandex.com/images/',
    'https://yandex.com/images/search?rpt=imageview&url=${enc}',
  ]);
  // No cdnjs (or any CDN) reference may return to shipped code/shell.
  const docSrc=readFileSync(new URL('../js/tools/document.js',import.meta.url),'utf8');
  assert.ok(!/cdnjs/i.test(docSrc),'document.js must not reference cdnjs');
  assert.ok(!/cdnjs/i.test(indexHtml),'index.html must not reference cdnjs');
});

const VENDOR_PINS=[
  ['pdf-lib-1.17.1.min.js',525099,
   'weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI'],
  ['pdfjs-3.11.174.min.js',320004,
   '/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e'],
  ['pdfjs-3.11.174.worker.min.js',1087212,
   'SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2'],
];

test('vendored PDF libraries exist with recorded size + sha384',()=>{
  for(const [name,bytes,sha384] of VENDOR_PINS){
    const data=readFileSync(new URL('../vendor/'+name,import.meta.url));
    assert.equal(data.length,bytes,name+' size drifted');
    assert.equal(createHash('sha384').update(data).digest('base64'),sha384,
      name+' sha384 drifted — update vendor/README.md, SECURITY.md, '+
      'document.js SRI and this pin together (see vendor/README.md)');
  }
  // Licence texts ship with the vendored code.
  assert.match(readFileSync(new URL('../vendor/LICENSE-pdf-lib.txt',
    import.meta.url),'utf8'),/MIT License[\s\S]*Andrew Dillon/);
  assert.match(readFileSync(new URL('../vendor/LICENSE-pdfjs.txt',
    import.meta.url),'utf8'),/Apache License[\s\S]*Version 2\.0/);
});

test('document.js lazy-loads vendored same-origin paths, SRI-pinned',()=>{
  const src=readFileSync(new URL('../js/tools/document.js',import.meta.url),'utf8');
  // Relative same-origin paths (work under the /Finalora/ base path),
  // worker included; SRI hashes match the vendored bytes pinned above.
  assert.ok(src.includes("src:'vendor/pdf-lib-1.17.1.min.js'"));
  assert.ok(src.includes("src:'vendor/pdfjs-3.11.174.min.js'"));
  assert.ok(src.includes("worker:'vendor/pdfjs-3.11.174.worker.min.js'"));
  assert.ok(src.includes(
    "integrity:'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI'"));
  assert.ok(src.includes(
    "integrity:'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e'"));
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(
    src.replace(/\/\/[^\n]*/g,'')));
});

// ---------- XSS sinks ----------
test('el(): dangerous URL schemes are neutralised, safe ones kept',()=>{
  for(const bad of ['javascript:alert(1)','JaVaScRiPt:alert(1)',
      'java\tscript:alert(1)','\x01javascript:alert(1)','  javascript:x',
      'vbscript:msgbox','data:text/html,<script>alert(1)</script>',
      'data:image/svg+xml,<svg onload=alert(1)>','data:application/pdf;base64,x'])
    assert.equal(el('a',{href:bad},'x').attrs.href,'#',bad);
  for(const good of ['#/tools','https://github.com/Vanilagy/mediabunny',
      'blob:https://example.test/123','data:image/png;base64,iVBOR'])
    assert.equal(el('a',{href:good},'x').attrs.href,good,good);
  assert.equal(isUnsafeUrl('data:image/svg+xml,x'),true);
  assert.equal(isUnsafeUrl('#/passport'),false);
});

test('el(): string event handlers and srcdoc cannot inject',()=>{
  const n=el('div',{onclick:'alert(1)',onerror:'alert(2)',srcdoc:'<script>x</script>'});
  assert.deepEqual(Object.keys(n.listeners),[]);
  assert.equal(n.attrs.srcdoc,'');
  const ok=el('button',{onclick:()=>{}},'x');
  assert.equal(typeof ok.listeners.click,'function');
});

test('el(): children are text nodes, never parsed HTML',()=>{
  const n=el('div',{},'<img src=x onerror=alert(1)>');
  assert.equal(n.children[0].nodeType,3);
  assert.equal(n.children[0].textContent,'<img src=x onerror=alert(1)>');
});

test('escapeHtml + CSV formula-injection guard',()=>{
  assert.equal(escapeHtml(`<a href="x">'&'</a>`),
    '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  for(const f of ['=cmd','+cmd','-cmd','@cmd','|cmd','\t=cmd',' =cmd','\uFEFF=cmd'])
    assert.ok(csvEscape(f).startsWith("'"),JSON.stringify(f));
  assert.equal(csvEscape('-123'),'-123'); // plain number stays data
});

test('Passport HTML report escapes hostile project/asset/source data',()=>{
  const {project}=normalizeProject({
    id:'p1',name:'<script>alert(1)</script>',presetId:'youtube',
    assets:[{name:'"><svg onload=alert(2)>',size:1,kind:'video',
      facts:{note:'<b>x</b>'}}],
    sources:[{asset:'<i>a</i>',origin:'javascript:alert(3)',
      licence:'<u>l</u>',attribution:'&'}],
    checklist:[{label:'<script>alert(4)</script>',done:false}],
  });
  const html=buildReportHtml(project);
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('<svg onload'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});

// ---------- Prototype pollution / inherited-key lookups ----------
test('preset validation rejects __proto__/constructor/toString check ids',()=>{
  for(const id of ['__proto__','constructor','toString','hasOwnProperty']){
    const r=validatePreset({name:'Evil Preset',checks:[id]});
    assert.equal(r.ok,false,id);
    assert.match(r.errors.join(' '),/Unknown check id/);
  }
  assert.equal(validatePreset({name:'Good Preset',checks:['hash']}).ok,true);
  assert.equal({}.polluted,undefined);
});

test('preset import of hostile JSON cannot pollute or smuggle checks',()=>{
  const store=new Map();
  const storage={getItem:k=>store.get(k)??null,
    setItem:(k,v)=>store.set(k,String(v))};
  const hostile=JSON.stringify({presets:[
    {name:'Evil One',checks:['__proto__']},
    {name:'Good One',checks:['hash'],'__proto__':{polluted:true}},
  ]});
  const {added,skipped}=importCustomPresets(hostile,storage);
  assert.equal(added.length,1);
  assert.equal(skipped.length,1);
  assert.equal({}.polluted,undefined);
  assert.equal(Object.getPrototypeOf(added[0]),Object.prototype);
});

test('project import: __proto__/constructor check ids are dropped',()=>{
  const hostile=JSON.parse('{"id":"p1","name":"x","presetId":"youtube",'
    +'"checks":{"__proto__":{"state":"Passed","detail":"x"},'
    +'"constructor":{"state":"Passed","detail":"y"},'
    +'"hash":{"state":"Passed","detail":"z"}}}');
  const {project}=normalizeProject(hostile);
  assert.deepEqual(Object.keys(project.checks),['hash']);
  assert.equal(Object.getPrototypeOf(project.checks),Object.prototype);
  assert.equal({}.state,undefined);
  // Full import path (checks reset on import) also stays clean.
  const {projects}=parseProjectImport({projects:[hostile]});
  assert.deepEqual(Object.keys(projects[0].checks),[]);
  assert.equal({}.polluted,undefined);
});

test('summarizeChecks/buildManifest survive hostile shapes',()=>{
  assert.doesNotThrow(()=>summarizeChecks({x:null,y:'str',
    z:{state:'__proto__'},w:{state:'Passed'}}));
  assert.equal(summarizeChecks({w:{state:'Passed'}}).counts.Passed,1);
  const m=buildManifest({id:'p',name:'n',presetId:'youtube',
    assets:[{name:'a',kind:'__proto__',size:1},{name:'b',kind:'constructor',size:2}],
    checks:{},sources:[],checklist:[],history:[],exports:{}});
  assert.equal(m.summary.byKind['__proto__'],1);
  assert.equal({}.polluted,undefined);
});

test('inherited-key lookups never resolve via Object.prototype',()=>{
  assert.equal(translate('en','constructor'),'constructor');
  assert.equal(translate('en','__proto__'),'__proto__');
  assert.equal(icon('__proto__'),'');
  assert.equal(icon('constructor'),'');
  assert.equal(statusColor('__proto__'),STATUS_COLORS.neutral);
  assert.equal(statusColor('constructor'),STATUS_COLORS.neutral);
  assert.throws(()=>contactSheetPlan({count:4,ratio:'__proto__'}),/Cell ratio/);
  assert.throws(()=>imagePageLayout({imgWidth:100,imgHeight:100,
    pageSize:'__proto__'}),/Page size/);
});

test('favorites register: __proto__ id is data, future version untouched',()=>{
  const hostile=JSON.parse('{"v":2,"add":{"__proto__":1000,"ok":1002},"del":{}}');
  const s=normalizeRegister(hostile);
  assert.equal(s.add['__proto__'],1000);
  assert.equal(Object.getPrototypeOf(s.add),null);
  assert.equal({}.polluted,undefined);
  // A newer format version is not interpreted as v2.
  const future=normalizeRegister({v:99,add:{x:1000},del:{}});
  assert.deepEqual(Object.keys(future.add),[]);
});

// ---------- Storage corruption / quota ----------
test('prefs: corrupted JSON falls back, quota failure is reported',()=>{
  lsData.set('finalora:settings','{not json');
  assert.deepEqual(prefs.settings,{reduceMotion:false});
  lsData.set('finalora:settings','{"reduceMotion":true,"__proto__":{"x":1}}');
  assert.deepEqual(prefs.settings,{reduceMotion:true});
  assert.equal({}.x,undefined);
  lsData.set('finalora:theme','"javascript:alert(1)"');
  assert.equal(prefs.theme,'auto');
  lsFail=true;
  assert.doesNotThrow(()=>{prefs.theme='dark';});
  assert.equal(prefs.storageOk,false,'quota failure must be visible');
  lsFail=false;
  prefs.theme='light';
  assert.equal(prefs.storageOk,true);
  assert.equal(prefs.theme,'light');
});

test('favorites: corrupted/future stored data is not overwritten on read',()=>{
  lsData.set('finalora:favorites','{corrupt');
  assert.deepEqual(prefs.favorites,[]);
  assert.equal(lsData.get('finalora:favorites'),'{corrupt',
    'read must not destroy data it could not parse');
  const future=JSON.stringify({v:99,add:{x:1000},del:{}});
  lsData.set('finalora:favorites',future);
  assert.deepEqual(prefs.favorites,[]);
  assert.equal(lsData.get('finalora:favorites'),future,
    'future-format register must be left untouched');
});
