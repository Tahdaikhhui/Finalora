// OPFS project snapshots (Roadmap Phase C, step 1).
// Origin Private File System is origin-scoped scratch storage: quota is
// browser-managed and EVICTABLE, and clearing site data removes it. A
// snapshot here is a convenience second copy inside the same browser —
// never a substitute for downloading a backup JSON. Every surface that
// offers this must say so.
// The directory handle is injectable so the logic is unit-testable in Node
// with a fake handle; in the browser it comes from navigator.storage.
export const OPFS_DIR = 'finalora-backups';
export const OPFS_MAX_SNAPSHOTS = 5;
// Snapshot size cap (Round 38): 10 MiB, matching the backup-import
// file cap (PASSPORT_LIMITS.importFileMB) — a larger snapshot could
// not be re-imported as a file, and 5 uncapped snapshots could claim
// unbounded evictable OPFS quota. Oversize writes are refused before
// touching OPFS, so existing snapshots/pruning are untouched and the
// caller reports failure, never a false "saved".
export const OPFS_MAX_SNAPSHOT_BYTES = 10 * 1024 * 1024;
export function snapshotSizeCheck(text, cap = OPFS_MAX_SNAPSHOT_BYTES) {
  const bytes = new TextEncoder().encode(String(text ?? '')).length;
  return { ok: bytes <= cap, bytes, cap };
}
const NAME_RE = /^finalora-backup-(\d{4}-\d{2}-\d{2}T[\d-]+Z)\.json$/;

export function opfsSupported(nav = globalThis.navigator) {
  return !!(nav && nav.storage && typeof nav.storage.getDirectory === 'function');
}
export function snapshotName(date = new Date()) {
  return 'finalora-backup-' + date.toISOString().replace(/[:.]/g, '-') + '.json';
}
export function isSnapshotName(name) { return typeof name === 'string' && NAME_RE.test(name); }
// Newest first; only well-formed snapshot names survive (never trust a
// directory listing to contain only our files).
export function sortSnapshots(names) {
  return [...new Set((Array.isArray(names) ? names : []).filter(isSnapshotName))]
    .sort().reverse();
}
export function snapshotsToPrune(names, keep = OPFS_MAX_SNAPSHOTS) {
  const sorted = sortSnapshots(names);
  return sorted.slice(Math.max(0, keep));
}
// A snapshot must look like a Finalora backup before we write or restore it.
// Backup versions 1-3 are understood (v3 adds folders/tags; v1/v2 have
// none). A newer declared version is refused rather than guessed at;
// an absent version (very old/hand-made) is still shape-checked only.
export const OPFS_MAX_BACKUP_VERSION = 3;
export function validateSnapshot(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data))
    return { ok: false, reason: 'Snapshot is not a Finalora backup object.' };
  if ('backupVersion' in data && !(Number.isInteger(data.backupVersion)
      && data.backupVersion >= 1
      && data.backupVersion <= OPFS_MAX_BACKUP_VERSION))
    return { ok: false, reason: 'Snapshot declares backupVersion '
      + String(data.backupVersion).slice(0, 20)
      + ', which this version of Finalora does not understand.' };
  if (!Array.isArray(data.projects))
    return { ok: false, reason: 'Snapshot has no projects list.' };
  if (data.projects.length > 200)
    return { ok: false, reason: 'Snapshot exceeds the 200-project import cap.' };
  return { ok: true, projectCount: data.projects.length,
    backupVersion: Number.isInteger(data.backupVersion)
      ? data.backupVersion : null };
}

