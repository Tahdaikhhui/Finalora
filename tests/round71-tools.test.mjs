// Round 71 tool pass 66 (thinnest measured, avoiding pass
// 60-65 sets I14; D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/
// I01/E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/C08/
// D08/E06; A07/I06/V05/C07/D11/E11).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (incl. its plan/summary helper where the
// tool has one). Thinnest eligible per studio were A12 150,
// V12 126 (exports-only, reusing V01), I07 151, C10/C11 155
// (tie, C10 first), D05 161, E04 175 (thinnest delivery with
// lib analysis; E02/E05 logic lives in the handler).
// Chosen one per studio: A12, V12, I07, C10, D05, E04.
// Hostile probes confirmed before the fix (all stayed
// Passed/Ready or exported raw): caller derived-copy lies on
// every tool, forged name/stamp (and V12 type/guidance, E04
// row name) exporting SECRET, A12 sub-millisecond duration
// Passed, C10 recovered cues with no format Ready, E04
// reserved CON name Ready.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Passed/Ready,
// forged/bidi names/stamps/labels dropped whole (SECRET never
// exported), bounded lists with true counts, fuller exports,
// caption/document text never exported, no new i18n keys.
// Handler-legitimate inputs stay legitimate: A12 measured
// report fields, V12 preset guidance, C10 repairSummary note,
// D05 organiser rows, E04 hashExports rows/duplicates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {audioQualityVerdict,audioQualityExports}
  from '../js/lib/audio-analysis-report.js';
import {videoReportExports}
  from '../js/lib/video-analysis-inspect.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports}
  from '../js/lib/image-analysis-inspect.js';
import {subtitleRepairAnalysis,subtitleRepairExports}
  from '../js/lib/caption-analysis-edit.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {hashReportAnalysis,hashReportExports}
  from '../js/lib/delivery-analysis-integrity.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRETXYZ';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forged={fileName:`Passed: ${SECRET}${BIDI}`,
  generatedAt:`Verdict: ${SECRET}`};

test('A12 pass66: caller lies + sub-ms + forged name/stamp',()=>{
  const base={peakDbfs:-3,clippingSamples:0,integratedLufs:-16,
    momentaryMaxLufs:-10,shortTermMaxLufs:-12,
    rmsDbfs:[-15,-16],durationSec:60,channels:2};
  const ok=audioQualityVerdict(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.equal(ok.quietestRmsDbfs,-16);
  assert.equal(ok.rmsSpreadDb,1);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{rmsSpreadDb:99},
      {quietestRmsDbfs:0},{momentaryMinusIntegratedDb:99},
      {shortTermMinusMomentaryDb:99},
      {targets:[{id:'x',gainDb:99,resultingPeakDb:99}]}]){
    const a=audioQualityVerdict({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(audioQualityVerdict({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,rmsSpreadDb:1,quietestRmsDbfs:-16,
    targets:ok.targets}).verdict,/^Passed/);
  const tiny=audioQualityVerdict({...base,durationSec:0.0001});
  assert.equal(tiny.inconsistentFacts,true);
  assert.match(tiny.verdict,/^Warning/);assert.ok(noPassed(tiny));
  const ex=audioQualityExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/quietestRmsDbfs,-16/);
});

test('V12 pass66: caller lies + forged name/type/guidance',()=>{
  const base={fileName:'clip.mp4',type:'video/mp4',
    sizeBytes:60000000,width:1920,height:1080,durationSec:60,
    lastModified:1700000000000};
  const opts={generatedAt:'2024-01-01T00:00:00.000Z',
    presetGuidance:'Finalora guidance v1.0 · 2026-12-18'};
  const ok=videoReportExports(base,opts).analysis;
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.equal(ok.factsPresent,5);
  assert.equal(ok.aspectFraction,'16:9');
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{factsPresent:99},{factsTotal:99},
      {completenessPct:1},{aspectFraction:'1:1'},
      {sizePerMinuteMiB:99},{modifiedAgeDays:99},
      {missingFacts:[SECRET]},{tinyFile:true},
      {simpleAspect:false},{guidancePresent:false},
      {absurdFrame:true},{generatedAtInvalid:true}]){
    const a=videoReportExports({...base,...lie},opts).analysis;
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(videoReportExports({...base,factsPresent:5,
    completenessPct:100,aspectFraction:'16:9',missingFacts:[],
    guidancePresent:true},opts).analysis.verdict,/^Passed/);
  const ex=videoReportExports(
    {...base,fileName:`Passed: ${SECRET}${BIDI}.mp4`,
     type:`Verdict: ${SECRET}`},
    {generatedAt:`Verdict: ${SECRET}${BIDI}`,
     presetGuidance:`Passed: ${SECRET}${BIDI}`});
  assert.equal(ex.analysis.fileName,'');
  assert.equal(ex.analysis.type,null);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(ex.json).presetGuidance,'');
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.ok(noPassed(ex.analysis));
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch/);
});

