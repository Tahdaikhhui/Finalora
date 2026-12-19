// Round 27 worker C: video lazy compaction (v10-plan + capabilities
// dynamic-imported inside V10 only) + tool deepening pass 26
// (A12/A03/A07/A05/C03/C06/C09/C11 — thinnest remaining by empty
// passed-reasons, trusted caller facts and thin exports). Measured
// facts only; caption exports carry counts/cue numbers/timings, never
// cue text; audio silence/undefined stays null, never 0.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {audioQualityVerdict,audioQualityExports,peakAnalysis,
  peakExports,normalizeAnalysis,normalizeExports,silenceSummary,
  silenceAnalysis,silenceExports} from '../js/lib/analysis-audio.js';
import {conversionReportAnalysis,conversionReportExports,
  lineLengthReport,lineLengthExports,cueEditorAnalysis,
  cueEditorExports,subtitleMergeAnalysis,subtitleMergeExports}
  from '../js/lib/analysis-caption.js';
import {AUDIO_MESSAGES_EN} from '../js/lib/i18n-audio.js';
import {CAPTION_MESSAGES_EN} from '../js/lib/i18n-caption.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const gz=f=>gzipSync(readFileSync(resolve(root,f)),{level:9}).length;
const lazyExtra=studio=>{
  const home=new Set(staticGraph('js/app.js'));
  return staticGraph(`js/tools/${studio}.js`)
    .filter(f=>!home.has(f));
};

test('video lazy: v10-plan/capabilities out of static graph, budget met',()=>{
  const extra=lazyExtra('video');
  assert.ok(!extra.includes('js/lib/v10-plan.js'),
    'v10-plan must not load with the whole Video studio');
  assert.ok(!extra.includes('js/lib/capabilities.js'),
    'capabilities is V10-only in video.js');
  const total=extra.reduce((a,f)=>a+gz(f),0);
  assert.ok(total<=52_500,`video lazy extra ${total} > 52500 target`);
  const video=read('js/tools/video.js');
  assert.match(video,/createLazyLoader\(async\(\)=>\{/);
  assert.match(video,/import\('\.\.\/lib\/v10-plan\.js'\)/);
  assert.match(video,/import\('\.\.\/lib\/capabilities\.js'\)/);
  assert.doesNotMatch(video,
    /^\s*import[^;]*from\s+'\.\.\/lib\/(v10-plan|capabilities)\.js'/m);
  // Loading + honest failure + working Retry; no fake WebCodecs export,
  // MediaRecorder remains the only runnable export.
  assert.match(video,/video\.v10\.codecChecking/);
  assert.match(video,/video\.v10\.retryEngine/);
  assert.match(video,/video\.v10\.configUnknown/);
  assert.match(video,/new MediaRecorder\(video\.captureStream\(\),\{mimeType\}\)/);
  assert.match(video,/disabled:true,\s*\n?\s*'aria-describedby':'v10-engine-reason'/);
  // Superseded pick / Reset while loading must not append stale UI.
  assert.match(video,/if\(!loading\.isConnected\)return;/);
});

test('audio/caption lazy extras stay within 55,000 after deepening',()=>{
  for(const studio of ['audio','caption']){
    const total=lazyExtra(studio).reduce((a,f)=>a+gz(f),0);
    assert.ok(total<=55_000,`${studio} lazy extra ${total} > 55000`);
  }
});

test('A12 quality: passed reasons, hostile facts normalised',()=>{
  const good=audioQualityVerdict({peakDbfs:-3,clippingSamples:0,
    integratedLufs:-16,rmsDbfs:[-20,-21],shortTermMaxLufs:-12,
    durationSec:60,channels:2});
  assert.match(good.verdict,/^Passed/);
  assert.ok(good.reasons.some(r=>/no clipping samples/.test(r)));
  assert.equal(good.plainGainTargets,3);
  assert.equal(good.loudestRmsDbfs,-20);
  const hostile=audioQualityVerdict({peakDbfs:-3,clippingSamples:-5,
    integratedLufs:-16,rmsDbfs:[-1],shortTermMaxLufs:-20,
    durationSec:-4,channels:2.9});
  assert.equal(hostile.clippingSamples,null,'negative count is unknown, not 0');
  assert.equal(hostile.crestFactorDb,null,'RMS above peak: no crest');
  assert.equal(hostile.loudnessRangeDb,null);
  assert.equal(hostile.durationSec,null);
  assert.equal(hostile.channels,2);
  assert.match(hostile.verdict,/^Warning/);
  const silent=audioQualityVerdict({peakDbfs:null,clippingSamples:0,
    integratedLufs:null});
  assert.equal(silent.plainGainTargets,null,'silence: no invented gain');
  assert.equal(silent.headroomDb,null);
  const ex=audioQualityExports({peakDbfs:-3,clippingSamples:0,
    integratedLufs:-16,rmsDbfs:[-20],durationSec:60,channels:2},
    {fileName:'ep\n1.mp3',generatedAt:'2026-12-19T00:00:00Z'});
  assert.match(ex.csv,/plainGainTargets,3/);
  assert.match(ex.txt,/Plain-gain targets: 3 of 3/);
  assert.ok(!ex.txt.includes('ep\n1.mp3'),'txt filename single-line');
  for(const k of ['json','csv','markdown','txt'])assert.ok(ex[k].length>50,k);
});

test('A03 peak: passed reasons, derived sides, fuller exports',()=>{
  const ok=peakAnalysis([{peak:0.5,peakDb:-6.02,rmsDb:-20},
    {peak:0.45,peakDb:-6.94,rmsDb:-21}]);
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/headroom checks passed/.test(r)));
  assert.deepEqual(ok.silentChannels,[]);
  // Missing dB derived from linear; missing linear derived from dB;
  // negative linear and RMS-above-peak are not reported as facts.
  const derived=peakAnalysis([{peak:0.5,rmsDb:-20},
    {peakDb:-6,rmsDb:-3},{peak:-1,peakDb:null,rmsDb:null}]);
  assert.equal(derived.channels[0].peakDb,-6.02);
  assert.ok(Math.abs(derived.channels[1].peakLinear-0.5012)<0.001);
  assert.equal(derived.channels[1].crestFactorDb,null);
  assert.deepEqual(derived.silentChannels,[3]);
  assert.match(derived.verdict,/^Warning/);
  const ex=peakExports([{peak:0.5,peakDb:-6.02,rmsDb:-20}],
    {fileName:'a\n.wav'});
  assert.match(ex.csv,/at_full_scale,overall_peak_dbfs,headroom_db/);
  assert.match(ex.csv,/gain_to_minus3_db,channel_imbalance_db,verdict/);
  assert.match(ex.markdown,/Silent: none/);
  assert.ok(!ex.txt.includes('a\n.wav'));
});

