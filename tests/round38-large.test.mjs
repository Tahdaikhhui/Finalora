// Round 38 worker E: gigabyte-scale local file handling.
// No GB fixtures: large sizes are declared metadata on fake Blob-like
// slice sources that generate/record only the chunks actually read,
// plus real multi-chunk hashing of a few MiB against known vectors and
// node:crypto. Nothing here uploads anything; "large" means selecting
// and reading large local files in bounded slices.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Sha256,sha256Hex,sha256HexBytes,HashCancelledError,
  HASH_WHOLE_BUFFER_MAX_BYTES,HASH_STREAM_CHUNK_BYTES}
  from '../js/lib/hash.js';
import {planZipEntries,zipCentralParts,buildZipBlob,crc32,
  ZIP32_MAX_BYTES,ZIP32_MAX_ENTRIES,ZIP_DEFLATE_MAX_ENTRY_BYTES}
  from '../js/lib/zip.js';
import {BATCH_LIMITS,createHashSession,validateJobMessage}
  from '../js/lib/batch.js';
import {TOOLS,toolById} from '../js/lib/registry.js';

const MiB=1024*1024,GiB=1024*MiB;
const pattern=n=>Uint8Array.from({length:n},(_,i)=>(i*31+7)%251);
const nodeSha=bytes=>createHash('sha256').update(bytes).digest('hex');

// Fake Blob-like source: declares `size` (may be multi-GB) but only
// materialises the slice actually requested, from a repeating pattern.
// Records every slice so tests can prove reads stayed bounded.
function fakeBlob(size,{stream=false,guardWhole=false}={}){
  const reads=[];
  const bytesAt=(start,end)=>{
    const out=new Uint8Array(end-start);
    for(let i=0;i<out.length;i++)out[i]=((start+i)*31+7)%251;
    return out;
  };
  const blob={size,reads,
    slice(start,end){reads.push([start,end]);
      return {arrayBuffer:async()=>bytesAt(start,end).buffer};},
    ...(guardWhole?{arrayBuffer:async()=>{
      throw new Error('whole-file read attempted');}}:{})};
  if(stream)blob.stream=()=>new ReadableStream({
    start(c){ // one oversized delivery: must be sub-chunked by hash.js
      c.enqueue(bytesAt(0,Math.min(size,3*MiB)));c.close();}});
  return blob;
}

