# Security

Finalora is a static, browser-local application. This document records the
threat model, the mitigations actually in the code, and the evidence from
the Round 11 security audit pass 2 (2026-12-18), updated in Round 12
(2026-12-18) when the PDF libraries were vendored same-origin. It does **not** claim the
app is "secure" in any absolute or certified sense.

## Threat model (summary)

| Surface | Risk | Mitigation |
|---|---|---|
| Untrusted files (PDF/media/captions) | Malicious parser payloads, resource exhaustion | Per-tool size limits, browser-native decoders, pdf.js with `isEvalSupported:false`, no `eval`/`new Function` anywhere in `js/`, graceful decode errors |
| XSS via filenames/metadata/imports | Script injection through rendered names or exported reports | Safe DOM only (`textContent` via `el()` in `js/ui.js`); `innerHTML` used solely for static authored SVG constants; exported HTML reports escape all user data (`escapeHtml`); `el()` neutralises `javascript:`/`vbscript:`/non-raster `data:` URLs (including tab/control-character obfuscation), refuses string event handlers, and blanks `srcdoc` |
| Prototype pollution / inherited-key lookups | Hostile JSON (`__proto__`, `constructor`, `toString` keys) smuggling state or replacing object prototypes | Imports are rebuilt into fresh objects with allowlisted fields (`normalizeProject`, `validatePreset`, source-register cleaning); all dictionary lookups on untrusted keys use `Object.hasOwn` (Round 11 — truthiness checks resolved through `Object.prototype`); registers use null-prototype maps; regression tests in `tests/security.test.mjs` |
| ZIP abuse | Oversized archives, path-traversal entry names | Finalora only **writes** ZIPs, never extracts them. Writer sanitises entry names (no `..`, absolute, backslash or drive paths; reserved Windows names defused), de-duplicates case-insensitively, enforces ZIP32 limits and caller total-size guards |
| Storage corruption / malicious import / quota | Bad project/preset/register JSON, full or blocked storage, future-format data | Every read validates shape; corrupt data is reported and **not overwritten** on read; writes report failure (`prefs.storageOk`, thrown honest errors) instead of claiming a save; a favorites/recent register from a newer format version (`v !== 2`) is left untouched rather than merged/clobbered (Round 11) |
| Supply chain | Third-party library tampering / stale vendored code | pdf-lib 1.17.1 / pdf.js 3.11.174 vendored same-origin in `vendor/` (byte-identical to the previously SRI-verified files, sha384 hash-pinned in repo and tests, licence texts included); CSP allows no external script/worker origins; update duty recorded in `vendor/README.md`; no other external code, fonts, analytics or trackers |
| Secrets | Credential leakage | No secrets, keys or tokens in the repo; CI greps for secret patterns |
| Privacy leakage | Hidden uploads/tracking | No analytics, no external requests at all (Document Lab library code is served from this origin); CSP `connect-src 'self'`, `object-src 'none'`, `frame-src 'none'` |

## CSP

`index.html` ships a Content-Security-Policy **meta tag** because GitHub
Pages cannot set arbitrary response headers. Current policy:

```
default-src 'self';
script-src 'self' 'sha256-<pre-paint theme script>';
script-src-attr 'none';
worker-src 'self' blob:;
style-src 'self' 'unsafe-inline';
img-src 'self' blob:;
media-src 'self' blob:;
font-src 'self';
connect-src 'self';
frame-src 'none';
object-src 'none';
base-uri 'none';
form-action 'self';
manifest-src 'self'
```

Why each allowance remains:

- No external script origin remains (Round 12): Document Lab lazy-loads
  pdf-lib/pdf.js **library code** vendored same-origin under `vendor/`
  only when those tools open, with SRI hashes (below) pinning the exact
  bytes on top of `'self'`.
- `script-src 'sha256-…'` — one inline pre-paint theme script (avoids a
  flash of the wrong theme). Hash-pinned; if the script changes, the hash
  must be recomputed or it will not run. A test recomputes it.
- `worker-src blob:` — kept only for the opt-in capability probe
  (`js/lib/capabilities.js` `probeModuleWorker` spawns and terminates a
  short-lived blob module worker; nothing calls it automatically). The
  batch worker and the pdf.js worker are both same-origin (`'self'`)
  since Round 12 vendoring, so no external worker origin remains.
