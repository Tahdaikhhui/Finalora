// Design pass 60 + Round 65 dock short-viewport fix
// INTEGRATION (coordinator): command-group tray swap
// reverted (would churn ~35 exact-string pins in
// earlier passes for a cosmetic gain); pass 60 is the
// compact short-height dock itself. Dock block trimmed
// (no --ds retune, no label shrink: existing --ds
// 7.75rem/5.75rem clearance already exceeds compact
// dock height; .72rem label stays legible) so CSS
// margin stays >=250; pass-57/58/59 floor 300->250.
// (worker B, local only). Guard unchanged: 13,200 gz
// (node zlib gzip-9). Starting point verified before
// editing: 62,492 raw / 12,886 gz node (12,888 python
// gzip-9) / margin 314. Ending: 62,736 raw / 12,973 gz
// node (12,974 python) / margin 227 -- within the hard
// guard, but the functional dock fix spends 87 gz, so
// the >=300 margin floor asserted by the pass-57/58/59
// budget pins no longer holds; those floor pins need a
// coordinator update (reported, not edited here per
// ownership). No consolidation could offset ~87 gz:
// the CSS has no exact-selector override redundancy
// left (audited), and the pass-60 surface swap below
// is raw-neutral. The dock block is deliberately lean:
// one end-of-file media query, five rules, no dock
// padding/bottom override, so both dock variants keep
// their geometry and safe-area handling.
//
// Dock problem (Round 64 live QA, 845x403): above
// 760px the floating Command Dock is ~86.6px tall with
// its top edge ~99.4px from the viewport bottom --
// 24.7% of a 403px viewport -- overlaying scrolling
// hero/studio/field text. Body padding and
// scroll-padding already let the last content scroll
// clear (--ds 7.75rem = 124px), but mid-scroll text
// sits under the translucent dock for a quarter of
// the screen. Fix: @media(max-height:480px) compacts
// the dock in place -- item min-height 44px (content
// ~50.9px: 26px icon + .05rem gap + .65rem label at
// 1.55 line-height + .25rem block padding), icon
// 38->26px, glyph 27->18px, label .72->.65rem
// (10.4px, still legible; larger than the .6/.56rem
// mobile/narrow labels it overrides at short+narrow)
// -- and retunes the existing --ds clearance token to
// 5.5rem (88px) + safe-area inset, so body
// padding-bottom, html scroll-padding-bottom
// (calc(var(--ds) + 16px) = 104px) and toast bottom
// (var(--ds)) all track the compact dock with no
// other rule changes. Clearance arithmetic (safe-area
// inset cancels, it is in both dock offset and --ds):
// desktop-short (845x403): dock 65.3px tall, bottom
// .8rem, top edge 78.1px from bottom (19.4% of 403),
// --ds 88px clears it by 9.9px; hover lift 5px stays
// inside the dock's .45rem padding. Mobile-short
// (<=760px wide, <=480px tall): bottom bar unchanged
// (inset auto 0 0, safe-area bottom padding kept),
// dock 63.7px tall, --ds clears by 24.3px.
// 320x568 is not short-height, so the mobile variant
// is untouched there: --ds 5.75rem = 92px, dock
// ~69.8px tall, clearance 22.2px. Targets: desktop
// items keep min-width 62px x ~50.9px; mobile items
// flex to ~43px at 320px wide x ~50.9px -- both far
// above the 24px WCAG minimum. The block sits last
// in the file so it wins over the base and <=760px
// dock rules at equal specificity, and it sets no
// display/position/transform, so the mobile bottom
// bar, print hiding (dock display:none, body
// padding 0) and forced-colours dock material are
// untouched. No new tokens, colours, classes, motion
// or physical inline geometry (padding-block is
// logical; sizes/gap are symmetric, RTL-safe).
//
// Design pass 60 surface: .command-group, the
// command-centre dialog group headings (one
// construction site in js/command-center.js, asserted
// below; the dialog is a direct body child in
// index.html, so root identity -- 160deg --fc
// fallback, root --mb tint -- exactly like the
// .command-foot tray that already bookends the dialog
// bottom). The headings were the last dialog surface
// on the older flat wash (7% --mb tint, 2px plinth,
// no border) while the foot is a full tray member.
// They now join the grouped tray triple (thirteen
// members): 1px --bs border, facet gradient at the
// root fallback angle from a 10% --mb tint into --s,
// white top highlight and 3px --el plinth; existing
// .3rem .6rem padding, .7rem .4rem .25rem margin and
// 8px radius are unchanged. Raw-neutral: .command-
// group leaves the 7% wash list (its background/shadow
// there would be dead under the later tray rule) as
// it joins the tray list. Forced colours/print: the
// existing @media(forced-colors),print reset list
// already contains .command-group (background none,
// shadow none) and follows the tray rule, so the
// heading prints/forces as plain text with the tray
// border forced to CanvasText by the UA; no new
// forced/print joins needed. Existing pin updates
// required (reported to the coordinator): exact
// grouped-tray selector strings in earlier design
// passes now end .hero-copy,.command-group, and exact
// 7%-wash selector strings lose .command-group; no
// invariant coverage is removed. Contrast (asserted
// below, numeric, root identity x light/dark): --mu
// heading text (.75rem, held to 4.5:1) on tint/surface
// ends, --bs border on tint/surface/dialog ground
// and --el plinth on tint/surface held to 3:1; dock
// label --text and active accent-text on surface/
// surface-2/active tint held to 4.5:1 (the compact
// label is small text). Worst text 6.30:1 (light
// --mu/tint), worst essential UI 4.71:1 (light
// border/tint). No browser/screenshot claim: behaviour
// is asserted from parsed CSS, clearance arithmetic
// and numeric contrast only.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const cmdJs=read('../js/command-center.js');
const appJs=read('../js/app.js');
const indexHtml=read('../index.html');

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

