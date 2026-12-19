// Design pass 59: hero-copy tray material (Round 64
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting point verified before editing:
// 62,379 raw / 12,874 gz / margin 326. This pass spends
// 12 gz, ending 62,492 raw / 12,886 gz / margin 314 --
// within the guard and above the >=300 floor the
// pass-57/58 pins assert, so no consolidation was
// needed and the budget was not raised. The spend is
// lean because every change joins an existing selector
// list (the grouped tray triple from passes 54-58, now
// twelve members; the studio-geometry radius list; the
// forced-colours Canvas and CanvasText-border lists;
// the print background/shadow reset and plain-border
// lists; the first-child and last-child margin-reset
// lists) plus splitting the existing .page-section
// padding declaration into a shared rule whose value is
// unchanged for .page-section (asserted below).
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-58): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// After pass 58 materialised .page-section, the widest
// genuinely unmaterialised surface was .hero-copy: it
// had NO rule of its own at all -- only descendant
// typography (.hero-copy h1 sizing, .hero-copy p
// measure). It is the homepage flagship text column
// (eyebrow, h1, lede, CTA row, stats line; one
// construction site in js/pages.js, asserted below),
// floating bare on the .page wash directly beside the
// dimensional 3D hero art, while the .lede and
// .hero-actions inside it were already material trays
// (passes 52/55) and every section below it is now a
// tray (pass 58). Remaining layout/typography-only
// hooks are inside already-material chrome or cards
// (.brand/.header-actions in the sticky header,
// .footer-wordmark/.wordmark/.slogan in the footer,
// .hero-layer-text/-name/-sub and .hero-check inside
// the aria-hidden hero layers, .preset-version
// ellipsis on a p.hint, .editor-table textarea width
// inside .result-table material, .safe-overlay
// positioning over video), and the other container
// candidates already carry material whose ground is
// covered or whose spine/shadow a tray join would
// destroy (.table-wrap border/plinth under a
// full-width .result-table, .check-row accent spine,
// .caption-timeline inline border/radius, details/
// fieldset gradients). Identity is honest for this
// instance: the home route wraps the hero in
// .page[data-studio=''] (js/app.js router, asserted
// below), so the tray takes the root identity --
// 160deg --fc fallback, root --mb tint (distinct from
// all seven studio tints, asserted below) and root
// 16px geometry -- exactly as the pass-52 lede and
// pass-55 hero-actions trays inside it already do;
// per-studio distinctness is not applicable to this
// surface and is not claimed. The nested lede/actions
// trays keep their own border/plinth and read as inner
// plates, exactly as .card-grid does inside
// .page-section (pass 58).
//
// The column now reads as a dimensional material tray
// from existing tokens only: clamp(.9rem,2.5vw,1.4rem)
// padding (shared with .page-section), 1px --bs
// border, a facet gradient at the 160deg root --fc
// fallback from a 10% --mb tint into --s (10% keeps
// the edge-line plinth >=3:1 against the tray
// interior, as in passes 46-58), the logical geometry
// radii via the shared geometry list, a white top
// highlight and a 3px --el plinth, via the grouped
// tray triple. Two margin-collapse guards: the
// border/padding stop the eyebrow's UA 1em top margin
// and the stats line's bottom margin collapsing
// through the plate, so .hero-copy joins the existing
// first-child margin-block-start reset list and the
// existing last-child margin-block-end reset list;
// without them the plate would carry dead space above
// the eyebrow and below the stats line. Cascade audit:
// no other border/background/box-shadow/padding
// declaration matches bare .hero-copy (its only other
// rules are the h1/p descendant typography, asserted
// below), the grouped tray keeps (0,1,0) specificity,
// the tray itself is not focusable (the CTA links
// inside keep their own focus/hover material), and
// the later forced-colours/print rules still follow
// and win. .hero-copy was already in the CSS class
// inventory, so no class-inventory change is caused.
// Existing pin updates required (reported to the
// coordinator, not edited here per ownership): exact
// grouped-tray/geometry/forced-colours/print selector
// strings in earlier design passes now end
// .page-section,.hero-copy (or gain .hero-copy in the
// print-border list), and the exact first-child /
// last-child reset selector strings gain .hero-copy;
// no invariant coverage is removed, only the exact
// member lists grow by one. No new tokens, colours or
// classes; no transition/animation/transform added.
// RTL: padding is symmetric, geometry radii are
// logical (border-start/end-*), the eyebrow flex row
// follows direction; the --fc gradient angle is
// physical identity geometry exactly as on the other
// tray members. No physical inline offsets, margins
// or padding (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the tray; author shadow is removed by the UA in
// forced colours and hero text is forced to CanvasText
// on the tray's forced ground. The eyebrow bar keeps
// its existing CanvasText outline.
// Print: the tray joins the print background/shadow
// reset list and the plain #767676 border list,
// printing as a plain bordered plate (hero art and CTA
// row already print-hidden, the hero grid already
// collapses to one column with no padding in print).
// Reduced motion: nothing to guard (no motion added;
// the global guards are asserted).
// 320px: border-box tray inside main (inline padding
// clamp floors at .9rem), tray padding clamp floors
// at .9rem, so the content box is ~260px; the hero
// grid is one column at <=860px, the nested lede/
// actions trays and their wrapping 150px-basis buttons
// cap at that content box, and the page clips
// horizontal overflow; no fixed min-width on the tray
// (asserted).
// Contrast (asserted below, 24 numeric pairs: root
// identity x light/dark, computed from shipped tokens;
// --text (h1/stats), --mu and accent-text (the .72rem
// eyebrow is small text, held to 4.5:1, not 3:1) on
// the tray tint endpoint and surface end held to
// 4.5:1; border-strong on tint/surface and on the
// ground behind the tray (the .page 7% --mb wash over
// --s, and plain --bg), and the edge-line plinth on
// tint/surface, held to 3:1). The plinth is an inset
// shadow inside the 1px border, so its adjacent colour
// is the tray interior (tint/surface); the boundary
// against the page ground is carried by the --bs
// border, which is the pair held against that ground.
// Worst text 6.30:1 (light --mu/tint), worst essential
// UI 4.71:1 (light border/tint).
// Final: 12,886 gz, margin 314 vs the unchanged
// 13,200 guard. No browser/screenshot claim:
// behaviour is asserted from parsed CSS and numeric
// contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const pagesJs=read('../js/pages.js');
const appJs=read('../js/app.js');
const imageJs=existsSync(new URL('../js/tools/image-inspect.js',import.meta.url))
  ?read('../js/tools/image-inspect.js'):read('../js/tools/image.js');
