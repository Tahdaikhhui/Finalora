# Tool verification matrix (75 tools)

Status key: Implemented = real local processing code paths with validation/errors/downloads. Evidence levels are kept separate and never blended: **automated** (Node tests), **asset-level deployment** (HTTP responses), **live-browser functional** (observed in a real browser), and **visual/rendered** (screenshots). Anything not observed is **UNVERIFIED**.

## Evidence recorded 2026-12-19 (Round 76 docs/QA; Round 75 live QA, SW v58)

Round 75 is live (SW v58, per parent; tests 1820/1820,
margin 252). Parent live QA reported **PASS**: toast
Later/Reload no loop, dock nav PASS — recorded exactly
as reported, no further per-item detail invented. Ledger
stays 20/100; compliance re-counted programmatically
Round 76 at 79 Done / 8 Partial / 0 Missing of 87,
unchanged, same 8 partials.
NOT VERIFIED: short-viewport ~845×403 dock, playground
auto-load/hand-off per studio, A01/V01/A07 file
operations/downloads, console errors, viewport×theme
matrix, keyboard journeys, screen-reader behaviour,
offline lifecycle beyond toast, reduced-motion/
forced-colours. Next slice: playground auto-load,
short-viewport dock, A01/V01/A07 operations.

## Evidence recorded 2026-12-19 (Round 75 docs/QA; Round 74 live QA, SW v57)

Round 74 is live (SW v57, per parent; tests 1809/1809,
margin 255). Parent live QA reported **ALL PASS**,
recorded as reported with no per-item breakdown invented:
the button focus-parity item QA-pending entering this
pass is covered only by that all-PASS report. Ledger stays
20/100; compliance re-counted programmatically Round 75
at 79 Done / 8 Partial / 0 Missing of 87, unchanged,
same 8 partials.
NOT VERIFIED: short-viewport ~845×403 dock, playground
auto-load/hand-off per studio, A01/V01/A07 file
operations/downloads, console errors, viewport×theme
matrix, keyboard journeys, screen-reader behaviour,
offline lifecycle beyond toast, reduced-motion/
forced-colours. Next slice: playground auto-load,
short-viewport dock, A01/V01/A07 operations.

## Evidence recorded 2026-12-19 (Round 74 docs/QA; Round 73 live QA, SW v56)

Round 73 is live (SW v56, per parent; tests 1798/1798,
margin 258). Parent live QA reported **ALL PASS**,
recorded as reported with no per-item breakdown invented:
the breadcrumb tray item QA-pending entering this pass is
covered only by that all-PASS report. Ledger stays
20/100; compliance re-counted programmatically Round 74
at 79 Done / 8 Partial / 0 Missing of 87, unchanged,
same 8 partials.
NOT VERIFIED: short-viewport ~845×403 dock, playground
auto-load/hand-off per studio, A01/V01/A07 file
operations/downloads, console errors, viewport×theme
matrix, keyboard journeys, screen-reader behaviour,
offline lifecycle beyond toast, reduced-motion/
forced-colours. Next slice: playground auto-load,
short-viewport dock, A01/V01/A07 operations.

## Evidence recorded 2026-12-19 (Round 73 docs/QA; Round 72 live QA, SW v55)

