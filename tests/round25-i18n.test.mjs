// Round 25 worker A: Bengali (bn) locale readiness + RTL static audit.
//
// bn is NOT shipped, NOT translated and NOT selectable: English remains
// the only complete locale. The plumbing proof below therefore uses a
// TEST-ONLY fixture in a source-transformed copy of js/lib/i18n.js —
// identical code, with only the registry data changed (a `bn` entry
// labelled TEST ONLY plus a generated shell fixture whose strings are
// "TEST ONLY [key] {placeholders}", never Bengali). That is exactly the
// data a real complete bn locale would add, so registerMessages /
// translate / plural / Intl paths exercised are the shipped ones, while
// no fake locale reaches product UI, storage or the service worker.
// A pure-factory refactor was rejected: it would churn every export and
// add homepage bytes to prove what this transform already proves.
// See docs/I18N-BN-READINESS.md for the full assessment.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as shipped from '../js/lib/i18n.js';
import {CAPTION_MESSAGES_EN} from '../js/lib/i18n-caption.js';
import {AUDIO_MESSAGES_EN} from '../js/lib/i18n-audio.js';
import {DELIVERY_MESSAGES_EN} from '../js/lib/i18n-delivery.js';
import {VIDEO_MESSAGES_EN} from '../js/lib/i18n-video.js';
import {IMAGE_MESSAGES_EN} from '../js/lib/i18n-image.js';
import {DOCUMENT_MESSAGES_EN} from '../js/lib/i18n-document.js';
import {PASSPORT_MESSAGES_EN} from '../js/lib/i18n-passport.js';
import {LONGFORM_MESSAGES_EN} from '../js/lib/i18n-longform.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)].map(m=>m[1]);

// --- TEST-ONLY fixture shell catalogue, derived from the English keys --
// Preserves each key's placeholder list and plural shape so parity is
// real; the text itself is a label, not a translation of anything.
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

// --- Source-transformed copy: registry data only, code untouched ------
const src=read('js/lib/i18n.js');
const LOCALE_ANCHOR="  en:Object.freeze({code:'en',label:'English',dir:'ltr',complete:true}),";
const MESSAGES_ANCHOR='export const MESSAGES=Object.freeze({\n  en:Object.freeze({';
for(const anchor of [LOCALE_ANCHOR,MESSAGES_ANCHOR])
  assert.equal(src.split(anchor).length,2,
    `transform anchor must occur exactly once: ${anchor.slice(0,40)}`);
const transformed=src
  .replace(LOCALE_ANCHOR,LOCALE_ANCHOR+
    "\n  bn:Object.freeze({code:'bn',label:'TEST ONLY fixture — not Bengali',dir:'ltr',complete:true}),")
  .replace(MESSAGES_ANCHOR,'export const MESSAGES=Object.freeze({\n'+
    `  bn:Object.freeze(${JSON.stringify(fixtureShell)}),\n  en:Object.freeze({`);
assert.notEqual(transformed,src);
const fx=await import('data:text/javascript;base64,'+
  Buffer.from(transformed).toString('base64'));

test('round25 bn: shipped code cannot select bn/test locale anywhere',()=>{
  assert.deepEqual(Object.keys(shipped.LOCALES),['en']);
  assert.deepEqual(shipped.availableLocales().map(l=>l.code),['en']);
  for(const code of ['bn','bn-BD','bn-IN','x-test','test']){
    assert.equal(shipped.isSupportedLocale(code),false,code);
    assert.equal(shipped.resolveLocale(code),'en',code);
    assert.equal(shipped.setLocale(code),'en',code);
    assert.equal(shipped.getLocale(),'en',code);
    // Lazy registration for an unregistered locale is refused whole.
    assert.equal(shipped.registerMessages('r25shipped',code,
      {'r25shipped.a':'TEST ONLY'}),false,code);
    // Formatting an unregistered locale falls back to English rules —
    // it never invents Bengali digits for a locale that does not ship.
    assert.equal(shipped.formatNumber(1234567,undefined,code),'1,234,567',code);
    assert.equal(shipped.translate(code,'nav.workspace'),'Workspace',code);
  }
  // Hand-edited storage cannot select bn either (sync path app.js uses
  // on cross-tab storage events).
  const writes=[];
  globalThis.localStorage={getItem:()=>'\"bn\"',
    setItem:(k,v)=>writes.push([k,v])};
  try{
    assert.equal(shipped.syncLocaleFromStorage().code,'en');
    assert.equal(shipped.getLocale(),'en');
    assert.equal(shipped.setLocale('bn'),'en');
    assert.deepEqual(writes,[],'refused setLocale writes nothing');
  }finally{delete globalThis.localStorage;}
  // No bn catalogue file, no fixture text in shipped JS.
  assert.equal(existsSync(resolve(root,'js/lib/i18n-bn.js')),false);
  const walk=dir=>readdirSync(resolve(root,dir),{withFileTypes:true})
    .flatMap(e=>e.isDirectory()?walk(`${dir}/${e.name}`)
      :e.name.endsWith('.js')?[`${dir}/${e.name}`]:[]);
  for(const f of walk('js'))
    assert.ok(!read(f).includes('TEST ONLY'),`${f} carries fixture text`);
});

