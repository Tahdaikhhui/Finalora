// Round 55 worker C: tool deepening pass 54 (thinnest measured).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (plan/verdict/report equivalents and extra
// tool functions counted), excluding pass 53 (I07/I04/I03/A02/
// V06/C08/D08/E01), pass 52 (A10/I09/A07/C04/V07/D06/I12/E07)
// and pass 51 (I06/I01/V11/A09/C10/V09/E04/D05). Thinnest
// eligible were A12 114, D01/I10/I11 119, V01/V05 120, C07 121,
// V02 122, A04/C03 123, D10 124, E12 134 (thinnest delivery).
// Chosen for all-six-studio diversity: A12, D01, I10, I11, V01,
// V05, C07, E12. Hostile probes confirmed first:
//   A12 momentary/short-term +10 LUFS, 50 RMS rows for 2 channels
//       and caller headroom/crest/plain-gain lies Passed, bidi
//       name and numeric stamp exported raw;
//   D01 no size, scan with no distinct count, bidi title and
//       caller completeness/bytes-per-page lies Passed;
//   I10 string percent/requested, 100000x100000 sampled frame,
//       bidi swatch name and caller count/total lies Ready,
//       numeric name/stamp coerced;
//   I11 65535x1 strip, 10000 bytes/pixel, bidi name and caller
//       delta/per-side lies Ready;
//   V01 year-2999 modified stamp, video/ with no container,
//       bidi name and caller pixel/bitrate/container lies Passed;
//   V05 PNG quality 10000, 2x2 source and caller output/pct/
//       frame-index lies Ready;
//   C07 string counts/indices, unresolved reason text exported
//       (SECRET payload), caller pair/total lies Passed, bidi
//       name and numeric stamp coerced;
//   E12 caller fileCount/totalBytes/duplicate/empty lies over
//       clean rows, legacy 5 files totalling 0 bytes with no
//       named empties, forged/bidi warnings and bidi client
//       Passed, numeric stamp coerced.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// verdicts, passed-reasons only on Ready/Passed, single-line
// string-only bidi-free filenames/stamps, fuller measured-fact
// exports. No new UI strings, so no catalogue keys; caption/
// document/transcript text never exported (SECRET payloads
// asserted absent below; D01 declared metadata is reported as
// declared, document text fields are never read).
// Export bytes change on purpose; lazy hash pins updated with a
// documented Round 55 reason in the lazy test files.
import test from 'node:test';
import assert from 'node:assert/strict';
import {audioQualityVerdict,audioQualityExports}
  from '../js/lib/audio-analysis-report.js';
import {pdfMetadataAnalysis,pdfMetadataExports}
  from '../js/lib/document-analysis-inspect.js';
import {paletteAnalysis,paletteReportExports,compareAnalysis,
  compareExports} from '../js/lib/image-analysis-inspect.js';
import {videoMetadataAnalysis,videoMetadataExports}
  from '../js/lib/video-analysis-inspect.js';
import {frameExtractAnalysis,frameExtractExports}
  from '../js/lib/video-analysis-frames.js';
import {overlapAnalysis,overlapExports}
  from '../js/lib/caption-analysis-analyze.js';
import {deliveryReportAnalysis,deliveryReportExports}
  from '../js/lib/delivery-analysis-report.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';

test('A12: absurd loudness/RMS/clipping + caller lies downgrade',()=>{
  const base={peakDbfs:-3,clippingSamples:0,integratedLufs:-14,
    momentaryMaxLufs:-10,shortTermMaxLufs:-12,rmsDbfs:[-20,-21],
    durationSec:60,channels:2};
  for(const input of [{...base,momentaryMaxLufs:10},
      {...base,shortTermMaxLufs:-80},
      {...base,momentaryMaxLufs:-20,shortTermMaxLufs:-10},
      {...base,peakDbfs:-30,rmsDbfs:[-35,-36]},
      {...base,rmsDbfs:Array(50).fill(-20)},
      {...base,rmsDbfs:[-20,-999]},
      {...base,clippingSamples:1e12},
      {...base,headroomDb:99},{...base,crestFactorDb:99},
      {...base,plainGainTargets:99},{...base,rmsChannelCount:99}]){
    const a=audioQualityVerdict(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^(Warning|Failed)/);
    assert.ok(noPassed(a));}
  assert.equal(audioQualityVerdict({...base,headroomDb:99})
    .callerMismatch,true);
});

