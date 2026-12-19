// Design pass 66: prose/breadcrumb/hint link colour
// (Round 71 worker, local only).
// Guard unchanged: 13,200 gz (node zlib gzip-9, the
// method every design-pass budget pin uses). Starting
// point verified before editing: 62,472 bytes raw /
// 12,903 gz / margin 297. This pass spends 58 raw /
// 24 gz, ending 62,530 bytes / 12,927 gz / margin
// 273 -- inside the guard and above the >=250 floor
// every design-pass budget pin asserts; budget not
// raised, no compaction needed, no pin elsewhere
// breaks (the joined colour list has no exact-string
// pin; verified by grep across tests/).
//
// Surface audit (real construction sites asserted
// below): pass 65 materialised the chrome links, but
// the in-content classless anchors still had no
// colour rule anywhere -- the generic `a` rule sets
// underline offset/thickness only, and UA link colour
// is not inherited, so these rendered UA blue (purple
// once visited) in both themes:
// 1. Long-form prose links: pages-longform.js builds
//    every help/about/privacy/terms/accessibility/
//    open-source/changelog/roadmap link through
//    link()/toolLink() as a classless <a> inside
//    .page-section p/li (24 link/toolLink call sites).
// 2. Breadcrumb links: app.js renders All Tools /
//    studio anchors inside .breadcrumb; the plate on
//    hover/focus and the [aria-current] accent colour
//    existed, but the resting link colour was UA blue
//    against the --mu breadcrumb text around it.
// 3. The Mediabunny source link in video.js, a
//    classless <a> inside p.hint in the video studio
//    mount -- the only anchor inside a .hint.
// Every other anchor already carries a colour: .btn,
// .brand, top-nav, footer nav, dock/command items,
// card h3 links (--text), skip-link, provenance .btn.
//
// Fix: one selector-list join, existing token only,
// no new rule, colour, class or motion. The three
// selectors join the --accent-text colour list
// (.eyebrow,summary:hover,...,footer nav). The prose
// selector is scoped to p/li and excludes .btn, so
// card h3 titles in the related-tools .page-section
// keep --text and button-links keep their material.
// Breadcrumb and long-form sit outside every
// [data-studio] subtree (root accent in light,
// --accent-text token in dark); the hint link sits in
// [data-studio=video], whose --accent/--ad equal the
// root values, so one contrast set covers all three.
// The author colour also replaces the UA :visited
// purple; the UA underline and its hover thickening
// stay, so prose links still read as links at rest
// and are not colour-alone.
//
// Guards: colour only -- no geometry, so RTL
// mirroring, 320px layout (breadcrumb ol and prose
// already wrap; overflow-x clip stands) and touch
// targets are unchanged; forced colours force the
// colour to LinkText as before (no
// forced-color-adjust added) and keep the Highlight
// focus outline; print already forces a{color:#000}
// and strips breadcrumb/page-section backgrounds;
// no transition/animation is added, so reduced-motion
// behaviour is unchanged. Contrast (asserted below,
// numeric, light/dark): --accent-text on --bg, --s,
// the breadcrumb/page-section gradient top (--mb 10%
// on --s) and the breadcrumb hover plate (accent 8%
// on --s). Worst pair is light gradient at 7.89:1;
// worst dark pair is the hover plate at 8.37:1. No
// browser or screenshot claim: asserted from parsed
// CSS, construction sites and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const app=read('../js/app.js');
const longform=read('../js/pages-longform.js');
const video=read('../js/tools/video.js');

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
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250`);
});

test('real usage: long-form prose, breadcrumb, hint anchors',()=>{
  // Long-form: classless anchors via link()/toolLink()
  // inside .page-section sections.
  assert.match(longform,/const link=\(href,text\)=>el\('a',\{href\},text\)/);
  assert.match(longform,/class:'page-section'/);
  assert.ok((longform.match(/\blink\('#|\btoolLink\(/g)||[]).length>=20,
    'long-form prose link call sites');
  // Breadcrumb: two classless anchors, current is li.
  assert.match(app,/class:'breadcrumb'/);
  assert.match(app,/el\('li',\{\},el\('a',\{href:'#\/tools'\}/);
  assert.match(app,/el\('li',\{\},el\('a',\{href:`#\/studio\/\$\{studio\.id\}`\}/);
  assert.match(app,/'aria-current':'page'/);
  // Hint: the Mediabunny source anchor inside p.hint.
  assert.match(video,/el\('p',\{class:'hint'\},V10_COPY\.privacy/);
  assert.match(video,/el\('a',\{href:plan\.download\.sourceUrl/);
});

test('prose/breadcrumb/hint links join accent-text list',()=>{
  must('.breadcrumb a','color','var(--accent-text)');
  must('.page-section :is(p,li) a:not(.btn)','color','var(--accent-text)');
  must('.hint a','color','var(--accent-text)');
  // One join, not a new rule: the shared string once.
  const joined='.eyebrow,summary:is(:hover,:focus-visible),summary::marker,.dock-item.active .dock-label,.site-footer nav a,.breadcrumb a,.page-section :is(p,li) a:not(.btn),.hint a{color:var(--accent-text)}';
  assert.equal(css.split(joined).length-1,1,'joined list occurs once');
  // Link affordance and neighbours unchanged: UA
  // underline stays, hover thickens, card titles and
  // button-links keep their own colours.
  must('a','text-underline-offset','3px');
  must('a:is(:hover,:focus-visible)','text-decoration-thickness','2px');
  must(':is(.tool-card,.studio-card) h3 a','color','var(--text)');
  must('.btn.primary','color','#fff');
  must('.breadcrumb [aria-current=page]','color','var(--accent-text)');
  must('.breadcrumb a:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must(':focus-visible','outline','3px solid var(--fo)');
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  // 320px: breadcrumb wraps, prose wraps, no size
  // change from a colour-only join.
  must('.breadcrumb ol','flex-wrap','wrap');
  must('body','overflow-x','clip');
  // New joins add no physical geometry or motion.
  for(const sel of ['.breadcrumb a',
    '.page-section :is(p,li) a:not(.btn)','.hint a']){
    for(const r of rules.filter(r=>splitTop(r.selector).includes(sel)
      &&r.context.length===0))
      for(const prop of Object.keys(r.decls))
        assert.ok(!['left','right','margin-left','margin-right',
          'padding-left','padding-right','transition','animation',
          'forced-color-adjust'].includes(prop),
          `${sel} sets ${prop}`);
  }
  // Forced colours: Highlight outline; link colour is
  // forced to LinkText by the UA (no adjust opt-out).
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  // Print: links print black, grounds stripped.
  must('a','color','#000','print');
  must('.breadcrumb','background','none','print');
  must('.page-section','background','none','print');
  // Reduced motion: global kill-switch still present.
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
});

// --- Token parsing for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const videoStudio=blockOf(/\[data-studio=video\]\{([^}]*)\}/);

test('video studio accent equals root (hint link covered)',()=>{
  assert.equal(token(videoStudio,'--accent'),token(light,'--accent'));
  assert.equal(token(videoStudio,'--ad'),token(dark,'--accent-text'));
});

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

test('numeric contrast: accent-text link on all grounds >=4.5',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const bg=hx(token(themeBlock,'--bg'));
    const s=hx(token(themeBlock,'--s'));
    // Root accent is not redefined in dark; the link
    // colour token is --accent-text, whose light value
    // is var(--accent) itself. --mb is likewise root.
    const accent=hx(token(light,'--accent'));
    const accentText=theme==='dark'
      ?hx(token(dark,'--accent-text')):accent;
    const gradient=mix(hx(token(light,'--mb')),.10,s);
    const plate=mix(accent,.08,s);
    pairs.push([`${theme} link accent-text/bg`,ratio(accentText,bg)]);
    pairs.push([`${theme} link accent-text/s`,ratio(accentText,s)]);
    pairs.push([`${theme} link accent-text/gradient`,ratio(accentText,gradient)]);
    pairs.push([`${theme} link accent-text/plate`,ratio(accentText,plate)]);
  }
  assert.equal(pairs.length,8,'8 contrast pairs');
  for(const[name,value]of pairs)
    assert.ok(value>=4.5,`${name} contrast ${value.toFixed(2)} < 4.5`);
  const worst=pairs.reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worst[1]>=7.8,
    `worst ${worst[0]} ${worst[1].toFixed(2)}`);
});
