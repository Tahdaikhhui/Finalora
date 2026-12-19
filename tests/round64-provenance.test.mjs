// Round 64 worker E: Provenance & Prior-Upload Checker (E09 section).
// Synthetic fixtures only; honesty limits are asserted as behaviour:
// absence is never "never uploaded", handoffs never auto-send, and
// audio/video get no fake reverse-search button.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {inventoryProvenance,detectMediaFormat,dHashFromGray,aHashFromGray,
  hammingDistanceHex,reverseSearchHandoffs,provenanceReport,mineXmp,
  PROVENANCE_HONESTY} from '../js/lib/provenance.js';
import {DELIVERY_MESSAGES_EN} from '../js/lib/i18n-delivery.js';
import {TOOLS} from '../js/lib/registry.js';

const enc=s=>new TextEncoder().encode(s);
const cat=(...parts)=>{const n=parts.reduce((a,p)=>a+p.length,0);
  const out=new Uint8Array(n);let o=0;
  for(const p of parts){out.set(p,o);o+=p.length;}return out;};
const u32beBytes=n=>new Uint8Array([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]);
const u32leBytes=n=>new Uint8Array([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]);

// --- JPEG with EXIF + XMP + APP11 C2PA marker ---
function jpegFixture(){
  const seg=(marker,payload)=>cat(new Uint8Array([0xff,marker,
    ((payload.length+2)>>8)&255,(payload.length+2)&255]),payload);
  // Little-endian TIFF: IFD0 with Artist + Copyright ASCII tags.
  const tiff=(()=>{
    const artist=enc('Hope\0'),copy=enc('Copyright Hope https://example.com/rights\0');
    const header=cat(enc('II'),new Uint8Array([42,0,8,0,0,0]));
    const ifdStart=8,count=2,dataStart=8+2+count*12+4;
    const entry=(tag,bytes,off)=>cat(
      new Uint8Array([tag&255,tag>>8,2,0]),u32leBytes(bytes.length),
      u32leBytes(off));
    return cat(header,new Uint8Array([count,0]),
      entry(0x013b,artist,dataStart),
      entry(0x8298,copy,dataStart+artist.length),
      u32leBytes(0),artist,copy);
  })();
  const xmp=enc('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><rdf:RDF>'+
    '<rdf:Description xmpMM:DocumentID="xmp.did:12345678-1234-1234-1234-123456789abc" '+
    'photoshop:Credit="Hope Studio"/></rdf:RDF></x:xmpmeta>');
  return cat(new Uint8Array([0xff,0xd8]),
    seg(0xe1,cat(enc('Exif\0\0'),tiff)),
    seg(0xe1,xmp),
    seg(0xeb,enc('JP\x00\x11c2pa manifest bytes')),
    seg(0xfe,enc('shot for the channel')),
    new Uint8Array([0xff,0xd9]));
}
test('jpeg: EXIF/XMP/C2PA/comment inventoried with embedded URL+ID',()=>{
  const inv=inventoryProvenance(jpegFixture(),{fileName:'a.jpg'});
  assert.equal(inv.format,'jpeg');assert.equal(inv.kind,'image');
  const kinds=inv.findings.map(f=>f.kind).join('|');
  assert.match(kinds,/EXIF/);assert.match(kinds,/XMP packet/);
  assert.match(kinds,/C2PA\/JUMBF/);assert.match(kinds,/JPEG comment/);
  assert.ok(inv.findings.some(f=>f.detail.includes('Artist=Hope')));
  assert.ok(inv.findings.some(f=>f.detail.includes('photoshop:Credit=Hope Studio')));
  assert.deepEqual(inv.embeddedUrls,['https://example.com/rights']);
  assert.ok(inv.embeddedIds.some(id=>id.startsWith('xmp.did:')));
});