test('round25 bn: catalogue inventory (exact, measured Round 25)',()=>{
  const cats={shell:shipped.MESSAGES.en,caption:CAPTION_MESSAGES_EN,
    audio:AUDIO_MESSAGES_EN,delivery:DELIVERY_MESSAGES_EN,
    video:VIDEO_MESSAGES_EN,image:IMAGE_MESSAGES_EN,
    document:DOCUMENT_MESSAGES_EN,passport:PASSPORT_MESSAGES_EN,
    longform:LONGFORM_MESSAGES_EN};
  const counts=Object.fromEntries(Object.entries(cats)
    .map(([n,c])=>[n,Object.keys(c).length]));
  // Round 52 pin update: +1 passport key (sources.limitReached)
  // and +1 caption key (c09.translateEditedPart), both
  // placeholder-carrying; bn inventory 3,490 -> 3,492, placeholder
  // keys 823 -> 825. English complete; bn still untranslated.
  // Round 55: +6 shell keys (common.dismiss, common.loadingSlow,
  // net.offline, net.online, router.loadFailed, locale.loadFailed);
  // shell 543 -> 549, bn inventory 3,492 -> 3,498. None carries a
  // placeholder or "(s)", so those counts below are unchanged.
  // Round 64: +40 audio (A01 metadata strip + A07 voice/noise),
  // +15 video (V01 metadata strip), +28 delivery (E09 provenance
  // checker); bn inventory 3,498 -> 3,581.
  // Round 67: +10 audio +10 video session-playground keys
  // (audio 367->377, video 393->403; total 3,584->3,604;
  // +12 placeholder keys, 844->856).
  assert.deepEqual(counts,{shell:549,caption:393,audio:378,delivery:423,
    video:404,image:392,document:369,passport:518,longform:242}); // Round 68: +64 playground keys all studios // Round 64: audio/video/delivery feature keys (above)
  const all=Object.values(cats).flatMap(c=>Object.entries(c));
  assert.equal(all.length,3668,'total keys a bn locale must translate'); // Round 64: +83 feature keys (above)
  assert.equal(all.filter(([,v])=>typeof v==='object').length,8,
    'plural objects today (all in the shell)');
  assert.equal(all.filter(([,v])=>JSON.stringify(v).includes('{')).length,
    896,'keys carrying placeholders'); // Round 68: +40 placeholder playground keys // Round 64: +19 placeholder keys among the +83 feature keys
  assert.equal(all.filter(([,v])=>typeof v==='string'&&v.includes('(s)'))
    .length,152,'legacy "(s)" strings needing plural objects in bn'); // Round 64: +1 "(s)" key among the feature keys
  // Fixture shell is exactly as complete as English, placeholder-exact.
  assert.deepEqual(Object.keys(fx.MESSAGES.bn).sort(),
    Object.keys(shipped.MESSAGES.en).sort());
  for(const [k,v]of Object.entries(fixtureShell)){
    const en=shipped.MESSAGES.en[k];
    const forms=typeof v==='string'?[v]:Object.values(v);
    const want=[...new Set(placeholders(typeof en==='string'?en
      :Object.values(en).join(' ')))].sort();
    for(const f of forms)
      assert.deepEqual([...new Set(placeholders(f))].sort(),want,k);
    assert.ok(JSON.stringify(v).includes('TEST ONLY'),k);
  }
});

