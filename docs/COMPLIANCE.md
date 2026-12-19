# Finalora directive compliance map — §§11–23

Round 15 sweep, updated Rounds 16–26, re-audited Round 38 and
re-swept Round 57 against code on disk (see
`docs/MASTER-REQUIREMENTS-SWEEP.md`) (Passport partials closed incl. Round-20 asset reorder; Roadmap page synced; Audio + Delivery + Video + Image + Document i18n (all six studios) + Passport/Projects/Workspace i18n (Round 23); long-form i18n (Round 24, extraction complete); bn readiness + RTL static audit (Round 25); per-locale lazy catalogue architecture (Round 26); backup-v3 folders/tags; Passport asset display-name rename). Every row was checked against the actual
code, not against other documentation. Status is **Done**, **Partial**
(real but limited, with the limit stated), or **Missing**. Items found
missing that were realistic in the owned files were implemented this
round and are marked *(Round 15)*; items living in files this workstream
does not own are listed as coordinator actions at the end, not silently
skipped.

**Summary: 87 requirements checked — 79 Done, 8 Partial, 0 Missing**
(Round 66 re-check, 2026-12-19: table row counts re-counted
programmatically — exactly 79 Done / 8 Partial / 0 Missing —
and spot-checked against code on disk; **count unchanged, no
row changed status**. The 8 Partials are still the same eight,
each limit still true in code: CSS-3D hero with no WebGL
(§11), Accessibility with no screen-reader pass (§12), Video
Lab with no vendored WebCodecs engine (§13), Audio Lab WAV-only
with no MP3/AAC encoder (§15), Document Lab with no OCR (§17),
Complete English with English the only complete locale in the
registry (§23), Unicode filenames with no embedded Unicode PDF
font (§23), RTL readiness unverified rendered (§23). Spot
checks that held: Help limits/BS.1770/JPEG XL/translation copy
matches the registry; Open-source page still names all 23
documents on disk (9 root + 14 docs/); Round 65 pre-file
panels are in code as live-verified (A01/V01 intro + disabled
button, A07 exactly-3-mode selector disabled pre-file).
One inconsistency found, flagged not hidden: the in-app
Changelog summary in `js/lib/i18n-longform.js` still reads
"1.1.0 — live (Rounds 2–59; Round 60 QA fixes pending)" while
SW v48 / Round 65 is live — it understates what is deployed
(it does not overclaim unshipped work, and points to
`CHANGELOG.md` as the full record), so the Changelog row
stays Done this round with a coordinator re-sync action below;
if that copy is not re-synced, downgrade the row to Partial
at the next sweep, per the Round 38/57 precedent.
Round 67 spot re-check (2026-12-19, **pending integration** of
the rest of Round 67 — re-count again at integration before
claiming a final Round 67 sweep): table rows re-counted
programmatically, exactly 79 Done / 8 Partial / 0 Missing of
87, **count unchanged, no row changed status**, and the 8
Partials are the same eight listed above. Round 66 is now
live (SW v49; parent live QA: toast, homepage, eyebrow
plaque, dock–footer clearance and A07 modes PASS;
short-viewport ~845×403 dock and A01/V01/A07 file operations
still unverified — none of that moves a compliance row). The
in-app Changelog copy was re-synced after the Round 66 note
above and now reads "1.1.x — live through Round 65; Round 66
pending deployment" (`js/lib/i18n-longform.js`); since Round
66/v49 has since been pushed, that copy again understates
what is deployed by one round (it does not overclaim), so the
Changelog row stays Done with a coordinator re-sync owed at
Round 67 integration; downgrade to Partial at the next sweep
if it still lags then, per the Round 38/57 precedent.
Round 69 re-check (2026-12-19): table rows re-counted
programmatically, exactly 79 Done / 8 Partial / 0 Missing of
87, **count unchanged, no row changed status**, and the
8 Partials are the same eight listed above, each limit still
true. Round 68 is live (SW v51; parent live QA: A01 + I01
pre-file playground hint visible verbatim, SW toast and
homepage PASS; short-viewport ~845×403 dock, A01/V01/A07
file operations and playground file auto-load per studio
still unverified — none of that moves a compliance row, and
the ledger stays 20/100). The stale in-app Changelog copy
flagged in the Round 66/67 notes above is re-synced this
round and now reads "1.1.x — live through Round 68; Round 69
pending deployment" (`js/lib/i18n-longform.js`, same keys, no
new catalogue keys), matching the `CHANGELOG.md` head, so
the Changelog row stays Done with no lag outstanding.
Round 70 re-check (2026-12-19): table rows re-counted
programmatically (status cell of every table row parsed),
exactly 79 Done / 8 Partial / 0 Missing of 87, **count
unchanged, no row changed status**, and the 8 Partials are
the same eight listed above, each limit still true: CSS-3D
hero with no WebGL (§11), Accessibility with no
screen-reader pass (§12), Video Lab with no vendored
WebCodecs engine (§13), Audio Lab WAV-only with no MP3/AAC
encoder (§15), Document Lab with no OCR (§17), Complete
English with English the only complete locale (§23),
Unicode filenames with no embedded Unicode PDF font (§23),
RTL readiness unverified rendered (§23). Round 69 is live
(SW v52, tests 1749/1749, both per parent; parent live QA
all PASS: SW toast, homepage, A01 pre-file playground hint
+ metadata panel, dock clear of footer; short-viewport
~845×403 dock, playground file auto-load hand-off per
studio and A01/V01/A07 file operations/downloads still
unverified — none of that moves a compliance row, and the
ledger stays 20/100). One lag re-opened by deployment, not
hidden: the in-app Changelog copy re-synced in Round 69
still reads "1.1.x — live through Round 68; Round 69
pending deployment" (`js/lib/i18n-longform.js`) now that
Round 69/v52 is live — it understates what is deployed by
one round and does not overclaim unshipped work, so the
Changelog row stays Done this round with a coordinator
re-sync owed; downgrade to Partial at the next sweep if it
still lags then, per the Round 38/57 precedent.
Round 71 re-check (2026-12-19): table rows re-counted
programmatically, exactly 79 Done / 8 Partial / 0 Missing of
87, **count unchanged, no row changed status**, same 8
Partials. Round 70 is live (SW v53, tests 1762/1762, per
parent; live QA all PASS: toast, homepage, footer links
material colour, dock clear footer; short-viewport dock,
playground auto-load and A01/V01/A07 operations still
unverified; ledger 20/100). In-app Changelog copy re-synced
this round to "live through Round 70; Round 71 pending
deployment" (same keys), so no lag outstanding.
Round 72 re-check (2026-12-19): table rows re-counted
programmatically (status cell of every table row parsed),
exactly 79 Done / 8 Partial / 0 Missing of 87, **count
unchanged, no row changed status**, same 8 Partials.
Round 71 is live (SW v54, tests 1774/1774, margin 273, per
parent; live QA: toast, homepage and dock clear of footer
PASS, but **Help in-content links FAIL** — dark blue, low
contrast, observed 'all 75 tools' / 'Publishing Passport';
short-viewport dock, playground auto-load and A01/V01/A07
operations still unverified; ledger 20/100). The Help-link
fix is in Round 72 design pass 67, pending live
re-verification — none of that moves a compliance row.
In-app Changelog copy re-synced this round to "live
through Round 71; Round 72 pending deployment" with the
Help-link FAIL recorded (same keys), so no lag outstanding.
Round 73 re-check (2026-12-19): table rows re-counted
programmatically (status cell of every table row parsed),
exactly 79 Done / 8 Partial / 0 Missing of 87, **count
unchanged, no row changed status**, same 8 Partials.
Round 72 is live (SW v55, tests 1787/1787, margin 260, per
parent; live QA all PASS incl. Help in-content links
readable — Round 71 FAIL fixed live; short-viewport dock,
playground auto-load and A01/V01/A07 operations still
unverified; ledger 20/100). In-app Changelog copy re-synced
this round to "live through Round 72; Round 73 pending
deployment" (same keys), so no lag outstanding.
Round 74 re-check (2026-12-19): table rows re-counted
programmatically (status cell of every table row parsed),
exactly 79 Done / 8 Partial / 0 Missing of 87, **count
unchanged, no row changed status**, same 8 Partials
(CSS-3D hero/no WebGL §11, Accessibility/no screen-reader
pass §12, Video Lab/no vendored WebCodecs §13, Audio
Lab WAV-only §15, Document Lab/no OCR §17, Complete
English/only complete locale §23, Unicode filenames/no
embedded Unicode PDF font §23, RTL readiness unverified
rendered §23). Round 73 is live (SW v56, tests 1798/1798,
margin 258, per parent; live QA reported ALL PASS with
no per-item breakdown recorded — breadcrumb tray covered
only by that all-PASS report; short-viewport dock,
playground auto-load per studio and A01/V01/A07 file
operations/downloads still unverified; ledger 20/100).
None of that moves a compliance row. One lag re-opened
by deployment, not hidden: the in-app Changelog copy
last recorded re-synced in Round 73 reads "live through
Round 72; Round 73 pending deployment"
(`js/lib/i18n-longform.js`) now that Round 73/v56 is
live — it understates what is deployed by one round and
does not overclaim, so the Changelog row stays Done
this round with a coordinator re-sync owed (this docs
slice does not own `js/`); downgrade to Partial at the
next sweep if it still lags then, per the Round 38/57
precedent.
Round 75 re-check (2026-12-19): table rows re-counted
programmatically (status cell of every table row parsed),
exactly 79 Done / 8 Partial / 0 Missing of 87, **count
unchanged, no row changed status**, same 8 Partials.
Round 74 is live (SW v57, tests 1809/1809, margin 255,
per parent; live QA reported ALL PASS with no per-item
breakdown recorded; short-viewport dock, playground
auto-load per studio and A01/V01/A07 file
operations/downloads still unverified; ledger 20/100).
None of that moves a compliance row. In-app Changelog
copy re-synced this round to "live through Round 74;
Round 75 pending deployment" (same keys), so no lag
outstanding.
Round 76 re-check (2026-12-19): table rows re-counted
programmatically (status cell of every table row parsed),
exactly 79 Done / 8 Partial / 0 Missing of 87, **count
unchanged, no row changed status**, same 8 Partials
(Interactive 3D hero, Accessibility, §13 Video Lab,
§15 Audio Lab, §17 Document Lab, Complete English,
Unicode filenames, RTL readiness). Round 75 is live
(SW v58, tests 1820/1820, margin 252, per parent; live
QA reported PASS: toast Later/Reload no loop, dock nav
PASS, recorded exactly as reported; short-viewport
dock, playground auto-load per studio and A01/V01/A07
file operations/downloads still unverified; ledger
20/100). None of that moves a compliance row. In-app
Changelog copy re-synced this round to "live through
Round 75; Round 76 pending deployment" (same keys, no
new catalogue keys), so no lag outstanding.
Round 57 re-sweep downgraded Changelog, Help and Open-source to
Partial for stale in-app copy — Changelog summarised "Rounds 2–38",
Help stated 200 MB delivery/ZIP limits and RMS-estimate Passport
loudness, Open-source listed 12 of 23 documents — then the same
round's coordinator integration re-synced `js/lib/i18n-longform.js`:
Rounds 2–57 summary with Phase H + gigabyte headlines, registry-true
limits (8 GiB streaming, E01/E08 2 GiB ZIP32), BS.1770 Passport
loudness, Phase H in Caption/Image guides, all 23 documents named,
Privacy page discloses Translator language-pack downloads. All three
rows restored to Done on that evidence, pinned by
`tests/round57-compliance.test.mjs`. No long-standing Partial closed: no WebGL hero, no vendored
WebCodecs engine, no MP3/AAC encoder, no OCR, no second locale,
no embedded Unicode PDF font, no screen-reader evidence.
Round 38 sweep briefly downgraded Changelog and Roadmap to Partial
for stale in-app copy — “Rounds 2–14”, Phases A–G only, Phase G
extraction text — then the same round re-synced that copy in
`js/lib/i18n-longform.js`/`js/pages-longform.js`: Rounds 2–38 summary,
Phases A–H incl. Phase H section, extraction-complete Phase G status.
Both rows restored to Done on that evidence; see
`docs/MASTER-REQUIREMENTS-SWEEP.md`.
Round 20 closed the §20 organize partial via asset drag-reorder + keyboard alternative; Round 17 closed the §12 Roadmap partial; Round 16 closed the four Passport/workspace partials below; the
Round-15 summary overstated the row count by one — 73 Done + 14
Partial rows = 87 — corrected here, not hidden). No partial is dressed up as done, and no limitation
below is a placeholder feature: each is a real browser/scope limit the
UI itself states.

