#!/usr/bin/env node
// Finalora pre-push release audit (Round 13). Zero dependencies, Node >= 18.
//
// The batched morning push uses a GitHub snapshot push with hard limits:
// UTF-8 text files only, <= 2000 files, <= 16 MiB total UTF-8 bytes, no
// binary files, no symlinks. `.github/**` is excluded from that push (the
// GitHub App lacks the workflows permission), and PNG binaries travel by a
// separate upload. This script verifies the local tree against exactly
// those rules before anyone pushes, so the push cannot silently drop,
// corrupt, or leak a file.
//
// Usage:
//   node scripts/release-audit.mjs            human report, exit 1 on failure
//   node scripts/release-audit.mjs --json     machine-readable report
//   node scripts/release-audit.mjs --manifest push-set paths, one per line
//   node scripts/release-audit.mjs --root DIR audit another tree (tests)
//
// What fails (exit 1): push set over the file/byte limits; a text file that
// is not valid UTF-8 (it would be dropped or corrupted by the push); any
// symlink; a high-confidence credential anywhere, or a credential-shaped
// assignment / local absolute path in code or config; a referenced local
// asset that does not exist; a registry tool id without exactly one
// handler (or a handler with no registry id).
//
// What only warns: referenced assets that exist locally but are binary
// exclusions (they need the separate PNG upload — notably the service
// worker precaches two PNGs, so its install fails until they are live);
// credential/path *mentions* in docs, tests, and vendored third-party code
// (documented examples and fixtures, listed separately, never hidden).
import {readdirSync, readFileSync, lstatSync} from 'node:fs';
import {join, dirname, resolve, extname} from 'node:path';
import {fileURLToPath} from 'node:url';

export const LIMITS = Object.freeze({maxFiles: 2000, maxBytes: 16 * 1024 * 1024});

// Extensions that are binary by nature: excluded from the text push even if
// a particular file happened to decode as UTF-8.
export const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.bmp', '.tif',
  '.tiff', '.mp3', '.wav', '.ogg', '.m4a', '.flac', '.mp4', '.webm', '.mov',
  '.avi', '.mkv', '.pdf', '.zip', '.gz', '.tgz', '.bz2', '.xz', '.7z',
  '.woff', '.woff2', '.ttf', '.otf', '.eot', '.wasm', '.exe', '.dll', '.so',
  '.dylib', '.bin', '.dat', '.db', '.sqlite',
]);

const utf8 = new TextDecoder('utf-8', {fatal: true});
export const isValidUtf8 = buf => {
  try { utf8.decode(buf); return true; } catch { return false; }
};
const decodeUtf8 = buf => utf8.decode(buf);

// Classify one file for the snapshot push. `rel` is a POSIX-style path
// relative to the tree root. Returns one of:
//   'push'          valid UTF-8 text, travels in the snapshot push
//   'binary'        binary extension, separate upload / explicit exclusion
//   'github'        under .github/**, excluded (workflows permission)
//   'invalid-utf8'  text/unknown extension but not valid UTF-8: a defect,
//                   because the push would drop or corrupt a source file
export function classifyFile(rel, buf) {
  if (rel === '.github' || rel.startsWith('.github/')) return 'github';
  if (BINARY_EXTENSIONS.has(extname(rel).toLowerCase())) return 'binary';
  return isValidUtf8(buf) ? 'push' : 'invalid-utf8';
}

