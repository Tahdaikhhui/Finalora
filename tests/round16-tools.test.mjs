// Round 16 pass 15: V02/V04/V08/V12/A01/A06/C03/D05 — measured thinnest
// remaining handlers after passes 5-14 (C01/C02 delegate to the shared
// validatorView). Pure analysis + exports from measured facts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {presetComparisonAnalysis,presetComparisonExports,
  specCheckAnalysis,specCheckExports,safeZonePlan,safeZoneExports,
  videoReportExports,audioMetadataAnalysis,audioMetadataExports,
  channelReportAnalysis,channelReportExports,conversionReportAnalysis,
  conversionReportExports,organizePlanAnalysis,organizePlanExports,
  zipPackagePlan} from '../js/lib/tool-analysis.js';
import {sanitizeZipPath} from '../js/lib/zip.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');

test('V02 preset comparison: exact, same-aspect upscale, least-crop',()=>{
  const exact=presetComparisonAnalysis([
    {preset:'1080p landscape',width:1920,height:1080,scale:1,
     fitW:1920,fitH:1080,padX:0,padY:0,fillCropW:1920,fillCropH:1080,
     fillRetainedPercent:100,verdict:'Exact match'},
    {preset:'Vertical 1080×1920',width:1080,height:1920,scale:0.5625,
     fitW:1080,fitH:608,padX:0,padY:656,fillCropW:608,fillCropH:1080,
     fillRetainedPercent:31.6,verdict:'Different aspect'}],
    {width:1920,height:1080});
  assert.match(exact.verdict,/^Passed/);
  assert.equal(exact.recommendedPreset,'1080p landscape');
  assert.equal(exact.exactMatches,1);
  const upscale=presetComparisonAnalysis([
    {preset:'720p landscape',width:1280,height:720,scale:2,
     fillRetainedPercent:100,verdict:'Same aspect, different size'},
    {preset:'1080p landscape',width:1920,height:1080,scale:3,
     fillRetainedPercent:100,verdict:'Same aspect, different size'}],
    {width:640,height:360});
  assert.match(upscale.verdict,/^Ready/);
  assert.equal(upscale.recommendedPreset,'720p landscape'); // least upscale
  assert.ok(upscale.reasons.some(r=>/upscaling adds no detail/.test(r)));
  const crop=presetComparisonAnalysis([
    {preset:'1080p landscape',width:1920,height:1080,scale:1.5,
     fillRetainedPercent:56.3,verdict:'Different aspect'},
    {preset:'Portrait 4:5',width:1080,height:1350,scale:1.055,
     fillRetainedPercent:80,verdict:'Different aspect'}],
    {width:1280,height:1280});
  assert.match(crop.verdict,/^Warning/);
  assert.equal(crop.recommendedPreset,'Portrait 4:5'); // retains most
  assert.ok(crop.reasons.some(r=>/Least-crop fill/.test(r)));
  const ex=presetComparisonExports([
    {preset:'1080p landscape',width:1920,height:1080,scale:1,
     fillRetainedPercent:100,verdict:'Exact match'}],
    {width:1920,height:1080,fileName:'a|b.mp4'});
  assert.match(ex.csv,/preset,width,height,scale_pct/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/not platform policy/);
  assert.equal(JSON.parse(ex.json).recommendedScalePct,100);
  assert.throws(()=>presetComparisonAnalysis([]),/non-empty/);
  assert.throws(()=>presetComparisonAnalysis([{preset:'x',scale:0}]),
    /positive/);
});

test('V04 spec check: N/A excluded from pass rate, verdict tiers',()=>{
  const warn=specCheckAnalysis([
    ['Landscape 16:9','Passed','Measured 1920×1080'],
    ['At least 1920×1080','Warning','Below 1080p'],
    ['Vertical 9:16','Not applicable','Not a vertical master'],
    ['Duration readable','Passed','60 s']],
    {width:1920,height:1080});
  assert.match(warn.verdict,/^Warning/);
  assert.equal(warn.applicable,3);
  assert.equal(warn.passRatePct,66.7);
  assert.deepEqual(warn.reasons,['At least 1920×1080: Below 1080p']);
  const failed=specCheckAnalysis([['Duration readable','Failed','unknown']]);
  assert.match(failed.verdict,/^Failed/);
  const ok=specCheckAnalysis([['A','Passed','x'],
    ['B','Not applicable','y']]);
  assert.match(ok.verdict,/^Passed/);
  assert.equal(ok.passRatePct,100);
  const ex=specCheckExports([['A','Passed','x']],{},
    {fileName:'v.mp4',guidance:'Finalora guidance v1.0'});
  assert.match(ex.csv,/check,state,detail/);
  assert.match(ex.markdown,/Finalora guidance v1\.0/);
  assert.match(ex.txt,/not a platform policy/);
  assert.equal(JSON.parse(ex.json).passed,1);
  assert.throws(()=>specCheckAnalysis([]),/non-empty/);
});

