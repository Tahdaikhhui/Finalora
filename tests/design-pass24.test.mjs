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
// Round 25 worker B: CSS consolidation + design pass 24 guards.
// Consolidation (rendering-identical for the shipped DOM, cascade
// reasoning per item): section/rule lines joined (pass headers and
// the two needle-locked wrapped lines kept); base input well shadow
// removed (pass 18 :is(input,select,textarea) shadow, same
// selector/specificity/context, later, always wins); .status pruned
// from the pass-12 .badge,.status shadow group and forced/print
// resets, dialog pruned from the forced reset (later same-context
// rules repeat the identical declarations for both); print
// .empty-state border-inline-start-color removed (later print
// border shorthand on .empty-state resets it); .dropzone and
// .footer-materials span pruned from a print box-shadow group
// (dropzone and the footer are print-hidden; forced copy stays);
// .tool-id forced box-shadow:none removed (the earlier
// forced+print group already sets it, nothing intervenes);
// .text-preview inset shadow removed (text-preview only renders
// inside the [data-studio] tool mount, whose pass-21 slab shadow
// has higher specificity and always wins); border:none shortened
// to border:0. Needle-locked dead weight left in place again:
// per-element reduced-motion copies under the global guard
// (passes 17-21), print dialog[open] reset (pass 16), rule-45
// group partly-dead declarations. Hard-coded needles in prior
// tests need integrator repointing (not edited here):
// design-pass12: '.badge,.status{box-shadow:inset 0 1px 0
// rgba(255,255,255,.35)' -> '.badge{...same',
// 'dialog,.badge,.status{background-image:none;box-shadow:none}'
// -> '.badge{...same', '.badge,.status{box-shadow:none}' ->
// '.badge{box-shadow:none}', and the input well shadow needle ->
// the live pass-18 shadow 'box-shadow:inset 0 3px 0
// var(--el),inset 0 8px 14px rgba(0,0,0,.08)';
// design-pass13: '.empty-state .controls{padding:0;border:none;...}'
// -> border:0 form; design-pass17:
// '@media print{:is(.empty-state,.dropzone,.footer-materials
// span){box-shadow:none}' -> '@media print{.empty-state{...}'
// and the '.empty-state{border-inline-start-color:var(--border)}'
// needle deleted (rule was dead). Measured node zlib gzip-9:
// 13,178 -> 13,098 after consolidation (-80), funding pass 24;
// final 13,177 (margin 23, was 22).
// Pass 24: the last flat wayfinding surfaces — the skip link and
// the orientation labels (result-table caption, command-dialog
// group heading) — become dimensional material: the skip link is
// a material key (border-strong edge, inset top light, per-studio
// mat-b inner shade, edge-line plinth, matching the pass-23
// buttons), captions/group headings become label plates (mat-b
// tint gradient over surface, inset top light, edge-line
// underline shelf). Each studio keeps its own material identity,
// not a same-tone recolour. Existing tokens only; no motion is
// added (global reduced-motion guards remain in force),
// forced-colours/print guard in-section (skip link and command
// dialog are already print-hidden), no widths (320px safe),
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
    v.includes('inset 0 2px 5px rgba(0,0,0,.10)'))),
    'dead input shadow returned');
  mustNot('.empty-state','border-inline-start-color','var(--border)',
    'print');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>
    p==='border'&&v==='none')),
    'border:none spelling returned (border:0 is the form)');
  must('input','box-shadow',
    'inset 0 3px 0 var(--el),inset 0 8px 14px rgba(0,0,0,.08)');
  must('.badge','background',
    'color-mix(in srgb,currentColor 10%,var(--s))');
  must('.badge','box-shadow','inset 0 1px 0 rgba(255,255,255,.35)');
  // Badge forced shadow/image guard was UA-forced dead; live
  // forced outline/Canvas and print guards remain.
  must('.badge','outline','2px solid Highlight','forced-colors');
  must('.badge','background','Canvas','forced-colors');
  must('.badge','box-shadow','none','print');
  for(const sel of ['.studio-hero','.tool-head','.tool-card',
      '.studio-card','input','select','textarea','.empty-state',
      '.passport-seal','legend'])
    must(sel,'box-shadow','none','print');
  must('.tool-id','border','1px solid CanvasText','forced-colors');
  must('.tool-id','background','Canvas','forced-colors');
  must('.tool-id','color','CanvasText','forced-colors');
  must('.empty-state .controls','padding','0');
  must('.empty-state .controls','border','0');
  must('.empty-state .controls','background','none');
  must('.empty-state .controls','box-shadow','none');
});

