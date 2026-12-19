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
// Design pass 43: form-field tray. No consolidation was
// needed first: starting margin was 444 gz vs the
// unchanged 13,200 guard and this pass spends 43 gz
// (measured with node zlib gzip-9), ending 12,799 gz,
// margin 401 (>=250). Vendor -webkit-/-moz- pseudos were
// never grouped (asserted below); no selector list here
// contains one. No pin updates were needed: .field was
// already in the design-pass20 class inventory, and the
// forced/print reset insertion point (list head)
// preserves the design-pass41/42 exact reset substrings.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-42): the only zero-rule shipped hooks
// remain .compare-img.after (the clipped I11 comparison
// canvas, deliberately unstyled so the user's own image
// is never decorated) and .meta (markup inside the
// exported delivery-report HTML string, styled by that
// document's own inline <style>, not an app surface);
// both asserted below. Among under-styled surfaces, the
// widest per-studio one was .field: the label+control+
// hint wrapper built once in js/ui.js field() and called
// 169 times across the six tool studios (asserted per
// file below), plus pages/passport, always inside the
// tool-mount/page data-studio ancestor. Its only rules
// were the shared flex column, gap/flex-basis, label
// weight and the checkbox row override -- every form
// control in every studio floated on flat panel surface.
//
// It now reads as a dimensional per-studio field tray
// from existing tokens only, on five identity axes that
// are each distinct across the six tool studios and
// passport (asserted below): it joins the per-studio
// geo-radius list (distinct corner geometry), and one
// new rule layers the studio grain (repeating-linear-
// gradient at var(--gr) with var(--pt) spacing,
// accent 4% -- the empty-state material language) over
// the tray wash (mat-b 5% into surface fading to
// surface), with a border, the tray top highlight and
// edge-line bottom plinth. A :focus-within rule adds an
// instant accent-text ring around the whole tray (no
// transition/animation/transform added, asserted
// below). Padding .65rem/.7rem is the only layout
// change: border-box sizing and the existing
// min-width:min(160px,100%) keep it inside its flex
// basis, controls keep min-inline-size:0 and their 44px
// min-height. No new tokens, colours or classes. The
// tray/focus rules sit before the forced-colours/print
// reset list in the file (asserted by position below),
// so that reset wins at equal specificity.
// RTL: logical geo radii, symmetric padding/border,
// vertical wash gradient and symmetric inset shadows,
// no physical inline geometry; the grain angle is a
// non-directional material texture, unflipped exactly
// as on .dropzone/.empty-state.
// Forced colours + print: .field and .field:focus-within
// join the existing background:none / box-shadow:none
// @media(forced-colors),print list (asserted below).
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: no fixed inline size
// added beyond the existing min(160px,100%) floor, and
// control targets stay 44px (asserted below).
// Contrast (asserted below, 266 numeric pairs: six tool
// studios + passport + root identity x light/dark,
// computed from shipped tokens; --el is checked
// both as redefined on .controls/fieldset with studio
// tokens and as body-defined from the root mat tokens,
// since fields occur in both; tray backgrounds are
// checked at the wash top, on a grain line over the
// wash top, and at the surface fade; label --text and
// hint --mu are held to the 4.5 text floor): worst
// text 6.45:1 (light caption muted/grain-wash), worst
// essential UI 3.07:1 (light video studio-edge plinth/
// grain-wash). The 1px var(--border) tray edge is
// decorative (the plinth/highlight define the tray),
// as on .tool-card, and is not counted as essential.
// Final: 12,799 gz, margin 401 vs the unchanged 13,200
// guard. No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const uiJs=readFileSync(new URL('../js/ui.js',import.meta.url),'utf8');
const appJs=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
// Round 49: image handler bodies split into lazy per-group modules
// (image-encode/geometry/inspect/compose.js); read them with image.js
// so these pins still cover every handler. Assertions unchanged.
const imageJs=readFileSync(new URL('../js/tools/image.js',import.meta.url),'utf8')
  +['encode','geometry','inspect','compose'].map(g=>readFileSync(
    new URL(`../js/tools/image-${g}.js`,import.meta.url),'utf8')).join('');
const deliveryJs=readFileSync(new URL('../js/tools/delivery.js',import.meta.url),'utf8');
const toolJs={};
for(const s of ['video','image','audio','caption','document','delivery'])
  toolJs[s]=readFileSync(new URL(`../js/tools/${s}.js`,import.meta.url),'utf8');
// Round 49: image field() sites now span image.js + lazy group modules.
toolJs.image=imageJs;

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
const trayRules=rules.filter(r=>
  splitTop(r.selector).some(s=>s==='.field'||s==='.field:focus-within'));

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

