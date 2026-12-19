// Design pass 53: passport-head tray material (Round 54
// worker B). Guard unchanged: 13,200 gz (node zlib
// gzip-9). Starting margin was 320 (12,880 gz, Round 53
// end) and this pass spends 13, ending 12,893 gz,
// margin 307 -- above the >=250 floor. Consolidation
// was evaluated first: grouping the identical
// border/gradient/shadow triple shared by
// .palette/.drop-hint/.empty-title/.card-desc/.lede
// into one selector list (rendering-identical -- no
// intervening rule overrides those properties for
// those classes) measured 12,898 gz with this tray
// added, 5 gz MORE than reusing the exact strings,
// because the repetition compresses better than the
// grouped selector list. It was therefore not kept;
// spend stays lean by joining existing selector lists
// (studio-geometry radius list, <=380px padding list,
// forced-colours Canvas + CanvasText-border lists,
// print background/shadow-reset and print border
// lists) and reusing the plaque gradient/shadow
// strings verbatim; vendor pseudos are never grouped
// (asserted below). .passport-head was already in the
// CSS class inventory (design-pass20 pin), so no
// class-inventory or margin pin changes are caused.
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-52): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>); both asserted below.
// Remaining one-rule/layout-only surfaces include
// .btn.small/.btn.big and .btn-icon (inside the full
// dimensional .btn material), .safe-overlay
// (positioning only, aria-hidden zone container over
// video), .editor-table (textarea width; the table
// itself is .result-table material), .preset-version
// (ellipsis only, on a p.hint with full hint
// material), .footer-wordmark/.wordmark/.slogan
// (header/footer chrome inside materialised
// header/footer), .hero-layer-text/-name/-sub and
// .hero-check (typography/layout only, but inside the
// materialised aria-hidden hero layers/passport card
// on fixed 64px layer spacing, where plaque padding
// would force overlap), and .brand/.header-actions/
// .hero-actions/.command-foot (layout rows holding
// already-material buttons inside materialised
// header/hero/dialog). The widest genuinely
// unmaterialised surface was .passport-head:
// js/passport.js renders it once, as the header of
// every Publishing Passport project card (eyebrow,
// project-name h2, three hint lines, seal), yet it
// had only the layout rule it shares with .tool-head
// -- bare content inside the materialised
// .passport-card, while its sibling .tool-head had
// long since received full material, as had
// .drop-hint/.empty-title/.card-desc/.lede in passes
// 49-52. The passport route wraps it in
// .page[data-studio=passport] (js/app.js), so the
// tray takes the passport identity; the root identity
// is asserted too as the token fallback.
//
// The head now reads as a dimensional passport tray
// from existing tokens only: .9rem/1rem padding,
// block-end margin separating it from the rename
// controls below, 1px --bs border, a facet gradient
// at the passport --fc angle (145deg; 160deg root
// fallback) from a 10% --mb tint into --s (10% keeps
// the edge-line plinth >=3:1 against the tray
// interior in both identities, as in passes 46-52),
// the logical geometry radii (--go/--go-se/--gx/--ge
// via the shared geometry list; passport geometry is
// 18px/6px/18px/6px), a white top highlight and a
// 3px --el plinth. No new tokens, colours or classes;
// no transition/animation/transform added (the seal's
// own guarded transition is unchanged).
// RTL: padding is symmetric, margin is block-only,
// geometry radii are logical (border-start/end-*);
// the --fc gradient angle is physical identity
// geometry exactly as on checkbox/range/spin/audio/
// palette/drop-hint/empty-title/card-desc/lede. No
// physical inline offsets, margins or padding
// (asserted below).
// Forced colours: Canvas ground and CanvasText border
// via the shared lists, no forced-color-adjust opt-out
// on the tray; author shadow is removed by the UA in
// forced colours and head text is forced to
// CanvasText.
// Print: passport cards print, so the tray joins the
// print background/shadow reset and the print 1px
// #767676 border list, matching the palette tray
// (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: border-box tray
// inside .passport (padding .7rem at <=380px) and
// .passport-card; tray padding drops to .7rem at
// <=380px via the shared list, the flex head wraps,
// its children may shrink (min-inline-size:0), the
// seal shrinks to 60px, and h2/hint text wraps via
// the shared overflow-wrap rule; no fixed min-width
// (asserted).
// Contrast (asserted below, 48 numeric pairs: passport
// + root identity x light/dark, computed from shipped
// tokens; tray text --text (h2), --mu (hint lines,
// conservatively held against the tray itself though
// hints carry their own material) and --accent-text
// (eyebrow) on the tint endpoint and surface start
// held to 4.5:1; border-strong on tint/surface and on
// the passport-card ground behind the tray (its
// --s -> --s2 gradient endpoints), and the edge-line
// plinth on tint/surface, held to 3:1). The plinth is
// an inset shadow inside the 1px border, so its
// adjacent colour is the tray interior (tint/surface);
// the boundary against the card ground is carried by
// the --bs border, which is the pair held against
// that ground. Worst text 5.25:1 (light passport
// accent-text/tint), worst essential UI 4.52:1
// (dark border/card-ground --s2).
// Final: 12,893 gz, margin 307 vs the unchanged
// 13,200 guard. No browser/screenshot claim:
// behaviour is asserted from parsed CSS and numeric
// contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const passportJs=read('../js/passport.js');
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

