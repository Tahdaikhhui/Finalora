// Round 48 pin revision: rendering-identical CSS compaction
// (internal token renames --surface/--mat-*/--edge-line etc. to
// short forms, var(--x)NN% colour-mix spacing, root --geo/--ir/
// --grain/--pitch defaults replacing fallback chains, dead
// declarations removed, keyframe/view-transition names shortened,
// attribute values unquoted, identical-specificity :is() factoring,
// cascade-checked forced/print block merges) plus design pass 47
// audio-player shell. Exact selector/token/value pins below are
// updated to the renamed/factored equivalents; behaviour, contrast
// and budget assertions are unchanged in force. See
// tests/design-pass47.test.mjs for the compaction ledger.
// Design pass 42: tool-card header rail. No consolidation
// was needed first: starting margin was 470 gz vs the
// unchanged 13,200 guard and this pass spends 26 gz
// (measured with node zlib gzip-9), ending 12,756 gz,
// margin 444 (>=250). Vendor -webkit-/-moz- pseudos were
// never grouped (asserted below); no selector list here
// contains one. No pin updates were needed: .tool-card-top
// was already in the design-pass20 class inventory, and
// the forced/print reset insertion point preserves the
// design-pass41 exact reset substring.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-41): the only zero-rule shipped hooks
// remain .compare-img.after (the clipped I11 comparison
// canvas, deliberately unstyled so the user's own image
// is never decorated) and .meta (markup inside the
// exported delivery-report HTML string, styled by that
// document's own inline <style>, not an app surface);
// both asserted below. Among one-rule surfaces (.palette
// and .editor-table are single-studio, .safe-overlay
// sits over the user's video, .preset-version/.brand/
// .footer-wordmark are root-identity chrome), the widest
// per-studio surface was .tool-card-top: the header row
// of every tool card, built once in js/pages.js toolCard()
// inside article.tool-card[data-studio=tool.studio] and
// reused for popular, studio, search, favourites, recent
// and related-tools grids -- all six studios, mixed grids
// included, each card carrying its own studio tokens.
// Its only rule was the shared flex row; the tool-id pill
// and favourite star floated on flat card surface.
//
// It now reads as a dimensional per-studio header rail
// from existing tokens only, on four identity axes that
// are each distinct across the six tool studios
// (asserted below): it joins the per-studio geo-radius
// list (distinct corner geometry), and one new rule
// layers the studio grain (repeating-linear-gradient at
// var(--gr) with var(--pt) spacing, accent 5% --
// the dropzone/empty-state material language) over the
// tray wash (mat-b 7% into surface fading to surface),
// with the tray top highlight and edge-line bottom
// plinth. No padding, margin, border, width or
// min-width is set on .tool-card-top (asserted below):
// the rail spans the card content width, the pill stays
// aligned with the title below it, the star keeps its
// 44px target, and nothing moves at any width. No new
// tokens, colours or classes. No transition/animation/
// transform added. The rail rule sits before the
// forced-colours/print reset list in the file (asserted
// by position below), so that reset wins at equal
// specificity.
// RTL: logical geo radii, vertical wash gradient and
// symmetric inset shadows, no physical inline geometry;
// the grain angle is a non-directional material texture,
// unflipped exactly as on .dropzone/.empty-state.
// Forced colours + print: joins the existing
// background:none / box-shadow:none
// @media(forced-colors),print list (the star is already
// display:none in print, the pill already Canvas in
// forced colours; asserted below). Reduced motion:
// nothing to guard (no motion added; global guards and
// the guarded card tilt asserted). 320px: no inset or
// fixed size added, card grid already
// minmax(min(260px,100%),1fr) and the star target is
// already 44px (asserted below).
// Contrast (asserted below, 96 numeric pairs: six tool
// studios x light/dark, computed from shipped tokens;
// --el is body-defined from the root mat tokens,
// so the plinth is constant while grain, wash and geo
// corners vary per studio; rail backgrounds are checked
// at the wash top, on a grain line over the wash top,
// and at the surface fade; the star glyph is held to
// the 4.5 text floor, including its pressed
// warn-14%-over-rail composite): worst text 4.52:1
// (light caption star/pressed), worst essential UI
// 5.01:1 (light audio pill-ring/grain-wash).
// Final: 12,756 gz, margin 444 vs the unchanged 13,200
// guard. No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
// Round 56 pin update: favorites/recent toolCard grids moved to
// lazy pages-secondary.js; read it with pages.js (total unchanged).
const pagesJs=readFileSync(new URL('../js/pages.js',import.meta.url),'utf8')
  +readFileSync(new URL('../js/pages-secondary.js',import.meta.url),'utf8');
