// Round 48 pin revision: rendering-identical CSS compaction
// (internal token renames --surface/--mat-*/--edge-line etc. to
// short forms, var(--x)NN% colour-mix spacing, root --geo/--ir/
// --grain/--pitch defaults replacing fallback chains, dead
// declarations removed, keyframe/view-transition names shortened,
// attribute values unquoted, identical-specificity :is() factoring,
// cascade-checked forced/print block merges) plus design pass 47
// audio-player shell. Exact selector/token/value pins below are
// updated to the renamed/factored equivalents; behaviour, contrast
// and budget assertions are unchanged in force. See
// tests/design-pass47.test.mjs for the compaction ledger.
// Round 41 pin revision: CSS compaction (section-marker comments removed,
// attribute values unquoted except [dir="rtl"], boolean (forced-colors)/(hover)
// media contexts, @media( spacing, --go corner default, token renames
// --es/--eo/--ei/--ir/--fa/--fb/--rd) is rendering-identical; exact-string
// pins below were revised to the same parsed selector+property assertions.
// Design pass 35 + Round 36 CSS compaction.
//
// Compaction first (rendering-identical; every transform gz-gated
// with node zlib gzip-9, kept only when gzip improved, contents of
// merged blocks kept in original relative order):
// 12,895 -> 12,818 gz (margin 305 -> 382) before design spend.
// 1. Dead code: empty @media print{} removed.
// 2. Duplicate-selector merge: .top-nav a background/box-shadow
//    folded into its base rule (intervening aria-current and
//    focus-visible setters are higher specificity, print reset
//    remains later, so winners are unchanged).
// 3. Same-query @media block merges, each cascade-checked
//    against every intervening rule, including forced-colours +
//    print co-application (combined winners preserved: summary
//    and range print resets stay after forced Highlight, th
//    print stays after forced Canvas, badge/seal forced Canvas
//    stays after print background:none):
//    - no-preference: view-transition/skeleton/rise, status
//      vde and fav-btn active folded into the dialog/skeleton
//      block (animation/keyframes only; reduce/print
//      animation:none!important and html:not(.reduce-motion)
//      guards unchanged; fav transform stays after hover scale).
//    - forced-colours: focus/caret, organizer, empty/hint,
//      display-none list, safe-zone/swatch/dropzone-drag and
//      range Highlight folded into the tool-id/card/hero/kbd
//      block; focus/status folded into the icon-outline block
//      then into the invalid-input block; dock-active/th/fav/
//      seal/skeleton/badge Canvas folded into the preview/
//      progress/outline block. Intervening setters are other
//      elements/properties or lower specificity.
//    - print: summary/range, the display-none/body/main block,
//      @page/details/hero/tool-id, inputs/status/badge/seal and
//      the border-inline-start list folded into one print block
//      (print winners over forced Highlight/Canvas preserved);
//      th print folded into the background/shadow reset block.
//    - forced+print combined: select, skip/checkbox/caption/
//      command and hint/status folded into the preview/swatch
//      block (base setters for each remain earlier).
//    - 380px: controls-btn/swatch/hero/empty folded into the
//      controls/status/tool/progress block; reduce: the global
//      transition/animation kill folded into the transform-none
//      block (none!important wins regardless of order; scroll
//      and backdrop setters remain earlier).
// Rejected/reverted, measured: declaration extractions (border,
// radius, font-weight, transition, overflow-wrap groups),
// duplicate-selector splits (rule-38 group, studio-icon offset,
// command focus shadow) and most other media merges were
// gzip-negative despite raw savings; rgba(0,0,0,.10)->.1 and
// merging summary::before into the caption/selection selector
// list were reverted for exact pins (design-pass17 .10 value,
// design-pass33 exact summary selector and class-free section
// 43 slice). Vendor -webkit-/-moz- pseudos were never merged
// into shared selector lists (asserted below).
//
// Design pass 35: Passport asset-row drag states. Real usage:
// js/passport.js renders each asset as .controls.asset-row
// (draggable, role=group) and toggles .dragging/.drag-over, but
// those classes had zero CSS rules -- feedback was transient
// inline opacity/outline only, left as hooks in Round 20 when
// the gzip guard had 17 B of headroom. They now get the studio
// material treatment with existing tokens only (passport
// bronze/gold in shipped use; generic tokens, distinct in all
// seven studios, asserted below): grab cursor and opacity-only
// transition on the row (animates the existing inline opacity),
// dragging lift shadow shared with empty-state/dropzone
// (edge-line top light, mat-b bottom shade, plinth), drag-over
// mat-b tint gradient plate (same plate as caption/command
// group) with edge-line inset ring + plinth. No transform on
// the drop target, so dragover cannot flicker. RTL: no physical
// inline geometry, symmetric inset shadows. Forced colours:
// drag-over Highlight outline with !important (beats the inline
// outline hook). Print: background/shadow reset and opacity
// restored with !important (beats inline opacity). Reduced
// motion: opacity transition only, killed by both global
// guards. 320px: no width/min-width added. No new tokens or
// colours; asset-row/dragging/drag-over are pre-existing JS
// class hooks, new only to the CSS class inventory (the
// design-pass20 inventory pin needs those three names added).
// Final: 12,893 gz, margin 307 (>=300 floor, above the 305
// starting margin). No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
const passportJs = readFileSync(new URL('../js/passport.js', import.meta.url), 'utf8');

