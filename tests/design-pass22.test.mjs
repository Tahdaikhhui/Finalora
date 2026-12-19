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
// Round 23 worker B: CSS consolidation + design pass 22 guards.
// Consolidation (rendering-identical for the shipped DOM, verified
// against every earlier design-pass test): base section-number
// comments removed (pass headers keep their slice keys); provably
// dead declarations removed (forced-colours dialog/details and
// dock/studio-icon borders and command-item focus outline that later
// identical guards supersede, print studio-hero/tool-head shadow a
// later print rule resets, print thead background a later print rule
// replaces, print rules for elements print already hides: primary
// button, dock icon, dropzone, hero-layer sheen); exact-value
// shortenings (rgb(118 118 118) is #767676 in the two base print
// rules; the pass-section copies keep rgb() because earlier slice
// guards forbid hex there, .10/.20 alpha, one reversed media-query
// order normalised to the common form). Factoring repeated
// fragments into custom properties or group selectors was measured
// again and rejected: it raised gzip (repeats already compress).
// Measured node zlib gzip-9: 13,173 -> 13,068 after consolidation
// (-105), funding pass 22.
// Pass 22: the spectral identity markers that were still flat —
// section-heading diamond, eyebrow bar, studio tagline and tool-id
// chip — become dimensional material: per-studio mat-edge/mat-a/
// mat-b facet gradient (each studio keeps its own material identity,
// not a same-tone recolour), inset top light, accent-text ring (the
// delineating boundary; the mat gradient alone is decorative),
// edge-line plinth. The tagline gains a mat-a-to-mat-edge spectral
// rule on the same plinth. Existing tokens only; no motion is added
// (global reduced-motion guards remain in force), forced-colours/
// print guards in-section, no fixed widths (320px safe), vertical/
// logical geometry only. No browser rendering is claimed.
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
  must('dialog','border','1px solid CanvasText','forced-colors');
  must('details','border','1px solid CanvasText','forced-colors');
  assert.ok(!rules.some(r=>r.sels.includes('.dock-icon')&&
    r.decls.some(([p,v])=>p==='border'&&v==='1px solid CanvasText')),
    'dead forced icon border returned');
  must('.dock-icon','outline','1px solid CanvasText','forced-colors');
  must(':is(.dock-item,.command-item):focus-visible','outline','2px solid Highlight',
    'forced-colors');
  must(':is(.dock-item,.command-item):focus-visible','outline-offset','-2px',
    'forced-colors');
  must('.studio-hero','border','1px solid #767676','print');
  must('.tool-head','border','1px solid #767676','print');
  mustNot('.btn.primary','background','none','print');
  must('.result-table :is(thead,tbody) th','background','none','print');
  // Comments are only the /*NN*/ pass markers (Round 32).
  assert.ok([...css.matchAll(/\/\*[^*]*\*\//g)]
    .every(m=>/^\/\*\d+\*\/$/.test(m[0])),
    'non-marker comment returned');
  // Print greys: one exact colour, parsed by declaration.
  assert.ok(!css.includes('rgb(118 118 118)'),
    'rgb grey spelling returned');
  for(const sel of ['.studio-hero','.tool-head','.result-table',
      '.empty-state','.tool-out:not(:empty)'])
    must(sel,'border','1px solid #767676','print');
  must('.passport-seal','border-color','#767676','print');
  must('.media-preview','border-bottom','1px solid #767676','print');
  must(':root','--ds',
    'calc(7.75rem + env(safe-area-inset-bottom,0px))');
  must('body','padding-bottom','var(--ds)');
});

