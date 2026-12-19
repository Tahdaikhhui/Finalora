// Round 38 worker C: tool deepening pass 37 (thinnest measured).
// Metric: analysis+exports non-blank, non-comment source lines per
// tool id, excluding pass-35 (D09/D05/I07/D12/I14/E10/C09/E01) and
// pass-36 (C04/A02/A09/A10/I06/V03/V11/D01) tools. Thinnest
// remaining, across 5 studios:
//   C10 repair 52, I01 compress-target 62, C03 conversion 64,
//   I04 crop 68, A07 normalize 69, I12 rotate 71,
//   V07 contact-sheet 72, D07 page-preview 72
//   (I11 compare also 72; V07/D07 chosen for studio diversity,
//   image already has three).
// Hostile probes confirmed:
//   C10 1e12 remaining errors / 1e15 repaired chars reported
//       verbatim, empty/overlap counts beyond the recovered cues
//       and an unknown format clamped silently, multi-line
//       generated stamp forged a Markdown verdict line;
//   I01 1e9x1e9 source minted 1e18 pixels, a format carrying extra
//       words leaked into reasons, multi-line generated stamp;
//   C03 'SRT' threw on case alone, fractional tagged count and
//       1e12 structural errors passed/clamped silently, caller
//       same-format flag never cross-checked;
//   I04 1e9x1e9 source passed Ready, crop over the 64 MP canvas
//       guard passed, multi-line generated stamp;
//   A07 caller gain/result/direction/silent lies passed Ready,
//       peak -1000 dBFS minted a +999 dB gain, RMS with no peak
//       was not flagged, multi-line generated stamp;
//   I12 flipH:'no' mirrored the image and passed Ready;
//   V07 1e12 s duration passed Ready, width rounded UP
//       (1920.6 -> 1921), fractional count/cols floored silently,
//       enum case threw, no Passed: reason, multi-line stamp;
//   D07 9999 DPI on a 10x10 px render and a 1e9x1e9 px render
//       passed Ready, fractional page/total floored silently,
//       non-right-angle rotation unflagged, no Passed: reason,
//       multi-line generated stamp.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged (inconsistentFacts) and verdict downgraded,
// hostile-input normalisation, single-line filenames/generated
// stamps, fuller exports. No new UI strings, so no catalogue keys;
// caption/document text never exported (counts/geometry only).
// Export bytes change on purpose; lazy hash pins needing parent
// update: I01 (round28-image-lazy), C03 (round30-caption-lazy),
// A07 (round30-audio-lazy), V07 (round30-video-lazy),
// D07 (round29-document-lazy). C10/I04/I12 have no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {subtitleRepairAnalysis,subtitleRepairExports}
  from '../js/lib/caption-analysis-edit.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {conversionReportAnalysis,conversionReportExports}
  from '../js/lib/caption-analysis-convert.js';
import {cropAnalysis,cropExports,rotateAnalysis,rotateExports}
  from '../js/lib/image-analysis-geometry.js';
import {normalizeAnalysis,normalizeExports}
  from '../js/lib/audio-analysis-edit.js';
import {contactSheetAnalysis,contactSheetExports}
  from '../js/lib/video-analysis-frames.js';
import {pagePreviewAnalysis,pagePreviewExports}
  from '../js/lib/document-analysis-render.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('C10: derived per-cue facts, passed reason, fuller exports',()=>{
  const ex=subtitleRepairExports({format:'srt',cuesRecovered:4,
    changeCount:2,originalChars:1000,repairedChars:900},
    {fileName:'a\n.srt',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.changesPerCue,0.5);
  assert.equal(ex.analysis.nonEmptyCues,4);
  assert.equal(ex.analysis.repairedCharsPerCue,225);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('C10 hostile: absurd counts capped/flagged, unknown format',()=>{
  const a=subtitleRepairAnalysis({format:'xyz',cuesRecovered:2,
    remainingErrorCount:1e12,overlapsRemaining:99,emptyCues:99,
    originalChars:0,repairedChars:1e15});
  assert.equal(a.remainingErrorCount,100000);
  assert.equal(a.repairedChars,null);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  const cleanButLying=subtitleRepairAnalysis({format:'bogus',
    cuesRecovered:3});
  assert.equal(cleanButLying.inconsistentFacts,true);
  assert.match(cleanButLying.verdict,/^Warning — inconsistent/);
});

test('I01: derived bits/pixel + MiB, passed reason, exports',()=>{
  const ex=compressTargetExports({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg'},
    {fileName:'a\n.jpg',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.bitsPerPixel,3.086);
  assert.equal(ex.analysis.targetMiB,0.48);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I01 hostile: absurd dims refused, absurd bytes downgrade',()=>{
  assert.throws(()=>compressTargetAnalysis({width:1e9,height:1e9,
    sizeBytes:1000,targetBytes:500}),/implausibly large/);
  const a=compressTargetAnalysis({width:100,height:100,
    sizeBytes:2e10,targetBytes:1e10,format:'image/png\nVerdict: x'});
  assert.equal(a.format,'image/png');
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  assert.ok(!a.reasons.join(' ').includes('Verdict: x'));
});

test('C03: case-normalised formats, derived shares, exports',()=>{
  const ex=conversionReportExports({from:'SRT',to:'VTT',cueCount:4,
    taggedCues:1},{fileName:'a\n.srt',generatedAt:'x\ny'});
  assert.equal(ex.analysis.from,'srt');
  assert.equal(ex.analysis.taggedPct,25);
  assert.equal(ex.analysis.unaffectedCueLowerBound,3);
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  const clean=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:3,sameFormat:false});
  assert.match(clean.verdict,/^Ready/);
  assert.ok(clean.reasons.some(r=>/^Passed:/.test(r)));
});

test('C03 hostile: fractional/absurd counts, lying flags',()=>{
  const a=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:2.9,
    taggedCues:1.5,structuralErrors:1e12,sameFormat:true,
    stripTags:'yes',settingsDropped:1});
  assert.equal(a.cueCount,2);
  assert.equal(a.structuralErrors,100000);
  assert.equal(a.countsInconsistent,true);
  assert.match(a.verdict,/^Warning/);
});

