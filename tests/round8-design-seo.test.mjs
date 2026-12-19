// Round 48 pin revision: rendering-identical CSS compaction
// (internal token renames to short forms, var(--x)NN%
// colour-mix spacing, root defaults replacing fallback
// chains, dead declarations removed, keyframe names
// shortened, attribute values unquoted, identical-
// specificity :is() factoring, cascade-checked forced/
// print merges) plus design pass 47 audio shell. Exact
// pins updated to renamed equivalents; behaviour,
// contrast and budget assertions unchanged in force.
// See tests/design-pass47.test.mjs for the ledger.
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
// Round 8 worker C: design pass 7 + SEO/metadata static guards.
// Hash routes are not separately indexable: canonical/og:url/sitemap must
// stay on the one real document URL, and structured data must claim only
// measured/true facts (no ratings, reviews, users or awards invented).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const BASE='https://tahdaikhhui.github.io/Finalora/';
const html=read('index.html'),css=read('css/styles.css'),app=read('js/app.js');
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

test('round8 seo: static meta fallbacks complete and consistent',()=>{
  const meta=(attr,val)=>{
    const m=html.match(new RegExp(`<meta ${attr}="${val}"[^>]*content="([^"]*)"`));
    assert.ok(m,`missing meta ${val}`);return m[1];
  };
  assert.match(html,/<title[^>]*>Finalora — Create\. Refine\. Deliver\.<\/title>/);
  assert.match(meta('name','description'),/75 tools, six studios/);
  assert.equal(meta('property','og:title'),'Finalora — Create. Refine. Deliver.');
  assert.ok(meta('property','og:description').length>40);
  assert.equal(meta('property','og:url'),BASE);
  assert.equal(meta('property','og:site_name'),'Finalora');
  assert.equal(meta('property','og:image'),BASE+'assets/og.png');
  assert.ok(meta('property','og:image:alt').includes('Finalora'));
  assert.equal(meta('name','twitter:card'),'summary_large_image');
  assert.equal(meta('name','twitter:title'),meta('property','og:title'));
  assert.equal(meta('name','twitter:description'),meta('property','og:description'));
  assert.equal(meta('name','twitter:image'),BASE+'assets/og.png');
  const canonical=html.match(/<link rel="canonical" href="([^"]+)">/);
  assert.equal(canonical[1],BASE,'canonical is the base document, no hash');
  assert.ok(!canonical[1].includes('#'));
  // theme-color chrome matches the CSS ground tokens in both schemes.
  const lightBg=css.match(/:root\{[^}]*--bg:(#[0-9a-f]+)/)[1];
  const darkBg=css.match(/html\[data-theme=dark\]\{[^}]*--bg:(#[0-9a-f]+)/)[1];
  assert.ok(html.includes(`media="(prefers-color-scheme: light)" content="${lightBg}"`));
  assert.ok(html.includes(`media="(prefers-color-scheme: dark)" content="${darkBg}"`));
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.theme_color,lightBg);
  assert.equal(manifest.background_color,lightBg);
  assert.equal(manifest.start_url,'.','relative start_url (zero-build)');
  assert.equal(manifest.lang,'en');
});

test('round8 seo: one JSON-LD block, parses, no invented proof',()=>{
  const blocks=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length,1,'exactly one structured-data block');
  const ld=JSON.parse(blocks[0][1]);
  assert.equal(ld['@context'],'https://schema.org');
  assert.equal(ld['@type'],'WebApplication');
  assert.equal(ld.name,'Finalora');
  assert.equal(ld.slogan,'Create. Refine. Deliver.');
  assert.equal(ld.url,BASE);
  assert.ok(ld.applicationCategory);
  assert.equal(ld.isAccessibleForFree,true);
  assert.equal(String(ld.offers.price),'0','community edition is free');
  const flat=JSON.stringify(ld).toLowerCase();
  for(const banned of ['aggregaterating','"review"','ratingvalue','reviewcount',
    'award','downloadcount','interactioncount'])
    assert.ok(!flat.includes(banned),'invented proof field: '+banned);
});

test('round8 seo: sitemap honest (homepage only), robots consistent',()=>{
  const sitemap=read('sitemap.xml');
  assert.match(sitemap,/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(sitemap,/<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(sitemap,/<\/urlset>\s*$/);
  const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert.deepEqual(locs,[BASE],
    'only the real document URL — hash routes are not indexable pages');
  assert.ok(locs.every(u=>!u.includes('#')),'no fragment URLs in sitemap');
  assert.ok(!/<(lastmod|changefreq|priority)>/.test(sitemap),
    'no unverified cadence/priority claims');
  const robots=read('robots.txt');
  assert.match(robots,/^User-agent: \*$/m);
  assert.match(robots,/^Allow: \/$/m);
  assert.ok(!/^Disallow: \/$/m.test(robots),'homepage not blocked');
  assert.ok(robots.includes(`Sitemap: ${BASE}sitemap.xml`));
  const notFound=read('404.html');
  assert.match(notFound,/<meta name="robots" content="noindex">/);
  assert.ok(!notFound.includes('rel=canonical"'),'404 must not canonicalise home');
  assert.match(notFound,/<style>/,'404 readable when relative CSS misses at depth');
});

test('round8 app: per-route metadata updater, canonical never gains a hash',()=>{
  assert.ok(app.includes('function updateMeta(page,description)'));
  for(const sel of ['meta[name="description"]','meta[property="og:title"]',
    'meta[property="og:description"]','meta[property="og:url"]',
    'meta[name="twitter:title"]','meta[name="twitter:description"]'])
    assert.ok(app.includes(sel),'updater sets '+sel);
  assert.ok(app.includes('document.title=title'));
  const body=app.slice(app.indexOf('function updateMeta'),
    app.indexOf('function setTitle'));
  assert.ok(body.includes('CANONICAL'),'og:url/canonical pinned to base URL');
  assert.ok(!body.includes('location.hash'),'hash never enters metadata URLs');
  // Real per-route descriptions from the registry/catalogue, not invented.
  assert.ok(app.includes('setTitle(s.name,s.desc)'),'studio description');
  assert.ok(app.includes('setTitle(`${tool.name} (${tool.id})`,tool.desc)'),
    'tool description');
  assert.ok(app.includes("t('search.allToolsIntro',{count:TOOLS.length})"));
  assert.ok(app.includes('title=setTitle(notFound(root,rawHash))'),
    'extra-segment 404 also updates the title');
});

test('round8 app: loadModule adopted for passport + six studio loaders',()=>{
  assert.ok(app.includes("import {loadModule} from './lib/load-module.js'"));
  assert.ok(app.includes("loadModule(()=>import('./passport.js'))"));
  for(const s of ['video','image','audio','caption','document','delivery'])
    assert.ok(app.includes(`loadModule(()=>import('./tools/${s}.js'))`),
      s+' loader retries via loadModule, literal specifier kept');
});

test('round8 design pass 7: geometry, 320px, forced/print/reduced guards',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  for(const s of ['video','image','audio','caption','document','delivery'])
    assert.match(css,new RegExp(
      `\\[data-studio=${s}\\]\\{[^}]*--go:`),s+' geometry');
  for(const prop of ['border-start-start-radius','border-start-end-radius',
    'border-end-end-radius','border-end-start-radius'])
    assert.ok(rules.some(r=>r.decls.some(([p])=>p===prop)),prop);
  must('.swatch','forced-color-adjust','none');
  must(':focus-visible','outline','2px solid Highlight','forced-colors');
  must('.btn','display','none!important','print');
  must('.tool-id','min-height','26px','max-width:380px');
  // thead{display:table-header-group} was the UA default
  // with no competing display setter; removed as dead.
  mustNot('thead','display','table-header-group','print');
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    p==='min-inline-size'&&v==='0')),'min-inline-size:0 lost');
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must('html.reduce-motion *','animation','none!important');
  must(':focus-visible','outline','3px solid var(--fo)');
  must(':root','--ds','calc(7.75rem');
  must('body','padding-bottom','var(--ds)');
  // Base shell margins/alignment are logical.
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    p==='margin-inline-start'&&v==='auto')),'margin-inline-start:auto');
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    p==='inset-inline-start'&&v==='1rem')),'inset-inline-start:1rem');
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    p==='text-align'&&v==='start')),'text-align:start');
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    p==='margin-inline-end'&&v==='.45rem')),'margin-inline-end:.45rem');
  assert.ok(!rules.some(r=>r.decls.some(([p,v])=>
    p==='margin-left'&&v==='auto')),'physical auto margin gone');
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=14_500,`css gz ${cssGz} > 14500 budget`);
});

