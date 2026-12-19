// Round 20 pass 19 tool deepening: A02/A09/A10/C04/I10/I13/D09/E04 —
// measured thinnest remaining Audio/Caption/Image/Document/Delivery
// handlers (video off-limits this round; none deepened in passes
// 17/18: A02/A09/A10/C04/I13 had no verdict and no report exports,
// I10 no verdict and no CSV/Markdown, D09 JSON/Markdown only, E04
// SHA256SUMS/JSON only). Pure analysis + JSON/CSV/Markdown/txt exports
// from measured facts only; estimates are labelled and unknowns stay
// null. Geometry/counts mirror the handlers' pure helpers, locked below.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {waveformWindowAnalysis,waveformWindowExports,fadeAnalysis,
  fadeExports,wavConvertAnalysis,wavConvertExports}
  from '../js/lib/analysis-audio.js';
import {shiftAnalysis,shiftExports} from '../js/lib/analysis-caption.js';
import {paletteAnalysis,paletteReportExports,watermarkAnalysis,
  watermarkExports} from '../js/lib/analysis-image.js';
import {textAnalysis,textExports} from '../js/lib/analysis-document.js';
import {hashReportAnalysis,hashReportExports}
  from '../js/lib/analysis-delivery.js';
import {fadePlan} from '../js/tools/audio.js';
import {shiftPlan} from '../js/tools/caption.js';
import {paletteExports,watermarkPlan} from '../js/tools/image.js';
import {hashExports} from '../js/tools/delivery.js';
import {textStats,readabilityStats,topWords} from '../js/lib/text.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('A02 waveform window: full, window, empty, hidden channels',()=>{
  const full=waveformWindowAnalysis({durationSec:60,channels:2,
    sampleRate:48000});
  assert.match(full.verdict,/^Ready — full file/);
  assert.equal(full.windowPct,100);
  assert.equal(full.samplesInWindow,2880000);
  const win=waveformWindowAnalysis({durationSec:60,startSec:10,
    endSec:25,channels:2});
  assert.match(win.verdict,/^Ready — window/);
  assert.equal(win.windowSec,15);
  assert.equal(win.windowPct,25);
  assert.equal(win.samplesInWindow,null,'unknown rate stays null');
  // Handler clamping mirrored: start floored, end capped.
  const clamped=waveformWindowAnalysis({durationSec:60,startSec:-5,
    endSec:999,channels:1});
  assert.equal(clamped.startSec,0);
  assert.equal(clamped.endSec,60);
  assert.equal(clamped.fullFile,true);
  const empty=waveformWindowAnalysis({durationSec:60,startSec:50,
    endSec:40,channels:2});
  assert.match(empty.verdict,/^Failed — empty/);
  const hidden=waveformWindowAnalysis({durationSec:60,channels:6});
  assert.match(hidden.verdict,/not every channel/);
  assert.equal(hidden.shownChannels,2);
  const single=waveformWindowAnalysis({durationSec:60,channels:6,
    shownChannels:1});
  assert.equal(single.shownChannels,1);
  const ex=waveformWindowExports({durationSec:60,startSec:10,endSec:25,
    channels:2},{fileName:'a|b.wav'});
  assert.match(ex.csv,/window_pct,25/);
  assert.match(ex.markdown,/a\\\|b\.wav/);
  assert.match(ex.txt,/peak-per-pixel-column/);
  assert.equal(JSON.parse(ex.json).windowSec,15);
  assert.throws(()=>waveformWindowAnalysis({durationSec:0}),/more than 0/);
  assert.throws(()=>waveformWindowAnalysis({durationSec:9,channels:2,
    shownChannels:3}),/within channels/);
});

test('A09 fades: ready, overlap, none, clamped, equivalence',()=>{
  const ready=fadeAnalysis({durationSec:60,fadeInSec:1,fadeOutSec:2,
    curve:'equal-power',fullLevelSec:57});
  assert.match(ready.verdict,/^Ready/);
  const overlap=fadeAnalysis({durationSec:4,fadeInSec:3,fadeOutSec:3,
    overlapSec:2,fullLevelSec:0,midpointGain:0.5});
  assert.match(overlap.verdict,/never full level/);
  // Round 29: midpoint gain is derived from geometry (0.444 for
  // 3s+3s linear fades over 4s), caller midpointGain cannot falsify.
  assert.ok(overlap.reasons.some(r=>/midpoint gain 0\.444/.test(r)));
  const none=fadeAnalysis({durationSec:60});
  assert.match(none.verdict,/no fades/);
  // Handler fadePlan facts feed the analysis unchanged.
  for(const input of [{duration:4,fadeIn:3,fadeOut:3,curve:'linear'},
      {duration:2,fadeIn:9,fadeOut:0},
      {duration:60,fadeIn:1,fadeOut:1,curve:'s-curve'}]){
    const p=fadePlan(input);
    const a=fadeAnalysis({durationSec:input.duration,...p});
    assert.deepEqual([a.fadeInSec,a.fadeOutSec,a.overlapSec,
      a.fullLevelSec,a.midpointGain,a.wavBytes],
      [p.fadeInSec,p.fadeOutSec,p.overlapSec,p.fullLevelSec,
        p.midpointGain,p.wavBytes],
      'analysis must mirror the handler fadePlan');
  }
  const ex=fadeExports({durationSec:60,fadeInSec:1,fadeOutSec:2},
    {fileName:'a|b.mp3'});
  assert.match(ex.csv,/full_level_sec,57/);
  assert.match(ex.markdown,/a\\\|b\.mp3/);
  assert.match(ex.txt,/not measured here/);
  assert.throws(()=>fadeAnalysis({durationSec:9,curve:'wobbly'}),
    /curve must be/);
});

