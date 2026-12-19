// Round 47 worker C: tool deepening pass 46 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions in js/lib/*-analysis-*.js, excluding tools
// deepened in passes 43-45 (A02/I12/C04/I07/V06/C03/E04/D02,
// V07/V12/A08/A05/I15/E03/C12/D11, I06/A07/E11/I09/C01-C02/A04/
// V08/D05). Thinnest eligible: A09 82, C10 84, I11 88, V11 90,
// I01 91, V10 92, A10 93, I03 96, I04 98, C05/C06/V03/V05 102,
// I13 103, E09/V01/V04 104, C09/D07/E07 105. Chosen for studio
// diversity (A10/I03/I04/C05/C06/V03/V05/I13/V01/V04/C09/E07
// skipped): A09, C10, I11, V11, I01, V10, E09, D07 — all six
// studios. E02/E05 have no analysis module (shell-only), so they
// are outside this pass's ownership.
// Hostile probes confirmed before the fix:
//   A09 44-byte WAV for 1 h and 10 GB WAV for 1 s Passed, caller
//       overlap/full/midpoint totals never cross-checked, numeric
//       name/stamp and control-char name exported raw;
//   C10 lying changeCount vs the changes list Passed, 10 cues in
//       20 chars Passed, repaired file at 1% of original Passed;
//   I11 string/boolean dimensions Passed, 1-byte 12 MP side
//       Passed, control-char name exported raw;
//   V11 0.0001 Mbps video and 99%-audio mix Passed, video-only
//       Ready carried no Passed: reason, numeric stamp coerced;
//   I01 100-byte original / 50-byte target at 12 MP Ready,
//       control-char format exported raw;
//   V10 string/boolean times Ready, control-char format Ready,
//       1-byte source over 100 s Ready, lying length/estimate
//       totals ignored;
//   E09 control-char fields Passed, numeric attribution/date
//       Passed, NFC-variant duplicates counted distinct,
//       2020-02-30 Passed, incomplete reason listed every row
//       (148,955 chars at 5,000 rows);
//   D07 string/boolean facts Ready, 1x1 pt at 7200 DPI Ready,
//       rotation 90.4 silently rounded to 90, caller capped=false
//       never cross-checked.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons, single-line string-only filenames/
// stamps, fuller exports. No new UI strings, so no catalogue
// keys; caption/document text never exported (counts only).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 47 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fadeAnalysis,fadeExports}
  from '../js/lib/audio-analysis-edit.js';
import {subtitleRepairAnalysis,subtitleRepairExports}
  from '../js/lib/caption-analysis-edit.js';
import {compareAnalysis,compareExports}
  from '../js/lib/image-analysis-inspect.js';
import {sizeEstimateAnalysis,sizeEstimateExports,
  segmentVerdictAnalysis,segmentPlanExports}
  from '../js/lib/video-analysis-encode.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {sourceRegisterAnalysis,sourceRegisterExports}
  from '../js/lib/delivery-analysis-records.js';
import {pagePreviewAnalysis,pagePreviewExports}
  from '../js/lib/document-analysis-render.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');
