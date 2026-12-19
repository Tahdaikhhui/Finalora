import test from 'node:test';
import assert from 'node:assert/strict';
import {createPdfDocument,escapePdfString,toWinAnsiText,wrapText,
  measureTextWidth,STATUS_COLORS} from '../js/lib/pdf-writer.js';
import {normalizeProject,runChecks,markExport,
  availablePresets,PASSPORT_LIMITATIONS} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {buildPassportPdf,buildManifest} from '../js/lib/passport-exports.js';
import * as presetsModule from '../js/lib/presets.js';

// Byte-preserving decode: charCode == byte value, so string indexes are
// byte offsets (exactly what the xref table must contain).
const latin1=bytes=>Buffer.from(bytes).toString('latin1');
const fmt=n=>{const r=Math.round(n*100)/100;return Object.is(r,-0)?'0':String(r);};
const rgbOp=c=>c.map(fmt).join(' ')+' rg';

function assertValidStructure(bytes){
  const s=latin1(bytes);
  assert.ok(s.startsWith('%PDF-1.4\n'),'PDF 1.4 header');
  assert.ok(s.trimEnd().endsWith('%%EOF'),'EOF marker');
  assert.match(s,/\/Type \/Catalog \/Pages 2 0 R/);
  assert.match(s,/\/BaseFont \/Helvetica \/Encoding/);
  assert.match(s,/\/BaseFont \/Helvetica-Bold \/Encoding/);
  assert.match(s,/\/WinAnsiEncoding/);
  assert.match(s,/\/ToUnicode \d+ 0 R/);
  // startxref points at the xref table; every entry points at its object.
  const startxref=Number(s.match(/startxref\n(\d+)\n%%EOF/)[1]);
  assert.equal(s.slice(startxref,startxref+4),'xref');
  const [,count]=s.slice(startxref).match(/^xref\n0 (\d+)\n/);
  const entries=s.slice(startxref).split('\n').slice(2,2+Number(count));
  assert.equal(entries[0],'0000000000 65535 f ');
  for(let n=1;n<Number(count);n++){
    const offset=Number(entries[n].slice(0,10));
    assert.match(entries[n],/^\d{10} 00000 n $/);
    assert.equal(s.slice(offset,offset+`${n} 0 obj`.length),`${n} 0 obj`,
      `xref offset for object ${n}`);
  }
  assert.match(s,new RegExp(`trailer\\n<< /Size ${count} /Root 1 0 R /Info \\d+ 0 R >>`));
  // Every stream /Length is the exact byte length of its stream data.
  for(const m of s.matchAll(/<< \/Length (\d+) >>\nstream\n/g)){
    const dataStart=m.index+m[0].length;
    const dataEnd=s.indexOf('\nendstream',dataStart);
    assert.equal(dataEnd-dataStart,Number(m[1]),'stream length');
  }
  return s;
}
const pageCount=s=>Number(s.match(/\/Type \/Pages .*\/Count (\d+)/)[1]);

test('pdf writer: structure, xref offsets, trailer, metadata',()=>{
  const doc=createPdfDocument({title:'Quarterly (final) report',
    author:'Finalora',subject:'Publishing Passport',
    createdAt:'2026-12-18T12:00:00.000Z',
    headerTitle:'Publishing Passport',headerSubtitle:'Launch film',
    footerText:'Finalora Publishing Passport'});
  doc.heading('Checks').paragraph('Hello PDF.');
  const bytes=doc.build();
  assert.ok(bytes instanceof Uint8Array);
  const s=assertValidStructure(bytes);
  assert.equal(pageCount(s),1);
  assert.ok(s.includes('/Title (Quarterly \\(final\\) report)'));
  assert.ok(s.includes('/Author (Finalora)'));
  assert.ok(s.includes('/Subject (Publishing Passport)'));
  assert.ok(s.includes('/CreationDate (D:20261218120000Z)'));
  assert.ok(s.includes('(FINALORA)')); // header band
  assert.ok(s.includes('(Publishing Passport)'));
  assert.ok(s.includes('(Page 1 of 1)')); // footer page number
  assert.ok(s.includes('(Hello PDF.)')); // uncompressed content stream
  // Deterministic for identical input + timestamp.
  const again=createPdfDocument({title:'Quarterly (final) report',
    author:'Finalora',subject:'Publishing Passport',
    createdAt:'2026-12-18T12:00:00.000Z',
    headerTitle:'Publishing Passport',headerSubtitle:'Launch film',
    footerText:'Finalora Publishing Passport'});
  again.heading('Checks').paragraph('Hello PDF.');
  assert.deepEqual(again.build(),bytes);
});

