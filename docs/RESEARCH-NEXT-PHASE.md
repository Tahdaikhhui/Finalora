# Finalora — Next-phase research (Round 2, 2026-12-18)

Research for elevating Spatial Precision and the 75-tool ecosystem without
faking capability. Constraint frame: zero-build static site on GitHub Pages
(no custom response headers), privacy-local processing, slow connections,
solo maintenance, WCAG 2.2 AA, 320px responsive, reduced-motion support.

## What award-level spatial/Web3 interfaces actually do

- Recent Awwwards winners are led by real-time 3D/WebGL, but the jury still
  weights design 40% / usability 30% / creativity 20% / content 10% — spatial
  thinking must not eat usability. The recurring winning pattern is a
  scroll-driven narrative with camera movement; that pattern is **rejected**
  for Finalora (master directive forbids scroll hijacking; tools must be
  task-first). Sources:
  https://digitalstrategyforce.com/journal/why-are-immersive-experiences-dominating-the-2026-awwwards/
- The best 3D sites give 3D **one job** and one core interaction; text paints
  first (HTML headline before scene), frame budget 16.7ms, capped pixel
  ratio. Adopted: hero composition has one job (six studios → Publishing
  Passport), headline is plain HTML, decoration never blocks content.
  Source: https://thanor.ai/blog/best-3d-websites
- Corpus evidence: typography does more work than WebGL; ~1/3 of recent
  Site-of-the-Day winners have no canvas at all; half ship no framework.
  Adopted: invest in type scale/tracking and material colour before any
  engine. Three.js is **not justified** for v1.x: ~600KB+ payload on slow
  cellular, GPU/battery cost, fallback burden — CSS 3D + SVG achieves the
  dimensional identity at near-zero bytes. Revisit only for a lazy,
  opt-in hero enhancement with static fallback.
  Sources: https://skillmd.com/skills/jdubb118/design-radar ·
  https://github.com/juliobsz/skills/blob/main/awwwards/references/art-direction.md
- Colour lesson from winners: monochrome ground, colour comes from the work,
  or one committed field colour. Adopted per-studio: porcelain/graphite
  ground; each studio commits to its own material colour family (below),
  not one gradient recoloured six times.

## Material system decisions

- Glassmorphism (translucent + backdrop blur + light edge) creates real
  depth but text over busy backgrounds fails contrast; fix is a solid
  "barrier layer" under text. Adopted: optical-glass surfaces only over
  controlled grounds, barrier fill behind text, blur kept modest (perf).
- Neumorphism (same-colour extrusion, dual shadows) routinely fails WCAG
  3:1 component / 4.5:1 text contrast. **Rejected** for interactive
  elements; at most decorative, non-critical texture.
- Liquid-glass direction (refractive, reactive surfaces) is native-platform
  tech; web approximation = layered gradients + edge highlight + subtle
  specular sweep on hover, compositor-only.
  Sources: https://designerdiscussion.com/blog/glassmorphism-vs-neumorphism/ ·
  https://www.setproduct.com/blog/liquid-glass-vs-glassmorphism

### Per-studio material/colour identities (not recolours)

| Studio | Material | Colour family | Geometry language |
|---|---|---|---|
| Video Lab | Obsidian optical glass, spectral edge | Deep indigo → cyan spectral | Cinematic frame, aperture blades |
| Image Studio | Satin ceramic + pigment | Warm coral/amber pigment | Overlapping optical layers |
| Audio Lab | Brushed titanium, anodized | Teal-green anodized metal | Dimensional waveform bars |
| Caption Studio | Porcelain paper, ink | Ink navy on porcelain, signal yellow accent | Architectural type blocks |
| Document Lab | Folded paper, graphite | Graphite + cool slate, stamp red accent | Precision folds, stacked sheets |
| Delivery Studio | Engineered polymer, safety markings | Deep violet + amber seal | Archive crate, seal/stamp |

## Rendering technique decisions

- CSS 3D: `perspective` 800–1200px on parent (shared vanishing point),
  `preserve-3d` only where children truly share space (hero, dock icons),
  animate transform/opacity only (compositor), `will-change` sparingly and
  removed after animation, avoid blur+3D combos on large areas, layer count
  budgeted (each layer = GPU texture). Reduced-motion: flatten + no
  transition. Sources: https://empire-ui.com/blog/css-3d-transforms ·
  https://www.css-animation.com/core-css-animation-fundamentals/hardware-accelerated-properties/3d-transforms-perspective-and-backface-visibility-costs/
- View Transitions API (same-document): Chrome/Edge 111+, Safari 18+,
  Firefox later — progressive enhancement for route changes, gated by
  prefers-reduced-motion, instant fallback elsewhere. Adopted as
  enhancement, never a dependency.
- Scroll-driven animations (`animation-timeline: view()`): compositor-run,
  `@supports`-guarded, content visible without support. Adopted only for
  gentle reveals; never gate legibility on scroll progress, no hijack.
  Sources: https://www.frontendhorizon.com/blog/view-transitions-api-and-css-scroll-driven-animations-the-browser-wins-of-2026 ·
  https://ux.detroit3d.com/patterns/microinteractions-motion.html

## Feature-realism research (next-phase paths, honest limits)

- **WebCodecs** is the realistic path to faster-than-realtime, MP4/H.264
  segment export and transcode in-browser (hardware codecs; Chrome/Edge
  94+, Firefox 130+, Safari 16.4+ core interfaces), but it is codecs only —
  demux/mux must be built or adopted (e.g. Mediabunny/mp4-muxer class
  libraries), frames must be `close()`d, feature-detect per interface.
  Phase: prototype V10 WebCodecs path behind detection, MediaRecorder WebM
  remains fallback. Sources:
  https://blog.openreplay.com/real-time-video-processing-webcodecs-api/ ·
  https://www.media-processing-workflows.com/frontend-ux-chunking-progress-tracking/client-side-media-preprocessing/compressing-video-in-the-browser-with-webcodecs/
- **ffmpeg.wasm rejected for GitHub Pages**: ~30MB core, CPU-only encoding
  (multi-minute 1080p), multithreading needs COOP/COEP headers Pages cannot
  set, wasm32 memory ceiling. Only reconsider on a header-capable host as
  bounded fallback. Sources: https://bytefork.tools/blog/ffmpeg-wasm-browser-video-2026/ ·
  https://subhero.io/blog/mediabunny-webcodecs-ffmpeg-wasm-browser-video-tools
- **OPFS + Web Workers + OffscreenCanvas**: realistic next phase for large
  file handling without heap blowups and for keeping UI responsive during
  batch image/audio work. No headers required for basic OPFS.
- **LUFS**: true BS.1770 needs K-weighting filters + gating; implementable
  in pure JS on decoded PCM and unit-testable against known signals —
  realistic phase item; until then the RMS estimate stays labelled.
- **PDF**: pdf-lib/pdf.js lazy-load remains, and since Round 12 the
  libraries are vendored same-origin under `vendor/` (licence texts and
  hashes recorded there) instead of loading from a CDN; offline reuse
  depends on first-use caching (service worker added Round 12).
  Encrypted/signature support stays explicitly unsupported until
  genuinely implemented.

## Adopted this round vs sequenced later

Adopted now: dock-overlap fix, six-studio hero, per-studio material tokens,
dimensional dock geometry, view-transition + scroll-reveal enhancements
(guarded), skeleton loading, tool preview/control deepening where APIs
allow, expanded tests.
Sequenced in ROADMAP.md: WebCodecs V10 path, OPFS/worker batch engine,
true LUFS, vendored PDF libs, optional lazy WebGL hero (only if measured
worth it), i18n architecture activation.

## Round-5 research refresh (2026-12-18)

