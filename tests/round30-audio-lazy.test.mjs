// Round 30 worker B: Audio Lab lazy structural split.
// Before (gzip-9, static graph of js/tools/audio.js minus homepage
// graph, same method as tests/round29-delivery-lazy.test.mjs):
//   audio lazy extra 45,171 gz (margin 9,829 under the 55,000 budget)
//     js/tools/audio.js 14,606 + lib/i18n-audio.js 7,688
//     + lib/analysis-audio.js 17,688 + lib/analysis-shared.js 1,737
//     + lib/audio-math.js 3,452
// After: 26,337 gz (audio.js 15,197 incl. loader glue +
// i18n-audio 7,688 + audio-math 3,452) — an 18,834 gz saving, margin
// 28,663. The verdict/report builders moved verbatim into four
// per-tool-group modules (audio-analysis-inspect/levels/edit/
// report.js), dynamically imported on file pick (A05 on detect,
// A03/A04/A11/A12 after their batch job) via createLazyLoader
// (Round 28/29 pattern: loading state, honest failure copy + Retry,
// superseded guard). audio-math.js stays static (waveform/preview/
// WAV helpers shared by nearly every tool) and loudness.js was never
// statically pulled (only the lazy batch engine imports it), so
// neither could save lazy bytes. A04/A11 deepening lives in the lazy
// groups and does not touch the studio graph. Budgets not raised.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as barrel from '../js/lib/analysis-audio.js';
import * as inspect from '../js/lib/audio-analysis-inspect.js';
import * as levels from '../js/lib/audio-analysis-levels.js';
import * as edit from '../js/lib/audio-analysis-edit.js';
import * as report from '../js/lib/audio-analysis-report.js';
import {audioTools} from '../js/tools/audio.js';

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