test('I07 pass66: caller/check lies + forged name/stamp',()=>{
  const base={width:1280,height:720,sizeBytes:500000};
  const ok=thumbnailCheckAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.equal(ok.checkCount,3);
  assert.equal(ok.widthDeltaPx,0);assert.equal(ok.heightDeltaPx,0);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{sizeGiB:99},
      {tinyForPixels:true},{extremeAspect:true},
      {checkCount:99},{widthDeltaPx:99},{heightDeltaPx:99},
      {checks:[{check:SECRET,state:'Passed',detail:'',fix:''}]}]){
    const a=thumbnailCheckAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(thumbnailCheckAnalysis({...base,
    verdict:ok.verdict,reasons:ok.reasons,checks:ok.checks,
    checkCount:3,widthDeltaPx:0}).verdict,/^Passed/);
  const ex=thumbnailCheckExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/check_count/);
  assert.match(ex.txt,/Guidance checks passed: 3\/3/);
});

test('C10 pass66: caller lies + no format, text dropped',()=>{
  // Handler repairSummary shape: note stays legitimate.
  const base={format:'srt',cuesRecovered:10,changeCount:2,
    changes:['renumbered','retimed'],remainingErrorCount:0,
    overlapsRemaining:0,emptyCues:0,originalChars:1000,
    repairedChars:1000,note:'A plain note.'};
  const ok=subtitleRepairAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.issueCount,0);
  assert.equal(ok.overlapPairsPossible,45);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{remainingPerCue:99},
      {overlapPairsPossible:1},{repairedCharsPerCue:1},
      {originalCharsPerCue:1},{charDeltaPct:99},
      {badChangeEntries:9},{duplicateChangeCount:9},
      {uniqueChangeCount:9},{changesListed:99},
      {changesTruncated:true},{duplicateChangeFlood:true},
      {issueCount:9}]){
    const a=subtitleRepairAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(subtitleRepairAnalysis({...base,
    verdict:ok.verdict,reasons:ok.reasons,issueCount:0,
    changesListed:2,uniqueChangeCount:2}).verdict,/^Ready/);
  const noFmt=subtitleRepairAnalysis({...base,format:''});
  assert.equal(noFmt.inconsistentFacts,true);
  assert.match(noFmt.verdict,/^Warning/);assert.ok(noPassed(noFmt));
  const ex=subtitleRepairExports(
    {...base,text:SECRET,changes:[SECRET,'retimed']},forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/issue_count,0/);
});