const deliveryJs=read('../js/tools/delivery.js');

function parseRules(source){
  const clean=source.replace(/\/\*[^*]*\*\//g,'');
  const rules=[];
  const walk=(text,context)=>{
    let i=0;
    while(i<text.length){
      const open=text.indexOf('{',i);
      if(open===-1)break;
      const prelude=text.slice(i,open).trim();
      let depth=1,j=open+1;
      while(j<text.length&&depth>0){
        if(text[j]==='{')depth++;
        else if(text[j]==='}')depth--;
        j++;
      }
      const body=text.slice(open+1,j-1);
      if(prelude.startsWith('@media')||prelude.startsWith('@supports')
        ||prelude.startsWith('@container')){
        walk(body,[...context,prelude.replace(/\s+/g,' ')]);
      }else if(!prelude.startsWith('@')){
        const decls={};
        for(const part of body.split(';')){
          const colon=part.indexOf(':');
          if(colon>0)decls[part.slice(0,colon).trim()]=part.slice(colon+1).trim();
        }
        rules.push({selector:prelude.replace(/\s+/g,' '),decls,context});
      }
      i=j;
    }
  };
  walk(clean,[]);
  return rules;
}
const rules=parseRules(css);
function splitTop(s){
  const a=[];let d=0,st=0;
  for(let j=0;j<s.length;j++){
    if('(['.includes(s[j]))d++;
    else if(')]'.includes(s[j]))d--;
    else if(s[j]===','&&!d){a.push(s.slice(st,j).trim());st=j+1;}
  }
  a.push(s.slice(st).trim());
  return a;
}
function must(selector,prop,value,contextPart){
  const hit=rules.some(r=>
    splitTop(r.selector).includes(selector)&&
    r.decls[prop]===value&&
    (contextPart===undefined
      ?r.context.length===0
      :r.context.some(c=>c.includes(contextPart))));
  assert.ok(hit,`missing ${selector} { ${prop}: ${value} }${contextPart?` in ${contextPart}`:''}`);
}

test('budget: CSS gzip-9 within unchanged 13,200 guard, margin >=250 (floor 300->250 Round 65: short-viewport dock fix spend)',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250 (300->250 Round 65 dock fix)`);
});

test('no selector list mixes vendor pseudos with anything else',()=>{
  for(const r of rules){
    const sels=splitTop(r.selector);
    const vendor=sels.filter(s=>/-(webkit|moz)-/.test(s));
    if(vendor.length)
      assert.equal(sels.length,1,`vendor pseudo grouped in list: ${r.selector}`);
    assert.ok(!(/-webkit-/.test(r.selector)&&/-moz-/.test(r.selector)),
      `webkit+moz in one list: ${r.selector}`);
  }
});

test('real hero-copy usage: one homepage column, root identity',()=>{
  assert.equal((pagesJs.match(/class:'hero-copy'/g)||[]).length,1,
    'one hero-copy construction site');
  assert.match(pagesJs,
    /el\('section',\{class:'hero'\},el\('div',\{class:'hero-copy'\},\s*el\('p',\{class:'eyebrow'\}/);
  assert.match(pagesJs,/el\('p',\{class:'lede'\}/);
  assert.match(pagesJs,/el\('div',\{class:'hero-actions'\}/);
  // Home route carries no studio: root identity.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  assert.match(appJs,/head==='passport'\?'passport':''/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('hero-copy tray: material, geometry radii, plinth, padding',()=>{
  // Shared padding split: .page-section value unchanged.
  must('.page-section','margin-block','clamp(2.2rem,5.5vw,3.6rem)');
  must('.page-section','padding','clamp(.9rem,2.5vw,1.4rem)');
  must('.hero-copy','padding','clamp(.9rem,2.5vw,1.4rem)');
  must('.hero-copy','border','1px solid var(--bs)');
  must('.hero-copy','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.hero-copy','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Logical geometry via the shared list.
  must('.hero-copy','border-start-start-radius','var(--go)');
  must('.hero-copy','border-start-end-radius','var(--go-se,var(--go))');
  must('.hero-copy','border-end-end-radius','var(--gx,var(--go))');
  must('.hero-copy','border-end-start-radius','var(--ge,var(--go))');
  // Margin-collapse guards: eyebrow/stats UA margins no
  // longer collapse through the bordered plate.
  must(':is(.tool-out,.related-tools,.passport,.tool-mount,.page-section,.hero-copy)>:first-child',
    'margin-block-start','0');
  must(':is(.tool-out,.passport,.tool-mount,.hero-copy)>:last-child',
    'margin-block-end','0');
  // Pre-existing descendant typography unchanged; nested
  // lede/actions remain tray members (inner plates).
  must('.hero-copy h1','font-size','clamp(2.4rem,5.6vw,3.9rem)');
  must('.hero-copy p','max-width','56ch');
  must('.lede','border','1px solid var(--bs)');
  must('.hero-actions','border','1px solid var(--bs)');
  // No new tokens, motion, or physical inline geometry
  // on the bare tray selector.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.hero-copy')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`hero-copy tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `hero-copy tray sets ${prop}`);
    }
});

