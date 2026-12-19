// Design pass 68: breadcrumb pill target height
// (Round 73 worker, local only).
// Guard unchanged: 13,200 gz (node zlib gzip-9). Start
// verified: 62,574 bytes raw / 12,940 gz / margin 260.
// Spend 0 raw / 2 gz, ending 62,574 / 12,942 / margin
// 258 -- inside guard, above the >=250 floor; no budget
// raise, no new colour/class/token/motion. One exact-
// string pin elsewhere encodes the old value and is
// updated with this pass: design-pass45 breadcrumb
// padding '.15rem .6rem' -> '.65rem .6rem' (plus its
// adjacent height comment/arithmetic). No other pin
// breaks (verified by running the design-pass tests).
//
// Audit: the breadcrumb is rendered on every tool page
// (app.js toolPage, construction sites asserted below)
// as nav.breadcrumb > ol > li > a pills ("All Tools",
// studio name) plus the [aria-current=page] tool-id
// pill, inside div.page[data-studio=<tool studio>].
// Every other CSS-controlled nav/control target is in
// the 44px family (top-nav, .btn, brand, skip-link,
// footer nav, summary, command-item, inputs, check-row,
// fav-btn; dock 52px narrow / 44px short-viewport) --
// pass 45's target audit recorded exactly that, with
// the breadcrumb pill the lone exception at 29.6px
// (.15rem block padding x2 + 16px/1.55 body line-height).
// That clears the WCAG 2.5.8 AA 24px minimum but is the
// smallest tap target in the chrome, on the primary
// wayfinding control of all 75 tool pages.
//
// Fix: block padding .15rem -> .65rem in the existing
// shared pill rule, nothing else. Pill height becomes
// .65*16*2 + 16*1.55 = 45.6px at default font size --
// clear of 44px even after sub-pixel layout rounding
// (an exact-44.0 .6rem was rejected for that reason),
// and it scales with rem under user font scaling.
// Inline padding stays .6rem, so pill widths, the
// separator, wrap points and the tray's inline geometry
// are unchanged; the current-page pill shares the rule
// so link and current pills stay the same height.
// Colour/material are untouched: link/current text is
// still var(--accent-text) (studio --accent in light,
// --ad in dark) on the tray gradient / hover plate /
// current plate, contrast asserted numerically below
// for all six tool studios in both themes, plus the
// --mu separator on the tray gradient. Worst pair is
// light audio link on the tray gradient at 5.05:1.
//
// Guards: symmetric two-value padding adds no physical
// geometry, so RTL mirroring is unchanged (separator
// margin-inline-end and ol flex-wrap asserted); 320px
// layout only grows in block size -- ol already wraps,
// inline padding/widths unchanged, overflow-x clip
// stands; forced colours still force link colour and
// keep the Highlight current/focus outlines (no
// forced-color-adjust added); print still strips the
// breadcrumb background and prints links black (the
// taller pill has no border/background of its own to
// print); no transition/animation added, so reduced-
// motion behaviour is unchanged. No browser/screenshot
// claim: parsed CSS, construction sites, target-size
// arithmetic and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');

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
function decl(selector,prop,contextPart){
  const hit=rules.find(r=>
    splitTop(r.selector).includes(selector)&&
    prop in r.decls&&
    (contextPart===undefined
      ?r.context.length===0
      :r.context.some(c=>c.includes(contextPart))));
  return hit?.decls[prop];
}
function must(selector,prop,value,contextPart){
  assert.equal(decl(selector,prop,contextPart),value,
    `missing ${selector} { ${prop}: ${value} }${contextPart?` in ${contextPart}`:''}`);
}

test('budget: CSS gzip-9 within unchanged 13,200 guard',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250`);
});

test('real usage: breadcrumb on every tool page',()=>{
  assert.match(app,
    /el\('nav',\{class:'breadcrumb','aria-label':t\('tool\.breadcrumbAria'\)\}/);
  assert.match(app,/el\('li',\{\},el\('a',\{href:'#\/tools'\}/);
  assert.match(app,/el\('li',\{\},el\('a',\{href:`#\/studio\/\$\{studio\.id\}`\}/);
  assert.match(app,/el\('li',\{'aria-current':'page'\},tool\.id\)/);
  // Page root carries the tool studio, so the pills
  // resolve that studio's --accent (light) / --ad (dark).
  assert.match(app,/head==='studio'\?studioArg:tool\?tool\.studio/);
  assert.equal((app.match(/class:'breadcrumb'/g)||[]).length,1,
    'one breadcrumb render site');
});

