// Round 35: Phase H on-device Translator/Language Detector guarded
// integration (Caption Studio C09). Decision logic + injectable-env
// adapter only — no browser, no network, no real model. The fake
// engines below prove the guard rails: absent API explains itself,
// downloads happen only via create() (which the UI calls solely from
// an explicit, disclosed user action), timings never change, and a
// failed/cancelled cue is never dressed up as translated.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  TRANSLATE_LANGUAGES, normalizeLanguage, decideTranslation,
  chooseDetectedLanguage, planCueTranslation, applyTranslations,
  hasTranslatorApi, hasDetectorApi, probeTranslator, probeDetector,
  detectSourceLanguage, translateCueJobs,
} from '../js/lib/caption-translate.js';

const cues = () => ([
  {index: 1, start: 0, end: 2000, text: 'Hello world'},
  {index: 2, start: 2000, end: 4000, text: '<i>Second</i> line\ncontinues'},
  {index: 3, start: 4000, end: 5000, text: '   '},
  {index: 4, start: 5000, end: 7000, text: 'Last cue'},
]);

function fakeTranslatorEnv({availability = 'available',
    failOn = null, quota = null} = {}) {
  const calls = {availability: 0, create: 0, translate: 0, destroy: 0};
  const env = {Translator: {
    async availability(opts) {
      calls.availability++;
      assert.ok(opts.sourceLanguage && opts.targetLanguage);
      return availability;
    },
    async create(opts) {
      calls.create++;
      assert.ok(opts.sourceLanguage && opts.targetLanguage);
      if (opts.monitor) {
        const listeners = [];
        opts.monitor({addEventListener: (n, fn) => listeners.push(fn)});
        for (const fn of listeners) fn({loaded: 0.5});
        for (const fn of listeners) fn({loaded: 1});
      }
      return {
        inputQuota: quota,
        async measureInputUsage(text) { return text.length; },
        async translate(text) {
          calls.translate++;
          if (failOn && text.includes(failOn)) {
            const e = new Error('boom'); e.name = 'QuotaExceededError';
            throw e;
          }
          return `[${opts.targetLanguage}] ${text}`;
        },
        destroy() { calls.destroy++; },
      };
    },
  }};
  return {env, calls};
}

test('language list + normalisation', () => {
  assert.equal(TRANSLATE_LANGUAGES.length, 39);
  assert.ok(TRANSLATE_LANGUAGES.includes('bn'));
  assert.equal(normalizeLanguage('en-US'), 'en');
  assert.equal(normalizeLanguage('zh-Hant-TW'), 'zh-Hant');
  assert.equal(normalizeLanguage('zh-CN'), 'zh');
  assert.equal(normalizeLanguage('und'), null);
  assert.equal(normalizeLanguage('xx'), null);
  assert.equal(normalizeLanguage(''), null);
  assert.equal(normalizeLanguage(null), null);
  assert.equal(normalizeLanguage('EN'), 'en');
});

test('decideTranslation: every state, no fake readiness', () => {
  const d = (o) => decideTranslation(o).state;
  assert.equal(d({hasTranslator: false, source: 'en', target: 'bn'}),
    'unsupported-api');
  assert.equal(d({hasTranslator: true, source: 'xx', target: 'bn',
    availability: 'available'}), 'invalid-language');
  assert.equal(d({hasTranslator: true, source: 'en', target: 'en-US',
    availability: 'available'}), 'same-language');
  assert.equal(d({hasTranslator: true, source: 'en', target: 'bn'}),
    'not-probed');
  assert.equal(decideTranslation({hasTranslator: true, source: 'en',
    target: 'bn', availability: 'available'}).canTranslate, true);
  const dl = decideTranslation({hasTranslator: true, source: 'en',
    target: 'bn', availability: 'downloadable'});
  assert.equal(dl.state, 'needs-download');
  assert.equal(dl.needsDownload, true);
  assert.equal(decideTranslation({hasTranslator: true, source: 'en',
    target: 'bn', availability: 'downloading'}).needsDownload, true);
  assert.equal(decideTranslation({hasTranslator: true, source: 'en',
    target: 'bn', availability: 'unavailable'}).canTranslate, false);
  assert.equal(d({hasTranslator: true, source: 'en', target: 'bn',
    availability: 'maybe'}), 'unknown');
});

test('chooseDetectedLanguage: confidence floor, supported only', () => {
  assert.equal(chooseDetectedLanguage(
    [{detectedLanguage: 'en', confidence: 0.9}]).accepted, true);
  assert.equal(chooseDetectedLanguage(
    [{detectedLanguage: 'en', confidence: 0.2}]).accepted, false);
  assert.equal(chooseDetectedLanguage(
    [{detectedLanguage: 'und', confidence: 0.99}]).language, null);
  assert.equal(chooseDetectedLanguage([]).accepted, false);
  assert.equal(chooseDetectedLanguage(null).accepted, false);
  assert.equal(chooseDetectedLanguage(
    [{detectedLanguage: 'bn', confidence: 0.5}]).language, 'bn');
});

