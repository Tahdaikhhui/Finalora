// Round 19 pass 18 tool deepening: V06/I04/I09/I11/I14/D06/D08/D11 —
// measured thinnest remaining Video/Image/Document handlers (no verdict
// and/or at most one export format after passes 5-17: V06/I04/I14/D06/
// D08 had no verdict and no plan exports, I09/I11 JSON only, D11 no
// verdict and no txt). Pure analysis + JSON/CSV/Markdown/txt exports
// from measured facts only; approximations are labelled and unknowns
// stay null. Geometry mirrors the handlers' pure helpers, locked below.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {thumbnailGenAnalysis,thumbnailGenExports}
  from '../js/lib/analysis-video.js';
import {cropAnalysis,cropExports,cleanExportAnalysis,cleanExportExports,
  compareAnalysis,compareExports,imageSheetAnalysis,imageSheetExports}
  from '../js/lib/analysis-image.js';
import {imagePdfAnalysis,imagePdfExports,pageImageAnalysis,
  pageImageExports,documentInventoryAnalysis,documentInventoryExports}
  from '../js/lib/analysis-document.js';
import {thumbnailLayout} from '../js/tools/video.js';
import {cropPlan,cleanExportPlan,compareFacts,contactSheetPlan}
  from '../js/tools/image.js';
import {imagePageLayout,pageExportPlan,summarizeInventory}
  from '../js/tools/document.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('V06 thumbnail: ready, upscale, beyond, long/bar-free title',()=>{
  const ready=thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:120,timestampSec:30,title:'Hello'});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.scalePct,66.7);
  assert.equal(ready.croppedPct,0);
  assert.equal(ready.pctThrough,25);
  // Bar geometry matches the handler layout helper exactly.
  const L=thumbnailLayout({position:'bottom',textScale:1,barOpacity:0.55});
  assert.equal(ready.barY,L.barY);
  assert.equal(ready.barH,L.barH);
  assert.equal(ready.baseFontPx,L.baseFont);
  const portrait=thumbnailGenAnalysis({width:720,height:1280,
    durationSec:60,timestampSec:5,title:''});
  assert.ok(portrait.croppedPct>60,'portrait frame is heavily cropped');
  const up=thumbnailGenAnalysis({width:640,height:480,durationSec:10,
    timestampSec:5,title:'x'.repeat(50),barOpacity:0});
  assert.match(up.verdict,/upscaled/);
  assert.ok(up.reasons.some(r=>/Over 40 characters/.test(r)));
  assert.ok(up.reasons.some(r=>/No title bar/.test(r)));
  const beyond=thumbnailGenAnalysis({width:1920,height:1080,
    durationSec:10,timestampSec:11,title:'Hi'});
  assert.match(beyond.verdict,/^Failed — timestamp is beyond/);
  const unknown=thumbnailGenAnalysis({width:1920,height:1080,
    timestampSec:1,title:'Hi'});
  assert.equal(unknown.pctThrough,null);
  assert.ok(unknown.reasons.some(r=>/does not declare a duration/.test(r)));
  const ex=thumbnailGenExports({width:1920,height:1080,durationSec:120,
    timestampSec:30,title:'Secret title'},{fileName:'a|b.mp4'});
  assert.match(ex.csv,/cropped_pct,0/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/badge zone is an approximation/);
  assert.ok(!ex.json.includes('Secret title'),
    'title text itself is not exported, only its length');
  assert.equal(JSON.parse(ex.json).titleLength,12);
  assert.throws(()=>thumbnailGenAnalysis({width:9,height:9,
    position:'left'}),/position must be/);
  assert.throws(()=>thumbnailGenAnalysis({width:9,height:9,
    timestampSec:-1}),/0 or more/);
});

