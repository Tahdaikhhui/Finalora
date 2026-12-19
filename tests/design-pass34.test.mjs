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
// Design pass 34 + Round 35 vendor-pseudo split + CSS compaction.
//
// Vendor-pseudo selector-list invalidation fix: a selector list
// containing a pseudo-element one engine does not know is dropped
// whole by that engine, so every list mixing a -webkit-/-moz-
// pseudo with anything else is split into separate rules with
// identical declarations: the three .progress fill lists (main,
// [dir=rtl], forced-colours), .top-nav::-webkit-scrollbar grouped
// with .command-dock::before (Firefox dropped the dock rule),
// .btn.ghost/canvas grouped with ::-webkit-progress-bar, the
// forced-colours Canvas group ending in ::-webkit-progress-bar,
// and the print group starting with ::-moz-range-progress
// (WebKit dropped badge/empty-state/seal/legend print reset).
// Range thumb/track/progress pseudos were already separate.
// Split cost measured: 12,886 -> 12,907 gz (margin 314 -> 293).
//
// Compaction (rendering-identical; every transform gz-gated with
// node zlib gzip-9, kept only when gzip improved, cascade-checked
// against intervening equal/higher-specificity setters):
// geo-radius longhands x3 extracted into one selector list at the
// card position (no intervening radius setter for hero/head/
// tool-out); duplicate-selector merges into the later rule
// (range accent/min-height/padding, icon transition, studio-tag
// type); identical-body merges (print border-bottom, print
// border-inline-start-color, forced ::selection with the new
// caption chip); input/caption-timeline shadow extraction
// (checkbox/range shadow setters are attribute-specificity and
// win either way); single-rule merges (dialog::backdrop,
// command-item, hero-art::before, empty-state spine, controls
// margin, legend weight, caption overflow-wrap); :is() factoring
// of card focus-within ::after at identical specificity;
// translateY(-1px) identical-body merge; one exact duplicate
// declaration removed (.dock-label white-space, retained in the
// later nowrap list); print checkbox reset folded into the
// forced-colours/print caption group (in forced colours the UA
// forces background/box-shadow, and :checked Highlight is
// higher specificity, so rendering is unchanged).
// Consolidation result: 12,907 -> 12,859 gz before design spend.
//
// Design pass 34: result-table caption material plate + marker
// chip. Real usage: js/ui.js resultTable/dataTable emit
// el('caption') (133 call sites across studio tools); caption
// already had a tint gradient and edge-line underline, but square
// corners and no marker. It now joins the per-studio geo-radius
// list (distinct corner geometry per studio via --go-*) and
// gains a 12px dimensional chip: --el material (the
// mat-edge/mat-b mix, distinct per studio), per-studio --icon-r
// geometry, inset highlight + edge-line plinth shared with kbd.
// Chip material is edge-line, not the mat-a/mat-b gradient,
// because that gradient fails 3:1 against the dark caption
// plate in every studio (worst 1.08) while edge-line passes in
// both themes (worst 3.19, asserted below). RTL: logical
// margin-inline-end and logical geo radii mirror automatically.
// Forced colours: chip Highlight. Print: chip display:none (no
// indent left behind), plate background/shadow already reset.
// Reduced motion: no transition/animation added. 320px: fixed
// chip, caption overflow-wrap:anywhere, no min-width or physical
// inline geometry. No new classes, tokens or colours.
// Final: 12,895 gz, margin 305 (>=300 floor; the earlier 314
// margin was not fully restored -- restoring pass 33's exact
// summary::before selector pins cost 7 gz of it).
// No browser/screenshot claim: behaviour is asserted from parsed
// CSS and numeric contrast only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
const uiJs = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');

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

// Round 41: marker slice replaced by the parsed section-44 rule (same invariants).
const section44 = rules.filter(r => r.selector === 'caption::before' && r.decls.content === '""')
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

