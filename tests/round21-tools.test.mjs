// Round 21 pass 20 tool deepening: V10/A05/C09/C10/C11/E01/E10/D10 —
// measured thinnest remaining handlers not deepened in passes 14-19
// (missing verdict and/or missing export formats: V10/C09 no verdict and
// no report exports; C10/C11 no verdict, JSON only; A05/E10 no verdict,
// JSON/CSV only; E01 no verdict, no Markdown; D10 no verdict, no CSV).
// Pure analysis + JSON/CSV/Markdown/txt exports from measured facts only;
// cue text is never exported; estimates labelled, unknowns stay null.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {segmentVerdictAnalysis,segmentPlanExports}
  from '../js/lib/analysis-video.js';
import {silenceSummary,silenceAnalysis,silenceExports}
  from '../js/lib/analysis-audio.js';
import {cueEditorAnalysis,cueEditorExports,subtitleRepairAnalysis,
  subtitleRepairExports,subtitleMergeAnalysis,subtitleMergeExports}
  from '../js/lib/analysis-caption.js';
import {renamePlanAnalysis,renamePlanExports,manifestDiffAnalysis,
  manifestDiffExports} from '../js/lib/analysis-delivery.js';
import {docChecklistAnalysis,docChecklistExports}
  from '../js/lib/analysis-document.js';
import {mergePlan,repairSummary} from '../js/tools/caption.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('V10 segment verdict: ready, blocked, unknown duration, exports',()=>{
  const ready=segmentVerdictAnalysis({durationSec:120,startSec:10,
    endSec:25,sourceBytes:1200000,format:'webm'});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.lengthSec,15);
  assert.equal(ready.pctOfSource,12.5);
  assert.equal(ready.estimatedBytes,150000);
  assert.ok(ready.reasons.some(r=>/average bitrate/.test(r)));
  const blocked=segmentVerdictAnalysis({durationSec:900,startSec:0,
    endSec:601});
  assert.match(blocked.verdict,/^Failed/);
  const backwards=segmentVerdictAnalysis({durationSec:60,startSec:20,
    endSec:10});
  assert.match(backwards.verdict,/^Failed/);
  const unknown=segmentVerdictAnalysis({durationSec:0,startSec:0,
    endSec:10,sourceBytes:5000});
  assert.match(unknown.verdict,/^Warning/);
  assert.equal(unknown.pctOfSource,null);
  assert.equal(unknown.estimatedBytes,null);
  assert.ok(unknown.reasons.some(r=>/recorder stops/.test(r)));
  const ex=segmentPlanExports({durationSec:120,startSec:10,endSec:25,
    sourceBytes:1200000,format:'webm'},{fileName:'a|b.mp4'});
  assert.match(ex.csv,/length_sec,15/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/not frame-accurate/);
  assert.equal(JSON.parse(ex.json).verdict,ready.verdict);
  assert.throws(()=>segmentVerdictAnalysis({durationSec:NaN,startSec:0,
    endSec:1}),/finite/);
  assert.throws(()=>segmentVerdictAnalysis(null),/finite/);
});

test('A05 silence verdict: ready, leading/trailing, all-silent, exports',()=>{
  const sum=silenceSummary([{start:0,end:3},{start:20,end:35}],60);
  const a=silenceAnalysis(sum,{thresholdDb:-45,minSeconds:0.3,
    durationSec:60});
  assert.match(a.verdict,/^Warning/);
  assert.ok(a.reasons.some(r=>/leading silence/.test(r)));
  assert.ok(a.reasons.some(r=>/Longest silent region is 15s/.test(r)));
  const clean=silenceAnalysis(silenceSummary([],30),{durationSec:30});
  assert.match(clean.verdict,/no silence/);
  const all=silenceAnalysis(silenceSummary([{start:0,end:10}],10),
    {durationSec:10});
  assert.match(all.verdict,/^Failed/);
  const ex=silenceExports(sum,{thresholdDb:-45,minSeconds:0.3,
    durationSec:60,fileName:'a|b.wav'});
  assert.match(ex.csv,/index,startSec,endSec,lengthSec/);
  assert.match(ex.markdown,/a\\\|b\.wav/);
  assert.match(ex.txt,/quiet speech below the threshold/);
  assert.equal(JSON.parse(ex.json).verdict,a.verdict);
  assert.throws(()=>silenceAnalysis(null),/summary/);
  assert.throws(()=>silenceAnalysis({regions:'x'}),/summary/);
  const hostile=silenceAnalysis({regions:[],count:'x',silencePct:NaN,
    speechSec:null,longest:{length:'x'}});
  assert.equal(hostile.count,0);
  assert.equal(hostile.longest,null);
});

