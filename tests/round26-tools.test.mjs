// Round 26 pass 25 tool deepening: D07/V02/V04/V12/A06 — measured
// thinnest remaining in their studios: D07 reasons were export-only
// with a trusted capped flag; V02 trusted caller match strings; V04
// had empty passed-reasons, unknown states silently passed and an
// all-N/A set verdict was Passed; V12 exports were thinner than the
// V01 facts they reuse; A06 had empty passed-reasons, unclamped
// correlation and no clipping flag. Measured facts only; D07 never
// includes document text; V04 guidance is Finalora guidance, not
// platform policy; codec/fps are never guessed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {pagePreviewAnalysis,pagePreviewExports}
  from '../js/lib/analysis-document.js';
import {presetComparisonAnalysis,presetComparisonExports,
  specCheckAnalysis,specCheckExports,videoReportExports}
  from '../js/lib/analysis-video.js';
import {channelReportAnalysis,channelReportExports}
  from '../js/lib/analysis-audio.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('D07 preview: derived capped, rotation/canvas, hostile facts',()=>{
  const a=pagePreviewAnalysis({page:2,total:5,pageWidthPt:595,
    pageHeightPt:842,requestedScale:1.4,scale:1.4,widthPx:833,
    heightPx:1178,dpi:101,rotation:90,canvasWidthPx:833,
    canvasHeightPx:1179});
  assert.equal(a.capped,false);
  assert.equal(a.rotationDeg,90);
  assert.equal(a.pagesAfter,3);
  assert.equal(a.renderRgbaBytes,833*1178*4);
  assert.ok(a.reasons.some(r=>/used in full/.test(r)));
  assert.ok(a.reasons.some(r=>/Actual canvas is 833x1179/.test(r)));
  // Capped is derived: lying flag in either direction cannot hide it.
  const capped=pagePreviewAnalysis({page:1,total:1,pageWidthPt:2000,
    pageHeightPt:2000,requestedScale:4,scale:2,widthPx:4000,
    heightPx:4000,dpi:144,capped:false});
  assert.equal(capped.capped,true);
  assert.match(capped.verdict,/capped/);
  const ex=pagePreviewExports({page:1,total:1,pageWidthPt:612,
    pageHeightPt:792,scale:1,widthPx:612,heightPx:792,dpi:72},
    {fileName:'a\nb.pdf',generatedAt:'2026-12-19T00:00:00Z'});
  assert.match(ex.csv,/orientation,portrait/);
  assert.match(ex.csv,/render_rgba_bytes,1938816/);
  assert.ok(!ex.txt.includes('a\nb.pdf'),'txt filename single-line');
  assert.match(ex.txt,/no document text content/);
  assert.equal(JSON.parse(ex.json).namedSize,'Letter');
  for(const bad of [{scale:-1},{dpi:0},{widthPx:0},{heightPx:-2}])
    assert.throws(()=>pagePreviewAnalysis({page:1,total:1,
      pageWidthPt:612,pageHeightPt:792,scale:1,widthPx:612,
      heightPx:792,dpi:72,...bad}),/positive|finite/);
  assert.equal(pagePreviewAnalysis({page:1,total:1,pageWidthPt:612,
    pageHeightPt:792,requestedScale:'__proto__',scale:1,widthPx:612,
    heightPx:792,dpi:72}).requestedScale,null);
  // Non-right-angle rotation is not reported as a measured fact.
  assert.equal(pagePreviewAnalysis({page:1,total:1,pageWidthPt:612,
    pageHeightPt:792,scale:1,widthPx:612,heightPx:792,dpi:72,
    rotation:45}).rotationDeg,null);
});

