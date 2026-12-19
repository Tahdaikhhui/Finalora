// Round 21 worker A: Image Studio i18n extraction (mirrors the Round 17
// Caption / Round 18 Audio / Round 19 Delivery / Round 20 Video
// slices). The catalogue is lazy (only image.js imports it), English
// is the only complete locale, and every image.* key the tool
// references must exist with exactly the placeholders its call sites
// pass. Exported report bodies, CSV headers, filenames,
// lib/analysis-image.js labels, lib/batch.js labels and the I08
// embedded-structure finding lines remain English — see the scope
// note in js/lib/i18n-image.js; the leftover-string scan below locks
// that boundary so new hard-coded UI copy cannot slip in unnoticed.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCALES,registerMessages,translate,t} from '../js/lib/i18n.js';
import {IMAGE_MESSAGES_EN,registerImageMessages}
  from '../js/lib/i18n-image.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');
// Round 49: image handler bodies split into lazy per-group modules
// (image-encode/geometry/inspect/compose.js); read them with image.js
// so these pins still cover every handler. Assertions unchanged.
const imageSrc=read('js/tools/image.js')
  +['encode','geometry','inspect','compose']
    .map(g=>read(`js/tools/image-${g}.js`)).join('');
const placeholders=s=>[...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]).sort();