test('pdf writer: wrapping, multi-page pagination, repeated table header',()=>{
  const doc=createPdfDocument({title:'Long',headerTitle:'Long report',
    headerSubtitle:'Many pages',footerText:'Footer',
    createdAt:'2026-12-18T12:00:00Z'});
  for(let i=0;i<160;i++)
    doc.bullet(`Item ${i}: the quick brown fox jumps over the lazy dog again.`);
  doc.table({columns:[{label:'Check',width:140},{label:'Detail',width:359}],
    rows:[['Long detail','word '.repeat(1600).trim()]]});
  const s=assertValidStructure(doc.build());
  const pages=pageCount(s);
  assert.ok(pages>=4,`expected several pages, got ${pages}`);
  assert.ok(s.includes(`(Page 1 of ${pages})`));
  assert.ok(s.includes(`(Page ${pages} of ${pages})`));
  assert.ok((s.match(/\(DETAIL\)/g)||[]).length>=2,'table header repeats');
  // wrapText never exceeds its width, even for an unbroken hash.
  const hash='a'.repeat(64);
  for(const line of wrapText(hash,120,{size:10}))
    assert.ok(measureTextWidth(line,10)<=120,line);
  for(const line of wrapText('hello world '.repeat(30),200,{size:10,bold:true}))
    assert.ok(measureTextWidth(line,10,{bold:true})<=200,line);
});

test('pdf writer: escaping and WinAnsi charset honesty',()=>{
  assert.equal(escapePdfString('a(b)c\\d'),'a\\(b\\)c\\\\d');
  assert.equal(toWinAnsiText('—').charCodeAt(0),151); // em dash byte
  assert.equal(toWinAnsiText('•').charCodeAt(0),149);
  assert.equal(toWinAnsiText('€').charCodeAt(0),128);
  assert.equal(toWinAnsiText('Café'),'Café'); // Latin-1 preserved
  assert.equal(toWinAnsiText('≈ − →'),'~ - ->'); // transliterated
  assert.equal(toWinAnsiText('ā'),'a'); // diacritic stripped
  assert.equal(toWinAnsiText('বাংলা'),'?????'); // visible placeholder
  assert.equal(toWinAnsiText('🎬'),'?');
  // Idempotent: already-converted text survives a second pass.
  assert.equal(toWinAnsiText(toWinAnsiText('a — b • c')),'a \u0097 b \u0095 c');

  const doc=createPdfDocument({title:'বাংলা Café — (final) \\ cut 🎬',
    author:'Finalora',headerTitle:'Report — Café',
    footerText:'Footer • Finalora',createdAt:'2026-12-18T12:00:00Z'});
  doc.paragraph('Café — naïve façade, বাংলা text, emoji 🎬, parens (here), backslash \\.');
  const bytes=doc.build();
  const s=assertValidStructure(bytes); // offsets valid despite high bytes
  assert.ok(s.includes('Caf\u00e9 \u0097 na\u00efve fa\u00e7ade, ????? text'));
  assert.ok(s.includes('parens \\(here\\), backslash \\\\.'));
  // Metadata keeps the exact title as UTF-16BE hex (বা = 09AC 09BE).
  assert.ok(s.includes('/Title <FEFF'));
  assert.ok(s.includes('09AC09BE'));
});

test('pdf writer: status colours for Passed/Warning/Failed/neutral',()=>{
  const doc=createPdfDocument({title:'States',headerTitle:'States',
    createdAt:'2026-12-18T12:00:00Z'});
  doc.statRow([{label:'Passed',value:3,status:'Passed'},
    {label:'Warning',value:2,status:'Warning'},
    {label:'Failed',value:1,status:'Failed'}]);
  doc.table({columns:[{label:'Check',width:200},{label:'State',width:120},
      {label:'Detail',width:179}],
    rows:[['A',{pill:'Passed'},'ok'],['B',{pill:'Warning'},'careful'],
      ['C',{pill:'Failed'},'broken'],['D',{pill:'Not tested'},'pending']]});
  const s=assertValidStructure(doc.build());
  for(const state of ['Passed','Warning','Failed','neutral']){
    assert.ok(s.includes(rgbOp(STATUS_COLORS[state].text)),
      `${state} text colour operator`);
    assert.ok(s.includes(rgbOp(STATUS_COLORS[state].background)),
      `${state} background colour operator`);
  }
  for(const label of ['Passed','Warning','Failed','Not tested'])
    assert.ok(s.includes(`(${label})`),label);
});

const SHA='a'.repeat(64);
function fixtureProject(){
  const p=normalizeProject({id:'p-test1',name:'Café Launch — (final) cut',
    presetId:'youtube',presetVersion:'Finalora guidance v1.0 · 2026-12-18',
    createdAt:1797571200000,updatedAt:1797571200000,
    assets:[
      {name:'master.mp4',size:524288000,type:'video/mp4',kind:'video',
        addedAt:'2026-12-18T00:00:00.000Z',sha256:SHA,
        recordSource:'device-inspection',
        facts:{width:1920,height:1080,aspect:'16:9'}},
      {name:'subs.srt',size:4096,type:'text/plain',kind:'captions',
        addedAt:'2026-12-18T00:00:00.000Z',sha256:'c'.repeat(64),
        recordSource:'device-inspection',
        facts:{format:'srt',cues:10,errors:2,overlaps:0,avgCps:12}}],
    checklist:[{label:'Final version confirmed',done:true},
      {label:'Backup stored',done:false}],
    sources:[{asset:'master.mp4',origin:'Own camera',licence:'Own work',
      attribution:'',recordedAt:'2026-12-18T00:00:00.000Z'}],
    history:[{at:'2026-12-18T00:00:00.000Z',event:'Project created'}],
    checks:{}}).project;
  p.checks=runChecks(p,new Date('2026-12-18T12:00:00Z'));
  markExport(p,['report'],'2026-12-18T12:05:00.000Z');
  return p;
}

