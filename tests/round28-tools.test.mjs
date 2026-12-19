// Round 28 pass 27 tool deepening: V08/V03/V11/V07/A08/D04/D01/E12 —
// the oldest untouched non-image tools (V08 pass 15; V03/V11/A08/
// D04/E12 pass 16; V07/D01 pass 17; none deepened in passes 24-26).
// Passed-reasons, derived-not-trusted facts (clipped zone union,
// crop-area retained share, selection geometry, row-derived delivery
// counts), unknown stays null, hostile-input normalisation, fuller
// JSON/CSV/Markdown/txt of measured facts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {safeZonePlan,safeZoneExports,aspectRatioAnalysis,
  aspectRatioExports,sizeEstimateAnalysis,sizeEstimateExports,
  contactSheetAnalysis,contactSheetExports}
  from '../js/lib/analysis-video.js';
import {trimAnalysis,trimExports} from '../js/lib/analysis-audio.js';
import {extractAnalysis,extractExports,pdfMetadataAnalysis,
  pdfMetadataExports} from '../js/lib/analysis-document.js';
import {deliveryReportAnalysis,deliveryReportExports}
  from '../js/lib/analysis-delivery.js';
import {deliveryReportData} from '../js/tools/delivery.js';
import {VIDEO_MESSAGES_EN} from '../js/lib/i18n-video.js';
import {AUDIO_MESSAGES_EN} from '../js/lib/i18n-audio.js';
import {DOCUMENT_MESSAGES_EN} from '../js/lib/i18n-document.js';
import {DELIVERY_MESSAGES_EN} from '../js/lib/i18n-delivery.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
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
const lazyExtra=studio=>{
  const home=new Set(staticGraph('js/app.js'));
  return staticGraph(`js/tools/${studio}.js`)
    .filter(f=>!home.has(f));
};

test('lazy extras stay within 55,000 after pass 27',()=>{
  for(const studio of ['video','audio','document','delivery']){
    const total=lazyExtra(studio).reduce((a,f)=>a+gz(f),0);
    assert.ok(total<=55_000,`${studio} lazy extra ${total} > 55000`);
  }
});

test('V08 safe zones: clipped union, passed reason, hostile preset',()=>{
  const ok=safeZonePlan({preset:'shorts',width:1080,height:1920,zones:[
    ['Top UI',0,0,100,12],['Bottom',0,78,100,22],
    ['Rail',86,45,14,35]]});
  assert.equal(ok.clearPct,61.4);
  assert.ok(ok.reasons.some(r=>/stays clear of all 3/.test(r)),
    'passed/ready reason present');
  assert.equal(ok.largestZone,'Bottom');
  assert.deepEqual(ok.outsideZones,[]);
  // Out-of-frame zone is clipped: clear area can never go negative
  // or count area outside the frame.
  const out=safeZonePlan({preset:'landscape',width:1920,height:1080,
    zones:[['Huge\nzone',-50,-50,200,200]]});
  assert.equal(out.clearPct,0);
  assert.equal(out.zones[0].label,'zone 1'); // Round 73 pass 68: control-char label dropped whole
  assert.equal(out.zones[0].widthPx,1920);
  assert.match(out.verdict,/extends outside/);
  const bogus=safeZonePlan({preset:'__proto__',width:100,height:100,
    zones:[['a',0,0,10,10]]});
  assert.equal(bogus.preset,'custom');
  assert.match(bogus.verdict,/unrecognised/);
  const ex=safeZoneExports({preset:'landscape',width:1920,height:1080,
    zones:[['Top',0,0,100,10]]},{fileName:'v\n.mp4'});
  assert.match(ex.csv,/outside_frame,preset,clear_pct,obscured_pct,verdict/);
  assert.match(ex.txt,/Obscured: 10%/);
  assert.ok(!ex.txt.includes('v\n.mp4'));
});

