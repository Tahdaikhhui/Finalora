// Round 8 worker A: batch-engine lazy split + object-URL/bitmap leaks.
//
// Honesty note: the loadModule/createLazyLoader behaviour below is real
// runtime proof (the helper is DOM-free and imported directly). The
// tool-module checks are static scans: they prove the batch engine is
// not in the static import graph of the four tool modules, that a
// dynamic import + loading/retry UI text exists, and that revoke/close
// calls sit at the audited sites. They do NOT prove browser runtime
// behaviour (actual download timing, MutationObserver teardown, media
// element release) — that needs a browser pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadModule,createLazyLoader} from '../js/lib/load-module.js';

const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const TOOLS={
  image:'../js/tools/image.js',
  audio:'../js/tools/audio.js',
  caption:'../js/tools/caption.js',
  delivery:'../js/tools/delivery.js',
};
const noSleep=async()=>{};
// Round 49: image handler bodies split into lazy per-group modules;
// imageAll covers image.js + groups for handler-body pins below.
const imageAll=()=>src(TOOLS.image)
  +['encode','geometry','inspect','compose']
    .map(g=>src(`../js/tools/image-${g}.js`)).join('');

// --- loadModule: retry semantics -------------------------------------------

test('loadModule: succeeds first try without sleeping',async()=>{
  let calls=0,sleeps=0;
  const mod=await loadModule(async attempt=>{
    calls++;assert.equal(attempt,0);return {ok:true};
  },{sleep:async()=>{sleeps++;}});
  assert.deepEqual(mod,{ok:true});
  assert.equal(calls,1);assert.equal(sleeps,0);
});

test('loadModule: success after failures, exponential backoff capped',async()=>{
  const delays=[],attempts=[],retriesSeen=[];
  let calls=0;
  const mod=await loadModule(async attempt=>{
    attempts.push(attempt);calls++;
    if(calls<4)throw new Error('flaky '+calls);
    return 'loaded';
  },{retries:5,delay:100,maxDelay:250,
     sleep:async ms=>{delays.push(ms);},
     onRetry:info=>retriesSeen.push(info)});
  assert.equal(mod,'loaded');
  assert.deepEqual(attempts,[0,1,2,3]);
  assert.deepEqual(delays,[100,200,250]); // doubling, capped at maxDelay
  assert.deepEqual(retriesSeen.map(r=>[r.attempt,r.nextAttempt,r.delayMs]),
    [[0,1,100],[1,2,200],[2,3,250]]);
  assert.match(retriesSeen[0].error.message,/flaky 1/);
});

test('loadModule: exhausts retries and rethrows the loader error unchanged',async()=>{
  const boom=new Error('network gone');
  let calls=0;
  await assert.rejects(
    loadModule(async()=>{calls++;throw boom;},
      {retries:2,delay:1,sleep:noSleep}),
    error=>error===boom);
  assert.equal(calls,3); // first attempt + 2 retries
});

test('loadModule: retries:0 means exactly one attempt',async()=>{
  let calls=0;
  await assert.rejects(
    loadModule(async()=>{calls++;throw new Error('nope');},
      {retries:0,sleep:noSleep}),/nope/);
  assert.equal(calls,1);
});

test('loadModule: defaults retry twice; bad loader is a TypeError',async()=>{
  let calls=0;
  await assert.rejects(
    loadModule(async()=>{calls++;throw new Error('x');},{delay:0}),
    /x/);
  assert.equal(calls,3);
  await assert.rejects(loadModule(null),TypeError);
  assert.throws(()=>createLazyLoader('nope'),TypeError);
});

test('loadModule: a throwing onRetry/sleep does not mask or stop retries',async()=>{
  let calls=0;
  const mod=await loadModule(async()=>{
    calls++;if(calls<3)throw new Error('flaky');return 'ok';
  },{retries:3,delay:10,
     sleep:async()=>{throw new Error('timer broken');},
     onRetry:()=>{throw new Error('announcer broken');}});
  assert.equal(mod,'ok');assert.equal(calls,3);
});

// --- createLazyLoader: cache success, never cache rejection ----------------

test('createLazyLoader: caches success, deduplicates concurrent calls',async()=>{
  let calls=0;
  const load=createLazyLoader(async()=>{
    calls++;await new Promise(r=>setTimeout(r,5));return {n:calls};
  },{sleep:noSleep});
  const [a,b]=await Promise.all([load(),load()]);
  assert.equal(a,b); // same module object, one underlying load
  assert.equal(await load(),a);
  assert.equal(calls,1);
});

