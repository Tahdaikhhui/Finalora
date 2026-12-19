// Round 48 worker C: i18n completeness re-audit.
//
// Scan method: tokenise string/template literals (comments skipped,
// template interpolations collapsed to ${…}) in the five audited
// shell/passport files and flag "English-like" literals — anything
// containing whitespace plus letters, or a capitalised word. Every
// flagged literal must be in the exact allowlist below with a
// documented reason; anything new fails until it is either extracted
// into a catalogue or classified here. That is the guard against new
// hardcoded user-facing English in these files.
//
// Round 48 extraction (English byte-identical, behaviour identical):
// shared js/ui.js copy (validateFiles/dropNotice/filePicker defaults/
// progress/table-region/process-failed), the service-worker update
// notice and dock studio short names in js/app.js (previously derived
// by stripping English " Studio"/" Lab" suffixes), and the studio
// tools heading in js/pages.js. All 23 keys went into the shell
// catalogue (js/lib/i18n.js) because every consumer is on the
// homepage graph; homepage JS stays within the 54,000 gz budget.
// Shell 520 -> 543 keys; total bn inventory 3,467 -> 3,490.
//
// Not audited here (documented remainder, other ownership): export
// report/record bodies and analysis verdict/reason strings in
// js/tools/* and js/lib/*analysis* (see each studio catalogue header),
// preset/check-label data in lib/presets.js, and error copy produced
// by lib/store.js, js/worker.js and friends that reaches the UI only
// through {error} placeholders. English remains the only complete,
// selectable locale; no translation is faked.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {MESSAGES,LOCALES,t} from '../js/lib/i18n.js';
import {validateFiles,dropNotice} from '../js/ui.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');

// --- Literal scanner (comments skipped; ${…} collapses interpolation)
function literals(src){
  const out=[];let i=0;
  const adv=n=>{i+=n;};
  while(i<src.length){
    const c=src[i],d=src[i+1];
    if(c==='/'&&d==='/'){while(i<src.length&&src[i]!=='\n')i++;continue;}
    if(c==='/'&&d==='*'){adv(2);
      while(i<src.length&&!(src[i]==='*'&&src[i+1]==='/'))adv(1);
      adv(2);continue;}
    if(c==="'"||c==='"'||c==='`'){
      const q=c;let s='';adv(1);
      while(i<src.length){
        const ch=src[i];
        if(ch==='\\'){s+=src.slice(i,i+2);adv(2);continue;}
        if(q==='`'&&ch==='$'&&src[i+1]==='{'){s+='${…}';let depth=0;
          while(i<src.length){const x=src[i];
            if(x==='{')depth++;
            if(x==='}'){depth--;adv(1);if(!depth)break;continue;}
            adv(1);}
          continue;}
        if(ch===q){adv(1);break;}
        if(ch==='\n'&&q!=='`')break;
        s+=ch;adv(1);
      }
      out.push(s);continue;
    }
    adv(1);
  }
  return out;
}
const englishLike=s=>{
  const text=s.replace(/\$\{…\}/g,' ').trim();
  if(text.length<3||!/[A-Za-z]{2,}/.test(text))return false;
  return /\s/.test(text)||/^[A-Z][a-z]{2,}[.!?:…]?$/.test(text);
};

