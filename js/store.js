// Local persistence (IndexedDB projects, localStorage prefs). Storage
// can be cleared — never claim permanence or an unmade save.
let lastWriteOk = true;
// R38: IDB writes fire no storage event; post on BroadcastChannel.
const TAB_ID=Math.random().toString(36).slice(2,10);let ctCh=null;
const ctOpen=()=>{ctCh??=new BroadcastChannel('finalora-data');
  ctCh.unref?.();return ctCh;}; // unref: Node tests only
function notifyCrossTab(){try{
  if(typeof BroadcastChannel!=='undefined')
    ctOpen().postMessage({kind:'projects',tab:TAB_ID});
}catch{}}
export function onCrossTabChange(cb){try{
  if(typeof BroadcastChannel==='undefined'||typeof cb!=='function')return;
  ctOpen().addEventListener('message',e=>{
    if(e.data?.tab!==TAB_ID&&e.data?.kind==='projects')cb('projects');});
}catch{}}
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem('finalora:' + k);
      return v === null ? d : JSON.parse(v);
    } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('finalora:' + k, JSON.stringify(v)); lastWriteOk = true; return true; }
    catch { lastWriteOk = false; return false; } // quota exceeded / private mode / blocked
  },
  remove(k) { try { localStorage.removeItem('finalora:' + k); return true; } catch { return false; } },
};
const strList = (v, cap) => Array.isArray(v)
  ? [...new Set(v.filter(x => typeof x === 'string' && x))].slice(0, cap) : [];

// Cross-tab favorites/recent: LWW register {v:2,add,del}; union-merge
// (tombstone wins ties, newer re-add wins), legacy arrays migrate,
// over-cap evicts to tombstones. Old-format tabs can't delete/clear.
const FAV_OPTS = { cap: 200, tombCap: 500, newestFirst: false };
const RECENT_OPTS = { cap: 60, tombCap: 200, newestFirst: true }; // 12 shown
const regId = v => typeof v === 'string' && v.length > 0 && v.length <= 200;
const regTs = v => typeof v === 'number' && Number.isFinite(v) && v > 0
  && v <= Date.now() + 86400000;
