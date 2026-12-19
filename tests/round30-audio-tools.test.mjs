// Round 30 worker B: tool deepening (A04/A11, the oldest-deepened
// audio tools — pass 21 — still trusting caller threshold dB/percent
// and block counts). Pattern: passed-reasons, derived-not-trusted
// facts (threshold dB from 20·log10, percent from count ÷ decoded
// samples, gated share/crest/window deltas from measured facts),
// hostile-input normalisation (whole counts, run capped at count,
// duplicate thresholds merged, impossible orderings flagged with the
// derived fact withheld, single-line file/method names), fuller
// JSON/CSV/Markdown/txt of measured facts only. No new UI strings,
// so no catalogue keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import {clippingAnalysis,clippingExports}
  from '../js/lib/audio-analysis-levels.js';
import {loudnessAnalysis,loudnessExports}
  from '../js/lib/audio-analysis-report.js';

const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('A04 clipping: threshold dB and percent derived, not trusted',()=>{
  const a=clippingAnalysis([
    {threshold:0.999,thresholdDb:-99,count:0,percent:99,longestRun:7},
    {threshold:0.7079,thresholdDb:42,count:9600,percent:99,longestRun:3}],
    {channels:2,sampleRate:48000,durationSec:10});
  assert.equal(a.totalSamples,960000);
  assert.equal(a.rows[0].thresholdDb,-0.01,'caller thresholdDb ignored');
  assert.equal(a.rows[1].thresholdDb,-3);
  assert.equal(a.rows[0].percent,0,'caller percent ignored');
  assert.equal(a.rows[1].percent,1,'9600 of 960000 decoded samples');
  assert.equal(a.rows[0].longestRun,0,'run capped at count');
  // Round 56 pass 55: caller percent 99 contradicting the
  // derived share now downgrades (derived values still win).
  assert.match(a.verdict,/^Warning/);
  assert.ok(!a.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(a.loosestCount,9600);
  assert.equal(a.thresholdCount,2);
});

test('A04 clipping: duplicates merged, impossible rows flagged',()=>{
  const dup=clippingAnalysis([
    {threshold:0.999,count:2,longestRun:1},
    {threshold:0.999,count:5,longestRun:2},
    {threshold:0.99,count:9,longestRun:2}]);
  assert.equal(dup.thresholdCount,2);
  assert.equal(dup.strictestCount,5,'duplicate threshold keeps max count');
  const shrinking=clippingAnalysis([
    {threshold:0.999,count:0},{threshold:0.99,count:0},
    {threshold:0.8913,count:0},{threshold:0.7079,count:0}]);
  assert.match(shrinking.verdict,/^Passed/);
  const impossible=clippingAnalysis([
    {threshold:0.999,count:0},{threshold:0.99,count:40},
    {threshold:0.8913,count:3}]);
  assert.match(impossible.verdict,/^Warning — threshold rows/);
  assert.ok(impossible.reasons.some(r=>/shrink as the threshold loosens/
    .test(r)));
  const over=clippingAnalysis([
    {threshold:0.999,count:0},{threshold:0.7079,count:2000000}],
    {channels:2,sampleRate:48000,durationSec:10});
  assert.equal(over.rows[1].percent,null,'count over total: no percent');
  assert.ok(over.reasons.some(r=>/exceeds the decoded sample total/
    .test(r)));
  assert.match(over.verdict,/^Warning/);
});

test('A04 clipping: hostile meta/percent, single-line exports',()=>{
  const hostile=clippingAnalysis(
    [{threshold:0.999,count:1.9,percent:150,longestRun:-3}],
    {channels:-2,sampleRate:'x',durationSec:0});
  assert.equal(hostile.channels,null);
  assert.equal(hostile.sampleRate,null);
  assert.equal(hostile.durationSec,null);
  assert.equal(hostile.totalSamples,null);
  assert.equal(hostile.strictestCount,1,'count floored whole');
  assert.equal(hostile.strictestPercent,null,'percent over 100 withheld');
  const kept=clippingAnalysis([{threshold:0.999,count:1,percent:0.5}]);
  assert.equal(kept.strictestPercent,0.5,'caller percent kept w/o total');
  const ex=clippingExports(
    [{threshold:0.999,count:0},{threshold:0.7079,count:50}],
    {fileName:'a\nb.wav',method:'decoded\nsamples',
     channels:2,sampleRate:48000,durationSec:10});
  assert.equal(JSON.parse(ex.json).fileName,'a b.wav');
  assert.equal(JSON.parse(ex.json).method,'decoded samples');
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.match(ex.csv,/total_samples,verdict/);
  assert.match(ex.csv,/960000,Passed/);
  assert.match(ex.txt,/Strictest threshold: 0\.999 \(-0\.01 dBFS\)/);
  assert.match(ex.markdown,/Decoded samples: 960000/);
});

test('A11 loudness: gated share, crest, deltas derived; passed reason',()=>{
  const a=loudnessAnalysis({integratedLufs:-16,momentaryMaxLufs:-9,
    shortTermMaxLufs:-11,peakDb:-3,rmsDbPerChannel:[-20,-21],
    gatedBlockCount:90.7,blockCount:100,relativeGateLufs:-26,
    sampleRate:48000});
  assert.match(a.verdict,/^Passed/);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(a.gatedBlockCount,90,'block count floored whole');
  assert.equal(a.gatedSharePct,90);
  assert.equal(a.loudestRmsDbfs,-20);
  assert.equal(a.crestFactorDb,17);
  assert.equal(a.shortTermMinusIntegratedLu,5);
  assert.equal(a.momentaryMinusShortTermLu,2);
  assert.equal(a.channelCount,2);
  assert.ok(a.reasons.some(r=>/90 of 100 block\(s\) passed/.test(r)));
});

test('A11 loudness: impossible orderings flagged, facts withheld',()=>{
  const base={integratedLufs:-16,momentaryMaxLufs:-9,
    shortTermMaxLufs:-11,peakDb:-3,rmsDbPerChannel:[-20],
    gatedBlockCount:90,blockCount:100,relativeGateLufs:-26};
  const gated=loudnessAnalysis({...base,gatedBlockCount:150});
  assert.equal(gated.gatedSharePct,null);
  assert.match(gated.verdict,/^Warning — measurement facts/);
  assert.ok(gated.reasons.some(r=>/Gated block count exceeds/.test(r)));
  const short=loudnessAnalysis({...base,shortTermMaxLufs:-20,
    momentaryMaxLufs:-18});
  assert.equal(short.shortTermMinusIntegratedLu,null);
  assert.match(short.verdict,/^Warning — measurement facts/);
  const momentary=loudnessAnalysis({...base,momentaryMaxLufs:-14});
  assert.equal(momentary.momentaryMinusShortTermLu,null);
  assert.match(momentary.verdict,/^Warning — measurement facts/);
  const rms=loudnessAnalysis({...base,rmsDbPerChannel:[-1]});
  assert.equal(rms.crestFactorDb,null,'RMS above peak: no crest');
  assert.match(rms.verdict,/^Warning — measurement facts/);
  const gate=loudnessAnalysis({...base,relativeGateLufs:-10});
  assert.match(gate.verdict,/^Warning — measurement facts/);
  assert.ok(gate.reasons.some(r=>/relative gate sits above/.test(r)));
});

test('A11 loudness: hostile facts, single-line fuller exports',()=>{
  const hostile=loudnessAnalysis({integratedLufs:-16,peakDb:-3,
    gatedBlockCount:-5,blockCount:'x',sampleRate:12,
    rmsDbPerChannel:Array(40).fill(-20)});
  assert.equal(hostile.gatedBlockCount,null);
  assert.equal(hostile.blockCount,null);
  assert.equal(hostile.gatedSharePct,null);
  assert.equal(hostile.sampleRate,null,'implausible rate withheld');
  assert.equal(hostile.channelCount,32,'channel list capped');
  const ex=loudnessExports({integratedLufs:-16,momentaryMaxLufs:-9,
    shortTermMaxLufs:-11,peakDb:-3,rmsDbPerChannel:[-20,-21],
    gatedBlockCount:90,blockCount:100,relativeGateLufs:-26,
    sampleRate:48000},{fileName:'a\rb.wav'});
  assert.equal(JSON.parse(ex.json).fileName,'a b.wav');
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.match(ex.csv,/gated_share_pct,90/);
  assert.match(ex.csv,/crest_factor_db,17/);
  assert.match(ex.csv,/short_term_minus_integrated_lu,5/);
  assert.match(ex.csv,/plain_gain_targets,/);
  assert.match(ex.txt,/Gated blocks: 90 of 100 \(90%\)/);
  assert.match(ex.markdown,/Crest factor: 17 dB/);
});
