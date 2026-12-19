import {el,filePicker,statusBox,progressBar,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,formatBytes,captureFocus,restoreFocus} from '../ui.js';
import {slugifyFilename,renameFiles,toCsv,escapeHtml,num,sanitizeFilename,fileStem} from '../lib/text.js';
import {sha256Hex} from '../lib/hash.js';
import {formatLimitMB} from '../lib/format.js';
import {createLazyLoader} from '../lib/load-module.js';
import {sessionFiles,checkSessionFile,isSameSessionFile,
  sessionBanner,watchToolMount} from '../lib/session-file.js';
import {t} from '../lib/i18n.js';
// Lazy Delivery Studio catalogue: registers delivery.* messages on
// import. Only this studio module imports it, so it stays off the
// homepage graph.
import '../lib/i18n-delivery.js';
// Round 29: verdict/report builders load lazily by tool group on
// pick/open (E09/E11); failures uncached so Retry genuinely retries.
// hash.js stays static; presets.js is on the homepage graph.
const loadPackage=createLazyLoader(()=>import('../lib/delivery-analysis-package.js'));
const loadIntegrity=createLazyLoader(()=>import('../lib/delivery-analysis-integrity.js'));
const loadRecords=createLazyLoader(()=>import('../lib/delivery-analysis-records.js'));
const loadManifest=createLazyLoader(()=>import('../lib/delivery-analysis-manifest.js'));
const loadReport=createLazyLoader(()=>import('../lib/delivery-analysis-report.js'));
// ZIP writer loads only on the clicks that need it (E01 renamed-ZIP
// download / E08 packaging); a failed load is an honest error and
// pressing the button again retries (busy() re-enables it).
const loadZip=createLazyLoader(()=>import('../lib/zip.js'));
// Round 64: provenance parsers load only when a file is picked in the
// E09 checker section; a failed load is stated, never faked.
const loadProvenance=createLazyLoader(()=>import('../lib/provenance.js'));
// Loading state in the tool output while the group arrives; a load
// failure is stated plainly with a working Retry and no verdict or
// export is offered until the real module loaded. Returns null when
// superseded (new pick / Reset / navigation detached the output).
async function loadAnalysis(loader,out){
  const box=el('div',{},el('p',{role:'status',class:'hint'},
    t('common.loading')));
  out.append(box);
  for(;;){
    try{const m=await loader();
      if(!box.isConnected)return null;
      box.remove();return m;
    }catch{
      if(!box.isConnected)return null;
      await new Promise(resolve=>{
        const btn=el('button',{class:'btn primary',
          onclick:()=>resolve(true)},t('common.retry'));
        box.replaceChildren(
          el('p',{role:'status',class:'status warn'},
            t('tool.loadFailed')),
          el('p',{class:'hint'},t('tool.loadFailedHint')),
          el('div',{class:'controls'},btn));
      });
      if(!box.isConnected)return null;
      box.replaceChildren(el('p',{role:'status',class:'hint'},
        t('common.loading')));
    }
  }
}
// Batch engine (~61 KB raw plus its transitive graph) loads only when a
// hashing/packaging job actually starts, not when any Delivery Studio
// tool opens. Successful load is cached; a failed load is not, so
// retrying works.
const loadBatch=createLazyLoader(()=>import('../lib/batch.js'));
import {CHECK_DEFS,CUSTOM_PRESET_LIMITS,allPresets,findPreset,
  loadCustomPresets,saveCustomPreset,deleteCustomPreset,
  validatePreset,exportCustomPresets,importCustomPresets}
  from '../lib/presets.js';

