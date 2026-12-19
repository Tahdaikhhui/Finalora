// ITU-R BS.1770 integrated loudness (LUFS) in pure JS.
//
// Pure functions on Float32Array-like channels + sampleRate; no browser
// globals, so this module is importable from Node for unit tests
// (tests/loudness.test.mjs) and from the browser tools alike.
//
// Method (ITU-R BS.1770-4/5, as used by EBU R128; test signals in the
// style of EBU Tech 3341):
//   1. K-weighting per channel: stage 1 high-shelf ("pre-filter") then
//      stage 2 high-pass ("RLB weighting"), both biquads.
//   2. Channel weights G: L/R/C = 1.0, surround = 1.41 (+1.5 dB),
//      LFE excluded (0). See defaultChannelWeights() for the assumed
//      channel order; callers may pass explicit weights.
//   3. Mean-square energies over 400 ms blocks with 75% overlap
//      (100 ms hop). Block loudness l = -0.691 + 10*log10(sum_i G_i z_i).
//   4. Gating: absolute gate at -70 LUFS, then a relative gate 10 LU
//      below the absolute-gated loudness. Integrated loudness is the
//      energy average over the blocks passing both gates.
// Momentary max (400 ms window) and short-term max (3 s window, 100 ms
// hop) are ungated maxima of the same K-weighted energies.
//
// Filter design: BS.1770 tabulates coefficients only for 48 kHz. For
// other sample rates this uses the published pre-warped bilinear design
// equations for the two K-weighting stages (the f0/G/Q parameterisation
// used by pyloudnorm — Steinmetz & Reiss, "pyloudnorm: A simple
// loudness meter in Python" — and equivalent BS.1770 implementations).
// At 48 kHz these equations reproduce the BS.1770 coefficient table
// exactly (asserted in the unit tests), which anchors the design.
//
// Edge cases, stated honestly:
//   - Signals shorter than one 400 ms block are measured as a single
//     block over the whole signal (BS.1770 gating assumes programme
//     material; this keeps short clips measurable instead of undefined).
//     Likewise the short-term window falls back to the whole signal
//     when it is shorter than 3 s.
//   - Only complete 400 ms / 3 s windows are used, so a trailing partial
//     window (< 400 ms past the last block start) does not contribute,
//     matching block-based reference meters.
//   - Non-finite samples are treated as 0 so one bad sample cannot
//     poison the recursive filters for the rest of the file.
//   - Channels of unequal length are measured over the shortest length.
//   - Filter state starts at zero (no look-ahead priming), as in
//     reference meters; very short/low-frequency material can read a
//     fraction of a LU low while the high-pass settles.

export const LOUDNESS_OFFSET = -0.691;      // BS.1770 calibration offset
export const ABSOLUTE_GATE_LUFS = -70;      // absolute gate
export const RELATIVE_GATE_LU = -10;        // relative gate below ungated
export const BLOCK_SECONDS = 0.4;           // gating / momentary window
export const HOP_SECONDS = 0.1;             // 75% overlap
export const SHORT_TERM_SECONDS = 3;        // short-term window

// K-weighting biquad coefficients for an arbitrary sample rate.
// Returns {shelf:{b:[b0,b1,b2],a:[1,a1,a2]}, highPass:{...}} with the
// difference equation y[n] = b0*x[n] + b1*x[n-1] + b2*x[n-2]
//                            - a1*y[n-1] - a2*y[n-2].
export function kWeightingCoefficients(sampleRate) {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0)
    throw new RangeError(`sampleRate must be a positive number, got ${sampleRate}`);
  // The K-weighting shelf sits at ~1.68 kHz; at very low sample rates the
  // bilinear design degenerates (tan term wraps) and would return a
  // plausible-looking but meaningless number instead of an error.
  if (sampleRate < 4000)
    throw new RangeError(`sampleRate ${sampleRate} Hz is too low for BS.1770 K-weighting (needs >= 4000 Hz)`);
  // Stage 1: high shelf. Design parameters of the BS.1770 pre-filter.
  const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  const K = Math.tan(Math.PI * f0 / sampleRate);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  const a0 = 1 + K / Q + K * K;
  const shelf = {
    b: [(Vh + Vb * K / Q + K * K) / a0,
        2 * (K * K - Vh) / a0,
        (Vh - Vb * K / Q + K * K) / a0],
    a: [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0],
  };
  // Stage 2: high-pass (RLB weighting). Numerator stays [1,-2,1] per
  // the BS.1770 table; only the denominator is sample-rate dependent.
  const f1 = 38.13547087602444, Q1 = 0.5003270373238773;
  const K1 = Math.tan(Math.PI * f1 / sampleRate);
  const d0 = 1 + K1 / Q1 + K1 * K1;
  const highPass = {
    b: [1, -2, 1],
    a: [1, 2 * (K1 * K1 - 1) / d0, (1 - K1 / Q1 + K1 * K1) / d0],
  };
  return { shelf, highPass };
}

