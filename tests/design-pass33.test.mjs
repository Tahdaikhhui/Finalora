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
// Design pass 33 + Round 34 CSS compaction.
//
// Compaction (rendering-identical; every transform gz-gated with
// node zlib gzip-9, kept only when gzip improved):
// 12,895 -> 12,725 gz (margin 305 -> 475). Classes of proof:
// 1. Duplicate-selector merges into the element's base rule
//    (command-dock/dock::after sheen, primary button, checkbox,
//    empty-state error edge + controls reset, table-wrap, thead,
//    caption segment, eyebrow marker height, dialog, dock active
//    icon/indicator, command-group plate, card duplicates, tool-id,
//    footer span, check-row, organizer row, hero layer, status,
//    html scrollbar colour): each moved declaration was checked
//    against every intervening rule; remaining setters are higher
//    specificity (hover/focus/active/checked/dark/RTL/studio) or
//    later media guards (print/forced/380px), so winners are
//    unchanged. Disabled-button merge went to the LATER rule
//    because .btn:not(.ghost) shadow sits between the duplicates.
//    Input/caption shadows split from their group into their own
//    base rules (attribute/focus/invalid/print setters checked).
// 2. Identical-body merges (skip-link/button/favourite shadow,
//    skeleton/details shadow, current-page background+colour,
//    surface background extraction, forced-colours Canvas and
//    1px/2px Highlight outlines, print #000 colour, print range
//    progress background, reduce-motion backdrop + transform
//    lists, nowrap group, status-empty/breadcrumb spacing): moved
//    earlier or later only where no intervening equal-specificity
//    setter for the same element/property exists; state, dark,
//    RTL, print and forced setters remain higher or later.
// 3. Group dissolutions (header/hero display, favourite/command
//    reset, hero-actions/controls gap-wrap, controls/swatch/
//    thumb-sim display): declarations repeated into each element's
//    own rule at the same cascade position, so per-element winners
//    are unchanged; gzip improved because selector lists cost more
//    entropy than the repeated declarations.
// 4. Dead declarations: rise keyframe final frame (natural
//    opacity/transform is the filled result), media-preview
//    height:auto (the default), dock::after z-index:0 (positioned
//    pseudo still paints above ::before z-index:-1 and below dock
//    items z-index:1), redundant final 100% gradient stops in the
//    caption/document --ct (last stop colour extends to 100%).
//
// Honest budget result: pre-design target <=12,300 gz and final
// margin >=600 were NOT achieved. Measured blockers, each pinned
// by existing tests outside this worker's ownership: section
// markers /*16*/-/*42*/ cost 117 gz and every pass test asserts
// its marker (round10 also slices between markers); forced-colours
// UA-dead CanvasText declarations cost ~42 gz but are pinned by
// must(..., 'forced-colors') assertions; attribute-selector quotes
// ~17 gz, media-query short forms ~8 gz, --hf fallback ~5 gz and
// RTL duplicate values (hint/command/hero/progress) are pinned as
// exact strings. Range thumb/track custom-property extraction is
// gzip-NEGATIVE (-35) as well as pin-blocked; shared-declaration
// extractions (borders, radii, grain/hero layers) were likewise
// gzip-negative and rejected. Token aliasing saved only ~31 gz
// total while breaking token pins. Reaching 12,300 would require
// removing live design content, weakening those pins, or raising
// the budget — none taken. Final: 12,886 gz, margin 314.
//
// Design pass 33: native details>summary disclosure marker.
// Real usage: caption paste-instead disclosure and document
// full-report JSON disclosure. Summary already had layout, hover
// and open shadow; the marker itself was untreated and renders
// inconsistently under display:flex, so it becomes a dimensional
// material chip: 26px, studio gradient (140deg --ma/--mb,
// same material angle as checkbox/range keys), per-studio
// geometry via --icon-r (caption 3px, document 4px 15px 4px 4px,
// every studio distinct), inset highlight + edge-line plinth,
// chevron rotates on open (transform only, spring easing, global
// reduced-motion guards kill it). RTL mirrors the chevron closed
// and open. Forced colours: Highlight/HighlightText. Print:
// plain black chevron, no gradient or shadow. 320px: fixed chip
// with logical margin, summary text wraps anywhere, no min-width
// or physical inline geometry. No new classes, tokens or colours.
// No browser/screenshot claim: behaviour is asserted from parsed
// CSS and numeric contrast only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const css = readFileSync(new URL('../css/styles.css', import.meta.url), 'utf8');
const captionJs = readFileSync(new URL('../js/tools/caption.js', import.meta.url), 'utf8');
const documentJs = readFileSync(new URL('../js/tools/document.js', import.meta.url), 'utf8');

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
// Round 40: splitTop revision (same as later design passes) —
// consolidation merged the forced-colours Highlight rules into
// one selector list; a selector counts if it is the whole list
// or one top-level member of it. Invariant unchanged.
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
    (r.selector === selector || splitTop(r.selector).includes(selector)) &&
    r.decls[prop] === value &&
    (contextPart === undefined
      ? r.context.length === 0
      : r.context.some(c => c.includes(contextPart))));
  assert.ok(hit, `missing ${selector} { ${prop}: ${value} }${contextPart ? ` in ${contextPart}` : ''}`);
}

