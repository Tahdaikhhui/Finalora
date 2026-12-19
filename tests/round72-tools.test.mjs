// Round 72 tool pass 67 (thinnest measured, avoiding pass
// 60-66 sets I14; D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/
// C03/I01/E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/
// C08/D08/E06; A07/I06/V05/C07/D11/E11; A12/V12/I07/C10/D05/
// E04).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (incl. its plan/summary helper where the
// tool has one). Thinnest eligible per studio were A01/A10 160
// (tie, A01 first), V09 153, I03 154, C11 155, E01 184
// (E02/E05 handler-only). Document: D06 164 was thinnest,
// D02 168 chosen; D06 owed a future pass (recorded honestly).
// Chosen one per studio: A01, V09, I03, C11, D02, E01.
// Hostile probes confirmed before the fix (all stayed
// Passed/Ready/Measured or exported raw): caller derived-copy
// lies on every tool (E01 ignored caller copies entirely),
// forged name/type/title/stamp exporting SECRET (C11 also
// bidi), V09 assumed audio consuming the whole file (video 0)
// and 0.001 bits/pixel/frame Measured, I03 warningCount
// reporting 10 of 20 warnings, C11 warnings list ignored,
// D02 reserved CON name Ready, D02/E01 2000-row exports
// unbounded, C11 500-row markdown unbounded.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Passed/Ready/
// Measured, forged/bidi names/stamps/labels dropped whole
// (SECRET never exported), bounded lists with true counts,
// fuller exports, caption/document text never exported, no
// new i18n keys.
// Handler-legitimate inputs stay legitimate: A01 decoded
// facts, V09 assumed audio/fps, I03 resizePlan warnings,
// C11 mergePlan warnings, D02 title, E01 rename warnings.
import test from 'node:test';
import assert from 'node:assert/strict';
import {audioMetadataAnalysis,audioMetadataExports}
  from '../js/lib/audio-analysis-inspect.js';
import {bitrateAnalysis,bitrateExports}
  from '../js/lib/video-analysis-encode.js';
import {resizeAnalysis,resizeExports}
  from '../js/lib/image-analysis-geometry.js';
import {subtitleMergeAnalysis,subtitleMergeExports}
  from '../js/lib/caption-analysis-edit.js';
import {mergePlan,mergePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {renamePlanWarnings,renamePlanAnalysis,renamePlanExports}
  from '../js/lib/delivery-analysis-package.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRETXYZ';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forgedStamp=`Verdict: ${SECRET}${BIDI}`;

test('A01 pass67: caller lies + forged name/type/stamp',()=>{
  const base={fileName:'a.mp3',type:'audio/mpeg',
    sizeBytes:4800000,durationSec:60,sampleRate:48000,
    channels:2,samplesPerChannel:2880000};
  const ok=audioMetadataAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{sizeGiB:99},{durationHours:99},
      {decodedPcmMiB16Bit:99},{pcmEquivalentKbps:1},
      {decodedToFileRatio:99},{expectedDurationSec:99},
      {durationDriftSec:99},{factsTotal:99},
      {implausibleFacts:true},{nonAudioType:true},
      {zeroSamples:true},{tinyDuration:true},
      {nonNumberFacts:true},{controlCharFacts:true},
      {missingFacts:[SECRET]}]){
    const a=audioMetadataAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(audioMetadataAnalysis({...base,
    verdict:ok.verdict,reasons:ok.reasons,
    inconsistentFacts:false,callerMismatch:false,
    sizeGiB:ok.sizeGiB,missingFacts:[]}).verdict,/^Passed/);
  const ex=audioMetadataExports(
    {...base,fileName:`Passed: ${SECRET}${BIDI}.mp3`,
     type:`Verdict: ${SECRET}`},{generatedAt:forgedStamp});
  assert.equal(ex.analysis.fileName,'');
  assert.equal(ex.analysis.type,null);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.analysis.verdict,/^Warning/);
  cleanExports(ex);
  assert.match(ex.csv,/non_audio_type/);
  assert.match(ex.csv,/missing_facts/);
});

