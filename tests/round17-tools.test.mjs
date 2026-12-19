// Round 17 pass 16 tool deepening: V03/V11/I01/I03/A07/A08/D04/E12 —
// measured thinnest remaining handlers (no verdict and/or a single
// export format after passes 5-15, caption excluded). Pure analysis +
// JSON/CSV/Markdown/txt exports from measured facts only; estimates and
// plans are labelled as such and unknowns stay null.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {aspectRatioAnalysis,aspectRatioExports,sizeEstimateAnalysis,
  sizeEstimateExports,compressTargetAnalysis,compressTargetExports,
  resizeAnalysis,resizeExports,normalizeAnalysis,normalizeExports,
  trimAnalysis,trimExports,extractAnalysis,extractExports,
  deliveryReportAnalysis,deliveryReportExports}
  from '../js/lib/tool-analysis.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('V03 aspect ratio: exact, close, non-standard, crop loss',()=>{
  const crops=[{name:'16:9',width:1920,height:1080,retainedPercent:100},
    {name:'9:16',width:608,height:1080,retainedPercent:31.6}];
  const exact=aspectRatioAnalysis({width:1920,height:1080,crops});
  assert.match(exact.verdict,/^Passed — exact 16:9/);
  assert.equal(exact.bestCrop,'16:9');
  assert.equal(exact.orientation,'Landscape');
  const odd=aspectRatioAnalysis({width:1000,height:1000,crops:[
    {name:'16:9',width:1000,height:563,retainedPercent:56.3},
    {name:'9:16',width:563,height:1000,retainedPercent:56.3}]});
  assert.match(odd.verdict,/^Passed — exact 1:1/);
  assert.ok(odd.reasons.some(r=>/discards over 30%/.test(r)));
  const nonStd=aspectRatioAnalysis({width:1500,height:1000,crops:[
    {name:'16:9',width:1500,height:844,retainedPercent:84.4}]});
  assert.match(nonStd.verdict,/^Warning — non-standard/);
  assert.equal(nonStd.closestRatio,'4:3');
  const ex=aspectRatioExports({width:1920,height:1080,crops},
    {fileName:'a|b.mp4'});
  assert.match(ex.csv,/target_ratio,crop_width/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/does not re-encode/);
  assert.equal(JSON.parse(ex.json).bestRetainedPercent,100);
  assert.throws(()=>aspectRatioAnalysis({width:0,height:9,crops}),/positive/);
  assert.throws(()=>aspectRatioAnalysis({width:9,height:9,crops:[]}),
    /non-empty/);
  assert.throws(()=>aspectRatioAnalysis({width:9,height:9,
    crops:[{name:'x',retainedPercent:101}]}),/0-100/);
});

test('V11 size estimate: within, over, audio exceeds, no target',()=>{
  const within=sizeEstimateAnalysis({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2e9});
  assert.equal(within.estimatedBytes,1214400000);
  assert.match(within.verdict,/^Ready — estimate is within/);
  const over=sizeEstimateAnalysis({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:500e6});
  assert.match(over.verdict,/^Warning — estimate is over/);
  assert.ok(over.requiredVideoMbps>0&&over.requiredVideoMbps<16);
  assert.equal(over.headroomBytes,500e6-1214400000);
  const audio=sizeEstimateAnalysis({durationSec:600,videoMbps:1,
    audioKbps:192,targetBytes:10e6});
  assert.equal(audio.audioExceedsTarget,true);
  assert.match(audio.verdict,/audio alone exceeds/);
  const none=sizeEstimateAnalysis({durationSec:60,videoMbps:8});
  assert.equal(none.withinTarget,null);
  assert.equal(none.requiredVideoMbps,null);
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:500e6});
  assert.match(ex.csv,/estimated_bytes,1214400000/);
  assert.match(ex.txt,/Estimate only/);
  assert.equal(JSON.parse(ex.json).withinTarget,false);
  assert.throws(()=>sizeEstimateAnalysis({durationSec:0,videoMbps:1}),
    /more than 0/);
  assert.throws(()=>sizeEstimateAnalysis({durationSec:1,videoMbps:-1}),
    /negative/);
});

