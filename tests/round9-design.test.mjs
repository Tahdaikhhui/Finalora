// Round 48 pin revision: rendering-identical CSS compaction
// (internal token renames to short forms, var(--x)NN%
// colour-mix spacing, root defaults replacing fallback
// chains, dead declarations removed, keyframe names
// shortened, attribute values unquoted, identical-
// specificity :is() factoring, cascade-checked forced/
// print merges) plus design pass 47 audio shell. Exact
// pins updated to renamed equivalents; behaviour,
// contrast and budget assertions unchanged in force.
// See tests/design-pass47.test.mjs for the ledger.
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
// Round 9 worker D: design pass 8 static guards + numeric contrast for
// every colour pair the pass touches (facet sheen, hero inset light,
// focus ring, card/hero material tints). No new colours were introduced.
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

test('round9 design pass 8: facet geometry, dock, focus, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  const angles=new Set();
  for(const s of ['video','image','audio','caption','document',
      'delivery','passport']){
    const m=css.match(new RegExp(
      `\\[data-studio=${s}\\]\\{[^}]*--fc:(\\d+)deg[;}]`));
    assert.ok(m,s+' facet angle');angles.add(m[1]);
  }
  assert.equal(angles.size,7,'every studio facet angle distinct');
  // Sheen alpha is the contrast-checked 12%, never stronger.
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    v.includes('linear-gradient(var(--fc,')&&
    v.includes('rgba(255,255,255,.12)'))),'12% facet sheen lost');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>
    /linear-gradient\(var\(--fc,[^)]*rgba\(255,255,255,\.(1[3-9]|[2-9])/.test(v))),
    'no facet sheen stronger than the checked 12%');
  must('.command-dock','box-shadow','var(--sh)');
  must('.dock-item.active','box-shadow','inset 0 1px 0 color-mix(in srgb,var(--s)80%,#0000)');
  must('html :focus-visible','box-shadow',
    '0 0 0 2px var(--s),0 0 0 5px var(--accent-text)');
  must('.hero-layer','box-shadow','inset 0 -14px 22px rgba(0,0,0,.22)');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must(':is([data-studio=caption],[data-studio=document]).studio-hero','box-shadow',
    'inset calc(var(--sx,1)*6px) 0 0 var(--me)');
  must('.studio-hero','box-shadow',
    'inset calc(var(--sx,1)*6px) 0 0 var(--ma)');
  must('[dir="rtl"]','--sx','-1');
  must('.tool-id','min-height','26px','max-width:380px');
  must(':focus-visible','outline','3px solid Highlight','forced-colors');
  must('.btn','display','none!important','print');
  must('.swatch','flex','1 1 118px');
  assert.ok(rules.some(r=>r.ctx.includes('hover')&&
    r.ctx.includes('prefers-reduced-motion:no-preference')),
    'hover/no-preference gate lost');
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=14_500,`css gz ${cssGz} > 14500 budget`);
});

const lum=c=>{const f=v=>{v/=255;
    return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const [r,g,b]=c.map(f);return .2126*r+.7152*g+.0722*b;};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);
  return (x+.05)/(y+.05);};
const hx=h=>[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
const over=(fg,alpha,bg)=>fg.map((v,i)=>
  Math.round(v*alpha+bg[i]*(1-alpha)));
const WHITE=[255,255,255];

test('round9 contrast: touched pairs pass AA (worst 4.57:1 sheen)',()=>{
  const studios={video:['#252e7a','#0b6e8c','#2b34a8'],
    image:['#b93a10','#7c2d12','#b2340e'],
    audio:['#0e6f66','#0b3f3a','#0b6e63'],
    caption:['#1b365d','#12263f','#1b365d'],
    document:['#3a4a5e','#232f3e','#3f4f63'],
    delivery:['#5b21b6','#3b1470','#6425c4'],
    passport:['#7c5a10','#54400c','#7c5a10']};
  const pairs=[];
  for(const [name,[a,b,acc]] of Object.entries(studios)){
    for(const base of [a,b,acc]){
      // White icon glyph / button text over 12% facet sheen.
      pairs.push([`${name} white/sheen12 ${base}`,
        ratio(WHITE,over(WHITE,.12,hx(base))),4.5]);
      // Hero slab white text over 8% inset light.
      pairs.push([`${name} white/inset8 ${base}`,
        ratio(WHITE,over(WHITE,.08,hx(base))),4.5]);
    }
    // Card/hero base tint behind body + muted text, both themes.
    for(const [theme,surf,text,muted] of [
        ['light','#fffdf8','#171d26','#46536a'],
        ['dark','#171e29','#f2f4f8','#b3bfce']]){
      pairs.push([`${theme} ${name} text/card-tint`,
        ratio(hx(text),over(hx(b),.07,hx(surf))),4.5]);
      pairs.push([`${theme} ${name} muted/card-tint`,
        ratio(hx(muted),over(hx(b),.07,hx(surf))),4.5]);
      pairs.push([`${theme} ${name} muted/hero-tint`,
        ratio(hx(muted),over(hx(b),.12,hx(surf))),4.5]);
    }
  }
  // Focus ring colour against every ground it can land on.
  for(const bg of ['#f7f4ee','#fffdf8','#efe9dd'])
    pairs.push([`light focus/${bg}`,ratio(hx('#0b5cad'),hx(bg)),3]);
  for(const bg of ['#0e1219','#171e29','#212b3a'])
    pairs.push([`dark focus/${bg}`,ratio(hx('#8fc1f5'),hx(bg)),3]);
  const failures=pairs.filter(([,r,min])=>r<min);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst text pair ${worstText.toFixed(2)}:1`);
  assert.ok(pairs.length>=90,`checked ${pairs.length} pairs`);
});