test('png: tEXt + caBX + tIME; absence wording is honest',()=>{
  const chunk=(type,data)=>cat(u32beBytes(data.length),enc(type),data,
    new Uint8Array(4));
  const png=cat(new Uint8Array([0x89,0x50,0x4e,0x47,13,10,26,10]),
    chunk('tEXt',enc('Author\0Hope')),
    chunk('caBX',enc('c2pa-store')),
    chunk('tIME',new Uint8Array([0x07,0xe8,1,1,0,0,0])),
    chunk('IEND',new Uint8Array(0)));
  const inv=inventoryProvenance(png,{});
  assert.equal(inv.format,'png');
  assert.ok(inv.findings.some(f=>f.detail==='Author=Hope'));
  assert.ok(inv.findings.some(f=>/C2PA/.test(f.kind)));
  const bare=inventoryProvenance(cat(
    new Uint8Array([0x89,0x50,0x4e,0x47,13,10,26,10]),
    chunk('IEND',new Uint8Array(0))),{});
  assert.equal(bare.findings.length,0);
  assert.match(bare.summary,/No embedded provenance found/);
  assert.match(bare.summary,/does not prove the file was never uploaded/);
  assert.doesNotMatch(bare.summary,/never uploaded\.$/);
});

test('mp3: ID3 text/URL/UFID frames and ID3v1 tail',()=>{
  const frame=(id,payload)=>cat(enc(id),u32beBytes(payload.length),
    new Uint8Array(2),payload);
  const tagBody=cat(
    frame('TPE1',cat(new Uint8Array([3]),enc('Hope'))),
    frame('WOAR',enc('https://example.com/artist')),
    frame('UFID',cat(enc('https://example.com/id\0'),
      new Uint8Array([0xde,0xad,0xbe,0xef]))),
    frame('TCOP',cat(new Uint8Array([3]),enc('(C) Hope'))));
  const size=tagBody.length;
  const header=cat(enc('ID3'),new Uint8Array([3,0,0,
    (size>>21)&0x7f,(size>>14)&0x7f,(size>>7)&0x7f,size&0x7f]));
  const v1=new Uint8Array(128);v1.set(enc('TAG'),0);
  v1.set(enc('My Song'),3);v1.set(enc('Hope'),33);
  const mp3=cat(header,tagBody,new Uint8Array([0xff,0xfb,0x90,0]),v1);
  const inv=inventoryProvenance(mp3,{});
  assert.equal(inv.format,'mp3');assert.equal(inv.kind,'audio');
  assert.ok(inv.findings.some(f=>f.detail==='Artist=Hope'));
  assert.ok(inv.findings.some(f=>/UFID/.test(f.kind)&&/deadbeef/.test(f.detail)));
  assert.ok(inv.findings.some(f=>f.kind==='ID3v1 tag'&&/My Song/.test(f.detail)));
  assert.ok(inv.embeddedUrls.includes('https://example.com/artist'));
});

test('mp4: udta/meta ©too + C2PA uuid; partial scan stated',()=>{
  const box=(type,payload)=>cat(u32beBytes(payload.length+8),
    typeof type==='string'?enc(type):type,payload);
  const copyrightType=last=>new Uint8Array([0xa9,...enc(last)]);
  const dataAtom=text=>box('data',cat(u32beBytes(1),u32beBytes(0),enc(text)));
  const ilst=box('ilst',box(copyrightType('too'),dataAtom('Finalora export')));
  const meta=box('meta',cat(u32beBytes(0),ilst));
  const udta=box('udta',box(copyrightType('cpy'),enc('Copyright Hope')));
  const c2paUuid=new Uint8Array([0xd8,0xfe,0xc3,0xd6,0x1b,0x0e,0x48,0x3c,
    0x92,0x97,0x58,0x28,0x7e,0x7e,0xc4,0x81]);
  const mp4=cat(box('ftyp',enc('isom0000isom')),box('moov',cat(udta,meta)),
    box('uuid',cat(c2paUuid,enc('manifest'))),box('mdat',new Uint8Array(16)));
  const inv=inventoryProvenance(mp4,{});
  assert.equal(inv.format,'mp4');assert.equal(inv.kind,'video');
  assert.ok(inv.findings.some(f=>/©too/.test(f.kind)&&/Finalora export/.test(f.detail)));
  assert.ok(inv.findings.some(f=>/©cpy/.test(f.kind)));
  assert.ok(inv.findings.some(f=>/C2PA/.test(f.kind)));
  const partial=inventoryProvenance(mp4,{totalSize:mp4.length*100});
  assert.equal(partial.partialScan,true);
  assert.equal(partial.totalSize,mp4.length*100);
});

