# Finalora v1.1.0 — release notes (DRAFT, UNRELEASED)

> **Status: DRAFT — not deployed, not announced.**
> The live site at https://tahdaikhhui.github.io/Finalora/ is still
> **v1.0.0** (commit `c6c6f7de`, verified 2026-12-18 at asset level and
> functionally in a real browser; see `docs/VERIFICATION.md`).
> Everything below describes local, unreleased work from Rounds 2–59.
> Nothing in this document may be published as a release announcement
> until the placeholders at the end are filled from a real deployment
> and the Phase A browser QA (`docs/PHASE-A-QA-PLAN.md`) has run.
> Numbers cited here are the **Round-58 local state** unless stated
> otherwise (320 files in tree; 1610/1610 tests; compliance
> 79 Done / 8 Partial / 0 Missing; ledger 20/100; `SW_VERSION` v44).
> Nothing here is a final release figure until the morning push and
> Phase A browser QA are done.

Finalora is a privacy-first, browser-local workspace for preparing,
quality-checking and delivering digital content: 75 tools across six
studios (Video Lab 12, Image Studio 15, Audio Lab 12, Caption Studio 12,
Document Lab 12, Delivery Studio 12), a project-level Publishing
Passport, and local projects. No account, no uploads, no tracking.
This draft summarises what changed locally since v1.0.0, grouped by
area. The full, round-by-round record is `CHANGELOG.md`.

## Studios — deeper tools, same 75

The tool count did not change; the tools got more honest and more
useful. Across Rounds 2–41 every tool received repeated "deepening"
passes, prioritising whichever tools were thinnest at the time:

- **Verdicts with reasons.** Tools now explain *why* something passed,
  warned or failed, not only what failed — and facts are derived from
  the file itself (measured values split from assumed ones) rather
  than trusted from labels or metadata. Hostile or malformed inputs
  are normalised or refused with a stated reason instead of producing
  a confident-looking wrong answer.
- **Fuller exports.** Reports (JSON/CSV and friends) carry the derived
  facts, thresholds and limitations behind each verdict, with
  single-line, filesystem-safe filenames. Caption text itself is never
  included in caption-tool exports.
- **Video Lab.** Safe-zone presets and guides, frame/contact-sheet
  work, bitrate/size estimation, and an honest export-engine panel in
  the segment exporter (V10): it shows which engine your browser can
  actually run. Segment export still re-records playback in real time
  via MediaRecorder (usually WebM, 10-minute cap, not frame-accurate).
  WebCodecs MP4 export is **prepared and measured, not enabled** —
  capability detection and the fallback ladder exist; no muxer is
  vendored and no WebCodecs export exists in this build.
- **Audio Lab.** A11 now measures integrated/momentary/short-term
  loudness per ITU-R BS.1770 (K-weighting + gating, verified against
  test vectors in Node — e.g. stereo 1 kHz at −23 dBFS measures
  −22.993 LUFS). It is measured on the browser-decoded signal, reports
  sample peak (not true-peak), and is **not a certified broadcast
  meter**. Fixes export WAV; MP3/AAC encoding is not available in
  standard browser APIs and is not offered.
- **Caption Studio.** Validation, conversion, time-shifting,
  reading-speed and line-length checks, overlap detection, repair and
  merging, with derived pace/coverage statistics. C09 also gained
  guarded on-device translation (see Phase H below).
- **Document Lab.** PDF inspection/merge/split/organise/preview and
  image-to-PDF, now running on pdf-lib/pdf.js **vendored in this
  repository** and served from this site (see Privacy). Encrypted,
  password-protected or signed PDFs are refused, never silently
  altered; there is no OCR, redaction or in-PDF text editing.
- **Delivery Studio.** Renaming, duplicate detection, SHA-256 hashing
  and integrity verification, inventories, manifests, checklists and
  delivery reports. ZIP packages (E01 renamed ZIP, E08) stream through
  a Blob-referenced builder and deflate-compress entries ≤256 MiB when
  that measurably shrinks them, stating the real saving; other ZIP
  exports use the store method and say so. See Gigabyte-scale files
  below for the raised caps.
