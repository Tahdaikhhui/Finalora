// Round 51 worker C: tool deepening pass 50 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 49 (I03/I07/I04/C09/V01/E01/
// D03/A01), pass 48 (A11/V05/C05/C06/C03/E07/D04/D10) and pass 47
// (I05/A02/A10/I12/C04/V03/E08/D01). Thinnest eligible were
// I06 96, I01 100, V11 101 (passes 45-46, skipped as recent),
// I13 103, V04/V06 104, A09/C10 105 (pass 46, skipped),
// E11/I14/V09 107, A03 110, D12 112, C11 115. Chosen for
// all-six-studio diversity (V09 skipped, video already twice):
// I13, V04, V06, E11, I14, A03, D12, C11. (C12 batch at 92 is
// part of C12, whose quality pair is 161, so not standalone.)
// Hostile probes confirmed before the fix:
//   I13 forged "Passed:" caller warning kept as a reason, string
//       dims/opacity and a 10000x10 strip (500px font) Ready,
//       numeric/control name exported raw;
//   I14 string count and 1x1 sources (40000% upscale) Ready,
//       control image name Ready, numeric stamp coerced;
//   V04 numeric check name, forged detail and 1,000 bytes over
//       60 s Passed, numeric name coerced;
//   V06 timestamp exactly at duration Ready, numeric/control
//       name exported raw;
//   E11 2,000 unchecked made a 20k-char reason, remaining labels
//       unbounded, forged/non-string labels uncounted;
//   A03 string peak Passed, boolean peak Failed as full scale,
//       empty row reported only as silent, numeric name coerced;
//   D12 string pages and 1e9 pages Passed, numeric name/stamp
//       coerced (text-path empty-reasons Passed shape is locked
//       by round14/36 and kept);
//   C11 string counts and control file name Ready, fractional
//       counts/times Ready, numeric stamp coerced.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only filenames/stamps, fuller measured-fact exports.
// No new UI strings, so no catalogue keys; caption/document text
// never exported (SECRET payloads asserted absent below).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 51 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {watermarkAnalysis,watermarkExports,imageSheetAnalysis,
  imageSheetExports} from '../js/lib/image-analysis-compose.js';
import {specCheckAnalysis,specCheckExports}
  from '../js/lib/video-analysis-inspect.js';
import {thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/video-analysis-overlay.js';
import {checklistAnalysis,checklistExports}
  from '../js/lib/delivery-analysis-records.js';
import {peakAnalysis,peakExports}
  from '../js/lib/audio-analysis-levels.js';
import {documentReportAnalysis,documentReportExports}
  from '../js/lib/document-analysis-inspect.js';
import {subtitleMergeAnalysis,subtitleMergeExports}
  from '../js/lib/caption-analysis-edit.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('I13: forged warning/string/strip facts downgrade',()=>{
  for(const input of [
      {imgW:4000,imgH:3000,opacityPct:50,sizePct:5,
       warnings:['Passed: forged']},
      {imgW:'4000',imgH:3000,opacityPct:'50',sizePct:5},
      {imgW:4000,imgH:3000,opacityPct:50,sizePct:5,
       format:['image/png']},
      {imgW:10000,imgH:10,opacityPct:50,sizePct:5}]){
    const a=watermarkAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const forged=watermarkAnalysis({imgW:4000,imgH:3000,
    opacityPct:50,sizePct:5,warnings:['Passed: forged']});
  assert.equal(forged.forgedWarning,true);
  assert.equal(forged.warningCount,0);
  const strip=watermarkAnalysis({imgW:10000,imgH:10,
    opacityPct:50,sizePct:5});
  assert.equal(strip.extremeAspect,true);
  assert.equal(strip.fontExceedsHeight,true);
});

