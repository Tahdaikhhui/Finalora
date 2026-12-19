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
// Design pass 40 + Round 41 CSS compaction.
//
// Compaction first (rendering-identical, gz-gated with node
// zlib gzip-9): 12,943 -> 12,697 gz (margin 257 -> 503 vs the
// unchanged 13,200 guard) before design spend. Structural
// changes, each cascade-checked:
// 1. Section-marker comments /*NN*/ removed (32 markers).
//    They were the largest remaining unique-text cost; the
//    section rules themselves are unchanged and asserted
//    parsed in the design-pass tests, whose marker/slice
//    pins were revised to parsed selector+property
//    assertions (documented in each revised file).
// 2. Attribute values unquoted ([data-studio=video] etc.),
//    except [dir="rtl"], which round25-i18n pins verbatim.
// 3. Boolean media contexts: (forced-colors:active) ->
//    (forced-colors) and (hover:hover) -> (hover); both
//    features are true in boolean context exactly when the
//    value is not none. Space after @media/@supports/
//    @container before ( removed.
// 4. Doubled hex-alpha shortened: #00000066 -> #0006,
//    #00000099 -> #0009 (exact same colour).
// 5. Per-studio corner geometry factored: each studio now
//    sets --go (uniform corner) plus only its differing
//    --go-ss/se/ee/es overrides; the use site resolves
//    var(--go) etc. Resolved
//    corners per studio are asserted exact below. No
//    shipped DOM nests differing studios (page/tool-head/
//    tool-mount share one studio; cards, hero layers, dock
//    links and footer spans are siblings), so no override
//    can leak across studios. Outside any studio all four
//    fall back to --rd, as before.
// 6. Internal token renames (no JS/docs references; grep-
//    checked): --ease-spring/out/inout -> --es/--eo/--ei,
//    --icon-r -> --ir, --fill-a/b -> --fa/--fb,
//    --rdius -> --rd. Values and use sites unchanged.
// 7. Duplicate-selector merges: the earlier main rule
//    (outline/min-height/padding) folds into the later
//    main rule (max-width/margin), and the earlier .fav-btn
//    base rule folds into the later .fav-btn colour rule.
//    No intervening rule sets those properties on main
//    (no main/*/#main selector between) or on button.fav-btn
//    (only [type=checkbox], which cannot match it).
// 8. .swatch:hover,.swatch:focus-visible factored to
//    .swatch:is(:hover,:focus-visible), identical
//    specificity (0,2,0) at the same position.
// Vendor -webkit-/-moz- pseudos were never grouped
// (asserted below); identical vendor bodies stay separate.
//
// Design pass 40: tool workspace mount. Real usage:
// js/app.js toolPage() renders div.tool-mount[data-studio]
// as the whole tool workspace (loading skeleton, then the
// tool UI, or the load-failed empty state) for all 75
// tools, and loadingSkeleton() reuses it for passport/
// projects/long-form routes; but .tool-mount had a single
// CSS rule (min-height:200px) -- every tool sat bare on
// the page background while the passport workspace tray
// (pass 39) and panels inside the mount are dimensional
// plates. It now joins the same existing material lists
// with existing tokens only: the per-studio geo-radius
// list (distinct corner geometry in all seven identities,
// asserted below), the caption/command-group/related-
// tools/progress-wrap/figcaption/passport plate (mat-b 7%
// tint gradient, inset top highlight, edge-line bottom
// plinth), and the passport frame rule (padding, border-
// strong frame, margin-block), plus first/last-child
// margin resets shared with tool-out/related-tools/
// passport. No new tokens, colours, classes (tool-mount
// is a pre-existing JS hook already in the CSS class
// inventory), transitions, animations or transforms.
// RTL: logical geo radii, symmetric padding, margin-block,
// no physical inline geometry. Forced colours: joins the
// background:none/box-shadow:none forced+print list and
// the CanvasText border list. Print: same forced+print
// reset list. Reduced motion: nothing to guard (no motion
// added; global guards asserted). 320px: padding only,
// tightened to .7rem in the max-width:380px list shared
// with controls/fieldset/passport, no width/min-width;
// inner controls already wrap.
// Contrast (asserted below, 96 numeric pairs: seven
// studios plus the root identity used by loadingSkeleton
// mounts without data-studio, computed from shipped
// tokens; --el is body-defined from the root mat
// tokens, so the plinth is constant while the mat-b tint
// and geo corners vary per studio): worst text 6.68:1
// (light caption muted/plate), worst essential UI 5.00:1
// (light caption border-strong/plate).
// Final: 12,714 gz, margin 486 vs the unchanged 13,200
// guard (compaction saved 246, the mount plate spent 17).
// No browser/screenshot claim: behaviour is asserted from
// parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const appJs=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');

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
const mountRules=rules.filter(r=>splitTop(r.selector).includes('.tool-mount'));