const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('A09: lying totals/WAV rate downgrade, derived ms/rate, exports',()=>{
  const lie=fadeAnalysis({durationSec:60,fadeInSec:1,fadeOutSec:1,
    overlapSec:99,fullLevelSec:0,midpointGain:0});
  assert.equal(lie.callerTotalsDisagree,true);
  assert.equal(lie.overlapSec,0);
  assert.equal(lie.fullLevelSec,58);
  assert.match(lie.verdict,/^Warning/);
  assert.ok(noPassed(lie));
  for(const input of [{durationSec:3600,fadeInSec:1,wavBytes:44},
      {durationSec:1,fadeInSec:0.1,wavBytes:1e10},
      {durationSec:10,fadeInSec:20,clamped:false}]){
    const a=fadeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  const ok=fadeAnalysis({durationSec:60,fadeInSec:1,fadeOutSec:2,
    overlapSec:0,fullLevelSec:57,midpointGain:1,
    wavBytes:44+60*48000*2*2});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.fadeInMs,1000);
  assert.equal(ok.fullLevelMs,57000);
  assert.equal(ok.wavKbps,1536);
  const ex=fadeExports({durationSec:60,fadeInSec:1,fadeOutSec:2,
    wavBytes:44+60*48000*2*2},
    {fileName:'a\n- Verdict: forged.wav',
     generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/wav_kbps,1536/);
  assert.match(ex.csv,/caller_totals_disagree,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=fadeExports({durationSec:10,fadeInSec:1},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
  assert.throws(()=>fadeAnalysis({durationSec:NaN}),/finite/);
  assert.throws(()=>fadeAnalysis({durationSec:Infinity}),/finite/);
});

test('C10: changes list re-counted, impossible chars downgrade',()=>{
  const lie=subtitleRepairAnalysis({format:'srt',cuesRecovered:10,
    changeCount:0,changes:['SECRET cue text']});
  assert.equal(lie.changeCount,1);
  assert.equal(lie.changesListed,1);
  assert.equal(lie.inconsistentFacts,true);
  assert.ok(noPassed(lie));
  const ex=subtitleRepairExports({format:'srt',cuesRecovered:10,
    changeCount:0,changes:['SECRET cue text']},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'change text never exported');
  assert.match(ex.csv,/changes_listed,1/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  for(const input of [
      {format:'srt',cuesRecovered:10,originalChars:20,
       repairedChars:20},
      {format:'srt',cuesRecovered:10,changeCount:5,
       originalChars:100000,repairedChars:1000},
      {format:'srt',cuesRecovered:10,changeCount:0,
       originalChars:1000,repairedChars:400}]){
    const a=subtitleRepairAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  const ok=subtitleRepairAnalysis({format:'srt',cuesRecovered:10,
    changeCount:2,changes:['a','b'],originalChars:2000,
    repairedChars:2100});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.nonEmptyPct,100);
  const numeric=subtitleRepairExports(
    {format:'srt',cuesRecovered:1},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I11: non-number/control/tiny sides downgrade, ratios derived',()=>{
  for(const input of [
      {before:{width:'800',height:'600',sizeBytes:'1000'},
       after:{width:800,height:600,sizeBytes:900}},
      {before:{width:true,height:true,sizeBytes:true},
       after:{width:1,height:1,sizeBytes:1}},
      {before:{width:4000,height:3000,sizeBytes:100000},
       after:{width:4000,height:3000,sizeBytes:1}},
      {before:{width:800,height:600,sizeBytes:1000,name:'x\u0007y'},
       after:{width:800,height:600,sizeBytes:900}},
      {before:{width:800,height:600,sizeBytes:1000,pixels:1},
       after:{width:800,height:600,sizeBytes:900}}]){
    const a=compareAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const ctrl=compareAnalysis(
    {before:{width:800,height:600,sizeBytes:1000,name:'x\u0007y'},
     after:{width:800,height:600,sizeBytes:900}});
  assert.ok(!ctrl.before.name.includes('\u0007'));
  const ok=compareAnalysis(
    {before:{name:'a.png',width:800,height:600,sizeBytes:100000},
     after:{name:'a.png',width:800,height:600,sizeBytes:90000}});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.sameName,true);
  assert.equal(ok.sizeRatioPct,90);
  assert.equal(ok.pixelRatioPct,100);
  const ex=compareExports(
    {before:{name:'a.png',width:800,height:600,sizeBytes:100000},
     after:{name:'b.png',width:800,height:600,sizeBytes:90000}},
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/same_name,size_ratio_pct/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(compareExports(
    {before:{width:8,height:6,sizeBytes:1000},
     after:{width:8,height:6,sizeBytes:900}},
    {generatedAt:9}).json).generatedAt,null);
});

test('V11: implausible bitrate mix downgrades, Passed: single-stream',()=>{
  for(const input of [{durationSec:60,videoMbps:0.0001,audioKbps:128},
      {durationSec:60,videoMbps:0.1,audioKbps:10000}]){
    const a=sizeEstimateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const videoOnly=sizeEstimateAnalysis(
    {durationSec:60,videoMbps:8,audioKbps:0});
  assert.match(videoOnly.verdict,/^Ready/);
  assert.ok(hasPassed(videoOnly));
  const ok=sizeEstimateAnalysis({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2_000_000_000});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.bytesPerMinute,Math.round(ok.estimatedBytes/10));
  assert.ok(ok.headroomPct>0);
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2_000_000_000},
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/bytes_per_minute,/);
  assert.match(ex.csv,/headroom_pct,/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(sizeEstimateExports(
    {durationSec:60,videoMbps:1,audioKbps:128},
    {generatedAt:9}).json).generatedAt,null);
  assert.throws(()=>sizeEstimateAnalysis(
    {durationSec:60,videoMbps:NaN}),/finite/);
});

test('V10: non-number/format/tiny/lying totals downgrade',()=>{
  for(const input of [
      {durationSec:'100',startSec:'10',endSec:'20',
       sourceBytes:'1000000',format:'mp4'},
      {durationSec:true,startSec:false,endSec:true},
      {durationSec:100,startSec:10,endSec:20,format:'mp4\u0007'},
      {durationSec:100,startSec:10,endSec:20,sourceBytes:1},
      {durationSec:100,startSec:10,endSec:90,lengthSec:1,
       estimatedBytes:1}]){
    const a=segmentVerdictAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const lie=segmentVerdictAnalysis({durationSec:100,startSec:10,
    endSec:90,lengthSec:1,estimatedBytes:1});
  assert.equal(lie.callerTotalsDisagree,true);
  assert.equal(lie.lengthSec,80);
  const ok=segmentVerdictAnalysis({durationSec:120,startSec:10,
    endSec:25,sourceBytes:1200000,format:'webm'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.sourceKbps,80);
  assert.equal(ok.lengthMinutes,0.25);
  const ex=segmentPlanExports({durationSec:120,startSec:10,endSec:25,
    sourceBytes:1200000,format:'webm'},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/source_kbps,80/);
  assert.match(ex.csv,/caller_totals_disagree,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=segmentPlanExports(
    {durationSec:100,startSec:10,endSec:20},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I01: tiny/control facts downgrade, orientation derived',()=>{
  for(const input of [
      {width:4000,height:3000,sizeBytes:100,targetBytes:50,
       format:'image/jpeg'},
      {width:800,height:600,sizeBytes:100000,targetBytes:50000,
       format:'image/jpeg\u0007'}]){
    const a=compressTargetAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!a.format.includes('\u0007'));}
  const ok=compressTargetAnalysis({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.orientation,'landscape');
  assert.equal(ok.savingMiB,0.286);
  const ex=compressTargetExports({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg'},
    {fileName:'a\n.jpg',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/orientation,landscape|orientation/);
  assert.match(ex.csv,/saving_mib,0\.286/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=compressTargetExports(
    {width:800,height:600,sizeBytes:100000,targetBytes:50000},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E09: control/non-string/NFC/calendar guards, bounded reason',()=>{
  for(const entries of [
      [{asset:'x\u0007y',origin:'o',licence:'MIT',
        attribution:'a',recordedAt:'2020-01-01'}],
      [{asset:'a',origin:'o',licence:'MIT',attribution:42,
        recordedAt:20200101}],
      [{asset:'a',origin:'o',licence:'MIT',recordedAt:'1900-01-01'}]]){
    const a=sourceRegisterAnalysis(entries);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const ctrl=sourceRegisterAnalysis(
    [{asset:'x\u0007y',origin:'o',licence:'MIT'}]);
  assert.ok(!ctrl.rows[0].asset.includes('\u0007'));
  const nfc=sourceRegisterAnalysis([
    {asset:'caf\u00e9.png',origin:'o',licence:'MIT'},
    {asset:'cafe\u0301.png',origin:'o',licence:'MIT'}]);
  assert.equal(nfc.duplicates,1);
  assert.match(nfc.verdict,/^Warning/);
  const feb=sourceRegisterAnalysis(
    [{asset:'a',origin:'o',licence:'MIT',recordedAt:'2020-02-30'}]);
  assert.equal(feb.invalidRecordedDates,1);
  assert.match(feb.verdict,/^Warning/);
  assert.ok(noPassed(feb));
  const many=sourceRegisterAnalysis(
    Array.from({length:5000},(_,i)=>({asset:'a'+i})));
  assert.ok(many.reasons[0].length<500);
  assert.match(many.reasons[0],/and 4990 more/);
  const ok=sourceRegisterAnalysis([
    {asset:'a.jpg',origin:'archive',licence:'CC0',
     attribution:'A',recordedAt:'2020-01-01'},
    {asset:'b.jpg',origin:'archive',licence:'MIT',
     attribution:'B',recordedAt:'2021-01-01'}]);
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.uniqueAssets,2);
  assert.equal(ok.uniqueOrigins,1);
  const ex=sourceRegisterExports([
    {asset:'a.jpg',origin:'archive',licence:'CC0',
     attribution:'A',recordedAt:'2020-01-01'}],
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.txt,/Unique assets: 1/);
  assert.equal(JSON.parse(ex.json).uniqueAssets,1);
  assert.ok(!ex.txt.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(sourceRegisterExports(
    [{asset:'a',origin:'o',licence:'MIT'}],
    {generatedAt:9}).json).generatedAt,null);
});

test('D07: non-number/tiny/rotation/capped-lie downgrade',()=>{
  for(const input of [
      {page:'1',total:'10',pageWidthPt:'595',pageHeightPt:'842',
       scale:'2',widthPx:'1190',heightPx:'1684',dpi:'144'},
      {page:true,total:true,pageWidthPt:595,pageHeightPt:842,
       scale:1,widthPx:595,heightPx:842,dpi:72},
      {page:1,total:1,pageWidthPt:1,pageHeightPt:1,scale:100,
       widthPx:100,heightPx:100,dpi:7200},
      {page:1,total:1,pageWidthPt:595,pageHeightPt:842,scale:1,
       widthPx:595,heightPx:842,dpi:72,rotation:90.4},
      {page:1,total:1,pageWidthPt:595,pageHeightPt:842,scale:1,
       widthPx:595,heightPx:842,dpi:72,rotation:'90'}]){
    const a=pagePreviewAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const lie=pagePreviewAnalysis({page:1,total:1,pageWidthPt:595,
    pageHeightPt:842,requestedScale:2,scale:1,widthPx:595,
    heightPx:842,dpi:72,capped:false,warnings:['SECRET text']});
  assert.equal(lie.callerTotalsDisagree,true);
  assert.equal(lie.capped,true);
  assert.ok(noPassed(lie));
  const exLie=pagePreviewExports({page:1,total:1,pageWidthPt:595,
    pageHeightPt:842,requestedScale:2,scale:1,widthPx:595,
    heightPx:842,dpi:72,capped:false,warnings:['SECRET text']});
  for(const out of [exLie.json,exLie.csv,exLie.markdown,exLie.txt])
    assert.ok(!out.includes('SECRET'),'warning text never exported');
  const ok=pagePreviewAnalysis({page:2,total:12,pageWidthPt:595,
    pageHeightPt:842,requestedScale:1.4,scale:1.4,widthPx:833,
    heightPx:1178,dpi:101,rotation:0,canvasWidthPx:833,
    canvasHeightPx:1178,capped:false,warnings:[]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.renderPixels,833*1178);
  assert.ok(ok.diagonalMm>360&&ok.diagonalMm<365);
  const ex=pagePreviewExports({page:2,total:12,pageWidthPt:595,
    pageHeightPt:842,requestedScale:1.4,scale:1.4,widthPx:833,
    heightPx:1178,dpi:101,rotation:0,canvasWidthPx:833,
    canvasHeightPx:1178},
    {fileName:'a\n.pdf',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/render_pixels,981274/);
  assert.match(ex.csv,/caller_totals_disagree,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=pagePreviewExports(
    {page:1,total:1,pageWidthPt:595,pageHeightPt:842,scale:1,
     widthPx:595,heightPx:842,dpi:72},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
