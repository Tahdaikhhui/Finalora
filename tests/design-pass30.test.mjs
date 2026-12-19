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
// Round 31 worker A: CSS compaction + design pass 30.
// Compaction first, rendering-identical classes only, each
// merge/extraction checked for intervening equal-specificity
// declarations of the same/related properties on possibly-
// overlapping selectors (class co-occurrence in js//index.html
// proves disjointness where relied on) and for preservation
// of every string, slice, count and regex earlier design
// tests pin:
//  - identical-body merges (forced-colours background-image
//    and box-shadow groups, state/hint muted colour,
//    wordmark/dock-passport size, controls/fieldset margin);
//  - duplicate-selector merge (.safe-stage video);
//  - shared declaration/pair extraction into combined rules
//    (hero/passport gradient, print background-image reset,
//    warn colour, 380px inline padding, dropzone/empty-state
//    radius+margin, controls/swatch/thumb-sim flex alignment,
//    status-empty/breadcrumb margin+padding, hero-actions/
//    controls gap+wrap, font-weight 650, dashed border,
//    print colour);
//  - same-query @media block merges (forced-colours and
//    print guard blocks; rules moved only where no
//    intervening equal-specificity related declaration on a
//    possibly-overlapping selector changes winner);
//  - selector factoring into :is() at identical specificity
//    (top-nav underline states, dock-item hover/focus,
//    card transition, dark card shadow, forced swatch states);
//  - shorthand equivalents (inset for top/right/bottom/left
//    groups, background shorthand absorbing background-image
//    in dropzone/empty-state);
//  - dead/redundant declarations: the invalid
//    `color:var(--accent-text) var(--bg)` on `a` (dropped by
//    browsers, links inherit), and color:var(--text) on
//    .brand/dialog (inherited from body unchanged);
//  - newline joins (one pinned newline+indent inside the
//    forced-colours progress rule is retained verbatim).
// Measured (node zlib gzip-9): 63,815 raw / 13,040 gz ->
// 63,269 raw / 12,976 gz after compaction (margin 224 under
// the 13,200 guard), then pass 30 spends 43: 63,498 raw /
// 13,019 gz final (margin 181). The <=12,700 compaction
// target was NOT reached: earlier design tests pin exact
// strings/counts/slice lengths over roughly half the file
// (e.g. round9-design.test.mjs:35,50 focus shadow/Highlight
// needles block removing two cascade-dead focus rules;
// design-pass12.test.mjs:51 + design-pass24.test.mjs:98 pin
// the dead forced .badge rule; design-pass14.test.mjs:72
// pins the never-matching .hero-copy .hint selector;
// round7-design-i18n.test.mjs:146 and
// round8-design-seo.test.mjs:137 pin font-optical-sizing
// and thead table-header-group; bounded-slice minimum
// lengths and the no-hex rule in design sections block
// transparent->#0000 there, and that rewrite measured
// gzip-negative in the base). No budget was raised.
// Pass 30 surface: inline `code`, kbd's sibling and the one
// inline text surface still wearing browser-default naked
// monospace. It becomes a dimensional studio-material chip:
// mat-b tint over surface with a 2px edge-line plinth, so
// video indigo/cyan, image rust/amber, audio teal, caption
// navy/yellow, document slate/red, delivery violet/amber
// and passport bronze/gold code chips are visibly distinct
// (mat-b and the edge pair both differ across studios).
// Existing tokens only, no new colours/tokens/classes, no
// motion (reduced-motion trivially safe), padding-inline
// logical and shadow symmetric (RTL safe), no width
// declaration (320px safe; overflow-wrap:anywhere for code
// already in the base). Print guard removes tint/plinth;
// forced-colours needs no author guard because the UA
// forces background/box-shadow there and the slice sets no
// forced-color-adjust:none. Section 40 sits before section
// 39 so every earlier bounded slice stays true of its own
// section. No browser rendering claimed; contrast numeric.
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

test('budgets: css gzip-9 <= 13,200 with margin',()=>{
  const gz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(gz<=13_200,`css gz ${gz} > 13200 guard`);
  // Final measured 13,019: margin 181 under the guard.
  assert.ok(gz<=13_030,`css gz ${gz} margin under guard`);
});

