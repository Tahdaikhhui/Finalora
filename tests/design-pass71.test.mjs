// Design pass 71: reduced-motion neutralisers actually
// neutralise (Round 76 worker, local only). Guard
// unchanged: 13,200 gz (node zlib gzip-9). Start
// verified: 62,786 bytes raw / 12,948 gz / margin 252.
// Spend 25 raw / 2 gz, ending 62,811 / 12,950 /
// margin 250 -- inside guard, at the >=250 floor; no
// budget raise, no new colour/class/token/value/motion.
// One exact-string pin elsewhere encodes the old OS
// value and is updated with this pass (stronger, not
// weakened): design-pass69 .btn:active transform.
//
// Audit: two reduced-motion paths, both broken for the
// dock/hero spatial transforms.
// 1. In-app toggle (html.reduce-motion, Settings
//    checkbox + persisted pref + inline boot script):
//    the class neutraliser list -- hero-scene/layer/
//    passport, dock-icon/label, dock-item states,
//    hero-art hover layers -- had been merged into the
//    card focus-within ring rule, so it set border-
//    colour/box-shadow instead of transform:none. With
//    transitions killed by the global guard, hovering
//    or focusing a dock item still jumped it -5px,
//    rotated its icon in 3D, lifted its label, and the
//    hero layers kept their base rotateX/rotateY/
//    translateZ tilt and hover deepening -- instant
//    spatial jumps for exactly the users who opted out
//    of motion, plus an unintended accent ring painted
//    on hero/dock parts. (JS pointer tilt already
//    checks the class; CSS hover transforms did not.)
// 2. OS prefers-reduced-motion:reduce: the transform:
//    none list member .dock-icon (specificity 0,1,0)
//    lost to the later ungated .dock-item:is(:hover,
//    :focus-visible) .dock-icon 3D rotate (0,3,0), so
//    the icon still rotated on hover/focus. Every
//    other member already won on specificity/order or
//    no-preference gating; the icon was the leak.
//
// Fix, smallest form: split the merged rule so the
// class list gets {transform:none} and the card
// focus-within ring keeps its exact declarations
// alone; make the OS list transform:none!important
// (a kill-switch, matching its transition/animation
// !important neighbours). The class selector's
// specificity is (0,3,1) -- html + .reduce-motion +
// the :is() maximum (.dock-item:is(...) = 0,2,0) --
// which beats every transform it neutralises: dock
// lift/active (0,2,0), dock icon/label and hero-art
// hover layers (0,3,0), hero base tilts (0,1,0).
// Focus stays visible without motion: dock tint,
// inset focus rings and the card ring are untouched.
//
// Contrast (numeric below, both themes, root + all
// seven named studios): dock label --text on the
// focus tint (accent 8% on --s), worst dark passport
// 14.36:1; dock focus outline --fo on that tint,
// worst light caption 5.69:1; retained card ring
// border --accent-text on --bg, worst light audio
// 5.59:1, and on --s 6.03:1. All clear 4.5:1 text /
// 3:1 non-text.
//
// Guards: no geometry added (transform only; 320px
// dock sizing and body overflow-x:clip stand); no
// physical properties (RTL unchanged); forced colours
// keep Highlight outlines; print still hides dock and
// hero-art; both global transition/animation kill-
// switches stand. Limitation: parsed CSS, construction
// sites and numeric contrast only -- no browser or
// screenshot claim; the OS !important also flattens
// the skeleton sheen/dialog members exactly as the
// pre-existing transform:none already did.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const pages=readFileSync(new URL('../js/pages.js',import.meta.url),'utf8');
const secondary=readFileSync(
  new URL('../js/pages-secondary.js',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');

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

test('real usage: dock, hero art, reduce-motion toggle paths',()=>{
  // Dock items are real anchors with icon + label spans.
  assert.match(app,/el\('span',\{class:'dock-icon','aria-hidden':'true'\}\)/);
  assert.match(app,/el\('a',\{class:'dock-item',href,/);
  assert.match(app,/el\('span',\{class:'dock-label'\},short\)/);
  // Hero scene/layers/passport are constructed decorative art.
  assert.match(pages,/el\('div',\{class:'hero-art','aria-hidden':'true'\}/);
  assert.match(pages,/el\('div',\{class:'hero-scene'\}/);
  assert.match(pages,/class:'hero-layer layer-'\+id/);
  assert.match(pages,/el\('div',\{class:'hero-passport'/);
  // In-app toggle: Settings checkbox, app pref apply,
  // and the inline boot script all drive the class.
  assert.match(secondary,
    /classList\.toggle\('reduce-motion',motion\.checked\)/);
  assert.match(app,
    /classList\.toggle\('reduce-motion',!!prefs\.settings\.reduceMotion\)/);
  assert.match(index,/s\.reduceMotion\)document\.documentElement\.classList\.add\("reduce-motion"\)/);
  // JS tilt already honoured the class; CSS hover did not.
  assert.match(pages,
    /classList\.contains\('reduce-motion'\)\)return;/);
});

test('class neutraliser split from card ring; OS list is a kill-switch',()=>{
  const classSel='html.reduce-motion :is(.hero-scene,.hero-layer,'
    +'.hero-passport,.dock-icon,.dock-label,'
    +'.dock-item:is(:hover,:focus-visible,:active),'
    +'.hero-art:hover .hero-layer,.hero-art:hover .hero-passport)';
  const split=classSel+'{transform:none}'
    +':is(.tool-card,.studio-card):focus-within'
    +'{border-color:var(--accent-text);box-shadow:0 0 0 2px '
    +'color-mix(in srgb,var(--accent-text)45%,#0000),var(--sh)}';
  assert.equal(css.split(split).length-1,1,'split rule occurs once');
  // The merged form (ring declarations on the motion
  // list) is gone.
  assert.ok(!css.includes(classSel+',:is(.tool-card'),
    'merged neutraliser/ring rule remains');
  // Neutraliser sets transform only -- no ring paint.
  const neutral=rules.find(r=>r.selector===classSel);
  assert.deepEqual(neutral.decls,{transform:'none'});
  assert.deepEqual(neutral.context,[]);
  // Card focus ring retained verbatim, on cards alone.
  must(':is(.tool-card,.studio-card):focus-within',
    'border-color','var(--accent-text)');
  must(':is(.tool-card,.studio-card):focus-within','box-shadow',
    '0 0 0 2px color-mix(in srgb,var(--accent-text)45%,#0000),var(--sh)');
  // OS list: !important so .dock-icon beats the later
  // ungated (0,3,0) icon rotate asserted below.
  const os='prefers-reduced-motion:reduce';
  for(const sel of ['.hero-scene','.hero-layer','.hero-passport',
      '.dock-icon','.dock-label','.dock-item:hover',
      '.dock-item:focus-visible','.dock-item:active','.btn:active',
      '.passport-card:hover .passport-seal'])
    must(sel,'transform','none!important',os);
  // Transforms being neutralised stand for motion users.
  must('.dock-item:is(:hover,:focus-visible)','transform',
    'translateY(-5px)');
  must('.dock-item:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must('.dock-item:active','transform','translateY(-2px) scale(.96)');
  must('.dock-item:is(:hover,:focus-visible) .dock-icon','transform',
    'perspective(320px) rotateX(16deg) rotateY(-14deg) '
    +'translateZ(6px) scale(1.07)');
  must('.hero-layer','transform',
    'rotateX(13deg) rotateY(-17deg) translateZ(var(--z))');
  must('.hero-art:hover .hero-layer','transform',
    'rotateX(6deg) rotateY(-8deg) translateZ(calc(var(--z) + 18px))',
    '(hover) and (prefers-reduced-motion:no-preference)');
  // Focus visibility without motion stands.
  must(':is(.dock-item,.command-item):focus-visible','box-shadow',
    'inset 0 0 0 2px var(--s),inset 0 0 0 5px var(--fo)');
  must(':focus-visible','outline','3px solid var(--fo)');
});

// --- Token parsing for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studioIds=['video','image','audio','caption','document',
  'delivery','passport'];
const studios=[['root',light],...studioIds.map(id=>
  [id,blockOf(new RegExp(`\\[data-studio=${id}\\]\\{([^}]*)\\}`))])];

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

test('numeric contrast: dock label/focus tint, card ring, 8 grounds x 2 themes',()=>{
  const textPairs=[],nonTextPairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const s=hx(token(themeBlock,'--s'));
    const bg=hx(token(themeBlock,'--bg'));
    const text=hx(token(themeBlock,'--text'));
    const fo=hx(token(themeBlock,'--fo'));
    for(const[id,studioBlock]of studios){
      const accent=hx(token(studioBlock,'--accent'));
      const accentText=theme==='light'?accent
        :hx(token(id==='root'?dark:studioBlock,
          id==='root'?'--accent-text':'--ad'));
      textPairs.push([`${theme}/${id} dock-label`,
        ratio(text,mix(accent,.08,s))]);
      nonTextPairs.push([`${theme}/${id} dock-focus`,
        ratio(fo,mix(accent,.08,s))]);
      nonTextPairs.push([`${theme}/${id} card-ring-bg`,
        ratio(accentText,bg)]);
      nonTextPairs.push([`${theme}/${id} card-ring-s`,
        ratio(accentText,s)]);
    }
  }
  for(const[name,r]of textPairs)
    assert.ok(r>=4.5,`${name} ${r.toFixed(2)} < 4.5`);
  for(const[name,r]of nonTextPairs)
    assert.ok(r>=3,`${name} ${r.toFixed(2)} < 3`);
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px: geometry untouched, dock targets stand.
  must('.dock-item','min-width','62px');
  must('.dock-item','min-height','58px');
  must('.command-dock','max-width','96vw');
  must('body','overflow-x','clip');
  // RTL: neutralisers set transform only, no physical
  // geometry or forced-colour opt-out.
  for(const r of rules.filter(r=>
      r.selector.startsWith('html.reduce-motion :is(.hero-scene')
      ||(r.context.some(c=>c.includes('prefers-reduced-motion:reduce'))
        &&r.decls.transform==='none!important')))
    for(const prop of Object.keys(r.decls))
      assert.ok(!['left','right','margin-left','margin-right',
        'padding-left','padding-right','forced-color-adjust']
        .includes(prop),`${r.selector} sets ${prop}`);
  // Forced colours: Highlight outlines stand.
  must('.dock-item.active','outline','2px solid Highlight',
    'forced-colors');
  must(':focus-visible','outline','3px solid Highlight',
    'forced-colors');
  // Print: dock (via its container) and hero art hidden.
  must('.command-dock','display','none!important','print');
  must('.hero-art','display','none!important','print');
  // Reduced motion: both global kill-switches stand.
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','transition','none!important');
  must('html.reduce-motion *','animation','none!important');
});
