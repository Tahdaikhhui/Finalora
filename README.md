# Finalora — Create. Refine. Deliver.

![Finalora logo](assets/logo.svg)

**Live site:** https://tahdaikhhui.github.io/Finalora/ *(GitHub Pages,
`main` branch / root. The live site is **v1.1.0 (Rounds 2–59)** at
head `0dd08bab`, browser-QA'd live; that QA found five defects
(Passport checklist rendering, dock clearance, command-center
Escape/footer, route scroll, header wrap) whose Round 60 fixes are
local and pending push + live re-inspection, as are the
Round 64 features below; see
[docs/VERIFICATION.md](docs/VERIFICATION.md), the draft
[release notes](docs/RELEASE-NOTES-v1.1-DRAFT.md) and
[Phase A QA plan](docs/PHASE-A-QA-PLAN.md). Verify again after each
deploy; do not assume live from a push alone. Counts below are the
**Round-64 local state** (329 files in tree, 1675/1675 tests, compliance
79 Done / 8 Partial / 0 Missing, ledger 20/100, service worker v47);
re-verify on the frozen tree before quoting any of them.)*

Finalora is a privacy-first digital content preparation, quality control and
professional delivery workspace. Inspect, refine, organize and prepare
video, images, audio, captions and documents — locally in your browser.

## What's inside

- **75 tools** across six studios: Video Lab (12), Image Studio (15),
  Audio Lab (12), Caption Studio (12), Document Lab (12), Delivery Studio (12).
  Tool names describe the operation actually performed — for example V06
  *extracts* a video frame and exports it as a 1280×720 JPEG thumbnail;
  it does not generate thumbnail artwork.
- **Publishing Passport** — project-level QC with real checks (Passed /
  Warning / Failed / Not tested / Unsupported / Not applicable). Results are
  cleared whenever the project changes, imported records cannot pass until
  re-inspected on your device, and manifest/report checks pass only after a
  real export. PDF/JSON/CSV/printable-HTML/ZIP-of-records exports include
  warnings and an honest limitations section (asset files themselves are
  not stored in the project or included in exports).
- **Creative Command Dock** + Ctrl/Cmd+K command center, favorites, recent
  tools, porcelain/graphite themes.
- **Local projects** in IndexedDB with backup export/import, workspace
  folders/tags and OPFS snapshots. No account, no uploads, no tracking.
- **Offline/PWA service worker** (unreleased v1.1.0): precaches the app
  shell only, network-first navigations, user-accepted updates.
  Browser verification pending Phase A — not yet claimed working live.
- **Internationalisation architecture** (unreleased v1.1.0): full message
  catalogue (3,466 keys at Round 40) with lazy per-locale
  loading and RTL layout support. English is the only complete locale;
  no second language ships yet.
- **Gigabyte-scale local files** (unreleased v1.1.0, Rounds 38–39):
  streaming tools (hashing, duplicate/inventory/manifest work) accept
  up to **8 GiB per file** with bounded memory — incremental SHA-256
  over 1 MiB slices above a 32 MiB one-shot bound, real progress and
  cancellation; E01/E08 ZIP packaging streams up to a **2 GiB total**
  guard (ZIP32 limits stated, no ZIP64 claimed); Publishing Passport
  admits assets up to 8 GiB for hash/inventory while deep inspection
  stays decode-bound per kind with stated not-measured notes.
  Decode-bound tools (video/image/audio/captions/documents) keep honest
  lower caps with reasons. "Large" always means selected/dropped on
  your own device — nothing is uploaded. Verified with synthetic
  metadata/fake-Blob tests only; **no real multi-GB browser test yet**.
  Full per-tool table: [docs/LARGE-FILES.md](docs/LARGE-FILES.md).
- **Guarded on-device extras** (unreleased v1.1.0, Rounds 35–36):
  caption translation in C09 via the browser's built-in Translator /
  Language Detector where available (no cloud fallback; model download
  only after explicit confirmation; output labelled machine
  translation), a Web Install affordance in Settings (a button only
  when a real prompt/API exists, honest manual instructions
  otherwise), and JPEG XL decode verification in Image Studio
  (decode-only; no JXL export claimed). All three are
  **real-browser UNVERIFIED** until Phase A QA.
