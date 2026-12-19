// Design pass 51: card-desc plaque material (Round 52
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting margin was 353 (12,847 gz, Round 51
// end) and this pass spends 16, ending 12,863 gz,
// margin 337 -- above the >=250 floor. No consolidation
// was needed. Spend is kept lean by joining existing
// selector lists (studio-geometry radius list,
// forced-colours Canvas + CanvasText-border lists,
// print background/shadow-reset and print border lists)
// and reusing the palette tray's exact gradient/shadow
// strings; vendor pseudos are never grouped (asserted
// below). .card-desc was already in the CSS class
// inventory (design-pass20 pin), so no class-inventory
// or margin pin changes are caused by this pass.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-50): the only zero-rule shipped hooks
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
// .footer-wordmark (weight/spacing in the materialised
// footer). The widest genuinely unmaterialised text
// surface was .card-desc: js/pages.js toolCard() and
// studioCard() render el('p',{class:'card-desc'},desc)
// on every tool card (all 75 tools, home popular cards,
// studio pages, all-tools search, favourites/recent via
// toolCard) and every studio card, yet .card-desc had
// only line-height plus shared hyphens -- bare text
// inside the materialised card, while its sibling
// p.hint (formats/limits line) had long since received
// full material, as had .drop-hint/.empty-title in
// passes 49-50.
//
// The description now reads as a dimensional per-studio
// plaque from existing tokens only: block margins
// separating it from the card title and hint line,
// .6rem/.75rem padding, 1px --bs border, a facet
// gradient at the studio's own --fc angle from a 10%
// --mb tint into --s (10% keeps the edge-line plinth
// >=3:1 in every identity, as in passes 46-50; both
// shipped sites sit inside an article carrying
// dataset.studio, so each card's plaque takes that
// studio's identity), the per-studio logical geometry
// radii (--go/--go-se/--gx/--ge via the shared geometry
// list), a white top highlight and a 3px --el plinth.
// No new tokens, colours or classes; no
// transition/animation/transform added (card hover lift
// is the card's own, unchanged).
// RTL: padding is symmetric, margins are block-only,
// geometry radii are logical (border-start/end-*); the
// --fc gradient angle is physical identity geometry
// exactly as on checkbox/range/spin/audio/palette/
// drop-hint/empty-title. No physical inline offsets,
// margins or padding (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the plaque; author shadow is removed by the UA in
// forced colours and description text is forced to
// CanvasText.
// Print: cards print (break-inside:avoid), so the
// plaque joins the print background/shadow reset and
// the print 1px #767676 border list, matching the
// palette tray (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: border-box plaque in
// the card content box, card grid columns capped by
// minmax(min(260px,100%),1fr), card padding tightens to
// 1rem in a <=340px container, text wraps via the
// shared p overflow-wrap rule; no fixed min-width
// (asserted).
// Contrast (asserted below, 128 numeric pairs: six
// tool studios + passport + root identity x light/dark,
// computed from shipped tokens; description text on
// the tint endpoint and surface start held to 4.5:1;
// border-strong on tint/surface and on the card ground
// (--s with the card's 7% light / 12% dark --mb inset
// tint), and the edge-line plinth on tint/surface/card
// ground, held to 3:1): worst text 13.74:1 (light root
// text/tint), worst essential UI 3.06:1 (light video
// edge/tint).
// Final: 12,863 gz, margin 337 vs the unchanged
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

test('real card-desc usage: every tool and studio card',()=>{
  assert.match(pagesJs,/export function toolCard\(tool\)/);
  assert.match(pagesJs,/el\('article',\{class:'tool-card',dataset:\{studio:tool\.studio\}\}/);
  assert.match(pagesJs,/el\('p',\{class:'card-desc'\},tool\.desc\)/);
  assert.match(pagesJs,/export function studioCard\(studio\)/);
  assert.match(pagesJs,/el\('article',\{class:'studio-card',dataset:\{studio:studio\.id\}\}/);
  assert.match(pagesJs,/el\('p',\{class:'card-desc'\},studio\.desc\)/);
  assert.equal((pagesJs.match(/class:'card-desc'/g)||[]).length,2,
    'two card-desc render sites (toolCard, studioCard)');
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('card-desc plaque: studio material, geometry radii, plinth',()=>{
  must('.card-desc','line-height','1.58');
  must('.card-desc','hyphens','auto');
  must('.card-desc','margin','.55rem 0 .7rem');
  must('.card-desc','padding','.6rem .75rem');
  must('.card-desc','border','1px solid var(--bs)');
  must('.card-desc','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.card-desc','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Per-studio logical geometry via the shared list.
  must('.card-desc','border-start-start-radius','var(--go)');
  must('.card-desc','border-start-end-radius','var(--go-se,var(--go))');
  must('.card-desc','border-end-end-radius','var(--gx,var(--go))');
  must('.card-desc','border-end-start-radius','var(--ge,var(--go))');
  // Sibling hint material it now matches stays intact.
  must('.hint','font-size','.9rem');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.card-desc')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`card-desc plaque defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `card-desc plaque sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.card-desc','background','Canvas','forced-colors');
  must('.card-desc','border','1px solid CanvasText','forced-colors');
  // Print: cards print, so the plaque resets like the
  // palette tray and keeps a printed border.
  must('.tool-card','break-inside','avoid','print');
  must('.card-desc','background','none','print');
  must('.card-desc','box-shadow','none','print');
  must('.card-desc','border','1px solid #767676','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box plaque in the card content box,
  // grid column capped at container width, tighter card
  // padding in narrow containers, wrapping text.
  must('*','box-sizing','border-box');
  must('p','overflow-wrap','anywhere');
  must('.card-grid','grid-template-columns',
    'repeat(auto-fill,minmax(min(260px,100%),1fr))');
  must('.tool-card','padding','1rem','max-width:340px');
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

test('numeric contrast: description text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      // Plaque gradient endpoints: 10% --mb tint start
      // and --s end. Card ground behind the plaque: --s
      // with the card's inset --mb tint (7% light, 12%
      // dark, from the card box-shadow).
      const tint=mix(hx(token(block,'--mb')),.10,surface);
      const cardGround=mix(hx(token(block,'--mb')),
        theme==='dark'?.12:.07,surface);
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      for(const[name,colour,groundColour,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/cardGround',hx(token(themeBlock,'--bs')),cardGround,3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
        ['edge/cardGround',edge,cardGround,3],
      ])pairs.push([`${theme} ${s} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,128,'128 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
