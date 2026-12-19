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
// Round 20 worker C: design pass 19 guards + numeric contrast.
// Pass 19 gives the two persistent navigation surfaces the Spatial
// Precision material treatment the cards/controls already have: the
// command dock gains a dimensional under-shelf (surface2 -> border
// gradient with an edge-line lip) and every dock item carries its own
// studio's spectral spine as a bottom edge-light (the --sp token
// from section 22, so each studio keeps its material identity), while
// top-nav links become shallow sheen wells on the edge-line and the
// current page becomes an accent pill. The delimited section (29) sits
// BEFORE section 28 so the section-28 bounded slice and every earlier
// slice guard stay true of their own sections; cascade order is safe
// because later sections restyle dock focus/active and forced-colours
// at equal or higher specificity, and guards are repeated in-section.
// Motion is transform only (top-nav lift), gated on hover +
// no-preference + not(.reduce-motion). Funded by consolidation, not by
// dropping visual rules: dead duplicate forced-colours/print guards in
// the base sections (identical later rules win), the dead 380px
// hero-icon svg size (its container is display:none there), redundant
// inherited colours, the visually-hidden/wordmark merges, body
// font-feature/text-rendering declarations that restate UA defaults
// (kern/liga are on by default), and hex-alpha notation for the same
// base rgba() colours. No new colours.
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
const gzFile=f=>gzipSync(readFileSync(resolve(root,f))).length;

test('budgets: css gz <= 13,200 and homepage gz <= 72,000',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  const homeJs=staticGraph('js/app.js');
  const homeTotal=gzFile('index.html')+gzFile('css/styles.css')
    +homeJs.reduce((a,f)=>a+gzFile(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  // Consolidation that funded pass 19 stays consolidated.
  mustNot('#main:focus','outline','none');
  must('main','outline','0');
  mustNot('.hero-layer-icon svg','width','21px','max-width:380px');
  for(const sel of ['.visually-hidden','.status:empty']){
    must(sel,'position','absolute');must(sel,'width','1px');
    must(sel,'clip-path','inset(50%)');must(sel,'white-space','nowrap');}
  assert.ok(!rules.some(r=>
    r.sels.includes('.top-nav a[aria-current=page]')&&
    r.sels.includes('.command-item:active')),
    'overridden aria-current base background returned');
});

test('design pass 19: nav depth, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.command-dock::before','background',
    'linear-gradient(var(--s2),var(--border))');
  must('.command-dock::before','box-shadow',
    'inset 0 -3px 0 var(--el)');
  must('.dock-item','box-shadow','inset 0 -3px 0 var(--sp)');
  must('.top-nav a','background',
    'linear-gradient(color-mix(in srgb,var(--s)55%,#0000),#0000)');
  must('.top-nav a','box-shadow','inset 0 -3px 0 var(--el)');
  must(".top-nav a[aria-current=page]",'background',
    'color-mix(in srgb,var(--accent)12%,var(--s))');
  must(".top-nav a[aria-current=page]",'color','var(--accent-text)');
  // Print guard remains (merged group); forced half was
  // UA-forced dead for shadow/image (see header). Live forced
  // dock/top-nav outline guard remains in the base group.
  for(const sel of ['.dock-item','.top-nav a','.command-dock::before']){
    must(sel,'box-shadow','none','print');
    must(sel,'background-image','none','print');}
  must('.dock-item.active','outline','2px solid Highlight',
    'forced-colors');
  must('html:not(.reduce-motion) :is(.swatch,.page-organizer li,.top-nav a,.check-row)',
    'transition','transform .25s var(--es)','hover');
  must('html:not(.reduce-motion) :is(:is(.page-organizer li,.check-row):is(:hover,:focus-within),.top-nav a:is(:hover,:focus-visible))',
    'transform','translateY(-2px)','hover');
  must('.dock-item','box-shadow','inset 0 -2px 0 var(--sp)',
    'max-width:380px');
  must('html.reduce-motion *','transition','none!important');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  mustNot('html.reduce-motion .top-nav a','transition');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('.tool-card','--sp',
    'color-mix(in srgb,var(--me)35%,var(--ma))');
  must('body','--el',
    'color-mix(in srgb,var(--me)30%,var(--mb))');
  must('.dock-item.active::after','content','""');
  must('.dock-item.active::after','inset','auto 22% 3px');
  must('.dock-item.active::after','height','3px');
  must('.dock-item','flex','1 1 0','max-width:760px');
  must('.dock-item','min-height','52px','max-width:760px');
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
// Spine/edge-line percentages bound to the CSS text, not restated.
const pctOf=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const spineLight=pctOf(
  /\.tool-card,\.studio-card,\.dock-item\{--sp:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--ma\)\)\}/,
  'spine light %');
