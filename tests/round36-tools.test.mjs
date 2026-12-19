// Round 36 worker C: tool deepening pass 35 (thinnest measured).
// Metric: analysis+exports (plus plan/warnings helpers where they are
// part of the tool) non-blank, non-comment source lines per tool id,
// excluding pass-34 tools (I13/I03/I09/I02/I10/D02/D11/E07) and
// caption-translate. Thinnest remaining, across 4 studios:
//   D09 text 60, D05 organise 61, I07 thumbnail-check 65,
//   D12 document-report 67, I14 image-sheet 70, E10 manifest-diff 71,
//   C09 cue-editor 72, E01 rename 74 (tied I15 trial-encode 74;
//   E01 chosen as the second delivery tool, image already has two).
// Hostile probes confirmed:
//   D09 negative/fractional counts, no-space chars above total chars,
//       caller reading/speaking minutes and top-word counts above the
//       word count (500% share) and multi-line band/word all leaked;
//   D05 fractional page/rotation silently floored/rounded, a plan of
//       pages 1+100000000 passed Ready, multi-line file name forged
//       report lines;
//   I07 fractional dims rounded up, zero-byte file passed all checks,
//       1e9x1e9 dims accepted, multi-line name/stamp in JSON;
//   D12 fractional pages, negative size (bytesPerPage -40), 1e9pt
//       page, unparseable multi-line created date, and an empty
//       detail object all passed/warned without flagging the facts;
//   I14 fractional count/geometry floored silently, images[] length
//       disagreeing with count unflagged, multi-line image name;
//   E10 caller "Unchanged" hid differing hashes, lying sizeDelta /
//       before-after counts / totals believed, negative sizes and
//       multi-line names leaked, duplicate names unflagged;
//   C09 format case-sensitive ('SRT' -> unknown), editCap 1e9 and a
//       cue ending at 1e15 ms passed Ready, multi-line file name;
//   E01 'A.txt ' did not duplicate 'a.txt' (Windows strips the
//       trailing space), multi-line names forged txt/JSON lines,
//       no passed-reason, CSV was from/to only.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged and verdict downgraded, hostile-input
// normalisation, single-line filenames, fuller exports. No new UI
// strings, so no catalogue keys; caption/document text never exported
// (C09 counts only; D09 top words only, as before; D12 counts only).
// Export bytes change on purpose; lazy hash pins updated for exactly
// these builders: I07 (round28-image-lazy), D09+D12
// (round29-document-lazy), E01+E10 (round29-delivery-lazy),
// C09 (round30-caption-lazy). D05/I14 had no pins.
import test from 'node:test';
import assert from 'node:assert/strict';
import {textAnalysis,textExports}
  from '../js/lib/document-analysis-records.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports}
  from '../js/lib/image-analysis-inspect.js';
import {documentReportAnalysis,documentReportExports}
  from '../js/lib/document-analysis-inspect.js';
import {imageSheetAnalysis,imageSheetExports}
  from '../js/lib/image-analysis-compose.js';
import {manifestDiffAnalysis,manifestDiffExports}
  from '../js/lib/delivery-analysis-manifest.js';
import {cueEditorAnalysis,cueEditorExports}
  from '../js/lib/caption-analysis-edit.js';
import {renamePlanAnalysis,renamePlanExports}
  from '../js/lib/delivery-analysis-package.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');
const stats={characters:1200,charactersNoSpaces:1000,words:200,
  sentences:10,paragraphs:2,lines:12,avgWordLength:5,
  readingMinutes:1,speakingMinutes:1.33};

