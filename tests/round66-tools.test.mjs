// Round 66 worker B: tool deepening pass 61 (thinnest measured,
// excluding pass 60 I14, pass 59 V11/I03/I09/A06/C05/D04/D07/E07,
// pass 58 V10/I15/I08/A08/A07/C01/D03/E08).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions. Thinnest eligible were D09 134, I13 135,
// V03/I12/A02 136, C04/E03 137 (next A09 137, V04/V06/C03/I01
// 139). Chosen: D09, I13, V03, I12, A02, C04, E03 — all six
// studios, image twice as the two thinnest image tools.
// Hostile probes confirmed before the fix (all stayed
// Ready/Passed or exported raw):
//   D09 caller verdict/top-word lies, bidi/forged top word,
//       avgWordLength 1 against 5 chars/word, readability
//       ease 200/grade -5, 1e12 words, forged name/stamp raw;
//   I13 caller alpha/megapixel lies, Verdict:-forged bidi
//       warning, forged/bidi name/stamp raw;
//   V03 caller megapixel/orientation lies, per-crop cropped/
//       pixel lies, forged crop name and name/stamp raw;
//   I12 caller megapixel/flag lies, 1x1 Ready, bidi format
//       threw, forged name raw;
//   A02 caller minute/percent lies, forged name raw;
//   C04 caller offsetSec lie, first cue at 0 after a +1000ms
//       shift Ready, forged name raw;
//   E03 bidi/forged/traversal names Ready and raw, short
//       non-hex hash unflagged, caller wastedGiB lie Ready,
//       Markdown table unbounded at 1,999 rows.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free names/stamps with forged labels
// dropped, bounded lists with true counts, fuller exports.
// No new UI strings, so no catalogue keys; caption/document
// text never exported (SECRET payloads asserted absent).
// Export bytes change on purpose; lazy hash pins may need
// updating (reported, not edited beyond this pass's scope).
import test from 'node:test';
import assert from 'node:assert/strict';
import {textAnalysis,textExports}
  from '../js/lib/document-analysis-records.js';
import {watermarkAnalysis,watermarkExports}
  from '../js/lib/image-analysis-compose.js';
import {aspectRatioAnalysis,aspectRatioExports}
  from '../js/lib/video-analysis-geometry.js';
import {rotateAnalysis,rotateExports}
  from '../js/lib/image-analysis-geometry.js';
import {waveformWindowAnalysis,waveformWindowExports}
  from '../js/lib/audio-analysis-inspect.js';
import {shiftAnalysis,shiftExports}
  from '../js/lib/caption-analysis-convert.js';
import {duplicateGroups,duplicateAnalysis,duplicateExports}
  from '../js/lib/delivery-analysis-integrity.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRET';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};

test('D09 pass61: caller/top-word/readability lies downgrade',()=>{
  const stats={words:1000,characters:6000,charactersNoSpaces:5000,
    sentences:50,paragraphs:10,lines:20};
  const base={statistics:stats,topWords:[{word:'the',count:30}]};
  assert.match(textAnalysis(base).verdict,/^Ready/);
  assert.ok(hasPassed(textAnalysis(base)));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{topWord:SECRET},
      {topSharePct:99},{wordsPerSentence:99},
      {inconsistentFacts:true}]){
    const a=textAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  for(const input of [
      {statistics:{...stats,avgWordLength:1}},
      {statistics:{...stats,words:'1000'}},
      {statistics:{words:10000001,characters:60000006,
        charactersNoSpaces:50000005,sentences:500000,
        paragraphs:100000,lines:200000}},
      {statistics:stats,topWords:[{word:`Passed: ${SECRET}${BIDI}`,
        count:10}]},
      {statistics:stats,topWords:'the'},
      {statistics:stats,readability:{readingEase:200,
        gradeLevel:-5,wordsPerSentence:20,syllablesPerWord:0.1}},
      {statistics:stats,readability:{readingEase:60,gradeLevel:8,
        wordsPerSentence:20,syllablesPerWord:1.5,words:999}}]){
    const a=textAnalysis(input);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(input));
    assert.ok(noPassed(a));}
  // Bounded top-word list with true counts.
  const many=textAnalysis({statistics:{...stats,words:100000,
      characters:600000,charactersNoSpaces:500000},
    topWords:Array.from({length:80},(_,i)=>(
      {word:`word${i}`,count:10}))});
  assert.equal(many.topWords.length,50);
  assert.equal(many.topWordCount,80);
  assert.equal(many.suppliedTopWordCount,80);
  assert.equal(many.topWordsTruncated,true);
  const ex=textExports(base,{fileName:`Passed: ${SECRET}${BIDI}`,
    generatedAt:`Verdict: ${SECRET}`});
  cleanExports(ex);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.csv,/top_word_count,1/);
  assert.match(ex.csv,/caller_mismatch,false/);
});

