// Round 58 worker B: tool deepening pass 57 (thinnest measured,
// excluding pass 56: V11/I01/A09/I06/V09/C10/D05/E04).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions. Thinnest eligible were I04/I07/A10 125,
// V08/C09/I08 126, V10/A01/A08 127, A07 128, D02/D03 129, with
// E11 137 the thinnest delivery tool in an analysis module
// (E02/E05 live in shell JS, outside this pass; V12 shares
// V01's analysis). Chosen for all-six-studio diversity: V08,
// I04, I07, A10, A01, C09, D02, E11.
// Hostile probes confirmed before the fix:
//   V08 16384x16 strip and 1x1 frame Ready, caller clearPct
//       lie ignored, bidi/forged/5000-char zone label and
//       forged name/stamp exported raw;
//   I04 caller leftMargin/orientation lies Ready, 24.96% kept
//       rounded to 25.0% and passed the quarter threshold,
//       forged name exported raw;
//   I07 caller aspect/check-count/orientation lies Passed,
//       forged name exported raw;
//   A10 caller wavMiB/wavKbps/rateRatio lies Ready, 1000 Hz
//       32-channel plan Ready;
//   A01 zero samples over 0.1 ms Passed complete, caller
//       completeness/Nyquist lies ignored, bidi/forged/5000-char
//       name Passed;
//   C09 originalCount 1e12 Ready, caller cueCount lie ignored,
//       bidi cue text and a 12,000-char multi-line cue Ready,
//       forged/bidi name exported raw;
//   D02 1-byte PDFs and ../etc/passwd + evil.exe Ready, caller
//       totalPages lie ignored, numeric/bidi/forged stamp raw,
//       zero-page reason name lists unbounded;
//   E11 bidi label Passed and exported raw, caller total lie
//       ignored, forged/bidi title and stamp exported raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free filenames/stamps with forged labels
// stripped, bounded lists with true counts, fuller measured-
// fact exports. No new UI strings, so no catalogue keys;
// caption/document text never exported (SECRET payloads
// asserted absent). Export bytes change on purpose; lazy hash
// pins updated with a documented Round 58 reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import {safeZonePlan,safeZoneExports}
  from '../js/lib/video-analysis-overlay.js';
import {cropAnalysis,cropExports}
  from '../js/lib/image-analysis-geometry.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports}
  from '../js/lib/image-analysis-inspect.js';
import {wavConvertAnalysis,wavConvertExports}
  from '../js/lib/audio-analysis-edit.js';
import {audioMetadataAnalysis,audioMetadataExports}
  from '../js/lib/audio-analysis-inspect.js';
import {cueEditorAnalysis,cueEditorExports}
  from '../js/lib/caption-analysis-edit.js';
