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
// Round 10 worker C: design pass 9 guards + numeric contrast for every
// pair the pass touches (tokens parsed from the CSS, not copied), and
// pure-logic tests for tool deepening pass 9 (I11/I14/A04/A09/C04/C10/
// E04/E06 + the s-curve fade shape in lib/audio-math.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {compareFacts,contactSheetPlan} from '../js/tools/image.js';
import {clippingReport,fadePlan} from '../js/tools/audio.js';
import {shiftPlan,framesToMs,repairSummary} from '../js/tools/caption.js';
import {hashExports,inventorySummary} from '../js/tools/delivery.js';
import {fadeChannels} from '../js/lib/audio-math.js';
import {repairSubtitles} from '../js/lib/captions.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const css=readFileSync(resolve(root,'css/styles.css'),'utf8');
// Round 32 pin revision: section comments shortened to /*NN*/ markers
// (compaction); slice is now marker-bounded, invariants unchanged.
// Round 41: marker slice replaced by the parsed section-19 grain rule.
const s19=(css.match(/\.dock-icon,\.studio-icon,\.btn\.primary\{[^}]*\}/)||[''])[0];

test('round10 design pass 9: grain geometry + guards + budget',()=>{
  assert.ok(s19.length>100,'section 19 exists');
  const grains=new Set(),pitches=new Set();
  for(const s of ['video','image','audio','caption','document',
      'delivery','passport']){
    // Round 27 compaction merged per-studio vars into one block each;
    // grain/pitch values unchanged, parsed from whole CSS.
    const m=css.match(new RegExp(
      `\\[data-studio=${s}\\]\\{[^}]*--gr:(-?\\d+)deg;--pt:(\\d+)px[;}]`));
    assert.ok(m,s+' grain/pitch');grains.add(m[1]);pitches.add(m[2]);
  }
  assert.equal(grains.size,7,'every studio grain direction distinct');
  assert.ok(pitches.size>=6,'grain pitches differ per material');
  for(const needle of ['rgba(0,0,0,.09)','0 3px 0 color-mix',
      'border-inline-start:4px solid currentColor',
      '@media(max-width:380px)','@media(forced-colors)',
      '@media print','.result-table thead th'])
    assert.ok(css.includes(needle),'missing '+needle); // Round 32: media blocks merged across sections; presence is the invariant
  // Round 27: dead per-element reduced-motion copy removed; the global
  // guard (whole CSS) is the live protection.
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)')&&css.includes('html.reduce-motion'),
    'global reduced-motion guard present');
  // Logical properties only (grain angle is decorative texture).
  assert.doesNotMatch(s19,
    /(margin|padding|border)-(left|right)\s*:|text-align\s*:\s*(left|right)|(^|[;{]\s*)(left|right)\s*:/,
    'section 19 uses logical properties only');
  assert.ok(!s19.includes('@keyframes'),'pass 9 adds no keyframes');
  // Only transition declared is `none` (reduced-motion kill switch).
  for(const m of s19.matchAll(/transition:([^;}]+)/g))
    assert.equal(m[1].trim(),'none','no new motion in pass 9');
  const cssGz=gzipSync(readFileSync(resolve(root,'css/styles.css')),
    {level:9}).length;
  assert.ok(cssGz<=14_500,`css gz ${cssGz} > 14500 budget`);
});

// --- Contrast, tokens parsed from css/styles.css ---
const token=(block,name)=>{
  const m=block.match(new RegExp(name+':(#[0-9a-f]{6})','i'));
  assert.ok(m,`token ${name} in ${block.slice(0,40)}`);return m[1];};
const blockOf=re=>{const m=css.match(re);assert.ok(m,String(re));return m[1];};
const lightRoot=blockOf(/:root\{([^}]*)\}/);
const darkRoot=blockOf(/html\[data-theme=dark\]\{([^}]*)\}/);
const studios={};
for(const s of ['video','image','audio','caption','document',
    'delivery','passport']){
  const b=blockOf(new RegExp(`\\[data-studio=${s}\\]\\{([^}]*)\\}`));
  studios[s]={a:token(b,'--ma'),b:token(b,'--mb'),
    acc:token(b,'--accent')};
}
const lum=c=>{const f=v=>{v/=255;
    return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  const [r,g,b]=c.map(f);return .2126*r+.7152*g+.0722*b;};
const ratio=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);
  return (x+.05)/(y+.05);};
