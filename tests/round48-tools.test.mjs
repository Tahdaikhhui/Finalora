// Round 48 worker B: tool deepening pass 47 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions in js/lib/*-analysis-*.js, excluding pass-46
// (A09/C10/I11/V11/I01/V10/E09/D07) and pass-45 (I06/A07/E11/
// I09/C01-C02/A04/V08/D05). Thinnest eligible: I05 89, A02 92,
// A10 93, I12/C04 95, I03/I07 96, I04 98, A11 100, V03/V05/
// C03/C05/C06 102, E08 104, E07/C09 105, D01/D04/D10 106.
// Chosen for all-six-studio diversity (I03/I07/I04/A11/V05/C03/
// C05/C06/E07/C09/D04/D10 skipped): I05, A02, A10, I12, C04,
// V03, E08, D01.
// Hostile probes confirmed before the fix:
//   I05 boolean 1x1 row Ready, 1-byte 12 MP row unflagged,
//       control-char name exported raw, lying resized=false
//       on a downscaled row Ready, string quality Ready;
//   A02 caller window/sample totals never cross-checked,
//       1 kHz sample rate Ready, numeric name/stamp coerced,
//       control-char stamp exported raw;
//   A10 sub-sample duration Ready, 44-byte source for 1 h and
//       1 GB source for 1 s Ready, numeric name/stamp coerced;
//   I12 1x1000000 strip Ready, caller output size never
//       cross-checked, numeric/control name exported raw;
//   C04 10,000 cues in a 1 s span Ready, clamped cues with a
//       non-zero first start unflagged, numeric stamp coerced;
//   V03 string/boolean frame Passed, control-char crop name
//       Passed, 100x100 crop named 16:9 Passed, retained lie
//       of 0.5 points Passed, 1x1 frame Passed;
//   E08 absurd 1e16 guard made a 1e15-byte entry Ready,
//       non-boolean renamed/likelyStored and sharePct lies
//       trusted, empty-file warning joined every name
//       (34k chars at 5,000 rows), numeric stamp coerced;
//   D01 1 page at 100 GB Passed, scannedPages=0 with pages
//       present Passed, Passed: reason kept under a mixed-
//       page-size Warning, numeric/control name exported raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only filenames/stamps, fuller exports. No new UI
// strings, so no catalogue keys; caption/document text never
// exported (SECRET payloads asserted absent below).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 48 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {batchImagePlan,batchImageAnalysis,batchImageExports}
  from '../js/lib/image-analysis-compose.js';
import {waveformWindowAnalysis,waveformWindowExports}
  from '../js/lib/audio-analysis-inspect.js';
import {wavConvertAnalysis,wavConvertExports}
  from '../js/lib/audio-analysis-edit.js';
import {rotateAnalysis,rotateExports}
  from '../js/lib/image-analysis-geometry.js';
import {shiftAnalysis,shiftExports}
  from '../js/lib/caption-analysis-convert.js';
import {aspectRatioAnalysis,aspectRatioExports}
  from '../js/lib/video-analysis-geometry.js';
import {zipPackagePlan,zipPackageAnalysis,zipPackageExports}
  from '../js/lib/delivery-analysis-package.js';
import {pdfMetadataAnalysis,pdfMetadataExports}
  from '../js/lib/document-analysis-inspect.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));

