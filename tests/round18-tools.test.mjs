// Round 18 pass 17 tool deepening: V05/V07/I06/I12/D01/D03/D07 —
// measured thinnest remaining Video/Image/Document handlers (no verdict
// and/or a single export format after passes 5-16). Pure analysis +
// JSON/CSV/Markdown/txt exports from measured facts only; plans and
// approximations are labelled as such and unknowns stay null.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {frameExtractAnalysis,frameExtractExports,contactSheetAnalysis,
  contactSheetExports,thumbnailSimAnalysis,thumbnailSimExports,
  rotateAnalysis,rotateExports,pdfMetadataAnalysis,pdfMetadataExports,
  splitAnalysis,splitExports,pagePreviewAnalysis,pagePreviewExports}
  from '../js/lib/tool-analysis.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('V05 frame extract: ready, beyond, near end, upscale, unknown dur',()=>{
  const ready=frameExtractAnalysis({timestampSec:65,durationSec:120,
    width:1920,height:1080,fps:25});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.pctThrough,54.2);
  assert.equal(ready.approxFrameIndex,1625);
  assert.equal(ready.stepSec,0.04);
  assert.equal(ready.outputWidth,1920);
  const beyond=frameExtractAnalysis({timestampSec:130,durationSec:120,
    width:640,height:360});
  assert.match(beyond.verdict,/^Failed — timestamp is beyond/);
  assert.equal(beyond.beyondDuration,true);
  const near=frameExtractAnalysis({timestampSec:119.95,durationSec:120,
    width:640,height:360});
  assert.match(near.verdict,/^Warning — timestamp is at the very end/);
  const up=frameExtractAnalysis({timestampSec:1,durationSec:10,
    width:640,height:360,scalePct:150,format:'image/jpeg',qualityPct:50});
  assert.match(up.verdict,/upscaling/);
  assert.equal(up.outputWidth,960);
  assert.ok(up.reasons.some(r=>/JPEG quality 50% is low/.test(r)));
  const unknown=frameExtractAnalysis({timestampSec:1,width:640,height:360});
  assert.equal(unknown.pctThrough,null);
  assert.equal(unknown.durationSec,null);
  assert.ok(unknown.reasons.some(r=>/does not declare a duration/.test(r)));
  const ex=frameExtractExports({timestampSec:65,durationSec:120,
    width:1920,height:1080},{fileName:'a|b.mp4'});
  assert.match(ex.csv,/approx_frame_index,1950/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/seeking is approximate/);
  assert.equal(JSON.parse(ex.json).pctThrough,54.2);
  assert.throws(()=>frameExtractAnalysis({timestampSec:-1,width:9,height:9}),
    /0 or more/);
  assert.throws(()=>frameExtractAnalysis({timestampSec:1,width:9,height:9,
    scalePct:500}),/between 5 and 200/);
});

test('V07 contact sheet: ready, narrow, many, too large, portrait cap',()=>{
  const ready=contactSheetAnalysis({durationSec:120,count:12,cols:4,
    width:1920,height:1080});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.rows,3);
  assert.equal(ready.sheetWidth,1280);
  assert.equal(ready.intervalSec,10);
  assert.equal(ready.times[0],5);
  assert.equal(ready.times[11],115);
  const narrow=contactSheetAnalysis({durationSec:120,count:6,
    startPct:40,endPct:60,width:1920,height:1080});
  assert.match(narrow.verdict,/narrow sampling window/);
  assert.equal(narrow.coveragePct,20);
  const many=contactSheetAnalysis({durationSec:600,count:48,cols:8,
    width:1920,height:1080});
  assert.match(many.verdict,/many seeks/);
  const huge=contactSheetAnalysis({durationSec:60,count:60,cols:8,
    width:720,height:1920});
  assert.equal(huge.cellHeight,640);
  assert.ok(huge.reasons.some(r=>/640px cell-height cap/.test(r)));
  const ex=contactSheetExports({durationSec:120,count:4,cols:2,
    width:1920,height:1080});
  assert.match(ex.csv,/frame,timestamp_sec,pct_of_video/);
  assert.match(ex.csv,/1,15,12\.5/);
  assert.match(ex.txt,/centres of equal slices/);
  assert.equal(JSON.parse(ex.json).count,4);
  assert.throws(()=>contactSheetAnalysis({durationSec:0,count:4,
    width:9,height:9}),/more than 0/);
  assert.throws(()=>contactSheetAnalysis({durationSec:10,count:4,
    startPct:90,endPct:10,width:9,height:9}),/sampling window/i);
});

