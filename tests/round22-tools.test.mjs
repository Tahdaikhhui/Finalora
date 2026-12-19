// Round 22 pass 21 tool deepening: I05/I08/I15/A04/A11/C05/C08/E03 —
// measured thinnest remaining handlers (I05 no verdict/exports; I08
// JSON/txt only; I15 JSON only; A04 no reasons, JSON/CSV only; A11 no
// verdict, JSON only; C05 no verdict, JSON/CSV only; C08 no verdict,
// JSON/Markdown only; E03 no verdict/Markdown, no report when clean).
// Pure analysis + JSON/CSV/Markdown/txt exports from measured facts
// only; caption exports carry counts/cue numbers, never cue text or
// words; unknowns stay null/Warning, never guessed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {batchImagePlan,batchImageAnalysis,batchImageExports,
  metadataAnalysis,metadataExports,trialEncodeAnalysis,
  trialEncodeExports} from '../js/lib/analysis-image.js';
import {clippingAnalysis,clippingExports,loudnessAnalysis,
  loudnessExports} from '../js/lib/analysis-audio.js';
import {readingSpeedAnalysis,readingSpeedExports,transcriptAnalysis,
  transcriptExports} from '../js/lib/analysis-caption.js';
import {duplicateGroups,duplicateAnalysis,duplicateExports}
  from '../js/lib/analysis-delivery.js';
import {cpsReport,transcriptReport} from '../js/tools/caption.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('I05 batch verdict: ready, collisions, empty, exports',()=>{
  const plan=batchImagePlan([
    {name:'a.jpg',width:4000,height:3000,size:1000},
    {name:'b.jpg',width:800,height:600,size:500}],
    {ext:'webp',maxWidth:1920});
  const a=batchImageAnalysis(plan,{format:'image/webp',quality:85});
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.resized,1);
  assert.equal(a.unchanged,1);
  assert.equal(a.encodedBytes,null);
  assert.ok(a.reasons.some(r=>/unknown until processing/.test(r)));
  const collide=batchImageAnalysis(batchImagePlan([
    {name:'x.png',width:10,height:10,size:1},
    {name:'x.jpg',width:10,height:10,size:1}],{ext:'jpg'}));
  assert.match(collide.verdict,/^Warning/);
  assert.equal(collide.collisions,1);
  const empty=batchImageAnalysis(batchImagePlan([]));
  assert.match(empty.verdict,/^Failed/);
  const ex=batchImageExports([{name:'a|b.jpg',width:4000,height:10,size:7}],
    {ext:'jpg',maxWidth:100});
  assert.match(ex.csv,/output_name/);
  assert.match(ex.markdown,/a\\\|b\.jpg/);
  assert.match(ex.txt,/nothing was processed/);
  assert.equal(JSON.parse(ex.json).rows.length,1);
  assert.throws(()=>batchImageAnalysis(null),/plan/);
  assert.throws(()=>batchImageAnalysis({rows:'x'}),/plan/);
});

test('I08 metadata verdict: GPS, EXIF, structure, unparsed, exports',()=>{
  const gps=metadataAnalysis({findingCount:3,hasExif:true,
    gpsPresent:true,structureWarnings:[],privacyWarnings:['x']});
  assert.match(gps.verdict,/GPS/);
  assert.ok(gps.reasons.some(r=>/never decoded/.test(r)));
  const exif=metadataAnalysis({findingCount:2,hasExif:true,
    gpsPresent:false,structureWarnings:[],privacyWarnings:[]});
  assert.match(exif.verdict,/EXIF/);
  const broken=metadataAnalysis({findingCount:1,hasExif:false,
    gpsPresent:false,structureWarnings:['truncated'],
    privacyWarnings:[]});
  assert.match(broken.verdict,/structure/);
  const unparsed=metadataAnalysis({findingCount:1,hasExif:false,
    gpsPresent:false,structureWarnings:[],privacyWarnings:[]},
    {containerParsed:false});
  assert.match(unparsed.verdict,/not parsed/);
  assert.ok(unparsed.reasons.some(r=>/not proof of absence/.test(r)));
  const clean=metadataAnalysis({findingCount:2,hasExif:false,
    gpsPresent:false,structureWarnings:[],privacyWarnings:[]});
  assert.match(clean.verdict,/^Ready/);
  const ex=metadataExports({summary:{findingCount:1,hasExif:true,
      gpsPresent:true,structureWarnings:[],privacyWarnings:[]},
    findings:['EXIF GPS block: PRESENT (location data embedded)'],
    fileName:'a|b.jpg',sizeBytes:10,width:4,height:3});
  assert.match(ex.csv,/index,finding/);
  assert.match(ex.markdown,/a\\\|b\.jpg/);
  assert.match(ex.txt,/presence-only/);
  assert.equal(JSON.parse(ex.json).gpsPresent,true);
  assert.throws(()=>metadataAnalysis(null),/summary/);
  const hostile=metadataAnalysis({findingCount:'x',hasExif:'yes',
    structureWarnings:'x'});
  assert.equal(hostile.findingCount,null);
  assert.equal(hostile.hasExif,false);
  assert.equal(hostile.structureWarningCount,0);
});

