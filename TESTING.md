# Testing

## Automated (run anywhere)
```bash
node --test 'tests/*.test.mjs'   # pure logic: captions, text, ZIP/CRC32, audio math, palette, registry=75, presets
for f in $(find js tests -name '*.js' -o -name '*.mjs'); do node --check "$f"; done
```
CI (`.github/workflows/ci.yml`) runs tests, syntax checks, registry count, placeholder/secret greps and static-asset checks on push to `main` and PRs. CI validates; it does not deploy (Pages serves `main`/root).

## Manual / browser (required before live claims)
Synthetic-file operations per studio, downloads, console errors, network inspection (local-only proof), keyboard walkthrough, mobile layouts, light/dark, reduced motion. Record results in docs/VERIFICATION.md and docs/QUALITY-LEDGER.md. Lab performance checks must be labelled as lab, not field Core Web Vitals.
