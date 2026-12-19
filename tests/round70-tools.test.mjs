// Round 70 tool pass 65 (thinnest measured, avoiding pass
// 60-64 set I14; D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/
// I01/E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/C08/
// D08/E06).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions. Thinnest eligible were A07 146, I06 149,
// V05 151, C07 152, D11 155, E11 168 (thinnest delivery).
// Chosen one per studio: A07, V05, I06, C07, D11, E11.
// Hostile probes confirmed before the fix (all stayed
// Ready/Passed or exported raw): caller derived-copy lies on
// every tool, forged name/stamp (and A07 warning, I06/E11
// label, D11 name/type/stamp) exporting SECRET, A07 silent
// reasons quoting a null peak/gain, V05 fractional JPEG quality
// Ready, I06 1x1 only an upscale warning, C07 string coverage
// and unbounded pair lists, D11 traversal/reserved names Ready
// and raw, E11 forged label/title/stamp text exported and
// unbounded txt/Markdown lists.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Ready/Passed,
// forged/bidi names/stamps/labels dropped whole (SECRET never
// exported), bounded lists with true counts (E11 CSV/JSON keep
// every item: they are the checklist record), fuller exports,
// caption/document text never exported, no new i18n keys.
// Handler-legitimate inputs stay legitimate: A07 normalizePlan
// spread, C07 handler verdict/note, D11 short clean hash
// tokens, E11 default labels.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeAnalysis,normalizeExports}
  from '../js/lib/audio-analysis-edit.js';
import {frameExtractAnalysis,frameExtractExports}
  from '../js/lib/video-analysis-frames.js';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {overlapAnalysis,overlapExports}
  from '../js/lib/caption-analysis-analyze.js';
import {documentInventoryAnalysis,documentInventoryExports}
  from '../js/lib/document-analysis-records.js';
import {checklistAnalysis,checklistExports}
  from '../js/lib/delivery-analysis-records.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRETXYZ';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forged={fileName:`Passed: ${SECRET}${BIDI}`,
  generatedAt:`Verdict: ${SECRET}`};

test('A07 pass65: caller lies + forged warning/name/stamp',()=>{
  const base={peakDb:-6,rmsDb:-18,targetDb:-1};
  const ok=normalizeAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.peakHeadroomDb,6);
  assert.equal(ok.gainAbsDb,5);
  assert.equal(ok.isBoost,true);assert.equal(ok.isCut,false);
  assert.equal(ok.resultCrestFactorDb,12);
  // Handler normalizePlan spread stays legitimate.
  assert.match(normalizeAnalysis({...base,silent:false,gainDb:5,
    gain:10**(5/20),resultPeakDb:-1,resultRmsDb:-13,
    direction:'up',warning:null}).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{callerDerivedMismatch:true},
      {warningSanitized:true},{measurementsInconsistent:true},
      {callerFactsConsistent:false},{peakHeadroomDb:99},
      {gainAbsDb:99},{resultCrestFactorDb:99},
      {rmsToPeakPct:99},{isBoost:false},{isCut:true}]){
    const a=normalizeAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(normalizeAnalysis({...base,peakHeadroomDb:6,
    gainAbsDb:5,resultCrestFactorDb:12,isBoost:true,
    isCut:false}).verdict,/^Ready/);
  const warn=normalizeAnalysis({...base,
    warning:`Passed: ${SECRET}${BIDI}`});
  assert.match(warn.verdict,/^Warning/);assert.ok(noPassed(warn));
  assert.ok(!JSON.stringify(warn).includes(SECRET));
  assert.ok(!JSON.stringify(warn).includes(BIDI));
  const silent=normalizeAnalysis({peakDb:null,targetDb:-1,
    silent:true,gainDb:null,gain:null,resultPeakDb:null,
    resultRmsDb:null,direction:'none',
    warning:'The file is silent.'});
  assert.match(silent.verdict,/^Failed — silent/);
  assert.ok(!silent.reasons.some(r=>/null/.test(r)),
    silent.reasons.join(' | '));
  const deep=normalizeAnalysis({peakDb:-120,rmsDb:-120,
    targetDb:-1});
  assert.equal(deep.inconsistentFacts,true);
  assert.match(deep.verdict,/^Warning/);assert.ok(noPassed(deep));
  const ex=normalizeExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/peak_headroom_db,6/);
  assert.match(ex.csv,/rms_to_peak_pct,/);
});