async function backupDir(rootHandle) {
  const root = rootHandle || await navigator.storage.getDirectory();
  return root.getDirectoryHandle(OPFS_DIR, { create: true });
}
export async function listSnapshots(rootHandle) {
  const dir = await backupDir(rootHandle);
  const names = [];
  for await (const entry of dir.values()) if (entry.kind === 'file') names.push(entry.name);
  return sortSnapshots(names);
}
// Writes are serialised: two concurrent saves (double-click, two
// callers) could both see the same timestamped name as free and one
// would silently overwrite the other while both report "saved".
let writeChain = Promise.resolve();
export function writeSnapshot(data, rootHandle, date = new Date()) {
  const run = writeChain.then(() => writeSnapshotInner(data, rootHandle, date));
  writeChain = run.catch(() => {}); // a failed write must not jam the queue
  return run;
}
async function writeSnapshotInner(data, rootHandle, date = new Date()) {
  const check = validateSnapshot(data);
  if (!check.ok) throw new Error(check.reason);
  // Serialise before touching OPFS: a circular payload must not leave
  // an empty snapshot file behind to be listed/pruned as if real.
  const text = JSON.stringify(data, null, 2);
  const size = snapshotSizeCheck(text);
  if (!size.ok) throw new Error('Snapshot is '
    + (size.bytes / 1048576).toFixed(1) + ' MB, over the '
    + (size.cap / 1048576) + ' MB snapshot cap; it was not saved and '
    + 'existing snapshots were left untouched. Reduce project/asset '
    + 'records, or download a backup JSON instead.');
  const dir = await backupDir(rootHandle);
  // Snapshot names are millisecond timestamps: two saves in the same
  // millisecond would silently overwrite the first snapshot. Bump the
  // timestamp until the name is free instead.
  let name = snapshotName(date), free = false;
  for (let bump = 0; bump <= 1000; bump++) {
    try { await dir.getFileHandle(name); }
    catch (e) {
      // Only "not found" means the name is free. A permission/quota/
      // transient error treated as absence could overwrite an
      // existing snapshot via the create below.
      if (e?.name === 'NotFoundError' || /not ?found/i.test(e?.message || '')) {
        free = true; break;
      }
      throw e;
    }
    name = snapshotName(new Date(date.getTime() + bump + 1));
  }
  if (!free) throw new Error('Could not find a free snapshot name; nothing was overwritten.');
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  try {
    await writable.write(text);
    await writable.close();
  } catch (e) {
    try { await writable.abort(); } catch {}
    // Remove the empty/partial file so it is never listed as a snapshot
    // or kept by pruning at the expense of a good older one.
    try { await dir.removeEntry(name); } catch {}
    throw e;
  }
  // Prune oldest beyond the cap; pruning failure must not fail the write,
  // but it is reported (pruneError) rather than swallowed, so callers do
  // not claim the cap is enforced when it is not.
  const pruned = [];
  let pruneError = null;
  try {
    // Never prune the snapshot just written: with a clock set back its
    // name sorts oldest, and deleting it would make "saved" a lie.
    const others = (await listSnapshots(rootHandle)).filter(n => n !== name);
    for (const old of snapshotsToPrune(others, OPFS_MAX_SNAPSHOTS - 1)) {
      await dir.removeEntry(old); pruned.push(old);
    }
  } catch (e) { pruneError = (e && e.message) || String(e); }
  return { name, projectCount: check.projectCount, pruned, pruneError };
}
export async function readSnapshot(name, rootHandle) {
  if (!isSnapshotName(name)) throw new Error('Not a Finalora snapshot name.');
  const dir = await backupDir(rootHandle);
  const handle = await dir.getFileHandle(name);
  const file = await handle.getFile();
  // Restore cap (Round 43): mirror the 10 MiB save cap — oversized
  // snapshots refused from declared size before text read/parse.
  const tooBig = bytes => new Error('Snapshot is '
    + (bytes / 1048576).toFixed(1) + ' MB, over the '
    + (OPFS_MAX_SNAPSHOT_BYTES / 1048576) + ' MB snapshot cap; it was '
    + 'not restored and nothing was changed. Restore a downloaded '
    + 'backup JSON instead, or delete this snapshot.');
  if (Number.isFinite(file.size) && file.size > OPFS_MAX_SNAPSHOT_BYTES)
    throw tooBig(file.size);
  const text = await file.text();
  // Declared size may lie: byte-check actual text before parsing.
  const size = snapshotSizeCheck(text);
  if (!size.ok) throw tooBig(size.bytes);
  let data;
  try { data = JSON.parse(text); }
  catch { throw new Error('Snapshot file is not valid JSON (corrupted or evicted mid-write?).'); }
  const check = validateSnapshot(data);
  if (!check.ok) throw new Error(check.reason);
  return data;
}
export async function deleteSnapshot(name, rootHandle) {
  if (!isSnapshotName(name)) throw new Error('Not a Finalora snapshot name.');
  const dir = await backupDir(rootHandle);
  await dir.removeEntry(name);
  return true;
}
