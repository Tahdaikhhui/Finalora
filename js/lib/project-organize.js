// Workspace folders/tags for projects (Round 17, §20 organise).
//
// Local organisation metadata, keyed by project id and stored
// SEPARATELY from project records (own versioned localStorage key), so
// organising never mutates a project, its checks, or its Passport record.
// Round 18: backup JSON + OPFS snapshots (backupVersion 3) DO include the
// entries for the projects in that backup, and import applies them only
// to the imported copies (ids remapped, existing entries never silently
// overwritten). Passport exports still do not include them, and older
// v2 backups contain none — the UI says both. Clearing site data deletes
// the local copy, like everything else local.
//
// The pure core below (normalize/assign/filter/list/count/serialize) has
// no DOM or storage globals and is unit-tested in Node. The one DOM
// builder at the bottom takes its helpers as arguments so this module
// stays import-free: pages.js lazy-imports it inside workspacePage only,
// keeping it off the homepage graph (homepage JS budget headroom was
// 99 B gzip when this landed — a static import would break it).

export const ORGANIZE_KEY='finalora:project-organize:v1';
export const ORGANIZE_VERSION=1;
export const MAX_FOLDER_CHARS=40;
export const MAX_TAG_CHARS=24;
export const MAX_TAGS=8;
export const MAX_ENTRIES=500;
export const MAX_ID_CHARS=128;

