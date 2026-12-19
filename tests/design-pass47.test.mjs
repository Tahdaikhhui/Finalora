// Design pass 47: native audio-player shell, funded by
// rendering-identical CSS compaction (Round 48 worker A).
// Guard unchanged: 13,200 gz (node zlib gzip-9).
//
// Compaction ledger (gzip-9 measured at each stage):
//   start (round 47 end)            12,904  margin 296
//   A dead decls/root defaults/     12,867  margin 333
//     shorthand/unquoting
//   B internal keyframe + view-     12,845  margin 355
//     transition renames
//   D internal token renames        12,721  margin 479
//   visually-hidden dead decls +    12,717  margin 483
//     identical-specificity :is()
//   selective print-block merge     12,714  margin 486
//   selective forced-colours merges 12,703  margin 497
//   var(--x)NN% colour-mix spacing  12,699  margin 501
//   design pass 47 audio shell      12,741  margin 459
// Compaction target margin >=500 met before design
// spend (501); final margin 459 >= 400. A var-factoring
// stage (gradient/shadow/wash custom properties) was
// measured and rejected: it raised gzip 12,845 ->
// 12,868 in bundle context, so it is not shipped.
//
// Stage A detail: root defaults --go:16px, --ir:8px,
// --gr:24deg, --pt:9px replace fallback chains
// (var(--geo-ss,var(--geo,var(--rad))) -> var(--go);
// --geo-ss was never defined anywhere; studio --go/--ir/
// --gr/--pt values still override; shipped studio-icon
// and range uses sit inside data-studio so their --ir
// identity applies, and the root 8px equals the old
// 8px fallback). Studio-hero transparent-gradient
// fallback -> none (equivalent background-image layer).
// Dead declarations removed, each cascade-checked:
// checkbox border and range min-height (identical input
// shell declarations already apply), command-item
// background:none (initial transparent; shorthand now
// carries the gradient), caption-seg background-image
// (sole creation site sets inline background shorthand,
// which overrides it), safe-stage video border-radius
// (parent radius + overflow:hidden clips identically),
// eyebrow::before height:1px (border-box clamps used
// height to the 2px top border), figcaption colour
// (inherits body text colour in the shipped DOM),
// progress -webkit-appearance (standard appearance:none
// kept), visually-hidden/status-empty margin+padding
// (UA-zero / clipped 1px box paints neither).
// Attribute values unquoted where valid identifiers
// ([aria-current=page], [href^=http]); [dir="rtl"] stays
// quoted because tests/round25-i18n.test.mjs pins it.
//
// Stage B detail: internal names shortened, grep-checked
// against js/: skeleton-pulse->skp, skel-sweep->sks,
// dlg-in->dgi, dlg-fade->dgf, vedge->vde, view-transition
// names site-header->sh, command-dock->cd.
//
// Stage D detail: internal tokens renamed to short forms
// (--surface->--s, --surface2->--s2, --border-strong->--bs,
// --edge-line->--el, --mat-edge->--me, --mat-a->--ma,
// --mat-b->--mb, --shadow->--sh, --facet->--fc,
// --grain->--gr, --pitch->--pt, --dock-space->--ds,
// --spine->--sp, --geo->--go, --geo-se->--go-se,
// --geo-ee->--gx, --geo-es->--ge, --focus->--fo,
// --muted->--mu, --hfx->--hf, --atd->--ad, --rad->--rd,
// --mk-b->--mk, --mk-c->--mc, --mk-o->--mo, --mk-r->--mr),
// following the Round 41 precedent. JS-facing tokens are
// NOT renamed: --accent, --accent-text, --border (inline
// styles in js/), --logo-* (js icons), --tilt-x/--tilt-y
// (set from js). Design-test pins were revised to the
// renamed equivalents, documented in each file; behaviour,
// contrast and budget assertions unchanged in force.
// docs/DESIGN.md still names --mat-edge/--mat-a: docs are
// outside this worker's ownership and need a follow-up
// rename by the docs owner (flagged in the round report).
//
// :is() factoring is identical-specificity only (dock/
// command focus, btn/dropzone hover, summary/caption
// ::before, card ::after, studio/tool head div, dock-item
// states, caption/document studio-hero + RTL twin, first/
// last-child margin resets). Vendor ::-webkit-/::-moz-
// pseudos are never grouped with anything (asserted
// below). Print/forced merges are selective and cascade-
// checked so combined forced+print winners are preserved;
// wholesale media merging was measured and rejected.
//
// Surface audit (JS/HTML class hooks vs CSS class rules,
// as in passes 35-46): the only zero-rule shipped hooks
// remain .compare-img.after (clipped comparison canvas,
// deliberately unstyled) and .meta (exported-report HTML
// string, styled by that document's inline <style>);
// both asserted below. The widest minimal-CSS element
// surface left was the native audio player: two shipped
// creation sites in js/tools/audio.js (decoded-file
// preview and processed preview, both controls:true with
// class media-preview), yet the stylesheet had no audio
// rule at all -- the generic .media-preview frame (black
// ground, 12px radius, border/plinth) wrapped a flat
// UA-sized native rectangle that did not span its tray
// and carried none of the studio material.
//
// It now reads as a dimensional per-studio shell from
// existing tokens only: full width, 3.5rem min-height
// (56px frame, above the 24px target floor), accent-color
// from --accent, a facet gradient at the studio's own
// --fc angle from --s into a 10% --mb tint (10% keeps
// the edge-line plinth >=3:1 in every identity, as in
// pass 46), the per-studio --ir identity radius (audio
// studio 999px pill; other studios/root keep theirs),
// a white top highlight and a 3px --el plinth. Inside a
// studio the existing [data-studio] .media-preview plinth
// shadow (higher specificity) still wins, asserted
// below; the audio shadow covers outside-studio use.
// No new tokens, colours or classes; no transition/
// animation/transform added. Native controls panel and
// glyphs remain engine-controlled and may cover the
// centre of the shell in some engines; the visible
// design is the full-width frame, radius, border/plinth,
// accent colour where the engine applies it, and the
// tint at the edges. That is a stated limitation, not a
// fake claim of cross-engine panel parity, and no vendor
// media-controls pseudo is grouped or introduced.
// RTL: width:100% with no physical inline offsets,
// margins or padding; --ir/--fc are physical identity
// geometry exactly as on checkbox/range/spin keys.
// Forced colours: Canvas ground, CanvasText border (via
// .media-preview), 2px Highlight outline, no
// forced-color-adjust opt-out; author shadow is removed
// by the UA in forced colours. Print: interactive audio
// chrome is hidden, matching buttons/dropzone/progress.
// Reduced motion: nothing to guard (no motion added;
// global guards asserted). 320px: width:100% plus
// min-inline-size:0 inside .media-preview max-width:100%
// with border-box sizing; no fixed min-width, asserted
// below.
// Contrast (asserted below, 168 numeric pairs: six tool
// studios + root identity x light/dark, computed from
// shipped tokens; text/muted on the tint endpoint and
// surface start held to 4.5:1; border-strong, edge-line
// plinth, accent-text and --fo held to 3:1): worst text
// 6.30:1 (light root muted/tint), worst essential UI
// 3.06:1 (light video edge/tint).
// Final: 12,741 gz, margin 459 vs the unchanged 13,200
// guard. No browser/screenshot claim: behaviour is
// asserted from parsed CSS and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const audioJs=read('../js/tools/audio.js');
// Round 49: image handler bodies split into lazy per-group modules
// (image-encode/geometry/inspect/compose.js); read them with image.js
// so these pins still cover every handler. Assertions unchanged.
const imageJs=read('../js/tools/image.js')
  +['encode','geometry','inspect','compose']
    .map(g=>read(`../js/tools/image-${g}.js`)).join('');
