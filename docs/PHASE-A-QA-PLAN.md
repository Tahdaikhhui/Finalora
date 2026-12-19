# Phase A QA plan — visual/browser closure for v1.1.0

Roadmap Phase A (`ROADMAP.md`): close the gap between "deployed" and
"verified excellent". This plan turns that into concrete sessions a
solo maintainer plus an agent-driven browser can actually finish,
with evidence that feeds the 20-check quality ledger
(`docs/QUALITY-LEDGER.md`) at **one deployed revision**.

## Ground rules (read first)

- **One revision.** Every screenshot, recording and note names the
  deployed commit SHA it was taken against. Evidence from different
  SHAs never combines into a ledger score. If a fix ships mid-QA,
  affected sessions re-run against the new SHA and old evidence is
  marked superseded, not deleted.
- **Live site, not local.** Phase A runs against
  https://tahdaikhhui.github.io/Finalora/ after the morning push
  checklist (`DEPLOYMENT.md`) completes — PNGs uploaded, text push
  landed, CI workflow added manually and green, Pages verified.
  A local `python3 -m http.server` pass is a useful rehearsal
  (Session 0) but proves nothing about deployment, the service
  worker on the real origin, or social cards.
- **Synthetic files only.** Never QA with personal media. Fixtures
  (§3) are generated, tiny, and safe to screenshot and share.
- **Evidence over impressions.** A check passes only with captured
  evidence (§9). "Looked fine" is recorded as NOT VERIFIED.
- **Honest states are passes.** A tool that correctly reports
  "unsupported in this browser" with a reason passes that cell;
  a tool that guesses, hangs, or fails silently fails it.
- Numbers inherited from build rounds move every round — do not
  score against a stale baseline. Latest recorded live state
  (2026-12-19): SW v58 live (Round 75, per parent), tests
  1820/1820 per parent, compliance 79/8/0 (re-counted
  programmatically Round 76), ledger 20/100; the last CI
  figure recorded here is run #3 GREEN 1624/1624 at the
  Round 64 push (`c0b87de`, SW v47) — the 1820/1820 figure
  is the parent-reported Round 75 test count, not a CI run
  recorded here. QA records the frozen values (deployed
  SHA, SW version, test/CI counts) in Session 0 for the
  revision actually under test. Never score evidence against
  baseline numbers if the deployed SHA differs.

## Live-QA defect log (v1.1.0, head `0dd08bab`)

Browser QA of the live v1.1.0 found five defects. Round 60 fixes
each locally with regression tests (`tests/round60-live-qa.test.mjs`).
Re-inspection status as of the 2026-12-19 Round 65 live re-QA
(Round 66 status section below; SW v48 live, compliance
79/8/0 re-checked Round 66, ledger 20/100): items 1, 2 and 4
re-verified PASS live; item 3's Escape behaviour re-verified
PASS, its narrow-viewport footer half not yet; item 5 verified
at 1920px only, 845px/320px still owed. Item 6 (SW update
toast button wrap, fixed Round 61) is live-verified PASS
(Round 64, and single-line again in Round 65). Item 8
(A01/V01/A07 pre-file discoverability, found Round 64) is
**closed** by the Round 65 re-QA PASS. Item 7 (dock overlay
at 845×403, found Round 64) is **still pending**: the Round 65
re-QA browser could not be resized to ~845×403, so the shipped
compact-dock fix is neither confirmed nor re-observed — it is
the first item of the next slice.

1. Passport Publishing checklist rendered literal
   `[object HTMLDivElement],...` — `append(array)` stringification;
   rows now spread. Re-check: Passport project with checklist items.
2. Fixed Command Dock obscured scrolling/end-of-page content —
   `--ds` clearance 6.5rem → 7.75rem. Re-check: homepage sections
   and Passport intro scrolled to end, desktop + mobile widths.
3. Command center first Escape cleared the query instead of
   closing; footer clipped at narrow viewport — Escape closes;
   dialog flex column, results shrink/scroll. Re-check: Ctrl+K,
   type query, one Escape; narrow/short viewport footer visible.
4. Dock navigation retained scroll, headings under dock — route
   scroll instant, back/forward restore preserved, same-route
   dock tap scrolls top. Re-check: deep-scroll homepage, tap studio.
5. Header wrapped to two rows ~845px — slogan/Ctrl-K hide
   ≤1120px, chrome tightens ≤860px. Re-check: 845px and 320px.
6. SW update toast buttons wrapped letter-by-letter — fixed
   Round 61 (`.toast` layout). **Closed:** Round 64 live QA PASS,
   "Reload now" / "Later" single line, no letter wrap.
7. Dock overlays content at the 845×403 short viewport (Round 64
   live FAIL; homepage/dock PASS at 1920×959 in the same pass).
   Compact-dock fix shipped Round 65 (SW v48) but **NOT
   VERIFIED**: the Round 65 re-QA browser could not resize to
   ~845×403. Re-check first in the next slice: ~845×403,
   scrolled to bottom, footer/last control fully visible and
   clickable above the dock. Do not claim this fixed until
   that pass exists.
8. A01 / V01 / A07 feature panels not discoverable before a file
   is loaded (Round 64 live FAIL; E09 provenance honest copy PASS
   exact in the same pass). **Closed:** Round 65 live re-QA
   (SW v48) PASS — A01/V01 metadata-removal panels + honest
   disclaimer visible pre-file with disabled button; A07 mode
   selector visible pre-file, exactly 3 modes, disabled.

## Status update 2026-12-19 (Round 76; Round 75 live QA, SW v58)

Round 75 is live (SW v58, per parent; tests 1820/1820,
margin 252). Parent live QA reported **PASS**: toast
Later/Reload no loop, dock nav PASS — recorded exactly
as reported, no further per-item detail invented.
NOT VERIFIED / still pending: short-viewport ~845×403
dock, playground auto-load/hand-off per studio,
A01/V01/A07 file operations/downloads. Compliance
re-check Round 76: 79/8/0, unchanged, re-counted
programmatically. Ledger stays 20/100. Next slice:
playground auto-load per studio, short-viewport dock,
A01/V01/A07 operations, then 320×568 dark/light and
keyboard.

## Status update 2026-12-19 (Round 75; Round 74 live QA, SW v57)

Round 74 is live (SW v57, per parent; tests 1809/1809,
margin 255). Parent live QA reported **ALL PASS**; no
per-item breakdown was reported, so none is invented
here — the button focus-parity item QA-pending entering
this pass is covered only by that all-PASS report.
NOT VERIFIED / still pending: short-viewport ~845×403
dock, playground auto-load/hand-off per studio,
A01/V01/A07 file operations/downloads. Compliance
re-check Round 75: 79/8/0, unchanged, re-counted
programmatically. Ledger stays 20/100. Next slice:
playground auto-load per studio, short-viewport dock,
A01/V01/A07 operations, then 320×568 dark/light and
keyboard.

## Status update 2026-12-19 (Round 74; Round 73 live QA, SW v56)

