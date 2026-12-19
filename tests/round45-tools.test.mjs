// Round 45 worker C: tool deepening pass 44 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions in js/lib/*-analysis-*.js, plus Passed:
// reason presence, excluding tools deepened in passes 41-43
// (E01/A02/C04/I06/V11/V04/A12/D05, A09/A10/E12/C10/I01/I04/
// V09/D01, A02/I12/C04/I07/V06/C03/E04/D02). Thinnest eligible:
// V07 89, V12 90, A07/A08/A05(no Passed:)/E03/I15 92, E11/I09
// 93, I03/C01-C02 96, A04 98, A11 100, V03/V05/V08(no Passed:)/
// C05/C06 102, D11 104 (thinnest document tool). C12 quality
// analysis+exports is 66 with no Passed: reason (113 including
// its batch pair). Chosen for studio diversity (A07/E11/I09
// skipped): V07, V12, A08, A05, I15, E03, C12, D11.
// Hostile probes confirmed before the fix:
//   V07 boolean/string facts Ready, 60 frames in 1 ms Ready with
//       duplicate sample times, 160x90 source upscaled to cells
//       Ready + Passed:;
//   V12 boolean/string facts coerced, 1-byte 60 s video Passed,
//       base inconsistentFacts overwritten and its Passed: reason
//       kept inside a downgraded report, control-char guidance;
//   A08 boolean/string facts Ready, 1e12 s duration minting a
//       192 TB WAV Ready, caller keptSec lie unflagged, multi-
//       line generated stamp forged a verdict line;
//   A05 999 dB threshold Ready, boolean/string settings/regions
//       Ready, caller pct/speech trusted without a duration, no
//       Passed: reason, multi-line stamp forged a verdict line,
//       export rows were raw caller regions;
//   I15 zero-byte trial Ready + Passed: at 100% savings, string
//       target/original accepted, control-char label exported;
//   E03 same digest split into two groups unflagged, boolean/
//       string/absurd sizes and non-string names coerced, multi-
//       line stamp forged a verdict line;
//   C12 999 too-fast cues in 10 and 999% coverage unflagged,
//       boolean/string overlap cue numbers exported, zero-cue
//       batch file Passed, no Passed: reason, file/engine/stamp
//       lines could forge verdict lines;
//   D11 boolean/string sizes and numeric names coerced, NFC
//       duplicate names and unnamed files Ready + Passed:,
//       zero-byte file with a non-empty 64-hex hash unflagged.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons, single-line filenames/stamps, fuller
// exports. No new UI strings, so no catalogue keys; caption/
// document text never exported (counts/names/sizes only).
// Export bytes change on purpose; eight lazy hash pins re-pinned
// (V07 round30-video, A08+A05 round30-audio, I15 round28-image,
// E03 round29-delivery, C12 quality+batch round30-caption, D11
// round29-document; V12 has no pin).
import test from 'node:test';
import assert from 'node:assert/strict';
import {contactSheetAnalysis,contactSheetExports}
  from '../js/lib/video-analysis-frames.js';
import {videoReportExports}
  from '../js/lib/video-analysis-inspect.js';
import {trimAnalysis,trimExports}
  from '../js/lib/audio-analysis-edit.js';
import {silenceAnalysis,silenceExports}
  from '../js/lib/audio-analysis-levels.js';
import {trialEncodeAnalysis,trialEncodeExports}
  from '../js/lib/image-analysis-encode.js';
import {duplicateAnalysis,duplicateExports,duplicateGroups}
  from '../js/lib/delivery-analysis-integrity.js';
import {captionQualityAnalysis,captionQualityExports,
  captionBatchAnalysis,captionBatchExports}
  from '../js/lib/caption-analysis-validate.js';
import {documentInventoryAnalysis,documentInventoryExports}
  from '../js/lib/document-analysis-records.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');
const H='a'.repeat(64),H2='b'.repeat(64);

