# Bengali (bn) locale readiness + RTL static audit — Round 25

**Status: bn does not exist in Finalora.** It is not translated, not
registered, not selectable in Settings, not honoured from hand-edited
storage, and no Bengali catalogue file ships. English is the only
complete locale. This document measures what a real, complete Bengali
locale would require, proves the plumbing can carry it
(`tests/round25-i18n.test.mjs`, TEST-ONLY fixture — no Bengali text was
machine-translated or shipped), and audits RTL readiness statically.
Bengali is a **left-to-right** language (`dir:'ltr'`); the RTL audit is
for a future RTL locale, not for bn.

## 1. Catalogue inventory (measured Round 25)

Extraction is complete (Rounds 17–24); translation is not started.
Every key below must exist in Bengali before `complete:true` may be set.

| Catalogue | File | Keys | Placeholder keys | Legacy `(s)` strings | English words ≈ |
|---|---|---:|---:|---:|---:|
| Shell + registry | `js/lib/i18n.js` | 503 | 26 | 0 | 2,732 |
| Caption Studio | `js/lib/i18n-caption.js` | 342 | 107 | 25 | 1,773 |
| Audio Lab | `js/lib/i18n-audio.js` | 317 | 70 | 12 | 1,681 |
| Delivery Studio | `js/lib/i18n-delivery.js` | 375 | 83 | 23 | 2,098 |
| Video Lab | `js/lib/i18n-video.js` | 366 | 85 | 6 | 2,031 |
| Image Studio | `js/lib/i18n-image.js` | 370 | 92 | 6 | 2,022 |
| Document Lab | `js/lib/i18n-document.js` | 348 | 101 | 24 | 1,805 |
| Passport/Projects | `js/lib/i18n-passport.js` | 510 | 189 | 46 | 4,404 |
| Long-form pages | `js/lib/i18n-longform.js` | 238 | 24 | 0 | 3,422 |
| **Total** | | **3,369** | **777** | **142** | **≈21,968** |

Only 8 keys are plural objects today (all shell); the 142 legacy
`"(s)"` strings are plain strings in English and must become plural
objects (or count-free rewrites) in Bengali — the gate now accepts a
plural object where English has a string, provided every form carries
exactly the English placeholders.

## 2. What stays English even after a complete bn UI

A `complete:true` bn locale localises the UI catalogues above. These
surfaces are **not** in any catalogue and remain English unless
separately extracted — the Settings copy and §23 must keep saying so:

- **Exports/report bodies**: JSON/CSV/Markdown/HTML/PDF record bodies,
  CSV header rows, report tool/limitations fields (per-catalogue scope
  notes in each `i18n-*.js` header enumerate them). Some catalogue
  strings are dual-use and would localise inside exports too; the
  export *structure* would not.
- **Check states** (`Passed/Warning/Failed/Not tested/Unsupported/
  Not applicable`, `CHECK_STATES` in `js/lib/presets.js`): stored and
  exported values, not display keys. Localising display requires a
  state→label map; stored values must stay stable for import compat.
- **Preset names/guidance and check labels** (`WORKFLOW_PRESETS`,
  `CHECK_DEFS` in `js/lib/presets.js`): English data, also stamped
  into exports as provenance.
- **Registry search keywords** (`keywords` in `js/lib/registry.js`):
  command-center synonyms are English; a Bengali user searching in
  Bengali finds only translated names/descriptions, no synonyms.
- **Download filenames** and slug tools: E02 slugification strips
  non-Latin by design (readable filenames); Passport export base names
  already preserve Bengali project names (`exportBaseName`).
- **Analysis verdict/reason strings** from `js/lib/analysis-*.js`
  displayed as-is in several studios (see catalogue scope notes).
- **Units/abbreviations**: `formatBytes` localises the mantissa only
  (`১.৫ KB`); `B/KB/MB`, `dBFS`, `LUFS`, format names stay Latin —
  standard practice, but it is a decision to record, not an accident.

