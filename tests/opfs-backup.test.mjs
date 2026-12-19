import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opfsSupported, snapshotName, isSnapshotName, sortSnapshots,
  snapshotsToPrune, validateSnapshot, writeSnapshot, readSnapshot,
  listSnapshots, deleteSnapshot, OPFS_MAX_SNAPSHOTS } from '../js/lib/opfs-backup.js';

// Minimal fake OPFS directory handle (same surface the lib uses).
function fakeRoot() {
  const files = new Map();
  const dir = {
    async getFileHandle(name, opts = {}) {
      if (!files.has(name) && !opts.create) throw new Error('NotFoundError');
      if (!files.has(name)) files.set(name, '');
      return {
        kind: 'file', name,
        async createWritable() {
          let buf = '';
          return { async write(s) { buf += s; },
            async close() { files.set(name, buf); },
            async abort() {} };
        },
        async getFile() { const text = files.get(name);
          return { async text() { return text; } }; },
      };
    },
    async *values() { for (const name of files.keys()) yield { kind: 'file', name }; },
    async removeEntry(name) { if (!files.delete(name)) throw new Error('NotFoundError'); },
  };
  return { files, async getDirectoryHandle() { return dir; } };
}
const backup = n => ({ backupVersion: 2, exportedAt: '2026-12-18T00:00:00Z',
  projects: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i })) });

test('opfs detection is honest three-state input', () => {
  assert.equal(opfsSupported({ storage: { getDirectory() {} } }), true);
  assert.equal(opfsSupported({ storage: {} }), false);
  assert.equal(opfsSupported({}), false);
  assert.equal(opfsSupported(null), false);
});
test('snapshot names round-trip and reject foreign names', () => {
  const name = snapshotName(new Date('2026-12-18T21:55:19.123Z'));
  assert.equal(name, 'finalora-backup-2026-12-18T21-55-19-123Z.json');
  assert.equal(isSnapshotName(name), true);
  assert.equal(isSnapshotName('../../etc/passwd'), false);
  assert.equal(isSnapshotName('finalora-backup-x.json'), false);
  assert.equal(isSnapshotName(null), false);
});
test('sort/prune keep newest, drop foreign entries', () => {
  const names = ['finalora-backup-2026-01-01T00-00-00-000Z.json', 'junk.txt',
    'finalora-backup-2026-03-01T00-00-00-000Z.json',
    'finalora-backup-2026-02-01T00-00-00-000Z.json'];
  assert.deepEqual(sortSnapshots(names).map(n => n.slice(16, 23)),
    ['2026-03', '2026-02', '2026-01']);
  assert.equal(snapshotsToPrune(names, 2).length, 1);
  assert.deepEqual(snapshotsToPrune(names, 5), []);
});
test('validateSnapshot caps and shape', () => {
  assert.equal(validateSnapshot(backup(2)).ok, true);
  assert.equal(validateSnapshot(null).ok, false);
  assert.equal(validateSnapshot({}).ok, false);
  assert.equal(validateSnapshot(backup(201)).ok, false);
});
test('write/read/list/delete through fake OPFS, pruning at cap', async () => {
  const root = fakeRoot();
  for (let i = 0; i < OPFS_MAX_SNAPSHOTS + 2; i++) {
    const r = await writeSnapshot(backup(i), root,
      new Date(Date.UTC(2026, 0, 1 + i)));
    assert.equal(r.projectCount, i);
  }
  const listed = await listSnapshots(root);
  assert.equal(listed.length, OPFS_MAX_SNAPSHOTS);
  const data = await readSnapshot(listed[0], root);
  assert.equal(data.projects.length, OPFS_MAX_SNAPSHOTS + 1);
  await deleteSnapshot(listed[0], root);
  assert.equal((await listSnapshots(root)).length, OPFS_MAX_SNAPSHOTS - 1);
  await assert.rejects(() => readSnapshot('../evil.json', root), /Not a Finalora/);
  await assert.rejects(() => writeSnapshot({ nope: 1 }, root), /no projects/);
});
test('corrupted snapshot JSON fails loudly, not silently', async () => {
  const root = fakeRoot();
  const name = snapshotName(new Date('2026-12-18T00:00:00Z'));
  root.files.set(name, '{broken');
  await assert.rejects(() => readSnapshot(name, root), /not valid JSON/);
});
