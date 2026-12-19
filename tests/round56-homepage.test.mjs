// Round 56 worker A: homepage JS structural split.
// Round 55 left homepage JS at 52,092 gz (margin 1,908 vs the
// unchanged 54,000 budget). Two shell chunks not needed for first
// paint moved behind dynamic import, behaviour verbatim:
//  - Command center (catalogue/grouping/keyboard) app.js ->
//    js/command-center.js, loaded on first open via loadModule
//    retry (prefetched on Search hover/focus, Data-Saver/2g gate),
//    honest loading/slow/failure+Retry state inside the dialog.
//  - Favorites/recent/settings pages.js -> js/pages-secondary.js,
//    loaded on those routes only (skeleton + generation-token race
//    guard + honest load-failed error, prefetched on link
//    hover/focus), same pattern as pages-longform.js.
// Measured (node zlib gzip-9 per file, static graph of js/app.js):
// homepage JS 52,092 -> 49,947 gz, margin 1,908 -> 4,053 (target
// >= 3,500 met; budget NOT raised). Honest first-use cost: command
// chunk 3,169 gz on first open, secondary chunk 2,193 gz on first
// favorites/recent/settings visit; both runtime-cache after first
// use, neither is modulepreloaded or SW-precached, so a
// homepage-only visitor downloads neither. Total shipped bytes
// grow by the split overhead (headers/imports/loader glue).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {commandCatalog,commandGroups,createCommandCenter}
  from '../js/command-center.js';
import * as pages from '../js/pages.js';
import * as secondary from '../js/pages-secondary.js';
import {MESSAGES} from '../js/lib/i18n.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

// Same static-graph method as tests/round33-homepage.test.mjs.
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const sumGz=files=>files.reduce((a,f)=>a+gz(f),0);

