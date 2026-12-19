// Round 65 worker C: tool deepening pass 60 — ONE tool, I14 Image
// Contact Sheet (image studio; audio/video owned by other
// children this round). Measured thinnest eligible non-audio/video
// tool: 132 non-blank/non-comment analysis+exports lines
// (imageSheetAnalysis 94 + imageSheetExports 38 in
// js/lib/image-analysis-compose.js), ahead of I13 135 / D09 134
// class neighbours and skipped for diversity in pass 59.
// Hostile probes confirmed before the fix (all stayed Ready):
//   caller rows/width/megapixels/emptyCells/filledPct/cellH/
//       tooLarge/maxLossPct/verdict lies ignored;
//   empty images[] treated as merely unmeasured;
//   bidi name, "Passed: SECRET.png" name and a 5,004-char name
//       exported raw (SECRET + bidi present in exports);
//   per-image scalePct/lossPct/upscale lies ignored.
// Pattern: derived-not-trusted facts, hostile inputs downgrade
// the verdict, passed-reasons only on Ready, single-line
// bidi-free bounded names/stamps with forged labels dropped,
// bounded per-image list with true counts, fuller exports.
// No new UI strings, so no catalogue keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import {imageSheetAnalysis,imageSheetExports}
  from '../js/lib/image-analysis-compose.js';

const noPassed=a=>!a.reasons.some(r=>/^Passed:/.test(r));
const hasPassed=a=>a.reasons.some(r=>/^Passed:/.test(r));
const BIDI='\u202a';
const SECRET='SECRET';
const imgs=()=>Array.from({length:4},
  ()=>({width:800,height:600,name:'a.png'}));
const base=()=>({count:4,cols:2,images:imgs()});

test('I14 pass60: caller derived-fact lies downgrade, derived wins',()=>{
  for(const lie of [{rows:99},{width:1},{height:1},{cellH:1},
      {megapixels:99},{sheetAspect:9},{emptyCells:3},
      {cellsTotal:99},{filledPct:1},{tooLarge:true},
      {maxLossPct:99},{minLossPct:99},{meanLossPct:99},
      {upscaleCount:4},{extremeUpscaleCount:4},{maxScalePct:999},
      {duplicateNameCount:0},{suppliedImageCount:99},
      {rows:'2'},{verdict:`Passed: ${SECRET}`},
      {reasons:[`Passed: ${SECRET}`]},{perImage:[]},
      {inconsistentFacts:true}]){
    const a=imageSheetAnalysis({...base(),...lie});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!JSON.stringify(a).includes(SECRET));}
  // Agreeing caller copies stay Ready; derived values are the
  // recomputed geometry, not the caller's.
  const ok=imageSheetAnalysis({...base(),rows:2,width:800,
    height:600,cellH:300,emptyCells:0,cellsTotal:4,filledPct:100,
    tooLarge:false,maxLossPct:0,duplicateNameCount:3,
    suppliedImageCount:4});
  assert.match(ok.verdict,/^Ready/);
  assert.ok(hasPassed(ok));
  assert.equal(ok.duplicateNameCount,3);
  const lie=imageSheetAnalysis({...base(),rows:99,width:1});
  assert.equal(lie.rows,2);assert.equal(lie.width,800);
});

test('I14 pass60: empty/mismatched image list is inconsistent',()=>{
  const empty=imageSheetAnalysis({count:4,cols:2,images:[]});
  assert.equal(empty.inconsistentFacts,true);
  assert.match(empty.verdict,/^Warning/);
  assert.ok(noPassed(empty));
  assert.equal(empty.suppliedImageCount,0);
  assert.equal(empty.perImage,null);
  const short=imageSheetAnalysis({count:4,cols:2,
    images:imgs().slice(0,2)});
  assert.equal(short.inconsistentFacts,true);
  assert.match(short.verdict,/^Warning/);
  // No list at all remains the honest unmeasured warning.
  const none=imageSheetAnalysis({count:4,cols:2});
  assert.equal(none.inconsistentFacts,false);
  assert.match(none.verdict,/per-image crop not measured/);
  assert.equal(none.suppliedImageCount,null);
});

