// Round 73 tool pass 68 (thinnest measured, avoiding pass
// 61-67 sets D09/I13/V03/I12/A02/C04/E03; A09/V04/V06/C03/I01/
// E10/D12; A03/V07/C06/E09/D01/D10/I02; V02/A04/I04/C08/D08/
// E06; A07/I06/V05/C07/D11/E11; A12/V12/I07/C10/D05/E04; A01/
// V09/I03/C11/D02/E01; D06 owed from pass 67, included).
// Metric: non-blank, non-comment lines in each tool's analysis+
// exports functions (incl. its plan/summary helper where the
// tool has one). Thinnest eligible per studio were A10 160
// (A08 161, A11 163 incl. loudnessTargetPlan), V08 155
// (V01 157), I08 159 (I10 163), C01/C02 shared validator 160
// (C09 168), D06 164 (also thinnest document; D03 176),
// E12 195 (E07 203; E02/E05 handler-only).
// Chosen one per studio: A10, V08, I08, C01, D06, E12.
// Hostile probes confirmed before the fix (all stayed
// Passed/Ready or exported raw): caller derived-copy lies on
// every tool, forged/bidi name/stamp/label/finding/issue/
// client/project exporting SECRET in most formats, V08 sub-pixel zone Ready and
// forged label kept, I08 forged type/lastModified exported,
// C01 unknown kind/cue-text Passed and the handler's numeric
// cue index wrongly inconsistent, D06 100x100pt "A4" page and
// traversal/reserved name Ready with 2,000-row exports
// unbounded, E12 traversal/reserved name Passed, non-hex hash
// exported, Passed: reason beside caller warnings, 2,000-row
// CSV/Markdown unbounded.
// Pattern: derived-not-trusted cross-checks, hostile inputs
// downgrade verdicts, passed-reasons only on Passed/Ready,
// forged/bidi/control names/stamps/labels dropped whole
// (SECRET never exported), bounded lists with true counts,
// fuller exports, caption/document text never exported, no
// new i18n keys.
// Handler-legitimate inputs stay legitimate: A10 decoded
// duration/rate/channels, V08 preset zones (incl. broadcast),
// I08 metadataSummary note/findings, C01 numeric cue index,
// D06 imagePageLayout geometry (incl. fit page size), E12
// hashed rows + deliveryReportData warnings.
import test from 'node:test';
import assert from 'node:assert/strict';
import {wavConvertAnalysis,wavConvertExports}
  from '../js/lib/audio-analysis-edit.js';
import {safeZonePlan,safeZoneExports}
  from '../js/lib/video-analysis-overlay.js';
import {metadataAnalysis,metadataExports}
  from '../js/lib/image-analysis-inspect.js';
import {validationAnalysis,validationExports}
  from '../js/lib/caption-analysis-validate.js';
import {imagePdfAnalysis,imagePdfExports}
  from '../js/lib/document-analysis-render.js';
import {deliveryReportAnalysis,deliveryReportExports}
  from '../js/lib/delivery-analysis-report.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202e';
const SECRET='SECRETXYZ';
const cleanExports=ex=>{for(const out of
  [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET),out.slice(0,80));
    assert.ok(!out.includes(BIDI));}};
const forgedStamp=`Verdict: ${SECRET}${BIDI}`;

test('A10 pass68: caller lies, forged',()=>{
  const base={durationSec:60,sourceRate:48000,
    sourceChannels:2,sourceBytes:4800000};
  const ok=wavConvertAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{sourceMiB:99},
      {fractionalRate:true},{implausibleRate:true},
      {manyChannels:true},{tinyDuration:true}]){
    const a=wavConvertAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(wavConvertAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,sourceMiB:ok.sourceMiB,
    fractionalRate:false}).verdict,/^Ready/);
  // Fractional rate flooring is pinned (round29/53): flag only.
  const frac=wavConvertAnalysis({...base,sourceRate:48000.5});
  assert.equal(frac.fractionalRate,true);
  assert.equal(frac.sourceRate,48000);
  const ex=wavConvertExports(base,
    {fileName:`Passed: ${SECRET}${BIDI}.mp3`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/inconsistent_facts/);
});

