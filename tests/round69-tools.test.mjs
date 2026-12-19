// Round 69 tool pass 64 (thinnest measured, avoiding pass
// 60-63 set I14; D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/
// I01/E10/D12; A03/V07/C06/E09/D01/D10/I02).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions. Thinnest eligible were V02/A04/A07 146,
// I04/I06 149, C08 150, I07/V05 151, A12/C07 152, D08/D11/C10/
// C11/V08 155, E06 163 (thinnest delivery). Chosen one per
// studio: V02, A04, I04, C08, D08, E06.
// Hostile probes confirmed before the fix (all stayed
// Ready/Passed or exported raw): caller derived-copy lies on
// every tool, forged name/stamp (and A04 method, E06 name/type)
// exporting SECRET, V02 1x1 Passed, A04 sub-sample duration
// Passed with NaN percent, C08 48000 wpm Ready, D08 caller
// duplicate claim for a single page, E06 traversal/reserved
// names Passed and raw, unbounded V02/A04/D08 CSV+JSON and
// E06 txt/Markdown lists.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Ready/Passed,
// forged/bidi names/stamps dropped whole (SECRET never
// exported), bounded lists with true counts, fuller exports,
// caption/document text never exported, no new i18n keys.
// V02 row verdict stays ignored-not-trusted (round26 pin);
// D08 deduped-handler duplicate list and PNG quality (handler
// always sends it) stay legitimate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {presetComparisonAnalysis,presetComparisonExports}
  from '../js/lib/video-analysis-geometry.js';
import {clippingAnalysis,clippingExports}
  from '../js/lib/audio-analysis-levels.js';
import {cropAnalysis,cropExports}
  from '../js/lib/image-analysis-geometry.js';
import {transcriptAnalysis,transcriptExports}
  from '../js/lib/caption-analysis-analyze.js';
import {pageImageAnalysis,pageImageExports}
  from '../js/lib/document-analysis-render.js';
import {inventoryAnalysis,inventoryExports}
  from '../js/lib/delivery-analysis-report.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRET';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forged={fileName:`Passed: ${SECRET}${BIDI}`,
  generatedAt:`Verdict: ${SECRET}`};

test('V02 pass64: caller/row lies + tiny + forged downgrade',()=>{
  const rows=[{preset:'1080p',width:1920,height:1080,scale:1,
    fitW:1920,fitH:1080,padX:0,padY:0,fillCropW:1920,
    fillCropH:1080,fillRetainedPercent:100,verdict:'Exact match'}];
  const base={width:1920,height:1080};
  assert.match(presetComparisonAnalysis(rows,base).verdict,/^Passed/);
  assert.ok(hasPassed(presetComparisonAnalysis(rows,base)));
  assert.match(presetComparisonAnalysis(rows,
    {...base,sameAspectCount:1,upscaleCount:0,nativeCount:1,
     aspectDecimal:1.7778,megapixels:2.07,recommendedIndex:0,
     recommendedScalePct:100,sourceKnown:true}).verdict,/^Passed/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{sameAspectCount:99},
      {upscaleCount:1},{downscaleCount:1},{nativeCount:0},
      {aspectDecimal:9},{megapixels:99},{recommendedScalePct:1},
      {recommendedIndex:5},{recommendedRetainedPercent:1},
      {sourceKnown:false},{inconsistentFacts:true}]){
    const a=presetComparisonAnalysis(rows,{...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  for(const lie of [{scalePct:1},{scaling:'upscale'},
      {match:'Different aspect'},{exact:false},{sameAspect:false},
      {derivedRetainedPercent:1}]){
    const a=presetComparisonAnalysis([{...rows[0],...lie}],base);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));}
  const tiny=presetComparisonAnalysis(
    [{preset:'x',width:1,height:1,scale:1}],{width:1,height:1});
  assert.equal(tiny.inconsistentFacts,true);
  assert.match(tiny.verdict,/^Warning/);assert.ok(noPassed(tiny));
  const ex=presetComparisonExports(
    [{preset:`Passed: ${SECRET}${BIDI}`,width:1920,height:1080,
      scale:1,fillRetainedPercent:100}],{...base,...forged});
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.equal(ex.analysis.rows[0].preset,'preset 1');
  cleanExports(ex);
  const many=presetComparisonExports(Array.from({length:500},
    (_,i)=>({preset:'p'+i,width:1920,height:1080,scale:1})),base);
  assert.equal(many.csv.trim().split('\n').length,201);
  assert.equal(JSON.parse(many.json).rows.length,200);
  assert.equal(many.analysis.presetCount,500);
  assert.equal(many.analysis.rowsTruncated,300);
  assert.match(many.csv,/rows_shown,rows_truncated/);
});

