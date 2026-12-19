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
// Design pass 44: ghost-button material. Starting margin
// was 401 gz vs the unchanged 13,200 guard (node zlib
// gzip-9), with the design-pass40 floor of 400 still live,
// so this pass is funded by consolidation, not by lowering
// any floor: the selector joins below spend 5 gz
// (12,799 -> 12,804) and removing the now-dead base .btn
// box-shadow saves 9 gz in sequence, ending 12,795 gz,
// margin 405 (>=400). Vendor -webkit-/-moz- pseudos were
// never grouped (asserted below); no selector list here
// contains one. Two pin updates were unavoidable and are
// documented in their files: design-pass34 pinned
// .btn.ghost background #0000 (the transparent rule this
// pass replaces; canvas/progress splits unchanged) and
// design-pass42 pinned the exact .tool-card-top{ rail
// substring (selector list gained .btn.ghost, declarations
// and cascade position unchanged).
//
// Consolidation (rendering-identical, cascade-checked):
// the base .btn rule's box-shadow (inset highlight +
// 0 2px 0 var(--border), specificity 0,1,0) was already
// dead for plain and primary buttons, whose
// .btn:not(.ghost) shadow (0,2,0) always won; ghost was
// its sole user. Once ghost joins the rail rule below
// (0,2,0), the base declaration is dead for every .btn
// in every state -- hover keeps the rail/not-ghost
// shadow, :active and :disabled (0,2,0, later) still win,
// focus outline is unaffected, forced colours force
// shadows off and print hides .btn -- so it is removed.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-43): the only zero-rule shipped hooks
// remain .compare-img.after (the clipped I11 comparison
// canvas, deliberately unstyled so the user's own image
// is never decorated) and .meta (markup inside the
// exported delivery-report HTML string, styled by that
// document's own inline <style>, not an app surface);
// both asserted below. Among flat surfaces, the widest
// per-studio one was .btn.ghost: 62 call sites (asserted
// per file below) across all six tool studios, passport,
// pages, app chrome and the header/dialog in index.html,
// always inside the page/tool-mount data-studio ancestor
// or root identity. Its only rule set background:#0000
// and it was explicitly excluded from the dimensional
// .btn:not(.ghost) shadow -- every secondary/cancel/reset
// action floated transparent on its parent plate while
// primary and plain buttons are dimensional material.
//
// It now reads as a dimensional per-studio ghost plate
// from existing tokens only, subordinate to primary
// (mat gradient) and plain (surface + outer plinth)
// buttons, on five identity axes that are each distinct
// across the six tool studios and passport (asserted
// below): it joins the per-studio geo-radius list
// (distinct corner geometry) and the tool-card-top rail
// rule (studio grain, repeating-linear-gradient at
// var(--gr) with var(--pt) spacing, accent 5%, over
// the mat-b 7% tray wash fading to surface, with the tray
// top highlight and edge-line bottom plinth). No padding,
// margin, border, width or min-width is set on .btn.ghost
// (asserted below): the 1.5px border-strong frame, 44px
// min-height and layout are unchanged at any width. No
// new tokens, colours or classes. No transition/
// animation/transform added. Cascade: the rail rule sits
// before the forced-colours/print reset list and before
// the later :hover background (0,3,0), :active and
// :disabled shadows (0,2,0, later), so every state still
// wins exactly as before (asserted by position below);
// the old transparent rule now covers canvas only. Focus
// keeps the 3px outline recoloured to --accent-text; the
// focus ring box-shadow is overridden by the rail shadow
// exactly as the plain/primary button shadows already
// override it.
// RTL: logical geo radii, vertical wash gradient and
// symmetric inset shadows, no physical inline geometry;
// the grain angle is a non-directional material texture,
// unflipped exactly as on .dropzone/.empty-state.
// Forced colours + print: .btn.ghost joins the existing
// background:none / box-shadow:none
// @media(forced-colors),print list at its head, which
// preserves the design-pass41/42/43 exact reset
// substrings; .btn already gets a Highlight outline in
// forced colours and display:none in print (asserted
// below). Reduced motion: nothing to guard (no motion
// added; global guards asserted). 320px: no inset or
// fixed size added, max-inline-size:100% and the 44px
// target already apply (asserted below).
// Contrast (asserted below, 256 numeric pairs: six tool
// studios + passport + root identity x light/dark,
// computed from shipped tokens; ghost backgrounds are
// checked at the wash top, on a grain line over the wash
// top, and at the surface fade, plus the hover composite;
// the 1.5px border-strong frame is checked against the
// ghost background and against surface/surface2/bg
// parents, and --accent-text (hover border, focus
// outline) and --fo against the same parents; button
// text is held to the 4.5 floor): worst text 13.38:1
// (light caption text/grain), worst essential UI 4.52:1
// (dark video border/surface2). The inset edge-line
// plinth is decorative depth inside the essential
// border-strong frame, as on the pass-42 rail, and is
// not counted as essential (its worst composite is
// 2.93:1, light video studio-edge/grain).
// Final: 12,795 gz, margin 405 vs the unchanged 13,200
// guard. No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
// Round 49: image handler bodies split into lazy per-group modules
// (image-encode/geometry/inspect/compose.js); read them with image.js
// so these pins still cover every handler. Assertions unchanged.
const imageJs=read('../js/tools/image.js')
  +['encode','geometry','inspect','compose']
    .map(g=>read(`../js/tools/image-${g}.js`)).join('');