Scope honesty: this map covers directive §§11–23 only. It is **not**
the whole 48-section master directive; the remaining sections
(identity/privacy architecture, design system, security/threat model,
performance budgets, accessibility target, deployment, documentation
set, CI, 100/100 evidence protocol, no-fake/demo rules, honest
limitations) are swept in `docs/MASTER-REQUIREMENTS-SWEEP.md`
(Round 38), which also dispositions every Partial below.

Verification for this map is Node/static plus the live-browser
spot-checks recorded in `docs/VERIFICATION.md` — most recently
the Round 75 live QA (SW v58, 2026-12-19, per parent):
toast Later/Reload no loop and dock nav PASS, recorded
exactly as reported. Still unverified live:
short-viewport (~845×403) dock compactness, playground file
auto-load hand-off per studio, and A01/V01/A07 file
operations/downloads — the next Phase A slice
(`docs/PHASE-A-QA-PLAN.md`, Round 76 status section). The
quality ledger stays at an honest 20/100 until Phase A
rendered evidence exists at one revision; none of the above
moves a compliance row by itself.

## §11 Homepage

| Requirement | Status | Evidence |
|---|---|---|
| Hero headline “Every great creation deserves a perfect finish.” | Done | `home.heading` in `js/lib/i18n.js`, rendered as the single `h1` in `homePage` (`js/pages.js`) |
| CTAs Enter Workspace / Explore All Tools | Done | `home.enterWorkspace`/`home.exploreTools` → `#/workspace`, `#/tools` (`js/pages.js`) |
| Interactive 3D hero with fallback | Partial | CSS-3D layered scene (six studio facets → Passport card) with pointer tilt only on hover-capable, motion-allowed devices; static scene otherwise; `aria-hidden` so the headline/CTAs carry the meaning (`js/pages.js`, `css/styles.css`). No WebGL — a deliberate slow-connection decision recorded in `docs/DESIGN.md`, not a missing feature |
| Studio discovery | Done | Six `studioCard`s linking to `#/studio/<id>` (`js/pages.js`) |
| Passport introduction | Done | `home.passportBody` + Open Publishing Passport CTA; states records-only exports and no acceptance promise |
| Privacy explanation | Done | “Privacy architecture” list: local processing, no account/uploads/tracking, vendored same-origin PDF code, IndexedDB + backup warning |
| Popular tools | Done *(Round 15 honesty fix)* | One curated tool per studio (V06/I01/A04/C01/D02/E04). Was labelled “Popular tools”, implying measured usage Finalora cannot have (no tracking); now “Popular starting points” with a note saying exactly that |
| Real capabilities | Done *(Round 15)* | Was only implied by studio/privacy copy. New “What Finalora really does” section: per-studio capabilities with limits up front (V10 real-time/not frame-accurate, no MP3 encoding, no transcription, no OCR, encrypted PDFs refused) |
| Creator workflows | Done *(Round 15)* | Eight workflow-preset cards; cards now cite version/check count/source and link to Passport (use) and E11 (customize) instead of being dead text |
| Help/docs entry | Done | Help Center / Privacy / Open-source docs links (`js/pages.js`) |
| Footer | Done | `index.html` footer: About, Privacy, Terms, Accessibility, Open-source, Changelog, Roadmap, Settings + no-guarantee note |
| No fabricated stats | Done | Only real counts (75 tools, six studios, from the registry); JSON-LD claims no ratings/users; test-guarded in `tests/round15-compliance.test.mjs` |