test('A04 pass64: caller/thresholdDb lies + zero total + forged',()=>{
  const rows=[{threshold:0.999,thresholdDb:-0.01,count:0,
    percent:0,longestRun:0}];
  const meta={channels:2,sampleRate:48000,durationSec:60};
  assert.match(clippingAnalysis(rows,meta).verdict,/^Passed/);
  assert.ok(hasPassed(clippingAnalysis(rows,meta)));
  assert.match(clippingAnalysis(rows,{...meta,loosestCount:0,
    longestRun:0,strictestPercent:0,gapCount:0,
    duplicateThresholds:0,percentDerived:true}).verdict,/^Passed/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{loosestCount:99},
      {longestRun:99},{strictestPercent:99},{cleanSamples:1},
      {strictestPerMinute:99},{gapCount:9},
      {duplicateThresholds:3},{percentDerived:false},
      {inconsistentFacts:true}]){
    const a=clippingAnalysis(rows,{...meta,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const dbLie=clippingAnalysis([{...rows[0],thresholdDb:-99}],meta);
  assert.equal(dbLie.inconsistentFacts,true);
  assert.equal(dbLie.rows[0].thresholdDb,-0.01);
  assert.match(dbLie.verdict,/^Warning/);assert.ok(noPassed(dbLie));
  const zero=clippingAnalysis(rows,
    {channels:1,sampleRate:1000,durationSec:0.0001});
  assert.equal(zero.inconsistentFacts,true);
  assert.equal(zero.strictestPercent,null);
  assert.match(zero.verdict,/^Warning/);assert.ok(noPassed(zero));
  const ex=clippingExports(rows,{...meta,...forged,
    method:`Passed: ${SECRET}${BIDI}`});
  assert.equal(JSON.parse(ex.json).method,null);
  cleanExports(ex);
  const many=clippingExports(Array.from({length:500},(_,i)=>
    ({threshold:1-i/1000,count:0,longestRun:0})),meta);
  assert.equal(many.csv.trim().split('\n').length,201);
  assert.equal(JSON.parse(many.json).thresholds.length,200);
  assert.equal(many.analysis.thresholdCount,500);
  assert.equal(many.analysis.rowsTruncated,300);
  assert.match(many.csv,/loosest_count,gap_count/);
});

test('I04 pass64: caller copies + forged name/stamp downgrade',()=>{
  const base={imgW:1920,imgH:1080,x:0,y:0,width:960,height:1080};
  const ok=cropAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.maxCropDimension,1080);
  assert.match(cropAnalysis({...base,sourceMegapixels:2.07,
    minCropDimension:960,maxCropDimension:1080,
    diagonalPx:ok.diagonalPx,requestedX:0,requestedWidth:960,
    tinyCrop:false,tooLarge:false}).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{sourceMegapixels:99},
      {cropRgbaMiB:99},{sourceRgbaMiB:99},{minCropDimension:1},
      {maxCropDimension:1},{diagonalPx:1},{sourceDiagonalPx:1},
      {requestedX:99},{requestedWidth:1},{invalidRequest:true},
      {fractionalFacts:true},{extremeAspect:true},
      {sourceExtremeStrip:true},{tinyCrop:true},{tooLarge:true},
      {inconsistentFacts:true}]){
    const a=cropAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=cropExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/max_crop_dimension,1080/);
  assert.match(ex.csv,/diagonal_px,/);
});