// --- CSS rule parser (selector + declarations + media context) ---
function parseRules(source) {
  const clean = source.replace(/\/\*[^*]*\*\//g, '');
  const rules = [];
  const walk = (text, context) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open === -1) break;
      const prelude = text.slice(i, open).trim();
      let depth = 1, j = open + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') depth--;
        j++;
      }
      const body = text.slice(open + 1, j - 1);
      if (prelude.startsWith('@media') || prelude.startsWith('@supports') || prelude.startsWith('@container')) {
        walk(body, [...context, prelude.replace(/\s+/g, ' ')]);
      } else if (!prelude.startsWith('@')) {
        const decls = {};
        for (const part of body.split(';')) {
          const colon = part.indexOf(':');
          if (colon > 0) decls[part.slice(0, colon).trim()] = part.slice(colon + 1).trim();
        }
        rules.push({ selector: prelude.replace(/\s+/g, ' '), decls, context });
      }
      i = j;
    }
  };
  walk(clean, []);
  return rules;
}
const rules = parseRules(css);
function splitTop(s) {
  const a = []; let d = 0, st = 0;
  for (let j = 0; j < s.length; j++) {
    if ('(['.includes(s[j])) d++;
    else if (')]'.includes(s[j])) d--;
    else if (s[j] === ',' && !d) { a.push(s.slice(st, j).trim()); st = j + 1; }
  }
  a.push(s.slice(st).trim());
  return a;
}
function must(selector, prop, value, contextPart) {
  const hit = rules.some(r =>
    splitTop(r.selector).includes(selector) &&
    r.decls[prop] === value &&
    (contextPart === undefined
      ? r.context.length === 0
      : r.context.some(c => c.includes(contextPart))));
  assert.ok(hit, `missing ${selector} { ${prop}: ${value} }${contextPart ? ` in ${contextPart}` : ''}`);
}

// Round 41: marker slice replaced by parsed section-45 rules (same invariants).
const section45 = rules.filter(r => ['.asset-row','.asset-row.drag-over'].includes(r.selector))
  .map(r => r.selector+'{'+Object.entries(r.decls).map(([p,v])=>p+':'+v).join(';')+'}').join('');

test('budget: CSS gzip-9 within unchanged 13,200 guard', () => {
  const gz = gzipSync(Buffer.from(css), { level: 9 }).length;
  assert.ok(gz <= 13200, `CSS ${gz} gz exceeds guard`);
  assert.ok(13200 - gz >= 250, `margin ${13200 - gz} below Round 39 floor 250 (was 300; design pass 38 intentional spend)`);
});

test('no selector list mixes vendor pseudos with anything else', () => {
  for (const r of rules) {
    const sels = splitTop(r.selector);
    const vendor = sels.filter(s => /-(webkit|moz)-/.test(s));
    if (vendor.length) {
      assert.equal(sels.length, 1,
        `vendor pseudo grouped in list: ${r.selector}`);
    }
    assert.ok(!(/-webkit-/.test(r.selector) && /-moz-/.test(r.selector)),
      `webkit+moz in one list: ${r.selector}`);
  }
});

test('section 45 present, newest-first, no new token/url', () => {
  assert.ok(section45.length > 0, 'section 45 rules present (parsed)');
  assert.ok(section45.includes('.asset-row'), 'section 45 styles the asset row');
  assert.ok(!section45.includes('url(') && !section45.includes('@import'));
  assert.ok(!/--[\w-]+\s*:/.test(section45), 'section 45 defines a token');
  assert.ok(!section45.includes('forced-color-adjust'), 'forced colours opt-out');
});

test('real asset-row drag usage in passport.js', () => {
  assert.match(passportJs, /class:'controls asset-row',draggable:'true'/);
  assert.match(passportJs, /classList\.add\('dragging'\)/);
  assert.match(passportJs, /classList\.toggle\('drag-over',on\)/);
  // Pre-existing inline hooks the CSS complements / overrides.
  assert.match(passportJs, /style\.opacity='\.55'/);
  assert.match(passportJs, /style\.outline=on\?'2px solid var\(--accent-text\)'/);
});

test('asset-row drag material: cursor, opacity motion, plate, lift', () => {
  must('.asset-row', 'cursor', 'grab');
  must('.asset-row', 'transition', 'opacity .18s var(--eo)');
  must('.asset-row.drag-over', 'background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.asset-row.drag-over', 'box-shadow',
    'inset 0 0 0 2px var(--el),inset 0 -3px 0 var(--el)');
  must('.asset-row.dragging', 'box-shadow',
    'inset 0 3px 0 var(--el),inset 0 -16px 24px ' +
    'color-mix(in srgb,var(--mb)7%,#0000),' +
    '0 3px 0 color-mix(in srgb,var(--mb)25%,var(--border))');
  // No transform on the drop target: dragover cannot flicker.
  assert.ok(!section45.includes('transform'), 'section 45 adds transform');
  assert.ok(!section45.includes('animation'), 'section 45 adds animation');
});

