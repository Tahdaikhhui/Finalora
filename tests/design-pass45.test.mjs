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
// Design pass 45: checkbox key geometry + 24px target.
// Starting margin was 405 gz vs the unchanged 13,200
// guard (node zlib gzip-9), with the design-pass44 floor
// of 400 still live, so this pass is part-funded by
// consolidation: removing the dead accent-color from the
// checkbox rule (appearance:none means the UA never
// paints a native control for accent-color to tint; the
// author background/border and ::after glyph paint in
// every theme, forced colours and print -- asserted
// below) and the design spend ends at 12,798 gz,
// margin 402 (>=400). The range input keeps its live
// accent-color. Vendor -webkit-/-moz- pseudos were
// never grouped (asserted below); this pass touches no
// selector list at all. Pin updates are unavoidable and
// documented for the coordinator (this worker does not
// edit existing tests): design-pass25 pins checkbox
// width/height 20px and accent-color; design-pass31
// pins width/height 20px, accent-color, border-radius
// 6px, and asserts checkbox width stays 20px. Those
// pins encode exactly the sub-24px target and uniform
// geometry this pass replaces; every other pass-25/31
// checkbox assertion (material, checked glyph, guards)
// still holds unchanged.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-44): the only zero-rule shipped hooks
// remain .compare-img.after (the clipped I11 comparison
// canvas, deliberately unstyled so the user's own image
// is never decorated) and .meta (markup inside the
// exported delivery-report HTML string, styled by that
// document's own inline <style>, not an app surface);
// both asserted below. Among flat surfaces, the widest
// per-studio one left was the native checkbox key: 21
// creation sites across video/image/caption/document/
// delivery tools, passport and settings (asserted per
// file below; audio creates none but inherits the same
// key inside its studio ancestor), always inside the
// tool-mount/passport data-studio ancestor or root
// identity. Pass 31 gave it studio material (mat-b tint
// unchecked, mat-a/mat-b gradient checked, edge-line
// plinth) but one uniform 6px corner for every studio
// -- the only key-shaped surface not using the
// per-studio --ir identity geometry that studio/dock
// icons, the summary marker, caption marker and range
// thumbs already use -- and at 20x20px it was the only
// CSS-controlled interactive target below 24px (target
// audit asserted below: buttons/nav/dock/footer/
// summary/command/inputs/select/textarea/check-row/
// brand/skip-link are 44px+, dock 52px+, range thumb
// 26px in a 44px track, swatch 88px, breadcrumb pills
// 29.6px from padding + body line-height).
//
// It now reads as a dimensional per-studio key from
// existing tokens only: border-radius var(--ir)
// resolves to a distinct geometry per identity (video
// 5px, image 16/16/16/4, audio 999px, caption 3px,
// document 4/15/4/4, delivery 11/11/4/4, passport
// 50%, root 8px -- asserted below), on top of the
// existing distinct mat-a/mat-b material and
// mat-edge/mat-b plinth pair.
// Width/height rise 20px -> 24px (border-box via the
// global * rule, so the target is exactly 24x24) and
// flex:none stops flex rows (field checkbox rows,
// check-row labels) shrinking it below 24px -- the
// shared input rule sets min-inline-size:0, so
// min-content alone would not protect it. min-height:0
// is kept so the shared input 44px min-height cannot
// stretch the key. No new tokens, colours or classes.
// No transition/animation/transform added. Cascade is
// unchanged: same single rule, same position, so
// :checked, hover border, focus outline and the
// forced-colours/print resets win exactly as before
// (asserted below).
// RTL: border-radius shorthand with --ir multi-value
// forms is physical-corner geometry exactly as on
// studio icons/range thumbs (the identity shape, not
// directional layout); no margin/padding/inline
// geometry is set. Forced colours + print: unchanged
// existing guards (Highlight checked ground,
// HighlightText glyph, print background/shadow reset,
// black glyph; asserted below). Reduced motion:
// nothing to guard (no motion added; global guards
// asserted). 320px: the key grows by 4px inside
// wrapping flex rows whose labels wrap; flex:none
// keeps the 24px target at any width (asserted below).
// Contrast (asserted below, 288 numeric pairs: six
// tool studios + passport + root identity x light/
// dark, computed from shipped tokens; white check
// glyph on both checked-gradient endpoints and label
// text on surface/surface2/bg plus the field-tray wash
// and grain line are held to the 4.5 floor; unchecked
// border-strong, checked edge-line border/plinth,
// accent-text hover/focus and --fo are held to 3:1
// against the grounds they sit on -- surface, bg,
// surface2, the checkbox tint and the check-row
// composite): worst text 5.71:1 (image check/mat-a),
// worst essential UI 3.26:1 (light video edge/bg).
// Final: 12,798 gz, margin 402 vs the unchanged 13,200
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
  // Round 49: image checkbox sites split geometry 3 + inspect 3 (total same).
  'js/tools/video.js':3,'js/tools/image.js':0,'js/tools/image-encode.js':0,
  'js/tools/image-geometry.js':3,'js/tools/image-inspect.js':3,
  'js/tools/image-compose.js':0,
  'js/tools/caption.js':2,'js/tools/document.js':2,
  'js/tools/delivery.js':6,'js/passport.js':1,
  // Round 56: settings motion checkbox moved to pages-secondary.js.
  'js/pages.js':0,'js/pages-secondary.js':1,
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
const boxRules=rules.filter(r=>
  splitTop(r.selector).some(s=>s.includes('[type=checkbox]')));

