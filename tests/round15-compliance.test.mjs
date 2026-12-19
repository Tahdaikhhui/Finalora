// Round 15 directive-compliance sweep (§§11–23): tests for the gaps
// implemented this round. Pure logic is imported; DOM modules
// (app.js/pages.js) are static-scanned, consistent with existing tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeProject,runChecks,markExport,
  projectWarnings,sortAssets,exportBaseName} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildManifest} from '../js/lib/passport-exports.js';
import {saveCustomPreset,PRESET_VERSION} from '../js/lib/presets.js';
import {t,MESSAGES} from '../js/lib/i18n.js';

const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const SHA='a'.repeat(64);
const asset=(over={})=>({name:'master.mp4',size:1000,type:'video/mp4',
  kind:'video',addedAt:'2026-12-18T00:00:00.000Z',sha256:SHA,
  recordSource:'device-inspection',
  facts:{width:1920,height:1080,aspect:'16:9'},...over});
const project=(over={})=>normalizeProject({id:'p-r15',name:'Launch film',
  presetId:'youtube',presetVersion:PRESET_VERSION,
  createdAt:1766016000000,updatedAt:1766016000000,assets:[asset()],
  checklist:[],sources:[],history:[],checks:{},...over}).project;
const memStorage=()=>{const m=new Map();return{
  getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),
  removeItem:k=>m.delete(k)};};

test('§11 home: exact headline/CTAs, capabilities, honest popular note',()=>{
  assert.equal(t('home.heading'),
    'Every great creation deserves a perfect finish.');
  assert.equal(t('home.enterWorkspace'),'Enter Workspace');
  assert.equal(t('home.exploreTools'),'Explore All Tools');
  const pages=src('js/pages.js');
  assert.match(pages,/home\.capabilitiesHeading/);
  for(let i=1;i<=6;i++)assert.ok(t('home.capability'+i).length>40);
  // "Popular" must not imply measured usage Finalora cannot have.
  assert.match(t('home.popularNote'),/no tracking/);
  assert.match(t('home.popularNote'),/curated/);
  // No fabricated stats anywhere on the homepage path.
  assert.doesNotMatch(pages+src('index.html'),
    /trusted by|testimonial|\d+(\.\d+)?\s*(million|k)\+?\s*(users|downloads|creators)/i);
});

test('§21 command center: docs, create project, synonyms, shortcut',()=>{
  // Round 56 pin update: catalogue moved to lazy command-center.js;
  // shortcut wiring stays in app.js. Assertions unchanged.
  const app=src('js/app.js')+src('js/command-center.js');
  for(const route of ['#/about','#/privacy','#/terms','#/accessibility',
    '#/open-source','#/changelog','#/roadmap','#/help','#/favorites',
    '#/recent','#/settings','#/projects','#/workspace','#/tools'])
    assert.ok(app.includes(`href:'${route}'`),route);
  assert.match(app,/command\.page\.createProject/);
  assert.match(app,/key:'create-project'/);
  assert.equal(t('command.page.createProject'),'Create a project');
  // Synonyms ride in tool keywords + page haystacks; Ctrl/Cmd+K wired.
  assert.match(app,/tool\.keywords/);
  assert.match(app,/ctrlKey\|\|e\.metaKey/);
  assert.match(app,/command\.group\.recent/);
  assert.match(app,/command\.group\.favorites/);
  assert.match(app,/action:'theme'/);
});

test('§12 metadata: every long-form/workspace route has a description',()=>{
  const app=src('js/app.js');
  for(const key of ['desc.workspace','desc.passport','desc.projects',
    'desc.favorites','desc.recent','desc.settings','desc.help','desc.about',
    'desc.privacy','desc.terms','desc.accessibility','desc.openSource',
    'desc.changelog','desc.roadmap']){
    assert.ok(MESSAGES.en[key]?.length>30,key);
    assert.ok(app.includes(key),key+' wired in app.js');
  }
});

test('§19/§22 custom preset stamps its own guidance version, not v1.0',()=>{
  const storage=memStorage();
  const custom=saveCustomPreset({name:'My launch checks',
    checks:['video-specs','hash'],guidance:'Mine.'},
    {storage,now:'2026-12-18T00:00:00.000Z'});
  assert.match(custom.version,/^Custom · 2026-12-18$/);
  // Passport reads customs from localStorage; emulate in Node.
  const prev=globalThis.localStorage;
  globalThis.localStorage=storage;
  try{
    const p=project({presetId:custom.id,presetVersion:custom.version});
    const checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
    assert.equal(checks['video-specs'].guidanceVersion,custom.version);
    assert.notEqual(checks['video-specs'].guidanceVersion,PRESET_VERSION);
    const m=buildManifest(p);
    assert.equal(m.project.presetGuidanceVersion,custom.version);
    assert.equal(m.preset.custom,true);
    // No false "created under older guidance" warning for a current custom.
    assert.doesNotMatch(projectWarnings(p).join(' '),/created under/);
    // Built-ins still stamp Finalora guidance.
    const b=runChecks(project(),new Date('2026-12-18T12:00:00Z'));
    assert.equal(b['video-specs'].guidanceVersion,PRESET_VERSION);
  }finally{
    if(prev===undefined)delete globalThis.localStorage;
    else globalThis.localStorage=prev;
  }
});