test('V08 safe zones: union clear area, broadcast, shape mismatch',()=>{
  const shorts=safeZonePlan({preset:'shorts',width:1080,height:1920,zones:[
    ['Top UI',0,0,100,12],['Bottom caption / actions',0,78,100,22],
    ['Right action rail',86,45,14,35]]});
  assert.equal(shorts.clearPct,61.4); // overlaps counted once
  assert.equal(shorts.obscuredPct,38.6);
  assert.equal(shorts.zones[1].yPx,1498);
  assert.equal(shorts.zones[1].heightPx,422);
  assert.match(shorts.verdict,/^Ready/);
  const broadcast=safeZonePlan({preset:'broadcast',width:1920,height:1080,
    zones:[['Action-safe 93%',3.5,3.5,93,93],
           ['Title-safe 90%',5,5,90,90]]});
  assert.equal(broadcast.mode,'keep-inside');
  assert.equal(broadcast.clearPct,81); // title-safe box area
  const mismatch=safeZonePlan({preset:'shorts',width:1920,height:1080,
    zones:[['Top UI',0,0,100,12]]});
  assert.match(mismatch.verdict,/does not match the frame shape/);
  assert.ok(mismatch.reasons.some(r=>/not portrait/.test(r)));
  const ex=safeZoneExports({preset:'landscape',width:1920,height:1080,
    zones:[['Top title bar',0,0,100,10],
           ['Bottom controls',0,88,100,12]]},{fileName:'v.mp4'});
  assert.equal(ex.analysis.clearPct,78);
  assert.match(ex.csv,/zone,x_px,y_px/);
  assert.match(ex.markdown,/approximations/);
  assert.match(ex.txt,/Clear area: 78%/);
  assert.throws(()=>safeZonePlan({width:0,height:10,zones:[['a',0,0,1,1]]}),
    /positive/);
  assert.throws(()=>safeZonePlan({width:10,height:10,zones:[]}),
    /non-empty/);
});