const emptyRegister = () => ({ v: 2, add: Object.create(null), del: Object.create(null) });
const byTsThenId = (a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

export function normalizeRegister(raw, opts = FAV_OPTS) {
  const { cap, tombCap, newestFirst } = opts;
  const adds = Object.create(null), dels = Object.create(null);
  if (Array.isArray(raw)) { // legacy migration; first occurrence = visible order
    const firstIndex = new Map();
    raw.forEach((id, i) => { if (regId(id) && !firstIndex.has(id)) firstIndex.set(id, i); });
    for (const [id, i] of firstIndex)
      adds[id] = newestFirst ? raw.length - i : i + 1;
  } else if (raw && typeof raw === 'object'
      && (raw.v === undefined || raw.v === 2)) {
    // Newer format (v !== 2): not interpreted; leave untouched.
    for (const [map, out] of [[raw.add, adds], [raw.del, dels]]) {
      if (!map || typeof map !== 'object' || Array.isArray(map)) continue;
      for (const [id, ts] of Object.entries(map))
        if (regId(id) && regTs(ts)) out[id] = ts;
    }
  }
  const state = emptyRegister();
  for (const id of new Set([...Object.keys(adds), ...Object.keys(dels)])) {
    if (dels[id] !== undefined && (adds[id] === undefined || dels[id] >= adds[id]))
      state.del[id] = dels[id];
    else state.add[id] = adds[id];
  }
  const alive = Object.entries(state.add).sort(byTsThenId);
  for (const [id, ts] of alive.slice(0, Math.max(0, alive.length - cap))) {
    delete state.add[id];
    state.del[id] = ts;
  }
  const tombs = Object.entries(state.del).sort(byTsThenId);
  for (const [id] of tombs.slice(0, Math.max(0, tombs.length - tombCap)))
    delete state.del[id];
  return state;
}
export function mergeRegisters(a, b, opts = FAV_OPTS) {
  const merged = emptyRegister();
  for (const src of [normalizeRegister(a, opts), normalizeRegister(b, opts)])
    for (const kind of ['add', 'del'])
      for (const [id, ts] of Object.entries(src[kind]))
        merged[kind][id] = Math.max(merged[kind][id] || 0, ts);
  return normalizeRegister(merged, opts);
}
export const normalizeFavoriteState = raw => normalizeRegister(raw, FAV_OPTS);
export const mergeFavoriteStates = (a, b) => mergeRegisters(a, b, FAV_OPTS);
export const favoriteIds = state => Object.entries(
  normalizeRegister(state, FAV_OPTS).add).sort(byTsThenId).map(([id]) => id);

function createRegister(key, opts) {
  let cache = emptyRegister();
  // Known-persisted flag: external clear resets cache; failed write keeps it.
  let persisted = false;
  let lastIssued = 0;
  let blocked = false; // corrupt/future data: session-only, never overwritten
  const badShape = p => !Array.isArray(p)
    && (!(p?.add || p?.del) || (p.v !== undefined && p.v !== 2));
  // Explicit writes flip storageOk on failure; write-backs must not.
  const write = (state, explicit) => {
    if (blocked) { if (explicit) lastWriteOk = false; return false; }
    let ok;
    if (explicit) ok = LS.set(key, state);
    else try { localStorage.setItem('finalora:' + key, JSON.stringify(state)); ok = true; }
      catch { ok = false; }
    persisted = ok || (!explicit && persisted);
    return ok;
  };
  function syncFromStorage() {
    let raw;
    // Throwing read != clear: keep the cache.
    try { raw = localStorage.getItem('finalora:' + key); }
    catch { return cache; }
    if (raw === null) {
      blocked = false;
      if (persisted) { cache = emptyRegister(); persisted = false; } // cleared elsewhere
      return cache;
    }
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch { blocked = true; return cache; } // corrupt: don't overwrite
    if (badShape(parsed)) { blocked = true; return cache; }
    blocked = false;
    cache = mergeRegisters(cache, parsed, opts);
    persisted = true;
    if (JSON.stringify(cache) !== raw) write(cache, false);
    return cache;
  }
  const nextTs = state => (lastIssued = Math.max(Date.now(), lastIssued,
    ...Object.values(state.add), ...Object.values(state.del)) + 1);
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', e => {
      if (e.key === null || (e.key === 'finalora:' + key && e.newValue === null)) {
        cache = emptyRegister(); persisted = false; blocked = false;
        return;
      }
      if (e.key !== 'finalora:' + key) return;
      let parsed;
      try { parsed = JSON.parse(e.newValue); }
      catch { blocked = true; return; }
      if (badShape(parsed)) { blocked = true; return; }
      blocked = false;
      cache = mergeRegisters(cache, parsed, opts);
      persisted = true;
      if (JSON.stringify(cache) !== e.newValue) write(cache, false);
    });
  }
  return {
    ids({ newestFirst = false, limit = Infinity } = {}) {
      const entries = Object.entries(syncFromStorage().add).sort(byTsThenId);
      if (newestFirst) entries.reverse();
      return entries.slice(0, limit).map(([id]) => id);
    },
    has(id) { return regId(id) && id in syncFromStorage().add; },
    toggle(id) {
      if (!regId(id)) return false;
      const state = syncFromStorage(), wasAlive = id in state.add, ts = nextTs(state);
      if (wasAlive) { delete state.add[id]; state.del[id] = ts; }
      else { state.add[id] = ts; delete state.del[id]; }
      cache = normalizeRegister(state, opts); write(cache, true);
      return !wasAlive && id in cache.add; // storageOk reports write failure
    },
    add(id) {
      if (!regId(id)) return;
      const state = syncFromStorage();
      state.add[id] = nextTs(state); delete state.del[id];
      cache = normalizeRegister(state, opts); write(cache, true);
    },
    clear() { // tombstone every known alive id, not just the visible slice
      const state = syncFromStorage(), ts = nextTs(state);
      for (const id of Object.keys(state.add)) state.del[id] = ts;
      state.add = Object.create(null);
      cache = normalizeRegister(state, opts);
      return write(cache, true);
    },
  };}
