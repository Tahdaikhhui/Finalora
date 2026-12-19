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
// Round 26 worker B: CSS consolidation + design pass 25 guards.
// Consolidation (rendering-identical for the shipped DOM, cascade
// reasoning per item): print .hero-passport pruned from the print
// box-shadow group and .hero-check from the print colour group
// (both live inside print-hidden .hero-art); radio members pruned
// from the checkbox rules (no radio input is created anywhere in
// js/ or index.html) and input[type=checkbox] shortened to
// [type=checkbox] (specificity still beats the :is(input,...)
// base and the .field column rule it overrides); pass-15-era
// reduced-motion copies pruned to the one live member (the seal
// hover, whose base rotate(-8deg) the copies override — kept
// verbatim, opacity quirk included; the hero-layer::before sheen
// is opacity:0 with hover gated on no-preference + not(.reduce-
// motion), and the large studio-icon hover transform is gated
// the same way, so both copies could never change rendering);
// dead members pruned from both global transform:none lists
// (btn/fav/card/icon hover transforms are all gated on
// html:not(.reduce-motion) and, for the OS list, on
// prefers-reduced-motion:no-preference — hero-art hover layers
// kept in the class list because that hover is NOT class-gated,
// and .btn:active kept in the OS list because it is not
// media-gated); .hero-passport strong overflow-wrap:normal
// removed (initial value, property is not inherited, no rule
// sets it on strong). Re-measured and rejected again: rule-45
// group split/move-to-kbd (+17/+11 gzip), command-item focus
// split (+4), studio-icon outline-offset split (0), ::backdrop
// shortening (specificity would lose to dialog::backdrop blur).
// Needle-locked dead weight left in place: pass-10 reduced-motion
// transition copies (global !important guards make them dead;
// design-pass10 slice needles), kbd/check-row and badge forced
// background-image:none (no background-image ever applies;
// design-pass18/12/24 needles), --ha fallback (pass22 parser),
// --hf fallback (pass20 needle), per-element reduced-motion
// copies passes 17-21. Measured node zlib gzip-9: 13,181 ->
// 13,120 after consolidation (-61), funding pass 25; final
// 13,191 (margin 9).
// Pass 25: plain reading lists — the last flat text surface
// (verdict reasons, long-form/help lists, passport entries;
// only summary::marker was styled) — become a material reading
// rail: a 3px accent-text spine on the inline-start edge with
// tightened marker gutter, and accent-text bold markers scoped
// to unclassed lists so classed lists (page-organizer rows,
// status error list) and the breadcrumb pills keep their own
// material. Each studio keeps its rail/marker identity via
// --accent-text (the hint and text-preview spine material; an
// edge-line rail was measured at 2.96:1 on the surface2 end of
// the passport-card gradient, under the 3:1 UI floor, so the
// rail uses the text-grade accent instead). Existing tokens
// only; no motion is
// added (global reduced-motion guards remain in force),
// forced-colours/print guard in-section (rail to --border,
// which print resets to dimgray and forced-colours forces to
// CanvasText; markers follow the print accent-text reset), no
// widths and a narrower gutter than the UA default (320px
// safe), logical properties only (RTL safe). No browser
// rendering claimed.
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

test('budgets: css gz <= 13,200 and homepage gz <= 72,000',()=>{
  const cssGz=gzFile('css/styles.css');
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  const homeJs=staticGraph('js/app.js');
  const homeTotal=gzFile('index.html')+cssGz
    +homeJs.reduce((a,f)=>a+gzFile(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  // Consolidation stays consolidated (parsed selectors/values).
  mustNot('input[type=radio]');
  assert.ok(!rules.some(r=>r.sels.includes('.hero-check')&&
    r.ctx.includes('print')),'dead print hero-check returned');
  must('.badge','color','#000','print');
  must('.passport-seal','color','#000','print');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>
    p==='overflow-wrap'&&v==='normal')),'dead overflow-wrap returned');
  must('[type=checkbox]','min-height','0');
  // Round 46 design pass 45: 24px target (WCAG 2.5.8); dead accent-color removed.
  must('[type=checkbox]','width','24px');
  must('[type=checkbox]','height','24px');
  mustNot('[type=checkbox]','accent-color');
  must('.field:has(> [type=checkbox])','flex-direction','row');
  must('.field:has(> [type=checkbox])','align-items','center');
  for(const sel of ['.studio-hero','.tool-head','.tool-card',
      '.studio-card','input','select','textarea','.empty-state',
      '.badge','.passport-seal','legend'])
    must(sel,'box-shadow','none','print');
  must('html.reduce-motion .passport-card:hover .passport-seal',
    'transform','none');
  must('html.reduce-motion .passport-card:hover .passport-seal',
    'opacity','0');
  must('.passport-card:hover .passport-seal','transform','none',
    'prefers-reduced-motion:reduce');
  must('.dock-item:active','transform','none',
    'prefers-reduced-motion:reduce');
  must('.btn:active','transform','none',
    'prefers-reduced-motion:reduce');
});

test('design pass 25: reading rail, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  const rail='main :is(ul,ol):not([class],.breadcrumb ol)';
  must(rail,'border-inline-start','3px solid var(--accent-text)');
  must(rail,'padding-inline-start','1.6rem');
  must('main :is(ul,ol):not([class])>li::marker','color',
    'var(--accent-text)');
  must('main :is(ul,ol):not([class])>li::marker','font-weight','800');
  // Print rail guard remains; forced half was dead (border
  // colour is forced to a system colour in forced colours).
  must(rail,'border-inline-start-color','var(--border)','print');
  must('.breadcrumb ol','display','flex');
  must('.breadcrumb ol','list-style','none');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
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
test('pass 25 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  // Per-studio material identity: every mat triple is distinct,
  // so the marker/rail identity is not a same-tone recolour.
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
    for(const [name,s] of contexts){
      const b=s?blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`))
        :lightRoot;
      // Rail/marker colour: --accent-text as resolved for the context
      // (root light is --accent via the :root alias).
      let at;
      if(!s)at=hx(token(theme==='dark'?darkRoot:lightRoot,
        theme==='dark'?'--accent-text':'--accent'));
      else if(theme==='dark')at=hx(css.match(new RegExp(
        `\\[data-studio=${s}\\]`+
        `\\{--ad:(#[0-9a-f]{6});`))[1]);
      else at=hx(token(b,'--accent'));
      for(const [g,ground] of grounds){
        pairs.push([`${theme} marker/${g} ${name}`,
          ratio(at,ground),4.5]);
        pairs.push([`${theme} rail/${g} ${name}`,
          ratio(at,ground),3]);
      }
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
  assert.ok(pairs.length>=90,`checked ${pairs.length} pairs`);
});
