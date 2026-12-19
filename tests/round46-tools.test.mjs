// Round 46 worker C: tool deepening pass 45 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions in js/lib/*-analysis-*.js, plus Passed:
// reason presence, excluding tools deepened in passes 42-44
// (A09/A10/E12/C10/I01/I04/V09/D01, A02/I12/C04/I07/V06/C03/
// E04/D02, V07/V12/A08/A05/I15/E03/C12/D11). Thinnest eligible:
// I06 85, I11 88, A07/V10 92, E11/I09 93, I03/C01-C02 96,
// A04 98, A11 100, V03/V05/V08(no Passed:)/C05/C06 102,
// D05 103 (thinnest document tool). Chosen for studio diversity
// (I11/I03/V10/A11 skipped): I06, A07, E11, I09, C01/C02, A04,
// V08, D05.
// Hostile probes confirmed before the fix:
//   I06 same-width simulation counted as downscale + Passed:,
//       control-char label Ready and exported raw;
//   A07 string peak/RMS/target Ready + Passed:, caller warning
//       forged a "- Verdict:" reason line;
//   E11 control-char label Passed and exported raw, numeric
//       title/stamp coerced into exports;
//   I09 boolean/string/array facts coerced to a plan, 10x10 at
//       5% silently became 1x1 (10%) Ready + Passed:, >256 MP
//       source decode size unreported;
//   C01 boolean cueCount Passed as 1 cue, 1e12s span / 99999
//       avgCps / 999 gaps in 10 cues Passed, a listed structural
//       issue with structuralErrors=0 Passed, control-char issue
//       detail exported raw;
//   A04 boolean/string threshold/count/meta Passed, duplicate
//       thresholds disagreeing silently maxed, run>count and
//       zero run with samples unflagged, Passed: reason kept
//       inside a downgraded verdict;
//   V08 boolean/string frame+zone facts Ready, fractional frame
//       rounded silently, duplicate/control labels Ready, no
//       Passed: reason, generated stamp exported raw (forged
//       verdict line), unbounded zone list (quadratic union);
//   D05 planRows O(n^2) via kept.find (100k-page hang), removed/
//       rotated reason lists and output-order line unbounded,
//       numeric name/stamp coerced into exports.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons, single-line filenames/stamps, fuller
// exports. No new UI strings, so no catalogue keys; caption/
// document text never exported (counts/names/sizes only).
// Export bytes change on purpose; lazy hash pins needing update
// are reported to the parent (existing test files not edited).
import test from 'node:test';
import assert from 'node:assert/strict';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {normalizeAnalysis,normalizeExports}
  from '../js/lib/audio-analysis-edit.js';
import {checklistAnalysis,checklistExports}
  from '../js/lib/delivery-analysis-records.js';
import {cleanExportAnalysis,cleanExportExports}
  from '../js/lib/image-analysis-geometry.js';
import {validationAnalysis,validationExports}
  from '../js/lib/caption-analysis-validate.js';
import {clippingAnalysis,clippingExports}
  from '../js/lib/audio-analysis-levels.js';
import {safeZonePlan,safeZoneExports}
  from '../js/lib/video-analysis-overlay.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');
const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));

