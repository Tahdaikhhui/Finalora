// Round 76 tool pass 71 (thinnest measured, avoiding pass
// 61-70 sets D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/
// I01/E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/C08/
// D08/E06; A07/I06/V05/C07/D11/E11; A12/V12/I07/C10/D05/E04;
// A01/V09/I03/C11/D02/E01; A10/V08/I08/C01/D06/E12; A08/V01/
// I10/C09/D03/E07; A11/V10/I11/C05/D04/E08).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (incl. its plan/summary helper where the
// tool has one). Thinnest eligible per studio were A06 193
// (A05 195), V11 164, I05 171 (I09 187, I15 194, I14 196),
// C12 253 (C02 235 is the C01/C02 shared validator deepened
// in pass 68, so C12 is the thinnest distinct caption tool),
// D07 188, E05 43 (E02 48; both handler-only, so E05 gained
// analysis+exports in delivery-analysis-integrity.js).
// Hostile probes confirmed before the fix (all stayed
// Passed/Ready or exported raw): caller derived-copy lies on
// every tool, forged/bidi name/stamp/format/engine exporting
// SECRET in most formats, A06 per-row derived lies, I05
// reserved/traversal names and 2,000-row exports unbounded,
// C12 stats cue/empty-count lies, overlap rows carrying cue
// text and 2,000-row overlap/batch exports unbounded, D07
// used scale above requested, E05 handler report exporting
// forged name/matched-name/note/stamp and matching on
// negative/fractional/string sizes and absurd listing counts.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Passed/Ready,
// forged/bidi/control names/stamps/labels dropped whole
// (SECRET never exported), bounded lists with true counts,
// fuller exports, caption/document text never exported, no
// new i18n keys. Newline-only names stay single-line
// sanitised (pinned); A06 widthDb contradicting side-mid
// still only flags widthMismatch (pinned, round64).
// Handler-legitimate inputs stay legitimate: A06 measured
// perChannel/correlation/stereo, V11 duration/bitrates/target,
// I05 loaded name/width/height/size + format/quality, C12
// captionStats stats + analyzeCues overlaps and batch
// summarize rows (valid/errors/overlaps), D07 pagePreviewPlan
// spread + rotation/canvas, E05 file name/size/actual +
// parseExpectedHash parsed shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import {channelReportAnalysis,channelReportExports}
  from '../js/lib/audio-analysis-inspect.js';
import {sizeEstimateAnalysis,sizeEstimateExports}
  from '../js/lib/video-analysis-encode.js';
import {batchImagePlan,batchImageAnalysis,batchImageExports}
  from '../js/lib/image-analysis-compose.js';
import {captionQualityAnalysis,captionQualityExports,
  captionBatchAnalysis,captionBatchExports}
  from '../js/lib/caption-analysis-validate.js';
import {pagePreviewAnalysis,pagePreviewExports}
  from '../js/lib/document-analysis-render.js';
import {hashVerifyAnalysis,hashVerifyExports}
  from '../js/lib/delivery-analysis-integrity.js';
import {hashVerifyReport} from '../js/tools/delivery.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRET';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forged=`Passed: ${SECRET}${BIDI}`;
const forgedStamp=`Verdict: ${SECRET}${BIDI}`;

