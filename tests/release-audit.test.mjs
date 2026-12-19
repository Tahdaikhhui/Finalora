// Round 13 pre-push release audit: classification, secret/path scanning,
// reference extraction, and an integration assertion that the real tree is
// inside the GitHub snapshot-push limits (UTF-8 text only, <= 2000 files,
// <= 16 MiB, no binary/symlinks; .github/** and PNGs excluded).
//
// Credential/path fixtures are assembled from pieces so this file itself
// never contains a credential-shaped literal for the audit to flag.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, dirname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {
  LIMITS, classifyFile, isValidUtf8, fileCategory,
  scanSecrets, scanLocalPaths,
  extractHtmlRefs, extractCanonicalBase, extractManifestRefs,
  extractSwPrecache, extractJsImports, extractJsAssetRefs,
  parseRegistryIds, parseHandlerKeys, resolveRef, auditTree,
} from '../scripts/release-audit.mjs';

const REPO_ROOT = join(dirname(new URL(import.meta.url).pathname), '..');
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]);

function fixtureTree(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'finalora-audit-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  for (const [rel, content] of Object.entries(files)) {
    mkdirSync(join(root, dirname(rel)), {recursive: true});
    writeFileSync(join(root, rel), content);
  }
  return root;
}
const ICON_192 = 'assets/icon-192.png';
const minimalSite = {
  'index.html': '<link rel="canonical" href="https://example.github.io/Finalora/">'
    + '<link rel="stylesheet" href="css/styles.css">'
    + '<link rel="manifest" href="manifest.webmanifest">'
    + '<script type="module" src="js/app.js"></script>',
  'css/styles.css': 'body{}',
  'js/app.js': "import {x} from './lib.js';\n",
  'js/lib.js': 'export const x=1;\n',
  'manifest.webmanifest': JSON.stringify({start_url: '.', icons: [{src: ICON_192}]}),
  'assets/icon-192.png': PNG_BYTES,
  'sw.js': "const PRECACHE=['./','index.html','assets/icon-192.png'];\n",
  '.github/workflows/ci.yml': 'name: CI\n',
};

test('classification: push vs binary vs .github vs invalid UTF-8', () => {
  assert.equal(classifyFile('js/app.js', Buffer.from('const x=1;')), 'push');
  assert.equal(classifyFile('.nojekyll', Buffer.alloc(0)), 'push');
  assert.equal(classifyFile('assets/og.png', PNG_BYTES), 'binary');
  assert.equal(classifyFile('assets/photo.JPG', Buffer.from('not really a jpeg')), 'binary');
  assert.equal(classifyFile('.github/workflows/ci.yml', Buffer.from('name: CI')), 'github');
  assert.equal(classifyFile('js/broken.js', Buffer.from([0x66, 0x80, 0xfe])), 'invalid-utf8');
  assert.equal(isValidUtf8(Buffer.from('héllo — ✓')), true);
  assert.equal(isValidUtf8(Buffer.from([0xc3, 0x28])), false);
  assert.equal(fileCategory('docs/GUIDES.md'), 'doc');
  assert.equal(fileCategory('tests/x.test.mjs'), 'test');
  assert.equal(fileCategory('vendor/lib.min.js'), 'vendor');
  assert.equal(fileCategory('js/app.js'), 'code');
});

test('secret scan: high-confidence shapes fail anywhere, values redacted', () => {
  const token = 'ghp_' + 'A'.repeat(36);
  for (const rel of ['js/app.js', 'README.md', 'tests/x.test.mjs']) {
    const [finding] = scanSecrets(rel, `const t="${token}";`);
    assert.equal(finding.severity, 'fail', rel);
    assert.equal(finding.kind, 'github-token');
    assert.ok(!finding.match.includes(token), 'report must not echo the secret');
  }
  const keyHeader = '-'.repeat(5) + 'BEGIN PRIVATE KEY' + '-'.repeat(5);
  assert.equal(scanSecrets('docs/NOTES.md', keyHeader)[0].severity, 'fail');
});

test('secret scan: generic assignments fail in code, mention in docs/tests', () => {
  const line = 'api_key = "' + 'a1b2'.repeat(6) + '"';
  assert.equal(scanSecrets('js/config.js', line)[0].severity, 'fail');
  assert.equal(scanSecrets('SECURITY.md', line)[0].severity, 'mention');
  assert.equal(scanSecrets('tests/x.test.mjs', line)[0].severity, 'mention');
  // Placeholders and non-assignments are not findings.
  // Fixture built dynamically so the literal assignment never appears in
  // repo text (CI's grep secret scan must stay strict, no allowlist).
  const placeholder = 'api' + '_key = "your-key-here-123456"';
  assert.deepEqual(scanSecrets('js/config.js', placeholder), []);
  assert.deepEqual(scanSecrets('js/app.js', 'const token=++renderToken;'), []);
  assert.deepEqual(scanSecrets('js/app.js', 'throw new Error("password-protected file");'), []);
});

