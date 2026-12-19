// Round 26 worker A: per-locale lazy catalogue architecture.
//
// English is still the only complete locale and no translation ships:
// bn remains unregistered and unselectable in shipped code. What this
// round adds is the loading shape a future complete locale needs so
// its shell/studio catalogues never enter the homepage graph
// (docs/I18N-BN-READINESS.md section 7): registerMessages accepts a
// complete 'shell' catalogue against the inline English reference,
// and lazy js/lib/i18n-locale-loader.js dynamically imports
// per-locale modules only when that locale is selected/persisted.
// Behaviour is proven with a TEST-ONLY fixture (source-transformed
// copies, as in Round 25): registry data gains a bn entry labelled
// TEST ONLY, but NO bn shell is inlined -- it arrives through the
// loader, exactly as a real future locale would.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as shipped from '../js/lib/i18n.js';
import * as shippedLoader from '../js/lib/i18n-locale-loader.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)].map(m=>m[1]);

// TEST-ONLY fixture shell: English keys/placeholders/plural shape,
// label text only -- not a translation of anything.
const fixtureValue=(key,value)=>{
  if(typeof value==='string')
    return `TEST ONLY [${key}] ${placeholders(value)
      .map(p=>`{${p}}`).join(' ')}`.trim();
  return Object.fromEntries(Object.entries(value).map(([cat,text])=>
    [cat,`TEST ONLY ${cat} [${key}] ${placeholders(text)
      .map(p=>`{${p}}`).join(' ')}`.trim()]));
};
const fixtureShell=Object.fromEntries(Object.entries(shipped.MESSAGES.en)
  .map(([k,v])=>[k,fixtureValue(k,v)]));

// Fresh transformed i18n+loader pair per scenario (registration state
// is module state). Registry data only in i18n.js; the loader copy
// differs only in its import specifier, pointing at that same
// transformed i18n instance (identical data URL = same module).
let instance=0;
async function makeFixture(){
  instance++;
  const src=read('js/lib/i18n.js');
  const ANCHOR="  en:Object.freeze({code:'en',label:'English',dir:'ltr',complete:true}),";
  assert.equal(src.split(ANCHOR).length,2,'registry anchor occurs once');
  const transformed=src.replace(ANCHOR,ANCHOR+
    "\n  bn:Object.freeze({code:'bn',label:'TEST ONLY fixture — not Bengali',dir:'ltr',complete:true}),")
    +`\n// TEST ONLY fixture instance ${instance}\n`;
  const i18nUrl='data:text/javascript;base64,'+
    Buffer.from(transformed).toString('base64');
  const loaderSrc=read('js/lib/i18n-locale-loader.js');
  assert.equal(loaderSrc.split("'./i18n.js'").length,2,
    'loader import anchor occurs once');
  const loaderUrl='data:text/javascript;base64,'+Buffer.from(
    loaderSrc.replace("'./i18n.js'",`'${i18nUrl}'`)+
    `\n// TEST ONLY fixture instance ${instance}\n`).toString('base64');
  const fx=await import(i18nUrl);
  const loader=await import(loaderUrl);
  // The fixture shell is NOT inline: English alone is in MESSAGES.
  assert.deepEqual(Object.keys(fx.MESSAGES),['en']);
  assert.deepEqual(fx.availableLocales().map(l=>l.code),['en','bn']);
  return {fx,loader};
}

