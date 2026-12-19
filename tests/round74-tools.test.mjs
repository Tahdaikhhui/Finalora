// Round 74 tool pass 69 (thinnest measured, avoiding pass
// 61-68 sets D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/I01/
// E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/C08/D08/
// E06; A07/I06/V05/C07/D11/E11; A12/V12/I07/C10/D05/E04; A01/
// V09/I03/C11/D02/E01; A10/V08/I08/C01/D06/E12).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (incl. its plan/summary helper where the
// tool has one), as recorded in round73: thinnest eligible per
// studio were A08 161 (A11 163), V01 157, I10 163, C09 168,
// D03 176, E07 203 (E02/E05 handler-only).
// Chosen one per studio: A08, V01, I10, C09, D03, E07.
// Hostile probes confirmed before the fix (all stayed
// Passed/Ready or exported raw): caller derived-copy lies on
// every tool, forged/bidi name/stamp/label/swatch/project/
// version/type exporting SECRET in most formats, V01 2x2 frame
// Passed and a video/SECRET type exported, I10 forged swatch
// name kept, D03 reserved label and 2,000-part exports
// unbounded, E07 non-hex hash exported and 2,000-row CSV/
// Markdown/JSON unbounded.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Passed/Ready,
// forged/bidi/control names/stamps/labels dropped whole
// (SECRET never exported), bounded lists with true counts,
// fuller exports, caption/document text never exported, no
// new i18n keys. Newline-only names stay single-line
// sanitised (pinned); E07 short hex hash tokens and numeric
// label coercion stay legitimate (pinned).
// Handler-legitimate inputs stay legitimate: A08 trimPlan
// spread + requestedFadeSec, V01 browser facts (V12 strips
// verdict/reasons/flags before reusing V01), I10 paletteExports
// rows, C09 parsed cues (index/id/settings) + originalCount,
// D03 splitPlan labels, E07 hashed rows + project/version.
import test from 'node:test';
import assert from 'node:assert/strict';
import {trimAnalysis,trimExports}
  from '../js/lib/audio-analysis-edit.js';
import {videoMetadataAnalysis,videoMetadataExports,
  videoReportExports} from '../js/lib/video-analysis-inspect.js';
import {paletteAnalysis,paletteReportExports}
  from '../js/lib/image-analysis-inspect.js';
import {cueEditorAnalysis,cueEditorExports}
  from '../js/lib/caption-analysis-edit.js';
import {splitAnalysis,splitExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {manifestAnalysis,manifestReportExports}
  from '../js/lib/delivery-analysis-manifest.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='<redacted>';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forgedStamp=`Verdict: ${SECRET}${BIDI}`;

test('A08 pass69: caller lies, forged',()=>{
  const base={durationSec:60,start:5,end:55,fadeSec:0.01,
    channels:2,sampleRate:48000};
  const ok=trimAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  // Handler trimPlan spread + requestedFadeSec stays legitimate.
  assert.match(trimAnalysis({durationSec:60,start:5,end:55,
    keptSec:50,removedSec:10,keptPercent:83.3,
    wavBytes:44+50*48000*2*2,fadeSec:0.01,fadeClamped:false,
    channels:2,sampleRate:48000,requestedFadeSec:0.01})
    .verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{callerFactsConsistent:false},
      {requestedEndSec:99},{endClamped:true},
      {riffLimitExceeded:true},{tinyKept:true},
      {formatFactsInvalid:true}]){
    const a=trimAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(trimAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,callerFactsConsistent:true,
    requestedEndSec:55,endClamped:false,tinyKept:false})
    .verdict,/^Ready/);
  const ex=trimExports(base,
    {fileName:`Passed: ${SECRET}${BIDI}.mp3`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/inconsistent_facts/);
});

