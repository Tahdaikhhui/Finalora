// Design pass 57: card-grid tray material (Round 58
// worker A). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting point verified before editing:
// 61,882 raw / 12,941 gz / margin 259. This round
// first compacted rendering-identically to 61,560 raw
// / 12,691 gz / margin 509 (target margin >=500 met
// before design spend), then spent 15 gz on this pass,
// ending 61,656 raw / 12,706 gz / margin 494 -- above
// the >=400 end floor, budget not raised.
//
// Compaction methods (each measured in combination;
// gzip-positive candidates were reverted, including
// token renames and selector-spelling shortenings
// whose pin churn was disproportionate):
// 1. Repeating-gradient double-position stops rewritten
//    A 0 X,B X Y -> A X,B 0 Y. Proof: the first stop is
//    solid before X either way; gradient stop fixup
//    clamps B's 0 up to X, so B still runs X->Y with
//    the same period. Applied to studio --hf/--ct/--mk
//    patterns, hero layers, tool-head/dropzone/empty-
//    state/tool-card-top/btn.ghost/field/thead/icon
//    grain, document preview, delivery stripe and
//    progress stripes (examples asserted below).
// 2. Value equivalences: caption/document --ct first
//    stop 0 dropped (solid to 80%/86% either way),
//    translateY(0) dropped from the btn:active scale,
//    default ease dropped from the caption-seg
//    transition, spaces after ) before a digit dropped
//    where tokenisation is unchanged.
// 3. Padding shorthand synthesis: .check-row and
//    .page-organizer li padding:X 0 + padding-inline:.7rem
//    -> padding:X .7rem (symmetric, RTL-identical; the
//    later 380px padding-inline:.5rem still overrides
//    the inline component, asserted in passes 18/20).
// 4. :is(kbd,.check-row) expanded to the plain list
//    kbd,.check-row in the two print rules. Specificity
//    audit: kbd drops from the :is() maximum (0,1,0) to
//    element (0,0,1), but the print rules still follow
//    the competing kbd shadow/background/border rules
//    at equal specificity, so print winners are
//    unchanged (asserted below and in passes 18/39).
// 5. Shared-declaration extraction into grouped rules
//    (passport/tool-mount/tool-out padding+margin,
//    card/skeleton position+overflow, top-nav/command
//    radius+wash, dropzone/empty/controls/fieldset
//    radius+margin, empty-title/drop-hint sizing,
//    font:inherit, muted colour, empty-controls/range
//    reset, card::after/hero-art::before positioning).
//    Each grouped rule sits at the first original
//    occurrence and every member's competing setters
//    were audited for specificity/order; a declaration
//    inventory diff against the starting sheet showed
//    no lost or altered declaration beyond the
//    equivalences above and the card-grid joins below.
// 6. Cascade-checked block moves clustering repeated
//    strings inside the gzip window: geometry radius
//    list and tray triple into the material section
//    (both still before the final forced-colours/print
//    resets, asserted below), hover-media block before
//    the caption material group (still before the
//    width>520 3D hover block and the reduced-motion
//    guards, asserted below), caption/document hero
//    shadow beside its RTL twin (specificity already
//    decided those winners), number-spin base rule
//    after the geometry list (active/disabled spin
//    rules keep higher specificity; forced/print spin
//    resets still follow), tbody hover kept after the
//    zebra rule it must beat at equal specificity
//    (asserted below), and component rules moved beside
//    their material neighbours (empty-title, passport-
//    seal/head, skeleton shimmer, footer nav/materials,
//    caption group/base, text-preview/figcaption early,
//    overflow/font-weight/btn-icon/eyebrow/command-hover
//    late). One dead declaration removed:
//    .hero-layer{left:0} (absolutely positioned layer
//    with no inset; static position is the same edge
//    in the shipped hero DOM, asserted below).
// Vendor pseudos are never grouped (asserted below).
// Pin updates required by the compaction are
// documented in-file in design-pass14/15/18/20/21/27/
// 34/39/42/43/44 (gradient stops, padding shorthand,
// kbd expansion, one space removal); no invariant
// coverage was removed, only exact strings updated to
// the equivalent rendering form.
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-56): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// Remaining layout-only surfaces include .brand/
// .header-actions and .footer-wordmark/.wordmark/
// .slogan (inside materialised header/footer chrome),
// .page-section/.hero/.hero-copy (containers already
// holding materialised sections/CTA/art), .safe-
// overlay (must stay transparent over video),
// .editor-table (the table itself is .result-table
// material) and .preset-version (ellipsis on a
// p.hint). The widest genuinely unmaterialised
// surface was .card-grid: 13 creation sites (asserted
// below) -- home studio/popular/preset grids, studio
// page tools, all-tools, workspace projects, preset
// and studio indexes (js/pages.js), related tools on
// every tool page (js/app.js), and favourites/recent
// plus their popular fallbacks (js/pages-secondary.js)
// -- yet the grid itself was layout-only (display,
// columns, gap, margin, container-type), bare cards
// floating on the .page wash. Identity is honest per
// instance: studio-page and tool-page related grids
// inherit the route's per-studio identity from
// .page[data-studio], while home/all-tools/workspace/
// secondary grids resolve the root identity; the tray
// tokens (--fc/--mb/--go family) differ across all
// seven studio identities and root (asserted below).
// The related-tools grid nests inside the already-
// material .related-tools section; the tray border/
// plinth still read as a distinct inner plate there,
// and the all-tools grid can hold an .empty-state
// instead of cards, which keeps its own material.
//
// The grid now reads as a dimensional material tray
// from existing tokens only: clamp(.7rem,2vw,1rem)
// padding inside the existing 1rem block margin, 1px
// --bs border, a facet gradient at the studio --fc
// angle from a 10% --mb tint into --s (10% keeps the
// edge-line plinth >=3:1 against the tray interior,
// as in passes 46-56), the logical geometry radii via
// the shared geometry list, a white top highlight and
// a 3px --el plinth, via the grouped tray triple from
// passes 54-56, now ten members. Joining existing
// selector lists only, plus the one padding
// declaration in the existing .card-grid rule. It is
// rendering-safe for the new member: a cascade scan
// found no other border/background/box-shadow
// declaration matching bare .card-grid (its other
// rules are the layout rule, the descendant
// .card-grid.empty-state column span and the child
// card rise animation), the grouped rule keeps
// (0,1,0) specificity, the tray itself is not
// focusable (cards inside keep their own focus/hover
// material), and the later forced-colours/print rules
// still follow and win. .card-grid was already in the
// CSS class inventory, so no class-inventory change
// is caused. Existing pin updates: design-pass54/55/
// 56 exact grouped-tray selector strings now end
// .breadcrumb,.card-grid (documented there).
// No new tokens, colours or classes; no transition/
// animation/transform added.
// RTL: padding is symmetric, margin is block-only,
// geometry radii are logical (border-start/end-*),
// grid auto-flow follows direction; the --fc gradient
// angle is physical identity geometry exactly as on
// the other tray members. No physical inline offsets,
// margins or padding (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the tray; author shadow is removed by the UA in
// forced colours and card text is forced to
// CanvasText on the cards' own forced grounds.
// Print: the tray joins the print background/shadow
// reset list and the plain #767676 border list,
// printing as a plain bordered strip around the cards
// (asserted below).
// Reduced motion: nothing to guard (no motion added;
// the existing card rise animation stays gated and
// the global guards are asserted). 320px: border-box
// tray inside main (inline padding clamp .9rem at
// that width), tray padding clamp floors at .7rem,
// grid columns minmax(min(260px,100%),1fr) so a
// single column never exceeds the tray content box,
// the <=340px container query already reduces card
// padding to 1rem, and the page clips horizontal
// overflow; no fixed min-width on the tray (asserted).
// Contrast (asserted below, 160 numeric pairs: root
// plus seven studio identities x light/dark, computed
// from shipped tokens; --text/--mu on the tray tint
// endpoint and surface end held to 4.5:1 even though
// most text sits on cards with their own surface
// ground -- the conservative tray-ground pair covers
// empty-state/direct-text adjacency; border-strong on
// tint/surface and on the ground behind the tray (the
// .page 7% --mb wash over --s, and plain --bg), and
// the edge-line plinth on tint/surface, held to 3:1).
// The plinth is an inset shadow inside the 1px
// border, so its adjacent colour is the tray interior
// (tint/surface); the boundary against the page
// ground is carried by the --bs border, which is the
// pair held against that ground. Worst text 6.29:1
// (light caption/delivery --mu/tint), worst essential
// UI 4.71:1 (light caption/delivery border/tint).
// Final: 12,706 gz, margin 494 vs the unchanged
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
const secondaryJs=read('../js/pages-secondary.js');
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

