// Round 30 worker C: caption tool deepening pass 29 (C08/C10 — the
// oldest-deepened caption tools, pass 20/21 era, still trusting
// caller-supplied averages/pace/coverage/estimates and unclamped
// counts). Pattern: derived-not-trusted facts, passed-reasons,
// hostile-input normalisation (counts clamped to what can exist,
// whole non-negative char counts, case-normalised format,
// single-line file names), fuller JSON/CSV/Markdown/txt of measured
// facts only. Caption cue text is never exported. No new UI
// strings, so no catalogue keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import {transcriptAnalysis,transcriptExports,
  subtitleRepairAnalysis,subtitleRepairExports,captionVerdict,
  captionBatchAnalysis}
  from '../js/lib/analysis-caption.js';
import {transcriptReport} from '../js/tools/caption.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('C08 transcript: facts derived, caller totals cannot falsify',()=>{
  const rep=transcriptReport([
    {index:1,start:0,end:4000,text:'SECRET alpha beta gamma'},
    {index:2,start:4000,end:8000,text:'delta epsilon zeta eta theta'}]);
  const a=transcriptAnalysis(rep);
  assert.match(a.verdict,/^Ready/);
  assert.equal(a.avgWordsPerCue,rep.avgWordsPerCue);
  assert.equal(a.measuredWordsPerMinute,rep.measuredWordsPerMinute);
  assert.ok(Math.abs(a.coveragePct-rep.coveragePct)<=0.1);
  assert.equal(a.readingMinutesEstimate,rep.readingMinutesEstimate);
  assert.equal(a.speakingMinutesEstimate,rep.speakingMinutesEstimate);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  // Hostile caller facts: every derived value is recomputed and
  // every count clamped to what the measured cues can contain.
  const hostile=transcriptAnalysis({cueCount:2,words:10,characters:3,
    sentences:99,avgWordsPerCue:999,emptyCues:50,spanSec:8,
    coveredSec:80,coveragePct:999,measuredWordsPerMinute:9999,
    readingMinutesEstimate:999,speakingMinutesEstimate:999,
    longestCue:{index:1.9,words:999},
    readability:{readingEase:65,gradeLevel:8,band:'SECRET band text'},
    topWords:[{word:'SECRET',count:9}],text:'SECRET cue text'});
  assert.equal(hostile.avgWordsPerCue,5);
  assert.equal(hostile.measuredWordsPerMinute,75);
  assert.equal(hostile.coveredSec,8);
  assert.equal(hostile.coveragePct,100);
  assert.equal(hostile.emptyCues,2);
  assert.equal(hostile.emptyCuePct,100);
  assert.equal(hostile.characters,10);
  assert.equal(hostile.sentences,10);
  assert.equal(hostile.wordsPerSentence,1);
  assert.deepEqual(hostile.longestCue,{index:1,words:10});
  assert.equal(hostile.longestCueSharePct,100);
  assert.equal(hostile.readingMinutesEstimate,0.05);
  assert.equal(hostile.speakingMinutesEstimate,0.07);
  assert.equal(hostile.readability.band,'Standard');
  assert.ok(!('topWords' in hostile)&&!('text' in hostile));
  assert.match(hostile.verdict,/^Warning/);
  // No positive span: pace stays honestly null, coverage clamped.
  const spanless=transcriptAnalysis({cueCount:1,words:5,spanSec:0,
    coveragePct:250});
  assert.equal(spanless.measuredWordsPerMinute,null);
  assert.equal(spanless.coveragePct,100);
  const ex=transcriptExports(rep,{fileName:'my\ncaptions.srt'});
  assert.equal(JSON.parse(ex.json).fileName,'my captions.srt');
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.match(ex.csv,/empty_cue_pct,/);
  assert.match(ex.csv,/longest_cue_share_pct,/);
  assert.match(ex.csv,/words_per_sentence,/);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt]){
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
    assert.ok(!body.includes('alpha'),'cue words must not leak');
  }
});

test('C10 repair: clamped counts, derived size facts, passed reason',()=>{
  const a=subtitleRepairAnalysis({format:' SRT ',cuesRecovered:4,
    changeCount:3,remainingErrorCount:0,overlapsRemaining:99,
    emptyCues:99,originalChars:1000.9,repairedChars:800});
  assert.equal(a.format,'srt');
  assert.equal(a.overlapsRemaining,6); // pairs among 4 cues at most
  assert.equal(a.emptyCues,4);
  assert.equal(a.emptyCuePct,100);
  assert.equal(a.originalChars,1000);
  assert.equal(a.sizeRatioPct,80);
  assert.equal(a.charDelta,-200);
  assert.match(a.verdict,/^Warning/);
  const clean=subtitleRepairAnalysis({format:'vtt',cuesRecovered:2,
    changeCount:1,originalChars:100,repairedChars:90});
  assert.match(clean.verdict,/^Ready — repaired/);
  assert.ok(clean.reasons.some(r=>/^Passed:/.test(r)));
  assert.ok(clean.reasons.some(r=>/90%/.test(r)));
  const hostile=subtitleRepairAnalysis({format:'bogus',
    cuesRecovered:-3,changeCount:NaN,emptyCues:'x',
    originalChars:-50,repairedChars:'x',text:'SECRET cue text'});
  assert.equal(hostile.cuesRecovered,0);
  assert.equal(hostile.format,'unknown');
  assert.equal(hostile.originalChars,null);
  assert.equal(hostile.repairedChars,null);
  assert.equal(hostile.sizeRatioPct,null);
  assert.equal(hostile.charDelta,null);
  assert.match(hostile.verdict,/^Failed/);
  const ex=subtitleRepairExports(
    {format:'srt',cuesRecovered:2,changeCount:1,originalChars:100,
     repairedChars:90,text:'SECRET cue text'},
    {fileName:'broken\nfile.srt'});
  assert.equal(JSON.parse(ex.json).fileName,'broken file.srt');
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.match(ex.csv,/size_ratio_pct,90/);
  assert.match(ex.csv,/char_delta,-10/);
  assert.match(ex.csv,/empty_cue_pct,0/);
  for(const body of [ex.json,ex.csv,ex.markdown,ex.txt])
    assert.ok(!body.includes('SECRET'),'cue text must not leak');
});

test('C01/C02/C12 verdict + batch names: hostile counts normalised',()=>{
  const passed=captionVerdict({structuralErrors:-2,overlaps:'x',
    tooFast:NaN,longLineCues:null,emptyCues:-1});
  assert.match(passed.verdict,/^Passed/);
  assert.deepEqual(passed.reasons,[]);
  const failed=captionVerdict({structuralErrors:'2.9'});
  assert.match(failed.verdict,/^Failed/);
  assert.ok(failed.reasons.some(r=>/^2 structural/.test(r)));
  const batch=captionBatchAnalysis([
    {name:'a\nb.srt',format:'srt',cueCount:1}]);
  assert.equal(batch.rows[0].name,'a b.srt');
});