// Pin update (design pass 46): the margin floor moves
// 400 -> 250 per the Round 47 instruction (guard itself
// unchanged at 13,200); pass 46 spends 106 gz on the
// number-input spin key, ending at margin 296.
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

test('real checkbox usage: 21 sites across studios + passport + root',()=>{
  let total=0;
  for(const[file,count]of Object.entries(usageFiles)){
    const sites=(read('../'+file).match(/type:'checkbox'/g)||[]).length;
    assert.equal(sites,count,`${file} checkbox creation sites`);
    total+=sites;
  }
  assert.equal(total,21,'checkbox creation sites');
  assert.ok(!read('../js/tools/audio.js').includes("type:'checkbox'"),
    'audio creates no checkbox (inherits the key in its ancestor)');
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('checkbox key: 24px target, per-studio --ir geometry, material kept',()=>{
  must('[type=checkbox]','width','24px');
  must('[type=checkbox]','height','24px');
  must('[type=checkbox]','flex','none');
  must('[type=checkbox]','min-height','0');
  must('*','box-sizing','border-box');
  must('[type=checkbox]','border-radius','var(--ir)');
  must('[type=checkbox]','appearance','none');
  must('[type=checkbox]','background',
    'linear-gradient(160deg,var(--s),color-mix(in srgb,var(--mb)14%,var(--s)))');
  must('input','border','1.5px solid var(--bs)') // Round 48: checkbox border decl was dead duplicate of input shell;
  must('[type=checkbox]','box-shadow','inset 0 -3px 0 var(--el)');
  must('[type=checkbox]','display','grid');
  must('[type=checkbox]','place-items','center');
  must('[type=checkbox]','cursor','pointer');
  must('[type=checkbox]:checked','background',
    'linear-gradient(140deg,var(--ma),var(--mb))');
  must('[type=checkbox]:checked','border-color','var(--el)');
  must('[type=checkbox]:checked::after','color','#fff');
  // Consolidation: dead accent-color gone from the key,
  // live range accent-color kept; no token/motion added.
  for(const r of boxRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(prop!=='accent-color','dead accent-color returned');
      assert.ok(!prop.startsWith('--'),`checkbox defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right']
        .includes(prop),`checkbox sets ${prop}`);
    }
  must('[type=range]','accent-color','var(--accent)');
});

test('target audit: every CSS-controlled target is >=24px',()=>{
  const px=(sel,prop)=>{
    const r=rules.find(r=>r.context.length===0&&
      splitTop(r.selector).includes(sel)&&r.decls[prop]);
    assert.ok(r,`missing ${sel} ${prop}`);
    return parseFloat(r.decls[prop]);
  };
  // 44px family (min-height), dock 52px+ in its narrow form.
  for(const sel of ['.btn','.top-nav a','.brand','.skip-link',
      '.fav-btn','.command-item','summary','.check-row'])
    assert.ok(px(sel,'min-height')>=24,`${sel} min-height below 24`);
  must('.site-footer nav a','min-height','44px');
  must('input','min-height','44px');
  must('.dock-item','min-height','52px','max-width:760px');
  must('.fav-btn','min-width','44px');
  // Range: 44px track, 26px thumbs (vendor rules separate).
  must('input','min-height','44px') // Round 48: range min-height decl was dead duplicate of input shell;
  must('[type=range]::-webkit-slider-thumb','width','26px');
  must('[type=range]::-moz-range-thumb','width','26px');
  // Swatch button and the checkbox key itself.
  assert.ok(px('.swatch','height')>=24,'swatch height below 24');
  assert.ok(px('[type=checkbox]','width')>=24,'checkbox width below 24');
  assert.ok(px('[type=checkbox]','height')>=24,'checkbox height below 24');
  // Breadcrumb pills: .65rem block padding x2 + 16px/1.55
  // body line-height = 45.6px, no explicit min-height
  // (padding raised from .15rem/29.6px in design pass 68).
  must('.breadcrumb a','padding','.65rem .6rem');
  must('body','font','16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif');
  assert.ok(.65*16*2+16*1.55>=24,'breadcrumb pill below 24');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  must('[type=checkbox]:checked','background','Highlight','forced-colors');
  must('[type=checkbox]:checked::after','color','HighlightText','forced-colors');
  must('[type=checkbox]','background','none','forced-colors');
  must('[type=checkbox]','box-shadow','none','forced-colors');
  must('[type=checkbox]','background','none','print');
  must('[type=checkbox]','box-shadow','none','print');
  must('[type=checkbox]:checked::after','color','#000','print');
  for(const r of boxRules)
    assert.ok(!('forced-color-adjust' in r.decls),
      'checkbox must not opt out of forced colours');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html :focus-visible','outline-color','var(--accent-text)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: field/check-row rows wrap, key cannot shrink.
  must('.field:has(> [type=checkbox])','flex-direction','row');
  must('.check-row','min-height','44px');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const rawToken=(block,name)=>block.match(new RegExp(name+':([^;]+)'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios=['video','image','audio','caption','document','delivery','passport'];
const studioBlock=s=>blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));

test('per-studio key identity is distinct: --ir, mat-a, mat-b, edge pair',()=>{
  const expected={
    video:'5px',image:'16px 16px 16px 4px',audio:'999px',
    caption:'3px',document:'4px 15px 4px 4px',
    delivery:'11px 11px 4px 4px',passport:'50%',
  };
  for(const s of studios)
    assert.equal(rawToken(studioBlock(s),'--ir'),expected[s],`${s} --ir`);
  for(const name of ['--ir','--ma','--mb']){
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

test('numeric contrast: check/label text >=4.5, border/focus UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const k of['--ma','--mb'])
      pairs.push([`${s} check/${k}`,
        ratio([255,255,255],hx(token(block,k))),4.5]);
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      const border=hx(token(themeBlock,'--bs'));
      const edge=mix(hx(token(block,'--me')),
        theme==='dark'?.85:.3,hx(token(block,'--mb')));
      const atext=s==='root'
        ?(theme==='light'?hx(token(block,'--accent')):hx(token(dark,'--accent-text')))
        :(theme==='light'?hx(token(block,'--accent')):hx(token(block,'--ad')));
      const wash=mix(hx(token(block,'--mb')),.05,surface);
      const grain=mix(hx(token(block,'--accent')),.04,wash);
      const checkRow=mix(hx(token(themeBlock,'--s2')),.45,surface);
      for(const parentName of['s','s2','bg']){
        const parent=hx(token(themeBlock,'--'+parentName));
        pairs.push([`${theme} ${s} border/${parentName}`,
          ratio(border,parent),3]);
        pairs.push([`${theme} ${s} accent-text/${parentName}`,
          ratio(atext,parent),3]);
        pairs.push([`${theme} ${s} label/${parentName}`,
          ratio(hx(token(themeBlock,'--text')),parent),4.5]);
      }
      for(const[parentName,parent]of
          [['surface',surface],['bg',hx(token(themeBlock,'--bg'))],
           ['check-row',checkRow]])
        pairs.push([`${theme} ${s} edge/${parentName}`,
          ratio(edge,parent),3]);
      pairs.push([`${theme} ${s} border/tint`,
        ratio(border,mix(hx(token(block,'--mb')),.14,surface)),3]);
      for(const parentName of['s','bg'])
        pairs.push([`${theme} ${s} focus/${parentName}`,
          ratio(hx(token(themeBlock,'--fo')),
            hx(token(themeBlock,'--'+parentName))),3]);
      pairs.push([`${theme} ${s} label/wash`,
        ratio(hx(token(themeBlock,'--text')),wash),4.5]);
      pairs.push([`${theme} ${s} label/grain`,
        ratio(hx(token(themeBlock,'--text')),grain),4.5]);
    }
  }
  assert.equal(pairs.length,288,'288 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