// --- Secret / local-path scanning -------------------------------------------
// Severity design (no false-fail on documented examples, nothing hidden):
//  - High-confidence credential formats (private-key headers, provider
//    token shapes) fail in ANY file, docs and tests included: a real one
//    must never be committed, even as an "example".
//  - Generic `name = "value"` credential assignments and local absolute
//    paths fail in code/config, but are listed as mentions in docs, tests,
//    and vendor/ (third-party minified code legitimately contains URL and
//    path handling strings; it is hash-pinned and scanned for the
//    high-confidence shapes above).
// Pattern literals below are assembled from pieces where a literal would
// make this scanner flag its own source.
const HIGH_CONFIDENCE = [
  ['private-key', new RegExp('-{5}BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-{5}')],
  ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
  ['github-token', new RegExp('\\b(?:gh[pousr]_|github' + '_pat_)[A-Za-z0-9_]{20,}\\b')],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['stripe-live-key', /\b[rs]k_live_[A-Za-z0-9]{16,}\b/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
];
const GENERIC_ASSIGNMENT =
  /\b(api[_-]?key|apikey|secret|client[_-]?secret|password|passwd|access[_-]?token|auth[_-]?token|private[_-]?key)\b["']?\s*[:=]\s*["'`]([^"'`\s]{16,})["'`]/gi;
const PLACEHOLDER = /^(?:example|placeholder|changeme|your[-_]|x{4,}|\*{4,}|<[^>]*>|\$\{|redacted|sample|dummy|fake|test[-_]?key|none|null|undefined)/i;

const LOCAL_PATHS = [
  ['unix-home-path', new RegExp('/' + '(?:home|Users)/[A-Za-z0-9._-]+/[^\\s"\'`)]*', 'g')],
  ['windows-path', /(?<![A-Za-z0-9])[A-Za-z]:\\[A-Za-z0-9._\\-]+/g],
  // A bare scheme mention in prose/comments ("file://, insecure contexts")
  // is not a leaked path; require an actual path after the slashes.
  ['file-url', new RegExp('file' + ':///[A-Za-z0-9._~/-]+', 'g')],
];

export function fileCategory(rel) {
  if (rel.startsWith('vendor/')) return 'vendor';
  if (rel.startsWith('tests/') || /\.test\.[cm]?js$/.test(rel)) return 'test';
  if (/\.(md|txt|rst)$/i.test(rel) || rel.startsWith('docs/')) return 'doc';
  return 'code';
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
// Never echo a matched secret into a report or log.
const redact = value => value.length <= 8 ? '********' : `${value.slice(0, 4)}…(${value.length} chars)`;

export function scanSecrets(rel, text) {
  const category = fileCategory(rel);
  const findings = [];
  for (const [kind, pattern] of HIGH_CONFIDENCE) {
    for (const m of text.matchAll(new RegExp(pattern, 'g')))
      findings.push({file: rel, kind, line: lineOf(text, m.index),
        severity: 'fail', match: redact(m[0])});
  }
  for (const m of text.matchAll(GENERIC_ASSIGNMENT)) {
    if (PLACEHOLDER.test(m[2]) || /^(.)\1+$/.test(m[2])) continue;
    findings.push({file: rel, kind: `assignment:${m[1].toLowerCase()}`,
      line: lineOf(text, m.index),
      severity: category === 'code' ? 'fail' : 'mention',
      match: redact(m[2])});
  }
  return findings;
}

export function scanLocalPaths(rel, text) {
  const category = fileCategory(rel);
  const findings = [];
  for (const [kind, pattern] of LOCAL_PATHS)
    for (const m of text.matchAll(pattern))
      findings.push({file: rel, kind, line: lineOf(text, m.index),
        severity: category === 'code' ? 'fail' : 'mention', match: m[0]});
  return findings;
}

// --- Reference extraction ----------------------------------------------------
// Local references that must exist for the deployed site / test suite to
// work. External URLs, fragments, hash routes, data:/blob:/mailto: are not
// local files and are skipped (counted as external/fragment by the caller
// only if needed; here they are simply not returned, except absolute URLs
// under the site's own canonical base, which map back to local paths).
export function extractHtmlRefs(html) {
  const refs = [];
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"|\b(?:src|href)\s*=\s*'([^']*)'/gi))
    refs.push(m[1] ?? m[2]);
  // Social-card images live in meta content=, not src/href.
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)\s*=\s*"(?:og:image|twitter:image)"[^>]+content\s*=\s*"([^"]*)"/gi))
    refs.push(m[1]);
  for (const m of html.matchAll(/<meta[^>]+content\s*=\s*"([^"]*)"[^>]+(?:property|name)\s*=\s*"(?:og:image|twitter:image)"/gi))
    refs.push(m[1]);
  return refs;
}

