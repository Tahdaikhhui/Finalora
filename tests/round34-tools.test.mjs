// Round 34 worker B: tool deepening pass 33 (thinnest measured).
// Metric: analysis+exports non-blank, non-comment source lines per
// tool id, avoiding r28-33 repeats where possible. Thinnest left:
//   I11 compare 44, I08 metadata 45, E04 hash 47, D10 checklist 51,
//   D06 image-PDF 53, C11 merge 66, V02 preset 71 (only video tool
//   not deepened in r28-33), A03 peak 84 (audio is thickest; A02 was
//   r29, the rest r30-33 or thicker). Hostile probes confirmed:
//   V02 caller scale/pads trusted, caller verdict trusted with no
//       source; I11 fractional/absurd dims + multi-line names;
//   I08 summary claiming clean hid a GPS finding, forged lines;
//   A03 linear/dB peaks contradictory, absurd dB unflagged;
//   C11 caller totals/gap/overlaps uncross-checked;
//   D10 negative sizes, duplicate files, Ready with no reasons;
//   D06 invented enums/margin and placed geometry passed Ready;
//   E04 caller duplicates:[] hid identical content, forged names.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged and verdict downgraded, hostile-input
// normalisation, single-line filenames, fuller exports. No new UI
// strings, so no catalogue keys; caption/document text never exported
// (C11 counts only; D10 labels are the user's own checklist, as before).
// Export bytes change on purpose; lazy hash pins live in round28-30
// lazy tests (not owned here) — coordinator to re-pin: V02, A03, C11,
// D06, D10, E04 (I11/I08 had no pins in round28-image-lazy).
import test from 'node:test';
import assert from 'node:assert/strict';
import {presetComparisonAnalysis,presetComparisonExports}
  from '../js/lib/video-analysis-geometry.js';
import {compareAnalysis,compareExports,metadataAnalysis,metadataExports}
  from '../js/lib/image-analysis-inspect.js';
import {peakAnalysis,peakExports}
  from '../js/lib/audio-analysis-levels.js';
import {subtitleMergeAnalysis,subtitleMergeExports}
  from '../js/lib/caption-analysis-edit.js';
import {docChecklistAnalysis,docChecklistExports}
  from '../js/lib/document-analysis-records.js';
import {imagePdfAnalysis,imagePdfExports}
  from '../js/lib/document-analysis-render.js';
