import {test} from 'node:test';
import assert from 'node:assert/strict';
// Round 11 security audit pass 2 — parser fuzz-ish cases. Malformed or
// hostile inputs must fail gracefully or sanitise: never throw uncaught,
// never hang, never emit traversal names / unescaped payloads.
globalThis.document={createElement:t=>({tagName:t.toUpperCase(),attrs:{},
  dataset:{},children:[],setAttribute(k,v){this.attrs[k]=String(v);},
  addEventListener(){},append(...c){this.children.push(...c);}}),
  createTextNode:t=>({nodeType:3,textContent:String(t)})};
const {parseSubtitles,serializeSubtitles,analyzeCues,cuesToText,
  parseTimestamp,repairSubtitles}=await import('../js/lib/captions.js');
const {sanitizeZipPath,planZipEntries,createZipBlobParts,buildZipBlob}
  =await import('../js/lib/zip.js');
const {createPdfDocument,wrapText,escapePdfString}
  =await import('../js/lib/pdf-writer.js');
const {sanitizeFilename,slugifyFilename,renameFiles}
  =await import('../js/lib/text.js');
const {slugifyList}=await import('../js/tools/delivery.js');
const {parsePageRanges,sanitizePdfMetadata}
  =await import('../js/tools/document.js');
const {validateSnapshot}=await import('../js/lib/opfs-backup.js');
const {importCustomPresets}=await import('../js/lib/presets.js');

// ---------- Captions ----------
test('captions: BOM/CRLF/NUL chaos and nested tags parse without throwing',()=>{
  const srt='\uFEFF1\r\n00:00:01,000 --> 00:00:02,000\r\n'
    +'<b><i>Hello\u0000 world</i></b>\r\r\n\r\n'
    +'2\n00:00:03,000 --> 00:00:04,500\nSecond <script>alert(1)</script>\n';
  const {cues,errors}=parseSubtitles(srt);
  assert.equal(cues.length,2);
  assert.ok(cues[0].text.includes('Hello'));
  assert.ok(Array.isArray(errors));
  const txt=cuesToText(cues);
  assert.ok(!txt.includes('<script>'),'tags stripped in text export');
});

test('captions: huge timestamps/sequence numbers rejected, never Infinity',()=>{
  assert.equal(parseTimestamp('9'.repeat(400)+':00:00,000'),null);
  assert.equal(parseTimestamp('999999:59:59,999')>0,true);
  assert.ok(Number.isFinite(parseTimestamp('999999:59:59,999')));
  const {cues,errors}=parseSubtitles(
    '9'.repeat(400)+'\n00:00:01,000 --> 00:00:02,000\nx\n\n'
    +'2\n'+'9'.repeat(400)+':00:00,000 --> 00:00:03,000\ny\n');
  assert.ok(errors.length>=2);
  for(const c of cues){
    assert.ok(Number.isFinite(c.start)&&Number.isFinite(c.end));
    assert.ok(c.id===null||Number.isSafeInteger(c.id));
  }
  assert.ok(!JSON.stringify(cues).includes('null,null'));
});

test('captions: empty/header-only/garbage inputs report errors, no throw',()=>{
  for(const input of ['','   \n\n','WEBVTT\n','WEBVTT\n\nNOTE hi\n\nSTYLE\n::cue{}\n',
      '\u0000\u0001\u0002','--> --> -->\n','1\nnot a time\ntext\n']){
    const r=parseSubtitles(input);
    assert.ok(Array.isArray(r.cues)&&Array.isArray(r.errors),JSON.stringify(input));
  }
  assert.doesNotThrow(()=>repairSubtitles('\uFEFFgarbage\r\n\r\nmore'));
  assert.doesNotThrow(()=>analyzeCues([{index:1,start:0,end:1000},
    {index:2,start:NaN,end:Infinity,text:null}]));
});

