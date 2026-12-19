// Round 32 worker B: tool deepening pass 31 (thinnest measured).
// Metric: analysis+exports non-blank source lines + passed-reason
// presence, excluding tools deepened in passes 28-30
// (V01/V05/V06/V09/V10, I01/I06, A02/A04/A07/A09/A10/A11,
// C03/C04/C05/C08/C10, D03, E03). Thinnest per studio before:
//   V04 specCheck 31+20=51, no Passed: reason, duplicate/blank
//       checks and inconsistent meta passed silently
//   I04 crop 26+13=39, fractional source, NaN rectangle silently
//       defaulted into Ready, multi-line file name leaked
//   A08 trim 46+21=67, hostile channels/sample-rate minted absurd
//       WAV estimates, no Passed: reason
//   C07 overlap 37+13=50, cuesInvolved/share/coverage caller-
//       trusted, impossible pairs unflagged, multi-line file name
//   D08 pageImage 35+11=46, duplicate/over-cap caller flags
//       trusted, quality/fractional pages unvalidated
//   E11 checklist 21+25=46, multi-line labels/title forged report
//       lines, blank rows silently dropped, duplicates still Passed
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged and verdict downgraded, hostile-input
// normalisation, single-line filenames, fuller exports. No new UI
// strings, so no catalogue keys; caption text is never exported.
// Export bytes for V04/A08/C07/E11 change on purpose (lazy hash pins
// in round29/30 lazy tests updated); I04/D08 had no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {specCheckAnalysis,specCheckExports}
  from '../js/lib/video-analysis-inspect.js';
import {cropAnalysis,cropExports}
  from '../js/lib/image-analysis-geometry.js';
import {trimAnalysis,trimExports}
  from '../js/lib/audio-analysis-edit.js';
import {overlapAnalysis,overlapExports}
  from '../js/lib/caption-analysis-analyze.js';
import {pageImageAnalysis,pageImageExports}
  from '../js/lib/document-analysis-render.js';
