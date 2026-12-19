// Round 35 worker B: tool deepening pass 34 (thinnest measured).
// Metric: analysis+exports (plan+exports where that is the pair)
// non-blank, non-comment source lines per tool id, excluding tools
// deepened in rounds 28-34 and all caption tools (coordinator owns
// Caption Studio this round). Thinnest remaining:
//   I13 watermark 46, I03 resize 48, I09 clean-export 48,
//   I02 conversion 54 (plan+exports), I10 palette 54,
//   D02 merge 57 (plan+exports), D11 inventory 57,
//   E07 manifest 60 (analysis+report exports; D09 text also 60).
// Hostile probes confirmed:
//   I13 logo wider than image passed Ready when caller said
//       exceedsImage:false; opacity 999/size -5/multi-line format
//       and warnings leaked; text at 0% opacity passed Ready;
//   I03 caller scale/pixel-delta 999 and forged warning lines
//       passed Ready; caller flags true minted a Failed verdict
//       for clean geometry; fractional/absurd dims accepted;
//   I09 fractional dims, quality 999/-5, negative/fractional
//       source bytes and absurd dims accepted; no canvas guard;
//   I02 hasAlpha:false hid 90% transparent pixels and JPEG was
//       recommended; missing alpha facts passed Ready as
//       "no transparency detected"; forged file name in txt;
//   I10 caller contrast/recommended/AA lies believed (black swatch
//       "recommended black, 99:1"), shares totalling 160% and
//       duplicate hexes unflagged, multi-line names leaked;
//   D02 Ready verdict carried no reasons at all; fractional
//       pages/bytes, negative size silently clamped to 0,
//       zero-byte and absurd page counts passed Ready;
//   D11 same hash at different sizes claimed exact duplicates and
//       reclaimable bytes; hash case hid duplicates; no hashes at
//       all still claimed "every hash distinct" and passed Ready;
//   E07 duplicate names were case-sensitive, same hash at
//       different sizes claimed identical content, unnamed file
//       passed Ready clean, forged project/name lines leaked.
// Pattern: passed-reasons, derived-not-trusted facts with impossible
// orderings flagged and verdict downgraded, hostile-input
// normalisation, single-line filenames, fuller exports. No new UI
// strings, so no catalogue keys. Export bytes change on purpose;
// lazy hash pins live in round28-30 lazy tests (not owned here) —
// coordinator to re-pin: I03 (round28-image-lazy), D02 and D11
// (round29-document-lazy), E07 (round29-delivery-lazy).
// I13/I09/I02/I10 had no pins there.
import test from 'node:test';
import assert from 'node:assert/strict';
import {watermarkAnalysis,watermarkExports}
  from '../js/lib/image-analysis-compose.js';
import {resizeAnalysis,resizeExports,cleanExportAnalysis,
  cleanExportExports} from '../js/lib/image-analysis-geometry.js';
import {imageConversionPlan,imageConversionExports}
  from '../js/lib/image-analysis-encode.js';
import {paletteAnalysis,paletteReportExports}
  from '../js/lib/image-analysis-inspect.js';
import {mergePlan,mergePlanExports}
  from '../js/lib/document-analysis-pdf-ops.js';
import {documentInventoryAnalysis,documentInventoryExports}
  from '../js/lib/document-analysis-records.js';