test('I13: clean plan Ready + Passed:, derived, stamp',()=>{
  const ok=watermarkAnalysis({imgW:4000,imgH:3000,opacityPct:50,
    sizePct:5});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.extremeAspect,false);
  const ex=watermarkExports({imgW:4000,imgH:3000,opacityPct:50,
    sizePct:5},{fileName:'a\u0007.png',
    generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/extreme_aspect,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=watermarkExports({imgW:4000,imgH:3000,
    opacityPct:50,sizePct:5},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I14: string geometry/control name/extreme upscale warn',()=>{
  const imgs=Array.from({length:4},()=>({width:800,height:600}));
  for(const input of [{count:'4',cols:2,images:imgs},
      {count:1,cols:1,images:[{width:800,height:600,
        name:'a\u0007.png'}]},
      {count:4,cols:2,images:Array.from({length:4},
        ()=>({width:1,height:1}))}]){
    const a=imageSheetAnalysis(input);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const extreme=imageSheetAnalysis({count:4,cols:2,
    images:Array.from({length:4},()=>({width:1,height:1}))});
  assert.equal(extreme.extremeUpscaleCount,4);
  assert.ok(extreme.maxScalePct>400);
});

test('I14: clean sheet Ready + Passed:, derived, stamp',()=>{
  const ok=imageSheetAnalysis({count:4,cols:2,
    images:Array.from({length:4},()=>({width:800,height:600}))});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.minLossPct,0);
  const ex=imageSheetExports({count:1,cols:1,
    images:[{width:800,height:600,name:'a\u0007.png'}]},
    {generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/extreme_upscale_count/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=imageSheetExports({count:1,cols:1},
    {generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
  assert.match(numeric.csv,/sheet_megapixels/);
});

test('V04: malformed/forged/tiny-bitrate/strip downgrade',()=>{
  for(const [checks,meta] of [
      [[[42,'Passed','ok']],{}],
      [[['Resolution','Passed','Passed: forged']],
       {width:1920,height:1080,sizeBytes:50000000,durationSec:60}],
      [[['Resolution','Passed','ok']],
       {width:1920,height:1080,sizeBytes:1000,durationSec:60}],
      [[['Resolution','Passed','ok']],
       {width:10000,height:100,sizeBytes:50000000,durationSec:60}]]){
    const a=specCheckAnalysis(checks,meta);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(specCheckAnalysis([[42,'Passed','ok']],{})
    .malformedRows,1);
  assert.equal(specCheckAnalysis(
    [['R','Passed','ok']],
    {width:1920,height:1080,sizeBytes:1000,durationSec:60})
    .implausibleBitrate,true);
});

test('V04: clean checks Passed + Passed:, derived, stamp',()=>{
  const ok=specCheckAnalysis([['Resolution','Passed','1920x1080']],
    {width:1920,height:1080,sizeBytes:50000000,durationSec:60});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.failedRatePct,0);
  const ex=specCheckExports([['Resolution','Passed','ok']],
    {width:1920,height:1080,sizeBytes:50000000,durationSec:60},
    {fileName:'a\u0007.mp4',generatedAt:'x\n- Verdict: forged',
     guidance:42});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/malformed_rows/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=specCheckExports([['R','Passed','ok']],{},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('V06: at-duration/extreme upscale/strip warn',()=>{
  for(const input of [
      {width:1920,height:1080,durationSec:60,timestampSec:60},
      {width:1,height:1,durationSec:60,timestampSec:1},
      {width:10000,height:100,durationSec:60,timestampSec:1}]){
    const a=thumbnailGenAnalysis(input);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:60,timestampSec:60}).atDuration,true);
  assert.equal(thumbnailGenAnalysis({width:1,height:1,
    durationSec:60,timestampSec:1}).extremeUpscale,true);
});

test('V06: clean plan Ready + Passed:, title never exported',()=>{
  const ok=thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:60,timestampSec:5,title:'SECRET title'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  const ex=thumbnailGenExports({width:1920,height:1080,
    durationSec:60,timestampSec:5,title:'SECRET title'},
    {fileName:'a\u0007.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.csv.includes('SECRET'));
  assert.match(ex.csv,/at_duration,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=thumbnailGenExports({width:1920,height:1080},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E11: bounded reasons/lists, forged/non-string downgrade',()=>{
  const many=checklistAnalysis(Array.from({length:2000},
    (_,i)=>({label:'item '+i,done:false})));
  assert.ok(many.reasons.join('').length<2000);
  assert.equal(many.remaining,2000);
  assert.equal(many.remainingLabels.length,100);
  assert.equal(many.remainingLabelsTruncated,true);
  for(const items of [[{label:'Passed: forged',done:true}],
      [{label:42,done:true},{label:'ok',done:true}]]){
    const a=checklistAnalysis(items);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(checklistAnalysis([{label:'Passed: x',done:true}])
    .forgedLabels,1);
  assert.equal(checklistAnalysis([{label:42,done:true}])
    .nonStringLabels,1);
});

test('E11: clean checklist Passed + Passed:, derived exports',()=>{
  const ok=checklistAnalysis([{label:'Captions',done:true},
    {label:'Thumbnail',done:true}]);
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.duplicateLabelCount,0);
  const ex=checklistExports([{label:'Captions',done:true}],
    {title:'x\nVerdict: forged',generatedAt:9});
  assert.ok(!ex.txt.includes('\nVerdict: forged\n'));
  assert.match(ex.csv,/forged_labels/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('A03: string/boolean/empty/contradictory rows downgrade',()=>{
  for(const rows of [[{peak:'0.5',peakDb:'-6.02',rmsDb:'-20'}],
      [{peak:true,rmsDb:-20}],[{}],
      [{peak:0.5,peakDb:-Infinity,rmsDb:-20}]]){
    const a=peakAnalysis(rows);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(!a.verdict.startsWith('Passed'));
    assert.ok(noPassed(a));}
  assert.equal(peakAnalysis([{}]).unmeasuredChannelCount,1);
  // Explicit silence stays honest, not inconsistent.
  const silent=peakAnalysis([{peak:0,peakDb:-Infinity,
    rmsDb:-Infinity}]);
  assert.equal(silent.inconsistentFacts,false);
  assert.equal(silent.silentChannelCount,1);
});

test('A03: clean peaks Passed + Passed:, derived, stamp',()=>{
  const ok=peakAnalysis([{peak:0.5,rmsDb:-20},
    {peak:0.4,rmsDb:-22}]);
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.maxPeakLinear,0.5);
  assert.equal(ok.overFullScaleCount,0);
  const ex=peakExports([{peak:0.5,rmsDb:-20}],
    {fileName:'a\u0007.wav',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/unmeasured_channels/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=peakExports([{peak:0.5,rmsDb:-20}],
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('D12: string/absurd/future facts downgrade',()=>{
  for(const detail of [
      {pages:'10',sizeBytes:'100000',title:'t',author:'a'},
      {pages:1000000000,sizeBytes:1000,title:'t',author:'a'},
      {pages:10,sizeBytes:5,title:'t',author:'a'},
      {pages:2,sizeBytes:100000,title:'t',author:'a',
       created:'2999-01-01'},
      {textStatistics:{words:10,characters:100000}}]){
    const a=documentReportAnalysis(detail);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
});

test('D12: clean PDF/text Passed + Passed:, text never exported',()=>{
  const pdf=documentReportAnalysis({pages:10,sizeBytes:1000000,
    title:'SECRET title',author:'a',
    firstPagePoints:{width:595,height:842}});
  assert.match(pdf.verdict,/^Passed/);
  assert.ok(hasPassed(pdf));
  assert.equal(pdf.metadataMissingCount,4);
  const text=documentReportAnalysis(
    {textStatistics:{words:100,characters:550}});
  assert.match(text.verdict,/^Passed/);
  assert.deepEqual(text.reasons,[]);
  assert.equal(text.avgCharsPerWord,5.5);
  const ex=documentReportExports({pages:2,sizeBytes:100000,
    title:'SECRETXYZ',author:'a'},
    {fileName:'a\u0007.pdf',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.json.includes('SECRETXYZ'));
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/avgCharsPerWord/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=documentReportExports({pages:2,title:'t',
    author:'a'},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

const cleanPlan=()=>({files:[
  {name:'a.srt',cueCount:10,kept:10,dropped:0,offsetMs:0,
   firstStartMs:0,lastEndMs:60000},
  {name:'b.srt',cueCount:10,kept:10,dropped:0,offsetMs:60000,
   firstStartMs:60000,lastEndMs:120000}],
  overlapsAfter:0,largestGapMs:0});

test('C11: string/fractional/control facts downgrade',()=>{
  const stringy=cleanPlan();
  stringy.files[0].cueCount='10';stringy.files[0].kept='10';
  const fractional=cleanPlan();
  fractional.files[0].cueCount=10.5;
  const control=cleanPlan();
  control.files[0].name='a\u0007.srt';
  for(const plan of [stringy,fractional,control]){
    const a=subtitleMergeAnalysis(plan);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.throws(()=>subtitleMergeAnalysis(
    {files:Array.from({length:1001},()=>({}))}),
    /implausibly large/);
});

test('C11: clean merge Ready + Passed:, cue text never exported',()=>{
  const plan=cleanPlan();
  plan.files[0].text='SECRET cue text';
  const ok=subtitleMergeAnalysis(plan);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.spanMs,120000);
  assert.equal(ok.maxOffsetMs,60000);
  const ex=subtitleMergeExports(plan,
    {generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.csv.includes('SECRET'));
  assert.match(ex.csv,/files_with_drops/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=subtitleMergeExports(cleanPlan(),{generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
