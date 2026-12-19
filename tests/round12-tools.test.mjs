// Round 12 tool deepening pass 11 (I05/I15/A05/A11/C01/C02/C12/E01/E03)
// pure logic in js/lib/tool-analysis.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {batchImagePlan,trialEncodeSummary,pickTrialUnder,silenceSummary,
  silenceExports,loudnessTargetPlan,captionStats,captionVerdict,
  renamePlanWarnings,renamePlanExports,duplicateGroups,duplicateExports}
  from '../js/lib/tool-analysis.js';

test('I05 batchImagePlan: geometry mirrors engine, names de-duplicated',()=>{
  const plan=batchImagePlan([
    {name:'Photo.PNG',width:4000,height:3000,size:1000},
    {name:'photo.jpg',width:800,height:600,size:500},
    {name:'small.png',width:100,height:50,size:10},
  ],{ext:'jpg',maxWidth:1920});
  assert.deepEqual(plan.rows.map(r=>[r.outputName,r.outWidth,r.outHeight]),[
    ['Photo.jpg',1920,1440],['photo-2.jpg',800,600],['small.jpg',100,50]]);
  assert.equal(plan.resized,1);assert.equal(plan.unchanged,2);
  assert.equal(plan.collisions,1);assert.equal(plan.totalBytes,1510);
  assert.match(plan.warnings[0],/numbered/);
  assert.throws(()=>batchImagePlan([{name:'x',width:0,height:5}]));
  assert.throws(()=>batchImagePlan([],{maxWidth:4}));
});

test('I15 trial summary + target pick use measured sizes only',()=>{
  const trials=[
    {label:'JPEG quality 95',format:'image/jpeg',quality:95,bytes:900},
    {label:'JPEG quality 60',format:'image/jpeg',quality:60,bytes:300},
    {label:'WebP quality 75',format:'image/webp',quality:75,bytes:250},
    {label:'PNG (lossless)',format:'image/png',quality:null,bytes:null,error:'x'},
  ];
  const s=trialEncodeSummary(trials,1000);
  assert.equal(s.smallest.label,'WebP quality 75');
  assert.equal(s.smallest.savingsPct,75);
  assert.equal(s.failed,1);assert.equal(s.allLargerThanOriginal,false);
  assert.equal(pickTrialUnder(trials,400).label,'JPEG quality 60');
  assert.equal(pickTrialUnder(trials,200),null);
  assert.equal(trialEncodeSummary(trials,100).allLargerThanOriginal,true);
});

test('A05 silenceSummary merges overlaps, edges and segments',()=>{
  const s=silenceSummary([
    {start:0,end:1},{start:0.5,end:2},{start:5,end:6},{start:9,end:10},
  ],10);
  assert.equal(s.count,3);assert.equal(s.totalSilenceSec,4);
  assert.equal(s.silencePct,40);assert.equal(s.speechSec,6);
  assert.equal(s.leadingSec,2);assert.equal(s.trailingSec,1);
  assert.equal(s.longest.length,2);assert.equal(s.speechSegments,2);
  assert.equal(silenceSummary([],10).speechSegments,1);
  const ex=silenceExports(s,{thresholdDb:-45,minSeconds:0.3});
  assert.match(ex.csv,/index,startSec,endSec,lengthSec/);
  assert.equal(JSON.parse(ex.json).count,3);
  assert.throws(()=>silenceSummary([{start:3,end:2}],10));
});

test('A11 loudnessTargetPlan: gain, peak risk, unmeasurable',()=>{
  const rows=loudnessTargetPlan({integratedLufs:-20,peakDb:-3});
  const streaming=rows.find(r=>r.id==='streaming');
  assert.equal(streaming.gainDb,6);assert.equal(streaming.resultingPeakDb,3);
  assert.match(streaming.verdict,/limiter/);
  const broadcast=rows.find(r=>r.id==='broadcast');
  assert.equal(broadcast.gainDb,-3);assert.match(broadcast.verdict,/Turning down/);
  const quiet=loudnessTargetPlan({integratedLufs:-Infinity,peakDb:-Infinity});
  assert.equal(quiet[0].gainDb,null);assert.match(quiet[0].verdict,/Not measurable/);
  const near=loudnessTargetPlan({integratedLufs:-14.2,peakDb:-2})[0];
  assert.match(near.verdict,/within 0.5 LU/);
});

test('C01/C02/C12 captionStats union coverage, gaps, empty cues',()=>{
  const cues=[
    {index:1,start:0,end:2000,text:'hello'},
    {index:2,start:1000,end:3000,text:'overlap'},
    {index:3,start:6000,end:7000,text:'  '},
    {index:4,start:7000,end:6500,text:'backwards'},
  ];
  const s=captionStats(cues);
  assert.equal(s.cueCount,4);assert.equal(s.coveredSec,4); // 0-3 + 6-7
  assert.equal(s.spanSec,7);assert.equal(s.coveragePct,57.1);
  assert.equal(s.emptyCues,1);assert.equal(s.nonPositiveCues,1);
  assert.equal(s.gapsOver2s,1);assert.equal(s.longestGapSec,3);
  assert.equal(captionStats([]).coveragePct,0);
});

test('captionVerdict reasons match verdict severity',()=>{
  assert.equal(captionVerdict({}).verdict,'Passed (structural + timing checks)');
  const warn=captionVerdict({overlaps:2,longLineCues:1});
  assert.equal(warn.verdict,'Warning');assert.equal(warn.reasons.length,2);
  const fail=captionVerdict({structuralErrors:1,tooFast:3});
  assert.match(fail.verdict,/Failed/);assert.equal(fail.reasons.length,2);
});

test('E01 rename warnings: Windows rules, reserved, unchanged',()=>{
  const {warnings,unchanged,changed}=renamePlanWarnings([
    {from:'a.txt',to:'a.txt'},
    {from:'b.txt',to:'CON.txt'},
    {from:'c.txt',to:'bad:name?.txt'},
    {from:'d.txt',to:'trailing. '},
    {from:'e.txt',to:'fine-name.txt'},
  ]);
  assert.equal(unchanged,1);assert.equal(changed,4);
  assert.equal(warnings.length,3);
  assert.ok(warnings.some(w=>/reserved Windows/.test(w)));
  assert.ok(warnings.some(w=>/forbids/.test(w)));
  const ex=renamePlanExports([{from:'=cmd',to:'safe.txt'}]);
  assert.match(ex.csv,/'=cmd/); // formula-injection guard via toCsv
  assert.equal(JSON.parse(ex.json).count,1);
});

test('E03 duplicateGroups keep-first, wasted bytes, exports',()=>{
  const rows=[
    {name:'a.bin',size:100,sha256:'aa'},
    {name:'b.bin',size:100,sha256:'aa'},
    {name:'c.bin',size:100,sha256:'aa'},
    {name:'d.bin',size:50,sha256:'bb'},
    {name:'e.bin',size:50,sha256:'cc'},
  ];
  const r=duplicateGroups(rows);
  assert.equal(r.groupCount,1);assert.equal(r.redundantCount,2);
  assert.equal(r.wastedBytes,200);assert.equal(r.uniqueCount,3);
  assert.equal(r.groups[0].keep,'a.bin');
  assert.deepEqual(r.groups[0].redundant,['b.bin','c.bin']);
  const ex=duplicateExports(r);
  assert.match(ex.txt,/b\.bin\nc\.bin/);
  assert.match(ex.csv,/redundantCopy,keep,sizeBytes,sha256/);
  assert.equal(duplicateGroups([]).groupCount,0);
});
