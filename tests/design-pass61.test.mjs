// Design pass 61: eyebrow tray material (Round 66
// worker A, local only). Guard unchanged: 13,200 gz
// (node zlib gzip-9, the method every design-pass
// budget pin uses). Starting point verified before
// editing: 62,628 chars / 62,638 bytes raw / 12,926 gz
// / margin 274. This pass spends 22 gz, ending 62,691
// chars / 62,701 bytes raw / 12,948 gz / margin 252 --
// above the >=250 floor, budget not raised, so no
// structural compaction was needed and no existing pin
// updates were required (margin floors still hold).
// The spend is lean because every change joins an
// existing selector list (seven joins of ".eyebrow,"):
// the grouped tray triple from passes 54-59, now
// thirteen members; the studio-geometry radius list;
// the forced-colours Canvas and CanvasText-border
// lists; the print background/shadow reset and plain-
// border lists; and the fit-content plaque sizing list
// shared with .empty-title/.drop-hint. .eyebrow is
// inserted at the head of each list (before .palette /
// .empty-title), so every exact-string pin in passes
// 54-59 remains a substring of the shipped sheet and
// no invariant coverage is removed; verified by
// running all design-pass tests. Joining the grouped
// triple is itself the consolidation: the border/
// gradient/shadow strings still occur exactly once
// (asserted below). Vendor pseudos are never grouped
// (asserted below).
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-60): the only zero-rule
// shipped hooks remain .compare-img.after (clipped
// comparison canvas, deliberately unstyled) and .meta
// (exported-report HTML string, styled by that
// document's inline <style>). Remaining layout/
// typography-only hooks are inside already-material
// chrome, cards or containers (.brand/.header-actions/
// .top-nav in the sticky header, .footer-wordmark/
// .wordmark/.slogan in the footer, .hero-layer-text/
// -name/-sub and .hero-check inside the aria-hidden
// hero layers, .preset-version ellipsis on a p.hint,
// .editor-table textarea width inside .result-table
// material, .safe-overlay positioning over video,
// .skeleton/.thumb-sim containers of material
// children), and the wash-list containers (.tool-mount,
// .passport, .related-tools, .progress-wrap, caption,
// figcaption, .command-group) already carry a tint
// plate, border and plinth. The widest genuinely bare
// text surface was .eyebrow: six construction sites
// (asserted below) -- the tool-head strip on every one
// of the 75 tool pages, the studio-hero material line,
// the homepage hero-copy eyebrow and three Publishing
// Passport eyebrows -- yet it had only typography
// (flex row, uppercase, letter-spacing, accent-text
// colour) and its ::before rule, with no background,
// border, shadow, padding or width of its own, so the
// label floated bare inside the material tool-head/
// studio-hero/hero-copy/passport-head plates around
// it. It now reads as a fit-content dimensional
// material plaque from existing tokens only: 1px --bs
// border, a facet gradient at the studio --fc angle
// from a 10% --mb tint into --s, the logical geometry
// radii via the shared geometry list, a white top
// highlight and a 3px --el plinth, with the existing
// plaque padding .45rem .75rem inside its unchanged
// UA paragraph margin. Identity is honest per
// instance: the router wraps every route in
// .page[data-studio] (tool/studio/passport identity,
// '' = root on home; tool-head and studio-hero also
// carry data-studio themselves), so --fc/--mb/--go and
// the accent-text colour resolve per studio, root on
// home (distinctness asserted below); --el is defined
// on body, so the plinth is the root edge line in both
// themes, exactly as for every other tray member. A
// cascade scan found no other border/background/
// box-shadow/padding/width declaration matching the
// bare .eyebrow selector outside the joins below, the
// grouped rule keeps (0,1,0) specificity, the plaque
// is not focusable, and the later forced-colours/
// print resets still follow and win. No new tokens,
// colours, classes or motion; padding is symmetric
// and the radii are logical, so RTL is safe (the
// existing [dir=rtl] ::before order flip is kept).
// 320px: width fit-content capped by max-inline-size
// 100%, flex-wrap and overflow-wrap anywhere let long
// translated material lines wrap inside the plaque
// instead of overflowing. Contrast (asserted below,
// numeric, root + seven studios x light/dark): accent-
// text eyebrow label (.72rem bold, held to 4.5:1) on
// tint/surface ends, --bs border on tint/surface/page-
// wash/head ground (18% --ma bound covering the
// tool-head 13% and studio-hero --ha grounds)/bg and
// --el plinth on tint/surface held to 3:1. Worst text
// 5.05:1 (light audio accent/tint), worst essential
// UI 4.10:1 (light caption border/head-ground). No
// browser/screenshot claim: behaviour is asserted from
// parsed CSS, construction-site counts and numeric
// contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const appJs=read('../js/app.js');
const pagesJs=read('../js/pages.js');
const passportJs=read('../js/passport.js');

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