test('compaction invariants: equivalent forms, audited order',()=>{
  // Gradient double-position rewrite examples.
  must('.btn.ghost','background',
    'repeating-linear-gradient(var(--gr),color-mix(in srgb,var(--accent)5%,#0000)1px,#0000 0 var(--pt)),linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.progress:indeterminate','background-image',
    'repeating-linear-gradient(-45deg,var(--accent-text)10px,var(--s2)0 20px)');
  // Padding shorthand synthesis; 380px inline override stays.
  must('.check-row','padding','.45rem .7rem');
  must('.page-organizer li','padding','.4rem .7rem');
  must('.check-row','padding-inline','.5rem','max-width:380px');
  must('.page-organizer li','padding-inline','.5rem','max-width:380px');
  // Expanded print kbd/check-row lists still reset in print.
  must('kbd','box-shadow','none','print');
  must('.check-row','box-shadow','none','print');
  must('kbd','border-inline-start-color','var(--border)','print');
  // Dead .hero-layer left:0 removed; layer stays absolute.
  must('.hero-layer','position','absolute');
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.hero-layer')
      &&r.context.length===0))
    assert.ok(!('left' in r.decls),'hero-layer left returned');
  // Order invariants the block moves rely on.
  const hover=css.indexOf('@media(hover) and (prefers-reduced-motion:no-preference)');
  assert.ok(hover>0&&hover<css.indexOf('@media(hover) and (width>520px)'),
    'hover block before 3D hover block');
  assert.ok(hover<css.indexOf('@media(prefers-reduced-motion:reduce)'),
    'hover block before reduced-motion guards');
  assert.ok(css.indexOf('.result-table tbody tr:nth-child(even)')
    <css.indexOf('.result-table tbody tr:is(:hover,:focus-within)'),
    'tbody hover after zebra rule it must beat');
});