test('V12 video report: verdict shared with V01 facts, 4 formats',()=>{
  const ex=videoReportExports({fileName:'clip.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60},
    {generatedAt:'2026-12-18T00:00:00.000Z',
     presetGuidance:'Finalora guidance v1.0'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.averageBitrateMbps,1.6);
  assert.match(ex.csv,/average_bitrate_mbps,1\.6/);
  assert.match(ex.txt,/not guessed/);
  assert.match(ex.markdown,/Guidance: Finalora guidance v1\.0/);
  const unknown=videoReportExports({fileName:'x.webm',type:'',
    sizeBytes:100,width:640,height:360,durationSec:null});
  assert.equal(unknown.analysis.averageBitrateMbps,null); // never invented
  assert.match(unknown.analysis.verdict,/^Warning/);
  assert.equal(JSON.parse(unknown.json).durationSec,null);
});

test('A01 audio metadata: derived facts, low bitrate, drift, failure',()=>{
  const ok=audioMetadataAnalysis({fileName:'a.mp3',type:'audio/mpeg',
    sizeBytes:960_000,durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2_880_000});
  assert.match(ok.verdict,/^Passed/);
  assert.equal(ok.containerAverageKbps,128);
  assert.equal(ok.decodedPcmBytes16Bit,44+2_880_000*4);
  assert.equal(ok.decodedToFileRatio,12);
  assert.equal(ok.durationDriftSec,0);
  assert.equal(ok.layout,'Stereo');
  const low=audioMetadataAnalysis({fileName:'a.mp3',type:'audio/mpeg',
    sizeBytes:120_000,durationSec:60,sampleRate:48000,channels:1,
    samplesPerChannel:2_880_000});
  assert.match(low.verdict,/^Warning/);
  assert.ok(low.reasons.some(r=>/16 kbps/.test(r)));
  const drift=audioMetadataAnalysis({type:'audio/wav',sizeBytes:1000,
    durationSec:10,sampleRate:48000,channels:6,samplesPerChannel:48000});
  assert.ok(drift.reasons.some(r=>/more than stereo/.test(r)));
  assert.ok(drift.reasons.some(r=>/differ by 9s/.test(r)));
  assert.match(audioMetadataAnalysis({durationSec:0,channels:0}).verdict,
    /^Failed/);
  const ex=audioMetadataExports({fileName:'a|b.mp3',type:'audio/mpeg',
    sizeBytes:960_000,durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2_880_000});
  assert.match(ex.csv,/container_average_kbps,128/);
  assert.match(ex.markdown,/a\\\|b\.mp3/);
  assert.match(ex.txt,/not a stream tag/);
  assert.throws(()=>audioMetadataAnalysis({sizeBytes:-1}),/negative/);
});

test('A06 channel report: phase/DC/balance/width/mono, silence',()=>{
  const ok=channelReportAnalysis({
    perChannel:[{peakDb:-6,rmsDb:-20,dcOffset:0.001,zeroCrossingRate:900},
                {peakDb:-6.5,rmsDb:-21,dcOffset:-0.002,zeroCrossingRate:880}],
    correlation:0.8,
    stereo:{midRmsDb:-20.5,sideRmsDb:-26,widthDb:-5.5,monoPeakDb:-7}});
  assert.match(ok.verdict,/^Passed/);
  assert.equal(ok.balanceDb,1);
  const bad=channelReportAnalysis({
    perChannel:[{peakDb:-3,rmsDb:-15,dcOffset:0.02,zeroCrossingRate:500},
                {peakDb:-3,rmsDb:-21,dcOffset:0,zeroCrossingRate:500}],
    correlation:-0.5,
    stereo:{midRmsDb:-24,sideRmsDb:-18,widthDb:6,monoPeakDb:0}});
  assert.match(bad.verdict,/^Warning/);
  assert.deepEqual(bad.dcWarningChannels,[1]);
  assert.ok(bad.reasons.some(r=>/phase-inverted/.test(r)));
  assert.ok(bad.reasons.some(r=>/RMS balance is 6 dB/.test(r)));
  assert.ok(bad.reasons.some(r=>/side louder than mid/.test(r)));
  assert.ok(bad.reasons.some(r=>/Mono mixdown peak is 0 dBFS/.test(r)));
  const oneSided=channelReportAnalysis({
    perChannel:[{peakDb:-6,rmsDb:-20,dcOffset:0,zeroCrossingRate:900},
                {peakDb:null,rmsDb:null,dcOffset:0,zeroCrossingRate:0}],
    correlation:null,stereo:null});
  assert.deepEqual(oneSided.silentChannels,[2]);
  assert.equal(oneSided.balanceDb,null);
  const silent=channelReportAnalysis({
    perChannel:[{peakDb:null,rmsDb:null,dcOffset:0,zeroCrossingRate:0}]});
  assert.match(silent.verdict,/^Failed/);
  assert.equal(silent.layout,'Mono');
  const ex=channelReportExports({
    perChannel:[{peakDb:-6,rmsDb:-20,dcOffset:0.001,zeroCrossingRate:900}]},
    {fileName:'a.wav'});
  assert.match(ex.csv,/channel,peak_dbfs,rms_dbfs,dc_offset/);
  assert.match(ex.markdown,/phase-cancel in mono/);
  assert.throws(()=>channelReportAnalysis({perChannel:[]}),/non-empty/);
});

test('C03 conversion report: ready, losses, same-format, no cues',()=>{
  const ready=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:42});
  assert.match(ready.verdict,/^Ready/);
  // Round 27 pass 26: passed-reason, no longer empty.
  assert.ok(ready.reasons.some(r=>/42 cue\(s\) convert SRT to VTT/.test(r)));
  const lossy=conversionReportAnalysis({from:'vtt',to:'srt',cueCount:10,
    losses:['3 cue(s) carry WebVTT settings — dropped.'],
    settingsDropped:3,structuralErrors:2});
  assert.match(lossy.verdict,/^Warning/);
  assert.equal(lossy.lossCount,1);
  assert.ok(lossy.reasons.some(r=>/unreadable blocks/.test(r)));
  const same=conversionReportAnalysis({from:'srt',to:'srt',cueCount:5,
    sameFormat:true});
  assert.ok(same.reasons.some(r=>/re-serialises/.test(r)));
  assert.match(conversionReportAnalysis({from:'srt',to:'vtt',cueCount:0})
    .verdict,/^Failed/);
  const ex=conversionReportExports({from:'vtt',to:'srt',cueCount:10,
    settingsDropped:3},{fileName:'s.vtt'});
  assert.match(ex.csv,/settings_dropped,3/);
  assert.match(ex.txt,/counts only, not cue text/);
  assert.ok(!('cues' in JSON.parse(ex.json)));
  assert.throws(()=>conversionReportAnalysis({from:'ass',to:'srt'}),
    /srt or vtt/);
});

