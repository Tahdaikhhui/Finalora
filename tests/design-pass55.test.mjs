// Design pass 55: hero-actions tray material (Round 56
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting margin was 295 (12,905 gz, Round 55
// end, verified before editing); this pass spends 20,
// ending 12,925 gz, margin 275 -- above the >=250 floor
// the existing design pins assert, budget not raised.
// No separate consolidation was needed to fund it: the
// spend is kept lean by joining existing selector lists
// only (the grouped tray triple from pass 54, now eight
// members; studio-geometry radius list; shrinkable-
// children list; <=380px padding list; forced-colours
// Canvas + CanvasText-border lists; print display-none
// list) and extending the existing .hero-actions rule
// with padding instead of adding a new rule. Joining
// the grouped triple is itself the consolidation: the
// border/gradient/shadow strings still occur exactly
// once in the sheet (asserted below). It is rendering-
// safe for the new member: a cascade scan found no
// other border/background/box-shadow declaration
// matching .hero-actions outside its own layout rule,
// the grouped rule keeps (0,1,0) specificity, the tray
// itself is not focusable (its buttons keep their own
// .btn material and the higher-specificity
// html :focus-visible shadow), and the later
// forced-colours/print rules still follow and win.
// Vendor pseudos are never grouped (asserted below).
// .hero-actions was already in the CSS class inventory
// (design-pass20 pin), so no class-inventory change is
// caused. One existing pin update was required and is
// documented in-file there: design-pass54's exact
// grouped-tray selector string now ends
// .command-foot,.hero-actions.
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-54): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// Remaining one-rule/layout-only surfaces include
// .btn.small/.btn.big and .btn-icon (inside the full
// dimensional .btn material), .safe-overlay
// (positioning only, aria-hidden zone container over
// video), .editor-table (textarea width; the table
// itself is .result-table material), .preset-version
// (ellipsis only, on a p.hint with full hint
// material), .footer-wordmark/.wordmark/.slogan and
// .brand/.header-actions (header/footer chrome inside
// the materialised sticky header/footer, holding
// already-material logo/buttons), and
// .hero-layer-text/-name/-sub and .hero-check
// (typography/layout only, but inside the materialised
// aria-hidden hero layers/passport card on fixed 64px
// layer spacing, where plaque padding would force
// overlap). The widest genuinely unmaterialised strip
// was .hero-actions: js/pages.js renders it once, as
// the homepage primary call-to-action row (Enter
// workspace / Explore tools) inside .hero-copy, yet it
// had only layout rules (flex row, margin, gap, wrap,
// button flex basis) -- bare buttons floating on the
// .page wash, while the .lede directly above it had
// received tray material in pass 52 and the eyebrow
// and buttons themselves are materialised. The home
// route wraps it in .page[data-studio=''] (js/app.js),
// so the tray takes the root identity; per-studio
// distinctness is not applicable to this surface and
// the root token fallback is asserted instead.
//
// The row now reads as a dimensional root tray from
// existing tokens only: .9rem padding inside the
// existing 1.2rem block margin separating it from the
// lede above and the stats line below, 1px --bs
// border, a facet gradient at the 160deg root --fc
// fallback from a 10% --mb tint into --s (10% keeps
// the edge-line plinth >=3:1 against the tray
// interior, as in passes 46-54), the logical geometry
// radii (--go/--go-se/--gx/--ge via the shared
// geometry list; root geometry is 16px), a white top
// highlight and a 3px --el plinth, via the grouped
// triple above. No new tokens, colours or classes; no
// transition/animation/transform added.
// RTL: padding is symmetric, margin is block-only,
// geometry radii are logical (border-start/end-*);
// the --fc gradient angle is physical identity
// geometry exactly as on checkbox/range/spin/audio/
// palette/drop-hint/empty-title/card-desc/lede/
// passport-head/command-foot. No physical inline
// offsets, margins or padding (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the tray; author shadow is removed by the UA in
// forced colours and button text is forced to
// CanvasText.
// Print: the tray's only children are .btn links,
// already display:none in print, so the tray joins
// the print display-none list rather than printing as
// an empty outline (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: border-box tray
// inside main (inline padding clamp .9rem at that
// width); tray padding drops to .7rem at <=380px via
// the shared list, the flex row wraps, its buttons
// keep flex 1 1 150px and may shrink
// (min-inline-size:0 via the shared list), and the
// page clips horizontal overflow; no fixed min-width
// on the tray (asserted).
// Contrast (asserted below, 16 numeric pairs: root
// identity x light/dark, computed from shipped
// tokens; tray text --text (secondary button,
// conservatively held against the tray itself though
// both buttons carry their own material, the primary
// on its --ma/--mb gradient) on the tint endpoint and
// surface start held to 4.5:1; border-strong on
// tint/surface and on the ground behind the tray (the
// .page 7% --mb wash over --s, and plain --bg), and
// the edge-line plinth on tint/surface, held to 3:1).
// The plinth is an inset shadow inside the 1px border,
// so its adjacent colour is the tray interior
// (tint/surface); the boundary against the page ground
// is carried by the --bs border, which is the pair
// held against that ground. Worst text 13.74:1 (light
// text/tint), worst essential UI 4.71:1 (light
// border/tint).
// Final: 12,925 gz, margin 275 vs the unchanged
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

