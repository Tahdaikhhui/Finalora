// Design pass 56: breadcrumb tray material (Round 57
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting margin was 275 (12,925 gz, Round 56
// end, verified before editing); this pass spends 16,
// ending 12,941 gz, margin 259 -- above the >=250 floor
// the existing design pins assert, budget not raised.
// No separate consolidation was needed to fund it: the
// spend is kept lean by joining existing selector lists
// only (the grouped tray triple from passes 54-55, now
// nine members; studio-geometry radius list; forced-
// colours Canvas + CanvasText-border lists; print
// background/shadow reset list) plus one padding
// declaration added by splitting the existing
// .breadcrumb/details[open]>summary margin rule, whose
// margin value is unchanged for both selectors
// (asserted below). Joining the grouped triple is
// itself the consolidation: the border/gradient/shadow
// strings still occur exactly once in the sheet
// (asserted below). It is rendering-safe for the new
// member: a cascade scan found no other border/
// background/box-shadow declaration matching the bare
// .breadcrumb container (its only other rules are the
// grouped color:var(--mu) and margin-bottom:.5rem, and
// descendant rules for ol/li/a/[aria-current=page],
// which keep their own pill material), the grouped
// rule keeps (0,1,0) specificity, the tray itself is
// not focusable (its links keep the higher-specificity
// html :focus-visible shadow), and the later forced-
// colours/print rules still follow and win. Vendor
// pseudos are never grouped (asserted below).
// .breadcrumb was already in the CSS class inventory
// (design-pass20 pin), so no class-inventory change is
// caused. Two existing pin updates were required and
// are documented in-file there: design-pass54's and
// design-pass55's exact grouped-tray selector strings
// now end .hero-actions,.breadcrumb.
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-55): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// Remaining layout/typography-only surfaces include
// .brand/.header-actions and .footer-wordmark/
// .wordmark/.slogan (header/footer chrome inside the
// materialised sticky header/footer), .card-grid and
// .page-section (containers of already-material cards/
// sections), .hero/.hero-copy (homepage grid/text
// column already holding materialised lede, CTA tray
// and hero art), .safe-overlay (aria-hidden positioning
// container over video), .editor-table (textarea width;
// the table itself is .result-table material),
// .preset-version (ellipsis only, on a p.hint), and
// .hero-layer-text/-name/-sub and .hero-check (inside
// the materialised aria-hidden hero layers/passport
// card). The widest genuinely unmaterialised strip was
// .breadcrumb: js/app.js renders it once, at the top
// of every tool page (all 75 tools), yet the container
// had only color and margin-bottom -- bare pill links
// floating on the .page wash, while the .tool-head
// directly below it is fully materialised. The tool
// route wraps it in .page[data-studio=tool.studio]
// (js/app.js router), so unlike the root-only
// hero-actions tray this surface takes each studio's
// identity: facet angle (--fc 64-178deg), tint colour
// (--mb) and geometry radii (--go/--go-se/--gx/--ge)
// all differ per studio (asserted below).
//
// The strip now reads as a dimensional per-studio
// material tray from existing tokens only: .55rem
// .75rem padding inside the existing .5rem bottom
// margin separating it from the tool-head below, 1px
// --bs border, a facet gradient at the studio --fc
// angle from a 10% --mb tint into --s (10% keeps the
// edge-line plinth >=3:1 against the tray interior,
// as in passes 46-55), the logical geometry radii via
// the shared geometry list, a white top highlight and
// a 3px --el plinth, via the grouped triple above.
// No new tokens, colours or classes; no transition/
// animation/transform added.
// RTL: padding is symmetric, margin is block-only,
// geometry radii are logical (border-start/end-*),
// the ol separator already uses margin-inline-end;
// the --fc gradient angle is physical identity
// geometry exactly as on the other tray members. No
// physical inline offsets, margins or padding
// (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the tray; author shadow is removed by the UA in
// forced colours and link text is forced to
// CanvasText (the current-page pill keeps its existing
// Highlight outline guard).
// Print: breadcrumb text is meaningful on paper, so
// the tray stays visible but joins the print
// background/shadow reset list, printing as a plain
// bordered strip like .related-tools/.passport-head
// (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: border-box tray
// inside main (inline padding clamp .9rem at that
// width), compact .55rem/.75rem tray padding, the ol
// flex row wraps with gap tightening to .3rem at
// <=380px, and the page clips horizontal overflow; no
// fixed min-width on the tray (asserted).
// Contrast (asserted below, 108 numeric pairs: six
// tool studios x light/dark, computed from shipped
// tokens; tray text --mu -- inherited by the links
// and separator -- on the tint endpoint and surface
// start, and the current-page pill's --accent-text on
// its opaque 12% --accent-over---s ground, held to
// 4.5:1; border-strong on tint/surface and on the
// ground behind the tray (the .page 7% studio --mb
// wash over --s, and plain --bg), and the edge-line
// plinth on tint/surface, held to 3:1). The plinth is
// an inset shadow inside the 1px border, so its
// adjacent colour is the tray interior (tint/surface);
// the boundary against the page ground is carried by
// the --bs border, which is the pair held against that
// ground. Worst text 5.06:1 (light image current pill,
// pre-existing opaque pill ground; worst tray-ground
// text is light delivery --mu/tint 6.30:1), worst
// essential UI 4.71:1 (light delivery border/tint).
// Final: 12,941 gz, margin 259 vs the unchanged
// 13,200 guard. No browser/screenshot claim:
// behaviour is asserted from parsed CSS and numeric
// contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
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

