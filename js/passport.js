// Publishing Passport + local projects.
//
// Integrity rules enforced here:
// - A "Passed" state is produced only by runChecks() evaluating recorded
//   asset facts, and is downgraded to Warning when the facts came from an
//   imported record rather than inspection on this device.
// - Any mutation to assets/checklist/sources/preset/name clears previous
//   check results and export marks, so stale passes are never displayed
//   or exported as current.
// - Imported projects are fully re-validated into fresh objects; imported
//   check states and export marks are discarded, never trusted.
// - Asset display names (Round 19) are labels only: setting/clearing one
//   never changes the original filename, measured facts or SHA-256, and
//   matching (optimization records, duplicates, thumbnail designation,
//   filename check, image format) always uses the original name/hash/id,
//   never the display name. Wherever a display name is shown or exported
//   the original filename is shown with it.
// - Asset order (Round 20) is the project.assets array order itself:
//   drag-reorder / Move up / Move down / sort all rewrite that array,
//   the whole project (array included) is what IndexedDB stores, and
//   every export iterates the array, stamping a derived 1-based
//   `position`. Position is never stored on the asset or trusted on
//   import (normalizeAsset whitelists fields, so an imported position
//   is dropped and re-derived from array order; old backups without
//   one import in their given order). Reorder is id-based, so the
//   thumbnail designation, optimization-record matching and duplicate
//   detection are unaffected by where an asset sits.
// - Saves are verified by reading the project back, because the storage
//   layer (js/store.js) swallows IndexedDB/localStorage failures.
import {el,statusBox,filePicker,validateFiles,dataTable,downloadBlob,downloadText,
  field,selectInput,textInput,formatBytes,progressBar,captureFocus,restoreFocus,announce} from './ui.js';
import {formatLimitMB} from './lib/format.js';
import {aspectRatio,slugifyFilename,sanitizeFilename} from './lib/text.js';
import {createZipBlob} from './lib/zip.js';
import * as presetsModule from './lib/presets.js';
const {WORKFLOW_PRESETS,CHECK_DEFS,CHECK_STATES,PRESET_VERSION}=presetsModule;
import {projects,newProject,storageEstimate,DELETED_PROJECT_LIMITS,onCrossTabChange} from './store.js';
// hash.js/captions.js/audio-math.js are NOT imported here: only
// asset inspection uses them, and it is lazy (Round 45, below).
import {opfsSupported,listSnapshots,writeSnapshot,readSnapshot,deleteSnapshot}
  from './lib/opfs-backup.js';
import {t,getLocale} from './lib/i18n.js';
import './lib/i18n-passport.js'; // lazy catalogue; registers on import
import {loadOptRecords,clearOptRecords,matchOptRecord,optRecordToFacts}
  from './lib/opt-records.js';
// passport.js is lazy-loaded off the homepage, so a static import of the
// organize lib (also lazy via workspace) costs the homepage nothing.
import {backupOrganize,readBackupOrganize,applyImportedOrganize,
  loadOrganize,saveOrganize} from './lib/project-organize.js';
import {createLazyLoader} from './lib/load-module.js';

// Round 44 lazy split: the export builders (manifest/CSV/README/
// HTML/PDF) and pdf-writer.js load only on the first export click,
// not with every Passport route open. createLazyLoader retries
// with backoff and never caches a rejection, so a failed load can
// genuinely be retried by pressing the export button again (the
// failure is surfaced in exportOnce before anything is marked).
// isoOrNull/presetOf/presetVersionOf/thumbnailDetail are exported
// below solely so the builders can share them without duplication.
const loadPassportExports=createLazyLoader(
  ()=>import('./lib/passport-exports.js'));

// Round 45 lazy split: asset inspection + hash/captions/
// audio-math load on the first asset add, not with every
// Passport route open. Same loader contract as above; a failed
// load is recorded per-file by the add handler, nothing added,
// re-picking retries. passportStr/passportFiniteNum/
// passportGenId/passportSanitizeFacts are exported below solely
// so the lazy module shares those helpers.
const loadPassportInspect=createLazyLoader(
  ()=>import('./lib/passport-inspect.js'));

// Backup format version. v2 = projects only. v3 (Round 18) adds the
// validated folders/tags map for the exported projects. v1/v2 files
// still import (no folders/tags in them, stated in the UI); a newer
// version is refused rather than guessed at.
export const BACKUP_VERSION=3;
export function buildBackupPayload(projectList,organizeState,opts={}){
  return {backupVersion:BACKUP_VERSION,
    exportedAt:opts.exportedAt||new Date().toISOString(),
    note:opts.note||'Check states are reset on import; re-run checks after restoring. '
      +'Folders/tags are applied only to the imported projects.',
    projects:Array.isArray(projectList)?projectList:[],
    organize:backupOrganize(organizeState,projectList)};
}

export const PASSPORT_LIMITATIONS=[
  t('passport.limitations.technicalOnly'),
  t('passport.limitations.importedRecords'),
  t('passport.limitations.browserInspection'),
  t('passport.limitations.loudness'),
  t('passport.limitations.pdfPages'),
  t('passport.limitations.thumbnail'),
  t('passport.limitations.assetFilesNotStored'),
  t('passport.limitations.displayNames'),
  t('passport.limitations.assetOrder'),
  t('passport.limitations.browserStorage'),
];
// Round 39 per-kind gating (docs/LARGE-FILES.md): assetFileMB is
// now the hash/inventory admission cap — SHA-256 streams in 1 MiB
// slices, so memory does not grow with file size and 8 GiB is a
// time bound, not a RAM bound. Deep inspection stays decode-bound
// per kind and is skipped (stated on the asset, never guessed)
// above its cap: audio decode 150 MiB, caption parse 10 MiB, PDF
// page count 100 MiB, video/image metadata decode 500 MiB. An
// over-decode-cap asset is still recorded with size + hash; no
// decode-at-gigabyte-scale is claimed.
export const PASSPORT_LIMITS={importFileMB:10,maxImportedProjects:200,maxAssets:1000,
  maxHistory:200,maxChecklist:100,maxSources:500,captionInspectMB:10,audioDecodeMB:150,
  assetFileMB:8192,videoDecodeMB:500,imageDecodeMB:500,
  pdfPageCountMB:100,maxAssetDisplayName:200,thumbnailGuidanceWidth:1280,
  thumbnailGuidanceHeight:720,thumbnailSizeGuidanceMB:2};
// Round 52: one wording for every sources-cap report.
const sourcesLimitNote=dropped=>t('passport.sources.limitReached',
  {max:String(PASSPORT_LIMITS.maxSources),dropped});
// Pure per-kind gate, exported for tests: admission (hash path)
// vs deep-inspection decode for one asset kind + size.
export function passportAssetGate(kind,sizeBytes){
  const MiB=1024*1024,size=Number(sizeBytes);
  const decodeMB={video:PASSPORT_LIMITS.videoDecodeMB,
    image:PASSPORT_LIMITS.imageDecodeMB,
    audio:PASSPORT_LIMITS.audioDecodeMB,
    captions:PASSPORT_LIMITS.captionInspectMB,
    caption:PASSPORT_LIMITS.captionInspectMB,
    document:PASSPORT_LIMITS.pdfPageCountMB}[kind]??null;
  const valid=Number.isFinite(size)&&size>=0;
  return {kind:String(kind||'file'),
    admissionMB:PASSPORT_LIMITS.assetFileMB,
    admitted:valid&&size<=PASSPORT_LIMITS.assetFileMB*MiB,
    decodeMB,decode:valid&&decodeMB!==null&&size<=decodeMB*MiB,
    path:!valid?'invalid-size':decodeMB===null?'hash-only'
      :size<=decodeMB*MiB?'hash+decode'
      :'hash-only-over-decode-cap'};
}

const KINDS=['video','image','audio','caption','captions','document','file'];
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=(v,max=300)=>(typeof v==='string'?v.slice(0,max)
  :(typeof v==='number'&&isFinite(v)?String(v).slice(0,max):''));
const finiteNum=v=>(typeof v==='number'&&isFinite(v)?v:null);
// Label-like fields (project name, source records, checklist, history,
// check detail, fact strings) get the same control/bidi cleaning as
// display names: a hostile import must not smuggle newline header
// injection into README/txt exports, terminal escapes, or bidi visual
// spoofing into the UI. The asset original filename is deliberately NOT
// cleaned here — it is provenance, shown paired with any display label.
const cleanLabel=(v,max=300)=>str(v,max)
  .replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ')
  .replace(/\s+/g,' ').trim();
function msOrNull(v){
  const ms=typeof v==='number'?v:(typeof v==='string'?Date.parse(v):NaN);
  return isFinite(ms)&&ms>0&&ms<4102444800000?ms:null; // 1970..2100
}
export const isoOrNull=v=>{const ms=msOrNull(v);return ms?new Date(ms).toISOString():null;};
const genId=()=>'p-'+Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const validSha=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
// Round 19 §20 asset display name: an optional user label, never a
// rename of the underlying file record. Sanitised on every entry path
// (UI rename, normalize/import/restore, manifest export): non-strings
// (objects/arrays/numbers from a hostile import) become null rather
// than being coerced, control and bidi-override characters that could
// visually spoof the "(original filename: …)" provenance are stripped,
// whitespace is collapsed, and length is capped at
// PASSPORT_LIMITS.maxAssetDisplayName code points (the same 200 cap as
// project names and checklist labels). Empty after cleaning = no
// display name (null), so "cleared" and "never set" are one state.
export function sanitizeDisplayName(v){
  if(typeof v!=='string')return null;
  const cleaned=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\ufeff]/g,' ')
    .replace(/\s+/g,' ').trim();
  const capped=Array.from(cleaned)
    .slice(0,PASSPORT_LIMITS.maxAssetDisplayName).join('').trim();
  return capped||null;
}
// The one way a display name is ever presented: always paired with the
// original filename, so a label can never masquerade as the real file.
// Assets without a display name present as their original filename.
export function assetDisplayLabel(asset){
  const name=typeof asset?.name==='string'&&asset.name?asset.name
    :t('passport.common.unnamedAsset');
  const displayName=sanitizeDisplayName(asset?.displayName);
  return displayName
    ?t('passport.common.displayLabel',{displayName,name}):name;
}
// Built-in presets, plus custom presets when js/lib/presets.js provides
// allPresets() (loadCustomPresets/saveCustomPreset/deleteCustomPreset/
// allPresets). Defensive by design: a missing export, a throw, or corrupt
// custom data falls back to the built-ins so Passport never breaks.
// Custom presets run through the same runChecks() check ids as built-ins.
export function availablePresets(){
  try{
    if(typeof presetsModule.allPresets==='function'){
      const list=presetsModule.allPresets();
      const valid=(Array.isArray(list)?list:[]).filter(x=>x
        &&typeof x.id==='string'&&x.id&&typeof x.name==='string'
        &&Array.isArray(x.checks));
      if(valid.length)return valid;
    }
  }catch{/* custom presets unavailable: built-ins still work */}
  return WORKFLOW_PRESETS;
}
export const presetOf=p=>availablePresets().find(x=>x.id===p?.presetId)||null;
// §19/§22: the guidance version stamped on a check/export is the SELECTED
// preset's own version — a custom preset must not be recorded as if it ran
// under Finalora guidance v1.0, and vice versa.
export const presetVersionOf=preset=>preset?.version||PRESET_VERSION;

function sanitizeFacts(raw){
  const out={};
  if(!isObj(raw))return out;
  for(const [k,v] of Object.entries(raw).slice(0,24)){
    if(!/^[A-Za-z][A-Za-z0-9_]{0,40}$/.test(k))continue;
    if(typeof v==='string')out[k]=cleanLabel(v,500);
    else if(typeof v==='number'&&isFinite(v))out[k]=v;
    else if(typeof v==='boolean'||v===null)out[k]=v;
  }
  return out;
}
// Shared with lazy js/lib/passport-inspect.js only (Round 45);
// aliased so the public surface stays intentional.
export {str as passportStr,finiteNum as passportFiniteNum,
  genId as passportGenId,sanitizeFacts as passportSanitizeFacts};