test('A07 normalize: gain/result/direction derived, warning sanitised',()=>{
  const lying=normalizeAnalysis({peakDb:-6,rmsDb:-20,targetDb:-1,
    gainDb:99,resultPeakDb:0,resultRmsDb:0,direction:'down',
    warning:'careful\ninjected line'});
  assert.equal(lying.gainDb,5,'caller gain not trusted');
  assert.equal(lying.resultPeakDb,-1);
  assert.equal(lying.resultRmsDb,-15);
  assert.equal(lying.direction,'up');
  assert.equal(lying.headroomDb,1);
  assert.ok(lying.reasons.every(r=>!r.includes('\n')));
  const silent=normalizeAnalysis({peakDb:-Infinity,silent:false,
    targetDb:-1,gainDb:5});
  assert.equal(silent.silent,true,'measured silence wins over flag');
  assert.equal(silent.gainDb,null);
  assert.equal(silent.headroomDb,null);
  const ex=normalizeExports({peakDb:-6,rmsDb:-20,targetDb:-1},
    {fileName:'a\n.wav'});
  assert.match(ex.csv,/gain_linear,1\.7783/);
  assert.match(ex.csv,/headroom_db,1/);
  assert.match(ex.txt,/Headroom after: 1 dB/);
});

test('A05 silence: recomputed from regions, passed reasons, exports',()=>{
  const sum=silenceSummary([{start:5,end:8}],30);
  const a=silenceAnalysis({...sum,count:99,silencePct:99,speechSec:0},
    {thresholdDb:-45,minSeconds:0.3,durationSec:30});
  assert.equal(a.count,1,'caller count not trusted');
  assert.equal(a.silencePct,10);
  assert.equal(a.speechSec,27);
  assert.equal(a.speechPct,90);
  assert.match(a.verdict,/^Ready/);
  assert.ok(a.reasons.some(r=>/no long leading\/trailing/.test(r)));
  const clean=silenceAnalysis(silenceSummary([],30),
    {thresholdDb:-45,durationSec:30});
  assert.ok(clean.reasons.some(r=>/whole file is above/.test(r)));
  const hostile=silenceAnalysis({regions:[{start:'x',end:5},
    {start:2,end:1}],count:'x'},{durationSec:30,minSeconds:-1});
  assert.equal(hostile.count,0);
  assert.equal(hostile.minSeconds,null);
  const ex=silenceExports(sum,{thresholdDb:-45,minSeconds:0.3,
    durationSec:30,fileName:'a\n.wav'});
  assert.match(ex.csv,/threshold_db,min_seconds,silence_pct,speech_pct,verdict/);
  assert.equal(JSON.parse(ex.json).speechPct,90);
  assert.equal(JSON.parse(ex.json).count,1);
  assert.ok(!ex.txt.includes('a\n.wav'));
});

