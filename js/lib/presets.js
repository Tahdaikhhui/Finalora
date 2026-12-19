// Workflow presets + publishing guidance v1.0 (2026-12-18): Finalora
// guidance, NOT platform policy or a guarantee of acceptance. Custom
// presets are this-browser only; strict load (Round 52) refuses writes
// that would persist a readable subset over corrupt/future stored data.
export const PRESET_VERSION='Finalora guidance v1.0 · 2026-12-18';
export const PRESET_GUIDANCE_VERSION='1.0';
export const PRESET_GUIDANCE_DATE='2026-12-18';
export const PRESET_GUIDANCE_SOURCE='Finalora guidance — not platform policy and not a guarantee of acceptance.';
export const WORKFLOW_PRESETS=[
 {id:'youtube',name:'YouTube video publishing preparation',checks:['video-specs','thumbnail','captions','audio-peak','filename','hash'],
  guidance:'Landscape 16:9 master (1920×1080 or higher), thumbnail 1280×720, captions validated, audio peak below 0 dBFS with headroom.'},
 {id:'documentary',name:'Documentary delivery',checks:['video-specs','captions','audio-peak','sources','manifest','hash'],
  guidance:'Master + captions + source/licence register + manifest with hashes for archive integrity.'},
 {id:'freelancer',name:'Freelancer client handover',checks:['inventory','manifest','hash','checklist','report'],
  guidance:'Inventory, manifest, hashes and a client delivery report in one ZIP package.'},
 {id:'social-image',name:'Social media image preparation',checks:['image-size','thumbnail','filename','metadata'],
  guidance:'Correct aspect per placement, readable at small sizes, metadata removed if privacy matters.'},
 {id:'podcast',name:'Podcast audio inspection',checks:['audio-peak','audio-silence','loudness-estimate','metadata'],
  guidance:'No clipping, silence regions detected and reviewed (A05 detects; trim manually in A08), loudness reviewed in A11 BS.1770 meter (not broadcast certification).'},
 {id:'subtitle-qc',name:'Subtitle quality control',checks:['captions','reading-speed','overlaps'],
  guidance:'Valid structure, no overlaps, reading speed within your chosen limit.'},
 {id:'document',name:'Document delivery',checks:['pdf-pages','inventory','hash','checklist'],
  guidance:'Page count verified, inventory and hashes recorded, checklist complete.'},
 {id:'photography',name:'Photography asset organization',checks:['inventory','duplicates','filename','metadata','manifest'],
  guidance:'Duplicates reviewed, consistent filenames, metadata decision recorded, manifest exported.'},
];
for(const p of WORKFLOW_PRESETS){
  p.version=PRESET_VERSION;p.guidanceVersion=PRESET_GUIDANCE_VERSION;
  p.guidanceDate=PRESET_GUIDANCE_DATE;p.source=PRESET_GUIDANCE_SOURCE;
  p.custom=false;
}
export const CHECK_DEFS={
 'video-specs':'Video dimensions / aspect checked','thumbnail':'Thumbnail dimensions checked',
 'captions':'Subtitle file validated','audio-peak':'Audio peak / clipping checked',
 'filename':'Filenames reviewed','hash':'SHA-256 hashes recorded','sources':'Source & licence register present',
 'manifest':'Project manifest exported','inventory':'File inventory generated','checklist':'Delivery checklist complete',
 'report':'Client delivery report generated','image-size':'Image dimensions checked','metadata':'Metadata decision recorded',
 'audio-silence':'Silence regions reviewed','loudness-estimate':'Loudness reviewed (BS.1770)',
 'reading-speed':'Caption reading speed checked','overlaps':'Caption overlaps checked',
 'pdf-pages':'PDF page count verified','duplicates':'Duplicate files checked'};
export const CHECK_STATES=['Passed','Warning','Failed','Not tested','Unsupported','Not applicable'];

export const CUSTOM_PRESET_STORAGE_KEY='finalora:custom-presets';
export const CUSTOM_PRESET_LIMITS=Object.freeze({
  maxPresets:24, nameMin:2, nameMax:60, guidanceMax:500,
  checksMin:1, checksMax:Object.keys(CHECK_DEFS).length, idMax:64});