- **Batch work** (image batch, hashing, ZIP, audio analysis) runs in a
  Web Worker with real progress and cancellation where the browser
  supports it, with a labelled fallback where it does not. Whether
  the worker path engages in each real browser is part of Phase A QA.

## Publishing Passport and projects

- **Integrity first.** Check results (Passed / Warning / Failed /
  Not tested / Unsupported / Not applicable) are cleared whenever the
  project changes; imported records cannot pass until re-inspected on
  your device; manifest/report checks pass only after a real export.
  Missing facts never pass.
- **Real loudness.** The Passport now measures the same BS.1770
  integrated LUFS locally from decoded audio (legacy projects may
  carry a labelled RMS-based estimate instead — never presented as
  LUFS).
- **Complete exports.** PDF (a genuinely generated report, not a
  printout), JSON, CSV, printable HTML and ZIP-of-records exports all
  include remaining warnings, inspection dates, preset
  version/guidance-date/source provenance, and an honest limitations
  section. Asset files themselves are not stored in the project and
  are not included in exports — records keep facts and SHA-256
  hashes, not file contents.
- **Organising.** Workspace folders and tags (carried in backups),
  asset display-name rename and drag-reorder with a keyboard
  alternative, custom presets with validation, and image-optimization
  records that I01/I05 can save — only on your explicit click — for
  Passport import with exact/name-only/ambiguous matching stated.
- **Snapshots.** OPFS project snapshots (max 5, evictable, restore
  re-validates) sit alongside IndexedDB projects and backup
  export/import. Browser storage can still be cleared by the browser
  or the user — export backups for anything that matters.

## Design and shell

- The seven defects found in the live v1.0.0 browser pass (dock
  overlapping content/footer, large blank area on tool/Passport
  pages, missing Passport heading, tool-load flash, hero missing
  Document/Delivery with a CAPTIONS label overlap, workflow-date
  wrap, clipped theme glyph) were addressed in code from Round 2
  onward — **but the fixes have not yet been re-inspected in a real
  browser**, so they are not claimed fixed until Phase A QA confirms
  each one (see Limitations).
- Design passes through pass 39 since v1.0.0 (Round 40): per-studio material
  identities (geometry/texture, not just recolours) across all seven
  surfaces including the Passport, porcelain/graphite themes, a
  dimensional Creative Command Dock, Ctrl/Cmd+K command center
  (including documentation and create-project actions), favorites and
  recent tools, and keyboard focus that carries the studio's material
  identity. Contrast was checked numerically on hundreds of token
  pairs per pass (script-checked, worst text pairs above WCAG AA
  thresholds in the checked sets) — numeric checks are not a rendered
  screenshot critique, which is still pending.
- **Accessibility work is static-audit level so far:** label
  association across all 75 tools, heading/landmark/dialog/focus
  patterns, reduced-motion, forced-colours, RTL logical layout and
  320px guards exist in code and tests. Screen-reader behaviour and a
  full keyboard walkthrough in a real browser remain unverified.
- **Internationalisation architecture, English only.** All six
  studios, the Passport/workspace and long-form pages now read from a
  message catalogue (3,466 keys at Round 40) with lazy per-locale loading, `lang`/`dir` plumbing and RTL
  layout support. **No second locale exists** — extraction is not
  translation, partial locales cannot ship, and Bengali readiness is
  measured and documented (`docs/I18N-BN-READINESS.md`), not shipped.
  Exports, CSV headers, filenames and check-state values remain
  English and say so.
- Social/icon PNGs (1200×630 OG card, favicons, manifest icons) were
  generated deterministically from original geometry in-repo. They
  are binary files and travel separately from the text push (see
  Limitations) — the social card is not live until `assets/og.png`
  returns HTTP 200 on Pages. CSV downloads now carry a UTF-8 BOM
  (never doubled; other text formats byte-identical) so spreadsheet
  apps detect Bengali/Arabic/CJK filenames, and PDF-report
  transliteration covers Greek/Cyrillic letters and several non-Latin
  digit sets, with visible `?` retained where the core font has no
  glyph — an embedded font remains the documented blocker.

