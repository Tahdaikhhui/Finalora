import {el,filePicker,statusBox,progressBar,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,formatBytes} from '../ui.js';
import {formatDuration,num,fileStem} from '../lib/text.js';
import {analyzeChannels,normalizeGain,applyGain,fadeChannels,trimChannels,encodeWav,waveformPeaks,dbfs,mixdownMono,resampleLinear,channelStats,stereoStats} from '../lib/audio-math.js';
import {createLazyLoader} from '../lib/load-module.js';
import {formatLimitMB} from '../lib/format.js';
import {sessionFiles,checkSessionFile,isSameSessionFile,
  sessionBanner,watchToolMount} from '../lib/session-file.js';
import {t} from '../lib/i18n.js';
// Lazy Audio Lab catalogue: registers audio.* messages on import.
// Only this studio module imports it, so it stays off the homepage graph.
import '../lib/i18n-audio.js';
// Round 30: verdict/report builders (~62 KB raw) load only when a file
// is picked in a tool that needs them, split by tool group, instead of
// shipping with every Audio Lab open. Successful loads are cached;
// failures are not, so the Retry in loadAnalysis genuinely retries
// (same pattern as Round 28 image / Round 29 delivery+document).
// audio-math.js stays static: waveform/preview/WAV helpers built on it
// are shared by nearly every tool here. loudness.js is not statically
// pulled (only the lazy batch engine imports it).
const loadInspect=createLazyLoader(()=>import('../lib/audio-analysis-inspect.js'));
const loadLevels=createLazyLoader(()=>import('../lib/audio-analysis-levels.js'));
const loadEdit=createLazyLoader(()=>import('../lib/audio-analysis-edit.js'));
const loadReport=createLazyLoader(()=>import('../lib/audio-analysis-report.js'));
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
// Batch engine (~61 KB raw plus its transitive graph) loads only when an
// analysis job actually starts, not when any Audio Lab tool opens.
// Successful load is cached; a failed load is not, so retrying works.
const loadBatch=createLazyLoader(()=>import('../lib/batch.js'));
// Round 64: privacy metadata cleaning + voice-enhancement DSP load only
// when the user asks for them in A01/A07, not with the Audio Lab.
const loadMediaClean=createLazyLoader(()=>import('../lib/media-clean.js'));

