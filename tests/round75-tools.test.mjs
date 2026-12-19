// Round 75 tool pass 70 (thinnest measured, avoiding pass
// 61-69 sets D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/
// I01/E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/C08/
// D08/E06; A07/I06/V05/C07/D11/E11; A12/V12/I07/C10/D05/E04;
// A01/V09/I03/C11/D02/E01; A10/V08/I08/C01/D06/E12; A08/V01/
// I10/C09/D03/E07).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (incl. its plan/summary helper where the
// tool has one). Thinnest eligible per studio were A11 163
// (A06 193, A05 195), V10 162 (V11 164), I11 167 (I14 170,
// I05 171), C05 178 (C12 quality+batch 253), D04 182
// (D07 188), E08 224 (E02/E05 handler-only).
// Chosen one per studio: A11, V10, I11, C05, D04, E08.
// Hostile probes confirmed before the fix (all stayed
// Passed/Ready or exported raw): caller derived-copy lies on
// every tool, forged/bidi name/stamp/format/label/folder/entry
// exporting SECRET in most formats, A11 boolean loudness
// inventing target gains and forged target id/label kept,
// V10 sub-millisecond plan ready, I11 reserved CON name Ready,
// C05 2,000-row exports unbounded, D04 omitted-list JSON
// unbounded, E08 arbitrary plan fields spread into exports,
// reserved entry Ready and 100-name empty warning unbounded.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Passed/Ready,
// forged/bidi/control names/stamps/labels dropped whole
// (SECRET never exported), bounded lists with true counts,
// fuller exports, caption/document text never exported, no
// new i18n keys. Newline-only names stay single-line
// sanitised (pinned); A11 fractional block counts still floor
// (pinned, round30), E08 arbitrary extra plan text is dropped
// not exported (pinned).
// Handler-legitimate inputs stay legitimate: A11 measured
// facts + default targets, V10 segment inputs + format ext,
// I11 name/width/height/sizeBytes sides, C05 cpsReport rep
// (shortCues/worst/tooFast rows), D04 extractPlan spread
// (ranges/pages/omittedPages/label), E08 zipPackagePlan
// spread (entries/warnings/totals).
import test from 'node:test';
import assert from 'node:assert/strict';
import {loudnessAnalysis,loudnessExports,loudnessTargetPlan}
  from '../js/lib/audio-analysis-report.js';
import {segmentExportPlan,segmentVerdictAnalysis,
  segmentPlanExports} from '../js/lib/video-analysis-encode.js';
import {compareAnalysis,compareExports}
  from '../js/lib/image-analysis-inspect.js';
import {readingSpeedAnalysis,readingSpeedExports}
  from '../js/lib/caption-analysis-analyze.js';