test('I04 crop: ready, clamped, tiny, equivalence with cropPlan',()=>{
  const ready=cropAnalysis({imgW:1000,imgH:500,x:100,y:50,
    width:800,height:400});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.keptPct,64);
  const clamped=cropAnalysis({imgW:1000,imgH:500,x:900,y:0,
    width:500,height:500});
  assert.match(clamped.verdict,/clamped/);
  assert.equal(clamped.width,100);
  assert.equal(clamped.keptPct,10);
  const tiny=cropAnalysis({imgW:1000,imgH:1000,x:0,y:0,
    width:100,height:100,format:'image/jpeg'});
  assert.match(tiny.verdict,/under 5%/);
  assert.ok(tiny.reasons.some(r=>/composites any transparency/.test(r)));
  for(const input of [{imgW:1000,imgH:500,x:900,y:0,width:500,height:500},
      {imgW:640,imgH:480,x:-5,y:10,width:2000,height:100},
      {imgW:300,imgH:300,x:0,y:0,width:300,height:300}]){
    const a=cropAnalysis(input),p=cropPlan(input);
    assert.deepEqual([a.x,a.y,a.width,a.height,a.keptPct,a.clamped],
      [p.x,p.y,p.width,p.height,p.keptPct,p.clamped],
      'analysis geometry must match the handler cropPlan');
  }
  const ex=cropExports({imgW:1000,imgH:500,x:100,y:50,width:800,
    height:400},{fileName:'a|b.png'});
  assert.match(ex.csv,/kept_pct,64/);
  assert.match(ex.markdown,/a\\\|b\.png/);
  assert.match(ex.txt,/human judgement/);
  assert.equal(JSON.parse(ex.json).removedPct,36);
  assert.throws(()=>cropAnalysis({imgW:0,imgH:9}),/positive/);
  assert.throws(()=>cropAnalysis({imgW:9,imgH:9,format:'image/gif'}),
    /PNG, JPEG or WebP/);
});