const favoritesRegister = createRegister('favorites', FAV_OPTS);
const recentRegister = createRegister('recent', RECENT_OPTS);
const SETTINGS_DEFAULTS = { reduceMotion: false };
export const prefs = {
  // false after a failed localStorage write (quota/private mode) — UI must warn, not lie.
  get storageOk() { return lastWriteOk; },
  get theme() { const t = LS.get('theme', 'auto'); return ['auto', 'light', 'dark'].includes(t) ? t : 'auto'; },
  set theme(v) { LS.set('theme', ['auto', 'light', 'dark'].includes(v) ? v : 'auto'); },
  // Old public shape (array/boolean); favorites oldest-first cap 200,
  // recent MRU-first, 12 shown (60 retained for merge honesty).
  get favorites() { return favoritesRegister.ids({ limit: 200 }); },
  toggleFavorite(id) { return favoritesRegister.toggle(id); },
  isFavorite(id) { return favoritesRegister.has(id); },
  clearFavorites() { return favoritesRegister.clear(); },
  get recent() { return recentRegister.ids({ newestFirst: true, limit: 12 }); },
  pushRecent(id) { recentRegister.add(id); },
  clearRecent() { return recentRegister.clear(); },
  get settings() {
    const s = LS.get('settings', {});
    const obj = s && typeof s === 'object' && !Array.isArray(s) ? s : {};
    return { ...SETTINGS_DEFAULTS, reduceMotion: !!obj.reduceMotion };
  },
  set settings(v) {
    const s = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    LS.set('settings', { reduceMotion: !!s.reduceMotion });
  },
  resetSettings() { return LS.set('settings', { ...SETTINGS_DEFAULTS }); },
};

// --- Projects: IndexedDB + localStorage fallback, merged on read.
let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  const promise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable in this browser'));
    const req = indexedDB.open('finalora', 1);
    let blocked = false;
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('projects'))
        req.result.createObjectStore('projects', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      // Late success after onblocked: close, don't leak the connection.
      if (blocked) { db.close(); return; }
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    req.onblocked = () => { blocked = true; reject(new Error('IndexedDB blocked by another tab')); };
  });
  dbPromise = promise;
  // Never cache a rejected open; next call retries.
  promise.catch(() => { if (dbPromise === promise) dbPromise = null; });
  return dbPromise;
}
async function tx(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    let request;
    const t = db.transaction('projects', mode);
    try { request = fn(t.objectStore('projects')); }
    catch (e) { try { t.abort(); } catch {} return reject(e); }
    // Resolve writes only on transaction commit (durability), reads on result.
    t.oncomplete = () => resolve(request ? request.result : undefined);
    t.onabort = () => reject(t.error || new Error('Storage transaction aborted'));
    t.onerror = () => reject(t.error || new Error('Storage transaction failed'));
  });
}
const validProject = p => p && typeof p === 'object' && typeof p.id === 'string' && p.id;
const tombstones = () => strList(LS.get('projects-deleted', []), 500);
function readLsArrayChecked(key) {
  let raw;
  try { raw = localStorage.getItem('finalora:' + key); }
  catch (e) { return { value: [], error: 'localStorage could not be read: ' + (e?.message || e) }; }
  if (raw === null) return { value: [], error: null };
  let parsed;
  try { parsed = JSON.parse(raw); }
  catch { return { value: [], error: `Stored "${key}" data is corrupted (invalid JSON) and was ignored.` }; }
  if (!Array.isArray(parsed))
    return { value: [], error: `Stored "${key}" data has an unexpected shape and was ignored.` };
  return { value: parsed, error: null };
}