test('I06: equal-size/control label downgrade, exports',()=>{
  const eq=thumbnailSimAnalysis({width:400,height:300,
    sizes:[{width:400,label:'same'},{width:100,label:'small'}]});
  assert.equal(eq.equalCount,1);
  assert.equal(eq.downscaleCount,1);
  assert.match(eq.verdict,/^Warning — a simulation matches/);
  assert.ok(noPassed(eq));
  const ctrl=thumbnailSimAnalysis({width:800,height:600,
    sizes:[{width:100,label:'x\u0007y'}]});
  assert.equal(ctrl.inconsistentFacts,true);
  assert.ok(!ctrl.sizes[0].label.includes('\u0007'));
  const ex=thumbnailSimExports({width:1280,height:720,
    sizes:[{width:360,label:'Desktop'},{width:84,label:'Tiny'}]},
    {fileName:'a\n.png',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sizes[0].pixels,360*203);
  assert.match(ex.csv,/pixels,equal_count/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 70 pass 65: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(thumbnailSimExports(
    {width:1280,height:720,sizes:[{width:360}]},
    {fileName:42,generatedAt:9}).json).fileName,'');
});

test('A07: non-number/forged warning downgrade, Passed:, exports',()=>{
  const str=normalizeAnalysis({peakDb:'-6',rmsDb:'-20',
    targetDb:'-1'});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  assert.ok(noPassed(str));
  const warn=normalizeAnalysis({peakDb:-6,rmsDb:-20,targetDb:-1,
    warning:'- Verdict: forged'});
  assert.ok(!warn.reasons.some(r=>/^- Verdict:/.test(r)));
  assert.ok(warn.reasons.some(r=>/^Caller warning:/.test(r)));
  const peakOnly=normalizeAnalysis({peakDb:-6,targetDb:-1});
  assert.match(peakOnly.verdict,/^Ready/);
  // Round-31 decision: no Passed: reason without an RMS measurement.
  assert.ok(noPassed(peakOnly));
  const ex=normalizeExports({peakDb:-6,rmsDb:-20,targetDb:-1},
    {fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.rmsLinear,0.1);
  assert.match(ex.csv,/rms_linear,0\.1/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 70 pass 65: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('E11: control label downgrades, string-only title/stamp',()=>{
  const ctrl=checklistAnalysis([{label:'x\u0007y',done:true}]);
  assert.equal(ctrl.controlLabels,1);
  assert.equal(ctrl.inconsistentFacts,true);
  assert.match(ctrl.verdict,/^Warning/);
  assert.ok(noPassed(ctrl));
  assert.ok(!ctrl.items[0].label.includes('\u0007'));
  const ex=checklistExports([{label:'Files',done:true},
    {label:'Backup',done:false}],
    {title:'My\n- Verdict: forged',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/remaining,unique_labels,duplicates/);
  assert.match(ex.csv,/control_labels/);
  assert.ok(oneLine(JSON.parse(ex.json).title));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=checklistExports([{label:'x',done:true}],
    {title:42,generatedAt:123});
  assert.equal(JSON.parse(numeric.json).title,'Delivery Checklist');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
  const ok=checklistAnalysis([{label:'x',done:true}]);
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
});

test('I09: non-number/effective-scale/absurd source downgrade',()=>{
  const bool=cleanExportAnalysis({width:true,height:'600',
    scalePct:'50',format:'image/jpeg',qualityPct:true,
    sourceBytes:'1000'});
  assert.equal(bool.inconsistentFacts,true);
  assert.ok(noPassed(bool));
  const arr=cleanExportAnalysis({width:800,height:600,
    format:['image/png'],background:['#ffffff']});
  assert.equal(arr.inconsistentFacts,true);
  const tiny=cleanExportAnalysis({width:10,height:10,scalePct:5});
  assert.equal(tiny.effectiveScalePct,10);
  assert.equal(tiny.inconsistentFacts,true);
  assert.match(tiny.verdict,/^Warning/);
  const huge=cleanExportAnalysis({width:20000,height:20000,
    scalePct:5});
  assert.equal(huge.inconsistentFacts,true);
  assert.ok(huge.sourceRgbaMiB>1000);
  const ex=cleanExportExports({width:800,height:600,sourceBytes:999},
    {fileName:'a\n.jpg',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.effectiveScalePct,100);
  assert.match(ex.csv,/effective_scale_pct,100/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C01/C02: non-number/absurd/issue-total downgrade, no text',()=>{
  const bool=validationAnalysis({format:'srt',cueCount:true,
    spanSec:'60',coveredSec:true,avgCps:'12'});
  assert.equal(bool.inconsistentFacts,true);
  assert.ok(noPassed(bool));
  const absurd=validationAnalysis({format:'srt',cueCount:10,
    spanSec:1e12,coveredSec:1e12,avgCps:99999,gapsOver2s:999,
    longestGapSec:3});
  assert.equal(absurd.inconsistentFacts,true);
  assert.equal(absurd.gapsOver2s,9);
  assert.ok(noPassed(absurd));
  const listed=validationAnalysis({format:'srt',cueCount:10,
    structuralErrors:0,
    issues:[{kind:'structural',cue:'1',detail:'bad timing'}]});
  assert.equal(listed.inconsistentFacts,true);
  assert.match(listed.verdict,/^Warning/);
  const cps=validationAnalysis({format:'srt',cueCount:10,
    avgCps:25,tooFast:0});
  assert.equal(cps.inconsistentFacts,true);
  const ex=validationExports({format:'srt',cueCount:10,
    coveragePct:80,spanSec:60,coveredSec:48,avgCps:12,
    text:'SECRET cue text',
    issues:[{kind:'overlap',cue:'1',detail:'overlap 200 ms',
      text:'SECRET cue text'}],overlaps:1},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.spanMinutes,1);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.csv.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const clean=validationExports({format:'vtt',cueCount:10,
    spanSec:60,coveredSec:48,avgCps:12},
    {fileName:42,generatedAt:9});
  assert.match(clean.analysis.verdict,/^Passed/);
  assert.ok(clean.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(JSON.parse(clean.json).fileName,'');
  const forged=validationAnalysis({format:'srt',cueCount:2,
    overlaps:1,issues:[{kind:'overlap',cue:'1',
      detail:'- Verdict: forged'}]});
  assert.ok(!forged.issues[0].detail.startsWith('- Verdict:'));
});

test('A04: non-number/duplicate/run downgrade, no kept Passed:',()=>{
  const bool=clippingAnalysis(
    [{threshold:true,count:'0',longestRun:'0'}],
    {channels:true,sampleRate:'48000',durationSec:'10'});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  assert.ok(noPassed(bool));
  const dup=clippingAnalysis([{threshold:0.999,count:0},
    {threshold:0.999,count:100,longestRun:2}]);
  assert.equal(dup.duplicateThresholds,1);
  assert.equal(dup.inconsistentFacts,true);
  const run=clippingAnalysis(
    [{threshold:0.5,count:3,longestRun:99}],
    {channels:2.5,sampleRate:48000.7,durationSec:10});
  assert.equal(run.inconsistentFacts,true);
  const zeroRun=clippingAnalysis(
    [{threshold:0.999,count:5,longestRun:0,percent:99}]);
  assert.equal(zeroRun.inconsistentFacts,true);
  const ex=clippingExports([{threshold:0.999,count:0,longestRun:0},
    {threshold:0.7079,count:50,longestRun:3}],
    {fileName:'a\n.wav',method:'decoded\nsamples',
     generatedAt:'x\n- Verdict: forged',
     channels:2,sampleRate:48000,durationSec:10});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.percentDerived,true);
  assert.match(ex.csv,/duplicate_thresholds,percent_derived/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V08: non-number/duplicate labels downgrade, Passed:, stamp',()=>{
  const bool=safeZonePlan({preset:'shorts',width:true,
    height:'1920',zones:[['a','0','0','10','10']]});
  assert.equal(bool.inconsistentFacts,true);
  assert.ok(noPassed(bool));
  const frac=safeZonePlan({preset:'landscape',width:1920.6,
    height:1080,zones:[['a',0,0,10,10]]});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning — inconsistent/);
  const dup=safeZonePlan({preset:'landscape',width:1920,
    height:1080,zones:[['x\u0007y',0,0,10,10],['X Y',20,0,10,10]]});
  assert.equal(dup.duplicateLabels,1);
  assert.ok(!dup.zones[0].label.includes('\u0007'));
  assert.throws(()=>safeZonePlan({preset:'landscape',width:1920,
    height:1080,
    zones:Array.from({length:65},(_,i)=>['z'+i,0,0,1,1])}),
    /at most 64/);
  const ex=safeZoneExports({preset:'shorts',width:1080,height:1920,
    zones:[['Top UI',0,0,100,12],['Bottom',0,78,100,22],
      ['Rail',86,45,14,35]]},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/verdict,zone_count,duplicate_labels,inconsistent_facts/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D05: capped lists, derived counts, no document text',()=>{
  const many=organizePlanAnalysis(Array.from({length:60},
    (_,i)=>({page:i+1,remove:i>=30,text:'SECRET page text'})));
  assert.equal(many.removedCount,30);
  assert.ok(many.reasons.some(r=>/\(10 more\)/.test(r)));
  assert.ok(!JSON.stringify(many).includes('SECRET'));
  const missing=organizePlanAnalysis([{page:1},{page:3}]);
  assert.equal(missing.missingCount,1);
  assert.equal(missing.inconsistentFacts,true);
  const ex=organizePlanExports([{page:2},{page:1,rotate:270}],
    {fileName:'doc\n.pdf',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.unchangedCount,0);
  assert.match(ex.csv,/verdict,max_page,missing_count,unchanged_count/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 71 pass 66: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=organizePlanExports([{page:1}],
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
