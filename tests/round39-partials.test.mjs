// Round 39 worker B — Partial 7 slice (CSV BOM) + PDF font
// improvement. Partial 7 remains Partial: E02 slugs strip
// non-Latin by design, the PDF core font still shows "?" for
// Bengali/Arabic/Hebrew/CJK/emoji letters, and CSVs inside the
// Passport ZIP (built directly in js/passport.js, not via
// downloadText) have no BOM. What closed here: spreadsheet apps
// now detect UTF-8 in downloaded CSVs, and Greek/Cyrillic text
// plus non-Latin digits are readable in PDFs instead of "?".
import {test} from 'node:test';
import assert from 'node:assert/strict';

// --- downloadText harness: capture the Blob downloadBlob receives ---
class FakeEl{
  constructor(tag){this.tagName=tag.toUpperCase();this.attrs={};
    this.dataset={};this.children=[];this.className='';this.clicked=false;}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(){}
  append(...c){this.children.push(...c);}
  click(){this.clicked=true;}
  remove(){this.removed=true;}
}
let captured=null;
globalThis.document={createElement:t=>new FakeEl(t),
  createTextNode:t=>({nodeType:3,textContent:String(t)}),
  body:{append(){}}};
const realCreate=URL.createObjectURL,realRevoke=URL.revokeObjectURL;
URL.createObjectURL=blob=>{captured=blob;return 'blob:fake';};
URL.revokeObjectURL=()=>{};
const realSetTimeout=globalThis.setTimeout;
// downloadBlob schedules a 60s revoke; unref it so the test
// process is not held open after the assertions finish.
globalThis.setTimeout=(fn,ms,...a)=>{
  const t=realSetTimeout(fn,ms,...a);t.unref?.();return t;};
const {downloadText}=await import('../js/ui.js');

async function downloadBytes(text,filename,type){
  captured=null;
  downloadText(text,filename,type);
  assert.ok(captured instanceof Blob,'a Blob was handed to the browser');
  return {bytes:new Uint8Array(await captured.arrayBuffer()),
    type:captured.type};
}
const BOM=[0xEF,0xBB,0xBF];
const utf8=s=>new TextEncoder().encode(s);
function assertBom(bytes,original,label){
  assert.deepEqual([...bytes.slice(0,3)],BOM,`${label}: UTF-8 BOM first`);
  assert.deepEqual(bytes.slice(3),utf8(original),
    `${label}: content after BOM byte-identical`);
}
function assertNoBom(bytes,original,label){
  assert.deepEqual(bytes,utf8(original),
    `${label}: no BOM, content byte-identical`);
}

test('CSV BOM: .csv filename gets BOM, non-Latin content intact',async()=>{
  const csv='name,city\nবাংলা,ঢাকা\nМосква,Αθήνα\n';
  const {bytes}=await downloadBytes(csv,'assets.csv','text/csv');
  assertBom(bytes,csv,'csv by name+type');
  // Filename alone (default text/plain type) is enough.
  assertBom((await downloadBytes(csv,'assets.csv')).bytes,csv,'csv by name');
  // Uppercase extension counts.
  assertBom((await downloadBytes(csv,'ASSETS.CSV')).bytes,csv,'.CSV');
  // Type alone (no extension) is enough, incl. charset parameter.
  assertBom((await downloadBytes(csv,'assets','text/csv;charset=utf-8')).bytes,
    csv,'csv by type');
  assertBom((await downloadBytes(csv,'assets','TEXT/CSV')).bytes,csv,'TEXT/CSV');
});

test('CSV BOM: txt/json/md/srt and lookalikes get no BOM',async()=>{
  const body='{"name":"বাংলা"}\n';
  for(const [name,type] of [['notes.txt','text/plain'],
      ['data.json','application/json'],['report.md','text/markdown'],
      ['subs.srt','text/plain'],['data.csv.txt','text/plain'],
      ['data.txt','text/csvx'],['csv','text/plain']]){
    const {bytes}=await downloadBytes(body,name,type);
    assertNoBom(bytes,body,`${name} ${type}`);
  }
});

test('CSV BOM: existing BOM never doubled, empty CSV is BOM-only',async()=>{
  const csv='\uFEFFname\nবাংলা\n';
  const {bytes}=await downloadBytes(csv,'a.csv','text/csv');
  assert.deepEqual(bytes,utf8(csv),'single BOM preserved as-is');
  const empty=await downloadBytes('','a.csv','text/csv');
  assert.deepEqual([...empty.bytes],BOM,'empty CSV still signals UTF-8');
  // Blob type is passed through unchanged.
  const typed=await downloadBytes('a,b\n','a.csv','text/csv;charset=utf-8');
  assert.equal(typed.type,'text/csv;charset=utf-8');
});

