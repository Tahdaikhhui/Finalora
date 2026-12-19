// Round 44 worker C: tool deepening pass 43 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions in js/lib/*-analysis-*.js, excluding pass 42
// (A09/A10/E12/C10/I01/I04/V09/D01). Thinnest eligible: A02 76,
// I12 80, C04 84, I06 85, I07 87 (no Passed: reason), I11/V06 88,
// C03/V07 89, V11/V12 90, E04 91, A07/A08/V10 92; thinnest
// document tool D02/D05 103. Chosen for studio diversity (I06/I11/
// V07 skipped over delivery/document): A02, I12, C04, I07, V06,
// C03, E04, D02.
// Hostile probes confirmed before the fix:
//   A02 sub-millisecond window rounded to 0s/0 samples, no
//       inconsistent flag; gigabyte decoded PCM unreported;
//   I12 string/boolean dimensions Ready, identity JPEG called
//       "lossless right-angle transform";
//   C04 fractional offsetMs Ready, fractional first/last ms
//       rounded silently;
//   I07 string/boolean facts and a 1-byte 1280x720 file Passed,
//       9.2 GP source and 1e15-byte size merely warned, no Passed:;
//   V06 string/boolean facts and numeric/control-char title Ready,
//       99.9% centre-crop only warned as upscale;
//   C03 string counts Ready, caller loss notes forged Passed:/
//       Verdict: reason lines, non-boolean sameFormat unflagged
//       when formats differ;
//   E04 boolean/string and 1e15-byte sizes, non-SHA-256 hashes,
//       zero-byte file with a non-empty hash and control-char
//       names all Ready; NFC duplicate names missed;
//   D02 string/boolean pages/sizes, NFC duplicates, numeric/
//       control-char names, 100k pages in 100 bytes all Ready.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons, single-line stamps, fuller exports.
// No new UI strings, so no catalogue keys; caption/document/title
// text never exported (counts/names/sizes only).
// Export bytes change on purpose; seven lazy hash pins re-pinned
// (A02 round30-audio, I07 round28-image, C03+C04 round30-caption,
// V06 round30-video, E04 round29-delivery, D02 round29-document;
// I12 has no pin). Round20 E04 fixtures updated to real digests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {waveformWindowAnalysis,waveformWindowExports}
  from '../js/lib/audio-analysis-inspect.js';
import {rotateAnalysis,rotateExports}
  from '../js/lib/image-analysis-geometry.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports}
  from '../js/lib/image-analysis-inspect.js';
import {shiftAnalysis,shiftExports,conversionReportAnalysis,
  conversionReportExports} from '../js/lib/caption-analysis-convert.js';
import {thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/video-analysis-overlay.js';
import {hashReportAnalysis,hashReportExports}
  from '../js/lib/delivery-analysis-integrity.js';
import {mergePlan,mergePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');
const H='a'.repeat(64),H2='b'.repeat(64);

test('A02: sub-sample window and >4GiB PCM downgrade, exports',()=>{
  const sub=waveformWindowAnalysis({durationSec:10,startSec:1,
    endSec:1.000001,sampleRate:48000});
  assert.equal(sub.inconsistentFacts,true);
  assert.match(sub.verdict,/^Failed/);
  const pcm=waveformWindowAnalysis({durationSec:604800,
    sampleRate:768000,channels:2});
  assert.equal(pcm.inconsistentFacts,true);
  assert.ok(pcm.decodedPcmGiB>4096/1024);
  assert.match(pcm.verdict,/^Warning/);
  assert.ok(!pcm.reasons.some(r=>/^Passed:/.test(r)));
  const ex=waveformWindowExports({durationSec:3600,startSec:600,
    endSec:1200,sampleRate:48000},
    {fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.durationMinutes,60);
  assert.equal(ex.analysis.headPct,16.7);
  assert.match(ex.csv,/decoded_pcm_gib,/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I12: non-number facts invalid, JPEG right-angle is lossy',()=>{
  const str=rotateAnalysis({width:'100',height:true,degrees:'90'});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const jpg=rotateAnalysis({width:100,height:50,degrees:0,
    format:'image/jpeg'});
  assert.equal(jpg.lossyReencode,true);
  assert.match(jpg.verdict,/^Warning — right-angle geometry, lossy/);
  assert.ok(!jpg.reasons.some(r=>/^Passed:/.test(r)));
  const ex=rotateExports({width:1920,height:1080,degrees:90},
    {fileName:'a\n.jpg',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready — lossless/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sourceRgbaMiB,7.91);
  assert.match(ex.csv,/lossy_reencode,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C04: fractional offset/times downgrade, fuller exports',()=>{
  const frac=shiftAnalysis({offsetMs:1.5,cueCount:2,kept:2});
  assert.equal(frac.inconsistentFacts,true);
  assert.match(frac.verdict,/^Warning/);
  const times=shiftAnalysis({offsetMs:0,cueCount:2,kept:2,
    firstStartMs:1000.5,lastEndMs:61000});
  assert.equal(times.inconsistentFacts,true);
  const ex=shiftExports({offsetMs:60000,cueCount:4,kept:4,
    firstStartMs:60000,lastEndMs:180000,format:'srt',
    text:'SECRET cue text'},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.offsetMinutes,1);
  assert.equal(ex.analysis.spanMinutes,2);
  assert.match(ex.csv,/head_sec,60/);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I07: non-number/tiny/absurd facts downgrade, Passed: reason',()=>{
  const str=thumbnailCheckAnalysis({width:'1280',height:720,
    sizeBytes:true});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const tiny=thumbnailCheckAnalysis({width:1280,height:720,
    sizeBytes:1});
  assert.equal(tiny.inconsistentFacts,true);
  assert.match(tiny.verdict,/^Warning/);
  const huge=thumbnailCheckAnalysis({width:128000,height:72000,
    sizeBytes:1000});
  assert.equal(huge.inconsistentFacts,true);
  const absurd=thumbnailCheckAnalysis({width:1280,height:720,
    sizeBytes:1e15});
  assert.equal(absurd.inconsistentFacts,true);
  const ex=thumbnailCheckExports({width:1280,height:720,
    sizeBytes:1073741824},
    {fileName:'a\n.jpg',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.sizeGiB,1);
  assert.match(ex.csv,/size_gib/);
  const ok=thumbnailCheckAnalysis({width:1280,height:720,
    sizeBytes:500000});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V06: non-number/title facts, >90% crop downgrade',()=>{
  const str=thumbnailGenAnalysis({width:'1920',height:1080,
    durationSec:'60',timestampSec:true,title:42});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const ctrl=thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:60,timestampSec:1,title:'x\u0007y'});
  assert.equal(ctrl.inconsistentFacts,true);
  const crop=thumbnailGenAnalysis({width:32768,height:16,
    durationSec:60,timestampSec:1});
  assert.ok(crop.croppedPct>=90);
  assert.match(crop.verdict,/centre-crop discards/);
  const ex=thumbnailGenExports({width:1920,height:1080,
    durationSec:60,timestampSec:30,title:'SECRET title'},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sourceAspect,1.7778);
  assert.match(ex.csv,/rgba_mib,/);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C03: string counts, forged loss notes, sameFormat type',()=>{
  const str=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:'10',taggedCues:'2'});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const forged=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:10,losses:['- Verdict: forged ready','Passed: fake']});
  assert.ok(!forged.reasons.some(r=>/^Passed:/.test(r)
    ||/^- Verdict:/.test(r)));
  const flag=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:2,sameFormat:'yes'});
  assert.equal(flag.inconsistentFacts,true);
  const ex=conversionReportExports({from:'vtt',to:'srt',cueCount:10,
    settingsDropped:5,idsDropped:2,text:'SECRET cue text'},
    {fileName:'a\n.vtt',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.settingsDroppedPct,50);
  assert.match(ex.csv,/affected_pct,/);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const clean=conversionReportAnalysis({from:'srt',to:'vtt',
    cueCount:3});
  assert.ok(clean.reasons.some(r=>/^Passed:/.test(r)));
});

