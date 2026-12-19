// Round 31 worker B: tool deepening pass 30 (thinnest measured).
// Measurement (analysis+exports source lines, passed-reason presence,
// before this pass; recent passes 28/29 tools excluded):
//   V10 segmentVerdict 20+14=34, no passed-reason, end past source
//       inflated pctOfSource, negative sourceBytes estimated anyway
//   I01 compressTarget 21+13=34, no passed-reason, fractional
//       dimensions/bytes and multi-line format/file name leaked
//   D03 split          35+10=45, no passed-reason, per-page loop
//       (hostile total hangs), multi-line labels, duplicate labels
//       unflagged, exports summary-thin
//   C03 conversion     30+20=50, dropped/invalid counts passed as
//       Ready when caller omitted the loss note, over-total counts
//       clamped silently, multi-line file name in exports
//   E03 duplicate      26+29=55, caller redundant/wasted/unique
//       totals trusted, hashedCount counted unhashed rows
//   A07 normalize      40+16=56, RMS-above-peak / peak above 0 dBFS
//       noted but verdict stayed Ready, no passed-reason
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged and verdict downgraded, hostile-input
// normalisation, single-line filenames, fuller exports. No new UI
// strings, so no catalogue keys (total stays 3,401); caption text is
// never exported. Export bytes for these six tools change on purpose
// (lazy hash pins in round28/29/30 lazy tests need coordinator update).
import test from 'node:test';
import assert from 'node:assert/strict';
import {segmentVerdictAnalysis,segmentPlanExports}
  from '../js/lib/video-analysis-encode.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {normalizeAnalysis,normalizeExports}
  from '../js/lib/audio-analysis-edit.js';
import {conversionReportAnalysis,conversionReportExports}
  from '../js/lib/caption-analysis-convert.js';
import {splitAnalysis,splitExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {duplicateGroups,duplicateAnalysis,duplicateExports}
  from '../js/lib/delivery-analysis-integrity.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V10: effective end derived, passed reason, fuller exports',()=>{
  const a=segmentVerdictAnalysis({durationSec:120,startSec:10,endSec:40,
    sourceBytes:12_000_000,format:'webm'});
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.effectiveLengthSec,30);
  assert.equal(a.pctOfSource,25);
  assert.equal(a.startPctOfSource,8.3);
  assert.equal(a.remainingAfterSec,80);
  assert.equal(a.capUtilisationPct,5);
  assert.equal(a.estimatedBytes,3_000_000);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=segmentPlanExports({durationSec:120,startSec:10,endSec:40,
    sourceBytes:12_000_000,format:'webm\nx'},
    {fileName:'clip\n.webm',generatedAt:'2026-12-19T00:00:00.000Z'});
  assert.match(ex.csv,/effective_length_sec,30/);
  assert.match(ex.csv,/cap_utilisation_pct,5/);
  assert.match(ex.csv,/remaining_after_sec,80/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).format));
});

test('V10 hostile: end past source, bad cap/bytes, start past end',()=>{
  const past=segmentVerdictAnalysis({durationSec:60,startSec:50,
    endSec:90,sourceBytes:6_000_000});
  assert.equal(past.truncatedBySource,true);
  assert.equal(past.effectiveLengthSec,10);
  assert.equal(past.pctOfSource,16.7,'share uses effective length');
  assert.equal(past.estimatedBytes,1_000_000);
  assert.match(past.verdict,/^Warning/);
  const badBytes=segmentVerdictAnalysis({durationSec:60,startSec:0,
    endSec:10,sourceBytes:-500.5});
  assert.equal(badBytes.sourceBytes,null);
  assert.equal(badBytes.estimatedBytes,null);
  assert.match(badBytes.verdict,/^Warning/);
  assert.match(segmentVerdictAnalysis({durationSec:60,startSec:0,
    endSec:10,maxSegmentSec:0}).verdict,/^Failed/);
  assert.match(segmentVerdictAnalysis({durationSec:60,startSec:60,
    endSec:70}).verdict,/^Failed/);
  assert.throws(()=>segmentVerdictAnalysis({durationSec:NaN,startSec:0,
    endSec:1}),/finite/);
  assert.throws(()=>segmentVerdictAnalysis({durationSec:60,startSec:0,
    endSec:Infinity}),/finite/);
});