test('real card-grid usage: 13 creation sites across routes',()=>{
  assert.equal((pagesJs.match(/class:'card-grid'/g)||[]).length,8,
    'pages.js card-grid sites');
  assert.equal((appJs.match(/class:'card-grid'/g)||[]).length,1,
    'app.js related-tools card-grid site');
  assert.equal((secondaryJs.match(/class:'card-grid'/g)||[]).length,4,
    'pages-secondary.js card-grid sites');
  assert.match(pagesJs,/el\('div',\{class:'card-grid'\},STUDIOS\.map\(studioCard\)\)/);
  assert.match(pagesJs,/el\('div',\{class:'card-grid'\},tools\.map\(toolCard\)\)/);
  assert.match(pagesJs,/const grid=el\('div',\{class:'card-grid'\}\)/);
  assert.match(appJs,/el\('div',\{class:'card-grid'\},related\.map\(pages\.toolCard\)\)/);
  assert.match(secondaryJs,/el\('div',\{class:'card-grid'\},favs\.map\(toolCard\)\)/);
  assert.match(secondaryJs,/el\('div',\{class:'card-grid'\},rec\.map\(toolCard\)\)/);
  // Studio/tool routes carry per-studio identity.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('card-grid tray: material, geometry radii, plinth, padding',()=>{
  // Pre-existing layout rule values are unchanged.
  must('.card-grid','display','grid');
  must('.card-grid','grid-template-columns',
    'repeat(auto-fill,minmax(min(260px,100%),1fr))');
  must('.card-grid','gap','clamp(.9rem,2vw,1.25rem)');
  must('.card-grid','margin','1rem 0');
  must('.card-grid','container-type','inline-size');
  must('.card-grid','padding','clamp(.7rem,2vw,1rem)');
  must('.card-grid','border','1px solid var(--bs)');
  must('.card-grid','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.card-grid','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Logical geometry via the shared list.
  must('.card-grid','border-start-start-radius','var(--go)');
  must('.card-grid','border-start-end-radius','var(--go-se,var(--go))');
  must('.card-grid','border-end-end-radius','var(--gx,var(--go))');
  must('.card-grid','border-end-start-radius','var(--ge,var(--go))');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.card-grid')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`card-grid tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `card-grid tray sets ${prop}`);
    }
});