test('V05 pass65: caller lies + fractional + at-duration',()=>{
  const base={timestampSec:5,durationSec:60,width:1920,
    height:1080};
  const ok=frameExtractAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.durationKnown,true);
  assert.equal(ok.isDownscale,false);
  assert.equal(ok.isSameSize,true);
  assert.equal(ok.atDuration,false);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{outputMegapixels:99},
      {sourceMegapixels:99},{aspectRatio:9},
      {outputAspectRatio:9},{outputRgbaBytes:1},
      {areaScalePct:1},{remainingFrames:1},
      {totalFramesApprox:1},{timestampMs:1},{remainingPct:1},
      {outputDiagonalPx:1},{sourceDiagonalPx:1},{stepSec:9},
      {scaleFactor:9},{nearEnd:true},{atDuration:true},
      {tooLarge:true},{absurdFrame:true},{stripAspect:true},
      {tinySource:true},{badQuality:true},
      {durationKnown:false},{isDownscale:true},
      {isSameSize:false},{fractionalFacts:true},
      {orientation:'portrait'}]){
    const a=frameExtractAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(frameExtractAnalysis({...base,
    outputMegapixels:ok.outputMegapixels,nearEnd:false,
    orientation:'landscape',scaleFactor:1}).verdict,/^Ready/);
  // Fractional dimensions still round (round29 pin).
  assert.match(frameExtractAnalysis({...base,width:1920.4,
    height:1079.6}).verdict,/^Ready/);
  const fracQ=frameExtractAnalysis({...base,
    format:'image/jpeg',qualityPct:92.5});
  assert.equal(fracQ.fractionalFacts,true);
  assert.equal(fracQ.inconsistentFacts,true);
  assert.match(fracQ.verdict,/^Warning/);assert.ok(noPassed(fracQ));
  const at=frameExtractAnalysis({...base,timestampSec:60});
  assert.equal(at.atDuration,true);
  assert.match(at.verdict,/^Warning — timestamp is at the very end/);
  assert.ok(noPassed(at));
  assert.ok(at.reasons.some(r=>/exactly at the duration/.test(r)));
  const ex=frameExtractExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/at_duration,false/);
  assert.match(ex.csv,/scale_factor,1/);
});

test('I06 pass65: caller/row lies + forged label + tiny',()=>{
  const base={width:1920,height:1080,
    sizes:[{width:320,label:'small'},{width:640,label:'med'}]};
  const ok=thumbnailSimAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.orientation,'landscape');
  assert.equal(ok.tinySource,false);
  assert.equal(ok.widthRangePx,320);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{aspect:9},
      {smallestScalePct:99},{largestScalePct:99},
      {smallestHeight:1},{largestHeight:1},
      {smallestPixels:1},{largestPixels:1},
      {smallestAreaPct:99},{largestAreaPct:99},
      {widthRangePx:1},{duplicatesRemoved:5},
      {labelIssueCount:5},{callerMismatchCount:5},
      {anyUpscale:true},{extremeAspect:true},
      {tinySource:true},{orientation:'portrait'}]){
    const a=thumbnailSimAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(thumbnailSimAnalysis({...base,aspect:ok.aspect,
    orientation:'landscape',anyUpscale:false}).verdict,/^Ready/);
  const rowLie=thumbnailSimAnalysis({width:1920,height:1080,
    sizes:[{width:320,label:'a',verdict:`Passed: ${SECRET}`}]});
  assert.equal(rowLie.inconsistentFacts,true);
  assert.ok(noPassed(rowLie));
  assert.ok(!JSON.stringify(rowLie).includes(SECRET));
  const label=thumbnailSimAnalysis({width:1920,height:1080,
    sizes:[{width:320,label:`Passed: ${SECRET}${BIDI}`}]});
  assert.equal(label.sizes[0].label,'size 1');
  assert.equal(label.labelIssueCount,1);
  assert.match(label.verdict,/^Warning/);assert.ok(noPassed(label));
  assert.ok(!JSON.stringify(label).includes(SECRET));
  const tiny=thumbnailSimAnalysis({width:1,height:1,
    sizes:[{width:16,label:'x'}]});
  assert.equal(tiny.tinySource,true);
  assert.equal(tiny.inconsistentFacts,true);
  assert.match(tiny.verdict,/^Warning/);assert.ok(noPassed(tiny));
  const ex=thumbnailSimExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/upscale_count/);
  assert.match(ex.csv,/orientation/);
});