- `style-src 'unsafe-inline'` — several tools set per-element inline
  `style` attributes through `el()` (safe-zone overlays, caption timeline,
  colour swatches, compare stage) and the `<noscript>` note is styled
  inline. Splitting into `style-src-elem 'self'` + `style-src-attr
  'unsafe-inline'` was considered in Round 11 but **not** adopted: pdf.js
  font loading has a `<style>`-element fallback on engines without the
  FontFace API, and that path could not be browser-verified in this pass.
  Inline styles cannot execute script in modern browsers; the residual
  risk is UI redressing if an HTML-injection bug existed elsewhere.
- `img-src/media-src blob:` — previews of the user's own local files via
  `URL.createObjectURL`. SVG loaded through `<img>` cannot run script.
- `form-action 'self'` — the only form is the command-centre
  `method="dialog"` close form; `'self'` is retained rather than `'none'`
  to avoid relying on dialog-form exemption details across browsers.

Round 11 tightening (evidence: full grep of `js/` for external URLs,
`fetch`/XHR/WebSocket/`sendBeacon` — none in Finalora code — and of the
downloaded pdf.js bundle):

- `connect-src` is `'self'` only: library code loads via
  `script-src`/`worker-src` from this origin, and pdf.js auxiliary
  fetches (CMaps, standard fonts) only happen for URLs passed in
  options, which Finalora never configures; documents are passed as
  `ArrayBuffer`, never fetched. There is no third-party
  data-exfiltration destination in the policy.
- `img-src` dropped `data:`: no code creates `data:` image URLs.
- Added `frame-src 'none'` (no iframes anywhere), `script-src-attr
  'none'` (no inline event handlers), `base-uri 'none'` (no `<base>` is
  used; prevents base-hijack if markup injection ever occurred), and
  explicit `font-src 'self'` / `manifest-src 'self'` (no webfonts).

**Meta-CSP limits, honestly:** `frame-ancestors`, `report-uri`/
`report-to` and `sandbox` are **ignored** in a meta-tag CSP, so they are
deliberately absent rather than decorative. Consequences: Finalora cannot
prevent being framed by another site (clickjacking) while hosted on
GitHub Pages without header control, and CSP violations are not reported
anywhere. Moving to a host that allows response headers would let
`frame-ancestors 'none'` and reporting be added for real. The meta CSP
also only applies once the HTML head is parsed; it does not protect the
404 page (which ships no CSP and no scripts — static text, one inline
style block, relative links).

## Vendored PDF libraries / supply chain (Round 12, 2026-12-18)

pdf-lib and pdf.js used to load from a CDN with SRI on the main scripts;
the pdf.js worker could not carry SRI, which left a residual risk that a
compromised CDN could serve a malicious worker under the pinned URL.
Round 12 removes that trust entirely: all three files are vendored
byte-identical under `vendor/` (versioned filenames, licence texts in
`vendor/LICENSE-pdf-lib.txt` / `vendor/LICENSE-pdfjs.txt`, provenance and
update procedure in `vendor/README.md`), lazy-loaded same-origin only
when a Document Lab tool needs them, with SRI integrity hashes retained
on the two main scripts and the worker served from this origin. The CSP
now allows no external script or worker origin at all.

| Vendored file | Bytes | sha384 |
|---|---|---|
| `vendor/pdf-lib-1.17.1.min.js` | 525,099 | `weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI` |
| `vendor/pdfjs-3.11.174.min.js` | 320,004 | `/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e` |
| `vendor/pdfjs-3.11.174.worker.min.js` | 1,087,212 | `SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2` |

These hashes were verified against the CDN-served files in Round 11 and
re-verified after copying into `vendor/` in Round 12;
`tests/security.test.mjs` recomputes them from the vendored bytes and
fails on any drift, inventories every `https://` URL in `js/` (only one
static, user-clicked GitHub link remains), and asserts the CSP contains
no external origins.

Honest limits of vendoring: the trust moves, it does not vanish. Whoever
can change this repository or the hosting can change the vendored bytes
(the hash test catches accidental or unreviewed drift, not a deliberate
change that also updates the recorded hashes). And vendored code goes
stale: upstream security fixes no longer arrive by changing a CDN URL —
someone must deliberately update `vendor/` following the procedure in
`vendor/README.md` (new versioned files, recomputed hashes, licence
re-check, tests). Until that happens, the pinned versions above are
exactly what runs, for better and worse.

## Round 11 findings and fixes

Severity is judged for a local, single-user, no-account app: the attacker
model is a hostile file/import shared with the user, or (at Round 11) a
compromised CDN — not a remote attacker against a server (there is none).

