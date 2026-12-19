# Finalora master-requirements sweep — Round 38, re-swept Round 57

> **Round 57 update (supersedes the headline below): 79 Done /
> 8 Partial / 0 Missing after same-round coordinator re-sync of the
> stale in-app copy (see closure note at end of Round 57 section);
> the re-sweep itself first found 76 Done /
> 11 Partial / 0 Missing of 87.** Three Done rows were downgraded
> for stale in-app copy (Changelog, Help, Open-source); no
> Round-38 Partial closed. Full Round-57 section at the end of
> this file. The Round-38 text below is kept as the historical
> record, not edited to pretend it said otherwise.

Local only, no push, no browser. Live site remains v1.0.0 at
`c6c6f7de`; Rounds 2–38 are local/unreleased. This sweep re-checked
every row of `docs/COMPLIANCE.md` against code/files on disk and
reconstructed the wider 48-section master directive from COMPLIANCE,
`README.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `SECURITY.md`,
`DEPLOYMENT.md`, `TESTING.md`, `docs/DESIGN.md`,
`docs/PERFORMANCE-BUDGET.md` and `docs/QUALITY-LEDGER.md`. Other
Round-38 workers were concurrently editing code/CSS, so byte counts
below are a labelled snapshot, not a frozen-tree claim.

## Method

1. Parsed all compliance table rows programmatically; verified the
   arithmetic (rows = Done + Partial + Missing).
2. For each row, grepped/read the cited file + symbol/route/test on
   disk (e.g. `homePage`/`studioCard` in `js/pages.js`,
   `commandCatalog` + Ctrl/Cmd+K in `js/app.js`, `renderPassport`,
   `PASSPORT_LIMITATIONS`, `runChecks(..., onlyCheckId)`,
   `exportBaseName` in `js/passport.js`, `indexedDB` in
   `js/store.js`, OPFS in `js/lib/opfs-backup.js`, presets in
   `js/lib/presets.js`, complete-locale gate + `Intl.PluralRules` +
   `applyLocale` in `js/lib/i18n.js`, `[dir="rtl"]` guards,
   `preserve-3d`/perspective, `prefers-reduced-motion`,
   `forced-colors` in `css/styles.css`, CSP in `index.html`,
   `SW_VERSION` in `sw.js`).
3. Ran registry/handler integrity tests (75 ids ↔ 75 handlers) and
   the Round-15 compliance suite; scanned shipped `index.html`,
   `404.html`, `js/**`, `css/styles.css`, `sw.js` for
   placeholder/demo/fake/mock/lorem/coming-soon/TODO/FIXME/
   testimonial and fabricated-stat patterns; statically counted
   button creation vs click-handler wiring per module.
4. Measured homepage/lazy gzip with the same static-graph method as
   `tests/round7-design-i18n.test.mjs` (per-file gzip-9, dynamic
   `import()` excluded from the homepage graph).

## Headline result

- Before Round 38: **79 Done / 8 Partial / 0 Missing of 87**.
- After Round 38: **79 Done / 8 Partial / 0 Missing of 87** (sweep
  briefly found 77/10; the two stale-copy downgrades were fixed and
  restored the same round — see Closed-in-Round-38 below).
- Two Done claims were **downgraded honestly** (stale in-app copy,
  evidence in COMPLIANCE §12): Changelog page ("Rounds 2–14" vs
  `CHANGELOG.md` Rounds 2–37) and Roadmap page (Phases A–G only;
  `ROADMAP.md` Phase H missing in-app; Phase G copy still claims
  extraction remains). No other Done row lacked on-disk evidence.
- Scope correction: COMPLIANCE covers directive **§§11–23 only** —
  it was never the full 48 sections. The rest is verdicted below;
  those sections are **not** folded into the 87 count.

## Per-section verdicts (reconstructed directive)

| Directive area | Verdict | Evidence / honest limit |
|---|---|---|
| Identity: Finalora, "Create. Refine. Deliver." | Done | `README.md`, `index.html` JSON-LD, manifest; no ratings/users claimed |
| Privacy-first, browser-local, no account/uploads/tracking | Done (code) | No external origins in CSP (`connect-src 'self'`); vendored same-origin pdf-lib/pdf.js; local-only proof still needs Phase A network inspection in a real browser |
| 6 studios, 75 tools (V/I/A/C/D/E) | Done with 3 studio Partials | Registry↔handler test passes; see Partial dispositions 3–5 |
| Publishing Passport | Done | §19 rows all evidenced in `js/passport.js`; records-only, no acceptance guarantee |
| Workspace/projects, IndexedDB, backup/OPFS | Done | `js/store.js`, `js/lib/opfs-backup.js`, backup-v3 folders/tags, delete-undo |
| Command center + Creative Command Dock | Done | Ctrl/Cmd+K, synonyms, roving tabindex dock (`js/app.js`) |
| Presets (8 workflows + custom) | Done | `js/lib/presets.js`, E11 custom presets, provenance in exports |
| i18n architecture | Partial | Extraction complete, architecture done; no second locale (dispositions 6, 8) |
| Spatial Precision design, hero, all pages | Partial | CSS-3D hero by design (disposition 1); Changelog/Roadmap copy stale (9, 10); rendered excellence unverified (ledger) |
| Security / threat model | Done (documented + tested) | `SECURITY.md`, meta-CSP limits stated (no `frame-ancestors` on Pages), security/fuzz suites; vendored libs hash-pinned |
| Performance budgets | Done (static) | Snapshot below; all guards pass on disk at sweep time except a concurrent-worker's catalogue-key pin (see Limitations) |
| WCAG 2.2 AA target | Partial | Target + static audits/contrast pairs; screen-reader passes unverified (disposition 2) |
| GitHub Pages main/root, public repo | Done (config) / Partial (release) | `.nojekyll`, relative URLs, hash routing; v1.1 unreleased, 5 PNGs + CI workflow need manual morning-push steps (`DEPLOYMENT.md`) |
| Docs set | Done with stale-copy Partials | README/ARCHITECTURE/SECURITY/PRIVACY/DEPLOYMENT/TESTING/ROADMAP/CHANGELOG + `docs/*`; in-app long-form lags (9, 10) |
| CI | Partial | `.github/workflows/ci.yml` exists locally, **not pushed/active** (workflows permission); no green run claimed |
| 100/100 evidence protocol (V3) | Honest 20/100 | `docs/QUALITY-LEDGER.md`: 20 verified, 16 not verified, 0 failed; no score inflation |
| No fake/demo/testimonials/stats | Done | Scan results below |
| Honest limitations | Done | README known-limitations, in-tool limits, Passport limitations, Roadmap limits |
| Licence / commercial editions | Partial (owner decision) | No repo licence chosen (default copyright, stated); paid editions unvalidated, not stubbed/faked |

## Partial dispositions (10 — none closed on aspiration)

### Partial 1 — §11 Interactive 3D hero with fallback
Blocker: deliberate design decision, not missing work. CSS-3D layered
scene + pointer tilt (hover-capable, motion-allowed only), static
fallback, `aria-hidden`; no WebGL (Roadmap Phase F: only with
measured evidence). Closes only if: owner accepts CSS-3D as meeting
"interactive 3D" (then reword the row), or a lazy opt-in WebGL hero
passes load/frame/battery budgets with equal-content fallback.
Sequencing: owner decision any round; WebGL only after Phase A.

### Partial 2 — §12 Accessibility (WCAG 2.2 AA target)
Blocker: browser/assistive-tech evidence. Static label/contrast/
focus audits exist; screen-reader passes across all 75 tools are
unverified and the Accessibility page says so. Closes when: Phase A
keyboard + screen-reader (NVDA/VoiceOver class) walkthroughs at one
deployed revision are recorded in `docs/VERIFICATION.md`, defects
fixed or listed as known gaps. Sequencing: Round 39+ Phase A,
after morning push.

### Partial 3 — §13 Video Lab V01–V12
Blocker: browser API limits + unvendored engine. Codec/frame-rate
not exposed (never guessed); V05 declared-frame-rate stepping, not
frame-accurate; V10 MediaRecorder real-time (usually WebM, 10-min
cap); WebCodecs MP4 prepared (capability probe, `js/lib/v10-plan.js`,
disabled-with-reason affordance) but Mediabunny not vendored.
Closes when: Roadmap Phase B done-when met (real WebCodecs MP4 in
≥1 Chromium browser, clean fallback, engine named in UI) — plus
Phase A synthetic-file verification. Sequencing: after Phase A;
vendoring is an owner-visible size/licence decision (~199 KB gz).

### Partial 4 — §15 Audio Lab A01–A12
Blocker: browser API limits. A11 real BS.1770, not certified;
A03 sample peak, not true-peak; A05 detects, does not remove,
silence; fixes export WAV only (no MP3/AAC encoder in standard
browser APIs, none offered). Closes only if: a licence-clean
encoder is vendored with size/privacy disclosure, or the directive
row is reworded to the browser-possible scope by the owner.
Sequencing: owner scope decision; do not fake MP3.

### Partial 5 — §17 Document Lab D01–D12
Blocker: scope/security decision. Encrypted/password/signed PDFs
refused; no OCR/redaction/in-PDF text editing; D01 info-dictionary
only (XMP not rewritten); D06 PNG/JPEG, EXIF orientation not
applied. Closes only per-feature with real implementations +
browser evidence (OCR especially is a large download/accuracy
commitment on slow connections). Sequencing: owner prioritisation;
refusals stay honest meanwhile.

### Partial 6 — §23 Complete English / second locale
Blocker: translation labour. Extraction complete (shell 543 keys at Round 48 (520 at sweep time)
sweep snapshot + lazy studio/Passport/long-form catalogues,
referenced==catalogue test-proven); exports/CSV headers/filenames/
preset check labels remain English, stated. **No second locale
exists — extraction is not translation.** Closes when: one locale
(bn readiness measured in `docs/I18N-BN-READINESS.md`, ~3.4k keys)
is fully translated, registered behind the complete-locale gate,
studio namespaces wired, and rendered-verified. Sequencing:
multi-round labour after Phase A; never ship a partial locale.

### Partial 7 — §23 Unicode filenames
Blocker: format limits + one small code decision. Passport export
names preserve non-Latin scripts (`exportBaseName`); still: E02 slug
tools strip non-Latin by design, PDF core font transliterates
outside WinAnsi (stated in the PDF), CSV has no BOM. Closes when:
CSV BOM decision implemented in `js/ui.js` `downloadText` (owner of
that file), PDF font embedding accepted at its size cost or the
transliteration limit accepted by owner, slug behaviour accepted
as by-design. Sequencing: BOM is a Round-39 small item.

### Partial 8 — §23 RTL readiness
Blocker: no complete RTL locale to verify against. `lang/dir`
plumbing, logical CSS properties, `[dir="rtl"]` guards, mirrored
dock arrows are test-locked statically; hero composition and bidi
user-content slots unguarded; rendered RTL unverified. Closes when:
a complete RTL locale ships (depends on Partial 6 labour) and is
screenshot/keyboard verified. Sequencing: after Partial 6.

### Closed in Round 38 — §12 Changelog page (sweep downgrade, fixed same round)
Blocker: stale copy only. `longform.changelog.v110Unreleased.item1`
says "Rounds 2–14"; `CHANGELOG.md` is at Rounds 2–37. Closes when:
`js/lib/i18n-longform.js` copy re-synced (round range + headline
features) by its owner, with the Round-15 changelog test extended
to pin the range. Sequencing: Round 39, first batch — cheapest
closure on this list. **Closed Round 38 integration:** copy now
reads Rounds 2–38 with GB-streaming headline; row restored Done.

### Closed in Round 38 — §12 Roadmap page (sweep downgrade, fixed same round)
Blocker: stale copy only. In-app page lacks Phase H (caption
translation / Web Install / JPEG XL, Rounds 34–36) and Phase G copy
still says extraction remains. Closes when: Phase H section +
Phase G status synced in `js/lib/i18n-longform.js` /
`js/pages-longform.js`, ideally with Help/Open-source long-form
refresh in the same pass. Sequencing: Round 39 with Partial 9.
**Closed Round 38 integration:** Phase H section added, intro
Phases A–H, Phase G extraction-complete; row restored Done.

## No-fake/demo scan (shipped code)

Scanned `index.html`, `404.html`, `js/**`, `css/styles.css`, `sw.js`
(vendor excluded — third-party library code):

- TODO/FIXME: **0**. Lorem: **0**. "Coming soon": **0**.
  Testimonial: **0**. Demo: **0**. Mock: **0**.
- "Fake": 10 hits, all honesty negations or testability comments
  ("never a fake number/save/export/translation", "no fake locale
  ships", fake window/handle in Node-testable code) — no fake
  feature or claim.
- "Placeholder": 43 hits, all legitimate — input `placeholder`
  attributes/i18n keys, `{placeholder}` interpolation terminology,
  "no placeholder translation" comments, PDF `?` substitution
  disclosed in-code. No placeholder page/content.
- Fabricated stats: none found. Only real registry counts (75
  tools, six studios); JSON-LD claims no ratings/reviews/users;
  "Popular starting points" explicitly curated, no tracking.
  No percentage/faster/users marketing claims in home/long-form copy.
- Disabled affordances: all state-driven (busy/cancel/boundary
  move buttons, language select while English-only) except V10's
  future-engine button, which is disabled **with its reason shown**
  ("not yet vendored") beside the working MediaRecorder export —
  honest, not a dead demo button.

## Tool-output verification summary

- `tests/registry-handlers.test.mjs`: 75 unique registry ids, each
  with exactly one function handler, static scan agrees with
  imports — passes.
- Download/output wiring: 180 `downloadBlob`/`downloadText`/
  `createObjectURL` references across tools/Passport/UI; every
  studio module has real report/export paths (analysis modules per
  tool group, deepened Rounds 28–37 with derived-not-trusted facts
  and hostile-input downgrades).
- Buttons vs click handlers (static count): audio 29/31, caption
  42/43, delivery 74/75, document 48/48, image 36/36, video 30/29
  (the +1 is V10's explained disabled button), passport 33/33,
  pages 5/5, app 8/12. No unexplained dead button found statically.
- Every hash route renders a real page function (`js/app.js`
  router: home/workspace/tools/studios/passport/projects/
  favorites/recent/settings + 8 long-form pages + not-found).
- Limit: static wiring ≠ rendered behaviour. Downloads, decoding
  and IndexedDB in a real browser remain Phase A evidence.

## 3D UI/UX status vs budgets (snapshot, concurrent workers active)

Design: Spatial Precision (porcelain/graphite, per-studio material
identities, Creative Command Dock, CSS-3D hero) — code-complete,
contrast-pair tested statically, **rendered excellence unverified**
(no screenshots of Rounds 2+; ledger unchanged). Measured at sweep
time (per-file gzip-9, static-graph method):

| Budget | Limit (gz) | Snapshot | Margin |
|---|---:|---:|---:|
| Homepage total | 72,000 | 67,163 | 4,837 |
| Homepage JS | 54,000 | 50,310 | 3,690 |
| css/styles.css | 14,500 (13,200 guard in design tests) | 12,896 | 304 vs guard |
| Studio lazy extras | 55,000 each | 29,788–39,670 | ≥15,330 |

CSS margin vs the 13,200 guard remains the thinnest (~300 gz);
further 3D/design passes must consolidate first or take an explicit
owner budget decision — never raise silently. Homepage/lazy
margins are healthy. Numbers will drift with concurrent Round-38
workers A/B; re-measure on the frozen tree before push.

## V3 ledger honesty note

Full-Stack Website Architect V3 requires verified 100/100 (twenty
5-point checks, evidence at one revision) plus release gates before
any excellence/production claim. Current ledger: **20/100 verified,
16 checks not verified, 0 failed** (`docs/QUALITY-LEDGER.md`).
Rounds 2–38 added documentary/static evidence only; that does not
raise the score. Nothing in this sweep changes the ledger, and
Finalora must not be described as 100/100, excellent, or
browser-verified for Rounds 2+ until Phase A rendered evidence
exists. Production promotion stays blocked; morning push is a
deployment step, not an excellence claim.

## Round-39 prioritised closure plan

1. **Long-form copy re-sync** (closes Partials 9+10): Changelog
   round range, Roadmap Phase H + Phase G status, Help/Open-source
   refresh for translation/install/JXL + newer docs. Owner:
   `js/lib/i18n-longform.js` (+ `js/pages-longform.js` if a Phase H
   section is added). Extend tests to pin round range/phase list.
2. **CSV BOM decision** (Partial 7 slice): implement or explicitly
   reject in `js/ui.js` `downloadText`, stated in Help/exports.
3. **Morning push + Phase A browser QA** (closes/advances
   Partials 1–3, 6-rendering, CI): push frozen tree (5 PNGs +
   `ci.yml` manual), verify live, screenshot/keyboard/screen-reader
   matrix per `docs/PHASE-A-QA-PLAN.md`, record evidence, re-score
   ledger only from rendered evidence at that revision.
4. **Owner scope decisions**: CSS-3D hero acceptance (Partial 1),
   audio/document scope rewording vs encoder/OCR investment
   (Partials 4–5), repo licence, Mediabunny vendoring (Partial 3).
5. **bn translation** (Partials 6+8): the long pole — ~3.4k keys,
   completeness gate, namespace wiring, rendered + RTL verification
   (RTL needs an RTL locale, separate from bn).
6. Keep CSS margin ≥300 gz vs 13,200 guard; consolidate before any
   new design pass.

## Limitations of this sweep

- Node/static only; no browser, no screenshots, no downloads
  executed. Rendered behaviour of Rounds 2+ is unverified.
- Concurrent Round-38 workers (A: store/passport/pages/app/ui/
  image/i18n; B: CSS; C: analysis) were editing during the sweep:
  one pre-existing pin (`tests/round7-design-i18n.test.mjs`
  catalogue count 517 vs 520 on disk) failed at sweep time due to
  in-flight i18n changes — flagged here, owned by worker A /
  coordinator integration, not fixed from this workstream.
- Button/output verification is static counting + handler tests,
  not per-button execution.
- The 48-section reconstruction is from repo documents, not the
  original directive text (not in the repo); section boundaries
  outside §§11–23 are therefore thematic, and verdicts there are
  not folded into the 87-row count.

## Round 57 re-sweep (workstream A)

Local only, no push, no browser. Live v1.0.0 at `c6c6f7de`;
Rounds 2–56 local/unreleased. Owned files only:
`docs/COMPLIANCE.md`, this file, `tests/round57-compliance.test.mjs`.
Other workers concurrently own css/tools, so byte counts are a
labelled snapshot.

### Method

Parsed all 87 COMPLIANCE table rows programmatically (arithmetic
verified); grepped/read cited symbols/files on disk (`homePage`,
`studioCard`, `workspacePage`, `renderPassport`,
`PASSPORT_LIMITATIONS`, `runChecks`, `exportBaseName`,
`commandCatalog`/`createCommandCenter`, presets, complete-locale
gate); imported registry/presets/i18n/command-center in Node
(75 tools, 6 studios 12/15/12/12/12/12, 22 routes, 8 presets,
command catalogue 100 entries/75 tools, shell catalogue 549 keys,
`LOCALES` = `en` only); counted every i18n catalogue; scanned
shipped `index.html`/`404.html`/`js/**`/`css/`/`sw.js` (vendor
excluded) for TODO/FIXME/lorem/coming-soon/testimonial (0 hits);
checked each Partial for closing evidence (WebGL, Mediabunny/
VideoEncoder export, MP3/AAC encoder, OCR, second locale, PDF
Unicode font, screen-reader record); measured homepage JS gzip
(static graph of `js/app.js`, per-file gzip-9).

### Headline result

- Before Round 57: **79 Done / 8 Partial / 0 Missing of 87**.
- After Round 57: **76 Done / 11 Partial / 0 Missing of 87**.
- **No Partial closed.** All eight Round-38 Partials keep their
  exact blockers (dispositions 1–8 above, with two factual
  updates: Partial 6 inventory is now 3,498 keys total / 549
  shell, not ~3.4k/543; Partial 7's CSV-BOM slice was implemented
  Round 39 in `js/ui.js` `downloadText` + Passport ZIP-internal
  CSVs — the remaining blockers are the PDF core-font
  transliteration limit and by-design slug stripping).
- **Three Done rows downgraded** for stale in-app copy in
  `js/lib/i18n-longform.js` (outside this workstream's ownership;
  coordinator re-sync restores them). Same standard Round 38
  applied to Changelog/Roadmap — copy that contradicts the code
  is not Done, however good the underlying feature is.

### Downgrades (evidence)

### Partial 9 — §12 Changelog page (Round-57 downgrade)
Blocker: stale copy only. In-app copy still summarises
   "Rounds 2–38"; `CHANGELOG.md` heading records Rounds 2–56.
   Headlines omit Phase H, shipped gigabyte streaming limits and
   the Round-56 lazy split. Closes on copy re-sync + a test
   pinning the round range.
### Partial 10 — §12 Help page (Round-57 downgrade)
Blocker: stale copy only. Limits body: "delivery 200 MB unless
   stated", "E01/E08 ZIPs: 200 MB in total" — registry says
   E01/E08 2048 MiB/file, `ZIP_PACKAGE_TOTAL_LIMIT_BYTES` = 2 GiB
   total guard, eight streaming tools at 8192 MiB (8 GiB:
   D11/E02/E03/E04/E05/E06/E07/E12). Delivery guide repeats
   "200 MB total limit" for E08. Audio + Passport guides call
   Passport loudness an RMS estimate, not BS.1770 LUFS —
   `js/passport.js` has measured BS.1770 since Round 16 (legacy
   RMS only as labelled fallback). Caption/Image guides omit
   Phase H (C09 translation, JPEG XL decode-only). Closes on
   Help copy re-sync to registry limits + BS.1770 + Phase H.
### Partial 11 — §12 Open-source page (Round-57 downgrade)
Blocker: stale copy only. Document list names 12 of 23
   repository documents; missing include `CHANGELOG.md`,
   `ROADMAP.md`, `docs/ASSETS.md`, `docs/LARGE-FILES.md`,
   `docs/PERFORMANCE-BUDGET.md`, this sweep,
   `docs/I18N-BN-READINESS.md`, `docs/PHASE-A-QA-PLAN.md`,
   `docs/RESEARCH-NEXT-PHASE.md`. Licence-status honesty intact.
   Closes when the list covers the current set (drafts labelled
   or deliberately omitted, stated).

Observation, not a downgrade: Privacy page does not mention
browser-managed Translator language-pack downloads for C09; its
"no third-party origin" sentence is scoped to Document Lab/
Passport library loading. Worth one line on the re-sync pass.

### Evidence refreshed (still Done)

- **Roadmap page re-verified Done:** Phases A–H is still the
  `ROADMAP.md` phase set; Phase H copy names caption translation,
  JPEG XL decode-only and Web Install accurately; Phase G
  extraction-complete/no-second-locale still true.
- **Phase H in code:** C09 translation (`js/lib/caption-translate.js`
  + lazy `caption-translate-ui.js`, confirm-before-download,
  absent-API state, machine-translation label); Web Install
  (`js/lib/install.js`, lazy from Settings in
  `js/pages-secondary.js`, button only with a real prompt/API);
  JPEG XL signature-verified decode-only (`sniffJxlSignature`,
  exports stay JPEG/PNG/WebP). §14/§16/Settings evidence updated.
- **Gigabyte limits:** registry `limitMB` 8192 ×8 tools, 2048
  E01/E08 + 2 GiB ZIP total guard; decode-bound caps unchanged.
  §17/§18 evidence updated. (Help copy contradicting this is
  downgrade 2, not a code gap.)
- **Round-56 lazy split:** `commandCatalog` moved
  `js/app.js` → `js/command-center.js` (dynamic import on first
  open, prefetch gated, honest loading/failure+Retry, not
  SW-precached, not modulepreloaded); favorites/recent/settings
  moved to `js/pages-secondary.js`. §12/§21 evidence updated;
  catalogue behaviour verified by import (100 entries, 75 tools,
  create-project/docs/theme/motion present).
- **Catalogue counts:** shell 549; caption 378, audio 325,
  delivery 379, video 377, image 377, document 353, passport 518,
  longform 242; **total 3,498** (COMPLIANCE previously cited
  extraction-time counts and 3,369; `docs/I18N-BN-READINESS.md`
  inventory is a Round-25/26 snapshot). §23 updated.
- **No-fake scan:** TODO/FIXME/lorem/coming-soon/testimonial 0 in
  shipped code (vendor excluded); only real counts (75/6).
- **Budgets (snapshot):** homepage JS 49,947 gz (margin 4,053 vs
  54,000; matches Round-56 measurement), homepage total 66,846 gz
  incl. `index.html` + `css/styles.css` 12,925 gz (CSS under
  concurrent ownership — re-measure on the frozen tree);
  command chunk 3,169 gz, secondary chunk 2,193 gz first-use.
- **Ledger unchanged:** honest 20/100, 16 not verified, 0 failed
  (`docs/QUALITY-LEDGER.md`). Nothing here is browser evidence;
  Rounds 2+ rendered behaviour remains unverified. No score
  inflation, no excellence claim.

### Round-57 closure plan (coordinator)

1. Re-sync `js/lib/i18n-longform.js`: Changelog range/headlines,
   Help limits/loudness/Phase H, Open-source document list,
   Privacy Translator-pack line. Pin range + limits in tests.
   Restores 79/8/0 if done completely — do not restore on a
   partial re-sync.
2. Everything else unchanged from the Round-39 plan above:
   morning push + Phase A browser QA is still the gate for
   Partials 1–3/6-rendering/CI and any ledger movement; owner
   decisions (CSS-3D hero, audio/document scope, licence,
   Mediabunny vendoring) and bn translation remain the long poles.

### Limitations of this re-sweep

- Node/static only; no browser, screenshots, downloads or
  screen-reader pass. Rendered behaviour of Rounds 2+ unverified.
- Concurrent workers owned css/tools during the sweep; CSS byte
  count is a snapshot and tool internals were verified at
  registry/handler/copy level, not re-audited line by line.
- Stale-copy downgrades judge the in-app summaries against
  `CHANGELOG.md`/`ROADMAP.md`/registry on disk at sweep time;
  if the coordinator re-syncs copy in the same round, the
  downgrade pins in `tests/round57-compliance.test.mjs` are
  designed to fail and force the docs + pins to be updated
  together.

### Round 57 closure (coordinator integration, same round)

The three stale-copy downgrades (Partials 9–11) were closed the same
round by re-syncing `js/lib/i18n-longform.js` (no new catalogue keys):
Changelog summary Rounds 2–57 with Phase H/gigabyte/lazy-split
headlines; Help limits registry-true (8 GiB streaming, E01/E08 2 GiB
ZIP32), Passport loudness BS.1770, Phase H in Caption/Image guides,
Passport admission/decode caps stated; Open-source list names all 23
documents; Privacy page now discloses browser Translator
language-pack downloads (confirm-first, no cloud fallback).
Compliance restored to **79 Done / 8 Partial / 0 Missing**; the 8
long-standing Partials keep their exact blockers. Copy currency is
pinned in `tests/round57-compliance.test.mjs` so it cannot silently
drift again.
