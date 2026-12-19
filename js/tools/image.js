import {el,filePicker,statusBox,progressBar,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,formatBytes} from '../ui.js';
import {aspectRatio,num,fileStem} from '../lib/text.js';
import {createLazyLoader} from '../lib/load-module.js';
import {formatLimitMB} from '../lib/format.js';
import {sessionFiles,checkSessionFile,isSameSessionFile,
  sessionBanner,watchToolMount} from '../lib/session-file.js';
import {t} from '../lib/i18n.js';
// Lazy Image Studio catalogue: registers image.* messages on import.
// Only this studio module imports it, so it stays off the homepage graph.
import '../lib/i18n-image.js';
// Round 28: verdict/report builders (~54 KB raw) and image-math load
// only when a file is picked in a tool that needs them, split by tool
// group, instead of shipping with every Image Studio open. Successful
// loads are cached; failures are not, so the Retry in loadAnalysis
// genuinely retries (same pattern as the V10 modules in video.js).
const loadEncode=createLazyLoader(()=>import('../lib/image-analysis-encode.js'));
const loadGeometry=createLazyLoader(()=>import('../lib/image-analysis-geometry.js'));
const loadInspect=createLazyLoader(()=>import('../lib/image-analysis-inspect.js'));
const loadCompose=createLazyLoader(()=>import('../lib/image-analysis-compose.js'));
const loadImageMath=createLazyLoader(()=>import('../lib/image-math.js'));
const mergeLoaders=(a,b)=>createLazyLoader(async()=>{
  const [x,y]=await Promise.all([a(),b()]);return {...x,...y};});
const loadEncodeMath=mergeLoaders(loadEncode,loadImageMath);
const loadInspectMath=mergeLoaders(loadInspect,loadImageMath);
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
// Batch engine (~61 KB raw plus its transitive graph) loads only when a
// batch job actually starts, not when any Image Studio tool opens.
// Successful load is cached; a failed load is not, so retrying works.
const loadBatch=createLazyLoader(()=>import('../lib/batch.js'));
// ZIP writer + Passport opt-records load only on the clicks that need
// them (I05 download / explicit record save), keeping the Image Studio
// lazy extra inside budget after the i18n catalogue landed (Round 21).
const loadZip=createLazyLoader(()=>import('../lib/zip.js'));
const loadOptRecords=createLazyLoader(()=>import('../lib/opt-records.js'));

const MAX_PIXELS=100*1024*1024;      // decode guard (bitmap already allocated, canvas copies are what we control)
const MAX_CANVAS_PIXELS=64*1024*1024;
const MAX_BATCH_BYTES=200*1024*1024;
// Round 36 JPEG XL verification: pure claim/signature/verdict helpers
// live in lazy lib/image-math.js. They are consulted only for files
// claiming .jxl/image/jxl (success note) or after a decode failure
// (so a real JPEG XL renamed to .png still gets the honest
// unsupported message) — normal picks never load the module for this.
// Returns null when classification itself is impossible (module or
// byte read failed); callers then keep the generic behaviour and
// claim nothing about JPEG XL.
async function classifyJxl(file,decoded){
  try{
    if(typeof file?.slice!=='function')return null;
    const {sniffJxlSignature,jxlVerdict}=await loadImageMath();
    const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
    return jxlVerdict({file,signature:sniffJxlSignature(head),decoded});
  }catch{return null;}
}
const claimsJxl=file=>/\.jxl$/i.test(file?.name||'')
  ||String(file?.type||'').toLowerCase()==='image/jxl';
