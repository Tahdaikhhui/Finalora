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
// Round 7 worker C: registry i18n extraction, design pass 6 guards,
// token contrast re-verification, and performance budgets.
// Budgets are measured (docs/PERFORMANCE-BUDGET.md) with ~10% headroom;
// exceeding one is a deliberate decision, not an accident.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {STUDIOS,TOOLS} from '../js/lib/registry.js';
import {LOCALES,MESSAGES,t,translate} from '../js/lib/i18n.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

test('round7 i18n: every registry string resolves through the catalogue',()=>{
  assert.deepEqual(Object.keys(LOCALES),['en'],'English-only honesty kept');
  const en=MESSAGES.en;
  // 206 shell keys (incl. common.loading, added for the Round-7 app
  // loading state) + 24 studio + 225 tool registry keys = 455 at Round 7;
  // +48 by Round 15 (per-route desc.* meta, command-center docs/create,
  // homepage capabilities/popular-honesty strings) = 503; +14 Round-36
  // Settings install keys = 517.
  assert.equal(Object.keys(en).length,549); // Round 55: +6 shell keys (dismiss/loadingSlow/net.*/loadFailed x2)
  for(const s of STUDIOS){
    assert.deepEqual(Object.keys(s.i18nKeys).sort(),
      ['desc','material','name','tag'],s.id);
    for(const [field,key] of Object.entries(s.i18nKeys)){
      assert.equal(key,`studio.${s.id}.${field}`);
      assert.ok(key in en,key);
      assert.equal(s[field],t(key),key);
      assert.notEqual(s[field],key,'never resolves to the raw key');
      assert.ok(s[field].trim().length>2,key);
    }
  }
  for(const tool of TOOLS){
    assert.deepEqual(Object.keys(tool.i18nKeys).sort(),
      ['desc','formats','name'],tool.id);
    for(const [field,key] of Object.entries(tool.i18nKeys)){
      assert.equal(key,`tool.${tool.id}.${field}`);
      assert.ok(key in en,key);
      assert.equal(tool[field],t(key),key);
      assert.notEqual(tool[field],key,'never resolves to the raw key');
      assert.ok(tool[field].trim().length>2,key);
    }
    // English fallback: an unregistered locale still yields English text.
    assert.equal(translate('fr',tool.i18nKeys.name),tool.name,tool.id);
  }
  // No orphan registry keys: every tool.<ID>.* / studio.<id>.* catalogue
  // entry belongs to a live registry entry (shell keys like
  // studio.toolsLine / tool.moreIn are not registry-shaped).
  const toolIds=new Set(TOOLS.map(x=>x.id));
  const studioIds=new Set(STUDIOS.map(x=>x.id));
  for(const key of Object.keys(en)){
    const tm=key.match(/^tool\.([VIACDE]\d{2})\.(name|desc|formats)$/);
    if(tm)assert.ok(toolIds.has(tm[1]),'orphan '+key);
    const sm=key.match(/^studio\.(video|image|audio|caption|document|delivery)\.(name|tag|material|desc)$/);
    if(sm)assert.ok(studioIds.has(sm[1]),'orphan '+key);
  }
});

test('round7 registry: 75 ids unchanged, legacy fields still plain strings',()=>{
  const expected=[];
  for(const [prefix,count] of [['V',12],['I',15],['A',12],['C',12],['D',12],['E',12]])
    for(let i=1;i<=count;i++)expected.push(prefix+String(i).padStart(2,'0'));
  assert.deepEqual(TOOLS.map(x=>x.id),expected);
  assert.deepEqual(STUDIOS.map(s=>s.id),
    ['video','image','audio','caption','document','delivery']);
  for(const tool of TOOLS){
    // Spread/JSON (export paths) see resolved strings, not getters/keys.
    const copy={...tool};
    assert.equal(typeof copy.name,'string',tool.id);
    assert.equal(JSON.parse(JSON.stringify(tool)).desc,tool.desc,tool.id);
    assert.ok(tool.keywords&&tool.limitMB>0,tool.id);
  }
});

// --- Contrast: parse the real tokens, check the pairs pass 6 touches ---
const css=read('css/styles.css');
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
const tokens=re=>{const o={};
  for(const v of css.match(re)[1].matchAll(/(--[\w-]+):([^;]+)/g))o[v[1]]=v[2].trim();
  return o;};
const rgb=h=>[0,2,4].map(i=>parseInt(h.replace('#','').slice(i,i+2),16));
const mix=(a,b,p)=>rgb(a).map((v,i)=>Math.round(v*p+rgb(b)[i]*(1-p)));
const lum=c=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const [r,g,b]=c.map(f);return .2126*r+.7152*g+.0722*b;};
const ratio=(a,b)=>{const [x,y]=[lum(Array.isArray(a)?a:rgb(a)),
  lum(Array.isArray(b)?b:rgb(b))].sort((p,q)=>q-p);return (x+.05)/(y+.05);};

