// Round 59 worker B: tool deepening pass 58 (thinnest measured,
// excluding pass 57: V08/I04/I07/A10/A01/C09/D02/E11 and pass 56:
// V11/I01/A09/I06/V09/C10/D05/E04).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (V10 includes segmentExportPlan). Thinnest
// eligible were I15 121, C01/C02 124, I08 126, V10/A08 127,
// A07 128, D03 129, A06 130, I03/I09 131, I14 132, D04/E08 133.
// Chosen for all-six-studio diversity: V10, I15, I08, A08, A07,
// C01, D03, E08.
// Hostile probes confirmed before the fix:
//   V10 sub-ms segment and caller cap/remaining/rate lies Ready,
//       bidi format and forged name exported raw;
//   I15 caller count/savings lies, bidi/forged/5000-char label
//       and a 1-byte trial Ready, forged name exported raw;
//   I08 caller warning/clean lies and bidi finding Ready,
//       forged/bidi name exported raw;
//   A08 caller percent/samples/WAV/fade lies Ready, forged name
//       raw and numeric stamp exported as a number;
//   A07 caller amplitude/noise/linear lies Ready, forged name
//       exported raw;
//   C01 caller uncovered/cpm/issue-count lies, fractional counts
//       and zero span with 1000 cues Passed, bidi issue text and
//       forged name exported raw;
//   D03 caller part/coverage/size and per-part page lies, bidi/
//       forged labels Ready, forged name exported raw;
//   E08 caller stored/guard/count lies, bidi/forged names and
//       ../etc/passwd + C:/ entry paths Ready, duplicate list
//       unbounded (100), forged/bidi stamp exported raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free filenames/stamps with forged labels
// stripped, bounded lists/exports with true counts, fuller
// measured-fact exports. No new UI strings, so no catalogue
// keys; caption/document text never exported (SECRET payloads
// asserted absent). Export bytes change on purpose; lazy hash
// pins in other tests may need updating (reported, not edited).
import test from 'node:test';
import assert from 'node:assert/strict';
import {segmentVerdictAnalysis,segmentPlanExports}
  from '../js/lib/video-analysis-encode.js';
import {trialEncodeAnalysis,trialEncodeExports}
  from '../js/lib/image-analysis-encode.js';
import {metadataAnalysis,metadataExports}
  from '../js/lib/image-analysis-inspect.js';
import {normalizeAnalysis,normalizeExports,trimAnalysis,
  trimExports} from '../js/lib/audio-analysis-edit.js';
import {validationAnalysis,validationExports}
  from '../js/lib/caption-analysis-validate.js';