Round 73 is live (SW v56, per parent; tests 1798/1798,
margin 258). Parent live QA reported **ALL PASS**; no
per-item breakdown was reported, so none is invented
here — the breadcrumb tray item QA-pending entering
this pass is covered only by that all-PASS report.
NOT VERIFIED / still pending: short-viewport ~845×403
dock, playground auto-load/hand-off per studio,
A01/V01/A07 file operations/downloads. Compliance
re-check Round 74: 79/8/0, unchanged, re-counted
programmatically. Ledger stays 20/100. Next slice:
playground auto-load per studio, short-viewport dock,
A01/V01/A07 operations, then 320×568 dark/light and
keyboard.

## Status update 2026-12-19 (Round 73; Round 72 live QA, SW v55)

Round 72 is live (SW v55, per parent; tests 1787/1787,
margin 260). Parent live QA all PASS: SW toast accepted,
homepage clean, Help in-content links readable pale
lavender/periwinkle (Round 71 FAIL fixed live), dock
clear of footer. NOT VERIFIED / still pending:
short-viewport ~845×403 dock, playground auto-load/
hand-off per studio, A01/V01/A07 file operations/
downloads. Compliance re-check Round 73: 79/8/0,
unchanged. Ledger stays 20/100. Next slice: playground
auto-load per studio, short-viewport dock, A01/V01/A07
operations, then 320×568 dark/light and keyboard.

## Status update 2026-12-19 (Round 72; Round 71 live QA, SW v54)

Round 71 is live (SW v54, per parent; tests 1774/1774,
margin 273). Parent live QA: SW toast PASS, homepage PASS,
dock clear of footer PASS. **FAIL:** Help in-content links
dark blue, low contrast (observed 'all 75 tools',
'Publishing Passport') — fix in Round 72 design pass 67,
**pending live re-verification** after push; do not mark
closed on local evidence. NOT VERIFIED / still pending:
short-viewport ~845×403 dock, playground auto-load/hand-off
per studio, A01/V01/A07 file operations/downloads.
Compliance re-check Round 72: 79/8/0, unchanged. Ledger
stays 20/100. Next slice: re-QA Help in-content links on
the Round 72 deployment first, then playground auto-load
per studio, short-viewport dock, A01/V01/A07 operations,
then 320×568 dark/light and keyboard journeys.

## Status update 2026-12-19 (Round 71; Round 70 live QA, SW v53)

Round 70 is live (SW v53, per parent; tests 1762/1762).
Parent live QA all PASS: SW toast accepted and gone,
homepage clean, footer links material colour not default
blue, dock clear of footer. NOT VERIFIED / still pending:
short-viewport ~845×403 dock, playground auto-load/hand-off
per studio, A01/V01/A07 file operations/downloads.
Compliance re-check Round 71: 79/8/0, unchanged. Ledger
stays 20/100. Next slice: playground auto-load per studio,
then short-viewport dock, then A01/V01/A07 operations,
then 320×568 dark/light and keyboard journeys.

## Status update 2026-12-19 (Round 70; Round 69 live QA, SW v52)

Round 69 is live (service worker v52, per parent; tests
1749/1749 per parent); parent live QA of that revision
reported all PASS: SW update toast, homepage, A01 pre-file
playground hint + metadata panel, dock clear of footer.
Recorded as reported — no further results are claimed. In
particular:

- The A01 PASS is pre-file copy/discoverability evidence
  only, and dock–footer clearance at the viewport observed
  does not close item 7.
- **Playground file auto-load / hand-off per studio is
  still NOT VERIFIED live** — hint visibility is not
  hand-off evidence.
- Item 7 (dock overlay at 845×403 short viewport) is
  **still pending / NOT VERIFIED**: the Round 69 pass did
  not cover that viewport.
- A01 / V01 / A07 **file operations and downloads remain
  UNVERIFIED** live; pre-file panel/hint PASSes are
  discoverability/copy evidence only. Session 4 synthetic
  journeys still owe these.
- Compliance re-check Round 70: table rows re-counted
  programmatically, 79 Done / 8 Partial / 0 Missing of 87,
  unchanged, same 8 partials. Ledger stays 20/100 — no
  check moves on spot-check evidence.
- Session 0 for the next pass must freeze the then-deployed
  SHA + SW version (v52 is the Round 69 baseline) before
  scoring anything.

### Next slice (Round 70, supersedes the Round 66 ordering below)

One sitting, live site, synthetic files only (§3),
deployed SHA + browser/version recorded first (§9 filing):

1. **Playground auto-load per studio** — for each of the
   six studios: choose a synthetic file in one tool,
   confirm it auto-loads in a same-studio tool, banner
   name/size/studio correct, Switch/Remove work, cap gate
   and studio isolation hold (a file chosen in one studio
   does not leak into another). Record pass/fail per
   studio; one studio passing does not verify the others.
2. **Short-viewport dock (item 7)** — in a browser/viewport
   that can actually be sized to ~845×403 (record the exact
   viewport achieved): homepage and one tool page, scrolled
   to bottom; dock compact, footer and last control fully
   visible and clickable above the dock, screenshot both.
   Closes item 7 only on PASS at that size; dock–footer
   clearance at a larger viewport does not close it.
3. **A01 / V01 / A07 file operations + downloads** —
   synthetic files (§3): A01/V01 metadata removal produces
   a downloadable output with metadata actually removed
   (verify outside the browser) and the honest disclaimer
   still shown; A07 each of the 3 modes produces a
   downloadable WAV whose re-inspection shows the stated
   effect. A download that merely starts is not a pass.
4. Then, if time remains in the sitting: 320×568
   dark/light (slice A/B below) and keyboard journeys
   (slice C below), unchanged.

Any FAIL is filed per §10 against the deployed SHA; ledger
IDs this slice can move only when complete and reviewed:
02, 03, 05 (partial evidence at 0 points until the §9
mapping for an ID is fully met). Nothing here alone raises
the 20/100 score.

## Status update 2026-12-19 (Round 69; Round 68 live QA, SW v51)

Round 68 is live (service worker v51); parent live QA of that
revision reported: A01 + I01 pre-file playground hint visible
verbatim PASS, SW update toast PASS, homepage clean PASS.
Recorded as reported — no further results are claimed. In
particular:

- The hint PASS closes the Round 67 pre-file wording gap for
  the two pages observed (A01, I01). It is copy/discoverability
  evidence only: **playground file auto-load per studio is
  still NOT VERIFIED live** — add to the next live pass, with
  synthetic files, one hand-off per studio (choose in one
  tool, confirm auto-load in a same-studio tool, banner
  name/size/studio, Switch/Remove, cap gate, studio isolation).
- Item 7 (dock overlay at 845×403 short viewport) is **still
  pending / NOT VERIFIED**: the Round 68 pass did not cover
  that viewport. It remains step 0 (first) of the next slice.
- A01 / V01 / A07 **file operations and downloads remain
  UNVERIFIED** live; pre-file panel/hint PASSes are
  discoverability/copy evidence only. Session 4 synthetic
  journeys still owe these.