test('V03 aspect: retained derived from crop area, not caller %',()=>{
  const lying=aspectRatioAnalysis({width:1920,height:1080,crops:[
    {name:'9:16',width:608,height:1080,retainedPercent:99},
    {name:'16:9',width:1920,height:1080,retainedPercent:1}]});
  assert.equal(lying.crops[0].retainedPercent,31.7);
  assert.equal(lying.crops[0].retainedDerived,true);
  assert.equal(lying.bestCrop,'16:9');
  assert.equal(lying.bestRetainedPercent,100);
  assert.equal(lying.exactRatio,'16:9');
  assert.equal(lying.losslessCrops,1);
  assert.ok(lying.reasons.some(r=>/retain the whole frame/.test(r)));
  const hostile=aspectRatioAnalysis({width:1000.4,height:1000,crops:[
    {name:'big\ncrop',width:2000,height:1000,retainedPercent:50},
    {name:'neg',width:-5,height:0,retainedPercent:25}]});
  assert.equal(hostile.width,1000);
  assert.equal(hostile.crops[0].retainedPercent,100,'capped');
  assert.equal(hostile.crops[0].oversize,true);
  assert.equal(hostile.crops[1].width,null);
  assert.equal(hostile.crops[1].retainedPercent,25,'fallback % kept');
  const ex=aspectRatioExports({width:1920,height:1080,crops:[
    {name:'16:9',width:1920,height:1080,retainedPercent:100}]},
    {fileName:'a\n.mp4'});
  assert.match(ex.csv,/retained_derived,source_width/);
  assert.match(ex.txt,/Best crop: 16:9/);
  assert.ok(!ex.txt.includes('a\n.mp4'));
});

test('V11 size: shares/utilisation derived, zero bitrate warned',()=>{
  const a=sizeEstimateAnalysis({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:2e9});
  assert.equal(a.estimatedBytes,1214400000);
  assert.equal(a.videoBytes+a.audioBytes,a.estimatedBytes);
  assert.equal(a.audioSharePct,1.2);
  assert.equal(a.targetUtilisationPct,60.7);
  assert.equal(a.totalMbps,16.192);
  assert.ok(a.reasons.some(r=>/Audio is 1\.2%/.test(r)));
  const zero=sizeEstimateAnalysis({durationSec:60,videoMbps:0,
    audioKbps:0,targetBytes:1000});
  assert.equal(zero.estimatedBytes,0);
  assert.equal(zero.audioSharePct,null,'no share of nothing');
  assert.match(zero.verdict,/both bitrates are zero/);
  const frac=sizeEstimateAnalysis({durationSec:10,videoMbps:1,
    targetBytes:1000.9});
  assert.equal(frac.targetBytes,1000,'target is whole bytes');
  const ex=sizeEstimateExports({durationSec:600,videoMbps:16,
    audioKbps:192,targetBytes:500e6});
  assert.match(ex.csv,/target_utilisation_pct,242\.9/);
  assert.match(ex.csv,/audio_share_pct,1\.2/);
  assert.match(ex.txt,/Utilisation: 242\.9%/);
});

test('V07 contact sheet: grid facts, quality, format whitelist',()=>{
  const a=contactSheetAnalysis({durationSec:120,count:10,cols:4,
    width:1920,height:1080,format:'image/jpeg',qualityPct:88});
  assert.equal(a.rows,3);
  assert.equal(a.emptyCells,2);
  assert.equal(a.qualityPct,88);
  assert.equal(a.firstTimeSec,6);
  assert.equal(a.lastTimeSec,114);
  assert.equal(a.sheetRgbaBytes,a.sheetWidth*a.sheetHeight*4);
  assert.ok(a.reasons.some(r=>/empty cell/.test(r)));
  assert.ok(a.reasons.some(r=>/fits the canvas guard/.test(r)),
    'passed reason present');
  const png=contactSheetAnalysis({durationSec:60,count:4,cols:2,
    width:640,height:360,format:'image/png',qualityPct:50});
  assert.equal(png.qualityPct,null,'PNG has no JPEG quality fact');
  assert.throws(()=>contactSheetAnalysis({durationSec:60,count:4,
    width:640,height:360,format:'image/gif'}),/format must be/);
  const ex=contactSheetExports({durationSec:120,count:4,cols:2,
    width:1920,height:1080,qualityPct:88},{fileName:'v\n.mp4'});
  assert.match(ex.csv,/row,column,sheet_width,sheet_height,format,quality_pct,verdict/);
  assert.match(ex.txt,/empty cell/);
  assert.ok(!ex.txt.includes('v\n.mp4'));
});

