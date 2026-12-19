// Round 40 worker C: tool deepening pass 39 (thinnest measured).
// Metric: analysis+exports (plus plan helpers where part of the
// tool) non-blank, non-comment source lines per tool id, excluding
// pass-37 (C10/I01/C03/I04/A07/I12/V07/D07) and pass-38
// (V12/I11/C05/I15/C06/A04/D03/E11) tools. Thinnest remaining are
// concentrated in video/image (V01 73, V05/V06/I03 74, I08/I05 78,
// V10 80), so for studio diversity the thinnest eligible tool from
// each other studio was taken over further video/image tools:
//   V01 video-metadata 73 (Passed: Y), V05 frame-extract 74 (Y),
//   I03 resize 74 (Y), I08 image-metadata 78 (Y),
//   E06 inventory 82 (N), A06 channel-report 86 (N),
//   D08 page-images 89 (Y), C07 overlap 90 (Y)
//   (skipped for diversity: V06 74, I05 78, V10 80, V04/E09 85).
// Hostile probes confirmed:
//   V01 100000x100000 / 1e12 s / 1e15 bytes / text/html / fractional
//       dims Passed, multi-line generated stamp forged a verdict
//       line, out-of-Date-range lastModified threw in exports;
//   V05 100000x100000 at 200% only warned "upscaling" (output far
//       over the 64 MP canvas guard), 'IMAGE/PNG' threw on case,
//       multi-line generated stamp;
//   I03 1e6x1e6 source downscale passed Ready, string scale copies
//       and duplicated/over-long warning lists were believed/trimmed
//       silently;
//   I08 1e12 findingCount passed Ready, containerParsed:'yes'
//       reached Ready with containerParsed:false, 1e15-byte
//       65535x65535 export facts passed Ready;
//   E06 AAAA/aaaa hashes did not group, duplicate names and
//       same-hash-different-size rows unflagged, fractional/absurd
//       sizes and multi-line names/stamp leaked, no Passed: reason;
//   A06 RMS above peak, |DC| 5, 1e9 zero-crossings and correlation
//       2.5 passed/clamped silently, no Passed: reason, multi-line
//       generated stamp;
//   D08 1e12-page total passed Ready, dedupe:'no' deduped,
//       fractional total floored silently, multi-line stamp;
//   C07 1e12 cues passed Passed, unresolved rows beyond the pair
//       count unflagged, multi-line generated stamp.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// or absurd facts flagged (inconsistentFacts) and verdict
// downgraded, hostile-input normalisation, single-line
// filenames/generated stamps, fuller exports. No new UI strings,
// so no catalogue keys; caption text never exported (C07 counts/
// timings only).
// Export bytes change on purpose; lazy hash pins needing parent
// update: I03 (round28-image-lazy), E06 (round29-delivery-lazy),
// A06 (round30-audio-lazy), C07 (round30-caption-lazy),
// V05 (round30-video-lazy). V01/I08/D08 have no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {videoMetadataAnalysis,videoMetadataExports}
  from '../js/lib/video-analysis-inspect.js';
import {frameExtractAnalysis,frameExtractExports}
  from '../js/lib/video-analysis-frames.js';
import {resizeAnalysis,resizeExports}
  from '../js/lib/image-analysis-geometry.js';
import {metadataAnalysis,metadataExports}
  from '../js/lib/image-analysis-inspect.js';
import {inventoryAnalysis,inventoryExports}
  from '../js/lib/delivery-analysis-report.js';
import {channelReportAnalysis,channelReportExports}
  from '../js/lib/audio-analysis-inspect.js';
import {pageImageAnalysis,pageImageExports}
  from '../js/lib/document-analysis-render.js';