## Privacy and security

- **No third-party fetches.** Document Lab's pdf-lib 1.17.1 / pdf.js
  3.11.174 library code is vendored byte-identical in `vendor/`
  (licences included, sha384 hashes pinned in tests) and lazy-loaded
  same-origin only when a tool needs it. The Content Security Policy
  allows no external origins. Only code is fetched, from this origin;
  document contents never leave the device.
- **Offline/PWA.** A service worker precaches the app shell only
  (`SW_VERSION` v26 at Round 41),
  navigations are network-first, vendor code runtime-caches after
  first Document Lab use, and updates are user-accepted (no automatic
  skipWaiting, so a stale app is never silently swapped). The two
  separately-uploaded PNG icons are best-effort precache, so a missing
  PNG cannot break offline install. **Offline behaviour has not yet
  been verified in a real browser** — do not claim it until the
  Phase A service-worker journey passes.
- **Hardening passes:** hostile-input audits (attribute/ARIA/scheme
  bypasses, prototype-pollution payloads, parser fuzzing, CSV
  formula-injection guard, printable-report HTML escaping), store
  honesty and cross-tab merge fixes, object-URL/bitmap leak fixes.
  A critical Round 6 UI bug (an attribute-dropping defect affecting
  many controls) was found, fixed and regression-tested — which is
  itself a reason rendered re-inspection matters.
- Storage stays local: projects/favorites/recent/settings in
  IndexedDB/localStorage, optimization records only on explicit
  click (capped, clearable). Downloads are locally generated blobs.
  See `PRIVACY.md` and `SECURITY.md`.

## Performance

- Budgets are test-enforced and were met by restructuring, not by
  raising limits (pins were re-baselined in later rounds only with
  documented reasons, budgets unchanged). At Round 40:
  CSS 12,943 gzip-9 (guard ≤13,200, margin 257); homepage JS 50,940
  gzip vs the 54,000 budget (margin 3,060, Round 39 measurement,
  shell JS unchanged in Round 40); Passport
  lazy module 99,876 gzip vs its 101,000 cap; delivery lazy extra
  38,477 gzip. Earlier structural wins still stand: per-tool-group
  lazy modules loaded on first pick/action with a loading state,
  honest failure copy and working Retry. First pick of a tool group
  waits briefly for its module (cached after); a previously cached
  studio whose group was never fetched fails honestly offline and
  recovers online. Full tables: `docs/PERFORMANCE-BUDGET.md`
  (re-measure at freeze).
- These are measured byte budgets, **not** throttled-load or
  field measurements; interaction timing on a slow connection is
  part of Phase A QA.

## Gigabyte-scale local files (Rounds 38–39)

- Streaming tools raised to **8 GiB per file** (D11/E02/E03/E06/E07/
  E12/E04/E05): incremental SHA-256 over 1 MiB slices above a 32 MiB
  WebCrypto one-shot bound, monotonic real-byte progress, AbortSignal
  cancellation, changed-size detection. Memory is O(chunk) at any
  file size; the cost is time.
- **ZIP packaging (E01/E08):** 2 GiB total guard enforced from
  metadata before any byte is read; entries slice-CRC'd and
  Blob-referenced, deflate only ≤256 MiB/entry (larger entries
  stored), progress/cancel wired through hashing and packaging —
  a cancelled run produces no results or export. **No ZIP64:**
  ZIP32 limits (<4 GiB entry/archive, ≤65,535 entries) are enforced
  pre-read and stated; the finished archive occupies its full size
  in browser storage and as the download.
- **Publishing Passport:** admission up to 8 GiB on the streaming-hash
  path only (size + hash recorded); deep inspection stays
  decode-bound per kind (audio 150 MiB, captions 10 MiB, PDF 100 MiB,
  video/image 500 MiB) and is skipped above the cap with a stated
  not-measured note. No gigabyte-scale decode is claimed.
- Decode-bound tools keep honest caps with exact reasons (video
  media pipeline, image bitmap/canvas, audio `decodeAudioData`,
  captions whole-text, PDF whole-buffer). GiB limit labels are shown
  everywhere a cap is displayed. Privacy unchanged: large files are
  selected/dropped locally, never uploaded. Per-tool table for all
  75 tools: `docs/LARGE-FILES.md`.