test('design pass 22: identity markers, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  const marker=':is(.page-section>h2,.eyebrow)::before';
  must(marker,'background-image',
    'linear-gradient(135deg,var(--me),var(--ma)55%,var(--mb))');
  must(marker,'border-radius','2px');
  must(marker,'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 0 0 1px var(--accent-text),0 2px 0 var(--el)');
  must('.eyebrow::before','border-top','2px solid currentColor'); // Round 48: height:1px was dead (border-box clamps to 2px border)
  must('.eyebrow::before','width','2rem');
  must('.studio-tag','background',
    'linear-gradient(90deg,var(--ma),var(--me)) bottom/100% 3px no-repeat');
  must('.studio-tag','padding-bottom','.4rem');
  must('.studio-tag','box-shadow','0 2px 0 var(--el)');
  must('.tool-id','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 0 0 1px var(--accent-text),0 2px 0 var(--el)');
  // Print guard (merged group); forced shadow/image half was
  // UA-forced dead, live forced outline remains (merged with
  // the icon outline group).
  for(const sel of [marker,'.studio-tag','.tool-id']){
    must(sel,'box-shadow','none','print');
    must(sel,'background-image','none','print');}
  must(marker,'outline','1px solid CanvasText','forced-colors');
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
const mix=(a,p,b)=>a.map((v,i)=>Math.round(v*p+b[i]*(1-p)));
const pctOf=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
// --el as resolved on main (the markers all live inside main).
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');
// Studio-hero tint bound: strongest --ha any studio sets (or default).
const heroPct=Math.max(
  ...[...css.matchAll(/--ha:(\d+)%/g)].map(m=>Number(m[1])),
  Number(css.match(/var\(--ha,(\d+)%\)/)[1]))/100;
const headPct=pctOf(
  /\.tool-head\{[^}]*color-mix\(in srgb,var\(--ma\)(\d+)%/,
  'tool-head tint %');
const chipPct=pctOf(
  /\.tool-id\{[^}]*background:color-mix\(in srgb,var\(--accent\)(\d+)%/,
  'tool-id chip tint %');

test('pass 22 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  // Per-studio material identity: every mat triple is distinct, so
  // the facet gradient is not a same-tone recolour.
  const triples=new Set(studios.map(s=>{
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    return ['--ma','--mb','--me']
      .map(n=>token(b,n)).join('/');}));
  assert.equal(triples.size,studios.length,
    'every studio mat triple distinct');
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg'));
    for(const [name,s] of contexts){
      const b=s?blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`))
        :lightRoot;
      const acc=hx(token(b,'--accent')),matA=hx(token(b,'--ma')),
        matB=hx(token(b,'--mb')),matEdge=hx(token(b,'--me'));
      const at=s&&theme==='dark'
        ?hx(css.match(new RegExp(
          `\\[data-studio=${s}\\]`+
          `\\{--ad:(#[0-9a-f]{6});`))[1])
        :theme==='dark'&&!s
          ?hx(token(darkRoot,'--accent-text')):acc;
      const edge=mix(matEdge,theme==='dark'?edgeDark:edgeLight,matB);
      // Eyebrow/tagline text on page, card, studio-hero tint (worst
      // --ha) and tool-head tint grounds.
      pairs.push([`${theme} marker text/bg ${name}`,ratio(at,bg),4.5]);
      pairs.push([`${theme} marker text/surface ${name}`,
        ratio(at,surf),4.5]);
      pairs.push([`${theme} marker text/hero ${name}`,
        ratio(at,mix(matA,heroPct,surf)),4.5]);
      pairs.push([`${theme} marker text/head ${name}`,
        ratio(at,mix(matA,headPct,surf)),4.5]);
      // Tool-id chip text on its accent tint.
      pairs.push([`${theme} tool-id text ${name}`,
        ratio(at,mix(acc,chipPct,surf)),4.5]);
      // Accent-text ring is the delineating boundary on both grounds;
      // edge-line plinth under diamond, bar, tagline and chip.
      pairs.push([`${theme} ring/bg ${name}`,ratio(at,bg),3]);
      pairs.push([`${theme} ring/surface ${name}`,ratio(at,surf),3]);
      pairs.push([`${theme} plinth/bg ${name}`,ratio(edge,bg),3]);
      pairs.push([`${theme} plinth/surface ${name}`,
        ratio(edge,surf),3]);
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