test('hash: known vectors, incl. empty and abc',async()=>{
  assert.equal(sha256HexBytes(new Uint8Array(0)),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256HexBytes(new TextEncoder().encode('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(await sha256Hex(new Blob([])),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('hash: incremental digest is chunk-split invariant',()=>{
  const data=pattern(200000),want=nodeSha(data);
  for(const split of [1,63,64,65,127,1000,65536,199999]){
    const h=new Sha256();
    for(let off=0;off<data.length;off+=split)
      h.update(data.subarray(off,Math.min(data.length,off+split)));
    assert.equal(h.digestHex(),want,`split ${split}`);
  }
});

test('hash: >32MiB threshold uses streaming slices, never whole buffer',async()=>{
  // Declared 40 MiB fake: cancel after a few chunks and inspect reads.
  const blob=fakeBlob(40*MiB,{guardWhole:true});
  const progress=[];let cancelled=false;
  await assert.rejects(sha256Hex(blob,{
    chunkBytes:MiB,isCancelled:()=>cancelled,
    onProgress:(done,total)=>{progress.push([done,total]);
      if(done>=3*MiB)cancelled=true;}}),
    e=>e instanceof HashCancelledError&&e.name==='AbortError'&&
      e.code==='cancelled');
  assert.ok(blob.reads.length>=3);
  for(const [a,b] of blob.reads)assert.ok(b-a<=MiB,`slice ${a}-${b}`);
  assert.deepEqual(progress.map(p=>p[1]),progress.map(()=>40*MiB));
  assert.ok(progress.every((p,i)=>i===0||p[0]>progress[i-1][0]),
    'progress strictly increases');
  assert.equal(HASH_WHOLE_BUFFER_MAX_BYTES,32*MiB);
  assert.equal(HASH_STREAM_CHUNK_BYTES,MiB);
});

test('hash: multi-GB declared size streams bounded slices + cancel',async()=>{
  const blob=fakeBlob(3*GiB+12345,{guardWhole:true});
  const seen=[];const controller=new AbortController();
  await assert.rejects(sha256Hex(blob,{signal:controller.signal,
    onProgress:done=>{seen.push(done);
      if(done>=2*MiB)controller.abort();}}),
    e=>e.code==='cancelled');
  assert.ok(seen.length>=2&&seen.at(-1)<=3*MiB);
  for(const [a,b] of blob.reads)assert.ok(b-a<=MiB);
  assert.equal(blob.reads[0][0],0);
});

test('hash: real multi-chunk Blob matches node:crypto',async()=>{
  const data=pattern(5*MiB+17);
  const progress=[];
  // Force the streaming path on a small real Blob via a Blob-like
  // wrapper without arrayBuffer (subtle whole-buffer path unavailable).
  const blob=fakeBlob(data.length);
  const got=await sha256Hex(blob,{chunkBytes:256*1024,
    onProgress:(d,t)=>progress.push([d,t])});
  assert.equal(got,nodeSha(data));
  assert.equal(progress.at(-1)[0],data.length);
  assert.ok(blob.reads.every(([a,b])=>b-a<=256*1024));
  // And the ordinary Blob path agrees.
  assert.equal(await sha256Hex(new Blob([data])),nodeSha(data));
});

test('hash: oversized stream delivery is sub-chunked with progress',async()=>{
  const size=3*MiB,data=pattern(size);
  const blob=fakeBlob(size,{stream:true});
  const progress=[];
  const got=await sha256Hex(blob,{chunkBytes:MiB,
    onProgress:d=>progress.push(d)});
  assert.equal(got,nodeSha(data));
  assert.deepEqual(progress,[MiB,2*MiB,3*MiB]);
});

test('hash: changed-size slice and bad input fail loudly',async()=>{
  const lying={size:40*MiB,slice:()=>({arrayBuffer:async()=>
    new ArrayBuffer(10)})};
  await assert.rejects(sha256Hex(lying),/changed size/);
  await assert.rejects(sha256Hex({size:-1,slice:()=>{}}),TypeError);
  await assert.rejects(sha256Hex(null),TypeError);
});

test('zip: plan accepts multi-GB declared entries, rejects ZIP32 overflow',()=>{
  const plan=planZipEntries([{name:'master.mov',size:3*GiB},
    {name:'notes.txt',size:10}]);
  assert.equal(plan.totalBytes,3*GiB+10);
  assert.equal(plan.entries[1].offset,30+'master.mov'.length+3*GiB);
  assert.equal(plan.archiveBytes,
    plan.centralOffset+plan.centralSize+22);
  assert.ok(plan.archiveBytes<=ZIP32_MAX_BYTES);
  // Central directory for the large declared entry, no bytes allocated.
  plan.entries.forEach(e=>{e.crc=0xDEADBEEF;});
  const parts=zipCentralParts(plan);
  const cen=new DataView(parts[0].buffer,parts[0].byteOffset);
  assert.equal(cen.getUint32(24,true),3*GiB);        // uncompressed size
  assert.equal(cen.getUint32(42,true),0);            // local header offset
  const end=new DataView(parts.at(-1).buffer,parts.at(-1).byteOffset);
  assert.equal(end.getUint32(16,true),plan.centralOffset);
  assert.equal(end.getUint16(10,true),2);
  // Format limits are hard errors, never wrapped/truncated.
  assert.throws(()=>planZipEntries([{name:'a',size:ZIP32_MAX_BYTES+1}]),
    /too large for ZIP32/);
  assert.throws(()=>planZipEntries([{name:'a',size:3*GiB},
    {name:'b',size:2*GiB}]),/4 GB ZIP32 limit/);
  assert.throws(()=>planZipEntries(
    Array.from({length:ZIP32_MAX_ENTRIES+1},(_,i)=>({name:'f'+i,size:0}))),
    /Too many files for ZIP32/);
  assert.throws(()=>planZipEntries([{name:'a',size:1.5}]),/integer size/);
});

test('zip: buildZipBlob CRC-scans in slices, progress + cancel',async()=>{
  const data=pattern(300000);
  const progress=[];
  const {blob,archiveBytes,entries}=await buildZipBlob(
    [{name:'a.bin',blob:new Blob([data])}],
    {chunkBytes:64*1024,onProgress:p=>progress.push(p)});
  assert.equal(blob.size,archiveBytes);
  assert.equal(entries[0].crc,crc32(data));
  assert.ok(progress.length>=5);
  assert.equal(progress.at(-1).done,data.length);
  assert.equal(progress.at(-1).fraction,1);
  let cancelled=false;
  await assert.rejects(buildZipBlob(
    [{name:'a.bin',blob:new Blob([data])}],
    {chunkBytes:64*1024,isCancelled:()=>cancelled,
     onProgress:()=>{cancelled=true;}}),
    e=>e.code==='cancelled');
});

test('zip: deflate cap keeps large entries stored + Blob-referenced',async()=>{
  assert.equal(ZIP_DEFLATE_MAX_ENTRY_BYTES,256*MiB);
  // Compressible small entry still deflates when CompressionStream exists.
  const data=new Uint8Array(200000).fill(65);
  const small=await buildZipBlob([{name:'a.txt',blob:new Blob([data])}],
    {compress:true});
  if(typeof CompressionStream==='function'){
    assert.equal(small.compressionUsed,true);
    assert.equal(small.entries[0].method,8);
    assert.ok(small.entries[0].compressedSize<data.length);
    assert.equal(small.blob.size,small.archiveBytes);
  }
  // maxTotalBytes guard still exact.
  await assert.rejects(buildZipBlob(
    [{name:'a.bin',blob:new Blob([data])}],{maxTotalBytes:1000}),
    e=>e.code==='output-too-large');
});

test('batch: caps classified; hash session takes GB declared sizes',()=>{
  assert.deepEqual({...BATCH_LIMITS},{
    hashItems:10000,captionItems:1000,captionChars:64*MiB,
    imageItems:2000,zipItems:ZIP32_MAX_ENTRIES,audioChannels:32,
    chunkBytes:MiB,maxChunkBytes:16*MiB,
    workerAudioSamples:256*1024*1024});
  const session=createHashSession([
    {name:'master.mov',size:3*GiB},{name:'empty',size:0}]);
  assert.equal(session.totalBytes,3*GiB);
  const first=session.addChunk(0,pattern(1000));
  assert.equal(first.progress.done,1000);
  assert.equal(first.progress.total,3*GiB);
  session.cancel();
  assert.throws(()=>session.addChunk(0,pattern(1)),
    e=>e.code==='cancelled');
  assert.throws(()=>createHashSession([{name:'x',size:2.5}]),TypeError);
  // Oversized single hash-chunk message is rejected (16 MiB cap).
  const bad=validateJobMessage({kind:'hash-chunk',id:'j1',itemIndex:0,
    buffer:new ArrayBuffer(16*MiB+1)});
  assert.equal(bad.ok,false);
  const ok=validateJobMessage({kind:'hash-chunk',id:'j1',itemIndex:0,
    buffer:new ArrayBuffer(MiB)});
  assert.equal(ok.ok,true);
});

test('registry: only streaming/name-only tools carry the 8 GiB cap',()=>{
  assert.equal(TOOLS.length,75);
  const raised=TOOLS.filter(t=>t.limitMB===8192).map(t=>t.id).sort();
  assert.deepEqual(raised,
    ['D11','E02','E03','E04','E05','E06','E07','E12']);
  // Decode-bound / whole-buffer / total-guard tools keep honest caps.
  for(const [id,mb] of [['V01',500],['V10',500],['I01',50],['I05',25],
      ['I14',25],['A01',100],['C01',5],['D01',100],['D06',50],
      ['D09',5],['D12',100],['E01',2048],['E08',2048],['E09',5], // Round 39: 2 GiB total ZIP guard
      ['E10',10],['E11',1]])
    assert.equal(toolById(id).limitMB,mb,id);
  assert.ok(TOOLS.every(t=>t.limitMB>0));
});
