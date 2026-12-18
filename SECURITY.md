# Security

## Threat model (summary)

| Surface | Risk | Mitigation |
|---|---|---|
| Untrusted files (PDF/media) | Malicious parser payloads, resource exhaustion | Size limits per tool, browser-native decoders, pdf.js rendering without executing document scripts, no `eval`, graceful decode errors |
| XSS via filenames/metadata | Script injection through rendered names | Safe DOM only (`textContent`); `innerHTML` used solely for static authored SVG; exported HTML reports escape all user data |
| ZIP abuse | Oversized archives, path traversal names | Store-only writer, 200 MB cap, leading slashes stripped from entry names; Finalora never extracts ZIPs |
| Storage corruption / malicious import | Bad project JSON | Import validates shape (`projects` array, id+name), unknown fields inert |
| Supply chain | CDN library tampering | Pinned versions + SRI sha384 hashes verified at build time; CSP restricts script/worker/connect sources to self + cdnjs |
| Secrets | Credential leakage | No secrets, keys or tokens in repo; CI greps for secret patterns |
| Privacy leakage | Hidden uploads/tracking | No analytics, no external fonts/scripts except disclosed Document Lab libraries; CSP `object-src 'none'` |

## CSP

`index.html` ships a Content-Security-Policy meta compatible with GitHub Pages (which cannot set arbitrary headers): `default-src 'self'`, scripts self + cdnjs, workers self/blob/cdnjs (pdf.js), media/img blob for local previews, `object-src 'none'`. Note: `style-src 'unsafe-inline'` is required for per-studio accent custom properties set inline; no inline scripts are used.

## Honest limits

- Client-side checks are preparation help, not security certification.
- Hashes verify integrity against a known value; they do not prove ownership/authenticity.
- Encrypted/signed PDFs, advanced redaction: unsupported, stated in UI.
- Report vulnerabilities privately to the repository owner; do not open public issues with exploit details.