test('flac vorbis + wav INFO inventoried',()=>{
  const entry=enc('ARTIST=Hope');
  const vorbis=cat(u32leBytes(0),u32leBytes(1),u32leBytes(entry.length),entry);
  const flac=cat(enc('fLaC'),new Uint8Array([0x84,
    (vorbis.length>>16)&255,(vorbis.length>>8)&255,vorbis.length&255]),vorbis);
  assert.ok(inventoryProvenance(flac,{}).findings
    .some(f=>f.detail==='ARTIST=Hope'));
  const info=cat(enc('INFO'),enc('INAM'),u32leBytes(5),enc('Title\0'));
  const wav=cat(enc('RIFF'),u32leBytes(4+8+info.length+(info.length%2)),
    enc('WAVE'),enc('LIST'),u32leBytes(info.length),info,
    new Uint8Array(info.length%2));
  assert.ok(inventoryProvenance(wav,{}).findings
    .some(f=>/INAM/.test(f.kind)&&/Title/.test(f.detail)));
});

test('dHash/aHash pure math + hamming distance',()=>{
  // Left-dark to right-bright gradient: every dHash bit 0 (never brighter
  // than right neighbour); reversed gradient: every bit 1.
  const grad=new Float64Array(9*8),rev=new Float64Array(9*8);
  for(let y=0;y<8;y++)for(let x=0;x<9;x++){
    grad[y*9+x]=x*30;rev[y*9+x]=255-x*30;}
  assert.equal(dHashFromGray(grad,9,8),'0000000000000000');
  assert.equal(dHashFromGray(rev,9,8),'ffffffffffffffff');
  assert.equal(hammingDistanceHex('0000000000000000','ffffffffffffffff'),64);
  assert.equal(hammingDistanceHex(dHashFromGray(grad,9,8),
    dHashFromGray(grad,9,8)),0);
  const half=new Float64Array(64).fill(0);
  for(let i=32;i<64;i++)half[i]=255;
  assert.equal(aHashFromGray(half,8,8),'00000000ffffffff');
  // Resize path: same gradient at 90x80 hashes identically.
  const big=new Float64Array(90*80);
  for(let y=0;y<80;y++)for(let x=0;x<90;x++)big[y*90+x]=x*2.8;
  assert.equal(dHashFromGray(big,90,80),'0000000000000000');
  assert.throws(()=>dHashFromGray(null,9,8),TypeError);
  assert.throws(()=>hammingDistanceHex('zz','00'),TypeError);
});