// Deleted-project undo trash (Round 16): capped, expiring, records-only;
// removeWithUndo refuses to delete if no undo copy can be kept.
export const DELETED_PROJECT_LIMITS=Object.freeze({maxEntries:10,maxBytes:2e6,retentionDays:7});
const trashSize=e=>JSON.stringify(e).length; // ~bytes; LS quota counts chars
export function normalizeDeletedProjects(raw,now=Date.now(),L=DELETED_PROJECT_LIMITS){
  if(!Array.isArray(raw))return [];
  const byId=new Map(),fin=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
  for(const e of raw){
    if(!e||typeof e!=='object'||!validProject(e.project))continue;
    const deletedAt=fin(e.deletedAt),expiresAt=fin(e.expiresAt);
    if(deletedAt===null||expiresAt===null||expiresAt<=now)continue;
    const prev=byId.get(e.project.id);
    if(!prev||deletedAt>=prev.deletedAt)byId.set(e.project.id,{project:e.project,deletedAt,expiresAt});
  }
  const entries=[...byId.values()].sort((x,y)=>y.deletedAt-x.deletedAt).slice(0,L.maxEntries);
  while(entries.length>1&&trashSize(entries)>L.maxBytes)entries.pop();
  return entries; // single oversize kept here; plan…Trash rejects it
}
export function planDeletedProjectTrash(existing,project,now=Date.now(),L=DELETED_PROJECT_LIMITS){
  if(!validProject(project))return {ok:false,reason:'Project has no valid id.'};
  let snapshot;try{snapshot=JSON.parse(JSON.stringify(project));}
  catch{return {ok:false,reason:'Project could not be copied for undo.'};}
  const entry={project:snapshot,deletedAt:now,expiresAt:now+L.retentionDays*864e5};
  if(trashSize([entry])>L.maxBytes)return {ok:false,entry,
    reason:`Project records exceed the ${L.maxBytes/1e6} MB undo cap; no undo copy can be kept.`};
  const before=normalizeDeletedProjects(existing,now,L).filter(e=>e.project.id!==project.id);
  const entries=normalizeDeletedProjects([entry,...before],now,L);
  // The new entry itself can be the one evicted (an existing oversize
  // entry sorted ahead of it fills the byte cap): reporting ok then
  // deletes the project with no undo copy kept. Refuse instead.
  if(!entries.some(e=>e.project.id===project.id&&e.deletedAt===now))
    return {ok:false,entry,
      reason:'Existing deleted-project records fill the undo storage cap; no undo copy can be kept for this project.'};
  return {ok:true,entry,entries,bytes:trashSize(entries),evicted:before.length-entries.length+1};
}
const readTrash=()=>{const {value,error}=readLsArrayChecked('projects-trash');
  return {entries:error?[]:value,error};};