test('round26 shipped: bn unselectable, loader empty, English exact',async()=>{
  assert.deepEqual(Object.keys(shipped.LOCALES),['en']);
  assert.deepEqual(shipped.availableLocales().map(l=>l.code),['en']);
  assert.equal(shipped.isSupportedLocale('bn'),false);
  assert.equal(shipped.setLocale('bn'),'en');
  assert.equal(shipped.getLocale(),'en');
  // No loader entry exists for any non-English locale, and asking
  // the shipped loader for one is refused, not faked as success.
  assert.deepEqual(shippedLoader.LOCALE_CATALOGUE_LOADERS,{en:{}});
  assert.ok(Object.isFrozen(shippedLoader.LOCALE_CATALOGUE_LOADERS));
  assert.equal(await shippedLoader.ensureLocaleCatalogues('bn'),false);
  assert.equal(await shippedLoader.ensureLocaleCatalogues('bn-BD'),false);
  assert.equal(await shippedLoader.ensureLocaleCatalogues('fr'),false);
  assert.equal(await shippedLoader.ensureLocaleCatalogues('en'),true);
  assert.equal(await shippedLoader.ensureLocaleCatalogues(),false);
  // The shell gate itself refuses an unregistered locale whole.
  assert.equal(shipped.registerMessages('shell','bn',fixtureShell),false);
  assert.equal(shipped.translate('bn','nav.workspace'),'Workspace');
  // Inline English shell: identical re-register is a no-op, a
  // conflicting one is refused and changes nothing.
  assert.equal(shipped.registerMessages('shell','en',
    shipped.MESSAGES.en),true);
  assert.equal(shipped.registerMessages('shell','en',
    {...shipped.MESSAGES.en,'nav.workspace':'Hijacked'}),false);
  // No lazy namespace may claim a shell key.
  assert.equal(shipped.registerMessages('nav','en',
    {'nav.workspace':'Hijacked'}),false);
  // English strings/behaviour unchanged (exact spot-checks).
  assert.equal(Object.keys(shipped.MESSAGES.en).length,549); // Round 55: +6 shell keys (dismiss/loadingSlow/net.*/loadFailed x2)
  assert.equal(shipped.t('meta.title'),
    'Finalora — Create. Refine. Deliver.');
  assert.equal(shipped.t('nav.workspace'),'Workspace');
  assert.equal(shipped.t('home.heading'),
    'Every great creation deserves a perfect finish.');
  assert.equal(shipped.t('command.resultsCount',{count:1}),'1 result');
  assert.equal(shipped.t('command.resultsCount',{count:2}),'2 results');
  assert.equal(shipped.t('theme.label',{theme:'Dark'}),'Theme: Dark');
  // No per-locale catalogue file ships; no fixture text in shipped JS.
  for(const f of ['js/lib/i18n-shell-bn.js','js/lib/i18n-bn.js',
      'js/lib/i18n-caption-bn.js'])
    assert.equal(existsSync(resolve(root,f)),false,f);
  const walk=dir=>readdirSync(resolve(root,dir),{withFileTypes:true})
    .flatMap(e=>e.isDirectory()?walk(`${dir}/${e.name}`)
      :e.name.endsWith('.js')?[`${dir}/${e.name}`]:[]);
  for(const f of walk('js')){
    assert.ok(!read(f).includes('TEST ONLY'),`${f} carries fixture text`);
    assert.ok(!/i18n-[a-z]+-[a-z]{2}\.js/.test(f),
      `${f} is a per-locale catalogue in shipped code`);
  }
});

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
const gz=f=>gzipSync(readFileSync(resolve(root,f)),{level:9}).length;

test('round26 graph: loader/catalogues lazy, budgets, SW runtime-only',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(homeJs.includes('js/lib/i18n.js'),'English shell inline');
  assert.ok(!homeJs.includes('js/lib/i18n-locale-loader.js'),
    'locale loader must not be on the homepage graph');
  for(const f of homeJs)
    assert.ok(!/i18n-(caption|audio|delivery|video|image|document|passport|longform|shell|locale-loader)/.test(f),
      `${f} is a lazy catalogue/loader on the homepage graph`);
  // The loader is reached only by dynamic import, only from app.js.
  const walk=dir=>readdirSync(resolve(root,dir),{withFileTypes:true})
    .flatMap(e=>e.isDirectory()?walk(`${dir}/${e.name}`)
      :e.name.endsWith('.js')?[`${dir}/${e.name}`]:[]);
  const staticImporters=[],dynamicImporters=[];
  for(const f of walk('js')){
    const src=read(f);
    if(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'[^']*i18n-locale-loader\.js'/m
      .test(src))staticImporters.push(f);
    if(/import\('[^']*i18n-locale-loader\.js'\)/.test(src))
      dynamicImporters.push(f);
  }
  assert.deepEqual(staticImporters,[]);
  assert.deepEqual(dynamicImporters,['js/app.js']);
  // Homepage budgets, measured as in Rounds 7/17-24 (gzip-9 per file).
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
  // Service worker: loader/per-locale modules are runtime-cached by
  // the generic .js rule after first use, never precached.
  const sw=read('sw.js');
  const precache=sw.slice(sw.indexOf('const PRECACHE=['),
    sw.indexOf('];',sw.indexOf('const PRECACHE=[')));
  assert.ok(!precache.includes('i18n-locale-loader'),
    'loader stays out of the SW precache');
  assert.ok(!/i18n-[a-z]+-[a-z]{2}/.test(precache),
    'per-locale catalogues stay out of the SW precache');
  assert.match(sw,/isCacheableStatic[\s\S]*?\\\.\(\?:js\|/,
    'runtime cache rule covers .js modules');
});

