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
// Design pass 37 + Round 38 CSS consolidation.
//
// Consolidation first (rendering-identical; every transform
// gz-gated with node zlib gzip-9 in sequence, kept only when
// gzip improved, cascade-checked against intervening setters):
// 12,899 -> 12,888 gz (margin 301 -> 312) before design spend.
// 1. Forced-colours declaration extraction: border-color:
//    CanvasText from .page-organizer li, .hero-passport::before/
//    kbd and legend into one list at the page-organizer position
//    (legend keeps background:Canvas; its only intervening
//    setter is the base border, print legend sets background
//    only, so forced and forced+print winners are unchanged).
//    -3 gz.
// 2. Group dissolution: .fav-btn,.state-warning{color:var(--warn)}
//    repeated into each selector at the same cascade position.
//    -3 gz.
// 3. Group dissolution + adjacent merge: main,.site-footer
//    max-width/margin split in place, footer half folded into
//    the adjacent .site-footer border/padding rule. -1 gz.
// 4. Print declaration join: border-inline-start-color:
//    var(--border) for :is(kbd,.check-row) moved from the early
//    print block into the later print list (main lists, cards,
//    hint); no intervening kbd/check-row setter, and no forced
//    setter for them, so print and forced+print winners hold.
//    -1 gz in final sequence.
// 5. Declaration extraction: font-size:.85rem (.slogan +
//    .result-table thead th) into one list at the slogan
//    position; no intervening thead-th font-size setter. -1 gz.
// 6. Declaration extraction: content:"✓" (.status.ok::before +
//    [type=checkbox]:checked::after) into one list at the
//    status position; no intervening checkbox content setter.
//    -1 gz.
// 7. Declaration extraction: overflow:auto (.table-wrap +
//    .text-preview) into one list at the table-wrap position;
//    print overflow:visible stays later. -1 gz.
// Rejected, measured: summary::before into the caption::
// before/::selection forced list (-5 gz) breaks the design-
// pass33 exact-selector must(); rgba(0,0,0,.10)->.1 (-1 gz)
// breaks the design-pass17 exact-value must(); env() fallback
// 0px->0 is +2 gz and the :root occurrence is pinned by
// design-pass10/15/20/21/22; .site-header/.site-footer shadow
// folds (+4/+2 gz) and .swatch flex fold (+1 gz) are gzip-
// positive; .command-item hover/active identical shadows
// cannot merge at either position (intervening :focus-visible
// shadow is equal specificity); --accent-text extraction
// (-1 gz) removes it from :root and breaks the root token
// inventory pins. Vendor -webkit-/-moz- pseudos were never
// grouped (asserted below).
//
// Design pass 37: progress tray. Real usage: js/ui.js
// progressBar() renders div.progress-wrap[hidden] > progress.
// progress, appended as prog.wrap across the image, audio,
// document and delivery tools, inside the root/mount carrying
// the tool's data-studio; but .progress-wrap had only a
// margin-block rule (plus print display:none) -- the bar sat
// on bare page background with no tray. It now joins existing
// material lists with existing tokens only (distinct across
// all seven studio identities incl. Passport, asserted
// below): the per-studio geo-radius list (distinct corner
// geometry), the caption/command-group/related-tools plate
// (mat-b 7% tint gradient, inset top highlight, edge-line
// bottom plinth), and the forced-colours CanvasText border
// list; its own rule adds padding plus a border-strong frame.
// No display declaration is added, so the hidden attribute
// still hides the tray until progressBar unhides it. No new
// section marker: a /*47*/ rule repeating the selector cost
// +9 gz over editing the existing rule and would have spent
// the margin growth; the pass is documented here instead.
// RTL: logical geo radii, symmetric inset shadows, no
// physical inline geometry (the bar's own RTL fill gradient
// already existed). Forced colours: CanvasText border via
// the existing forced list; bar/track/value forced rules
// already existed. Print: the existing print list already
// hides .progress-wrap entirely. Reduced motion: no
// transition/animation added. 320px: padding only, bar is
// width:100%, no min-width. No new tokens or colours;
// progress-wrap is a pre-existing JS class hook already in
// the CSS class inventory, so no inventory pin changes.
// Contrast (asserted below, 140 numeric pairs): worst text
// 6.68:1 (light muted/plate; the tray itself carries no text
// node, only the bar's aria-label), worst essential UI
// 3.07:1 (dark document edge-line fill/track).
// Final: 12,896 gz, margin 304 (>=300 floor, +3 on the 301
// starting margin -- consolidation saved 11 gz, the tray
// spent 8). No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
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
const trayRules = rules.filter(r => splitTop(r.selector).includes('.progress-wrap'));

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

test('real progress-wrap usage in ui.js', () => {
  assert.match(uiJs, /export function progressBar/);
  assert.match(uiJs, /class:'progress',max:100,value:0/);
  assert.match(uiJs, /class:'progress-wrap',hidden:true/);
  assert.match(uiJs, /wrap\.hidden=false/);
  assert.match(uiJs, /wrap\.hidden=true/);
});

