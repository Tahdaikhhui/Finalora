import {el,filePicker,statusBox,progressBar,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,formatBytes,captureFocus,restoreFocus} from '../ui.js';
import {textStats,toCsv,num,fileStem,readabilityStats,topWords} from '../lib/text.js';
import {t} from '../lib/i18n.js';
import {formatLimitMB} from '../lib/format.js';
// Lazy Document Lab catalogue: registers document.* messages on import.
// Only this studio module imports it, so it stays off the homepage graph.
import '../lib/i18n-document.js';
import {createLazyLoader} from '../lib/load-module.js';
import {sessionFiles,checkSessionFile,isSameSessionFile,
  sessionBanner,watchToolMount} from '../lib/session-file.js';
// Round 29: verdict/report builders (~48 KB raw), the ZIP writer and
// the SHA-256 helper load only when a tool that needs them is used,
// split by tool group, instead of shipping with every Document Studio
// open. Successful loads are cached; failures are not, so the Retry in
// loadAnalysis genuinely retries (Round 28 image.js pattern). The
// vendored pdf-lib/pdf.js loading below (loadLib) is unchanged.
const loadPdfOps=createLazyLoader(()=>import('../lib/document-analysis-pdf-ops.js'));
const loadInspect=createLazyLoader(()=>import('../lib/document-analysis-inspect.js'));
const loadRender=createLazyLoader(()=>import('../lib/document-analysis-render.js'));
const loadRecords=createLazyLoader(()=>import('../lib/document-analysis-records.js'));
const loadZip=createLazyLoader(()=>import('../lib/zip.js'));
const loadHash=createLazyLoader(()=>import('../lib/hash.js'));
const mergeLoaders=(a,b)=>createLazyLoader(async()=>{
  const [x,y]=await Promise.all([a(),b()]);return {...x,...y};});
const loadRecordsHash=mergeLoaders(loadRecords,loadHash);
const loadInspectHash=mergeLoaders(loadInspect,loadHash);
// Loading state in the tool output while the group arrives; a load
// failure is stated plainly with a working Retry and no verdict or
// export is offered until the real module loaded. Returns null when
// superseded (new pick / Reset detached the output mid-load).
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

// Vendored libraries (vendor/, see vendor/README.md for versions, hashes,
// licences and the update procedure), loaded ONLY when a Document Lab tool
// needs them — zero homepage cost. Same-origin relative paths, so they work
// under the GitHub Pages /Finalora/ base path and no third-party origin is
// contacted. The main scripts keep SRI integrity hashes pinning the exact
// vendored bytes; the pdf.js worker is same-origin too (workerSrc has no
// integrity mechanism, but the bytes now ship in this repository and are
// hash-checked by tests/security.test.mjs). File contents never leave the
// device; only library code is fetched, from this site.
const VENDOR={
 pdfLib:{src:'vendor/pdf-lib-1.17.1.min.js',
   integrity:'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI',global:'PDFLib'},
 pdfJs:{src:'vendor/pdfjs-3.11.174.min.js',
   integrity:'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e',global:'pdfjsLib',
   worker:'vendor/pdfjs-3.11.174.worker.min.js'}};
