// Round 39 worker A: large-files follow-ups (docs/LARGE-FILES.md).
// Synthetic metadata / fake-Blob only — no GB fixtures, no browser
// claim. Proves: 2 GiB E01/E08 total guard enforced before reading,
// ZIP32 limits before reading, streaming E01 builder inputs,
// hash cancel/progress wiring core, GiB limit formatting, and
// Passport per-kind decode gating.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatLimitMB,formatBytes} from '../js/lib/format.js';
import {toolById,ZIP_PACKAGE_TOTAL_LIMIT_MB,
  ZIP_PACKAGE_TOTAL_LIMIT_BYTES} from '../js/lib/registry.js';
import {buildZipBlob,planZipEntries,ZIP32_MAX_BYTES,
  ZIP32_MAX_ENTRIES,ZIP_DEFLATE_MAX_ENTRY_BYTES} from '../js/lib/zip.js';
import {MAX_ZIP_BYTES,MAX_ZIP_LIMIT_MB,hashFilesWithProgress,
  isCancelledError} from '../js/tools/delivery.js';
import {PASSPORT_LIMITS,passportAssetGate,detectKind}
  from '../js/passport.js';
import {DELIVERY_MESSAGES_EN} from '../js/lib/i18n-delivery.js';
import {DOCUMENT_MESSAGES_EN} from '../js/lib/i18n-document.js';
import {PASSPORT_MESSAGES_EN} from '../js/lib/i18n-passport.js';

const MiB=1024*1024,GiB=1024*MiB;
const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');

test('format: GiB limit labels, MB below 1 GiB, never fabricated',()=>{
  assert.equal(formatLimitMB(8192),'8 GiB');
  assert.equal(formatLimitMB(2048),'2 GiB');
  assert.equal(formatLimitMB(1024),'1 GiB');
  assert.equal(formatLimitMB(1536),'1.5 GiB');
  assert.equal(formatLimitMB(500),'500 MB');
  assert.equal(formatLimitMB(5),'5 MB');
  assert.equal(formatLimitMB(0),'—');
  assert.equal(formatLimitMB(NaN),'—');
  assert.equal(formatLimitMB(undefined),'—');
  // formatBytes behaviour is unchanged for existing exports.
  assert.equal(formatBytes(8192*MiB),'8.0 GB');
});

test('registry: E01/E08 2 GiB, streaming tools 8 GiB label',()=>{
  for(const id of ['E01','E08']){
    assert.equal(toolById(id).limitMB,2048,id);
    assert.equal(toolById(id).limitLabel,'2 GiB',id);
  }
  for(const id of ['D11','E02','E03','E04','E05','E06','E07','E12'])
    assert.equal(toolById(id).limitLabel,'8 GiB',id);
  assert.equal(toolById('V01').limitLabel,'500 MB');
  // One guard value everywhere delivery enforces it.
  assert.equal(MAX_ZIP_LIMIT_MB,ZIP_PACKAGE_TOTAL_LIMIT_MB);
  assert.equal(MAX_ZIP_BYTES,ZIP_PACKAGE_TOTAL_LIMIT_BYTES);
  assert.equal(MAX_ZIP_BYTES,2*GiB);
  assert.ok(MAX_ZIP_BYTES<ZIP32_MAX_BYTES,
    'total guard stays below the ZIP32 format ceiling');
});