const deliveryJs=read('../js/tools/delivery.js');
const usageFiles={
  // Round 49: image ghost sites split image.js 1 + compose 1 (total same).
  'js/tools/video.js':6,'js/tools/image.js':1,'js/tools/image-encode.js':0,
  'js/tools/image-geometry.js':0,'js/tools/image-inspect.js':0,
  'js/tools/image-compose.js':1,'js/tools/audio.js':3,
  'js/tools/caption.js':7,'js/tools/document.js':9, // Round 68: D09 Reset
  'js/tools/delivery.js':10,'js/passport.js':14, // Round 68: E02 Reset in delivery
  // Round 56: ghost sites split pages.js 1 + pages-secondary.js 2
  // (recent-clear + settings clear buttons; total same).
  'js/pages.js':1,'js/pages-secondary.js':2,
  // Round 55: app.js 2->3 (offline-banner Dismiss ghost button).
  'js/app.js':3,'js/lib/project-organize.js':3,
  'js/lib/caption-translate-ui.js':2,'index.html':3,
};

function parseRules(source){
  const clean=source.replace(/\/\*[^*]*\*\//g,'');
  const rules=[];
  const walk=(text,context)=>{
    let i=0;
    while(i<text.length){
      const open=text.indexOf('{',i);
      if(open===-1)break;
      const prelude=text.slice(i,open).trim();
      let depth=1,j=open+1;
      while(j<text.length&&depth>0){
        if(text[j]==='{')depth++;
        else if(text[j]==='}')depth--;
        j++;
      }
      const body=text.slice(open+1,j-1);
      if(prelude.startsWith('@media')||prelude.startsWith('@supports')
        ||prelude.startsWith('@container')){
        walk(body,[...context,prelude.replace(/\s+/g,' ')]);
      }else if(!prelude.startsWith('@')){
        const decls={};
        for(const part of body.split(';')){
          const colon=part.indexOf(':');
          if(colon>0)decls[part.slice(0,colon).trim()]=part.slice(colon+1).trim();
        }
        rules.push({selector:prelude.replace(/\s+/g,' '),decls,context});
      }
      i=j;
    }
  };
  walk(clean,[]);
  return rules;
}
const rules=parseRules(css);
function splitTop(s){
  const a=[];let d=0,st=0;
  for(let j=0;j<s.length;j++){
    if('(['.includes(s[j]))d++;
    else if(')]'.includes(s[j]))d--;
    else if(s[j]===','&&!d){a.push(s.slice(st,j).trim());st=j+1;}
  }
  a.push(s.slice(st).trim());
  return a;
}
function must(selector,prop,value,contextPart){
  const hit=rules.some(r=>
    splitTop(r.selector).includes(selector)&&
    r.decls[prop]===value&&
    (contextPart===undefined
      ?r.context.length===0
      :r.context.some(c=>c.includes(contextPart))));
  assert.ok(hit,`missing ${selector} { ${prop}: ${value} }${contextPart?` in ${contextPart}`:''}`);
}
const ghostRules=rules.filter(r=>splitTop(r.selector).includes('.btn.ghost'));

// Pin update (design pass 46): margin floor 400 -> 250 per
// the Round 47 instruction (guard unchanged at 13,200);
// pass 46 ends at margin 296. See design-pass46 header.
test('budget: CSS gzip-9 within unchanged 13,200 guard, margin >=250',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  assert.ok(13200-gz>=250,`margin ${13200-gz} below floor 250`);
});

