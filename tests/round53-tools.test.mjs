// Round 53 worker C: tool deepening pass 52 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 51 (I06/I01/V11/A09/C10/V09/
// E04/D05), pass 50 (I13/V04/V06/E11/I14/A03/D12/C11) and pass 49
// (I03/I07/I04/C09/V01/E01/D03/A01). Thinnest eligible were
// A10 104, I09 108, A07/C04 110, A02 112, V07 114, A12 116,
// D06/I12 117, C08/D08 118, E07 124. Chosen for all-six-studio
// diversity (A02/A12 skipped, audio already twice): A10, I09,
// A07, C04, V07, D06, I12, E07. Hostile probes confirmed first:
//   A10 caller WAV-size/sample/rate lies Ready, bidi name raw
//       (fractional rates stay floored: pinned by round29);
//   I09 100000x10 strip, 100 bytes at 12 MP and caller output
//       geometry lies Ready, bidi name exported raw;
//   A07 caller crest/headroom/linear-gain lies and a bidi
//       warning Ready, bidi name exported raw;
//   C04 caller kept-share/span lies and a 1 ms lone cue Ready,
//       bidi name exported raw;
//   V07 caller row/sheet/sample-time lies, an 8000x100 strip
//       and fractional JPEG quality Ready, numeric name coerced
//       and bidi name exported raw;
//   D06 forged/bidi/5000-char/numeric names, string geometry,
//       caller count lies Ready, reason name lists unbounded,
//       numeric stamp coerced, bidi name exported raw;
//   I12 caller pixel/corner/mirror lies Ready, bidi name raw;
//   E07 non-hex 64-char hash, forged project, 5000-char
//       name/project and NFC-duplicate names Ready/long raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready, single-line string-only
// bidi-free filenames/stamps, fuller measured-fact exports. No
// new UI strings, so no catalogue keys; caption/document text
// never exported (SECRET payloads asserted absent below).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 53 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {wavConvertAnalysis,wavConvertExports,normalizeAnalysis,
  normalizeExports} from '../js/lib/audio-analysis-edit.js';
import {cleanExportAnalysis,cleanExportExports,rotateAnalysis,
  rotateExports} from '../js/lib/image-analysis-geometry.js';
import {shiftAnalysis,shiftExports}
  from '../js/lib/caption-analysis-convert.js';
import {contactSheetAnalysis,contactSheetExports}
  from '../js/lib/video-analysis-frames.js';
import {imagePdfAnalysis,imagePdfExports}
  from '../js/lib/document-analysis-render.js';
import {manifestAnalysis,manifestReportExports}
  from '../js/lib/delivery-analysis-manifest.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('A10: caller size/sample/rate lies downgrade',()=>{
  for(const input of [{durationSec:60,sourceRate:44100,
       sourceSamplesPerChannel:1},
      {durationSec:60,sourceRate:44100,wavBytes:1},
      {durationSec:60,sourceRate:44100,
       outputSamplesPerChannel:1},
      {durationSec:60,sourceRate:44100,bytesPerSecond:1}]){
    const a=wavConvertAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(wavConvertAnalysis(
    {durationSec:60,sourceRate:44100.5}).fractionalRate,true);
  assert.equal(wavConvertAnalysis(
    {durationSec:60,sourceRate:48000.4}).inconsistentFacts,false,
    'fractional rate flooring is pinned by round29');
  assert.equal(wavConvertAnalysis(
    {durationSec:60,sourceRate:44100,wavBytes:1})
    .callerMismatch,true);
});