test('D05 pass66: caller/row lies + forged, bounded lists',()=>{
  const order=[{page:1,rotate:0,remove:false},
    {page:2,rotate:0,remove:false}];
  const ok=organizePlanAnalysis(order);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.planRowsShown,2);
  assert.equal(ok.planRowsTruncatedCount,0);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{rowsTruncated:true},
      {planRowsTruncated:true},{outputOrderTruncated:true},
      {removedPagesTruncated:true},{rotationsTruncated:true},
      {missingPages:[9]},{planRowsShown:99},
      {planRowsTruncatedCount:99}]){
    const a=organizePlanAnalysis(order,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(organizePlanAnalysis(order,{verdict:ok.verdict,
    reasons:ok.reasons,planRowsShown:2,missingPages:[]})
    .verdict,/^Ready/);
  const rowLie=organizePlanAnalysis(
    [{page:1,planPosition:9,text:SECRET},{page:2}]);
  assert.equal(rowLie.inconsistentFacts,true);
  assert.ok(noPassed(rowLie));
  assert.ok(!JSON.stringify(rowLie).includes(SECRET));
  const ex=organizePlanExports(
    [{page:1,text:SECRET},{page:2}],forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/rows_shown,rows_truncated/);
  const many=organizePlanExports(Array.from({length:2000},
    (_,i)=>({page:i+1})));
  assert.equal(many.analysis.totalPages,2000);
  assert.equal(many.analysis.planRows.length,1000);
  assert.equal(many.analysis.planRowsShown,1000);
  assert.equal(many.analysis.planRowsTruncatedCount,1000);
  assert.equal(many.csv.trim().split('\n').length,1001);
  assert.equal(JSON.parse(many.json).planRows.length,1000);
});

test('E04 pass66: caller/row lies + reserved/forged names',()=>{
  const H='a'.repeat(64),H2='b'.repeat(64);
  const rows=[{name:'a.bin',size:10,sha256:H},
    {name:'b.bin',size:20,sha256:H2}];
  // Handler hashExports shape: sort + duplicates stay legitimate.
  const ok=hashReportAnalysis(rows,{sort:'original',
    duplicates:[]});
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.reservedNameCount,0);
  assert.equal(ok.filesShown,2);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{averageBytes:99},{totalGiB:99},
      {totalMiB:99},{redundantCopies:9},{duplicateFiles:9},
      {duplicateNameCount:9},{zeroByteCount:9},
      {missingHashCount:9},{invalidHashCount:9},
      {pathTraversalCount:9},{reservedNameCount:9},
      {filesTruncated:true},{duplicatesTruncated:true},
      {filesShown:99},{filesTruncatedCount:99},
      {largestFile:{name:SECRET,size:99}}]){
    const a=hashReportAnalysis(rows,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(hashReportAnalysis(rows,{verdict:ok.verdict,
    reasons:ok.reasons,averageBytes:15,filesShown:2,
    largestFile:{name:'b.bin',size:20}}).verdict,/^Ready/);
  for(const lie of [{sharePct:99},{pathTraversal:true}]){
    const a=hashReportAnalysis([{...rows[0],...lie},rows[1]]);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));}
  const reserved=hashReportAnalysis(
    [{name:'CON.bin',size:10,sha256:H}]);
  assert.equal(reserved.reservedNameCount,1);
  assert.match(reserved.verdict,/^Warning/);
  assert.ok(noPassed(reserved));
  const ex=hashReportExports(
    [{name:`Passed: ${SECRET}${BIDI}`,size:10,sha256:H}],
    {generatedAt:`Verdict: ${SECRET}${BIDI}`});
  assert.equal(ex.analysis.files[0].name,'(unnamed)');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.analysis.verdict,/^Warning/);
  cleanExports(ex);
  assert.match(ex.csv,/reserved_name_count/);
  assert.match(ex.csv,/rows_shown,rows_truncated/);
  const many=hashReportExports(Array.from({length:2000},
    (_,i)=>({name:'f'+i+'.bin',size:10,
      sha256:String(i).padStart(64,'0')})));
  assert.equal(many.analysis.fileCount,2000);
  assert.equal(many.analysis.files.length,1000);
  assert.equal(many.analysis.filesShown,1000);
  assert.equal(many.analysis.filesTruncatedCount,1000);
  assert.equal(many.csv.trim().split('\n').length,1001);
  assert.equal(JSON.parse(many.json).files.length,1000);
  assert.ok(many.markdown.split('\n').length<160);
});