## §12 Information architecture

Routes are hash-based (`js/app.js` router, `ROUTES` in
`js/lib/registry.js`); every route renders meaningful content — no
placeholder/lorem/“coming soon” pages exist.

| Page | Status | Evidence |
|---|---|---|
| Home | Done | `homePage` (`js/pages.js`) |
| Workspace | Done | `workspacePage`: projects, presets, studios, storage line, filter/sort *(Round 15)* |
| All Tools | Done | Search + studio filter over all 75 tools with synonyms (`allToolsPage`) |
| Six studio pages | Done | `studioPage` per studio with its full tool grid |
| Passport | Done | `renderPassport` (`js/passport.js`, lazy-loaded) |
| Projects | Done | `renderProjects`: table, backup export/import, OPFS snapshots |
| Favorites | Done | `favoritesPage` (`js/pages-secondary.js` since the Round-56 lazy split; dynamically imported by `js/app.js`); now also linked from Workspace *(Round 15)*, not only the command center |
| Recent | Done | `recentPage` with clear (`js/pages-secondary.js`, Round-56 lazy split); linked from Workspace *(Round 15)* |
| Settings | Done | Theme, reduce motion, language (complete locales only), keyboard list, local-data/storage + clear/reset (`js/pages-secondary.js`, Round-56 lazy split); guarded Web Install section lazy-loads `js/lib/install.js` (Round 36) — button only when a real prompt/API exists, honest manual instructions otherwise |
| Help | Done *(Round 57 re-synced)* | Six studio guides, Passport workflow, example workflows, troubleshooting (`js/pages-longform.js`); limits copy matches registry (8 GiB streaming tools, E01/E08 2 GiB ZIP32 total), Passport loudness stated as BS.1770 measurement, Phase H in Caption (C09 on-device translation, pack-download confirm, no cloud fallback) and Image (JPEG XL decode-only) guides |
| About | Done | Vision, principles, editions (community now; paid editions only if validated, never fake paywalls) |
| Privacy | Done | Local processing, vendored PDF code, local storage, never-claim list |
| Terms | Done | As-is, acceptable use, guidance ≠ platform policy |
| Accessibility | Partial | WCAG 2.2 AA target and known gaps stated; canvas previews have text equivalents, but screen-reader passes across every tool are unverified and the page says so |
| Open-source | Done *(Round 57 re-synced)* | Repository document list names all 23 documents on disk (9 root + 14 docs/, drafts labelled as drafts in their filenames); honest licence status (none chosen yet; vendored libs keep theirs) |
| Changelog | Done *(Round 57/69/71/72/73 re-synced — see summary)* | Page summarises 1.0.0 + 1.1.x live (in-app copy currently "1.1.x — live through Round 72; Round 73 pending deployment", "Rounds 2–72, now live", Phase H + gigabyte + lazy-split + playground headlines) and labels unreleased work not-yet-deployed; full record in `CHANGELOG.md`. Round 73 re-sync matches deployed Round 72/v55 with Round 73 labelled pending and the Round 72 Help-link PASS recorded, so no lag outstanding |
| Roadmap | Done *(Round 38 re-synced; Round 57 re-verified)* | Page mirrors `ROADMAP.md` Phases A–H (still the current phase set) incl. Phase H caption translation/Web Install/JPEG XL with honest per-phase status/limits/done-when + explicitly-not-planned; Phase G states extraction complete, no second locale yet |
| Navigation | Done | Header nav, Creative Command Dock (studios + Passport, roving tabindex), footer, breadcrumbs on tool pages, command center |
| Metadata | Done *(Round 15)* | Per-route title/description/og/twitter in `js/app.js`; canonical honestly stays on the base URL (hash routes are not indexable). Long-form/workspace/passport/projects/favorites/recent/settings previously got a generic description — each now has its own `desc.*` catalogue entry |
| No placeholders | Done | Grep-verified: no TODO/lorem/coming-soon content on any route |

