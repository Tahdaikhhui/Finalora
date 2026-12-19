// Round 24 pass 23 tool deepening: C12/E08/C06/A12/D02/D12/E02/E11 —
// measured thinnest remaining (C12 JSON/Markdown only, batch JSON only;
// E08/C06/A12/D02/D12 three formats, no txt, E08 warnings-only and C06
// reasons export-only; E02 verdict with no reasons; E11 bare tick-list
// txt/Markdown). Measured facts only; caption exports carry counts,
// cue numbers and timings, never cue text.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {captionQualityAnalysis,captionQualityExports,
  captionBatchAnalysis,captionBatchExports,lineLengthExports}
  from '../js/lib/analysis-caption.js';
import {audioQualityExports} from '../js/lib/analysis-audio.js';
import {mergePlanExports,documentReportExports}
  from '../js/lib/analysis-document.js';
import {zipPackagePlan,zipPackageAnalysis,zipPackageExports,
  checklistAnalysis,checklistExports}
  from '../js/lib/analysis-delivery.js';
import {slugReport} from '../js/tools/delivery.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('C12 quality: verdict/reasons, CSV/txt, never cue text',()=>{
  const clean=captionQualityAnalysis({format:'srt',cueCount:10,
    avgCps:12,stats:{coveragePct:80,spanSec:60,coveredSec:48}});
  assert.match(clean.verdict,/^Passed/);
  assert.ok(clean.reasons.some(r=>/passed structural/.test(r)));
  const gaps=captionQualityAnalysis({format:'vtt',cueCount:5,
    stats:{gapsOver2s:2,longestGapSec:4.5}});
  assert.match(gaps.verdict,/^Warning — long gaps/);
  const bad=captionQualityAnalysis({format:'srt',cueCount:3,
    stats:{nonPositiveCues:1}});
  assert.match(bad.verdict,/^Failed — invalid cue ranges/);
  const none=captionQualityAnalysis({format:'srt',cueCount:0});
  assert.match(none.verdict,/no readable cues/);
  const ex=captionQualityExports({format:'vtt',cueCount:5,avgCps:25,
    tooFast:2,overlaps:[{a:1,b:2,overlapMs:200,text:'SECRET line'}],
    stats:{coveragePct:50,spanSec:20}},
    {fileName:'a|b.vtt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/overlap_cue_1_2_ms,200/);
  assert.match(ex.csv,/cue_count,5/);
  assert.match(ex.txt,/never cue text/);
  assert.match(ex.markdown,/a\\\|b\.vtt/);
  assert.equal(JSON.parse(ex.json).overlapPairs,1);
  assert.throws(()=>captionQualityAnalysis({format:'ass'}),/srt or vtt/);
  assert.throws(()=>captionQualityAnalysis({format:'srt',overlaps:'x'}),
    /list/);
  const hostile=captionQualityAnalysis({format:'srt',cueCount:'x',
    overlaps:[null,{a:'x',b:2},{a:1,b:2,overlapMs:-5}],
    stats:'nope'});
  assert.equal(hostile.cueCount,0);
  assert.equal(hostile.overlapPairs,1);
  assert.equal(hostile.totalOverlapMs,0);
});

