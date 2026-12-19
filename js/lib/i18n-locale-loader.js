// Per-locale lazy catalogue loader (Round 26).
//
// Why this module exists: the English shell catalogue is inline in
// lib/i18n.js on the homepage graph. A second complete locale's shell
// (503 keys) inline would add an estimated 7-10 KB gzip to EVERY
// visitor and break the homepage budgets (docs/I18N-BN-READINESS.md
// section 7). So a future locale's catalogues live in per-locale
// modules -- lib/i18n-shell-<code>.js for the shell,
// lib/i18n-<namespace>-<code>.js for studios/Passport/long-form --
// and are dynamically imported only when that locale is selected or
// persisted. This loader itself is likewise dynamically imported by
// app.js only for a non-English locale, so English visitors download
// none of it. The service worker runtime-caches these .js modules
// after first use; they are never precached for English users.
//
// Catalogue module contract: export `messages` (or a default export)
// holding the complete catalogue object. A namespace module must
// register its English catalogue first (gate order in
// registerMessages): normally by statically importing the English
// catalogue module, which registers on import; alternatively it may
// also export `englishMessages`, which this loader registers first.
// The shell needs no English step: the inline English shell in
// i18n.js is the completeness reference.
//
// Failure contract: ensureLocaleCatalogues never throws and never
// leaves a partially applied catalogue. Registration goes through
// registerMessages, which validates the whole catalogue (exact
// English key set, placeholder parity, plural categories, hostile
// keys) before storing anything. On any load/registration failure it
// returns false and the caller falls back to English for the session
// (useEnglishFallback in i18n.js; the persisted preference is kept,
// so the next boot retries). translate() additionally falls back
// requested -> English -> key, so the UI is never blank.
import {registerMessages,isSupportedLocale,DEFAULT_LOCALE}
  from './i18n.js';

// Loader thunks per locale, per namespace. English is empty by
// design: its shell is inline and its namespace catalogues are
// imported by the studio/Passport/long-form modules themselves.
// A future complete locale adds ONE entry here, e.g. code 'xx' with
// a shell thunk dynamically importing the xx shell module plus one
// thunk per namespace module. The thunks keep those module
// specifiers out of the static homepage import graph: nothing is
// fetched until ensureLocaleCatalogues actually calls a thunk.
// No locale is added speculatively -- an entry appears only with a
// real, complete translation and a complete:true registry entry.
export const LOCALE_CATALOGUE_LOADERS=Object.freeze({
  en:Object.freeze({}),
});

// Factory so tests can drive the exact shipped logic with TEST-ONLY
// fixture loaders (no fake locale ships). `loaders` has the same
// shape as LOCALE_CATALOGUE_LOADERS: code -> namespace -> thunk
// returning a promise for the catalogue module.
export function createLocaleCatalogueLoader(loaders){
  // Successful loads are cached per code+namespace: repeat and
  // concurrent ensure calls are idempotent and call each thunk once.
  // Failures are NOT cached, so a transient network failure can be
  // retried by a later ensure call (or the next boot).
  const cache=new Map();

  async function loadOne(code,namespace){
    const thunk=loaders?.[code]?.[namespace];
    if(typeof thunk!=='function')return false;
    let mod;
    try{mod=await thunk();}catch{return false;}
    if(!mod||typeof mod!=='object')return false;
    // English first (gate order) when the module carries it.
    if(mod.englishMessages!==undefined
      &&!registerMessages(namespace,DEFAULT_LOCALE,mod.englishMessages))
      return false;
    const messages=mod.messages??mod.default??mod;
    return registerMessages(namespace,code,messages);
  }

  function ensureOne(code,namespace){
    const id=code+'\0'+namespace;
    if(!cache.has(id)){
      const pending=loadOne(code,namespace)
        .catch(()=>false)
        .then(ok=>{
          if(!ok&&cache.get(id)===pending)cache.delete(id);
          return ok;
        });
      cache.set(id,pending);
    }
    return cache.get(id);
  }

  // Load the shell first, then each requested namespace in order.
  // `namespaces` lists namespaces BEYOND the shell (the shell is
  // always ensured first; listing it again is harmless). Default is
  // shell only, so boot/Settings never download studio catalogues
  // speculatively -- a studio entry point ensures its own namespace
  // when a future locale exists. Returns true only if everything
  // requested loaded and registered; false leaves English fallback
  // intact for the caller (see the failure contract above). A
  // namespace that fails after the shell succeeded does not undo
  // the shell: that namespace simply renders its English catalogue
  // until a retry succeeds, and the caller decides whether to keep
  // the locale or fall back for the session.
  return async function ensureLocaleCatalogues(code,namespaces=[]){
    if(typeof code!=='string')return false;
    const norm=code.trim().toLowerCase().replace('_','-');
    // Exact registered codes, plus regional variants of one
    // ('bn-BD' -> 'bn' once bn is registered). Anything else is
    // refused, never silently treated as English success.
    const resolved=isSupportedLocale(norm)?norm:norm.split('-')[0];
    if(!isSupportedLocale(resolved))return false;
    if(resolved===DEFAULT_LOCALE)return true; // inline; see header
    if(!Array.isArray(namespaces))return false;
    const wanted=['shell',...namespaces.filter(ns=>ns!=='shell')];
    for(const namespace of wanted){
      if(typeof namespace!=='string'
        ||!await ensureOne(resolved,namespace))return false;
    }
    return true;
  };
}

export const ensureLocaleCatalogues=
  createLocaleCatalogueLoader(LOCALE_CATALOGUE_LOADERS);