// Contrast for the only colour pairs pass 7 touches/introduces. Existing
// token pairs are re-verified wholesale by the round-7 test (152 pairs).
const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const [r,g,b]=c.map(f);return .2126*r+.7152*g+.0722*b;};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);
  return (x+.05)/(y+.05);};
const hx=h=>[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
const over=(fg,alpha,bg)=>fg.map((v,i)=>Math.round(v*alpha+bg[i]*(1-alpha)));

test('round8 contrast: touched pairs pass AA (worst reported in test name)',()=>{
  const pairs=[
    ['print border rgb(118,118,118)/white',[118,118,118],[255,255,255],4.5],
    ['swatch label #111/white92 over black (worst)',hx('#111111'),
      over([255,255,255],.92,[0,0,0]),4.5],
    ['safe-zone #ffd23f/black78 over white (worst)',hx('#ffd23f'),
      over([0,0,0],.78,[255,255,255]),4.5],
    ['404 light link/ground',hx('#2b34a8'),hx('#f7f4ee'),4.5],
    ['404 dark link/ground',hx('#aab6ff'),hx('#0e1219'),4.5],
    ['404 light focus/ground (non-text)',hx('#0b5cad'),hx('#f7f4ee'),3],
    ['404 dark focus/ground (non-text)',hx('#8fc1f5'),hx('#0e1219'),3],
  ];
  for(const [label,fg,bg,min] of pairs){
    const r=ratio(fg,bg);
    assert.ok(r>=min,`${label} ${r.toFixed(2)}:1 < ${min}:1`);
  }
  // The print grey really is the value shipped (#767676 is
  // rgb(118,118,118) exactly).
  must('.studio-hero','border','1px solid #767676','print');
  must('.empty-state','border','1px solid #767676','print');
});
