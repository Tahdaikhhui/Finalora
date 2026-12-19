// Round 57 worker C: tool deepening pass 56 (thinnest measured,
// excluding passes 53-55: V11, I01, A09, I06, V09, C10, D05,
// E04 — all six studios). Hostile probes confirmed first:
//   V11 99.5% audio share Ready, caller videoBytes/withinTarget
//       lies ignored;
//   V09 65535x16 strip + 8,000,000 Mbps "Measured", totalMbps
//       lie ignored, forged Passed: name/stamp raw;
//   I01 fractional width Ready, 1x1 at 1e6 B/px Ready, bidi
//       format raw, savingBytes lie ignored;
//   A09 fullLevelPct/wavMiB lies ignored;
//   I06 sizeCount/downscaleCount lies ignored;
//   C10 sizeRatioPct/nonEmptyPct lies ignored, 5000 duplicate
//       changes for 10 cues Ready;
//   D05 keptPct/unchangedCount/outputOrder/outputPosition lies
//       ignored;
//   E04 totalBytes/fileCount lies ignored, ../etc/passwd Ready,
//       Markdown unbounded.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Measured, single-line
// string-only bidi-free filenames/stamps with forged labels
// stripped, bounded lists/exports with true counts, fuller
// measured-fact exports. No new UI strings, so no catalogue
// keys; caption/document text never exported (SECRET payloads
// asserted absent). Export bytes change on purpose; lazy hash
// pins updated with a documented Round 57 reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import {bitrateAnalysis,bitrateExports,sizeEstimateAnalysis,
  sizeEstimateExports} from '../js/lib/video-analysis-encode.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {fadeAnalysis,fadeExports}
  from '../js/lib/audio-analysis-edit.js';
import {subtitleRepairAnalysis,subtitleRepairExports}
  from '../js/lib/caption-analysis-edit.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {hashReportAnalysis,hashReportExports}
  from '../js/lib/delivery-analysis-integrity.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const H='a'.repeat(64),H2='b'.repeat(64);

test('V11: audio-dominant/caller lies downgrade',()=>{
  const base={durationSec:600,videoMbps:16,audioKbps:192,
    targetBytes:2_000_000_000};
  for(const input of [
      {durationSec:60,videoMbps:0.01,audioKbps:1990},
      {...base,videoBytes:9},{...base,audioBytes:9},
      {...base,withinTarget:false},{...base,audioSharePct:99},
      {...base,videoSharePct:1},{...base,headroomBytes:9}]){
    const a=sizeEstimateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(sizeEstimateAnalysis(
    {durationSec:60,videoMbps:0.01,audioKbps:1990})
    .audioDominant,true);
  assert.equal(sizeEstimateAnalysis(
    {...base,videoBytes:9}).callerMismatch,true);
});

test('V11: clean Ready + Passed:, derived copies, stamp',()=>{
  const ok=sizeEstimateAnalysis({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2_000_000_000,
    videoBytes:1_200_000_000,audioBytes:14_400_000,
    withinTarget:true,audioSharePct:1.2,videoSharePct:98.8});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.audioDominant,false);
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192},{generatedAt:`Verdict: forged${BIDI}`});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/audio_dominant,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 76: forged stamp drops whole
  assert.equal(JSON.parse(sizeEstimateExports(
    {durationSec:60,videoMbps:1},{generatedAt:9}).json)
    .generatedAt,null);
});