test('round30 audio lazy: analysis groups out of the studio graph',()=>{
  const home=new Set(staticGraph('js/app.js'));
  const extra=staticGraph('js/tools/audio.js').filter(f=>!home.has(f));
  for(const lazy of ['js/lib/analysis-audio.js',
      'js/lib/analysis-shared.js','js/lib/loudness.js',
      'js/lib/audio-analysis-inspect.js',
      'js/lib/audio-analysis-levels.js',
      'js/lib/audio-analysis-edit.js',
      'js/lib/audio-analysis-report.js'])
    assert.ok(!extra.includes(lazy),lazy+' must not load with the studio');
  const total=sumGz(extra);
  assert.ok(total<=55_000,`audio lazy extra gz ${total} > 55000 budget`);
  // Round 33 re-baseline: lib/text.js (3,451 gz) moved from the
  // homepage graph to lazy-only, so this extra (studio minus
  // homepage) grows by that accounting shift alone; route bytes
  // are unchanged. Target raised by the shift, slack preserved;
  // the 55,000 budget above is untouched.
  // Round 64 re-baseline: A01 metadata-strip + A07 voice/noise
  // handler wiring and +40 audio catalogue keys took the extra
  // to 36,470; target 34,100 -> 37,000, slack preserved, the
  // 55,000 budget above is untouched. (media-clean.js itself is
  // lazy-loaded, off this static graph.)
  // Round 67 re-baseline: unified playground session file
  // (lib/session-file.js 2,926 gz + wrapper/banner wiring +10
  // catalogue keys) took the extra to 41,720; target
  // 37,200 -> 42,200, slack preserved, 55,000 budget untouched.
  assert.ok(total<=42_200,
    `audio lazy extra gz ${total} > 42200 Round-30 target re-baselined Rounds 33/54/64/65/67 (67: session-file playground) (was 45171)`);
  const audio=read('js/tools/audio.js');
  for(const mod of ['audio-analysis-inspect','audio-analysis-levels',
      'audio-analysis-edit','audio-analysis-report'])
    assert.ok(audio.includes(`import('../lib/${mod}.js')`),
      mod+' is dynamically imported');
  assert.doesNotMatch(audio,
    /^\s*import[^;]*from\s+'\.\.\/lib\/(analysis-audio|audio-analysis-)/m,
    'no static analysis import remains');
  // Loading + honest failure + working Retry (existing i18n keys only),
  // superseded pick / Reset / navigation guard.
  assert.match(audio,
    /createLazyLoader\(\(\)=>import\('\.\.\/lib\/audio-analysis-inspect\.js'\)\)/);
  assert.match(audio,/t\('common\.loading'\)/);
  assert.match(audio,/t\('tool\.loadFailed'\)/);
  assert.match(audio,/t\('tool\.loadFailedHint'\)/);
  assert.match(audio,/t\('common\.retry'\)/);
  assert.match(audio,/if\(!box\.isConnected\)return null;/);
  // All twelve tools lazy-load their group (A01/A02/A06 inspect,
  // A03/A04/A05 levels, A07-A10 edit, A11/A12 report).
  assert.equal((audio.match(/await loadAnalysis\(load/g)||[]).length,12);
  assert.deepEqual(Object.keys(audioTools).sort(),
    Array.from({length:12},(_,i)=>'A'+String(i+1).padStart(2,'0')));
});

test('round30 audio lazy: barrel exports unchanged, groups partition them',()=>{
  const groups=[inspect,levels,edit,report];
  const names=groups.flatMap(g=>Object.keys(g));
  assert.equal(names.length,27);
  assert.equal(new Set(names).size,27,'no export duplicated across groups');
  assert.deepEqual([...names].sort(),Object.keys(barrel).sort());
  for(const g of groups)
    for(const [name,fn] of Object.entries(g))
      assert.equal(barrel[name],fn,name+' is the same function via barrel');
});

test('round30 audio lazy: export bytes pinned (fixed-input hashes; pins updated Round 31/32/33/40/41/42/43/44/45 deepening (73: A10 pass-68; 72: A01 pass-67; 71: A12 pass-66; 67: A09 pass-62; 76: A06 pass-71; 64: A06 pass-59; 59: A08 pass-58; 58: A01/A10 pass-57; 57: A09 pass-56; 55: A12 pass-54; 54: A02 pass-53; 53: A07/A10 pass-52; 52: A09 pass-51; 51: A03 pass-50; 50: A01 pass-49; 48: A02/A10 pass-47; 46: pass-45 deepening; 45: A05/A08 pass-44))',()=>{
  const at='2026-12-19T00:00:00.000Z';
  const h=x=>createHash('sha256')
    .update([x.json,x.csv,x.markdown,x.txt].join('\n--\n')).digest('hex');
  // Builders from every lazy group except the two deepened in this
  // round (A04 clipping / A11 loudness, covered in
  // round30-audio-tools.test.mjs); hashes of the pre-split
  // analysis-audio.js output for these exact inputs.
  // Round 33 pass 32: A01 deepening changed these export bytes on
  // purpose (tests/round33-tools.test.mjs).
  // Round 41 pass 40: A01 absurd/non-audio/fractional guard + fuller exports changed bytes on purpose.
  assert.equal(h(inspect.audioMetadataExports(
    {fileName:'ep.mp3',type:'audio/mpeg',sizeBytes:960000,durationSec:60,
     sampleRate:48000,channels:2,samplesPerChannel:2880000},
    {generatedAt:at})),
    '90cee6745c542c2f489be3990ea36d877f6d3b02818c85e1d2c228ac66061659'); // Round 72 pass 67: A01 metadata deepening changed bytes on purpose
  assert.equal(h(inspect.waveformWindowExports(
    {durationSec:60,startSec:5,endSec:20,channels:2,shownChannels:2,
     sampleRate:48000},{fileName:'ep.wav',generatedAt:at})),
    '87bcc796fce022e1bb3f2b2eb0f98ceb9503767507ac872e61787972400168d2');
  assert.equal(h(inspect.channelReportExports(
    {perChannel:[{peakDb:-6,rmsDb:-20,dcOffset:0.001,zeroCrossingRate:900},
      {peakDb:-6.5,rmsDb:-21,dcOffset:-0.002,zeroCrossingRate:880}],
     correlation:0.8,stereo:{midRmsDb:-20.5,sideRmsDb:-26,widthDb:-5.5,
      monoPeakDb:-7}},{fileName:'ep.wav',generatedAt:at})),
    '624bb9c635d6b061c6979e8a8dd282b2da35fe893ac7176e961cbaeda83adc2e'); // Round 76 pass 71: A06 channel-report deepening changed bytes on purpose
  assert.equal(h(levels.peakExports(
    [{peak:0.5,peakDb:-6.02,rmsDb:-20},{peak:0.45,peakDb:-6.94,rmsDb:-21}],
    {fileName:'ep.wav',generatedAt:at})),
    '83ceb05ab4ab98b8fd8fae93393c1895aaa888b06b3a7c3f65722e66b7f44ad4');
  assert.equal(h(levels.silenceExports(
    levels.silenceSummary([{start:5,end:8},{start:20,end:22}],60),
    {thresholdDb:-45,minSeconds:0.3,durationSec:60,fileName:'ep.wav',
     generatedAt:at})),
    'fc59f657162f82650b09ce5ee1e805eb2a6b556737987db421957f7fd61388f0');
  // Round 47: A07 pin refreshed to the pass-45 output (stale pin
  // found while updating the A09 pass-46 pin below).
  assert.equal(h(edit.normalizeExports(
    {peakDb:-6,rmsDb:-20,targetDb:-1},{fileName:'ep.wav',generatedAt:at})),
    '2d20744ddc0283a18af95bca9446e2bd70b68364521dfe5c0aa244b9760e5cbf');
  assert.equal(h(edit.trimExports(
    {durationSec:60,start:10,end:40,channels:2,sampleRate:48000,
     requestedFadeSec:0.01},{fileName:'ep.wav',generatedAt:at})),
    'd98eb765117a44a9c2b85b8fae832ebe6b0b7a1d1cb3281d0d7d9cbcb5c58806');
  // Round 47 pass 46: A09 lying-total/WAV-rate guards + fuller exports changed bytes on purpose.
  assert.equal(h(edit.fadeExports(
    {durationSec:60,fadeInSec:1,fadeOutSec:2,curve:'equal-power',
     wavBytes:11520044},{fileName:'ep.wav',generatedAt:at})),
    '2cd5514604f3bd9c3a9dac89ee90a5c7f83cfa2ce25b220327c056dbee059aee');
  // Round 47: A10 pin refreshed to current output (stale pin found
  // while updating the A09 pass-46 pin above).
  assert.equal(h(edit.wavConvertExports(
    {durationSec:60,sourceRate:48000,targetRate:44100,sourceChannels:2,
     outputChannels:1,bitDepth:16,sourceBytes:960000},
    {fileName:'ep.wav',generatedAt:at})),
    '88491ed7d30681a61de0e7d7b482031cfbce440aee364e44389c60f95715d2a2');
  assert.equal(h(report.audioQualityExports(
    {peakDbfs:-3,clippingSamples:0,integratedLufs:-16,momentaryMaxLufs:-9,
     shortTermMaxLufs:-11,rmsDbfs:[-20,-21],durationSec:60,channels:2},
    {fileName:'ep.wav',generatedAt:at})),
    'f4cf95bb3471a57dffe3cab3d98007c0c55df23953c573f3d196b8bb3e456d3d');
});
