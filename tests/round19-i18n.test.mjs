// Round 19 worker A: Delivery Studio i18n extraction (mirrors the
// Round 17 Caption / Round 18 Audio slices). The catalogue is lazy
// (only delivery.js imports it), English is the only complete locale,
// and every delivery.* key the tool references must exist with exactly
// the placeholders its call sites pass. Exported report/record bodies,
// CSV headers, filenames, lib/analysis-delivery.js labels and
// lib/presets.js strings remain English — see the scope note in
// js/lib/i18n-delivery.js; the leftover-string scan below locks that
// boundary so new hard-coded UI copy cannot slip in unnoticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {DELIVERY_MESSAGES_EN,registerDeliveryMessages}
  from '../js/lib/i18n-delivery.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const deliverySrc=read('js/tools/delivery.js');
// Round 64: the E09 provenance section renders from lazy
// js/lib/provenance.js, so its delivery.* keys are referenced
// there; scan both sources for completeness/orphans/placeholders.
const provenanceSrc=read('js/lib/provenance.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('delivery.…') call in delivery.js with its top-level param
// names (balanced-brace scan; nested t() calls are separate matches).
function deliveryCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(delivery\.[\w.]+)'/g)){
    let i=m.index+m[0].length,params=[];
    const open=/^\s*,\s*(?=\{)/.exec(src.slice(i));
    if(open){
      i+=open[0].length;
      let depth=0,body='',quote=null;
      for(;i<src.length;i++){
        const c=src[i];
        if(quote){body+=c;if(c===quote&&src[i-1]!=='\\')quote=null;continue;}
        if(c==="'"||c==='"'||c==='`'){quote=c;body+=c;continue;}
        if(c==='{')depth++;
        if(c==='}'&&--depth===0)break;
        body+=c;
      }
      // Top-level keys only: split on commas outside nested braces.
      let d=0,part='';
      const parts=[];
      for(const c of body.slice(1)){
        if(c==='{'||c==='('||c==='[')d++;
        if(c==='}'||c===')'||c===']')d--;
        if(c===','&&d===0){parts.push(part);part='';}else part+=c;
      }
      if(part.trim())parts.push(part);
      params=parts.map(p=>p.split(':')[0].trim()).filter(Boolean).sort();
    }
    calls.push({key:m[1],params});
  }
  return calls;
}

