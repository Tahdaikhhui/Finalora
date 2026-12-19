// Round 22 worker A: Document Lab i18n extraction (mirrors the Round 17
// Caption / Round 18 Audio / Round 19 Delivery / Round 20 Video /
// Round 21 Image slices — the last studio). The catalogue is lazy
// (only document.js imports it), English is the only complete locale,
// and every document.* key the tool references must exist with exactly
// the placeholders its call sites pass. Exported report bodies, CSV
// headers, filenames and lib/analysis-document.js labels remain
// English — see the scope note in js/lib/i18n-document.js; the
// leftover-string scan below locks that boundary so new hard-coded UI
// copy cannot slip in unnoticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {DOCUMENT_MESSAGES_EN,registerDocumentMessages}
  from '../js/lib/i18n-document.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const documentSrc=read('js/tools/document.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('document.…') call in document.js with its top-level param
// names (balanced-brace scan; nested t() calls are separate matches).
function documentCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(document\.[\w.]+)'/g)){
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

test('round22 i18n: document catalogue complete, no orphans, placeholders exact',()=>{
  const calls=documentCalls(documentSrc);
  assert.ok(calls.length>=400,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(DOCUMENT_MESSAGES_EN));
  assert.ok(catalogue.size>=330,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced in document.js but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced in document.js');
  for(const [key,value] of Object.entries(DOCUMENT_MESSAGES_EN)){
    assert.match(key,/^document\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(DOCUMENT_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
  // Every D01-D12 tool plus the shared shell contributes keys.
  for(const group of ['common','d01','d02','d03','d04','d05','d06',
      'd07','d08','d09','d10','d11','d12'])
    assert.ok([...catalogue].some(k=>k.startsWith(`document.${group}.`)),
      `no document.${group}.* keys`);
});

test('round22 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('document.common.choosePdf'),'Choose a PDF');
  assert.equal(t('document.common.reset'),'Reset');
  assert.equal(t('document.d05.exportButton'),'Export organized PDF');
  assert.equal(t('document.common.errNotPdf',{name:'x.txt'}),
    '"x.txt" does not start with a PDF header — it is not a PDF '+
    '(or is badly damaged).');
  // Number params are locale-grouped; measured strings pass through
  // ungrouped so dimensions keep their exact measured formatting.
  assert.equal(t('document.common.hasPages',{name:'a.pdf',count:1000}),
    'a.pdf has 1,000 page(s).');
  assert.equal(t('document.common.dimensionsPt',
    {width:'595',height:'842'}),'595 × 842 pt');
  assert.equal(t('document.d03.planLine',
    {verdict:'Passed',parts:2,shown:'pages-1-2, page-3',unique:3,
     total:3,uncovered:'',duplicated:''}),
    'Verdict: Passed. 2 PDF(s) planned: pages-1-2, page-3. '+
    'Covers 3 of 3 page(s).');
  assert.equal(t('document.d02.summary',
    {count:2,pages:5,size:'1.2 MB',suffix:''}),
    '2 PDF(s) · 5 page(s) total · 1.2 MB');
  assert.equal(t('document.d10.progress',{done:3,total:7}),
    '3/7 complete');
  assert.equal(t('document.d10.checkFinalVersion'),
    'Final version confirmed (not a draft)');
  assert.equal(t('document.d12.sizeValue',{size:'10 KB',bytes:'10240'}),
    '10 KB (10240 bytes)');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','document.common.reset'),'Reset');
  assert.equal(translate('fr','document.no.such.key'),
    'document.no.such.key');
  assert.equal(t('document.common.hasPages',{}),
    '{name} has {count} page(s).');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round22 i18n: no leftover hard-coded UI strings in document.js',()=>{
  // Single-quoted multi-word literals left in the tool must be only
  // CSS classes or the documented English exclusions: exported
  // report/record bodies built in document.js (D09 tool field and
  // Markdown headings, D10 checklist tool field, D12 tool field and
  // Markdown file-facts heading).
  const allowed=new Set(['btn ghost','btn primary','btn small',
    'btn small ghost',
    'Finalora D09 Text Analysis',
    'Finalora D10 Document Publishing Checklist',
    'Finalora D12 Document Technical Report',
    '# Text analysis','## Most frequent words','## File facts']);
  const leftovers=[];
  for(const m of documentSrc.matchAll(/'([^'\\\n]{2,})'/g)){
    const v=m[1];
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!v.startsWith('document.')&&!allowed.has(v))leftovers.push(v);
  }
  assert.deepEqual(leftovers,[],
    'hard-coded multi-word strings outside the catalogue/export scope');
  // Template literals: static text around interpolations (filenames,
  // exported Markdown bodies) carries no multi-word UI copy beyond
  // the documented D09/D10/D11/D12 export-body lines.
  const templateAllowed=new Set([
    'Document Publishing Checklist\\nGenerated ${at}\\n\\nFiles:\\n',
    '# Document Publishing Checklist\\n\\nGenerated ${at}\\n\\n',
    '# Document inventory\\n\\nGenerated ${at} · ${sum.fileCount} file(s) · ',
    '- Reading time (≈200 wpm): ${s2.readingMinutes} min',
    '- Flesch Reading Ease (estimate): ${rep2.readability.readingEase} (${rep2.readability.band})',
    '- Flesch-Kincaid grade (estimate): ${rep2.readability.gradeLevel}',
    '- First page: ${detail.firstPagePoints.width} × ${detail.firstPagePoints.height} pt',
    '- Reading time (200 wpm): ${detail.textStatistics.readingMinutes} min',
    '- Speaking time (150 wpm): ${detail.textStatistics.speakingMinutes} min',
    '- Average word length: ${detail.textStatistics.avgWordLength}']);
  const templateLeftovers=[];
  for(const m of documentSrc.matchAll(/`([^`]*)`/g)){
    const v=m[1].replace(/\$\{[^}]*\}/g,' ');
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!templateAllowed.has(m[1]))templateLeftovers.push(m[1]);
  }
  assert.deepEqual(templateLeftovers,[],
    'hard-coded multi-word template text outside the catalogue');
  // Representative extracted UI copy must not reappear as literals.
  for(const needle of ['Choose a PDF','Processing locally…',
      'Save edited metadata & download PDF',
      'Merge in this order & download PDF','Split & download ZIP',
      'Extract & download PDF','Export organized PDF',
      'Create & download PDF','Render page','Export page images',
      'Export cancelled. Nothing was saved.',
      'Most frequent words','Pre-delivery checks',
      'No exact duplicates in this inventory.','Report ready.'])
    assert.ok(!documentSrc.includes(`'${needle}'`),
      `leftover literal: ${needle}`);
  // The catalogue header states the honest scope boundary.
  const catalogueSrc=read('js/lib/i18n-document.js');
  for(const needle of ['NOT covered, still English',
      'lib/analysis-document.js','CSV header rows',
      'download filenames','byte-identical','summarizeInventory',
      'lib/text.js'])
    assert.ok(catalogueSrc.includes(needle),
      `scope note missing: ${needle}`);
});

test('round22 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerDocumentMessages(),true);
  assert.equal(registerDocumentMessages(),true,
    'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('document','en',
    {'document.common.reset':'Hijacked'}),false);
  assert.equal(t('document.common.reset'),'Reset');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('document','fr',
    DOCUMENT_MESSAGES_EN),false);
  assert.equal(translate('fr','document.common.reset'),'Reset');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"document.__proto__":"polluted"}');
  assert.equal(registerMessages('document','en',hostile),false);
  assert.equal(registerMessages('document','en',
    {'document.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'document.common.reset':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('document','en',null),false);
  assert.equal(registerMessages('document','en',[]),false);
  assert.equal(registerMessages('document','en',{}),false);
  assert.equal(registerMessages('document','en',
    {'document.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('document','en',
    {'document.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('document','en',
    {'document.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('document.common.reset'),'Reset','registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round22probe','en',{
    'round22probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round22probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round22probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round22probe','en',{
    'round22probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round22probe.items',{count:3}),'3 items');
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

test('round22 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-document.js'),
    'document catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/tools/document.js'),
    'document tool stays lazy');
  const documentGraph=staticGraph('js/tools/document.js');
  assert.ok(documentGraph.includes('js/lib/i18n-document.js'),
    'document studio loads its catalogue');
  // Only document.js imports the catalogue anywhere under js/.
  const importers=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')
        &&/(?:from|import)\s+'[^']*i18n-document\.js'/.test(read(rel)))
        importers.push(rel);
    }
  };
  walk('js');
  assert.deepEqual(importers,['js/tools/document.js']);
  // Not precached (like the other studio catalogues): runtime-cached
  // after first use, so no SW precache listing is needed for it.
  assert.ok(!read('sw.js').includes('i18n-document'),
    'document catalogue stays out of the SW precache, like the others');
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
  const documentExtra=documentGraph.filter(f=>!homeJs.includes(f));
  assert.ok(documentExtra.reduce((a,f)=>a+gz(f),0)<=55_000,
    'document lazy extra gz over 55000 budget');
});