test('I09 clean export: ready, upscale, low quality, equivalence',()=>{
  const ready=cleanExportAnalysis({width:800,height:600});
  assert.match(ready.verdict,/^Ready — metadata dropped, transparency preserved/);
  assert.equal(ready.outputWidth,800);
  assert.equal(ready.background,null);
  const up=cleanExportAnalysis({width:800,height:600,scalePct:150,
    format:'image/jpeg',qualityPct:50,sourceBytes:12345});
  assert.match(up.verdict,/upscales/);
  assert.equal(up.outputWidth,1200);
  assert.equal(up.preservesTransparency,false);
  assert.ok(up.reasons.some(r=>/Quality 50% is low/.test(r)));
  for(const input of [{width:800,height:600,scalePct:150,
        format:'image/jpeg',background:'#000000'},
      {width:333,height:222,scalePct:50,format:'image/webp'}]){
    const a=cleanExportAnalysis(input),p=cleanExportPlan(input);
    assert.deepEqual([a.outputWidth,a.outputHeight,a.background,
      a.preservesTransparency],
      [p.width,p.height,p.background,p.preservesTransparency],
      'analysis geometry must match the handler cleanExportPlan');
  }
  const ex=cleanExportExports({width:800,height:600,sourceBytes:999},
    {fileName:'a|b.jpg'});
  assert.match(ex.csv,/source_bytes,999/);
  assert.match(ex.markdown,/EXIF \(incl\. GPS\)/);
  assert.match(ex.txt,/does not inspect what metadata/);
  assert.equal(JSON.parse(ex.json).dropped.length,4);
  assert.throws(()=>cleanExportAnalysis({width:9,height:9,scalePct:500}),
    /between 5 and 200/);
  assert.throws(()=>cleanExportAnalysis({width:9,height:9,
    background:'red'}),/#rrggbb/);
});

test('I11 compare: ready, aspect mismatch, larger after, equivalence',()=>{
  const same=compareAnalysis({before:{name:'a.png',width:1000,
      height:500,sizeBytes:100000},
    after:{name:'b.png',width:1000,height:500,sizeBytes:80000}});
  assert.match(same.verdict,/^Ready/);
  assert.equal(same.sizeDeltaPct,-20);
  assert.equal(same.sameDimensions,true);
  const mismatch=compareAnalysis({before:{name:'a|b.png',width:1000,
      height:500,sizeBytes:100000},
    after:{name:'c.png',width:500,height:500,sizeBytes:120000}});
  assert.match(mismatch.verdict,/aspect ratios differ/);
  assert.equal(mismatch.pixelDeltaPct,-50);
  assert.ok(mismatch.reasons.some(r=>/20% larger despite/.test(r)));
  const f=compareFacts({w:1000,h:500,size:100000},
    {w:500,h:500,size:120000});
  assert.equal(mismatch.sizeDeltaPct,f.sizeDeltaPct);
  assert.equal(mismatch.pixelDeltaPct,f.pixelDeltaPct);
  assert.equal(mismatch.aspectMismatch,f.aspectMismatch);
  assert.equal(mismatch.sameDimensions,f.sameDimensions);
  const ex=compareExports({before:{name:'a|b.png',width:1000,height:500,
      sizeBytes:100000},
    after:{name:'c.png',width:500,height:500,sizeBytes:120000}});
  assert.match(ex.csv,/side,name,width,height/);
  assert.match(ex.csv,/before,a\|b\.png,1000,500/);
  assert.match(ex.txt,/no pixel-difference/);
  assert.equal(JSON.parse(ex.json).after.orientation,'square');
  assert.throws(()=>compareAnalysis({before:{width:0,height:9,
    sizeBytes:0},after:{width:9,height:9,sizeBytes:0}}),/before needs/);
});

test('I14 sheet: ready, heavy crop, empty cells, too large, equivalence',()=>{
  const images=[{name:'a',width:400,height:300},
    {name:'b',width:300,height:900},{name:'c',width:100,height:100},
    {name:'d',width:800,height:600},{name:'e',width:800,height:600}];
  const a=imageSheetAnalysis({count:5,cols:3,cellW:400,ratio:'4:3',
    fit:'cover',images});
  assert.match(a.verdict,/heavy centre-crop/);
  assert.equal(a.width,1200);
  assert.equal(a.height,600);
  assert.equal(a.emptyCells,1);
  assert.equal(a.maxLossPct,75);
  assert.equal(a.perImage[1].upscale,true);
  const contain=imageSheetAnalysis({count:2,cols:2,cellW:400,
    ratio:'1:1',fit:'contain',
    images:[{width:800,height:200},{width:400,height:400}]});
  assert.equal(contain.maxLossPct,75);
  assert.ok(contain.reasons.some(r=>/background/.test(r)));
  const ready=imageSheetAnalysis({count:4,cols:2,cellW:400,ratio:'4:3',
    images:Array.from({length:4},()=>({width:800,height:600}))});
  assert.match(ready.verdict,/^Ready/);
  const noImages=imageSheetAnalysis({count:3,cols:3,cellW:400});
  assert.equal(noImages.perImage,null);
  assert.equal(noImages.maxLossPct,null);
  assert.ok(noImages.reasons.some(r=>/was not measured/.test(r)));
  for(const input of [{count:5,cols:3,cellW:400,ratio:'4:3',gap:8,
        padding:16},
      {count:7,cols:2,cellW:300,ratio:'3:4'}]){
    const x=imageSheetAnalysis(input),p=contactSheetPlan(input);
    assert.deepEqual([x.cols,x.rows,x.cellW,x.cellH,x.width,x.height,
      x.emptyCells,x.tooLarge],
      [p.cols,p.rows,p.cellW,p.cellH,p.width,p.height,p.emptyCells,
        p.tooLarge],
      'analysis geometry must match the handler contactSheetPlan');
  }
  const ex=imageSheetExports({count:5,cols:3,cellW:400,ratio:'4:3',
    fit:'cover',images});
  assert.match(ex.csv,/index,name,width,height,scale_pct,loss_pct,upscale/);
  assert.match(ex.csv,/2,b,300,900,133\.3,75,true/);
  assert.match(ex.txt,/not a quality score/);
  assert.equal(JSON.parse(ex.json).emptyCells,1);
  assert.throws(()=>imageSheetAnalysis({count:0}),/at least 1/);
  assert.throws(()=>imageSheetAnalysis({count:2,fit:'stretch'}),
    /cover or contain/);
});

test('D06 image-to-PDF: ready, cropped, upscale, unreadable',()=>{
  const page=(name,over={})=>({name,imgWidth:800,imgHeight:600,
    pageWidthPt:595,pageHeightPt:842,placedWidthPt:523,
    placedHeightPt:392.25,scalePct:65.4,croppedPct:0,upscaled:false,
    ...over});
  const ready=imagePdfAnalysis({pages:[page('a.png'),page('b.jpg')]});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.pageCount,2);
  // Handler layout facts feed the analysis unchanged.
  const L=imagePageLayout({imgWidth:800,imgHeight:600,pageSize:'a4',
    margin:36,orientation:'auto',fitMode:'fill'});
  const filled=imagePdfAnalysis({pages:[page('a.png',
    {pageWidthPt:L.pageWidth,pageHeightPt:L.pageHeight,
     placedWidthPt:L.width,placedHeightPt:L.height,
     scalePct:L.scale*100,croppedPct:L.croppedPercent,
     upscaled:L.upscaled})],fitMode:'fill'});
  assert.ok(filled.croppedCount===1||filled.verdict.startsWith('Ready'),
    'fill layout verdict follows the measured crop fact');
  const cropped=imagePdfAnalysis({pages:[page('a.png',
    {croppedPct:25})],fitMode:'fill'});
  assert.match(cropped.verdict,/fill mode crops/);
  assert.equal(cropped.maxCropPct,25);
  const up=imagePdfAnalysis({pages:[page('a.png',{upscaled:true,
    scalePct:150})]});
  assert.match(up.verdict,/above native size/);
  const bad=imagePdfAnalysis({pages:[page('a.png')],
    unreadable:['x.gif']});
  assert.match(bad.verdict,/could not be previewed/);
  const ex=imagePdfExports({pages:[page('a|b.png')]});
  assert.match(ex.csv,/page,name,img_width,img_height/);
  assert.match(ex.csv,/1,a\|b\.png,800,600/);
  assert.match(ex.markdown,/Verdict: Ready/);
  assert.match(ex.txt,/EXIF orientation is not applied/);
  assert.equal(JSON.parse(ex.json).pages[0].placedHeightPt,392.3);
  assert.throws(()=>imagePdfAnalysis({pages:[]}),/non-empty/);
  assert.throws(()=>imagePdfAnalysis({pages:[page('a.png',
    {imgWidth:0})]}),/must be positive/);
});