import {splitAnalysis,splitExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {zipPackageAnalysis,zipPackageExports}
  from '../js/lib/delivery-analysis-package.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';

test('V10: sub-ms/caller lies/bidi format downgrade',()=>{
  const base={durationSec:60,startSec:10,endSec:20,
    sourceBytes:6000000};
  for(const input of [
      {...base,endSec:10.0001},
      {...base,sourceBytes:60000000000},
      {...base,capUtilisationPct:99},{...base,remainingAfterSec:1},
      {...base,startPctOfSource:99},{...base,sourceKbps:1},
      {...base,sourceBytesPerSec:1},{...base,estimatedMiB:9},
      {...base,estimatedKbps:1},{...base,lengthMinutes:9},
      {...base,effectiveEndSec:99},{...base,capRemainingSec:1},
      {...base,sourceMiB:9},{...base,truncatedBySource:true},
      {...base,durationKnown:false},{...base,ready:false},
      {...base,format:`video/mp4${BIDI}`},
      {...base,format:'Passed: fake'}]){
    const a=segmentVerdictAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(segmentVerdictAnalysis({...base,endSec:10.0001})
    .tinySegment,true);
  assert.equal(segmentVerdictAnalysis(
    {...base,capUtilisationPct:99}).callerMismatch,true);
  assert.equal(segmentVerdictAnalysis(
    {...base,format:`video/mp4${BIDI}`}).format,null); // Round 75 pass 70: bidi format drops whole
});

test('V10: clean Ready + Passed:, forged name/stamp dropped (pass 70)',()=>{
  const base={durationSec:60,startSec:10,endSec:20,
    sourceBytes:6000000};
  const ok=segmentVerdictAnalysis({...base,capUtilisationPct:1.7,
    remainingAfterSec:40,startPctOfSource:16.7,sourceKbps:800,
    estimatedBytes:1000000,truncatedBySource:false,
    durationKnown:true,ready:true});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=segmentPlanExports(base,
    {fileName:`Passed: fake${BIDI}.mp4`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.match(ex.csv,/tiny_segment,false/);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(segmentPlanExports(base,
    {generatedAt:9}).json).generatedAt,null);
});

test('I15: caller lies/label issues/tiny trial downgrade',()=>{
  const trials=[{label:'JPEG q80',format:'image/jpeg',
    quality:80,bytes:50000}];
  for(const [list,opts] of [
      [trials,{targetBytes:60000,succeeded:99}],
      [trials,{failed:1}],[trials,{trialCount:99}],
      [trials,{sizeRangeBytes:99}],[trials,{smallestSavedBytes:1}],
      [trials,{targetBytes:60000,targetHeadroomBytes:1}],
      [trials,{succeededPct:1}],[trials,{failedPct:99}],
      [trials,{allLargerThanOriginal:true}],
      [trials,{duplicateTrials:1}],
      [[{label:`Passed: fake${BIDI}`,format:'image/jpeg',
         quality:80,bytes:50000}],{}],
      [[{label:'x'.repeat(5000),format:'image/jpeg',
         quality:80,bytes:50000}],{}],
      [[{label:'x',format:'image/jpeg',quality:80,bytes:1}],{}],
      [trials,{}]]){
    const original=list===trials&&!Object.keys(opts).length
      ?20:100000;
    const a=trialEncodeAnalysis(list,original,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(trialEncodeAnalysis(trials,100000,
    {succeeded:99}).callerMismatch,true);
  assert.equal(trialEncodeAnalysis(
    [{label:'x',format:'image/jpeg',quality:80,bytes:1}],
    100000).tinyTrials,1);
});

test('I15: clean Ready + Passed:, bounded rows, forged stripped',()=>{
  const trials=[{label:'JPEG q80',format:'image/jpeg',
      quality:80,bytes:50000},
    {label:'WebP q75',format:'image/webp',quality:75,
      bytes:40000}];
  const ok=trialEncodeAnalysis(trials,100000,{targetBytes:60000,
    succeeded:2,failed:0,trialCount:2,sizeRangeBytes:10000,
    smallestSavedBytes:60000,targetHeadroomBytes:10000,
    succeededPct:100,failedPct:0,allLargerThanOriginal:false,
    duplicateTrials:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=trialEncodeExports(trials,100000,
    {fileName:`Passed: fake${BIDI}.jpg`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,'fake .jpg');
  assert.equal(JSON.parse(ex.json).generatedAt,'forged');
  assert.match(ex.csv,/caller_mismatch,label_issues/);
  assert.equal(JSON.parse(trialEncodeExports(trials,100000,
    {generatedAt:9}).json).generatedAt,null);
  const many=trialEncodeExports(Array.from({length:101},
    (_,i)=>({label:`t${i}`,format:'image/jpeg',
      quality:i%101,bytes:1000+i})),100000);
  assert.equal(JSON.parse(many.json).trials.length,100);
  assert.equal(JSON.parse(many.json).rowsTruncated,1);
  assert.equal(JSON.parse(many.json).trialCount,101);
});

test('I08: caller lies/bidi finding downgrade',()=>{
  const summary={findingCount:0,gpsPresent:false,hasExif:false,
    structureWarnings:[],privacyWarnings:[]};
  for(const [sum,opts] of [
      [{...summary,warningCount:99},{findings:[]}],
      [{...summary,cleanParsed:false},{findings:[]}],
      [{...summary,containerParsed:false},{findings:[]}],
      [{...summary,structureWarningCount:9},{findings:[]}],
      [{...summary,privacyWarningCount:9},{findings:[]}],
      [{...summary,findingCount:1},
       {findings:[`hello${BIDI}`]}],
      [{...summary,findingCount:1},
       {findings:['Passed: forged']}],
      [{...summary,structureWarnings:[`x${BIDI}`]},
       {findings:[]}]]){
    const a=metadataAnalysis(sum,{containerParsed:true,...opts});
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(metadataAnalysis({...summary,warningCount:99},
    {findings:[]}).callerMismatch,true);
});

test('I08: clean Ready + Passed:, forged name/stamp stripped',()=>{
  const summary={findingCount:0,gpsPresent:false,hasExif:false,
    structureWarnings:[],privacyWarnings:[],warningCount:0,
    cleanParsed:true,containerParsed:true,
    structureWarningCount:0,privacyWarningCount:0};
  const ok=metadataAnalysis(summary,{findings:[]});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=metadataExports({summary,findings:[],
    fileName:`Passed: fake${BIDI}.jpg`,
    generatedAt:'Verdict: forged',width:100,height:100,
    sizeBytes:10000,fileType:'image/jpeg'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 73 pass 68: forged name dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
  assert.equal(JSON.parse(metadataExports({summary,findings:[],
    generatedAt:9}).json).generatedAt,null);
  const many=metadataExports({summary:{findingCount:1005,
      gpsPresent:false,hasExif:false},
    findings:Array.from({length:1005},(_,i)=>`chunk ${i}`)});
  assert.equal(JSON.parse(many.json).findings.length,1000);
  assert.equal(JSON.parse(many.json).findingsTruncated,5);
  assert.match(many.txt,/Findings: 1005/);
});

test('A08: caller lies/tiny kept downgrade',()=>{
  const base={durationSec:60,start:10,end:40,fadeSec:0.1,
    channels:2,sampleRate:48000};
  for(const input of [
      {...base,removedPercent:99},{...base,startPct:1},
      {...base,endPct:1},{...base,samplesKept:1},
      {...base,wavMiB:9},{...base,wavGiB:9},
      {...base,fadeMs:999},{...base,fadePctOfKept:99},
      {...base,unfadedSec:1},{...base,wholeFile:true},
      {...base,keptMinutes:9},{...base,durationMinutes:9},
      {...base,removedBeforeSec:1},{...base,removedAfterSec:1},
      {durationSec:60,start:10,end:10.0006,fadeSec:0.0001}]){
    const a=trimAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(trimAnalysis({...base,samplesKept:1})
    .callerMismatch,true);
  assert.equal(trimAnalysis({durationSec:60,start:10,
    end:10.0006,fadeSec:0.0001}).tinyKept,true);
});

test('A08: clean Ready + Passed:, forged name/stamp stripped',()=>{
  const base={durationSec:60,start:10,end:40,fadeSec:0.1,
    channels:2,sampleRate:48000};
  const ok=trimAnalysis({...base,removedPercent:50,
    startPct:16.7,endPct:66.7,samplesKept:1440000,
    fadeMs:100,unfadedSec:29.8,wholeFile:false,keptMinutes:0.5,
    durationMinutes:1,removedBeforeSec:10,removedAfterSec:20});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=trimExports(base,
    {fileName:`Passed: fake${BIDI}.wav`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.match(ex.csv,/tiny_kept,false/);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(trimExports(base,
    {generatedAt:9}).json).generatedAt,null);
});

test('A07: caller linear lies/forged warning downgrade',()=>{
  const base={peakDb:-12,rmsDb:-20,targetDb:-1};
  for(const input of [
      {...base,amplitudeChangePct:1},
      {...base,noiseFloorRiseDb:99},{...base,peakLinear:9},
      {...base,resultPeakLinear:9},{...base,rmsLinear:9},
      {...base,resultRmsLinear:9},
      {...base,warning:'Passed: fake'},
      {...base,warning:'x'.repeat(500)}]){
    const a=normalizeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(normalizeAnalysis({...base,peakLinear:9})
    .callerMismatch,true);
});

test('A07: clean Ready + Passed:, forged name/stamp stripped',()=>{
  const base={peakDb:-12,rmsDb:-20,targetDb:-1};
  const ok=normalizeAnalysis({...base,noiseFloorRiseDb:11,
    peakLinear:0.2512,resultPeakLinear:0.8913,rmsLinear:0.1,
    resultRmsLinear:0.3548});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=normalizeExports(base,
    {fileName:`Passed: fake${BIDI}.wav`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 70 pass 65 forged/bidi dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(normalizeExports(base,
    {generatedAt:9}).json).generatedAt,null);
});

test('C01: caller lies/fractional/zero-span/bidi downgrade',()=>{
  const base={format:'srt',cueCount:10,spanSec:20,
    coveredSec:10,coveragePct:50};
  for(const input of [
      {...base,uncoveredSec:99},{...base,cuesPerMinute:1},
      {...base,issueCount:99},{...base,spanMinutes:99},
      {...base,coveredMinutes:99},{...base,issuesTruncated:5},
      {format:'srt',cueCount:10.5},
      {format:'srt',cueCount:10,tooFast:0.5},
      {format:'srt',cueCount:1000,spanSec:0,coveredSec:0},
      {format:'srt',cueCount:10,structuralErrors:1,
       issues:[{kind:'structural',cue:`1${BIDI}`,detail:'x'}]},
      {format:'srt',cueCount:10,structuralErrors:1,
       issues:[{kind:'structural',cue:'1',
         detail:'Passed: forged'}]}]){
    const a=validationAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(!a.verdict.startsWith('Passed'));
    assert.ok(noPassed(a));}
  assert.equal(validationAnalysis({...base,uncoveredSec:99})
    .callerMismatch,true);
  const bidi=validationAnalysis({format:'srt',cueCount:10,
    structuralErrors:1,issues:[{kind:'structural',
      cue:`1${BIDI}`,detail:`x${BIDI}`}]});
  assert.ok(!JSON.stringify(bidi.issues).includes(BIDI));
});

test('C01: clean Passed + Passed:, cue text never exported',()=>{
  const base={format:'srt',cueCount:10,spanSec:20,
    coveredSec:10,coveragePct:50};
  const ok=validationAnalysis({...base,uncoveredSec:10,
    cuesPerMinute:30,issueCount:0,spanMinutes:0.33,
    coveredMinutes:0.17,issuesTruncated:0});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=validationExports({format:'srt',cueCount:10,
      structuralErrors:1,issues:[{kind:'structural',cue:'1',
        detail:'bad timing',text:'SECRET cue words'}]},
    {fileName:`Passed: fake${BIDI}.srt`,
     generatedAt:'Verdict: forged'});
  for(const body of [ex.txt,ex.csv,ex.markdown,ex.json])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).fileName,'' /* Round 73 pass 68: forged/control dropped whole */);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
  assert.equal(JSON.parse(validationExports(
    {format:'srt',cueCount:1},{generatedAt:9}).json)
    .generatedAt,null);
});

test('D03: caller lies/bidi-forged labels downgrade',()=>{
  const parts=[{from:1,to:5},{from:6,to:10}];
  const base={mode:'ranges',total:10,parts};
  for(const input of [
      {...base,partCount:99},{...base,coveragePct:1},
      {...base,uniquePages:1},{...base,outputFiles:99},
      {...base,pageCount:99},{...base,uncoveredPages:9},
      {...base,largestPartPages:1},{...base,smallestPartPages:9},
      {...base,averagePartPages:9},
      {...base,adjacentBoundaries:0},{...base,extraPageCopies:9},
      {...base,duplicatedPageCount:9},{...base,gapRangeCount:9},
      {...base,medianPartPages:9},
      {mode:'ranges',total:10,parts:[{from:1,to:5,pages:99},
        {from:6,to:10,pages:1}]},
      {mode:'ranges',total:10,parts:[
        {from:1,to:5,label:`Passed: fake${BIDI}`},
        {from:6,to:10}]}]){
    const a=splitAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(splitAnalysis({...base,partCount:99})
    .callerMismatch,true);
  const labelled=splitAnalysis({mode:'ranges',total:10,parts:[
    {from:1,to:5,label:`Passed: fake${BIDI}`},{from:6,to:10}]});
  assert.equal(labelled.labelIssues,1);
  assert.equal(labelled.parts[0].label,'pages-1-5');
});

test('D03: clean Ready + Passed:, bounded dups, no doc text',()=>{
  const parts=[{from:1,to:5,text:'SECRET document body'},
    {from:6,to:10}];
  const ok=splitAnalysis({mode:'ranges',total:10,parts,
    partCount:2,coveragePct:100,uniquePages:10,outputFiles:2,
    pageCount:10,uncoveredPages:0,largestPartPages:5,
    smallestPartPages:5,averagePartPages:5,adjacentBoundaries:1,
    extraPageCopies:0,duplicatedPageCount:0,gapRangeCount:0,
    medianPartPages:5});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=splitExports({mode:'ranges',total:10,parts},
    {fileName:`Passed: fake${BIDI}.pdf`,
     generatedAt:'Verdict: forged'});
  for(const body of [ex.txt,ex.csv,ex.markdown,ex.json])
    assert.ok(!body.includes('SECRET'),'document text must not leak');
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,duplicate_label_count/);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(splitExports(
    {mode:'ranges',total:10,parts},{generatedAt:9}).json)
    .generatedAt,null);
  const dups=splitAnalysis({mode:'ranges',total:120,
    parts:Array.from({length:120},(_,i)=>({from:i+1,to:i+1,
      label:`d${i%60}`}))});
  assert.equal(dups.duplicateLabelCount,60);
  assert.equal(dups.duplicateLabels.length,50);
  assert.equal(dups.duplicateLabelsTruncated,true);
  assert.ok(dups.reasons.some(r=>/and 55 more/.test(r)));
});

test('E08: caller lies/bidi/traversal/drive paths downgrade',()=>{
  const plan={folder:'delivery',entries:[{name:'a.txt',
      entryName:'delivery/a.txt',sizeBytes:1000,sharePct:100}],
    count:1,totalBytes:1000,renamed:0,emptyCount:0,
    likelyStoredBytes:0,overGuard:false,
    maxTotalBytes:2147483648};
  for(const input of [
      {...plan,storedPct:99},{...plan,totalMiB:9},
      {...plan,totalGiB:9},{...plan,guardUsedPct:99},
      {...plan,guardHeadroomBytes:1},{...plan,storedCount:9},
      {...plan,compressibleBytes:1},
      {...plan,averageEntryBytes:1},{...plan,emptyPct:99},
      {...plan,duplicateEntryNames:['x']},
      {...plan,entries:[{name:`Passed: fake${BIDI}.txt`,
        entryName:`delivery/Passed: fake${BIDI}.txt`,
        sizeBytes:1000}]},
      {...plan,entries:[{name:'passwd',
        entryName:'../etc/passwd',sizeBytes:1000}]},
      {...plan,entries:[{name:'x',entryName:'C:/evil.exe',
        sizeBytes:1000}]},
      {...plan,entries:[{name:'x'.repeat(5000),
        entryName:`delivery/${'x'.repeat(5000)}`,
        sizeBytes:1000}]}]){
    const a=zipPackageAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(zipPackageAnalysis({...plan,storedPct:99})
    .callerMismatch,true);
  const forged=zipPackageAnalysis({...plan,entries:[
    {name:`Passed: fake${BIDI}.txt`,
     entryName:`delivery/Passed: fake${BIDI}.txt`,
     sizeBytes:1000}]});
  assert.ok(!JSON.stringify(forged.entries).includes(BIDI));
  assert.equal(forged.entries[0].entryName,'delivery/file'); // Round 75 pass 70: forged segment drops whole
});

test('E08: clean Ready + Passed:, bounded lists, forged stamp',()=>{
  const plan={folder:'delivery',entries:[{name:'a.txt',
      entryName:'delivery/a.txt',sizeBytes:1000,sharePct:100}],
    count:1,totalBytes:1000,renamed:0,emptyCount:0,
    likelyStoredBytes:0,overGuard:false,maxTotalBytes:2147483648,
    storedPct:0,totalMiB:0.001,totalGiB:0,guardUsedPct:0,
    guardHeadroomBytes:2147482648,storedCount:0,
    compressibleBytes:1000,averageEntryBytes:1000,emptyPct:0,
    duplicateEntryNames:[]};
  const ok=zipPackageAnalysis(plan);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=zipPackageExports(plan,
    {generatedAt:`Verdict: forged${BIDI}`});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,duplicate_entry_name_count/);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(zipPackageExports(plan,
    {generatedAt:9}).json).generatedAt,null);
  const dups=zipPackageAnalysis({folder:'d',
    entries:Array.from({length:200},(_,i)=>({name:`a${i%100}`,
      entryName:`d/a${i%100}`,sizeBytes:10})),
    maxTotalBytes:2147483648});
  assert.equal(dups.duplicateEntryNameCount,100);
  assert.equal(dups.duplicateEntryNames.length,50);
  assert.equal(dups.duplicateEntryNamesTruncated,true);
  assert.ok(dups.reasons.some(r=>/and 95 more/.test(r)));
  const many=zipPackageExports({folder:'d',
    entries:Array.from({length:1005},(_,i)=>({name:`f${i}.txt`,
      entryName:`d/f${i}.txt`,sizeBytes:10})),
    maxTotalBytes:2147483648});
  assert.equal(JSON.parse(many.json).entries.length,1000);
  assert.equal(JSON.parse(many.json).entriesTruncated,5);
  assert.equal(JSON.parse(many.json).count,1005);
});