test('budget: CSS gzip-9 within unchanged 13,200 guard, margin >=250',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250`);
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

test('real breadcrumb usage: every tool page, per-studio route identity',()=>{
  assert.match(appJs,/async function toolPage\(root,tool,isCurrent,onFirstPaint\)/);
  assert.match(appJs,
    /el\('nav',\{class:'breadcrumb','aria-label':t\('tool\.breadcrumbAria'\)\}/);
  assert.match(appJs,/el\('li',\{'aria-current':'page'\},tool\.id\)/);
  assert.equal((appJs.match(/class:'breadcrumb'/g)||[]).length,1,
    'one breadcrumb render site (tool page head)');
  // The tool route carries the tool's studio identity,
  // so the tray resolves per-studio tokens.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  assert.match(appJs,/head==='studio'\?studioArg:tool\?tool\.studio:head==='passport'\?'passport':''/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('breadcrumb tray: per-studio material, geometry radii, plinth',()=>{
  // Pre-existing container rules are unchanged in value.
  must('.breadcrumb','color','var(--mu)');
  must('.breadcrumb','margin-bottom','.5rem');
  must('details[open]>summary','margin-bottom','.5rem');
  must('.breadcrumb','padding','.55rem .75rem');
  must('.breadcrumb','border','1px solid var(--bs)');
  must('.breadcrumb','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.breadcrumb','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Logical geometry via the shared list.
  must('.breadcrumb','border-start-start-radius','var(--go)');
  must('.breadcrumb','border-start-end-radius','var(--go-se,var(--go))');
  must('.breadcrumb','border-end-end-radius','var(--gx,var(--go))');
  must('.breadcrumb','border-end-start-radius','var(--ge,var(--go))');
  // Descendant pill material is untouched.
  must('.breadcrumb a','border-radius','999px');
  must('.breadcrumb [aria-current=page]','color','var(--accent-text)');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.breadcrumb')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`breadcrumb tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `breadcrumb tray sets ${prop}`);
    }
});