- **Medium — quadratic PDF text wrapping (hang).** `wrapText` in
  `js/lib/pdf-writer.js` re-measured ever-shorter slices of an over-long
  word; a 20,000-character unbroken token effectively hung the tab.
  Rewritten to accumulate character widths once (linear); a
  100,000-character word now wraps in ~0.1 s with content preserved.
  `fitText` got the same treatment (binary search). Reachable via long
  unbroken strings in imported project fields rendered into the Passport
  PDF, within field caps, and directly via the writer API.
- **Low — inherited-key (`__proto__` etc.) validation bypasses.** Several
  allowlist checks used truthiness on plain objects, so `__proto__`,
  `constructor` and `toString` passed as valid: custom-preset check ids
  (`js/lib/presets.js`), imported project check ids — where assigning
  `out['__proto__']` replaced the checks object's prototype
  (`js/passport.js`) — plus `statusColor`, `icon()`, i18n `translate`
  (returned the `Object` constructor function for key `constructor`),
  contact-sheet ratio and PDF page-size lookups, and a `x.__proto__`
  filename being classified with an object "kind". No global
  `Object.prototype` pollution was found in any path (imports rebuild
  objects; registers use null-prototype maps), but the smuggled ids could
  corrupt check state and crash rendering. All now use `Object.hasOwn`
  or null-prototype maps, with hostile-payload regression tests.
- **Low — caption timestamp overflow.** Unbounded hour digits parsed to
  `Infinity`, poisoning cue math and JSON exports (`Infinity` → `null`).
  Hours are capped at 6 digits and non-finite results rejected; absurd
  SRT sequence numbers are reported instead of becoming `Infinity`.
- **Low — filename length-cap bypass.** `a.` + 300 chars was treated as
  name+extension and produced a 302-char "sanitised" filename. Extensions
  over 20 chars are no longer treated as extensions; the 200-char cap
  holds.
- **Low — `data:image/svg+xml` hrefs.** `el()` blocked `data:text/html`
  but not `data:image/svg+xml`, which executes script (opaque origin) if
  clicked as a navigation. `data:` URLs are now allowed only for raster
  images. No current surface passes user URLs to `el()`; this is defence
  in depth for future callers.
- **Low — future-format register clobbering.** A favorites/recent register
  written by a newer format version would have been merged as v2 and
  overwritten on read. Unknown versions are now left untouched.
- **Low — unbounded source-register fields.** Delivery Studio E09 stored
  register fields without length caps (Passport already capped its copy).
  Caps now mirror Passport (300/500 chars, 5,000 entries on load).
- **Robustness:** `summarizeChecks` threw on null check entries;
  `buildManifest` by-kind counting swallowed a `__proto__` kind; PDF
  writer emitted `NaN` operators for a non-numeric margin or table
  column widths. All fixed and covered by `tests/security*.test.mjs`
  (34 tests at Round 11: CSP/SRI pins, URL inventory, XSS sinks, prototype-pollution
  payloads, storage corruption/quota, and fuzz-ish caption/ZIP/PDF/
  rename/import cases).

Checked and found already sound (no change): `innerHTML` sinks (7 sites,
all static authored SVG constants — `js/pages.js` icon lookups use
registry ids; a hypothetical `__proto__` id would render the text
"[object Object]", not script), ZIP entry-name sanitisation and ZIP32
limits, CSV formula-injection guard (including tab/BOM-prefixed
formulas), PDF string/metadata escaping, project/preset import caps and
re-validation, worker message validation (`js/lib/batch.js`), router
hash decoding, and storage quota/corruption handling in `js/store.js`
(reads never overwrite unparseable data; failed writes are surfaced).

## Honest limits

- Client-side checks are preparation help, not security certification.
  Nothing here has had an independent penetration test or a real-browser
  CSP verification in this pass; CSP changes were validated by code/bundle
  inspection and static tests, and should be confirmed in browser devtools
  (Document Lab PDF tools especially) before being called verified live.
- Hashes verify integrity against a known value; they do not prove
  ownership/authenticity.
- Vendored libraries are pinned, not auto-updated; upstream fixes need a
  deliberate `vendor/` update (see the supply-chain section above).
  Workers still have no SRI mechanism, but the pdf.js worker bytes now
  ship in this repository and are hash-checked by tests.
- Clickjacking protection (`frame-ancestors`) is unavailable via meta
  CSP on GitHub Pages.
- Encrypted/signed PDFs and advanced redaction: unsupported, stated in UI.
- A hostile file can still exhaust memory/CPU within per-tool size
  limits (browser decoders and pdf.js/pdf-lib parsing are the boundary);
  limits reduce, not eliminate, that risk.
- Report vulnerabilities privately to the repository owner; do not open
  public issues with exploit details.
