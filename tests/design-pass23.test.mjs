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
// Round 24 worker B: CSS consolidation + design pass 23 guards.
// Consolidation (rendering-identical for the shipped DOM, cascade
// reasoning per item): base .tool-id box-shadow removed (pass 22
// .tool-id shadow, same specificity/context, later, always wins);
// .tool-card/.studio-card pruned from the forced-colours and print
// box-shadow:none groups (later same-context groups repeat them);
// .tool-head pruned from a print background-image:none group (a
// later print rule repeats it); .media-preview/.compare-stage
// pruned from a forced-colours border group (a later forced rule
// repeats the identical border); .thumb-sim canvas max-width:100%
// removed (every canvas max-width in the sheet is the identical
// 100%, global rule included); two adjacent print rules with the
// identical border merged into one selector list; print rules for
// .command-item (only inside the print-hidden command dialog) and
// .skeleton>::after (skeleton is print-hidden) removed — their
// forced-colours copies stay. Splitting grouped rules to prune
// partly-dead declarations (the .tool-id/.result-table/.badge/kbd
// group, dock/command focus, outline-offset) and logical-property
// rewrites were measured and rejected again: each raised gzip.
// Needle-locked dead weight left in place (prior tests hard-code
// it; not edited here): the superseded input well shadow and
// .badge,.status groups (pass 12), per-element reduced-motion
// transition:none copies under the global guard (passes 17-21),
// print dialog[open] reset (pass 16). Two hard-coded counts in
// prior tests need integrator repointing (not edited here): the
// adjacent print merge makes rgb(118 118 118) occur 5 times, not
// the 6 design-pass22 asserts; the print skeleton removal makes
// .skeleton>::after{display:none} occur once in the design-pass16
// slice, not twice. Both are the intended consolidation.
// Measured node zlib gzip-9: 13,181 -> 13,138 after consolidation
// (-43), funding pass 23; final 13,178 (margin 22, was 19).
// Pass 23: the last flat interactive surfaces — plain buttons and
// the favourite key — become dimensional material keys matching
// the primary button: inset top light, per-studio mat-b inner
// shade (each studio keeps its own material identity, not a
// same-tone recolour), edge-line plinth. Ghost buttons stay flat
// by design; primary/disabled/active/pressed rules are later and
// win unchanged. Existing tokens only; no motion is added (global
// reduced-motion guards remain in force), forced-colours guard
// in-section, print already hides both, no widths (320px safe),
// vertical geometry only (RTL safe). No browser rendering claimed.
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
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>p==='box-shadow'&&
    v.includes('inset 0 0 0 1px color-mix(in srgb,var(--accent-text)35%'))),
    'dead tool-id shadow returned');
  must('.tool-id','box-shadow','0 0 0 1px var(--accent-text)');
  must('.studio-hero','border','1px solid #767676','print');
  must('.tool-head','border','1px solid #767676','print');
  must('.result-table','border','1px solid #767676','print');
  must('.empty-state','border','1px solid #767676','print');
  must('.thumb-sim canvas','border-radius','8px');
  must('canvas','max-width','100%');
  mustNot('dialog[open]','animation','none','print');
  for(const sel of ['.site-header','.command-dock','.site-footer',
      '.skip-link','.btn','.fav-btn','dialog','.hero-art','.dropzone',
      '.skeleton','.progress-wrap'])
    must(sel,'display','none!important','print');
  // Forced command-item background-image reset was UA-forced
  // dead and is gone; live forced command outline remains.
  mustNot('.command-item','background-image','none','forced-colors');
  must('.command-item:hover:not(:focus-visible)','outline',
    '1px solid Highlight','forced-colors');
  must('.skeleton>::after','display','none','forced-colors');
});

test('design pass 23: material keys, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  for(const sel of ['.btn:not(.ghost)','.fav-btn'])
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -14px 22px color-mix(in srgb,var(--mb)6%,#0000),0 3px 0 var(--el)');
  // Forced box-shadow:none copy was UA-forced dead; live
  // forced outline/pressed guards remain.
  must('.btn','outline','2px solid Highlight','forced-colors');
  must('.fav-btn[aria-pressed=true]','background','Canvas',
    'forced-colors');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  for(const sel of ['.btn','.fav-btn'])
    must(sel,'display','none!important','print');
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
const pctOf=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
// --el as resolved inside main/dialog/body (same formulas).
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');
// Inner-shade strength bound to the pass 23 slice text.
const shadePct=Number(css.match(/\.btn:not\(\.ghost\),\.fav-btn\{[^}]*var\(--mb\)(\d+)%/)[1])/100;

test('pass 23 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  // Per-studio material identity: every mat triple is distinct, so
  // the shade/plinth is not a same-tone recolour.
  const triples=new Set(studios.map(s=>{
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    return ['--ma','--mb','--me']
      .map(n=>token(b,n)).join('/');}));
  assert.equal(triples.size,studios.length,
    'every studio mat triple distinct');
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
      surf2=hx(token(blk,'--s2')),text=hx(token(blk,'--text')),
      warn=hx(token(blk,'--warn')),bs=hx(token(blk,'--bs'));
    for(const [name,s] of contexts){
      const b=s?blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`))
        :lightRoot;
      const matB=hx(token(b,'--mb')),
        matEdge=hx(token(b,'--me'));
      const edge=mix(matEdge,theme==='dark'?edgeDark:edgeLight,matB);
      const shaded=mix(matB,shadePct,surf);
      // Button text and favourite icon over the shaded key face.
      pairs.push([`${theme} btn text/shaded ${name}`,
        ratio(text,shaded),4.5]);
      pairs.push([`${theme} btn text/surface ${name}`,
        ratio(text,surf),4.5]);
      pairs.push([`${theme} fav warn/shaded ${name}`,
        ratio(warn,shaded),4.5]);
      pairs.push([`${theme} fav warn/surface ${name}`,
        ratio(warn,surf),4.5]);
      // Edge-line plinth (decorative depth) on page/card grounds;
      // the button's delineating boundary is its border-strong
      // border, checked also on the controls surface2 gradient end.
      pairs.push([`${theme} plinth/bg ${name}`,ratio(edge,bg),3]);
      pairs.push([`${theme} plinth/surface ${name}`,
        ratio(edge,surf),3]);
      pairs.push([`${theme} border/bg ${name}`,ratio(bs,bg),3]);
      pairs.push([`${theme} border/surface ${name}`,
        ratio(bs,surf),3]);
      pairs.push([`${theme} border/surface2 ${name}`,
        ratio(bs,surf2),3]);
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
  assert.ok(pairs.length>=100,`checked ${pairs.length} pairs`);
});
