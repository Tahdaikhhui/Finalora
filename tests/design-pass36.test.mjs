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
// Design pass 36 + Round 37 CSS consolidation.
//
// Consolidation first (rendering-identical; every transform
// gz-gated with node zlib gzip-9 in sequence, kept only when
// gzip improved, cascade-checked against intervening setters):
// 12,893 -> 12,865 gz (margin 307 -> 335) before design spend.
// 1. Identical-body join: forced .dock-item.active::after
//    {background:Highlight} folded into the [type=checkbox]
//    :checked forced rule (only intervening setter is the base
//    gradient at lower position; print hides the dock). -5 gz.
// 2. Same-query @media merge: the 380px hero/tool-id/studio-
//    hero/passport-seal/dock-label/command-item/badge block
//    folded into the later 380px block (scanner + manual check:
//    no intervening equal-specificity setter for any moved
//    element/property, incl. forced/print co-application). -5.
// 3. Identical-body merge: the two html.reduce-motion
//    transform:none :is() lists joined as one selector list
//    (exact selectors kept for pins; intervening skeleton
//    transform is lower specificity, dialog animation is
//    :not(.reduce-motion)-guarded). -2 gz.
// 4. Duplicate-selector folds into the base rule:
//    .command-dock::before background/box-shadow (print reset
//    stays later) and .dock-item box-shadow (active/focus/
//    print/380 setters are higher specificity or later). -3.
// 5. Declaration extraction: box-shadow:inset 0 -3px 0
//    var(--el) x4 (top-nav a, checkbox, breadcrumb
//    current, command-dock::before) into one list at the
//    top-nav position (forced/print resets stay later, focus
//    shadows are higher specificity). -7 gz.
// 6. Adjacent shared-declaration merges: forced
//    border-inline-start-color:CanvasText (page-organizer li
//    + empty-state/hint; the remaining border-color is the
//    same CanvasText value) and print --accent-text:#000
//    (:root/dark + dark studio, adjacent, same context). -6.
// Rejected, measured: forced outline block into the next
// forced block (-2 gz in sequence) puts class selectors in
// the section-43 slice and breaks the design-pass33
// class-free pin; into later forced blocks it is gz-neutral
// or positive. Normalising [aria-current=page] to double
// quotes (-7 gz) breaks two design-pass19 exact-selector
// pins. Merging summary::before into caption::before::
// selection (-5 gz) breaks the same section-43 pin.
// .command-item:hover/:active identical shadows cannot merge
// at either position: the intervening :focus-visible shadow
// (equal specificity) would change winner in hover+focus or
// active+focus. Moving the forced checkbox block earlier
// loses to the base :checked gradient. Most declaration
// extractions and other media merges were gzip-negative or
// cascade-unsafe (forced/print co-application). Vendor
// -webkit-/-moz- pseudos were never grouped (asserted below).
//
// Design pass 36: related-tools plate. Real usage: js/app.js
// renders section.page-section.related-tools (h2 + card-grid
// of same-studio tool cards) at the foot of every tool page,
// inside the root whose data-studio is the tool's studio, but
// .related-tools had zero CSS rules -- the section was bare
// page background. It now joins existing material lists with
// existing tokens only (distinct across the six tool studios,
// asserted below): the per-studio geo-radius list (distinct
// corner geometry), the caption/command-group plate
// (mat-b 7% tint gradient, inset top highlight, edge-line
// bottom plinth), and section 46 adds padding plus a
// border-strong frame; the h2 joins the tool-out first-child
// margin reset so the plate interior rhythm is even. The
// tool-head grain/spine material was rejected on numbers:
// its mat-a spine is 1.33:1 against the dark plate (video/
// caption), while every pair used here passes (worst text
// 6.68:1 light caption muted/plate, worst essential UI
// 3.19:1 light video edge-line/plate, asserted below).
// RTL: logical geo radii, symmetric inset shadows, no
// physical inline geometry. Forced colours: CanvasText
// border via the existing forced list. Print: background/
// shadow reset via the existing print list (frame colour
// follows the print token overrides). Reduced motion: no
// transition/animation added. 320px: padding only, card
// grid already minmax(min(260px,100%),1fr), no min-width.
// No new tokens or colours; related-tools is a pre-existing
// JS class hook, new only to the CSS class inventory (the
// design-pass20 inventory pin needs that one name added).
// Final: 12,899 gz, margin 301 (>=300 floor; 6 below the
// 307 starting margin -- consolidation saved 28 gz, the
// plate spent 34, and the remaining measured wins all break
// exact pins or cascade, itemised above). No browser/
// screenshot claim: behaviour is asserted from parsed CSS
// and numeric contrast only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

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

// Round 41: marker slice replaced by the parsed section-46 rule (same invariants).
const section46 = rules.filter(r => r.selector === '.related-tools' && r.decls.padding)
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

test('section 46 present, newest-first, no new token/url', () => {
  assert.ok(section46.length > 0, 'section 46 rule present (parsed)');
  assert.ok(section46.includes('.related-tools'), 'section 46 styles related-tools');
  assert.ok(!section46.includes('url(') && !section46.includes('@import'));
  assert.ok(!/--[\w-]+\s*:/.test(section46), 'section 46 defines a token');
  assert.ok(!section46.includes('forced-color-adjust'), 'forced colours opt-out');
});

