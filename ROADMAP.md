# Roadmap

Intentions, not promises or dates. Sequenced for one maintainer, free-tier
hosting, and the constraints that shape Finalora today: zero-build static
site on GitHub Pages (`main`/root, no custom response headers), privacy-local
processing, slow connections, no accounts, no tracking. Research grounding:
[`docs/RESEARCH-NEXT-PHASE.md`](docs/RESEARCH-NEXT-PHASE.md). Each phase
lists why it is feasible, its honest limits, and what "done" must prove
before any claim is made in the changelog or quality ledger.

## Phase A — Visual/browser QA closure + CI activation (next)

Close the gap between "deployed" and "verified excellent".

- Re-inspect the live site after Round-2 fixes: dock overlap, blank areas,
  Passport heading, tool-load flash, hero studio coverage, workflow-date
  wrap, theme glyph — the defects recorded in `docs/VERIFICATION.md`.
- Screenshot critique at desktop/tablet/320px, light/dark, reduced motion;
  keyboard walkthrough; console and network inspection (console errors were
  not observable in the Round-2 browser view, so none are claimed absent).
- Synthetic-file operations per studio in a real browser matrix
  (Chrome/Edge/Firefox/Safari), including downloads and error paths.
- Activate CI: `.github/workflows/ci.yml` exists locally but has not been
  pushed (the GitHub App used for pushing lacks the workflows permission).
  It needs a push by an identity with that permission, then a green run on
  `main` before CI is described as active anywhere.
- **Limits:** manual QA is the bottleneck for a solo maintainer; browser
  codec support will keep some format claims browser-dependent forever.
- **Done when:** the 20-check quality ledger can be scored from rendered
  evidence at one revision — not before.

## Phase B — WebCodecs path for V10 segment export

**Status (Round 9 measurement, local, unreleased): step 1 done + muxer decided + bundle measured, not yet vendored** — honest capability detection + per-codec config probing in V10 (Round 3); Round-5 research adopts **Mediabunny** (mp4-muxer/webm-muxer deprecated upstream; MPL-2.0, demux+trim+mux) vendored + pinned ≥1.62.0 + lazy dynamic import, CDN rejected, AAC-encoder gaps (Firefox, Chrome/Linux) handled by packet-copy → labelled fallback ladder. Round 9 measured pinned **1.66.8**: `mediabunny.min.mjs` 767,157 raw / **199,167 gzip-9** (passes the ~250 KB budget; unminified and modules-tree forms fail), licence/attribution clear for byte-identical vendoring with `LICENSE` + source link — decision **vendor-with-conditions** (see research doc). `@mediabunny/aac-encoder` measured at 286,086 gzip + LGPL FFmpeg component: not vendored. Export implementation (demux→trim→mux, memory/worker decisions, browser matrix) is the remaining step; no V10 WebCodecs export exists yet. Round 10 prepared the lazy-load UX and fallback ladder in code (`js/lib/v10-plan.js` + V10 panel: ordered rungs with available/blocked/not-yet-vendored states, 199 KB cost/privacy/licence/cancel/load-failure copy stated before any download, disabled-with-reason future-engine affordance) — still no vendoring and no WebCodecs export; MediaRecorder remains the only runnable rung.

Faster-than-realtime, MP4/H.264-capable segment export where the browser
supports it; MediaRecorder WebM remains the fallback.

- **Feasibility evidence:** WebCodecs core interfaces ship in Chrome/Edge
  94+, Firefox 130+, Safari 16.4+ (see research doc). Hardware codecs avoid
  CPU encoding entirely.
- **Honest limits:** WebCodecs is codecs only — demux/mux must be built or
  adopted (Mediabunny/mp4-muxer class libraries, licence-checked), every
  `VideoFrame` must be `close()`d, and support must be feature-detected per
  interface and per codec configuration (`isConfigSupported`). Safari and
  Firefox codec coverage differs; the UI must say which path ran.
- **ffmpeg.wasm is rejected on GitHub Pages:** ~30 MB core download,
  CPU-only encoding (multi-minute 1080p), multithreading needs COOP/COEP
  headers Pages cannot set, wasm32 memory ceiling. Reconsider only on a
  header-capable host, as a bounded fallback.
- **Done when:** V10 exports a correct MP4 segment via WebCodecs in at
  least one Chromium browser, falls back cleanly elsewhere, and the tool
  page states which engine produced the file.

## Phase C — OPFS + Web Worker batch engine

**Status (Round 5, local, unreleased): engine complete** — module-worker
batch engine now runs hash/caption/image/ZIP/audio jobs (handshake-proven
capability, real progress/cancel, labelled fallback) wired into
I05/E03/C12/E08/A03/A04/A05/A11/A12, ZIP entries deflate-compressed via
CompressionStream when measurably smaller, plus OPFS project snapshots
(max 5, evictable, restore re-validates). OPFS intermediates deliberately
skipped (Blob composition keeps archives out of the JS heap without
persisting user files). Remaining: real-browser confirmation that the
worker path engages per browser (Phase A).

Large-file and batch work without heap blowups or a frozen UI.

