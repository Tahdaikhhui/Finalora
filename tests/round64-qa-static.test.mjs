// Round 64: QA evidence + static checks for the next Phase A
// slice (mobile 320, dark/light, keyboard journeys). These are
// STATIC guards only: they prove the hooks the live slice will
// exercise exist in the shipped shell/CSS/JS. They are not
// rendered, keyboard-walkthrough, or screen-reader evidence and
// must not be cited as such in docs/QUALITY-LEDGER.md.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('index.html');
const css=read('css/styles.css');
const app=read('js/app.js');

// --- viewport / 320px guards -------------------------------------
test('viewport meta: device-width, initial-scale 1, cover, zoom allowed',()=>{
  const m=html.match(/<meta name="viewport" content="([^"]+)">/);
  assert.ok(m,'viewport meta present');
  assert.match(m[1],/width=device-width/);
  assert.match(m[1],/initial-scale=1\b/);
  assert.match(m[1],/viewport-fit=cover/);
  // Pinch zoom must stay available (200% zoom check, Phase A §2).
  assert.ok(!/user-scalable\s*=\s*no/.test(m[1]));
  assert.ok(!/maximum-scale/.test(m[1]));
});

test('320px: smallest breakpoint guards header, dialog, type',()=>{
  // A max-width breakpoint at or below 380px must exist so the
  // 320px floor is inside a guarded range, not unstyled space.
  const bps=[...css.matchAll(/@media\(max-width:(\d+)px\)/g)].map(x=>+x[1]);
  assert.ok(bps.some(b=>b<=380),`breakpoints ${bps}`);
  const small=[...css.matchAll(/@media\(max-width:380px\)\{/g)];
  assert.ok(small.length>=1);
  // Theme text label hides (icon + aria-label remain), wordmark
  // shrinks, dialog padding tightens, h1 steps down.
  assert.match(css,/@media\(max-width:380px\)\{[^}]*#theme-label[^}]*display:none/);
  assert.match(css,/\.wordmark\{font-size:1rem/);
  assert.match(css,/dialog\{padding:\.9rem\}/);
  assert.match(css,/h1\{font-size:1\.9rem\}/);
});

test('320px: no horizontal-scroll sources in shell layout',()=>{
  assert.match(css,/html,body\{overflow-x:clip\}/);
  assert.match(css,/\*\{box-sizing:border-box\}/);
  // No fixed pixel width above the 320px floor anywhere in CSS.
  const wide=[...css.matchAll(/(?<![-\w])width:(\d+)px/g)].map(x=>+x[1]).filter(w=>w>320);
  assert.deepEqual(wide,[]);
  const minWide=[...css.matchAll(/min-(?:width|inline-size):(\d+)px/g)].map(x=>+x[1]).filter(w=>w>320);
  assert.deepEqual(minWide,[]);
  // Dialog is viewport-relative, never a fixed 560px at 320px.
  assert.match(css,/dialog\{[^}]*width:min\(560px,92vw\)/);
});

test('320px: dock compresses to seven equal items, labels ellipsize',()=>{
  // <=760px: dock spans full width, items flex equally with
  // min-width:0 so 7 items fit 320px without overflow.
  assert.match(css,/@media\(max-width:760px\)\{[^]*?\.command-dock\{inset:auto 0 0;transform:none;max-width:none/);
  assert.match(css,/\.dock-item\{flex:1 1 0;min-width:0;min-height:52px/);
  assert.match(css,/\.dock-label[^}]*overflow:hidden;text-overflow:ellipsis;white-space:nowrap/);
  assert.match(css,/@media\(max-width:380px\)\{[^]*?\.dock-label\{letter-spacing:-\.01em;font-size:\.56rem\}/);
  // Dock clearance token shrinks with the dock and still reserves
  // scroll/body space so end-of-page content is not covered.
  assert.match(css,/@media\(max-width:760px\)\{:root\{--ds:calc\(5\.75rem \+ env\(safe-area-inset-bottom,0px\)\)\}/);
  assert.match(css,/body\{[^}]*padding-bottom:var\(--ds\)/);
  assert.match(css,/scroll-padding-bottom:calc\(var\(--ds\) \+ 16px\)/);
});

test('header breakpoints: slogan/Ctrl-K hide, nav scrolls, no wrap trap',()=>{
  assert.match(css,/@media\(max-width:1120px\)\{\.slogan,#command-kbd\{display:none\}\}/);
  assert.match(css,/@media\(max-width:860px\)\{[^]*?\.site-header\{gap:\.5rem/);
  assert.match(css,/@media\(max-width:760px\)\{[^]*?\.top-nav\{order:3;width:100%;flex-wrap:nowrap;overflow-x:auto/);
});

// --- dark/light token pairs --------------------------------------
const tokens=block=>Object.fromEntries(
  [...block.matchAll(/(--[\w-]+):([^;]+)/g)].map(x=>[x[1],x[2].trim()]));
const root=tokens(css.match(/:root\{([^}]*)\}/)[1]);
const dark=tokens(css.match(/html\[data-theme=dark\]\{([^}]*)\}/)[1]);

test('dark/light: every colour token redefined for dark, geometry shared',()=>{
  // Colour-bearing root tokens must have a dark counterpart;
  // geometry/motion tokens (--ds, --rd, easings, studio material
  // --ma/--mb/--me) are intentionally theme-invariant.
  for(const t of ['--bg','--s','--s2','--text','--mu','--border','--bs',
    '--accent-text','--fo','--ok','--warn','--err','--sh',
    '--logo-a','--logo-b','--logo-c','--logo-seal'])
    assert.ok(t in dark,`${t} missing dark value`);
  assert.match(css,/:root\{color-scheme:light;/);
  assert.match(css,/html\[data-theme=dark\]\{color-scheme:dark;/);
  assert.match(html,/<meta name="color-scheme" content="light dark">/);
  // Browser chrome colour matches each theme's --bg exactly.
  assert.ok(html.includes(`media="(prefers-color-scheme: light)" content="${root['--bg']}"`));
  assert.ok(html.includes(`media="(prefers-color-scheme: dark)" content="${dark['--bg']}"`));
});

const lum=hex=>{
  const h=hex.replace('#','');
  const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255)
    .map(c=>c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4);
  return 0.2126*r+0.7152*g+0.0722*b;
};
const ratio=(a,b)=>{
  const [x,y]=[lum(a),lum(b)];
  return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
};

test('dark/light: core text/status/focus token pairs meet contrast floors',()=>{
  // Numeric token evidence only (Phase A §9: supporting, not a
  // substitute for rendered spot checks). Body/muted/status text
  // >= 4.5:1 on both surfaces; focus token >= 3:1 (UI) on --bg.
  for(const [name,t] of [['light',root],['dark',{...root,...dark}]]){
    for(const fg of ['--text','--mu','--ok','--warn','--err'])
      for(const bg of ['--bg','--s'])
        assert.ok(ratio(t[fg],t[bg])>=4.5,
          `${name} ${fg} on ${bg} = ${ratio(t[fg],t[bg]).toFixed(2)}:1`);
    assert.ok(ratio(t['--fo'],t['--bg'])>=3,
      `${name} --fo on --bg = ${ratio(t['--fo'],t['--bg']).toFixed(2)}:1`);
  }
});

test('theme control: three-state cycle with state in its accessible name',()=>{
  assert.match(html,/<button id="theme-toggle"[^>]*aria-label="Theme: auto\. Activate to switch theme">/);
  assert.ok(app.includes("const THEME_ORDER=['auto','light','dark'];"));
  // applyTheme rewrites the label with current + next state, so
  // the name always announces where a press will go. (A cycling
  // button, not aria-pressed: three states, not two.)
  assert.match(app,/themeBtn\.setAttribute\('aria-label',t\('theme\.aria',\{current:themeLabel\(theme\),next:themeLabel\(next\)\}\)\)/);
  assert.match(app,/matchMedia\('\(prefers-color-scheme: dark\)'\)/);
});

// --- keyboard hooks ----------------------------------------------
test('skip link: first in body, targets focusable main, JS keeps it off-router',()=>{
  const body=html.slice(html.indexOf('<body>'));
  const skip=body.indexOf('class="skip-link"');
  assert.ok(skip>0 && skip<body.indexOf('<header'),'skip link precedes header');
  assert.match(html,/<a class="skip-link" href="#main"[^>]*>Skip to content<\/a>/);
  assert.match(html,/<main id="main" tabindex="-1" aria-label="Page content"/);
  assert.match(app,/querySelector\('\.skip-link'\)\?\.addEventListener\('click'/);
  assert.match(app,/main\.focus\(\{preventScroll:true\}\)/);
  // Visible on focus, 44px target, hidden off-canvas otherwise.
  assert.match(css,/\.skip-link\{position:absolute;[^}]*top:-4rem;[^}]*min-height:44px/);
  assert.match(css,/\.skip-link:focus\{transform:translateY\(4rem\)\}/);
});

test('focus-visible: global ring plus dock/command/header variants',()=>{
  assert.match(css,/:focus-visible\{outline:3px solid var\(--fo\);outline-offset:3px\}/);
  assert.match(css,/html :focus-visible\{outline-color:var\(--accent-text\);box-shadow:/);
  assert.match(css,/:is\(\.dock-item,\.command-item\):focus-visible\{outline-offset:-3px/);
  assert.match(css,/\.top-nav a:focus-visible\{outline-offset:-2px/);
  // Forced-colours keeps a system-colour ring (ledger 15 hook).
  assert.match(css,/@media\(forced-colors\)\{:focus-visible\{outline:3px solid Highlight\}/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});

test('dock keyboard: roving tabindex, arrows/Home/End/type-ahead, RTL-aware',()=>{
  assert.match(html,/<nav id="dock" class="command-dock" aria-label="Creative Command Dock — studios"/);
  // Items are built with tabindex -1 + full aria-label; exactly
  // one (active studio, else first) is made tabbable.
  assert.match(app,/'aria-label':label,tabindex:-1,dataset:\{dock:href,studio:studioId\}/);
  assert.match(app,/\(tabbable\|\|dockItems\[0\]\)\.tabIndex=0;/);
  assert.match(app,/a\.setAttribute\('aria-current','page'\)/);
  assert.match(app,/dock\.addEventListener\('keydown'/);
  for(const key of ['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Home','End'])
    assert.ok(app.includes(`'${key}'`),`dock handles ${key}`);
  assert.match(app,/document\.documentElement\.dir==='rtl'/);
  assert.match(app,/dockItems\.forEach\(a=>a\.tabIndex=-1\);dockItems\[next\]\.tabIndex=0;dockItems\[next\]\.focus\(\);/);
  assert.match(app,/dock\.addEventListener\('focusin'/);
  // Dock sits after main/footer in DOM: content before shortcuts.
  assert.ok(html.indexOf('id="dock"')>html.indexOf('</footer>'));
});

test('search/command: labelled opener, dialog, input; Escape closes first press',()=>{
  assert.match(html,/<button id="command-open"[^>]*aria-haspopup="dialog" aria-controls="command-center" aria-keyshortcuts="Control\+K Meta\+K">/);
  assert.match(html,/<dialog id="command-center" aria-label="Command center"/);
  assert.match(html,/<label class="visually-hidden" for="command-input"[^>]*>Search tools, studios and pages<\/label>/);
  assert.match(html,/<input id="command-input" type="search"[^>]*aria-describedby="command-hint">/);
  assert.match(html,/<div id="command-results" role="group" aria-label="Results"/);
  assert.match(html,/<p id="route-announcer" class="visually-hidden" role="status" aria-live="polite"><\/p>/);
  // Round-60 regression hook: first Escape closes, never just
  // clears the type=search query.
  assert.match(app,/if\(e\.key==='Escape'&&dialog\.open\)\{e\.preventDefault\(\);dialog\.close\(\);\}/);
});