## 3. Plumbing proof (Round 25) and the one gate fixed

`registerMessages` refuses unregistered locales by design, so bn
plumbing cannot be exercised in shipped code until bn is complete.
The Round-25 test therefore imports a **source-transformed copy** of
`js/lib/i18n.js`: identical code, registry data swapped for a `bn`
entry labelled `TEST ONLY fixture — not Bengali` and a generated shell
fixture (`TEST ONLY [key] {placeholders}`). Anchors are asserted to
occur exactly once, so the transform fails loudly if the registry
shape changes. A pure-factory refactor was rejected: it would churn
every export and add homepage bytes to prove what the transform
already proves, and any shipped test locale would risk becoming
selectable. Proven against the shipped code paths:

- lazy namespace registration (English first, then bn);
- exact key-set completeness (missing/extra key refused whole,
  refusal does not poison the namespace);
- placeholder parity per form (dropped/invented `{count}` refused);
- plural selection with bn rules; interpolation; fallback
  requested → English → key (never blank; fallback English text still
  formats number params in the requested locale);
- hostile keys (`__proto__`, `constructor.x`, wrong namespace, blank,
  null) refused, prototype unpolluted;
- identical re-registration idempotent, conflicting refused whole;
- shipped code: bn/`bn-BD`/test codes unselectable via
  `availableLocales`, `setLocale`, `registerMessages`, hand-edited
  `finalora:locale` storage, and `formatNumber(…,'bn')` falls back to
  English grouping rather than inventing Bengali digits.

**Defect fixed in `js/lib/i18n.js`:** the completeness gate enforced
key-set only — a future bn catalogue dropping `{count}`, or using a
plural category bn does not have, would have registered and silently
lost values at render. `registerMessages` now also enforces per-form
placeholder parity against English and plural categories from
`Intl.PluralRules(code)`. Homepage cost ≈ +142 B gz on `i18n.js`;
the Round-24 budget test still passes, with thin margin — coordinator
to re-measure after concurrent Round-25 CSS/tool work lands.

**Defects found (1–2 fixed at Round-25 integration; 3 recorded):**

1. Settings language handler re-render — **fixed Round 25**:
   `js/pages.js` now dispatches `finalora:locale-change` and
   `js/app.js` answers with `applyLocale(); buildDock(); route();`,
   mirroring the cross-tab storage handler, so page body, dock and
   command center re-render in the new locale immediately.
2. Sorting collation — **fixed Round 25**: project sort
   (`js/pages.js`) and Passport asset sort (`js/passport.js`) now use
   the selected locale (`localeCompare(…, getLocale())` /
   `Intl.Collator(getLocale())`), not the browser default.
3. `setLocale('bn-BD')` is refused even once `bn` is registered
   (exact codes only), while `resolveLocale('bn-BD')` → `'bn'` and
   persisted `bn-BD` would load as bn. Harmless (Settings offers exact
   codes) but should be a recorded decision.

## 4. Bengali language facts (verified in Node 24 / ICU)

- **Plurals:** `Intl.PluralRules('bn')` categories are `one`, `other`
  — same set as English, different rule: `one` covers **0 and 1**
  (and fractions < 1), `other` covers 2+. The `one` form must read
  correctly for zero; translators must not copy the English
  singular/plural split. Verified: `select(0)='one'`,
  `select(1)='one'`, `select(2)='other'`.
- **Numbers:** default `bn` numbering is Bengali digits with **lakh
  grouping**: `1234567.89` → `১২,৩৪,৫৬৭.৮৯`. Decimal separator stays
  `.`. Registering plain `bn` (not `bn-BD`) also covers `bn-BD`/
  `bn-IN` users via `resolveLocale`. **Decision needed before
  translation:** Bengali digits everywhere (current automatic
  behaviour for number params) vs Latin digits (`bn-u-nu-latn`,
  common in Bangladeshi tech UI) — this changes `formatNumber` and
  every `{count}` rendering, and must be consistent with dates.
