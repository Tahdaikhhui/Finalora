import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  LOCALES,MESSAGES,DEFAULT_LOCALE,availableLocales,resolveLocale,
  isSupportedLocale,localeInfo,localeDir,translate,t,getLocale,setLocale,
  formatNumber,formatDate,formatDateTime,formatBytes,applyLocale,
} from '../js/lib/i18n.js';

const en=MESSAGES.en;
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();

test('i18n registry honesty: only complete locales, English alone today',()=>{
  assert.deepEqual(Object.keys(LOCALES),['en']);
  assert.deepEqual(Object.keys(MESSAGES),Object.keys(LOCALES));
  for(const locale of Object.values(LOCALES)){
    assert.equal(locale.complete,true,locale.code);
    assert.ok(locale.label,locale.code);
    assert.ok(['ltr','rtl'].includes(locale.dir),locale.code);
  }
  assert.equal(LOCALES.en.label,'English');
  assert.equal(LOCALES.en.dir,'ltr');
  assert.deepEqual(availableLocales().map(l=>l.code),['en']);
  // Every registered catalogue must be exactly as complete as English —
  // this is the gate a future locale has to pass before it can ship.
  for(const [code,catalogue] of Object.entries(MESSAGES))
    assert.deepEqual(Object.keys(catalogue).sort(),Object.keys(en).sort(),code);
});

test('i18n catalogue: non-empty strings / well-formed plurals',()=>{
  assert.ok(Object.keys(en).length>=150,'shell catalogue is substantial');
  for(const [key,value] of Object.entries(en)){
    if(typeof value==='string'){
      assert.ok(value.trim().length>0,key);
    }else{
      assert.equal(typeof value,'object',key);
      assert.ok(typeof value.other==='string'&&value.other.trim(),key+' needs other');
      for(const [category,text] of Object.entries(value)){
        assert.ok(['zero','one','two','few','many','other'].includes(category),key);
        assert.ok(typeof text==='string'&&text.trim(),key+'.'+category);
        // Plural forms take the same params, so no form can drop a value.
        assert.deepEqual(placeholders(text),placeholders(value.other),key+'.'+category);
      }
    }
  }
});

test('i18n completeness: every key used in app/pages/index exists in en',()=>{
  const namespaces=new Set(Object.keys(en).map(k=>k.split('.')[0]));
  const used=new Set();
  for(const file of ['js/app.js','js/pages.js','index.html']){
    const src=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    // t('key') / t("key") calls and data-i18n*="key" bindings.
    for(const m of src.matchAll(/\bt\(\s*'([^']+)'/g))used.add(m[1]);
    for(const m of src.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g))used.add(m[1]);
    // Keys held in arrays/maps (command groups, hero layers, theme keys):
    // quoted dotted strings in a catalogue namespace. Unrelated dotted
    // strings (cdnjs.cloudflare.com, README.md) are not in a namespace.
    for(const m of src.matchAll(/'([a-z]+(?:\.[a-zA-Z]+)+)'/g))
      if(namespaces.has(m[1].split('.')[0]))used.add(m[1]);
  }
  assert.ok(used.size>=150,`scan found ${used.size} keys (not vacuous)`);
  // Round 23: passport.* keys live in the lazy i18n-passport catalogue
  // (pages.js workspacePage dynamically imports it); completeness for
  // those is proven in tests/round23-i18n.test.mjs, not the shell en.
  const missing=[...used].filter(k=>!(k in en)&&!k.startsWith('passport.'));
  assert.deepEqual(missing,[],'keys used but missing from en catalogue');
});

test('i18n translate: interpolation, plurals, number params',()=>{
  assert.equal(t('theme.label',{theme:'Dark'}),'Theme: Dark');
  assert.equal(t('command.resultsCount',{count:1}),'1 result');
  assert.equal(t('command.resultsCount',{count:2}),'2 results');
  assert.equal(t('command.resultsCount',{count:0}),'0 results');
  // Number params are locale-formatted, not raw.
  assert.equal(t('command.resultsCount',{count:1000}),'1,000 results');
  assert.equal(t('home.stats',{count:75}),
    '75 tools across six studios. Files are processed on your device — no account, no uploads, no tracking.');
  // Missing param stays visible as a placeholder — never silently blank.
  assert.equal(t('theme.label',{}),'Theme: {theme}');
  assert.equal(t('theme.label'),'Theme: {theme}');
  assert.equal(t('theme.label',{theme:null}),'Theme: {theme}');
  // Extra params are ignored.
  assert.equal(t('nav.workspace',{unused:1}),'Workspace');
});

