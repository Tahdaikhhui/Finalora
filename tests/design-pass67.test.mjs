// Design pass 67: Help/long-form link contrast in dark
// theme (Round 72 worker, local only) + <option> material.
// Guard unchanged: 13,200 gz (node zlib gzip-9). Start
// verified: 62,530 bytes raw / 12,927 gz / margin 273.
// Spend 44 raw / 13 gz, ending 62,574 / 12,940 / margin
// 260 -- inside guard, above the >=250 floor; no budget
// raise, no new colour/class/motion, no pin elsewhere
// breaks (both edits are joins/additions; the pinned
// dark-studio and print selectors are untouched).
//
// Root cause of the R71 live-QA FAIL (Help links "all 75
// tools" / "Publishing Passport" dark blue, low contrast
// in dark theme): pass 66 coloured the anchors
// var(--accent-text) and assumed long-form pages sit
// outside every [data-studio] subtree. They do not.
// app.js builds every route root as div.page with
// dataset:{studio: ... : ''} -- the empty-string fallback
// for non-studio routes (home/tools/help/about/...), and
// ui.js el() assigns dataset values whenever dv!=null,
// so '' still sets data-studio="" on the page root.
// [data-studio]{--accent-text:var(--accent)} therefore
// matched, and the dark rule
// html[data-theme=dark] [data-studio]
//   {--accent-text:var(--ad,var(--accent))}
// fell back to var(--accent) #2b34a8 because no
// [data-studio=''] block defines --ad (every named
// studio does). Dark blue on the dark page-section
// ground measured 1.72:1 (asserted below from tokens).
// The anchor selector was never the problem: Help DOM is
// div.page[data-studio=''] > section.page-section >
// ul > li > a (classless), which pass 66 already matches.
//
// Fix (30 raw / 9 gz): [data-studio='']{--ad:#aab6ff}
// (single-quoted empty value: pass 40 pins studio
// attribute values unquoted, and [data-studio=] is
// invalid CSS, so the empty string must be quoted).
// placed with the studio token rules. #aab6ff is the
// existing dark --accent-text token value (also video's
// --ad), so the untouched dark rule now resolves
// --accent-text to exactly the intended root dark value
// on every non-studio route -- Help/long-form links,
// breadcrumb, eyebrows, markers, summary hover, select
// chevron and input hover borders alike. Named studios
// keep their own --ad (asserted below); light theme is
// unchanged (--ad is only consumed by the dark rule, and
// light --accent-text stays var(--accent) #2b34a8).
//
// Secondary (14 raw / 4 gz, margin allowed): <option>
// was the remaining UA-default element actually used
// (ui.js selectInput, delivery preset select,
// project-organize selects) with no colour/background
// rule anywhere. It joins the existing input/select/
// textarea colour list (var(--text)) and the --s
// background list; no new rule. :checked highlight and
// the native popup chrome stay UA, as before.
//
// Guards: token/colour only -- no geometry, so RTL and
// 320px layout are unchanged (breadcrumb wrap and
// overflow-x clip asserted); forced colours still force
// link/option colours and keep the Highlight focus
// outline (no forced-color-adjust added); print still
// resets --accent-text to #000 via the pinned
// html[data-theme=dark] [data-studio] print selector,
// which matches the empty-studio page root and is not
// overridden by the new rule (it sets --ad, not
// --accent-text), and print tokens make option
// #000 on #fff; no transition/animation added, so
// reduced-motion behaviour is unchanged. Contrast is
// numeric below, light/dark, for the resolved link
// colour and for option text. No browser/screenshot
// claim: parsed CSS, construction sites, cascade
// resolution and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const app=read('../js/app.js');
const ui=read('../js/ui.js');
const longform=read('../js/pages-longform.js');
const longformI18n=read('../js/lib/i18n-longform.js');
const delivery=read('../js/tools/delivery.js');
const organize=read('../js/lib/project-organize.js');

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