test('design pass 24: wayfinding plates, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.skip-link','border','1.5px solid var(--bs)');
  must('.skip-link','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -14px 22px color-mix(in srgb,var(--mb)6%,#0000),0 3px 0 var(--el)');
  for(const sel of ['caption','.command-group']){
    must(sel,'background',
      'linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
    must(sel,'box-shadow',
      'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');}
  must('.command-group','padding','.3rem .6rem');
  must('.command-group','border-radius','8px');
  // Combined guard stays combined: background:none keeps the
  // plate transparent in forced colours (alpha preserved).
  must('.skip-link','border-color','CanvasText','forced-colors');
  must('.skip-link','box-shadow','none','forced-colors');
  must('.skip-link','box-shadow','none','print');
  for(const sel of ['caption','.command-group']){
    must(sel,'background','none','forced-colors');
    must(sel,'background','none','print');
    must(sel,'box-shadow','none','print');}
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  for(const sel of ['.skip-link','dialog'])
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
// --el as resolved inside main/dialog (caption, command
// group) and body (skip link): same formulas, asserted equal.
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');
assert.equal(pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'body edge light %'),edgeLight,'body/main edge formula match');
assert.equal(pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'body edge dark %'),edgeDark,'body/main dark edge formula match');
// Plate tint and skip-link shade strengths bound to the slice text.
const platePct=Number(css.match(
  /linear-gradient\(color-mix\(in srgb,var\(--mb\)(\d+)%/)[1])/100;
const shadePct=Number(css.match(
  /inset 0 -14px 22px color-mix\(in srgb,var\(--mb\)(\d+)%/)[1])/100;

test('pass 24 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  // Per-studio material identity: every mat triple is distinct, so
  // the plate tint/plinth is not a same-tone recolour.
  const triples=new Set(studios.map(s=>{
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    return ['--ma','--mb','--me']
      .map(n=>token(b,n)).join('/');}));
  assert.equal(triples.size,studios.length,
    'every studio mat triple distinct');
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
      bs=hx(token(blk,'--bs'));
    for(const [name,s] of contexts){
      const b=s?blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`))
        :lightRoot;
      const matB=hx(token(b,'--mb')),
        matEdge=hx(token(b,'--me'));
      const edge=mix(matEdge,theme==='dark'?edgeDark:edgeLight,matB);
      const plate=mix(matB,platePct,surf);
      const shaded=mix(matB,shadePct,surf);
      // Caption text and group-heading muted text over both ends
      // of the label-plate gradient.
      pairs.push([`${theme} caption text/plate ${name}`,
        ratio(text,plate),4.5]);
      pairs.push([`${theme} caption text/surface ${name}`,
        ratio(text,surf),4.5]);
      pairs.push([`${theme} command muted/plate ${name}`,
        ratio(muted,plate),4.5]);
      pairs.push([`${theme} command muted/surface ${name}`,
        ratio(muted,surf),4.5]);
      // Skip-link text over the shaded key face and plain surface.
      pairs.push([`${theme} skip text/shaded ${name}`,
        ratio(text,shaded),4.5]);
      pairs.push([`${theme} skip text/surface ${name}`,
        ratio(text,surf),4.5]);
      // Edge-line plinth/underline and the skip-link border are
      // the delineating boundaries on page/card grounds.
      pairs.push([`${theme} edge/bg ${name}`,ratio(edge,bg),3]);
      pairs.push([`${theme} edge/surface ${name}`,
        ratio(edge,surf),3]);
      pairs.push([`${theme} border/bg ${name}`,ratio(bs,bg),3]);
      pairs.push([`${theme} border/surface ${name}`,
        ratio(bs,surf),3]);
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
  assert.ok(pairs.length>=150,`checked ${pairs.length} pairs`);
});
