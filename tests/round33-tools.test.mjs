// Round 33 worker C: tool deepening pass 32 (thinnest measured).
// Metric: analysis+exports non-blank, non-comment source lines per
// tool id (function span to next export), passed-reason presence,
// excluding pass 30/31 tools (V10/I01/A07/C03/D03/E03,
// V04/I04/A08/C07/D08/E11) and, as in pass 31, the pass 28/29 tools
// for audio (A02/A09/A10). E02/E05 live in tools/delivery.js
// (~53/55 lines) and are not thinner than E08. Thinnest per studio:
//   V12 videoReportExports 28, exports-only, hostile lastModified
//       threw RangeError, future timestamp/multi-line generatedAt
//       passed silently, no completeness/aspect-fraction facts
//   I12 rotate 41, fractional dimensions, case-sensitive format,
//       absurd dimensions/angles, no Passed: reason/mirror facts
//   A01 audioMetadata 65, multi-line name/type, hostile channels/
//       rate minted absurd PCM estimates, no Passed: reason
//   C01/C02 validation 48 (shared), per-cue counts above cue count,
//       caller-trusted coverage, contradictory gap facts, issue
//       rows could forge report lines
//   D04 extract 45, ignored the pages[] sequence the handler passes
//       and trusted caller counts, impossible duplicated lists
//   E08 zipPackage 41, trusted caller plan totals/warnings entirely
//       (warnings:[] hid empty/over-guard entries)
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged and verdict downgraded, hostile-input
// normalisation, single-line filenames, fuller exports. No new UI
// strings, so no catalogue keys; caption text is never exported.
// Export bytes for A01/C01/E08 change on purpose (lazy hash pins in
// round29/30 lazy tests updated); V12/I12/D04 had no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {videoReportExports}
  from '../js/lib/video-analysis-inspect.js';
import {rotateAnalysis,rotateExports}
  from '../js/lib/image-analysis-geometry.js';
import {audioMetadataAnalysis,audioMetadataExports}
  from '../js/lib/audio-analysis-inspect.js';
import {validationAnalysis,validationExports}
  from '../js/lib/caption-analysis-validate.js';
import {extractAnalysis,extractExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {zipPackagePlan,zipPackageAnalysis,zipPackageExports}
  from '../js/lib/delivery-analysis-package.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V12: derived completeness/aspect fraction, passed reason',()=>{
  const ex=videoReportExports({fileName:'clip.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60,
    lastModified:1766000000000},
    {generatedAt:'2026-12-19T00:00:00.000Z',
     presetGuidance:'guidance-v1'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.aspectFraction,'16:9');
  assert.equal(ex.analysis.factsPresent,5);
  assert.equal(ex.analysis.completenessPct,100);
  assert.equal(ex.analysis.sizeMB,12);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed: report completeness/
    .test(r)));
  assert.match(ex.csv,/aspect_fraction,16:9/);
  assert.match(ex.csv,/completeness_pct,100/);
});

test('V12 hostile: out-of-range/future timestamp, forged lines',()=>{
  const huge=videoReportExports({fileName:'c.mp4',type:'video/mp4',
    sizeBytes:1000,width:640,height:360,durationSec:10,
    lastModified:1e20});
  assert.equal(huge.analysis.modifiedOutOfRange,true);
  assert.equal(huge.analysis.lastModifiedIso,null);
  assert.match(huge.analysis.verdict,/^Warning — inconsistent/);
  assert.match(huge.txt,/Last modified: out of range/);
  const future=videoReportExports({fileName:'c\n.mp4',type:'video/mp4',
    sizeBytes:1000,width:640,height:360,durationSec:10,
    lastModified:Date.parse('2027-01-01T00:00:00Z')},
    {generatedAt:'2026-12-19T00:00:00Z',
     presetGuidance:'g\ninjected'});
  assert.equal(future.analysis.modifiedAfterGenerated,true);
  assert.match(future.analysis.verdict,/^Warning/);
  assert.ok(!future.txt.includes('g\ninjected'));
  assert.ok(oneLine(JSON.parse(future.json).presetGuidance));
  const forged=videoReportExports({fileName:'c.mp4',type:'video/mp4',
    sizeBytes:1000,width:640,height:360,durationSec:10},
    {generatedAt:'2026-12-19T00:00:00Z\ninjected'});
  assert.equal(forged.analysis.generatedAtInvalid,true);
  assert.match(forged.analysis.verdict,/^Warning/);
  assert.ok(oneLine(JSON.parse(forged.json).generatedAt));
});