test('§20 individual check run: one real result, never an invented check',()=>{
  const p=project();
  const one=runChecks(p,new Date('2026-12-18T12:00:00Z'),'hash');
  assert.deepEqual(Object.keys(one),['hash']);
  assert.equal(one.hash.state,'Passed');
  assert.deepEqual(runChecks(p,new Date(),'bogus-check'),{});
  // A check outside the selected preset does not run individually either.
  assert.deepEqual(runChecks(p,new Date(),'duplicates'),{});
  const passport=src('js/passport.js')+src('js/lib/i18n-passport.js'); // R23 catalogue
  assert.match(passport,/runChecks\(project,new Date\(\),id\)/);
  assert.match(passport,/Re-run check:/);
});

test('§20 organise assets: sortAssets is pure and correct',()=>{
  const assets=[asset({name:'b.png',kind:'image',size:50,
      addedAt:'2026-12-18T02:00:00.000Z'}),
    asset({name:'a.mp4',kind:'video',size:900,
      addedAt:'2026-12-18T01:00:00.000Z'}),
    asset({name:'c.wav',kind:'audio',size:300,
      addedAt:'2026-12-18T03:00:00.000Z'})];
  const before=assets.map(a=>a.name);
  assert.deepEqual(sortAssets(assets,'name').map(a=>a.name),
    ['a.mp4','b.png','c.wav']);
  assert.deepEqual(sortAssets(assets,'kind').map(a=>a.kind),
    ['audio','image','video']);
  assert.deepEqual(sortAssets(assets,'size').map(a=>a.size),[900,300,50]);
  assert.deepEqual(sortAssets(assets,'added').map(a=>a.name),
    ['a.mp4','b.png','c.wav']);
  assert.deepEqual(sortAssets(assets,'nonsense').map(a=>a.name),before);
  assert.deepEqual(assets.map(a=>a.name),before,'input not mutated');
  assert.deepEqual(sortAssets(null,'name'),[]);
});

test('§23 unicode export names survive; Latin names still slug',()=>{
  assert.equal(exportBaseName('Launch Film!'),'launch-film');
  assert.equal(exportBaseName('আমার ভিডিও'),'আমার ভিডিও');
  assert.equal(exportBaseName('مشروعي'),'مشروعي');
  assert.equal(exportBaseName(''),'project');
  assert.equal(exportBaseName('  '),'project');
  assert.ok(!/[/\\:]/.test(exportBaseName('a/b\\c:d')));
});

test('§20 workspace: filter/sort/storage/favorites/recent wired',()=>{
  const pages=src('js/pages.js');
  assert.match(pages,/workspace\.filterLabel/);
  assert.match(pages,/workspace\.sortLabel/);
  assert.match(pages,/workspace\.storageLine/);
  assert.ok(pages.includes("href:'#/favorites'"));
  assert.ok(pages.includes("href:'#/recent'"));
});

test('§22 preset cards cite source and link to use/customize',()=>{
  const pages=src('js/pages.js');
  assert.match(pages,/p\.source/);
  assert.ok(pages.includes("link('#/tool/E11'")); // Round 46 link() helper w/ per-item name
  assert.equal(t('home.presetCustomize'),'Customize in E11');
});

test('§12 changelog page labels live work and pending QA fixes honestly',()=>{
  const lf=src('js/lib/i18n-longform.js'); // R24 catalogue
  assert.match(lf,/1\.1\.x — live through Round 72; Round 73 pending deployment/); // Round 73 re-sync
  assert.match(lf,/docs\/COMPLIANCE\.md/);
});

test('§19 export marks keep selected-preset version (markExport)',()=>{
  const p=project({presetId:'freelancer'});
  p.checks=runChecks(p);
  markExport(p,['manifest'],'2026-12-18T12:00:00.000Z');
  assert.equal(p.checks.manifest.state,'Passed');
  assert.equal(p.checks.manifest.guidanceVersion,PRESET_VERSION);
});