test('real .field usage: label+control+hint wrapper in every studio',()=>{
  assert.match(uiJs,
    /return el\('div',\{class:'field'\},el\('label',\{for:control\.id\},labelText\),control,hintEl\)/);
  // 171 field() call sites across the six tool studios
  // (Round 64: audio 19 -> 21, A07 mode + strength fields).
  const expected={video:31,image:48,audio:21,caption:14,document:26,delivery:31};
  let total=0;
  for(const[s,count]of Object.entries(expected)){
    const calls=(toolJs[s].match(/(?<![\w.])field\(/g)||[]).length;
    assert.equal(calls,count,`${s} field() call sites`);
    total+=calls;
  }
  assert.equal(total,171,'tool field() call sites');
  // Fields inherit studio tokens from the tool mount.
  assert.match(appJs,
    /el\('div',\{class:'tool-mount','aria-busy':'true',dataset:\{studio:tool\.studio\}\}/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('field tray material: geo corners, grain, wash, highlight, plinth, focus ring',()=>{
  must('.field','display','flex');
  must('.field','flex-flow','column');
  must('.field','gap','.3rem');
  must('.field','border-start-start-radius','var(--go)');
  must('.field','border-start-end-radius','var(--go-se,var(--go))');
  must('.field','border-end-end-radius','var(--gx,var(--go))');
  must('.field','border-end-start-radius','var(--ge,var(--go))');
  must('.field','padding','.65rem .7rem');
  must('.field','border','1px solid var(--border)');
  // Pin updated in design pass 57 (Round 58 compaction):
  // repeating-gradient double-position stops rewritten
  // A 0 X,B X Y -> A X,B 0 Y (gradient stop fixup clamps
  // B to X; rendering identical, asserted in pass 57).
  must('.field','background',
    'repeating-linear-gradient(var(--gr),color-mix(in srgb,var(--accent)4%,#0000)1px,#0000 0 var(--pt)),linear-gradient(color-mix(in srgb,var(--mb)5%,var(--s)),var(--s))');
  must('.field','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el)');
  must('.field:focus-within','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -2px 0 var(--el),0 0 0 2px color-mix(in srgb,var(--accent-text)45%,#0000)');
  // Tray, not a token/motion change.
  for(const r of trayRules)
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`tray defines token ${prop}`);
      assert.ok(!['transition','animation','transform'].includes(prop),
        `tray sets ${prop}`);
    }
});

test('cascade: tray/focus rules precede forced-colours/print reset',()=>{
  const tray=css.indexOf('.field{padding:.65rem .7rem');
  const focus=css.indexOf('.field:focus-within{box-shadow:');
  const reset=css.indexOf(
    '.field,.field:focus-within,[type=checkbox],caption,.command-group,figcaption,.passport,.tool-card-top,.tool-mount,.page{background:none;box-shadow:none}');
  assert.ok(tray!==-1&&focus!==-1&&reset!==-1,'tray, focus and reset rules present');
  assert.ok(tray<reset&&focus<reset,
    'reset must come after tray/focus to win at equal specificity');
});

test('RTL, forced-colours, print and reduced-motion guards',()=>{
  for(const r of trayRules)
    for(const bad of ['margin-left','margin-right','padding-left',
      'padding-right','float','left','right'])
      assert.ok(!(bad in r.decls),`tray uses physical ${bad}`);
  must('.field','background','none','forced-colors');
  must('.field','box-shadow','none','forced-colors');
  must('.field:focus-within','background','none','forced-colors');
  must('.field:focus-within','box-shadow','none','forced-colors');
  must('.field','background','none','print');
  must('.field','box-shadow','none','print');
  must('.field:focus-within','box-shadow','none','print');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
});

test('320px safety: tray fits flex basis; control targets stay 44px',()=>{
  must('.field','flex','1 1 180px');
  must('.field','min-width','min(160px,100%)');
  must('input','min-height','44px');
  must('input','min-inline-size','0');
  must('.field:has(> [type=checkbox])','flex-direction','row');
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

test('per-studio tray identity is distinct: mat-b, accent, grain, pitch, geo',()=>{
  for(const name of ['--mb','--accent','--gr','--pt']){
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

test('numeric contrast: tray text >=4.5, plinth/ring/border UI >=3',()=>{
  const pairs=[];
  const identities=[
    ...studios.map(s=>[s,studioBlock(s)]),
    ['root',light],
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock,pct]of[['light',light,.30],['dark',dark,.85]]){
      const surface=hx(token(themeBlock,'--s'));
      const wash=mix(hx(token(block,'--mb')),.05,surface);
      const accent=hx(token(block,'--accent'));
      // Grain line (accent 4%) over the wash top bounds the
      // darkest tray point behind label, hint and plinth.
      const grain=mix(accent,.04,wash);
      const bgs=[['wash',wash],['grain-wash',grain],['surface',surface]];
      for(const[name,colour]of[
        ['text',hx(token(themeBlock,'--text'))],
        ['muted',hx(token(themeBlock,'--mu'))],
      ])
        for(const[bgName,bg]of bgs)
          pairs.push([`${theme} ${s} ${name}/${bgName}`,ratio(colour,bg),4.5]);
      // --el: studio tokens inside .controls/fieldset,
      // root mat tokens (body) elsewhere; root identity has one.
      const edges=s==='root'
        ?[['edge',light]]
        :[['studio-edge',block],['root-edge',light]];
      for(const[edgeName,edgeBlock]of edges){
        const edge=mix(hx(token(edgeBlock,'--me')),pct,
          hx(token(edgeBlock,'--mb')));
        for(const[bgName,bg]of bgs)
          pairs.push([`${theme} ${s} ${edgeName}/${bgName}`,ratio(edge,bg),3]);
      }
      // --accent-text: studio accent in light, --ad in dark;
      // root identity uses the root accent / dark accent-text.
      const atext=s==='root'
        ?(theme==='light'?accent:hx(token(dark,'--accent-text')))
        :(theme==='light'?accent:hx(token(block,'--ad')));
      pairs.push([`${theme} ${s} accent-text/grain-wash`,ratio(atext,grain),3]);
      pairs.push([`${theme} ${s} hint-rail/grain-wash`,
        ratio(mix(atext,.75,grain),grain),3]);
      pairs.push([`${theme} ${s} focus/grain-wash`,
        ratio(hx(token(themeBlock,'--fo')),grain),3]);
      pairs.push([`${theme} ${s} control-border/grain-wash`,
        ratio(hx(token(themeBlock,'--bs')),grain),3]);
      pairs.push([`${theme} ${s} control-border/wash`,
        ratio(hx(token(themeBlock,'--bs')),wash),3]);
    }
  }
  assert.equal(pairs.length,266,'266 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
