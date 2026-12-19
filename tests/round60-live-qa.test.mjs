// Round 60: live-QA defect fixes (v1.1.0 browser QA).
// 1. Passport checklist rendered "[object HTMLDivElement],..."
//    because Node.append(array) stringifies its argument;
//    the mapped rows must be spread. Guarded generally: no
//    shipped .append(<chain>.map(...)) without spread.
// 2. Fixed dock obscured content: --ds dock-space raised
//    6.5rem -> 7.75rem (dock top edge ~99px + hover lift
//    left ~0px clear at 104px); body padding and
//    scroll-padding-bottom both consume --ds.
// 3. Command center: first Escape cleared the type=search
//    query instead of closing; shell keydown handler now
//    closes. Dialog is a flex column when open with a
//    shrinking/scrolling results region and non-shrinking
//    input/footer, so the footer cannot clip at short or
//    narrow viewports.
// 4. Route change scroll is instant (CSS scroll-behavior:
//    smooth animated it, leaving headings under the dock);
//    back/forward restore value is preserved. Same-route
//    dock tap scrolls to top (hash unchanged, no route run).
// 5. Header wrapped at ~845px: slogan + Ctrl-K hint hide
//    <=1120px, header/nav/actions tighten <=860px.
// CSS budget guard unchanged (13,200 gz); fixes spent
// 52 gz (12,726 -> 12,778, margin 422).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=read('css/styles.css');
const app=read('js/app.js');
const passport=read('js/passport.js');

test('checklist rows are spread into append, never stringified',()=>{
  assert.ok(passport.includes('wrap.append(...project.checklist.map('));
  assert.ok(!passport.includes('wrap.append(project.checklist.map('));
});

test('no shipped append(<chain>.map(...)) without spread',()=>{
  const bad=[];
  const walk=d=>readdirSync(new URL('../'+d,import.meta.url),
    {withFileTypes:true}).forEach(e=>{
      const p=d+'/'+e.name;
      if(e.isDirectory())walk(p);
      else if(e.name.endsWith('.js')){
        const src=read(p);
        for(const m of src.matchAll(/\.append\(\s*[A-Za-z_$][\w$.]*\.map\(/g))
          bad.push(p+': '+m[0]);
      }});
  walk('js');
  assert.deepEqual(bad,[]);
});

test('dock clearance: --ds covers dock height plus hover lift',()=>{
  const m=css.match(/--ds:calc\(([\d.]+)rem \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.ok(m,'desktop --ds token present');
  // Dock: ~86.6px tall, bottom .8rem, hover lift 5px =>
  // top edge ~104px; clearance must exceed that with room.
  assert.ok(parseFloat(m[1])*16>=120,`--ds ${m[1]}rem too small`);
  assert.ok(css.includes('padding-bottom:var(--ds)'));
  assert.ok(css.includes('scroll-padding-bottom:calc(var(--ds) + 16px)'));
});

test('command dialog: flex column, results shrink, foot/input fixed',()=>{
  assert.ok(css.includes(
    '#command-center[open]{display:flex;flex-direction:column}'));
  assert.ok(css.includes(
    '#command-results{overflow-y:auto;max-height:52dvh;flex:1;min-height:0}'));
  assert.match(css,/#command-input\{[^}]*flex:none\}/);
  assert.match(css,/\.command-foot\{flex:none;/);
  assert.match(css,/dialog\{[^}]*max-height:min\(82dvh,720px\)/);
});

test('first Escape closes command dialog instead of clearing query',()=>{
  assert.match(app,/dialog\.addEventListener\('keydown',e=>\{\s*if\(e\.key==='Escape'&&dialog\.open\)\{e\.preventDefault\(\);dialog\.close\(\);\}/);
});

test('route scroll is instant; back/forward restore preserved',()=>{
  assert.ok(app.includes(
    "window.scrollTo({top:restore??0,left:0,behavior:'instant'})"));
  assert.ok(app.includes(
    'const restore=backNav?scrollMemory.get(rawHash):undefined;'));
  assert.ok(!app.includes('window.scrollTo(0,restore??0)'));
});

test('same-route dock tap scrolls to top',()=>{
  assert.match(app,/dock\.addEventListener\('click',e=>\{[\s\S]*?location\.hash===a\.getAttribute\('href'\)[\s\S]*?window\.scrollTo\(\{top:0,behavior:'instant'\}\)/);
});

test('header does not wrap at ~845px: slogan/kbd hide, chrome tightens',()=>{
  assert.ok(css.includes(
    '@media(max-width:1120px){.slogan,#command-kbd{display:none}}'));
  const block=css.match(/@media\(max-width:860px\)\{[^@]*\}/)?.[0]||'';
  for(const frag of ['.site-header{gap:.5rem;padding-inline:.8rem}',
    '.top-nav a{padding-inline:.45rem}',
    '.header-actions .btn{padding-inline:.6rem}'])
    assert.ok(block.includes(frag),`860px block missing ${frag}`);
});

test('CSS within unchanged 13,200 gz guard',()=>{
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
});
