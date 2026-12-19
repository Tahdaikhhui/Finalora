// Round 29 worker C: tool deepening pass 28 (V05/V06/A02/A09/
// A10/C04/C05/I06). Selection basis: oldest-deepened V/A/C/I
// tools (V05/I06 pass 17/18 era, V06 pass 18, A02/A09/A10/C04
// pass 19, C05 pass 21) that still trusted caller-supplied
// totals or accepted hostile facts. Pattern: passed-reasons,
// derived-not-trusted facts (fade overlap/full-level/midpoint
// from geometry+curve, shift dropped = total-kept, reading-
// speed totals/buckets/worst re-derived from per-cue rows),
// hostile-input normalisation (whole dimensions, quality/rate
// ranges, capped counts, deduped sim widths, single-line
// names/labels), fuller JSON/CSV/Markdown/txt of measured
// facts only. Caption cue text and thumbnail title text are
// never exported. No new UI strings, so no catalogue keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {frameExtractAnalysis,frameExtractExports,
  thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/analysis-video.js';
import {waveformWindowAnalysis,waveformWindowExports,
  fadeAnalysis,fadeExports,wavConvertAnalysis,wavConvertExports}
  from '../js/lib/analysis-audio.js';
import {shiftAnalysis,shiftExports,readingSpeedAnalysis,
  readingSpeedExports} from '../js/lib/analysis-caption.js';
import {thumbnailSimAnalysis,thumbnailSimExports}
  from '../js/lib/image-analysis-inspect.js';
import {fadePlan} from '../js/tools/audio.js';
import {cpsReport} from '../js/tools/caption.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V05 frame extract: passed reason, derived facts, hostile quality',()=>{
  const a=frameExtractAnalysis({timestampSec:65,durationSec:120,
    width:1920.4,height:1079.6,fps:25});
  assert.equal(a.width,1920);assert.equal(a.height,1080);
  assert.equal(a.remainingSec,55);
  assert.equal(a.outputRgbaBytes,1920*1080*4);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const beyond=frameExtractAnalysis({timestampSec:130,
    durationSec:120,width:640,height:360});
  assert.equal(beyond.remainingSec,-10);
  assert.ok(!beyond.reasons.some(r=>/^Passed:/.test(r)));
  assert.throws(()=>frameExtractAnalysis({timestampSec:1,width:640,
    height:360,format:'image/jpeg',qualityPct:900}),
    /qualityPct must be between 1 and 100/);
  assert.throws(()=>frameExtractAnalysis({timestampSec:1,width:640,
    height:360,format:'image/jpeg',qualityPct:0}),/qualityPct/);
  // PNG ignores quality (null), as before.
  assert.equal(frameExtractAnalysis({timestampSec:1,width:640,
    height:360,qualityPct:900}).qualityPct,null);
  const ex=frameExtractExports({timestampSec:65,durationSec:120,
    width:1920,height:1080},{fileName:'a\nb.mp4'});
  assert.match(ex.csv,/output_rgba_bytes,8294400/);
  assert.match(ex.csv,/remaining_sec,55/);
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.equal(JSON.parse(ex.json).fileName,'a b.mp4');
});

test('V06 thumbnail: code-point title, badge verdict, no title leak',()=>{
  const a=thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:120,timestampSec:30,title:'Hello world'});
  assert.equal(a.titleWords,2);
  assert.equal(a.visiblePct,100);
  assert.equal(a.barAreaPct,22.2);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  // Astral characters count once, not as two UTF-16 units.
  const emoji=thumbnailGenAnalysis({width:1920,height:1080,
    title:'🎬'.repeat(30)});
  assert.equal(emoji.titleLength,30);
  assert.match(emoji.verdict,/duration-badge zone/);
  const short=thumbnailGenAnalysis({width:1920,height:1080,
    title:'Short title here'});
  assert.match(short.verdict,/^Ready/);
  const ex=thumbnailGenExports({width:1920,height:1080,
    title:'Secret title words'},{fileName:'a\rb.mp4'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('Secret'),'title text must not leak');
  assert.match(ex.csv,/title_words,3/);
  assert.match(ex.csv,/badge_overlap,true/);
  assert.equal(JSON.parse(ex.json).fileName,'a b.mp4');
});

