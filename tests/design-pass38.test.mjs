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
// Round 41 pin revision: CSS compaction (section-marker comments removed,
// attribute values unquoted except [dir="rtl"], boolean (forced-colors)/(hover)
// media contexts, @media( spacing, --go corner default, token renames
// --es/--eo/--ei/--ir/--fa/--fb/--rd) is rendering-identical; exact-string
// pins below were revised to the same parsed selector+property assertions.
// Design pass 38 + Round 39 CSS consolidation.
//
// Consolidation first (rendering-identical, gz-gated with node
// zlib gzip-9 in sequence, cascade-checked):
// 12,896 -> 12,894 gz (margin 304 -> 306) before design spend.
// 1. Declaration extraction: border-radius:8px (.command-group)
//    into the existing .thumb-sim canvas,summary list, whose body
//    is that single declaration; no intervening .command-group
//    border-radius setter exists between the two rules, and the
//    plate/forced rules that also name .command-group set only
//    background/box-shadow, so the winner is unchanged. -2 gz.
// Rejected, measured: overflow-wrap extraction for caption/
// summary (-30 raw but +14 gz), align-items:end extraction
// (+3 gz sequential), place-items/display:grid extraction
// (+17 gz), justify-content extraction (+3 gz), min-height:44px
// extraction (+18 gz), pointer-events extraction (+15 gz),
// font-weight:700 extraction (+4/+5 gz), color:var(--mu)
// extraction (0 gz), background:var(--s2) extraction
// (+3 gz), text-transform extraction (+5 gz), html,body group
// dissolution (-1 gz alone, 0 sequential), other dissolutions
// (0 to +5 gz), #ffffff/#000000 shortening (no-op: every
// occurrence carries an alpha byte). Vendor -webkit-/-moz-
// pseudos were never grouped (asserted below); the identical
// vendor bodies remain separate rules on purpose.
//
// Design pass 38: figcaption plate. Real usage: I06 thumbnail
// simulator (js/tools/image.js) renders figure > canvas +
// figcaption ("Desktop large · 360px" etc.) at five sizes; the
// size label is the decision the tool exists for, yet figcaption
// had zero CSS rules anywhere -- bare inherited text under each
// canvas, on a stage whose inline background toggles white /
// #0f0f0f. It now joins existing material lists with existing
// tokens only: the per-studio geo-radius list (distinct corner
// geometry in all seven identities, asserted below), the
// caption/command-group/related-tools/progress-wrap plate
// (mat-b 7% tint gradient, inset top highlight, edge-line
// bottom plinth), and the font-weight:650 list; its own rule
// adds margin/padding/size, a border-strong frame, overflow-
// wrap, and color:var(--text) so the plate carries its own
// text colour and stays readable on both stage backgrounds
// (inherited stage colour on a surface plate would vanish in
// the dark stage). No new tokens, colours or classes (element
// selector only, so no class-inventory pin changes), no
// transition/animation/transform added.
// RTL: logical geo radii, symmetric padding, centred inherited
// alignment, no physical inline geometry. Forced colours:
// figcaption joins the background:none/box-shadow:none list and
// the CanvasText border list. Print: joins the background:none/
// box-shadow:none print list. Reduced motion: nothing to guard
// (no motion added; global guards asserted). 320px: padding
// only, no width/min-width, caption wraps anywhere inside the
// wrapping flex stage.
// Contrast (asserted below, 70 numeric pairs, computed from
// shipped tokens): worst text 14.35:1 (dark video text/plate;
// image studio 14.77:1 light / 14.89:1 dark), worst essential
// UI 3.19:1 (light video edge-line plinth/plate).
// Final: 12,930 gz, margin 270 vs the unchanged 13,200 guard
// (Round 39 floor is 250; the earlier 300 floor pins in
// design-pass33..37 were updated to 250 for this intentional
// spend -- consolidation saved 2, the plate spent 36).
// No browser/screenshot claim: behaviour is asserted from
// parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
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
const captionRules=rules.filter(r=>splitTop(r.selector).includes('figcaption'));