test('local-path scan: code fails, doc/test mentions listed, bare scheme ignored', () => {
  const unix = '/' + 'home/alice/project/secret.txt';
  const windows = 'C:' + '\\Users\\alice\\project';
  const fileUrl = 'file' + ':///etc/passwd';
  assert.equal(scanLocalPaths('js/app.js', `fetch("${unix}")`)[0].severity, 'fail');
  assert.equal(scanLocalPaths('js/app.js', windows)[0].kind, 'windows-path');
  assert.equal(scanLocalPaths('js/app.js', fileUrl)[0].kind, 'file-url');
  assert.equal(scanLocalPaths('tests/x.test.mjs', windows)[0].severity, 'mention');
  assert.equal(scanLocalPaths('README.md', unix)[0].severity, 'mention');
  // Prose/comment scheme mentions and URL regex fragments are not leaks.
  assert.deepEqual(scanLocalPaths('js/app.js', '// guarded so file://, insecure contexts degrade'), []);
  assert.deepEqual(scanLocalPaths('js/app.js', "const re=/https:\\/\\//;"), []);
});

test('reference extraction: html, manifest, service worker, js', () => {
  const html = '<link rel="canonical" href="https://example.github.io/Finalora/">'
    + '<link rel="modulepreload" href="js/ui.js">'
    + '<meta property="og:image" content="https://example.github.io/Finalora/assets/og.png">'
    + "<script src='js/app.js'></script><a href=\"#/tools\">Tools</a>";
  assert.equal(extractCanonicalBase(html), 'https://example.github.io/Finalora/');
  // src/href refs first, then og:/twitter: meta image refs.
  assert.deepEqual(extractHtmlRefs(html), [
    'https://example.github.io/Finalora/', 'js/ui.js', 'js/app.js', '#/tools',
    'https://example.github.io/Finalora/assets/og.png',
  ]);
  assert.deepEqual(
    extractManifestRefs('{"start_url":".","icons":[{"src":"a.png"},{"src":"b.svg"}]}'),
    ['a.png', 'b.svg', '.']);
  assert.deepEqual(
    extractSwPrecache("const PRECACHE=[\n './',\n 'index.html',\n];\nconst x=1;"),
    ['./', 'index.html']);
  assert.deepEqual(extractJsAssetRefs(
    "navigator.serviceWorker.register('sw.js');"
    + "const lib={src:'vendor/pdf-lib-1.17.1.min.js'};"),
    ['sw.js', 'vendor/pdf-lib-1.17.1.min.js']);
});

test('js imports: real specifiers only, string-contained examples skipped', () => {
  const src = [
    "import {a} from './a.js';",
    'import "./side-effect.js";',
    "const load=()=>import('./lazy.js');",
    "import test from 'node:test';",
    "throw new TypeError('e.g. ()=>import(\"./x.js\")');",
    'assert.ok(app.includes("import(\'./passport.js\')"));',
    "// import {old} from './gone.js';",
  ].join('\n');
  assert.deepEqual(extractJsImports(src), ['./a.js', './side-effect.js', './lazy.js']);
});

test('resolveRef: relative, canonical-base, fragment, query, directory', () => {
  const base = 'https://example.github.io/Finalora/';
  assert.equal(resolveRef('index.html', 'css/styles.css', base), 'css/styles.css');
  assert.equal(resolveRef('js/tools/a.js', '../lib/b.js', base), 'js/lib/b.js');
  assert.equal(resolveRef('index.html', base + 'assets/og.png', base), 'assets/og.png');
  assert.equal(resolveRef('index.html', 'https://other.example/x.png', base), null);
  assert.equal(resolveRef('index.html', '#/tools', base), null);
  assert.equal(resolveRef('index.html', './', base), 'index.html');
  assert.equal(resolveRef('manifest.webmanifest', '.', base), 'index.html');
  assert.equal(resolveRef('tests/x.test.mjs', '../js/worker.js?probe=1', base), 'js/worker.js');
});

test('registry parsing: ids and handler keys', () => {
  assert.deepEqual(parseRegistryIds("T('V01','video',500,'x'),\nT('I02','image',50,'y'),"),
    ['V01', 'I02']);
  assert.deepEqual(parseHandlerKeys('export const t={\nV01:async()=>{},\nI02:async()=>{},\n};'),
    ['V01', 'I02']);
});

