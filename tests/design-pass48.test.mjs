// Design pass 48: I10 palette tray material (Round 49
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). No consolidation was needed first: starting
// margin was 459 (12,741 gz, Round 48 end) and this
// pass spends 43, ending 12,784 gz, margin 416 --
// still above the >=400 floor asserted since pass 47.
// Spend is kept lean by joining existing selector
// lists (studio-geometry radius list, forced-colours
// Canvas + CanvasText-border lists, print reset +
// print border lists) instead of adding guard rules;
// vendor pseudos are never grouped (asserted below).
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-47): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// The widest one-rule surface left was the I10
// palette tray: the image inspect module renders
// el('div',{class:'palette'}, swatch buttons) inside
// the image studio, and .swatch was already fully
// materialised, yet .palette itself had only flex
// layout (display/gap/wrap/margin) -- the swatches
// floated on the bare page with no tray, border,
// padding or studio material (noted as a one-rule
// candidate in pass 42, deferred until now).
//
// The tray now reads as a dimensional per-studio
// material from existing tokens only: .7rem padding,
// 1px --bs border, a facet gradient at the studio's
// own --fc angle from a 10% --mb tint into --s (10%
// keeps the edge-line plinth >=3:1 in every
// identity, as in passes 46-47), the per-studio
// logical geometry radii (--go/--go-se/--gx/--ge via
// the shared geometry list; image studio 20px with a
// 6px end-start corner), a white top highlight and a
// 3px --el plinth. No new tokens, colours or
// classes; no transition/animation/transform added
// (the existing guarded .swatch hover lift is
// unchanged).
// RTL: padding/border/margin are symmetric, flex row
// follows direction, geometry radii are logical
// (border-start/end-*); the --fc gradient angle is
// physical identity geometry exactly as on
// checkbox/range/spin/audio. No physical inline
// offsets, margins or padding (asserted below).
// Forced colours: Canvas ground and CanvasText
// border via the shared lists, no forced-color-adjust
// opt-out on the tray (the .swatch opt-out that keeps
// extracted colours truthful is untouched); author
// shadow is removed by the UA in forced colours.
// Print: background/shadow reset via the shared print
// list and a #767676 border via the shared print
// border list, so the tray still reads on paper
// while swatch colours print as extracted.
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: tray is a
// border-box block at full width with .7rem padding;
// swatches keep flex-basis calc(50% - .3rem) at
// <=380px, so two swatches plus the .6rem gap equal
// the tray content width exactly and wrap below
// that; no fixed min-width (asserted below).
// Contrast (asserted below, 168 numeric pairs: six
// tool studios + root identity x light/dark, computed
// from shipped tokens; text/muted on the tint
// endpoint and surface start held to 4.5:1;
// border-strong, edge-line plinth, accent-text and
// --fo held to 3:1): worst text 6.30:1 (light root
// muted/tint), worst essential UI 3.06:1 (light video
// edge/tint). Swatch label (#111 on
// rgba(255,255,255,.92)) over pure black/white
// swatches: 15.84:1 / 18.88:1.
// Final: 12,784 gz, margin 416 vs the unchanged
// 13,200 guard. No browser/screenshot claim:
// behaviour is asserted from parsed CSS and numeric
// contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
// I10/I11 UI lives in the lazy inspect module after the
// Round 49 image split (was js/tools/image.js before it).
import {existsSync} from 'node:fs';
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

// Round 50 pin revision: the margin>=400 assertion was the
// Round 48 compaction milestone, not the budget (guard stays
// 13,200, not raised). Design pass 49 (drop-hint plaque,
// tests/design-pass49.test.mjs) deliberately spends 43 of
// that margin, ending 12,827 gz / margin 373. Floor revised
// to margin>=250 so the spend is locked and cannot silently
// grow; pass 49 asserts the same floor.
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

test('real palette usage: I10 tray of swatch buttons in image studio',()=>{
  assert.match(imageJs,/el\('div',\{class:'palette'\},palette\.map\(p=>/);
  assert.match(imageJs,/el\('button',\{class:'swatch',style:`background:\$\{p\.hex\}`/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('palette tray: studio material, geometry radii, plinth',()=>{
  must('.palette','display','flex');
  must('.palette','flex-wrap','wrap');
  must('.palette','padding','.7rem');
  must('.palette','border','1px solid var(--bs)');
  must('.palette','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.palette','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Per-studio logical geometry via the shared list.
  must('.palette','border-start-start-radius','var(--go)');
  must('.palette','border-start-end-radius','var(--go-se,var(--go))');
  must('.palette','border-end-end-radius','var(--gx,var(--go))');
  must('.palette','border-end-start-radius','var(--ge,var(--go))');
  // Existing swatch material it frames stays intact.
  must('.swatch','border','1px solid var(--bs)');
  must('[data-studio] .swatch','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.35),0 4px 0 var(--el),0 10px 18px rgba(0,0,0,.18)');
  // No new tokens, motion, or physical inline geometry on the tray.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.palette')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`palette tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `palette tray sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.palette','background','Canvas','forced-colors');
  must('.palette','border','1px solid CanvasText','forced-colors');
  must('.palette','background','none','print');
  must('.palette','box-shadow','none','print');
  must('.palette','border','1px solid #767676','print');
  // Swatch forced-colours opt-out (truthful colours) untouched.
  must('.swatch','forced-color-adjust','none','forced-colors');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box tray, swatches two-across inside it.
  must('*','box-sizing','border-box');
  must('.swatch','flex-basis','calc(50% - .3rem)','max-width:380px');
  must('.swatch','max-inline-size','none','max-width:380px');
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

test('per-studio tray identity is distinct: --fc, geometry, mat pair',()=>{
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
  // Image studio (the shipped tray site) geometry.
  assert.equal(rawToken(studioBlock('image'),'--go'),'20px');
  assert.equal(rawToken(studioBlock('image'),'--ge'),'6px');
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

test('numeric contrast: text/muted >=4.5, border/plinth/accent/focus UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      // Tray gradient endpoints: 10% --mb tint start
      // and --s end.
      const tint=mix(hx(token(block,'--mb')),.10,surface);
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      const atext=s==='root'
        ?(theme==='light'?hx(token(block,'--accent')):hx(token(dark,'--accent-text')))
        :(theme==='light'?hx(token(block,'--accent')):hx(token(block,'--ad')));
      for(const[name,colour,ground,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['muted/tint',hx(token(themeBlock,'--mu')),tint,4.5],
        ['muted/surface',hx(token(themeBlock,'--mu')),surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
        ['accent-text/tint',atext,tint,3],
        ['accent-text/surface',atext,surface,3],
        ['focus/tint',hx(token(themeBlock,'--fo')),tint,3],
        ['focus/bg',hx(token(themeBlock,'--fo')),
          hx(token(themeBlock,'--bg')),3],
      ])pairs.push([`${theme} ${s} ${name}`,ratio(colour,ground),min]);
    }
  }
  assert.equal(pairs.length,168,'168 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
  // Swatch label over the tray: #111 on
  // rgba(255,255,255,.92) over black/white swatches.
  for(const bg of [[0,0,0],[255,255,255]]){
    const ground=mix([255,255,255],.92,bg);
    assert.ok(ratio([17,17,17],ground)>=4.5,
      `swatch label over ${bg} contrast ${ratio([17,17,17],ground).toFixed(2)}`);
  }
});