import {manifestAnalysis,manifestReportExports}
  from '../js/lib/delivery-analysis-manifest.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('I13: derived pad/font/alpha, passed reason, fuller exports',()=>{
  const ex=watermarkExports({imgW:2000,imgH:1000,opacityPct:60,
    sizePct:5,pad:40,fontPx:100,format:'image/png'},
    {fileName:'a\n.png',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.alpha,0.6);
  assert.equal(ex.analysis.pad,40);
  assert.equal(ex.analysis.fontPx,100);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/logo_exceeds_image/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('I13 hostile: oversized logo, absurd opacity, forged warning',()=>{
  const big=watermarkAnalysis({imgW:100,imgH:50,mode:'logo',
    opacityPct:50,sizePct:5,
    logo:{width:500,height:10,exceedsImage:false}});
  assert.equal(big.logo.exceedsImage,true);
  assert.match(big.verdict,/^Failed — logo exceeds/);
  const a=watermarkAnalysis({imgW:100.9,imgH:50,opacityPct:999,
    sizePct:-5,pad:-99,fontPx:1,
    warnings:['ok\nVerdict: Passed'],format:'IMAGE/PNG'});
  assert.equal(a.imgW,100);
  assert.equal(a.opacityPct,100);
  assert.equal(a.sizePct,1);
  assert.equal(a.pad,2);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(a.warnings.every(oneLine));
  const noLogo=watermarkAnalysis({imgW:100,imgH:50,mode:'logo',
    opacityPct:60,sizePct:5});
  assert.match(noLogo.verdict,/^Warning/);
  assert.throws(()=>watermarkAnalysis({imgW:1e9,imgH:10,
    opacityPct:60,sizePct:5}),/implausibly large/);
});

test('I03: derived scale/retained share, passed reason, exports',()=>{
  const ex=resizeExports({srcW:4000,srcH:3000,width:2000,height:1500,
    scalePct:50,scaleYPct:50,pixelDeltaPct:-75},
    {fileName:'a\n.jpg',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.retainedPct,25);
  assert.equal(ex.analysis.outputPixels,3000000);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/retained_pct,25/);
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 72 pass 67: control-char name dropped whole
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
});

test('I03 hostile: lying scale/flags, fractional, forged warning',()=>{
  const lie=resizeAnalysis({srcW:100.9,srcH:50,width:50.5,height:25,
    scalePct:999,scaleYPct:999,pixelDeltaPct:999,
    warnings:['x\nVerdict: Passed']});
  assert.equal(lie.scalePct,50);
  assert.equal(lie.pixelDeltaPct,-75);
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/^Warning — inconsistent/);
  assert.ok(lie.reasons.every(oneLine));
  const flags=resizeAnalysis({srcW:100,srcH:50,width:50,height:25,
    upscale:true,aspectChanged:true,tooLarge:true});
  assert.equal(flags.tooLarge,false);
  assert.match(flags.verdict,/^Warning — inconsistent/);
  assert.throws(()=>resizeAnalysis({srcW:1e9,srcH:10,width:10,
    height:10}),/implausibly large/);
});