test('A06 pass71: caller/row lies, forged name/stamp, bounded',()=>{
  const ch=[{peakDb:-3,rmsDb:-18,dcOffset:0,zeroCrossingRate:100},
    {peakDb:-4,rmsDb:-19,dcOffset:0,zeroCrossingRate:90}];
  const base={perChannel:ch,correlation:0.9,
    stereo:{midRmsDb:-20,sideRmsDb:-30,widthDb:-10,monoPeakDb:-4}};
  const ok=channelReportAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.match(channelReportAnalysis({...base,...ok}).verdict,
    /^Passed/);
  // Width contradicting side-mid still only flags (round64 pin).
  const widthLie=channelReportAnalysis({...base,
    stereo:{midRmsDb:-20,sideRmsDb:-30,widthDb:50}});
  assert.equal(widthLie.widthMismatch,true);
  assert.match(widthLie.verdict,/^Passed/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {silentChannels:[1]},{clippingChannels:[1]},
      {dcWarningChannels:[1]},{crestMaxDb:99},
      {widthMismatch:true},{channels:[{channel:9}]},
      {correlation:'0.9'},
      {perChannel:[{...ch[0],headroomDb:99},ch[1]]},
      {perChannel:[{...ch[0],crestFactorDb:1},ch[1]]},
      {perChannel:[{...ch[0],silent:true},ch[1]]},
      {perChannel:[{...ch[0],channel:9},ch[1]]}]){
    const a=channelReportAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=channelReportExports(base,
    {fileName:`${forged}.wav`,generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);assert.match(ex.csv,/channels_supplied/);
  assert.equal(JSON.parse(channelReportExports(base,
    {fileName:'a\nb.wav'}).json).fileName,'a b.wav');
  const many=channelReportExports(
    {perChannel:Array.from({length:200},()=>ch[0])});
  assert.equal(many.analysis.channels.length,64);
  assert.equal(many.analysis.channelsSupplied,200);
  assert.equal(many.analysis.channelsTruncated,true);
  assert.match(many.txt,/bounded at 64 of 200/);
});

test('V11 pass71: caller lies, forged name/stamp',()=>{
  const base={durationSec:600,videoMbps:5,audioKbps:192,
    targetBytes:500e6};
  const ok=sizeEstimateAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(sizeEstimateAnalysis({...base,...ok}).verdict,
    /^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {audioDominant:true},{tinyEstimate:true},
      {videoMiB:99},{audioMiB:99}]){
    const a=sizeEstimateAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=sizeEstimateExports(base,
    {fileName:`${forged}.mp4`,generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);assert.match(ex.csv,/target_mib/);
  assert.equal(JSON.parse(sizeEstimateExports(base,
    {fileName:'a\nb.mp4'}).json).fileName,'a b.mp4');
});

test('I05 pass71: caller/name lies, bounded exports',()=>{
  const items=[{name:'a.jpg',width:800,height:600,size:50000},
    {name:'b.jpg',width:4000,height:3000,size:900000}];
  const plan=batchImagePlan(items,{ext:'jpg',maxWidth:1920});
  const opts={format:'image/jpeg',quality:85};
  const ok=batchImageAnalysis(plan,opts);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(batchImageAnalysis({...plan,...ok},opts).verdict,
    /^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {callerMismatch:true},{count:99},{unchanged:99},
      {totalMiB:99},{resizedPct:1},{totalMegapixels:99},
      {outputPixels:1},{outputMegapixels:99},
      {meanBytesPerPixel:99},{callerResizedDisagrees:true},
      {encodedBytes:123},{warnings:[forged]},
      {suppliedRows:99},{rowsTruncated:true}]){
    const a=batchImageAnalysis({...plan,...lie},opts);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  for(const it of [[{name:`${forged}.jpg`,width:800,height:600,
        size:50000}],
      [{name:'CON.jpg',width:800,height:600,size:50000}],
      [{name:`../${SECRET}.jpg`,width:800,height:600,size:50000}],
      [{name:'a.jpg',width:1,height:1,size:50000}],
      [{name:'a.jpg',width:800,height:600,size:0}]]){
    const a=batchImageAnalysis(batchImagePlan(it));
    assert.equal(a.inconsistentFacts,true,it[0].name);
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    cleanExports(batchImageExports(it,
      {generatedAt:forgedStamp}));}
  const aspect=batchImageAnalysis({rows:[{name:'a.jpg',width:800,
    height:600,sizeBytes:50000,outputName:'a.jpg',outWidth:800,
    outHeight:10,resized:false}],maxWidth:1920,ext:'jpg'});
  assert.equal(aspect.inconsistentFacts,true);
  assert.ok(noPassed(aspect));
  const fmt=batchImageAnalysis(plan,
    {format:`image/jpeg ${SECRET}${BIDI}`,quality:85});
  assert.equal(fmt.format,null);assert.equal(fmt.inconsistentFacts,true);
  assert.ok(!JSON.stringify(fmt).includes(SECRET));
  const many=batchImageExports(Array.from({length:2000},
    (_,i)=>({name:`f${i}.jpg`,width:800,height:600,size:50000})),
    {generatedAt:forgedStamp});
  assert.equal(many.analysis.count,2000);
  assert.equal(many.analysis.rowsTruncated,true);
  assert.equal(JSON.parse(many.json).rows.length,500);
  assert.ok(many.csv.split('\n').length<=502);
  assert.match(many.txt,/bounded at 500 of 2000/);
  cleanExports(many);
  assert.equal(batchImagePlan(
    [{name:'a\nb.jpg',width:800,height:600,size:50000}])
    .rows[0].name,'a b.jpg');
});

test('C12 pass71: caller/stats lies, forged name, bounded',()=>{
  const base={format:'srt',cueCount:10,structuralErrors:0,
    overlaps:[],avgCps:12,tooFast:0,longLineCues:0,emptyCues:0,
    stats:{cueCount:10,spanSec:60,coveredSec:48,coveragePct:80,
      longestGapSec:1,shortestCueSec:1,longestCueSec:4,
      gapsOver2s:0,nonPositiveCues:0,emptyCues:0}};
  const ok=captionQualityAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.match(captionQualityAnalysis({...base,...ok}).verdict,
    /^Passed/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {overlapPairs:9},{totalOverlapMs:99},{maxOverlapMs:99},
      {coveragePct:1},{uncoveredSec:99},{cuesPerMinute:99},
      {totalOverlapSec:9},{gapsOver2s:2},{nonPositiveCues:1},
      {suppliedOverlapPairs:9},{overlapsTruncated:true},
      {stats:{...base.stats,cueCount:99}},
      {stats:{...base.stats,emptyCues:5}},
      {overlaps:[{a:1,b:2,overlapMs:100,text:SECRET}]}]){
    const a=captionQualityAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=captionQualityExports(base,
    {fileName:`${forged}.srt`,generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);assert.match(ex.csv,/caller_mismatch/);
  assert.equal(JSON.parse(captionQualityExports(base,
    {fileName:'a\nb.srt'}).json).fileName,'a b.srt');
  const many=captionQualityExports({...base,cueCount:3000,
    stats:{...base.stats,cueCount:3000},
    overlaps:Array.from({length:2000},
      (_,i)=>({a:i+1,b:i+2,overlapMs:10}))});
  assert.equal(many.analysis.overlapPairs,2000);
  assert.equal(many.analysis.overlaps.length,500);
  assert.equal(many.analysis.overlapsTruncated,true);
  assert.match(many.txt,/bounded at 500 of 2000/);
});

test('C12 batch pass71: row/caller lies, forged engine, bounded',()=>{
  const row={name:'a.srt',format:'srt',cueCount:10,errorCount:0,
    errors:[],valid:true,overlaps:[],overlapCount:0,tooFast:0,
    longLineCues:0,avgCps:12};
  const ok=captionBatchAnalysis([row]);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.match(captionBatchAnalysis([row],ok).verdict,/^Passed/);
  for(const lie of [{...row,verdict:'Failed'},
      {...row,inconsistentFacts:true},
      {...row,name:`${forged}.srt`},{...row,name:'CON.srt'},
      {...row,name:`../${SECRET}.srt`},
      {...row,valid:false},
      {...row,errors:[{message:SECRET}]},
      {...row,overlaps:[{a:1,b:2,overlapMs:1}]}]){
    const a=captionBatchAnalysis([lie]);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    cleanExports(captionBatchExports([lie],
      {generatedAt:forgedStamp,engine:forged}));}
  for(const caller of [{verdict:forged},{reasons:[forged]},
      {files:99},{cues:99},{passedPct:1},
      {averageCuesPerFile:99},{duplicateNames:9},
      {inconsistentFacts:true},{callerMismatch:true},
      {suppliedRows:99},{rowsTruncated:true}]){
    const a=captionBatchAnalysis([row],caller);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(caller));
    assert.equal(a.callerMismatch,true,JSON.stringify(caller));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));}
  const ex=captionBatchExports([row],
    {generatedAt:forgedStamp,engine:forged});
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(ex.json).engine,null);
  cleanExports(ex);assert.match(ex.csv,/caller_mismatch/);
  const many=captionBatchExports(Array.from({length:2000},
    (_,i)=>({...row,name:`f${i}.srt`})));
  assert.equal(many.analysis.files,2000);
  assert.equal(many.analysis.rows.length,500);
  assert.equal(many.analysis.rowsTruncated,true);
  assert.match(many.txt,/bounded at 500 of 2000/);
});