test('V07: non-number/duplicate-time/upscale downgrade, exports',()=>{
  const bool=contactSheetAnalysis({durationSec:true,count:'12',
    cols:true,width:'1920',height:1080});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  assert.ok(!bool.reasons.some(r=>/^Passed:/.test(r)));
  const tiny=contactSheetAnalysis({durationSec:0.001,count:60,
    cols:8,width:1920,height:1080});
  assert.equal(tiny.inconsistentFacts,true);
  assert.ok(tiny.distinctSampleTimes<60);
  assert.ok(tiny.duplicateSampleTimes>0);
  const up=contactSheetAnalysis({durationSec:60,count:12,
    width:160,height:90});
  assert.equal(up.upscaled,true);
  assert.match(up.verdict,/upscale/);
  const ex=contactSheetExports({durationSec:120,count:12,cols:4,
    width:1920,height:1080},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.distinctSampleTimes,12);
  assert.ok(ex.analysis.sheetRgbaMiB>0);
  assert.match(ex.csv,/distinct_sample_times/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V12: non-number/tiny facts downgrade, no kept Passed:',()=>{
  const bool=videoReportExports({fileName:42,type:'video/mp4',
    sizeBytes:'12000000',width:true,height:'1080',
    durationSec:'60'}).analysis;
  assert.equal(bool.inconsistentFacts,true);
  assert.ok(!bool.reasons.some(r=>/^Passed:/.test(r)));
  const tiny=videoReportExports({fileName:'a.mp4',
    type:'video/mp4',sizeBytes:1,width:1920,height:1080,
    durationSec:60}).analysis;
  assert.equal(tiny.tinyFile,true);
  assert.match(tiny.verdict,/^Warning/);
  assert.ok(!tiny.reasons.some(r=>/^Passed:/.test(r)));
  const ex=videoReportExports({fileName:'a.mp4',type:'video/mp4',
    sizeBytes:12000000,width:1920,height:1080,durationSec:60,
    lastModified:1766000000000},
    {generatedAt:'2026-12-19T00:00:00.000Z',
     presetGuidance:'guidance-v1'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.deepEqual(ex.analysis.missingFacts,[]);
  assert.equal(ex.analysis.sizePerMinuteMiB,11.444);
  assert.match(ex.csv,/missing_facts/);
  const ctrl=videoReportExports({fileName:'a.mp4',
    type:'video/mp4',sizeBytes:12000000,width:1920,height:1080,
    durationSec:60},{presetGuidance:'x\u0007y'});
  assert.equal(ctrl.analysis.inconsistentFacts,true);
  assert.ok(!ctrl.json.includes('\u0007'));
});

test('A08: non-number/absurd/caller-lie downgrade, stamp',()=>{
  const bool=trimAnalysis({durationSec:true,start:'0',end:'5',
    fadeSec:true});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const absurd=trimAnalysis({durationSec:1e12,start:0,end:1e12,
    fadeSec:1,channels:2,sampleRate:48000});
  assert.equal(absurd.inconsistentFacts,true);
  assert.equal(absurd.riffLimitExceeded,true);
  const lie=trimAnalysis({durationSec:60,start:10,end:20,
    fadeSec:1,keptSec:999,removedSec:0});
  assert.equal(lie.callerFactsConsistent,false);
  assert.equal(lie.keptSec,10);
  assert.match(lie.verdict,/^Warning/);
  const ex=trimExports({durationSec:120,start:30,end:90,
    channels:2,sampleRate:48000,requestedFadeSec:0.01},
    {fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.durationMinutes,2);
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('A05: absurd settings/regions downgrade, Passed:, exports',()=>{
  const thr=silenceAnalysis({regions:[]},
    {durationSec:60,thresholdDb:999,minSeconds:1});
  assert.equal(thr.inconsistentFacts,true);
  assert.match(thr.verdict,/^Warning/);
  const bool=silenceAnalysis({regions:[{start:true,end:'5'}]},
    {thresholdDb:true,durationSec:'60'});
  assert.equal(bool.inconsistentFacts,true);
  const caller=silenceAnalysis({regions:[{start:0,end:5}],
    silencePct:90,speechSec:95},{});
  assert.equal(caller.inconsistentFacts,true);
  assert.equal(caller.silencePct,5);
  const ex=silenceExports({regions:[{start:5,end:8}]},
    {durationSec:30,thresholdDb:-45,minSeconds:0.3,
     fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.averageRegionSec,3);
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I15: zero-byte/non-number/target downgrade, exports',()=>{
  const zero=trialEncodeAnalysis(
    [{label:'a',format:'image/jpeg',quality:80,bytes:0}],1000);
  assert.equal(zero.inconsistentFacts,true);
  assert.match(zero.verdict,/^Warning/);
  assert.ok(!zero.reasons.some(r=>/^Passed:/.test(r)));
  const target=trialEncodeAnalysis(
    [{label:'a',format:'image/jpeg',quality:80,bytes:100}],
    1000,{targetBytes:'500'});
  assert.equal(target.inconsistentFacts,true);
  assert.equal(target.targetBytes,null);
  const ctrl=trialEncodeAnalysis(
    [{label:'x\u0007y',format:'image/jpeg',quality:80,bytes:100}],
    1000);
  assert.equal(ctrl.inconsistentFacts,true);
  assert.ok(!ctrl.smallest.label.includes('\u0007'));
  const ex=trialEncodeExports(
    [{label:'JPEG q80',format:'image/jpeg',quality:80,
      bytes:400000},
     {label:'PNG',format:'image/png',quality:null,bytes:900000}],
    800000,{targetBytes:500000,fileName:'a\n.jpg',
      generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.targetPctOfOriginal,62.5);
  assert.equal(ex.analysis.pickSavingsPct,50);
  assert.match(ex.csv,/succeeded_pct/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('E03: split groups/non-number facts downgrade, stamp',()=>{
  const split=duplicateAnalysis({groups:[
    {sha256:H,size:0,files:['a','b']},
    {sha256:H,size:100,files:['c','d']}],hashedCount:4},
    {filesChecked:4});
  assert.equal(split.inconsistentFacts,true);
  const bool=duplicateAnalysis({groups:[
    {sha256:'abc',size:'100',files:[42,'b']}],hashedCount:true},
    {filesChecked:'10'});
  assert.equal(bool.inconsistentFacts,true);
  const cased=duplicateGroups([
    {name:'a.bin',size:100,sha256:'AA'.repeat(32)},
    {name:'b.bin',size:100,sha256:'aa'.repeat(32)}]);
  assert.equal(cased.groupCount,1);
  const ex=duplicateExports(duplicateGroups([
    {name:'a.mp4',size:1073741824,sha256:H},
    {name:'b.mp4',size:1073741824,sha256:H}]),
    {filesChecked:2,candidatesHashed:2,
     generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.wastedGiB,1);
  assert.match(ex.csv,/wastedGiB/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const ok=duplicateAnalysis(duplicateGroups(
    [{name:'a.mp4',size:1,sha256:'aaa'}]),
    {filesChecked:1,candidatesHashed:1});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
});

test('C12: absurd counts/coverage downgrade, Passed:, no text',()=>{
  const absurd=captionQualityAnalysis({format:'srt',cueCount:10,
    tooFast:999,avgCps:-5,
    stats:{coveragePct:999,spanSec:60,coveredSec:48,
      shortestCueSec:10,longestCueSec:1}});
  assert.equal(absurd.inconsistentFacts,true);
  assert.equal(absurd.coveragePct,80);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const pair=captionQualityAnalysis({format:'srt',cueCount:2,
    overlaps:[{a:true,b:'2',overlapMs:1e12,text:'SECRET'}]});
  assert.equal(pair.inconsistentFacts,true);
  assert.equal(typeof pair.overlaps[0].a,'number');
  const ex=captionQualityExports({format:'srt',cueCount:10,
    avgCps:12,stats:{coveragePct:80,spanSec:60,coveredSec:48},
    text:'SECRET cue text'},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.uncoveredSec,12);
  assert.equal(ex.analysis.cuesPerMinute,10);
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C12 batch: zero-cue/non-number downgrade, Passed:, stamp',()=>{
  const zero=captionBatchAnalysis([{name:'a.srt',format:'srt',
    cueCount:0,errorCount:0,overlapCount:0,tooFast:0,
    longLineCues:0,avgCps:0}]);
  assert.equal(zero.rows[0].verdict,'Failed');
  assert.match(zero.verdict,/^Failed/);
  const bool=captionBatchAnalysis([{name:'a.srt',format:'srt',
    cueCount:true,errorCount:0,overlapCount:0,tooFast:0,
    longLineCues:0,avgCps:-1}]);
  assert.equal(bool.inconsistentFacts,true);
  assert.ok(!bool.reasons.some(r=>/^Passed:/.test(r)));
  const ex=captionBatchExports([{name:'a.srt',format:'srt',
    cueCount:10,errorCount:0,overlapCount:0,tooFast:0,
    longLineCues:0,avgCps:12,errors:[{message:'SECRET'}]}],
    {engine:'Worker',generatedAt:'x\n- Verdict: forged'});
  // Round 76: errors list contradicting errorCount downgrades.
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.ok(!ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.inconsistentFacts,true);
  const clean=captionBatchExports([{name:'a.srt',format:'srt',
    cueCount:10,errorCount:0,overlapCount:0,tooFast:0,
    longLineCues:0,avgCps:12,errors:[]}],
    {engine:'Worker'});
  assert.match(clean.analysis.verdict,/^Passed/);
  assert.ok(clean.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(clean.analysis.passedPct,100);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const forged=captionBatchExports([{name:'a.srt',format:'srt',
    cueCount:10,errorCount:0,overlapCount:0,tooFast:0,
    longLineCues:0,avgCps:12}],
    {engine:'x\n- Verdict: forged'});
  assert.ok(!forged.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(forged.json).engine,null); // Round 76: forged engine drops whole
});

test('D11: duplicate/unnamed/non-number downgrade, exports',()=>{
  const dup=documentInventoryAnalysis([
    {name:'café.txt',size:10,sha256:H},
    {name:'cafe\u0301.txt',size:10,sha256:H2}]);
  assert.equal(dup.duplicateNameCount,1);
  assert.match(dup.verdict,/duplicate file names/);
  assert.ok(!dup.reasons.some(r=>/^Passed:/.test(r)));
  const bool=documentInventoryAnalysis(
    [{name:42,size:true,sha256:'abc'}]);
  assert.equal(bool.inconsistentFacts,true);
  const zero=documentInventoryAnalysis(
    [{name:'a',size:0,sha256:H}]);
  assert.equal(zero.inconsistentFacts,true);
  const future=documentInventoryAnalysis(
    [{name:'a',size:10,sha256:H,modified:'2999-01-01'}]);
  assert.equal(future.inconsistentFacts,true);
  const ex=documentInventoryExports([
    {name:'a.pdf',size:1073741824,type:'application/pdf',
     sha256:H,text:'SECRET document text'},
    {name:'b.pdf',size:1000,type:'application/pdf',sha256:H2}],
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.totalGiB,1);
  assert.equal(ex.analysis.hashedPct,100);
  assert.match(ex.csv,/duplicate_name_count/);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});
