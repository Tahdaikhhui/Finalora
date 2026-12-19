// Round 55 worker A: user-friendliness audit 2 (320px journey,
// slow-connection loading, error recovery). Round 41 covered
// drop feedback, workspace retry, empty Favorites/Recent and
// next-step copy; this round covers what it did not:
//  - no offline/online messaging at all (loaded tools keep
//    working locally, new lazy chunks may not — now stated);
//  - lazy Passport/longform chunk failure fell into generic
//    "something went wrong" with no connection next step;
//  - skeleton-only feedback on slow links (visible+announced
//    "still loading" escalation at 4s for tools + lazy routes);
//  - hover/focus prefetch spent metered 2g/Data-Saver links;
//  - locale catalogue failure silently fell back to English;
//  - organize/install lazy failures had no in-place retry;
//  - file-process/theme-unsaved/settings-storage copy named the
//    problem without the next step;
//  - workspace project title was not a tap target; search inputs
//    had no mobile search key hint.
// Catalogue: +6 shell keys (543 -> 549, documented in i18n.js).
// No CSS touched (other worker); 320px evidence below is static.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prefetchAllowed} from '../js/ui.js';
import {t,MESSAGES} from '../js/lib/i18n.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const app=read('js/app.js'),css=read('css/styles.css');
// Round 56 pin update: install wiring moved with Settings to the
// lazy secondary chunk; organize wiring stays in pages.js.
const pages=read('js/pages.js')+read('js/pages-secondary.js');

test('round55: prefetchAllowed spares Data Saver / 2g links only',()=>{
  assert.equal(prefetchAllowed(undefined),true); // Safari: no API
  assert.equal(prefetchAllowed(null),true);
  assert.equal(prefetchAllowed({}),true);
  assert.equal(prefetchAllowed({effectiveType:'4g'}),true);
  assert.equal(prefetchAllowed({effectiveType:'3g'}),true);
  assert.equal(prefetchAllowed({effectiveType:'2g'}),false);
  assert.equal(prefetchAllowed({effectiveType:'slow-2g'}),false);
  assert.equal(prefetchAllowed({saveData:true,effectiveType:'4g'}),false);
  // Wired into prefetch, key unmarked so a better link can retry.
  assert.match(app,/if\(!prefetchAllowed\(navigator\.connection\)\)return;\s*prefetched\.add\(key\)/);
});