export const projects = {
  // Null after a complete read, else first {source,message} failure.
  lastListError: null,
  async listWithStatus() {
    const errors = [];
    let idb = [], idbOk = true;
    try { idb = (await tx('readonly', s => s.getAll())) || []; }
    catch (e) {
      idbOk = false;
      errors.push({ source: 'indexeddb',
        message: 'IndexedDB could not be read (' + (e?.message || e)
          + '); showing only the localStorage fallback. IndexedDB projects '
          + 'have not been deleted, but cannot be shown/backed up until it recovers.' });
    }
    const fallback = readLsArrayChecked('projects-fallback');
    if (fallback.error) errors.push({ source: 'localstorage-fallback', message: fallback.error });
    const deleted = readLsArrayChecked('projects-deleted');
    if (deleted.error) errors.push({ source: 'localstorage-tombstones', message: deleted.error });
    const dead = new Set(strList(deleted.value, 500));
    const fallbackProjects = fallback.value.filter(validProject);
    const byId = new Map();
    for (const p of [...fallbackProjects, ...(Array.isArray(idb) ? idb.filter(validProject) : [])]) {
      if (dead.has(p.id)) continue;
      const prev = byId.get(p.id);
      if (!prev || (p.updatedAt || 0) >= (prev.updatedAt || 0)) byId.set(p.id, p);
    }
    const list = [...byId.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    this.lastListError = errors[0] || null;
    return {
      projects: list,
      idbOk,
      degraded: errors.length > 0,
      errors,
      fallbackCount: fallbackProjects.length,
      // 'indexeddb+fallback' = complete read (empty list really is empty);
      // 'fallback-only' = IndexedDB failed, list may be missing projects.
      source: idbOk ? 'indexeddb+fallback' : 'fallback-only',
    };
  },
  async list() { return (await this.listWithStatus()).projects; },
  async get(id) { return (await this.list()).find(p => p.id === id) || null; },
  async save(p) {
    if (!validProject(p)) throw new Error('Cannot save a project without an id.');
    p.updatedAt = Date.now();
    // Re-save resurrects the id. If tombstone clearing fails, list() would
    // hide the saved project forever — fail loudly BEFORE writing.
    const dead = tombstones();
    if (dead.includes(p.id) && !LS.set('projects-deleted', dead.filter(id => id !== p.id)))
      throw new Error('Project could not be saved: browser storage is full or blocked. Export a backup and free space.');
    try {
      await tx('readwrite', s => s.put(p));
      // Drop stale fallback copy; preserve a corrupt one for recovery.
      const fb = readLsArrayChecked('projects-fallback');
      if (!fb.error)
        LS.set('projects-fallback',
          fb.value.filter(validProject).filter(x => x.id !== p.id));
      notifyCrossTab();
      return p;
    } catch (idbErr) {
      const fb = readLsArrayChecked('projects-fallback');
      if (fb.error)
        throw new Error('Project could not be saved: ' + fb.error
          + ' Left untouched for recovery. ('
          + (idbErr?.message || 'IndexedDB failed') + ')');
      const all = fb.value.filter(validProject);
      const i = all.findIndex(x => x.id === p.id);
      i >= 0 ? all[i] = p : all.push(p);
      if (!LS.set('projects-fallback', all))
        throw new Error('Project could not be saved: browser storage is full or blocked. Export a backup and free space. (' + (idbErr?.message || 'IndexedDB failed') + ')');
      notifyCrossTab();
      return p;
    }
  },
  async remove(id) {
    let idbOk = true;
    try { await tx('readwrite', s => s.delete(id)); } catch { idbOk = false; }
    // Preserve corrupt fallback/tombstone data; report unverified.
    const fb = readLsArrayChecked('projects-fallback');
    const fallbackOk = !fb.error && LS.set('projects-fallback',
      fb.value.filter(validProject).filter(p => p.id !== id));
    if (!idbOk || !fallbackOk) { // tombstone stops resurrection on merge
      const dead = readLsArrayChecked('projects-deleted');
      if (!dead.error)
        LS.set('projects-deleted',
          [...new Set([...strList(dead.value, 500), id])].slice(-500));
    }
    if (idbOk) notifyCrossTab();
    // Honest result: a failed fallback write means a copy may resurrect,
    // so callers must not be told the delete fully succeeded.
    return idbOk && fallbackOk;
  },
  deletedList(now=Date.now()){ // newest first; expired pruned, write-back best-effort
    const {entries:raw,error}=readTrash(),entries=normalizeDeletedProjects(raw,now);
    if(!error&&JSON.stringify(entries)!==JSON.stringify(raw))LS.set('projects-trash',entries);
    return {entries,error};
  },
  async removeWithUndo(project,now=Date.now()){ // trash copy first, delete second
    const {entries:raw,error}=readTrash();
    if(error)return {ok:false,stage:'trash-read',
      reason:'Deleted-project data unreadable ('+error+'); undo copy cannot be kept safely.'};
    const plan=planDeletedProjectTrash(raw,project,now);
    if(!plan.ok)return {ok:false,stage:'trash-cap',reason:plan.reason};
    if(!LS.set('projects-trash',plan.entries))return {ok:false,stage:'trash-write',
      reason:'Storage full/blocked; undo copy could not be saved.'};
    let cleanupVerified=false;
    try{cleanupVerified=await this.remove(project.id);}catch{/* reported below */}
    return {ok:true,deletedAt:plan.entry.deletedAt,expiresAt:plan.entry.expiresAt,
      evicted:plan.evicted,cleanupVerified};
  },
  discardDeleted(id){ // false = write failed, entry may still be listed
    const {entries,error}=this.deletedList();
    const ok=!error&&LS.set('projects-trash',entries.filter(e=>e.project.id!==id));
    if(ok)notifyCrossTab();
    return ok;
  },
  async deleteDeletedPermanently(id){
    // Undo copy only: a live project may share this id.
    const ok=this.discardDeleted(id);
    return {ok,cleanupVerified:ok};
  },
};
export function newProject(name, presetId = 'youtube') {
  const clean = String(name ?? '').trim().slice(0, 120);
  return { id: 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
    name: clean || 'Untitled project',
    presetId: typeof presetId === 'string' && presetId ? presetId : 'youtube',
    createdAt: Date.now(), updatedAt: Date.now(),
    assets: [], checks: {}, sources: [], checklist: [], history: [] };
}
export async function storageEstimate() {
  try {
    if (navigator.storage?.estimate) {
      const e = await navigator.storage.estimate();
      return { usage: e.usage || 0, quota: e.quota || 0 };
    }
  } catch {}
  return null;
}
