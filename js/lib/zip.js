// ZIP writer with CRC32. Pure, Node-importable. The synchronous path is
// store-only; buildZipBlob can deflate entries (method 8) via the
// platform CompressionStream('deflate-raw') when available, keeping the
// deflated bytes only when they are actually smaller — already-compressed
// media stays stored, and sizes/methods reported are the real ones.
// Entry names are sanitised (no absolute paths, no ".." traversal, no
// backslashes) and de-duplicated; ZIP32 limits are enforced, never wrapped.
//
// Two assembly paths share the exact same planning/header/CRC logic, so
// they produce byte-identical archives for the same inputs and timestamp:
//  - createZipBlobParts(files): synchronous, inputs already in memory as
//    Uint8Array/ArrayBuffer. The returned parts reference the input bytes.
//  - buildZipBlob(items): asynchronous, for Blob/File inputs. Each input
//    is read in bounded slices only to compute its CRC32 (real byte
//    progress, cooperative cancel between slices); the archive is then a
//    Blob composed from header parts plus references to the input Blobs
//    themselves. The JS heap therefore holds one slice (default 1 MiB)
//    plus headers/central directory (O(entry count)) — never the whole
//    archive and never all inputs as ArrayBuffers. The composed Blob's
//    storage is browser-managed (it may spool outside the JS heap); it
//    still occupies archive-size storage in the browser, which is why
//    callers keep an honest total-size guard. OPFS intermediates are
//    deliberately not used: they would persist user files in evictable
//    origin storage needing quota handling and guaranteed cleanup, for
//    no memory benefit over Blob composition.
import {sanitizeFilename} from './text.js';
// ZIP32 limits (no ZIP64; docs/LARGE-FILES.md): entry, archive <4 GiB,
// <65536 entries; planZipEntries enforces before any byte is read.
export const ZIP32_MAX_BYTES=0xFFFFFFFF;
export const ZIP32_MAX_ENTRIES=0xFFFF;
// Deflate buffers one entry's compressed bytes in heap, so entries
// above this are stored (Blob-referenced): heap stays O(chunk+entries)
// even for multi-GB entries. Real method always reported.
export const ZIP_DEFLATE_MAX_ENTRY_BYTES=256*1024*1024;
const TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
// Incremental CRC32: feed slices with update(), read digest() at the end.
// digest() does not disturb the state, so it may be read mid-stream.
export function createCrc32(){
  let c=0xFFFFFFFF;
  return {
    update(bytes){
      for(let i=0;i<bytes.length;i++)c=TABLE[(c^bytes[i])&0xFF]^(c>>>8);
      return this;
    },
    digest(){return (c^0xFFFFFFFF)>>>0;},
  };
}
export function crc32(bytes){return createCrc32().update(bytes).digest();}
const enc=new TextEncoder();
function dosDateTime(d=new Date()){
  if(!(d instanceof Date)||Number.isNaN(d.getTime()))d=new Date();
  const year=Math.min(2107,Math.max(1980,d.getFullYear()));
  const time=((d.getHours()&31)<<11)|((d.getMinutes()&63)<<5)|((Math.floor(d.getSeconds()/2))&31);
  const date=(((year-1980)&127)<<9)|(((d.getMonth()+1)&15)<<5)|(d.getDate()&31);
  return {time,date};
}
export function sanitizeZipPath(name){
  const parts=String(name??'').replace(/\\/g,'/').split('/')
    .filter(p=>p&&p!=='.'&&p!=='..')
    .map(p=>sanitizeFilename(p,'file'));
  return parts.join('/')||'file';
}
function dedupeName(name,seen,counters){
  // NFC-normalised key: composed/decomposed spellings of one name collide
  // on macOS/APFS extraction even though the bytes differ.
  const key=n=>n.normalize('NFC').toLowerCase();
  if(!seen.has(key(name))){seen.add(key(name));return name;}
  const slash=name.lastIndexOf('/'),dot=name.lastIndexOf('.');
  const stem=dot>slash?name.slice(0,dot):name, ext=dot>slash?name.slice(dot):'';
  // Resume from the last suffix tried for this name: restarting at 2
  // for every duplicate is O(n^2) — 4,000 same-named entries took
  // >1.5 s and the 65,535-entry cap was effectively a hang.
  let i=counters.get(key(name))||2;
  for(;;i++){
    const candidate=`${stem}-${i}${ext}`;
    if(!seen.has(key(candidate))){
      seen.add(key(candidate));counters.set(key(name),i+1);return candidate;}
  }
}
// Plan entries from names+sizes only (no bytes read): sanitised,
// de-duplicated names, local-header offsets, and every ZIP32 limit
// checked up front, before any input is read or copied.
export function planZipEntries(items,{date=new Date()}={}){
  if(!Array.isArray(items)||!items.length) throw new Error('Nothing to put in the ZIP archive.');
  if(items.length>ZIP32_MAX_ENTRIES) throw new Error(`Too many files for ZIP32 (${items.length} > 65535).`);
  const {time,date:dosDate}=dosDateTime(date);
  const seen=new Set(),counters=new Map(),entries=[];
  let offset=0,totalBytes=0;
  for(const item of items){
    const name=dedupeName(sanitizeZipPath(item?.name),seen,counters);
    const nameBytes=enc.encode(name);
    if(nameBytes.length>0xFFFF) throw new Error(`Filename too long for ZIP: ${name}`);
    const size=item?.size;
    if(!Number.isSafeInteger(size)||size<0)
      throw new Error(`ZIP entry "${name}" needs a non-negative integer size.`);
    if(size>ZIP32_MAX_BYTES) throw new Error(`File too large for ZIP32: ${name}`);
    if(offset+30+nameBytes.length+size>ZIP32_MAX_BYTES)
      throw new Error('Archive would exceed the 4 GB ZIP32 limit. Split it into smaller packages.');
    entries.push({name,nameBytes,size,offset,time,date:dosDate,crc:null,
      method:0,compressedSize:size});
    offset+=30+nameBytes.length+size;totalBytes+=size;
  }
  const centralSize=entries.reduce((s,e)=>s+46+e.nameBytes.length,0);
  if(offset+centralSize+22>ZIP32_MAX_BYTES) throw new Error('Archive would exceed the 4 GB ZIP32 limit.');
  return {entries,totalBytes,centralOffset:offset,centralSize,
    archiveBytes:offset+centralSize+22};
}
export function zipLocalHeader(entry){
  if(!Number.isSafeInteger(entry?.crc)||entry.crc<0||entry.crc>0xFFFFFFFF)
    throw new Error(`ZIP entry "${entry?.name}" has no CRC32 yet.`);
  const local=new DataView(new ArrayBuffer(30));
  local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,0x0800,true); // UTF-8 names
  local.setUint16(8,entry.method||0,true);local.setUint16(10,entry.time,true);local.setUint16(12,entry.date,true);
  local.setUint32(14,entry.crc,true);
  local.setUint32(18,entry.compressedSize??entry.size,true);local.setUint32(22,entry.size,true);
  local.setUint16(26,entry.nameBytes.length,true);local.setUint16(28,0,true);
  return new Uint8Array(local.buffer);
}
// Central directory + end-of-central-directory record as Blob parts.
export function zipCentralParts(plan){
  const parts=[];
  for(const entry of plan.entries){
    if(!Number.isSafeInteger(entry?.crc)||entry.crc<0||entry.crc>0xFFFFFFFF)
      throw new Error(`ZIP entry "${entry?.name}" has no CRC32 yet.`);
    const cen=new DataView(new ArrayBuffer(46));
    cen.setUint32(0,0x02014b50,true);cen.setUint16(4,20,true);cen.setUint16(6,20,true);
    cen.setUint16(8,0x0800,true);cen.setUint16(10,entry.method||0,true);cen.setUint16(12,entry.time,true);cen.setUint16(14,entry.date,true);
    cen.setUint32(16,entry.crc,true);
    cen.setUint32(20,entry.compressedSize??entry.size,true);cen.setUint32(24,entry.size,true);
    cen.setUint16(28,entry.nameBytes.length,true);cen.setUint32(42,entry.offset,true);
    parts.push(new Uint8Array(cen.buffer),entry.nameBytes);
  }
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,plan.entries.length,true);end.setUint16(10,plan.entries.length,true);
  end.setUint32(12,plan.centralSize,true);end.setUint32(16,plan.centralOffset,true);
  parts.push(new Uint8Array(end.buffer));
  return parts;
}
const dataViewOf=data=>{
  if(data instanceof Uint8Array)return data;
  if(data instanceof ArrayBuffer)return new Uint8Array(data);
  throw new Error('ZIP entry data must be a Uint8Array or ArrayBuffer.');
};
export function createZipBlobParts(files,{date}={}){ // files: [{name, data:Uint8Array|ArrayBuffer}]
  if(!Array.isArray(files)||!files.length) throw new Error('Nothing to put in the ZIP archive.');
  const views=files.map(f=>dataViewOf(f.data));
  const plan=planZipEntries(files.map((f,i)=>({name:f.name,size:views[i].length})),{date});
  const chunks=[];
  plan.entries.forEach((entry,i)=>{
    entry.crc=crc32(views[i]);
    chunks.push(zipLocalHeader(entry),entry.nameBytes,views[i]);
  });
  return [...chunks,...zipCentralParts(plan)];
}
export function createZipBlob(files){ return new Blob(createZipBlobParts(files),{type:'application/zip'}); }

