// Round 25 pass 24 tool deepening: E09/E06/V01/I07/A01/D05/I03/I12 —
// measured thinnest remaining (see measurement in the round report):
// E09 last deepened pass 12 with hand-rolled JSON/CSV and no txt
// report; E06/V01/I07 pass 14 (E06 builder had no CSV and the handler
// hand-rolled 3 formats without the verdict; V01 txt had no measured
// facts; I07 hand-rolled JSON, checks-only CSV, fact-free txt);
// A01/D05 pass 15 (thin CSV, empty passed-reasons / removed pages
// absent from CSV); I03/I12 verdict line live but reasons export-only.
// Measured facts only; unknowns stay null; no platform-policy claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sourceRegisterAnalysis,sourceRegisterExports,
  inventoryAnalysis,inventoryExports} from '../js/lib/analysis-delivery.js';
import {videoMetadataAnalysis,videoMetadataExports}
  from '../js/lib/analysis-video.js';
import {thumbnailCheckAnalysis,thumbnailCheckExports,
  resizeAnalysis,resizeExports,rotateAnalysis,rotateExports}
  from '../js/lib/analysis-image.js';
import {audioMetadataAnalysis,audioMetadataExports}
  from '../js/lib/analysis-audio.js';
import {organizePlanAnalysis,organizePlanExports}
  from '../js/lib/analysis-document.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('E09 register: txt report, empty/passed reasons, hostile records',()=>{
  const empty=sourceRegisterExports([]);
  assert.match(empty.analysis.verdict,/register is empty/);
  assert.ok(empty.analysis.reasons.some(r=>/nothing has been recorded/.test(r)));
  assert.match(empty.txt,/Finalora E09/);
  assert.match(empty.txt,/Verdict: Not tested/);
  assert.equal(empty.csv.trim(),
    'index,asset,origin,licence,attribution,recorded_at,complete,missing_fields,supplied_count,rows_truncated,caller_mismatch,forged_field_records,inconsistent_facts,verdict'); // Round 68 pass 63
  const ok=sourceRegisterExports([
    {asset:'a|b.jpg',origin:'Studio',licence:'__proto__',
     attribution:'Photo by X',recordedAt:'2026-12-01T00:00:00Z'},
    {asset:'c.mp3',origin:'Studio',licence:'__proto__',
     attribution:'',recordedAt:'2026-12-02T00:00:00Z'}]);
  assert.match(ok.analysis.verdict,/^Passed/);
  assert.equal(ok.analysis.byLicence['__proto__'],2,
    'proto-named licence is counted as data');
  assert.equal({}.polluted,undefined);
  assert.ok(ok.analysis.reasons.some(r=>/All 2 record\(s\) are complete/.test(r)));
  assert.match(ok.markdown,/a\\\|b\.jpg/,'pipe escaped in Markdown');
  assert.match(ok.txt,/Attribution text ready: 1/);
  assert.equal(JSON.parse(ok.json).entries.length,2,
    'JSON keeps the entries array the importer reads');
  assert.equal(JSON.parse(ok.json).completenessPct,100);
  // Field-split collision: 'a|b'+'c' must not duplicate 'a'+'b|c'.
  const split=sourceRegisterAnalysis([
    {asset:'a|b',origin:'c',licence:'L'},
    {asset:'a',origin:'b|c',licence:'L'}]);
  assert.equal(split.duplicates,0);
  const bad=sourceRegisterExports([
    {asset:'x.jpg',origin:'',licence:'',recordedAt:'not-a-date'},
    null,'junk',42]);
  assert.match(bad.analysis.verdict,/^Warning/);
  assert.equal(bad.analysis.invalidRecordedDates,1);
  assert.ok(bad.analysis.reasons.some(r=>/unreadable recorded date/.test(r)));
  assert.match(bad.csv,/missing_fields/);
  assert.match(bad.csv,/origin\/licence/);
  assert.throws(()=>sourceRegisterAnalysis('x'),/list/);
});

test('E06 inventory: builder CSV, by-extension, cleaned rows only',()=>{
  const rows=[{name:'a|b.mp4',size:900,type:'video/mp4',sha256:'h1',
      secret:'SECRET'},
    {name:'b.mp4',size:50,type:'video/mp4',sha256:'h2'},
    {name:'c',size:50,type:'',sha256:'h2'},
    {name:'empty.txt',size:0,type:'text/plain',sha256:'h3'}];
  const ex=inventoryExports(rows,{generatedAt:'2026-12-19T00:00:00Z'});
  assert.match(ex.csv,/name,size_bytes,type,sha256,share_pct,empty,duplicate_content/);
  assert.match(ex.csv,/b\.mp4,50,video\/mp4,h2,5,false,true/);
  assert.match(ex.csv,/empty\.txt,0,text\/plain,h3,0,true,false/);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'raw caller fields must not leak');
  assert.match(ex.markdown,/## By extension/);
  assert.match(ex.markdown,/- \.mp4: 2 file\(s\), 950 bytes \(95%\)/);
  assert.match(ex.markdown,/a\\\|b\.mp4/);
  assert.match(ex.txt,/Average: 250 bytes/);
  const parsed=JSON.parse(ex.json);
  assert.equal(parsed.files.length,4,'JSON keeps files array for E10');
  assert.equal(parsed.byExtension[0].extension,'.mp4');
  const clean=inventoryExports([{name:'a.txt',size:10,sha256:'a'.repeat(64)},
    {name:'b.txt',size:11,sha256:'b'.repeat(64)},
    {name:'c.txt',size:12,sha256:'c'.repeat(64)}]);
  assert.match(clean.analysis.verdict,/^Passed/);
  assert.ok(clean.analysis.reasons.some(r=>/no empty files/.test(r)));
  const hostile=inventoryExports([{name:'evil\nname.txt',size:-5,
    sha256:''}]);
  assert.equal(hostile.analysis.totalBytes,0,'negative sizes clamp to 0');
  assert.ok(!hostile.txt.includes('evil\nname'),'txt lines stay single-line');
  assert.throws(()=>inventoryAnalysis([{name:'ok.txt',size:'x'}]),
    /finite/,'non-numeric size is refused, not guessed');
  assert.throws(()=>inventoryAnalysis([]),/non-empty/);
});

