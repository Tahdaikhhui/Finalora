// Round 39 worker C: tool deepening pass 38 (thinnest measured).
// Metric: analysis+exports (plus plan/summary helpers where part of
// the tool) non-blank, non-comment source lines per tool id,
// excluding pass-36 (C04/A02/A09/A10/I06/V03/V11/D01) and pass-37
// (C10/I01/C03/I04/A07/I12/V07/D07) tools. Thinnest remaining,
// across all 6 studios (video/image already represented, so the
// tied 79-line audio/document/delivery tools were taken over
// further video/image tools; I15/C06 also lacked a Passed: reason):
//   V12 video-report 70 (Passed: Y), I11 compare 72 (Y),
//   C05 reading-speed 73 (Y), I15 trial-encode 74 (N),
//   C06 line-length 75 (N), A04 clipping 79 (Y),
//   D03 split 79 (Y), E11 checklist 79 (Y)
//   (next: V01/C06-class 73-75, V05/V06/I03/I15 74, I08 78,
//   I05/D03/E11/A04 79, V10 80, E06 82).
// Hostile probes confirmed:
//   V12 100000x100000 / 1e12 s / 1e15 bytes Passed;
//   I11 65535x65535 (4.3 GP) with 1e15-byte sides passed Ready;
//   C05 caller CPS trusted over chars/duration (1000 chars in 1 s
//       claimed as 1 cps passed Ready), a missing CPS limit passed
//       Ready, multi-line generated stamp forged a verdict line;
//   I15 quality 9999, fractional bytes, non-image format and a
//       multi-line label passed Ready, no Passed: reason;
//   C06 1e9-char limit / 1e12 cues Passed, no Passed: reason,
//       multi-line generated stamp forged a Markdown verdict line;
//   A04 1e12 Hz / 1e12 s Passed, multi-line generated stamp;
//   D03 1e12-page total planned, unknown mode printed, case-only
//       duplicate labels ('A'/'a') not treated as collisions;
//   E11 a 400-char truncated label still Passed, multi-line
//       title/generated stamp forged verdict lines.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// or absurd facts flagged (inconsistentFacts) and verdict
// downgraded, hostile-input normalisation, single-line
// filenames/generated stamps, fuller exports. No new UI strings,
// so no catalogue keys; caption text never exported (C05/C06
// counts/timings only).
// Export bytes change on purpose; lazy hash pins updated for
// exactly these builders: I15 (round28-image-lazy), E11
// (round29-delivery-lazy), D03 (round29-document-lazy),
// C05+C06 (round30-caption-lazy). V12/I11/A04 have no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {videoReportExports}
  from '../js/lib/video-analysis-inspect.js';
import {compareAnalysis,compareExports}
  from '../js/lib/image-analysis-inspect.js';
import {readingSpeedAnalysis,readingSpeedExports}
  from '../js/lib/caption-analysis-analyze.js';
import {lineLengthReport,lineLengthExports}
  from '../js/lib/caption-analysis-convert.js';
import {trialEncodeAnalysis,trialEncodeExports}
  from '../js/lib/image-analysis-encode.js';
import {clippingAnalysis,clippingExports}
  from '../js/lib/audio-analysis-levels.js';