export class ZipCancelledError extends Error{
  constructor(message='ZIP packaging cancelled.'){
    super(message);this.name='AbortError';this.code='cancelled';}
}
const itemSize=item=>{
  if(item?.blob&&Number.isSafeInteger(item.blob.size))return item.blob.size;
  if(item?.data instanceof Uint8Array)return item.data.byteLength;
  if(item?.data instanceof ArrayBuffer)return item.data.byteLength;
  return item?.size;
};
// Async Blob assembly. items: [{name, blob}] or [{name, data}] (data is
// referenced as a view, not copied, on this side; a caller that sends
// data across a worker boundary pays one structured-clone copy there —
// Blob inputs cross by reference and are preferred).
// onProgress receives real counts {done,total,unit:'bytes',itemIndex} of
// input bytes CRC-scanned; final Blob composition is O(entry count) and
// happens after the last byte is scanned. Cancellation is an
// AbortSignal (`signal`, same option hash.js takes) and/or an
// isCancelled() poll, checked between slices and inside deflate; a
// single slice read/CRC (<= chunkBytes) cannot be interrupted. The
// maxTotalBytes guard and every ZIP32 limit are enforced from
// names+sizes before any input byte is read.
export function compressionAvailable(env=globalThis){
  try{return typeof env?.CompressionStream==='function'&&
    !!new env.CompressionStream('deflate-raw');}
  catch{return false;}
}
// Stream the entry through deflate-raw in bounded slices (the whole input
// is never held in the JS heap), collecting the compressed parts. If the
// compressed output reaches the original size it can never win, so bail
// out early and let the caller store the entry instead. Returns null
// when deflate does not shrink the entry.
async function deflateRaw(item,size,env,chunkSize,isCancelled){
  const stream=new env.CompressionStream('deflate-raw');
  const writer=stream.writable.getWriter();
  const reader=stream.readable.getReader();
  const parts=[];let total=0,tooBig=false;
  const reading=(async()=>{
    for(;;){const {done,value}=await reader.read();
      if(done)break;
      total+=value.length;
      if(total>=size){tooBig=true;parts.length=0;
        try{await reader.cancel();}catch{/* already closed */}
        break;}
      parts.push(value);}
  })();
  try{
    if(item.blob){
      for(let off=0;off<size&&!tooBig;off+=chunkSize){
        if(isCancelled?.())throw new ZipCancelledError();
        await writer.write(new Uint8Array(
          await item.blob.slice(off,Math.min(size,off+chunkSize)).arrayBuffer()));
      }
    }else{
      const view=dataViewOf(item.data);
      for(let off=0;off<size&&!tooBig;off+=chunkSize){
        if(isCancelled?.())throw new ZipCancelledError();
        await writer.write(view.subarray(off,Math.min(size,off+chunkSize)));
      }
    }
    await writer.close();
  }catch(e){
    try{await writer.abort();}catch{/* stream already broken */}
    reading.catch(()=>{}); // never leave an unhandled rejection behind
    throw e;
  }
  await reading;
  if(tooBig)return null;
  // Parts are handed to Blob composition as-is: copying them into one
  // Uint8Array would double the compressed entry's heap footprint.
  return {parts,total};
}
export async function buildZipBlob(items,{
    onProgress,isCancelled,signal,chunkBytes=1024*1024,date,maxTotalBytes,
    compress=false,env=globalThis,
    yieldControl=()=>new Promise(r=>setTimeout(r,0))}={}){
  if(!Array.isArray(items)||!items.length) throw new Error('Nothing to put in the ZIP archive.');
  const sizes=items.map(itemSize);
  const plan=planZipEntries(items.map((item,i)=>({name:item?.name,size:sizes[i]})),{date});
  if(maxTotalBytes!==undefined&&plan.totalBytes>maxTotalBytes)
    throw Object.assign(new Error(
      `Total ${plan.totalBytes} bytes exceeds the ${maxTotalBytes}-byte local ZIP guard. Package in smaller batches.`),
      {code:'output-too-large'});
  const cancelled=()=>!!signal?.aborted||!!isCancelled?.();
  if(cancelled())throw new ZipCancelledError();
  const chunkSize=Math.max(1024,Math.floor(chunkBytes)||1024*1024);
  let done=0;
  const report=itemIndex=>onProgress?.({done,total:plan.totalBytes,
    unit:'bytes',itemIndex,
    fraction:plan.totalBytes>0?done/plan.totalBytes:1});
  for(let i=0;i<items.length;i++){
    const item=items[i],entry=plan.entries[i],crc=createCrc32();
    if(item.blob){
      if(typeof item.blob.slice!=='function'||typeof item.blob.arrayBuffer!=='function')
        throw new Error(`ZIP entry "${entry.name}" Blob cannot be read in slices.`);
      for(let off=0;off<entry.size;off+=chunkSize){
        if(cancelled())throw new ZipCancelledError();
        const slice=await item.blob.slice(off,Math.min(entry.size,off+chunkSize)).arrayBuffer();
        if(slice.byteLength!==Math.min(chunkSize,entry.size-off))
          throw new Error(`ZIP entry "${entry.name}" changed size while packaging.`);
        crc.update(new Uint8Array(slice));
        done+=slice.byteLength;report(i);
        if(done<plan.totalBytes)await yieldControl();
      }
    }else{
      const view=dataViewOf(item.data);
      if(view.byteLength!==entry.size)
        throw new Error(`ZIP entry "${entry.name}" changed size while packaging.`);
      for(let off=0;off<entry.size;off+=chunkSize){
        if(cancelled())throw new ZipCancelledError();
        const part=view.subarray(off,Math.min(entry.size,off+chunkSize));
        crc.update(part);done+=part.byteLength;report(i);
        if(done<plan.totalBytes)await yieldControl();
      }
    }
    if(entry.size===0)report(i);
    entry.crc=crc.digest();
  }
  if(cancelled())throw new ZipCancelledError();
  // Optional deflate pass (method 8). Compressed bytes are buffered per
  // entry and kept only when smaller; otherwise the entry stays stored
  // and the archive references the original Blob as before. When
  // CompressionStream is unavailable the archive is store-only and the
  // result says so — compression is never claimed, only measured.
  const compressedParts=new Array(items.length).fill(null);
  let compressionUsed=false;
  if(compress&&compressionAvailable(env)){
    for(let i=0;i<items.length;i++){
      if(cancelled())throw new ZipCancelledError();
      const entry=plan.entries[i];
      if(entry.size<64)continue; // deflate framing cannot win this small
      // Above the deflate cap the entry stays stored (Blob-referenced)
      // so a multi-GB entry never buffers compressed bytes in heap.
      if(entry.size>ZIP_DEFLATE_MAX_ENTRY_BYTES)continue;
      let deflated;
      try{deflated=await deflateRaw(items[i],entry.size,env,chunkSize,
        cancelled);}
      catch(e){if(e?.code==='cancelled')throw e;
        deflated=null;} // per-entry failure: store this entry
      if(deflated&&deflated.total<entry.size){
        entry.method=8;entry.compressedSize=deflated.total;
        compressedParts[i]=deflated.parts;compressionUsed=true;
      }
      report(i); // CRC progress already complete; deflate is a 2nd pass
      await yieldControl();
    }
    if(cancelled())throw new ZipCancelledError();
    // Offsets/central directory depend on stored sizes: replan with the
    // measured compressed sizes, carrying CRC/method across.
    const measured=plan.entries.map(e=>({crc:e.crc,method:e.method,
      compressedSize:e.compressedSize}));
    const replanned=planZipEntries(items.map((item,i)=>(
      {name:item?.name,size:sizes[i]})),{date});
    // planZipEntries offsets assume stored size; recompute for deflate.
    let offset=0;
    replanned.entries.forEach((entry,i)=>{
      Object.assign(entry,measured[i]);
      entry.offset=offset;
      offset+=30+entry.nameBytes.length+entry.compressedSize;
    });
    replanned.centralOffset=offset;
    replanned.archiveBytes=offset+replanned.centralSize+22;
    if(replanned.archiveBytes>ZIP32_MAX_BYTES)
      throw new Error('Archive would exceed the 4 GB ZIP32 limit.');
    plan.entries=replanned.entries;
    plan.centralOffset=replanned.centralOffset;
    plan.archiveBytes=replanned.archiveBytes;
  }
  const parts=[];
  plan.entries.forEach((entry,i)=>{
    parts.push(zipLocalHeader(entry),entry.nameBytes);
    if(compressedParts[i])parts.push(...compressedParts[i]);
    else parts.push(items[i].blob?items[i].blob:dataViewOf(items[i].data));
  });
  parts.push(...zipCentralParts(plan));
  const blob=new Blob(parts,{type:'application/zip'});
  if(blob.size!==plan.archiveBytes)
    throw new Error('ZIP assembly produced an unexpected archive size.');
  return {blob,totalBytes:plan.totalBytes,archiveBytes:plan.archiveBytes,
    compressionUsed,
    entries:plan.entries.map(e=>({name:e.name,size:e.size,crc:e.crc,
      method:e.method,compressedSize:e.compressedSize}))};
}
