// Round 54 worker A: adopt-now-guarded Intl.Segmenter + Temporal.
// Segmenter word/grapheme counting and Temporal plain dates live in
// lazy js/lib/segment.js (off the homepage graph), wired through
// lib/text.js textStats/readabilityStats/topWords — the central
// counting helper C08/D09 already call. Fallbacks are the
// pre-Round-54 behaviour verbatim and are proven identical below
// against a copy of the legacy implementation. Counts carry a
// method label because ICU segmentation data varies by runtime.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {textStats,readabilityStats,topWords,parsePlainDate,
  plainDateDiffDays} from '../js/lib/text.js';
import * as segment from '../js/lib/segment.js';
import * as text from '../js/lib/text.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const NO_SEG={env:{}}; // env given, Segmenter absent -> fallback
const hasSegmenter=typeof Intl.Segmenter==='function';

// Legacy textStats, copied verbatim from pre-Round-54 lib/text.js.
function legacyTextStats(text){
  const t=String(text);
  const words=(t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)||[]).length;
  let term=0,pend=false,word=false;
  for(const ch of t){
    if('.!?…'.includes(ch)){if(pend){term++;pend=word=false;}}
    else{pend=true;if(!word&&/[\p{L}\p{N}]/u.test(ch))word=true;}
  }
  const sentences=term+(word?1:0);
  const paragraphs=t.split(/\n\s*\n/).filter(p=>p.trim()).length;
  const lines=t?t.split('\n').length:0;
  const letters=(t.match(/\p{L}/gu)||[]).length;
  return {characters:[...t].length,
    charactersNoSpaces:[...t.replace(/\s/g,'')].length,words,
    sentences,paragraphs,lines,
    readingMinutes:Math.round(words/200*100)/100,
    speakingMinutes:Math.round(words/150*100)/100,
    avgWordLength:words?Math.round(letters/words*100)/100:0};
}
const corpus=['','Hello world. This is Finalora!\n\nSecond paragraph here.',
  "don't stop well-known things, 3.14 and 1,000 items!",
  'Café naïve résumé — déjà vu…','আমি বাংলায় কথা বলি। ক্ষত্রিয়',
  'สวัสดีชาวโลกนี่คือการทดสอบ','你好世界这是一个测试',
  '👨‍👩‍👧‍👦 🇧🇩 é 👍🏽 family','a  b\tc\nd\n\ne','...?!','123 45.6'];

test('round54: fallback textStats identical to legacy when Segmenter absent',()=>{
  for(const s of corpus){
    const got=textStats(s,NO_SEG);
    assert.equal(got.countMethod,'regex-fallback');
    const {countMethod,...rest}=got;
    assert.deepEqual(rest,legacyTextStats(s),JSON.stringify(s));
    assert.deepEqual(textStats(s,{env:{Segmenter:undefined}}),got);
  }
});

test('round54: Segmenter counts scripts without spaces honestly',()=>{
  if(!hasSegmenter)return; // fallback identity above is the contract
  const thai=textStats('สวัสดีชาวโลกนี่คือการทดสอบ');
  assert.equal(thai.countMethod,'intl-segmenter');
  assert.ok(thai.words>textStats('สวัสดีชาวโลกนี่คือการทดสอบ',NO_SEG).words,
    'Thai dictionary segmentation beats regex fragments');
  const cjk=textStats('你好世界这是一个测试');
  assert.ok(cjk.words>1,'CJK is not one regex word');
  assert.equal(textStats('你好世界这是一个测试',NO_SEG).words,1);
  // Bengali combining marks fragmented the regex (6) — Segmenter
  // sees the 4 written words.
  assert.equal(textStats('আমি বাংলায় কথা বলি').words,4);
  assert.equal(textStats('আমি বাংলায় কথা বলি',NO_SEG).words,6);
  // Plain English headline counts are unchanged.
  assert.equal(textStats(
    'Hello world. This is Finalora!\n\nSecond paragraph here.').words,8);
});

