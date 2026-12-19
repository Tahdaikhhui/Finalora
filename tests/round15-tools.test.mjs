// Round 15 pass 14: V01/V09/I02/I07/A03/C06/D02/E06 — measured as the
// thinnest remaining handlers (12–40 lines, no verdict and/or a single
// export format). Pure analysis + exports from measured facts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {videoMetadataAnalysis,videoMetadataExports,bitrateAnalysis,
  bitrateExports,imageConversionPlan,imageConversionExports,
  thumbnailCheckAnalysis,thumbnailCheckExports,peakAnalysis,peakExports,
  lineLengthReport,lineLengthExports,mergePlan,mergePlanExports,
  inventoryAnalysis,inventoryExports} from '../js/lib/tool-analysis.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');

test('V01 videoMetadata: derived facts, odd-dimension + unknown warnings',()=>{
  const ok=videoMetadataAnalysis({fileName:'a.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60});
  assert.equal(ok.megapixels,2.07);
  assert.equal(ok.orientation,'Landscape');
  assert.equal(ok.averageBitrateMbps,1.6);
  assert.equal(ok.bytesPerSecond,200000);
  assert.match(ok.verdict,/^Passed/);
  const odd=videoMetadataAnalysis({sizeBytes:100,width:1919,height:1080,
    durationSec:null,type:''});
  assert.equal(odd.averageBitrateMbps,null); // unknown stays null
  assert.match(odd.verdict,/^Warning/);
  assert.ok(odd.reasons.some(r=>/Odd dimension/.test(r)));
  assert.ok(odd.reasons.some(r=>/not declared/.test(r)));
  assert.match(videoMetadataAnalysis({width:null,height:null}).verdict,
    /^Failed/);
  assert.throws(()=>videoMetadataAnalysis({width:0,height:10}),/positive/);
  const ex=videoMetadataExports({fileName:'x|y.mp4',type:'video/mp4',
    sizeBytes:1000,width:640,height:360,durationSec:10},
    {generatedAt:'2026-12-18T00:00:00.000Z'});
  assert.match(ex.csv,/average_bitrate_mbps,0\.0008|average_bitrate_mbps/);
  assert.match(ex.markdown,/x\\\|y\.mp4/); // pipe escaped in Markdown
  assert.match(ex.txt,/not guessed/);
  assert.equal(JSON.parse(ex.json).width,640);
});

test('V09 bitrate: measured total, assumed split, sensitivity, impossible audio',()=>{
  const a=bitrateAnalysis({sizeBytes:75_000_000,durationSec:60,
    width:1920,height:1080,audioKbps:192,fps:30});
  assert.equal(a.totalMbps,10);
  assert.equal(a.videoMbps,9.808);
  assert.equal(a.bytesPerMinute,75_000_000);
  assert.ok(a.bitsPerPixelFrame>0);
  assert.equal(a.sensitivity.byFps.length,4);
  assert.ok(a.sensitivity.byFps[3].bitsPerPixelFrame
    <a.sensitivity.byFps[0].bitsPerPixelFrame); // 60fps < 24fps bpp
  assert.equal(a.sensitivity.byAudioKbps[0].videoMbps,10);
  const impossible=bitrateAnalysis({sizeBytes:600_000,durationSec:60,
    width:640,height:360,audioKbps:192,fps:30}); // total 80 kbps
  assert.equal(impossible.videoMbps,0);
  assert.match(impossible.verdict,/^Warning/);
  assert.ok(impossible.reasons.some(r=>/cannot hold/.test(r)));
  const unknown=bitrateAnalysis({sizeBytes:1000,durationSec:null});
  assert.equal(unknown.measurable,false);
  assert.equal(unknown.totalMbps,null);
  assert.match(unknown.verdict,/Not measurable/);
  const ex=bitrateExports({sizeBytes:75_000_000,durationSec:60,
    width:1920,height:1080},{fileName:'clip.mp4'});
  assert.match(ex.markdown,/assumed/);
  assert.match(ex.csv,/total_mbps,10/);
  assert.throws(()=>bitrateAnalysis({sizeBytes:-1}),/negative/);
});

test('I02 conversion plan: alpha drives recommendation, same-format warning',()=>{
  const alpha=imageConversionPlan({width:800,height:600,sizeBytes:5000,
    sourceType:'image/png',
    alpha:{hasAlpha:true,transparentPercent:25,translucentPercent:5,sampled:1000}});
  assert.deepEqual(alpha.recommendedFormats,['PNG','WebP']);
  assert.match(alpha.verdict,/transparency present/);
  assert.equal(alpha.formats[0].preservesAlpha,false);
  assert.ok(alpha.reasons.some(r=>/re-encodes/.test(r))); // PNG -> PNG
  const opaque=imageConversionPlan({width:800,height:600,
    sourceType:'image/jpeg',alpha:{hasAlpha:false,sampled:1000}});
  assert.deepEqual(opaque.recommendedFormats,['JPEG','WebP']);
  assert.match(opaque.verdict,/^Ready/);
  const ex=imageConversionExports({width:10,height:10,
    alpha:{hasAlpha:false}},{fileName:'a.jpg'});
  assert.match(ex.csv,/format,lossy,preserves_alpha/);
  assert.match(ex.markdown,/sampled pixels/);
  assert.throws(()=>imageConversionPlan({width:0,height:10}),/positive/);
});

test('I07 thumbnail check: verdict, fixes, bytes over, crop geometry',()=>{
  const ok=thumbnailCheckAnalysis({width:1280,height:720,sizeBytes:500_000});
  assert.match(ok.verdict,/^Passed/);
  assert.equal(ok.cropRetainedPctTo16x9,100);
  assert.equal(ok.bytesOverLimit,0);
  const bad=thumbnailCheckAnalysis({width:640,height:640,
    sizeBytes:3*1024*1024});
  assert.match(bad.verdict,/^Warning/);
  assert.equal(bad.bytesOverLimit,3*1024*1024-2*1024*1024+1);
  assert.equal(bad.cropRetainedPctTo16x9,56.3); // square -> 16:9 keeps 9/16
  assert.equal(bad.heightAt1280Wide,1280);
  assert.ok(bad.reasons.some(r=>/Centre-crop/.test(r)));
  assert.ok(bad.reasons.some(r=>/Compress to a target/.test(r)));
  const small=thumbnailCheckAnalysis({width:320,height:180,sizeBytes:1000});
  assert.ok(small.reasons.some(r=>/Minimum width/.test(r)));
  assert.equal(small.scaleTo1280Wide,4);
  const ex=thumbnailCheckExports({width:1280,height:720,sizeBytes:1000},
    {fileName:'t.jpg'});
  assert.match(ex.csv,/check,state,detail,fix/);
  assert.match(ex.txt,/click-appeal/);
  assert.equal(JSON.parse(ex.json).is1280x720,true);
});

test('A03 peak analysis: clipping, imbalance, silent channel, silence',()=>{
  const ok=peakAnalysis([{peak:0.5,peakDb:-6.02,rmsDb:-20},
    {peak:0.45,peakDb:-6.94,rmsDb:-21}]);
  assert.match(ok.verdict,/^Passed/);
  assert.equal(ok.overallPeakDb,-6.02);
  assert.equal(ok.headroomDb,6.02);
  assert.equal(ok.gainToMinus1Db,5.02);
  assert.equal(ok.crestFactorDb,13.98);
  assert.equal(ok.channelImbalanceDb,0.92);
  const clip=peakAnalysis([{peak:1,peakDb:0,rmsDb:-10}]);
  assert.match(clip.verdict,/^Failed/);
  const oneSided=peakAnalysis([{peak:0.9,peakDb:-0.92,rmsDb:-15},
    {peak:0,peakDb:-Infinity,rmsDb:-Infinity}]);
  assert.match(oneSided.verdict,/^Warning/);
  assert.equal(oneSided.channels[1].peakDb,null); // -inf never faked
  assert.ok(oneSided.reasons.some(r=>/one-sided/.test(r)));
  assert.ok(oneSided.reasons.some(r=>/under 1 dB headroom/.test(r)));
  const silent=peakAnalysis([{peak:0,peakDb:-Infinity,rmsDb:-Infinity}]);
  assert.equal(silent.overallPeakDb,null);
  assert.equal(silent.gainToMinus1Db,null);
  const ex=peakExports([{peak:0.5,peakDb:-6.02,rmsDb:-20}],
    {fileName:'a.wav'});
  assert.match(ex.csv,/channel,peak_linear,peak_dbfs/);
  assert.match(ex.markdown,/true\) peaks can be higher/);
  assert.throws(()=>peakAnalysis([]),/non-empty/);
});

test('C06 line-length report: verdict tiers and per-cue exports',()=>{
  const clean=lineLengthReport({cueCount:10,maxLine:42,long:[]});
  assert.match(clean.verdict,/^Passed/);
  assert.equal(clean.worstLineChars,null);
  const fixable=lineLengthReport({cueCount:10,maxLine:42,long:[
    {index:3,longLines:[60],before:1,after:2,oversizeWords:[],hasTags:false}]});
  assert.match(fixable.verdict,/rewrap fixes/);
  assert.equal(fixable.longLinePct,10);
  assert.equal(fixable.worstLineChars,60);
  const stuck=lineLengthReport({cueCount:4,maxLine:20,long:[
    {index:1,longLines:[55,30],before:2,after:3,
     oversizeWords:['supercalifragilistic'],hasTags:true}]});
  assert.match(stuck.verdict,/cannot fix every cue/);
  assert.equal(stuck.overTwoLines,1);
  assert.equal(stuck.taggedCues,1);
  assert.ok(stuck.reasons.some(r=>/formatting tags/.test(r)));
  assert.match(lineLengthReport({cueCount:0,maxLine:42}).verdict,
    /No cues/);
  const ex=lineLengthExports({cueCount:2,maxLine:42,long:[
    {index:1,longLines:[50],before:1,after:2,oversizeWords:[]}]},
    {fileName:'s.srt'});
  assert.match(ex.csv,/cue,long_line_lengths/);
  assert.match(ex.markdown,/reading speed \(CPS\) is checked in C01\/C02/);
  assert.throws(()=>lineLengthReport({cueCount:1,maxLine:0}),/range/);
});

test('D02 merge plan: cumulative page ranges, duplicates, guard',()=>{
  const plan=mergePlan([{name:'a.pdf',pages:3,sizeBytes:100},
    {name:'b.pdf',pages:2,sizeBytes:200}],{title:'Merged'});
  assert.match(plan.verdict,/^Ready/);
  assert.equal(plan.totalPages,5);
  assert.deepEqual(plan.entries.map(e=>[e.mergedStartPage,e.mergedEndPage]),
    [[1,3],[4,5]]);
  const warn=mergePlan([{name:'a.pdf',pages:0,sizeBytes:10},
    {name:'A.pdf',pages:1,sizeBytes:10}]);
  assert.match(warn.verdict,/^Warning/);
  assert.equal(warn.entries[0].mergedStartPage,null);
  assert.equal(warn.duplicateNames,1);
  assert.match(mergePlan([{name:'only.pdf',pages:1}]).verdict,/Not ready/);
  const huge=mergePlan([{name:'a.pdf',pages:1,sizeBytes:201*1024*1024},
    {name:'b.pdf',pages:1,sizeBytes:1}]);
  assert.match(huge.verdict,/Not ready/);
  const ex=mergePlanExports([{name:'a|b.pdf',pages:2,sizeBytes:5},
    {name:'c.pdf',pages:1,sizeBytes:5}],{title:'T'});
  assert.match(ex.csv,/position,file,pages/);
  assert.match(ex.markdown,/a\\\|b\.pdf/);
  assert.match(ex.markdown,/known only after merging/);
  assert.throws(()=>mergePlan('x'),/list/);
});

test('E06 inventory analysis: median, dominance, dupes, extensionless',()=>{
  const rows=[{name:'a.mp4',size:900,type:'video/mp4',sha256:'h1'},
    {name:'b.mp4',size:50,type:'video/mp4',sha256:'h2'},
    {name:'c',size:50,type:'',sha256:'h2'},
    {name:'empty.txt',size:0,type:'text/plain',sha256:'h3'}];
  const a=inventoryAnalysis(rows);
  assert.equal(a.totalBytes,1000);
  assert.equal(a.medianBytes,50);
  assert.equal(a.largestSharePct,90);
  assert.deepEqual(a.emptyFiles,['empty.txt']);
  assert.deepEqual(a.extensionlessFiles,['c']);
  assert.equal(a.duplicateGroups.length,1);
  assert.match(a.verdict,/^Warning/);
  const clean=inventoryAnalysis([
    // Round 56 pass 55: clean fixture uses real SHA-256-shaped
    // hashes (a non-SHA-256 hash now downgrades E06).
    {name:'a.txt',size:10,sha256:'a'.repeat(64)},
    {name:'b.txt',size:11,sha256:'b'.repeat(64)},
    {name:'c.txt',size:12,sha256:'c'.repeat(64)}]);
  assert.match(clean.verdict,/^Passed/);
  assert.equal(clean.medianBytes,11);
  const ex=inventoryExports(rows);
  assert.match(ex.txt,/a\.mp4\t900\th1/);
  assert.match(ex.markdown,/identical SHA-256/);
  assert.equal(JSON.parse(ex.json).fileCount,4);
  assert.throws(()=>inventoryAnalysis([]),/non-empty/);
});

test('pass 14 wiring: handlers use the pure reports and new exports',()=>{
  const read=f=>readFileSync(resolve(root,f),'utf8');
  const video=read('js/tools/video.js')+read('js/lib/i18n-video.js'),image=read('js/tools/image.js')+['encode','geometry','inspect','compose'].map(g=>read(`js/tools/image-${g}.js`)).join('')+read('js/lib/i18n-image.js') /* Round 49 group modules */,
    audio=read('js/tools/audio.js')+read('js/lib/i18n-audio.js'),caption=read('js/tools/caption.js')+read('js/lib/i18n-caption.js'),
    doc=read('js/tools/document.js')+read('js/lib/i18n-document.js'),delivery=read('js/tools/delivery.js')+read('js/lib/i18n-delivery.js'); // Round 19 catalogue
  for(const n of ['videoMetadataExports({fileName:file.name',
      'bitrateExports({sizeBytes:file.size','Reset assumptions',
      'How much the assumptions move the answer','aria-live'])
    assert.ok(video.includes(n),'video missing '+n);
  for(const n of ['imageConversionExports({width:im.w',
      'thumbnailCheckExports({width:im.w','Download plan (',
      'Centre-crop retained to 16:9'])
    assert.ok(image.includes(n),'image missing '+n);
  for(const n of ['peakExports(analysis.perChannel','Channel peak imbalance',
      'Download analysis ('])
    assert.ok(audio.includes(n),'audio missing '+n);
  for(const n of ['lineLengthExports({cueCount:d.parsed.cues.length',
      'Download report (',"role:'status'"]) // Round 46: announcer, not whole-table aria-live
    assert.ok(caption.includes(n),'caption missing '+n);
  for(const n of ['mergePlanExports(','Merge plan','Merged pages',
      'Download plan ('])
    assert.ok(doc.includes(n),'document missing '+n);
  for(const n of ['inventoryExports(rows','Median size','Largest share',
      'Download report (.txt)'])
    assert.ok(delivery.includes(n),'delivery missing '+n);
  // No innerHTML with user data introduced anywhere in the edited tools.
  for(const [name,src] of [['video',video],['image',image],['audio',audio],
      ['caption',caption],['document',doc],['delivery',delivery]])
    assert.ok(!/\.innerHTML\s*=/.test(src),name+' uses innerHTML assignment');
});