// BS.1770 channel weights G_i by channel count, assuming the usual
// (Web Audio / WAV) channel order:
//   1: mono            [1]
//   2: L R             [1, 1]
//   3: L R C           [1, 1, 1]
//   4: L R Ls Rs       [1, 1, 1.41, 1.41]        (quad)
//   5: L R C Ls Rs     [1, 1, 1, 1.41, 1.41]     (5.0)
//   6: L R C LFE Ls Rs [1, 1, 1, 0, 1.41, 1.41]  (5.1; LFE excluded)
//   >6: as 5.1, extra channels weighted 1.0 (layout unknown — pass
//       explicit channelWeights to measureLoudness if it matters).
export function defaultChannelWeights(channelCount) {
  const layouts = {
    1: [1],
    2: [1, 1],
    3: [1, 1, 1],
    4: [1, 1, 1.41, 1.41],
    5: [1, 1, 1, 1.41, 1.41],
    6: [1, 1, 1, 0, 1.41, 1.41],
  };
  if (layouts[channelCount]) return [...layouts[channelCount]];
  const weights = [...layouts[6]];
  while (weights.length < channelCount) weights.push(1);
  return weights;
}

const energyToLufs = meanSquareSum =>
  meanSquareSum > 0 ? LOUDNESS_OFFSET + 10 * Math.log10(meanSquareSum) : -Infinity;