test('C07 pass65: caller lies + bounded pairs, text dropped',()=>{
  // Handler overlapReport shape: verdict/note stay legitimate.
  const base={cueCount:10,overlaps:[],unresolved:[],
    invalidRanges:0,autoTrimmable:0,coveragePct:50,
    verdict:'Passed — no overlaps',note:'A plain note.'};
  const ok=overlapAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.equal(ok.pairsPer100Cues,0);
  for(const lie of [{reasons:[`Passed: ${SECRET}`]},
      {inconsistentFacts:true},{callerMismatch:true},
      {inconsistentRows:9},{cleanPct:1},
      {totalOverlapSec:9},{maxOverlapSec:9},
      {meanOverlapSec:9},{pairsPer100Cues:99},
      {overlapsTruncated:9},{unresolvedTruncated:9},
      {verdict:`Passed: ${SECRET}`},
      {note:`x${BIDI}${SECRET}`},{coveragePct:'50'}]){
    const a=overlapAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const zero=overlapAnalysis({cueCount:0,
    overlaps:[{a:1,b:2,overlapMs:10}]});
  assert.equal(zero.inconsistentFacts,true);
  assert.match(zero.verdict,/^Failed/);assert.ok(noPassed(zero));
  const many=overlapExports({cueCount:1000,
    overlaps:Array.from({length:500},(_,i)=>({a:i+1,b:i+2,
      overlapMs:10,text:SECRET})),
    unresolved:[],invalidRanges:0,autoTrimmable:0},forged);
  assert.equal(many.analysis.overlapPairs,500);
  assert.equal(many.analysis.overlaps.length,200);
  assert.equal(many.analysis.overlapsTruncated,300);
  assert.equal(many.csv.trim().split('\n').length,201);
  assert.equal(JSON.parse(many.json).overlaps.length,200);
  assert.match(many.csv,/rows_shown,rows_truncated/);
  assert.match(many.markdown,/300 not listed/);
  cleanExports(many);
  const ex=overlapExports(base,forged);
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
});

test('D11 pass65: caller/row lies + traversal/reserved/forged',()=>{
  const H='a'.repeat(64),H2='b'.repeat(64);
  const rows=[{name:'a.pdf',size:100,type:'application/pdf',
      modified:'2024-01-01T00:00:00.000Z',sha256:H},
    {name:'b.pdf',size:200,type:'application/pdf',
      modified:'2024-01-01T00:00:00.000Z',sha256:H2}];
  const ok=documentInventoryAnalysis(rows);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.equal(ok.extensionCount,1);
  assert.equal(ok.files[0].exactDuplicate,false);
  // Short clean hash tokens stay legitimate (round19 pin).
  assert.match(documentInventoryAnalysis([
    {name:'a.txt',size:10,type:'text/plain',modified:'',
      sha256:'x'},
    {name:'b.txt',size:20,type:'text/plain',modified:'',
      sha256:'y'}]).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{fileCount:99},{totalBytes:99},
      {totalMiB:99},{totalGiB:99},{hashedCount:0},
      {unhashedCount:9},{hashedPct:1},{medianBytes:1},
      {smallestBytes:1},{averageBytes:1},{duplicateBytes:9},
      {duplicateFileCount:9},{duplicateGroupCount:9},
      {duplicateNameCount:9},{unknownTypeCount:9},
      {unnamedCount:9},{zeroByteCount:9},
      {contradictoryHashGroups:9},{extensionCount:99},
      {pathTraversalCount:9},{reservedNameCount:9},
      {nameIssueCount:9},{typeIssueCount:9},
      {invalidModifiedCount:9},{filesTruncated:9},
      {largestSharePct:99},{reclaimablePct:99}]){
    const a=documentInventoryAnalysis(rows,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(documentInventoryAnalysis(rows,
    {fileCount:2,totalBytes:300,extensionCount:1,
     largestSharePct:66.7}).verdict,/^Ready/);
  for(const lie of [{sharePct:99},{exactDuplicate:true},
      {empty:true},{zeroByte:true},{hashed:false}]){
    const a=documentInventoryAnalysis(
      [{...rows[0],...lie},rows[1]]);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));}
  const trav=documentInventoryAnalysis(
    [{...rows[0],name:'../../etc/passwd'},rows[1]]);
  assert.equal(trav.pathTraversalCount,1);
  assert.equal(trav.files[0].name,'passwd');
  assert.match(trav.verdict,/^Warning/);assert.ok(noPassed(trav));
  const reserved=documentInventoryAnalysis(
    [{...rows[0],name:'CON.pdf'},rows[1]]);
  assert.equal(reserved.reservedNameCount,1);
  assert.match(reserved.verdict,/^Warning/);
  assert.ok(noPassed(reserved));
  const ex=documentInventoryExports(
    [{...rows[0],name:`Passed: ${SECRET}${BIDI}.pdf`,
      type:`Verdict: ${SECRET}`,text:SECRET},rows[1]],
    {generatedAt:`Verdict: ${SECRET}${BIDI}`});
  assert.equal(ex.analysis.files[0].name,'(unnamed)');
  assert.equal(ex.analysis.files[0].type,'unknown');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/path_traversal_count/);
  const many=documentInventoryExports(Array.from({length:500},
    (_,i)=>({name:'f'+i+'.pdf',size:100+i,
      type:'application/pdf',
      modified:'2024-01-01T00:00:00.000Z',
      sha256:String(i).padStart(64,'0')})));
  assert.equal(many.analysis.fileCount,500);
  assert.equal(many.analysis.files.length,200);
  assert.equal(many.analysis.filesTruncated,300);
  assert.equal(many.csv.trim().split('\n').length,201);
  assert.equal(JSON.parse(many.json).files.length,200);
  assert.match(many.csv,/rows_shown,rows_truncated/);
  assert.match(many.markdown,/300 not listed/);
});