- **Feasibility evidence:** Origin Private File System and module workers
  need no custom headers for basic use; OffscreenCanvas covers image batch
  work off the main thread (research doc).
- **Scope:** batch image processing, hashing, ZIP packaging and audio
  analysis move to a worker with progress + cancellation; OPFS holds
  intermediates instead of memory where files are large.
- **Honest limits:** OPFS quota is browser-managed and evictable — it is a
  scratch space, never a promise of permanence. Worker code must stay
  zero-build (plain module workers) to keep the Pages deployment trivial.
  Safari OPFS/worker quirks need real-device testing, not assumptions.
- **Done when:** a large batch completes with a responsive UI, honest
  progress, working cancel, and no regression in the existing tools.

## Phase D — True BS.1770 loudness, with test vectors

**Status (Round 3, local, unreleased): implemented.** `js/lib/loudness.js` + `tests/loudness.test.mjs`; stereo 1 kHz -23 dBFS => -22.993 LUFS, 0 dBFS => +0.007 LUFS; gating/mono/silence/sample-rate vectors pass. Browser rendering pending Phase A. Passport divergence closed Round 16: Passport now measures BS.1770
integrated LUFS via the same library (legacy RMS estimates remain
labelled, never presented as LUFS).

- **Feasibility evidence:** K-weighting filters + gating are implementable
  in pure JS over decoded PCM and unit-testable against known signals
  (research doc). The pure-logic test harness already exists.
- **Honest limits:** "True" means matching reference values on published
  test vectors within a stated tolerance, including gating edge cases and
  channel weighting. Until then every surface keeps saying *estimate, not
  LUFS*. Browser decode resampling can also shift measurements; the sample
  rate used must be reported.
- **Done when:** test vectors pass in `node --test`, the tolerance is
  documented, and only then does the word LUFS appear without "estimate".

## Phase E — Vendored PDF libraries + offline behaviour

**Status (Round 12, local, unreleased): implemented, browser verification pending** — pdf-lib 1.17.1 + pdf.js 3.11.174 (main + worker) vendored byte-identical in `vendor/` with licences and test-pinned sha384 hashes, lazy-loaded same-origin; CSP allows no external origins. Service worker precaches the app shell only (91,400 B gzip), network-first navigations, runtime-caches vendor/pdf after first Document Lab use, user-accepted updates (no automatic skipWaiting). Remaining: real-browser confirmation of same-origin pdf.js worker under tightened CSP and SW install/update/offline journeys (Phase A). Update duty for vendored pins is documented in `vendor/README.md`.

Remove the only runtime CDN dependency (pdf-lib/pdf.js from cdnjs).

- **Feasibility evidence:** both libraries are licence-compatible
  (MIT / Apache-2.0, see `docs/ASSETS.md`) and already lazy-loaded; vendoring
  is a packaging change, not a rewrite.
- **Honest limits:** vendored code increases repository and download size
  for Document Lab users on slow connections, and updates become the
  maintainer's job (security fixes included). Offline support beyond that
  (service worker) brings cache-invalidation risk on Pages and must never
  serve a stale app silently; encrypted/signed PDF support stays explicitly
  unsupported until genuinely implemented.
- **Done when:** Document Lab works with the network cable pulled after
  first load, library versions and licences are recorded in
  `docs/ASSETS.md`, and update responsibility is documented.

## Phase F — Optional lazy WebGL hero (only if measured)

Dimensional identity is currently CSS 3D + SVG at near-zero bytes. A WebGL
hero is allowed only as a lazy, opt-in enhancement with a static fallback.

- **Feasibility evidence:** award-site research shows typography and one
  clear job beat engine weight; ~600 KB+ of Three.js-class payload is not
  justified on slow cellular today (research doc).
- **Honest limits:** requires measured evidence (load/interaction budgets
  on a throttled connection, frame budget, battery) that it improves the
  first screen without harming task clarity, plus reduced-motion and
  no-WebGL fallbacks that are genuinely equal in content.
- **Done when:** measurements — not taste — say yes. "Never" is an
  acceptable outcome for this phase.

## Phase G — i18n activation + commercial-edition boundaries

**Status (Round 6, local, unreleased): architecture in place** — 205-key English shell catalogue, Intl formatting, lang/dir plumbing, RTL logical layout; only English registered complete, partial locales cannot ship. Round 17 extracted Caption Studio (322 keys, lazy catalogue, completeness test-proven). Extraction completed Rounds 17–24 (all six studios + Passport/Projects/Workspace + long-form). Round 25: Bengali readiness measured (3,369 keys after Round-26 labels, ≈22k words; Settings re-render + collator + RTL dock fixes landed; `docs/I18N-BN-READINESS.md`). Round 26: per-locale lazy catalogue architecture implemented (shell gate + dynamic-import loader off homepage graph + boot locale gate, homepage 71,092 gz); studio namespace ensuring API-ready but unwired until a real locale exists. No second locale exists; extraction is not translation — complete translations one at a time, driven by real users, each behind the completeness gate.

