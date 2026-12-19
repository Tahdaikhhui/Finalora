// Round 11 worker D: tool deepening pass 10 (I03/I04/I08/I12/I13/C11/
// D07/D08/E07/E12) pure logic + copy-accuracy fixes in lib/i18n.js,
// lib/registry.js, lib/presets.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resizePlan,cropPlan,metadataSummary,rotatePlan,watermarkPlan}
  from '../js/tools/image.js';
import {mergePlan,sequentialOffsets} from '../js/tools/caption.js';
import {pagePreviewPlan,pageExportPlan} from '../js/tools/document.js';
import {manifestExports,deliveryReportData} from '../js/tools/delivery.js';
import {t} from '../js/lib/i18n.js';
import {toolById} from '../js/lib/registry.js';
import {WORKFLOW_PRESETS} from '../js/lib/presets.js';

const cue=(index,start,end,text='hi')=>({index,start,end,text});
const row=(name,size,sha256)=>({name,size,type:'',sha256});

test('I03 resizePlan: exact geometry, upscale + stretch warnings',()=>{
  const p=resizePlan({srcW:4000,srcH:3000,width:1000,height:750});
  assert.equal(p.scalePct,25);assert.equal(p.megapixels,0.8);
  assert.equal(p.upscale,false);assert.equal(p.aspectChanged,false);
  assert.deepEqual(p.warnings,[]);
  const up=resizePlan({srcW:100,srcH:100,width:200,height:50});
  assert.equal(up.upscale,true);assert.equal(up.aspectChanged,true);
  assert.equal(up.warnings.length,2);
  assert.equal(resizePlan({srcW:10,srcH:10,width:9000,height:9000}).tooLarge,true);
  assert.throws(()=>resizePlan({srcW:0,srcH:10,width:5,height:5}));
});

test('I04 cropPlan: clamping and kept percentage are exact',()=>{
  const p=cropPlan({imgW:1000,imgH:500,x:900,y:0,width:400,height:500});
  assert.deepEqual([p.x,p.y,p.width,p.height],[900,0,100,500]);
  assert.equal(p.keptPct,10);assert.equal(p.removedPct,90);
  assert.equal(p.clamped,true);assert.ok(p.warnings.length);
  const full=cropPlan({imgW:800,imgH:600,x:0,y:0,width:800,height:600});
  assert.equal(full.keptPct,100);assert.deepEqual(full.warnings,[]);
});

test('I08 metadataSummary: GPS/EXIF/structure classification',()=>{
  const s=metadataSummary(['JPEG APP1 (EXIF/XMP) (100 bytes)',
    'EXIF Camera make: Acme','EXIF GPS block: PRESENT (location data embedded)',
    'JPEG segment length is invalid — file may be truncated']);
  assert.equal(s.hasExif,true);assert.equal(s.gpsPresent,true);
  assert.equal(s.structureWarnings.length,1);
  assert.ok(s.privacyWarnings.some(m=>/GPS/.test(m)));
  const clean=metadataSummary(['PNG chunk IHDR (13 bytes)','PNG chunk IEND (0 bytes)']);
  assert.equal(clean.gpsPresent,false);assert.deepEqual(clean.privacyWarnings,[]);
  assert.throws(()=>metadataSummary('nope'));
});

test('I12 rotatePlan: normalised angle and exact bounds',()=>{
  const p=rotatePlan({width:100,height:50,degrees:450});
  assert.deepEqual([p.degrees,p.width,p.height,p.rightAngle],[90,50,100,true]);
  assert.equal(p.transparentCorners,false);
  const diag=rotatePlan({width:100,height:100,degrees:45,flipH:true});
  assert.equal(diag.width,142);assert.equal(diag.transparentCorners,true);
  assert.equal(diag.flipH,true);assert.ok(diag.warnings.length);
  assert.throws(()=>rotatePlan({width:10,height:10,degrees:'x'}));
});

test('I13 watermarkPlan: text/logo geometry and warnings',()=>{
  const txt=watermarkPlan({imgW:2000,imgH:1000,opacity:60,sizePct:5});
  assert.equal(txt.fontPx,100);assert.equal(txt.pad,40);assert.equal(txt.alpha,0.6);
  const logo=watermarkPlan({imgW:1000,imgH:500,opacity:10,sizePct:20,
    position:'center',mode:'logo',logoW:400,logoH:200});
  assert.deepEqual([logo.logo.width,logo.logo.height],[800,400]);
  assert.ok(logo.warnings.some(m=>/invisible/.test(m)));
  assert.ok(logo.warnings.some(m=>/Center/.test(m)));
  assert.throws(()=>watermarkPlan({imgW:10,imgH:10,opacity:1}));
  assert.throws(()=>watermarkPlan({imgW:10,imgH:10,mode:'logo'}));
});

test('C11 mergePlan: dropped/clamped/overlaps/gap measured',()=>{
  const plan=mergePlan([
    {name:'a.srt',offsetMs:0,errors:0,cues:[cue(1,0,1000),cue(2,2000,3000)]},
    {name:'b.srt',offsetMs:-500,errors:1,cues:[cue(1,0,400),cue(2,2500,3500)]}]);
  assert.equal(plan.dropped,1); // b cue1 ends at -100
  assert.equal(plan.files[1].kept,1);
  assert.equal(plan.overlapsAfter,1); // b cue2 2000-3000 overlaps a cue2
  assert.ok(plan.warnings.some(m=>/structural/.test(m)));
  assert.throws(()=>mergePlan([{cues:[],offsetMs:0}]));
  assert.throws(()=>mergePlan([{cues:[],offsetMs:'x'},{cues:[],offsetMs:0}]));
});