test('RTL, forced-colours, print and reduced-motion guards', () => {
  for (const bad of ['margin-left', 'margin-right', 'padding-left',
    'padding-right', 'float:', 'left:', 'right:']) {
    assert.ok(!section45.includes(bad), `section 45 uses ${bad}`);
  }
  // Forced colours beats the inline outline hook.
  must('.asset-row.drag-over', 'outline', '3px solid Highlight!important', 'forced-colors');
  must('.asset-row.drag-over', 'outline-offset', '2px!important', 'forced-colors');
  // Print resets plate/lift and restores inline opacity.
  must('.asset-row.drag-over', 'background', 'none', 'print');
  must('.asset-row.drag-over', 'box-shadow', 'none', 'print');
  must('.asset-row.dragging', 'box-shadow', 'none', 'print');
  must('.asset-row.dragging', 'opacity', '1!important', 'print');
  // Opacity-only transition, killed by both global guards.
  must('html.reduce-motion *', 'transition', 'none!important');
  must('*', 'transition', 'none!important', 'prefers-reduced-motion:reduce');
});

test('320px safety: no min-width or fixed inline size in section 45', () => {
  assert.ok(!section45.includes('min-width'), 'section 45 uses min-width');
  assert.ok(!/\.asset-row[^{]*\{[^}]*\bwidth\s*:/.test(section45),
    'asset-row fixed width');
});

// --- Numeric contrast, tokens parsed from the shipped CSS ---
const blockOf = re => css.match(re)[1];
const token = (block, name) => block.match(new RegExp(name + ':(#[0-9a-f]{6})', 'i'))[1];
const rawToken = (block, name) => (block.match(new RegExp(name + ':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light = blockOf(/:root\{([^}]*)\}/);
const dark = blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios = ['video', 'image', 'audio', 'caption', 'document', 'delivery', 'passport'];
const studioBlock = s => blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
const hx = h => [0, 2, 4].map(i => parseInt(h.slice(1 + i, 3 + i), 16));
const lum = c => {
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = c.map(f);
  return .2126 * r + .7152 * g + .0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + .05) / (y + .05);
};
const mix = (a, p, b) => a.map((v, i) => Math.round(v * p + b[i] * (1 - p)));

test('per-studio drag material identity is distinct', () => {
  const matB = studios.map(s => rawToken(studioBlock(s), '--mb'));
  assert.equal(new Set(matB).size, studios.length, '--mb not distinct per studio');
  // --el (mat-edge 30%/85% into mat-b) is ring/plinth/lift
  // colour; mat-edge alone repeats (image/delivery), mix does not.
  for (const pct of [.30, .85]) {
    const edges = studios.map(s => mix(
      hx(token(studioBlock(s), '--me')), pct,
      hx(token(studioBlock(s), '--mb'))).join(','));
    assert.equal(new Set(edges).size, studios.length,
      `edge-line ${pct} not distinct per studio`);
  }
});

test('numeric contrast: row text >=4.5, ring/plinth UI >=3', () => {
  const pairs = [];
  const contexts = [['root', light], ...studios.map(s => [s, studioBlock(s)])];
  for (const [name, block] of contexts) {
    for (const [theme, themeBlock, pct] of [['light', light, .30], ['dark', dark, .85]]) {
      // Drag-over plate: linear-gradient(mat-b 7% over surface, surface).
      const plate = mix(hx(token(block, '--mb')), .07, hx(token(themeBlock, '--s')));
      const edge = mix(hx(token(block, '--me')), pct, hx(token(block, '--mb')));
      for (const fg of ['--text', '--mu']) {
        pairs.push([`${theme} ${name} ${fg}/plate`,
          ratio(hx(token(themeBlock, fg)), plate), 4.5]);
        pairs.push([`${theme} ${name} ${fg}/surface`,
          ratio(hx(token(themeBlock, fg)), hx(token(themeBlock, '--s'))), 4.5]);
      }
      // Ring and plinth are both --el.
      pairs.push([`${theme} ${name} ring/plate`, ratio(edge, plate), 3]);
      pairs.push([`${theme} ${name} ring/surface`,
        ratio(edge, hx(token(themeBlock, '--s'))), 3]);
      pairs.push([`${theme} ${name} ring/bg`,
        ratio(edge, hx(token(themeBlock, '--bg'))), 3]);
    }
  }
  assert.ok(pairs.length >= 112, `only ${pairs.length} contrast pairs`);
  for (const [name, value, min] of pairs) {
    assert.ok(value >= min, `${name} contrast ${value.toFixed(2)} < ${min}`);
  }
  const worstText = Math.min(...pairs.filter(p => p[2] === 4.5).map(p => p[1]));
  const worstUi = Math.min(...pairs.filter(p => p[2] === 3).map(p => p[1]));
  assert.ok(worstText >= 4.5 && worstUi >= 3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
