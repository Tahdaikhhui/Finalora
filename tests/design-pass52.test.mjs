// Design pass 52: lede plaque material (Round 53
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting margin was 337 (12,863 gz, Round 52
// end) and this pass spends 17, ending 12,880 gz,
// margin 320 -- above the >=250 floor. No consolidation
// was needed. Spend is kept lean by joining existing
// selector lists (studio-geometry radius list,
// forced-colours Canvas + CanvasText-border lists,
// print background/shadow-reset and print border lists)
// and reusing the palette tray's exact gradient/shadow
// strings; vendor pseudos are never grouped (asserted
// below). .lede was already in the CSS class inventory
// (design-pass20 pin), so no class-inventory or margin
// pin changes are caused by this pass.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-51): the only zero-rule shipped hooks
// remain .compare-img.after (clipped comparison canvas,
// deliberately unstyled) and .meta (exported-report HTML
// string, styled by that document's inline <style>);
// both asserted below. One-rule surfaces left include
// .btn.small/.btn.big (size only, inside the full
// dimensional .btn material), .btn-icon (flex only,
// inside material buttons), .safe-overlay (positioning
// only, aria-hidden zone container over video),
// .editor-table (textarea width; the table itself is
// .result-table material), .preset-version (ellipsis
// only, but it is a p.hint with full hint material) and
// .footer-wordmark/.wordmark/.slogan (header/footer
// chrome inside materialised header/footer, root
// identity only, no per-studio site). The widest
// genuinely unmaterialised text surface was .lede:
// js/pages.js renders el('p',{class:'lede'},...) for
// the home hero introduction and for every studio
// hero's description (inside section.studio-hero
// carrying dataset.studio), yet .lede had only
// typography (size/line-height/measure/text-wrap) plus
// shared hyphens -- bare text in both heroes, while
// its sibling p.hint in the studio hero had long since
// received full material, as had .drop-hint/
// .empty-title/.card-desc in passes 49-51.
//
// The lede now reads as a dimensional per-studio
// plaque from existing tokens only: block margins
// separating it from the heading/tag above and the
// actions/hint below, .7rem/.9rem padding, 1px --bs
// border, a facet gradient at the studio's own --fc
// angle from a 10% --mb tint into --s (10% keeps the
// edge-line plinth >=3:1 against the plaque interior
// in every identity, as in passes 46-51; the studio
// site takes that studio's identity, the home site
// the root identity), the per-studio logical geometry
// radii (--go/--go-se/--gx/--ge via the shared geometry
// list), a white top highlight and a 3px --el plinth.
// No new tokens, colours or classes; no
// transition/animation/transform added (hero motion is
// unchanged).
// RTL: padding is symmetric, margins are block-only,
// geometry radii are logical (border-start/end-*); the
// --fc gradient angle is physical identity geometry
// exactly as on checkbox/range/spin/audio/palette/
// drop-hint/empty-title/card-desc. No physical inline
// offsets, margins or padding (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the plaque; author shadow is removed by the UA in
// forced colours and lede text is forced to CanvasText.
// Print: both heroes print, so the plaque joins the
// print background/shadow reset and the print 1px
// #767676 border list, matching the palette tray
// (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: border-box plaque
// capped by its existing 62ch measure (56ch in the
// home hero-copy) and by the hero content box -- the
// home hero collapses to one column at <=860px and the
// studio-hero text column has min-inline-size:0 --
// text wraps via the shared p overflow-wrap rule; no
// fixed min-width (asserted).
// Contrast (asserted below, 98 numeric pairs: six tool
// studios + root identity x light/dark, computed from
// shipped tokens; lede text on the tint endpoint and
// surface start held to 4.5:1; border-strong on
// tint/surface and on the ground behind the plaque
// (home --bg; studio-hero --ma at its --ha share into
// --s, 16% default where --ha is unset), and the
// edge-line plinth on tint/surface, held to 3:1). The
// plinth is an inset shadow inside the 1px border, so
// its adjacent colour is the plaque interior
// (tint/surface); the boundary against the hero/home
// ground is carried by the --bs border, which is the
// pair held against that ground. Worst text 13.74:1
// (light root text/tint), worst essential UI 3.06:1
// (light video edge/tint).
// Final: 12,880 gz, margin 320 vs the unchanged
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

test('real lede usage: home hero and every studio hero',()=>{
  assert.match(pagesJs,/el\('section',\{class:'hero'\},el\('div',\{class:'hero-copy'\}/);
  assert.match(pagesJs,/el\('p',\{class:'lede'\},t\('home\.lede'\)\)/);
  assert.match(pagesJs,/el\('section',\{class:'studio-hero',dataset:\{studio:studio\.id\}\}/);
  assert.match(pagesJs,/el\('p',\{class:'lede'\},studio\.desc\)/);
  assert.equal((pagesJs.match(/class:'lede'/g)||[]).length,2,
    'two lede render sites (home hero, studio hero)');
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('lede plaque: studio material, geometry radii, plinth',()=>{
  must('.lede','font-size','1.13rem');
  must('.lede','line-height','1.62');
  must('.lede','max-width','62ch');
  must('.lede','hyphens','auto');
  must('.lede','margin','.9rem 0');
  must('.lede','padding','.7rem .9rem');
  must('.lede','border','1px solid var(--bs)');
  must('.lede','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.lede','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Per-studio logical geometry via the shared list.
  must('.lede','border-start-start-radius','var(--go)');
  must('.lede','border-start-end-radius','var(--go-se,var(--go))');
  must('.lede','border-end-end-radius','var(--gx,var(--go))');
  must('.lede','border-end-start-radius','var(--ge,var(--go))');
  // Home measure tightens inside hero-copy, unchanged.
  must('.hero-copy p','max-width','56ch');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.lede')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`lede plaque defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `lede plaque sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.lede','background','Canvas','forced-colors');
  must('.lede','border','1px solid CanvasText','forced-colors');
  // Print: both heroes print, so the plaque resets like
  // the palette tray and keeps a printed border.
  must('.lede','background','none','print');
  must('.lede','box-shadow','none','print');
  must('.lede','border','1px solid #767676','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box plaque in the hero content box,
  // home hero one column when narrow, studio-hero text
  // column allowed to shrink, wrapping text.
  must('*','box-sizing','border-box');
  must('p','overflow-wrap','anywhere');
  must('.hero','grid-template-columns','1fr','max-width:860px');
  must(':is(.studio-hero,.tool-head)>div','min-inline-size','0');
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
const studios=['video','image','audio','caption','document','delivery'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio plaque identity is distinct: --fc, geometry, mat pair',()=>{
  const facets={
    video:'118deg',image:'152deg',audio:'96deg',
    caption:'178deg',document:'132deg',delivery:'64deg',
  };
  for(const s of studios)
    assert.equal(rawToken(studioBlock(s),'--fc'),facets[s],`${s} --fc`);
  for(const name of ['--fc','--mb']){
    const values=studios.map(s=>rawToken(studioBlock(s),name));
    assert.equal(new Set(values).size,studios.length,`${name} not distinct per studio`);
  }
  assert.equal(new Set(studios.map(s=>
    ['--go','--go-se','--gx','--ge']
      .map(n=>rawToken(studioBlock(s),n)).join('/'))).size,
    studios.length,'geometry tuple not distinct per studio');
  assert.equal(new Set(studios.map(s=>
    rawToken(studioBlock(s),'--me')+'/'+
    rawToken(studioBlock(s),'--mb'))).size,studios.length,
    'mat-edge/mat-b pair not distinct per studio');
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

test('numeric contrast: lede text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      // Plaque gradient endpoints: 10% --mb tint start
      // and --s end. Ground behind the plaque: home
      // --bg for root; studio-hero gradient start
      // (--ma at its --ha share, 16% default, into --s)
      // for studios. The plinth is inset inside the
      // border, so it is held against the plaque
      // interior; the border is held against the ground.
      const tint=mix(hx(token(block,'--mb')),.10,surface);
      const ha=rawToken(block,'--ha')
        ?parseFloat(rawToken(block,'--ha'))/100:.16;
      const ground=s==='root'
        ?hx(token(themeBlock,'--bg'))
        :mix(hx(token(block,'--ma')),ha,surface);
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      for(const[name,colour,groundColour,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/ground',hx(token(themeBlock,'--bs')),ground,3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
      ])pairs.push([`${theme} ${s} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,98,'98 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