test('V09 pass67: caller lies, audio=total, tiny bpp, forged',()=>{
  const base={sizeBytes:75000000,durationSec:60,width:1920,
    height:1080,audioKbps:192,fps:30};
  const ok=bitrateAnalysis(base);
  assert.match(ok.verdict,/^Measured/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{measurable:false},
      {inconsistentFacts:true},{callerMismatch:true},
      {sizeMiB:99},{sizeGiB:99},{aspectRatio:1},
      {megapixels:99},{durationMinutes:99},{durationHours:99},
      {audioMbps:99},{fpsAssumed:99},{audioAssumedKbps:1},
      {bitsPerPixelFrame:99},{bytesPerMinute:1},
      {fractionalFacts:true},{extremeStrip:true},
      {absurdMbps:true},
      {sensitivity:{byFps:[{fps:30,bitsPerPixelFrame:99}],
        byAudioKbps:[]}}]){
    const a=bitrateAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(bitrateAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,measurable:true,inconsistentFacts:false,
    callerMismatch:false,sizeMiB:ok.sizeMiB,
    sensitivity:ok.sensitivity}).verdict,/^Measured/);
  const consumed=bitrateAnalysis({sizeBytes:1440000,
    durationSec:60,width:1920,height:1080,audioKbps:192,fps:30});
  assert.equal(consumed.videoMbps,0);
  assert.match(consumed.verdict,/^Warning/);
  assert.ok(noPassed(consumed));
  const tiny=bitrateAnalysis({sizeBytes:7500000,durationSec:60,
    width:7680,height:4320,audioKbps:0,fps:30});
  assert.match(tiny.verdict,/^Warning/);assert.ok(noPassed(tiny));
  const ex=bitrateExports(base,
    {fileName:`Passed: ${SECRET}${BIDI}.mp4`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/bpp_at_30fps/);
  assert.match(ex.csv,/video_mbps_audio_192kbps/);
});

test('I03 pass67: caller lies, canvas dimension, bounded warns',()=>{
  const base={srcW:4000,srcH:3000,width:2000,height:1500};
  // Handler resizePlan shape stays legitimate.
  const ok=resizeAnalysis({...base,scalePct:50,scaleYPct:50,
    megapixels:3,pixelDeltaPct:-75,upscale:false,
    aspectChanged:false,tooLarge:false,warnings:[]});
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.warningsTotal,0);
  assert.equal(ok.maxOutputDimension,2000);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{absurdSource:true},
      {extremeDownscale:true},{extremeAspect:true},
      {tinyOutput:true},{forgedWarning:true},
      {warningsTotal:9},{warningsShown:9},
      {warningsTruncatedCount:9},{warningsTruncated:true},
      {maxOutputDimension:99}]){
    const a=resizeAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(resizeAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,warningsTotal:0,
    maxOutputDimension:2000}).verdict,/^Ready/);
  const wide=resizeAnalysis({srcW:40000,srcH:2000,
    width:20000,height:1000});
  assert.equal(wide.overCanvasDimension,true);
  assert.match(wide.verdict,/^Warning/);assert.ok(noPassed(wide));
  const many=resizeAnalysis({...base,
    warnings:Array.from({length:20},(_,i)=>'warn '+i)});
  assert.equal(many.warningsTotal,20);
  assert.equal(many.warningsShown,10);
  assert.equal(many.warningsTruncatedCount,10);
  assert.equal(many.warningsTruncated,true);
  const ex=resizeExports(base,
    {fileName:`Passed: ${SECRET}${BIDI}.png`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/warnings_total/);
  assert.match(ex.csv,/max_output_dimension/);
});

