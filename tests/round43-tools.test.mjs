// Round 43 worker C: tool deepening pass 42 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions in js/lib/*-analysis-*.js (72 entries;
// C01/C02 share one validator; E02/E05 have no *-analysis-*
// module), excluding pass 41 (E01/A02/C04/I06/V11/V04/A12/D05).
// Thinnest eligible: A09 67, E12 74, C10 75, A10 78, I01 79,
// I04/I12 80, I07/V09 87, I11/V06 88, C03/V07 89, E04 91.
// Chosen for studio diversity (D01 95 is the thinnest document
// tool, taken over I12/I07): A09, E12, C10, A10, I01, I04, V09, D01.
// Hostile probes confirmed before the fix:
//   A09 boolean/string facts and boolean WAV bytes Ready, fades
//       meeting at an instant (0s full level) Ready + Passed:;
//   A10 string facts Ready, 1e15-byte source Ready, a derived
//       44 TB WAV Ready with no RIFF-limit warning;
//   E12 NFC/case duplicate names, same-hash-different-size,
//       boolean/fractional sizes, 1e15-byte file and absurd
//       legacy totals all Passed; multi-line stamp forged a
//       verdict line, no Passed: reason, no inconsistentFacts;
//   C10 boolean/string counts Ready, 100000000% size ratio and
//       changes with zero recovered cues unflagged;
//   I01 string/boolean/fractional facts Ready, 'pnggg' read as
//       lossless PNG, 1e12-pixel source merely "very large";
//   I04 string/boolean geometry Ready, 1e12-pixel source only
//       warned for keeping <5%, no inconsistentFacts;
//   V09 boolean/string facts measured, 1e15 bytes / 1e12 s /
//       100000x100000 measured clean, zero-byte file could Pass,
//       multi-line stamp forged a verdict line;
//   D01 boolean/string counts, 1e15-byte size and control-char
//       title Passed, distinct sizes claimed with no scan.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons, single-line stamps, fuller exports.
// No new UI strings, so no catalogue keys; caption/document text
// never exported (C10 counts only; D01 declared metadata only).
// Export bytes change on purpose; five lazy hash pins re-pinned
// (A09+A10 round30-audio, E12 round29-delivery, D01
// round29-document, I01 round28-image; I04/C10/V09 have no pins).
// Lazy gzip budgets/targets all still pass — no re-baseline.
import test from 'node:test';
import assert from 'node:assert/strict';
import {fadeAnalysis,fadeExports,wavConvertAnalysis,wavConvertExports}
  from '../js/lib/audio-analysis-edit.js';
import {deliveryReportAnalysis,deliveryReportExports}
  from '../js/lib/delivery-analysis-report.js';
import {subtitleRepairAnalysis,subtitleRepairExports}
  from '../js/lib/caption-analysis-edit.js';
import {compressTargetAnalysis,compressTargetExports}
  from '../js/lib/image-analysis-encode.js';
import {cropAnalysis,cropExports}
  from '../js/lib/image-analysis-geometry.js';
import {bitrateAnalysis,bitrateExports}
  from '../js/lib/video-analysis-encode.js';
import {pdfMetadataAnalysis,pdfMetadataExports}
  from '../js/lib/document-analysis-inspect.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');
const H='a'.repeat(64);

