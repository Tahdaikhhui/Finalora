// Round 57 workstream A: master compliance re-sweep 2.
// Machine-checkable claims verified against code on disk while
// re-auditing docs/COMPLIANCE.md (87 rows, §§11-23) and
// docs/MASTER-REQUIREMENTS-SWEEP.md. Verdict: 79 Done / 8 Partial / (re-sweep found 76/11, same-round re-sync restored)
// 0 Missing — Changelog, Help and Open-source downgraded for stale
// in-app copy (js/lib/i18n-longform.js, coordinator-owned); no
// Round-38 Partial closed. The stale-copy pins below are designed
// to FAIL when the coordinator re-syncs that copy, forcing the
// compliance docs and these pins to be updated together — that
// failure is the signal to restore the rows, not a regression.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {TOOLS,STUDIOS,ROUTES,ZIP_PACKAGE_TOTAL_LIMIT_BYTES}
  from '../js/lib/registry.js';
import {WORKFLOW_PRESETS,CHECK_STATES} from '../js/lib/presets.js';
import {LOCALES,MESSAGES} from '../js/lib/i18n.js';
import {commandCatalog} from '../js/command-center.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');

test('round57: registry 75 tools / 6 studios / gigabyte limits',()=>{
  assert.equal(TOOLS.length,75);
  assert.equal(new Set(TOOLS.map(t=>t.id)).size,75,'unique ids');
  assert.deepEqual(STUDIOS.map(s=>s.id),
    ['video','image','audio','caption','document','delivery']);
  assert.deepEqual(STUDIOS.map(s=>
    TOOLS.filter(t=>t.studio===s.id).length),[12,15,12,12,12,12]);
  assert.equal(ROUTES.length,22);
  // 8 GiB streaming tools and the 2 GiB ZIP pair (docs/LARGE-FILES.md).
  assert.deepEqual(TOOLS.filter(t=>t.limitMB===8192).map(t=>t.id),
    ['D11','E02','E03','E04','E05','E06','E07','E12']);
  assert.deepEqual(TOOLS.filter(t=>t.limitMB===2048).map(t=>t.id),
    ['E01','E08']);
  assert.equal(ZIP_PACKAGE_TOTAL_LIMIT_BYTES,2048*1024*1024);
  // Decode-bound caps stay honest (not raised to streaming class).
  assert.ok(TOOLS.filter(t=>t.studio==='video')
    .every(t=>t.limitMB===500));
  assert.equal(WORKFLOW_PRESETS.length,8);
  assert.deepEqual(CHECK_STATES,['Passed','Warning','Failed',
    'Not tested','Unsupported','Not applicable']);
});

test('round57: catalogue counts cited in COMPLIANCE §23',()=>{
  // Round 64: audio 325->365 (+40 A01/A07), delivery 379->407
  // (+28 E09 provenance), video 377->392 (+15 V01); total
  // 3,498 -> 3,581. COMPLIANCE §23 counts updated in step.
  // Round 67: +10 audio +10 video session-playground keys
  // (audio 367->377, video 393->403; total 3,584->3,604).
  // COMPLIANCE §23 count update owed by coordinator.
  const expected={'js/lib/i18n.js':549,'js/lib/i18n-caption.js':393,
    'js/lib/i18n-audio.js':378,'js/lib/i18n-delivery.js':423,
    'js/lib/i18n-video.js':404,'js/lib/i18n-image.js':392,
    'js/lib/i18n-document.js':369,'js/lib/i18n-passport.js':518,
    'js/lib/i18n-longform.js':242};
  let total=0;
  for(const [file,count] of Object.entries(expected)){
    const keys=[...read(file).matchAll(/^\s*'([A-Za-z][\w.-]*)':/gm)]
      .map(m=>m[1]);
    assert.equal(keys.length,count,`${file} key count`);
    assert.equal(new Set(keys).size,keys.length,`${file} duplicates`);
    total+=keys.length;
  }
  assert.equal(total,3668,'total catalogue keys (was 3,369 at R26; 3,498 at R57)');
  assert.equal(Object.keys(MESSAGES.en).length,549,'shell keys');
  // §23 Partials stay partial: English is the only complete locale.
  assert.deepEqual(Object.keys(LOCALES),['en']);
  assert.equal(LOCALES.en.complete,true);
});