- **Dates:** `Intl.DateTimeFormat('bn')` gives Bengali month names and
  digits (`১৮ ডিসে, ২০২৬`), with Latin `PM` in time style. No
  Bengali-calendar conversion is performed or should be implied.
- **Bytes:** mantissa localises, unit stays Latin (§2).
- **Collation/search:** `Intl.Collator('bn')` orders Bengali correctly;
  search matching is substring on lowercased text — Bengali has no
  case, so matching works, but synonyms are English (§2).

## 5. Fonts, rendering, layout risks

- **Fonts:** the stack is system-only (`system-ui, …, "Noto Sans",
  sans-serif`; no webfont, CSP `self` only). Bengali will render in
  the platform's Bengali font (Noto Sans Bengali on Android/ChromeOS,
  Kohinoor Bangla on Apple, Nirmala UI on Windows) — coverage is good
  on current systems, but weight/quality varies and there is no
  fallback control. Shipping a subset Bengali webfont is a
  size/licence decision (slow-connection audience); do not add one
  silently.
- **Shaping:** conjuncts, reph/ya-phala and vowel signs need correct
  complex-text shaping — browsers do this, but **letter-spacing breaks
  it** (disconnects the headline stroke). The CSS has 19
  `letter-spacing` declarations (eyebrow `.24em`, hero layer names,
  Passport card, headings with negative tracking) and 3
  `text-transform:uppercase` (harmless: no Bengali case). A
  `:lang(bn)` guard zeroing letter-spacing is required before bn
  ships; same for any future Indic locale.
- **Line-height:** body `1.55`, headings `1.05–1.3`. Bengali ascenders/
  descenders and stacked conjuncts clip sooner than Latin at tight
  leading — hero `h1` at `1.05` is the risk. Needs rendered checks
  with real text, not fixture strings.
- **Text expansion:** budget +20–35% length vs English for UI strings
  (planning figure, to verify with real translation). Tight spots:
  command dock labels, tool cards, table headings, buttons in tool
  shells, the hero Passport card. `overflow-wrap:anywhere` is already
  broad, which prevents blowouts but can break Bengali words
  mid-conjunct — acceptable fallback, not a design.
- **Mixed direction runs:** tool codes (`V06`), formats (`SRT`),
  hashes and filenames inside Bengali sentences are LTR runs in LTR
  text — no bidi controls needed for bn itself, but placeholder
  values that are user filenames can contain RTL text; `dir=auto` on
  user-content slots is the future-proofing, unimplemented today.

## 6. Filenames, Unicode, PDF, CSV

- Passport export base names preserve Bengali (`exportBaseName`);
  JSON/HTML/ZIP preserve exact text. ZIP entries with Bengali names
  depend on the reader honouring UTF-8 flags — verify with real
  Bengali filenames in common unzip tools before claiming support.
- **PDF:** `js/lib/pdf-writer.js` uses Helvetica core font,
  WinAnsiEncoding. Bengali text in a Passport PDF becomes `?`/
  transliteration stand-ins (the PDF itself states this). A bn UI
  makes this user-visible: either embed a Bengali font subset
  (size/licence/shaping work — pdf-lib does no complex shaping, so
  conjuncts would render wrong even with a font) or state plainly in
  bn that the PDF report is English/WinAnsi-limited and JSON/HTML
  carry exact text. Do not ship bn implying PDF parity.
- **CSV:** no BOM (`downloadText` in `js/ui.js`); spreadsheet apps may
  mis-decode Bengali CSV as ANSI. BOM decision belongs with the bn
  launch, tested in Excel/Sheets.
- Normalisation: user Bengali input (project names, captions) should
  be treated as NFC; no normalisation is applied today — search and
  duplicate detection can miss canonically-equivalent strings.

## 7. Download-size architecture (blocker to plan, not discover)