test('passport PDF: manifest data, check states, limitations, warnings',()=>{
  const bytes=buildPassportPdf(fixtureProject(),
    {exportedAt:'2026-12-18T12:06:00.000Z'});
  assert.ok(bytes instanceof Uint8Array);
  const s=assertValidStructure(bytes);
  assert.ok(pageCount(s)>=2);
  assert.ok(s.includes('(Publishing Passport)'));
  assert.ok(s.includes('Caf\u00e9 Launch \u0097 \\(final\\) cut')); // project name
  assert.ok(s.includes('YouTube video publishing preparation \\(youtube\\)'));
  assert.ok(s.includes('Finalora guidance v1.0')); // guidance version
  assert.ok(s.includes('(Passed)')&&s.includes('(Failed)')); // check states
  assert.ok(s.includes(rgbOp(STATUS_COLORS.Passed.text)));
  assert.ok(s.includes(rgbOp(STATUS_COLORS.Failed.text)));
  assert.ok(s.includes('master.mp4')&&s.includes('subs.srt')); // assets
  assert.ok(s.includes(SHA.slice(0,40))); // hash recorded (wrapped)
  assert.ok(s.includes('Own camera')); // source register
  assert.ok(s.includes('([x])')&&s.includes('Final version confirmed'));
  assert.ok(s.includes('(Limitations)'));
  assert.ok(s.includes('Technical preparation record only'));
  assert.ok(PASSPORT_LIMITATIONS.length>=4);
  assert.ok(s.includes('WinAnsi character set')); // charset limitation stated
  assert.ok(s.includes('/CreationDate (D:20261218120600Z)'));

  // Empty / not-run project is reported honestly, never dressed up.
  const empty=normalizeProject({id:'p-empty',name:'Empty',presetId:'youtube',
    assets:[],checklist:[],sources:[],history:[],checks:{}}).project;
  const s2=assertValidStructure(buildPassportPdf(empty,
    {exportedAt:'2026-12-18T12:06:00.000Z'}));
  assert.ok(s2.includes('Checks have not been run'));
  assert.ok(s2.includes('No assets recorded.'));
  assert.throws(()=>buildPassportPdf(null),/project is required/);
});

test('passport presets: availablePresets fallback keeps built-ins working',()=>{
  const presets=availablePresets();
  assert.ok(Array.isArray(presets)&&presets.length>=8);
  assert.ok(presets.some(p=>p.id==='youtube'));
  for(const p of presets){
    assert.equal(typeof p.id,'string');
    assert.equal(typeof p.name,'string');
    assert.ok(Array.isArray(p.checks));
  }
  // Unknown preset still cannot run checks (custom or otherwise).
  const unknown=normalizeProject({id:'p-x',name:'x',presetId:'nope',
    assets:[]}).project;
  assert.deepEqual(runChecks(unknown),{});
});

test('passport presets: custom preset (when present) runs standard checks',()=>{
  if(typeof presetsModule.saveCustomPreset!=='function'
      ||typeof presetsModule.allPresets!=='function'){
    // Older presets.js: built-in fallback already covered above.
    assert.ok(availablePresets().some(p=>p.id==='youtube'));
    return;
  }
  const store=new Map();
  globalThis.localStorage={
    getItem:k=>store.has(k)?store.get(k):null,
    setItem:(k,v)=>store.set(k,String(v)),
    removeItem:k=>store.delete(k)};
  try{
    const saved=presetsModule.saveCustomPreset({name:'My delivery checks',
      checks:['hash','report','checklist'],guidance:'Mine.'});
    assert.ok(availablePresets().some(p=>p.id===saved.id),
      'preset select source includes the custom preset');
    const {project,warnings}=normalizeProject({id:'p-custom',name:'Custom job',
      presetId:saved.id,assets:[{name:'a.mp4',size:10,kind:'video',
        sha256:SHA,recordSource:'device-inspection',facts:{}}],
      checklist:[{label:'Done',done:true}],sources:[],history:[],checks:{}});
    assert.ok(!warnings.some(w=>/Unknown workflow preset/.test(w)));
    const checks=runChecks(project,new Date('2026-12-18T12:00:00Z'));
    assert.deepEqual(Object.keys(checks).sort(),
      ['checklist','hash','report']); // only standard check ids
    assert.equal(checks.hash.state,'Passed');
    assert.equal(checks.checklist.state,'Passed');
    assert.equal(checks.report.state,'Not tested');
    assert.equal(buildManifest(project).project.presetName,'My delivery checks');
    const pdf=latin1(buildPassportPdf(project,
      {exportedAt:'2026-12-18T12:06:00.000Z'}));
    assert.ok(pdf.includes('My delivery checks'));
  }finally{
    delete globalThis.localStorage;
  }
});