// Every t('image.…') call in image.js with its top-level param names
// (balanced-brace scan; nested t() calls are separate matches).
function imageCalls(src){
  const calls=[];
  for(const m of src.matchAll(/\bt\('(image\.[\w.]+)'/g)){
    let i=m.index+m[0].length,params=[];
    const open=/^\s*,\s*(?=\{)/.exec(src.slice(i));
    if(open){
      i+=open[0].length;
      let depth=0,body='',quote=null;
      for(;i<src.length;i++){
        const c=src[i];
        if(quote){body+=c;if(c===quote&&src[i-1]!=='\\')quote=null;continue;}
        if(c==="'"||c==='"'||c==='`'){quote=c;body+=c;continue;}
        if(c==='{')depth++;
        if(c==='}'&&--depth===0)break;
        body+=c;
      }
      // Top-level keys only: split on commas outside nested braces.
      let d=0,part='';
      const parts=[];
      for(const c of body.slice(1)){
        if(c==='{'||c==='('||c==='[')d++;
        if(c==='}'||c===')'||c===']')d--;
        if(c===','&&d===0){parts.push(part);part='';}else part+=c;
      }
      if(part.trim())parts.push(part);
      params=parts.map(p=>p.split(':')[0].trim()).filter(Boolean).sort();
    }
    calls.push({key:m[1],params});
  }
  return calls;
}

test('round21 i18n: image catalogue complete, no orphans, placeholders exact',()=>{
  const calls=imageCalls(imageSrc);
  assert.ok(calls.length>=420,`scan found ${calls.length} t() calls`);
  const referenced=new Set(calls.map(c=>c.key));
  const catalogue=new Set(Object.keys(IMAGE_MESSAGES_EN));
  assert.ok(catalogue.size>=355,`catalogue has ${catalogue.size} keys`);
  assert.deepEqual([...referenced].filter(k=>!catalogue.has(k)),[],
    'keys referenced in image.js but missing from en catalogue');
  assert.deepEqual([...catalogue].filter(k=>!referenced.has(k)),[],
    'orphan catalogue keys never referenced in image.js');
  for(const [key,value] of Object.entries(IMAGE_MESSAGES_EN)){
    assert.match(key,/^image\.[\w.]+$/,key);
    assert.equal(typeof value,'string',key);
    assert.ok(value.trim().length>0,key+' must not be blank');
  }
  // Placeholder sets: every call site passes exactly the placeholders
  // the catalogue string declares — none missing, none extra.
  for(const {key,params} of calls)
    assert.deepEqual(params,placeholders(IMAGE_MESSAGES_EN[key]),
      `${key} call-site params vs catalogue placeholders`);
  // Every I01-I15 tool plus the shared shell contributes keys.
  for(const group of ['common','i01','i02','i03','i04','i05','i06',
      'i07','i08','i09','i10','i11','i12','i13','i14','i15'])
    assert.ok([...catalogue].some(k=>k.startsWith(`image.${group}.`)),
      `no image.${group}.* keys`);
});

test('round21 i18n: rendering, interpolation and fallback never blank',()=>{
  assert.equal(t('image.common.chooseImage'),'Choose an image');
  assert.equal(t('image.common.reset'),'Reset');
  assert.equal(t('image.i13.exportButton'),'Export watermarked image');
  assert.equal(t('image.common.errDecode',{name:'x.bmp'}),
    'Browser could not decode "x.bmp". Supported here: PNG, JPEG, '+
    'WebP, GIF, BMP (AVIF depends on browser).');
  // Number params are locale-grouped; measured strings pass through
  // ungrouped so dimensions keep their exact measured formatting.
  assert.equal(t('image.common.loadedStatus',{count:1000}),
    '1,000 image(s) loaded locally. Nothing was uploaded.');
  assert.equal(t('image.common.dimensions',{width:'1920',height:'1080'}),
    '1920 × 1080');
  assert.equal(t('image.i01.trialStatus',
    {attempt:3,quality:'72',size:'480 KB',target:'500 KB'}),
    'Trial 3: quality 72% → 480 KB (target 500 KB)…');
  assert.equal(t('image.i05.processedStatus',
    {done:4,total:5,before:'10 MB',after:'2 MB',label:'Worker',
     failures:''}),
    'Processed 4 of 5 images: 10 MB → 2 MB. ZIP downloaded '+
    '(store-only archive; duplicate names were numbered). '+
    'Engine: Worker.');
  assert.equal(t('image.i10.coloursOption',{count:8}),'8 colours');
  assert.equal(t('image.i14.sheetPlanLine',
    {cols:3,rows:2,width:'1200',height:'900',mp:'1.1',empty:'',
     tooLarge:''}),
    'Sheet plan: 3×2 grid · 1200 × 900 px · 1.1 MP');
  // Missing locale falls back to English; missing key returns the key;
  // missing param stays visible. Never a blank string, never fake.
  assert.equal(translate('fr','image.common.reset'),'Reset');
  assert.equal(translate('fr','image.no.such.key'),'image.no.such.key');
  assert.equal(t('image.common.loadedStatus',{}),
    '{count} image(s) loaded locally. Nothing was uploaded.');
  assert.deepEqual(Object.keys(LOCALES),['en'],
    'English remains the only complete locale');
});

test('round21 i18n: no leftover hard-coded UI strings in image.js',()=>{
  // Single-quoted multi-word literals left in the tool must be only
  // CSS classes or the documented English exclusions: exported
  // report/record bodies built in image.js (I07 note, I08/I15 tool
  // fields, I10 palette note, I15 limitations, metadataSummary and
  // watermarkPlan notes) and the I08 embedded-structure finding
  // lines / EXIF tag names (metadataSummary classification input and
  // exported report body).
  const allowed=new Set(['btn ghost','btn primary','btn small',
    'status ok','status warn', // Round 36: CSS classes, as btn classes above
    'JPEG XL container signature verified (JXL box); container boxes not parsed in-browser. Decode-only: exports stay JPEG/PNG/WebP.',
    'JPEG XL codestream signature verified (FF 0A); codestream not parsed in-browser. Decode-only: exports stay JPEG/PNG/WebP.',
    'compare-img after',
    'Percentages are share of sampled opaque pixels. Contrast is '+
      'WCAG relative-luminance ratio of the swatch against pure '+
      'black / pure white text.',
    'Inventory of segments/chunks found in the file bytes; GPS '+
      'values are reported as present/absent only, never decoded.',
    'A watermark is not proof of ownership and can be cropped or covered.',
    'Technical guidance checks only; not a platform policy or '+
      'click-appeal judgement.',
    'JPEG structure desynchronised — file may be corrupt',
    'JPEG segment length is invalid — file may be truncated',
    'Quantisation table','Start of frame','Huffman table','Marker FF',
    'GIF header present but file is truncated (under 13 bytes)',
    'Container structure not parsed for this format in-browser.',
    'Finalora I08 Image Metadata Inspector',
    'Finalora I15 Size Estimator',
    'Every size is a real trial encode of this image in this '+
      'browser, measured — not an estimate. JPEG trials composite '+
      'transparency onto white. Other encoders may differ slightly.',
    'EXIF header present but not parseable','Camera make','Camera model',
    'EXIF GPS block: PRESENT (location data embedded)',
    'EXIF present but not parseable',
    'EXIF block present (no basic tags decoded)']);
  const leftovers=[];
  for(const m of imageSrc.matchAll(/'([^'\\\n]{2,})'/g)){
    const v=m[1];
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!v.startsWith('image.')&&!allowed.has(v))leftovers.push(v);
  }
  assert.deepEqual(leftovers,[],
    'hard-coded multi-word strings outside the catalogue/export scope');
  // Template literals: static text around interpolations (filenames,
  // inline styles, canvas fonts) carries no multi-word UI copy beyond
  // the documented I08 finding lines and the I08 text-report title.
  const templateAllowed=new Set([
    'PNG chunk ${type} claims ${len} bytes — beyond end of file '+
      '(truncated or corrupt)',
    'PNG chunk ${type} (${len} bytes)',
    'WebP chunk ${type} claims ${len} bytes — beyond end of file '+
      '(truncated or corrupt)',
    'WebP chunk ${type} (${len} bytes)',
    'GIF header ${dec.decode(buf.slice(0,6))}',
    'Logical screen ${(buf[6]|(buf[7]<<8))} × ${(buf[8]|(buf[9]<<8))}',
    'Metadata report — ${im.file.name}']);
  const templateLeftovers=[];
  for(const m of imageSrc.matchAll(/`([^`]*)`/g)){
    const v=m[1].replace(/\$\{[^}]*\}/g,' ');
    if(/[A-Za-z]{3,} [A-Za-z]{2,}/.test(v)
      &&!templateAllowed.has(m[1]))templateLeftovers.push(m[1]);
  }
  assert.deepEqual(templateLeftovers,[],
    'hard-coded multi-word template text outside the catalogue');
  // Representative extracted UI copy must not reappear as literals.
  for(const needle of ['Choose an image','Decoding locally…',
      'Encode & download','Compress to target size & download',
      'Process all & download ZIP','Batch cancelled. Nothing was saved.',
      'Download simulation sheet (PNG)','Strip metadata & download',
      'Swap before / after','Export watermarked image',
      'Generate & download','Trial encodes complete.',
      'Save optimization record for Passport'])
    assert.ok(!imageSrc.includes(`'${needle}'`),
      `leftover literal: ${needle}`);
  // The catalogue header states the honest scope boundary.
  const catalogueSrc=read('js/lib/i18n-image.js');
  for(const needle of ['NOT covered, still English',
      'lib/analysis-image.js','lib/batch.js','CSV header rows',
      'download filenames','byte-identical',
      'embedded-structure finding lines'])
    assert.ok(catalogueSrc.includes(needle),
      `scope note missing: ${needle}`);
});

test('round21 i18n: registration idempotent, gated and hostile-safe',()=>{
  assert.equal(registerImageMessages(),true);
  assert.equal(registerImageMessages(),true,'identical re-register is a no-op');
  // Conflicting re-registration refused whole; original stays.
  assert.equal(registerMessages('image','en',
    {'image.common.reset':'Hijacked'}),false);
  assert.equal(t('image.common.reset'),'Reset');
  // Complete-locale gate: an unregistered locale cannot register, even
  // with a full-looking catalogue — no fake/partial language.
  assert.equal(registerMessages('image','fr',IMAGE_MESSAGES_EN),false);
  assert.equal(translate('fr','image.common.reset'),'Reset');
  // Hostile shapes refused without touching prototypes or the registry.
  const hostile=JSON.parse('{"image.__proto__":"polluted"}');
  assert.equal(registerMessages('image','en',hostile),false);
  assert.equal(registerMessages('image','en',
    {'image.constructor.x':'polluted'}),false);
  assert.equal(registerMessages('other','en',
    {'image.common.reset':'wrong namespace'}),false);
  assert.equal(registerMessages('__proto__','en',
    {'__proto__.x':'polluted'}),false);
  assert.equal(registerMessages('image','en',null),false);
  assert.equal(registerMessages('image','en',[]),false);
  assert.equal(registerMessages('image','en',{}),false);
  assert.equal(registerMessages('image','en',
    {'image.x.y':''}),false,'blank message refused');
  assert.equal(registerMessages('image','en',
    {'image.x.y':42}),false,'non-string message refused');
  assert.equal(registerMessages('image','en',
    {'image.x.y':{one:'one'}}),false,'plural without other refused');
  assert.equal({}.polluted,undefined);
  assert.equal(Object.prototype.polluted,undefined);
  assert.equal(t('image.common.reset'),'Reset','registry intact');
  // A fresh namespace registers once, plurals included; a second,
  // different catalogue for it is refused.
  assert.equal(registerMessages('round21probe','en',{
    'round21probe.items':{one:'{count} item',other:'{count} items'},
  }),true);
  assert.equal(translate('en','round21probe.items',{count:1}),'1 item');
  assert.equal(translate('en','round21probe.items',{count:3}),'3 items');
  assert.equal(registerMessages('round21probe','en',{
    'round21probe.items':{one:'{count} thing',other:'{count} things'},
  }),false);
  assert.equal(translate('en','round21probe.items',{count:3}),'3 items');
});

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
const gz=f=>gzipSync(readFileSync(resolve(root,f))).length;

test('round21 i18n: catalogue is lazy — zero homepage cost, budgets hold',()=>{
  const homeJs=staticGraph('js/app.js');
  assert.ok(!homeJs.includes('js/lib/i18n-image.js'),
    'image catalogue must not be on the homepage graph');
  assert.ok(!homeJs.includes('js/tools/image.js'),
    'image tool stays lazy');
  const imageGraph=staticGraph('js/tools/image.js');
  assert.ok(imageGraph.includes('js/lib/i18n-image.js'),
    'image studio loads its catalogue');
  // Only image.js imports the catalogue anywhere under js/.
  const importers=[];
  const walk=dir=>{
    for(const e of readdirSync(resolve(root,dir),{withFileTypes:true})){
      const rel=`${dir}/${e.name}`;
      if(e.isDirectory())walk(rel);
      else if(e.name.endsWith('.js')
        &&/(?:from|import)\s+'[^']*i18n-image\.js'/.test(read(rel)))
        importers.push(rel);
    }
  };
  walk('js');
  assert.deepEqual(importers,['js/tools/image.js']);
  // Not precached (like caption/audio/delivery/video catalogues):
  // runtime-cached after first use, so no SW precache listing is
  // needed for this module.
  assert.ok(!read('sw.js').includes('i18n-image'),
    'image catalogue stays out of the SW precache, like the others');
  const homeTotal=gz('index.html')+gz('css/styles.css')
    +homeJs.reduce((a,f)=>a+gz(f),0);
  assert.ok(homeTotal<=72_000,`homepage gz ${homeTotal} > 72000 budget`);
  assert.ok(homeJs.reduce((a,f)=>a+gz(f),0)<=54_000,
    'homepage JS gz over 54000 budget');
});