test('I15 trial verdict: ready, all-larger, target miss, failures',()=>{
  const trials=[{label:'JPEG 85%',format:'image/jpeg',quality:85,bytes:400},
    {label:'PNG lossless',format:'image/png',quality:null,bytes:900},
    {label:'WebP 90%',format:'image/webp',quality:90,bytes:null}];
  const a=trialEncodeAnalysis(trials,1000,{targetBytes:500});
  assert.match(a.verdict,/^Warning/); // one encoder failed
  assert.equal(a.pick.bytes,400);
  assert.equal(a.smallest.savingsPct,60);
  const clean=trialEncodeAnalysis(trials.slice(0,2),1000);
  assert.match(clean.verdict,/^Ready/);
  const larger=trialEncodeAnalysis(
    [{label:'PNG',format:'image/png',quality:null,bytes:1200}],1000);
  assert.match(larger.verdict,/original is already smallest/);
  const miss=trialEncodeAnalysis(trials.slice(0,2),1000,{targetBytes:10});
  assert.match(miss.verdict,/no measured trial fits/);
  assert.equal(miss.pick,null);
  const none=trialEncodeAnalysis(
    [{label:'WebP',format:'image/webp',quality:90,bytes:null}],1000);
  assert.match(none.verdict,/^Failed/);
  const ex=trialEncodeExports(trials,1000,{fileName:'a|b.png'});
  assert.match(ex.csv,/label,format,quality,bytes,savings_pct,failed/);
  assert.match(ex.csv,/WebP 90%,image\/webp,90,,,true/);
  assert.match(ex.markdown,/a\\\|b\.png/);
  assert.match(ex.txt,/not an estimate/);
  assert.ok(!ex.json.includes('blob'));
  assert.throws(()=>trialEncodeAnalysis('x',100),/list/);
});

test('A04 clipping verdict: passed, warning, failed, exports',()=>{
  const rows=[{threshold:0.999,thresholdDb:-0.01,count:0,percent:0,longestRun:0},
    {threshold:0.7079,thresholdDb:-3,count:50,percent:0.5,longestRun:3}];
  const a=clippingAnalysis(rows,{channels:2,sampleRate:48000,durationSec:10});
  assert.match(a.verdict,/^Passed/);
  assert.ok(a.reasons.some(r=>/loosest threshold/.test(r)));
  const warn=clippingAnalysis([{threshold:0.999,thresholdDb:-0.01,
    count:3,percent:0.001,longestRun:1}]);
  assert.match(warn.verdict,/^Warning/);
  const fail=clippingAnalysis([{threshold:0.999,thresholdDb:-0.01,
    count:99,percent:1,longestRun:25}]);
  assert.match(fail.verdict,/^Failed/);
  assert.ok(fail.reasons.some(r=>/flattened peak/.test(r)));
  const ex=clippingExports(rows,{fileName:'a|b.wav',method:'decoded samples'});
  assert.match(ex.csv,/threshold,threshold_dbfs,count,percent,longest_run/);
  assert.match(ex.markdown,/a\\\|b\.wav/);
  assert.match(ex.txt,/true-peak/);
  assert.equal(JSON.parse(ex.json).thresholds.length,2);
  assert.throws(()=>clippingAnalysis([]),/rows/);
  assert.throws(()=>clippingAnalysis([{threshold:2,count:1}]),/rows/);
  const hostile=clippingAnalysis([{threshold:0.999,thresholdDb:'x',
    count:-5,percent:NaN,longestRun:'x'}]);
  assert.equal(hostile.strictestCount,0);
  assert.equal(hostile.strictestPercent,null);
});

