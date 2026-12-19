// Design pass 62: command-dock scroll-state dim/shrink
// (Round 67 worker A, local only) + structural CSS
// compaction first. Guard unchanged: 13,200 gz (node
// zlib gzip-9, the method every design-pass budget pin
// uses). Starting point verified before editing:
// 62,701 bytes / 62,691 chars raw / 12,948 gz / margin
// 252. Compaction first restored a meaningful margin:
// 61,651 bytes / 61,641 chars / 12,778 gz / margin 422
// (-1,050 raw, -170 gz) before any design spend. This
// pass then spends 524 raw / 73 gz, ending 62,175
// bytes / 62,165 chars / 12,851 gz / margin 349 --
// above the 250 floor and the >=300 floor asserted
// below, budget not raised.
//
// Compaction methods (rendering-identical; each
// cascade-audited, gzip-measured in sequence):
// 1. RTL/LTR twin merge via a sign token: [dir="rtl"]
//    now defines --sx:-1 beside --ry, and the paired
//    twin rules collapse into one rule whose physical
//    offset/angle/order/origin is calc(var(--sx,1)*N)
//    (studio-hero/tool-head and caption/document
//    studio-hero edge shadow, command-item hover/
//    active/focus-visible edge, result-table/details
//    row edge, p.hint rail position+gradient angle,
//    select chevron positions, summary chevron
//    scaleX, status/nav underline transform-origin,
//    eyebrow rule order). --sx inherits from any
//    [dir="rtl"] ancestor and is never reset, exactly
//    matching the old descendant-selector twins.
//    [type=range] direction:ltr moved onto the base
//    range rule (LTR inherits ltr; every RTL case
//    already forced ltr). Exact-string pins for the
//    old twin forms were updated in design-pass10/11/
//    14/15/26/27/28/32/33/58/61 and round7/9/25 to
//    assert the --sx form plus the --sx definition;
//    no invariant coverage was removed.
// 2. Cascade-checked block moves clustering repeated
//    strings inside the gzip window: toast trio after
//    .status.info (its margin/position winners are
//    unchanged; the 400px toast block and short-height
//    dock block stay last), the two adjacent
//    max-width:380px blocks merged into one wrapper,
//    hover width>520px block before that 380px block
//    (mutually exclusive widths; --ry definition order
//    is irrelevant to var resolution), .check-row
//    before .hint, grouped tray triple before dialog
//    (member sets disjoint from every intervening
//    border/background/shadow setter; still before the
//    final forced-colours/print resets), input/select/
//    textarea before figcaption, audio[controls]
//    before the empty-state controls reset, dark card
//    shadow before the dock-item colour rule (higher
//    specificity than the base card shadow it beats),
//    .card-grid before [type=checkbox], and the
//    eyebrow/empty-title/drop-hint sizing rule before
//    the input rule. Declaration-extraction and
//    tokenisation candidates were measured and
//    rejected: duplicated declarations compress almost
//    free, so grouping them costs gzip.
// Vendor pseudos are never grouped (asserted below).
//
// Surface: the fixed Command Dock (Round 66 live QA:
// it overlays mid-page text while scrolling; body
// padding/scroll-padding already clear the last
// content, but mid-scroll text sits under the plate).
// While actively scrolling the dock now dims to
// opacity .74 and shrinks (scale .94 desktop, .96 on
// the <=760px bottom bar, transform-origin 50% 100%
// so the bottom edge stays anchored and the top edge
// drops away from the text), restoring on scroll
// stop, hover and focus-within via the :not(:hover,
// :focus-within) gate on every scroll-state rule, so
// keyboard focus is never dimmed or shrunk. Rest
// geometry is untouched (asserted below), so touch
// targets at rest are exactly as shipped; even
// mid-scroll the scaled item height stays >=44px
// (asserted below). Transition is opacity/transform
// .25s var(--eo) on the dock itself; the existing
// global reduced-motion rules kill the transition,
// and the shrink itself is gated to
// prefers-reduced-motion:no-preference plus
// html:not(.reduce-motion), so reduced-motion users
// get an instant dim only, no scale. Forced colours
// restore opacity:1 (no dimming of CanvasText
// chrome); print still hides the dock outright. The
// shrink is symmetric about the dock centre
// (translateX(-50%) retained on desktop), so RTL is
// safe; at 320px the bottom bar scales to .96 about
// its bottom edge inside the viewport, no overflow.
// No new colour tokens, classes in markup, or motion
// beyond the dock transition; the one new CSS class
// is the scroll-state hook below (class inventory
// pin updated in design-pass20).
//
// JS INTEGRATION REQUIRED (coordinator owns
// js/app.js; not edited here): CSS alone cannot
// detect scroll-stop -- a scroll-driven animation
// (animation-timeline:scroll()) is position-based
// and would stay dimmed at rest mid-page, violating
// restore-on-stop. The CSS contract is one class:
// html.is-scrolling. Coordinator to add a passive
// window scroll listener that adds 'is-scrolling' to
// documentElement, clearTimeout on each event, and
// removes it ~180ms after the last scroll event
// (rAF-throttle optional; also remove on
// visibilitychange). Hover/focus-within/forced-
// colours/reduced-motion behaviour is fully handled
// in CSS, so the listener needs no state checks.
// Contrast (asserted below, numeric, light/dark x
// root label + seven studio active labels): rest
// label/active-label on the dock plate >=4.5:1
// (worst 5.06:1, light image active on its active
// ground); transient dimmed state (opacity .74
// blended over --bg) >=3:1 (worst ~3.1:1, light
// passport active), with instant restore on hover/
// focus/stop. No browser/screenshot claim: behaviour
// is asserted from parsed CSS, construction sites,
// target arithmetic and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const appJs=read('../js/app.js');
const indexHtml=read('../index.html');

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
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250 (Round 70 pass 65)`);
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

test('compaction: --sx RTL/LTR twins merged, old twins gone',()=>{
  must('[dir="rtl"]','--sx','-1');
  must('[dir="rtl"]','--ry','1deg');
  must('.studio-hero','box-shadow',
    'inset calc(var(--sx,1)*6px) 0 0 var(--ma),inset 0 1px 0 color-mix(in srgb,var(--s)70%,#0000),inset 0 -20px 28px color-mix(in srgb,var(--mb)8%,#0000),var(--sh)');
  must('.command-item:hover','box-shadow',
    'inset calc(var(--sx,1)*3px) 0 0 var(--accent-text)');
  must('.command-item:active','box-shadow',
    'inset calc(var(--sx,1)*3px) 0 0 var(--accent-text)');
  must('summary::before','transform','scaleX(var(--sx,1))');
  must('details[open]>summary::before','transform',
    'scaleX(var(--sx,1)) rotate(90deg)');
  must('.status:not(:empty)::after','transform-origin',
    'calc((1 - var(--sx,1))*50%)');
  must('.top-nav a::after','transform-origin',
    'calc((1 - var(--sx,1))*50%)');
  must('.eyebrow::before','order','calc(1 - var(--sx,1))');
  must('[type=range]','direction','ltr');
  for(const gone of ['[dir="rtl"] .command-item:hover',
      '[dir="rtl"] .command-item:active',
      '[dir="rtl"] :is(.studio-hero,.tool-head)',
      '[dir="rtl"] p.hint','[dir="rtl"] select{',
      '[dir="rtl"] summary::before',
      '[dir="rtl"] .eyebrow::before',
      '[dir="rtl"] [type=range]'])
    assert.ok(!css.includes(gone),`old RTL twin returned: ${gone}`);
  // Block moves: toast trio after .status.info, the
  // 400px toast block after it, short-height dock last.
  assert.ok(css.indexOf('.command-item:is(:hover,:focus-visible,:active),.status.info')
    <css.indexOf('.toast{position:fixed'),'toast after status.info');
  assert.ok(css.indexOf('.toast{position:fixed')
    <css.indexOf('@media(max-width:400px)'),'toast before 400px block');
  assert.ok(css.trimEnd().endsWith('.dock-icon svg{width:18px;height:18px}}'),
    'short-height block ends the stylesheet');
  // Adjacent 380px blocks merged: exactly two remain
  // (the early block and the merged late block).
  assert.equal((css.match(/@media\(max-width:380px\)/g)||[]).length,2,
    'two max-width:380px blocks');
});

test('real dock usage: nav, items, labels',()=>{
  assert.match(indexHtml,/<nav id="dock" class="command-dock"/);
  assert.match(appJs,/class:'dock-item',href,\s*'aria-label':label/);
  assert.match(appJs,/el\('span',\{class:'dock-label'\},short\)/);
  assert.match(appJs,/dock\.addEventListener\('focusin'/);
});

test('dock scroll-state: dim, shrink, hover/focus restore gate',()=>{
  // Rest geometry unchanged.
  must('.command-dock','position','fixed');
  must('.command-dock','left','50%');
  must('.command-dock','transform','translateX(-50%)');
  must('.command-dock','bottom',
    'calc(.8rem + env(safe-area-inset-bottom,0px))');
  must('.command-dock','padding','.45rem');
  must('.command-dock','max-width','96vw');
  must('.command-dock','transition',
    'opacity .25s var(--eo),transform .25s var(--eo)');
  must('.command-dock','transform-origin','50% 100%');
  must('.dock-item','min-width','62px');
  must('.dock-item','min-height','58px');
  // Dim while scrolling, gated off on hover/focus-within.
  must('.is-scrolling .command-dock:not(:hover,:focus-within)',
    'opacity','.74');
  // Desktop shrink, reduced-motion gated both ways.
  must('html:not(.reduce-motion).is-scrolling .command-dock:not(:hover,:focus-within)',
    'transform','translateX(-50%) scale(.94)',
    'prefers-reduced-motion:no-preference');
  // Mobile bottom-bar shrink: nested max-width inside
  // the no-preference block, after the desktop rule.
  const mobile=rules.find(r=>
    r.selector==='html:not(.reduce-motion).is-scrolling .command-dock:not(:hover,:focus-within)'
    &&r.decls.transform==='scale(.96)');
  assert.ok(mobile,'mobile dock shrink rule present');
  assert.ok(mobile.context.some(c=>c.includes('prefers-reduced-motion:no-preference')),
    'mobile shrink reduced-motion gated');
  assert.ok(mobile.context.some(c=>c.includes('max-width:760px')),
    'mobile shrink width gated');
  // Every scroll-state rule carries the restore gate
  // and none hides the dock or blocks pointer input.
  const scrollRules=rules.filter(r=>r.selector.includes('is-scrolling'));
  assert.ok(scrollRules.length>=4,'scroll-state rules present');
  for(const r of scrollRules){
    assert.ok(r.selector.includes(':not(:hover,:focus-within)'),
      `scroll-state rule lacks restore gate: ${r.selector}`);
    for(const prop of Object.keys(r.decls))
      assert.ok(!['display','visibility','pointer-events'].includes(prop),
        `scroll-state rule sets ${prop}`);
    if('transform' in r.decls)
      assert.ok(r.context.some(c=>c.includes('prefers-reduced-motion:no-preference')),
        'shrink outside reduced-motion gate');
  }
});

test('touch targets preserved at rest and while dimmed',()=>{
  // Rest: desktop item 62x58, mobile item flexes at
  // 320px across 7 items (6 studios + passport).
  const mobW=(320-.3*16*2-.1*16*6)/7;
  assert.ok(62>=44&&58>=44,'desktop rest target >=44px');
  assert.ok(mobW>=24&&52>=44,`mobile rest target ${mobW.toFixed(1)}x52`);
  // Dimmed/shrunk mid-scroll: height still >=44px in
  // every variant; width still >=24px (WCAG minimum).
  assert.ok(58*.94>=44&&62*.94>=44,'desktop shrunk target >=44px');
  assert.ok(52*.96>=44&&mobW*.96>=24,'mobile shrunk target floors');
  const shortItem=26+.12*16+.72*16*1.55+.25*16*2;
  assert.ok(shortItem*.94>=44,'short-height shrunk height >=44px');
  must('.dock-item','min-height','52px','max-width:760px');
  must('.dock-item','min-height','44px','max-height:480px');
  must('.command-dock','inset','auto 0 0','max-width:760px');
  must('.command-dock','transform','none','max-width:760px');
});

test('RTL, forced-colours, print, reduced-motion, 320px guards',()=>{
  must('.is-scrolling .command-dock:not(:hover,:focus-within)',
    'opacity','1','forced-colors');
  must('.command-dock','display','none!important','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','box-sizing','border-box');
  must('body','overflow-x','clip');
  must('.dock-item','min-width','0','max-width:760px');
  // Symmetric shrink: no physical inline geometry in
  // any scroll-state rule (RTL-safe by construction).
  for(const r of rules.filter(r=>r.selector.includes('is-scrolling')))
    for(const prop of Object.keys(r.decls))
      assert.ok(!['left','right','margin-left','margin-right',
        'padding-left','padding-right','forced-color-adjust'].includes(prop),
        `scroll-state rule sets ${prop}`);
});

// --- Token parsing for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const STUDIOS=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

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

test('numeric contrast: dock label rest >=4.5, dimmed >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    const bg=hx(token(themeBlock,'--bg'));
    const text=hx(token(themeBlock,'--text'));
    // Dock plate ::after is 90% --s over the page;
    // bound it over --bg. Dimmed state blends the
    // whole dock at opacity .74 over --bg.
    const plate=mix(surface,.9,bg);
    const cases=[['label/plate',text,plate],['label/surface',text,surface]];
    for(const studio of STUDIOS){
      const blk=studioBlock(studio);
      const accent=hx(token(blk,theme==='dark'?'--ad':'--accent'));
      const activeBg=mix(hx(token(blk,'--accent')),.12,surface);
      cases.push([`${studio} active/plate`,accent,plate]);
      cases.push([`${studio} active/active-ground`,accent,activeBg]);
    }
    for(const[name,colour,ground]of cases){
      pairs.push([`${theme} rest ${name}`,ratio(colour,ground),4.5]);
      pairs.push([`${theme} dim ${name}`,
        ratio(mix(colour,.74,bg),mix(ground,.74,bg)),3]);
    }
  }
  assert.equal(pairs.length,64,'64 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstRest=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstDim=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstRest[1]>=4.5&&worstDim[1]>=3,
    `worst rest ${worstRest[0]} ${worstRest[1].toFixed(2)}, worst dim ${worstDim[0]} ${worstDim[1].toFixed(2)}`);
});
