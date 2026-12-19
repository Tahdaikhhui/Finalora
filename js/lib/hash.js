// SHA-256 with a pure-JS fallback. crypto.subtle only exists in secure
// contexts (https / localhost); on plain http or some embedded webviews it is
// undefined and hashing must still work. The pure implementation is also used
// for large files so they can be hashed as a stream instead of being loaded
// whole into memory (subtle.digest needs the entire buffer at once).
const K=new Uint32Array([
 0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
 0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
 0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
 0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
 0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
 0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
 0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
 0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rotr=(x,n)=>(x>>>n)|(x<<(32-n));
export class Sha256{
  constructor(){
    this.h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
      0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    this.buf=new Uint8Array(64);this.bufLen=0;this.total=0;this.w=new Uint32Array(64);
    this.finalized=false;
  }
  update(bytes){
    if(this.finalized)
      throw new Error('Sha256 already finalized — create a new instance for a new digest.');
    if(bytes instanceof ArrayBuffer)bytes=new Uint8Array(bytes);
    else if(ArrayBuffer.isView(bytes)&&!(bytes instanceof Uint8Array))
      bytes=new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(!(bytes instanceof Uint8Array))
      throw new TypeError('Sha256.update needs bytes (Uint8Array/ArrayBuffer).');
    this.total+=bytes.length;
    let off=0;
    if(this.bufLen){
      const take=Math.min(64-this.bufLen,bytes.length);
      this.buf.set(bytes.subarray(0,take),this.bufLen);
      this.bufLen+=take;off+=take;
      if(this.bufLen===64){this.#block(this.buf,0);this.bufLen=0;}
    }
    while(off+64<=bytes.length){this.#block(bytes,off);off+=64;}
    if(off<bytes.length){this.buf.set(bytes.subarray(off));this.bufLen=bytes.length-off;}
    return this;
  }
  #block(b,off){
    const w=this.w;
    for(let i=0;i<16;i++)w[i]=(b[off+i*4]<<24)|(b[off+i*4+1]<<16)|(b[off+i*4+2]<<8)|b[off+i*4+3];
    for(let i=16;i<64;i++){
      const s0=rotr(w[i-15],7)^rotr(w[i-15],18)^(w[i-15]>>>3);
      const s1=rotr(w[i-2],17)^rotr(w[i-2],19)^(w[i-2]>>>10);
      w[i]=(w[i-16]+s0+w[i-7]+s1)|0;
    }
    let[a,bb,c,d,e,f,g,h]=this.h;
    for(let i=0;i<64;i++){
      const S1=rotr(e,6)^rotr(e,11)^rotr(e,25);
      const ch=(e&f)^(~e&g);
      const t1=(h+S1+ch+K[i]+w[i])|0;
      const S0=rotr(a,2)^rotr(a,13)^rotr(a,22);
      const maj=(a&bb)^(a&c)^(bb&c);
      const t2=(S0+maj)|0;
      h=g;g=f;f=e;e=(d+t1)|0;d=c;c=bb;bb=a;a=(t1+t2)|0;
    }
    const H=this.h;
    H[0]=(H[0]+a)|0;H[1]=(H[1]+bb)|0;H[2]=(H[2]+c)|0;H[3]=(H[3]+d)|0;
    H[4]=(H[4]+e)|0;H[5]=(H[5]+f)|0;H[6]=(H[6]+g)|0;H[7]=(H[7]+h)|0;
  }
  digestHex(){
    if(this.finalized)
      throw new Error('Sha256 already finalized — the digest can only be read once.');
    this.finalized=true;
    const bitLenHi=Math.floor(this.total/0x20000000),bitLenLo=(this.total<<3)>>>0;
    const padLen=this.bufLen<56?56-this.bufLen:120-this.bufLen;
    const tail=new Uint8Array(padLen+8);
    tail[0]=0x80;
    const v=new DataView(tail.buffer);
    v.setUint32(padLen,bitLenHi);v.setUint32(padLen+4,bitLenLo);
    // Feed padding without disturbing total (update() would recount).
    const saved=this.total;
    this.finalized=false;this.update(tail);this.total=saved;this.finalized=true;
    return [...this.h].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
  }
}
export function sha256HexBytes(bytes){
  // A string/number here would silently hash empty/zero bytes — a
  // wrong digest that looks valid. Refuse non-byte input loudly.
  if(!(bytes instanceof Uint8Array)&&!(bytes instanceof ArrayBuffer)
      &&!ArrayBuffer.isView(bytes))
    throw new TypeError('sha256HexBytes needs bytes (Uint8Array/ArrayBuffer).');
  return new Sha256().update(bytes).digestHex();
}
const subtle=()=>globalThis.crypto?.subtle?.digest?globalThis.crypto.subtle:null;
// Memory contract (docs/LARGE-FILES.md): WebCrypto digest is one-shot,
// so it is used only <=32 MiB; larger Blob/Files hash incrementally
// over bounded slices/stream sub-chunks — peak extra memory is one
// chunk (default 1 MiB) at any file size. Cost is time (~10-35 MiB/s
// pure JS), not RAM. Progress = real bytes; cancel checked per chunk.
export const HASH_WHOLE_BUFFER_MAX_BYTES=32*1024*1024;
export const HASH_STREAM_CHUNK_BYTES=1024*1024;
export const HASH_MAX_CHUNK_BYTES=16*1024*1024;
export class HashCancelledError extends Error{
  constructor(message='Hashing cancelled.'){
    super(message);this.name='AbortError';this.code='cancelled';}
}
const hexOf=bytes=>[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
// input: Blob/File | ArrayBuffer | Uint8Array (or Blob-like {size,slice}).
// opts: onProgress(bytesDone,total), signal (AbortSignal) and/or
// isCancelled() polled between chunks, chunkBytes, yieldControl.
export async function sha256Hex(input,{onProgress,signal,isCancelled,
    chunkBytes=HASH_STREAM_CHUNK_BYTES,
    yieldControl=()=>new Promise(r=>setTimeout(r,0))}={}){
  const chunkSize=Math.max(64*1024,Math.min(HASH_MAX_CHUNK_BYTES,
    Math.floor(chunkBytes)||HASH_STREAM_CHUNK_BYTES));
  const checkCancelled=()=>{
    if(signal?.aborted||isCancelled?.())throw new HashCancelledError();};
  checkCancelled();
  if(input instanceof Uint8Array||input instanceof ArrayBuffer){
    const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
    if(subtle()&&bytes.length<=HASH_WHOLE_BUFFER_MAX_BYTES){
      const d=await subtle().digest('SHA-256',bytes);
      checkCancelled();onProgress?.(bytes.length,bytes.length);
      return hexOf(new Uint8Array(d));
    }
    // Already in memory, but hash in chunks so progress/cancel/yield
    // still work instead of one long synchronous block.
    const hash=new Sha256();let done=0;
    for(let off=0;off<bytes.length;off+=chunkSize){
      checkCancelled();
      const part=bytes.subarray(off,Math.min(bytes.length,off+chunkSize));
      hash.update(part);done+=part.length;onProgress?.(done,bytes.length);
      if(done<bytes.length)await yieldControl();
    }
    if(!bytes.length)onProgress?.(0,0);
    return hash.digestHex();
  }
  const blob=input;
  if(!blob||!Number.isSafeInteger(blob.size)||blob.size<0||
      typeof blob.slice!=='function')
    throw new TypeError('sha256Hex needs a Blob/File or bytes.');
  if(subtle()&&blob.size<=HASH_WHOLE_BUFFER_MAX_BYTES&&
      typeof blob.arrayBuffer==='function'){
    const d=await subtle().digest('SHA-256',await blob.arrayBuffer());
    checkCancelled();onProgress?.(blob.size,blob.size);
    return hexOf(new Uint8Array(d));
  }
  // Streaming path: bounded memory regardless of file size.
  const hash=new Sha256();let done=0;
  const feed=async value=>{
    // Sub-chunk oversized stream deliveries so one read can never turn
    // into an unbounded synchronous hash block or delay cancellation.
    for(let off=0;off<value.length;off+=chunkSize){
      checkCancelled();
      const part=value.subarray(off,Math.min(value.length,off+chunkSize));
      hash.update(part);done+=part.length;onProgress?.(done,blob.size);
      if(off+chunkSize<value.length)await yieldControl();
    }
  };
  if(typeof blob.stream==='function'){
    const reader=blob.stream().getReader();
    // Abort must interrupt a pending read(), not wait for the next
    // chunk: cancelling the reader settles it as done.
    const onAbort=()=>{reader.cancel().catch(()=>{});};
    signal?.addEventListener?.('abort',onAbort,{once:true});
    try{
      for(;;){
        checkCancelled();
        const {done:fin,value}=await reader.read();
        if(fin)break;
        await feed(value instanceof Uint8Array?value:new Uint8Array(value));
      }
      checkCancelled(); // aborted read ends as done, not "changed size"
    }catch(e){
      try{await reader.cancel();}catch{/* stream already broken */}
      throw e;
    }finally{signal?.removeEventListener?.('abort',onAbort);
      try{reader.releaseLock();}catch{/* already released */}}
  }else{
    for(let off=0;off<blob.size;off+=chunkSize){
      checkCancelled();
      const end=Math.min(blob.size,off+chunkSize);
      const part=new Uint8Array(await blob.slice(off,end).arrayBuffer());
      if(part.length!==end-off)
        throw new Error('File changed size while hashing.');
      hash.update(part);done+=part.length;onProgress?.(done,blob.size);
      if(done<blob.size)await yieldControl();
    }
  }
  if(done!==blob.size)
    throw new Error('File changed size while hashing.');
  if(!blob.size)onProgress?.(0,0);
  return hash.digestHex();
}
export const sha256Available=()=>true; // pure fallback always works