test('real passport-head usage: passport card header, passport identity route',()=>{
  assert.match(passportJs,/el\('div',\{class:'passport-card'\},\s*el\('div',\{class:'passport-head'\}/);
  assert.match(passportJs,/el\('p',\{class:'eyebrow'\},t\('passport\.common\.publishingPassport'\)\)/);
  assert.match(passportJs,/el\('div',\{class:'passport-seal','aria-hidden':'true'\},'F'\)/);
  assert.equal((passportJs.match(/class:'passport-head'/g)||[]).length,1,
    'one passport-head render site (project card header)');
  // The route wrapper carries the passport identity.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  assert.match(appJs,/head==='passport'\?'passport':''/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('passport-head tray: passport material, geometry radii, plinth',()=>{
  // Shared layout rule with .tool-head is unchanged.
  must('.passport-head','display','flex');
  must('.passport-head','justify-content','space-between');
  must('.passport-head','flex-wrap','wrap');
  must('.passport-head','padding','.9rem 1rem');
  must('.passport-head','margin-bottom','1rem');
  must('.passport-head','border','1px solid var(--bs)');
  must('.passport-head','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.passport-head','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Logical geometry via the shared list.
  must('.passport-head','border-start-start-radius','var(--go)');
  must('.passport-head','border-start-end-radius','var(--go-se,var(--go))');
  must('.passport-head','border-end-end-radius','var(--gx,var(--go))');
  must('.passport-head','border-end-start-radius','var(--ge,var(--go))');
  // No new tokens, motion, or physical inline geometry.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.passport-head')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`passport-head tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `passport-head tray sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('.passport-head','background','Canvas','forced-colors');
  must('.passport-head','border','1px solid CanvasText','forced-colors');
  // Print: passport cards print, so the tray resets like
  // the palette tray and keeps a printed border.
  must('.passport-head','background','none','print');
  must('.passport-head','box-shadow','none','print');
  must('.passport-head','border','1px solid #767676','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box tray, tighter padding when narrow,
  // wrapping flex head, shrinkable children, smaller
  // seal, wrapping heading text.
  must('*','box-sizing','border-box');
  must('.passport-head','padding','.7rem','max-width:380px');
  must('.passport-head>*','min-inline-size','0');
  must('.passport-seal','width','60px','max-width:380px');
  must('h2','overflow-wrap','anywhere');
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
const passport=blockOf(/\[data-studio=passport\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('passport tray identity is distinct from root and the six studios',()=>{
  assert.equal(rawToken(passport,'--fc'),'145deg','passport --fc');
  assert.equal(rawToken(light,'--fc'),'','root has no --fc (160deg fallback)');
  assert.equal(rawToken(passport,'--go'),'18px','passport --go');
  assert.equal(rawToken(passport,'--go-se'),'6px','passport --go-se');
  assert.equal(rawToken(passport,'--ge'),'6px','passport --ge');
  assert.equal(rawToken(passport,'--gx'),'','passport --gx falls back to --go');
  const tuple=b=>['--fc','--mb','--me'].map(n=>rawToken(b,n)).join('/');
  const others=[light,...studios.map(studioBlock)].map(tuple);
  assert.ok(!others.includes(tuple(passport)),
    'passport facet/mat tuple duplicates root or a studio');
  const geo=b=>['--go','--go-se','--gx','--ge']
    .map(n=>rawToken(b,n)).join('/');
  assert.notEqual(geo(passport),geo(light),
    'passport geometry tuple duplicates root');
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

test('numeric contrast: passport-head text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  const identities=[
    // [name, identity block, light accent-text, dark accent-text]
    ['passport',passport,token(passport,'--accent'),token(passport,'--ad')],
    ['root',light,token(light,'--accent'),token(dark,'--accent-text')],
  ];
  for(const[s,block,accentLight,accentDark]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      const ground2=hx(token(themeBlock,'--s2'));
      // Tray gradient endpoints: 10% --mb tint start and
      // --s end. Ground behind the tray: passport-card
      // gradient --s -> --s2. The plinth is inset inside
      // the border, so it is held against the tray
      // interior; the border is held against the ground.
      const tint=mix(hx(token(block,'--mb')),.10,surface);
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      const accent=hx(theme==='dark'?accentDark:accentLight);
      for(const[name,colour,groundColour,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['muted/tint',hx(token(themeBlock,'--mu')),tint,4.5],
        ['muted/surface',hx(token(themeBlock,'--mu')),surface,4.5],
        ['accent/tint',accent,tint,4.5],
        ['accent/surface',accent,surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/ground-s',hx(token(themeBlock,'--bs')),surface,3],
        ['border/ground-s2',hx(token(themeBlock,'--bs')),ground2,3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
      ])pairs.push([`${theme} ${s} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,48,'48 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