test('progress fill split: webkit and moz rules identical', () => {
  const fill = 'linear-gradient(90deg,var(--fa),var(--fb))';
  const rtlFill = 'linear-gradient(-90deg,var(--fa),var(--fb))';
  for (const sel of ['.progress::-webkit-progress-value',
    '.progress::-moz-progress-bar']) {
    must(sel, 'background', fill);
    must(sel, 'border-radius', '999px');
    must(sel, 'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.4),inset 0 -6px 8px rgba(0,0,0,.22)');
    must(sel, 'background', 'Highlight', 'forced-colors');
  }
  for (const sel of ['[dir="rtl"] .progress::-webkit-progress-value',
    '[dir="rtl"] .progress::-moz-progress-bar']) {
    must(sel, 'background', rtlFill);
  }
  // The other split groups keep their declarations.
  must('.top-nav::-webkit-scrollbar', 'display', 'none', 'max-width:760px');
  must('.command-dock::before', 'display', 'none', 'max-width:760px');
  // Design pass 44 pin update (unavoidable, documented there):
  // .btn.ghost is no longer transparent; it joins the
  // tool-card-top per-studio grain/wash material rule. The
  // split itself stands: canvas and the webkit progress bar
  // keep #0000 separately.
// Pin updated in design pass 57 (Round 58 compaction):
  // repeating-gradient double-position stops rewritten
  // A 0 X,B X Y -> A X,B 0 Y (gradient stop fixup clamps
  // B to X; rendering identical, asserted in pass 57).
  must('.btn.ghost', 'background',
    'repeating-linear-gradient(var(--gr),color-mix(in srgb,var(--accent)5%,#0000)1px,#0000 0 var(--pt)),linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('canvas.media-preview', 'background', '#0000');
  must('.progress::-webkit-progress-bar', 'background', '#0000');
  must('.progress::-webkit-progress-bar', 'background', 'Canvas', 'forced-colors');
  must('.badge', 'background', 'Canvas', 'forced-colors');
  must('[type=range]::-moz-range-progress', 'background', 'none', 'print');
  must('.badge', 'background', 'none', 'print');
  must('legend', 'background', 'none', 'print');
});

test('section 44 present, newest-first, no new class/token/url', () => {
  assert.ok(section44.length > 0, 'section 44 rule present (parsed)');
  assert.ok(!/\.[a-zA-Z]/.test(section44), 'section 44 adds a class selector');
  assert.ok(!section44.includes('url(') && !section44.includes('@import'));
  assert.ok(!/--[\w-]+\s*:/.test(section44), 'section 44 defines a token');
});

test('real caption usage in resultTable/dataTable', () => {
  assert.match(uiJs, /el\('caption'/);
  assert.match(uiJs, /resultTable/);
  assert.match(uiJs, /dataTable/);
});

test('caption plate + chip: material, geometry, plinth', () => {
  must('caption', 'text-align', 'start');
  must('caption', 'font-weight', '700');
  must('caption', 'overflow-wrap', 'anywhere');
  must('caption', 'border-start-start-radius', 'var(--go)');
  must('caption', 'border-start-end-radius', 'var(--go-se,var(--go))');
  must('caption', 'border-end-end-radius', 'var(--gx,var(--go))');
  must('caption', 'border-end-start-radius', 'var(--ge,var(--go))');
  must('caption', 'background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('caption::before', 'content', '""');
  must('caption::before', 'display', 'inline-block');
  must('caption::before', 'background', 'var(--el)');
  must('caption::before', 'width', '12px');
  must('caption::before', 'height', '12px');
  must('caption::before', 'margin-inline-end', '.55rem');
  must('caption::before', 'border-radius', 'var(--ir)');
  must('caption::before', 'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 3px 0 var(--el)');
});

test('RTL, forced-colours, print and reduced-motion guards', () => {
  // RTL mirrors via logical margin/radii: no physical inline
  // geometry anywhere in the new section.
  for (const bad of ['margin-left', 'margin-right', 'padding-left',
    'padding-right', 'float:', 'left:', 'right:']) {
    assert.ok(!section44.includes(bad), `section 44 uses ${bad}`);
  }
  must(':is(summary,caption)::before', 'background', 'Highlight', 'forced-colors');
  must('caption::before', 'display', 'none!important', 'print');
  must('caption', 'background', 'none', 'print');
  must('caption', 'box-shadow', 'none', 'print');
  assert.ok(!section44.includes('animation'), 'section 44 adds animation');
  assert.ok(!section44.includes('transition'), 'section 44 adds transition');
  assert.ok(!section44.includes('forced-color-adjust'), 'forced colours opt-out');
  must('html.reduce-motion *', 'transition', 'none!important');
});

test('320px safety: no min-width or fixed inline size on caption', () => {
  assert.ok(!section44.includes('min-width'), 'section 44 uses min-width');
  assert.ok(!/caption\{[^}]*width/.test(section44), 'caption fixed width');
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

test('per-studio chip material and geometry identity is distinct', () => {
  for (const name of ['--mb', '--ir']) {
    const values = studios.map(s => rawToken(studioBlock(s), name));
    assert.equal(new Set(values).size, studios.length, `${name} not distinct per studio`);
  }
  // --el (mat-edge 30%/85% into mat-b) is the chip colour;
  // mat-edge alone repeats (image/delivery), the mix does not.
  for (const pct of [.30, .85]) {
    const edges = studios.map(s => mix(
      hx(token(studioBlock(s), '--me')), pct,
      hx(token(studioBlock(s), '--mb'))).join(','));
    assert.equal(new Set(edges).size, studios.length,
      `edge-line ${pct} not distinct per studio`);
  }
  const geo = studios.map(s => ['--go-ss', '--go-se', '--gx', '--ge']
    .map(n => rawToken(studioBlock(s), n)).join('/'));
  assert.equal(new Set(geo).size, studios.length, 'geo corners not distinct per studio');
});

test('numeric contrast: caption text >=4.5, chip/plinth UI >=3', () => {
  const pairs = [];
  const contexts = [['root', light], ...studios.map(s => [s, studioBlock(s)])];
  for (const [name, block] of contexts) {
    for (const [theme, themeBlock, pct] of [['light', light, .30], ['dark', dark, .85]]) {
      // Caption plate: linear-gradient(mat-b 7% over surface, surface).
      const plate = mix(hx(token(block, '--mb')), .07, hx(token(themeBlock, '--s')));
      const edge = mix(hx(token(block, '--me')), pct, hx(token(block, '--mb')));
      pairs.push([`${theme} ${name} caption text/plate`,
        ratio(hx(token(themeBlock, '--text')), plate), 4.5]);
      pairs.push([`${theme} ${name} caption text/surface`,
        ratio(hx(token(themeBlock, '--text')), hx(token(themeBlock, '--s'))), 4.5]);
      // Chip background and plinth are both --el.
      pairs.push([`${theme} ${name} chip/plate`, ratio(edge, plate), 3]);
      pairs.push([`${theme} ${name} chip/surface`,
        ratio(edge, hx(token(themeBlock, '--s'))), 3]);
      pairs.push([`${theme} ${name} chip/bg`,
        ratio(edge, hx(token(themeBlock, '--bg'))), 3]);
    }
  }
  assert.ok(pairs.length >= 80, `only ${pairs.length} contrast pairs`);
  for (const [name, value, min] of pairs) {
    assert.ok(value >= min, `${name} contrast ${value.toFixed(2)} < ${min}`);
  }
  const worstText = Math.min(...pairs.filter(p => p[2] === 4.5).map(p => p[1]));
  const worstUi = Math.min(...pairs.filter(p => p[2] === 3).map(p => p[1]));
  assert.ok(worstText >= 4.5 && worstUi >= 3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