test('captions: serialise cannot be broken out of by id/settings/text',()=>{
  const out=serializeSubtitles([
    {index:1,id:'evil\n\n00:00:09.000 --> 00:00:10.000\ninjected',
     start:0,end:1000,text:'hello\n\n\nworld',settings:'x\n\ny'},
    {index:2,id:'a --> b',start:2000,end:3000,text:'two'},
  ],'vtt');
  const reparsed=parseSubtitles(out,'vtt');
  assert.equal(reparsed.cues.length,2,
    'hostile id/settings/text must not create extra cues: '+out);
});

test('captions: entity decoding bounds code points',()=>{
  const out=cuesToText([{index:1,start:0,end:1,
    text:'&#999999999; &#65; &amp; &#x41;'}]);
  assert.ok(out.includes('A'));
  assert.ok(!out.includes('\uFFFD\uFFFD'));
});

// ---------- ZIP writer (Finalora never extracts ZIPs) ----------
test('zip: traversal/absolute/backslash/drive names are sanitised',()=>{
  const cases={
    '../../etc/passwd':'etc/passwd',
    '/abs/path.txt':'abs/path.txt',
    'a\\..\\..\\b.txt':'a/b.txt',
    'C:\\windows\\x.txt':'C-/windows/x.txt',
    '...':'file','..':'file','/':'file','a//b/./c.txt':'a/b/c.txt',
    'dir/../../evil.sh':'dir/evil.sh',
  };
  for(const [input,expected] of Object.entries(cases))
    assert.equal(sanitizeZipPath(input),expected,input);
  for(const name of Object.keys(cases)){
    const out=sanitizeZipPath(name);
    assert.ok(!out.split('/').includes('..')&&!out.startsWith('/'),out);
  }
});

test('zip: duplicates numbered case-insensitively, limits enforced',()=>{
  const plan=planZipEntries([{name:'A.txt',size:1},{name:'a.txt',size:1},
    {name:'a-2.txt',size:1},{name:'CON.txt',size:1}]);
  const names=plan.entries.map(e=>e.name);
  assert.equal(new Set(names.map(n=>n.toLowerCase())).size,names.length);
  assert.throws(()=>planZipEntries([]),/Nothing/);
  assert.throws(()=>planZipEntries(
    Array.from({length:65536},(_,i)=>({name:'f'+i,size:0}))),/65535/);
  assert.throws(()=>planZipEntries([{name:'a',size:2**32}]),/ZIP32/);
  assert.throws(()=>planZipEntries([{name:'a',size:-1}]),/size/);
  assert.throws(()=>planZipEntries([{name:'a',size:NaN}]),/size/);
  const parts=createZipBlobParts([{name:'../../x.txt',
    data:new TextEncoder().encode('hi')}]);
  const bytes=Buffer.concat(parts.map(p=>Buffer.from(p)));
  assert.ok(bytes.includes(Buffer.from('x.txt')));
  assert.ok(!bytes.includes(Buffer.from('../')));
});

test('zip: buildZipBlob total-size guard rejects before packaging',async()=>{
  await assert.rejects(
    buildZipBlob([{name:'a.bin',data:new Uint8Array(100)}],
      {maxTotalBytes:10}),
    /exceeds the 10-byte/);
});

// ---------- PDF writer ----------
test('pdf: hostile strings are escaped in content and metadata',()=>{
  assert.equal(escapePdfString('a) Tj ET (b'),'a\\) Tj ET \\(b');
  const doc=createPdfDocument({title:'x) /Evil (y',headerTitle:'T) evil ('});
  doc.paragraph('body) Tj ET /OpenAction (x');
  const text=new TextDecoder('latin1').decode(doc.build());
  assert.ok(text.includes('body\\) Tj'));
  assert.ok(!text.includes('/OpenAction (x'));
  assert.ok(text.startsWith('%PDF-'));
});