test('plan + apply: timings/order preserved, skips untouched', () => {
  const plan = planCueTranslation(cues());
  assert.equal(plan.total, 4);
  assert.equal(plan.skipped, 1);
  assert.equal(plan.tagged, 1);
  assert.deepEqual(plan.jobs.map(j => j.index), [0, 1, 3]);
  assert.equal(plan.jobs[1].text, 'Second line continues');
  const {cues: out, applied, unapplied} = applyTranslations(cues(), [
    {index: 0, text: 'হ্যালো'}, {index: 1, text: '  '},
    {index: 99, text: 'ghost'}]);
  assert.equal(applied, 1);
  assert.equal(unapplied, 3);
  assert.equal(out[0].text, 'হ্যালো');
  assert.equal(out[0].start, 0); assert.equal(out[0].end, 2000);
  assert.equal(out[1].text, '<i>Second</i> line\ncontinues');
  assert.equal(out.length, 4);
});

test('absent API: probes and runs explain, never fabricate', async () => {
  assert.equal(hasTranslatorApi({}), false);
  assert.equal(hasDetectorApi({}), false);
  const probe = await probeTranslator({}, 'en', 'bn');
  assert.equal(probe.decision.state, 'unsupported-api');
  assert.equal((await probeDetector({})).usable, false);
  const det = await detectSourceLanguage({}, 'Hello');
  assert.equal(det.accepted, false);
  assert.equal(det.code, 'unsupported-api');
  const run = await translateCueJobs({}, [{index: 0, text: 'Hi'}],
    {source: 'en', target: 'bn'});
  assert.equal(run.code, 'unsupported-api');
  assert.equal(run.results.length, 0);
});

test('probe downloads nothing: availability only, no create', async () => {
  const {env, calls} = fakeTranslatorEnv({availability: 'downloadable'});
  const {decision} = await probeTranslator(env, 'en', 'bn');
  assert.equal(decision.state, 'needs-download');
  assert.equal(calls.availability, 1);
  assert.equal(calls.create, 0);
});

test('translate run: progress, apply, destroy, quota honesty', async () => {
  const {env, calls} = fakeTranslatorEnv({});
  const plan = planCueTranslation(cues());
  const progress = [], cueProgress = [];
  const run = await translateCueJobs(env, plan.jobs, {
    source: 'en', target: 'bn',
    onProgress: f => progress.push(f),
    onCue: (done, total) => cueProgress.push([done, total])});
  assert.equal(run.code, 'ok');
  assert.equal(run.results.length, 3);
  assert.equal(run.failed, 0);
  assert.deepEqual(progress, [0.5, 1]);
  assert.deepEqual(cueProgress, [[1, 3], [2, 3], [3, 3]]);
  assert.equal(calls.destroy, 1);
  const {cues: out, applied} = applyTranslations(cues(), run.results);
  assert.equal(applied, 3);
  assert.match(out[0].text, /^\[bn\] Hello world$/);
  assert.equal(out[2].text, '   ');
  // Over-quota cue fails honestly, others still translate.
  const q = fakeTranslatorEnv({quota: 5});
  const runQ = await translateCueJobs(q.env, plan.jobs,
    {source: 'en', target: 'bn'});
  assert.equal(runQ.failed, 3);
  assert.equal(runQ.results.length, 0);
});

test('per-cue failure + cancellation are counted, not hidden', async () => {
  const {env} = fakeTranslatorEnv({failOn: 'Second'});
  const plan = planCueTranslation(cues());
  const run = await translateCueJobs(env, plan.jobs,
    {source: 'en', target: 'fr'});
  assert.equal(run.results.length, 2);
  assert.equal(run.failed, 1);
  let n = 0;
  const runC = await translateCueJobs(env, plan.jobs, {
    source: 'en', target: 'fr',
    isCancelled: () => ++n > 1});
  assert.equal(runC.cancelled, true);
  assert.equal(runC.code, 'cancelled');
  assert.ok(runC.results.length < 3);
});

test('detector adapter: accepted, low-confidence, failure codes', async () => {
  const mk = (results, fail) => ({LanguageDetector: {
    async availability() { return 'available'; },
    async create() {
      if (fail) { const e = new Error('no');
        e.name = 'NotAllowedError'; throw e; }
      return {async detect() { return results; }, destroy() {}};
    }}});
  const ok = await detectSourceLanguage(
    mk([{detectedLanguage: 'en', confidence: 0.95}]), 'Hello there');
  assert.equal(ok.accepted, true); assert.equal(ok.language, 'en');
  const low = await detectSourceLanguage(
    mk([{detectedLanguage: 'en', confidence: 0.1}]), 'Hello there');
  assert.equal(low.accepted, false);
  const denied = await detectSourceLanguage(mk(null, true), 'Hello');
  assert.equal(denied.code, 'not-allowed');
  assert.equal((await detectSourceLanguage(mk([]), '  ')).code,
    'empty-sample');
});

test('UI wiring: lazy, disclosed, confirm-gated, undoable', () => {
  const caption = readFileSync(
    new URL('../js/tools/caption.js', import.meta.url), 'utf8');
  assert.match(caption, /import\('\.\.\/lib\/caption-translate-ui\.js'\)/);
  const ui = readFileSync(
    new URL('../js/lib/caption-translate-ui.js', import.meta.url), 'utf8');
  assert.match(ui, /from '\.\/caption-translate\.js'/);
  assert.match(ui, /translateUnsupported/);
  assert.match(ui, /translateDownloadButton/);
  assert.match(ui, /confirmPending/);
  assert.match(ui, /translateUndo/);
  // No network surface in the engine module itself.
  const lib = readFileSync(
    new URL('../js/lib/caption-translate.js', import.meta.url), 'utf8');
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(lib),
    'translation engine must not touch the network');
});