test('I01 compress target: ready, aggressive, not smaller',()=>{
  const ready=compressTargetAnalysis({width:4000,height:3000,
    sizeBytes:4_000_000,targetBytes:500_000,format:'image/jpeg'});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.targetPctOfOriginal,12.5);
  assert.equal(ready.savingBytes,3_500_000);
  assert.ok(ready.reasons.some(r=>/trial encodes/.test(r)));
  const aggressive=compressTargetAnalysis({width:4000,height:3000,
    sizeBytes:4_000_000,targetBytes:100_000});
  assert.match(aggressive.verdict,/^Warning — aggressive/);
  const bigger=compressTargetAnalysis({width:800,height:600,
    sizeBytes:100_000,targetBytes:200_000});
  assert.match(bigger.verdict,/not smaller/);
  assert.equal(bigger.savingBytes,0);
  const ex=compressTargetExports({width:4000,height:3000,
    sizeBytes:4_000_000,targetBytes:500_000});
  assert.match(ex.csv,/target_pct_of_original,12\.5/);
  assert.match(ex.markdown,/Verdict:/);
  assert.match(ex.txt,/known only after measured trial encodes/);
  assert.throws(()=>compressTargetAnalysis({width:1,height:1,
    sizeBytes:0,targetBytes:1}),/more than 0/);
});

test('I03 resize: downscale, upscale, stretch, too large, same',()=>{
  const down=resizeAnalysis({srcW:4000,srcH:3000,width:2000,height:1500});
  assert.match(down.verdict,/^Ready — aspect-preserving/);
  assert.equal(down.scalePct,50);
  assert.equal(down.pixelDeltaPct,-75);
  const up=resizeAnalysis({srcW:800,height:600,srcH:600,width:1600,
    upscale:true,warnings:['Upscaling — no new detail is created; the file may still grow.']});
  assert.match(up.verdict,/^Warning — upscaling/);
  const stretch=resizeAnalysis({srcW:1000,srcH:1000,width:1000,
    height:500,aspectChanged:true});
  assert.match(stretch.verdict,/aspect ratio changes/);
  const huge=resizeAnalysis({srcW:1000,srcH:1000,width:9000,
    height:9000,tooLarge:true});
  assert.match(huge.verdict,/^Failed — output exceeds/);
  const same=resizeAnalysis({srcW:640,srcH:480,width:640,height:480});
  assert.match(same.verdict,/^Passed — dimensions unchanged/);
  const ex=resizeExports({srcW:4000,srcH:3000,width:2000,height:1500});
  assert.match(ex.csv,/pixel_delta_pct,-75/);
  assert.match(ex.txt,/Geometry plan only/);
  assert.equal(JSON.parse(ex.json).megapixels,3);
  assert.throws(()=>resizeAnalysis({srcW:0,srcH:1,width:1,height:1}),
    /positive/);
});

test('A07 normalize: ready, hot ceiling, large gain, silent',()=>{
  const ready=normalizeAnalysis({peakDb:-6,rmsDb:-20,silent:false,
    targetDb:-1,gainDb:5,resultPeakDb:-1,resultRmsDb:-15,
    direction:'up'});
  assert.match(ready.verdict,/^Ready/);
  assert.ok(ready.reasons.some(r=>/RMS after gain: -15/.test(r)));
  const hot=normalizeAnalysis({peakDb:-1,targetDb:0,gainDb:1,
    resultPeakDb:0,direction:'up',
    warning:'Target 0 dBFS leaves no headroom — intersample peaks on playback can clip. −1 dBFS or lower is safer.'});
  assert.match(hot.verdict,/almost no headroom/);
  const loud=normalizeAnalysis({peakDb:-20,targetDb:-1,gainDb:19,
    resultPeakDb:-1,direction:'up'});
  assert.match(loud.verdict,/large gain raises the noise floor/);
  const silent=normalizeAnalysis({peakDb:-Infinity,silent:true,
    targetDb:-1});
  assert.match(silent.verdict,/^Failed — silent/);
  assert.equal(silent.peakDb,null);
  const ex=normalizeExports({peakDb:-6,rmsDb:-20,targetDb:-1,gainDb:5,
    resultPeakDb:-1,resultRmsDb:-15,direction:'up'});
  assert.match(ex.csv,/gain_db,5/);
  assert.match(ex.txt,/does not measure or match loudness/);
  assert.throws(()=>normalizeAnalysis({targetDb:1}),/between -24 and 0/);
});

test('A08 trim: ready, no fade, tiny selection, clamped fade',()=>{
  const ready=trimAnalysis({durationSec:60,start:10,end:40,keptSec:30,
    removedSec:30,keptPercent:50,wavBytes:5760044,fadeSec:0.01});
  assert.match(ready.verdict,/^Ready — selection/);
  const click=trimAnalysis({durationSec:60,start:0,end:30,keptSec:30,
    fadeSec:0});
  assert.match(click.verdict,/no edge fade/);
  const tiny=trimAnalysis({durationSec:600,start:0,end:10,keptSec:10,
    fadeSec:0.01});
  assert.match(tiny.verdict,/under 5%/);
  const clamped=trimAnalysis({durationSec:10,start:0,end:1,keptSec:1,
    fadeSec:0.5,fadeClamped:true});
  assert.match(clamped.verdict,/fade clamped/);
  const ex=trimExports({durationSec:60,start:10,end:40,keptSec:30,
    fadeSec:0.01});
  assert.match(ex.csv,/kept_pct,50/);
  assert.match(ex.markdown,/Keeping: 10s to 40s/);
  assert.throws(()=>trimAnalysis({durationSec:60,start:5,end:5,
    keptSec:0}),/more than 0/);
});