test('E04: hash format, absurd sizes, empty-hash and NFC checks',()=>{
  const bool=hashReportAnalysis([{name:'a',size:true,sha256:H},
    {name:'b',size:'100',sha256:H2}]);
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const absurd=hashReportAnalysis([{name:'a',size:1e15,sha256:H}]);
  assert.equal(absurd.inconsistentFacts,true);
  const bad=hashReportAnalysis([{name:'a',size:10,sha256:'abc'}]);
  assert.equal(bad.invalidHashCount,1);
  assert.equal(bad.hashCoveragePct,0);
  assert.match(bad.verdict,/^Warning/);
  const zero=hashReportAnalysis([{name:'a',size:0,sha256:H}]);
  assert.equal(zero.inconsistentFacts,true);
  const nfc=hashReportAnalysis([
    {name:'café.txt',size:1,sha256:H},
    {name:'cafe\u0301.txt',size:2,sha256:H2}]);
  assert.equal(nfc.duplicateNames.length,1);
  const ex=hashReportExports([{name:'a',size:1073741824,sha256:H}],
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.totalGiB,1);
  assert.match(ex.csv,/hash_coverage_pct,invalid_hash_count/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 71 pass 66: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D02: non-number/NFC/absurd merge facts downgrade',()=>{
  const str=mergePlan([{name:'a.pdf',pages:'10',sizeBytes:true},
    {name:'b.pdf',pages:5,sizeBytes:'1000'}]);
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const nfc=mergePlan([{name:'café.pdf',pages:1,sizeBytes:1000},
    {name:'cafe\u0301.pdf',pages:1,sizeBytes:1000}]);
  assert.equal(nfc.duplicateNames,1);
  assert.match(nfc.verdict,/^Warning/);
  const thin=mergePlan([{name:'a',pages:100000,sizeBytes:100},
    {name:'b',pages:1,sizeBytes:1000}]);
  assert.equal(thin.inconsistentFacts,true);
  const ctrl=mergePlan([{name:42,pages:1,sizeBytes:1000},
    {name:'b',pages:1,sizeBytes:1000}],{title:'x\u0007y'});
  assert.equal(ctrl.inconsistentFacts,true);
  const ex=mergePlanExports([{name:'a.pdf',pages:2,
    sizeBytes:1073741824},{name:'b.pdf',pages:1,sizeBytes:1000}],
    {title:'Merged',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.totalGiB,1);
  assert.match(ex.csv,/total_gib/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const ok=mergePlan([{name:'a.pdf',pages:2,sizeBytes:100000},
    {name:'b.pdf',pages:1,sizeBytes:50000}]);
  assert.match(ok.verdict,/^Ready/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
});