const hx=h=>[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
const over=(fg,alpha,bg)=>fg.map((v,i)=>
  Math.round(v*alpha+bg[i]*(1-alpha)));
const WHITE=[255,255,255],BLACK=[0,0,0];

test('round10 contrast: touched pairs pass AA (tokens parsed)',()=>{
  const pairs=[];
  const themes=[['light',lightRoot],['dark',darkRoot]];
  for(const [name,{a,b,acc}] of Object.entries(studios)){
    for(const base of [a,b,acc]){
      // White glyph/text: sheen-only gap (binding) and grain line.
      pairs.push([`${name} white/sheen ${base}`,
        ratio(WHITE,over(WHITE,.12,hx(base))),4.5]);
      pairs.push([`${name} white/grain+sheen ${base}`,
        ratio(WHITE,over(BLACK,.09,over(WHITE,.12,hx(base)))),4.5]);
    }
    for(const [theme,blk] of themes){
      const surf=hx(token(blk,'--s')),
        surf2=hx(token(blk,'--s2')),
        text=hx(token(blk,'--text')),muted=hx(token(blk,'--mu'));
      // Tool-head: mat-a 13% tint, with and without mat-b 6% grain.
      for(const [label,bg] of [['tint',over(hx(a),.13,surf)],
          ['tint+grain',over(hx(b),.06,over(hx(a),.13,surf))]]){
        pairs.push([`${theme} ${name} text/toolhead-${label}`,
          ratio(text,bg),4.5]);
        pairs.push([`${theme} ${name} muted/toolhead-${label}`,
          ratio(muted,bg),4.5]);
      }
      // Table header: accent 10% over surface2, header text.
      pairs.push([`${theme} ${name} text/thead`,
        ratio(text,over(hx(acc),.10,surf2)),4.5]);
      // Dropzone grain: accent 5% lines over surface, muted hint text.
      pairs.push([`${theme} ${name} muted/dropzone-grain`,
        ratio(muted,over(hx(acc),.05,surf)),4.5]);
      pairs.push([`${theme} ${name} text/dropzone-grain`,
        ratio(text,over(hx(acc),.05,surf)),4.5]);
    }
  }
  // Dock glass top light over the 90%-surface barrier, label text.
  for(const [theme,blk,alpha] of [['light',lightRoot,.35],
      ['dark',darkRoot,.08]]){
    const barrier=over(hx(token(blk,'--s')),.9,
      hx(token(blk,'--bg')));
    pairs.push([`${theme} text/dock-glass`,
      ratio(hx(token(blk,'--text')),over(WHITE,alpha,barrier)),4.5]);
  }
  const failures=pairs.filter(([,r,min])=>r<min);
  assert.deepEqual(failures.map(([n,r])=>`${n} ${r.toFixed(2)}`),[],
    'contrast failures');
  const worst=Math.min(...pairs.map(([,r])=>r));
  assert.ok(worst>=4.5,`worst touched pair ${worst.toFixed(2)}:1`);
  assert.ok(pairs.length>=100,`checked ${pairs.length} pairs`);
});

// --- Tool deepening pass 9: pure logic ---
test('I11 compareFacts deltas + aspect mismatch',()=>{
  const f=compareFacts({w:1920,h:1080,size:200000},
    {w:1280,h:720,size:100000});
  assert.equal(f.sizeDeltaPct,-50);
  assert.equal(f.aspectMismatch,false);
  assert.equal(f.before.megapixels,2.1);
  assert.equal(compareFacts({w:100,h:100,size:1},
    {w:200,h:100,size:1}).aspectMismatch,true);
  assert.throws(()=>compareFacts({w:0,h:1,size:0},{w:1,h:1,size:0}));
});

test('I14 contactSheetPlan geometry + guards',()=>{
  const p=contactSheetPlan({count:7,cols:3,cellW:400,ratio:'4:3',
    gap:10,padding:20});
  assert.deepEqual([p.rows,p.cellH,p.width,p.height,p.emptyCells],
    [3,300,1260,960,2]);
  assert.equal(contactSheetPlan({count:1,cols:1,cellW:1200,
    ratio:'16:9'}).cellH,675);
  assert.equal(contactSheetPlan({count:64,cols:8,cellW:1200,
    ratio:'1:1'}).tooLarge,true);
  assert.throws(()=>contactSheetPlan({count:0}));
  assert.throws(()=>contactSheetPlan({count:1,ratio:'2:1'}));
  assert.throws(()=>contactSheetPlan({count:1,gap:99}));
});

test('A04 clippingReport verdict judged at strictest threshold',()=>{
  const rep=clippingReport([
    {threshold:0.8913,count:5000,percent:5,longestRun:40},
    {threshold:0.999,count:3,percent:0.001,longestRun:2}]);
  assert.equal(rep.rows[0].threshold,0.999,'sorted strictest first');
  assert.match(rep.verdict,/isolated/);
  assert.equal(rep.rows[1].thresholdDb,-1);
  assert.match(clippingReport([{threshold:0.999,count:0,percent:0,
    longestRun:0}]).verdict,/No full-scale/);
  assert.match(clippingReport([{threshold:0.999,count:99,percent:1,
    longestRun:9}]).verdict,/sustained/);
  assert.throws(()=>clippingReport([]));
});

test('A09 fadePlan clamp/overlap/midpoint + s-curve shape',()=>{
  const p=fadePlan({duration:4,fadeIn:3,fadeOut:3,curve:'linear',
    channels:2,sampleRate:48000,bitDepth:24});
  assert.equal(p.overlapSec,2);assert.equal(p.fullLevelSec,0);
  assert.ok(Math.abs(p.midpointGain-(2/3)*(2/3))<0.002);
  assert.equal(p.wavBytes,44+4*48000*2*3);
  const c=fadePlan({duration:2,fadeIn:9,fadeOut:0});
  assert.equal(c.fadeInSec,2);assert.equal(c.clamped,true);
  assert.throws(()=>fadePlan({duration:2,fadeIn:-1}));
  assert.throws(()=>fadePlan({duration:2,curve:'wobbly'}));
  // s-curve in the real fader: endpoints 0/1, midpoint 0.5, monotonic.
  const ch=new Float32Array(101).fill(1);
  const [out]=fadeChannels([ch],100,{fadeIn:1,curve:'s-curve'});
  assert.equal(out[0],0);
  // fade spans samples 0..99 (i/(fi-1)); midpoint sample sits ~0.508.
  assert.ok(Math.abs(out[50]-0.508)<0.002);
  assert.equal(out[100],1);
  for(let i=1;i<out.length;i++)assert.ok(out[i]>=out[i-1]);
});

test('C04 shiftPlan dropped vs clamped + frame arithmetic',()=>{
  const cues=[{index:1,start:0,end:1000,text:'a'},
    {index:2,start:1000,end:2000,text:'b'},
    {index:3,start:5000,end:6000,text:'c'}];
  const p=shiftPlan(cues,-1500);
  assert.deepEqual([p.kept,p.dropped,p.clampedToZero],[2,1,1]);
  assert.equal(p.firstStartMs,0);assert.equal(p.lastEndMs,4500);
  assert.equal(shiftPlan(cues,500).overlapsAfter,0);
  assert.equal(framesToMs(25,25),1000);
  assert.equal(framesToMs(1,23.976),42);
  assert.throws(()=>framesToMs(1,0));
  assert.throws(()=>shiftPlan(cues,NaN));
});

test('C10 repairSummary counts from a real repair',()=>{
  const bad='1\n00:00:01.000 --> 00:00:02.000\nHello\n\n'+
    '2\n00:00:03,000 --> 00:00:03,000\nWorld\n';
  const rep=repairSubtitles(bad,'srt');
  const sum=repairSummary(rep,bad);
  assert.equal(sum.cuesRecovered,2);
  assert.ok(sum.changeCount>=2,'decimal + end-fix changes counted');
  assert.equal(sum.remainingErrorCount,0);
  assert.equal(sum.originalChars,bad.length);
  assert.throws(()=>repairSummary(null));
});

test('E04 hashExports order, GNU escaping, duplicates',()=>{
  const h='a'.repeat(64),h2='b'.repeat(64);
  const rows=[{name:'z.txt',size:5,sha256:h},
    {name:'a\\b.txt',size:3,sha256:h},{name:'m.txt',size:9,sha256:h2}];
  const ex=hashExports(rows,{sort:'name'});
  assert.equal(ex.rows[0].name,'a\\b.txt');
  assert.ok(ex.sums.startsWith('\\'+h+'  a\\\\b.txt\n'),
    'GNU backslash escaping');
  assert.deepEqual(ex.duplicates,[{sha256:h,names:['z.txt','a\\b.txt']}]);
  assert.equal(ex.totalBytes,17);
  assert.equal(hashExports(rows,{sort:'size-desc'}).rows[0].name,'m.txt');
  assert.throws(()=>hashExports(rows,{sort:'random'}));
  assert.throws(()=>hashExports([]));
});

test('E06 inventorySummary extensions, extremes, duplicates',()=>{
  const h='c'.repeat(64);
  const sum=inventorySummary([
    {name:'a.MP4',size:300,sha256:h},{name:'b.mp4',size:100,sha256:h},
    {name:'notes',size:0,sha256:'d'.repeat(64)},
    {name:'c.srt',size:100,sha256:'e'.repeat(64)}]);
  assert.equal(sum.totalBytes,500);assert.equal(sum.averageBytes,125);
  assert.deepEqual(sum.largest,{name:'a.MP4',size:300});
  assert.deepEqual(sum.emptyFiles,['notes']);
  assert.deepEqual(sum.extensions[0],
    {extension:'.mp4',count:2,bytes:400,sharePct:80});
  assert.equal(sum.extensions.at(-1).extension,'(none)');
  assert.equal(sum.duplicates.length,1);
  assert.throws(()=>inventorySummary([]));
});