// Round 39: E01/E08 total ZIP guard 2 GiB (registry 2048/file;
// ZIP32 <4 GiB in zip.js). Bounds archive storage/download size;
// passed to the analysis plan so plan and packaging agree.
export const MAX_ZIP_BYTES=2048*1024*1024;
export const MAX_ZIP_LIMIT_MB=2048;
function checkFiles(files,limitMB){ // 0-byte files are legitimate here
  const list=[...files];
  if(!list.length)throw new Error(t('delivery.common.errChooseFile'));
  for(const f of list)if(limitMB&&f.size>limitMB*1024*1024)
    throw new Error(t('delivery.common.errOverLimit',
      {name:f.name,size:formatBytes(f.size),
       limit:formatLimitMB(limitMB)}));
  return list;
}
// Round 68 unified playground (audio.js pattern): one in-memory
// session file shared across Delivery Studio tools. Copy is
// resolved here so every catalogue key is a literal t() call in
// this file. getState() supplies the wrapper's seeded/count/
// blockedReason/accept so the banner can label a seeded
// multiple-file start, a first-of-many session file, and each
// blocked reason honestly. E09 (register/provenance import) and
// E11 (checklist/preset import) deliberately have no banner:
// those pickers are not playground files and are never hijacked.
function deliverySessionCopy(getState){
  return {
    loaded:(name,size)=>{const s=getState();
      return s.seeded
        ?t('delivery.session.loadedSeed',{name,size:formatBytes(size)})
        :s.count>1
          ?t('delivery.session.loadedFirst',{name,size:formatBytes(size)})
          :t('delivery.session.loaded',{name,size:formatBytes(size)});},
    available:(name,size)=>t('delivery.session.available',
      {name,size:formatBytes(size)}),
    blocked:(name,size,limit)=>{const s=getState();
      return s.blockedReason==='type'
        ?t('delivery.session.blockedType',
          {name,size:formatBytes(size),accept:s.accept})
        :s.blockedReason==='pair'
          ?t('delivery.session.blockedPair',
            {name,size:formatBytes(size)})
          :t('delivery.session.blockedTooLarge',
            {name,size:formatBytes(size),limit});},
    otherStudio:(name,size)=>t('delivery.session.otherStudio',
      {name,size:formatBytes(size)}),
    get privacy(){return t('delivery.session.privacy');},
    get hint(){return t('delivery.session.hint');},
    get use(){return t('delivery.session.use');},
    get switch(){return t('delivery.session.switch');},
    get remove(){return t('delivery.session.remove');},
  };
}
// Per-tool session gate: null when the file may load here, else the
// blocked reason. checkSessionFile refuses 0-byte files; decision:
// bypass that refusal in Delivery Studio because every file tool
// here legitimately accepts empty files (checkFiles above), and
// 0 bytes cannot exceed a limit. The accept gate still applies to
// non-empty files (E10 JSON); */* tools have no type gate, exactly
// as a manual pick. needsPair (E10 compares two manifests) cannot
// be seeded with one file because choosing files replaces the
// selection, so a gate-passing session file is blocked there.
function deliverySessionGate(file,tool,{accept,needsPair}){
  const check=checkSessionFile(file,{limitMB:tool.limitMB,
    accept:accept==='*/*'?undefined:accept});
  if(!check.ok&&check.reason!=='empty')
    return check.reason==='type-mismatch'?'type':check.reason;
  return needsPair?'pair':null;
}
function filesTool(root,tool,build,{multiple=true,label=t('delivery.common.chooseFiles'),accept='*/*',needsPair=false}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const bannerBox=el('div',{});
  // `currentFiles` is the selection built in THIS tool; the session
  // entry is the file shared across Delivery Studio. They match
  // (first file) after any successful load here. Reset unloads
  // this tool only; removing from the session unloads it too when
  // it is showing (or loading) that file. A failed pick/build
  // never replaces the session file.
  let generation=0,currentFiles=[],seeded=false,loading=false;
  let inFlight=null,blockedReason=null;
  const copy=deliverySessionCopy(()=>({seeded,
    count:currentFiles.length,blockedReason,accept}));
  const picker=filePicker({label,accept,multiple,limitMB:tool.limitMB,
    onFiles:files=>loadPicked(files)});
  const gateReason=file=>deliverySessionGate(file,tool,
    {accept,needsPair});
  function renderBanner(){
    const entry=sessionFiles.get('delivery');
    const isCurrent=!!entry&&currentFiles
      .some(f=>isSameSessionFile(entry.file,f));
    blockedReason=entry&&!isCurrent?gateReason(entry.file):null;
    const state=isCurrent?'current':blockedReason?'blocked':'available';
    const banner=sessionBanner({el,copy,entry,
      otherEntry:sessionFiles.others('delivery')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('delivery');
        if(e)void loadFiles([e.file],true);},
      // Switch = open the same picker; the session file is replaced
      // only after the new selection builds successfully.
      onSwitch:()=>picker.click(),
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;loading=false;inFlight=null;
    currentFiles=[];seeded=false;out.replaceChildren();
  }
  function removeSession(){
    const removed=sessionFiles.clear('delivery');
    if(!removed)return;
    // Cancel any in-flight load: it must not re-store the file the
    // user just removed (or become the new session file unseen).
    const showing=currentFiles
        .some(f=>isSameSessionFile(removed.file,f))
      ||(inFlight&&isSameSessionFile(removed.file,inFlight));
    generation++;loading=false;inFlight=null;
    if(showing)unloadTool();
    renderBanner();
    st.info(t('delivery.session.removed',{name:removed.name}));
  }
  async function loadFiles(list,fromSession){
    const gen=++generation;loading=true;inFlight=list[0];
    currentFiles=[];seeded=false;renderBanner();
    // Per-run container: a slow earlier run can no longer paint
    // over a newer pick.
    const container=el('div',{});
    out.replaceChildren(container);
    if(fromSession)
      st.info(t('delivery.session.loading',{name:list[0].name}));
    else st.ok(t('delivery.common.selectedStatus',{count:list.length}));
    try{
      await build({files:list,out:container,st});
      if(gen!==generation){container.remove();return;}
      // Only a selection that validated AND built successfully sets
      // the session file: its first file (banner labels that when
      // several were loaded; a seeded multiple tool keeps the same
      // session file it started from). No object URLs are created
      // in this studio, so there is nothing to dispose here.
      sessionFiles.set('delivery',list[0]);
      currentFiles=list;seeded=fromSession&&multiple;
      loading=false;inFlight=null;renderBanner();
    }catch(e){
      if(gen===generation){loading=false;inFlight=null;
        currentFiles=[];seeded=false;renderBanner();
        st.error(e.message);}
      else container.remove();
    }
  }
  function loadPicked(files){
    let list;
    try{list=checkFiles(files,tool.limitMB);}
    catch(e){generation++;loading=false;inFlight=null;
      renderBanner();st.error(e.message);return;}
    return loadFiles(list,false);
  }
  root.append(bannerBox,picker,st.box,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('delivery.common.reset')));
  renderBanner();
  // Auto-load/seed the session file once the mount is actually in
  // the document (the router renders detached, then swaps), unless
  // this tool's gate blocks it — then the blocked banner explains
  // and nothing is loaded. Teardown cancels the generation so a
  // late build cannot set the session file unseen; the session
  // File itself stays for the next Delivery Studio tool.
  watchToolMount(root,{
    onConnected:()=>{
      const entry=sessionFiles.get('delivery');
      if(entry&&!currentFiles.length&&!gateReason(entry.file))
        void loadFiles([entry.file],true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;inFlight=null;},
  });
}
function busy(btn,st,fn){
  return async()=>{if(btn.disabled)return;
    // Disabling the focused button drops keyboard focus to <body>;
    // remember and restore it when the work finishes.
    const hadFocus=document.activeElement===btn;btn.disabled=true;
    try{await fn();}catch(e){st.error(e.message);}
    finally{btn.disabled=false;
      if(hadFocus&&btn.isConnected)btn.focus({preventScroll:true});}};
}
// Byte-accurate progress; streamed hashing (bounded memory),
// non-secure-context fallback. Round 39: AbortSignal per chunk;
// cancelled runs produce no rows/verdict/export.
export const isCancelledError=e=>
  e?.code==='cancelled'||e?.name==='AbortError';
export async function hashFilesWithProgress(files,
    {onProgress,signal,hashFn=sha256Hex}={}){
  const rows=[],total=files.reduce((s,f)=>s+f.size,0);let done=0;
  for(const f of files){
    if(signal?.aborted)
      throw Object.assign(new Error(t('delivery.common.hashingCancelled')),
        {name:'AbortError',code:'cancelled'});
    rows.push({name:f.name,size:f.size,
      type:f.type||t('delivery.common.unknown'),
      sha256:await hashFn(f,{signal,
        onProgress:d=>onProgress?.(done+d,total||1)})});
    done+=f.size;onProgress?.(done,total||1);
  }
  return rows;
}
async function hashAll(files,prog,signal){
  try{
    return await hashFilesWithProgress(files,
      {signal,onProgress:(d,total)=>prog?.set(d,total)});
  }finally{prog?.done();}
}
// Progress + Cancel: enabled only while hashing runs and disabled
// on finish (no stale aborts) — but never while it holds focus
// without landing focus on the status box first.
function hashingPanel(out,st){
  const prog=progressBar(),controller=new AbortController();
  const cancelBtn=el('button',{class:'btn ghost',
    onclick:()=>controller.abort()},
    t('delivery.e03.cancelHashing'));
  out.append(el('div',{class:'controls'},cancelBtn),prog.wrap);
  return {prog,signal:controller.signal,
    finish:()=>{prog.done();
      const hadFocus=document.activeElement===cancelBtn;
      cancelBtn.disabled=true;
      if(hadFocus&&st)st.box.focus({preventScroll:true});}};
}
// Run hashAll with the panel; on cancel, warn plainly and return
// null so the handler stops — no partial results, no false success.
async function hashWithCancel(files,out,st){
  const panel=hashingPanel(out,st);
  try{return await hashAll(files,panel.prog,panel.signal);}
  catch(e){
    if(isCancelledError(e)){
      st.warn(t('delivery.common.hashingCancelled'));return null;}
    throw e;
  }finally{panel.finish();}
}
async function copyText(text,st,okMsg){
  try{await navigator.clipboard.writeText(text);st.ok(okMsg);}
  catch{st.info(t('delivery.common.clipboardUnavailable'));}
}
// Custom workflow-preset manager (Round 6), hosted in E11 because a
// preset IS a named checklist of CHECK_DEFS checks. Built-in presets are
// immutable guidance and are listed read-only via the load select;
// custom presets live only in this browser (see lib/presets.js) and are
// picked up wherever Finalora lists workflow presets.
function presetManagerSection(st,onUseChecks){
  const name=textInput('',{placeholder:t('delivery.preset.namePlaceholder')});
  const guidance=el('textarea',{rows:3,'aria-label':t('delivery.preset.guidanceAria'),
    placeholder:t('delivery.preset.guidancePlaceholder')});
  const boxes=new Map(Object.entries(CHECK_DEFS).map(([id,label])=>{
    const box=el('input',{type:'checkbox'});box.type='checkbox';
    return [id,{box,row:el('label',{class:'check-row'},box,label)}];
  }));
  const errWrap=el('div',{}),listWrap=el('div',{}),countLine=el('p',{class:'hint'},'');
  const loadSelect=el('select',{'aria-label':t('delivery.preset.loadSelectAria')});
  let editingId=null;
  const saveBtn=el('button',{class:'btn primary'},t('delivery.preset.save'));
  const cancelBtn=el('button',{class:'btn ghost',hidden:true},t('delivery.preset.cancelEdit'));
  cancelBtn.hidden=true;
  const resetForm=()=>{
    editingId=null;name.value='';guidance.value='';
    boxes.forEach(({box})=>{box.checked=false;});
    saveBtn.textContent=t('delivery.preset.save');cancelBtn.hidden=true;
    errWrap.replaceChildren();
  };
  cancelBtn.onclick=()=>{resetForm();st.info(t('delivery.preset.editCancelled'));
    // resetForm hides this button; move focus instead of dropping it.
    saveBtn.focus({preventScroll:true});};
  const refresh=()=>{
    const custom=loadCustomPresets();
    countLine.textContent=t('delivery.preset.countLine',
      {count:custom.length,max:CUSTOM_PRESET_LIMITS.maxPresets});
    loadSelect.replaceChildren(...allPresets().map(p=>
      el('option',{value:p.id},p.custom?t('delivery.preset.optionCustom',{name:p.name})
        :t('delivery.preset.optionBuiltIn',{name:p.name}))));
    listWrap.replaceChildren(custom.length
      ?el('ul',{},custom.map(p=>el('li',{},
          el('span',{},t('delivery.preset.listLine',
            {name:p.name,version:p.version,count:p.checks.length})),
          el('button',{class:'btn small',
            'aria-label':`${t('delivery.preset.edit')}: ${p.name}`,onclick:()=>{
            editingId=p.id;name.value=p.name;guidance.value=p.guidance||'';
            boxes.forEach(({box},id)=>{box.checked=p.checks.includes(id);});
            saveBtn.textContent=t('delivery.preset.saveChanges');cancelBtn.hidden=false;
            errWrap.replaceChildren();
            st.info(t('delivery.preset.editing',{name:p.name,id:p.id}));
            name.focus({preventScroll:true});
          }},t('delivery.preset.edit')),
          el('button',{class:'btn small ghost',
            'aria-label':`${t('delivery.preset.delete')}: ${p.name}`,onclick:()=>{
            try{
              if(deleteCustomPreset(p.id)){
                if(editingId===p.id)resetForm();
                const focusKey=captureFocus(listWrap);
                refresh();restoreFocus(listWrap,focusKey);
                if(document.activeElement===document.body)
                  saveBtn.focus({preventScroll:true});
                st.ok(t('delivery.preset.deleted',{name:p.name}));
              }else st.warn(t('delivery.preset.alreadyGone'));
            }catch(e){st.error(e.message);}
          }},t('delivery.preset.delete')))))
      :el('p',{class:'hint'},t('delivery.preset.noneYet')));
  };
  saveBtn.onclick=()=>{
    const checks=[...boxes.entries()].filter(([,v])=>v.box.checked).map(([id])=>id);
    const candidate={...(editingId?{id:editingId}:{}),
      name:name.value,guidance:guidance.value,checks};
    const existingIds=loadCustomPresets()
      .filter(p=>p.id!==editingId).map(p=>p.id);
    const {ok,errors}=validatePreset(candidate,{existingIds});
    if(!ok){
      errWrap.replaceChildren(el('ul',{class:'status error'},
        errors.map(e=>el('li',{},e))));
      st.error(t('delivery.preset.notSaved'));
      return;
    }
    try{
      const saved=saveCustomPreset(candidate);
      resetForm();refresh();
      st.ok(t('delivery.preset.saved',{name:saved.name,version:saved.version}));
    }catch(e){st.error(e.message);}
  };
  const importPicker=filePicker({label:t('delivery.preset.importLabel'),
    accept:'.json,application/json',limitMB:1,
    onFiles:async files=>{
      const [file]=files;
      try{
        if(file.size>1024*1024)
          throw new Error(t('delivery.preset.errImportTooLarge'));
        const {added,skipped}=importCustomPresets(await file.text());
        refresh();
        const detail=skipped.length
          ?t('delivery.preset.skippedPart',{list:skipped.map(x=>
            t('delivery.preset.skippedItem',{name:x.name,reason:x.reason})).join('; ')}):'';
        (added.length?st.ok:st.warn)(
          t('delivery.preset.imported',{count:added.length,detail}));
      }catch(e){st.error(e.message);}
    }});
  refresh();
  return el('section',{},
    el('h3',{},t('delivery.preset.heading')),
    el('p',{class:'hint'},t('delivery.preset.loadHint')),
    el('div',{class:'controls'},field(t('delivery.preset.fieldPreset'),loadSelect),
      el('button',{class:'btn',onclick:()=>{
        const preset=findPreset(loadSelect.value);
        if(!preset){st.error(t('delivery.preset.noLongerExists'));refresh();return;}
        onUseChecks(preset.checks.map(id=>Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id));
        st.ok(t('delivery.preset.checklistReplaced',
          {count:preset.checks.length,name:preset.name}));
      }},t('delivery.preset.useChecks'))),
    countLine,listWrap,
    el('div',{class:'controls'},field(t('delivery.preset.nameField'),name),
      field(t('delivery.preset.guidanceField'),guidance)),
    el('fieldset',{},el('legend',{},t('delivery.preset.checksLegend')),
      [...boxes.values()].map(v=>v.row)),
    errWrap,
    el('div',{class:'controls'},saveBtn,cancelBtn,
      el('button',{class:'btn',onclick:()=>{
        if(!loadCustomPresets().length){
          st.warn(t('delivery.preset.noneToExport'));return;}
        downloadText(JSON.stringify(exportCustomPresets(),null,2),
          'finalora-custom-presets.json','application/json');
        st.ok(t('delivery.preset.exported'));}},
        t('delivery.preset.exportButton'))),
    importPicker);
}
// Slugify a list with options; collisions are reported, and optionally
// numbered (-2, -3, … before the extension) so every output is unique.
export function slugifyList(names,{separator='-',lowercase=true,
    keepExtension=true,numberDuplicates=false,maxLength=80}={}){
  const slugs=(names||[]).map(n=>{
    // slugifyFilename(keepExtension:false) would fold ".mp4" into the
    // slug as "-mp4"; dropping the extension means stripping it first.
    const input=keepExtension?String(n)
      :String(n).replace(/\.[A-Za-z0-9]{1,10}$/,'');
    return slugifyFilename(input,{separator,lowercase,keepExtension,maxLength});
  });
  const seen=new Map(),collisions=new Set();
  const out=slugs.map(slug=>{
    const key=slug.toLowerCase();
    const count=(seen.get(key)||0)+1;
    seen.set(key,count);
    if(count===1)return slug;
    collisions.add(slug);
    if(!numberDuplicates)return slug;
    const dot=slug.lastIndexOf('.');
    const stem=dot>0?slug.slice(0,dot):slug,ext=dot>0?slug.slice(dot):'';
    let n=count,candidate=`${stem}${separator}${n}${ext}`;
    while(seen.has(candidate.toLowerCase())){
      n++;candidate=`${stem}${separator}${n}${ext}`;
    }
    seen.set(candidate.toLowerCase(),1);
    return candidate;
  });
  return {slugs:out,collisions:[...collisions]};
}

// --- Round 9 pure logic (Node-testable; no browser globals) ---
// E05 expected-hash parsing: bare hash, "hash  filename" line, or a whole
// SHA256SUMS listing (the line naming this file wins; ambiguity is named,
// never silently guessed).
export function parseExpectedHash(text,filename=''){
  const raw=String(text??'');
  const runs=raw.toLowerCase().match(/[0-9a-f]+/g)||[];
  const longer=runs.find(x=>x.length>64);
  if(longer)return {hash:null,error:
    t('delivery.e05.errHashLength',{length:longer.length})};
  const lines=raw.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const entries=[];
  for(const line of lines){
    const m=line.match(/^\\?([0-9a-fA-F]{64})[ \t]+\*?(.+)$/);
    if(m)entries.push({hash:m[1].toLowerCase(),
      name:m[2].trim().replace(/\\n/g,'\n').replace(/\\\\/g,'\\')});
  }
  if(entries.length){
    const base=String(filename).split(/[\\/]/).pop();
    const match=entries.find(e=>e.name===filename||e.name.split(/[\\/]/).pop()===base);
    if(match)return {hash:match.hash,matchedName:match.name,
      candidates:entries.length,error:null};
    if(entries.length===1)return {hash:entries[0].hash,
      matchedName:entries[0].name,candidates:1,error:null,
      note:t('delivery.e05.noteNameDiffers',
      {listed:entries[0].name,filename})};
    return {hash:null,candidates:entries.length,error:
      t('delivery.e05.errListingNoMatch',{count:entries.length,filename})};
  }
  const bare=runs.find(x=>x.length===64);
  if(bare)return {hash:bare,matchedName:null,candidates:1,error:null};
  return {hash:null,candidates:0,error:
    t('delivery.e05.errExpectedFormat')};
}
export function hashComparison(actual,expected){
  const a=String(actual).toLowerCase(),e=String(expected).toLowerCase();
  if(a===e)return {match:true,firstDifference:null};
  let i=0;while(i<Math.min(a.length,e.length)&&a[i]===e[i])i++;
  return {match:false,firstDifference:i+1}; // 1-based character position
}

// --- Round 10 pure logic ---
const duplicateHashes=rows=>{
  const by=new Map();
  for(const x of rows){if(!x.sha256)continue;
    if(!by.has(x.sha256))by.set(x.sha256,[]);
    by.get(x.sha256).push(x.name);}
  return [...by.entries()].filter(([,names])=>names.length>1)
    .map(([sha256,names])=>({sha256,names}));
};
// E04 hash exports: GNU sha256sum text (backslash-escaped names) in the
// chosen order, plus identical-content groups. Sorting never changes a
// hash; duplicate content is reported, not merged or removed.
export function hashExports(rows,{sort='original'}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error(t('delivery.e04.errNoHashed'));
  if(!['original','name','size-desc','size-asc'].includes(sort))
    throw new Error(t('delivery.e04.errSort'));
  const sorted=[...rows];
  if(sort==='name')sorted.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  if(sort==='size-desc')sorted.sort((a,b)=>b.size-a.size);
  if(sort==='size-asc')sorted.sort((a,b)=>a.size-b.size);
  const sums=sorted.map(x=>{
    const name=String(x.name).replace(/\\/g,'\\\\').replace(/\n/g,'\\n');
    return `${/\\/.test(name)?'\\':''}${x.sha256}  ${name}`;
  }).join('\n')+'\n';
  return {rows:sorted,sums,sort,duplicates:duplicateHashes(rows),
    totalBytes:rows.reduce((sum,x)=>sum+(Number(x.size)||0),0)};
}
// E06 inventory summary: totals, extremes, per-extension share and
// identical-content groups, all from the hashed rows (nothing guessed
// from extensions beyond grouping; type is the browser-reported MIME).
export function inventorySummary(rows){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error(t('delivery.e06.errNoFiles'));
  const totalBytes=rows.reduce((sum,x)=>sum+(Number(x.size)||0),0);
  const byExt=new Map();
  for(const x of rows){
    const m=/\.([A-Za-z0-9]{1,10})$/.exec(String(x.name));
    const ext=m?'.'+m[1].toLowerCase():'(none)';
    const cur=byExt.get(ext)||{extension:ext,count:0,bytes:0};
    cur.count++;cur.bytes+=Number(x.size)||0;byExt.set(ext,cur);
  }
  const extensions=[...byExt.values()]
    .sort((a,b)=>b.bytes-a.bytes||b.count-a.count)
    .map(x=>({...x,sharePct:totalBytes
      ?Math.round(x.bytes/totalBytes*1000)/10:0}));
  const largest=[...rows].sort((a,b)=>b.size-a.size)[0];
  return {fileCount:rows.length,totalBytes,
    averageBytes:Math.round(totalBytes/rows.length),
    largest:{name:largest.name,size:largest.size},
    emptyFiles:rows.filter(x=>x.size===0).map(x=>x.name),
    extensions,duplicates:duplicateHashes(rows)};
}

// --- Round 11 pure logic ---
const dupNamesOf=rows=>{const seen=new Set(),dups=[];
  for(const x of rows){if(seen.has(x.name)&&!dups.includes(x.name))dups.push(x.name);
    seen.add(x.name);}return dups;};
// E07 manifest summary + exports from the hashed rows. Duplicate names
// make E10 comparison ambiguous; identical content is reported, and
// empty project/version fields are warned about, never silently filled.
export function manifestExports(rows,{project='',version='',generatedAt}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error(t('delivery.e07.errNoHashed'));
  const dupNames=dupNamesOf(rows),duplicates=duplicateHashes(rows);
  const emptyFiles=rows.filter(x=>x.size===0).map(x=>x.name);
  const warnings=[];
  if(dupNames.length)warnings.push(t('delivery.e07.warnDuplicateNames',{names:dupNames.join(', ')}));
  if(duplicates.length)warnings.push(t('delivery.e07.warnIdenticalGroups',{count:duplicates.length}));
  if(emptyFiles.length)warnings.push(t('delivery.e07.warnEmptyFiles',{names:emptyFiles.join(', ')}));
  if(!String(project).trim())warnings.push(t('delivery.e07.warnProjectEmpty'));
  if(!String(version).trim())warnings.push(t('delivery.e07.warnVersionEmpty'));
  const totalBytes=rows.reduce((sum,x)=>sum+(Number(x.size)||0),0);
  const manifest={manifestVersion:1,generator:'Finalora E07',
    project:String(project),version:String(version),
    generatedAt:generatedAt||new Date().toISOString(),
    fileCount:rows.length,totalBytes,files:rows};
  const sums=rows.map(x=>{const name=String(x.name)
      .replace(/\\/g,'\\\\').replace(/\n/g,'\n');
    return `${/\\/.test(name)?'\\':''}${x.sha256}  ${name}`;}).join('\n')+'\n';
  return {manifest,totalBytes,duplicateNames:dupNames,
    duplicateContent:duplicates,emptyFiles,warnings,sums,
    largest:[...rows].sort((a,b)=>b.size-a.size)[0]};
}
// E12 delivery-report data: one source for HTML/Markdown/text/JSON, with
// missing-field and duplicate warnings stated rather than hidden.
export function deliveryReportData(rows,{client='',project='',notes='',
    generatedAt}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error(t('delivery.e12.errNoHashed'));
  const at=generatedAt||new Date().toISOString();
  const totalBytes=rows.reduce((sum,x)=>sum+(Number(x.size)||0),0);
  const dupNames=dupNamesOf(rows),duplicates=duplicateHashes(rows);
  const emptyFiles=rows.filter(x=>x.size===0).map(x=>x.name);
  const largest=rows.reduce((a,b)=>(Number(b.size)||0)>(Number(a.size)||0)?b:a);
  const averageBytes=Math.round(totalBytes/rows.length);
  const warnings=[];
  if(!String(client).trim())warnings.push('Client name is empty.');
  if(!String(project).trim())warnings.push('Project name is empty.');
  if(dupNames.length)warnings.push(`Duplicate filenames: ${dupNames.join(', ')}.`);
  if(duplicates.length)warnings.push(`${duplicates.length} identical-content group(s) in this delivery.`);
  if(emptyFiles.length)warnings.push(`Empty (0-byte) file(s): ${emptyFiles.join(', ')}.`);
  const cell=v=>String(v).replace(/\|/g,'\\|').replace(/\n/g,' ');
  const markdown=['# Delivery Report','',
    `- Project: ${cell(project)||'—'}`,`- Client: ${cell(client)||'—'}`,
    `- Generated: ${at} with Finalora (files processed locally)`,'',
    ...(String(notes).trim()?[String(notes).trim(),'']:[]),
    '| File | Size (bytes) | SHA-256 |','|---|---:|---|',
    ...rows.map(x=>`| ${cell(x.name)} | ${x.size} | \`${x.sha256}\` |`),'',
    `${rows.length} file(s), ${totalBytes} bytes total. Largest: ${cell(largest.name)} (${largest.size} bytes); average ${averageBytes} bytes per file.`,
    'Hashes verify file integrity; they do not prove ownership or authenticity.','']
    .join('\n');
  const text=[`Delivery Report`,`Project: ${project||'—'} · Client: ${client||'—'}`,
    `Generated ${at} with Finalora (files processed locally)`,'',
    ...(String(notes).trim()?[String(notes).trim(),'']:[]),
    ...rows.map(x=>`${x.name}  ${x.size} bytes  sha256:${x.sha256}`),'',
    `${rows.length} file(s), ${totalBytes} bytes total. Largest: ${String(largest.name).replace(/[\r\n]+/g,' ')} (${largest.size} bytes); average ${averageBytes} bytes per file.`,
    'Hashes verify file integrity; they do not prove ownership or authenticity.','']
    .join('\n');
  const json={tool:'Finalora E12 Client Delivery Report',generatedAt:at,
    client:String(client),project:String(project),notes:String(notes),
    fileCount:rows.length,totalBytes,averageBytes,
    largestFile:{name:String(largest.name),size:Number(largest.size)||0},
    duplicateNames:dupNames,emptyFiles,
    duplicateContentGroups:duplicates.length,warnings,files:rows,
    limitations:'Hashes verify file integrity; they do not prove ownership or authenticity.'};
  return {generatedAt:at,totalBytes,averageBytes,
    largestFile:{name:String(largest.name),size:Number(largest.size)||0},
    fileCount:rows.length,
    duplicateNames:dupNames,duplicateContent:duplicates,emptyFiles,
    warnings,markdown,text,json};
}

// --- Round 14 pure logic (pass 13: E02/E05) ---
// E02 slug plan: changed/unchanged, collisions, "file" fallbacks (names
// with no ASCII form) and over-length outputs, from the same slugifyList
// the preview shows. No ranking promise — naming facts only.
export function slugReport(names,opts={}){
  if(!Array.isArray(names))throw new Error(t('delivery.e02.errNamesList'));
  const {slugs,collisions}=slugifyList(names,opts);
  const rows=names.map((name,i)=>({original:String(name),slug:slugs[i],
    changed:String(name)!==slugs[i],
    fallback:/^file(\.\w+)?$/.test(slugs[i])&&!/^file(\.\w+)?$/i.test(String(name))}));
  const maxLength=Number(opts.maxLength)||80;
  const fallbacks=rows.filter(r=>r.fallback).map(r=>r.original);
  const overLength=rows.filter(r=>r.slug.replace(/\.[A-Za-z0-9]{1,10}$/,'').length>maxLength).map(r=>r.slug);
  const changed=rows.filter(r=>r.changed).length;
  // Round 24 pass 23: E02 had a verdict with no reasons anywhere and a
  // bare slug-list txt. Reasons are catalogued (this builder lives in
  // the tool module); exports below carry them like the screen does.
  const verdict=!names.length?t('delivery.e02.verdictNone')
    :collisions.length&&!opts.numberDuplicates
      ?t('delivery.e02.verdictCollisions')
    :fallbacks.length?t('delivery.e02.verdictFileFallback')
    :overLength.length?t('delivery.e02.verdictOverLength')
    :t('delivery.e02.verdictReady');
  const reasons=[];
  if(!names.length)reasons.push(t('delivery.e02.reasonNone'));
  else{
    reasons.push(t('delivery.e02.reasonChanged',
      {changed,total:rows.length,unchanged:rows.length-changed}));
    if(collisions.length&&!opts.numberDuplicates)
      reasons.push(t('delivery.e02.reasonCollisions',
        {names:collisions.join(', ')}));
    if(collisions.length&&opts.numberDuplicates)
      reasons.push(t('delivery.e02.reasonNumbered',
        {names:collisions.join(', ')}));
    if(fallbacks.length)reasons.push(t('delivery.e02.reasonFallbacks',
      {names:fallbacks.join(', ')}));
    if(overLength.length)reasons.push(t('delivery.e02.reasonOverLength',
      {names:overLength.join(', '),max:maxLength}));
  }
  const note='Accents fold to ASCII; names without an ASCII form become \u201cfile\u201d. Readable names only; this does not promise search-engine ranking improvements.';
  const csv=toCsv(rows.map(r=>({original:r.original,slug:r.slug,
    changed:r.changed?'yes':'no',fallback:r.fallback?'yes':'no'})),
    ['original','slug','changed','fallback']);
  const markdown=['# Readable filenames','',
    `- Verdict: ${verdict}`,...reasons.map(r=>`- ${r}`),'',
    '| Original | Filename |','|---|---|',
    ...rows.map(r=>`| ${r.original.replace(/\|/g,'\\|')} | \`${r.slug}\` |`),'',
    `${changed} of ${rows.length} name(s) changed.`,note,''].join('\n');
  const txt=[t('delivery.e02.reportTitle'),
    `Verdict: ${verdict}`,...reasons.map(r=>`- ${r}`),'',
    ...rows.map(r=>`${r.original} -> ${r.slug}`),'',note,''].join('\n');
  return {verdict,reasons,rows,slugs,collisions,
    changed,unchanged:rows.length-changed,fallbacks,overLength,
    csv,markdown,txt,note};
}
// E05 verification report: one source for the verdict panel and the
// JSON/text exports, so an exported record can never disagree with the
// screen. A match proves byte identity with the expected hash, nothing
// about who produced the file.
export function hashVerifyReport({fileName='',size=null,actual='',parsed,
    generatedAt}={}){
  if(!parsed||parsed.error||!parsed.hash)
    throw new Error(parsed?.error||t('delivery.e05.errNoExpected'));
  // Round 76 pass 71 wiring: same hostile-input rules as the lazy
  // hashVerifyAnalysis — forged/bidi/control/reserved names drop
  // whole, listing note text is never exported, absurd size/listing
  // facts normalise, forged stamps are replaced. Catalogued reasons
  // below stay the user-facing copy.
  const badName=(v,allowPath=false)=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||(!allowPath&&/[\\/]/.test(v))
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ||v.trim().length>255
    ||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
      .test(v.trim().split(/[\\/]/).pop()||'');
  const cleanName=(v,allowPath)=>badName(v,allowPath)?null
    :v.replace(/[\r\n\t]+/g,' ').trim()||null;
  const cmp=hashComparison(actual,parsed.hash);
  const sizeOk=typeof size==='number'&&Number.isFinite(size)
    &&size>=0&&size===Math.floor(size)&&size<=8589934592;
  const entriesOk=typeof parsed.candidates==='number'
    &&Number.isInteger(parsed.candidates)
    &&parsed.candidates>=1&&parsed.candidates<=100000;
  const stampOk=typeof generatedAt==='string'&&generatedAt
    &&!badName(generatedAt,true);
  const report={tool:'E05',file:cleanName(String(fileName??''))||'',
    sizeBytes:sizeOk?size:null,
    generatedAt:stampOk
      ?generatedAt.replace(/[\r\n\t]+/g,' ').trim().slice(0,64)
      :new Date().toISOString(),
    expected:String(parsed.hash).toLowerCase(),
    calculated:String(actual).toLowerCase(),
    verdict:cmp.match?'Match':'Mismatch',
    firstDifference:cmp.firstDifference,
    matchedName:parsed.matchedName
      ?cleanName(String(parsed.matchedName),true):null,
    listingEntries:entriesOk?parsed.candidates:1,
    note:null,notePresent:!!parsed.note,
    limitation:t('delivery.e05.limitation')};
  // Round 23 pass 22: measured reasons + CSV/Markdown alongside the
  // existing JSON/txt, all from this one report object.
  const reasons=[cmp.match?t('delivery.e05.reasonMatch')
    :t('delivery.e05.reasonMismatch',{position:cmp.firstDifference}),
    !report.matchedName?t('delivery.e05.reasonDirect')
      :report.listingEntries===1
        ?t('delivery.e05.reasonListingOne',{name:report.matchedName})
        :t('delivery.e05.reasonListingMany',
          {name:report.matchedName,count:report.listingEntries}),
    ];
  const text=['SHA-256 verification','',
    `File: ${report.file}`,`Verdict: ${report.verdict}`,
    ...reasons.map(r=>`- ${r}`),
    `Expected:   ${report.expected}`,`Calculated: ${report.calculated}`,
    '',report.limitation,''].join('\n');
  const csv=toCsv([{file:report.file,size_bytes:report.sizeBytes??'',
    verdict:report.verdict,first_difference:cmp.firstDifference??'',
    expected:report.expected,calculated:report.calculated,
    matched_name:report.matchedName??'',
    listing_entries:report.listingEntries}],
    ['file','size_bytes','verdict','first_difference','expected',
     'calculated','matched_name','listing_entries']);
  const markdown=['# SHA-256 verification','',
    `- File: ${report.file.replace(/\|/g,'\\|')}`,
    `- Verdict: ${report.verdict}`,
    ...reasons.map(r=>`- ${r}`),
    `- Expected: \`${report.expected}\``,
    `- Calculated: \`${report.calculated}\``,'',
    '## Limitations','',report.limitation,''].join('\n');
  return {...report,reasons,text,csv,markdown,
    json:JSON.stringify({...report,reasons},null,2)};
}
export const deliveryTools={
E01:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const analysis=await loadAnalysis(loadPackage,out);
  if(!analysis)return;
  const {renamePlanWarnings,renamePlanExports}=analysis;
  const prefix=textInput(''),suffix=textInput(''),find=textInput(''),replace=textInput('');
  const pattern=textInput('',{placeholder:t('delivery.e01.patternPlaceholder',
    {name:'{name}',n:'{n}',ext:'{ext}'})});
  const numbering=el('input',{type:'checkbox'}),start=numInput(1,{min:0}),pad=numInput(3,{min:1,max:6});
  const preview=el('div',{});
  const compute=()=>renameFiles(files.map(f=>f.name),{prefix:prefix.value,suffix:suffix.value,
    find:find.value,replace:replace.value,pattern:pattern.value,numbering:numbering.checked,
    start:num(start.value,1),pad:num(pad.value,3,0,10)});
  const dupesOf=names=>names.map(x=>x.to.toLowerCase()).filter((v,i,a)=>a.indexOf(v)!==i);
  const show=()=>{
    const names=compute(),dupes=dupesOf(names);
    const check=renamePlanWarnings(names);
    const plan=renamePlanExports(names).analysis;
    preview.replaceChildren(
      resultTable([[t('delivery.common.verdict'),plan.verdict],
        ...plan.reasons.slice(0,5).map(x=>[t('delivery.common.note'),x])]),
      dupes.length?el('p',{role:'status',class:'status error'},
        t('delivery.e01.duplicateNames',{names:[...new Set(dupes)].join(', ')})):null,
      pattern.value&&!pattern.value.includes('{ext}')&&files.some(f=>/\.[^.]+$/.test(f.name))
        ?el('p',{role:'status',class:'status warn'},t('delivery.e01.patternNoExt',{ext:'{ext}'})):null,
      ...check.warnings.slice(0,20).map(w=>el('p',{role:'status',class:'status warn'},w)),
      check.warnings.length>20?el('p',{class:'hint'},
        t('delivery.e01.moreWarnings',{count:check.warnings.length-20})):null,
      el('p',{class:'hint'},t('delivery.e01.changeSummary',{changed:check.changed,unchanged:check.unchanged})),
      dataTable([t('delivery.e01.currentName'),t('delivery.e01.newName')],names.map(x=>[x.from,x.to])));
  };
  [prefix,suffix,find,replace,pattern,start,pad].forEach(i=>i.addEventListener('input',show));
  numbering.addEventListener('change',show);show();
  const prog=progressBar();let controller=null;
  const cancelBtn=el('button',{class:'btn ghost',disabled:true,
    onclick:()=>controller?.abort()},
    t('delivery.common.cancel'));
  const btn=el('button',{class:'btn primary'},t('delivery.e01.downloadZip'));
  btn.onclick=busy(btn,st,async()=>{
    const names=compute();
    if(dupesOf(names).length)throw new Error(t('delivery.e01.errDuplicateNames'));
    const total=files.reduce((s,f)=>s+f.size,0);
    // Guard + entry count from metadata, before any read.
    if(total>MAX_ZIP_BYTES)throw new Error(t('delivery.e01.errZipGuard',
      {total:formatBytes(total),limit:formatLimitMB(MAX_ZIP_LIMIT_MB)}));
    if(files.length>65535)throw new Error(t('delivery.common.errZipTooMany',
      {count:files.length}));
    controller=new AbortController();cancelBtn.disabled=false;
    try{
      let buildZipBlob;
      try{({buildZipBlob}=await loadZip());}
      catch{throw new Error(t('tool.loadFailed'));}
      if(!btn.isConnected||controller.signal.aborted){
        st.warn(t('delivery.common.cancelledNothingSaved'));return;}
      st.info(t('delivery.e08.packagingLocally'));
      // Streaming builder: Blob-referenced, slice CRC, deflate
      // <=256 MiB/entry; no whole-file reads. Cancel per slice.
      const built=await buildZipBlob(
        files.map((f,i)=>({name:names[i].to,blob:f})),
        {signal:controller.signal,maxTotalBytes:MAX_ZIP_BYTES,
         compress:true,
         onProgress:p=>prog.set(p.done,p.total||1)});
      downloadBlob(built.blob,'finalora-renamed.zip');
      const saving=built.totalBytes>0
        ?Math.round((1-built.archiveBytes/built.totalBytes)*100):0;
      st.ok(t('delivery.e01.renamedStatus',{count:files.length,
        archive:formatBytes(built.archiveBytes),
        compression:built.compressionUsed
          ?t('delivery.e08.compressionSaved',{saving})
          :t('delivery.e08.compressionNone')}));
    }catch(e){
      if(isCancelledError(e)){
        st.warn(t('delivery.common.cancelledNothingSaved'));return;}
      throw e;
    }finally{prog.done();
      const hadFocus=document.activeElement===cancelBtn;
      cancelBtn.disabled=true;controller=null;
      if(hadFocus)st.box.focus({preventScroll:true});}
  });
  out.append(el('div',{class:'controls'},field(t('delivery.e01.prefix'),prefix),field(t('delivery.e01.suffix'),suffix),
    field(t('delivery.e01.find'),find),field(t('delivery.e01.replaceWith'),replace),field(t('delivery.e01.patternField',{name:'{name}',n:'{n}',ext:'{ext}'}),pattern),
    field(t('delivery.e01.addNumbering'),numbering),field(t('delivery.e01.startAt'),start),field(t('delivery.e01.numberPadding'),pad)),
    preview,el('div',{class:'controls'},btn,
    cancelBtn,
    el('button',{class:'btn',onclick:()=>downloadText(compute().map(x=>`${x.from} -> ${x.to}`).join('\n'),'rename-plan.txt')},
      t('delivery.e01.downloadPlanTxt')),
    el('button',{class:'btn',onclick:()=>{downloadText(renamePlanExports(compute()).csv,
      'rename-plan.csv','text/csv');st.ok(t('delivery.e01.planCsvDownloaded'));}},
      t('delivery.e01.downloadPlanCsv')),
    el('button',{class:'btn',onclick:()=>{downloadText(renamePlanExports(compute()).json,
      'rename-plan.json','application/json');st.ok(t('delivery.e01.planJsonDownloaded'));}},
      t('delivery.e01.downloadPlanJson')),
    el('button',{class:'btn',onclick:()=>{downloadText(
      renamePlanExports(compute(),
        {generatedAt:new Date().toISOString()}).markdown,
      'rename-plan.md','text/markdown');
      st.ok(t('delivery.e01.planMarkdownDownloaded'));}},
      t('delivery.common.downloadMarkdown'))),prog.wrap);
}),
E02:(r,tool)=>{
  // Round 68 playground: E02 only reads filenames, so it wires the
  // session banner itself. The session file seeds the name list
  // (genuinely a starting file here); a pick keeps its first file
  // as the session file only within this tool's limit, stated
  // plainly when it is not kept. Editing names detaches the list
  // from the session file, so Remove then keeps the user's names.
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const bannerBox=el('div',{});
  let generation=0,currentFiles=[],seeded=false,blockedReason=null;
  const copy=deliverySessionCopy(()=>({seeded,
    count:currentFiles.length,blockedReason,accept:'*/*'}));
  const gateReason=file=>deliverySessionGate(file,tool,
    {accept:'*/*',needsPair:false});
  function renderBanner(){
    const entry=sessionFiles.get('delivery');
    const isCurrent=!!entry&&currentFiles
      .some(f=>isSameSessionFile(entry.file,f));
    blockedReason=entry&&!isCurrent?gateReason(entry.file):null;
    const state=isCurrent?'current':blockedReason?'blocked':'available';
    const banner=sessionBanner({el,copy,entry,
      otherEntry:sessionFiles.others('delivery')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading:false,
      onUse:()=>{const e=sessionFiles.get('delivery');
        if(e)seedFromSession(e.file);},
      onSwitch:()=>picker.click(),
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;currentFiles=[];seeded=false;
    names.value='';render([]);
  }
  function removeSession(){
    const removed=sessionFiles.clear('delivery');
    if(!removed)return;
    const showing=currentFiles
      .some(f=>isSameSessionFile(removed.file,f));
    generation++;
    if(showing)unloadTool();
    renderBanner();
    st.info(t('delivery.session.removed',{name:removed.name}));
  }
  function seedFromSession(file){
    generation++;
    names.value=file.name;
    currentFiles=[file];seeded=true;
    render([file.name]);renderBanner();
    st.info(t('delivery.session.loading',{name:file.name}));
  }
  function loadPicked(files){
    generation++;
    const list=[...files];
    currentFiles=list;seeded=false;
    render(list.map(f=>f.name));
    // Name rendering succeeded; keep the first file as the session
    // file only within this tool's limit (the picker itself does
    // not enforce it, and filenames over the limit still render).
    const first=list[0];
    if(first&&(!tool.limitMB
        ||first.size<=tool.limitMB*1024*1024)){
      sessionFiles.set('delivery',first);
      renderBanner();
    }else{
      renderBanner();
      if(first)st.warn(t('delivery.session.notKeptTooLarge',
        {name:first.name,size:formatBytes(first.size),
         limit:formatLimitMB(tool.limitMB)}));
    }
  }
  const picker=filePicker({label:t('delivery.e02.orChooseFiles'),
    multiple:true,limitMB:tool.limitMB,
    onFiles:files=>loadPicked(files)});
  const names=el('textarea',{rows:5,placeholder:t('delivery.e02.namesPlaceholder'),
    'aria-label':t('delivery.e02.namesAria')});
  const separator=selectInput([['-',t('delivery.e02.hyphen')],['_',t('delivery.e02.underscore')]]);
  const lower=el('input',{type:'checkbox',checked:true});
  const keepExt=el('input',{type:'checkbox',checked:true});
  const numberDupes=el('input',{type:'checkbox'});
  const maxLen=numInput(80,{min:10,max:200});
  let current=[];
  const render=list=>{
    current=list;
    const rep=slugReport(list,{
      separator:separator.value,lowercase:lower.checked,
      keepExtension:keepExt.checked,numberDuplicates:numberDupes.checked,
      maxLength:num(maxLen.value,80,10,200)});
    const {slugs,collisions}=rep;
    out.replaceChildren(
      collisions.length&&!numberDupes.checked?el('p',{role:'status',class:'status warn'},
        t('delivery.e02.collisionWarn',{names:collisions.join(', ')})):null,
      collisions.length&&numberDupes.checked?el('p',{role:'status',class:'status ok'},
        t('delivery.e02.duplicatesNumbered',{names:collisions.join(', ')})):null,
      list.length?resultTable([[t('delivery.common.verdict'),rep.verdict],
        ...rep.reasons.map(x=>[t('delivery.common.note'),x]),
        [t('delivery.e02.changedUnchanged'),`${rep.changed} / ${rep.unchanged}`],
        ...(rep.fallbacks.length?[[t('delivery.e02.becameFile'),rep.fallbacks.join(', ')]]:[])]):null,
      list.length?dataTable([t('delivery.e02.original'),t('delivery.e02.seoFilename')],list.map((n,i)=>[n,slugs[i]]))
        :el('p',{class:'hint'},t('delivery.e02.emptyHint')),
      list.length?el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>downloadText(slugs.join('\n')+'\n','readable-filenames.txt')},
          t('delivery.e02.downloadListTxt')),
        el('button',{class:'btn',onclick:()=>copyText(slugs.join('\n'),st,t('delivery.e02.copied'))},
          t('delivery.e02.copyList')),
        el('button',{class:'btn',onclick:()=>downloadText(rep.csv,'readable-filenames.csv','text/csv')},
          t('delivery.common.downloadCsv')),
        el('button',{class:'btn',onclick:()=>downloadText(rep.markdown,'readable-filenames.md','text/markdown')},
          t('delivery.common.downloadMarkdown')),
        el('button',{class:'btn',onclick:()=>downloadText(rep.txt,'readable-filenames-report.txt','text/plain;charset=utf-8')},
          t('delivery.common.downloadReportTxt')),
        el('button',{class:'btn',onclick:()=>downloadText(
          JSON.stringify({tool:'E02',generatedAt:new Date().toISOString(),
            verdict:rep.verdict,reasons:rep.reasons,
            changed:rep.changed,unchanged:rep.unchanged,
            collisions:rep.collisions,fallbacks:rep.fallbacks,
            overLength:rep.overLength,rows:rep.rows,
            note:rep.note},null,2),'readable-filenames.json','application/json')},
          t('delivery.common.downloadJson'))):null);
  };
  const rerender=()=>render(current);
  names.addEventListener('input',()=>{
    if(currentFiles.length){currentFiles=[];seeded=false;renderBanner();}
    render(names.value.split('\n').map(s=>s.trim()).filter(Boolean));});
  [separator,lower,keepExt,numberDupes].forEach(c=>c.addEventListener('change',rerender));
  maxLen.addEventListener('input',rerender);
  render([]);
  r.append(bannerBox,field(t('delivery.e02.namesField'),names),
    picker,
    el('div',{class:'controls'},field(t('delivery.e02.separator'),separator),
      field(t('delivery.e02.lowercase'),lower),field(t('delivery.e02.keepExtension'),keepExt),
      field(t('delivery.e02.numberDuplicates'),numberDupes),
      field(t('delivery.e02.maxLength'),maxLen)),
    el('p',{class:'hint'},t('delivery.e02.hint')),
    st.box,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('delivery.common.reset')));
  renderBanner();
  watchToolMount(r,{
    onConnected:()=>{
      const entry=sessionFiles.get('delivery');
      if(entry&&!currentFiles.length&&!gateReason(entry.file))
        seedFromSession(entry.file);
      else renderBanner();
    },
    onTeardown:()=>{generation++;},
  });
},
E03:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const prog=progressBar();
  const engineLabel=el('p',{class:'hint'},t('delivery.e03.engineChosen'));
  const controller=new AbortController();
  const cancelBtn=el('button',{class:'btn ghost',disabled:true,
    onclick:()=>controller.abort()},t('delivery.e03.cancelHashing'));
  // Shown only if the lazily loaded batch engine fails to load; this
  // flow stays pending so a successful retry resumes the duplicate check.
  const retryBtn=el('button',{class:'btn primary',hidden:true},
    t('delivery.e03.retryEngine'));
  out.append(el('div',{class:'controls'},cancelBtn,retryBtn),engineLabel,prog.wrap);
  // Resolves true on Retry, false if the user cancels while waiting.
  const waitForRetry=()=>new Promise(resolve=>{
    const done=value=>{if(document.activeElement===retryBtn)
        (cancelBtn.disabled?st.box:cancelBtn).focus({preventScroll:true});
      retryBtn.hidden=true;retryBtn.onclick=null;
      controller.signal.removeEventListener('abort',onAbort);resolve(value);};
    const onAbort=()=>done(false);
    retryBtn.hidden=false;
    retryBtn.onclick=()=>done(true);
    if(controller.signal.aborted)done(false);
    else controller.signal.addEventListener('abort',onAbort,{once:true});
  });
  // Only same-size files can be exact duplicates — hash just those.
  const bySize=new Map();
  files.forEach(f=>{if(!bySize.has(f.size))bySize.set(f.size,[]);bySize.get(f.size).push(f);});
  const candidates=[...bySize.values()].filter(g=>g.length>1).flat();
  let rows=[],engineNote='';
  if(!candidates.length){
    engineLabel.textContent=t('delivery.e03.engineNotNeeded');
  }else{
    cancelBtn.disabled=false;
    try{
      let hashFilesInBatch;
      for(;;){
        engineLabel.textContent=t('delivery.e03.engineLoading');
        try{({hashFilesInBatch}=await loadBatch());break;}
        catch(e){
          if(controller.signal.aborted)throw e;
          engineLabel.textContent=t('delivery.e03.engineLoadFailed');
          st.error(t('delivery.e03.engineLoadError'));
          if(!await waitForRetry()){
            {const hadFocus=document.activeElement===cancelBtn;
            prog.done();cancelBtn.disabled=true;
            if(hadFocus)st.box.focus({preventScroll:true});}
            st.warn(t('delivery.e03.cancelled'));
            return;
          }
        }
      }
      if(controller.signal.aborted){
        {const hadFocus=document.activeElement===cancelBtn;
            prog.done();cancelBtn.disabled=true;
            if(hadFocus)st.box.focus({preventScroll:true});}
        st.warn(t('delivery.e03.cancelled'));
        return;
      }
      // Worker path streams each file in transferable chunks with real
      // byte progress; if the worker is unavailable the same hashing
      // runs on the main thread and the label says why.
      const batch=await hashFilesInBatch(candidates,{
        signal:controller.signal,
        onEngine:info=>{engineLabel.textContent=t('delivery.e03.engineLine',{label:info.label});},
        onProgress:p=>{
          // New selection / Reset detaches this panel; stop hashing
          // files nobody is waiting for.
          if(!engineLabel.isConnected)controller.abort();
          else prog.set(p.done,p.total||1);
        }});
      rows=batch.rows;
      engineNote=t('delivery.e03.engineVia',{label:batch.label});
    }catch(e){
      {const hadFocus=[cancelBtn,retryBtn].includes(document.activeElement);
      prog.done();cancelBtn.disabled=true;retryBtn.hidden=true;
      if(hadFocus)st.box.focus({preventScroll:true});}
      if(controller.signal.aborted||e?.code==='cancelled'||e?.name==='AbortError'){
        st.warn(t('delivery.e03.cancelled'));
        return;
      }
      throw e;
    }
    {const hadFocus=[cancelBtn,retryBtn].includes(document.activeElement);
      prog.done();cancelBtn.disabled=true;retryBtn.hidden=true;
      if(hadFocus)st.box.focus({preventScroll:true});}
  }
  const analysis=await loadAnalysis(loadIntegrity,out);
  if(!analysis)return;
  const {duplicateGroups,duplicateExports}=analysis;
  const result=duplicateGroups(rows);
  const dupes=result.groups,wasted=result.wastedBytes;
  // Round 22 pass 21: verdict with reasons in both outcomes, Markdown
  // report, and report downloads even when no duplicates were found.
  const exports_=duplicateExports(result,{filesChecked:files.length,
    candidatesHashed:candidates.length,
    generatedAt:new Date().toISOString()});
  const dupA=exports_.analysis;
  const verdictTable=resultTable(
    [[t('delivery.common.verdict'),dupA.verdict],
     ...dupA.reasons.map(x=>[t('delivery.common.note'),x])]);
  const mdBtn=el('button',{class:'btn',onclick:()=>{downloadText(
      exports_.markdown,'duplicate-report.md','text/markdown');
      st.ok(t('delivery.common.labelDownloaded',{label:'Markdown'}));}},
    t('delivery.common.downloadMarkdown'));
  out.append(verdictTable,dupes.length
    ?el('div',{},el('h3',{},t('delivery.e03.groupsHeading',
        {count:dupes.length,size:formatBytes(wasted)})),
      resultTable([[t('delivery.e03.filesChecked'),files.length],
        [t('delivery.e03.candidatesHashed'),result.hashedCount],
        [t('delivery.e03.uniqueContents'),result.uniqueCount],
        [t('delivery.e03.redundantCopies'),result.redundantCount]]),
      dataTable([t('delivery.e03.shaFirst16'),t('delivery.e03.keepFirst'),
          t('delivery.e03.redundantCopies'),t('delivery.e03.sizeEach')],
        dupes.map(g=>[g.sha256.slice(0,16)+'\u2026',g.keep,g.redundant.join(', '),formatBytes(g.size)])),
      el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>{downloadText(exports_.csv,
          'duplicate-copies.csv','text/csv');st.ok(t('delivery.e03.redundantCsvDownloaded'));}},
          t('delivery.e03.downloadRedundantCsv')),
        el('button',{class:'btn',onclick:()=>{downloadText(exports_.txt,
          'duplicate-copies.txt');st.ok(t('delivery.e03.redundantTxtDownloaded'));}},
          t('delivery.e03.downloadRedundantTxt')),
        el('button',{class:'btn',onclick:()=>{downloadText(exports_.json,
          'duplicate-report.json','application/json');st.ok(t('delivery.e03.reportJsonDownloaded'));}},
          t('delivery.common.downloadReportJson')),mdBtn))
    :el('div',{},el('p',{role:'status',class:'status ok'},
        t('delivery.e03.noDuplicates',{count:files.length})),
      el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>{downloadText(exports_.json,
          'duplicate-report.json','application/json');
          st.ok(t('delivery.e03.reportJsonDownloaded'));}},
          t('delivery.common.downloadReportJson')),mdBtn)),
    el('p',{class:'hint'},t('delivery.e03.hint')));
  st.ok(t('delivery.e03.complete',
    {count:candidates.length,engine:engineNote}));
}),
E04:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const rows=await hashWithCancel(files,out,st);
  if(!rows)return;
  const analysis=await loadAnalysis(loadIntegrity,out);
  if(!analysis)return;
  const {hashReportExports}=analysis;
  const sort=selectInput([['original',t('delivery.e04.sortOriginal')],['name',t('delivery.e04.sortName')],
    ['size-desc',t('delivery.e04.sortLargest')],['size-asc',t('delivery.e04.sortSmallest')]]);
  const body=el('div',{});
  const render=()=>{
    const ex=hashExports(rows,{sort:sort.value});
    const report=hashReportExports(ex.rows,{sort:ex.sort,
      duplicates:ex.duplicates,generatedAt:new Date().toISOString()});
    const a=report.analysis;
    const dlReport=(get,name,mime,label)=>el('button',{class:'btn',
      onclick:()=>{downloadText(get(),name,mime);
        st.ok(t('delivery.common.labelDownloaded',{label}));}},label);
    body.replaceChildren(
      resultTable([[t('delivery.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('delivery.common.note'),x])]),
      ex.duplicates.length?el('p',{role:'status',class:'status warn'},
        t('delivery.e04.identicalWarn',
          {groups:ex.duplicates.map(d=>d.names.join(' = ')).join('; ')})):null,
      dataTable([t('delivery.common.file'),t('delivery.common.size'),t('delivery.common.sha256')],ex.rows.map(x=>[x.name,formatBytes(x.size),x.sha256])),
      el('div',{class:'controls'},
       el('button',{class:'btn primary',onclick:()=>downloadText(ex.sums,'SHA256SUMS.txt')},
         t('delivery.e04.downloadSums')),
       el('button',{class:'btn',onclick:()=>copyText(ex.sums,st,t('delivery.e04.sumsCopied'))},
         t('delivery.e04.copySums')),
       el('button',{class:'btn',onclick:()=>copyText(ex.rows.map(x=>x.sha256).join('\n'),st,t('delivery.e04.hashesCopied'))},
         t('delivery.e04.copyHashesOnly')),
       el('button',{class:'btn',onclick:()=>{downloadText(JSON.stringify(
         {tool:'Finalora E04 SHA-256',generatedAt:new Date().toISOString(),
          sort:ex.sort,totalBytes:ex.totalBytes,files:ex.rows,
          duplicateContent:ex.duplicates},null,2),'sha256-hashes.json',
         'application/json');st.ok(t('delivery.e04.hashesJsonDownloaded'));}},
         t('delivery.common.downloadJson')),
       dlReport(()=>report.csv,'sha256-hashes.csv','text/csv',
         t('delivery.common.downloadCsv')),
       dlReport(()=>report.markdown,'sha256-hashes.md','text/markdown',
         t('delivery.common.downloadMarkdown')),
       dlReport(()=>report.txt,'sha256-report.txt',
         'text/plain;charset=utf-8',
         t('delivery.common.downloadReportTxt'))));
  };
  sort.addEventListener('change',render);render();
  out.append(el('div',{class:'controls'},field(t('delivery.e04.listOrder'),sort)),body,
    el('p',{class:'hint'},t('delivery.e04.hint')));
  st.ok(t('delivery.e04.hashedStatus',{count:rows.length}));
}),
E05:(r,tool)=>filesTool(r,tool,async({files:[file],out,st})=>{
  const expected=el('textarea',{rows:4,
    placeholder:t('delivery.e05.expectedPlaceholder'),
    'aria-label':t('delivery.e05.expectedAria')});
  const panel=hashingPanel(out);
  let actual;
  try{
    actual=await sha256Hex(file,{signal:panel.signal,
      onProgress:(d,total)=>panel.prog.set(d,total||1)});
  }catch(e){
    if(isCancelledError(e)){
      st.warn(t('delivery.common.hashingCancelled'));return;}
    throw e;
  }finally{panel.finish();}
  const result=el('div',{});
  out.append(resultTable([[t('delivery.common.file'),file.name],
      [t('delivery.common.size'),formatBytes(file.size)],
      [t('delivery.e05.calculatedSha'),actual]]),
   el('div',{class:'controls'},
   field(t('delivery.e05.expectedField'),expected,t('delivery.e05.expectedHint')),
   el('button',{class:'btn primary',onclick:()=>{
     const parsed=parseExpectedHash(expected.value,file.name);
     if(parsed.error){result.replaceChildren(el('p',{role:'status',class:'status error'},parsed.error));
       st.error(parsed.error);return;}
     const rep=hashVerifyReport({fileName:file.name,size:file.size,actual,parsed});
     const cmp={match:rep.verdict==='Match',firstDifference:rep.firstDifference};
     const where=parsed.matchedName?t('delivery.e05.whereLine',
       {name:parsed.matchedName,entries:parsed.candidates>1
         ?t('delivery.e05.whereEntries',{count:parsed.candidates}):''}):'';
     result.replaceChildren(resultTable([
       [t('delivery.e05.expected'),parsed.hash],[t('delivery.e05.calculated'),actual],
       [t('delivery.common.verdict'),cmp.match?t('delivery.e05.match')
         :t('delivery.e05.mismatch',{position:cmp.firstDifference})],
       ...rep.reasons.map(x=>[t('delivery.common.note'),x])]),
       parsed.note?el('p',{role:'status',class:'status warn'},parsed.note):null,
       el('p',{class:'hint'},rep.limitation),
       el('div',{class:'controls'},
         el('button',{class:'btn',onclick:()=>{downloadText(rep.json,
           `${fileStem(file.name)}-sha256-verification.json`,'application/json');
           st.ok(t('delivery.e05.recordDownloaded'));}},t('delivery.e05.downloadRecordJson')),
         el('button',{class:'btn',onclick:()=>{downloadText(rep.text,
           `${fileStem(file.name)}-sha256-verification.txt`,'text/plain;charset=utf-8');
           st.ok(t('delivery.e05.recordDownloaded'));}},t('delivery.e05.downloadRecordTxt')),
         el('button',{class:'btn',onclick:()=>{downloadText(rep.csv,
           `${fileStem(file.name)}-sha256-verification.csv`,'text/csv');
           st.ok(t('delivery.e05.recordDownloaded'));}},t('delivery.e05.downloadRecordCsv')),
         el('button',{class:'btn',onclick:()=>{downloadText(rep.markdown,
           `${fileStem(file.name)}-sha256-verification.md`,'text/markdown');
           st.ok(t('delivery.e05.recordDownloaded'));}},t('delivery.e05.downloadRecordMd'))));
     cmp.match?st.ok(t('delivery.e05.matchStatus',{where}))
       :st.error(t('delivery.e05.mismatchStatus',{where}));
   }},t('delivery.e05.verify')),
   el('button',{class:'btn',onclick:()=>copyText(actual,st,t('delivery.e05.hashCopied'))},t('delivery.e05.copyHash'))),
   result);
},{multiple:false,label:t('delivery.e05.chooseFile')}),
E06:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const rows=await hashWithCancel(files,out,st);
  if(!rows)return;
  const analysis=await loadAnalysis(loadReport,out);
  if(!analysis)return;
  const {inventoryExports}=analysis;
  const sum=inventorySummary(rows),total=sum.totalBytes;
  const buildInv=()=>inventoryExports(rows,
    {generatedAt:new Date().toISOString()});
  const inv=buildInv().analysis;
  out.append(resultTable([[t('delivery.common.files'),sum.fileCount],[t('delivery.common.totalSize'),formatBytes(total)],
      [t('delivery.e06.averageSize'),formatBytes(sum.averageBytes)],
      [t('delivery.common.largestFile'),t('delivery.common.largestValue',
        {name:sum.largest.name,size:formatBytes(sum.largest.size)})],
      [t('delivery.common.emptyFiles'),sum.emptyFiles.length
        ?sum.emptyFiles.join(', '):t('delivery.common.none')],
      [t('delivery.common.identicalGroups'),sum.duplicates.length
        ?sum.duplicates.map(d=>d.names.join(' = ')).join('; '):t('delivery.common.none')],
      [t('delivery.e06.medianSize'),formatBytes(inv.medianBytes)],
      [t('delivery.e06.largestShare'),
        t('delivery.e06.largestShareValue',{pct:String(inv.largestSharePct)})],
      [t('delivery.common.verdict'),inv.verdict],
      ...inv.reasons.map(x=>[t('delivery.common.note'),x])]),
    el('h3',{},t('delivery.e06.byExtension')),
    dataTable([t('delivery.e06.extension'),t('delivery.common.files'),
        t('delivery.common.size'),t('delivery.e06.shareOfTotal')],
      sum.extensions.map(x=>[x.extension==='(none)'
          ?t('delivery.e06.noExtension'):x.extension,x.count,
        formatBytes(x.bytes),
        t('delivery.common.sharePctValue',{pct:String(x.sharePct)})])),
    dataTable([t('delivery.common.file'),t('delivery.common.size'),t('delivery.common.type')],rows.map(x=>[x.name,formatBytes(x.size),x.type])),
    el('p',{class:'hint'},t('delivery.e06.hint')),
    el('div',{class:'controls'},
     // Round 25 pass 24: all four formats from inventoryExports, so
     // CSV/JSON/Markdown carry the verdict/reasons like the txt did
     // (JSON keeps the files array E10 imports).
     el('button',{class:'btn primary',onclick:()=>downloadText(
       buildInv().csv,'file-inventory.csv','text/csv')},
       t('delivery.common.downloadCsv')),
     el('button',{class:'btn',onclick:()=>downloadText(
       buildInv().json,'file-inventory.json','application/json')},
       t('delivery.common.downloadJson')),
     el('button',{class:'btn',onclick:()=>downloadText(
       buildInv().markdown,'file-inventory.md','text/markdown')},
       t('delivery.common.downloadMarkdown')),
     el('button',{class:'btn',onclick:()=>{downloadText(buildInv().txt,
       'file-inventory.txt','text/plain;charset=utf-8');
       st.ok(t('delivery.e06.reportDownloaded'));}},t('delivery.common.downloadReportTxt'))));
  st.ok(t('delivery.e06.inventoriedStatus',{count:rows.length}));
}),
E07:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const project=textInput(t('delivery.e07.defaultProject')),version=textInput('1.0');
  const rows=await hashWithCancel(files,out,st);
  if(!rows)return;
  const analysis=await loadAnalysis(loadManifest,out);
  if(!analysis)return;
  const {manifestReportExports}=analysis;
  const build=()=>manifestExports(rows,
    {project:project.value,version:version.value});
  const warnBox=el('div',{});
  const buildReport=()=>manifestReportExports(rows,
    {project:project.value,version:version.value,
     generatedAt:new Date().toISOString()});
  const showWarnings=()=>{const b=build(),a=buildReport().analysis;
    warnBox.replaceChildren(
      resultTable([[t('delivery.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('delivery.common.note'),x])]),
      ...b.warnings.map(m=>
        el('p',{role:'status',class:'status warn'},m)))};
  [project,version].forEach(i=>i.addEventListener('input',showWarnings));
  out.append(warnBox,
    resultTable([[t('delivery.common.files'),rows.length],
      [t('delivery.common.totalSize'),formatBytes(build().totalBytes)],
      [t('delivery.common.largestFile'),t('delivery.common.largestValue',
      {name:build().largest.name,size:formatBytes(build().largest.size)})]]),
    el('div',{class:'controls'},field(t('delivery.e07.projectName'),project),field(t('delivery.e07.version'),version),
    el('button',{class:'btn primary',onclick:()=>{downloadText(
      JSON.stringify(build().manifest,null,2),
      'project-manifest.json','application/json');
      st.ok(t('delivery.e07.manifestDownloaded'));}},
      t('delivery.e07.downloadManifestJson')),
    el('button',{class:'btn',onclick:()=>{downloadText(
      toCsv(rows.map(x=>({name:x.name,size_bytes:x.size,type:x.type,sha256:x.sha256})),
        ['name','size_bytes','type','sha256']),'project-manifest.csv','text/csv');
      st.ok(t('delivery.e07.manifestCsvDownloaded'));}},t('delivery.common.downloadCsv')),
    el('button',{class:'btn',onclick:()=>{downloadText(build().sums,
      'SHA256SUMS.txt');st.ok(t('delivery.e07.sumsDownloaded'));}},
      t('delivery.e07.downloadSums')),
    el('button',{class:'btn',onclick:()=>copyText(
      JSON.stringify(build().manifest,null,2),st,t('delivery.e07.manifestCopied'))},
      t('delivery.e07.copyManifest')),
    ...[['md','text/markdown','Markdown'],
        ['txt','text/plain;charset=utf-8','TXT']]
      .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
        const ex=buildReport();
        downloadText(ext==='md'?ex.markdown:ex.txt,
          `project-manifest-report.${ext}`,mime);
        st.ok(t('delivery.e07.reportDownloaded',{format:label}));}},
        t('delivery.e07.downloadReportFormat',{format:label})))),
    dataTable([t('delivery.common.file'),t('delivery.common.size'),t('delivery.common.sha256')],rows.map(x=>[x.name,formatBytes(x.size),
      x.sha256.slice(0,16)+'…'])));
  showWarnings();
  st.ok(t('delivery.e07.readyStatus',{count:rows.length}));
}),
E08:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const analysis=await loadAnalysis(loadPackage,out);
  if(!analysis)return;
  const {zipPackagePlan,zipPackageExports,zipPackageAnalysis}=analysis;
  const prog=progressBar();
  const total=files.reduce((s,f)=>s+f.size,0);
  // Engine is decided when packaging starts (worker handshake), and the
  // label always states which engine actually ran — including the exact
  // fallback reason when the worker path is unavailable.
  const engineLabel=el('p',{class:'hint'},t('delivery.e08.engineChosenHint'));
  let controller=null;
  const cancelBtn=el('button',{class:'btn ghost',disabled:true,
    onclick:()=>controller?.abort()},
    t('delivery.common.cancel'));
  const btn=el('button',{class:'btn primary'},t('delivery.e08.createZip'));
  btn.onclick=busy(btn,st,async()=>{
    // Guard + entry count from metadata, before any read.
    if(total>MAX_ZIP_BYTES)
      throw new Error(t('delivery.e08.errZipGuard',
        {total:formatBytes(total),
         limit:formatLimitMB(MAX_ZIP_LIMIT_MB)}));
    if(files.length>65535)throw new Error(
      t('delivery.common.errZipTooMany',{count:files.length}));
    controller=new AbortController();cancelBtn.disabled=false;
    try{
      st.info(t('delivery.e08.loadingEngine'));
      engineLabel.textContent=t('delivery.e08.engineLoading');
      let packageZipInBatch;
      try{({packageZipInBatch}=await loadBatch());}
      catch(e){
        engineLabel.textContent=t('delivery.e08.engineLoadFailed');
        // busy() re-enables the button: pressing it again is the retry,
        // and a failed load is not cached, so the retry really retries.
        throw new Error(t('delivery.e08.engineLoadError'),{cause:e});
      }
      if(controller.signal.aborted||!engineLabel.isConnected){
        st.warn(t('delivery.common.cancelledNothingSaved'));return;
      }
      let sanitizeZipPath;
      try{({sanitizeZipPath}=await loadZip());}
      catch{throw new Error(t('tool.loadFailed'));}
      const dir=sanitizeZipPath(folder.value.trim()||'delivery');
      st.info(t('delivery.e08.packagingLocally'));
      // Files cross to the worker as Blobs (by reference, not copied
      // into memory); the worker CRC-scans bounded slices for real
      // byte progress and composes the archive Blob from parts, so
      // neither side holds the whole archive in its JS heap. The
      // 2 GiB guard bounds the finished archive Blob, which still
      // occupies its full size in browser-managed storage and as
      // the download.
      const batch=await packageZipInBatch(
        files.map(f=>({name:`${dir}/${sanitizeFilename(f.name,'file')}`,blob:f})),
        {signal:controller.signal,maxTotalBytes:MAX_ZIP_BYTES,compress:true,
         onEngine:info=>{engineLabel.textContent=t('delivery.e08.engineLine',{label:info.label});},
         onProgress:p=>{
           // New selection / Reset detaches this panel; stop packaging
           // files nobody is waiting for.
           if(!engineLabel.isConnected)controller?.abort();
           else prog.set(p.done,p.total||1);
         }});
      prog.done();
      downloadBlob(batch.blob,'finalora-delivery.zip');
      const saving=batch.totalBytes>0?Math.round((1-batch.archiveBytes/batch.totalBytes)*100):0;
      st.ok(t('delivery.e08.createdStatus',{count:files.length,
        total:formatBytes(batch.totalBytes),archive:formatBytes(batch.archiveBytes),
        compression:batch.compressionUsed
          ?t('delivery.e08.compressionSaved',{saving})
          :t('delivery.e08.compressionNone'),label:batch.label}));
    }catch(e){
      prog.done();
      if(e?.code==='cancelled'||e?.name==='AbortError'){
        st.warn(t('delivery.common.cancelledNothingSaved'));return;
      }
      throw e;
    }finally{prog.done();
      const hadFocus=document.activeElement===cancelBtn;
      cancelBtn.disabled=true;controller=null;
      if(hadFocus)st.box.focus({preventScroll:true});}
  });
  const folder=textInput('delivery');
  const planBox=el('div',{});
  const showPlan=()=>{
    const plan=zipPackagePlan(files,{folder:folder.value,maxTotalBytes:MAX_ZIP_BYTES});
    const planA=zipPackageAnalysis(plan);
    planBox.replaceChildren(
      resultTable([[t('delivery.e08.packagePlan'),
          t('delivery.e08.packagePlanValue',{count:plan.count,folder:plan.folder,
            size:formatBytes(plan.totalBytes)})],
        [t('delivery.common.verdict'),planA.verdict],
        ...planA.reasons.map(x=>[t('delivery.common.note'),x]),
        [t('delivery.e08.namesNumbered'),plan.renamed],
        [t('delivery.e08.emptyFilesPlan'),plan.emptyCount]]),
      ...plan.warnings.map(w=>el('p',{role:'status',class:'status warn'},w)),
      dataTable([t('delivery.e08.entryInside'),t('delivery.common.size'),
          t('delivery.e08.share')],
        plan.entries.map(e=>[e.entryName,formatBytes(e.sizeBytes),
          t('delivery.common.sharePctValue',{pct:String(e.sharePct)})])),
      el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>{downloadText(
          zipPackageExports(plan,{generatedAt:new Date().toISOString()}).json,
          'zip-package-plan.json','application/json');
          st.ok(t('delivery.e08.planJsonDownloaded'));}},
          t('delivery.e08.downloadPlanJson')),
        el('button',{class:'btn',onclick:()=>{downloadText(
          zipPackageExports(plan).csv,'zip-package-plan.csv','text/csv');
          st.ok(t('delivery.e08.planCsvDownloaded'));}},t('delivery.e08.downloadPlanCsv')),
        el('button',{class:'btn',onclick:()=>{downloadText(
          zipPackageExports(plan).markdown,'zip-package-plan.md','text/markdown');
          st.ok(t('delivery.e08.planMarkdownDownloaded'));}},t('delivery.e08.downloadPlanMarkdown')),
        el('button',{class:'btn',onclick:()=>{downloadText(
          zipPackageExports(plan).txt,'zip-package-plan.txt','text/plain;charset=utf-8');
          st.ok(t('delivery.e08.planTxtDownloaded'));}},t('delivery.e08.downloadPlanTxt'))));
  };
  folder.addEventListener('input',showPlan);showPlan();
  out.append(dataTable([t('delivery.common.file'),t('delivery.common.size')],files.map(f=>[f.name,formatBytes(f.size)])),
   resultTable([[t('delivery.common.totalSize'),formatBytes(total)]]),planBox,
   el('p',{class:'hint'},t('delivery.e08.hint',
     {limit:formatLimitMB(MAX_ZIP_LIMIT_MB)})),
   engineLabel,
   el('div',{class:'controls'},field(t('delivery.e08.folderField'),folder),btn,
    cancelBtn),
   prog.wrap);
}),
E09:(r,tool)=>{void (async()=>{
  const analysis=await loadAnalysis(loadRecords,r);
  if(!analysis)return;
  const {sourceRegisterAnalysis,sourceRegisterExports}=analysis;
  try{
  const st=statusBox(),out=el('div',{class:'tool-out'});let entries=[];
  let loadFailed=false;
  const cleanEntry=e=>{
    // Length caps mirror Passport source records: a hostile/corrupt
    // register must not park megabyte strings in localStorage/DOM.
    const str=(v,max)=>typeof v==='string'?v.slice(0,max)
      :(typeof v==='number'&&Number.isFinite(v)?String(v).slice(0,max):'');
    return {asset:str(e.asset,300),origin:str(e.origin,500),
      licence:str(e.licence,300),attribution:str(e.attribution,500),
      recordedAt:str(e.recordedAt,64)};
  };
  try{
    const raw=localStorage.getItem('finalora:sources');
    const parsed=raw?JSON.parse(raw):[];
    if(Array.isArray(parsed))entries=parsed.filter(e=>e&&typeof e==='object'&&!Array.isArray(e))
      .slice(0,5000).map(cleanEntry).filter(e=>e.asset||e.origin||e.licence);
    else loadFailed=true;
  }catch{loadFailed=true;}
  const asset=textInput(''),origin=textInput(''),licence=textInput(''),attribution=textInput('');
  const list=el('div',{});
  const persist=()=>{
    try{localStorage.setItem('finalora:sources',JSON.stringify(entries));return true;}
    catch{st.error(t('delivery.e09.storageFull'));return false;}
  };
  const render=(save=true)=>{if(save)persist();
    const a=sourceRegisterAnalysis(entries);
    list.replaceChildren(entries.length?el('div',{},
      resultTable([[t('delivery.e09.records'),
          t('delivery.e09.recordsValue',{count:a.count,complete:a.complete,
            pct:String(a.completenessPct)})],
        [t('delivery.common.verdict'),a.verdict],[t('delivery.e09.attributionReady'),a.attributionReady],
        [t('delivery.e09.recorded'),a.earliestRecorded
          ?t('delivery.e09.recordedRange',{earliest:a.earliestRecorded.slice(0,10),
            latest:a.latestRecorded.slice(0,10)}):t('delivery.e09.notRecorded')]]),
      ...a.reasons.map(w=>el('p',{role:'status',class:'status warn'},w)),
      dataTable([t('delivery.e09.asset'),t('delivery.e09.origin'),
          t('delivery.e09.licence'),t('delivery.e09.attribution'),
          t('delivery.e09.complete')],
        a.rows.map(e=>[e.asset,e.origin,e.licence,e.attribution,
          e.complete?t('delivery.e09.yes')
            :t('delivery.e09.missingFields',{fields:e.missingFields.join('/')})])))
      :el('p',{},t('delivery.e09.noRecords')))};
  // Never persist over a register we could not read: that would silently
  // destroy the stored records before the user can recover them.
  render(!loadFailed);
  if(loadFailed)st.error(t('delivery.e09.loadFailed'));
  // Round 64 provenance checker section: lazy lib renders it; a load
  // failure is stated in place, never a fake checker.
  const provWrap=el('div',{});
  loadProvenance().then(m=>{if(provWrap.isConnected)provWrap.replaceChildren(
    m.provenanceSection(st,{el,filePicker,resultTable,dataTable,
      downloadText,field,textInput,formatBytes,t,sha256Hex}));})
    .catch(()=>{if(provWrap.isConnected)provWrap.replaceChildren(
      el('p',{role:'status',class:'status warn'},
        t('delivery.e09.provLoadFailed')));});
  r.append(el('p',{class:'hint'},t('delivery.e09.hint')),
   el('div',{class:'controls'},field(t('delivery.e09.assetName'),asset),field(t('delivery.e09.originSource'),origin),
    field(t('delivery.e09.licence'),licence),field(t('delivery.e09.attributionRequired'),attribution),
    el('button',{class:'btn primary',onclick:()=>{
      if(!asset.value.trim()){st.error(t('delivery.e09.assetRequired'));return;}
      entries.push({asset:asset.value.trim(),origin:origin.value.trim(),licence:licence.value.trim(),
        attribution:attribution.value.trim(),recordedAt:new Date().toISOString()});
      asset.value=origin.value=licence.value=attribution.value='';render();
      st.ok(t('delivery.e09.recordedStatus'));}},
      t('delivery.e09.addRecord'))),
   list,el('div',{class:'controls'},
    // Round 25 pass 24: JSON/CSV/txt all come from the builder, so
    // every format carries the same verdict/reasons (JSON keeps the
    // entries array the importer reads).
    el('button',{class:'btn',onclick:()=>downloadText(
      sourceRegisterExports(entries,{generatedAt:new Date().toISOString()}).json,
      'source-register.json','application/json')},t('delivery.common.downloadJson')),
    el('button',{class:'btn',onclick:()=>downloadText(
      sourceRegisterExports(entries,{generatedAt:new Date().toISOString()}).csv,
      'source-register.csv','text/csv')},t('delivery.common.downloadCsv')),
    el('button',{class:'btn',onclick:()=>{downloadText(
      sourceRegisterExports(entries,{generatedAt:new Date().toISOString()}).txt,
      'source-register.txt','text/plain;charset=utf-8');
      st.ok(t('delivery.e09.reportDownloaded'));}},
      t('delivery.common.downloadReportTxt')),
    el('button',{class:'btn',onclick:()=>{
      const ex=sourceRegisterExports(entries,{generatedAt:new Date().toISOString()});
      if(!ex.attributionTxt){st.warn(t('delivery.e09.noAttribution'));return;}
      downloadText(ex.attributionTxt,'attribution.txt');
      st.ok(t('delivery.e09.attributionDownloaded'));}},t('delivery.e09.downloadAttribution')),
    el('button',{class:'btn',onclick:()=>{downloadText(
      sourceRegisterExports(entries,{generatedAt:new Date().toISOString()}).markdown,
      'source-register.md','text/markdown');
      st.ok(t('delivery.e09.markdownDownloaded'));}},t('delivery.common.downloadMarkdown')),
    el('button',{class:'btn ghost',onclick:()=>{
      if(!entries.length&&!loadFailed){st.info(t('delivery.e09.alreadyEmpty'));return;}
      entries=[];loadFailed=false;render();st.warn(t('delivery.e09.cleared'));}},t('delivery.e09.clearRegister'))),
   filePicker({label:t('delivery.e09.importLabel'),
     accept:'.json,application/json',limitMB:5,onFiles:async files=>{
     try{
       const [f]=files;
       if(f.size>5*1024*1024)throw new Error(t('delivery.e09.errImportTooLarge'));
       let data;
       try{data=JSON.parse(await f.text());}
       catch{throw new Error(t('delivery.e09.errNotJson'));}
       const listIn=Array.isArray(data)?data:data?.entries;
       if(!Array.isArray(listIn))
         throw new Error(t('delivery.e09.errNoEntries'));
       if(listIn.length>5000)
         throw new Error(t('delivery.e09.errTooMany'));
       const key=e=>[e.asset,e.origin,e.licence].join('|');
       const existing=new Set(entries.map(key));
       let added=0,skipped=0;
       for(const raw of listIn){
         if(!raw||typeof raw!=='object'||Array.isArray(raw)){skipped++;continue;}
         const e=cleanEntry(raw);
         if(!e.asset||existing.has(key(e))){skipped++;continue;}
         entries.push(e);existing.add(key(e));added++;
       }
       loadFailed=false;render();
       st[added?'ok':'warn'](t('delivery.e09.imported',{count:added,
        skippedPart:skipped?t('delivery.e09.skippedPart',{count:skipped}):''}));
     }catch(e){st.error(e.message);}
   }}),
   provWrap,
   st.box,out);
  }catch(e){if(r.isConnected)r.append(el('p',
    {role:'status',class:'status error'},e?.message||t('tool.loadFailed')));}
})();},
E10:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  if(files.length!==2){out.append(el('p',{role:'status',class:'status warn'},t('delivery.e10.chooseTwo')));return;}
  const parse=async f=>{
    let j;
    try{j=JSON.parse(await f.text());}
    catch{throw new Error(t('delivery.e10.errNotJson',{name:f.name}));}
    if(!j||typeof j!=='object')
      throw new Error(t('delivery.e10.errNotManifest',{name:f.name}));
    const list=Array.isArray(j)?j:(j.files||j.assets);
    if(!Array.isArray(list))
      throw new Error(t('delivery.e10.errNoFilesArray',{name:f.name}));
    const map=new Map();let skipped=0,duplicates=0;
    // Hostile-manifest caps: excess entries/names counted as skipped.
    for(const x of list.slice(0,100000)){
      if(!x||typeof x.name!=='string'||!x.name||x.name.length>1024){skipped++;continue;}
      if(map.has(x.name))duplicates++;
      const size=Number(x.size??x.sizeBytes);
      map.set(x.name,{sha256:String(x.sha256||x.hash||'').toLowerCase(),
        size:Number.isFinite(size)&&size>=0?size:null,
        type:typeof x.type==='string'?x.type:''});
    }
    skipped+=Math.max(0,list.length-100000);
    return {map,skipped,duplicates,
      project:j.project==null?'':String(j.project),
      version:j.version==null?'':String(j.version)};
  };
  const [A,B]=[await parse(files[0]),await parse(files[1])];
  const a=A.map,b=B.map;
  const names=[...new Set([...a.keys(),...b.keys()])].sort((x,y)=>x.localeCompare(y));
  const rows=names.map(name=>{
    const oldE=a.get(name),newE=b.get(name);
    const change=!oldE?'Added':!newE?'Removed'
      :(!oldE.sha256||!newE.sha256)?'Unknown (no hash)'
      :oldE.sha256!==newE.sha256?'Changed':'Unchanged';
    return {name,change,
      oldSize:oldE?oldE.size:null,newSize:newE?newE.size:null,
      sizeDelta:oldE&&newE&&oldE.size!==null&&newE.size!==null
        ?newE.size-oldE.size:null,
      oldHash:oldE?oldE.sha256:'',newHash:newE?newE.sha256:''};
  });
  const count=c=>rows.filter(x=>x.change===c).length;
  const totalOf=m=>[...m.values()].reduce((sum,x)=>sum+(x.size||0),0);
  const sizesKnown=[...a.values(),...b.values()].every(x=>x.size!==null);
  const oldTotal=totalOf(a),newTotal=totalOf(b);
  const label=(m,f)=>[m.project,m.version&&('v'+m.version)].filter(Boolean).join(' ')
    ||f.name;
  const filter=selectInput([['all',t('delivery.e10.filterAll')],
    ['Added',t('delivery.e10.filterAdded')],
    ['Removed',t('delivery.e10.filterRemoved')],
    ['Changed',t('delivery.e10.filterChanged')],
    ['Unchanged',t('delivery.e10.filterUnchanged')],
    ['Unknown (no hash)',t('delivery.e10.filterUnknown')]]);
  // Change values stay English internally (filter values, diff exports);
  // only their displayed label is catalogued.
  const changeLabel=c=>({Added:t('delivery.e10.changeAdded'),
    Removed:t('delivery.e10.changeRemoved'),
    Changed:t('delivery.e10.changeChanged'),
    Unchanged:t('delivery.e10.changeUnchanged'),
    'Unknown (no hash)':t('delivery.e10.changeUnknown')}[c]??c);
  const tableWrap=el('div',{});
  const CAP=500;
  const showTable=()=>{
    const shown=filter.value==='all'
      ?rows.filter(x=>x.change!=='Unchanged')
      :rows.filter(x=>x.change===filter.value);
    const sizeCell=v=>v===null?'—':formatBytes(v);
    tableWrap.replaceChildren(shown.length
      ?el('div',{},dataTable(
          [t('delivery.e10.changeHead'),t('delivery.common.file'),
           t('delivery.e10.sizeBefore'),t('delivery.e10.sizeAfter'),
           t('delivery.e10.sizeChange'),t('delivery.e10.shaBeforeAfter')],
          shown.slice(0,CAP).map(x=>[changeLabel(x.change),x.name,sizeCell(x.oldSize),
            sizeCell(x.newSize),
            x.sizeDelta===null?'—':(x.sizeDelta>0?'+':'')+formatBytes(x.sizeDelta),
            `${x.oldHash?x.oldHash.slice(0,12)+'…':'—'} → ${x.newHash?x.newHash.slice(0,12)+'…':'—'}`])),
        shown.length>CAP?el('p',{class:'hint'},
          t('delivery.e10.showingFirst',{shown:CAP,total:shown.length})):null)
      :el('p',{role:'status',class:'status ok'},filter.value==='all'
        ?t('delivery.e10.noDifferences')
        :t('delivery.e10.noCategory',{category:changeLabel(filter.value)})));
  };
  filter.addEventListener('change',showTable);showTable();
  const report={tool:'Finalora E10 Manifest Comparison',
    generatedAt:new Date().toISOString(),
    before:{file:files[0].name,project:A.project,version:A.version,
      files:a.size,totalBytes:sizesKnown?oldTotal:null},
    after:{file:files[1].name,project:B.project,version:B.version,
      files:b.size,totalBytes:sizesKnown?newTotal:null},
    summary:{added:count('Added'),removed:count('Removed'),
      changed:count('Changed'),unchanged:count('Unchanged'),
      unknown:count('Unknown (no hash)')},
    changes:rows};
  const analysis=await loadAnalysis(loadManifest,out);
  if(!analysis)return;
  const {manifestDiffAnalysis,manifestDiffExports}=analysis;
  const diff=manifestDiffAnalysis(rows,{beforeCount:a.size,
    afterCount:b.size,skipped:A.skipped+B.skipped,
    duplicates:A.duplicates+B.duplicates,
    oldTotalBytes:sizesKnown?oldTotal:null,
    newTotalBytes:sizesKnown?newTotal:null});
  out.append(resultTable([
      [t('delivery.common.verdict'),diff.verdict],
      ...diff.reasons.map(x=>[t('delivery.common.note'),x]),
      [t('delivery.e10.before'),
        t('delivery.e10.sideValue',{label:label(A,files[0]),count:a.size})],
      [t('delivery.e10.after'),
        t('delivery.e10.sideValue',{label:label(B,files[1]),count:b.size})],
      [t('delivery.e10.changeAdded'),count('Added')],
      [t('delivery.e10.changeRemoved'),count('Removed')],
      [t('delivery.e10.changedHashDiffers'),count('Changed')],
      [t('delivery.e10.changeUnchanged'),count('Unchanged')],
      [t('delivery.e10.cannotTell'),count('Unknown (no hash)')],
      [t('delivery.common.totalSize'),sizesKnown
        ?t('delivery.e10.totalSizeValue',{before:formatBytes(oldTotal),
          after:formatBytes(newTotal),
          delta:(newTotal-oldTotal>0?'+':'')+formatBytes(newTotal-oldTotal)})
        :t('delivery.e10.totalNotShown')]]),
    (A.skipped+B.skipped+A.duplicates+B.duplicates)
      ?el('p',{role:'status',class:'status warn'},t('delivery.e10.skippedWarn',{skipped:A.skipped+B.skipped,
          duplicates:A.duplicates+B.duplicates})):null,
    el('div',{class:'controls'},field(t('delivery.e10.showField'),filter),
      el('button',{class:'btn',onclick:()=>{
        downloadText(JSON.stringify(report,null,2),'manifest-diff.json','application/json');
        st.ok(t('delivery.e10.diffJsonDownloaded'));}},
        t('delivery.e10.downloadDiffJson')),
      el('button',{class:'btn',onclick:()=>{
        downloadText(toCsv(rows.map(x=>({change:x.change,name:x.name,
          size_before:x.oldSize??'',size_after:x.newSize??'',
          size_delta:x.sizeDelta??'',sha256_before:x.oldHash,
          sha256_after:x.newHash})),
          ['change','name','size_before','size_after','size_delta',
           'sha256_before','sha256_after']),'manifest-diff.csv','text/csv');
        st.ok(t('delivery.e10.diffCsvDownloaded'));}},
        t('delivery.e10.downloadDiffCsv')),
      ...[['md','text/markdown'],['txt','text/plain;charset=utf-8']]
        .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
          const ex=manifestDiffExports(rows,{beforeCount:a.size,
            afterCount:b.size,skipped:A.skipped+B.skipped,
            duplicates:A.duplicates+B.duplicates,
            oldTotalBytes:sizesKnown?oldTotal:null,
            newTotalBytes:sizesKnown?newTotal:null,
            generatedAt:new Date().toISOString()});
          downloadText(ext==='md'?ex.markdown:ex.txt,
            `manifest-diff.${ext}`,mime);
          st.ok(t('delivery.e10.diffDownloaded',{format:ext.toUpperCase()}));}},
          ext==='md'?t('delivery.common.downloadMarkdown')
            :t('delivery.common.downloadReportTxt')))),
    tableWrap,
    el('p',{class:'hint'},t('delivery.e10.hint')));
  st.ok(t('delivery.e10.complete'));
},{accept:'.json,application/json',needsPair:true,label:t('delivery.e10.chooseTwoLabel')}),
E11:(r,tool)=>{void (async()=>{
  const analysis=await loadAnalysis(loadRecords,r);
  if(!analysis)return;
  const {checklistAnalysis,checklistExports}=analysis;
  try{
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const defaults=[t('delivery.e11.itemDeliverables'),
    t('delivery.e11.itemFilenames'),t('delivery.e11.itemQuality'),
    t('delivery.e11.itemRegister'),t('delivery.e11.itemHashes'),
    t('delivery.e11.itemReport'),t('delivery.e11.itemBackup')];
  let items=defaults.map(label=>({label,done:false}));
  const list=el('div',{}),custom=textInput('');
  const progress=el('p',{class:'hint',role:'status'},'');
  const render=()=>{
    const a=checklistAnalysis(items);
    progress.textContent=t('delivery.e11.progress',{done:a.done,total:a.total,
      pct:String(a.pct??0),verdict:a.verdict,
      remaining:a.remainingLabels.length
        ?t('delivery.e11.remainingPart',{items:a.remainingLabels.join('; ')}):'',
      reasons:a.reasons.length
        ?t('delivery.e11.reasonsPart',{reasons:a.reasons.join(' ')}):''});
    const focusKey=captureFocus(list);
    list.replaceChildren(...items.map((item,i)=>{
      const box=el('input',{type:'checkbox',checked:item.done||undefined});
      box.type='checkbox';box.checked=item.done;
      box.onchange=()=>{item.done=box.checked;render();};
      return el('div',{class:'check-row'},
        el('label',{},box,item.label),
        el('button',{class:'btn small ghost','aria-label':t('delivery.e11.removeAria',{label:item.label}),
          onclick:()=>{items.splice(i,1);render();}},t('delivery.e11.remove'))); }));
    restoreFocus(list,focusKey);
  };
  render();
  r.append(el('fieldset',{},el('legend',{},t('delivery.e11.checklistLegend')),list),progress,el('div',{class:'controls'},field(t('delivery.e11.addCustomField'),custom),
    el('button',{class:'btn',onclick:()=>{
      const label=custom.value.trim();
      if(!label)return;
      if(items.some(i=>i.label.toLowerCase()===label.toLowerCase())){
        st.warn(t('delivery.e11.alreadyOnList'));return;}
      items.push({label,done:false});custom.value='';render();}},t('delivery.e11.add')),
    el('button',{class:'btn primary',onclick:()=>{
      if(!items.length){st.error(t('delivery.e11.errEmpty'));return;}
      const ex=checklistExports(items,{generatedAt:new Date().toISOString()});
      downloadText(ex.txt,'delivery-checklist.txt','text/plain;charset=utf-8');
      st.ok(t('delivery.e11.exportedStatus',
        {done:ex.analysis.done,total:ex.analysis.total}));}},t('delivery.e11.exportTxt')),
    el('button',{class:'btn',onclick:()=>{
      if(!items.length){st.error(t('delivery.e11.errEmpty'));return;}
      const ex=checklistExports(items,{generatedAt:new Date().toISOString()});
      downloadText(ex.markdown,'delivery-checklist.md','text/markdown');
      st.ok(t('delivery.e11.exportedStatus',
        {done:ex.analysis.done,total:ex.analysis.total}));}},t('delivery.e11.exportMd')),
    el('button',{class:'btn',onclick:()=>{
      if(!items.length){st.error(t('delivery.e11.errEmpty'));return;}
      const done=items.filter(i=>i.done).length;
      const ex=checklistExports(items,{generatedAt:new Date().toISOString()});
      downloadText(ex.json,'delivery-checklist.json','application/json');
      st.ok(t('delivery.e11.exportedStatus',
        {done:ex.analysis.done,total:ex.analysis.total}));}},t('delivery.e11.exportJson')),
    el('button',{class:'btn',onclick:()=>{
      if(!items.length){st.error(t('delivery.e11.errEmpty'));return;}
      const ex=checklistExports(items,{generatedAt:new Date().toISOString()});
      downloadText(ex.csv,'delivery-checklist.csv','text/csv');
      st.ok(t('delivery.e11.csvExportedStatus',
        {done:ex.analysis.done,total:ex.analysis.total}));}},t('delivery.e11.exportCsv'))),
   st.box,out,
   presetManagerSection(st,labels=>{
     items=labels.map(label=>({label,done:false}));render();}));
  }catch(e){if(r.isConnected)r.append(el('p',
    {role:'status',class:'status error'},e?.message||t('tool.loadFailed')));}
})();},
E12:(r,tool)=>filesTool(r,tool,async({files,out,st})=>{
  const client=textInput(''),project=textInput(''),notes=el('textarea',{rows:3,'aria-label':t('delivery.e12.notesAria')});
  const rows=await hashWithCancel(files,out,st);
  if(!rows)return;
  const analysis=await loadAnalysis(loadReport,out);
  if(!analysis)return;
  const {deliveryReportExports}=analysis;
  const data=()=>deliveryReportData(rows,{client:client.value,
    project:project.value,notes:notes.value});
  const warnBox=el('div',{});
  const buildReport=()=>{const d=data();
    return deliveryReportExports({rows,fileCount:rows.length,
      totalBytes:d.totalBytes,duplicateNames:d.duplicateNames,
      duplicateContentCount:d.duplicateContent.length,
      emptyFiles:d.emptyFiles,warnings:d.warnings,
      client:client.value,project:project.value},
      {generatedAt:new Date().toISOString()});};
  const showWarnings=()=>{const a=buildReport().analysis;
    const warn=a.verdict.startsWith('Warning');
    // Plain status styling, no live role: this re-renders on every
    // keystroke in client/project/notes and must not announce each.
    warnBox.replaceChildren(
      el('p',{class:'status '+(warn?'warn':'ok')},a.verdict),
      ...(warn?a.reasons.slice(1):a.reasons.slice(-1)).map(m=>
        el('p',{class:'status '+(warn?'warn':'ok')},m)));};
  [client,project,notes].forEach(i=>i.addEventListener('input',showWarnings));
  out.append(resultTable([[t('delivery.common.files'),rows.length],
      [t('delivery.common.totalSize'),formatBytes(data().totalBytes)],
      [t('delivery.common.identicalGroups'),data().duplicateContent.length],
      [t('delivery.common.emptyFiles'),data().emptyFiles.length
        ?data().emptyFiles.join(', '):t('delivery.common.none')],
      [t('delivery.e12.largestFile'),(()=>{const l=buildReport().analysis.largestFile;
        return l?t('delivery.e12.largestFileValue',{name:l.name,size:formatBytes(l.size),pct:String(l.sharePct??'—')}):t('delivery.common.none');})()]]),
    warnBox,
    el('div',{class:'controls'},field(t('delivery.e12.client'),client),field(t('delivery.e12.project'),project),field(t('delivery.e12.notes'),notes),
   el('button',{class:'btn primary',onclick:()=>{
     const notesHtml=notes.value.trim()
       ?`<p>${escapeHtml(notes.value.trim()).replace(/\n/g,'<br>')}</p>`:'';
     const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Delivery Report — ${escapeHtml(project.value||'Project')}</title>
<style>body{font-family:system-ui,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#1c222b}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:14px}
code{font-size:11px;word-break:break-all}h1{font-size:26px}.meta{color:#555}
@media print{body{margin:0}}</style></head><body>
<h1>Delivery Report</h1><p class="meta">Project: ${escapeHtml(project.value||'—')} · Client: ${escapeHtml(client.value||'—')}<br>
Generated ${new Date().toLocaleString()} with Finalora (files processed locally)</p>
${notesHtml}
<table><thead><tr><th>File</th><th>Size</th><th>SHA-256</th></tr></thead><tbody>
${rows.map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${formatBytes(x.size)}</td><td><code>${x.sha256}</code></td></tr>`).join('')}
</tbody></table><p class="meta">${rows.length} file(s), ${formatBytes(rows.reduce((s,x)=>s+x.size,0))} total.
Hashes verify file integrity; they do not prove ownership or authenticity.</p>
</body></html>`;
     downloadText(html,'client-delivery-report.html','text/html;charset=utf-8');
     st.ok(t('delivery.e12.htmlDownloaded'));
   }},t('delivery.e12.downloadHtml')),
   el('button',{class:'btn',onclick:()=>{downloadText(data().markdown,
     'client-delivery-report.md','text/markdown');
     st.ok(t('delivery.e12.markdownDownloaded'));}},t('delivery.e12.downloadReportMarkdown')),
   el('button',{class:'btn',onclick:()=>{downloadText(data().text,
     'client-delivery-report.txt');
     st.ok(t('delivery.e12.textDownloaded'));}},t('delivery.common.downloadReportTxt')),
   el('button',{class:'btn',onclick:()=>{downloadText(
     JSON.stringify(data().json,null,2),'client-delivery-report.json',
     'application/json');st.ok(t('delivery.e12.jsonDownloaded'));}},
     t('delivery.common.downloadReportJson')),
   el('button',{class:'btn',onclick:()=>{downloadText(buildReport().csv,
     'client-delivery-report.csv','text/csv');
     st.ok(t('delivery.e12.csvDownloaded'));}},
     t('delivery.e12.downloadReportCsv'))),
   dataTable([t('delivery.common.file'),t('delivery.common.size'),t('delivery.common.sha256')],rows.map(x=>[x.name,formatBytes(x.size),
     x.sha256.slice(0,16)+'…'])));
  showWarnings();
  st.ok(t('delivery.e12.hashedStatus',{count:rows.length}));
}),
};