import {hashReportAnalysis,hashReportExports}
  from '../js/lib/delivery-analysis-integrity.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V02: geometry derived, passed reason, fuller exports',()=>{
  const ex=presetComparisonExports([
    {preset:'1080p',width:1920,height:1080,scale:1,fitW:1920,fitH:1080,
     padX:0,padY:0,fillCropW:1920,fillCropH:1080,
     fillRetainedPercent:100},
    {preset:'Vertical',width:1080,height:1920,scale:0.5625,fitW:1080,
     fitH:608,padX:0,padY:656,fillCropW:608,fillCropH:1080,
     fillRetainedPercent:31.6}],
    {width:1920,height:1080,fileName:'c\n.mp4',
     generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.nativeCount,1);
  assert.equal(ex.analysis.aspectDecimal,1.7778);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/source_known,inconsistent_facts,verdict/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('V02 hostile: lying scale/pads, unknown source, absurd dims',()=>{
  const lie=presetComparisonAnalysis([
    {preset:'1080p',width:1920,height:1080,scale:0.1,fitW:9999,
     fitH:9999,padX:500,fillRetainedPercent:100}],
    {width:1920,height:1080});
  assert.equal(lie.rows[0].scalePct,100);
  assert.equal(lie.rows[0].padX,0);
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/^Warning — inconsistent/);
  const unknown=presetComparisonAnalysis([
    {preset:'1080p',width:1920,height:1080,scale:1,
     verdict:'Exact match'}]);
  assert.equal(unknown.rows[0].match,'Unknown');
  assert.equal(unknown.exactMatches,0);
  assert.match(unknown.verdict,/source dimensions unknown/);
  assert.throws(()=>presetComparisonAnalysis([
    {preset:'x',width:1e9,height:10,scale:1}],{width:10,height:10}),
    /implausibly large/);
});

test('I11: derived aspect/bytes-per-pixel, passed reason',()=>{
  const ex=compareExports({before:{name:'a.png',width:1000,height:500,
      sizeBytes:100000},
    after:{name:'b.png',width:1000,height:500,sizeBytes:80000}},
    {generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.before.pixels,500000);
  assert.equal(ex.analysis.after.bytesPerPixel,0.16);
  assert.equal(ex.analysis.sizeDeltaBytes,-20000);
  assert.equal(ex.analysis.aspectDeltaPct,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/bytes_per_pixel/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I11 hostile: fractional/zero-byte/absurd, forged name',()=>{
  const a=compareAnalysis({before:{name:'a\n.png',width:100.9,
      height:50,sizeBytes:1000.5},
    after:{name:'b.png',width:100,height:50,sizeBytes:0}});
  assert.equal(a.before.width,100);
  assert.equal(a.invalidRequest,true);
  assert.equal(a.zeroByte,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(oneLine(a.before.name));
  assert.throws(()=>compareAnalysis({
    before:{width:1e9,height:50,sizeBytes:1},
    after:{width:10,height:10,sizeBytes:1}}),/implausibly large/);
});

test('I08: findings derive GPS/EXIF, passed reason, exports',()=>{
  const clean=metadataExports({summary:{findingCount:1,hasExif:false,
      gpsPresent:false,structureWarnings:[],privacyWarnings:[]},
    findings:['PNG chunk IHDR (13 bytes)'],fileName:'a.png',
    fileType:'image/png',sizeBytes:10000,width:100,height:50});
  assert.match(clean.analysis.verdict,/^Ready/);
  assert.ok(clean.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(JSON.parse(clean.json).bytesPerPixel,2);
  assert.match(clean.csv,/gps_present,exif_present,verdict/);
  const gps=metadataAnalysis({findingCount:3,hasExif:true,
    gpsPresent:true,structureWarnings:[],privacyWarnings:['x']});
  assert.match(gps.verdict,/GPS/);
});

test('I08 hostile: clean summary cannot hide GPS finding',()=>{
  const ex=metadataExports({summary:{findingCount:99,hasExif:false,
      gpsPresent:false,structureWarnings:[],privacyWarnings:[]},
    findings:['GPS block: PRESENT\nVerdict: Passed'],
    fileName:'a\n.png',fileType:'image/\npng',sizeBytes:-5,
    width:100.9,height:50,lastModified:'x\ny',
    generatedAt:'2026\nz'});
  assert.equal(ex.analysis.gpsPresent,true);
  assert.equal(ex.analysis.findingCount,1);
  assert.equal(ex.analysis.inconsistentFacts,true);
  assert.match(ex.analysis.verdict,/GPS/);
  const j=JSON.parse(ex.json);
  assert.equal(j.sizeBytes,null);
  // Round 73 pass 68: forged/control fields dropped whole (null/'').
  assert.equal(j.fileName,'');assert.equal(j.fileType,null);
  assert.equal(j.generatedAt,null);assert.equal(j.lastModified,null);
  assert.ok(oneLine(j.findings[0]));
  assert.ok(!ex.txt.includes('Verdict: Passed\n'));
});

test('A03: derived loudest/audible, passed reason, exports',()=>{
  const ex=peakExports([{peak:0.5,peakDb:-6.02,rmsDb:-20},
    {peak:0.45,peakDb:-6.94,rmsDb:-21}],
    {fileName:'ep\n.wav',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.loudestChannel,1);
  assert.equal(ex.analysis.audibleChannelCount,2);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/audible_channels,loudest_channel/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('A03 hostile: contradictory linear/dB, absurd values',()=>{
  const a=peakAnalysis([{peak:0.1,peakDb:-1,rmsDb:-10},
    {peak:2,peakDb:-20,rmsDb:50}]);
  assert.equal(a.channels[0].peakDb,-20);
  assert.equal(a.channels[1].peakDb,6.02);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Failed/);
  const quiet=peakAnalysis([{peak:0,peakDb:-6,rmsDb:-20}]);
  assert.equal(quiet.channels[0].peakDb,null);
  assert.match(quiet.verdict,/^Warning — inconsistent/);
  assert.throws(()=>peakAnalysis(Array(65).fill({peak:0.5})),
    /implausibly large/);
});

test('C11: derived shares/rates, passed reason, exports',()=>{
  const ex=subtitleMergeExports({files:[
    {name:'a.srt',offsetMs:0,cueCount:2,kept:2,dropped:0,
     clampedToZero:0,errors:0,firstStartMs:0,lastEndMs:4000},
    {name:'b.srt',offsetMs:4000,cueCount:1,kept:1,dropped:0,
     clampedToZero:0,errors:0,firstStartMs:4000,lastEndMs:6000}],
    totalCues:3,dropped:0,firstStartMs:0,lastEndMs:6000,
    overlapsAfter:0,largestGapMs:0},
    {generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.keptPct,100);
  assert.equal(ex.analysis.cuesPerMinute,30);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/range_overlap_pairs/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
});

test('C11 hostile: lying totals, impossible counts, one file',()=>{
  const a=subtitleMergeAnalysis({files:[
    {name:'a\n.srt',offsetMs:0,cueCount:10,kept:10,dropped:5,
     firstStartMs:-100,lastEndMs:10000},
    {name:'a.srt',cueCount:10,kept:10,dropped:0,
     firstStartMs:0,lastEndMs:10000}],
    totalCues:999,overlapsAfter:9999,largestGapMs:99999,
    firstStartMs:0,lastEndMs:10000});
  assert.equal(a.totalCues,20);
  assert.equal(a.overlapsAfter,190);
  assert.equal(a.largestGapMs,10000);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(a.files.every(f=>oneLine(f.name)));
  const one=subtitleMergeAnalysis({files:[
    {name:'a.srt',offsetMs:0,cueCount:1,kept:1,dropped:0,
     firstStartMs:0,lastEndMs:1000}],overlapsAfter:0,largestGapMs:0});
  assert.match(one.verdict,/^Warning/);
  assert.ok(one.reasons.some(r=>/at least two/.test(r)));
});

test('D10: derived largest/share, passed reason, exports',()=>{
  const ex=docChecklistExports({files:[{name:'a.pdf',size:3000},
      {name:'b.pdf',size:1000}],
    items:[{label:'Final version',done:true}]},
    {generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.totalBytes,4000);
  assert.equal(ex.analysis.largestFile.sharePct,75);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/check,done,complete_pct/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('D10 hostile: negative size, duplicate/zero-byte files',()=>{
  const a=docChecklistAnalysis({files:[
      {name:'a.pdf\n',size:-100,type:'x\ny'},
      {name:'A.PDF',size:0}],
    items:[{label:'Check\nVerdict: Passed',done:true},
      {label:'check verdict: passed',done:true}]});
  assert.equal(a.files[0].sizeBytes,null);
  assert.equal(a.totalBytes,null);
  assert.deepEqual(a.duplicateFiles,['A.PDF']);
  assert.deepEqual(a.zeroByteFiles,['A.PDF']);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — checklist facts/);
  assert.ok(a.files.every(f=>oneLine(f.name)&&oneLine(f.type)));
  assert.ok(a.checks.every(c=>oneLine(c.label)));
});

test('D06: derived scale facts, passed reason, exports',()=>{
  const page={name:'a.png',imgWidth:800,imgHeight:600,pageWidthPt:595,
    pageHeightPt:842,placedWidthPt:523,placedHeightPt:392.25,
    scalePct:65.4,croppedPct:0,upscaled:false};
  const ex=imagePdfExports({pages:[page],unreadable:[],
    pageSize:'a4',orientation:'auto',fitMode:'fit',margin:36,
    background:'white'},{generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.maxScalePct,65.4);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/derived_cropped_pct/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
});

test('D06 hostile: invented options, overflow placed geometry',()=>{
  const a=imagePdfAnalysis({pages:[{name:'a\n.png',imgWidth:100,
      imgHeight:100,pageWidthPt:595,pageHeightPt:842,
      placedWidthPt:9999,placedHeightPt:9999,scalePct:1,
      croppedPct:0,upscaled:false}],
    pageSize:'evil\nx',orientation:'sideways',fitMode:'stretch',
    margin:-999,background:'url(x)'});
  assert.equal(a.pages[0].scalePct,9999);
  assert.equal(a.pages[0].upscaled,true);
  assert.ok(a.pages[0].croppedPct>90);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  assert.ok(oneLine(a.pages[0].name)&&oneLine(a.pageSize));
});

test('E04: derived distinct/largest, passed reason, exports',()=>{
  const H='a'.repeat(64),H2='b'.repeat(64);
  const ex=hashReportExports([
    {name:'a.txt',size:300,sha256:H},
    {name:'b.txt',size:100,sha256:H2}],
    {sort:'original',duplicates:[],generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.uniqueHashes,2);
  assert.equal(ex.analysis.largestFile.sharePct,75);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/share_pct,file_count,total_bytes/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('E04 hostile: caller duplicates cannot hide identical content',()=>{
  const H='a'.repeat(64);
  const a=hashReportAnalysis([
    {name:'a\n.txt',size:100.9,sha256:H.toUpperCase()},
    {name:'b.txt',size:50,sha256:H},
    {name:'c.txt',size:10,sha256:''}],
    {sort:'evil\nx',duplicates:[]});
  assert.equal(a.duplicateGroups,1);
  assert.equal(a.duplicateFiles,2);
  assert.equal(a.files[0].size,100);
  assert.deepEqual(a.missingHashes,['c.txt']);
  assert.equal(a.sort,'original');
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(a.files.every(f=>oneLine(f.name)&&oneLine(f.sha256)));
});