test('A11 loudness verdict: passed, full-scale, below gate, exports',()=>{
  const a=loudnessAnalysis({integratedLufs:-16,momentaryMaxLufs:-9,
    shortTermMaxLufs:-11,peakDb:-3,rmsDbPerChannel:[-20,-21],
    gatedBlockCount:90,blockCount:100,relativeGateLufs:-26,
    sampleRate:48000});
  assert.match(a.verdict,/^Passed/);
  assert.equal(a.headroomDb,3);
  assert.ok(a.plainGainTargets>=1);
  const hot=loudnessAnalysis({integratedLufs:-8,peakDb:0});
  assert.match(hot.verdict,/^Failed/);
  const silent=loudnessAnalysis({integratedLufs:null,peakDb:null});
  assert.match(silent.verdict,/below the gate/);
  assert.equal(silent.plainGainTargets,null);
  assert.equal(silent.headroomDb,null);
  assert.ok(silent.targets.every(x=>x.gainDb===null));
  const ex=loudnessExports({integratedLufs:-16,peakDb:-3},
    {fileName:'a|b.wav'});
  assert.match(ex.csv,/integrated_lufs,-16/);
  assert.match(ex.markdown,/a\\\|b\.wav/);
  assert.match(ex.markdown,/Gain needed/);
  assert.match(ex.txt,/not a certified broadcast meter/);
  assert.equal(JSON.parse(ex.json).targets.length,3);
  const hostile=loudnessAnalysis({integratedLufs:'x',peakDb:'',
    rmsDbPerChannel:'x'});
  assert.equal(hostile.integratedLufs,null);
  assert.deepEqual(hostile.rmsDbPerChannel,[]);
});