- **i18n:** activate the translation-ready structure only with complete
  translations (no partial locale ships), including RTL layout support and
  locale-aware number/date formatting. Each language is a maintenance
  commitment; a solo maintainer should add them one at a time, driven by
  real users.
- **Commercial boundaries:** the community edition on GitHub Pages stays
  free and local. Any future Professional/Studio edition (advanced batch,
  custom passports, branded reports; optional sync/teams) must run on
  separate commercial infrastructure with server-side entitlements — never
  by paywalling or degrading the local tools, and never by adding tracking
  or uploads to the community edition. Pricing concepts from earlier
  planning ($9/$24) are unvalidated intentions, not commitments.
- **Limits:** payments, tax and payout routes from the maintainer's country
  must be verified before any commercial promise; see project notes.
- **Done when:** boundaries are written down before anything is sold, and
  the free edition's privacy properties are unchanged.

## Phase H — On-device intelligence + new-format inputs (Round-34 research)

Added 2026-12-19 from the Round-34 research refresh; sequenced after
Phase A verification. Browser-local AI that keeps the privacy promise
instead of breaking it. **Round 35:** step (3) caption translation
implemented locally (guarded, confirm-before-download, absent-API
state explained; real-browser verification still outstanding, so the
"done when" bar below is not yet met). Steps (1) JXL decode copy
landed Round 34, JXL signature-verified decode path + (2) Web Install
affordance implemented locally Round 36 (guarded, honest manual
fallback; real-browser verification outstanding, so the "done when"
bar is not yet met for either); (4) dictation/Summarizer remains an
intention.

- **Scope, in order:** (1) JPEG XL decode-only input in Image Studio
  (Chrome 155/Firefox 158/Safari 17+ decode; no JXL export exists in
  browsers and none will be implied); (2) Web Install affordance
  (`navigator.install()` where present, existing manifest already
  qualifies, manual fallback elsewhere); (3) Caption Studio on-device
  translation via the built-in Translator + Language Detector APIs
  (stable Chrome desktop/Android-161 class browsers only), cue
  timings preserved, output labelled machine translation; (4) later,
  mic dictation to draft captions via on-device speech recognition
  and Summarizer headline/teaser drafts, only if (3)'s plumbing and
  labelling prove out.
- **Feasibility evidence:** research doc Round-34 section — Translator/
  Detector stable since Chrome 138 (desktop), Firefox 160 ships
  local-only speech recognition, JXL decode reached all major engines
  in Oct 2026; Web Install timing corrected Round 53 (Chrome 160 Beta, stable ~Jan 2027, not 158). All zero-build,
  feature-detected, no server, no upload.
- **Honest limits:** none of this is Baseline — Firefox/Safari have no
  built-in AI APIs, speech recognition is desktop Chrome/Firefox only,
  models/language packs download on first use (explicit user action +
  size disclosure first, never automatic on a slow connection), and
  AI output is a draft the user reviews, never presented as verified.
  Speech recognition transcribes the microphone only, not uploaded
  files; the remote recognition default must never be used — local or
  refuse. Writer/Rewriter/Proofreader (developer trial), Prompt API
  (general-purpose), and WebNN (unshipped) are explicitly out.
- **Done when:** each shipped piece works end-to-end in at least one
  real browser, is absent-with-explanation (not broken) everywhere
  else, downloads nothing without a user tap, and the UI names the
  engine and the local-only processing that produced the result.

## Round 64 additions (local, pending push + Phase A verification)

- **Metadata stripper (A01/V01)** — privacy cleaning of the user's
  own files (MP3 ID3/APEv2, WAV chunks, MP4/MOV boxes; essence
  preserved, unsafe strips refused). Future work only if measured:
  WebM/MKV/AVI and FLAC/Ogg/AIFF same-format strips, each needing
  the same byte-preservation proof before any claim. It will never
  be framed as removing ownership/watermarks/content ID.
- **Voice enhance / noise reduction (A07)** — classical DSP
  (spectral reduction, EQ, compression) with measured before/after
  reports. Any future ML denoising would need the Phase H rules:
  on-device only, explicit download consent, labelled output.
- **Provenance & prior-upload checker (E09)** — embedded-evidence
  inventory + local hashes + user-clicked reverse-search handoffs.
  Honest limits are permanent, not a phase to outgrow: no tool can
  search all channels/websites, absence of embedded provenance
  never proves "never uploaded", and fingerprint lookups that send
  data to third parties (AcoustID/MusicBrainz class) stay
  unimplemented unless the owner explicitly re-decides the privacy
  boundary. Deeper C2PA manifest validation (signature chains)
  would need a vendored, licence-checked validator — not claimed
  today; current C2PA support is marker/box inventory.
- **Done when:** each feature is exercised end-to-end in a real
  browser with synthetic files (Phase A), including downloads and
  refusal paths — until then they are Node/static-verified only.

## Explicitly not planned

- Server-side processing of user files in the community edition.
- Scroll hijacking, ambient animation loops, or decoration that blocks
  content or legibility.
- ffmpeg.wasm on GitHub Pages (Phase B), neumorphic interactive elements
  (contrast failures), or a framework/build-step migration without a
  measured reason.