- **Verification limit:** synthetic-metadata/fake-Blob tests only.
  No real multi-GB file has been hashed or packaged in a real
  browser yet — Phase A QA now includes >32 MiB synthetic streaming
  fixtures with cancellation (see QA plan §3–§4).

## Phase H — on-device intelligence and new-format inputs (Rounds 34–36)

- **Caption translation (C09, Round 35):** guarded built-in
  Translator + Language Detector integration, lazy-loaded only when
  the subtitle editor opens. Absent-API browsers get an explained
  unsupported state and **no cloud fallback**; availability probing
  downloads nothing; a language-pack download happens only after
  Translate and a second labelled confirmation after size/privacy
  disclosure. Cue timings/order/count preserved, stripped tags
  counted and disclosed, per-cue failures counted (never dressed as
  translated), cancel keeps completed cues, Undo restores the
  original, output labelled machine translation. 39 documented
  Chrome languages including Bengali (default target).
- **Web Install (Round 36):** guarded install affordance in Settings.
  A button exists only when a real prompt/API exists; iOS/generic
  manual states show instructions only; dismissal, errors and
  `appinstalled` handled honestly; copy states optional, same local
  app, no account/tracking.
- **JPEG XL decode verification (Round 36):** signature sniffing
  (codestream/container) plus claim verification in Image Studio —
  verified decode gets a decode-only note (exports stay
  JPEG/PNG/WebP; no JXL export claimed), decode failure names the
  browser versions with stills support, renamed/mismatched files are
  flagged.
- **All three are real-browser UNVERIFIED** (decision logic tested
  with fake engines in Node). Phase A QA covers each explicitly.

## Master-requirements sweep and hostile audits (Rounds 37–38)

- Every compliance row re-checked against code on disk; scope
  corrected on the record (87 rows = master §§11–23; the remaining
  sections verdicted thematically in
  `docs/MASTER-REQUIREMENTS-SWEEP.md`). Stale in-app Changelog/
  Roadmap copy found by the sweep was re-synced the same round.
  Compliance at Round 40: **79 Done / 8 Partial /
  0 Missing**, each Partial with an exact blocker and closing
  condition. No-fake/demo scan clean (0 TODO/lorem/coming-soon/
  testimonial in shipped code; registry↔handlers 75↔75).
- Hostile audit pass 3 (Round 37) fixed silent-failure / false-
  success / leak / race defects across projects, Workspace, OPFS
  snapshots, worker handshake, service worker and Settings; Round 38
  closed its flagged items (confirm before import over a degraded
  project list, bounded image-decode timeout, 10 MiB OPFS snapshot
  cap with honest refusal, cross-tab conflict notice that never
  auto-overwrites).

## Rounds 34–39 at a glance

- **Round 34:** sourced research refresh (on-device Translator/
  Language Detector, JPEG XL decode, Web Install API, Baseline CSS;
  Prompt/Writer/WebNN rejected with reasons) and new Roadmap Phase H;
  Image Studio format copy states AVIF/JPEG XL decode where
  supported. Tests 821/821; SW v19.
- **Round 35:** Phase H step 1 — C09 on-device caption translation
  (above). Tests 857/857; SW v20.
- **Round 36:** Phase H step 2 — Web Install affordance + JPEG XL
  decode verification (above). Tests 893/893; SW v21.
- **Round 37:** hostile audit pass 3 (above). Tests 936/936; SW v22.
- **Round 38:** gigabyte-scale handling + master-requirements sweep
  (above). Tests 990/990; SW v23.
- **Round 39:** large-files queue closed (E01 streaming ZIP, 2 GiB
  guard, cancel/progress everywhere, Passport per-kind gating),
  Unicode-filename slice (CSV BOM, PDF transliteration), design
  pass 38, tool deepening pass 38. Tests **1034/1034**; SW **v24**;
  release audit PASS at 248 push files (Round-39 baseline — see
  freeze rehearsal below). Still no real-browser verification of
  the new rounds — Phase A follows deployment.