test('i18n fallback: unknown locale/key never blank, never fake',()=>{
  assert.equal(translate('fr','nav.workspace'),'Workspace'); // falls back to en
  assert.equal(translate(undefined,'nav.workspace'),'Workspace');
  assert.equal(translate('en','no.such.key'),'no.such.key'); // key, not ''
  assert.equal(t('no.such.key'),'no.such.key');
  assert.equal(resolveLocale('en-US'),'en');
  assert.equal(resolveLocale('EN_gb'),'en');
  assert.equal(resolveLocale('fr'),'en');
  assert.equal(resolveLocale(''),'en');
  assert.equal(resolveLocale(null),'en');
  assert.equal(isSupportedLocale('en'),true);
  assert.equal(isSupportedLocale('fr'),false);
  assert.equal(isSupportedLocale('en-US'),false); // exact registered codes only
});

test('i18n setLocale: unregistered locales cannot be selected',()=>{
  assert.equal(getLocale(),DEFAULT_LOCALE);
  assert.equal(setLocale('fr'),'en'); // no fake/partial language switch
  assert.equal(getLocale(),'en');
  assert.equal(setLocale('en'),'en');
  assert.equal(getLocale(),'en');
});

test('i18n Intl formatting: en grouping, dates, bytes',()=>{
  assert.equal(formatNumber(1234567.89),'1,234,567.89');
  assert.equal(formatNumber(75),'75');
  assert.equal(formatNumber('not-a-number'),'—');
  assert.equal(formatNumber(Infinity),'—');
  const date=formatDate('2026-12-18T00:00:00Z',{dateStyle:'medium',timeZone:'UTC'});
  assert.match(date,/Dec/);assert.match(date,/18/);assert.match(date,/2026/);
  assert.match(formatDateTime('2026-12-18T13:45:00Z',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'}),/2026/);
  assert.equal(formatDate('not-a-date'),'—');
  assert.equal(formatBytes(0),'0 B');
  assert.equal(formatBytes(512),'512 B');
  assert.equal(formatBytes(1536),'1.5 KB');
  assert.equal(formatBytes(1048576),'1.0 MB');
  assert.equal(formatBytes(-2048),'-2.0 KB');
  assert.equal(formatBytes(NaN),'—');
});

test('i18n dir plumbing + applyLocale binding (fake DOM)',()=>{
  assert.equal(localeDir('en'),'ltr');
  assert.equal(localeDir('fr'),'ltr'); // resolves to default, invents nothing
  assert.deepEqual(localeInfo('en'),{code:'en',label:'English',dir:'ltr',complete:true});
  // No DOM (Node): no-op that still reports the locale.
  assert.equal(applyLocale().code,'en');
  const el=(dataset)=>({dataset,textContent:'',attrs:{},
    setAttribute(k,v){this.attrs[k]=v;}});
  const text=el({i18n:'nav.workspace'});
  const aria=el({i18nAriaLabel:'dock.aria'});
  const placeholder=el({i18nPlaceholder:'command.placeholder'});
  const content=el({i18nContent:'meta.title'});
  const bySelector={
    '[data-i18n]':[text], '[data-i18n-aria-label]':[aria],
    '[data-i18n-placeholder]':[placeholder], '[data-i18n-title]':[],
    '[data-i18n-content]':[content],
  };
  const doc={documentElement:{},querySelectorAll:sel=>bySelector[sel]??[]};
  const info=applyLocale(doc);
  assert.equal(info.dir,'ltr');
  assert.equal(doc.documentElement.lang,'en');
  assert.equal(doc.documentElement.dir,'ltr');
  assert.equal(text.textContent,'Workspace');
  assert.equal(aria.attrs['aria-label'],'Creative Command Dock — studios');
  assert.equal(placeholder.attrs.placeholder,'Search tools, studios, pages…');
  assert.equal(content.attrs.content,'Finalora — Create. Refine. Deliver.');
});
