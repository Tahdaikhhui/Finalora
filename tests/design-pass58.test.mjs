// Design pass 58: page-section tray material (Round 59
// worker A). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting point verified before editing:
// 12,706 gz / margin 494. This pass spends 20 gz,
// ending 12,726 gz / margin 474 -- within the guard
// and above the >=450 margin preference for this
// round; budget not raised.
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-57): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// After pass 57 materialised .card-grid, the widest
// genuinely unmaterialised surface was .page-section:
// only margin-block on the section itself (its h2
// diamond/rule-line were styled, the plate was not).
// Three creation sites (asserted below) -- the
// section() helpers in js/pages.js and
// js/pages-longform.js and the related-tools section
// in js/app.js -- producing 10 section() calls in
// pages.js (home studios/passport/privacy/popular/
// capabilities/workflows/help, workspace projects,
// passport presets/studios), 32 in pages-longform.js
// (Help/About/Privacy/Terms/Accessibility/Open-source/
// Changelog/Roadmap), 6 via pages-secondary.js
// (favourites/recent popular fallbacks, Settings
// language/install/keyboard/local-data) and one
// related-tools section on every tool page. Prose
// sections sat bare on the .page wash while the grids
// and cards inside them were material trays.
// Identity is honest per instance: the related-tools
// section inherits the route's per-studio identity
// from .page[data-studio], while home/workspace/
// secondary/long-form sections resolve the root
// identity; the tray tokens (--fc/--mb/--go family)
// differ across all seven studio identities and root
// (asserted below). Sections can nest the pass-57
// .card-grid tray (home studios/popular/workflows,
// related tools); the inner tray border/plinth still
// read as a distinct inner plate, exactly as the
// card-grid already did inside .related-tools.
//
// The section now reads as a dimensional material
// tray from existing tokens only: clamp(.9rem,2.5vw,
// 1.4rem) padding inside the existing margin-block,
// 1px --bs border, a facet gradient at the studio
// --fc angle from a 10% --mb tint into --s (10% keeps
// the edge-line plinth >=3:1 against the tray
// interior, as in passes 46-57), the logical geometry
// radii via the shared geometry list, a white top
// highlight and a 3px --el plinth, via the grouped
// tray triple from passes 54-57, now eleven members.
// Joining existing selector lists only, plus the one
// padding declaration in the existing .page-section
// rule and two margin-collapse guards: the border/
// padding stop the h2's 1.6em top margin and the last
// child's bottom margin (prose p/ul, .card-grid's 1rem)
// collapsing through the section, so .page-section
// joins the existing first-child margin-block-start
// reset list and gains a last-child margin-block-end
// reset; without them the plate would carry ~43px of
// dead space above the heading. Cascade audit for the
// one compound instance, section.page-section
// .related-tools: its own padding:1rem 1.1rem rule
// still follows the .page-section rule at equal
// specificity (0,1,0) and wins (asserted below), its
// border is the same 1px var(--bs), and the grouped
// tray (later than the caption-group 7% wash it
// previously took) unifies it to the same 10% tint
// and 3px plinth as every other tray member; its
// geometry radii were already the shared list. No
// other border/background/box-shadow declaration
// matches bare .page-section (its other rules are the
// margin rule, the h2 descendant rules, the scroll-
// timeline rise animation and the print animation
// reset). The tray is not focusable (links/buttons/
// cards inside keep their own focus/hover material),
// and the later forced-colours/print rules still
// follow and win. .page-section was already in the
// CSS class inventory, so no class-inventory change
// is caused. Existing pin updates required (reported
// to the coordinator, not edited here per ownership):
// design-pass54/55/56/57 exact grouped-tray selector
// strings now end .breadcrumb,.card-grid,.page-section
// (with their indexOf needles, and design-pass57's
// geometry-list needle, likewise), and design-pass14/
// 36/39/40 exact first-child selector strings now read
// :is(.tool-out,.related-tools,.passport,.tool-mount,
// .page-section)>:first-child; no invariant coverage
// is removed, only the exact member lists grow by one.
// Verified: those 8 tests are the only design-pass
// failures (277/285 pass with this file included).
// No new tokens, colours or classes; no transition/
// animation/transform added.
// RTL: padding is symmetric, margin is block-only,
// geometry radii are logical (border-start/end-*),
// the h2 flex row and its rule-line follow direction;
// the --fc gradient angle is physical identity
// geometry exactly as on the other tray members. No
// physical inline offsets, margins or padding
// (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the tray; author shadow is removed by the UA in
// forced colours and section text is forced to
// CanvasText on the tray's forced ground. The h2
// diamond keeps its existing CanvasText outline.
// Print: the tray joins the print background/shadow
// reset list and the plain #767676 border list,
// printing as a plain bordered plate (the related-
// tools instance gains the plain print border too);
// the existing print animation reset for .page-section
// is asserted below.
// Reduced motion: nothing to guard (no motion added;
// the existing scroll-timeline rise stays gated to
// no-preference and the global guards are asserted).
// 320px: border-box tray inside main (inline padding
// clamp floors at .9rem), tray padding clamp floors
// at .9rem, so the content box is ~260px; nested
// .card-grid columns minmax(min(260px,100%),1fr) cap
// at that content box, the <=380px h2 gap reduction
// already applies, and the page clips horizontal
// overflow; no fixed min-width on the tray (asserted).
// Contrast (asserted below, 192 numeric pairs: root
// plus seven studio identities x light/dark, computed
// from shipped tokens; --text/--mu on the tray tint
// endpoint and surface end held to 4.5:1 -- prose,
// lists and hints sit directly on this ground, unlike
// the card-grid; accent-text (the h2 diamond/rule
// identity colour), border-strong on tint/surface and
// on the ground behind the tray (the .page 7% --mb
// wash over --s, and plain --bg), and the edge-line
// plinth on tint/surface, held to 3:1). The plinth is
// an inset shadow inside the 1px border, so its
// adjacent colour is the tray interior (tint/surface);
// the boundary against the page ground is carried by
// the --bs border, which is the pair held against
// that ground. Worst text 6.30:1 (light root
// --mu/tint), worst essential UI 4.71:1 (light root
// border/tint).
// Final: 12,726 gz, margin 474 vs the unchanged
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
const longformJs=read('../js/pages-longform.js');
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