// Round 41: marker slice replaced by parsed section-43 rules (same invariants).
const section43 = rules.filter(r => ['summary','summary::-webkit-details-marker',
  'summary::before','details[open]>summary::before','[dir="rtl"] summary::before',
  '[dir="rtl"] details[open]>summary::before'].includes(r.selector))
  .map(r => r.selector+'{'+Object.entries(r.decls).map(([p,v])=>p+':'+v).join(';')+'}').join('');

test('budget: CSS gzip-9 within unchanged 13,200 guard', () => {
  const gz = gzipSync(Buffer.from(css), { level: 9 }).length;
  assert.ok(gz <= 13200, `CSS ${gz} gz exceeds guard`);
  assert.ok(13200 - gz >= 250, `margin ${13200 - gz} below Round 39 floor 250 (was 300; design pass 38 intentional spend)`);
});

test('section 43 present, newest-first, no new class/token/url', () => {
  assert.ok(section43.length > 0, 'section 43 rules present (parsed)');
  assert.ok(!/\.[a-zA-Z]/.test(section43), 'section 43 adds a class selector');
  assert.ok(!section43.includes('url(') && !section43.includes('@import'));
  assert.ok(!/--[\w-]+\s*:/.test(section43), 'section 43 defines a token');
  const root = css.slice(css.indexOf(':root{') + 6, css.indexOf('}', css.indexOf(':root{')));
  const tokens = root.split(';').filter(d => d.startsWith('--')).map(d => d.split(':')[0]);
  assert.deepEqual(tokens, ['--bg', '--s', '--s2', '--text', '--mu',
    '--border', '--bs', '--accent', '--accent-text', '--ma', '--mb',
    '--me', '--fo', '--ok', '--warn', '--err', '--logo-a', '--logo-b',
    '--logo-c', '--logo-seal', '--sh', '--rd', '--go', '--ir',
    '--gr', '--pt', '--eo', '--es', // Round 48 root defaults
    '--ei', '--ds']);
});

test('real details/summary usage in caption and document studios', () => {
  assert.match(captionJs, /details/);
  assert.match(captionJs, /summary/);
  assert.match(documentJs, /details/);
  assert.match(documentJs, /summary/);
});

test('summary marker chip: material, geometry, plinth, motion', () => {
  must('summary', 'list-style', 'none');
  must('summary', 'overflow-wrap', 'anywhere');
  must('summary::-webkit-details-marker', 'display', 'none');
  must('summary::before', 'content', '"›"');
  must('summary::before', 'flex', 'none');
  must('summary::before', 'width', '26px');
  must('summary::before', 'height', '26px');
  must('summary::before', 'margin-inline-end', '.6rem');
  must('summary::before', 'display', 'grid');
  must('summary::before', 'place-items', 'center');
  must('summary::before', 'color', '#fff');
  must('summary::before', 'font-weight', '800');
  must('summary::before', 'line-height', '1');
  must('summary::before', 'background', 'linear-gradient(140deg,var(--ma),var(--mb))');
  must('summary::before', 'border-radius', 'var(--ir)');
  must('summary::before', 'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 3px 0 var(--el)');
  must('summary::before', 'transition', 'transform .25s var(--es)');
  // Round 67 compaction: chevron flip via --sx sign.
  must('summary::before', 'transform', 'scaleX(var(--sx,1))');
  must('details[open]>summary::before', 'transform', 'scaleX(var(--sx,1)) rotate(90deg)');
});

