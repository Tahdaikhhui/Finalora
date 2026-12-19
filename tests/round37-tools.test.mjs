// Round 37 worker C: tool deepening pass 36 (thinnest measured).
// Metric: analysis+exports non-blank, non-comment source lines per
// tool id, excluding tools deepened in passes 29-35 (rotation).
// Thinnest remaining, across 5 studios:
//   C04 shift 52, A02 waveform-window 54, A09 fade 56,
//   I06 thumbnail-sim 60, A10 wav-convert 63, V03 aspect 68,
//   V11 size-estimate 68, D01 pdf-metadata 70.
// Hostile probes confirmed:
//   C04 fractional counts, dropped/clamped/overlap counts beyond what
//       can exist, drops claimed for a positive shift, inverted and
//       absurd (1e15 ms) times and a zero-cue "shifted before zero"
//       verdict all leaked/passed;
//   A02 fractional channels, 1e12 s duration and 1e12 Hz rate minted
//       1e24 samples and passed, end-before-start unflagged, multi-line
//       generated stamp forged a Markdown verdict line;
//   A09 1e12 s clip passed Ready, fractional WAV bytes rounded up,
//       clamped:'yes' believed, curve case-sensitive;
//   A10 1e12 Hz rates minted 4e21-byte WAV and passed, fractional
//       channels floored silently, zero-byte source unflagged;
//   I06 fractional source rounded UP (1280.6 -> 1281), 1e9x1e9 source
//       passed, duplicate labels unflagged;
//   V03 fractional frame rounded up, 1e9x1e9 passed exact, a no-dims
//       "9:16" crop claiming 100% retained of a 16:9 frame passed,
//       oversize crop still Passed exact, duplicate names unflagged;
//   V11 1e12 s / 1e9 Mbps minted 1e26-byte estimates, a 0-byte
//       estimate from non-zero bitrates was Ready, no passed-reason;
//   D01 fractional pages/size floored silently, 99 distinct sizes on
//       2 scanned pages believed, zero-byte 10-page PDF Passed.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged (inconsistentFacts) and verdict downgraded,
// hostile-input normalisation, single-line filenames/generated
// stamps, fuller exports. No new UI strings, so no catalogue keys;
// caption/document text never exported (counts/geometry only; D01
// declared metadata as before).
// Export bytes change on purpose; lazy hash pins needing parent
// update: C04 (round30-caption-lazy), A02+A09+A10
// (round30-audio-lazy), V03+V11 (round30-video-lazy), D01
// (round29-document-lazy). I06 has no pin (round28-image-lazy passes).
import test from 'node:test';
import assert from 'node:assert/strict';
import {shiftAnalysis,shiftExports}
  from '../js/lib/caption-analysis-convert.js';
import {waveformWindowAnalysis,waveformWindowExports}
  from '../js/lib/audio-analysis-inspect.js';
import {fadeAnalysis,fadeExports,wavConvertAnalysis,wavConvertExports}
  from '../js/lib/audio-analysis-edit.js';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {aspectRatioAnalysis,aspectRatioExports}
  from '../js/lib/video-analysis-geometry.js';
import {sizeEstimateAnalysis,sizeEstimateExports}
  from '../js/lib/video-analysis-encode.js';
