// Design pass 63: .skeleton joins grouped tray (14th member).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const css=readFileSync(new URL('../css/styles.css',import.meta.url),'utf8');
test('design pass 63: skeleton tray + css budget',()=>{
  assert.match(css,/\.skeleton,\.eyebrow/);
  const gz=gzipSync(css,{level:9}).length;
  assert.ok(gz<=13200,`css gz ${gz} > 13200 guard`);
  assert.ok(13200-gz>=300,`css margin ${13200-gz} < 300`);
});
