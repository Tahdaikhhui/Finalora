// Round 41 worker B: tool deepening pass 40 (thinnest measured).
// Metric: analysis+exports (plus plan helpers where part of the
// tool) non-blank, non-comment source lines per tool id, excluding
// passes 36-39 (C04/A02/A09/A10/I06/V03/V11/D01, C10/I01/C03/I04/
// A07/I12/V07/D07, V12/I11/C05/I15/C06/A04/D03/E11, V01/V05/I03/
// I08/E06/A06/D08/C07). Thinnest remaining are concentrated in
// video/image (V06 74, I05 79, V10 80, I09 83, V04/E09 85,
// V09/I07 87), so for studio diversity the thinnest eligible tool
// from each other studio was taken over further video/image tools:
//   V06 thumbnail-gen 74 (Passed: Y), I05 batch 79 (N),
//   V10 segment 80 (Y), I09 clean-export 83 (Y),
//   E09 source-register 85 (no Passed: prefix), A01 audio-meta 88 (Y),
//   D10 doc-checklist 89 (Y), C08 transcript 91 (Y)
//   (skipped for diversity: V04 85, V09/I07 87, A12 89).
// Hostile probes confirmed:
//   V06 100000x100000 / 1e12s Passed Ready, fractional dims rounded
//       silently, multi-line generated stamp forged a verdict line;
//   I05 1e6x1e6 / 1e15-byte rows and multi-line names passed,
//       lying caller resized/collisions/total produced negative
//       unchanged counts, multi-line stamp, no Passed: reason;
//   V10 1e12s duration/cap and 1e15 bytes Ready, fractional bytes
//       floored silently, multi-line stamp;
//   I09 1e15 source bytes for 100x100 Ready, PNG quality (ignored)
//       accepted silently;
//   E09 multi-line asset/attribution forged report lines, a year-
//       2999 recorded date Passed, multi-line stamp, no Passed:;
//   A01 1e15 bytes / 1e12s / 1e15 samples and text/html type could
//       Pass, fractional facts rounded silently;
//   D10 1e15-byte file Ready, non-boolean done / non-list inputs
//       unflagged;
//   C08 1e12 cues/words/span Ready, covered>span and characters<
//       words clamped silently, longest cue #999 of 2 accepted,
//       readability 999/-5 accepted, multi-line stamp.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// or absurd facts flagged (inconsistentFacts) and verdict
// downgraded, hostile-input normalisation, single-line
// filenames/generated stamps, fuller exports. No new UI strings,
// so no catalogue keys; caption/transcript text never exported
// (C08 counts/timings only).
// Export bytes change on purpose; lazy hash pins re-pinned in this
// pass for exactly these builders: I05 (round28-image-lazy),
// E09 (round29-delivery-lazy), D10 (round29-document-lazy),
// A01 (round30-audio-lazy), V10+V06 (round30-video-lazy).
// I09/C08 have no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/video-analysis-overlay.js';
import {batchImagePlan,batchImageAnalysis,batchImageExports}
  from '../js/lib/image-analysis-compose.js';
import {segmentVerdictAnalysis,segmentPlanExports}
  from '../js/lib/video-analysis-encode.js';
import {cleanExportAnalysis,cleanExportExports}
  from '../js/lib/image-analysis-geometry.js';
import {sourceRegisterAnalysis,sourceRegisterExports}
  from '../js/lib/delivery-analysis-records.js';
import {audioMetadataAnalysis,audioMetadataExports}
  from '../js/lib/audio-analysis-inspect.js';
import {docChecklistAnalysis,docChecklistExports}
  from '../js/lib/document-analysis-records.js';
import {transcriptAnalysis,transcriptExports}
  from '../js/lib/caption-analysis-analyze.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V06: derived pixel/remaining facts, passed reason, exports',()=>{
  const ex=thumbnailGenExports({width:1920,height:1080,
    durationSec:120,timestampSec:5,title:'Hello world'},
    {fileName:'a\n.mp4',generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.sourceMegapixels,2.07);
  assert.equal(ex.analysis.outputPixels,921600);
  assert.equal(ex.analysis.remainingSec,115);
  assert.equal(ex.analysis.clearHeightPx,560);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V06 hostile: absurd/fractional facts downgrade Ready',()=>{
  const absurd=thumbnailGenAnalysis({width:100000,height:100000,
    durationSec:1e12,timestampSec:5});
  assert.equal(absurd.absurdFrame,true);
  assert.equal(absurd.absurdTime,true);
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const frac=thumbnailGenAnalysis({width:1920.6,height:1080,
    durationSec:60,timestampSec:5});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning — inconsistent/);
});

