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
// Design pass 41: page sheet wash. No consolidation was
// needed first: starting margin was 486 gz vs the unchanged
// 13,200 guard and this pass spends 16 gz (measured with
// node zlib gzip-9), ending 12,730 gz, margin 470 (>=300).
// Vendor -webkit-/-moz- pseudos were never grouped
// (asserted below); no selector list here contains one.
//
// Surface audit (JS/HTML class hooks vs CSS class rules, as
// in passes 35-40): only two shipped class hooks had zero
// CSS rules -- .page and .compare-img.after. The latter is
// the clipped "after" canvas in the I11 image comparison
// (js/tools/image.js sets inline clipPath on it); styling
// it would risk distorting the user's own comparison image,
// so it stays deliberately unstyled (asserted below).
// .page is the root wrapper for every route: js/app.js
// route() renders div.page[data-studio] (studio id for
// studio/tool routes, "passport" for the passport route,
// "" otherwise), renders the whole route into it detached,
// then swaps it into <main>. Every hero, tool-head,
// tool-mount (pass 40), passport tray (pass 39), card grid
// and long-form page sits inside it, yet it had zero CSS
// rules -- the one surface carrying each studio's identity
// tokens was itself bare page background.
//
// It now reads as a dimensional per-studio sheet from
// existing tokens only, deliberately one level below the
// tray plates inside it (no third identical plate, no
// double-framing, zero layout change): it joins the
// per-studio geo-radius list (distinct corner geometry in
// all seven identities, asserted below; background and
// inset shadows clip to those corners), and one new rule
// gives it the plate tint as a wash --
// linear-gradient(mat-b 7% into surface, transparent) so
// the studio material is strongest at the top of the page
// and fades to the page background -- plus an edge-line
// top spine (inset 0 3px, as on controls/tool-out) and
// the plate bottom plinth (inset 0 -2px). No padding,
// margin, border, width or min-width is set on .page
// (asserted below), so nothing inside moves at any width
// and the plates inside keep their own frames. No new
// tokens, colours or classes (page is a pre-existing JS
// hook, new only to the CSS class inventory; the
// design-pass20 inventory pin gains that one name).
// No transition/animation/transform added. The wash rule
// sits before the forced-colours/print reset list in the
// file (asserted by position below), so that reset wins
// at equal specificity.
// RTL: logical geo radii, vertical gradient and symmetric
// inset shadows, no physical inline geometry. Forced
// colours + print: joins the existing background:none /
// box-shadow:none @media(forced-colors),print list.
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: no padding/width added,
// inner card grid already minmax(min(260px,100%),1fr) and
// controls already wrap (asserted below).
// Contrast (asserted below, 96 numeric pairs: seven
// studios plus the root identity used by routes whose
// data-studio is "", computed from shipped tokens;
// --el is body-defined from the root mat tokens, so
// the spine/plinth are constant while the mat-b wash and
// geo corners vary per studio; text pairs are checked at
// both gradient ends, wash top and transparent-over-bg):
// worst text 6.68:1 (light caption muted/wash), worst
// essential UI 5.84:1 (light caption edge/wash).
// Final: 12,730 gz, margin 470 vs the unchanged 13,200
// guard. No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const appJs=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
// Round 49: image handler bodies split into lazy per-group modules
// (image-encode/geometry/inspect/compose.js); read them with image.js
// so these pins still cover every handler. Assertions unchanged.
const imageJs=readFileSync(new URL('../js/tools/image.js',import.meta.url),'utf8')
  +['encode','geometry','inspect','compose'].map(g=>readFileSync(
    new URL(`../js/tools/image-${g}.js`,import.meta.url),'utf8')).join('');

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
const pageRules=rules.filter(r=>splitTop(r.selector).includes('.page'));

// Pin update (design pass 46): margin floor 300 -> 250 per
// the Round 47 instruction (guard unchanged at 13,200);
// pass 46 ends at margin 296. See design-pass46 header.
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