test('D07 pass71: caller lies, scale/warning lies, forged name',()=>{
  const base={page:2,total:10,pageWidthPt:595,pageHeightPt:842,
    requestedScale:1.4,scale:1.4,widthPx:833,heightPx:1178,
    dpi:101,rotation:0,canvasWidthPx:833,canvasHeightPx:1178,
    capped:false,warnings:[]};
  const ok=pagePreviewAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(pagePreviewAnalysis({...base,...ok}).verdict,
    /^Ready/);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {inconsistentFacts:true},{callerMismatch:true},
      {callerTotalsDisagree:true},{extremeStrip:true},
      {stripAspect:99},
      {requestedScale:0.7},
      {capped:true,warnings:[forged]}]){
    const a=pagePreviewAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=pagePreviewExports(base,
    {fileName:`${forged}.pdf`,generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.equal(JSON.parse(pagePreviewExports(base,
    {fileName:'a\nb.pdf'}).json).fileName,'a b.pdf');
});

test('E05 pass71: derived match, caller/hostile lies, exports',()=>{
  const h='a'.repeat(64);
  const base={fileName:'clip.mp4',size:123,actual:h,
    parsed:{hash:h,matchedName:'clip.mp4',candidates:2,
      error:null}};
  const ok=hashVerifyAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.equal(ok.match,true);assert.equal(ok.firstDifference,null);
  assert.match(hashVerifyAnalysis({...base,...ok}).verdict,
    /^Passed/);
  const bad=hashVerifyAnalysis({...base,
    parsed:{hash:'b'+'a'.repeat(63),matchedName:'clip.mp4',
      candidates:1,error:null}});
  assert.match(bad.verdict,/^Failed/);assert.ok(noPassed(bad));
  assert.equal(bad.firstDifference,1);
  for(const lie of [{verdict:forged},{reasons:[forged]},
      {match:false},{firstDifference:9},
      {inconsistentFacts:true},{callerMismatch:true},
      {listingEntries:99},{matchedName:'other.mp4'},
      {fileName:`${forged}.mp4`},{fileName:'CON.mp4'},
      {fileName:`../${SECRET}.mp4`},
      {size:-5},{size:1.5},{size:'123'},{size:true},
      {actual:`zz${SECRET}`},
      {parsed:{hash:'b'.repeat(63),candidates:1}},
      {parsed:{hash:h,matchedName:forged,candidates:1,
        note:forged}},
      {parsed:{hash:h,candidates:999}},
      {parsed:{hash:h,candidates:'x'}}]){
    const a=hashVerifyAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.doesNotMatch(a.verdict,/^Passed/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));
    assert.ok(!JSON.stringify(a).includes(BIDI));}
  const ex=hashVerifyExports(
    {...base,fileName:`${forged}.mp4`,
      parsed:{hash:h,matchedName:forged,candidates:1,
        note:forged}},
    {generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.equal(JSON.parse(ex.json).matchedName,null);
  assert.equal(JSON.parse(ex.json).notePresent,true);
  cleanExports(ex);assert.match(ex.csv,/caller_mismatch/);
  assert.equal(hashVerifyAnalysis(
    {...base,fileName:'a\nb.mp4'}).fileName,'a b.mp4');
});

test('E05 live report wiring: forged facts never exported',()=>{
  const h='a'.repeat(64);
  const rep=hashVerifyReport({fileName:`${forged}.mp4`,size:-1.5,
    actual:h,generatedAt:forgedStamp,
    parsed:{hash:h,matchedName:`${forged}.mp4`,
      candidates:999999999,note:SECRET}});
  assert.equal(rep.verdict,'Match');
  assert.equal(rep.file,'');assert.equal(rep.matchedName,null);
  assert.equal(rep.sizeBytes,null);assert.equal(rep.listingEntries,1);
  assert.equal(rep.note,null);assert.equal(rep.notePresent,true);
  for(const out of [rep.json,rep.text,rep.csv,rep.markdown]){
    assert.ok(!out.includes(SECRET));assert.ok(!out.includes(BIDI));}
  const ok=hashVerifyReport({fileName:'clip.mp4',size:123,actual:h,
    parsed:{hash:h,matchedName:'clip.mp4',candidates:1}});
  assert.equal(ok.file,'clip.mp4');assert.equal(ok.sizeBytes,123);
});
