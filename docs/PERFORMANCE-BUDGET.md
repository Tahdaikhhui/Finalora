# Finalora performance budget

Measured 2026-12-18 (Round 7, local, unreleased). Zero-build static site:
every byte below is a file a browser actually downloads; there is no
bundler, minifier or tree-shaking to hide behind. Sizes are raw bytes and
per-file gzip-9 (what GitHub Pages-style static hosting serves, one
response per file). "Homepage path" = `index.html` + `css/styles.css` +
the static ES-module graph reachable from `js/app.js`. Tool modules and
the Publishing Passport are dynamically imported and are **not** on the
homepage path.

Budgets are enforced by `tests/round7-design-i18n.test.mjs` with headroom
over the measured values. Exceeding a budget must be a deliberate,
documented decision — update this file and the test together. Round 7 ran
several workers concurrently, so other workers' files may drift a few
percent from this snapshot; the budgets are the contract, not the table.

## How the homepage path moved this round

| Snapshot | Files | Raw | Gzip |
| --- | ---: | ---: | ---: |
| Round 7 start | 18 | 300,962 | 99,604 |
| After worker C (i18n extraction + design pass 6) | 18 | 311,419 | 102,117 |
| After concurrent Passport lazy split (app.js) | 12 | ~192,900 | ~64,200 |

Worker C's +2,513 gzip is the honest cost of explicit i18n catalogue keys
(+1,678) and design pass 6 CSS (~+980), partly offset by trims below.
The Passport split then removed 128,492 raw / 41,740 gzip from the
homepage — the single biggest win available, now landed and guarded by
test so it cannot silently regress.

## Measured: homepage path (latest snapshot, 12 files)

| File | Raw | Gzip |
| --- | ---: | ---: |
| index.html | 7,036 | 2,688 |
| css/styles.css | 50,733 | 13,077 |
| js/lib/i18n.js | 35,018 | 11,202 |
| js/app.js | ~24,335 | ~7,877 |
| js/pages.js | ~22,299 | ~7,882 |
| js/lib/presets.js | 12,771 | 4,556 |
| js/ui.js | ~10,330 | ~4,293 |
| js/store.js | ~8,253 | ~3,111 |
| js/lib/text.js | ~7,969 | ~3,379 |
| js/lib/hash.js | ~5,799 | ~2,514 |
| js/lib/registry.js | 5,612 | 2,295 |
| js/icons.js | 3,832 | 1,721 |
| **Total** | **~192,900** | **~64,200** |
| of which JS (10 files) | ~135,100 | ~48,400 |

Largest homepage items now: CSS (13,077 gzip, render-blocking) and the
i18n catalogue (11,202 gzip — 455 English keys; see locale note below).

## Measured: lazy modules (extra beyond homepage, first open)

| Route | Raw | Gzip |
| --- | ---: | ---: |
| Publishing Passport (passport.js + pdf-writer, zip, captions, audio-math, opfs-backup) | 128,492 | 41,740 |
| Video Lab tools | 45,529 | 16,053 |
| Image Studio tools | ~149,954 | ~49,373 |
| Audio Lab tools | ~136,781 | ~44,185 |
| Caption Studio tools | ~142,202 | ~45,513 |
| Document Lab tools | 50,604 | 16,733 |
| Delivery Studio tools | ~150,855 | ~48,663 |

Lazy extras grew when Passport left the homepage graph: zip/captions/
audio-math are now counted here instead of there. That is correct
accounting — a visitor who opens a tool downloads them once, cached
thereafter; a homepage-only visitor never does. `js/worker.js`
(~10,014 raw) and `assets/favicon.svg` (325) load on demand / as icon.
Document Lab's pdf-lib/pdf.js libraries are vendored same-origin under
`vendor/` (Round 12) and load only inside those tools, so they are not
counted in the homepage/lazy-module tables above: zero homepage cost,
and the same bytes Document Lab users previously downloaded from a CDN
(pdf-lib 525,099 raw / ~206.7k gzip-9; pdf.js 320,004 / ~88.5k; pdf.js
worker 1,087,212 / ~290.5k — see `vendor/README.md`). Only the library a
tool needs is fetched, from this origin, and cached by the browser
thereafter (service-worker runtime cache after first use; HTTP cache before).

## Budgets (test-enforced)

| Budget | Limit (gzip) | Measured | Headroom |
| --- | ---: | ---: | ---: |
| Homepage total (HTML+CSS+JS) | 72,000 | ~64,200 | ~12% |
| Homepage JS | 54,000 | ~48,400 | ~12% |
| css/styles.css | 14,500 | 13,077 | 10.9% |
| Each studio's lazy extra | 55,000 | 16,053–~49,373 | ≥11% |
| Tool modules / Passport on homepage path | 0 | 0 | — |

