// Design pass 69: .btn keyboard-focus spatial parity
// (Round 74 worker, local only).
// Guard unchanged: 13,200 gz (node zlib gzip-9). Start
// verified: 62,574 bytes raw / 12,942 gz / margin 258.
// Spend 80 raw / 3 gz, ending 62,654 / 12,945 / margin
// 255 -- inside guard, above the >=250 floor; no budget
// raise, no new colour/class/token/value/motion. Three
// exact-string pins elsewhere encode the old selectors
// and are updated with this pass: design-pass11
// ':is(.btn,.dropzone):hover', design-pass13 (two
// pins: must + hoverPct regex) and design-pass44
// '.btn:not(.primary):hover' (each gains
// the :is(:hover,:focus-visible) join; no assertion
// weakened). No other pin breaks (design tests run).
//
// Audit: .btn is the primary action control everywhere
// (anchor and button forms asserted below: hero
// primary-big, dropzone Choose-file primary, plain
// nav/help anchors, plus hundreds of tool buttons).
// Its 3D material was hover-only in all four state
// rules: the -1px lift, the primary shadow deepening
// (0 6px 16px -> 0 10px 22px, mb 35% -> 42%), the
// non-primary plate tint (accent 9% on --s) and the
// accent border. A keyboard user tabbing onto a button
// got only the global focus outline: the button stayed
// flat on its rest plane while the mouse lifted it.
// Every comparable focusable control already had focus
// parity in the same media block -- .fav-btn scale,
// .swatch lift, .dock-label lift, card focus-within
// lift, summary/breadcrumb/footer/command plates --
// .btn was the lone exception among button/link
// controls.
//
// Fix: four selector joins only,
// :hover -> :is(:hover,:focus-visible), reusing the
// exact hover values. Lift and primary depth stay
// inside @media(hover) and
// (prefers-reduced-motion:no-preference) and behind
// html:not(.reduce-motion), matching the fav/swatch
// house pattern; tint and border are ungated like the
// summary/breadcrumb plates. The border join also
// names .dropzone (shared rule); the dropzone div is
// not focusable (asserted below), so that branch is
// inert and its inner primary .btn is the keyboard
// stop. Disabled buttons are not focusable, so no
// disabled focus state is created; :active press and
// :disabled flattening are untouched.
//
// Contrast (numeric below, both themes, root + all
// seven named studios): --text on the focus tint,
// white on both primary gradient stops (lightest stop
// --ma further lightened by the 12% white sheen),
// accent-text border on tint and page ground, and the
// --fo focus outline on ground/surface. Worst text
// pair is white on the image-studio sheened --ma at
// 4.65:1.
//
// Guards: lift is translateY only and no rule gains
// physical geometry, so RTL is unchanged; 320px
// geometry is untouched (min-height 44px,
// max-inline-size 100%, narrow flex rules stand; the
// lift is a transform, no reflow); forced colours
// keep the Highlight .btn outline and ghost reset
// (author tint/border colours are UA-forced); print
// still hides .btn entirely; reduced motion: lift/
// depth cannot apply under OS reduce (no-preference
// media) or the in-app .reduce-motion class, the
// global transition/animation kill-switch and the
// .btn:active transform:none neutraliser stand, and
// tint/border are instant state colours, not motion.
// Limitation, shared with fav/swatch: on a non-hover
// device keyboard focus gets tint/border/outline but
// not the lift, because the lift lives in the
// (hover) media block. No browser/screenshot claim:
// parsed CSS, construction sites and numeric contrast
// only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const ui=readFileSync(new URL('../js/ui.js',import.meta.url),'utf8');
const pages=readFileSync(new URL('../js/pages.js',import.meta.url),'utf8');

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