test('round57: compliance arithmetic 79/8/0 of 87',()=>{
  const comp=read('docs/COMPLIANCE.md');
  let done=0,partial=0,missing=0;
  const partialNames=[];
  for(const line of comp.split('\n')){
    if(!line.startsWith('|'))continue;
    const cells=line.split('|').map(s=>s.trim());
    const status=cells.find(c=>/^(Done|Partial|Missing)\b/.test(c));
    if(!status)continue;
    if(status.startsWith('Done'))done++;
    else if(status.startsWith('Partial')){
      partial++;partialNames.push(cells[1]);
    }else missing++;
  }
  assert.equal(done+partial+missing,87,'row count');
  assert.deepEqual([done,partial,missing],[79,8,0]);
  assert.match(comp,/79 Done, 8 Partial, 0 Missing/);
  // The 8 long-standing Partials (3 stale-copy rows re-synced Done).
  for(const name of ['Interactive 3D hero with fallback',
      'Accessibility','§13 Video Lab','§15 Audio Lab',
      '§17 Document Lab','Complete English','Unicode filenames',
      'RTL readiness'])
    assert.ok(partialNames.some(n=>n.startsWith(name)),
      `Partial row present: ${name}`);
  assert.match(read('docs/MASTER-REQUIREMENTS-SWEEP.md'),
    /Round 57 re-sweep/);
});

test('round57: no TODO/lorem/placeholder content in shipped code',()=>{
  const walk=d=>readdirSync(resolve(root,d),{withFileTypes:true})
    .flatMap(e=>e.isDirectory()?walk(join(d,e.name))
      :/\.(js|css|html)$/.test(e.name)?[join(d,e.name)]:[]);
  const shipped=['index.html','404.html','sw.js',
    ...walk('js'),...walk('css')];
  assert.ok(shipped.length>50,'scan is not vacuous');
  for(const file of shipped){
    const src=read(file);
    assert.doesNotMatch(src,/\bTODO\b|\bFIXME\b/i,file);
    assert.doesNotMatch(src,/lorem ipsum/i,file);
    assert.doesNotMatch(src,/coming soon/i,file);
    assert.doesNotMatch(src,/testimonial/i,file);
  }
});

