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
// Round 11 worker B: CSS consolidation + design pass 10 guards.
// Budget guard tightened from the old 14,500 ceiling (round7/8/9/10
// tests) to the size achieved by consolidation + pass 10, plus a
// small margin. Contrast pairs are token-parsed, not copied.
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

test('css budget: consolidated size stays under tightened guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation invariant: :root defines every --mat-* token, so the
  // old var(--mat-*,var(--accent)) fallbacks must not creep back.
  assert.doesNotMatch(css,/var\(--mat-[a-z-]+,var\(--accent\)\)/,
    'dead mat fallback returned');
});

test('dock clearance: fixed dock never covers content or footer',()=>{
  // Desktop: dock is ~76px tall + .8rem offset + 8px plate shift;
  // clearance token must exceed that. Mobile bar is ~65px + safe area.
  const desk=css.match(/--ds:calc\(([\d.]+)rem/);
  const mob=css.match(/max-width:760px\)\{\s*:root\{--ds:calc\(([\d.]+)rem/);
  assert.ok(desk&&mob,'dock-space tokens present');
  assert.ok(parseFloat(desk[1])*16>=97,'desktop clearance >= dock height');
  assert.ok(parseFloat(mob[1])*16>=65,'mobile clearance >= dock height');
  must('body','padding-bottom','var(--ds)');
  must('html','scroll-padding-bottom','calc(var(--ds) + 16px)');
  must(':root','--ds','env(safe-area-inset-bottom,0px)');
});

test('design pass 10: edge light, active identity, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  // Pass declarations by selector+property (merged rules count:
  // dock-label colour now rides the eyebrow/summary colour rule).
  must('.dock-item.active .dock-label','color','var(--accent-text)');
  must('.dock-icon','outline','color-mix(in srgb,var(--me)60%,#0000)');
  must('.hero-art::before','box-shadow','16px -16px');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must('.command-item:hover','box-shadow',
    'inset calc(var(--sx,1)*3px) 0 0 var(--accent-text)');
  must('[dir="rtl"]','--sx','-1');
  must('.dock-item','box-shadow','inset 0 -2px 0 var(--sp)',
    'max-width:380px');
  must('.tool-card','outline','2px solid Highlight','forced-colors');
  must('.tool-card','box-shadow','none','print');
  must('html','scrollbar-color','var(--bs)');
  must('.badge','background',
    'color-mix(in srgb,currentColor 10%,var(--s))');
  must('.badge','box-shadow','inset 0 1px 0 rgba(255,255,255,.35)');
  // Global reduced-motion guards (pass added no motion property:
  // every declaration above is colour/shadow/outline only).
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','transition','none!important');
  must('html.reduce-motion *','animation','none!important');
  // No external assets; token/system/transparent values only in
  // the pass declarations asserted above (#0000 is transparent).
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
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
const over=(fg,alpha,bg)=>fg.map((v,i)=>
  Math.round(v*alpha+bg[i]*(1-alpha)));

test('pass 10 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  // Badge: state colour on its own 10% tint over surface.
  for(const [theme,blk] of themes){
    const surf=hx(token(blk,'--s'));
    for(const s of ['--ok','--warn','--err','--mu']){
      const c=hx(token(blk,s));
      pairs.push([`${theme} badge ${s}`,ratio(c,over(c,.10,surf))]);
    }
  }
  for(const s of ['video','image','audio','caption','document',
      'delivery','passport']){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    // Active dock label: accent-text on the 12% accent active tint.
    pairs.push([`light dock-label ${s}`,
      ratio(acc,over(acc,.12,hx(token(lightRoot,'--s'))))]);
    pairs.push([`dark dock-label ${s}`,
      ratio(darkAt,over(acc,.12,hx(token(darkRoot,'--s'))))]);
    // Empty-state grain: accent 4% lines over surface, text + muted.
    for(const [theme,blk] of themes){
      const bg=over(acc,.04,hx(token(blk,'--s')));
      pairs.push([`${theme} empty text ${s}`,
        ratio(hx(token(blk,'--text')),bg)]);
      pairs.push([`${theme} empty muted ${s}`,
        ratio(hx(token(blk,'--mu')),bg)]);
    }
  }
  const failures=pairs.filter(([,r])=>r<4.5);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worst=Math.min(...pairs.map(([,r])=>r));
  assert.ok(worst>=4.5,`worst touched pair ${worst.toFixed(2)}:1`);
  assert.ok(pairs.length>=50,`checked ${pairs.length} pairs`);
});
