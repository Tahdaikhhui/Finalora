// Round 17 workstream A: workspace folders/tags (js/lib/project-organize.js
// + workspacePage wiring) and Roadmap page sync with ROADMAP.md phases A–G.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  ORGANIZE_KEY,ORGANIZE_VERSION,MAX_FOLDER_CHARS,MAX_TAG_CHARS,MAX_TAGS,
  MAX_ENTRIES,normalizeFolder,normalizeTag,normalizeTags,normalizeEntry,
  normalizeState,getEntry,assign,clearEntry,prune,matchesOrganize,
  filterByFolder,filterByTag,listFolders,listTags,organizeCounts,
  serializeOrganize,parseOrganize,loadOrganize,saveOrganize,emptyState,
} from '../js/lib/project-organize.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=f=>readFileSync(resolve(root,f),'utf8');
const projects=[{id:'p1',name:'Alpha'},{id:'p2',name:'Beta'},
  {id:'p3',name:'Gamma'},{id:'p4',name:'Delta'}];
const seeded=()=>assign(
  assign(assign(emptyState(),'p1',{folder:'Client Work',tags:['Video','urgent']}),
    'p2',{folder:'client work',tags:['video']}),
  'p3',{folder:'Personal',tags:['archive','Urgent']});

test('round17 organize: normalization trims, collapses, strips controls',()=>{
  assert.equal(normalizeFolder('  Client \n\t Work  '),'Client Work');
  assert.equal(normalizeFolder('a\u0000b\u202ec'),'a bc');
  assert.equal(normalizeFolder(42),'');
  assert.equal(normalizeFolder(null),'');
  assert.equal(normalizeFolder(undefined),'');
  assert.equal(normalizeTag('#urgent'),'urgent');
  assert.equal(normalizeTag('  two words '),'two words');
  assert.deepEqual(normalizeTags('a, B ,a,,c'),['a','B','c']);
  assert.deepEqual(normalizeTags([' x ','X','y'] ),['x','y']);
  assert.deepEqual(normalizeTags(null),[]);
  assert.deepEqual(normalizeTags({}),[]);
  assert.equal(normalizeEntry(null),null);
  assert.equal(normalizeEntry({folder:' ',tags:[]}),null);
  assert.deepEqual(normalizeEntry({folder:' F ',tags:'a,a'}),
    {folder:'F',tags:['a']});
});

test('round17 organize: caps enforced (folder 40, tag 24, 8 tags, entries)',()=>{
  assert.equal([...normalizeFolder('x'.repeat(80))].length,MAX_FOLDER_CHARS);
  assert.equal([...normalizeTag('y'.repeat(80))].length,MAX_TAG_CHARS);
  // Code-point cap: astral chars are not split into lone surrogates.
  const emoji=normalizeFolder('🎬'.repeat(60));
  assert.equal([...emoji].length,MAX_FOLDER_CHARS);
  assert.equal(normalizeTags(Array.from({length:20},(_,i)=>'t'+i)).length,MAX_TAGS);
  const many={version:1,entries:{}};
  for(let i=0;i<MAX_ENTRIES+50;i++)many.entries['id'+i]={folder:'F',tags:[]};
  assert.equal(Object.keys(normalizeState(many).entries).length,MAX_ENTRIES);
  // Assigning beyond the cap is refused, existing entries still editable.
  const full=normalizeState(many);
  assert.equal(getEntry(assign(full,'brand-new',{folder:'F'}),'brand-new'),null);
  assert.equal(getEntry(assign(full,'id0',{folder:'G'}),'id0').folder,'G');
});

test('round17 organize: hostile input cannot pollute prototypes',()=>{
  const hostile=JSON.parse('{"version":1,"entries":{'
    +'"__proto__":{"folder":"Evil","tags":["x"]},'
    +'"constructor":{"folder":"C","tags":[]},'
    +'"prototype":{"folder":"P","tags":[]},'
    +'"ok":{"folder":"Fine","tags":[]}}}');
  const state=normalizeState(hostile);
  assert.equal({}.folder,undefined);
  assert.equal(Object.prototype.folder,undefined);
  assert.equal(getEntry(state,'__proto__').folder,'Evil');
  assert.equal(getEntry(state,'constructor').folder,'C');
  assert.equal(getEntry(state,'ok').folder,'Fine');
  const round=parseOrganize(serializeOrganize(state));
  assert.equal(getEntry(round,'__proto__').folder,'Evil');
  assert.equal({}.folder,undefined);
  const assigned=assign(emptyState(),'__proto__', {folder:'Z',tags:[]});
  assert.equal(getEntry(assigned,'__proto__').folder,'Z');
  assert.equal({}.folder,undefined);
  // Non-object / wrong-type shapes never throw.
  for(const bad of [null,undefined,42,'str',[],{entries:[]},
    {version:1},{entries:{a:'nope',b:42,c:{folder:9,tags:'x'}}}])
    assert.doesNotThrow(()=>normalizeState(bad));
  assert.deepEqual(normalizeState(null),emptyState());
  assert.deepEqual(normalizeState({version:1}),emptyState());
  // Overlong / control-char ids rejected.
  assert.equal(getEntry(assign(emptyState(),'x'.repeat(500),{folder:'F'}),
    'x'.repeat(500)),null);
});

