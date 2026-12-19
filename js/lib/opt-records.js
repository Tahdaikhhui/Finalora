// Image-optimization records: the measured hand-off between Image Studio
// (I01/I05 producers) and the Publishing Passport (reader).
//
// Privacy / honesty rules:
// - A record exists only when the user explicitly clicks "Save
//   optimization record for Passport" after a measured encode. Nothing
//   here runs automatically and nothing leaves this browser.
// - Records carry measured values only (byte counts, output dimensions,
//   format, quality actually used). Savings are computed, never claimed
//   by the producer UI.
// - Matching a record to a Passport asset is conservative: an exact
//   output-name + optimized-size match is preferred, a name-only match
//   is labelled weaker, and ambiguity is reported instead of guessed.
// - Storage failures (quota, private mode, corrupt JSON) return
//   {ok:false,...}; callers must not claim a save that did not happen.
//
// makeOptRecord() returns null on invalid input (it never throws), so
// producers can filter un-recordable results and report the count.

export const OPT_RECORDS_STORAGE_KEY='finalora:opt-records';
export const OPT_RECORDS_MAX=100;
export const OPT_TOOLS=['I01','I05'];
// The fact keys js/passport.js imageOptimizationRecords() reads.
export const OPT_FACT_KEYS=['originalSizeBytes','optimizedSizeBytes',
  'optimizedFormat','optimizedWidth','optimizedHeight','quality','tool'];

const MAX_NAME=300,MAX_DIM=100000;
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const posInt=v=>Number.isSafeInteger(v)&&v>0?v:null;
// Names are display/matching strings only; strip control characters and
// cap length so a hostile stored record cannot bloat the Passport.
function cleanName(v){
  if(typeof v!=='string')return null;
  const s=v.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,MAX_NAME);
  return s||null;
}
// Accept 'jpeg', 'jpg' or a MIME type ('image/jpeg'); store the short
// form the Passport already displays (e.g. 'webp').
function cleanFormat(v){
  if(typeof v!=='string')return null;
  let s=v.trim().toLowerCase();
  if(s.startsWith('image/'))s=s.slice('image/'.length);
  if(s==='jpg')s='jpeg';
  return /^[a-z0-9]{2,10}$/.test(s)?s:null;
}
function cleanQuality(v){
  if(v===null||v===undefined)return null;
  if(typeof v!=='number'||!Number.isFinite(v))return undefined; // invalid
  const q=Math.round(v);
  return q>=1&&q<=100?q:undefined; // invalid
}
function cleanCreatedAt(v){
  const ms=typeof v==='number'?v:(typeof v==='string'?Date.parse(v):NaN);
  return Number.isFinite(ms)&&ms>0&&ms<4102444800000
    ?new Date(ms).toISOString():null; // 1970..2100
}
const genId=()=>'opt-'+Date.now().toString(36)
  +Math.random().toString(36).slice(2,9);

// Validate + sanitize one record into a fresh object. With
// requireIdentity (stored/imported data), a missing/invalid id or
// createdAt drops the record instead of inventing provenance.
function validateRecord(raw,{requireIdentity=false}={}){
  if(!isObj(raw))return null;
  // Hostile keys: a parsed '{"__proto__":...}' record is dropped whole,
  // never merged into anything.
  for(const k of ['__proto__','constructor','prototype'])
    if(Object.hasOwn(raw,k))return null;
  if(raw.v!==undefined&&raw.v!==1)return null;
  if(requireIdentity&&raw.v!==1)return null;
  if(!OPT_TOOLS.includes(raw.tool))return null;
  const originalName=cleanName(raw.originalName);
  const outputName=cleanName(raw.outputName);
  const originalSizeBytes=posInt(raw.originalSizeBytes);
  const optimizedSizeBytes=posInt(raw.optimizedSizeBytes);
  const optimizedFormat=cleanFormat(raw.optimizedFormat);
  const optimizedWidth=posInt(raw.optimizedWidth);
  const optimizedHeight=posInt(raw.optimizedHeight);
  const quality=cleanQuality(raw.quality);
  if(!originalName||!outputName||!originalSizeBytes||!optimizedSizeBytes
    ||!optimizedFormat||!optimizedWidth||!optimizedHeight
    ||optimizedWidth>MAX_DIM||optimizedHeight>MAX_DIM
    ||quality===undefined)return null;
  const id=validId(raw.id)?raw.id:(requireIdentity?null:genId());
  const createdAt=cleanCreatedAt(raw.createdAt)
    ??(requireIdentity?null:new Date().toISOString());
  if(!id||!createdAt)return null;
  return {v:1,id,createdAt,tool:raw.tool,originalName,outputName,
    originalSizeBytes,optimizedSizeBytes,optimizedFormat,
    optimizedWidth,optimizedHeight,quality,
    savingsPct:Math.round((1-optimizedSizeBytes/originalSizeBytes)*1000)/10};
}

// Build a record from measured producer values. Returns null when any
// measured value is missing/invalid (e.g. a zero-byte original) — the
// caller reports that instead of recording a guess.
export function makeOptRecord(input){
  return validateRecord(input);
}

// Re-validate untrusted data (storage, merges) into fresh records:
// invalid/hostile entries dropped, duplicate ids keep the newest,
// sorted newest-first, capped at OPT_RECORDS_MAX.
export function normalizeOptRecords(raw){
  if(!Array.isArray(raw))return [];
  const valid=raw.map(r=>validateRecord(r,{requireIdentity:true}))
    .filter(Boolean);
  valid.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
  const seen=new Set(),out=[];
  for(const r of valid){
    if(seen.has(r.id))continue;
    seen.add(r.id);out.push(r);
    if(out.length>=OPT_RECORDS_MAX)break;
  }
  return out;
}

