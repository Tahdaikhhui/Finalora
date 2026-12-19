// Round 50 worker B: tool deepening pass 49 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 48 (A11/V05/C05/C06/C03/E07/
// D04/D10), pass 47 (I05/A02/A10/I12/C04/V03/E08/D01) and pass 46
// (A09/C10/I11/V11/I01/V10/E09/D07). Thinnest eligible were
// I03/I07 96, I04 98, I13/V01 103, V04/V06 104, C09 105, E01/V09/
// I14 107, D03 109, A01/A03 110. Chosen for all-six-studio
// diversity (I13/V04/V06/V09/I14/A03 skipped): I03, I07, I04,
// C09, V01, E01, D03, A01.
// Hostile probes confirmed before the fix:
//   I03 caller warning "Passed: forged" kept as a Passed: reason
//       under a Warning, 3000x3000 -> 1x1 Ready, string dims and
//       control/numeric name/stamp coerced or exported raw;
//   I04 fractional source/rectangle Ready, array format Ready,
//       numeric name / control stamp exported raw;
//   I07 100-byte 1280x720 Passed, numeric name / control stamp
//       exported raw;
//   C09 string times/counts/format and numeric/control-only cue
//       text Ready, 5,000 invalid indexes exported unbounded;
//   V01 string facts, 1,000 bytes over 60 s and control-char
//       name/type Passed, numeric stamp coerced;
//   E01 empty source name, hidden dotfile and 300-byte source
//       name Ready, duplicate reasons 25k chars at 2,000 keys,
//       control names exported raw, numeric stamp coerced;
//   D03 string page facts, control/over-long labels and
//       single-mode with many parts Ready, numeric name/stamp;
//   A01 string facts and missing size/rate/samples Passed at
//       partial completeness, control name/type Passed.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only filenames/stamps, fuller measured-fact exports.
// No new UI strings, so no catalogue keys; caption/document text
// never exported (SECRET payloads asserted absent below).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 50 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resizeAnalysis,resizeExports,cropAnalysis,cropExports}
  from '../js/lib/image-analysis-geometry.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports}
  from '../js/lib/image-analysis-inspect.js';
import {cueEditorAnalysis,cueEditorExports}
  from '../js/lib/caption-analysis-edit.js';
import {videoMetadataAnalysis,videoMetadataExports}
  from '../js/lib/video-analysis-inspect.js';
import {renamePlanAnalysis,renamePlanExports}
  from '../js/lib/delivery-analysis-package.js';
import {splitAnalysis,splitExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {audioMetadataAnalysis,audioMetadataExports}
  from '../js/lib/audio-analysis-inspect.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('I03: forged warning/extreme/string facts downgrade',()=>{
  for(const input of [
      {srcW:4000,srcH:3000,width:2000,height:1500,
       warnings:['Passed: forged']},
      {srcW:3000,srcH:3000,width:1,height:1},
      {srcW:'4000',srcH:3000,width:2000,height:1500}]){
    const a=resizeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const forged=resizeAnalysis({srcW:4000,srcH:3000,width:2000,
    height:1500,warnings:['Passed: forged']});
  assert.equal(forged.forgedWarning,true);
  assert.equal(forged.warningCount,0);
});