function normalizeAsset(raw,trust){
  if(!isObj(raw))return null;
  const name=str(raw.name,300).trim();
  if(!name)return null;
  const size=finiteNum(raw.size);
  return {
    // Stable per-asset id (persisted once saved) so the designated
    // thumbnail survives sorting/removal of other assets. Older projects
    // without ids get fresh ones on load; they become stable at next save.
    id:validId(raw.id)?raw.id:genId(),
    name,
    // Label only (see sanitizeDisplayName); a hostile displayName is
    // cleaned/dropped here, the original `name` above is untouched.
    displayName:sanitizeDisplayName(raw.displayName),
    size:size!==null&&size>=0?size:0,
    type:str(raw.type,120)||'unknown',
    kind:KINDS.includes(raw.kind)?(raw.kind==='caption'?'captions':raw.kind):'file',
    addedAt:isoOrNull(raw.addedAt),
    sha256:validSha(raw.sha256)?raw.sha256:null,
    recordSource:trust==='import'?'imported-record'
      :(['device-inspection','imported-record','local-record'].includes(raw.recordSource)
        ?raw.recordSource:'local-record'),
    facts:sanitizeFacts(raw.facts),
  };
}
function normalizeChecks(raw){
  const out={};
  if(!isObj(raw))return out;
  for(const [id,c] of Object.entries(raw)){
    // hasOwn: '__proto__'/'constructor' check ids in a hostile import
    // must not pass via Object.prototype (assigning out['__proto__']
    // would replace the checks object's prototype).
    if(!Object.hasOwn(CHECK_DEFS,id)||!isObj(c)||!CHECK_STATES.includes(c.state))continue;
    out[id]={state:c.state,detail:cleanLabel(c.detail,600),checkedAt:isoOrNull(c.checkedAt),
      guidanceVersion:str(c.guidanceVersion,120)||null,presetId:str(c.presetId,60)||null};
  }
  return out;
}
const EXPORT_KINDS=['manifest','inventory','report','package','summary'];
function normalizeExports(raw){
  const out={};
  if(!isObj(raw))return out;
  for(const k of EXPORT_KINDS){const v=isoOrNull(raw[k+'At']);if(v)out[k+'At']=v;}
  return out;
}
// Rebuild a project from untrusted/corrupt data into a known-safe shape.
// trust:'import' additionally discards check states and export marks.
export function normalizeProject(raw,{trust='local'}={}){
  const warnings=[];
  if(!isObj(raw))return {project:null,warnings:[t('passport.normalize.notObject')]};
  const rawAssets=Array.isArray(raw.assets)?raw.assets:[];
  if(rawAssets.length>PASSPORT_LIMITS.maxAssets)
    warnings.push(t('passport.normalize.assetsTruncated',{max:String(PASSPORT_LIMITS.maxAssets)}));
  const assets=rawAssets.slice(0,PASSPORT_LIMITS.maxAssets)
    .map(a=>normalizeAsset(a,trust)).filter(Boolean);
  const seenAssetIds=new Set();
  for(const a of assets){ // duplicate ids would make designation ambiguous
    if(seenAssetIds.has(a.id))a.id=genId();
    seenAssetIds.add(a.id);
  }
  // Designated thumbnail: kept only while it names an image asset in this
  // project; a dangling/non-image designation is dropped, never guessed.
  let thumbnailAssetId=validId(raw.thumbnailAssetId)?raw.thumbnailAssetId:null;
  if(thumbnailAssetId&&!assets.some(a=>a.id===thumbnailAssetId&&a.kind==='image')){
    warnings.push(t('passport.normalize.thumbnailCleared'));
    thumbnailAssetId=null;
  }
  if(assets.length<Math.min(rawAssets.length,PASSPORT_LIMITS.maxAssets))
    warnings.push(t('passport.normalize.malformedDropped'));
  let checks={},exports_={};
  if(trust==='import'){
    if(isObj(raw.checks)&&Object.keys(raw.checks).length)
      warnings.push(t('passport.normalize.checksReset'));
  }else{
    checks=normalizeChecks(raw.checks);
    exports_=normalizeExports(raw.exports);
  }
  const presetId=str(raw.presetId,60)||'youtube';
  if(!availablePresets().some(p=>p.id===presetId))
    warnings.push(t('passport.normalize.unknownPreset',{presetId}));
  // Round 52: report sources over the cap (was sliced silently).
  const rawSources=Array.isArray(raw.sources)?raw.sources:[];
  if(rawSources.length>PASSPORT_LIMITS.maxSources)
    warnings.push(sourcesLimitNote(
      rawSources.length-PASSPORT_LIMITS.maxSources));
  const createdAt=msOrNull(raw.createdAt);
  const project={
    id:validId(raw.id)?raw.id:genId(),
    name:cleanLabel(raw.name,200)||t('passport.common.untitledProject'),
    presetId,
    presetVersion:str(raw.presetVersion,120)||null,
    createdAt:createdAt??Date.now(),
    updatedAt:msOrNull(raw.updatedAt)??createdAt??Date.now(),
    importedAt:isoOrNull(raw.importedAt),
    metadataDecision:['removed','retained','not-applicable'].includes(raw.metadataDecision)
      ?raw.metadataDecision:'',
    assets,thumbnailAssetId,checks,exports:exports_,
    sources:rawSources.slice(0,PASSPORT_LIMITS.maxSources)
      .filter(isObj).map(s=>({asset:cleanLabel(s.asset,300),origin:cleanLabel(s.origin,500),
        licence:cleanLabel(s.licence,300),attribution:cleanLabel(s.attribution,500),
        recordedAt:isoOrNull(s.recordedAt)}))
      .filter(s=>s.asset||s.origin||s.licence),
    checklist:(Array.isArray(raw.checklist)?raw.checklist:[]).slice(0,PASSPORT_LIMITS.maxChecklist)
      .filter(isObj).map(i=>({label:cleanLabel(i.label,200),done:i.done===true})).filter(i=>i.label),
    history:(Array.isArray(raw.history)?raw.history:[]).filter(isObj)
      .map(h=>({at:isoOrNull(h.at),event:cleanLabel(h.event,300)})).filter(h=>h.event)
      .slice(-PASSPORT_LIMITS.maxHistory),
  };
  return {project,warnings};
}
export function pushHistory(project,event){
  project.history.push({at:new Date().toISOString(),event:cleanLabel(event,300)});
  if(project.history.length>PASSPORT_LIMITS.maxHistory)
    project.history=project.history.slice(-PASSPORT_LIMITS.maxHistory);
}
// Any content mutation makes previous results and exports stale.
export function invalidateChecks(project){project.checks={};project.exports={};}
// Round 19 §20: set/clear one asset's display name (empty/null clears).
// Pure project mutation like the other Passport mutations: only
// asset.displayName changes — original filename, facts, SHA-256, size,
// kind, id and thumbnail designation are never touched — and a real
// change invalidates check results/export marks and writes a history
// entry naming both names, exactly like sort/remove/designate. A no-op
// (same name, or clearing when none is set) changes nothing and keeps
// check results, because nothing about the project changed.
export function renameAssetDisplayName(project,assetId,rawDisplayName){
  const asset=(project?.assets||[]).find(a=>a.id===assetId)||null;
  if(!asset)return {ok:false,changed:false,asset:null,displayName:null,
    previousDisplayName:null,
    error:t('passport.rename.assetGone')};
  if(rawDisplayName!==null&&rawDisplayName!==undefined
      &&typeof rawDisplayName!=='string')
    return {ok:false,changed:false,asset,
      displayName:sanitizeDisplayName(asset.displayName),
      previousDisplayName:sanitizeDisplayName(asset.displayName),
      error:t('passport.rename.mustBeText')};
  const previousDisplayName=sanitizeDisplayName(asset.displayName);
  const displayName=sanitizeDisplayName(rawDisplayName);
  if(displayName===previousDisplayName)
    return {ok:true,changed:false,asset,displayName,previousDisplayName};
  asset.displayName=displayName;
  invalidateChecks(project);
  pushHistory(project,displayName
    ?t('passport.history.displayNameSet',{displayName,name:asset.name})
    :t('passport.history.displayNameCleared',{name:asset.name}));
  return {ok:true,changed:true,asset,displayName,previousDisplayName};
}
// Round 20 §20: move one asset to a new position in the stored order
// (project.assets array order — see header). Pure project mutation like
// rename/sort: a real move invalidates check results/export marks and
// writes a history entry; only array order changes (id, original
// filename, display name, facts, SHA-256 and the id-based thumbnail
// designation are untouched). Hostile-input contract, decided here:
// unknown/non-string asset id, a project without an assets array, or a
// toIndex that is not a finite integer is refused (ok:false, nothing
// changes); a finite integer outside the list is CLAMPED to the nearest
// end, so Move up on the first asset / Move down on the last / dropping
// an asset on itself all land on its current index and are honest
// no-ops (ok:true, changed:false, check results kept, no history).
export function moveAsset(project,assetId,toIndex){
  const assets=Array.isArray(project?.assets)?project.assets:null;
  const fail=error=>({ok:false,changed:false,asset:null,fromIndex:-1,
    toIndex:-1,position:null,total:assets?assets.length:0,error});
  if(!assets)return fail(t('passport.move.noAssetList'));
  if(typeof assetId!=='string'||!assetId)
    return fail(t('passport.move.assetGone'));
  const fromIndex=assets.findIndex(a=>a?.id===assetId);
  if(fromIndex<0)
    return fail(t('passport.move.assetGone'));
  if(typeof toIndex!=='number'||!Number.isInteger(toIndex))
    return fail(t('passport.move.wholeNumber'));
  const asset=assets[fromIndex],total=assets.length;
  const target=Math.min(Math.max(toIndex,0),total-1);
  if(target===fromIndex)
    return {ok:true,changed:false,asset,fromIndex,toIndex:target,
      position:target+1,total};
  assets.splice(fromIndex,1);
  assets.splice(target,0,asset);
  invalidateChecks(project);
  pushHistory(project,t('passport.history.assetMoved',
    {label:assetDisplayLabel(asset),from:fromIndex+1,to:target+1,total}));
  return {ok:true,changed:true,asset,fromIndex,toIndex:target,
    position:target+1,total};
}
export function markExport(project,kinds,at=new Date().toISOString()){
  for(const kind of kinds){
    project.exports[kind+'At']=at;
    const preset=presetOf(project);
    if(preset&&preset.checks.includes(kind)&&Object.keys(project.checks).length){
      project.checks[kind]={state:'Passed',
        detail:t('passport.exportCheck.detail',
          {at:at.slice(0,19).replace('T',' ')}),
        checkedAt:at,guidanceVersion:presetVersionOf(preset),presetId:preset.id};
    }
  }
  pushHistory(project,t('passport.history.exported',{kinds:kinds.join(', ')}));
}
// Deep snapshot for export rollback: markExport mutates checks/exports
// in place, so a shallow {checks:project.checks} snapshot points at
// the mutated objects and "restoring" it undoes nothing.
export function snapshotExportState(project){
  const clone=v=>{try{return JSON.parse(JSON.stringify(v??{}));}
    catch{return {};}};
  return {checks:clone(project.checks),exports:clone(project.exports),
    historyLength:Array.isArray(project.history)?project.history.length:0};
}
export function restoreExportState(project,snapshot){
  project.checks=snapshot.checks;project.exports=snapshot.exports;
  if(Array.isArray(project.history))
    project.history.length=snapshot.historyLength;
}
export function projectWarnings(project){
  const w=[],A=project.assets||[];
  if(!presetOf(project))w.push(t('passport.warnings.unknownPreset',{presetId:project.presetId}));
  const currentPreset=presetOf(project);
  if(project.presetVersion&&currentPreset&&project.presetVersion!==presetVersionOf(currentPreset))
    w.push(t('passport.warnings.presetVersionChanged',
      {recorded:project.presetVersion,current:presetVersionOf(currentPreset)}));
  if(!project.presetVersion)w.push(t('passport.warnings.presetVersionMissing'));
  const imported=A.filter(a=>a.recordSource==='imported-record').length;
  if(imported)w.push(t('passport.warnings.importedRecords',{count:imported}));
  const errors=A.filter(a=>a.facts?.inspectionError).length;
  if(errors)w.push(t('passport.warnings.inspectionErrors',{count:errors}));
  const legacyLoud=A.filter(a=>a.kind==='audio'
    &&finiteNum(a.facts?.loudnessLufs)===null
    &&finiteNum(a.facts?.loudnessEstimateDb)!==null).length;
  if(legacyLoud)w.push(t('passport.warnings.legacyLoudness',{count:legacyLoud}));
  const thumb=designatedThumbnail(project);
  if(thumb&&!(finiteNum(thumb.facts?.width)&&finiteNum(thumb.facts?.height)))
    w.push(t('passport.warnings.thumbnailNoDimensions',{label:assetDisplayLabel(thumb)}));
  const noHash=A.filter(a=>!validSha(a.sha256)).length;
  if(noHash)w.push(t('passport.warnings.noHash',{count:noHash}));
  if(A.length&&!Object.keys(project.checks||{}).length)
    w.push(t('passport.warnings.checksNotRun'));
  return w;
}
export function summarizeChecks(checks){
  const counts={};for(const s of CHECK_STATES)counts[s]=0;
  for(const c of Object.values(checks||{}))
    if(c&&typeof c==='object'&&Object.hasOwn(counts,c.state))counts[c.state]++;
  return {total:Object.keys(checks||{}).length,counts};
}


// ---- Round 16 §19: thumbnail designation/inspection, BS.1770 loudness
// fact shaping, PDF page-count fact shaping. Pure helpers (unit-tested);
// browser inspection below feeds them measured values only.
// Format is reported honestly from the recorded MIME type and/or filename
// extension — the bytes are not sniffed here, so a mismatch is flagged
// rather than resolved by guessing.
const IMAGE_FORMATS={png:'PNG',jpg:'JPEG',jpeg:'JPEG',webp:'WebP',gif:'GIF',
  bmp:'BMP',avif:'AVIF',svg:'SVG',tif:'TIFF',tiff:'TIFF'};