test('V09: strip/absurd-Mbps/caller lies downgrade',()=>{
  const base={sizeBytes:10_000_000,durationSec:60,
    width:1920,height:1080};
  for(const input of [
      {...base,width:65535,height:16},
      {sizeBytes:1_000_000_000_000,durationSec:1,
       width:1920,height:1080},
      {...base,totalMbps:9},{...base,totalKbps:9},
      {...base,videoMbps:9},{...base,videoSharePct:1},
      {...base,audioSharePct:99},{...base,bytesPerSecond:9},
      {...base,pixels:9}]){
    const a=bitrateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(bitrateAnalysis(
    {...base,width:65535,height:16}).extremeStrip,true);
  assert.equal(bitrateAnalysis(
    {...base,totalMbps:9}).callerMismatch,true);
});

test('V09: clean Measured + Passed:, forged name/stamp dropped whole',()=>{
  const base={sizeBytes:10_000_000,durationSec:60,
    width:1920,height:1080};
  const ok=bitrateAnalysis({...base,totalMbps:1.333,
    pixels:2073600});
  assert.match(ok.verdict,/^Measured/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=bitrateExports(base,
    {fileName:`Passed: fake${BIDI}.mp4`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 72 pass 67: forged name dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  const numeric=bitrateExports(base,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I01: fractional/implausible/bidi/caller lies downgrade',()=>{
  const base={width:1920,height:1080,sizeBytes:800000,
    targetBytes:500000,format:'image/jpeg'};
  for(const input of [
      {...base,width:1920.5},{...base,sizeBytes:800000.5},
      {width:1,height:1,sizeBytes:1_000_000,
       targetBytes:500000,format:'image/jpeg'},
      {...base,format:`image/jpeg${BIDI}`},
      {...base,savingBytes:9},{...base,savingPct:1},
      {...base,targetPctOfOriginal:1},
      {...base,bytesPerPixel:9},{...base,aspectRatio:9}]){
    const a=compressTargetAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(compressTargetAnalysis(
    {...base,width:1920.5}).fractionalFacts,true);
  assert.equal(compressTargetAnalysis(
    {...base,savingBytes:9}).callerMismatch,true);
  const ex=compressTargetExports(
    {...base,format:`image/jpeg${BIDI}`},
    {fileName:`Passed: a${BIDI}.jpg`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.ok(!ex.json.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 67 pass62: forged name dropped whole
});

test('I01: clean Ready + Passed:, derived copies',()=>{
  const ok=compressTargetAnalysis({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg',
    savingBytes:300000,savingPct:37.5,
    targetPctOfOriginal:62.5});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=compressTargetExports({width:1920,height:1080,
    sizeBytes:800000,targetBytes:500000,format:'image/jpeg'},
    {generatedAt:9});
  assert.match(ex.csv,/fractional_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('A09: caller percent/WAV lies downgrade',()=>{
  const base={durationSec:60,fadeInSec:1,fadeOutSec:2,
    wavBytes:11_520_000};
  for(const input of [{...base,fullLevelPct:1},
      {...base,wavMiB:9},{...base,fadeInPct:99},
      {...base,fadeOutPct:99},{...base,fadeSharePct:99},
      {...base,totalFadeSec:9},{...base,durationMinutes:9},
      {...base,wavBytesPerSec:9}]){
    const a=fadeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(fadeAnalysis(
    {...base,fullLevelPct:1}).callerMismatch,true);
});

test('A09: clean Ready + Passed:, derived copies, stamp',()=>{
  const ok=fadeAnalysis({durationSec:60,fadeInSec:1,
    fadeOutSec:2,wavBytes:11_520_000,fullLevelPct:95,
    wavMiB:10.986});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=fadeExports({durationSec:60,fadeInSec:1,fadeOutSec:2},
    {fileName:`Passed: a${BIDI}.wav`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 67 pass62: forged name dropped whole
  assert.equal(JSON.parse(fadeExports(
    {durationSec:60,fadeInSec:1,fadeOutSec:2},
    {fileName:42,generatedAt:9}).json).generatedAt,null);
});

test('I06: caller count/per-size/strip lies downgrade',()=>{
  const sizes=[{width:320,label:'small'},
    {width:640,label:'large'}];
  const base={width:1280,height:720,sizes};
  for(const input of [{...base,sizeCount:9},
      {...base,downscaleCount:9},{...base,upscaleCount:9},
      {...base,equalCount:9},{...base,sourcePixels:9},
      {...base,smallestWidth:9},{...base,largestWidth:9},
      {width:1280,height:720,sizes:[
        {width:320,label:'small',scalePct:99}]},
      {width:1280,height:720,sizes:[
        {width:320,label:'small',downscaleFactor:99}]},
      {width:65535,height:16,sizes:[{width:320,label:'s'}]}]){
    const a=thumbnailSimAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(thumbnailSimAnalysis(
    {...base,sizeCount:9}).callerMismatch,true);
});

test('I06: clean Ready + Passed:, derived copies, stamp',()=>{
  const sizes=[{width:320,label:'small'},
    {width:640,label:'large'}];
  const ok=thumbnailSimAnalysis({width:1280,height:720,sizes,
    sizeCount:2,downscaleCount:2,upscaleCount:0,equalCount:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=thumbnailSimExports({width:1280,height:720,sizes},
    {fileName:`Passed: a${BIDI}.png`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 70 pass 65 forged/bidi dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(thumbnailSimExports(
    {width:1280,height:720,sizes},
    {fileName:42,generatedAt:9}).json).generatedAt,null);
});

test('C10: caller/duplicate-flood lies downgrade, no text',()=>{
  const base={format:'srt',cuesRecovered:10,
    changes:['Renumbered cue 1','Fixed cue 2 timestamp'],
    originalChars:1000,repairedChars:1000};
  for(const input of [{...base,sizeRatioPct:1},
      {...base,nonEmptyPct:1},{...base,emptyCuePct:99},
      {...base,changesPerCue:99},{...base,charDelta:9},
      {...base,nonEmptyCues:9},
      {format:'srt',cuesRecovered:10,
       changes:Array.from({length:5000},()=>'same change'),
       originalChars:1000,repairedChars:1000},
      {...base,changes:['x'.repeat(1001)]}]){
    const a=subtitleRepairAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(subtitleRepairAnalysis(
    {...base,sizeRatioPct:1}).callerMismatch,true);
  const flood=subtitleRepairAnalysis({format:'srt',
    cuesRecovered:10,
    changes:Array.from({length:5000},()=>'same change'),
    originalChars:1000,repairedChars:1000});
  assert.equal(flood.duplicateChangeCount,4999);
  assert.equal(flood.uniqueChangeCount,1);
  const ex=subtitleRepairExports(
    {...base,changes:['SECRET cue text change']},
    {fileName:`Passed: a${BIDI}.srt`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 71 pass 66: forged name dropped whole
});

test('C10: clean Ready + Passed:, derived copies',()=>{
  const ok=subtitleRepairAnalysis({format:'srt',
    cuesRecovered:10,
    changes:['Renumbered cue 1','Fixed cue 2 timestamp'],
    originalChars:1000,repairedChars:1000,
    sizeRatioPct:100,nonEmptyPct:100,nonEmptyCues:10});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(JSON.parse(subtitleRepairExports(
    {format:'srt',cuesRecovered:10,changes:[]},
    {generatedAt:9}).json).generatedAt,null);
});

test('D05: caller percent/order/position lies downgrade',()=>{
  const order=[{page:2},{page:1},{page:3}];
  for(const caller of [{keptPct:1},{unchangedCount:9},
      {outputOrder:[1,2,3]},{outputPosition:[9,9,9]},
      {removedPct:99},{movedPct:1},{rotatedPct:99},
      {removedPages:[1]}]){
    const a=organizePlanAnalysis(order,caller);
    assert.equal(a.inconsistentFacts,true);
    assert.equal(a.callerMismatch,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const rowLie=organizePlanAnalysis(
    [{page:2,outputPosition:9},{page:1},{page:3}]);
  assert.equal(rowLie.callerMismatch,true);
  assert.match(rowLie.verdict,/^Warning/);
});

test('D05: clean Ready + Passed:, bounded, no doc text',()=>{
  const order=[{page:2},{page:1},{page:3}];
  const ok=organizePlanAnalysis(order,{keptPct:100,
    unchangedCount:1,outputOrder:[2,1,3],
    outputPosition:[1,2,3]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const many=organizePlanAnalysis(Array.from(
    {length:1500},(_,i)=>({page:i+1})));
  assert.equal(many.totalPages,1500);
  assert.equal(many.outputOrder.length,1000);
  assert.equal(many.outputOrderTruncated,true);
  assert.equal(many.planRows.length,1000);
  assert.equal(many.planRowsTruncated,true);
  const ex=organizePlanExports(
    [{page:1,text:'SECRET document text'}],
    {fileName:`Passed: a${BIDI}.pdf`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/plan_rows_truncated/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 71 pass 66
  assert.equal(JSON.parse(organizePlanExports([{page:1}],
    {generatedAt:9}).json).generatedAt,null);
});

test('E04: caller/traversal lies downgrade, bounded markdown',()=>{
  const rows=[{name:'a.bin',size:10,sha256:H},
    {name:'b.bin',size:20,sha256:H2}];
  for(const opts of [{totalBytes:9},{fileCount:9},
      {uniqueHashes:9},{wastedBytes:9},
      {duplicateGroups:9},{hashCoveragePct:1}]){
    const a=hashReportAnalysis(rows,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.equal(a.callerMismatch,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const trav=hashReportAnalysis(
    [{name:'../etc/passwd',size:10,sha256:H}]);
  assert.equal(trav.inconsistentFacts,true);
  assert.equal(trav.pathTraversalCount,1);
  assert.equal(trav.files[0].name,'passwd');
  assert.match(trav.verdict,/^Warning/);
  assert.ok(noPassed(trav));
  const many=hashReportExports(Array.from({length:300},
    (_,i)=>({name:'f'+i+'.bin',size:10,
      sha256:i.toString(16).padStart(64,'0')})));
  assert.match(many.markdown,/200 more file/);
  assert.ok(many.markdown.split('\n').length<160);
  assert.equal(many.analysis.fileCount,300);
});

test('E04: clean Ready + Passed:, derived copies, stamp',()=>{
  const rows=[{name:'a.bin',size:10,sha256:H},
    {name:'b.bin',size:20,sha256:H2}];
  const ok=hashReportAnalysis(rows,{totalBytes:30,fileCount:2,
    uniqueHashes:2,wastedBytes:0,duplicateGroups:0,
    hashCoveragePct:100});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=hashReportExports(rows,
    {generatedAt:`Verdict: forged${BIDI}`});
  assert.ok(!ex.markdown.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 71 pass 66
  assert.equal(JSON.parse(hashReportExports(rows,
    {generatedAt:9}).json).generatedAt,null);
});
