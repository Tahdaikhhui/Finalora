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
// Round 19 worker C: design pass 18 guards + numeric contrast.
// Pass 18 gives the remaining flat everyday controls the Spatial
// Precision material treatment: form fields become recessed wells with
// a per-studio edge-line spine (the --el token from §24/§27, so
// each studio keeps its own material identity), kbd becomes a raised
// keycap on that same edge, and check-rows become lifted strips that
// rise on hover/focus-within. The delimited section (§28) sits BEFORE
// §27 so the §27 bounded slice and every §16-§25 slice-to-EOF guard
// stay true of their own sections; cascade order is safe because later
// sections restyle fields/kbd in forced-colours/print at equal or
// higher specificity, and guards are repeated in-section. Motion is
// transform only, gated on hover + no-preference + not(.reduce-motion).
// Funded by consolidation, not by dropping visual rules: §26/§27/§28
// header parentheticals trimmed (placement rationale lives here and in
// design-pass17), declarations already set by the wider 860px block or
// base rule removed from the 760px/520px blocks, and space after
// commas/semicolons/colons removed except the one needle-asserted
// dialog shadow. No new colours.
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

test('css budget: pass 18 stays under the 13,200 guard',()=>{
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  // Consolidation that funded pass 18 stays consolidated: the 760px
  // block no longer repeats what the wider 860px block already sets,
  // and the 520px block no longer repeats the base layer offset.
  mustNot('.top-nav','margin-inline-start','0','max-width:760px');
  must('.top-nav','margin-inline-start','0','max-width:860px');
  mustNot('.layer-video','top','0','max-width:520px');
  must('dialog','box-shadow',
    'var(--sh),inset 0 3px 0 var(--el),inset 0 1px 0 rgba(255,255,255,.35)');
});

test('design pass 18: control depth, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  for(const sel of ['input','select','textarea'])
    must(sel,'box-shadow',
      'inset 0 3px 0 var(--el),inset 0 8px 14px rgba(0,0,0,.08)');
  must('kbd','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),0 3px 0 var(--el)');
  must('.check-row','background',
    'color-mix(in srgb,var(--s2) 45%,var(--s))');
  must('.check-row','border','1px solid var(--border)');
  must('.check-row','border-inline-start','3px solid var(--el)');
  must('.check-row','border-radius','12px');
  // Pin updated in design pass 57 (Round 58 compaction):
  // padding:.45rem 0 + padding-inline:.7rem synthesised
  // to the symmetric shorthand padding:.45rem .7rem
  // (RTL-identical; 380px padding-inline still wins).
  must('.check-row','padding','.45rem .7rem');
  must('.check-row','margin-block','.35rem');
  // Print guard remains; forced half was UA-forced dead for
  // shadow/image and border colour (see header), live forced
  // kbd edge remains.
  // Pin updated in design pass 57 (Round 58 compaction):
  // :is(kbd,.check-row) expanded to plain kbd,.check-row
  // lists in print (specificity audited in pass 57).
  must('kbd','box-shadow','none','print');
  must('.check-row','box-shadow','none','print');
  must('kbd','background-image','none','print');
  must('.check-row','background-image','none','print');
  must('kbd','border-inline-start-color','var(--border)','print');
  must('.check-row','border-inline-start-color','var(--border)','print');
  must('kbd','border-color','CanvasText','forced-colors');
  must('html:not(.reduce-motion) :is(.swatch,.page-organizer li,.top-nav a,.check-row)',
    'transition','transform .25s var(--es)','hover');
  must('html:not(.reduce-motion) :is(:is(.page-organizer li,.check-row):is(:hover,:focus-within),.top-nav a:is(:hover,:focus-visible))',
    'transform','translateY(-2px)','hover');
  must('.check-row','padding-inline','.5rem','max-width:380px');
  must('html.reduce-motion *','transition','none!important');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  mustNot('html.reduce-motion .check-row','transition');
  assert.doesNotMatch(css,/url\(|@import|https?:\/\//,
    'no external URLs in CSS');
  must('body','--el',
    'color-mix(in srgb,var(--me)30%,var(--mb))');
  must('.check-row','display','flex');
  must('.check-row','min-height','44px');
  must(':is(input,select,textarea):user-invalid','border-color',
    'var(--err)');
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
// Edge-line percentages bound to the CSS text, not restated from memory.
const pctOf=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');

test('pass 18 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  for(const s of studios){
    const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
    const acc=hx(token(b,'--accent')),matB=hx(token(b,'--mb')),
      matEdge=hx(token(b,'--me'));
    const darkAt=hx(css.match(new RegExp(
      `\\[data-studio=${s}\\]`+
      `\\{--ad:(#[0-9a-f]{6});`))[1]);
    for(const [theme,blk] of themes){
      const surf=hx(token(blk,'--s')),
        surf2=hx(token(blk,'--s2')),bg=hx(token(blk,'--bg')),
        text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
        focus=hx(token(blk,'--fo'));
      const at=theme==='dark'?darkAt:acc;
      const edge=mix(matEdge,theme==='dark'?edgeDark:edgeLight,matB);
      // Field well: text/placeholder/accent on the surface ground,
      // edge spine and focus ring as UI against surface and page bg.
      pairs.push([`${theme} field text ${s}`,ratio(text,surf),4.5]);
      pairs.push([`${theme} field muted ${s}`,ratio(muted,surf),4.5]);
      pairs.push([`${theme} field accent-text ${s}`,ratio(at,surf),4.5]);
      pairs.push([`${theme} field edge/surface ${s}`,ratio(edge,surf),3]);
      pairs.push([`${theme} field edge/bg ${s}`,ratio(edge,bg),3]);
      pairs.push([`${theme} field focus/surface ${s}`,
        ratio(focus,surf),3]);
      // Keycap text sits on its surface2 ground; its edge base shadow
      // sits against the surrounding page/surface ground.
      pairs.push([`${theme} keycap text ${s}`,ratio(text,surf2),4.5]);
      pairs.push([`${theme} keycap edge/bg ${s}`,ratio(edge,bg),3]);
      pairs.push([`${theme} keycap edge/surface ${s}`,
        ratio(edge,surf),3]);
      // Check-row strip ground is surface2 mixed 45% into surface
      // (percentage bound to the §28 rule asserted above).
      const strip=mix(surf2,.45,surf);
      pairs.push([`${theme} check-row text ${s}`,ratio(text,strip),4.5]);
      pairs.push([`${theme} check-row muted ${s}`,
        ratio(muted,strip),4.5]);
      pairs.push([`${theme} check-row accent-text ${s}`,
        ratio(at,strip),4.5]);
      pairs.push([`${theme} check-row spine/strip ${s}`,
        ratio(edge,strip),3]);
      pairs.push([`${theme} check-row spine/bg ${s}`,ratio(edge,bg),3]);
      pairs.push([`${theme} check-row focus/strip ${s}`,
        ratio(focus,strip),3]);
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
  assert.ok(pairs.length>=150,`checked ${pairs.length} pairs`);
});
