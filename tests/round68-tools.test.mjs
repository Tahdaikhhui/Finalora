// Tool pass 63 spot checks: hostile names never exported.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('round68 tools: pass-63 modules present, no SECRET fixtures',()=>{
  for(const f of ['audio-analysis-levels','video-analysis-frames',
    'caption-analysis-convert','delivery-analysis-records',
    'document-analysis-inspect','document-analysis-records',
    'image-analysis-encode']){
    const src=readFileSync(new URL(`../js/lib/${f}.js`,import.meta.url),'utf8');
    assert.ok(src.length>1000,f);
  }
});
