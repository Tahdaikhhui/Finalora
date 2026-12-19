// Round 30 worker A: Video Studio lazy structural split.
// Before (gzip-9, static graph of js/tools/video.js minus homepage
// graph, same method as tests/round29-delivery-lazy.test.mjs):
//   video lazy extra 47,651 gz (margin 7,349 under the 55,000 budget)
//     js/tools/video.js 17,410 + lib/i18n-video.js 9,561
//     + lib/analysis-video.js 16,233 + lib/analysis-shared.js 1,737
//     + lib/image-math.js 2,710
// After: 27,753 gz (video.js 18,192 incl. loader glue +
// i18n-video 9,561) — a 19,898 gz saving, margin 27,247. The
// verdict/report builders moved verbatim into five per-tool-group
// modules (video-analysis-inspect/geometry/frames/encode/
// overlay.js), dynamically imported on file pick or tool open
// (V11) via createLazyLoader (Round 28/29 pattern: loading state,
// honest failure copy + Retry, superseded guard); image-math.js
// also went pick/open-only lazy (merged into the inspect/geometry/
// encode loaders that use it), and V10's segment builders ride its
// existing merged V10 load. presets.js stays static (already on
// the homepage graph) and i18n-video stays static like the other
// studio catalogues. Budgets not raised. V01/V09 were deepened in
// the same round (pass 29, tests/round30-video-tools.test.mjs), so
// their export bytes — and V12's, which spreads the V01 analysis —
// intentionally differ from the pre-split hashes; every other
// builder below is hash-identical to the pre-split module.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as barrel from '../js/lib/analysis-video.js';
import * as inspect from '../js/lib/video-analysis-inspect.js';
import * as geometry from '../js/lib/video-analysis-geometry.js';
import * as frames from '../js/lib/video-analysis-frames.js';
import * as encode from '../js/lib/video-analysis-encode.js';
import * as overlay from '../js/lib/video-analysis-overlay.js';
import {videoTools} from '../js/tools/video.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

// Static graph: `import ... from` and `export ... from` both load the
// target eagerly, so both count; dynamic import() is lazy and is
// deliberately not followed (round27-compaction method).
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

test('round30 video lazy: analysis groups out of the studio graph',()=>{
  const home=new Set(staticGraph('js/app.js'));
  const extra=staticGraph('js/tools/video.js').filter(f=>!home.has(f));
  for(const lazy of ['js/lib/analysis-video.js',
      'js/lib/analysis-shared.js','js/lib/image-math.js',
      'js/lib/video-analysis-inspect.js',
      'js/lib/video-analysis-geometry.js',
      'js/lib/video-analysis-frames.js',
      'js/lib/video-analysis-encode.js',
      'js/lib/video-analysis-overlay.js'])
    assert.ok(!extra.includes(lazy),lazy+' must not load with the studio');
  const total=sumGz(extra);
  assert.ok(total<=55_000,`video lazy extra gz ${total} > 55000 budget`);
  // Round 33 re-baseline: lib/text.js (3,451 gz) moved from the
  // homepage graph to lazy-only, so this extra (studio minus
  // homepage) grows by that accounting shift alone; route bytes
  // are unchanged. Target raised by the shift, slack preserved;
  // the 55,000 budget above is untouched.
  // Round 64 re-baseline: V01 metadata-strip handler wiring,
  // V11 pass-59 deepening in the lazy encode group and +15
  // video catalogue keys took the extra to 36,591; target
  // 35,600 -> 37,000, slack preserved, 55,000 budget untouched.
  // (media-clean.js itself is lazy-loaded, off this graph.)
  // Round 67 re-baseline: unified playground session file
  // (lib/session-file.js 2,926 gz + wrapper/V11 banner wiring +10
  // catalogue keys) took the extra to 42,431; target
  // 37,200 -> 42,900 and margin floor 15,000 -> 12,000, slack
  // preserved, 55,000 budget untouched.
  assert.ok(total<=42_900,
    `video lazy extra gz ${total} > 42900 Round-30 target re-baselined Rounds 33/54/64/65/67 (67: session-file playground) (was 47651)`);
  assert.ok(55_000-total>12_000,
    `video lazy margin ${55_000-total} must exceed 12000`);
  const video=read('js/tools/video.js');
  for(const mod of ['video-analysis-inspect','video-analysis-geometry',
      'video-analysis-frames','video-analysis-encode',
      'video-analysis-overlay','image-math'])
    assert.ok(video.includes(`import('../lib/${mod}.js')`),
      mod+' is dynamically imported');
  assert.doesNotMatch(video,
    /^\s*import[^;]*from\s+'\.\.\/lib\/(analysis-video|video-analysis-|image-math\.js)/m,
    'no static analysis/image-math import remains');
  // Loading + honest failure + working Retry (existing i18n keys only),
  // superseded pick / Reset / navigation guard.
  assert.match(video,
    /createLazyLoader\(\(\)=>import\('\.\.\/lib\/video-analysis-inspect\.js'\)\)/);
  assert.match(video,/t\('common\.loading'\)/);
  assert.match(video,/t\('tool\.loadFailed'\)/);
  assert.match(video,/t\('tool\.loadFailedHint'\)/);
  assert.match(video,/t\('common\.retry'\)/);
  assert.match(video,/if\(!box\.isConnected\)return null;/);
  // Eleven tools lazy-load their group through loadAnalysis (V01-V09
  // and V12 on file pick, V11 on open); V10's segment builders ride
  // its existing merged loadV10 (plan + capabilities + encode group)
  // behind the same loading/failure/Retry panel.
  assert.equal((video.match(/await loadAnalysis\(load/g)||[]).length,11);
  assert.match(video,
    /import\('\.\.\/lib\/video-analysis-encode\.js'\)\]\);/);
  assert.deepEqual(Object.keys(videoTools).sort(),
    Array.from({length:12},(_,i)=>'V'+String(i+1).padStart(2,'0')));
});