async function decode(file){
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx)throw new Error(t('audio.common.errNoWebAudio'));
  const ctx=new Ctx();
  try{
    const buf=await ctx.decodeAudioData(await file.arrayBuffer());
    if(!buf.numberOfChannels||!buf.length)
      throw new Error(t('audio.common.errNoSamples',{name:file.name}));
    const channels=[];for(let i=0;i<buf.numberOfChannels;i++)channels.push(buf.getChannelData(i));
    return {channels,sampleRate:buf.sampleRate,duration:buf.duration};
  }catch(e){
    if(/no audio samples/.test(e.message))throw e;
    throw new Error(t('audio.common.errDecode',{name:file.name}));
  }finally{try{await ctx.close();}catch{/* already closed */}}
}
// Optional intro builder (Round 65 discoverability): rendered before
// any file is chosen so features that only exist inside build()
// (A01 privacy panel, A07 modes) are visible up front, with their
// controls disabled. Hidden on the first successful decode (the live
// panel from build() replaces it, so no duplicates) and restored on
// Reset. A failed decode leaves the intro in place.
// Session banner copy, resolved here so every catalogue key is a
// literal t() call in this file (orphan/placeholder scans).
const audioSessionCopy={
  loaded:(name,size)=>t('audio.session.loaded',{name,size:formatBytes(size)}),
  available:(name,size)=>t('audio.session.available',{name,size:formatBytes(size)}),
  blocked:(name,size,limit)=>t('audio.session.blockedTooLarge',
    {name,size:formatBytes(size),limit}),
  otherStudio:(name,size)=>t('audio.session.otherStudio',
    {name,size:formatBytes(size)}),
  get privacy(){return t('audio.session.privacy');},
  get use(){return t('audio.session.use');},
  get switch(){return t('audio.session.switch');},
  get remove(){return t('audio.session.remove');},
  get hint(){return t('audio.session.hint');},
};
function audioTool(root,tool,build,intro){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const introBox=el('div',{}),bannerBox=el('div',{});
  const showIntro=()=>introBox.replaceChildren(...(intro?[intro()]:[]));
  const hideIntro=()=>introBox.replaceChildren();
  showIntro();
  let generation=0,playerUrl=null,disposers=[];
  // Round 67 unified playground: `currentFile` is the file built in
  // THIS tool; the session entry is the file shared across Audio Lab.
  // They match after any successful load here. Reset unloads this
  // tool only (banner then offers "Use this file" again); removing
  // from the session clears both. A failed pick/decode never replaces
  // the session file, so a bad switch cannot poison other tools.
  let currentFile=null,loading=false,blocked=false;
  const disposePlayer=()=>{if(playerUrl){URL.revokeObjectURL(playerUrl);playerUrl=null;}};
  // Processed-audio previews (previewPlayer) register their object-URL
  // release here so replace/reset/teardown revokes them too, not just
  // the main preview player above.
  const disposePreviews=()=>{disposers.forEach(d=>{try{d();}catch{}});disposers=[];};
  const registerDisposer=fn=>{if(typeof fn==='function')disposers.push(fn);};
  const picker=filePicker({label:t('audio.common.chooseFile'),
    accept:'audio/*',limitMB:tool.limitMB,
    onFiles:files=>loadPicked(files)});
  function renderBanner(){
    const entry=sessionFiles.get('audio');
    const state=blocked&&entry?'blocked'
      :entry&&currentFile&&isSameSessionFile(entry.file,currentFile)
        ?'current':'available';
    const banner=sessionBanner({el,copy:audioSessionCopy,entry,
      otherEntry:sessionFiles.others('audio')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('audio');
        if(e)void loadFile(e.file,true);},
      // Switch = open the same picker (choose or drop a replacement);
      // the session file is replaced only after the new file decodes.
      onSwitch:()=>picker.click(),
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;loading=false;currentFile=null;blocked=false;
    disposePlayer();disposePreviews();out.replaceChildren();showIntro();
  }
  function removeSession(){
    const removed=sessionFiles.clear('audio');
    if(!removed)return;
    // Cancel any in-flight load: it must not re-store the file the
    // user just removed (or become the new session file unseen).
    generation++;loading=false;
    // Removing the file this tool is showing unloads the tool too;
    // a different file built here (not the session one) stays.
    if(currentFile&&isSameSessionFile(removed.file,currentFile))
      unloadTool();
    blocked=false;renderBanner();
    st.info(t('audio.session.removed',{name:removed.name}));
  }
  async function loadFile(file,fromSession){
    const gen=++generation;loading=true;blocked=false;renderBanner();
    try{
      // Per-tool cap/validation, exactly as a manual pick: a session
      // file over THIS tool's limit is refused honestly and stays in
      // the session for other tools (blocked banner), never evicted.
      const check=checkSessionFile(file,{limitMB:tool.limitMB});
      if(!check.ok){
        if(check.reason==='too-large'&&fromSession){
          blocked=true;
          throw new Error(t('audio.session.blockedTooLarge',
            {name:file.name,size:formatBytes(file.size),
             limit:formatLimitMB(tool.limitMB)}));
        }
        validateFiles([file],{limitMB:tool.limitMB}); // throws its message
      }
      st.info(fromSession
        ?t('audio.session.loading',{name:file.name})
        :t('audio.common.decoding'));
      const audio=await decode(file);
      if(gen!==generation)return;
      // Only a file that validated AND decoded becomes the session
      // file (choose/drop and auto-load alike).
      sessionFiles.set('audio',file);
      currentFile=file;loading=false;
      hideIntro();
      const container=el('div',{});
      out.replaceChildren(container);disposePlayer();disposePreviews();
      playerUrl=URL.createObjectURL(file);
      const player=el('audio',{controls:true,src:playerUrl,class:'media-preview',
        'aria-label':t('audio.common.previewPlayerAria')});
      container.append(player);
      renderBanner();
      st.ok(t('audio.common.decodedStatus',{name:file.name,duration:formatDuration(audio.duration)}));
      // Analysis is lazy: tools that run the batch analysis job
      // (A03/A04/A05/A11/A12) never trigger this main-thread scan;
      // tools that destructure `analysis` get the same numbers as
      // before, computed once on first access.
      let cachedAnalysis=null;
      await build({file,audio,out:container,st,registerDisposer,
        get analysis(){return cachedAnalysis??=
          analyzeChannels(audio.channels,audio.sampleRate);}});
    }catch(e){
      if(gen===generation){loading=false;renderBanner();st.error(e.message);}
    }
  }
  function loadPicked(files){
    // validateFiles throws the established messages for empty/
    // oversize picks; loadFile re-checks the single chosen file.
    let file;
    try{[file]=validateFiles(files,{limitMB:tool.limitMB});}
    catch(e){generation++;loading=false;renderBanner();
      st.error(e.message);return;}
    return loadFile(file,false);
  }
  root.append(bannerBox,picker,st.box,introBox,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('audio.common.reset')));
  renderBanner();
  // Auto-load the session file once the mount is actually in the
  // document (the router renders detached, then swaps). Teardown:
  // navigating away removes this mount with no router callback, which
  // would strand preview object URLs until page unload; dispose then.
  // The session File itself is not disposed — it is the shared copy
  // the next Audio Lab tool auto-loads.
  watchToolMount(root,{
    onConnected:()=>{
      const entry=sessionFiles.get('audio');
      if(entry&&!currentFile)void loadFile(entry.file,true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;
      disposePlayer();disposePreviews();},
  });
}
// Shared panel for the batch audio-analysis job: real stage progress,
// cooperative cancel, and an engine label that always states which
// engine actually analysed (worker, or main-thread fallback + reason)
// and that WebAudio decoding stayed on the main thread. run() resolves
// the batch result, or null when cancelled (already reported); other
// failures throw to the tool's status box.
function analysisPanel(audio,st){
  const prog=progressBar(t('audio.common.analysisProgressAria'));
  const engineLabel=el('p',{class:'hint'},
    t('audio.common.engineHint'));
  let controller=null;
  const cancelBtn=el('button',{class:'btn ghost',disabled:true,
    onclick:()=>controller?.abort()},t('audio.common.cancelAnalysis'));
  // Shown only if the lazily loaded batch engine fails to load; the
  // awaiting tool stays pending so a successful retry resumes the exact
  // analysis (and result rendering) that was interrupted.
  const retryBtn=el('button',{class:'btn primary',hidden:true},
    t('audio.common.retryEngine'));
  const wrap=el('div',{},engineLabel,
    el('div',{class:'controls'},cancelBtn,retryBtn),prog.wrap);
  const labelFor=(engine,label)=>t('audio.common.engineLine',{label})+
    (engine==='worker'?'':t('audio.common.engineDecodingSuffix'));
  // Resolves true on Retry, false if the user cancels while waiting.
  const waitForRetry=signal=>new Promise(resolve=>{
    const done=value=>{if(document.activeElement===retryBtn)
        (cancelBtn.disabled?st.box:cancelBtn).focus({preventScroll:true});
      retryBtn.hidden=true;retryBtn.onclick=null;
      signal.removeEventListener('abort',onAbort);resolve(value);};
    const onAbort=()=>done(false);
    retryBtn.hidden=false;
    retryBtn.onclick=()=>done(true);
    if(signal.aborted)done(false);
    else signal.addEventListener('abort',onAbort,{once:true});
  });
  async function run(options){
    if(controller)return null; // one analysis at a time per panel
    controller=new AbortController();cancelBtn.disabled=false;
    try{
      let analyzeAudioInBatch;
      for(;;){
        engineLabel.textContent=t('audio.common.engineLoading');
        try{({analyzeAudioInBatch}=await loadBatch());break;}
        catch(e){
          if(controller.signal.aborted){
            st.warn(t('audio.common.analysisCancelled'));
            return null;
          }
          engineLabel.textContent=t('audio.common.engineLoadFailed');
          st.error(t('audio.common.engineLoadError'));
          if(!await waitForRetry(controller.signal)){
            st.warn(t('audio.common.analysisCancelled'));
            return null;
          }
        }
      }
      if(controller.signal.aborted){
        st.warn(t('audio.common.analysisCancelled'));
        return null;
      }
      const batch=await analyzeAudioInBatch(audio.channels,
        audio.sampleRate,options,{
          signal:controller.signal,
          onEngine:info=>{
            engineLabel.textContent=labelFor(info.engine,info.label);},
          onProgress:p=>{
            // New file / Reset detaches this panel; stop analysing
            // audio nobody is waiting for.
            if(!engineLabel.isConnected)controller?.abort();
            else prog.set(p.done,p.total||1);
          }});
      engineLabel.textContent=labelFor(batch.engine,batch.label);
      if(engineLabel.isConnected)st.ok(t('audio.common.analysisComplete'));
      return batch;
    }catch(e){
      if(e?.code==='cancelled'||e?.name==='AbortError'){
        st.warn(t('audio.common.analysisCancelled'));
        return null;
      }
      throw e;
    }finally{prog.done();
      const hadFocus=[cancelBtn,retryBtn].includes(document.activeElement);
      cancelBtn.disabled=true;retryBtn.hidden=true;controller=null;
      if(hadFocus)st.box.focus({preventScroll:true});}
  }
  return {wrap,run};
}
function waveformCanvas(channels,w=900,h=220){
  const c=document.createElement('canvas');c.width=w;c.height=h;c.className='media-preview';c.setAttribute('role','img');c.setAttribute('aria-label',t('audio.common.waveformAria'));
  const x=c.getContext('2d');x.fillStyle='#14181d';x.fillRect(0,0,w,h);
  const colors=['#4fc3a1','#e0a458'];
  const shown=Math.min(2,channels.length);
  channels.slice(0,2).forEach((ch,ci)=>{
    const peaks=waveformPeaks(ch,w),bandH=h/shown,mid=bandH*ci+bandH/2;
    x.strokeStyle=colors[ci];x.beginPath();
    peaks.forEach(([mn,mx],i)=>{
      const px=peaks.length>1?i/(peaks.length-1)*(w-1):0;
      x.moveTo(px,mid-mx*bandH*0.48);x.lineTo(px,mid-mn*bandH*0.48);});
    x.stroke();});
  return c;
}
const fmtDb=v=>Number.isFinite(v)?t('audio.common.dbfsValue',{value:v.toFixed(2)}):t('audio.common.dbfsSilence');
const fmtLufs=v=>Number.isFinite(v)?t('audio.common.lufsValue',{value:v.toFixed(1)}):t('audio.common.lufsSilence');
const finiteOrNull=v=>Number.isFinite(v)?Number(v.toFixed(3)):null;
function wavDownload(channels,sr,name,st,okMsg,bitDepth=16){
  try{
    const bytes=encodeWav(channels,sr,{bitDepth});
    downloadBlob(new Blob([bytes],{type:'audio/wav'}),name);
    st.ok(t('audio.common.wavDownloaded',{message:okMsg,size:formatBytes(bytes.length)}));
  }catch(e){st.error(e.message);}
}
// Real preview of processed audio: encode WAV in memory, play it back.
function previewPlayer(channels,sr,st,registerDisposer){
  const holder=el('div',{});
  let url=null;
  const dispose=()=>{if(url){URL.revokeObjectURL(url);url=null;}
    holder.replaceChildren();};
  // Revoke on file replace / Reset / route teardown, not only when the
  // next preview replaces this one.
  registerDisposer?.(dispose);
  const btn=el('button',{class:'btn'},t('audio.common.previewProcessed'));
  btn.onclick=()=>{
    try{
      // Encode first: if encoding fails, the previous preview (and its
      // object URL) stays valid instead of pointing at a revoked URL.
      const blob=new Blob([encodeWav(channels(),sr)],{type:'audio/wav'});
      if(url)URL.revokeObjectURL(url);
      url=URL.createObjectURL(blob);
      holder.replaceChildren(el('audio',{controls:true,src:url,class:'media-preview',
        'aria-label':t('audio.common.previewProcessedAria')}));
    }catch(e){st.error(e.message);}
  };
  return el('div',{class:'controls'},btn,holder);
}
const wavSizeNote=audio=>t('audio.common.wavSizeNote',{size:formatBytes(44+audio.channels[0].length*audio.channels.length*2)});
// Round 64 A01: privacy cleaned copy of the user's own file. Inventory
// first (tag kinds/sizes only, never values), then a same-format copy
// with the audio byte-preserved when the container strip is safe
// (MP3 ID3/APEv2, WAV chunks), plus an always-available metadata-free
// WAV re-encode. The cleaned bytes are re-inventoried before download
// is offered, so the before/after claim is measured, not assumed.
function privacyCleanPanel(file,audio,st){
  const result=el('div',{});
  const btn=el('button',{class:'btn primary'},t('audio.clean.check'));
  btn.onclick=async()=>{
    if(btn.disabled)return;
    const hadFocus=document.activeElement===btn;btn.disabled=true;
    st.info(t('audio.clean.checking'));
    try{
      const m=await loadMediaClean();
      const bytes=new Uint8Array(await file.arrayBuffer());
      const inv=m.inventoryAudioMetadata(bytes);
      let cleaned;
      try{cleaned=m.stripAudioMetadata(bytes);}
      catch(e){cleaned={supported:false,reason:e.message};}
      const children=[];
      children.push(inv.findings.length
        ?resultTable([[t('audio.clean.found'),''],
          ...inv.findings.map(f=>[f.kind,t('audio.clean.findingValue',
            {detail:f.detail,size:formatBytes(f.bytes)})])])
        :el('p',{},t('audio.clean.noneFound',{checked:inv.checked})));
      children.push(el('p',{class:'hint'},inv.note));
      const controls=el('div',{class:'controls'});
      if(cleaned.supported){
        const after=m.inventoryAudioMetadata(cleaned.bytes);
        children.push(el('p',{},after.findings.length
          ?t('audio.clean.afterFound',
            {kinds:after.findings.map(f=>f.kind).join(', ')})
          :t('audio.clean.afterNone',{checked:after.checked})),
          resultTable([[t('audio.clean.sizeRow'),
            t('audio.clean.sizeValue',{before:formatBytes(bytes.length),
              after:formatBytes(cleaned.bytes.length)})]]));
        const ext=cleaned.format;
        controls.append(el('button',{class:'btn primary',onclick:()=>{
          downloadBlob(new Blob([cleaned.bytes],
            {type:ext==='mp3'?'audio/mpeg':'audio/wav'}),
            `${fileStem(file.name)}-cleaned.${ext}`);
          st.ok(t('audio.clean.downloaded',
            {size:formatBytes(cleaned.bytes.length),
             removed:cleaned.removed.length
               ?cleaned.removed.map(r=>r.kind).join(', ')
               :t('audio.clean.removedNone')}));
        }},t('audio.clean.downloadSame',{format:ext.toUpperCase()})));
      }else if(cleaned.reason&&cleaned.reason!==inv.note){
        children.push(el('p',{role:'status',class:'status warn'},
          cleaned.reason));
      }
      controls.append(el('button',{class:'btn',onclick:()=>
        wavDownload(audio.channels,audio.sampleRate,
          `${fileStem(file.name)}-cleaned.wav`,st,
          t('audio.clean.wavDownloaded'))},
        t('audio.clean.downloadWav')));
      children.push(controls,
        el('p',{class:'hint'},t('audio.clean.wavNote')));
      result.replaceChildren(...children);
      st.ok(inv.findings.length?t('audio.clean.found')
        :t('audio.clean.noneFound',{checked:inv.checked}));
    }catch(e){st.error(e.message);}
    finally{btn.disabled=false;
      if(hadFocus&&btn.isConnected)btn.focus({preventScroll:true});}
  };
  return el('div',{},el('h3',{},t('audio.clean.heading')),
    el('p',{class:'hint'},t('audio.clean.rights')),
    el('div',{class:'controls'},btn),result);
}
// Round 65 A01 intro: same heading/rights copy as the live panel,
// shown before a file is chosen; the check button is present but
// disabled (no handler, no fake action) until audioTool hides this
// intro and build() renders the working privacyCleanPanel.
function privacyCleanIntro(){
  return el('div',{},el('h3',{},t('audio.clean.heading')),
    el('p',{class:'hint'},t('audio.clean.rights')),
    el('p',{class:'hint'},t('audio.clean.chooseFirst')),
    el('div',{class:'controls'},
      el('button',{class:'btn primary',disabled:true},
        t('audio.clean.check'))));
}
// Round 65 A07: one mode list shared by the pre-file intro selector
// and the live selector, so the two can never drift apart.
const a07ModeOptions=()=>[['normalize',t('audio.a07.modeNormalize')],
  ['voice',t('audio.a07.modeVoice')],
  ['noise',t('audio.a07.modeNoise')]];
function a07ModeIntro(){
  const mode=selectInput(a07ModeOptions(),'normalize');
  mode.disabled=true;
  return el('div',{},
    el('div',{class:'controls'},
      field(t('audio.a07.modeField'),mode)),
    el('p',{class:'hint'},t('audio.a07.chooseFirst')),
    el('p',{class:'hint'},t('audio.a07.hint')),
    el('p',{class:'hint'},t('audio.a07.enhanceLimits')));
}
// Round 20 pass 19: live verdict panel + 4-format report downloads
// shared by the deepened tools in this studio. build() returns
// reportExports output; verdict/reasons come from the analysis lib.
function reportPanel(build,stem,st){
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
      body.replaceChildren(resultTable([[t('audio.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('audio.common.note'),x])]));
      if(a.verdict!==lastVerdict){lastVerdict=a.verdict;
        live.textContent=`${t('audio.common.verdict')}: ${a.verdict}`;}
    }catch(e){lastVerdict=null;
      if(e.message!==lastError){lastError=e.message;
        body.replaceChildren(
          el('p',{role:'status',class:'status error'},e.message));}}};
  const downloads=el('div',{class:'controls'},
    ...[['json','application/json'],['csv','text/csv'],
      ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
      .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
        try{const ex=build();
          downloadText(ext==='md'?ex.markdown:ex[ext],`${stem}.${ext}`,mime);
          st.ok(t('audio.common.downloaded',{label:ext.toUpperCase()}));
        }catch(e){st.error(e.message);}}},
        t('audio.common.downloadReport',{format:ext.toUpperCase()}))));
  return {box,show,downloads};
}

// --- Round 9 pure logic (Node-testable; no browser globals) ---
// A07 peak-normalize plan: gain in dB and linear, resulting peak/RMS.
export function normalizePlan({peakDb,rmsDb=null,targetDb=-1}={}){
  const peak=Number(peakDb),target=Number(targetDb);
  if(!Number.isFinite(target)||target<-24||target>0)
    throw new Error(t('audio.normalize.errTarget'));
  if(!Number.isFinite(peak))return {silent:true,targetDb:target,
    gainDb:null,gain:null,resultPeakDb:null,resultRmsDb:null,
    direction:'none',warning:t('audio.normalize.silentWarning')};
  const gainDb=Math.round((target-peak)*100)/100;
  const rms=rmsDb===null||rmsDb===undefined?NaN:Number(rmsDb);
  return {silent:false,targetDb:target,gainDb,
    gain:Math.pow(10,gainDb/20),resultPeakDb:target,
    resultRmsDb:Number.isFinite(rms)?Math.round((rms+gainDb)*100)/100:null,
    direction:gainDb>0.05?'up':gainDb<-0.05?'down':'none',
    warning:target===0?t('audio.normalize.warnNoHeadroom')
      :gainDb>12?t('audio.normalize.warnNoiseFloor')
      :null};
}
// A08 trim plan: validated selection, kept/removed, WAV size, fade clamp.
export function trimPlan({duration,start,end,channels=1,sampleRate=48000,
    fadeMs=0}={}){
  const dur=Number(duration),s0=Number(start),e0=Number(end);
  const ch=Math.floor(Number(channels)),sr=Number(sampleRate),fade=Number(fadeMs);
  if(!Number.isFinite(dur)||dur<=0)throw new Error(t('audio.trim.errDuration'));
  if(!Number.isFinite(s0)||!Number.isFinite(e0))
    throw new Error(t('audio.trim.errStartEnd'));
  if(s0<0)throw new Error(t('audio.trim.errStartBefore'));
  if(!(e0>s0))throw new Error(t('audio.trim.errEndAfter'));
  if(e0>dur+0.1)throw new Error(t('audio.trim.errEndWithin',{duration:dur.toFixed(2)}));
  if(!Number.isFinite(ch)||ch<1||ch>32)throw new Error(t('audio.trim.errChannels'));
  if(!Number.isFinite(sr)||sr<1000)throw new Error(t('audio.trim.errSampleRate'));
  if(!Number.isFinite(fade)||fade<0||fade>5000)
    throw new Error(t('audio.trim.errFade'));
  const endC=Math.min(e0,dur),kept=endC-s0;
  const fadeSec=Math.min(fade/1000,kept/2);
  return {start:s0,end:endC,keptSec:Math.round(kept*1000)/1000,
    removedSec:Math.round((dur-kept)*1000)/1000,
    keptPercent:Math.round(kept/dur*1000)/10,
    wavBytes:44+Math.round(kept*sr)*ch*2,
    fadeSec:Math.round(fadeSec*1000)/1000,
    fadeClamped:fadeSec<fade/1000};
}

// --- Round 10 pure logic ---
// A04 clipping report across thresholds (strictest first). Verdict is
// judged only at the strictest threshold; looser rows show how close
// the programme sits to full scale. Counts are decoded samples.
export function clippingReport(stats){
  if(!Array.isArray(stats)||!stats.length)
    throw new Error(t('audio.clipping.errNone'));
  const rows=stats.map(x=>{
    const threshold=Number(x.threshold),count=Number(x.count);
    if(!(threshold>0&&threshold<=1)||!(count>=0))
      throw new Error(t('audio.clipping.errUnreadable'));
    return {threshold,thresholdDb:Math.round(20*Math.log10(threshold)*100)/100,
      count,percent:Number.isFinite(x.percent)?x.percent:0,
      longestRun:Number.isFinite(x.longestRun)?x.longestRun:0};
  }).sort((a,b)=>b.threshold-a.threshold);
  const strict=rows[0];
  return {rows,verdict:strict.count===0?t('audio.clipping.verdictNone')
      :strict.count<10?t('audio.clipping.verdictWarning')
      :t('audio.clipping.verdictFailed'),
    method:t('audio.clipping.method')};
}
// A09 fade plan: clamping, overlap and the gain at the clip midpoint,
// using the same curve shapes as fadeChannels in lib/audio-math.js.
export function fadePlan({duration,fadeIn=0,fadeOut=0,curve='linear',
    channels=1,sampleRate=48000,bitDepth=16}={}){
  const dur=Number(duration);
  if(!Number.isFinite(dur)||dur<=0)throw new Error(t('audio.fade.errDuration'));
  if(!['linear','equal-power','s-curve'].includes(curve))
    throw new Error(t('audio.fade.errCurve'));
  const clamp=v=>{const n=Number(v);if(!Number.isFinite(n)||n<0)
    throw new Error(t('audio.fade.errLengths'));
    return Math.min(n,dur);};
  const fi=clamp(fadeIn),fo=clamp(fadeOut);
  const shape=x=>curve==='equal-power'?Math.sin(x*Math.PI/2)
    :curve==='s-curve'?x*x*(3-2*x):x;
  const mid=dur/2;
  const gIn=fi>0&&mid<fi?shape(mid/fi):1;
  const gOut=fo>0&&mid>dur-fo?shape((dur-mid)/fo):1;
  const ch=Math.floor(Number(channels)),sr=Number(sampleRate);
  const bps=bitDepth===24?3:2;
  const r3=v=>Math.round(v*1000)/1000;
  return {duration:dur,fadeInSec:r3(fi),fadeOutSec:r3(fo),curve,
    clamped:fi<Number(fadeIn)||fo<Number(fadeOut),
    overlapSec:r3(Math.max(0,fi+fo-dur)),
    fullLevelSec:r3(Math.max(0,dur-fi-fo)),
    midpointGain:Math.round(gIn*gOut*1000)/1000,
    wavBytes:ch>=1&&sr>0?44+Math.round(dur*sr)*ch*bps:null};
}
export const audioTools={
A01:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const m=await loadAnalysis(loadInspect,out);if(!m)return;
  const {audioMetadataExports}=m;
  const build=()=>audioMetadataExports({fileName:file.name,type:file.type,
    sizeBytes:file.size,durationSec:audio.duration,
    sampleRate:audio.sampleRate,channels:audio.channels.length,
    samplesPerChannel:audio.channels[0].length},
    {generatedAt:new Date().toISOString()});
  const a=build().analysis;
  const dl=(get,ext,mime,label)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-audio-metadata.${ext}`,mime);
    st.ok(t('audio.common.downloaded',{label}));}},t('audio.a01.downloadMetadata',{label}));
  out.append(resultTable([
  [t('audio.a01.file'),file.name],[t('audio.a01.type'),file.type||t('audio.a01.unknown')],[t('audio.a01.size'),formatBytes(file.size)],
  [t('audio.a01.duration'),t('audio.a01.durationValue',{duration:formatDuration(audio.duration),seconds:audio.duration.toFixed(2)})],
  [t('audio.common.verdict'),a.verdict],...a.reasons.map(x=>[t('audio.common.note'),x]),
  [t('audio.a01.containerBitrate'),a.containerAverageKbps===null?t('audio.a01.bitrateUnknown'):t('audio.a01.bitrateValue',{value:a.containerAverageKbps.toFixed(1)})],
  [t('audio.a01.decodedSampleRate'),t('audio.a01.sampleRateValue',{rate:String(audio.sampleRate)})],
  [t('audio.common.channels'),audio.channels.length===1?t('audio.a01.monoValue'):audio.channels.length===2?t('audio.a01.stereoValue'):audio.channels.length],
  [t('audio.a01.samplesPerChannel'),audio.channels[0].length.toLocaleString()],
  [t('audio.a01.decodedWavSize'),formatBytes(a.decodedPcmBytes16Bit)],
  [t('audio.a01.decodedRatio'),a.decodedToFileRatio===null?'—':t('audio.a01.ratioValue',{ratio:String(a.decodedToFileRatio)})],
  [t('audio.common.note'),t('audio.a01.noteText')]]),
  el('div',{class:'controls'},
    dl(()=>build().json,'json','application/json',t('audio.common.formatJson')),
    dl(()=>build().csv,'csv','text/csv',t('audio.common.formatCsv')),
    dl(()=>build().markdown,'md','text/markdown',t('audio.common.formatMarkdown')),
    dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('audio.common.formatText'))),
  privacyCleanPanel(file,audio,st));
},privacyCleanIntro),
A02:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const m=await loadAnalysis(loadInspect,out);if(!m)return;
  const {waveformWindowExports}=m;
  const holder=el('div',{}),start=numInput(0,{min:0,step:0.1}),
    end=numInput(audio.duration.toFixed(1),{min:0,step:0.1});
  const chanOpts=[['all',t('audio.a02.allChannels')],
    ...audio.channels.map((_,i)=>[String(i),t('audio.a02.channelOnly',{channel:i+1})])];
  const chan=selectInput(chanOpts);
  const panel=reportPanel(()=>waveformWindowExports(
    {durationSec:audio.duration,startSec:num(start.value,0),
     endSec:num(end.value,audio.duration),
     channels:audio.channels.length,
     shownChannels:chan.value==='all'
       ?Math.min(2,audio.channels.length):1,
     sampleRate:audio.sampleRate},
    {fileName:file.name,generatedAt:new Date().toISOString()}),
    `${fileStem(file.name)}-waveform-report`,st);
  let canvas=null;
  const draw=()=>{
    const s=Math.max(0,num(start.value,0)),e=Math.min(audio.duration,num(end.value,audio.duration));
    if(!(e>s)){st.error(t('audio.a02.windowError'));panel.show();return;}
    const chans=chan.value==='all'?audio.channels:[audio.channels[Number(chan.value)]];
    canvas=waveformCanvas(trimChannels(chans,audio.sampleRate,s,e));
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',t('audio.a02.waveformWindowAria',{start:s.toFixed(1),end:e.toFixed(1)}));
    holder.replaceChildren(canvas,
      el('p',{class:'hint'},t('audio.a02.showingWindow',{start:formatDuration(s),end:formatDuration(e),duration:formatDuration(audio.duration)})));
    panel.show();
  };
  out.append(holder,
    el('div',{class:'controls'},field(t('audio.a02.windowStart'),start),field(t('audio.a02.windowEnd'),end),
      field(t('audio.common.channels'),chan),
      el('button',{class:'btn',onclick:draw},t('audio.a02.redraw')),
      el('button',{class:'btn ghost',onclick:()=>{start.value=0;end.value=audio.duration.toFixed(1);draw();}},t('audio.a02.fullFile'))),
    audio.channels.length>2?el('p',{class:'hint'},t('audio.a02.firstTwoHint',{count:audio.channels.length})):null,
    el('button',{class:'btn primary',onclick:()=>{if(!canvas){st.error(t('audio.a02.drawFirst'));return;}
      canvas.toBlob(b=>{
      if(!b){st.error(t('audio.a02.encodeFailed'));return;}
      downloadBlob(b,`${fileStem(file.name)}-waveform.png`);st.ok(t('audio.a02.pngDownloaded'));
    },'image/png');}},t('audio.a02.downloadPng')),
    panel.box,panel.downloads);
  draw();
}),
A03:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const panel=analysisPanel(audio,st);out.append(panel.wrap);
  const batch=await panel.run({analysis:true,loudness:false});
  if(!batch||!panel.wrap.isConnected)return;
  const m=await loadAnalysis(loadLevels,out);if(!m)return;
  const {peakExports}=m;
  const analysis=batch.analysis;
  const build=()=>peakExports(analysis.perChannel,{fileName:file.name,
    generatedAt:new Date().toISOString()});
  const a=build().analysis;
  const peakDb=a.overallPeakDb;
  const headroom=peakDb!==null
    ?[[t('audio.common.verdict'),a.verdict],...a.reasons.map(x=>[t('audio.common.note'),x]),
      [t('audio.a03.overallPeak'),fmtDb(peakDb)],
      [t('audio.a03.headroom'),t('audio.common.dbValue',{value:a.headroomDb.toFixed(2)})],
      [t('audio.a03.gainMinus1'),t('audio.a03.gainMinus1Value',{gain:(a.gainToMinus1Db>=0?'+':'')+a.gainToMinus1Db.toFixed(2)})],
      [t('audio.a03.gainMinus3'),t('audio.common.gainDbValue',{gain:(a.gainToMinus3Db>=0?'+':'')+a.gainToMinus3Db.toFixed(2)})],
      [t('audio.a03.crestFactor'),t('audio.a03.crestValue',{value:fmtDb(a.crestFactorDb)})],
      [t('audio.a03.silentChannels'),a.silentChannels.join(', ')||'—'],
      ...(a.channelImbalanceDb!==null
        ?[[t('audio.a03.channelImbalance'),t('audio.common.dbValue',{value:a.channelImbalanceDb.toFixed(2)})]]:[])]
    :[[t('audio.common.verdict'),a.verdict],...a.reasons.map(x=>[t('audio.common.note'),x]),
      [t('audio.a03.overallPeak'),t('audio.a03.peakSilent')]];
  const dl=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-peak-analysis.${ext}`,mime);
    st.ok(t('audio.a03.downloaded'));}},t('audio.a03.downloadAnalysis',{format:ext.toUpperCase()}));
  out.append(waveformCanvas(audio.channels),
    dataTable([t('audio.common.channel'),t('audio.a03.peakLinearHead'),t('audio.a03.peakDbfsHead'),t('audio.a03.rmsDbfsHead'),t('audio.a03.crestHead')],
      a.channels.map(c=>[c.channel,c.peakLinear?.toFixed(4)??'\u2014',
        fmtDb(c.peakDb??-Infinity),fmtDb(c.rmsDb??-Infinity),
        c.crestFactorDb===null?'\u2014':t('audio.common.dbValue',{value:c.crestFactorDb.toFixed(2)})])),
    resultTable(headroom),
    el('p',{class:'hint'},t('audio.a03.hint')),
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json'),
      dl(()=>build().csv,'csv','text/csv'),
      dl(()=>build().markdown,'md','text/markdown'),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8')));
}),
A04:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const panel=analysisPanel(audio,st);out.append(panel.wrap);
  // 0.999 / 0.99 plus -0.1, -0.3, -1 and -3 dBFS equivalents.
  const batch=await panel.run({analysis:false,loudness:false,
    clippingThresholds:[0.999,0.99,0.9886,0.966,0.8913,0.7079]});
  if(!batch||!panel.wrap.isConnected)return;
  const m=await loadAnalysis(loadLevels,out);if(!m)return;
  const {clippingExports}=m;
  const rep=clippingReport(batch.clipping);
  // Round 22 pass 21: verdict with reasons + Markdown/txt alongside the
  // existing JSON/CSV, all from one measured export builder.
  const buildReport=()=>clippingExports(rep.rows,{fileName:file.name,
    generatedAt:new Date().toISOString(),method:rep.method,
    channels:audio.channels.length,sampleRate:audio.sampleRate,
    durationSec:Math.round(audio.duration*1000)/1000});
  const clipA=buildReport().analysis;
  const dlClip=(get,ext,mime,label,status)=>el('button',{class:'btn',
    onclick:()=>{downloadText(get(),
      `${fileStem(file.name)}-clipping.${ext}`,mime);st.ok(status);}},
    label);
  out.append(waveformCanvas(audio.channels),
    resultTable([[t('audio.common.method'),rep.method],
      [t('audio.common.verdict'),clipA.verdict],
      ...clipA.reasons.map(x=>[t('audio.common.note'),x])]),
    dataTable([t('audio.a04.thresholdHead'),t('audio.a04.thresholdDbfsHead'),t('audio.a04.samplesHead'),t('audio.a04.shareHead'),t('audio.a04.longestRunHead')],
      rep.rows.map(x=>[x.threshold,x.thresholdDb.toFixed(2),
        x.count.toLocaleString(),t('audio.a04.shareValue',{value:x.percent.toFixed(4)}),
        t('audio.a04.longestRunValue',{count:x.longestRun})])),
    el('p',{class:'hint'},t('audio.a04.hint')),
    el('div',{class:'controls'},
      dlClip(()=>buildReport().json,'json','application/json',
        t('audio.common.downloadReportJson'),t('audio.a04.jsonDownloaded')),
      dlClip(()=>buildReport().csv,'csv','text/csv',
        t('audio.common.downloadReportCsv'),t('audio.a04.csvDownloaded')),
      dlClip(()=>buildReport().markdown,'md','text/markdown',
        t('audio.common.downloadReport',{format:'Markdown'}),
        t('audio.common.downloaded',{label:'Markdown'})),
      dlClip(()=>buildReport().txt,'txt','text/plain;charset=utf-8',
        t('audio.common.downloadReport',{format:'TXT'}),
        t('audio.common.downloaded',{label:'TXT'}))))
}),
A05:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const thr=numInput(-45,{min:-90,max:-6}),min=numInput(0.3,{min:0.05,step:0.05}),res=el('div',{});
  const panel=analysisPanel(audio,st);
  const detectBtn=el('button',{class:'btn primary'},t('audio.a05.detect'));
  const run=async()=>{
    if(detectBtn.disabled)return;
    const hadFocus=document.activeElement===detectBtn;detectBtn.disabled=true;
    try{
      const batch=await panel.run({analysis:false,loudness:false,
        silence:{thresholdDb:num(thr.value,-45,-90,-6),
          minSeconds:num(min.value,0.3,0.01,3600)}});
      if(!panel.wrap.isConnected)return;
      if(!batch){
        res.replaceChildren(el('p',{},
          t('audio.a05.cancelled')));
        return;
      }
      const m=await loadAnalysis(loadLevels,res);if(!m)return;
      const {silenceSummary,silenceExports}=m;
      const regions=batch.silenceRegions;
      const sum=silenceSummary(regions,audio.duration);
      const thresholdDb=num(thr.value,-45,-90,-6),minSeconds=num(min.value,0.3,0.01,3600);
      const qualityExports=silenceExports(sum,{thresholdDb,minSeconds,
        durationSec:audio.duration,fileName:file.name,
        generatedAt:new Date().toISOString()});
      res.replaceChildren(el('div',{},
        resultTable([[t('audio.common.verdict'),qualityExports.analysis.verdict],
          ...qualityExports.analysis.reasons.map(x=>[t('audio.common.note'),x]),
          [t('audio.a05.regions'),sum.count],
          [t('audio.a05.totalSilence'),t('audio.a05.totalSilenceValue',{seconds:String(sum.totalSilenceSec),pct:String(sum.silencePct),duration:formatDuration(audio.duration)})],
          [t('audio.a05.nonSilent'),t('audio.a05.nonSilentValue',{seconds:String(sum.speechSec),segments:sum.speechSegments})],
          [t('audio.a05.longest'),sum.longest?t('audio.a05.longestValue',{seconds:String(sum.longest.length),at:formatDuration(sum.longest.start)}):'—'],
          [t('audio.a05.leadingTrailing'),t('audio.a05.leadingTrailingValue',{leading:String(sum.leadingSec),trailing:String(sum.trailingSec)})],
          [t('audio.a05.speechShare'),t('audio.a05.speechShareValue',{pct:String(qualityExports.analysis.speechPct??'—')})]]),
        regions.length
          ?el('div',{},el('p',{},t('audio.a05.regionsCount',{count:regions.length,showing:regions.length>200?t('audio.a05.showingFirst200'):''})),
            dataTable([t('audio.common.start'),t('audio.common.end'),t('audio.common.length')],regions.slice(0,200)
              .map(g=>[formatDuration(g.start),formatDuration(g.end),t('audio.common.secondsValue',{seconds:(g.end-g.start).toFixed(2)})])))
          :el('p',{},t('audio.a05.noRegions')),
        el('div',{class:'controls'},
          el('button',{class:'btn',onclick:()=>{downloadText(qualityExports.csv,
            `${fileStem(file.name)}-silence.csv`,'text/csv');st.ok(t('audio.a05.regionsCsvDownloaded'));}},t('audio.a05.downloadRegionsCsv')),
          el('button',{class:'btn',onclick:()=>{downloadText(qualityExports.json,
            `${fileStem(file.name)}-silence.json`,'application/json');st.ok(t('audio.a05.reportJsonDownloaded'));}},t('audio.common.downloadReportJson')),
          ...[['md','text/markdown'],['txt','text/plain;charset=utf-8']]
            .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
              downloadText(ext==='md'?qualityExports.markdown
                :qualityExports.txt,
                `${fileStem(file.name)}-silence.${ext}`,mime);
              st.ok(t('audio.common.downloaded',{label:ext.toUpperCase()}));}},
              t('audio.common.downloadReport',{format:ext.toUpperCase()})))),
        el('p',{class:'hint'},t('audio.a05.hint'))));
    }catch(e){st.error(e.message);}
    finally{detectBtn.disabled=false;
      if(hadFocus&&detectBtn.isConnected)detectBtn.focus({preventScroll:true});}
  };
  detectBtn.onclick=run;
  const preset=selectInput([['-45',t('audio.a05.presetBalanced')],['-35',t('audio.a05.presetRoom')],
    ['-55',t('audio.a05.presetNearDigital')],['custom',t('audio.common.custom')]],'-45');
  preset.addEventListener('change',()=>{
    if(preset.value!=='custom'){thr.value=preset.value;run();}});
  thr.addEventListener('input',()=>{preset.value='custom';});
  out.append(el('div',{class:'controls'},field(t('audio.a05.presetField'),preset),
    field(t('audio.a05.thresholdField'),thr),field(t('audio.a05.minLengthField'),min),
    detectBtn),panel.wrap,res);
  await run();
}),
A06:(r,tool)=>audioTool(r,tool,async({file,audio,analysis,out,st})=>{
  const m=await loadAnalysis(loadInspect,out);if(!m)return;
  const {channelReportExports}=m;
  const extra=channelStats(audio.channels,audio.sampleRate);
  const rows=analysis.perChannel.map((p,i)=>[i===0?t('audio.a06.leftMono'):i===1?t('audio.a06.right'):t('audio.common.channelN',{channel:i+1}),fmtDb(p.peakDb),fmtDb(p.rmsDb),
    extra[i].dcOffset.toFixed(5),t('audio.a06.perSecValue',{value:Math.round(extra[i].zeroCrossingRate).toLocaleString()})]);
  const balance=audio.channels.length>=2
    ?(Number.isFinite(analysis.perChannel[0].rmsDb)&&Number.isFinite(analysis.perChannel[1].rmsDb)
      ?t('audio.common.dbValue',{value:(analysis.perChannel[0].rmsDb-analysis.perChannel[1].rmsDb).toFixed(2)})
      :t('audio.a06.balanceSilent'))
    :t('audio.a06.notApplicable');
  const stereo=stereoStats(audio.channels);
  const dcWarn=extra.some(x=>Math.abs(x.dcOffset)>0.01);
  const build=()=>channelReportExports({
    perChannel:analysis.perChannel.map((p,i)=>({peakDb:finiteOrNull(p.peakDb),
      rmsDb:finiteOrNull(p.rmsDb),dcOffset:Number(extra[i].dcOffset.toFixed(6)),
      zeroCrossingRate:Math.round(extra[i].zeroCrossingRate)})),
    correlation:analysis.correlation,
    stereo:stereo?{midRmsDb:finiteOrNull(dbfs(stereo.midRms)),
      sideRmsDb:finiteOrNull(dbfs(stereo.sideRms)),
      widthDb:finiteOrNull(stereo.widthDb),
      monoPeakDb:finiteOrNull(stereo.monoPeakDb)}:null},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const a=build().analysis;
  const dl=(get,ext,mime,label)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-channels.${ext}`,mime);
    st.ok(t('audio.common.downloaded',{label}));}},t('audio.a06.downloadReport',{label}));
  out.append(dataTable([t('audio.common.channel'),t('audio.a06.peakHead'),t('audio.a06.rmsHead'),t('audio.a06.dcOffset'),t('audio.a06.zeroCrossingHead')],rows),resultTable([
    [t('audio.common.verdict'),a.verdict],...a.reasons.map(x=>[t('audio.common.note'),x]),
    [t('audio.a06.layout'),audio.channels.length===1?t('audio.a06.mono'):audio.channels.length===2?t('audio.a06.stereo'):t('audio.a06.channelsCount',{count:audio.channels.length})],
    [t('audio.a06.correlation'),a.correlation===null?(audio.channels.length<2?t('audio.a06.correlationMono'):t('audio.a06.correlationUndefined')):t('audio.a06.correlationValue',{value:a.correlation.toFixed(3)})],
    [t('audio.a06.loudestPeak'),t('audio.a06.loudestPeakValue',{peak:fmtDb(a.loudestPeakDb),headroom:a.minHeadroomDb===null?'—':a.minHeadroomDb})],
    [t('audio.a06.balance'),balance],
    ...(stereo?[[t('audio.a06.midRms'),fmtDb(dbfs(stereo.midRms))],
      [t('audio.a06.sideRms'),fmtDb(dbfs(stereo.sideRms))],
      [t('audio.a06.stereoWidth'),Number.isFinite(stereo.widthDb)?t('audio.a06.widthValue',{value:stereo.widthDb.toFixed(2)}):t('audio.a06.widthNone')],
      [t('audio.a06.monoPeak'),t('audio.a06.monoPeakValue',{value:fmtDb(stereo.monoPeakDb)})]]:[]),
    [t('audio.a06.dcOffset'),dcWarn?t('audio.a06.dcWarn'):t('audio.a06.dcOk')]]),
   el('div',{class:'controls'},
     dl(()=>build().json,'json','application/json',t('audio.common.formatJson')),
     dl(()=>build().csv,'csv','text/csv',t('audio.common.formatCsv')),
     dl(()=>build().markdown,'md','text/markdown',t('audio.common.formatMarkdown')),
     dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('audio.common.formatText'))));
}),
A07:(r,tool)=>audioTool(r,tool,async({file,audio,analysis,out,st,registerDisposer})=>{
  const m=await loadAnalysis(loadEdit,out);if(!m)return;
  const {normalizeExports}=m;
  const preset=selectInput([['-1',t('audio.a07.presetMinus1')],
    ['-3',t('audio.a07.presetMinus3')],['-0.3',t('audio.a07.presetMinus03')],
    ['custom',t('audio.a07.presetCustom')]],'-1');
  const target=numInput(-1,{min:-24,max:0,step:0.5});
  const planBox=el('div',{});
  const rmsDb=analysis.perChannel.length
    ?Math.max(...analysis.perChannel.map(c=>c.rmsDb)):null;
  const plan=()=>normalizePlan({peakDb:analysis.peakDb,rmsDb,
    targetDb:num(target.value,NaN)});
  const buildNormalize=()=>normalizeExports({peakDb:analysis.peakDb,
    rmsDb,...plan()},{fileName:file.name,
    generatedAt:new Date().toISOString()});
  const show=()=>{try{const p=plan();const a=buildNormalize().analysis;
    planBox.replaceChildren(p.silent
      ?el('p',{role:'status',class:'status error'},t('audio.a07.silentVerdict',{verdict:a.verdict,warning:p.warning}))
      :resultTable([[t('audio.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('audio.common.note'),x]),
        [t('audio.a07.currentPeak'),fmtDb(analysis.peakDb)],
        [t('audio.a07.gain'),t('audio.a07.gainValue',{gain:(p.gainDb>0?'+':'')+p.gainDb,factor:p.gain.toFixed(3),direction:p.direction==='up'?t('audio.a07.directionUp'):p.direction==='down'?t('audio.a07.directionDown'):t('audio.a07.directionNone')})],
        [t('audio.a07.resultingPeak'),fmtDb(p.resultPeakDb)],
        [t('audio.a07.headroomAfter'),a.headroomDb===null?'—':t('audio.common.dbValue',{value:a.headroomDb.toFixed(2)})],
        [t('audio.a07.rmsAfter'),p.resultRmsDb===null?'—':fmtDb(p.resultRmsDb)],
        [t('audio.a07.exportSize'),wavSizeNote(audio)]]),
      p.warning?el('p',{role:'status',class:'status warn'},p.warning):null);
  }catch(e){planBox.replaceChildren(el('p',{role:'status',class:'status error'},e.message));}};
  preset.addEventListener('change',()=>{if(preset.value!=='custom')target.value=preset.value;show();});
  target.addEventListener('input',()=>{preset.value='custom';show();});show();
  const processed=()=>{const p=plan();
    if(p.silent)throw new Error(p.warning);
    return applyGain(audio.channels,p.gain);};
  // Round 64: voice-enhance / noise-reduction modes beside peak
  // normalize. Classical DSP from lib/media-clean.js (lazy); the
  // original player above is the "before", the processed preview
  // below is the "after", and the report is measured from the result.
  const mode=selectInput(a07ModeOptions(),'normalize');
  const strength=selectInput([['gentle',t('audio.a07.strengthGentle')],
    ['balanced',t('audio.a07.strengthBalanced')],
    ['strong',t('audio.a07.strengthStrong')]],'balanced');
  const enhanceResult=el('div',{});
  let enhanceUrl=null;
  registerDisposer(()=>{if(enhanceUrl)URL.revokeObjectURL(enhanceUrl);});
  const runBtn=el('button',{class:'btn primary'},t('audio.a07.enhanceRun'));
  runBtn.onclick=async()=>{
    if(runBtn.disabled)return;
    const hadFocus=document.activeElement===runBtn;runBtn.disabled=true;
    st.info(t('audio.a07.enhanceProcessing'));
    try{
      const m=await loadMediaClean();
      // Yield once so the processing status paints before the DSP
      // blocks the main thread on long files.
      await new Promise(resolve=>setTimeout(resolve,30));
      const {channels,report}=m.enhanceVoice(audio.channels,
        audio.sampleRate,{mode:mode.value,strength:strength.value,
          targetDb:-1});
      const blob=new Blob([encodeWav(channels,audio.sampleRate)],
        {type:'audio/wav'});
      if(enhanceUrl)URL.revokeObjectURL(enhanceUrl);
      enhanceUrl=URL.createObjectURL(blob);
      const rows=[[t('audio.a07.beforePeak'),fmtDb(report.beforePeakDb)],
        [t('audio.a07.beforeRms'),fmtDb(report.beforeRmsDb)],
        [t('audio.a07.afterPeak'),fmtDb(report.afterPeakDb)],
        [t('audio.a07.afterRms'),fmtDb(report.afterRmsDb)],
        ...(report.mode==='voice'
          ?[[t('audio.a07.gainReduction'),
             t('audio.a07.gainReductionValue',
               {max:report.maxGainReductionDb.toFixed(1),
                mean:report.meanGainReductionDb.toFixed(1)})]]:[]),
        ...(Number.isFinite(report.noiseFloorDb)
          ?[[t('audio.a07.noiseFloor'),
             t('audio.a07.noiseFloorValue',
               {value:report.noiseFloorDb.toFixed(1),
                frames:report.noiseFrames})]]:[]),
        [t('audio.a07.normalizeGain'),
         t('audio.common.gainDbValue',
           {gain:(report.normalizeGainDb>0?'+':'')
             +report.normalizeGainDb.toFixed(1)})],
        [t('audio.a07.exportSize'),wavSizeNote(audio)]];
      enhanceResult.replaceChildren(resultTable(rows),
        el('audio',{controls:true,src:enhanceUrl,class:'media-preview',
          'aria-label':t('audio.a07.enhancePreviewAria')}),
        el('div',{class:'controls'},
          el('button',{class:'btn primary',onclick:()=>
            wavDownload(channels,audio.sampleRate,
              `${fileStem(file.name)}-${report.mode==='voice'
                ?'voice-enhanced':'noise-reduced'}.wav`,st,
              t('audio.a07.enhanceDone'))},
            t('audio.a07.enhanceDownload'))));
      st.ok(t('audio.a07.enhanceDone'));
    }catch(e){st.error(e.message);}
    finally{runBtn.disabled=false;
      if(hadFocus&&runBtn.isConnected)runBtn.focus({preventScroll:true});}
  };
  const enhanceBox=el('div',{hidden:true},
    el('div',{class:'controls'},
      field(t('audio.a07.strengthField'),strength),runBtn),
    enhanceResult,
    el('p',{class:'hint'},t('audio.a07.enhanceLimits')));
  const normalizeBox=el('div',{},planBox,
   el('div',{class:'controls'},field(t('audio.a07.ceilingPreset'),preset),
   field(t('audio.a07.targetPeakField'),target),
   el('button',{class:'btn primary',onclick:()=>{
     try{const p=plan();if(p.silent){st.error(p.warning);return;}
       wavDownload(processed(),audio.sampleRate,
         `${fileStem(file.name)}-normalized.wav`,st,
         t('audio.a07.normalizedStatus',{target:String(p.targetDb),gain:(p.gainDb>0?'+':'')+p.gainDb}));
     }catch(e){st.error(e.message);}
   }},t('audio.a07.normalizeDownload')),
   ...[['json','application/json'],['csv','text/csv'],
     ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
     .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
       try{const ex=buildNormalize();
         downloadText(ext==='md'?ex.markdown:ex[ext],
           `${fileStem(file.name)}-normalize-plan.${ext}`,mime);
         st.ok(t('audio.a07.planDownloaded',{format:ext.toUpperCase()}));
       }catch(e){st.error(e.message);}}},
       t('audio.a07.downloadPlan',{format:ext.toUpperCase()})))),
   previewPlayer(()=>{try{return processed();}catch{return audio.channels;}},
     audio.sampleRate,st,registerDisposer),
   el('p',{class:'hint'},t('audio.a07.hint')));
  mode.addEventListener('change',()=>{
    const enhancing=mode.value!=='normalize';
    normalizeBox.hidden=enhancing;enhanceBox.hidden=!enhancing;});
  out.append(el('div',{class:'controls'},
    field(t('audio.a07.modeField'),mode)),normalizeBox,enhanceBox);
},a07ModeIntro),
A08:(r,tool)=>audioTool(r,tool,async({file,audio,out,st,registerDisposer})=>{
  const m=await loadAnalysis(loadEdit,out);if(!m)return;
  const {trimExports}=m;
  const start=numInput(0,{min:0,step:0.1}),end=numInput(audio.duration.toFixed(1),{min:0,step:0.1});
  const clickSets=selectInput([['start',t('audio.a08.clickStart')],['end',t('audio.a08.clickEnd')]],'start');
  const fadeMs=numInput(10,{min:0,max:5000,step:5});
  const planBox=el('div',{});
  const plan=()=>trimPlan({duration:audio.duration,
    start:num(start.value,NaN),end:num(end.value,NaN),
    channels:audio.channels.length,sampleRate:audio.sampleRate,
    fadeMs:num(fadeMs.value,NaN)});
  const buildTrim=()=>trimExports({durationSec:audio.duration,...plan(),
    channels:audio.channels.length,sampleRate:audio.sampleRate,
    requestedFadeSec:num(fadeMs.value,NaN)/1000},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const show=()=>{try{const p=plan();const a=buildTrim().analysis;
    planBox.replaceChildren(resultTable([
      [t('audio.common.verdict'),a.verdict],...a.reasons.map(x=>[t('audio.common.note'),x]),
      [t('audio.a08.keeping'),t('audio.a08.keepingValue',{kept:String(p.keptSec),duration:audio.duration.toFixed(2),pct:String(p.keptPercent)})],
      [t('audio.a08.removing'),t('audio.a08.removingValue',{seconds:String(p.removedSec)})],
      [t('audio.a08.removedSplit'),t('audio.a08.removedSplitValue',{before:String(a.removedBeforeSec),after:String(a.removedAfterSec)})],
      [t('audio.a08.wavExportSize'),t('audio.a08.aboutSize',{size:formatBytes(p.wavBytes)})],
      [t('audio.a08.edgeFade'),p.fadeSec>0?t('audio.a08.edgeFadeValue',{ms:Math.round(p.fadeSec*1000),clamped:p.fadeClamped?t('audio.a08.clampedPart'):''}):t('audio.a08.noneClick')]]));
  }catch(e){planBox.replaceChildren(el('p',{role:'status',class:'status error'},e.message));}};
  [start,end,fadeMs].forEach(i=>i.addEventListener('input',show));show();
  const wave=waveformCanvas(audio.channels);
  wave.title=t('audio.a08.waveformTitle');
  wave.addEventListener('click',e=>{
    const rect=wave.getBoundingClientRect();
    if(rect.width>0){const t=((e.clientX-rect.left)/rect.width*audio.duration).toFixed(1);
      if(clickSets.value==='end')end.value=t;else start.value=t;show();}
  });
  const processed=()=>{const p=plan();
    const cut=trimChannels(audio.channels,audio.sampleRate,p.start,p.end);
    return p.fadeSec>0?fadeChannels(cut,audio.sampleRate,
      {fadeIn:p.fadeSec,fadeOut:p.fadeSec,curve:'equal-power'}):cut;};
  out.append(wave,el('p',{class:'hint'},t('audio.a08.clickHint')),
   el('div',{class:'controls'},field(t('audio.a08.startField'),start),field(t('audio.a08.endField'),end),
   field(t('audio.a08.waveformClickField'),clickSets),field(t('audio.a08.edgeFadeField'),fadeMs),
   el('button',{class:'btn primary',onclick:()=>{
     try{const p=plan();
       wavDownload(processed(),audio.sampleRate,
         `${fileStem(file.name)}-${p.start}s-${p.end}s.wav`,st,
         t('audio.a08.segmentExported',{seconds:String(p.keptSec),fades:p.fadeSec>0?t('audio.a08.fadesPart',{ms:Math.round(p.fadeSec*1000)}):''}));
     }catch(e){st.error(e.message);}
   }},t('audio.a08.trimDownload')),
   ...[['json','application/json'],['csv','text/csv'],
     ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
     .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
       try{const ex=buildTrim();
         downloadText(ext==='md'?ex.markdown:ex[ext],
           `${fileStem(file.name)}-trim-plan.${ext}`,mime);
         st.ok(t('audio.a08.planDownloaded',{format:ext.toUpperCase()}));
       }catch(e){st.error(e.message);}}},
       t('audio.a08.downloadPlan',{format:ext.toUpperCase()})))),planBox,
   previewPlayer(()=>{try{return processed();}catch{return audio.channels;}},
     audio.sampleRate,st,registerDisposer));
}),
A09:(r,tool)=>audioTool(r,tool,async({file,audio,out,st,registerDisposer})=>{
  const m=await loadAnalysis(loadEdit,out);if(!m)return;
  const {fadeExports}=m;
  const fi=numInput(1,{min:0,step:0.1}),fo=numInput(1,{min:0,step:0.1});
  const curve=selectInput([['linear',t('audio.a09.curveLinear')],['equal-power',t('audio.a09.curveEqualPower')],
    ['s-curve',t('audio.a09.curveSCurve')]]);
  const depth=selectInput([['16',t('audio.a09.depth16')],['24',t('audio.a09.depth24')]]);
  const planEl=el('p',{class:'hint'},'');
  const plan=()=>fadePlan({duration:audio.duration,
    fadeIn:num(fi.value,NaN),fadeOut:num(fo.value,NaN),curve:curve.value,
    channels:audio.channels.length,sampleRate:audio.sampleRate,
    bitDepth:Number(depth.value)});
  const panel=reportPanel(()=>{const p=plan();
    return fadeExports({durationSec:audio.duration,...p},
      {fileName:file.name,generatedAt:new Date().toISOString()});},
    `${fileStem(file.name)}-fade-plan`,st);
  const showPlan=()=>{panel.show();try{const p=plan();
    planEl.textContent=t('audio.a09.planLine',{fadeIn:String(p.fadeInSec),fadeOut:String(p.fadeOutSec),
      curve:p.curve==='equal-power'?t('audio.a09.curveNameEqualPower'):p.curve==='s-curve'?t('audio.a09.curveNameSCurve'):t('audio.a09.curveNameLinear'),
      fullLevel:String(p.fullLevelSec)})+
      (p.overlapSec?t('audio.a09.overlapPart',{overlap:String(p.overlapSec),gain:String(p.midpointGain)}):'')+
      (p.clamped?t('audio.a09.clampedPart'):'')+
      (p.wavBytes?t('audio.a09.wavPart',{size:formatBytes(p.wavBytes)}):'');
  }catch(e){planEl.textContent=e.message;}};
  [fi,fo].forEach(i=>i.addEventListener('input',showPlan));
  curve.addEventListener('change',showPlan);
  depth.addEventListener('change',showPlan);showPlan();
  const preset=(label,a,b)=>el('button',{class:'btn small',
    onclick:()=>{fi.value=a;fo.value=b;showPlan();}},label);
  const faded=()=>{plan();return fadeChannels(audio.channels,audio.sampleRate,
    {fadeIn:num(fi.value,0,0),fadeOut:num(fo.value,0,0),curve:curve.value});};
  out.append(el('p',{class:'hint'},t('audio.a09.durationHint',{duration:formatDuration(audio.duration)})),
   el('div',{class:'controls'},field(t('audio.a09.fadeInField'),fi),field(t('audio.a09.fadeOutField'),fo),
   field(t('audio.a09.curveField'),curve),field(t('audio.a09.exportDepthField'),depth),
   el('button',{class:'btn primary',onclick:()=>{
     try{wavDownload(faded(),audio.sampleRate,
       `${fileStem(file.name)}-faded.wav`,st,t('audio.a09.fadesApplied'),
       Number(depth.value));}
     catch(e){st.error(e.message);}
   }},t('audio.a09.applyDownload'))),
   el('div',{class:'controls'},preset(t('audio.a09.preset0505'),0.5,0.5),
     preset(t('audio.a09.preset23'),2,3),preset(t('audio.a09.presetOutOnly'),0,5),
     preset(t('audio.a09.presetNone'),0,0)),
   planEl,panel.box,panel.downloads,
   previewPlayer(faded,audio.sampleRate,st,registerDisposer),
   el('p',{class:'hint'},t('audio.a09.previewHint')));
}),
A10:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const m=await loadAnalysis(loadEdit,out);if(!m)return;
  const {wavConvertExports}=m;
  const depth=selectInput([['16',t('audio.a10.depth16')],['24',t('audio.a10.depth24')]]);
  const layout=selectInput([['keep',t('audio.a10.keepChannels',{count:audio.channels.length})],
    ['mono',t('audio.a10.monoMixdown')]]);
  const rate=selectInput([['keep',t('audio.a10.keepRate',{rate:String(audio.sampleRate)})],
    ['48000',t('audio.a10.rate48000')],['44100',t('audio.a10.rate44100')],['32000',t('audio.a10.rate32000')],['16000',t('audio.a10.rate16000')]]);
  const convertBtn=el('button',{class:'btn primary'},t('audio.a10.convertDownload'));
  const convert=async()=>{
    if(convertBtn.disabled)return;
    const hadFocus=document.activeElement===convertBtn;convertBtn.disabled=true;
    try{await convertInner();}finally{convertBtn.disabled=false;
      if(hadFocus&&convertBtn.isConnected)convertBtn.focus({preventScroll:true});}
  };
  const convertInner=async()=>{
    let chans=layout.value==='mono'?mixdownMono(audio.channels):audio.channels;
    let sr=audio.sampleRate,engine=t('audio.a10.engineNone');
    const target=rate.value==='keep'?sr:Number(rate.value);
    if(target!==sr){
      // Prefer the browser resampler via OfflineAudioContext; fall back to
      // labelled linear interpolation (no anti-alias filter) if unavailable.
      try{
        const len=Math.max(1,Math.round(chans[0].length*target/sr));
        const off=new OfflineAudioContext(chans.length,len,target);
        const buf=off.createBuffer(chans.length,chans[0].length,sr);
        chans.forEach((ch,i)=>buf.copyToChannel(Float32Array.from(ch),i));
        const src=off.createBufferSource();src.buffer=buf;src.connect(off.destination);src.start();
        const rendered=await off.startRendering();
        chans=Array.from({length:rendered.numberOfChannels},(_,i)=>rendered.getChannelData(i));
        engine=t('audio.a10.engineBrowser');
      }catch{chans=resampleLinear(chans,sr,target);
        engine=t('audio.a10.engineLinear');}
      sr=target;
    }
    const bits=Number(depth.value);
    try{
      const bytes=encodeWav(chans,sr,{bitDepth:bits});
      downloadBlob(new Blob([bytes],{type:'audio/wav'}),`${fileStem(file.name)}.wav`);
      st.ok(t('audio.a10.wavExported',{bits:String(bits),rate:String(sr),channels:chans.length,size:formatBytes(bytes.length),engine}));
    }catch(e){st.error(e.message);}
  };
  convertBtn.onclick=convert;
  const panel=reportPanel(()=>wavConvertExports(
    {durationSec:audio.duration,sourceRate:audio.sampleRate,
     targetRate:rate.value==='keep'?null:Number(rate.value),
     sourceChannels:audio.channels.length,
     outputChannels:layout.value==='mono'?1:audio.channels.length,
     bitDepth:Number(depth.value),sourceBytes:file.size},
    {fileName:file.name,generatedAt:new Date().toISOString()}),
    `${fileStem(file.name)}-wav-convert-plan`,st);
  [depth,layout,rate].forEach(i=>i.addEventListener('change',panel.show));
  out.append(el('p',{},t('audio.a10.intro')),
   el('div',{class:'controls'},field(t('audio.a10.bitDepthField'),depth),field(t('audio.common.channels'),layout),
     field(t('audio.a10.sampleRateField'),rate),
     convertBtn),
   resultTable([[t('audio.a10.source'),file.name],
     [t('audio.a10.decoded'),t('audio.a10.decodedValue',{rate:String(audio.sampleRate),channels:audio.channels.length,duration:formatDuration(audio.duration)})],
     [t('audio.a10.exportSizeDecoded'),wavSizeNote(audio)]]),
   panel.box,panel.downloads);
  panel.show();
}),
A11:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const panel=analysisPanel(audio,st);out.append(panel.wrap);
  const batch=await panel.run({analysis:true,loudness:true});
  if(!batch||!panel.wrap.isConnected)return;
  const m=await loadAnalysis(loadReport,out);if(!m)return;
  const {loudnessExports,loudnessTargetPlan}=m;
  const analysis=batch.analysis,loud=batch.loudness;
  // Round 22 pass 21: measured verdict with reasons + 4-format exports.
  const loudInput={integratedLufs:Number.isFinite(loud.integratedLufs)
      ?loud.integratedLufs:null,
    momentaryMaxLufs:Number.isFinite(loud.momentaryMaxLufs)
      ?loud.momentaryMaxLufs:null,
    shortTermMaxLufs:Number.isFinite(loud.shortTermMaxLufs)
      ?loud.shortTermMaxLufs:null,
    peakDb:Number.isFinite(analysis.peakDb)?analysis.peakDb:null,
    rmsDbPerChannel:analysis.perChannel.map(x=>Number.isFinite(x.rmsDb)
      ?x.rmsDb:null),
    gatedBlockCount:loud.gatedBlockCount,blockCount:loud.blockCount,
    relativeGateLufs:loud.relativeGateLufs,sampleRate:loud.sampleRate};
  const buildLoud=()=>loudnessExports(loudInput,{fileName:file.name,
    generatedAt:new Date().toISOString()});
  const loudA=buildLoud().analysis;
  out.append(resultTable([
  [t('audio.common.verdict'),loudA.verdict],
  ...loudA.reasons.map(x=>[t('audio.common.note'),x]),
  [t('audio.common.integrated'),fmtLufs(loud.integratedLufs)],
  [t('audio.a11.momentary'),fmtLufs(loud.momentaryMaxLufs)],
  [t('audio.a11.shortTerm'),fmtLufs(loud.shortTermMaxLufs)],
  [t('audio.a11.samplePeak'),fmtDb(analysis.peakDb)],
  [t('audio.a11.rmsPerChannel'),analysis.perChannel.map(p=>fmtDb(p.rmsDb)).join(' / ')],
  [t('audio.a11.sampleRateUsed'),t('audio.a11.sampleRateValue',{rate:String(loud.sampleRate)})],
  [t('audio.common.method'),t('audio.a11.methodIntro')+
    t('audio.a11.gatedBlocks',{gated:loud.gatedBlockCount,total:loud.blockCount})+
    (loud.relativeGateLufs===null?t('audio.a11.gateNone'):t('audio.a11.gateValue',{gate:loud.relativeGateLufs.toFixed(1)}))+
    t('audio.a11.methodOutro')],
  [t('audio.a11.honesty'),t('audio.a11.honestyText')],
  [t('audio.common.headroom0'),Number.isFinite(analysis.peakDb)?t('audio.common.dbValue',{value:Math.abs(analysis.peakDb).toFixed(2)}):'—']]),
  el('h3',{},t('audio.common.gainTargetsHeading')),
  dataTable([t('audio.common.targetHead'),t('audio.common.gainNeededHead'),t('audio.common.resultingPeakHead'),t('audio.common.whatItMeansHead')],
    loudnessTargetPlan({integratedLufs:loud.integratedLufs,peakDb:analysis.peakDb})
      .map(x=>[t('audio.common.targetValue',{label:x.label,target:String(x.targetLufs)}),
        x.gainDb===null?'—':t('audio.common.gainDbValue',{gain:(x.gainDb>0?'+':'')+x.gainDb}),
        x.resultingPeakDb===null?'—':t('audio.common.peakDbfsValue',{value:String(x.resultingPeakDb)}),x.verdict])),
  el('p',{class:'hint'},t('audio.common.loudnessHint')),
  el('div',{class:'controls'},
    ...[['json','application/json','JSON'],['csv','text/csv','CSV'],
        ['md','text/markdown','Markdown'],
        ['txt','text/plain;charset=utf-8','TXT']]
      .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
        const ex=buildLoud();
        downloadText(ext==='md'?ex.markdown:ex[ext],
          `${fileStem(file.name)}-loudness.${ext}`,mime);
        st.ok(ext==='json'?t('audio.a11.downloaded')
          :t('audio.common.downloaded',{label}));}},
        ext==='json'?t('audio.a11.downloadReport')
          :t('audio.common.downloadReport',{format:label})))));
}),
A12:(r,tool)=>audioTool(r,tool,async({file,audio,out,st})=>{
  const panel=analysisPanel(audio,st);out.append(panel.wrap);
  const batch=await panel.run({analysis:true,loudness:true,
    clippingThresholds:[0.999]});
  if(!batch||!panel.wrap.isConnected)return;
  const m=await loadAnalysis(loadReport,out);if(!m)return;
  const {audioQualityExports,loudnessTargetPlan}=m;
  const analysis=batch.analysis,clip=batch.clipping[0],loud=batch.loudness;
  const report={tool:'Finalora A12 Audio Quality Report',generatedAt:new Date().toISOString(),
    file:{name:file.name,type:file.type,sizeBytes:file.size},durationSec:audio.duration,
    decodedSampleRate:audio.sampleRate,channels:audio.channels.length,
    analysisEngine:batch.label,
    decoding:'WebAudio decodeAudioData on the main thread; analysis engine as labelled',
    peakDbfs:finiteOrNull(analysis.peakDb),rmsDbfs:analysis.perChannel.map(p=>finiteOrNull(p.rmsDb)),
    clippingSamples:clip.count,
    loudness:{integratedLufs:finiteOrNull(loud.integratedLufs),
      momentaryMaxLufs:finiteOrNull(loud.momentaryMaxLufs),
      shortTermMaxLufs:finiteOrNull(loud.shortTermMaxLufs),
      method:'ITU-R BS.1770 K-weighting + gating (400 ms blocks, 75% overlap, absolute gate −70 LUFS, relative gate −10 LU, −0.691 offset); coefficients computed for the decoded sample rate; unit-tested against EBU Tech 3341-style reference signals within ±0.3 LU',
      sampleRateUsed:loud.sampleRate,channelWeights:loud.channelWeights,
      gatedBlocks:loud.gatedBlockCount,totalBlocks:loud.blockCount,
      relativeGateLufs:finiteOrNull(loud.relativeGateLufs)},
    limitations:'Loudness is a BS.1770 measurement of the browser-decoded signal (decode resampling included), not a certified broadcast meter. Null levels mean silence or below-gate (−∞). Peak is sample peak, not true-peak. Codec tags and original sample rate are not exposed by browser decoding.'};
  // Verdict/exports from the same measured facts recorded in the report
  // (null = silence/below gate); the full JSON keeps every existing field
  // and gains the verdict, Markdown/CSV come from the export builder.
  const qualityExports=audioQualityExports({peakDbfs:report.peakDbfs,
    clippingSamples:clip.count,integratedLufs:report.loudness.integratedLufs,
    momentaryMaxLufs:report.loudness.momentaryMaxLufs,
    shortTermMaxLufs:report.loudness.shortTermMaxLufs,
    rmsDbfs:report.rmsDbfs,durationSec:audio.duration,
    channels:audio.channels.length},
    {fileName:file.name,generatedAt:report.generatedAt});
  const v=qualityExports.verdict;
  // The verdict builder forwards null levels into loudnessTargetPlan,
  // where Number(null)===0 would invent target gains for silence.
  // Recompute with a NaN sentinel so unmeasurable stays unmeasurable
  // in the UI table and in the downloaded JSON alike.
  v.targets=loudnessTargetPlan({
    integratedLufs:report.loudness.integratedLufs??NaN,
    peakDb:report.peakDbfs??NaN});
  report.verdict=v;
  const verdictClass=v.verdict.startsWith('Passed')?'ok'
    :v.verdict.startsWith('Failed')?'error':'warn';
  const dbOrDash=x=>x===null?t('audio.a12.notMeasurable'):t('audio.common.dbValue',{value:String(x)});
  out.append(waveformCanvas(audio.channels),
   el('p',{role:'status',class:'status '+verdictClass},t('audio.a12.verdictLine',{verdict:v.verdict})),
   ...(v.reasons.length?[el('ul',{'aria-label':t('audio.a12.reasonsAria')},
     v.reasons.map(r=>el('li',{},r)))]:[]),
   resultTable([[t('audio.a12.peak'),fmtDb(analysis.peakDb)],
    [t('audio.a12.clippingSamples'),clip.count],
    [t('audio.common.integrated'),fmtLufs(loud.integratedLufs)],
    [t('audio.a12.momentaryShort'),t('audio.a12.momentaryShortValue',{momentary:fmtLufs(loud.momentaryMaxLufs),shortTerm:fmtLufs(loud.shortTermMaxLufs)})],
    [t('audio.common.headroom0'),dbOrDash(v.headroomDb)],
    [t('audio.a12.crestFactor'),dbOrDash(v.crestFactorDb)],
    [t('audio.a12.shortMinusIntegrated'),v.loudnessRangeDb===null?t('audio.a12.notMeasurable'):t('audio.a12.luValue',{value:String(v.loudnessRangeDb)})],
    [t('audio.a12.plainGainTargets'),v.plainGainTargets===null?t('audio.a12.notMeasurable'):t('audio.a12.plainGainTargetsValue',{count:v.plainGainTargets,total:v.targetCount})]],
    t('audio.a12.measurementsCaption')),
   ...(Number.isFinite(loud.integratedLufs)
     ?[el('h3',{},t('audio.common.gainTargetsHeading')),
       dataTable([t('audio.common.targetHead'),t('audio.common.gainNeededHead'),t('audio.common.resultingPeakHead'),t('audio.common.whatItMeansHead')],
         v.targets.map(x=>[t('audio.common.targetValue',{label:x.label,target:String(x.targetLufs)}),
           x.gainDb===null?'—':t('audio.common.gainDbValue',{gain:(x.gainDb>0?'+':'')+x.gainDb}),
           x.resultingPeakDb===null?'—':t('audio.common.peakDbfsValue',{value:String(x.resultingPeakDb)}),x.verdict]),
         t('audio.common.gainTargetsHeading')),
       el('p',{class:'hint'},t('audio.common.loudnessHint'))]
     :[el('p',{class:'hint'},t('audio.a12.targetsHidden'))]),
   el('p',{class:'hint'},report.limitations),
   el('div',{class:'controls'},
    el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),`${fileStem(file.name)}-audio-report.json`,'application/json');st.ok(t('audio.a12.fullJsonDownloaded'));}},t('audio.a12.downloadFullJson')),
    el('button',{class:'btn',onclick:()=>{downloadText(qualityExports.markdown+'\n## Full measurement limitations\n\n'+report.limitations+'\n',`${fileStem(file.name)}-audio-report.md`,'text/markdown');st.ok(t('audio.a12.markdownDownloaded'));}},t('audio.a12.downloadMarkdown')),
    el('button',{class:'btn',onclick:()=>{downloadText(qualityExports.csv,`${fileStem(file.name)}-audio-report.csv`,'text/csv');st.ok(t('audio.a12.csvDownloaded'));}},t('audio.a12.downloadCsv')),
    el('button',{class:'btn',onclick:()=>{downloadText(qualityExports.txt+'\nFull measurement limitations\n\n'+report.limitations+'\n',`${fileStem(file.name)}-audio-report.txt`,'text/plain;charset=utf-8');st.ok(t('audio.a12.txtDownloaded'));}},t('audio.a12.downloadTxt'))));
}),
};