import {splitAnalysis,splitExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {checklistAnalysis,checklistExports}
  from '../js/lib/delivery-analysis-records.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V12: derived per-megapixel/hour facts, passed reason, exports',()=>{
  const ex=videoReportExports({fileName:'a\n.mp4',type:'video/mp4',
    sizeBytes:12000000,width:1920,height:1080,durationSec:60,
    lastModified:1766102400000},
    {generatedAt:'2026-12-19T00:00:00.000Z'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.bytesPerMegapixel,5787037);
  assert.equal(ex.analysis.durationHours,0.017);
  assert.equal(ex.analysis.simpleAspect,true);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('V12 hostile: absurd frame/duration/size downgrade Passed',()=>{
  const a=videoReportExports({fileName:'a.mp4',type:'video/mp4',
    sizeBytes:1e15,width:100000,height:100000,durationSec:1e12,
    lastModified:1766102400000}).analysis;
  assert.equal(a.absurdFrame,true);
  assert.equal(a.absurdDuration,true);
  assert.equal(a.absurdSize,true);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
});

test('I11: derived saved/scale/bits facts, passed reason, exports',()=>{
  const ex=compareExports({before:{name:'a\n.png',width:1000,
    height:500,sizeBytes:200000},
    after:{name:'b.png',width:500,height:250,sizeBytes:50000}},
    {generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.savedBytes,150000);
  assert.equal(ex.analysis.widthScalePct,50);
  assert.equal(ex.analysis.before.bitsPerPixel,3.2);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(oneLine(ex.analysis.before.name));
});

test('I11 hostile: gigapixel/terabyte sides downgrade Ready',()=>{
  const a=compareAnalysis({before:{width:65535,height:65535,
    sizeBytes:1e15},after:{width:65535,height:65535,sizeBytes:1e15}});
  assert.equal(a.absurdFacts,true);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
});

test('C05: derived CPS/shares, passed reason, no cue text exported',()=>{
  const ex=readingSpeedExports({maxCps:20,minDurationSec:1,rows:[
    {index:1,startMs:0,endMs:2000,durationSec:2,chars:20,cps:10,
     text:'SECRET cue words'}]},
    {fileName:'a\n.srt',generatedAt:'x\nVerdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.rows[0].cps,10);
  assert.equal(ex.analysis.rows[0].cpsDerived,true);
  assert.equal(ex.analysis.withinPct,100);
  assert.equal(ex.analysis.totalChars,20);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 75 pass 70: forged stamp drops whole
  assert.match(ex.csv,/cps_derived/);
});

test('C05 hostile: lying caller CPS judged by chars/duration',()=>{
  const a=readingSpeedAnalysis({maxCps:20,minDurationSec:1,rows:[
    {index:1,durationSec:1,chars:1000,cps:1}]});
  assert.equal(a.rows[0].cps,1000,'derived, not caller copy');
  assert.equal(a.rows[0].cpsMismatch,true);
  assert.equal(a.tooFast,1);
  assert.match(a.verdict,/^Warning — cues over/);
});

test('C05 hostile: missing limit and duplicate indexes downgrade',()=>{
  const noLimit=readingSpeedAnalysis({rows:[
    {index:1,durationSec:1,chars:10,cps:10}]});
  assert.equal(noLimit.inconsistentFacts,true);
  assert.match(noLimit.verdict,/^Warning — inconsistent/);
  const dup=readingSpeedAnalysis({maxCps:20,rows:[
    {index:1,durationSec:2,chars:20,cps:10},
    {index:1,durationSec:2,chars:20,cps:10}]});
  assert.equal(dup.duplicateIndexes,1);
  assert.match(dup.verdict,/^Warning — inconsistent/);
});

test('C06: derived clean/total facts, passed reason, exports',()=>{
  const clean=lineLengthReport({cueCount:10,maxLine:42,long:[]});
  assert.match(clean.verdict,/^Passed/);
  assert.equal(clean.cleanCues,10);
  assert.equal(clean.cleanPct,100);
  assert.ok(clean.reasons.some(r=>/^Passed:/.test(r)));
  const ex=lineLengthExports({cueCount:3,maxLine:42,long:[
    {index:2,longLines:[55],before:1,after:2,oversizeWords:[],
     hasTags:true,text:'SECRET'}]},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.equal(ex.analysis.totalLongLines,1);
  assert.equal(ex.analysis.worstCueIndex,2);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.match(ex.csv,/inconsistent_facts/);
});

test('C06 hostile: absurd limit/count and dropped rows downgrade',()=>{
  const absurd=lineLengthReport({cueCount:1e12,maxLine:1e9,long:[]});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  const dropped=lineLengthReport({cueCount:2,maxLine:42,long:[
    {index:1,longLines:[10],before:1,after:1}]});
  assert.equal(dropped.inconsistentFacts,true);
  assert.match(dropped.verdict,/^Warning — inconsistent/);
});

test('I15: derived headroom/saved facts, passed reason, exports',()=>{
  const ex=trialEncodeExports([
    {label:'JPEG q85',format:'image/jpeg',quality:85,bytes:400000},
    {label:'PNG',format:'image/png',quality:null,bytes:900000}],
    800000,{targetBytes:500000,fileName:'a\n.jpg',
      generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.smallestSavedBytes,400000);
  assert.equal(ex.analysis.targetHeadroomBytes,100000);
  assert.equal(ex.analysis.succeededPct,100);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I15 hostile: absurd quality/format/label downgrade Ready',()=>{
  const a=trialEncodeAnalysis([{label:'a\nVerdict: forged',
    format:'jpeg',quality:9999,bytes:10.5}],100);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(oneLine(a.smallest.label));
  assert.equal(a.smallest.quality,null);
  const zero=trialEncodeAnalysis([{label:'JPEG',format:'image/jpeg',
    quality:85,bytes:10}],0);
  assert.match(zero.verdict,/^Warning — inconsistent/);
});

test('A04: derived clean/gap facts, passed reason, exports',()=>{
  const ex=clippingExports([{threshold:0.999,count:0,percent:0},
    {threshold:0.99,count:5}],
    {channels:2,sampleRate:48000,durationSec:10,
     fileName:'a\n.wav',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.cleanSamples,960000);
  assert.equal(ex.analysis.gapCount,5);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('A04 hostile: absurd rate/duration downgrade, percent derived',()=>{
  const absurd=clippingAnalysis([{threshold:0.999,count:0,
    percent:99}],{channels:2,sampleRate:1e12,durationSec:1e12});
  assert.equal(absurd.sampleRate,null);
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — threshold rows/);
  const lie=clippingAnalysis([{threshold:0.999,count:0,percent:99}],
    {channels:2,sampleRate:48000,durationSec:10});
  assert.equal(lie.strictestPercent,0,'derived, not caller copy');
  // Round 56 pass 55: the percent lie now downgrades the verdict.
  assert.match(lie.verdict,/^Warning/);
});

test('D03: derived median/share facts, passed reason, exports',()=>{
  const ex=splitExports({mode:'ranges',total:10,parts:[
    {from:1,to:4,label:'pages-1-4'},{from:5,to:10,label:'pages-5-10'}]},
    {fileName:'a\n.pdf',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.medianPartPages,5);
  assert.equal(ex.analysis.outputFiles,2);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/share_pct/);
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('D03 hostile: absurd total, unknown mode, case-only labels',()=>{
  const absurd=splitAnalysis({mode:'bogus',total:1e12,
    parts:[{from:1,to:1e12}]});
  assert.equal(absurd.mode,'ranges','unknown mode not printed');
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning — inconsistent/);
  const collision=splitAnalysis({total:2,parts:[
    {from:1,to:1,label:'A'},{from:2,to:2,label:'a'}]});
  assert.deepEqual(collision.duplicateLabels,['a']);
  assert.match(collision.verdict,/^Warning — duplicate/);
});

test('E11: derived label facts, passed reason, fuller exports',()=>{
  const ex=checklistExports([{label:'Files ready',done:true}],
    {title:'Delivery\nChecklist',generatedAt:'x\nVerdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.longestLabelChars,11);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 70 pass 65: forged stamp dropped whole
  assert.ok(oneLine(JSON.parse(ex.json).title));
});

test('E11 hostile: truncated label no longer passes',()=>{
  const a=checklistAnalysis([{label:'x'.repeat(400),done:true}]);
  assert.equal(a.truncatedLabels,1);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — every kept item/);
});

test('exports: single-line filenames across the pass',()=>{
  const bodies=[
    videoReportExports({fileName:'a\n.mp4',type:'video/mp4',
      sizeBytes:100,width:640,height:360,durationSec:10}).json,
    readingSpeedExports({maxCps:20,rows:[]},
      {fileName:'a\n.srt'}).json,
    lineLengthExports({cueCount:1,maxLine:42},
      {fileName:'a\n.srt'}).json,
    trialEncodeExports([],100,{fileName:'a\n.jpg'}).json,
    clippingExports([{threshold:0.999,count:0}],
      {fileName:'a\n.wav'}).json,
    splitExports({total:1,parts:[{from:1,to:1}]},
      {fileName:'a\n.pdf'}).json];
  for(const body of bodies)
    assert.ok(oneLine(JSON.parse(body).fileName));
});