test('A09: non-number facts, meeting fades downgrade, exports',()=>{
  const bool=fadeAnalysis({durationSec:true,fadeInSec:'1',
    fadeOutSec:0});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const wav=fadeAnalysis({durationSec:10,fadeInSec:1,fadeOutSec:1,
    wavBytes:true});
  assert.equal(wav.inconsistentFacts,true);
  assert.match(wav.verdict,/^Warning/);
  const meet=fadeAnalysis({durationSec:10,fadeInSec:5,fadeOutSec:5});
  assert.equal(meet.fullLevelSec,0);
  assert.match(meet.verdict,/^Warning — fades leave no full-level/);
  assert.ok(!meet.reasons.some(r=>/^Passed:/.test(r)));
  const ex=fadeExports({durationSec:60,fadeInSec:1,fadeOutSec:2,
    wavBytes:10485760},
    {fileName:'a\n.wav',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.wavMiB,10);
  assert.equal(ex.analysis.fadeOutStartSec,58);
  assert.match(ex.csv,/wav_mib,10/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('A10: non-number/absurd facts and >4GiB WAV downgrade',()=>{
  const str=wavConvertAnalysis({durationSec:'60',
    sourceRate:'48000',sourceChannels:'2',bitDepth:'16',
    sourceBytes:true});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const absurd=wavConvertAnalysis({durationSec:60,sourceRate:48000,
    sourceBytes:1e15});
  assert.equal(absurd.inconsistentFacts,true);
  assert.equal(absurd.sourceBytes,null);
  assert.match(absurd.verdict,/^Warning/);
  const huge=wavConvertAnalysis({durationSec:604800,
    sourceRate:768000,sourceChannels:32,bitDepth:24});
  assert.equal(huge.inconsistentFacts,true);
  assert.ok(huge.wavGiB>4096);
  assert.ok(huge.reasons.some(r=>/4 GiB RIFF/.test(r)));
  assert.match(huge.verdict,/^Warning/);
  const ex=wavConvertExports({durationSec:60,sourceRate:48000,
    sourceChannels:2,sourceBytes:1000000},
    {fileName:'a\n.m4a',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/wav_gib,/);
  assert.match(ex.csv,/duration_minutes,1/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('E12: NFC/case dups, hash-size lie, absurd totals, stamp',()=>{
  const dup=deliveryReportAnalysis({client:'c',project:'p',rows:[
    {name:'A.txt',size:1,sha256:H},
    {name:'a.txt ',size:2,sha256:'b'.repeat(64)},
    {name:'café.txt',size:3,sha256:'c'.repeat(64)},
    {name:'café.txt',size:4,sha256:'d'.repeat(64)}]});
  assert.equal(dup.duplicateNameCount,2);
  assert.match(dup.verdict,/^Warning/);
  const lie=deliveryReportAnalysis({client:'c',project:'p',rows:[
    {name:'a',size:1,sha256:H},{name:'b',size:999,sha256:H}]});
  assert.equal(lie.sameHashDifferentSizeGroups,1);
  assert.equal(lie.inconsistentFacts,true);
  assert.equal(lie.redundantDuplicateBytes,999);
  const absurd=deliveryReportAnalysis({client:'c',project:'p',
    rows:[{name:'a',size:1e15,sha256:H}]});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  const legacy=deliveryReportAnalysis({fileCount:1e12,
    totalBytes:1e15,client:'c',project:'p'});
  assert.equal(legacy.inconsistentFacts,true);
  assert.match(legacy.verdict,/^Warning/);
  const bool=deliveryReportAnalysis({client:42,project:'p',
    rows:[{name:42,size:true,sha256:H}]});
  assert.equal(bool.inconsistentFacts,true);
  const ex=deliveryReportExports({rows:[
    {name:'a.txt',size:1073741824,sha256:H}],
    client:'c',project:'p'},
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.totalGiB,1);
  assert.equal(ex.analysis.hashCoveragePct,100);
  assert.match(ex.csv,/verdict,inconsistent_facts,total_gib,hash_coverage_pct/);
  assert.match(ex.csv,/Passed — delivery report clean,false,1,100/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 73 pass 68: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C10: non-number facts, absurd ratio/changes downgrade',()=>{
  const bool=subtitleRepairAnalysis({format:'srt',
    cuesRecovered:true,changeCount:'2',originalChars:true,
    repairedChars:'100'});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const ratio=subtitleRepairAnalysis({format:'srt',cuesRecovered:10,
    changeCount:1,originalChars:100,repairedChars:100000000});
  assert.equal(ratio.inconsistentFacts,true);
  assert.match(ratio.verdict,/^Warning/);
  const none=subtitleRepairAnalysis({format:'srt',cuesRecovered:0,
    changeCount:5});
  assert.equal(none.inconsistentFacts,true);
  assert.match(none.verdict,/^Failed/);
  const ex=subtitleRepairExports({format:'srt',cuesRecovered:4,
    changeCount:2,originalChars:1000,repairedChars:900,
    text:'SECRET cue text'},
    {fileName:'a\n.srt',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.originalCharsPerCue,250);
  assert.equal(ex.analysis.charDeltaPct,-10);
  assert.match(ex.csv,/original_chars_per_cue,250/);
  assert.ok(!ex.json.includes('SECRET'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I01: non-number/unknown format, >256MP downgrade',()=>{
  const str=compressTargetAnalysis({width:'1920',height:true,
    sizeBytes:'1000000',targetBytes:500000,format:'jpeg'});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const junk=compressTargetAnalysis({width:100,height:100,
    sizeBytes:10000,targetBytes:5000,format:'pnggg'});
  assert.equal(junk.losslessSource,false);
  assert.equal(junk.inconsistentFacts,true);
  assert.match(junk.verdict,/^Warning/);
  const huge=compressTargetAnalysis({width:1000000,height:1000000,
    sizeBytes:1000000,targetBytes:500000});
  assert.equal(huge.inconsistentFacts,true);
  assert.match(huge.verdict,/^Warning/);
  const ex=compressTargetExports({width:1920,height:1080,
    sizeBytes:1073741824,targetBytes:536870912,format:'image/jpeg'},
    {fileName:'a\n.jpg',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sizeGiB,1);
  assert.match(ex.csv,/size_gib,1/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('I04: non-number geometry, >256MP source downgrade',()=>{
  const str=cropAnalysis({imgW:'1000',imgH:800,x:'10',y:true,
    width:'500',height:400});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const huge=cropAnalysis({imgW:1000000,imgH:1000000,x:0,y:0,
    width:500000,height:500000});
  assert.equal(huge.inconsistentFacts,true);
  assert.match(huge.verdict,/^(Warning|Failed)/);
  const ex=cropExports({imgW:1000,imgH:500,x:100,y:50,width:800,
    height:400},{fileName:'a\n.png',
    generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sourceMegapixels,0.5);
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('V09: non-number/absurd/zero facts downgrade, stamp safe',()=>{
  const str=bitrateAnalysis({sizeBytes:'60000000',durationSec:60,
    width:1920,height:1080});
  assert.equal(str.inconsistentFacts,true);
  assert.match(str.verdict,/^Warning/);
  const absurd=bitrateAnalysis({sizeBytes:1e15,durationSec:1e12,
    width:100000,height:100000,audioKbps:0});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  const zero=bitrateAnalysis({sizeBytes:0,durationSec:60,
    width:1920,height:1080,audioKbps:0});
  assert.equal(zero.inconsistentFacts,true);
  assert.match(zero.verdict,/^Warning/);
  const ex=bitrateExports({sizeBytes:1073741824,durationSec:3600,
    width:1920,height:1080,audioKbps:192,fps:30},
    {fileName:'a\n.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Measured/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sizeGiB,1);
  assert.equal(ex.analysis.durationHours,1);
  assert.equal(ex.analysis.pixels,2073600);
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.ok(!ex.txt.includes('\n- Verdict: forged'));
});

test('D01: non-number/absurd/control facts downgrade Passed',()=>{
  const bool=pdfMetadataAnalysis({pages:true,sizeBytes:'1000',
    title:42,author:'a',subject:'s',keywords:'k',
    distinctSizeCount:true,scannedPages:'1'});
  assert.equal(bool.inconsistentFacts,true);
  assert.match(bool.verdict,/^Warning/);
  const absurd=pdfMetadataAnalysis({pages:10,sizeBytes:1e15,
    title:'t',author:'a',subject:'s',keywords:'k'});
  assert.equal(absurd.inconsistentFacts,true);
  assert.match(absurd.verdict,/^Warning/);
  const ctrl=pdfMetadataAnalysis({pages:1,sizeBytes:1000,
    title:'ab',author:'a',subject:'s',keywords:'k'});
  assert.equal(ctrl.inconsistentFacts,true);
  assert.ok(!ctrl.title.includes(''));
  const noscan=pdfMetadataAnalysis({pages:10,sizeBytes:100000,
    title:'t',author:'a',subject:'s',keywords:'k',
    distinctSizeCount:1});
  assert.equal(noscan.inconsistentFacts,true);
  assert.match(noscan.verdict,/^Warning/);
  const ex=pdfMetadataExports({pages:10,sizeBytes:1048576,
    title:'T',author:'A',subject:'S',keywords:'k',
    distinctSizeCount:1,scannedPages:10},
    {fileName:'a\n.pdf',generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(ex.analysis.sizeMiB,1);
  assert.match(ex.csv,/size_mib,1/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});
