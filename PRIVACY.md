# Privacy architecture

- **Local-first:** supported files are processed in the browser. No mandatory registration, cloud storage, paid AI APIs, central media servers, hidden uploads, or third-party tracking by default.
- **One disclosed exception:** Document Lab lazy-loads pinned pdf-lib 1.17.1 / pdf.js 3.11.174 **library code** from cdnjs.cloudflare.com with SRI integrity hashes, only when those tools open. Only code is fetched; your documents are parsed locally and never transmitted. If the CDN is unreachable, the tool explains and stops.
- **Storage:** projects/favorites/recent/settings live in IndexedDB/localStorage on this browser. Project records keep facts + SHA-256 hashes, not file contents. Clearing site data can delete them — export backups.
- **Downloads** are locally generated blobs.
- **Verification:** network behaviour should be re-inspected in browser devtools during representative operations before any live privacy claim (see docs/QUALITY-LEDGER.md — currently UNVERIFIED in a real browser by the build agent).