## §§13–18 Six studios (registry + handlers verified, tool files not edited)

Verified programmatically this round: registry ids and handler keys
match exactly, every handler is a function — V01–V12, I01–I15,
A01–A12, C01–C12, D01–D12, E01–E12 (75 total; also locked by
`tests/registry-handlers.test.mjs`).

| Studio | Status | Honest limits (stated in-tool and in Help) |
|---|---|---|
| §13 Video Lab V01–V12 | Partial | Codec/frame-rate not exposed by browser APIs and never guessed; V05 frame-stepping uses a declared frame rate, not frame-accurate; V10 re-records in real time via MediaRecorder (usually WebM, 10-minute cap) — WebCodecs MP4 export is prepared/planned, **not** in this build; V08 safe zones are approximate guides |
| §14 Image Studio I01–I15 | Done | Real canvas re-encoding (JPEG/PNG/WebP); JPEG XL signature-verified decode-only input (Round 36, `sniffJxlSignature`; no JXL export claimed); animated GIF/WebP becomes a still first frame; I05/I14 ZIPs are store-only and say so; I07 judges technicals, not click appeal; I08 reports GPS present/absent only |
| §15 Audio Lab A01–A12 | Partial | A11 is a real BS.1770 measurement but not a certified broadcast meter; A03 is sample peak, not true-peak; A05 detects silence, does not remove it; fixes export WAV only — MP3/AAC encoding is not available in standard browser APIs and is not offered |
| §16 Caption Studio C01–C12 | Done | SRT/WebVTT only; no speech transcription; C04 is a constant offset; C09 edits the first 500 cues and offers guarded on-device translation (Round 35, `js/lib/caption-translate.js` + lazy UI; confirm-before-download language packs, absent-API state explained, output labelled machine translation — the one place meaning is machine-rewritten, at explicit user request); C03 names conversion losses first |
| §17 Document Lab D01–D12 | Partial | Encrypted/password/signed PDFs refused, never silently altered; no OCR, redaction or in-PDF text editing; D01 edits the info dictionary only (XMP not rewritten); D06 PNG/JPEG only, EXIF orientation not applied; D11 inventory streams at the 8 GiB cap; pdf-lib/pdf.js vendored same-origin, lazy-loaded, documents never leave the device |
| §18 Delivery Studio E01–E12 | Done | Streaming/name tools at 8 GiB/file (E02/E03/E04/E05/E06/E07/E12), E01/E08 at 2048 MiB/file with a 2 GiB total ZIP guard (registry `limitMB`, `docs/LARGE-FILES.md`); E01 cannot rename in place (ZIP/list); E02 makes no ranking promise; E03 exact-hash duplicates only, deletes nothing; E08 deflate-compresses when measurably smaller and states the saving, other ZIPs store-only; hashes/registers are records, not proof of ownership |