test('round57: command-center lazy split (Round 56) evidence',()=>{
  const app=read('js/app.js');
  assert.match(app,/import\('\.\/command-center\.js'\)/);
  assert.doesNotMatch(app,/^import[^'\n]*command-center/m,
    'never statically imported onto the homepage graph');
  assert.doesNotMatch(app,/function commandCatalog/,
    'catalogue lives in the lazy chunk now');
  const cat=commandCatalog(v=>v);
  assert.equal(cat.length,100);
  assert.equal(cat.filter(i=>i.href?.startsWith('#/tool/')).length,75);
  assert.ok(cat.some(i=>i.key==='create-project'));
  // Homepage JS budget (static graph, per-file gzip-9): measured
  // 49,947 gz at sweep time; budget 54,000 unchanged.
  const seen=new Set(),queue=[resolve(root,'js/app.js')];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8')
      .matchAll(/^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  const files=[...seen].map(f=>relative(root,f));
  assert.ok(!files.includes('js/command-center.js'));
  assert.ok(!files.includes('js/pages-secondary.js'));
  const jsGz=files.reduce((a,f)=>
    a+gzipSync(readFileSync(resolve(root,f)),{level:9}).length,0);
  assert.ok(jsGz<=54_000,`homepage JS gz ${jsGz} > 54000`);
});

test('round57: Phase H features present, roadmap copy current',()=>{
  // Code: caption translation, Web Install, JPEG XL decode-only.
  assert.match(read('js/lib/caption-translate.js'),/Translator/);
  assert.match(read('js/tools/caption.js'),
    /import\('\.\.\/lib\/caption-translate-ui\.js'\)/);
  assert.match(read('js/lib/install.js'),/navigator\.install/);
  assert.match(read('js/pages-secondary.js'),
    /import\('\.\/lib\/install\.js'\)/);
  assert.match(read('js/tools/image-inspect.js'),/sniffJxlSignature/);
  // In-app Roadmap mirrors ROADMAP.md Phases A-H incl. Phase H.
  const longform=read('js/lib/i18n-longform.js');
  assert.match(longform,/Phases A–H/);
  assert.match(longform,/longform\.roadmap\.phaseH\.heading/);
  assert.match(longform,/caption translation/);
  assert.match(longform,/JPEG XL/);
  assert.match(longform,/Web Install/);
  const phases=[...read('ROADMAP.md')
    .matchAll(/^## Phase ([A-Z]) /gm)].map(m=>m[1]);
  assert.deepEqual(phases,['A','B','C','D','E','F','G','H']);
});

test('round57: Partials not closable on current evidence',()=>{
  // No WebGL hero (CSS-3D by design), no vendored WebCodecs engine,
  // no MP3/AAC encoder, no OCR — vendor/ holds PDF libs only.
  const js=readdirSync(resolve(root,'js'),{recursive:true})
    .filter(f=>String(f).endsWith('.js'))
    .map(f=>read(join('js',String(f)))).join('\n');
  assert.doesNotMatch(js,/getContext\(['"]webgl|WebGLRenderingContext/);
  const vendor=readdirSync(resolve(root,'vendor')).join(' ');
  assert.doesNotMatch(vendor,/mediabunny/i);
  assert.match(vendor,/pdf-lib/);
  assert.doesNotMatch(read('js/tools/audio.js'),/lamejs|Mp3Encoder/);
  assert.doesNotMatch(read('js/tools/document.js'),/tesseract/i);
  // CSV BOM slice of the Unicode Partial is done (Round 39); the
  // PDF core-font limit is why the row stays Partial.
  assert.match(read('js/ui.js'),/\\uFEFF/);
  assert.match(read('js/passport.js'),/loudnessLufs/,
    'Passport BS.1770 measurement exists (Help copy lags it)');
});

test('round57: in-app copy currency pins (re-synced same round)',()=>{
  const longform=read('js/lib/i18n-longform.js');
  // Changelog page range matches CHANGELOG.md heading range.
  assert.match(read('CHANGELOG.md'),
    /1\.1\.x — Live through Round 75/ /* Round 76: Round 75 live, Round 76 pending; coordinator syncs CHANGELOG head */);
  assert.match(longform,/Rounds 2–75, now live:/ /* Round 76 */);
  assert.doesNotMatch(longform,/Rounds 2–38 of local work/);
  // Help limits/loudness match registry + Passport code.
  assert.doesNotMatch(longform,/delivery 200 MB unless stated/);
  assert.doesNotMatch(longform,/E01\/E08 ZIPs: 200 MB in total/);
  assert.match(longform,/8 GiB per file/);
  assert.match(longform,/2 GiB in total, ZIP32/);
  assert.doesNotMatch(longform,/Passport loudness is an RMS-based estimate/);
  assert.match(longform,/BS\.1770 integrated LUFS/);
  // Phase H present in guides; Privacy discloses pack downloads.
  assert.match(longform,/on-device Translator/);
  assert.match(longform,/JPEG XL files are signature-checked/);
  assert.match(longform,/language pack may be downloaded by the browser only after you explicitly confirm/);
  // Open-source list names every document on disk.
  const docsOnDisk=[...readdirSync(root).filter(f=>f.endsWith('.md')),
    ...readdirSync(resolve(root,'docs'))
      .filter(f=>f.endsWith('.md')).map(f=>`docs/${f}`)];
  for(const d of docsOnDisk)
    assert.ok(longform.includes(d),`document named in-app: ${d}`);
});