Dated findings; support claims are as researched this round, disagreements
flagged. Nothing here is claimed as shipped until implemented + tested.

- **WebCodecs muxer decision:** mp4-muxer/webm-muxer are deprecated upstream
  in favour of **Mediabunny** (same author; pure TS, zero deps, MPL-2.0,
  actively maintained, demux+decode+trim+mux). Adopt vendored + pinned
  (≥1.62.0) + lazy dynamic `import()` on V10 export only; record version,
  hash and licence in `docs/ASSETS.md`. Tree-shaken size quotes do NOT apply
  to a zero-build vendored bundle — measure the pinned file and state the
  real bytes in UI before any size claim. ESM CDN rejected (runtime
  third-party dependency, offline breakage, SRI/module-graph risk).
  Codec reality: no AAC encoder in Firefox or Chrome-on-Linux; Safari
  AudioEncoder only 26+. Ladder: packet-copy source AAC → labelled
  video-only/Opus → MediaRecorder WebM fallback → later, only if demand is
  proven, a lazy WASM AAC encoder with its own licence/CSP review.
  Sources: Vanilagy mp4-muxer MIGRATION-GUIDE; npm.io/package/mediabunny;
  mediabunny.dev/guide/installation (accessed Dec 2026).
- **View Transitions:** cross-document is Baseline 2026 (Firefox 162,
  Dec 2026) but irrelevant to a hash-routed SPA — rejected for Finalora.
  Same-document is Baseline Newly Available (Firefox 144); adopt transition
  `types`/`view-transition-class` incrementally behind feature tests.
- **Scroll-driven animations:** Baseline Newly Available Oct 2026
  (Chrome 115, Safari 26, Firefox 159). Existing `@supports` +
  reduced-motion + visible-resting-state pattern stays mandatory; expand
  sparingly (hero depth cue, dock/header state). Traps: declare
  `animation-timeline` after the `animation` shorthand; Firefox needs a
  non-zero duration.
- **CompressionStream ZIP deflate — adopt next (highest value):**
  Baseline since May 2023 (Chrome 80+, Firefox 113+, Safari 16.4+, workers
  included). `deflate-raw` is exactly ZIP method 8. Plan: async zip writer,
  per-entry deflate kept only when smaller than stored, store fallback when
  absent, buffered per entry inside the Phase C worker (data-descriptor
  streaming to OPFS is a later, separately tested step). UI copy must state
  actual method/saving; "store-only" wording retires only when this ships.
  `DecompressionStream` also enables a future ZIP inspect/extract tool with
  zip64/encryption refused by name and decompression-bomb caps.
- **OPFS writes:** `createWritable()` reached Safari only in 26; worker
  sync access handles (Chrome 102/Firefox 111/Safari 15.2, dedicated
  workers) are the universal Phase C write path. Quota stays evictable.
- **File System Access pickers:** Chromium-only enhancement (Firefox/Safari
  oppose); stream large exports to a chosen file, `<a download>` fallback,
  warn that the save picker empties the chosen file immediately.
- **Customizable `<select>`** (Chrome 135+, Safari 27, Firefox prefs only):
  progressive `@supports (appearance: base-select)` styling; native select
  remains the designed fallback.
- **Anchor positioning + Popover:** Popover Baseline Jan 2025; anchor core
  Baseline Newly Jan 2026 — guarded tooltips/menus without a library.
  Interest invokers rejected (Chromium-only, experimental).
- **`:has()` / container queries:** Baseline Widely Available — adopt
  freely (Round 5 design pass uses both). Container style queries only
  Newly Available; guard if used.
- **AudioWorklet:** realtime DSP only; offline LUFS/batch stays in the
  worker. Adopt only for a future realtime meter/preview tool.
- **Rejected:** speculation rules (Chromium-only, nothing to prerender in a
  hash SPA, wastes slow-connection bytes), WebGPU hero (platform-conditional
  support; sources disagree on Baseline — treated as Limited Availability),
  WebTransport (needs a server; violates privacy-local).
- **Design refresh:** 2026 award corpus — true depth and guided sequence
  up, many-colours-at-once and poster headlines down. Translation: keep
  neutral ground, one committed material field colour per studio (signal,
  not surface tint), `oklch()` + `color-mix()` tokens with per-pair
  contrast checks, one serif-italic accent voice against grotesk + mono
  meta, index-style tool lists, designed footer/dock as the way onward.
  No loader, scroll hijack, custom cursor or ambient loops.

## Round-9 Mediabunny Phase B preparation measurement (2026-12-18)

Measurement only — **nothing was vendored into the repo this round, and no
V10 button/UI was added.** Downloaded code was measured/hashed/inspected in
`/tmp` only, never executed. Method: npm registry metadata + pinned tarball
download, local gzip-9 and brotli-11 compression of the exact files.

### Version pinned for measurement

- Current `latest` on npm on 2026-12-18: **mediabunny 1.66.8**
  (satisfies the Round-5 ≥1.62.0 floor; beta dist-tag 1.42.0-beta.11 ignored).
- Tarball: https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz
  (2,457,117 bytes; sha256
  `250b5175d647f969745d4eab351d39a3a0bd2039eac1c0444ebe87e4d301b2c2`;
  registry integrity `sha512-/1FZuI/nWLOxvDSNTyTh5dYaVenQvAzfBm3c+jkVCiaPeuR1rSoEKS5plM8l8cJxp2TLD3BhNNtYVp4lHkh4Og==`,
  with SLSA provenance attestation listed by the registry).
- `package.json`: `license: MPL-2.0`, author Vanilagy, `type: module`,
  exports `.` → browser import `./dist/modules/src/index.js`, require
  `./dist/bundles/mediabunny.cjs`. Declared `dependencies` are only
  `@types/dom-webcodecs` and `@types/dom-mediacapture-transform` — type-only
  packages, not runtime code; the measured bundle contains no external
  `import`/`from` references, so a vendored bundle needs no other files to
  load. Upstream docs (mediabunny.dev/guide/installation, accessed
  2026-12-18) bless the prebuilt `*.mjs` builds for `type="module"`/direct
  ESM import, so the minified bundle is a legitimate entry even though it is
  not named in the `exports` map (exports maps only bind package-name
  resolution, not direct file vendoring).

### Measured sizes (pinned 1.66.8 files, local compression)

| Candidate file | Raw bytes | gzip-9 | brotli-11 | sha256 |
|---|---:|---:|---:|---|
| `dist/bundles/mediabunny.min.mjs` | 767,157 | **199,167** | 162,996 | `e3792bdb58f6ea8de3d74a30b380057661a7621447a54df21090a0b3c8da8d8b` |
| `dist/bundles/mediabunny.mjs` (unminified) | 1,662,754 | 311,637 | 232,462 | `1da140cda11ea3e56f377872b1bacef78e736bb246faa99cfdf9dd7e710299bf` |
| `dist/bundles/mediabunny.min.cjs` | 767,577 | 199,345 | 163,008 | `444d8b97aae51b9c702b3eba5506ac45b2aee96bc41d9e76525e7fb957bcb65d` |
| `dist/modules/**/*.js` (73 files, concatenated) | 2,308,239 | 442,343 | not measured | — |
| `dist/bundles/mediabunny.worker.js` (only if CSP needs it) | 7,691 | 2,770 | 2,394 | `8ed77db23fe438d0f3ce6ba48f02303507adf4723e5f2841ffda39ca2713453d` |
| `LICENSE` (full MPL-2.0 text) | 16,726 | 5,312 | 4,247 | `3f3d9e0024b1921b067d6f7f88deb4a60cbe7a78e76c64e3f1d7fc3b779b9d04` |