## Trims made this round (worker C, owned files only)

- `js/lib/registry.js`: 13,099 → 5,612 raw (−7,487). Display strings
  moved to the i18n catalogue; the registry keeps ids, accents, limits,
  keywords and derived keys.
- `js/lib/i18n.js`: 20,302 → 35,018 raw (+14,716) — extracted strings
  plus 249 explicit registry keys (and `common.loading` for the Round-7
  app loading state). Net i18n+registry: +7,229 raw / ~+1,700 gzip.
  Explicit, translator-readable keys were chosen over a generated/
  compact encoding; keys compress well and stay greppable.
- `css/styles.css`: duplicate dialog/table/print rules from earlier
  rounds removed (−~330 raw) before design pass 6 added its section
  (net 47,254 → 50,733 raw / ~12,040 → 13,077 gzip).
- `js/icons.js`: 4,048 → 3,832 raw (comment trim only; geometry and
  exports unchanged).

## Flagged: remaining heavy items (outside worker C ownership)

1. **`lib/batch.js` (61,361 raw / 17,155 gzip)** is statically imported
   by the image, audio, caption and delivery tool modules, so opening
   any single tool in those studios downloads the whole batch engine
   (plus loudness/capabilities/captions/zip transitively — hence the
   ~44–49k gzip lazy extras). Dynamic-import it inside the batch
   handlers, or split it per domain; saving up to ~17,155 gzip on
   first tool open in four studios.
2. **`js/pages.js` + `lib/presets.js` (~35,070 raw / ~12,438 gzip)**
   ship every route (workspace, tools, studio, settings, help,
   long-form) on the homepage. Splitting long-form/help pages behind a
   dynamic import would trim further; measure the split before
   committing to a number.
3. **Module waterfall:** 12 homepage requests, import depth 2–3, no
   `<link rel="modulepreload">` in `index.html`. HTTP/2 multiplexing
   softens this, but preloading the first-level graph removes
   round-trips on slow connections.
4. **CSS is one render-blocking file** (50,733 raw / 13,077 gzip) and
   now the largest homepage item. Acceptable for zero-build, and the
   budget above caps it; a critical-CSS split would need build tooling
   the project rejects.
5. **Future locales:** each complete catalogue added to `lib/i18n.js`
   will cost roughly another ~28,000 raw / ~9,000 gzip on the homepage
   path. Before registering a second locale, split catalogues into
   per-locale modules loaded on demand; English stays the fallback.

## Related: i18n extraction state (Round 7)

Studio/tool names, descriptions, tags, materials and format lines now
live in the `lib/i18n.js` catalogue (`studio.<id>.<field>`,
`tool.<ID>.<field>`; 455 keys total, English only and complete). The
registry exposes `i18nKeys` per entry and resolves the legacy fields
(`name`, `desc`, …) through `t()` with English fallback, so existing
call sites in `app.js`/`pages.js` needed no changes and a future
complete locale re-resolves on next render. Still English-only and not
to be claimed as translated: tool UIs (`js/tools/*`), Publishing
Passport (`passport.js`), long-form pages (`pages.js`), and registry
`keywords` (search synonyms, not display text).

## Round 8 update (local, unreleased)

Flagged item 1 above is **resolved**: `lib/batch.js` is dynamically
imported only inside the handlers that need it (I05, audio analysis,
C12, E03, E08) via `lib/load-module.js` (retry + success-only cache).
Measured static-graph lazy extra per studio (gzip-9, same method),
Round 8 start → after:

| Studio | Before | After |
| --- | ---: | ---: |
| Image | 52,214 | 21,150 |
| Audio | 46,533 | 13,568 |
| Caption | 46,270 | 13,470 |
| Delivery | 50,850 | 19,457 |
| Video | 17,384 | 21,430 (tool deepening pass 7) |
| Document | 18,230 | 20,921 (tool deepening pass 7) |
| Passport | ~41,740 | 44,192 |

Homepage: 13 files, 210,972 raw / **68,872 gzip** (budget 72,000);
homepage JS ~52,710 gzip (budget 54,000) — includes load-module.js
(770 gzip after comment trim) so studio/Passport loaders retry.
Batch jobs download the same batch bytes as before, just later;
a browser may cache a failed module fetch until reload despite our
retry (documented limitation).

## Round 9 update (worker B, local, unreleased)