The English shell catalogue lives inside `js/lib/i18n.js` on the
homepage graph. Adding a Bengali shell (503 keys, ≈18k English chars;
Bengali script is 3 bytes/char in UTF-8) inline would add an estimated
7–10 KB gz to **every** visitor and break the 72 KB/54 KB homepage
budgets. Likewise, bn studio catalogues must not be appended to the
existing lazy files (every studio visitor would download both
languages). Required shape before translation starts:

- shell: English stays inline (default + no-JS fallback); bn shell is
  a separate module dynamically imported only when bn is selected/
  persisted, registered before first render of a bn session;
- studios/Passport/long-form: `i18n-<ns>-bn.js` modules imported only
  for bn, each importing/registering its English catalogue first
  (gate order), then bn;
- service worker: bn modules runtime-cached like current lazy
  catalogues, not precached for English users;
- budgets re-measured with real Bengali text, per locale.

**Status Round 26: architecture implemented, still no bn locale.**
The required shape now exists and is test-locked
(`tests/round26-i18n.test.mjs`, TEST-ONLY fixture, no Bengali text):

- `registerMessages('shell', code, messages)` accepts a complete
  shell catalogue for a registered locale: `'shell'` is the one
  principled exception to the namespace-prefix rule (shell keys span
  `meta./nav./home./…`), gated on the exact inline English shell
  key set, per-form placeholder parity, plural categories and the
  hostile-key guards; no lazy namespace may claim a shell key, and
  re-registering the inline English shell is a no-op only when
  identical. `translate()` resolves the lazy shell with the usual
  requested → English → key fallback.
- `js/lib/i18n-locale-loader.js` (itself dynamically imported only
  for a non-English locale) holds `LOCALE_CATALOGUE_LOADERS`
  (`{en:{}}` today — English shell inline, English namespaces
  studio-imported) and `ensureLocaleCatalogues(code, namespaces?)`:
  shell first, then requested namespaces, English catalogue first
  per namespace (module import side-effect or exported
  `englishMessages`), idempotent/concurrent-safe, failures not
  cached so retries work. A future locale adds one registry entry
  plus thunks dynamically importing `i18n-shell-<code>.js` /
  `i18n-<ns>-<code>.js`; those specifiers stay out of the static
  homepage graph.
- `js/app.js` renders through one locale gate: English synchronous
  as before; a persisted/selected/cross-tab non-English locale
  loads its shell before first render. On load failure the session
  falls back to English (`useEnglishFallback`) with the persisted
  preference kept for retry — never blank, never a partially
  applied shell (registration is whole-or-refused).
