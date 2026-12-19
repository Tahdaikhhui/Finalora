// Round 56 worker C: tool deepening pass 55 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 54 (A12/D01/I10/I11/V01/V05/
// C07/E12), pass 53 (I07/I04/I03/A02/V06/C08/D08/E01) and pass 52
// (A10/I09/A07/C04/V07/D06/I12/E07). Thinnest eligible were
// V02 122, A04/C03 123, D10 124, C06/V03/I02 125, C09/V08/V12
// 126, A01/A08 127, E06 139 (thinnest delivery). Chosen for
// all-six-studio diversity: V02, A04, C03, D10, C06, V03, I02,
// E06. Hostile probes confirmed first:
//   V02 bidi/forged preset, string dims, 65535x1 strip and 5,000
//       rows Passed, numeric/bidi name+stamp coerced/raw;
//   A04 caller percent 99 at zero count Passed, duplicate
//       threshold run disagreement and caller total lies ignored,
//       bidi name/method exported raw;
//   C03 caller loss/affected lies Ready, SRT settings-dropped
//       and >50 loss notes silently truncated;
//   D10 caller done/total lies, NFC-duplicate files and forged
//       labels Ready, Markdown lists unbounded;
//   C06 caller long/clean/worst lies Passed, rewrap lines too
//       few to hold measured characters not flagged;
//   V03 bidi/forged crop name and 100000x56250 frame Passed,
//       caller best/mean lies ignored, bidi file name raw;
//   I02 string dims, sampled 1e12 for 100x100 and 1-byte
//       megapixel image Ready, numeric stamp coerced;
//   E06 garbage hash and bidi/string-size rows Passed, caller
//       total lies ignored, 2,000 empties made a 20k-char reason.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free filenames/stamps, fuller measured-fact
// exports. No new UI strings, so no catalogue keys; caption/
// document text never exported (SECRET payloads asserted absent).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 56 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {presetComparisonAnalysis,presetComparisonExports,
  aspectRatioAnalysis,aspectRatioExports}
  from '../js/lib/video-analysis-geometry.js';
import {clippingAnalysis,clippingExports}
  from '../js/lib/audio-analysis-levels.js';
import {conversionReportAnalysis,conversionReportExports,
  lineLengthReport,lineLengthExports}
  from '../js/lib/caption-analysis-convert.js';
import {imageConversionPlan,imageConversionExports}
  from '../js/lib/image-analysis-encode.js';
import {docChecklistAnalysis,docChecklistExports}
  from '../js/lib/document-analysis-records.js';
import {inventoryAnalysis,inventoryExports}
  from '../js/lib/delivery-analysis-report.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const HASH='a'.repeat(64);