test('I06 thumbnail sim: downscale, upscale, extreme aspect',()=>{
  const sizes=[{width:360,label:'Desktop large'},
    {width:84,label:'Tiny / sidebar'}];
  const ready=thumbnailSimAnalysis({width:1280,height:720,sizes});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.sizes[0].height,203);
  assert.equal(ready.sizes[1].scalePct,6.6);
  assert.equal(ready.smallestWidth,84);
  assert.ok(ready.reasons.some(r=>/unlikely to stay readable/.test(r)));
  const up=thumbnailSimAnalysis({width:320,height:240,sizes});
  assert.match(up.verdict,/upscales the source/);
  assert.equal(up.anyUpscale,true);
  const wide=thumbnailSimAnalysis({width:3000,height:1000,sizes});
  assert.match(wide.verdict,/extreme aspect/);
  const ex=thumbnailSimExports({width:1280,height:720,sizes},
    {fileName:'thumb|v2.png'});
  assert.match(ex.csv,/label,width,height,scale_pct/);
  assert.match(ex.markdown,/thumb\\\|v2\.png/);
  assert.match(ex.txt,/human judgement/);
  assert.equal(JSON.parse(ex.json).largestWidth,360);
  assert.throws(()=>thumbnailSimAnalysis({width:9,height:9,sizes:[]}),
    /non-empty/);
  assert.throws(()=>thumbnailSimAnalysis({width:9,height:9,
    sizes:[{width:8}]}),/between 16 and 4096/);
});

test('I12 rotate: right angle, corners, flips, too large',()=>{
  const right=rotateAnalysis({width:100,height:50,degrees:90});
  assert.match(right.verdict,/^Ready — lossless right-angle/);
  assert.equal(right.outputWidth,50);
  assert.equal(right.outputHeight,100);
  assert.equal(right.cornerPct,0);
  const diag=rotateAnalysis({width:100,height:50,degrees:45,
    format:'image/jpeg'});
  assert.match(diag.verdict,/transparent corners/);
  assert.equal(diag.outputWidth,107);
  assert.ok(diag.cornerPct>50);
  assert.ok(diag.reasons.some(r=>/fills white/.test(r)));
  const both=rotateAnalysis({width:100,height:50,degrees:0,
    flipH:true,flipV:true});
  assert.ok(both.reasons.some(r=>/equals a 180-degree/.test(r)));
  const neg=rotateAnalysis({width:100,height:50,degrees:-90});
  assert.equal(neg.degrees,270);
  const huge=rotateAnalysis({width:9000,height:9000,degrees:45});
  assert.match(huge.verdict,/^Failed — output exceeds/);
  const ex=rotateExports({width:100,height:50,degrees:45});
  assert.match(ex.csv,/corner_pct,/);
  assert.match(ex.txt,/resamples pixels/);
  assert.equal(JSON.parse(ex.json).rightAngle,false);
  assert.throws(()=>rotateAnalysis({width:0,height:9}),/positive/);
});

test('D01 metadata: complete, missing title, mixed sizes, zero pages',()=>{
  const full=pdfMetadataAnalysis({pages:10,sizeBytes:100000,title:'T',
    author:'A',subject:'S',keywords:'k',distinctSizeCount:1,
    scannedPages:10});
  assert.match(full.verdict,/^Passed — metadata complete/);
  assert.equal(full.completenessPct,100);
  assert.equal(full.bytesPerPage,10000);
  const bare=pdfMetadataAnalysis({pages:3,sizeBytes:9000});
  assert.match(bare.verdict,/no title metadata/);
  assert.deepEqual(bare.missingFields,
    ['title','author','subject','keywords']);
  const mixed=pdfMetadataAnalysis({pages:3000,title:'T',author:'A',
    subject:'S',keywords:'k',distinctSizeCount:3,scannedPages:2000});
  assert.match(mixed.verdict,/mixed page sizes/);
  assert.ok(mixed.reasons.some(r=>/first 2000 of 3000/.test(r)));
  const zero=pdfMetadataAnalysis({pages:0,title:'T'});
  assert.match(zero.verdict,/^Failed/);
  const ex=pdfMetadataExports({pages:3,sizeBytes:9000,title:'a|b'});
  assert.match(ex.csv,/completeness_pct,25/);
  assert.match(ex.txt,/XMP metadata/);
  assert.equal(JSON.parse(ex.json).title,'a|b');
});

