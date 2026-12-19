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
// Round 29 worker C: design pass 28 — material select key.
// Surface: native <select> (75 selectInput uses across studios;
// no multiple-select exists in the shipped DOM). Until now it was
// the one everyday control with a flat native arrow: fields got
// recessed wells (pass 18) and buttons material keys (pass 23),
// but the dropdown affordance itself was unstyled. Pass 28 gives
// it a two-tone spectral chevron — accent-text half grading into
// the studio edge-line half — plus a 3px accent-text inline-end
// spine, so video indigo/cyan, image rust/amber, audio teal,
// caption navy/yellow, document slate/red, delivery violet/amber
// and passport bronze/gold selects are visibly distinct, not a
// same-tone recolour. Existing tokens only (#0000 is transparent,
// rendering-identical), no new colours/tokens/classes, no motion
// (reduced-motion trivially safe), no width declaration (320px
// safe; padding-inline-end reserves the chevron zone), RTL
// mirrors the chevron position (the chevron itself is symmetric,
// so the gradient halves keep their order), focus ring untouched.
// Forced-colours/print restore the native appearance in-section;
// the later print select reset also still follows and wins.
// Section 38 sits before section 37 so every earlier bounded
// slice stays true of its own section; no later rule overrides
// the chevron outside print/forced-colours (hover/focus only
// recolour the border, which is the intended state change).
// CSS gzip-9 (node zlib): 12,966 -> 13,093 (+127), inside the
// 13,200 guard with 107 B margin. No browser rendering claimed.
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

test('budgets: css gzip-9 <= 13,200 with >=100 margin',()=>{
  const gz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(gz<=13_200,`css gz ${gz} > 13200 guard`);
  assert.ok(gz<=13_100,`css gz ${gz} > 13100 pass-28 budget`);
});

test('design pass 28: select chevron, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('select','appearance','none');
  must('select','padding-inline-end','2rem');
  must('select','border-inline-end','3px solid var(--accent-text)');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must('select','background',
    'linear-gradient(45deg,#0000 50%,var(--accent-text)50%) calc(50% - .16rem + var(--sx,1)*(50% - .84rem)) 56%/.32rem .32rem no-repeat,linear-gradient(135deg,var(--el)50%,#0000 50%) calc(50% + .16rem + var(--sx,1)*(50% - .84rem)) 56%/.32rem .32rem no-repeat,var(--s)');
  must('[dir="rtl"]','--sx','-1');
  for(const ctx of ['forced-colors','print']){
    must('select','appearance','auto',ctx);
    must('select','background-image','none',ctx);}
  must(':focus-visible','outline','3px solid var(--fo)');
  mustNot('select','outline','none');
  must('select','border','0','print');
  must('select','background','none','print');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  const rootRule=rules.find(r=>!r.ctx&&r.sels.includes(':root'));
  assert.deepEqual(rootRule.decls.filter(([p])=>p.startsWith('--'))
    .map(([p])=>p).sort(),['--accent','--accent-text','--bg','--border','--bs','--ds','--ei','--eo','--err','--es','--fo','--go','--gr','--ir','--logo-a','--logo-b','--logo-c','--logo-seal','--ma','--mb','--me','--mu','--ok','--pt','--rd','--s','--s2','--sh','--text','--warn'],'root token inventory changed');
  // No multiple-select in shipped code for appearance:none to break.
  for(const f of ['js/ui.js','js/app.js','js/passport.js',
      'js/tools/video.js','js/tools/audio.js','js/tools/caption.js',
      'js/tools/image.js'])
    assert.doesNotMatch(readFileSync(resolve(root,f),'utf8'),
      /el\('select',\{[^}]*multiple/,f+' has no multiple select');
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
test('pass 28 contrast: select chevron/spine pairs pass AA',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const studioBlock=s=>blockOf(
    new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
  // Chevron/spine identity distinct per studio in both themes:
  // accent-text (spine + chevron half) and the edge-line pair
  // (mat-edge/mat-b) both differ across all seven studios.
  for(const theme of ['light','dark']){
    const accents=new Set(studios.map(s=>token(studioBlock(s),
      theme==='dark'?'--ad':'--accent')));
    assert.equal(accents.size,studios.length,
      `${theme} every studio accent distinct`);
    const edges=new Set(studios.map(s=>{
      const b=studioBlock(s);
      return token(b,'--me')+'/'+token(b,'--mb');}));
    assert.equal(edges.size,studios.length,
      `${theme} every studio edge pair distinct`);
  }
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const text=hx(token(blk,'--text'));
    const grounds=[['bg',hx(token(blk,'--bg'))],
      ['surface',hx(token(blk,'--s'))],
      ['surface2',hx(token(blk,'--s2'))]];
    for(const [name,s] of contexts){
      const b=s?studioBlock(s):lightRoot;
      const at=s?hx(token(b,theme==='dark'?'--ad':'--accent'))
        :hx(token(blk,theme==='dark'?'--accent-text':'--accent'));
      // --el: 30% mat-edge in light, 85% in dark (pass 17).
      const edge=mix(hx(token(b,'--me')),
        theme==='dark'?.85:.30,hx(token(b,'--mb')));
      // Select text sits on --s; spine/chevron accent half
      // must read against every ground the control can sit on;
      // the edge-line chevron half sits on --s itself.
      pairs.push([`${theme} text/surface ${name}`,
        ratio(text,grounds[1][1]),4.5]);
      for(const [g,ground] of grounds)
        pairs.push([`${theme} accent-text/${g} ${name}`,
          ratio(at,ground),3]);
      pairs.push([`${theme} edge-line/surface ${name}`,
        ratio(edge,grounds[1][1]),3]);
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
  assert.ok(pairs.length>=80,`checked ${pairs.length} pairs`);
});