test('V02: bidi/forged/string/strip/caller lies downgrade',()=>{
  const row={preset:'1080p',width:1920,height:1080,scale:1};
  const src={width:1920,height:1080};
  for(const [rows,opts] of [
      [[{...row,preset:`1080p${BIDI}`}],src],
      [[{...row,preset:'Passed: fake'}],src],
      [[{...row,width:'1920'}],src],
      [[row],{width:'1920',height:1080}],
      [[{preset:'strip',width:65535,height:1,scale:1}],
        {width:65535,height:1}],
      [Array.from({length:201},(_,i)=>
        ({...row,preset:'p'+i})),src],
      [[row],{...src,exactMatches:9}],
      [[row],{...src,recommendedPreset:'720p'}],
      [[row],{...src,presetCount:9}]]){
    const a=presetComparisonAnalysis(rows,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(presetComparisonAnalysis([row],
    {...src,exactMatches:9}).callerMismatch,true);
});

test('V02: clean exact Passed + Passed:, derived, stamp',()=>{
  const row={preset:'1080p',width:1920,height:1080,scale:1};
  const ok=presetComparisonAnalysis([row],
    {width:1920,height:1080,presetCount:1,exactMatches:1,
     recommendedPreset:'1080p'});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=presetComparisonExports([row],
    {width:1920,height:1080,fileName:`a${BIDI}b.mp4`,
     generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=presetComparisonExports([row],
    {width:1920,height:1080,fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('A04: percent/duplicate/caller lies downgrade',()=>{
  const meta={channels:2,sampleRate:48000,durationSec:60};
  const row={threshold:1,count:0,longestRun:0};
  for(const [rows,opts] of [
      [[{...row,percent:99}],meta],
      [[{...row,percent:-1}],meta],
      [[{...row,count:10,longestRun:1,percent:50}],meta],
      [[row,{...row,longestRun:0},{threshold:0.99,count:5,
        longestRun:2},{threshold:0.99,count:5,longestRun:3}],meta],
      [[row],{...meta,totalSamples:9}],
      [[row],{...meta,strictestCount:9}],
      [[row],{...meta,thresholdCount:9}]]){
    const a=clippingAnalysis(rows,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  assert.equal(clippingAnalysis([row],
    {...meta,totalSamples:9}).callerMismatch,true);
});

test('A04: clean Passed + Passed:, derived, stamp, bounded md',()=>{
  const meta={channels:2,sampleRate:48000,durationSec:60};
  const ok=clippingAnalysis(
    [{threshold:1,count:0,longestRun:0,percent:0}],
    {...meta,totalSamples:5760000,strictestCount:0,
     thresholdCount:1});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=clippingExports([{threshold:1,count:0,longestRun:0}],
    {...meta,fileName:`a${BIDI}b.wav`,method:'Passed: fake',
     generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.ok(!ex.txt.includes('Method: Passed:'));
  assert.match(ex.csv,/caller_mismatch/);
  const numeric=clippingExports(
    [{threshold:1,count:0,longestRun:0}],
    {...meta,fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C03: caller/SRT-drop/truncation lies downgrade, no text',()=>{
  const base={from:'srt',to:'vtt',cueCount:10};
  for(const input of [{...base,lossCount:9},
      {...base,affectedPct:99},{...base,droppedCategoryTotal:9},
      {...base,settingsDropped:2},{...base,idsDropped:2},
      {from:'vtt',to:'srt',cueCount:10,
       losses:Array.from({length:60},(_,i)=>'loss '+i)}]){
    const a=conversionReportAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(conversionReportAnalysis(
    {...base,lossCount:9}).callerMismatch,true);
  const ex=conversionReportExports(
    {...base,text:'SECRET cue text'},
    {fileName:`a${BIDI}b.srt`,generatedAt:9});
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('C03: clean conversion Ready + Passed:, derived copies',()=>{
  const ok=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:10,lossCount:0,affectedPct:0,droppedCategoryTotal:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
});

test('D10: caller/NFC/forged lies downgrade, no doc text',()=>{
  const base={files:[{name:'a.pdf',size:1000,
      type:'application/pdf'}],
    items:[{label:'Checked',done:true}]};
  for(const input of [{...base,done:9},{...base,total:9},
      {...base,completePct:1},{...base,fileCount:9},
      {...base,totalBytes:9},
      {files:[{name:'café.pdf',size:10},
        {name:'café.pdf',size:10}],
       items:base.items},
      {files:base.files,
       items:[{label:'Passed: fake',done:true}]},
      {files:[{name:'x'.repeat(300)+'.pdf',size:10}],
       items:base.items}]){
    const a=docChecklistAnalysis(input);
    // NFC duplicates are flawed (Warning) without inconsistentFacts.
    assert.ok(a.inconsistentFacts||a.duplicateFiles.length);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(docChecklistAnalysis(
    {...base,done:9}).callerMismatch,true);
  const ex=docChecklistExports(
    {...base,text:'SECRET document text'},{generatedAt:9});
  assert.ok(!ex.json.includes('SECRET'));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('D10: clean checklist Ready + Passed:, bounded md',()=>{
  const ok=docChecklistAnalysis({
    files:[{name:'a.pdf',size:1000,type:'application/pdf'}],
    items:[{label:'Checked',done:true}],
    done:1,total:1,completePct:100,fileCount:1,totalBytes:1000});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const many=docChecklistExports({
    files:Array.from({length:300},(_,i)=>
      ({name:'f'+i+'.pdf',size:10})),
    items:[{label:'Checked',done:true}]});
  assert.match(many.markdown,/100 more file/);
});

test('C06: caller/impossible-rewrap lies downgrade, no cue text',()=>{
  const base={cueCount:10,maxLine:42,long:[]};
  for(const input of [{...base,longLineCues:9},
      {...base,cleanPct:1},{...base,worstLineChars:99},
      {cueCount:10,maxLine:42,long:[{index:1,
        longLines:[100,100],before:2,after:3}]},
      {cueCount:10,maxLine:42,long:[{index:1,
        longLines:[100],before:1,after:2,oversizeWords:3}]}]){
    const a=lineLengthReport(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  assert.equal(lineLengthReport(
    {...base,cleanPct:1}).callerMismatch,true);
  const ex=lineLengthExports({...base,text:'SECRET cue text'},
    {fileName:`a${BIDI}b.srt`,generatedAt:9});
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('C06: clean Passed + Passed:, derived copies',()=>{
  const ok=lineLengthReport({cueCount:10,maxLine:42,long:[],
    longLineCues:0,cleanPct:100,worstLineChars:null});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
});

test('V03: bidi/forged/absurd/caller lies downgrade',()=>{
  const base={width:1920,height:1080,
    crops:[{name:'16:9',width:1920,height:1080}]};
  for(const input of [
      {...base,crops:[{name:`16:9${BIDI}`,width:1920,height:1080}]},
      {...base,crops:[{name:'Passed: fake',width:1920,height:1080}]},
      {width:100000,height:56250,
       crops:[{name:'16:9',width:100000,height:56250}]},
      {width:65535,height:100,
       crops:[{name:'16:9',width:178,height:100}]},
      {...base,cropCount:9},{...base,bestCrop:'9:16'},
      {...base,bestRetainedPercent:1},
      {...base,meanRetainedPercent:1}]){
    const a=aspectRatioAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(aspectRatioAnalysis(
    {...base,cropCount:9}).callerMismatch,true);
});

test('V03: clean exact Passed + Passed:, stamp',()=>{
  const base={width:1920,height:1080,
    crops:[{name:'16:9',width:1920,height:1080}]};
  const ok=aspectRatioAnalysis({...base,cropCount:1,
    bestCrop:'16:9',bestRetainedPercent:100,
    meanRetainedPercent:100});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=aspectRatioExports(base,
    {fileName:`a${BIDI}b.mp4`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=aspectRatioExports(base,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I02: string/sampled/size/caller lies downgrade',()=>{
  const base={width:800,height:600,sizeBytes:120000,
    sourceType:'image/png',
    alpha:{transparent:0,translucent:0,opaque:1000,sampled:1000,
      transparentPercent:0,translucentPercent:0,hasAlpha:false}};
  for(const input of [{...base,width:'800'},
      {...base,sizeBytes:'120000'},
      {...base,sourceType:`image/png${BIDI}`},
      {...base,alpha:{hasAlpha:false,sampled:1e12}},
      {...base,alpha:{...base.alpha,opaque:'1000'}},
      {...base,sizeBytes:1},
      {...base,width:100000,height:10},
      {...base,pixels:9},{...base,megapixels:9},
      {...base,bytesPerPixel:9}]){
    const a=imageConversionPlan(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(imageConversionPlan(
    {...base,pixels:9}).callerMismatch,true);
});

test('I02: clean Ready + Passed:, stamp',()=>{
  const base={width:800,height:600,sizeBytes:120000,
    sourceType:'image/png',
    alpha:{transparent:0,translucent:0,opaque:1000,sampled:1000,
      transparentPercent:0,translucentPercent:0,hasAlpha:false},
    pixels:480000,megapixels:0.48,bytesPerPixel:0.25};
  const ok=imageConversionPlan(base);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=imageConversionExports(base,
    {fileName:`a${BIDI}b.png`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=imageConversionExports(base,
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E06: bad hash/bidi/string/caller lies downgrade, bounded',()=>{
  const row={name:'a.pdf',size:1000,sha256:HASH};
  for(const [rows,opts] of [
      [[{...row,sha256:'garbage'}],{}],
      [[{...row,name:`a${BIDI}.pdf`}],{}],
      [[{...row,name:'Passed: fake.pdf'}],{}],
      [[{...row,size:'1000'}],{}],
      [[{...row,name:42}],{}],
      [[row],{totalBytes:9}],[[row],{fileCount:9}],
      [[row],{hashedCount:9}]]){
    const a=inventoryAnalysis(rows,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(inventoryAnalysis([row],
    {totalBytes:9}).callerMismatch,true);
  const many=inventoryAnalysis(Array.from({length:2000},
    (_,i)=>({name:'f'+i+'.txt',size:0,sha256:HASH})));
  assert.ok(many.reasons.every(r=>r.length<500));
  assert.match(many.reasons[0],/1995 more/);
});

test('E06: clean Passed + Passed:, stamp',()=>{
  const row={name:'a.pdf',size:1000,sha256:HASH};
  const ok=inventoryAnalysis([row],
    {fileCount:1,totalBytes:1000,hashedCount:1});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=inventoryExports([row],
    {generatedAt:`x${BIDI}\n- Verdict: forged`});
  assert.ok(!ex.markdown.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  const numeric=inventoryExports([row],{generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