test('reverse-search handoffs: upload pages locally, URL only when pasted',()=>{
  const local=reverseSearchHandoffs({kind:'image'});
  assert.equal(local.handoffs.length,3);
  assert.ok(local.handoffs.every(h=>h.requiresUpload));
  assert.match(local.reason,/upload the image yourself/);
  assert.match(local.reason,/uploads nothing/);
  assert.ok(local.handoffs.some(h=>h.url==='https://lens.google.com/'));
  assert.ok(local.handoffs.some(h=>h.url==='https://tineye.com/'));
  const pub=reverseSearchHandoffs({kind:'image',
    imageUrl:'https://example.com/a b.jpg?x=1&y=2'});
  assert.ok(pub.handoffs.every(h=>!h.requiresUpload));
  assert.ok(pub.handoffs[0].url.startsWith(
    'https://lens.google.com/uploadbyurl?url=https%3A%2F%2Fexample.com%2Fa%2520b.jpg'));
  assert.ok(pub.handoffs.some(h=>h.url.startsWith('https://tineye.com/search?url=')));
  assert.ok(pub.handoffs.some(h=>h.url.includes('yandex.com/images/search')));
  assert.throws(()=>reverseSearchHandoffs({kind:'image',imageUrl:'javascript:alert(1)'}));
  assert.throws(()=>reverseSearchHandoffs({kind:'image',imageUrl:'not a url'}));
  for(const kind of ['audio','video']){
    const r=reverseSearchHandoffs({kind});
    assert.deepEqual(r.handoffs,[]);
    assert.match(r.reason,/No reliable public reverse search/);
  }
  assert.match(reverseSearchHandoffs({kind:'audio'}).reason,
    /AcoustID\/MusicBrainz lookup is not implemented/);
});

test('honesty copy catalogued; report carries limits; registry stays 75',()=>{
  const hint=DELIVERY_MESSAGES_EN['delivery.e09.provHint'];
  assert.match(hint,/No tool can accurately search all channels and websites/);
  assert.match(hint,/not guarantees/);
  assert.match(hint,/does not prove a file was never uploaded/);
  assert.match(hint,/Nothing is sent anywhere without your explicit per-search click/);
  assert.match(DELIVERY_MESSAGES_EN['delivery.e09.provAudioVideoNote'],
    /no fake button/);
  const report=provenanceReport({fileName:'a.jpg',size:3,sha256:'ab'.repeat(32),
    inventory:inventoryProvenance(jpegFixture(),{})});
  for(const line of PROVENANCE_HONESTY)assert.ok(report.txt.includes(line));
  assert.match(report.txt,/SHA-256: ababab/);
  assert.equal(TOOLS.length,75);
  // No network surface in the library, lazy load in the handler.
  const lib=readFileSync(new URL('../js/lib/provenance.js',import.meta.url),'utf8');
  assert.doesNotMatch(lib,/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
  const delivery=readFileSync(new URL('../js/tools/delivery.js',import.meta.url),'utf8');
  assert.match(delivery,/createLazyLoader\(\(\)=>import\('\.\.\/lib\/provenance\.js'\)\)/);
  assert.doesNotMatch(delivery,/^import[^;]*provenance/m);
  assert.match(lib,/rel:'noopener noreferrer'/);
  assert.match(lib,/export function provenanceSection/);
});

test('format sniff + malformed input never crashes',()=>{
  assert.deepEqual(detectMediaFormat(enc('hello'),{fileName:'x.mp4'}),
    {format:'mp4',kind:'video'});
  for(const junk of [new Uint8Array(0),enc('ID3'),new Uint8Array([0xff,0xd8,0xff]),
      enc('\x89PNGgarbage'),cat(u32beBytes(9999),enc('ftyp'),enc('isom'))]){
    const inv=inventoryProvenance(junk,{});
    assert.ok(Array.isArray(inv.findings));
    assert.ok(inv.summary.length>0);
  }
  assert.deepEqual(mineXmp('<x/>'),[]);
});

test('lazy budget: delivery static graph extra stays <=55,000 gz',()=>{
  // provenance.js is dynamically imported, so it must not appear in the
  // static graph; measure the two files this round grew plus hash.js as
  // a floor check and rely on round29 for the full graph accounting.
  const gz=f=>gzipSync(readFileSync(new URL('../'+f,import.meta.url)),
    {level:9}).length;
  const grown=gz('js/tools/delivery.js')+gz('js/lib/i18n-delivery.js')
    +gz('js/lib/hash.js');
  assert.ok(grown<=55_000,`grown delivery files gz ${grown} > 55000`);
});