- **Round 41:** CSS structural compaction (margin 257→503) +
  design pass 40 (tool workspace plate), tool deepening pass 40
  (V06/I05/V10/I09/E09/A01/D10/C08), user-friendliness audit
  (drop announcements, Workspace retry, empty-state starting
  points, error-recovery copy). Tests **1090/1090**; SW **v26**;
  release audit PASS at 253 push files / 5,950,221 B. Still no
  real-browser verification of the new rounds — Phase A follows
  deployment.
- **Round 40:** morning-readiness freeze rehearsal (manifest
  simulation verified: `.nojekyll`/`sw.js`/vendor present, zero
  `.png`/`.github/` in push set; release notes/README/Phase A plan
  refreshed incl. large-file, translation, install and JXL checks),
  CSS consolidation + design pass 39 (Passport workspace tray plate),
  tool deepening pass 39 (V01/V05/I03/I08/E06/A06/D08/C07). Tests
  **1059/1059**; SW **v25**; release audit PASS at 250 push files /
  5,884,290 B. Still no real-browser verification of the new
  rounds — Phase A follows deployment.

## Freeze rehearsal (Round 40 worker A, local only — not a push)

Rehearsed at Round 39 and re-run by the integrator on the Round 40
tree; re-run once more on the exact frozen tree at push time:

- `node scripts/release-audit.mjs` → **PASS**: push set **250 files,
  5,884,290 bytes (5.612 MiB)**; limits ≤2,000 files (headroom
  1,750) and ≤16 MiB / 16,777,216 B (headroom 10,892,926 B). Tree
  256 files: 5 binary exclusions (294,897 B), 1 `.github` exclusion,
  0 invalid-UTF-8, 0 symlinks. References checked 662, missing 0,
  binary-excluded 7; registry 75 tool ids ↔ 75 handlers. One
  doc/test/vendor secret/path *mention* (a Windows-path test fixture
  in `tests/security-fuzz.test.mjs`), no failures.
- Manifest mode (`--manifest`, 250 paths): contains `.nojekyll`,
  `sw.js`, `index.html`, `manifest.webmanifest` and all vendor libs
  (`pdf-lib-1.17.1.min.js`, `pdfjs-3.11.174.min.js`,
  `pdfjs-3.11.174.worker.min.js`, both licence files,
  `vendor/README.md`); contains **zero `.png` paths and zero
  `.github/` paths**, as required.
- Separate manual steps verified present locally: 5 PNGs —
  `assets/og.png` 219,087 B, `icon-512.png` 41,074 B,
  `icon-192.png` 19,028 B, `apple-touch-icon.png` 13,692 B,
  `favicon-32.png` 2,016 B (294,897 B total) — and CI workflow
  `.github/workflows/ci.yml` 1,255 B. Neither travels with the text
  push.

## Honest limitations (read before believing anything above)

- **No real-browser verification of Rounds 2–59 yet.** The only
  live-browser evidence is the v1.0.0 functional pass of 2026-12-18,
  which found the seven defects listed above. Everything since is
  Node tests (1610/1610 at Round 59),
  static audits, numeric contrast checks and local serve checks.
  Console errors were not observable in the v1.0.0 browser view, so
  no clean-console claim is made. Rendered layout, downloads,
  synthetic-file operations per studio, keyboard walkthrough, mobile
  layouts, reduced motion, service-worker lifecycle and
  network/local-only behaviour all remain **UNVERIFIED** until
  Phase A (`docs/PHASE-A-QA-PLAN.md`) runs against the deployed
  revision.
- **Quality ledger: 20/100 verified** (`docs/QUALITY-LEDGER.md`).
  Four documentary checks pass; sixteen rendered/browser checks are
  NOT VERIFIED (0 points each). This release must not be promoted as
  100/100 or "excellence" — the ledger can only be re-scored from
  rendered evidence at one revision.