import {pdfMetadataAnalysis,pdfMetadataExports}
  from '../js/lib/document-analysis-inspect.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('C04: derived shares, passed reason, fuller exports',()=>{
  const ex=shiftExports({offsetMs:500,cueCount:4,kept:4,format:'SRT',
    firstStartMs:1500,lastEndMs:6500},
    {fileName:'a\n.srt',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.keptPct,100);
  assert.equal(ex.analysis.droppedPct,0);
  assert.equal(ex.analysis.spanSec,5);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('C04 hostile: impossible counts/times, positive-shift drops',()=>{
  const a=shiftAnalysis({offsetMs:1000,cueCount:10.9,kept:10,
    dropped:99,clampedToZero:99,overlapsAfter:99,
    firstStartMs:5000,lastEndMs:1000,format:'xyz'});
  assert.equal(a.cueCount,10);
  assert.equal(a.dropped,0);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  const absurd=shiftAnalysis({offsetMs:1e15,cueCount:2,kept:2});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  const none=shiftAnalysis({offsetMs:100,cueCount:0,kept:0});
  assert.match(none.verdict,/^Failed — no cues/);
});

test('A02: derived head/tail/shown share, passed reason, exports',()=>{
  const ex=waveformWindowExports({durationSec:60,startSec:10,
    endSec:20,channels:2,sampleRate:48000},
    {fileName:'a\n.wav',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.headSec,10);
  assert.equal(ex.analysis.tailSec,40);
  assert.equal(ex.analysis.shownPct,100);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('A02 hostile: absurd rate/duration withhold samples, inverted',()=>{
  const a=waveformWindowAnalysis({durationSec:1e12,channels:2.9,
    shownChannels:2,sampleRate:1e12});
  assert.equal(a.channels,2);
  assert.equal(a.sampleRate,null);
  assert.equal(a.samplesInWindow,null);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  const inv=waveformWindowAnalysis({durationSec:10,startSec:8,
    endSec:2});
  assert.equal(inv.inconsistentFacts,true);
  assert.match(inv.verdict,/^Failed — empty/);
});

test('A09: derived fade shares, curve case, passed reason, exports',()=>{
  const ex=fadeExports({durationSec:60,fadeInSec:6,fadeOutSec:6,
    curve:'Linear'},{fileName:'a\n.mp3',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.curve,'linear');
  assert.equal(ex.analysis.fadeInPct,10);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('A09 hostile: absurd duration, fractional bytes, clamped string',()=>{
  const a=fadeAnalysis({durationSec:1e12,fadeInSec:1e11,
    wavBytes:1e18});
  assert.equal(a.wavBytes,null);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  const b=fadeAnalysis({durationSec:10,fadeInSec:1,fadeOutSec:1,
    wavBytes:100.9,clamped:'yes'});
  assert.equal(b.wavBytes,100);
  assert.equal(b.inconsistentFacts,true);
  assert.ok(!b.reasons.some(r=>/^Passed:/.test(r)));
});

test('A10: derived source rate/size, passed reason, fuller exports',()=>{
  const ex=wavConvertExports({durationSec:60,sourceRate:48000,
    sourceChannels:2,sourceBytes:1000000},
    {fileName:'a\n.m4a',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.sourceKbps,133.3);
  assert.ok(ex.analysis.wavMiB>0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
});

test('A10 hostile: absurd rates refused, fractional/zero source',()=>{
  assert.throws(()=>wavConvertAnalysis({durationSec:10,
    sourceRate:1e12}),/implausibly large/);
  assert.throws(()=>wavConvertAnalysis({durationSec:10,
    sourceRate:48000,targetRate:1e12}),/implausibly large/);
  const a=wavConvertAnalysis({durationSec:10,sourceRate:48000,
    sourceChannels:2.9,sourceBytes:0});
  assert.equal(a.sourceChannels,2);
  assert.equal(a.sourceBytes,null);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
});

test('I06: derived upscale counts, passed reason, fuller exports',()=>{
  const ex=thumbnailSimExports({width:1280,height:720,sizes:[
    {width:360,label:'Desktop'},{width:120,label:'Mobile'}]},
    {fileName:'a\n.png',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.downscaleCount,2);
  assert.equal(ex.analysis.upscaleCount,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I06 hostile: fractional floor, absurd source, duplicate labels',()=>{
  const a=thumbnailSimAnalysis({width:1280.6,height:720.4,sizes:[
    {width:320.9,label:'x'},{width:640,label:'X'}]});
  assert.equal(a.width,1280);
  assert.equal(a.sizes[0].width,320);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.throws(()=>thumbnailSimAnalysis({width:1e9,height:1e9,
    sizes:[{width:320}]}),/implausibly large/);
});

test('V03: derived retained, passed reason, fuller exports',()=>{
  const ex=aspectRatioExports({width:1920,height:1080,crops:[
    {name:'16:9',width:1920,height:1080,retainedPercent:100},
    {name:'9:16',width:608,height:1080,retainedPercent:31.6}]},
    {fileName:'a\n.mp4',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Passed — exact 16:9/);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('V03 hostile: lying retained, oversize, fractional, absurd',()=>{
  const lie=aspectRatioAnalysis({width:1920,height:1080,crops:[
    {name:'9:16',retainedPercent:100}]});
  assert.equal(lie.crops[0].retainedPercent,31.6);
  assert.equal(lie.crops[0].retainedDerived,true);
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/^Warning — inconsistent/);
  const over=aspectRatioAnalysis({width:1920,height:1080,crops:[
    {name:'x',width:3840,height:2160}]});
  assert.equal(over.oversizeCrops,1);
  assert.match(over.verdict,/^Warning/);
  const frac=aspectRatioAnalysis({width:1920.6,height:1080,crops:[
    {name:'16:9',width:1920,height:1080}]});
  assert.equal(frac.width,1920);
  assert.equal(frac.inconsistentFacts,true);
  assert.throws(()=>aspectRatioAnalysis({width:1e9,height:1e9,
    crops:[{name:'1:1',width:100,height:100}]}),/implausibly large/);
});

test('V11: derived shares, passed reason, fuller exports',()=>{
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2e9},{generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready — estimate is within/);
  assert.equal(ex.analysis.videoSharePct,98.8);
  assert.equal(ex.analysis.durationMinutes,10);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('V11 hostile: absurd inputs, zero-byte estimate, fractional',()=>{
  const a=sizeEstimateAnalysis({durationSec:1e12,videoMbps:1e9,
    audioKbps:128});
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  const tiny=sizeEstimateAnalysis({durationSec:0.001,
    videoMbps:0.001,audioKbps:0});
  assert.equal(tiny.estimatedBytes,0);
  assert.match(tiny.verdict,/^Warning — inconsistent/);
  const frac=sizeEstimateAnalysis({durationSec:60,videoMbps:8,
    audioKbps:128,targetBytes:100000000.9});
  assert.equal(frac.targetBytes,100000000);
  assert.equal(frac.inconsistentFacts,true);
});

test('D01: derived completeness, passed reason, fuller exports',()=>{
  const ex=pdfMetadataExports({pages:10,sizeBytes:100000,title:'T',
    author:'A',subject:'S',keywords:'K',creator:'C',producer:'P',
    distinctSizeCount:1,scannedPages:10},
    {fileName:'a\n.pdf',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Passed — metadata complete/);
  assert.equal(ex.analysis.declaredCompletenessPct,100);
  assert.equal(ex.analysis.unscannedPages,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('D01 hostile: distinct beyond scanned, zero-byte, fractional',()=>{
  const a=pdfMetadataAnalysis({pages:2.9,sizeBytes:100.9,title:'T',
    author:'A',subject:'S',keywords:'K',distinctSizeCount:99,
    scannedPages:99});
  assert.equal(a.pages,2);
  assert.equal(a.scannedPages,2);
  assert.equal(a.distinctSizeCount,2);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  const zero=pdfMetadataAnalysis({pages:10,sizeBytes:0,title:'T',
    author:'A',subject:'S',keywords:'K'});
  assert.equal(zero.inconsistentFacts,true);
  assert.match(zero.verdict,/^Warning — inconsistent/);
});
