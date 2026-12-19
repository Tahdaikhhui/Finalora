// Round 8 worker D: video + document tool deepening (V05/V06/V07/V11,
// D03/D06). Pure logic only — canvas/seek/pdf-lib paths are browser-only
// and labelled as such in the UI; handler integrity pins all 75 tools.
import test from 'node:test';
import assert from 'node:assert/strict';
import {TOOLS,toolsOfStudio} from '../js/lib/registry.js';
import {videoTools,frameStepSeconds,stepTimestamp,scaledFrameSize,
  formatTimestampTenths,thumbnailLayout,contactSheetTimes,
  contactSheetLabel,requiredBitrateMbps} from '../js/tools/video.js';
import {documentTools,splitPlan,imagePageLayout,PDF_PAGE_SIZES}
  from '../js/tools/document.js';
import {imageTools} from '../js/tools/image.js';
import {audioTools} from '../js/tools/audio.js';
import {captionTools} from '../js/tools/caption.js';
import {deliveryTools} from '../js/tools/delivery.js';

test('handler integrity still 75 after round 8 deepening',()=>{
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

test('V05 frame stepping: step size, clamping, validation',()=>{
  assert.equal(frameStepSeconds(30),1/30);
  assert.equal(frameStepSeconds('24'),1/24);
  assert.throws(()=>frameStepSeconds(0),/1 and 240/);
  assert.throws(()=>frameStepSeconds(1000),/1 and 240/);
  assert.throws(()=>frameStepSeconds('x'),/1 and 240/);
  assert.equal(stepTimestamp(10,1/30,60),10.033);
  assert.equal(stepTimestamp(10,-1,60),9);
  assert.equal(stepTimestamp(0.01,-1,60),0); // clamps at start
  assert.equal(stepTimestamp(59.99,1,60),59.999); // clamps before end
  assert.equal(stepTimestamp(5,1,Infinity),6); // unknown duration: no upper clamp
  assert.throws(()=>stepTimestamp(-1,1,60),/0 or more/);
  assert.throws(()=>stepTimestamp(1,NaN,60),/number of seconds/);
});

test('V05 scaled frame size + timestamp format',()=>{
  assert.deepEqual(scaledFrameSize(1920,1080,100),
    {width:1920,height:1080,scalePct:100});
  assert.deepEqual(scaledFrameSize(1920,1080,50),
    {width:960,height:540,scalePct:50});
  assert.equal(scaledFrameSize(3,3,5).width,1); // never zero
  assert.throws(()=>scaledFrameSize(1920,1080,4),/5% and 200%/);
  assert.throws(()=>scaledFrameSize(1920,1080,201),/5% and 200%/);
  assert.throws(()=>scaledFrameSize(0,1080,100),/not readable/);
  assert.equal(formatTimestampTenths(0),'0:00.0');
  assert.equal(formatTimestampTenths(65.04),'1:05.0');
  assert.equal(formatTimestampTenths(600),'10:00.0');
  assert.equal(formatTimestampTenths(-1),'—');
  assert.equal(formatTimestampTenths(NaN),'—');
});

test('V06 thumbnail layout: positions, safe area, clamps',()=>{
  const bottom=thumbnailLayout({});
  assert.equal(bottom.width,1280);assert.equal(bottom.height,720);
  assert.equal(bottom.barY+bottom.barH,720);
  assert.deepEqual(bottom.safe,{x:64,y:36,width:1152,height:648});
  assert.ok(bottom.badgeZone.x+bottom.badgeZone.width<=1280);
  assert.equal(thumbnailLayout({position:'top'}).barY,0);
  const centre=thumbnailLayout({position:'center'});
  assert.equal(centre.barY+centre.barH/2,360);
  assert.equal(thumbnailLayout({textScale:99}).baseFont,
    Math.round(64*1.6)); // clamped
  assert.equal(thumbnailLayout({barOpacity:5}).barOpacity,0.9);
  assert.equal(thumbnailLayout({barOpacity:0}).barOpacity,0);
  assert.throws(()=>thumbnailLayout({position:'left'}),/bottom, top or center/);
});

test('V07 contact sheet times: window sampling + validation',()=>{
  assert.deepEqual(contactSheetTimes({duration:100,count:4}),
    [12.5,37.5,62.5,87.5]);
  assert.deepEqual(contactSheetTimes({duration:100,count:2,
    startPct:10,endPct:90}),[30,70]);
  assert.throws(()=>contactSheetTimes({duration:0,count:4}),/readable duration/);
  assert.throws(()=>contactSheetTimes({duration:100,count:1}),/2 and 60/);
  assert.throws(()=>contactSheetTimes({duration:100,count:61}),/2 and 60/);
  assert.throws(()=>contactSheetTimes({duration:100,count:4,
    startPct:90,endPct:10}),/start % < end %/);
  assert.throws(()=>contactSheetTimes({duration:100,count:4,
    startPct:-1}),/start % < end %/);
  assert.equal(contactSheetLabel(2,65,'index-timestamp'),'#3 · 1:05.0');
  assert.equal(contactSheetLabel(0,65,'timestamp'),'1:05.0');
  assert.equal(contactSheetLabel(0,65,'none'),'');
  assert.throws(()=>contactSheetLabel(0,65,'bogus'),/Label mode/);
});

test('V11 required bitrate: reverse estimate + audio-over-target',()=>{
  const r=requiredBitrateMbps({targetBytes:500e6,durationSec:600,
    audioKbps:192});
  assert.ok(Math.abs(r.totalMbps-6.667)<0.001);
  assert.ok(Math.abs(r.videoMbps-(6.667-0.192))<0.001);
  assert.equal(r.audioExceedsTarget,false);
  const over=requiredBitrateMbps({targetBytes:1e6,durationSec:600,
    audioKbps:192});
  assert.equal(over.audioExceedsTarget,true);
  assert.equal(over.videoMbps,0); // never negative
  assert.throws(()=>requiredBitrateMbps({targetBytes:0,durationSec:60}),
    /more than 0/);
  assert.throws(()=>requiredBitrateMbps({targetBytes:1e6,durationSec:0}),
    /more than 0 seconds/);
  assert.throws(()=>requiredBitrateMbps({targetBytes:1e6,durationSec:60,
    audioKbps:5000}),/0 and 2000/);
});

test('D03 split plan: ranges, every-N, single, overlap/uncovered',()=>{
  const ranges=splitPlan({mode:'ranges',ranges:'1-3, 5',total:10});
  assert.equal(ranges.partCount,2);
  assert.deepEqual(ranges.parts.map(p=>p.label),['pages-1-3','page-5']);
  assert.equal(ranges.uniquePages,4);
  assert.equal(ranges.uncoveredPages,6);
  assert.deepEqual(ranges.duplicatedPages,[]);
  const overlap=splitPlan({mode:'ranges',ranges:'1-3, 3-4',total:4});
  assert.deepEqual(overlap.duplicatedPages,[3]);
  assert.equal(overlap.pageCount,5);
  const every=splitPlan({mode:'every',every:3,total:10});
  assert.deepEqual(every.parts.map(p=>[p.from,p.to]),
    [[1,3],[4,6],[7,9],[10,10]]);
  assert.equal(every.uncoveredPages,0);
  const single=splitPlan({mode:'single',total:3});
  assert.equal(single.partCount,3);
  assert.throws(()=>splitPlan({mode:'every',every:0,total:10}),/between 1 and 10/);
  assert.throws(()=>splitPlan({mode:'every',every:11,total:10}),/between 1 and 10/);
  assert.throws(()=>splitPlan({mode:'single',total:501}),/capped at 500/);
  assert.throws(()=>splitPlan({mode:'ranges',ranges:'9-12',total:10}),
    /outside 1–10/);
  assert.throws(()=>splitPlan({mode:'bogus',total:10}),/ranges, every or single/);
  assert.throws(()=>splitPlan({mode:'single',total:0}),/no pages/);
});

test('D06 image page layout: orientation, fit/fill, margins',()=>{
  assert.deepEqual(PDF_PAGE_SIZES.a4,[595,842]);
  const portrait=imagePageLayout({imgWidth:800,imgHeight:1200});
  assert.equal(portrait.pageWidth,595);assert.equal(portrait.pageHeight,842);
  assert.equal(portrait.croppedPercent,0);
  assert.ok(portrait.width<=595-72+1e-9&&portrait.height<=842-72+1e-9);
  const autoLand=imagePageLayout({imgWidth:1600,imgHeight:900});
  assert.equal(autoLand.pageWidth,842);assert.equal(autoLand.pageHeight,595);
  const forced=imagePageLayout({imgWidth:1600,imgHeight:900,
    orientation:'portrait'});
  assert.equal(forced.pageWidth,595);
  const fill=imagePageLayout({imgWidth:1600,imgHeight:900,fitMode:'fill'});
  assert.ok(fill.croppedPercent>0);
  assert.ok(fill.width>=842-72-0.001||fill.height>=595-72-0.001);
  const fitPage=imagePageLayout({imgWidth:800,imgHeight:600,
    pageSize:'fit',margin:36});
  assert.equal(fitPage.pageWidth,872);assert.equal(fitPage.pageHeight,672);
  assert.equal(fitPage.scale,1);
  const upscale=imagePageLayout({imgWidth:100,imgHeight:100});
  assert.equal(upscale.upscaled,true);
  assert.throws(()=>imagePageLayout({imgWidth:800,imgHeight:600,
    pageSize:'a5',margin:288}),/leaves no room/);
  assert.throws(()=>imagePageLayout({imgWidth:0,imgHeight:600}),
    /not readable/);
  assert.throws(()=>imagePageLayout({imgWidth:800,imgHeight:600,
    pageSize:'tabloid'}),/Page size must be/);
  assert.throws(()=>imagePageLayout({imgWidth:800,imgHeight:600,
    orientation:'diagonal'}),/Orientation must be/);
  assert.throws(()=>imagePageLayout({imgWidth:800,imgHeight:600,
    fitMode:'stretch'}),/Fit mode must be/);
});
