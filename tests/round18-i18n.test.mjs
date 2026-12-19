// Round 18 worker A: Audio Lab i18n extraction (mirrors the Round 17
// Caption slice). The catalogue is lazy (only audio.js imports it),
// English is the only complete locale, and every audio.* key the tool
// references must exist with exactly the placeholders its call sites pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {AUDIO_MESSAGES_EN,registerAudioMessages}
  from '../js/lib/i18n-audio.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const audioSrc=read('js/tools/audio.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('audio.…') call in audio.js with its top-level param names
// (balanced-brace scan; nested t() calls are separate matches).
function audioCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(audio\.[\w.]+)'/g)){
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

test('round18 i18n: audio catalogue complete, no orphans, placeholders exact',()=>{
  const calls=audioCalls(audioSrc);
  assert.ok(calls.length>=300,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(AUDIO_MESSAGES_EN));
  assert.ok(catalogue.size>=300,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced in audio.js but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced in audio.js');
  for(const [key,value] of Object.entries(AUDIO_MESSAGES_EN)){
    assert.match(key,/^audio\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(AUDIO_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
});

test('round18 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('audio.common.reset'),'Reset');
  assert.equal(t('audio.a05.detect'),'Detect silence');
  assert.equal(t('audio.common.decodedStatus',
    {name:'take.wav',duration:'0:03'}),
    'take.wav decoded locally (0:03). Nothing was uploaded.');
  // Number params are locale-grouped; measured strings pass through.
  assert.equal(t('audio.a04.longestRunValue',{count:1000}),
    '1,000 samples');
  assert.equal(t('audio.common.dbfsValue',{value:'-1.25'}),'-1.25 dBFS');
  assert.equal(t('audio.a11.gatedBlocks',{gated:3,total:10}),
    'Gated blocks: 3 of 10');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','audio.common.reset'),'Reset');
  assert.equal(translate('fr','audio.no.such.key'),'audio.no.such.key');
  assert.equal(t('audio.a04.longestRunValue',{}),'{count} samples');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round18 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerAudioMessages(),true);
  assert.equal(registerAudioMessages(),true,'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('audio','en',
    {'audio.common.reset':'Hijacked'}),false);
  assert.equal(t('audio.common.reset'),'Reset');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('audio','fr',AUDIO_MESSAGES_EN),false);
  assert.equal(translate('fr','audio.common.reset'),'Reset');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"audio.__proto__":"polluted"}');
  assert.equal(registerMessages('audio','en',hostile),false);
  assert.equal(registerMessages('audio','en',
    {'audio.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'audio.common.reset':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('audio','en',null),false);
  assert.equal(registerMessages('audio','en',[]),false);
  assert.equal(registerMessages('audio','en',{}),false);
  assert.equal(registerMessages('audio','en',
    {'audio.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('audio','en',
    {'audio.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('audio','en',
    {'audio.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('audio.common.reset'),'Reset','registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round18probe','en',{
    'round18probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round18probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round18probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round18probe','en',{
    'round18probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round18probe.items',{count:3}),'3 items');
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

test('round18 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-audio.js'),
    'audio catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/tools/audio.js'),
    'audio tool stays lazy');
  const audioGraph=staticGraph('js/tools/audio.js');
  assert.ok(audioGraph.includes('js/lib/i18n-audio.js'),
    'audio studio loads its catalogue');
  // Only audio.js imports the catalogue anywhere under js/.
  const importers=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')
        &&/(?:from|import)\s+'[^']*i18n-audio\.js'/.test(read(rel)))
        importers.push(rel);
    }
  };
  walk('js');
  assert.deepEqual(importers,['js/tools/audio.js']);
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
  const audioExtra=audioGraph.filter(f=>!homeJs.includes(f));
  assert.ok(audioExtra.reduce((a,f)=>a+gz(f),0)<=55_000,
    'audio lazy extra gz over 55000 budget');
});