test('A08 trim: geometry derived, end clamped, fade derived',()=>{
  const lying=trimAnalysis({durationSec:60,start:10,end:40,
    keptSec:999,removedSec:0,keptPercent:1,wavBytes:-5,fadeSec:0.01});
  assert.equal(lying.keptSec,30,'caller keptSec not trusted');
  assert.equal(lying.removedSec,30);
  assert.equal(lying.keptPercent,50);
  assert.equal(lying.removedBeforeSec,10);
  assert.equal(lying.removedAfterSec,20);
  assert.equal(lying.wavBytes,null,'negative size is unknown');
  assert.ok(lying.reasons.some(r=>/click-guard fades/.test(r)));
  const clamped=trimAnalysis({durationSec:10,start:8,end:99,
    fadeSec:0,requestedFadeSec:5,channels:2,sampleRate:48000});
  assert.equal(clamped.end,10);
  assert.equal(clamped.endClamped,true);
  assert.equal(clamped.fadeSec,1,'clamped to half the selection');
  assert.equal(clamped.fadeClamped,true);
  assert.equal(clamped.wavBytes,44+2*48000*2*2);
  assert.throws(()=>trimAnalysis({durationSec:10,start:-1,end:5}),
    /start must be 0/);
  assert.throws(()=>trimAnalysis({durationSec:10,start:0,end:5,
    fadeSec:-1}),/cannot be negative/);
  const ex=trimExports({durationSec:60,start:10,end:40,fadeSec:0.01},
    {fileName:'a\n.wav'});
  assert.match(ex.csv,/removed_before_sec,10/);
  assert.match(ex.txt,/Removing: 10s before/);
  assert.ok(!ex.txt.includes('a\n.wav'));
});

test('D04 extract: omitted/extra derived, dup list sanitised',()=>{
  const lying=extractAnalysis({total:20,pageCount:5,uniquePages:5,
    omittedCount:0,duplicatedPages:[2,2,99,'x'],label:'1\n2'});
  assert.equal(lying.omittedCount,15,'caller omitted not trusted');
  assert.equal(lying.extraCopies,0);
  assert.deepEqual(lying.duplicatedPages,[],
    'no extra copies: caller dup list cannot invent duplication');
  assert.equal(lying.label,'1 2');
  const dup=extractAnalysis({total:10,pageCount:4,uniquePages:3,
    duplicatedPages:[3,3,0,11],label:'1, 2, 3, 3'});
  assert.deepEqual(dup.duplicatedPages,[3]);
  assert.equal(dup.extraCopies,1);
  assert.match(dup.verdict,/duplicated/);
  assert.throws(()=>extractAnalysis({total:10,pageCount:2,
    uniquePages:3}),/inconsistent/);
  const ex=extractExports({total:10,pageCount:6,uniquePages:6,
    label:'1-6'},{fileName:'d\n.pdf'});
  assert.match(ex.csv,/extra_copies,0/);
  assert.match(ex.txt,/Extra copies: 0/);
  assert.ok(!ex.txt.includes('d\n.pdf'));
});

test('D01 metadata: hostile counts unknown, scanned share derived',()=>{
  const a=pdfMetadataAnalysis({pages:3000,sizeBytes:9000000,
    title:'T\ninjected',author:'A',subject:'S',keywords:'k',
    creator:'C',distinctSizeCount:3,scannedPages:2000});
  assert.equal(a.title,'T injected','declared strings single-line');
  assert.equal(a.scannedPct,66.7);
  assert.equal(a.declaredFieldCount,5);
  assert.ok(a.reasons.some(r=>/bytes per page/.test(r)));
  const hostile=pdfMetadataAnalysis({pages:-4,sizeBytes:-100,
    title:'T',author:'A',subject:'S',keywords:'k',
    distinctSizeCount:-1,scannedPages:999});
  assert.equal(hostile.pages,null,'negative pages unknown, not 0');
  assert.equal(hostile.sizeBytes,null);
  assert.equal(hostile.bytesPerPage,null);
  assert.equal(hostile.distinctSizeCount,null);
  assert.match(hostile.verdict,/page count unknown/);
  const ex=pdfMetadataExports({pages:3,sizeBytes:9000,title:'a|b'},
    {fileName:'d\n.pdf'});
  assert.match(ex.csv,/scanned_pct/);
  assert.match(ex.txt,/No document text content/);
  assert.ok(!ex.txt.includes('d\n.pdf'));
});