test('C12 batch: per-file verdicts, totals, counts-only exports',()=>{
  const results=[
    {name:'ok.srt',format:'srt',cueCount:10,errorCount:0,
     overlapCount:0,tooFast:0,longLineCues:0,avgCps:12,
     errors:[],overlaps:[]},
    {name:'warn.vtt',format:'vtt',cueCount:5,errorCount:0,
     overlapCount:1,tooFast:0,longLineCues:2,avgCps:15},
    {name:'bad|srt',format:'srt',cueCount:2,errorCount:3,
     overlapCount:0,tooFast:0,longLineCues:0,avgCps:0,
     errors:[{block:1,message:'SECRET detail'}]}];
  const a=captionBatchAnalysis(results);
  assert.deepEqual(a.rows.map(r=>r.verdict),
    ['Passed','Warning','Failed']);
  assert.equal(a.cues,17);assert.equal(a.errors,3);
  assert.match(a.verdict,/^Failed — structural errors in batch/);
  const ex=captionBatchExports(results,{engine:'Worker'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'error detail must not leak');
  assert.match(ex.csv,/file,format,cues,errors,overlaps/);
  assert.match(ex.csv,/warn\.vtt,vtt,5,0,1,0,2,15,false,3,false,false,Warning/); // Round 76 fuller CSV
  assert.match(ex.markdown,/bad\\\|srt/);
  assert.match(ex.txt,/Passed\/Warning\/Failed: 1\/1\/1/);
  const empty=captionBatchExports([]);
  assert.equal(empty.csv.trim(),
    'file,format,cues,errors,overlaps,over_20_cps,long_line_cues,avg_cps,inconsistent_facts,supplied_rows,rows_truncated,caller_mismatch,verdict'); // Round 76 fuller CSV
  assert.match(empty.analysis.verdict,/no files/);
  assert.throws(()=>captionBatchAnalysis('x'),/list/);
});

test('C06 line length: txt export, clean/no-cue reasons',()=>{
  const clean=lineLengthExports({cueCount:4,maxLine:42,long:[]},
    {fileName:'s.srt'});
  assert.match(clean.analysis.verdict,/^Passed/);
  assert.ok(clean.analysis.reasons.some(r=>/no rewrap is needed/.test(r)));
  assert.equal(clean.csv.trim(),
    'cue,long_line_lengths,lines_before,lines_after,oversize_words,has_tags,worst_line_chars,over_by_chars,limit_chars,cue_count,long_line_pct,verdict,clean_cues,total_long_lines,inconsistent_facts,caller_mismatch,worst_over_by_chars,clean_pct,long_line_count,supplied_long_rows,rows_truncated,total_over_by_chars'); // Round 68 pass 63 // Round 56 pass 55: fuller C06 export columns
  assert.match(clean.txt,/Finalora C06/);
  assert.match(clean.txt,/never cue text/);
  const none=lineLengthExports({cueCount:0,maxLine:42,long:[]});
  assert.ok(none.analysis.reasons.some(r=>/No cues were measured/.test(r)));
  const long=lineLengthExports({cueCount:2,maxLine:42,long:[
    {index:1,longLines:[50],before:1,after:2,oversizeWords:[]}]});
  assert.match(long.txt,/Worst line: 50 chars/);
});

test('E08 ZIP plan: verdict/reasons + txt, guard/empty honesty',()=>{
  const plan=zipPackagePlan([{name:'a.mp4',size:900},
    {name:'notes.txt',size:100}],{folder:'delivery'});
  const a=zipPackageAnalysis(plan);
  assert.match(a.verdict,/^Ready/);
  assert.ok(a.reasons.some(r=>/within the .* guard/.test(r)));
  assert.equal(a.largestEntry.entryName,'delivery/a.mp4');
  const ex=zipPackageExports(plan);
  assert.match(ex.txt,/Finalora E08/);
  assert.match(ex.txt,/Verdict: Ready/);
  assert.match(ex.markdown,/Verdict: Ready/);
  assert.equal(JSON.parse(ex.json).verdict,a.verdict);
  const over=zipPackageAnalysis(zipPackagePlan(
    [{name:'a.mp4',size:900},{name:'a.mp4',size:900},
     {name:'empty.txt',size:0}],{maxTotalBytes:1000}));
  assert.match(over.verdict,/^Failed — over the local ZIP guard/);
  assert.ok(over.reasons.some(r=>/numbered/.test(r)));
  const empty=zipPackageAnalysis(zipPackagePlan([]));
  assert.match(empty.verdict,/nothing to package/);
  assert.throws(()=>zipPackageAnalysis(null),/plan is required/);
  assert.throws(()=>zipPackageAnalysis({entries:'x'}),/plan is required/);
});

test('A12 quality: txt + measured facts, silence stays null',()=>{
  const ex=audioQualityExports({peakDbfs:-3,clippingSamples:0,
    integratedLufs:-16,momentaryMaxLufs:-10,shortTermMaxLufs:-12,
    rmsDbfs:[-20,-21],durationSec:60,channels:2},
    {fileName:'ep|1.mp3'});
  assert.match(ex.txt,/Finalora A12/);
  assert.match(ex.txt,/Verdict: Passed/);
  assert.match(ex.txt,/Integrated: -16 LUFS/);
  assert.match(ex.txt,/Streaming \/ video platforms \(-14 LUFS\): gain \+2 dB/);
  assert.match(ex.csv,/durationSec,60/);
  assert.match(ex.csv,/loudnessRangeDb,4/);
  assert.match(ex.markdown,/ep\\\|1\.mp3/);
  const silent=audioQualityExports({peakDbfs:null,clippingSamples:0,
    integratedLufs:null});
  assert.match(silent.txt,/not measurable/);
  assert.match(silent.txt,/gain —/);
  assert.ok(!/gain \+/.test(silent.txt),'no invented gain for silence');
});

test('D02 merge plan txt; D12 report txt + fuller facts',()=>{
  const merge=mergePlanExports([{name:'a.pdf',pages:3,sizeBytes:100},
    {name:'b.pdf',pages:2,sizeBytes:200}],{title:'Merged'});
  assert.match(merge.txt,/Finalora D02/);
  assert.match(merge.txt,/1\. a\.pdf — 3 page\(s\), 100 bytes → merged pages 1–3/);
  assert.match(merge.txt,/known only after merging/);
  const doc=documentReportExports({pages:2,sizeBytes:2000,
    firstPagePoints:{width:612,height:792},title:'T',author:'A',
    created:'2026-01-01T00:00:00Z'},{fileName:'doc|1.pdf'});
  assert.match(doc.txt,/Finalora D12/);
  assert.match(doc.txt,/First page: Letter/);
  assert.match(doc.txt,/Metadata completeness: 33.33%/);
  assert.match(doc.csv,/metadataMissing,subject keywords creator producer/);
  assert.match(doc.csv,/orientation,portrait/);
  assert.match(doc.markdown,/doc\\\|1\.pdf/);
  const text=documentReportExports({sizeBytes:120,
    textStatistics:{words:0}});
  assert.match(text.txt,/Kind: text/);
  assert.ok(text.analysis.reasons.some(r=>/no words/.test(r)));
});

test('E02 slug reasons + txt report, over-length verdict',()=>{
  const rep=slugReport(['My File!.MP4','my file.mp4','plain.txt']);
  assert.match(rep.verdict,/collisions/);
  assert.ok(rep.reasons.some(r=>/2 of 3 name\(s\) changed/.test(r)));
  assert.ok(rep.reasons.some(r=>/Colliding name\(s\): my-file\.mp4/.test(r)));
  assert.match(rep.txt,/Finalora E02/);
  assert.match(rep.txt,/My File!\.MP4 -> my-file\.mp4/);
  assert.match(rep.markdown,/Verdict: Warning/);
  assert.match(rep.csv,/original,slug,changed,fallback/);
  const numbered=slugReport(['a b.txt','a-b.txt'],
    {numberDuplicates:true});
  assert.ok(numbered.reasons.some(r=>/numbered/.test(r)));
  const fallback=slugReport(['日本語.mp4','ok.txt']);
  assert.ok(fallback.reasons.some(r=>/became “file”/.test(r)));
  const over=slugReport(['abcdefghij.txt','abcdefghij!.txt'],
    {numberDuplicates:true,maxLength:10});
  assert.deepEqual(over.overLength,['abcdefghij-2.txt']);
  assert.match(over.verdict,/max length/);
  assert.ok(over.reasons.some(r=>/Over the 10-character/.test(r)));
  const none=slugReport([]);
  assert.ok(none.reasons.some(r=>/No names yet/.test(r)));
});

test('E11 checklist: reasons + verdict in txt/Markdown/JSON',()=>{
  const items=[{label:'Files included',done:true},
    {label:'Backup archived',done:false}];
  const a=checklistAnalysis(items);
  assert.ok(a.reasons.some(r=>/1 of 2 item\(s\) still unchecked: Backup archived/.test(r)));
  const ex=checklistExports(items,{generatedAt:'2026-12-19T00:00:00Z'});
  assert.match(ex.txt,/\[x\] Files included/);
  assert.match(ex.txt,/Verdict: Warning — 1 item\(s\) still unchecked/);
  assert.match(ex.txt,/does not verify/);
  assert.match(ex.markdown,/Verdict: Warning/);
  assert.deepEqual(JSON.parse(ex.json).reasons,a.reasons);
  const done=checklistAnalysis([{label:'x',done:true}]);
  assert.ok(done.reasons.some(r=>/attestation, not a measured/.test(r)));
  const empty=checklistExports([]);
  assert.match(empty.txt,/nothing has been attested/);
  assert.match(empty.analysis.verdict,/empty/);
});

test('round24 wiring: builders and new labels reachable in handlers',()=>{
  const caption=read('js/tools/caption.js'),
    delivery=read('js/tools/delivery.js'),
    audio=read('js/tools/audio.js'),
    document=read('js/tools/document.js');
  assert.match(caption,/captionQualityExports\(\{format:d\.parsed\.format/);
  assert.match(caption,/captionBatchExports\(results/);
  assert.match(caption,/t\('caption\.c12\.downloadCsv'\)/);
  assert.match(caption,/t\('caption\.c12\.downloadTxt'\)/);
  assert.match(caption,/t\('caption\.c12\.downloadBatchReportFormat'/);
  assert.match(caption,/rep\.reasons\.map\(x=>\[t\('caption\.common\.note'\),x\]\)/);
  assert.match(caption,/buildReport\(\)\.txt/);
  assert.match(delivery,/zipPackageAnalysis\(plan\)/);
  assert.match(delivery,/zipPackageExports\(plan\)\.txt/);
  assert.match(delivery,/t\('delivery\.e08\.downloadPlanTxt'\)/);
  assert.match(delivery,/rep\.reasons\.map\(x=>\[t\('delivery\.common\.note'\),x\]\)/);
  assert.match(delivery,/downloadText\(rep\.txt,'readable-filenames-report\.txt'/);
  assert.match(delivery,/downloadText\(ex\.txt,'delivery-checklist\.txt'/);
  assert.match(delivery,/downloadText\(ex\.markdown,'delivery-checklist\.md'/);
  assert.match(audio,/qualityExports\.txt/);
  assert.match(audio,/t\('audio\.a12\.downloadTxt'\)/);
  assert.match(document,/dlPlan\(\(\)=>buildPlan\(\)\.txt,'txt'/);
  assert.match(document,/reportExports\.txt/);
  assert.match(document,/t\('document\.d12\.downloadTxt'\)/);
});