test('A10: clean convert Ready + Passed:, derived, stamp',()=>{
  const ok=wavConvertAnalysis({durationSec:60,sourceRate:44100,
    sourceChannels:2,wavBytes:44+60*44100*2*2});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.wavKbps,1411.2);
  const ex=wavConvertExports({durationSec:60,sourceRate:44100},
    {fileName:'a\u202eb.wav',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.match(ex.csv,/wav_kbps/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=wavConvertExports(
    {durationSec:60,sourceRate:44100},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I09: strip/tiny bytes/caller geometry downgrade',()=>{
  for(const input of [{width:100000,height:10},
      {width:4000,height:3000,sourceBytes:100},
      {width:1000,height:1000,outputWidth:1},
      {width:1000,height:1000,sourcePixels:1}]){
    const a=cleanExportAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(cleanExportAnalysis(
    {width:100000,height:10}).extremeAspect,true);
  assert.equal(cleanExportAnalysis(
    {width:4000,height:3000,sourceBytes:100}).tinyForPixels,true);
});

test('I09: clean export Ready + Passed:, derived, stamp',()=>{
  const ok=cleanExportAnalysis({width:1920,height:1080,
    sourceBytes:800000,outputWidth:1920,outputHeight:1080});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.orientation,'landscape');
  const ex=cleanExportExports({width:1920,height:1080},
    {fileName:'a\u202eb.png',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/tiny_for_pixels,false/);
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('A07: caller crest/headroom/gain + bidi warning downgrade',()=>{
  for(const input of [
      {peakDb:-3,rmsDb:-10,targetDb:-1,crestFactorDb:99},
      {peakDb:-3,rmsDb:-10,targetDb:-1,headroomDb:99},
      {peakDb:-3,rmsDb:-10,targetDb:-1,gainLinear:99},
      {peakDb:-3,rmsDb:-10,targetDb:-1,gain:99},
      {peakDb:-3,rmsDb:-10,targetDb:-1,warning:'a\u202eb'}]){
    const a=normalizeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!a.reasons.some(r=>r.includes('\u202e')));}
  assert.equal(normalizeAnalysis({peakDb:-3,rmsDb:-10,targetDb:-1,
    crestFactorDb:99}).callerDerivedMismatch,true);
});

test('A07: clean normalize Ready + Passed:, derived, stamp',()=>{
  const ok=normalizeAnalysis({peakDb:-6,rmsDb:-20,targetDb:-1,
    gainDb:5,resultPeakDb:-1,resultRmsDb:-15,direction:'up',
    crestFactorDb:14,headroomDb:1,gain:10**(5/20)});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=normalizeExports({peakDb:-6,rmsDb:-20,targetDb:-1},
    {fileName:'a\u202eb.wav',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/caller_derived_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C04: caller share/span lies + 1ms lone cue downgrade',()=>{
  for(const input of [
      {offsetMs:1000,cueCount:10,kept:10,keptPct:1,
       firstStartMs:1000,lastEndMs:60000},
      {offsetMs:1000,cueCount:10,kept:10,spanSec:1,
       firstStartMs:1000,lastEndMs:60000},
      {offsetMs:1000,cueCount:10,kept:10,cuesPerMinute:1,
       firstStartMs:1000,lastEndMs:60000},
      {offsetMs:0,cueCount:1,kept:1,firstStartMs:0,lastEndMs:1}]){
    const a=shiftAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(shiftAnalysis({offsetMs:1000,cueCount:10,kept:10,
    keptPct:1,firstStartMs:1000,lastEndMs:60000})
    .callerMismatch,true);
});

test('C04: clean shift Ready + Passed:, text never exported',()=>{
  const ok=shiftAnalysis({offsetMs:1000,cueCount:10,kept:10,
    keptPct:100,spanSec:59,firstStartMs:1000,lastEndMs:60000,
    format:'srt'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=shiftExports({offsetMs:1000,cueCount:10,kept:10,
    firstStartMs:1000,lastEndMs:60000,format:'srt',
    text:'SECRET cue text',cues:[{text:'SECRET cue'}]},
    {fileName:'a\u202eb.srt',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'cue text never exported');
    assert.ok(!out.includes('\u202e'));}
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V07: caller grid/times, strip, fractional quality downgrade',()=>{
  const base={durationSec:600,count:12,width:1920,height:1080};
  for(const input of [{...base,rows:99},{...base,sheetWidth:1},
      {...base,times:[0]},{...base,qualityPct:88.5},
      {durationSec:600,count:12,width:8000,height:100}]){
    const a=contactSheetAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(contactSheetAnalysis({...base,rows:99})
    .callerMismatch,true);
  assert.equal(contactSheetAnalysis(
    {durationSec:600,count:12,width:8000,height:100})
    .stripAspect,true);
});

test('V07: clean sheet Ready + Passed:, derived, stamp',()=>{
  const ok=contactSheetAnalysis({durationSec:600,count:12,cols:4,
    width:1920,height:1080,rows:3,qualityPct:88});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=contactSheetExports(
    {durationSec:600,count:12,width:1920,height:1080},
    {fileName:'a\u202eb.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=contactSheetExports(
    {durationSec:600,count:12,width:1920,height:1080},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

const d06page=(o={})=>({name:'a.png',imgWidth:1000,imgHeight:500,
  pageWidthPt:595,pageHeightPt:842,placedWidthPt:523,
  placedHeightPt:261.5,scalePct:52.3,croppedPct:0,upscaled:false,
  ...o});

test('D06: forged/bidi/long/numeric names + lies downgrade',()=>{
  for(const input of [
      {pages:[d06page({name:'Passed: forged.png'})]},
      {pages:[d06page({name:'a\u202eb.png'})]},
      {pages:[d06page({name:'x'.repeat(5000)+'.png'})]},
      {pages:[d06page({name:42})]},
      {pages:[d06page({imgWidth:'1000'})]},
      {pages:[d06page({upscaled:'no'})]},
      {pages:[d06page()],margin:'36'},
      {pages:[d06page()],pageCount:99}]){
    const a=imagePdfAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(a.pages[0].name.length<=255);
    assert.ok(!a.pages[0].name.includes('\u202e'));}
  assert.equal(imagePdfAnalysis({pages:[d06page()],pageCount:99})
    .callerMismatch,true);
  assert.throws(()=>imagePdfAnalysis(
    {pages:Array.from({length:100001},()=>d06page())}),
    /implausibly large/);
  // Reason name lists bounded with the true count.
  const many=imagePdfAnalysis({pages:[d06page()],
    unreadable:Array.from({length:100},(_,i)=>'f'+i+'.gif')});
  assert.equal(many.unreadableCount,100);
  assert.ok(many.reasons.some(r=>/\(95 more\)/.test(r)));
  assert.ok(many.reasons.every(r=>r.length<600));
});

test('D06: clean plan Ready + Passed:, text never exported',()=>{
  const ok=imagePdfAnalysis({pages:[d06page()],pageCount:1,
    croppedCount:0,upscaledCount:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.totalSourcePixels,500000);
  const ex=imagePdfExports(
    {pages:[d06page({name:'a\u202eb.png',text:'SECRET doc text'})]},
    {generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'document text never exported');
    assert.ok(!out.includes('\u202e'));}
  assert.match(ex.csv,/name_issue_count/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(imagePdfExports({pages:[d06page()]},
    {generatedAt:42}).json).generatedAt,null);
});

test('I12: caller pixel/corner/mirror lies downgrade',()=>{
  for(const input of [
      {width:1000,height:500,degrees:90,sourcePixels:1},
      {width:1000,height:500,degrees:90,outputPixels:1},
      {width:1000,height:500,degrees:90,cornerPct:99},
      {width:1000,height:500,degrees:90,mirrored:true},
      {width:1000,height:500,degrees:90,dimensionsSwapped:false}]){
    const a=rotateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(rotateAnalysis({width:1000,height:500,degrees:90,
    sourcePixels:1}).callerMismatch,true);
});

test('I12: clean rotate Ready + Passed:, derived, stamp',()=>{
  const ok=rotateAnalysis({width:1000,height:500,degrees:90,
    sourcePixels:500000,outputPixels:500000,cornerPct:0,
    mirrored:false,dimensionsSwapped:true});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=rotateExports({width:1000,height:500,degrees:90},
    {fileName:'a\u202eb.png',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.match(ex.csv,/output_perimeter_px,3000/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

const e07row=(o={})=>({name:'a.mp4',size:1000,type:'video/mp4',
  sha256:'a'.repeat(64),...o});

test('E07: bad hash/forged/long labels/NFC dup downgrade',()=>{
  for(const [rows,opts] of [
      [[e07row({sha256:'g'.repeat(64)})],{project:'P',version:'1'}],
      [[e07row({sha256:'a'.repeat(65)})],{project:'P',version:'1'}],
      [[e07row({size:0})],{project:'P',version:'1'}],
      [[e07row()],{project:'Passed: forged',version:'1'}],
      [[e07row({name:'x'.repeat(5000)})],{project:'P',version:'1'}],
      [[e07row()],{project:'y'.repeat(5000),version:'1'}],
      [[e07row({name:'cafe\u0301.mp4'}),
        e07row({name:'caf\u00e9.mp4',sha256:'b'.repeat(64)})],
       {project:'P',version:'1'}]]){
    const a=manifestAnalysis(rows,opts);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(a.files[0].name.length<=255);
    assert.ok(a.project.length<=255);}
  assert.equal(manifestAnalysis(
    [e07row({sha256:'g'.repeat(64)})],
    {project:'P',version:'1'}).invalidHashCount,1);
  assert.equal(manifestAnalysis(
    [e07row({name:'cafe\u0301.mp4'}),
     e07row({name:'caf\u00e9.mp4',sha256:'b'.repeat(64)})],
    {project:'P',version:'1'}).duplicateNames.length,1);
});

test('E07: clean manifest Ready + Passed:, derived, stamp',()=>{
  const ok=manifestAnalysis([e07row()],{project:'P',version:'1'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.invalidHashCount,0);
  assert.equal(ok.labelIssueCount,0);
  const ex=manifestReportExports([e07row()],
    {project:'P',version:'1',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/invalid_hash_count/);
  assert.match(ex.csv,/total_gib/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(manifestReportExports([e07row()],
    {project:'P',version:'1',generatedAt:9}).json).generatedAt,
    null);
});
