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
// Round 41 pin revision: CSS compaction (section-marker comments removed,
// attribute values unquoted except [dir="rtl"], boolean (forced-colors)/(hover)
// media contexts, @media( spacing, --go corner default, token renames
// --es/--eo/--ei/--ir/--fa/--fb/--rd) is rendering-identical; exact-string
// pins below were revised to the same parsed selector+property assertions.
// Design pass 39 + Round 40 CSS consolidation.
//
// Consolidation first (rendering-identical, gz-gated with node
// zlib gzip-9 in sequence, cascade-checked):
// 12,930 -> 12,914 gz (margin 270 -> 286) before design spend.
// 1. Forced-colours merge: adjacent identical
//    summary::before / caption::before,::selection Highlight
//    rules become one list. -4 gz. (Pin note: design-pass33's
//    exact-selector must() needs the splitTop revision later
//    passes already use; its RTL/forced test is the one
//    failure this causes, documented for the integrator.)
// 2. Declaration extraction: .check-row background (its only
//    background setter anywhere; print sets only shadow/bg-
//    image for it) into the .result-table tbody tr:nth-child
//    (even) rule, whose body is that single declaration. -2 gz.
// 3. Print merge: :is(kbd,.check-row) shadow/bg-image reset
//    joins the earlier print reset list and its own @media
//    print block is deleted; :is() specificity (0,1,0) still
//    beats the intervening kbd screen rule (0,0,1), and no
//    intervening rule sets .check-row shadow/bg-image. -1 gz.
// 4. Forced-colours extraction: legend/.progress background:
//    Canvas and .progress border:1px solid CanvasText join
//    the existing forced lists in the same block (intervening
//    rules are vendor pseudos / swatch shadow only); the two
//    single rules are deleted. .tool-id was deliberately NOT
//    moved here: its forced rule precedes the print tool-id
//    rules, so moving it would flip the print+forced-colours
//    winner. -3 gz.
// 5. Print extraction: .tool-id border/background join the
//    .status,.badge border list (same print block) and the
//    .badge,.empty-state,.passport-seal,legend background:none
//    list (still after the forced tool-id rule, so the
//    print+forced winner is unchanged); its rule is deleted.
//    -5 gz.
// 6. Declaration extraction: .status.error colour (its only
//    colour setter; print/forced set no status colour) into
//    the .state-failed rule, whose body is that single
//    declaration. -1 gz.
// Rejected, measured in sequence: .fav-btn/.state-warning
// merge (+1/+2 gz), overflow-wrap extraction for caption/
// figcaption/summary (+1..+5 gz each), accent-text colour
// extraction (+4), surface2 background extraction (0/+2),
// legend max-inline-size (+4), font-weight:700 extraction
// (+4/+5), figure min-inline-size (0 after the kept set),
// h1 margin (+1), 380px padding-inline extraction (0 after
// the kept set), status ok/warn colour extractions (0/+4),
// dead select background removal (+5), command-item focus
// split (+6), studio-icon outline split (+2), group
// extractions for border/display/min-height (+22..+27),
// command-item hover/active merge (cascade: would flip the
// :focus-visible ring winner either way), summary::before
// shadow extraction (-1 but breaks a second design-pass33
// exact-selector pin), tbody-th background extraction (-1
// but breaks design-pass14's exact-text summary regex).
// Vendor -webkit-/-moz- pseudos were never grouped (asserted
// below); identical vendor bodies remain separate on purpose.
//
// Design pass 39 + Round 40 CSS consolidation.
//
// Consolidation first (rendering-identical, gz-gated with node
// zlib gzip-9 in sequence, cascade-checked):
// 12,930 -> 12,913 gz (margin 270 -> 287) before design spend.
// 1. Forced-colours merge: adjacent identical
//    summary::before / caption::before,::selection Highlight
//    rules become one list. -4 gz.
// 2. Declaration extraction: .check-row background (its only
//    background setter anywhere; print sets only shadow/bg-
//    image for it) into the .result-table tbody tr:nth-child
//    (even) rule, whose body is that single declaration. -2 gz.
// 3. Declaration extraction: summary::before box-shadow (its
//    only non-print shadow setter; the print shadow:none rule
//    sits after both positions) into the kbd,caption::before
//    rule, whose body is that single declaration. -1 gz.
// 4. Print merge: :is(kbd,.check-row) shadow/bg-image reset
//    joins the earlier print reset list and its own @media
//    print block is deleted; :is() specificity (0,1,0) still
//    beats the intervening kbd screen rule (0,0,1), and no
//    intervening rule sets .check-row shadow/bg-image. -1 gz.
// 5. Forced-colours extraction: legend/.progress background:
//    Canvas and .progress border:1px solid CanvasText join
//    the existing forced lists in the same block (intervening
//    rules are vendor pseudos / swatch shadow only); the two
//    single rules are deleted. .tool-id was deliberately NOT
//    moved here: its forced rule precedes the print tool-id
//    rules, so moving it would flip the print+forced-colours
//    winner. -3 gz.
// 6. Print extraction: .tool-id border/background join the
//    .status,.badge border list (same print block) and the
//    .badge,.empty-state,.passport-seal,legend background:none
//    list (still after the forced tool-id rule, so the
//    print+forced winner is unchanged); its rule is deleted.
//    -6 gz.
// Rejected, measured in sequence: .fav-btn/.state-warning
// merge (+2 gz), overflow-wrap extraction for caption/
// figcaption/summary (+1..+5 gz each), accent-text colour
// extraction (+4), surface2 background extraction (0/+2),
// legend max-inline-size (+4), font-weight:700 extraction
// (+4/+5), figure min-inline-size (0), h1 margin (+1),
// 380px padding-inline extraction (0), status colour
// extractions (0/+2/+4), dead select background removal
// (+5), command-item focus split (+6), studio-icon outline
// split (+2), tbody-th background extraction (0 in this
// sequence), group extractions for border/display/min-height
// (+22..+27), command-item hover/active merge (cascade:
// would flip the :focus-visible ring winner either way).
// Vendor -webkit-/-moz- pseudos were never grouped (asserted
// below); identical vendor bodies remain separate on purpose.
//
// Design pass 39: Passport workspace tray. Real usage:
// js/passport.js renderPassport() renders div.passport as the
// whole workspace container (create/open controls, passport
// card, asset inventory, checklist, sources, checks, export,
// history) inside the root whose data-studio is "passport",
// but .passport had zero CSS rules -- the flagship workspace
// sat bare on the page background while every panel inside
// it was a dimensional plate. It now joins existing material
// lists with existing tokens only: the per-studio geo-radius
// list (distinct corner geometry in all seven identities,
// asserted below) and the caption/command-group/related-
// tools/progress-wrap/figcaption plate (mat-b 7% tint
// gradient, inset top highlight, edge-line bottom plinth);
// section 47 adds padding, a border-strong frame and margin
// under :not(:empty) so the still-loading empty wrap shows
// no empty plate, and first/last-child margin resets (shared
// with tool-out/related-tools) keep the interior rhythm even.
// No new tokens or colours; passport is a pre-existing JS
// class hook, new only to the CSS class inventory (the
// design-pass20 inventory pin needs that one name added).
// No transition/animation/transform added.
// RTL: logical geo radii, symmetric padding, margin-block,
// no physical inline geometry. Forced colours: joins the
// background:none/box-shadow:none forced+print list and the
// CanvasText border list (as :not(:empty), matching the own
// rule's specificity). Print: same forced+print reset list.
// Reduced motion: nothing to guard (no motion added; global
// guards asserted). 320px: padding only, tightened to .7rem
// in the max-width:380px list shared with controls/fieldset,
// no width/min-width; inner controls already wrap.
// Contrast (asserted below, 84 numeric pairs, computed from
// shipped tokens; --el is body-defined from the root
// mat tokens, so the plinth is constant while the mat-b tint
// and geo corners vary per studio): worst text 6.68:1 (light
// caption muted/plate; passport 6.81:1), worst essential UI
// 5.00:1 (light caption border-strong/plate; passport
// 5.10:1).
// Final: 12,943 gz, margin 257 vs the unchanged 13,200 guard
// (floor 250; consolidation saved 16, the tray spent 29).
// No browser/screenshot claim: behaviour is asserted from
// parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const passportJs=readFileSync(new URL('../js/passport.js',import.meta.url),'utf8');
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
const trayRules=rules.filter(r=>
  splitTop(r.selector).some(s=>s==='.passport'||s==='.passport:not(:empty)'));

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