## §19 Publishing Passport

| Requirement | Status | Evidence |
|---|---|---|
| Project name/id | Done | Passport card + every export (`js/passport.js`) |
| Asset inventory | Done | Name/kind/size/added/facts/SHA-256 table + CSV; asset files themselves are not stored and exports say so |
| Video record | Done | Dimensions/aspect/duration/bitrate estimate from local inspection |
| Thumbnail record | Done *(Round 16)* | Designated-thumbnail inspection: user marks an image asset as thumbnail; measured width/height/aspect/megapixels/format (MIME+extension, mismatch flagged)/size vs 1280×720 + ≤2 MB guidance (labelled guidance, not policy) in check, completeness and all exports; presence fallback when undesignated. Visual quality/readability/click appeal never judged |
| Image record | Done | Dimensions/aspect/megapixels/orientation + measured optimization records imported explicitly from I01/I05, exact vs name-only match labelled, ambiguous never applied |
| Audio record | Done *(Round 16)* | Decoded sample peak, silence regions, and true BS.1770 integrated LUFS via lazy-loaded `js/lib/loudness.js` (not a certified broadcast meter; silence/below-gate = null with reason; legacy RMS estimates stay labelled not-LUFS); audio >150 MB is not decoded in Passport and says so |
| Subtitle record | Done | Format/cues/structural errors/overlaps/reading speed from the real parser |
| Document record | Done *(Round 16)* | PDF header verified and page count measured locally via vendored pdf-lib lazy-loaded from this site only when a PDF asset is added (100 MB parse cap; encrypted/corrupt/over-cap = not measured with reason, never guessed) |
| Integrity record | Done | SHA-256 per asset; missing hashes warn; duplicates check by hash |
| Source records | Done | Asset/origin/licence/attribution/recorded date; E09 register import; “records, not proof of rights” throughout |
| Checklist | Done | Default + custom items, done state, incompleteness warned |
| Warnings | Done | Project warnings + remaining-warnings aggregation in every export format, incl. “none recorded ≠ guarantee” |
| Limitations | Done | `PASSPORT_LIMITATIONS` in UI and all exports |
| Dates | Done | Created/updated/imported, assets-inspected range, last check run, exported |
| Versioned presets | Done *(Round 15 fix)* | Preset provenance (id/name/version/guidance date/source/checks) in manifest/HTML/PDF/CSV/ZIP. **Bug fixed:** checks/exports/manifest previously stamped Finalora guidance v1.0 even when a *custom* preset ran; they now stamp the selected preset's own version, and project creation/preset change record that version too |
| Six check states only after real checks | Done | Passed/Warning/Failed/Not tested/Unsupported/Not applicable from `runChecks` over recorded facts; imported records cannot Pass; any mutation clears results; manifest/report pass only after a real export (failed exports roll marks back) |
| PDF/JSON/CSV/ZIP exports | Done | Real PDF (`js/lib/pdf-writer.js`), Passport JSON, inventory + summary + sources CSV, printable HTML, ZIP of records with README — all from one manifest so formats agree |
| No compliance guarantees | Done | No copyright/monetisation/authenticity/platform-acceptance guarantee anywhere; stated in UI, exports and limitations |