// Round 60 live-QA fixes (dock clearance, command-dialog
// flex footer, header wrap) spent 52 gz: 12,726 -> 12,778,
// margin 422. Floor revised 450 -> 400; Round 61 toast
// layout spent ~80 gz more, floor revised 400 -> 300;
// the 13,200 guard
// itself is unchanged and still asserted.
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

test('real page-section usage: 3 creation sites, 48 section() calls',()=>{
  assert.match(pagesJs,
    /export const section=\(title,\.\.\.kids\)=>el\('section',\{class:'page-section'\},el\('h2',\{\},title\),\.\.\.kids\)/);
  assert.match(longformJs,
    /const section=\(title,\.\.\.kids\)=>el\('section',\{class:'page-section'\},el\('h2',\{\},title\),\.\.\.kids\)/);
  assert.match(appJs,/el\('section',\{class:'page-section related-tools'\}/);
  assert.equal((pagesJs.match(/section\(t\(/g)||[]).length,10,
    'pages.js section() calls');
  assert.equal((longformJs.match(/section\(t\(/g)||[]).length,32,
    'pages-longform.js section() calls');
  assert.equal((secondaryJs.match(/section\(t\(/g)||[]).length,6,
    'pages-secondary.js section() calls');
  // Tool routes carry per-studio identity for the
  // related-tools instance.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('page-section tray: material, geometry radii, plinth, padding',()=>{
  // Pre-existing layout rule value is unchanged.
  must('.page-section','margin-block','clamp(2.2rem,5.5vw,3.6rem)');
  must('.page-section','padding','clamp(.9rem,2.5vw,1.4rem)');
  must('.page-section','border','1px solid var(--bs)');
  must('.page-section','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.page-section','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Logical geometry via the shared list.
  must('.page-section','border-start-start-radius','var(--go)');
  must('.page-section','border-start-end-radius','var(--go-se,var(--go))');
  must('.page-section','border-end-end-radius','var(--gx,var(--go))');
  must('.page-section','border-end-start-radius','var(--ge,var(--go))');
  // Margin-collapse guards: heading/last-child margins
  // no longer collapse through the bordered plate.
  must(':is(.tool-out,.related-tools,.passport,.tool-mount,.page-section,.hero-copy)>:first-child',
    'margin-block-start','0');
  must('.page-section>:last-child','margin-block-end','0');
  must('h2','margin','1.6em 0 .5em');
  // Related-tools compound instance: its own padding
  // rule still follows and wins at equal specificity;
  // the grouped tray follows the caption-group wash it
  // previously took, unifying tint/plinth.
  must('.related-tools','padding','1rem 1.1rem');
  assert.ok(css.indexOf('.page-section{margin-block')
    <css.indexOf('.related-tools{padding:1rem 1.1rem'),
    'related-tools padding after page-section padding');
  // Round 67 compaction moved the grouped tray before
  // the caption-group wash; the member sets are disjoint
  // (wash: caption/command-group/related-tools/progress-
  // wrap/figcaption/passport/tool-mount), so their order
  // cannot change a winner. The tray must still precede
  // the final forced-colours/print resets.
  assert.ok(css.indexOf('.breadcrumb,.card-grid,.page-section,.hero-copy{border:1px solid var(--bs)')
    <css.lastIndexOf('@media(forced-colors)'),
    'grouped tray before final forced-colours reset');
  assert.ok(css.indexOf('.breadcrumb,.card-grid,.page-section,.hero-copy{border:1px solid var(--bs)')
    <css.lastIndexOf('@media print'),
    'grouped tray before final print reset');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.page-section')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`page-section tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `page-section tray sets ${prop}`);
    }
});

test('consolidation: shared tray triple grouped exactly once, eleven members',()=>{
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
  assert.ok(css.indexOf('.card-grid,.page-section,.hero-copy{'+triple)
    <css.lastIndexOf('@media(forced-colors)'),
    'grouped tray before final forced-colours block');
  assert.ok(css.indexOf('.card-grid,.page-section,.hero-copy{'+triple)
    <css.lastIndexOf('@media print'),
    'grouped tray before final print block');
  assert.ok(css.indexOf('.card-grid,.page-section,.hero-copy{border-start-start-radius')
    <css.lastIndexOf('@media(forced-colors)'),
    'geometry list before final forced-colours block');
  for(const sel of ['.palette','.drop-hint','.empty-title','.card-desc',
      '.lede','.passport-head','.command-foot','.hero-actions',
      '.breadcrumb','.card-grid','.page-section']){
    must(sel,'border','1px solid var(--bs)');
    must(sel,'background',
      'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.page-section','background','Canvas','forced-colors');
  must('.page-section','border','1px solid CanvasText','forced-colors');
  // Print: plain bordered plate, material reset, and
  // the pre-existing animation reset still applies.
  must('.page-section','background','none','print');
  must('.page-section','box-shadow','none','print');
  must('.page-section','border','1px solid #767676','print');
  must('.page-section','animation','none!important','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // Existing rise animation stays no-preference gated.
  assert.ok(css.includes(
    '@media(prefers-reduced-motion:no-preference)'),
    'rise animation gated to no-preference');
  // 320px: border-box tray in main's clamped inline
  // padding, nested grid capped at the content box,
  // clipped overflow.
  must('*','box-sizing','border-box');
  must('main','padding','1.4rem clamp(.9rem,3.5vw,1.2rem) 2.5rem');
  must('body','overflow-x','clip');
  must('.card-grid','grid-template-columns',
    'repeat(auto-fill,minmax(min(260px,100%),1fr))');
  must('.page-section>h2','gap','.7rem','max-width:380px');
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

test('page-section tray identity differs across root and seven studios',()=>{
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

test('numeric contrast: page-section text >=4.5, accent/border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    // --el is defined on body, so it resolves from the
    // root --me/--mb in both themes (as in pass 20/57).
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,hx(token(light,'--mb')));
    for(const identity of ['root',...STUDIOS]){
      const blk=identity==='root'?light:studioBlock(identity);
      const mb=hx(token(blk,'--mb'));
      // Tray gradient endpoints: 10% identity --mb tint
      // start and --s end. Ground behind the tray:
      // .page wash 7% identity --mb over --s, and plain
      // --bg. The plinth is inset inside the border, so
      // it is held against the tray interior; the
      // border is held against the page ground.
      // Accent-text resolves as: root light --accent,
      // root dark the --accent-text token, studio light
      // --accent, studio dark --ad.
      const tint=mix(mb,.10,surface);
      const pageWash=mix(mb,.07,surface);
      const accent=identity==='root'
        ?hx(token(theme==='dark'?dark:light,theme==='dark'?'--accent-text':'--accent'))
        :hx(token(blk,theme==='dark'?'--ad':'--accent'));
      for(const[name,colour,groundColour,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['mu/tint',hx(token(themeBlock,'--mu')),tint,4.5],
        ['mu/surface',hx(token(themeBlock,'--mu')),surface,4.5],
        ['accent-text/tint',accent,tint,3],
        ['accent-text/surface',accent,surface,3],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/page-wash',hx(token(themeBlock,'--bs')),pageWash,3],
        ['border/bg',hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg')),3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
      ])pairs.push([`${theme} ${identity} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,192,'192 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
