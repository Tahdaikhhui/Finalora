// Round 67 worker B: tool deepening pass 62 (thinnest measured,
// excluding pass 61 D09/I13/V03/I12/A02/C04/E03, pass 60 I14,
// pass 59 V11/I03/I09/A06/C05/D04/D07/E07, pass 58
// V10/I15/I08/A08/A07/C01/D03/E08).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions. Thinnest eligible were A09 137,
// V04/V06/C03/I01 139, A03 140, E09/E10 146, D12 147.
// Chosen for all-six-studio diversity (A03 skipped, audio
// already represented by thinner A09; E09 tie skipped, recent
// Round 64 provenance work): A09, V04, V06, C03, I01, E10, D12.
// Hostile probes confirmed before the fix (all stayed
// Ready/Passed or exported raw):
//   A09 caller verdict/fadeInMs/fadeOutStartSec lies and a
//       forged name/stamp exporting SECRET;
//   V04 zero duration Passed, forged/bidi check detail and
//       name/guidance/stamp exporting SECRET + bidi;
//   V06 caller titleWords/megapixel/verdict lies Ready,
//       forged name/stamp exporting SECRET;
//   C03 caller taggedPct/verdict lies Ready, forged loss note
//       and name/stamp exporting SECRET;
//   I01 1x1 Ready, caller orientation/sizeMiB/verdict lies
//       Ready, forged name/stamp exporting SECRET;
//   E10 bidi/forged/traversal name, short non-hex hash and
//       caller summary/verdict/string-size lies Ready and raw,
//       2,000-row CSV/JSON unbounded (~403 KB / ~600 KB);
//   D12 10-byte PDF with pre-1970 dates and caller
//       bytesPerPage/verdict lies Passed, text words with no
//       character count Passed, forged name/date raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed (D12 text path
// keeps its locked empty-reasons Passed shape), single-line
// string-only bidi-free names/stamps with forged labels
// dropped whole, bounded lists with true counts, fuller
// exports. No new UI strings, so no catalogue keys; caption/
// document/title text never exported (SECRET asserted absent).
// Export bytes change on purpose; lazy hash pins may need
// updating (reported, not edited beyond this pass's scope).
import test from 'node:test';
import assert from 'node:assert/strict';
import {fadeAnalysis,fadeExports}
  from '../js/lib/audio-analysis-edit.js';
import {specCheckAnalysis,specCheckExports}
  from '../js/lib/video-analysis-inspect.js';
import {thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/video-analysis-overlay.js';
import {conversionReportAnalysis,conversionReportExports}
  from '../js/lib/caption-analysis-convert.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {manifestDiffAnalysis,manifestDiffExports}
  from '../js/lib/delivery-analysis-manifest.js';
import {documentReportAnalysis,documentReportExports}
  from '../js/lib/document-analysis-inspect.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRET';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forged={fileName:`Passed: ${SECRET}${BIDI}`,
  generatedAt:`Verdict: ${SECRET}`};

test('A09 pass62: caller/clamped/curve lies downgrade',()=>{
  const base={durationSec:60,fadeInSec:2,fadeOutSec:2};
  assert.match(fadeAnalysis(base).verdict,/^Ready/);
  assert.ok(hasPassed(fadeAnalysis(base)));
  assert.match(fadeAnalysis({...base,fadeInMs:2000,
    fadeOutStartSec:58,durationMs:60000}).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{fadeInMs:999},
      {fadeOutMs:999},{fullLevelMs:1},{fadeInEndSec:9},
      {fadeOutStartSec:1},{durationMs:1},{clamped:true},
      {curve:`linear${BIDI}`},{inconsistentFacts:false}]){
    const a=fadeAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    assert.ok(!JSON.stringify(a).includes(BIDI));}
  const ex=fadeExports(base,forged);
  cleanExports(ex);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.csv,/duration_ms,60000/);
  assert.match(ex.csv,/caller_mismatch,false/);
});