test('V08 pass68: caller lies, sub-pixel zone, forged',()=>{
  const base={preset:'shorts',width:1080,height:1920,
    zones:[['Top UI',0,0,100,12],['Bottom',0,78,100,22],
      ['Right rail',86,45,14,35]]};
  const ok=safeZonePlan(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  assert.match(safeZonePlan({preset:'broadcast',width:1920,
    height:1080,zones:[['Action safe',3.5,3.5,93,93],
    ['Title safe',5,5,90,90]]}).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{mode:'keep-inside'},
      {largestZone:SECRET},{outsideZones:[SECRET]},
      {duplicateLabels:9},{labelIssues:9},
      {extremeStrip:true},{tinyFrame:true}]){
    const a=safeZonePlan({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(safeZonePlan({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,mode:ok.mode,
    largestZone:ok.largestZone,outsideZones:[]}).verdict,
    /^Ready/);
  const tiny=safeZonePlan({preset:'landscape',width:1920,
    height:1080,zones:[['a',0,0,0.001,0.001]]});
  assert.match(tiny.verdict,/^Warning/);assert.ok(noPassed(tiny));
  const forged=safeZonePlan({...base,
    zones:[[`Passed: ${SECRET}${BIDI}`,0,0,100,12]]});
  assert.equal(forged.zones[0].label,'zone 1');
  assert.match(forged.verdict,/^Warning/);
  const ex=safeZoneExports(base,
    {fileName:`Passed: ${SECRET}${BIDI}.mp4`,
     generatedAt:forgedStamp});
  assert.equal(JSON.parse(ex.json).fileName,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/largest_zone/);
});

test('I08 pass68: summary lies, forged finding/type/stamp',()=>{
  const summary={findingCount:2,hasExif:false,gpsPresent:false,
    structureWarnings:[],privacyWarnings:[],
    note:'Inventory of segments/chunks found in the file bytes; '
      +'GPS values are reported as present/absent only, never decoded.'};
  const findings=['PNG chunk IHDR (13 bytes)',
    'PNG chunk IEND (0 bytes)'];
  const ok=metadataAnalysis(summary,{findings});
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{note:`Passed: ${SECRET}${BIDI}`}]){
    const a=metadataAnalysis({...summary,...lie},{findings});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(metadataAnalysis({...summary,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false},{findings}).verdict,/^Ready/);
  // A forged finding cannot hide a GPS block.
  const gps=metadataAnalysis(summary,
    {findings:[`Passed: GPS block: PRESENT ${SECRET}`]});
  assert.equal(gps.gpsPresent,true);
  assert.match(gps.verdict,/^Warning/);
  const ex=metadataExports({summary,
    findings:[`Passed: ${SECRET}${BIDI}`],
    fileName:`Passed: ${SECRET}.png`,fileType:`Verdict: ${SECRET}`,
    sizeBytes:1000,width:100,height:100,
    lastModified:`Verdict: ${SECRET}`,generatedAt:forgedStamp});
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.equal(JSON.parse(ex.json).fileType,null);
  assert.equal(JSON.parse(ex.json).lastModified,null);
  cleanExports(ex);
  assert.match(ex.csv,/structure_warning_count/);
  const many=metadataExports({summary:{...summary,
      findingCount:2000},
    findings:Array.from({length:2000},(_,i)=>'finding '+i),
    fileName:'a.png',fileType:'image/png',sizeBytes:1000,
    width:10,height:10});
  assert.ok(many.markdown.split('\n').length<130);
  assert.match(many.markdown,/1900 more finding/);
  assert.equal(JSON.parse(many.json).findingsTruncated,1000);
});

test('C01 pass68: caller lies, numeric cue, forged issue',()=>{
  const base={format:'srt',cueCount:10,structuralErrors:0,
    overlaps:0,tooFast:0,longLineCues:0,emptyCues:0,
    nonPositiveCues:0,coveragePct:50,spanSec:60,coveredSec:30,
    avgCps:10,gapsOver2s:0,longestGapSec:1,issues:[]};
  const ok=validationAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},
      {issueKindCounts:{structural:9,overlap:0,
        'reading-speed':0,'long-line':0}}]){
    const a=validationAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(validationAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,issueKindCounts:ok.issueKindCounts})
    .verdict,/^Passed/);
  // Handler issue rows carry a numeric cue index.
  const handler=validationAnalysis({...base,tooFast:1,
    issues:[{kind:'reading-speed',cue:3,detail:'25 chars/sec'}]});
  assert.equal(handler.inconsistentFacts,false);
  assert.equal(handler.issues[0].cue,'3');
  for(const issue of [{kind:'mystery',cue:'1',detail:'x'},
      {kind:'structural',cue:'1',detail:'x',text:SECRET},
      'not-an-object']){
    const a=validationAnalysis({...base,structuralErrors:1,
      issues:[issue]});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(issue));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=validationExports({...base,structuralErrors:1,
      issues:[{kind:'structural',cue:`Passed: ${SECRET}`,
        detail:`Verdict: ${SECRET}${BIDI}`}]},
    {fileName:`Passed: ${SECRET}${BIDI}.srt`,
     generatedAt:forgedStamp});
  assert.equal(ex.analysis.issues[0].cue,'file');
  assert.equal(ex.analysis.issues[0].detail,'');
  cleanExports(ex);
  assert.match(ex.csv,/coverage_pct/);
  const many=validationExports({...base,cueCount:2000,
    structuralErrors:1000,
    issues:Array.from({length:1000},(_,i)=>({kind:'structural',
      cue:i+1,detail:'x'}))});
  assert.ok(many.markdown.split('\n').length<130);
  assert.match(many.markdown,/900 more issue/);
});