test('round54: grapheme characters, code-point fallback',()=>{
  if(!hasSegmenter)return;
  for(const [s,graphemes] of [['👨‍👩‍👧‍👦',1],['🇧🇩',1],['é',1],
      ['ক্ষ',1],['a👍🏽b',3],['hello',5]])
    assert.equal(textStats(s).characters,graphemes,JSON.stringify(s));
  assert.equal(textStats('👨‍👩‍👧‍👦',NO_SEG).characters,7); // code points
  assert.equal(segment.graphemeCounts('a b').charactersNoSpaces,2);
  assert.equal(segment.graphemeCounts('a b',NO_SEG).method,
    'regex-fallback');
});

test('round54: count invariants hold on the Segmenter path (D09 guards)',()=>{
  for(const s of corpus){
    const st=textStats(s);
    assert.ok(st.charactersNoSpaces<=st.characters,JSON.stringify(s));
    assert.ok(st.words<=st.charactersNoSpaces||st.words===0,
      JSON.stringify(s));
    if(st.words)assert.ok(
      st.avgWordLength<=st.charactersNoSpaces/st.words+0.011,
      `avgWordLength derivable: ${JSON.stringify(s)}`);
    const topTotal=topWords(s,{limit:1000})
      .reduce((n,w)=>n+w.count,0);
    assert.ok(topTotal<=st.words,'top-word total within word count');
  }
});

test('round54: fake/throwing/malformed Segmenter falls back whole',()=>{
  const s='আমি বাংলায় কথা বলি';
  const legacy={...legacyTextStats(s),countMethod:'regex-fallback'};
  class ThrowsCtor{constructor(){throw new Error('nope');}}
  class ThrowsSegment{segment(){throw new Error('nope');}}
  class Malformed{segment(){return [{segment:42,isWordLike:true}];}}
  class NotIterable{segment(){return 42;}}
  for(const Segmenter of [ThrowsCtor,ThrowsSegment,Malformed,
      NotIterable,'not-a-function',null])
    assert.deepEqual(textStats(s,{env:{Segmenter}}),legacy);
  // A working injected Segmenter is actually used, both granularities.
  class Fake{
    constructor(_locale,{granularity}){this.g=granularity;}
    segment(t){
      return this.g==='word'
        ?[{segment:'aa',isWordLike:true},{segment:' ',isWordLike:false},
          {segment:'bb',isWordLike:true}]
        :[...t].map(segment=>({segment}));
    }
  }
  const got=textStats('aa bb',{env:{Segmenter:Fake}});
  assert.equal(got.words,2);
  assert.equal(got.countMethod,'intl-segmenter');
  assert.equal(got.avgWordLength,2);
});

test('round54: readability/topWords share the tokenisation + label',()=>{
  const prose='The cat sat on the mat. The dog ran in the sun. '
    +'We like to play all day. It is fun to run and jump.';
  const r=readabilityStats(prose);
  assert.ok(r.readingEase>70&&r.gradeLevel<8);
  assert.equal(r.countMethod,
    hasSegmenter?'intl-segmenter':'regex-fallback');
  assert.equal(readabilityStats(prose,NO_SEG).countMethod,
    'regex-fallback');
  assert.deepEqual(topWords('Apple apple banana Apple banana cherry'),
    [{word:'apple',count:3},{word:'banana',count:2},
     {word:'cherry',count:1}]);
  assert.deepEqual(topWords('a bb ccc',{minLength:3}),
    [{word:'ccc',count:1}]);
  // text.js re-exports are the segment.js functions, not copies.
  assert.equal(text.parsePlainDate,segment.parsePlainDate);
  assert.equal(text.plainDateDiffDays,segment.plainDateDiffDays);
  assert.equal(text.wordTokens,segment.wordTokens);
});

// Minimal fake Temporal: strict PlainDate.from + until, built on
// UTC calendar math so the test double cannot hide a rollover.
function fakeTemporal(){
  const parse=s=>{
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if(!m)throw new RangeError('bad format');
    const [y,mo,d]=[+m[1],+m[2],+m[3]];
    const dt=new Date(0);dt.setUTCFullYear(y,mo-1,d);
    dt.setUTCHours(0,0,0,0);
    if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==mo-1
      ||dt.getUTCDate()!==d)throw new RangeError('impossible date');
    return {year:y,month:mo,day:d,ms:dt.getTime(),
      until(other){return {days:Math.round((other.ms-this.ms)/86400000)};}};
  };
  return {PlainDate:{from:s=>parse(s)}};
}
const NO_TEMPORAL={env:{}};
const FAKE_TEMPORAL={env:{Temporal:fakeTemporal()}};