test('E12 delivery: counts derived from rows, verdict reflects issues',()=>{
  const sha='a'.repeat(64);
  const a=deliveryReportAnalysis({fileCount:99,totalBytes:1,
    duplicateNames:[],emptyFiles:[],warnings:[],client:'C',
    project:'P',rows:[
      {name:'a.txt',size:100,sha256:sha},
      {name:'a.txt',size:100,sha256:sha},
      {name:'empty.txt',size:0,sha256:'not-a-hash'}]});
  assert.equal(a.fileCount,3,'caller count not trusted');
  assert.equal(a.totalBytes,200);
  assert.deepEqual(a.duplicateNames,['a.txt']);
  assert.equal(a.duplicateContentGroups,1);
  assert.equal(a.emptyCount,1);
  assert.equal(a.invalidHashCount,1);
  assert.match(a.verdict,/^Warning/);
  assert.equal(a.largestFile.sharePct,50);
  // Legacy no-rows call: empty warnings cannot pass known issues.
  const legacy=deliveryReportAnalysis({fileCount:2,totalBytes:10,
    duplicateNames:['x\n.txt'],warnings:[],client:'C',project:'P'});
  assert.match(legacy.verdict,/^Warning/);
  assert.deepEqual(legacy.duplicateNames,[]); // Round 73 pass 68: control-char name dropped whole
  const clean=deliveryReportExports({rows:[
      {name:'a.txt',size:100,sha256:sha},
      {name:'b.txt',size:300,sha256:'b'.repeat(64)}],
    fileCount:2,totalBytes:400,client:'C',project:'P'});
  assert.match(clean.analysis.verdict,/^Passed/);
  assert.ok(clean.analysis.reasons.some(r=>
    /No empty files, duplicate names/.test(r)),'passed reason');
  assert.match(clean.csv,/share_pct,empty,hash_valid,verdict/);
  assert.match(clean.csv,/b\.txt,300,b{64},75,false,true/);
  assert.match(clean.txt,/Largest: b\.txt/);
  assert.throws(()=>deliveryReportExports({rows:[
    {name:'a',size:-1,sha256:sha}],client:'C',project:'P'}),
    /size must be 0 or more/);
  const data=deliveryReportData([
    {name:'a|b.txt',size:5,sha256:sha},
    {name:'c.txt',size:0,sha256:'c'.repeat(64)}],
    {client:'C',project:'P',notes:'SECRET note',
     generatedAt:'2026-12-19T00:00:00Z'});
  assert.equal(data.largestFile.name,'a|b.txt');
  assert.equal(data.averageBytes,3);
  assert.match(data.markdown,/Largest: a\\\|b\.txt/);
  assert.equal(data.json.duplicateContentGroups,0);
});

test('pass 27 wiring + catalogue keys with placeholder parity',()=>{
  const video=read('js/tools/video.js'),audio=read('js/tools/audio.js'),
    doc=read('js/tools/document.js'),del=read('js/tools/delivery.js');
  for(const k of ['video.v03.frameFacts','video.v07.sheetFacts',
    'video.v08.zoneFacts','video.v11.targetFacts'])
    assert.ok(video.includes(`t('${k}')`),k);
  assert.ok(video.includes('qualityPct:num(quality.value,NaN)'),
    'V07 quality reaches the plan');
  assert.ok(audio.includes("t('audio.a08.removedSplit')"));
  assert.ok(audio.includes('requestedFadeSec:num(fadeMs.value,NaN)/1000'));
  assert.ok(doc.includes("t('document.d01.scannedFacts')"));
  assert.ok(doc.includes("t('document.d04.extraCopies')"));
  assert.ok(del.includes("t('delivery.e12.largestFile')"));
  assert.ok(del.includes("a.verdict.startsWith('Warning')"));
  const fresh=[
    [VIDEO_MESSAGES_EN,'video.v03.frameFactsValue',['mp','crop','pct']],
    [VIDEO_MESSAGES_EN,'video.v07.sheetFactsValue',
      ['width','height','mp','empty']],
    [VIDEO_MESSAGES_EN,'video.v08.zoneFactsValue',
      ['count','zone','pct','obscured']],
    [VIDEO_MESSAGES_EN,'video.v11.targetFactsValue',['pct','size']],
    [AUDIO_MESSAGES_EN,'audio.a08.removedSplitValue',['before','after']],
    [DOCUMENT_MESSAGES_EN,'document.d01.scannedFactsValue',
      ['scanned','pages','pct','distinct']],
    [DOCUMENT_MESSAGES_EN,'document.d04.extraCopiesValue',
      ['count','output','unique']],
    [DELIVERY_MESSAGES_EN,'delivery.e12.largestFileValue',
      ['name','size','pct']]];
  for(const [cat,key,ph] of fresh){
    assert.ok(cat[key],key);
    assert.deepEqual([...cat[key].matchAll(/\{(\w+)\}/g)]
      .map(m=>m[1]).sort(),[...ph].sort(),key);
  }
});
