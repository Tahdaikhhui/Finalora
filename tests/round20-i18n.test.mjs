// Round 20 worker A: Video Lab i18n extraction (mirrors the Round 17
// Caption / Round 18 Audio / Round 19 Delivery slices). The catalogue
// is lazy (only video.js imports it), English is the only complete
// locale, and every video.* key the tool references must exist with
// exactly the placeholders its call sites pass. Exported report
// bodies, CSV headers, filenames, lib/analysis-video.js labels,
// lib/v10-plan.js copy and lib/capabilities.js labels remain English
// — see the scope note in js/lib/i18n-video.js; the leftover-string
// scan below locks that boundary so new hard-coded UI copy cannot
// slip in unnoticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {VIDEO_MESSAGES_EN,registerVideoMessages}
  from '../js/lib/i18n-video.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const videoSrc=read('js/tools/video.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('video.…') call in video.js with its top-level param names
// (balanced-brace scan; nested t() calls are separate matches).
function videoCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(video\.[\w.]+)'/g)){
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

test('round20 i18n: video catalogue complete, no orphans, placeholders exact',()=>{
  const calls=videoCalls(videoSrc);
  assert.ok(calls.length>=430,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(VIDEO_MESSAGES_EN));
  assert.ok(catalogue.size>=360,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced in video.js but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced in video.js');
  for(const [key,value] of Object.entries(VIDEO_MESSAGES_EN)){
    assert.match(key,/^video\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(VIDEO_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
  // Every V01-V12 tool plus the shared shell contributes keys.
  for(const group of ['common','v01','v02','v03','v04','v05','v06',
      'v07','v08','v09','v10','v11','v12'])
    assert.ok([...catalogue].some(k=>k.startsWith(`video.${group}.`)),
      `no video.${group}.* keys`);
});

test('round20 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('video.common.chooseVideo'),'Choose a video');
  assert.equal(t('video.common.reset'),'Reset');
  assert.equal(t('video.v10.engineHeading'),'Export engine');
  assert.equal(t('video.common.loadedStatus',{name:'clip.mp4'}),
    'clip.mp4 loaded locally. Nothing was uploaded.');
  // Number params are locale-grouped; measured strings pass through
  // ungrouped so dimensions keep their exact measured formatting.
  assert.equal(t('video.v06.charCount',{count:1000}),
    '1,000 character(s). Short titles stay readable at small sizes; '+
    'long titles shrink automatically and may be truncated with ….');
  assert.equal(t('video.common.dimensions',{width:'1920',height:'1080'}),
    '1920 × 1080');
  assert.equal(t('video.v07.sampling',{current:3,total:12}),
    'Sampling frame 3 of 12…');
  assert.equal(t('video.v04.summaryValue',
    {passed:3,applicable:5,warnings:2,failed:0,notApplicable:2}),
    '3/5 applicable checks passed · 2 warning(s) · 0 failed · '+
    '2 not applicable');
  assert.equal(t('video.v07.frameLabel',{index:3,time:'1:05.0'}),
    '#3 · 1:05.0');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','video.common.reset'),'Reset');
  assert.equal(translate('fr','video.no.such.key'),'video.no.such.key');
  assert.equal(t('video.common.loadedStatus',{}),
    '{name} loaded locally. Nothing was uploaded.');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round20 i18n: no leftover hard-coded UI strings in video.js',()=>{
  // Single-quoted multi-word literals left in the tool must be only
  // CSS classes, the rel token list, or the documented internal V04
  // check state value (counted/exported in English by
  // lib/analysis-video.js; only its displayed label is catalogued).
  const allowed=new Set(['btn ghost','btn primary',
    'noopener noreferrer','Not applicable']);
  const leftovers=[];
  for(const m of videoSrc.matchAll(/'([^'\\\n]{2,})'/g)){
    const v=m[1];
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!v.startsWith('video.')&&!allowed.has(v))leftovers.push(v);
  }
  assert.deepEqual(leftovers,[],
    'hard-coded multi-word strings outside the catalogue/export scope');
  // Template literals: static text around interpolations (filenames,
  // inline styles, canvas fonts) carries no multi-word UI copy.
  const templateLeftovers=[];
  for(const m of videoSrc.matchAll(/`([^`]*)`/g)){
    const v=m[1].replace(/\$\{[^}]*\}/g,' ');
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v))templateLeftovers.push(m[1]);
  }
  assert.deepEqual(templateLeftovers,[],
    'hard-coded multi-word template text outside the catalogue');
  // Representative extracted UI copy must not reappear as literals.
  for(const needle of ['Choose a video','Reading video locally…',
      'Export centre-cropped frame (PNG)','Extract & download frame',
      'Preview thumbnail','Generate & download','Export engine',
      'Segment plan','Reset assumptions','Or fill duration from a video',
      'Contact sheet cancelled. Nothing was saved.'])
    assert.ok(!videoSrc.includes(`'${needle}'`),
      `leftover literal: ${needle}`);
  // The catalogue header states the honest scope boundary.
  const catalogueSrc=read('js/lib/i18n-video.js');
  for(const needle of ['NOT covered, still English',
      'lib/analysis-video.js','lib/v10-plan.js','lib/capabilities.js',
      'CSV header rows','download filenames','byte-identical'])
    assert.ok(catalogueSrc.includes(needle),
      `scope note missing: ${needle}`);
});

test('round20 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerVideoMessages(),true);
  assert.equal(registerVideoMessages(),true,'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('video','en',
    {'video.common.reset':'Hijacked'}),false);
  assert.equal(t('video.common.reset'),'Reset');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('video','fr',VIDEO_MESSAGES_EN),false);
  assert.equal(translate('fr','video.common.reset'),'Reset');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"video.__proto__":"polluted"}');
  assert.equal(registerMessages('video','en',hostile),false);
  assert.equal(registerMessages('video','en',
    {'video.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'video.common.reset':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('video','en',null),false);
  assert.equal(registerMessages('video','en',[]),false);
  assert.equal(registerMessages('video','en',{}),false);
  assert.equal(registerMessages('video','en',
    {'video.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('video','en',
    {'video.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('video','en',
    {'video.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('video.common.reset'),'Reset','registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round20probe','en',{
    'round20probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round20probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round20probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round20probe','en',{
    'round20probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round20probe.items',{count:3}),'3 items');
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

test('round20 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-video.js'),
    'video catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/tools/video.js'),
    'video tool stays lazy');
  const videoGraph=staticGraph('js/tools/video.js');
  assert.ok(videoGraph.includes('js/lib/i18n-video.js'),
    'video studio loads its catalogue');
  // Only video.js imports the catalogue anywhere under js/.
  const importers=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')
        &&/(?:from|import)\s+'[^']*i18n-video\.js'/.test(read(rel)))
        importers.push(rel);
    }
  };
  walk('js');
  assert.deepEqual(importers,['js/tools/video.js']);
  // Not precached (like caption/audio/delivery catalogues):
  // runtime-cached after first use, so no SW precache listing is
  // needed for this module.
  assert.ok(!read('sw.js').includes('i18n-video'),
    'video catalogue stays out of the SW precache, like the others');
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
});