test('round55: offline/online messaging with dismiss + recovery',()=>{
  assert.match(t('net.offline'),/already loaded keep working/);
  assert.match(t('net.offline'),/Reconnect, then retry/);
  assert.match(t('net.online'),/retry anything that failed/);
  assert.match(app,/addEventListener\('offline',showOffline\)/);
  assert.match(app,/addEventListener\('online'/);
  assert.match(app,/if\(navigator\.onLine===false\)showOffline\(\)/);
  // Dismissible (fixed banner must not trap 320px content) and
  // offset above the dock; live region wraps message, not button.
  assert.match(app,/id:'net-offline-notice'/);
  // Round 61: banner shares .toast layout (bottom:var(--ds)
  // in CSS, above dock; buttons nowrap) instead of inline style.
  assert.match(app,/class:'status info toast'/);
  assert.match(app,/netBannerText=el\('span',\{role:'status'/);
  assert.match(app,/t\('common\.dismiss'\)/);
  // Online announce only after a real offline (no boot noise).
  assert.match(app,/if\(!netWasOffline\)return;/);
});

test('round55: slow-load escalation + lazy-page failure copy',()=>{
  assert.match(t('common.loadingSlow'),/slow connection/);
  assert.match(t('common.loadingSlow'),/Keep this tab open/);
  // 4s, only while connected and still busy; both mount kinds.
  assert.match(app,/function slowLoadNotice\(mount\)\{\s*setTimeout/);
  assert.match(app,/mount\.isConnected\s*&&mount\.getAttribute\('aria-busy'\)==='true'/);
  assert.match(app,/slowLoadNotice\(mount\)/); // tool page
  assert.match(app,/slowLoadNotice\(wrap\)/); // passport/longform
  // Lazy chunk failure names the connection; page-code failure
  // keeps the generic copy. Both keep Retry + Home + alert.
  assert.equal(t('router.loadFailed'),'This page failed to load');
  assert.match(app,/loadPassport\(\)\s*\.catch\(e=>\{loadFailed=true;throw e;\}\)/);
  assert.match(app,/loadLongform\(\)\s*\.catch\(e=>\{loadFailed=true;throw e;\}\)/);
  assert.match(app,/loadFailed\?'tool\.loadFailedHint':'router\.somethingWrongBody'/);
  assert.match(app,/root\.lastChild\.setAttribute\('role','alert'\)/);
});

test('round55: error paths state the next step',()=>{
  assert.match(t('ui.fileProcessFailed',{error:'boom'}),
    /check the file, then choose it again\. Nothing was uploaded/);
  assert.match(t('theme.announceUnsaved',{theme:'Dark'}),
    /free up browser storage or leave private browsing, then try again/);
  assert.match(t('settings.storageUnknown'),/export backups/);
  assert.match(t('locale.loadFailed'),/showing English.*choose the language again in Settings/s);
  assert.match(app,/if\(localeFailed\)announce\(t\('locale\.loadFailed'\)\)/);
  // Route/locale catch-alls announce the body (next step), not
  // just the heading.
  assert.equal((app.match(/announce\(t\('router\.somethingWrongBody'\)\)/g)||[]).length,2);
  // Organize/install lazy failures gain in-place Retry.
  assert.match(pages,/const loadOrganize=\(\)=>import/);
  assert.match(pages,/const loadInstall=\(\)=>import/);
  assert.equal((pages.match(/onclick:e=>\{e\.currentTarget\.disabled=true;load(Organize|Install)\(\);\}/g)||[]).length,2);
});

test('round55: 320px journey (static CSS evidence, no CSS edit)',()=>{
  // Dock: 7 items flex to the width, >=52px tall, safe-area pad.
  assert.match(css,/\.dock-item\{flex:1 1 0;min-width:0;min-height:52px/);
  assert.match(css,/env\(safe-area-inset-bottom/);
  // Tap targets: buttons/nav/command/fav >=44px; inputs 44px and
  // 16px body font (no iOS focus zoom).
  assert.match(css,/\.top-nav a,\.btn,\.brand\{[^}]*min-height:44px/ /* Round 70 pass 65 */);
  assert.match(css,/min-width:44px;min-height:44px/); // fav-btn
  assert.match(css,/input,select,textarea,option\{[^}]*min-height:44px/ /* Round 72 pass 67: option joins list */);
  assert.match(css,/font:16px\/1\.55/);
  // Tables scroll inside their wrap; long strings wrap anywhere;
  // dialog fits 92vw; top nav scrolls instead of overflowing.
  assert.match(css,/\.table-wrap,\.text-preview\{overflow:auto\}/);
  assert.match(css,/p,li,td,th,a,code[^{]*\{overflow-wrap:anywhere\}/);
  assert.match(css,/dialog\{[^}]*width:min\(560px,92vw\)/);
  assert.match(css,/\.top-nav\{order:3;width:100%;flex-wrap:nowrap;overflow-x:auto/);
  assert.match(css,/body\{overflow-x:clip\}/);
  // JS-side tap/keyboard fixes: project title link + search hints.
  assert.match(pages,/el\('h3',\{\},el\('a',\{href:'#\/passport\/'\+encodeURIComponent\(p\.id\)\}/);
  assert.equal((pages.match(/enterkeyhint:'search',autocomplete:'off'/g)||[]).length,2);
});

test('round55: catalogue count + homepage budget',()=>{
  assert.equal(Object.keys(MESSAGES.en).length,549,
    'shell 543 + 6 Round-55 keys');
  const seen=new Set(),queue=[resolve(root,'js/app.js')];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  const gz=f=>gzipSync(readFileSync(resolve(root,f)),{level:9}).length;
  const homeJs=[...seen].map(f=>relative(root,f));
  const jsGz=homeJs.reduce((a,f)=>a+gz(f),0);
  const total=jsGz+gz('index.html')+gz('css/styles.css');
  assert.ok(jsGz<=54_000,`homepage JS gz ${jsGz} > 54000`);
  assert.ok(total<=72_000,`homepage total gz ${total} > 72000`);
});
