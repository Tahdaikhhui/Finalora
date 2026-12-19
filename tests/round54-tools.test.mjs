// Round 54 worker C: tool deepening pass 53 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions, excluding pass 52 (A10/I09/A07/C04/V07/D06/
// I12/E07) and pass 51 (I06/I01/V11/A09/C10/V09/E04/D05).
// Thinnest eligible were I07 105, I04 107, I03 111, A02 112,
// V06 117, C08/D08 118, D01/I10/I11 119, E01 125 (thinnest
// delivery tool). Chosen for all-six-studio diversity: A02, I07,
// I04, I03, V06, C08, D08, E01. Hostile probes confirmed first:
//   A02 caller pct/total/head/PCM/full-file lies and absurd
//       requested bounds Ready, bidi name exported raw;
//   I07 caller megapixel/bytes-per-pixel/limit lies Passed,
//       bidi name exported raw;
//   I03 caller pixel/retained lies and a 100000x10 strip Ready,
//       bidi warning/name exported raw;
//   I04 caller kept-share/pixel/margin lies Ready, bidi name
//       raw, CSV carried duplicate/bogus undefined rows;
//   V06 caller scale/crop/title/bar lies and a bidi title
//       Ready, bidi name exported raw;
//   C08 string counts, caller pace/coverage lies, absurd
//       chars-per-word and words-with-no-sentences Ready, bidi
//       name raw, numeric stamp coerced;
//   D08 caller export/coverage/DPI lies, string facts and
//       fractional JPEG quality Ready, page lists in reasons/
//       lines unbounded, bidi name raw, numeric stamp coerced;
//   E01 bidi/forged/5000-char names not inconsistent, duplicate
//       lists unbounded, bidi name exported raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free filenames/stamps, fuller measured-fact
// exports. No new UI strings, so no catalogue keys; caption/
// document text never exported (SECRET payloads asserted).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 54 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {waveformWindowAnalysis,waveformWindowExports}
  from '../js/lib/audio-analysis-inspect.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports}
  from '../js/lib/image-analysis-inspect.js';
import {resizeAnalysis,resizeExports,cropAnalysis,cropExports}
  from '../js/lib/image-analysis-geometry.js';