// Measure BS.1770 loudness of decoded channel data.
//   channels:   array of Float32Array-like sample arrays (linear, ±1 FS)
//   sampleRate: Hz of that data (the rate it was decoded/resampled to)
//   options.channelWeights: optional explicit G_i per channel.
// Returns integrated/momentary/short-term loudness in LUFS (-Infinity
// for silence or material entirely below the absolute gate) plus the
// gating bookkeeping so callers can show their working.
export function measureLoudness(channels, sampleRate, options = {}) {
  if (!Array.isArray(channels) || !channels.length)
    throw new TypeError('channels must be a non-empty array of sample arrays');
  const { shelf, highPass } = kWeightingCoefficients(sampleRate); // validates rate
  const weights = options.channelWeights
    ? [...options.channelWeights]
    : defaultChannelWeights(channels.length);
  if (weights.length !== channels.length || weights.some(w => !Number.isFinite(w) || w < 0))
    throw new RangeError('channelWeights must give one finite, non-negative weight per channel');

  const length = Math.min(...channels.map(ch => ch?.length || 0));
  const hop = Math.max(1, Math.round(HOP_SECONDS * sampleRate));
  const segmentsPerBlock = Math.round(BLOCK_SECONDS / HOP_SECONDS);        // 4
  const segmentsPerShortTerm = Math.round(SHORT_TERM_SECONDS / HOP_SECONDS); // 30
  const segmentCount = Math.ceil(length / hop);
  // Only complete 100 ms segments may form a block/window. Counting a
  // trailing partial segment as a full 100 ms dilutes its energy over
  // samples that do not exist and drags integrated loudness down
  // (measured: -0.28 LU on a 0.45 s clip). The partial segment still
  // contributes to the whole-signal fallback for sub-block material.
  const completeSegments = Math.floor(length / hop);

  // K-weight every channel and accumulate weighted energy
  // sum_i G_i * y_i[n]^2 into 100 ms hop segments. A 400 ms block is
  // then 4 consecutive segments and a 3 s window 30, so memory stays
  // O(duration / 0.1 s) instead of O(samples) on long files.
  const segmentEnergy = new Float64Array(segmentCount);
  const [sb0, sb1, sb2] = shelf.b, [, sa1, sa2] = shelf.a;
  const [, ha1, ha2] = highPass.a; // high-pass numerator is [1,-2,1]
  channels.forEach((ch, ci) => {
    const w = weights[ci];
    if (!w || !length) return; // LFE / excluded channel contributes 0
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; // shelf state
    let u1 = 0, u2 = 0, v1 = 0, v2 = 0; // high-pass state
    for (let n = 0; n < length; n++) {
      const raw = ch[n];
      const x = Number.isFinite(raw) ? raw : 0;
      const y = sb0 * x + sb1 * x1 + sb2 * x2 - sa1 * y1 - sa2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      const v = y - 2 * u1 + u2 - ha1 * v1 - ha2 * v2;
      u2 = u1; u1 = y; v2 = v1; v1 = v;
      segmentEnergy[(n / hop) | 0] += w * v * v;
    }
  });

  // Prefix sums over segments for O(1) window energies.
  const prefix = new Float64Array(segmentCount + 1);
  for (let i = 0; i < segmentCount; i++) prefix[i + 1] = prefix[i] + segmentEnergy[i];
  const windowMeanSquare = (startSegment, segmentSpan, sampleSpan) =>
    (prefix[startSegment + segmentSpan] - prefix[startSegment]) / sampleSpan;

  // 400 ms block energies (mean-square sums). Shorter than one block:
  // a single block over the whole signal (see header note).
  const blockEnergies = [];
  if (length > 0 && completeSegments < segmentsPerBlock) {
    blockEnergies.push(prefix[segmentCount] / length);
  } else {
    for (let s = 0; s + segmentsPerBlock <= completeSegments; s++)
      blockEnergies.push(windowMeanSquare(s, segmentsPerBlock, segmentsPerBlock * hop));
  }
  const blockLoudness = blockEnergies.map(energyToLufs);
  const momentaryMaxLufs = blockLoudness.length ? Math.max(...blockLoudness) : -Infinity;

  // Short-term max: 3 s windows at 100 ms hop; whole signal if shorter.
  let shortTermMaxLufs = -Infinity;
  if (length > 0 && completeSegments < segmentsPerShortTerm) {
    shortTermMaxLufs = energyToLufs(prefix[segmentCount] / length);
  } else {
    for (let s = 0; s + segmentsPerShortTerm <= completeSegments; s++)
      shortTermMaxLufs = Math.max(shortTermMaxLufs,
        energyToLufs(windowMeanSquare(s, segmentsPerShortTerm, segmentsPerShortTerm * hop)));
  }

  // Gating: absolute gate, then relative gate 10 LU below the
  // absolute-gated (energy-averaged) loudness.
  const absoluteGated = blockEnergies.filter((_, i) => blockLoudness[i] > ABSOLUTE_GATE_LUFS);
  let integratedLufs = -Infinity, relativeGateLufs = null, gatedBlockCount = 0;
  if (absoluteGated.length) {
    const ungatedMean = absoluteGated.reduce((s, e) => s + e, 0) / absoluteGated.length;
    relativeGateLufs = energyToLufs(ungatedMean) + RELATIVE_GATE_LU;
    const gated = blockEnergies.filter((_, i) =>
      blockLoudness[i] > ABSOLUTE_GATE_LUFS && blockLoudness[i] > relativeGateLufs);
    gatedBlockCount = gated.length;
    if (gated.length)
      integratedLufs = energyToLufs(gated.reduce((s, e) => s + e, 0) / gated.length);
  }

  return {
    integratedLufs,
    momentaryMaxLufs,
    shortTermMaxLufs,
    sampleRate,
    channelCount: channels.length,
    channelWeights: weights,
    durationSeconds: length / sampleRate,
    blockCount: blockEnergies.length,
    gatedBlockCount,
    absoluteGateLufs: ABSOLUTE_GATE_LUFS,
    relativeGateLufs, // null when nothing passed the absolute gate
  };
}

// Convenience: integrated loudness only, in LUFS.
export function integratedLoudness(channels, sampleRate, options = {}) {
  return measureLoudness(channels, sampleRate, options).integratedLufs;
}
