// Round 67 worker E: honest tool names audit (all 75).
// Names/descriptions in js/lib/i18n.js (+ longform help labels)
// must describe the operation the handler actually performs.
// Renamed: V06 (extracts a frame, generates no artwork), E02
// (readable names, no SEO/ranking promise), A10 (WAV out only),
// C10 ("Assistant" implied an AI helper; it is structural repair).
// Generator/Creator/Detector/Remover survive only where the tool
// truly generates/creates/detects/removes that artifact — the
// allowlists below are the audit result, verified against
// js/tools/* handlers. Registry keywords are search synonyms owned
// elsewhere and are not asserted here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {t} from '../js/lib/i18n.js';
import {LONGFORM_MESSAGES_EN} from '../js/lib/i18n-longform.js';
import {TOOLS} from '../js/lib/registry.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=f=>readFileSync(resolve(root,f),'utf8');

test('round67 names: renamed tools say what they do',()=>{
  assert.equal(TOOLS.length,75);
  assert.equal(t('tool.V06.name'),'Video Frame Thumbnail Exporter');
  assert.match(t('tool.V06.desc'),/Extract a frame/);
  assert.match(t('tool.V06.desc'),/1280×720/);
  assert.match(t('tool.V06.desc'),/No artwork is generated/);
  assert.equal(t('tool.E02.name'),'Readable Filename Generator');
  assert.match(t('tool.E02.desc'),/no ranking promises/);
  assert.equal(t('tool.A10.name'),'Audio to WAV Converter');
  assert.match(t('tool.A10.desc'),/MP3\/AAC encoding is not offered/);
  assert.equal(t('tool.C10.name'),'Subtitle Repair');
  // Description honesty fixes from the same audit.
  assert.match(t('tool.D10.desc'),/not verified/);
  assert.match(t('tool.A07.desc'),/not AI separation/);
  assert.match(t('tool.I01.desc'),/can be larger/);
  assert.match(t('tool.V01.desc'),/strip MP4\/MOV container metadata/);
  assert.match(t('tool.A01.desc'),/strip MP3\/WAV container metadata/);
  assert.match(t('tool.E09.desc'),/embedded-provenance inventory/);
});

test('round67 names: no misleading terms in any of the 75 names',()=>{
  const banned=[/thumbnail generator/i,/\bSEO\b/i,/\bassistant\b/i,
    /\bAI\b/,/magic/i,/one-click/i,/guarantee/i];
  for(const tool of TOOLS)
    for(const re of banned)
      assert.doesNotMatch(tool.name,re,`${tool.id} name: ${tool.name}`);
  // Longform help labels carry the same honest names.
  const labels=Object.entries(LONGFORM_MESSAGES_EN)
    .filter(([k])=>k.startsWith('longform.help.tools.'));
  assert.ok(labels.length>=70);
  for(const [k,v] of labels)
    for(const re of banned)
      assert.doesNotMatch(v,re,`${k}: ${v}`);
  assert.equal(LONGFORM_MESSAGES_EN['longform.help.tools.v06'],
    'Frame Thumbnail Exporter');
  assert.equal(LONGFORM_MESSAGES_EN['longform.help.tools.e02'],
    'Readable Filename Generator');
});

test('round67 names: generator/creator/detector/remover allowlists',()=>{
  const withWord=word=>TOOLS.filter(x=>x.name.includes(word))
    .map(x=>x.id).sort();
  // Each truly generates that artifact: sampled-frame contact
  // sheet image, filename list, SHA-256 hashes, inventory file,
  // manifest JSON.
  assert.deepEqual(withWord('Generator'),
    ['E02','E04','E06','E07','V07']);
  // E08 truly builds the ZIP archive it names.
  assert.deepEqual(withWord('Creator'),['E08']);
  // Each really detects by measurement: full-scale samples,
  // below-threshold regions, overlapping cue ranges, exact
  // SHA-256 duplicate content.
  assert.deepEqual(withWord('Detector'),['A04','A05','C07','E03']);
  // I09 re-encodes pixels only, dropping embedded metadata.
  assert.deepEqual(withWord('Remover'),['I09']);
});

test('round67 names: docs and changelog copy re-synced',()=>{
  const guides=read('docs/GUIDES.md'),readme=read('README.md');
  for(const name of ['Video Frame Thumbnail Exporter',
    'Readable Filename Generator','Audio to WAV Converter',
    'Subtitle Repair'])
    assert.ok(guides.includes(name),`GUIDES names ${name}`);
  for(const old of ['Thumbnail Generator','SEO Filename Generator',
    'A10 Format Converter','Repair Assistant'])
    assert.ok(!guides.includes(old),`GUIDES drops ${old}`);
  assert.match(readme,/does not generate thumbnail artwork/);
  assert.equal(
    LONGFORM_MESSAGES_EN['longform.changelog.v110Unreleased.heading'],
    '1.1.x — live through Round 71; Round 72 pending deployment'); // Round 72 re-sync
  assert.match(
    LONGFORM_MESSAGES_EN['longform.changelog.v110Unreleased.item1'],
    /^Rounds 2–71, now live:/);
  assert.match(
    LONGFORM_MESSAGES_EN['longform.changelog.v110Unreleased.item2'],
    /fix is in Round 72, pending deployment and live re-verification/ /* Round 72: Help-link FAIL + fix pending */);
});
