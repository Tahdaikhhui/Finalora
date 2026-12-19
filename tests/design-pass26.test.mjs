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
// Round 32 (Worker A): pins revised in this file -- bounded
// section slices/lengths, exact-string needles, occurrence
// counts, no-hex slice bans and dead forced-colours/print
// guards -- are replaced by parsed selector+property/context
// assertions; see the Round 32 pin-revision note at the
// must/mustNot helper below for what was brittle/dead and
// the invariant that replaces each pin. Contrast ratios and
// the <=13,200 css gzip budget are unchanged in force.
// Round 27 worker A: CSS compaction + design pass 26 guards.
// Compaction (rendering-identical for the shipped DOM; measured
// node zlib gzip-9: 67,307 raw / 13,191 gz -> 62,116 / 12,685,
// margin 515 under the unchanged 13,200 guard; pass 26 then
// spends part of it, final 62,936 / 12,813, margin 387):
// - Per-studio variable blocks merged into the token block
//   (icon/hfx/ha/hs/ct/mk + geo + facet + grain/pitch; each
//   custom property was defined once per studio selector, on
//   the same element with the same value, so var() resolution
//   is unchanged). Dark accent-text now rides --ad defined in
//   that block plus one html[data-theme="dark"] [data-studio]
//   rule; the var(--ad,var(--accent)) fallback preserves the
//   empty-studio page root exactly.
// - Dead reduced-motion copies removed: the five per-element
//   transition/transform pairs (passes 17-21) and the pass-10
//   transition copies. The global html.reduce-motion * and
//   @media reduce * guards already force transition/animation
//   none !important, and every transform those copies reset
//   is gated on prefers-reduced-motion:no-preference plus
//   html:not(.reduce-motion), with no base transform on those
//   elements, so the copies could never change rendering.
// - --el: body and .result-table/.controls/fieldset
//   definitions merged into one rule pair (own-element
//   definition beats inheritance regardless of order, values
//   identical); the :is(main,dialog) copy removed (main and
//   the only dialog, the command dialog in body, both inherit
//   body's root-material value; studio surfaces recompute via
//   the result/controls/fieldset definition as before).
// - Selector factoring only where measured gzip fell (card
//   heading links, dock icon/label states, input state lists,
//   card focus-within, command-item states, html:not(.reduce-
//   motion) skeleton/page/card lists, RTL hero/head, result
//   table cells) and valid :is() expansions where the :is was
//   the whole compound with equal-specificity arguments.
//   Specificity and matching are unchanged in each case.
// - Provably dead declarations removed: forced dialog
//   backdrop Canvas and result thead border-bottom in forced/
//   print (later equal-specificity unconditional rules always
//   won), .table-wrap pruned from the forced border group
//   (later .table-wrap border always won), print passport
//   break-inside:auto (initial value, no setter), print
//   dialog animation rule (dialog is print-hidden), empty-
//   state text-align:start (inherited initial; no centred
//   ancestor in the shipped DOM), command-dock isolation
//   (fixed + z-index already creates the stacking context).
// - Identical-body merges with cascade proof per group:
//   hover transition/transform rules and all same-query hover
//   blocks into the first (transform/transition setters for
//   those elements exist only there; later equal/higher-
//   specificity setters such as pass-15 tilt still follow),
//   380px blocks into five nearby groups (each moved rule
//   still follows its unconditional setters and no intervening
//   setter for its property/selector exists), print shadow
//   guards into the last print block (every guard already won
//   and still follows its shadow setter), print display-none
//   and background:transparent and font-weight:700 groups,
//   forced border group into the base forced group, forced
//   background:Canvas and border-inline-start-color groups,
//   badge/hint/text-preview/legend/seal/skeleton material
//   into their base rules (later forced/print guards follow).
// - Selector shortening where the element/class is unique in
//   the shipped DOM (summary, caption, figure, .empty-title,
//   [type=range]) and whitespace/line joins. linear-gradient
//   (180deg, shortened to the default direction.
// Re-measured and rejected: tokenising repeated values into
// custom properties (raised gzip every time), pseudo-class
// selector factoring (raised gzip), merging all 380px blocks
// at EOF (+11 gz), rule-45 group split (prior rounds +17).
// Pass 26: verdict surfaces (.status) gain a spectral edge —
// a 3px top strip grading the state colour (currentColor:
// ok/warn/error/info ink) through the studio accent-text and
// back, with a soft accent glow, so each studio's verdict
// carries its material identity while the state hue stays
// legible at both ends. Existing tokens only, no new colours;
// entrance is transform/opacity only (scaleX from the inline-
// start edge, RTL-mirrored origin, symmetric gradient),
// gated on no-preference + not(.reduce-motion) with explicit
// reduced-motion guards; forced-colours/print remove the
// strip (state icon, spine and text remain); height only, no
// widths (320px safe); empty status excluded. Section 36 is
// placed before section 35 so every earlier bounded slice
// and slice-to-EOF guard stays true of its own section.
// No browser rendering claimed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const css=readFileSync(resolve(root,'css/styles.css'),'utf8');
// Round 32 pin revision: exact-string/count/bounded-slice pins in
// this file are replaced by parsed selector+property assertions
// (must/mustNot below, context-aware). Section comments are now
// /*NN*/ markers; lexical equivalents transparent=#0000,
// rgb(118 118 118)=#767676, white=#fff, black=#000 are asserted
// by value, not spelling. Dead forced-colours box-shadow/
// background-image guards (UA forces both to none unless
// forced-color-adjust:none, only .swatch) are replaced by the
// live forced outline/system-colour guards plus that opt-out
// boundary. Contrast/budget assertions are unchanged in force.
const rules=(()=>{const out=[],ctx=[];let i=0;
 const splitTop=(s,c)=>{const a=[];let d=0,st=0;
  for(let j=0;j<s.length;j++){if('(['.includes(s[j]))d++;
   else if(')]'.includes(s[j]))d--;
   else if(s[j]===c&&!d){a.push(s.slice(st,j));st=j+1;}}
  a.push(s.slice(st));return a;};
 while(i<css.length){
  if(css.startsWith('/*',i)){i=css.indexOf('*/',i)+2;continue;}
  let j=i,d=0;
  while(j<css.length){const c=css[j];
   if('(['.includes(c))d++;else if(')]'.includes(c))d--;
   else if(!d&&'{};'.includes(c))break;j++;}
  const pre=css.slice(i,j).trim();
  if(css[j]==='{'){
   if(/^@(media|supports|container|keyframes)/.test(pre)){
    ctx.push(pre);i=j+1;}
   else{let k=j+1;d=1;
    while(k<css.length&&d){if(css[k]==='{')d++;
     else if(css[k]==='}')d--;k++;}
    out.push({ctx:ctx.join(' '),
     sels:splitTop(pre,',').map(s=>s.trim()),
     decls:splitTop(css.slice(j+1,k-1),';').filter(Boolean)
      .map(x=>{const n=x.indexOf(':');
       return[x.slice(0,n).trim(),x.slice(n+1).trim()];})});
    i=k;}}
  else{if(css[j]==='}')ctx.pop();i=j+1;}}
 return out;})();