async function loadImage(file){
  try{return await decodeImage(file);}
  catch(e){
    // A timeout is the truth about this attempt; do not re-label it
    // as a format-support verdict via the JPEG XL classifier.
    if(e?.code==='decode-timeout')throw e;
    const verdict=await classifyJxl(file,false);
    if(verdict?.status==='unsupported')
      throw new Error(t('image.common.jxlUnsupported',
        {name:file.name}));
    if(verdict?.status==='signature-mismatch')
      throw new Error(t('image.common.jxlSignatureMismatchFailed',
        {name:file.name}));
    throw e;
  }
}
// Decode bound (Round 38): a hung/hostile decode must not wedge the
// tool forever, but legit large files (50 MB limit, 100 MP guard) on
// a slow phone can take tens of seconds. Generous size-scaled budget
// shared by both decode paths: 30 s base + 1 s per 512 KiB, capped
// at 120 s (a 50 MB file gets the cap). Retry is just re-picking.
export function imageDecodeTimeoutMs(size){
  const bytes=Number.isFinite(size)&&size>0?size:0;
  return Math.min(120000,30000+Math.ceil(bytes/(512*1024))*1000);
}
// Race a decode promise against the remaining budget. On timeout the
// late result is disposed via onLate (bitmap close / URL revoke) so
// nothing leaks; the rejection is a coded, catalogued error.
export function raceDecodeTimeout(promise,ms,makeError,{onLate,onTimeout}={}){
  let timer,timedOut=false;
  const bound=new Promise((_,reject)=>{
    timer=setTimeout(()=>{timedOut=true;
      try{onTimeout?.();}catch{/* release is best-effort */}
      reject(makeError());},Math.max(0,ms));});
  return Promise.race([promise,bound]).finally(()=>clearTimeout(timer))
    .catch(e=>{
      if(timedOut)Promise.resolve(promise).then(
        v=>{try{onLate?.(v);}catch{/* already released */}},()=>{});
      throw e;});
}
async function decodeImage(file){
  const budgetMs=imageDecodeTimeoutMs(file?.size);
  const deadline=Date.now()+budgetMs;
  const timeoutError=()=>Object.assign(
    new Error(t('storage.imageDecodeTimeout',
      {name:file.name,seconds:String(Math.round(budgetMs/1000))})),
    {code:'decode-timeout'});
  try{
    const bmp=await raceDecodeTimeout(createImageBitmap(file),
      deadline-Date.now(),timeoutError,
      {onLate:late=>{try{late?.close();}catch{/* already closed */}}});
    if(!bmp.width||!bmp.height){bmp.close();throw new Error('empty');}
    // Idempotent dispose: replace/reset/teardown paths may race, and a
    // second close()/revoke must be a no-op, not an error or a surprise.
    let disposed=false;
    return {source:bmp,w:bmp.width,h:bmp.height,
      dispose:()=>{if(disposed)return;disposed=true;try{bmp.close();}catch{/* already closed */}}};
  }catch(e){
    // Timed out: the <img> path would likely hang on the same file
    // and double the wait, so report the timeout instead.
    if(e?.code==='decode-timeout')throw e;
    let releaseImg=null;
    return raceDecodeTimeout(new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file),img=new Image();
      let disposed=false;
      const dispose=()=>{if(disposed)return;disposed=true;
        img.onload=img.onerror=null;URL.revokeObjectURL(url);
        img.removeAttribute('src');};
      releaseImg=dispose;
      img.onload=()=>{
        if(!img.naturalWidth||!img.naturalHeight){dispose();
          return reject(new Error(t('image.common.errNoDimensions',{name:file.name})));}
        resolve({source:img,w:img.naturalWidth,h:img.naturalHeight,dispose});
      };
      img.onerror=()=>{dispose();
        reject(new Error(t('image.common.errDecode',{name:file.name})));};
      img.src=url;
    }),deadline-Date.now(),timeoutError,
      // At timeout, revoke the object URL and detach handlers/src
      // immediately (also cancels the pending load in most browsers);
      // onLate covers a success that raced the timer. Dispose is
      // idempotent, so the two paths cannot double-release.
      {onTimeout:()=>releaseImg?.(),
       onLate:late=>{try{late?.dispose();}catch{/* already released */}}});
  }
}
function drawTo(source,w,h,bg){
  w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));
  if(w*h>MAX_CANVAS_PIXELS)
    throw new Error(t('image.common.errOutputTooLarge',{width:String(w),height:String(h)}));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);}
  x.imageSmoothingQuality='high';
  x.drawImage(source,0,0,c.width,c.height);return c;
}
// Some browsers silently encode PNG when WebP is requested but unsupported —
// never hand back a mislabelled file.
const toBlob=(c,type,q)=>new Promise((res,rej)=>c.toBlob(b=>{
  if(!b)return rej(new Error(t('image.common.errEncodingFailed')));
  if(b.type!==type)return rej(new Error(t('image.common.errCannotEncode',
    {type,produced:b.type||t('image.common.anotherFormat')})));
  res(b);
},type,q));
// Built per render (not module load) so format labels follow the locale.
const fmtOptions=()=>[['image/jpeg',t('image.common.formatJpeg')],
  ['image/png',t('image.common.formatPng')],
  ['image/webp',t('image.common.formatWebp')]];