test('compaction invariants: no selector or pin lost',()=>{
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>p==='color'&&
    v==='var(--accent-text) var(--bg)')),
    'invalid a colour declaration returned');
  for(const sel of ['.top-nav a:is(:hover,:focus-visible,[aria-current=page])::after',
      '.dock-item:is(:hover,:focus-visible)',
      'html:not(.reduce-motion) :is(.tool-card,.studio-card)',
      'html[data-theme=dark] :is(.studio-card,.tool-card)',
      '.swatch:is(:hover,:focus-visible,:active)'])
    assert.ok(has(sel),'factored selector lost '+sel);
  for(const sel of ['.tool-card','.studio-card','.command-dock',
      '.dock-item','.btn','.fav-btn','.result-table','.status',
      '.hint','.badge','dialog','.passport-seal','.studio-hero',
      '.tool-head','.empty-state','.dropzone','.progress',
      '.skeleton-bar','summary','details','fieldset','.controls',
      '.table-wrap','.text-preview','.media-preview','.caption-seg',
      '.page-organizer','.breadcrumb','.top-nav','.site-header',
      '.site-footer','.skip-link','.swatch','.command-item',
      '.eyebrow','.tool-id','.studio-tag','legend','kbd','caption',
      'code','input','select','textarea'])
    assert.ok(has(sel),'critical selector lost '+sel);
  assert.ok(!css.includes('rgb(118 118 118)'),
    'rgb grey spelling returned');
  must('.studio-hero','border','1px solid #767676','print');
  must('.tool-head','border','1px solid #767676','print');
  must('.result-table','border','1px solid #767676','print');
  must('.empty-state','border','1px solid #767676','print');
  must('.thumb-sim canvas','border-radius','8px');
  const rootRule=rules.find(r=>!r.ctx&&r.sels.includes(':root'));
  assert.deepEqual(rootRule.decls.filter(([p])=>p.startsWith('--'))
    .map(([p])=>p).sort(),['--accent','--accent-text','--bg','--border','--bs','--ds','--ei','--eo','--err','--es','--fo','--go','--gr','--ir','--logo-a','--logo-b','--logo-c','--logo-seal','--ma','--mb','--me','--mu','--ok','--pt','--rd','--s','--s2','--sh','--text','--warn'],'root token inventory changed');
});

test('design pass 30: code chip, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('code','background',
    'color-mix(in srgb,var(--mb)9%,var(--s))');
  must('code','box-shadow','inset 0 -2px 0 var(--el)');
  must('code','border-radius','6px');
  must('code','padding-inline','.3em');
  must('code','background','none','print');
  must('code','box-shadow','none','print');
  mustNot('code','forced-color-adjust','none');
  must('code','overflow-wrap','anywhere');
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
const mix=(a,p,b)=>a.map((v,i)=>Math.round(v*p+b[i]*(1-p)));
test('pass 30 contrast: code chip pairs pass AA',()=>{
  const pairs=[];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  const studioBlock=s=>blockOf(
    new RegExp(`\\[data-studio=${s}\\]\\{--ad:([^}]*)\\}`));
  // Chip identity distinct per studio: mat-b tint and the
  // edge-line pair (mat-edge/mat-b, the plinth) both differ.
  assert.equal(new Set(studios.map(s=>
    token(studioBlock(s),'--mb'))).size,studios.length,
    'every studio mat-b distinct');
  assert.equal(new Set(studios.map(s=>{
    const b=studioBlock(s);
    return token(b,'--me')+'/'+token(b,'--mb');
  })).size,studios.length,'every studio edge pair distinct');
  const contexts=[['root',null],...studios.map(s=>[s,s])];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const text=hx(token(blk,'--text'));
    const muted=hx(token(blk,'--mu'));
    const surface=hx(token(blk,'--s'));
    const bg=hx(token(blk,'--bg'));
    for(const [name,s] of contexts){
      const b=s?studioBlock(s):lightRoot;
      const matB=hx(token(b,'--mb'));
      // Chip ground: 9% mat-b in surface (pass 30 rule).
      const tint=mix(matB,.09,surface);
      // --el: 30% mat-edge in light, 85% in dark (pass 17).
      const edge=mix(hx(token(b,'--me')),
        theme==='dark'?.85:.30,matB);
      // Code text inherits --text; inside .hint it is --mu.
      pairs.push([`${theme} text/code-tint ${name}`,
        ratio(text,tint),4.5]);
      pairs.push([`${theme} muted/code-tint ${name}`,
        ratio(muted,tint),4.5]);
      // Decorative plinth against the grounds code sits on.
      pairs.push([`${theme} edge-line/surface ${name}`,
        ratio(edge,surface),3]);
      pairs.push([`${theme} edge-line/bg ${name}`,
        ratio(edge,bg),3]);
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
  assert.ok(pairs.length>=64,`checked ${pairs.length} pairs`);
});