test('C11 sequentialOffsets: each file after the previous ends',()=>{
  const offs=sequentialOffsets([
    {cues:[cue(1,500,1500)]},{cues:[cue(1,0,2000)]},{cues:[]}]);
  assert.deepEqual(offs,[-500,1000,3000]);
});

test('D07 pagePreviewPlan: DPI, size and guard capping',()=>{
  const p=pagePreviewPlan({page:2,total:10,pageWidthPt:595,pageHeightPt:842,scale:2});
  assert.deepEqual([p.widthPx,p.heightPx,p.dpi,p.capped],[1190,1684,144,false]);
  const big=pagePreviewPlan({page:1,total:1,pageWidthPt:10000,pageHeightPt:10000,scale:4});
  assert.equal(big.capped,true);assert.ok(big.warnings.length);
  assert.ok(big.widthPx*big.heightPx<=32*1024*1024+10000);
  assert.throws(()=>pagePreviewPlan({page:11,total:10,pageWidthPt:1,pageHeightPt:1}));
});

test('D08 pageExportPlan: duplicates, dedupe, cap, DPI',()=>{
  const p=pageExportPlan({ranges:'1-3, 2, 5',total:10,scale:2});
  assert.deepEqual(p.pages,[1,2,3,2,5]);
  assert.deepEqual(p.duplicatePages,[2]);assert.equal(p.dpi,144);
  assert.ok(p.warnings.length);
  const d=pageExportPlan({ranges:'1-3, 2, 5',total:10,dedupe:true});
  assert.deepEqual(d.pages,[1,2,3,5]);
  assert.equal(pageExportPlan({ranges:'1-201',total:300}).overCap,true);
  assert.throws(()=>pageExportPlan({ranges:'1',total:10,format:'image/gif'}));
});

test('E07 manifestExports: warnings, sums, totals',()=>{
  const rows=[row('a.txt',10,'a'.repeat(64)),row('a.txt',10,'a'.repeat(64)),
    row('empty.bin',0,'e'.repeat(64))];
  const b=manifestExports(rows,{project:'',version:'2',
    generatedAt:'2026-12-18T00:00:00Z'});
  assert.equal(b.totalBytes,20);
  assert.deepEqual(b.duplicateNames,['a.txt']);
  assert.equal(b.duplicateContent.length,1);
  assert.deepEqual(b.emptyFiles,['empty.bin']);
  assert.ok(b.warnings.some(m=>/Project name is empty/.test(m)));
  assert.equal(b.manifest.fileCount,3);
  assert.ok(b.sums.startsWith('a'.repeat(64)+'  a.txt\n'));
  assert.throws(()=>manifestExports([]));
});

test('E12 deliveryReportData: md/txt/json from one source + warnings',()=>{
  const rows=[row('a|b.txt',5,'b'.repeat(64)),row('c.txt',0,'c'.repeat(64))];
  const d=deliveryReportData(rows,{client:'',project:'Site',notes:'Hi',
    generatedAt:'2026-12-18T00:00:00Z'});
  assert.equal(d.totalBytes,5);assert.deepEqual(d.emptyFiles,['c.txt']);
  assert.ok(d.warnings.some(m=>/Client name is empty/.test(m)));
  assert.ok(d.markdown.includes('a\\|b.txt'));
  assert.ok(d.text.includes('sha256:'+'b'.repeat(64)));
  assert.equal(d.json.fileCount,2);
  assert.throws(()=>deliveryReportData([]));
});

test('copy fixes: descriptions match handler behaviour',()=>{
  assert.match(t('tool.V10.desc'),/usually WebM, or MP4/);
  assert.match(t('tool.A10.desc'),/16\/24-bit PCM, optional mono mixdown and resampling/);
  assert.match(t('tool.D01.desc'),/metadata editing \(info dictionary only/);
  assert.equal(t('tool.D12.formats'),'.pdf, .txt, .md');
  assert.equal(t('tool.E09.formats'),'Form + register JSON import');
  assert.match(t('tool.A03.desc'),/not true-peak/);
  assert.match(t('tool.E08.desc'),/single folder name/);
  assert.match(t('home.passportBody'),/PDF report/);
  assert.match(t('home.passportBody'),/records and measured facts only/);
  assert.match(t('home.privacyItem3'),/only when a Document Lab tool — or Publishing Passport PDF inspection — actually needs it/);
  assert.match(t('home.privacyItem3'),/vendored|this site/);
});

test('copy fixes: format lines and limits are truthful',()=>{
  for(const id of ['I05','I06','I08','I13','I15'])
    assert.match(toolById(id).formats,/GIF, BMP, AVIF\/JPEG XL \(where supported\)/,id);
  for(const id of ['V02','V08','V10','V12'])
    assert.match(toolById(id).formats,/\(browser-dependent\)$/,id);
  assert.match(toolById('V11').formats,/No file needed \(optional video ≤500 MB/);
  assert.equal(toolById('E09').limitMB,5);   // register JSON import cap
  assert.equal(toolById('E11').limitMB,1);   // preset JSON import cap
  assert.equal(toolById('E11').formats,'Form + preset JSON import');
  const photo=WORKFLOW_PRESETS.find(p=>p.id==='photography');
  assert.match(photo.guidance,/Duplicates reviewed/);
  const podcast=WORKFLOW_PRESETS.find(p=>p.id==='podcast');
  assert.match(podcast.guidance,/A05 detects; trim manually in A08/);
});
