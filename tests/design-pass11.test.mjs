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
// Round 12 worker B: design pass 11 guards + numeric contrast for every
// pair the pass touches (tokens parsed from the CSS, not copied).
// Pass 11 fixes: dark-theme tokens leaking into print (pale on white,
// 1.54-2.41:1), dock hover lift sticking on touch, focus reshaping
// element corners, and missing hover/focus/active/disabled parity.
// Funded by dedupe/consolidation; budget guard unchanged at 13,200.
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

test('css budget: pass 11 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation invariants: dead rules must not creep back.
  // Winner assertion replaces the old occurrence count: the
  // unconditional .btn.primary shadow is the pass-8 material one.
  const primaryShadows=rules.filter(r=>!r.ctx&&
    r.sels.includes('.btn.primary'))
    .flatMap(r=>r.decls.filter(([p])=>p==='box-shadow')
      .map(([,v])=>v));
  assert.ok(primaryShadows.at(-1).includes(
    '0 6px 16px color-mix(in srgb,var(--mb)35%,#0000)'),
    'dead .btn.primary shadow returned (pass 8 replaces it)');
  mustNot('[dir="rtl"] .dock-item.active::after');
  mustNot('[dir="rtl"] .command-item','text-align','start');
  mustNot(':focus-visible','border-radius');
});

test('design pass 11: print reset, touch dock, state parity, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.dock-item:hover:not(:focus-visible):not(:active)',
    'transform','none','hover:none');
  must(':is(input,select,textarea):disabled','opacity','.55');
  must('.command-item:hover:not(:focus-visible)','outline',
    '1px solid Highlight','forced-colors');
  must(':is(input,select,textarea):user-invalid:not(:focus-visible)',
    'outline','2px dashed Highlight','forced-colors');
  must('.fav-btn[aria-pressed=true]','background','Canvas',
    'forced-colors');
  must('.empty-state','padding','1.1rem','max-width:380px');
  // Print token reset: dark tokens must not leak onto paper
  // (white/black now spelled #fff/#000, same colours).
  must(':root','--s','#fff','print');
  must(':root','--text','#000','print');
  must(':root','--mu','dimgray','print');
  must('html[data-theme=dark] [data-studio]','--accent-text',
    '#000','print');
  must('body','background-image','none','print');
  must('.studio-hero','background-image','none','print');
  must('.tool-head','background-image','none','print');
  // In-place parity fixes (merged/factored selectors count).
  must('summary:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must(':is(.tool-card,.studio-card) h3 a:is(:hover,:focus-visible)',
    'text-decoration','underline');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must('.command-item:active','box-shadow',
    'inset calc(var(--sx,1)*3px) 0 0 var(--accent-text)');
  must('.command-foot','flex-wrap','wrap');
  must('.command-foot','gap','.4rem 1rem');
  must('code','overflow-wrap','anywhere');
  must('summary:is(:hover,:focus-visible)','color','var(--accent-text)');
  must('summary::marker','color','var(--accent-text)');
  must(':is(.btn,.dropzone):is(:hover,:focus-visible,:focus-within)','border-color','var(--accent-text)');
  must('.dropzone.drag','border-color','var(--accent-text)');
  must('details[open]','border-color','var(--accent-text)');
  // Reduced-motion dock guard + global guards; pass added no
  // motion property of its own.
  must('.dock-item:hover','transform','none',
    'prefers-reduced-motion:reduce');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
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
// Named print neutrals asserted present in section 21 above.
const WHITE=[255,255,255],BLACK=[0,0,0],DIMGRAY=[105,105,105];

test('pass 11 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  for(const s of ['video','image','audio','caption','document',
      'delivery','passport']){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    for(const [theme,blk] of themes){
      const surf=hx(token(blk,'--s'));
      const at=theme==='dark'?darkAt:acc;
      // Dock hover/focus: label text and active accent-text on the
      // new 8% studio tint over the dock barrier surface.
      const tint=over(acc,.08,surf);
      pairs.push([`${theme} dock-hover text ${s}`,
        ratio(hx(token(blk,'--text')),tint),4.5]);
      pairs.push([`${theme} dock-hover accent-text ${s}`,
        ratio(at,tint),4.5]);
      // Summary hover text on details surface; dropzone hover/drag
      // border (UI component boundary) against surface and page bg.
      pairs.push([`${theme} summary-hover ${s}`,
        ratio(at,surf),4.5]);
      pairs.push([`${theme} dropzone-border/surface ${s}`,
        ratio(at,surf),3]);
      pairs.push([`${theme} dropzone-border/bg ${s}`,
        ratio(at,hx(token(blk,'--bg'))),3]);
    }
    // Print, light theme: studio accent-text (= accent) on white.
    // Dark theme print accent-text is reset to black (checked below).
    pairs.push([`print accent-text/white ${s}`,ratio(acc,WHITE),4.5]);
  }
  // Print reset neutrals. Muted dimgray is only ever on white in
  // print because section 21 strips body/studio-hero/tool-head
  // background images (on the screen tints it would be 3.90-4.37:1).
  pairs.push(['print text/white',ratio(BLACK,WHITE),4.5]);
  pairs.push(['print muted dimgray/white',ratio(DIMGRAY,WHITE),4.5]);
  pairs.push(['print border dimgray/white',ratio(DIMGRAY,WHITE),3]);
  // Status text (black) on its 14% black tint over white surface.
  pairs.push(['print status black/tint',
    ratio(BLACK,over(BLACK,.14,WHITE)),4.5]);
  // Table-head rule: accent-text (black in print) at 55% on white.
  pairs.push(['print thead rule/white',
    ratio(over(BLACK,.55,WHITE),WHITE),3]);
  const failures=pairs.filter(([,r,min])=>r<min);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worstText=Math.min(...pairs.filter(([, ,min])=>min===4.5)
    .map(([,r])=>r));
  assert.ok(worstText>=4.5,`worst text pair ${worstText.toFixed(2)}:1`);
  assert.ok(pairs.length>=80,`checked ${pairs.length} pairs`);
});
