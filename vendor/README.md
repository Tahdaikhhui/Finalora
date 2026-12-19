# Vendored third-party libraries

Finalora's only runtime third-party code lives here, served same-origin
and lazy-loaded **only** when a Document Lab tool actually needs it
(`js/tools/document.js`). Nothing here is on the homepage path, and no
third-party origin is contacted at runtime. Documents are parsed locally
and never leave the device.

Vendored in Round 12 (2026-12-18), replacing the previous CDN lazy-load.
The bytes are identical to the files previously served (and SRI-verified
in Round 11) from cdnjs, so Document Lab users download exactly what they
downloaded before — now from this site, with the pdf.js worker covered by
the same repository hash-pinning instead of CDN trust.

## Contents

| File | Library | Version | Bytes (raw) | gzip-9* | sha384 (base64) |
|---|---|---|---:|---:|---|
| `pdf-lib-1.17.1.min.js` | pdf-lib | 1.17.1 | 525,099 | 206,660 | `weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI` |
| `pdfjs-3.11.174.min.js` | pdf.js | 3.11.174 | 320,004 | 88,489 | `/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e` |
| `pdfjs-3.11.174.worker.min.js` | pdf.js worker | 3.11.174 | 1,087,212 | 290,466 | `SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2` |

\* gzip-9 sizes measured by the coordinator on 2026-12-18; exact values
vary slightly by gzip implementation/header. Raw sizes and sha384 hashes
are exact and are enforced by `tests/security.test.mjs`, which recomputes
the hashes from these files and fails on any drift.

The two main scripts are additionally loaded with SRI `integrity`
attributes pinning the sha384 values above. Workers have no SRI
mechanism; the pdf.js worker is same-origin and covered by the test
hash-check instead.

## Upstream and licences

- **pdf-lib 1.17.1** — https://github.com/Hopding/pdf-lib
  (release artefact previously obtained via
  https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js).
  MIT licence, copyright (c) 2019 Andrew Dillon. Full text:
  `LICENSE-pdf-lib.txt`, fetched verbatim from the upstream repository
  (`LICENSE.md` on master) on 2026-12-18.
- **pdf.js 3.11.174** — https://github.com/mozilla/pdf.js
  (release artefacts previously obtained via
  https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js and
  `pdf.worker.min.js`). Apache License 2.0, copyright 2023 Mozilla
  Foundation (per the licence header in the bundles). Full text:
  `LICENSE-pdfjs.txt`, fetched verbatim from the upstream repository
  (`LICENSE` on master) on 2026-12-18. Upstream ships no `NOTICE` file
  (checked 2026-12-18, HTTP 404).

Do not edit the vendored `.min.js` files in place. They are pinned
release artefacts; any byte change breaks the recorded hashes and the
SRI attributes by design.

## Update procedure (owner/maintainer responsibility)

Vendored code does not update itself. Checking upstream for security
fixes and performing updates is the repository owner's responsibility;
nobody else can do it, and stale pins are a known, accepted risk until
an update is made (see `SECURITY.md`).

1. Pick the new upstream release version; read its changelog/security
   notes and confirm the licence is unchanged (re-fetch the licence text
   if it changed).
2. Obtain the release artefacts from upstream (or a CDN mirror) and
   record where they came from.
3. Save them under **new versioned filenames** in this directory; never
   overwrite a pinned file in place.
4. Compute raw size and sha384 for each file
   (`openssl dgst -sha384 -binary <file> | openssl base64`).
5. Update, in the same change: the paths and SRI hashes in
   `js/tools/document.js`, the table above, `docs/ASSETS.md`, the
   supply-chain table in `SECURITY.md`, and the expected hashes in
   `tests/security.test.mjs`. Update user-facing version mentions
   (e.g. `PRIVACY.md`) if they name a version.
6. Run `node --test tests/security.test.mjs` and the full suite; then
   verify Document Lab PDF tools in a real browser (metadata, merge,
   preview/render) before calling the update done — pdf.js worker/API
   pairing is version-sensitive, so main script and worker must always
   come from the same release.
7. Remove the superseded versioned files only after the new ones are
   verified.
