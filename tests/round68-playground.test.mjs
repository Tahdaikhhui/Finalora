// Round 68: playground extended to image/caption/document/delivery
// + pre-file hint (Round 67 live-QA gap). Memory-only, per-studio.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SESSION_STUDIOS,createSessionFileStore,sessionBanner}
  from '../js/lib/session-file.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const file=(name,size,type)=>({name,size,type,lastModified:1});

test('round68: six studios isolated, others() note-only',()=>{
  assert.deepEqual([...SESSION_STUDIOS],
    ['audio','video','image','caption','document','delivery']);
  const s=createSessionFileStore();
  for(const st of SESSION_STUDIOS)s.set(st,file(st+'.bin',10,''));
  for(const st of SESSION_STUDIOS){
    assert.equal(s.get(st).name,st+'.bin');
    assert.equal(s.others(st).length,5);
    assert.ok(s.others(st).every(e=>e.studio!==st));
  }
  s.clear('image');assert.equal(s.get('image'),null);
  assert.equal(s.get('caption').name,'caption.bin');
});

test('round68: pre-file hint renders only when nothing held',()=>{
  const el=(tag,attrs,...children)=>({tag,attrs,children});
  const copy={hint:'Upload once hint',privacy:'p',use:'Use',
    switch:'Switch',remove:'Remove',
    loaded:(n)=>n,available:(n)=>n,blocked:(n)=>n,otherStudio:(n)=>n};
  const hint=sessionBanner({el,copy,entry:null,otherEntry:null});
  assert.match(JSON.stringify(hint),/Upload once hint/);
  const other=sessionBanner({el,copy,entry:null,
    otherEntry:{name:'x.mp3',size:5}});
  assert.doesNotMatch(JSON.stringify(other),/Upload once hint/);
});

test('round68: every studio wrapper wires session + hint key',()=>{
  const cases=[['js/tools/audio.js','audio'],['js/tools/video.js','video'],
    ['js/tools/image.js','image'],['js/tools/caption.js','caption'],
    ['js/tools/document.js','document'],['js/tools/delivery.js','delivery']];
  for(const [path,studio] of cases){
    const src=read(path);
    assert.match(src,/sessionBanner\(/,path+' banner');
    assert.match(src,/watchToolMount\(/,path+' mount watch');
    assert.match(src,new RegExp(`t\\('${studio}\\.session\\.hint'\\)`),
      path+' hint key literal');
    assert.match(src,new RegExp(`sessionFiles\\.others\\('${studio}'\\)`),
      path+' generic other-studio note');
  }
});

test('round68: seed-only + pair tools honestly gated',()=>{
  assert.match(read('js/tools/image.js'),/I11:lazyTool\([^)]*,true,true\)/);
  assert.match(read('js/tools/caption.js'),/seedOnly/);
  assert.match(read('js/tools/document.js'),/needsPair|blockedPair/);
  assert.match(read('js/tools/delivery.js'),/needsPair|blockedPair/);
});