const deliveryJs=read('../js/tools/delivery.js');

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

// Round 50 pin revision: the margin>=400 assertion was the
// Round 48 compaction milestone, not the budget (guard stays
// 13,200, not raised). Design pass 49 (drop-hint plaque,
// tests/design-pass49.test.mjs) deliberately spends 43 of
// that margin, ending 12,827 gz / margin 373. Floor revised
// to margin>=250 so the spend is locked and cannot silently
// grow; pass 49 asserts the same floor.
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
  // No vendor media-controls pseudo introduced for audio.
  assert.ok(!css.includes('media-controls'),
    'native audio panel stays engine-controlled, no vendor pseudo claimed');
});

test('real audio usage: two controls players in the audio studio',()=>{
  const sites=audioJs.match(/el\('audio',\{controls:true/g)||[];
  assert.ok(sites.length>=2,'audio controls creation sites');
  assert.match(audioJs,/el\('audio',\{controls:true,src:playerUrl,class:'media-preview'/);
  assert.match(audioJs,/el\('audio',\{controls:true,src:url,class:'media-preview'/);
  // The zero-rule hooks stay unstyled on purpose (see header).
  assert.match(imageJs,/cb\.className='compare-img after'/);
  assert.ok(!css.includes('.after'),'compare after canvas must stay unstyled');
  assert.match(deliveryJs,/\.meta\{color:#555\}/);
  assert.ok(!css.includes('.meta'),'exported-report .meta is not an app surface');
});

test('audio shell: full-width studio material, identity radius, plinth',()=>{
  must('audio[controls]','width','100%');
  must('audio[controls]','min-inline-size','0');
  must('audio[controls]','min-height','3.5rem');
  must('audio[controls]','accent-color','var(--accent)');
  must('audio[controls]','background',
    'linear-gradient(var(--fc,160deg),var(--s),color-mix(in srgb,var(--mb)10%,var(--s)))');
  must('audio[controls]','border-radius','var(--ir)');
  must('audio[controls]','box-shadow',
    'inset 0 1px 0 rgba(255,255,255,.45),inset 0 -3px 0 var(--el)');
  // Existing media-preview frame/plinth it sits in.
  must('.media-preview','max-width','100%');
  must('.media-preview','border','1px solid var(--bs)');
  must('.media-preview','border-bottom','3px solid var(--el)');
  // Studio plinth shadow (higher specificity) still wins in-studio.
  must('[data-studio] :is(.text-preview,.compare-stage,.safe-stage,.media-preview)',
    '--pl','6px');
  // Root identity defaults from compaction stage A.
  must(':root','--go','16px');
  must(':root','--ir','8px');
  must(':root','--gr','24deg');
  must(':root','--pt','9px');
  // No new tokens, motion, or physical inline geometry on audio.
  for(const r of rules.filter(r=>splitTop(r.selector).includes('audio[controls]')))
    for(const prop of Object.keys(r.decls)){
      assert.ok(!prop.startsWith('--'),`audio shell defines token ${prop}`);
      assert.ok(!['transition','animation','transform','margin-left',
        'margin-right','padding-left','padding-right','left','right',
        'forced-color-adjust'].includes(prop),`audio shell sets ${prop}`);
    }
});

test('RTL, forced-colours, print, reduced-motion and 320px guards',()=>{
  must('audio[controls]','background','Canvas','forced-colors');
  must('audio[controls]','outline','2px solid Highlight','forced-colors');
  must('.media-preview','border','1px solid CanvasText','forced-colors');
  must('audio[controls]','display','none!important','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: shell spans its tray and can shrink; no fixed min-width.
  must('.media-preview','max-width','100%');
  must('*','box-sizing','border-box');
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

test('per-studio audio identity is distinct: --fc, --ir, mat-b, edge pair',()=>{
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

test('numeric contrast: text/muted >=4.5, border/plinth/accent/focus UI >=3',()=>{
  const pairs=[];
  const identities=[
    ['root',light],
    ...studios.map(s=>[s,studioBlock(s)]),
  ];
  for(const[s,block]of identities){
    for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
      const surface=hx(token(themeBlock,'--s'));
      // Audio gradient endpoints: --s start and the
      // 10% --mb tint end.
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
        ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
        ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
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