## §20 Workspace

| Requirement | Status | Evidence |
|---|---|---|
| Create projects | Done | Passport create form (name + preset); command-center “Create a project” entry *(Round 15)* |
| Rename | Done | Rename in Passport (clears check results, history entry) |
| Organize assets/projects | Done *(Round 20)* | Workspace filter/sort + Passport asset sort; folders/tags with backup-v3 travel + orphan-prune (Rounds 17–18); asset display-name rename, label only (Round 19); **asset reorder (Round 20)**: HTML5 drag-reorder plus Move up/down keyboard buttons (aria-labelled, focus retained, aria-live position), persisted `project.assets` order, derived `position` in JSON/CSV/HTML/PDF/ZIP exports, import preserves order, no-op moves keep check results; touch-drag not covered by HTML5 drag — Move buttons are the touch/keyboard path; order-kind (sorted vs manual) is not persisted and no sort is claimed after reload; Passport exports still exclude folders/tags and say so |
| Presets | Done | Built-ins + customs selectable in Passport; cards on Home/Workspace |
| Individual + batch checks | Done *(Round 15)* | “Run passport checks” runs the preset batch; each result row now has a real **Re-run** for that single check (`runChecks(project, now, onlyCheckId)` — non-preset/unknown ids run nothing) |
| History | Done | Per-project event history (capped, exported, latest shown in UI) |
| Passport generation | Done | §19 exports from the workspace project |
| Export/import | Done | Backup JSON + Passport JSON import, re-validated, never overwrites, check states reset |
| Delete | Done *(Round 16)* | Delete keeps a restorable records copy (newest 10, 2 MB total, 7-day retention, oldest evicted and reported); Undo + permanent delete on Passport/Projects; restore re-validates, resets checks, never overwrites; if no undo copy can be kept, delete is refused unless permanent delete is explicitly confirmed |
| Restore | Done | Backup import and OPFS snapshot restore, both re-validated with check reset |
| IndexedDB | Done | IndexedDB primary + localStorage fallback merged on read, degraded reads reported (`js/store.js`, not owned here) |
| Storage-limit honesty | Done *(Round 15)* | Usage/quota line now on Workspace as well as Settings/Projects; save failures warn instead of lying; per-tool and Passport limits stated |
| Backup | Done | Downloaded backup JSON (real safety) + OPFS snapshots labelled evictable/not a substitute |

## §21 Command center

| Requirement | Status | Evidence |
|---|---|---|
| Search tools | Done | All 75 by id/name/description (`commandCatalog` in `js/command-center.js` since the Round-56 lazy split — dynamically imported on first open by `js/app.js`, off the homepage graph, not SW-precached; catalogue = 100 entries: 75 tools + 6 studios + pages/actions) |
| Synonyms | Done | Registry `keywords` per tool (e.g. “compress”, “hash”, “subtitle”) |
| Studios | Done | Six studio entries |
| Recent / Favorites | Done | Empty-query groups (recent, favorites, actions, suggested), deduped |
| Docs | Done *(Round 15)* | Was Help only; now About, Privacy, Terms, Accessibility, Open-source, Changelog, Roadmap too, with synonym haystacks |
| Create project | Done *(Round 15)* | Was missing; “Create a project” entry (also in the empty-query Actions group, `js/command-center.js`) opens the Passport create form. It does not instant-create an unnamed project — naming/preset choice stays deliberate |
| Theme | Done | Theme cycle + reduce-motion actions with live labels |
| Keyboard shortcut | Done | Ctrl/Cmd+K toggles, arrows/Home/End/Enter/Esc, type-to-search, focus restore |

