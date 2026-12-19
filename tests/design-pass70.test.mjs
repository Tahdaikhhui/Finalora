// Design pass 70: last hover-only interactive states
// gain keyboard-focus parity (Round 75 worker, local
// only). Guard unchanged: 13,200 gz (node zlib gzip-9).
// Start verified: 62,654 bytes raw / 12,945 gz / margin
// 255. Spend 132 raw / 3 gz, ending 62,786 / 12,948 /
// margin 252 -- inside guard, above the >=250 floor;
// no budget raise, no new colour/class/token/value/
// motion. Exact-string pins elsewhere encoding the old
// selectors are updated with this pass (no assertion
// weakened): design-pass11 (summary colour, btn/
// dropzone border), 12 + 13 (summary colour), 14
// (dropzone tint must + pct regex), 15 (summary forced-
// colours Canvas), 18 + 19 + 20 (top-nav lift), 65 +
// 66 (a:hover thickness; 66 also the joined colour
// list), 69 (btn/dropzone border join, must, and the
// RTL joined list).
//
// Audit: passes 65/69 gave swatch and .btn focus
// parity. Sweeping every remaining :hover selector,
// four interactive surfaces still changed for the
// mouse but not the keyboard (construction sites
// asserted below):
// 1. Generic links: a:hover thickened the underline
//    1px -> 2px; a focused prose/footer/breadcrumb
//    link kept 1px. (Links with text-decoration:none
//    -- .btn, brand, top-nav, dock, card titles --
//    are inert under this rule either way.)
// 2. summary: hover recoloured the label
//    var(--accent-text) and plated it; focus-visible
//    got the plate (existing rule) but the label
//    stayed --text. The forced-colours Canvas
//    background was likewise hover-only.
// 3. Top-nav links: underline already had focus
//    parity, but the -2px lift was hover-only, while
//    check-row/page-organizer in the same rule lift
//    on :focus-within.
// 4. Dropzone tray: hover tinted it (accent 6%),
//    deepened its shadow and accented its border.
//    The div is not focusable; its inner primary
//    button is the keyboard stop, and focusing it
//    left the tray flat. Same for the forced-colours
//    Canvas background.
// Remaining :hover selectors are non-interactive
// decoration (.caption-seg in a role=img timeline,
// .hero-art, .studio-hero icon, .passport-card seal,
// scrollbar thumb) or already have focus counterparts
// (dock, command-item, breadcrumb/footer plates,
// result-table rows, check-row, swatch, .btn).
//
// Fix: six selector joins only, existing values
// reused verbatim. summary/top-nav/a take
// :is(:hover,:focus-visible); the dropzone takes
// :is(:hover,:focus-within) (tint + forced-colours),
// and the shared border rule gains :focus-within --
// for .btn that branch is equivalent to focus (no
// focusable descendants), for .dropzone it fires
// from the inner button. The top-nav lift stays
// inside @media(hover) and
// (prefers-reduced-motion:no-preference) behind
// html:not(.reduce-motion), matching fav/swatch/.btn;
// colour/tint/thickness joins are ungated instant
// state changes like the summary/breadcrumb plates.
//
// Contrast (numeric below, both themes, root + all
// seven named studios): summary accent-text on the
// focus plate (accent 8% on --s), worst light audio
// 5.39:1; drop-hint --mu on the dropzone tint
// (accent 6% on --s), worst light caption 6.86:1;
// accent-text border against --s, worst light audio
// 6.03:1. All clear 4.5:1 text / 3:1 non-text.
//
// Guards: no physical geometry added (RTL unchanged;
// lift is translateY, underline thickness and colours
// are axis-free); 320px geometry untouched (44px
// targets, top-nav scroll row stand; transforms and
// colours do not reflow); forced colours keep the
// Highlight focus outline and now give summary/
// dropzone the same Canvas ground on focus as hover;
// print still strips link decoration and hides
// .btn/.dropzone; reduced motion: lift cannot apply
// under OS reduce or .reduce-motion, and the global
// kill-switch stands. Limitation, shared with
// fav/swatch/.btn: on a non-hover device keyboard
// focus gets underline/plate/tint/border/outline but
// not the top-nav lift, which lives in the (hover)
// media block. The dropzone tint also shows while
// the visually-hidden file input holds programmatic
// focus after activation (tabindex=-1, never a tab
// stop) -- it marks the active picker tray. No
// browser/screenshot claim: parsed CSS, construction
// sites and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const ui=readFileSync(new URL('../js/ui.js',import.meta.url),'utf8');
const index=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const caption=readFileSync(new URL('../js/tools/caption.js',import.meta.url),'utf8');
const doc=readFileSync(new URL('../js/tools/document.js',import.meta.url),'utf8');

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

