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
// Design pass 46: number-input spin key.
// Starting margin was 402 gz vs the unchanged 13,200
// guard (node zlib gzip-9); this pass spends 106 gz and
// ends at 12,904 gz, margin 296 (>=250, the Round 47
// floor; the design-pass40/44 floor pins move
// 400 -> 250, design-pass41 300 -> 250 and
// design-pass45 400 -> 250, each documented in its
// file, guard unchanged).
// Vendor pseudos are never grouped in a selector list
// (asserted below): every spin rule is a lone
// ::-webkit-inner-spin-button selector, and no
// -moz- pseudo is introduced -- Firefox exposes no
// author pseudo for its number spinner, and removing
// it via -moz-appearance:textfield would delete a
// working affordance, so Firefox keeps its native
// spinner inside the same dimensional input shell
// (asserted below). That is a stated limitation, not
// a fake claim of cross-engine parity.
//
// Surface audit (JS/HTML class hooks vs CSS class
// rules, as in passes 35-45): the only zero-rule
// shipped hooks remain .compare-img.after (the clipped
// I11 comparison canvas, deliberately unstyled so the
// user's own image is never decorated) and .meta
// (markup inside the exported delivery-report HTML
// string, styled by that document's own inline
// <style>); both asserted below. Among element
// surfaces, the widest browser-default one left was
// the number-input spin button: numInput() in js/ui.js
// is the single type:'number' creation path and has
// 67 call sites across all six tool studios (video 18,
// image 23, audio 10, caption 8, document 5, delivery
// 3; asserted per file below), yet the stylesheet had
// no [type=number] rule at all -- the shared input
// shell (surface ground, edge-line top inset, 44px
// target) framed a flat UA-grey spinner that only
// appeared on hover/focus in WebKit engines, so the
// step affordance was undiscoverable at rest and
// carried none of the studio material every other key
// (checkbox, range thumb, summary marker) already has.
//
// It now reads as a dimensional per-studio key column
// from existing tokens only: always visible
// (opacity:1), 1.25rem wide, pointer cursor, a facet
// gradient at the studio's own --fc angle from
// --s into a 10% --mb tint (the tint is kept
// at 10% so the edge-line plinth stays >=3:1 against
// it in every identity; 14% would drop light video to
// 2.88:1), a 1.5px --bs inline-start
// divider facing the digits, the per-studio --ir
// identity radius (video 5px, image 16/16/16/4, audio
// 999px, caption 3px, document 4/15/4/4, delivery
// 11/11/4/4, root 8px -- asserted below), a white top
// highlight and a 3px --el plinth. Pressing it
// (:active) sinks the plinth to 1px under an inset
// shadow, like the range thumb; a disabled input's
// key shows not-allowed instead of pointer. The UA
// arrow glyphs themselves are not author-coloured:
// the ground stays within 10% of --s so the
// UA's own glyph pairing (which follows the shipped
// color-scheme per theme) is preserved rather than
// painted over. No new tokens, colours or classes;
// no transition/animation/transform added.
// RTL: the divider is logical (border-inline-start)
// so it faces the digits whichever inline side the UA
// places the spinner on; --ir/--fc are physical
// identity geometry exactly as on checkbox keys and
// range thumbs; no margin/padding/inline offsets set.
// Forced colours: Canvas ground, CanvasText divider,
// shadow removed, no forced-color-adjust opt-out.
// Print: the key is hidden (opacity:0) so printed
// values carry no interactive chrome, matching the
// print input reset. Reduced motion: nothing to guard
// (no motion added; global guards asserted). 320px:
// the 1.25rem key sits inside the existing input
// (min-height 44px, min-inline-size:0) in fields whose
// min-width is min(160px,100%), so it cannot force
// overflow; asserted below.
// Contrast (asserted below, 168 numeric pairs: six
// tool studios + root identity x light/dark, computed
// from shipped tokens; input/hint text on the spin
// tint endpoint and the gradient's surface start held
// to 4.5:1; divider, edge-line plinth, accent-text
// hover/focus border and --fo held to 3:1 against
// the grounds they sit on): worst text 6.30:1 (light
// root muted/tint), worst essential UI 3.06:1 (light
// video edge/tint).
// Final: 12,904 gz, margin 296 vs the unchanged 13,200
// guard. No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only;
// the UA arrow glyph colour and exact spinner height
// remain engine-controlled.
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
  // Round 49: image numInput sites split 1+2+11+1+8=23 (total same).
  'js/tools/video.js':18,'js/tools/image.js':1,'js/tools/image-encode.js':2,
  'js/tools/image-geometry.js':11,'js/tools/image-inspect.js':1,
  'js/tools/image-compose.js':8,
  'js/tools/audio.js':10,'js/tools/caption.js':8,
  'js/tools/document.js':5,'js/tools/delivery.js':3,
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
const spin='[type=number]::-webkit-inner-spin-button';
const spinRules=rules.filter(r=>
  splitTop(r.selector).some(s=>s.includes('inner-spin-button')));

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
  // Every spin rule is a lone webkit selector; no moz
  // spinner removal (Firefox keeps its native spinner).
  assert.equal(spinRules.length,5,'spin rule count');
  for(const r of spinRules)
    assert.equal(splitTop(r.selector).length,1,
      `spin selector grouped: ${r.selector}`);
  assert.ok(!css.includes('-moz-appearance'),
    'Firefox number spinner must not be removed');
  assert.ok(!css.includes('outer-spin-button'),
    'no outer-spin-button surface claimed');
});