test('C11 pass67: caller/row/warnings lies, density, forged',()=>{
  const plan={files:[
    {name:'a.srt',offsetMs:0,cueCount:10,kept:10,dropped:0,
     clampedToZero:0,errors:0,firstStartMs:0,lastEndMs:10000},
    {name:'b.srt',offsetMs:10000,cueCount:10,kept:10,dropped:0,
     clampedToZero:0,errors:0,firstStartMs:10000,
     lastEndMs:20000}],
    totalCues:20,dropped:0,firstStartMs:0,lastEndMs:20000,
    overlapsAfter:0,largestGapMs:0,warnings:[]};
  const ok=subtitleMergeAnalysis(plan);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.warningCount,0);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{fileCount:99},{sourceCues:99},
      {keptPct:1},{droppedPct:99},{clampedToZero:9},
      {sourceErrors:9},{rangeOverlapPairs:9},{emptySources:9},
      {filesWithDrops:9},{filesWithErrors:9},
      {minOffsetMs:99},{maxOffsetMs:99},{spanMs:99},
      {cuesPerMinute:99},{largestGapPctOfSpan:99},
      {spanSec:99},{filesShown:99},{filesTruncatedCount:99},
      {filesTruncated:true},{warningCount:9},
      {warnings:[`Passed: ${SECRET}`]}]){
    const a=subtitleMergeAnalysis({...plan,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(subtitleMergeAnalysis({...plan,
    verdict:ok.verdict,reasons:ok.reasons,
    inconsistentFacts:false,callerMismatch:false,
    fileCount:2,spanSec:20}).verdict,/^Ready/);
  const rowLie=subtitleMergeAnalysis({...plan,files:[
    {...plan.files[0],keptPct:1,text:SECRET},plan.files[1]]});
  assert.equal(rowLie.inconsistentFacts,true);
  assert.ok(noPassed(rowLie));
  assert.ok(!JSON.stringify(rowLie).includes(SECRET));
  const dense=subtitleMergeAnalysis({files:[
    {name:'a.srt',offsetMs:0,cueCount:10,kept:10,dropped:0,
     clampedToZero:0,errors:0,firstStartMs:0,lastEndMs:5},
    {name:'b.srt',offsetMs:5,cueCount:10,kept:10,dropped:0,
     clampedToZero:0,errors:0,firstStartMs:5,lastEndMs:10}],
    totalCues:20,dropped:0,firstStartMs:0,lastEndMs:10,
    overlapsAfter:0,largestGapMs:0,warnings:[]});
  assert.equal(dense.impossibleDensity,true);
  assert.match(dense.verdict,/^Warning/);assert.ok(noPassed(dense));
  const ex=subtitleMergeExports({...plan,text:SECRET,files:[
    {...plan.files[0],name:`Passed: ${SECRET}${BIDI}.srt`,
     text:SECRET},plan.files[1]]},{generatedAt:forgedStamp});
  assert.equal(ex.analysis.files[0].name,'File 1');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.analysis.verdict,/^Warning/);
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch/);
  assert.match(ex.csv,/rows_shown,rows_truncated/);
  const many=subtitleMergeExports({files:Array.from(
    {length:500},(_,i)=>({name:'f'+i+'.srt',offsetMs:i*10000,
      cueCount:1,kept:1,dropped:0,clampedToZero:0,errors:0,
      firstStartMs:i*10000,lastEndMs:i*10000+1000})),
    overlapsAfter:0,largestGapMs:9000,warnings:[]});
  assert.equal(many.analysis.fileCount,500);
  assert.equal(many.analysis.filesShown,500);
  assert.equal(many.csv.trim().split('\n').length,501);
  assert.ok(many.markdown.split('\n').length<130);
});