export function extractCanonicalBase(html) {
  const m = html.match(/<link[^>]+rel\s*=\s*"canonical"[^>]+href\s*=\s*"([^"]*)"/i)
    || html.match(/<link[^>]+href\s*=\s*"([^"]*)"[^>]+rel\s*=\s*"canonical"/i);
  return m ? m[1] : null;
}

export function extractManifestRefs(jsonText) {
  const manifest = JSON.parse(jsonText);
  const refs = [];
  for (const icon of manifest.icons ?? []) if (icon.src) refs.push(icon.src);
  for (const key of ['start_url', 'scope', 'id'])
    if (typeof manifest[key] === 'string') refs.push(manifest[key]);
  return refs;
}

export function extractSwPrecache(swText) {
  const block = swText.match(/PRECACHE\s*=\s*\[([\s\S]*?)\]/);
  if (!block) return [];
  return [...block[1].matchAll(/'([^']*)'|"([^"]*)"/g)].map(m => m[1] ?? m[2]);
}

// Relative module specifiers: static imports, re-exports, dynamic import().
// Bare specifiers (node:*, packages) are not local files. Template-literal
// specifiers with ${} cannot be resolved statically and are skipped; the
// registry/handler check below covers the tool modules those load.
//
// Line-aware on purpose: an import-shaped string inside a larger string
// literal is documentation or a test fixture, not an import (e.g. the
// loadModule error message `e.g. ()=>import("./x.js")`, or a test asserting
// app.js contains "import('./passport.js')"). A match whose line has an
// odd number of unescaped ', ", or ` before it sits inside such a literal
// and is skipped, as are // comment lines. This is a heuristic, not a
// parser; `node --test` remains the proof that test imports resolve.
const insideStringLiteral = (line, index) => {
  const before = line.slice(0, index).replace(/\\./g, '');
  return ["'", '"', '`'].some(q => (before.split(q).length - 1) % 2 === 1);
};
export function extractJsImports(jsText) {
  const refs = [];
  const patterns = [
    /\bfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const line of jsText.split('\n')) {
    if (line.trimStart().startsWith('//')) continue;
    for (const pattern of patterns)
      for (const m of line.matchAll(pattern))
        if ((m[1].startsWith('./') || m[1].startsWith('../'))
            && !insideStringLiteral(line, m.index))
          refs.push(m[1]);
  }
  return refs;
}