test('C08 pass64: caller/readability/topWords/pace + forged',()=>{
  const rep={cueCount:100,words:800,emptyCues:0,characters:4800,
    sentences:80,spanSec:240,coveredSec:200,
    longestCue:{index:1,words:10},
    readability:{readingEase:80,gradeLevel:5,band:'Easy',
      words:800,sentences:80,wordsPerSentence:10},
    topWords:[{word:'zebra',count:30}]};
  const ok=transcriptAnalysis(rep);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.nonEmptyCues,100);
  assert.ok(!JSON.stringify(ok).includes('zebra'));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{longestCueSharePct:99},
      {uncoveredSec:1},{spanMinutes:99},{nonEmptyCues:1},
      {cuesPerMinute:99},{charsPerCue:1},
      {inconsistentFacts:true},{callerMismatch:true},
      {nonNumberFacts:true},{absurdFacts:true},
      {topWords:[{word:SECRET,count:900}]},
      {topWords:[{word:SECRET,count:'x'}]},
      {readability:{...rep.readability,band:SECRET}},
      {readability:{...rep.readability,words:1}},
      {readability:{...rep.readability,wordsPerSentence:99}}]){
    const a=transcriptAnalysis({...rep,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const pace=transcriptAnalysis({...rep,spanSec:1,coveredSec:1});
  assert.equal(pace.absurdFacts,true);
  assert.match(pace.verdict,/^Warning/);assert.ok(noPassed(pace));
  const ex=transcriptExports(
    {...rep,topWords:[{word:SECRET,count:30}]},forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  cleanExports(ex);
  assert.match(ex.csv,/non_empty_cues,100/);
  assert.match(ex.csv,/cues_per_minute,/);
});

test('D08 pass64: caller copies + dupe lie + forged + bounded',()=>{
  const base={total:10,pages:[1,2,3],scale:2,format:'image/png',
    qualityPct:92};
  const ok=pageImageAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  // Handler-legitimate: deduped list + original duplicates, and
  // quality always sent even for PNG, stay Ready.
  assert.match(pageImageAnalysis({total:10,pages:[1,2,3],
    duplicatePages:[3],dedupe:true,scale:2,format:'image/png',
    qualityPct:92}).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{duplicateExtraCount:9},
      {capUtilisationPct:99},{pageSpan:99},{fractionalPages:3},
      {invalidCallerDuplicates:2},{invalidQuality:true},
      {nonNumberFacts:true},{capFlagMismatch:true},
      {inconsistentFacts:true},{callerMismatch:true}]){
    const a=pageImageAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const dupeLie=pageImageAnalysis({...base,duplicatePages:[5]});
  assert.equal(dupeLie.callerDupeLie,true);
  assert.equal(dupeLie.inconsistentFacts,true);
  assert.match(dupeLie.verdict,/^Warning/);assert.ok(noPassed(dupeLie));
  const ex=pageImageExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  cleanExports(ex);
  assert.match(ex.csv,/duplicate_extra_count,cap_utilisation_pct/);
  const many=pageImageExports({total:1000,
    pages:Array.from({length:500},(_,i)=>i+1),scale:2,
    overCap:true});
  assert.equal(many.csv.trim().split('\n').length,201);
  assert.equal(JSON.parse(many.json).pages.length,200);
  assert.equal(many.analysis.pageCount,500);
  assert.equal(many.analysis.pagesTruncated,300);
});

test('E06 pass64: caller/row lies + traversal/reserved/forged',()=>{
  const H='a'.repeat(64),H2='b'.repeat(64);
  const rows=[{name:'a.txt',size:100,type:'text/plain',sha256:H},
    {name:'b.txt',size:100,type:'text/plain',sha256:H2}];
  const ok=inventoryAnalysis(rows);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.match(inventoryAnalysis(rows,{totalMiB:ok.totalMiB,
    averageBytes:100,medianBytes:100,largestSharePct:50,
    extensionCount:1,validHashCount:2,hashCoveragePct:100,
    duplicateFileCount:0,redundantBytes:0,
    pathTraversalCount:0}).verdict,/^Passed/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{totalMiB:99},
      {totalGiB:99},{averageBytes:1},{medianBytes:1},
      {largestSharePct:99},{extensionCount:99},
      {validHashCount:0},{hashCoveragePct:1},
      {duplicateFileCount:9},{redundantBytes:9},
      {pathTraversalCount:9},{reservedNameCount:9},
      {inconsistentFacts:true},{callerMismatch:true}]){
    const a=inventoryAnalysis(rows,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  for(const lie of [{sharePct:99},{empty:true},
      {validSha256:false},{duplicateName:true},
      {duplicateContent:true}]){
    const a=inventoryAnalysis([{...rows[0],...lie},rows[1]]);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));}
  const trav=inventoryExports(
    [{name:'../etc/passwd.txt',size:100,type:'text/plain'},
     {name:'a/b.txt',size:100,type:'text/plain'}]);
  assert.equal(trav.analysis.pathTraversalCount,2);
  assert.equal(trav.analysis.files[0].name,'passwd.txt');
  assert.match(trav.analysis.verdict,/^Warning/);
  for(const out of [trav.json,trav.csv,trav.markdown,trav.txt])
    assert.ok(!out.includes('../'));
  const reserved=inventoryAnalysis(
    [{name:'CON.txt',size:100,type:'text/plain'}]);
  assert.equal(reserved.reservedNameCount,1);
  assert.match(reserved.verdict,/^Warning/);
  assert.ok(noPassed(reserved));
  const ex=inventoryExports(
    [{name:`Passed: ${SECRET}.txt`,size:100,
      type:`Verdict: ${SECRET}`},rows[1]],
    {generatedAt:`Verdict: ${SECRET}${BIDI}`});
  assert.equal(ex.analysis.files[0].name,'');
  assert.equal(ex.analysis.files[0].type,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/path_traversal_count,/);
  const many=inventoryExports(Array.from({length:2000},
    (_,i)=>({name:'f'+i+'.txt',size:10,type:'text/plain'})));
  assert.ok(many.txt.split('\n').length<220);
  assert.ok(many.markdown.split('\n').length<280);
  assert.match(many.txt,/1800 more file\(s\) in CSV\/JSON \(2000 in total\)/);
  assert.equal(JSON.parse(many.json).files.length,2000);
  assert.equal(many.csv.trim().split('\n').length,2001);
});
