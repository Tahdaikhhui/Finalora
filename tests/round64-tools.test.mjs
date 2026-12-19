// Round 64 worker C: tool deepening pass 59 (thinnest measured,
// excluding pass 58: V10/I15/I08/A08/A07/C01/D03/E08; C02 shares
// C01's validation analysis).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions. Thinnest eligible were A06 130, I03/I09 131,
// V11/I14 132, D04 133, D07/D09 134, I13/C05 135, with E07 141
// the thinnest delivery tool. Chosen for all-six-studio
// diversity (I14/I13/D09 skipped, image/document already twice):
// V11, I03, I09, A06, C05, D04, D07, E07.
// Hostile probes confirmed before the fix:
//   V11 caller MiB/required-rate lies, fractional audio kbps and
//       a 1250-byte estimate Ready;
//   I03 1x1 output and caller aspect lie Ready, forged name/
//       stamp exported raw;
//   I09 1x1 source, JPEG with no quality, custom background on
//       PNG and caller megapixel lie Ready, forged name raw;
//   A06 widthDb contradicting side-mid unflagged (now flagged,
//       derived wins; older fixtures expect Passed there),
//       silent channel with DC/zero-crossings, 200 dB crest and
//       caller balance lie Passed, forged/bidi name/stamp raw;
//   C05 caller cue/too-fast/average lies and index order running
//       against start times Ready, forged name exported raw;
//   D04 descending pages Passed as whole document, caller share
//       lie and contradictory duplicated list Ready, forged
//       label/name raw, omitted CSV list unbounded (49 KB);
//   D07 caller megapixel/name lies Ready, forged/bidi name raw;
//   E07 caller count/total lies and ../etc/passwd Ready, forged
//       project/stamp exported raw.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free filenames/stamps with forged labels
// stripped, bounded lists with true counts, fuller measured-
// fact exports. No new UI strings, so no catalogue keys;
// caption/document text never exported (SECRET payloads
// asserted absent). Export bytes change on purpose; lazy hash
// pins in other tests may need updating (reported, not edited).
import test from 'node:test';
import assert from 'node:assert/strict';
import {sizeEstimateAnalysis,sizeEstimateExports}
  from '../js/lib/video-analysis-encode.js';
import {resizeAnalysis,resizeExports,cleanExportAnalysis,
  cleanExportExports} from '../js/lib/image-analysis-geometry.js';
import {channelReportAnalysis,channelReportExports}
  from '../js/lib/audio-analysis-inspect.js';
import {readingSpeedAnalysis,readingSpeedExports}
  from '../js/lib/caption-analysis-analyze.js';