test('real eyebrow usage: six sites, per-studio route identity',()=>{
  const sites=[appJs,pagesJs,passportJs]
    .reduce((n,src)=>n+(src.match(/class:'eyebrow'/g)||[]).length,0);
  assert.equal(sites,6,'six eyebrow construction sites');
  // Tool head (every tool page) and studio hero carry
  // the studio identity on the plate itself.
  assert.match(appJs,/class:'tool-head',dataset:\{studio:studio\.id\}/);
  assert.match(appJs,/el\('p',\{class:'eyebrow'\},`\$\{tool\.id\} · \$\{studio\.name\}`\)/);
  assert.match(pagesJs,/class:'studio-hero',dataset:\{studio:studio\.id\}/);
  assert.match(pagesJs,/el\('p',\{class:'eyebrow'\},studio\.material\)/);
  assert.match(pagesJs,/el\('p',\{class:'eyebrow'\},t\('home\.eyebrow'\)\)/);
  assert.equal((passportJs.match(/class:'eyebrow'/g)||[]).length,3,
    'three passport eyebrows');
  // Router identity ancestor: tool/studio/passport
  // studio, '' (root) elsewhere including home.
  assert.match(appJs,/class:'page',dataset:\{studio:/);
  assert.match(appJs,/head==='passport'\?'passport':''/);
});

test('eyebrow tray: per-studio material, geometry radii, plaque sizing',()=>{
  must('.eyebrow','border','1px solid var(--bs)');
  must('.eyebrow','background',
    'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
  must('.eyebrow','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  must('.eyebrow','width','fit-content');
  must('.eyebrow','max-inline-size','100%');
  must('.eyebrow','padding','.45rem .75rem');
  must('.eyebrow','border-start-start-radius','var(--go)');
  must('.eyebrow','border-start-end-radius','var(--go-se,var(--go))');
  must('.eyebrow','border-end-end-radius','var(--gx,var(--go))');
  must('.eyebrow','border-end-start-radius','var(--ge,var(--go))');
  // Pre-existing typography and rule unchanged.
  must('.eyebrow','display','flex');
  must('.eyebrow','flex-wrap','wrap');
  must('.eyebrow','text-transform','uppercase');
  must('.eyebrow','letter-spacing','.24em');
  must('.eyebrow','font-size','.72rem');
  must('.eyebrow','color','var(--accent-text)');
  must('.eyebrow::before','width','2rem');
  must('.eyebrow::before','border-top','2px solid currentColor');
  // No new tokens, motion, or physical inline geometry
  // on the bare eyebrow selector.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('.eyebrow')
      &&r.context.length===0))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`eyebrow tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'min-width','forced-color-adjust'].includes(prop),
        `eyebrow tray sets ${prop}`);
    }
});

test('consolidation: shared tray triple grouped exactly once, thirteen members',()=>{
  const triple='border:1px solid var(--bs);background:linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s));box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)';
  assert.equal(css.split(triple).length-1,1,
    'tray triple occurs once (grouped, not repeated)');
  assert.ok(css.includes('.eyebrow,.palette,.drop-hint,.empty-title,.card-desc,.lede,.passport-head,.command-foot,.hero-actions,.breadcrumb,.card-grid,.page-section,.hero-copy{'+triple+'}'),
    'grouped tray rule present, eyebrow first');
  // Grouped rule and geometry list precede the final
  // forced-colours/print resets so those still win.
  assert.ok(css.indexOf('.eyebrow,.palette,.drop-hint')
    <css.lastIndexOf('@media(forced-colors)'),
    'grouped tray before final forced-colours block');
  assert.ok(css.indexOf('.eyebrow,.palette,.drop-hint')
    <css.lastIndexOf('@media print'),
    'grouped tray before final print block');
  assert.ok(css.indexOf('.eyebrow,.field,.btn.ghost,.palette')
    <css.lastIndexOf('@media(forced-colors)'),
    'geometry list before final forced-colours block');
  for(const sel of ['.eyebrow','.palette','.drop-hint','.empty-title',
      '.card-desc','.lede','.passport-head','.command-foot','.hero-actions',
      '.breadcrumb','.card-grid','.page-section','.hero-copy']){
    must(sel,'border','1px solid var(--bs)');
    must(sel,'background',
      'linear-gradient(var(--fc,160deg),color-mix(in srgb,var(--mb)10%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  // Round 67 compaction: order calc(1 - --sx) is 0 in
  // LTR, 2 under [dir="rtl"]{--sx:-1}.
  must('.eyebrow::before','order','calc(1 - var(--sx,1))');
  must('[dir="rtl"]','--sx','-1');
  must('.eyebrow','background','Canvas','forced-colors');
  must('.eyebrow','border','1px solid CanvasText','forced-colors');
  must(':is(.page-section>h2,.eyebrow)::before','outline',
    '1px solid CanvasText','forced-colors');
  // Print: plain bordered plaque, material reset.
  must('.eyebrow','background','none','print');
  must('.eyebrow','box-shadow','none','print');
  must('.eyebrow','border','1px solid #767676','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box plaque capped at the content
  // box, wrapping label, clipped overflow.
  must('*','box-sizing','border-box');
  must('body','overflow-x','clip');
  must('.eyebrow','max-inline-size','100%');
  must('.eyebrow','overflow-wrap','anywhere');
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
const STUDIOS=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('eyebrow tray identity differs across root and seven studios',()=>{
  const fcs=STUDIOS.map(s=>rawToken(studioBlock(s),'--fc'));
  const mbs=STUDIOS.map(s=>token(studioBlock(s),'--mb'));
  const gos=STUDIOS.map(s=>rawToken(studioBlock(s),'--go'));
  assert.equal(new Set(fcs).size,7,`distinct facet angles: ${fcs}`);
  assert.equal(new Set(mbs).size,7,`distinct tint colours: ${mbs}`);
  assert.ok(new Set(gos).size>=5,`distinct geometry radii: ${gos}`);
  assert.ok(!mbs.includes(token(light,'--mb')),'root tint distinct from studios');
  assert.ok(light.includes('--go:16px'),'root geometry radius 16px');
  assert.ok(!light.includes('--fc:'),'no root facet angle; fallback applies');
  // Edge-line ratios the contrast test relies on; --el
  // is defined on body, so it resolves from the root
  // --me/--mb in both themes.
  assert.ok(css.includes('--el:color-mix(in srgb,var(--me)30%,var(--mb))'),
    'light --el is 30% --me into --mb');
  assert.ok(css.includes('--el:color-mix(in srgb,var(--me)85%,var(--mb))'),
    'dark --el is 85% --me into --mb');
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

test('numeric contrast: eyebrow accent text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,hx(token(light,'--mb')));
    for(const identity of ['root',...STUDIOS]){
      const blk=identity==='root'?light:studioBlock(identity);
      const mb=hx(token(blk,'--mb'));
      const ma=hx(token(blk,'--ma'));
      // Tray gradient endpoints: 10% identity --mb tint
      // start and --s end. Grounds behind the plaque:
      // .page wash 7% identity --mb over --s, the head
      // ground bounded at 18% --ma (tool-head 13%,
      // studio-hero --ha up to 18%; hero-copy/passport-
      // head trays are the tint ground), and plain
      // --bg. The plinth is inset inside the border, so
      // it is held against the tray interior; the
      // border is held against the surrounding grounds.
      // Accent-text (the eyebrow label itself, small
      // text) resolves as: root light --accent, root
      // dark the --accent-text token, studio light
      // --accent, studio dark --ad.
      const tint=mix(mb,.10,surface);
      const accent=identity==='root'
        ?hx(token(theme==='dark'?dark:light,theme==='dark'?'--accent-text':'--accent'))
        :hx(token(blk,theme==='dark'?'--ad':'--accent'));
      for(const[name,colour,groundColour,min]of[
        ['accent/tint',accent,tint,4.5],
        ['accent/surface',accent,surface,4.5],
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['border/page-wash',hx(token(themeBlock,'--bs')),mix(mb,.07,surface),3],
        ['border/head-ground',hx(token(themeBlock,'--bs')),mix(ma,.18,surface),3],
        ['border/bg',hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg')),3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
      ])pairs.push([`${theme} ${identity} ${name}`,ratio(colour,groundColour),min]);
    }
  }
  assert.equal(pairs.length,144,'144 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