Round 72 is live (SW v55, per parent; tests 1787/1787,
margin 260). Parent live QA all PASS, recorded as
reported: SW update toast accepted, homepage clean,
Help in-content links ('all 75 tools', 'Publishing
Passport') pale lavender/periwinkle, underlined and
readable on the dark ground — the Round 71 dark-blue
FAIL is fixed live — dock clear of footer on homepage
and Help. Ledger stays 20/100; compliance re-counted
Round 73 at 79/8/0, unchanged.
NOT VERIFIED: short-viewport ~845×403 dock, playground
auto-load/hand-off per studio, A01/V01/A07 file
operations/downloads, console errors, viewport×theme
matrix, keyboard journeys, screen-reader behaviour,
offline lifecycle beyond toast, reduced-motion/
forced-colours. Next slice: playground auto-load,
short-viewport dock, A01/V01/A07 operations.

## Evidence recorded 2026-12-19 (Round 72 docs/QA; Round 71 live QA, SW v54)

Round 71 is live (SW v54, per parent; tests 1774/1774,
margin 273). Parent live QA recorded as reported: SW toast
PASS, homepage PASS, dock clear of footer PASS. **FAIL:**
Help in-content links dark blue, low contrast (observed
'all 75 tools', 'Publishing Passport') — fix in Round 72
design pass 67, pending live re-verification, not claimed
fixed live. Ledger stays 20/100; compliance re-counted
Round 72 at 79/8/0, unchanged.
NOT VERIFIED: short-viewport ~845×403 dock, playground
auto-load/hand-off per studio, A01/V01/A07 file operations/
downloads, console errors, viewport×theme matrix, keyboard
journeys, screen-reader behaviour, offline lifecycle beyond
toast, reduced-motion/forced-colours. Next slice: Help-link
re-QA on Round 72 deployment, playground auto-load,
short-viewport dock, A01/V01/A07 operations.

## Evidence recorded 2026-12-19 (Round 71 docs/QA; Round 70 live QA, SW v53)

Round 70 is live (SW v53, per parent; tests 1762/1762).
Parent live QA all PASS, recorded as reported: SW toast,
homepage clean, footer links material colour not default
blue, dock clear of footer. Ledger stays 20/100; compliance
re-counted Round 71 at 79/8/0, unchanged.
NOT VERIFIED: short-viewport ~845×403 dock, playground
auto-load/hand-off per studio, A01/V01/A07 file operations/
downloads, console errors, viewport×theme matrix, keyboard
journeys, screen-reader behaviour, offline lifecycle beyond
toast, reduced-motion/forced-colours. Next slice: playground
auto-load, short-viewport dock, A01/V01/A07 operations.

## Evidence recorded 2026-12-19 (Round 70 docs/QA; Round 69 live QA, SW v52)

Round 69 is live (service worker v52, per parent; tests
1749/1749 per parent). Parent live QA reported all PASS,
recorded as reported, nothing added. Ledger stays 20/100
(see `docs/QUALITY-LEDGER.md`); compliance re-counted
programmatically Round 70 at 79 Done / 8 Partial /
0 Missing of 87, unchanged, same 8 partials
(`docs/COMPLIANCE.md`).

- **PASS** — SW update toast.
- **PASS** — homepage.
- **PASS** — A01 pre-file playground hint + metadata panel.
  Pre-file copy/discoverability evidence only.
- **PASS** — dock clear of footer at the viewport observed.
- **NOT VERIFIED** — short-viewport dock compactness at
  ~845×403: not covered by this pass, so the Round 64
  dock-overlay FAIL at that size stays pending; the
  dock–footer clearance PASS above does not close it.
- **NOT VERIFIED** — playground file auto-load / hand-off
  per studio live (all six studios). Hint visibility is not
  evidence that a chosen file auto-loads in same-studio
  tools; that hand-off remains UNVERIFIED until exercised
  with synthetic files per studio.
- **NOT VERIFIED** — A01 / V01 / A07 file operations and
  downloads live. Pre-file panel/hint PASSes do not verify
  metadata removal or normalization/enhancement on real
  files.

Not covered by this pass (remain UNVERIFIED): console
errors, 320×568 and the wider viewport×theme matrix, full
keyboard journeys, screen-reader behaviour, synthetic-file
operations/downloads per studio, offline/SW lifecycle
beyond the toast above, reduced-motion/forced-colours.
Next slice: `docs/PHASE-A-QA-PLAN.md` (Round 70 status
section) — playground auto-load per studio, short-viewport
dock, A01/V01/A07 file operations.

## Evidence recorded 2026-12-19 (Round 68 live QA, SW v51)

Round 68 is live (service worker v51). Parent live QA reported,
recorded as reported, nothing added. Ledger stays 20/100 (see
`docs/QUALITY-LEDGER.md`); compliance re-checked Round 69 at
79 Done / 8 Partial / 0 Missing, unchanged
(`docs/COMPLIANCE.md`).

- **PASS** — A01 + I01 pre-file playground hint visible
  verbatim before any file is chosen. This closes the
  Round 67 gap (no playground/session wording on the A01
  pre-file page) for the two pages observed; pre-file
  copy/discoverability evidence only.
- **PASS** — SW update toast.
- **PASS** — homepage clean.
- **NOT VERIFIED** — short-viewport dock compactness at
  ~845×403: not covered by this pass, so the Round 64
  dock-overlay FAIL at that size stays pending. First item of
  the next Phase A slice (`docs/PHASE-A-QA-PLAN.md`, Round 69
  status section).
- **NOT VERIFIED** — A01 / V01 / A07 file operations and
  downloads live. Pre-file panel/hint PASSes do not verify
  metadata removal or normalization/enhancement on real files.
- **NOT VERIFIED** — playground file auto-load per studio
  live (all six studios). Hint visibility is not evidence
  that a chosen file auto-loads in same-studio tools; that
  hand-off remains UNVERIFIED until exercised with synthetic
  files per studio.

Not covered by this pass (remain UNVERIFIED): console errors,
320×568 and the wider viewport×theme matrix, full keyboard
journeys, screen-reader behaviour, synthetic-file
operations/downloads per studio, offline/SW lifecycle beyond
the toast above, reduced-motion/forced-colours.

## Evidence recorded 2026-12-19 (Round 67 live QA, SW v50)

Round 67 is live (service worker v50). Parent live QA reported:
renames V06/A10/C10/E02 live PASS; dock shrink/restore on scroll
PASS; homepage/toast clean PASS. Gap found: A01 pre-file page had
no playground/session wording — Round 68 adds a pre-file
"Upload once" hint on all studio tool pages (pending live
verification after push). Ledger stays 20/100; compliance
79 Done / 8 Partial / 0 Missing unchanged. File operations for
the playground hand-off remain UNVERIFIED live until exercised
with real files per studio.

## Evidence recorded 2026-12-19 (Round 66 live QA, SW v49)

Round 66 is live (service worker v49 pushed). Parent live QA of
that deployed revision reported the following — recorded as
reported, nothing added. Ledger stays 20/100 (see
`docs/QUALITY-LEDGER.md`); compliance spot re-check Round 67
(pending integration): 79 Done / 8 Partial / 0 Missing,
unchanged (`docs/COMPLIANCE.md`).

- **PASS** — SW update toast.
- **PASS** — homepage.
- **PASS** — eyebrow plaque.
- **PASS** — dock–footer clearance.
- **PASS** — A07 modes (pre-file selector; discoverability/copy
  evidence only).
- **Observed** — the fixed dock overlays mid-page text while
  scrolling (inherent to a fixed dock). Round 67 improvement:
  dock auto-dim/shrink while actively scrolling, restore on
  scroll stop / hover / focus-within, reduced-motion safe,
  focus never hidden, touch targets preserved. **Pending live
  verification after push**; not claimed live here.
- **NOT VERIFIED** — short-viewport dock compactness at
  ~845×403: not covered by this pass, so the Round 64
  dock-overlay FAIL at that size stays pending (the
  dock–footer clearance PASS does not close it). First item of
  the next Phase A slice (`docs/PHASE-A-QA-PLAN.md`), followed
  by 320×568 dark/light and keyboard journeys.
- **NOT VERIFIED** — A01 / V01 / A07 file operations and
  downloads live. Pre-file panel/mode PASSes (Round 65, SW v48;
  A07 again Round 66) do not verify metadata removal or
  normalization/enhancement on real files.

Not covered by this pass (remain UNVERIFIED): console errors,
320×568 and the wider viewport×theme matrix, full keyboard
journeys, screen-reader behaviour, synthetic-file
operations/downloads per studio, offline/SW lifecycle beyond
the toast above, reduced-motion/forced-colours.

## Evidence recorded 2026-12-19 (Round 65 live re-QA, SW v48)

Live browser (functional) re-QA against the deployed revision
with service worker v48 live. Ledger stays 20/100 (see
`docs/QUALITY-LEDGER.md`); compliance re-checked Round 66 at
79 Done / 8 Partial / 0 Missing (`docs/COMPLIANCE.md`).

- **PASS** — A01 / V01 metadata-removal panels visible before a
  file is loaded, honest disclaimer copy shown pre-file, action
  button disabled until a file is chosen. This closes the
  Round 64 pre-file discoverability FAIL for A01/V01. It is
  discoverability/copy evidence only: the metadata-removal
  file operations and downloads remain UNVERIFIED live.
- **PASS** — A07 mode selector visible before a file is loaded,
  exactly 3 modes, disabled pre-file. This closes the Round 64
  pre-file discoverability FAIL for A07; normalization/
  enhancement file operations remain UNVERIFIED live.
- **PASS** — SW update toast buttons on a single line
  (consistent with the Round 64 toast PASS).
- **PASS** — homepage.
- **NOT VERIFIED** — short-viewport dock compactness at
  ~845×403: the browser in this pass could not be resized to
  that viewport. The Round 64 dock-overlay FAIL at 845×403 is
  therefore neither confirmed fixed nor re-observed; it stays
  pending and is the first item of the next Phase A slice
  (`docs/PHASE-A-QA-PLAN.md`, Round 66 status section),
  followed by 320×568 dark/light and keyboard journeys.

Not covered by this pass (remain UNVERIFIED): console errors,
320×568 and the wider viewport×theme matrix, full keyboard
journeys, screen-reader behaviour, synthetic-file
operations/downloads per studio, offline/SW lifecycle beyond
the toast above, reduced-motion/forced-colours.

## Evidence recorded 2026-12-19 (Round 64 live QA)

Round 64 pushed as `c0b87de`, service worker v47 live; CI run #3
GREEN 1624/1624; compliance 79 Done / 8 Partial / 0 Missing.
Ledger stays 20/100 (see `docs/QUALITY-LEDGER.md`).

Live browser (functional) against that revision:

- **PASS** — SW update toast: "Reload now" / "Later" on a single
  line, no letter-by-letter wrap. The Round 61 fix is
  live-verified; the "not yet live-reverified" note in the
  section below is superseded.
- **PASS** — E09 provenance panel: honest copy exact as shipped.
  This is copy/discoverability evidence, not a synthetic-file
  provenance journey (hashing, dHash, reverse-search handoff and
  downloads remain UNVERIFIED live).
- **PASS** — homepage render and dock at 1920×959.
- **FAIL** — dock overlays content at the 845×403 short viewport.
  The Round 65 fix shipped (SW v48) but is not verified fixed:
  the Round 65 re-QA browser could not resize to ~845×403, so
  this stays pending live re-inspection (see Round 65 section
  above).
- **FAIL** — A01 / V01 / A07 feature panels are not discoverable
  before a file is loaded. Superseded: Round 65 live re-QA
  (section above) PASSed all three pre-file; their file
  operations remain UNVERIFIED in the browser matrix below.

Not covered by this pass (remain UNVERIFIED): console errors,
320×568 and the wider viewport×theme matrix, full keyboard
journeys, screen-reader behaviour, synthetic-file
operations/downloads per studio, offline/SW lifecycle beyond the
toast above, reduced-motion/forced-colours. Next slice:
`docs/PHASE-A-QA-PLAN.md` (Round 66 status section) —
short-viewport (~845×403) dock verification first, then
320×568 dark/light, then keyboard journeys. (A01/V01/A07
discoverability was closed by the Round 65 re-QA above.)

## Evidence recorded 2026-12-19 (v1.1.1 live QA, CI, Round 64 static)

Evidence levels stay separate: live-browser functional PASSes below
are not screenshot-matrix, keyboard-walkthrough, console, or
screen-reader evidence. Ledger stays 20/100 (see
`docs/QUALITY-LEDGER.md` for the per-ID mapping and why).

### Live browser (functional, v1.1.1)
Observed PASS on the live site:
- Homepage hero, CTAs, header and Creative Command Dock (six
  studios); theme toggle.
- Studio tool counts 12 / 15 / 12 / 12 / 12 / 12 = 75.
- All Tools: 75 cards, search and filter.
- Publishing Passport: heading present, project creation works.
  Checklist rendered literal `[object HTMLDivElement],...` when
  first found; fixed and re-verified PASS after the
  service-worker update.
- V11 Video Size Estimator recalculation.
- Ctrl+K command center opens and filters; first-Escape-closes
  fix re-verified PASS.
- Dock-overlap fix PASS; route scroll PASS; header PASS at
  1920px.

Defect found live, fix **not yet live-reverified at that time**:
- SW update toast buttons wrapped letter-by-letter ("Later"
  stacked). Fixed locally in Round 61 (`.toast` layout,
  `tests/round61-toast.test.mjs`). Superseded: Round 64 live QA
  (section above) re-verified the toast PASS in production.

Not covered by this pass (remain UNVERIFIED): console errors
(not directly read — no devtools in that browser view; no
clean-console claim), mobile 320px layouts, full dark/light
matrix, full keyboard journeys, screen-reader behaviour,
synthetic-file operations/downloads per studio, offline/SW
lifecycle beyond the update above, reduced-motion/forced-colours.

### Deployment (asset level) + CI
- Icon/OG PNGs (`og.png` etc.) HTTP 200 at exact expected sizes
  on https://tahdaikhhui.github.io/Finalora/ — serving proof,
  not rendered proof.
- CI run #3 GREEN: 1624/1624 tests. Compliance sweep
  79 Done / 8 Partial / 0 Missing (`docs/COMPLIANCE.md`).

### Automated (Round 64 static, local)
- `tests/round64-qa-static.test.mjs` (12 tests): viewport meta
  (zoom allowed), 320px CSS guards (≤380px breakpoint, no fixed
  width >320px, dock flex/ellipsis/clearance, header
  breakpoints), dark/light token completeness + numeric contrast
  of core text/status/focus pairs, three-state theme accessible
  name, skip link, focus-visible variants, dock roving-tabindex/
  arrow/Home/End/type-ahead hooks, command dialog labels +
  Escape hook. Static analysis only — it does not verify the
  rendered 320px layout, either theme visually, or any keyboard
  journey; those are the next Phase A slice
  (`docs/PHASE-A-QA-PLAN.md`).

## Evidence recorded 2026-12-18

### Deployment (asset level)
- Repository public, GitHub Pages serving `main`/root, commit `c6c6f7de`.
- `https://tahdaikhhui.github.io/Finalora/` homepage HTTP 200, and all studio/tool assets checked returned HTTP 200 (CSS, `app.js`, registry, six tool modules, `passport.js`, logo, manifest, robots, sitemap, 404).
- This proves the files are served. It does not prove rendered layout, interaction, or file processing.

### Live browser (functional, v1.0.0)
Observed working on the live site:
- Homepage renders; both primary calls to action work.
- Creative Command Dock navigation reaches all six studios with tool counts 12 / 15 / 12 / 12 / 12 / 12 = 75.
- All Tools page: search, filters and tool cards work.
- Publishing Passport page loads.
- Theme toggle works in both directions.
- Ctrl+K command center opens, filters, and closes with Escape.
- V11 Video Size Estimator live recalculation is correct.

Defects found live (being fixed in Round 2, **pending re-inspection** — not yet verified fixed):
- Fixed dock overlaps content/footer.
- Large blank area (~1/3 viewport) on tool and Passport pages.
- Passport page had no visible page heading (Round-2 rendering adds H1 + introduction; unverified until re-inspected).
- Tool-load flash.
- Hero missing Document/Delivery studios; CAPTIONS label overlap.
- Workflow date wrapping; theme glyph clipped.

Console errors were **not observable** in that browser view, so no claim is made that the console is clean. Network/local-only behaviour, downloads, synthetic-file processing per studio, keyboard walkthrough, mobile layouts and reduced motion were not covered by this pass and remain UNVERIFIED.

### Automated (Node, Round 2)
- `node --test 'tests/*.test.mjs'` — pure logic, expanded edge cases, Publishing Passport integrity/import/export, and registry/handler integrity (75 unique IDs, every ID has exactly one handler, by import and static scan). Exact pass count is reported with each run; see `TESTING.md` for suite contents and limits.
- `node --check` on `js/passport.js` and the full JS tree.

### Round 10 (automated evidence, unreleased)
- 283/283 Node tests; `node --check` clean on all JS; local serve + curl 200 (shell, CSS, app, v10-plan, video tool, og.png/og.svg, manifest, 404); placeholder grep clean.
- V10 Phase B preparation: fallback-ladder decision logic + lazy-load copy unit-tested across capability matrices; no engine vendored, no WebCodecs export exists or is claimed; panel rendering UNVERIFIED in browser.
- Accessibility: static template audit (headings, landmarks, skip link, dialog/focus paths, label association across all 75 tools — zero unlabelled controls) with fixes and regression tests. Screen-reader/AT behaviour UNVERIFIED.
- Design pass 9 contrast numeric only (worst touched 4.57:1); rendered result UNVERIFIED.

### Round 7 (automated evidence, unreleased)
- 180/180 Node tests; `node --check` clean on all JS; local serve + curl 200 (shell, CSS, app, registry, i18n, passport, tool module, perf doc, 404/robots/sitemap/manifest); placeholder grep clean.
- Hostile audit pass 2: defects reproduced then fixed with regression tests across ui/app/store/pages, passport and all tool modules (see CHANGELOG Round 7). Browser behaviour of fixes UNVERIFIED.
- Performance: Passport lazy-loaded; homepage JS graph measured −49% raw / −47% gzip; per-route budgets in `PERFORMANCE-BUDGET.md`, test-enforced. No throttled-load or field measurement.
- i18n: 249 registry strings catalogue-resolved (455 keys), 75 IDs unchanged, en-only complete. Design pass 6 contrast 152 pairs, 0 failures, worst text 5.06:1; rendered result UNVERIFIED.

### Round 6 (automated evidence, unreleased)
- 135/135 Node tests; `node --check` clean on all JS; local serve + curl 200 on shell/new modules; grep clean (no TODO/FIXME/lorem/coming-soon).
- Passport PDF: structure/xref/multi-page/status-colour/escaping tests + external pdfinfo/pdftotext/pdftoppm fixture validation. WinAnsi body charset limit documented; not browser-verified.
- i18n: 205-key catalogue completeness scan (zero missing/unused), only English complete; RTL CSS logical layout added, rendered RTL UNVERIFIED.
- Critical `el()` attribute bug found (dangling else dropped type/value/checked/disabled/aria/accept/href app-wide), fixed with regression test. All prior live-browser functional evidence predates this fix; control rendering must be re-inspected.
- Custom presets, D01/D02/D05/D10/D11, A01/A02/A10/V04/V12 deepening: unit/DOM-stub evidence only, browser file operations UNVERIFIED.

### Publishing Passport (Round 2, automated evidence)
Unit-tested: corrupt/hostile project normalisation; check-state invalidation on mutation; all-assets evaluation; missing facts never pass; manifest/report checks require a real export; imported check states discarded and imported records cannot pass until re-inspected; import caps and ID-collision handling; manifest v2 completeness; CSV formula-injection guard; printable-report HTML escaping. Browser behaviour of the rewritten Passport (IndexedDB persistence, inspection of real files, downloads) is UNVERIFIED until the Phase-A browser matrix runs.

| ID | Tool | Status | Formats | Limit | Test evidence | Limitations |
|---|---|---|---|---|---|---|
| V01 | Video Metadata Inspector | Implemented | MP4, WebM, MOV (browser-dependent) | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; pre-file metadata-removal panel + disclaimer, disabled button, live PASS 2026-12-19 (SW v48); browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V02 | Video Resolution Analyzer | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V03 | Aspect Ratio Checker | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V04 | Publishing Specification Checker | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V05 | Video Frame Extractor | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V06 | Video Frame Thumbnail Exporter | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V07 | Video Contact Sheet Generator | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V08 | Video Safe Zone Visualizer | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V09 | Video Bitrate Estimator | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V10 | Video Segment Exporter | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| V11 | Video Size Estimator | Implemented | No file needed (optional video) | 500 MB | Registry + handler tests; pure-logic tests; live-browser recalculation verified 2026-12-18, re-verified 2026-12-19 (no file operation involved) | Codec/fps not exposed; decode depends on browser |
| V12 | Video Technical Report | Implemented | MP4, WebM, MOV | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec/fps not exposed; decode depends on browser |
| I01 | Image Compressor | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF (where supported) | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I02 | Image Format Converter | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF (where supported) | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I03 | Image Resizer | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF (where supported) | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I04 | Precision Image Cropper | Implemented | PNG, JPEG, WebP, GIF, BMP, AVIF (where supported) | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I05 | Batch Image Processor | Implemented | PNG, JPEG, WebP, GIF, BMP | 25 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I06 | Thumbnail Preview Simulator | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I07 | Thumbnail Technical Analyzer | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I08 | Image Metadata Inspector | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I09 | Image Metadata Remover | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I10 | Image Color Palette Extractor | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I11 | Image Comparison Studio | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I12 | Image Rotation and Flip | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I13 | Watermark Studio | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I14 | Image Contact Sheet | Implemented | PNG, JPEG, WebP | 25 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| I15 | Image File Size Estimator | Implemented | PNG, JPEG, WebP | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Encoder support varies (WebP/AVIF); animation → still |
| A01 | Audio Metadata Inspector | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; pre-file metadata-removal panel + disclaimer, disabled button, live PASS 2026-12-19 (SW v48); browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A02 | Audio Waveform Visualizer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A03 | Audio Peak Analyzer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A04 | Audio Clipping Detector | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A05 | Silence Detector | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A06 | Audio Channel Analyzer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A07 | Audio Normalization | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; pre-file mode selector, exactly 3 modes disabled, live PASS 2026-12-19 (SW v48); browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A08 | Audio Trimmer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A09 | Audio Fade Studio | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A10 | Audio Format Converter | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; decoded-signal analysis only |
| A11 | Loudness Analyzer | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; BS.1770 integrated LUFS on decoded signal, not a certified meter; sample peak, not true-peak |
| A12 | Audio Quality Report | Implemented | MP3, WAV, OGG, M4A, FLAC* | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Codec tags not exposed; BS.1770 integrated LUFS on decoded signal, not a certified meter; sample peak, not true-peak |
| C01 | SRT Validator | Implemented | .srt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C02 | WebVTT Validator | Implemented | .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C03 | Subtitle Format Converter | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C04 | Subtitle Time Shifter | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C05 | Subtitle Reading-Speed Analyzer | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C06 | Subtitle Line-Length Checker | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C07 | Subtitle Overlap Detector | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C08 | Subtitle Text Extractor | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C09 | Subtitle Editor | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten. Round 35: optional on-device Translator/Language Detector panel (guarded, confirm-before-pack-download, timings preserved, undo; decision-logic tests `tests/round35-translate.test.mjs`, real-browser translation UNVERIFIED, absent-API state explained, no cloud fallback) |
| C10 | Subtitle Repair Assistant | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C11 | Subtitle Merger | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| C12 | Subtitle Quality Report | Implemented | .srt, .vtt | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Structure/timing only; meaning never rewritten |
| D01 | PDF Metadata Inspector | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D02 | PDF Merge | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D03 | PDF Split | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D04 | PDF Page Extractor | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D05 | PDF Page Organizer | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D06 | Image to PDF | Implemented | PNG, JPEG | 50 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Images embedded as-is; no OCR; lazy-loads vendored same-origin library code |
| D07 | PDF Page Preview | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D08 | PDF Page to Image | Implemented | .pdf | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Lazy-loads vendored same-origin library code; encrypted/signed PDF unsupported |
| D09 | Text Statistics Analyzer | Implemented | .txt, .md or paste | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Text statistics only; reading-time rates are conventions, not measurements |
| D10 | Document Publishing Checklist | Implemented | Any files | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Checklist records user confirmation; it cannot verify document contents |
| D11 | Document Inventory | Implemented | Any files | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Inventory records facts/hashes; contents are not stored |
| D12 | Document Technical Report | Implemented | .pdf, .txt | 100 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Report summarises recorded facts; PDF parsing lazy-loads vendored same-origin library code |
| E01 | Batch File Renamer | Implemented | Any files | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E02 | SEO-Friendly Filename Generator | Implemented | Any files or text | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E03 | Duplicate File Detector | Implemented | Any files | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E04 | SHA-256 File Hash Generator | Implemented | Any files | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E05 | File Integrity Verifier | Implemented | Any file | 500 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E06 | File Inventory Generator | Implemented | Any files | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E07 | Project Manifest Generator | Implemented | Any files | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E08 | ZIP Package Creator | Implemented | Any files | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Deflate when measurably smaller (CompressionStream), else store; hashes ≠ ownership proof |
| E09 | Copyright Source Register | Implemented | Form + register JSON import | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E10 | Version Comparison | Implemented | .json manifests | 10 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E11 | Professional Delivery Checklist | Implemented | Form | 5 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |
| E12 | Client Delivery Report | Implemented | Any files + form | 200 MB | Registry + handler-integrity tests; pure-logic tests where applicable; browser file operation UNVERIFIED | Store-only ZIP; hashes ≠ ownership proof |


Malformed/empty/oversized handling: shared validators reject empty and over-limit files with explanations; decoders surface browser errors; caption/PDF parsers report structural problems. Each remains to be exercised in a real browser matrix (Roadmap Phase A) before release claims beyond those recorded above.

Round-2 changes are unreleased local work.Round-3 automated evidence (local, unreleased): 50/50 Node tests pass — 10 BS.1770 loudness vectors (integrated -22.993 LUFS for stereo 1 kHz -23 dBFS; +0.007 at 0 dBFS; gating, mono/stereo 3.010 LU, silence, sample rates 22.05-96 kHz), 12 capability-detection tests (fake-env true/false/unknown honesty, no fake WebCodecs button static scan), 75-handler integrity intact. Design pass 2 contrast: 179 pairs script-checked, 0 failures. None of Round 3 is browser-verified yet.

Round-2 changes are unreleased local work. Nothing in the matrix above should be read as verifying Round-2 code in a browser until the live site is redeployed and re-inspected.

Round-4 automated evidence (local, unreleased): 86/86 Node tests pass — 27 batch-engine tests (message validation, progress aggregation, cancel lifecycle incl. grace-terminate/respawn, fallback decision matrix, hash-session guards, caption summary identity, image-loop guards, fake-worker protocol, and the real `js/worker.js` run in-process under a stubbed `self`), 6 OPFS snapshot tests against a fake directory handle (pruning, corruption, foreign-name rejection), 3 overlap-resolution tests (text/starts untouched, unresolved honesty). Design pass 3 contrast: 206 pairs script-checked, 0 failures, worst body text 5.07:1. CSS consolidation equivalence is reasoned, not screenshot-verified. Worker engagement, OPFS behaviour and all Round-4 UI remain UNVERIFIED in a real browser until Phase A.

Round-5 automated evidence (local, unreleased): 102/102 Node tests pass — 8 worker zip/audio tests (protocol validation incl. malformed messages, `buildZipBlob` byte-identical to the synchronous writer, zip worker/fallback/clone-failure/guard/cancel, audio analysis deep-equal vs direct primitives incl. silent −∞, PCM copy/transfer, oversized-audio labelled fallback), 8 round-5 tool tests (alpha stats, target-size quality search incl. unreachable-target honesty, centre-crop geometry, thumbnail facts, deflate method-8 archive inflated back to the original bytes, store-only labelling without CompressionStream). Design pass 4 contrast: 92 pairs script-checked, 0 failures, worst body text 6.42:1 (no new colours introduced). Research refresh is documentary. Worker ZIP/audio engagement, CompressionStream behaviour and all Round-5 UI remain UNVERIFIED in a real browser until Phase A; quality-ledger score unchanged at 20/100 verified.
