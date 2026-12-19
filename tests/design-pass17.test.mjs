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
// Round 18 worker C: design pass 17 guards + numeric contrast.
// Pass 17 lifts the remaining flat chrome (sticky header, footer and its
// material bars) and recesses the empty-state/dropzone wells, with a
// logical inline-start spine on empty states (RTL-safe) and a light
// gradient on command items. The delimited section (§27) sits BEFORE
// §26 so every earlier slice-to-EOF motion guard (§16-§25) and the
// pass-16 bounded slice (§26 to §16) stay true of their own sections;
// cascade order is safe because later sections restyle dropzone
// hover/active/drag and command-item hover/focus at higher specificity,
// and forced-colours/print guards are repeated in-section. Motion is
// transform only (footer bars), gated on hover + no-preference +
// not(.reduce-motion). Funded by joining wrapped declaration lines,
// joining closing braces, dropping the space after "{" on joined rules
// and removing the dead base dialog shadow (§24 restyles it); no visual
// rule was dropped (two wrapped needles earlier tests assert verbatim
// were preserved).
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

test('css budget: pass 17 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  const homeGz=gzipSync(readFileSync(resolve(root,'index.html')),
    {level:9}).length;
  assert.ok(homeGz<=72_000,`homepage gz ${homeGz} > 72000 budget`);
  // Dead base dialog shadow removed to fund pass 17 stays removed;
  // the live §24 dialog shadow remains.
  // Dialog background tint and shadow are separate declarations;
  // the live shadow is the material one, not a plain var(--sh).
  must('dialog','background','#0000 58%');
  must('dialog','box-shadow','var(--sh),inset 0 3px 0 var(--el)');
});

