// Round 9 worker D: tool deepening pass 8 (I09/I10/C03/C05/A07/A08/D04/E05).
// Pure logic only — canvas/WebAudio/pdf-lib paths are browser-only and
// labelled as such in the UI; handler integrity pins all 75 tools.
import test from 'node:test';
import assert from 'node:assert/strict';
import {TOOLS,toolsOfStudio} from '../js/lib/registry.js';
import {imageTools,cleanExportPlan,paletteExports} from '../js/tools/image.js';
import {captionTools,convertCues,cpsReport} from '../js/tools/caption.js';
import {audioTools,normalizePlan,trimPlan} from '../js/tools/audio.js';
import {documentTools,extractPlan} from '../js/tools/document.js';
import {deliveryTools,parseExpectedHash,hashComparison}
  from '../js/tools/delivery.js';
import {videoTools} from '../js/tools/video.js';

test('handler integrity still 75 after round 9 deepening',()=>{
  const handlers={video:videoTools,image:imageTools,audio:audioTools,
    caption:captionTools,document:documentTools,delivery:deliveryTools};
  assert.equal(TOOLS.length,75);
  let total=0;
  for(const [studio,map] of Object.entries(handlers)){
    assert.deepEqual(Object.keys(map).sort(),
      toolsOfStudio(studio).map(t=>t.id).sort(),studio);
    total+=Object.keys(map).length;
  }
  assert.equal(total,75);
});