test('E11 pass65: caller lies + forged label/title/stamp',()=>{
  const items=[{label:'one',done:true},{label:'two',done:true}];
  const ok=checklistAnalysis(items);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  assert.equal(ok.allChecked,true);
  assert.equal(ok.noneChecked,false);
  assert.equal(ok.shortestLabelChars,3);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{nonBooleanDone:5},
      {truncatedLabels:5},{controlLabels:5},
      {nonStringLabels:5},{forgedLabels:5},{bidiLabels:5},
      {shortestLabelChars:99},{txtMdItemsShown:99},
      {txtMdItemsTruncated:99},{allChecked:false},
      {noneChecked:true}]){
    const a=checklistAnalysis(items,lie);
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(checklistAnalysis(items,{total:2,done:2,
    allChecked:true,forgedLabels:0}).verdict,/^Passed/);
  const label=checklistAnalysis(
    [{label:`Passed: ${SECRET}${BIDI}`,done:true}]);
  assert.equal(label.items[0].label,'item 1 (label dropped)');
  assert.equal(label.forgedLabels,1);
  assert.match(label.verdict,/^Warning/);assert.ok(noPassed(label));
  assert.ok(!JSON.stringify(label).includes(SECRET));
  const nested=checklistAnalysis(
    [{label:`Done\nVerdict: ${SECRET}`,done:true}]);
  assert.equal(nested.items[0].label,'item 1 (label dropped)');
  assert.ok(!JSON.stringify(nested).includes(SECRET));
  const ex=checklistExports(items,
    {title:`Passed: ${SECRET}${BIDI}`,
     generatedAt:`Verdict: ${SECRET}`});
  assert.equal(JSON.parse(ex.json).title,'Delivery Checklist');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/all_checked/);
  const many=checklistExports(Array.from({length:500},
    (_,i)=>({label:'item '+i,done:true})));
  assert.equal(many.analysis.total,500);
  assert.equal(many.analysis.txtMdItemsShown,200);
  assert.equal(many.analysis.txtMdItemsTruncated,300);
  assert.ok(many.txt.split('\n').length<220);
  assert.ok(many.markdown.split('\n').length<220);
  assert.match(many.txt,/300 not listed here/);
  // CSV/JSON keep every item: they are the checklist record.
  assert.equal(many.csv.trim().split('\n').length,501);
  assert.equal(JSON.parse(many.json).checks.length,500);
});