test('C09 editor verdict: counts only, invalid/empty block, no cue text',()=>{
  const cues=[{index:1,start:0,end:2000,text:'SECRET opening line'},
    {index:2,start:1500,end:2500,text:'overlap here'},
    {index:3,start:3000,end:3000,text:'bad range'},
    {index:4,start:4000,end:6000,text:'  '}];
  const a=cueEditorAnalysis(cues,{originalCount:3,editCap:500});
  assert.match(a.verdict,/^Failed/);
  assert.deepEqual(a.invalidCues,[3]);
  assert.deepEqual(a.emptyCues,[4]);
  assert.equal(a.overlapsAfter,1);
  assert.equal(a.netChange,1);
  const ok=cueEditorAnalysis([{start:0,end:2000,text:'hello world'}],
    {originalCount:1});
  assert.match(ok.verdict,/^Ready/);
  const fast=cueEditorAnalysis([{start:0,end:500,
    text:'a very long line that nobody can read in half a second flat'}]);
  assert.match(fast.verdict,/^Warning/);
  assert.equal(fast.tooFastCues,1);
  assert.equal(fast.longLineCues,1);
  const ex=cueEditorExports(cues,{originalCount:3,fileName:'x.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/invalid_cues,1/);
  assert.throws(()=>cueEditorAnalysis(null),/list/);
  const hostile=cueEditorAnalysis([null,{start:'x',end:NaN,text:null}],
    {originalCount:'x',editCap:-5});
  assert.equal(hostile.invalidCues.length,2);
  assert.equal(hostile.netChange,null);
  assert.equal(hostile.editCap,500);
});

test('C10 repair verdict from handler summary, counts-only exports',()=>{
  const sum=repairSummary({format:'srt',
    cues:[{index:1,start:0,end:1000,text:'SECRET recovered'}],
    changes:['Renumbered cues sequentially from 1'],
    remainingErrors:[],text:'x'.repeat(50)},'y'.repeat(100));
  const a=subtitleRepairAnalysis(sum);
  assert.match(a.verdict,/^Ready — repaired/);
  assert.ok(a.reasons.some(r=>/50%/.test(r)));
  const bad=subtitleRepairAnalysis({format:'vtt',cuesRecovered:2,
    changeCount:1,remainingErrorCount:3,overlapsRemaining:1,emptyCues:1});
  assert.match(bad.verdict,/^Warning/);
  const none=subtitleRepairAnalysis({format:'bogus',cuesRecovered:0});
  assert.match(none.verdict,/^Failed/);
  assert.equal(none.format,'unknown');
  const ex=subtitleRepairExports(sum,{fileName:'broken.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/cues_recovered,1/);
  const hostile=subtitleRepairAnalysis({cuesRecovered:-3,
    changeCount:NaN,originalChars:'x'});
  assert.equal(hostile.cuesRecovered,0);
  assert.equal(hostile.originalChars,null);
});

test('C11 merge verdict from handler plan, exports carry names not text',()=>{
  const plan=mergePlan([
    {name:'a.srt',cues:[{index:1,start:0,end:2000,text:'SECRET one'}],
     offsetMs:0,errors:0},
    {name:'b.srt',cues:[{index:1,start:0,end:2000,text:'SECRET two'}],
     offsetMs:1000,errors:1}]);
  const a=subtitleMergeAnalysis(plan);
  assert.match(a.verdict,/^Warning/);
  assert.equal(a.overlapsAfter,1);
  assert.equal(a.sourceErrors,1);
  const clean=subtitleMergeAnalysis(mergePlan([
    {name:'a.srt',cues:[{index:1,start:0,end:2000,text:'one'}],offsetMs:0},
    {name:'b.srt',cues:[{index:1,start:0,end:2000,text:'two'}],
     offsetMs:5000}]));
  assert.match(clean.verdict,/^Ready/);
  const ex=subtitleMergeExports(plan);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/a\.srt,0,1,1,0/);
  assert.match(ex.markdown,/\| b\.srt \| 1000 \|/);
  assert.throws(()=>subtitleMergeAnalysis(null),/merge plan/);
  assert.throws(()=>subtitleMergeAnalysis({files:'x'}),/merge plan/);
  const hostile=subtitleMergeAnalysis({files:[null],totalCues:'x',
    largestGapMs:-5});
  assert.equal(hostile.totalCues,0);
  assert.equal(hostile.largestGapMs,0);
  assert.match(hostile.verdict,/^Failed/);
});

test('E01 rename verdict: duplicates fail, ext change warns, Markdown',()=>{
  const ok=renamePlanAnalysis([{from:'a.txt',to:'b.txt'},
    {from:'c.txt',to:'d.txt'}]);
  assert.match(ok.verdict,/^Ready/);
  assert.equal(ok.changed,2);
  const dup=renamePlanAnalysis([{from:'a.txt',to:'Same.txt'},
    {from:'b.txt',to:'same.txt'}]);
  assert.match(dup.verdict,/^Failed/);
  assert.deepEqual(dup.duplicates,['same.txt']);
  const ext=renamePlanAnalysis([{from:'a.mov',to:'a.mp4'}]);
  assert.match(ext.verdict,/^Warning/);
  assert.equal(ext.extChanged,1);
  const reserved=renamePlanAnalysis([{from:'a.txt',to:'CON.txt'}]);
  assert.ok(reserved.warningCount>=1);
  const ex=renamePlanExports([{from:'a|b.txt',to:'c.txt'}]);
  assert.match(ex.markdown,/a\\\|b\.txt/);
  assert.equal(ex.txt,'a|b.txt -> c.txt\n');
  assert.equal(JSON.parse(ex.json).verdict,ex.analysis.verdict);
  assert.throws(()=>renamePlanAnalysis('x'),/list/);
  const hostile=renamePlanAnalysis([null,{from:1,to:null}]);
  assert.equal(hostile.emptyNames,2);
  assert.match(hostile.verdict,/^Failed/);
});

test('E10 manifest diff verdict: match, differences, blind spots, exports',()=>{
  const rows=[{name:'a.mp4',change:'Changed',oldSize:100,newSize:150,
      sizeDelta:50,oldHash:'aaa',newHash:'bbb'},
    {name:'b.mp4',change:'Unchanged',oldSize:10,newSize:10,sizeDelta:0,
      oldHash:'ccc',newHash:'ccc'},
    {name:'c.mp4',change:'Unknown (no hash)',oldSize:null,newSize:5,
      sizeDelta:null,oldHash:'',newHash:'ddd'}];
  const a=manifestDiffAnalysis(rows,{beforeCount:3,afterCount:3,
    skipped:1,duplicates:0,oldTotalBytes:null,newTotalBytes:null});
  assert.match(a.verdict,/blind spots/);
  assert.equal(a.summary.changed,1);
  assert.equal(a.totalDeltaBytes,null);
  const match=manifestDiffAnalysis([rows[1]],{oldTotalBytes:10,
    newTotalBytes:10});
  assert.match(match.verdict,/manifests match/);
  const diff=manifestDiffAnalysis([rows[0]],{oldTotalBytes:100,
    newTotalBytes:150});
  assert.match(diff.verdict,/differences measured/);
  assert.ok(diff.reasons.some(r=>/\+50 bytes \(50%\)/.test(r)));
  const ex=manifestDiffExports(rows,{beforeCount:3,afterCount:3});
  assert.match(ex.csv,/Changed,a\.mp4,100,150,50,aaa,bbb/);
  assert.match(ex.markdown,/\| Changed \| a\.mp4 \| 100 \| 150 \|/);
  assert.match(ex.txt,/Unknown: 1/);
  assert.equal(JSON.parse(ex.json).summary.unknown,1);
  assert.throws(()=>manifestDiffAnalysis(null),/list/);
  const hostile=manifestDiffAnalysis([null,{name:5,change:'Bogus',
    oldSize:'x'}],{skipped:-2});
  assert.equal(hostile.summary.unknown,2);
  assert.equal(hostile.skipped,0);
});

test('D10 checklist verdict: open checks, ready, CSV export',()=>{
  const open=docChecklistAnalysis({files:[{name:'a.pdf',size:100}],
    items:[{label:'Final version',done:true},
      {label:'Backup stored',done:false}]});
  assert.match(open.verdict,/checks still open/);
  assert.equal(open.completePct,50);
  assert.deepEqual(open.remaining,['Backup stored']);
  const ready=docChecklistAnalysis({files:[{name:'a.pdf',size:100}],
    items:[{label:'Final version',done:true}]});
  assert.match(ready.verdict,/^Ready/);
  const empty=docChecklistAnalysis({files:[],items:[]});
  assert.match(empty.verdict,/^Failed/);
  const dup=docChecklistAnalysis({files:[{name:'a.pdf',size:1}],
    items:[{label:'Check',done:true},{label:'check',done:true}]});
  assert.deepEqual(dup.duplicateLabels,['check']);
  const ex=docChecklistExports({files:[{name:'a|b.pdf',size:100}],
    items:[{label:'Final, version',done:true}]});
  assert.match(ex.csv,/check,done/);
  assert.match(ex.csv,/"Final, version",true/);
  assert.match(ex.markdown,/a\\\|b\.pdf/);
  assert.match(ex.txt,/attestation/);
  assert.equal(JSON.parse(ex.json).complete,1);
  const hostile=docChecklistAnalysis({files:'x',items:[null,
    {label:null,done:'yes'}]});
  assert.equal(hostile.fileCount,0);
  assert.equal(hostile.done,0);
  assert.equal(hostile.emptyLabels,2);
});

test('round21 wiring: verdicts and downloads reachable in handlers',()=>{
  const video=read('js/tools/video.js'),audio=read('js/tools/audio.js'),
    caption=read('js/tools/caption.js'),
    delivery=read('js/tools/delivery.js'),
    document=read('js/tools/document.js');
  assert.match(video,/segmentPlanExports\(/);
  assert.match(video,/segmentVerdictAnalysis\(/);
  assert.match(audio,/qualityExports\.analysis\.verdict/);
  assert.match(caption,/cueEditorExports\(cues/);
  assert.match(caption,/subtitleRepairAnalysis\(sum\)/);
  assert.match(caption,/subtitleMergeAnalysis\(plan\)/);
  assert.match(delivery,/renamePlanExports\(names\)\.analysis/);
  assert.match(delivery,/manifestDiffAnalysis\(rows/);
  assert.match(document,/docChecklistAnalysis\(\{files,items\}\)/);
  assert.match(document,/document-checklist\.csv/);
  // No new catalogue keys: reused generic keys only.
  assert.match(video,/t\('video\.v08\.downloadPlan'/);
  assert.match(delivery,/t\('delivery\.common\.downloadMarkdown'\)/);
});