test('V01 metadata: txt facts, fuller CSV, passed reasons, hostile',()=>{
  const ex=videoMetadataExports({fileName:'ep|1.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60,
    lastModified:1766000000000},{generatedAt:'2026-12-19T00:00:00Z'});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/every browser-observable fact/.test(r)));
  assert.match(ex.txt,/Resolution: 1920×1080 \(2\.07 MP, Landscape/);
  assert.match(ex.txt,/Average bitrate: 1\.6 Mbps \(200000 bytes\/s/);
  assert.match(ex.txt,/Last modified: 2025-/);
  assert.match(ex.csv,/aspect_decimal,1\.7778/);
  assert.match(ex.csv,/orientation,Landscape/);
  assert.match(ex.csv,/bytes_per_second,200000/);
  assert.match(ex.markdown,/ep\\\|1\.mp4/);
  const unknown=videoMetadataExports({fileName:'x\n.mp4',width:1919.6,
    height:1080,sizeBytes:100,durationSec:-3,lastModified:-9});
  assert.equal(unknown.analysis.width,1920,'fractional width normalised');
  assert.equal(unknown.analysis.durationSec,null);
  assert.equal(unknown.analysis.averageBitrateMbps,null,
    'unknown duration stays null, never estimated');
  assert.equal(unknown.analysis.lastModified,null);
  assert.match(unknown.analysis.verdict,/^Warning/);
  assert.ok(!unknown.txt.includes('x\n.mp4'));
  assert.throws(()=>videoMetadataAnalysis({width:0,height:10}),/positive/);
});

test('I07 thumbnail: measured CSV, txt facts+fixes, passed reasons',()=>{
  const ok=thumbnailCheckExports({width:1280,height:720,sizeBytes:500000},
    {fileName:'t|1.jpg'});
  assert.match(ok.analysis.verdict,/^Passed/);
  assert.ok(ok.analysis.reasons.some(r=>/All 3 guidance checks passed/.test(r)));
  assert.match(ok.csv,/width,height,size_bytes,bytes_per_pixel/);
  assert.match(ok.csv,/1280,720,500000,0\.54,1,100,Passed/);
  assert.match(ok.txt,/Centre-crop to 16:9 retains 100%/);
  assert.match(ok.txt,/All 3 guidance checks passed/);
  const bad=thumbnailCheckExports({width:640.4,height:640,
    sizeBytes:3_000_000});
  assert.equal(bad.analysis.width,640);
  assert.match(bad.txt,/Fix:/,'txt carries the fix reasons');
  assert.match(bad.markdown,/Scale to 1280 wide: 2×/);
  assert.throws(()=>thumbnailCheckAnalysis({width:0,height:9,sizeBytes:1}),
    /positive/);
  assert.throws(()=>thumbnailCheckAnalysis({width:9,height:9,sizeBytes:-1}),
    /negative/);
});

test('A01 metadata: fuller CSV, passed reasons, hostile negatives',()=>{
  const ex=audioMetadataExports({fileName:'ep.mp3',type:'audio/mpeg',
    sizeBytes:960000,durationSec:60,sampleRate:48000,channels:2,
    samplesPerChannel:2880000});
  assert.match(ex.analysis.verdict,/^Passed/);
  assert.ok(ex.analysis.reasons.some(r=>/every decoded fact/.test(r)));
  assert.match(ex.csv,/layout,Stereo/);
  assert.match(ex.csv,/total_samples,5760000/);
  assert.match(ex.csv,/pcm_equivalent_kbps,1536/);
  assert.match(ex.csv,/duration_drift_sec,0/);
  const hostile=audioMetadataAnalysis({sizeBytes:100,durationSec:10,
    sampleRate:-48000,channels:-2,samplesPerChannel:-100});
  assert.equal(hostile.channels,null);
  assert.equal(hostile.decodedSampleRate,null);
  assert.equal(hostile.decodedPcmBytes16Bit,null,
    'no negative PCM size from hostile inputs');
  assert.match(hostile.verdict,/^Failed/);
  const silent=audioMetadataAnalysis({durationSec:0,channels:0});
  assert.match(silent.verdict,/^Failed/);
  assert.ok(silent.reasons.length>0);
});