test('A02 waveform window: clamp provenance, hostile rate',()=>{
  const a=waveformWindowAnalysis({durationSec:60,startSec:-5,
    endSec:999,channels:2,sampleRate:48000});
  assert.equal(a.clamped,true);
  assert.equal(a.requestedStartSec,-5);
  assert.equal(a.hiddenChannels,0);
  assert.ok(a.reasons.some(r=>/was clamped/.test(r)));
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  const hostile=waveformWindowAnalysis({durationSec:60,channels:2,
    sampleRate:-48000});
  assert.equal(hostile.sampleRate,null);
  assert.equal(hostile.samplesInWindow,null);
  const frac=waveformWindowAnalysis({durationSec:60,startSec:10.5,
    endSec:20.25,channels:1,sampleRate:44100});
  assert.equal(frac.samplesInWindow,Math.round(9.75*44100));
  const ex=waveformWindowExports({durationSec:60,channels:6},
    {fileName:'a\nb.wav'});
  assert.match(ex.csv,/hidden_channels,4/);
  assert.equal(JSON.parse(ex.json).fileName,'a b.wav');
});

test('A09 fades: overlap/full/midpoint derived, caller cannot falsify',()=>{
  // Hostile caller totals are ignored; geometry + curve decide.
  const a=fadeAnalysis({durationSec:4,fadeInSec:3,fadeOutSec:3,
    overlapSec:0,fullLevelSec:99,midpointGain:1,wavBytes:-5});
  assert.equal(a.overlapSec,2);
  assert.equal(a.fullLevelSec,0);
  assert.equal(a.midpointGain,0.444);
  assert.equal(a.wavBytes,null);
  assert.match(a.verdict,/never full level/);
  // Equivalence with the handler fadePlan still holds exactly.
  for(const input of [{duration:4,fadeIn:3,fadeOut:3,curve:'linear'},
      {duration:2,fadeIn:9,fadeOut:0},
      {duration:60,fadeIn:1,fadeOut:1,curve:'s-curve'},
      {duration:10,fadeIn:6,fadeOut:6,curve:'equal-power'}]){
    const p=fadePlan(input);
    const b=fadeAnalysis({durationSec:input.duration,...p});
    assert.deepEqual([b.fadeInSec,b.fadeOutSec,b.overlapSec,
      b.fullLevelSec,b.midpointGain,b.wavBytes,b.clamped],
      [p.fadeInSec,p.fadeOutSec,p.overlapSec,p.fullLevelSec,
        p.midpointGain,p.wavBytes,p.clamped],
      'analysis must mirror the handler fadePlan');
  }
  const ready=fadeAnalysis({durationSec:60,fadeInSec:1,fadeOutSec:2});
  assert.equal(ready.fullLevelPct,95);
  assert.ok(ready.reasons.some(r=>/^Passed:/.test(r)));
  const ex=fadeExports({durationSec:60,fadeInSec:1,fadeOutSec:2},
    {fileName:'a\nb.mp3'});
  assert.match(ex.csv,/full_level_pct,95/);
  assert.equal(JSON.parse(ex.json).fileName,'a b.mp3');
});