// --- PDF transliteration ---
const {toWinAnsiText,createPdfDocument,wrapText,measureTextWidth}
  =await import('../js/lib/pdf-writer.js');

test('PDF: Greek and Cyrillic transliterate letter-by-letter',()=>{
  assert.equal(toWinAnsiText('Αθήνα'),'Athena');
  assert.equal(toWinAnsiText('Ωμέγα'),'Omega');
  assert.equal(toWinAnsiText('Москва'),'Moskva');
  assert.equal(toWinAnsiText('Щербаков'),'Shcherbakov');
  assert.equal(toWinAnsiText('Київ'),'Kiyiv'); // Ukrainian і/ї
  assert.equal(toWinAnsiText('αβγδεζηθικλμνξοπρςστυφχψω'),
    'abgdezethiklmnxoprsstyphchpso');
  assert.equal(toWinAnsiText('ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'),
    'ABGDEZEThIKLMNXOPRSTYPhChPsO');
  assert.equal(toWinAnsiText('абвгдежзийклмнопрстуфхцчшщъыьэюяё'),
    'abvgdezhziyklmnoprstufkhtschshshchyeyuyayo');
  assert.equal(toWinAnsiText('АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯЁ'),
    'ABVGDEZhZIYKLMNOPRSTUFKhTsChShShchYEYuYaYo');
});

test('PDF: non-Latin digits become ASCII, letters stay honest ?',()=>{
  assert.equal(toWinAnsiText('২০২৬'),'2026'); // Bengali digits
  assert.equal(toWinAnsiText('१२३'),'123'); // Devanagari
  assert.equal(toWinAnsiText('٤٥٦'),'456'); // Arabic-Indic
  assert.equal(toWinAnsiText('۴۵۶'),'456'); // Extended Arabic-Indic
  assert.equal(toWinAnsiText('๑๒๓'),'123'); // Thai
  // Letters the core font cannot render: visible ?, never dropped,
  // never faked as a transliteration we cannot do reliably.
  assert.equal(toWinAnsiText('বাংলা'),'?????');
  assert.equal(toWinAnsiText('中文'),'??');
  assert.equal(toWinAnsiText('שלום'),'????');
  assert.equal(toWinAnsiText('🎬'),'?');
});

test('PDF: combining/invisible marks dropped, symbols stand in',()=>{
  assert.equal(toWinAnsiText('e\u0301'),'e'); // combining acute
  assert.equal(toWinAnsiText('a\u200Db'),'ab'); // ZWJ
  assert.equal(toWinAnsiText('\uFEFFx'),'x'); // BOM
  assert.equal(toWinAnsiText('₹500 ৳100'),'Rs.500 Tk.100');
  assert.equal(toWinAnsiText('Łódź'),'Lódz'); // ł + Latin-1 ó preserved
  assert.equal(toWinAnsiText('İstanbul'),'Istanbul');
  assert.equal(toWinAnsiText('a\u2011b\u202Fc'),'a-b c'); // NB hyphen/space
  // Earlier behaviour unchanged.
  assert.equal(toWinAnsiText('Café — €'),'Café \u0097 \u0080');
  assert.equal(toWinAnsiText('≈ − →'),'~ - ->');
  // Idempotent on already-converted text.
  const once=toWinAnsiText('Αθήνα — Москва ২০২৬');
  assert.equal(toWinAnsiText(once),once);
});

test('PDF: built document carries transliteration + exact metadata',()=>{
  const doc=createPdfDocument({title:'বাংলা Αθήνα Москва',
    headerTitle:'Report',footerText:'Finalora',
    createdAt:'2026-12-19T00:00:00Z'});
  doc.paragraph('Αθήνα and Москва, year ২০২৬, বাংলা stays visible as ????? here.');
  const bytes=doc.build();
  const s=Buffer.from(bytes).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4\n'));
  assert.ok(s.includes('(Athena and Moskva, year 2026, ????? stays visible'));
  // Metadata is exact UTF-16BE (বা = 09AC 09BE, Α = 0391).
  assert.ok(s.includes('/Title <FEFF09AC09BE'));
  assert.ok(s.includes('0391'));
  // xref still byte-exact with the longer transliterated streams.
  const startxref=Number(s.match(/startxref\n(\d+)\n%%EOF/)[1]);
  assert.equal(s.slice(startxref,startxref+4),'xref');
  // Wrapping measures transliterated width, never overflows.
  for(const line of wrapText('Щербаков '.repeat(20),180,{size:10}))
    assert.ok(measureTextWidth(line,10)<=180,line);
});