test('D03 split: full coverage, duplicates, uncovered, many parts',()=>{
  const ready=splitAnalysis({mode:'every',total:6,
    parts:[{from:1,to:3},{from:4,to:6}]});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.coveragePct,100);
  assert.equal(ready.parts[0].label,'pages-1-3');
  const dup=splitAnalysis({total:6,parts:[{from:1,to:3},{from:3,to:6}]});
  assert.match(dup.verdict,/duplicated across parts/);
  assert.deepEqual(dup.duplicatedPages,[3]);
  const gap=splitAnalysis({total:6,parts:[{from:1,to:2}]});
  assert.match(gap.verdict,/some pages are not included/);
  assert.equal(gap.uncoveredPages,4);
  const many=splitAnalysis({mode:'single',total:150,
    parts:Array.from({length:150},(_,i)=>({from:i+1,to:i+1}))});
  assert.match(many.verdict,/very many output files/);
  const ex=splitExports({total:6,parts:[{from:1,to:3},{from:4,to:6}]});
  assert.match(ex.csv,/part,label,from,to,pages/);
  assert.match(ex.csv,/1,pages-1-3,1,3,3/);
  assert.match(ex.txt,/encrypted or signed/);
  assert.equal(JSON.parse(ex.json).partCount,2);
  assert.throws(()=>splitAnalysis({total:6,parts:[{from:5,to:9}]}),
    /1 <= from/);
  assert.throws(()=>splitAnalysis({total:6,parts:[]}),/non-empty/);
});

test('D07 page preview: ready, capped, low dpi, custom size',()=>{
  const ready=pagePreviewAnalysis({page:2,total:5,pageWidthPt:595,
    pageHeightPt:842,requestedScale:1.4,scale:1.4,widthPx:833,
    heightPx:1178,dpi:101});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.namedSize,'A4');
  assert.equal(ready.widthMm,209.9);
  assert.equal(ready.orientation,'portrait');
  const capped=pagePreviewAnalysis({page:1,total:1,pageWidthPt:2000,
    pageHeightPt:2000,requestedScale:4,scale:2.9,widthPx:5800,
    heightPx:5800,dpi:209,capped:true});
  assert.match(capped.verdict,/scale was capped/);
  const low=pagePreviewAnalysis({page:1,total:1,pageWidthPt:612,
    pageHeightPt:792,scale:0.7,widthPx:428,heightPx:554,dpi:50});
  assert.match(low.verdict,/below 72 DPI/);
  assert.equal(low.namedSize,'Letter');
  const custom=pagePreviewAnalysis({page:1,total:1,pageWidthPt:500,
    pageHeightPt:500,scale:1,widthPx:500,heightPx:500,dpi:72});
  assert.equal(custom.namedSize,'Custom / unrecognised');
  assert.ok(custom.reasons.some(r=>/does not match a standard/.test(r)));
  const ex=pagePreviewExports({page:2,total:5,pageWidthPt:595,
    pageHeightPt:842,scale:1.4,widthPx:833,heightPx:1178,dpi:101});
  assert.match(ex.csv,/named_size,A4/);
  assert.match(ex.txt,/scripts are not executed/);
  assert.equal(JSON.parse(ex.json).dpi,101);
  assert.throws(()=>pagePreviewAnalysis({page:9,total:5,pageWidthPt:595,
    pageHeightPt:842,scale:1,widthPx:595,heightPx:842,dpi:72}),
    /between 1 and 5/);
});

test('round18 wiring: verdicts + 4-format exports reach the handlers',()=>{
  const video=read('js/tools/video.js')+read('js/lib/i18n-video.js'),image=read('js/tools/image.js')+['encode','geometry','inspect','compose'].map(g=>read(`js/tools/image-${g}.js`)).join('')+read('js/lib/i18n-image.js') /* Round 49 group modules */,
    doc=read('js/tools/document.js')+read('js/lib/i18n-document.js');
  for(const needle of ['frameExtractExports','contactSheetExports',
      'buildFrame','buildSheet','showFrame','showSheet',
      "t('video.v05.downloadFramePlan'","t('video.v07.downloadSheetPlan'"])
    assert.ok(video.includes(needle),'video missing '+needle);
  for(const needle of ['thumbnailSimExports','rotateExports',
      'buildSim','buildRotate','showSim',
      "t('image.i06.downloadSimPlan'","t('image.i12.downloadRotatePlan'"])
    assert.ok(image.includes(needle),'image missing '+needle);
  for(const needle of ['pdfMetadataExports','splitExports',
      'pagePreviewExports','buildMeta','buildSplit','buildPreview',
      'showMeta',"Download metadata report ({format})",
      "Download split plan ({format})","Download preview report ({format})"])
    assert.ok(doc.includes(needle),'document missing '+needle);
  // Analysis stays in per-studio modules (lazy graphs), not the barrel.
  for(const src of [video,image,doc])
    assert.ok(!src.includes("from '../lib/tool-analysis.js'"),
      'tool imports barrel');
});