Flagged item 2 above is **partly resolved**: the eight long-form/help
page renderers (help, about, privacy, terms, accessibility,
open-source, changelog, roadmap) moved verbatim from `js/pages.js` to
new `js/pages-longform.js`, dynamically imported by `js/app.js` on
those routes only (via `lib/load-module.js` retry, same skeleton +
generation-token race guard as Passport, prefetched on link
hover/focus). `lib/presets.js` stays on the homepage: the home and
workspace pages render workflow preset cards, so it is genuinely
homepage content. Budgets unchanged (test file not in this worker's
ownership); headroom is now ~8% instead of ~2% on homepage JS, which
is the point — concurrent rounds keep growing other files.

Measured static graph (same method; before = this worker's first
measurement, after = same files re-measured, no other file changed
between the two):

| Homepage path | Before raw | Before gzip | After raw | After gzip |
| --- | ---: | ---: | ---: | ---: |
| js/pages.js | 22,299 | 7,882 | 14,580 | 4,664 |
| js/app.js (loader, route map, shared skeleton) | 25,537 | 8,271 | 25,946 | 8,432 |
| All other homepage files (11) | 160,956 | 52,765 | 160,956 | 52,765 |
| **Total (13 files)** | **208,792** | **68,918** | **201,482** | **65,861** |
| of which JS (11 files) | 148,702 | 52,742 | 141,392 | 49,685 |

Net saving: **7,310 raw / 3,057 gzip** on the homepage (JS budget
54,000: headroom 1,258 → 4,315; total budget 72,000: 3,082 → 6,139).
The lazy extra for a first long-form visit is `js/pages-longform.js`
alone: 8,158 raw / 3,676 gzip (its only import, `ui.js`, is already
on the homepage), cached thereafter; hover/focus prefetch usually
hides it. Verified: all eight pages render (twice each, clone-per-
render intact) under a Node DOM stub, `pages.js` remaining exports
import and home renders, full `node --test` green at time of writing.

Modulepreload (item 3) **applied by coordinator in Round 9**:
`index.html` now preloads the first-level graph (paths relative to
index.html):

```html
<link rel="modulepreload" href="js/ui.js">
<link rel="modulepreload" href="js/lib/registry.js">
<link rel="modulepreload" href="js/icons.js">
<link rel="modulepreload" href="js/store.js">
<link rel="modulepreload" href="js/lib/i18n.js">
<link rel="modulepreload" href="js/pages.js">
<link rel="modulepreload" href="js/lib/load-module.js">
```

Do **not** preload `pages-longform.js`, `passport.js` or tool
modules — that would undo the lazy splits. Second-level modules
(`lib/presets.js`, `lib/text.js`, `lib/hash.js`) are candidates only
if request count matters less than the waterfall on slow links.

## Round 15 update (local, unreleased)

Homepage growth from Rounds 10–15 (capabilities section, per-route meta
descriptions, command-center docs/create, design passes) briefly pushed
the homepage to **72,700 gzip — over the 72,000 budget**, caught by the
round7 perf test. Fix was structural, not a budget raise: `js/ui.js`
carried a dead `sha256Hex` wrapper (zero callers; every caller imports
`lib/hash.js` directly) whose import pulled `lib/hash.js` (~2,490 gzip)
onto the homepage graph. Removing it: homepage **70,107 / 72,000 gzip**,
JS **53,066 / 54,000**, CSS **13,084 / 13,200** guard (node zlib gzip-9,
static graph of `js/app.js` + index + CSS, 12 files). `lib/hash.js` is
now lazy-only (tools/Passport/worker). i18n catalogue is 503 keys
(455 at Round 7 + 48). Budgets unchanged.

## Round 16 update (local, unreleased)

Tool deepening passes had grown the shared `js/lib/tool-analysis.js`
(87,240 B raw) past the per-studio lazy-extra guard (image 61,080,
video 56,576 gzip vs 55,000). Structural fix: split into per-studio
`js/lib/analysis-<studio>.js` + `analysis-shared.js`; studio modules
import only their own file, the old path is a tests-only barrel.
Measured after (node zlib gzip-9): lazy extras video 38,990, image
40,721, audio 26,813, caption 25,874, document 32,692, delivery
35,564 — all ≤55,000 with headroom. Homepage **70,988 / 72,000**,
JS **53,901 / 54,000**, CSS **13,130 / 13,200** (design pass 15).
Passport BS.1770 (`lib/loudness.js`) and pdf-lib load lazily only on
audio/PDF asset inspection. Budgets unchanged.

## Round 27 update (local, unreleased)

Compaction round: margins had thinned to CSS 9, homepage JS 56 and
video lazy 102 gzip bytes. Regained structurally, budgets unchanged
(node zlib gzip-9, static-graph method):