const spineDark=pctOf(
  /html\[data-theme=dark\] :is\(\.tool-card,\.studio-card,\.dock-item\)\{--sp:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'spine dark %');
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');

test('pass 19 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  // Global chrome (shelf, top-nav) resolves edge-line from the root
  // material tokens; dock-item spine resolves per studio.
  const rootMatB=hx(token(lightRoot,'--mb')),
    rootMatEdge=hx(token(lightRoot,'--me'));
  for(const [theme,blk] of themes){
    const surf=hx(token(blk,'--s')),
      surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
      border=hx(token(blk,'--border')),focus=hx(token(blk,'--fo'));
    const edge=mix(rootMatEdge,theme==='dark'?edgeDark:edgeLight,
      rootMatB);
    // Dock tray ground: surface 90% over the page bg (section 4);
    // shelf gradient runs surface2 -> border under it.
    const tray=mix(surf,.9,bg);
    pairs.push([`${theme} dock label text`,ratio(text,tray),4.5]);
    pairs.push([`${theme} dock shelf edge/surface2`,
      ratio(edge,surf2),3]);
    pairs.push([`${theme} dock shelf edge/border`,
      ratio(edge,border),3]);
    pairs.push([`${theme} dock shelf edge/bg`,ratio(edge,bg),3]);
    // Top-nav well: surface-55% sheen over the header ground
    // (surface 92% over bg); current pill is accent 12% in surface
    // (per-studio accent-text checked in the studio loop below).
    const navGround=mix(surf,.55,mix(surf,.92,bg));
    pairs.push([`${theme} top-nav text`,ratio(text,navGround),4.5]);
    pairs.push([`${theme} top-nav muted`,ratio(muted,navGround),4.5]);
    pairs.push([`${theme} top-nav edge/surface`,ratio(edge,surf),3]);
    pairs.push([`${theme} top-nav edge/bg`,ratio(edge,bg),3]);
    pairs.push([`${theme} nav focus/surface`,ratio(focus,surf),3]);
    for(const s of studios){
      const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
      const acc=hx(token(b,'--accent')),matA=hx(token(b,'--ma')),
        matEdge=hx(token(b,'--me'));
      const darkAt=hx(css.match(new RegExp(
        `\\[data-studio=${s}\\]`+
        `\\{--ad:(#[0-9a-f]{6});`))[1]);
      const at=theme==='dark'?darkAt:acc;
      const spine=mix(matEdge,theme==='dark'?spineDark:spineLight,matA);
      // Dock item grounds: hover accent 8%, active accent 12%, both
      // mixed into surface over the tray.
      pairs.push([`${theme} dock hover text ${s}`,
        ratio(text,mix(acc,.08,surf)),4.5]);
      pairs.push([`${theme} dock active label ${s}`,
        ratio(at,mix(acc,.12,surf)),4.5]);
      pairs.push([`${theme} top-nav current ${s}`,
        ratio(at,mix(acc,.12,surf)),4.5]);
      pairs.push([`${theme} dock spine/tray ${s}`,
        ratio(spine,tray),3]);
      pairs.push([`${theme} dock spine/bg ${s}`,ratio(spine,bg),3]);
      pairs.push([`${theme} dock spine/hover ${s}`,
        ratio(spine,mix(acc,.08,surf)),3]);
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