test('progress tray material: geo corners, tint, plinth, frame', () => {
  must('.progress-wrap', 'border-start-start-radius', 'var(--go)');
  must('.progress-wrap', 'border-start-end-radius', 'var(--go-se,var(--go))');
  must('.progress-wrap', 'border-end-end-radius', 'var(--gx,var(--go))');
  must('.progress-wrap', 'border-end-start-radius', 'var(--ge,var(--go))');
  must('.progress-wrap', 'background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.progress-wrap', 'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  must('.progress-wrap', 'margin-block', '.8rem');
  must('.progress-wrap', 'padding', '.6rem');
  must('.progress-wrap', 'border', '1px solid var(--bs)');
  // No display declaration outside print: [hidden] must still hide it.
  for (const r of trayRules) {
    if (!r.context.some(c => c.includes('print'))) {
      assert.ok(!('display' in r.decls),
        `.progress-wrap display would override hidden: ${r.selector}`);
    }
    for (const prop of Object.keys(r.decls)) {
      assert.ok(!prop.startsWith('--'), `tray defines token ${prop}`);
      assert.ok(!['transition', 'animation', 'transform'].includes(prop),
        `tray adds ${prop}`);
    }
  }
});

test('RTL, forced-colours, print and reduced-motion guards', () => {
  for (const r of trayRules) {
    for (const bad of ['margin-left', 'margin-right', 'padding-left',
      'padding-right', 'float', 'left', 'right']) {
      assert.ok(!(bad in r.decls), `tray uses physical ${bad}`);
    }
  }
  // Bar fill already mirrors in RTL; vendor rules stay separate.
  must('[dir="rtl"] .progress::-webkit-progress-value', 'background',
    'linear-gradient(-90deg,var(--fa),var(--fb))');
  must('[dir="rtl"] .progress::-moz-progress-bar', 'background',
    'linear-gradient(-90deg,var(--fa),var(--fb))');
  must('.progress-wrap', 'border', '1px solid CanvasText', 'forced-colors');
  must('.progress', 'border', '1px solid CanvasText', 'forced-colors');
  must('.progress', 'background', 'Canvas', 'forced-colors');
  must('.progress::-webkit-progress-value', 'background', 'Highlight', 'forced-colors');
  must('.progress::-moz-progress-bar', 'background', 'Highlight', 'forced-colors');
  must('.progress-wrap', 'display', 'none!important', 'print');
  // No motion added; both global guards remain for existing motion.
  must('html.reduce-motion *', 'transition', 'none!important');
  must('*', 'transition', 'none!important', 'prefers-reduced-motion:reduce');
});

test('320px safety: no min-width or fixed inline size on the tray', () => {
  for (const r of trayRules) {
    assert.ok(!('min-width' in r.decls) && !('width' in r.decls),
      `tray fixed inline size: ${r.selector}`);
  }
  must('.progress', 'width', '100%');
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

test('per-studio tray identity is distinct', () => {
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
  // Corner geometry tuple differs in every studio identity.
  const geo = studios.map(s => ['--go-ss', '--go-se', '--gx', '--ge']
    .map(n => rawToken(studioBlock(s), n)).join('/'));
  assert.equal(new Set(geo).size, studios.length, 'geo corners not distinct per studio');
});

test('numeric contrast: tray text >=4.5, frame/plinth/fill UI >=3', () => {
  const pairs = [];
  for (const s of studios) {
    const block = studioBlock(s);
    for (const [theme, themeBlock, pct] of [['light', light, .30], ['dark', dark, .85]]) {
      // Tray: linear-gradient(mat-b 7% over surface, surface).
      const plate = mix(hx(token(block, '--mb')), .07, hx(token(themeBlock, '--s')));
      const edge = mix(hx(token(block, '--me')), pct, hx(token(block, '--mb')));
      for (const fg of ['--text', '--mu']) {
        pairs.push([`${theme} ${s} ${fg}/plate`,
          ratio(hx(token(themeBlock, fg)), plate), 4.5]);
      }
      pairs.push([`${theme} ${s} edge/plate`, ratio(edge, plate), 3]);
      pairs.push([`${theme} ${s} edge/bg`,
        ratio(edge, hx(token(themeBlock, '--bg'))), 3]);
      pairs.push([`${theme} ${s} border-strong/bg`,
        ratio(hx(token(themeBlock, '--bs')), hx(token(themeBlock, '--bg'))), 3]);
      pairs.push([`${theme} ${s} border-strong/plate`,
        ratio(hx(token(themeBlock, '--bs')), plate), 3]);
      // Bar fill: mat-a->mat-b in light, accent-text(atd)->edge-line
      // in dark, against the surface2 track and the tray plate.
      const fills = theme === 'light'
        ? [hx(token(block, '--ma')), hx(token(block, '--mb'))]
        : [hx(token(block, '--ad')), edge];
      fills.forEach((fill, i) => {
        pairs.push([`${theme} ${s} fill${i}/track`,
          ratio(fill, hx(token(themeBlock, '--s2'))), 3]);
        pairs.push([`${theme} ${s} fill${i}/plate`, ratio(fill, plate), 3]);
      });
    }
  }
  assert.ok(pairs.length >= 140, `only ${pairs.length} contrast pairs`);
  for (const [name, value, min] of pairs) {
    assert.ok(value >= min, `${name} contrast ${value.toFixed(2)} < ${min}`);
  }
  const worstText = Math.min(...pairs.filter(p => p[2] === 4.5).map(p => p[1]));
  const worstUi = Math.min(...pairs.filter(p => p[2] === 3).map(p => p[1]));
  assert.ok(worstText >= 4.5 && worstUi >= 3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