import {extractAnalysis,extractExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {pagePreviewAnalysis,pagePreviewExports}
  from '../js/lib/document-analysis-render.js';
import {manifestAnalysis,manifestReportExports}
  from '../js/lib/delivery-analysis-manifest.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRET-TEXT-PAYLOAD';

test('V11: caller lies/fractional kbps/tiny estimate downgrade',()=>{
  const base={durationSec:60,videoMbps:8,audioKbps:128};
  for(const input of [
      {...base,estimatedMiB:999},{...base,estimatedMB:999},
      {...base,estimatedGiB:9},{...base,bytesPerSecond:1},
      {...base,bytesPerMinute:1},{...base,estimatedBytesPerHour:1},
      {...base,durationMinutes:9},{...base,durationHours:9},
      {...base,targetBytes:100000000,targetMiB:9},
      {...base,targetBytes:100000000,targetUtilisationPct:1},
      {...base,targetBytes:100000000,headroomPct:99},
      {...base,targetBytes:100000000,requiredTotalMbps:99},
      {...base,targetBytes:100000000,requiredVideoMbps:99},
      {...base,audioExceedsTarget:true},
      {...base,audioKbps:128.5},{...base,videoMbps:8.1234},
      {durationSec:1,videoMbps:0.01}]){
    const a=sizeEstimateAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(sizeEstimateAnalysis(
    {durationSec:1,videoMbps:0.01}).tinyEstimate,true);
  assert.equal(sizeEstimateAnalysis(
    {...base,estimatedMiB:999}).callerMismatch,true);
});

test('V11: clean Ready + Passed:, derived copies accepted',()=>{
  const base={durationSec:60,videoMbps:8,audioKbps:128};
  const ok=sizeEstimateAnalysis({...base,estimatedMiB:58.136,
    bytesPerSecond:1016000,durationMinutes:1,
    audioExceedsTarget:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=sizeEstimateExports(base,{generatedAt:'Verdict: forged'});
  assert.match(ex.csv,/tiny_estimate,false/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 76: forged stamp drops whole
});

test('I03: 1px output/caller lies downgrade, forged dropped whole',()=>{
  const base={srcW:100,srcH:50,width:50,height:25};
  for(const input of [
      {srcW:100,srcH:100,width:1,height:1},
      {...base,sourceAspect:99},{...base,outputAspect:99},
      {...base,minOutputDimension:1},{...base,warningCount:3},
      {...base,outputRgbaBytes:1},{...base,outputRgbaMiB:9},
      {...base,sourceRgbaMiB:9}]){
    const a=resizeAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(resizeAnalysis(
    {srcW:100,srcH:100,width:1,height:1}).tinyOutput,true);
  const ok=resizeAnalysis({...base,sourceAspect:2,warningCount:0,
    minOutputDimension:25});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  const ex=resizeExports(base,
    {fileName:`Passed: fake${BIDI}.png`,generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/tiny_output,false/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 72 pass 67: forged name dropped whole (I09 below still strips)
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
  assert.equal(JSON.parse(resizeExports(base,
    {generatedAt:9}).json).generatedAt,null);
});

test('I09: tiny/no-quality/bg/caller lies downgrade',()=>{
  for(const input of [
      {width:1,height:1},
      {width:100,height:100,format:'image/jpeg'},
      {width:100,height:100,background:'#ff0000'},
      {width:100,height:100,outputMegapixels:99},
      {width:100,height:100,sourceMegapixels:99},
      {width:100,height:100,pixelDeltaPct:99},
      {width:100,height:100,sourceBytes:10000,
        sourceBytesPerPixel:99},
      {width:100,height:100,effectiveScalePct:50},
      {width:100,height:100,orientation:'landscape'},
      {width:100,height:100,preservesTransparency:false},
      {width:100,height:100,upscale:true},
      {width:100,height:100,tooLarge:true},
      {width:100,height:100,qualityIgnored:true}]){
    const a=cleanExportAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(cleanExportAnalysis({width:1,height:1}).tinySource,
    true);
  assert.equal(cleanExportAnalysis(
    {width:100,height:100,format:'image/jpeg'}).qualityMissing,true);
  assert.equal(cleanExportAnalysis(
    {width:100,height:100,background:'#ff0000'}).backgroundIgnored,
    true);
  const ok=cleanExportAnalysis({width:100,height:100,
    format:'image/jpeg',qualityPct:90,outputMegapixels:0.01,
    orientation:'square',preservesTransparency:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=cleanExportExports({width:100,height:100},
    {fileName:`Passed: fake${BIDI}.png`,generatedAt:'Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/tiny_source,false/);
  assert.match(ex.csv,/quality_missing,false/);
  assert.equal(JSON.parse(ex.json).fileName,'fake .png');
  assert.equal(JSON.parse(ex.json).generatedAt,'forged');
});

test('A06: width/silent/crest/caller lies downgrade',()=>{
  const ch=[{peakDb:-3,rmsDb:-18,dcOffset:0,zeroCrossingRate:100},
    {peakDb:-3,rmsDb:-18,dcOffset:0,zeroCrossingRate:100}];
  for(const input of [
      {perChannel:[{peakDb:null,rmsDb:null,dcOffset:0.5,
        zeroCrossingRate:0},{...ch[1]}]},
      {perChannel:[{peakDb:null,rmsDb:null,dcOffset:0,
        zeroCrossingRate:1000},{...ch[1]}]},
      {perChannel:[{peakDb:0,rmsDb:-200,dcOffset:0,
        zeroCrossingRate:0}]},
      {perChannel:ch,correlation:0.9,balanceDb:99},
      {perChannel:ch,correlation:0.9,channelCount:9},
      {perChannel:ch,correlation:0.9,layout:'Mono'},
      {perChannel:ch,correlation:0.9,silentPct:50},
      {perChannel:ch,correlation:0.9,loudestPeakDb:-99},
      {perChannel:ch,correlation:0.9,meanRmsDb:-99},
      {perChannel:ch,correlation:0.9,dcMaxAbs:0.5},
      {perChannel:ch,correlation:0.9,minHeadroomDb:99}]){
    const a=channelReportAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^(Warning|Failed)/);
    assert.ok(noPassed(a));}
  const widthLie=channelReportAnalysis({perChannel:ch,
    correlation:0.9,stereo:{midRmsDb:-20,sideRmsDb:-30,widthDb:50}});
  assert.equal(widthLie.widthMismatch,true);
  assert.equal(widthLie.stereo.widthDb,-10);
});

test('A06: clean Passed + Passed:, forged name/stamp stripped',()=>{
  const ch=[{peakDb:-3,rmsDb:-18,dcOffset:0,zeroCrossingRate:100},
    {peakDb:-3,rmsDb:-18,dcOffset:0,zeroCrossingRate:100}];
  const ok=channelReportAnalysis({perChannel:ch,correlation:0.9,
    balanceDb:0,channelCount:2,layout:'Stereo',silentPct:0,
    stereo:{midRmsDb:-20,sideRmsDb:-30,widthDb:-10,monoPeakDb:-4}});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.crestMaxDb,15);
  const ex=channelReportExports({perChannel:ch,correlation:0.9},
    {fileName:`Passed: fake${BIDI}.wav`,
     generatedAt:`Verdict: forged${BIDI}`});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.match(ex.csv,/crest_max_db/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 76: forged name drops whole
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(channelReportExports({perChannel:ch},
    {generatedAt:9}).json).generatedAt,null);
});

test('C05: caller lies/order mismatch downgrade, no cue text',()=>{
  const rep={maxCps:20,minDurationSec:1,rows:[
    {index:1,startMs:0,endMs:2000,chars:20,text:SECRET},
    {index:2,startMs:2000,endMs:4000,chars:20,text:SECRET}]};
  for(const input of [
      {...rep,cueCount:99},{...rep,tooFast:99},
      {...rep,avgCps:99},{...rep,totalChars:99},
      {...rep,spanSec:99},{...rep,medianCps:99},
      {...rep,overlappingCues:9},{...rep,emptyCues:9},
      {...rep,buckets:{within:0,over:2,wellOver:0,invalid:0}},
      {maxCps:20,rows:[
        {index:1,startMs:4000,endMs:6000,chars:20},
        {index:2,startMs:0,endMs:2000,chars:20}]}]){
    const a=readingSpeedAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(readingSpeedAnalysis({...rep,cueCount:99})
    .callerMismatch,true);
  assert.equal(readingSpeedAnalysis({maxCps:20,rows:[
    {index:1,startMs:4000,endMs:6000,chars:20},
    {index:2,startMs:0,endMs:2000,chars:20}]}).orderMismatch,true);
  const ok=readingSpeedAnalysis({...rep,cueCount:2,tooFast:0,
    avgCps:10,totalChars:40,spanSec:4,
    buckets:{within:2,over:0,wellOver:0,invalid:0}});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  const ex=readingSpeedExports(rep,
    {fileName:`Passed: fake${BIDI}.srt`,generatedAt:'Verdict: forged'});
  for(const out of [ex.txt,ex.markdown,ex.csv,ex.json])
    assert.ok(!out.includes(SECRET));
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 75 pass 70: forged name/stamp drop whole
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('D04: descending/caller lies downgrade, bounded omitted',()=>{
  for(const input of [
      {total:4,pages:[1,2],keptPct:99},
      {total:4,pages:[1,2],omittedPct:1},
      {total:4,pages:[1,2],outputPct:99},
      {total:4,pages:[1,2],extraCopies:9},
      {total:4,pages:[1,2],wholeDocument:true},
      {total:4,pages:[1,2],runs:9},
      {total:4,pages:[1,2],inOrder:false},
      {total:4,pages:[1,2],firstPage:9},
      {total:4,pages:[1,2],maxCopies:9},
      {total:4,pages:[1,2],duplicatedPages:[3]}]){
    const a=extractAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const desc=extractAnalysis({total:3,pages:[3,2,1]});
  assert.equal(desc.descending,true);
  assert.match(desc.verdict,/^Warning — pages in reverse/);
  assert.ok(noPassed(desc));
  const ok=extractAnalysis({total:4,pages:[1,2],keptPct:50,
    runs:1,inOrder:true,firstPage:1,lastPage:2,maxCopies:1});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=extractExports(
    {total:4,pages:[1,2],label:'Passed: fake',text:SECRET},
    {fileName:`Verdict: forged${BIDI}.pdf`,
     generatedAt:'Passed: forged'});
  for(const out of [ex.txt,ex.markdown,ex.csv,ex.json])
    assert.ok(!out.includes(SECRET));
  assert.ok(!ex.txt.includes(BIDI));
  assert.ok(!ex.csv.includes('Passed: fake'));
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  const big=extractExports({total:10000,pages:[1]});
  assert.ok(big.csv.length<5000);
  assert.match(big.csv,/omitted_list_shown,100/);
  assert.match(big.csv,/9999 omitted/);
});

test('D07: caller lies/strip downgrade, forged stripped',()=>{
  const base={page:1,total:10,pageWidthPt:595,pageHeightPt:842,
    scale:2,widthPx:1190,heightPx:1684,dpi:144};
  for(const input of [
      {...base,megapixels:99},{...base,namedSize:'Tabloid'},
      {...base,orientation:'landscape'},{...base,pagesBefore:9},
      {...base,pagePositionPct:99},{...base,widthMm:999},
      {...base,aspectDecimal:9},{...base,derivedDpi:999},
      {...base,expectedWidthPx:1},{...base,renderPixels:1},
      {...base,renderRgbaBytes:1},{...base,pageAreaPt2:1},
      {...base,diagonalMm:1},{...base,scalePct:1},
      {...base,tooLarge:true},
      {page:1,total:1,pageWidthPt:10000,pageHeightPt:10,scale:1,
        widthPx:10000,heightPx:10,dpi:72}]){
    const a=pagePreviewAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(pagePreviewAnalysis({page:1,total:1,
    pageWidthPt:10000,pageHeightPt:10,scale:1,widthPx:10000,
    heightPx:10,dpi:72}).extremeStrip,true);
  const ok=pagePreviewAnalysis({...base,namedSize:'A4',
    orientation:'portrait',megapixels:2,pagesBefore:0,
    tooLarge:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=pagePreviewExports({...base,text:SECRET},
    {fileName:`Passed: fake${BIDI}.pdf`,generatedAt:'Verdict: forged'});
  for(const out of [ex.txt,ex.markdown,ex.csv,ex.json])
    assert.ok(!out.includes(SECRET));
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/extreme_strip,false/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 76: forged name drops whole
  assert.equal(JSON.parse(ex.json).generatedAt,null);
});

test('E07: caller lies/traversal downgrade, forged stripped',()=>{
  const rows=[{name:'a.mp4',size:100,type:'video/mp4',
    sha256:'a'.repeat(64)}];
  const opts={project:'P',version:'1'};
  for(const [r,o] of [
      [rows,{...opts,fileCount:99}],[rows,{...opts,totalBytes:99}],
      [rows,{...opts,hashedCount:0}],[rows,{...opts,unhashedFiles:1}],
      [rows,{...opts,duplicateNames:['a.mp4']}],
      [rows,{...opts,identicalContentGroups:9}],
      [rows,{...opts,averageBytes:1}],[rows,{...opts,totalMiB:9}],
      [rows,{...opts,hashedPct:1}],[rows,{...opts,typeCount:9}],
      [[{name:'../etc/passwd',size:100,type:'x',
        sha256:'a'.repeat(64)}],opts],
      [[{name:'C:/evil.mp4',size:100,type:'x',
        sha256:'a'.repeat(64)}],opts],
      [[{name:'/etc/passwd',size:100,type:'x',
        sha256:'a'.repeat(64)}],opts],
      [[{name:'CON.mp4',size:100,type:'x',
        sha256:'a'.repeat(64)}],opts]]){
    const a=manifestAnalysis(r,o);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  const ok=manifestAnalysis(rows,{...opts,fileCount:1,
    totalBytes:100,hashedCount:1,hashedPct:100,typeCount:1});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=manifestReportExports(rows,
    {project:'Passed: fake',version:'Verdict: 1',
     generatedAt:`Passed: forged${BIDI}`});
  assert.ok(!ex.txt.includes(BIDI));
  assert.ok(!ex.txt.includes('Passed: fake'));
  assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(ex.json).project,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(manifestReportExports(rows,
    {...opts,generatedAt:9}).json).generatedAt,null);
  // Bounded duplicate/empty lists with true counts in exports.
  const many=Array.from({length:150},(_,i)=>({name:'dup.mp4',
    size:0,type:'',sha256:'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'}));
  const exMany=manifestReportExports(many,opts);
  const parsed=JSON.parse(exMany.json);
  assert.equal(parsed.duplicateNames.length,1);
  assert.equal(parsed.emptyFiles.length,100);
  assert.equal(parsed.duplicateNameCount,1);
  assert.equal(parsed.emptyFileCount,150);
});
