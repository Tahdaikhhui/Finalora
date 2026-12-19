// Round 27 worker B: homepage JS compaction.
// Baseline (node zlib gzip-9, static graph of js/app.js): 53,944 gz
// against the 54,000 budget. Target: <= 53,000, behaviour identical,
// budgets not raised.
//
// Structural splits evaluated and NOT taken (see report):
// - Custom-preset CRUD out of lib/presets.js: blocked within ownership
//   — js/tools/delivery.js statically imports the CRUD symbols and
//   js/passport.js namespace-imports allPresets/presetProvenance from
//   lib/presets.js, and neither file is editable here. The inverse
//   (catalogue to registry.js, presets.js lazy) was measured at
//   49,590 gz homepage but pushed the delivery/passport lazy-extra
//   accounting budgets over (56,063 > 55,000; 94,385 > 92,000) with
//   no real route-byte saving, so it was reverted.
// - pages.js secondary renderers / store.js project CRUD: both need a
//   new lazy module outside this round's file ownership, and
//   passport.js statically imports projects/newProject/
//   DELETED_PROJECT_LIMITS from store.js.
// Taken instead: comment consolidation in app.js/ui.js/store.js/
// lib/presets.js (security rationale kept, shortened) and removal of
// provably dead exports (ui.js baseName + h alias, presets.js
// isBuiltinPreset — no caller in js/ or tests/).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as presets from '../js/lib/presets.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;

// Static graph: `import ... from` and `export ... from` both load the
// target eagerly in a browser, so both count; dynamic import() is
// lazy and deliberately not followed. Same method as
// tests/round7-design-i18n.test.mjs.
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const sumGz=files=>files.reduce((a,f)=>a+gz(f),0);

test('round27 compaction: homepage JS <= 53,000 gz, lazy stays lazy',()=>{
  const homeJs=staticGraph('js/app.js');
  const total=sumGz(homeJs);
  assert.ok(total<=53_000,`homepage JS gz ${total} > 53000 Round-27 target`);
  assert.ok(!homeJs.some(f=>f.startsWith('js/tools/')),
    'no tool module on the homepage path');
  for(const lazy of ['js/passport.js','js/pages-longform.js'])
    assert.ok(!homeJs.includes(lazy),lazy+' stays off the homepage graph');
  const homeTotal=sumGz(['index.html','css/styles.css',...homeJs]);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
});

test('round27 compaction: preset catalogue/API unchanged',()=>{
  assert.equal(presets.WORKFLOW_PRESETS.length,8);
  assert.ok(Object.isFrozen(presets.WORKFLOW_PRESETS));
  for(const p of presets.WORKFLOW_PRESETS){
    assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.checks),p.id);
    assert.equal(p.version,presets.PRESET_VERSION,p.id);
    assert.equal(p.custom,false,p.id);
    for(const c of p.checks)assert.ok(c in presets.CHECK_DEFS,`${p.id}:${c}`);
  }
  for(const name of ['CHECK_DEFS','CHECK_STATES','CUSTOM_PRESET_STORAGE_KEY',
    'CUSTOM_PRESET_LIMITS','validatePreset','loadCustomPresets',
    'saveCustomPreset','deleteCustomPreset','allPresets','findPreset',
    'exportCustomPresets','importCustomPresets','presetProvenance'])
    assert.ok(name in presets,`presets.js lost export ${name}`);
  assert.equal(presets.allPresets().length,8);
  assert.equal(presets.findPreset('youtube').id,'youtube');
  // Importers that block the structural split, unchanged:
  assert.ok(read('js/pages.js').includes("from './lib/presets.js'"));
  assert.ok(read('js/passport.js').includes("from './lib/presets.js'"));
  assert.ok(read('js/tools/delivery.js').includes("from '../lib/presets.js'"));
});

test('round27 compaction: dead exports removed',()=>{
  assert.ok(!/export (?:function baseName|const h=)/.test(read('js/ui.js')),
    'ui.js baseName/h were provably dead');
  assert.ok(!('isBuiltinPreset' in presets),
    'presets.js isBuiltinPreset was provably dead');
});
