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
// Round 22 worker B: CSS consolidation + design pass 21 guards.
// Consolidation (rendering-identical for the shipped DOM, verified
// against every earlier design-pass test): inter-rule spaces removed;
// provably dead declarations removed (breadcrumb current-page colour a
// later pill rule replaces, dock/studio icon radii the per-studio
// --icon-r rule always overrides, card/hero/tool-head radius the
// logical geometry longhands always override, hero-layer radius every
// layer overrides, organizer border-bottom the pass-20 border
// replaces, tilt defaults equal to no transform, flex-direction:row
// initial value, word-break alias of the overflow-wrap already set,
// passport print break-inside a later print rule resets, empty
// compare-stage pseudo, display:block on flex items); forced-colours
// CanvasText rules merged; border:none/outline:none shortened
// where no guard pins the long form. Factoring repeated fragments
// into custom properties was measured and rejected: it raised gzip
// (repeats already compress). Measured node zlib gzip-9:
// 13,140 -> 12,982 after consolidation (-158), funding pass 21.
// Pass 21: preview surfaces (text/compare/safe/media) become spectral
// material slabs — per-studio mat-edge top edge, accent-text ring
// (the delineating boundary; mat-edge alone is decorative), edge-line
// plinth, existing shadow. Document text-preview gets sculptural
// paper: fold sheen, ruled lines, folded start-end corner (its
// geometry identity, not a recolour). Swatches gain a plinth and
// transform-only hover lift. Existing tokens only; reduced-motion,
// forced-colours/print, 380px and RTL (vertical shadows, logical
// radius) guards in-section. No browser rendering is claimed.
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
  mustNot('.brand svg','display','block');
  mustNot('.compare-stage::before');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>
    p==='--tilt-x'&&v==='0deg')),'dead tilt default returned');
  mustNot('.hero-layer','flex-direction','row');
  assert.ok(!rules.some(r=>r.sels.includes('.dock-icon')&&
    r.decls.some(([p,v])=>p==='border-radius'&&v==='12px')),
    'dead dock-icon radius returned');
  must('.dock-icon','width','38px');
  assert.ok(!rules.some(r=>r.sels.includes('.studio-icon')&&
    r.decls.some(([p,v])=>p==='border-radius'&&v==='14px')),
    'dead studio-icon radius returned');
  must('.studio-icon','width','56px');
  assert.ok(!rules.some(r=>r.decls.some(([p])=>p==='word-break')),
    'dead word-break returned');
  assert.ok(!rules.some(r=>
    r.sels.includes('.breadcrumb [aria-current=page]')&&
    r.decls.some(([p,v])=>p==='color'&&v==='var(--text)')),
    'dead breadcrumb colour returned');
  assert.ok(!rules.some(r=>r.sels.includes('.page-organizer li')&&
    r.decls.some(([p])=>p==='border-bottom')),
    'dead organizer border returned');
  must('.tool-card','break-inside','avoid','print');
  mustNot('.passport-card','break-inside','avoid','print');
  must(':root','--ds',
    'calc(7.75rem + env(safe-area-inset-bottom,0px))');
  must('body','padding-bottom','var(--ds)');
});