// Merge two record lists; on an id conflict the incoming record wins.
// Result is normalized (newest-first, capped).
export function mergeOptRecords(existing,incoming){
  const inc=normalizeOptRecords(incoming);
  const incIds=new Set(inc.map(r=>r.id));
  const kept=normalizeOptRecords(existing).filter(r=>!incIds.has(r.id));
  return normalizeOptRecords([...inc,...kept]);
}

// Honest matching against one Passport asset {name,sizeBytes}.
// Returns {record,match:'exact'|'name-only'}, {record:null,
// match:'ambiguous',candidateCount} when several records could match
// (never guessed), or null when nothing matches. Name comparison is
// exact and case-sensitive, like the filenames themselves.
export function matchOptRecord(records,{name,sizeBytes}={}){
  const target=cleanName(name);
  if(!target)return null;
  const list=normalizeOptRecords(records);
  const byName=list.filter(r=>r.outputName===target);
  if(!byName.length)return null;
  const size=posInt(sizeBytes);
  const exact=size?byName.filter(r=>r.optimizedSizeBytes===size):[];
  if(exact.length===1)return {record:exact[0],match:'exact'};
  if(exact.length>1)
    return {record:null,match:'ambiguous',candidateCount:exact.length};
  if(byName.length===1)return {record:byName[0],match:'name-only'};
  return {record:null,match:'ambiguous',candidateCount:byName.length};
}

// Only the fact keys the Passport reads. Quality is omitted when it was
// not applicable (PNG) rather than recorded as a number. Invalid record
// -> {} (nothing to write).
export function optRecordToFacts(record){
  const r=validateRecord(record,{requireIdentity:true})
    ??validateRecord(record);
  if(!r)return {};
  const facts={originalSizeBytes:r.originalSizeBytes,
    optimizedSizeBytes:r.optimizedSizeBytes,
    optimizedFormat:r.optimizedFormat,
    optimizedWidth:r.optimizedWidth,
    optimizedHeight:r.optimizedHeight,tool:r.tool};
  if(r.quality!==null)facts.quality=r.quality;
  return facts;
}

// ---- Storage (localStorage, explicit user action only) ----
// Every helper accepts an optional storage stub ({getItem,setItem,
// removeItem}) or {storage} for tests; by default it uses
// globalThis.localStorage, guarded because merely touching it can throw
// in some private/blocked contexts.
function resolveStorage(arg){
  if(arg===null)return null; // explicit "no storage" (tests)
  if(arg&&typeof arg.getItem==='function'
    &&typeof arg.setItem==='function')return arg;
  if(arg&&typeof arg==='object'&&'storage' in arg)return arg.storage??null;
  try{return globalThis.localStorage??null;}catch{return null;}
}
const fail=(error,extra={})=>({ok:false,records:[],error,...extra});

export function loadOptRecords(storageArg){
  const storage=resolveStorage(storageArg);
  if(!storage||typeof storage.getItem!=='function')
    return fail('Browser storage is unavailable in this context.');
  let raw;
  try{raw=storage.getItem(OPT_RECORDS_STORAGE_KEY);}
  catch(e){return fail('Stored optimization records could not be read: '
    +(e?.message||e));}
  if(raw===null||raw===undefined||raw==='')return {ok:true,records:[]};
  let parsed;
  try{parsed=JSON.parse(raw);}
  catch{return fail('Stored optimization records are corrupted '
    +'(not valid JSON) and were not used.');}
  if(!Array.isArray(parsed))
    return fail('Stored optimization records have an unexpected shape '
      +'and were not used.');
  return {ok:true,records:normalizeOptRecords(parsed)};
}

export function saveOptRecords(records,storageArg){
  const storage=resolveStorage(storageArg);
  if(!storage||typeof storage.setItem!=='function')
    return fail('Browser storage is unavailable in this context.');
  const normalized=normalizeOptRecords(records);
  try{storage.setItem(OPT_RECORDS_STORAGE_KEY,JSON.stringify(normalized));}
  catch(e){return fail('Optimization records could not be saved '
    +'(storage full or blocked): '+(e?.message||e));}
  return {ok:true,records:normalized};
}

// Load + merge + save. If existing records cannot be read (corrupt or
// blocked) nothing is overwritten — the failure is reported instead.
// `added` counts incoming records actually present after the cap.
export function addOptRecords(newOnes,storageArg){
  const incoming=normalizeOptRecords(
    (Array.isArray(newOnes)?newOnes:[newOnes])
      .map(r=>validateRecord(r)).filter(Boolean));
  if(!incoming.length)
    return fail('No valid measured optimization record to save.',{added:0});
  const loaded=loadOptRecords(storageArg);
  if(!loaded.ok)return {...loaded,added:0};
  const beforeIds=new Set(loaded.records.map(r=>r.id));
  const merged=mergeOptRecords(loaded.records,incoming);
  const saved=saveOptRecords(merged,storageArg);
  if(!saved.ok)return {...saved,added:0};
  const added=saved.records.filter(r=>!beforeIds.has(r.id)
    &&incoming.some(i=>i.id===r.id)).length;
  return {ok:true,records:saved.records,added};
}

export function clearOptRecords(storageArg){
  const storage=resolveStorage(storageArg);
  if(!storage||typeof storage.removeItem!=='function')
    return fail('Browser storage is unavailable in this context.');
  try{storage.removeItem(OPT_RECORDS_STORAGE_KEY);}
  catch(e){return fail('Stored optimization records could not be '
    +'cleared: '+(e?.message||e));}
  return {ok:true,records:[]};
}
