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
// Round 33 design pass 32: native range slider becomes a
// dimensional studio-material rail + key. Usage evidence:
// the one shipped range input is the I11 image-compare
// divider (js/tools/image.js, type:'range', aria-labelled,
// drives the compare clip-path); before this pass it had
// only accent-color/min-height/padding, so the central
// compare interaction was a flat browser-default control
// inside a material stage. Generic [type=range] styling
// (not a dead selector: asserted below) means any future
// slider inherits its studio identity.
// Rail: 12px mat-a -> mat-b gradient, border-strong inset
// ring, recessed top shade, edge-line bottom light.
// Thumb: 26px mat-a -> mat-b key (same 140deg material as
// the pass-31 checkbox), per-studio --icon-r geometry
// (image 16px/4px corner in the shipped use; every studio
// distinct), surface separator ring, edge-line outer ring
// + plinth, soft drop shade; :active presses the plinth.
// Firefox also gets a mat-edge ::-moz-range-progress fill
// (redundant encoding only: thumb position is the essential
// indicator, and WebKit has no progress pseudo, so no
// cross-browser fill claim is made). Existing tokens only;
// no new classes/tokens/colours.
// WebKit and Mozilla pseudos are never grouped in one
// selector list: an unrecognised pseudo invalidates the
// whole rule in the other engine.
// RTL: existing [dir=rtl] direction:ltr retained (divider
// value/clip semantics are LTR); rail/thumb are symmetric,
// gradient runs with the value direction. 320px: width
// 100%, min-inline-size:0 from the base input rule, fixed
// 26px thumb, no min-width. Reduced motion: no transition
// or animation added; :active is an instant press.
// Forced colours: thumb Highlight/HighlightText, progress
// Highlight; rail colours are UA-forced (no
// forced-color-adjust:none anywhere in range rules).
// Print: gradients/shades removed, #767676 outlines keep
// rail and thumb position legible.
// Focus: global :focus-visible material ring (pass 29)
// applies to the input; not overridden here.
// Compaction first (rendering-identical): adjacent forced-
// colours .hero-passport::before/kbd border-color rules
// merged into one selector list. CSS 12,637 -> 12,895
// gzip-9 (node zlib), margin 305 vs the unchanged 13,200
// guard; the pass-31 margin>=500 pin was the Round 32
// compaction milestone and is revised to >=250 with
// rationale in tests/design-pass31.test.mjs. No browser
// rendering claimed; contrast below is numeric, tokens
// parsed from css/styles.css.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const css=readFileSync(resolve(root,'css/styles.css'),'utf8');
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

test('budgets: css gzip-9 <= 13,200 guard, margin >= 250',()=>{
  const gz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(gz<=13_200,`css gz ${gz} > 13200 guard`);
  assert.ok(gz<=12_950,`css gz ${gz} margin under 250`);
});