test('round25 bn: fixture end-to-end — lazy register, plural, Intl',()=>{
  assert.deepEqual(fx.availableLocales().map(l=>l.code),['en','bn']);
  assert.match(fx.LOCALES.bn.label,/TEST ONLY/);
  assert.equal(fx.LOCALES.bn.dir,'ltr','Bengali is LTR');
  // Lazy namespace: English first, then the fixture locale.
  assert.equal(fx.registerMessages('r25fixture','en',{
    'r25fixture.items':{one:'{count} TEST item',other:'{count} TEST items'},
    'r25fixture.greeting':'TEST Hello {name}, {count} files',
  }),true);
  assert.equal(fx.registerMessages('r25fixture','bn',{
    'r25fixture.items':{one:'TEST ONLY one {count}',
      other:'TEST ONLY other {count}'},
    'r25fixture.greeting':'TEST ONLY {name} {count}',
  }),true);
  // bn plural selection (CLDR: one = 0 and 1; en would pick other for 0).
  assert.equal(new Intl.PluralRules('bn').select(0),'one');
  assert.equal(fx.translate('bn','r25fixture.items',{count:0}),
    'TEST ONLY one ০');
  assert.equal(fx.translate('bn','r25fixture.items',{count:1}),
    'TEST ONLY one ১');
  assert.equal(fx.translate('bn','r25fixture.items',{count:2}),
    'TEST ONLY other ২');
  assert.equal(fx.translate('en','r25fixture.items',{count:0}),
    '0 TEST items');
  // Interpolation + locale number formatting: Bengali digits, lakh
  // grouping (12,34,567), not English thousands grouping.
  assert.equal(fx.translate('bn','r25fixture.greeting',
    {name:'Hope',count:1234567}),'TEST ONLY Hope ১২,৩৪,৫৬৭');
  assert.equal(fx.formatNumber(1234567.89,undefined,'bn'),'১২,৩৪,৫৬৭.৮৯');
  assert.equal(fx.formatBytes(1536,'bn'),'১.৫ KB',
    'mantissa localised; unit abbreviation stays Latin (documented)');
  assert.match(fx.formatDate('2026-12-18T00:00:00Z',
    {dateStyle:'medium',timeZone:'UTC'},'bn'),/২০২৬/);
  // Shell fixture through the same translate path, incl. shell plurals.
  assert.match(fx.translate('bn','nav.workspace'),/^TEST ONLY \[nav\.workspace\]$/);
  assert.match(fx.translate('bn','command.resultsCount',{count:0}),
    /^TEST ONLY one .*০$/);
  assert.match(fx.translate('bn','command.resultsCount',{count:5}),
    /^TEST ONLY other .*৫$/);
  // setLocale/storage work in the fixture copy — proving the only thing
  // keeping bn unselectable in product is the registry data itself.
  const store={};
  globalThis.localStorage={getItem:k=>store[k]??null,
    setItem:(k,v)=>{store[k]=v;}};
  try{
    assert.equal(fx.setLocale('bn'),'bn');
    assert.equal(store['finalora:locale'],'\"bn\"');
    assert.match(fx.t('nav.workspace'),/^TEST ONLY/);
    assert.equal(fx.setLocale('en'),'en');
  }finally{delete globalThis.localStorage;}
});

test('round25 bn: fallback requested -> en -> key, never blank',()=>{
  // Namespace registered in English only: bn requests fall back to en.
  assert.equal(fx.registerMessages('r25enonly','en',
    {'r25enonly.note':'TEST English only {count}'}),true);
  // Fallback text is English; number params still format in the
  // requested locale (Bengali digit inside the English sentence).
  assert.equal(fx.translate('bn','r25enonly.note',{count:3}),
    'TEST English only ৩');
  assert.equal(fx.translate('fr','r25fixture.greeting',
    {name:'Hope',count:1}),'TEST Hello Hope, 1 files');
  assert.equal(fx.translate('bn','r25fixture.missing'),'r25fixture.missing');
  assert.equal(fx.translate('bn','no.such.key'),'no.such.key');
  // Missing param stays visible, in the fixture locale too.
  assert.equal(fx.translate('bn','r25fixture.greeting',{name:'Hope'}),
    'TEST ONLY Hope {count}');
});

