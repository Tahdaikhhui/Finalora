// Round 24 worker A: long-form pages i18n extraction (mirrors the
// Round 17-23 slices — the last unextracted surface). Help/About/
// Privacy/Terms/Accessibility/Open-source/Changelog/Roadmap strings
// live in lazy js/lib/i18n-longform.js, statically imported only by
// js/pages-longform.js, which app.js dynamically imports on those
// routes — zero homepage cost. English is the only complete locale.
// Help items embedding links are whole-sentence keys with named link
// placeholders rendered by rich(); placeholder parity below locks the
// node names each call site passes to the placeholders its catalogue
// sentence declares. Document titles/meta descriptions stay in the
// shell catalogue (title.*/desc.*) — see the scope note in
// js/lib/i18n-longform.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {LONGFORM_MESSAGES_EN,registerLongformMessages}
  from '../js/lib/i18n-longform.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
const longformSrc=read('js/pages-longform.js');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('longform.…') call (no params: these pages interpolate no
// values) and every rich('longform.…',{name:node,…}) call with its
// top-level node names (balanced-brace scan; nested t() calls inside
// the node expressions are separate matches).
function longformCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(longform\.[\w.]+)'\)/g))
    calls.push({key:m[1],params:[],rich:false});
  for(const m of src.matchAll(/\brich\('(longform\.[\w.]+)',\s*\{/g)){
    let i=m.index+m[0].length-1,depth=0,body='',quote=null;
    for(;i<src.length;i++){
      const c=src[i];
      if(quote){body+=c;if(c===quote&&src[i-1]!=='\\')quote=null;continue;}
      if(c==="'"||c==='"'||c==='`'){quote=c;body+=c;continue;}
      if(c==='{')depth++;
      if(c==='}'&&--depth===0){body+=c;break;}
      body+=c;
    }
    let d=0,part='';
    const parts=[];
    for(const c of body.slice(1,-1)){
      if(c==='{'||c==='('||c==='[')d++;
      if(c==='}'||c===')'||c===']')d--;
      if(c===','&&d===0){parts.push(part);part='';}else part+=c;
    }
    if(part.trim())parts.push(part);
    calls.push({key:m[1],rich:true,
      params:parts.map(p=>p.split(':')[0].trim()).filter(Boolean).sort()});
  }
  return calls;
}

test('round24 i18n: longform catalogue complete, no orphans, placeholders exact',()=>{
  const calls=longformCalls(longformSrc);
  assert.equal(calls.filter(c=>!c.rich).length,219,'t() call sites'); // Round 38: +4 Phase H
  assert.equal(calls.filter(c=>c.rich).length,24,'rich() call sites');
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(LONGFORM_MESSAGES_EN));
  assert.equal(catalogue.size,242,'catalogue key count'); // Round 38: +4 Phase H
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced');
  for(const [key,value] of Object.entries(LONGFORM_MESSAGES_EN)){
    assert.match(key,/^longform\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder parity: rich() node names exactly match the sentence's
  // placeholders; plain t() strings declare none.
  for(const {key,params,rich} of calls)
    assert.deepEqual(params,placeholders(LONGFORM_MESSAGES_EN[key]),
      `${key} call-site ${rich?'link nodes':'params'} vs placeholders`);
  // Every page contributes keys; Help carries all 75 tool labels.
  for(const page of ['help','about','privacy','terms','accessibility',
      'openSource','changelog','roadmap'])
    assert.ok([...catalogue].some(k=>k.startsWith(`longform.${page}.`)),
      `no longform.${page}.* keys`);
  assert.equal([...catalogue]
    .filter(k=>k.startsWith('longform.help.tools.')).length,75,
    'one Help label per tool');
  assert.equal([...catalogue]
    .filter(k=>k.startsWith('longform.help.link.')).length,3,
    'Help inline link labels');
});

test('round24 i18n: English wording byte-identical spot-checks',()=>{
  // Page headings (h1s; document titles remain title.* in i18n.js).
  assert.equal(t('longform.help.title'),'Help Center');
  assert.equal(t('longform.about.title'),'About Finalora');
  assert.equal(t('longform.privacy.title'),'Privacy Policy');
  assert.equal(t('longform.terms.title'),'Terms of Use');
  assert.equal(t('longform.accessibility.title'),'Accessibility');
  assert.equal(t('longform.openSource.title'),'Open-source documentation');
  assert.equal(t('longform.changelog.title'),'Changelog');
  assert.equal(t('longform.roadmap.title'),'Roadmap');
  // Whole-sentence rich keys reassemble to the original sentences.
  assert.equal(t('longform.help.gettingStarted.item1',
    {allTools:'all 75 tools'}),
    'Pick a studio from the Creative Command Dock, browse all 75 tools, '+
    'or press Ctrl/Cmd+K and search by task, format or tool code '+
    '(try V06 or A11) — the command center also finds studios, recent '+
    'and favorite tools, documentation pages, theme/motion actions and '+
    '“Create a project”.');
  assert.equal(t('longform.help.videoLabGuide.item1',
    {v01:'V01 Metadata Inspector',v02:'V02 Resolution Analyzer',
     v03:'V03 Aspect Ratio Checker',
     v04:'V04 Publishing Specification Checker'}),
    'Inspect first: V01 Metadata Inspector, V02 Resolution Analyzer, '+
    'V03 Aspect Ratio Checker and V04 Publishing Specification '+
    'Checker. Codec and frame rate are not exposed by browser APIs '+
    'and are never guessed.');
  assert.equal(t('longform.help.link.publishingPassport'),
    'Publishing Passport');
  assert.equal(t('longform.help.link.projectsBackups'),
    'Projects & backups');
  assert.equal('V06 '+t('longform.help.tools.v06'),
    'V06 Frame Thumbnail Exporter');
  assert.equal('E02 '+t('longform.help.tools.e02'),
    'E02 Readable Filename Generator');
  // One verbatim string per remaining page/section type.
  assert.equal(t('longform.help.troubleshooting.item1'),
    '“Could not decode” — your browser cannot decode that file. Try '+
    'MP4 (H.264) or WebM for video. Finalora will not guess at '+
    'unreadable files.');
  assert.equal(t('longform.about.intro'),
    'Finalora — Create. Refine. Deliver. — is a privacy-first digital '+
    'content preparation, quality control and professional delivery '+
    'workspace for creators, freelancers, professionals and '+
    'organizations.');
  assert.equal(t('longform.about.principles.item1'),
    'Exceptional originality');
  assert.equal(t('longform.privacy.whatWeNeverClaim.body'),
    'Hashes and source registers do not prove ownership. The '+
    'Publishing Passport does not guarantee copyright compliance, '+
    'monetisation, authenticity or platform acceptance.');
  assert.equal(t('longform.terms.acceptableUse.item2'),
    'Watermarks, hashes and registers are records, not legal proof.');
  assert.equal(t('longform.accessibility.outro'),
    'Found a barrier? The Help Center explains workarounds; '+
    'accessibility fixes are treated as defects, not enhancements.');
  // Round 57 re-sync: item12 now names all 23 repository documents.
  assert.ok(t('longform.openSource.repositoryDocuments.item12')
    .startsWith('docs/COMPLIANCE.md — directive compliance map '+
    '(§§11–23) with honest partials; also CHANGELOG.md'));
  assert.equal(t('longform.changelog.v110Unreleased.heading'),
    '1.1.x — live through Round 72; Round 73 pending deployment'); // Round 73 re-sync
  assert.equal(t('longform.changelog.v100.heading'),
    '1.0.0 — 2026-12-18');
  assert.equal(t('longform.roadmap.phaseA.heading'),
    'Phase A — Visual/browser QA closure + CI activation (next)');
  assert.equal(t('longform.roadmap.explicitlyNotPlanned.heading'),
    'Explicitly not planned');
  assert.match(t('longform.roadmap.phaseD.item2'),/−22\.993 LUFS/);
  // Missing locale falls back to English; missing key returns the key;
  // missing link placeholder stays visible. Never blank, never fake.
  assert.equal(translate('fr','longform.help.title'),'Help Center');
  assert.equal(translate('fr','longform.no.such.key'),
    'longform.no.such.key');
  assert.match(t('longform.help.gettingStarted.item1',{}),/\{allTools\}/);
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round24 i18n: no leftover hard-coded UI strings in pages-longform.js',()=>{
  // Single-quoted multi-word literals must be none: remaining literals
  // are keys, hrefs, tool ids, tag/class names (data, not copy).
  const leftovers=[];
  for(const m of longformSrc.matchAll(/'([^'\\\n]{2,})'/g)){
    const v=m[1];
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!v.startsWith('longform.'))leftovers.push(v);
  }
  assert.deepEqual(leftovers,[],
    'hard-coded multi-word strings outside the catalogue');
  // Template literals carry no multi-word UI copy (href/id assembly).
  const templateLeftovers=[];
  for(const m of longformSrc.matchAll(/`([^`]*)`/g)){
    const v=m[1].replace(/\$\{[^}]*\}/g,' ');
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v))templateLeftovers.push(m[1]);
  }
  assert.deepEqual(templateLeftovers,[],
    'hard-coded multi-word template text outside the catalogue');
  // Representative extracted copy must not reappear as literals here,
  // and must live in the catalogue instead.
  const catalogueSrc=read('js/lib/i18n-longform.js');
  for(const needle of ['Help Center','Getting started','Limits & formats',
      'Publishing Passport workflow','Example workflows',
      'Troubleshooting','About Finalora','Privacy Policy','Terms of Use',
      'Known gaps','Repository documents','Licence status',
      'Explicitly not planned','Metadata Inspector',
      'all 75 tools','Projects & backups'])
    assert.ok(!longformSrc.includes(`'${needle}'`)
      &&catalogueSrc.includes(needle),
      `leftover/missing literal: ${needle}`);
  // The catalogue header states the honest scope boundary.
  for(const needle of ['title.* / desc.*','byte-identical',
      'Extraction is not','no second locale exists yet',
      'NOT in','service-worker precache','whole-sentence'])
    assert.ok(catalogueSrc.includes(needle),
      `scope note missing: ${needle}`);
});

test('round24 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerLongformMessages(),true);
  assert.equal(registerLongformMessages(),true,
    'identical re-register is a no-op');
  assert.equal(registerMessages('longform','en',
    {'longform.help.title':'Hijacked'}),false);
  assert.equal(t('longform.help.title'),'Help Center');
  // Complete-locale gate: no fake/partial language can register.
  assert.equal(registerMessages('longform','fr',
    LONGFORM_MESSAGES_EN),false);
  assert.equal(translate('fr','longform.help.title'),'Help Center');
  const hostile=JSON.parse('{"longform.__proto__":"polluted"}');
  assert.equal(registerMessages('longform','en',hostile),false);
  assert.equal(registerMessages('longform','en',
    {'longform.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'longform.help.title':'wrong namespace'}),false);
  assert.equal(registerMessages('longform','en',null),false);
  assert.equal(registerMessages('longform','en',{}),false);
  assert.equal(registerMessages('longform','en',
    {'longform.x.y':''}),false,'blank message refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('longform.help.title'),'Help Center','registry intact');
});

test('round24 i18n: pages render whole, links intact, no placeholder remnants',async()=>{
  class Node{
    constructor(tag){this.tagName=tag.toUpperCase();this.nodeType=1;
      this.children=[];this.attrs={};}
    set className(v){this.attrs.class=v;}
    setAttribute(k,v){this.attrs[k]=String(v);}
    append(...kids){for(const k of kids)this.children.push(k);}
  }
  globalThis.document={
    createElement:tag=>new Node(tag),
    createTextNode:text=>({nodeType:3,text:String(text)}),
  };
  const mod=await import('../js/pages-longform.js');
  const textOf=n=>n.nodeType===3?n.text:n.children.map(textOf).join('');
  const findAll=(n,tag,out=[])=>{if(n.nodeType===1){
    if(n.tagName===tag)out.push(n);
    for(const c of n.children)findAll(c,tag,out);}return out;};
  const expected={helpPage:['Help Center',11],aboutPage:['About Finalora',2],
    privacyPage:['Privacy Policy',3],termsPage:['Terms of Use',2],
    accessibilityPage:['Accessibility',1],
    openSourcePage:['Open-source documentation',2],
    changelogPage:['Changelog',2],roadmapPage:['Roadmap',9]};
  for(const [fn,[title,h2s]] of Object.entries(expected)){
    const root=new Node('main');mod[fn](root);
    const h1=findAll(root,'H1');
    assert.equal(h1.length,1,fn+' exactly one h1');
    assert.equal(textOf(h1[0]),title,fn+' h1');
    assert.equal(findAll(root,'H2').length,h2s,fn+' section count');
    const text=textOf(root);
    assert.ok(!/[{}]/.test(text),fn+' no placeholder remnants');
    assert.ok(!text.includes('\u0001')&&!text.includes('\u0002'),
      fn+' no rich() sentinels leak');
    // Fresh nodes per render: a second render is identical text.
    const root2=new Node('main');mod[fn](root2);
    assert.equal(textOf(root2),text,fn+' re-render identical');
  }
  // Help links: 75 tool links (each tool once) + 4 inline page links.
  const help=new Node('main');mod.helpPage(help);
  const anchors=findAll(help,'A');
  assert.equal(anchors.length,79,'Help anchor count');
  const toolHrefs=anchors.map(a=>a.attrs.href)
    .filter(h=>h.startsWith('#/tool/'));
  assert.equal(toolHrefs.length,75);
  assert.equal(new Set(toolHrefs).size,75,'each tool linked once');
  for(const id of ['V01','V12','I01','I15','A01','A12','C01','C12',
      'D01','D12','E01','E12'])
    assert.ok(toolHrefs.includes('#/tool/'+id),'missing tool link '+id);
  assert.deepEqual(anchors.map(a=>a.attrs.href)
    .filter(h=>!h.startsWith('#/tool/')),
    ['#/tools','#/passport','#/passport','#/projects']);
  const byHref=Object.fromEntries(anchors
    .filter(a=>a.attrs.href.startsWith('#/tool/'))
    .map(a=>[a.attrs.href,textOf(a)]));
  assert.equal(byHref['#/tool/V01'],'V01 Metadata Inspector');
  assert.equal(byHref['#/tool/I07'],'I07 Thumbnail Technical Analyzer');
  assert.equal(byHref['#/tool/E11'],'E11 Delivery Checklist');
  // A rich item renders as one original sentence around its links.
  const items=findAll(help,'LI').map(textOf);
  assert.ok(items.includes(
    'Download your result, or add assets to a project and run '+
    'Publishing Passport checks before delivery. Asset files '+
    'themselves are not stored in the project — only names, sizes, '+
    'hashes and inspected facts.'),'rich item reassembled verbatim');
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

test('round24 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-longform.js'),
    'longform catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/pages-longform.js'),
    'longform module stays lazy');
  const longformGraph=staticGraph('js/pages-longform.js');
  assert.ok(longformGraph.includes('js/lib/i18n-longform.js'),
    'longform module loads its catalogue');
  // Only pages-longform.js statically imports the catalogue anywhere
  // under js/, and nothing dynamically imports it: app.js already
  // dynamically imports pages-longform.js per long-form route, so no
  // app.js/pages.js wiring edit is needed for zero homepage cost.
  const staticImporters=[],dynamicImporters=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')){
        const src=read(rel);
        if(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'[^']*i18n-longform\.js'/m
          .test(src))staticImporters.push(rel);
        if(/import\('[^']*i18n-longform\.js'\)/.test(src))
          dynamicImporters.push(rel);
      }
    }
  };
  walk('js');
  assert.deepEqual(staticImporters,['js/pages-longform.js']);
  assert.deepEqual(dynamicImporters,[]);
  assert.ok(read('js/app.js')
    .includes("import('./pages-longform.js')"),
    'app.js dynamically imports the longform module per route');
  // Not precached (like the studio/passport catalogues): runtime-cached
  // after first use, so no SW precache listing is needed for it.
  assert.ok(!read('sw.js').includes('i18n-longform'),
    'longform catalogue stays out of the SW precache, like the others');
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
  const longformExtra=longformGraph.filter(f=>!homeJs.includes(f));
  assert.ok(longformExtra.reduce((a,f)=>a+gz(f),0)<=20_000,
    'longform lazy extra gz over 20000 budget');
});