test('zip: total guard + ZIP32 limits enforced before any read',async()=>{
  let slices=0;
  const guarded={size:3*GiB,
    slice(){slices++;throw new Error('read attempted');},
    arrayBuffer:async()=>{throw new Error('whole read attempted');}};
  // Over the 2 GiB total guard: rejected from metadata alone.
  await assert.rejects(buildZipBlob([{name:'master.mov',blob:guarded}],
    {maxTotalBytes:MAX_ZIP_BYTES}),
    e=>e.code==='output-too-large');
  assert.equal(slices,0);
  // Exactly at the guard passes planning (cancel before scanning).
  const ctl=new AbortController();ctl.abort();
  await assert.rejects(buildZipBlob(
    [{name:'a.bin',blob:{...guarded,size:MAX_ZIP_BYTES}}],
    {maxTotalBytes:MAX_ZIP_BYTES,signal:ctl.signal}),
    e=>e.code==='cancelled');
  assert.equal(slices,0);
  // ZIP32: entry, archive and entry-count ceilings, pre-read.
  await assert.rejects(buildZipBlob(
    [{name:'a',blob:{...guarded,size:ZIP32_MAX_BYTES+1}}]),
    /too large for ZIP32/);
  await assert.rejects(buildZipBlob([
    {name:'a',blob:{...guarded,size:3*GiB}},
    {name:'b',blob:{...guarded,size:2*GiB}}]),/4 GB ZIP32 limit/);
  await assert.rejects(buildZipBlob(Array.from(
    {length:ZIP32_MAX_ENTRIES+1},
    (_,i)=>({name:'f'+i,blob:{...guarded,size:0}}))),
    /Too many files for ZIP32/);
  assert.equal(slices,0);
  assert.equal(ZIP_DEFLATE_MAX_ENTRY_BYTES,256*MiB);
});

test('zip: signal cancel mid-scan, bounded slices, no archive',async()=>{
  const data=new Uint8Array(600000).fill(7);
  const ctl=new AbortController();const progress=[];
  await assert.rejects(buildZipBlob(
    [{name:'a.bin',blob:new Blob([data])}],
    {chunkBytes:64*1024,signal:ctl.signal,
     onProgress:p=>{progress.push(p.done);ctl.abort();}}),
    e=>e.code==='cancelled'&&e.name==='AbortError');
  assert.ok(progress.length>=1&&progress[0]<=64*1024);
});

