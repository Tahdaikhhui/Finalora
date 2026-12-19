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
// Round 32 design pass 31: native checkbox becomes a
// dimensional studio-material key. Previously only size and
// accent-color were styled, so the control that confirms
// settings, organizer rows and passport choices was the one
// flat browser-default surface left in every studio.
// Unchecked: surface-to-studio-tint gradient (mat-b 14%),
// border-strong edge, 6px radius, edge-line plinth.
// Checked: per-studio mat-a -> mat-b gradient (video
// indigo/cyan, image rust/amber, audio teal, caption
// navy/yellow, document slate/red, delivery violet/amber,
// passport bronze/gold -- distinct material, not same-tone),
// edge-line border, white check glyph. Existing tokens only;
// no new classes/tokens/colours (white/black check are the
// neutral extremes already used by badge/seal print rules).
// RTL: symmetric box and glyph, no physical inline geometry.
// 320px: existing fixed 20px size retained, no width added.
// Reduced motion: no transition/animation added.
// Forced colours: checked state uses Highlight/HighlightText;
// unchecked border/background are UA-forced and the check
// glyph remains the distinguishing mark. Print: tint and
// plinth removed, border and black check retained.
// No indeterminate state is set anywhere in shipped JS
// (grep: no checkbox indeterminate use), so no :indeterminate
// styling is needed. No browser rendering claimed; contrast
// below is numeric, tokens parsed from css/styles.css.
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

// Round 33 pin revision: the margin>=500 assertion was the
// Round 32 compaction milestone, not the budget (guard stays
// 13,200, not raised). Design pass 32 (first range track/
// thumb styling, tests/design-pass32.test.mjs) deliberately
// spends part of that margin, ending 12,895 gz / margin 305.
// Floor revised to margin>=250 so the spend is locked and
// cannot silently grow; pass 32 asserts the same floor.
test('budgets: css gzip-9 <= 13,200 guard, margin >= 250',()=>{
  const gz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(gz<=13_200,`css gz ${gz} > 13200 guard`);
  assert.ok(gz<=12_950,`css gz ${gz} margin under 250`);
});

test('design pass 31: checkbox material key, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  // Round 46 design pass 45: 24px target; dead accent-color removed.
  must('[type=checkbox]','width','24px');
  must('[type=checkbox]','height','24px');
  mustNot('[type=checkbox]','accent-color');
  // Unchecked material key.
  must('[type=checkbox]','appearance','none');
  must('[type=checkbox]','background',
    'linear-gradient(160deg,var(--s),color-mix(in srgb,var(--mb)14%,var(--s)))');
  must('input','border','1.5px solid var(--bs)') // Round 48: checkbox border decl was dead duplicate of input shell;
  must('[type=checkbox]','border-radius','var(--ir)'); // Round 46 per-studio geometry
  must('[type=checkbox]','box-shadow','inset 0 -3px 0 var(--el)');
  must('[type=checkbox]','display','grid');
  must('[type=checkbox]','place-items','center');
  must('[type=checkbox]','cursor','pointer');
  // Checked studio material + glyph.
  must('[type=checkbox]:checked','background',
    'linear-gradient(140deg,var(--ma),var(--mb))');
  must('[type=checkbox]:checked','border-color','var(--el)');
  must('[type=checkbox]:checked::after','content','"\u2713"');
  must('[type=checkbox]:checked::after','color','#fff');
  must('[type=checkbox]:checked::after','font-weight','800');
  must('[type=checkbox]:checked::after','line-height','1');
  // Forced colours / print guards.
  must('[type=checkbox]:checked','background','Highlight',
    'forced-colors');
  must('[type=checkbox]:checked::after','color','HighlightText',
    'forced-colors');
  must('[type=checkbox]','background','none','print');
  must('[type=checkbox]','box-shadow','none','print');
  must('[type=checkbox]:checked::after','color','#000','print');
  mustNot('[type=checkbox]','forced-color-adjust','none');
  // Focus ring untouched; no motion, width or physical
  // inline geometry in the checkbox rules.
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html :focus-visible','outline-color','var(--accent-text)');
  for(const r of rules.filter(r=>r.sels.some(s=>
      s.includes('[type=checkbox]'))))
    for(const [p,v] of r.decls){
      assert.ok(p!=='width'||v==='24px',
        'checkbox width stays the Round 46 24px target');
      assert.ok(!['transition','animation','min-width',
        'margin-left','margin-right','padding-left','padding-right',
        'border-left','border-right','left','right'].includes(p),
        'checkbox rule adds '+p);
    }
  must('*','transition','none!important',
    'prefers-reduced-motion:reduce');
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
const edgePct=theme=>Number(css.match(theme==='dark'
  ?/html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/
  :/body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/)[1])/100;
const tintPct=Number(css.match(
  /\[type=checkbox\]\{[^}]*var\(--mb\)(\d+)%/)[1])/100;

test('pass 31 contrast: checkbox pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const studioBlock=s=>blockOf(
    new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
  // Distinct material per studio, not same-tone.
  for(const k of ['--ma','--mb'])
    assert.equal(new Set(studios.map(s=>
      token(studioBlock(s),k))).size,studios.length,
      `every studio ${k} distinct`);
  assert.equal(new Set(studios.map(s=>
    token(studioBlock(s),'--me')+'/'+
    token(studioBlock(s),'--mb'))).size,studios.length,
    'every studio edge pair distinct');
  const contexts=[['root',lightRoot],
    ...studios.map(s=>[s,studioBlock(s)])];
  const WHITE=[255,255,255];
  for(const [name,b] of contexts){
    // White check on both checked-gradient endpoints.
    for(const k of ['--ma','--mb'])
      pairs.push([`${name} white check/${k}`,
        ratio(WHITE,hx(token(b,k))),4.5]);
    for(const [theme,blk] of [['light',lightRoot],
        ['dark',darkRoot]]){
      const edge=mix(hx(token(b,'--me')),edgePct(theme),
        hx(token(b,'--mb')));
      // Checked border/plinth against the grounds it sits on.
      for(const g of ['--s','--bg'])
        pairs.push([`${theme} ${name} edge-line/${g}`,
          ratio(edge,hx(token(blk,g))),3]);
      // Unchecked border against both gradient endpoints
      // (surface and the mat-b tint over surface).
      const bs=hx(token(blk,'--bs'));
      const surf=hx(token(blk,'--s'));
      pairs.push([`${theme} ${name} border-strong/surface`,
        ratio(bs,surf),3]);
      pairs.push([`${theme} ${name} border-strong/tint`,
        ratio(bs,mix(hx(token(b,'--mb')),tintPct,surf)),3]);
      pairs.push([`${theme} ${name} border-strong/bg`,
        ratio(bs,hx(token(blk,'--bg'))),3]);
    }
  }
  const failures=pairs.filter(([,r,min])=>r<min)
    .map(([n,r,min])=>`${n} ${r.toFixed(2)} < ${min}`);
  assert.deepEqual(failures,[]);
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  const worstUi=Math.min(...pairs.filter(([, ,min])=>min===3)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst check pair ${worstText.toFixed(2)}:1`);
  assert.ok(worstUi>=3,`worst UI pair ${worstUi.toFixed(2)}:1`);
});