test('A10 WAV convert: keep, downsample, mono, 24-bit size',()=>{
  const keep=wavConvertAnalysis({durationSec:60,sourceRate:48000,
    sourceChannels:2,sourceBytes:1000000});
  assert.match(keep.verdict,/^Ready — WAV/);
  assert.equal(keep.wavBytes,44+60*48000*2*2);
  assert.equal(keep.nyquistHz,24000);
  const down=wavConvertAnalysis({durationSec:60,sourceRate:48000,
    targetRate:16000,sourceChannels:2});
  assert.match(down.verdict,/downsampling/);
  assert.ok(down.reasons.some(r=>/above 8000 Hz/.test(r)));
  const mono=wavConvertAnalysis({durationSec:10,sourceRate:44100,
    sourceChannels:2,outputChannels:1,bitDepth:24});
  assert.match(mono.verdict,/mixdown/);
  assert.equal(mono.wavBytes,44+441000*1*3);
  const up=wavConvertAnalysis({durationSec:10,sourceRate:22050,
    targetRate:44100,sourceChannels:1});
  assert.match(up.verdict,/upsampled for delivery/);
  assert.equal(up.sizeRatio,null,'unknown source size stays null');
  const ex=wavConvertExports({durationSec:60,sourceRate:48000,
    sourceChannels:2},{fileName:'a|b.m4a'});
  assert.match(ex.csv,/wav_bytes,11520044/);
  assert.match(ex.markdown,/a\\\|b\.m4a/);
  assert.match(ex.txt,/not predicted here/);
  assert.throws(()=>wavConvertAnalysis({durationSec:9,sourceRate:48000,
    bitDepth:8}),/16 or 24/);
});

test('C04 shift: ready, dropped, clamped, zero, equivalence',()=>{
  const cues=[{index:1,start:1000,end:2000,text:'a'},
    {index:2,start:3000,end:4000,text:'b'},
    {index:3,start:5000,end:6000,text:'c'}];
  const p=shiftPlan(cues,-1500);
  const a=shiftAnalysis({offsetMs:p.offsetMs,cueCount:p.cueCount,
    kept:p.kept,dropped:p.dropped,clampedToZero:p.clampedToZero,
    firstStartMs:p.firstStartMs,lastEndMs:p.lastEndMs,
    overlapsAfter:p.overlapsAfter,format:'srt'});
  assert.equal(a.dropped,p.dropped);
  assert.equal(a.clampedToZero,p.clampedToZero);
  assert.equal(a.kept,p.kept);
  assert.match(a.verdict,/dropped|clamped/);
  const ready=shiftAnalysis({offsetMs:500,cueCount:3,kept:3,
    firstStartMs:1500,lastEndMs:6500,format:'srt'});
  assert.match(ready.verdict,/^Ready — shift keeps/);
  assert.equal(ready.spanSec,5);
  const zero=shiftAnalysis({offsetMs:0,cueCount:3,kept:3});
  assert.match(zero.verdict,/zero offset/);
  const gone=shiftAnalysis({offsetMs:-9000,cueCount:3,kept:0,dropped:3});
  assert.match(gone.verdict,/^Failed/);
  const ex=shiftExports({offsetMs:500,cueCount:3,kept:3,format:'vtt'},
    {fileName:'a|b.vtt'});
  assert.match(ex.csv,/kept_pct,100/);
  assert.match(ex.markdown,/a\\\|b\.vtt/);
  assert.match(ex.txt,/cannot fix drift/);
  assert.ok(!ex.json.includes('"a"'),'cue text is not exported');
  assert.throws(()=>shiftAnalysis({offsetMs:0,cueCount:2,kept:3}),
    /between 0 and cueCount/);
});