test('C05 reading-speed verdict: counts only, no cue text in exports',()=>{
  const cues=[{index:1,start:0,end:2000,text:'SECRET opening line here'},
    {index:2,start:2000,end:2500,
     text:'a very long SECRET line nobody reads in half a second flat'},
    {index:3,start:3000,end:3000,text:'bad'}];
  const rep=cpsReport(cues,{maxCps:20,minDurationSec:1});
  const a=readingSpeedAnalysis(rep);
  assert.match(a.verdict,/cannot be measured/);
  assert.equal(a.buckets.invalid,1);
  assert.ok(a.tooFast>=1);
  const ok=readingSpeedAnalysis(cpsReport(
    [{index:1,start:0,end:3000,text:'short line'}],{maxCps:20}));
  assert.match(ok.verdict,/^Ready/);
  const empty=readingSpeedAnalysis(cpsReport([],{maxCps:20}));
  assert.match(empty.verdict,/^Failed/);
  const ex=readingSpeedExports(rep,{fileName:'x.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/cue,start_ms,end_ms,duration_s,chars,cps,too_fast/);
  assert.match(ex.txt,/not cue text/);
  assert.throws(()=>readingSpeedAnalysis(null),/report/);
  const hostile=readingSpeedAnalysis({rows:[],cueCount:'x',
    buckets:'x',shortCues:[null,'x'],worst:[null,{index:'x'}]});
  assert.equal(hostile.cueCount,0);
  assert.deepEqual(hostile.shortCues,[]);
  assert.deepEqual(hostile.worst,[]);
});

test('C08 transcript verdict: counts only, no words in exports',()=>{
  const cues=[{index:1,start:0,end:4000,text:'SECRET alpha beta gamma'},
    {index:2,start:4000,end:8000,text:'delta epsilon zeta eta theta'}];
  const rep=transcriptReport(cues);
  const a=transcriptAnalysis(rep);
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.words,rep.words);
  assert.ok(!('topWords' in a));
  const gappy=transcriptAnalysis(transcriptReport([
    {index:1,start:0,end:1000,text:'hi there'},
    {index:2,start:60000,end:61000,text:'  '}]));
  assert.match(gappy.verdict,/^Warning/);
  assert.equal(gappy.emptyCues,1);
  const empty=transcriptAnalysis(transcriptReport([]));
  assert.match(empty.verdict,/^Failed/);
  const ex=transcriptExports(rep,{fileName:'x.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
    assert.ok(!body.includes('alpha'),'cue words must not leak');
  }
  assert.match(ex.csv,/measured_words_per_minute/);
  assert.match(ex.txt,/no transcript or cue text/);
  assert.throws(()=>transcriptAnalysis(null),/report/);
  const hostile=transcriptAnalysis({cueCount:'x',words:-1,
    readability:'x',longestCue:{index:'x'}});
  assert.equal(hostile.cueCount,0);
  assert.equal(hostile.readability,null);
  assert.equal(hostile.longestCue,null);
});

test('E03 duplicate verdict: found, clean, unhashed honesty, exports',()=>{
  const result=duplicateGroups([
    {name:'a.mp4',size:100,sha256:'aaa'},
    {name:'b.mp4',size:100,sha256:'aaa'},
    {name:'c.mp4',size:100,sha256:'bbb'}]);
  const a=duplicateAnalysis(result,{filesChecked:5,candidatesHashed:3});
  assert.match(a.verdict,/^Warning/);
  assert.equal(a.wastedBytes,100);
  assert.ok(a.reasons.some(r=>/unique size and were not hashed/.test(r)));
  const clean=duplicateAnalysis(duplicateGroups(
    [{name:'a.mp4',size:1,sha256:'aaa'}]),
    {filesChecked:1,candidatesHashed:1});
  assert.match(clean.verdict,/^Ready/);
  const none=duplicateAnalysis(duplicateGroups([]),{filesChecked:0});
  assert.match(none.verdict,/^Failed/);
  const ex=duplicateExports(result,{filesChecked:5,candidatesHashed:3});
  assert.match(ex.csv,/redundantCopy,keep,sizeBytes,sha256/);
  assert.equal(ex.txt,'b.mp4\n');
  assert.match(ex.markdown,/\| b\.mp4 \| a\.mp4 \| 100 \|/);
  assert.match(ex.markdown,/Verdict: Warning/);
  assert.equal(JSON.parse(ex.json).verdict,a.verdict);
  const cleanEx=duplicateExports(duplicateGroups([]),{filesChecked:2});
  assert.match(cleanEx.markdown,/no exact duplicates/);
  assert.throws(()=>duplicateAnalysis(null),/result/);
  const hostile=duplicateAnalysis({groups:[],redundantCount:'x',
    wastedBytes:-5},{filesChecked:'x'});
  assert.equal(hostile.redundantCount,0);
  assert.equal(hostile.wastedBytes,0);
  assert.equal(hostile.filesChecked,null);
});

test('round22 wiring: verdicts and downloads reachable in handlers',()=>{
  const image=read('js/tools/image.js')+['encode','geometry','inspect','compose'].map(g=>read(`js/tools/image-${g}.js`)).join('') /* Round 49 group modules */,audio=read('js/tools/audio.js'),
    caption=read('js/tools/caption.js'),
    delivery=read('js/tools/delivery.js');
  assert.match(image,/batchImageExports\(/);
  assert.match(image,/t\('image\.i05\.batchPlanLabel'\)/);
  assert.match(image,/metadataExports\(\{summary:sum/);
  assert.match(image,/trialEncodeExports\(trials/);
  assert.match(audio,/clippingExports\(rep\.rows/);
  assert.match(audio,/loudnessExports\(loudInput/);
  assert.match(caption,/readingSpeedExports\(rep/);
  assert.match(caption,/transcriptExports\(rep/);
  assert.match(delivery,/duplicateExports\(result,\{filesChecked/);
  assert.match(delivery,/exports_\.markdown/);
  // New catalogue keys are referenced (referenced==catalogue guard).
  assert.match(image,/t\('image\.i08\.downloadReportCsv'\)/);
  assert.match(image,/t\('image\.i08\.downloadReportMd'\)/);
  assert.match(image,/t\('image\.i15\.downloadReportFormat'/);
  assert.match(caption,/t\('caption\.c05\.downloadReportFormat'/);
  assert.match(caption,/t\('caption\.c08\.downloadReportFormat'/);
});