test('design pass 21: spectral slabs, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  const slab='[data-studio] :is(.text-preview,.compare-stage,.safe-stage,.media-preview)';
  must(slab,'--pl','6px');
  must(slab,'box-shadow',
    'inset 0 3px 0 var(--me),0 0 0 2px color-mix(in srgb,var(--accent-text)70%,#0000),0 var(--pl) 0 var(--el),var(--sh)');
  must('[data-studio=document] .text-preview','background-image',
    'linear-gradient(color-mix(in srgb,var(--me)14%,#0000),#0000 34%)');
// Pin updated in design pass 57 (Round 58 compaction):
  // repeating-gradient double-position stops rewritten
  // A 0 X,B X Y -> A X,B 0 Y (gradient stop fixup clamps
  // B to X; rendering identical, asserted in pass 57).
  must('[data-studio=document] .text-preview','background-image',
    'repeating-linear-gradient(0deg,color-mix(in srgb,var(--mb)7%,#0000)1px,#0000 0 24px)');
  must('[data-studio=document] .text-preview',
    'border-start-end-radius','20px');
  must('[data-studio] .swatch','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.35),0 4px 0 var(--el),0 10px 18px rgba(0,0,0,.18)');
  // Combined guard stays combined: .swatch opts out of forced
  // colours, so its shadow/image guard is live in both modes.
  const guard='[data-studio] :is(.text-preview,.compare-stage,.safe-stage,.media-preview,.swatch)';
  must(guard,'box-shadow','none','forced-colors');
  must(guard,'background-image','none','forced-colors');
  must(guard,'box-shadow','none','print');
  must(guard,'background-image','none','print');
  must('.swatch','forced-color-adjust','none','forced-colors');
  must('html:not(.reduce-motion) :is(.swatch,.page-organizer li,.top-nav a,.check-row)',
    'transition','transform .25s var(--es)','hover');
  must('html:not(.reduce-motion) :is(.swatch,.footer-materials span):is(:hover,:focus-visible)',
    'transform','translateY(-3px)','hover');
  must(slab,'--pl','4px','max-width:380px');
  must('html.reduce-motion *','transition','none!important');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  mustNot('html.reduce-motion .swatch','transition');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  // --pl stays scoped to the slab rule, out of :root tokens;
  // root token inventory by parsed declaration names.
  const rootRule=rules.find(r=>!r.ctx&&r.sels.includes(':root'));
  assert.ok(rootRule&&!rootRule.decls.some(([p])=>p==='--pl'),
    '--pl stays out of :root tokens');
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
const ringPct=pctOf(/\[data-studio\] :is\(\.text-preview[^{]*\{[^}]*var\(--accent-text\)(\d+)%,#0000/,
  'ring %');
const sheenPct=pctOf(/\[data-studio=document\] \.text-preview\{[^}]*var\(--me\)(\d+)%,#0000/,
  'document sheen %');
const ruledPct=pctOf(/\[data-studio=document\] \.text-preview\{[^}]*var\(--mb\)(\d+)%,#0000/,
  'document ruled %');
const edgeLight=Number(css.match(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/)[1])/100;
const edgeDark=Number(css.match(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/)[1])/100;

test('pass 21 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const rootMatB=hx(token(lightRoot,'--mb')),
    rootMatEdge=hx(token(lightRoot,'--me'));
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const docBlock=blockOf(/\[data-studio=document\]\{([^}]*)\}/);
  const docEdge=hx(token(docBlock,'--me')),
    docMatB=hx(token(docBlock,'--mb'));
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu'));
    const edge=mix(rootMatEdge,theme==='dark'?edgeDark:edgeLight,
      rootMatB);
    // Plinth (preview + swatch) against adjacent grounds.
    pairs.push([`${theme} plinth/bg`,ratio(edge,bg),3]);
    pairs.push([`${theme} plinth/surface`,ratio(edge,surf),3]);
    // Preview text on its surface ground.
    pairs.push([`${theme} preview text`,ratio(text,surf),4.5]);
    pairs.push([`${theme} preview muted`,ratio(muted,surf),4.5]);
    // Document paper: fold sheen over ruled line over surface is the
    // darkest/lightest composite ground text can sit on; check it and
    // each layer alone.
    const grounds=[['surface',surf],
      ['ruled',mix(docMatB,ruledPct,surf)],
      ['sheen',mix(docEdge,sheenPct,surf)],
      ['sheen+ruled',mix(docEdge,sheenPct,mix(docMatB,ruledPct,surf))]];
    for(const [gname,g] of grounds){
      pairs.push([`${theme} document text/${gname}`,
        ratio(text,g),4.5]);
      pairs.push([`${theme} document muted/${gname}`,
        ratio(muted,g),4.5]);
    }
    // Spectral ring is the delineating boundary on bg and surface,
    // for every studio accent-text in both themes.
    for(const s of studios){
      const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
      const at=theme==='dark'
        ?hx(css.match(new RegExp(
          `\\[data-studio=${s}\\]`+
          `\\{--ad:(#[0-9a-f]{6});`))[1])
        :hx(token(b,'--accent'));
      for(const [gname,g] of [['bg',bg],['surface',surf]])
        pairs.push([`${theme} ring ${s}/${gname}`,
          ratio(mix(at,ringPct,g),g),3]);
    }
  }
  // Swatch label: #111 on white 92% over the darkest user colour.
  const label=hx('#111111');
  pairs.push(['swatch label/black swatch',
    ratio(label,mix([255,255,255],.92,[0,0,0])),4.5]);
  pairs.push(['swatch label/white swatch',
    ratio(label,mix([255,255,255],.92,[255,255,255])),4.5]);
  const failures=pairs.filter(([,r,min])=>r<min);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  const worstUi=Math.min(...pairs.filter(([, ,min])=>min===3)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst text pair ${worstText.toFixed(2)}:1`);
  assert.ok(worstUi>=3,`worst UI pair ${worstUi.toFixed(2)}:1`);
  assert.ok(pairs.length>=50,`checked ${pairs.length} pairs`);
});