import {overlapAnalysis,overlapExports}
  from '../js/lib/caption-analysis-analyze.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V01: derived GiB/hour/per-MP facts, passed reason, exports',()=>{
  const ex=videoMetadataExports({fileName:'a\n.mp4',type:'video/mp4',
    sizeBytes:12000000,width:1920,height:1080,durationSec:60,
    lastModified:1766102400000},
    {generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.sizeGiB,0.011);
  assert.equal(ex.analysis.durationHours,0.017);
  assert.equal(ex.analysis.bytesPerMegapixel,5787037);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V01 hostile: absurd/non-video/fractional facts downgrade',()=>{
  const a=videoMetadataAnalysis({fileName:'a.mp4',type:'text/html',
    sizeBytes:1e15,width:100000.4,height:100000,durationSec:1e12});
  assert.equal(a.absurdFrame,true);
  assert.equal(a.absurdDuration,true);
  assert.equal(a.absurdSize,true);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(!a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=videoMetadataExports({type:'video/mp4',sizeBytes:1000,
    width:1920,height:1080,durationSec:10,lastModified:9e15});
  assert.equal(ex.analysis.lastModifiedIso,null);
  assert.equal(ex.analysis.modifiedOutOfRange,true);
  assert.match(ex.analysis.verdict,/^Warning — inconsistent/);
});

test('V05: derived pixel/RGBA facts, format case, exports',()=>{
  const ex=frameExtractExports({timestampSec:65,durationSec:120,
    width:1920,height:1080,scalePct:50,format:'IMAGE/JPEG',
    qualityPct:92,fps:25},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.format,'image/jpeg');
  assert.equal(ex.analysis.outputPixels,518400);
  assert.equal(ex.analysis.areaScalePct,25);
  assert.equal(ex.analysis.outputRgbaMiB,1.978);
  assert.equal(ex.analysis.remainingFrames,1375);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 70 pass 65: forged stamp dropped whole
});

test('V05 hostile: canvas guard fails, absurd time downgrades',()=>{
  const big=frameExtractAnalysis({timestampSec:1,durationSec:10,
    width:10000,height:8000,scalePct:100});
  assert.equal(big.tooLarge,true);
  assert.match(big.verdict,/^Failed — output exceeds the 64 MP/);
  const absurd=frameExtractAnalysis({timestampSec:700000,
    durationSec:800000,width:640,height:360});
  assert.equal(absurd.absurdTime,true);
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
});

test('I03: derived discarded/RGBA facts, passed reason, exports',()=>{
  const ex=resizeExports({srcW:4000,srcH:3000,width:2000,height:1500,
    scalePct:50,scaleYPct:50,pixelDeltaPct:-75},
    {fileName:'a\n.jpg',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.discardedPixels,9000000);
  assert.equal(ex.analysis.outputRgbaMiB,11.444);
  assert.equal(ex.analysis.warningCount,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/absurd_source,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
});

test('I03 hostile: gigapixel source and lying copies downgrade',()=>{
  const absurd=resizeAnalysis({srcW:1000000,srcH:1000000,
    width:100,height:100});
  assert.equal(absurd.absurdSource,true);
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  const lying=resizeAnalysis({srcW:4000,srcH:3000,width:2000,
    height:1500,scalePct:'50',warnings:['x','x']});
  assert.equal(lying.inconsistentFacts,true);
  assert.equal(lying.warningCount,1,'duplicate warnings deduped');
  assert.match(lying.verdict,/^Warning — inconsistent/);
});

test('I08: derived warning/clean facts, passed reason, exports',()=>{
  const ex=metadataExports({summary:{findingCount:1,hasExif:false,
      gpsPresent:false,structureWarnings:[],privacyWarnings:[]},
    findings:['PNG chunk IHDR (13 bytes)'],fileName:'a.png',
    fileType:'image/png',sizeBytes:10000,width:100,height:50,
    lastModified:'2026-12-19T00:00:00.000Z'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.warningCount,0);
  assert.equal(ex.analysis.cleanParsed,true);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  const j=JSON.parse(ex.json);
  assert.equal(j.sizeMiB,0.01);
  assert.equal(j.aspectDecimal,2);
  assert.equal(j.orientation,'Landscape');
  assert.match(ex.csv,/clean_parsed/);
});

test('I08 hostile: absurd counts/flags/file facts downgrade',()=>{
  const absurd=metadataAnalysis({findingCount:1e12,hasExif:false,
    gpsPresent:false,structureWarnings:[],privacyWarnings:[]});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  const strFlag=metadataAnalysis({findingCount:1},
    {containerParsed:'yes'});
  assert.equal(strFlag.containerParsed,false);
  assert.match(strFlag.verdict,/container not parsed/);
  const ex=metadataExports({summary:{findingCount:0,hasExif:false,
      gpsPresent:false,structureWarnings:[],privacyWarnings:[]},
    findings:[],fileType:'image/png',sizeBytes:1e15,
    width:65535,height:65535});
  assert.equal(ex.analysis.inconsistentFacts,true);
  assert.match(ex.analysis.verdict,/^Warning — inconsistent/);
  assert.ok(!ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(JSON.parse(ex.json).exportInconsistentFacts,true);
});

test('E06: derived hash/GiB facts, passed reason, exports',()=>{
  const ex=inventoryExports([
    {name:'a.txt',size:200,type:'text/plain',sha256:'A'.repeat(64)},
    {name:'b.txt',size:200,type:'text/plain',sha256:'b'.repeat(64)}],
    {generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.totalBytes,400);
  assert.equal(ex.analysis.hashCoveragePct,100);
  assert.equal(ex.analysis.validHashCount,2);
  assert.equal(ex.analysis.redundantBytes,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/valid_sha256/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('E06 hostile: duplicate names/hash-size lies downgrade',()=>{
  const a=inventoryAnalysis([
    {name:'a.txt',size:100,sha256:'A'.repeat(64)},
    {name:'A.txt ',size:200,sha256:'a'.repeat(64)}]);
  assert.equal(a.duplicateGroups.length,1,'hash case-normalised');
  assert.equal(a.redundantBytes,100);
  assert.equal(a.duplicateNames.length,1);
  assert.equal(a.inconsistentFacts,true,
    'same hash, different sizes is impossible');
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(a.files.every(f=>oneLine(f.name)));
  const frac=inventoryAnalysis([{name:'c.txt',size:10.5}]);
  assert.equal(frac.files[0].size,10);
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning — inconsistent/);
});

test('A06: derived mean-RMS/range facts, passed reason, exports',()=>{
  const ex=channelReportExports({
    perChannel:[{peakDb:-6,rmsDb:-20,dcOffset:0.001,zeroCrossingRate:900},
                {peakDb:-6.5,rmsDb:-21,dcOffset:-0.002,zeroCrossingRate:880}],
    correlation:0.8,
    stereo:{midRmsDb:-20.5,sideRmsDb:-26,widthDb:99,monoPeakDb:-7}},
    {fileName:'a\n.wav',generatedAt:'x\nVerdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.meanRmsDb,-20.47);
  assert.equal(ex.analysis.rmsRangeDb,1);
  assert.equal(ex.analysis.dcMaxAbs,0.002);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 76: forged stamp drops whole
});

test('A06 hostile: impossible channel facts downgrade Passed',()=>{
  const rms=channelReportAnalysis({perChannel:[
    {peakDb:-20,rmsDb:-6,dcOffset:0,zeroCrossingRate:100}]});
  assert.equal(rms.inconsistentFacts,true);
  assert.match(rms.verdict,/^Warning — inconsistent/);
  const corr=channelReportAnalysis({
    perChannel:[{peakDb:-6,rmsDb:-20},{peakDb:-6,rmsDb:-20}],
    correlation:2.5});
  assert.equal(corr.correlation,1,'still clamped for reporting');
  assert.equal(corr.inconsistentFacts,true);
  assert.match(corr.verdict,/^Warning/);
  assert.ok(!corr.reasons.some(r=>/^Passed:/.test(r)));
  const dc=channelReportAnalysis({perChannel:[
    {peakDb:-6,rmsDb:-20,dcOffset:5,zeroCrossingRate:1e9}]});
  assert.equal(dc.inconsistentFacts,true);
  assert.match(dc.verdict,/^Warning/);
});

test('D08: derived cap/sequential facts, passed reason, exports',()=>{
  const ex=pageImageExports({total:10,pages:[1,2,3],scale:2},
    {fileName:'a\n.pdf',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.capRemaining,197);
  assert.equal(ex.analysis.sequential,true);
  assert.deepEqual(ex.analysis.omittedSample,[4,5,6,7,8,9,10]);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/cap_remaining/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('D08 hostile: absurd total and string dedupe downgrade',()=>{
  const absurd=pageImageAnalysis({total:1e12,pages:[1],scale:2});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — plan facts/);
  assert.equal(absurd.omittedSample,null);
  const strDedupe=pageImageAnalysis({total:10,pages:[1,1],
    dedupe:'no',scale:2});
  assert.equal(strDedupe.dedupe,false);
  assert.equal(strDedupe.exportCount,2);
  assert.match(strDedupe.verdict,/duplicate pages exported repeatedly/);
  const frac=pageImageAnalysis({total:10.9,pages:[1],scale:2});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning — plan facts/);
});

test('C07: derived clean/seconds facts, no cue text exported',()=>{
  const ex=overlapExports({cueCount:4,coveragePct:80,autoTrimmable:1,
    overlaps:[{a:1,b:2,overlapMs:200,text:'SECRET cue words'}],
    unresolved:[]},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.cleanCues,2);
  assert.equal(ex.analysis.cleanPct,50);
  assert.equal(ex.analysis.totalOverlapSec,0.2);
  assert.equal(ex.analysis.autoTrimmablePct,100);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/clean_cues/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 70 pass 65: forged stamp dropped whole
  const ok=overlapAnalysis({cueCount:2,coveragePct:50,overlaps:[]});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
});

test('C07 hostile: absurd cues and excess unresolved downgrade',()=>{
  const absurd=overlapAnalysis({cueCount:1e12,coveragePct:50,
    overlaps:[],unresolved:[]});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — overlap report/);
  const excess=overlapAnalysis({cueCount:10,overlaps:[],
    unresolved:[{index:1,reason:'too short'}]});
  assert.equal(excess.inconsistentFacts,true);
  assert.match(excess.verdict,/^Warning/);
  const frac=overlapAnalysis({cueCount:2.5,overlaps:[]});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning — overlap report/);
});