test('pill block padding reaches the 44px target family',()=>{
  // The one changed declaration, exactly once, shared
  // by link and current-page pills.
  const rule='.breadcrumb a,.breadcrumb [aria-current=page]'
    +'{display:inline-block;padding:.65rem .6rem;border-radius:999px}';
  assert.equal(css.split(rule).length-1,1,'pill rule occurs once');
  must('.breadcrumb a','padding','.65rem .6rem');
  must('.breadcrumb [aria-current=page]','padding','.65rem .6rem');
  must('.breadcrumb a','display','inline-block');
  // Height arithmetic from parsed values: block padding
  // x2 + body line-height (16px/1.55). Was 29.6px.
  const pad=decl('.breadcrumb a','padding').split(' ')
    .map(v=>parseFloat(v));
  const font=decl('body','font').match(/^(\d+)px\/([\d.]+)/);
  const height=pad[0]*16*2+Number(font[1])*Number(font[2]);
  assert.ok(height>=44,`pill height ${height.toFixed(1)}px below 44`);
  assert.ok(Math.abs(height-45.6)<0.01,`pill height ${height}`);
  assert.ok(.15*16*2+16*1.55<44,'pre-fix pill was below 44');
  // Inline padding unchanged: widths/wrap points stand.
  assert.equal(pad[1],.6,'inline padding unchanged');
  // The 44px family it now joins is unchanged.
  must('.site-footer nav a','min-height','44px');
  must('summary','min-height','44px');
  must('.command-item','min-height','44px');
  must('input','min-height','44px');
  // Colour/material neighbours unchanged.
  must('.breadcrumb a','color','var(--accent-text)');
  must('.breadcrumb [aria-current=page]','color','var(--accent-text)');
  must('.breadcrumb a:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must('.breadcrumb [aria-current=page]','background',
    'color-mix(in srgb,var(--accent)12%,var(--s))');
  must('.breadcrumb','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
});

// --- Token parsing for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery']
  .map(id=>[id,blockOf(new RegExp(`\\[data-studio=${id}\\]\\{([^}]*)\\}`))]);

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

test('numeric contrast: pill text + separator, 6 studios x 2 themes',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const s=hx(token(themeBlock,'--s'));
    const mu=hx(token(themeBlock,'--mu'));
    for(const[id,block]of studios){
      // --accent-text on the tool page: studio --accent
      // in light, studio --ad in dark (pinned cascade).
      const fg=hx(token(block,theme==='dark'?'--ad':'--accent'));
      const accent=hx(token(block,'--accent'));
      const tray=mix(hx(token(block,'--mb')),.10,s);
      pairs.push([`${theme} ${id} link/tray`,ratio(fg,tray)]);
      pairs.push([`${theme} ${id} link/hover`,
        ratio(fg,mix(accent,.08,s))]);
      pairs.push([`${theme} ${id} current/plate`,
        ratio(fg,mix(accent,.12,s))]);
      pairs.push([`${theme} ${id} separator/tray`,ratio(mu,tray)]);
    }
  }
  assert.equal(pairs.length,48,'48 contrast pairs');
  for(const[name,value]of pairs)
    assert.ok(value>=4.5,`${name} contrast ${value.toFixed(2)} < 4.5`);
  const worst=pairs.reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worst[1]>=5.0,`worst ${worst[0]} ${worst[1].toFixed(2)}`);
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px: ol wraps between pills; block-only growth.
  must('.breadcrumb ol','display','flex');
  must('.breadcrumb ol','flex-wrap','wrap');
  must('.breadcrumb ol','gap','.3rem','max-width:380px');
  must('body','overflow-x','clip');
  // RTL: separator is logical; pill rule has no physical
  // geometry, motion or forced-colour opt-out.
  must('.breadcrumb li+li::before','margin-inline-end','.45rem');
  for(const sel of ['.breadcrumb a','.breadcrumb [aria-current=page]']){
    for(const r of rules.filter(r=>splitTop(r.selector).includes(sel)
      &&r.context.length===0))
      for(const prop of Object.keys(r.decls))
        assert.ok(!['left','right','margin-left','margin-right',
          'padding-left','padding-right','transition','animation',
          'forced-color-adjust'].includes(prop),
          `${sel} sets ${prop}`);
  }
  // Forced colours: Highlight current/focus outlines
  // stand; link colour is UA-forced to LinkText.
  must('.breadcrumb [aria-current=page]','outline',
    '1px solid Highlight','forced-colors');
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  // Print: tray background stripped, links black.
  must('.breadcrumb','background','none','print');
  must('a','color','#000','print');
  // Reduced motion: global kill-switch still present.
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
});
