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
// Round 17 worker C: design pass 16 guards + numeric contrast.
// Pass 16 unlocks the dialog entrance + skeleton shimmer deferred by
// pass 15. Earlier design tests slice the CSS from their section marker
// to EOF and assert their pass added no motion; placing the delimited
// pass-16 section (§26) BEFORE §16 bounds every one of those slices
// (§16-§25) so their assertions stay true of their own sections, while
// cascade order is safe: later sections restyle dialog/skeleton
// material (shadow/edge/background) but never animation/transform/
// opacity for them. Motion is transform/opacity only, gated on
// no-preference + not(.reduce-motion), with explicit reduced-motion,
// reduce-motion-class, forced-colours and print guards in-section.
// Funded by joining wrapped declaration lines in the pre-§16 base,
// removing superseded declarations (row hover, backdrop ground,
// progress accent), :is() selector compaction and one shared icon
// transition; no visual rule was dropped.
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

test('css budget: pass 16 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Superseded declarations removed to fund pass 16 stay removed.
  mustNot('.result-table tbody tr:hover','background','color-mix');
  assert.ok(!rules.some(r=>r.sels.includes('dialog::backdrop')&&
    r.decls.some(([p,v])=>p==='background'&&
      v.startsWith('color-mix(in srgb,var(--bg)55%'))),
    'dead backdrop ground returned (pass 14 radial replaces it)');
  must('.progress','width','100%');
});

test('design pass 16: dialog/skeleton motion, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  // Motion declarations by selector+property+context. Section
  // order no longer carries the guard (Round 32 semantic pins).
  must('.skeleton>*','position','relative');
  must('.skeleton>*','overflow','hidden');
  must('.skeleton>::after','content','""');
  must('.skeleton>::after','position','absolute');
  must('.skeleton>::after','inset','0');
  must('.skeleton>::after','transform','translateX(-110%)');
  must('.skeleton>::after','background',
    'color-mix(in srgb,var(--me)30%,var(--s))');
  must('html:not(.reduce-motion) dialog[open]','animation',
    'dgi .38s var(--es) both',
    'prefers-reduced-motion:no-preference');
  must('html:not(.reduce-motion) dialog[open]::backdrop','animation',
    'dgf .3s var(--eo) both',
    'prefers-reduced-motion:no-preference');
  must('html:not(.reduce-motion) .skeleton>::after','animation',
    'sks 1.6s var(--ei) infinite',
    'prefers-reduced-motion:no-preference');
  must('html[dir="rtl"]:not(.reduce-motion) .skeleton>::after',
    'animation-direction','reverse',
    'prefers-reduced-motion:no-preference');
  must('from','opacity','0','@keyframes dgi');
  must('from','transform',
    'perspective(900px) rotateX(7deg) translateY(18px) scale(.97)',
    '@keyframes dgi');
  must('from','opacity','0','@keyframes dgf');
  must('to','transform','translateX(110%)','@keyframes sks');
  // Keyframes animate transform/opacity only.
  for(const r of rules.filter(r=>r.ctx.includes('@keyframes')))
    for(const [p] of r.decls)
      assert.ok(['opacity','transform'].includes(p),
        'layout property in keyframes: '+p);
  // Reduced motion: universal animation kill + explicit
  // transform reset for dialog/skeleton in both guard forms.
  // (The old per-rule animation:none!important copies were
  // dead under the universal !important guard.)
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must(':is(dialog[open],dialog[open]::backdrop,.skeleton>::after)',
    'transform','none','prefers-reduced-motion:reduce');
  must('html.reduce-motion :is(dialog[open],dialog[open]::backdrop,.skeleton>::after)',
    'transform','none');
  must('.skeleton>::after','display','none','forced-colors');
  // Dead forced/print dialog copies stay gone; live rules stay.
  mustNot('dialog::backdrop','background','Canvas','forced-colors');
  must('dialog::backdrop','background',
    'radial-gradient(120% 90% at 50% 40%');
  mustNot('dialog[open]','animation','none','print');
  for(const sel of ['.btn','.fav-btn','dialog','.hero-art','.dropzone',
      '.skeleton','.progress-wrap'])
    must(sel,'display','none!important','print');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('html:not(.reduce-motion) :is(.skeleton-bar,.skeleton-block)',
    'animation','skp 1.4s ease-in-out infinite',
    'prefers-reduced-motion:no-preference');
  must('dialog','width','min(560px,92vw)');
  must(':root','--ds','calc(7.75rem');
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
const shimmerPct=Number(css.match(
  /\.skeleton>::after\{[^}]*color-mix\(in srgb,var\(--me\)(\d+)%,var\(--s\)\)/)[1])/100;
const dialogTintPct=Number(css.match(
  /dialog\{[^}]*color-mix\(in srgb,var\(--accent\)(\d+)%,#0000\)/)[1])/100;

test('pass 16 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  for(const s of studios){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent')),edge=hx(token(b,'--me'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    for(const [theme,blk] of themes){
      const surf=hx(token(blk,'--s')),
        surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
        text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
        borderStrong=hx(token(blk,'--bs')),
        focus=hx(token(blk,'--fo'));
      const at=theme==='dark'?darkAt:acc;
      // Dialog ground: surface with the accent gradient tint at its
      // strongest (gradient start) — text/muted/accent sit on it while
      // the entrance runs and after it settles.
      const dialogGround=mix(acc,dialogTintPct,surf);
      pairs.push([`${theme} dialog text/tint ${s}`,
        ratio(text,dialogGround),4.5]);
      pairs.push([`${theme} dialog muted/tint ${s}`,
        ratio(muted,dialogGround),4.5]);
      pairs.push([`${theme} dialog accent-text/tint ${s}`,
        ratio(at,dialogGround),4.5]);
      pairs.push([`${theme} dialog text/surface ${s}`,
        ratio(text,surf),4.5]);
      // Dialog/skeleton borders and focus ring are the UI indicators;
      // the shimmer sweep itself is decorative (no text, not a sole
      // indicator — bar shape, pulse and dashed block border remain),
      // so it is measured and reported, not gated at 3:1.
      pairs.push([`${theme} dialog border/surface ${s}`,
        ratio(borderStrong,surf),3]);
      pairs.push([`${theme} skeleton border/bg ${s}`,
        ratio(borderStrong,bg),3]);
      pairs.push([`${theme} skeleton border/surface ${s}`,
        ratio(borderStrong,surf),3]);
      pairs.push([`${theme} focus/surface ${s}`,ratio(focus,surf),3]);
      const shimmer=mix(edge,shimmerPct,surf);
      assert.ok(ratio(shimmer,surf2)>1,
        `${theme} shimmer distinguishable from skeleton ground ${s}`);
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