- **Privacy metadata cleaning + voice/noise + provenance** (local,
  Round 64, pending push): A01/V01 inventory and strip container
  metadata from your own files before sharing (MP3 ID3/APEv2 and
  WAV chunks; MP4/MOV metadata boxes with media data preserved
  byte-for-byte; anything that cannot be stripped safely is
  refused with a stated reason) — this removes tags/location/date
  metadata, not copyright ownership, watermarks or content ID,
  and must not be used to strip rights information from other
  people's work. A07 adds classical-DSP voice-enhance and
  noise-reduction modes (spectral reduction with measured noise
  floor, EQ/compression in voice mode, before/after preview;
  not AI source separation). E09's provenance & prior-upload
  checker inventories embedded provenance (EXIF/IPTC/XMP, C2PA,
  ID3, MP4 boxes), computes local SHA-256/perceptual hashes and
  offers reverse-image-search handoff links that act only on
  your click (a local file must be uploaded by you on that site;
  Finalora sends nothing). No tool can search all channels and
  websites, and finding no embedded provenance does not prove a
  file was never uploaded. Node/static-verified only until
  Phase A browser QA.

## Privacy in one paragraph

Files are processed on your device (Canvas, Web Audio, Web Crypto,
IndexedDB). There are no external fetches; the only external links
the app builds are E09's reverse-image-search handoffs, which act
only when you click them and carry only a public image URL you
pasted (a local file is uploaded by you on that site, never by
Finalora): Document Lab's pdf-lib/pdf.js
**library code** is vendored in this repository (`vendor/`, hash-pinned)
and served from this site, loaded only when a tool actually needs it.
Document contents never leave the device. See [PRIVACY.md](PRIVACY.md).

## Run locally

No build step, no dependencies to install:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Any static file server works; opening `index.html` via `file://` does not,
because ES modules and IndexedDB need an http(s) origin.

## Test

```bash
node --test 'tests/*.test.mjs'
for f in $(find js tests -name '*.js' -o -name '*.mjs'); do node --check "$f"; done
```

The suite covers pure logic (captions, text, ZIP/CRC32, audio/image math,
loudness test vectors, presets), Publishing Passport
integrity/import/export behaviour, registry/handler integrity (75 tool
IDs, each with exactly one handler), i18n catalogue completeness,
contrast/budget guards and the release-audit push simulation
(`node scripts/release-audit.mjs`, read-only). Record the pass count
from the run itself — it grows each round (**1090/1090 at
Round 40**). See [TESTING.md](TESTING.md) for what automated
tests do and do not prove; they are not browser verification.

## Architecture

Static site, modular vanilla JavaScript (ES modules), hash routing, relative
paths — deployable as-is from the repository root on GitHub Pages (`main` /
root, `.nojekyll`).

Documentation index:

- [ARCHITECTURE.md](ARCHITECTURE.md) — structure and data flow
- [docs/DESIGN.md](docs/DESIGN.md) — concepts, Design DNA, self-critique
- [docs/RESEARCH-NEXT-PHASE.md](docs/RESEARCH-NEXT-PHASE.md) — research
  grounding design and feature decisions
- [docs/VERIFICATION.md](docs/VERIFICATION.md) — 75-tool verification matrix
  and live-browser evidence
- [docs/QUALITY-LEDGER.md](docs/QUALITY-LEDGER.md) — honest 20-check ledger
  (20/100 verified; not 100/100, visual excellence pending re-inspection)
- [docs/COMPLIANCE.md](docs/COMPLIANCE.md) — requirement-by-requirement
  compliance sweep (Done/Partial/Missing, partials stated)
- [docs/PHASE-A-QA-PLAN.md](docs/PHASE-A-QA-PLAN.md) — screenshot/browser
  QA sessions that close the verification gap at one deployed revision
- [docs/RELEASE-NOTES-v1.1-DRAFT.md](docs/RELEASE-NOTES-v1.1-DRAFT.md) —
  draft, unreleased v1.1.0 notes (not deployed; placeholders to fill)
- [docs/PERFORMANCE-BUDGET.md](docs/PERFORMANCE-BUDGET.md) — byte budgets
  and how they are enforced