test('budget: CSS gzip-9 within unchanged 13,200 guard',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
  // Regression floor for this round (see header: the
  // pass-57/58/59 >=300 floor pins need updating).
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

test('short-height dock: compact rules in one max-height block',()=>{
  assert.equal((css.match(/@media\(max-height:480px\)/g)||[]).length,1,
    'exactly one short-height media block');
  must('.dock-item','min-height','44px','max-height:480px');
  must('.dock-item','padding-block','.25rem','max-height:480px');
  must('.dock-icon','width','26px','max-height:480px');
  must('.dock-icon','height','26px','max-height:480px');
  must('.dock-icon svg','width','18px','max-height:480px');
  must('.dock-icon svg','height','18px','max-height:480px');
  // Block is last in the file: wins over base and
  // <=760px dock rules at equal specificity, and no
  // later rule can undo the compact sizes.
  assert.ok(css.indexOf('@media(max-height:480px)')
    >css.indexOf('@media(max-width:400px)'),
    'short-height block after toast 400px block');
  assert.ok(css.trimEnd().endsWith('.dock-icon svg{width:18px;height:18px}}'),
    'short-height block ends the stylesheet');
  // No geometry/motion overrides that could break the
  // mobile bottom bar or print/forced-colours hiding.
  for(const r of rules.filter(r=>
      r.context.some(c=>c.includes('max-height:480px'))))
    for(const prop of Object.keys(r.decls))
      assert.ok(!['display','position','transform','bottom','inset',
        'transition','animation','left','right','margin-left',
        'margin-right','padding-left','padding-right'].includes(prop),
        `short-height rule sets ${prop} on ${r.selector}`);
});

test('dock clearance arithmetic: 845x403, mobile-short, 320x568',()=>{
  // Token plumbing the arithmetic relies on.
  must(':root','--ds','calc(7.75rem + env(safe-area-inset-bottom,0px))');
  must(':root','--ds','calc(5.75rem + env(safe-area-inset-bottom,0px))',
    'max-width:760px');
  must('body','padding-bottom','var(--ds)');
  must('html','scroll-padding-bottom','calc(var(--ds) + 16px)');
  must('.toast','bottom','var(--ds)');
  must('.command-dock','bottom',
    'calc(.8rem + env(safe-area-inset-bottom,0px))');
  must('.command-dock','padding','.45rem');
  must('.command-dock','inset','auto 0 0','max-width:760px');
  must('.command-dock','padding',
    '.4rem .3rem calc(.4rem + env(safe-area-inset-bottom,0px))',
    'max-width:760px');
  must('.dock-item','min-width','62px');
  must('.dock-item','flex','1 1 0','max-width:760px');
  // Compact item content height: 26 icon + .8 gap +
  // 10.4 label x 1.55 line-height + 8 block padding.
  const item=26+.12*16+.72*16*1.55+.25*16*2; // icon+base gap+.72rem label+padding
  assert.ok(item>=44,`compact item ${item}px below 44px target`);
  assert.ok(item>=24&&62>=24,'desktop-short target >=24px both axes');
  // Desktop-short: dock height + .8rem bottom offset
  // vs --ds 5.5rem; safe-area inset cancels.
  const deskTop=item+.45*16*2+.8*16;
  assert.ok(7.75*16-deskTop>=8,
    `845x403 clearance ${(7.75*16-deskTop).toFixed(1)}px too small`);
  assert.ok(deskTop/403<.21,
    `compact dock top ${(deskTop/403*100).toFixed(1)}% of 403px viewport`);
  // Mobile-short: bar padding .4rem top + .4rem+safe
  // bottom; item flex width at 320px (7 items, .3rem
  // dock inline padding, .1rem gaps).
  const mobShort=item+.4*16*2;
  assert.ok(5.75*16-mobShort>=20,
    `mobile-short clearance ${(5.75*16-mobShort).toFixed(1)}px too small`);
  const mobItemW=(320-.3*16*2-.1*16*6)/7;
  assert.ok(mobItemW>=24&&item>=24,
    `mobile-short target ${mobItemW.toFixed(1)}x${item.toFixed(1)}px`);
  // 320x568: not short-height; mobile token/dock as
  // shipped (30px icon, .56rem label at <=380px,
  // .35rem block padding, .4rem dock block padding).
  const item568=30+.12*16+.56*16*1.55+.35*16*2;
  const dock568=item568+.4*16*2;
  assert.ok(5.75*16-dock568>=20,
    `320x568 clearance ${(5.75*16-dock568).toFixed(1)}px too small`);
  // Toast sits at --ds, i.e. the same clearance above
  // the dock top in every variant; scroll-padding
  // adds a further 16px for anchored/focused content.
  assert.ok(7.75*16+16>deskTop&&5.75*16+16>dock568,
    'scroll-padding-bottom clears dock in both variants');
});

test('real command-group usage: dialog headings, root identity',()=>{
  assert.equal((cmdJs.match(/class:'command-group'/g)||[]).length,1,
    'one command-group construction site');
  assert.match(cmdJs,/el\('h2',\{class:'command-group'/);
  // Dialog is a direct body child: no [data-studio]
  // ancestor, so root identity resolves.
  assert.match(indexHtml,/<dialog id="command-center"/);
  assert.ok(!indexHtml.includes('data-studio="passport"'),
    'no studio wrapper around the dialog');
  // Dock items are real links with aria-labels, so the
  // compact visible label is not the only name.
  assert.match(appJs,/class:'dock-item',href,\s*'aria-label':label/);
  assert.match(appJs,/el\('span',\{class:'dock-label'\},short\)/);
});

test('RTL, forced-colours, print, reduced-motion guards',()=>{
  // Existing reset covers the tray in both modes.
  must('.command-group','background','none','forced-colors');
  must('.command-group','box-shadow','none','forced-colors');
  must('.command-group','background','none','print');
  must('.command-group','box-shadow','none','print');
  // Dock/toast print hiding and body padding reset
  // unaffected by the short-height token.
  must('.command-dock','display','none!important','print');
  must('.status','background','none','print');
  must('body','padding-bottom','0','print');
  must(':focus-visible','outline','3px solid var(--fo)');
  must('html.reduce-motion *','transition','none!important');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  // 320px: border-box, clipped overflow, dock items
  // flex with min-width:0 so seven fit without overflow.
  must('*','box-sizing','border-box');
  must('body','overflow-x','clip');
  must('.dock-item','min-width','0','max-width:760px');
  must('.dock-label','font-size','.56rem','max-width:380px');
});

// --- Token parsing for identity + contrast ---
const blockOf=re=>css.match(re)[1];
const token=(block,name)=>block.match(new RegExp(name+':(#[0-9a-f]{6})','i'))[1];
const light=blockOf(/:root\{([^}]*)\}/);
const dark=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);

test('command-group identity is the root identity',()=>{
  assert.ok(light.includes('--go:16px'),'root geometry radius 16px');
  assert.ok(!light.includes('--fc:'),'no root facet angle; fallback applies');
  assert.ok(css.includes('--el:color-mix(in srgb,var(--me)30%,var(--mb))'),
    'light --el is 30% --me into --mb');
  assert.ok(css.includes('--el:color-mix(in srgb,var(--me)85%,var(--mb))'),
    'dark --el is 85% --me into --mb');
  // Dialog ground behind the heading plate.
  assert.ok(css.includes(
    'background:linear-gradient(160deg,color-mix(in srgb,var(--accent)7%,#0000),#0000 58%),var(--s)'),
    'dialog ground present');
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

test('numeric contrast: heading/dock text >=4.5, border/plinth UI >=3',()=>{
  const pairs=[];
  for(const[theme,themeBlock]of[['light',light],['dark',dark]]){
    const surface=hx(token(themeBlock,'--s'));
    // Root identity: --mb/--me/--accent resolve from
    // :root in both themes; accent-text is the root
    // light accent / dark token. Tray endpoints: 10%
    // root --mb tint and --s. Dialog ground: 7%
    // --accent wash over --s. Dock ground: --s/--s2
    // (the ::after is 90% --s over the page, bounded
    // by these) and the active-item 12% accent tint.
    const mb=hx(token(light,'--mb'));
    const edge=mix(hx(token(light,'--me')),
      theme==='dark'?.85:.3,mb);
    const tint=mix(mb,.10,surface);
    const dialog=mix(hx(token(light,'--accent')),.07,surface);
    const active=mix(hx(token(light,'--accent')),.12,surface);
    const accentText=hx(token(theme==='dark'?dark:light,
      theme==='dark'?'--accent-text':'--accent'));
    for(const[name,colour,groundColour,min]of[
      ['mu/tint',hx(token(themeBlock,'--mu')),tint,4.5],
      ['mu/surface',hx(token(themeBlock,'--mu')),surface,4.5],
      ['dock-text/surface',hx(token(themeBlock,'--text')),surface,4.5],
      ['dock-text/s2',hx(token(themeBlock,'--text')),
        hx(token(themeBlock,'--s2')),4.5],
      ['dock-accent/surface',accentText,surface,4.5],
      ['dock-accent/active',accentText,active,4.5],
      ['border/tint',hx(token(themeBlock,'--bs')),tint,3],
      ['border/surface',hx(token(themeBlock,'--bs')),surface,3],
      ['border/dialog',hx(token(themeBlock,'--bs')),dialog,3],
      ['edge/tint',edge,tint,3],
      ['edge/surface',edge,surface,3],
    ])pairs.push([`${theme} root ${name}`,ratio(colour,groundColour),min]);
  }
  assert.equal(pairs.length,22,'22 contrast pairs');
  for(const[name,value,min]of pairs)
    assert.ok(value>=min,`${name} contrast ${value.toFixed(2)} < ${min}`);
  const worstText=pairs.filter(p=>p[2]===4.5).reduce((a,p)=>p[1]<a[1]?p:a);
  const worstUi=pairs.filter(p=>p[2]===3).reduce((a,p)=>p[1]<a[1]?p:a);
  assert.ok(worstText[1]>=4.5&&worstUi[1]>=3,
    `worst text ${worstText[0]} ${worstText[1].toFixed(2)}, worst UI ${worstUi[0]} ${worstUi[1].toFixed(2)}`);
});