test('pdf: huge unbroken word wraps in linear time, content preserved',()=>{
  const word='x'.repeat(100000);
  const started=Date.now();
  const lines=wrapText(word,400,{size:10});
  assert.ok(Date.now()-started<5000,'wrap must not be quadratic');
  assert.equal(lines.join(''),word);
});

test('pdf: NaN margin / hostile table widths never emit NaN operators',()=>{
  const doc=createPdfDocument({margin:'evil',title:'t'});
  doc.paragraph('hello world');
  doc.table({columns:[{label:'A',width:NaN},{label:'B',width:-5},
    {label:'C',width:Infinity}],rows:[['1','2','3']]});
  const text=new TextDecoder('latin1').decode(doc.build());
  assert.ok(!text.includes('NaN')&&!text.includes('Infinity'));
});

test('pdf: many pages build with a correct page count',()=>{
  const doc=createPdfDocument({title:'many'});
  for(let i=0;i<500;i++){doc.paragraph('page '+i);doc.pageBreak();}
  const text=new TextDecoder('latin1').decode(doc.build());
  assert.ok(text.includes('/Count 501'));
});

// ---------- Rename / slug ----------
test('rename/slug: traversal, reserved and hostile names sanitised',()=>{
  for(const name of ['../../evil.sh','..\\..\\evil.bat','/etc/passwd',
      'CON','nul.txt','...','a/b/c.txt','name<>:"|?*.txt']){
    const [r]=renameFiles([name],{pattern:'{name}{ext}'});
    assert.ok(!r.to.includes('/')&&!r.to.includes('\\'),r.to);
    assert.ok(r.to.length>0);
  }
  assert.equal(slugifyFilename('../../etc/passwd'),'etc-passwd');
  assert.ok(sanitizeFilename('a.'+'x'.repeat(300)).length<=200,
    'long fake extension must not bypass the length cap');
  assert.ok(sanitizeFilename('CON.'+'x'.repeat(300)).length<=200);
  const {slugs}=slugifyList(['My File!.mp4','my file.mp4','MY FILE.mp4'],
    {numberDuplicates:true});
  assert.equal(new Set(slugs).size,3);
});

// ---------- Document tools / imports ----------
test('page ranges: huge/hostile ranges rejected with honest errors',()=>{
  assert.deepEqual(parsePageRanges('1-3, 5',10),[[1,3],[5,5]]);
  for(const bad of ['0','11','3-1','1-999999999999999999999','a','1;drop',
      '1-2-3','',Array(300).fill('1').join(',')])
    assert.throws(()=>parsePageRanges(bad,10),Error,JSON.stringify(bad));
});

test('PDF metadata sanitiser strips controls and caps lengths',()=>{
  const m=sanitizePdfMetadata({title:'a\u0000b\nc'+'x'.repeat(1000),
    author:42,keywords:'a,b,a,'+'k,'.repeat(200)});
  assert.ok(!/[\u0000-\u001f]/.test(m.title));
  assert.ok(m.title.length<=300);
});

test('snapshot validation rejects hostile shapes',()=>{
  assert.equal(validateSnapshot(null).ok,false);
  assert.equal(validateSnapshot({projects:'x'}).ok,false);
  assert.equal(validateSnapshot({projects:Array(201).fill({})}).ok,false);
  assert.equal(validateSnapshot({projects:[{id:'p'}]}).ok,true);
});

test('preset import: over-cap list and quota failure are honest errors',()=>{
  const storage={getItem:()=>null,setItem:()=>{}};
  assert.throws(()=>importCustomPresets(
    JSON.stringify({presets:Array(501).fill({name:'Ab',checks:['hash']})}),
    storage),/500-entry/);
  const full={getItem:()=>null,
    setItem:()=>{throw new Error('QuotaExceededError');}};
  assert.throws(()=>importCustomPresets(
    JSON.stringify({presets:[{name:'Good One',checks:['hash']}]}),full),
    /full or blocked/);
  assert.throws(()=>importCustomPresets('{not json',storage),/not valid JSON/);
});