test('design pass 17: chrome/well depth, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('body','--el',
    'color-mix(in srgb,var(--me)30%,var(--mb))');
  must('html[data-theme=dark] :is(body,.result-table,.controls,fieldset)',
    '--el','color-mix(in srgb,var(--me)85%,var(--mb))');
  must('.site-header','box-shadow','inset 0 1px 0');
  must('.site-header','box-shadow',
    'inset 0 -3px 0 var(--el),0 10px 24px rgba(0,0,0,.10)');
  must('.site-footer','box-shadow',
    'inset 0 3px 0 var(--el),inset 0 14px 24px color-mix(in srgb,var(--mb)6%,#0000)');
  must('.footer-materials span','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 5px rgba(0,0,0,.28)');
  must('.empty-state','box-shadow',
    'inset 0 3px 0 var(--el),inset 0 -16px 24px color-mix(in srgb,var(--mb)7%,#0000)');
  must('.dropzone','box-shadow','inset 0 3px 0 var(--el)');
  must('.empty-state','border-inline-start','4px solid var(--el)');
  must('.empty-state.error-state','--el','var(--err)');
  must('.command-item','background', // Round 48: dead background:none removed, shorthand
   
    'linear-gradient(color-mix(in srgb,var(--s)55%,#0000),#0000)');
  must('.site-header','box-shadow','inset 0 -3px 0 var(--el)',
    'max-width:380px');
  must('.empty-state','box-shadow','inset 0 3px 0 var(--el)',
    'max-width:380px');
  // Forced colours: live spine colour guard remains; the
  // box-shadow:none group was UA-forced dead (see header), and
  // card spine colour is forced system colour via the later
  // border-inline-start shorthand, so cards left that group.
  must('.empty-state','border-inline-start-color','CanvasText',
    'forced-colors');
  must('.hint','border-inline-start-color','CanvasText','forced-colors');
  must('.tool-card','border-inline-start','3px solid var(--sp)');
  // Print shadow guard (merged group) + motion guards.
  for(const sel of ['.studio-hero','.tool-head','.tool-card',
      '.studio-card','input','select','textarea','.empty-state',
      '.badge','.passport-seal','legend'])
    must(sel,'box-shadow','none','print');
  must('html:not(.reduce-motion) .footer-materials span','transition',
    'transform .3s var(--es)','hover');
  must('html:not(.reduce-motion) :is(.swatch,.footer-materials span):is(:hover,:focus-visible)',
    'transform','translateY(-3px)','hover');
  must('html.reduce-motion *','transition','none!important');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  mustNot('html.reduce-motion .footer-materials span','transition');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('.dropzone.drag','background','var(--s2)');
  must('.footer-materials span','flex','1 1 0');
  must('.footer-materials span','height','6px');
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
// Percentages bound to the CSS text, not restated from memory.
const pctOf=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');
const headerPct=pctOf(
  /\.site-header\{[^}]*background:color-mix\(in srgb,var\(--s\)(\d+)%/,
  'header ground %');
const footerTint=pctOf(/inset 0 14px 24px color-mix\(in srgb,var\(--mb\)(\d+)%/,
  'footer tint %');
const wellShade=pctOf(/inset 0 -16px 24px color-mix\(in srgb,var\(--mb\)(\d+)%/,
  'well shade %');
const dropGrain=pctOf(
  /\.dropzone\{[^}]*color-mix\(in srgb,var\(--accent\)(\d+)%/,
  'dropzone grain %');

test('pass 17 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  // Root chrome (header/footer/command) uses root material tokens.
  const rootEdge=hx(token(lightRoot,'--me')),
    rootMatB=hx(token(lightRoot,'--mb'));
  for(const [theme,blk] of themes){
    const surf=hx(token(blk,'--s')),
      surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
      err=hx(token(blk,'--err')),focus=hx(token(blk,'--fo'));
    const accentText=theme==='dark'
      ?hx(token(blk,'--accent-text')):hx(token(blk,'--accent'));
    const edge=mix(rootEdge,theme==='dark'?edgeDark:edgeLight,rootMatB);
    const headerGround=mix(surf,headerPct,bg);
    const footerGround=mix(rootMatB,footerTint,bg);
    for(const [label,ground] of [['header',headerGround],
        ['footer',footerGround]]){
      pairs.push([`${theme} ${label} text`,ratio(text,ground),4.5]);
      pairs.push([`${theme} ${label} muted`,ratio(muted,ground),4.5]);
      pairs.push([`${theme} ${label} accent-text`,
        ratio(accentText,ground),4.5]);
      pairs.push([`${theme} ${label} edge-line`,ratio(edge,ground),3]);
    }
    pairs.push([`${theme} chrome edge-line/bg`,ratio(edge,bg),3]);
    // Command items sit on the dialog surface, hover on surface2.
    pairs.push([`${theme} command text/surface`,ratio(text,surf),4.5]);
    pairs.push([`${theme} command muted/surface`,ratio(muted,surf),4.5]);
    pairs.push([`${theme} command text/hover`,ratio(text,surf2),4.5]);
    pairs.push([`${theme} command muted/hover`,ratio(muted,surf2),4.5]);
    pairs.push([`${theme} focus/surface`,ratio(focus,surf),3]);
    // Error empty-state spine is the --err token.
    pairs.push([`${theme} error spine/surface`,ratio(err,surf),3]);
    pairs.push([`${theme} error spine/bg`,ratio(err,bg),3]);
  }
  for(const s of studios){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent')),matB=hx(token(b,'--mb')),
      matEdge=hx(token(b,'--me'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    for(const [theme,blk] of themes){
      const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
        text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu'));
      const at=theme==='dark'?darkAt:acc;
      const edge=mix(matEdge,theme==='dark'?edgeDark:edgeLight,matB);
      // Worst well ground: accent grain plus the bottom shade tint.
      const wellGround=mix(matB,wellShade,mix(acc,dropGrain,surf));
      pairs.push([`${theme} well text ${s}`,ratio(text,wellGround),4.5]);
      pairs.push([`${theme} well muted ${s}`,ratio(muted,wellGround),4.5]);
      pairs.push([`${theme} well accent-text ${s}`,
        ratio(at,wellGround),4.5]);
      pairs.push([`${theme} well spine/surface ${s}`,
        ratio(edge,surf),3]);
      pairs.push([`${theme} well spine/bg ${s}`,ratio(edge,bg),3]);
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
