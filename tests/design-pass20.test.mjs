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
// Round 61 pin revision: 'toast' added to the class
// inventory -- new SW-update/offline toast layout class
// (live-QA button-wrap fix), no new colour tokens.
// Round 42 pin revision (design pass 41): 'page' added to the
// class inventory below -- it is a pre-existing JS route-root
// hook (js/app.js div.page[data-studio]) styled for the first
// time in pass 41, not a new class; inventory assertion and
// its coverage are otherwise unchanged.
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
// Round 21 worker B: CSS consolidation + design pass 20 guards.
// Consolidation (rendering-identical, verified against every earlier
// design-pass test): per-studio material values that were repeated as
// whole override rules (studio-hero overlay gradients, card top strip
// and corner mark, dock/studio icon silhouette radius) are now custom
// properties defined once per studio in section 6, next to their use
// sites, with the previous defaults as var() fallbacks (Passport and
// no-studio surfaces keep the old base rendering). Hero layers share
// one geometry. Provably dead declarations removed: the dock plate
// background a later gradient replaces, and three forced-colours
// duplicates a later identical guard supersedes. Base section comments
// condensed to their numbers (pass headers keep their slice keys) and
// rules joined within each section. Measured with node zlib gzip-9:
// 13,190 -> 12,987 after consolidation (-203; raw 66,729 -> 64,278).
// The remaining bytes are unique design content, not repeats: further
// large cuts would need visual regressions or breaking earlier slice
// guards, so the 12,600 stretch target was not reached and is not
// claimed. Pass 20 spends part of the headroom on the sequence
// surfaces that were still flat: page-organizer rows become raised
// material rows on an edge-line plinth with a logical spine, the
// caption timeline becomes a recessed well whose segments carry an
// accent-text ring (delineating them on dark grounds, where the navy
// segment fill alone is ~1.3:1), and breadcrumb links/current page
// become accent pills. Existing tokens only, transform-only motion,
// reduced-motion/forced-colours/print/380px/RTL guards in-section.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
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

function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*import\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const gzFile=f=>gzipSync(readFileSync(resolve(root,f)),
  {level:9}).length;

test('budgets: css gz <= 13,200 and homepage gz <= 72,000',()=>{
  const cssGz=gzFile('css/styles.css');
  assert.ok(cssGz<=13_200,`css gz ${cssGz} > 13200 budget`);
  const homeJs=staticGraph('js/app.js');
  const homeTotal=gzFile('index.html')+cssGz
    +homeJs.reduce((a,f)=>a+gzFile(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  // Consolidation stays consolidated (parsed selectors).
  mustNot('[data-studio=image].studio-hero','background-image');
  mustNot(':is(.tool-card,.studio-card)[data-studio=audio]::before');
  mustNot(':is(.tool-card,.studio-card)[data-studio=video]::after');
  mustNot('[data-studio=passport] :is(.dock-icon,.studio-icon)');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>
    p==='border-radius'&&v==='inherit')&&
    r.decls.some(([p,v])=>p==='background'&&v==='var(--s2)')),
    'dead/duplicate returned');
  must('.fav-btn[aria-pressed=true]','background','Canvas',
    'forced-colors');
  mustNot('dialog::backdrop','background','Canvas','forced-colors');
  must('dialog::backdrop','background',
    'radial-gradient(120% 90% at 50% 40%');
  must('.result-table :is(thead,tbody) th','background','Canvas',
    'forced-colors');
  must('.result-table :is(thead,tbody) th','color','CanvasText',
    'forced-colors');
  must('[data-studio=video]','--hf','radial-gradient(420px 200px');
  must('.studio-hero','background',
    'var(--hf,none)');
  must(':is(.tool-card,.studio-card)::before','background',
    'var(--ct,linear-gradient(90deg,var(--ma)');
  must(':is(.tool-card,.studio-card)::after','clip-path',
    'var(--mc,none)');
  must('[data-studio] :is(.dock-icon,.studio-icon)','border-radius',
    'var(--ir)');
});

