# Finalora — Create. Refine. Deliver.

![Finalora logo](assets/logo.svg)

**Live site:** https://tahdaikhhui.github.io/Finalora/ *(GitHub Pages, `main` branch / root — verify after each deploy; do not assume live from a push alone.)*

Finalora is a privacy-first digital content preparation, quality control and professional delivery workspace. Inspect, refine, organize and prepare video, images, audio, captions and documents — locally in your browser.

## What's inside

- **75 tools** across six studios: Video Lab (12), Image Studio (15), Audio Lab (12), Caption Studio (12), Document Lab (12), Delivery Studio (12).
- **Publishing Passport** — project-level QC with real checks (Passed / Warning / Failed / Not tested / Unsupported / Not applicable), JSON/CSV/printable/ZIP exports.
- **Creative Command Dock** + Ctrl/Cmd+K command center, favorites, recent tools, porcelain/graphite themes.
- **Local projects** in IndexedDB with backup export/import. No account, no uploads, no tracking.

## Privacy in one paragraph

Files are processed on your device (Canvas, Web Audio, Web Crypto, IndexedDB). The only external fetch is pinned pdf-lib/pdf.js **library code** from cdnjs (SRI-verified), loaded only when you open Document Lab tools. Document contents never leave the device. See [PRIVACY.md](PRIVACY.md).

## Run locally

No build step, no dependencies to install:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Test

```bash
node --test 'tests/*.test.mjs'
```

## Architecture

Static site, modular vanilla JavaScript (ES modules), hash routing, relative paths — deployable as-is from the repository root on GitHub Pages (`main` / root, `.nojekyll`). See [ARCHITECTURE.md](ARCHITECTURE.md), [docs/DESIGN.md](docs/DESIGN.md), [docs/VERIFICATION.md](docs/VERIFICATION.md) and the honest [docs/QUALITY-LEDGER.md](docs/QUALITY-LEDGER.md).

## Browser requirements

A recent Chrome, Edge, Firefox or Safari. Codec support (video/audio/image formats) depends on the browser; tools report honest unsupported states instead of guessing.

## Known limitations

- Video codec/frame-rate and audio codec tags are not exposed by standard browser APIs — never guessed.
- Loudness is a labelled RMS-based estimate, not validated BS.1770 LUFS.
- Video segment export re-records in real time to WebM where MediaRecorder exists.
- ZIP archives use the store method (organised, not compressed).
- Encrypted/signed PDFs are not supported.
- Browser storage can be cleared — export project backups.

## Licence

No open-source licence has been chosen yet by the owner; default copyright applies. Third-party libraries keep their own licences (see docs/ASSETS.md). Contribution guidance: [CONTRIBUTING.md](CONTRIBUTING.md).
