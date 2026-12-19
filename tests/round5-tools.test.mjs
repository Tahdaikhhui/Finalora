// Round 5 tool-deepening pure logic: alpha stats, target-size quality
// search (measured encodes only), centre-crop geometry, thumbnail facts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {alphaStats,findQualityForTarget,cropToRatio,thumbnailFacts}
  from '../js/lib/image-math.js';

test('alphaStats counts sampled transparent/translucent/opaque',()=>{
  const rgba=new Uint8ClampedArray([
    255,0,0,255, 0,255,0,0, 0,0,255,128, 9,9,9,255]);
  const s=alphaStats(rgba,{sampleStep:1});
  assert.equal(s.sampled,4);
  assert.equal(s.transparent,1);assert.equal(s.translucent,1);
  assert.equal(s.opaque,2);assert.equal(s.hasAlpha,true);
  assert.equal(s.transparentPercent,25);
  const opaque=alphaStats(new Uint8ClampedArray([1,2,3,255,4,5,6,255]),
    {sampleStep:1});
  assert.equal(opaque.hasAlpha,false);
  assert.equal(alphaStats(new Uint8ClampedArray(0)).sampled,0);
});

test('findQualityForTarget returns highest measured quality under target',async()=>{
  // Synthetic encoder: size grows linearly with quality.
  const encodeAt=async q=>({size:q*1000,quality:q});
  const found=await findQualityForTarget(encodeAt,50000);
  assert.equal(found.reached,true);
  assert.equal(found.quality,50);
  assert.equal(found.size,50000);
  assert.ok(found.attempts<=8);
});

test('findQualityForTarget is honest when target is unreachable',async()=>{
  const encodeAt=async q=>({size:100000+q*1000});
  const found=await findQualityForTarget(encodeAt,50000);
  assert.equal(found.reached,false);
  assert.equal(found.quality,5); // floor probe only, no wasted search
  assert.equal(found.attempts,1);
  assert.match(found.note,/minimum quality/i);
});

test('findQualityForTarget validates inputs and encoder output',async()=>{
  await assert.rejects(()=>findQualityForTarget(null,1000),TypeError);
  await assert.rejects(()=>findQualityForTarget(async()=>({size:1}),0),TypeError);
  await assert.rejects(()=>findQualityForTarget(async()=>({}),1000),
    /no measurable size/);
});

test('cropToRatio centre-crop geometry and retained area',()=>{
  const c=cropToRatio(1920,1080,1); // 16:9 -> square
  assert.equal(c.width,1080);assert.equal(c.height,1080);
  assert.equal(c.x,420);assert.equal(c.y,0);
  assert.equal(c.retainedPercent,56.3);
  const same=cropToRatio(1280,720,16/9);
  assert.equal(same.retainedPercent,100);
  assert.equal(cropToRatio(0,720,1),null);
  assert.equal(cropToRatio(1280,720,0),null);
});

test('thumbnailFacts guidance values',()=>{
  const f=thumbnailFacts(1280,720,1500000);
  assert.equal(f.is1280x720,true);assert.equal(f.is16x9,true);
  assert.equal(f.under2MB,true);assert.equal(f.minWidth640,true);
  assert.equal(f.megapixels,0.92);
  const small=thumbnailFacts(320,180,3000000);
  assert.equal(small.minWidth640,false);assert.equal(small.under2MB,false);
  assert.equal(small.upscaleTo1280,4);
});

import {buildZipBlob,compressionAvailable,crc32} from '../js/lib/zip.js';
test('buildZipBlob deflate: method 8, smaller, round-trips',async()=>{
  assert.equal(compressionAvailable(),true); // Node >=18 CompressionStream
  const text=new TextEncoder().encode('Finalora delivery notes. '.repeat(400));
  const noise=new Uint8Array(4096);
  globalThis.crypto.getRandomValues(noise); // incompressible by construction
  const out=await buildZipBlob(
    [{name:'notes.txt',data:text},{name:'noise.bin',data:noise}],
    {compress:true,date:new Date('2026-12-18T00:00:00')});
  assert.equal(out.compressionUsed,true);
  const [a,b]=out.entries;
  assert.equal(a.method,8);assert.ok(a.compressedSize<a.size/2);
  assert.equal(a.crc,crc32(text));
  assert.equal(b.method,0); // incompressible stays stored
  assert.equal(out.blob.size,out.archiveBytes);
  // Parse local header + inflate entry 1 with DecompressionStream.
  const buf=new Uint8Array(await out.blob.arrayBuffer());
  const dv=new DataView(buf.buffer);
  assert.equal(dv.getUint32(0,true),0x04034b50);
  assert.equal(dv.getUint16(8,true),8);
  const nameLen=dv.getUint16(26,true);
  const comp=buf.subarray(30+nameLen,30+nameLen+a.compressedSize);
  const stream=new DecompressionStream('deflate-raw');
  const inflated=new Uint8Array(await new Response(
    new Blob([comp]).stream().pipeThrough(stream)).arrayBuffer());
  assert.deepEqual(inflated,text);
});
test('buildZipBlob without CompressionStream stays store-only, labelled',async()=>{
  const text=new TextEncoder().encode('x'.repeat(5000));
  const out=await buildZipBlob([{name:'a.txt',data:text}],
    {compress:true,env:{}});
  assert.equal(out.compressionUsed,false);
  assert.equal(out.entries[0].method,0);
  assert.equal(out.entries[0].compressedSize,5000);
});