test('consolidation: shared tray triple grouped exactly once, nine members',()=>{
  const triple='border:1px solid var(--bs);background:linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s));box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)';
  assert.equal(css.split(triple).length-1,1,
    'tray triple occurs once (grouped, not repeated)');
  // Pin updated again in design pass 57: .card-grid
  // joined as tenth member; triple unchanged.
  // Pin updated Round 64 design pass 59: .hero-copy
  // joined as twelfth member; triple unchanged.
  assert.ok(css.includes(
    '.palette,.drop-hint,.empty-title,.card-desc,.lede,.passport-head,.command-foot,.hero-actions,.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple+'}'),
    'grouped tray rule present');
  // Grouped rule precedes the forced-colours/print
  // resets so those still win at equal specificity.
  assert.ok(css.indexOf('.hero-actions,.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple)<css.lastIndexOf('@media(forced-colors)'),
    'grouped tray before final forced-colours block');
  assert.ok(css.indexOf('.hero-actions,.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple)<css.lastIndexOf('@media print'),
    'grouped tray before final print block');
  for(const sel of ['.palette','.drop-hint','.empty-title','.card-desc',
      '.lede','.passport-head','.command-foot','.hero-actions','.breadcrumb']){
    must(sel,'border','1px solid var(--bs)');
    must(sel,'background',
      'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.breadcrumb','background','Canvas','forced-colors');
  must('.breadcrumb','border','1px solid CanvasText','forced-colors');
  must('.breadcrumb [aria-current=page]','outline',
    '1px solid Highlight','forced-colors');
  // Print: meaningful text stays, material resets to a
  // plain bordered strip.
  must('.breadcrumb','background','none','print');
  must('.breadcrumb','box-shadow','none','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box tray in main's clamped inline
  // padding, wrapping ol with tighter gap when narrow,
  // clipped overflow.
  must('*','box-sizing','border-box');
  must('main','padding','1.4rem clamp(.9rem,3.5vw,1.2rem) 2.5rem');
  must('.breadcrumb ol','display','flex');
  must('.breadcrumb ol','flex-wrap','wrap');
  must('.breadcrumb ol','gap','.3rem','max-width:380px');
  must('.breadcrumb li+li::before','margin-inline-end','.45rem');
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
const STUDIOS=['video','image','audio','caption','document','delivery'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('breadcrumb tray identity differs across the six tool studios',()=>{
  const fcs=STUDIOS.map(s=>rawToken(studioBlock(s),'--fc'));
  const mbs=STUDIOS.map(s=>token(studioBlock(s),'--mb'));
  const gos=STUDIOS.map(s=>rawToken(studioBlock(s),'--go'));
  assert.equal(new Set(fcs).size,6,`distinct facet angles: ${fcs}`);
  assert.equal(new Set(mbs).size,6,`distinct tint colours: ${mbs}`);
  assert.ok(new Set(gos).size>=4,`distinct geometry radii: ${gos}`);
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

test('numeric contrast: breadcrumb text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    // --el is defined on body, so it resolves from the
    // root --me/--mb in both themes (as in pass 20/55).
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,hx(token(light,'--mb')));
    for(const studio of STUDIOS){
      const sb=studioBlock(studio);
      const mb=hx(token(sb,'--mb'));
      const accent=hx(token(sb,'--accent'));
      const accentText=theme==='dark'?hx(token(sb,'--ad')):accent;
      // Tray gradient endpoints: 10% studio --mb tint
      // start and --s end. Ground behind the tray:
      // .page wash 7% studio --mb over --s, and plain
      // --bg. The plinth is inset inside the border, so
      // it is held against the tray interior; the
      // border is held against the page ground. The
      // current-page pill ground is its opaque 12%
      // --accent over --s.
      const tint=mix(mb,.10,surface);
      const pageWash=mix(mb,.07,surface);
      for(const[name,colour,groundColour,min]of[
        ['mu/tint',hx(token(themeBlock,'--mu')),tint,4.5],
        ['mu/surface',hx(token(themeBlock,'--mu')),surface,4.5],
        ['current-pill',accentText,mix(accent,.12,surface),4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/page-wash',hx(token(themeBlock,'--bs')),pageWash,3],
        ['border/bg',hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg')),3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
      ])pairs.push([`${theme} ${studio} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,108,'108 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