test('V02 presets: match derived, hostile geometry normalised',()=>{
  const lying=presetComparisonAnalysis([
    {preset:'Vertical\n1080',width:1080,height:1920,scale:0.5625,
     padX:-4,padY:656.4,fillRetainedPercent:150,verdict:'Exact match'}],
    {width:1920.4,height:1080});
  assert.equal(lying.width,1920,'fractional source normalised');
  assert.equal(lying.rows[0].match,'Different aspect',
    'caller Exact match cannot manufacture a pass');
  assert.equal(lying.rows[0].preset,'Vertical 1080');
  assert.equal(lying.rows[0].padX,0);
  assert.equal(lying.rows[0].fillRetainedPercent,100,'clamped to 100');
  assert.match(lying.verdict,/^Warning/);
  assert.ok(lying.reasons.some(r=>/Recommended Vertical 1080/.test(r)));
  const ex=presetComparisonExports([
    {preset:'1080p landscape',width:1920,height:1080,scale:1,
     fitW:1920,fitH:1080,fillCropW:1920,fillCropH:1080,
     fillRetainedPercent:100,verdict:'Different aspect'}],
    {width:1920,height:1080,fileName:'a\nb.mp4'});
  assert.match(ex.analysis.verdict,/^Passed/,'geometry-derived exact');
  assert.match(ex.csv,/fill_crop,fill_retained_pct,match,recommended/);
  assert.match(ex.csv,/1920x1080,100,Exact match,true/);
  assert.match(ex.txt,/Presets: 1 · exact 1/);
  assert.ok(!ex.txt.includes('a\nb.mp4'));
  assert.match(ex.txt,/not platform policy/);
});

test('V04 spec: unknown/N/A states, passed reasons, measured meta',()=>{
  const ok=specCheckAnalysis([['A','Passed','x'],
    ['B','Not applicable','y']],
    {width:1080,height:1920,sizeBytes:12_000_000,durationSec:60});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/All 1 applicable Finalora guidance/.test(r)));
  assert.equal(ok.orientation,'Portrait');
  assert.equal(ok.averageBitrateMbps,1.6);
  const na=specCheckAnalysis([['A','Not applicable','x']]);
  assert.match(na.verdict,/^Not tested/);
  assert.equal(na.passRatePct,null);
  const hostile=specCheckExports([
    ['A\ncheck','__proto__','detail\nline'],['B','Passed','ok']],
    {width:-1920,height:1080.6,sizeBytes:-5,durationSec:-1},
    {fileName:'v\n.mp4',guidance:'Finalora guidance v1.0\ninjected'});
  assert.equal(hostile.analysis.unknownStates,1);
  assert.match(hostile.analysis.verdict,/^Warning/);
  assert.equal(hostile.analysis.width,null,'negative width not reported');
  assert.equal(hostile.analysis.height,1081);
  assert.equal(hostile.analysis.averageBitrateMbps,null);
  assert.equal({}.polluted,undefined);
  assert.ok(!hostile.txt.includes('detail\nline'));
  assert.ok(!hostile.txt.includes('v\n.mp4'));
  assert.match(hostile.csv,/check,state,detail,width,height/);
  assert.match(hostile.txt,/Finalora guidance only, not a platform policy/);
  assert.match(hostile.txt,/Measured:/);
});