test('I04: derived centre/edges, passed reason, fuller exports',()=>{
  const ex=cropExports({imgW:1000,imgH:500,x:100,y:50,width:800,
    height:400},{fileName:'a\n.png',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.centreXPct,50);
  assert.equal(ex.analysis.centreYPct,50);
  assert.equal(ex.analysis.edgesTouched,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/too_large,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I04 hostile: absurd source refused, over-guard crop fails',()=>{
  assert.throws(()=>cropAnalysis({imgW:1e9,imgH:1e9,width:10,
    height:10}),/implausibly large/);
  const a=cropAnalysis({imgW:20000,imgH:10000,x:0,y:0,
    width:20000,height:10000});
  assert.equal(a.tooLarge,true);
  assert.match(a.verdict,/^Failed — crop exceeds the canvas guard/);
});

test('A07: derived linear peak, passed reason, fuller exports',()=>{
  const ex=normalizeExports({peakDb:-6,rmsDb:-20,targetDb:-1,
    gainDb:5,resultPeakDb:-1,resultRmsDb:-15,direction:'up',
    silent:false},{fileName:'a\n.wav',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.peakLinear,0.5012);
  assert.equal(ex.analysis.callerFactsConsistent,true);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('A07 hostile: caller lies and absurd dB downgrade',()=>{
  const lie=normalizeAnalysis({peakDb:-6,rmsDb:-20,targetDb:-1,
    gainDb:99,resultPeakDb:0,direction:'down',silent:true});
  assert.equal(lie.gainDb,5,'derived, not caller copy');
  assert.equal(lie.callerFactsConsistent,false);
  assert.match(lie.verdict,/^Warning — peak\/RMS/);
  const absurd=normalizeAnalysis({peakDb:-1000,rmsDb:-1001,
    targetDb:-1});
  assert.equal(absurd.measurementsInconsistent,true);
  assert.match(absurd.verdict,/^Warning — peak\/RMS/);
  const rmsOnly=normalizeAnalysis({peakDb:null,rmsDb:-20,
    targetDb:-1});
  assert.equal(rmsOnly.inconsistentFacts,true);
  assert.match(rmsOnly.verdict,/^Failed — silent/);
});

test('I12: derived identity/aspect, passed reason, exports',()=>{
  const ex=rotateExports({width:100,height:50,degrees:0},
    {fileName:'a\n.png',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.identityTransform,true);
  assert.equal(ex.analysis.orientationChanged,false);
  assert.equal(ex.analysis.aspectIn,2);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/identity_transform,true/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I12 hostile: non-boolean flip does not mirror',()=>{
  const a=rotateAnalysis({width:100,height:50,degrees:90,
    flipH:'no'});
  assert.equal(a.flipH,false);
  assert.equal(a.mirrored,false);
  assert.equal(a.invalidRequest,true);
  assert.match(a.verdict,/^Warning/);
});

test('V07: derived grid fill, passed reason, fuller exports',()=>{
  const ex=contactSheetExports({durationSec:120,count:12,cols:4,
    width:1920,height:1080,format:'IMAGE/JPEG',
    labelMode:'INDEX-TIMESTAMP',qualityPct:88},
    {fileName:'a\n.mp4',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.format,'image/jpeg');
  assert.equal(ex.analysis.gridCells,12);
  assert.equal(ex.analysis.filledPct,100);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('V07 hostile: absurd duration, fractional facts downgrade',()=>{
  const a=contactSheetAnalysis({durationSec:1e12,count:12.9,
    cols:4.9,width:1920.6,height:1080.4,qualityPct:500});
  assert.equal(a.count,12);
  assert.equal(a.width,1920,'floored, never rounded up');
  assert.equal(a.qualityPct,null);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
});

test('D07: derived dpi/expected px, passed reason, exports',()=>{
  const ex=pagePreviewExports({page:2,total:12,pageWidthPt:595,
    pageHeightPt:842,requestedScale:1.4,scale:1.4,widthPx:833,
    heightPx:1178,dpi:101,rotation:0,canvasWidthPx:833,
    canvasHeightPx:1178},{fileName:'a\n.pdf',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.pagesBefore,1);
  assert.equal(ex.analysis.derivedDpi,100.8);
  assert.equal(ex.analysis.expectedWidthPx,833);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('D07 hostile: lying dpi/px downgrade, over-guard fails',()=>{
  const lie=pagePreviewAnalysis({page:1,total:5,pageWidthPt:595,
    pageHeightPt:842,scale:1,widthPx:10,heightPx:10,dpi:9999,
    rotation:45});
  assert.equal(lie.rotationDeg,null);
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/^Warning — inconsistent/);
  const huge=pagePreviewAnalysis({page:1,total:5,pageWidthPt:595,
    pageHeightPt:842,scale:20,widthPx:11900,heightPx:16840,
    dpi:1440});
  assert.equal(huge.tooLarge,true);
  assert.match(huge.verdict,/^Failed — render exceeds/);
});
