// Design pass 65: chrome link material + swatch
// keyboard-lift parity (Round 70 worker, local only).
// Guard unchanged: 13,200 gz (node zlib gzip-9, the
// method every design-pass budget pin uses). Starting
// point verified before editing: 62,362 bytes raw /
// 12,892 gz / margin 308. This pass spends 110 raw /
// 11 gz, ending 62,472 bytes / 12,903 gz / margin
// 297 -- inside the guard, budget not raised, but
// below the >=300 floor design-pass62/63/64 assert;
// those two floor pins need a coordinator update
// (reported, not edited here). No compaction was
// done: the only candidates found (dropping the
// .toast flex-wrap duplicate of .status, or the
// spaces in three color-mix(var(--s2) N%) values)
// each churn exact-string pins in round61 /
// design-pass13/14/15/18/39 for ~1 gz.
//
// Surface audit (real construction sites asserted
// below): the header brand link and the eight footer
// nav links were the only chrome links with no colour
// rule at all -- .brand set display/gap/decoration
// only, .site-footer nav a set layout only -- so the
// FINALORA wordmark and every footer link rendered in
// UA link blue (purple once visited), unlike top-nav
// (--text), breadcrumb/summary (accent plate on
// hover/focus) and every other materialised surface.
// The palette .swatch button lifted -3px on hover but
// not on keyboard focus, unlike .fav-btn and the
// check-row/page-organizer focus-within lifts.
//
// Fix, five selector-list joins, existing tokens
// only, no new rule, colour, class or motion:
// 1. .brand joins .top-nav a,.btn (inline-flex,
//    centred, min-height 44px, color var(--text),
//    no underline). .brand's own earlier rule still
//    supplies gap; as a header flex item the
//    inline-flex is blockified, so layout is
//    unchanged and only the wordmark colour changes
//    (slogan keeps --mu, logo keeps its own fills).
// 2. .site-footer nav a joins the 8px radius list
//    (.thumb-sim canvas,summary,.command-group).
// 3. .site-footer nav a joins the --accent-text
//    colour list (.eyebrow,summary:hover,...).
//    Header/footer sit outside every [data-studio]
//    subtree, so this is the root light accent /
//    dark --accent-text token in both themes.
// 4. .site-footer nav a:is(:hover,:focus-visible)
//    joins the breadcrumb/summary plate
//    (accent 8% on --s). The UA underline and its
//    hover thickening stay, so links still read as
//    links at rest.
// 5. The swatch hover lift becomes
//    :is(:hover,:focus-visible), so keyboard focus
//    gets the same -3px 3D lift as the mouse. The
//    decorative .footer-materials spans sharing the
//    rule are aria-hidden and unfocusable, so their
//    rendering is unchanged. This breaks the exact
//    selector pins in design-pass17/21, and join 4
//    breaks design-pass14's summary-plate regex
//    (all reported for coordinator update).
//
// Guards: no physical inline geometry is added
// (uniform radius, symmetric plate, vertical lift;
// brand/footer flex rows mirror under RTL);
// forced colours keep the Highlight focus outline,
// the swatch forced-color-adjust:none (its sampled
// colour is the content) and shadow removal, while
// brand/footer colours are forced to LinkText by
// the UA as before; print already hides
// .site-header/.site-footer entirely, and the
// [data-studio] swatch shadow reset covers print;
// no transition/animation is added -- the lift
// stays inside @media(hover) and
// (prefers-reduced-motion:no-preference) under
// html:not(.reduce-motion), so reduced-motion and
// touch behaviour are unchanged (focus lift is
// therefore hover-capable-device only, matching
// the existing transition gate); at 320px nothing
// changes size (footer nav still wraps, links keep
// 44px min-height, slogan is already hidden, the
// lift is transform-only inside .palette padding).
// Contrast (asserted below, numeric, light/dark):
// brand --text and slogan --mu on the header ground
// (--s 92% over --bg), footer --accent-text on
// --bg, --s and the hover plate, swatch label #111
// on its 92% white chip over black and white
// swatches (the bounding cases for any sampled
// colour), and the image-studio focus ring on the
// palette tray. Worst text pair is light slogan
// --mu/header at 7.57:1; worst footer pair is the
// light hover plate at 8.35:1. No browser or
// screenshot claim: asserted from parsed CSS,
// construction sites and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const index=read('../index.html');
const imageInspect=read('../js/tools/image-inspect.js');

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