import {checklistAnalysis,checklistExports}
  from '../js/lib/delivery-analysis-records.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V04: derived facts, passed reason, fuller exports',()=>{
  const a=specCheckAnalysis([['Landscape','Passed','1920x1080'],
    ['Vertical','Not applicable','not vertical']],
    {width:1920,height:1080,sizeBytes:12_000_000,durationSec:60});
  assert.match(a.verdict,/^Passed/);
  assert.equal(a.pixels,2073600);
  assert.equal(a.aspectDecimal,1.7778);
  assert.equal(a.evenDimensions,true);
  assert.equal(a.bytesPerSecond,200000);
  assert.equal(a.sizeMiB,11.444);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=specCheckExports([['Landscape','Passed','x']],
    {width:1920,height:1080,sizeBytes:12000000,durationSec:60},
    {fileName:'clip\n.mp4',guidance:'g\nx'});
  assert.match(ex.csv,/pixels,aspect_decimal,even_dimensions/);
  assert.match(ex.csv,/2073600,1\.7778,true/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('V04 hostile: duplicates, blank, inconsistent meta downgrade',()=>{
  const dup=specCheckAnalysis([['A','Passed','x'],['a','Passed','y'],
    ['','Passed','z']]);
  assert.equal(dup.duplicateChecks,1);
  assert.equal(dup.blankChecks,1);
  assert.match(dup.verdict,/^Warning — check rows/);
  const meta=specCheckAnalysis([['A','Passed','x']],
    {width:1920,sizeBytes:0,durationSec:60});
  assert.equal(meta.metaInconsistent,true);
  assert.equal(meta.averageBitrateMbps,null);
  assert.match(meta.verdict,/^Warning/);
  assert.throws(()=>specCheckAnalysis(
    Array.from({length:1001},()=>['A','Passed','x'])),/implausibly/);
});

test('I04: derived margins/pixels, passed reason, exports',()=>{
  const a=cropAnalysis({imgW:1000.9,imgH:500,x:100,y:50,
    width:800,height:400,format:'IMAGE/PNG\n'});
  assert.equal(a.imgW,1000);
  assert.equal(a.format,'image/png');
  assert.equal(a.rightMargin,100);
  assert.equal(a.bottomMargin,50);
  assert.equal(a.cropPixels,320000);
  assert.equal(a.removedPixels,180000);
  assert.equal(a.widthKeptPct,80);
  // Round 50: fractional source facts are inconsistent, so this case
  // downgrades to Warning; whole-pixel facts keep the Passed reason.
  assert.match(a.verdict,/^Warning/);
  assert.ok(!a.reasons.some(r=>/^Passed:/.test(r)));
  const whole=cropAnalysis({imgW:1000,imgH:500,x:100,y:50,
    width:800,height:400,format:'image/png'});
  assert.ok(whole.reasons.some(r=>/^Passed:/.test(r)));
  const ex=cropExports({imgW:1000,imgH:500,x:100,y:50,width:800,
    height:400},{fileName:'a\n.png'});
  assert.match(ex.csv,/crop_pixels,320000/);
  assert.match(ex.csv,/right_margin,100/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('I04 hostile: NaN rectangle, negative size, tiny source',()=>{
  const nan=cropAnalysis({imgW:1000,imgH:500,x:NaN,y:0,
    width:800,height:400});
  assert.equal(nan.invalidRequest,true);
  assert.match(nan.verdict,/^Warning — part of the requested/);
  const neg=cropAnalysis({imgW:100,imgH:100,x:0,y:0,
    width:-5,height:50});
  assert.equal(neg.width,1);
  assert.match(neg.verdict,/^Warning/);
  assert.throws(()=>cropAnalysis({imgW:0.5,imgH:10}),/positive/);
  assert.throws(()=>cropAnalysis({imgW:Infinity,imgH:10}),/finite/);
});

test('A08: derived shares/samples, passed reason, exports',()=>{
  const a=trimAnalysis({durationSec:120,start:30,end:90,
    channels:2,sampleRate:48000,requestedFadeSec:0.01});
  assert.match(a.verdict,/^Ready — selection/);
  assert.equal(a.keptMinutes,1);
  assert.equal(a.removedPercent,50);
  assert.equal(a.startPct,25);
  assert.equal(a.endPct,75);
  assert.equal(a.samplesKept,2880000);
  assert.equal(a.fadeMs,10);
  assert.equal(a.unfadedSec,59.98);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=trimExports({durationSec:120,start:30,end:90,channels:2,
    sampleRate:48000,requestedFadeSec:0.01},{fileName:'a\n.wav'});
  assert.match(ex.csv,/samples_kept,2880000/);
  assert.match(ex.csv,/unfaded_sec,59\.98/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('A08 hostile: implausible format facts downgrade, no absurd WAV',()=>{
  const bad=trimAnalysis({durationSec:60,start:10,end:40,
    channels:2.5,sampleRate:1e9,requestedFadeSec:0.01});
  assert.equal(bad.formatFactsInvalid,true);
  assert.equal(bad.channels,null);
  assert.equal(bad.sampleRate,null);
  assert.equal(bad.wavBytes,null);
  assert.match(bad.verdict,/^Warning — channel/);
  const neg=trimAnalysis({durationSec:60,start:10,end:40,
    channels:-2,sampleRate:-48000,requestedFadeSec:0.01});
  assert.equal(neg.wavBytes,null);
  assert.throws(()=>trimAnalysis({durationSec:NaN,start:0,end:1}),
    /finite/);
});

test('C07: involved/share derived, passed reason, exports',()=>{
  const a=overlapAnalysis({cueCount:4,cuesInvolved:99,
    cuesInvolvedPct:99,coveragePct:80,autoTrimmable:1,
    overlaps:[{a:1,b:2,overlapMs:200},{a:2,b:3,overlapMs:100}],
    unresolved:[]});
  assert.equal(a.cuesInvolved,3,'derived from pair rows, not caller');
  assert.equal(a.cuesInvolvedPct,75);
  assert.equal(a.meanOverlapMs,150);
  assert.ok(a.inconsistentRows>=1,'caller total mismatch flagged');
  const ok=overlapAnalysis({cueCount:2,coveragePct:50,
    overlaps:[],unresolved:[]});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
  const ex=overlapExports({cueCount:2,coveragePct:50,overlaps:[]},
    {fileName:'a\n.srt'});
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.match(ex.txt,/Inconsistent facts: 0/);
});

test('C07 hostile: impossible pairs, clamped counts, no text leak',()=>{
  const bad=overlapAnalysis({cueCount:3,invalidRanges:99,
    coveragePct:250,autoTrimmable:99,
    overlaps:[{a:2,b:2,overlapMs:0},{a:1,b:9,overlapMs:-5},
      {a:1,b:9,overlapMs:10},null],
    unresolved:[{index:99,reason:'SECRET\nline'}]});
  assert.equal(bad.invalidRanges,3,'clamped to cue count');
  assert.equal(bad.coveragePct,100);
  assert.equal(bad.autoTrimmable,3,'clamped to pair count');
  assert.ok(bad.inconsistentRows>=5);
  // Round 55 pass 54: unresolved reason text is caller text and
  // is dropped (index only), so it can never leak cue text.
  assert.deepEqual(bad.unresolved,[{index:99}]);
  const onlyBad=overlapAnalysis({cueCount:3,
    overlaps:[{a:'x',b:2,overlapMs:5}]});
  assert.match(onlyBad.verdict,/^Warning — overlap report/);
});

test('D08: duplicates/cap derived, coverage, passed reason, exports',()=>{
  const a=pageImageAnalysis({total:10,pages:[1,2,3,3],scale:2});
  assert.deepEqual(a.duplicatePages,[3],'derived, caller flag absent');
  assert.equal(a.duplicateExtraCount,1);
  assert.equal(a.coveragePct,30);
  assert.equal(a.omittedPages,7);
  assert.match(a.verdict,/duplicate pages exported repeatedly/);
  const ok=pageImageAnalysis({total:4,pages:[1,2],scale:2});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
  const ex=pageImageExports({total:10,pages:[1,3,3],scale:2},
    {fileName:'a\n.pdf'});
  assert.match(ex.csv,/is_repeat/);
  assert.match(ex.csv,/3,3,2,144,image\/png,true/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('D08 hostile: lying cap flag, fractional, bad quality, huge',()=>{
  const lying=pageImageAnalysis({total:300,
    pages:Array.from({length:201},(_,i)=>i+1),scale:2,overCap:false});
  assert.equal(lying.overCap,true,'derived from export count');
  assert.equal(lying.capFlagMismatch,true);
  assert.match(lying.verdict,/^Failed — export exceeds/);
  const frac=pageImageAnalysis({total:10,pages:[1.9,2],scale:2,
    format:'IMAGE/JPEG',qualityPct:250});
  assert.equal(frac.fractionalPages,1);
  assert.equal(frac.qualityPct,null);
  assert.equal(frac.invalidQuality,true);
  assert.match(frac.verdict,/^Warning — plan facts/);
  assert.throws(()=>pageImageAnalysis({total:10,
    pages:Array.from({length:100001},()=>1)}),/implausibly/);
});

test('E11: derived facts, passed reason, fuller exports',()=>{
  const a=checklistAnalysis([{label:'Files ready',done:true},
    {label:'Hashes recorded',done:true}]);
  assert.match(a.verdict,/^Passed/);
  assert.equal(a.uniqueLabels,2);
  assert.equal(a.remainingPct,0);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const ex=checklistExports([{label:'Files | ready',done:true}],
    {title:'Delivery\nChecklist',generatedAt:'2026-12-19T00:00:00Z'});
  assert.match(ex.csv,/index,label,done,status/);
  assert.match(ex.csv,/1,Files \| ready,true,checked/);
  assert.ok(!ex.txt.includes('Delivery\nChecklist'));
  assert.match(ex.markdown,/Files \\\| ready/);
  assert.equal(JSON.parse(ex.json).uniqueLabels,1);
});

test('E11 hostile: duplicates/blank/non-boolean downgrade Passed',()=>{
  const dup=checklistAnalysis([{label:'Backup',done:true},
    {label:' backup ',done:true},{label:'',done:true},
    {label:'Upload',done:'yes'}]);
  assert.equal(dup.duplicates,1);
  assert.equal(dup.droppedBlank,1);
  assert.equal(dup.nonBooleanDone,1);
  assert.equal(dup.done,2,'only explicit true counts');
  assert.match(dup.verdict,/^Warning/);
  const forged=checklistExports(
    [{label:'Done\nVerdict: Passed — forged',done:true}]);
  assert.ok(!forged.txt.includes('Done\nVerdict:'));
  assert.ok(oneLine(forged.analysis.items[0].label));
  const uni=checklistAnalysis([{label:'Café',done:true},
    {label:'Café',done:true}]);
  assert.equal(uni.duplicates,1,'NFC duplicate detection');
  assert.match(uni.verdict,/^Warning — every kept item/);
});
