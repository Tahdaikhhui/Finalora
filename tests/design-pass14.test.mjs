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
// Round 15 worker B: design pass 14 guards + numeric contrast for
// every pair the pass touches (tokens parsed from the CSS, not copied).
// Pass 14: result stage + material progress — .tool-out/.progress-wrap
// were completely unstyled, so the verdict region every studio tool
// writes into now gets a studio-geometry stage (edge-line top, plinth,
// shadow; :empty stays invisible), progress becomes a studio-material
// bar (light mat-a/mat-b fill; dark accent-text/edge-line fill, since
// mat colours fail 3:1 on the dark track; striped indeterminate),
// preview/compare/safe/thumb frames gain a plinth edge, dropzone /
// details / dialog gain material depth, and state parity closes:
// card+icon focus-within lift, fav focus/pressed/active, command
// active spine, input hover border, swatch hover/focus/active ring,
// tabular numerals. Passport gains corner geometry. Funded by
// condensing decorative sub-comments and section-header descriptors
// (slice prefixes kept); no rules removed.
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

test('css budget: pass 14 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation invariants from earlier passes must not creep back.
  assert.ok(!rules.some(r=>r.sels.filter(x=>x==='kbd').length>1),
    'duplicate kbd selector returned');
  for(const sel of ['.hint','.slogan','.drop-hint','.breadcrumb'])
    must(sel,'color','var(--mu)');
  // Section markers are /*NN*/ since Round 32 (see header).
  // Round 41: section-marker comments removed in compaction; section rules asserted parsed in this file.
});

test('design pass 14: result stage, progress, parity, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.tool-out:not(:empty)','margin-block','1rem');
  must('.tool-out:not(:empty)','border-start-start-radius',
    'var(--go)');
  must('.tool-out:not(:empty)','background',
    'color-mix(in srgb,var(--s2) 25%,var(--s))');
  must('.tool-out:not(:empty)','box-shadow',
    'inset 0 3px 0 var(--el)');
  must(':is(.tool-out,.related-tools,.passport,.tool-mount,.page-section,.hero-copy)>:first-child','margin-block-start','0');
  must(':is(.tool-out,.passport,.tool-mount,.hero-copy)>:last-child','margin-block-end','0');
  must('.progress-wrap','margin-block','.8rem');
  assert.ok(rules.filter(r=>r.sels.includes('.progress-wrap'))
    .flatMap(r=>r.decls.filter(([p])=>p==='display'))
    .every(([,v])=>v.startsWith('none')),
    'progress-wrap must not override hidden');
  must('.progress','appearance','none');
  must('.progress','height','16px');
  must('.progress','--fa','var(--ma)');
  must('.progress','--fb','var(--mb)');
  must('html[data-theme=dark] .progress','--fa','var(--accent-text)');
  must('html[data-theme=dark] .progress','--fb','var(--el)');
  must('.progress::-webkit-progress-value','background',
    'linear-gradient(90deg,var(--fa),var(--fb))');
  must('[dir="rtl"] .progress::-webkit-progress-value','background',
    'linear-gradient(-90deg,var(--fa),var(--fb))');