test('I01: whole units, derived facts, passed reason, exports',()=>{
  const a=compressTargetAnalysis({width:4000.9,height:3000.2,
    sizeBytes:4_000_000.7,targetBytes:500_000.9,format:'IMAGE/JPEG\nx'});
  assert.equal(a.width,4000);assert.equal(a.sizeBytes,4_000_000);
  assert.equal(a.pixels,12_000_000);
  assert.equal(a.aspectRatio,1.3333);
  assert.equal(a.targetBytesPerPixel,0.042);
  assert.ok(oneLine(a.format));
  // Round 57 pass 56: fractional dimensions/bytes downgrade (caller
  // facts a real decode cannot produce) — no Passed reason.
  assert.ok(!a.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(a.verdict,/Warning|Failed/);
  const ex=compressTargetExports({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg'},
    {fileName:'a\n.jpg'});
  assert.match(ex.csv,/pixels,2073600/);
  assert.match(ex.csv,/target_bytes_per_pixel,/);
  assert.match(ex.csv,/saving_pct,37\.5/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('I01 hostile: lossless source, huge canvas, invalid facts',()=>{
  const png=compressTargetAnalysis({width:800,height:600,
    sizeBytes:100000,targetBytes:50000,format:'image/png'});
  assert.equal(png.losslessSource,true);
  assert.ok(png.reasons.some(r=>/lossless/.test(r)));
  const huge=compressTargetAnalysis({width:20000,height:10000,
    sizeBytes:50_000_000,targetBytes:5_000_000,format:'image/jpeg'});
  assert.equal(huge.veryLargeCanvas,true);
  assert.match(huge.verdict,/^Warning — very large canvas/);
  assert.throws(()=>compressTargetAnalysis({width:0.5,height:10,
    sizeBytes:100,targetBytes:50}),/positive/);
  assert.throws(()=>compressTargetAnalysis({width:10,height:10,
    sizeBytes:NaN,targetBytes:50}),/finite/);
  assert.throws(()=>compressTargetAnalysis({width:10,height:10,
    sizeBytes:100,targetBytes:-1}),/more than 0/);
});

test('A07: derived amplitude, passed reason, fuller exports',()=>{
  const a=normalizeAnalysis({peakDb:-6,rmsDb:-20,targetDb:-1});
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.amplitudeChangePct,77.8);
  assert.equal(a.noiseFloorRiseDb,5);
  assert.equal(a.measurementsInconsistent,false);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=normalizeExports({peakDb:-6,rmsDb:-20,targetDb:-1},
    {fileName:'ep\n.wav'});
  assert.match(ex.csv,/amplitude_change_pct,77\.8/);
  assert.match(ex.csv,/measurements_inconsistent,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('A07 hostile: impossible orderings downgrade, near-silence',()=>{
  const rmsAbove=normalizeAnalysis({peakDb:-6,rmsDb:-3,targetDb:-1});
  assert.equal(rmsAbove.measurementsInconsistent,true);
  assert.equal(rmsAbove.resultRmsDb,null);
  assert.match(rmsAbove.verdict,/^Warning — peak\/RMS/);
  const over=normalizeAnalysis({peakDb:2,rmsDb:-10,targetDb:-1});
  assert.equal(over.measurementsInconsistent,true);
  assert.equal(over.gainDb,-3);
  assert.match(over.verdict,/^Warning/);
  const quiet=normalizeAnalysis({peakDb:-70,rmsDb:-80,targetDb:-1});
  assert.match(quiet.verdict,/^Warning — near-silent|^Warning — large gain/);
  const noRms=normalizeAnalysis({peakDb:-6,targetDb:-1});
  assert.equal(noRms.crestFactorDb,null);
  assert.ok(noRms.reasons.some(r=>/stay unknown/.test(r)));
  assert.ok(!noRms.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(normalizeAnalysis({peakDb:NaN,targetDb:-1}).silent,true);
  assert.throws(()=>normalizeAnalysis({peakDb:-6,targetDb:Infinity}),
    /finite/);
});

test('C03: dropped counts are losses even without a loss note',()=>{
  const a=conversionReportAnalysis({from:'vtt',to:'srt',cueCount:10,
    settingsDropped:3,idsDropped:2});
  assert.match(a.verdict,/^Warning/,'previously passed as Ready');
  assert.equal(a.droppedCategoryTotal,5);
  assert.equal(a.affectedCueUpperBound,5);
  assert.ok(a.reasons.some(r=>/lose WebVTT settings/.test(r)));
  const invalid=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:4,invalidRanges:1});
  assert.match(invalid.verdict,/^Warning/);
  assert.ok(invalid.reasons.some(r=>/invalid timing/.test(r)));
  const clean=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:3});
  assert.match(clean.verdict,/^Ready/);
  assert.ok(clean.reasons.some(r=>/^Passed:/.test(r)));
});

test('C03 hostile: over-total counts flagged, text never exported',()=>{
  const a=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:3,
    taggedCues:999,settingsDropped:-2,losses:['SECRET cue text\nline']});
  assert.equal(a.taggedCues,3);
  assert.equal(a.settingsDropped,0);
  assert.equal(a.countsInconsistent,true);
  assert.match(a.verdict,/^Warning/);
  const ex=conversionReportExports({from:'vtt',to:'srt',cueCount:10,
    settingsDropped:3},{fileName:'s\n.vtt'});
  assert.match(ex.csv,/dropped_category_total,3/);
  assert.match(ex.csv,/counts_inconsistent,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(!('cues' in JSON.parse(ex.json)));
  const huge=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:1,
    losses:Array.from({length:500},(_,i)=>`loss ${i}`)});
  assert.ok(huge.lossCount<=50,'loss list capped');
});

test('D03: derived partition facts, passed reason, fuller exports',()=>{
  const a=splitAnalysis({mode:'ranges',total:10,
    parts:[{from:1,to:4},{from:5,to:10}]});
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.duplicatedPageCount,0);
  assert.equal(a.extraPageCopies,0);
  assert.equal(a.largestPartPages,6);
  assert.equal(a.averagePartPages,5);
  assert.equal(a.adjacentBoundaries,1);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=splitExports({total:10,parts:[{from:1,to:4},{from:5,to:10}]},
    {fileName:'a\n.pdf'});
  assert.match(ex.txt,/Extra copies: 0/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('D03 hostile: huge total, overlaps, gaps, duplicate labels',()=>{
  const huge=splitAnalysis({total:1_000_000_000,
    parts:[{from:1,to:500_000_000},{from:400_000_000,to:1_000_000_000}]});
  assert.equal(huge.uniquePages,1_000_000_000);
  assert.equal(huge.duplicatedPageCount,100_000_001);
  assert.equal(huge.duplicatedTruncated,true);
  assert.equal(huge.duplicatedPages.length,1000);
  assert.match(huge.verdict,/duplicated/);
  const gap=splitAnalysis({total:10,parts:[{from:3,to:5}]});
  assert.equal(gap.uncoveredPages,7);
  assert.deepEqual(gap.uncoveredRanges,[{from:1,to:2},{from:6,to:10}]);
  const labels=splitAnalysis({total:4,parts:[
    {from:1,to:2,label:'part\none'},{from:3,to:4,label:'part one'}]});
  assert.deepEqual(labels.duplicateLabels,['part one']);
  assert.match(labels.verdict,/duplicate output labels/);
  assert.ok(labels.parts.every(p=>oneLine(p.label)));
  assert.throws(()=>splitAnalysis({total:NaN,parts:[{from:1,to:1}]}),
    /finite/);
  assert.throws(()=>splitAnalysis({total:5,parts:[{from:4,to:2}]}),
    /1 <= from/);
});

test('E03: totals re-derived from group rows, passed reason',()=>{
  const result=duplicateGroups([
    {name:'a.mp4',size:100,sha256:'aaa'},
    {name:'b.mp4',size:100,sha256:'aaa'},
    {name:'c.mp4',size:100,sha256:'bbb'},
    {name:'unhashed.mp4',size:100,sha256:''}]);
  assert.equal(result.hashedCount,3,'unhashed row not counted');
  const a=duplicateAnalysis(result,{filesChecked:5,candidatesHashed:3});
  assert.equal(a.redundantCount,1);assert.equal(a.wastedBytes,100);
  assert.equal(a.duplicateBytes,200);
  assert.equal(a.wastedPctOfDuplicateBytes,50);
  assert.equal(a.uniqueCount,2);
  assert.equal(a.totalsInconsistent,false);
  const clean=duplicateAnalysis(duplicateGroups(
    [{name:'a.mp4',size:1,sha256:'aaa'}]),
    {filesChecked:1,candidatesHashed:1});
  assert.match(clean.verdict,/^Ready/);
  assert.ok(clean.reasons.some(r=>/^Passed:/.test(r)));
});

test('E03 hostile: falsified totals cannot change the verdict',()=>{
  const lying={groups:[{sha256:'aaa',size:100,count:99,
      files:['a.bin','b.bin'],keep:'a.bin',redundant:['b.bin'],
      wastedBytes:999999}],
    groupCount:7,redundantCount:98,wastedBytes:999999,
    hashedCount:2,uniqueCount:1};
  const a=duplicateAnalysis(lying,{filesChecked:2,candidatesHashed:2});
  assert.equal(a.groupCount,1);
  assert.equal(a.redundantCount,1,'derived from rows, not caller 98');
  assert.equal(a.wastedBytes,100);
  assert.equal(a.totalsInconsistent,true);
  assert.match(a.verdict,/^Warning — exact duplicates/);
  const ex=duplicateExports(lying,{filesChecked:2,candidatesHashed:2});
  assert.equal(JSON.parse(ex.json).redundantCount,1);
  assert.equal(JSON.parse(ex.json).wastedBytes,100);
  // A malformed single-file "group" is not a duplicate.
  const malformed=duplicateAnalysis({groups:[{sha256:'x',size:10,
    files:['only.bin'],keep:'only.bin',redundant:[]}]},
    {filesChecked:1,candidatesHashed:1});
  assert.equal(malformed.groupCount,0);
  assert.match(malformed.verdict,/^Warning — duplicate totals/);
  // Multi-line names and fractional/negative sizes normalised.
  const messy=duplicateGroups([
    {name:'a\n.bin',size:100.9,sha256:'aa'},
    {name:'b\r.bin',size:-5,sha256:'aa'}]);
  assert.equal(messy.groups[0].sizeMismatch,true);
  assert.ok(messy.groups[0].files.every(oneLine));
  const zero=duplicateAnalysis(duplicateGroups([
    {name:'a',size:0,sha256:'e'},{name:'b',size:0,sha256:'e'}]),
    {filesChecked:2,candidatesHashed:2});
  assert.equal(zero.zeroByteGroups,1);
  assert.equal(zero.wastedPctOfDuplicateBytes,null);
});