test('E01 path: Blob-referenced streaming build, no whole reads',async()=>{
  // A Blob whose whole-file arrayBuffer() throws: only slice reads
  // (CRC scan / deflate) may touch the bytes, as in E01's handler.
  class GuardedBlob extends Blob{
    async arrayBuffer(){throw new Error('whole-file read attempted');}
  }
  const payload=new Uint8Array(200000).fill(65);
  const built=await buildZipBlob(
    [{name:'renamed-001.txt',blob:new GuardedBlob([payload])}],
    {maxTotalBytes:MAX_ZIP_BYTES,compress:true});
  assert.equal(built.entries[0].name,'renamed-001.txt');
  assert.equal(built.totalBytes,payload.length);
  assert.equal(built.blob.size,built.archiveBytes);
  if(typeof CompressionStream==='function'){
    assert.equal(built.compressionUsed,true);
    assert.equal(built.entries[0].method,8);
  }
  // Handler wiring: streaming builder + Blob inputs, no arrayBuffer.
  const delivery=src('../js/tools/delivery.js');
  assert.match(delivery,/buildZipBlob\(\s*\n?\s*files\.map\(\(f,i\)=>\(\{name:names\[i\]\.to,blob:f\}\)\)/);
  assert.doesNotMatch(delivery,/files\[i\]\.arrayBuffer\(\)/);
  assert.doesNotMatch(delivery,/createZipBlob\(parts\)/);
});

test('hash wiring core: progress is real bytes, cancel yields no rows',async()=>{
  const reads=[];
  const fake=(name,size)=>({name,size,type:'application/octet-stream',
    slice(start,end){reads.push(end-start);
      return {arrayBuffer:async()=>
        new Uint8Array(end-start).fill(3).buffer};}});
  const ctl=new AbortController();const seen=[];
  await assert.rejects(hashFilesWithProgress(
    [fake('big.mov',40*MiB),fake('b.bin',10)],
    {signal:ctl.signal,onProgress:(done,total)=>{
      seen.push([done,total]);
      if(done>=2*MiB)ctl.abort();}}),
    e=>isCancelledError(e));
  assert.ok(seen.length>=2);
  assert.ok(seen.every(([,total])=>total===40*MiB+10));
  assert.ok(reads.every(n=>n<=MiB),'slice reads stay bounded');
  // Pre-aborted: nothing read at all.
  reads.length=0;
  const pre=new AbortController();pre.abort();
  await assert.rejects(hashFilesWithProgress([fake('x',5)],
    {signal:pre.signal}),e=>isCancelledError(e));
  assert.equal(reads.length,0);
  // Success path returns hashed rows in order.
  const rows=await hashFilesWithProgress(
    [{name:'a.txt',size:3,type:'text/plain',
      slice:(a,b)=>new Blob(['abc']).slice(a,b),
      arrayBuffer:async()=>new TextEncoder().encode('abc').buffer}]);
  assert.equal(rows[0].sha256,
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('handlers: cancel/progress wired E04-E07/E12/E05/E01/E08/D11',()=>{
  const delivery=src('../js/tools/delivery.js');
  // E04/E06/E07/E12 share hashWithCancel; E05 hashes with signal.
  assert.equal((delivery.match(/await hashWithCancel\(files,out,st\)/g)||[])
    .length,4);
  assert.match(delivery,/sha256Hex\(file,\{signal:panel\.signal/);
  assert.match(delivery,/hashingCancelled/);
  // Cancel buttons start disabled (E01/E08) / disable on press and
  // in finally, so state never claims a live cancel that is not.
  assert.ok((delivery.match(/cancelBtn\.disabled=true/g)||[]).length>=6);
  assert.match(delivery,/maxTotalBytes:MAX_ZIP_BYTES/);
  const documentJs=src('../js/tools/document.js');
  const d11=documentJs.slice(documentJs.indexOf('D11:'),
    documentJs.indexOf('D12:'));
  assert.match(d11,/signal:controller\.signal/);
  assert.match(d11,/document\.d11\.hashingCancelled/);
  assert.match(d11,/cancelBtn\.disabled=true/);
});

test('passport: per-kind gates — hash 8 GiB, decode caps kept',()=>{
  assert.equal(PASSPORT_LIMITS.assetFileMB,8192);
  assert.equal(PASSPORT_LIMITS.audioDecodeMB,150);
  assert.equal(PASSPORT_LIMITS.captionInspectMB,10);
  assert.equal(PASSPORT_LIMITS.pdfPageCountMB,100);
  assert.equal(PASSPORT_LIMITS.videoDecodeMB,500);
  assert.equal(PASSPORT_LIMITS.imageDecodeMB,500);
  const cases=[
    // [kind, size, admitted, decode, path]
    ['file',7*GiB,true,false,'hash-only'],
    ['file',8192*MiB,true,false,'hash-only'],
    ['file',8192*MiB+1,false,false,'hash-only'],
    ['audio',150*MiB,true,true,'hash+decode'],
    ['audio',151*MiB,true,false,'hash-only-over-decode-cap'],
    ['audio',4*GiB,true,false,'hash-only-over-decode-cap'],
    ['captions',10*MiB,true,true,'hash+decode'],
    ['captions',11*MiB,true,false,'hash-only-over-decode-cap'],
    ['document',100*MiB,true,true,'hash+decode'],
    ['document',2*GiB,true,false,'hash-only-over-decode-cap'],
    ['video',500*MiB,true,true,'hash+decode'],
    ['video',3*GiB,true,false,'hash-only-over-decode-cap'],
    ['image',501*MiB,true,false,'hash-only-over-decode-cap'],
    ['video',9*GiB,false,false,'hash-only-over-decode-cap'],
  ];
  for(const [kind,size,admitted,decode,path] of cases){
    const gate=passportAssetGate(kind,size);
    assert.equal(gate.admitted,admitted,`${kind} ${size} admitted`);
    assert.equal(gate.decode,decode,`${kind} ${size} decode`);
    assert.equal(gate.path,path,`${kind} ${size} path`);
    assert.equal(gate.admissionMB,8192);
  }
  assert.equal(passportAssetGate('audio',-1).path,'invalid-size');
  assert.equal(passportAssetGate('audio',NaN).admitted,false);
  assert.equal(detectKind({name:'master.mov',type:''}),'video');
  assert.equal(detectKind({name:'mix.wav',type:''}),'audio');
  assert.equal(detectKind({name:'subs.srt',type:''}),'captions');
  assert.equal(detectKind({name:'deck.pdf',type:''}),'document');
  assert.equal(detectKind({name:'archive.zip',type:''}),'file');
});

test('copy: guards/hints state the real limit + storage cost',()=>{
  for(const key of ['delivery.e01.errZipGuard',
      'delivery.e08.errZipGuard','delivery.e08.hint']){
    assert.match(DELIVERY_MESSAGES_EN[key],/\{limit\}/,key);
    assert.doesNotMatch(DELIVERY_MESSAGES_EN[key],/200 MB/,key);
    assert.match(DELIVERY_MESSAGES_EN[key],
      /browser storage/,key);
  }
  assert.match(DELIVERY_MESSAGES_EN['delivery.common.errOverLimit'],
    /\{limit\} local-processing/);
  assert.match(DELIVERY_MESSAGES_EN['delivery.common.hashingCancelled'],
    /No results/);
  assert.match(DOCUMENT_MESSAGES_EN['document.d11.hashingCancelled'],
    /No inventory/);
  assert.match(PASSPORT_MESSAGES_EN['passport.assets.largeHint'],
    /\{limit\}.*streaming SHA-256/s);
  assert.match(PASSPORT_MESSAGES_EN['passport.inspect.videoTooLarge'],
    /not decoded.*not measured/s);
  assert.match(PASSPORT_MESSAGES_EN['passport.inspect.imageTooLarge'],
    /not decoded.*not measured/s);
  // Plan builder receives the guard explicitly from delivery.js on
  // every call, so its (coordinator-owned) default cannot drift
  // the user-facing plan away from the packaging guard.
  const delivery=src('../js/tools/delivery.js');
  assert.match(delivery,
    /zipPackagePlan\(files,\{folder:folder\.value,maxTotalBytes:MAX_ZIP_BYTES\}\)/);
  assert.ok(planZipEntries([{name:'a',size:2*GiB}]).totalBytes===2*GiB);
});

test('integration: analysis default, GiB shell copy, ZIP CSV BOM',async()=>{
  const {zipPackagePlan}=await import(
    '../js/lib/delivery-analysis-package.js');
  // Default guard now matches the 2 GiB E01/E08 handler guard:
  // a 300 MiB plan is within guard, 3 GiB is over it.
  const f=mb=>[{name:'a.bin',size:mb*MiB}];
  assert.equal(zipPackagePlan(f(300)).overGuard,false);
  assert.equal(zipPackagePlan(f(3072)).overGuard,true);
  // Shell surfaces print limitLabel (GiB), never raw 8192 MB.
  for(const rel of ['../js/ui.js','../js/app.js','../js/pages.js']){
    assert.ok(!/\$\{limitMB\} MB|limit:tool\.limitMB|limitMB\)\} MB/
      .test(src(rel)),`${rel} still prints raw MB limit`);}
  assert.match(src('../js/app.js'),/limit:tool\.limitLabel/);
  assert.match(src('../js/pages.js'),/≤\$\{tool\.limitLabel\}/);
  // Passport ZIP CSVs carry the same UTF-8 BOM as direct downloads.
  const passport=src('../js/passport.js');
  for(const name of ['inventory.csv','passport-summary.csv',
      'sources.csv'])
    assert.ok(passport.includes("name:'"+name+"',data:enc.encode('\\uFEFF'+"),
      name+' in ZIP lacks BOM');
});