test('consolidation: shared tray triple grouped exactly once, ten members',()=>{
  const triple='border:1px solid var(--bs);background:linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s));box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)';
  assert.equal(css.split(triple).length-1,1,
    'tray triple occurs once (grouped, not repeated)');
  // Pin updated Round 64 design pass 59: .hero-copy
  // joined as twelfth member; triple unchanged.
  assert.ok(css.includes(
    '.palette,.drop-hint,.empty-title,.card-desc,.lede,.passport-head,.command-foot,.hero-actions,.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple+'}'),
    'grouped tray rule present');
  // Grouped rule and geometry list precede the final
  // forced-colours/print resets so those still win.
  assert.ok(css.indexOf('.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple)
    <css.lastIndexOf('@media(forced-colors)'),
    'grouped tray before final forced-colours block');
  assert.ok(css.indexOf('.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple)
    <css.lastIndexOf('@media print'),
    'grouped tray before final print block');
  assert.ok(css.indexOf('.breadcrumb,.card-grid,.page-section,.hero-copy{border-start-start-radius')
    <css.lastIndexOf('@media(forced-colors)'),
    'geometry list before final forced-colours block');
  for(const sel of ['.palette','.drop-hint','.empty-title','.card-desc',
      '.lede','.passport-head','.command-foot','.hero-actions',
      '.breadcrumb','.card-grid']){
    must(sel,'border','1px solid var(--bs)');
    must(sel,'background',
      'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.card-grid','background','Canvas','forced-colors');
  must('.card-grid','border','1px solid CanvasText','forced-colors');
  // Print: plain bordered strip, material reset.
  must('.card-grid','background','none','print');
  must('.card-grid','box-shadow','none','print');
  must('.card-grid','border','1px solid #767676','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box tray in main's clamped inline
  // padding, single column capped at tray content box,
  // clipped overflow.
  must('*','box-sizing','border-box');
  must('main','padding','1.4rem clamp(.9rem,3.5vw,1.2rem) 2.5rem');
  must('body','overflow-x','clip');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>{
  const m=block.match(new RegExp(name+':([^;]+)'));
  return m?m[1]:'';
};
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const STUDIOS=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('card-grid tray identity differs across root and seven studios',()=>{
  const fcs=STUDIOS.map(s=>rawToken(studioBlock(s),'--fc'));
  const mbs=STUDIOS.map(s=>token(studioBlock(s),'--mb'));
  const gos=STUDIOS.map(s=>rawToken(studioBlock(s),'--go'));
  assert.equal(new Set(fcs).size,7,`distinct facet angles: ${fcs}`);
  assert.equal(new Set(mbs).size,7,`distinct tint colours: ${mbs}`);
  assert.ok(new Set(gos).size>=5,`distinct geometry radii: ${gos}`);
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

test('numeric contrast: card-grid text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    // --el is defined on body, so it resolves from the
    // root --me/--mb in both themes (as in pass 20/56).
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,hx(token(light,'--mb')));
    for(const identity of ['root',...STUDIOS]){
      const mb=hx(token(identity==='root'?light:studioBlock(identity),'--mb'));
      // Tray gradient endpoints: 10% identity --mb tint
      // start and --s end. Ground behind the tray:
      // .page wash 7% identity --mb over --s, and plain
      // --bg. The plinth is inset inside the border, so
      // it is held against the tray interior; the
      // border is held against the page ground.
      const tint=mix(mb,.10,surface);
      const pageWash=mix(mb,.07,surface);
      for(const[name,colour,groundColour,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['mu/tint',hx(token(themeBlock,'--mu')),tint,4.5],
        ['mu/surface',hx(token(themeBlock,'--mu')),surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/page-wash',hx(token(themeBlock,'--bs')),pageWash,3],
        ['border/bg',hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg')),3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
      ])pairs.push([`${theme} ${identity} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,160,'160 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
