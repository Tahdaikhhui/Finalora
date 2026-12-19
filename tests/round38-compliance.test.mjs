// Round 38 (worker D): master-directive compliance sweep guards.
// - COMPLIANCE.md summary counts must match its own row statuses.
// - MASTER-REQUIREMENTS-SWEEP.md must disposition every Partial row
//   (at least the 8 pre-Round-38 partials).
// - No fake/demo markers in shipped js/html. Documented exclusions:
//   input placeholder attributes/keys and {placeholder} interpolation
//   terminology, honesty negations ("never a fake ..."), and comments
//   discussing the words are legitimate and not matched below; vendor/
//   (third-party library code) and tests/docs are out of scope.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');

function complianceRows(){
  const rows=[];
  for(const line of read('docs/COMPLIANCE.md').split('\n')){
    if(!line.startsWith('|'))continue;
    const cells=line.split('|').map(c=>c.trim());
    // cells: ['', requirement, status, evidence, '']
    const m=cells[2]?.match(/^(Done|Partial|Missing)\b/);
    if(m)rows.push({name:cells[1],status:m[1]});
  }
  return rows;
}

test('round38 compliance: summary counts match row statuses',()=>{
  const rows=complianceRows();
  const counts={Done:0,Partial:0,Missing:0};
  for(const r of rows)counts[r.status]++;
  const summary=read('docs/COMPLIANCE.md').match(
    /(\d+) requirements checked — (\d+) Done, (\d+) Partial, (\d+) Missing/);
  assert.ok(summary,'summary line present');
  const [,total,done,partial,missing]=summary.map(Number);
  assert.equal(rows.length,total,'row count equals summary total');
  assert.equal(counts.Done,done,'Done count');
  assert.equal(counts.Partial,partial,'Partial count');
  assert.equal(counts.Missing,missing,'Missing count');
  assert.equal(done+partial+missing,total,'arithmetic');
});

test('round38 sweep: every Partial has a disposition',()=>{
  const sweep=read('docs/MASTER-REQUIREMENTS-SWEEP.md');
  const partials=complianceRows().filter(r=>r.status==='Partial');
  assert.ok(partials.length>=8,'at least the original 8 partials');
  const dispositions=[...sweep.matchAll(/^### Partial \d+ —/gm)];
  // Round 57: Partials 9-11 were stale-copy downgrades closed the
  // same round; their disposition headings remain as history, so
  // headings >= current Partial rows, with the closure recorded.
  assert.ok(dispositions.length>=partials.length,
    'a disposition heading per Partial row (plus closed history)');
  assert.ok(sweep.includes('Round 57 closure'),
    'closed Partial history is explained, not silently dropped');
  for(const section of ['## Method','## Per-section verdicts',
      '## No-fake/demo scan','## Tool-output verification summary',
      '## 3D UI/UX status vs budgets','## V3 ledger honesty note',
      '## Round-39 prioritised closure plan','## Limitations'])
    assert.ok(sweep.includes(section),`sweep has ${section}`);
  assert.ok(sweep.includes('20/100'),'ledger honesty stated');
});

test('round38 no-fake: no demo/mock/lorem/coming-soon/TODO/testimonial in shipped code',()=>{
  const files=['index.html','404.html','sw.js'];
  const walk=dir=>{for(const e of readdirSync(join(root,dir),{withFileTypes:true})){
    if(e.isDirectory())walk(join(dir,e.name));
    else if(e.name.endsWith('.js'))files.push(join(dir,e.name));}};
  walk('js');
  const banned=/\b(TODO|FIXME|lorem|testimonial|demo|mock)\b|coming soon/i;
  for(const f of files){
    const hits=read(f).split('\n')
      .map((l,i)=>[l,i+1]).filter(([l])=>banned.test(l));
    assert.deepEqual(hits,[],`${f} has fake/demo markers: ${JSON.stringify(hits)}`);
  }
});

test('round38 no-fake: "fake" only in honesty negations/testability comments',()=>{
  const files=[];
  const walk=dir=>{for(const e of readdirSync(join(root,dir),{withFileTypes:true})){
    if(e.isDirectory())walk(join(dir,e.name));
    else if(e.name.endsWith('.js'))files.push(join(dir,e.name));}};
  walk('js');files.push('index.html','404.html');
  for(const f of files)for(const [i,line] of read(f).split('\n').entries()){
    if(!/\bfake\b/i.test(line))continue;
    assert.match(line,/never\b[^.]*\bfake\b|no fake|not a fake|fake (window|handle|engines?)/i,
      `${f}:${i+1} unexplained "fake": ${line.trim().slice(0,120)}`);
  }
});