## §22 Presets

| Requirement | Status | Evidence |
|---|---|---|
| 8 named workflows | Done | YouTube video publishing preparation, Documentary delivery, Freelancer client handover, Social media image preparation, Podcast audio inspection, Subtitle quality control, Document delivery, Photography asset organization (`js/lib/presets.js`) |
| Customizable | Done | Custom presets created/edited/deleted/exported/imported in E11 (`js/tools/delivery.js` UI over `js/lib/presets.js`), usable in Passport through the same check ids; built-ins frozen/immutable |
| Sourced/dated/versioned | Done | Every built-in carries version + guidance date + source; customs carry `Custom · <date>` + user-created source; provenance exported per §19 |
| No invented platform policy | Done | “Finalora guidance — not platform policy and not a guarantee of acceptance” on presets, cards, exports and Help |

## §23 Internationalization

| Requirement | Status | Evidence |
|---|---|---|
| Complete English | Partial *(Rounds 17–24 slices; extraction complete Round 24)* | Shell/registry catalogued in `js/lib/i18n.js`; Caption Studio lazy `js/lib/i18n-caption.js` (393 keys at Round 68; 322 at extraction), Audio Lab lazy `js/lib/i18n-audio.js` (378; 311 at Round 18; +40 Round 64 A01 metadata strip/A07 voice-noise), Delivery Studio lazy `js/lib/i18n-delivery.js` (423; 352 at Round 19; +28 Round 64 E09 provenance checker), Video Lab lazy `js/lib/i18n-video.js` (404; 365 at Round 20; +15 Round 64 V01 metadata strip), Image Studio lazy `js/lib/i18n-image.js` (392; 364 at Round 21), Document Lab lazy `js/lib/i18n-document.js` (369; 345 at Round 22), Publishing Passport + Projects/Workspace lazy `js/lib/i18n-passport.js` (518; 510 at Round 23) and long-form pages lazy `js/lib/i18n-longform.js` (242; 238 at Round 24; whole-sentence link-placeholder keys); shell catalogue 549 keys, 3,668 total (Round 68 count, pinned in `tests/round48-i18n.test.mjs` + `tests/round57-compliance.test.mjs`), all referenced==catalogue test-proven. Exports/report bodies, CSV headers, filenames, preset check labels and check-state values remain English, stated. English complete and extraction complete; **no second locale exists** — extraction is not translation |
| Translation architecture | Done | Complete-locale gate (`complete:true` only, exact key-set test), fallback requested → English → key (never blank), plurals via `Intl.PluralRules`, `{placeholder}` interpolation with locale-formatted numbers. Round 25: bn readiness audited (`docs/I18N-BN-READINESS.md`; 3,369 keys after Round-26 labels, 3,498 by Round 57, 3,581 by Round 64 — that doc's inventory is a Round-25/26 snapshot, not current); plumbing proven end-to-end via TEST-ONLY fixture in a source-transformed copy (`tests/round25-i18n.test.mjs`) — bn itself is not translated, registered or selectable. Round 26: per-locale lazy catalogue architecture implemented (shell registration gate + dynamic-import loader off the homepage graph + boot/Settings/cross-tab locale gate, `tests/round26-i18n.test.mjs`); studio namespace ensuring is API-ready but unwired until a real locale exists; homepage then 71,092 gz ≤72,000 (Round 57 snapshot: homepage JS 49,947 gz after the Round-56 lazy split, margin 4,053 vs the 54,000 JS budget). `registerMessages` now also enforces placeholder parity and valid plural categories; Settings language change re-renders page/dock/command and sorting uses the selected locale's collator |
| Locale numbers/dates | Done | `formatNumber`/`formatDate`/`formatDateTime`/`formatBytes` via `Intl` (`js/lib/i18n.js`) |
| Unicode filenames | Partial *(Round 15 improved; Round 39 CSV BOM + PDF transliteration)* | Passport export base names now preserve non-Latin project names (Bengali/Arabic/CJK) instead of collapsing to `file-…` (`exportBaseName`); JSON/HTML/ZIP preserve exact text. Round 39: CSV downloads through `downloadText` (`js/ui.js`) now carry a UTF-8 BOM (`.csv` filename or `text/csv` type only, never doubled; txt/json/md/srt unchanged) so spreadsheet apps detect UTF-8 instead of mangling non-Latin names; PDF writer transliteration expanded (Greek/Cyrillic letter-by-letter, Bengali/Devanagari/Arabic-Indic/Thai digits → ASCII, combining/invisible marks dropped instead of `?`). Still Partial: slug tools (E02) strip non-Latin by design; PDF core font still cannot render Bengali/Arabic/Hebrew/CJK/emoji letters (visible `?`, stated in the PDF; exact text in JSON/HTML and PDF metadata; no embedded Unicode font — size/dependency decision); CSVs inside the Passport ZIP also carry the BOM (Round 39 integration) |
| RTL readiness | Partial | `applyLocale` sets `<html lang/dir>`; CSS uses logical properties with `[dir="rtl"]` guards. Round 25 static audit: logical layout + 12 `dir=rtl` guards test-locked; dock arrow keys now mirror in RTL and the card corner mark uses `inset-inline-end`; hero composition and bidi user-content slots remain unguarded (see `docs/I18N-BN-READINESS.md` §9). Still Partial, still unverified rendered — no real RTL locale is complete yet |
| No incomplete language options | Done | Registry contains English alone; Settings control is built from the registry and disabled rather than offering unfinished languages; hand-edited storage cannot select an unregistered locale |

## Implemented in Round 15 (owned files only)

1. **§11** “What Finalora really does” capabilities section; “Popular
   tools” → honest “Popular starting points” + no-tracking note;
   preset cards cite source/checks and link to Passport/E11.
   (`js/pages.js`, `js/lib/i18n.js`)
2. **§12** Per-route meta descriptions for 14 routes; Favorites/Recent
   linked from Workspace; Changelog page brought current with
   1.1.0-unreleased; Open-source page lists this file.
   (`js/app.js`, `js/pages.js`, `js/pages-longform.js`, `js/lib/i18n.js`)
3. **§19/§22** Guidance-version stamping fixed to the selected
   preset's own version (checks, export marks, manifest, HTML/PDF,
   warnings, project creation/preset change) — custom presets no
   longer masquerade as Finalora guidance v1.0. (`js/passport.js`)