const extFor=t=>({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[t];
const qualityOf=input=>num(input.value,85,1,100)/100;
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
      body.replaceChildren(resultTable([[t('image.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('image.common.note'),x])]));
      if(a.verdict!==lastVerdict){lastVerdict=a.verdict;
        live.textContent=`${label}: ${a.verdict}`;}
    }catch(e){lastVerdict=null;
      if(e.message!==lastError){lastError=e.message;
        body.replaceChildren(
          el('p',{role:'status',class:'status error'},e.message));}}};
  const dl=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${stem}.${ext}`,mime);
      st.ok(t('image.common.planDownloaded',
        {label,format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('image.common.planDownloadButton',
      {label:label.toLowerCase(),format:ext.toUpperCase()}));
  const downloads=el('div',{class:'controls'},
    dl(()=>build().json,'json','application/json'),
    dl(()=>build().csv,'csv','text/csv'),
    dl(()=>build().markdown,'md','text/markdown'),
    dl(()=>build().txt,'txt','text/plain;charset=utf-8'));
  return {box,show,downloads};
}
// Round 68 unified playground (audio/video pattern, Round 67): one
// in-memory session file shared across Image Studio tools. The accept
// gate for session loads matches the picker accept exactly (.jxl
// listed explicitly: browsers without JPEG XL decode may report no
// image type for it, and image/* alone would grey it out before the
// honest unsupported message can be shown). Manual picks keep their
// established validation (size, then decode); a decodable file whose
// type/extension fails this gate is refused honestly in the next
// tool (blockedType banner), never silently dropped from the session.
// Session banner copy, resolved here so every catalogue key is a
// literal t() call in this file (orphan/placeholder scans). `seed`
// copy is for I11, which truly needs two images: the session file is
// offered as a starting image, never auto-loaded into a dead end.
const IMAGE_SESSION_ACCEPT='image/*,.jxl';
function imageSessionCopy({seed=false,blockedType=false}={}){
  return {
    loaded:(name,size)=>seed
      ?t('image.session.loadedSeed',{name,size:formatBytes(size)})
      :t('image.session.loaded',{name,size:formatBytes(size)}),
    available:(name,size)=>seed
      ?t('image.session.availableSeed',{name,size:formatBytes(size)})
      :t('image.session.available',{name,size:formatBytes(size)}),
    blocked:(name,size,limit)=>blockedType
      ?t('image.session.blockedType',{name,size:formatBytes(size)})
      :t('image.session.blockedTooLarge',
        {name,size:formatBytes(size),limit}),
    otherStudio:(name,size)=>t('image.session.otherStudio',
      {name,size:formatBytes(size)}),
    get privacy(){return t('image.session.privacy');},
    get use(){return seed?t('image.session.useSeed')
      :t('image.session.use');},
    get switch(){return t('image.session.switch');},
    get remove(){return t('image.session.remove');},
    get hint(){return t('image.session.hint');},
  };
}
function imageTool(root,tool,build,{multiple=false,seedOnly=false}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const bannerBox=el('div',{});
  let disposers=[],generation=0;
  const dispose=()=>{disposers.forEach(d=>{try{d();}catch{}});disposers=[];};
  // Tools that acquire extra bitmaps/object URLs while building (I13's
  // logo) register their release here so replace/reset/teardown frees
  // them too, not just the main loaded images.
  const registerDisposer=fn=>{if(typeof fn==='function')disposers.push(fn);};
  // `currentFiles` are the files built in THIS tool; the session entry
  // is the single file shared across Image Studio. Reset unloads this
  // tool only (banner then offers the session file again); removing
  // from the session unloads this tool only if it shows that file. A
  // failed pick/decode never replaces the session file, so a bad
  // switch cannot poison other tools. `switching` marks a pick made
  // via the banner Switch button: in the seed-only tool (I11) a plain
  // single pick beside a seeded starting image merges as the second
  // image, while a Switch pick replaces the starting image.
  let currentFiles=[],loading=false,blockedReason=null,switching=false;
  const picker=filePicker({label:multiple?t('image.common.chooseImages')
      :t('image.common.chooseImage'),accept:IMAGE_SESSION_ACCEPT,multiple,
    limitMB:tool.limitMB,onFiles:files=>loadPicked(files)});
  function renderBanner(){
    const entry=sessionFiles.get('image');
    const state=blockedReason&&entry?'blocked'
      :entry&&currentFiles.some(f=>isSameSessionFile(entry.file,f))
        ?'current':'available';
    const banner=sessionBanner({el,
      copy:imageSessionCopy({seed:seedOnly,
        blockedType:blockedReason==='type-mismatch'}),
      entry,otherEntry:sessionFiles.others('image')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('image');
        if(e)void loadFiles([e.file],true);},
      // Switch = open the same picker (choose or drop a replacement);
      // the session file is replaced only after the new file decodes.
      onSwitch:()=>{switching=true;picker.click();},
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;loading=false;currentFiles=[];blockedReason=null;
    switching=false;dispose();out.replaceChildren();
  }
  function removeSession(){
    const removed=sessionFiles.clear('image');
    if(!removed)return;
    // Cancel any in-flight load: it must not re-store the file the
    // user just removed (or become the new session file unseen).
    generation++;loading=false;blockedReason=null;switching=false;
    // Removing a file this tool is showing unloads the tool too; a
    // different build here (e.g. a multi-file pick that never became
    // the session file) stays.
    if(currentFiles.some(f=>isSameSessionFile(removed.file,f)))
      unloadTool();
    renderBanner();
    st.info(t('image.session.removed',{name:removed.name}));
  }
  async function loadFiles(files,fromSession){
    const gen=++generation;loading=true;blockedReason=null;renderBanner();
    const loaded=[];
    try{
      let list;
      if(fromSession){
        // Per-tool limit + accept gate, exactly as this tool's picker:
        // a session file over this tool's cap (I05/I14: 25 MB vs
        // 50 MB elsewhere) or of a type this tool cannot open is
        // refused honestly and stays in the session for other tools
        // (blocked banner), never evicted.
        const [file]=files;
        const check=checkSessionFile(file,{limitMB:tool.limitMB,
          accept:IMAGE_SESSION_ACCEPT});
        if(!check.ok){
          if(check.reason==='too-large'||check.reason==='type-mismatch'){
            blockedReason=check.reason;
            throw new Error(check.reason==='too-large'
              ?t('image.session.blockedTooLarge',{name:file.name,
                size:formatBytes(file.size),
                limit:formatLimitMB(tool.limitMB)})
              :t('image.session.blockedType',{name:file.name,
                size:formatBytes(file.size)}));
          }
          validateFiles(files,{limitMB:tool.limitMB}); // throws its message
        }
        list=[file];
      }else list=validateFiles(files,{limitMB:tool.limitMB});
      st.info(fromSession
        ?t('image.session.loading',{name:list[0].name})
        :t('image.common.decoding'));
      for(const f of list){
        const im=await loadImage(f);
        if(im.w*im.h>MAX_PIXELS){im.dispose();
          throw new Error(t('image.common.errOverGuard',{name:f.name,
            width:String(im.w),height:String(im.h),
            mp:String(Math.round(im.w*im.h/1e6))}));}
        loaded.push({file:f,...im});
      }
      if(gen!==generation){loaded.forEach(i=>i.dispose());return;}
      // Only files that validated AND decoded become the session
      // file, and only a single-file load sets it: the session holds
      // one file, so a multi-file pick (or I11's seeded pair) leaves
      // the existing session file untouched rather than silently
      // promoting the first pick. I05/I14 work with one image, so a
      // single pick there seeds the session like any single tool.
      if(list.length===1)sessionFiles.set('image',list[0]);
      currentFiles=[...list];loading=false;
      // A multi-file build that does not include the session file
      // must not resurrect a plain "Use" offer for a session file
      // this tool already cannot open (over its cap / wrong type):
      // keep the blocked banner until Switch/Remove/Reset.
      if(list.length>1){
        const entry=sessionFiles.get('image');
        if(entry&&!currentFiles.some(
            f=>isSameSessionFile(entry.file,f))){
          const check=checkSessionFile(entry.file,
            {limitMB:tool.limitMB,accept:IMAGE_SESSION_ACCEPT});
          if(!check.ok&&(check.reason==='too-large'
              ||check.reason==='type-mismatch'))
            blockedReason=check.reason;
        }
      }
      dispose();disposers=loaded.map(i=>i.dispose);
      const container=el('div',{});
      out.replaceChildren(container);
      renderBanner();
      st.ok(t('image.common.loadedStatus',{count:list.length}));
      // Round 36: a file claiming JPEG XL that decoded gets a
      // signature-verified decode-only note (or an honest mismatch
      // warning for a renamed file) above the tool output.
      for(const im of loaded){
        if(!claimsJxl(im.file))continue;
        const verdict=await classifyJxl(im.file,true);
        if(gen!==generation)return; // superseded; new pick owns UI
        if(verdict?.status==='decoded')
          container.append(el('p',{role:'status',
            class:'status ok'},t('image.common.jxlDecodedNote')));
        else if(verdict?.status==='signature-mismatch')
          container.append(el('p',{role:'status',
            class:'status warn'},
            t('image.common.jxlSignatureMismatch',
              {name:im.file.name})));
      }
      // Awaited (Round 28): handlers lazy-load their analysis group
      // first, so a build failure must still land in the catch below
      // as a status error, not an unhandled rejection.
      await build({loaded,out:container,st,registerDisposer});
    }catch(e){
      // A failure part-way through a multi-file pick must release the
      // bitmaps/object URLs already decoded, not leak them. The
      // previous build and the session file stay untouched.
      loaded.forEach(i=>{try{i.dispose();}catch{/* already released */}});
      if(gen===generation){loading=false;renderBanner();st.error(e.message);}
    }
  }
  function loadPicked(files){
    const wasSwitching=switching;switching=false;
    // Seed-only tool with a starting image loaded: one more plain
    // pick is the second image to compare, not a replacement.
    if(seedOnly&&!wasSwitching&&currentFiles.length===1
        &&files?.length===1
        &&!isSameSessionFile(files[0],currentFiles[0]))
      return loadFiles([currentFiles[0],files[0]],false);
    return loadFiles(files,false);
  }
  root.append(bannerBox,picker,st.box,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('image.common.reset')));
  renderBanner();
  // Auto-load the session file once the mount is actually in the
  // document (the router renders detached, then swaps) — except in
  // the seed-only tool, where the banner honestly offers it as a
  // starting image instead. Teardown: navigating away removes this
  // mount with no router callback, which would strand decoded
  // bitmaps and object URLs until page unload; dispose then. The
  // session File itself is not disposed — it is the shared copy the
  // next Image Studio tool auto-loads.
  watchToolMount(root,{
    onConnected:()=>{
      const entry=sessionFiles.get('image');
      if(entry&&!seedOnly&&!currentFiles.length)
        void loadFiles([entry.file],true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;dispose();},
  });
}
const previewOf=(c,label)=>{c.className='media-preview';c.setAttribute('role','img');c.setAttribute('aria-label',label||t('image.common.previewAria'));return c;};
const thumb=(im,max=720)=>previewOf(drawTo(im.source,Math.min(max,im.w),Math.min(max,im.w)*im.h/im.w));
// Explicit Passport hand-off: after a measured encode, offer (never
// auto-save) a button that stores the measured optimization record(s)
// in this browser for later import in the Publishing Passport.
function showOptRecordSave(box,inputs,st){
  const label=inputs.length===1
    ?t('image.common.optSaveOne')
    :t('image.common.optSaveMany',{count:inputs.length});
  const btn=el('button',{class:'btn'},label);
  btn.onclick=async()=>{
    let makeOptRecord,addOptRecords;
    try{({makeOptRecord,addOptRecords}=await loadOptRecords());}
    catch{st.error(t('image.common.optLoadFailed'));return;}
    const records=inputs.map(makeOptRecord).filter(Boolean);
    const skipped=inputs.length-records.length;
    if(!records.length){
      st.error(t('image.common.optSaveNone'));return;
    }
    const res=addOptRecords(records);
    if(!res.ok){
      // Storage failure is reported, never dressed up as a save; the
      // button stays enabled so the user can retry.
      st.error(t('image.common.optSaveFailed',{error:res.error}));return;
    }
    const hadFocus=document.activeElement===btn;
    btn.disabled=true;btn.textContent=t('image.common.optSavedButton');
    if(hadFocus)st.box.focus({preventScroll:true});
    st[skipped?'warn':'ok'](t('image.common.optSavedStatus',
      {count:res.added,skipped:skipped
        ?t('image.common.optSkipped',{count:skipped}):''}));
  };
  box.replaceChildren(el('div',{class:'controls'},btn),
    el('p',{class:'hint'},t('image.common.optHint')));
}
function encodeControls({file,source,w,h},st,{defaultFmt='image/jpeg',suffix='finalora',optRecordTool=null}={}){
  const fmt=selectInput(fmtOptions(),defaultFmt),q=numInput(85,{min:1,max:100});
  const btn=el('button',{class:'btn primary'},t('image.common.encodeButton'));
  const optBox=el('div',{});
  btn.onclick=busy(btn,st,async()=>{
    const c=drawTo(source,w,h,fmt.value==='image/jpeg'?'#ffffff':null);
    const blob=await toBlob(c,fmt.value,qualityOf(q));
    const outputName=`${fileStem(file.name)}-${suffix}.${extFor(fmt.value)}`;
    downloadBlob(blob,outputName);
    const delta=file.size?Math.round((1-blob.size/file.size)*100):0;
    st.ok(t('image.common.exportedStatus',{size:formatBytes(blob.size),
      original:formatBytes(file.size),delta:delta>0
        ?t('image.common.exportedSmaller',{pct:String(delta)})
        :delta<0?t('image.common.exportedLarger',{pct:String(-delta)}):''}));
    // Opt-in only (I01): I02 conversion does not offer a record.
    if(optRecordTool)showOptRecordSave(optBox,[{tool:optRecordTool,
      originalName:file.name,outputName,
      originalSizeBytes:file.size,optimizedSizeBytes:blob.size,
      optimizedFormat:fmt.value,optimizedWidth:c.width,
      optimizedHeight:c.height,
      quality:fmt.value==='image/png'?null:Math.round(qualityOf(q)*100)}],st);
  });
  const estimate=el('p',{class:'hint'},'');
  let timer=null,seq=0;
  const liveEstimate=()=>{
    clearTimeout(timer);
    timer=setTimeout(async()=>{
      if(!estimate.isConnected)return; // superseded by a newer pick / Reset
      const mine=++seq;
      if(w*h>20*1024*1024){estimate.textContent=t('image.common.liveEstimateSkipped');return;}
      try{
        const c=drawTo(source,w,h,fmt.value==='image/jpeg'?'#ffffff':null);
        const blob=await toBlob(c,fmt.value,qualityOf(q));
        if(mine!==seq)return;
        const delta=file.size?Math.round((1-blob.size/file.size)*100):0;
        estimate.textContent=t('image.common.trialEncode',
          {size:formatBytes(blob.size),delta:delta>0
            ?t('image.common.trialSmaller',{pct:String(delta)})
            :delta<0?t('image.common.trialLarger',{pct:String(-delta)})
            :t('image.common.trialSame')});
      }catch(e){if(mine===seq)estimate.textContent=e.message;}
    },350);
  };
  fmt.addEventListener('change',liveEstimate);
  q.addEventListener('input',liveEstimate);
  liveEstimate();
  return el('div',{},el('div',{class:'controls'},field(t('image.common.format'),fmt),
    field(t('image.common.qualityField'),q),btn),estimate,optBox);
}

// --- Round 9 pure logic (Node-testable; no browser globals) ---
// I09 clean-export plan: re-encoding drops embedded metadata; JPEG also
// composites transparency onto the chosen background, PNG/WebP keep it.
export function cleanExportPlan({width,height,scalePct=100,format='image/png',
    background='#ffffff'}={}){
  const w=Number(width),h=Number(height),pct=Number(scalePct);
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)
    throw new Error(t('image.common.errImageSize'));
  if(!Number.isFinite(pct)||pct<5||pct>200)
    throw new Error(t('image.i09.errScaleRange'));
  if(!fmtOptions().some(([v])=>v===format))
    throw new Error(t('image.i09.errFormatChoice'));
  if(!/^#[0-9a-f]{6}$/i.test(String(background)))
    throw new Error(t('image.i09.errBackgroundColour'));
  const jpeg=format==='image/jpeg';
  return {format,scalePct:pct,
    width:Math.max(1,Math.round(w*pct/100)),
    height:Math.max(1,Math.round(h*pct/100)),
    background:jpeg?String(background).toLowerCase():null,
    preservesTransparency:!jpeg,
    dropped:[t('image.i09.droppedExif'),t('image.i09.droppedXmp'),
      t('image.i09.droppedComments'),t('image.i09.droppedProfile')],
    note:jpeg?t('image.i09.noteComposited'):t('image.i09.notePreserved')};
}
// I10 palette exports + WCAG text-on-swatch contrast (relative luminance).
const hexRgb=hex=>{const m=/^#([0-9a-f]{6})$/i.exec(String(hex).trim());
  if(!m)throw new Error(t('image.i10.errNotColour',{value:String(hex)}));
  return [0,2,4].map(i=>parseInt(m[1].slice(i,i+2),16));};
const relLum=([r,g,b])=>{const f=v=>{v/=255;
  return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;};
  return .2126*f(r)+.7152*f(g)+.0722*f(b);};
export function paletteExports(palette){
  if(!Array.isArray(palette)||!palette.length)
    throw new Error(t('image.i10.errPaletteEmpty'));
  const rows=palette.map((c,i)=>{
    const rgb=hexRgb(c.hex),lum=relLum(rgb);
    const onBlack=(lum+.05)/.05,onWhite=1.05/(lum+.05);
    const r2=v=>Math.round(v*100)/100;
    return {name:`colour-${i+1}`,hex:'#'+rgb.map(v=>
      v.toString(16).padStart(2,'0')).join('').toUpperCase(),
      percent:Number.isFinite(c.percent)?c.percent:null,
      luminance:r2(lum),contrastOnBlack:r2(onBlack),
      contrastOnWhite:r2(onWhite),
      recommendedText:onBlack>=onWhite?'black':'white',
      aaOnRecommended:Math.max(onBlack,onWhite)>=4.5};
  });
  return {rows,
    txt:rows.map(r=>`${r.hex}${r.percent===null?'':` ${r.percent}%`}`).join('\n')+'\n',
    css:':root{\n'+rows.map(r=>`  --${r.name}:${r.hex};`).join('\n')+'\n}\n',
    json:{tool:'Finalora I10 Palette',colours:rows,
      note:'Percentages are share of sampled opaque pixels. Contrast is WCAG relative-luminance ratio of the swatch against pure black / pure white text.'}};
}

// --- Round 10 pure logic ---
// I11 comparison facts: size/pixel deltas and whether the divider view
// stretches the "after" image (aspect mismatch beyond 1%).
export function compareFacts(a,b){
  for(const im of [a,b])if(!im||!(im.w>0)||!(im.h>0)||!(im.size>=0))
    throw new Error(t('image.i11.errBothImages'));
  const px=im=>im.w*im.h,asp=im=>im.w/im.h;
  const pct=(x,y)=>x?Math.round((y-x)/x*1000)/10:null;
  const orient=im=>im.w>im.h?'landscape':im.w<im.h?'portrait':'square';
  return {before:{width:a.w,height:a.h,megapixels:Math.round(px(a)/1e5)/10,
      sizeBytes:a.size,orientation:orient(a)},
    after:{width:b.w,height:b.h,megapixels:Math.round(px(b)/1e5)/10,
      sizeBytes:b.size,orientation:orient(b)},
    sizeDeltaPct:pct(a.size,b.size),pixelDeltaPct:pct(px(a),px(b)),
    aspectMismatch:Math.abs(asp(a)-asp(b))/asp(a)>0.01,
    sameDimensions:a.w===b.w&&a.h===b.h};
}
// I14 contact-sheet geometry: exact sheet size before rendering.
export const SHEET_RATIOS={'4:3':[4,3],'1:1':[1,1],'16:9':[16,9],'3:4':[3,4]};
export function contactSheetPlan({count,cols=3,cellW=400,ratio='4:3',
    gap=0,padding=0}={}){
  const n=Math.floor(Number(count)),cl=Math.floor(Number(cols));
  const cw=Math.floor(Number(cellW)),g=Math.floor(Number(gap));
  const pad=Math.floor(Number(padding));
  if(!(n>=1))throw new Error(t('image.i14.errAtLeastOne'));
  if(!(cl>=1&&cl<=8))throw new Error(t('image.i14.errColumns'));
  if(!(cw>=100&&cw<=1200))throw new Error(t('image.i14.errCellWidth'));
  if(!(g>=0&&g<=64)||!(pad>=0&&pad<=128))
    throw new Error(t('image.i14.errGapPadding'));
  if(!Object.hasOwn(SHEET_RATIOS,ratio))throw new Error(t('image.i14.errCellRatio'));
  const [rw,rh]=SHEET_RATIOS[ratio],cellH=Math.round(cw*rh/rw);
  const rows=Math.ceil(n/cl);
  const width=pad*2+cl*cw+(cl-1)*g,height=pad*2+rows*cellH+(rows-1)*g;
  return {count:n,cols:cl,rows,cellW:cw,cellH,ratio,gap:g,padding:pad,
    width,height,megapixels:Math.round(width*height/1e5)/10,
    emptyCells:rows*cl-n,tooLarge:width*height>64*1024*1024};
}

// --- Round 11 pure logic ---
const dimCheck=(w,h)=>{if(!(w>=1)||!(h>=1)||!Number.isFinite(w)||!Number.isFinite(h))
  throw new Error(t('image.common.errImageSize'));};
// I03 resize plan: exact output geometry + honest upscale/aspect warnings.
export function resizePlan({srcW,srcH,width,height}={}){
  dimCheck(srcW,srcH);dimCheck(width,height);
  const w=Math.floor(width),h=Math.floor(height);
  const scaleX=w/srcW,scaleY=h/srcH;
  const aspectChanged=Math.abs(scaleX-scaleY)/Math.max(scaleX,scaleY)>0.01;
  const warnings=[];
  if(scaleX>1||scaleY>1)warnings.push(t('image.i03.warnUpscaling'));
  if(aspectChanged)warnings.push(t('image.i03.warnAspectChanges'));
  if(w*h>64*1024*1024)warnings.push(t('image.common.errExceedsCanvasGuard'));
  return {width:w,height:h,scalePct:Math.round(scaleX*1000)/10,
    scaleYPct:Math.round(scaleY*1000)/10,
    megapixels:Math.round(w*h/1e5)/10,
    pixelDeltaPct:Math.round((w*h/(srcW*srcH)-1)*1000)/10,
    upscale:scaleX>1||scaleY>1,aspectChanged,
    tooLarge:w*h>64*1024*1024,warnings};
}
// I04 crop plan: the rectangle actually used after clamping to the image.
export function cropPlan({imgW,imgH,x=0,y=0,width,height}={}){
  dimCheck(imgW,imgH);
  const cx=Math.min(Math.max(0,Math.floor(Number(x)||0)),imgW-1);
  const cy=Math.min(Math.max(0,Math.floor(Number(y)||0)),imgH-1);
  const cw=Math.min(Math.max(1,Math.floor(Number(width)||imgW-cx)),imgW-cx);
  const ch=Math.min(Math.max(1,Math.floor(Number(height)||imgH-cy)),imgH-cy);
  const clamped=cx!==Math.floor(Number(x)||0)||cy!==Math.floor(Number(y)||0)
    ||cw!==Math.floor(Number(width)||cw)||ch!==Math.floor(Number(height)||ch);
  const keptPct=Math.round(cw*ch/(imgW*imgH)*1000)/10;
  const warnings=[];
  if(clamped)warnings.push(t('image.i04.warnClamped'));
  if(keptPct<5)warnings.push(t('image.i04.warnTinyCrop'));
  return {x:cx,y:cy,width:cw,height:ch,keptPct,removedPct:Math.round((100-keptPct)*10)/10,
    megapixels:Math.round(cw*ch/1e5)/10,clamped,warnings};
}
// I08 metadata summary: classification of the structure strings actually
// found. GPS is presence-only (values are never decoded or exported).
export function metadataSummary(found){
  if(!Array.isArray(found))throw new Error(t('image.i08.errFindingsList'));
  const has=re=>found.some(f=>re.test(f));
  const warnings=found.filter(f=>/truncat|corrupt|desynchronised|beyond end|invalid|not parseable/i.test(f));
  const privacy=[];
  if(has(/GPS block: PRESENT/))privacy.push(t('image.i08.privacyGps'));
  if(has(/EXIF (Artist|Copyright|Camera|Date)/))privacy.push(t('image.i08.privacyExif'));
  if(has(/APP1|tEXt|iTXt|zTXt|eXIf/))privacy.push(t('image.i08.privacySegment'));
  return {findingCount:found.length,hasExif:has(/EXIF|eXIf/),
    gpsPresent:has(/GPS block: PRESENT/),
    structureWarnings:warnings,privacyWarnings:privacy,
    note:'Inventory of segments/chunks found in the file bytes; GPS values are reported as present/absent only, never decoded.'};
}
// I12 rotate/flip plan: normalised angle and exact output bounds.
export function rotatePlan({width,height,degrees=0,flipH=false,flipV=false}={}){
  dimCheck(width,height);
  const raw=Number(degrees);
  if(!Number.isFinite(raw))throw new Error(t('image.i12.errAngleNumber'));
  const deg=((raw%360)+360)%360,rad=deg*Math.PI/180;
  const cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad));
  // Snap near-integers: cos(90°) float error would ceil 50.000…1 to 51.
  const snap=v=>Math.abs(v-Math.round(v))<1e-9?Math.round(v):Math.ceil(v);
  const outW=snap(width*cos+height*sin),outH=snap(width*sin+height*cos);
  const rightAngle=deg%90===0;
  const warnings=[];
  if(!rightAngle)warnings.push(t('image.i12.warnNonRight'));
  if(outW*outH>64*1024*1024)warnings.push(t('image.common.errExceedsCanvasGuard'));
  return {degrees:deg,flipH:!!flipH,flipV:!!flipV,width:outW,height:outH,
    rightAngle,transparentCorners:!rightAngle,
    pixelDeltaPct:Math.round((outW*outH/(width*height)-1)*1000)/10,
    tooLarge:outW*outH>64*1024*1024,warnings};
}
// I13 watermark plan: geometry/alpha actually applied, with legibility
// warnings. Text width depends on the font, so it is not estimated here.
export function watermarkPlan({imgW,imgH,opacity=60,sizePct=5,position='br',
    mode='text',logoW,logoH}={}){
  dimCheck(imgW,imgH);
  const op=Number(opacity),size=Number(sizePct);
  if(!Number.isFinite(op)||op<5||op>100)throw new Error(t('image.i13.errOpacity'));
  if(!Number.isFinite(size)||size<1||size>20)throw new Error(t('image.i13.errSizePct'));
  if(!['br','bl','tr','tl','center'].includes(position))
    throw new Error(t('image.i13.errPosition'));
  if(!['text','logo'].includes(mode))throw new Error(t('image.i13.errMode'));
  const pad=Math.round(imgW*0.02),warnings=[];
  if(op<20)warnings.push(t('image.i13.warnOpacityLow'));
  if(op>90)warnings.push(t('image.i13.warnOpacityHigh'));
  if(position==='center')warnings.push(t('image.i13.warnCenter'));
  let logo=null,fontPx=null;
  if(mode==='logo'){dimCheck(logoW,logoH);
    const lw=Math.round(imgW*size/100*4),lh=Math.round(lw*logoH/logoW);
    logo={width:lw,height:lh,exceedsImage:lw>imgW||lh>imgH};
    if(logo.exceedsImage)warnings.push(t('image.i13.warnLogoTooBig'));
  }else fontPx=Math.max(8,Math.round(imgW*size/100));
  return {alpha:op/100,opacityPct:op,sizePct:size,position,mode,pad,
    fontPx,logo,warnings,
    note:'A watermark is not proof of ownership and can be cropped or covered.'};
}
// Round 49: per-tool-group lazy builds. The 15 handler bodies moved
// verbatim into image-encode/geometry/inspect/compose.js (same groups
// as the Round 28 analysis split), dynamically imported on first file
// pick in a tool of that group. The picker shell (imageTool above)
// still renders immediately on tool open, so first paint is unchanged
// and opening one tool no longer downloads the other 14 handlers.
// loadAnalysis gives the loading state and honest failure + Retry
// (failures are not cached by createLazyLoader, so Retry genuinely
// retries; a superseded pick / Reset returns null and builds nothing).
// The group's analysis module starts loading in parallel so the split
// does not serialise two downloads; its failure is not swallowed for
// the user — the build's own loadAnalysis call surfaces it with Retry.
const loadEncodeBuilds=createLazyLoader(()=>import('./image-encode.js'));
const loadGeometryBuilds=createLazyLoader(()=>import('./image-geometry.js'));
const loadInspectBuilds=createLazyLoader(()=>import('./image-inspect.js'));
const loadComposeBuilds=createLazyLoader(()=>import('./image-compose.js'));
// seedOnly (I11 only): the tool truly needs two images, so the
// session file seeds it as a starting image via the banner instead
// of auto-loading. I05/I14 are multiple but work with one image, so
// they auto-load the session file as their only image.
const lazyTool=(loadBuilds,loadGroupAnalysis,id,multiple=false,
    seedOnly=false)=>
  (r,tool)=>imageTool(r,tool,async ctx=>{
    loadGroupAnalysis().catch(()=>{/* surfaced by the build itself */});
    const m=await loadAnalysis(loadBuilds,ctx.out);
    if(!m)return;
    await m.builds['build'+id](ctx);
  },{multiple,seedOnly});
export const imageTools={
I01:lazyTool(loadEncodeBuilds,loadEncodeMath,'I01'),
I02:lazyTool(loadEncodeBuilds,loadEncodeMath,'I02'),
I03:lazyTool(loadGeometryBuilds,loadGeometry,'I03'),
I04:lazyTool(loadGeometryBuilds,loadGeometry,'I04'),
I05:lazyTool(loadComposeBuilds,loadCompose,'I05',true),
I06:lazyTool(loadInspectBuilds,loadInspect,'I06'),
I07:lazyTool(loadInspectBuilds,loadInspectMath,'I07'),
I08:lazyTool(loadInspectBuilds,loadInspectMath,'I08'),
I09:lazyTool(loadGeometryBuilds,loadGeometry,'I09'),
I10:lazyTool(loadInspectBuilds,loadInspectMath,'I10'),
I11:lazyTool(loadInspectBuilds,loadInspect,'I11',true,true),
I12:lazyTool(loadGeometryBuilds,loadGeometry,'I12'),
I13:lazyTool(loadComposeBuilds,loadCompose,'I13'),
I14:lazyTool(loadComposeBuilds,loadCompose,'I14',true),
I15:lazyTool(loadEncodeBuilds,loadEncode,'I15'),
};
// Minimal read-only EXIF IFD0 parser: basic descriptive tags + GPS presence.
// Values are the user's own file metadata, shown only in their browser.
function parseExif(buf,start,end){
  const out=[];
  try{
    const le=buf[start]===0x49&&buf[start+1]===0x49;
    const u16=o=>le?(buf[o]|(buf[o+1]<<8)):((buf[o]<<8)|buf[o+1]);
    const u32=o=>le?((buf[o]|(buf[o+1]<<8)|(buf[o+2]<<16)|(buf[o+3]<<24))>>>0)
      :(((buf[o]<<24)|(buf[o+1]<<16)|(buf[o+2]<<8)|buf[o+3])>>>0);
    if(u16(start+2)!==42)return ['EXIF header present but not parseable'];
    const names={0x010F:'Camera make',0x0110:'Camera model',0x0112:'Orientation',
      0x0131:'Software',0x0132:'Date/time',0x013B:'Artist',0x8298:'Copyright'};
    let ifd=start+u32(start+4);
    for(let depth=0;depth<2&&ifd+2<=end;depth++){
      const count=u16(ifd);
      if(count>256)break;
      for(let i=0;i<count;i++){
        const e=ifd+2+i*12;if(e+12>end)break;
        const tag=u16(e),type=u16(e+2),n=u32(e+4);
        if(tag===0x8825){out.push('EXIF GPS block: PRESENT (location data embedded)');continue;}
        if(!names[tag])continue;
        if(type===2){ // ASCII
          const off=n<=4?e+8:start+u32(e+8);
          if(off+n>end||n>512)continue;
          const s=new TextDecoder().decode(buf.slice(off,off+n)).replace(/\0.*$/,'').trim();
          if(s)out.push(`EXIF ${names[tag]}: ${s}`);
        }else if(type===3&&n>=1){ // SHORT
          out.push(`EXIF ${names[tag]}: ${u16(e+8)}`);
        }
      }
      const next=ifd+2+count*12;
      if(next+4>end)break;
      const nextOff=u32(next);
      if(!nextOff)break;
      ifd=start+nextOff;
    }
  }catch{out.push('EXIF present but not parseable');}
  return out.length?out:['EXIF block present (no basic tags decoded)'];
}

// Shared shell/helpers for the lazy per-group build modules above
// (image-encode/geometry/inspect/compose.js). Exported for those
// modules only; not a public API. They statically import this file,
// which never statically imports them back, so there is no cycle.
export {loadAnalysis,loadEncode,loadGeometry,loadInspect,loadCompose,
  loadEncodeMath,loadInspectMath,loadBatch,loadZip,MAX_PIXELS,
  MAX_CANVAS_PIXELS,MAX_BATCH_BYTES,loadImage,drawTo,toBlob,fmtOptions,
  extFor,qualityOf,busy,planPanel,previewOf,thumb,showOptRecordSave,
  encodeControls,parseExif};