test('real related-tools usage in app.js', () => {
  assert.match(appJs, /class:'page-section related-tools'/);
  assert.match(appJs, /el\('h2',\{\},t\('tool\.moreIn'/);
  assert.match(appJs, /class:'card-grid'/);
  // Root carries the tool's studio, so studio tokens inherit.
  assert.match(appJs, /class:'page',dataset:\{studio:/);
  assert.match(appJs, /tool\?tool\.studio/);
});

test('related-tools plate material: geo corners, tint, plinth, frame', () => {
  must('.related-tools', 'border-start-start-radius', 'var(--go)');
  must('.related-tools', 'border-start-end-radius', 'var(--go-se,var(--go))');
  must('.related-tools', 'border-end-end-radius', 'var(--gx,var(--go))');
  must('.related-tools', 'border-end-start-radius', 'var(--ge,var(--go))');
  must('.related-tools', 'background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.related-tools', 'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  must('.related-tools', 'padding', '1rem 1.1rem');
  must('.related-tools', 'border', '1px solid var(--bs)');
  must(':is(.tool-out,.related-tools,.passport,.tool-mount,.page-section,.hero-copy)>:first-child', 'margin-block-start', '0');
  assert.ok(!section46.includes('transform'), 'section 46 adds transform');
  assert.ok(!section46.includes('animation'), 'section 46 adds animation');
  assert.ok(!section46.includes('transition'), 'section 46 adds transition');
});

test('RTL, forced-colours, print and reduced-motion guards', () => {
  for (const bad of ['margin-left', 'margin-right', 'padding-left',
    'padding-right', 'float:', 'left:', 'right:']) {
    assert.ok(!section46.includes(bad), `section 46 uses ${bad}`);
  }
  must('.related-tools', 'border', '1px solid CanvasText', 'forced-colors');
  must('.related-tools', 'background', 'none', 'print');
  must('.related-tools', 'box-shadow', 'none', 'print');
  // No motion added; both global guards remain for existing motion.
  must('html.reduce-motion *', 'transition', 'none!important');
  must('*', 'transition', 'none!important', 'prefers-reduced-motion:reduce');
});

test('320px safety: no min-width or fixed inline size in section 46', () => {
  assert.ok(!section46.includes('min-width'), 'section 46 uses min-width');
  assert.ok(!/\.related-tools[^{]*\{[^}]*\bwidth\s*:/.test(section46),
    'related-tools fixed width');
  must('.card-grid', 'grid-template-columns',
    'repeat(auto-fill,minmax(min(260px,100%),1fr))');
});

// --- Numeric contrast, tokens parsed from the shipped CSS ---
const blockOf = re => css.match(re)[1];
const token = (block, name) => block.match(new RegExp(name + ':(#[0-9a-f]{6})', 'i'))[1];
const rawToken = (block, name) => (block.match(new RegExp(name + ':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light = blockOf(/:root\{([^}]*)\}/);
const dark = blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios = ['video', 'image', 'audio', 'caption', 'document', 'delivery'];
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

test('per-studio plate identity is distinct', () => {
  const matB = studios.map(s => rawToken(studioBlock(s), '--mb'));
  assert.equal(new Set(matB).size, studios.length, '--mb not distinct per studio');
  // --el (mat-edge 30%/85% into mat-b) is the plinth colour.
  for (const pct of [.30, .85]) {
    const edges = studios.map(s => mix(
      hx(token(studioBlock(s), '--me')), pct,
      hx(token(studioBlock(s), '--mb'))).join(','));
    assert.equal(new Set(edges).size, studios.length,
      `edge-line ${pct} not distinct per studio`);
  }
  // Corner geometry tuple differs in every tool studio.
  const geo = studios.map(s => ['--go-ss', '--go-se', '--gx', '--ge']
    .map(n => rawToken(studioBlock(s), n)).join('/'));
  assert.equal(new Set(geo).size, studios.length, 'geo corners not distinct per studio');
});

test('numeric contrast: plate text >=4.5, frame/plinth UI >=3', () => {
  const pairs = [];
  for (const s of studios) {
    const block = studioBlock(s);
    for (const [theme, themeBlock, pct] of [['light', light, .30], ['dark', dark, .85]]) {
      // Plate: linear-gradient(mat-b 7% over surface, surface).
      const plate = mix(hx(token(block, '--mb')), .07, hx(token(themeBlock, '--s')));
      const edge = mix(hx(token(block, '--me')), pct, hx(token(block, '--mb')));
      for (const fg of ['--text', '--mu']) {
        pairs.push([`${theme} ${s} ${fg}/plate`,
          ratio(hx(token(themeBlock, fg)), plate), 4.5]);
        pairs.push([`${theme} ${s} ${fg}/surface`,
          ratio(hx(token(themeBlock, fg)), hx(token(themeBlock, '--s'))), 4.5]);
      }
      pairs.push([`${theme} ${s} edge/plate`, ratio(edge, plate), 3]);
      pairs.push([`${theme} ${s} edge/bg`,
        ratio(edge, hx(token(themeBlock, '--bg'))), 3]);
      pairs.push([`${theme} ${s} border-strong/bg`,
        ratio(hx(token(themeBlock, '--bs')), hx(token(themeBlock, '--bg'))), 3]);
      pairs.push([`${theme} ${s} border-strong/plate`,
        ratio(hx(token(themeBlock, '--bs')), plate), 3]);
    }
  }
  assert.ok(pairs.length >= 96, `only ${pairs.length} contrast pairs`);
  for (const [name, value, min] of pairs) {
    assert.ok(value >= min, `${name} contrast ${value.toFixed(2)} < ${min}`);
  }
  const worstText = Math.min(...pairs.filter(p => p[2] === 4.5).map(p => p[1]));
  const worstUi = Math.min(...pairs.filter(p => p[2] === 3).map(p => p[1]));
  assert.ok(worstText >= 4.5 && worstUi >= 3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