test('actual DOM: Help root is div.page[data-studio=empty]',()=>{
  // Route root: class page, studio '' off studio/tool/
  // passport routes -- Help included.
  assert.match(app,/const root=el\('div',\{class:'page',dataset:\{studio:/);
  assert.match(app,/head==='passport'\?'passport':''/);
  assert.match(app,/case 'help': case 'about':/);
  // el() dataset: '' is not null, so data-studio="" is set.
  assert.match(ui,/if\(dv!=null&&dk!=='__proto__'/);
  assert.match(ui,/n\.dataset\[dk\]=String\(dv\)/);
  // Help structure: section.page-section > ul > li > a.
  assert.match(longform,
    /const section=\(title,\.\.\.kids\)=>el\('section',\{class:'page-section'\}/);
  assert.match(longform,/const list=items=>el\('ul',\{\},items\.map\(i=>el\('li',\{\},i\)\)\)/);
  assert.match(longform,/const link=\(href,text\)=>el\('a',\{href\},text\)/);
  assert.match(longform,
    /rich\('longform\.help\.gettingStarted\.item1',\{allTools:link\('#\/tools',t\('longform\.help\.link\.allTools'\)\)\}\)/);
  assert.match(longform,
    /rich\('longform\.help\.gettingStarted\.item3',\{passport:link\('#\/passport',t\('longform\.help\.link\.publishingPassport'\)\)\}\)/);
  assert.match(longformI18n,/'longform\.help\.link\.allTools':'all 75 tools'/);
  assert.match(longformI18n,
    /'longform\.help\.link\.publishingPassport':'Publishing Passport'/);
});

test('cascade: empty-studio --ad fixes dark --accent-text',()=>{
  // The pinned studio rules are untouched.
  must('[data-studio]','--accent-text','var(--accent)');
  must('html[data-theme=dark] [data-studio]','--accent-text',
    'var(--ad,var(--accent))');
  // The new rule, exactly once, existing token value.
  must("[data-studio='']",'--ad','#aab6ff');
  assert.equal(css.split("[data-studio='']{--ad:#aab6ff}").length-1,1);
  // Pass-66 anchor coverage still applies to the Help DOM.
  must('.page-section :is(p,li) a:not(.btn)','color','var(--accent-text)');
  must('.breadcrumb a','color','var(--accent-text)');
  must('.hint a','color','var(--accent-text)');
  // Every named studio defines its own --ad, so the
  // fallback (and this fix) only ever governs the
  // empty/unknown studio; named studios are unaffected.
  for(const studio of ['video','image','audio','caption',
    'document','delivery','passport'])
    assert.match(decl(`[data-studio=${studio}]`,'--ad')||'',
      /^#[0-9a-f]{6}$/i,`${studio} --ad`);
});

// --- Token parsing + cascade resolution for contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
// Resolved --accent-text on div.page[data-studio='']:
// light: [data-studio] rule -> var(--accent), root accent.
// dark: dark studio rule -> var(--ad,...), --ad now set
// by the empty-studio rule (before: fallback var(--accent)).
const resolved={
  light:token(light,'--accent'),
  dark:decl("[data-studio='']",'--ad'),
  darkBefore:token(light,'--accent'),
};

test('resolved link colour equals intended theme token',()=>{
  assert.equal(resolved.dark,token(dark,'--accent-text'),
    'dark resolves to root dark --accent-text');
  assert.equal(light.match(/--accent-text:var\(--accent\)/)?.[0],
    '--accent-text:var(--accent)','light token definition');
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

test('numeric contrast: Help link both themes >=4.5 (was 1.72)',()=>{
  const pairs=[];
  for(const[theme,block]of[['light',light],['dark',dark]]){
    const fg=hx(resolved[theme]);
    const bg=hx(token(block,'--bg'));
    const s=hx(token(block,'--s'));
    // Page-section gradient top (--mb 10% on --s; --mb is
    // root-defined and not overridden on the empty page)
    // and the accent hover plate (accent 8% on --s).
    const gradient=mix(hx(token(light,'--mb')),.10,s);
    const plate=mix(hx(token(light,'--accent')),.08,s);
    pairs.push([`${theme} link/bg`,ratio(fg,bg)]);
    pairs.push([`${theme} link/s`,ratio(fg,s)]);
    pairs.push([`${theme} link/gradient`,ratio(fg,gradient)]);
    pairs.push([`${theme} link/plate`,ratio(fg,plate)]);
  }
  assert.equal(pairs.length,8,'8 contrast pairs');
  for(const[name,value]of pairs)
    assert.ok(value>=4.5,`${name} contrast ${value.toFixed(2)} < 4.5`);
  const worst=pairs.reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worst[1]>=7.8,`worst ${worst[0]} ${worst[1].toFixed(2)}`);
  // Documented failure being fixed: pre-fix dark fallback
  // #2b34a8 on dark --s.
  const before=ratio(hx(resolved.darkBefore),hx(token(dark,'--s')));
  assert.ok(before<2,`pre-fix dark link/s ${before.toFixed(2)}`);
});

test('option joins text/surface lists; real usage pinned',()=>{
  assert.match(ui,/return el\('option',\{value:v\},t\?\?v\)/);
  assert.match(delivery,/el\('option',\{value:p\.id\}/);
  assert.match(organize,/el\('option',\{value:''\},allLabel\)/);
  must('option','color','var(--text)');
  must('option','background','var(--s)');
  // Neighbours unchanged.
  must('select','appearance','none');
  must('input','color','var(--text)');
  for(const[theme,block]of[['light',light],['dark',dark]]){
    const value=ratio(hx(token(block,'--text')),hx(token(block,'--s')));
    assert.ok(value>=4.5,`${theme} option text/s ${value.toFixed(2)}`);
  }
});

test('320px, RTL, forced-colours, print, reduced-motion guards',()=>{
  must('.breadcrumb ol','flex-wrap','wrap');
  must('body','overflow-x','clip');
  // New/joined selectors add no geometry or motion.
  for(const sel of ["[data-studio='']",'option']){
    for(const r of rules.filter(r=>splitTop(r.selector).includes(sel)
      &&r.context.length===0))
      for(const prop of Object.keys(r.decls))
        assert.ok(!['left','right','margin-left','margin-right',
          'padding-left','padding-right','transition','animation',
          'forced-color-adjust'].includes(prop),
          `${sel} sets ${prop}`);
  }
  // Forced colours: Highlight outline stands; link/option
  // colours are UA-forced (no adjust opt-out added).
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  // Print: pinned reset matches the empty-studio root and
  // wins for --accent-text (new rule sets --ad only);
  // links print black; option tokens print #000 on #fff.
  must('html[data-theme=dark] [data-studio]','--accent-text','#000','print');
  must('a','color','#000','print');
  must(':root','--text','#000','print');
  must(':root','--s','#fff','print');
  // Reduced motion: global kill-switch still present.
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
});
