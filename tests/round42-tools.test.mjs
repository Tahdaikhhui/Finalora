// Round 42 worker C: tool deepening pass 41 (thinnest measured).
// Metric: non-blank, non-comment analysis lines per tool section in
// js/lib/*-analysis-*.js, excluding passes 38-40 (V12/I11/C05/I15/
// C06/A04/D03/E11, V01/V05/I03/I08/E06/A06/D08/C07, V06/I05/V10/I09/
// E09/A01/D10/C08). Thinnest eligible: E01 59, A02 69, C04 75,
// V11 83, V04 85, V09 87, A12 89 (no Passed:), C03 89, E04 91,
// D05 94. Chosen for studio diversity (image thinnest eligible I06
// taken over V09/C03/E04): E01, A02, C04, I06, V11, V04, A12, D05.
// Hostile probes confirmed before the fix:
//   E01 NFC/NFD duplicate names not flagged, numeric names Ready,
//       control chars in source names and '..' barely warned;
//   A02 boolean channels / string sample rate Ready, negative end
//       exported as endSec -1 with tail longer than the file;
//   C04 caller dropped=0 hid 2 derived drops, boolean/string facts
//       Ready, zero span across 5 kept cues Ready;
//   I06 1000000x1000000 (1e12 px) Ready, derived height 4096000;
//   V11 83 TB estimate Passed, boolean/string facts Ready;
//   V04 100000x100000 / 1e15 bytes / 1e12 s meta Passed, fractional
//       meta rounded silently, multi-line stamp forged a verdict;
//   A12 999 channels / 1e12 s / momentary below integrated Passed,
//       fractional clipping floored to 0 and Passed, no Passed:
//       reason, multi-line stamp forged a verdict line;
//   D05 rotate 720 silently became 0 and Ready, boolean page Ready,
//       100000-page plan Ready.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons, single-line stamps, fuller exports.
// No new UI strings, so no catalogue keys; caption text never
// exported (C04 counts/timings only).
// Export bytes change on purpose; six lazy hash pins re-pinned for
// E01 (round29-delivery), A02+A12 (round30-audio), C04
// (round30-caption), V04+V11 (round30-video). I06/D05 have no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {renamePlanAnalysis,renamePlanExports}
  from '../js/lib/delivery-analysis-package.js';
import {waveformWindowAnalysis,waveformWindowExports}
  from '../js/lib/audio-analysis-inspect.js';
import {shiftAnalysis,shiftExports}
  from '../js/lib/caption-analysis-convert.js';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {sizeEstimateAnalysis,sizeEstimateExports}
  from '../js/lib/video-analysis-encode.js';
import {specCheckAnalysis,specCheckExports}
  from '../js/lib/video-analysis-inspect.js';