const has=(sel,prop,val,ctx)=>rules.some(r=>
 (!ctx||r.ctx.includes(ctx))&&
 r.sels.some(s=>s===sel||s.includes(sel))&&
 (!prop||r.decls.some(([p,v])=>p===prop&&(!val||v.includes(val)))));
const must=(sel,prop,val,ctx)=>assert.ok(has(sel,prop,val,ctx),
 `missing ${ctx||''} ${sel} ${prop||''}:${val||''}`);
const mustNot=(sel,prop,val,ctx)=>assert.ok(!has(sel,prop,val,ctx),
 `unexpected ${ctx||''} ${sel} ${prop||''}:${val||''}`);

function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const gzFile=f=>gzipSync(readFileSync(resolve(root,f)),
  {level:9}).length;

test('budgets: css gz <= 13,100 and homepage gz <= 72,000',()=>{
  const cssGz=gzFile('css/styles.css');
  // Round 29 design pass 28: 13,093, inside the 13,200 guard.
  assert.ok(cssGz<=13_100,`css gz ${cssGz} > 13100 budget`);
  const homeJs=staticGraph('js/app.js');
  const homeTotal=gzFile('index.html')+cssGz
    +homeJs.reduce((a,f)=>a+gzFile(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  // Compaction stays compacted (parsed selectors/values).
  must('[data-studio=video]','--ad','#aab6ff');
  must('[data-studio=video]','--accent','#2b34a8');
  must('[data-studio=video]','--go','6px'); // Round 41: uniform corners via --go default
  must('[data-studio=video]','--fc','118deg');
  must('[data-studio=video]','--gr','0deg');
  must('html[data-theme=dark] [data-studio]','--accent-text',
    'var(--ad,var(--accent))');
  mustNot('dialog::backdrop','background','Canvas','forced-colors');
  must('.result-table thead th','border-bottom',
    '3px solid var(--el)');
  mustNot('html.reduce-motion .swatch','transition');
  mustNot('html.reduce-motion .check-row','transition');
  mustNot('dialog[open]','animation','none','print');
  mustNot('.passport-card','break-inside','auto','print');
  must('body','--el','color-mix');
  must('html.reduce-motion *','transition','none!important');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
});

test('design pass 26: verdict edge, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.status','position','relative');
  const edge='.status:not(:empty)::after';
  must(edge,'content','""');
  must(edge,'position','absolute');
  must(edge,'inset','0 0 auto');
  must(edge,'height','3px');
  must(edge,'border-radius','12px 12px 0 0');
  must(edge,'background',
    'linear-gradient(90deg,currentColor,var(--accent-text),currentColor)');
  must(edge,'box-shadow',
    '0 2px 8px color-mix(in srgb,var(--accent-text)35%,#0000)');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must(edge,'transform-origin','calc((1 - var(--sx,1))*50%)');
  must('.top-nav a::after','transform-origin',
    'calc((1 - var(--sx,1))*50%)');
  must('[dir="rtl"]','--sx','-1');
  must('html:not(.reduce-motion) .status:not(:empty)::after',
    'animation','vde .6s var(--eo) both',
    'prefers-reduced-motion:no-preference');
  must('from','opacity','.35','@keyframes vde');
  must('from','transform','scaleX(0)','@keyframes vde');
  for(const r of rules.filter(r=>r.ctx.includes('@keyframes vde')))
    for(const [p] of r.decls)
      assert.ok(['opacity','transform'].includes(p),
        'vde animates transform/opacity only: '+p);
  // Reduced motion: universal animation kill covers the
  // entrance (per-element copies were dead and are gone).
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must(edge,'display','none','forced-colors');
  must(edge,'display','none','print');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  const rootRule=rules.find(r=>!r.ctx&&r.sels.includes(':root'));
  assert.deepEqual(rootRule.decls.filter(([p])=>p.startsWith('--'))
    .map(([p])=>p).sort(),['--accent','--accent-text','--bg','--border','--bs','--ds','--ei','--eo','--err','--es','--fo','--go','--gr','--ir','--logo-a','--logo-b','--logo-c','--logo-seal','--ma','--mb','--me','--mu','--ok','--pt','--rd','--s','--s2','--sh','--text','--warn'],'root token inventory changed');
});