// Exact allowlist, by file. Rationale groups:
// (b) legitimately hardcoded: CSS class lists / selectors / inline
//     style, media queries, KeyboardEvent.key values, command-centre
//     search-synonym haystacks (never displayed), a dynamic catalogue
//     key template, and the 'Loading…' fallback that only renders if
//     the catalogue key itself is missing (value mirrors the key).
// (c) documented exceptions (i18n-passport.js header): check-state
//     record values displayed as-is, and backup/snapshot `note`
//     fields inside exported records.
const ALLOW={
  // Round 56 pin update: command haystacks/key names moved with the
  // command center to js/command-center.js; settings/favorites/
  // recent class literals to js/pages-secondary.js. Same strings,
  // same rationale; both lazy chunks are now audited too.
  'js/app.js':[
    '(prefers-color-scheme: dark)','(prefers-reduced-motion: reduce)',
    'studio.${…}.short','Home','End','Escape', // KeyboardEvent.key (R60)
    'btn ghost','btn primary','skeleton-bar w60',
    'skeleton-bar w40','page-section related-tools','.top-nav a',
    'status info toast', // Round 61: toast layout moved to CSS
    'Loading…', // fallback mirroring common.loading, key-missing only
  ],
  'js/command-center.js':[
    // command search synonyms (haystacks, not display text)
    'passport publish check quality','workspace project',
    'all tools search browse','favorites starred pinned',
    'recent history','projects backup import export',
    'settings preferences data',
    'help documentation support guide guides troubleshooting',
    'create new project passport start','home start finalora',
    'about finalora principles editions community',
    'privacy policy local storage tracking uploads data',
    'terms use warranty acceptable use',
    'accessibility wcag keyboard screen reader barrier',
    'open source documentation repository licence license architecture',
    'changelog releases versions updates history',
    'roadmap future plans editions languages',
    'theme dark light auto appearance',
    'reduce motion animation accessibility',
    'btn small','Enter','Home','End','Backspace',
  ],
  'js/ui.js':['btn primary'],
  'js/pages.js':[
    'hint preset-version','btn small','btn small ghost',
    'hero-layer layer-','btn primary big','btn big','btn primary',
    'studio-icon large','btn primary small','status warn',
    '(hover:hover) and (prefers-reduced-motion:no-preference)',
  ],
  'js/pages-secondary.js':[
    'btn primary small','btn small ghost','status warn','btn small',
  ],
  'js/pages-longform.js':[],
  'js/passport.js':[
    // exported backup/snapshot record note fields (documented)
    'Check states are reset on import; re-run checks after restoring. ',
    'Folders/tags are applied only to the imported projects.',
    'OPFS snapshot (backup v3). Check states are reset on restore; ',
    'folders/tags are applied only to the restored copies.',
    // check-state record values, displayed as-is (documented)
    'Passed','Failed','Warning','Unsupported','Not tested',
    'Not applicable',
    'badge state-','btn small','btn small ghost','btn primary',
    'btn ghost','controls asset-row','2px solid var(--accent-text)',
    'Enter',
  ],
};

test('round48 scan: no hardcoded English beyond the allowlist',()=>{
  for(const [file,allowed] of Object.entries(ALLOW)){
    const flagged=[...new Set(literals(read(file)).filter(englishLike))];
    const unexpected=flagged.filter(s=>!allowed.includes(s));
    assert.deepEqual(unexpected,[],
      `${file}: extract into a catalogue or classify in ALLOW`);
    // Allowlist stays honest: no stale entries for removed strings.
    const stale=allowed.filter(s=>!flagged.includes(s));
    assert.deepEqual(stale,[],`${file}: stale allowlist entries`);
  }
});