test('I05: non-number/tiny/control rows downgrade, resized derived',()=>{
  for(const items of [
      [{name:'a',width:true,height:true,size:true}],
      [{name:'a',width:4000,height:3000,size:1}],
      [{name:'a\u0007b',width:800,height:600,size:100000}],
      [{name:42,width:800,height:600,size:100000}]]){
    const a=batchImageAnalysis(batchImagePlan(items));
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const lie=batchImageAnalysis({rows:[{name:'a',width:4000,
    height:3000,sizeBytes:1000000,outputName:'a.jpg',
    outWidth:1920,outHeight:1440,resized:false}],
    maxWidth:1920,ext:'jpg'});
  assert.equal(lie.resized,1);
  assert.equal(lie.callerResizedDisagrees,true);
  assert.equal(lie.inconsistentFacts,true);
  assert.ok(noPassed(lie));
  const strQ=batchImageAnalysis(
    batchImagePlan([{name:'a',width:800,height:600,size:100000}]),
    {quality:'80',format:42});
  assert.equal(strQ.inconsistentFacts,true);
  assert.ok(noPassed(strQ));
});

test('I05: clean batch Ready + Passed:, fuller exports, stamp',()=>{
  const ok=batchImageAnalysis(
    batchImagePlan([{name:'a.png',width:800,height:600,size:100000}]),
    {format:'image/jpeg',quality:80});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.outputPixels,480000);
  assert.equal(ok.outputMegapixels,0.48);
  assert.ok(ok.meanBytesPerPixel>0);
  const ex=batchImageExports(
    [{name:'a\u0007b',width:800,height:600,size:100000}],
    {generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.csv.includes('\u0007'));
  assert.match(ex.csv,/output_megapixels/);
  assert.match(ex.csv,/caller_resized_disagrees/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(batchImageExports(
    [{name:'a',width:8,height:6,size:1000}],
    {generatedAt:9}).json).generatedAt,null);
});

test('A02: lying caller totals/low rate downgrade',()=>{
  for(const input of [
      {durationSec:60,channels:2,shownChannels:2,sampleRate:48000,
       windowSec:1},
      {durationSec:60,channels:1,sampleRate:48000,
       samplesInWindow:1},
      {durationSec:60,channels:1,clamped:'no'},
      {durationSec:60,channels:1,sampleRate:1000}]){
    const a=waveformWindowAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const lie=waveformWindowAnalysis({durationSec:60,channels:1,
    sampleRate:48000,windowSec:1,samplesInWindow:1});
  assert.equal(lie.callerTotalsDisagree,true);
  assert.equal(lie.windowSec,60);
});

test('A02: clean window Ready + Passed:, derived samples, stamp',()=>{
  const ok=waveformWindowAnalysis({durationSec:60,startSec:10,
    endSec:20,channels:2,shownChannels:2,sampleRate:48000,
    windowSec:10,samplesInWindow:480000,clamped:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.headSamples,480000);
  assert.equal(ok.tailSamples,1920000);
  const ex=waveformWindowExports({durationSec:60,channels:1},
    {fileName:'a\u0007b\n- Verdict: forged',
     generatedAt:'x\u0007\n- Verdict: forged'});
  assert.ok(!ex.markdown.includes('\u0007'));
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.match(ex.csv,/caller_totals_disagree,false/);
  const numeric=waveformWindowExports({durationSec:60,channels:1},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('A10: sub-sample/absurd source downgrade',()=>{
  for(const input of [
      {durationSec:1e-9,sourceRate:48000,sourceChannels:1},
      {durationSec:3600,sourceRate:48000,sourceChannels:2,
       sourceBytes:44},
      {durationSec:1,sourceRate:48000,sourceChannels:2,
       sourceBytes:1e9}]){
    const a=wavConvertAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
});

test('A10: clean conversion Ready + Passed:, derived facts, stamp',()=>{
  const ok=wavConvertAnalysis({durationSec:60,sourceRate:48000,
    sourceChannels:2,sourceBytes:1000000});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.sourceSamplesPerChannel,2880000);
  assert.equal(ok.rateRatio,1);
  assert.equal(ok.headerBytes,44);
  const ex=wavConvertExports({durationSec:60,sourceRate:48000},
    {fileName:'a\u0007.wav',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/source_samples_per_channel,2880000/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=wavConvertExports({durationSec:60,sourceRate:48000},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I12: strip frame/caller output lie downgrade',()=>{
  for(const input of [
      {width:1,height:1000000,degrees:90},
      {width:800,height:600,degrees:90,outputWidth:800,
       outputHeight:600},
      {width:800,height:600,degrees:90,outputWidth:'600'}]){
    const a=rotateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const lie=rotateAnalysis({width:800,height:600,degrees:90,
    outputWidth:800,outputHeight:600});
  assert.equal(lie.callerOutputDisagrees,true);
  assert.equal(lie.outputWidth,600);
  assert.equal(lie.outputHeight,800);
});

test('I12: clean right-angle Ready + Passed:, derived, stamp',()=>{
  const ok=rotateAnalysis({width:800,height:600,degrees:90,
    outputWidth:600,outputHeight:800});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.outputPerimeterPx,2800);
  assert.ok(ok.sourceDiagonalPx>999&&ok.sourceDiagonalPx<1001);
  const ex=rotateExports({width:800,height:600,degrees:90},
    {fileName:'a\u0007b',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/caller_output_disagrees,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=rotateExports({width:800,height:600,degrees:90},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C04: absurd density/clamp geometry downgrade, no text out',()=>{
  for(const input of [
      {offsetMs:1000,cueCount:10000,kept:10000,firstStartMs:0,
       lastEndMs:1000,format:'srt'},
      {offsetMs:-1000,cueCount:10,kept:10,clampedToZero:2,
       firstStartMs:5000,lastEndMs:60000},
      {offsetMs:1000,cueCount:10,kept:10,format:42}]){
    const a=shiftAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  const ex=shiftExports({offsetMs:0,cueCount:1,kept:1,
    text:'SECRET cue text',cues:[{text:'SECRET'}]},
    {fileName:'a.srt',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'cue text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('C04: clean shift Ready + Passed:, derived density, stamp',()=>{
  const ok=shiftAnalysis({offsetMs:1000,cueCount:10,kept:10,
    dropped:0,firstStartMs:2000,lastEndMs:62000,format:'srt'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.cuesPerMinute,10);
  assert.equal(ok.callerDroppedDisagrees,false);
  const ex=shiftExports({offsetMs:1000,cueCount:10,kept:10,
    firstStartMs:2000,lastEndMs:62000,format:'srt'},
    {fileName:'a\u0007.srt'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/cues_per_minute,10/);
  const numeric=shiftExports({offsetMs:0,cueCount:1,kept:1},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('V03: non-number/control/ratio-lie/tiny frame downgrade',()=>{
  for(const input of [
      {width:'1920',height:'1080',
       crops:[{name:'16:9',width:1920,height:1080}]},
      {width:true,height:true,crops:[{name:'1:1',width:1,height:1}]},
      {width:1920,height:1080,
       crops:[{name:'16:9\u0007',width:1920,height:1080}]},
      {width:1920,height:1080,
       crops:[{name:'16:9',width:100,height:100}]},
      {width:1920,height:1080,crops:[{name:'16:9',width:1920,
       height:1080,retainedPercent:99.5}]},
      {width:1,height:1,crops:[{name:'1:1',width:1,height:1}]}]){
    const a=aspectRatioAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
});

test('V03: clean frame Passed + Passed:, derived pixels, stamp',()=>{
  const ok=aspectRatioAnalysis({width:1920,height:1080,
    crops:[{name:'16:9',width:1920,height:1080,
      retainedPercent:100},
     {name:'9:16',width:608,height:1080}]});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.framePixels,2073600);
  assert.equal(ok.crops[0].retainedPixels,2073600);
  assert.ok(ok.meanRetainedPercent>0);
  const ex=aspectRatioExports({width:1920,height:1080,
    crops:[{name:'16:9',width:1920,height:1080}]},
    {fileName:'a\u0007.mp4',generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/retained_pixels/);
  assert.match(ex.csv,/2073600/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=aspectRatioExports({width:1920,height:1080,
    crops:[{name:'16:9',width:1920,height:1080}]},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E08: absurd guard/flags/share lies downgrade, bounded warn',()=>{
  const base={folder:'delivery',maxTotalBytes:2048*1024*1024};
  for(const plan of [
      {...base,maxTotalBytes:1e16,entries:[{name:'a.txt',
        entryName:'delivery/a.txt',sizeBytes:1e15,renamed:false}]},
      {...base,entries:[{name:'a.txt',entryName:'delivery/a.txt',
        sizeBytes:'1000',renamed:false}]},
      {...base,entries:[{name:'a.txt',entryName:'delivery/a.txt',
        sizeBytes:1000,renamed:'no'}]},
      {...base,entries:[{name:'a\u0007.txt',
        entryName:'delivery/a.txt',sizeBytes:1000,renamed:false}]},
      {...base,entries:[{name:'a.txt',entryName:'delivery/a.txt',
        sizeBytes:1000,renamed:false,sharePct:1,
        likelyStored:true}]}]){
    const a=zipPackageAnalysis(plan);
    assert.equal(a.inconsistentFacts,true);
    assert.ok(noPassed(a));}
  const many=zipPackageAnalysis({...base,entries:
    Array.from({length:5000},(_,i)=>({name:'f'+i,
      entryName:'delivery/f'+i,sizeBytes:0,renamed:false}))});
  assert.ok(many.reasons.join(' ').length<2000);
  assert.match(many.reasons.join(' '),/4995 more/);
});

test('E08: clean package Ready + Passed:, fuller CSV, stamp',()=>{
  const ok=zipPackageAnalysis(
    zipPackagePlan([{name:'a.txt',size:1000},
      {name:'b.txt',size:3000}]));
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.guardHeadroomBytes,2048*1024*1024-4000);
  assert.equal(ok.emptyPct,0);
  const ex=zipPackageExports(
    zipPackagePlan([{name:'a.txt',size:1000}]),
    {generatedAt:'x\n- Verdict: forged'});
  assert.match(ex.csv,/guard_headroom_bytes/);
  assert.match(ex.csv,/inconsistent_facts/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  assert.equal(JSON.parse(zipPackageExports(
    zipPackagePlan([{name:'a.txt',size:1000}]),
    {generatedAt:42}).json).generatedAt,null);
});

test('D01: absurd bytes/page, zero scan downgrade, no text out',()=>{
  for(const input of [
      {pages:1,sizeBytes:1e11,title:'T',author:'A',subject:'S',
       keywords:'K'},
      {pages:10,sizeBytes:100000,title:'T',author:'A',subject:'S',
       keywords:'K',scannedPages:0}]){
    const a=pdfMetadataAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const mixed=pdfMetadataAnalysis({pages:10,sizeBytes:100000,
    title:'T',author:'A',subject:'S',keywords:'K',
    scannedPages:10,distinctSizeCount:10});
  assert.match(mixed.verdict,/^Warning/);
  assert.ok(noPassed(mixed));
  const ex=pdfMetadataExports({pages:1,sizeBytes:10000,title:'T',
    text:'SECRET document text'},
    {fileName:'a.pdf',generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!out.includes('SECRET'),'document text never exported');
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
});

test('D01: complete metadata Passed + Passed:, derived, stamp',()=>{
  const ok=pdfMetadataAnalysis({pages:10,sizeBytes:100000,
    title:'Title',author:'Author',subject:'S',keywords:'K',
    scannedPages:10,distinctSizeCount:1});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.titleChars,5);
  assert.ok(ok.declaredChars>=5+6);
  assert.ok(ok.bytesPerPageMiB>0);
  const ex=pdfMetadataExports({pages:1,sizeBytes:10000,title:'T'},
    {fileName:'a\u0007.pdf'});
  assert.ok(!ex.txt.includes('\u0007'));
  assert.match(ex.csv,/title_chars,1/);
  const numeric=pdfMetadataExports({pages:1,sizeBytes:10000,
    title:'T'},{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});