test('round17 organize: assign is immutable, empty clears, prune works',()=>{
  const a=emptyState(),b=assign(a,'p1',{folder:'F',tags:['t']});
  assert.deepEqual(a,emptyState());
  assert.deepEqual(getEntry(b,'p1'),{folder:'F',tags:['t']});
  assert.equal(getEntry(assign(b,'p1',{folder:'',tags:[]}),'p1'),null);
  assert.equal(getEntry(clearEntry(b,'p1'),'p1'),null);
  assert.equal(getEntry(b,'missing'),null);
  const pruned=prune(seeded(),['p1','p3']);
  assert.deepEqual(Object.keys(pruned.entries).sort(),['p1','p3']);
  assert.deepEqual(prune(seeded(),[]).entries,{});
});

test('round17 organize: filter by folder/tag, unfiled, case-insensitive',()=>{
  const s=seeded();
  assert.deepEqual(filterByFolder(projects,s,'CLIENT WORK').map(p=>p.id),
    ['p1','p2']);
  assert.deepEqual(filterByFolder(projects,s,null).map(p=>p.id),['p4']);
  assert.deepEqual(filterByFolder(projects,s,'').map(p=>p.id),
    ['p1','p2','p3','p4']);
  assert.deepEqual(filterByFolder(projects,s,'nope'),[]);
  assert.deepEqual(filterByTag(projects,s,'URGENT').map(p=>p.id),['p1','p3']);
  assert.deepEqual(filterByTag(projects,s,'').length,4);
  assert.equal(matchesOrganize(projects[0],s,{folder:'client work',tag:'video'}),true);
  assert.equal(matchesOrganize(projects[0],s,{folder:'Personal'}),false);
  assert.deepEqual(filterByFolder(null,s,'x'),[]);
  assert.deepEqual(filterByTag(undefined,s,'x'),[]);
});

test('round17 organize: list/counts merge case, ignore orphans w/ projects',()=>{
  const s=assign(seeded(),'deleted-project',{folder:'Ghost',tags:['ghost']});
  assert.deepEqual(listFolders(s,projects),
    [{name:'Client Work',count:2},{name:'Personal',count:1}]);
  assert.deepEqual(listTags(s,projects),
    [{name:'archive',count:1},{name:'urgent',count:2},{name:'Video',count:2}]);
  // Without a project list, all entries count (documented behaviour).
  assert.ok(listFolders(s).some(f=>f.name==='Ghost'));
  assert.deepEqual(organizeCounts(s,projects),{
    total:4,organized:3,unfiled:1,
    folders:listFolders(s,projects),tags:listTags(s,projects)});
  // Duplicate project rows never double-count.
  assert.equal(organizeCounts(s,[...projects,projects[0]]).total,4);
  assert.equal(organizeCounts(emptyState(),projects).unfiled,4);
});

test('round17 organize: serialize/parse round-trip + corruption fallback',()=>{
  const s=seeded(),text=serializeOrganize(s);
  assert.equal(JSON.parse(text).version,ORGANIZE_VERSION);
  assert.deepEqual(parseOrganize(text),normalizeState(s));
  for(const corrupt of ['', '   ', '{broken', 'null', '[]', '"x"', '42',
    '{"version":2,"entries":{"p1":{"folder":"Future","tags":[]}}}',
    '{"version":1,"entries":[]}', '{"entries":{"p1":{"folder":"F"}}}',
    null,undefined,42,{}])
    assert.deepEqual(parseOrganize(corrupt),emptyState(),
      'corrupt input falls back empty: '+JSON.stringify(corrupt));
  // Partially corrupt entries are dropped, valid siblings survive.
  const mixed=parseOrganize('{"version":1,"entries":'
    +'{"p1":{"folder":"Keep","tags":["a"]},"p2":"junk","p3":{"folder":""}}}');
  assert.deepEqual(Object.keys(mixed.entries),['p1']);
});

