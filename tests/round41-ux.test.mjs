// Round 41 worker C: user-friendliness audit fixes.
// Friction found in owned shell code:
//  - single-file dropzones silently sliced extra dropped files, and a
//    fileless drop (dragged text/link) did nothing with no feedback;
//  - workspace project-load failure copy said "try reloading" but the
//    only action was Projects & backups (no retry), and the degraded
//    -read warning had no recovery action at all;
//  - empty Favorites/Recent offered only a browse list, no direct
//    starting point;
//  - empty-file / wrong-format / storage-save / tool-load / 404 copy
//    named the problem without the next step.
// No new i18n keys (shell count unchanged); homepage gz margin kept
// >= 3,000 by condensing shell comments (measured 3,344 after).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {dropNotice,validateFiles} from '../js/ui.js';
import {t} from '../js/lib/i18n.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('round41: dropNotice covers fileless and truncated drops only',()=>{
  assert.match(dropNotice(0,false),/no file.*choose button/);
  assert.match(dropNotice(0,true),/no file/);
  assert.match(dropNotice(3,false),/only the first of 3 dropped files/);
  assert.match(dropNotice(3,false),/one at a time/);
  assert.equal(dropNotice(1,false),null);
  assert.equal(dropNotice(3,true),null);
  // Wired into the drop handler, announced (not silent).
  assert.match(read('js/ui.js'),
    /const note=dropNotice\(all\.length,multiple\);if\(note\)announce\(note\);/);
});

test('round41: validateFiles errors say what to do next',()=>{
  assert.throws(()=>validateFiles([{name:'a.png',size:0,type:'image/png'}]),
    /empty \(0 bytes\) — choose a file with content/);
  assert.throws(()=>validateFiles(
    [{name:'a.txt',size:10,type:'text/plain'}],{accept:'image/png'}),
    /Choose a file in one of those formats — renaming the file will not convert it/);
  assert.throws(()=>validateFiles([]),/Choose at least one file first/);
  const ok=[{name:'a.png',size:10,type:'image/png'}];
  assert.deepEqual(validateFiles(ok,{accept:'image/png'}),ok);
});

test('round41: error/empty copy carries a recovery step',()=>{
  assert.match(t('common.saveWarningSuffix'),/Free up browser storage or leave private browsing, then try again/);
  assert.match(t('settings.saveWarningSuffix'),/may reset when you leave.*try again/);
  assert.match(t('tool.loadFailedHint'),/retry — if it keeps failing, reload the page/);
  assert.match(t('router.notFoundBody'),/Check the address, search for a tool, or head back home/);
  assert.match(t('favorites.emptyHint'),/start with one of these/);
  assert.match(t('recent.emptyHint'),/Start with one of these/);
});

test('round41: workspace load failure/degraded states offer retry',()=>{
  const pages=read('js/pages.js');
  // Retry re-runs the page in place and focuses the new heading
  // (the clicked button is destroyed by the re-render).
  assert.match(pages,/const retryBtn=el\('button'.*t\('common\.retry'\)\);/s);
  assert.match(pages,/root\.replaceChildren\(\);await workspacePage\(root\);/);
  assert.match(pages,/h\.tabIndex=-1;h\.focus\(\{preventScroll:true\}\);/);
  // Present in both the degraded warning and the load-failed state,
  // alongside (not replacing) the backups route.
  assert.match(pages,/loadDegraded.*retryBtn/s);
  assert.match(pages,/loadFailedBody'\),\s*retryBtn,/);
});

test('round41: empty Favorites/Recent give direct starting points',()=>{
  // Round 56 pin update: favorites/recent moved to pages-secondary.js
  // (popularCards helper + home use stay in pages.js).
  const pages=read('js/pages.js')+read('js/pages-secondary.js');
  assert.match(pages,/export const popularCards=n=>\['V06','I01','A04','C01','D02','E04'\]/); // R56: exported for secondary chunk
  // Home reuses the same helper (no second curated list to drift).
  assert.match(pages,/popularCards\(6\)/);
  assert.equal((pages.match(/popularCards\(3\)/g)||[]).length,2);
  // Browse-all action retained in both empty states.
  assert.equal((pages.match(/common\.browseAllTools/g)||[]).length,2);
});