test('round56: homepage graph excludes lazy shell chunks, margin >= 3,500',()=>{
  const homeJs=staticGraph('js/app.js');
  for(const lazy of ['js/command-center.js','js/pages-secondary.js',
    'js/pages-longform.js','js/passport.js','js/lib/text.js',
    'js/lib/install.js'])
    assert.ok(!homeJs.includes(lazy),`${lazy} must stay off homepage`);
  assert.ok(!homeJs.some(f=>f.startsWith('js/tools/')),
    'no tool module on the homepage path');
  for(const shell of ['js/app.js','js/pages.js','js/ui.js','js/store.js',
    'js/icons.js','js/lib/i18n.js','js/lib/registry.js',
    'js/lib/load-module.js','js/lib/format.js','js/lib/presets.js'])
    assert.ok(homeJs.includes(shell),`shell module present: ${shell}`);
  const total=sumGz(homeJs);
  assert.ok(total<=50_500,`homepage JS gz ${total} > 50,500 target`);
  assert.ok(54_000-total>=3_500,
    `homepage JS gz ${total} leaves margin ${54_000-total} < 3500`);
  const homeTotal=sumGz(['index.html','css/styles.css',...homeJs]);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  // Neither lazy chunk is preloaded (that would undo the split).
  const preloads=[...read('index.html')
    .matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m=>m[1]);
  for(const p of preloads)
    assert.ok(homeJs.includes(p),`preloaded but not homepage: ${p}`);
  // Neither is SW-precached; both runtime-cache after first use.
  const block=read('sw.js').match(/const PRECACHE=\[([\s\S]*?)\];/);
  const list=[...block[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
  assert.ok(!list.includes('js/command-center.js'));
  assert.ok(!list.includes('js/pages-secondary.js'));
  // Honest first-use download caps (measured 3,169 / 2,193 gz).
  assert.ok(gz('js/command-center.js')<=3_400,
    `command chunk gz ${gz('js/command-center.js')}`);
  assert.ok(gz('js/pages-secondary.js')<=2_400,
    `secondary chunk gz ${gz('js/pages-secondary.js')}`);
});

test('round56: app.js lazy-loads both chunks with honest states',()=>{
  const app=read('js/app.js');
  // Dynamic import through the retry helper, never static.
  assert.match(app,
    /loadModule\(\(\)=>import\('\.\/command-center\.js'\)\)/);
  assert.match(app,
    /const loadSecondary=\(\)=>loadModule\(\(\)=>import\('\.\/pages-secondary\.js'\)\);/);
  assert.doesNotMatch(app,/^import[^\n]*command-center/m);
  assert.doesNotMatch(app,/^import[^\n]*pages-secondary/m);
  // Command: loading + slow escalation + failure with in-place
  // Retry; failure is not cached, so Retry really refetches.
  assert.match(app,/t\('common\.loading'\)/);
  assert.match(app,/t\('common\.loadingSlow'\)/);
  assert.match(app,/emptyState\(t\('router\.loadFailed'\),t\('tool\.loadFailedHint'\)/);
  assert.match(app,/commandLoad=null;throw err/);
  assert.match(app,/announce\(t\('router\.loadFailed'\)\)/);
  // Prefetch is gated (Data Saver/2g) and silent on failure; the
  // failure surfaces on open instead of on hover.
  assert.match(app,/prefetchAllowed\(navigator\.connection\)/);
  assert.match(app,/ensureCommand\(\)\.catch\(\(\)=>\{\}\)/);
  // Ctrl/Cmd+K and the Search button still open it; toggling while
  // loading/failed closes instead of stacking showModal calls.
  assert.match(app,/\(e\.ctrlKey\|\|e\.metaKey\)/);
  assert.match(app,/commandBtn\.addEventListener\('click',openCommand\)/);
  assert.match(app,/if\(dialog\.open\)\{dialog\.close\(\);return;\}/);
  // Query typed while the chunk loads is preserved, not discarded.
  assert.match(app,/query:input\.value/);
  // Secondary routes: skeleton, race guard, load-failed error and
  // hover/focus prefetch, mirroring the long-form route pattern.
  assert.match(app,/case 'favorites': case 'recent': case 'settings':/);
  assert.match(app,/mod\[SECONDARY_META\[head\]\[2\]\]\(root,applyTheme\)/);
  assert.match(app,/prefetch\('secondary',loadSecondary\)/);
  // The moved renderers no longer live in the homepage modules.
  assert.doesNotMatch(app,/function commandCatalog/);
  assert.doesNotMatch(read('js/pages.js'),
    /export function (favorites|recent|settings)Page/);
});

test('round56: command catalogue/groups behaviour (verbatim move)',()=>{
  assert.equal(typeof createCommandCenter,'function');
  const label=v=>v;
  const cat=commandCatalog(label);
  // 75 tools + 6 studios + 17 pages + theme/motion actions.
  assert.equal(cat.length,100);
  assert.equal(cat.filter(i=>i.href?.startsWith('#/tool/')).length,75);
  for(const route of ['#/about','#/privacy','#/terms','#/accessibility',
    '#/open-source','#/changelog','#/roadmap','#/help','#/favorites',
    '#/recent','#/settings','#/projects','#/workspace','#/tools',
    '#/passport','#/'])
    assert.ok(cat.some(i=>i.href===route),route);
  assert.ok(cat.some(i=>i.key==='create-project'&&i.href==='#/passport'));
  assert.ok(cat.some(i=>i.action==='theme'));
  assert.ok(cat.some(i=>i.action==='motion'));
  // Empty query: actions + suggested (recent/favorites empty in Node).
  const groups=commandGroups('',label);
  assert.deepEqual(groups.map(([k])=>k),
    ['command.group.actions','command.group.suggested']);
  assert.equal(groups[0][1].length,3);
  assert.equal(groups[1][1].length,6);
  // Search still finds by synonym/keyword and reports no matches
  // as an empty group list (dialog renders the empty state).
  const pdf=commandGroups('pdf',label);
  assert.equal(pdf.length,1);
  assert.equal(pdf[0][0],'command.group.results');
  assert.ok(pdf[0][1].some(i=>i.href==='#/tool/D02'));
  assert.deepEqual(commandGroups('zzzzqq',label),[]);
});

test('round56: secondary pages moved, homepage pages intact',()=>{
  for(const name of ['favoritesPage','recentPage','settingsPage'])
    assert.equal(typeof secondary[name],'function',name);
  for(const name of ['homePage','studioPage','allToolsPage',
    'workspacePage','toolCard','studioCard'])
    assert.equal(typeof pages[name],'function',name);
  for(const name of ['favoritesPage','recentPage','settingsPage'])
    assert.equal(pages[name],undefined,`${name} left pages.js`);
  // Settings still lazy-loads the install section with Retry.
  const sec=read('js/pages-secondary.js');
  assert.match(sec,/const loadInstall=\(\)=>import\('\.\/lib\/install\.js'\)/);
  assert.match(sec,/onclick:e=>\{e\.currentTarget\.disabled=true;loadInstall\(\);\}/);
});

test('round56: every i18n key used by the lazy chunks exists in en',()=>{
  const en=MESSAGES.en;
  const namespaces=new Set(Object.keys(en).map(k=>k.split('.')[0]));
  const used=new Set();
  for(const file of ['js/command-center.js','js/pages-secondary.js']){
    const src=read(file);
    for(const m of src.matchAll(/\bt\(\s*'([^']+)'/g))used.add(m[1]);
    for(const m of src.matchAll(/'([a-z]+(?:\.[a-zA-Z]+)+)'/g))
      if(namespaces.has(m[1].split('.')[0]))used.add(m[1]);
  }
  assert.ok(used.size>=40,`scan found ${used.size} keys (not vacuous)`);
  const missing=[...used].filter(k=>!(k in en)&&!k.startsWith('passport.'));
  assert.deepEqual(missing,[],'keys used but missing from en catalogue');
});