test('D05 organiser: CSV records removed pages, count lines',()=>{
  const ex=organizePlanExports([{page:2},{page:1,rotate:90},
    {page:3,remove:true}],{fileName:'doc.pdf'});
  assert.match(ex.csv,/output_position,original_page,rotate_degrees,moved,removed/);
  assert.match(ex.csv,/,3,0,false,true/,'removed page present in CSV');
  assert.match(ex.txt,/Pages: 3 planned · 2 kept · 1 removed · 1 rotated/);
  assert.match(ex.txt,/Removed pages: 3/);
  const a=organizePlanAnalysis([{page:1,remove:true},{page:2,remove:true}]);
  assert.match(a.verdict,/^Not ready/);
  assert.equal(a.planRows.length,2);
  assert.equal(a.planRows[0].outputPosition,null);
  assert.throws(()=>organizePlanAnalysis([{page:1,rotate:'x'}]),
    /multiple of 90|finite|number/i);
});

test('I03/I12: derived flags cannot be hidden, format validated',()=>{
  const lying=resizeAnalysis({srcW:800,srcH:600,width:1600,height:1200,
    upscale:false,aspectChanged:false,tooLarge:false});
  assert.equal(lying.upscale,true,'upscale derived from geometry');
  assert.match(lying.verdict,/^Warning — upscaling/);
  assert.ok(lying.reasons.some(r=>/upscaling adds no detail/i.test(r)));
  const huge=resizeExports({srcW:1000,srcH:1000,width:9000,height:9000});
  assert.equal(huge.analysis.tooLarge,true);
  assert.match(huge.csv,/too_large,true/);
  assert.match(huge.csv,/src_megapixels,1/);
  const stretch=resizeAnalysis({srcW:1000,srcH:1000,width:1000,height:500});
  assert.equal(stretch.aspectChanged,true);
  assert.match(stretch.verdict,/aspect ratio changes/);
  assert.throws(()=>rotateAnalysis({width:100,height:50,degrees:45,
    format:'image/gif'}),/image\/png, image\/jpeg or image\/webp/);
  const rot=rotateExports({width:9000,height:9000,degrees:45});
  assert.match(rot.csv,/too_large,true/);
  assert.match(rot.csv,/output_megapixels,/);
  const right=rotateAnalysis({width:100,height:50,degrees:-90});
  assert.equal(right.degrees,270);
  assert.ok(right.reasons.some(r=>/Right-angle/.test(r)));
});

test('round25 wiring: builders and live reasons reachable in handlers',()=>{
  const delivery=read('js/tools/delivery.js'),
    image=read('js/tools/image.js')+['encode','geometry','inspect','compose'].map(g=>read(`js/tools/image-${g}.js`)).join(''); /* Round 49 group modules */
  assert.match(delivery,/sourceRegisterExports\(entries,\{generatedAt:new Date\(\)\.toISOString\(\)\}\)\.json/);
  assert.match(delivery,/sourceRegisterExports\(entries,\{generatedAt:new Date\(\)\.toISOString\(\)\}\)\.csv/);
  assert.match(delivery,/sourceRegisterExports\(entries,\{generatedAt:new Date\(\)\.toISOString\(\)\}\)\.txt/);
  assert.match(delivery,/t\('delivery\.e09\.reportDownloaded'\)/);
  assert.match(delivery,/buildInv\(\)\.csv,'file-inventory\.csv'/);
  assert.match(delivery,/buildInv\(\)\.json,'file-inventory\.json'/);
  assert.match(delivery,/buildInv\(\)\.markdown,'file-inventory\.md'/);
  assert.ok(!delivery.includes("'# File inventory"),
    'hand-rolled E06 Markdown is gone');
  assert.ok(image.includes('downloadText(build().json,'),
    'I07 JSON comes from the builder');
  assert.ok(!image.includes("tool:'I07'"),
    'hand-rolled I07 JSON is gone');
  assert.match(image,/buildResize\(\)\.analysis\.reasons\.map\(x=>\[t\('image\.common\.note'\),x\]\)/);
  assert.match(image,/buildRotate\(\)\.analysis\.reasons\.map\(x=>\[t\('image\.common\.note'\),x\]\)/);
  // The one new UI label is catalogued in the owning lazy catalogue.
  assert.match(read('js/lib/i18n-delivery.js'),
    /'delivery\.e09\.reportDownloaded':'Source register report/);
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

test('round25 budgets: affected studio lazy extras stay ≤55,000 gz',()=>{
  const homeJs=staticGraph('js/app.js');
  for(const studio of ['video','image','audio','document','delivery']){
    const extra=staticGraph(`js/tools/${studio}.js`)
      .filter(f=>!homeJs.includes(f));
    const total=extra.reduce((a,f)=>a+gz(f),0);
    assert.ok(total<=55_000,
      `${studio} lazy extra gz ${total} > 55000 budget`);
  }
});