test('real number usage: 67 numInput sites across all six studios',()=>{
  let total=0;
  for(const[file,count]of Object.entries(usageFiles)){
    const src=read('../'+file);
    const sites=(src.match(/numInput\(/g)||[]).length;
    assert.equal(sites,count,`${file} numInput call sites`);
    assert.ok(!src.includes("type:'number'"),
      `${file} must create number inputs via numInput only`);
    total+=sites;
  }
  assert.equal(total,67,'numInput call sites');
  assert.match(read('../js/ui.js'),
    /export const numInput=\(value,attrs=\{\}\)=>el\('input',\{type:'number'/,
    'numInput is the single type:number creation path');
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('spin key: always visible, studio material, pressed + disabled states',()=>{
  must(spin,'opacity','1');
  must(spin,'width','1.25rem');
  must(spin,'cursor','pointer');
  must(spin,'background',
    'linear-gradient(var(--fc,160deg),var(--s),color-mix(in srgb,var(--mb)10%,var(--s)))');
  must(spin,'border-inline-start','1.5px solid var(--bs)');
  must(spin,'border-radius','var(--ir)');
  must(spin,'box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  must('[type=number]:active::-webkit-inner-spin-button','box-shadow',
    'inset 0 2px 5px rgba(0,0,0,.28),inset 0 -1px 0 var(--el)');
  must('[type=number]:disabled::-webkit-inner-spin-button',
    'cursor','not-allowed');
  // The dimensional shell it sits in is unchanged.
  must('input','min-height','44px');
  must('input','min-inline-size','0');
  must(':is(input,select,textarea):disabled','cursor','not-allowed');
  // No new tokens, motion, or physical inline geometry.
  for(const r of spinRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`spin key defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'forced-color-adjust'].includes(prop),`spin key sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must(spin,'background','Canvas','forced-colors');
  must(spin,'border-color','CanvasText','forced-colors');
  must(spin,'box-shadow','none','forced-colors');
  must(spin,'opacity','0','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: field cannot exceed the viewport, input can shrink.
  must('.field','min-width','min(160px,100%)');
  must('input','max-width','100%');
  // Theme colour-scheme keeps UA glyphs paired per theme.
  must(':root','color-scheme','light');
  must('html[data-theme=dark]','color-scheme','dark');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>block.match(new RegExp(name+':([^;]+)'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio spin identity is distinct: --fc, --ir, mat-b, edge pair',()=>{
  const facets={
    video:'118deg',image:'152deg',audio:'96deg',
    caption:'178deg',document:'132deg',delivery:'64deg',
  };
  const irs={
    video:'5px',image:'16px 16px 16px 4px',audio:'999px',
    caption:'3px',document:'4px 15px 4px 4px',
    delivery:'11px 11px 4px 4px',
  };
  for(const s of studios){
    assert.equal(rawToken(studioBlock(s),'--fc'),facets[s],`${s} --fc`);
    assert.equal(rawToken(studioBlock(s),'--ir'),irs[s],`${s} --ir`);
  }
  for(const name of ['--fc','--ir','--mb']){
    const values=studios.map(s=>rawToken(studioBlock(s),name));
    assert.equal(new Set(values).size,studios.length,`${name} not distinct per studio`);
  }
  // mat-edge alone repeats (image/delivery amber); the
  // edge/mat-b plinth pair is distinct per studio.
  assert.equal(new Set(studios.map(s=>
    rawToken(studioBlock(s),'--me')+'/'+
    rawToken(studioBlock(s),'--mb'))).size,studios.length,
    'mat-edge/mat-b pair not distinct per studio');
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

test('numeric contrast: input/hint text >=4.5, divider/plinth/focus UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      // Spin gradient endpoints: --s start and the
      // 10% --mb tint end (the darker/lighter extreme
      // the divider and plinth sit against).
      const tint=mix(hx(token(block,'--mb')),.10,surface);
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      const atext=s==='root'
        ?(theme==='light'?hx(token(block,'--accent')):hx(token(dark,'--accent-text')))
        :(theme==='light'?hx(token(block,'--accent')):hx(token(block,'--ad')));
      for(const[name,colour,ground,min]of[
        ['text/tint',hx(token(themeBlock,'--text')),tint,4.5],
        ['text/surface',hx(token(themeBlock,'--text')),surface,4.5],
        ['muted/tint',hx(token(themeBlock,'--mu')),tint,4.5],
        ['muted/surface',hx(token(themeBlock,'--mu')),surface,4.5],
        ['divider/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['divider/surface',hx(token(themeBlock,'--bs')),surface,3],
        ['edge/tint',edge,tint,3],
        ['edge/surface',edge,surface,3],
        ['accent-text/tint',atext,tint,3],
        ['accent-text/surface',atext,surface,3],
        ['focus/tint',hx(token(themeBlock,'--fo')),tint,3],
        ['focus/bg',hx(token(themeBlock,'--fo')),
          hx(token(themeBlock,'--bg')),3],
      ])pairs.push([`${theme} ${s} ${name}`,ratio(colour,ground),min]);
    }
  }
  assert.equal(pairs.length,168,'168 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
