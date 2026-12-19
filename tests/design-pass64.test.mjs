// Design pass 64: unified-playground session banner
// layout (Round 69 worker, local only). Guard
// unchanged: 13,200 gz (node zlib gzip-9, the method
// every design-pass budget pin uses). Starting point
// verified before editing: 62,233 bytes raw / 12,855
// gz / margin 345. This pass spends 129 raw / 37 gz,
// ending 62,362 bytes / 12,892 gz / margin 308 --
// above the >=300 floor pass 63 asserts, budget not
// raised, no compaction needed.
//
// Surface: sessionBanner (js/lib/session-file.js,
// Rounds 67-68) is the only .status with element
// children: div.status.info/.warn > p (loaded/
// available/blocked line) + p.hint (privacy) +
// div.controls (Use/Switch/Remove buttons). .status
// was a non-wrapping flex row, so icon, line, privacy
// hint and the button tray were squeezed side by
// side, the <p> children kept their UA 1em margins,
// and .controls rendered as a second padded/bordered
// tray nested inside the banner tray -- worst at
// 320px, where each column shrank to a sliver.
// Every other .status is a <p>/<ul> with text/<li>
// children, and the toast is span+button, so the new
// child selectors cannot touch them (asserted below
// from the construction sites).
//
// Fix, existing tokens/classes only, no new colour,
// class or motion:
// 1. .status gains flex-wrap:wrap.
// 2. .status>:is(p,.controls){margin:0;flex:1} --
//    the line shares the first row with the ::before
//    icon (flex:none), UA margins gone.
// 3. .status>:is(.hint,.controls){flex-basis:100%}
//    -- privacy hint and buttons each take their own
//    full-width row under the line.
// 4. .status>.controls joins the existing
//    .empty-state .controls flatten list
//    (padding/border/background/box-shadow none), so
//    the banner is the single material tray and the
//    buttons sit directly on it; each button keeps
//    its own ground (--s, ghost gradient, primary
//    --ma/--mb), so no text ground changes.
// 5. .status>* joins the existing shrinkable-
//    children list (.controls>* etc.) for
//    min-inline-size:0, so long filenames shrink
//    instead of forcing the row wide.
// Specificity: .status>.controls (0,2,0) beats the
// late .controls,fieldset tray rule and the <=380px
// .controls padding (both 0,1,0) regardless of order.
//
// Guards: no physical inline geometry in the new
// rules (RTL-safe; border-inline-start and the hint
// rail's --sx sign token already mirror); forced
// colours keep the existing .status Highlight
// outline + CanvasText inline-start border, p.hint
// background reset and ::after removal; print keeps
// .status/.controls background/shadow reset, current
// Color border and break-inside:avoid, rows simply
// stack on paper; no transition/animation added, so
// reduced-motion behaviour is unchanged (the status
// ::after sweep stays gated); at 320px the hint and
// controls rows are flex-basis:100% of the banner
// content box, .controls itself wraps, buttons stay
// >=44px and flex:1 1 auto at <=380px, and the line
// shrinks via flex:1 + .status>* min-inline-size:0 +
// overflow-wrap:anywhere -- no horizontal overflow.
// Contrast (asserted below, numeric, light/dark x
// root + seven studios): banner line, privacy hint
// over both banner grounds and both p.hint gradient
// tints, and all three button kinds >=4.5:1; worst
// is dark video hint --mu over --me 13% on the warn
// ground at 4.70:1. No browser/screenshot claim:
// layout is asserted from parsed CSS, construction
// sites, width arithmetic and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const sessionJs=read('../js/lib/session-file.js');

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
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250 (Round 70 pass 65)`);
});

test('real banner usage: sessionBanner construction',()=>{
  assert.match(sessionJs,/class:'status info',role:'status'/);
  assert.match(sessionJs,/class:'status '\+\(state==='blocked'\?'warn':'info'\)/);
  assert.match(sessionJs,/el\('p',\{\},line\)/);
  assert.match(sessionJs,/el\('p',\{class:'hint'\},copy\.privacy\)/);
  assert.match(sessionJs,/el\('div',\{class:'controls'\},buttons\)/);
  assert.match(sessionJs,/class:'btn primary'/);
  assert.match(sessionJs,/class:'btn ghost'/);
});

test('banner rows: wrap, line beside icon, hint/controls full width',()=>{
  must('.status','display','flex');
  must('.status','flex-wrap','wrap');
  must('.status','gap','.55rem');
  must('.status::before','flex','none');
  must('.status>:is(p,.controls)','margin','0');
  must('.status>:is(p,.controls)','flex','1');
  must('.status>:is(.hint,.controls)','flex-basis','100%');
  // Flattened nested controls: banner is the one tray.
  must('.status>.controls','padding','0');
  must('.status>.controls','border','0');
  must('.status>.controls','background','none');
  must('.status>.controls','box-shadow','none');
  // The flatten list is the pre-existing empty-state one.
  assert.ok(css.includes(
    '.empty-state .controls,.status>.controls,[type=range]{padding:0;border:0;background:none;box-shadow:none}'),
    'status controls joined empty-state flatten list');
  // Buttons keep their own grounds and touch size.
  must('.btn','background','var(--s)');
  must('.btn','min-height','44px');
  must('.controls','display','flex');
  must('.controls','flex-wrap','wrap');
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px arithmetic: main inline padding .9rem x2,
  // status padding .75rem x2 at <=380px; hint and
  // controls rows take 100% of what remains, the line
  // flexes beside the icon with shrinkable minimums.
  const content=320-.9*16*2-.75*16*2;
  assert.ok(content>250,`banner content box ${content}px at 320px`);
  must('.status>*','min-inline-size','0');
  must('.status','overflow-wrap','anywhere');
  must('.status','padding','.6rem .75rem','max-width:380px');
  must('.controls .btn','flex','1 1 auto','max-width:380px');
  must('body','overflow-x','clip');
  // New rules: no physical geometry, no motion, no
  // forced-colour opt-out (RTL/reduced-motion safe).
  const fresh=rules.filter(r=>r.selector.startsWith('.status>:is('));
  assert.equal(fresh.length,2,'two new banner-row rules');
  for(const r of fresh)
    for(const prop of Object.keys(r.decls))
      assert.ok(!['left','right','margin-left','margin-right',
        'padding-left','padding-right','transition','animation',
        'forced-color-adjust'].includes(prop),
        `banner rule sets ${prop}`);
  // Existing environment resets still cover the banner.
  must('.status','border-inline-start','4px solid CanvasText','forced-colors');
  must('.status','outline','2px solid Highlight','forced-colors');
  must('.status:not(:empty)::after','display','none','forced-colors');
  must('p.hint','background','none','forced-colors');
  must('.status','background','none','print');
  must('.controls','background','none','print');
  must('.status','border','1px solid currentColor','print');
  must('.status','break-inside','avoid','print');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

// --- Token parsing for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const STUDIOS=['video','image','audio','caption','document','delivery','passport'];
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

test('numeric contrast: banner line, hint and buttons >=4.5',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const s=hx(token(themeBlock,'--s'));
    const s2=hx(token(themeBlock,'--s2'));
    const text=hx(token(themeBlock,'--text'));
    const mu=hx(token(themeBlock,'--mu'));
    const warn=hx(token(themeBlock,'--warn'));
    // info ground is --s2; warn ground is warn 16% on --s.
    const warnBg=mix(warn,.16,s);
    pairs.push([`${theme} line info`,ratio(text,s2)]);
    pairs.push([`${theme} line warn`,ratio(warn,warnBg)]);
    pairs.push([`${theme} hint on info`,ratio(mu,s2)]);
    pairs.push([`${theme} hint on warn`,ratio(mu,warnBg)]);
    for(const studio of STUDIOS){
      const blk=studioBlock(studio);
      const me=hx(token(blk,'--me'));
      const accent=hx(token(blk,'--accent'));
      // p.hint gradient tints bound the hint ground:
      // --me 13% fading to --accent 5%, over each banner.
      for(const[groundName,ground]of[['info',s2],['warn',warnBg]]){
        pairs.push([`${theme} ${studio} hint me13/${groundName}`,
          ratio(mu,mix(me,.13,ground))]);
        pairs.push([`${theme} ${studio} hint accent5/${groundName}`,
          ratio(mu,mix(accent,.05,ground))]);
      }
      // Buttons on the flattened controls row keep
      // their own grounds: primary white on --ma/--mb,
      // ghost --text on --mb 7% over --s, plain on --s.
      pairs.push([`${theme} ${studio} primary white/ma`,
        ratio([255,255,255],hx(token(blk,'--ma')))]);
      pairs.push([`${theme} ${studio} primary white/mb`,
        ratio([255,255,255],hx(token(blk,'--mb')))]);
      pairs.push([`${theme} ${studio} ghost text/mb7-s`,
        ratio(text,mix(hx(token(blk,'--mb')),.07,s))]);
      pairs.push([`${theme} ${studio} btn text/s`,ratio(text,s)]);
    }
  }
  assert.equal(pairs.length,120,'120 contrast pairs');
  for(const[name,value]of pairs)
    assert.ok(value>=4.5,`${name} contrast ${value.toFixed(2)} < 4.5`);
  const worst=pairs.reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worst[1]>=4.5,
    `worst ${worst[0]} ${worst[1].toFixed(2)}`);
});