test('round19 i18n: delivery catalogue complete, no orphans, placeholders exact',()=>{
  const calls=deliveryCalls(deliverySrc+'\n'+provenanceSrc);
  assert.ok(calls.length>=400,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(DELIVERY_MESSAGES_EN));
  assert.ok(catalogue.size>=340,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced in delivery.js/provenance.js but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced in delivery.js/provenance.js');
  for(const [key,value] of Object.entries(DELIVERY_MESSAGES_EN)){
    assert.match(key,/^delivery\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(DELIVERY_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
  // Every E01-E12 tool plus the preset manager contributes keys.
  for(const group of ['common','preset','e01','e02','e03','e04','e05',
      'e06','e07','e08','e09','e10','e11','e12'])
    assert.ok([...catalogue].some(k=>k.startsWith(`delivery.${group}.`)),
      `no delivery.${group}.* keys`);
});

test('round19 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('delivery.common.reset'),'Reset');
  assert.equal(t('delivery.e08.createZip'),'Create & download ZIP');
  assert.equal(t('delivery.preset.heading'),'Workflow presets');
  assert.equal(t('delivery.common.selectedStatus',{count:3}),
    '3 file(s) selected locally. Nothing was uploaded.');
  // Number params are locale-grouped; measured strings pass through.
  assert.equal(t('delivery.common.selectedStatus',{count:1000}),
    '1,000 file(s) selected locally. Nothing was uploaded.');
  assert.equal(t('delivery.common.sharePctValue',{pct:'12.5'}),'12.5%');
  assert.equal(t('delivery.e05.mismatch',{position:7}),
    'Mismatch — first difference at character 7 of 64');
  // Literal {name}/{n}/{ext} pattern tokens render verbatim.
  assert.equal(t('delivery.e01.patternField',
    {name:'{name}',n:'{n}',ext:'{ext}'}),'Pattern {name} {n} {ext}');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','delivery.common.reset'),'Reset');
  assert.equal(translate('fr','delivery.no.such.key'),'delivery.no.such.key');
  assert.equal(t('delivery.common.selectedStatus',{}),
    '{count} file(s) selected locally. Nothing was uploaded.');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round19 i18n: no leftover hard-coded UI strings in delivery.js',()=>{
  // Single-quoted multi-word literals left in the tool must be only
  // CSS classes or the documented English export bodies/fields.
  const allowed=new Set(['btn ghost','btn primary','btn small',
    'btn small ghost','status error','Client name is empty.',
    'Project name is empty.',
    '# Delivery Report',
    'Hashes verify file integrity; they do not prove ownership or authenticity.',
    'Finalora E12 Client Delivery Report','# Readable filenames',
    'Readable names only; this does not promise search-engine ranking improvements.',
    'Finalora E10 Manifest Comparison']);
  const leftovers=[];
  for(const m of deliverySrc.matchAll(/'([^'\\\n]{2,})'/g)){
    const v=m[1];
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!v.startsWith('delivery.')&&!allowed.has(v))leftovers.push(v);
  }
  assert.deepEqual(leftovers,[],
    'hard-coded multi-word strings outside the catalogue/export scope');
  // Representative extracted UI copy must not reappear as literals.
  for(const needle of ['Choose files','Download renamed files (ZIP)',
      'Hashing engine: chosen when hashing starts.',
      'Packaging engine: loading batch engine…',
      'No exact duplicates among','Manifest comparison complete.',
      'Delivery checklist','Source recorded locally.',
      'Workflow presets','Cancel hashing'])
    assert.ok(!deliverySrc.includes(`'${needle}'`),
      `leftover literal: ${needle}`);
  // The catalogue header states the honest scope boundary.
  const catalogueSrc=read('js/lib/i18n-delivery.js');
  for(const needle of ['NOT covered, still English',
      'lib/analysis-delivery.js','lib/presets.js','CSV header rows',
      'download filenames','byte-identical'])
    assert.ok(catalogueSrc.includes(needle),
      `scope note missing: ${needle}`);
});

test('round19 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerDeliveryMessages(),true);
  assert.equal(registerDeliveryMessages(),true,'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('delivery','en',
    {'delivery.common.reset':'Hijacked'}),false);
  assert.equal(t('delivery.common.reset'),'Reset');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('delivery','fr',DELIVERY_MESSAGES_EN),false);
  assert.equal(translate('fr','delivery.common.reset'),'Reset');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"delivery.__proto__":"polluted"}');
  assert.equal(registerMessages('delivery','en',hostile),false);
  assert.equal(registerMessages('delivery','en',
    {'delivery.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'delivery.common.reset':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('delivery','en',null),false);
  assert.equal(registerMessages('delivery','en',[]),false);
  assert.equal(registerMessages('delivery','en',{}),false);
  assert.equal(registerMessages('delivery','en',
    {'delivery.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('delivery','en',
    {'delivery.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('delivery','en',
    {'delivery.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('delivery.common.reset'),'Reset','registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round19probe','en',{
    'round19probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round19probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round19probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round19probe','en',{
    'round19probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round19probe.items',{count:3}),'3 items');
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
const gz=f=>gzipSync(readFileSync(resolve(root,f))).length;

test('round19 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-delivery.js'),
    'delivery catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/tools/delivery.js'),
    'delivery tool stays lazy');
  const deliveryGraph=staticGraph('js/tools/delivery.js');
  assert.ok(deliveryGraph.includes('js/lib/i18n-delivery.js'),
    'delivery studio loads its catalogue');
  // Only delivery.js imports the catalogue anywhere under js/.
  const importers=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')
        &&/(?:from|import)\s+'[^']*i18n-delivery\.js'/.test(read(rel)))
        importers.push(rel);
    }
  };
  walk('js');
  assert.deepEqual(importers,['js/tools/delivery.js']);
  // Not precached (like caption/audio catalogues): runtime-cached after
  // first use, so no SW precache listing is needed for this module.
  assert.ok(!read('sw.js').includes('i18n-delivery'),
    'delivery catalogue stays out of the SW precache, like audio/caption');
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
});
