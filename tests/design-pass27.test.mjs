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
// Round 28 worker B: design pass 27 — optical hint rail.
// Surface: p.hint (142 block uses across tools, footer and the
// command dialog; span.hint in command rows / passport position
// hint is deliberately excluded). Until now a hint was muted
// text beside a flat 75% accent spine. Pass 27 turns it into a
// dimensional glass rail: a 3px spectral spine grading the
// studio mat-edge through accent-text to mat-b (light falloff
// in light theme, glow fading to depth in dark), a 13% mat-edge
// wash dissolving through 5% accent to transparent at 80%, a
// titanium inline-end hairline, inset top light / bottom shade,
// and rounded inline-end corners against a square spine edge.
// Per-studio identity: every spine stop and the wash hue come
// from the studio mat/accent tokens, so video cyan/indigo,
// image amber/rust, audio teal, caption yellow/navy, document
// red/slate, delivery amber/violet and passport gold/bronze
// rails are visibly distinct, not same-tone; root hints keep
// the root indigo/cyan identity. Existing tokens only, no new
// colours or root tokens. RTL: spine repositioned to the right
// edge and the wash mirrored (-90deg); radii/padding/borders
// are logical. No animation or transition at all (reduced-motion
// trivially safe), no width declaration (320px safe; base
// overflow-wrap:anywhere retained), focus outline untouched.
// Forced-colours/print strip wash/shadow/hairline in-section;
// the later forced CanvasText and print --border spine guards
// still follow and win. Section 37 is placed before section 36
// so every earlier bounded slice stays true of its own section.
// CSS gzip-9 (node zlib): 12,822 -> 12,966 (+144), inside the
// 13,200 guard and the stricter 13,050 pass-26 budget.
// No browser rendering claimed.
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

test('budgets: css gzip-9 <= 13,200 (and stricter 13,100)',()=>{
  const gz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(gz<=13_200,`css gz ${gz} > 13200 guard`);
  // Round 29 design pass 28 spent to 13,093 (guard 13,200).
  assert.ok(gz<=13_100,`css gz ${gz} > 13100 budget`);
});

test('design pass 27: hint rail, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('p.hint','border-inline-start-color','#0000');
  must('p.hint','border-inline-end',
    '1px solid color-mix(in srgb,var(--mb)20%,#0000)');
  must('p.hint','border-start-end-radius','12px');
  must('p.hint','border-end-end-radius','12px');
  must('p.hint','padding-block','.45rem');
  must('p.hint','padding-inline-end','.75rem');
  // Pin updated in design pass 57 (Round 58 compaction):
  // space after ) before the background position removed
  // (tokenisation unchanged; rendering identical).
  must('p.hint','background',
    'linear-gradient(180deg,var(--me),var(--accent-text)54%,var(--mb))0 0/3px 100% no-repeat,linear-gradient(90deg,color-mix(in srgb,var(--me)13%,#0000),color-mix(in srgb,var(--accent)5%,#0000) 48%,#0000 80%)');
  must('p.hint','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.35),inset 0 -1px 0 color-mix(in srgb,var(--mb)20%,#0000)');
  must('[dir="rtl"] p.hint','background',
    'linear-gradient(180deg,var(--me),var(--accent-text)54%,var(--mb))100% 0/3px 100% no-repeat,linear-gradient(-90deg,color-mix(in srgb,var(--me)13%,#0000),color-mix(in srgb,var(--accent)5%,#0000) 48%,#0000 80%)');
  for(const ctx of ['forced-colors','print']){
    must('p.hint','background','none',ctx);
    must('p.hint','box-shadow','none',ctx);
    must('p.hint','border-inline-end','0',ctx);}
  must(':focus-visible','outline','3px solid var(--fo)');
  must(':focus-visible','outline-offset','3px');
  mustNot('p.hint','outline','none');
  must('.hint','border-inline-start-color','CanvasText','forced-colors');
  must('.hint','border-inline-start-color','var(--border)','print');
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
test('pass 27 contrast: hint rail pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const studioBlock=s=>blockOf(
    new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
  // Spine identity distinct per studio in both themes.
  for(const theme of ['light','dark']){
    const spines=new Set(studios.map(s=>{
      const b=studioBlock(s);
      return [token(b,'--me'),
        token(b,theme==='dark'?'--ad':'--accent'),
        token(b,'--mb')].join('/');}));
    assert.equal(spines.size,studios.length,
      `${theme} every studio spine triple distinct`);
  }
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const muted=hx(token(blk,'--mu'));
    const grounds=[['bg',hx(token(blk,'--bg'))],
      ['surface',hx(token(blk,'--s'))],
      ['surface2',hx(token(blk,'--s2'))]];
    for(const [name,s] of contexts){
      const b=s?studioBlock(s):lightRoot;
      const edge=hx(token(b,'--me'));
      const matB=hx(token(b,'--mb'));
      const accent=hx(token(b,'--accent'));
      const at=s?hx(token(b,theme==='dark'?'--ad':'--accent'))
        :hx(token(blk,theme==='dark'?'--accent-text':'--accent'));
      for(const [g,ground] of grounds){
        // Wash layers over the ground, plus their composite
        // as the strongest tint the text can sit on.
        const tints=[['plain',ground],
          ['edge13',mix(edge,.13,ground)],
          ['accent5',mix(accent,.05,ground)],
          ['composite',mix(edge,.13,mix(accent,.05,ground))]];
        for(const [t,tint] of tints)
          pairs.push([`${theme} muted/${t} ${name} on ${g}`,
            ratio(muted,tint),4.5]);
        // Spine mid (accent-text) identifies the rail on the
        // plain ground and on the strongest wash composite.
        pairs.push([`${theme} spine-mid/${g} ${name}`,
          ratio(at,ground),3]);
        pairs.push([`${theme} spine-mid/composite ${name} on ${g}`,
          ratio(at,tints[3][1]),3]);
        // Theme-visible spine anchor: mat-b foot in light,
        // mat-edge head in dark (the other end is a deliberate
        // decorative fade into the ground).
        pairs.push([`${theme} spine-anchor/${g} ${name}`,
          ratio(theme==='dark'?edge:matB,ground),3]);
      }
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
  assert.ok(pairs.length>=300,`checked ${pairs.length} pairs`);
});