test('V12 report: fuller measured exports, hostile guidance/name',()=>{
  const ex=videoReportExports({fileName:'ep\n1.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60,
    lastModified:1766000000000},
    {generatedAt:'2026-12-19T00:00:00Z',
     presetGuidance:'Finalora guidance v1.0\ninjected'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.equal(ex.analysis.evenDimensions,true);
  assert.match(ex.csv,/last_modified,1766000000000/);
  assert.match(ex.csv,/even_dimensions,true/);
  assert.match(ex.txt,/Type: video\/mp4 · Size: 12000000 bytes/);
  assert.match(ex.txt,/Last modified: 2025-/);
  assert.match(ex.txt,/Finalora guidance, not platform policy/);
  assert.ok(!ex.txt.includes('ep\n1.mp4'));
  assert.ok(!ex.txt.includes('v1.0\ninjected'));
  const odd=videoReportExports({fileName:'x.webm',width:1919,
    height:1079,sizeBytes:100,durationSec:null});
  assert.equal(odd.analysis.evenDimensions,false);
  assert.equal(odd.analysis.averageBitrateMbps,null,'never invented');
  assert.match(odd.txt,/not guessed/);
});

test('A06 channels: passed reasons, clipping, correlation hostile',()=>{
  const ok=channelReportAnalysis({
    perChannel:[{peakDb:-6,rmsDb:-20,dcOffset:0.001,zeroCrossingRate:900},
                {peakDb:-6.5,rmsDb:-21,dcOffset:-0.002,zeroCrossingRate:880}],
    correlation:0.8,
    stereo:{midRmsDb:-20.5,sideRmsDb:-26,widthDb:99,monoPeakDb:-7}});
  assert.match(ok.verdict,/^Passed/);
  assert.ok(ok.reasons.some(r=>/sanity checks passed/.test(r)));
  assert.equal(ok.stereo.widthDb,-5.5,'width derived side-mid, not trusted');
  assert.equal(ok.channels[0].crestFactorDb,14);
  assert.equal(ok.minHeadroomDb,6);
  const hostile=channelReportExports({
    perChannel:[{peakDb:3,rmsDb:-10,dcOffset:0,zeroCrossingRate:-50},
                {peakDb:null,rmsDb:null,dcOffset:0,zeroCrossingRate:0}],
    correlation:2.5,stereo:null},{fileName:'a\n.wav'});
  assert.equal(hostile.analysis.correlation,null,
    'correlation undefined against a silent channel');
  assert.deepEqual(hostile.analysis.clippingChannels,[1]);
  assert.equal(hostile.analysis.channels[0].zeroCrossingRate,0);
  assert.match(hostile.analysis.verdict,/^Warning/);
  assert.ok(hostile.analysis.reasons.some(r=>/full-scale\/clipping/.test(r)));
  assert.match(hostile.csv,/headroom_db,crest_factor_db/);
  assert.match(hostile.csv,/correlation,balance_db,stereo_width_db/);
  assert.match(hostile.txt,/Channel 1: peak 3 dBFS/);
  assert.ok(!hostile.txt.includes('a\n.wav'));
  const clamped=channelReportAnalysis({
    perChannel:[{peakDb:-6,rmsDb:-20},{peakDb:-6,rmsDb:-20}],
    correlation:2.5});
  assert.equal(clamped.correlation,1,'correlation clamped to [-1,1]');
});

test('round26 wiring: live reasons + new labels catalogued',()=>{
  const doc=read('js/tools/document.js'),video=read('js/tools/video.js'),
    audio=read('js/tools/audio.js');
  assert.match(doc,/reasonsBox\.replaceChildren\(el\('h3',\{\},t\('document\.d07\.reasonsHeading'\)\)/);
  assert.match(doc,/rotation:page\.rotate,canvasWidthPx:c\.width/);
  assert.match(read('js/lib/i18n-document.js'),
    /'document\.d07\.reasonsHeading':'Preview notes'/);
  // V04 orientation-aware applicability + V12 live megapixels row
  // reuse existing catalogued labels (video budget is thin).
  assert.match(video,/const hi=\(video\.videoWidth>=1920/);
  assert.match(video,/Math\.abs\(ratio-9\/16\)<0\.02\|\|Math\.abs\(ratio-1\)<0\.02\?'Not applicable':'Warning'/);
  assert.match(video,/\[t\('video\.v01\.megapixels'\),t\('video\.v01\.mpValue',\{value:String\(a\.megapixels/);
  assert.match(audio,/t\('audio\.a06\.correlationUndefined'\)/);
  assert.match(audio,/t\('audio\.a06\.loudestPeakValue',\{peak:fmtDb\(a\.loudestPeakDb\)/);
  const audioCat=read('js/lib/i18n-audio.js');
  assert.match(audioCat,/'audio\.a06\.correlationUndefined':/);
  assert.match(audioCat,/'audio\.a06\.loudestPeak':'Loudest peak \/ headroom'/);
  assert.match(audioCat,/'audio\.a06\.loudestPeakValue':'\{peak\} \/ \{headroom\} dB'/);
});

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

test('round26 budgets: affected studio lazy extras stay ≤55,000 gz',()=>{
  const homeJs=staticGraph('js/app.js');
  for(const studio of ['video','audio','document']){
    const extra=staticGraph(`js/tools/${studio}.js`)
      .filter(f=>!homeJs.includes(f));
    const total=extra.reduce((a,f)=>a+gz(f),0);
    assert.ok(total<=55_000,
      `${studio} lazy extra gz ${total} > 55000 budget`);
  }
});
