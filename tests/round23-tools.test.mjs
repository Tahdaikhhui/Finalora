// Round 23 pass 22 tool deepening: C01/C02/C07/E05/E07/A03/I02/V09 —
// thinnest remaining surfaces (validator/C07 JSON + conditional CSV
// only; E05 JSON/txt only, no reasons; E07 warnings, no verdict or
// Markdown/txt report; A03/I02/V09 JSON/CSV/Markdown, no txt).
// Measured facts only; caption exports carry counts/cue numbers and
// measured issue details, never cue text; clean reports still export.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validationAnalysis,validationExports,overlapAnalysis,
  overlapExports} from '../js/lib/analysis-caption.js';
import {manifestAnalysis,manifestReportExports}
  from '../js/lib/analysis-delivery.js';
import {peakExports} from '../js/lib/analysis-audio.js';
import {imageConversionExports} from '../js/lib/analysis-image.js';
import {bitrateExports} from '../js/lib/analysis-video.js';
import {overlapReport} from '../js/tools/caption.js';
import {hashVerifyReport,parseExpectedHash}
  from '../js/tools/delivery.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('C01/C02 validation verdict: clean, warning, failed, exports',()=>{
  const clean=validationAnalysis({format:'srt',cueCount:10,
    coveragePct:80,spanSec:60,coveredSec:48,avgCps:12});
  assert.match(clean.verdict,/^Passed/);
  assert.ok(clean.reasons.some(r=>/passed structural/.test(r)));
  const warn=validationAnalysis({format:'vtt',cueCount:5,overlaps:1,
    tooFast:2,gapsOver2s:1,longestGapSec:4.5,
    issues:[{kind:'overlap',cue:'1 / 2',detail:'Cues overlap by 200 ms'}]});
  assert.match(warn.verdict,/^Warning/);
  assert.ok(warn.reasons.some(r=>/gap\(s\) over 2 s/.test(r)));
  const bad=validationAnalysis({format:'srt',cueCount:3,
    structuralErrors:1,nonPositiveCues:1});
  assert.match(bad.verdict,/^Failed/);
  const none=validationAnalysis({format:'srt',cueCount:0});
  assert.match(none.verdict,/no readable cues/);
  const ex=validationExports({format:'vtt',cueCount:5,overlaps:1,
    issues:[{kind:'overlap',cue:'1 / 2',detail:'Cues overlap by 200 ms'}]},
    {fileName:'a|b.vtt'});
  assert.match(ex.csv,/kind,cue,detail/);
  assert.match(ex.csv,/overlap,1 \/ 2/);
  assert.match(ex.markdown,/a\\\|b\.vtt/);
  assert.match(ex.txt,/never cue text/);
  assert.equal(JSON.parse(ex.json).issueCount,1);
  // Clean file: CSV is header-only, still a real export.
  const cleanEx=validationExports({format:'srt',cueCount:2});
  assert.equal(cleanEx.csv.trim(),'kind,cue,detail,caller_mismatch,inconsistent_facts,verdict,cue_count,issue_count,issues_truncated,format,coverage_pct,span_sec,avg_cps'); // Round 73 pass 68: C01 CSV header widened further
  assert.throws(()=>validationAnalysis({format:'ass'}),/srt or vtt/);
  assert.throws(()=>validationAnalysis({format:'srt',issues:'x'}),
    /list/);
  const hostile=validationAnalysis({format:'srt',cueCount:'x',
    overlaps:-2,coveragePct:'x',issues:[null,{kind:'SECRET',cue:1}]});
  assert.equal(hostile.cueCount,0);
  assert.equal(hostile.overlaps,0);
  assert.equal(hostile.coveragePct,null);
  assert.equal(hostile.issues[0].kind,'structural');
});

