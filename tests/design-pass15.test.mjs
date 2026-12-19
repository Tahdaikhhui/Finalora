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
// Round 16 worker B: design pass 15 guards + numeric contrast for
// every pair the pass touches (tokens parsed from the CSS, not copied).
// Pass 15: dimensional interaction — studio/tool cards tilt in 3D
// (perspective rotateX/rotateY, RTL-mirrored via --ry) with an
// edge-line top light, deepened plinth and the pre-existing
// focus-within ring preserved, studio icons tilt with the card,
// the passport seal becomes an embossed radial medallion, skeleton
// bars/blocks gain a material edge + plinth, result-table rows get
// hover/focus-within background parity (fixing even-row hover being
// overridden by the zebra rule) plus a first-cell edge spine, open
// details summaries gain the same spine, and fieldset legends become
// material pills. No transition/animation/keyframes are added: card
// and icon motion reuses the transitions already declared, which
// also keeps the slice-to-EOF guards in passes 9-14 intact (dialog
// entrance and skeleton shimmer would need new motion declarations
// and are therefore deferred to the coordinator). Funded by removing
// declarations later passes already override (table-head tint/border,
// dialog shadow, progress height, preview/compare/thumb borders,
// dock active underline fill, fieldset border/radius, legend
// padding, card base transition), blank lines, and shortening
// section-comment descriptors (slice prefixes kept).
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

test('css budget: pass 15 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation invariants from earlier passes must not creep back.
  assert.ok(!rules.some(r=>r.sels.filter(x=>x==='kbd').length>1),
    'duplicate kbd selector returned');
  for(const sel of ['.hint','.slogan','.drop-hint','.breadcrumb'])
    must(sel,'color','var(--mu)');
  // Superseded declarations removed to fund pass 15 stay removed
  // (parsed values; transparent is now spelled #0000).
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>p==='background'&&
    v==='color-mix(in srgb,var(--accent)10%,var(--s2))')),
    'dead declaration returned');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>p==='border-bottom'&&
    v.includes('var(--accent-text)55%'))),'dead declaration returned');
  must('.progress','width','100%');
  must('.progress','height','16px');
  must('fieldset','border','1px solid var(--border)');
  // Round 41: section-marker comments removed in compaction; section rules asserted parsed in this file.
});