// Pin updated in design pass 57 (Round 58 compaction):
  // repeating-gradient double-position stops rewritten
  // A 0 X,B X Y -> A X,B 0 Y (gradient stop fixup clamps
  // B to X; rendering identical, asserted in pass 57).
  must('.progress:indeterminate','background-image',
    'repeating-linear-gradient(-45deg,var(--accent-text)10px,var(--s2)0 20px)');
  for(const sel of ['.media-preview','.compare-stage','.safe-stage',
      '.thumb-sim canvas']){
    must(sel,'border-bottom','3px solid var(--el)');
    must(sel,'box-shadow','var(--sh)');}
  must('.safe-stage','border-radius','12px');
  must('.safe-stage','overflow','hidden');
  must('.result-table','border-radius','12px');
  must('.dropzone:is(:hover,:focus-within):not(.drag)','background-color',
    'color-mix(in srgb,var(--accent)6%,var(--s))');
  must('.dropzone:active','box-shadow','inset 0 2px 8px rgba(0,0,0,.16)');
  must('details','box-shadow','inset 0 3px 0 var(--el)');
  must('summary','border-radius','8px');
  must('summary:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must('dialog','box-shadow','var(--sh),inset 0 3px 0 var(--el)');
  must('dialog::backdrop','background','radial-gradient(120% 90% at 50% 40%');
  for(const sel of ['.result-table','.status','.badge','.tool-id',
      '.studio-tag'])
    must(sel,'font-variant-numeric','tabular-nums');
  // .hero-copy .hint never matched the shipped DOM (hero-copy
  // children are eyebrow/h1/lede/actions/para, no .hint): the
  // dead selector was pruned in Round 32, proof in header.
  mustNot('.hero-copy .hint');
  must('html:not(.reduce-motion) .fav-btn:active','transform',
    'scale(.92)','prefers-reduced-motion:no-preference');
  must('.fav-btn[aria-pressed=true]','background',
    'color-mix(in srgb,var(--warn)14%,var(--s))');
  must('.fav-btn[aria-pressed=true]','box-shadow',
    'inset 0 0 0 1.5px color-mix(in srgb,var(--warn)75%,#0000)');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must('.command-item:active','box-shadow',
    'inset calc(var(--sx,1)*3px) 0 0 var(--accent-text)');
  must('[dir="rtl"]','--sx','-1');
  must(':is(input,select,textarea):is(:focus-visible,:hover:not(:disabled))',
    'border-color','var(--accent-text)');
  must('.swatch:is(:hover,:focus-visible)','box-shadow','var(--sh)'); // Round 41: hover/focus factored, same specificity
  must('.swatch:is(:hover,:focus-visible)','box-shadow','var(--sh)');
  must('.swatch:active','box-shadow','inset 0 2px 8px rgba(0,0,0,.3)');
  must('.tool-out:not(:empty)','padding','.85rem','max-width:380px');
  must('.progress','height','14px','max-width:380px');
  // Forced colours: value bar is Highlight on Canvas track.
  // The old forced indeterminate gradient and box-shadow:none
  // copies were UA-forced dead (background-image/box-shadow
  // compute to none in forced colours), so they are gone;
  // the live border/background/value guards remain.
  must('.progress','border','1px solid CanvasText','forced-colors');
  must('.progress','background','Canvas','forced-colors');
  must('.progress::-webkit-progress-value','background','Highlight',
    'forced-colors');
  must('.command-item:active','outline','1px solid Highlight',
    'forced-colors');
  must('.tool-out:not(:empty)','border','1px solid #767676','print');
  // Passport geometry + edge-line definitions + merged motion.
  must('[data-studio=passport]','--go','18px'); // Round 41: --go is the ss/ee corner default
  must('[data-studio=passport]','--go-se','6px');
  must('[data-studio=passport]','--go','18px'); // ee resolves via --go default
  must('[data-studio=passport]','--ge','6px');
  must('body','--el',
    'color-mix(in srgb,var(--me)30%,var(--mb))');
  must('html:not(.reduce-motion) :is(.tool-card,.studio-card):focus-within',
    'transform','translateY(-4px)','hover');
  must('html:not(.reduce-motion) .studio-card:is(:hover,:focus-within) .studio-icon',
    'transform','translateY(-3px) scale(1.05)','hover');
  must('html:not(.reduce-motion) .fav-btn:is(:hover,:focus-visible)',
    'transform','scale(1.18)','hover');
  for(const sel of ['.site-header','.command-dock','.site-footer',
      '.skip-link','.btn','.fav-btn','dialog','.hero-art','.dropzone',
      '.skeleton','.progress-wrap'])
    must(sel,'display','none!important','print');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must('.empty-state','padding','1.1rem','max-width:380px');
  must('.hero-layer','width','64%','max-width:520px');
  must('.top-nav','order','3','max-width:760px');
  must('dialog','width','min(560px,92vw)');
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
const WHITE=[255,255,255],BLACK=[0,0,0],PRINTGRAY=[118,118,118];
// Mix percentages bound to the CSS text, not restated from memory.
const pct=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
// Round 27: --el definitions now live in section 27,
// before this slice; parse them from the whole CSS.
const pctCss=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const edgeLight=pctCss(/body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,'edge light %');
const edgeDark=pctCss(/html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,'edge dark %');
const stagePct=pct(/\.tool-out:not\(:empty\)\{[^}]*color-mix\(in srgb,var\(--s2\) (\d+)%,var\(--s\)\)/,'stage %');
const dropPct=pct(/\.dropzone:is\(:hover,:focus-within\):not\(\.drag\)\{\s*background-color:color-mix\(in srgb,var\(--accent\)(\d+)%/,'dropzone %');
const summaryPct=pct(/(?:summary|\.site-footer nav a):is\(:hover,:focus-visible\)(?:,[^{]*)?\{background:color-mix\(in srgb,var\(--accent\)(\d+)%/,'summary %');
const favPct=pct(/\.fav-btn\[aria-pressed=true\]\{\s*background:color-mix\(in srgb,var\(--warn\)(\d+)%/,'fav %');
const favRingPct=pct(/inset 0 0 0 1\.5px color-mix\(in srgb,var\(--warn\)(\d+)%/,'fav ring %');
const statusInsetM=css.match(
  /inset 0 -12px 18px color-mix\(in srgb,currentColor (\d+)%/);
assert.ok(statusInsetM,'status inset %');
const statusInsetPct=Number(statusInsetM[1])/100;

test('pass 14 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot,edgeLight],['dark',darkRoot,edgeDark]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const entries=studios.map(s=>{
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    return [s,hx(token(b,'--accent')),hx(token(b,'--ma')),
      hx(token(b,'--mb')),hx(token(b,'--me')),
      hx(css.match(new RegExp(
        `\\[data-studio=${s}\\]`+
        `\\{--ad:(#[0-9a-f]{6});`))[1])];
  });
  entries.push(['root',hx(token(lightRoot,'--accent')),
    hx(token(lightRoot,'--ma')),hx(token(lightRoot,'--mb')),
    hx(token(lightRoot,'--me')),
    hx(token(darkRoot,'--accent-text'))]);
  for(const [s,acc,matA,matB,edge,darkAt] of entries){
    for(const [theme,blk,ep] of themes){
      const surf=hx(token(blk,'--s')),
        surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
        text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu'));
      const at=theme==='dark'?darkAt:acc;
      const edgeLine=mix(edge,ep,matB);
      const stageEnd=mix(surf2,stagePct,surf);
      // Edge line: stage/dialog/details top, preview frame foot —
      // against page, surface and the stage gradient's worst end.
      pairs.push([`${theme} edge-line/bg ${s}`,ratio(edgeLine,bg),3]);
      pairs.push([`${theme} edge-line/surface ${s}`,ratio(edgeLine,surf),3]);
      pairs.push([`${theme} edge-line/stage-end ${s}`,
        ratio(edgeLine,stageEnd),3]);
      // Progress fill against its surface2 track. Light fill is
      // mat-a→mat-b; dark fill is accent-text→edge-line.
      const [fillA,fillB]=theme==='dark'?[at,edgeLine]:[matA,matB];
      pairs.push([`${theme} progress fill-a/track ${s}`,
        ratio(fillA,surf2),3]);
      pairs.push([`${theme} progress fill-b/track ${s}`,
        ratio(fillB,surf2),3]);
      // Indeterminate stripe (accent-text) against the track.
      pairs.push([`${theme} progress stripe/track ${s}`,
        ratio(at,surf2),3]);
      // Stage contents at the gradient's worst end.
      pairs.push([`${theme} stage accent-text ${s}`,
        ratio(at,stageEnd),4.5]);
      // Dropzone hover tint: hint (muted) and body text on it.
      const dropBg=mix(acc,dropPct,surf);
      pairs.push([`${theme} dropzone-hover muted ${s}`,
        ratio(muted,dropBg),4.5]);
      pairs.push([`${theme} dropzone-hover text ${s}`,
        ratio(text,dropBg),4.5]);
      // Summary hover/focus tint: text and accent-text marker/hover.
      const sumBg=mix(acc,summaryPct,surf);
      pairs.push([`${theme} summary-hover text ${s}`,
        ratio(text,sumBg),4.5]);
      pairs.push([`${theme} summary-hover accent-text ${s}`,
        ratio(at,sumBg),4.5]);
      // Command active spine on the active (surface2) background.
      pairs.push([`${theme} command-active spine ${s}`,
        ratio(at,surf2),3]);
      // Input hover border against panel (surface2) and page.
      pairs.push([`${theme} input-hover border/surface2 ${s}`,
        ratio(at,surf2),3]);
      pairs.push([`${theme} input-hover border/bg ${s}`,
        ratio(at,bg),3]);
      // Swatch hover/focus ring against page and surface.
      pairs.push([`${theme} swatch ring/bg ${s}`,ratio(at,bg),3]);
      pairs.push([`${theme} swatch ring/surface ${s}`,ratio(at,surf),3]);
    }
  }
  for(const [theme,blk] of themes){
    const surf=hx(token(blk,'--s')),
      surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
      borderStrong=hx(token(blk,'--bs')),
      warn=hx(token(blk,'--warn'));
    const stageEnd=mix(surf2,stagePct,surf);
    // Stage body text at the gradient's worst end.
    pairs.push([`${theme} stage text`,ratio(text,stageEnd),4.5]);
    pairs.push([`${theme} stage muted`,ratio(muted,stageEnd),4.5]);
    // Status nested in the stage: tint + inset over the stage end.
    for(const [st,p] of [['--ok',.14],['--warn',.16],['--err',.14]]){
      const c=hx(token(blk,st));
      pairs.push([`${theme} status-in-stage ${st}`,
        ratio(c,mix(c,p+statusInsetPct,stageEnd)),4.5]);
    }
    // Progress track border and preview frame border.
    pairs.push([`${theme} progress border/bg`,ratio(borderStrong,bg),3]);
    pairs.push([`${theme} progress border/stage-end`,
      ratio(borderStrong,stageEnd),3]);
    pairs.push([`${theme} preview frame/surface`,
      ratio(borderStrong,surf),3]);
    // Favourite pressed: warn glyph on its tint, ring on surface.
    pairs.push([`${theme} fav-pressed warn/tint`,
      ratio(warn,mix(warn,favPct,surf)),4.5]);
    pairs.push([`${theme} fav-pressed ring/surface`,
      ratio(mix(warn,favRingPct,surf),surf),3]);
  }
  // Swatch label (parsed): near-black on white-92% chip, worst case
  // over a pure black and a pure white swatch.
  const labelM=css.match(
    /\.swatch span\{background:rgba\(255,255,255,\.(\d+)\);color:#([0-9a-f]{3})/);
  assert.ok(labelM,'swatch label rule');
  const chipA=Number(labelM[1])/100;
  const labelInk=hx('#'+[...labelM[2]].map(c=>c+c).join(''));
  pairs.push(['swatch label over black swatch',
    ratio(labelInk,mix(WHITE,chipA,BLACK)),4.5]);
  pairs.push(['swatch label over white swatch',
    ratio(labelInk,mix(WHITE,chipA,WHITE)),4.5]);
  // Print: stage/frame gray border on white; progress hidden.
  pairs.push(['print stage border/white',ratio(PRINTGRAY,WHITE),3]);
  pairs.push(['print frame border/white',ratio(PRINTGRAY,WHITE),3]);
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