test('round54: plain dates valid/invalid identical on both paths',()=>{
  const valid=['2026-12-19','2024-02-29','2000-02-29','0001-01-01',
    '9999-12-31','2026-01-31'];
  const invalid=['2026-02-30','2023-02-29','1900-02-29','2026-13-01',
    '2026-00-10','2026-01-00','2026-01-32','2026-04-31','2026-2-03',
    '2026/02/03','2026-02-03T00:00:00Z',' 2026-02-03','2026-02-03 ',
    'not-a-date','',20260203,null,undefined,new Date()];
  for(const v of valid){
    assert.deepEqual(parsePlainDate(v,NO_TEMPORAL),
      {date:v,method:'date-fallback'});
    assert.deepEqual(parsePlainDate(v,FAKE_TEMPORAL),
      {date:v,method:'temporal'});
  }
  for(const v of invalid){
    assert.equal(parsePlainDate(v,NO_TEMPORAL),null,JSON.stringify(v));
    assert.equal(parsePlainDate(v,FAKE_TEMPORAL),null,JSON.stringify(v));
  }
  // Date itself would roll 2026-02-30 over to March — we reject it.
  assert.equal(new Date('2026-02-30').getUTCMonth(),2);
});

test('round54: plain-date diff identical Temporal vs fallback',()=>{
  const cases=[['2026-01-01','2026-01-01',0],
    ['2026-01-01','2026-01-31',30],['2026-01-31','2026-01-01',-30],
    ['2024-02-28','2024-03-01',2],['2023-02-28','2023-03-01',1],
    ['2025-12-31','2026-01-01',1],['2026-03-07','2026-03-09',2],
    ['0001-01-01','0002-01-01',365],['2000-01-01','2001-01-01',366]];
  for(const [a,b,days] of cases){
    assert.deepEqual(plainDateDiffDays(a,b,NO_TEMPORAL),
      {days,method:'date-fallback'},`${a}->${b}`);
    assert.deepEqual(plainDateDiffDays(a,b,FAKE_TEMPORAL),
      {days,method:'temporal'},`${a}->${b}`);
  }
  assert.equal(plainDateDiffDays('2026-02-30','2026-03-01',NO_TEMPORAL),null);
  assert.equal(plainDateDiffDays('2026-02-30','2026-03-01',FAKE_TEMPORAL),null);
  assert.equal(plainDateDiffDays('2026-01-01','junk',FAKE_TEMPORAL),null);
});

test('round54: untrustworthy Temporal is rejected, never rolled over',()=>{
  const rejecting={env:{Temporal:{PlainDate:{
    from(){throw new RangeError('no');}}}}};
  assert.equal(parsePlainDate('2026-01-15',rejecting),null);
  const lying={env:{Temporal:{PlainDate:{
    from:()=>({year:2026,month:3,day:2})}}}}; // Feb 30 -> Mar 2 lie
  assert.equal(parsePlainDate('2026-02-30',lying),null);
  // Non-integer until() drops to identical calendar math, relabelled.
  const badUntil={env:{Temporal:{PlainDate:{from:s=>{
    const [year,month,day]=s.split('-').map(Number);
    return {year,month,day,until:()=>({days:1.5})};
  }}}}};
  assert.deepEqual(plainDateDiffDays('2026-01-01','2026-01-11',badUntil),
    {days:10,method:'date-fallback'});
});

test('round54: segment.js/text.js stay off the homepage graph',()=>{
  const seen=new Set(),queue=[resolve(root,'js/app.js')];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  const home=[...seen].map(f=>relative(root,f));
  assert.ok(!home.includes('js/lib/segment.js'));
  assert.ok(!home.includes('js/lib/text.js'));
  const total=home.reduce((a,f)=>a+gzipSync(
    readFileSync(resolve(root,f)),{level:9}).length,0);
  // Round 56: floor raised 1,800 -> 3,500 after the command-
  // center + secondary-pages lazy split (homepage JS 52,092 ->
  // 49,947 gz, margin 4,053; 54,000 budget unchanged). See
  // tests/round56-homepage.test.mjs.
  assert.ok(54_000-total>=3_500,
    `homepage JS gz ${total} margin ${54_000-total} < 3500`);
});