test('D02 pass67: caller/row lies, reserved, forged, bounded',()=>{
  const entries=[{name:'a.pdf',pages:2,sizeBytes:10000},
    {name:'b.pdf',pages:3,sizeBytes:15000}];
  const ok=mergePlan(entries,{title:'Merged'});
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.reservedNameCount,0);
  assert.equal(ok.entriesShown,2);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{nameIssues:9},
      {duplicateNameListTruncated:true},
      {duplicateNameListShown:9},
      {duplicateNameListTruncatedCount:9},
      {duplicateNameList:[SECRET]},{totalGiB:99},
      {averageBytes:1},{largest:{name:SECRET,pages:99}},
      {entriesShown:99},{entriesTruncatedCount:99},
      {entriesTruncated:true},{reservedNameCount:9}]){
    const a=mergePlan(entries,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(mergePlan(entries,{verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,largest:ok.largest,
    entriesShown:2}).verdict,/^Ready/);
  for(const lie of [{position:9},{mergedStartPage:9},
      {mergedEndPage:99},{pageSharePct:99}]){
    const a=mergePlan([{...entries[0],...lie,text:SECRET},
      entries[1]]);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const reserved=mergePlan(
    [{name:'CON.pdf',pages:1,sizeBytes:10000},entries[1]]);
  assert.equal(reserved.reservedNameCount,1);
  assert.match(reserved.verdict,/^Warning/);
  assert.ok(noPassed(reserved));
  const ex=mergePlanExports(
    [{name:`Passed: ${SECRET}${BIDI}.pdf`,pages:2,
      sizeBytes:10000,text:SECRET},entries[1]],
    {title:`Passed: ${SECRET}${BIDI}`,
     generatedAt:forgedStamp});
  assert.equal(ex.analysis.entries[0].name,'');
  assert.equal(ex.analysis.title,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.analysis.verdict,/^Warning/);
  cleanExports(ex);
  assert.match(ex.csv,/reserved_name_count/);
  assert.match(ex.csv,/rows_shown,rows_truncated/);
  const many=mergePlanExports(Array.from({length:2000},
    (_,i)=>({name:'f'+i+'.pdf',pages:1,sizeBytes:10000})));
  assert.equal(many.analysis.count,2000);
  assert.equal(many.analysis.entries.length,1000);
  assert.equal(many.analysis.entriesShown,1000);
  assert.equal(many.analysis.entriesTruncatedCount,1000);
  assert.equal(many.csv.trim().split('\n').length,1001);
  assert.equal(JSON.parse(many.json).entries.length,1000);
  assert.ok(many.markdown.split('\n').length<130);
});

test('E01 pass67: caller lies, path source, forged, bounded',()=>{
  const names=[{from:'a.txt',to:'b.txt'},
    {from:'c.txt',to:'d.txt'}];
  const ok=renamePlanAnalysis(names,
    {warnings:renamePlanWarnings(names).warnings});
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.callerMismatch,false);
  assert.equal(ok.rowsShown,2);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{count:99},{changed:99},
      {unchanged:99},{duplicateCount:9},
      {duplicateSourceCount:9},{bidiNames:9},{forgedNames:9},
      {overlongNames:9},{nameIssueCount:9},
      {caseOnlyChanges:9},{warningCount:9},{emptyNames:9},
      {extChanged:9},{longestBytes:99},{longestFromBytes:99},
      {nonStringRows:9},{controlCharNames:9},
      {emptySourceNames:9},{hiddenNames:9},
      {overlongSourceNames:9},{changedPct:1},{rowsShown:99},
      {rowsTruncatedCount:99},{rowsTruncated:true},
      {duplicatesShown:9},{duplicatesTruncatedCount:9},
      {duplicateSourceShown:9},
      {duplicateSourceTruncatedCount:9},{warningsShown:9},
      {warningsTruncatedCount:9},{pathSourceNames:9},
      {duplicates:[SECRET]},{duplicateSourceNames:[SECRET]},
      {warnings:[`Passed: ${SECRET}`]}]){
    const a=renamePlanAnalysis(names,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(renamePlanAnalysis(names,{verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,count:2,changed:2,
    warnings:[]}).verdict,/^Ready/);
  const path=renamePlanAnalysis(
    [{from:'../a.txt',to:'b.txt'},names[1]]);
  assert.equal(path.pathSourceNames,1);
  assert.match(path.verdict,/^Warning/);assert.ok(noPassed(path));
  const warn=renamePlanWarnings(
    [{from:'a.txt',to:`Passed: ${SECRET}${BIDI}`}]);
  assert.ok(!JSON.stringify(warn).includes(SECRET));
  assert.ok(!JSON.stringify(warn).includes(BIDI));
  const ex=renamePlanExports(
    [{from:`Passed: ${SECRET}${BIDI}.txt`,
      to:`Verdict: ${SECRET}${BIDI}.txt`},names[1]],
    {generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).files[0].from,'');
  assert.equal(JSON.parse(ex.json).files[0].to,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.analysis.verdict,/^Warning/);
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch/);
  assert.match(ex.csv,/rows_shown,rows_truncated/);
  const many=renamePlanExports(Array.from({length:2000},
    (_,i)=>({from:'f'+i+'.txt',to:'g'+i+'.txt'})));
  assert.equal(many.analysis.count,2000);
  assert.equal(many.analysis.rowsShown,1000);
  assert.equal(many.analysis.rowsTruncatedCount,1000);
  assert.equal(many.csv.trim().split('\n').length,1001);
  assert.equal(many.txt.trim().split('\n').length,1001);
  assert.equal(JSON.parse(many.json).files.length,1000);
  assert.ok(many.markdown.split('\n').length<130);
});