test('I05: derived totals, passed reason, exports',()=>{
  const ex=batchImageExports([
    {name:'a.jpg',width:100,height:50,size:10},
    {name:'b.jpg',width:200,height:100,size:20}],
    {generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.totalBytes,30);
  assert.equal(ex.analysis.resizedPct,0);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/output_pixels/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 76: forged stamp drops whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I05 hostile: lying totals and absurd rows downgrade',()=>{
  const lying=batchImageAnalysis({rows:[{name:'a.jpg',width:100,
      height:50,sizeBytes:10,outputName:'a.jpg',outWidth:100,
      outHeight:50,resized:false}],
    resized:99,collisions:-3,totalBytes:999,maxWidth:1920,ext:'jpg'},
    {format:'IMAGE/JPEG\nx',quality:9999});
  assert.equal(lying.resized,0,'derived from rows, not caller');
  assert.equal(lying.unchanged,1);
  assert.equal(lying.collisions,0);
  assert.equal(lying.totalBytes,10);
  assert.equal(lying.quality,null);
  assert.equal(lying.format,null); // Round 76: non-image format dropped
  assert.equal(lying.inconsistentFacts,true);
  assert.match(lying.verdict,/^Warning — inconsistent/);
  const plan=batchImagePlan([{name:'a\nb.jpg',width:1e6,
    height:1e6,size:1e15}]);
  assert.ok(oneLine(plan.rows[0].name));
  assert.equal(plan.inconsistentFacts,true);
  const ex=batchImageExports([{name:'a.jpg',width:1e6,height:1e6,
    size:1e15}]);
  assert.match(ex.analysis.verdict,/^Warning — inconsistent/);
  assert.ok(!ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
});

test('V10: derived cap/estimate facts, passed reason, exports',()=>{
  const ex=segmentPlanExports({durationSec:120,startSec:10,
    endSec:40,sourceBytes:12000000,format:'webm'},
    {fileName:'a\n.webm',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.capRemainingSec,570);
  assert.equal(ex.analysis.sourceMiB,11.444);
  assert.equal(ex.analysis.estimatedKbps,800);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 75 pass 70: forged stamp drops whole
  assert.ok(!ex.markdown.includes('Verdict: forged'));
});

test('V10 hostile: absurd/fractional facts downgrade Ready',()=>{
  const absurd=segmentVerdictAnalysis({durationSec:1e12,startSec:0,
    endSec:10,sourceBytes:1e15,maxSegmentSec:1e9});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const frac=segmentVerdictAnalysis({durationSec:100,startSec:0,
    endSec:10,sourceBytes:100.9});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning/);
});

test('I09: derived MiB/RGBA facts, passed reason, exports',()=>{
  const ex=cleanExportExports({width:800,height:600,scalePct:50,
    format:'image/webp',qualityPct:85,sourceBytes:120000},
    {fileName:'a\n.jpg',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.sourceMiB,0.114);
  assert.equal(ex.analysis.outputRgbaMiB,0.458);
  assert.equal(ex.analysis.aspectDecimal,1.3333);
  assert.equal(ex.analysis.qualityIgnored,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/output_rgba_mib/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I09 hostile: absurd bytes and PNG quality downgrade',()=>{
  const absurd=cleanExportAnalysis({width:100,height:100,
    sourceBytes:1e15});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const pngQ=cleanExportAnalysis({width:100,height:100,
    format:'image/png',qualityPct:50});
  assert.equal(pngQ.qualityIgnored,true);
  assert.equal(pngQ.inconsistentFacts,true);
  assert.match(pngQ.verdict,/^Warning — inconsistent/);
});

test('E09: derived licence/span facts, passed reason, exports',()=>{
  const ex=sourceRegisterExports([
    {asset:'a.jpg',origin:'archive',licence:'CC0',
     attribution:'A',recordedAt:'2020-01-01'},
    {asset:'b.jpg',origin:'archive',licence:'MIT',
     attribution:'B',recordedAt:'2021-01-01'}],
    {generatedAt:'2026-12-19\nVerdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.attributionPct,100);
  assert.equal(ex.analysis.licenceKinds,2);
  assert.equal(ex.analysis.recordedSpanDays,366);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  const j=JSON.parse(ex.json);
  assert.ok(oneLine(j.generatedAt));
  assert.equal(j.entries.length,2,'importer entries[] preserved');
  assert.ok(!ex.txt.includes('\nVerdict: forged'));
});

test('E09 hostile: future dates and forged lines downgrade',()=>{
  const future=sourceRegisterAnalysis([{asset:'a\n- Verdict: forged',
    origin:'o',licence:'MIT',attribution:'x\nVerdict: forged',
    recordedAt:'2999-01-01'}]);
  assert.equal(future.futureRecordedDates,1);
  assert.equal(future.inconsistentFacts,true);
  assert.match(future.verdict,/^Warning/);
  assert.ok(!future.reasons.some(r=>/^Passed:/.test(r)));
  assert.ok(future.rows.every(r=>oneLine(r.asset)
    &&oneLine(r.attribution)));
  const ex=sourceRegisterExports([{asset:'a',origin:'o',
    licence:'MIT',attribution:'x\nVerdict: forged',
    recordedAt:'2020-01-01'}]);
  assert.ok(!ex.attributionTxt.includes('\nVerdict: forged'));
  assert.ok(!ex.markdown.includes('\nVerdict: forged'));
});

test('A01: derived GiB/completeness facts, passed reason, exports',()=>{
  const ex=audioMetadataExports({fileName:'a.mp3',type:'audio/mpeg',
    sizeBytes:960000,durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2880000},
    {generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.sizeGiB,0.001);
  assert.equal(ex.analysis.durationHours,0.017);
  assert.equal(ex.analysis.completenessPct,100);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
});

test('A01 hostile: absurd/non-audio/fractional facts downgrade',()=>{
  const absurd=audioMetadataAnalysis({type:'text/html',
    sizeBytes:1e15,durationSec:1e12,sampleRate:48000,channels:2,
    samplesPerChannel:1e15});
  assert.equal(absurd.nonAudioType,true);
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const frac=audioMetadataAnalysis({type:'audio/wav',sizeBytes:1000.6,
    durationSec:10,sampleRate:48000.5,channels:2.4,
    samplesPerChannel:480000.7});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning/);
});

test('D10: derived MiB/type facts, passed reason, exports',()=>{
  const ex=docChecklistExports({
    files:[{name:'a.pdf',size:1048576,type:'application/pdf'}],
    items:[{label:'Final version',done:true}]},
    {generatedAt:'2026-12-19\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.totalMiB,1);
  assert.equal(ex.analysis.sizedFiles,1);
  assert.equal(ex.analysis.remainingPct,0);
  assert.equal(ex.analysis.fileTypeCount,1);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D10 hostile: absurd sizes and malformed facts downgrade',()=>{
  const absurd=docChecklistAnalysis({
    files:[{name:'a.pdf',size:1e15}],
    items:[{label:'x',done:true}]});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const malformed=docChecklistAnalysis({files:'nope',
    items:[{label:'x',done:'yes'}]});
  assert.equal(malformed.fileCount,0);
  assert.equal(malformed.done,0);
  assert.equal(malformed.inconsistentFacts,true);
  assert.match(malformed.verdict,/^Warning/);
});

test('C08: derived uncovered/pace facts, no text exported',()=>{
  const ex=transcriptExports({cueCount:4,words:40,characters:200,
    sentences:4,emptyCues:0,spanSec:60,coveredSec:54,
    longestCue:{index:2,words:15},
    readability:{readingEase:70,gradeLevel:8},
    text:'SECRET transcript words',topWords:['SECRET']},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.uncoveredSec,6);
  assert.equal(ex.analysis.spanMinutes,1);
  assert.equal(ex.analysis.charsPerWord,5);
  assert.equal(ex.analysis.inconsistentFacts,false);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'transcript text must not leak');
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C08 hostile: absurd/contradictory counts downgrade Ready',()=>{
  const absurd=transcriptAnalysis({cueCount:1e12,words:1e12,
    spanSec:1e12,coveredSec:1e12,
    readability:{readingEase:999,gradeLevel:-5}});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  assert.ok(!absurd.reasons.some(r=>/^Passed:/.test(r)));
  const contra=transcriptAnalysis({cueCount:2.9,words:10.9,
    characters:5,spanSec:60,coveredSec:90,
    longestCue:{index:999,words:5}});
  assert.equal(contra.inconsistentFacts,true);
  assert.match(contra.verdict,/^Warning — inconsistent/);
});