test('round48 extraction: English byte-identical via catalogue',()=>{
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete/selectable locale');
  assert.equal(Object.keys(MESSAGES.en).length,549,
    'shell 543 + 6 Round-55 offline/slow-load/load-failed keys');
  // ui.js consumers resolve through t() with unchanged wording.
  assert.throws(()=>validateFiles([]),
    /^Error: Choose at least one file first\.$/);
  assert.throws(()=>validateFiles([{name:'a.png',size:0}]),
    /"a\.png" is empty \(0 bytes\) — choose a file with content/);
  assert.throws(()=>validateFiles(
    [{name:'a.png',size:6*1024*1024,type:'image/png'}],{limitMB:5}),
    /"a\.png" is 6\.0 MB — over this tool's 5 MB local-processing limit/);
  assert.throws(()=>validateFiles(
    [{name:'a.txt',size:10,type:'text/plain'}],{accept:'image/png'}),
    /does not match this tool's accepted formats \(image\/png\)/);
  assert.match(dropNotice(0,false),/That drop contained no file/);
  assert.equal(dropNotice(3,false),
    'This tool takes one file, so only the first of 3 dropped files '+
    'was used. Drop the others one at a time.');
  assert.equal(dropNotice(1,false),null);
  assert.equal(t('ui.chooseFile'),'Choose file');
  assert.equal(t('ui.progressLabel'),'Processing progress');
  assert.equal(t('ui.dragHint'),
    'or drag & drop here · processed on this device');
  assert.equal(t('ui.dragHintWithLimit',{limit:'5 MB'}),
    'or drag & drop here · max 5 MB per file · processed on this device');
  // Round 55: amended copy adds recovery step + no-upload honesty.
  assert.equal(t('ui.fileProcessFailed',{error:'boom'}),
    'That file could not be processed: boom — check the file, then '+
    'choose it again. Nothing was uploaded.');
  assert.equal(t('ui.tableRegion',{names:'Name, Size'}),'Table: Name, Size');
  assert.equal(t('ui.table'),'Table');
  // app.js / pages.js consumers.
  assert.equal(t('update.ready'),
    'A new version of Finalora is ready. Reloading keeps your local '+
    'projects and settings; finish any unsaved tool work first.');
  assert.equal(t('update.reloadNow'),'Reload now');
  assert.equal(t('update.later'),'Later');
  assert.equal(t('studio.toolsHeading',{studio:'Video Lab'}),
    'Video Lab tools');
  for(const [id,short] of [['video','Video'],['image','Image'],
      ['audio','Audio'],['caption','Caption'],['document','Document'],
      ['delivery','Delivery']])
    assert.equal(t(`studio.${id}.short`),short,id);
  // The old literals are gone from the audited sources.
  for(const needle of ['A new version of Finalora is ready',
      "'Reload now'","replace(' Studio'","name+' tools'"])
    assert.ok(!read('js/app.js').includes(needle)
      &&!read('js/pages.js').includes(needle),needle);
  for(const needle of ['Choose at least one file first',
      'That drop contained no file',"'Choose file'",
      "'Processing progress'",'or drag & drop here'])
    assert.ok(!read('js/ui.js').includes(needle),needle);
});

test('round48 catalogues: no duplicates, keys used, placeholders sane',()=>{
  const files=['js/lib/i18n.js','js/lib/i18n-video.js',
    'js/lib/i18n-image.js','js/lib/i18n-audio.js',
    'js/lib/i18n-caption.js','js/lib/i18n-document.js',
    'js/lib/i18n-delivery.js','js/lib/i18n-passport.js',
    'js/lib/i18n-longform.js'];
  let total=0;
  for(const f of files){
    const keys=[...read(f).matchAll(/^\s*'([A-Za-z][\w.-]*)':/gm)]
      .map(m=>m[1]);
    assert.equal(new Set(keys).size,keys.length,`${f}: duplicate keys`);
    total+=keys.length;
  }
  // Round 52 pin update: +2 keys (passport.sources.limitReached,
  // caption.c09.translateEditedPart); bn inventory 3,490 -> 3,492.
  // Round 55: +6 shell keys (dismiss/loadingSlow/net.offline/
  // net.online/router.loadFailed/locale.loadFailed) -> 3,498.
  // Round 64: +83 feature keys (audio +40 A01/A07, video +15 V01,
  // delivery +28 E09 provenance) -> 3,581.
  assert.equal(total,3668,'bn inventory 3,604 + 64 Round-68 playground keys');
  // Every shell key is referenced literally in shipped JS/HTML, or is
  // a registry-dynamic studio/tool key (lib/registry.js builds
  // studio.<id>.<field> / tool.<ID>.<field>; app.js builds
  // studio.<id>.short for the dock).
  const walk=d=>readdirSync(resolve(root,d),{withFileTypes:true})
    .flatMap(e=>e.isDirectory()?walk(`${d}/${e.name}`)
      :e.name.endsWith('.js')?[`${d}/${e.name}`]:[]);
  const shipped=[...walk('js').filter(f=>!/i18n/.test(f)),'index.html']
    .map(read).join('\n');
  const dynamic=/^(studio|tool)\.[\w-]+\.(name|tag|material|desc|formats|short)$/;
  const orphans=Object.keys(MESSAGES.en)
    .filter(k=>!shipped.includes(k)&&!dynamic.test(k));
  assert.deepEqual(orphans,[],'shell keys used or registry-dynamic');
  // Plural forms share placeholders; no value is blank.
  const ph=s=>[...String(s).matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();
  for(const [key,value] of Object.entries(MESSAGES.en)){
    if(typeof value==='string')assert.ok(value.trim(),key);
    else for(const form of Object.values(value))
      assert.deepEqual(ph(form),ph(value.other),key);
  }
});

test('round48 budget: homepage JS within 54,000 gz, tools lazy',()=>{
  const seen=new Set(),queue=[resolve(root,'js/app.js')];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  const homeJs=[...seen].map(f=>relative(root,f));
  assert.ok(!homeJs.some(f=>f.startsWith('js/tools/')),'tools stay lazy');
  assert.ok(homeJs.includes('js/lib/i18n.js'),'shell catalogue on graph');
  const gz=homeJs.reduce((a,f)=>a+gzipSync(readFileSync(resolve(root,f))).length,0);
  assert.ok(gz<=54_000,`homepage JS gz ${gz} > 54000 budget`);
});