test('real .page usage: route root carrying studio identity',()=>{
  assert.match(appJs,/const root=el\('div',\{class:'page',dataset:\{studio:/);
  assert.match(appJs,
    /head==='studio'\?studioArg:tool\?tool\.studio:head==='passport'\?'passport':''/);
  assert.match(appJs,/main\.replaceChildren\(root\)/);
  // The other zero-rule hook stays unstyled on purpose: the
  // I11 comparison canvas is clipped inline, not decorated.
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.match(imageJs,/cb\.style\.clipPath=`inset\(0 0 0 \$\{slider\.value\}%\)`/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
});

test('page sheet material: geo corners, tint wash, spine, plinth',()=>{
  must('.page','border-start-start-radius','var(--go)');
  must('.page','border-start-end-radius','var(--go-se,var(--go))');
  must('.page','border-end-end-radius','var(--gx,var(--go))');
  must('.page','border-end-start-radius','var(--ge,var(--go))');
  must('.page','background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),#0000)');
  must('.page','box-shadow',
    'inset 0 3px 0 var(--el),inset 0 -2px 0 var(--el)');
  // Sheet, not a third tray: no layout-affecting declaration,
  // no token definition, no motion anywhere on .page.
  for(const r of pageRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`page defines token ${prop}`);
      assert.ok(!['padding','margin','margin-block','border','width',
        'min-width','min-inline-size','transition','animation',
        'transform'].includes(prop),`page sets ${prop}`);
    }
});

test('cascade: wash rule precedes forced-colours/print reset',()=>{
  const wash=css.indexOf('.page{background:linear-gradient');
  const reset=css.indexOf('.tool-mount,.page{background:none;box-shadow:none}');
  assert.ok(wash!==-1&&reset!==-1,'wash and reset rules present');
  assert.ok(wash<reset,'reset must come after wash to win at equal specificity');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of pageRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`page uses physical ${bad}`);
  must('.page','background','none','forced-colors');
  must('.page','box-shadow','none','forced-colors');
  must('.page','background','none','print');
  must('.page','box-shadow','none','print');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

test('320px safety: page adds no inset; inner layout already wraps',()=>{
  for(const r of pageRules)
    assert.ok(!('min-width' in r.decls)&&!('width' in r.decls)
      &&!('padding' in r.decls),
      `page fixed inline size or inset: ${r.selector}`);
  must('.card-grid','grid-template-columns',
    'repeat(auto-fill,minmax(min(260px,100%),1fr))');
  must('.controls','flex-wrap','wrap');
});

// --- Token parsing for geometry + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>
  (block.match(new RegExp(name+':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio sheet identity is distinct: mat-b wash + geo corners',()=>{
  const matB=studios.map(s=>rawToken(studioBlock(s),'--mb'));
  assert.equal(new Set(matB).size,studios.length,'--mb not distinct per studio');
  const expected={
    video:['6px','6px','6px','6px'],
    image:['20px','20px','20px','6px'],
    audio:['22px','22px','22px','22px'],
    caption:['4px','4px','4px','4px'],
    document:['4px','20px','4px','4px'],
    delivery:['14px','14px','4px','4px'],
    passport:['18px','6px','18px','6px'],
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

test('numeric contrast: sheet text >=4.5, spine/plinth UI >=3',()=>{
  const pairs=[];
  const identities=[...studios.map(s=>[s,studioBlock(s)]),['root',light]];
  for(const[name,block]of identities){
    for(const[theme,themeBlock,pct]of[['light',light,.30],['dark',dark,.85]]){
      // Wash top (gradient start) and transparent end over bg
      // bound every point of the fade.
      const wash=mix(hx(token(block,'--mb')),.07,hx(token(themeBlock,'--s')));
      const bg=hx(token(themeBlock,'--bg'));
      // --el is defined on body from the root mat tokens.
      const edge=mix(hx(token(light,'--me')),pct,hx(token(light,'--mb')));
      pairs.push([`${theme} ${name} text/wash`,
        ratio(hx(token(themeBlock,'--text')),wash),4.5]);
      pairs.push([`${theme} ${name} muted/wash`,
        ratio(hx(token(themeBlock,'--mu')),wash),4.5]);
      pairs.push([`${theme} ${name} text/bg`,
        ratio(hx(token(themeBlock,'--text')),bg),4.5]);
      pairs.push([`${theme} ${name} muted/bg`,
        ratio(hx(token(themeBlock,'--mu')),bg),4.5]);
      pairs.push([`${theme} ${name} edge/wash`,ratio(edge,wash),3]);
      pairs.push([`${theme} ${name} edge/bg`,ratio(edge,bg),3]);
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