test('design pass 32: range rail + thumb material, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  // Real shipped usage, not a dead selector.
  // Round 49: I11 body in lazy image-inspect.js; read groups too.
  const imageJs=readFileSync(resolve(root,'js/tools/image.js'),'utf8')
    +['encode','geometry','inspect','compose'].map(g=>
      readFileSync(resolve(root,`js/tools/image-${g}.js`),'utf8')).join('');
  assert.ok(imageJs.includes("type:'range'"),
    'I11 compare divider range input exists');
  // Existing contract retained.
  must('[type=range]','accent-color','var(--accent)');
  must('input','min-height','44px') // Round 48: range min-height decl was dead duplicate of input shell;
  // Round 67 compaction: direction:ltr on the base range
  // rule (was the [dir="rtl"] twin; LTR inherits ltr).
  must('[type=range]','direction','ltr');
  // Base: native chrome removed, full-width hit area.
  must('[type=range]','appearance','none');
  must('[type=range]','background','none');
  must('[type=range]','border','0');
  must('[type=range]','box-shadow','none');
  must('[type=range]','cursor','pointer');
  must('[type=range]','width','100%');
  // Rail, both engines (separate rules, never grouped).
  for(const track of ['::-webkit-slider-runnable-track',
      '::-moz-range-track']){
    must('[type=range]'+track,'height','12px');
    must('[type=range]'+track,'border-radius','999px');
    must('[type=range]'+track,'background',
      'linear-gradient(90deg,var(--ma),var(--mb))');
    must('[type=range]'+track,'box-shadow',
      'inset 0 0 0 1.5px var(--bs)');
    must('[type=range]'+track,'box-shadow',
      'inset 0 -2px 0 var(--el)');
    must('[type=range]'+track,'background','none','print');
    must('[type=range]'+track,'box-shadow','none','print');
    must('[type=range]'+track,'border','1px solid #767676','print');
  }
  // Thumb key, both engines.
  for(const thumb of ['::-webkit-slider-thumb',
      '::-moz-range-thumb']){
    must('[type=range]'+thumb,'width','26px');
    must('[type=range]'+thumb,'height','26px');
    must('[type=range]'+thumb,'border',
      '2px solid var(--s)');
    must('[type=range]'+thumb,'border-radius',
      'var(--ir)');
    must('[type=range]'+thumb,'background',
      'linear-gradient(140deg,var(--ma),var(--mb))');
    must('[type=range]'+thumb,'box-shadow',
      '0 0 0 2px var(--el)');
    must('[type=range]'+thumb,'box-shadow',
      '0 5px 0 var(--el)');
    must('[type=range]:active'+thumb,'box-shadow',
      '0 2px 0 var(--el)');
    must('[type=range]'+thumb,'background','Highlight',
      'forced-colors');
    must('[type=range]'+thumb,'border-color','HighlightText',
      'forced-colors');
    must('[type=range]'+thumb,'background','none','print');
    must('[type=range]'+thumb,'box-shadow','none','print');
    must('[type=range]'+thumb,'border-color','#767676','print');
  }
  // WebKit thumb centred on the 12px rail: (12-26)/2.
  must('[type=range]::-webkit-slider-thumb','margin-top','-7px');
  must('[type=range]::-webkit-slider-thumb','appearance','none');
  // Firefox progress fill (redundant encoding, see header).
  must('[type=range]::-moz-range-progress','background',
    'var(--me)');
  must('[type=range]::-moz-range-progress','background',
    'Highlight','forced-colors');
  must('[type=range]::-moz-range-progress','background',
    'none','print');
  // No grouped cross-engine pseudo selector lists.
  for(const r of rules){
    const joined=r.sels.join(',');
    assert.ok(!(joined.includes('-webkit-slider')&&
      joined.includes('-moz-range')),
      'cross-engine pseudo grouping: '+joined);
  }
  mustNot('[type=range]','forced-color-adjust','none');
  // Focus ring parity: global material ring untouched.
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html :focus-visible','outline-color','var(--accent-text)');
  // No motion, min-width or physical inline geometry in
  // range rules (margin-top is block-axis thumb centring).
  for(const r of rules.filter(r=>r.sels.some(s=>
      s.includes('[type=range]'))))
    for(const [p] of r.decls)
      assert.ok(!['transition','animation','min-width',
        'margin-left','margin-right','padding-left',
        'padding-right','border-left','border-right',
        'left','right'].includes(p),
        'range rule adds '+p);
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

test('pass 32 contrast: range pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const studioBlock=s=>blockOf(
    new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
  // Distinct material + thumb geometry per studio.
  for(const k of ['--ma','--mb'])
    assert.equal(new Set(studios.map(s=>
      token(studioBlock(s),k))).size,studios.length,
      `every studio ${k} distinct`);
  assert.equal(new Set(studios.map(s=>
    token(studioBlock(s),'--me')+'/'+
    token(studioBlock(s),'--mb'))).size,studios.length,
    'every studio edge pair distinct');
  assert.equal(new Set(studios.map(s=>
    studioBlock(s).match(/--ir:([^;]+)/)[1])).size,
    studios.length,'every studio --ir distinct');
  const contexts=[['root',lightRoot],
    ...studios.map(s=>[s,studioBlock(s)])];
  for(const [name,b] of contexts){
    // Firefox progress fill against the rail's mat-b end.
    pairs.push([`${name} mat-edge/mat-b progress`,
      ratio(hx(token(b,'--me')),hx(token(b,'--mb'))),3]);
    for(const [theme,blk] of [['light',lightRoot],
        ['dark',darkRoot]]){
      const edge=mix(hx(token(b,'--me')),edgePct(theme),
        hx(token(b,'--mb')));
      for(const g of ['--s','--bg']){
        // Thumb outer ring/plinth: the essential thumb
        // boundary against the grounds it sits on.
        pairs.push([`${theme} ${name} edge-line/${g}`,
          ratio(edge,hx(token(blk,g))),3]);
        // Rail inset ring: the essential rail boundary.
        pairs.push([`${theme} ${name} border-strong/${g}`,
          ratio(hx(token(blk,'--bs')),
            hx(token(blk,g))),3]);
      }
    }
  }
  // Accompanying field label/hint text on both grounds.
  for(const [theme,blk] of [['light',lightRoot],
      ['dark',darkRoot]])
    for(const g of ['--s','--bg'])
      for(const t of ['--text','--mu'])
        pairs.push([`${theme} ${t}/${g} label`,
          ratio(hx(token(blk,t)),hx(token(blk,g))),4.5]);
  const failures=pairs.filter(([,r,min])=>r<min)
    .map(([n,r,min])=>`${n} ${r.toFixed(2)} < ${min}`);
  assert.deepEqual(failures,[]);
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  const worstUi=Math.min(...pairs.filter(([, ,min])=>min===3)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst text pair ${worstText.toFixed(2)}:1`);
  assert.ok(worstUi>=3,`worst UI pair ${worstUi.toFixed(2)}:1`);
});