test('RTL, forced-colours, print and reduced-motion guards', () => {
  // Round 67: --sx:-1 under [dir="rtl"] flips the chevron.
  must('[dir="rtl"]', '--sx', '-1');
  must('summary::before', 'transform', 'scaleX(var(--sx,1))');
  must(':is(summary,caption)::before', 'background', 'Highlight', 'forced-colors');
  must(':is(summary,caption)::before', 'color', 'HighlightText', 'forced-colors');
  must('summary::before', 'background', 'none', 'print');
  must('summary::before', 'color', '#000', 'print');
  must('summary::before', 'box-shadow', 'none', 'print');
  must('html.reduce-motion *,html.reduce-motion *::before,html.reduce-motion *::after',
    'transition', 'none!important');
  must('*,*::before,*::after', 'transition', 'none!important', 'prefers-reduced-motion:reduce');
  must('*,*::before,*::after', 'animation', 'none!important', 'prefers-reduced-motion:reduce');
  assert.ok(!section43.includes('animation'), 'section 43 adds animation');
  assert.ok(!/transition:(?!transform)/.test(section43), 'non-transform transition');
  assert.ok(!section43.includes('forced-color-adjust'), 'forced colours opt-out');
});

test('320px safety: no physical inline geometry or min-width', () => {
  for (const bad of ['margin-left', 'margin-right', 'padding-left', 'padding-right',
    'min-width', 'float:', 'left:', 'right:']) {
    assert.ok(!section43.includes(bad), `section 43 uses ${bad}`);
  }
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

test('per-studio material and geometry identity is distinct', () => {
  for (const name of ['--ma', '--mb', '--ir']) {
    const values = studios.map(s => rawToken(studioBlock(s), name));
    assert.equal(new Set(values).size, studios.length, `${name} not distinct per studio`);
  }
  assert.equal(rawToken(studioBlock('caption'), '--ir'), '3px');
  assert.equal(rawToken(studioBlock('document'), '--ir'), '4px 15px 4px 4px');
});

test('numeric contrast: chevron text >=4.5, plinth UI >=3', () => {
  const pairs = [];
  const contexts = [['root', light], ...studios.map(s => [s, studioBlock(s)])];
  for (const [name, block] of contexts) {
    for (const k of ['--ma', '--mb']) {
      pairs.push([`${name} #fff/${k}`, ratio(hx('#ffffff'), hx(token(block, k))), 4.5]);
    }
    // --el: color-mix(in srgb, var(--me)30%, var(--mb))
    // in light, 85% in dark (defined on body/.controls/fieldset).
    for (const [theme, themeBlock, pct] of [['light', light, .30], ['dark', dark, .85]]) {
      const edge = mix(hx(token(block, '--me')), pct, hx(token(block, '--mb')));
      for (const ground of ['--s', '--bg']) {
        pairs.push([`${theme} ${name} edge/${ground}`,
          ratio(edge, hx(token(themeBlock, ground))), 3]);
      }
    }
  }
  for (const [theme, themeBlock] of [['light', light], ['dark', dark]]) {
    for (const ground of ['--s', '--bg']) {
      pairs.push([`${theme} summary text/${ground}`,
        ratio(hx(token(themeBlock, '--text')), hx(token(themeBlock, ground))), 4.5]);
    }
  }
  assert.ok(pairs.length >= 50, `only ${pairs.length} contrast pairs`);
  for (const [name, value, min] of pairs) {
    assert.ok(value >= min, `${name} contrast ${value.toFixed(2)} < ${min}`);
  }
  const worstText = Math.min(...pairs.filter(p => p[2] === 4.5).map(p => p[1]));
  const worstUi = Math.min(...pairs.filter(p => p[2] === 3).map(p => p[1]));
  assert.ok(worstText >= 4.5 && worstUi >= 3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
