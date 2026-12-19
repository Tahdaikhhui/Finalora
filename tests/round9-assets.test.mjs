// Round 9 worker A: OG/social + icon PNG assets.
// The PNGs are generated procedurally by scripts/generate-assets.py from
// Finalora's own mark geometry. These guards keep the wired metadata, the
// manifest icon entries and the real files on disk in agreement: correct
// PNG signature, IHDR dimensions, sane sizes, opaque apple-touch icon.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync, statSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://tahdaikhhui.github.io/Finalora/';

// name -> [width, height, maxBytes, colourType]  (2 = RGB opaque, 6 = RGBA)
const PNGS = {
  'assets/og.png': [1200, 630, 300 * 1024, 2],
  'assets/favicon-32.png': [32, 32, 32 * 1024, 6],
  'assets/apple-touch-icon.png': [180, 180, 128 * 1024, 2],
  'assets/icon-192.png': [192, 192, 128 * 1024, 6],
  'assets/icon-512.png': [512, 512, 256 * 1024, 2],
};

function pngHeader(rel) {
  const buf = readFileSync(resolve(root, rel));
  assert.deepEqual([...buf.subarray(0, 8)],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], `${rel}: PNG signature`);
  assert.equal(buf.toString('ascii', 12, 16), 'IHDR', `${rel}: first chunk is IHDR`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colourType: buf[25],
    bytes: buf.length,
  };
}

test('round9 assets: PNG files exist with exact IHDR dimensions and sane sizes', () => {
  for (const [rel, [w, h, maxBytes, colourType]] of Object.entries(PNGS)) {
    const head = pngHeader(rel);
    assert.equal(head.width, w, `${rel} width`);
    assert.equal(head.height, h, `${rel} height`);
    assert.equal(head.bitDepth, 8, `${rel} bit depth`);
    assert.equal(head.colourType, colourType,
      `${rel} colour type (apple-touch/og/512 must be opaque RGB)`);
    assert.ok(head.bytes > 500, `${rel} suspiciously small: ${head.bytes} bytes`);
    assert.ok(head.bytes < maxBytes,
      `${rel} too large: ${head.bytes} bytes (cap ${maxBytes})`);
  }
  // The SVG sources stay: og.svg/favicon.svg remain the vector originals.
  for (const rel of ['assets/og.svg', 'assets/favicon.svg', 'assets/logo.svg',
                     'scripts/generate-assets.py']) {
    assert.ok(existsSync(resolve(root, rel)), `${rel} must exist`);
    assert.ok(statSync(resolve(root, rel)).size > 0, `${rel} non-empty`);
  }
});

test('round9 assets: index.html wires og.png and PNG icons', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  const meta = (attr, val) => {
    const m = html.match(new RegExp(`<meta ${attr}="${val}"[^>]*content="([^"]*)"`));
    assert.ok(m, `missing meta ${val}`);
    return m[1];
  };
  assert.equal(meta('property', 'og:image'), BASE + 'assets/og.png');
  assert.equal(meta('property', 'og:image:type'), 'image/png');
  assert.equal(meta('property', 'og:image:width'), '1200');
  assert.equal(meta('property', 'og:image:height'), '630');
  assert.equal(meta('name', 'twitter:image'), BASE + 'assets/og.png');
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ld, 'JSON-LD block present');
  assert.equal(JSON.parse(ld[1]).image, BASE + 'assets/og.png');
  // Round 10: og.svg returns deliberately as a SECOND og:image fallback
  // (og.png is a binary asset uploaded separately from text pushes; see
  // DEPLOYMENT.md). PNG must stay first — crawlers that take the first
  // image get the PNG once uploaded; SVG-accepting crawlers have a
  // fallback until then.
  const ogImages=[...html.matchAll(/<meta property="og:image" content="([^"]*)"/g)]
    .map(m=>m[1]);
  assert.deepEqual(ogImages,[BASE+'assets/og.png',BASE+'assets/og.svg'],
    'og:image order: PNG primary, SVG fallback');
  assert.match(html, /<link rel="icon" href="assets\/favicon\.svg" type="image\/svg\+xml">/);
  assert.match(html, /<link rel="icon" href="assets\/favicon-32\.png" type="image\/png" sizes="32x32">/);
  assert.match(html, /<link rel="apple-touch-icon" href="assets\/apple-touch-icon\.png" sizes="180x180">/);
});

test('round9 assets: manifest icons match real files and dimensions', () => {
  const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.webmanifest'), 'utf8'));
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);
  const bySrc = new Map(manifest.icons.map(i => [i.src, i]));
  // SVG icon kept.
  assert.equal(bySrc.get('assets/favicon.svg')?.type, 'image/svg+xml');
  for (const rel of ['assets/favicon-32.png', 'assets/icon-192.png', 'assets/icon-512.png']) {
    const entry = bySrc.get(rel);
    assert.ok(entry, `manifest missing ${rel}`);
    assert.equal(entry.type, 'image/png', `${rel} manifest type`);
    const head = pngHeader(rel);
    assert.equal(entry.sizes, `${head.width}x${head.height}`,
      `${rel} manifest sizes must equal real IHDR dimensions`);
  }
  // 512 is declared maskable only because the generator keeps the mark
  // inside the maskable safe zone (see scripts/generate-assets.py).
  assert.match(bySrc.get('assets/icon-512.png').purpose, /\bmaskable\b/);
  assert.match(bySrc.get('assets/icon-512.png').purpose, /\bany\b/);
  // Every manifest icon src resolves to a real file.
  for (const icon of manifest.icons) {
    assert.ok(existsSync(resolve(root, icon.src)), `manifest icon ${icon.src} exists`);
  }
});
