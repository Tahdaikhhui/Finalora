// Round 14 worker C: tool deepening pass 13 — C07/C08/E02/E05, the
// thinnest caption/delivery tools by CHANGELOG age (C07 pass 3,
// C08 pass 4, E02 pass 6, E05 pass 8; every other C/E tool was
// deepened in passes 8-12). Pure reports + exports, measured facts.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {overlapReport,transcriptReport} from '../js/tools/caption.js';
import {slugReport,hashVerifyReport,parseExpectedHash}
  from '../js/tools/delivery.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const cue=(index,start,end,text='x')=>({index,start,end,text});

test('C07 overlapReport: verdicts, totals, resolvable split',()=>{
  const clean=overlapReport([cue(1,0,1000),cue(2,1000,2000)]);
  assert.equal(clean.verdict,'Passed — no overlaps');
  assert.equal(clean.overlapPairs,0);
  assert.equal(clean.totalOverlapMs,0);
  const fixable=overlapReport([cue(1,0,2000),cue(2,1500,3000),
    cue(3,2900,4000)]);
  assert.equal(fixable.verdict,'Warning — overlaps can be auto-trimmed');
  assert.equal(fixable.overlapPairs,2);
  assert.equal(fixable.cuesInvolved,3);
  assert.equal(fixable.cuesInvolvedPct,100);
  assert.equal(fixable.totalOverlapMs,600);
  assert.equal(fixable.maxOverlapMs,500);
  assert.equal(fixable.autoTrimmable,2);
  assert.equal(fixable.unresolved.length,0);
  // Trimming cue 1 to 60 ms is below the 400 ms floor: unresolved.
  const stuck=overlapReport([cue(1,0,2000),cue(2,100,3000)]);
  assert.equal(stuck.verdict,
    'Warning — overlaps need editorial decisions');
  assert.equal(stuck.unresolved.length,1);
  const invalid=overlapReport([cue(1,1000,1000)]);
  assert.equal(invalid.verdict,'Failed — invalid cue ranges');
  assert.equal(invalid.invalidRanges,1);
  assert.equal(overlapReport([]).verdict,'No cues to check');
  assert.throws(()=>overlapReport('nope'),/list/);
  assert.match(fixable.note,/counts in both/);
});

test('C08 transcriptReport: measured pace/coverage, labelled estimates',()=>{
  const rep=transcriptReport([
    cue(1,0,2000,'Hello brave new world.'),
    cue(2,3000,5000,'Second cue here now.')]);
  assert.equal(rep.words,8);
  assert.equal(rep.avgWordsPerCue,4);
  assert.deepEqual(rep.longestCue,{index:1,words:4});
  assert.equal(rep.spanSec,5);
  assert.equal(rep.coveragePct,80);
  assert.equal(rep.measuredWordsPerMinute,96);
  assert.ok(rep.readingMinutesEstimate>0);
  assert.equal(rep.readability,null); // too short for Flesch
  assert.ok(rep.topWords.length>=8);
  assert.match(rep.note,/assume 200\/150 wpm/);
  const empty=transcriptReport([]);
  assert.equal(empty.words,0);
  assert.equal(empty.measuredWordsPerMinute,null);
  assert.equal(empty.longestCue,null);
  assert.throws(()=>transcriptReport(null),/list/);
});

test('E02 slugReport: collisions, fallbacks, exports agree',()=>{
  const rep=slugReport(['My File!.MP4','my file.mp4','plain.txt']);
  assert.equal(rep.verdict,
    'Warning — collisions would overwrite each other');
  assert.deepEqual(rep.collisions,['my-file.mp4']);
  assert.equal(rep.changed,2);
  assert.equal(rep.unchanged,1);
  const numbered=slugReport(['My File!.MP4','my file.mp4'],
    {numberDuplicates:true});
  assert.equal(numbered.verdict,'Ready — every name is unique');
  assert.deepEqual(numbered.slugs,['my-file.mp4','my-file-2.mp4']);
  const fallback=slugReport(['日本語.mp4','ok.txt']);
  assert.deepEqual(fallback.fallbacks,['日本語.mp4']);
  assert.match(fallback.verdict,/became/);
  assert.equal(slugReport([]).verdict,'No names yet');
  assert.match(rep.csv,/original,slug,changed/);
  assert.match(rep.csv,/my-file\.mp4/);
  assert.match(rep.markdown,/does not promise/);
  assert.throws(()=>slugReport('x'),/list/);
});

test('E05 hashVerifyReport: match/mismatch record, honest limits',()=>{
  const h='a'.repeat(64);
  const parsed=parseExpectedHash(`${h}  clip.mp4`,'clip.mp4');
  const ok=hashVerifyReport({fileName:'clip.mp4',size:123,actual:h,
    parsed,generatedAt:'2026-12-18T00:00:00.000Z'});
  assert.equal(ok.verdict,'Match');
  assert.equal(ok.firstDifference,null);
  assert.equal(ok.matchedName,'clip.mp4');
  assert.match(ok.text,/Verdict: Match/);
  assert.match(ok.text,/does not prove ownership/);
  assert.equal(JSON.parse(ok.json).calculated,h);
  const bad=hashVerifyReport({fileName:'clip.mp4',
    actual:'b'+'a'.repeat(63),parsed});
  assert.equal(bad.verdict,'Mismatch');
  assert.equal(bad.firstDifference,1);
  assert.match(bad.text,/First difference: character 1 of 64/);
  assert.throws(()=>hashVerifyReport({actual:h,
    parsed:{error:'nope'}}),/nope/);
  assert.throws(()=>hashVerifyReport({actual:h,parsed:null}),
    /No expected hash/);
});

test('pass 13 wiring: panels and exports use the pure reports',()=>{
  const caption=readFileSync(resolve(root,'js/tools/caption.js'),'utf8')+readFileSync(resolve(root,'js/lib/i18n-caption.js'),'utf8');
  const delivery=readFileSync(resolve(root,'js/tools/delivery.js'),'utf8')+readFileSync(resolve(root,'js/lib/i18n-delivery.js'),'utf8'); // Round 19 catalogue
  for(const needle of ['overlapReport(d.parsed.cues)',
      'transcriptReport(d.parsed.cues)','Download report (JSON)',
      'Download overlaps (CSV)','Download report (.md)',
      'Measured pace','Caption coverage'])
    assert.ok(caption.includes(needle),'caption missing '+needle);
  for(const needle of ['slugReport(list,{',
      'hashVerifyReport({fileName:file.name',
      'Download CSV','Download Markdown','Download JSON',
      'Download record (JSON)','Download record (.txt)'])
    assert.ok(delivery.includes(needle),'delivery missing '+needle);
});
