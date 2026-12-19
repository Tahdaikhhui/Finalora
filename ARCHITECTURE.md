# Architecture

## Decision

Static site, **zero build step**, modular vanilla JavaScript (ES modules), no framework, no npm dependencies for core functionality. Hash-based routing, relative asset URLs only.

## Why

- **Solo-founder maintainable:** no toolchain to upgrade, no dependency tree to audit for core tools.
- **Slow-connection friendly:** homepage loads only shell + registry + pages; each studio's tool module lazy-loads on first open; PDF libraries load only inside Document Lab.
- **GitHub Pages fit:** repository root is the site root (`main` / root, `.nojekyll`), correct under the `/Finalora/` base path because every URL is relative. Hash routes make direct links and refresh work without server rewrites.
- **Privacy:** browser APIs do the work — Canvas/OffscreenCanvas-style 2D, Web Audio `decodeAudioData`, `<video>` + canvas frames, MediaRecorder, Web Crypto SHA-256, IndexedDB/localStorage, and an in-house ZIP writer with CRC32 (E08 deflates via CompressionStream when measurably smaller; other synchronous ZIP exports are store-only and say so).

A React/Astro/TypeScript stack was considered (per the original directive's preferred ecosystem) and rejected for v1: it adds build/dependency risk without improving these local-processing tools, and TypeScript's safety is partially recovered by a single registry source of truth, pure-logic modules with Node tests, and CI syntax checks. If a future commercial edition needs accounts/billing, it gets a separate backend (see ROADMAP.md) — never fake client-side enforcement here.

## Layout

- `index.html` — shell, metadata, CSP, header/dock/footer, command center dialog.
- `css/styles.css` — Spatial Precision design system (porcelain/graphite, per-studio accents).
- `js/app.js` — router, dock, command center, theme, lazy tool loading.
- `js/pages.js` — home, studios, all-tools, workspace, info pages.
- `js/passport.js` — Publishing Passport + projects/backup UI.
- `js/tools/*.js` — one module per studio (75 tools).
- `js/lib/*.js` — pure logic (registry, captions, text, zip, audio-math, image-math, presets); importable in Node for tests.
- `js/ui.js`, `js/store.js`, `js/icons.js` — safe-DOM helpers, persistence, original SVG geometry.
- `vendor/` — vendored pdf-lib/pdf.js (versioned filenames, licence texts, hashes and update procedure in `vendor/README.md`); lazy-loaded by Document Lab only.
- `tests/` — Node built-in test runner. `.github/workflows/ci.yml` — validation only.

## Data flow

File → validated (size/type) → decoded locally → processed → Blob download and/or facts+hash recorded in a project. File contents are never stored in projects (facts and SHA-256 only) and never transmitted. Document Lab's pdf-lib/pdf.js library code is vendored same-origin under `vendor/` (lazy-loaded, SRI/hash-pinned; see `vendor/README.md`), so no third-party origin is contacted — disclosed in PRIVACY.md.

## Future commercial boundary

Free community edition stays noncommercial on GitHub Pages. Professional ($9/mo) / Studio ($24/mo) concepts require customer validation, commercial hosting, server-side auth/entitlements and verified payment webhooks — none of that is stubbed or faked in this codebase.