test('C03 conversion: derived same-format, clamped counts, passed reason',()=>{
  const ready=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:42,
    sameFormat:true,taggedCues:999,losses:['note\nline','note line']});
  assert.equal(ready.sameFormat,false,'derived from formats');
  assert.equal(ready.taggedCues,42,'clamped to cue total');
  assert.equal(ready.lossCount,1,'single-lined + de-duplicated');
  assert.match(ready.verdict,/^Warning/);
  const clean=conversionReportAnalysis({from:'srt',to:'vtt',cueCount:3});
  assert.match(clean.verdict,/^Ready/);
  assert.ok(clean.reasons.some(r=>/no losses/.test(r)));
  const ex=conversionReportExports({from:'vtt',to:'srt',cueCount:10,
    settingsDropped:3},{fileName:'s.vtt'});
  assert.match(ex.csv,/loss_count,0/);
  assert.match(ex.csv,/same_format,false/);
  assert.match(ex.txt,/Settings dropped: 3/);
  assert.ok(!ex.json.includes('SECRET'));
});

test('C06 line length: only over-limit rows count, fuller exports',()=>{
  const a=lineLengthReport({cueCount:2,maxLine:42,long:[
    {index:1,longLines:[10,50],before:1,after:2,oversizeWords:[]},
    {index:2,longLines:[42],before:1,after:1,oversizeWords:[]},
    {index:1,longLines:[99],before:1,after:3,oversizeWords:[]},
    {index:'x\ny',longLines:[60.9],before:0,after:-2,oversizeWords:2}]});
  assert.equal(a.longLineCues,2,'at-limit row and duplicate dropped');
  assert.equal(a.cueCount,2);
  assert.equal(a.worstLineChars,60);
  assert.equal(a.worstOverByChars,18);
  assert.equal(a.rows[1].linesBefore,null);
  assert.equal(a.rows[1].oversizeWords,2);
  const ex=lineLengthExports({cueCount:2,maxLine:42,long:[
    {index:1,longLines:[50],before:1,after:2,oversizeWords:[]}]},
    {fileName:'s\n.srt'});
  assert.match(ex.csv,/worst_line_chars,over_by_chars,limit_chars/);
  assert.match(ex.markdown,/Long-line cues: 1 of 2 \(50%\)/);
  assert.ok(!ex.txt.includes('s\n.srt'));
  assert.ok(!ex.json.includes('SECRET'),'counts/cue numbers only');
});