const loading={};
function loadLib(key){
  if(window[VENDOR[key].global]) return Promise.resolve(window[VENDOR[key].global]);
  if(loading[key]) return loading[key];
  loading[key]=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    const timer=setTimeout(()=>{delete loading[key];s.remove();
      reject(new Error(t('document.common.errLibTimeout')));},30000);
    s.src=VENDOR[key].src;s.integrity=VENDOR[key].integrity;
    s.onload=()=>{clearTimeout(timer);const lib=window[VENDOR[key].global];
      if(key==='pdfJs'&&lib) lib.GlobalWorkerOptions.workerSrc=VENDOR.pdfJs.worker;
      if(lib)resolve(lib);
      else{delete loading[key];reject(new Error(t('document.common.errLibInit')));}};
    s.onerror=()=>{clearTimeout(timer);delete loading[key];s.remove();
      reject(new Error(t('document.common.errLibLoad')));};
    document.head.append(s);
  });
  return loading[key];
}
async function looksLikePdf(file){
  const head=new Uint8Array(await file.slice(0,1024).arrayBuffer());
  const text=new TextDecoder('latin1').decode(head);
  return text.includes('%PDF-');
}
async function loadPdf(file){
  if(!await looksLikePdf(file))
    throw new Error(t('document.common.errNotPdf',{name:file.name}));
  const {PDFDocument}=await loadLib('pdfLib');
  try{return await PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:false});}
  catch{throw new Error(t('document.common.errOpenPdf',{name:file.name}));}
}
async function openPdfJs(file,st){
  if(!await looksLikePdf(file))
    throw new Error(t('document.common.errNotPdf',{name:file.name}));
  const pdfjs=await loadLib('pdfJs');
  try{
    return await pdfjs.getDocument({data:await file.arrayBuffer(),
      isEvalSupported:false,disableAutoFetch:true}).promise;
  }catch(e){
    if(e?.name==='PasswordException')
      throw new Error(t('document.common.errPassword',{name:file.name}));
    throw new Error(t('document.common.errOpenRender',{name:file.name,error:e?.message||t('document.common.unknownError')}));
  }
}
// Round 68 unified playground (audio.js pattern): one in-memory
// session file shared across Document Lab tools. Copy is resolved
// here so every catalogue key is a literal t() call in this file.
// getState() supplies the wrapper's seeded/count/blockedReason/accept
// so the banner can label a seeded multiple-file start, a first-of-
// many session file, and each blocked reason honestly.
function documentSessionCopy(getState){
  return {
    loaded:(name,size)=>{const s=getState();
      return s.seeded
        ?t('document.session.loadedSeed',{name,size:formatBytes(size)})
        :s.count>1
          ?t('document.session.loadedFirst',{name,size:formatBytes(size)})
          :t('document.session.loaded',{name,size:formatBytes(size)});},
    available:(name,size)=>t('document.session.available',
      {name,size:formatBytes(size)}),
    blocked:(name,size,limit)=>{const s=getState();
      return s.blockedReason==='type'
        ?t('document.session.blockedType',
          {name,size:formatBytes(size),accept:s.accept})
        :s.blockedReason==='empty'
          ?t('document.session.blockedEmpty',
            {name,size:formatBytes(size)})
          :s.blockedReason==='pair'
            ?t('document.session.blockedPair',
              {name,size:formatBytes(size)})
            :t('document.session.blockedTooLarge',
              {name,size:formatBytes(size),limit});},
    otherStudio:(name,size)=>t('document.session.otherStudio',
      {name,size:formatBytes(size)}),
    get privacy(){return t('document.session.privacy');},
    get hint(){return t('document.session.hint');},
    get use(){return t('document.session.use');},
    get switch(){return t('document.session.switch');},
    get remove(){return t('document.session.remove');},
  };
}
// Per-tool session gate: null when the file may load here, else the
// blocked reason. checkSessionFile refuses 0-byte files; decision:
// bypass that refusal only where the tool legitimately accepts
// empty files AND accepts any type (D10/D11 allowEmpty + */*), so
// no limit/accept check is skipped (0 bytes cannot exceed a limit).
// Everywhere else an empty session file is not auto-loaded and the
// banner explains. needsPair tools (D02 merge) cannot be seeded
// with one file because choosing files replaces the selection, so
// a gate-passing session file is still honestly blocked there.
function documentSessionGate(file,tool,{accept,allowEmpty,needsPair}){
  const check=checkSessionFile(file,{limitMB:tool.limitMB,
    accept:accept==='*/*'?undefined:accept});
  if(!check.ok&&!(check.reason==='empty'&&allowEmpty&&accept==='*/*'))
    return check.reason==='type-mismatch'?'type':check.reason;
  return needsPair?'pair':null;
}
function docTool(root,tool,build,{accept='application/pdf,.pdf',multiple=false,label=t('document.common.choosePdf'),allowEmpty=false,needsPair=false}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const bannerBox=el('div',{});
  // `currentFiles` is the selection built in THIS tool; the session
  // entry is the file shared across Document Lab. They match (first
  // file) after any successful load here. Reset unloads this tool
  // only; removing from the session unloads it too when it is
  // showing (or loading) that file. A failed pick/build never
  // replaces the session file, so a bad switch cannot poison others.
  let generation=0,currentFiles=[],seeded=false,loading=false;
  let inFlight=null,blockedReason=null;
  const copy=documentSessionCopy(()=>({seeded,
    count:currentFiles.length,blockedReason,accept}));
  const picker=filePicker({label,accept,multiple,limitMB:tool.limitMB,
    onFiles:files=>loadPicked(files)});
  const gateReason=file=>documentSessionGate(file,tool,
    {accept,allowEmpty,needsPair});
  function renderBanner(){
    const entry=sessionFiles.get('document');
    const isCurrent=!!entry&&currentFiles
      .some(f=>isSameSessionFile(entry.file,f));
    blockedReason=entry&&!isCurrent?gateReason(entry.file):null;
    const state=isCurrent?'current':blockedReason?'blocked':'available';
    const banner=sessionBanner({el,copy,entry,
      otherEntry:sessionFiles.others('document')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('document');
        if(e)void loadFiles([e.file],true);},
      // Switch = open the same picker; the session file is replaced
      // only after the new selection builds successfully.
      onSwitch:()=>picker.click(),
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;loading=false;inFlight=null;
    currentFiles=[];seeded=false;
    // Release this build's resources (D07/D08 pdf.js documents and
    // render tasks listen for this). No object URLs are created in
    // this studio, so this event is the dispose path.
    window.dispatchEvent(new CustomEvent('finalora:cleanup'));
    out.replaceChildren();
  }
  function removeSession(){
    const removed=sessionFiles.clear('document');
    if(!removed)return;
    // Cancel any in-flight load: it must not re-store the file the
    // user just removed (or become the new session file unseen).
    const showing=currentFiles
        .some(f=>isSameSessionFile(removed.file,f))
      ||(inFlight&&isSameSessionFile(removed.file,inFlight));
    generation++;loading=false;inFlight=null;
    if(showing)unloadTool();
    renderBanner();
    st.info(t('document.session.removed',{name:removed.name}));
  }
  async function loadFiles(list,fromSession){
    const gen=++generation;loading=true;inFlight=list[0];
    currentFiles=[];seeded=false;renderBanner();
    // Release the previous build's resources before replacing it;
    // without it each re-pick leaked a document until route change.
    window.dispatchEvent(new CustomEvent('finalora:cleanup'));
    // Per-run container: a slow earlier run can no longer paint
    // over a newer pick.
    const container=el('div',{});
    out.replaceChildren(container);
    st.info(fromSession
      ?t('document.session.loading',{name:list[0].name})
      :t('document.common.processing'));
    try{
      await build({files:list,out:container,st});
      if(gen!==generation){container.remove();return;}
      // Only a selection that validated AND built successfully sets
      // the session file: its first file (banner labels that when
      // several were loaded; a seeded multiple tool keeps the same
      // session file it started from).
      sessionFiles.set('document',list[0]);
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
    try{list=allowEmpty?checkFilesAllowEmpty(files,tool.limitMB)
      :validateFiles(files,{limitMB:tool.limitMB,accept});}
    catch(e){generation++;loading=false;inFlight=null;
      renderBanner();st.error(e.message);return;}
    return loadFiles(list,false);
  }
  root.append(bannerBox,picker,st.box,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('document.common.reset')));
  renderBanner();
  // Auto-load/seed the session file once the mount is actually in
  // the document (the router renders detached, then swaps), unless
  // this tool's gate blocks it — then the blocked banner explains
  // and nothing is loaded. Teardown disposes the build's pdf.js
  // resources; the session File itself stays for the next tool.
  // The cleanup event is unscoped, but a newly mounted tool only
  // registers its listener after async loads, while this teardown
  // fires in the mutation microtask, so it cannot hit the new tool.
  watchToolMount(root,{
    onConnected:()=>{
      const entry=sessionFiles.get('document');
      if(entry&&!currentFiles.length&&!gateReason(entry.file))
        void loadFiles([entry.file],true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;inFlight=null;
      window.dispatchEvent(new CustomEvent('finalora:cleanup'));},
  });
}
// validateFiles (ui.js) rejects 0-byte files; inventories/checklists must not.
function checkFilesAllowEmpty(files,limitMB){
  const list=[...files];
  if(!list.length)throw new Error(t('document.common.errChooseFile'));
  for(const f of list)if(limitMB&&f.size>limitMB*1024*1024)
    throw new Error(t('document.common.errFileTooLarge',{name:f.name,size:formatBytes(f.size),limit:formatLimitMB(limitMB)}));
  return list;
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
// Round 19 pass 18: live verdict panel + 4-format plan downloads shared by
// the deepened tools in this studio. build() returns reportExports output.
function planPanel(build,stem,st,label){
  // The verdict table is NOT a live region: replacing it on every
  // input announced the whole table (plus the nested error status)
  // per keystroke. A short announcer speaks only verdict changes;
  // the table itself stays navigable. Errors announce once per
  // distinct message.
  const live=el('p',{class:'visually-hidden',role:'status'});
  const body=el('div',{});
  const box=el('div',{},live,body);
  let lastVerdict=null,lastError=null;
  const show=()=>{try{const a=build().analysis;lastError=null;
      body.replaceChildren(resultTable([[t('document.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('document.common.note'),x])]));
      if(a.verdict!==lastVerdict){lastVerdict=a.verdict;
        live.textContent=`${label}: ${a.verdict}`;}
    }catch(e){lastVerdict=null;
      if(e.message!==lastError){lastError=e.message;
        body.replaceChildren(
          el('p',{role:'status',class:'status error'},e.message));}}};
  const dl=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${stem}.${ext}`,mime);
      st.ok(t('document.common.planDownloaded',{label,format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('document.common.planDownloadButton',{label:label.toLowerCase(),format:ext.toUpperCase()}));
  const downloads=el('div',{class:'controls'},
    dl(()=>build().json,'json','application/json'),
    dl(()=>build().csv,'csv','text/csv'),
    dl(()=>build().markdown,'md','text/markdown'),
    dl(()=>build().txt,'txt','text/plain;charset=utf-8'));
  return {box,show,downloads};
}
async function savePdf(doc,name,st,msg){
  const bytes=await doc.save();
  downloadBlob(new Blob([bytes],{type:'application/pdf'}),name);
  st.ok(t('document.common.savePdfStatus',{msg,size:formatBytes(bytes.length)}));
}
export function parsePageRanges(str,total){
  const ranges=[];
  for(const part of String(str).split(',').map(s=>s.trim()).filter(Boolean)){
    const m=part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if(!m) throw new Error(t('document.common.errParseRange',{part}));
    const a=Number(m[1]),b=m[2]?Number(m[2]):a;
    if(a<1||b>total||a>b) throw new Error(t('document.common.errRangeOutside',{part,total:String(total)}));
    ranges.push([a,b]);
  }
  if(!ranges.length) throw new Error(t('document.common.errEnterRange'));
  if(ranges.length>200) throw new Error(t('document.common.errTooManyRanges'));
  return ranges;
}
const parseRanges=parsePageRanges;
// Sanitise user-entered PDF info-dictionary metadata before pdf-lib
// writes it: control characters stripped, whitespace collapsed, hard
// length caps, keywords split/deduped/capped. Empty string = clear field.
export function sanitizePdfMetadata(input={}){
  const clean=(v,max)=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ')
    .replace(/\s+/g,' ').trim().slice(0,max);
  const rawKeywords=Array.isArray(input.keywords)?input.keywords
    :String(input.keywords??'').split(/[,;]/);
  const seen=new Set(),keywords=[];
  for(const k of rawKeywords){
    const kw=clean(k,60);
    if(kw&&!seen.has(kw.toLowerCase())){
      seen.add(kw.toLowerCase());keywords.push(kw);
      if(keywords.length>=20)break;
    }
  }
  return {title:clean(input.title,200),author:clean(input.author,200),
    subject:clean(input.subject,500),keywords};
}
// Bulk page-organiser operations (D05). order items are
// {page,rotate,remove}; ranges are [start,end] pairs over ORIGINAL page
// numbers, or null for every page. Inputs are never mutated.
const inRanges=(page,ranges)=>!ranges
  ||ranges.some(([a,b])=>page>=a&&page<=b);
export function bulkRotatePages(order,ranges,degrees){
  const d=((Number(degrees)%360)+360)%360;
  if(!Number.isFinite(d)||d%90!==0)
    throw new Error(t('document.common.errRotationMultiple'));
  return order.map(o=>inRanges(o.page,ranges)
    ?{...o,rotate:(o.rotate+d)%360}:{...o});
}
export function bulkRemovePages(order,ranges,remove=true){
  return order.map(o=>inRanges(o.page,ranges)?{...o,remove:!!remove}:{...o});
}
export function reversePageOrder(order){
  return [...order].reverse().map(o=>({...o}));
}
// D10 checklist export in three formats from one source of truth.
export function documentChecklistExport({files=[],items=[],generatedAt}={}){
  const at=generatedAt||new Date().toISOString();
  const done=items.filter(i=>i.done).length;
  const fileLines=files.map(f=>`- ${f.name} (${formatBytes(f.size)})`);
  const checkLines=items.map(i=>`[${i.done?'x':' '}] ${i.label}`);
  const text=`Document Publishing Checklist\nGenerated ${at}\n\nFiles:\n`+
    (fileLines.join('\n')||'- (none)')+'\n\nChecks:\n'+
    checkLines.join('\n')+`\n\n${done}/${items.length} complete.\n`;
  const markdown=`# Document Publishing Checklist\n\nGenerated ${at}\n\n`+
    `## Files\n\n`+(fileLines.join('\n')||'- (none)')+
    `\n\n## Checks\n\n`+
    items.map(i=>`- [${i.done?'x':' '}] ${i.label}`).join('\n')+
    `\n\n${done}/${items.length} complete.\n`;
  const json={tool:'Finalora D10 Document Publishing Checklist',
    generatedAt:at,complete:done,total:items.length,
    files:files.map(f=>({name:f.name,sizeBytes:f.size})),
    checks:items.map(i=>({label:i.label,done:!!i.done}))};
  return {text,markdown,json};
}
// D11 inventory summary: totals, per-extension breakdown and exact
// duplicate groups (same SHA-256), computed from inventoried rows.
export function summarizeInventory(rows){
  const byExt=new Map(),byHash=new Map();
  let totalBytes=0;
  for(const x of rows){
    totalBytes+=x.size||0;
    const dot=String(x.name).lastIndexOf('.');
    const ext=dot>0?String(x.name).slice(dot+1).toLowerCase()||'(none)':'(none)';
    const e=byExt.get(ext)||{extension:ext,count:0,bytes:0};
    e.count++;e.bytes+=x.size||0;byExt.set(ext,e);
    if(x.sha256){
      if(!byHash.has(x.sha256))byHash.set(x.sha256,[]);
      byHash.get(x.sha256).push(x.name);
    }
  }
  return {fileCount:rows.length,totalBytes,
    byExtension:[...byExt.values()].sort((a,b)=>b.bytes-a.bytes
      ||a.extension.localeCompare(b.extension)),
    duplicateGroups:[...byHash.entries()].filter(([,n])=>n.length>1)
      .map(([sha256,names])=>({sha256,names}))};
}
export function inventoryMarkdown(rows,{generatedAt}={}){
  const at=generatedAt||new Date().toISOString();
  const sum=summarizeInventory(rows);
  const cell=v=>String(v).replace(/\|/g,'\\|').replace(/\n/g,' ');
  return `# Document inventory\n\nGenerated ${at} · ${sum.fileCount} file(s) · `+
    `${formatBytes(sum.totalBytes)} total\n\n`+
    '| File | Size | Type | SHA-256 |\n|---|---|---|---|\n'+
    rows.map(x=>`| ${cell(x.name)} | ${formatBytes(x.size)} | ${cell(x.type||'unknown')} | \`${x.sha256}\` |`).join('\n')+
    (sum.duplicateGroups.length
      ?'\n\n## Exact duplicates (same SHA-256)\n\n'+
        sum.duplicateGroups.map(g=>`- ${g.names.map(cell).join(', ')}`).join('\n')
      :'')+'\n';
}
// --- Round 8 pure logic (Node-testable; no browser globals) ---
// D03 split planning: ranges / every-N-pages / one-PDF-per-page, with a
// description the UI shows live before anything is written.
export function splitPlan({mode='ranges',ranges='',every=1,total}={}){
  const tot=Math.floor(Number(total));
  if(!Number.isFinite(tot)||tot<1)throw new Error(t('document.d03.errNoPagesSplit'));
  let parts;
  if(mode==='ranges')parts=parsePageRanges(ranges,tot);
  else if(mode==='every'){
    const n=Math.floor(Number(every));
    if(!Number.isFinite(n)||n<1||n>tot)
      throw new Error(t('document.d03.errPagesPerPart',{total:String(tot)}));
    parts=[];for(let a=1;a<=tot;a+=n)parts.push([a,Math.min(tot,a+n-1)]);
  }else if(mode==='single')parts=Array.from({length:tot},(_,i)=>[i+1,i+1]);
  else throw new Error(t('document.d03.errSplitMode'));
  if(parts.length>500)
    throw new Error(t('document.d03.errTooManyParts',{count:parts.length}));
  const seen=new Map();let pageCount=0;
  for(const [a,b] of parts)for(let p=a;p<=b;p++){
    pageCount++;seen.set(p,(seen.get(p)||0)+1);}
  const duplicated=[...seen.entries()].filter(([,n])=>n>1).map(([p])=>p);
  return {mode,total:tot,parts:parts.map(([a,b])=>({from:a,to:b,pages:b-a+1,
      label:a===b?`page-${a}`:`pages-${a}-${b}`})),
    partCount:parts.length,pageCount,uniquePages:seen.size,
    duplicatedPages:duplicated,
    uncoveredPages:tot-seen.size};
}
// D06 image-to-PDF page layout in PDF points. orientation applies to
// fixed page sizes; 'fit' sizes the page to the image. fitMode 'fill'
// scales to cover the margin box and the page edge crops the overflow.
export const PDF_PAGE_SIZES={a4:[595,842],letter:[612,792],a5:[420,595],legal:[612,1008]};
export function imagePageLayout({imgWidth,imgHeight,pageSize='a4',
    margin=36,orientation='auto',fitMode='fit'}={}){
  const iw=Number(imgWidth),ih=Number(imgHeight),m=Number(margin);
  if(!Number.isFinite(iw)||!Number.isFinite(ih)||iw<1||ih<1)
    throw new Error(t('document.d06.errImageSize'));
  if(!Number.isFinite(m)||m<0||m>288)
    throw new Error(t('document.d06.errMarginRange'));
  if(!['auto','portrait','landscape'].includes(orientation))
    throw new Error(t('document.d06.errOrientation'));
  if(!['fit','fill'].includes(fitMode))
    throw new Error(t('document.d06.errFitMode'));
  let pw,ph;
  if(pageSize==='fit'){pw=iw+m*2;ph=ih+m*2;}
  else{
    const base=Object.hasOwn(PDF_PAGE_SIZES,pageSize)?PDF_PAGE_SIZES[pageSize]:undefined;
    if(!base)throw new Error(t('document.d06.errPageSize'));
    const landscape=orientation==='landscape'
      ||(orientation==='auto'&&iw>ih);
    [pw,ph]=landscape?[base[1],base[0]]:base;
  }
  if(m*2>=Math.min(pw,ph))
    throw new Error(t('document.d06.errMarginNoRoom',{margin:String(m),width:String(pw),height:String(ph)}));
  const availW=pw-m*2,availH=ph-m*2;
  const scale=fitMode==='fill'
    ?Math.max(availW/iw,availH/ih):Math.min(availW/iw,availH/ih);
  const w=iw*scale,h=ih*scale;
  const visible=fitMode==='fill'
    ?Math.min(1,(availW*availH)/(w*h)):1;
  return {pageWidth:pw,pageHeight:ph,margin:m,orientation,fitMode,
    x:(pw-w)/2,y:(ph-h)/2,width:w,height:h,scale,
    croppedPercent:Math.round((1-visible)*1000)/10,
    upscaled:scale>1.001};
}

// D04 extract plan: exact output page sequence before anything is written.
export function extractPlan({ranges='',total}={}){
  const tot=Math.floor(Number(total));
  if(!Number.isFinite(tot)||tot<1)throw new Error(t('document.d04.errNoPagesExtract'));
  const parsed=parsePageRanges(ranges,tot);
  const pages=[];for(const [a,b] of parsed)for(let p=a;p<=b;p++)pages.push(p);
  if(pages.length>2000)
    throw new Error(t('document.d04.errExtractCap',{count:pages.length}));
  const seen=new Map();pages.forEach(p=>seen.set(p,(seen.get(p)||0)+1));
  const omitted=[];for(let p=1;p<=tot;p++)if(!seen.has(p))omitted.push(p);
  return {total:tot,ranges:parsed,pages,pageCount:pages.length,
    uniquePages:seen.size,
    duplicatedPages:[...seen.entries()].filter(([,n])=>n>1).map(([p])=>p),
    omittedPages:omitted,omittedCount:omitted.length,
    label:pages.length<=24?pages.join(', ')
      :pages.slice(0,24).join(', ')+t('document.d04.labelMore',{count:pages.length})};
}
const MAX_RENDER_PIXELS=32*1024*1024;

// --- Round 11 pure logic ---
// D07 preview plan: exact render size/DPI for a page at a chosen scale,
// with the scale reduced (and stated) when the pixel guard would trip.
export function pagePreviewPlan({page,total,pageWidthPt,pageHeightPt,scale=1.4}={}){
  const tot=Math.floor(Number(total)),pg=Math.floor(Number(page));
  if(!(tot>=1))throw new Error(t('document.d07.errNoPages'));
  if(!(pg>=1&&pg<=tot))throw new Error(t('document.d07.errPageRange',{total:String(tot)}));
  if(!(pageWidthPt>0)||!(pageHeightPt>0))
    throw new Error(t('document.d07.errPageSizeUnreadable'));
  const requested=Number(scale);
  if(!Number.isFinite(requested)||requested<0.25||requested>4)
    throw new Error(t('document.d07.errRenderScale'));
  let used=requested;
  if(pageWidthPt*used*pageHeightPt*used>MAX_RENDER_PIXELS)
    used=Math.sqrt(MAX_RENDER_PIXELS/(pageWidthPt*pageHeightPt));
  return {page:pg,total:tot,requestedScale:requested,
    scale:Math.round(used*1000)/1000,capped:used<requested,
    widthPx:Math.floor(pageWidthPt*used),heightPx:Math.floor(pageHeightPt*used),
    dpi:Math.round(72*used),pageWidthPt,pageHeightPt,
    warnings:used<requested
      ?[t('document.d07.warnScaleReduced')]:[]};
}
// D08 export plan: exact page sequence, duplicates and DPI before render.
export function pageExportPlan({ranges='',total,scale=2,format='image/png',
    dedupe=false}={}){
  const tot=Math.floor(Number(total));
  if(!(tot>=1))throw new Error(t('document.d08.errNoPagesExport'));
  const sc=Number(scale);
  if(!Number.isFinite(sc)||sc<0.5||sc>4)
    throw new Error(t('document.d08.errRenderScaleExport'));
  if(!['image/png','image/jpeg'].includes(format))
    throw new Error(t('document.d08.errFormat'));
  const parsed=parsePageRanges(ranges,tot),all=[];
  for(const [a,b] of parsed)for(let pg=a;pg<=b;pg++)all.push(pg);
  const seen=new Set(),duplicates=[];
  for(const pg of all){if(seen.has(pg)&&!duplicates.includes(pg))duplicates.push(pg);
    seen.add(pg);}
  const pages=dedupe?[...seen]:all;
  const warnings=[];
  if(duplicates.length)warnings.push(dedupe
    ?t('document.d08.warnDuplicatesOnce',{pages:duplicates.join(', ')})
    :t('document.d08.warnDuplicatesRepeated',{pages:duplicates.join(', ')}));
  if(pages.length>200)warnings.push(t('document.d08.warnOverCap'));
  return {total:tot,ranges:parsed,pages,pageCount:pages.length,
    requestedCount:all.length,duplicatePages:duplicates,dedupe:!!dedupe,
    scale:sc,dpi:Math.round(72*sc),format,
    overCap:pages.length>200,warnings};
}
export const documentTools={
D01:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadInspect,out);
  if(!analysis)return;
  const {pdfMetadataExports}=analysis;
  const doc=await loadPdf(file);
  const pages=doc.getPageCount();
  const first=pages?doc.getPage(0).getSize():null;
  // Distinct page sizes (capped scan; getSize is cheap but a pathological
  // page count should not stall the tab).
  let sizeSummary=t('document.common.noPages'),distinctSizes=0,scannedPages=0;
  if(pages){
    const scanned=Math.min(pages,2000),sizes=new Map();
    scannedPages=scanned;
    for(let i=0;i<scanned;i++){
      const {width,height}=doc.getPage(i).getSize();
      const key=t('document.common.dimensionsPt',{width:width.toFixed(0),height:height.toFixed(0)});
      sizes.set(key,(sizes.get(key)||0)+1);
    }
    distinctSizes=sizes.size;
    sizeSummary=[...sizes.entries()].map(([k,n])=>t('document.d01.sizeSummaryEntry',{size:k,count:n})).join(', ')
      +(pages>scanned?t('document.d01.sizeSummaryScanned',{scanned,pages}):'');
  }
  const title=textInput(doc.getTitle()||''),author=textInput(doc.getAuthor()||''),
    subject=textInput(doc.getSubject()||''),keywords=textInput(doc.getKeywords()||'');
  // Assign values directly too: an empty field means "clear this entry"
  // on save, so the prefill must never silently fail to appear.
  title.value=doc.getTitle()||'';author.value=doc.getAuthor()||'';
  subject.value=doc.getSubject()||'';keywords.value=doc.getKeywords()||'';
  const saveBtn=el('button',{class:'btn primary'},t('document.d01.saveMetadataButton'));
  saveBtn.onclick=busy(saveBtn,st,async()=>{
    const meta=sanitizePdfMetadata({title:title.value,author:author.value,
      subject:subject.value,keywords:keywords.value});
    doc.setTitle(meta.title);doc.setAuthor(meta.author);
    doc.setSubject(meta.subject);doc.setKeywords(meta.keywords);
    await savePdf(doc,`${fileStem(file.name)}-metadata.pdf`,st,
      t('document.d01.metadataUpdated'));
  });
  const metaBox=el('div',{});
  const buildMeta=()=>pdfMetadataExports({pages,sizeBytes:file.size,
      title:title.value,author:author.value,subject:subject.value,
      keywords:keywords.value,creator:doc.getCreator()||'',
      producer:doc.getProducer()||'',distinctSizeCount:distinctSizes,
      scannedPages},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const showMeta=()=>{const a=buildMeta().analysis;
    metaBox.replaceChildren(resultTable([[t('document.common.verdict'),a.verdict],
      ...a.reasons.map(x=>[t('document.common.note'),x]),
      [t('document.common.metadataCompleteness'),t('document.d01.completenessValue',{pct:String(a.completenessPct)})],
      [t('document.d01.scannedFacts'),t('document.d01.scannedFactsValue',{scanned:String(a.scannedPages??'—'),pages:String(a.pages??'—'),pct:String(a.scannedPct??'—'),distinct:String(a.distinctSizeCount??'—')})]]));};
  [title,author,subject,keywords].forEach(c=>
    c.addEventListener('input',showMeta));
  const dlMeta=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(file.name)}-metadata.${ext}`,mime);
      st.ok(t('document.d01.metadataReportDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('document.d01.downloadMetadataReport',{format:ext.toUpperCase()}));
  out.append(resultTable([[t('document.common.file'),file.name],[t('document.common.size'),formatBytes(file.size)],
    [t('document.common.pages'),pages],[t('document.common.title'),doc.getTitle()||'—'],[t('document.common.author'),doc.getAuthor()||'—'],
    [t('document.common.subject'),doc.getSubject()||'—'],[t('document.common.keywords'),doc.getKeywords()||'—'],
    [t('document.common.creator'),doc.getCreator()||'—'],[t('document.common.producer'),doc.getProducer()||'—'],
    [t('document.common.created'),doc.getCreationDate()?.toLocaleString()||'—'],
    [t('document.common.modified'),doc.getModificationDate()?.toLocaleString()||'—'],
    [t('document.common.firstPageSize'),first?t('document.d01.firstPageValue',{width:first.width.toFixed(0),height:first.height.toFixed(0),widthMm:(first.width/72*25.4).toFixed(0),heightMm:(first.height/72*25.4).toFixed(0)}):t('document.common.noPages')],
    [t('document.d01.pageSizes'),sizeSummary],
    [t('document.common.note'),t('document.d01.metadataNote')]]),
   el('h3',{},t('document.d01.editMetadata')),
   el('p',{class:'hint'},t('document.d01.editHint')),
   el('div',{class:'controls'},field(t('document.common.title'),title),field(t('document.common.author'),author),
    field(t('document.common.subject'),subject),
    field(t('document.d01.keywordsField'),keywords),saveBtn,
    el('button',{class:'btn ghost',onclick:()=>{
      title.value=author.value=subject.value=keywords.value='';showMeta();
      st.info(t('document.d01.fieldsCleared'));}},
      t('document.d01.clearFields'))),metaBox,
   el('div',{class:'controls'},
     dlMeta(()=>buildMeta().json,'json','application/json'),
     dlMeta(()=>buildMeta().csv,'csv','text/csv'),
     dlMeta(()=>buildMeta().markdown,'md','text/markdown'),
     dlMeta(()=>buildMeta().txt,'txt','text/plain;charset=utf-8')));
  showMeta();
  st.ok(t('document.d01.inspected'));
}),
D02:(r,tool)=>docTool(r,tool,async({files,out,st})=>{
  if(files.length<2){out.append(el('p',{role:'status',class:'status warn'},t('document.d02.chooseTwo')));return;}
  const analysis=await loadAnalysis(loadPdfOps,out);
  if(!analysis)return;
  const {mergePlanExports}=analysis;
  const totalBytes=files.reduce((s,f)=>s+f.size,0);
  if(totalBytes>200*1024*1024)
    throw new Error(t('document.d02.errCombinedTooLarge',{size:formatBytes(totalBytes)}));
  const prog=progressBar();out.append(prog.wrap);
  // Load every source up front so page counts are real and a broken or
  // encrypted file fails before you arrange the order, not mid-merge.
  const entries=[];
  for(let i=0;i<files.length;i++){
    const doc=await loadPdf(files[i]);
    entries.push({file:files[i],doc,pages:doc.getPageCount()});
    prog.set(i+1,files.length);
  }
  prog.done();
  const title=textInput('');
  const list=el('div',{}),summary=el('p',{class:'hint','aria-live':'polite'},'');
  const planBox=el('div',{});
  const buildPlan=()=>mergePlanExports(
    entries.map(e=>({name:e.file.name,pages:e.pages,sizeBytes:e.file.size})),
    {title:title.value,generatedAt:new Date().toISOString()});
  const render=()=>{
    const pages=entries.reduce((n,e)=>n+e.pages,0);
    const summaryText=t('document.d02.summary',{count:entries.length,pages,
      size:formatBytes(entries.reduce((n,e)=>n+e.file.size,0)),
      suffix:entries.length<2?t('document.d02.addTwoSuffix'):''});
    if(summary.textContent!==summaryText)summary.textContent=summaryText;
    const plan=buildPlan().analysis;
    planBox.replaceChildren(el('h3',{},t('document.d02.mergePlan')),
      resultTable([[t('document.common.verdict'),plan.verdict],
        ...plan.reasons.map(x=>[t('document.common.note'),x]),
        [t('document.common.outputPages'),t('document.d02.outputPagesValue',{pages:plan.totalPages,count:plan.count})],
        [t('document.d02.combinedSize'),t('document.d02.combinedSizeValue',{size:formatBytes(plan.totalBytes)})]]),
      dataTable(['#',t('document.common.file'),t('document.common.pages'),t('document.d02.mergedPages')],
        plan.entries.map(e=>[e.position,e.name,e.pages,
          e.pages?t('document.d02.mergedRange',{start:String(e.mergedStartPage),end:String(e.mergedEndPage)}):t('document.d02.noneZeroPages')])));
    const focusKey=captureFocus(list);
    list.replaceChildren(el('ol',{class:'page-organizer'},
      entries.map((e,i)=>el('li',{},
        el('span',{},t('document.d02.entryLine',{name:e.file.name,pages:e.pages,size:formatBytes(e.file.size)})),
        el('button',{class:'btn small',disabled:i===0||undefined,
          'aria-label':t('document.d02.moveUpAria',{name:e.file.name}),
          onclick:()=>{if(i===0)return;[entries[i-1],entries[i]]=[entries[i],entries[i-1]];render();}},'↑'),
        el('button',{class:'btn small',disabled:i===entries.length-1||undefined,
          'aria-label':t('document.d02.moveDownAria',{name:e.file.name}),
          onclick:()=>{if(i===entries.length-1)return;[entries[i+1],entries[i]]=[entries[i],entries[i+1]];render();}},'↓'),
        el('button',{class:'btn small ghost','aria-label':t('document.common.removeAria',{name:e.file.name}),
          onclick:()=>{entries.splice(i,1);render();}},t('document.common.remove'))))));
    restoreFocus(list,focusKey);
  };
  render();
  const btn=el('button',{class:'btn primary'},t('document.d02.mergeButton'));
  btn.onclick=busy(btn,st,async()=>{
    if(entries.length<2)throw new Error(t('document.d02.errNeedTwo'));
    const {PDFDocument}=await loadLib('pdfLib');const merged=await PDFDocument.create();
    let pages=0;
    for(let i=0;i<entries.length;i++){
      const src=entries[i].doc;
      (await merged.copyPages(src,src.getPageIndices())).forEach(pg=>merged.addPage(pg));
      pages+=entries[i].pages;prog.set(i+1,entries.length);
    }
    prog.done();
    const meta=sanitizePdfMetadata({title:title.value});
    if(meta.title)merged.setTitle(meta.title);
    await savePdf(merged,'finalora-merged.pdf',st,
      t('document.d02.mergedStatus',{count:entries.length,pages}));
  });
  title.addEventListener('input',render);
  const dlPlan=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`merge-plan.${ext}`,mime);
    st.ok(t('document.d02.mergePlanDownloaded'));}},t('document.common.downloadPlan',{format:ext.toUpperCase()}));
  out.append(list,summary,planBox,
    el('div',{class:'controls'},field(t('document.d02.titleField'),title),btn,
      dlPlan(()=>buildPlan().json,'json','application/json'),
      dlPlan(()=>buildPlan().csv,'csv','text/csv'),
      dlPlan(()=>buildPlan().markdown,'md','text/markdown'),
      dlPlan(()=>buildPlan().txt,'txt','text/plain;charset=utf-8')));
  st.ok(t('document.d02.loadedStatus',{count:entries.length}));
},{multiple:true,needsPair:true,label:t('document.d02.choosePdfs')}),
D03:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadPdfOps,out);
  if(!analysis)return;
  const {splitExports}=analysis;
  const doc=await loadPdf(file),total=doc.getPageCount();
  const mode=selectInput([['ranges',t('document.d03.modeRanges')],['every',t('document.d03.modeEvery')],
    ['single',t('document.d03.modeSingle')]]);
  const ranges=textInput(`1-${Math.min(2,total)}`);
  const every=numInput(2,{min:1,max:Math.max(1,total),step:1});
  // Live plan preview: validates as you type, before anything is written.
  const preview=el('div',{});
  const plan=()=>splitPlan({mode:mode.value,ranges:ranges.value,
    every:every.value,total});
  const buildSplit=()=>{const p=plan();
    return splitExports({mode:p.mode,total,parts:p.parts},
      {fileName:file.name,generatedAt:new Date().toISOString()});};
  const dlSplit=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(file.name)}-split-plan.${ext}`,mime);
      st.ok(t('document.d03.splitPlanDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('document.d03.downloadSplitPlan',{format:ext.toUpperCase()}));
  const showPlan=()=>{
    ranges.disabled=mode.value!=='ranges';
    every.disabled=mode.value!=='every';
    try{
      const p=plan();
      ranges.removeAttribute('aria-invalid');
      const shown=p.parts.slice(0,20).map(x=>x.label).join(', ')
        +(p.partCount>20?t('document.d03.moreParts',{count:p.partCount-20}):'');
      const a=buildSplit().analysis;
      preview.replaceChildren(el('p',{class:'status ok'},
        t('document.d03.planLine',{verdict:a.verdict,parts:p.partCount,shown,
          unique:p.uniquePages,total,
          uncovered:p.uncoveredPages?t('document.d03.uncoveredPart',{count:p.uncoveredPages}):'',
          duplicated:p.duplicatedPages.length
            ?t('document.d03.duplicatedPart',{pages:p.duplicatedPages.slice(0,10).join(', ')}):''})),
        resultTable(a.reasons.map(x=>[t('document.common.note'),x])));
    }catch(e){
      ranges.setAttribute('aria-invalid','true');
      preview.replaceChildren(el('p',{role:'status',class:'status error'},e.message));
    }
  };
  [mode,ranges,every].forEach(c=>c.addEventListener('input',showPlan));
  mode.addEventListener('change',showPlan);
  const btn=el('button',{class:'btn primary'},t('document.d03.splitButton'));
  btn.onclick=busy(btn,st,async()=>{
    const p=plan(); // re-validate at submit; preview errors block here too
    const {PDFDocument}=await loadLib('pdfLib');const parts=[];
    let partsBytes=0;
    for(const partInfo of p.parts){
      const part=await PDFDocument.create();
      const idx=Array.from({length:partInfo.pages},(_,i)=>partInfo.from-1+i);
      (await part.copyPages(doc,idx)).forEach(pg=>part.addPage(pg));
      const data=await part.save();
      partsBytes+=data.length;
      if(partsBytes>200*1024*1024)
        throw new Error(t('document.d03.errSplitTooLarge'));
      parts.push({name:`${fileStem(file.name)}-${partInfo.label}.pdf`,data});
    }
    const zip=await loadAnalysis(loadZip,out);
    if(!zip)return;
    downloadBlob(zip.createZipBlob(parts),`${fileStem(file.name)}-split.zip`);
    st.ok(t('document.d03.splitStatus',{count:parts.length}));
  });
  out.append(el('p',{},t('document.common.hasPages',{name:file.name,count:total})),
   el('div',{class:'controls'},field(t('document.d03.splitModeField'),mode),
     field(t('document.d03.rangesField'),ranges,t('document.d03.rangesHint')),
     field(t('document.d03.pagesPerPartField'),every),btn),preview,
   el('div',{class:'controls'},
     dlSplit(()=>buildSplit().json,'json','application/json'),
     dlSplit(()=>buildSplit().csv,'csv','text/csv'),
     dlSplit(()=>buildSplit().markdown,'md','text/markdown'),
     dlSplit(()=>buildSplit().txt,'txt','text/plain;charset=utf-8')));
  showPlan();
  st.ok(t('document.common.pdfLoaded'));
}),
D04:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadPdfOps,out);
  if(!analysis)return;
  const {extractExports}=analysis;
  const doc=await loadPdf(file),total=doc.getPageCount();
  const pages=textInput('1'),title=textInput('',{placeholder:t('document.d04.titlePlaceholder')});
  const planBox=el('div',{});
  const buildExtract=()=>extractExports(
    {...extractPlan({ranges:pages.value,total}),total},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const show=()=>{try{const p=extractPlan({ranges:pages.value,total});
    const a=buildExtract().analysis;
    planBox.replaceChildren(resultTable([
      [t('document.common.verdict'),a.verdict],...a.reasons.map(x=>[t('document.common.note'),x]),
      [t('document.common.outputPages'),t('document.d04.outputPagesValue',{count:p.pageCount,label:p.label})],
      [t('document.d04.uniquePages'),t('document.d04.uniquePagesValue',{unique:p.uniquePages,total})],
      [t('document.d04.duplicatedLabel'),p.duplicatedPages.length?p.duplicatedPages.join(', '):t('document.common.none')],
      [t('document.d04.extraCopies'),t('document.d04.extraCopiesValue',{count:String(a.extraCopies),output:String(a.pageCount),unique:String(a.uniquePages)})],
      [t('document.d04.omittedLabel'),p.omittedCount?t('document.d04.omittedValue',{count:p.omittedCount,list:p.omittedCount<=24?t('document.d04.omittedListPart',{pages:p.omittedPages.join(', ')}):''}):t('document.d04.omittedNone')]]));
  }catch(e){planBox.replaceChildren(el('p',{role:'status',class:'status error'},e.message));}};
  pages.addEventListener('input',show);show();
  const btn=el('button',{class:'btn primary'},t('document.d04.extractButton'));
  btn.onclick=busy(btn,st,async()=>{
    const plan=extractPlan({ranges:pages.value,total});
    const {PDFDocument}=await loadLib('pdfLib');const outDoc=await PDFDocument.create();
    (await outDoc.copyPages(doc,plan.pages.map(p=>p-1)))
      .forEach(p=>outDoc.addPage(p));
    const cleanTitle=sanitizePdfMetadata({title:title.value}).title;
    if(cleanTitle)outDoc.setTitle(cleanTitle);
    await savePdf(outDoc,`${fileStem(file.name)}-extracted.pdf`,st,
      t('document.d04.extractedStatus',{count:plan.pageCount,titlePart:cleanTitle?t('document.d04.extractedTitlePart',{title:cleanTitle}):''}));
  });
  out.append(el('p',{},t('document.common.hasPages',{name:file.name,count:total})),
   el('div',{class:'controls'},
     field(t('document.d04.pagesField'),pages,t('document.d04.pagesHint')),
     field(t('document.d04.titleField'),title),btn),planBox,
   el('div',{class:'controls'},
     ...[['json','application/json'],['csv','text/csv'],
       ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
       .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
         try{const ex=buildExtract();
           downloadText(ext==='md'?ex.markdown:ex[ext],
             `${fileStem(file.name)}-extract-plan.${ext}`,mime);
           st.ok(t('document.d04.extractPlanDownloaded',{format:ext.toUpperCase()}));
         }catch(e){st.error(e.message);}}},
         t('document.d04.downloadExtractPlan',{format:ext.toUpperCase()})))));
  st.ok(t('document.common.pdfLoaded'));
}),
D05:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadPdfOps,out);
  if(!analysis)return;
  const {organizePlanExports}=analysis;
  const doc=await loadPdf(file),total=doc.getPageCount();
  if(total>1000)throw new Error(t('document.d05.errTooManyPages',{count:total}));
  let order=Array.from({length:total},(_,i)=>({page:i+1,rotate:0,remove:false}));
  const list=el('ol',{class:'page-organizer'});
  const bulkSummary=el('p',{class:'hint','aria-live':'polite'},'');
  const planBox=el('div',{});
  const buildPlan=()=>organizePlanExports(order,
    {fileName:file.name,generatedAt:new Date().toISOString()});
  function showBulk(){const bulkText=
    t('document.d05.bulkSummary',{kept:order.filter(o=>!o.remove).length,
      removed:order.filter(o=>o.remove).length,
      rotated:order.filter(o=>o.rotate).length});
    if(bulkSummary.textContent!==bulkText)bulkSummary.textContent=bulkText;
    const a=buildPlan().analysis;
    const seq=a.outputOrder.length>100
      ?a.outputOrder.slice(0,100).join(', ')+t('document.d05.outputOrderMore',{count:a.outputOrder.length})
      :a.outputOrder.join(', ')||'—';
    planBox.replaceChildren(resultTable([[t('document.common.verdict'),a.verdict],
      [t('document.d05.outputOrder'),seq],
      ...a.reasons.map(x=>[t('document.common.note'),x])]));};
  const render=()=>{const focusKey=captureFocus(list);
    list.replaceChildren(...order.map((item,i)=>
    el('li',{},el('span',{},t('document.d05.pageLine',{page:String(item.page),rotatePart:item.rotate?t('document.d05.rotatePart',{degrees:String(item.rotate)}):'',removedPart:item.remove?t('document.d05.removedPart'):''})),
      el('button',{class:'btn small',disabled:i===0||undefined,'aria-label':t('document.d05.movePageUpAria',{page:String(item.page)}),
        onclick:()=>{if(i===0)return;[order[i-1],order[i]]=[order[i],order[i-1]];render();}},'↑'),
      el('button',{class:'btn small',disabled:i===order.length-1||undefined,'aria-label':t('document.d05.movePageDownAria',{page:String(item.page)}),
        onclick:()=>{if(i===order.length-1)return;[order[i+1],order[i]]=[order[i],order[i+1]];render();}},'↓'),
      el('button',{class:'btn small',
        'aria-label':`${t('document.d05.rotate90')}: ${item.page}`,
        onclick:()=>{item.rotate=(item.rotate+90)%360;render();}},t('document.d05.rotate90')),
      el('button',{class:'btn small ghost',
        'aria-label':`${item.remove?t('document.d05.restore'):t('document.common.remove')}: ${item.page}`,
        onclick:()=>{item.remove=!item.remove;render();}},
        item.remove?t('document.d05.restore'):t('document.common.remove')))));
    restoreFocus(list,focusKey);
    showBulk();};
  render();
  const bulkRange=textInput('',{placeholder:t('document.d05.bulkPlaceholder')});
  const bulkAngle=selectInput([['90',t('document.common.degreesValue',{value:'90'})],['180',t('document.common.degreesValue',{value:'180'})],['270',t('document.common.degreesValue',{value:'270'})]]);
  const applyBulk=fn=>()=>{try{
      const ranges=bulkRange.value.trim()?parseRanges(bulkRange.value,total):null;
      order=fn(ranges);render();showBulk();
    }catch(e){st.error(e.message);}};
  showBulk();
  const btn=el('button',{class:'btn primary'},t('document.d05.exportButton'));
  btn.onclick=busy(btn,st,async()=>{
    const keep=order.filter(o=>!o.remove);
    if(!keep.length)throw new Error(t('document.d05.errAllRemoved'));
    const {PDFDocument,degrees}=await loadLib('pdfLib');const outDoc=await PDFDocument.create();
    const copied=await outDoc.copyPages(doc,keep.map(o=>o.page-1));
    copied.forEach((p,i)=>{if(keep[i].rotate)p.setRotation(degrees((p.getRotation().angle+keep[i].rotate)%360));
      outDoc.addPage(p);});
    await savePdf(outDoc,`${fileStem(file.name)}-organized.pdf`,st,t('document.d05.exportedStatus',{count:keep.length}));
  });
  out.append(el('div',{class:'controls'},
     field(t('document.d05.bulkRangeField'),bulkRange),
     field(t('document.d05.rotateByField'),bulkAngle),
     el('button',{class:'btn',onclick:applyBulk(ranges=>
       bulkRotatePages(order,ranges,parseInt(bulkAngle.value,10)))},t('document.d05.rotateRange')),
     el('button',{class:'btn',onclick:applyBulk(ranges=>
       bulkRemovePages(order,ranges,true))},t('document.d05.removeRange')),
     el('button',{class:'btn',onclick:applyBulk(ranges=>
       bulkRemovePages(order,ranges,false))},t('document.d05.restoreRange')),
     el('button',{class:'btn',onclick:()=>{order=reversePageOrder(order);
       render();showBulk();}},t('document.d05.reverseOrder')),
     el('button',{class:'btn ghost',onclick:()=>{
       order=order.map(o=>({...o,rotate:0}));render();showBulk();}},
       t('document.d05.resetRotations'))),
   bulkSummary,planBox,list,btn,
   el('div',{class:'controls'},
     ...[['json','application/json','JSON'],['csv','text/csv','CSV'],
         ['md','text/markdown','Markdown'],
         ['txt','text/plain;charset=utf-8','text']].map(([ext,mime,label])=>
       el('button',{class:'btn',onclick:()=>{
         const ex=buildPlan();
         downloadText(ext==='md'?ex.markdown:ex[ext],
           `${fileStem(file.name)}-organize-plan.${ext}`,mime);
         st.ok(t('document.d05.organiserPlanDownloaded',{label}));}},
         t('document.common.downloadPlan',{format:label})))));
  st.ok(t('document.d05.loadedStatus',{count:total}));
}),
D06:(r,tool)=>docTool(r,tool,async({files,out,st})=>{
  const analysis=await loadAnalysis(loadRender,out);
  if(!analysis)return;
  const {imagePdfExports}=analysis;
  const size=selectInput([['a4',t('document.d06.a4Option')],['letter',t('document.d06.letterOption')],
    ['a5',t('document.d06.a5Option')],['legal',t('document.d06.legalOption')],['fit',t('document.d06.fitOption')]]);
  const orientation=selectInput([['auto',t('document.d06.orientationAuto')],['portrait',t('document.d06.portrait')],
    ['landscape',t('document.d06.landscape')]]);
  const fitMode=selectInput([['fit',t('document.d06.fitInside')],
    ['fill',t('document.d06.fillMargins')]]);
  const background=selectInput([['white',t('document.d06.white')],['black',t('document.d06.black')],['none',t('document.d06.noneBackground')]]);
  const margin=numInput(36,{min:0,max:144});
  const layoutFor=(iw,ih)=>imagePageLayout({imgWidth:iw,imgHeight:ih,
    pageSize:size.value,margin:num(margin.value,36,0,288),
    orientation:orientation.value,fitMode:fitMode.value});
  // Layout preview from decoded dimensions; bitmaps are closed at once.
  // If createImageBitmap is unavailable the preview says so honestly and
  // creation (which embeds the file bytes directly) still works.
  const preview=el('div',{});
  let previewSeq=0,planPages=[],planUnreadable=[];
  const panel=planPanel(()=>imagePdfExports({pages:planPages,
      unreadable:planUnreadable,pageSize:size.value,
      orientation:orientation.value,fitMode:fitMode.value,
      margin:num(margin.value,NaN),background:background.value},
    {generatedAt:new Date().toISOString()}),
    'finalora-images-plan',st,t('document.d06.planLabel'));
  const showPreview=async()=>{
    const seq=++previewSeq;
    if(typeof createImageBitmap!=='function'){
      preview.replaceChildren(el('p',{class:'hint'},
        t('document.d06.previewUnavailable')));
      panel.show();
      return;
    }
    const rows=[],pages=[],unreadable=[];
    for(const f of files){
      let bmp=null;
      try{
        bmp=await createImageBitmap(f);
        const L=layoutFor(bmp.width,bmp.height);
        pages.push({name:f.name,imgWidth:bmp.width,imgHeight:bmp.height,
          pageWidthPt:L.pageWidth,pageHeightPt:L.pageHeight,
          placedWidthPt:L.width,placedHeightPt:L.height,
          scalePct:L.scale*100,croppedPct:L.croppedPercent,
          upscaled:L.upscaled});
        rows.push([f.name,t('document.common.dimensionsCompact',{width:String(bmp.width),height:String(bmp.height)}),
          t('document.d06.dimensionsPtCompact',{width:String(Math.round(L.pageWidth)),height:String(Math.round(L.pageHeight))}),
          t('document.d06.dimensionsPtCompact',{width:String(Math.round(L.width)),height:String(Math.round(L.height))}),
          t('document.d06.scaleValue',{pct:(L.scale*100).toFixed(0),upscalePart:L.upscaled?t('document.d06.upscalePart'):''}),
          L.croppedPercent?t('document.d06.croppedValue',{pct:String(L.croppedPercent)}):'—']);
      }catch(e){
        unreadable.push(f.name);
        rows.push([f.name,t('document.d06.unreadable'),'—','—','—',e.message]);
      }finally{bmp?.close?.();}
      if(seq!==previewSeq||!preview.isConnected)return;
    }
    planPages=pages;planUnreadable=unreadable;panel.show();
    preview.replaceChildren(el('h3',{},t('document.d06.plannedPages')),
      dataTable([t('document.d06.imageHead'),t('document.d06.pixelsHead'),t('document.d06.pageHead'),t('document.d06.placedHead'),t('document.d06.scaleHead'),t('document.d06.cropHead')],rows),
      el('p',{class:'hint'},t('document.d06.plannedHint',{
        fitPart:size.value==='fit'?t('document.d06.fitPart'):'',
        fillPart:fitMode.value==='fill'?t('document.d06.fillPart'):''})));
  };
  [size,orientation,fitMode,margin].forEach(c=>{
    c.addEventListener('input',()=>showPreview());
    c.addEventListener('change',()=>showPreview());});
  background.addEventListener('change',panel.show);
  const btn=el('button',{class:'btn primary'},t('document.d06.createButton'));
  btn.onclick=busy(btn,st,async()=>{
    const {PDFDocument,rgb}=await loadLib('pdfLib');const doc=await PDFDocument.create();
    for(const f of files){
      const bytes=new Uint8Array(await f.arrayBuffer());
      const isPng=bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4E&&bytes[3]===0x47;
      const isJpeg=bytes[0]===0xFF&&bytes[1]===0xD8;
      if(!isPng&&!isJpeg)
        throw new Error(t('document.d06.errNotPngJpeg',{name:f.name}));
      let img;
      try{img=isPng?await doc.embedPng(bytes):await doc.embedJpg(bytes);}
      catch{throw new Error(t('document.d06.errEmbed',{name:f.name}));}
      const L=layoutFor(img.width,img.height); // validates margin vs page
      const page=doc.addPage([L.pageWidth,L.pageHeight]);
      if(background.value!=='none'&&rgb)
        page.drawRectangle({x:0,y:0,width:L.pageWidth,height:L.pageHeight,
          color:background.value==='black'?rgb(0,0,0):rgb(1,1,1)});
      page.drawImage(img,{x:L.x,y:L.y,width:L.width,height:L.height});
    }
    await savePdf(doc,'finalora-images.pdf',st,t('document.d06.createdStatus',{
      count:files.length,size:size.value,orientation:orientation.value,
      fitMode:fitMode.value,margin:String(margin.value)}));
  });
  out.append(dataTable(['#',t('document.d06.imageHead'),t('document.common.size')],files.map((f,i)=>[i+1,f.name,formatBytes(f.size)])),
   el('p',{class:'hint'},t('document.d06.embedHint')),
   el('div',{class:'controls'},field(t('document.d06.pageSizeField'),size),field(t('document.d06.orientationField'),orientation),
     field(t('document.d06.fitModeField'),fitMode),field(t('document.d06.backgroundField'),background),
     field(t('document.d06.marginField'),margin),btn),preview,panel.box,panel.downloads);
  showPreview();
  st.ok(t('document.d06.readyStatus',{count:files.length}));
},{accept:'image/png,image/jpeg,.png,.jpg,.jpeg',multiple:true,label:t('document.d06.chooseImages')}),
D07:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadRender,out);
  if(!analysis)return;
  const {pagePreviewExports}=analysis;
  const pdf=await openPdfJs(file);
  const pageNum=numInput(1,{min:1,max:pdf.numPages}),holder=el('div',{});
  const zoom=selectInput([['0.7',t('document.d07.zoom70')],['1',t('document.d07.zoom100')],
    ['1.4',t('document.d07.zoom140')],['2',t('document.d07.zoom200')],['3',t('document.d07.zoom300')]],'1.4');
  const info=el('p',{class:'hint',role:'status'},'');
  const reasonsBox=el('div',{});
  let currentCanvas=null,currentPage=1,lastPlan=null;
  let renderTask=null,renderSeq=0;
  const cleanup=()=>{
    renderSeq++;
    try{renderTask?.cancel();}catch{/* already finished */}
    pdf.destroy?.().catch?.(()=>{});
    window.removeEventListener('finalora:cleanup',cleanup);
  };
  window.addEventListener('finalora:cleanup',cleanup);
  const render=async()=>{
    const seq=++renderSeq;
    const n=Math.floor(num(pageNum.value,1,1,pdf.numPages));
    pageNum.value=n;
    const page=await pdf.getPage(n);
    if(seq!==renderSeq)return; // a newer page request superseded this one
    const base=page.getViewport({scale:1});
    const plan=pagePreviewPlan({page:n,total:pdf.numPages,
      pageWidthPt:base.width,pageHeightPt:base.height,
      scale:Number(zoom.value)});
    const viewport=page.getViewport({scale:plan.scale});
    const c=document.createElement('canvas');
    c.width=Math.floor(viewport.width);c.height=Math.floor(viewport.height);
    c.className='media-preview';c.setAttribute('role','img');
    c.setAttribute('aria-label',t('document.d07.previewAria',{page:String(n),total:String(pdf.numPages)}));
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    if(renderTask)renderTask.cancel();
    renderTask=page.render({canvasContext:ctx,viewport});
    try{await renderTask.promise;}
    catch(e){if(e?.name!=='RenderingCancelledException')throw e;return;}
    if(seq!==renderSeq)return;
    holder.replaceChildren(c);currentCanvas=c;currentPage=n;
    lastPlan={...plan,rotation:page.rotate,canvasWidthPx:c.width,
      canvasHeightPx:c.height};
    const previewA=pagePreviewExports(lastPlan).analysis;
    reasonsBox.replaceChildren(el('h3',{},t('document.d07.reasonsHeading')),
      resultTable(previewA.reasons.map(x=>[t('document.common.note'),x])));
    info.textContent=t('document.d07.infoLine',{
      verdict:previewA.verdict,page:String(n),
      total:String(pdf.numPages),width:String(Math.round(plan.pageWidthPt)),
      height:String(Math.round(plan.pageHeightPt)),widthPx:String(plan.widthPx),
      heightPx:String(plan.heightPx),dpi:String(plan.dpi),
      warnings:plan.warnings.length?t('document.d07.warningsPart',{warnings:plan.warnings.join(' ')}):''});
    prev.disabled=n<=1;next.disabled=n>=pdf.numPages;
    st.ok(t('document.d07.renderedStatus',{page:String(n),total:String(pdf.numPages)}));
  };
  const runRender=()=>{render().catch(e=>st.error(e.message));};
  const btn=el('button',{class:'btn primary',onclick:runRender},t('document.d07.renderButton'));
  const prev=el('button',{class:'btn',onclick:()=>{pageNum.value=num(pageNum.value,1)-1;runRender();}},t('document.d07.prev'));
  const next=el('button',{class:'btn',onclick:()=>{pageNum.value=num(pageNum.value,1)+1;runRender();}},t('document.d07.next'));
  zoom.addEventListener('change',runRender);
  pageNum.addEventListener('change',runRender);
  const dlBtn=el('button',{class:'btn',onclick:()=>{
    if(!currentCanvas){st.warn(t('document.d07.renderFirst'));return;}
    currentCanvas.toBlob(b=>{if(!b){st.error(t('document.d07.errEncodePng'));return;}
      downloadBlob(b,`${fileStem(file.name)}-page-${currentPage}.png`);
      st.ok(t('document.d07.pageDownloaded',{page:String(currentPage),width:String(currentCanvas.width),height:String(currentCanvas.height)}));},
      'image/png');}},t('document.d07.downloadPage'));
  const buildPreview=()=>{if(!lastPlan)throw new Error(t('document.d07.renderFirst'));
    return pagePreviewExports(lastPlan,{fileName:file.name,
      generatedAt:new Date().toISOString()});};
  const dlPreview=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(file.name)}-page-${currentPage}-preview.${ext}`,mime);
      st.ok(t('document.d07.previewReportDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('document.d07.downloadPreviewReport',{format:ext.toUpperCase()}));
  out.append(el('p',{},t('document.d07.fileLine',{name:file.name,count:pdf.numPages})),
    el('div',{class:'controls'},field(t('document.d07.pageField'),pageNum),prev,btn,next,
      field(t('document.d07.zoomField'),zoom),dlBtn),info,reasonsBox,
    el('div',{class:'controls'},
      dlPreview(()=>buildPreview().json,'json','application/json'),
      dlPreview(()=>buildPreview().csv,'csv','text/csv'),
      dlPreview(()=>buildPreview().markdown,'md','text/markdown'),
      dlPreview(()=>buildPreview().txt,'txt','text/plain;charset=utf-8')),
    holder);
  await render();
}),
D08:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadRender,out);
  if(!analysis)return;
  const {pageImageExports}=analysis;
  const pdf=await openPdfJs(file);
  const cleanup=()=>{pdf.destroy?.().catch?.(()=>{});
    window.removeEventListener('finalora:cleanup',cleanup);};
  window.addEventListener('finalora:cleanup',cleanup);
  const pages=textInput('1'),scale=numInput(2,{min:0.5,max:4,step:0.5});
  const fmt=selectInput([['image/png',t('document.d08.pngOption')],['image/jpeg',t('document.d08.jpegOption')]]);
  const quality=numInput(92,{min:1,max:100});
  const dedupe=el('input',{type:'checkbox'});
  const planEl=el('p',{class:'hint',role:'status'},'');
  const plan=()=>pageExportPlan({ranges:pages.value,total:pdf.numPages,
    scale:num(scale.value,NaN),format:fmt.value,dedupe:dedupe.checked});
  const showPlan=()=>{try{const p=plan();
    planEl.textContent=t('document.d08.planLine',{count:p.pageCount,
      pages:p.pages.slice(0,12).join(', '),
      more:p.pageCount>12?t('document.d08.morePart'):'',
      dpi:String(p.dpi),
      warnings:p.warnings.length?t('document.d08.warningsPart',{warnings:p.warnings.join(' ')}):''});
  }catch(e){planEl.textContent=e.message;}};
  const panel=planPanel(()=>{const p=plan();
      return pageImageExports({total:pdf.numPages,pages:p.pages,
        duplicatePages:p.duplicatePages,dedupe:dedupe.checked,
        scale:num(scale.value,NaN),format:fmt.value,
        qualityPct:num(quality.value,NaN),overCap:p.overCap},
      {fileName:file.name,generatedAt:new Date().toISOString()});},
    `${fileStem(file.name)}-page-images-plan`,st,t('document.d08.planLabel'));
  const showAll=()=>{showPlan();panel.show();};
  [pages,scale,quality].forEach(i=>i.addEventListener('input',showAll));
  fmt.addEventListener('change',showAll);
  dedupe.addEventListener('change',showAll);
  const prog=progressBar();let cancelled=false;
  const btn=el('button',{class:'btn primary'},t('document.d08.exportButton'));
  btn.onclick=busy(btn,st,async()=>{
    cancelled=false;
    const p0=plan(),idx=p0.pages;
    if(p0.overCap)throw new Error(t('document.d08.errOverCap'));
    const parts=[];let totalBytes=0;
    for(let i=0;i<idx.length;i++){
      if(cancelled){prog.done();st.warn(t('document.d08.exportCancelled'));return;}
      const p=idx[i],page=await pdf.getPage(p);
      const viewport=page.getViewport({scale:num(scale.value,2,0.5,4)});
      if(viewport.width*viewport.height>MAX_RENDER_PIXELS)
        throw new Error(t('document.d08.errPageTooLarge',{page:String(p),width:String(Math.round(viewport.width)),height:String(Math.round(viewport.height))}));
      const c=document.createElement('canvas');
      c.width=Math.floor(viewport.width);c.height=Math.floor(viewport.height);
      const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      await page.render({canvasContext:ctx,viewport}).promise;
      const blob=await new Promise(res=>c.toBlob(res,fmt.value,num(quality.value,92,1,100)/100));
      if(!blob||blob.type!==fmt.value)throw new Error(t('document.d08.errEncodePage',{page:String(p),format:fmt.value}));
      totalBytes+=blob.size;
      if(totalBytes>200*1024*1024)throw new Error(t('document.d08.errExportTooLarge'));
      parts.push({name:`${fileStem(file.name)}-page-${p}.${fmt.value==='image/png'?'png':'jpg'}`,
        data:new Uint8Array(await blob.arrayBuffer())});
      prog.set(i+1,idx.length);
    }
    prog.done();
    if(parts.length===1)downloadBlob(new Blob([parts[0].data],{type:fmt.value}),parts[0].name);
    else{const zip=await loadAnalysis(loadZip,out);
      if(!zip)return;
      downloadBlob(zip.createZipBlob(parts),`${fileStem(file.name)}-pages.zip`);}
    st.ok(t('document.d08.exportedStatus',{count:parts.length,scale:String(num(scale.value,2,0.5,4))}));
  });
  out.append(el('p',{},t('document.d08.fileLine',{name:file.name,count:pdf.numPages})),
   el('div',{class:'controls'},field(t('document.d08.pagesField'),pages,t('document.d08.pagesHint')),field(t('document.d08.renderScaleField'),scale),
    field(t('document.d08.formatField'),fmt),field(t('document.d08.qualityField'),quality),
    field(t('document.d08.dedupeField'),dedupe),btn,
    el('button',{class:'btn ghost',onclick:()=>{cancelled=true;}},t('document.common.cancel'))),
   planEl,panel.box,panel.downloads,prog.wrap);showAll();
  st.ok(t('document.common.pdfLoaded'));
}),
D09:(r,tool)=>{
  // Round 68 playground: D09 has its own picker (text into a
  // textarea), so it wires the session banner/auto-load itself. A
  // session PDF/image is blocked by the text accept gate, never
  // loaded into the textarea; editing the loaded text detaches it
  // from the session file, so Remove then keeps the user's edits.
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const bannerBox=el('div',{});
  const area=el('textarea',{rows:10,placeholder:t('document.d09.placeholder'),'aria-label':t('document.d09.aria')});
  let timer=null,textExports=null;
  let generation=0,currentFile=null,loading=false,inFlight=null;
  let blockedReason=null;
  const accept='.txt,.md,text/plain';
  const copy=documentSessionCopy(()=>({seeded:false,
    count:currentFile?1:0,blockedReason,accept}));
  const gateReason=file=>documentSessionGate(file,tool,
    {accept,allowEmpty:false,needsPair:false});
  const picker=filePicker({label:t('document.d09.chooseTextFile'),
    accept,limitMB:tool.limitMB,
    onFiles:files=>loadPicked(files)});
  function renderBanner(){
    const entry=sessionFiles.get('document');
    const isCurrent=!!entry&&!!currentFile
      &&isSameSessionFile(entry.file,currentFile);
    blockedReason=entry&&!isCurrent?gateReason(entry.file):null;
    const state=isCurrent?'current':blockedReason?'blocked':'available';
    const banner=sessionBanner({el,copy,entry,
      otherEntry:sessionFiles.others('document')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('document');
        if(e)void loadFile(e.file,true);},
      onSwitch:()=>picker.click(),
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;loading=false;inFlight=null;currentFile=null;
    clearTimeout(timer);area.value='';out.replaceChildren();
  }
  function removeSession(){
    const removed=sessionFiles.clear('document');
    if(!removed)return;
    const showing=(currentFile
        &&isSameSessionFile(removed.file,currentFile))
      ||(inFlight&&isSameSessionFile(removed.file,inFlight));
    generation++;loading=false;inFlight=null;
    if(showing)unloadTool();
    renderBanner();
    st.info(t('document.session.removed',{name:removed.name}));
  }
  async function loadFile(file,fromSession){
    const gen=++generation;loading=true;inFlight=file;renderBanner();
    try{
      if(fromSession)
        st.info(t('document.session.loading',{name:file.name}));
      const text=await file.text();
      if(gen!==generation)return;
      area.value=text;run();
      // Session set only after the file actually loaded here.
      sessionFiles.set('document',file);
      currentFile=file;loading=false;inFlight=null;renderBanner();
      st.ok(t('document.d09.loadedStatus',{name:file.name}));
    }catch(e){
      if(gen===generation){loading=false;inFlight=null;
        renderBanner();st.error(e.message);}
    }
  }
  function loadPicked(files){
    let file;
    try{[file]=validateFiles(files,{limitMB:tool.limitMB,accept});}
    catch(e){generation++;loading=false;inFlight=null;
      renderBanner();st.error(e.message);return;}
    return loadFile(file,false);
  }
  const report=()=>{
    const s=textStats(area.value);
    return {tool:'Finalora D09 Text Analysis',generatedAt:new Date().toISOString(),
      statistics:s,readability:readabilityStats(area.value),
      topWords:topWords(area.value),
      limitations:t('document.d09.limitations')};
  };
  const buildText=()=>textExports({statistics:textStats(area.value),
      readability:readabilityStats(area.value),
      topWords:topWords(area.value)},
    {generatedAt:new Date().toISOString()});
  const run=()=>{if(!textExports)return; // verdict/exports only once the real module loaded
    const rep=report(),s=rep.statistics;
    const a=buildText().analysis;
    out.replaceChildren(resultTable([[t('document.common.verdict'),a.verdict],
      ...a.reasons.map(x=>[t('document.common.note'),x]),
      [t('document.d09.characters'),s.characters.toLocaleString()],
      [t('document.d09.charactersNoSpaces'),s.charactersNoSpaces.toLocaleString()],[t('document.d09.words'),s.words.toLocaleString()],
      [t('document.d09.sentences'),s.sentences],[t('document.d09.paragraphs'),s.paragraphs],[t('document.d09.lines'),s.lines],
      [t('document.d09.avgWordLength'),t('document.d09.charsValue',{value:String(s.avgWordLength)})],
      [t('document.d09.readingTime'),t('document.d09.minutesValue',{value:String(s.readingMinutes)})],
      [t('document.d09.speakingTime'),t('document.d09.minutesValue',{value:String(s.speakingMinutes)})],
      ...(rep.readability?[
        [t('document.d09.readabilityEase'),t('document.d09.readabilityValue',{ease:String(rep.readability.readingEase),band:rep.readability.band})],
        [t('document.d09.gradeLevel'),String(rep.readability.gradeLevel)],
        [t('document.d09.wordsPerSentence'),String(rep.readability.wordsPerSentence)],
        [t('document.d09.syllablesPerWord'),String(rep.readability.syllablesPerWord)]]
        :[[t('document.d09.readability'),t('document.d09.readabilityNotEstimated')]])]),
      rep.topWords.length?el('div',{},el('h3',{},t('document.d09.mostFrequent')),
        dataTable([t('document.d09.wordHead'),t('document.d09.countHead')],rep.topWords.map(w=>[w.word,w.count])),
        el('p',{class:'hint'},t('document.d09.frequentHint'))):null,
      el('p',{class:'hint'},rep.limitations),
      el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>{downloadText(JSON.stringify(report(),null,2),
          'text-analysis.json','application/json');st.ok(t('document.d09.analysisJsonDownloaded'));}},
          t('document.d09.downloadAnalysisJson')),
        el('button',{class:'btn',onclick:()=>{
          const rep2=report(),s2=rep2.statistics;
          downloadText(['# Text analysis','',`Generated ${rep2.generatedAt}`,'',
            `- Words: ${s2.words}`,`- Sentences: ${s2.sentences}`,
            `- Characters: ${s2.characters}`,
            `- Reading time (≈200 wpm): ${s2.readingMinutes} min`,
            ...(rep2.readability?[`- Flesch Reading Ease (estimate): ${rep2.readability.readingEase} (${rep2.readability.band})`,
              `- Flesch-Kincaid grade (estimate): ${rep2.readability.gradeLevel}`]:[]),
            '','## Most frequent words','',
            ...rep2.topWords.map(w=>`- ${w.word}: ${w.count}`),
            '','## Limitations','',rep2.limitations,''].join('\n'),
            'text-analysis.md','text/markdown');
          st.ok(t('document.d09.markdownDownloaded'));}},
          t('document.d09.downloadMarkdown')),
        el('button',{class:'btn',onclick:()=>{
          downloadText(buildText().csv,'text-analysis.csv','text/csv');
          st.ok(t('document.d09.csvDownloaded'));}},
          t('document.d09.downloadCsv')),
        el('button',{class:'btn',onclick:()=>{
          downloadText(buildText().txt,'text-analysis.txt',
            'text/plain;charset=utf-8');
          st.ok(t('document.d09.textDownloaded'));}},
          t('document.d09.downloadText'))));};
  area.addEventListener('input',()=>{
    // Edited text is the user's own now, not the session file.
    if(currentFile){currentFile=null;renderBanner();}
    clearTimeout(timer);timer=setTimeout(run,150);});
  r.append(bannerBox,field(t('document.d09.textField'),area),
    picker,st.box,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('document.common.reset')));
  renderBanner();
  // Textarea renders at once; the records group (verdict/exports)
  // loads behind it with loading/failure/Retry in the output area.
  // Typing or loading a file meanwhile is kept and analysed on
  // arrival; a Reset/Remove meanwhile is not painted over.
  const recordsGen=generation;
  loadAnalysis(loadRecords,out).then(analysis=>{
    if(!analysis)return;
    textExports=analysis.textExports;
    if(generation===recordsGen||area.value)run();});
  watchToolMount(r,{
    onConnected:()=>{
      const entry=sessionFiles.get('document');
      if(entry&&!currentFile&&!gateReason(entry.file))
        void loadFile(entry.file,true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;inFlight=null;
      clearTimeout(timer);},
  });
},
D10:(r,tool)=>docTool(r,tool,async({files,out,st})=>{
  const analysis=await loadAnalysis(loadRecords,out);
  if(!analysis)return;
  const {docChecklistAnalysis,docChecklistExports}=analysis;
  let items=[t('document.d10.checkFinalVersion'),t('document.d10.checkFilenames'),
    t('document.d10.checkMetadata'),t('document.d10.checkFonts'),
    t('document.d10.checkPageCount'),t('document.d10.checkRegister'),t('document.d10.checkBackup')]
    .map(label=>({label,done:false}));
  const list=el('div',{}),progress=el('p',{class:'hint',role:'status'},'');
  const verdictBox=el('div',{});
  const custom=textInput('');
  const render=()=>{
    progress.textContent=t('document.d10.progress',{done:items.filter(i=>i.done).length,total:items.length});
    // Round 21 pass 20: live verdict with reasons (counts the user's
    // own ticks; documents themselves are not verified here).
    const a=docChecklistAnalysis({files,items});
    verdictBox.replaceChildren(resultTable([[t('document.common.verdict'),a.verdict],
      ...a.reasons.map(x=>[t('document.common.note'),x])]));
    const focusKey=captureFocus(list);
    list.replaceChildren(el('fieldset',{},el('legend',{},t('document.d10.preDeliveryChecks')),
      items.map((item,i)=>{
        const box=el('input',{type:'checkbox',checked:item.done||undefined});
        box.type='checkbox';box.checked=item.done;
        box.onchange=()=>{item.done=box.checked;render();};
        return el('div',{class:'check-row'},
          el('label',{},box,item.label),
          el('button',{class:'btn small ghost','aria-label':t('document.common.removeAria',{name:item.label}),
            onclick:()=>{items.splice(i,1);render();}},t('document.common.remove')));
      })));
    restoreFocus(list,focusKey);
  };
  render();
  const exportAs=format=>()=>{
    if(!items.length){st.error(t('document.d10.errChecklistEmpty'));return;}
    const exp=documentChecklistExport({files,items});
    if(format==='txt')downloadText(exp.text,'document-checklist.txt');
    else if(format==='md')downloadText(exp.markdown,'document-checklist.md');
    else downloadText(JSON.stringify(exp.json,null,2),
      'document-checklist.json','application/json');
    st.ok(t('document.d10.checklistExported',{complete:exp.json.complete,total:exp.json.total}));
  };
  out.append(dataTable([t('document.common.file'),t('document.common.size'),t('document.common.type')],files.map(f=>[f.name,formatBytes(f.size),f.type||t('document.common.unknown')])),
    list,progress,verdictBox,
    el('div',{class:'controls'},field(t('document.d10.addCustomField'),custom),
      el('button',{class:'btn',onclick:()=>{
        const label=custom.value.trim();
        if(!label)return;
        if(items.some(i=>i.label.toLowerCase()===label.toLowerCase())){
          st.warn(t('document.d10.alreadyOnList'));return;}
        items.push({label,done:false});custom.value='';render();}},t('document.d10.add')),
      el('button',{class:'btn primary',onclick:exportAs('txt')},t('document.d10.exportTxt')),
      el('button',{class:'btn',onclick:exportAs('md')},t('document.d10.exportMd')),
      el('button',{class:'btn',onclick:exportAs('json')},t('document.d10.exportJson')),
      el('button',{class:'btn',onclick:()=>{
        if(!items.length){st.error(t('document.d10.errChecklistEmpty'));return;}
        downloadText(docChecklistExports({files,items},
          {generatedAt:new Date().toISOString()}).csv,
          'document-checklist.csv','text/csv');
        st.ok(t('document.d10.checklistCsvDownloaded'));}},t('document.d10.exportCsv'))));
  st.ok(t('document.d10.listedStatus',{count:files.length}));
},{accept:'*/*',multiple:true,label:t('document.d10.chooseDocuments'),allowEmpty:true}),
D11:(r,tool)=>docTool(r,tool,async({files,out,st})=>{
  const analysis=await loadAnalysis(loadRecordsHash,out);
  if(!analysis)return;
  const {documentInventoryExports,sha256Hex}=analysis;
  // Round 39: real byte progress + working Cancel (AbortSignal into
  // the streaming hash, checked between 1 MiB chunks). The button
  // is enabled only while hashing runs and disables itself when
  // pressed; a cancelled inventory produces no table or export.
  const prog=progressBar();
  const controller=new AbortController();
  const cancelBtn=el('button',{class:'btn ghost',
    onclick:()=>controller.abort()},
    t('document.common.cancel'));
  out.append(el('div',{class:'controls'},cancelBtn),prog.wrap);
  const rows=[];
  const totalBytes=files.reduce((s,f)=>s+f.size,0);let doneBytes=0;
  try{
    for(const f of files){
      rows.push({name:f.name,size:f.size,type:f.type||t('document.common.unknown'),
        modified:new Date(f.lastModified).toISOString(),
        sha256:await sha256Hex(f,{signal:controller.signal,
          onProgress:d=>prog.set(doneBytes+d,totalBytes||1)})});
      doneBytes+=f.size;prog.set(doneBytes,totalBytes||1);
    }
  }catch(e){
    if(e?.code==='cancelled'||e?.name==='AbortError'){
      st.warn(t('document.d11.hashingCancelled'));return;}
    throw e;
  }finally{prog.done();
    const hadFocus=document.activeElement===cancelBtn;
    cancelBtn.disabled=true;
    if(hadFocus)st.box.focus({preventScroll:true});}
  const sum=summarizeInventory(rows);
  out.append(resultTable([[t('document.d11.filesLabel'),sum.fileCount],
      [t('document.d11.totalSize'),formatBytes(sum.totalBytes)],
      [t('document.d11.duplicateGroups'),sum.duplicateGroups.length]]),
    dataTable([t('document.common.file'),t('document.common.size'),t('document.common.type'),t('document.d11.shaHead')],
      rows.map(x=>[x.name,formatBytes(x.size),x.type,t('document.d11.shaValue',{prefix:x.sha256.slice(0,16)})])),
    el('h3',{},t('document.d11.byExtension')),
    dataTable([t('document.d11.extensionHead'),t('document.d11.filesLabel'),t('document.common.size')],
      sum.byExtension.map(e=>[e.extension,e.count,formatBytes(e.bytes)])),
    sum.duplicateGroups.length
      ?el('p',{role:'status',class:'status warn'},
        t('document.d11.duplicatesWarn',{groups:sum.duplicateGroups.map(g=>g.names.join(' = ')).join('; ')}))
      :el('p',{role:'status',class:'status ok'},t('document.d11.noDuplicates')),
    (()=>{if(!rows.length)return el('p',{class:'hint'},
        t('document.d11.chooseToInventory'));
      const panel=planPanel(()=>documentInventoryExports(rows,
        {generatedAt:new Date().toISOString()}),
        'document-inventory',st,t('document.d11.planLabel'));
      panel.show();
      return el('div',{},panel.box,panel.downloads);})());
  st.ok(t('document.d11.inventoriedStatus',{count:rows.length}));
},{accept:'*/*',multiple:true,label:t('document.d11.chooseFiles'),allowEmpty:true}),
D12:(r,tool)=>docTool(r,tool,async({files:[file],out,st})=>{
  const analysis=await loadAnalysis(loadInspectHash,out);
  if(!analysis)return;
  const {documentReportExports,sha256Hex}=analysis;
  let detail={};
  if(await looksLikePdf(file)){
    const doc=await loadPdf(file);
    const pages=doc.getPageCount();
    const first=pages?doc.getPage(0).getSize():null;
    detail={pages,title:doc.getTitle()||null,author:doc.getAuthor()||null,
      subject:doc.getSubject()||null,keywords:doc.getKeywords()||null,
      creator:doc.getCreator()||null,producer:doc.getProducer()||null,
      created:doc.getCreationDate()?.toISOString()||null,
      modified:doc.getModificationDate()?.toISOString()||null,
      firstPagePoints:first?{width:Math.round(first.width),height:Math.round(first.height)}:null};
  }else{
    if(file.size>10*1024*1024)throw new Error(t('document.d12.errTextTooLarge'));
    detail={textStatistics:textStats(await file.text())};
  }
  const report={tool:'Finalora D12 Document Technical Report',generatedAt:new Date().toISOString(),
    file:{name:file.name,type:file.type,sizeBytes:file.size,sha256:await sha256Hex(file)},...detail,
    limitations:t('document.d12.limitations')};
  // Verdict/exports from the parsed facts above (sizeBytes feeds the
  // bytes-per-page figure); the full JSON keeps every existing field —
  // SHA-256 included — and gains the analysis, Markdown/CSV come from
  // the export builder with the file facts merged back in below.
  const reportExports=documentReportExports({...detail,sizeBytes:file.size},
    {fileName:file.name,generatedAt:report.generatedAt});
  const a=reportExports.analysis;
  report.analysis=a;
  const verdictClass=a.verdict.startsWith('Passed')?'ok'
    :a.verdict.startsWith('Failed')?'error':'warn';
  const orDash=x=>x===null||x===undefined||x===''?'—':x;
  const facts=detail.pages!==undefined
    ?[`- Pages: ${detail.pages}`,
      `- Title: ${detail.title||'—'}`,`- Author: ${detail.author||'—'}`,
      `- Subject: ${detail.subject||'—'}`,
      `- Keywords: ${detail.keywords||'—'}`,
      `- Creator: ${detail.creator||'—'}`,
      `- Producer: ${detail.producer||'—'}`,
      `- Created: ${detail.created||'—'}`,
      `- Modified: ${detail.modified||'—'}`,
      ...(detail.firstPagePoints
        ?[`- First page: ${detail.firstPagePoints.width} × ${detail.firstPagePoints.height} pt`]:[])]
    :[`- Words: ${detail.textStatistics.words}`,
      `- Characters: ${detail.textStatistics.characters}`,
      `- Characters (no spaces): ${detail.textStatistics.charactersNoSpaces}`,
      `- Sentences: ${detail.textStatistics.sentences}`,
      `- Paragraphs: ${detail.textStatistics.paragraphs}`,
      `- Lines: ${detail.textStatistics.lines}`,
      `- Reading time (200 wpm): ${detail.textStatistics.readingMinutes} min`,
      `- Speaking time (150 wpm): ${detail.textStatistics.speakingMinutes} min`,
      `- Average word length: ${detail.textStatistics.avgWordLength}`];
  const fileFacts=['## File facts','',
    `- Size: ${formatBytes(file.size)} (${file.size} bytes)`,
    `- SHA-256: \`${report.file.sha256}\``, ...facts,''].join('\n');
  const mdBase=reportExports.markdown;
  const cut=mdBase.indexOf('\n## Limitations');
  const md=cut>=0?mdBase.slice(0,cut)+'\n\n'+fileFacts+'\n'+mdBase.slice(cut+1)
    :mdBase+'\n'+fileFacts;
  const rows=detail.pages!==undefined
    ?[[t('document.common.file'),file.name],[t('document.common.size'),t('document.d12.sizeValue',{size:formatBytes(file.size),bytes:String(file.size)})],
      [t('document.d12.shaLabel'),report.file.sha256],[t('document.common.pages'),detail.pages],
      [t('document.common.firstPageSize'),a.pageSize
        ?t('document.d12.firstPageValue',{named:a.pageSize.namedSize,widthMm:String(a.pageSize.widthMm),heightMm:String(a.pageSize.heightMm),widthPt:String(a.pageSize.widthPt),heightPt:String(a.pageSize.heightPt),orientation:a.pageSize.orientation})
        :t('document.d12.noFirstPage')],
      [t('document.common.metadataCompleteness'),a.metadataCompletenessPct===null?'—'
        :t('document.d12.completenessValue',{pct:String(a.metadataCompletenessPct),present:a.metadataPresent.join(', ')||t('document.d12.noneLower'),missing:a.metadataMissing.join(', ')||t('document.d12.noneLower')})],
      [t('document.d12.bytesPerPage'),a.bytesPerPage===null?'—'
        :t('document.d12.sizeValue',{size:formatBytes(a.bytesPerPage),bytes:String(a.bytesPerPage)})],
      [t('document.common.title'),orDash(detail.title)],[t('document.common.author'),orDash(detail.author)],
      [t('document.common.subject'),orDash(detail.subject)],[t('document.common.keywords'),orDash(detail.keywords)],
      [t('document.common.creator'),orDash(detail.creator)],[t('document.common.producer'),orDash(detail.producer)],
      [t('document.common.created'),orDash(detail.created)],[t('document.common.modified'),orDash(detail.modified)]]
    :[[t('document.common.file'),file.name],[t('document.common.size'),t('document.d12.sizeValue',{size:formatBytes(file.size),bytes:String(file.size)})],
      [t('document.d12.shaLabel'),report.file.sha256],
      [t('document.d09.words'),detail.textStatistics.words],
      [t('document.d09.characters'),detail.textStatistics.characters],
      [t('document.d09.charactersNoSpaces'),detail.textStatistics.charactersNoSpaces],
      [t('document.d09.sentences'),detail.textStatistics.sentences],
      [t('document.d09.paragraphs'),detail.textStatistics.paragraphs],
      [t('document.d09.lines'),detail.textStatistics.lines],
      [t('document.d12.readingTime'),t('document.d09.minutesValue',{value:String(detail.textStatistics.readingMinutes)})],
      [t('document.d12.speakingTime'),t('document.d09.minutesValue',{value:String(detail.textStatistics.speakingMinutes)})],
      [t('document.d09.avgWordLength'),detail.textStatistics.avgWordLength]];
  out.append(
    el('p',{role:'status',class:'status '+verdictClass},t('document.common.verdictLine',{verdict:a.verdict})),
    ...(a.reasons.length?[el('ul',{'aria-label':t('document.d12.verdictReasonsAria')},
      a.reasons.map(r=>el('li',{},r)))]:[]),
    resultTable(rows,t('document.d12.reportCaption')),
    el('p',{class:'hint'},report.limitations+
      (a.isPdf?t('document.d12.firstPageOnlyPart'):'')),
    el('details',{},el('summary',{},t('document.d12.fullReportJson')),
      el('pre',{class:'text-preview'},JSON.stringify(report,null,2))),
    el('div',{class:'controls'},
    el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),
      `${fileStem(file.name)}-document-report.json`,'application/json');st.ok(t('document.d12.fullJsonDownloaded'));}},
      t('document.d12.downloadFullJson')),
    el('button',{class:'btn',onclick:()=>{downloadText(md,
      `${fileStem(file.name)}-document-report.md`,'text/markdown');st.ok(t('document.d12.markdownDownloaded'));}},
      t('document.d12.downloadMarkdown')),
    el('button',{class:'btn',onclick:()=>{downloadText(reportExports.csv,
      `${fileStem(file.name)}-document-report.csv`,'text/csv');st.ok(t('document.d12.csvDownloaded'));}},
      t('document.d12.downloadCsv')),
    el('button',{class:'btn',onclick:()=>{downloadText(
      reportExports.txt+'\n'+fileFacts.replace(/^## /m,'')+'\n',
      `${fileStem(file.name)}-document-report.txt`,'text/plain;charset=utf-8');st.ok(t('document.d12.txtDownloaded'));}},
      t('document.d12.downloadTxt'))));
  st.ok(t('document.d12.reportReady'));
},{accept:'application/pdf,.pdf,.txt,.md',label:t('document.d12.choosePdfOrText')}),
};
