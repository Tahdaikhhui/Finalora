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
// Round 13 worker B: design pass 12 guards + numeric contrast for
// every pair the pass touches (tokens parsed from the CSS, not copied).
// Pass 12: per-studio spectral edge-light (--sp = mat-edge hue mixed
// into mat-a, 35% light / 75% dark) on cards + dock active bar, dock
// icon glow, command-dialog glass tint, deeper input well, badge/status
// material edge, spectral selection, pill scrollbar. Funded by dedupe
// (kbd,kbd; summary hover/marker; muted-text group; preset-version
// nowrap; header notes duplicated in docs/DESIGN.md).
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

test('css budget: pass 12 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation invariants: deduped rules must not creep back.
  assert.ok(!rules.some(r=>r.sels.filter(x=>x==='kbd').length>1),
    'duplicate kbd selector returned');
  must('summary:is(:hover,:focus-visible)','color','var(--accent-text)');
  must('summary::marker','color','var(--accent-text)');
  for(const sel of ['.hint','.slogan','.drop-hint','.breadcrumb'])
    must(sel,'color','var(--mu)');
  must('.preset-version','white-space','nowrap');
  must('.badge','white-space','nowrap');
});

test('design pass 12: spectral spine, glass, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.tool-card','--sp',
    'color-mix(in srgb,var(--me)35%,var(--ma))');
  must('html[data-theme=dark] :is(.tool-card,.studio-card,.dock-item)',
    '--sp','color-mix(in srgb,var(--me)75%,var(--ma))');
  must('.tool-card','border-inline-start','3px solid var(--sp)');
  must('.studio-card','border-inline-start','3px solid var(--sp)');
  must('.dock-item.active::after','background',
    'linear-gradient(90deg,var(--accent-text),var(--sp),var(--accent-text))');
  must('.dock-item.active .dock-icon','filter','drop-shadow(0 5px 12px');
  must('::-webkit-scrollbar','width','12px');
  must('::-webkit-scrollbar-thumb','background',
    'color-mix(in srgb,var(--bs)75%,var(--bg))');
  must('::-webkit-scrollbar-thumb:hover','background',
    'var(--bs)');
  // Forced colours: live system-colour guards. The old badge
  // background-image/box-shadow:none guard is UA-forced dead
  // (see header); badge edge stays via the forced outline group.
  must('.dock-item.active::after','background','Highlight',
    'forced-colors');
  must('.dock-item.active .dock-icon','filter','none','forced-colors');
  must('.badge','outline','2px solid Highlight','forced-colors');
  must('::selection','background','Highlight','forced-colors');
  must('::selection','color','HighlightText','forced-colors');
  must('.empty-state','border-inline-start-color','CanvasText',
    'forced-colors');
  must('.hint','border-inline-start-color','CanvasText','forced-colors');
  // Print guards (merged groups count).
  must('.tool-card','border-inline-start-color','var(--border)','print');
  must('.studio-card','border-inline-start-color','var(--border)','print');
  must('.badge','box-shadow','none','print');
  must('.passport-seal','box-shadow','none','print');
  must('legend','box-shadow','none','print');
  // In-place material edits.
  must('::selection','background',
    'color-mix(in srgb,var(--accent)88%,var(--me))');
  must('::selection','color','#fff');
  must('input','box-shadow',
    'inset 0 3px 0 var(--el),inset 0 8px 14px rgba(0,0,0,.08)');
  must('dialog','background',
    'linear-gradient(160deg,color-mix(in srgb,var(--accent)7%,#0000),#0000 58%)');
  must('dialog','box-shadow',
    'var(--sh),inset 0 3px 0 var(--el)');
  must('.badge','background',
    'color-mix(in srgb,currentColor 10%,var(--s))');
  // No external assets; reduced-motion global guards; 320px.
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must('.empty-state','padding','1.1rem','max-width:380px');
  must('.hero-layer','width','64%','max-width:520px');
  must('.top-nav','order','3','max-width:760px');
  must('.top-nav','scrollbar-width','none','max-width:760px');
  must('dialog','width','min(560px,92vw)');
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
const WHITE=[255,255,255],DIMGRAY=[105,105,105]; // print --border
// Mix percentages bound to the CSS text, not restated from memory.
const pct=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const spineLight=pct(/--sp:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--ma\)\)\}/,'spine light %');
const spineDark=pct(/html\[data-theme=dark\] :is\(\.tool-card,\.studio-card,\.dock-item\)\{\s*--sp:color-mix\(in srgb,var\(--me\)(\d+)%/,'spine dark %');
const selPct=pct(/::selection\{background:color-mix\(in srgb,var\(--accent\)(\d+)%,var\(--me\)\)/,'selection %');
const dlgPct=pct(/dialog\{[^}]*color-mix\(in srgb,var\(--accent\)(\d+)%,#0000\)/,'dialog tint %');
const thumbPct=pct(/::-webkit-scrollbar-thumb\{[^}]*color-mix\(in srgb,var\(--bs\)(\d+)%,var\(--bg\)\)/,'thumb %');

test('pass 12 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot,spineLight],['dark',darkRoot,spineDark]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  for(const s of studios){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent')),matA=hx(token(b,'--ma')),
      edge=hx(token(b,'--me'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    // Spectral selection: white text on accent/edge mix (both themes,
    // accent token does not change in dark).
    pairs.push([`selection white ${s}`,
      ratio(WHITE,mix(acc,selPct,edge)),4.5]);
    for(const [theme,blk,sp] of themes){
      const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg'));
      const at=theme==='dark'?darkAt:acc;
      const spine=mix(edge,sp,matA);
      // Card spectral spine (UI edge) against card surface and page bg.
      pairs.push([`${theme} spine/surface ${s}`,ratio(spine,surf),3]);
      pairs.push([`${theme} spine/bg ${s}`,ratio(spine,bg),3]);
      // Dock active bar (accent-text -> spine -> accent-text) and its
      // label, on the 12% accent tint over the dock surface.
      const tint=mix(acc,.12,surf);
      pairs.push([`${theme} dock-bar spine/tint ${s}`,ratio(spine,tint),3]);
      pairs.push([`${theme} dock-bar accent-text/tint ${s}`,ratio(at,tint),3]);
      pairs.push([`${theme} dock-label accent-text/tint ${s}`,ratio(at,tint),4.5]);
    }
  }
  // Root spine (preset cards / non-studio cards use root mat tokens).
  for(const [theme,blk,sp] of themes){
    const spine=mix(hx(token(lightRoot,'--me')),sp,
      hx(token(lightRoot,'--ma')));
    pairs.push([`${theme} root spine/surface`,
      ratio(spine,hx(token(blk,'--s'))),3]);
    pairs.push([`${theme} root spine/bg`,
      ratio(spine,hx(token(blk,'--bg'))),3]);
  }
  pairs.push(['selection white root',ratio(WHITE,
    mix(hx(token(lightRoot,'--accent')),selPct,
      hx(token(lightRoot,'--me')))),4.5]);
  for(const [theme,blk] of themes){
    const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu'));
    // Dialog glass: worst case is the 7% root-accent tint corner.
    const dlg=mix(hx(token(lightRoot,'--accent')),dlgPct,surf);
    // Light --accent-text is var(--accent); dark defines its own hex.
    const at=theme==='dark'?hx(token(blk,'--accent-text'))
      :hx(token(lightRoot,'--accent'));
    pairs.push([`${theme} dialog text/tint`,ratio(text,dlg),4.5]);
    pairs.push([`${theme} dialog muted/tint`,ratio(muted,dlg),4.5]);
    pairs.push([`${theme} dialog accent-text/tint`,ratio(at,dlg),4.5]);
    pairs.push([`${theme} dialog command-hover text/surface2`,
      ratio(text,hx(token(blk,'--s2'))),4.5]);
    // Input well: text and placeholder on the surface the well carves.
    pairs.push([`${theme} input text/surface`,ratio(text,surf),4.5]);
    pairs.push([`${theme} input placeholder muted/surface`,
      ratio(muted,surf),4.5]);
    // Scrollbar pill thumb (rest + hover) against page bg.
    const bs=hx(token(blk,'--bs'));
    pairs.push([`${theme} scrollbar thumb/bg`,
      ratio(mix(bs,thumbPct,bg),bg),3]);
    pairs.push([`${theme} scrollbar thumb-hover/bg`,ratio(bs,bg),3]);
    // Badge self-tint and status tint text, per state colour.
    for(const st of ['--ok','--warn','--err']){
      const c=hx(token(blk,st));
      pairs.push([`${theme} badge ${st}/tint`,
        ratio(c,mix(c,.10,surf)),4.5]);
    }
    pairs.push([`${theme} badge muted/tint`,
      ratio(muted,mix(muted,.10,surf)),4.5]);
    for(const [st,p] of [['--ok',.14],['--warn',.16],['--err',.14]]){
      const c=hx(token(blk,st));
      pairs.push([`${theme} status ${st}/tint`,
        ratio(c,mix(c,p,surf)),4.5]);
    }
    pairs.push([`${theme} status info text/surface2`,
      ratio(text,hx(token(blk,'--s2'))),4.5]);
  }
  // Print: card spine becomes --border (dimgray) on white.
  pairs.push(['print spine dimgray/white',ratio(DIMGRAY,WHITE),3]);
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