test('V01 pass69: caller lies, tiny frame, forged',()=>{
  const base={fileName:'a.mp4',type:'video/mp4',
    sizeBytes:10000000,width:1920,height:1080,durationSec:60,
    lastModified:1700000000000};
  const ok=videoMetadataAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{sizeGiB:99},{durationHours:99},
      {bytesPerMegapixel:1},{bytesPerMinute:1},
      {lastModifiedIso:`Verdict: ${SECRET}`},
      {absurdFrame:true},{absurdDuration:true},
      {absurdSize:true},{modifiedOutOfRange:true},
      {nonNumberFacts:true},{controlCharFacts:true},
      {implausiblyLowBitrate:true},{extremeAspect:true},
      {modifiedInFuture:true},{tinyFrame:true}]){
    const a=videoMetadataAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(videoMetadataAnalysis({...base,
    verdict:ok.verdict,reasons:ok.reasons,
    inconsistentFacts:false,callerMismatch:false,
    sizeGiB:ok.sizeGiB,lastModifiedIso:ok.lastModifiedIso,
    tinyFrame:false}).verdict,/^Passed/);
  const tiny=videoMetadataAnalysis({...base,width:2,height:2});
  assert.equal(tiny.tinyFrame,true);
  assert.match(tiny.verdict,/^Warning/);assert.ok(noPassed(tiny));
  // V12 report copies keep report semantics, not V01 semantics.
  const report=videoReportExports(base,
    {generatedAt:'2024-01-01T00:00:00.000Z',
     presetGuidance:'Finalora guidance v1.0'}).analysis;
  assert.match(report.verdict,/^Passed/);
  assert.match(videoReportExports({...base,
    verdict:report.verdict,reasons:report.reasons,
    inconsistentFacts:false,callerMismatch:false},
    {generatedAt:'2024-01-01T00:00:00.000Z',
     presetGuidance:'Finalora guidance v1.0'})
    .analysis.verdict,/^Passed/);
  const ex=videoMetadataExports({...base,
      fileName:`Passed: ${SECRET}${BIDI}.mp4`,
      type:`Verdict: ${SECRET}`},
    {generatedAt:forgedStamp});
  assert.equal(ex.analysis.fileName,'');
  assert.equal(ex.analysis.type,null);
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/tiny_frame/);
});

test('I10 pass69: caller lies, forged swatch, zero share',()=>{
  const base={colours:[{hex:'#FF0000',percent:40,name:'red'},
      {hex:'#00FF00',percent:30},{hex:'#0000FF',percent:30}],
    requested:3,sampledWidth:100,sampledHeight:100};
  const ok=paletteAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{unaccountedPct:99},
      {duplicateHexes:[SECRET]},{duplicateCount:9}]){
    const a=paletteAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(paletteAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,unaccountedPct:0,duplicateHexes:[],
    duplicateCount:0}).verdict,/^Ready/);
  const rowLie=paletteAnalysis({...base,colours:[
    {...base.colours[0],bestContrast:99},...base.colours.slice(1)]});
  assert.equal(rowLie.inconsistentFacts,true);
  assert.match(rowLie.verdict,/^Warning/);
  const zero=paletteAnalysis({colours:[
    {hex:'#FF0000',percent:0},{hex:'#00FF00',percent:0}]});
  assert.equal(zero.inconsistentFacts,true);
  assert.match(zero.verdict,/^Warning/);assert.ok(noPassed(zero));
  const oneSided=paletteAnalysis({...base,sampledHeight:null});
  assert.equal(oneSided.inconsistentFacts,true);
  assert.match(oneSided.verdict,/^Warning/);
  const ex=paletteReportExports({colours:[
        {hex:'#FF0000',percent:40,
         name:`Passed: ${SECRET}${BIDI}`},
        {hex:'#00FF00',percent:30},{hex:'#0000FF',percent:30}],
      requested:3},
    {fileName:`Passed: ${SECRET}${BIDI}.png`,
     generatedAt:forgedStamp});
  assert.equal(ex.analysis.colours[0].name,'colour-1');
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch/);
});

