import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TOOLS,STUDIOS,ROUTES,toolsOfStudio,toolById,studioById}
  from '../js/lib/registry.js';
import {videoTools} from '../js/tools/video.js';
import {imageTools} from '../js/tools/image.js';
import {audioTools} from '../js/tools/audio.js';
import {captionTools} from '../js/tools/caption.js';
import {documentTools} from '../js/tools/document.js';
import {deliveryTools} from '../js/tools/delivery.js';

const HANDLERS={video:videoTools,image:imageTools,audio:audioTools,
  caption:captionTools,document:documentTools,delivery:deliveryTools};
const PREFIX={video:'V',image:'I',audio:'A',caption:'C',document:'D',delivery:'E'};

test('registry integrity: 75 unique tools, valid studios, fields, routes',()=>{
  assert.equal(TOOLS.length,75);
  assert.equal(STUDIOS.length,6);
  assert.equal(new Set(TOOLS.map(t=>t.id)).size,75);
  assert.equal(new Set(STUDIOS.map(s=>s.id)).size,6);
  assert.equal(new Set(ROUTES).size,ROUTES.length);
  for(const route of ['','workspace','tools','passport','projects','roadmap'])
    assert.ok(ROUTES.includes(route),route);
  for(const s of STUDIOS){
    assert.ok(s.name&&s.tag&&s.desc&&s.accent,s.id);
    assert.ok(ROUTES.includes('studio/'+s.id),s.id);
    assert.equal(studioById(s.id),s);
  }
  for(const t of TOOLS){
    assert.match(t.id,new RegExp('^'+PREFIX[t.studio]+'\\d{2}$'),t.id);
    assert.ok(studioById(t.studio),t.id);
    assert.ok(t.name.length>3&&t.desc.length>10&&t.formats&&t.keywords,t.id);
    // Round 38/39: streaming hash/inventory tools
    // (docs/LARGE-FILES.md) may declare up to 8192 MiB; E01/E08
    // stream ZIP packaging under a 2048 MiB total guard;
    // decode-bound tools stay <=500.
    const STREAMING=new Set(['D11','E02','E03','E04','E05','E06','E07','E12']);
    const ZIP=new Set(['E01','E08']);
    assert.ok(t.limitMB>0&&t.limitMB<=(STREAMING.has(t.id)?8192
      :ZIP.has(t.id)?2048:500),t.id);
    assert.equal(toolById(t.id),t);
  }
  assert.equal(toolById('ZZ9'),undefined);
});

test('handler integrity: every registry id has exactly one function handler',()=>{
  let total=0;
  for(const s of STUDIOS){
    const expected=toolsOfStudio(s.id).map(t=>t.id).sort();
    const actual=Object.keys(HANDLERS[s.id]).sort();
    assert.deepEqual(actual,expected,`${s.id} handler keys must match registry`);
    for(const id of actual){
      assert.equal(typeof HANDLERS[s.id][id],'function',id);
      total++;
    }
  }
  assert.equal(total,75);
});

test('handler integrity: static scan of tool modules agrees with imports',()=>{
  // Guards against a handler existing only via dynamic tricks, and keeps
  // coverage meaningful if a module later gains browser-only top-level code.
  const files={video:'video',image:'image',audio:'audio',caption:'caption',
    document:'document',delivery:'delivery'};
  for(const s of STUDIOS){
    const src=readFileSync(new URL(`../js/tools/${files[s.id]}.js`,import.meta.url),'utf8');
    const keys=[...src.matchAll(/^([VIACDE]\d{2}):/gm)].map(m=>m[1]).sort();
    assert.deepEqual(keys,toolsOfStudio(s.id).map(t=>t.id).sort(),s.id);
  }
});

test('router contract: passport route passes project id (static scan only)',()=>{
  // pages.js/app.js have top-level DOM access and must not be imported in
  // Node; scan their source instead.
  const app=readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
  assert.match(app,/renderPassport\(root,\s*arg/);
  const pages=readFileSync(new URL('../js/pages.js',import.meta.url),'utf8');
  assert.match(pages,/#\/passport\//);
});