4. **§20** Individual check re-run; asset sort by name/kind/size/added;
   Workspace project filter/sort and storage-usage line.
   (`js/passport.js`, `js/pages.js`)
5. **§21** Command center: all documentation pages + “Create a
   project” (+ Home), with synonyms. (`js/app.js`, `js/lib/i18n.js`)
6. **§23** Unicode-preserving Passport export filenames.
   (`js/passport.js`)
7. Tests: `tests/round15-compliance.test.mjs` (11 tests) covering all
   of the above.

## Coordinator actions (outside this workstream's ownership)

- **Browser verification** of everything above (rendered home/workspace/
  command center/Passport), plus homepage performance-budget re-measure
  (`js/pages.js`/`js/lib/i18n.js`/`js/app.js` grew) and quality-ledger/
  changelog/deployment integration.
- **§13 V10** WebCodecs export remains unbuilt (engine decision in
  `docs/RESEARCH-NEXT-PHASE.md`).
- **§20** Drag-reorder done Round 20 (keyboard/touch Move buttons;
  touch-drag itself not covered). (Delete-undo Round 16; folders/tags
  Round 17; asset display-name rename Round 19.)
- **§23** Extraction complete (Caption R17, Audio R18, Delivery R19, Video R20, Image R21, Document R22, Passport R23, long-form R24) and per-locale lazy loading architecture ready (R26); a second locale still needs actual translation + registry/loader entries + studio namespace wiring + completeness gate; CSV BOM done Round 39 in `js/ui.js`
  `downloadText` and Passport ZIP-internal CSVs; RTL needs a real complete RTL
  locale to verify.
- **§12** Round-57 downgrades were closed by re-syncing
  `js/lib/i18n-longform.js` (Help limits, BS.1770 loudness,
  Caption/Image Phase H guides, Open-source 23-document list,
  Privacy Translator-pack disclosure — all re-verified in code
  at the Round 66 spot-check). **Round 66 action, resolved
  Round 69:** the in-app Changelog summary lagged the deployed
  round ("Rounds 2–59; Round 60 QA fixes pending" at SW v48,
  later live through Round 66 / Round 67 pending); Round 69
  re-synced `js/lib/i18n-longform.js` to live through Round 68
  / Round 69 pending and fixed the `tests/round57-compliance`
  pin, so the Changelog row stays Done (no 78/9/0 downgrade).
  Exact-string pins of the old heading in other test files
  (round15/round24/round67-names) are outside this slice's
  ownership and must be updated at integration. **Round 70:** Round 69/v52
  is now live, so the in-app copy again lags by one round
  ("live through Round 68; Round 69 pending deployment");
  coordinator re-sync owed (with its test pins), downgrade
  the Changelog row to Partial at the next sweep if it
  still lags then. Roadmap copy re-verified
  current (Phases A–H). Screen-reader passes remain the
  Accessibility page's stated open gap.
- Service-worker precache: this file is documentation only (not
  precached, consistent with other `docs/` files).
