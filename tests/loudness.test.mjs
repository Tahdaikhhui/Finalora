import test from 'node:test';
import assert from 'node:assert/strict';
import {
  measureLoudness, integratedLoudness,
  kWeightingCoefficients, defaultChannelWeights,
} from '../js/lib/loudness.js';

// EBU Tech 3341-style reference signals: 1 kHz sine bursts whose BS.1770
// integrated loudness is known by construction. A full-scale stereo
// 1 kHz sine reads 0 LUFS (the -0.691 offset calibrates the K-weighting
// gain at 1 kHz), so -23 dBFS stereo reads -23.0 LUFS, the EBU R128
// target. Tolerances: Tech 3341 allows ±0.1 LU for these cases on a
// compliant meter; we assert ±0.3 LU (actual errors are < 0.01 LU).

const sine = (sampleRate, seconds, dbfs, freq = 1000) => {
  const amp = Math.pow(10, dbfs / 20);
  const ch = new Float32Array(Math.round(sampleRate * seconds));
  for (let i = 0; i < ch.length; i++)
    ch[i] = amp * Math.sin(2 * Math.PI * freq * i / sampleRate);
  return ch;
};
const near = (actual, expected, tol, label) =>
  assert.ok(Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ±${tol} LUFS, got ${actual}`);

test('loudness: 48 kHz coefficients reproduce the BS.1770 table', () => {
  const { shelf, highPass } = kWeightingCoefficients(48000);
  const table = {
    shelf: { b: [1.53512485958697, -2.69169618940638, 1.19839281085285],
             a: [1, -1.69065929318241, 0.73248077421585] },
    highPass: { b: [1, -2, 1], a: [1, -1.99004745483398, 0.99007225036621] },
  };
  for (const stage of ['shelf', 'highPass'])
    for (const part of ['b', 'a'])
      ({ shelf, highPass })[stage][part].forEach((v, i) =>
        assert.ok(Math.abs(v - table[stage][part][i]) < 1e-9,
          `${stage}.${part}[${i}] ${v} vs table ${table[stage][part][i]}`));
});

test('loudness: stereo 1 kHz sine at -23 dBFS integrates to -23.0 LUFS', () => {
  const s = sine(48000, 5, -23);
  const m = measureLoudness([s, s], 48000);
  near(m.integratedLufs, -23.0, 0.3, 'integrated');
  near(m.momentaryMaxLufs, -23.0, 0.3, 'momentary max');
  near(m.shortTermMaxLufs, -23.0, 0.3, 'short-term max');
  assert.equal(m.gatedBlockCount, m.blockCount); // steady tone: nothing gated out
  assert.equal(m.sampleRate, 48000);
});

test('loudness: stereo 1 kHz sine at 0 dBFS integrates to 0.0 LUFS', () => {
  const s = sine(48000, 5, 0);
  near(integratedLoudness([s, s], 48000), 0.0, 0.3, 'integrated 0 dBFS');
});

test('loudness: sample-rate-dependent coefficients hold at 44.1/32/96 kHz', () => {
  for (const fs of [44100, 32000, 96000, 22050]) {
    const s = sine(fs, 5, -23);
    near(integratedLoudness([s, s], fs), -23.0, 0.3, `integrated @${fs}`);
  }
});

test('loudness: silence and below-absolute-gate material read -Infinity', () => {
  const silence = new Float32Array(48000);
  const m = measureLoudness([silence, silence], 48000);
  assert.equal(m.integratedLufs, -Infinity);
  assert.equal(m.momentaryMaxLufs, -Infinity);
  assert.equal(m.shortTermMaxLufs, -Infinity);
  assert.equal(m.gatedBlockCount, 0);
  assert.equal(m.relativeGateLufs, null);
  // -80 dBFS tone: real signal (finite momentary) but every block is
  // below the -70 LUFS absolute gate, so integrated is -Infinity.
  const quiet = sine(48000, 2, -80);
  const q = measureLoudness([quiet, quiet], 48000);
  assert.equal(q.integratedLufs, -Infinity);
  near(q.momentaryMaxLufs, -80.0, 0.3, 'momentary below gate');
});

test('loudness: relative gate excludes a long quiet tail', () => {
  const loud = sine(48000, 4, -23);
  const quiet = sine(48000, 10, -60); // far below the relative gate
  const both = new Float32Array(loud.length + quiet.length);
  both.set(loud); both.set(quiet, loud.length);
  const gated = measureLoudness([both, both], 48000);
  const loudOnly = integratedLoudness([loud, loud], 48000);
  // Without gating the 10 s tail would drag the average down by ~5 LU;
  // gated, it must stay close to the loud-only value (the small
  // residual is the three 400 ms blocks straddling the boundary).
  near(gated.integratedLufs, loudOnly, 0.5, 'gated vs loud-only');
  assert.ok(gated.gatedBlockCount < gated.blockCount / 2,
    `quiet blocks excluded: ${gated.gatedBlockCount}/${gated.blockCount} kept`);
  assert.ok(gated.relativeGateLufs > -60, 'relative gate above the quiet tail');
});

test('loudness: mono reads ~3 LU below stereo for the same sine', () => {
  const s = sine(48000, 5, -23);
  const mono = integratedLoudness([s], 48000);
  const stereo = integratedLoudness([s, s], 48000);
  near(mono, -26.0, 0.3, 'mono integrated');
  // Channel energies sum: two identical channels add 10*log10(2) LU.
  near(stereo - mono, 10 * Math.log10(2), 0.1, 'stereo-mono difference');
});

test('loudness: channel weights — surround 1.41, LFE excluded', () => {
  assert.deepEqual(defaultChannelWeights(1), [1]);
  assert.deepEqual(defaultChannelWeights(2), [1, 1]);
  assert.deepEqual(defaultChannelWeights(6), [1, 1, 1, 0, 1.41, 1.41]);
  const s = sine(48000, 5, -23);
  const silence = new Float32Array(s.length);
  // 5.1 with signal only in Ls: mono value + 10*log10(1.41) ≈ +1.49 LU.
  const surroundOnly = integratedLoudness(
    [silence, silence, silence, silence, s, silence], 48000);
  near(surroundOnly, -26.0 + 10 * Math.log10(1.41), 0.3, 'surround-only');
  // Signal only in the LFE channel contributes nothing.
  assert.equal(integratedLoudness(
    [silence, silence, silence, s, silence, silence], 48000), -Infinity);
});

test('loudness: K-weighting shapes frequency response', () => {
  // Same -23 dBFS stereo sine: low frequencies are weighted down by
  // the RLB high-pass, high frequencies up by the shelf. A plain RMS
  // meter would read -23 for all three.
  const at = f => integratedLoudness([sine(48000, 5, -23, f), sine(48000, 5, -23, f)], 48000);
  assert.ok(at(100) < -24, `100 Hz weighted down, got ${at(100)}`);
  assert.ok(at(10000) > -21, `10 kHz weighted up, got ${at(10000)}`);
});

test('loudness: short clips, bad samples and invalid input', () => {
  // Shorter than one 400 ms block: measured as a single whole-signal block.
  const short = sine(48000, 0.2, -23);
  near(integratedLoudness([short, short], 48000), -23.0, 0.3, '0.2 s clip');
  // A non-finite sample must not poison the recursive filters.
  const dirty = sine(48000, 2, -23);
  dirty[1000] = NaN; dirty[2000] = Infinity;
  near(integratedLoudness([dirty, dirty], 48000), -23.0, 0.3, 'NaN/Infinity samples');
  assert.throws(() => measureLoudness([], 48000), TypeError);
  assert.throws(() => measureLoudness([short], 0), RangeError);
  assert.throws(() => measureLoudness([short], NaN), RangeError);
  assert.throws(() => measureLoudness([short, short], 48000, { channelWeights: [1] }), RangeError);
});