test('I03: clean downscale Ready + Passed:, derived, stamp',()=>{
  const ok=resizeAnalysis({srcW:4000,srcH:3000,width:2000,
    height:1500});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.extremeDownscale,false);
  assert.equal(ok.minOutputDimension,1500);
  const ex=resizeExports({srcW:4000,srcH:3000,width:2000,
    height:1500},{fileName:'a\u0007.png',
    generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/extreme_downscale,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=resizeExports({srcW:100,srcH:100,width:50,
    height:50},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I04: fractional/array-format/strip facts downgrade',()=>{
  for(const input of [
      {imgW:4000.9,imgH:3000,x:10.9,y:10,width:2000,height:1500},
      {imgW:4000,imgH:3000,width:2000,height:1500,
       format:['image/png']},
      {imgW:10000,imgH:40,width:10000,height:10}]){
    const a=cropAnalysis(input);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(cropAnalysis({imgW:4000.9,imgH:3000,width:2000,
    height:1500}).fractionalFacts,true);
  assert.equal(cropAnalysis({imgW:10000,imgH:40,width:10000,
    height:10}).extremeAspect,true);
});

test('I04: clean crop Ready + Passed:, derived, stamp',()=>{
  const ok=cropAnalysis({imgW:4000,imgH:3000,x:100,y:100,
    width:2000,height:1500});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.minCropDimension,1500);
  const ex=cropExports({imgW:4000,imgH:3000,width:2000,
    height:1500},{fileName:'a\u0007.png',
    generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/extreme_aspect,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=cropExports({imgW:4000,imgH:3000,width:2000,
    height:1500},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I07: tiny-for-pixels file downgrades, no Passed:',()=>{
  const a=thumbnailCheckAnalysis({width:1280,height:720,
    sizeBytes:100});
  assert.equal(a.tinyForPixels,true);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  assert.ok(noPassed(a));
});

test('I07: clean thumbnail Passed + Passed:, derived, stamp',()=>{
  const ok=thumbnailCheckAnalysis({width:1280,height:720,
    sizeBytes:100000});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.warningCheckCount,0);
  assert.equal(ok.tinyForPixels,false);
  const ex=thumbnailCheckExports({width:1280,height:720,
    sizeBytes:100000},{fileName:'a\u0007.png',
    generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/tiny_for_pixels/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=thumbnailCheckExports({width:1280,height:720,
    sizeBytes:100000},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C09: string/numeric/control cue facts downgrade, no text',()=>{
  for(const [cues,opts] of [
      [[{start:'0',end:'2000',text:'hello'}],{format:'srt'}],
      [[{start:0,end:2000,text:42}],{format:'srt'}],
      [[{start:0,end:2000,text:'\u0007\u0007'}],{format:'srt'}],
      [[{start:0,end:2000,text:'hello'}],
       {format:['srt'],originalCount:'1',editCap:'500'}]]){
    const a=cueEditorAnalysis(cues,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.doesNotMatch(a.verdict,/^Ready/);
    assert.ok(noPassed(a));}
  const many=cueEditorAnalysis(Array.from({length:5000},()=>
    ({start:-1,end:0,text:''})));
  assert.equal(many.invalidCount,5000);
  assert.equal(many.invalidCues.length,100);
  assert.equal(many.invalidTruncated,true);
  const ex=cueEditorExports([{start:0,end:2000,text:'SECRET cue'}],
    {format:'srt',fileName:'a.srt',
     generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'cue text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C09: clean cues Ready + Passed:, derived, stamp',()=>{
  const ok=cueEditorAnalysis([
    {start:0,end:2000,text:'hello'},
    {start:2000,end:4000,text:'world'}],{format:'srt'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.totalCueDurationSec,4);
  assert.equal(ok.spanCoveragePct,100);
  assert.equal(ok.validPct,100);
  const ex=cueEditorExports([{start:0,end:2000,text:'hello'}],
    {format:'srt',fileName:'a\u0007.srt'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/span_coverage_pct,100/);
  const numeric=cueEditorExports([{start:0,end:2000,text:'hello'}],
    {format:'srt',fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('V01: string/tiny/control/strip facts downgrade',()=>{
  for(const input of [
      {fileName:'a.mp4',type:'video/mp4',sizeBytes:'1000000',
       width:'1920',height:1080,durationSec:'60'},
      {fileName:'a.mp4',type:'video/mp4',sizeBytes:1000,
       width:1920,height:1080,durationSec:60},
      {fileName:'a\u0007.mp4',type:'video/mp4\u0007',
       sizeBytes:1000000,width:1920,height:1080,durationSec:60},
      {fileName:'a.mp4',type:'video/mp4',sizeBytes:1000000,
       width:10000,height:100,durationSec:60}]){
    const a=videoMetadataAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes('\u0007'));}
});

test('V01: clean metadata Passed + Passed:, derived, stamp',()=>{
  const ok=videoMetadataAnalysis({fileName:'a.mp4',type:'video/mp4',
    sizeBytes:12000000,width:1920,height:1080,durationSec:60});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.implausiblyLowBitrate,false);
  assert.equal(ok.extremeAspect,false);
  const ex=videoMetadataExports({fileName:'a\u0007.mp4',
    type:'video/mp4',sizeBytes:12000000,width:1920,height:1080,
    durationSec:60},{generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/implausibly_low_bitrate,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(videoMetadataExports({fileName:'a.mp4',
    type:'video/mp4',sizeBytes:12000000,width:1920,height:1080,
    durationSec:60},{generatedAt:9}).json).generatedAt,null);
});

test('E01: empty-source/hidden/long-source downgrade, bounded',()=>{
  for(const rows of [
      [{from:'',to:'a'}],
      [{from:'x',to:'.hidden'}],
      [{from:'x'.repeat(300),to:'y'}]]){
    const a=renamePlanAnalysis(rows);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(renamePlanAnalysis([{from:'',to:'a'}])
    .emptySourceNames,1);
  const rows=[];
  for(let i=0;i<2000;i++)rows.push(
    {from:'a'+i,to:'dup'+i+'.txt'},
    {from:'b'+i,to:'dup'+i+'.txt'});
  const many=renamePlanAnalysis(rows);
  assert.ok(many.reasons.join(' ').length<2000);
  assert.match(many.reasons.join(' '),/1995 more/);
});

test('E01: clean rename Ready + Passed:, derived, stamp',()=>{
  const ok=renamePlanAnalysis([{from:'a.txt',to:'b.txt'},
    {from:'c.txt',to:'c.txt'}]);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.changedPct,50);
  assert.equal(ok.hiddenNames,0);
  const ex=renamePlanExports([{from:'a\u0007.txt',to:'b.txt'}],
    {generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('\u0007'));
  assert.match(ex.csv,/changed_pct/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(renamePlanExports(
    [{from:'a.txt',to:'b.txt'}],{generatedAt:9})
    .json).generatedAt,null);
});

test('D03: string/label/mode facts downgrade, no doc text',()=>{
  for(const input of [
      {mode:'ranges',total:'10',parts:[{from:'1',to:'5',label:'a'},
        {from:6,to:10,label:'b'}]},
      {total:10,parts:[{from:1,to:5,label:'a\u0007b'},
        {from:6,to:10,label:'b'}]},
      {total:10,parts:[{from:1,to:5,label:'x'.repeat(500)},
        {from:6,to:10,label:'b'}]},
      {mode:'single',total:10,parts:[{from:1,to:5},
        {from:6,to:10}]},
      {mode:'every',total:10,parts:[{from:1,to:3},
        {from:4,to:10}]}]){
    const a=splitAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const ex=splitExports({total:10,parts:[
    {from:1,to:5,label:'a',text:'SECRET doc'},
    {from:6,to:10,label:'b'}]},
    {fileName:'a.pdf',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'document text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D03: clean split Ready + Passed:, derived, stamp',()=>{
  const ok=splitAnalysis({mode:'every',total:10,parts:[
    {from:1,to:5,label:'a'},{from:6,to:10,label:'b'}]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.modeMismatch,false);
  assert.equal(ok.gapRangeCount,0);
  assert.equal(ok.labelIssues,0);
  const ex=splitExports({total:10,parts:[{from:1,to:5,label:'a'},
    {from:6,to:10,label:'b'}]},{fileName:'a\u0007.pdf'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/mode_mismatch,label_issues,gap_ranges/);
  const numeric=splitExports({total:10,parts:[{from:1,to:10}]},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('A01: string/missing/control facts downgrade, no Passed:',()=>{
  for(const input of [
      {fileName:'a.mp3',type:'audio/mpeg',sizeBytes:'960000',
       durationSec:'60',sampleRate:'48000',channels:'2',
       samplesPerChannel:'2880000'},
      {fileName:'a.mp3',type:'audio/mpeg',durationSec:60,
       channels:2},
      {fileName:'a\u0007.mp3',type:'audio/mpeg\u0007',
       sizeBytes:960000,durationSec:60,sampleRate:48000,
       channels:2,samplesPerChannel:2880000},
      {fileName:'a.mp3',type:'audio/',sizeBytes:960000,
       durationSec:60,sampleRate:48000,channels:2,
       samplesPerChannel:2880000}]){
    const a=audioMetadataAnalysis(input);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes('\u0007'));}
  const missing=audioMetadataAnalysis({fileName:'a.mp3',
    type:'audio/mpeg',durationSec:60,channels:2});
  assert.equal(missing.missingCount,3);
});

test('A01: clean metadata Passed + Passed:, derived, stamp',()=>{
  const ok=audioMetadataAnalysis({fileName:'a.mp3',
    type:'audio/mpeg',sizeBytes:960000,durationSec:60,
    sampleRate:48000,channels:2,samplesPerChannel:2880000});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.missingCount,0);
  assert.equal(ok.nonNumberFacts,false);
  const ex=audioMetadataExports({fileName:'a\u0007.mp3',
    type:'audio/mpeg',sizeBytes:960000,durationSec:60,
    sampleRate:48000,channels:2,samplesPerChannel:2880000},
    {generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/missing_count,0/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(audioMetadataExports({fileName:'a.mp3',
    type:'audio/mpeg',sizeBytes:960000,durationSec:60,
    sampleRate:48000,channels:2,samplesPerChannel:2880000},
    {generatedAt:9}).json).generatedAt,null);
});