export function imageFormatOf(asset){
  const type=typeof asset?.type==='string'?asset.type.toLowerCase():'';
  const ext=(String(asset?.name||'').match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'';
  const fromType=type.startsWith('image/')
    ?(IMAGE_FORMATS[type.slice(6).split(';')[0].replace('svg+xml','svg')]
      ||type.slice(6).split(';')[0].toUpperCase()):null;
  const fromExt=Object.hasOwn(IMAGE_FORMATS,ext)?IMAGE_FORMATS[ext]:null;
  if(fromType&&fromExt)return {format:fromType,
    formatSource:fromType===fromExt?t('passport.thumbnail.formatAgree')
      :t('passport.thumbnail.formatMismatch',{fromType,fromExt}),
    formatMismatch:fromType!==fromExt};
  if(fromType)return {format:fromType,formatSource:t('passport.thumbnail.formatFromType'),
    formatMismatch:false};
  if(fromExt)return {format:fromExt,
    formatSource:t('passport.thumbnail.formatFromExt'),
    formatMismatch:false};
  return {format:null,formatSource:t('passport.thumbnail.formatUnknown'),
    formatMismatch:false};
}
export function designatedThumbnail(project){
  if(!project?.thumbnailAssetId)return null;
  return (project.assets||[]).find(a=>a.id===project.thumbnailAssetId
    &&a.kind==='image')||null;
}
// Measured thumbnail facts + guidance verdicts. Guidance (1280×720, ≤2 MB)
// is labelled guidance, not platform policy; visual quality/click appeal
// are never judged. Without a designation, falls back to reporting the
// best presence candidate (an exact 1280×720 image if one exists).
export function thumbnailInspection(project){
  const images=(project?.assets||[]).filter(a=>a.kind==='image');
  const designated=designatedThumbnail(project);
  const exact=images.filter(i=>i.facts?.width===PASSPORT_LIMITS.thumbnailGuidanceWidth
    &&i.facts?.height===PASSPORT_LIMITS.thumbnailGuidanceHeight);
  const asset=designated||exact[0]||null;
  const base={designated:!!designated,assetId:asset?.id||null,
    // assetName stays the ORIGINAL filename (matching/provenance);
    // the label is carried separately, never instead of it.
    assetName:asset?.name||null,
    assetDisplayName:asset?sanitizeDisplayName(asset.displayName):null,
    imageCount:images.length,
    exactGuidanceCount:exact.length,
    guidance:t('passport.thumbnail.guidance',
      {width:String(PASSPORT_LIMITS.thumbnailGuidanceWidth),
       height:String(PASSPORT_LIMITS.thumbnailGuidanceHeight),
       mb:String(PASSPORT_LIMITS.thumbnailSizeGuidanceMB)}),
    note:t('passport.thumbnail.note')};
  if(!asset)return {...base,width:null,height:null,aspect:null,megapixels:null,
    format:null,formatSource:null,formatMismatch:false,sizeBytes:null,
    dimensionsVerdict:images.length?t('passport.thumbnail.noGuidanceImage')
      :t('passport.thumbnail.noImage'),
    sizeVerdict:null,meetsGuidance:false};
  const width=finiteNum(asset.facts?.width),height=finiteNum(asset.facts?.height);
  const sizeBytes=finiteNum(asset.size);
  const sizeCap=PASSPORT_LIMITS.thumbnailSizeGuidanceMB*1024*1024;
  const dimensionsVerdict=!(width&&height)?t('passport.thumbnail.dimensionsNotMeasured')
    :width===PASSPORT_LIMITS.thumbnailGuidanceWidth
      &&height===PASSPORT_LIMITS.thumbnailGuidanceHeight
      ?t('passport.thumbnail.meetsGuidance')
      :t('passport.thumbnail.notGuidanceSize',{width:String(width),height:String(height)});
  const sizeVerdict=sizeBytes===null?t('passport.thumbnail.sizeNotRecorded')
    :sizeBytes>sizeCap
      ?t('passport.thumbnail.sizeOver',{size:formatBytes(sizeBytes),
        mb:String(PASSPORT_LIMITS.thumbnailSizeGuidanceMB)})
      :t('passport.thumbnail.sizeWithin',{size:formatBytes(sizeBytes),
        mb:String(PASSPORT_LIMITS.thumbnailSizeGuidanceMB)});
  return {...base,width,height,
    aspect:width&&height?(asset.facts?.aspect||aspectRatio(width,height)):null,
    megapixels:width&&height?Math.round(width*height/1e5)/10:null,
    ...imageFormatOf(asset),sizeBytes,dimensionsVerdict,sizeVerdict,
    meetsGuidance:dimensionsVerdict===t('passport.thumbnail.meetsGuidance')
      &&sizeBytes!==null&&sizeBytes<=sizeCap};
}
export const thumbnailDetail=thumb=>thumb.assetName
  ?t(thumb.designated?'passport.thumbnail.detailDesignated'
      :'passport.thumbnail.detailPresent',
    {label:assetDisplayLabel({name:thumb.assetName,
       displayName:thumb.assetDisplayName}),
     dimensions:thumb.width&&thumb.height?`${thumb.width}×${thumb.height}`
       :t('passport.thumbnail.dimensionsNotMeasured'),
     aspect:thumb.aspect?t('passport.thumbnail.aspectSuffix',{aspect:thumb.aspect}):'',
     megapixels:thumb.megapixels!==null
       ?t('passport.thumbnail.megapixelsSuffix',{megapixels:String(thumb.megapixels)}):'',
     format:thumb.format||t('passport.common.unknown'),
     formatSource:thumb.formatSource,sizeVerdict:thumb.sizeVerdict,
     guidance:thumb.guidance,note:thumb.note})
  :t('passport.thumbnail.detailNone',{verdict:thumb.dimensionsVerdict,
     guidance:thumb.guidance,note:thumb.note});
// Shape a BS.1770 measurement (js/lib/loudness.js measureLoudness result)
// into asset facts. Silence/below-gate (-Infinity) becomes loudnessLufs:null
// with the reason — never a fabricated number.
export function shapeLoudnessFacts(measurement){
  const lufs=measurement?.integratedLufs;
  if(typeof lufs==='number'&&isFinite(lufs))
    return {loudnessLufs:Math.round(lufs*10)/10,
      loudnessMethod:t('passport.facts.loudnessMethod')};
  return {loudnessLufs:null,
    loudnessMethod:t('passport.facts.loudnessMethod'),
    loudnessNote:t('passport.facts.loudnessSilence')};
}
// Shape PDF page-count inspection into asset facts. pageCount is a positive
// integer only when pdf-lib actually parsed the file; every other outcome
// is pageCount:null with the honest reason in pageCountNote.
export function shapePdfPageCountFacts({sizeBytes=null,headerValid=false,
    pageCount=null,error=null}={}){
  const capMB=PASSPORT_LIMITS.pdfPageCountMB;
  if(!headerValid)
    return {pdfHeaderValid:false,pageCount:null,
      pageCountNote:t('passport.facts.pdfNoHeader')};
  if(sizeBytes!==null&&sizeBytes>capMB*1024*1024)
    return {pdfHeaderValid:true,pageCount:null,
      pageCountNote:t('passport.facts.pdfTooLarge',{mb:String(capMB)})};
  if(Number.isInteger(pageCount)&&pageCount>0)
    return {pdfHeaderValid:true,pageCount,
      pageCountSource:t('passport.facts.pdfCountSource')};
  return {pdfHeaderValid:true,pageCount:null,
    pageCountNote:t('passport.facts.pdfNotMeasured',
      {error:error||t('passport.facts.pdfParseFallback')})};
}

// ---- §19 completeness: remaining warnings, inspection dates, image
// optimization records, and a section-by-section completeness map. All
// derived only from recorded facts; a missing section says so plainly
// instead of being silently absent from an export.
const SEVERITY=['Failed','Warning','Unsupported','Not tested'];
export function remainingWarnings(project){
  const out=[...projectWarnings(project)];
  const checks=project.checks||{};
  const entries=Object.entries(checks)
    .filter(([,c])=>c&&SEVERITY.includes(c.state))
    .sort((a,b)=>SEVERITY.indexOf(a[1].state)-SEVERITY.indexOf(b[1].state));
  for(const [id,c]of entries)
    out.push(t('passport.warnings.checkLine',
        {state:c.state,label:Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id})
      +(c.detail?t('passport.warnings.checkDetailSuffix',{detail:c.detail}):'')
      +(c.checkedAt?t('passport.warnings.checkCheckedSuffix',{at:c.checkedAt}):''));
  if(!Object.keys(checks).length&&(project.assets||[]).length
      &&!out.some(w=>/Checks have not been run/.test(w)))
    out.push(t('passport.warnings.checksNotRun'));
  for(const item of project.checklist||[])
    if(!item.done)out.push(t('passport.warnings.checklistNotDone',{label:item.label}));
  for(const src of project.sources||[]){
    const missing=['asset','origin','licence'].filter(f=>!src[f]);
    if(missing.length)
      out.push(t('passport.warnings.sourceIncomplete',
        {asset:src.asset||t('passport.common.unnamedAsset'),missing:missing.join(', ')}));
  }
  // 'Not applicable' is a settled state, not a remaining warning.
  return [...new Set(out)];
}
export function inspectionSummary(project,{exportedAt=null}={}){
  const A=project.assets||[],checks=Object.values(project.checks||{});
  const added=A.map(a=>isoOrNull(a.addedAt)).filter(Boolean).sort();
  const checked=checks.map(c=>isoOrNull(c?.checkedAt)).filter(Boolean).sort();
  const byRecordSource={};
  for(const a of A){const k=a.recordSource||'local-record';
    byRecordSource[k]=(Object.hasOwn(byRecordSource,k)?byRecordSource[k]:0)+1;}
  return {projectCreatedAt:isoOrNull(project.createdAt),
    projectUpdatedAt:isoOrNull(project.updatedAt),
    importedAt:isoOrNull(project.importedAt),
    exportedAt:isoOrNull(exportedAt),
    assetsInspectedFrom:added[0]||null,
    assetsInspectedTo:added[added.length-1]||null,
    assetCount:A.length,byRecordSource,
    lastCheckRunAt:checked[checked.length-1]||null,
    checkRunsRecorded:checked.length,
    guidanceVersions:[...new Set(checks.map(c=>c?.guidanceVersion).filter(Boolean))],
    exportsRecorded:{...(project.exports||{})}};
}
// Image optimization is recorded only when measured facts say so. The
// producer is Image Studio I01/I05: after a measured encode the user may
// explicitly save an optimization record (js/lib/opt-records.js), then
// explicitly import it here onto a matching image asset. The Passport
// itself does not optimize images, so absence is 'not-recorded', never
// dressed up as an optimization that happened.
const OPT_KEYS=['originalSizeBytes','optimizedSizeBytes','optimizedFormat',
  'optimizedWidth','optimizedHeight','quality','tool'];
export function imageOptimizationRecords(project){
  const images=(project.assets||[]).filter(a=>a.kind==='image');
  const records=images.map(a=>{
    const f=a.facts||{};
    const has=OPT_KEYS.some(k=>f[k]!==undefined&&f[k]!==null&&f[k]!=='');
    const orig=finiteNum(f.originalSizeBytes),opt=finiteNum(f.optimizedSizeBytes);
    return {asset:a.name,displayName:sanitizeDisplayName(a.displayName),
      sizeBytes:a.size??null,
      width:finiteNum(f.width),height:finiteNum(f.height),
      status:has?'recorded':'not-recorded',
      originalSizeBytes:orig,optimizedSizeBytes:opt,
      savingsPct:orig>0&&opt!==null?Math.round((1-opt/orig)*1000)/10:null,
      optimizedFormat:typeof f.optimizedFormat==='string'?f.optimizedFormat:null,
      quality:finiteNum(f.quality),
      optimizationSource:typeof f.optimizationSource==='string'
        ?f.optimizationSource:null,
      optimizationMatch:typeof f.optimizationMatch==='string'
        ?f.optimizationMatch:null,
      note:has?t('passport.opt.noteRecorded')
        +(f.optimizationMatch==='name-only'?t('passport.opt.noteNameOnly'):'')
        :t('passport.opt.noteMissing')};
  });
  return {status:!images.length?'not-applicable'
      :records.every(r=>r.status==='recorded')?'recorded'
      :records.some(r=>r.status==='recorded')?'partial':'not-recorded',
    records};
}
// Apply locally stored Image Studio optimization records to this
// project's image assets (explicit user action in the UI; this helper
// only mutates asset facts and reports — saving/invalidating checks is
// the caller's job). Exact name+size matches are preferred by
// matchOptRecord(); name-only matches are labelled in the facts
// (optimizationMatch) and the report; ambiguous assets are left
// untouched and counted, never guessed. Provenance is recorded as
// optimizationSource:'image-studio-record' (sanitizeFacts allows these
// keys; the merge below keeps them inside its 24-key cap).
export function applyOptRecordsToProject(project,records){
  const report={matched:0,exact:0,nameOnly:0,unmatched:0,ambiguous:0,
    details:[]};
  for(const asset of (project.assets||[]).filter(a=>a.kind==='image')){
    // Matching uses the ORIGINAL filename + size only; a display name
    // is never a match key (renaming a label cannot re-target records).
    const m=matchOptRecord(records,{name:asset.name,sizeBytes:asset.size});
    if(!m){report.unmatched++;
      report.details.push({asset:asset.name,
        displayName:sanitizeDisplayName(asset.displayName),
        match:'unmatched'});continue;}
    if(m.match==='ambiguous'){report.ambiguous++;
      report.details.push({asset:asset.name,
        displayName:sanitizeDisplayName(asset.displayName),
        match:'ambiguous',candidateCount:m.candidateCount});continue;}
    const optFacts={...optRecordToFacts(m.record),
      optimizationSource:'image-studio-record',
      optimizationMatch:m.match};
    const rest={...(asset.facts||{})};
    for(const k of Object.keys(optFacts))delete rest[k];
    // sanitizeFacts keeps the first 24 keys: normally existing facts
    // stay first, but if they would push the optimization facts out,
    // the newly imported measured facts win.
    const merged=Object.keys(rest).length+Object.keys(optFacts).length<=24
      ?{...rest,...optFacts}:{...optFacts,...rest};
    asset.facts=sanitizeFacts(merged);
    report.matched++;
    if(m.match==='exact')report.exact++;else report.nameOnly++;
    report.details.push({asset:asset.name,
      displayName:sanitizeDisplayName(asset.displayName),
      match:m.match,tool:m.record.tool});
  }
  return report;
}
export function passportCompleteness(project){
  const A=project.assets||[],of=k=>A.filter(a=>a.kind===k);
  const dims=a=>finiteNum(a.facts?.width)&&finiteNum(a.facts?.height);
  const preset=presetOf(project);
  const sec=(id,label,status,detail)=>({id,label,status,detail});
  const opt=imageOptimizationRecords(project);
  const docs=of('document');
  return [
    sec('project',t('passport.completeness.projectLabel'),
      project.name&&project.id?'present':'missing',
      t('passport.completeness.projectDetail',
        {name:project.name||t('passport.completeness.unnamed'),
         id:project.id||t('passport.completeness.noId')})),
    sec('inventory',t('passport.completeness.inventoryLabel'),
      A.length?'present':'missing',
      A.length?t('passport.completeness.inventoryDetail',{count:A.length})
        :t('passport.completeness.noAssetsRecorded')),
    sec('video-specs',t('passport.completeness.videoLabel'),
      !of('video').length?'not-applicable'
        :of('video').every(dims)?'present':'partial',
      !of('video').length?t('passport.completeness.noVideo')
        :of('video').map(v=>t('passport.completeness.labelDimensions',
          {label:assetDisplayLabel(v),
           dimensions:dims(v)?`${v.facts.width}×${v.facts.height}`
             :t('passport.completeness.dimensionsUnavailable')})).join('; ')),
    sec('thumbnail',t('passport.completeness.thumbnailLabel'),
      !of('image').length?'not-applicable'
        :thumbnailInspection(project).meetsGuidance?'present':'partial',
      !of('image').length?t('passport.completeness.noImage')
        :thumbnailDetail(thumbnailInspection(project))),
    sec('image-optimization',t('passport.completeness.optLabel'),
      opt.status==='not-applicable'?'not-applicable'
        :opt.status==='recorded'?'present':opt.status,
      opt.status==='not-applicable'?t('passport.completeness.noImage')
        :t('passport.completeness.optDetail',
          {recorded:opt.records.filter(r=>r.status==='recorded').length,
           total:opt.records.length})),
    sec('audio',t('passport.completeness.audioLabel'),
      !of('audio').length?'not-applicable'
        :of('audio').every(a=>finiteNum(a.facts?.peakDbfs)!==null
          &&(finiteNum(a.facts?.loudnessLufs)!==null||a.facts?.loudnessNote))
          ?'present':'partial',
      !of('audio').length?t('passport.completeness.noAudio')
        :of('audio').map(a=>t('passport.completeness.audioLine',
          {label:assetDisplayLabel(a),
           peak:finiteNum(a.facts?.peakDbfs)!==null
             ?t('passport.completeness.peakValue',{peak:String(a.facts.peakDbfs)})
             :t('passport.completeness.unavailable'),
           loudness:finiteNum(a.facts?.loudnessLufs)!==null
             ?t('passport.completeness.loudnessValue',{lufs:String(a.facts.loudnessLufs)})
             :a.facts?.loudnessNote?t('passport.completeness.loudnessSilent')
             :finiteNum(a.facts?.loudnessEstimateDb)!==null
               ?t('passport.completeness.loudnessLegacy',
                 {db:String(a.facts.loudnessEstimateDb)})
               :t('passport.completeness.loudnessMissing')})).join('; ')),
    sec('subtitles',t('passport.completeness.subtitlesLabel'),
      !of('captions').length?'not-applicable'
        :of('captions').every(c=>finiteNum(c.facts?.errors)!==null)?'present':'partial',
      !of('captions').length?t('passport.completeness.noSubtitle')
        :of('captions').map(c=>t('passport.completeness.subtitleLine',
          {label:assetDisplayLabel(c),cues:String(c.facts?.cues??'?'),
           errors:String(c.facts?.errors??'?')})).join('; ')),
    sec('documents',t('passport.completeness.documentsLabel'),
      !docs.length?'not-applicable'
        :docs.every(d=>finiteNum(d.facts?.pageCount)>0)?'present':'partial',
      !docs.length?t('passport.completeness.noDocument')
        :docs.map(d=>t('passport.completeness.labelDimensions',
          {label:assetDisplayLabel(d),
           dimensions:finiteNum(d.facts?.pageCount)>0
             ?t('passport.completeness.documentPages',
               {pages:String(d.facts.pageCount)})
             :(d.facts?.pageCountNote
               ||t('passport.completeness.documentNotMeasured'))})).join('; ')),
    sec('integrity',t('passport.completeness.integrityLabel'),
      !A.length?'missing':A.every(a=>validSha(a.sha256))?'present':'partial',
      A.length?t('passport.completeness.integrityDetail',
        {hashed:A.filter(a=>validSha(a.sha256)).length,total:A.length})
        :t('passport.completeness.noAssets')),
    sec('sources',t('passport.completeness.sourcesLabel'),
      (project.sources||[]).length
        ?((project.sources||[]).every(x=>x.asset&&x.origin&&x.licence)?'present':'partial')
        :'missing',
      t('passport.completeness.sourcesDetail',
        {count:(project.sources||[]).length})),
    sec('checklist',t('passport.completeness.checklistLabel'),
      (project.checklist||[]).length
        ?((project.checklist||[]).every(i=>i.done)?'present':'partial'):'missing',
      t('passport.completeness.checklistDetail',
        {done:(project.checklist||[]).filter(i=>i.done).length,
         total:(project.checklist||[]).length})),
    sec('warnings',t('passport.completeness.warningsLabel'),'present',
      t('passport.completeness.warningsDetail',
        {count:remainingWarnings(project).length})),
    sec('limitations',t('passport.completeness.limitationsLabel'),'present',
      t('passport.completeness.limitationsDetail',
        {count:PASSPORT_LIMITATIONS.length})),
    sec('dates',t('passport.completeness.datesLabel'),
      project.createdAt?'present':'partial',
      t('passport.completeness.datesDetail',
        {created:isoOrNull(project.createdAt)||t('passport.common.notRecorded'),
         lastRun:inspectionSummary(project).lastCheckRunAt
           ||t('passport.completeness.notRun')})),
    sec('preset',t('passport.completeness.presetLabel'),
      preset?'present':'missing',
      preset?t('passport.completeness.presetDetail',
          {name:preset.name,version:preset.version||PRESET_VERSION})
        :t('passport.completeness.presetUnknown',{presetId:project.presetId})),
    sec('exports',t('passport.completeness.exportsLabel'),
      Object.keys(project.exports||{}).length?'present':'missing',
      Object.keys(project.exports||{}).length
        ?t('passport.completeness.exportsRecorded',
          {list:Object.entries(project.exports)
            .map(([k,v])=>`${k.replace(/At$/,'')} ${v}`).join('; ')})
        :t('passport.completeness.exportsNone')),
  ];
}

// onlyCheckId (§20 individual checks): run one preset check and return just
// its result, evaluated exactly as in a full run. Unknown/non-preset ids
// return {} — a single-check run can never invent a check either.
export function runChecks(project,now=new Date(),onlyCheckId=null){
  const preset=presetOf(project);
  if(!preset)return {};
  const A=Array.isArray(project.assets)?project.assets:[];
  const checks={},checkedAt=now.toISOString();
  const of=kind=>A.filter(a=>a.kind===kind);
  const set=(id,state,detail,relevant=[])=>{
    if(state==='Passed'&&relevant.some(a=>a.recordSource==='imported-record')){
      state='Warning';
      detail+=t('passport.checks.importedSuffix');
    }
    checks[id]={state,detail,checkedAt,guidanceVersion:presetVersionOf(preset),presetId:preset.id};
  };
  const dims=a=>finiteNum(a.facts?.width)>0&&finiteNum(a.facts?.height)>0
    ?`${a.facts.width}×${a.facts.height}`:null;
  // Measured counts/rates from imported or hostile records: a negative
  // or fractional count is not a measurement and must never read as a
  // pass ("-2 cues", "average -1 chars/sec" both passed before).
  const countFact=v=>Number.isInteger(v)&&v>=0?v:null;
  const rateFact=v=>finiteNum(v)!==null&&v>=0?v:null;
  // Only known check ids run — a custom preset cannot invent a check.
  for(const id of [...new Set(preset.checks)].filter(id=>Object.hasOwn(CHECK_DEFS,id)&&(!onlyCheckId||id===onlyCheckId))){
    switch(id){
      case 'video-specs':{const vs=of('video');
        if(!vs.length)set(id,'Not tested',t('passport.checks.noVideo'));
        else if(vs.some(v=>!dims(v)))set(id,'Unsupported',
          t('passport.checks.dimensionsUnavailableFor',
            {list:vs.filter(v=>!dims(v)).map(v=>assetDisplayLabel(v)).join(', ')}),vs);
        else if(vs.every(v=>v.facts.width>=1920&&v.facts.height>=1080))
          set(id,'Passed',vs.map(v=>t('passport.checks.labelDimensionsAspect',
            {label:assetDisplayLabel(v),dimensions:dims(v),
             aspect:v.facts.aspect||''})).join('; '),vs);
        else set(id,'Warning',
          vs.map(v=>t('passport.checks.labelDimensions',
            {label:assetDisplayLabel(v),dimensions:dims(v)})).join('; ')
            +t('passport.checks.videoGuidanceSuffix'),vs);
        break;}
      case 'thumbnail':{const ims=of('image'),thumb=thumbnailInspection(project);
        if(!ims.length)set(id,'Not tested',t('passport.checks.noImage'));
        else if(thumb.designated){
          const asset=designatedThumbnail(project);
          if(!(thumb.width&&thumb.height))
            set(id,'Unsupported',thumbnailDetail(thumb),[asset]);
          else set(id,thumb.meetsGuidance?'Passed':'Warning',thumbnailDetail(thumb),[asset]);
        }
        else if(thumb.exactGuidanceCount)
          set(id,'Passed',thumbnailDetail(thumb)
            +t('passport.checks.thumbnailPresentSuffix',
              {exact:thumb.exactGuidanceCount,total:ims.length}),ims);
        else if(ims.every(i=>!dims(i)))
          set(id,'Unsupported',t('passport.checks.imageDimensionsUnavailable'),ims);
        else set(id,'Warning',
          t('passport.checks.thumbnailNone',
            {present:ims.map(i=>dims(i)||t('passport.common.unknown')).join(', ')}),ims);
        break;}
      case 'image-size':{const ims=of('image');
        if(!ims.length)set(id,'Not tested',t('passport.checks.noImage'));
        else if(ims.every(i=>dims(i)))
          set(id,'Passed',ims.map(i=>t('passport.checks.labelDimensionsAspect',
            {label:assetDisplayLabel(i),dimensions:dims(i),
             aspect:i.facts.aspect||''})).join('; '),ims);
        else if(ims.some(i=>dims(i)))set(id,'Warning',
          t('passport.checks.dimensionsUnavailableFor',
            {list:ims.filter(i=>!dims(i)).map(i=>assetDisplayLabel(i)).join(', ')}),ims);
        else set(id,'Unsupported',t('passport.checks.imageDimensionsUnavailableAll'),ims);
        break;}
      case 'captions':{const cs=of('captions');
        if(!cs.length)set(id,'Not tested',t('passport.checks.noSubtitleProject'));
        else if(cs.some(c=>countFact(c.facts?.errors)===null||countFact(c.facts?.cues)===null))
          set(id,'Unsupported',t('passport.checks.captionFactsIncomplete'),cs);
        else if(cs.some(c=>c.facts.errors>0||c.facts.cues===0))
          set(id,'Failed',cs.map(c=>t('passport.checks.captionLine',
            {label:assetDisplayLabel(c),cues:String(c.facts.cues),
             errors:String(c.facts.errors)})).join('; ')
            +t('passport.checks.seeCaptionStudioSuffix'),cs);
        else set(id,'Passed',cs.map(c=>t('passport.checks.captionValidLine',
          {label:assetDisplayLabel(c),cues:String(c.facts.cues),
           format:String(c.facts.format||t('passport.checks.subtitleFallback'))
             .toUpperCase()})).join('; '),cs);
        break;}
      case 'reading-speed':{const cs=of('captions');
        if(!cs.length)set(id,'Not tested',t('passport.checks.noSubtitle'));
        else if(cs.some(c=>rateFact(c.facts?.avgCps)===null))
          set(id,'Unsupported',t('passport.checks.readingSpeedIncomplete'),cs);
        else{const worst=Math.max(...cs.map(c=>c.facts.avgCps));
          set(id,worst>20?'Warning':'Passed',
            cs.map(c=>t('passport.checks.readingSpeedLine',
              {label:assetDisplayLabel(c),cps:String(c.facts.avgCps),
               tooFast:countFact(c.facts.tooFast)!==null
                 ?t('passport.checks.tooFastSuffix',{count:c.facts.tooFast}):''}))
              .join('; ')+t('passport.checks.readingSpeedSuffix'),cs);}
        break;}
      case 'overlaps':{const cs=of('captions');
        if(!cs.length)set(id,'Not tested',t('passport.checks.noSubtitle'));
        else if(cs.some(c=>countFact(c.facts?.overlaps)===null))
          set(id,'Unsupported',t('passport.checks.overlapIncomplete'),cs);
        else{const total=cs.reduce((s,c)=>s+c.facts.overlaps,0);
          set(id,total?'Failed':'Passed',
            t('passport.checks.overlapsDetail',{total,count:cs.length}),cs);}
        break;}
      case 'audio-peak':{const as=of('audio');
        if(!as.length)set(id,'Not tested',t('passport.checks.noAudioProject'));
        else if(as.some(a=>finiteNum(a.facts?.peakDbfs)===null
            ||a.facts.peakDbfs<-200||a.facts.peakDbfs>50))
          set(id,'Unsupported',t('passport.checks.peakUnavailable'),as);
        else{const worst=Math.max(...as.map(a=>a.facts.peakDbfs));
          set(id,worst>-1?'Warning':'Passed',
            as.map(a=>t('passport.checks.peakLine',
              {label:assetDisplayLabel(a),peak:a.facts.peakDbfs.toFixed(2)})).join('; ')
            +(worst>-1?t('passport.checks.peakClippingSuffix')
              :t('passport.checks.peakHeadroomSuffix')),as);}
        break;}
      case 'audio-silence':{const as=of('audio');
        if(!as.length)set(id,'Not applicable',t('passport.checks.noAudio'));
        else if(as.some(a=>countFact(a.facts?.silenceRegionCount)===null))
          set(id,'Unsupported',t('passport.checks.silenceUnavailable'),as);
        else{const mostlySilent=as.filter(a=>finiteNum(a.facts?.durationSec)>0
            &&rateFact(a.facts?.silenceTotalSec)!==null
            &&a.facts.silenceTotalSec>=a.facts.durationSec*0.9);
          set(id,mostlySilent.length?'Warning':'Passed',
            as.map(a=>t('passport.checks.silenceLine',
              {label:assetDisplayLabel(a),regions:String(a.facts.silenceRegionCount),
               seconds:String(a.facts.silenceTotalSec??'?')})).join('; ')
            +(mostlySilent.length
              ?t('passport.checks.mostlySilentSuffix',
                {list:mostlySilent.map(a=>assetDisplayLabel(a)).join(', ')})
              :t('passport.checks.silenceReviewSuffix')),as);}
        break;}
      // Check id stays 'loudness-estimate' (presets/custom presets key on
      // it); the measurement is now BS.1770 LUFS, with legacy RMS
      // estimates from older projects still readable and labelled.
      case 'loudness-estimate':{const as=of('audio');
        const kindOf=a=>finiteNum(a.facts?.loudnessLufs)!==null?'bs1770'
          :a.facts?.loudnessNote?'silence'
          :finiteNum(a.facts?.loudnessEstimateDb)!==null?'legacy':'missing';
        if(!as.length)set(id,'Not applicable',t('passport.checks.noAudio'));
        else if(as.some(a=>kindOf(a)==='missing'))
          set(id,'Unsupported',t('passport.checks.loudnessMissing',
            {mb:String(PASSPORT_LIMITS.audioDecodeMB)}),as);
        else{const vals=as.map(a=>kindOf(a)==='bs1770'?a.facts.loudnessLufs
            :kindOf(a)==='legacy'?a.facts.loudnessEstimateDb:null)
            .filter(v=>v!==null);
          const extreme=vals.some(v=>v>-9||v<-30);
          const silent=as.filter(a=>kindOf(a)==='silence');
          const legacy=as.filter(a=>kindOf(a)==='legacy');
          set(id,extreme||silent.length?'Warning':'Passed',
            as.map(a=>kindOf(a)==='bs1770'
              ?t('passport.checks.loudnessLine',
                {label:assetDisplayLabel(a),lufs:a.facts.loudnessLufs.toFixed(1)})
              :kindOf(a)==='silence'
                ?t('passport.checks.loudnessSilentLine',{label:assetDisplayLabel(a)})
                :t('passport.checks.loudnessLegacyLine',
                  {label:assetDisplayLabel(a),
                   db:a.facts.loudnessEstimateDb.toFixed(1)})).join('; ')
            +(silent.length?t('passport.checks.silentCheckSuffix'):'')
            +(extreme?t('passport.checks.loudnessExtremeSuffix'):'')
            +(legacy.length?t('passport.checks.loudnessLegacySuffix'):''),as);}
        break;}
      case 'hash':{
        if(!A.length)set(id,'Not tested',t('passport.checks.noAssetsYet'));
        else{const missing=A.filter(a=>!validSha(a.sha256));
          set(id,missing.length?'Warning':'Passed',
            missing.length?t('passport.checks.hashMissing',
                {list:missing.map(a=>assetDisplayLabel(a)).join(', ')})
              :t('passport.checks.hashAll',{count:A.length}),A);}
        break;}
      case 'inventory':
        if(!A.length)set(id,'Not tested',t('passport.checks.noAssetsYet'));
        else set(id,'Passed',t('passport.checks.inventoryDetail',
          {count:A.length,size:formatBytes(A.reduce((s,a)=>
            s+(finiteNum(a.size)>0?a.size:0),0))}),A);
        break;
      case 'manifest':
        set(id,project.exports?.manifestAt?'Passed':'Not tested',
          project.exports?.manifestAt?t('passport.checks.manifestExported',
              {at:project.exports.manifestAt.slice(0,19).replace('T',' ')})
            :t('passport.checks.manifestMissing'));
        break;
      case 'report':
        set(id,project.exports?.reportAt?'Passed':'Not tested',
          project.exports?.reportAt?t('passport.checks.reportExported',
              {at:project.exports.reportAt.slice(0,19).replace('T',' ')})
            :t('passport.checks.reportMissing'));
        break;
      case 'filename':{
        // Judges the ORIGINAL filenames only: a tidy display name cannot
        // hide a messy real filename, and a messy label is not a
        // filename problem. Details still show both names.
        if(!A.length)set(id,'Not tested',t('passport.checks.noAssetsYet'));
        else{const bad=A.filter(a=>/\s|final-final|untitled|\(\d+\)\./i.test(a.name)
            ||a.name.length>100||/[.\s]$/.test(a.name.replace(/\.[^.]+$/,'')));
          set(id,bad.length?'Warning':'Passed',
            bad.length?t('passport.checks.filenameReview',
                {list:bad.map(a=>assetDisplayLabel(a)).join(', ')})
              :t('passport.checks.filenameClean'),A);}
        break;}
      case 'sources':{const src=project.sources||[];
        const complete=src.filter(s=>s.asset&&s.origin&&s.licence).length;
        if(!src.length)set(id,'Warning',t('passport.checks.sourcesNone'));
        else if(complete<src.length)set(id,'Warning',
          t('passport.checks.sourcesPartial',{complete,total:src.length}));
        else set(id,'Passed',t('passport.checks.sourcesComplete',{complete}));
        break;}
      case 'checklist':{const items=project.checklist||[];
        if(!items.length)set(id,'Warning',t('passport.checks.checklistEmpty'));
        else set(id,items.every(i=>i.done)?'Passed':'Warning',
          t('passport.checks.checklistDetail',
            {done:items.filter(i=>i.done).length,total:items.length}));
        break;}
      case 'metadata':
        set(id,project.metadataDecision?'Passed':'Not tested',
          project.metadataDecision?t('passport.checks.metadataRecorded',
              {decision:project.metadataDecision})
            :t('passport.checks.metadataMissing'));
        break;
      case 'pdf-pages':{const docs=of('document');
        const measured=docs.filter(d=>countFact(d.facts?.pageCount)>0);
        const line=d=>countFact(d.facts?.pageCount)>0
          ?t('passport.checks.pdfPagesLine',
            {label:assetDisplayLabel(d),pages:String(d.facts.pageCount)})
          :t('passport.checks.labelDimensions',
            {label:assetDisplayLabel(d),
             dimensions:d.facts?.pageCountNote||t('passport.checks.pdfNotMeasured')});
        if(!docs.length)set(id,'Not applicable',t('passport.checks.noPdf'));
        else if(measured.length===docs.length)
          set(id,'Passed',docs.map(line).join('; '),docs);
        else if(measured.length)
          set(id,'Warning',docs.map(line).join('; '),docs);
        else if(docs.some(d=>d.facts?.pageCountNote))
          set(id,'Unsupported',docs.map(line).join('; '),docs);
        else set(id,'Not tested',docs.map(line).join('; '),docs);
        break;}
      case 'duplicates':{
        // Exact duplicates by SHA-256 only — two assets sharing a
        // display name (or an original filename) are not duplicates.
        if(!A.length)set(id,'Not tested',t('passport.checks.noAssetsYet'));
        else{const seen=new Map();let dup=0,unhashed=0;
          for(const a of A){if(!validSha(a.sha256)){unhashed++;continue;}
            if(seen.has(a.sha256))dup++;seen.set(a.sha256,1);}
          if(dup)set(id,'Warning',t('passport.checks.duplicatesFound',{count:dup}),A);
          else if(unhashed)set(id,'Warning',
            t('passport.checks.duplicatesUnhashed',{count:unhashed}),A);
          else set(id,'Passed',t('passport.checks.duplicatesNone'),A);}
        break;}
      default:set(id,'Not tested',t('passport.checks.notImplemented'));
    }
  }
  return checks;
}

// §20 organise assets: reorder the inventory by name/kind/size/added.
// Pure: returns a new array, never mutates the project's own order until
// the caller assigns it. Unknown keys return the original order (copy).
// 'name' sorts by the visible name (display name when set, otherwise the
// original filename) with the original filename as tie-break; this is
// presentation order only and affects no matching. 'manual'/'custom'
// (Round 20 drag-reorder / Move up / Move down) and unknown keys return
// the current stored order unchanged — manual order is not a sort and
// is never relabelled as one.
export function sortAssets(assets,key){
  const list=[...(Array.isArray(assets)?assets:[])];
  const visible=a=>sanitizeDisplayName(a?.displayName)||String(a?.name||'');
  const cmp=new Intl.Collator(getLocale()).compare;
  const byName=(a,b)=>cmp(visible(a),visible(b))
    ||cmp(String(a?.name||''),String(b?.name||''));
  switch(key){
    case 'name':return list.sort(byName);
    case 'kind':return list.sort((a,b)=>
      cmp(String(a?.kind||''),String(b?.kind||''))||byName(a,b));
    case 'size':return list.sort((a,b)=>(b?.size||0)-(a?.size||0)||byName(a,b));
    case 'added':return list.sort((a,b)=>
      cmp(String(a?.addedAt||''),String(b?.addedAt||''))||byName(a,b));
    case 'manual':case 'custom':default:return list;
  }
}
// §23 unicode filenames: export base name for a project. Latin names slug
// as before; a name whose letters slugify away entirely (Bengali, Arabic,
// CJK, …) keeps its real characters via sanitizeFilename instead of
// collapsing every such project to "file-passport.json".
export function exportBaseName(name){
  const slug=slugifyFilename(String(name??''),{maxLength:60}).replace(/\.[^.]+$/,'');
  if(slug&&slug!=='file')return slug;
  const kept=sanitizeFilename(String(name??'').trim(),'project')
    .replace(/\.[^.]+$/,'').slice(0,80).replace(/[.\s]+$/,'');
  return kept||'project';
}

// ---------- Exports (lazy: js/lib/passport-exports.js) ----------
// Round 44: csvCell/buildInventoryCsv/buildSourcesCsv/
// buildSummaryCsv/buildPackageReadme/buildManifest/buildReportHtml/
// buildPassportPdf moved verbatim to js/lib/passport-exports.js and
// load via loadPassportExports on the first export click (see the
// Export section in renderPassport). Nothing here re-exports them:
// a static re-export would pull the builders and pdf-writer.js back
// into this route's static graph, defeating the split.

// ---------- Import (pure; unit-tested) ----------
export function parseProjectImport(data,existingIds=new Set()){
  if(isObj(data)&&'backupVersion' in data
    &&!(Number.isInteger(data.backupVersion)
      &&data.backupVersion>=1&&data.backupVersion<=BACKUP_VERSION))
    throw new Error(t('passport.import.backupVersion',
      {version:String(data.backupVersion).slice(0,20),
       max:String(BACKUP_VERSION)}));
  let rawList=null;
  if(Array.isArray(data))rawList=data;
  else if(isObj(data)&&Array.isArray(data.projects))rawList=data.projects;
  else if(isObj(data)&&isObj(data.project)&&Array.isArray(data.assets)){
    // A single Passport JSON export.
    const p={...data.project,assets:data.assets,sources:data.sources,
      checklist:data.checklist,history:data.history,checks:data.checks,
      thumbnailAssetId:data.project.thumbnailAssetId||data.thumbnail?.assetId||null,
      metadataDecision:data.metadataDecision,
      presetVersion:data.project.presetVersionRecorded||data.project.presetGuidanceVersion||null};
    if(!p.presetId&&data.project.presetName){
      const match=availablePresets().find(x=>x.name===data.project.presetName);
      if(match)p.presetId=match.id;
    }
    rawList=[p];
  }
  else if(isObj(data)&&data.id&&data.name&&Array.isArray(data.assets))rawList=[data];
  if(!rawList)throw new Error(t('passport.import.notBackup'));
  if(!rawList.length)throw new Error(t('passport.import.noProjects'));
  if(rawList.length>PASSPORT_LIMITS.maxImportedProjects)
    throw new Error(t('passport.import.tooMany',
      {count:rawList.length,max:String(PASSPORT_LIMITS.maxImportedProjects)}));
  const seen=new Set(existingIds),out=[],warnings=[],idMap=[];
  let renamed=0,checksReset=0;
  for(const raw of rawList){
    // Capture the source id BEFORE normalisation: an invalid id is
    // regenerated there and a clashing id is regenerated below, and
    // the backup's folders/tags entry is keyed by the source id. The
    // [sourceId, finalId] pair lets applyImportedOrganize follow the
    // imported copy instead of landing on an existing project.
    const sourceId=isObj(raw)&&(typeof raw.id==='string'
      ||typeof raw.id==='number')?String(raw.id):null;
    const {project,warnings:w}=normalizeProject(raw,{trust:'import'});
    if(!project){warnings.push(...w);continue;}
    if(w.some(x=>/check states were reset/.test(x)))checksReset++;
    warnings.push(...w);
    if(seen.has(project.id)){project.id=genId();renamed++;}
    seen.add(project.id);
    if(sourceId!==null)idMap.push([sourceId,project.id]);
    project.importedAt=new Date().toISOString();
    pushHistory(project,t('passport.history.imported'));
    out.push(project);
  }
  if(!out.length)throw new Error(t('passport.import.noValid'));
  // Folders/tags (backup v3): validated/hostile-normalised here, applied
  // by the caller only after the user confirms and projects save.
  // Absent (v2/Passport JSON) => present:false, stated in the UI.
  const organize={...readBackupOrganize(isObj(data)?data.organize:undefined),
    backupVersion:isObj(data)&&Number.isInteger(data.backupVersion)
      ?data.backupVersion:null,idMap};
  return {projects:out,warnings:[...new Set(warnings)].slice(0,20),
    renamed,checksReset,organize};
}

// Restore a deleted-project trash entry exactly like an import:
// re-validated into a fresh object, check states/export marks discarded,
// asset records downgraded to imported-record (not re-inspected), and a
// fresh id if the original id is taken again — never an overwrite.
export function prepareRestoredProject(entry,existingIds=new Set()){
  const raw=isObj(entry)&&Object.hasOwn(entry,'project')?entry.project:entry;
  const {project,warnings}=normalizeProject(raw,{trust:'import'});
  if(!project)return {project:null,warnings};
  let renamed=false;
  if(existingIds.has(project.id)){project.id=genId();renamed=true;}
  pushHistory(project,t('passport.history.restored'));
  return {project,warnings,renamed};
}

// ---------- Asset inspection (browser) ----------
const EXT_KIND={mp4:'video',webm:'video',mov:'video',m4v:'video',mkv:'video',
  png:'image',jpg:'image',jpeg:'image',webp:'image',gif:'image',bmp:'image',avif:'image',svg:'image',
  mp3:'audio',wav:'audio',ogg:'audio',m4a:'audio',flac:'audio',aac:'audio',
  srt:'captions',vtt:'captions',pdf:'document'};
export function detectKind(file){
  const t=file.type||'';
  if(t.startsWith('video/'))return 'video';
  if(t.startsWith('image/'))return 'image';
  if(t.startsWith('audio/'))return 'audio';
  if(t==='application/pdf')return 'document';
  const ext=(file.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'';
  return Object.hasOwn(EXT_KIND,ext)?EXT_KIND[ext]:'file'; // 'x.__proto__' is not a kind
}
// ---------- Asset inspection (lazy: js/lib/passport-inspect.js) ----------
// Round 45: bodies moved verbatim to the lazy module; these
// wrappers keep the public API identical. A load failure rejects
// here (add handler records it per-file, nothing added,
// re-picking retries); a cancel during load is honoured first.
export async function inspectAsset(file,opts={}){
  const mod=await loadPassportInspect();
  if(opts.signal?.aborted)throw Object.assign(
    new Error('cancelled'),{name:'AbortError',code:'cancelled'});
  return mod.inspectAsset(file,opts);
}
export async function measurePdfPageCount(file,opts={}){
  const mod=await loadPassportInspect();
  return mod.measurePdfPageCount(file,opts);
}

// ---------- Persistence with read-back verification ----------
// Set by loadProjects(): when IndexedDB (or the fallback) could not be
// read, the list may be incomplete and must not be presented as "no
// projects" or as a complete backup. Null means the last read was complete.
let lastProjectLoadError=null;
// Round 52: count stored sources over the cap on load (normalize
// warnings were discarded here, truncating silently on reload).
let lastSourcesCapDropped=0;
async function loadProjects(){
  const {projects:raw,errors}=await projects.listWithStatus();
  lastProjectLoadError=errors[0]||null;
  const list=Array.isArray(raw)?raw:[];
  lastSourcesCapDropped=list.reduce((n,p)=>n
    +(Array.isArray(p?.sources)
      ?Math.max(0,p.sources.length-PASSPORT_LIMITS.maxSources):0),0);
  return list.map(p=>normalizeProject(p).project).filter(Boolean);
}
const degradedLoadWarning=()=>lastProjectLoadError
  ?t('passport.persist.loadDegraded',{error:lastProjectLoadError.message})
  :null;
const sourcesCapWarning=()=>lastSourcesCapDropped
  ?sourcesLimitNote(lastSourcesCapDropped):null;
// Round 38: importing/restoring over a degraded (partial) project
// list is the one merge that can silently overwrite a live project:
// existing-id collision checks only see the readable subset, so an
// incoming id matching an unseen project would replace it on save.
// Gate every such path on an explicit confirm; cancel = no write.
export function degradedImportGate(loadError,confirmFn=globalThis.confirm){
  if(!loadError)return true;
  return typeof confirmFn==='function'&&!!confirmFn(
    t('storage.importDegradedConfirm',{error:loadError.message||loadError}));
}
// Round 38 cross-tab: another tab saving/deleting projects while
// this tab holds a Passport/Projects screen (possibly unsaved
// edits) announces via aria-live; nothing is reloaded or overwritten
// automatically. Registered when this lazy module first loads, so
// it covers Passport/Projects routes (app.js covers workspace/
// settings via storage events). Throttled like app.js.
export const crossTabShouldAnnounce=(kind,hash)=>kind==='projects'
  &&/^#\/(passport|projects)(\/|$)/.test(hash||'');
let lastCrossTabNotice=0;
onCrossTabChange(kind=>{
  const now=Date.now();
  if(typeof location!=='undefined'
    &&crossTabShouldAnnounce(kind,location.hash)
    &&now-lastCrossTabNotice>=15000){
    lastCrossTabNotice=now;
    announce(t('storage.crossTabNotice'));}});
// Canonical read-back form: sorted keys, array order significant,
// JSON-storage semantics for undefined/non-finite; non-data never matches.
const canonicalProject=value=>{
  if(value instanceof Date)return JSON.stringify(value.toISOString());
  if(value===null||typeof value!=='object'){
    if(!['string','number','boolean'].includes(typeof value)&&value!==null)
      return '"<non-data>"';
    return JSON.stringify(typeof value==='number'
      &&!Number.isFinite(value)?null:value);
  }
  if(Array.isArray(value))
    return '['+value.map(v=>canonicalProject(v??null)).join(',')+']';
  return '{'+Object.keys(value).sort()
    .filter(k=>value[k]!==undefined)
    .map(k=>JSON.stringify(k)+':'+canonicalProject(value[k]))
    .join(',')+'}';
};
// Round 43: read-back must match what was written exactly (all
// content fields), so partial/stale/other-tab writes are unverified,
// never a false "saved". updatedAt: excluded from equality (save()
// stamps it), must not be older; same content + newer stamp verifies.
export function projectReadBackMatches(project,back){
  try{
    if(!project||!back||typeof back!=='object'||Array.isArray(back))
      return false;
    if(!(back.updatedAt>=project.updatedAt))return false;
    const {updatedAt:_writtenAt,...written}=project;
    const {updatedAt:_readAt,...read}=back;
    return canonicalProject(written)===canonicalProject(read);
  }catch{return false;} // circular/non-data: unverified, never throw
}
// Exported for tests: must never throw, even though store.save() now throws
// when IndexedDB and the fallback both fail. Returns verified-save boolean.
export async function persistProject(project,st){
  try{
    await projects.save(project);
    const back=await projects.get(project.id);
    const ok=projectReadBackMatches(project,back);
    if(!ok&&st)st.warn(t('passport.persist.saveUnverified'));
    return ok;
  }catch(e){
    if(st)st.error(t('passport.persist.saveFailed',{error:e.message||e}));
    return false;
  }
}
const fmtDate=v=>{const iso=isoOrNull(v);return iso?iso.slice(0,16).replace('T',' ')+' UTC':t('passport.common.notRecorded');};
const stateBadge=s=>el('span',{class:'badge state-'+(CHECK_STATES.includes(s)?s:'Not tested')
  .toLowerCase().replaceAll(' ','-')},CHECK_STATES.includes(s)?s:'Not tested');
const DEFAULT_CHECKLIST=[t('passport.checklist.defaultFinal'),
  t('passport.checklist.defaultFilenames'),t('passport.checklist.defaultSources'),
  t('passport.checklist.defaultBackup')];

// Deleted-projects undo UI, shared by Passport and Projects. Trash holds
// records only (asset files were never stored), capped and expiring —
// the copy states both limits. Restore re-validates and resets checks
// exactly like an import (prepareRestoredProject); the trash entry is
// dropped only after the restored project save is verified.
function deletedProjectsSection(st,onChange,level=3){
  const {entries,error}=projects.deletedList();
  const section=el('div',{});
  section.append(el(level===2?'h2':'h3',{},t('passport.deleted.heading')),
    el('p',{class:'hint'},t('passport.deleted.hint',
      {days:DELETED_PROJECT_LIMITS.retentionDays,
       max:DELETED_PROJECT_LIMITS.maxEntries,
       mb:String(Math.round(DELETED_PROJECT_LIMITS.maxBytes/100000)/10)})));
  if(error)section.append(el('p',{class:'hint'},
    t('passport.deleted.readError',{error})));
  if(!entries.length){
    section.append(el('p',{class:'hint'},t('passport.deleted.none')));
    return section;
  }
  section.append(el('ul',{},entries.map(entry=>{
    const p=entry.project;let busy=false; // guard, not disable: keeps focus
    return el('li',{},t('passport.deleted.entry',
        {name:str(p.name,200)||t('passport.common.untitledProject'),
         deletedAt:fmtDate(entry.deletedAt),expiresAt:fmtDate(entry.expiresAt)}),
      el('button',{class:'btn small',
        'aria-label':`${t('passport.deleted.restoreButton')}: ${str(p.name,200)||t('passport.common.untitledProject')}`,
        onclick:async()=>{
        if(busy)return;busy=true; // double-click: one restore
        const retry=()=>{busy=false;};
        const existing=new Set((await loadProjects()).map(x=>x.id));
        if(!degradedImportGate(lastProjectLoadError)){
          st.warn(t('passport.projects.restoreCancelled'));retry();return;}
        const {project:restored,warnings,renamed}
          =prepareRestoredProject(entry,existing);
        if(!restored){st.error(t('passport.deleted.restoreFailed',
          {detail:warnings.join(' ')||t('passport.deleted.recordInvalid')}));retry();return;}
        if(!await persistProject(restored,st)){
          st.error(t('passport.deleted.restoreSaveFailed'));
          retry();return;}
        const dropped=projects.discardDeleted(p.id);
        st[dropped?'ok':'warn'](t('passport.deleted.restored',{name:restored.name})
          +(renamed?t('passport.deleted.renamedSuffix'):'')
          +(warnings.length?t('passport.common.notesSuffix',{notes:warnings.join(' ')}):'')
          +(dropped?'':t('passport.deleted.undoKeptSuffix')));
        onChange(restored);}},t('passport.deleted.restoreButton')),
      ' ',
      el('button',{class:'btn small ghost',
        'aria-label':`${t('passport.deleted.deleteButton')}: ${str(p.name,200)||t('passport.common.untitledProject')}`,
        onclick:async()=>{
        if(busy)return;busy=true;
        if(!confirm(t('passport.deleted.confirmPermanent',{name:str(p.name,200)}))){
          busy=false;return;}
        const r=await projects.deleteDeletedPermanently(p.id);
        st[r.ok&&r.cleanupVerified?'warn':'error'](r.ok
          ?t('passport.deleted.permanentlyDeleted',{name:str(p.name,200)})
            +(r.cleanupVerified?'':t('passport.common.cleanupUnverifiedSuffix'))
          :t('passport.deleted.permanentUnverified'));
        onChange(null);}},t('passport.deleted.deleteButton')));
  })));
  return section;
}

export async function renderPassport(root,projectId){
  const st=statusBox();
  root.append(
    el('p',{class:'eyebrow'},t('passport.common.publishingPassport')),
    el('h1',{},t('passport.common.publishingPassport')),
    el('p',{},t('passport.page.intro')),
    el('p',{class:'hint'},t('passport.page.howItWorks')),
    st.box);
  const wrap=el('div',{class:'passport'});
  root.append(wrap);
  let project=null,renderToken=0,assetBusy=false;
  try{
    const list=await loadProjects();
    project=list.find(p=>p.id===projectId)||list[0]||null;
    if(degradedLoadWarning()||sourcesCapWarning())
      st.warn([degradedLoadWarning(),sourcesCapWarning()]
        .filter(Boolean).join(' '));
    else if(projectId&&project&&project.id!==projectId)
      st.warn(t('passport.page.projectNotFound'));
  }catch(e){st.error(t('passport.common.projectsLoadFailedStorage',
    {error:e.message||e}));}

  const render=async()=>{
    const token=++renderToken;
    let list;
    try{list=await loadProjects();}
    catch(e){if(token===renderToken)st.error(t('passport.common.projectsLoadFailed',{error:e.message||e}));return;}
    if(token!==renderToken)return; // a newer render superseded this one
    if(project)project=list.find(p=>p.id===project.id)||project;
    const focusKey=captureFocus(wrap);
    wrap.replaceChildren();
    // Rebuild below is synchronous; restore focus to the equivalent
    // control afterwards instead of dropping it to <body>.
    setTimeout(()=>restoreFocus(wrap,focusKey),0);
    const nameInput=textInput('',{placeholder:t('passport.page.newProjectName'),
      maxlength:200});
    let creating=false;
    const presetSel=selectInput(availablePresets().map(p=>[p.id,p.name]));
    wrap.append(el('div',{class:'controls'},
      field(t('passport.page.newProjectName'),nameInput),
      field(t('passport.page.workflowPreset'),presetSel),
      el('button',{class:'btn primary',onclick:async()=>{
        if(creating)return;creating=true; // double-click: one project
        project=normalizeProject(newProject(
          nameInput.value.trim()||t('passport.common.untitledProject'),
          presetSel.value)).project;
        project.presetVersion=presetVersionOf(presetOf(project));
        project.checklist=DEFAULT_CHECKLIST.map(label=>({label,done:false}));
        pushHistory(project,t('passport.history.projectCreated'));
        if(await persistProject(project,st))
          st.ok(t('passport.page.projectCreated',{name:project.name}));
        render();}},t('passport.page.createProject'))));
    if(list.length){
      const sel=selectInput(list.map(p=>[p.id,
        t('passport.page.openProjectOption',{name:p.name,count:p.assets.length})]),
        project?.id);
      sel.addEventListener('change',()=>{project=list.find(p=>p.id===sel.value)||null;render();});
      wrap.append(el('div',{class:'controls'},field(t('passport.page.openProject'),sel)));
    }
    if(!project){
      wrap.append(el('p',{},t('passport.page.createToStart')),
        deletedProjectsSection(st,restored=>{if(restored)project=restored;render();},2));
      return;
    }
    const preset=presetOf(project);
    const summary=summarizeChecks(project.checks);
    const rename=textInput(project.name,{maxlength:200});
    const presetChange=selectInput(availablePresets().map(p=>[p.id,p.name]),preset?.id);
    wrap.append(el('div',{class:'passport-card'},
      el('div',{class:'passport-head'},el('div',{},
        el('p',{class:'eyebrow'},t('passport.common.publishingPassport')),
        el('h2',{},project.name),
        el('p',{class:'hint'},t('passport.card.idLine',
            {id:project.id,
             preset:preset?preset.name
               :t('passport.card.presetUnknown',{presetId:project.presetId}),
             guidance:presetVersionOf(preset)})
          +(project.presetVersion&&project.presetVersion!==presetVersionOf(preset)
            ?t('passport.card.createdUnderSuffix',{version:project.presetVersion}):'')),
        el('p',{class:'hint'},preset
          ?(preset.guidance||t('passport.card.customPreset'))
          :t('passport.card.choosePreset')),
        el('p',{class:'hint'},t('passport.card.datesLine',
          {created:fmtDate(project.createdAt),updated:fmtDate(project.updatedAt),
           imported:project.importedAt
             ?t('passport.card.importedSuffix',{at:fmtDate(project.importedAt)}):'',
           count:project.assets.length,
           size:formatBytes(project.assets.reduce((s,a)=>s+a.size,0)),
           checks:summary.total?t('passport.card.checksSuffix',
               {list:Object.entries(summary.counts).filter(([,n])=>n)
                 .map(([s,n])=>`${s} ${n}`).join(', ')})
             :t('passport.card.checksNotRunSuffix')}))),
        el('div',{class:'passport-seal','aria-hidden':'true'},'F')),
      el('div',{class:'controls'},field(t('passport.card.renameProject'),rename),
        el('button',{class:'btn',onclick:async()=>{
          const next=rename.value.trim();
          if(!next||next===project.name){st.warn(t('passport.card.renameDifferent'));return;}
          project.name=next;invalidateChecks(project);
          pushHistory(project,t('passport.history.projectRenamed'));
          if(await persistProject(project,st))st.ok(t('passport.card.renamed'));
          render();}},t('passport.card.rename')),
        field(t('passport.card.changePreset'),presetChange),
        el('button',{class:'btn',onclick:async()=>{
          if(presetChange.value===project.presetId){st.warn(t('passport.card.presetAlready'));return;}
          project.presetId=presetChange.value;
          project.presetVersion=presetVersionOf(availablePresets().find(x=>x.id===presetChange.value));
          invalidateChecks(project);pushHistory(project,t('passport.history.presetChanged'));
          if(await persistProject(project,st))st.ok(t('passport.card.presetChanged'));
          render();}},t('passport.card.applyPreset')),
        el('button',{class:'btn ghost',onclick:async()=>{
          if(!confirm(t('passport.card.confirmDelete',
            {name:project.name,days:DELETED_PROJECT_LIMITS.retentionDays})))return;
          const target=project;
          const r=await projects.removeWithUndo(target);
          if(!r.ok){
            // No undo copy could be kept: never delete silently without
            // it — permanent delete needs its own explicit confirmation.
            st.error(t('passport.card.notDeleted',{reason:r.reason}));
            if(confirm(t('passport.card.confirmPermanent'))){
              let removed=true;
              try{removed=await projects.remove(target.id);}
              catch(e){st.error(t('passport.card.deleteFailed',{error:e.message||e}));return;}
              project=null;
              st.warn(removed?t('passport.card.permanentlyDeleted')
                :t('passport.card.deletedUnverified'));
              render();
            }
            return;
          }
          project=null;
          st.warn(t('passport.card.deleted',
              {name:target.name,expiresAt:fmtDate(r.expiresAt)})
            +(r.evicted?t('passport.card.evictedSuffix',{count:r.evicted}):'')
            +(r.cleanupVerified?'':t('passport.common.cleanupUnverifiedSuffix')));
          render();}},t('passport.card.deleteProject')))));
    const warnings=projectWarnings(project);
    if(warnings.length)wrap.append(el('h3',{},t('passport.page.warningsHeading')),
      el('ul',{},warnings.map(w=>el('li',{},w))));
    // Round 39: asset-hash progress + Cancel; cancelling keeps
    // fully-inspected assets, drops the half-inspected one.
    const assetProg=progressBar();
    let assetController=null;
    const assetCancelBtn=el('button',{class:'btn ghost',disabled:true,
      // Do not disable on press/finish: disabling the focused
      // button drops focus to <body> before render() can restore
      // it. Abort is idempotent; the rebuilt button starts disabled.
      onclick:()=>assetController?.abort()},
      t('passport.assets.cancelInspecting'));
    wrap.append(el('p',{class:'hint'},t('passport.assets.addHint',
        {mb:String(PASSPORT_LIMITS.pdfPageCountMB)})),
      el('p',{class:'hint'},t('passport.assets.largeHint',{
        limit:formatLimitMB(PASSPORT_LIMITS.assetFileMB),
        audio:String(PASSPORT_LIMITS.audioDecodeMB),
        caption:String(PASSPORT_LIMITS.captionInspectMB),
        pdf:String(PASSPORT_LIMITS.pdfPageCountMB),
        media:formatLimitMB(PASSPORT_LIMITS.videoDecodeMB)})),
      filePicker({label:t('passport.assets.addLabel'),multiple:true,
      limitMB:PASSPORT_LIMITS.assetFileMB,onFiles:async files=>{
      // One inspection run at a time: a second drop mid-run would
      // share the cancel controller/progress and persist a stale
      // project object over edits made meanwhile.
      if(assetBusy){st.warn(t('passport.assets.inspecting'));return;}
      assetBusy=true;
      const target=project; // inspection is async; the open project may change
      try{
        let chosen=validateFiles(files,{limitMB:PASSPORT_LIMITS.assetFileMB});
        st.info(t('passport.assets.inspecting'));
        const known=new Set(target.assets.map(a=>a.sha256).filter(Boolean));
        let added=0,duplicates=0,cancelled=false;const failures=[];
        // Enforce the asset cap before inspecting: pushing past it
        // persisted records that reload normalisation then silently
        // truncated away.
        const slots=Math.max(0,PASSPORT_LIMITS.maxAssets-target.assets.length);
        if(chosen.length>slots){
          failures.push(t('passport.normalize.assetsTruncated',
            {max:PASSPORT_LIMITS.maxAssets}));
          chosen=chosen.slice(0,slots);
        }
        assetController=new AbortController();
        assetCancelBtn.disabled=false;
        const totalBytes=chosen.reduce((sum,f)=>sum+f.size,0);
        let doneBytes=0;
        try{
          for(const f of chosen){
            st.info(t('passport.assets.inspectingFile',
              {name:f.name,size:formatBytes(f.size)}));
            try{
              const asset=await inspectAsset(f,{
                signal:assetController.signal,
                onProgress:d=>assetProg.set(doneBytes+d,
                  totalBytes||1)});
              if(asset.sha256&&known.has(asset.sha256))duplicates++;
              if(asset.sha256)known.add(asset.sha256);
              target.assets.push(asset);added++;
            }catch(e){
              if(e?.code==='cancelled'||e?.name==='AbortError'){
                cancelled=true;break;}
              failures.push(`${f.name}: ${e.message||e}`);}
            doneBytes+=f.size;
            assetProg.set(doneBytes,totalBytes||1);
          }
        }finally{
          assetProg.done();
          assetController=null;}
        let saved=true;
        if(added){invalidateChecks(target);
          pushHistory(target,t('passport.history.assetsAdded',{count:added}));
          saved=await persistProject(target,st);}
        st[cancelled||failures.length||!saved||project!==target
            ?'warn':'ok'](
          (cancelled?t('passport.assets.inspectCancelled',
              {count:added})+' ':'')
          +t('passport.assets.added',{count:added,
            into:project!==target
              ?t('passport.assets.addedIntoSuffix',{name:target.name}):''})
          +(duplicates?t('passport.assets.duplicatesSuffix',{count:duplicates}):'')
          +(failures.length?t('passport.assets.failedSuffix',
              {list:failures.join('; ')}):'')
          +(saved?'':t('passport.common.saveUnverifiedSuffix')));
        render();
      }catch(e){st.error(e.message);}finally{assetBusy=false;}}}),
      el('div',{class:'controls'},assetCancelBtn),assetProg.wrap);
    if(project.assets.length){
      // Round 20 §20: drag-reorder + Move up/Move down. The sort UI is
      // a row of action buttons, not a persistent select, so after a
      // manual move nothing falsely claims a sort is still applied:
      // the hint names the stored order, the move announcement calls
      // it manual/custom, and pressing a Sort button replaces the
      // order wholesale (history records which happened last).
      let dragAssetId=null;
      // Drag feedback is a transient inline outline/opacity, cleared
      // on leave/drop/end: the CSS gzip guard has 17 B of headroom
      // (13,183 of 13,200, node zlib gzip-9), so even one marked
      // Round 20 rule would bust it. The dragging/drag-over classes
      // stay as hooks if the budget is ever raised.
      const markDragOver=(node,on)=>{
        node.classList.toggle('drag-over',on);
        node.style.outline=on?'2px solid var(--accent-text)':'';
        node.style.outlineOffset=on?'2px':'';};
      const applyAssetMove=async(assetId,toIndex,focusDir=null)=>{
        const result=moveAsset(project,assetId,toIndex);
        if(!result.ok){st.error(result.error);return;}
        const label=assetDisplayLabel(result.asset);
        if(!result.changed){
          // No re-render, so focus stays exactly where the user is.
          st.warn(t('passport.assets.alreadyAtPosition',
            {label,position:result.position,total:result.total}));
          return;}
        const saved=await persistProject(project,st);
        // st is the aria-live statusBox, so this announces the new
        // position to assistive technology as well as showing it.
        st[saved?'ok':'warn'](t('passport.assets.moved',
            {label,position:result.position,total:result.total})
          +(saved?'':t('passport.common.saveUnverifiedSuffix')));
        await render();
        if(focusDir)setTimeout(()=>{ // queued after render's focus restore
          const btn=[...wrap.querySelectorAll('[data-asset-move]')]
            .find(n=>n.dataset.assetMove===assetId
              &&n.dataset.assetMoveDir===focusDir);
          if(btn)btn.focus({preventScroll:true});},0);
      };
      wrap.append(el('h3',{},t('passport.assets.inventoryHeading')),
        el('p',{class:'hint'},t('passport.assets.displayNameHint')),
        el('p',{class:'hint'},t('passport.assets.orderHint')),
        dataTable([t('passport.assets.colAsset'),t('passport.assets.colKind'),
            t('passport.assets.colSize'),t('passport.assets.colAdded'),
            t('passport.assets.colKeyFacts'),t('passport.assets.colSha256')],
          project.assets.map(a=>[assetDisplayLabel(a),a.kind,formatBytes(a.size),fmtDate(a.addedAt),
            factText(a),a.sha256?a.sha256.slice(0,12)+'…'
              :t('passport.common.notRecorded')])),
        el('div',{class:'controls'},['name','kind','size','added'].map(key=>
          el('button',{class:'btn small ghost',onclick:async()=>{
            project.assets=sortAssets(project.assets,key);
            invalidateChecks(project);
            pushHistory(project,t('passport.history.assetsSorted',{key}));
            const saved=await persistProject(project,st);
            st[saved?'ok':'warn'](t('passport.assets.sorted',{key})
              +(saved?'':t('passport.assets.sortSaveFailedSuffix')));
            render();}},t('passport.assets.sortBy',{key})))),
        ...project.assets.map((a,i)=>{
          const displayInput=textInput(sanitizeDisplayName(a.displayName)||'',
            {maxlength:PASSPORT_LIMITS.maxAssetDisplayName,
             placeholder:t('passport.assets.displayNamePlaceholder'),
             'aria-label':t('passport.assets.displayNameAria',
               {position:i+1,name:a.name})});
          const applyDisplayName=async raw=>{
            const result=renameAssetDisplayName(project,a.id,raw);
            if(!result.ok){st.error(result.error);return;}
            if(!result.changed){
              st.warn(result.displayName
                ?t('passport.assets.alreadyDisplayName',
                  {displayName:result.displayName,name:a.name})
                :t('passport.assets.noDisplayNameToClear',{name:a.name}));
              return;}
            const saved=await persistProject(project,st);
            const cleaned=typeof raw==='string'&&raw.trim()
              &&result.displayName!==raw.trim();
            st[saved?'ok':'warn']((result.displayName
              ?t('passport.assets.displayNameSet',
                {displayName:result.displayName,name:a.name})
              :t('passport.assets.displayNameCleared',{name:a.name}))
              +(cleaned?t('passport.assets.savedCleanedSuffix',
                {max:String(PASSPORT_LIMITS.maxAssetDisplayName)}):'')
              +t('passport.assets.notRenamedSuffix')
              +(saved?'':t('passport.common.saveUnverifiedSuffix')));
            render();
          };
          displayInput.addEventListener('keydown',e=>{
            if(e.key==='Enter'){e.preventDefault();
              applyDisplayName(displayInput.value);}});
          // Move buttons are never disabled at the ends: pressing one
          // there is an honest no-op that says so and keeps check
          // results (and focus), instead of a dead control. The label
          // names the asset but not its position, so it is stable
          // across the move for focus restore; dataset carries the id
          // for exact refocus when two assets share a label.
          const moveBtn=(dir,delta,text)=>el('button',
            {class:'btn small ghost',
             'aria-label':t('passport.assets.moveAria',
               {action:text,label:assetDisplayLabel(a)}),
             dataset:{assetMove:a.id,assetMoveDir:dir},
             onclick:()=>applyAssetMove(a.id,i+delta,dir)},text);
          return el('div',{class:'controls asset-row',draggable:'true',
            role:'group',
            'aria-label':t('passport.assets.rowAria',
              {position:i+1,total:project.assets.length,
               label:assetDisplayLabel(a)}),
            dataset:{assetId:a.id},
            ondragstart:e=>{
              // Dragging from a control must edit/click, not reorder.
              if(e.target.closest?.('input,button,textarea,select,a')){
                e.preventDefault();return;}
              dragAssetId=a.id;
              if(e.dataTransfer){e.dataTransfer.effectAllowed='move';
                try{e.dataTransfer.setData('text/plain',a.id);}
                catch{/* the closure id above is authoritative */}}
              e.currentTarget.classList.add('dragging');
              e.currentTarget.style.opacity='.55';},
            ondragover:e=>{
              if(!dragAssetId)return; // external drags/files are not ours
              e.preventDefault();
              if(e.dataTransfer)e.dataTransfer.dropEffect='move';
              if(dragAssetId!==a.id)markDragOver(e.currentTarget,true);},
            ondragleave:e=>markDragOver(e.currentTarget,false),
            ondrop:e=>{
              if(!dragAssetId)return;
              e.preventDefault();
              const draggedId=dragAssetId;dragAssetId=null;
              markDragOver(e.currentTarget,false);
              applyAssetMove(draggedId,i);},
            ondragend:e=>{dragAssetId=null;
              e.currentTarget.classList.remove('dragging');
              e.currentTarget.style.opacity='';
              markDragOver(e.currentTarget,false);}},
            el('span',{class:'hint'},t('passport.assets.positionHint',
              {position:i+1,total:project.assets.length})),
            field(t('passport.assets.displayNameField',
              {label:assetDisplayLabel(a)}),displayInput),
            el('button',{class:'btn small',
              'aria-label':t('passport.assets.setDisplayNameAria',
                {position:i+1,name:a.name}),
              onclick:()=>applyDisplayName(displayInput.value)},
              t('passport.assets.setDisplayName')),
            el('button',{class:'btn small ghost',
              'aria-label':t('passport.assets.clearDisplayNameAria',
                {position:i+1,name:a.name}),
              onclick:()=>applyDisplayName(null)},
              t('passport.assets.clearDisplayName')),
            moveBtn('up',-1,t('passport.assets.moveUp')),
            moveBtn('down',1,t('passport.assets.moveDown')));
        }),
        el('div',{class:'controls'},project.assets.flatMap((a,i)=>[
          el('button',{class:'btn small ghost',onclick:async()=>{
            const idx=project.assets.indexOf(a); // stale index could cut another asset
            if(idx<0)return;
            const wasThumbnail=project.thumbnailAssetId===a.id;
            project.assets.splice(idx,1);
            if(wasThumbnail)project.thumbnailAssetId=null;
            invalidateChecks(project);
            pushHistory(project,t('passport.history.assetRemoved',
                {label:assetDisplayLabel(a)})
              +(wasThumbnail?t('passport.history.thumbnailClearedSuffix'):''));
            const saved=await persistProject(project,st);
            st[saved?'warn':'error'](t('passport.assets.removed',
                {label:assetDisplayLabel(a)})
              +(wasThumbnail?t('passport.assets.removedThumbnailSuffix'):'')
              +(saved?'':t('passport.assets.removalSaveFailedSuffix')));
            render();}},t('passport.assets.removeButton',
              {label:assetDisplayLabel(a)})),
          ...(a.kind==='image'?[el('button',{class:'btn small ghost',
            'aria-pressed':project.thumbnailAssetId===a.id?'true':'false',
            onclick:async()=>{
              const marking=project.thumbnailAssetId!==a.id;
              project.thumbnailAssetId=marking?a.id:null;
              invalidateChecks(project);
              pushHistory(project,marking
                ?t('passport.history.thumbnailDesignated',
                  {label:assetDisplayLabel(a)})
                :t('passport.history.thumbnailDesignationCleared'));
              const saved=await persistProject(project,st);
              st[saved?'ok':'warn'](marking
                ?t('passport.assets.thumbnailMarked',{label:assetDisplayLabel(a)})
                :t('passport.assets.thumbnailUnmarked')
                +(saved?'':t('passport.common.saveUnverifiedShortSuffix')));
              render();}},
            project.thumbnailAssetId===a.id
              ?t('passport.assets.thumbnailUnmarkButton',
                {label:assetDisplayLabel(a)})
              :t('passport.assets.thumbnailMarkButton',
                {label:assetDisplayLabel(a)}))]:[]),
        ])));
      if(project.assets.some(a=>a.kind==='image')){
        const thumb=thumbnailInspection(project);
        wrap.append(el('h3',{},t('passport.assets.thumbnailHeading')),
          el('p',{class:'hint'},thumbnailDetail(thumb)
            +t('passport.assets.thumbnailHintSuffix')));
      }
    }
    // Image optimization records: explicit import of records the user
    // saved in Image Studio I01/I05. Nothing is matched or written
    // until the import button is clicked.
    if(project.assets.some(a=>a.kind==='image')){
      const stored=loadOptRecords();
      wrap.append(el('h3',{},t('passport.opt.heading')),
        el('p',{class:'hint'},t('passport.opt.hint')),
        el('p',{class:'hint'},stored.ok
          ?t('passport.opt.storedCount',{count:stored.records.length})
          :t('passport.opt.storedUnreadable',{error:stored.error})),
        el('div',{class:'controls'},
          el('button',{class:'btn',onclick:async()=>{
            const loaded=loadOptRecords();
            if(!loaded.ok){
              st.error(t('passport.opt.importFailed',{error:loaded.error}));
              return;}
            if(!loaded.records.length){
              st.warn(t('passport.opt.noneStored'));
              return;}
            const report=applyOptRecordsToProject(project,loaded.records);
            const nameOnlyNames=report.details
              .filter(d=>d.match==='name-only')
              .map(d=>assetDisplayLabel({name:d.asset,displayName:d.displayName}));
            const summary=t('passport.opt.summary',
                {matched:report.matched,exact:report.exact,
                 nameOnly:report.nameOnly,unmatched:report.unmatched,
                 ambiguous:report.ambiguous})
              +(nameOnlyNames.length
                ?t('passport.opt.nameOnlySuffix',{list:nameOnlyNames.join(', ')}):'');
            if(!report.matched){
              st.warn(t('passport.opt.noneApplied',{summary}));
              return;}
            invalidateChecks(project);
            pushHistory(project,t('passport.history.optImported',
              {matched:report.matched,exact:report.exact,
               nameOnly:report.nameOnly}));
            const saved=await persistProject(project,st);
            st[saved?'ok':'warn'](t('passport.opt.imported',{summary})
              +(saved?'':t('passport.common.saveUnverifiedSuffix')));
            render();}},t('passport.opt.importButton')),
          el('button',{class:'btn ghost',onclick:()=>{
            if(!confirm(t('passport.opt.confirmClear')))return;
            const res=clearOptRecords();
            if(res.ok)st.ok(t('passport.opt.cleared'));
            else st.error(t('passport.opt.clearFailed',{error:res.error}));
            render();}},t('passport.opt.clearButton'))));
    }
    // Checklist
    wrap.append(el('h3',{},t('passport.checklist.heading')));
    if(!project.checklist.length){
      wrap.append(el('p',{class:'hint'},t('passport.checks.checklistEmpty')),
        el('div',{class:'controls'},el('button',{class:'btn',onclick:async()=>{
          project.checklist=DEFAULT_CHECKLIST.map(label=>({label,done:false}));
          invalidateChecks(project);await persistProject(project,st);render();
        }},t('passport.checklist.addDefault'))));
    }
    wrap.append(...project.checklist.map((item,i)=>{
      const box=el('input',{type:'checkbox',checked:item.done||undefined});
      box.onchange=async()=>{
        item.done=box.checked;const hadChecks=Object.keys(project.checks).length>0;
        invalidateChecks(project);await persistProject(project,st);
        if(hadChecks){st.warn(t('passport.checklist.changed'));render();}
      };
      return el('div',{class:'controls'},
        el('label',{class:'check-row'},box,item.label),
        el('button',{class:'btn small ghost',
          'aria-label':t('passport.checklist.removeAria',{label:item.label}),
          onclick:async()=>{const idx=project.checklist.indexOf(item);
            if(idx<0)return;project.checklist.splice(idx,1);invalidateChecks(project);
            await persistProject(project,st);render();}},
          t('passport.common.remove')));
    }));
    const newItem=textInput('',{placeholder:t('passport.checklist.newItem'),
      maxlength:200});
    wrap.append(el('div',{class:'controls'},
      field(t('passport.checklist.addItemField'),newItem),
      el('button',{class:'btn',onclick:async()=>{
        const label=newItem.value.trim();
        if(!label){st.warn(t('passport.checklist.enterFirst'));return;}
        if(project.checklist.length>=PASSPORT_LIMITS.maxChecklist){
          st.error(t('passport.checklist.limitReached',
            {max:String(PASSPORT_LIMITS.maxChecklist)}));return;}
        project.checklist.push({label,done:false});invalidateChecks(project);
        await persistProject(project,st);render();}},
        t('passport.checklist.addItem'))));
    // Sources
    wrap.append(el('h3',{},t('passport.sources.heading')),
      el('p',{class:'hint'},t('passport.sources.hint')));
    if(project.sources.length)wrap.append(
      dataTable([t('passport.assets.colAsset'),t('passport.sources.colOrigin'),
          t('passport.sources.colLicence'),t('passport.sources.colAttribution'),
          t('passport.sources.colRecorded')],
        project.sources.map(s=>[s.asset,s.origin,s.licence,s.attribution,fmtDate(s.recordedAt)])),
      el('div',{class:'controls'},project.sources.map((s,i)=>
        el('button',{class:'btn small ghost',onclick:async()=>{
          const idx=project.sources.indexOf(s);if(idx<0)return;
          project.sources.splice(idx,1);invalidateChecks(project);
            await persistProject(project,st);render();}},
          t('passport.sources.removeRecord',{asset:String(s.asset||i+1)})))));
    const srcAsset=textInput('',{maxlength:300}),srcOrigin=textInput('',{maxlength:500}),
      srcLicence=textInput('',{maxlength:300}),srcAttr=textInput('',{maxlength:500});
    wrap.append(el('div',{class:'controls'},
      field(t('passport.sources.assetName'),srcAsset),
      field(t('passport.sources.originField'),srcOrigin),
      field(t('passport.sources.colLicence'),srcLicence),
      field(t('passport.sources.attributionField'),srcAttr),
      el('button',{class:'btn',onclick:async()=>{
        if(!srcAsset.value.trim()){st.error(t('passport.sources.assetRequired'));return;}
        // Refuse at the cap instead of truncating on next load.
        if(project.sources.length>=PASSPORT_LIMITS.maxSources){
          st.error(sourcesLimitNote(1));return;}
        project.sources.push({asset:srcAsset.value.trim(),origin:srcOrigin.value.trim(),
          licence:srcLicence.value.trim(),attribution:srcAttr.value.trim(),
          recordedAt:new Date().toISOString()});
        invalidateChecks(project);pushHistory(project,t('passport.history.sourceAdded'));
        if(await persistProject(project,st))st.ok(t('passport.sources.added'));
        render();}},t('passport.sources.addButton')),
      el('button',{class:'btn ghost',onclick:async()=>{
        let entries=[];
        try{entries=JSON.parse(localStorage.getItem('finalora:sources')||'[]');}
        catch{st.error(t('passport.sources.e09Corrupted'));return;}
        if(!Array.isArray(entries)){
          st.error(t('passport.sources.e09Shape'));return;}
        if(!entries.length){
          st.warn(t('passport.sources.e09None'));return;}
        const key=s=>[s.asset,s.origin,s.licence].join('|');
        const existing=new Set(project.sources.map(key));
        let added=0,droppedCap=0;
        for(const e of entries){
          if(!isObj(e))continue;
          const rec={asset:str(e.asset,300),origin:str(e.origin,500),
            licence:str(e.licence,300),attribution:str(e.attribution,500),
            recordedAt:isoOrNull(e.recordedAt)};
          if(!rec.asset||existing.has(key(rec)))continue;
          // Seen either way: a repeat is not another drop.
          existing.add(key(rec));
          if(project.sources.length>=PASSPORT_LIMITS.maxSources){
            droppedCap++;continue;}
          project.sources.push(rec);added++;
        }
        const capNote=droppedCap?sourcesLimitNote(droppedCap):'';
        // No-op import must not invalidate checks/write history.
        if(!added){st.warn(capNote||t('passport.sources.alreadyPresent'));
          render();return;}
        invalidateChecks(project);
        pushHistory(project,t('passport.history.sourcesImported',{count:added}));
        const saved=await persistProject(project,st);
        st[saved&&!droppedCap?'ok':'warn'](
          t('passport.sources.imported',{count:added})
          +(capNote?' '+capNote:'')
          +(saved?'':t('passport.common.saveUnverifiedSuffix')));
        render();}},t('passport.sources.importButton'))));
    // Metadata decision
    const metaSel=selectInput([['',t('passport.metadata.notRecorded')],
      ['removed',t('passport.metadata.removed')],
      ['retained',t('passport.metadata.retained')],
      ['not-applicable',t('passport.metadata.notApplicable')]],
      project.metadataDecision);
    wrap.append(el('div',{class:'controls'},field(t('passport.metadata.field'),metaSel),
      el('button',{class:'btn',onclick:async()=>{
        project.metadataDecision=metaSel.value;invalidateChecks(project);
        pushHistory(project,t('passport.history.metadataRecorded'));
        if(await persistProject(project,st))st.ok(t('passport.metadata.recorded'));
        render();
      }},t('passport.metadata.recordButton'))));
    // Checks
    wrap.append(el('div',{class:'controls'},
      el('button',{class:'btn primary',onclick:async()=>{
        if(!presetOf(project)){st.error(t('passport.checkRun.choosePreset'));return;}
        project.checks=runChecks(project);
        pushHistory(project,t('passport.history.checksRan'));
        const saved=await persistProject(project,st);
        const s=summarizeChecks(project.checks);
        st[saved?'ok':'warn'](t('passport.checkRun.executed',
            {list:Object.entries(s.counts).filter(([,n])=>n)
              .map(([k,n])=>`${k} ${n}`).join(', ')})
          +(saved?'':t('passport.checkRun.saveFailedSuffix')));
        render();}},t('passport.checkRun.runButton'))));
    const checkEntries=Object.entries(project.checks||{});
    if(checkEntries.length){
      wrap.append(el('h3',{},t('passport.checkRun.resultsHeading')),
        el('div',{class:'table-wrap',role:'region',tabindex:0,
          'aria-label':t('passport.checkRun.resultsAria')},
          el('table',{class:'result-table'},
          el('thead',{},el('tr',{},[t('passport.checkRun.colCheck'),
            t('passport.checkRun.colState'),t('passport.checkRun.colDetail'),
            t('passport.checkRun.colChecked'),''].map(x=>el('th',{scope:'col'},x)))),
          el('tbody',{},checkEntries.map(([id,c])=>el('tr',{},
            el('td',{},Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id),el('td',{},stateBadge(c.state)),
            el('td',{},c.detail),el('td',{},fmtDate(c.checkedAt)),
            el('td',{},el('button',{class:'btn small ghost',
              'aria-label':t('passport.checkRun.rerunAria',
                {label:Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id}),
              onclick:async()=>{
                const fresh=runChecks(project,new Date(),id);
                if(!fresh[id]){st.error(t('passport.checkRun.notInPreset'));return;}
                project.checks={...project.checks,...fresh};
                pushHistory(project,t('passport.history.checkReran',{id}));
                const saved=await persistProject(project,st);
                st[saved?'ok':'warn'](t('passport.checkRun.reran',
                    {state:fresh[id].state})
                  +(saved?'':t('passport.common.saveUnverifiedShortSuffix')));
                render();}},t('passport.checkRun.rerunButton')))))))),
        el('p',{class:'hint'},t('passport.checkRun.guidanceHint',
          {guidance:presetVersionOf(preset)})));
    }
    // Export
    const base=exportBaseName(project.name);
    let exportBusy=false;
    const exportFlow=async(kinds,makeFile,success)=>{
      if(exportBusy)return; // double-click: one download, one mark
      exportBusy=true;
      try{await exportOnce(kinds,makeFile,success);}
      finally{exportBusy=false;}
    };
    const exportOnce=async(kinds,makeFile,success)=>{
      // Round 44: load the lazy builders first. A load failure is
      // surfaced with the same export-failed error and nothing is
      // marked or persisted; createLazyLoader does not cache the
      // rejection, so pressing the button again genuinely retries.
      let builders;
      try{builders=await loadPassportExports();}
      catch(e){
        st.error(t('passport.export.failed',{error:e.message||e}));
        return;
      }
      // Mark first so the exported manifest/report truthfully includes
      // this export — but if building or downloading the file fails,
      // roll the marks (and any check they flipped to Passed) back and
      // persist the rollback, so a failed export never leaves a
      // persisted pass for a file that does not exist.
      const snapshot=snapshotExportState(project);
      markExport(project,kinds);
      try{makeFile(builders);}
      catch(e){
        restoreExportState(project,snapshot);
        await persistProject(project,st);
        st.error(t('passport.export.failed',{error:e.message||e}));
        render();return;
      }
      const saved=await persistProject(project,st);
      st[saved?'ok':'warn'](success
        +(saved?'':t('passport.export.saveUnverifiedSuffix')));
      render();
    };
    wrap.append(el('h3',{},t('passport.export.heading')),
      el('p',{class:'hint'},t('passport.export.hint')),
      el('div',{class:'controls'},
      el('button',{class:'btn primary',onclick:()=>exportFlow(['manifest'],({buildManifest})=>{
        downloadText(JSON.stringify(buildManifest(project),null,2),
          `${base}-passport.json`,'application/json');},
        t('passport.export.jsonDownloaded'))},t('passport.export.jsonButton')),
      el('button',{class:'btn primary',onclick:()=>exportFlow(['report'],({buildPassportPdf})=>{
        downloadBlob(new Blob([buildPassportPdf(project)],
          {type:'application/pdf'}),`${base}-passport.pdf`);},
        t('passport.export.pdfDownloaded'))},t('passport.export.pdfButton')),
      el('button',{class:'btn',onclick:()=>exportFlow(['inventory'],({buildInventoryCsv})=>{
        downloadText(buildInventoryCsv(project),`${base}-inventory.csv`,'text/csv');},
        t('passport.export.inventoryDownloaded'))},
        t('passport.export.inventoryButton')),
      el('button',{class:'btn',onclick:()=>exportFlow(['summary'],({buildSummaryCsv})=>{
        downloadText(buildSummaryCsv(project),`${base}-passport-summary.csv`,'text/csv');},
        t('passport.export.summaryDownloaded'))},
        t('passport.export.summaryButton')),
      el('button',{class:'btn',onclick:()=>exportFlow(['report'],({buildReportHtml})=>{
        downloadText(buildReportHtml(project),`${base}-passport.html`,'text/html');},
        t('passport.export.htmlDownloaded'))},t('passport.export.htmlButton')),
      el('button',{class:'btn',onclick:()=>exportFlow(['manifest','inventory','report','package'],
        ({buildManifest,buildInventoryCsv,buildSummaryCsv,buildReportHtml,
          buildPassportPdf,buildSourcesCsv,buildPackageReadme})=>{
        const enc=new TextEncoder(),manifest=buildManifest(project);
        downloadBlob(createZipBlob([
          {name:'passport.json',data:enc.encode(JSON.stringify(manifest,null,2))},
          {name:'inventory.csv',data:enc.encode('\uFEFF'+buildInventoryCsv(project))}, // BOM: Excel UTF-8
          {name:'passport-summary.csv',data:enc.encode('\uFEFF'+buildSummaryCsv(project))},
          {name:'report.html',data:enc.encode(buildReportHtml(project))},
          {name:'report.pdf',data:buildPassportPdf(project)},
          ...(project.sources.length?[{name:'sources.csv',data:enc.encode('\uFEFF'+buildSourcesCsv(project))}]:[]),
          {name:'README.txt',data:enc.encode(
            buildPackageReadme(project,manifest))},
        ]),`${base}-passport-package.zip`);},
        t('passport.export.zipDownloaded'))},
        t('passport.export.zipButton'))));
    if(project.history.length)wrap.append(el('h3',{},t('passport.history.heading')),
      el('p',{class:'hint'},t('passport.history.showing',
        {shown:Math.min(10,project.history.length),
         total:project.history.length})),
      el('ul',{},project.history.slice(-10).map(hx=>
        el('li',{},t('passport.history.entry',
          {at:fmtDate(hx.at),event:hx.event})))));
    wrap.append(el('h3',{},t('passport.limitations.heading')),
      el('ul',{},PASSPORT_LIMITATIONS.map(l=>el('li',{},l))),
      deletedProjectsSection(st,restored=>{if(restored)project=restored;render();}));
  };
  await render();
}

// Truthful one-line report of what an import did with folders/tags.
export function describeOrganizeImport(organize,result){
  if(!organize?.present)return t('passport.organize.noneInFile');
  if(organize.unsupported)return t('passport.organize.unsupported');
  if(!organize.offered)return t('passport.organize.noneOffered');
  return t('passport.organize.applied',
      {applied:result.applied,skipped:result.skipped})
    +(result.applied&&result.savedOk===false
      ?t('passport.organize.saveFailedSuffix'):'');
}
// Apply backup folders/tags after projects save, only for copies that
// actually saved (an unsaved copy must not leave orphan metadata).
function applyOrganizeAfterImport(organize,savedIds){
  const loaded=loadOrganize();
  const pairs=(organize.idMap||[]).filter(([,newId])=>savedIds.has(newId));
  const result=applyImportedOrganize(loaded.state,organize,pairs);
  // Unreadable existing organisation is never overwritten by an import.
  const savedOk=result.applied===0||(loaded.ok&&saveOrganize(result.state));
  return {...result,savedOk};
}

export async function renderProjects(root){
  const st=statusBox();const wrap=el('div',{});
  root.append(el('p',{class:'eyebrow'},t('passport.projects.eyebrow')),
    el('h1',{},t('passport.projects.heading')),
    el('p',{},t('passport.projects.intro')),
    st.box,wrap);
  let warnedDegraded=false,importBusy=false;
  // Shared backup-import / snapshot-restore flow. Folders/tags are
  // previewed in the confirm, applied only after projects save, and
  // reported applied/skipped; existing organisation is never touched.
  const runImport=async(data,{verb,past,from,cancelled})=>{
    if(importBusy)return; // double-submit would import duplicates
    importBusy=true;
    try{
    const existing=new Set((await loadProjects()).map(p=>p.id));
    if(!degradedImportGate(lastProjectLoadError)){st.warn(cancelled);return;}
    const {projects:incoming,warnings,renamed,checksReset,organize}
      =parseProjectImport(data,existing);
    const preview=applyImportedOrganize(loadOrganize().state,organize,organize.idMap);
    const organizeLine=!organize.present
      ?t('passport.projects.organizeNoneSuffix')
      :organize.unsupported
        ?t('passport.projects.organizeUnsupportedSuffix')
        :organize.offered
          ?t('passport.projects.organizeAppliedSuffix',{count:preview.applied})
            +(preview.skipped
              ?t('passport.projects.organizeSkippedSuffix',{count:preview.skipped}):'')
          :t('passport.projects.organizeNoneOfferedSuffix');
    if(!confirm(t('passport.projects.confirmImport',
        {verb,count:incoming.length,from,
         renamed:renamed?t('passport.projects.renamedSuffix',{count:renamed}):'',
         checksReset:checksReset
           ?t('passport.projects.checksResetSuffix',{count:checksReset}):'',
         organize:organizeLine})))
      {st.warn(cancelled);return;}
    const savedIds=new Set();let saved=0;
    for(const p of incoming)if(await persistProject(p,null)){saved++;savedIds.add(p.id);}
    const applied=applyOrganizeAfterImport(organize,savedIds);
    st[saved===incoming.length&&applied.savedOk?'ok':'warn'](
      t('passport.projects.importedStatus',
        {past,saved,total:incoming.length,from})
      +describeOrganizeImport(organize,applied)
      +(warnings.length?t('passport.common.notesSuffix',
        {notes:warnings.join(' ')}):''));
    render();
    }finally{importBusy=false;}
  };
  const render=async()=>{
    let list=[];
    try{list=await loadProjects();
      // Warn once per visit; later renders follow user actions whose own
      // status message should not be overwritten by the same warning.
      if((degradedLoadWarning()||sourcesCapWarning())&&!warnedDegraded){warnedDegraded=true;st.warn([degradedLoadWarning(),sourcesCapWarning()].filter(Boolean).join(' '));}}
    catch(e){st.error(t('passport.common.projectsLoadFailed',
      {error:e.message||e}));}
    const est=await storageEstimate().catch(()=>null);
    const focusKey=captureFocus(wrap);
    wrap.replaceChildren(
      est&&est.quota>0?el('p',{class:'hint'},
        t('passport.projects.storageLine',
          {used:formatBytes(est.usage),quota:formatBytes(est.quota)})):null,
      list.length?dataTable([t('passport.projects.colProject'),
            t('passport.projects.colPreset'),t('passport.projects.colAssets'),
            t('passport.projects.colUpdated')],
        list.map(p=>[p.name,presetOf(p)?.name
            ||t('passport.projects.presetUnknown',{presetId:p.presetId}),
          p.assets.length,fmtDate(p.updatedAt)]))
        :el('p',{},degradedLoadWarning()
          ?t('passport.projects.noneReadable')
          :t('passport.projects.noneYet')),
      el('div',{class:'controls'},list.map(p=>
        el('a',{class:'btn small',href:`#/passport/${encodeURIComponent(p.id)}`},
          t('passport.projects.openButton',{name:p.name})))),
      el('div',{class:'controls'},
        el('button',{class:'btn primary',onclick:async()=>{
          try{
            const org=loadOrganize();
            const payload=buildBackupPayload(await loadProjects(),org.state);
            downloadText(JSON.stringify(payload,null,2),
              'finalora-projects-backup.json','application/json');
            const orgCount=Object.keys(payload.organize.entries).length;
            if(degradedLoadWarning())
              st.warn(t('passport.projects.backupIncomplete',
                {error:lastProjectLoadError.message}));
            else if(sourcesCapWarning())
              st.warn(sourcesCapWarning());
            else if(!org.ok)
              st.warn(t('passport.projects.backupNoOrganize'));
            else st.ok(t('passport.projects.backupDownloaded',{count:orgCount}));
          }catch(e){st.error(t('passport.projects.backupFailed',
            {error:e.message||e}));}}},
          t('passport.projects.exportButton')),
        filePicker({label:t('passport.projects.importLabel'),
          accept:'.json,application/json',
          limitMB:PASSPORT_LIMITS.importFileMB,onFiles:async files=>{
          try{
            const [f]=validateFiles(files,{limitMB:PASSPORT_LIMITS.importFileMB});
            let data;
            try{data=JSON.parse(await f.text());}
            catch{throw new Error(t('passport.projects.notJson'));}
            await runImport(data,{verb:t('passport.projects.verbImport'),
              past:t('passport.projects.pastImported'),from:'',
              cancelled:t('passport.projects.importCancelled')});
          }catch(e){st.error(t('passport.projects.importFailed',
            {error:e.message}));}}})));
    // OPFS snapshots: convenience second copy inside this browser only.
    // Evictable + cleared with site data — never a substitute for the
    // downloaded backup JSON above, and the UI says so.
    wrap.append(deletedProjectsSection(st,()=>render(),2));
    const opfsBox=el('div',{});
    wrap.append(el('h2',{},t('passport.snapshots.heading')),
      el('p',{class:'hint'},opfsSupported()
        ?t('passport.snapshots.hintSupported')
        :t('passport.snapshots.hintUnsupported')),
      opfsBox);
    if(opfsSupported()){
      const renderSnapshots=async()=>{
        let names=[];
        try{names=await listSnapshots();}
        catch(e){opfsBox.replaceChildren(el('p',{class:'hint'},
          t('passport.snapshots.listFailed',{error:e.message||e})));return;}
        const snapFocus=captureFocus(opfsBox);
        opfsBox.replaceChildren(
          el('div',{class:'controls'},
            el('button',{class:'btn',onclick:async()=>{
              try{
                const org=loadOrganize();
                const payload=buildBackupPayload(await loadProjects(),org.state,
                  {note:'OPFS snapshot (backup v3). Check states are reset on restore; '
                    +'folders/tags are applied only to the restored copies.'});
                const r=await writeSnapshot(payload);
                const orgCount=Object.keys(payload.organize.entries).length;
                st[r.pruneError||!org.ok||degradedLoadWarning()
                    ||sourcesCapWarning()?'warn':'ok'](
                  t('passport.snapshots.saved',
                    {count:r.projectCount,organize:orgCount})
                  +(degradedLoadWarning()
                    ?' '+t('passport.projects.backupIncomplete',
                      {error:lastProjectLoadError.message}):'')
                  +(sourcesCapWarning()?' '+sourcesCapWarning():'')
                  +(r.pruned.length?t('passport.snapshots.prunedSuffix',
                      {count:r.pruned.length}):'')
                  +(r.pruneError?t('passport.snapshots.pruneFailedSuffix',
                      {error:r.pruneError}):'')
                  +(!org.ok?t('passport.snapshots.organizeUnreadableSuffix'):'')
                  +t('passport.snapshots.downloadBackupSuffix'));
                renderSnapshots();
              }catch(e){st.error(t('passport.snapshots.saveFailed',
                {error:e.message||e}));}}},
              t('passport.snapshots.saveButton'))),
          names.length?el('ul',{},names.map(name=>el('li',{},name+' ',
            el('button',{class:'btn small',
              'aria-label':`${t('passport.snapshots.restoreButton')}: ${name}`,
              onclick:async()=>{
              try{
                const data=await readSnapshot(name);
                await runImport(data,{verb:t('passport.projects.verbRestore'),
                  past:t('passport.projects.pastRestored'),
                  from:t('passport.projects.fromSnapshot'),
                  cancelled:t('passport.projects.restoreCancelled')});
              }catch(e){st.error(t('passport.snapshots.restoreFailed',
                {error:e.message||e}));}}},
              t('passport.snapshots.restoreButton')),
            ' ',
            el('button',{class:'btn small ghost',
              'aria-label':`${t('passport.snapshots.deleteButton')}: ${name}`,
              onclick:async()=>{
              if(!confirm(t('passport.snapshots.confirmDelete',{name})))return;
              try{await deleteSnapshot(name);
                st.ok(t('passport.snapshots.deleted'));renderSnapshots();}
              catch(e){st.error(t('passport.snapshots.deleteFailed',
                {error:e.message||e}));}}},
              t('passport.snapshots.deleteButton')))))
            :el('p',{class:'hint'},t('passport.snapshots.none')));
        restoreFocus(opfsBox,snapFocus);
      };
      renderSnapshots();
    }
    restoreFocus(wrap,focusKey);
  };
  await render();
}