test('round26 app wiring: gated render, English synchronous',()=>{
  // Round 37: route/refresh calls go through routeSafe/refreshLocaleSafe
  // so floating rejections announce instead of vanishing; gate unchanged.
  const app=read('js/app.js');
  const gate=app.slice(app.indexOf('async function refreshLocale()'),
    app.indexOf("window.addEventListener('finalora:locale-change'"));
  assert.ok(gate.length>0,'refreshLocale gate exists');
  // Non-English only: dynamic loader import + ensure, before render.
  assert.ok(gate.includes("if(code!=='en')"),'English path skips load');
  assert.ok(gate.indexOf("import('./lib/i18n-locale-loader.js')")
    <gate.indexOf('applyLocale()'),'shell loads before first render');
  assert.ok(gate.includes('ensureLocaleCatalogues(code)'));
  assert.ok(gate.includes('useEnglishFallback()'),
    'load failure falls back to English for the session');
  assert.ok(gate.includes('gen!==localeGen'),
    'superseded async load never re-renders');
  assert.ok(gate.indexOf('applyLocale()')<gate.indexOf('buildDock()')
    &&gate.indexOf('buildDock()')<gate.indexOf('routeSafe()'),
    'render order preserved');
  // Boot, Settings change and cross-tab change share the gate; the
  // cross-tab path must not bind the shell before catalogues load.
  assert.ok(app.includes("addEventListener('finalora:locale-change',refreshLocaleSafe)"));
  assert.ok(app.includes('syncLocaleFromStorage(false);refreshLocaleSafe();'));
  assert.ok(app.includes('refreshLocaleSafe(); // boot'));
  assert.ok(app.includes('if(localeReady)routeSafe()'),
    'hash changes wait during a locale load');
  // No other initial render path bypasses the gate.
  assert.ok(!/^applyLocale\(\);/m.test(app));
  assert.ok(!/^buildDock\(\);/m.test(app));
  assert.ok(!/^route\(\);/m.test(app));
});

const NS_EN={'r26fixture.items':{one:'{count} TEST item',
    other:'{count} TEST items'},
  'r26fixture.greeting':'TEST Hello {name}'};
const NS_BN={'r26fixture.items':{one:'TEST ONLY one {count}',
    other:'TEST ONLY other {count}'},
  'r26fixture.greeting':'TEST ONLY {name}'};

test('round26 fixture: lazy shell+namespace, order, idempotent',async()=>{
  const {fx,loader}=await makeFixture();
  // Before loading, bn requests fall back to English (never blank).
  assert.equal(fx.translate('bn','nav.workspace'),'Workspace');
  const order=[],counts={shell:0,r26fixture:0};
  const ensure=loader.createLocaleCatalogueLoader({bn:{
    shell:async()=>{counts.shell++;order.push('shell');
      return {messages:fixtureShell};},
    r26fixture:async()=>{counts.r26fixture++;order.push('r26fixture');
      return {englishMessages:NS_EN,messages:NS_BN};},
  }});
  // Regional variant resolves; shell first even if listed last;
  // English namespace registers before bn (gate order) via loader.
  assert.equal(await ensure('bn-BD',['r26fixture','shell']),true);
  assert.deepEqual(order,['shell','r26fixture']);
  assert.match(fx.translate('bn','nav.workspace'),
    /^TEST ONLY \[nav\.workspace\]$/);
  assert.match(fx.translate('bn','command.resultsCount',{count:0}),
    /^TEST ONLY one .*০$/,'bn plural one covers 0, Bengali digit');
  assert.equal(fx.translate('bn','r26fixture.greeting',{name:'Hope'}),
    'TEST ONLY Hope');
  assert.equal(fx.translate('en','r26fixture.greeting',{name:'Hope'}),
    'TEST Hello Hope');
  assert.equal(fx.translate('bn','r26fixture.items',{count:2}),
    'TEST ONLY other ২');
  // Idempotent: repeat + concurrent ensures call no thunk again.
  assert.deepEqual(await Promise.all(
    [ensure('bn',['r26fixture']),ensure('bn'),ensure('bn')]),
    [true,true,true]);
  assert.deepEqual(counts,{shell:1,r26fixture:1});
  // Unknown namespace/code refused; English is a documented no-op.
  assert.equal(await ensure('bn',['nope']),false);
  assert.equal(await ensure('fr'),false);
  assert.equal(await ensure('en',['r26fixture']),true);
  // Selected locale renders through t() from the lazy shell.
  const store={};
  globalThis.localStorage={getItem:k=>store[k]??null,
    setItem:(k,v)=>{store[k]=v;}};
  try{
    assert.equal(fx.setLocale('bn'),'bn');
    assert.match(fx.t('nav.workspace'),/^TEST ONLY/);
    assert.equal(fx.setLocale('en'),'en');
    assert.equal(fx.t('nav.workspace'),'Workspace');
  }finally{delete globalThis.localStorage;}
});