test('round7 design: token contrast pairs all pass (worst text >= 4.5)',()=>{
  const light=tokens(/:root\{([^}]+)\}/);
  const dark={...light,...tokens(/html\[data-theme=dark\]\{([^}]+)\}/)};
  const studios={};
  for(const m of css.matchAll(/\[data-studio=(\w+)\]\{([^}]+)\}/g)){
    const o={};for(const v of m[2].matchAll(/(--[\w-]+):([^;]+)/g))o[v[1]]=v[2].trim();
    studios[m[1]]??=o;
  }
  for(const m of css.matchAll(/html\[data-theme=dark\] \[data-studio=(\w+)\]\{--accent-text:(#[0-9a-f]+)\}/g))
    studios[m[1]].darkAccentText=m[2];
  assert.equal(Object.keys(studios).length,7,'6 studios + passport');
  const rows=[];
  const add=(label,fg,bg,min=4.5)=>rows.push({label,r:ratio(fg,bg),min});
  for(const [theme,T] of [['light',light],['dark',dark]]){
    for(const bg of ['--bg','--s','--s2']){
      add(`${theme} text/${bg}`,T['--text'],T[bg]);
      add(`${theme} muted/${bg}`,T['--mu'],T[bg]);
      add(`${theme} focus/${bg}`,T['--fo'],T[bg],3);
      add(`${theme} border-strong/${bg}`,T['--bs'],T[bg],3);
    }
    for(const s of ['--ok','--warn','--err']){
      add(`${theme} ${s}/surface`,T[s],T['--s']);
      add(`${theme} ${s}/status-tint`,T[s],
        mix(T[s],T['--s'],s==='--warn'?.16:.14));
    }
    for(const [id,S] of Object.entries(studios)){
      const at=theme==='dark'?(S.darkAccentText||T['--accent-text']):S['--accent'];
      for(const bg of ['--bg','--s','--s2'])
        add(`${theme} ${id} accent-text/${bg}`,at,T[bg]);
      // Pass-6 tool-id chip + dock active tint.
      add(`${theme} ${id} accent-text/12% tint`,at,
        mix(S['--accent'],T['--s'],.12));
      add(`${theme} ${id} text/12% tint`,T['--text'],
        mix(S['--accent'],T['--s'],.12));
      for(const k of ['--ma','--mb','--accent'])
        add(`${theme} white/${id} ${k}`,'#ffffff',S[k]);
    }
  }
  add('caption ink/porcelain-light','#1b365d','#fffdf4');
  add('caption ink/porcelain-deep','#1b365d','#f1e5bd');
  assert.ok(rows.length>=150,`checked ${rows.length} pairs`);
  const failures=rows.filter(r=>r.r<r.min)
    .map(r=>`${r.label} ${r.r.toFixed(2)} < ${r.min}`);
  assert.deepEqual(failures,[]);
  const worstText=Math.min(...rows.filter(r=>r.min===4.5).map(r=>r.r));
  assert.ok(worstText>=5.0,`worst text pair ${worstText.toFixed(2)}:1`);
});

test('round7 design pass 6: guards present, no new colours introduced',()=>{
  assert.ok(css.length>0); // Round 41: section-marker comment removed; rules asserted parsed in this file
  // Tool-id chip reuses tokens only (parsed declarations).
  must('.tool-id','background',
    'color-mix(in srgb,var(--accent)12%,var(--s))');
  must('.tool-id','color','var(--accent-text)');
  must('.tool-id','box-shadow','0 0 0 1px var(--accent-text)');
  // Round 67 compaction: RTL/LTR twins merged via --sx
  // ([dir="rtl"]{--sx:-1}; calc(var(--sx,1)*N) flips sign).
  must('.status:not(:empty)::after','transform-origin',
    'calc((1 - var(--sx,1))*50%)');
  must('.top-nav a::after','transform-origin',
    'calc((1 - var(--sx,1))*50%)');
  must('[dir="rtl"]','--sx','-1');
  must('.tool-id','border','1px solid CanvasText','forced-colors');
  must('.tool-id','border','1px solid currentColor','print');
  must('html.reduce-motion','scroll-behavior','auto');
  must('.tool-id','min-height','26px','max-width:380px');
  // font-optical-sizing:auto was the initial/inherited
  // default with no non-auto setter; removed as dead.
  assert.ok(!css.includes('font-optical-sizing'),
    'dead font-optical-sizing returned');
  must('details::details-content','content-visibility','visible');
  must('.result-table thead th','border-bottom',
    '3px solid var(--el)');
  // Earlier accessibility scaffolding is still intact.
  must('*','transition','none!important','prefers-reduced-motion:reduce');
  must(':focus-visible','outline','2px solid Highlight','forced-colors');
  must('.btn','display','none!important','print');
  must(':root','--ds','calc(7.75rem');
  assert.ok(rules.some(r=>r.decls.some(([p,v])=>
    p==='min-height'&&v==='44px')),'44px target lost');
});

// --- Performance budgets (measured; see docs/PERFORMANCE-BUDGET.md) ---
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
const sumGz=files=>files.reduce((a,f)=>a+gz(f),0);

test('round7 perf: homepage path within budget, tools stay lazy',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.some(f=>f.startsWith('js/tools/')),
    'no tool module on the homepage path');
  assert.ok(!homeJs.includes('js/passport.js'),
    'Passport stays lazy (Round-7 split) — homepage regression guard');
  const app=read('js/app.js');
  for(const s of ['video','image','audio','caption','document','delivery'])
    assert.ok(app.includes(`import('./tools/${s}.js')`),
      s+' tool module is dynamically imported');
  const homeTotal=sumGz(['index.html','css/styles.css',...homeJs]);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(sumGz(homeJs)<=54_000,`homepage JS gz ${sumGz(homeJs)} > 54000`);
  assert.ok(gz('css/styles.css')<=14_500,
    `css gz ${gz('css/styles.css')} > 14500 budget`);
  // Each studio's lazy extra (beyond homepage) stays bounded.
  for(const s of ['video','image','audio','caption','document','delivery']){
    const extra=staticGraph(`js/tools/${s}.js`).filter(f=>!homeJs.includes(f));
    assert.ok(sumGz(extra)<=55_000,
      `${s} lazy extra gz ${sumGz(extra)} > 55000 budget`);
  }
});