test('no selector list mixes vendor pseudos with anything else',()=>{
  for(const r of rules){
    const sels=splitTop(r.selector);
    const vendor=sels.filter(s=>/-(webkit|moz)-/.test(s));
    if(vendor.length)
      assert.equal(sels.length,1,`vendor pseudo grouped in list: ${r.selector}`);
    assert.ok(!(/-webkit-/.test(r.selector)&&/-moz-/.test(r.selector)),
      `webkit+moz in one list: ${r.selector}`);
  }
});

test('real .btn.ghost usage: 65 sites, every studio + passport + root',()=>{ // Round 55: 62->63, offline Dismiss
  let total=0;
  for(const[file,count]of Object.entries(usageFiles)){
    const text=read('../'+file);
    const sites=(text.match(/btn (?:small )?ghost/g)||[]).length;
    assert.equal(sites,count,`${file} ghost call sites`);
    assert.ok(!/primary ghost|ghost primary|big ghost/.test(text),
      `${file} combines ghost with primary/big`);
    total+=sites;
  }
  assert.equal(total,65,'ghost call sites'); // Round 68: +2 playground Reset (D09/E02)
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('ghost material: geo corners, grain, wash, highlight, plinth',()=>{
  must('.btn.ghost','border-start-start-radius','var(--go)');
  must('.btn.ghost','border-start-end-radius','var(--go-se,var(--go))');
  must('.btn.ghost','border-end-end-radius','var(--gx,var(--go))');
  must('.btn.ghost','border-end-start-radius','var(--ge,var(--go))');
  // Pin updated in design pass 57 (Round 58 compaction):
  // repeating-gradient double-position stops rewritten
  // A 0 X,B X Y -> A X,B 0 Y (gradient stop fixup clamps
  // B to X; rendering identical, asserted in pass 57).
  must('.btn.ghost','background',
    'repeating-linear-gradient(var(--gr),color-mix(in srgb,var(--accent)5%,#0000)1px,#0000 0 var(--pt)),linear-gradient(color-mix(in srgb,var(--mb)7%,var(--s)),var(--s))');
  must('.btn.ghost','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  // Shared rail rule, not a copy; transparent rule is canvas-only.
  assert.ok(css.includes('.tool-card-top,.btn.ghost{background:repeating-linear-gradient'),
    'ghost joins the rail rule');
  assert.ok(css.includes('canvas.media-preview{background:#0000}'),
    'canvas keeps transparent background');
  assert.ok(!css.includes('.btn.ghost,canvas.media-preview'),
    'ghost no longer in transparent rule');
  // Material only: no layout, token or motion change.
  for(const r of ghostRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`ghost defines token ${prop}`);
      assert.ok(!['padding','margin','border','width','min-width',
        'min-inline-size','transition','animation','transform']
        .includes(prop),`ghost sets ${prop}`);
    }
  // Consolidation: dead base .btn shadow removed, frame kept.
  assert.ok(!css.includes('0 2px 0 var(--border)'),
    'dead base .btn shadow still present');
  must('.btn','border','1.5px solid var(--bs)');
  must('.btn:not(.ghost)','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -14px 22px color-mix(in srgb,var(--mb)6%,#0000),0 3px 0 var(--el)');
});

test('cascade: rail precedes reset and state rules that must win',()=>{
  const rail=css.indexOf('.tool-card-top,.btn.ghost{background:repeating-linear-gradient');
  const reset=css.indexOf(
    '.btn.ghost,.field,.field:focus-within,[type=checkbox],caption,.command-group,figcaption,.passport,.tool-card-top,.tool-mount,.page{background:none;box-shadow:none}');
  const hover=css.indexOf('.btn:not(.primary):is(:hover,:focus-visible){background:');
  const active=css.indexOf('.btn:active{box-shadow:');
  const disabled=css.indexOf('.btn:disabled{box-shadow:none');
  assert.ok(rail!==-1&&reset!==-1&&hover!==-1&&active!==-1&&disabled!==-1,
    'rail, reset and state rules present');
  assert.ok(rail<reset,'reset must come after rail to win at equal specificity');
  assert.ok(rail<hover&&rail<active&&rail<disabled,
    'hover/active/disabled must come after rail');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of ghostRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`ghost uses physical ${bad}`);
  must('.btn.ghost','background','none','forced-colors');
  must('.btn.ghost','box-shadow','none','forced-colors');
  must('.btn.ghost','background','none','print');
  must('.btn.ghost','box-shadow','none','print');
  must('.btn','outline','2px solid Highlight','forced-colors');
  must('.btn','display','none!important','print');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // Focus outline survives the rail shadow (see header).
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html :focus-visible','outline-color','var(--accent-text)');
});

test('320px safety: no size added; target and cap already apply',()=>{
  must('.btn','min-height','44px');
  must('.btn','max-inline-size','100%');
  must('.btn.small','padding','.3rem .7rem');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>
  (block.match(new RegExp(name+':([^;]+)'))||block.match(/--go:([^;]+)/))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio ghost identity is distinct: mat-b, accent, grain, pitch, geo',()=>{
  for(const name of ['--mb','--accent','--ad','--gr','--pt']){
    const values=studios.map(s=>rawToken(studioBlock(s),name));
    assert.equal(new Set(values).size,studios.length,`${name} not distinct per studio`);
  }
  const expected={
    video:['6px','6px','6px','6px'],
    image:['20px','20px','20px','6px'],
    audio:['22px','22px','22px','22px'],
    caption:['4px','4px','4px','4px'],
    document:['4px','20px','4px','4px'],
    delivery:['14px','14px','4px','4px'],
    passport:['18px','6px','18px','6px'],
  };
  const seen=new Set();
  for(const s of studios){
    const geo=['--go-ss','--go-se','--gx','--ge']
      .map(n=>rawToken(studioBlock(s),n));
    assert.deepEqual(geo,expected[s],`${s} resolved geo corners`);
    seen.add(geo.join('/'));
  }
  assert.equal(seen.size,studios.length,'geo corners not distinct per studio');
});

// --- Numeric contrast, tokens parsed from the shipped CSS ---
const hx=h=>[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
const lum=c=>{
  const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const[r,g,b]=c.map(f);
  return .2126*r+.7152*g+.0722*b;
};
const ratio=(a,b)=>{
  const[x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);
  return (x+.05)/(y+.05);
};
const mix=(a,p,b)=>a.map((v,i)=>Math.round(v*p+b[i]*(1-p)));

test('numeric contrast: ghost text >=4.5, border/focus UI >=3',()=>{
  const pairs=[];
  const identities=[
    ...studios.map(s=>[s,studioBlock(s)]),
    ['root',light],
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      const wash=mix(hx(token(block,'--mb')),.07,surface);
      const accent=hx(token(block,'--accent'));
      // Grain line (accent 5%) over the wash top bounds the
      // darkest ghost point behind text and inside the frame.
      const grain=mix(accent,.05,wash);
      const bgs=[['wash',wash],['grain',grain],['surface',surface]];
      for(const[bgName,bg]of bgs){
        pairs.push([`${theme} ${s} text/${bgName}`,
          ratio(hx(token(themeBlock,'--text')),bg),4.5]);
        pairs.push([`${theme} ${s} border/${bgName}`,
          ratio(hx(token(themeBlock,'--bs')),bg),3]);
      }
      pairs.push([`${theme} ${s} text/hover`,
        ratio(hx(token(themeBlock,'--text')),mix(accent,.09,surface)),4.5]);
      // --accent-text: studio accent in light, --ad in dark;
      // root identity uses the root accent / dark accent-text.
      const atext=s==='root'
        ?(theme==='light'?accent:hx(token(dark,'--accent-text')))
        :(theme==='light'?accent:hx(token(block,'--ad')));
      for(const parentName of ['s','s2','bg']){
        const parent=hx(token(themeBlock,'--'+parentName));
        pairs.push([`${theme} ${s} accent-text/${parentName}`,
          ratio(atext,parent),3]);
        pairs.push([`${theme} ${s} focus/${parentName}`,
          ratio(hx(token(themeBlock,'--fo')),parent),3]);
        pairs.push([`${theme} ${s} border/${parentName}`,
          ratio(hx(token(themeBlock,'--bs')),parent),3]);
      }
    }
  }
  assert.equal(pairs.length,256,'256 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