| Path | Before | After | Budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| css/styles.css | 13,191 | 12,822 | 13,200 guard | 378 |
| Homepage JS | 53,944 | 51,635 | 54,000 | 2,365 |
| Homepage total | 71,092 | 68,414 | 72,000 | 3,586 |
| Video lazy extra | 54,898 | 44,637 | 55,000 | 10,363 |
| Image lazy extra | 53,800 | 53,800 | 55,000 | 1,200 |
| Audio / caption lazy | 41,870 / 41,357 | 43,750 / 42,832 | 55,000 | ≥11,250 |
| Document / delivery lazy | 51,404 / 51,271 | unchanged | 55,000 | ≥3,596 |

CSS: cascade-proofed dead declarations, merged per-studio token
blocks and identical-body merges (13,191→12,685), then design pass 26
spent 137. Homepage JS: comment consolidation + grep-proven dead
exports; presets/pages/store structural splits were measured and not
taken (importers outside the round's ownership; the inverse preset
split only shifted accounting and broke delivery/passport lazy
budgets — see `tests/round27-compaction.test.mjs`). Video: V10-only
`lib/v10-plan.js` + `lib/capabilities.js` dynamic-import inside V10
(loading state, honest failure + Retry), so opening Video Lab no
longer downloads the export-engine ladder. Next thinnest: image lazy
extra (margin 1,200).

## Round 28 update (local, unreleased)

Image lazy compaction + design pass 27 + tool deepening pass 27
(node zlib gzip-9, static-graph method, budgets unchanged):

| Path | Before | After | Budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| Image lazy extra | 53,800 | 33,769 | 55,000 | 21,231 |
| css/styles.css | 12,822 | 12,966 | 13,200 guard | 234 |
| Homepage JS | 51,635 | 51,635 | 54,000 | 2,365 |
| Homepage total | 68,414 | ~68,558 | 72,000 | ~3,442 |
| Video / audio lazy | 44,637 / 43,750 | 47,175 / 44,395 | 55,000 | 7,825 / 10,605 |
| Document / delivery lazy | 51,404 / 51,271 | 52,336 / 52,394 | 55,000 | 2,664 / 2,606 |
| Caption lazy | 42,832 | unchanged | 55,000 | 12,168 |

Image: `analysis-image.js` split verbatim into four per-tool-group
modules + `image-math.js`, dynamically imported on file pick
(loading state, honest failure, Retry; export bytes hash-identical).
Next thinnest: delivery/document lazy extras (margins ~2.6k) and
CSS (margin 234) — same structural treatment available there
(per-group analysis splits) before any budget discussion.

## Round 29 update (local, unreleased)

Delivery + document lazy compaction + design pass 28 + tool
deepening pass 28 (node zlib gzip-9, static-graph method, budgets
unchanged):

| Path | Before | After | Budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| Delivery lazy extra | 52,394 | 33,249 | 55,000 | 21,751 |
| Document lazy extra | 52,336 | 29,057 | 55,000 | 25,943 |
| css/styles.css | 12,966 | 13,093 | 13,200 guard | 107 |
| Homepage JS | 51,635 | 51,635 | 54,000 | 2,365 |
| Homepage total | ~68,558 | 68,685 | 72,000 | 3,315 |
| Video / audio lazy | 47,175 / 44,395 | 47,651 / 45,171 | 55,000 | 7,349 / 9,829 |
| Caption / image lazy | 42,832 / 33,769 | 43,514 / 33,769 | 55,000 | 11,486 / 21,231 |

Delivery: `analysis-delivery.js` split verbatim into five
per-tool-group modules (+ ZIP writer click-lazy); Document:
`analysis-document.js` into four (+ ZIP/SHA-256 deferred), both
dynamically imported on pick/action (loading state, honest
failure, Retry; export bytes hash-identical). Next thinnest:
video lazy extra (margin 7,349) and CSS (margin 107) — same
structural treatment available there before any budget discussion.

## Round 30 update (local, unreleased)

Video + audio + caption lazy compaction + design pass 29 (node zlib
gzip-9, static-graph method, budgets unchanged):

| Path | Before | After | Budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| Video lazy extra | 47,651 | 27,753 | 55,000 | 27,247 |
| Audio lazy extra | 45,171 | 26,337 | 55,000 | 28,663 |
| Caption lazy extra | 43,514 | 29,421 | 55,000 | 25,579 |
| css/styles.css | 13,093 | 13,040 | 13,200 guard | 160 |
| Homepage JS | 51,635 | 51,635 | 54,000 | 2,365 |
| Homepage total | 68,685 | 68,632 | 72,000 | 3,368 |
| Image / document / delivery lazy | 33,769 / 29,057 / 33,249 | unchanged | 55,000 | ≥21,231 |