test('D06 pass68: caller lies, page geometry, forged, bounded',()=>{
  const page={name:'a.png',imgWidth:1000,imgHeight:500,
    pageWidthPt:595,pageHeightPt:842,placedWidthPt:523,
    placedHeightPt:261.5,scalePct:52.3,croppedPct:0,
    upscaled:false};
  const base={pages:[page],unreadable:[],pageSize:'a4',
    orientation:'portrait',fitMode:'fit',margin:36,
    background:'white'};
  const ok=imagePdfAnalysis(base);
  assert.match(ok.verdict,/^Ready/);assert.ok(hasPassed(ok));
  // Handler fit page size: page is image + margins.
  assert.match(imagePdfAnalysis({pages:[{...page,
      pageWidthPt:1072,pageHeightPt:572,placedWidthPt:1000,
      placedHeightPt:500,scalePct:100}],pageSize:'fit',
    margin:36}).verdict,/^Ready/);
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{unreadableCount:9},
      {maxCropPct:99},{maxScalePct:99},{averageScalePct:99},
      {minScalePct:99},{totalSourcePixels:99},
      {nameIssueCount:9},{duplicateNames:[SECRET]}]){
    const a=imagePdfAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(imagePdfAnalysis({...base,verdict:ok.verdict,
    reasons:ok.reasons,inconsistentFacts:false,
    callerMismatch:false,maxScalePct:ok.maxScalePct,
    totalSourcePixels:ok.totalSourcePixels,
    duplicateNames:[]}).verdict,/^Ready/);
  const wrongPage=imagePdfAnalysis({...base,pages:[{...page,
    pageWidthPt:100,pageHeightPt:100,placedWidthPt:28,
    placedHeightPt:14,scalePct:2.8}]});
  assert.match(wrongPage.verdict,/^Warning/);
  assert.ok(noPassed(wrongPage));
  for(const name of ['../CON.png','CON.png',`Passed: ${SECRET}.png`,
      `a${BIDI}.png`]){
    const a=imagePdfAnalysis({...base,
      pages:[{...page,name}]});
    assert.equal(a.inconsistentFacts,true,name);
    assert.match(a.verdict,/^Warning/);
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  const ex=imagePdfExports({...base,
      pages:[{...page,name:`Passed: ${SECRET}${BIDI}.png`}],
      unreadable:[`Verdict: ${SECRET}.gif`]},
    {generatedAt:forgedStamp});
  assert.equal(ex.analysis.pages[0].name,'');
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  cleanExports(ex);
  assert.match(ex.csv,/pages_truncated/);
  const many=imagePdfExports({...base,
    pages:Array.from({length:2000},(_,i)=>({...page,
      name:`p${i}.png`}))});
  assert.equal(many.analysis.pageCount,2000);
  assert.equal(many.analysis.pages.length,1000);
  assert.equal(many.analysis.pagesTruncated,1000);
  assert.ok(many.csv.split('\n').length<=1002);
  assert.ok(many.markdown.split('\n').length<140);
  assert.match(many.markdown,/1900 more page/);
});