// Round 67: 'is-scrolling' added -- dock scroll-state
// hook class toggled on <html> (design pass 62).
test('class inventory unchanged; no new colour tokens',()=>{
  const classes=[...new Set([...css.matchAll(/\.([a-z][\w-]*)/g)]
    .map(m=>m[1]))].sort();
  assert.deepEqual(classes,['active','asset-row','badge','big','brand','breadcrumb',
    'btn','btn-icon','caption-seg','caption-timeline','card-desc',
    'card-grid','check-row','command-dock','command-foot',
    'command-group','command-item','compare-img','compare-stage',
    'controls','dock-icon','dock-item','dock-label','dock-passport',
    'drag','drag-over','dragging','drop-hint','dropzone','editor-table','empty-state',
    'empty-title','error','error-state','eyebrow','fav-btn','field',
    'footer-materials','footer-wordmark','ghost','header-actions',
    'hero','hero-actions','hero-art','hero-check','hero-copy',
    'hero-floor','hero-layer','hero-layer-icon','hero-layer-name',
    'hero-layer-sub','hero-layer-text','hero-passport','hero-scene',
    'hint','info','is-scrolling','large','layer-audio','layer-caption',
    'layer-delivery','layer-document','layer-image','layer-video',
    'lede','media-preview','ok','page','page-organizer','page-section',
    'palette','passport','passport-card','passport-head','passport-seal',
    'preset-version','primary','progress','progress-wrap',
    'reduce-motion','related-tools','result-table','safe-overlay','safe-stage',
    'safe-zone','site-footer','site-header','skeleton','skeleton-bar',
    'skeleton-block','skip-link','slogan','small','state-failed',
    'state-not-applicable','state-not-tested','state-passed',
    'state-unsupported','state-warning','status','studio-card',
    'studio-hero','studio-icon','studio-tag','swatch','table-wrap',
    'text-preview','thumb-sim','toast','tool-card','tool-card-top','tool-head',
    'tool-id','tool-mount','tool-out','top-nav','visually-hidden',
    'w40','w60','warn','wordmark'],'class inventory changed');
  const rootBlock=css.match(/:root\{([^}]*)\}/)[1];
  const tokenNames=[...rootBlock.matchAll(/(--[\w-]+):/g)]
    .map(m=>m[1]).sort();
  assert.deepEqual(tokenNames,['--accent','--accent-text','--bg','--border','--bs','--ds','--ei','--eo','--err','--es','--fo','--go','--gr','--ir','--logo-a','--logo-b','--logo-c','--logo-seal','--ma','--mb','--me','--mu','--ok','--pt','--rd','--s','--s2','--sh','--text','--warn'],'root token inventory changed');
  // Dock clearance unchanged by consolidation.
  must(':root','--ds',
    'calc(7.75rem + env(safe-area-inset-bottom,0px))');
  must('body','padding-bottom','var(--ds)');
});

test('design pass 20: sequence depth, guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  must('.page-organizer li','background',
    'linear-gradient(color-mix(in srgb,var(--s)55%,#0000),#0000),var(--s)');
  must('.page-organizer li','border','1px solid var(--border)');
  must('.page-organizer li','border-inline-start',
    '3px solid var(--el)');
  must('.page-organizer li','border-radius','12px');
  // Pin updated in design pass 57 (Round 58 compaction):
  // padding:.4rem 0 + padding-inline:.7rem synthesised
  // to the symmetric shorthand padding:.4rem .7rem
  // (RTL-identical; 380px padding-inline still wins).
  must('.page-organizer li','padding','.4rem .7rem');
  must('.page-organizer li','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.35),0 3px 0 var(--el)');
  must('.caption-timeline','box-shadow',
    'inset 0 3px 0 var(--el),inset 0 8px 14px rgba(0,0,0,.08)');
  must('.caption-seg','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 5px rgba(0,0,0,.28),0 0 0 1px var(--accent-text)');
  must('.breadcrumb a','display','inline-block');
  must('.breadcrumb [aria-current=page]','display','inline-block');
  must('.breadcrumb a','border-radius','999px');
  must('.breadcrumb a:is(:hover,:focus-visible)','background',
    'color-mix(in srgb,var(--accent)8%,var(--s))');
  must('.breadcrumb [aria-current=page]','background',
    'color-mix(in srgb,var(--accent)12%,var(--s))');
  must('.breadcrumb [aria-current=page]','color','var(--accent-text)');
  must('.breadcrumb [aria-current=page]','box-shadow',
    'inset 0 -3px 0 var(--el)');
  // Print guard (merged group). .caption-seg was pruned from
  // it in Round 32: its later unconditional sheen gradient
  // already won in print, so the guard never rendered there;
  // forced shadow/image are UA-forced none. Live forced
  // border/outline guards remain.
  for(const sel of ['.page-organizer li','.caption-timeline',
      '.breadcrumb [aria-current=page]']){
    must(sel,'box-shadow','none','print');
    must(sel,'background-image','none','print');}
  must('.page-organizer li','border-color','CanvasText','forced-colors');
  must('.page-organizer li','border-inline-start-color','CanvasText',
    'forced-colors');
  must('.breadcrumb [aria-current=page]','outline',
    '1px solid Highlight','forced-colors');
  must('html:not(.reduce-motion) :is(.swatch,.page-organizer li,.top-nav a,.check-row)',
    'transition','transform .25s var(--es)','hover');
  must('html:not(.reduce-motion) :is(:is(.page-organizer li,.check-row):is(:hover,:focus-within),.top-nav a:is(:hover,:focus-visible))',
    'transform','translateY(-2px)','hover');
  must('.page-organizer li','padding-inline','.5rem','max-width:380px');
  must('.breadcrumb ol','gap','.3rem','max-width:380px');
  must('html.reduce-motion *','transition','none!important');
  must('*','animation','none!important','prefers-reduced-motion:reduce');
  mustNot('html.reduce-motion .page-organizer li','transition');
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
const pctOf=(re,label)=>{const m=css.match(re);
  assert.ok(m,label);return Number(m[1])/100;};