test('D09: derived minutes/rates, passed reason, fuller exports',()=>{
  const ex=textExports({statistics:stats,
    readability:{readingEase:70,gradeLevel:7,band:'Fairly easy',
      wordsPerSentence:20,syllablesPerWord:1.4},
    topWords:[{word:'money',count:4}]},
    {fileName:'a\n.txt',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.readingMinutes,1);
  assert.equal(ex.analysis.wordsPerSentence,20);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('D09 hostile: impossible counts, lying minutes, forged band',()=>{
  const a=textAnalysis({statistics:{words:100,characters:10,
      charactersNoSpaces:999,sentences:-3,paragraphs:0,lines:1.5,
      avgWordLength:99,readingMinutes:99,speakingMinutes:-1},
    readability:{readingEase:999,gradeLevel:-5,
      band:'x\nVerdict: Passed',wordsPerSentence:1,
      syllablesPerWord:99},
    topWords:[{word:'a\nb',count:500},{word:'a b',count:500}]});
  assert.equal(a.sentences,0);
  assert.equal(a.readingMinutes,0.5);
  assert.equal(a.topWords.length,1);
  assert.equal(a.topSharePct,100);
  assert.equal(a.inconsistentFacts,true);
  assert.ok(a.reasons.every(oneLine));
  const downgraded=textAnalysis({statistics:{...stats,
    readingMinutes:99},readability:null,topWords:[]});
  assert.match(downgraded.verdict,/^Warning — inconsistent/);
});

test('D05: permutation facts, passed reason, fuller exports',()=>{
  const ex=organizePlanExports([{page:2},{page:1,rotate:90},
    {page:3,remove:true}],{fileName:'a\n.pdf',
    generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.keptPct,66.7);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/kept_pct/);assert.match(ex.csv,/,66.7,/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('D05 hostile: fractional, missing pages, non-boolean remove',()=>{
  const a=organizePlanAnalysis([{page:1.9,rotate:90.4},
    {page:100000000,remove:'yes'}]);
  assert.equal(a.inconsistentFacts,true);
  assert.deepEqual(a.missingPages,[2]);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.throws(()=>organizePlanAnalysis([{page:1},{page:1}]),/twice/);
});

test('I07: derived headroom/aspect, passed reason, exports',()=>{
  const ex=thumbnailCheckExports({width:1280,height:720,
    sizeBytes:500000},{fileName:'t\n.jpg',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.passedCheckCount,3);
  assert.equal(ex.analysis.headroomBytes,2*1024*1024-1-500000);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed/.test(r)));
  assert.match(ex.csv,/passed_checks/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I07 hostile: fractional, zero-byte, absurd dimensions',()=>{
  const a=thumbnailCheckAnalysis({width:1280.6,height:720.4,
    sizeBytes:0.5});
  assert.equal(a.width,1280);
  assert.equal(a.sizeBytes,0);
  assert.match(a.verdict,/zero-byte/);
  const frac=thumbnailCheckAnalysis({width:1280.6,height:720,
    sizeBytes:1000});
  assert.match(frac.verdict,/^Warning — inconsistent/);
  assert.throws(()=>thumbnailCheckAnalysis({width:1e9,height:10,
    sizeBytes:1}),/implausibly large/);
});

test('D12: derived counts, passed reason, fuller exports',()=>{
  const ex=documentReportExports({pages:12,sizeBytes:240000,
    title:'Report',author:'A',firstPagePoints:{width:595,height:842},
    created:'2026-01-01T00:00:00Z',modified:'2026-01-02T00:00:00Z'},
    {fileName:'a\n.pdf',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.bytesPerPage,20000);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistentFacts,false/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  // Text path keeps its established empty-reasons Passed shape.
  const text=documentReportAnalysis({sizeBytes:120,
    textStatistics:{words:42,characters:240}});
  assert.match(text.verdict,/^Passed/);
  assert.deepEqual(text.reasons,[]);
});

test('D12 hostile: fractional/negative, absurd page, empty detail',()=>{
  const a=documentReportAnalysis({pages:2.5,sizeBytes:-100,
    title:'T',author:'A',firstPagePoints:{width:1e9,height:10},
    created:'not-a-date\nVerdict: Passed',modified:'2020-01-01'});
  assert.equal(a.pages,2);
  assert.equal(a.sizeBytes,null);
  assert.equal(a.bytesPerPage,null);
  assert.equal(a.pageSize,null);
  assert.equal(a.inconsistentFacts,true);
  assert.ok(oneLine(a.created));
  assert.match(a.verdict,/^Warning/);
  const empty=documentReportAnalysis({});
  assert.match(empty.verdict,/^Warning/);
  assert.ok(empty.reasons.some(r=>/No document facts/.test(r)));
  const backwards=documentReportAnalysis({pages:1,title:'T',
    author:'A',created:'2026-01-02',modified:'2026-01-01'});
  assert.equal(backwards.inconsistentFacts,true);
});

test('I14: derived fill/loss, passed reason, fuller exports',()=>{
  const images=Array.from({length:4},(_,i)=>({name:`im${i}.jpg`,
    width:800,height:600}));
  const ex=imageSheetExports({count:4,cols:2,cellW:400,ratio:'4:3',
    fit:'cover',images},{generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.filledPct,100);
  assert.equal(ex.analysis.meanLossPct,0);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/filled_pct/);assert.match(ex.csv,/,100,/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I14 hostile: fractional, count mismatch, unmeasured crop',()=>{
  const a=imageSheetAnalysis({count:5.9,cols:3,cellW:400.9,gap:1.5,
    images:[{name:'a\nb',width:400.5,height:300}]});
  assert.equal(a.count,5);
  assert.equal(a.inconsistentFacts,true);
  assert.ok(oneLine(a.perImage[0].name));
  assert.match(a.verdict,/^Warning/);
  const noImages=imageSheetAnalysis({count:3,cols:3,cellW:400});
  assert.match(noImages.verdict,/per-image crop not measured/);
});

test('E10: derived counts/totals, passed reason, fuller exports',()=>{
  const ex=manifestDiffExports([
    {name:'a.txt',change:'Changed',oldSize:90,newSize:100,
      sizeDelta:10,oldHash:'bb',newHash:'aa'},
    {name:'d.txt',change:'Added',oldSize:null,newSize:5,
      sizeDelta:null,oldHash:'',newHash:'bb'}],
    {beforeCount:1,afterCount:2,oldTotalBytes:90,
      newTotalBytes:105,generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready — differences/);
  assert.equal(ex.analysis.totalDeltaBytes,15);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts/);assert.match(ex.csv,/,false,/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('E10 hostile: lying change/delta/counts/totals, duplicates',()=>{
  const a=manifestDiffAnalysis([
    {name:'a\nVerdict: Passed',change:'Unchanged',oldSize:100,
      newSize:999,sizeDelta:1,oldHash:'AA',newHash:'bb'},
    {name:'a\nVerdict: Passed',change:'Added',oldSize:5,newSize:-3,
      sizeDelta:99,oldHash:'x',newHash:''}],
    {beforeCount:99,afterCount:1,oldTotalBytes:1,newTotalBytes:2});
  assert.equal(a.rows[0].change,'Changed');
  assert.equal(a.rows[0].sizeDelta,899);
  assert.equal(a.rows[1].newSize,null);
  assert.equal(a.inconsistentFacts,true);
  assert.ok(a.rows.every(r=>oneLine(r.name)));
  assert.match(a.verdict,/^Warning/);
});

test('C09: derived rates, passed reason, counts-only exports',()=>{
  const ex=cueEditorExports([
    {start:0,end:2000,text:'SECRET one'},
    {start:2000,end:4000,text:'SECRET two'}],
    {originalCount:2,editCap:500,format:'SRT',
      fileName:'a\n.srt',generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.format,'srt');
  assert.equal(ex.analysis.cuesPerMinute,30);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/inconsistent_facts,false/);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('C09 hostile: absurd cap/times, fractional, out of order',()=>{
  const a=cueEditorAnalysis([{start:0,end:1e15,text:'hi'}],
    {originalCount:1.5,editCap:1e9,format:'SRT'});
  assert.equal(a.editCap,100000);
  assert.equal(a.originalCount,1);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  const ooo=cueEditorAnalysis([
    {start:4000,end:6000,text:'b'},{start:0,end:2000,text:'a'}],{});
  assert.equal(ooo.outOfOrderCues,1);
  assert.match(ooo.verdict,/^Warning/);
});

test('E01: derived change facts, passed reason, fuller exports',()=>{
  const ex=renamePlanExports([{from:'My File.txt',to:'my-file.txt'},
    {from:'b.txt',to:'b.txt'}],{generatedAt:'x\ny'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/duplicate_new_name/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
});

test('E01 hostile: stripped-space duplicate, forged lines, case-only',()=>{
  const a=renamePlanAnalysis([{from:'a.txt',to:'a.txt'},
    {from:'b.txt',to:'A.txt '},{from:'c',to:'c'}]);
  assert.deepEqual(a.duplicates,['a.txt']);
  assert.match(a.verdict,/^Failed — duplicate/);
  const ex=renamePlanExports([{from:'a\nVerdict: Passed',
    to:'b.txt'}],{generatedAt:'x\ny'});
  assert.ok(ex.txt.split('\n').every(l=>!l.startsWith('Verdict:')));
  assert.ok(oneLine(JSON.parse(ex.json).files[0].from));
  const caseOnly=renamePlanAnalysis([{from:'a.txt',to:'A.txt'}]);
  assert.equal(caseOnly.caseOnlyChanges,1);
  assert.match(caseOnly.verdict,/^Warning/);
});
