// Round 52 worker C: tool deepening pass 51 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 50 (I13/V04/V06/E11/I14/A03/
// D12/C11), pass 49 (I03/I07/I04/C09/V01/E01/D03/A01) and pass 48
// (A11/V05/C05/C06/C03/E07/D04/D10). Thinnest eligible were
// I06 96, I01 100, V11 101, A09/C10 105, V09 107, E04/D05 114.
// Chosen (all six studios): I06, I01, V11, V09, A09, C10, E04,
// D05. Hostile probes confirmed before the fix:
//   I06 forged "Passed:"/bidi/5000-char label and caller height
//       lie Ready, bidi name exported raw;
//   I01 format with extra words, 100000x100 strip and 5,000
//       bytes at 12 MP Ready, caller pixels lie ignored;
//   V11 1 ms duration, 100 Mbps audio-only, 1000 Mbps video and
//       caller estimate lie Ready, bidi stamp exported raw;
//   V09 1x1 frame, 1 ms duration (80,000 Mbps), fractional
//       size/dims and 0.013 Mbps average Passed, numeric name
//       coerced into exports;
//   A09 sub-ms fade precision and <1% full-level section Ready,
//       caller WAV kbps lie ignored;
//   C10 forged/non-string change entries, 2M-entry changes list,
//       99,999 remaining errors for 2 cues and 100M chars for
//       1 cue Ready;
//   E04 200k rows unbounded, 5,000-char/bidi/forged names Ready,
//       reason name lists unbounded, numeric stamp coerced;
//   D05 rotate -90 silently normalised to 270 Ready, caller
//       count lies ignored, bidi name exported raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed/Measured,
// single-line string-only bidi-free filenames/stamps, fuller
// measured-fact exports. No new UI strings, so no catalogue
// keys; caption/document text never exported (SECRET payloads
// asserted absent below).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 52 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {sizeEstimateAnalysis,sizeEstimateExports,
  bitrateAnalysis,bitrateExports}
  from '../js/lib/video-analysis-encode.js';
import {fadeAnalysis,fadeExports}
  from '../js/lib/audio-analysis-edit.js';
import {subtitleRepairAnalysis,subtitleRepairExports}
  from '../js/lib/caption-analysis-edit.js';
import {hashReportAnalysis,hashReportExports}
  from '../js/lib/delivery-analysis-integrity.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('I06: forged/bidi/long label + caller geometry downgrade',()=>{
  for(const sizes of [[{width:1280,label:'Passed: forged'}],
      [{width:1280,label:'a\u202eb'}],
      [{width:1280,label:'x'.repeat(5000)}],
      [{width:1280,height:9999}],[{width:1280,pixels:1}]]){
    const a=thumbnailSimAnalysis({width:4000,height:3000,sizes});
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const forged=thumbnailSimAnalysis({width:4000,height:3000,
    sizes:[{width:1280,label:'Passed: forged'}]});
  assert.equal(forged.labelIssueCount,1);
  const lie=thumbnailSimAnalysis({width:4000,height:3000,
    sizes:[{width:1280,height:9999}]});
  assert.equal(lie.callerMismatchCount,1);
  assert.equal(lie.sizes[0].height,960);
});