- **Compliance: 79 Done / 8 Partial / 0 Missing of 87** requirements
  (re-checked Round 57; `docs/COMPLIANCE.md`).
  The partials are real: no WebGL hero (deliberate), screen-reader
  passes unverified, video codec/frame-rate not exposed by browser
  APIs (never guessed; frame-stepping uses a declared rate, V10 is
  real-time MediaRecorder, safe zones are approximate), loudness is
  not a certified meter and peak is sample peak not true-peak,
  encrypted/signed PDFs unsupported with no OCR/redaction/text
  editing, English-only UI, Unicode-filename and RTL readiness
  partial.
- **CI is not active yet.** `.github/workflows/ci.yml` exists locally
  but cannot travel with the snapshot push (the pushing GitHub App
  lacks the workflows permission). It must be added manually in the
  GitHub web UI and show a green run on `main` before CI is described
  as active anywhere.
- **Five PNGs upload separately.** The batched text push is UTF-8
  only; `assets/og.png`, `icon-512.png`, `icon-192.png`,
  `apple-touch-icon.png` and `favicon-32.png` (294,897 B total;
  per-file sizes in DEPLOYMENT.md)
  must be uploaded separately
  or explicitly excluded by owner decision. Without them the site
  works (SVG favicon/manifest fallback) but social cards show
  text-only until `og.png` is live.
- Browser codec/format support varies (video decode, WebP/AVIF
  encode, MediaRecorder containers); tools report honest unsupported
  states instead of guessing. Animated images become stills where
  stated. File-size limits per tool are shown in the app.
- **Large-file streaming, caption translation, Web Install and JPEG
  XL decode are synthetic/Node-verified only.** No real multi-GB
  browser run, no real Translator language-pack download, no real
  install prompt and no real JXL decode have been observed yet;
  ZIP output is ZIP32 only (no ZIP64). Phase A QA items for each are
  in `docs/PHASE-A-QA-PLAN.md` §3–§4, §6–§7.
- No licence has been chosen by the owner; default copyright applies.
  Third-party libraries keep their own licences (`docs/ASSETS.md`,
  `vendor/`).

## Upgrade and rollback

- **Upgrade:** nothing to install. Once deployed, returning visitors
  get the new shell via network-first navigation; the service worker
  offers its update for the user to accept rather than swapping
  silently. Existing local projects/backups remain on the device —
  project records are facts and hashes, and imported records must be
  re-inspected before they can pass, as before. Export a backup
  before clearing site data; clearing storage still deletes local
  projects.
- **Rollback:** revert the snapshot-push commit on `main` (GitHub
  Revert, or re-push the previous tree at live commit `c6c6f7de`) and
  re-verify Pages. The separately uploaded PNGs are harmless to leave
  in place. Caveat: visitors who already installed the new service
  worker keep it until it updates — network-first navigations
  converge to the rolled-back HTML, but fully removing the worker
  requires shipping a `sw.js` that clears the `finalora-*` caches and
  unregisters; deleting `sw.js` alone does not uninstall it from
  existing browsers. Full procedure: `DEPLOYMENT.md` morning push
  checklist, step 6.

## Release record (fill at deployment — do not publish blank)

- Deployed commit SHA: _TBD_
- Deployment date/time (Asia/Dhaka): _TBD_
- Text push set at freeze: _TBD files / TBD bytes (from
  `node scripts/release-audit.mjs` on the frozen tree; Round 59
  audit: see DEPLOYMENT.md Round 59 pre-push audit)_
- Test count at freeze: _TBD (`node --test 'tests/*.test.mjs'`;
  Round 59: 1610/1610)_
- Round 59 summary + reconciled counts: 320 files, 1610/1610 tests,
  compliance 79/8/0, SW v44 (above)_
- 5 PNGs uploaded and HTTP 200 at exact byte sizes: _TBD_
- CI workflow added manually; first run on `main`: _TBD (link/result)_
- Live verification (Pages HTTP checks, real-browser journeys,
  console, service worker/offline, 320px, social card): _TBD —
  evidence in `docs/VERIFICATION.md` / Phase A session records_
- Quality ledger re-score at deployed revision: _TBD (currently
  20/100 verified; only rendered evidence at one revision moves it)_
- Known issues carried into release: _TBD_