// Root-relative asset strings loaded at runtime (service worker, vendored
// libraries). In this codebase such strings resolve against the document /
// site root, not the importing module, so they are returned as-is and the
// caller resolves them from the root.
export function extractJsAssetRefs(jsText) {
  const refs = [];
  for (const m of jsText.matchAll(/serviceWorker\.register\(\s*['"]([^'"]+)['"]/g))
    refs.push(m[1]);
  for (const m of jsText.matchAll(/\b(?:src|worker)\s*:\s*['"]((?:vendor|assets|css|js)\/[^'"]+)['"]/g))
    refs.push(m[1]);
  return refs;
}

// --- Registry / handler integrity -------------------------------------------
export function parseRegistryIds(registryText) {
  return [...registryText.matchAll(/\bT\('([A-Z]\d{2})',/g)].map(m => m[1]);
}
export function parseHandlerKeys(toolText) {
  return [...toolText.matchAll(/^([A-Z]\d{2}):/gm)].map(m => m[1]);
}

// --- Tree audit ---------------------------------------------------------------
function walk(root, rel, out) {
  const entries = readdirSync(join(root, rel), {withFileTypes: true})
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const child = rel ? `${rel}/${entry.name}` : entry.name;
    const abs = join(root, child);
    if (entry.isSymbolicLink() || lstatSync(abs).isSymbolicLink()) {
      out.symlinks.push(child);
    } else if (entry.isDirectory()) {
      if (child === '.git') { out.vcsDirs.push(child); continue; }
      walk(root, child, out);
    } else if (entry.isFile()) {
      out.files.push(child);
    }
  }
}

const posixDirname = rel => {
  const i = rel.lastIndexOf('/');
  return i === -1 ? '' : rel.slice(0, i);
};
// Resolve a reference to a root-relative POSIX path, or null if it is not a
// local file reference (fragment, hash route, external, data:, ...).
export function resolveRef(fromRel, ref, canonicalBase) {
  if (!ref || ref.startsWith('#') || /^(?:data|blob|mailto|tel|javascript):/i.test(ref))
    return null;
  let path = ref;
  if (/^https?:\/\//i.test(ref)) {
    if (canonicalBase && ref.startsWith(canonicalBase))
      path = ref.slice(canonicalBase.length);
    else return null; // genuinely external
  }
  path = path.split('#')[0].split('?')[0];
  if (path === '') return null; // pure fragment/query on the same document
  try { path = decodeURIComponent(path); } catch { /* keep raw path */ }
  const base = path.startsWith('/') ? '' : posixDirname(fromRel);
  const parts = [];
  for (const part of `${base ? base + '/' : ''}${path.replace(/^\//, '')}`.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') { if (parts.length) parts.pop(); else parts.push('..'); }
    else parts.push(part);
  }
  const resolved = parts.join('/');
  // A directory reference ('./', '.', manifest start_url) serves index.html.
  return resolved === '' ? 'index.html' : resolved;
}

export function auditTree(root) {
  const walked = {files: [], symlinks: [], vcsDirs: []};
  walk(root, '', walked);

  const push = [], binary = [], github = [], invalidUtf8 = [];
  const texts = new Map(); // rel -> decoded text, push set only
  let pushBytes = 0;
  for (const rel of walked.files) {
    const buf = readFileSync(join(root, rel));
    const kind = classifyFile(rel, buf);
    const record = {path: rel, bytes: buf.length};
    if (kind === 'push') {
      push.push(record); pushBytes += buf.length;
      texts.set(rel, decodeUtf8(buf));
    } else if (kind === 'binary') binary.push(record);
    else if (kind === 'github') github.push(record);
    else invalidUtf8.push(record);
  }
  const byBytesDesc = (a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path);
  const present = new Map(); // every local file -> its classification
  for (const r of push) present.set(r.path, 'push');
  for (const r of binary) present.set(r.path, 'binary');
  for (const r of github) present.set(r.path, 'github');
  for (const r of invalidUtf8) present.set(r.path, 'invalid-utf8');

  // Secret + local-path scan over the whole push set.
  const secretFindings = [], pathFindings = [];
  for (const [rel, text] of texts) {
    secretFindings.push(...scanSecrets(rel, text));
    pathFindings.push(...scanLocalPaths(rel, text));
  }

  // Reference integrity.
  const references = [];
  const addRefs = (from, refs, canonicalBase, rootRelative = false) => {
    for (const ref of refs) {
      const resolved = resolveRef(rootRelative ? '' : from, ref, canonicalBase);
      if (resolved === null) continue;
      references.push({from, ref, resolved,
        status: present.get(resolved) ?? 'missing'});
    }
  };
  const indexHtml = texts.get('index.html') ?? '';
  const canonicalBase = extractCanonicalBase(indexHtml);
  for (const htmlFile of ['index.html', '404.html'])
    if (texts.has(htmlFile)) addRefs(htmlFile, extractHtmlRefs(texts.get(htmlFile)), canonicalBase);
  if (texts.has('manifest.webmanifest')) {
    try { addRefs('manifest.webmanifest', extractManifestRefs(texts.get('manifest.webmanifest')), canonicalBase); }
    catch (e) { references.push({from: 'manifest.webmanifest', ref: '(parse)',
      resolved: 'manifest.webmanifest', status: 'missing', error: String(e.message)}); }
  }
  if (texts.has('sw.js'))
    addRefs('sw.js', extractSwPrecache(texts.get('sw.js')), canonicalBase);
  for (const [rel, text] of texts) {
    if (!/\.[cm]?js$/.test(rel) || rel.startsWith('vendor/')) continue;
    addRefs(rel, extractJsImports(text), canonicalBase);
    addRefs(rel, extractJsAssetRefs(text), canonicalBase, true);
  }
  const missingRefs = references.filter(r => r.status === 'missing');
  const binaryRefs = references.filter(r => r.status === 'binary');
  const excludedRefs = references.filter(r => r.status === 'github' || r.status === 'invalid-utf8');

  // Registry tool ids vs handler keys (only when the registry exists, so
  // fixture trees without one audit cleanly).
  let registry = null;
  if (texts.has('js/lib/registry.js')) {
    const ids = parseRegistryIds(texts.get('js/lib/registry.js'));
    const handlerKeys = [];
    for (const [rel, text] of texts)
      if (/^js\/tools\/[^/]+\.js$/.test(rel)) handlerKeys.push(...parseHandlerKeys(text));
    const idSet = new Set(ids), keySet = new Set(handlerKeys);
    registry = {
      toolIds: ids.length,
      handlerKeys: handlerKeys.length,
      duplicateIds: ids.filter((id, i) => ids.indexOf(id) !== i),
      duplicateHandlers: handlerKeys.filter((k, i) => handlerKeys.indexOf(k) !== i),
      missingHandlers: ids.filter(id => !keySet.has(id)),
      orphanHandlers: handlerKeys.filter(k => !idSet.has(k)),
    };
  }

  const failures = [];
  if (push.length > LIMITS.maxFiles)
    failures.push(`push set has ${push.length} files, over the ${LIMITS.maxFiles} limit`);
  if (pushBytes > LIMITS.maxBytes)
    failures.push(`push set is ${pushBytes} bytes, over the ${LIMITS.maxBytes} (16 MiB) limit`);
  for (const rel of walked.symlinks)
    failures.push(`symlink (snapshot push cannot carry it): ${rel}`);
  for (const r of invalidUtf8)
    failures.push(`not valid UTF-8, would be dropped/corrupted by the push: ${r.path} (${r.bytes} B)`);
  for (const f of secretFindings.filter(f => f.severity === 'fail'))
    failures.push(`possible secret in code/config: ${f.file}:${f.line} ${f.kind} ${f.match}`);
  for (const f of pathFindings.filter(f => f.severity === 'fail'))
    failures.push(`local absolute path in code/config: ${f.file}:${f.line} ${f.kind} ${f.match}`);
  for (const r of missingRefs)
    failures.push(`referenced file missing: ${r.from} -> ${r.ref} (resolved ${r.resolved})`);
  for (const r of excludedRefs)
    failures.push(`referenced file excluded from push: ${r.from} -> ${r.ref} (resolved ${r.resolved}, ${r.status})`);
  if (registry) {
    for (const id of registry.missingHandlers)
      failures.push(`registry tool ${id} has no handler`);
    for (const k of registry.orphanHandlers)
      failures.push(`handler ${k} has no registry tool`);
    for (const id of registry.duplicateIds)
      failures.push(`duplicate registry tool id: ${id}`);
    for (const k of registry.duplicateHandlers)
      failures.push(`duplicate handler key: ${k}`);
  }

  return {
    root,
    ok: failures.length === 0,
    limits: {...LIMITS},
    totals: {
      filesInTree: walked.files.length,
      pushFiles: push.length,
      pushBytes,
      pushMiB: +(pushBytes / (1024 * 1024)).toFixed(3),
      fileHeadroom: LIMITS.maxFiles - push.length,
      byteHeadroom: LIMITS.maxBytes - pushBytes,
    },
    push: [...push].sort((a, b) => a.path.localeCompare(b.path)),
    largestPushFiles: [...push].sort(byBytesDesc).slice(0, 10),
    binaryExclusions: [...binary].sort(byBytesDesc),
    binaryBytes: binary.reduce((n, r) => n + r.bytes, 0),
    githubExclusions: github,
    invalidUtf8,
    symlinks: walked.symlinks,
    vcsDirsSkipped: walked.vcsDirs,
    secretFindings,
    pathFindings,
    references: {
      checked: references.length,
      missing: missingRefs,
      binaryExcluded: binaryRefs,
      excluded: excludedRefs,
    },
    registry,
    failures,
  };
}

export function formatReport(report) {
  const t = report.totals;
  const lines = [];
  lines.push(`Finalora release audit — ${report.root}`);
  lines.push(`Push set: ${t.pushFiles} files, ${t.pushBytes} bytes (${t.pushMiB} MiB)`);
  lines.push(`Limits:   <= ${report.limits.maxFiles} files (headroom ${t.fileHeadroom}), ` +
    `<= ${report.limits.maxBytes} bytes / 16 MiB (headroom ${t.byteHeadroom})`);
  lines.push(`Tree:     ${t.filesInTree} files total; ` +
    `${report.binaryExclusions.length} binary exclusions (${report.binaryBytes} B), ` +
    `${report.githubExclusions.length} .github exclusions, ` +
    `${report.invalidUtf8.length} invalid-UTF-8, ${report.symlinks.length} symlinks`);
  lines.push('');
  lines.push('Largest push files:');
  for (const r of report.largestPushFiles) lines.push(`  ${String(r.bytes).padStart(9)}  ${r.path}`);
  lines.push('Binary exclusions (separate upload required):');
  for (const r of report.binaryExclusions) lines.push(`  ${String(r.bytes).padStart(9)}  ${r.path}`);
  if (!report.binaryExclusions.length) lines.push('  (none)');
  lines.push('.github exclusions (workflows permission):');
  for (const r of report.githubExclusions) lines.push(`  ${String(r.bytes).padStart(9)}  ${r.path}`);
  if (!report.githubExclusions.length) lines.push('  (none)');
  lines.push('');
  const mentions = [...report.secretFindings, ...report.pathFindings]
    .filter(f => f.severity === 'mention');
  lines.push(`Secret/path scan: ${report.secretFindings.length + report.pathFindings.length} findings, ` +
    `${mentions.length} doc/test/vendor mentions (listed, not failures)`);
  for (const f of mentions) lines.push(`  mention ${f.file}:${f.line} ${f.kind} ${f.match}`);
  const ref = report.references;
  lines.push(`References checked: ${ref.checked}; missing ${ref.missing.length}; ` +
    `binary-excluded ${ref.binaryExcluded.length} (separate upload); excluded ${ref.excluded.length}`);
  for (const r of ref.binaryExcluded)
    lines.push(`  binary-ref ${r.from} -> ${r.resolved}`);
  if (report.registry)
    lines.push(`Registry: ${report.registry.toolIds} tool ids, ${report.registry.handlerKeys} handlers, ` +
      `missing ${report.registry.missingHandlers.length}, orphan ${report.registry.orphanHandlers.length}`);
  lines.push('');
  if (report.ok) lines.push('RESULT: PASS — push set is within snapshot limits, no defects found.');
  else {
    lines.push(`RESULT: FAIL — ${report.failures.length} defect(s):`);
    for (const f of report.failures) lines.push(`  FAIL ${f}`);
  }
  return lines.join('\n');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const rootArg = args.indexOf('--root');
  const root = rootArg !== -1 && args[rootArg + 1]
    ? resolve(args[rootArg + 1])
    : resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const report = auditTree(root);
  if (args.includes('--manifest')) {
    for (const r of report.push) console.log(r.path);
  } else if (args.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatReport(report));
  }
  process.exitCode = report.ok ? 0 : 1;
}