import {mergePlan,mergePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {checklistAnalysis,checklistExports}
  from '../js/lib/delivery-analysis-records.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';

test('V08: strip/tiny/caller lies/label issues downgrade',()=>{
  const base={preset:'shorts',width:1080,height:1920,
    zones:[['Bottom',0,90,100,10]]};
  for(const input of [
      {preset:'landscape',width:16384,height:16,
       zones:[['a',0,90,100,10]]},
      {preset:'feed',width:1,height:1,zones:[['a',0,90,100,10]]},
      {...base,clearPct:1},{...base,obscuredPct:99},
      {...base,zoneCount:99},{...base,largestZonePct:1},
      {...base,aspectDecimal:9},{...base,clearAreaPx:9},
      {...base,outsideCount:3},
      {...base,zones:[[`Passed: fake${BIDI}`,0,90,100,10]]},
      {...base,zones:[['x'.repeat(5000),0,90,100,10]]}]){
    const a=safeZonePlan(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(safeZonePlan({preset:'landscape',width:16384,
    height:16,zones:[['a',0,90,100,10]]}).extremeStrip,true);
  assert.equal(safeZonePlan({...base,clearPct:1})
    .callerMismatch,true);
  const labelled=safeZonePlan({...base,
    zones:[[`Passed: fake${BIDI}`,0,90,100,10]]});
  assert.equal(labelled.labelIssues,1);
  assert.equal(labelled.zones[0].label,'zone 1' /* Round 73 pass 68: forged/control dropped whole */);
});

test('V08: clean Ready + Passed:, forged name/stamp stripped',()=>{
  const base={preset:'shorts',width:1080,height:1920,
    zones:[['Bottom',0,90,100,10]]};
  const ok=safeZonePlan({...base,clearPct:90,obscuredPct:10,
    zoneCount:1,largestZonePct:10,outsideCount:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=safeZoneExports(base,
    {fileName:`Passed: fake${BIDI}.mp4`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,extreme_strip/);
  assert.match(ex.csv,/clear_area_px/);
  assert.equal(JSON.parse(ex.json).fileName,'' /* Round 73 pass 68: forged/control dropped whole */);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
  assert.equal(JSON.parse(safeZoneExports(base,
    {generatedAt:9}).json).generatedAt,null);
  // Outside-zone reason list is bounded with a true count.
  const many=safeZonePlan({preset:'landscape',width:1920,
    height:1080,zones:Array.from({length:20},
      (_,i)=>[`z${i}`,-10,0,20,10])});
  assert.equal(many.outsideCount,20);
  assert.ok(many.reasons.some(r=>/and 10 more/.test(r)));
});

test('I04: caller lies/strip/unrounded share downgrade',()=>{
  const base={imgW:1000,imgH:1000,x:100,y:100,width:800,
    height:800};
  for(const input of [
      {...base,leftMargin:9},{...base,topMargin:9},
      {...base,removedPixels:9},{...base,widthKeptPct:1},
      {...base,heightKeptPct:1},{...base,centreXPct:1},
      {...base,centreYPct:1},{...base,edgesTouched:4},
      {...base,orientation:'Portrait'},{...base,fullFrame:true},
      {...base,touchesEdge:true},
      {imgW:100000,imgH:100,x:0,y:0,width:800,height:100}]){
    const a=cropAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(cropAnalysis({...base,leftMargin:9})
    .callerMismatch,true);
  // 24.96% kept displays as 25.0% but must not pass the
  // quarter threshold on the rounded value.
  const quarter=cropAnalysis({imgW:10000,imgH:1000,x:0,y:0,
    width:2496,height:1000});
  assert.equal(quarter.keptPct,25);
  assert.match(quarter.verdict,/under a quarter/);
  assert.ok(noPassed(quarter));
});

test('I04: clean Ready + Passed:, forged name/stamp dropped whole (Round 69 pass 64)',()=>{
  const base={imgW:1000,imgH:1000,x:100,y:100,width:800,
    height:800};
  const ok=cropAnalysis({...base,leftMargin:100,topMargin:100,
    removedPixels:360000,orientation:'Square',fullFrame:false,
    touchesEdge:false,edgesTouched:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=cropExports(base,{fileName:'Passed: fake.png',
    generatedAt:'Verdict: forged'});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.csv,/left_margin,100/);
  assert.match(ex.csv,/source_extreme_strip,false/);
});

test('I07: caller lies downgrade, clean Passed + Passed:',()=>{
  const base={width:1280,height:720,sizeBytes:100000};
  for(const input of [
      {...base,aspectDecimal:9},{...base,limitBytes:9},
      {...base,passedCheckCount:0},{...base,warningCheckCount:3},
      {...base,orientation:'portrait'},{...base,minWidth640:false},
      {...base,scaleTo1280Wide:9},{...base,heightAt1280Wide:9},
      {...base,cropRetainedPctTo16x9:1},{...base,sizeMiB:9},
      {...base,rgbaMiB:9},{...base,bytesOverLimit:9}]){
    const a=thumbnailCheckAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(thumbnailCheckAnalysis({...base,aspectDecimal:9})
    .callerMismatch,true);
  const ok=thumbnailCheckAnalysis({...base,aspectDecimal:1.7778,
    passedCheckCount:3,warningCheckCount:0,
    orientation:'landscape',minWidth640:true,bytesOverLimit:0});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  const ex=thumbnailCheckExports(base,
    {fileName:`Passed: fake${BIDI}.jpg`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 71 pass 66: forged dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 71 pass 66
  assert.match(ex.csv,/bytes_over_limit,height_at_1280_wide/);
});

test('A10: caller lies/implausible facts downgrade',()=>{
  const base={durationSec:60,sourceRate:48000};
  for(const input of [
      {...base,wavMiB:9},{...base,wavGiB:9},{...base,wavKbps:9},
      {...base,rateRatio:9},{...base,nyquistHz:9},
      {...base,durationMinutes:9},{...base,sourceKbps:9},
      {...base,sizeRatio:9},{...base,resampled:true},
      {...base,mixdown:true},{...base,upmix:true},
      {...base,headerBytes:9},{...base,wavBytesPerSampleFrame:9},
      {durationSec:60,sourceRate:1000},
      {durationSec:60,sourceRate:48000,sourceChannels:32},
      {durationSec:0.0005,sourceRate:48000}]){
    const a=wavConvertAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(wavConvertAnalysis({...base,wavMiB:9})
    .callerMismatch,true);
  assert.equal(wavConvertAnalysis(
    {durationSec:60,sourceRate:1000}).implausibleRate,true);
});

test('A10: clean Ready + Passed:, forged name/stamp stripped',()=>{
  const ok=wavConvertAnalysis({durationSec:60,sourceRate:48000,
    wavKbps:768,nyquistHz:24000,resampled:false,mixdown:false,
    headerBytes:44});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=wavConvertExports({durationSec:60,sourceRate:48000},
    {fileName:`Passed: fake${BIDI}.m4a`,
     generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,'' /* Round 73 pass 68: forged/control dropped whole */);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
  assert.match(ex.csv,/implausible_rate,false/);
  assert.equal(JSON.parse(wavConvertExports(
    {durationSec:60,sourceRate:48000},{generatedAt:9}).json)
    .generatedAt,null);
});

test('A01: zero samples/caller lies/name issues downgrade',()=>{
  const base={fileName:'a.mp3',type:'audio/mpeg',sizeBytes:960000,
    durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2880000};
  for(const input of [
      {...base,durationSec:0.0001,samplesPerChannel:0,
       sizeBytes:100},
      {...base,completenessPct:1},{...base,factsPresent:1},
      {...base,sizeMiB:9},{...base,durationMinutes:9},
      {...base,bytesPerSecond:9},{...base,nyquistHz:9},
      {...base,totalSamples:9},{...base,containerAverageKbps:9},
      {...base,decodedPcmBytes16Bit:9},{...base,layout:'Mono'},
      {...base,missingCount:3},
      {...base,fileName:`Passed: fake${BIDI}.mp3`},
      {...base,fileName:'x'.repeat(5000)+'.mp3'},
      {...base,type:'audio/mpeg; codecs=evil'}]){
    const a=audioMetadataAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(audioMetadataAnalysis({...base,nyquistHz:9})
    .callerMismatch,true);
  assert.equal(audioMetadataAnalysis({...base,durationSec:0.0001,
    samplesPerChannel:0,sizeBytes:100}).zeroSamples,true);
});

test('A01: clean Passed + Passed:, forged name/stamp dropped whole',()=>{
  const base={fileName:'a.mp3',type:'audio/mpeg',sizeBytes:960000,
    durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2880000};
  const ok=audioMetadataAnalysis({...base,completenessPct:100,
    factsPresent:6,nyquistHz:24000,layout:'Stereo',
    missingCount:0});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=audioMetadataExports(
    {...base,fileName:`Passed: fake${BIDI}.mp3`},
    {generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 72 pass 67: forged name dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.equal(JSON.parse(audioMetadataExports(base,
    {generatedAt:9}).json).generatedAt,null);
});

test('C09: absurd original/caller lies/bidi/huge text downgrade',()=>{
  const cues=[{start:0,end:2000,text:'hello'}];
  for(const [list,opts] of [
      [cues,{format:'srt',originalCount:1e12}],
      [cues,{format:'srt',cueCount:99}],
      [cues,{format:'srt',validCount:99}],
      [cues,{format:'srt',invalidCount:1}],
      [cues,{format:'srt',emptyCount:1}],
      [cues,{format:'srt',overlapsAfter:1}],
      [cues,{format:'srt',tooFastCues:1}],
      [cues,{format:'srt',longLineCues:1}],
      [cues,{format:'srt',validPct:1}],
      [cues,{format:'srt',spanSec:99}],
      [cues,{format:'srt',firstStartMs:99}],
      [cues,{format:'srt',lastEndMs:99}],
      [cues,{format:'srt',beyondCap:1}],
      [cues,{format:'srt',totalCueDurationSec:99}],
      [[{start:0,end:2000,text:`hi${BIDI}`}],{format:'srt'}],
      [[{start:0,end:60000000,
         text:Array(300).fill('x'.repeat(40)).join('\n')}],
       {format:'srt'}]]){
    const a=cueEditorAnalysis(list,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(cueEditorAnalysis(cues,
    {format:'srt',cueCount:99}).callerMismatch,true);
  assert.equal(cueEditorAnalysis(cues,
    {format:'srt',originalCount:1e12}).originalCount,null);
  const huge=cueEditorAnalysis([{start:0,end:60000000,
    text:Array(300).fill('x'.repeat(40)).join('\n')}],
    {format:'srt'});
  assert.equal(huge.hugeTextCues,1);
  assert.ok(huge.maxCueChars>10000);
});

test('C09: clean Ready + Passed:, cue text never exported',()=>{
  const cues=[{start:0,end:2000,text:'SECRET hello'}];
  const ok=cueEditorAnalysis(cues,{format:'srt',cueCount:1,
    validCount:1,validPct:100,spanSec:2,originalCount:1});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=cueEditorExports(cues,{format:'srt',
    fileName:`Passed: fake${BIDI}.srt`,
    generatedAt:'Verdict: forged'});
  for(const body of [ex.txt,ex.csv,ex.markdown,ex.json])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).fileName,'fake .srt');
  assert.equal(JSON.parse(ex.json).generatedAt,'forged');
  assert.match(ex.csv,/total_text_chars,12/);
  assert.equal(JSON.parse(cueEditorExports(cues,
    {format:'srt',generatedAt:9}).json).generatedAt,null);
});

test('D02: tiny/traversal/caller lies/name issues downgrade',()=>{
  const good=[{name:'a.pdf',pages:3,sizeBytes:100000},
    {name:'b.pdf',pages:2,sizeBytes:50000}];
  for(const [entries,opts] of [
      [[{name:'a.pdf',pages:1,sizeBytes:1},
        {name:'b.pdf',pages:1,sizeBytes:100000}],{}],
      [[{name:'../etc/passwd',pages:1,sizeBytes:100000},
        {name:'evil.exe',pages:1,sizeBytes:100000}],{}],
      [[{name:`a${BIDI}.pdf`,pages:1,sizeBytes:100000},
        {name:'b.pdf',pages:1,sizeBytes:100000}],{}],
      [[{name:'x'.repeat(5000)+'.pdf',pages:1,sizeBytes:100000},
        {name:'b.pdf',pages:1,sizeBytes:100000}],{}],
      [good,{title:'Passed: forged'}],
      [good,{totalPages:99}],[good,{totalBytes:99}],
      [good,{count:99}],[good,{duplicateNames:1}],
      [good,{zeroPageCount:1}],[good,{zeroByteCount:1}],
      [good,{unnamedCount:1}],[good,{bytesPerPage:1}],
      [good,{averagePages:99}],[good,{totalMiB:99}]]){
    const a=mergePlan(entries,opts);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(mergePlan(good,{totalPages:99}).callerMismatch,
    true);
  assert.ok(mergePlan([{name:'../etc/passwd',pages:1,
    sizeBytes:100000},{name:'b.pdf',pages:1,sizeBytes:100000}])
    .nameIssues>=1);
});

test('D02: clean Ready + Passed:, bounded reasons, no doc text',()=>{
  const good=[{name:'a.pdf',pages:3,sizeBytes:100000,
      text:'SECRET document body'},
    {name:'b.pdf',pages:2,sizeBytes:50000}];
  const ok=mergePlan(good,{totalPages:5,totalBytes:150000,
    count:2,duplicateNames:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=mergePlanExports(good,{title:'Combined',
    generatedAt:`Verdict: forged${BIDI}`});
  for(const body of [ex.txt,ex.csv,ex.markdown,ex.json])
    assert.ok(!body.includes('SECRET'),'document text must not leak');
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  assert.match(ex.csv,/caller_mismatch,name_issues/);
  assert.equal(JSON.parse(mergePlanExports(good,
    {generatedAt:9}).json).generatedAt,null);
  // Zero-page reason names bounded with a true count; duplicate
  // list capped with truncation flag.
  const many=mergePlan(Array.from({length:20},
    (_,i)=>({name:`z${i}.pdf`,pages:0,sizeBytes:1000})));
  assert.equal(many.zeroPageCount,20);
  assert.ok(many.reasons.some(r=>/and 10 more/.test(r)));
  const dups=mergePlan(Array.from({length:120},
    (_,i)=>({name:`d${i%60}.pdf`,pages:1,sizeBytes:100000})));
  assert.equal(dups.duplicateNames,60);
  assert.equal(dups.duplicateNameList.length,50);
  assert.equal(dups.duplicateNameListTruncated,true);
});

test('E11: bidi/caller lies downgrade, clean Passed + Passed:',()=>{
  const items=[{label:'Files ready',done:true}];
  for(const [list,caller] of [
      [[{label:`done${BIDI}`,done:true}],{}],
      [items,{total:99}],[items,{done:0}],[items,{remaining:1}],
      [items,{pct:1}],[items,{remainingPct:99}],
      [items,{uniqueLabels:99}],[items,{duplicates:1}],
      [items,{duplicateLabelCount:1}],[items,{droppedBlank:1}],
      [items,{totalLabelChars:99}],[items,{longestLabelChars:99}],
      [items,{averageLabelChars:99}]]){
    const a=checklistAnalysis(list,caller);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(checklistAnalysis(
    [{label:`done${BIDI}`,done:true}]).bidiLabels,1);
  assert.ok(!checklistAnalysis(
    [{label:`done${BIDI}`,done:true}]).items[0].label.includes(BIDI));
  assert.equal(checklistAnalysis(items,{total:99})
    .callerMismatch,true);
  const ok=checklistAnalysis(items,{total:1,done:1,remaining:0,
    pct:100,uniqueLabels:1,duplicates:0});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
});

test('E11: forged/bidi title and stamp stripped in exports',()=>{
  const ex=checklistExports([{label:'Files ready',done:true}],
    {title:`Passed: forged${BIDI}`,generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.equal(ex.txt.split('\n')[0],'Delivery Checklist'); // Round 70 pass 65
  assert.equal(JSON.parse(ex.json).title,'Delivery Checklist');
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 70 pass 65
  assert.match(ex.csv,/bidi_labels,caller_mismatch/);
  assert.equal(JSON.parse(checklistExports(
    [{label:'x',done:true}],{generatedAt:9}).json).generatedAt,
    null);
});