test('round26 fixture: incomplete/mismatched shell refused whole',async()=>{
  const {fx,loader}=await makeFixture();
  const missing={...fixtureShell};
  delete missing['nav.workspace'];
  let toReturn=missing,calls=0;
  const ensure=loader.createLocaleCatalogueLoader({bn:{
    shell:async()=>{calls++;return {messages:toReturn};},
  }});
  // Missing key: refused whole -- even keys that WERE present stay
  // English, so no partially applied shell can render.
  assert.equal(await ensure('bn'),false);
  assert.equal(fx.translate('bn','home.heading'),
    'Every great creation deserves a perfect finish.');
  assert.equal(fx.translate('bn','nav.workspace'),'Workspace');
  // Placeholder dropped: refused whole (failure is not cached, so
  // this retry really re-runs the thunk).
  toReturn={...fixtureShell,'theme.label':'TEST ONLY no placeholder'};
  assert.equal(await ensure('bn'),false);
  assert.equal(fx.translate('bn','theme.label',{theme:'Dark'}),
    'Theme: Dark');
  // Extra key: refused whole.
  toReturn={...fixtureShell,'shell.extra':'TEST ONLY extra'};
  assert.equal(await ensure('bn'),false);
  // Correct catalogue then lands cleanly.
  toReturn=fixtureShell;
  assert.equal(await ensure('bn'),true);
  assert.equal(calls,4,'failures retried, success cached');
  assert.match(fx.translate('bn','nav.workspace'),/^TEST ONLY/);
  assert.equal(await ensure('bn'),true);
  assert.equal(calls,4);
});

test('round26 fixture: load failure -> English fallback, retryable',async()=>{
  const {fx,loader}=await makeFixture();
  let failShell=true;
  const ensure=loader.createLocaleCatalogueLoader({bn:{
    shell:async()=>{
      if(failShell)throw new Error('TEST ONLY network failure');
      return {messages:fixtureShell};
    },
    r26bad:async()=>({englishMessages:{'r26bad.a':'TEST A',
        'r26bad.b':'TEST B'},
      messages:{'r26bad.a':'TEST ONLY A'}}), // incomplete namespace
  }});
  assert.equal(await ensure('bn'),false,'throwing thunk refused');
  assert.equal(fx.translate('bn','nav.workspace'),'Workspace',
    'English fallback intact after load failure');
  failShell=false;
  assert.equal(await ensure('bn'),true,'retry after failure succeeds');
  assert.match(fx.translate('bn','nav.workspace'),/^TEST ONLY/);
  // Namespace failure after shell success: ensure reports false,
  // that namespace renders English, shell is not half-undone.
  assert.equal(await ensure('bn',['r26bad']),false);
  assert.equal(fx.translate('bn','r26bad.a'),'TEST A');
  assert.match(fx.translate('bn','nav.workspace'),/^TEST ONLY/);
  // Caller fallback (app.js path): session English, persisted bn
  // kept so the next boot retries the selected locale.
  const store={'finalora:locale':'"bn"'};
  globalThis.localStorage={getItem:k=>store[k]??null,
    setItem:(k,v)=>{store[k]=v;}};
  try{
    assert.equal(fx.syncLocaleFromStorage(false).code,'bn');
    assert.equal(fx.useEnglishFallback(),'en');
    assert.equal(fx.getLocale(),'en');
    assert.equal(fx.t('nav.workspace'),'Workspace');
    assert.equal(store['finalora:locale'],'"bn"',
      'persisted preference untouched by session fallback');
    assert.equal(fx.syncLocaleFromStorage(false).code,'bn',
      'next boot would retry bn');
  }finally{delete globalThis.localStorage;}
});

test('round26 fixture: shell gate hostile/conflicting/idempotent',async()=>{
  const {fx}=await makeFixture();
  assert.equal(fx.registerMessages('shell','bn',fixtureShell),true);
  assert.equal(fx.registerMessages('shell','bn',fixtureShell),true,
    'identical shell re-registration is a no-op');
  assert.equal(fx.registerMessages('shell','bn',
    {...fixtureShell,'nav.workspace':'Hijacked'}),false,
    'conflicting shell refused whole');
  assert.match(fx.translate('bn','nav.workspace'),/^TEST ONLY/);
  const hostile=Object.assign({},fixtureShell,
    JSON.parse('{"nav.__proto__":"polluted"}'));
  assert.equal(fx.registerMessages('shell','bn',hostile),false);
  assert.equal(fx.registerMessages('shell','bn',
    {...fixtureShell,'nav.constructor.x':'polluted'}),false);
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  // A lazy namespace cannot overwrite a shell key in either locale.
  assert.equal(fx.registerMessages('nav','bn',
    {'nav.workspace':'Hijacked'}),false);
  assert.equal(fx.registerMessages('nav','en',
    {'nav.workspace':'Hijacked'}),false);
  assert.match(fx.translate('bn','nav.workspace'),/^TEST ONLY/);
  assert.equal(fx.translate('en','nav.workspace'),'Workspace');
});
