import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveOverlaps,analyzeCues} from '../js/lib/captions.js';

const cue=(index,start,end,text='x')=>({index,start,end,text});
test('resolveOverlaps trims ends only, text/starts untouched',()=>{
  const input=[cue(1,0,3000,'hello'),cue(2,2000,4000,'world'),cue(3,5000,6000)];
  const r=resolveOverlaps(input);
  assert.equal(r.changes.length,1);
  assert.equal(r.cues[0].end,1960);
  assert.equal(r.cues[0].start,0); assert.equal(r.cues[0].text,'hello');
  assert.equal(input[0].end,3000); // input not mutated
  assert.equal(analyzeCues(r.cues).overlaps.length,0);
});
test('resolveOverlaps leaves too-short trims unresolved, honestly',()=>{
  const r=resolveOverlaps([cue(1,0,5000),cue(2,300,4000)]);
  assert.equal(r.changes.length,0);
  assert.equal(r.unresolved.length,1);
  assert.match(r.unresolved[0].reason,/minimum/);
});
test('resolveOverlaps no-op on clean cues, sorts input',()=>{
  const r=resolveOverlaps([cue(2,2000,3000),cue(1,0,1000)]);
  assert.deepEqual(r.changes,[]); assert.deepEqual(r.unresolved,[]);
  assert.equal(r.cues[0].index,1);
});