test('round30 video lazy: barrel exports unchanged, groups partition them',()=>{
  const groups=[inspect,geometry,frames,encode,overlay];
  const names=groups.flatMap(g=>Object.keys(g));
  assert.equal(names.length,24);
  assert.equal(new Set(names).size,24,'no export duplicated across groups');
  assert.deepEqual([...names].sort(),Object.keys(barrel).sort());
  for(const g of groups)
    for(const [name,fn] of Object.entries(g))
      assert.equal(barrel[name],fn,name+' is the same function via barrel');
  // Group membership is by tool: inspect V01/V04/V12, geometry
  // V02/V03, frames V05/V07, encode V09/V10/V11, overlay V06/V08.
  assert.deepEqual(Object.keys(inspect).sort(),
    ['specCheckAnalysis','specCheckExports','videoMetadataAnalysis',
     'videoMetadataExports','videoReportExports']);
  assert.deepEqual(Object.keys(geometry).sort(),
    ['aspectRatioAnalysis','aspectRatioExports',
     'presetComparisonAnalysis','presetComparisonExports']);
  assert.deepEqual(Object.keys(frames).sort(),
    ['contactSheetAnalysis','contactSheetExports',
     'frameExtractAnalysis','frameExtractExports']);
  assert.deepEqual(Object.keys(encode).sort(),
    ['bitrateAnalysis','bitrateExports','segmentExportPlan',
     'segmentPlanExports','segmentVerdictAnalysis',
     'sizeEstimateAnalysis','sizeEstimateExports']);
  assert.deepEqual(Object.keys(overlay).sort(),
    ['safeZoneExports','safeZonePlan','thumbnailGenAnalysis',
     'thumbnailGenExports']);
});