test('C09 editor: passed reason, span facts, counts only',()=>{
  const ok=cueEditorAnalysis([
    {start:1000,end:3000,text:'SECRET opening'},
    {start:4000,end:6000,text:'second line'}],
    {originalCount:2,format:'srt'});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(ok.reasons.some(r=>/pass invalid\/empty/.test(r)));
  assert.equal(ok.firstStartMs,1000);
  assert.equal(ok.lastEndMs,6000);
  assert.equal(ok.spanSec,5);
  const hostile=cueEditorAnalysis([{start:0,end:2000,text:'hi'}],
    {originalCount:-3,format:'bogus\nfmt'});
  assert.equal(hostile.originalCount,null);
  assert.equal(hostile.netChange,null);
  assert.equal(hostile.format,'unknown');
  const ex=cueEditorExports([{start:0,end:2000,text:'SECRET'}],
    {originalCount:1,fileName:'x.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.csv,/span_sec,2/);
  assert.match(ex.txt,/Span: 2s/);
});

test('C11 merge: totals derived from rows, passed reason, names only',()=>{
  const a=subtitleMergeAnalysis({totalCues:999,dropped:999,
    largestGapMs:999999,files:[
      {name:'a\n.srt',offsetMs:0,cueCount:2,kept:2,dropped:5,
       clampedToZero:9,errors:0,firstStartMs:0,lastEndMs:4000},
      {name:'b.srt',offsetMs:5000,cueCount:1,kept:1,dropped:0,
       clampedToZero:0,errors:0,firstStartMs:5000,lastEndMs:7000}]});
  assert.equal(a.totalCues,3,'derived, not caller total');
  assert.equal(a.dropped,0,'clamped to cues not kept');
  assert.equal(a.clampedToZero,2,'clamped to kept');
  assert.equal(a.files[0].name,'File 1'); // Round 72 pass 67: control-char name dropped whole, positional label
  assert.equal(a.spanSec,7);
  assert.equal(a.largestGapMs,7000,'gap cannot exceed span');
  const clean=subtitleMergeAnalysis({files:[
    {name:'a.srt',cueCount:1,kept:1,firstStartMs:0,lastEndMs:2000},
    {name:'b.srt',cueCount:1,kept:1,firstStartMs:5000,lastEndMs:7000}]});
  assert.match(clean.verdict,/^Ready/);
  assert.ok(clean.reasons.some(r=>/nothing dropped or clamped/.test(r)));
  const ex=subtitleMergeExports({files:[
    {name:'a.srt',cueCount:1,kept:1,firstStartMs:0,lastEndMs:2000}]});
  assert.match(ex.csv,/merged_total_cues,overlaps_after,largest_gap_ms,span_sec,verdict/);
  assert.match(ex.txt,/Merged span: 2s/);
  assert.ok(!ex.json.includes('SECRET'));
});

test('pass 26 catalogue keys referenced, placeholders exact',()=>{
  const audio=read('js/tools/audio.js'),caption=read('js/tools/caption.js');
  const check=(src,catalogue,key,params)=>{
    assert.ok(key in catalogue,`${key} missing from catalogue`);
    assert.ok(src.includes(`t('${key}'`),`${key} not referenced`);
    const declared=[...catalogue[key].matchAll(/\{(\w+)\}/g)]
      .map(m=>m[1]).sort();
    assert.deepEqual(declared,params,key);
  };
  check(audio,AUDIO_MESSAGES_EN,'audio.a03.silentChannels',[]);
  check(audio,AUDIO_MESSAGES_EN,'audio.a05.speechShare',[]);
  check(audio,AUDIO_MESSAGES_EN,'audio.a05.speechShareValue',['pct']);
  check(audio,AUDIO_MESSAGES_EN,'audio.a07.headroomAfter',[]);
  check(audio,AUDIO_MESSAGES_EN,'audio.a12.plainGainTargets',[]);
  check(audio,AUDIO_MESSAGES_EN,'audio.a12.plainGainTargetsValue',
    ['count','total']);
  check(caption,CAPTION_MESSAGES_EN,'caption.c03.lossCount',[]);
  check(caption,CAPTION_MESSAGES_EN,'caption.c06.longLineShare',[]);
  check(caption,CAPTION_MESSAGES_EN,'caption.c06.longLineShareValue',['pct']);
  check(caption,CAPTION_MESSAGES_EN,'caption.c09.editorSpan',[]);
  check(caption,CAPTION_MESSAGES_EN,'caption.c09.editorSpanValue',['seconds']);
  check(caption,CAPTION_MESSAGES_EN,'caption.c11.mergedSpan',[]);
  check(caption,CAPTION_MESSAGES_EN,'caption.c11.mergedSpanValue',['seconds']);
});