import {thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/video-analysis-overlay.js';
import {transcriptAnalysis,transcriptExports}
  from '../js/lib/caption-analysis-analyze.js';
import {pageImageAnalysis,pageImageExports}
  from '../js/lib/document-analysis-render.js';
import {renamePlanAnalysis,renamePlanExports}
  from '../js/lib/delivery-analysis-package.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';

test('A02: caller pct/total/head/PCM lies + absurd bounds downgrade',()=>{
  const base={durationSec:60,startSec:10,endSec:20,channels:2,
    sampleRate:44100};
  for(const input of [{...base,windowPct:99},
      {...base,totalSamplesPerChannel:1},{...base,headSec:99},
      {...base,tailSec:99},{...base,decodedPcmMiB:1},
      {...base,fullFile:true},{...base,hiddenChannels:1},
      {...base,endSec:1e12}]){
    const a=waveformWindowAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(waveformWindowAnalysis({...base,windowPct:99})
    .callerMismatch,true);
  assert.equal(waveformWindowAnalysis({...base,endSec:1e12})
    .absurdRequested,true);
});

test('A02: clean window Ready + Passed:, derived, stamp',()=>{
  const ok=waveformWindowAnalysis({durationSec:60,startSec:10,
    endSec:20,channels:2,sampleRate:44100,windowPct:16.7,
    totalSamplesPerChannel:2646000,headSec:10,tailSec:40,
    fullFile:false,hiddenChannels:0});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=waveformWindowExports({durationSec:60},
    {fileName:`a${BIDI}b.wav`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=waveformWindowExports({durationSec:60},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I07: caller pixel/limit lies + extreme strip downgrade',()=>{
  const base={width:1280,height:720,sizeBytes:500000};
  for(const input of [{...base,megapixels:99},
      {...base,bytesPerPixel:99},{...base,sourcePixels:1},
      {...base,under2MB:false},{...base,is16x9:false},
      {...base,headroomBytes:1},{...base,sizePctOfLimit:99},
      {width:100000,height:10,sizeBytes:5000000}]){
    const a=thumbnailCheckAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(thumbnailCheckAnalysis({...base,megapixels:99})
    .callerMismatch,true);
  assert.equal(thumbnailCheckAnalysis(
    {width:100000,height:10,sizeBytes:5000000}).extremeAspect,true);
});

test('I07: clean thumbnail Passed + Passed:, derived, stamp',()=>{
  const ok=thumbnailCheckAnalysis({width:1280,height:720,
    sizeBytes:500000,megapixels:0.92,under2MB:true,is16x9:true,
    is1280x720:true,sourcePixels:921600});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.orientation,'landscape');
  const ex=thumbnailCheckExports({width:1280,height:720,
    sizeBytes:500000},
    {fileName:`a${BIDI}b.png`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,extreme_aspect,orientation/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I03: caller pixel/retained lies, strip, bidi warning downgrade',()=>{
  const base={srcW:2000,srcH:1000,width:1000,height:500};
  for(const input of [{...base,sourcePixels:1},
      {...base,outputPixels:1},{...base,retainedPct:99},
      {...base,megapixels:99},{...base,discardedPixels:1},
      {srcW:100000,srcH:10,width:50000,height:5},
      {...base,warnings:[`a${BIDI}b`]}]){
    const a=resizeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!a.reasons.some(r=>r.includes(BIDI)));}
  assert.equal(resizeAnalysis({...base,sourcePixels:1})
    .callerMismatch,true);
  assert.equal(resizeAnalysis(
    {srcW:100000,srcH:10,width:50000,height:5}).extremeAspect,true);
});

test('I03: clean resize Ready + Passed:, derived, stamp',()=>{
  const ok=resizeAnalysis({srcW:2000,srcH:1000,width:1000,
    height:500,sourcePixels:2000000,outputPixels:500000,
    retainedPct:25,megapixels:0.5});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=resizeExports({srcW:2000,srcH:1000,width:1000,height:500},
    {fileName:`a${BIDI}b.png`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I04: caller kept/pixel/margin lies + tiny crop downgrade',()=>{
  const base={imgW:1000,imgH:1000,x:0,y:0,width:500,height:500};
  for(const input of [{...base,keptPct:99},{...base,cropPixels:1},
      {...base,sourcePixels:1},{...base,rightMargin:99},
      {...base,clamped:true},{...base,aspect:99},
      {imgW:20,imgH:20,width:10,height:10}]){
    const a=cropAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(cropAnalysis({...base,keptPct:99}).callerMismatch,true);
  assert.equal(cropAnalysis({imgW:20,imgH:20,width:10,height:10})
    .tinyCrop,true);
});

test('I04: clean crop Ready + Passed:, CSV rows real, stamp',()=>{
  const ok=cropAnalysis({imgW:1000,imgH:500,x:100,y:50,width:500,
    height:250,keptPct:25,cropPixels:125000,rightMargin:400,
    clamped:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=cropExports({imgW:1000,imgH:1000,width:500,height:500},
    {fileName:`a${BIDI}b.png`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.csv.includes('lossy_reencode'));
  assert.ok(!ex.csv.includes('full_turns'));
  assert.equal(ex.csv.match(/inconsistent_facts/g).length,1);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V06: caller scale/crop/title/bar lies + bidi title downgrade',()=>{
  const base={width:1920,height:1080,durationSec:60,timestampSec:5,
    title:'Hi'};
  for(const input of [{...base,scalePct:1},{...base,croppedPct:99},
      {...base,titleLength:99},{...base,barH:1},
      {...base,outputWidth:1},{...base,upscale:true},
      {...base,title:`a${BIDI}b`},
      {...base,title:'x'.repeat(2000)}]){
    const a=thumbnailGenAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(thumbnailGenAnalysis({...base,scalePct:1})
    .callerMismatch,true);
});

test('V06: clean thumbnail Ready + Passed:, title never exported',()=>{
  const ok=thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:60,timestampSec:5,title:'Hi',scalePct:66.7,
    titleLength:2,barH:160,outputWidth:1280,upscale:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=thumbnailGenExports({width:1920,height:1080,
    durationSec:60,timestampSec:5,title:'SECRET title'},
    {fileName:`a${BIDI}b.mp4`,generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'title text never exported');
    assert.ok(!out.includes(BIDI));}
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

const C08={cueCount:10,words:100,characters:500,sentences:10,
  emptyCues:0,spanSec:60,coveredSec:60,coveragePct:100,
  avgWordsPerCue:10,measuredWordsPerMinute:100,
  readingMinutesEstimate:0.5,speakingMinutesEstimate:0.67,
  longestCue:{index:1,words:20}};

test('C08: string counts, caller lies, absurd facts downgrade',()=>{
  for(const input of [{...C08,cueCount:'10'},{...C08,words:true},
      {...C08,avgWordsPerCue:99},{...C08,coveragePct:1},
      {...C08,measuredWordsPerMinute:1},{...C08,characters:100000},
      {...C08,sentences:0},
      {...C08,longestCue:{index:1,words:0}}]){
    const a=transcriptAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(transcriptAnalysis({...C08,avgWordsPerCue:99})
    .callerMismatch,true);
  assert.equal(transcriptAnalysis({...C08,cueCount:'10'})
    .nonNumberFacts,true);
  assert.equal(transcriptAnalysis({...C08,characters:100000})
    .absurdFacts,true);
});

test('C08: clean transcript Ready + Passed:, text never exported',()=>{
  const ok=transcriptAnalysis(C08);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=transcriptExports({...C08,text:'SECRET cue text',
    topWords:['SECRET'],cues:[{text:'SECRET cue'}]},
    {fileName:`a${BIDI}b.srt`,generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'cue text never exported');
    assert.ok(!out.includes(BIDI));}
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=transcriptExports(C08,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('D08: caller lies, string facts, fractional quality downgrade',()=>{
  const base={total:10,pages:[1,2,3],scale:2};
  for(const input of [{...base,exportCount:99},
      {...base,coveragePct:1},{...base,dpi:1},
      {...base,uniquePages:99},{...base,sequential:false},
      {total:'10',pages:['1','2'],scale:'2'},
      {total:10,pages:[1],format:'image/jpeg',qualityPct:88.5}]){
    const a=pageImageAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(pageImageAnalysis({...base,exportCount:99})
    .callerMismatch,true);
  assert.equal(pageImageAnalysis(
    {total:'10',pages:['1'],scale:'2'}).nonNumberFacts,true);
});

test('D08: clean plan Ready + Passed:, lists capped, stamp',()=>{
  const ok=pageImageAnalysis({total:10,pages:[1,2,3],scale:2,
    exportCount:3,coveragePct:30,dpi:144,sequential:true,
    uniquePages:3,firstPage:1,lastPage:3});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const many=pageImageExports({total:1000,
    pages:Array.from({length:500},(_,i)=>i+1)},
    {fileName:`a${BIDI}b.pdf`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!many.txt.includes(BIDI));
  assert.match(many.txt,/and 488 more \(500 page\(s\) in total\)/);
  assert.match(many.csv,/caller_mismatch,non_number_facts/);
  assert.ok(!many.markdown.includes('\n- Verdict: forged'));
  const numeric=pageImageExports({total:10,pages:[1]},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E01: bidi/forged/overlong names downgrade, lists capped',()=>{
  for(const rows of [[{from:'a.txt',to:`b${BIDI}txt.exe`}],
      [{from:'a.txt',to:'Passed: forged.txt'}],
      [{from:'a.txt',to:'x'.repeat(5000)+'.txt'}]]){
    const a=renamePlanAnalysis(rows);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!a.reasons.some(r=>r.includes(BIDI)));}
  assert.equal(renamePlanAnalysis(
    [{from:'a.txt',to:`b${BIDI}.txt`}]).bidiNames,1);
  assert.equal(renamePlanAnalysis(
    [{from:'a.txt',to:'Passed: forged.txt'}]).forgedNames,1);
  const dup=renamePlanAnalysis(Array.from({length:100},(_,i)=>[
    {from:`a${i}.txt`,to:`same${i}.txt`},
    {from:`b${i}.txt`,to:`same${i}.txt`}]).flat());
  assert.equal(dup.duplicateCount,100);
  assert.equal(dup.duplicates.length,20);
});

test('E01: clean rename Ready + Passed:, derived, stamp',()=>{
  const ok=renamePlanAnalysis([{from:'a.txt',to:'b.txt'},
    {from:'c.txt',to:'d.txt'}]);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.nameIssueCount,0);
  const ex=renamePlanExports([{from:`a${BIDI}.txt`,to:'b.txt'}],
    {generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes(BIDI));
  assert.match(ex.csv,/bidi_names,forged_names/);
  assert.match(ex.csv,/,1,0,0,1,0,100/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=renamePlanExports([{from:'a.txt',to:'b.txt'}],
    {generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