test('createLazyLoader: rejection is not cached — next call retries for real',async()=>{
  let calls=0;
  const load=createLazyLoader(async()=>{
    calls++;
    if(calls<=3)throw new Error('offline'); // exhausts first loadModule
    return 'recovered';
  },{retries:2,delay:0,sleep:noSleep});
  await assert.rejects(load(),/offline/);
  assert.equal(calls,3);
  // The user pressing Retry must reach the loader again, not a cached
  // rejection replayed forever.
  assert.equal(await load(),'recovered');
  assert.equal(calls,4);
  assert.equal(await load(),'recovered'); // success now cached
  assert.equal(calls,4);
});

// --- Static scan: batch engine out of the tool modules' static graph -------

for(const [name,rel] of Object.entries(TOOLS)){
  test(`${name}.js: no static batch import; dynamic import via load-module`,()=>{
    const code=src(rel);
    assert.ok(!/^\s*import[^;]*from\s+['"][^'"]*lib\/batch\.js['"]/m.test(code),
      'static batch import found — opening this studio would download the whole batch engine');
    assert.ok(!/^\s*import\s+['"][^'"]*lib\/batch\.js['"]/m.test(code),
      'side-effect static batch import found');
    assert.match(code,/import\(['"]\.\.\/lib\/batch\.js['"]\)/,
      'dynamic batch import missing');
    assert.match(code,/createLazyLoader\(\(\)=>import\(['"]\.\.\/lib\/batch\.js['"]\)\)/,
      'batch load must go through createLazyLoader (retry + no cached rejection)');
    assert.match(code,/from ['"]\.\.\/lib\/load-module\.js['"]/);
  });
}

test('batch entry points are destructured from the lazy load, not imported',()=>{
  assert.match(imageAll(),/\{processImagesInBatch\}=await loadBatch\(\)/);
  assert.match(src(TOOLS.audio),/\{analyzeAudioInBatch\}=await loadBatch\(\)/);
  assert.match(src(TOOLS.caption),/\{validateCaptionsInBatch\}=await loadBatch\(\)/);
  assert.match(src(TOOLS.delivery),/\{hashFilesInBatch\}=await loadBatch\(\)/);
  assert.match(src(TOOLS.delivery),/\{packageZipInBatch\}=await loadBatch\(\)/);
});

test('loading + retry affordance text exists at every batch site',()=>{
  const image=imageAll()+src('../js/lib/i18n-image.js'),audio=src(TOOLS.audio)+src('../js/lib/i18n-audio.js'), // Round 18 catalogue
        caption=src(TOOLS.caption)+src('../js/lib/i18n-caption.js'),delivery=src(TOOLS.delivery)+src('../js/lib/i18n-delivery.js'); // Round 17/19 catalogues
  // Button-triggered sites: loading status, error naming the retry press.
  assert.match(image,/Loading batch engine…/);
  assert.match(image,/again to retry/);
  assert.match(delivery,/Loading packaging engine…/);
  assert.match(delivery,/again to retry/);
  // Auto-run sites: explicit Retry button wired to a wait loop, plus
  // loading text on the existing engine label.
  for(const [label,code] of [['audio',audio],['caption',caption],['delivery',delivery]]){
    assert.match(code,/Retry loading (analysis|batch|hashing) engine/,
      `${label}: retry button missing`);
    assert.match(code,/waitForRetry/,`${label}: retry wait loop missing`);
    assert.match(code,/loading batch engine…/,`${label}: loading state missing`);
    assert.match(code,/could not be loaded/,`${label}: load error state missing`);
  }
});

// --- Static scan: object-URL / bitmap leak guards at audited sites ---------

test('audio.js: every createObjectURL has a revoke path (replace/reset/teardown)',()=>{
  const code=src(TOOLS.audio);
  const creates=(code.match(/URL\.createObjectURL/g)||[]).length;
  const revokes=(code.match(/URL\.revokeObjectURL/g)||[]).length;
  // Round 64: third site is the A07 voice/noise enhance preview.
  assert.equal(creates,3); // main player + processed preview + A07 enhance preview
  assert.ok(revokes>=5,`expected revoke sites for replace/reset/dispose, saw ${revokes}`);
  // A07 enhance preview: previous URL revoked on re-run and the
  // live URL revoked via the registered disposer (Reset/teardown).
  assert.match(code,/registerDisposer\(\(\)=>\{if\(enhanceUrl\)URL\.revokeObjectURL\(enhanceUrl\);\}\);/);
  assert.match(code,/if\(enhanceUrl\)URL\.revokeObjectURL\(enhanceUrl\);\s*\n\s*enhanceUrl=URL\.createObjectURL\(blob\);/);
  // Main player: revoked on replace, Reset and route teardown.
  assert.match(code,/disposePlayer\(\);disposePreviews\(\);/);
  // Round 67: reset/remove share unloadTool(); teardown delegates
  // to watchToolMount (session-file.js) with the same disposers.
  assert.match(code,/generation\+\+;loading=false;currentFile=null;blocked=false;\s+disposePlayer\(\);disposePreviews\(\);out\.replaceChildren\(\)/);
  assert.match(code,/onTeardown:\(\)=>\{generation\+\+;loading=false;\s+disposePlayer\(\);disposePreviews\(\);\}/);
  // Processed preview registers its dispose and encodes before revoking,
  // so a failed encode cannot strand a revoked URL in the player.
  assert.match(code,/registerDisposer\?\.\(dispose\)/);
  const preview=code.slice(code.indexOf('btn.onclick',code.indexOf('function previewPlayer')));
  assert.ok(preview.indexOf('encodeWav')<preview.indexOf('URL.revokeObjectURL(url)'),
    'preview must encode before revoking the previous URL');
  // Downloads go through ui.js downloadBlob/downloadText (revoke after a
  // delay there); no ad-hoc download URL is minted in this module.
  assert.ok(!/createElement\(['"]a['"]\)/.test(code));
});

test('image.js: bitmap close + fallback URL revoke on all loadImage paths',()=>{
  const code=src(TOOLS.image);
  const loadImage=code.slice(code.indexOf('async function loadImage'),
    code.indexOf('function drawTo'));
  assert.match(loadImage,/bmp\.close\(\)/);              // empty bitmap + dispose
  assert.match(loadImage,/URL\.revokeObjectURL\(url\)/); // fallback dispose
  assert.match(loadImage,/img\.onerror=\(\)=>\{dispose\(\);/);
  assert.match(loadImage,/disposed/);                    // idempotent dispose
  assert.equal((code.match(/URL\.createObjectURL/g)||[]).length,1);
});

test('image.js I13: logo swapped only after successful decode, disposed via registerDisposer',()=>{
  // Round 49: I13 build lives in lazy image-compose.js as buildI13.
  const code=src('../js/tools/image-compose.js');
  const i13=code.slice(code.indexOf('buildI13:'),code.indexOf('buildI14:'));
  assert.match(i13,/registerDisposer\(\(\)=>\{logoGeneration\+\+;if\(logo\)\{logo\.dispose\(\);logo=null;\}\}\)/);
  // Decode-then-swap ordering: old logo disposed only after next exists,
  // so a failed pick never leaves `logo` pointing at a closed bitmap.
  assert.ok(i13.indexOf('await loadImage(f)')<i13.indexOf('if(logo)logo.dispose()'),
    'logo must decode before the old logo is disposed');
  assert.match(i13,/gen!==logoGeneration\)\{next\.dispose\(\);return;\}/,
    'superseded logo pick must dispose its bitmap');
  assert.match(i13,/next\.w\*next\.h>MAX_PIXELS\)\{next\.dispose\(\);/,
    'oversized logo must dispose before throwing');
});

test('image/audio: route-teardown observer disposes bitmaps and URLs',()=>{
  const image=src(TOOLS.image);
  // Round 68: image delegates to watchToolMount like audio/video.
  assert.match(image,/watchToolMount\(root,\{/);
  assert.match(image,/onTeardown:/);
  // Round 67: audio (and video) delegate mount/teardown watching to
  // watchToolMount in lib/session-file.js — same observer contract,
  // plus a was-connected guard so detached-render mounts are not
  // torn down before the router swaps them in.
  const audio=src(TOOLS.audio);
  assert.match(audio,/watchToolMount\(root,\{/);
  assert.match(audio,/onTeardown:/);
  const session=readFileSync(new URL('../js/lib/session-file.js',
    import.meta.url),'utf8');
  assert.match(session,/new MutationObserver/);
  assert.match(session,/connected&&!root\.isConnected/);
  assert.match(session,/observer\?\.disconnect\(\)/);
});

test('caption/delivery: no object URLs minted (downloads via ui.js helpers)',()=>{
  for(const rel of [TOOLS.caption,TOOLS.delivery]){
    const code=src(rel);
    assert.ok(!code.includes('createObjectURL'),
      'new object-URL site needs a revoke audit before it lands');
    assert.match(code,/download(Text|Blob)/);
  }
});