test('I12: derived mirror/swap/pixels, passed reason, exports',()=>{
  const a=rotateAnalysis({width:100,height:50,degrees:90,
    format:'IMAGE/PNG\n'});
  assert.equal(a.format,'image/png');
  assert.equal(a.dimensionsSwapped,true);
  assert.equal(a.mirrored,false);
  assert.equal(a.sourcePixels,5000);
  assert.equal(a.outputPixels,5000);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const mirror=rotateAnalysis({width:100,height:50,degrees:0,
    flipH:true});
  assert.equal(mirror.mirrored,true);
  assert.ok(mirror.reasons.some(r=>/mirrors the content/.test(r)));
  const ex=rotateExports({width:100,height:50,degrees:90},
    {fileName:'a\n.png',generatedAt:'2026-12-19\nx'});
  assert.match(ex.csv,/dimensions_swapped,true/);
  assert.match(ex.csv,/source_pixels,5000/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I12 hostile: fractional dims, absurd size/angle',()=>{
  const frac=rotateAnalysis({width:100.9,height:50,degrees:0});
  assert.equal(frac.width,100);
  assert.equal(frac.invalidRequest,true);
  assert.match(frac.verdict,/^Warning — part of the requested/);
  assert.throws(()=>rotateAnalysis({width:0.5,height:10}),/positive/);
  assert.throws(()=>rotateAnalysis({width:1e9,height:10}),
    /implausibly large/);
  const angle=rotateAnalysis({width:10,height:10,degrees:1e15});
  assert.equal(angle.invalidRequest,true);
  assert.match(angle.verdict,/^Warning/);
});

test('A01: derived completeness/Nyquist, passed reason, exports',()=>{
  const ex=audioMetadataExports({fileName:'ep.mp3',type:'audio/mpeg',
    sizeBytes:960000,durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2880000});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.nyquistHz,24000);
  assert.equal(ex.analysis.factsPresent,6);
  assert.equal(ex.analysis.durationMinutes,1);
  assert.equal(ex.analysis.bytesPerSecond,16000);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed: completeness/
    .test(r)));
  assert.match(ex.csv,/nyquist_hz,24000/);
  assert.match(ex.csv,/facts_present,6/);
});

test('A01 hostile: implausible channels/rate, forged name/type',()=>{
  const a=audioMetadataAnalysis({fileName:'a\n.mp3',
    type:'audio/\nmpeg',sizeBytes:960000,durationSec:60,
    sampleRate:4_000_000,channels:64,samplesPerChannel:2880000});
  assert.equal(a.implausibleFacts,true);
  assert.equal(a.decodedPcmBytes16Bit,null);
  assert.equal(a.pcmEquivalentKbps,null);
  assert.equal(a.totalSamples,null);
  assert.match(a.verdict,/^Warning/);
  assert.equal(a.fileName,''); // Round 72 pass 67: control-char name dropped whole
  assert.equal(a.type,null); // Round 72 pass 67: control-char type dropped whole
  const absurd=audioMetadataAnalysis({type:'audio/wav',
    sizeBytes:10_000_000_000,durationSec:1,sampleRate:48000,
    channels:2,samplesPerChannel:48000});
  assert.equal(absurd.containerAverageKbps,null);
  assert.match(absurd.verdict,/^Warning/);
  const zero=audioMetadataAnalysis({type:'audio/wav',sizeBytes:0,
    durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2880000});
  assert.equal(zero.containerAverageKbps,null);
  assert.ok(!zero.reasons.some(r=>/very low/.test(r)));
});