// Pin update (design pass 46): margin floor 400 -> 250 per
// the Round 47 instruction (guard unchanged at 13,200);
// pass 46 ends at margin 296. See design-pass46 header.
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

test('compaction invariants: markers, quoting, media, tokens, merges',()=>{
  assert.ok(!/\/\*\d+\*\//.test(css),'section-marker comments removed');
  assert.ok(css.includes('[dir="rtl"]'),'[dir="rtl"] quoting kept (round25 pin)');
  assert.ok(!css.includes('[data-studio="'),'studio attribute values unquoted');
  assert.ok(css.includes('@media(forced-colors)'),'boolean forced-colors context');
  assert.ok(!css.includes('forced-colors:active'),'no forced-colors:active left');
  assert.ok(css.includes('(hover) and'),'boolean hover context');
  assert.ok(!css.includes('#00000066')&&css.includes('#0006'),'hex-alpha shortened');
  for(const old of ['--ease-spring','--ease-out','--ease-inout','--icon-r',
      '--fill-a','--fill-b','--rdius'])
    assert.ok(!css.includes(old),`old token ${old} renamed`);
  for(const now of ['--es:','--eo:','--ei:','--ir','--fa','--fb','--rd:'])
    assert.ok(css.includes(now),`renamed token ${now} present`);
  // Duplicate-selector merges keep every declaration.
  must('main','outline','0');
  must('main','min-height','62dvh');
  must('main','max-width','1180px');
  must('main','margin','0 auto');
  must('.fav-btn','background','none');
  must('.fav-btn','color','var(--warn)');
  assert.equal(rules.filter(r=>r.selector==='main'&&r.context.length===0).length,1,
    'main rules merged');
  assert.equal(rules.filter(r=>r.selector==='.fav-btn'&&r.context.length===0).length,1,
    '.fav-btn rules merged');
  must('.swatch:is(:hover,:focus-visible)','box-shadow',
    'var(--sh),inset 0 0 0 2px var(--s),inset 0 0 0 4px var(--accent-text)');
});

// --- Token parsing for geometry + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>
  (block.match(new RegExp(name+':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('geo factoring: resolved corners exact per studio, distinct',()=>{
  const expected={
    video:['6px','6px','6px','6px'],
    image:['20px','20px','20px','6px'],
    audio:['22px','22px','22px','22px'],
    caption:['4px','4px','4px','4px'],
    document:['4px','20px','4px','4px'],
    delivery:['14px','14px','4px','4px'],
    passport:['18px','6px','18px','6px'],
  };
  const seen=new Set();
  for(const s of studios){
    const geo=['--go-ss','--go-se','--gx','--ge']
      .map(n=>rawToken(studioBlock(s),n));
    assert.deepEqual(geo,expected[s],`${s} resolved geo corners`);
    seen.add(geo.join('/'));
  }
  assert.equal(seen.size,studios.length,'geo corners not distinct per studio');
  must('.tool-mount','border-start-start-radius','var(--go)');
  must('.tool-mount','border-start-end-radius','var(--go-se,var(--go))');
  must('.tool-mount','border-end-end-radius','var(--gx,var(--go))');
  must('.tool-mount','border-end-start-radius','var(--ge,var(--go))');
});

test('real .tool-mount usage: tool workspace + loading skeleton',()=>{
  assert.match(appJs,/class:'tool-mount','aria-busy':'true',dataset:\{studio:tool\.studio\}/);
  assert.match(appJs,/mount\.replaceChildren\(\);mount\.removeAttribute\('aria-busy'\)/);
  assert.match(appJs,/tools\[tool\.id\]\(mount,tool\)/);
  // Round 55: skeleton mount is built as `wrap` first so the
  // slow-load notice can append to it; root.append(wrap) follows.
  assert.match(appJs,/const wrap=el\('div',\{class:'tool-mount','aria-busy':'true'\}/);
  assert.match(appJs,/root\.append\(wrap\);slowLoadNotice\(wrap\)/);
});

test('tool-mount material: tint plate, frame, interior rhythm',()=>{
  must('.tool-mount','background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.tool-mount','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  must('.tool-mount','padding','clamp(.9rem,2.5vw,1.25rem)');
  must('.tool-mount','border','1px solid var(--bs)');
  must('.tool-mount','margin-block','1rem');
  must('.tool-mount','min-height','200px');
  must(':is(.tool-out,.related-tools,.passport,.tool-mount,.page-section,.hero-copy)>:first-child','margin-block-start','0');
  must(':is(.tool-out,.passport,.tool-mount,.hero-copy)>:last-child','margin-block-end','0');
  for(const r of mountRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`tool-mount defines token ${prop}`);
      assert.ok(!['transition','animation','transform'].includes(prop),
        `tool-mount adds ${prop}`);
    }
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of mountRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`tool-mount uses physical ${bad}`);
  must('.tool-mount','background','none','forced-colors');
  must('.tool-mount','box-shadow','none','forced-colors');
  must('.tool-mount','border','1px solid CanvasText','forced-colors');
  must('.tool-mount','background','none','print');
  must('.tool-mount','box-shadow','none','print');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

test('320px safety: no min-width or fixed inline size on mount',()=>{
  for(const r of mountRules)
    assert.ok(!('min-width' in r.decls)&&!('width' in r.decls),
      `tool-mount fixed inline size: ${r.selector}`);
  must('.tool-mount','padding','.7rem','max-width:380px');
  must('.controls','flex-wrap','wrap');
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

test('per-studio mount identity is distinct',()=>{
  const matB=studios.map(s=>rawToken(studioBlock(s),'--mb'));
  assert.equal(new Set(matB).size,studios.length,'--mb not distinct per studio');
});

test('numeric contrast: mount text >=4.5, frame/plinth UI >=3',()=>{
  const pairs=[];
  const identities=[...studios.map(s=>[s,studioBlock(s)]),['root',light]];
  for(const[name,block]of identities){
    for(const[theme,themeBlock,pct]of[['light',light,.30],['dark',dark,.85]]){
      const plate=mix(hx(token(block,'--mb')),.07,hx(token(themeBlock,'--s')));
      // --el is defined on body from the root mat tokens.
      const edge=mix(hx(token(light,'--me')),pct,hx(token(light,'--mb')));
      pairs.push([`${theme} ${name} text/plate`,
        ratio(hx(token(themeBlock,'--text')),plate),4.5]);
      pairs.push([`${theme} ${name} muted/plate`,
        ratio(hx(token(themeBlock,'--mu')),plate),4.5]);
      pairs.push([`${theme} ${name} border-strong/plate`,
        ratio(hx(token(themeBlock,'--bs')),plate),3]);
      pairs.push([`${theme} ${name} border-strong/bg`,
        ratio(hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg'))),3]);
      pairs.push([`${theme} ${name} edge/plate`,ratio(edge,plate),3]);
      pairs.push([`${theme} ${name} edge/bg`,
        ratio(edge,hx(token(themeBlock,'--bg'))),3]);
    }
  }
  assert.equal(pairs.length,96,'96 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