test('A10 WAV convert: upmix warning, hostile bytes, passed reason',()=>{
  const up=wavConvertAnalysis({durationSec:10,sourceRate:44100,
    sourceChannels:1,outputChannels:2,sourceBytes:-100});
  assert.equal(up.upmix,true);
  assert.equal(up.sourceBytes,null);
  assert.equal(up.sizeRatio,null);
  assert.match(up.verdict,/extra channels/);
  const keep=wavConvertAnalysis({durationSec:60,sourceRate:48000.4,
    sourceChannels:2,sourceBytes:1000000});
  assert.equal(keep.sourceRate,48000);
  assert.equal(keep.bytesPerSecond,48000*2*2);
  assert.equal(keep.resampled,false);
  assert.ok(keep.reasons.some(r=>/^Passed:/.test(r)));
  const ex=wavConvertExports({durationSec:60,sourceRate:48000,
    sourceChannels:2},{fileName:'a\nb.m4a'});
  assert.match(ex.csv,/bytes_per_second,192000/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 73 pass 68: control-char name dropped whole
});

test('C04 shift: dropped derived, counts capped, hostile span',()=>{
  const a=shiftAnalysis({offsetMs:-1500,cueCount:3,kept:2,
    dropped:0,clampedToZero:99,overlapsAfter:99,
    firstStartMs:0,lastEndMs:4500,format:'srt\nSECRET'});
  assert.equal(a.dropped,1,'caller dropped=0 cannot hide a lost cue');
  assert.equal(a.clampedToZero,2);
  assert.equal(a.overlapsAfter,1);
  assert.ok(!a.format.includes('\n'));
  assert.ok(!JSON.stringify(a).includes('SECRET'));
  const ready=shiftAnalysis({offsetMs:500,cueCount:3,kept:3,
    firstStartMs:1500,lastEndMs:6500,format:'srt'});
  assert.ok(ready.reasons.some(r=>/^Passed:/.test(r)));
  const inverted=shiftAnalysis({offsetMs:0,cueCount:2,kept:2,
    firstStartMs:9000,lastEndMs:1000});
  assert.equal(inverted.spanSec,null);
  const negative=shiftAnalysis({offsetMs:0,cueCount:2,kept:2,
    firstStartMs:-500,lastEndMs:1000});
  assert.equal(negative.firstStartMs,null);
  const ex=shiftExports({offsetMs:500,cueCount:3,kept:3,format:'vtt'},
    {fileName:'a\nb.vtt'});
  assert.equal(JSON.parse(ex.json).fileName,'a b.vtt');
});

test('C05 reading speed: totals re-derived from rows, no text leak',()=>{
  const cues=[{index:1,start:0,end:2000,text:'SECRET opening line'},
    {index:2,start:2000,end:2500,
     text:'a very long SECRET line nobody reads in half a second'},
    {index:3,start:3000,end:6000,text:'calm line here'}];
  const rep=cpsReport(cues,{maxCps:20,minDurationSec:1});
  // Falsified caller totals must not change the verdict facts.
  const a=readingSpeedAnalysis({...rep,cueCount:999,tooFast:0,
    avgCps:1,buckets:{within:999,over:0,wellOver:0,invalid:0},
    shortCues:[],worst:[{index:1,cps:1}]});
  assert.equal(a.cueCount,3);
  assert.equal(a.tooFast,rep.tooFast);
  assert.equal(a.avgCps,rep.avgCps);
  assert.deepEqual(a.buckets,rep.buckets);
  assert.equal(a.worst[0].index,2);
  const ok=readingSpeedAnalysis(cpsReport(
    [{index:1,start:0,end:3000,text:'short line'}],
    {maxCps:20,minDurationSec:1}));
  assert.ok(ok.reasons.some(r=>/^Passed:/.test(r)));
  // Hostile rows: text fields dropped, bad indexes removed.
  const hostile=readingSpeedAnalysis({maxCps:20,minDurationSec:1,
    rows:[{index:1,startMs:0,endMs:1000,durationSec:1,chars:10,
      cps:10,text:'SECRET'},
      {index:'x',cps:999,text:'SECRET'},
      {index:2.9,startMs:-5,endMs:2000,durationSec:2,chars:-3,
        cps:-1}]});
  assert.equal(hostile.cueCount,2);
  assert.equal(hostile.rows[1].index,2);
  assert.equal(hostile.rows[1].chars,null);
  assert.ok(!JSON.stringify(hostile).includes('SECRET'));
  const ex=readingSpeedExports(rep,{fileName:'a\nb.srt'});
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
  assert.match(ex.txt,/Within: \d+ · Over:/);
  assert.equal(JSON.parse(ex.json).fileName,'a b.srt');
});

test('I06 thumbnail sim: dedupe, hostile label, cap, passed reason',()=>{
  const a=thumbnailSimAnalysis({width:1280,height:720,sizes:[
    {width:360,label:'Desktop\nlarge'},{width:360,label:'dupe'},
    {width:210,label:'Feed'}]});
  assert.equal(a.sizeCount,2);
  assert.equal(a.duplicatesRemoved,1);
  assert.equal(a.sizes[0].label,'Desktop large');
  assert.equal(a.sizes[0].areaPct,7.93);
  assert.ok(a.reasons.some(r=>/duplicate width/.test(r)));
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  assert.throws(()=>thumbnailSimAnalysis({width:1280,height:720,
    sizes:Array.from({length:25},(_,i)=>({width:100+i}))}),
    /at most 24/);
  const ex=thumbnailSimExports({width:1280,height:720,
    sizes:[{width:360,label:'Desktop'}]},{fileName:'a\nb.png'});
  assert.match(ex.csv,/area_pct/);
  assert.match(ex.csv,/source_width/);
  assert.equal(JSON.parse(ex.json).fileName,'a b.png');
});

// Lazy budgets: static-graph method of tests/round28-image-lazy
// (dynamic import() not followed; homepage graph subtracted).
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;
test('round29 budgets: homepage and V/A/C/I lazy extras',()=>{
  const home=new Set(staticGraph('js/app.js'));
  const homeJs=[...home].filter(f=>f.endsWith('.js'))
    .reduce((n,f)=>n+gz(f),0);
  assert.ok(homeJs<=54_000,`homepage JS gz ${homeJs} > 54000`);
  for(const s of ['video','audio','caption','image']){
    const extra=staticGraph(`js/tools/${s}.js`)
      .filter(f=>!home.has(f)).reduce((n,f)=>n+gz(f),0);
    assert.ok(extra<=55_000,`${s} lazy extra gz ${extra} > 55000`);
  }
});