- Compliance re-check Round 69: table rows re-counted
  programmatically, 79 Done / 8 Partial / 0 Missing of 87,
  unchanged, same 8 partials. Ledger stays 20/100 — no check
  moves on spot-check evidence.
- Session 0 for the next pass must freeze the then-deployed
  SHA + SW version (v51 is the Round 68 baseline; Round 69
  will supersede it once pushed) before scoring anything.

## Status update 2026-12-19 (Round 67; Round 66 live QA, SW v49)

Round 66 is live (service worker v49 pushed); parent live QA
of that revision reported: SW update toast PASS, homepage
PASS, eyebrow plaque PASS, dock–footer clearance PASS, A07
modes PASS. Recorded as reported — no further results are
claimed. In particular:

- Item 7 (dock overlay at 845×403 short viewport) is **still
  pending / NOT VERIFIED**: the Round 66 pass did not cover
  that viewport, and dock–footer clearance PASS does not close
  it. It remains step 0 (first) of the next slice below.
- A01 / V01 / A07 **file operations and downloads remain
  UNVERIFIED** live; the A07 modes PASS (and the Round 65
  pre-file panel PASSes, SW v48) are discoverability/copy
  evidence only. Session 4 synthetic journeys still owe these.
- Observed in Round 66 QA: the fixed dock overlays mid-page
  text while scrolling (inherent). Round 67 improvement: dock
  auto-dim/shrink while actively scrolling, restore on scroll
  stop / hover / focus-within, reduced-motion safe, focus
  never hidden, touch targets preserved — **pending live
  verification after push**. Add to the next live pass: scroll
  a long page and confirm dim/shrink engages, restores on
  stop/hover/focus-within, keyboard focus in the dock is never
  hidden or shrunk below usable targets, and reduced-motion
  gets no animated transition.
- Compliance spot re-check Round 67 (pending integration of
  the rest of Round 67): 79 Done / 8 Partial / 0 Missing,
  unchanged. Ledger stays 20/100 — no check moves on
  spot-check evidence.
- Session 0 for the next pass must freeze the then-deployed
  SHA + SW version (v49 is the Round 66 baseline; Round 67
  will supersede it once pushed) before scoring anything.

## Status as of 2026-12-19 (Round 66; Round 65 live re-QA) + next slice