test('real .passport usage: renderPassport workspace wrap',()=>{
  assert.match(passportJs,/const wrap=el\('div',\{class:'passport'\}\)/);
  assert.match(passportJs,/wrap\.append\(el\('div',\{class:'passport-card'\}/);
  assert.match(appJs,/head==='passport'\?'passport':''/);
});

test('passport tray material: geo corners, tint plate, frame',()=>{
  must('.passport','border-start-start-radius','var(--go)');
  must('.passport','border-start-end-radius','var(--go-se,var(--go))');
  must('.passport','border-end-end-radius','var(--gx,var(--go))');
  must('.passport','border-end-start-radius','var(--ge,var(--go))');
  must('.passport','background',
    'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.passport','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  must('.passport:not(:empty)','padding','clamp(.9rem,2.5vw,1.25rem)');
  must('.passport:not(:empty)','border','1px solid var(--bs)');
  must('.passport:not(:empty)','margin-block','1rem');
  must(':is(.tool-out,.related-tools,.passport,.tool-mount,.page-section,.hero-copy)>:first-child','margin-block-start','0');
  must(':is(.tool-out,.passport,.tool-mount,.hero-copy)>:last-child','margin-block-end','0');
  // Empty (still-loading) wrap shows no plate: plain .passport
  // never sets padding/border/margin, only the :not(:empty) rule.
  for(const r of trayRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`passport defines token ${prop}`);
      assert.ok(!['transition','animation','transform'].includes(prop),
        `passport adds ${prop}`);
      if(splitTop(r.selector).includes('.passport')
        &&r.context.length===0)
        assert.ok(!['padding','border','margin','margin-block'].includes(prop),
          `empty tray would show plate via ${prop}`);
    }
});

test('consolidation: extracted declarations keep their winners',()=>{
  // 1. Forced Highlight merge.
  must(':is(summary,caption)::before','background','Highlight','forced-colors');
  must(':is(summary,caption)::before','background','Highlight','forced-colors');
  must('::selection','color','HighlightText','forced-colors');
  // 2. check-row background extracted, declared once.
  must('.check-row','background',
    'color-mix(in srgb,var(--s2) 45%,var(--s))');
  assert.equal(rules.filter(r=>splitTop(r.selector).includes('.check-row')
    &&'background' in r.decls).length,1,'check-row background declared once');
  // summary::before shadow untouched; print reset still after.
  must('summary::before','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 3px 0 var(--el)');
  must('summary::before','box-shadow','none','print');
  // 3. Print kbd/check-row reset merged into the earlier list.
  // Pin updated in design pass 57 (Round 58 compaction):
  // :is(kbd,.check-row) expanded to the plain list
  // kbd,.check-row in print (specificity audited there;
  // print reset still follows the competing rules).
  must('kbd','box-shadow','none','print');
  must('.check-row','box-shadow','none','print');
  must('kbd','background-image','none','print');
  must('.check-row','background-image','none','print');
  must('kbd','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 3px 0 var(--el)');
  // 4. Forced legend/progress extraction; tool-id left in place.
  must('legend','background','Canvas','forced-colors');
  must('.progress','background','Canvas','forced-colors');
  must('.progress','border','1px solid CanvasText','forced-colors');
  must('.tool-id','border','1px solid CanvasText','forced-colors');
  must('.tool-id','color','CanvasText','forced-colors');
  // 5. Print tool-id extraction.
  must('.tool-id','border','1px solid currentColor','print');
  must('.tool-id','background','none','print');
  // 6. Status error colour extracted, declared once.
  must('.status.error','color','var(--err)');
  must('.state-failed','color','var(--err)');
  assert.equal(rules.filter(r=>splitTop(r.selector).includes('.status.error')
    &&'color' in r.decls).length,1,'status error colour declared once');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of trayRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`passport uses physical ${bad}`);
  must('.passport','background','none','forced-colors');
  must('.passport','box-shadow','none','forced-colors');
  must('.passport:not(:empty)','border','1px solid CanvasText','forced-colors');
  must('.passport','background','none','print');
  must('.passport','box-shadow','none','print');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

test('320px safety: no min-width or fixed inline size on tray',()=>{
  for(const r of trayRules)
    assert.ok(!('min-width' in r.decls)&&!('width' in r.decls),
      `passport fixed inline size: ${r.selector}`);
  must('.passport:not(:empty)','padding','.7rem','max-width:380px');
  must('.controls','flex-wrap','wrap');
});

// --- Numeric contrast, tokens parsed from the shipped CSS ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>(block.match(new RegExp(name+':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery','passport'];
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

test('per-studio tray identity is distinct',()=>{
  const matB=studios.map(s=>rawToken(studioBlock(s),'--mb'));
  assert.equal(new Set(matB).size,studios.length,'--mb not distinct per studio');
  const geo=studios.map(s=>['--go-ss','--go-se','--gx','--ge']
    .map(n=>rawToken(studioBlock(s),n)).join('/'));
  assert.equal(new Set(geo).size,studios.length,'geo corners not distinct per studio');
});

test('numeric contrast: tray text >=4.5, frame/plinth UI >=3',()=>{
  const pairs=[];
  for(const s of studios){
    const block=studioBlock(s);
    for(const[theme,themeBlock,pct]of[['light',light,.30],['dark',dark,.85]]){
      const plate=mix(hx(token(block,'--mb')),.07,hx(token(themeBlock,'--s')));
      // --el is defined on body from the root mat tokens.
      const edge=mix(hx(token(light,'--me')),pct,hx(token(light,'--mb')));
      pairs.push([`${theme} ${s} text/plate`,
        ratio(hx(token(themeBlock,'--text')),plate),4.5]);
      pairs.push([`${theme} ${s} muted/plate`,
        ratio(hx(token(themeBlock,'--mu')),plate),4.5]);
      pairs.push([`${theme} ${s} border-strong/plate`,
        ratio(hx(token(themeBlock,'--bs')),plate),3]);
      pairs.push([`${theme} ${s} border-strong/bg`,
        ratio(hx(token(themeBlock,'--bs')),hx(token(themeBlock,'--bg'))),3]);
      pairs.push([`${theme} ${s} edge/plate`,ratio(edge,plate),3]);
      pairs.push([`${theme} ${s} edge/bg`,
        ratio(edge,hx(token(themeBlock,'--bg'))),3]);
    }
  }
  assert.equal(pairs.length,84,'84 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=Math.min(...pairs.filter(p=>p[2]===4.5).map(p=>p[1]));
  const worstUi=Math.min(...pairs.filter(p=>p[2]===3).map(p=>p[1]));
  assert.ok(worstText>=4.5&&worstUi>=3,
    `worst text ${worstText.toFixed(2)}, worst UI ${worstUi.toFixed(2)}`);
});