- Homepage cost measured Round 26 (gzip-9, Rounds 7/17–24 method):
  70,694 → 71,092 B total (integrated with design pass 25) (budget 72,000), JS 53,556 → 53,944 B
  (budget 54,000 — thin margin, re-measure at integration); the
  loader module (~2.5 KB gz) is off the homepage graph. The service
  worker already runtime-caches `.js` modules and precaches neither
  the loader nor per-locale catalogues (version bump is the
  coordinator's, as precached `app.js`/`i18n.js` changed).
- Remaining before any bn claim: the §8 translation itself, the
  `bn` registry + loader-thunk entries, studio/Passport/long-form
  entry points ensuring their namespace for bn, and budgets
  re-measured with real Bengali text. bn remains unregistered and
  unselectable in shipped code.

## 8. Translation workflow and acceptance gates

3,369 keys / ≈22k English words is a professional translation project,
not a string swap. Minimum honest process:

1. **Glossary first**: studio/tool names (keep `Video Lab` etc. or
   translate?), Passport, check states, units, "locally/in your
   browser" privacy phrasing, formal vs informal register (আপনি).
   Decisions recorded; tool codes and format names never translated.
2. **Human translation + independent review** by a second Bengali
   speaker; machine translation alone does not meet the completeness
   claim. Long-form pages (Help/Privacy/Terms) need legal-meaning
   review, not just fluency.
3. **Per-catalogue tests** mirroring Rounds 17–24: referenced ==
   catalogue, placeholder parity, plural forms for `one` (0/1) and
   `other`, no English leftovers except glossary-approved terms.
4. **Rendered QA with real text**: every studio + Passport + Settings
   at phone and desktop widths, letter-spacing guard, line-height,
   expansion, Bengali-digit decision applied consistently, screen
   reader pass with `lang="bn"`.
5. **Exports honesty**: PDF/CSV/filename limits (§6) stated in bn UI;
   check-state/preset English (§2) stated or extracted.
6. **Maintenance commitment**: every future English key change needs a
   bn update in the same round or the key-set gate blocks release —
   that is the gate working as designed; budget for it.
7. Only then: register `bn:{label:'বাংলা',dir:'ltr',complete:true}`,
   Settings offers it automatically, §23/ROADMAP Phase G updated,
   and the Round-25 fixture test is replaced by real-catalogue tests.

## 9. RTL static audit (no rendered claim)

No RTL locale exists, so nothing here is rendered verification.
Static scan of `css/styles.css` (660 rules), `index.html`, `js/`:

**Guarded / mirror-safe (test-locked in Round 25):**

- Flow layout is logical: zero `margin-left/right`,
  `padding-left/right`, `text-align:left/right`, `float/clear`;
  `margin-inline`/`padding-inline`/`border-inline`/`inset-inline`
  in use throughout.
- 12 `[dir="rtl"]` guard rules: range inputs forced `direction:ltr`,
  skeleton sweep reversed, nav underline `transform-origin:right`,
  studio-hero/tool-head and command-item/table-row inset edge shadows
  mirrored (`inset -6px/-3px`), progress gradient flipped to
  `-90deg`, eyebrow rule reordered, hero tilt variable flipped.
- Symmetric physical pairs (`.top-nav a::after`,
  `.dock-item.active::after`, `.hero-floor` left+right;
  `.command-dock` `left:50%` + `translateX(-50%)`) mirror by
  construction. `applyLocale` sets `<html lang/dir>` from the
  registry; static HTML hardcodes neither `dir` nor an RTL claim.

**Risks / unguarded (1 and 3 fixed at Round-25 integration):**

1. **Dock keyboard** — **fixed Round 25**: `js/app.js` now consults
   `document.documentElement.dir`; in RTL `ArrowLeft`→next and
   `ArrowRight`→previous, matching the reversed visual order
   (ArrowUp/Down unchanged).
2. **Hero composition** (`.hero-layer` `left:0`/offsets,
   `border-right`, `transform-origin:left`, `.hero-passport`
   `right:0`, layer corner radii, fold triangle, shine `translateX`,
   `135deg` gradients, offset shadows): decorative `aria-hidden`
   artwork stays LTR-anchored while the grid flips around it. Likely
   acceptable as artwork, but flex rows inside layers flip icon/text
   order — needs a rendered decision, not an assumption.
3. **Card corner mark** — **fixed Round 25**:
   `:is(.tool-card,.studio-card)::after` now uses
   `inset-inline-end:14px` (trailing corner in both directions;
   LTR rendering identical).
4. **Asymmetric radii/shadows/gradients** elsewhere
   (`.safe-zone span`, layer radii, 47 angled gradients, body radial
   glows at `85%`/`-10%`): mostly ambient; classify per-component
   when an RTL locale is real.
5. **Canvas labels** (`js/tools/video.js` `textAlign:'left'/'right'`
   safe-zone guides): physical by design for a video frame; correct
   to keep, recorded here so it is not "fixed" blindly.
6. No `unicode-bidi`/`dir=auto` on user-content slots (filenames,
   project names) — bidi spoofing/confusion risk once RTL text is
   common; same item as §5 mixed runs.

**Verdict:** RTL readiness is real but partial — logical layout +
targeted guards, unverified rendered, with the dock-arrow defect and
hero/card decisions open. That matches COMPLIANCE §23 "Partial";
nothing in this audit upgrades it.