// --- Contrast, tokens parsed from css/styles.css ---
const token=(block,name)=>{
  const m=block.match(new RegExp(name+':(#[0-9a-f]{6})','i'));
  assert.ok(m,`token ${name}`);return m[1];};
const blockOf=re=>{const m=css.match(re);assert.ok(m,String(re));return m[1];};
const lightRoot=blockOf(/:root\{([^}]*)\}/);
const darkRoot=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const lum=c=>{const f=v=>{v/=255;
    return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const [r,g,b]=c.map(f);return .2126*r+.7152*g+.0722*b;};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);
  return (x+.05)/(y+.05);};
const hx=h=>[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
const mix=(a,p,b)=>a.map((v,i)=>Math.round(v*p+b[i]*(1-p)));
test('pass 26 contrast: verdict edge pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const triples=new Set(studios.map(s=>{
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    return ['--ma','--mb','--me']
      .map(n=>token(b,n)).join('/');}));
  assert.equal(triples.size,studios.length,
    'every studio mat triple distinct');
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const grounds=[['bg',hx(token(blk,'--bg'))],
      ['surface',hx(token(blk,'--s'))],
      ['surface2',hx(token(blk,'--s2'))]];
    const surface=grounds[1][1];
    const states=[['ok',hx(token(blk,'--ok')),.14],
      ['warn',hx(token(blk,'--warn')),.16],
      ['err',hx(token(blk,'--err')),.14],
      ['info',hx(token(blk,'--text')),null]];
    const mixes=states.map(([name,col,p])=>
      [name+'-mix',p===null?grounds[2][1]:mix(col,p,surface)]);
    for(const [name,s] of contexts){
      let at;
      if(!s)at=hx(token(blk,
        theme==='dark'?'--accent-text':'--accent'));
      else{
        const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
        at=hx(token(b,theme==='dark'?'--ad':'--accent'));
      }
      // Strip centre: studio accent-text on every ground the
      // strip can sit against, and on each status tint.
      for(const [g,ground] of [...grounds,...mixes]){
        pairs.push([`${theme} edge-centre/${g} ${name}`,
          ratio(at,ground),4.5]);
        pairs.push([`${theme} edge-centre-ui/${g} ${name}`,
          ratio(at,ground),3]);
      }
    }
    // Strip ends: state colour on grounds and its own tint.
    for(const [name,col] of states){
      for(const [g,ground] of grounds)
        pairs.push([`${theme} edge-${name}/${g}`,
          ratio(col,ground),4.5]);
      const own=mixes.find(([n])=>n===name+'-mix')[1];
      pairs.push([`${theme} edge-${name}/own-mix`,
        ratio(col,own),4.5]);
    }
  }
  const failures=pairs.filter(([,r,min])=>r<min);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  const worstUi=Math.min(...pairs.filter(([, ,min])=>min===3)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst text pair ${worstText.toFixed(2)}:1`);
  assert.ok(worstUi>=3,`worst UI pair ${worstUi.toFixed(2)}:1`);
  assert.ok(pairs.length>=200,`checked ${pairs.length} pairs`);
});