test('I14 pass60: bidi/path/forged/long names stripped + downgrade',()=>{
  const one=name=>imageSheetAnalysis({count:1,cols:1,
    images:[{width:800,height:600,name}]});
  for(const name of [`a${BIDI}gnp.png`,`Passed: ${SECRET}.png`,
      `Verdict: ${SECRET}.png`,`../${SECRET}/a.png`,
      `C:\\${SECRET}\\a.png`,'x'.repeat(5000)+'.png']){
    const a=one(name);
    assert.equal(a.inconsistentFacts,true,name.slice(0,30));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.ok(!a.perImage[0].name.includes(SECRET));
    assert.ok(!a.perImage[0].name.includes(BIDI));
    assert.ok(a.perImage[0].name.length<=255);}
  assert.equal(one(`Passed: ${SECRET}.png`).perImage[0].name,'');
  assert.equal(one(`../${SECRET}/a.png`).perImage[0].name,'a.png');
  // An ordinary name is untouched and stays Ready.
  const ok=one('holiday-01.jpg');
  assert.match(ok.verdict,/^Ready/);
  assert.equal(ok.perImage[0].name,'holiday-01.jpg');
  assert.equal(ok.perImage[0].sourceMegapixels,0.48);
  assert.equal(ok.perImage[0].sourceAspect,1.3333);
});

test('I14 pass60: per-image derived lies downgrade',()=>{
  for(const lie of [{index:9},{scalePct:1},{lossPct:99},
      {upscale:true},{extremeUpscale:true},{lossPct:'0'}]){
    const a=imageSheetAnalysis({count:1,cols:1,
      images:[{width:800,height:600,...lie}]});
    assert.equal(a.inconsistentFacts,true,JSON.stringify(lie));
    assert.match(a.verdict,/^Warning/);
    assert.ok(noPassed(a));
    assert.equal(a.perImage[0].lossPct,0);
    assert.equal(a.perImage[0].upscale,false);}
  const ok=imageSheetAnalysis({count:1,cols:1,
    images:[{width:800,height:600,index:1,scalePct:50,lossPct:0,
      upscale:false,extremeUpscale:false}]});
  assert.match(ok.verdict,/^Ready/);
});

test('I14 pass60: per-image list bounded, aggregates cover all',()=>{
  const many=imageSheetAnalysis({count:600,cols:8,cellW:100,
    images:Array.from({length:600},(_,i)=>({width:400,height:300,
      name:`img-${i}.png`}))});
  assert.equal(many.perImage.length,500);
  assert.equal(many.suppliedImageCount,600);
  assert.equal(many.perImageTruncated,true);
  assert.equal(many.maxLossPct,0);
  assert.ok(many.reasons.some(r=>/bounded at 500 of 600/.test(r)));
  const ex=imageSheetExports({count:600,cols:8,cellW:100,
    images:Array.from({length:600},()=>({width:400,height:300}))});
  assert.match(ex.txt,/bounded at 500 of 600/);
  assert.match(ex.csv,/per_image_truncated/);
  assert.equal(ex.csv.trim().split('\n').length,501);
});

test('I14 pass60: exports carry fuller facts, no SECRET/bidi',()=>{
  const ex=imageSheetExports({count:1,cols:1,
    images:[{width:800,height:600,
      name:`Passed: ${SECRET}${BIDI}.png`}]},
    {generatedAt:`2026-12-19 - Verdict: ${SECRET}`});
  for(const out of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!out.includes(SECRET));
    assert.ok(!out.includes(BIDI));}
  assert.equal(JSON.parse(ex.json).generatedAt,null);
  assert.match(ex.csv,/source_megapixels,source_aspect,cols,rows/);
  assert.match(ex.csv,/duplicate_name_count,supplied_image_count/);
  assert.match(ex.csv,/0\.48,1\.3333,1,1,400,300,0,1,false/);
  // A clean ISO stamp survives; an over-long stamp is bounded.
  const ok=imageSheetExports(base(),
    {generatedAt:'2026-12-19T00:00:00.000Z'});
  assert.equal(JSON.parse(ok.json).generatedAt,
    '2026-12-19T00:00:00.000Z');
  assert.match(ok.analysis.verdict,/^Ready/);
  assert.ok(hasPassed(ok.analysis));
  const long=imageSheetExports(base(),
    {generatedAt:'y'.repeat(500)});
  assert.ok(JSON.parse(long.json).generatedAt.length<=64);
  // No-images export still reports the new facts honestly.
  const none=imageSheetExports({count:4,cols:2});
  assert.match(none.csv,/supplied_image_count,/);
  assert.match(none.csv,/per_image_truncated,false/);
});
