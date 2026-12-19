// Round 17 workstream B: Caption Studio i18n extraction proof slice.
// The catalogue is lazy (only caption.js imports it), English is the
// only complete locale, and every caption.* key the tool references
// must exist with exactly the placeholders its call sites pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {CAPTION_MESSAGES_EN,registerCaptionMessages}
  from '../js/lib/i18n-caption.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
// Round 35: C09 translation panel lives in a lazy UI module; its
// t('caption.…') calls count as references too.
const captionSrc=read('js/tools/caption.js')
  +read('js/lib/caption-translate-ui.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('caption.…') call in caption.js with its top-level param names
// (balanced-brace scan; nested t() calls are separate matches).
function captionCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(caption\.[\w.]+)'/g)){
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

test('round17 i18n: caption catalogue complete, no orphans, placeholders exact',()=>{
  const calls=captionCalls(captionSrc);
  assert.ok(calls.length>=300,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(CAPTION_MESSAGES_EN));
  assert.ok(catalogue.size>=300,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced in caption.js but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced in caption.js');
  for(const [key,value] of Object.entries(CAPTION_MESSAGES_EN)){
    assert.match(key,/^caption\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(CAPTION_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
});

test('round17 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('caption.c09.split'),'Split');
  assert.equal(t('caption.c06.downloadRewrapped'),
    'Download rewrapped subtitles');
  assert.equal(t('caption.common.timelineAria',
    {count:12,end:'0:01:00.000'}),'Timeline of 12 cues over 0:01:00.000');
  // Number params are locale-grouped; measured strings pass through.
  assert.equal(t('caption.common.filesRead',{count:1000}),
    '1,000 file(s) read locally.');
  assert.equal(t('caption.common.charsPerSec',{value:'20.5'}),
    '20.5 chars/sec');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','caption.c09.split'),'Split');
  assert.equal(translate('fr','caption.no.such.key'),'caption.no.such.key');
  assert.equal(t('caption.common.filesRead',{}),'{count} file(s) read locally.');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round17 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerCaptionMessages(),true);
  assert.equal(registerCaptionMessages(),true,'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('caption','en',
    {'caption.c09.split':'Hijacked'}),false);
  assert.equal(t('caption.c09.split'),'Split');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('caption','fr',CAPTION_MESSAGES_EN),false);
  assert.equal(translate('fr','caption.c09.split'),'Split');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"caption.__proto__":"polluted"}');
  assert.equal(registerMessages('caption','en',hostile),false);
  assert.equal(registerMessages('caption','en',
    {'caption.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'caption.c09.split':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('caption','en',null),false);
  assert.equal(registerMessages('caption','en',[]),false);
  assert.equal(registerMessages('caption','en',{}),false);
  assert.equal(registerMessages('caption','en',
    {'caption.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('caption','en',
    {'caption.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('caption','en',
    {'caption.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('caption.c09.split'),'Split','registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round17probe','en',{
    'round17probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round17probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round17probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round17probe','en',{
    'round17probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round17probe.items',{count:3}),'3 items');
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

test('round17 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-caption.js'),
    'caption catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/tools/caption.js'),
    'caption tool stays lazy');
  const captionGraph=staticGraph('js/tools/caption.js');
  assert.ok(captionGraph.includes('js/lib/i18n-caption.js'),
    'caption studio loads its catalogue');
  // Only caption.js imports the catalogue anywhere under js/.
  const importers=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')
        &&/(?:from|import)\s+'[^']*i18n-caption\.js'/.test(read(rel)))
        importers.push(rel);
    }
  };
  walk('js');
  assert.deepEqual(importers,['js/tools/caption.js']);
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
  const captionExtra=captionGraph.filter(f=>!homeJs.includes(f));
  assert.ok(captionExtra.reduce((a,f)=>a+gz(f),0)<=55_000,
    'caption lazy extra gz over 55000 budget');
});