test('C09 pass69: caller lies, forged, text never exported',()=>{
  const cues=[{index:1,id:'a',start:0,end:2000,text:'hello',
      settings:''},
    {index:2,id:'b',start:3000,end:5000,text:'world',
      settings:''}];
  const opts={originalCount:2,editCap:500,format:'srt'};
  const ok=cueEditorAnalysis(cues,opts);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{netChange:99},
      {spanCoveragePct:1},{emptyPct:99},{tooFastPct:99},
      {avgDurationSec:99},{cuesPerMinute:99},
      {outOfOrderCues:9},{totalTextChars:999},
      {maxCueChars:999},{bidiTextCues:9},{hugeTextCues:9},
      {invalidTruncated:true},{emptyTruncated:true},
      {invalidCues:[SECRET]},{emptyCues:[1]}]){
    const a=cueEditorAnalysis(cues,{...opts,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(cueEditorAnalysis(cues,{...opts,
    verdict:ok.verdict,reasons:ok.reasons,
    inconsistentFacts:false,callerMismatch:false,netChange:0,
    totalTextChars:ok.totalTextChars,invalidCues:[],
    emptyCues:[]}).verdict,/^Ready/);
  const ex=cueEditorExports(
    [{start:0,end:2000,text:SECRET},
     {start:3000,end:5000,text:'world'}],
    {...opts,fileName:`Passed: ${SECRET}${BIDI}.srt`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/caller_mismatch/);
});

test('D03 pass69: caller lies, reserved/forged label, bounded',()=>{
  const base={mode:'ranges',total:10,
    parts:[{from:1,to:5,label:'page-1-5'},
      {from:6,to:10,label:'page-6-10'}]};
  const ok=splitAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{partSizeRange:99},
      {duplicateLabels:[SECRET]},{duplicateLabelCount:9},
      {duplicateLabelsTruncated:true},{modeMismatch:true},
      {labelIssues:9},{gapsTruncated:true},
      {uncoveredRanges:[{from:1,to:2}]},
      {duplicatedPages:[1]},{duplicatedTruncated:true}]){
    const a=splitAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(splitAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,partSizeRange:0,duplicateLabels:[],
    labelIssues:0,uncoveredRanges:[],duplicatedPages:[]})
    .verdict,/^Ready/);
  for(const label of ['CON','../x',`Passed: ${SECRET}`,
      `a${BIDI}`]){
    const a=splitAnalysis({mode:'ranges',total:10,parts:[
      {from:1,to:5,label},{from:6,to:10,label:'b'}]});
    assert.equal(a.inconsistentFacts,true,label);
    assert.equal(a.parts[0].label,'pages-1-5');
    assert.match(a.verdict,/^Warning/);
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=splitExports({mode:'ranges',total:10,parts:[
      {from:1,to:5,label:`Passed: ${SECRET}${BIDI}`},
      {from:6,to:10,label:'b'}]},
    {fileName:`Passed: ${SECRET}${BIDI}.pdf`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/parts_truncated/);
  const many=splitExports({mode:'every',total:2000,
    parts:Array.from({length:2000},(_,i)=>
      ({from:i+1,to:i+1,label:`page-${i+1}`}))});
  assert.equal(many.analysis.partCount,2000);
  assert.equal(many.analysis.parts.length,1000);
  assert.equal(many.analysis.partsTruncated,1000);
  assert.ok(many.csv.split('\n').length<=1002);
  assert.ok(many.markdown.split('\n').length<140);
  assert.match(many.markdown,/1900 more part/);
});

test('E07 pass69: caller lies, forged labels/hash, bounded',()=>{
  const rows=[{name:'a.pdf',size:1000,type:'application/pdf',
      sha256:'a'.repeat(64)},
    {name:'b.pdf',size:2000,type:'application/pdf',
      sha256:'b'.repeat(64)}];
  const opts={project:'P',version:'1'};
  const ok=manifestAnalysis(rows,opts);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{identicalFileCount:9},
      {contradictoryHashGroups:9},{smallestBytes:9},
      {invalidHashCount:9},{labelIssueCount:9},
      {duplicateNameCount:9},{emptyFileCount:9},
      {duplicateNames:[SECRET]},{emptyFiles:[SECRET]},
      {largest:{name:SECRET,size:1,sharePct:1}}]){
    const a=manifestAnalysis(rows,{...opts,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(manifestAnalysis(rows,{...opts,
    verdict:ok.verdict,reasons:ok.reasons,
    inconsistentFacts:false,callerMismatch:false,
    smallestBytes:1000,largest:ok.largest,
    duplicateNames:[],emptyFiles:[]}).verdict,/^Ready/);
  // Short hex hash tokens stay legitimate (pinned convention).
  assert.match(manifestAnalysis(
    [{name:'a.pdf',size:10,type:'application/pdf',sha256:'abc'}],
    opts).verdict,/^Ready/);
  const ex=manifestReportExports([{name:
        `Passed: ${SECRET}${BIDI}.pdf`,size:1000,
      type:`Verdict: ${SECRET}`,sha256:SECRET}],
    {project:`Passed: ${SECRET}`,version:`Verdict: ${SECRET}`,
     generatedAt:forgedStamp});
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.equal(ex.analysis.project,'');
  assert.equal(ex.analysis.version,'');
  assert.equal(ex.analysis.files[0].name,'');
  assert.equal(ex.analysis.files[0].sha256,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/files_truncated/);
  const many=manifestReportExports(Array.from({length:2000},
      (_,i)=>({name:`f${i}.pdf`,size:100,
        type:'application/pdf',
        sha256:String(i).padStart(64,'0')})),opts);
  assert.equal(many.analysis.fileCount,2000);
  assert.equal(many.analysis.files.length,1000);
  assert.equal(many.analysis.filesTruncated,1000);
  assert.equal(JSON.parse(many.json).filesTruncated,1000);
  assert.ok(many.csv.split('\n').length<=1002);
  assert.ok(many.markdown.split('\n').length<140);
  assert.match(many.markdown,/1900 more file/);
});