test('D08 page images: ready, duplicates, low DPI, over cap, equivalence',()=>{
  const ready=pageImageAnalysis({total:10,pages:[1,2,3],scale:2});
  assert.match(ready.verdict,/^Ready/);
  assert.equal(ready.dpi,144);
  const plan=pageExportPlan({ranges:'1,3,3',total:10,scale:1,
    format:'image/jpeg'});
  const dup=pageImageAnalysis({total:10,pages:plan.pages,
    duplicatePages:plan.duplicatePages,dedupe:false,scale:1,
    format:'image/jpeg',qualityPct:50,overCap:plan.overCap});
  assert.match(dup.verdict,/duplicate pages exported repeatedly/);
  assert.equal(dup.uniquePages,2);
  assert.ok(dup.reasons.some(r=>/Below about 100 DPI/.test(r)));
  assert.ok(dup.reasons.some(r=>/JPEG quality 50% is low/.test(r)));
  const deduped=pageImageAnalysis({total:10,pages:[1,3],
    duplicatePages:[3],dedupe:true,scale:2});
  assert.match(deduped.verdict,/^Ready/);
  const over=pageImageAnalysis({total:300,
    pages:Array.from({length:201},(_,i)=>i+1),scale:2,overCap:true});
  assert.match(over.verdict,/^Failed — export exceeds the 200-page cap/);
  const ex=pageImageExports({total:10,pages:[1,3],scale:2},
    {fileName:'a|b.pdf'});
  assert.match(ex.csv,/export_index,page,scale,dpi,format/);
  assert.match(ex.csv,/2,3,2,144,image\/png/);
  assert.match(ex.markdown,/a\\\|b\.pdf/);
  assert.match(ex.txt,/not the resolution of images embedded/);
  assert.equal(JSON.parse(ex.json).pageCount,2);
  assert.throws(()=>pageImageAnalysis({total:10,pages:[11]}),
    /between 1 and 10/);
  assert.throws(()=>pageImageAnalysis({total:10,pages:[]}),/non-empty/);
});