test('round25 bn: completeness/placeholder/plural gates refuse whole',()=>{
  const en={'r25gate.a':'TEST A {count}','r25gate.b':'TEST B'};
  // bn before English: refused (English key set is the reference).
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':'TEST ONLY {count}','r25gate.b':'TEST ONLY'}),false);
  assert.equal(fx.registerMessages('r25gate','en',en),true);
  // Missing key, extra key: refused.
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':'TEST ONLY {count}'}),false);
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':'TEST ONLY {count}','r25gate.b':'TEST ONLY',
     'r25gate.c':'TEST ONLY'}),false);
  // Placeholder dropped, placeholder invented: refused (Round 25 gate).
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':'TEST ONLY','r25gate.b':'TEST ONLY'}),false);
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':'TEST ONLY {count} {extra}','r25gate.b':'TEST ONLY'}),
    false);
  // Plural form dropping {count} in one category: refused.
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':{one:'TEST ONLY',other:'TEST ONLY {count}'},
     'r25gate.b':'TEST ONLY'}),false);
  // Plural category bn does not have: refused.
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':{few:'TEST ONLY {count}',other:'TEST ONLY {count}'},
     'r25gate.b':'TEST ONLY'}),false);
  // Refusals did not poison the namespace: the correct catalogue lands.
  assert.equal(fx.registerMessages('r25gate','bn',
    {'r25gate.a':{one:'TEST ONLY one {count}',
      other:'TEST ONLY other {count}'},'r25gate.b':'TEST ONLY B'}),true);
  assert.equal(fx.translate('bn','r25gate.a',{count:0}),
    'TEST ONLY one ০');
});

test('round25 bn: hostile keys refused, idempotent vs conflicting',()=>{
  for(const mod of [shipped,fx]){
    assert.equal(mod.registerMessages('r25hostile','en',
      JSON.parse('{"r25hostile.__proto__":"polluted"}')),false);
    assert.equal(mod.registerMessages('r25hostile','en',
      {'r25hostile.constructor.x':'polluted'}),false);
    assert.equal(mod.registerMessages('r25hostile','en',
      {'other.key':'wrong namespace'}),false);
    assert.equal(mod.registerMessages('r25hostile','en',
      {'r25hostile.blank':'  '}),false);
    assert.equal(mod.registerMessages('r25hostile','en',null),false);
    assert.equal(mod.registerMessages('r25hostile','en',{}),false);
    assert.equal(mod.registerMessages('Bad NS','en',
      {'r25hostile.a':'TEST'}),false);
  }
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  // Identical re-registration is a no-op; conflicting is refused whole
  // and the original strings survive (both locales, fixture copy).
  const enCat={'r25fixture.items':{one:'{count} TEST item',
      other:'{count} TEST items'},
    'r25fixture.greeting':'TEST Hello {name}, {count} files'};
  assert.equal(fx.registerMessages('r25fixture','en',enCat),true);
  assert.equal(fx.registerMessages('r25fixture','en',
    {...enCat,'r25fixture.greeting':'Hijacked {name} {count}'}),false);
  assert.equal(fx.registerMessages('r25fixture','bn',{
    'r25fixture.items':{one:'TEST ONLY one {count}',
      other:'TEST ONLY other {count}'},
    'r25fixture.greeting':'TEST ONLY {name} {count}'}),true);
  assert.equal(fx.registerMessages('r25fixture','bn',{
    'r25fixture.items':{one:'TEST ONLY one {count}',
      other:'TEST ONLY other {count}'},
    'r25fixture.greeting':'Hijacked {name} {count}'}),false);
  assert.equal(fx.translate('bn','r25fixture.greeting',
    {name:'Hope',count:1}),'TEST ONLY Hope ১');
});

