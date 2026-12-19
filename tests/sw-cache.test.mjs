// Round 12 service worker static contract. This parses sw.js and checks
// the precache against the real tree — it does NOT prove browser
// behaviour (install/activate/update/offline need a real browser pass).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const sw=readFileSync(join(root,'sw.js'),'utf8');
const app=readFileSync(join(root,'js/app.js'),'utf8');

function precacheList(){
  const block=sw.match(/const PRECACHE=\[([\s\S]*?)\];/);
  assert.ok(block,'PRECACHE list present');
  return [...block[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
}

test('cache names are versioned from one bump constant',()=>{
  assert.match(sw,/const SW_VERSION='v\d+';/);
  assert.match(sw,/finalora-shell-\$\{SW_VERSION\}/);
  assert.match(sw,/finalora-runtime-\$\{SW_VERSION\}/);
  assert.match(sw,/VERSION BUMP RULE/);
});

test('every precached path exists; no vendor/og/tool modules precached',()=>{
  const list=precacheList();
  assert.ok(list.length>=10);
  for(const entry of list){
    assert.ok(!entry.startsWith('/'),`relative path: ${entry}`);
    assert.ok(!/^https?:/.test(entry),`no cross-origin precache: ${entry}`);
    const rel=entry==='./'?'index.html':entry;
    assert.ok(existsSync(join(root,rel)),`precached file exists: ${entry}`);
  }
  for(const banned of ['vendor/','og.png','og.svg','js/tools/','passport',
      'icon-512','apple-touch-icon','pages-longform','batch.js','worker.js'])
    assert.ok(!list.some(e=>e.includes(banned)),`not precached: ${banned}`);
  // The shell core really is there.
  for(const needed of ['index.html','css/styles.css','js/app.js',
      'manifest.webmanifest','assets/favicon.svg'])
    assert.ok(list.includes(needed),`precached: ${needed}`);
  // Round 13: binary icons (separate upload) must NOT be in the
  // all-or-nothing addAll list; they are best-effort optional precache.
  for(const png of ['assets/favicon-32.png','assets/icon-192.png'])
    assert.ok(!list.includes(png),`PNG not in addAll precache: ${png}`);
  assert.match(sw,/OPTIONAL_PRECACHE/);
  assert.match(sw,/Promise\.allSettled\(OPTIONAL_PRECACHE/);
});

test('precache size within measured budget',()=>{
  const list=[...new Set(precacheList().map(e=>e==='./'?'index.html':e))];
  let raw=0,gz=0;
  for(const rel of list){
    const buf=readFileSync(join(root,rel));
    raw+=buf.length;gz+=gzipSync(buf,{level:9}).length;
  }
  // Measured at introduction: 239,372 B raw / 91,400 B gzip-9 (per-file). Budgets leave
  // headroom for shell growth but catch accidental heavy precaching
  // (vendor/pdf alone would add ~1.9 MB).
  assert.ok(raw<=300_000,`precache raw ${raw} B over 300 KB budget`);
  assert.ok(gz<=110_000,`precache gzip ${gz} B over 110 KB budget`);
});

test('navigation is network-first with cached-shell fallback',()=>{
  const nav=sw.slice(sw.indexOf("request.mode==='navigate'"));
  assert.ok(nav.indexOf('await fetch(request)')<nav.indexOf('cache.match'),
    'fetch attempted before cache fallback');
  assert.match(sw,/Network-first/);
});

test('never caches cross-origin, non-GET, range, or query requests',()=>{
  assert.match(sw,/request\.method!=='GET'/);
  assert.match(sw,/url\.origin!==self\.location\.origin/);
  assert.match(sw,/headers\.has\('range'\)/);
  assert.match(sw,/if\(url\.search\)return/);
  assert.match(sw,/response\.type==='basic'/);
});

test('old caches cleaned on activate; no automatic skipWaiting',()=>{
  assert.match(sw,/caches\.delete/);
  assert.match(sw,/startsWith\('finalora-'\)/);
  // skipWaiting only behind the SKIP_WAITING message.
  const occurrences=[...sw.matchAll(/skipWaiting\(\)/g)];
  assert.equal(occurrences.length,1);
  assert.match(sw,/event\.data\.type==='SKIP_WAITING'\)self\.skipWaiting\(\)/);
  assert.doesNotMatch(sw,/addEventListener\('install'[\s\S]{0,300}self\.skipWaiting/);
});

test('runtime caching covers vendor/pdf only after first use (SWR)',()=>{
  assert.match(sw,/vendor\/pdf/); // documented in header
  assert.match(sw,/Stale-while-revalidate/);
  assert.ok(!precacheList().some(e=>e.includes('vendor')));
});

test('app.js registration is guarded and update is user-accepted',()=>{
  assert.match(app,/'serviceWorker' in navigator/);
  assert.match(app,/window\.isSecureContext/);
  assert.match(app,/register\('sw\.js'\)/);
  assert.match(app,/SKIP_WAITING/);
  assert.match(app,/role:'status'/);
  assert.match(app,/t\('update\.reloadNow'\)/); // Round 48: copy catalogued
  assert.match(app,/t\('update\.later'\)/);
  assert.doesNotMatch(app,/console\./);
});

test('manifest stays relative/installable for the subpath',()=>{
  const manifest=JSON.parse(readFileSync(join(root,'manifest.webmanifest'),'utf8'));
  assert.equal(manifest.start_url,'.');
  assert.equal(manifest.scope,'.');
  assert.equal(manifest.display,'standalone');
  for(const icon of manifest.icons){
    assert.ok(!icon.src.startsWith('/'),icon.src);
    assert.ok(existsSync(join(root,icon.src)),icon.src);
    assert.ok(statSync(join(root,icon.src)).size>0,icon.src);
  }
});