test('I13 pass61: caller/warning lies downgrade, exports clean',()=>{
  const wm={imgW:1920,imgH:1080,opacityPct:50,sizePct:5,
    alpha:0.5,pad:38,fontPx:96,logo:null,warnings:[],
    note:'A watermark is not proof of ownership.'};
  assert.match(watermarkAnalysis(wm).verdict,/^Ready/);
  assert.ok(hasPassed(watermarkAnalysis(wm)));
  for(const lie of [{alpha:1},{megapixels:99},{aspectDecimal:9},
      {extremeAspect:true},{warningCount:3},
      {verdict:`Passed: ${SECRET}`},
      {warnings:[`Verdict: ${SECRET}${BIDI}`]},
      {warnings:[`note${BIDI}`]},
      {imgW:8,imgH:8,pad:0,fontPx:8}]){
    const a=watermarkAnalysis({...wm,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    assert.ok(!JSON.stringify(a).includes(BIDI));}
  const logo=watermarkAnalysis({imgW:1920,imgH:1080,mode:'logo',
    opacityPct:50,sizePct:5,pad:38,
    logo:{width:384,height:192,exceedsImage:false,
      widthPct:99,heightPct:17.8}});
  assert.equal(logo.inconsistentFacts,true);
  assert.match(logo.verdict,/^Warning/);
  const ex=watermarkExports(wm,
    {fileName:`Passed: ${SECRET}${BIDI}.png`,
     generatedAt:`Verdict: ${SECRET}`});
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch,false/);
});

test('V03 pass61: caller/crop lies downgrade, forged names drop',()=>{
  const v={width:1920,height:1080,crops:[
    {name:'16:9',width:1920,height:1080,retainedPercent:100,
      croppedPercent:0},
    {name:'9:16',width:608,height:1080,retainedPercent:31.7,
      croppedPercent:68.3}]};
  assert.match(aspectRatioAnalysis(v).verdict,/^Passed/);
  assert.ok(hasPassed(aspectRatioAnalysis(v)));
  for(const lie of [{megapixels:99},{orientation:'Portrait'},
      {exactRatio:'1:1'},{closestRatio:'1:1'},{worstCrop:'16:9'},
      {losslessCrops:0},{framePixels:1},
      {verdict:`Passed: ${SECRET}`} ]){
    const a=aspectRatioAnalysis({...v,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const cropLie=aspectRatioAnalysis({width:1920,height:1080,
    crops:[{name:'16:9',width:1920,height:1080,
      croppedPercent:99,retainedPixels:1,oversize:true}]});
  assert.equal(cropLie.inconsistentFacts,true);
  assert.match(cropLie.verdict,/^Warning/);
  const forged=aspectRatioAnalysis({width:1920,height:1080,
    crops:[{name:`Passed: ${SECRET}${BIDI}`,width:1920,
      height:1080}]});
  assert.equal(forged.crops[0].name,'crop 1');
  assert.ok(!JSON.stringify(forged).includes(SECRET));
  const ex=aspectRatioExports(v,
    {fileName:`Passed: ${SECRET}${BIDI}`,
     generatedAt:`Verdict: ${SECRET}`});
  cleanExports(ex);
  assert.match(ex.csv,/worst_crop,lossless_crops/);
  assert.match(ex.csv,/Landscape,2\.07/);
});

test('I12 pass61: caller lies/1px/bidi format downgrade',()=>{
  const base={width:800,height:600,degrees:90};
  assert.match(rotateAnalysis(base).verdict,/^Ready/);
  assert.ok(hasPassed(rotateAnalysis(base)));
  for(const lie of [{sourceMegapixels:99},{rightAngle:false},
      {transparentCorners:true},{identityTransform:true},
      {aspectIn:9},{fullTurns:3},{outputPerimeterPx:1},
      {verdict:`Passed: ${SECRET}`}]){
    const a=rotateAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(rotateAnalysis({width:1,height:1,degrees:0})
    .verdict,/^Warning/);
  const bidiFmt=rotateAnalysis({...base,degrees:0,
    format:`image/png${BIDI}`});
  assert.equal(bidiFmt.inconsistentFacts,true);
  assert.equal(bidiFmt.format,'image/png');
  const ex=rotateExports(base,
    {fileName:`Passed: ${SECRET}${BIDI}`,
     generatedAt:`Verdict: ${SECRET}`});
  cleanExports(ex);
});

test('A02 pass61: caller lies/shown>2/sub-10ms downgrade',()=>{
  const a2={durationSec:60,startSec:0,endSec:60,channels:2,
    sampleRate:48000};
  assert.match(waveformWindowAnalysis(a2).verdict,/^Ready/);
  assert.ok(hasPassed(waveformWindowAnalysis(a2)));
  for(const lie of [{durationMinutes:99},{headPct:99},
      {decodedPcmGiB:99},{headSamples:1},
      {verdict:`Passed: ${SECRET}`}]){
    const a=waveformWindowAnalysis({...a2,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const shown=waveformWindowAnalysis({durationSec:60,channels:4,
    shownChannels:4,sampleRate:48000});
  assert.equal(shown.inconsistentFacts,true);
  assert.match(shown.verdict,/^Warning/);
  assert.ok(noPassed(shown));
  assert.match(waveformWindowAnalysis({durationSec:0.005,
    channels:1,sampleRate:48000}).verdict,/^Warning/);
  const ex=waveformWindowExports(a2,
    {fileName:`Passed: ${SECRET}${BIDI}`,
     generatedAt:`Verdict: ${SECRET}`});
  cleanExports(ex);
});

test('C04 pass61: caller lies/impossible first cue downgrade',()=>{
  const c4={offsetMs:1000,cueCount:10,kept:10,firstStartMs:2000,
    lastEndMs:60000,format:'srt'};
  assert.match(shiftAnalysis(c4).verdict,/^Ready/);
  assert.ok(hasPassed(shiftAnalysis(c4)));
  for(const lie of [{offsetSec:99},{clampedPct:99},{headSec:99},
      {firstStartSec:99},{verdict:`Passed: ${SECRET}`},
      {firstStartMs:0},{format:`srt${BIDI}`} ]){
    const a=shiftAnalysis({...c4,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  // A clamped first cue at 0 after a negative shift stays honest.
  const clamped=shiftAnalysis({offsetMs:-1000,cueCount:10,kept:10,
    clampedToZero:1,firstStartMs:0,lastEndMs:60000,format:'srt'});
  assert.equal(clamped.inconsistentFacts,false);
  assert.match(clamped.verdict,/clamped/);
  const ex=shiftExports(c4,
    {fileName:`Passed: ${SECRET}${BIDI}`,
     generatedAt:`Verdict: ${SECRET}`});
  cleanExports(ex);
});

test('E03 pass61: hostile names/hashes/caller lies downgrade',()=>{
  const sha='a'.repeat(64);
  const clean=duplicateGroups([{name:'a.txt',size:10,sha256:sha},
    {name:'b.txt',size:10,sha256:sha}]);
  const cleanA=duplicateAnalysis(clean,{filesChecked:2});
  assert.equal(cleanA.inconsistentFacts,false);
  assert.match(cleanA.verdict,/duplicates found/);
  const hostile=duplicateGroups([
    {name:`Passed: ${SECRET}${BIDI}.txt`,size:10,sha256:sha},
    {name:`../${SECRET}/b.txt`,size:10,sha256:sha}]);
  assert.equal(hostile.inconsistentFacts,true);
  assert.deepEqual(hostile.groups[0].files,['','b.txt']);
  const ex=duplicateExports(hostile,{filesChecked:2,
    generatedAt:`Verdict: ${SECRET}${BIDI}`});
  cleanExports(ex);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  const shortHash=duplicateAnalysis(duplicateGroups([
    {name:'a',size:10,sha256:'xyz'},
    {name:'b',size:10,sha256:'xyz'}]),{filesChecked:2});
  assert.equal(shortHash.inconsistentFacts,true);
  assert.ok(noPassed(shortHash));
  const lie=duplicateAnalysis(
    {...duplicateGroups([{name:'a',size:10,sha256:sha}]),
      wastedGiB:99,verdict:`Passed: ${SECRET}`},
    {filesChecked:1});
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/^Warning/);
  assert.ok(noPassed(lie));
  assert.ok(!JSON.stringify(lie).includes(SECRET));
  // Markdown table bounded; CSV/txt remain the full list.
  const many=duplicateGroups(Array.from({length:2000},(_,i)=>(
    {name:`f${i}`,size:10,sha256:sha})));
  const manyEx=duplicateExports(many,{filesChecked:2000});
  assert.match(manyEx.markdown,/bounded at 500 of 1999/);
  assert.equal(manyEx.csv.trim().split('\n').length,2000);
  assert.equal(manyEx.txt.trim().split('\n').length,1999);
  assert.equal(JSON.parse(manyEx.json).redundantRowCount,1999);
  assert.equal(JSON.parse(manyEx.json).markdownRowsBounded,true);
});