const BUILTIN_IDS=new Set(WORKFLOW_PRESETS.map(p=>p.id));
for(const p of WORKFLOW_PRESETS){Object.freeze(p.checks);Object.freeze(p);}
Object.freeze(WORKFLOW_PRESETS);Object.freeze(CHECK_DEFS);
Object.freeze(CHECK_STATES);

export function slugifyPresetId(name){
  return String(name??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')
    .slice(0,CUSTOM_PRESET_LIMITS.idMax).replace(/-+$/,'');
}
const validIso=v=>{
  if(typeof v!=='string'||!v)return null;
  const d=new Date(v);
  return Number.isNaN(d.getTime())?null:d.toISOString();
};
const nowIso=v=>{
  const d=v===undefined?new Date():new Date(v);
  return Number.isNaN(d.getTime())?new Date().toISOString():d.toISOString();
};
export function validatePreset(input,{existingIds=[],now}={}){
  const errors=[],L=CUSTOM_PRESET_LIMITS;
  if(!input||typeof input!=='object'||Array.isArray(input))
    return {ok:false,errors:['Preset must be an object.'],preset:null};
  const name=typeof input.name==='string'
    ?input.name.replace(/\s+/g,' ').trim():'';
  if(name.length<L.nameMin||name.length>L.nameMax)
    errors.push(`Name must be ${L.nameMin}–${L.nameMax} characters.`);
  if(/[\u0000-\u001f\u007f]/.test(name))
    errors.push('Name must not contain control characters.');
  let id='';
  if(input.id!==undefined&&input.id!==null&&input.id!==''){
    id=String(input.id);
    if(id.length>L.idMax||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
      errors.push('Id must be a lowercase slug (letters, numbers, single hyphens).');
  }else id=slugifyPresetId(name);
  if(!id)errors.push('Could not derive an id from that name — use letters or numbers in the name.');
  else if(BUILTIN_IDS.has(id))
    errors.push(`"${id}" is a built-in preset id; built-in presets cannot be edited or replaced. Choose another name.`);
  else if(existingIds.includes(id))
    errors.push(`A custom preset with id "${id}" already exists. Choose another name.`);
  let checks=[];
  if(!Array.isArray(input.checks))
    errors.push('Checks must be a list of check ids.');
  else{
    if(input.checks.length>100)errors.push('Too many checks listed.');
    const unknown=[...new Set(input.checks.filter(c=>!Object.hasOwn(CHECK_DEFS,c)))];
    if(unknown.length)
      errors.push(`Unknown check id(s): ${unknown.map(String).join(', ')}.`);
    checks=[...new Set(input.checks.filter(c=>Object.hasOwn(CHECK_DEFS,c)))];
    if(checks.length<L.checksMin)
      errors.push(`Choose at least ${L.checksMin} check.`);
    if(checks.length>L.checksMax)
      errors.push(`At most ${L.checksMax} checks.`);
  }
  const guidance=typeof input.guidance==='string'?input.guidance.trim():'';
  if(input.guidance!==undefined&&typeof input.guidance!=='string')
    errors.push('Guidance must be text.');
  if(guidance.length>L.guidanceMax)
    errors.push(`Guidance must be at most ${L.guidanceMax} characters.`);
  if(errors.length)return {ok:false,errors,preset:null};
  const updatedAt=now!==undefined?nowIso(now)
    :(validIso(input.updatedAt)||nowIso());
  const createdAt=validIso(input.createdAt)||updatedAt;
  return {ok:true,errors:[],preset:{id,name,checks,guidance,custom:true,
    version:`Custom · ${updatedAt.slice(0,10)}`,
    guidanceVersion:`Custom · ${updatedAt.slice(0,10)}`,
    guidanceDate:updatedAt.slice(0,10),
    source:'User-created custom preset stored only in this browser — not Finalora or platform guidance.',
    createdAt,updatedAt}};
}
function resolveOpts(arg){
  if(arg&&typeof arg.getItem==='function'&&typeof arg.setItem==='function')
    return {storage:arg};
  if(arg&&typeof arg==='object'&&('storage' in arg||'now' in arg))
    return {storage:arg.storage??null,now:arg.now};
  let storage=null;
  try{storage=globalThis.localStorage??null;}catch{storage=null;}
  return {storage};
}
const copyPreset=p=>({...p,checks:[...p.checks]});
export function loadCustomPresets(storageOrOpts){
  const {storage}=resolveOpts(storageOrOpts);
  if(!storage)return [];
  let raw;
  try{raw=storage.getItem(CUSTOM_PRESET_STORAGE_KEY);}catch{return [];}
  if(!raw)return [];
  let parsed;
  try{parsed=JSON.parse(raw);}catch{return [];}
  const list=Array.isArray(parsed)?parsed
    :(Array.isArray(parsed?.presets)?parsed.presets:[]);
  const out=[],seen=[];
  for(const entry of list){
    if(out.length>=CUSTOM_PRESET_LIMITS.maxPresets)break;
    const {ok,preset}=validatePreset(entry,{existingIds:seen});
    if(ok){out.push(preset);seen.push(preset.id);}
  }
  return out;
}
const PRESET_FIELDS=new Set(['id','name','checks','guidance','custom',
  'version','guidanceVersion','guidanceDate','source','createdAt',
  'updatedAt']);
function loadCustomPresetsStrict(storage){
  if(!storage)return [];
  let raw;
  try{raw=storage.getItem(CUSTOM_PRESET_STORAGE_KEY);}
  catch{throw new Error(
    'Stored custom presets could not be read (browser storage blocked), so nothing was saved — existing presets were left untouched.');}
  if(!raw)return [];
  let parsed;
  try{parsed=JSON.parse(raw);}catch{throw new Error(
    'Stored custom presets are corrupted and could not be read, so nothing was saved — existing data was left untouched. Export/clear site data to reset.');}
  const refuse=detail=>{throw new Error(
    `Stored custom presets could not be read safely (${detail}), so nothing was saved — existing data was left untouched for recovery.`);};
  if(!Array.isArray(parsed))
    refuse('unexpected shape, not a preset list');
  if(parsed.length>CUSTOM_PRESET_LIMITS.maxPresets)
    refuse(`${parsed.length} stored presets, over the `
      +`${CUSTOM_PRESET_LIMITS.maxPresets} limit this version keeps`);
  const out=[],seen=[];
  parsed.forEach((entry,i)=>{
    const at=`stored preset ${i+1}`;
    const {ok,errors,preset}=validatePreset(entry,{existingIds:seen});
    if(!ok)refuse(`${at}: ${errors.join(' ')}`);
    const extra=Object.keys(entry).filter(k=>!PRESET_FIELDS.has(k));
    if(extra.length)
      refuse(`${at} carries field(s) this version does not know: `
        +extra.slice(0,5).join(', '));
    if(new Set(entry.checks).size!==entry.checks.length)
      refuse(`${at} lists a check more than once`);
    for(const f of ['custom','version','guidanceVersion',
        'guidanceDate','source'])
      if(f in entry&&entry[f]!==preset[f])
        refuse(`${at} has ${f} from another version`);
    for(const f of ['createdAt','updatedAt'])
      if(f in entry&&!validIso(entry[f]))
        refuse(`${at} has an unreadable ${f}`);
    out.push(preset);seen.push(preset.id);
  });
  return out;
}
function persistCustomPresets(presets,storage){
  if(!storage)throw new Error(
    'Browser storage is unavailable here, so the preset was not saved. Export your presets as JSON instead.');
  try{storage.setItem(CUSTOM_PRESET_STORAGE_KEY,JSON.stringify(presets));}
  catch{throw new Error(
    'Browser storage is full or blocked — the preset was not saved. Export your presets as JSON to keep them.');}
}
export function saveCustomPreset(preset,storageOrOpts){
  const {storage,now}=resolveOpts(storageOrOpts);
  const existing=loadCustomPresetsStrict(storage);
  const editing=preset&&typeof preset==='object'
    &&existing.some(p=>p.id===preset.id);
  const {ok,errors,preset:saved}=validatePreset(preset,{
    existingIds:existing.filter(p=>p.id!==preset?.id).map(p=>p.id),
    now:now??new Date()});
  if(!ok)throw new Error(errors.join(' '));
  if(!editing&&existing.length>=CUSTOM_PRESET_LIMITS.maxPresets)
    throw new Error(`Custom preset limit reached (${CUSTOM_PRESET_LIMITS.maxPresets}). Delete one before adding another.`);
  if(editing)saved.createdAt=existing.find(p=>p.id===saved.id).createdAt;
  const next=editing
    ?existing.map(p=>p.id===saved.id?saved:p):[...existing,saved];
  persistCustomPresets(next,storage);
  return copyPreset(saved);
}
export function deleteCustomPreset(id,storageOrOpts){
  if(BUILTIN_IDS.has(id))
    throw new Error(`"${id}" is a built-in preset and cannot be deleted.`);
  const {storage}=resolveOpts(storageOrOpts);
  const existing=loadCustomPresetsStrict(storage);
  const next=existing.filter(p=>p.id!==id);
  if(next.length===existing.length)return false;
  persistCustomPresets(next,storage);
  return true;
}
export function allPresets(storageOrOpts){
  return [...WORKFLOW_PRESETS,
    ...loadCustomPresets(storageOrOpts).map(copyPreset)];
}
export function findPreset(id,storageOrOpts){
  return allPresets(storageOrOpts).find(p=>p.id===id)||null;
}
export function exportCustomPresets(storageOrOpts){
  return {format:'finalora-custom-presets',version:1,
    exportedAt:new Date().toISOString(),
    presets:loadCustomPresets(storageOrOpts)};
}
export function importCustomPresets(data,storageOrOpts){
  const {storage}=resolveOpts(storageOrOpts);
  let parsed=data;
  if(typeof data==='string'){
    try{parsed=JSON.parse(data);}
    catch{throw new Error('That file is not valid JSON.');}
  }
  const list=Array.isArray(parsed)?parsed:parsed?.presets;
  if(!Array.isArray(list))
    throw new Error('No preset list found — expected a Finalora custom-presets export.');
  if(list.length>500)
    throw new Error(`Import contains ${list.length} presets — over the 500-entry safety limit. Nothing was imported.`);
  const existing=loadCustomPresetsStrict(storage);
  const seen=existing.map(p=>p.id),added=[],skipped=[];
  for(const entry of list){
    const label=(entry&&typeof entry==='object'
      &&(entry.name||entry.id))||'(unnamed)';
    if(existing.length+added.length>=CUSTOM_PRESET_LIMITS.maxPresets){
      skipped.push({name:String(label),
        reason:`custom preset limit (${CUSTOM_PRESET_LIMITS.maxPresets}) reached`});
      continue;
    }
    const {ok,errors,preset}=validatePreset(entry,{existingIds:seen});
    if(!ok){skipped.push({name:String(label),reason:errors.join(' ')});continue;}
    added.push(preset);seen.push(preset.id);
  }
  if(added.length)persistCustomPresets([...existing,...added],storage);
  return {added:added.map(copyPreset),skipped};
}

export function presetProvenance(preset){
  if(!preset||typeof preset!=='object')return null;
  const custom=preset.custom===true;
  const builtin=!custom&&BUILTIN_IDS.has(preset.id);
  return {id:typeof preset.id==='string'?preset.id:null,
    name:typeof preset.name==='string'?preset.name:null,
    custom,
    version:typeof preset.version==='string'?preset.version
      :(builtin?PRESET_VERSION:null),
    guidanceVersion:typeof preset.guidanceVersion==='string'
      ?preset.guidanceVersion:(builtin?PRESET_GUIDANCE_VERSION:null),
    guidanceDate:typeof preset.guidanceDate==='string'
      ?preset.guidanceDate:(builtin?PRESET_GUIDANCE_DATE:null),
    source:typeof preset.source==='string'?preset.source
      :(custom?'User-created custom preset stored only in this browser — not Finalora or platform guidance.'
        :builtin?PRESET_GUIDANCE_SOURCE:null),
    checks:Array.isArray(preset.checks)?[...preset.checks]:[],
    guidance:typeof preset.guidance==='string'?preset.guidance:'',
    createdAt:typeof preset.createdAt==='string'?preset.createdAt:null,
    updatedAt:typeof preset.updatedAt==='string'?preset.updatedAt:null};
}