test('round17 organize: storage load/save with fake + failing storage',()=>{
  const mem=new Map();
  const fake={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  assert.equal(saveOrganize(seeded(),fake),true);
  assert.ok(mem.has(ORGANIZE_KEY));
  const loaded=loadOrganize(fake);
  assert.equal(loaded.ok,true);
  assert.equal(getEntry(loaded.state,'p1').folder,'Client Work');
  mem.set(ORGANIZE_KEY,'{corrupt');
  assert.deepEqual(loadOrganize(fake).state,emptyState());
  const boom={getItem(){throw new Error('denied')},
    setItem(){throw new Error('quota')}};
  assert.deepEqual(loadOrganize(boom),{state:emptyState(),ok:false});
  assert.equal(saveOrganize(seeded(),boom),false);
  assert.equal(saveOrganize(seeded(),null),false);
  assert.deepEqual(loadOrganize(null),{state:emptyState(),ok:false});
});

test('round17 roadmap: page mirrors ROADMAP.md phases A-G + not planned',()=>{
  const lf=src('js/lib/i18n-longform.js'); // R24 catalogue
  const roadmap=lf.slice(lf.indexOf('longform.roadmap.title'));
  for(const phase of ['Phase A','Phase B','Phase C','Phase D','Phase E',
    'Phase F','Phase G','Explicitly not planned'])
    assert.ok(roadmap.includes(phase),'missing '+phase);
  for(const needle of [
    'Intentions, not promises or dates',
    'implemented locally, unreleased',
    'not live on this site until it is deployed and re-inspected',
    'Visual/browser QA closure + CI activation (next)',
    'Status: pending',
    'no WebCodecs export exists yet',
    'MediaRecorder real-time re-recording',
    '199,167 bytes gzip',
    'ffmpeg.wasm is rejected on GitHub Pages',
    'OPFS + Web Worker batch engine',
    'evictable — scratch space, never a promise of permanence',
    'True BS.1770 loudness',
    '−22.993 LUFS',
    'not a certified broadcast meter',
    'Vendored PDF libraries + offline behaviour',
    'pdf-lib 1.17.1 and pdf.js 3.11.174',
    'Optional lazy WebGL hero (only if measured)',
    '“Never” is an acceptable outcome',
    'i18n activation + commercial-edition boundaries',
    'only complete locales can ship',
    'unvalidated intentions, not commitments',
    'Server-side processing of user files in the community edition',
    'Scroll hijacking',
    'neumorphic interactive elements (contrast failures)',
    'framework/build-step migration without a measured reason',
    'ROADMAP.md is the source to trust',
  ])assert.ok(roadmap.includes(needle),'roadmap missing: '+needle);
  // No phase is dressed up as shipped/live.
  assert.doesNotMatch(roadmap,/Phase [A-G][^']*is (now )?(live|shipped|complete)/);
});

test('round17 workspace wiring: lazy lib, filters, assign UI, a11y, honesty',()=>{
  const pages=src('js/pages.js')+src('js/lib/i18n-passport.js'),lib=src('js/lib/project-organize.js'); // R23 catalogue
  // Lazy import only — never a static homepage-graph import.
  assert.ok(pages.includes("import('./lib/project-organize.js')"));
  assert.doesNotMatch(pages,/^import[^;]*project-organize/m);
  for(const needle of ['org.matches(p)','org.card(p)','orgSlot',
    'Folders and tags could not be loaded; your projects still work.'])
    assert.ok(pages.includes(needle),'pages.js missing '+needle);
  // Existing filter/sort/storage behaviour preserved.
  for(const needle of ['workspace.filterLabel','workspace.sortLabel',
    'workspace.storageLine','workspace.clearFilter','Open in Passport',
    'Projects could not be loaded'])
    assert.ok(pages.includes(needle),'pages.js lost '+needle);
  for(const needle of [
    "ORGANIZE_KEY='finalora:project-organize:v1'",
    'Filter projects by folder','Filter projects by tag',
    'Clear folder/tag filters','No folder (','All folders (','All tags (',
    "'aria-live':'polite'",'Save folder/tags',
    'Folder for ${name}','Tags for ${name}',
    // Round 18 repointed: backups/snapshots now include folders/tags.
    'kept in this browser','Backup JSON exports and browser snapshots',
    'Passport exports and older v2 backups do not',
    'not be saved — browser storage is unavailable or full',
    'org-folder-suggestions','org-tag-suggestions',
    'without a folder',
  ])assert.ok(lib.includes(needle),'lib missing '+needle);
});

test('round17 budget: organize lib stays off homepage, budgets hold',()=>{
  const gz=f=>gzipSync(readFileSync(resolve(root,f)),{level:9}).length;
  const seen=new Set(),queue=[resolve(root,'js/app.js')];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  const home=[...seen].map(f=>relative(root,f));
  assert.ok(!home.includes('js/lib/project-organize.js'),
    'organize lib must stay lazy');
  assert.ok(!home.includes('js/pages-longform.js'),
    'longform (roadmap) must stay lazy');
  // Absolute homepage budgets (72,000 total / 54,000 JS) are guarded by
  // tests/round7-design-i18n.test.mjs; concurrent Round-17 workers own
  // i18n/CSS growth, so here we pin THIS workstream's contribution:
  // pages.js pin re-baselined Round 36: Settings install section wiring
  // (dynamic import only; install.js stays lazy) measured 5,591 gz.
  // Round 55: pin re-baselined to measured 5,677 gz — workspace
  // project-title link, organize/install in-place retry, and search
  // enterkeyhint in pages.js (organize lib itself stays lazy above).
  assert.ok(gz('js/pages.js')<=5_677,
    `pages.js gz ${gz('js/pages.js')} grew past Round-55 pin 5677`);
});
