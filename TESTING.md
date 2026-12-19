# Testing

## Automated (run anywhere, no dependencies)

```bash
node --test 'tests/*.test.mjs'
for f in $(find js tests -name '*.js' -o -name '*.mjs'); do node --check "$f"; done
```

Suites:

- `tests/finalora.test.mjs` — core pure logic: registry counts (75 tools,
  6 studios), caption parse/convert/shift/repair/merge, text/slug/rename,
  ZIP structure + CRC32 known value, audio math, image palette/presets,
  workflow presets and check states.
- `tests/expanded-logic.test.mjs` — edge cases: caption BOM/CRLF/VTT
  blocks/settings, timestamp and shift clamp/drop behaviour, analysis
  guards, slug/rename/format edges, ZIP UTF-8 names and central-directory
  integrity, audio silence/correlation/gain/fade/trim/WAV, palette
  transparency, preset/check-definition integrity.
- `tests/passport.test.mjs` — Publishing Passport: corrupt/hostile project
  normalisation, check-state integrity (all-assets evaluation, missing
  facts never pass, manifest/report need a real export, imported records
  cannot pass), import validation (formats, ID collisions, caps), and
  export correctness (manifest completeness, CSV formula-injection guard,
  HTML escaping).
- `tests/registry-handlers.test.mjs` — registry structure (unique IDs,
  valid studios/routes/fields) and handler integrity: every one of the 75
  registry IDs has exactly one function handler, verified both by importing
  the six tool modules in Node and by statically scanning them for handler
  keys.

Later suites (rounds 4–11) add worker protocol, OPFS, PDF writer, i18n,
store merge, batch lazy-split, design/contrast token parsing, static
accessibility audit, V10 fallback-ladder logic, security/CSP/SRI guards and
parser fuzzing, and per-round tool pure logic — 355 tests total at Round 12.

What this proves: pure logic and wiring integrity. What it does **not**
prove: browser decoding/encoding, downloads, IndexedDB behaviour, layout,
contrast, keyboard flow, or performance. Those need the manual matrix below
and must stay labelled UNVERIFIED in `docs/VERIFICATION.md` until done.

## CI status (honest)

`.github/workflows/ci.yml` exists in the repository working tree and defines
tests, syntax checks, registry count, placeholder/secret greps and
static-asset checks. It has **not** been pushed yet — the GitHub App used
for pushing lacks the workflows permission — so CI is not active on GitHub
and no green CI run is claimed. Activating it is Roadmap Phase A. CI
validates; it does not deploy (GitHub Pages serves `main`/root).

## Manual / browser (required before live claims)

Synthetic-file operations per studio (valid, malformed, empty, oversized),
downloads opened and checked, console errors, network inspection
(local-only proof), keyboard walkthrough, mobile layouts (including 320px),
light/dark themes, reduced motion, direct/refreshed routes. Record results
in `docs/VERIFICATION.md` and `docs/QUALITY-LEDGER.md` with date, browser,
and revision. Lab performance checks must be labelled as lab, not field
Core Web Vitals. If a browser view cannot observe something (for example
console errors), record that explicitly instead of claiming it is clean.