import {audioQualityVerdict,audioQualityExports}
  from '../js/lib/audio-analysis-report.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('E01: NFC duplicates, non-string/control names, fuller exports',()=>{
  const nfd=renamePlanAnalysis([{from:'a',to:'café.txt'},
    {from:'b',to:'café.txt'}]);
  assert.equal(nfd.duplicateCount,1);
  assert.match(nfd.verdict,/^Failed/);
  const num=renamePlanAnalysis([{from:1,to:2}]);
  assert.equal(num.nonStringRows,1);
  assert.equal(num.inconsistentFacts,true);
  assert.match(num.verdict,/^Warning/);
  const ctrl=renamePlanAnalysis([{from:'ab',to:'c.txt'}]);
  assert.equal(ctrl.controlCharNames,1);
  assert.match(ctrl.verdict,/^Warning/);
  const dot=renamePlanAnalysis([{from:'a',to:'..'}]);
  assert.ok(dot.reasons.some(r=>/path segment/.test(r)));
  const ex=renamePlanExports([{from:'a.txt',to:'b.txt'}],
    {generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.longestFromBytes,5);
  assert.match(ex.csv,/longest_bytes/);
  assert.match(ex.csv,/longest_bytes,inconsistent_facts,verdict/);
  assert.match(ex.csv,/,5,false,Ready/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('A02: non-number facts and outside-file window downgrade',()=>{
  const bool=waveformWindowAnalysis({durationSec:10,channels:true,
    sampleRate:'48000'});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const neg=waveformWindowAnalysis({durationSec:10,startSec:-5,
    endSec:-1});
  assert.equal(neg.endSec,0);
  assert.equal(neg.tailSec,10);
  assert.equal(neg.inconsistentFacts,true);
  const ok=waveformWindowExports({durationSec:60,startSec:10,
    endSec:20,channels:2,sampleRate:48000},
    {fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.match(ok.analysis.verdict,/^Ready/);
  assert.equal(ok.analysis.requestedWindowSec,10);
  assert.equal(ok.analysis.totalSamplesPerChannel,2880000);
  assert.match(ok.csv,/total_samples_per_channel,2880000/);
  assert.ok(oneLine(JSON.parse(ok.json).generatedAt));
  assert.ok(!ok.markdown.includes('\n- Verdict: forged'));
});

test('C04: caller dropped lie, non-number facts, zero span',()=>{
  const lie=shiftAnalysis({offsetMs:-1000,cueCount:10,kept:8,
    dropped:0});
  assert.equal(lie.dropped,2,'derived, not caller copy');
  assert.equal(lie.callerDropped,0);
  assert.equal(lie.inconsistentFacts,true);
  const bool=shiftAnalysis({offsetMs:true,cueCount:'10',kept:10});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const span=shiftAnalysis({offsetMs:100,cueCount:5,kept:5,
    firstStartMs:5000,lastEndMs:5000});
  assert.equal(span.inconsistentFacts,true);
  assert.match(span.verdict,/^Warning/);
  const ex=shiftExports({offsetMs:500,cueCount:3,kept:3,dropped:0,
    firstStartMs:1500,lastEndMs:6500,format:'srt'},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.averageCueSpanSec,1.667);
  assert.match(ex.csv,/average_cue_span_sec,1.667/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.ok(!ex.json.includes('SECRET'));
});

test('I06: absurd source/derived height downgrade, pixel facts',()=>{
  const huge=thumbnailSimAnalysis({width:1000000,height:1000000,
    sizes:[{width:320}]});
  assert.equal(huge.inconsistentFacts,true);
  assert.match(huge.verdict,/^Warning/);
  const tall=thumbnailSimAnalysis({width:100,height:100000,
    sizes:[{width:4096}]});
  assert.equal(tall.inconsistentFacts,true);
  const str=thumbnailSimAnalysis({width:'800',height:600,
    sizes:[{width:320,label:42}]});
  assert.equal(str.inconsistentFacts,true);
  const ex=thumbnailSimExports({width:1280,height:720,
    sizes:[{width:360,label:'feed'},{width:120,label:'small'}]},
    {fileName:'a\n.png',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.sourcePixels,921600);
  assert.equal(ex.analysis.smallestPixels,120*68);
  assert.match(ex.csv,/source_pixels/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V11: absurd estimate and non-number facts downgrade',()=>{
  const absurd=sizeEstimateAnalysis({durationSec:604800,
    videoMbps:1000,audioKbps:100000});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  const bool=sizeEstimateAnalysis({durationSec:true,
    videoMbps:'10',audioKbps:128});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:500e6},
    {generatedAt:'x\n- Verdict: forged'});
  assert.ok(ex.analysis.estimatedGiB>0);
  assert.equal(ex.analysis.durationHours,0.167);
  assert.match(ex.csv,/estimated_gib/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 76: forged stamp drops whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V04: absurd/fractional meta downgrades Passed, stamp safe',()=>{
  const absurd=specCheckAnalysis([['a','Passed','ok']],
    {width:100000,height:100000,sizeBytes:1e15,durationSec:1e12});
  assert.equal(absurd.metaInconsistent,true);
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  const frac=specCheckAnalysis([['a','Passed','ok']],
    {width:1920.5,height:1080,sizeBytes:100,durationSec:10});
  assert.equal(frac.metaInconsistent,true);
  assert.match(frac.verdict,/^Warning/);
  const ex=specCheckExports([['a','Passed','ok']],
    {width:1920,height:1080,sizeBytes:10485760,durationSec:60},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sizeGiB,0.01);
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('A12: absurd/fractional facts downgrade, Passed: reason',()=>{
  const absurd=audioQualityVerdict({peakDbfs:-3,clippingSamples:0,
    integratedLufs:-14,momentaryMaxLufs:-40,shortTermMaxLufs:-10,
    rmsDbfs:[-20],durationSec:1e12,channels:999});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  const frac=audioQualityVerdict({peakDbfs:-3,clippingSamples:0.5,
    integratedLufs:-14});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning/);
  const str=audioQualityVerdict({peakDbfs:'-3',clippingSamples:'0',
    integratedLufs:'-14'});
  assert.equal(str.inconsistentFacts,true);
  const ex=audioQualityExports({peakDbfs:-3,clippingSamples:0,
    integratedLufs:-16,rmsDbfs:[-20,-21],shortTermMaxLufs:-12,
    durationSec:60,channels:2},
    {fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.verdict.verdict,/^Passed/);
  assert.ok(ex.verdict.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.verdict.rmsChannelCount,2);
  assert.equal(ex.verdict.durationMinutes,1);
  assert.match(ex.csv,/inconsistentFacts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 71 pass 66: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D05: rotate 720, boolean page, huge plan downgrade',()=>{
  const rot=organizePlanAnalysis([{page:1,rotate:720},{page:2}]);
  assert.equal(rot.inconsistentFacts,true);
  assert.match(rot.verdict,/^Warning/);
  const bool=organizePlanAnalysis([{page:true},{page:2}]);
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const huge=organizePlanAnalysis(
    Array.from({length:10001},(_,i)=>({page:i+1})));
  assert.equal(huge.inconsistentFacts,true);
  assert.match(huge.verdict,/^Warning/);
  const ex=organizePlanExports(
    [{page:2,rotate:90},{page:1},{page:3,remove:true}],
    {fileName:'a\n.pdf',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.movedPct,100);
  assert.equal(ex.analysis.rotatedPct,50);
  assert.match(ex.csv,/moved_pct,rotated_pct/);
  assert.match(ex.csv,/,100,50,false,Ready/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});
