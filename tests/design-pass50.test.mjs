// Design pass 50: empty-title plaque material (Round 51
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting margin was 373 (12,827 gz, Round 50
// end) and this pass spends 20, ending 12,847 gz,
// margin 353 -- above the >=250 floor locked in pass 49.
// Spend is kept lean by joining existing selector lists
// (studio-geometry radius list, forced-colours Canvas +
// CanvasText-border lists, print background/shadow-reset
// and print border lists) and reusing the palette tray's
// exact gradient/shadow strings; vendor pseudos are
// never grouped (asserted below).
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-49): the only zero-rule shipped hooks
// remain .compare-img.after (clipped comparison canvas,
// deliberately unstyled) and .meta (exported-report HTML
// string, styled by that document's inline <style>);
// both asserted below. One-rule surfaces left include
// .btn.small/.btn.big (size only, but they inherit the
// full dimensional .btn material), .btn-icon (flex only,
// inside material buttons), .safe-overlay (positioning
// only, aria-hidden zone container over video),
// .editor-table (textarea width; the table itself is
// .result-table material) and .empty-title. The widest
// genuinely unmaterialised text surface was
// .empty-title: js/ui.js emptyState() renders
// el('p',{class:'empty-title'},title) at 9 shipped call
// sites (search/workspace/passport/favourites/recent/
// command/tool-load/router-error states), yet
// .empty-title had a single typography-only rule
// (weight/size/margin) -- bare text inside the
// materialised .empty-state well, while its sibling
// p.hint (the message) had long since received full
// material, as had .drop-hint in pass 49.
//
// The title now reads as a dimensional per-studio
// plaque from existing tokens only: fit-content width
// capped at the well's content box, block-end margin
// separating it from the hint, .45rem/.75rem padding,
// 1px --bs border, a facet gradient at the studio's
// own --fc angle from a 10% --mb tint into --s (10%
// keeps the edge-line plinth >=3:1 in every identity,
// as in passes 46-49; root identity covers the
// non-studio states, passport identity its two), the
// per-studio logical geometry radii (--go/--go-se/
// --gx/--ge via the shared geometry list), a white top
// highlight and a 3px --el plinth -- which turns --err
// inside .empty-state.error-state, so the error title
// carries the error plinth with no extra rule. No new
// tokens, colours or classes; no
// transition/animation/transform added.
// RTL: padding is symmetric, margin is block-only,
// geometry radii are logical (border-start/end-*); the
// --fc gradient angle is physical identity geometry
// exactly as on checkbox/range/spin/audio/palette/
// drop-hint. No physical inline offsets, margins or
// padding (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the plaque; author shadow is removed by the UA in
// forced colours and title text is forced to CanvasText.
// Print: empty states print (break-inside:avoid), so
// the plaque joins the print background/shadow reset
// and the print 1px #767676 border list, matching the
// palette tray (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: border-box plaque at
// fit-content capped by max-inline-size:100% of the
// empty-state content box (well inline padding 1.1rem
// at <=380px), text wraps via the shared p
// overflow-wrap rule; no fixed min-width (asserted).
// Contrast (asserted below, 160 numeric pairs: six
// tool studios + passport + root identity x light/dark,
// computed from shipped tokens; title text on the tint
// endpoint and surface start held to 4.5:1;
// border-strong on tint/surface, on the empty-state 4%
// accent grain ground and on the error-state 8% --err
// ground, the edge-line plinth, and the --err error
// plinth on tint/error ground held to 3:1): worst text
// 13.74:1 (light root text/tint), worst essential UI
// 3.06:1 (light video edge/tint).
// Final: 12,847 gz, margin 353 vs the unchanged
// 13,200 guard. No browser/screenshot claim:
// behaviour is asserted from parsed CSS and numeric
// contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const uiJs=read('../js/ui.js');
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

test('real empty-title usage: emptyState title at shipped call sites',()=>{
  assert.match(uiJs,/export function emptyState\(title,message,\.\.\.actions\)/);
  assert.match(uiJs,/el\('div',\{class:'empty-state'\},el\('p',\{class:'empty-title'\},title\)/);
  assert.match(uiJs,/message\?el\('p',\{class:'hint'\},message\)/);
  // Round 56 pin update: emptyState sites also in the lazy
  // secondary/command chunks (same call sites, moved).
  const sites=(pagesJs.match(/emptyState\(/g)||[]).length
    +(appJs.match(/emptyState\(/g)||[]).length
    +(read('../js/pages-secondary.js').match(/emptyState\(/g)||[]).length
    +(read('../js/command-center.js').match(/emptyState\(/g)||[]).length;
  assert.ok(sites>=9,`expected >=9 emptyState call sites, got ${sites}`);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('empty-title plaque: studio material, geometry radii, plinth',()=>{
  must('.empty-title','font-weight','750');
  must('.empty-title','font-size','1.05rem');
  must('.empty-title','width','fit-content');
  must('.empty-title','max-inline-size','100%');
  must('.empty-title','margin','0 0 .65rem');
  must('.empty-title','padding','.45rem .75rem');
  must('.empty-title','border','1px solid var(--bs)');
  must('.empty-title','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.empty-title','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Per-studio logical geometry via the shared list.
  must('.empty-title','border-start-start-radius','var(--go)');
  must('.empty-title','border-start-end-radius','var(--go-se,var(--go))');
  must('.empty-title','border-end-end-radius','var(--gx,var(--go))');
  must('.empty-title','border-end-start-radius','var(--ge,var(--go))');
  // Error well recolours the plinth token the plaque uses.
  must('.empty-state.error-state','--el','var(--err)');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.empty-title')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`empty-title plaque defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `empty-title plaque sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.empty-title','background','Canvas','forced-colors');
  must('.empty-title','border','1px solid CanvasText','forced-colors');
  // Print: empty states print, so the plaque resets like
  // the palette tray and keeps a printed border.
  must('.empty-state','break-inside','avoid','print');
  must('.empty-title','background','none','print');
  must('.empty-title','box-shadow','none','print');
  must('.empty-title','border','1px solid #767676','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box plaque capped to the empty-state
  // content box, wrapping text, tighter well padding.
  must('*','box-sizing','border-box');
  must('p','overflow-wrap','anywhere');
  must('.empty-state','padding','1.1rem','max-width:380px');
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
const studios=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio plaque identity is distinct: --fc, geometry, mat pair',()=>{
  const facets={
    video:'118deg',image:'152deg',audio:'96deg',
    caption:'178deg',document:'132deg',delivery:'64deg',
    passport:'145deg',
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

test('numeric contrast: title text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      // Plaque gradient endpoints: 10% --mb tint start
      // and --s end. Empty-state ground behind the
      // plaque: --s with 4% --accent grain; error-state
      // ground: 8% --err over --s.
      const tint=mix(hx(token(block,'--mb')),.10,surface);
      const ground=mix(hx(token(block,'--accent')),.04,surface);
      const errGround=mix(hx(token(themeBlock,'--err')),.08,surface);
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      for(const[name,colour,groundColour,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/ground',hx(token(themeBlock,'--bs')),ground,3],
        ['border/errGround',hx(token(themeBlock,'--bs')),errGround,3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
        ['errPlinth/tint',hx(token(themeBlock,'--err')),tint,3],
        ['errPlinth/errGround',hx(token(themeBlock,'--err')),errGround,3],
      ])pairs.push([`${theme} ${s} ${name}`,ratio(colour,groundColour),min]);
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