test('auditTree: clean fixture passes, binary refs warn, exclusions listed', t => {
  const report = auditTree(fixtureTree(t, minimalSite));
  assert.equal(report.ok, true, report.failures.join('\n'));
  assert.equal(report.totals.pushFiles, 6);
  assert.deepEqual(report.binaryExclusions.map(r => r.path), ['assets/icon-192.png']);
  assert.deepEqual(report.githubExclusions.map(r => r.path), ['.github/workflows/ci.yml']);
  assert.equal(report.references.missing.length, 0);
  // Manifest icon + SW precache both reference the excluded PNG.
  assert.equal(report.references.binaryExcluded.length, 2);
  assert.ok(report.totals.pushBytes <= LIMITS.maxBytes);
});

test('auditTree: missing reference, invalid UTF-8, secret, local path fail', t => {
  const missing = auditTree(fixtureTree(t, {
    ...minimalSite, 'index.html': '<script src="js/gone.js"></script>',
  }));
  assert.equal(missing.ok, false);
  assert.ok(missing.failures.some(f => f.includes('js/gone.js')));

  const invalid = auditTree(fixtureTree(t, {
    ...minimalSite, 'js/lib.js': Buffer.from([0x65, 0x80, 0xfe]),
  }));
  assert.equal(invalid.ok, false);
  assert.ok(invalid.failures.some(f => f.includes('not valid UTF-8')));

  const secret = auditTree(fixtureTree(t, {
    ...minimalSite, 'js/lib.js': 'export const api_key="' + 'z9'.repeat(12) + '";',
  }));
  assert.equal(secret.ok, false);
  assert.ok(secret.failures.some(f => f.includes('possible secret')));

  const localPath = auditTree(fixtureTree(t, {
    ...minimalSite, 'js/lib.js': 'export const p="/' + 'home/alice/x";',
  }));
  assert.equal(localPath.ok, false);
  assert.ok(localPath.failures.some(f => f.includes('local absolute path')));
});

test('auditTree: symlinks fail; registry handler mismatch fails', t => {
  const root = fixtureTree(t, minimalSite);
  try {
    symlinkSync(join(root, 'js/lib.js'), join(root, 'js/link.js'));
    const report = auditTree(root);
    assert.equal(report.ok, false);
    assert.deepEqual(report.symlinks, ['js/link.js']);
  } catch (e) {
    if (e.code !== 'EPERM' && e.code !== 'EACCES') throw e;
  }

  const mismatch = auditTree(fixtureTree(t, {
    ...minimalSite,
    'js/lib/registry.js': "export const TOOLS=[T('V01','video',1,'x'),T('V02','video',1,'y')];",
    'js/tools/video.js': 'export const videoTools={\nV01:async()=>{},\nV03:async()=>{},\n};',
  }));
  assert.equal(mismatch.ok, false);
  assert.deepEqual(mismatch.registry.missingHandlers, ['V02']);
  assert.deepEqual(mismatch.registry.orphanHandlers, ['V03']);
});

test('integration: current tree is inside snapshot-push limits', () => {
  const report = auditTree(REPO_ROOT);
  assert.deepEqual(report.failures, []);
  assert.equal(report.ok, true);
  assert.ok(report.totals.pushFiles <= LIMITS.maxFiles,
    `${report.totals.pushFiles} push files`);
  assert.ok(report.totals.pushBytes <= LIMITS.maxBytes,
    `${report.totals.pushBytes} push bytes`);
  assert.deepEqual(report.invalidUtf8, []);
  assert.deepEqual(report.symlinks, []);
  assert.equal(report.references.missing.length, 0);
  assert.ok(report.binaryExclusions.some(r => r.path === 'assets/og.png'));
  assert.ok(report.githubExclusions.some(r => r.path === '.github/workflows/ci.yml'));
  assert.equal(report.registry.toolIds, 75);
  assert.equal(report.registry.handlerKeys, 75);
  assert.deepEqual(report.registry.missingHandlers, []);
  assert.deepEqual(report.registry.orphanHandlers, []);
});

test('integration: CLI --json and --manifest agree with the audit', () => {
  const script = join(REPO_ROOT, 'scripts/release-audit.mjs');
  const json = JSON.parse(execFileSync(process.execPath, [script, '--json'], {encoding: 'utf8'}));
  assert.equal(json.ok, true);
  const manifest = execFileSync(process.execPath, [script, '--manifest'], {encoding: 'utf8'})
    .trim().split('\n');
  assert.equal(manifest.length, json.totals.pushFiles);
  assert.ok(manifest.includes('index.html'));
  assert.ok(!manifest.some(p => p.endsWith('.png')), 'no PNG in the text push set');
  assert.ok(!manifest.some(p => p.startsWith('.github/')), 'no .github in the text push set');
});