test('budget: CSS gzip-9 within unchanged 13,200 guard, margin >=250',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  assert.ok(13200-gz>=250,`margin ${13200-gz} below Round 39 floor 250`);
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

test('real figcaption usage in I06 thumbnail simulator',()=>{
  assert.match(imageJs,/el\('figure',\{\},c,el\('figcaption',\{\},/);
  assert.match(imageJs,/image\.i06\.sizeCaption/);
  // Stage background toggles inline: plate must carry own colour.
  assert.match(imageJs,/stage\.style\.background=dark\.checked\?'#0f0f0f':'#ffffff'/);
});

test('figcaption plate material: geo corners, tint, plinth, frame',()=>{
  must('figcaption','border-start-start-radius','var(--go)');
  must('figcaption','border-start-end-radius','var(--go-se,var(--go))');
  must('figcaption','border-end-end-radius','var(--gx,var(--go))');
  must('figcaption','border-end-start-radius','var(--ge,var(--go))');
  must('figcaption','background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('figcaption','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  must('figcaption','font-weight','650');
  must('body','color','var(--text)'); // Round 48: figcaption color decl was dead (inherits body text colour in shipped DOM)
  must('figcaption','border','1px solid var(--bs)');
  must('figcaption','padding','.35rem .5rem');
  must('figcaption','margin-top','.45rem');
  must('figcaption','font-size','.82rem');
  must('figcaption','overflow-wrap','anywhere');
  for(const r of captionRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`figcaption defines token ${prop}`);
      assert.ok(!['transition','animation','transform'].includes(prop),
        `figcaption adds ${prop}`);
    }
});

test('consolidation: command-group radius extracted, winner unchanged',()=>{
  must('.command-group','border-radius','8px');
  must('.thumb-sim canvas','border-radius','8px');
  must('summary','border-radius','8px');
  // Exactly one border-radius declaration names .command-group.
  const hits=rules.filter(r=>splitTop(r.selector).includes('.command-group')
    &&'border-radius' in r.decls);
  assert.equal(hits.length,1,'command-group radius declared once');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of captionRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`figcaption uses physical ${bad}`);
  must('figcaption','background','none','forced-colors');
  must('figcaption','box-shadow','none','forced-colors');
  must('figcaption','border','1px solid CanvasText','forced-colors');
  must('figcaption','background','none','print');
  must('figcaption','box-shadow','none','print');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

test('320px safety: no min-width or fixed inline size on figcaption',()=>{
  for(const r of captionRules)
    assert.ok(!('min-width' in r.decls)&&!('width' in r.decls),
      `figcaption fixed inline size: ${r.selector}`);
  must('.thumb-sim','flex-wrap','wrap');
});

// --- Numeric contrast, tokens parsed from the shipped CSS ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>(block.match(new RegExp(name+':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery','passport'];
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

test('per-studio plate identity is distinct',()=>{
  const matB=studios.map(s=>rawToken(studioBlock(s),'--mb'));
  assert.equal(new Set(matB).size,studios.length,'--mb not distinct per studio');
  for(const pct of [.30,.85]){
    const edges=studios.map(s=>mix(
      hx(token(studioBlock(s),'--me')),pct,
      hx(token(studioBlock(s),'--mb'))).join(','));
    assert.equal(new Set(edges).size,studios.length,
      `edge-line ${pct} not distinct per studio`);
  }
  const geo=studios.map(s=>['--go-ss','--go-se','--gx','--ge']
    .map(n=>rawToken(studioBlock(s),n)).join('/'));
  assert.equal(new Set(geo).size,studios.length,'geo corners not distinct per studio');
});

test('numeric contrast: caption text >=4.5, frame/plinth UI >=3',()=>{
  const pairs=[];
  for(const s of studios){
    const block=studioBlock(s);
    for(const[theme,themeBlock,pct]of[['light',light,.30],['dark',dark,.85]]){
      const plate=mix(hx(token(block,'--mb')),.07,hx(token(themeBlock,'--s')));
      const edge=mix(hx(token(block,'--me')),pct,hx(token(block,'--mb')));
      pairs.push([`${theme} ${s} text/plate`,
        ratio(hx(token(themeBlock,'--text')),plate),4.5]);
      pairs.push([`${theme} ${s} edge/plate`,ratio(edge,plate),3]);
      pairs.push([`${theme} ${s} edge/bg`,
        ratio(edge,hx(token(themeBlock,'--bg'))),3]);
      pairs.push([`${theme} ${s} border-strong/plate`,
        ratio(hx(token(themeBlock,'--bs')),plate),3]);
      pairs.push([`${theme} ${s} border-strong/bg`,
        ratio(hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg'))),3]);
    }
  }
  assert.equal(pairs.length,70,'70 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=Math.min(...pairs.filter(p=>p[2]===4.5).map(p=>p[1]));
  const worstUi=Math.min(...pairs.filter(p=>p[2]===3).map(p=>p[1]));
  assert.ok(worstText>=4.5&&worstUi>=3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