Notes: gzip/brotli figures are local measurements of the exact pinned
bytes; actual transfer size depends on what GitHub Pages negotiates per
request and is not claimed here. The tree-shaken figures quoted upstream
(e.g. "all features 69.6 kB", measured 2025-06-22) and third-party esbuild
figures (~143 kB gzip for a conversion subset of 1.61.6) do **not** apply
to this zero-build vendoring: the real lazy-load cost is the 199,167-byte
gzip figure above. No smaller legitimate prebuilt entry exists in the
tarball — the bundles are whole-library; subsetting would require a build
step (rejected by the zero-build constraint) or hand-editing the bundle
(rejected: MPL modification obligations + maintenance).

### Licence / attribution for vendoring

- Full MPL-2.0 text is present as `LICENSE` in the tarball, and both bundle
  files carry the Exhibit A notice header ("Copyright (c) 2026-present,
  Vanilagy and contributors … Mozilla Public License, v. 2.0") intact,
  including in the minified build.
- Obligations if vendored unmodified (MPL-2.0 §3): keep the licence text and
  notices with the file (§3.4), and inform recipients how to obtain the
  Source Code Form (§3.2(a)) — satisfied by recording version, tarball URL
  and hash in `docs/ASSETS.md` plus a visible attribution/source link where
  the feature is offered. The Larger Work (Finalora) may stay under its own
  terms (§3.3); MPL copyleft is file-level, so it only bites if the
  vendored file itself is modified — therefore vendor byte-identical and
  never patch in place; upgrades replace the whole pinned file + hash.
- Source availability: the tarball itself ships `src/` (TypeScript), and
  the repo is https://github.com/Vanilagy/mediabunny (from package.json).

### AAC encoder extension — measured, not recommended

`@mediabunny/aac-encoder@1.66.8` exists upstream (updates the Round-5
"later, if demand is proven" note — the WASM AAC option is real today):
`mediabunny-aac-encoder.min.mjs` is 1,132,902 raw / **286,086 gzip-9** /
228,727 brotli-11 (sha256
`a39c66053ffa0128cef6e0d6821847f8132761162e91b35de20952b8711938c4`), i.e.
larger than the core library and over the ~250 KB gzip budget on its own.
It also embeds an FFmpeg AAC encoder: package licence MPL-2.0 but
`licenses/ffmpeg/` carries LGPL-2.1 text, and it needs a worker plus
`'wasm-unsafe-eval'` in CSP. **Do not vendor it now**; the Round-5 ladder
(packet-copy source AAC → labelled video-only/Opus → MediaRecorder WebM)
stands. Revisit only with proven demand and a separate LGPL/CSP review.

### Decision: vendor-with-conditions (not yet vendored)

Against the parent rule (do not vendor if >~250 KB gzip or licence unclear):
the **minified ESM bundle passes at 199,167 gzip bytes** and the licence is
clear; the unminified bundle (311,637) and the modules tree (442,343) fail.
Conditions for the future vendoring round:

1. Vendor only `mediabunny.min.mjs` byte-identical at the pinned version
   (re-measure + re-hash if the version moves), plus `LICENSE` alongside;
   record version/hash/tarball URL in `docs/ASSETS.md` and show attribution
   + source link in the V10 UI copy.
2. Lazy dynamic `import()` only when the user explicitly starts a V10
   WebCodecs export — never on page/tool load — with the ~199 KB gzip cost
   stated before download (slow-connection honesty).
3. Test whether the trim path spawns Mediabunny's blob-URL worker under
   Finalora's CSP; if blocked, also vendor `mediabunny.worker.js`
   (+2,770 gzip) and set the documented `mediabunny:workerUrl` global.
4. No in-place patches, no AAC-encoder extension, no CDN.

### What V10 implementation still requires (sequenced, honest risks)

1. **Capability gate first:** reuse existing `js/lib/capabilities.js`
   probing; only offer the path where `VideoDecoder`/`VideoEncoder` +
   `isConfigSupported` pass for the actual source/output configs. Risk:
   per-browser codec matrices (AAC encode absent in Firefox and
   Chrome-on-Linux, Safari AudioEncoder only 26+) — UI must name the path
   that ran, per ROADMAP "done when".
2. **Demux → trim → mux spike:** `Input`/`BlobSource` → `Conversion` (or
   packet-level copy) with trim bounds → `Output`/`Mp4OutputFormat`/
   `BufferTarget`. Decide packet-copy (fast, keyframe-bound cuts, AAC
   copied untouched) vs decode/re-encode (frame-accurate, slower, encoder
   gaps) — possibly offer copy first and label cut precision honestly.
   Risks: B-frame/edit-list timestamp handling, rotation metadata,
   variable frame rate, malformed inputs (the reason for the ≥1.62.0
   floor), and subtitle/other tracks being dropped — each needs a stated
   behaviour, not silence.
3. **Memory/backpressure:** `BufferTarget` holds the whole output in RAM;
   for large segments evaluate `StreamTarget` to OPFS/File System Access
   where available, with a size guard and honest refusal above it.
   `VideoFrame.close()` discipline and encoder queue backpressure are on
   Finalora's code, not the library's. Risk: mobile Safari memory kills.
4. **Worker decision:** run conversion in the Phase C module worker if
   WebCodecs-in-worker support proves out per browser (Chrome yes;
   Firefox/Safari need real-device checks), else main thread with progress
   + cancel. Mediabunny's own internal worker (above) is separate.
5. **Verification before any claim:** synthetic-file matrix (H.264+AAC MP4,
   WebM/VP9+Opus, rotated, VFR, no-audio, truncated) in Chromium +
   Firefox + Safari, output probed for duration/tracks/A-V sync, fallback
   to MediaRecorder WebM proven, and the 199 KB lazy cost shown in UI.
   Until then V10 WebCodecs export is not shipped and must not be described
   as available.

## Round-34 research refresh (2026-12-19)

Scope: what is genuinely new or changed since the Round-2/5/9 research
above, checked against current sources (all accessed 2026-12-19). Prior
verdicts are not repeated unless their status changed. Nothing here is
shipped; byte/effort figures are estimates for a zero-build,
feature-detected implementation, not measurements. Where sources
disagree, both readings are recorded and the conservative one governs.

### Genuinely new capability candidates

| Candidate | Status (honest support) | Verdict | Est. bytes / effort |
|---|---|---|---|
| **Built-in AI Translator + Language Detector** (Caption Studio: translate caption text on-device, timing preserved) | Stable Chrome 138 desktop, Translator Chrome 161 Android / Detector 157 Android; Edge Translator stable, rest preview; **no Firefox/Safari** — not Baseline, W3C WebML adoption, standards positions requested | **Adopt-now as guarded enhancement** (Phase H): only where `availability()` says usable, model/language-pack download only on explicit user action with size/privacy copy first (slow-connection rule), output labelled machine translation, cue timings untouched, absent-API state explains itself instead of a dead button | ~2–4 KB JS lazy; medium (availability states, per-pair packs, error paths) |
| **On-device speech recognition** (`SpeechRecognition` + `processLocally`) | Chrome/Edge 139+ on-device members; **Firefox 160 desktop (Nov 2026) local-only, 40 languages**, no Android/cloud; Safari prefixed only, no on-device members — Limited Availability | **Phase-later** (Phase H): mic dictation → draft captions is real, but it cannot transcribe an uploaded file, needs language-pack download UX + mic permission flow. Hard rule if built: `processLocally=true` or refuse — never the remote default, never Safari's prefixed path | ~2–3 KB JS; medium |
| **JPEG XL decode** (Image Studio input/preview) | Chrome 155 + Firefox 158 decode by default (Oct 2026, jxl-rs), Safari 17+ stills; Edge/older/ESR lag; no browser gain-map decode; AVIF still smaller/faster for lossy web photos, JXL wins lossless/JPEG-recompression | **Adopt-now, decode-only**: accept `.jxl` input where the browser decodes it, honest refusal elsewhere. **Reject JXL export** — no canvas encoder exists; do not imply one. Re-encode output stays PNG/WebP/AVIF-labelled as today | <1 KB; small |
| **Web Install API** (`<install>`, `navigator.install()`) | Chrome 158 desktop ships both (web.dev Nov 2026); no Android/iOS milestone; WebKit reported opposed, Mozilla no signal (secondary source) | **Adopt-now small**: Finalora's manifest already meets Chromium promotion criteria (name, `id`/`start_url`/`scope`, standalone, 192+512 icons) and no install handling exists yet. Feature-detect `navigator.install`, keep `beforeinstallprompt`/manual instructions as fallback, never nag | ~0.5–1 KB; small |
| **Summarizer API** (Delivery/Passport headline/teaser drafts) | Stable Chrome 138 desktop; Gemini Nano-class model, hardware/disk bar, first-use model download; no Firefox/Safari | **Phase-later**: useful but model weight + labelling burden (AI-generated draft, user edits) outweigh a headline helper today; revisit with Translator plumbing proven | ~1–2 KB on shared plumbing; small-medium |
| **Prompt API** | Stable Chrome 148 web (multimodal, structured output); desktop hardware bar; sampling params still origin trial | **Reject for now**: general-purpose + non-deterministic; task APIs (Translator/Summarizer) cover Finalora's honest use cases with narrower failure modes | — |
| **Writer / Rewriter / Proofreader** | Developer trial only; origin trials lapsed (Proofreader 141–145); globals absent in stable Chrome | **Reject**: cannot ship on a flag. Revisit only on stable ship | — |
| **WebNN** | W3C CR Draft (Jan 2026 snapshot); Chromium flag/origin-trial churn (trial disabled Mar 2026, later window TBD); no shipped implementation in any engine per web-features | **Reject**: no production surface; built-in AI task APIs are the usable on-device path | — |
| **`OfflineAudioContext` incremental rendering** | Chrome 158; chunked rendering, lower peak memory for large audio graphs | **Phase-later**: feature-detect inside Audio Lab long-file paths only; current worker/PCM path stays the baseline everywhere else | <0.5 KB; small |
| **Custom clipboard formats** (`"web "` MIME) | Chrome + Firefox 161; same-origin read only | **Phase-later**: could carry project/Passport interchange between Finalora tabs; no user demand proven yet | <1 KB; small |

### Design/CSS status changes since Round 5

- **Media pseudo-classes Baseline Newly (Nov 2026):** Chrome 158 joins
  Firefox/Safari for `:playing`/`:paused`/`:buffering`/`:muted` etc.
  **Adopt-now** CSS-only state styling for audio/video previews;
  text/ARIA state remains, pseudo-classes never carry meaning alone.
  ~0.2 KB, trivial.
- **Container style queries Baseline Newly 19 May 2026** (Firefox 151;
  Chrome 111+, Safari 18+) — upgrades Round 5's "guard if used" to
  adoptable for studio/density variants, declaration fallback retained.
  **`@scope` Baseline Newly 24 Mar 2026** (Safari 26.4 last),
  **`contrast-color()` 10 Apr 2026** (Chrome/Edge 147, Firefox 146,
  Safari 26 — black/white only, mid-tones can still fail, so designed
  pairs stay primary; use for user-chosen colours e.g. caption colour
  previews), **`field-sizing: content` 16 Jun 2026** (Firefox 152 last;
  auto-growing caption/text areas, min/max-height guard mandatory),
  **invoker commands Baseline Newly Dec 2025** and **`:open` May 2026**.
  All **adopt-now** in the next design pass: negligible/negative bytes,
  each with a working non-support fallback.
- **Customizable `<select>`:** Safari 27 (Sep 2026) joins Chrome 135+;
  Firefox still behind preferences — still **not Baseline**, Round-5
  progressive-adoption verdict stands and is now safer.
- **Dialog/popover completion:** Safari 27.3 (14 Dec 2026) adds
  `closedby` light-dismiss, `popover="hint"`, close watchers — joining
  Chrome 134/Firefox 141 (`closedby`) and Chrome/Firefox (`hint`).
  **Adopt-now** declaratively where dialogs/tooltips exist, JS fallback
  kept until real-browser QA (Phase A) confirms behaviour; hint
  popovers still need hover/focus wiring, and `interestfor` remains
  Chromium-only — Round-5 rejection of interest invokers stands.
- **`sibling-index()`/`sibling-count()`:** sources disagree — some list
  Baseline Newly Aug 2026 (Chrome 138/Firefox 154/Safari 26.2), others
  Chromium-only. Conservative reading: enhancement-only stagger delays
  with simultaneous-animation fallback; never layout-critical.
- **`if()` / `@function` / typed `attr()` / `corner-shape` /
  scroll-state queries / anchored container queries:** Chromium-first;
  Safari 27.3 adds `if()`/`@function`/`attr()`/`corner-shape`, Firefox
  missing across the set; scroll-state remains Chromium-only.
  **Phase-later / enhancement-only** — do not rebuild the token system
  on them; scroll-state stuck-header shadow is the only near-term
  candidate, purely decorative.
- **Grid lanes (masonry):** Safari 26.4+ only stable, Chrome/Firefox
  flagged; reading/tab-order risk without `reading-flow`.
  **Reject for tool grids** (task order must match DOM order);
  revisit only when Baseline + reading-flow land together.
- **`font-width` variable-font axis Baseline Newly Sep 2026** and
  **HDR `dynamic-range-limit`** (Chrome 136, Safari 26; Firefox HDR
  images unsupported, HDR AVIF renders dark there): **phase-later**.
  Finalora ships no variable font, and adding one solely for width
  axes fails the slow-connection byte test. HDR: if Image Studio
  previews gain maps, cap UI chrome at `standard`, previews at
  `constrained-high`, and label that canvas re-encode drops gain maps
  — never silently flatten HDR without saying so.
- **Temporal:** Chrome 144/Firefox 139 ship it; Safari status sources
  disagree (web-features explorer: unsupported; Safari 27.3 reports:
  shipped 14 Dec 2026). **Phase-later** for Passport date handling
  behind feature detection; `Date`/`Intl` path remains canonical.

### Checked, no material change (prior verdicts stand)

- **WebCodecs:** still W3C Working Draft; Chrome/Edge 94+, Firefox
  desktop 130+ (no Firefox Android), Safari video 16.4+/audio 26+,
  `ImageDecoder` Safari preview-only; AAC encode still absent in
  Firefox and Chrome-on-Linux. Phase B Mediabunny ladder unchanged —
  no new codec changes the H.264-first plan.
- **WebGPU:** all engines ship it somewhere, still Baseline Limited /
  platform-conditional (Firefox Linux/Android, Safari <26 gaps).
  Phase F "only if measured" unchanged; CSS-3D/SVG identity stands.
- **View Transitions / scroll-driven / anchor positioning:** same-
  document VT, scroll-driven (Firefox 159, Oct 2026) and anchor core
  are Baseline Newly as Round 5 recorded; cross-document VT Baseline
  8 Dec 2026 remains irrelevant to the hash-routed SPA. Anchor
  `position-visibility: anchor-valid/anchor-visible` (Chrome 157
  rename) is not in Firefox — enhancement only.
- **File System Access / OPFS:** pickers still Chromium-only
  (Firefox negative, WebKit oppose); OPFS universal subset unchanged,
  `createWritable()` Safari 26 already recorded. Phase C stands.
- **CompressionStream:** `deflate-raw` ZIP path unchanged; `brotli`
  format in Firefox 147/Safari 18.4 but not Chrome, and brotli is not
  a ZIP method — no adoption. `zstd` is HTTP content-encoding only
  (Baseline Feb 2026), not a CompressionStream format; GitHub Pages
  controls transfer encoding anyway. Compression Dictionary Transport
  (Firefox 161 joining Chrome) needs `Use-As-Dictionary` response
  headers Pages cannot set — **reject on Pages**, revisit only on a
  header-capable host.
- **Speculation rules:** technically Pages-compatible (inline JSON, no
  header needed) but still Chromium-only in production (Safari 26.2
  disabled by default, Firefox preview-only) and a hash SPA has
  nothing to prerender — Round-5 rejection stands.
- **WebTransport:** Baseline Newly Mar 2026, Nov 2026 updates across
  engines — still needs a server, still violates privacy-local.
  Rejected, unchanged.
- **PWA installability:** Chromium promotion no longer requires a
  service worker (dropped Chrome 108/112); Safari 26+ opens any
  home-screen site as a web app; Firefox desktop web apps Windows-only
  (143+), never fires `beforeinstallprompt`. Finalora already
  satisfies the manifest side; only the install affordance (above)
  is new work.
- **`@property`:** no status change found that alters token/animation
  decisions; use remains optional enhancement for animatable tokens.

### Round-34 sources (accessed 2026-12-19)

- web.dev, New to the web platform in November 2026 (media
  pseudo-classes, Web Install, Firefox local speech, WebTransport,
  OfflineAudioContext, clipboard formats, Compression Dictionary
  Transport): https://web.dev/blog/web-platform-11-2026
- web.dev, New to the web platform in October 2026 (scroll-driven
  Baseline, JPEG XL in Chrome 155/Firefox 158, typed arithmetic,
  `font-width`): https://web.dev/blog/web-platform-10-2026
- web.dev, New to the web platform in September 2026 (`font-width`,
  scroll anchoring): https://web.dev/blog/web-platform-09-2026
- Chrome for Developers, Built-in AI APIs status (updated 2026-12-02):
  https://developer.chrome.com/docs/ai/built-in-apis ·
  https://developer.chrome.com/docs/ai/get-started ·
  https://developer.chrome.com/blog/chrome-at-io26
- JPEG XL vs AVIF measurements: https://jakearchibald.com/2026/jpeg-xl-vs-avif/ ·
  HDR format support: https://hdrjpg.com/documentation/formats
- Safari 27.3 release notes (Apple):
  https://developer.apple.com/documentation/safari-release-notes/safari-27_3-release-notes
- WebGPU support matrix: https://www.mewastudio.com/en/blog/webgpu-real-time-3d-beyond-creative-studios
- WebCodecs support/codec data: https://loopdesk.ai/blog/webcodecs-api-explained-browser-video-editing ·
  https://webcodecsfundamentals.org/datasets/codec-analysis-2026/
- File System Access status: https://www.openpwa.net/reference/capabilities/file-system-access/ ·
  Speculation rules status: https://www.openpwa.net/reference/performance/speculation-rules/
- PWA installability: https://progressivewebapps.com/fundamentals/installability/ ·
  Web Install API ship report: https://developerscodex.com/web-install-api-edge-chrome/
- On-device AI / WebNN status: https://progressivewebapps.com/ai/on-device-ai/ ·
  https://web-platform-dx.github.io/web-features-explorer/features/webnn/
- On-device speech recognition: https://www.loaiamr.com/blog/on-device-speech-recognition-processlocally
- CSS Baseline 2026 round-ups (style queries, `@scope`,
  `contrast-color()`, `field-sizing`, invoker commands):
  https://modern-css.com/whats-new/ ·
  https://wunderlandmedia.com/polyfills-you-can-delete-2026 ·
  https://uitweak.com/blog/css-container-style-queries-guide
- Customizable select: https://dev.to/richicodes/customizable-now-in-chrome-and-safari-3ck1
- CompressionStream formats: https://whoooop.co.uk/blog/compressionstream-gzip
- Grid lanes: https://modern-css.com/css-grid-lanes/ ·
  Temporal/customizable-select blockers:
  https://web-platform-dx.github.io/web-features-explorer/most-wanted/

## Round-53 research refresh 2 (2026-12-19)

Scope: genuinely new capabilities, status changes and corrections since
the Round-34 refresh above (same calendar day, so most value is in items
Round 34 did not cover, December release-train facts it predated or got
wrong, and Interop 2027 direction). All sources accessed 2026-12-19;
support claims are dated per claim. Nothing here is shipped. Verdicts use
three labels only — **Adopt-now-guarded** (feature-detected, working
fallback, no fake button), **Watch** (real but not yet worth bytes/risk),
**Reject** (with reason). Constraint frame unchanged: zero-build, GitHub
Pages (no custom headers), slow cellular, privacy local-only, no
fake/demo, homepage/lazy budgets in `docs/PERFORMANCE-BUDGET.md`.

### Corrections and status changes to Round-34 claims

- **Anchor positioning Baseline date corrected:** Round 34 said "anchor
  core Baseline Newly Jan 2026"; web-features data read in December puts
  Baseline at **8 Dec 2026**, when Firefox 162 shipped it (Safari 27 in
  Sep 2026). One Aug-2026 roundup repeats the January date — sources
  disagree, the December web-features reading governs. Practical effect:
  anchor positioning is newer than Round 34 assumed; keep the guarded
  tooltip/menu plan, do not drop fallbacks yet. Same Firefox 162 release
  made **cross-document view transitions** and
  **`background-clip: border-area`** Baseline Newly (8 Dec 2026);
  cross-document VT stays irrelevant to the hash SPA, `border-area` is
  new below.
- **Web Install ship timing is disputed:** Round 34 recorded "Chrome 158
  desktop ships both"; December reporting puts `<install>` /
  `navigator.install()` in **Chrome 160 Beta** (promoted 2–4 Dec 2026,
  stable targeted 4–5 Jan 2027), with one tracker briefly showing a
  9 Dec stable date. Round-36 code feature-detects, so nothing breaks —
  but copy/docs must not claim the API is in stable Chrome today.
  Enterprise policy (`WebAppInstallByUserEnabled`) and a
  `web-app-installation` Permissions Policy can also disable it; the
  manual-instructions fallback remains load-bearing.
- **Translator on Android is beta, not stable:** Chrome 161 (Dev/Beta,
  stable scheduled 19 Jan 2027) adds the Translator API on Android
  including Custom Tabs, and an admin policy can disable the API and its
  model downloads. Round-34's "Translator Chrome 161 Android" should be
  read as forthcoming; the shipped caption-translation UI already
  explains the absent-API state, which is the correct behaviour until
  then.
- **Temporal disagreement resolved:** Safari 27.3 (14 Dec 2026, 87 new
  features) ships Temporal, joining Chrome 144 / Firefox 139 — all three
  engines now have it. Upgrades Round 34's phase-later to
  **Adopt-now-guarded** for Passport/project date handling only:
  feature-detect `globalThis.Temporal`, keep the `Date`/`Intl` path
  canonical, never ship a Temporal polyfill (~44 KB gzip class) for a
  date label. Same Safari release: `using` (Explicit Resource
  Management) is now cross-browser (Chrome 134+, Firefox 141+,
  Safari 27.3) — **Watch**: syntax only, no byte saving in zero-build
  code, and older Safari would fail to parse a module that uses it, so
  it cannot appear in shipped files yet. `import defer` and iterator
  helpers in the same release: **Watch**, same parse-risk logic.
- **Speech recognition gains cue timing:** Chrome 159 (stable
  8 Dec 2026) adds `speechStartTime`/`speechEndTime` to
  `SpeechRecognitionResult`. This materially improves the Phase H
  dictation idea — draft cues can carry recogniser timestamps instead of
  wall-clock guesses where present, labelled as estimates where absent.
  Firefox version is disputed (Round 34: 160 desktop local-only;
  Firefox 161 release-note mirrors repeat the same item) — treat
  "Firefox 160/161 desktop, local-only" as the honest claim. Verdict
  unchanged: **Watch** (Phase H step 4), hard rule `processLocally` or
  refuse.
- **Built-in AI writing APIs weakened, not strengthened:** as of
  3 Dec 2026 status checks, Writer/Rewriter/Proofreader remain
  developer-trial only in Chrome (origin trials lapsed 137–148 /
  141–145), Google's task-API polyfills mark Writer/Rewriter
  **deprecated**, and Edge 158 offers all of Prompt/Summarizer/Writer/
  Rewriter/Proofreader only as flag-gated preview. Summarizer's real
  bar is now explicit: desktop-only Gemini Nano class model, **22 GB
  free disk** required before download. **Reject** Writer/Rewriter/
  Proofreader stands and hardens; Summarizer stays **Watch** — the
  disk/download disclosure burden on slow cellular is the blocker, not
  the API shape. No Firefox/Safari built-in AI API movement found.
- **Interest invokers rejection hardens:** Chromium 142+ only as of
  Nov 2026; Mozilla's position is defer, WebKit opposes the long-press
  touch model outright. **Reject** stands; do not ship the polyfill
  (bytes for hover sugar, touch semantics disputed). `popover="hint"`
  (Chrome 151, Firefox 153, Safari 27.3) remains the adoptable half.
- **Customizable `<select>`:** still not Baseline; web-features explorer
  (read Dec 2026) lists Firefox as the sole blocker with a **positive**
  standards position, Safari 27 shipped Sep 2026. Round-34 progressive
  adoption stands; expect Baseline when Firefox ships, date unknown.
- **CompressionStream `zstd` — sources conflict, spec wins:** one
  Oct-2026 article claims Firefox 138+ ships `CompressionStream("zstd")`;
  spec/implementation reporting says the `CompressionFormat` enum has no
  `zstd`, Firefox's implementation is pref-gated
  (`dom.compression_streams.zstd.enabled`, decompression-only, ~8 MB
  frame limit), Chromium declined over ~700 KB binary size, and
  `Content-Encoding: zstd` (Chrome 123 / Firefox 126 / Safari 26.3) is a
  wire format, not a JS API. **Reject** zstd in tools; do not vendor a
  WASM zstd (~163 KB installed class) for archive novelty — ZIP
  deflate-raw remains the plan. Brotli format (Firefox 147 / Safari
  18.4, not Chrome) unchanged: not a ZIP method, no adoption.
- **WebCodecs codec reality check (Phase B input):** a 2026 empirical
  dataset (7.6M sessions) puts AV1 decode ~91%, AV1 encode ~87%
  (Profile 0 8-bit only for production), HEVC near-universal on Safari
  and near-absent on Firefox/Edge; AV1+HEVC covers 99.6% decode but
  only 97.49% encode, so an AVC/VP9 safety net is still required —
  H.264-first ladder unchanged. `ImageDecoder` is still Safari
  preview-only through Safari 27.0 (not in release notes, not iOS):
  animated-image frame extraction must stay Chromium/Firefox-guarded
  with an honest refusal. New Phase B verification warning: field
  reports describe WebKit answering `isConfigSupported()` true for
  10-bit HEVC then dying mid-stream ("dishonest yes") — capability
  probing must include a short real decode, not just the config query,
  before offering a path. Verdict: **Watch** (feeds Phase B), no new
  adoption.
- **WebGPU unchanged in December:** still Limited Availability /
  platform-conditional (Firefox Linux/Android/Intel-Mac off by default,
  Safari needs OS 26, Chrome Linux staged by GPU vendor; ~87–89%
  global coverage estimates). Phase F "only if measured" stands;
  CSS-3D/SVG identity is not displaced. Safari 27 added WGSL
  `clip_distances` and linear canvas colour spaces — irrelevant until
  a measured WebGPU surface exists. **Watch.**
- **Interop 2027 direction (not yet picks):** proposal window ran
  3–23 Sep 2026 (105 focus-area proposals), selection meetings through
  17 Dec 2026, official list expected ~4 Feb 2027. Proposals relevant
  to Finalora: `if()`, `@function`, `corner-shape`/`border-shape`,
  grid lanes, `reading-flow`, scroll-triggered animations, anchored
  container queries, `interpolate-size`/`calc-size()`, gap decorations.
  Planning rule: nothing in that list is a 2027 commitment until the
  February list lands; re-check then before upgrading any Watch below.

### New candidates Round 34 did not cover

| Candidate | Status (dated, honest) | Verdict | Est. bytes / effort |
|---|---|---|---|
| **`ariaNotify()`** screen-reader announcements | Baseline Newly **Sep 2026** (Chrome/Edge 141, Firefox 150, Safari 27). Direct announcement without live-region DOM hacks; `priority: high` ≈ assertive; silent no-op under Permissions Policy block; live regions still take precedence; some SRs speak only the latest call; ChromeOS/VoiceOver drop caveats | **Adopt-now-guarded** — see sketch below. Finalora has ~14 `aria-live` sites and long-running batch/export status; announce completion/failure without moving focus or mutating visible status text | ~0.3 KB in a shared helper; small |
| **`Uint8Array` base64/hex** (`toBase64`/`fromBase64`/`toHex`/`fromHex`/`setFrom*`) | Baseline Newly **Sep 2025** (Chrome/Edge 140, Firefox 133, Safari 18.2); ES2026. URL-safe + padding options, strict `SyntaxError` on bad input, lowercase hex out. **No streaming** — whole-buffer only | **Adopt-now-guarded** as fast path inside existing hash/encoding helpers (`js/lib/hash.js` and friends currently hand-roll `toString(16).padStart` joins). Keep chunked fallback for gigabyte paths and older engines; preserve existing uppercase-hex output by casing after `toHex()` where UI promises it. Never claim streaming | negative bytes; small |
| **`Intl.Segmenter`** (grapheme/word/sentence) | Baseline **Widely Available 16 Oct 2026** (Chrome 87, Safari 14.1, Firefox 125). Locale-sensitive; `index` in code units; pass the text's language, not the UI's | **Adopt-now-guarded** for Caption Studio line-breaking/word counts and any character counting: grapheme counts instead of `string.length`, word segmentation for scripts without spaces. Guard with `'Segmenter' in Intl`, whitespace fallback retained; output can vary slightly by engine ICU data — do not present counts as canonical across browsers | ~0.5 KB lazy in caption tools; small |
| **HTML Sanitizer API** (`Element.setHTML()`) | Chrome/Edge 146 + Firefox 148 (Feb–Mar 2026); **no Safari** as of Dec 2026 — Limited Availability. Safe methods always strip XSS-unsafe markup; a custom config *loosens* to config + unsafe-baseline; never allowlist `<base>` (Firefox still lets an allowlisted one through). Chrome 157 adds sanitising insertion methods (`appendHTML()` etc.), Chromium-only | **Watch**: adopt only where a tool renders untrusted HTML (audit first — `js/lib` currently has no `innerHTML` sinks); Safari fallback would be text-only rendering, which changes output by browser and must be labelled. Do not vendor DOMPurify for this | ~0.5 KB if a sink exists; small-medium (audit) |
| **Trusted Types** | Baseline **Feb 2026** (Firefox 148 last; Chrome 83, Safari 26) | **Watch / Reject enforcement now**: `require-trusted-types-for 'script'` would break every string sink at once; GitHub Pages meta-CSP gives no report-only staging. Revisit only with a sink audit and a tested policy; the Sanitizer path above is the cheaper win | — |
| **`headingoffset` / `headingreset` / `:heading()`** | Firefox 162 (8 Dec 2026) first stable; Safari 27.3 listed; Chrome 151+ behind experimental flag — Limited Availability | **Watch**: correct tool for reusable studio/tool cards, but Finalora markup already carries explicit levels; adding offsets now would double-correct in Firefox/Safari. Adopt only if a component genuinely reuses one heading level at multiple depths, with the no-support outline still sensible | ~0 KB declarative; small |
| **`background-clip: border-area`** | Baseline Newly **8 Dec 2026** (Firefox 162 last) | **Adopt-now-guarded** decorative: gradient borders for studio cards/seals without mask/double-container hacks. Declare plain `border` first; unsupported browsers keep the designed border, never a transparent one | ~0.1 KB CSS; trivial |
| **`AccentColor` follows `accent-color`** | Chrome 159 (8 Dec 2026); Safari Technology Preview trialling the same | **Adopt-now-guarded**: Finalora already sets `accent-color: var(--accent)`; custom controls (sliders, progress, toggles) can read `AccentColor`/`AccentColorText` after a `var(--accent)` fallback declaration so per-studio accent flows into native + custom UI from one token. Contrast-check `AccentColorText` pairs per studio before use | ~0.1 KB CSS; trivial |
| **CSS Typed OM + `random()`** | Both Baseline Newly **Nov 2026** (Firefox 161 last; Typed OM colour interfaces unsupported everywhere) | Typed OM **Watch** (no current string-parsing pain worth rewriting); `random()` **Reject** for identity/layout — non-deterministic rendering breaks visual QA, screenshots and reduced-motion predictability for zero user benefit | — |
| **Scroll-triggered animations** (`animation-trigger` / `timeline-trigger`) | Chrome/Edge 146 (Mar 2026) only; own W3C Draft Standard 20 Oct 2026; Interop 2027 proposal | **Watch**: the right primitive for one-shot reveals, but Chromium-only today and Finalora's scroll-driven + IntersectionObserver pattern already covers it. `@supports`-only experiment if a design pass wants it; content visible without it, reduced-motion off | ~0.3 KB CSS if tried; small |
| **`corner-shape`** (squircle/bevel/scoop/notch) + Chrome 160 shorthands | Safari 27.3 + Chrome 160 (early-stable Dec 2026, full stable Jan 2027); Firefox missing | **Watch**: per-studio corner language is exactly Finalora's material identity, but two-engine support and animating-shape cost argue for waiting; if tried, enhancement-only over existing `--ir` radii with identical fallback geometry | ~0.2 KB CSS; small |
| **Multi-colour `color-mix()`** | Chrome 161 Beta (stable 19 Jan 2027); other engines unknown | **Watch**: token system already mixes two colours; do not write syntax that invalidates whole declarations in Firefox/Safari. Revisit at Baseline | — |
| **CSSOM View geometry** (`getBoxQuads()`, `convert*FromNode()`) | Chrome 161 Beta; Firefox/Safari unknown | **Watch**: precise caption-overlay/safe-area measurement without transform math is attractive, but single-engine beta; current `getBoundingClientRect` paths stay canonical | — |
| **`FileSystemObserver`** | Chrome/Edge 133 desktop only; non-standard, no Android/Firefox/Safari | **Watch**: external-change notice for a user-granted project folder (Chromium) with focus-poll fallback elsewhere. Only ever observe handles the user explicitly granted; never the OPFS root recursively (same-origin activity leak). No demand proven yet | ~1 KB lazy; medium |
| **HEIC/HEIF decode-only input** | Safari 17+ native decode; Chrome/Firefox still no decoder as of Nov–Dec 2026 (HEVC patent licensing); iOS pickers often transcode to JPEG before the page sees the file | **Adopt-now-guarded, decode-only** (mirror of JXL): `heic`/`heif` already appear in Image Studio's format list — verify the path actually decodes where the browser can and refuses by name where it cannot, with the iPhone "Most Compatible" hint. **Reject** vendoring libheif WASM (hundreds of KB–MB, licence review) without proven demand; no HEIC export exists or may be implied | <1 KB copy/logic; small |
| **`<model>` element + Spatial CSS** | `<model>` stable Safari 27 (Sep 2026, USDZ/GLB, fallback content renders elsewhere); Chrome/Firefox no implementation, Immersive Web CG draft. Spatial CSS preview visionOS-only behind flag (16 Nov 2026) | **Reject for Finalora**: a 3D asset (MB-class) on slow cellular to decorate a task-first tool fails the byte test, and single-engine support means most users get the fallback anyway. Extraordinary 3D stays CSS-3D/SVG; revisit only if a tool's *output* is a 3D model | — |
| **WebMCP** (`document.modelContext.registerTool`) | Chrome origin trial 149–162 (extension to 166 requested 11 Dec 2026, unapproved), Edge trial; W3C CG draft, WebKit opposed, Mozilla neutral | **Reject now**: origin-trial token + agent-callable tools over user files is the opposite of the privacy-local promise until consent/permission semantics settle. Revisit only on stable ship + a per-tool explicit user opt-in design | — |
| **Declarative push / `window.pushManager`** | Firefox 162; Chromium declarative push earlier | **Reject**: needs a push server; violates privacy-local/no-server for the community edition. Same class as WebTransport | — |
| **Global Privacy Control** (`Sec-GPC`, `navigator.globalPrivacyControl`) | Chrome 157 sends for eligible users (version in tables disputed); Firefox/Safari long-standing | **Adopt-now-guarded as a no-op honesty check**: Finalora sets no trackers, so there is nothing to switch off; if a future feature ever adds optional telemetry (it should not), GPC must disable it. No UI, no badge — claiming credit for honouring GPC while collecting nothing would be fake signalling | 0 KB |
| **Safari Adaptive Dark Mode** | Safari 27.3 auto-darkens light-only sites when the device is in dark mode; sites declaring dark support are left as designed | **Adopt-now-guarded (verify, likely already done)**: Finalora declares `color-scheme: light dark` meta + per-theme tokens, so it should be exempt — add to Phase A real-browser checklist: confirm Safari 27.3 does not recolour either theme, especially porcelain Caption Studio surfaces | 0 KB; QA item |

### Design-pattern refresh (Dec 2026 corpus)

- Two Dec-2026 gallery censuses (635 entries Sep–Nov 2026; 710 sites
  counted 10 Dec 2026) agree with Round 2/5 direction and sharpen it:
  oversized type (45%), limited 2–3 colour palettes (43%), sticky nav
  (52%) and small purposeful motion dominate business sites; cinematic
  3D is an award-gallery pattern (60/90 Awwwards winners) that barely
  registers in business galleries (~1% 3D style, Three.js on 11/710),
  and award juries score accessibility lowest (7.00 vs animation 7.99).
  Translation for Finalora: keep investing in type scale, one committed
  material colour per studio, designed footer/dock/404/transitions
  ("small moments get the craft" is a named shared trend), physical-
  object interface metaphors (seal, crate, folded sheet — already the
  identity), and motion that explains state. Loaders/intros (46/90
  award winners) and game-like navigation stay **rejected** for a
  task-first tool on slow cellular.
- "Designing for agents" is the loudest 2027 trend claim; for Finalora
  the honest version is semantic HTML, real labels and the existing
  registry — not WebMCP tool registration (rejected above).

### Recommended small guarded adoption (sketch for coordinator)

**`ariaNotify()` completion announcements**, one shared helper, no new
UI and no fake state:

1. Add `announce(message, { urgent = false } = {})` to the existing
   shared UI helper module (homepage graph — budget it: ~0.3 KB raw,
   must fit current homepage headroom or land with an offsetting trim;
   do not grow the homepage budget silently).
2. Implementation: if `'ariaNotify' in document`, call
   `document.ariaNotify(message, { priority: urgent ? 'high' : 'normal' })`
   and return; else fall back to the existing visually-hidden
   `aria-live` region pattern (clear-then-set on a tick). Never run
   both paths for one message — live regions take precedence and would
   double-announce.
3. Call sites: only terminal state changes the user is waiting on —
   batch/export finished or failed, translation finished, install
   outcome — reusing the exact visible status string (i18n catalogue
   key, no new copy). Never per-progress-tick (SRs collapse/drop
   rapid calls), never as a substitute for visible status text.
4. Tests: unit-test path selection with a stubbed `document.ariaNotify`
   (present → called once with mapped priority, live region untouched;
   absent → live region updated); assert no call site passes a
   non-catalogue string. Real-screen-reader verification joins the
   Phase A checklist — until then claim only "announcement requested",
   not "announced".
5. Rollback is deleting the helper branch; no markup or copy depends
   on it.

Second, equally small and independent: **`Uint8Array` hex/base64 fast
path** in `js/lib/hash.js` behind `typeof Uint8Array.prototype.toHex ===
'function'`, chunked fallback retained, output casing preserved,
round-trip tests against current implementation for empty/1-byte/
multi-MB inputs. Either or both fit a single integration round; neither
touches tool registry, budgets beyond the noted homepage bytes, or any
user-facing claim.

### Round-53 sources (accessed 2026-12-19)

- Interop 2026 December scores / Baseline dates (anchor, cross-document
  VT 8 Dec 2026): https://ecorpit.com/interop-2026-web-platform-developer-guide/ ·
  https://neurobober.com/en/digests/it_development/daily/20261215/10-web-standards-557-firefox-162-chrome-159-baseline/
- November 2026 platform roundup (media pseudo-classes, Typed OM,
  `random()`, sanitising insertion, GPC):
  https://souravsharma.in/blog/media-pseudo-classes-typed-om-baseline-html-insertion/ ·
  https://webapprater.com/web-app-development/firefox-161-chrome-158-web-platform-baseline-site-owners-guide.html
- Chrome 159 stable (8 Dec 2026; AccentColor, speech timestamps):
  https://gigazine.net/gsc_news/en/20261209-google-chrome-159 ·
  https://www.chromegeek.com/chrome-159-stable/
- Chrome 160 Beta / Web Install timing dispute:
  https://codebumble.net/insights/chrome-160-beta-web-install-webtransport-2026 ·
  https://pandromeda.com/software/chrome-160-release-date-whats-new-and-how-to-update
- Chrome 161 Beta (multi-colour `color-mix()`, geometry utilities,
  Translator Android, stable 19 Jan 2027):
  https://chromestatus.com/release-notes/161 ·
  https://appdevelopermagazine.com/chrome-161-beta-adds-color-mix/
- Firefox 161/162 release notes (speech, Typed OM, `random()`,
  declarative push, `headingoffset`, `border-area`):
  https://releasebot.io/updates/mozilla/firefox ·
  https://free-linux.com/articles/firefox-161-thunderbird-161-per-site-vpn-classic-themes ·
  https://www.alaki.org/en-US/docs/Mozilla/Firefox/Releases/162
- Safari 27.3 (14 Dec 2026; Temporal, `@function`/`if()`/`corner-shape`,
  `closedby`, `popover="hint"`, Adaptive Dark Mode):
  https://webkit.org/blog/18661/webkit-features-for-safari-27-3/ ·
  https://thebrowser.dev/news/2026/12/15/safari-27-3-temporal-css-functions/
- Built-in AI status Dec 2026 (Writer/Rewriter deprecated polyfills,
  Edge 158 preview, 22 GB bar):
  https://notiontech.com.au/chrome-built-in-ai-on-device-web-apps/ ·
  https://web-ai-sdk.dev/docs/browser-support/ ·
  https://amargupta.tech/blog/chrome-s-built-in-ai-and-gemini-nano-explained-what-your-web-app-makes-each-visi ·
  https://developer.chrome.com/docs/ai/get-started
- WebCodecs empirical codec dataset + support matrix:
  https://webcodecsfundamentals.org/datasets/codec-analysis-2026/ ·
  https://loopdesk.ai/blog/webcodecs-api-explained-browser-video-editing
- CompressionStream zstd/brotli status conflict:
  https://chensi.moe/blog/2026/08/10/web-compression-api-and-proposals/ ·
  https://whoooop.co.uk/blog/compressionstream-gzip ·
  https://hcatree.com/en/blog/zstd-vs-brotli
- Interest invokers positions: https://www.larsdobbelaere.be/en/blog/interest-invokers ·
  https://vanilla-breeze.com/docs/attributes/interestfor/
- Customizable select blocker: https://web-platform-dx.github.io/web-features-explorer/missing-only-in/firefox/
- WebGPU December 2026 matrix: https://3dcms.info/learn/a/webgpu-vs-webgl.html ·
  https://melon.studio/insights/webgpu-the-future-of-web-applications
- Interop 2027 timeline/proposals: https://modern-css.com/reference/interop-2027/ ·
  https://neurobober.com/en/digests/it_development/daily/20261125/02-future-of-css-interop-2027/
- `ariaNotify()` Baseline Sep 2026: https://syedtasavour.com/journal/arianotify-screen-reader-announcements-without-live-regions ·
  https://dev.to/richicodes/arianotify-talk-to-screen-readers-without-hacks-2b5k
- `Uint8Array` base64/hex Baseline Sep 2025: https://whoooop.co.uk/blog/uint8array-tobase64 ·
  https://syedtasavour.com/journal/javascript-uint8array-tobase64-frombase64-hex
- `Intl.Segmenter` Widely Available Oct 2026: http://dev.to/richicodes/intlsegmenter-split-text-without-breaking-emoji-1id5
- Sanitizer API / Trusted Types: https://www.loaiamr.com/blog/sanitizer-api-sethtml ·
  https://digitalmatters.me/web-design/html-sanitizer-api-sethtml/ ·
  https://www.softwaresecurity.com/domains/appsec/browser-security/rich-text-dom-security/
- `headingoffset`: https://code404zero.com/en/headingoffset-attribute/ ·
  https://web-platform-dx.github.io/web-features-explorer/release-notes/december-2026/
- Scroll-triggered animations: https://blog.openreplay.com/css-scroll-animations-no-javascript/ ·
  https://elementary-group-standards.com/blog/css-animation-triggers-dedicated-spec.html
- `FileSystemObserver`: https://progressivewebapps.com/capabilities/file-system/
- HEIC decode status: https://dev.to/heicnow/handling-heic-uploads-from-iphones-in-2026-what-breaks-and-how-to-fix-it-58a2 ·
  https://dev.to/freecompressjpg/converting-iphone-heic-photos-to-jpg-in-the-browser-and-only-loading-the-decoder-when-you-need-it-48le
- `<model>` element / Spatial CSS: https://mintec.co/blog/html-model-element-3d-web/ ·
  https://neurobober.com/en/digests/it_development/daily/20261119/01-spatial-css-webkit-preview/
- WebMCP trial status: https://c9group.dev/en/articles/webmcp-website-ai-agents-guide ·
  https://vercel.com/blog/making-the-web-agent-native-with-webmcp
- Design corpus Dec 2026: https://tilda.education/en/web-design-trends-2027 ·
  https://dragdropship.com/blog/web-design-trends
