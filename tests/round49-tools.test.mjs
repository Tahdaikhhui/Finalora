// Round 49 worker C: tool deepening pass 48 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 45 (I06/A07/E11/I09/C01-C02/
// A04/V08/D05), pass 46 (A09/C10/I11/V11/I01/V10/E09/D07) and
// pass 47 (I05/A02/A10/I12/C04/V03/E08/D01). Thinnest eligible
// were image I03/I07/I04 (skipped: another worker restructuring
// the image lazy graph), then A11 100, V05/C03/C05/C06 102,
// E07/C09 105, D04/D10 106. Chosen: A11, V05, C05, C06, C03,
// E07, D04, D10 (audio/video/caption/delivery/document; no
// image-studio files touched).
// Hostile probes confirmed before the fix:
//   A11 boolean integrated (1 LUFS) + string peak Passed,
//       integrated +5/peak -200 Passed, 100 channels sliced
//       silently, numeric name/stamp coerced, control stamp raw;
//   V05 string/boolean frame Ready, fractional width Ready,
//       numeric name coerced, control name exported raw;
//   C05 string limit/row facts Ready, fractional index/chars
//       Ready, 100 cues stacked on one span Ready;
//   C06 string cueCount Passed, long-line index 99 of 2 cues
//       unflagged, numeric name/stamp coerced;
//   C03 control-char loss note unflagged, numeric name/stamp
//       coerced, control name exported raw;
//   E07 string size + numeric name + control version Ready,
//       1e15-byte file Ready, control name Ready;
//   D04 string/boolean pages, 1e9-page whole document Passed,
//       caller omittedCount lie ignored, control label raw;
//   D10 string size + numeric name Ready, zero-byte reason
//       joined 5,000 names (34k chars), numeric stamp coerced.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only filenames/stamps, fuller exports. No new UI
// strings, so no catalogue keys; caption/document text never
// exported (SECRET payloads asserted absent below).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 49 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {loudnessAnalysis,loudnessExports}
  from '../js/lib/audio-analysis-report.js';
import {frameExtractAnalysis,frameExtractExports}
  from '../js/lib/video-analysis-frames.js';
import {readingSpeedAnalysis,readingSpeedExports}
  from '../js/lib/caption-analysis-analyze.js';
import {lineLengthReport,lineLengthExports,
  conversionReportAnalysis,conversionReportExports}
  from '../js/lib/caption-analysis-convert.js';
import {manifestAnalysis,manifestReportExports}
  from '../js/lib/delivery-analysis-manifest.js';
import {extractAnalysis,extractExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {docChecklistAnalysis,docChecklistExports}
  from '../js/lib/document-analysis-records.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('A11: non-number/absurd facts downgrade, no Passed:',()=>{
  for(const input of [
      {integratedLufs:true,peakDb:'-3',rmsDbPerChannel:['-20']},
      {integratedLufs:5,peakDb:-200,rmsDbPerChannel:[-210]},
      {integratedLufs:-16,peakDb:-3,
       rmsDbPerChannel:Array(100).fill(-20)},
      {integratedLufs:-16,peakDb:-3,gatedBlockCount:5,
       blockCount:10,sampleRate:1000},
      {integratedLufs:-16,peakDb:-3,gatedBlockCount:0,
       blockCount:10}]){
    const a=loudnessAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
});