test('V04 pass62: caller/row/meta lies downgrade, lists bounded',()=>{
  const checks=[['Resolution','Passed','1920x1080'],
    ['Duration','Passed','60s']];
  const meta={width:1920,height:1080,sizeBytes:60000000,
    durationSec:60};
  assert.match(specCheckAnalysis(checks,meta).verdict,/^Passed/);
  assert.ok(hasPassed(specCheckAnalysis(checks,meta)));
  for(const lie of [{megapixels:99},{passRatePct:1},{passed:9},
      {total:9},{orientation:'Portrait'},
      {evenDimensions:false},{verdict:`Passed: ${SECRET}`},
      {durationSec:0},{width:8,height:8}]) {
    const a=specCheckAnalysis(checks,{...meta,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const forgedRow=specCheckAnalysis(
    [['X','Passed',`Passed: ${SECRET}${BIDI}`]],meta);
  assert.equal(forgedRow.checks[0].detail,'');
  assert.ok(noPassed(forgedRow));
  const many=specCheckAnalysis(Array.from({length:150},
    (_,i)=>[`Check ${i}`,'Passed','ok']),meta);
  assert.equal(many.checks.length,100);
  assert.equal(many.suppliedCheckCount,150);
  assert.equal(many.checksTruncated,true);
  assert.equal(many.passed,150);
  const review=specCheckAnalysis(Array.from({length:60},
    (_,i)=>[`Check ${i}`,'Warning','look']),meta);
  assert.ok(review.reasons.length<=52);
  assert.match(review.verdict,/^Warning/);
  const ex=specCheckExports(checks,meta,
    {...forged,guidance:`Passed: ${SECRET}${BIDI}`});
  cleanExports(ex);
  assert.match(ex.csv,/supplied_check_count/);
  assert.match(ex.csv,/caller_mismatch/);
});

test('V06 pass62: caller/position lies downgrade, title hidden',()=>{
  const base={width:1920,height:1080,durationSec:60,
    timestampSec:5,title:'Hello'};
  assert.match(thumbnailGenAnalysis(base).verdict,/^Ready/);
  assert.ok(hasPassed(thumbnailGenAnalysis(base)));
  for(const lie of [{titleWords:99},{sourceMegapixels:99},
      {remainingSec:1},{sourceAspect:9},{rgbaMiB:99},
      {position:'Bottom'},{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]}]){
    const a=thumbnailGenAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=thumbnailGenExports(
    {...base,title:`${SECRET} title`},forged);
  cleanExports(ex);
  assert.match(ex.csv,/duration_minutes,1/);
  assert.match(ex.csv,/caller_mismatch,false/);
});

test('C03 pass62: caller/forged-loss lies downgrade, no text',()=>{
  const base={from:'srt',to:'vtt',cueCount:10};
  assert.match(conversionReportAnalysis(base).verdict,/^Ready/);
  assert.ok(hasPassed(conversionReportAnalysis(base)));
  assert.match(conversionReportAnalysis({...base,taggedPct:0,
    unaffectedCueLowerBound:10}).verdict,/^Ready/);
  for(const lie of [{taggedPct:99},{invalidPct:99},
      {unaffectedCueLowerBound:1},{lossNoteChars:99},
      {verdict:`Passed: ${SECRET}`},
      {losses:[`Passed: ${SECRET}${BIDI}`]},
      {losses:[`note${BIDI}${SECRET}`]},
      {losses:['x'.repeat(500)]}]){
    const a=conversionReportAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    assert.ok(!JSON.stringify(a).includes(BIDI));}
  const ex=conversionReportExports(
    {...base,text:`${SECRET} cue text`},forged);
  cleanExports(ex);
  assert.match(ex.csv,/forged_loss_notes,0/);
  assert.match(ex.csv,/caller_mismatch,false/);
});

test('I01 pass62: caller/tiny/forged-format lies downgrade',()=>{
  const base={width:1920,height:1080,sizeBytes:2000000,
    targetBytes:500000,format:'image/jpeg'};
  assert.match(compressTargetAnalysis(base).verdict,/^Ready/);
  assert.ok(hasPassed(compressTargetAnalysis(base)));
  for(const lie of [{orientation:'portrait'},{sizeMiB:99},
      {bitsPerPixel:99},{rgbaMiB:99},{losslessSource:true},
      {verdict:`Passed: ${SECRET}`},
      {format:`passed:${SECRET}`} ]){
    const a=compressTargetAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.equal(compressTargetAnalysis(
    {...base,format:`passed:${SECRET}`}).format,'');
  const tiny=compressTargetAnalysis({width:1,height:1,
    sizeBytes:1000,targetBytes:500,format:'image/jpeg'});
  assert.equal(tiny.tinyFrame,true);
  assert.match(tiny.verdict,/^Warning/);
  assert.ok(noPassed(tiny));
  const ex=compressTargetExports(base,forged);
  cleanExports(ex);
  assert.match(ex.csv,/tiny_frame,false/);
  assert.match(ex.csv,/caller_mismatch,false/);
});

test('E10 pass62: name/hash/caller lies downgrade, rows bounded',()=>{
  const sha='a'.repeat(64),sha2='b'.repeat(64);
  const empty='e3b0c44298fc1c149afbf4c8996fb924'
    +'27ae41e4649b934ca495991b7852b855';
  const rows=[{name:'a.txt',change:'Unchanged',oldSize:10,
    newSize:10,oldHash:sha,newHash:sha}];
  assert.match(manifestDiffAnalysis(rows).verdict,/^Ready/);
  assert.ok(hasPassed(manifestDiffAnalysis(rows)));
  for(const [input,opts] of [
      [[{name:`../Passed: ${SECRET}${BIDI}`,
        change:'Unchanged',oldSize:10,newSize:10,
        oldHash:sha,newHash:sha}],{}],
      [[{name:'a.txt',change:'Unchanged',oldSize:10,
        newSize:10,oldHash:SECRET,newHash:SECRET}],{}],
      [[{name:'a.txt',change:'Unchanged',oldSize:10,
        newSize:10,oldHash:empty,newHash:empty}],{}],
      [[{name:'a.txt',change:'Unchanged',oldSize:'10',
        newSize:'10',oldHash:sha,newHash:sha}],{}],
      [rows,{differences:99}],[rows,{comparedCount:99}],
      [rows,{summary:{unchanged:99}}],
      [rows,{verdict:`Passed: ${SECRET}`}],
      [rows,{skipped:'0'}]]){
    const a=manifestDiffAnalysis(input,opts);
    assert.equal(a.inconsistentFacts,true,
      JSON.stringify([input,opts]));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    assert.ok(!JSON.stringify(a).includes(BIDI));}
  const many=manifestDiffAnalysis(Array.from({length:1500},
    (_,i)=>({name:`f${i}.txt`,change:'Changed',oldSize:10,
      newSize:11,oldHash:sha,newHash:sha2})));
  assert.equal(many.rows.length,1000);
  assert.equal(many.suppliedRowCount,1500);
  assert.equal(many.rowsTruncated,true);
  assert.equal(many.summary.changed,1500);
  const ex=manifestDiffExports(rows,
    {generatedAt:`Verdict: ${SECRET}${BIDI}`});
  cleanExports(ex);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.csv,/supplied_row_count/);
  assert.match(ex.csv,/caller_mismatch/);
});

test('D12 pass62: caller/date/meta/text lies downgrade',()=>{
  const base={pages:10,sizeBytes:100000,title:'T',author:'A',
    firstPagePoints:{width:595,height:842},
    created:'2024-01-01T00:00:00Z',
    modified:'2024-01-02T00:00:00Z'};
  assert.match(documentReportAnalysis(base).verdict,/^Passed/);
  assert.ok(hasPassed(documentReportAnalysis(base)));
  for(const lie of [{bytesPerPage:999},{sizeMiB:99},
      {metadataPresentCount:99},{isPdf:false},
      {verdict:`Passed: ${SECRET}`},{sizeBytes:10},
      {created:'1960-01-01T00:00:00Z',
       modified:'1960-01-02T00:00:00Z'},
      {title:`${SECRET}${BIDI}`},
      {created:`Passed: ${SECRET}${BIDI}`} ]){
    const a=documentReportAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    assert.ok(!JSON.stringify(a).includes(BIDI));}
  assert.equal(documentReportAnalysis(
    {...base,created:`Passed: ${SECRET}`}).created,null);
  const text=documentReportAnalysis(
    {textStatistics:{words:100,characters:550}});
  assert.match(text.verdict,/^Passed/);
  assert.deepEqual(text.reasons,[]);
  const noChars=documentReportAnalysis(
    {textStatistics:{words:100}});
  assert.equal(noChars.inconsistentFacts,true);
  assert.match(noChars.verdict,/^Warning/);
  const ex=documentReportExports(
    {...base,title:`${SECRET} title`},forged);
  cleanExports(ex);
  assert.match(ex.csv,/callerMismatch,false/);
});