Round 65 live re-QA (SW v48 live): A01/V01 metadata-removal
panels + honest disclaimer visible pre-file with disabled
button PASS, A07 mode selector visible pre-file (exactly
3 modes, disabled) PASS — item 8 closed; SW toast buttons
single-line PASS; homepage PASS. Short-viewport dock
compactness at ~845×403 **NOT VERIFIED** — the browser could
not be resized to that viewport, so item 7 stays pending and
unclaimed. (Round 64, deployed `c0b87de`, SW v47: toast PASS
— item 6 closed — E09 provenance honest copy PASS exact,
homepage/dock PASS at 1920×959, dock overlay FAIL at 845×403,
A01/V01/A07 FAIL pre-file; CI run #3 GREEN 1624/1624.)
Compliance re-checked Round 66: 79 Done / 8 Partial /
0 Missing. Ledger stays 20/100 — targeted re-verification and
the incomplete sessions below move no check.

Completed / partially completed slices, against the sessions in
§1. "Partial" means functional spot-checks PASSed live on v1.1.1;
the session's full evidence set does not exist yet and no ledger
check moved (ledger stays 20/100 — see `docs/QUALITY-LEDGER.md`).

| Session | State | Evidence in hand | Still owed |
|---|---|---|---|
| 1 Deployment | **Done (asset level)** | Round 64 pushed `c0b87de`, SW v47 live; Round 65 SW v48 live; icon/OG PNGs HTTP 200 at exact sizes; CI run #3 GREEN 1624/1624 (Round 64); compliance 79/8/0 (re-checked Round 66) | Record deployed SHA in the evidence folder (§9) for the revision under test |
| 2 Visual matrix | Partial | Hero/CTAs/header/dock PASS; header PASS at 1920px; homepage/dock PASS at 1920×959 (Round 64); homepage PASS (Round 65); dock overlay FAIL at 845×403 (item 7), compactness NOT VERIFIED in Round 65 (browser could not resize) | **First:** verify dock at ~845×403; then viewport×theme matrix incl. 320×568, both themes, full route set, screenshots |
| 3 Keyboard + command | Partial | Ctrl+K open/filter PASS; first-Escape fix re-verified PASS | Full keyboard walkthrough (§5 steps 1–7), focus screenshots, a11y-tree snapshots |
| 4 Per-studio synthetic | Not started | V11 estimator recalculation PASS (no file involved); E09 provenance honest copy PASS exact (Round 64); A01/V01/A07 pre-file panels PASS (Round 65, item 8 closed — discoverability only, no file operation) | Fixtures (§3), one operation + download per studio, error sweep |
| 5 Passport journey | Partial | Heading + create PASS; checklist bug fixed, re-verified PASS after SW update | Full §6 journey: assets, checks, exports, backup/import |
| 6 SW/console/network | Partial | SW update delivered the checklist fix live; update toast live-verified PASS (Round 64, item 6 closed; single-line again Round 65, SW v48) | Console log (not yet read — no devtools), offline, network/local-only proof, install check |
| 7 Browser matrix | Not started | — | Edge/Firefox/Safari smoke, reduced-motion/forced-colours/RTL/zoom |
| 8 Closure | Not started | Static guards: `tests/round64-qa-static.test.mjs` (12 tests) | Rendered contrast spot checks, throttled timing, ledger re-score |

Open defect carried into the next slice: item 7 only (dock
overlay at 845×403) — fix shipped Round 65 (SW v48) but
**not live-verified**, because the Round 65 re-QA browser
could not resize to ~845×403. Item 8 is closed by the
Round 65 PASS and the toast defect (item 6) by the Round 64
PASS (single-line again in Round 65).

### Next slice (precise): short-viewport dock first, then 320×568 dark/light, then keyboard journeys

One sitting, live site, deployed SHA + browser/version recorded
first (§9 filing). Static hooks for the 320/dark-light/keyboard
parts are guarded by `tests/round64-qa-static.test.mjs`; this
slice produces the rendered evidence those tests cannot.

**0. Short-viewport dock verification (run FIRST — item 7,
the only open defect)** — in a browser/viewport that can
actually be sized to ~845×403 (the Round 65 re-QA browser
could not resize, which is why this is still pending; record
the exact viewport achieved): homepage and one tool page,
scrolled to bottom; dock compact, footer and last control
fully visible and clickable above the dock, screenshot both.
Closes item 7 only on PASS at that size; a PASS at a larger
viewport, or a local/static pass, does not close it. Any FAIL
is filed per §10 against the deployed SHA and the item stays
open. (A01/V01/A07 pre-file discoverability needs no
re-check: closed by the Round 65 PASS, SW v48.)

**A. 320×568 layout (light, then dark)** — routes `#/`, `#/tools`,
one studio (`#/studio/video`), one tool (V11), `#/passport`,
command center open. Per route, screenshot + check: no horizontal
scrollbar; header on one row (theme label hidden, icon + name
intact); dock shows all seven items, labels ellipsized not
clipped mid-glyph, dock clear of footer/last control when scrolled
to bottom; hero six studios represented, no label overlap; dialog
fits with footer (hint + Close) visible. The toast is already
live-verified PASS at desktop widths (Round 64); still
trigger/observe the SW update toast (or offline banner) at
320px — buttons must not wrap letter-by-letter there either.
Closes defect-log items 3 (footer half) and 5 (320px half).

**B. Dark/light matrix** — desktop 1440×900 and 320×568, routes
`#/`, `#/tools`, `#/passport`, V11: capture each in porcelain
(light) and graphite (dark); toggle auto→light→dark and confirm
the accessible name announces current/next state; reload and
confirm persistence; one first-visit pass with OS dark + theme
unset. Check: no light-only surface leaks into dark (cards, dock,
dialog, toast), status colours distinguishable in both, focus
ring visible in both. Rendered contrast spot pairs (§9, ≥20) may
be sampled in this slice but ledger 14 still needs Session 8.

**C. Keyboard journeys (mouse untouched)** — §5 steps 1–3 and 6
in full, at desktop, then steps 2–3 repeated at 320px: skip link
first and lands on main; tab order header → content → dock →
footer recorded as a list; dock arrows/Home/End/type-ahead move
focus with exactly one tab stop, Enter activates, active studio
announced via `aria-current`; Ctrl+K from home/studio/tool, type
"loudness", arrows + Enter navigate, Escape closes **and returns
focus to the opener**; nonsense query shows honest empty state;
theme toggle operable with state announced. Screenshot every
focus state class (header, CTA, dock, command item). Capture
accessibility-tree snapshots for home/tool/Passport. Screen-reader
pass remains out of scope and unverified — say so in the notes.

**Pass/fail:** any horizontal scroll, covered footer/control
(including the dock at ~845×403 — item 7, verified first),
invisible focus, lost focus (to body outside a dialog), or
toast wrap recurrence is a slice failure
filed per §10 with
screenshot + SHA; ledger IDs it can move when complete and
reviewed: 02, 05, 09 (partial), 13 (SR caveat noted), 14
(partial). Nothing in this slice alone raises the score unless
the §9 mapping for that ID is fully met.

## 1. Session sequence

Sized for short sittings on a slow connection; each session ends with
evidence filed (§9) before the next begins. Sessions 1–4 are the
release gate; 5–7 complete the ledger; 8 is closure.

| # | Session | Needs | Gate? |
|---|---|---|---|
| 0 | Freeze record + fixture generation + local rehearsal | Local tree | Pre-push |
| 1 | Deployment verification (Pages, PNGs, CI, asset sizes) | Live site | **Gate** |
| 2 | Visual matrix: viewports × themes + v1 defect regression | Chrome (agent browser) | **Gate** |
| 3 | Keyboard walkthrough + command center + focus visibility | Chrome | **Gate** |
| 4 | Per-studio synthetic operations + downloads (Chrome), incl. large-file streaming/cancel, caption translation, JPEG XL | Fixtures (incl. >32 MiB synthetic) | **Gate** |
| 5 | Passport journey end-to-end + projects/backup/import, incl. large-asset admission | Fixtures | Ledger |
| 6 | Service worker install/update/offline + Web Install check + console/network proof | Chrome | Ledger |
| 7 | Browser matrix: Edge, Firefox, Safari (+ reduced-motion, forced-colours, RTL spot checks in the browsers that support emulating them) | 3 browsers | Ledger |
| 8 | Contrast spot checks, throttled-load timing, ledger re-score, defect triage | Evidence from 1–7 | Closure |

If time runs out after Session 4, v1.1.0 may be described as
deployed and functionally spot-checked in Chrome — nothing more.
The ledger stays at its evidenced score until Session 8.

## 2. Visual matrix (Session 2)

### Viewports × themes

Capture every route below at each combination; full-page screenshot
plus a viewport screenshot where the dock/footer relationship matters.

| Viewport | Size | Why |
|---|---|---|
| Desktop | 1440×900 | Primary composition, hero, dock |
| Small laptop | 1024×768 | Dock + content squeeze |
| Tablet portrait | 768×1024 | Breakpoint behaviour |
| Phone | 390×844 | Realistic mobile |
| Minimum | 320×568 | Hard floor: no horizontal scroll, no clipped controls |

Themes: porcelain (light) and graphite (dark) at desktop + 320px for
every route; other viewports in the theme not yet covered for that
route. Also one pass with OS dark preference + app theme unset
(first-visit default), and theme persistence across reload.

Routes: `#/` (home/hero), `#/tools`, each `#/studio/<id>` (video,
image, audio, caption, document, delivery), one tool page per studio
(V01, I01, A11, C01, D01, E08), `#/passport`, `#/workspace`,
`#/projects`, `#/settings`, `#/help`, `#/favorites`, `#/recent`,
one long-form page (`#/about` or `#/privacy`), `#/roadmap`,
`#/changelog`, and a nonsense route (404-in-router state) plus the
real `404.html`.

Per capture, check: no horizontal scrollbar; no overlapping text;
dock never covers content or footer (scroll to bottom — last element
fully visible above the dock); headings present and singular;
skeleton/loading state never leaves a blank third of the viewport;
focus ring visible when tabbing (Session 3 covers this properly);
images/icons render (no broken-image glyphs, SVG favicon in tab).

### v1.0.0 defect regression (each must be explicitly closed)

From `docs/VERIFICATION.md`, found live 2026-12-18, fixes claimed in
code from Round 2, **pending re-inspection**:

1. **Dock overlaps content/footer** — home, a tool page and Passport
   at desktop/390/320, scrolled to bottom, both themes. Pass: footer
   and final controls fully visible and clickable above the dock.
2. **Blank area (~⅓ viewport) on tool/Passport pages** — V01 and
   `#/passport` at desktop, before and after picking a fixture.
   Pass: content fills the stage; any empty space reads as designed
   margin, not a void.
3. **Passport missing heading** — `#/passport` shows a visible H1 +
   introduction; exactly one H1 in the accessibility tree.
4. **Tool-load flash** — cold-load a tool route (cache disabled,
   throttled Fast 3G in devtools): skeleton appears, no white flash,
   no layout jump that moves the primary control. Record a short
   screen capture or timed screenshots; a single still cannot pass
   this one.
5. **Hero missing Document/Delivery; CAPTIONS overlap** — home hero
   at desktop/tablet/320: all six studios represented, no label
   overlaps another label or the headline/CTAs.
6. **Workflow-date wrap** — the workflow/date element that wrapped in
   v1 at desktop and 320px: date on one line or wrapping cleanly at a
   word boundary, never mid-token.
7. **Theme glyph clipped** — theme toggle icon fully rendered at
   desktop/320, both themes, at 100% and 200% zoom.

Any defect still present is a Session 2 failure (§10 severity),
filed with screenshot + SHA, and the ledger checks it touches
(01/02/05/08/09/10) stay NOT VERIFIED.

### Motion and rendering alternatives (Sessions 2 + 7)

- **Reduced motion:** emulate `prefers-reduced-motion: reduce`
  (devtools rendering panel): home, dock navigation, command center,
  dialog open/close, skeleton. Pass: no non-essential animation,
  content identical, nothing stuck mid-transition.
- **Forced colours:** emulate `forced-colors: active` (Chrome/Edge):
  home, a studio, a tool with verdict badges, Passport. Pass: text,
  borders, focus and Passed/Warning/Failed states remain
  distinguishable without relying on background colour alone.
- **RTL spot check:** no RTL locale ships, so this is a layout probe,
  not a locale test: in devtools set `document.documentElement.dir='rtl'`
  (and `lang='ar'` for font fallback) on home, a studio, a tool page
  and Passport at desktop + 320px. Pass: dock, cards, rails and
  controls mirror without overlap or clipped text; known unguarded
  areas (hero composition, bidi user-content slots — see
  `docs/I18N-BN-READINESS.md` §9) are photographed and recorded as
  known-partial, not silently passed. English text in RTL layout is
  expected; do not file it as a defect.
- **Zoom/text scaling:** 200% browser zoom at desktop on home + one
  tool; pass = no clipped controls, no horizontal scroll for text.

## 3. Synthetic fixtures (Session 0 — generate once, reuse everywhere)

Create `finalora-qa-fixtures/` outside the repo (never committed).
All generated, no personal content, each < 2 MB so picking them in
the browser is instant even on a slow connection — **except** the
large-file fixtures at the end of the table, which are generated
locally on the QA machine (never downloaded, never committed) and
exist precisely to cross the 32 MiB streaming threshold. Record exact
byte sizes and SHA-256 of each fixture in the Session 0 note —
several expected results below depend on them. For large fixtures,
record the generator command/seed instead of shipping the file.

| Fixture | How to make it | Known properties to record |
|---|---|---|
| `qa-video-720p.mp4` | ffmpeg testsrc + sine tone, 6 s, 1280×720, 30 fps, H.264/AAC (or record via browser if ffmpeg unavailable — then record what it actually is) | Duration, dimensions, size |
| `qa-video-portrait.webm` | Same, 720×1280, 4 s, VP9/Opus if available | Duration, dimensions |
| `qa-image-2400.png` | Generated gradient + shapes + text "QA 2400×1600", 2400×1600 | Dimensions, size |
| `qa-image-photo.jpg` | Same image as JPEG q85 with EXIF (set Make/Model/GPS-ish tags deliberately, e.g. via exiftool if available) | EXIF fields present |
| `qa-image-small.webp` | 800×533 WebP | Dimensions |
| `qa-audio-tone.wav` | Stereo 1 kHz sine, −23 dBFS, 5 s, 48 kHz WAV | Expected A11 ≈ −23 LUFS integrated (Node vector: −22.993 for the reference signal; browser decode may shift slightly — record, don't force) |
| `qa-audio-silence-gap.wav` | Tone 2 s, silence 2 s, tone 2 s, with one clipped burst (0 dBFS square, 0.2 s) | Silence span, clipping present |
| `qa-audio-mono.mp3` | Mono voice-like tone sweep, 4 s MP3 (skip if no encoder; WAV mono instead, note it) | Channels, duration |
| `qa-captions-good.srt` | 8 cues, clean timing, ≤42 chars/line | Cue count |
| `qa-captions-broken.srt` | Overlapping cues, one 90-char line, one 0.3 s cue, one end-before-start | Defect list (expected findings) |
| `qa-captions.vtt` | WebVTT version of the good file | Cue count |
| `qa-doc-3page.pdf` | Generated 3-page PDF with title/author metadata + extractable text | Pages, metadata |
| `qa-doc-encrypted.pdf` | Same, password-protected (owner password) | Must be refused honestly |
| `qa-doc-scan.png` | 1240×1754 page-like image for image-to-PDF | Dimensions |
| `qa-bundle/` | Folder: the good SRT + small PNG + a text file + a duplicate copy of the PNG under a messy name (`My File (final) FINAL!!.png`) | Duplicate pair, messy name |
| `qa-corrupt.mp4` / `qa-corrupt.png` | Text file renamed with media extension | Must error honestly, no hang |
| `qa-empty.srt` | Zero bytes | Must error honestly |
| `qa-large-40m.bin` | Deterministic pseudo-random bytes, 40 MiB (seeded PRNG — **not** zeros, so deflate/CRC behaviour is realistic), generated locally | Exact bytes (41,943,040), SHA-256 from OS tool (`sha256sum`) recorded in Session 0 — ground truth E04/E05 must match via the streaming path |
| `qa-large-40m-copy.bin` + `qa-large-40m-flipped.bin` | Copy of the above; flipped = same with one byte changed near the end | Duplicate pair for E03 at streaming scale; flipped must fail E05 |
| `qa-large-bundle/` | `qa-large-40m.bin` + the small bundle files (total >32 MiB, well under the 2 GiB guard) | E01/E08 streaming ZIP input; expected entry list + sizes |
| `qa-captions-translate.srt` | 6 short English cues, clean timing, plain sentences (no tags in 4 cues, `<i>` tags in 2) | Cue count/timings; tag count expected in disclosure |
| `qa-image.jxl` | A real JPEG XL still (encode `qa-image-2400.png` with `cjxl` if available; otherwise record fixture-unavailable and skip decode pass — do not fake one by renaming) | Dimensions; encoder/version |
| `qa-fake.jxl` | PNG bytes renamed `.jxl` | Must be flagged signature-mismatch, never decoded-as-JXL |
| `qa-unicode-name/` | Small files named in Bengali/Arabic/CJK | Names recorded exactly; CSV BOM + PDF transliteration checks (§4 Delivery, §6) |

If a generator is unavailable, substitute the closest honest
equivalent and write down what changed — expected results follow the
fixture you actually made, never the one in this table.

## 4. Per-studio synthetic operations (Session 4, Chrome; spot-repeat in Session 7)

For each studio: at least the listed tools get a full
pick → verdict/result → download → verify-download cycle. Every other
tool in the studio gets a load + empty-state + corrupt-file check
(pick `qa-corrupt.*` or the wrong-type fixture; expect a clear error,
no crash, no console exception). Downloads are opened/verified
outside the browser (dimensions, page count, cue count, hash) — a
download that merely starts is not a pass.

- **Video Lab:** V01 inspect `qa-video-720p.mp4` (duration/dimensions
  correct; codec/fps shown as not-exposed, never guessed); V03
  aspect verdict on portrait WebM; V05 extract a frame → PNG opens at
  source dimensions; V06 thumbnail download; V09 bitrate estimate
  splits measured vs assumed; V10 export a 2 s segment → file plays,
  container honestly labelled (WebM expected; MP4 only if the
  browser encoder offers it), engine panel states MediaRecorder and
  that WebCodecs MP4 is not enabled; V11 estimator recalculation
  (regression of the one v1-verified journey); V12 report download
  parses as JSON. Corrupt MP4 → honest error in V01.
- **Image Studio (JPEG XL):** pick `qa-image.jxl` in the JXL-aware
  tool(s): in a browser with JXL stills decode (Chrome 155+/
  Firefox 158+/Safari 17+ per in-app copy — record actual browser
  version) expect verified decode + decode-only note (exports remain
  JPEG/PNG/WebP, no JXL export offered); in a browser without it
  expect the signature-verified decode-failure message naming
  support, not a generic error. `qa-fake.jxl` must be flagged as
  renamed/mismatched in every browser. If no real JXL fixture could
  be generated, record this item NOT VERIFIED with the reason.
- **Image Studio:** I01 compress `qa-image-2400.png` → smaller file,
  dimensions preserved, "save optimization record" only on click;
  I02 PNG→JPEG and PNG→WebP conversions open correctly (AVIF only
  where supported, honest state otherwise); I03 resize to 800 px
  wide → exact dimensions; I04 crop → exact crop size; I05 batch
  the three images → ZIP downloads, entries open; I08 EXIF inspector
  shows the planted tags; I09 metadata remover → output has no EXIF
  (verify outside browser) and pixels unchanged; I15 size estimate
  vs actual I01 result recorded.
- **Audio Lab:** A01 metadata on tone WAV; A02 waveform renders;
  A03 peak on silence-gap file ≈ 0 dBFS at the burst, labelled sample
  peak; A04 clipping detector flags the burst; A05 silence detector
  finds the ~2 s gap; A07 normalize → WAV downloads and re-inspecting
  it in A03 shows the target peak; A08 trim / A09 fade → WAV
  durations correct; A11 loudness on `qa-audio-tone.wav` ≈ −23 LUFS
  (record exact value + sample rate shown; ±1 LU tolerance for
  browser decode differences, larger deviation = defect to
  investigate, not to wave through); A12 report download.
- **Caption Studio:** C01 validates good SRT (pass) and broken SRT
  (each planted defect found, none invented); C02 same for VTT;
  C03 SRT→VTT→SRT round-trip preserves cue count/timing; C04 shift
  +500 ms → downloaded file timings moved exactly; C05 reading-speed
  flags the 0.3 s cue; C06 flags the 90-char line; C07 flags the
  overlap; C08 text extract contains cue text in the *download*
  (tool exports of statistics must not leak caption text — check a
  C12 report for absence); C10 repair produces a downloadable fixed
  file with changes listed; C12 quality report download.
- **Caption translation (C09, Session 4 in Chrome; honest-state check
  in Session 7 browsers):** open `qa-captions-translate.srt` in the
  subtitle editor. (a) Where Translator/Language Detector are absent:
  explained unsupported state, **no cloud fallback offered**, editor
  otherwise fully works — that is a pass for that browser.
  (b) Where present: availability probe downloads nothing (network
  log, Session 6 method); pressing Translate with a pack download
  needed shows size/privacy disclosure and requires the second
  "Download pack and translate" confirm — cancelling there must
  download nothing and change nothing. (c) Translate English→Bengali
  (default target): cue count/order/timings identical, only text
  changes; stripped `<i>` tags counted and disclosed; output labelled
  machine translation; Undo restores original text exactly; download
  and diff timings outside the browser. (d) Cancel mid-translation
  keeps completed cues and says so; per-cue failures (if any) are
  counted, never shown as translated. (e) Auto-detect ≥50%
  confidence path and low-confidence "choose language" path both
  observed or recorded NOT VERIFIED. Record browser version, language
  pair, pack download size/time — first real-browser evidence for
  this feature; do not judge translation quality beyond
  labelled-machine-translation honesty.
- **Document Lab:** D01 metadata on `qa-doc-3page.pdf` (pages/title/
  author correct; note this is the first real-browser test of
  vendored pdf.js + worker under the tightened CSP — a worker/CSP
  failure here is a release-blocking defect); D01 on encrypted PDF →
  honest refusal; D02 merge 3-page + 3-page → 6 pages; D03 split →
  ZIP of single pages; D04 extract page 2 → 1 page; D06 image-to-PDF
  from `qa-doc-scan.png` → 1 page, image present; D07 preview renders
  all 3 pages; D08 page-to-image → PNG at stated size; D12 report
  download. Repeat D01 with network throttled: library code loads
  same-origin only (Session 6 network log is the proof).
- **Delivery Studio:** E01 batch-rename `qa-bundle/` files → ZIP or
  renamed downloads follow the pattern; E02 slugifies the messy name
  (non-Latin stripping is by design — test with a Bengali filename
  too and record the stated behaviour); E03 finds the duplicate
  pair; E04 SHA-256 matches the Session 0 recorded hash exactly;
  E05 integrity verifier passes the original, fails a byte-flipped
  copy; E07 manifest download lists files + hashes; E08 ZIP package
  → archive opens, entries intact, compression claim matches actual
  sizes; E10 version comparison between bundle and modified bundle;
  E12 delivery report download. Unicode names: export a CSV
  inventory/manifest over `qa-unicode-name/` → file starts with UTF-8
  BOM (check hex), opens in a spreadsheet with names intact; a
  `.txt`/`.json` export of the same has **no** BOM.
- **Large files (streaming path, Session 4 — the >32 MiB fixtures):**
  E04 hash `qa-large-40m.bin` → progress is monotonic real bytes,
  UI stays responsive, result equals the Session 0 `sha256sum`
  exactly; repeat and **Cancel mid-hash** → no result row/export,
  Cancel disables itself, UI recovers, a fresh run still succeeds.
  E05 verify original (pass) vs `qa-large-40m-flipped.bin` (fail).
  E03 duplicate-scan the 40 MiB pair → pair found via streaming hash.
  E08 package `qa-large-bundle/` → progress + cancel observed on a
  second run (cancelled run downloads nothing); completed ZIP opens
  outside the browser, the 40 MiB entry extracts byte-identical
  (hash it), compression claim matches actual sizes (random data
  stored/near-stored is honest). E01 renamed ZIP over the same bundle
  → same streaming behaviour, renamed entries intact. Limit labels
  read GiB (8 GiB / 2 GiB), never "8192 MB". Memory: watch devtools
  heap during hash/ZIP — pass = no multi-hundred-MB spike or tab
  crash; record peak roughly, do not invent a threshold. A real
  multi-GB run is optional maintainer evidence only (device/time
  permitting) and its absence stays stated — >32 MiB synthetic
  proves the streaming path engages, not gigabyte device behaviour.

Error-path sweep (all studios): oversize file (any file > tool limit
— a sparse/zero file of limit+1 MB is fine), wrong type, empty file,
cancel during a batch job, and picking a second file mid-operation.
Pass = clear message, UI recovers, no stuck spinner, no console
exception.

## 5. Keyboard walkthrough + command center (Session 3)

Mouse untouched for the whole session (agent browser: keyboard events
only). Record the tab order as a list; screenshot focus states.

1. From a fresh load: skip link is first, works, lands on main.
2. Tab through header → dock (arrow keys move within the dock;
   Enter activates; active studio indicated) → home CTAs → footer.
   Focus always visible (per-studio material ring), never lost to
   body, never trapped outside a dialog.
3. Open command center with Ctrl/Cmd+K from home, a studio and a
   tool page: type "loudness" → A11 first/present; arrow keys +
   Enter navigate; Escape closes and **returns focus to the opener**;
   reopen, clear query, check favorites/recent groups; search a
   nonsense string → honest empty state; search "passport" and a
   docs term → page results present.
4. Complete one full tool journey keyboard-only (suggest C01 with
   `qa-captions-broken.srt` via the file input, or I03 resize):
   every control reachable and labelled, verdict announced or
   reachable, download triggered.
5. Passport: create project, add asset, run checks, open export —
   keyboard only. Dialogs (confirm/export) trap focus while open and
   release it on close/Escape.
6. Theme toggle, favorites star, settings controls — operable and
   state announced (aria-pressed/checked as applicable).
7. 320px width repeat of steps 2–3 (dock at minimum width).

Screen-reader pass (NVDA/JAWS/VoiceOver) is **out of scope for the
agent browser** and stays explicitly unverified unless the maintainer
runs one; do not let a clean keyboard pass be described as
screen-reader verification. Accessibility-tree snapshots (headings,
landmarks, names/roles of interactive elements on home/tool/Passport)
are captured as partial evidence for ledger 13.

## 6. Publishing Passport journey (Session 5)

One continuous journey, screenshotted at each state change:

1. Create project "QA Release" with a preset; add assets:
   `qa-video-720p.mp4`, `qa-image-photo.jpg`, `qa-audio-tone.wav`,
   `qa-captions-good.srt`, `qa-doc-3page.pdf` (re-pick files for
   inspection — records hold facts/hashes, not contents).
2. Run checks: states are only Passed/Warning/Failed/Not tested/
   Unsupported/Not applicable; loudness check shows BS.1770 LUFS
   consistent with A11's value for the same file; a deliberately
   failing asset (broken SRT project, or portrait video against a
   16:9 preset) shows Failed with reason.
3. Mutate the project (rename asset, reorder, change preset) →
   previous results cleared, not carried over.
4. Export manifest + report **before** claiming manifest checks pass:
   verify the check flips only after a real export. Download and open
   every format: PDF (opens, warnings + limitations present, non-Latin
   project name transliteration stated if tested), JSON (parses),
   CSV (opens in a spreadsheet, no formula execution from a project
   named `=QA`), printable HTML (escaped — project named
   `<b>QA</b>` renders as text), ZIP-of-records (entries open, asset
   files themselves absent, stated).
5. Backup export → clear site data → import backup → project returns,
   but imported check states are discarded and records cannot pass
   until re-inspected. Import a corrupted backup and a hostile one
   (oversized, wrong shape) → honest refusal.
6. Optimization-record import: run I01, click save-record, import in
   Passport (exact match), rename the file and re-import (name-only /
   ambiguous states stated), clear records.
7. Folders/tags: organise the project, export backup, re-import,
   organisation survives. OPFS snapshot: create, restore, confirm
   re-validation; note eviction is browser-managed (not a defect).
8. Large-asset admission: add `qa-large-40m.bin` (or a >500 MiB
   synthetic if the maintainer opts in) → asset recorded with size +
   streaming SHA-256 matching Session 0, byte progress + cancel
   observed (cancel keeps only fully-inspected assets, no partial
   record), and any decode-bound check above its per-kind cap shows
   the stated not-measured note — never a fabricated pass. CSV export
   over a Bengali-named project/asset carries the UTF-8 BOM (incl.
   inside the Passport ZIP); PDF export transliteration/`?` marking
   matches the stated core-font limit.

## 7. Service worker, console, network (Session 6)

Fresh browser profile (or cleared site data) on the live origin:

1. **Install:** first load registers the SW; Application panel shows
   `finalora-shell-v<N>` / `finalora-runtime-v<N>` caches with the
   deployed `SW_VERSION` (v44 at Round 59 — record the deployed value); shell precache contains no `vendor/` or OG assets;
   optional PNG precache failures (simulate by blocking
   `assets/icon-192.png`) do not fail install.
2. **Offline:** after first load, go offline (devtools), reload home,
   a studio and a previously visited tool → shell serves; a
   never-visited lazy tool group fails honestly with Retry and
   recovers when back online; Document Lab offline works **only**
   after vendor code was runtime-cached by a prior online use —
   verify both states and that the copy says so.
3. **Update:** with the old SW controlling, deploy-or-simulate a new
   `SW_VERSION` (in rehearsal: local serve with bumped version; on
   live: only if a real fix ships during QA). Pass: update notice
   appears, nothing swaps until accepted, after acceptance the new
   shell serves and old `finalora-*` caches are cleaned. No automatic
   skipWaiting.
4. **Console:** zero errors/warnings across Sessions 2–6 journeys
   (export the console log per session; CSP violations count as
   errors). This closes the v1 gap where console state was
   unobservable — until this session runs, no clean-console claim.
5. **Web Install check (Settings):** on the live origin, open
   Settings. Pass states, exactly one of which must hold and be
   recorded with browser/version: (a) a real install button appears
   only when `beforeinstallprompt`/`navigator.install()` is actually
   available — clicking shows the browser's own prompt; dismissing it
   leaves the app fully usable and the copy honest, accepting
   installs the same local app (launch it: same origin/data, no
   account wall) and `appinstalled` state is reflected; (b) iOS
   Safari: manual Add-to-Home-Screen instructions only, no fake
   button; (c) other browsers: generic manual instructions only.
   Copy must state optional + same local app + no account/tracking in
   every state. A button that does nothing, or instructions for the
   wrong platform, is an S2 defect. Note: installability also depends
   on the separately uploaded PNG icons being live (Session 1) — if
   they are missing, record that as the cause, not an app defect.
6. **Network / local-only proof:** with "preserve log" on, run one
   operation per studio (including D01 PDF inspection and a Passport
   export) and export the HAR or request list. Pass: every request
   is same-origin (`tahdaikhhui.github.io`) static assets; **no
   request carries file contents** (check POST bodies — there should
   be no POSTs at all); no third-party domains; pdf-lib/pdf.js load
   only when Document Lab/Passport needs them, not on the homepage.
   File the request list as the privacy evidence for ledger/release
   notes. Any external request is a release-blocking defect.

## 8. Browser matrix (Session 7)

Full Sessions 2–6 run in Chrome (agent browser). Other browsers get
the smoke subset below — realistic for one maintainer; anything not
run is recorded NOT VERIFIED for that browser, never assumed.

| Check | Chrome | Edge | Firefox | Safari |
|---|---|---|---|---|
| Home + 6 studios + Passport render (desktop, dark) | Full matrix | ✓ | ✓ | ✓ |
| 320px home + tool, dock clear of footer | ✓ | ✓ | ✓ | ✓ (real device or responsive mode, state which) |
| Ctrl/Cmd+K, Escape, focus return | ✓ | ✓ | ✓ | ✓ (Cmd) |
| One operation + download per studio (§4 headline tool) | All | V01/I01/A11/C01/D01/E08 | Same | Same |
| V10 segment export engine + container honesty | ✓ | ✓ | ✓ (expect WebM/fallback states) | ✓ (expect honest limits) |
| D01 vendored pdf.js worker under CSP | ✓ | ✓ | ✓ | ✓ |
| SW install + offline reload | ✓ | ✓ | ✓ | ✓ (note iOS/macOS version; SW support caveats recorded, not hidden) |
| Reduced-motion / forced-colours emulation | ✓ | ✓ forced-colours | ✓ reduced-motion | OS setting if available |
| Console clean on smoke journeys | ✓ | ✓ | ✓ | ✓ |

Record exact browser versions + OS. Codec differences (MOV decode,
WebP/AVIF encode, MediaRecorder MP4) are recorded as browser facts,
not defects, when the UI states them honestly.

## 9. Evidence capture and the 20-check ledger (Session 8)

### Filing format

One folder per session, outside the repo until closure:
`finalora-qa/<deployed-sha>/session-<n>-<name>/` containing
screenshots named `<route>--<viewport>--<theme>--<browser>.png`,
console/network exports, downloaded outputs, and `notes.md` with:
SHA, date/time (Asia/Dhaka), browser + version, fixture hashes,
pass/fail per numbered item in this plan, defect links. At closure,
a summary (not raw screenshots) is committed into
`docs/VERIFICATION.md`, and `docs/QUALITY-LEDGER.md` is re-scored.

### Mapping evidence → ledger checks

| Ledger ID | Evidence that can move it |
|---|---|
| 01 Purpose/first action | Session 2 home captures (hero defect closed) |
| 02 Navigation/IA | Sessions 2–3 (dock regression closed, command center) |
| 03 Critical journeys E2E | Sessions 4–5 (synthetic ops, downloads, Passport) incl. >32 MiB streaming hash/ZIP + cancel, caption translation, JXL decode/honest-state |
| 04 Recovery/feedback | §4 error sweep, tool-load-flash capture, lazy-load Retry, large-file/translation cancel recovery |
| 05 Responsive | Session 2 viewport matrix incl. 320px |
| 06–07 Concept/DNA | Already PASS (documentary); unchanged |
| 08 Signature experience | Sessions 2+5 rendered dock/Passport critique |
| 09 Cross-route coherence | Session 2 full route set, both themes |
| 10 Art direction | Session 2 screenshot critique (maintainer judgement, recorded) |
| 11 Dimensional craft | Session 2 desktop captures |
| 12 Motion craft | Session 2 motion + reduced-motion captures |
| 13 Semantic/keyboard | Session 3 walkthrough + a11y-tree snapshots (SR still unverified — note it in the evidence column even if scored) |
| 14 Visual accessibility | Session 8 contrast spot checks (below) + forced-colours |
| 15 Motion/rendering alternatives | Reduced-motion, forced-colours, RTL probe, 200% zoom |
| 16 Loading budget | Session 8 throttled load (below) vs `docs/PERFORMANCE-BUDGET.md` |
| 17 Interaction budget | Session 8 timings (command center open, tool first-pick lazy load, batch + large-file streaming progress responsiveness/heap observation) |
| 18 Failure resilience | Sessions 4+6 error paths, offline, console/network proof, Web Install honest states, translation no-cloud-fallback proof |
| 19–20 Maintainability | Already PASS (documentary); add CI green run link to 20's evidence |

A check is scored only when its evidence exists at the deployed SHA
and the maintainer has reviewed it; partial evidence is written into
the Evidence column at 0 points, exactly as the ledger does today.
100/100 requires all 20 — anything less is reported as its real
number.

### Contrast and performance spot checks (Session 8)

- **Contrast:** sample rendered text/background pairs with a colour
  picker or devtools contrast readout on home, one studio, one tool
  verdict set (Passed/Warning/Failed), Passport, both themes —
  minimum 20 pairs including the smallest text and badge text.
  Pass: body text ≥4.5:1, large text/UI ≥3:1. Numeric token checks
  from build rounds are supporting evidence, not a substitute.
- **Throttled load:** devtools Fast 3G + 4× CPU slowdown, cold cache:
  home interactive time, first studio open, first tool-group lazy
  load. Record numbers against the byte budgets; pass = usable
  (content + dock interactive) without multi-second blank, exact
  thresholds set by the maintainer from the first measurement and
  written into `docs/PERFORMANCE-BUDGET.md` — do not invent a
  threshold after seeing the number.

## 10. Pass/fail and defect severity

**Release gate (Sessions 1–4):** all items pass, or every failure is
a filed defect the maintainer explicitly accepts in writing in the
release notes' known-issues line. Silence is not acceptance.

| Severity | Definition | Examples | Effect |
|---|---|---|---|
| S1 Blocker | Data loss, privacy breach, site/tool unusable, dishonest result | External request with file data; Passport passes un-inspected import; homepage blank; download corrupt | Stop: fix + redeploy + re-run affected sessions before announcing |
| S2 Major | Core journey broken or misleading in a supported browser | D01 worker fails under CSP; dock covers footer at 320px; LUFS wildly wrong; SW update swaps silently | Fix before announcement, or maintainer-accepted known issue + ledger checks stay 0 |
| S3 Minor | Cosmetic or narrow-path issue with workaround | Glyph clipping at 200% zoom only; RTL hero overlap (known partial) | File, schedule, note in release notes if user-visible |
| S4 Observation | Browser fact or improvement idea | Safari lacks AVIF encode (honestly stated); copy tweak | Record in VERIFICATION.md; no gate effect |

Every defect entry: title, severity, SHA, browser/version, viewport,
route, fixture, steps, expected vs actual, screenshot/console
evidence, ledger IDs affected. Fixes land as new commits; QA
re-runs only the affected items plus a smoke pass (home, one studio,
Passport, console) at the new SHA, and evidence notes which SHA each
item was verified at.

## 11. What Phase A does not prove

Screen-reader usability, real-device Safari behaviour beyond what was
actually run, field performance on real networks, codec support
beyond the tested browsers/versions, long-term storage durability
(browser eviction), real multi-GB device behaviour (Phase A proves
the >32 MiB streaming path with synthetic fixtures, not an 8 GiB
run), Translator language-pack behaviour beyond the tested
browser/pair, and install behaviour on untested platforms remain
open after Phase A and must keep being
stated as such in `docs/VERIFICATION.md`, the ledger and the release
notes. Phase A closure means the ledger can be honestly re-scored —
not that the score is 100.
