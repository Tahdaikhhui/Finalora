// Round 53 research adoption: ariaNotify() native announcement path with
// live-region fallback, never both (docs/RESEARCH-NEXT-PHASE.md Round-53).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const uiSrc=readFileSync(new URL('../js/ui.js',import.meta.url),'utf8');

test('announce prefers ariaNotify, falls back on absence/throw, never both',()=>{
  const body=uiSrc.slice(uiSrc.indexOf('export function announce'));
  const nativeAt=body.indexOf("typeof document.ariaNotify==='function'");
  const liveAt=body.indexOf("getElementById('route-announcer')");
  assert.ok(nativeAt>-1&&liveAt>-1&&nativeAt<liveAt,'native path checked first');
  assert.match(body,/try\{document\.ariaNotify\(String\(message\)\);return;\}catch/);
});

test('announce behaviour with fake document: native path only',async()=>{
  const calls=[];
  globalThis.document={
    ariaNotify:m=>calls.push(m),
    getElementById:()=>{throw new Error('live region must not be touched');},
    createElement:()=>({setAttribute(){},append(){}}),
    body:{append(){throw new Error('no live region append');}},
  };
  globalThis.requestAnimationFrame=fn=>fn();
  try{
    const {announce}=await import('../js/ui.js?round53a');
    announce('Done');
    assert.deepEqual(calls,['Done']);
  }finally{delete globalThis.document;delete globalThis.requestAnimationFrame;}
});

test('announce behaviour: throwing ariaNotify falls back to live region',async()=>{
  const live={id:'route-announcer',textContent:'stale'};
  globalThis.document={
    ariaNotify:()=>{throw new Error('nope');},
    getElementById:id=>id==='route-announcer'?live:null,
    createElement:()=>({setAttribute(){},append(){}}),
    body:{append(){}},
  };
  globalThis.requestAnimationFrame=fn=>fn();
  try{
    const {announce}=await import('../js/ui.js?round53b');
    announce('Fallback message');
    assert.equal(live.textContent,'Fallback message');
  }finally{delete globalThis.document;delete globalThis.requestAnimationFrame;}
});
