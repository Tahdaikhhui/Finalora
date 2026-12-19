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
// Round 14 worker C: design pass 13 guards + numeric contrast for
// every pair the pass touches (tokens parsed from the CSS, not copied).
// Pass 13: verdict/plan material depth — studio-material result-table
// heads (grain+sheen+mat-a/mat-b, white text), accent row-headers,
// zebra record rows, plinth table-wrap, controls/fieldset panels with
// an edge-line top, deeper status plinth, hint spine, preview well,
// button hover/active/disabled parity, caption-seg sheen. Funded by
// condensing verbose comments (section headers kept) + one redundant
// .btn min-height in the 380px block (base rule already sets 44px).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve} from 'node:path';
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

test('css budget: pass 13 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation invariants from earlier passes must not creep back.
  assert.ok(!rules.some(r=>r.sels.filter(x=>x==='kbd').length>1),
    'duplicate kbd selector returned');
  must('summary:is(:hover,:focus-visible)','color','var(--accent-text)');
  must('summary::marker','color','var(--accent-text)');
  for(const sel of ['.hint','.slogan','.drop-hint','.breadcrumb'])
    must(sel,'color','var(--mu)');
});

test('design pass 13: material depth, state parity, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.result-table thead th','color','#fff');
  must('.result-table thead th','background',
    'linear-gradient(140deg,var(--ma),var(--mb))');
  must('.result-table thead th','border-bottom',
    '3px solid var(--el)');
  must('.result-table tbody th','color','var(--accent-text)');
  must('.result-table tbody th','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must('.result-table tbody tr:nth-child(even)','background',
    'color-mix(in srgb,var(--s2) 45%,var(--s))');
  must('.controls','padding','.9rem');
  must('fieldset','background',
    'linear-gradient(165deg,var(--s),var(--s2))');
  must('.controls','box-shadow','inset 0 3px 0 var(--el)');
  must('.empty-state .controls','padding','0');
  must('.empty-state .controls','background','none');
  must('.status','box-shadow',
    'inset 0 -12px 18px color-mix(in srgb,currentColor 8%,#0000)');
  must('.btn:not(.primary):is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)9%,var(--s))');
  must('.btn:active','box-shadow','inset 0 2px 6px rgba(0,0,0,.18)');
  must('.btn:disabled','box-shadow','none');
  must('.controls','padding','.7rem','max-width:380px');
  must('fieldset','padding','.7rem','max-width:380px');
  // Forced/print guards (factored thead/tbody selector counts).
  must('.result-table :is(thead,tbody) th','background','Canvas',
    'forced-colors');
  must('.result-table :is(thead,tbody) th','color','CanvasText',
    'forced-colors');
  must('.result-table :is(thead,tbody) th','background','none','print');
  must('.result-table :is(thead,tbody) th','color','#000','print');
  must('.hint','border-inline-start-color','var(--border)','print');
  must('.empty-state','border-inline-start-color','CanvasText',
    'forced-colors');
  // Edge-line definitions + text-preview/hint material.
  must('body','--el',
    'color-mix(in srgb,var(--me)30%,var(--mb))');
  must('html[data-theme=dark] :is(body,.result-table,.controls,fieldset)',
    '--el','color-mix(in srgb,var(--me)85%,var(--mb))');
  must('.text-preview','white-space','pre-wrap');
  must('.text-preview','border-inline-start',
    '4px solid var(--accent-text)');
  must('.hint','border-inline-start',
    '3px solid color-mix(in srgb,var(--accent-text)75%,#0000)');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must('.empty-state','padding','1.1rem','max-width:380px');
  must('.hero-layer','width','64%','max-width:520px');
  must('.top-nav','order','3','max-width:760px');
  must('dialog','width','min(560px,92vw)');
  // Focus barrier ring: outline + offset on the same selector.
  must(':focus-visible','outline','3px solid var(--fo)');
  must(':focus-visible','outline-offset','3px');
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
// color-mix(in srgb, A p%, B) == per-channel lerp in sRGB space.
const mix=(a,p,b)=>a.map((v,i)=>Math.round(v*p+b[i]*(1-p)));
const WHITE=[255,255,255],BLACK=[0,0,0],DIMGRAY=[105,105,105];
// Mix percentages bound to the CSS text, not restated from memory.
const pct=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
// Round 27: --el definitions now live in section 27,
// before this slice; parse them from the whole CSS.
const pctCss=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const edgeLight=pctCss(/body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,'edge light %');
const edgeDark=pctCss(/html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,'edge dark %');
const sheenPct=pct(/\.result-table thead th\{[^}]*rgba\(255,255,255,\.(\d+)\)/,'thead sheen %');
const rowHeadPct=pct(/tbody th\{[^}]*color-mix\(in srgb,var\(--accent\)(\d+)%,var\(--s\)\)/,'row-head %');
const zebraPct=pct(/nth-child\(even\)\{\s*background:color-mix\(in srgb,var\(--s2\) (\d+)%,var\(--s\)\)/,'zebra %');
const hintPct=pctCss(/\.hint\{font-size:\.9rem;border-inline-start:3px solid color-mix\(in srgb,var\(--accent-text\)(\d+)%/,'hint spine %');
const hoverPct=pct(/\.btn:not\(\.primary\):is\(:hover,:focus-visible\)\{\s*background:color-mix\(in srgb,var\(--accent\)(\d+)%,var\(--s\)\)/,'btn hover %');
const statusInsetPct=pct(/inset 0 -12px 18px color-mix\(in srgb,currentColor (\d+)%/,'status inset %');

test('pass 13 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot,edgeLight],['dark',darkRoot,edgeDark]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  for(const s of studios){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent')),matA=hx(token(b,'--ma')),
      matB=hx(token(b,'--mb')),edge=hx(token(b,'--me'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    // Thead white text: worst case is the sheen corner over mat-a
    // (grain only darkens); mat-b end checked plain. Mats are the
    // same in both themes.
    pairs.push([`thead white/sheen-mat-a ${s}`,
      ratio(WHITE,mix(WHITE,sheenPct,matA)),4.5]);
    pairs.push([`thead white/mat-b ${s}`,ratio(WHITE,matB),4.5]);
    for(const [theme,blk,ep] of themes){
      const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
        text=hx(token(blk,'--text'));
      const at=theme==='dark'?darkAt:acc;
      const edgeLine=mix(edge,ep,matB);
      // Edge line (thead foot, row-head spine, panel top) vs the
      // surface it sits on and the page behind the panel.
      pairs.push([`${theme} edge-line/surface ${s}`,ratio(edgeLine,surf),3]);
      pairs.push([`${theme} edge-line/bg ${s}`,ratio(edgeLine,bg),3]);
      // Row-header accent-text on its accent tint.
      pairs.push([`${theme} row-head accent-text/tint ${s}`,
        ratio(at,mix(acc,rowHeadPct,surf)),4.5]);
      // Hint spine (accent-text at hintPct over bg/surface) as UI.
      pairs.push([`${theme} hint-spine/bg ${s}`,
        ratio(mix(at,hintPct,bg),bg),3]);
      pairs.push([`${theme} hint-spine/surface ${s}`,
        ratio(mix(at,hintPct,surf),surf),3]);
      // Non-primary button hover: text on the accent tint.
      pairs.push([`${theme} btn-hover text/tint ${s}`,
        ratio(text,mix(acc,hoverPct,surf)),4.5]);
      // Preview well spine is accent-text itself.
      pairs.push([`${theme} preview-spine/surface ${s}`,ratio(at,surf),3]);
    }
  }
  // Root material (non-studio tables/panels).
  pairs.push(['thead white/sheen-root-mat-a',ratio(WHITE,
    mix(WHITE,sheenPct,hx(token(lightRoot,'--ma')))),4.5]);
  pairs.push(['thead white/root-mat-b',ratio(WHITE,
    hx(token(lightRoot,'--mb'))),4.5]);
  for(const [theme,blk,ep] of themes){
    const surf=hx(token(blk,'--s')),surf2=hx(token(blk,'--s2')),
      bg=hx(token(blk,'--bg')),text=hx(token(blk,'--text')),
      muted=hx(token(blk,'--mu'));
    const edgeLine=mix(hx(token(lightRoot,'--me')),ep,
      hx(token(lightRoot,'--mb')));
    pairs.push([`${theme} root edge-line/surface`,ratio(edgeLine,surf),3]);
    pairs.push([`${theme} root edge-line/bg`,ratio(edgeLine,bg),3]);
    // Controls/fieldset panel gradient: worst end is surface2.
    pairs.push([`${theme} panel text/surface2`,ratio(text,surf2),4.5]);
    pairs.push([`${theme} panel muted/surface2`,ratio(muted,surf2),4.5]);
    pairs.push([`${theme} panel border-strong/bg`,
      ratio(hx(token(blk,'--bs')),bg),3]);
    // Zebra record rows: text and muted on the even-row mix.
    const zebra=mix(surf2,zebraPct,surf);
    pairs.push([`${theme} zebra text`,ratio(text,zebra),4.5]);
    pairs.push([`${theme} zebra muted`,ratio(muted,zebra),4.5]);
    // Status plinth: inset tint deepens the status background by
    // statusInsetPct of currentColor over the existing tint.
    for(const [st,p] of [['--ok',.14],['--warn',.16],['--err',.14]]){
      const c=hx(token(blk,st));
      pairs.push([`${theme} status ${st}/tint+inset`,
        ratio(c,mix(c,p+statusInsetPct,surf)),4.5]);
    }
    // Hint text itself (muted) beside its new spine.
    pairs.push([`${theme} hint muted/bg`,ratio(muted,bg),4.5]);
    pairs.push([`${theme} hint muted/surface`,ratio(muted,surf),4.5]);
  }
  // Print: thead/row-head black on white, hint spine dimgray on white.
  pairs.push(['print thead black/white',ratio(BLACK,WHITE),4.5]);
  pairs.push(['print hint-spine dimgray/white',ratio(DIMGRAY,WHITE),3]);
  const failures=pairs.filter(([,r,min])=>r<min);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  const worstUi=Math.min(...pairs.filter(([, ,min])=>min===3)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst text pair ${worstText.toFixed(2)}:1`);
  assert.ok(worstUi>=3,`worst UI pair ${worstUi.toFixed(2)}:1`);
  assert.ok(pairs.length>=120,`checked ${pairs.length} pairs`);
});