// --- RTL static audit (no rendered RTL claim: no RTL locale exists) ---
const css=read('css/styles.css').replace(/\/\*[\s\S]*?\*\//g,'');
const rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(m=>({sel:m[1].trim(),decls:m[2].split(';').map(d=>d.trim())
    .filter(Boolean)}));

test('round25 RTL: no physical box/text properties outside allowlist',()=>{
  // Flow layout is logical: these must stay at zero.
  for(const prop of ['margin-left','margin-right','padding-left',
      'padding-right'])
    assert.ok(!new RegExp(`(^|;)\\s*${prop}\\s*:`).test(css),prop);
  assert.ok(!/text-align\s*:\s*(left|right)/.test(css),'text-align physical');
  assert.ok(!/(^|;)\s*(float|clear)\s*:/.test(css),'float/clear');
  // Logical properties are the mechanism, and they are actually used.
  for(const prop of ['margin-inline','padding-inline','border-inline',
      'inset-inline-start'])
    assert.ok(css.includes(prop),`${prop} in use`);
  // Remaining physical left/right is confined to: symmetric centring /
  // underlines (left+right pair), the decorative aria-hidden hero
  // composition, and one card corner mark. Anything new must be
  // classified in docs/I18N-BN-READINESS.md before it lands here.
  const allowed=/(hero|layer-|command-dock|dock-item|top-nav|tool-card|studio-card)/;
  const offenders=[];
  for(const {sel,decls}of rules)
    for(const d of decls)
      if(/^(left|right|border-left|border-right)\s*:/.test(d)
        &&!allowed.test(sel))offenders.push(`${sel} :: ${d}`);
  assert.deepEqual(offenders,[]);
  // Symmetric pairs really are pairs (mirror-safe by construction).
  for(const sel of ['.top-nav a::after','.dock-item.active::after',
      '.hero-floor']){
    const rule=rules.find(r=>r.sel===sel);
    assert.ok(rule,sel);
    // Round 32: inset shorthand is the same symmetric pair.
    assert.ok((rule.decls.some(d=>d.startsWith('left:'))
      &&rule.decls.some(d=>d.startsWith('right:')))
      ||rule.decls.some(d=>/^inset:(auto )?[\d.]+(rem|%)/.test(d)),
      sel+' symmetric inline pair');
  }
});

test('round25 RTL: dir=rtl guards present for mirrored affordances',()=>{
  const rtl=rules.filter(r=>r.sel.includes('[dir="rtl"]'));
  // Round 67 compaction merged the RTL/LTR twin rules via
  // --sx ([dir="rtl"]{--sx:-1}); mirrored affordances now
  // assert the sign-flip form on the base rule plus the
  // --sx definition, instead of a separate RTL twin.
  assert.ok(rtl.length>=4,`rtl guard rules: ${rtl.length}`);
  const has=(selPart,declPart)=>rtl.some(r=>r.sel.includes(selPart)
    &&r.decls.some(d=>d.includes(declPart)));
  const base=(selPart,declPart)=>rules.some(r=>r.sel.includes(selPart)
    &&r.decls.some(d=>d.includes(declPart)));
  assert.ok(has('[dir="rtl"]','--sx:-1'),'--sx sign token defined');
  assert.ok(base('[type=range]','direction:ltr'),
    'range inputs stay LTR (value direction)');
  assert.ok(has('.skeleton','animation-direction:reverse'),
    'skeleton sweep reverses');
  assert.ok(base('.top-nav a::after',
    'transform-origin:calc((1 - var(--sx,1))*50%)'),
    'nav underline origin mirrors');
  assert.ok(base('.studio-hero','inset calc(var(--sx,1)*6px)'),
    'studio hero edge mirrors');
  assert.ok(base('.command-item:hover','inset calc(var(--sx,1)*3px)'),
    'command item edge mirrors');
  assert.ok(has('.progress','linear-gradient(-90deg'),
    'progress fill mirrors');
  assert.ok(base('.result-table','inset calc(var(--sx,1)*3px)'),
    'table row edge mirrors');
  assert.ok(base('.eyebrow::before','order:calc(1 - var(--sx,1))'),
    'eyebrow rule mirrors');
  // Plumbing: applyLocale writes lang+dir; static HTML is en, no dir
  // hardcoded (dir is set from the registry, never assumed).
  const i18n=read('js/lib/i18n.js');
  assert.ok(i18n.includes('doc.documentElement.dir=info.dir'));
  assert.ok(i18n.includes('doc.documentElement.lang=info.code'));
  assert.match(read('index.html'),/<html lang="en"/);
  assert.ok(!/<html[^>]*\bdir=/.test(read('index.html')));
});