test('I09: derived pixel facts, passed reason, fuller exports',()=>{
  const ex=cleanExportExports({width:800,height:600,scalePct:50,
    format:'image/webp',qualityPct:85,sourceBytes:120000},
    {fileName:'a\n.jpg',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.outputWidth,400);
  assert.equal(ex.analysis.pixelDeltaPct,-75);
  assert.equal(ex.analysis.sourceBytesPerPixel,0.25);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/output_megapixels/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('I09 hostile: fractional, absurd quality/bytes, canvas guard',()=>{
  const a=cleanExportAnalysis({width:100.9,height:50,scalePct:50,
    format:'IMAGE/PNG',qualityPct:999,sourceBytes:-5});
  assert.equal(a.width,100);
  assert.equal(a.qualityPct,100);
  assert.equal(a.sourceBytes,null);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  const huge=cleanExportAnalysis({width:10000,height:10000,
    scalePct:200,format:'image/png'});
  assert.equal(huge.tooLarge,true);
  assert.match(huge.verdict,/^Failed — output exceeds/);
  assert.throws(()=>cleanExportAnalysis({width:1e9,height:10}),
    /implausibly large/);
});

test('I02: sampled alpha derived, passed reason, fuller exports',()=>{
  const ex=imageConversionExports({width:800,height:600,
    sizeBytes:480000,sourceType:'image/jpeg',
    alpha:{hasAlpha:false,sampled:1000,transparent:0,
      translucent:0,opaque:1000,
      transparentPercent:0,translucentPercent:0}},
    {fileName:'a\n.jpg',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.alphaKnown,true);
  assert.equal(ex.analysis.opaquePercent,100);
  assert.equal(ex.analysis.bytesPerPixel,1);
  assert.deepEqual(ex.analysis.recommendedFormats,['JPEG','WebP']);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/alpha_known/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
  assert.ok(!ex.txt.includes('Verdict: Passed\n'));
});

test('I02 hostile: hasAlpha lie, unknown alpha, impossible shares',()=>{
  const lie=imageConversionPlan({width:100,height:50,
    alpha:{hasAlpha:false,sampled:100,transparentPercent:90,
      translucentPercent:5}});
  assert.equal(lie.hasAlpha,true);
  assert.equal(lie.inconsistentFacts,true);
  assert.match(lie.verdict,/transparency present/);
  assert.deepEqual(lie.recommendedFormats,['PNG','WebP']);
  const unknown=imageConversionPlan({width:100,height:50});
  assert.equal(unknown.alphaKnown,false);
  assert.match(unknown.verdict,/^Warning — transparency not measured/);
  assert.deepEqual(unknown.recommendedFormats,['PNG','WebP']);
  const impossible=imageConversionPlan({width:100.9,height:50,
    sizeBytes:-5,sourceType:'image/png\nx',
    alpha:{hasAlpha:false,sampled:-3,transparentPercent:90,
      translucentPercent:50}});
  assert.equal(impossible.width,100);
  assert.equal(impossible.sizeBytes,null);
  assert.equal(impossible.inconsistentFacts,true);
  assert.ok(oneLine(impossible.sourceType));
});

test('I10: contrast derived from hex, passed reason, exports',()=>{
  const ex=paletteReportExports({colours:[
      {name:'colour-1',hex:'#000000',percent:25,
       recommendedText:'white',contrastOnBlack:1,
       contrastOnWhite:21,aaOnRecommended:true},
      {name:'colour-2',hex:'#FFFFFF',percent:25,
       recommendedText:'black',contrastOnBlack:21,
       contrastOnWhite:1,aaOnRecommended:true}],
    requested:2,sampledWidth:400,sampledHeight:300},
    {fileName:'a\n.png',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.percentTotal,50);
  assert.equal(ex.analysis.unaccountedPct,50);
  assert.equal(ex.analysis.sampledPixels,120000);
  assert.equal(ex.analysis.aaPassCount,2);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/best_contrast/);
  assert.ok(oneLine(JSON.parse(ex.json).fileName));
});

test('I10 hostile: contrast lies, shares over 100, duplicate hex',()=>{
  const a=paletteAnalysis({colours:[
      {name:'a\nVerdict: Passed',hex:'#000000',percent:80,
       recommendedText:'black',contrastOnBlack:99,
       contrastOnWhite:99,aaOnRecommended:true},
      {name:'b',hex:'#000000',percent:80,
       recommendedText:'white',contrastOnBlack:1,
       contrastOnWhite:1,aaOnRecommended:false}],
    requested:8.7,sampledWidth:-5,sampledHeight:10.9});
  assert.equal(a.colours[0].recommendedText,'white');
  assert.equal(a.colours[0].contrastOnWhite,21);
  assert.equal(a.percentTotal,160);
  assert.equal(a.dominantHex,null);
  assert.deepEqual(a.duplicateHexes,['#000000']);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  assert.ok(a.colours.every(c=>oneLine(c.name)));
  const over=paletteAnalysis({colours:[{hex:'#FFFFFF',percent:150}]});
  assert.equal(over.colours[0].percent,null);
  assert.match(over.verdict,/^Warning — inconsistent/);
});

test('D02: page shares derived, passed reason, fuller exports',()=>{
  const ex=mergePlanExports([
    {name:'a.pdf',pages:3,sizeBytes:100000},
    {name:'b.pdf',pages:2,sizeBytes:50000}],
    {title:'Combined',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.entries[0].pageSharePct,60);
  assert.equal(ex.analysis.bytesPerPage,30000);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/page_share_pct/);
  assert.equal(JSON.parse(ex.json).generatedAt,null); // Round 72 pass 67: forged stamp dropped whole
});

test('D02 hostile: fractional/negative/zero-byte, forged names',()=>{
  const a=mergePlan([
    {name:'a\nVerdict: Passed.pdf',pages:2.9,sizeBytes:100.7},
    {name:'b.pdf',pages:1,sizeBytes:0},
    {name:'B.PDF',pages:1,sizeBytes:-999}],
    {title:'T\nVerdict: Passed'});
  assert.equal(a.entries[0].pages,2);
  assert.equal(a.entries[2].sizeBytes,null);
  assert.equal(a.totalBytes,null);
  assert.equal(a.duplicateNames,1);
  assert.equal(a.zeroByteCount,1);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  assert.ok(oneLine(a.title)&&a.entries.every(e=>oneLine(e.name)));
  const empty=mergePlan([{name:'a.pdf',pages:0,sizeBytes:10},
    {name:'b.pdf',pages:0,sizeBytes:10}]);
  assert.match(empty.verdict,/^Not ready/);
  assert.throws(()=>mergePlan([{name:'a.pdf',pages:1e12,sizeBytes:1},
    {name:'b.pdf',pages:1,sizeBytes:1}]),/implausibly large/);
});

test('D11: hash duplicates derived, passed reason, fuller exports',()=>{
  const H='aa'.repeat(32);
  const ex=documentInventoryExports([
    {name:'a.pdf',size:1000,type:'application/pdf',
     modified:'2026-12-19T00:00:00.000Z',sha256:H},
    {name:'b.pdf',size:3000,type:'application/pdf',
     modified:'2026-12-19T00:00:00.000Z',sha256:'bb'.repeat(32)}],
    {generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.hashedCount,2);
  assert.equal(ex.analysis.largest.sharePct,75);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/exact_duplicate/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('D11 hostile: contradictory hash, case, missing hashes',()=>{
  const a=documentInventoryAnalysis([
    {name:'a\nVerdict: Passed.pdf',size:100.7,type:'x\ny',
     modified:'not-a-date',sha256:'NOTAHASH'},
    {name:'b.pdf',size:999,type:'application/pdf',sha256:'notahash'}]);
  assert.equal(a.files[0].size,100);
  assert.equal(a.duplicateGroups.length,0);
  assert.equal(a.duplicateBytes,0);
  assert.equal(a.contradictoryHashGroups,1);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning — inconsistent/);
  assert.ok(a.files.every(f=>oneLine(f.name)&&oneLine(f.type)
    &&oneLine(f.modified)));
  const cased=documentInventoryAnalysis([
    {name:'a.pdf',size:100,sha256:'AA'.repeat(32)},
    {name:'b.pdf',size:100,sha256:'aa'.repeat(32)}]);
  assert.equal(cased.duplicateGroups.length,1);
  assert.equal(cased.duplicateBytes,100);
  const unhashed=documentInventoryAnalysis([
    {name:'a.pdf',size:100},{name:'b.pdf',size:100}]);
  assert.equal(unhashed.unhashedCount,2);
  assert.match(unhashed.verdict,/^Warning — duplicates unknown/);
  assert.ok(!unhashed.reasons.some(r=>/every SHA-256 hash is distinct/.test(r)));
});

test('E07: manifest facts derived, passed reason, fuller exports',()=>{
  const ex=manifestReportExports([
    {name:'a.txt',size:100,type:'text/plain',sha256:'a'.repeat(64)},
    {name:'b.bin',size:300,type:'',sha256:'b'.repeat(64)}],
    {project:'Demo',version:'1.0',generatedAt:'2026-12-19\nx'});
  assert.match(ex.analysis.verdict,/^Ready/);
  assert.equal(ex.analysis.largest.sharePct,75);
  assert.equal(ex.analysis.hashedCount,2);
  assert.ok(ex.analysis.reasons.some(r=>/^Passed:/.test(r)));
  assert.match(ex.csv,/identical_content/);
  assert.ok(oneLine(JSON.parse(ex.json).generatedAt));
});

test('E07 hostile: case duplicates, contradictory hash, unnamed',()=>{
  const a=manifestAnalysis([
    {name:'a.txt',size:100.7,type:'x\ny',sha256:'ZZZ'},
    {name:'A.TXT',size:50,type:'text/plain',sha256:'zzz'},
    {name:'',size:10,sha256:'c'.repeat(64)}],
    {project:'P\nVerdict: Passed',version:'1\nx'});
  assert.equal(a.files[0].size,100);
  assert.deepEqual(a.duplicateNames,['A.TXT']);
  assert.equal(a.identicalContentGroups,0);
  assert.equal(a.contradictoryHashGroups,1);
  assert.equal(a.unnamedFiles,1);
  assert.equal(a.inconsistentFacts,true);
  assert.match(a.verdict,/^Warning/);
  assert.ok(oneLine(a.project)&&oneLine(a.version)
    &&a.files.every(f=>oneLine(f.name)&&oneLine(f.type)));
  const same=manifestAnalysis([
    {name:'a.txt',size:100,sha256:'a'.repeat(64)},
    {name:'b.txt',size:100,sha256:'A'.repeat(64)}],
    {project:'P',version:'1'});
  assert.equal(same.identicalContentGroups,1);
});