test('C07 overlap verdict: reasons, clean CSV, no cue text',()=>{
  const cues=[{index:1,start:0,end:2000,text:'SECRET first line'},
    {index:2,start:1800,end:3000,text:'SECRET second line'},
    {index:3,start:4000,end:4000,text:'bad'}];
  const a=overlapAnalysis(overlapReport(cues));
  assert.match(a.verdict,/invalid cue ranges/);
  assert.equal(a.overlapPairs,1);
  assert.equal(a.totalOverlapMs,200);
  assert.ok(a.reasons.some(r=>/overlapping pair/.test(r)));
  const ok=overlapAnalysis(overlapReport(
    [{index:1,start:0,end:1000,text:'hi'}]));
  assert.match(ok.verdict,/^Passed/);
  const empty=overlapAnalysis(overlapReport([]));
  assert.match(empty.verdict,/^Failed/);
  const ex=overlapExports(overlapReport(cues),{fileName:'x.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/cue,next_cue,overlap_ms,cue_count,clean_cues,total_overlap_sec,inconsistent_rows,verdict,overlap_pairs,cues_involved,cues_involved_pct,mean_overlap_ms,max_overlap_ms,auto_trimmable,unresolved_count,invalid_ranges,coverage_pct,caller_mismatch,clean_pct,max_overlap_sec,mean_overlap_sec,auto_trimmable_pct,unresolved_pct,pairs_per_100_cues,rows_shown,rows_truncated\r?\n1,2,200,3,1,0\.2,0,Failed/); // Round 55 pass 54 fuller CSV
  assert.match(ex.txt,/never cue text/);
  const cleanEx=overlapExports(overlapReport(
    [{index:1,start:0,end:1000,text:'hi'}]));
  assert.equal(cleanEx.csv.trim(),'cue,next_cue,overlap_ms,cue_count,clean_cues,total_overlap_sec,inconsistent_rows,verdict,overlap_pairs,cues_involved,cues_involved_pct,mean_overlap_ms,max_overlap_ms,auto_trimmable,unresolved_count,invalid_ranges,coverage_pct,caller_mismatch,clean_pct,max_overlap_sec,mean_overlap_sec,auto_trimmable_pct,unresolved_pct,pairs_per_100_cues,rows_shown,rows_truncated'); // Round 70 pass 65 fuller CSV pass 54 fuller CSV
  assert.throws(()=>overlapAnalysis(null),/overlap report/);
  const hostile=overlapAnalysis({cueCount:'x',
    overlaps:[null,{a:'x',b:2,overlapMs:5},{a:1,b:2,overlapMs:-3}],
    unresolved:'x'});
  assert.equal(hostile.overlapPairs,1);
  assert.equal(hostile.totalOverlapMs,0);
  assert.deepEqual(hostile.unresolved,[]);
});

test('E05 verification record: reasons + CSV/Markdown',()=>{
  const h='a'.repeat(64);
  const ok=hashVerifyReport({fileName:'clip|1.mp4',size:123,actual:h,
    parsed:parseExpectedHash(h,'clip|1.mp4')});
  assert.equal(ok.verdict,'Match');
  assert.ok(ok.reasons.some(r=>/matches the expected hash/.test(r)));
  assert.match(ok.csv,/file,size_bytes,verdict,first_difference/);
  assert.match(ok.csv,/Match/);
  assert.match(ok.markdown,/clip\\\|1\.mp4/);
  assert.match(ok.text,/matches the expected hash/);
  assert.deepEqual(JSON.parse(ok.json).reasons,ok.reasons);
  const bad=hashVerifyReport({fileName:'clip.mp4',size:1,
    actual:'b'+'a'.repeat(63),
    parsed:parseExpectedHash(h,'clip.mp4')});
  assert.equal(bad.verdict,'Mismatch');
  assert.match(bad.text,/First difference: character 1 of 64/);
  assert.match(bad.markdown,/not the file the expected hash/);
});

test('E07 manifest verdict: clean, warnings, exports',()=>{
  const rows=[{name:'a.mp4',size:100,type:'video/mp4',sha256:'aaa'},
    {name:'b.srt',size:10,type:'text/plain',sha256:'bbb'}];
  const a=manifestAnalysis(rows,{project:'Film',version:'1.0'});
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.totalBytes,110);
  assert.equal(a.largest.name,'a.mp4');
  const dup=manifestAnalysis([...rows,
    {name:'a.mp4',size:0,type:'',sha256:'aaa'}],
    {project:'',version:''});
  assert.match(dup.verdict,/ambiguity/);
  assert.deepEqual(dup.duplicateNames,['a.mp4']);
  // Round 35: same hash at 100 B and 0 B is impossible for identical
  // bytes — contradictory, not an identical-content group.
  assert.equal(dup.identicalContentGroups,0);
  assert.equal(dup.contradictoryHashGroups,1);
  assert.deepEqual(dup.emptyFiles,['a.mp4']);
  assert.ok(dup.reasons.some(r=>/Project name is empty/.test(r)));
  const ex=manifestReportExports(
    [{name:'a|b.mp4',size:5,type:'',sha256:'ccc'}],
    {project:'P',version:'2'});
  assert.match(ex.csv,/name,size_bytes,type,sha256/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/Project: P · Version: 2/);
  assert.equal(JSON.parse(ex.json).fileCount,1);
  assert.throws(()=>manifestAnalysis([]),/non-empty/);
  assert.throws(()=>manifestAnalysis([{name:'x',size:-1}]),/size/);
  const hostile=manifestAnalysis(
    [{name:'x',size:1,sha256:''}],{project:5,version:null});
  assert.equal(hostile.unhashedFiles,1);
  // Round 35: a numeric project coerces to its single-line string.
  assert.equal(hostile.project,'5');
  assert.match(hostile.verdict,/ambiguity/);
});

test('A03/I02/V09 txt exports carry verdict, reasons, limits',()=>{
  const peak=peakExports([{peak:0.5,peakDb:-6.02,rmsDb:-20}],
    {fileName:'a.wav'});
  assert.match(peak.txt,/Finalora A03/);
  assert.match(peak.txt,/Verdict: Passed/);
  assert.match(peak.txt,/Channel 1: peak -6\.02 dBFS/);
  assert.match(peak.txt,/true.*peaks can be higher/);
  const silent=peakExports([{peak:0,peakDb:-Infinity,rmsDb:-Infinity}]);
  assert.match(silent.txt,/silent/);
  const conv=imageConversionExports({width:800,height:600,
    sizeBytes:1000,sourceType:'image/png',
    alpha:{hasAlpha:true,transparentPercent:10,translucentPercent:2}},
    {fileName:'a.png'});
  assert.match(conv.txt,/Finalora I02/);
  assert.match(conv.txt,/Verdict: Warning/);
  assert.match(conv.txt,/JPEG.*flatten|alpha channel is lost/);
  assert.match(conv.txt,/sampled pixels/);
  const br=bitrateExports({sizeBytes:8_000_000,durationSec:10,
    width:1920,height:1080,audioKbps:192,fps:30},
    {fileName:'a.mp4'});
  assert.match(br.txt,/Finalora V09/);
  assert.match(br.txt,/Average total bitrate: 6\.4 Mbps/);
  assert.match(br.txt,/assumed 192 kbps audio, 30 fps/);
  const unknown=bitrateExports({sizeBytes:100,durationSec:null});
  assert.match(unknown.txt,/unknown Mbps/);
  assert.match(unknown.txt,/Nothing was estimated/);
});

test('round23 wiring: builders and new labels reachable in handlers',()=>{
  const caption=read('js/tools/caption.js'),
    delivery=read('js/tools/delivery.js'),
    audio=read('js/tools/audio.js'),image=read('js/tools/image.js'),
    video=read('js/tools/video.js');
  assert.match(caption,/validationExports\(\{format,cueCount/);
  assert.match(caption,/overlapExports\(rep/);
  assert.match(caption,/overlapA\.reasons\.map/);
  assert.match(caption,/t\('caption\.validator\.downloadReportFormat'/);
  assert.match(caption,/t\('caption\.c07\.downloadReportFormat'/);
  assert.match(delivery,/manifestReportExports\(rows/);
  assert.match(delivery,/rep\.reasons\.map/);
  assert.match(delivery,/downloadText\(rep\.csv/);
  assert.match(delivery,/downloadText\(rep\.markdown/);
  assert.match(delivery,/t\('delivery\.e05\.downloadRecordCsv'\)/);
  assert.match(delivery,/t\('delivery\.e05\.downloadRecordMd'\)/);
  assert.match(delivery,/t\('delivery\.e07\.downloadReportFormat'/);
  assert.match(delivery,/t\('delivery\.e07\.reportDownloaded'/);
  assert.match(audio,/dl\(\(\)=>build\(\)\.txt,'txt'/);
  assert.match(image,/dl\(\(\)=>build\(\)\.txt,'txt'/);
  assert.match(video,/build\(\)\.txt,'txt'/);
  assert.match(video,/t\('video\.v09\.bitrateTxtLabel'\)/);
});