test('I10 palette: ready, dominant, fewer, equivalence',()=>{
  const exp=paletteExports([{hex:'#000000',percent:60},
    {hex:'#ffffff',percent:40}]);
  const a=paletteAnalysis({colours:exp.rows,requested:8,
    sampledWidth:400,sampledHeight:300});
  assert.match(a.verdict,/dominates/);
  assert.equal(a.dominantHex,'#000000');
  assert.equal(a.dominantPct,60);
  assert.ok(a.reasons.some(r=>/Asked for 8 colours, got 2/.test(r)));
  assert.ok(a.colours.every(r=>r.aaOnRecommended),
    'better of black/white always passes AA');
  const even=paletteAnalysis({colours:paletteExports(
    [{hex:'#112233',percent:25},{hex:'#445566',percent:25},
     {hex:'#778899',percent:25},{hex:'#aabbcc',percent:25}]).rows,
    requested:4});
  assert.match(even.verdict,/^Ready — palette/);
  const ex=paletteReportExports({colours:exp.rows,requested:8},
    {fileName:'a|b.png'});
  assert.match(ex.csv,/name,hex,percent,recommended_text/);
  assert.match(ex.csv,/colour-1,#000000,60,white/);
  assert.match(ex.markdown,/a\\\|b\.png/);
  assert.match(ex.txt,/sampled opaque pixels/);
  assert.equal(JSON.parse(ex.json).colourCount,2);
  assert.throws(()=>paletteAnalysis({colours:[{hex:'red'}]}),/#rrggbb/);
  assert.throws(()=>paletteAnalysis({colours:[]}),/non-empty/);
});

test('I13 watermark: ready, warnings, logo too big, equivalence',()=>{
  const p=watermarkPlan({imgW:2000,imgH:1000,opacity:60,sizePct:5});
  const a=watermarkAnalysis({imgW:2000,imgH:1000,...p});
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.fontPx,p.fontPx);
  assert.equal(a.pad,p.pad);
  const logoPlan=watermarkPlan({imgW:1000,imgH:500,opacity:10,
    sizePct:20,mode:'logo',logoW:800,logoH:800});
  const logo=watermarkAnalysis({imgW:1000,imgH:500,...logoPlan,
    format:'image/jpeg'});
  assert.equal(logo.logo.width,logoPlan.logo.width);
  assert.ok(logo.logoAreaPct>0);
  assert.ok(logo.reasons.some(r=>/flattens transparency/.test(r)));
  const big=watermarkAnalysis({imgW:400,imgH:300,mode:'logo',
    opacityPct:60,sizePct:20,
    logo:{width:800,height:600,exceedsImage:true}});
  assert.match(big.verdict,/^Failed — logo exceeds/);
  const faint=watermarkAnalysis({imgW:800,imgH:600,opacityPct:10,
    sizePct:5,fontPx:40,
    warnings:['Opacity under 20% — watermark may be nearly invisible.']});
  assert.match(faint.verdict,/^Warning/);
  const ex=watermarkExports({imgW:2000,imgH:1000,...p},
    {fileName:'a|b.jpg'});
  assert.match(ex.csv,/font_px,100/);
  assert.match(ex.markdown,/a\\\|b\.jpg/);
  assert.match(ex.txt,/not proof of ownership/);
  assert.throws(()=>watermarkAnalysis({imgW:0,imgH:9,opacityPct:60,
    sizePct:5}),/not readable/);
});

test('D09 text: ready, empty, dense, repetition, equivalence',()=>{
  const prose='The quick brown fox jumps over the lazy dog near the '
    +'river bank. '.repeat(4);
  const a=textAnalysis({statistics:textStats(prose),
    readability:readabilityStats(prose),topWords:topWords(prose)});
  assert.equal(a.words,textStats(prose).words);
  assert.ok(a.readability.readingEase>0);
  const empty=textAnalysis({statistics:textStats(''),
    readability:null,topWords:[]});
  assert.match(empty.verdict,/^Failed — no text/);
  const short=textAnalysis({statistics:textStats('One two three.'),
    readability:readabilityStats('One two three.'),topWords:[]});
  assert.ok(short.reasons.some(r=>/not estimated/.test(r)));
  const dense=textAnalysis({statistics:{words:100,sentences:2,
      paragraphs:1,lines:2,characters:900,charactersNoSpaces:800,
      avgWordLength:8,readingMinutes:0.5,speakingMinutes:0.67},
    readability:{readingEase:20,gradeLevel:16,band:'Very difficult',
      wordsPerSentence:50,syllablesPerWord:1.8},topWords:[]});
  assert.match(dense.verdict,/dense readability/);
  const rep=textAnalysis({statistics:textStats('banana '.repeat(30)),
    readability:null,topWords:topWords('banana '.repeat(30))});
  assert.equal(rep.topWord,'banana');
  assert.ok(rep.topSharePct>=5);
  const ex=textExports({statistics:textStats(prose),
    readability:readabilityStats(prose),topWords:topWords(prose)});
  assert.match(ex.csv,/flesch_reading_ease_estimate,/);
  assert.match(ex.markdown,/Most frequent words/);
  assert.match(ex.txt,/rough guide for English prose/);
  assert.ok(!ex.json.includes('quick brown'),
    'the analysed text itself is not exported');
  assert.throws(()=>textAnalysis({}),/word count/);
});

test('E04 hash report: ready, duplicates, dup names, equivalence',()=>{
  // Round 44 pass 43: fixtures use real 64-hex SHA-256 digests
  // (empty-file hash for the zero-byte row); short placeholder
  // hashes are now inconsistent facts, never Ready.
  const rows=[{name:'a.txt',size:10,sha256:'a'.repeat(64)},
    {name:'b.txt',size:10,sha256:'a'.repeat(64)},
    {name:'c.txt',size:0,
     sha256:'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'}];
  const ex0=hashExports(rows,{sort:'name'});
  const a=hashReportAnalysis(ex0.rows,{sort:ex0.sort,
    duplicates:ex0.duplicates});
  assert.match(a.verdict,/identical content/);
  assert.equal(a.duplicateGroups,1);
  assert.equal(a.duplicateFiles,2);
  assert.deepEqual(a.zeroByteFiles,['c.txt']);
  assert.equal(a.totalBytes,ex0.totalBytes);
  const clean=hashReportAnalysis([{name:'a',size:1,sha256:'a'.repeat(64)},
    {name:'b',size:2,sha256:'b'.repeat(64)}]);
  assert.match(clean.verdict,/^Ready/);
  const dupName=hashReportAnalysis([{name:'a',size:1,sha256:'a'.repeat(64)},
    {name:'a',size:2,sha256:'b'.repeat(64)}]);
  assert.match(dupName.verdict,/duplicate filenames/);
  const ex=hashReportExports(rows,{sort:'name',
    duplicates:ex0.duplicates});
  assert.match(ex.csv,/name,size_bytes,sha256/);
  assert.match(ex.csv,/a\.txt,10,a{64}/);
  assert.match(ex.markdown,/\| a\.txt \| 10 \|/);
  assert.match(ex.txt,/do not prove ownership/);
  assert.equal(JSON.parse(ex.json).fileCount,3);
  assert.throws(()=>hashReportAnalysis([]),/non-empty/);
  assert.throws(()=>hashReportAnalysis([{name:'a',size:-1,sha256:'x'}]),
    /0 or more/);
});

test('handlers wire live verdict panels + 4-format downloads',()=>{
  const slices={
    'js/tools/audio.js':[['A02:','A03:','waveformWindowExports'],
      ['A09:','A10:','fadeExports'],
      ['A10:','A11:','wavConvertExports']],
    'js/tools/caption.js':[['C04:','C05:','shiftExports']],
    // Round 49: image builds in lazy per-group modules (buildIxx).
    'js/tools/image-inspect.js':[['buildI10:','buildI11:','paletteReportExports']],
    'js/tools/image-compose.js':[['buildI13:','buildI14:','watermarkExports']],
    'js/tools/document.js':[['D09:','D10:','textExports']],
    'js/tools/delivery.js':[['E04:','E05:','hashReportExports']]};
  for(const [file,tools] of Object.entries(slices)){
    const code=read(file);
    for(const [from,to,fn] of tools){
      const slice=code.slice(code.indexOf('\n'+from),
        code.indexOf('\n'+to));
      assert.ok(slice.includes(fn),from+' builds '+fn);
      assert.ok(/panel\.box|Verdict|verdict/.test(slice),
        from+' renders a verdict');
      assert.ok(/panel\.downloads|downloadCsv|text-analysis\.csv/
        .test(slice),from+' offers report downloads');
    }
  }
  // Shared panels refresh live where inputs change.
  const audio=read('js/tools/audio.js');
  assert.ok(audio.includes('function reportPanel('),
    'audio defines the shared report panel');
  assert.ok(read('js/tools/caption.js').includes('function reportPanel('),
    'caption defines the shared report panel');
  for(const [file,from,to] of [['js/tools/audio.js','A02:','A03:'],
      ['js/tools/audio.js','A09:','A10:'],
      ['js/tools/audio.js','A10:','A11:'],
      ['js/tools/caption.js','C04:','C05:'],
      ['js/tools/image-compose.js','buildI13:','buildI14:']]){
    const code=read(file);
    const slice=code.slice(code.indexOf('\n'+from),
      code.indexOf('\n'+to));
    assert.ok(slice.includes('panel.show'),
      from+' refreshes the verdict live');
    assert.ok(slice.includes('panel.box')&&
      slice.includes('panel.downloads'),
      from+' renders verdict box + downloads');
  }
});