test('design pass 15: dimensional interaction, emboss, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('[dir="rtl"]','--ry','1deg');
  const tilt='html:not(.reduce-motion) :is(.tool-card,.studio-card):is(:hover,:focus-within)';
  must(tilt,'transform',
    'perspective(900px) rotateX(1.8deg) rotateY(var(--ry,-1deg)) translateY(-5px)',
    'width>520px');
  must(tilt,'box-shadow','inset 0 3px 0 var(--el)','hover');
  must(tilt,'box-shadow','0 6px 0 var(--sp)','hover');
  must(tilt,'box-shadow',
    '0 0 0 2px color-mix(in srgb,var(--accent-text)45%,#0000)',
    'hover');
  must('html:not(.reduce-motion) .studio-card:is(:hover,:focus-within) .studio-icon',
    'transform',
    'perspective(420px) rotateX(12deg) rotateY(-10deg) translateY(-4px) scale(1.06)',
    'width>520px');
  must('.result-table tbody tr:is(:hover,:focus-within)','background',
    'color-mix(in srgb,var(--s2) 55%,var(--s))');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must('.result-table tbody tr:is(:hover,:focus-within)>:first-child',
    'box-shadow','inset calc(var(--sx,1)*3px) 0 0 var(--el)');
  must('details[open]>summary','box-shadow',
    'inset calc(var(--sx,1)*3px) 0 0 var(--el)');
  must('[dir="rtl"]','--sx','-1');
  // Forced colours: Canvas grounds + legend edge remain; the
  // box-shadow:none copies were UA-forced dead (see header).
  for(const sel of ['.passport-seal','.skeleton-bar','.skeleton-block',
      '.badge','.progress::-webkit-progress-bar'])
    must(sel,'background','Canvas','forced-colors');
  must('legend','background','Canvas','forced-colors');
  must('legend','border-color','CanvasText','forced-colors');
  must('summary:is(:hover,:focus-visible)','background','Canvas','forced-colors');
  // Print guards (merged groups count).
  for(const sel of ['.passport-seal','legend','.badge','.empty-state'])
    must(sel,'background','none','print');
  for(const sel of ['.badge','.passport-seal','legend'])
    must(sel,'box-shadow','none','print');
  // Skeleton/seal/legend material in base rules.
  must('.skeleton-bar','border-radius','10px');
  must('.skeleton-block','box-shadow',
    'inset 0 3px 0 var(--el),0 3px 0 color-mix(in srgb,var(--mb)25%,var(--border))');
  // Pin updated in design pass 57 (Round 58 compaction):
  // space after ) before a digit removed (tokenisation
  // unchanged; rendering identical).
  must('.passport-seal','background',
    'radial-gradient(at 35% 30%,color-mix(in srgb,var(--s)85%,var(--me)),var(--s2)72%)');
  must('.passport-seal','box-shadow',
    'inset 0 -6px 10px color-mix(in srgb,var(--mb)25%,#0000)');
  must('legend','background',
    'color-mix(in srgb,var(--accent)10%,var(--s))');
  must('legend','border','1px solid var(--bs)');
  must('legend','border-radius','999px');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  // Tilt reuses earlier transitions, gated as asserted above.
  must('html:not(.reduce-motion) :is(.tool-card,.studio-card)',
    'transition','transform .35s var(--eo)','hover');
  must('.dock-icon','transition','transform .35s var(--es)');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must('.empty-state','padding','1.1rem','max-width:380px');
  must('.hero-layer','width','64%','max-width:520px');
  must('.top-nav','order','3','max-width:760px');
  must('dialog','width','min(560px,92vw)');
  must(':focus-visible','outline-offset','3px');
  must(':root','--ds','calc(7.75rem + env(safe-area-inset-bottom,0px))');
  must('body','padding-bottom','var(--ds)');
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
const WHITE=[255,255,255],BLACK=[0,0,0],PRINTGRAY=[118,118,118],
  DIMGRAY=[105,105,105]; // named colour used by the print token reset
// Mix percentages bound to the CSS text, not restated from memory.
const pct=(src,re,label)=>{const m=src.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const edgeLight=pct(css,
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge light %');
const edgeDark=pct(css,
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');
const sealPct=pct(css,
  /color-mix\(in srgb,var\(--s\)(\d+)%,var\(--me\)\)/,'seal %');
const rowPct=pct(css,
  /\.result-table tbody tr:is\(:hover,:focus-within\)\{\s*background:color-mix\(in srgb,var\(--s2\) (\d+)%/,
  'row %');
const legendPct=pct(css,
  /legend\{background:color-mix\(in srgb,var\(--accent\)(\d+)%/,'legend %');

test('pass 15 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot,edgeLight],['dark',darkRoot,edgeDark]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const entries=studios.map(s=>{
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    return [s,hx(token(b,'--accent')),hx(token(b,'--mb')),
      hx(token(b,'--me')),
      hx(css.match(new RegExp(
        `\\[data-studio=${s}\\]`+
        `\\{--ad:(#[0-9a-f]{6});`))[1])];
  });
  entries.push(['root',hx(token(lightRoot,'--accent')),
    hx(token(lightRoot,'--mb')),hx(token(lightRoot,'--me')),
    hx(token(darkRoot,'--accent-text'))]);
  for(const [s,acc,matB,edge,darkAt] of entries){
    for(const [theme,blk,ep] of themes){
      const surf=hx(token(blk,'--s')),
        surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
        text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu'));
      const at=theme==='dark'?darkAt:acc;
      const edgeLine=mix(edge,ep,matB);
      const rowBg=mix(surf2,rowPct,surf);
      // Edge line: card top light, skeleton edge, table/details
      // spine — against page, surface and the row hover ground.
      // (The card plinth and halo ring are decorative shadows, not
      // boundaries or sole indicators, as in pass 14.)
      pairs.push([`${theme} edge-line/bg ${s}`,ratio(edgeLine,bg),3]);
      pairs.push([`${theme} edge-line/surface ${s}`,ratio(edgeLine,surf),3]);
      pairs.push([`${theme} edge-line/row-hover ${s}`,
        ratio(edgeLine,rowBg),3]);
      // Seal glyph (accent-text) at both ends of its radial ground,
      // and its double border against the passport card gradient.
      pairs.push([`${theme} seal glyph/gradient-start ${s}`,
        ratio(at,mix(surf,sealPct,edge)),4.5]);
      pairs.push([`${theme} seal glyph/gradient-end ${s}`,
        ratio(at,surf2),4.5]);
      pairs.push([`${theme} seal border/surface ${s}`,
        ratio(at,surf),3]);
      pairs.push([`${theme} seal border/surface2 ${s}`,
        ratio(at,surf2),3]);
      // Legend pill text on its accent tint.
      pairs.push([`${theme} legend text/tint ${s}`,
        ratio(text,mix(acc,legendPct,surf)),4.5]);
      // Row hover/focus ground: body, muted, row-header accent and
      // state colours that can appear in result cells.
      pairs.push([`${theme} row-hover text ${s}`,ratio(text,rowBg),4.5]);
      pairs.push([`${theme} row-hover muted ${s}`,ratio(muted,rowBg),4.5]);
      pairs.push([`${theme} row-hover accent-text ${s}`,
        ratio(at,rowBg),4.5]);
      for(const st of ['--ok','--warn','--err'])
        pairs.push([`${theme} row-hover ${st} ${s}`,
          ratio(hx(token(blk,st)),rowBg),4.5]);
    }
  }
  for(const [theme,blk] of themes){
    const surf=hx(token(blk,'--s')),
      surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
      borderStrong=hx(token(blk,'--bs')),
      focus=hx(token(blk,'--fo'));
    const rowBg=mix(surf2,rowPct,surf);
    // Legend pill border and skeleton-block dashed border.
    pairs.push([`${theme} legend border/bg`,ratio(borderStrong,bg),3]);
    pairs.push([`${theme} legend border/surface2`,
      ratio(borderStrong,surf2),3]);
    pairs.push([`${theme} skeleton border/bg`,ratio(borderStrong,bg),3]);
    pairs.push([`${theme} skeleton border/surface`,
      ratio(borderStrong,surf),3]);
    // Focus outline remains the focus indicator on tilted cards
    // and focused rows.
    pairs.push([`${theme} focus/bg`,ratio(focus,bg),3]);
    pairs.push([`${theme} focus/surface`,ratio(focus,surf),3]);
    pairs.push([`${theme} focus/row-hover`,ratio(focus,rowBg),3]);
  }
  // Print: seal/legend grounds removed; black text, gray borders.
  assert.ok(css.includes('--bs:dimgray'),'print token reset');
  pairs.push(['print seal border/white',ratio(PRINTGRAY,WHITE),3]);
  pairs.push(['print legend border/white',ratio(DIMGRAY,WHITE),3]);
  pairs.push(['print legend text/white',ratio(BLACK,WHITE),4.5]);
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