Video: `analysis-video.js` split verbatim into five per-tool-group
modules (+ image-math deferred); Audio/Caption: four groups each,
all dynamically imported on pick/action (loading state, honest
failure, Retry; sampled export bytes hash-identical except deepened
V01/V09/A04/A11/C08/C10). CSS consolidated 13,093→12,963 before
design pass 29 spent 77. **All six studios have now had the
structural split; the thinnest lazy margin is image at 21,231.**
Next thinnest overall: CSS (margin 160) — further consolidation is
capped by exact-string/count assertions in earlier design tests.

## Round 31 update (local, unreleased)

CSS compaction + design pass 30 + tool deepening pass 30 +
morning-readiness docs (node zlib gzip-9, static-graph method,
budgets unchanged):

| Path | Before | After | Budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| css/styles.css | 13,040 | 13,019 | 13,200 guard | 181 |
| Homepage JS | 51,635 | 51,635 | 54,000 | 2,365 |
| Homepage total | 68,632 | 68,611 | 72,000 | 3,389 |
| Studio lazy extras | ≤33,769 | unchanged | 55,000 | ≥21,231 |

Compaction alone reached 12,976 gz (margin 224); design pass 30
spent 43. The ≥500 CSS margin target was not met: exact-string/
count assertions in earlier design tests pin roughly half the
file's characters (dead rules, bounded slices, no-hex sections),
capping rendering-identical removal. Unlocking it requires
deliberately revising those pins or a structural CSS split —
neither done silently here. Next thinnest remains CSS (181);
all lazy margins ≥21,231.

## Round 32 update (local, unreleased)

CSS pin revision + compaction + design pass 31 (node zlib gzip-9,
budgets unchanged): css/styles.css 13,019 → 12,526 gz after
rendering-identical compaction (margin 674), → **12,637 gz final
(margin 563)** after design pass 31. The ≥500 margin target missed
in Round 31 is now met, unlocked by deliberately revising earlier
exact-string/count/slice test pins into parsed-declaration,
numeric-contrast and budget assertions (documented per file; dead
rules removed only with recorded proof). Homepage JS unchanged
51,635 gz; studio lazy extras unchanged, all ≤33,769 gz (image
margin 21,231 thinnest). Next thinnest: homepage JS margin 2,365.

## Round 33 update (local, unreleased)

Homepage JS structural split (node zlib gzip-9 per file, static
graph of `js/app.js` — `import`/`export ... from` followed, dynamic
`import()` not; budgets unchanged): `js/ui.js` imported only
`{formatBytes}` from `js/lib/text.js`, dragging the whole
text/rename/readability module onto the homepage. `formatBytes`
moved verbatim to new tiny `js/lib/format.js` (552 raw / 400 gz);
`ui.js` imports it from there and `lib/text.js` re-exports it, so
all existing importers keep the identical function and behaviour.

| Path | Before | After | Budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| Homepage JS | 51,635 | 48,615 | 54,000 | 5,385 |
| Homepage total | 68,229 | 65,467 | 72,000 | 6,533 |
| js/lib/text.js (now lazy-only) | 3,469 | 3,451 | — | — |
| SW precache (per-file gz sum) | 71,339 | 68,319 | — | — |