test('C01/C02: coverage derived, passed reason, fuller lines',()=>{
  const a=validationAnalysis({format:' SRT\n',cueCount:10,
    coveragePct:99,spanSec:60,coveredSec:48,avgCps:12});
  assert.equal(a.format,'srt');
  assert.equal(a.coveragePct,80);
  assert.equal(a.uncoveredSec,12);
  assert.equal(a.cuesPerMinute,10);
  assert.equal(a.inconsistentFacts,true,
    'caller coverage 99 contradicts covered/span');
  assert.match(a.verdict,/^Warning — inconsistent/);
  const clean=validationAnalysis({format:'vtt',cueCount:10,
    coveragePct:80,spanSec:60,coveredSec:48,avgCps:12});
  assert.match(clean.verdict,/^Passed/);
  assert.ok(clean.reasons.some(r=>/^Passed: 10 cue/.test(r)));
  const ex=validationExports({format:'vtt',cueCount:10,spanSec:60,
    coveredSec:48},{fileName:'a\n.vtt'});
  assert.match(ex.txt,/uncovered 12s/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('C01/C02 hostile: counts above cues, contradictory gaps',()=>{
  const a=validationAnalysis({format:'srt',cueCount:3,overlaps:9,
    tooFast:9,longLineCues:9,emptyCues:9,nonPositiveCues:0,
    spanSec:10,coveredSec:20,avgCps:-5,gapsOver2s:2,
    longestGapSec:1,
    issues:[{kind:'overlap',cue:'1\nVerdict: Passed',
      detail:'x\ninjected'}]});
  assert.equal(a.overlaps,2);
  assert.equal(a.tooFast,3);
  assert.equal(a.coveragePct,null);
  assert.equal(a.avgCps,null);
  assert.equal(a.inconsistentFacts,true);
  assert.equal(a.issueKindCounts.overlap,1);
  assert.ok(oneLine(a.issues[0].cue)&&oneLine(a.issues[0].detail));
  const ex=validationExports({format:'srt',cueCount:3,overlaps:1,
    issues:[{kind:'overlap',cue:'1 / 2',detail:'Overlap 500 ms'}]});
  assert.match(ex.csv,/overlap,1 \/ 2,Overlap 500 ms/);
});

test('D04: counts/order/omitted derived from pages sequence',()=>{
  const a=extractAnalysis({total:10,pages:[1,2,3,3,7],
    pageCount:99,uniquePages:99,label:''});
  assert.equal(a.pageCount,5);
  assert.equal(a.uniquePages,4);
  assert.deepEqual(a.duplicatedPages,[3]);
  assert.deepEqual(a.omittedPages,[4,5,6,8,9,10]);
  assert.equal(a.runs,3);
  assert.equal(a.inOrder,true);
  assert.equal(a.maxCopies,2);
  assert.equal(a.countsMismatch,true);
  assert.match(a.verdict,/^Warning — duplicated/);
  const ready=extractAnalysis({total:10,pages:[2,3,4,5,6,7]});
  assert.match(ready.verdict,/^Ready/);
  assert.ok(ready.reasons.some(r=>/^Passed:/.test(r)));
  const ex=extractExports({total:10,pages:[1,2,9]},
    {fileName:'d\n.pdf'});
  assert.match(ex.csv,/runs,2/);
  assert.match(ex.csv,/omitted_page_list,3 4 5 6 7 8 10/);
  assert.match(ex.txt,/Omitted: 3, 4, 5, 6, 7, 8, 10/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('D04 hostile: out-of-range pages, impossible dup list',()=>{
  const a=extractAnalysis({total:5,pages:[1,2,99,'x']});
  assert.equal(a.invalidPages,2);
  assert.equal(a.pageCount,2);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.throws(()=>extractAnalysis({total:5,pages:[]}),
    /non-empty/);
  assert.throws(()=>extractAnalysis({total:5,pages:[99]}),
    /no in-range/);
  const lying=extractAnalysis({total:10,pageCount:4,uniquePages:3,
    duplicatedPages:[1,2,3]});
  assert.deepEqual(lying.duplicatedPages,[],
    'three duplicated pages need at least three extra copies');
  assert.equal(lying.inconsistentFacts,true);
});

test('E08: derived totals/shares, passed reason, fuller exports',()=>{
  const plan=zipPackagePlan([{name:'a.mp4',size:900},
    {name:'notes.txt',size:100}],{folder:'delivery'});
  const a=zipPackageAnalysis(plan);
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.storedPct,90);
  assert.equal(a.compressibleBytes,100);
  assert.equal(a.averageEntryBytes,500);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=zipPackageExports(plan,
    {generatedAt:'2026-12-19T00:00:00Z\ninjected'});
  assert.match(ex.csv,/likely_stored/);
  assert.match(ex.markdown,/Likely stored: 90%/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('E08 hostile: caller warnings/totals cannot hide facts',()=>{
  const a=zipPackageAnalysis({folder:'../evil\nx',count:1,
    totalBytes:1,renamed:0,emptyCount:0,likelyStoredBytes:0,
    overGuard:false,maxTotalBytes:1000,warnings:[],
    entries:[{name:'a\n.mp4',entryName:'evil/a\n.mp4',sizeBytes:900,
      renamed:false,likelyStored:false,sharePct:1},
      {name:'empty.txt',entryName:'evil/empty.txt',sizeBytes:0},
      {name:'dup.txt',entryName:'EVIL/EMPTY.txt',sizeBytes:500}]});
  assert.equal(a.count,3);
  assert.equal(a.totalBytes,1400);
  assert.equal(a.overGuard,true);
  assert.equal(a.emptyCount,1);
  assert.equal(a.likelyStoredBytes,900);
  assert.deepEqual(a.duplicateEntryNames,['evil/empty.txt']);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Failed — over the local ZIP guard/);
  assert.ok(a.reasons.some(r=>/Empty \(0-byte\)/.test(r)));
  assert.ok(a.entries.every(e=>oneLine(e.entryName)));
  assert.throws(()=>zipPackagePlan([{name:'a',size:1}],
    {maxTotalBytes:NaN}),/finite/);
  assert.throws(()=>zipPackagePlan([{name:'a',size:1}],
    {maxTotalBytes:-1}),/positive/);
});