test('real hero-actions usage: homepage CTA row, root identity route',()=>{
  assert.match(pagesJs,/export function homePage\(root\)/);
  assert.match(pagesJs,
    /el\('div',\{class:'hero-actions'\},\s*el\('a',\{class:'btn primary big',href:'#\/workspace'\}/);
  assert.match(pagesJs,
    /el\('a',\{class:'btn big',href:'#\/tools'\}/);
  assert.equal((pagesJs.match(/class:'hero-actions'/g)||[]).length,1,
    'one hero-actions render site (homepage CTA row)');
  // The home route carries the empty (root) studio identity.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  assert.match(appJs,/head==='passport'\?'passport':''/);
  assert.match(appJs,/case '': case undefined: title=setTitle\(''\);pages\.homePage\(root\)/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('hero-actions tray: root material, geometry radii, plinth',()=>{
  // Shared layout rules are unchanged.
  must('.hero-actions','display','flex');
  must('.hero-actions','margin','1.2rem 0');
  must('.hero-actions','gap','.8rem');
  must('.hero-actions','flex-wrap','wrap');
  must('.hero-actions .btn','flex','1 1 150px','max-width:520px');
  must('.hero-actions','padding','.9rem');
  must('.hero-actions','border','1px solid var(--bs)');
  must('.hero-actions','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.hero-actions','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Logical geometry via the shared list.
  must('.hero-actions','border-start-start-radius','var(--go)');
  must('.hero-actions','border-start-end-radius','var(--go-se,var(--go))');
  must('.hero-actions','border-end-end-radius','var(--gx,var(--go))');
  must('.hero-actions','border-end-start-radius','var(--ge,var(--go))');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.hero-actions')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`hero-actions tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `hero-actions tray sets ${prop}`);
    }
});

test('consolidation: shared tray triple grouped exactly once, eight members',()=>{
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
  for(const sel of ['.palette','.drop-hint','.empty-title','.card-desc',
      '.lede','.passport-head','.command-foot','.hero-actions']){
    must(sel,'border','1px solid var(--bs)');
    must(sel,'background',
      'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.hero-actions','background','Canvas','forced-colors');
  must('.hero-actions','border','1px solid CanvasText','forced-colors');
  // Print: only .btn children, already hidden in print;
  // the tray must not print as an empty outline.
  must('.btn','display','none!important','print');
  must('.hero-actions','display','none!important','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box tray in main's clamped inline
  // padding, tighter tray padding when narrow, wrapping
  // flex row, shrinkable children, clipped overflow.
  must('*','box-sizing','border-box');
  must('main','padding','1.4rem clamp(.9rem,3.5vw,1.2rem) 2.5rem');
  must('.hero-actions','padding','.7rem','max-width:380px');
  must('.hero-actions>*','min-inline-size','0');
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

test('hero-actions tray identity is the root fallback',()=>{
  assert.equal(rawToken(light,'--fc'),'','root has no --fc (160deg fallback)');
  assert.equal(rawToken(light,'--go'),'16px','root --go');
  assert.equal(rawToken(light,'--go-se'),'','root --go-se falls back to --go');
  assert.equal(rawToken(light,'--gx'),'','root --gx falls back to --go');
  assert.equal(rawToken(light,'--ge'),'','root --ge falls back to --go');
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

test('numeric contrast: hero-actions text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    // Tray gradient endpoints: 10% root --mb tint start
    // and --s end. Ground behind the tray: .page wash
    // 7% --mb over --s, and plain --bg. The plinth is
    // inset inside the border, so it is held against
    // the tray interior; the border is held against
    // the page ground.
    const tint=mix(hx(token(light,'--mb')),.10,surface);
    const pageWash=mix(hx(token(light,'--mb')),.07,surface);
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,hx(token(light,'--mb')));
    for(const[name,colour,groundColour,min]of[
      ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
      ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
      ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
      ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
      ['border/page-wash',hx(token(themeBlock,'--bs')),pageWash,3],
      ['border/bg',hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg')),3],
      ['edge/tint',edge,tint,3],
      ['edge/surface',edge,surface,3],
    ])pairs.push([`${theme} root ${name}`,ratio(colour,groundColour),min]);
  }
  assert.equal(pairs.length,16,'16 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