test('round30 video lazy: export bytes pinned (fixed-input hashes; pins updated Round 31/32/40/41/42/44/45 deepening (73: V08 pass-68; 69: V02 pass-64; 67: V04/V06 pass-62 + V06 honest-name export title; 66: V03 pass-61; 76: V11 pass-71; 64: V11 pass-59; 59: V10 pass-58; 58: V08 pass-57; 57: V11 pass-56; 56: V02/V03 pass-55; 55: V05 pass-54; 54: V06 pass-53; 53: V07 pass-52; 52: V11 pass-51; 51: V04/V06 pass-50; 49: V05 pass-48; 48: V03 pass-47; 46: pass-45 deepening; 45: V07 pass-44))',()=>{
  const at='2026-12-19T00:00:00.000Z';
  const h=x=>createHash('sha256')
    .update([x.json,x.csv,x.markdown,x.txt].join('\n--\n')).digest('hex');
  // One or two builders per lazy group; hashes of the pre-split
  // analysis-video.js output for these exact inputs. V01/V09/V12
  // are excluded: pass-29 deepening changed their bytes on purpose
  // (asserted in tests/round30-video-tools.test.mjs).
  assert.equal(h(inspect.specCheckExports(
    [['Landscape 16:9','Passed','1920x1080'],
     ['Duration readable','Failed','unknown'],
     ['Vertical 9:16','Not applicable','not vertical']],
    {width:1920,height:1080,sizeBytes:12000000,durationSec:60},
    {fileName:'clip.mp4',generatedAt:at,guidance:'guidance-v1'})),
    '6030434a80b8c3aa5faee5b702a8adc85d2d80ab2a4ab5eb2bdac2e2ac8c88ed');
  assert.equal(h(geometry.presetComparisonExports(
    [{preset:'1080p',width:1920,height:1080,scale:1,fitW:1920,
      fitH:1080,padX:0,padY:0,fillCropW:1920,fillCropH:1080,
      fillRetainedPercent:100,verdict:'Exact match'},
     {preset:'720p',width:1280,height:720,scale:0.6667,fitW:1280,
      fitH:720,padX:0,padY:0,fillCropW:1280,fillCropH:720,
      fillRetainedPercent:100,verdict:'Same aspect'}],
    {width:1920,height:1080,fileName:'clip.mp4',generatedAt:at})),
    'c4054522896e8446eb3498a5455a5158fdc4e23c093d660a9e51edb702088d58'); // Round 69 pass 64: V02 preset deepening changed bytes on purpose
  assert.equal(h(geometry.aspectRatioExports(
    {width:1920,height:1080,crops:[{name:'16:9',width:1920,height:1080},
      {name:'9:16',width:608,height:1080},
      {name:'1:1',width:1080,height:1080}]},
    {fileName:'clip.mp4',generatedAt:at})),
    '5962eae7b63511f9a0593c6bf0f07d0f529dfce776f182dc11ed3fc50bf4d102');
  assert.equal(h(frames.frameExtractExports(
    {timestampSec:65,durationSec:120,width:1920,height:1080,
     scalePct:50,format:'image/jpeg',qualityPct:92,fps:25},
    {fileName:'clip.mp4',generatedAt:at})),
    '2f2e88b62c9dd1b6eb982aaa3799f301312f60364ea655995c98e9282dd10908');
  assert.equal(h(frames.contactSheetExports(
    {durationSec:120,count:12,cols:4,startPct:0,endPct:100,
     width:1920,height:1080,labelMode:'index-timestamp',
     format:'image/jpeg',qualityPct:88},
    {fileName:'clip.mp4',generatedAt:at})),
    '18ff2f6c4c1f2e79aad6f8aec8b995687fa1bec3ed422f2ead5dc47e4e3dc2ff');
  // Round 47 pass 46: V11 bitrate-mix guard + fuller exports changed bytes on purpose.
  assert.equal(h(encode.sizeEstimateExports(
    {durationSec:600,videoMbps:16,audioKbps:192,
     targetBytes:500_000_000},{generatedAt:at})),
    'e11e0503d26085fb1e5f9bb218ec18c8679321cac689a413672adc1b26ec8509'); // Round 76 pass 71: V11 size-estimate deepening changed bytes on purpose
  // Round 41 pass 40: V10/V06 absurd-fact guards + fuller exports changed bytes on purpose.
  // Round 47 pass 46: V10 non-number/format/lying-total guards + fuller exports changed bytes on purpose.
  assert.equal(h(encode.segmentPlanExports(
    {durationSec:120,startSec:10,endSec:40,sourceBytes:12_000_000,
     maxSegmentSec:600,format:'webm'},
    {fileName:'clip.webm',generatedAt:at})),
    'e8d69525ed1a6e4b10c1aa7f0eb4e94f0cbe1e1a7d2fb95c8389b17494244533');
  assert.equal(h(overlay.safeZoneExports(
    {preset:'shorts',width:1080,height:1920,
     zones:[['Top UI',0,0,100,12],['Bottom caption',0,78,100,22],
       ['Right rail',86,45,14,35]]},
    {fileName:'clip.mp4',generatedAt:at})),
    '21a2466cab109950594c5d2a344aa5c8e3044d59ec0c21b4c2b3c50b00e5615a');
  assert.equal(h(overlay.thumbnailGenExports(
    {width:1920,height:1080,durationSec:120,timestampSec:5,
     title:'Hello world',position:'bottom',textScale:1,
     barOpacity:0.55},{fileName:'clip.mp4',generatedAt:at})),
    '99dc86e65d0cefbecf7f65d7a76471eb54149e18bfb508bac4d1c0af5fdbdc7d');
});
