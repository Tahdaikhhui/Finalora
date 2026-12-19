// Round 23 worker A: Publishing Passport + Projects/Workspace i18n
// extraction (mirrors the Round 17-22 studio slices — the last big
// surface). The catalogue is lazy (passport.js statically imports it
// and passport.js is dynamically imported per route; workspacePage in
// pages.js dynamically imports it so the homepage graph never pays),
// English is the only complete locale, and every passport.* key the
// Passport/Projects/Workspace UI references must exist with exactly
// the placeholders its call sites pass. Exported report bodies, CSV
// headers, filenames and lib/presets.js check labels remain English —
// see the scope note in js/lib/i18n-passport.js; the leftover-string
// scan below locks that boundary so new hard-coded UI copy cannot
// slip in unnoticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {PASSPORT_MESSAGES_EN,registerPassportMessages}
  from '../js/lib/i18n-passport.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const passportSrc=read('js/passport.js');
// Round 44 pin update: export builders moved to
// js/lib/passport-exports.js (lazy split); its t() calls (the
// pdfProjectRequired error) are scanned too so no catalogue key
// becomes an orphan. The leftover-string scan below still splits
// passport.js at its Exports marker; the builders' English export
// bodies remain the documented exclusion, now in that module.
const passportExportsSrc=read('js/lib/passport-exports.js');
// Round 45 pin update: asset inspection moved to
// js/lib/passport-inspect.js (lazy split); its t() calls
// (passport.inspect.*) are scanned too, same reason as above.
const passportInspectSrc=read('js/lib/passport-inspect.js');
const pagesSrc=read('js/pages.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('passport.…') call (incl. the one ternary-key call in
// thumbnailDetail) with its top-level param names (balanced-brace
// scan; nested t() calls are separate matches).
function passportCalls(src){
  const calls=[];
  const re=/\bt\((?:[^'()]*\?)?'(passport\.[\w.]+)'(?:\s*:\s*'(passport\.[\w.]+)')?/g;
  for(const m of src.matchAll(re)){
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
    if(m[2])calls.push({key:m[2],params});
  }
  return calls;
}

test('round23 i18n: passport catalogue complete, no orphans, placeholders exact',()=>{
  const calls=[...passportCalls(passportSrc),...passportCalls(pagesSrc),
    ...passportCalls(passportExportsSrc),
    ...passportCalls(passportInspectSrc)];
  assert.ok(calls.length>=540,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(PASSPORT_MESSAGES_EN));
  assert.ok(catalogue.size>=500,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced');
  for(const [key,value] of Object.entries(PASSPORT_MESSAGES_EN)){
    assert.match(key,/^passport\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(PASSPORT_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
  // Every surface contributes keys: page/card/assets/checks/export/
  // projects/snapshots/workspace plus the pure-logic groups.
  for(const group of ['common','limitations','normalize','warnings',
      'thumbnail','facts','opt','completeness','checks','import',
      'inspect','persist','checklist','deleted','page','card',
      'assets','sources','metadata','checkRun','export','history',
      'organize','projects','snapshots','workspace'])
    assert.ok([...catalogue].some(k=>k.startsWith(`passport.${group}.`)),
      `no passport.${group}.* keys`);
});

test('round23 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('passport.common.publishingPassport'),
    'Publishing Passport');
  assert.equal(t('passport.common.displayLabel',
    {displayName:'Hero',name:'hero-final.png'}),
    'Hero (display name; original filename: hero-final.png)');
  assert.equal(t('passport.page.createProject'),'Create project');
  assert.equal(t('passport.assets.moveUp'),'Move up');
  assert.equal(t('passport.projects.heading'),'Projects');
  assert.equal(t('passport.workspace.openInPassport'),'Open in Passport');
  assert.equal(t('passport.deleted.heading'),'Deleted projects (undo)');
  assert.equal(t('passport.checks.noAssetsYet'),'No assets yet.');
  assert.equal(t('passport.checks.hashAll',{count:3}),
    'SHA-256 recorded for all 3 asset(s).');
  // Number params are locale-grouped; measured strings pass through
  // ungrouped so dimensions keep their exact measured formatting.
  assert.equal(t('passport.completeness.inventoryDetail',{count:1000}),
    '1,000 asset(s) recorded.');
  assert.equal(t('passport.thumbnail.notGuidanceSize',
    {width:'1920',height:'1080'}),
    '1920×1080 is not the 1280×720 guidance size');
  assert.equal(t('passport.assets.alreadyAtPosition',
    {label:'a.png',position:2,total:5}),
    '"a.png" is already at position 2 of 5. Nothing changed; '+
    'check results were kept.');
  assert.equal(t('passport.projects.confirmImport',
    {verb:'Import',count:2,from:'',renamed:'',checksReset:'',
     organize:'; the backup includes no folder/tag entries'}),
    'Import 2 project(s)? Existing projects are not overwritten'+
    '; the backup includes no folder/tag entries.');
  assert.equal(t('passport.limitations.technicalOnly'),
    'Technical preparation record only. No guarantee of copyright '+
    'compliance, monetisation approval, authenticity or platform '+
    'acceptance.');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','passport.page.createProject'),
    'Create project');
  assert.equal(translate('fr','passport.no.such.key'),
    'passport.no.such.key');
  assert.equal(t('passport.checks.hashAll',{}),
    'SHA-256 recorded for all {count} asset(s).');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round23 i18n: no leftover hard-coded UI strings in passport.js/pages.js',()=>{
  // The export builders (CSV/README/manifest/HTML/PDF bodies) are the
  // documented English exclusion: scan everything outside that region.
  const exportStart=passportSrc.indexOf('// ---------- Exports');
  const exportEnd=passportSrc.indexOf('// ---------- Import');
  assert.ok(exportStart>0&&exportEnd>exportStart,'export region found');
  const uiSrc=passportSrc.slice(0,exportStart)+passportSrc.slice(exportEnd);
  // Single-quoted multi-word literals left in the UI/pure logic must
  // be only CSS classes, check-state values, the drag outline style,
  // or the documented English exclusions: backup/snapshot note fields
  // (export bodies, not displayed).
  const allowed=new Set(['btn ghost','btn primary','btn small',
    'btn small ghost','controls asset-row','badge state-',
    '2px solid var(--accent-text)','Not tested','Not applicable',
    'Check states are reset on import; re-run checks after restoring. ',
    'Folders/tags are applied only to the imported projects.',
    'OPFS snapshot (backup v3). Check states are reset on restore; ',
    'folders/tags are applied only to the restored copies.']);
  const leftovers=[];
  for(const m of uiSrc.matchAll(/'([^'\\\n]{2,})'/g)){
    const v=m[1];
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!v.startsWith('passport.')&&!allowed.has(v))leftovers.push(v);
  }
  assert.deepEqual(leftovers,[],
    'hard-coded multi-word strings outside the catalogue/export scope');
  // Template literals outside the export builders carry no multi-word
  // UI copy (filenames/ids only).
  const templateLeftovers=[];
  for(const m of uiSrc.matchAll(/`([^`]*)`/g)){
    const v=m[1].replace(/\$\{[^}]*\}/g,' ');
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v))templateLeftovers.push(m[1]);
  }
  assert.deepEqual(templateLeftovers,[],
    'hard-coded multi-word template text outside the catalogue');
  // Representative extracted UI copy must not reappear as literals.
  for(const needle of ['Create project','Run passport checks',
      'Asset inventory','Deleted projects (undo)','Export PDF report',
      'No assets yet.','Checklist is empty.','Move up',
      'Import optimization records from Image Studio',
      'Browser snapshots (OPFS)','No projects yet',
      'Open in Passport','Projects could not be loaded'])
    assert.ok(!uiSrc.includes(`'${needle}'`)
      &&!pagesSrc.includes(`'${needle}'`),
      `leftover literal: ${needle}`);
  // The catalogue header states the honest scope boundary.
  const catalogueSrc=read('js/lib/i18n-passport.js');
  for(const needle of ['NOT covered, still English',
      'buildReportHtml','buildPassportPdf','CSV header rows',
      'download filenames','byte-identical','lib/presets.js',
      'lib/project-organize.js','dual-use'])
    assert.ok(catalogueSrc.includes(needle),
      `scope note missing: ${needle}`);
});

test('round23 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerPassportMessages(),true);
  assert.equal(registerPassportMessages(),true,
    'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('passport','en',
    {'passport.page.createProject':'Hijacked'}),false);
  assert.equal(t('passport.page.createProject'),'Create project');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('passport','fr',
    PASSPORT_MESSAGES_EN),false);
  assert.equal(translate('fr','passport.page.createProject'),
    'Create project');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"passport.__proto__":"polluted"}');
  assert.equal(registerMessages('passport','en',hostile),false);
  assert.equal(registerMessages('passport','en',
    {'passport.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'passport.page.createProject':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('passport','en',null),false);
  assert.equal(registerMessages('passport','en',[]),false);
  assert.equal(registerMessages('passport','en',{}),false);
  assert.equal(registerMessages('passport','en',
    {'passport.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('passport','en',
    {'passport.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('passport','en',
    {'passport.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('passport.page.createProject'),'Create project',
    'registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round23probe','en',{
    'round23probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round23probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round23probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round23probe','en',{
    'round23probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round23probe.items',{count:3}),'3 items');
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

test('round23 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-passport.js'),
    'passport catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/passport.js'),
    'passport module stays lazy');
  const passportGraph=staticGraph('js/passport.js');
  assert.ok(passportGraph.includes('js/lib/i18n-passport.js'),
    'passport module loads its catalogue');
  // Only passport.js statically imports the catalogue anywhere under
  // js/; pages.js (homepage graph) reaches it only via the dynamic
  // import inside workspacePage.
  const staticImporters=[],dynamicImporters=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')){
        const src=read(rel);
        if(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'[^']*i18n-passport\.js'/m
          .test(src))staticImporters.push(rel);
        if(/import\('[^']*i18n-passport\.js'\)/.test(src))
          dynamicImporters.push(rel);
      }
    }
  };
  walk('js');
  assert.deepEqual(staticImporters,['js/passport.js']);
  assert.deepEqual(dynamicImporters,['js/pages.js']);
  assert.ok(pagesSrc.includes("await import('./lib/i18n-passport.js')"),
    'workspacePage dynamically imports the catalogue');
  // Not precached (like the studio catalogues): runtime-cached after
  // first use, so no SW precache listing is needed for it.
  assert.ok(!read('sw.js').includes('i18n-passport'),
    'passport catalogue stays out of the SW precache, like the others');
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
  const passportExtra=passportGraph.filter(f=>!homeJs.includes(f));
  // Round 33 re-baseline: lib/text.js (3,451 gz) moved from the
  // homepage graph to lazy-only, so this extra (passport minus
  // homepage) grows by that accounting shift alone; route bytes
  // are unchanged. Cap raised by the shift, slack preserved
  // (90,647/92,000 before, 94,098/95,500 after).
  // Round 38 re-baseline: GB streaming (hash/zip/batch) + audit wiring
  // grew the passport graph; cap 95,500 -> 98,500, slack preserved
  // (~97,159 measured at re-baseline).
  // Round 39 re-baseline: per-kind gating + hash cancel/progress +
  // PDF transliteration grew the graph; cap 98,500 -> 101,000, slack
  // preserved (~99,876 measured at re-baseline).
  // Round 42 re-baseline: hostile-audit pass 4 guards (asset-add
  // concurrency, cancel-during-decode, decode timeout, double-submit)
  // grew the passport graph; cap 101,000 -> 102,500, slack preserved
  // (101,656 measured at re-baseline).
  assert.ok(passportExtra.reduce((a,f)=>a+gz(f),0)<=102_500,
    'passport lazy extra gz over 102500 re-baselined budget');
});
