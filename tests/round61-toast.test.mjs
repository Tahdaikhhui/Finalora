// Round 61: live re-QA v1.1.1 — SW update toast buttons
// wrapped letter-by-letter ("Later" stacked, "Reload now"
// broken) in the narrow pill. Cause: .status is a
// non-wrapping flex row, so the long message squeezed both
// buttons. Fix: dedicated .toast layout — rows wrap, the
// message takes a flexible basis (full row <=400px), and
// buttons never shrink or wrap their labels. Toast also
// sits above the dock via the --ds clearance token.
// CSS budget guard unchanged (13,200 gz).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=read('css/styles.css');
const app=read('js/app.js');
const sw=read('sw.js');

test('update notice uses toast class, no inline layout style',()=>{
  assert.ok(app.includes("class:'status info toast'"));
  assert.ok(!app.includes('position:fixed;left:1rem'));
  // Offline banner had the same squeeze bug on Dismiss.
  assert.equal(app.match(/class:'status info toast'/g).length,2);
});

test('toast wraps rows and clears the dock',()=>{
  assert.match(css,/\.toast\{[^}]*position:fixed/);
  assert.match(css,/\.toast\{[^}]*flex-wrap:wrap/);
  assert.match(css,/\.toast\{[^}]*bottom:var\(--ds\)/);
  assert.match(css,/\.toast\{[^}]*max-width:34rem/);
});

test('toast message flexes, buttons never shrink or wrap',()=>{
  assert.ok(css.includes('.toast>span{flex:1 1 12rem}'));
  assert.ok(css.includes('.toast .btn{flex:none;white-space:nowrap}'));
});

test('toast at 320px: message own row',()=>{
  const block=css.match(/@media\(max-width:400px\)\{[^@]*\}/)?.[0]||'';
  assert.ok(block.includes('.toast>span{flex-basis:100%}'));
  // 320px viewport: 320 - 2*16px insets = 288px toast;
  // buttons nowrap at natural width fit side by side.
});

test('SW bumped for shell change; CSS within 13,200 guard',()=>{
  // Round 66: v49 -> v50 (Round 67 dock scroll-state/playground/honest names).
  assert.ok(sw.includes("const SW_VERSION='v53';"));
  const gz=gzipSync(Buffer.from(css),{level:9}).length;
  assert.ok(gz<=13200,`CSS ${gz} gz exceeds guard`);
});