test('real usage: top-nav anchors, summary, dropzone button',()=>{
  assert.match(index,/<nav class="top-nav" aria-label="Primary"/);
  assert.equal((index.match(/<a href="#\/(workspace|tools|passport|projects|help)"/g)||[]).length,5);
  assert.match(caption,/el\('details',\{\},el\('summary',\{\}/);
  assert.match(doc,/el\('details',\{\},el\('summary',\{\}/);
  // Dropzone div is not a keyboard stop; its inner
  // primary button is, and the file input is tabindex -1.
  const drop=ui.slice(ui.indexOf("const drop=el('div',{class:'dropzone'"));
  assert.ok(!drop.slice(0,drop.indexOf("btn,el('p'")).includes('tabindex'),
    'dropzone construction gained a tabindex');
  assert.match(ui,/el\('button',\{type:'button',class:'btn primary'/);
  assert.match(ui,/tabindex:-1,'aria-hidden':'true'/);
});

test('six hover-only rules gain focus parity, values unchanged',()=>{
  const joins=[
    'a:is(:hover,:focus-visible){text-decoration-thickness:2px}',
    '.eyebrow,summary:is(:hover,:focus-visible),summary::marker',
    '.top-nav a:is(:hover,:focus-visible)){transform:translateY(-2px)}',
    '.dropzone:is(:hover,:focus-within):not(.drag)'
      +'{background-color:color-mix(in srgb,var(--accent)6%,var(--s))',
    '.dropzone:is(:hover,:focus-within):not(.drag),'
      +'summary:is(:hover,:focus-visible),.passport-seal',
    ':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within),.dropzone.drag',
  ];
  for(const rule of joins)
    assert.equal(css.split(rule).length-1,1,`join occurs once: ${rule.slice(0,60)}`);
  for(const old of ['a:hover{','summary:hover','.top-nav a:hover',
      '.dropzone:hover'])
    assert.ok(!css.includes(old),`hover-only selector remains: ${old}`);
  // Values/gates: lift in hover/no-preference media,
  // the rest ungated like the existing plates.
  const media='(hover) and (prefers-reduced-motion:no-preference)';
  must('html:not(.reduce-motion) :is(:is(.page-organizer li,.check-row)'
    +':is(:hover,:focus-within),.top-nav a:is(:hover,:focus-visible))',
    'transform','translateY(-2px)',media);
  must('a:is(:hover,:focus-visible)','text-decoration-thickness','2px');
  must('a','text-decoration-thickness','1px');
  must('summary:is(:hover,:focus-visible)','color','var(--accent-text)');
  must('summary:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must('.dropzone:is(:hover,:focus-within):not(.drag)','background-color',
    'color-mix(in srgb,var(--accent)6%,var(--s))');
  must(':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within)',
    'border-color','var(--accent-text)');
  // Neighbours unchanged: drag state, global outline,
  // top-nav underline parity that already existed.
  must('.dropzone.drag','border-color','var(--accent-text)');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('.top-nav a:is(:hover,:focus-visible,[aria-current=page])::after',
    'transform','scaleX(1)');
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

test('numeric contrast: summary plate, drop-hint tint, border, 8 grounds x 2 themes',()=>{
  const textPairs=[],nonTextPairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const s=hx(token(themeBlock,'--s'));
    const mu=hx(token(themeBlock,'--mu'));
    for(const[id,studioBlock]of studios){
      const accent=hx(token(studioBlock,'--accent'));
      const accentText=theme==='light'?accent
        :hx(token(id==='root'?dark:studioBlock,
          id==='root'?'--accent-text':'--ad'));
      textPairs.push([`${theme}/${id} summary`,
        ratio(accentText,mix(accent,.08,s))]);
      textPairs.push([`${theme}/${id} drop-hint`,
        ratio(mu,mix(accent,.06,s))]);
      nonTextPairs.push([`${theme}/${id} border`,
        ratio(accentText,s)]);
    }
  }
  for(const[name,r]of textPairs)
    assert.ok(r>=4.5,`${name} ${r.toFixed(2)} < 4.5`);
  for(const[name,r]of nonTextPairs)
    assert.ok(r>=3,`${name} ${r.toFixed(2)} < 3`);
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px: geometry untouched, 44px targets stand.
  must('.top-nav a','min-height','44px');
  must('summary','min-height','44px');
  must('.top-nav','overflow-x','auto','max-width:760px');
  must('body','overflow-x','clip');
  // RTL: none of the joined rules sets physical
  // geometry or a forced-colour opt-out.
  const joined=['a:is(:hover,:focus-visible)',
    'summary:is(:hover,:focus-visible)',
    '.dropzone:is(:hover,:focus-within):not(.drag)',
    ':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within)'];
  for(const sel of joined)
    for(const r of rules.filter(r=>splitTop(r.selector).includes(sel)))
      for(const prop of Object.keys(r.decls))
        assert.ok(!['left','right','margin-left','margin-right',
          'padding-left','padding-right','forced-color-adjust']
          .includes(prop),`${sel} sets ${prop}`);
  // Forced colours: summary/dropzone focus ground now
  // matches hover; Highlight outline stands.
  must('summary:is(:hover,:focus-visible)','background','Canvas',
    'forced-colors');
  must('.dropzone:is(:hover,:focus-within):not(.drag)','background',
    'Canvas','forced-colors');
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  // Print: link decoration stripped, tray/button hidden.
  must('a','text-decoration','none','print');
  must('.dropzone','display','none!important','print');
  must('.btn','display','none!important','print');
  // Reduced motion: OS kill-switch stands; lift is
  // no-preference-media gated (asserted above).
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
});