test('I09 clean export plan: scale, background, transparency honesty',()=>{
  const png=cleanExportPlan({width:1000,height:500});
  assert.deepEqual([png.width,png.height],[1000,500]);
  assert.equal(png.background,null);
  assert.equal(png.preservesTransparency,true);
  assert.ok(png.dropped.some(d=>/GPS/.test(d)));
  const jpg=cleanExportPlan({width:1000,height:501,scalePct:50,
    format:'image/jpeg',background:'#000000'});
  assert.deepEqual([jpg.width,jpg.height],[500,251]); // rounds, never 0
  assert.equal(jpg.background,'#000000');
  assert.equal(jpg.preservesTransparency,false);
  assert.equal(cleanExportPlan({width:3,height:3,scalePct:5}).width,1);
  assert.throws(()=>cleanExportPlan({width:0,height:9}),/not readable/);
  assert.throws(()=>cleanExportPlan({width:9,height:9,scalePct:4}),/5% and 200%/);
  assert.throws(()=>cleanExportPlan({width:9,height:9,format:'image/gif'}),
    /JPEG, PNG or WebP/);
  assert.throws(()=>cleanExportPlan({width:9,height:9,background:'red'}),
    /#rrggbb/);
});

test('I10 palette exports: css/txt/json + WCAG text contrast',()=>{
  const exp=paletteExports([{hex:'#000000',percent:60},
    {hex:'#ffffff',percent:40},{hex:'#b93a10',percent:null}]);
  assert.equal(exp.rows[0].recommendedText,'white');
  assert.equal(exp.rows[0].contrastOnWhite,21);
  assert.equal(exp.rows[1].recommendedText,'black');
  assert.equal(exp.rows[1].contrastOnBlack,21);
  assert.ok(exp.rows.every(r=>r.aaOnRecommended));
  assert.match(exp.css,/--colour-1:#000000;/);
  assert.match(exp.txt,/#FFFFFF 40%/);
  assert.equal(exp.json.colours.length,3);
  assert.throws(()=>paletteExports([]),/empty/);
  assert.throws(()=>paletteExports([{hex:'red'}]),/#rrggbb/);
});

test('C03 convert cues: losses named, strip-tags opt-in, no mutation',()=>{
  const cues=[{index:1,id:'intro',start:0,end:1000,text:'<i>Hi</i>',
    settings:'align:start'},
    {index:2,start:2000,end:1500,text:'backwards',settings:''}];
  const toSrt=convertCues(cues,{from:'vtt',to:'srt'});
  assert.equal(toSrt.settingsDropped,1);
  assert.equal(toSrt.idsDropped,1);
  assert.equal(toSrt.invalidRanges,1);
  assert.equal(toSrt.cues[0].settings,'');
  assert.equal(toSrt.cues[0].text,'<i>Hi</i>'); // kept unless asked
  assert.ok(toSrt.losses.some(l=>/NOTE\/STYLE/.test(l)));
  const stripped=convertCues(cues,{from:'vtt',to:'vtt',stripTags:true});
  assert.equal(stripped.cues[0].text,'Hi');
  assert.equal(stripped.sameFormat,true);
  assert.equal(cues[0].text,'<i>Hi</i>'); // input untouched
  const clean=convertCues([{index:1,start:0,end:9,text:'x'}],
    {from:'srt',to:'vtt'});
  assert.deepEqual(clean.losses,[]);
  assert.throws(()=>convertCues([],{from:'ass',to:'srt'}),/srt or vtt/);
});

test('C05 cps report: buckets, short cues, worst, validation',()=>{
  const cues=[
    {index:1,start:0,end:2000,text:'short text'},          // 5 cps
    {index:2,start:2000,end:3000,text:'x'.repeat(25)},     // 25 cps
    {index:3,start:3000,end:3500,text:'y'.repeat(30)},     // 60 cps, short
    {index:4,start:4000,end:4000,text:'zero'}];            // invalid
  const rep=cpsReport(cues,{maxCps:20,minDurationSec:1});
  assert.deepEqual(rep.buckets,{within:1,over:1,wellOver:1,invalid:1});
  assert.equal(rep.tooFast,3);
  assert.deepEqual(rep.shortCues,[3]);
  assert.equal(rep.worst[0].index,3);
  assert.equal(rep.rows[3].cps,null); // infinity serialised honestly
  assert.throws(()=>cpsReport(cues,{maxCps:4}),/5 and 60/);
  assert.throws(()=>cpsReport(cues,{minDurationSec:99}),/0 and 10/);
});

test('A07 normalize plan: gain math, silence, ceiling warnings',()=>{
  const up=normalizePlan({peakDb:-13,rmsDb:-25,targetDb:-1});
  assert.equal(up.gainDb,12);
  assert.ok(Math.abs(up.gain-3.981)<0.001);
  assert.equal(up.resultPeakDb,-1);
  assert.equal(up.resultRmsDb,-13);
  assert.equal(up.direction,'up');
  const down=normalizePlan({peakDb:-0.2,targetDb:-3});
  assert.equal(down.direction,'down');
  assert.equal(down.resultRmsDb,null);
  assert.match(normalizePlan({peakDb:-6,targetDb:0}).warning,/no headroom/);
  assert.match(normalizePlan({peakDb:-30,targetDb:-1}).warning,/noise floor/);
  assert.equal(normalizePlan({peakDb:-Infinity}).silent,true);
  assert.throws(()=>normalizePlan({peakDb:-6,targetDb:1}),/−24 and 0/);
  assert.throws(()=>normalizePlan({peakDb:-6,targetDb:NaN}),/−24 and 0/);
});

test('A08 trim plan: kept/removed, WAV bytes, fade clamp, validation',()=>{
  const p=trimPlan({duration:60,start:10,end:25,channels:2,
    sampleRate:48000,fadeMs:10});
  assert.equal(p.keptSec,15);
  assert.equal(p.removedSec,45);
  assert.equal(p.keptPercent,25);
  assert.equal(p.wavBytes,44+15*48000*2*2);
  assert.equal(p.fadeSec,0.01);
  assert.equal(p.fadeClamped,false);
  const clamped=trimPlan({duration:2,start:0,end:1,fadeMs:5000});
  assert.equal(clamped.fadeSec,0.5);
  assert.equal(clamped.fadeClamped,true);
  assert.equal(trimPlan({duration:10,start:0,end:10.05}).end,10);
  assert.throws(()=>trimPlan({duration:10,start:5,end:5}),/after start/);
  assert.throws(()=>trimPlan({duration:10,start:-1,end:5}),/before 0/);
  assert.throws(()=>trimPlan({duration:10,start:0,end:11}),/within the duration/);
  assert.throws(()=>trimPlan({duration:10,start:0,end:5,fadeMs:-1}),
    /0 and 5000/);
});

test('D04 extract plan: order, duplicates, omitted, caps',()=>{
  const p=extractPlan({ranges:'3, 1-2, 3',total:5});
  assert.deepEqual(p.pages,[3,1,2,3]);
  assert.equal(p.pageCount,4);
  assert.equal(p.uniquePages,3);
  assert.deepEqual(p.duplicatedPages,[3]);
  assert.deepEqual(p.omittedPages,[4,5]);
  assert.equal(extractPlan({ranges:'1-5',total:5}).omittedCount,0);
  assert.throws(()=>extractPlan({ranges:'9',total:5}),/outside 1–5/);
  assert.throws(()=>extractPlan({ranges:'',total:5}),/at least one/);
  assert.throws(()=>extractPlan({ranges:'1-2001',total:3000}),/capped at 2000/);
});

test('E05 expected hash: bare, line, listing match, ambiguity refused',()=>{
  const h='a'.repeat(64),h2='b'.repeat(64);
  assert.equal(parseExpectedHash(h.toUpperCase(),'x.bin').hash,h);
  const line=parseExpectedHash(`${h}  movie.mp4`,'movie.mp4');
  assert.equal(line.hash,h);assert.equal(line.matchedName,'movie.mp4');
  const listing=parseExpectedHash(`${h}  other.bin\n${h2} *dir/movie.mp4`,
    'movie.mp4');
  assert.equal(listing.hash,h2);assert.equal(listing.candidates,2);
  const ambiguous=parseExpectedHash(`${h}  a.bin\n${h2}  b.bin`,'movie.mp4');
  assert.equal(ambiguous.hash,null);
  assert.match(ambiguous.error,/will not guess/);
  const single=parseExpectedHash(`${h}  renamed.bin`,'movie.mp4');
  assert.equal(single.hash,h);assert.match(single.note,/differs/);
  assert.match(parseExpectedHash('c'.repeat(128),'x').error,/SHA-512/);
  assert.match(parseExpectedHash('no hash here','x').error,/64-character/);
  assert.deepEqual(hashComparison(h,h),{match:true,firstDifference:null});
  assert.deepEqual(hashComparison(h,'a'.repeat(10)+'b'+'a'.repeat(53)),
    {match:false,firstDifference:11});
});