test('budget: CSS gzip-9 within unchanged 13,200 guard',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  // Margin 297 at pass 65: below the pass-62/63/64
  // >=300 floor (coordinator pin update reported),
  // so this pass asserts only a >=250 floor.
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250`);
});

test('real chrome/palette usage: brand, footer nav, swatch',()=>{
  assert.match(index,/<a class="brand" href="#\/"/);
  assert.match(index,/<span class="wordmark">FINALORA<\/span>/);
  assert.match(index,/<footer class="site-footer">/);
  assert.equal((index.match(/<a href="#\/(about|privacy|terms|accessibility|open-source|changelog|roadmap|settings)"/g)||[]).length,8,
    'eight footer nav links');
  assert.match(imageInspect,/el\('button',\{class:'swatch'/);
  assert.match(imageInspect,/el\('div',\{class:'palette'\}/);
});

test('brand joins top-nav/btn colour and layout list',()=>{
  must('.brand','color','var(--text)');
  must('.brand','text-decoration','none');
  must('.brand','align-items','center');
  must('.brand','min-height','44px');
  must('.brand','gap','.6rem');
  assert.ok(css.includes(
    '.top-nav a,.btn,.brand{display:inline-flex;align-items:center;min-height:44px;color:var(--text);text-decoration:none}'),
    'brand joined the existing list, no new rule');
  // Slogan and wordmark keep their own treatment.
  must('.slogan','color','var(--mu)');
  must('.wordmark','font-weight','800');
});

test('footer nav links: colour, radius, hover/focus plate',()=>{
  must('.site-footer nav a','color','var(--accent-text)');
  must('.site-footer nav a','border-radius','8px');
  must('.site-footer nav a:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  // Joins, not new rules: the shared strings occur once.
  assert.ok(css.includes(
    '.thumb-sim canvas,summary,.command-group,.site-footer nav a{border-radius:8px}'));
  assert.ok(css.includes(
    '.breadcrumb a:is(:hover,:focus-visible),summary:is(:hover,:focus-visible),.site-footer nav a:is(:hover,:focus-visible){background:color-mix(in srgb,var(--accent)8%,var(--s))}'));
  // Layout and link affordance unchanged.
  must('.site-footer nav a','display','inline-flex');
  must('.site-footer nav a','min-height','44px');
  must('.site-footer nav','flex-wrap','wrap');
  must('a:is(:hover,:focus-visible)','text-decoration-thickness','2px');
});

test('swatch keyboard focus gets the hover lift',()=>{
  must('html:not(.reduce-motion) :is(.swatch,.footer-materials span):is(:hover,:focus-visible)',
    'transform','translateY(-3px)','prefers-reduced-motion:no-preference');
  must('html:not(.reduce-motion) :is(.swatch,.page-organizer li,.top-nav a,.check-row)',
    'transition','transform .25s var(--es)','prefers-reduced-motion:no-preference');
  // Focus ring/shadow treatment is pre-existing.
  must('.swatch:is(:hover,:focus-visible)','box-shadow',
    'var(--sh),inset 0 0 0 2px var(--s),inset 0 0 0 4px var(--accent-text)');
  must(':focus-visible','outline','3px solid var(--fo)');
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px: slogan hidden, footer nav wraps, swatch
  // half-width rows; the lift is transform-only.
  must('.slogan','display','none','max-width:1120px');
  must('.swatch','flex-basis','calc(50% - .3rem)','max-width:380px');
  must('body','overflow-x','clip');
  // New joins add no physical geometry or motion.
  for(const sel of ['.brand','.site-footer nav a',
    '.site-footer nav a:is(:hover,:focus-visible)']){
    for(const r of rules.filter(r=>splitTop(r.selector).includes(sel)
      &&r.context.length===0))
      for(const prop of Object.keys(r.decls))
        assert.ok(!['left','right','margin-left','margin-right',
          'padding-left','padding-right','transition','animation',
          'forced-color-adjust'].includes(prop),
          `${sel} sets ${prop}`);
  }
  // Forced colours: Highlight outline, swatch colour
  // preserved as content, shadows removed.
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  must('.swatch','forced-color-adjust','none','forced-colors');
  must('.swatch:is(:hover,:focus-visible,:active)','box-shadow','none','forced-colors');
  // Print: chrome hidden outright; swatch shadow reset.
  must('.site-header','display','none!important','print');
  must('.site-footer','display','none!important','print');
  must('[data-studio] :is(.text-preview,.compare-stage,.safe-stage,.media-preview,.swatch)',
    'box-shadow','none','print');
  // Reduced motion: global kill-switch still present.
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
});

// --- Token parsing for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const image=blockOf(/\[data-studio=image\]\{([^}]*)\}/);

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

test('numeric contrast: brand, footer, swatch label/ring >=4.5',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const bg=hx(token(themeBlock,'--bg'));
    const s=hx(token(themeBlock,'--s'));
    const text=hx(token(themeBlock,'--text'));
    const mu=hx(token(themeBlock,'--mu'));
    // Root accent is not redefined in dark; the
    // footer colour token is --accent-text, whose
    // light value is var(--accent) itself.
    const accent=hx(token(light,'--accent'));
    const accentText=theme==='dark'
      ?hx(token(dark,'--accent-text')):accent;
    const header=mix(s,.92,bg);
    const plate=mix(accent,.08,s);
    pairs.push([`${theme} brand text/header`,ratio(text,header)]);
    pairs.push([`${theme} slogan mu/header`,ratio(mu,header)]);
    pairs.push([`${theme} footer accent-text/bg`,ratio(accentText,bg)]);
    pairs.push([`${theme} footer accent-text/s`,ratio(accentText,s)]);
    pairs.push([`${theme} footer accent-text/plate`,ratio(accentText,plate)]);
    // Image-studio focus ring on the palette tray
    // (--mb 10% on --s) and on --s itself.
    const ring=hx(token(image,theme==='dark'?'--ad':'--accent'));
    const tray=mix(hx(token(image,'--mb')),.10,s);
    pairs.push([`${theme} swatch ring/tray`,ratio(ring,tray)]);
    pairs.push([`${theme} swatch ring/s`,ratio(ring,s)]);
  }
  // Swatch label #111 on rgba(255,255,255,.92) chip:
  // black and white sampled colours bound every case.
  for(const under of[[0,0,0],[255,255,255]]){
    const chip=[255,255,255].map((v,i)=>Math.round(v*.92+under[i]*.08));
    pairs.push([`swatch label over ${under[0]?'white':'black'}`,
      ratio(hx('#111111'),chip)]);
  }
  assert.equal(pairs.length,16,'16 contrast pairs');
  for(const[name,value]of pairs)
    assert.ok(value>=4.5,`${name} contrast ${value.toFixed(2)} < 4.5`);
  const worst=pairs.reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worst[1]>=4.5,
    `worst ${worst[0]} ${worst[1].toFixed(2)}`);
});