const appJs=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
// Round 49: image handler bodies split into lazy per-group modules
// (image-encode/geometry/inspect/compose.js); read them with image.js
// so these pins still cover every handler. Assertions unchanged.
const imageJs=readFileSync(new URL('../js/tools/image.js',import.meta.url),'utf8')
  +['encode','geometry','inspect','compose'].map(g=>readFileSync(
    new URL(`../js/tools/image-${g}.js`,import.meta.url),'utf8')).join('');
const deliveryJs=readFileSync(new URL('../js/tools/delivery.js',import.meta.url),'utf8');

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
const railRules=rules.filter(r=>splitTop(r.selector).includes('.tool-card-top'));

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

test('real .tool-card-top usage: header row of every tool card',()=>{
  assert.match(pagesJs,
    /el\('article',\{class:'tool-card',dataset:\{studio:tool\.studio\}\},\s*\n?\s*el\('div',\{class:'tool-card-top'\},el\('span',\{class:'tool-id'\},tool\.id\),star\)/);
  // Reused across popular/studio/search/favourites/recent
  // grids in pages.js and the related-tools grid in app.js.
  assert.ok((pagesJs.match(/toolCard/g)||[]).length>=6,'toolCard grid reuse');
  assert.match(appJs,/related\.map\(pages\.toolCard\)/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('header rail material: geo corners, grain, wash, highlight, plinth',()=>{
  must('.tool-card-top','display','flex');
  must('.tool-card-top','justify-content','space-between');
  must('.tool-card-top','border-start-start-radius','var(--go)');
  must('.tool-card-top','border-start-end-radius','var(--go-se,var(--go))');
  must('.tool-card-top','border-end-end-radius','var(--gx,var(--go))');
  must('.tool-card-top','border-end-start-radius','var(--ge,var(--go))');
  // Pin updated in design pass 57 (Round 58 compaction):
  // repeating-gradient double-position stops rewritten
  // A 0 X,B X Y -> A X,B 0 Y (gradient stop fixup clamps
  // B to X; rendering identical, asserted in pass 57).
  must('.tool-card-top','background',
    'repeating-linear-gradient(var(--gr),color-mix(in srgb,var(--accent)5%,#0000)1px,#0000 0 var(--pt)),linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.tool-card-top','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  // Rail, not a layout change: no layout-affecting
  // declaration, no token definition, no motion.
  for(const r of railRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`rail defines token ${prop}`);
      assert.ok(!['padding','margin','margin-block','border','width',
        'min-width','min-inline-size','transition','animation',
        'transform'].includes(prop),`rail sets ${prop}`);
    }
});

test('cascade: rail rule precedes forced-colours/print reset',()=>{
  // Design pass 44 pin update (unavoidable, documented there):
  // .btn.ghost joined the rail rule's selector list; the rail
  // declarations and cascade position are unchanged.
  const rail=css.indexOf('.tool-card-top,.btn.ghost{background:repeating-linear-gradient');
  const reset=css.indexOf('.tool-card-top,.tool-mount,.page{background:none;box-shadow:none}');
  assert.ok(rail!==-1&&reset!==-1,'rail and reset rules present');
  assert.ok(rail<reset,'reset must come after rail to win at equal specificity');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of railRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`rail uses physical ${bad}`);
  must('.tool-card-top','background','none','forced-colors');
  must('.tool-card-top','box-shadow','none','forced-colors');
  must('.tool-card-top','background','none','print');
  must('.tool-card-top','box-shadow','none','print');
  must('.fav-btn','display','none!important','print');
  must('.tool-id','background','Canvas','forced-colors');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

test('320px safety: rail adds no inset; grid and star target already fit',()=>{
  for(const r of railRules)
    assert.ok(!('min-width' in r.decls)&&!('width' in r.decls)
      &&!('padding' in r.decls),
      `rail fixed inline size or inset: ${r.selector}`);
  must('.card-grid','grid-template-columns',
    'repeat(auto-fill,minmax(min(260px,100%),1fr))');
  must('.fav-btn','min-width','44px');
  must('.fav-btn','min-height','44px');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>
  (block.match(new RegExp(name+':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio rail identity is distinct: mat-b, grain, pitch, geo',()=>{
  for(const name of ['--mb','--gr','--pt']){
    const values=studios.map(s=>rawToken(studioBlock(s),name));
    assert.equal(new Set(values).size,studios.length,`${name} not distinct per studio`);
  }
  const expected={
    video:['6px','6px','6px','6px'],
    image:['20px','20px','20px','6px'],
    audio:['22px','22px','22px','22px'],
    caption:['4px','4px','4px','4px'],
    document:['4px','20px','4px','4px'],
    delivery:['14px','14px','4px','4px'],
  };
  const seen=new Set();
  for(const s of studios){
    const geo=['--go-ss','--go-se','--gx','--ge']
      .map(n=>rawToken(studioBlock(s),n));
    assert.deepEqual(geo,expected[s],`${s} resolved geo corners`);
    seen.add(geo.join('/'));
  }
  assert.equal(seen.size,studios.length,'geo corners not distinct per studio');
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

test('numeric contrast: rail text >=4.5, ring/plinth UI >=3',()=>{
  const pairs=[];
  for(const s of studios){
    const block=studioBlock(s);
    for(const[theme,themeBlock,pct]of[['light',light,.30],['dark',dark,.85]]){
      const surface=hx(token(themeBlock,'--s'));
      const wash=mix(hx(token(block,'--mb')),.07,surface);
      const accent=hx(token(block,'--accent'));
      // Grain line (accent 5%) over the wash top bounds the
      // darkest rail point behind the star and pill ring.
      const grain=mix(accent,.05,wash);
      // --el is defined on body from the root mat tokens.
      const edge=mix(hx(token(light,'--me')),pct,hx(token(light,'--mb')));
      const warn=hx(token(themeBlock,'--warn'));
      // --accent-text: studio accent in light, --ad in dark.
      const atext=theme==='light'?accent:hx(token(block,'--ad'));
      const pill=mix(accent,.12,surface);
      const pressed=mix(warn,.14,grain);
      pairs.push([`${theme} ${s} star/grain-wash`,ratio(warn,grain),4.5]);
      pairs.push([`${theme} ${s} star/wash`,ratio(warn,wash),4.5]);
      pairs.push([`${theme} ${s} star/pressed`,ratio(warn,pressed),4.5]);
      pairs.push([`${theme} ${s} tool-id/pill`,ratio(atext,pill),4.5]);
      pairs.push([`${theme} ${s} text/grain-wash`,ratio(hx(token(themeBlock,'--text')),grain),4.5]);
      pairs.push([`${theme} ${s} pill-ring/grain-wash`,ratio(atext,grain),3]);
      pairs.push([`${theme} ${s} plinth/grain-wash`,ratio(edge,grain),3]);
      pairs.push([`${theme} ${s} plinth/surface`,ratio(edge,surface),3]);
    }
  }
  assert.equal(pairs.length,96,'96 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