const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
// Strip C0/C1 controls + DEL (incl. bidi overrides are format chars, kept
// out via \p{Cf} except ZWJ/ZWNJ which some scripts need), collapse
// whitespace, trim, cap by code point so emoji/CJK are not split.
const cleanText=(v,max)=>{
  if(typeof v!=='string')return '';
  const s=v.replace(/[\u0000-\u001f\u007f-\u009f]/g,' ')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .replace(/\s+/g,' ').trim();
  return [...s].slice(0,max).join('').trim();
};
export const normalizeFolder=v=>cleanText(v,MAX_FOLDER_CHARS);
export const normalizeTag=v=>cleanText(
  typeof v==='string'?v.replace(/^#+/,'').replace(/,/g,' '):v,MAX_TAG_CHARS);
export function normalizeTags(input){
  const raw=typeof input==='string'?input.split(',')
    :Array.isArray(input)?input:[];
  const seen=new Set(),out=[];
  for(const item of raw){
    const tag=normalizeTag(item);
    if(!tag)continue;
    const key=tag.toLowerCase();
    if(seen.has(key))continue;
    seen.add(key);out.push(tag);
    if(out.length>=MAX_TAGS)break;
  }
  return out;
}
export const normalizeId=v=>{
  if(typeof v!=='string'&&typeof v!=='number')return '';
  const s=String(v).replace(/[\u0000-\u001f\u007f]/g,'').trim();
  return s&&[...s].length<=MAX_ID_CHARS?s:'';
};
// One project's metadata, or null when it carries no organisation.
export function normalizeEntry(raw){
  if(!isObj(raw))return null;
  const folder=normalizeFolder(raw.folder),tags=normalizeTags(raw.tags);
  return folder||tags.length?{folder,tags}:null;
}
// Assign without ever letting a hostile id ('__proto__', 'constructor')
// touch the prototype chain: define an own enumerable property instead
// of using the assignment operator / Object.assign.
const setOwn=(obj,key,value)=>Object.defineProperty(obj,key,
  {value,writable:true,enumerable:true,configurable:true});
export const emptyState=()=>({version:ORGANIZE_VERSION,entries:{}});
// Accepts the stored shape {version,entries}, a bare entries map, or
// anything hostile/corrupt; always returns a valid capped state.
export function normalizeState(raw){
  const state=emptyState();
  if(!isObj(raw))return state;
  const source=isObj(raw.entries)?raw.entries
    :('version' in raw||'entries' in raw)?null:raw;
  if(!source)return state;
  let count=0;
  for(const [rawId,rawEntry] of Object.entries(source)){
    if(count>=MAX_ENTRIES)break;
    const id=normalizeId(rawId),entry=normalizeEntry(rawEntry);
    if(!id||!entry)continue;
    if(!Object.hasOwn(state.entries,id))count++;
    setOwn(state.entries,id,entry);
  }
  return state;
}
export function getEntry(state,id){
  const key=normalizeId(id);
  if(!key||!isObj(state)||!isObj(state.entries))return null;
  return Object.hasOwn(state.entries,key)
    ?normalizeEntry(state.entries[key]):null;
}
// Returns a NEW state; assigning an empty folder + no tags removes the
// entry. Invalid ids are a no-op (normalised copy returned).
export function assign(state,id,meta){
  const next=normalizeState(state),key=normalizeId(id);
  if(!key)return next;
  const entry=normalizeEntry(meta);
  if(entry){
    if(!Object.hasOwn(next.entries,key)
      &&Object.keys(next.entries).length>=MAX_ENTRIES)return next;
    setOwn(next.entries,key,entry);
  }else delete next.entries[key];
  return next;
}
export const clearEntry=(state,id)=>assign(state,id,null);
// Orphan entries: metadata whose project id is not in validIds (the
// project was deleted, or its id changed). Pure inspection only —
// nothing is removed until pruneOrphans is called explicitly, so a
// temporarily unreadable project list cannot wipe organisation on load.
const keepSet=validIds=>new Set([...(validIds||[])]
  .map(v=>normalizeId(isObj(v)?v.id:v)).filter(Boolean));
export function orphanOrganize(state,validIds){
  const keep=keepSet(validIds);
  const ids=Object.keys(normalizeState(state).entries);
  const orphanIds=ids.filter(id=>!keep.has(id));
  return {orphanIds,count:orphanIds.length,remaining:ids.length-orphanIds.length};
}
// Explicit orphan prune with a report: {state,removed,removedIds,remaining}.
export function pruneOrphans(state,validIds){
  const keep=keepSet(validIds);
  const next=emptyState(),removedIds=[];
  for(const [id,entry] of Object.entries(normalizeState(state).entries))
    if(keep.has(id))setOwn(next.entries,id,entry);else removedIds.push(id);
  return {state:next,removed:removedIds.length,removedIds,
    remaining:Object.keys(next.entries).length};
}
export const prune=(state,validIds)=>pruneOrphans(state,validIds).state;

// --- Backup export/import (backupVersion 3; Round 18) ------------------
// The backup field is {version:ORGANIZE_VERSION, entries:{id:{folder,
// tags}}}. Export includes ONLY entries for projects actually in the
// backup (orphans stay behind, honestly — they name no exported project).
export function backupOrganize(state,projectsOrIds){
  const entries={};
  const ids=(Array.isArray(projectsOrIds)?projectsOrIds:[])
    .map(p=>normalizeId(isObj(p)?p.id:p)).filter(Boolean);
  for(const id of new Set(ids)){
    const entry=getEntry(state,id);
    if(entry)setOwn(entries,id,entry);
  }
  return {version:ORGANIZE_VERSION,entries};
}
// Read a backup's organize field hostile-safely. Absent (v2 backups,
// Passport JSON) => present:false, which callers must state, not treat
// as "clear existing". A present-but-malformed or future-version field
// => present:true, unsupported:true, no entries trusted. `offered`
// counts raw entries so applied+skipped reporting adds up.
export function readBackupOrganize(raw){
  if(raw===undefined)return {present:false,unsupported:false,offered:0,entries:{}};
  if(!isObj(raw))return {present:true,unsupported:true,offered:0,entries:{}};
  const hasShape='version' in raw||'entries' in raw;
  const source=isObj(raw.entries)?raw.entries:hasShape?null:raw;
  const offered=source?Object.keys(source).length:0;
  if(!source||('version' in raw&&raw.version!==ORGANIZE_VERSION))
    return {present:true,unsupported:true,offered,entries:{}};
  return {present:true,unsupported:false,offered,
    entries:normalizeState({version:ORGANIZE_VERSION,entries:source}).entries};
}
// Apply backup entries ONLY to imported projects. idMap is [oldId,newId]
// pairs (or a Map) captured at import, because import never overwrites:
// a clashing/invalid source id is regenerated, so the entry must follow
// the copy, not land on the pre-existing project with the old id.
// Rules: first imported copy of a duplicated source id wins; an entry
// whose target already has organisation (e.g. an orphan left by a
// deleted project reusing the id) is skipped, never silently
// overwritten; entries naming no imported project, invalid entries,
// and entries beyond MAX_ENTRIES are skipped. Existing entries for
// non-imported projects are untouched. skipped = offered - applied.
export function applyImportedOrganize(currentState,backup,idMap){
  const read=isObj(backup)&&typeof backup.present==='boolean'
    ?backup:readBackupOrganize(backup);
  const next=normalizeState(currentState);
  let applied=0;
  if(read.present&&!read.unsupported){
    const pairs=idMap instanceof Map?[...idMap.entries()]
      :Array.isArray(idMap)?idMap:[];
    const consumed=new Set();
    for(const pair of pairs){
      if(!Array.isArray(pair))continue;
      const oldId=normalizeId(pair[0]),newId=normalizeId(pair[1]);
      if(!oldId||!newId||consumed.has(oldId))continue;
      if(!Object.hasOwn(read.entries,oldId))continue;
      consumed.add(oldId);
      if(Object.hasOwn(next.entries,newId))continue; // never overwrite
      const entry=normalizeEntry(read.entries[oldId]);
      if(!entry)continue;
      if(Object.keys(next.entries).length>=MAX_ENTRIES)continue;
      setOwn(next.entries,newId,entry);applied++;
    }
  }
  return {state:next,applied,skipped:Math.max(0,read.offered-applied),
    offered:read.offered,present:read.present,unsupported:read.unsupported};
}
const projectId=p=>normalizeId(isObj(p)?p.id:p);
const ciEq=(a,b)=>a.toLowerCase()===String(b).toLowerCase();
// folder: ''/undefined = all, null = no folder only, string = that folder
// (case-insensitive). tag: ''/undefined = all, string = has that tag.
export function matchesOrganize(project,state,{folder,tag}={}){
  const entry=getEntry(state,projectId(project));
  if(folder===null){if(entry?.folder)return false;}
  else if(folder&&!(entry&&ciEq(entry.folder,folder)))return false;
  if(tag&&!(entry&&entry.tags.some(t=>ciEq(t,tag))))return false;
  return true;
}
const asList=projects=>Array.isArray(projects)?projects:[];
export const filterByFolder=(projects,state,folder)=>
  asList(projects).filter(p=>matchesOrganize(p,state,{folder}));
export const filterByTag=(projects,state,tag)=>
  asList(projects).filter(p=>matchesOrganize(p,state,{tag}));
// [{name,count}] sorted case-insensitively; first-seen casing wins.
// With `projects`, only those projects count (orphan metadata for
// deleted projects never inflates the numbers); without, all entries.
function tally(state,projects,pick){
  const byKey=new Map();
  const bump=name=>{
    const key=name.toLowerCase(),hit=byKey.get(key);
    if(hit)hit.count++;else byKey.set(key,{name,count:1});
  };
  if(Array.isArray(projects)){
    const seen=new Set();
    for(const p of projects){
      const id=projectId(p);
      if(!id||seen.has(id))continue;
      seen.add(id);
      const entry=getEntry(state,id);
      if(entry)pick(entry).forEach(bump);
    }
  }else for(const entry of Object.values(normalizeState(state).entries))
    pick(entry).forEach(bump);
  return [...byKey.values()]
    .sort((a,b)=>a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
}
export const listFolders=(state,projects)=>
  tally(state,projects,e=>e.folder?[e.folder]:[]);
export const listTags=(state,projects)=>tally(state,projects,e=>e.tags);
export function organizeCounts(state,projects){
  const folders=listFolders(state,projects),tags=listTags(state,projects);
  let total=0,organized=0,unfiled=0;
  if(Array.isArray(projects)){
    const seen=new Set();
    for(const p of projects){
      const id=projectId(p);
      if(!id||seen.has(id))continue;
      seen.add(id);total++;
      const entry=getEntry(state,id);
      if(entry)organized++;
      if(!entry?.folder)unfiled++;
    }
  }else{
    const entries=Object.values(normalizeState(state).entries);
    total=organized=entries.length;
    unfiled=entries.filter(e=>!e.folder).length;
  }
  return {total,organized,unfiled,folders,tags};
}
export const serializeOrganize=state=>JSON.stringify(normalizeState(state));
// Corruption fallback: unparseable text, wrong shape, or an unknown
// (e.g. future) version all yield an empty state rather than throwing
// or guessing. Note the UI then saves over it on next assignment.
export function parseOrganize(text){
  if(typeof text!=='string'||!text.trim())return emptyState();
  let raw;
  try{raw=JSON.parse(text);}catch{return emptyState();}
  if(!isObj(raw)||raw.version!==ORGANIZE_VERSION||!isObj(raw.entries))
    return emptyState();
  return normalizeState(raw);
}
const defaultStorage=()=>{
  try{return globalThis.localStorage||null;}catch{return null;}
};
export function loadOrganize(storage=defaultStorage()){
  try{
    if(!storage)return {state:emptyState(),ok:false};
    const raw=storage.getItem(ORGANIZE_KEY);
    if(raw===null)return {state:emptyState(),ok:true};
    // Present but unparseable / wrong shape / future version: report
    // unreadable (ok:false) so backups warn and imports refuse to
    // overwrite it, instead of silently claiming "no folders/tags".
    let parsed;try{parsed=JSON.parse(raw);}catch{parsed=null;}
    const ok=isObj(parsed)&&parsed.version===ORGANIZE_VERSION
      &&isObj(parsed.entries);
    return {state:parseOrganize(raw),ok};
  }catch{return {state:emptyState(),ok:false};}
}
export function saveOrganize(state,storage=defaultStorage()){
  try{
    if(!storage)return false;
    storage.setItem(ORGANIZE_KEY,serializeOrganize(state));
    return true;
  }catch{return false;}
}

// --- Workspace UI (DOM; helpers injected by pages.js) -----------------
// English-only strings, like the rest of the workspace intro copy today;
// catalogue extraction is the i18n workstream's, not silently half-done.
// Returns {node, matches(project), card(project), refresh(), getState()}.
export function createOrganizeUI(el,field,selectInput,getProjects,onChange){
  let loaded=loadOrganize();
  let state=loaded.state;
  // Re-read before every write: another tab may have changed entries
  // since this screen loaded (saving the stale snapshot would erase
  // theirs), and unreadable (corrupt/future) stored data must never
  // be overwritten by a save — it stays for recovery, session-only.
  const reloadFresh=()=>{const fresh=loadOrganize();
    if(fresh.ok){loaded=fresh;state=fresh.state;}return fresh.ok;};
  const folderSel=selectInput([['','All folders']],'');
  folderSel.setAttribute('aria-label','Filter projects by folder');
  const tagSel=selectInput([['','All tags']],'');
  tagSel.setAttribute('aria-label','Filter projects by tag');
  const counts=el('p',{class:'hint',role:'status','aria-live':'polite'});
  const status=el('p',{class:'hint',role:'status','aria-live':'polite',tabindex:-1});
  const folderList=el('datalist',{id:'org-folder-suggestions'});
  const tagList=el('datalist',{id:'org-tag-suggestions'});
  const clearBtn=el('button',{type:'button',class:'btn small ghost',
    onclick:()=>{folderSel.value='';tagSel.value='';
      status.textContent='Folder and tag filters cleared.';onChange();}},
    'Clear folder/tag filters');
  // Explicit orphan prune (Round 18): never automatic on load, because
  // a temporarily unreadable project list would look like "all deleted".
  // The button carries the count before; the aria-live status reports
  // removed/remaining after. Disabled when there is nothing to remove.
  const pruneBtn=el('button',{type:'button',class:'btn small ghost',
    onclick:()=>{
      const readable=reloadFresh();
      const projects=getProjects()||[];
      const before=orphanOrganize(state,projects.map(p=>p?.id));
      if(!before.count){
        status.textContent='No folder/tag entries for missing projects to remove.';
        return;}
      if(typeof confirm==='function'&&!confirm(
        `Remove ${before.count} folder/tag entr${before.count===1?'y':'ies'} `
        +'whose project is no longer in this workspace? Projects '
        +'themselves are not affected, and this cannot be undone. '
        +'If your projects failed to load, cancel and reload instead.'))
        {status.textContent='Nothing removed.';return;}
      const result=pruneOrphans(state,projects.map(p=>p?.id));
      state=result.state;
      const saved=readable&&saveOrganize(state);
      status.textContent=`Removed ${result.removed} folder/tag `
        +`entr${result.removed===1?'y':'ies'} for missing projects; `
        +`${result.remaining} ${result.remaining===1?'entry remains':'entries remain'}.`
        +(saved?'':readable?' The removal is shown for this visit but could not '
          +'be saved — browser storage is unavailable or full.'
          :' The removal is shown for this visit only: saved folders/tags '
          +'could not be read, so they were left untouched for recovery.');
      refresh();onChange();
      try{(pruneBtn.disabled?status:pruneBtn).focus({preventScroll:true});}
      catch{/* focus restore is best-effort */}
    }},'Remove entries for missing projects (0)');
  const node=el('div',{},
    el('div',{class:'controls'},
      field('Folder',folderSel),field('Tag',tagSel),clearBtn,pruneBtn),
    counts,status,folderList,tagList);
  const fill=(sel,allLabel,options,keep)=>{
    sel.replaceChildren(el('option',{value:''},allLabel),
      ...options.map(([v,label])=>el('option',{value:v},label)));
    sel.value=options.some(([v])=>v===keep)?keep:'';
  };
  function refresh(){
    const projects=getProjects()||[];
    const c=organizeCounts(state,projects);
    fill(folderSel,`All folders (${c.total})`,
      [['u',`No folder (${c.unfiled})`],
       ...c.folders.map(f=>['f:'+f.name,`${f.name} (${f.count})`])],
      folderSel.value);
    fill(tagSel,`All tags (${c.total})`,
      c.tags.map(t=>['t:'+t.name,`${t.name} (${t.count})`]),tagSel.value);
    folderList.replaceChildren(...c.folders.map(f=>el('option',{value:f.name})));
    tagList.replaceChildren(...c.tags.map(t=>el('option',{value:t.name})));
    const orphans=orphanOrganize(state,projects.map(p=>p?.id));
    pruneBtn.textContent=
      `Remove entries for missing projects (${orphans.count})`;
    pruneBtn.disabled=orphans.count===0;
    counts.textContent=`${c.total} project${c.total===1?'':'s'} · `
      +`${c.folders.length} folder${c.folders.length===1?'':'s'} · `
      +`${c.tags.length} tag${c.tags.length===1?'':'s'} · `
      +`${c.unfiled} without a folder.`
      +(orphans.count?` ${orphans.count} folder/tag `
        +`entr${orphans.count===1?'y belongs':'ies belong'} to projects `
        +'no longer listed — remove them with the button above if those '
        +'projects are really gone.':'')
      +' Folders and tags are kept in this browser, separately from '
      +'project records. Backup JSON exports and browser snapshots '
      +'(backup v3) include them for the projects in the backup; '
      +'Passport exports and older v2 backups do not. Add or change '
      +'them on any project card below.';
    if(!loaded.ok&&!status.textContent)
      status.textContent='Saved folders/tags could not be read from '
        +'browser storage; projects themselves are unaffected.';
  }
  folderSel.addEventListener('change',onChange);
  tagSel.addEventListener('change',onChange);
  const matches=project=>matchesOrganize(project,state,{
    folder:folderSel.value==='u'?null
      :folderSel.value.startsWith('f:')?folderSel.value.slice(2):'',
    tag:tagSel.value.startsWith('t:')?tagSel.value.slice(2):''});
  function card(project){
    const id=projectId(project),entry=getEntry(state,id);
    const name=String(project?.name||'Untitled project');
    const folderIn=el('input',{type:'text',value:entry?.folder||'',
      maxlength:MAX_FOLDER_CHARS,placeholder:'Folder (optional)',
      list:'org-folder-suggestions','aria-label':`Folder for ${name}`});
    const tagsIn=el('input',{type:'text',value:(entry?.tags||[]).join(', '),
      placeholder:'Tags, comma-separated (max 8)',
      list:'org-tag-suggestions','aria-label':`Tags for ${name}`});
    const save=el('button',{type:'button',class:'btn small ghost',
      dataset:{orgSave:id},
      'aria-label':`Save folder and tags for ${name}`,
      onclick:()=>{
        const readable=reloadFresh();
        const intended=normalizeEntry({folder:folderIn.value,tags:tagsIn.value});
        state=assign(state,id,intended);
        const now=getEntry(state,id);
        // At the entry cap assign() refuses a NEW entry; claiming
        // "saved (cleared)" for it would be a false success.
        const capped=!!intended&&!now;
        const saved=!capped&&readable&&saveOrganize(state);
        status.textContent=capped
          ?`Organisation for ${name} was not saved: the ${MAX_ENTRIES}-entry `
            +'folder/tag limit is full. Remove entries for missing '
            +'projects above, then save again.'
          :saved
          ?`Saved organisation for ${name}`
            +(now?`: ${[now.folder&&'folder “'+now.folder+'”',
              now.tags.length&&'tags '+now.tags.join(', ')]
              .filter(Boolean).join('; ')}.`:' (folder and tags cleared).')
          :`Organisation for ${name} is shown for this visit but could `
            +(readable?'not be saved — browser storage is unavailable or full.'
              :'not be saved: saved folders/tags could not be read, so '
              +'they were left untouched for recovery.');
        refresh();onChange();
        // Re-rendering the grid destroys this button; restore focus to
        // its replacement, or to the status line if the card filtered out.
        try{
          const again=[...document.querySelectorAll('[data-org-save]')]
            .find(n=>n.dataset.orgSave===id);
          (again||status).focus({preventScroll:true});
        }catch{/* focus restore is best-effort */}
      }},'Save folder/tags');
    return el('div',{},
      entry?el('p',{class:'hint'},
        [entry.folder&&'Folder: '+entry.folder,
         entry.tags.length&&'Tags: '+entry.tags.join(', ')]
          .filter(Boolean).join(' · ')):null,
      el('div',{class:'controls'},folderIn,tagsIn,save));
  }
  refresh();
  return {node,matches,card,refresh,getState:()=>state};
}