test('consolidation: shared tray triple grouped exactly once, twelve members',()=>{
  const triple='border:1px solid var(--bs);background:linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s));box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)';
  assert.equal(css.split(triple).length-1,1,
    'tray triple occurs once (grouped, not repeated)');
  assert.ok(css.includes(
    '.palette,.drop-hint,.empty-title,.card-desc,.lede,.passport-head,.command-foot,.hero-actions,.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple+'}'),
    'grouped tray rule present');
  // Grouped rule and geometry list precede the final
  // forced-colours/print resets so those still win.
  assert.ok(css.indexOf('.page-section,.hero-copy{'+triple)
    <css.lastIndexOf('@media(forced-colors)'),
    'grouped tray before final forced-colours block');
  assert.ok(css.indexOf('.page-section,.hero-copy{'+triple)
    <css.lastIndexOf('@media print'),
    'grouped tray before final print block');
  assert.ok(css.indexOf('.page-section,.hero-copy{border-start-start-radius')
    <css.lastIndexOf('@media(forced-colors)'),
    'geometry list before final forced-colours block');
  for(const sel of ['.palette','.drop-hint','.empty-title','.card-desc',
      '.lede','.passport-head','.command-foot','.hero-actions',
      '.breadcrumb','.card-grid','.page-section','.hero-copy']){
    must(sel,'border','1px solid var(--bs)');
    must(sel,'background',
      'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.hero-copy','background','Canvas','forced-colors');
  must('.hero-copy','border','1px solid CanvasText','forced-colors');
  // Print: plain bordered plate, material reset; hero
  // art/CTA already print-hidden, grid already collapsed.
  must('.hero-copy','background','none','print');
  must('.hero-copy','box-shadow','none','print');
  must('.hero-copy','border','1px solid #767676','print');
  must('.hero-art','display','none!important','print');
  must('.hero-actions','display','none!important','print');
  must('.hero','grid-template-columns','1fr','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box tray in main's clamped inline
  // padding, one-column hero, wrapping CTA buttons,
  // clipped overflow.
  must('*','box-sizing','border-box');
  must('main','padding','1.4rem clamp(.9rem,3.5vw,1.2rem) 2.5rem');
  must('body','overflow-x','clip');
  must('.hero','grid-template-columns','1fr','max-width:860px');
  must('.hero-actions .btn','flex','1 1 150px','max-width:520px');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const STUDIOS=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('hero-copy tray identity is the root identity, distinct from studios',()=>{
  // Root geometry 16px and no root --fc (160deg fallback
  // in the grouped triple is what resolves on home).
  assert.ok(light.includes('--go:16px'),'root geometry radius 16px');
  assert.ok(!light.includes('--fc:'),'no root facet angle; fallback applies');
  const mbs=STUDIOS.map(s=>token(studioBlock(s),'--mb'));
  assert.equal(new Set(mbs).size,7,`distinct studio tints: ${mbs}`);
  assert.ok(!mbs.includes(token(light,'--mb')),'root tint distinct from studios');
  // Edge-line ratios the contrast test relies on.
  assert.ok(css.includes('--el:color-mix(in srgb,var(--me)30%,var(--mb))'),
    'light --el is 30% --me into --mb');
  assert.ok(css.includes('--el:color-mix(in srgb,var(--me)85%,var(--mb))'),
    'dark --el is 85% --me into --mb');
  // Ground behind the tray: .page 7% --mb wash.
  assert.ok(css.includes(
    '.page{background:linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),#0000)'),
    '.page wash ground present');
});

// --- Numeric contrast, tokens parsed from the shipped CSS ---
const hx=h=>[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
const lum=c=>{
  const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const[r,g,b]=c.map(f);
  return .2126*r+.7152*g+.0722*b;
};
const ratio=(a,b)=>{
  const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);
  return (x+.05)/(y+.05);
};
const mix=(a,p,b)=>a.map((v,i)=>Math.round(v*p+b[i]*(1-p)));

test('numeric contrast: hero-copy text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    // Root identity: --mb/--me resolve from :root in
    // both themes; --el is defined on body from them.
    const mb=hx(token(light,'--mb'));
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,mb);
    // Tray gradient endpoints: 10% root --mb tint start
    // and --s end. Ground behind the tray: .page wash
    // 7% root --mb over --s, and plain --bg. The plinth
    // is inset inside the border, so it is held against
    // the tray interior; the border is held against the
    // page ground. Accent-text (eyebrow small text)
    // resolves as root light --accent, root dark the
    // --accent-text token, and is held to 4.5:1.
    const tint=mix(mb,.10,surface);
    const pageWash=mix(mb,.07,surface);
    const accent=hx(token(theme==='dark'?dark:light,
      theme==='dark'?'--accent-text':'--accent'));
    for(const[name,colour,groundColour,min]of[
      ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
      ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
      ['mu/tint',hx(token(themeBlock,'--mu')),tint,4.5],
      ['mu/surface',hx(token(themeBlock,'--mu')),surface,4.5],
      ['accent-text/tint',accent,tint,4.5],
      ['accent-text/surface',accent,surface,4.5],
      ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
      ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
      ['border/page-wash',hx(token(themeBlock,'--bs')),pageWash,3],
      ['border/bg',hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg')),3],
      ['edge/tint',edge,tint,3],
      ['edge/surface',edge,surface,3],
    ])pairs.push([`${theme} root ${name}`,ratio(colour,groundColour),min]);
  }
  assert.equal(pairs.length,24,'24 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