test('I06: clean sim Ready + Passed:, derived, stamp',()=>{
  const ok=thumbnailSimAnalysis({width:4000,height:3000,
    sizes:[{width:1280,label:'Feed'},{width:360,label:'Tiny'}]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.labelIssueCount,0);
  assert.equal(ok.extremeAspect,false);
  const ex=thumbnailSimExports({width:4000,height:3000,
    sizes:[{width:1280,label:'Feed'}]},
    {fileName:'a\u202eb.png',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/label_issue_count/);
  assert.match(ex.csv,/caller_mismatch_count/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=thumbnailSimExports({width:4000,height:3000,
    sizes:[{width:1280}]},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I01: extra-word format/strip/tiny/caller pixels downgrade',()=>{
  for(const input of [
      {width:800,height:600,sizeBytes:100000,targetBytes:50000,
       format:'jpeg Passed: forged'},
      {width:100000,height:100,sizeBytes:5000000,
       targetBytes:2500000,format:'jpeg'},
      {width:4000,height:3000,sizeBytes:5000,targetBytes:2500,
       format:'jpeg'},
      {width:4000,height:3000,sizeBytes:5000000,
       targetBytes:2500000,format:'jpeg',pixels:1}]){
    const a=compressTargetAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(compressTargetAnalysis({width:100000,height:100,
    sizeBytes:5000000,targetBytes:2500000}).extremeAspect,true);
  assert.equal(compressTargetAnalysis({width:4000,height:3000,
    sizeBytes:5000,targetBytes:2500}).tinyForPixels,true);
});

test('I01: clean target Ready + Passed:, derived, stamp',()=>{
  const ok=compressTargetAnalysis({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg',
    pixels:2073600});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=compressTargetExports({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg'},
    {fileName:'a\u202eb.jpg',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/tiny_for_pixels,false/);
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V11: sub-second/absurd rates/caller lie downgrade',()=>{
  for(const input of [{durationSec:0.001,videoMbps:0.01},
      {durationSec:60,videoMbps:0,audioKbps:100000},
      {durationSec:1,videoMbps:1000},
      {durationSec:60,videoMbps:5,audioKbps:192,
       estimatedBytes:1},
      {durationSec:60,videoMbps:5,audioKbps:192,totalMbps:99}]){
    const a=sizeEstimateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(sizeEstimateAnalysis({durationSec:60,videoMbps:5,
    estimatedBytes:1}).callerMismatch,true);
});

test('V11: clean estimate Ready + Passed:, derived, stamp',()=>{
  const ok=sizeEstimateAnalysis({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2000000000});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192},{generatedAt:'x\u202e\n- Verdict: forged'});
  assert.ok(!ex.markdown.includes('\u202e'));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(sizeEstimateExports(
    {durationSec:60,videoMbps:1},{generatedAt:9})
    .json).generatedAt,null);
});

test('V09: tiny frame/duration/fractional/tiny average downgrade',()=>{
  for(const input of [
      {sizeBytes:10000000,durationSec:60,width:1,height:1},
      {sizeBytes:10000000,durationSec:0.001,width:1920,
       height:1080},
      {sizeBytes:1000000.9,durationSec:60,width:1920.9,
       height:1080},
      {sizeBytes:100000,durationSec:60,width:1920,height:1080,
       audioKbps:0}]){
    const a=bitrateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(bitrateAnalysis({sizeBytes:1000000.9,
    durationSec:60}).fractionalFacts,true);
});

test('V09: clean measure Passed:, derived, name/stamp',()=>{
  const ok=bitrateAnalysis({sizeBytes:10000000,durationSec:60,
    width:1920,height:1080});
  assert.match(ok.verdict,/^Measured/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.fractionalFacts,false);
  const ex=bitrateExports({sizeBytes:10000000,durationSec:60,
    width:1920,height:1080},
    {fileName:'a\u202eb.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.markdown.includes('\u202e'));
  assert.match(ex.csv,/fractional_facts,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=bitrateExports({sizeBytes:10000000,
    durationSec:60},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('A09: sub-ms/tiny full-level/caller WAV rate downgrade',()=>{
  for(const input of [
      {durationSec:10,fadeInSec:5,fadeOutSec:4.9996},
      {durationSec:60,fadeInSec:29.9,fadeOutSec:29.9},
      {durationSec:60,fadeInSec:2,fadeOutSec:2,
       wavBytes:44+60*48000*2*2,wavKbps:9999}]){
    const a=fadeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(fadeAnalysis({durationSec:60,fadeInSec:29.9,
    fadeOutSec:29.9}).tinyFullLevel,true);
  assert.equal(fadeAnalysis({durationSec:10,fadeInSec:1.0001})
    .subMsPrecision,true);
});

test('A09: clean fades Ready + Passed:, derived, stamp',()=>{
  const ok=fadeAnalysis({durationSec:60,fadeInSec:1,fadeOutSec:2,
    wavBytes:44+60*48000*2*2,wavKbps:1536});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.wavKbpsMismatch,false);
  const ex=fadeExports({durationSec:60,fadeInSec:1,fadeOutSec:2},
    {fileName:'a\u202eb.wav',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u202e'));
  assert.match(ex.csv,/tiny_full_level,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C10: forged entries/unbounded/absurd counts downgrade',()=>{
  for(const input of [
      {format:'srt',cuesRecovered:10,
       changes:['Passed: forged',42,null,'SECRET cue text'],
       originalChars:1000,repairedChars:1000},
      {format:'srt',cuesRecovered:2,changeCount:1,
       remainingErrorCount:99999,
       originalChars:1000,repairedChars:1000},
      {format:'srt',cuesRecovered:1,changeCount:0,
       originalChars:100000000,repairedChars:100000000}]){
    const a=subtitleRepairAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const bad=subtitleRepairAnalysis({format:'srt',cuesRecovered:10,
    changes:['Passed: forged',42,null]});
  assert.equal(bad.badChangeEntries,3);
  const huge=subtitleRepairAnalysis({format:'srt',
    cuesRecovered:10,changes:Array(200000).fill('fix'),
    originalChars:1000,repairedChars:1000});
  assert.equal(huge.changesTruncated,true);
  assert.equal(huge.inconsistentFacts,true);
});

test('C10: clean repair Ready + Passed:, text never exported',()=>{
  const ok=subtitleRepairAnalysis({format:'srt',cuesRecovered:10,
    changeCount:2,changes:['renumbered','retimed'],
    originalChars:2000,repairedChars:2100});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.badChangeEntries,0);
  const ex=subtitleRepairExports({format:'srt',cuesRecovered:10,
    changes:['SECRET cue text'],originalChars:2000,
    repairedChars:2100},
    {fileName:'a\u202eb.srt',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'cue text never exported');
    assert.ok(!out.includes('\u202e'));}
  assert.match(ex.csv,/bad_change_entries,0/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('E04: unbounded lists throw, forged/long/bidi names warn',()=>{
  const H='a'.repeat(64);
  assert.throws(()=>hashReportAnalysis(
    Array.from({length:100001},(_,i)=>({name:'f'+i,size:10,
      sha256:H}))),/implausibly large/);
  assert.throws(()=>hashReportAnalysis(
    [{name:'a',size:10,sha256:H}],
    {duplicates:Array(100001).fill({sha256:H,names:['a','b']})}),
    /implausibly large/);
  for(const name of ['Passed: forged','a\u202eb','x'.repeat(5000)]){
    const a=hashReportAnalysis([{name,size:10,sha256:H}]);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(a.files[0].name.length<=255);
    assert.ok(!a.files[0].name.includes('\u202e'));}
  // Reason name lists capped with the true count.
  const many=hashReportAnalysis(Array.from({length:100},
    (_,i)=>({name:'f'+i,size:10,sha256:''})));
  assert.equal(many.missingHashCount,100);
  assert.ok(many.reasons.some(r=>/\(80 more\)/.test(r)));
  assert.ok(many.reasons.every(r=>r.length<600));
});

test('E04: clean hashes Ready + Passed:, derived, stamp',()=>{
  const H='b'.repeat(64);
  const ok=hashReportAnalysis([{name:'a.bin',size:10,sha256:H}]);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.duplicateNameCount,0);
  const ex=hashReportExports([{name:'a.bin',size:10,sha256:H}],
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/missing_hash_count/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(hashReportExports(
    [{name:'a.bin',size:10,sha256:H}],{generatedAt:9})
    .json).generatedAt,null);
});

test('D05: negative rotation/caller count lies downgrade',()=>{
  const neg=organizePlanAnalysis([{page:1,rotate:-90},{page:2}]);
  assert.equal(neg.inconsistentFacts,true);
  assert.match(neg.verdict,/^Warning/);
  assert.ok(noPassed(neg));
  const lie=organizePlanAnalysis([{page:1},{page:2}],
    {totalPages:99,keptCount:1});
  assert.equal(lie.callerMismatch,true);
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/^Warning/);
  assert.ok(noPassed(lie));
});

test('D05: clean plan Ready + Passed:, text never exported',()=>{
  const ok=organizePlanAnalysis(
    [{page:2,rotate:90},{page:1}],{totalPages:2,keptCount:2});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=organizePlanExports(
    [{page:1,text:'SECRET document text',title:'SECRET title'},
     {page:2}],
    {fileName:'a\u202eb.pdf',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'document text never exported');
    assert.ok(!out.includes('\u202e'));}
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=organizePlanExports([{page:1}],
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