test('A11: clean measurement Passed + Passed:, derived, stamp',()=>{
  const ok=loudnessAnalysis({integratedLufs:-16,momentaryMaxLufs:-9,
    shortTermMaxLufs:-11,peakDb:-3,rmsDbPerChannel:[-20,-21],
    gatedBlockCount:90,blockCount:100,relativeGateLufs:-26,
    sampleRate:48000});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.gatedOutBlocks,10);
  assert.equal(ok.gatedOutPct,10);
  assert.equal(ok.rmsSpreadDb,1);
  assert.equal(ok.nearestTarget,'podcast');
  const ex=loudnessExports({integratedLufs:-16,peakDb:-3},
    {fileName:'a\u0007.wav',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.match(ex.csv,/nearest_target/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=loudnessExports({integratedLufs:-16,peakDb:-3},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('V05: string/boolean/fractional/strip facts downgrade',()=>{
  for(const input of [
      {timestampSec:'5',durationSec:60,width:1920,height:true},
      {timestampSec:5,durationSec:60,width:3840,height:100},
      {timestampSec:5,durationSec:60,width:1920,height:1080,
       format:'image/png\u0007'}]){
    const a=frameExtractAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
});

test('V05: clean frame Ready + Passed:, derived facts, stamp',()=>{
  const ok=frameExtractAnalysis({timestampSec:5,durationSec:60,
    width:1920,height:1080,fps:30});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.totalFramesApprox,1800);
  assert.equal(ok.timestampMs,5000);
  assert.ok(ok.remainingPct>91&&ok.remainingPct<92);
  const noDur=frameExtractAnalysis({timestampSec:5,width:1920,
    height:1080});
  assert.ok(hasPassed(noDur));
  const ex=frameExtractExports({timestampSec:5,durationSec:60,
    width:1920,height:1080},
    {fileName:'a\u0007.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/total_frames_approx,1800/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=frameExtractExports({timestampSec:5,width:1920,
    height:1080},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C05: string/fractional/overlap/empty downgrade, no text',()=>{
  for(const rep of [
      {maxCps:'20',rows:[{index:1,startMs:0,endMs:2000,chars:20}]},
      {maxCps:20,rows:[{index:1.5,startMs:0,endMs:2000,chars:20.9}]},
      {maxCps:20,rows:[{index:1,startMs:0,endMs:2000,chars:0}]}]){
    const a=readingSpeedAnalysis(rep);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const stacked=readingSpeedAnalysis({maxCps:20,rows:
    Array.from({length:100},(_,i)=>({index:i+1,startMs:0,
      endMs:2000,chars:20}))});
  assert.equal(stacked.overlappingCues,99);
  assert.match(stacked.verdict,/^Warning/);
  assert.ok(noPassed(stacked));
  const ex=readingSpeedExports({maxCps:20,rows:[{index:1,
    startMs:0,endMs:2000,chars:20,text:'SECRET cue'}]},
    {fileName:'a.srt',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'cue text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C05: clean cues Ready + Passed:, derived span, stamp',()=>{
  const ok=readingSpeedAnalysis({maxCps:20,minDurationSec:1,rows:[
    {index:1,startMs:0,endMs:2000,chars:20},
    {index:2,startMs:2000,endMs:4000,chars:30}]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.spanSec,4);
  assert.equal(ok.cuesPerMinute,30);
  assert.equal(ok.overlappingCues,0);
  const ex=readingSpeedExports({maxCps:20,rows:[{index:1,
    startMs:0,endMs:2000,chars:20}]},{fileName:'a\u0007.srt'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/overlapping_cues/);
  const numeric=readingSpeedExports({maxCps:20,rows:[{index:1,
    startMs:0,endMs:2000,chars:20}]},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C06: string/index/rewrap/tag facts downgrade, no text',()=>{
  for(const input of [
      {cueCount:'10',maxLine:42,long:[]},
      {cueCount:2,maxLine:42,long:[{index:99,longLines:[100],
        before:1,after:3}]},
      {cueCount:10,maxLine:42,long:[{index:1,longLines:[200],
        before:1,after:2}]},
      {cueCount:10,maxLine:42,long:[{index:1,longLines:[100],
        before:1,after:3,hasTags:'yes'}]},
      {cueCount:10,maxLine:42,long:[{index:1,longLines:[100],
        before:1,after:3,oversizeWords:['short']}]}]){
    const a=lineLengthReport(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  const ex=lineLengthExports({cueCount:1,maxLine:42,long:[
    {index:1,longLines:[100],before:1,after:3,
     oversizeWords:['SECRET'.repeat(10)],text:'SECRET'}]},
    {fileName:'a.srt',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'cue/word text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C06: clean lines Passed + Passed:, derived over-by, stamp',()=>{
  const ok=lineLengthReport({cueCount:10,maxLine:42,long:[]});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  const long=lineLengthReport({cueCount:10,maxLine:42,long:[
    {index:1,longLines:[52,62],before:2,after:3}]});
  assert.equal(long.totalOverByChars,30);
  assert.equal(long.meanOverByChars,15);
  const ex=lineLengthExports({cueCount:10,maxLine:42,long:[
    {index:1,longLines:[52],before:1,after:2}]},
    {fileName:'a\u0007.srt'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.equal(JSON.parse(ex.json).totalOverByChars,10);
  const numeric=lineLengthExports({cueCount:1,maxLine:42},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C03: control loss/format facts downgrade, no text out',()=>{
  for(const input of [
      {from:'srt',to:'vtt',cueCount:10,losses:['ok\u0007line']},
      {from:'srt',to:'vtt',cueCount:10,
       losses:['x'.repeat(500)]},
      {from:'srt\u0007',to:'vtt',cueCount:10}]){
    const a=conversionReportAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  const ex=conversionReportExports({from:'srt',to:'vtt',cueCount:1,
    text:'SECRET cue'},{fileName:'a.srt',
    generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'cue text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C03: clean conversion Ready + Passed:, derived, stamp',()=>{
  const ok=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:10});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.lossCategoriesPresent,0);
  assert.equal(ok.structuralErrorsPer100Cues,0);
  const ex=conversionReportExports({from:'srt',to:'vtt',cueCount:10},
    {fileName:'a\u0007.srt'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/loss_categories_present,0/);
  const numeric=conversionReportExports({from:'srt',to:'vtt',
    cueCount:1},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E07: string/absurd/control facts downgrade, bounded lists',()=>{
  for(const [rows,opts] of [
      [[{name:42,size:'1000',type:7,sha256:'abc'}],
       {project:'P',version:'1'}],
      [[{name:'a',size:1e15,sha256:'a'.repeat(64)}],
       {project:'P',version:'1'}],
      [[{name:'a\u0007b',size:100,sha256:'a'.repeat(64)}],
       {project:'P',version:'1\u0007'}]]){
    const a=manifestAnalysis(rows,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes('\u0007'));}
  const many=manifestAnalysis(Array.from({length:5000},(_,i)=>
    ({name:'f'+i,size:0,sha256:'a'.repeat(64)})),
    {project:'P',version:'1'});
  assert.ok(many.reasons.join(' ').length<2000);
  assert.match(many.reasons.join(' '),/4995 more/);
});

test('E07: clean manifest Ready + Passed:, derived, stamp',()=>{
  const ok=manifestAnalysis([
    {name:'a.txt',size:1000,type:'text/plain',
     sha256:'a'.repeat(64)},
    {name:'b.txt',size:3000,type:'text/plain',
     sha256:'b'.repeat(64)}],{project:'P',version:'1'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.medianBytes,3000);
  assert.equal(ok.hashedPct,100);
  assert.equal(ok.typeCount,1);
  const ex=manifestReportExports([
    {name:'a\u0007.txt',size:1000,sha256:'a'.repeat(64)}],
    {project:'P',version:'1',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/hashed_pct,empty_pct,type_count/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(manifestReportExports([
    {name:'a',size:1,sha256:'a'.repeat(64)}],
    {project:'P',version:'1',generatedAt:9}).json).generatedAt,null);
});

test('D04: string/absurd/omitted-lie facts downgrade, no text',()=>{
  for(const input of [
      {total:'10',pages:['1','2',true]},
      {total:1000000000,pageCount:1000000000,
       uniquePages:1000000000},
      {total:10,pageCount:10,uniquePages:10,omittedCount:5},
      {total:10,pages:[1,2],label:'x\u0007'}]){
    const a=extractAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const lie=extractAnalysis({total:10,pageCount:10,uniquePages:10,
    omittedCount:5});
  assert.equal(lie.callerOmittedDisagrees,true);
  assert.equal(lie.omittedCount,0);
  const ex=extractExports({total:10,pages:[1],text:'SECRET doc'},
    {fileName:'a.pdf',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'document text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D04: clean selection Ready + Passed:, derived, stamp',()=>{
  const ok=extractAnalysis({total:10,pages:[1,2,3,4,5,6]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerOmittedDisagrees,false);
  assert.equal(ok.meanRunLength,6);
  const ex=extractExports({total:10,pages:[1,2,3,4,5,6]},
    {fileName:'a\u0007.pdf'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.match(ex.csv,/caller_omitted_disagrees,false/);
  const numeric=extractExports({total:10,pages:[1]},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('D10: string/control facts downgrade, bounded reasons',()=>{
  for(const input of [
      {files:[{name:42,size:'1000',type:7}],
       items:[{label:'x',done:true}]},
      {files:[{name:'a.pdf',size:1000}],
       items:[{label:'x\u0007',done:true}]}]){
    const a=docChecklistAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes('\u0007'));}
  const many=docChecklistAnalysis({files:
    Array.from({length:5000},(_,i)=>({name:'f'+i,size:0})),
    items:[{label:'a',done:true}]});
  assert.ok(many.reasons.join(' ').length<2000);
  assert.match(many.reasons.join(' '),/4995 more/);
});

test('D10: clean checklist Ready + Passed:, derived, stamp',()=>{
  const ok=docChecklistAnalysis({
    files:[{name:'a.pdf',size:1000,type:'application/pdf'}],
    items:[{label:'Final',done:true}]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.donePct,100);
  assert.equal(ok.sizedPct,100);
  assert.equal(ok.zeroBytePct,0);
  const ex=docChecklistExports({
    files:[{name:'a\u0007.pdf',size:1000,text:'SECRET doc'}],
    items:[{label:'Final',done:true}]},
    {generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'document text never exported');
    assert.ok(!out.includes('\u0007'));}
  assert.match(ex.csv,/done_pct,sized_pct,zero_byte_pct/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(docChecklistExports({
    files:[{name:'a.pdf',size:1}],
    items:[{label:'x',done:true}]},{generatedAt:9})
    .json).generatedAt,null);
});
