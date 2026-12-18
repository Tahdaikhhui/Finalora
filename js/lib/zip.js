// Store-only ZIP writer (no compression) with CRC32. Pure, Node-importable.
// Store method is valid ZIP; sizes are honest (no size reduction claim).
const TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
export function crc32(bytes){let c=0xFFFFFFFF;for(let i=0;i<bytes.length;i++)c=TABLE[(c^bytes[i])&0xFF]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
const enc=new TextEncoder();
function dosDateTime(d=new Date()){
  const time=((d.getHours()&31)<<11)|((d.getMinutes()&63)<<5)|((Math.floor(d.getSeconds()/2))&31);
  const date=(((Math.max(1980,d.getFullYear())-1980)&127)<<9)|(((d.getMonth()+1)&15)<<5)|(d.getDate()&31);
  return {time,date};
}
export function createZipBlobParts(files){ // files: [{name, data:Uint8Array}]
  const chunks=[],central=[];let offset=0;const {time,date}=dosDateTime();
  for(const f of files){
    const nameBytes=enc.encode(f.name.replace(/^\/+/,''));
    const data=f.data instanceof Uint8Array?f.data:new Uint8Array(f.data);
    if(data.length>0xFFFFFFFF) throw new Error(`File too large for ZIP32: ${f.name}`);
    const crc=crc32(data);
    const local=new DataView(new ArrayBuffer(30));
    local.setUint32(0,0x04034b50,true);local.setUint16(4,20,true);local.setUint16(6,0x0800,true);
    local.setUint16(8,0,true);local.setUint16(10,time,true);local.setUint16(12,date,true);
    local.setUint32(14,crc,true);local.setUint32(18,data.length,true);local.setUint32(22,data.length,true);
    local.setUint16(26,nameBytes.length,true);local.setUint16(28,0,true);
    chunks.push(new Uint8Array(local.buffer),nameBytes,data);
    const cen=new DataView(new ArrayBuffer(46));
    cen.setUint32(0,0x02014b50,true);cen.setUint16(4,20,true);cen.setUint16(6,20,true);
    cen.setUint16(8,0x0800,true);cen.setUint16(10,0,true);cen.setUint16(12,time,true);cen.setUint16(14,date,true);
    cen.setUint32(16,crc,true);cen.setUint32(20,data.length,true);cen.setUint32(24,data.length,true);
    cen.setUint16(28,nameBytes.length,true);cen.setUint32(42,offset,true);
    central.push(new Uint8Array(cen.buffer),nameBytes);
    offset+=30+nameBytes.length+data.length;
  }
  const centralSize=central.reduce((s,c)=>s+c.length,0);
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
  end.setUint32(12,centralSize,true);end.setUint32(16,offset,true);
  return [...chunks,...central,new Uint8Array(end.buffer)];
}
export function createZipBlob(files){ return new Blob(createZipBlobParts(files),{type:'application/zip'}); }