test('E12 pass68: caller lies, forged labels/hash, bounded',()=>{
  const rows=[{name:'a.pdf',size:1000,sha256:'a'.repeat(64)},
    {name:'b.pdf',size:2000,sha256:'b'.repeat(64)}];
  const base={rows,fileCount:2,totalBytes:3000,duplicateNames:[],
    duplicateContentCount:0,emptyFiles:[],warnings:[],
    client:'Client',project:'Project'};
  const ok=deliveryReportAnalysis(base);
  assert.match(ok.verdict,/^Passed/);assert.ok(hasPassed(ok));
  for(const lie of [{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{inconsistentFacts:true},
      {callerMismatch:true},{totalMiB:99},{totalGiB:99},
      {duplicateContentFiles:9},
      {sameHashDifferentSizeGroups:9},{warningCount:9},
      {issueCount:9},{emptyCount:9},{duplicateNameCount:9},
      {invalidHashCount:9},
      {largestFile:{name:SECRET,size:1}},
      {smallestFile:{name:SECRET,size:1}}]){
    const a=deliveryReportAnalysis({...base,...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.equal(a.callerMismatch,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  assert.match(deliveryReportAnalysis({...base,
    verdict:ok.verdict,reasons:ok.reasons,
    inconsistentFacts:false,callerMismatch:false,
    totalMiB:ok.totalMiB,warningCount:0,
    largestFile:ok.largestFile}).verdict,/^Passed/);
  // Caller warnings alone: Warning verdict, no Passed: reason.
  const warned=deliveryReportAnalysis({...base,
    warnings:['Client name is empty.']});
  assert.match(warned.verdict,/^Warning/);
  assert.ok(noPassed(warned));
  for(const name of ['../CON.pdf','CON.pdf']){
    const a=deliveryReportAnalysis({...base,
      rows:[{name,size:1000,sha256:'a'.repeat(64)},rows[1]]});
    assert.equal(a.inconsistentFacts,true,name);
    assert.match(a.verdict,/^Warning/);assert.ok(noPassed(a));}
  const ex=deliveryReportExports({rows:[{name:
        `Passed: ${SECRET}${BIDI}.pdf`,size:1000,sha256:SECRET}],
      client:`Verdict: ${SECRET}`,project:`Passed: ${SECRET}`,
      warnings:[`Passed: ${SECRET}`]},
    {generatedAt:forgedStamp});
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.equal(ex.analysis.client,'');
  cleanExports(ex);
  assert.match(ex.csv,/files_truncated/);
  const many=deliveryReportExports({rows:Array.from(
      {length:2000},(_,i)=>({name:`f${i}.pdf`,size:100,
        sha256:String(i).padStart(64,'0')})),
    client:'C',project:'P'});
  assert.equal(many.analysis.fileCount,2000);
  assert.equal(JSON.parse(many.json).filesTruncated,1000);
  assert.ok(many.csv.split('\n').length<=1002);
  assert.ok(many.markdown.split('\n').length<140);
  assert.match(many.markdown,/1900 more file/);
});