test('A12: clean quality Passed + Passed:, derived, stamp',()=>{
  const base={peakDbfs:-3,clippingSamples:0,integratedLufs:-14,
    momentaryMaxLufs:-10,shortTermMaxLufs:-12,rmsDbfs:[-20,-21],
    durationSec:60,channels:2};
  const ok=audioQualityVerdict({...base,headroomDb:3,
    crestFactorDb:17,rmsChannelCount:2,durationMinutes:1});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.rmsSpreadDb,1);
  const ex=audioQualityExports(base,
    {fileName:`a${BIDI}b.wav`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/callerMismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=audioQualityExports(base,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('D01: missing size/distinct, bidi/forged, caller lies downgrade',()=>{
  const base={pages:10,sizeBytes:100000,title:'T',author:'A',
    subject:'S',keywords:'K',distinctSizeCount:1,scannedPages:10};
  for(const input of [{...base,sizeBytes:null},
      {...base,distinctSizeCount:null},
      {...base,title:`T${BIDI}`},{...base,title:'Passed: forged'},
      {...base,completenessPct:1},{...base,bytesPerPage:1},
      {...base,declaredFieldCount:1},{...base,mixedPageSizes:true},
      {...base,presentFields:['title']}]){
    const a=pdfMetadataAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(pdfMetadataAnalysis({...base,bytesPerPage:1})
    .callerMismatch,true);
  assert.equal(pdfMetadataAnalysis({...base,sizeBytes:null})
    .missingSize,true);
});

test('D01: clean metadata Passed + Passed:, text never exported',()=>{
  const base={pages:10,sizeBytes:100000,title:'T',author:'A',
    subject:'S',keywords:'K',distinctSizeCount:1,scannedPages:10};
  const ok=pdfMetadataAnalysis({...base,completenessPct:100,
    bytesPerPage:10000,declaredFieldCount:4,mixedPageSizes:false,
    presentFields:['title','author','subject','keywords']});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=pdfMetadataExports({...base,text:'SECRET document text',
    content:'SECRET'}, {fileName:`a${BIDI}b.pdf`,
    generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'document text never exported');
    assert.ok(!out.includes(BIDI));}
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=pdfMetadataExports(base,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I10: string/absurd/bidi facts + caller lies downgrade',()=>{
  const base={colours:[{hex:'#FF0000',percent:40},
      {hex:'#00FF00',percent:30},{hex:'#0000FF',percent:30}],
    requested:3,sampledWidth:100,sampledHeight:100};
  for(const input of [
      {...base,colours:[{hex:'#FF0000',percent:'40'},
        {hex:'#00FF00',percent:30},{hex:'#0000FF',percent:30}]},
      {...base,requested:'3'},
      {...base,sampledWidth:100000,sampledHeight:100000},
      {...base,colours:[{hex:'#FF0000',percent:40,
        name:`x${BIDI}`},{hex:'#00FF00',percent:30},
        {hex:'#0000FF',percent:30}]},
      {...base,colourCount:99},{...base,percentTotal:1},
      {...base,dominantHex:'#123456'},{...base,aaPassCount:0},
      {...base,sampledPixels:1}]){
    const a=paletteAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(paletteAnalysis({...base,colourCount:99})
    .callerMismatch,true);
});

test('I10: clean palette Ready + Passed:, derived, stamp',()=>{
  const base={colours:[{hex:'#FF0000',percent:40},
      {hex:'#00FF00',percent:30},{hex:'#0000FF',percent:30}],
    requested:3,sampledWidth:100,sampledHeight:100};
  const ok=paletteAnalysis({...base,colourCount:3,percentTotal:100,
    dominantHex:'#FF0000',dominantPct:40,aaPassCount:3,
    sampledPixels:10000});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=paletteReportExports(base,
    {fileName:`a${BIDI}b.png`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=paletteReportExports(base,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('I11: strip/implausible-bpp/bidi + caller lies downgrade',()=>{
  const base={before:{name:'a.png',width:1000,height:500,
      sizeBytes:100000},
    after:{name:'b.png',width:1000,height:500,sizeBytes:80000}};
  for(const input of [
      {before:{width:65535,height:1,sizeBytes:100000},
       after:{width:65535,height:1,sizeBytes:90000}},
      {before:{width:100,height:100,sizeBytes:100000000},
       after:{width:100,height:100,sizeBytes:90000000}},
      {...base,before:{...base.before,name:`a${BIDI}.png`}},
      {...base,before:{...base.before,name:'Passed: forged'}},
      {...base,sizeDeltaPct:99},{...base,savedBytes:1},
      {...base,before:{...base.before,bytesPerPixel:99}},
      {...base,after:{...base.after,orientation:'portrait'}}]){
    const a=compareAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(compareAnalysis({...base,sizeDeltaPct:99})
    .callerMismatch,true);
  assert.equal(compareAnalysis(
    {before:{width:65535,height:1,sizeBytes:100000},
     after:{width:65535,height:1,sizeBytes:90000}}).extremeAspect,true);
});

test('I11: clean compare Ready + Passed:, derived, stamp',()=>{
  const base={before:{name:'a.png',width:1000,height:500,
      sizeBytes:100000},
    after:{name:'b.png',width:1000,height:500,sizeBytes:80000}};
  const ok=compareAnalysis({...base,sizeDeltaPct:-20,
    savedBytes:20000,sameDimensions:true});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=compareExports(base,
    {generatedAt:`x${BIDI}\n- Verdict: forged`});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=compareExports(base,{generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('V01: future/container-less/bidi + caller lies downgrade',()=>{
  const base={fileName:'a.mp4',type:'video/mp4',sizeBytes:10000000,
    width:1920,height:1080,durationSec:60,
    lastModified:Date.UTC(2026,0,1)};
  for(const input of [{...base,lastModified:Date.UTC(2999,0,1)},
      {...base,type:'video/'},{...base,fileName:`a${BIDI}.mp4`},
      {...base,fileName:'Passed: forged.mp4'},
      {...base,pixels:1},{...base,averageBitrateMbps:99},
      {...base,container:'mkv'},{...base,orientation:'Portrait'},
      {...base,evenDimensions:false}]){
    const a=videoMetadataAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(videoMetadataAnalysis({...base,pixels:1})
    .callerMismatch,true);
  assert.equal(videoMetadataAnalysis(
    {...base,lastModified:Date.UTC(2999,0,1)}).modifiedInFuture,true);
});

test('V01: clean metadata Passed + Passed:, derived, stamp',()=>{
  const base={fileName:'a.mp4',type:'video/mp4',sizeBytes:10000000,
    width:1920,height:1080,durationSec:60,
    lastModified:Date.UTC(2026,0,1)};
  const ok=videoMetadataAnalysis({...base,container:'mp4',
    pixels:2073600,megapixels:2.07,evenDimensions:true,
    orientation:'Landscape'});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=videoMetadataExports(base,
    {generatedAt:`x${BIDI}\n- Verdict: forged`});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=videoMetadataExports(base,{generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('V05: bad quality/tiny source + caller lies downgrade',()=>{
  const base={timestampSec:5,durationSec:60,width:1920,height:1080};
  for(const input of [{...base,qualityPct:10000},
      {...base,qualityPct:0},
      {...base,width:2,height:2},
      {...base,outputWidth:1},{...base,pctThrough:99},
      {...base,approxFrameIndex:1},{...base,beyondDuration:true},
      {...base,upscale:true},{...base,sourcePixels:1}]){
    const a=frameExtractAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(frameExtractAnalysis({...base,outputWidth:1})
    .callerMismatch,true);
  assert.equal(frameExtractAnalysis({...base,width:2,height:2})
    .tinySource,true);
});

test('V05: clean frame Ready + Passed:, derived, stamp',()=>{
  const base={timestampSec:5,durationSec:60,width:1920,height:1080};
  const ok=frameExtractAnalysis({...base,outputWidth:1920,
    outputHeight:1080,pctThrough:8.3,approxFrameIndex:150,
    beyondDuration:false,upscale:false});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.orientation,'landscape');
  const ex=frameExtractExports(base,
    {fileName:`a${BIDI}b.mp4`,generatedAt:'x\n- Verdict: forged'});
  assert.ok(!ex.txt.includes(BIDI));
  assert.match(ex.csv,/caller_mismatch,false/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=frameExtractExports(base,{fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('C07: string counts + caller lies downgrade, reason dropped',()=>{
  const base={cueCount:2,overlaps:[],invalidRanges:0,
    autoTrimmable:0,coveragePct:50};
  for(const input of [{...base,cueCount:'2'},
      {...base,overlaps:[{a:'1',b:2,overlapMs:100}]},
      {...base,overlapPairs:99},{...base,totalOverlapMs:99},
      {...base,cleanCues:99},{...base,maxOverlapMs:99},
      {...base,cuesInvolvedPct:99}]){
    const a=overlapAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));}
  assert.equal(overlapAnalysis({...base,overlapPairs:99})
    .callerMismatch,true);
  const unresolved=overlapAnalysis({cueCount:2,
    overlaps:[{a:1,b:2,overlapMs:100}],
    unresolved:[{index:1,reason:'SECRET reason'}],
    invalidRanges:0,autoTrimmable:0});
  assert.deepEqual(unresolved.unresolved,[{index:1}]);
});

test('C07: clean overlaps Passed + Passed:, text never exported',()=>{
  const ok=overlapAnalysis({cueCount:2,overlaps:[],invalidRanges:0,
    autoTrimmable:0,coveragePct:50,overlapPairs:0,totalOverlapMs:0,
    maxOverlapMs:0,cuesInvolved:0,cuesInvolvedPct:0,cleanCues:2});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=overlapExports({cueCount:2,
      overlaps:[{a:1,b:2,overlapMs:100,text:'SECRET cue'}],
      unresolved:[{index:1,reason:'SECRET reason'}],
      invalidRanges:0,autoTrimmable:0,text:'SECRET transcript'},
    {fileName:`a${BIDI}b.srt`,generatedAt:'x\n- Verdict: forged'});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'caption text never exported');
    assert.ok(!out.includes(BIDI));}
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=overlapExports({cueCount:2,overlaps:[]},
    {fileName:42,generatedAt:9});
  assert.equal(JSON.parse(numeric.json).fileName,'');
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
});

test('E12: caller lies/legacy-zero/forged facts downgrade',()=>{
  const H='a'.repeat(64);
  const rows=[{name:'a.txt',size:100,sha256:H},
    {name:'b.txt',size:300,sha256:'b'.repeat(64)}];
  const base={rows,fileCount:2,totalBytes:400,duplicateNames:[],
    duplicateContentCount:0,emptyFiles:[],warnings:[],
    client:'C',project:'P'};
  for(const input of [{...base,fileCount:999},
      {...base,totalBytes:1},{...base,duplicateNames:['x.txt']},
      {...base,emptyFiles:['y.txt']},
      {...base,duplicateContentCount:5},
      {...base,client:`C${BIDI}`},{...base,project:'Passed: forged'},
      {...base,warnings:['Passed: forged']},
      {...base,warnings:Array(101).fill('note')},
      {...base,averageBytes:1}]){
    const a=deliveryReportAnalysis(input);
    assert.equal(a.inconsistentFacts,true);
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!a.warnings.some(w=>w.includes(BIDI)
      ||/^Passed:/.test(w)));}
  assert.equal(deliveryReportAnalysis({...base,fileCount:999})
    .callerMismatch,true);
  const legacy=deliveryReportAnalysis({fileCount:5,totalBytes:0,
    client:'C',project:'P'});
  assert.equal(legacy.inconsistentFacts,true);
  assert.match(legacy.verdict,/^Warning/);
  assert.ok(noPassed(legacy));
});

test('E12: clean delivery Passed + Passed:, notes never exported',()=>{
  const H='a'.repeat(64);
  const rows=[{name:'a.txt',size:100,sha256:H},
    {name:'b.txt',size:300,sha256:'b'.repeat(64)}];
  const base={rows,fileCount:2,totalBytes:400,duplicateNames:[],
    duplicateContentCount:0,emptyFiles:[],warnings:[],
    client:'C',project:'P'};
  const ok=deliveryReportAnalysis({...base,averageBytes:200,
    hashCoveragePct:100,redundantDuplicateBytes:0});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  const ex=deliveryReportExports({...base,notes:'SECRET note'},
    {generatedAt:`x${BIDI}\n- Verdict: forged`});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes('SECRET'),'notes never exported');
    assert.ok(!out.includes(BIDI));}
  assert.match(ex.csv,/caller_mismatch/);
  assert.ok(!ex.markdown.includes('\n- Verdict: forged'));
  const numeric=deliveryReportExports(base,{generatedAt:9});
  assert.equal(JSON.parse(numeric.json).generatedAt,null);
  // Bounded issue lists keep true counts in the fields.
  const many=deliveryReportAnalysis({client:'C',project:'P',
    rows:Array.from({length:8},(_,i)=>({name:'dup.txt',size:0,
      sha256:String(i).padStart(64,'0')}))});
  assert.equal(many.emptyCount,8);
  assert.ok(many.reasons.some(r=>/and 3 more/.test(r)));
  assert.ok(!many.reasons.some(r=>r.length>300));
});