test('D11 inventory: ready, duplicates, zero-byte, equivalence',()=>{
  const rows=[{name:'a.pdf',size:1000,type:'application/pdf',
      modified:'2026-01-01',sha256:'aa'},
    {name:'b.pdf',size:1000,type:'application/pdf',
      modified:'2026-01-02',sha256:'aa'},
    {name:'c',size:0,type:'unknown',modified:'',sha256:'bb'}];
  const a=documentInventoryAnalysis(rows);
  assert.match(a.verdict,/exact duplicates present/);
  assert.equal(a.totalBytes,2000);
  assert.equal(a.duplicateBytes,1000);
  assert.deepEqual(a.zeroByteFiles,['c']);
  assert.equal(a.largest.sharePct,50);
  const sum=summarizeInventory(rows);
  assert.equal(a.fileCount,sum.fileCount);
  assert.equal(a.totalBytes,sum.totalBytes);
  assert.deepEqual(a.byExtension,sum.byExtension);
  assert.deepEqual(a.duplicateGroups,sum.duplicateGroups);
  const clean=documentInventoryAnalysis([
    {name:'a.txt',size:10,type:'text/plain',modified:'',sha256:'x'},
    {name:'b.txt',size:20,type:'text/plain',modified:'',sha256:'y'}]);
  assert.match(clean.verdict,/^Ready/);
  const ex=documentInventoryExports(rows);
  assert.match(ex.csv,/name,size_bytes,type,modified,sha256/);
  assert.match(ex.csv,/a\.pdf,1000,application\/pdf/);
  assert.match(ex.markdown,/\| a\.pdf \| 1000 \|/);
  assert.match(ex.txt,/near-duplicates with different bytes are not detected/);
  assert.equal(JSON.parse(ex.json).duplicateBytes,1000);
  assert.throws(()=>documentInventoryAnalysis([]),/non-empty/);
  assert.throws(()=>documentInventoryAnalysis([{name:'a',size:-1}]),
    /0 or more/);
});

test('handlers wire live verdict panels + 4-format downloads',()=>{
  const slices={
    'js/tools/video.js':[['V06:','V07:','thumbnailGenExports']],
    // Round 49: image builds in lazy per-group modules (buildIxx);
    // null end = last build in that file. planPanel stays in image.js.
    'js/tools/image-geometry.js':[['buildI04:','buildI09:','cropExports'],
      ['buildI09:','buildI12:','cleanExportExports']],
    'js/tools/image-inspect.js':[['buildI11:',null,'compareExports']],
    'js/tools/image-compose.js':[['buildI14:',null,'imageSheetExports']],
    'js/tools/document.js':[['D06:','D07:','imagePdfExports'],
      ['D08:','D09:','pageImageExports'],
      ['D11:','D12:','documentInventoryExports']]};
  assert.ok(read('js/tools/image.js').includes('function planPanel('),
    'image.js defines the shared plan panel');
  for(const [file,tools] of Object.entries(slices)){
    const code=read(file);
    if(!file.includes('image-'))
      assert.ok(code.includes('function planPanel('),
        file+' defines the shared plan panel');
    for(const [from,to,fn] of tools){
      const slice=code.slice(code.indexOf(from),
        to?code.indexOf(to):undefined);
      assert.ok(slice.includes('planPanel('),from+' uses planPanel');
      assert.ok(slice.includes(fn),from+' builds '+fn);
      assert.ok(slice.includes('panel.box')&&
        slice.includes('panel.downloads'),
        from+' renders verdict box + downloads');
      assert.ok(slice.includes('panel.show'),
        from+' refreshes the verdict live');
    }
  }
});