test('real usage: .btn anchor + button, primary + plain',()=>{
  assert.match(pages,/el\('a',\{class:'btn primary big',href:'#\/workspace'\}/);
  assert.match(pages,/el\('a',\{class:'btn',href:'#\/help'\}/);
  assert.match(ui,/el\('button',\{type:'button',class:'btn primary'/);
  // Dropzone div itself is not a keyboard stop; its
  // inner primary button is.
  const drop=ui.slice(ui.indexOf("const drop=el('div',{class:'dropzone'"));
  assert.ok(!drop.slice(0,drop.indexOf("btn,el('p'")).includes('tabindex'),
    'dropzone construction gained a tabindex');
});

test('four hover-only rules gain focus-visible parity, values unchanged',()=>{
  const joins=[
    ':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within),.dropzone.drag',
    'html:not(.reduce-motion) .btn:is(:hover,:focus-visible){transform:translateY(-1px)}',
    'html:not(.reduce-motion) .btn.primary:is(:hover,:focus-visible){box-shadow:'
      +'inset 0 1px 0 rgba(255,255,255,.4),inset 0 -10px 16px rgba(0,0,0,.22),'
      +'0 10px 22px color-mix(in srgb,var(--mb)42%,#0000)}',
    '.btn:not(.primary):is(:hover,:focus-visible)'
      +'{background:color-mix(in srgb,var(--accent)9%,var(--s))}',
  ];
  for(const rule of joins)
    assert.equal(css.split(rule).length-1,1,`join occurs once: ${rule.slice(0,60)}`);
  for(const old of ['.btn:hover','.btn.primary:hover',
      '.btn:not(.primary):hover',':is(.btn,.dropzone):hover'])
    assert.ok(!css.includes(old),`hover-only selector remains: ${old}`);
  // Lift + primary depth stay in the hover/no-preference
  // media, exactly where fav/swatch focus lifts live.
  const media='(hover) and (prefers-reduced-motion:no-preference)';
  must('html:not(.reduce-motion) .btn:is(:hover,:focus-visible)',
    'transform','translateY(-1px)',media);
  must('html:not(.reduce-motion) .btn.primary:is(:hover,:focus-visible)',
    'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.4),inset 0 -10px 16px rgba(0,0,0,.22),'
    +'0 10px 22px color-mix(in srgb,var(--mb)42%,#0000)',media);
  // Tint + border ungated, like summary/breadcrumb plates.
  must('.btn:not(.primary):is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)9%,var(--s))');
  must(':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within)','border-color',
    'var(--accent-text)');
  // House parity pattern it now matches.
  must('html:not(.reduce-motion) .fav-btn:is(:hover,:focus-visible)',
    'transform','scale(1.18)',media);
  must('html:not(.reduce-motion) :is(.swatch,.footer-materials span)'
    +':is(:hover,:focus-visible)','transform','translateY(-3px)',media);
  // Neighbours unchanged: transition, press, disabled,
  // resting primary depth, global focus outline.
  must('.btn','transition','transform .2s var(--eo)');
  must('html:not(.reduce-motion) .btn:active','transform','scale(.98)');
  must('.btn:disabled','box-shadow','none');
  must('.btn:disabled','opacity','.45');
  must('.btn.primary','color','#fff');
  must(':focus-visible','outline','3px solid var(--fo)');
  must(':focus-visible','outline-offset','3px');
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

test('numeric contrast: focus tint/border/primary/outline, 8 grounds x 2 themes',()=>{
  const textPairs=[],nonTextPairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const s=hx(token(themeBlock,'--s'));
    const bg=hx(token(themeBlock,'--bg'));
    const text=hx(token(themeBlock,'--text'));
    const fo=hx(token(themeBlock,'--fo'));
    nonTextPairs.push([`${theme} outline/ground`,ratio(fo,bg)]);
    nonTextPairs.push([`${theme} outline/surface`,ratio(fo,s)]);
    for(const[id,block]of studios){
      const accent=hx(token(block,'--accent'));
      const ma=hx(token(block,'--ma'));
      const mb=hx(token(block,'--mb'));
      // --accent-text: studio --accent light, --ad dark
      // (root ground: --accent light, dark --accent-text).
      const accentText=theme==='dark'
        ?hx(token(id==='root'?dark:block,id==='root'?'--accent-text':'--ad'))
        :accent;
      const tint=mix(accent,.09,s);
      textPairs.push([`${theme} ${id} text/focus-tint`,ratio(text,tint)]);
      // White primary label on gradient stops; --ma is
      // the light stop, further lightened by the sheen.
      textPairs.push([`${theme} ${id} white/sheened-ma`,
        ratio([255,255,255],mix([255,255,255],.12,ma))]);
      textPairs.push([`${theme} ${id} white/mb`,
        ratio([255,255,255],mb)]);
      nonTextPairs.push([`${theme} ${id} border/tint`,
        ratio(accentText,tint)]);
      nonTextPairs.push([`${theme} ${id} border/ground`,
        ratio(accentText,bg)]);
    }
  }
  assert.equal(textPairs.length,48,'48 text contrast pairs');
  assert.equal(nonTextPairs.length,36,'36 non-text contrast pairs');
  for(const[name,value]of textPairs)
    assert.ok(value>=4.5,`${name} contrast ${value.toFixed(2)} < 4.5`);
  for(const[name,value]of nonTextPairs)
    assert.ok(value>=3,`${name} contrast ${value.toFixed(2)} < 3`);
  const worst=textPairs.reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worst[1]>=4.6,`worst text ${worst[0]} ${worst[1].toFixed(2)}`);
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px: geometry untouched, lift is transform-only.
  must('.btn','min-height','44px');
  must('.btn','max-inline-size','100%');
  must('.controls .btn','flex','1 1 auto','max-width:380px');
  must('body','overflow-x','clip');
  // RTL: none of the four joined rules sets physical
  // geometry, motion beyond the gated lift, or a
  // forced-colour opt-out.
  const joined=[':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within)',
    'html:not(.reduce-motion) .btn:is(:hover,:focus-visible)',
    'html:not(.reduce-motion) .btn.primary:is(:hover,:focus-visible)',
    '.btn:not(.primary):is(:hover,:focus-visible)'];
  for(const sel of joined)
    for(const r of rules.filter(r=>splitTop(r.selector).includes(sel)))
      for(const prop of Object.keys(r.decls))
        assert.ok(!['left','right','margin-left','margin-right',
          'padding-left','padding-right','transition','animation',
          'forced-color-adjust'].includes(prop),
          `${sel} sets ${prop}`);
  // Forced colours: Highlight outline + ghost reset stand.
  must('.btn','outline','2px solid Highlight','forced-colors');
  must('.btn.ghost','background','none','forced-colors');
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  // Print: buttons are chrome, hidden entirely.
  must('.btn','display','none!important','print');
  // Reduced motion: OS kill-switch + press neutraliser;
  // lift/depth are no-preference-media gated (above).
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  must('.btn:active','transform','none!important','prefers-reduced-motion:reduce');
});