const edgeLight=pctOf(
  /body,\.result-table,\.controls,fieldset\{--el:color-mix\(in srgb,var\(--me\)(\d+)%,var\(--mb\)\)\}/,
  'edge light %');
const edgeDark=pctOf(
  /html\[data-theme=dark\] :is\(body,\.result-table,\.controls,fieldset\)\{--el:color-mix\(in srgb,var\(--me\)(\d+)%/,
  'edge dark %');
const hoverPct=pctOf(
  /\.breadcrumb a:is\(:hover,:focus-visible\)[^{]*\{background:color-mix\(in srgb,var\(--accent\)(\d+)%/,
  'breadcrumb hover %');
const currentPct=pctOf(
  /\.breadcrumb \[aria-current=page\]\{background:color-mix\(in srgb,var\(--accent\)(\d+)%/,
  'breadcrumb current %');

test('pass 20 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const rootMatB=hx(token(lightRoot,'--mb')),
    rootMatEdge=hx(token(lightRoot,'--me'));
  const studios=['video','image','audio','caption','document',
    'delivery','passport'];
  for(const [theme,blk] of [['light',lightRoot],['dark',darkRoot]]){
    const surf=hx(token(blk,'--s')),bg=hx(token(blk,'--bg')),
      text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu')),
      border=hx(token(blk,'--border')),
      borderStrong=hx(token(blk,'--bs')),
      focus=hx(token(blk,'--fo'));
    const edge=mix(rootMatEdge,theme==='dark'?edgeDark:edgeLight,
      rootMatB);
    // Organizer row ground is surface (sheen over surface); row text,
    // muted meta text, edge-line spine/plinth, button border on row.
    pairs.push([`${theme} organizer text`,ratio(text,surf),4.5]);
    pairs.push([`${theme} organizer muted`,ratio(muted,surf),4.5]);
    pairs.push([`${theme} organizer edge/surface`,ratio(edge,surf),3]);
    pairs.push([`${theme} organizer edge/bg`,ratio(edge,bg),3]);
    pairs.push([`${theme} organizer edge/border`,ratio(edge,border),3]);
    pairs.push([`${theme} organizer btn border`,
      ratio(borderStrong,surf),3]);
    pairs.push([`${theme} organizer focus`,ratio(focus,surf),3]);
    // Breadcrumb separator (muted) on page ground; current pill edge.
    pairs.push([`${theme} breadcrumb separator`,ratio(muted,bg),4.5]);
    pairs.push([`${theme} breadcrumb edge/surface`,
      ratio(edge,surf),3]);
    pairs.push([`${theme} breadcrumb edge/bg`,ratio(edge,bg),3]);
    // Caption timeline ground: accent 8% over surface or bg (inline
    // segment fill is caption accent at .75 opacity; the new
    // accent-text ring is the segment boundary in both themes).
    const capBlock=blockOf(/\[data-studio=caption\]\{([^}]*)\}/);
    const capAccent=hx(token(capBlock,'--accent'));
    const capAt=theme==='dark'
      ?hx(css.match(/\[data-studio=caption\]\{--ad:(#[0-9a-f]{6});/)[1])
      :capAccent;
    for(const [gname,g0] of [['surface',surf],['bg',bg]]){
      const ground=mix(capAccent,.08,g0);
      pairs.push([`${theme} caption ring/ground ${gname}`,
        ratio(capAt,ground),3]);
      pairs.push([`${theme} caption well edge/ground ${gname}`,
        ratio(edge,ground),3]);
    }
    // Breadcrumb pills resolve accent per studio context; check every
    // studio's accent-text on the hover/current tints.
    for(const s of studios){
      const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
      const acc=hx(token(b,'--accent'));
      const at=theme==='dark'
        ?hx(css.match(new RegExp(
          `\\[data-studio=${s}\\]`+
          `\\{--ad:(#[0-9a-f]{6});`))[1])
        :acc;
      pairs.push([`${theme} breadcrumb link ${s}`,
        ratio(at,surf),4.5]);
      pairs.push([`${theme} breadcrumb hover ${s}`,
        ratio(at,mix(acc,hoverPct,surf)),4.5]);
      pairs.push([`${theme} breadcrumb current ${s}`,
        ratio(at,mix(acc,currentPct,surf)),4.5]);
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
  assert.ok(pairs.length>=50,`checked ${pairs.length} pairs`);
});