Net saving **3,020 gz** homepage JS (margin 2,365 → 5,385, target
≥4,000 met); raw homepage JS 153,817 → 146,351. `lib/text.js` is
now lazy-only (tools/Passport/analysis import it directly; it
runtime-caches after first use, and the tool modules were never
precached, so precaching text.js alone never enabled an offline
first tool visit). SW precache swaps `js/lib/text.js` for
shell-critical `js/lib/format.js` (version bump is the
coordinator's). `index.html` modulepreload unchanged: `format.js`
is second-level via preloaded `ui.js`, like `lib/presets.js`.
Lazy-extra accounting (studio graph minus homepage graph) grows
by `text.js`'s 3,451 gz on every studio/Passport route — it is now
counted lazy instead of homepage; cold route bytes are unchanged
apart from 431 gz of split overhead (`format.js` 400 + `ui.js`
comment 49 − `text.js` shrink 18), while homepage-only visits save
the full 3,020. All studio extras stay ≤37,220 gz vs the unchanged
55,000 budget; the per-round lazy targets and the Passport extra
cap (92,000 → 95,500) were re-baselined by exactly that shift with
slack preserved, documented in each test file. No second split taken: the next
candidate (`lib/presets.js` catalogue) needs a `pages.js` import
change outside this round's ownership. Homepage-total after figure
includes design pass 32 CSS (12,895 gz, margin 305 vs 13,200
guard). Next thinnest: CSS margin 305, then homepage JS margin
5,385.

## Round 34 update (local, unreleased)

CSS compaction + design pass 33 + JPEG XL format copy (node zlib
gzip-9, budgets unchanged): css/styles.css 12,895 → 12,725 gz after
46 rendering-identical transforms (margin 475) → **12,886 gz final
(margin 314)** after design pass 33 spent 161. The ≥600 CSS margin
target was not met: quantified pin blockers (section markers
117 gz, forced-colours declarations ~42 gz, attribute quoting and
media short forms ~25 gz) and gzip-negative variable extractions
cap rendering-identical removal; reaching 12,600 needs deliberate
pin revision, live-content removal, or a budget raise — decision
left to owner, none taken silently. Homepage JS unchanged in
structure (margin 5,385 from Round 33; JXL copy adds a few bytes to
the i18n catalogue). Studio lazy extras unchanged in structure,
all ≤55,000 gz. Next thinnest remains CSS (314).

## Round 35 update (local, unreleased)

Vendor-pseudo selector splits + compaction + design pass 34
(node zlib gzip-9, budgets unchanged): css/styles.css 12,886 →
12,907 gz after splits (margin 293) → 12,859 after
rendering-identical compaction → **12,895 gz final (margin 305)**
after design pass 34. Caption translation engine + panel are
lazy-only (caption-translate.js 4,075 gz + caption-translate-ui.js
2,395 gz, loaded when C09 opens); caption studio static graph
stays within its 35,500 target, homepage graph untouched.
Studio lazy extras ≤55,000 gz. Next thinnest remains CSS (305).

## Round 36 update (local, unreleased)

Web Install + JPEG XL verification + CSS consolidation + design
pass 35 (node zlib gzip-9, budgets unchanged): css/styles.css
12,895 → 12,818 gz after rendering-identical consolidation
(margin 382) → **12,893 gz final (margin 307)** after design
pass 35. Homepage JS 48,630 → 49,581 gz (budget 54,000, margin
4,419; early install-prompt capture hook + 14 shell keys);
install.js 3,249 gz is lazy-only (dynamic import from Settings,
runtime-cached, not precached, off homepage graph). Image lazy
extra 38,748 gz (budget 55,000). Studio lazy extras ≤55,000 gz.
Next thinnest remains CSS (307).

## Round 39 update (local, unreleased)

Large-files queue + CSV BOM/PDF transliteration + design pass 38
(node zlib gzip-9, budgets unchanged): css/styles.css 12,896 →
12,894 gz after rendering-identical consolidation → **12,930 gz
final (margin 270 vs 13,200 guard)** after design pass 38
(margin-floor pin 300→250 documented in design tests). Homepage
JS 50,940 gz (budget 54,000, margin 3,060); homepage total
67,827/72,000 gz. Studio lazy extras: video 31,204, image
39,670, audio 29,788, caption 34,014, document 32,808, delivery
38,477 (within its 38,500 target) — all ≤55,000. Passport lazy
extra 99,876 gz; cap re-baselined 98,500 → 101,000 with slack
preserved (per-kind gating + cancel/progress + PDF
transliteration growth, documented in
`tests/round23-i18n.test.mjs`). Next thinnest remains CSS (270).

## Round 40 update (local, unreleased)

Freeze rehearsal + design pass 39 + tool deepening pass 39
(node zlib gzip-9, budgets unchanged): css/styles.css 12,930 →
12,914 gz after rendering-identical consolidation → **12,943 gz
final (margin 257 vs 13,200 guard)** after design pass 39.
Homepage JS unchanged at 50,940 gz (budget 54,000, margin 3,060;
shell JS untouched in Round 40). Studio lazy extras remain
≤55,000 gz (analysis-module growth only, within lazy targets
asserted by tests). Passport lazy extra 99,876 gz vs 101,000 cap.
Next thinnest remains CSS (257).

## Round 41 update (local, unreleased)

CSS structural compaction + design pass 40 + tool pass 40 + UX
audit (node zlib gzip-9, budgets unchanged): css/styles.css
12,943 → 12,697 gz after rendering-identical structural
compaction (margin 503) → **12,714 gz final (margin 486 vs
13,200 guard)** after design pass 40. Homepage JS 50,656 gz
(budget 54,000, margin 3,344; UX additions offset by comment
condensation). Studio lazy extras remain ≤55,000 gz
(analysis-module growth only, within lazy targets asserted by
tests). Passport lazy extra 99,876 gz vs 101,000 cap. Next
thinnest remains CSS (486).

## Round 44 update (local, unreleased)

Passport lazy structural split + design pass 43 + tool pass 43
(node zlib gzip-9, budgets unchanged). Rounds 42–43 (not
separately recorded here): CSS reached 12,756 gz (margin 444)
and passport lazy extra 102,490 gz vs 102,500 cap (margin 10).
Round 44 moved the Passport exports builders + pdf-writer out
of the static graph into lazy `js/lib/passport-exports.js`:
passport lazy extra **102,490 → 85,678 gz, margin 16,822** vs
the unchanged 102,500 cap — no budget raised, no re-baseline.
CSS 12,756 → **12,799 gz final (margin 401 vs 13,200 guard)**
after design pass 43. Studio lazy extras remain ≤55,000 gz
(analysis-module growth only, within lazy targets asserted by
tests). Next thinnest remains CSS (401).

## Round 48 update (local, unreleased)

CSS compaction + design pass 47 + tool pass 47 + i18n re-audit
(node zlib gzip-9, budgets unchanged). CSS 12,904 → 12,699 gz
(margin 501) after rendering-identical compaction → **12,741 gz
final (margin 459 vs 13,200 guard)** after the audio-player
shell. Homepage JS **50,664/54,000 gz (margin 3,336)**; homepage
total ~67,525/72,000. Studio lazy extras video 31,950 / image
40,486 (14 gz under its 40,500 target — flagged, not
re-baselined) / audio 30,545 / caption 35,292 / document 33,600
/ delivery 39,447 (budget 55,000 each). Next thinnest remains
CSS (459).

## Round 47 update (local, unreleased)

Security audit pass 3 + design pass 46 + tool pass 46 (node
zlib gzip-9, budgets unchanged). CSS 12,798 → **12,904 gz
(margin 296 vs 13,200 guard)** after the number-input spin
key; next thinnest remains CSS (296). Homepage JS stays
within its 54,000 budget (test-enforced); studio lazy extras
≤55,000 each; delivery extra target re-baselined
39,000 → 39,500 for security fixes in the shared graph
(measured ~39.5k, documented in the lazy test, hard budget
untouched).

## Round 46 update (local, unreleased)

Accessibility audit pass 2 + design pass 45 + tool pass 45
(node zlib gzip-9, budgets unchanged). Homepage JS
50,712 → **50,333/54,000 gz (margin 3,667)** after comment
condensation offset the announcer/focus additions; studio
lazy extras remain ≤55,000 each, delivery extra kept under
its 39,000 target by comment condensation (budget not
raised). CSS 12,795 → **12,798 gz (margin 402 vs 13,200
guard)** after the 24px checkbox target. Next thinnest
remains CSS (402).

## Round 45 update (local, unreleased)

Performance audit of every route graph + Passport inspection
split + design pass 44 + tool pass 44 (node zlib gzip-9,
budgets unchanged). Route graphs: homepage JS 50,712/54,000;
studio lazy extras video 31,204 / image 39,670 / audio 29,788
/ caption 34,014 / document 32,808 / delivery 38,725 (budget
55,000 each); long-form extra 15,692; workspace = homepage
graph. Passport lazy extra **85,460 → 70,955 gz, margin
31,545** vs unchanged 102,500 cap after moving asset
inspection (+ hash/captions/audio-math) into lazy
`js/lib/passport-inspect.js` loaded on first asset add; SW
precache 71,796 → 68,123 gz. Honest cost: first add downloads
the 16,031 gz inspect chunk. CSS 12,799 → **12,795 gz final
(margin 405 vs 13,200 guard)** after design pass 44. Next
thinnest remains CSS (405); next split candidates measured:
`zip.js` (Passport graph), `project-organize.js`, per-tool
image split.

## Round 49 update — image studio split (local, unreleased)

Image lazy structural split (node zlib gzip-9 per file, static
import graph of `js/tools/image.js` minus homepage graph, budgets
and targets unchanged): the 15 handler bodies moved verbatim from
`js/tools/image.js` into four per-tool-group build modules
(`js/tools/image-encode.js` I01/I02/I15, `image-geometry.js`
I03/I04/I09/I12, `image-inspect.js` I06/I07/I08/I10/I11,
`image-compose.js` I05/I13/I14 — same groups as the Round 28
analysis split), dynamically imported on first file pick in a tool
of that group via `createLazyLoader` + the existing `loadAnalysis`
loading/failure/Retry UI. The picker shell stays in `image.js` and
renders on tool open, so first paint is unchanged; the group's
analysis module starts loading in parallel with the build group.

| Path | Before | After | Target/budget | Margin after |
| --- | ---: | ---: | ---: | ---: |
| Image lazy extra | 40,486 | 26,472 | 40,500 target / 55,000 budget | 14,028 / 28,528 |
| js/tools/image.js | 26,670 | 12,613 | — | — |

Honest cost: first pick in a group downloads that group's build
chunk (encode 3,661 / geometry 4,346 / inspect 6,494 / compose
5,835 gz) before the tool body renders; repeat picks and other
tools in the group reuse the cached module, and the four chunks
are runtime-cached after first use like the other lazy modules
(not precached). Total shipped bytes grow by the split overhead
(headers/imports/wrappers); no budget or target was raised, and
the 40,500 target's 14 gz margin is now 14,028.

## Round 50 update — design pass 49 (local, unreleased)

CSS 12,784 → **12,827 gzip-9** (design pass 49 `.drop-hint`
material plaque, spend 43), margin **373** vs unchanged 13,200
guard. Homepage JS unchanged (shell JS untouched Round 50);
studio lazy extras remain ≤55,000 gz (test-enforced). No budget
or target raised.

## Round 55 update — UX audit 2 + design pass 54 (local, unreleased)

CSS 12,893 → **12,905 gzip-9** (design pass 54 `.command-foot`
material tray, net spend 12 after grouping the shared
border/gradient/shadow triple), margin **295** vs unchanged 13,200
guard. Homepage JS 50,813 → **52,092 gzip-9, margin 1,908** vs
unchanged 54,000 budget — spend is the offline banner, slow-load
escalation, lazy-chunk/locale failure recovery and the
Data-Saver/2g prefetch gate (user-friendliness audit 2);
margin-floor pins re-baselined 3,000→1,800 with documented reasons,
budget not raised. Studio lazy extras ≤42,494 gz vs 55,000
budgets. (Rounds 51–54 budget movements are recorded in
CHANGELOG.md/DEPLOYMENT.md; this section resumes the per-round
log at Round 55.)

## Round 56 update — homepage JS split + design pass 55 (local, unreleased)

Homepage JS 52,092 → **49,947 gzip-9, margin 4,053** vs unchanged
54,000 budget (node zlib gzip-9, static graph of `js/app.js`):
command center → lazy `js/command-center.js` (3,169 gz first-open
cost) and favorites/recent/settings → lazy `js/pages-secondary.js`
(2,193 gz first-visit cost), both runtime-cached after first use,
neither precached or modulepreloaded; homepage-only visitors
download neither. Margin-floor pins raised 1,800 → 3,500
(documented in tests). CSS 12,905 → **12,925 gz, margin 275** vs
unchanged 13,200 guard (design pass 55 `.hero-actions` tray).
Studio lazy extras ≤55,000 gz. No budget or target raised.

## Round 57 update — design pass 56 (local, unreleased)

CSS 12,925 → **12,941 gzip-9, margin 259** vs unchanged 13,200
guard (design pass 56 `.breadcrumb` tray). Homepage JS unchanged
49,947 gz, margin 4,053 vs 54,000. Studio lazy extras ≤55,000 gz.
No budget or target raised. (Recorded Round 58 docs sweep; numbers
from CHANGELOG.md Round 57.)

## Round 58 update — CSS compaction + design pass 57 (local, unreleased)

Rendering-identical compaction 12,941 → **12,691 gzip-9, margin
509** (≥500 target met before design spend); design pass 57
(`.card-grid` tray, 13 shipped creation sites) spends 15 gz.
Final CSS **12,706 gzip-9, margin 494** vs unchanged 13,200 guard.
Homepage JS unchanged 49,947 gz, margin 4,053. Studio lazy extras
video 35,071 / image 29,519 / audio 33,592 / caption 38,656 /
document 36,771 / delivery 42,494 gz, all ≤55,000. No budget or
target raised.

## Round 59 update — design pass 58 + freeze rehearsal 3 (local, unreleased)

Design pass 58 (`.page-section` material tray, 48 `section()` calls
plus related-tools on every tool page) spends 20 gz: CSS
12,706 → **12,726 gzip-9, margin 474** vs unchanged 13,200 guard.
Homepage JS unchanged 49,947 gz, margin 4,053. Studio lazy extras
video 35,071 / image 29,519 / audio 33,592 / caption 38,656 /
document 36,771 / delivery 42,494 gz, all ≤55,000. No budget or
target raised.