test('D05 organiser plan: order/moved/rotations, removals, not ready',()=>{
  const plan=organizePlanAnalysis([
    {page:2,rotate:0,remove:false},{page:1,rotate:90,remove:false},
    {page:3,rotate:0,remove:true}]);
  assert.match(plan.verdict,/^Ready — plan exports 2 of 3/);
  assert.deepEqual(plan.outputOrder,[2,1]);
  assert.equal(plan.movedCount,2);
  assert.equal(plan.rotatedCount,1);
  assert.deepEqual(plan.removedPages,[3]);
  assert.deepEqual(plan.rotations,[{page:1,rotate:90,outputPosition:2}]);
  const unchanged=organizePlanAnalysis([
    {page:1,rotate:0},{page:2,rotate:0}]);
  assert.ok(unchanged.reasons.some(r=>/page-for-page copy/.test(r)));
  const half=organizePlanAnalysis([
    {page:1},{page:2,remove:true},{page:3,remove:true},{page:4}]);
  assert.ok(half.reasons.some(r=>/At least half/.test(r)));
  const none=organizePlanAnalysis([{page:1,remove:true}]);
  assert.match(none.verdict,/^Not ready/);
  assert.deepEqual(none.outputOrder,[]);
  const ex=organizePlanExports([{page:2},{page:1,rotate:270}],
    {fileName:'doc.pdf'});
  assert.match(ex.csv,/output_position,original_page,rotate_degrees/);
  assert.match(ex.txt,/Output order \(original pages\): 2, 1/);
  assert.match(ex.markdown,/known only after export/);
  assert.throws(()=>organizePlanAnalysis([{page:1},{page:1}]),/twice/);
  assert.throws(()=>organizePlanAnalysis([{page:1,rotate:45}]),
    /multiple of 90/);
  assert.throws(()=>organizePlanAnalysis([]),/non-empty/);
});

test('pass 15 wiring: handlers use the pure reports and new exports',()=>{
  const read=f=>readFileSync(resolve(root,f),'utf8');
  const video=read('js/tools/video.js')+read('js/lib/i18n-video.js'),audio=read('js/tools/audio.js')+read('js/lib/i18n-audio.js'), // Round 18 catalogue
    caption=read('js/tools/caption.js'),doc=read('js/tools/document.js')+read('js/lib/i18n-document.js');
  for(const n of ['presetComparisonExports(structured',
      'Recommended preset','specCheckExports(checks',
      'applicable checks passed','safeZoneExports({preset:preset.value',
      'Clear area','videoReportExports({fileName:file.name',
      "t('video.v08.downloadPlan'"])
    assert.ok(video.includes(n),'video missing '+n);
  for(const n of ['audioMetadataExports({fileName:file.name',
      'Decoded ÷ file size','channelReportExports({',
      'Download channel report ('])
    assert.ok(audio.includes(n),'audio missing '+n);
  for(const n of ['conversionReportExports(','conversion-plan.',
      "role:'status'"]) // Round 46 announcer
    assert.ok(caption.includes(n),'caption missing '+n);
  for(const n of ['organizePlanExports(order','Output order (original pages)',
      'organize-plan.','aria-live'])
    assert.ok(doc.includes(n),'document missing '+n);
  for(const [name,src] of [['video',video],['audio',audio],
      ['caption',caption],['document',doc]]){
    assert.ok(!/\.innerHTML\s*=/.test(src),name+' uses innerHTML assignment');
    // No heavy static import added: batch stays dynamically loaded.
    assert.ok(!/from '\.\.\/lib\/batch\.js'/.test(src),
      name+' statically imports batch.js');
  }
});

test('tool-analysis zip-path mirror matches zip.js sanitisation',()=>{
  // tool-analysis mirrors sanitizeZipPath locally so it does not pull
  // the ZIP writer into every studio graph; this locks the mirror.
  for(const folder of ['delivery','../evil','a\\b','a//b','..','.',
      'x/y/../../z','sp ace','con','a|b<c>','', '  ']){
    const plan=zipPackagePlan([{name:'a.txt',size:1}],
      {folder:folder.trim()||'delivery'});
    assert.equal(plan.folder,
      sanitizeZipPath(folder.trim()||'delivery'),folder);
  }
});