- [docs/I18N-BN-READINESS.md](docs/I18N-BN-READINESS.md) — Bengali/RTL
  readiness measurement (no second locale shipped)
- [docs/LARGE-FILES.md](docs/LARGE-FILES.md) — gigabyte-scale handling:
  per-tool caps for all 75 tools, streaming hash/ZIP architecture,
  ZIP32 limits, and what is not yet browser-verified
- [docs/MASTER-REQUIREMENTS-SWEEP.md](docs/MASTER-REQUIREMENTS-SWEEP.md)
  — thematic verdicts for the master-requirements sections beyond the
  87 compliance rows
- [docs/GUIDES.md](docs/GUIDES.md) — studio guides, creator workflows and
  the Publishing Passport workflow (also wired into the in-app Help Center)
- [docs/ASSETS.md](docs/ASSETS.md) — asset and licence inventory
- [DEPLOYMENT.md](DEPLOYMENT.md) — Pages route, pre-push audits and the
  morning push checklist (5 PNGs and CI workflow are manual steps)
- [ROADMAP.md](ROADMAP.md) — sequenced phases with feasibility and limits
- [CHANGELOG.md](CHANGELOG.md) — releases, including unreleased
  Rounds 2–41 work

## Browser requirements

A recent Chrome, Edge, Firefox or Safari. Codec support (video/audio/image
formats) depends on the browser; tools report honest unsupported states
instead of guessing.

## Known limitations

- Video codec/frame-rate and audio codec tags are not exposed by standard
  browser APIs — never guessed.
- A11 measures integrated/momentary/short-term loudness per ITU-R BS.1770
  (K-weighting + gating, test-vector verified in Node; measured on the
  browser-decoded signal, sample peak not true-peak, and not a certified
  broadcast meter). The Publishing Passport measures the same BS.1770 integrated LUFS
  locally from decoded audio (legacy projects may carry a labelled
  RMS-based estimate instead, never presented as LUFS).
- Video segment export (V10) re-records playback in real time via
  MediaRecorder — usually WebM, MP4 only where the browser encoder offers
  it — is not frame-accurate, and caps segments at 10 minutes. MP4 export
  via WebCodecs is not enabled in this build (Roadmap Phase B).
- E08 delivery ZIPs deflate-compress entries when that measurably shrinks
  them (stored as-is otherwise, with the real saving stated). Other ZIP
  exports (I05, D03, E01, Passport) use the store method (organised, not
  compressed) and say so.
- Encrypted/signed PDFs are not supported; no OCR, redaction or
  in-PDF text editing.
- English is the only complete locale; exports/filenames remain
  English (CSV downloads carry a UTF-8 BOM so spreadsheet apps detect
  Bengali/Arabic/CJK names; PDF reports transliterate what the core
  font cannot render and mark the rest visibly). Screen-reader passes
  are not yet verified.
- Large-file streaming is synthetic-test verified only: no real
  multi-GB file has been hashed/ZIP-packaged in a real browser yet,
  ZIP output is ZIP32 (<4 GiB entry/archive, ≤65,535 entries, no
  ZIP64), and a finished 2 GiB archive still occupies its full size
  in browser storage and as the download. Caption translation, Web
  Install and JPEG XL decode are likewise real-browser unverified.
- Metadata stripping covers MP3/WAV (A01) and MP4/MOV (V01)
  containers only; WebM/MKV/AVI and FLAC/Ogg/AIFF same-format
  strips are refused honestly (A01 still offers a metadata-free
  WAV re-encode). Voice/noise processing is classical DSP, not
  AI separation, and can artefact on difficult recordings.
  Provenance checking reads embedded evidence only: absence of
  embedded provenance is not proof a file was never uploaded,
  and there is no AcoustID/MusicBrainz audio lookup (it would
  send a fingerprint to a third party).
- Browser storage can be cleared — export project backups.

## Licence

No open-source licence has been chosen yet by the owner; default copyright
applies. Third-party libraries keep their own licences (see
[docs/ASSETS.md](docs/ASSETS.md)). Contribution guidance:
[CONTRIBUTING.md](CONTRIBUTING.md).