import {extractAnalysis,extractExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {zipPackagePlan,zipPackageAnalysis,zipPackageExports}
  from '../js/lib/delivery-analysis-package.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRET';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forged=`Passed: ${SECRET}${BIDI}`;
const forgedStamp=`Verdict: ${SECRET}${BIDI}`;

test('A11 pass70: caller lies, forged target/name/stamp',()=>{
  const base={integratedLufs:-16,momentaryMaxLufs:-10,
    shortTermMaxLufs:-12,peakDb:-3,rmsDbPerChannel:[-20,-21],
    gatedBlockCount:80,blockCount:100,relativeGateLufs:-26,
    sampleRate:48000};
  const ok=loudnessAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  // Derived copy re-fed stays legitimate; fractional blocks floor.
  assert.match(loudnessAnalysis({...base,...ok}).verdict,/^Passed/);
  assert.match(loudnessAnalysis({...base,gatedBlockCount:80.7})
    .verdict,/^Passed/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {callerFactsConsistent:false},{headroomDb:99},
      {channelCount:9},{crestFactorDb:1},
      {shortTermMinusIntegratedLu:99},
      {momentaryMinusShortTermLu:99},{gatedSharePct:1},
      {samplePeakDbfs:0},{gatedOutBlocks:1},{gatedOutPct:99},
      {quietestRmsDbfs:0},{loudestRmsDbfs:0},{rmsSpreadDb:99},
      {channelsSupplied:99},{nearestTarget:'x'},
      {nearestTargetGainDb:99},{plainGainTargets:99},
      {targets:[{id:SECRET}]}]){
    const a=loudnessAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  // Non-number loudness is unmeasurable, forged target dropped.
  assert.equal(loudnessTargetPlan({integratedLufs:true,
    peakDb:true})[0].gainDb,null);
  const plan=loudnessTargetPlan({integratedLufs:-16,peakDb:-3},
    [{id:forged,label:forged,lufs:-14}]);
  assert.equal(plan[0].id,'');assert.equal(plan[0].label,'');
  assert.ok(!JSON.stringify(plan).includes(SECRET));
  const ex=loudnessExports(base,
    {fileName:`${forged}.mp3`,generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch/);
  // Newline-only name stays single-line sanitised.
  assert.equal(JSON.parse(loudnessExports(base,
    {fileName:'a\nb.mp3'}).json).fileName,'a b.mp3');
});

test('V10 pass70: caller lies, tiny plan, forged format/name',()=>{
  const base={durationSec:120,startSec:10,endSec:40,
    sourceBytes:12000000,maxSegmentSec:600,format:'mp4'};
  const ok=segmentVerdictAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.ready,true);
  assert.match(segmentVerdictAnalysis({...base,...ok}).verdict,
    /^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {warnings:[forged]},{inconsistentFacts:true},
      {callerMismatch:true},{callerTotalsDisagree:true},
      {tinySegment:true},{implausibleRate:true},
      {effectiveLengthMinutes:99},{realtimeExportSec:99},
      {estimateNote:forged}]){
    const a=segmentVerdictAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.equal(a.ready,false);
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  // Sub-millisecond segment warns in the plan itself.
  const tiny=segmentExportPlan({durationSec:120,startSec:0,
    endSec:0.0005,sourceBytes:12000000});
  assert.equal(tiny.ready,false);
  assert.ok(tiny.warnings.some(w=>/millisecond/.test(w)));
  const ex=segmentPlanExports({...base,format:forged},
    {fileName:`${forged}.mp4`,generatedAt:forgedStamp});
  assert.equal(ex.analysis.format,null);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
});

test('I11 pass70: caller lies, reserved/forged names',()=>{
  const base={before:{name:'a.png',width:1000,height:500,
      sizeBytes:500000},
    after:{name:'b.png',width:1000,height:500,sizeBytes:250000}};
  const ok=compareAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(compareAnalysis({...base,...ok}).verdict,/^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {sameName:true},{extremeAspect:true},{implausibleBpp:true},
      {aspectMismatch:true},{identicalFacts:true},
      {zeroByte:true},{absurdFacts:true},{invalidRequest:true},
      {orientationChanged:true},{sizeDeltaBytes:1},
      {pixelDelta:1},{pixelRatioPct:1},{widthDelta:9},
      {heightDelta:9},{widthScalePct:1},{heightScalePct:1}]){
    const a=compareAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const reserved=compareAnalysis({
    before:{name:'CON.png',width:100,height:100,sizeBytes:10000},
    after:{name:'b.png',width:100,height:100,sizeBytes:5000}});
  assert.match(reserved.verdict,/^Warning/);
  assert.ok(noPassed(reserved));
  const ex=compareExports({before:{...base.before,
      name:`${forged}.png`},after:base.after},
    {generatedAt:forgedStamp});
  assert.equal(ex.analysis.before.name,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
});

test('C05 pass70: caller lies, bounded rows, no cue text',()=>{
  const rows=Array.from({length:3},(_,i)=>({index:i+1,
    startMs:i*2000,endMs:i*2000+2000,durationSec:2,chars:20,
    cps:10,tooFast:false,text:SECRET}));
  // cpsReport-shaped rep (shortCues/worst/tooFast) stays legitimate.
  const base={maxCps:20,minDurationSec:1,rows,shortCues:[],
    worst:rows.map(r=>({index:r.index,cps:10,durationSec:2,
      chars:20}))};
  const ok=readingSpeedAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.ok(!JSON.stringify(ok).includes(SECRET));
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {orderMismatch:true},{duplicateIndexes:9},
      {meanDurationSec:99},{shortCues:[99]},
      {worst:[{index:99,cps:999,durationSec:1,chars:1}]}]){
    const a=readingSpeedAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const big={maxCps:20,minDurationSec:1,
    rows:Array.from({length:2000},(_,i)=>({index:i+1,
      startMs:i*2000,endMs:i*2000+2000,durationSec:2,chars:20,
      cps:10,text:SECRET}))};
  const ex=readingSpeedExports(big,
    {fileName:`${forged}.srt`,generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(ex.json).rows.length,1000);
  assert.equal(JSON.parse(ex.json).rowsShown,1000);
  assert.equal(JSON.parse(ex.json).rowsTruncatedCount,1000);
  assert.equal(JSON.parse(ex.json).cueCount,2000);
  assert.ok(ex.csv.split('\n').length<=1002);
  assert.match(ex.csv,/rows_truncated_count/);
  cleanExports(ex);
});

test('D04 pass70: caller lies, forged label, bounded lists',()=>{
  // extractPlan-shaped spread stays legitimate.
  const base={total:10,pages:[1,2,3,4,5,6],
    label:'1, 2, 3, 4, 5, 6',ranges:[[1,6]],
    omittedPages:[7,8,9,10],pageCount:6,uniquePages:6,
    duplicatedPages:[],omittedCount:4};
  const ok=extractAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(extractAnalysis({...base,...ok}).verdict,/^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {descending:true},{dupListMismatch:true},
      {countsMismatch:true},{invalidPages:9},
      {pagesDerived:false},{duplicatedPct:99},
      {meanRunLength:99},{omittedPages:[99]},
      {omittedListTruncated:true},
      {callerOmittedDisagrees:true},{ranges:[[1,99]]},
      {ranges:[[SECRET,6]]}]){
    const a=extractAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=extractExports({...base,label:forged,text:SECRET},
    {fileName:`${forged}.pdf`,generatedAt:forgedStamp});
  assert.equal(ex.analysis.label,'1, 2, 3, 4, 5, 6');
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  const big=extractExports({total:10000,pages:[1]});
  assert.equal(JSON.parse(big.json).omittedPages.length,100);
  assert.equal(JSON.parse(big.json).omittedTruncatedCount,9899);
  assert.equal(JSON.parse(big.json).omittedCount,9999);
  assert.match(big.csv,/omitted_truncated_count/);
});

test('E08 pass70: caller lies, spread dropped, forged/reserved',()=>{
  const plan=zipPackagePlan([{name:'a.txt',size:1000},
    {name:'b.png',size:2000}],{folder:'delivery'});
  const ok=zipPackageAnalysis(plan);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(zipPackageAnalysis({...plan,...ok}).verdict,
    /^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {warnings:[forged]},{inconsistentFacts:true},
      {callerMismatch:true},{invalidEntries:9},
      {duplicateEntryNameCount:9},
      {duplicateEntryNamesTruncated:true},
      {duplicateEntryNames:['x']},
      {largestEntry:{entryName:SECRET,sizeBytes:1,sharePct:1}}]){
    const a=zipPackageAnalysis({...plan,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  // Arbitrary extra plan text is dropped, never exported.
  const extra=zipPackageAnalysis({...plan,text:SECRET});
  assert.ok(!JSON.stringify(extra).includes(SECRET));
  assert.ok(!('text' in extra));
  const reserved=zipPackageAnalysis({folder:'delivery',
    maxTotalBytes:1000000,entries:[{name:'CON.txt',
      entryName:'delivery/CON.txt',sizeBytes:1000,renamed:false,
      likelyStored:false,sharePct:100}]});
  assert.match(reserved.verdict,/^Warning/);
  assert.ok(noPassed(reserved));
  const ex=zipPackageExports({...plan,folder:forged,
    entries:[{name:`${forged}.txt`,
      entryName:`delivery/${forged}.txt`,sizeBytes:1000,
      renamed:false,likelyStored:false,sharePct:100}]},
    {generatedAt:forgedStamp});
  assert.equal(ex.analysis.folder,'delivery');
  assert.equal(ex.analysis.entries[0].name,'');
  assert.equal(ex.analysis.entries[0].entryName,'delivery/file');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  // Empty-file warning bounded with true count, plan == analysis.
  const emptyPlan=zipPackagePlan(Array.from({length:100},
    (_,i)=>({name:`e${i}.txt`,size:0})));
  assert.match(emptyPlan.warnings[0],/and 95 more/);
  assert.equal(zipPackageAnalysis(emptyPlan).callerMismatch,
    false);
  const big=zipPackageExports(zipPackagePlan(
    Array.from({length:2000},(_,i)=>({name:`f${i}.txt`,
      size:1000}))));
  assert.equal(JSON.parse(big.json).entries.length,1000);
  assert.equal(JSON.parse(big.json).entriesTruncated,1000);
  assert.equal(JSON.parse(big.json).count,2000);
});