test('D04 extract: ready, duplicates, whole, most omitted',()=>{
  const ready=extractAnalysis({total:20,pageCount:5,uniquePages:5,
    omittedCount:15,label:'1, 2, 3, 4, 5'});
  assert.match(ready.verdict,/^Warning — most/);
  const some=extractAnalysis({total:10,pageCount:6,uniquePages:6,
    omittedCount:4,label:'1, 2, 3, 4, 5, 6'});
  assert.match(some.verdict,/^Ready/);
  assert.equal(some.keptPct,60);
  const dup=extractAnalysis({total:10,pageCount:3,uniquePages:2,
    duplicatedPages:[2],omittedCount:8,label:'1, 2, 2'});
  assert.match(dup.verdict,/duplicated pages/);
  const whole=extractAnalysis({total:3,pageCount:3,uniquePages:3,
    omittedCount:0,label:'1, 2, 3'});
  assert.match(whole.verdict,/^Passed — whole/);
  const ex=extractExports({total:10,pageCount:6,uniquePages:6,
    omittedCount:4,label:'1, 2, 3, 4, 5, 6'});
  assert.match(ex.csv,/kept_pct,60/);
  assert.match(ex.txt,/does not inspect page content/);
  assert.throws(()=>extractAnalysis({total:2,pageCount:1,uniquePages:3}),
    /inconsistent/);
});

test('E12 delivery report: clean, warnings, CSV rows',()=>{
  const clean=deliveryReportAnalysis({fileCount:2,totalBytes:300,
    client:'Client',project:'Project'});
  assert.match(clean.verdict,/^Passed/);
  const warn=deliveryReportAnalysis({fileCount:3,totalBytes:100,
    duplicateNames:['a.txt'],duplicateContentCount:1,
    emptyFiles:['b.txt'],
    warnings:['Client name is empty.','Duplicate filenames: a.txt.']});
  assert.match(warn.verdict,/^Warning — 2 report issue/);
  assert.ok(warn.reasons.some(r=>/identical-content/.test(r)));
  const ex=deliveryReportExports({rows:[
      {name:'a|b.txt',size:100,sha256:'abc'},
      {name:'c.txt',size:200,sha256:'def'}],
    fileCount:2,totalBytes:300,client:'Client',project:'Project'});
  assert.match(ex.csv,/name,size_bytes,sha256/);
  assert.match(ex.csv,/a\|b\.txt,100,abc/);
  assert.match(ex.markdown,/a\\\|b\.txt/);
  assert.match(ex.txt,/do not prove ownership/);
  assert.equal(JSON.parse(ex.json).fileCount,2);
  assert.throws(()=>deliveryReportAnalysis({fileCount:0,totalBytes:0}),
    /at least 1/);
});

test('round17 wiring: verdicts + 4-format exports reach the handlers',()=>{
  const video=read('js/tools/video.js')+read('js/lib/i18n-video.js'),image=read('js/tools/image.js')+['encode','geometry','inspect','compose'].map(g=>read(`js/tools/image-${g}.js`)).join('') /* Round 49 group modules */,
    audio=read('js/tools/audio.js'),doc=read('js/tools/document.js'),
    delivery=read('js/tools/delivery.js')+read('js/lib/i18n-delivery.js'); // Round 19 catalogue
  for(const needle of ['aspectRatioExports','sizeEstimateExports',
      "[t('video.common.verdict'),aspectA.verdict]","rows.push([t('video.common.verdict'),a.verdict]"])
    assert.ok(video.includes(needle),'video missing '+needle);
  for(const needle of ['compressTargetExports','resizeExports',
      'showCompress','buildResize'])
    assert.ok(image.includes(needle),'image missing '+needle);
  for(const needle of ['normalizeExports','trimExports',
      'buildNormalize','buildTrim'])
    assert.ok(audio.includes(needle),'audio missing '+needle);
  assert.ok(doc.includes('extractExports')&&doc.includes('buildExtract'),
    'document wiring');
  assert.ok(delivery.includes('deliveryReportExports')&&
    delivery.includes('Download report (CSV)'),'delivery wiring');
  // Analysis stays in per-studio modules (lazy graphs), not the barrel.
  for(const src of [video,image,audio,doc,delivery])
    assert.ok(!src.includes("from '../lib/tool-analysis.js'"),
      'tool imports barrel');
});
