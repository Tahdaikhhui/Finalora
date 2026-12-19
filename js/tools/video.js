import {el,filePicker,statusBox,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,formatBytes} from '../ui.js';
import {formatDuration,aspectRatio,num,fileStem} from '../lib/text.js';
import {PRESET_VERSION} from '../lib/presets.js';
import {t} from '../lib/i18n.js';
// Lazy catalogue: only this studio imports it (off homepage graph).
import '../lib/i18n-video.js';
import {createLazyLoader} from '../lib/load-module.js';
import {formatLimitMB} from '../lib/format.js';
import {sessionFiles,checkSessionFile,isSameSessionFile,
  sessionBanner,watchToolMount} from '../lib/session-file.js';
// V10-only modules (export-engine ladder + capability probes) load only
// when a video is opened in V10, not with the whole Video studio.
// createLazyLoader retries with backoff and never caches a rejection,
// so the Retry button below can genuinely recover.
const loadV10=createLazyLoader(async()=>{
  const [plan,caps,encode]=await Promise.all([
    import('../lib/v10-plan.js'),import('../lib/capabilities.js'),
    import('../lib/video-analysis-encode.js')]);
  return {...plan,...caps,...encode};});
// Round 30: verdict/report builders (~55 KB raw) and image-math load
// only when a file is picked in a tool that needs them (V11 on
// tool open), split by tool group, instead of shipping with every Video
// Studio open. Successful loads are cached; failures are not, so
// the Retry in loadAnalysis genuinely retries (Round 28/29 pattern).
// presets.js stays static: it is already on the homepage graph.
const loadInspect=createLazyLoader(()=>import('../lib/video-analysis-inspect.js'));
const loadGeometry=createLazyLoader(()=>import('../lib/video-analysis-geometry.js'));
const loadFrames=createLazyLoader(()=>import('../lib/video-analysis-frames.js'));
const loadEncode=createLazyLoader(()=>import('../lib/video-analysis-encode.js'));
const loadOverlay=createLazyLoader(()=>import('../lib/video-analysis-overlay.js'));
const loadImageMath=createLazyLoader(()=>import('../lib/image-math.js'));
// Round 64: privacy metadata cleaning (MP4/MOV box strip) loads only
// when asked for in V01, not with the Video Studio.
const loadMediaClean=createLazyLoader(()=>import('../lib/media-clean.js'));
const mergeLoaders=(a,b)=>createLazyLoader(async()=>{
  const [x,y]=await Promise.all([a(),b()]);return {...x,...y};});
const loadInspectMath=mergeLoaders(loadInspect,loadImageMath);
const loadGeometryMath=mergeLoaders(loadGeometry,loadImageMath);
const loadEncodeMath=mergeLoaders(loadEncode,loadImageMath);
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

const MAX_CANVAS_PIXELS=64*1024*1024; // beyond this, canvas allocation commonly fails
function loadVideo(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),v=document.createElement('video');
    let settled=false;
    const fail=msg=>{if(settled)return;settled=true;clearTimeout(timer);
      URL.revokeObjectURL(url);v.removeAttribute('src');reject(new Error(msg));};
    const timer=setTimeout(()=>fail(t('video.common.errLoadTimeout')),30000);
    v.preload='metadata';v.muted=true;v.playsInline=true;v.controls=true;v.className='media-preview';v.setAttribute('aria-label',t('video.common.previewAria'));
    v.onloadedmetadata=async()=>{
      if(!v.videoWidth||!v.videoHeight)
        return fail(t('video.common.errNoVideoTrack'));
      // MediaRecorder-produced WebM often reports duration=Infinity until a
      // seek to the end forces the browser to compute it.
      if(v.duration===Infinity){
        try{await new Promise(res=>{
          const done=()=>{v.removeEventListener('durationchange',done);res();};
          v.addEventListener('durationchange',done);
          setTimeout(done,3000);
          v.currentTime=Number.MAX_SAFE_INTEGER;
        });v.currentTime=0;}catch{/* duration may stay Infinity; tools guard */}
      }
      if(settled)return;settled=true;clearTimeout(timer);resolve({video:v,url});
    };
    v.onerror=()=>fail(t('video.common.errDecode'));
    v.src=url;
  });
}
const durText=v=>Number.isFinite(v.duration)
  ?t('video.common.durationValue',{duration:formatDuration(v.duration),seconds:v.duration.toFixed(2)}):t('video.common.unknownDuration');
const meta=(file,v,bitrateMbps)=>[[t('video.common.file'),file.name],[t('video.common.containerType'),file.type||t('video.common.unknownType')],
 [t('video.common.fileSize'),formatBytes(file.size)],[t('video.common.duration'),durText(v)],
 [t('video.common.resolution'),t('video.common.dimensions',{width:String(v.videoWidth),height:String(v.videoHeight)})],[t('video.common.aspectRatio'),aspectRatio(v.videoWidth,v.videoHeight)],
 [t('video.common.orientation'),v.videoWidth>v.videoHeight?t('video.common.landscape'):v.videoWidth<v.videoHeight?t('video.common.portrait'):t('video.common.square')],
 [t('video.common.avgBitrate'),Number.isFinite(v.duration)&&v.duration>0
   ?t('video.common.mbpsValue',{value:bitrateMbps(file.size,v.duration).toFixed(2)}):t('video.common.bitrateUnknown')],
 [t('video.common.codecFrameRate'),t('video.common.codecNote')]];
function seek(v,time){
  return new Promise((resolve,reject)=>{
    const target=Number.isFinite(v.duration)
      ?Math.min(Math.max(0,time),Math.max(0,v.duration-0.05)):Math.max(0,time);
    if(Math.abs(v.currentTime-target)<0.001&&v.readyState>=2)return resolve();
    const timer=setTimeout(()=>{cleanup();
      // Accept seek timeout only if playhead is near target (no silent
      // wrong-frame capture, no hang).
      if(Math.abs(v.currentTime-target)<0.25)resolve();
      else reject(new Error(t('video.common.errSeekTimeout',{target:target.toFixed(1),playhead:v.currentTime.toFixed(1)})));
    },5000);
    const cleanup=()=>{clearTimeout(timer);v.removeEventListener('seeked',onSeeked);v.removeEventListener('error',onError);};
    const onSeeked=()=>{cleanup();resolve();};
    const onError=()=>{cleanup();reject(new Error(t('video.common.errSeekFailed')));};
    v.addEventListener('seeked',onSeeked);v.addEventListener('error',onError);
    v.currentTime=target;
  });
}
function frameCanvas(v,w=v.videoWidth,h=v.videoHeight){
  w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));
  if(w*h>MAX_CANVAS_PIXELS)throw new Error(t('video.common.errFrameTooLarge',{width:String(w),height:String(h)}));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  c.getContext('2d').drawImage(v,0,0,w,h);return c;
}
const canvasBlob=(c,type='image/png',q)=>new Promise((res,rej)=>
  c.toBlob(b=>b?res(b):rej(new Error(t('video.common.errImageEncoding'))),type,q));
// Run an async handler with the button disabled; surface errors in status.
function busy(btn,st,fn){
  return async()=>{if(btn.disabled)return;
    // Disabling the focused button drops keyboard focus to <body>;
    // remember and restore it when the work finishes.
    const hadFocus=document.activeElement===btn;btn.disabled=true;
    try{await fn();}catch(e){st.error(e.message);}
    finally{btn.disabled=false;
      if(hadFocus&&btn.isConnected)btn.focus({preventScroll:true});}};
}
// Live verdict panel + 4-format downloads; build() returns reportExports.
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
      body.replaceChildren(resultTable([[t('video.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('video.common.note'),x])]));
      if(a.verdict!==lastVerdict){lastVerdict=a.verdict;
        live.textContent=`${label}: ${a.verdict}`;}
    }catch(e){lastVerdict=null;
      if(e.message!==lastError){lastError=e.message;
        body.replaceChildren(
          el('p',{role:'status',class:'status error'},e.message));}}};
  const dl=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${stem}.${ext}`,mime);
      st.ok(t('video.common.planDownloaded',{label,format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('video.common.planDownloadButton',{label:label.toLowerCase(),format:ext.toUpperCase()}));
  const downloads=el('div',{class:'controls'},
    dl(()=>build().json,'json','application/json'),
    dl(()=>build().csv,'csv','text/csv'),
    dl(()=>build().markdown,'md','text/markdown'),
    dl(()=>build().txt,'txt','text/plain;charset=utf-8'));
  return {box,show,downloads};
}
function checkTime(value,video,label=t('video.common.timestamp')){
  const seconds=Number(value);
  if(!Number.isFinite(seconds)||seconds<0)throw new Error(t('video.common.errTimestampNumber',{label}));
  if(Number.isFinite(video.duration)&&seconds>video.duration)
    throw new Error(t('video.common.errBeyondDuration',{label,seconds:String(seconds),duration:video.duration.toFixed(2)}));
  return seconds;
}
// --- Round 8 pure logic (Node-testable; no browser globals) ---
// V05 frame stepping. Browsers seek approximately (keyframe/container
// dependent), so a "frame step" is 1/fps of media time at the fps the
// user declares — never claimed frame-accurate.
export function frameStepSeconds(fps){
  const f=Number(fps);
  if(!Number.isFinite(f)||f<1||f>240)
    throw new Error(t('video.v05.errFrameRate'));
  return 1/f;
}
export function stepTimestamp(current,deltaSec,duration){
  const c=Number(current),d=Number(deltaSec);
  if(!Number.isFinite(c)||c<0)throw new Error(t('video.v05.errCurrentTimestamp'));
  if(!Number.isFinite(d))throw new Error(t('video.v05.errStepNumber'));
  let next=c+d;
  if(Number.isFinite(duration)&&duration>0)next=Math.min(next,Math.max(0,duration-0.001));
  return Math.round(Math.max(0,next)*1000)/1000;
}
export function scaledFrameSize(width,height,scalePct){
  const w=Number(width),h=Number(height),s=Number(scalePct);
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)
    throw new Error(t('video.v05.errSourceSize'));
  if(!Number.isFinite(s)||s<5||s>200)
    throw new Error(t('video.v05.errOutputScale'));
  return {width:Math.max(1,Math.round(w*s/100)),
    height:Math.max(1,Math.round(h*s/100)),scalePct:s};
}
export function formatTimestampTenths(sec){
  const t=Number(sec);
  if(!Number.isFinite(t)||t<0)return '—';
  const totalTenths=Math.round(t*10),m=Math.floor(totalTenths/600),
    s=Math.floor(totalTenths%600/10),tenth=totalTenths%10;
  return `${m}:${String(s).padStart(2,'0')}.${tenth}`;
}
// V06 title layout, 1280×720: 5% safe inset; badge box is approximate.
export function thumbnailLayout({position='bottom',textScale=1,barOpacity=0.55}={}){
  if(!['bottom','top','center'].includes(position))
    throw new Error(t('video.v06.errTitlePosition'));
  const scale=num(textScale,1,0.6,1.6),opacity=num(barOpacity,0.55,0,0.9);
  const barH=Math.round(160*Math.min(scale,1.25));
  const barY=position==='top'?0:position==='center'?Math.round((720-barH)/2):720-barH;
  return {width:1280,height:720,position,barY,barH,barOpacity:opacity,
    textY:barY+barH/2,baseFont:Math.round(64*scale),maxTextWidth:1200,
    safe:{x:64,y:36,width:1152,height:648},
    badgeZone:{x:1280-180,y:720-64,width:164,height:48}};
}
// V07 contact-sheet sampling window + labels.
export function contactSheetTimes({duration,count,startPct=0,endPct=100}={}){
  const d=Number(duration),n=Math.floor(Number(count));
  const a=Number(startPct),b=Number(endPct);
  if(!Number.isFinite(d)||d<=0)
    throw new Error(t('video.v07.errContactDuration'));
  if(!Number.isFinite(n)||n<2||n>60)
    throw new Error(t('video.v07.errFramesRange'));
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b>100||a>=b)
    throw new Error(t('video.v07.errSamplingWindow'));
  const start=d*a/100,span=d*(b-a)/100;
  return Array.from({length:n},(_,i)=>start+span*(i+0.5)/n);
}
export function contactSheetLabel(index,timeSec,mode='timestamp'){
  if(mode==='none')return '';
  if(mode==='index-timestamp')return t('video.v07.frameLabel',{index:index+1,time:formatTimestampTenths(timeSec)});
  if(mode==='timestamp')return formatTimestampTenths(timeSec);
  throw new Error(t('video.v07.errLabelMode'));
}
// V11 reverse estimate: bitrate needed to hit a target file size.
export function requiredBitrateMbps({targetBytes,durationSec,audioKbps=0}={}){
  const bytes=Number(targetBytes),d=Number(durationSec),a=Number(audioKbps);
  if(!Number.isFinite(bytes)||bytes<=0)
    throw new Error(t('video.v11.errTargetSize'));
  if(!Number.isFinite(d)||d<=0)
    throw new Error(t('video.v11.errDurationPositive'));
  if(!Number.isFinite(a)||a<0||a>2000)
    throw new Error(t('video.v11.errAudioBitrateRange'));
  const totalMbps=bytes*8/d/1e6,audioMbps=a/1000;
  return {totalMbps, audioMbps,
    videoMbps:Math.max(0,totalMbps-audioMbps),
    audioExceedsTarget:audioMbps>totalMbps};
}
// Single-video scaffold: generation token vs stale loads; cleanup frees URL.
// Optional intro builder (Round 65 discoverability): rendered before
// any file is chosen so features that only exist inside build()
// (V01 privacy panel) are visible up front, with their controls
// disabled. Hidden on the first successful load (the live panel from
// build() replaces it, so no duplicates) and restored on Reset. A
// failed load leaves the intro (or the previous build) in place.
// Session banner copy, resolved here so every catalogue key is a
// literal t() call in this file (orphan/placeholder scans).
const videoSessionCopy={
  loaded:(name,size)=>t('video.session.loaded',{name,size:formatBytes(size)}),
  available:(name,size)=>t('video.session.available',{name,size:formatBytes(size)}),
  blocked:(name,size,limit)=>t('video.session.blockedTooLarge',
    {name,size:formatBytes(size),limit}),
  otherStudio:(name,size)=>t('video.session.otherStudio',
    {name,size:formatBytes(size)}),
  get privacy(){return t('video.session.privacy');},
  get use(){return t('video.session.use');},
  get switch(){return t('video.session.switch');},
  get remove(){return t('video.session.remove');},
  get hint(){return t('video.session.hint');},
};
function videoTool(root,tool,build,intro){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const introBox=el('div',{}),bannerBox=el('div',{});
  const showIntro=()=>introBox.replaceChildren(...(intro?[intro()]:[]));
  const hideIntro=()=>introBox.replaceChildren();
  showIntro();
  let cleanup=null,generation=0;
  // Round 67 unified playground: `currentFile` is the file built in
  // THIS tool; the session entry is shared across Video Studio. Reset
  // unloads this tool only (banner then offers "Use this file");
  // removing from the session clears both. A failed pick/load never
  // replaces the session file.
  let currentFile=null,loading=false,blocked=false;
  const dispose=()=>{if(cleanup){cleanup();cleanup=null;}};
  const picker=filePicker({label:t('video.common.chooseVideo'),
    accept:'video/*',limitMB:tool.limitMB,
    onFiles:files=>loadPicked(files)});
  function renderBanner(){
    const entry=sessionFiles.get('video');
    const state=blocked&&entry?'blocked'
      :entry&&currentFile&&isSameSessionFile(entry.file,currentFile)
        ?'current':'available';
    const banner=sessionBanner({el,copy:videoSessionCopy,entry,
      otherEntry:sessionFiles.others('video')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('video');
        if(e)void loadFile(e.file,true);},
      onSwitch:()=>picker.click(),
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    // Stop any in-flight recording/playback (V10 listens for this, as
    // on route change) before releasing the video element.
    window.dispatchEvent(new CustomEvent('finalora:cleanup'));
    generation++;loading=false;currentFile=null;blocked=false;
    dispose();out.replaceChildren();showIntro();
  }
  function removeSession(){
    const removed=sessionFiles.clear('video');
    if(!removed)return;
    // Cancel any in-flight load so it cannot re-store the removed
    // file; unload this tool only if it shows the removed file.
    generation++;loading=false;blocked=false;
    if(currentFile&&isSameSessionFile(removed.file,currentFile))
      unloadTool();
    renderBanner();
    st.info(t('video.session.removed',{name:removed.name}));
  }
  async function loadFile(file,fromSession){
    const gen=++generation;loading=true;blocked=false;renderBanner();
    try{
      // Per-tool cap, exactly as a manual pick: a session file over
      // THIS tool's limit is refused honestly and stays in the
      // session for other tools (blocked banner), never evicted.
      const check=checkSessionFile(file,{limitMB:tool.limitMB});
      if(!check.ok){
        if(check.reason==='too-large'&&fromSession){
          blocked=true;
          throw new Error(t('video.session.blockedTooLarge',
            {name:file.name,size:formatBytes(file.size),
             limit:formatLimitMB(tool.limitMB)}));
        }
        validateFiles([file],{limitMB:tool.limitMB});
      }
      st.info(fromSession
        ?t('video.session.loading',{name:file.name})
        :t('video.common.readingVideo'));
      const {video,url}=await loadVideo(file);
      if(gen!==generation){video.pause();video.removeAttribute('src');
        video.load();URL.revokeObjectURL(url);return;}
      // Only a file that validated AND loaded becomes the session file.
      sessionFiles.set('video',file);
      currentFile=file;loading=false;
      hideIntro();
      // Stop the previous build's recorder/interval (V10 listens for
      // this) before disposing its video; a failed load above leaves
      // the previous build untouched.
      window.dispatchEvent(new CustomEvent('finalora:cleanup'));
      dispose();
      cleanup=()=>{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);};
      const container=el('div',{});
      container.append(video);
      out.replaceChildren(container);renderBanner();
      st.ok(t('video.common.loadedStatus',{name:file.name}));
      await build({file,video,out:container,st});
    }catch(e){
      if(gen===generation){loading=false;renderBanner();st.error(e.message);}
    }
  }
  function loadPicked(files){
    let file;
    try{[file]=validateFiles(files,{limitMB:tool.limitMB});}
    catch(e){generation++;loading=false;renderBanner();
      st.error(e.message);return;}
    return loadFile(file,false);
  }
  root.append(bannerBox,picker,st.box,introBox,out,
    el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();renderBanner();st.clear();}},
      t('video.common.reset')));
  renderBanner();
  // Auto-load the session file once the mount is in the document
  // (router renders detached, then swaps). On teardown dispose this
  // tool's video/object URL; the session File itself stays for the
  // next Video Studio tool.
  watchToolMount(root,{
    onConnected:()=>{
      const entry=sessionFiles.get('video');
      if(entry&&!currentFile)void loadFile(entry.file,true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;dispose();},
  });
}
// V10 engine panel: WebCodecs is probed only — MP4 export is NOT enabled
// (engine not vendored, Roadmap Phase B); MediaRecorder is the only
// runnable export, and the faster-engine affordance stays disabled.
function exportEnginePanel(file,video,chosen,mimeRows,
    {detectCapabilities,probeWebCodecsConfig,planV10Export,V10_COPY}){
  const caps=detectCapabilities();
  const captureStream=typeof video.captureStream==='function';
  const wrap=el('div',{});
  let probeRows=null; // null = probe still running
  const container=file&&file.type==='video/mp4'?'mp4'
    :file&&file.type==='video/webm'?'webm'
    :file&&file.type==='video/quicktime'?'mov':null;
  // Source codecs/audio stay unknown — never guessed.
  const ladder=()=>{
    const wc=caps.webCodecs;
    const plan=planV10Export({
      webCodecs:wc,
      videoEncode:probeRows||undefined,
      mediaRecorder:{present:caps.mediaRecorder.present,
        captureStream,mimes:mimeRows},
      file:{container},
    });
    const items=plan.rungs
      .filter(r=>r.id!=='unsupported'||!plan.selectedRungId)
      .map(r=>el('li',{},
        el('strong',{},r.label),' — ',r.statusText,
        el('p',{class:'hint'},r.detail+
          (r.blockers.length&&r.state!=='blocked'
            ?t('video.v10.blockedPart',{list:r.blockers.join('; ')}):'')+
          (r.unknowns.length
            ?t('video.v10.notCheckedPart',{list:r.unknowns.join('; ')}):''))));
    return {plan,list:el('ol',{'aria-label':
      t('video.v10.optionsAria')},items)};
  };
  const render=()=>{
    const wc=caps.webCodecs;
    const rows=[
      [t('video.v10.mediaRecorderLabel'),
        chosen?t('video.v10.recorderAvailable',{mime:chosen.mimeType})
          :caps.mediaRecorder.present&&!captureStream
            ?t('video.v10.recorderNoCapture')
            :caps.mediaRecorder.present
            ?t('video.v10.recorderNoEncoder')
            :t('video.v10.recorderUnavailable')],
      [t('video.v10.captureStreamLabel'),
        captureStream?t('video.v10.available'):t('video.v10.captureUnavailable')],
      [t('video.v10.encodersLabel'),
        mimeRows.filter(x=>x.supported===true).map(x=>x.mimeType).join(', ')
          ||t('video.v10.encodersNone')],
      [t('video.v10.webCodecsEncoderLabel'),
        wc.videoEncoder?t('video.v10.encoderPresent')
          :t('video.v10.encoderNotPresent')],
      [t('video.v10.decoderAudioLabel'),
        t('video.v10.decoderAudioValue',{decoder:wc.videoDecoder?t('video.v10.decoderPresent'):t('video.v10.decoderAbsent'),audio:wc.audioEncoder?t('video.v10.audioEncoderPresent'):t('video.v10.audioEncoderAbsent')})],
    ];
    if(probeRows===null){
      rows.push([t('video.v10.codecCheckLabel'),
        wc.videoEncoder?t('video.v10.codecChecking')
          :t('video.v10.codecNotChecked')]);
    }else{
      for(const x of probeRows)
        rows.push([t('video.v10.configLabel',{label:x.label}),
          x.supported===true?t('video.v10.configSupported')
            :x.supported===false?t('video.v10.configUnsupported')
            :t('video.v10.configUnknown',{reason:x.error||t('video.v10.unknownReason')})]);
    }
    const {plan,list}=ladder();
    wrap.replaceChildren(
      el('h3',{},t('video.v10.engineHeading')),
      resultTable(rows),
      el('p',{class:'hint'},t('video.v10.engineHint')),
      el('h4',{},t('video.v10.optionsHeading')),
      // Polite live summary of the probe outcome.
      el('p',{class:'hint','aria-live':'polite'},plan.summary+
        (probeRows===null&&caps.webCodecs.videoEncoder
          ?t('video.v10.codecCheckRunning'):'')),
      list,
      el('p',{class:'hint'},V10_COPY.inspectFirst),
      // Disclosure before the future-engine affordance.
      el('p',{class:'hint'},V10_COPY.downloadWhat+' '+
        V10_COPY.downloadCost+' '+V10_COPY.downloadWhen),
      el('p',{class:'hint'},V10_COPY.privacy+' '+V10_COPY.licence+' ',
        el('a',{href:plan.download.sourceUrl,target:'_blank',
          rel:'noopener noreferrer'},t('video.v10.mediabunnyLink')),'.'),
      el('p',{class:'hint'},t('video.v10.whenIncluded',{copy:V10_COPY.cancelBefore+' '+V10_COPY.cancelDuring+' '+V10_COPY.loadFailure})),
      el('div',{class:'controls'},
        el('button',{class:'btn',type:'button',disabled:true,
          'aria-describedby':'v10-engine-reason'},
          t('video.v10.fasterEngineButton'))),
      el('p',{class:'hint',id:'v10-engine-reason'},
        t('video.v10.disabledReason',{copy:V10_COPY.notYetVendored})));
  };
  render();
  if(caps.webCodecs.videoEncoder){
    probeWebCodecsConfig().then(res=>{
      probeRows=res.results;
      if(wrap.isConnected)render();
    }).catch(()=>{/* probe never throws by contract; panel stays honest */});
  }else{
    probeRows=[];
  }
  return wrap;
}
// Round 64 V01: privacy cleaned copy of the user's own MP4/MOV.
// Inventory first, then a copy with udta/meta/uuid boxes removed,
// timestamps zeroed, free-box payloads zeroed and chunk offsets
// adjusted; mdat is byte-preserved. The cleaned bytes are
// re-inventoried before download is offered. Non-MP4 containers get
// an honest unsupported note, never a fake button.
function privacyCleanPanel(file,st){
  const result=el('div',{});
  const btn=el('button',{class:'btn primary'},t('video.clean.check'));
  btn.onclick=async()=>{
    if(btn.disabled)return;
    const hadFocus=document.activeElement===btn;btn.disabled=true;
    st.info(t('video.clean.checking'));
    try{
      const m=await loadMediaClean();
      const bytes=new Uint8Array(await file.arrayBuffer());
      const inv=m.inventoryVideoMetadata(bytes);
      let cleaned;
      try{cleaned=m.stripVideoMetadata(bytes);}
      catch(e){cleaned={supported:false,reason:e.message};}
      const children=[];
      children.push(inv.findings.length
        ?resultTable([[t('video.clean.found'),''],
          ...inv.findings.map(f=>[f.kind,t('video.clean.findingValue',
            {detail:f.detail,size:formatBytes(f.bytes)})])])
        :el('p',{},t('video.clean.noneFound',{checked:inv.checked})));
      children.push(el('p',{class:'hint'},inv.note));
      if(cleaned.supported){
        const after=m.inventoryVideoMetadata(cleaned.bytes);
        const ext=(file.name.match(/\.(mp4|mov|m4v)$/i)?.[1]||'mp4')
          .toLowerCase();
        children.push(el('p',{},after.findings.length
          ?t('video.clean.afterFound',
            {kinds:after.findings.map(f=>f.kind).join(', ')})
          :t('video.clean.afterNone',{checked:after.checked})),
          resultTable([[t('video.clean.sizeRow'),
            t('video.clean.sizeValue',{before:formatBytes(bytes.length),
              after:formatBytes(cleaned.bytes.length)})]]),
          el('div',{class:'controls'},
            el('button',{class:'btn primary',onclick:()=>{
              downloadBlob(new Blob([cleaned.bytes],
                {type:ext==='mov'?'video/quicktime':'video/mp4'}),
                `${fileStem(file.name)}-cleaned.${ext}`);
              st.ok(t('video.clean.downloaded',
                {size:formatBytes(cleaned.bytes.length),
                 removed:cleaned.removed.length
                   ?cleaned.removed.map(r=>r.kind).join(', ')
                   :t('video.clean.removedNone')}));
            }},t('video.clean.download',{format:ext.toUpperCase()}))),
          el('p',{class:'hint'},t('video.clean.note')));
      }else if(cleaned.reason&&cleaned.reason!==inv.note){
        children.push(el('p',{role:'status',class:'status warn'},
          cleaned.reason));
      }
      result.replaceChildren(...children);
      st.ok(inv.findings.length?t('video.clean.found')
        :t('video.clean.noneFound',{checked:inv.checked}));
    }catch(e){st.error(e.message);}
    finally{btn.disabled=false;
      if(hadFocus&&btn.isConnected)btn.focus({preventScroll:true});}
  };
  return el('div',{},el('h3',{},t('video.clean.heading')),
    el('p',{class:'hint'},t('video.clean.rights')),
    el('div',{class:'controls'},btn),result);
}
// Round 65 V01 intro: same heading/rights copy as the live panel,
// shown before a file is chosen; the check button is present but
// disabled (no handler, no fake action) until videoTool hides this
// intro and build() renders the working privacyCleanPanel.
function privacyCleanIntro(){
  return el('div',{},el('h3',{},t('video.clean.heading')),
    el('p',{class:'hint'},t('video.clean.rights')),
    el('p',{class:'hint'},t('video.clean.chooseFirst')),
    el('div',{class:'controls'},
      el('button',{class:'btn primary',disabled:true},
        t('video.clean.check'))));
}
export const videoTools={
V01:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadInspectMath,out);
  if(!analysis)return;
  const {videoMetadataExports,bitrateMbps}=analysis;
  const rows=[...meta(file,video,bitrateMbps),
    [t('video.v01.megapixels'),t('video.v01.mpValue',{value:(video.videoWidth*video.videoHeight/1e6).toFixed(2)})],
    [t('video.v01.fileModified'),file.lastModified?new Date(file.lastModified).toLocaleString():t('video.v01.notReported')]];
  const build=()=>videoMetadataExports({fileName:file.name,type:file.type,
    sizeBytes:file.size,width:video.videoWidth,height:video.videoHeight,
    durationSec:Number.isFinite(video.duration)?video.duration:null,
    lastModified:file.lastModified||null},
    {generatedAt:new Date().toISOString()});
  const a=build().analysis;
  const dl=(get,name,mime,msg)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-metadata.${name}`,mime);
    st.ok(msg);}},t('video.v01.downloadMetadata',{format:name.toUpperCase()}));
  out.append(resultTable([...rows,[t('video.common.verdict'),a.verdict],
      ...a.reasons.map(x=>[t('video.common.note'),x])]),
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json',t('video.v01.metadataJsonDownloaded')),
      dl(()=>build().csv,'csv','text/csv',t('video.v01.metadataCsvDownloaded')),
      dl(()=>build().markdown,'md','text/markdown',t('video.v01.metadataMarkdownDownloaded')),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('video.v01.metadataTextDownloaded'))),
    privacyCleanPanel(file,st));
},privacyCleanIntro),
V02:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadGeometryMath,out);
  if(!analysis)return;
  const {presetComparisonExports,VIDEO_PRESETS,comparePreset,
    presetFit}=analysis;
  const structured=VIDEO_PRESETS.map(p=>{
    const c=comparePreset(video.videoWidth,video.videoHeight,p);
    const fit=presetFit(video.videoWidth,video.videoHeight,p);
    return {preset:c.name,width:c.w,height:c.h,scale:fit.fitScale,
      fitW:fit.fitW,fitH:fit.fitH,padX:fit.padX,padY:fit.padY,
      fillCropW:fit.fillCropW,fillCropH:fit.fillCropH,
      fillRetainedPercent:fit.fillRetainedPercent,verdict:c.verdict};});
  const rows=structured.map(x=>({preset:x.preset,
    size:t('video.common.dimensions',{width:String(x.width),height:String(x.height)}),
    scale:t('video.v02.scaleValue',{pct:(x.scale*100).toFixed(0),note:x.scale>1.001?t('video.v02.scaleUpscale'):x.scale<0.999?t('video.v02.scaleDownscale'):t('video.v02.scaleNative')}),
    letterbox:x.padX||x.padY
      ?t('video.v02.letterboxBars',{size:t('video.common.dimensionsCompact',{width:String(x.fitW),height:String(x.fitH)}),padX:String(x.padX),padY:String(x.padY)})
      :t('video.v02.letterboxExact',{size:t('video.common.dimensionsCompact',{width:String(x.fitW),height:String(x.fitH)})}),
    fillCrop:t('video.v02.fillCrop',{size:t('video.common.dimensionsCompact',{width:String(x.fillCropW),height:String(x.fillCropH)}),pct:String(x.fillRetainedPercent)}),
    verdict:x.verdict}));
  const build=()=>presetComparisonExports(structured,
    {width:video.videoWidth,height:video.videoHeight,fileName:file.name,
     generatedAt:new Date().toISOString()});
  const a=build().analysis;
  const dl=(get,ext,mime,label)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-presets.${ext}`,mime);
    st.ok(t('video.common.downloaded',{label}));}},t('video.v02.downloadComparison',{label}));
  out.append(
  el('p',{},t('video.v02.yourVideo',{width:String(video.videoWidth),height:String(video.videoHeight),ratio:aspectRatio(video.videoWidth,video.videoHeight)})),
  resultTable([[t('video.common.verdict'),a.verdict],
    [t('video.v02.recommendedPreset'),t('video.v02.recommendedValue',{preset:a.recommendedPreset,pct:String(a.recommendedScalePct)})],
    ...a.reasons.map(x=>[t('video.common.note'),x])]),
  dataTable([t('video.v02.presetHead'),t('video.v02.sizeHead'),t('video.v02.scaleHead'),t('video.v02.letterboxHead'),t('video.v02.fillHead'),t('video.common.verdict')],
    rows.map(x=>[x.preset,x.size,x.scale,x.letterbox,x.fillCrop,x.verdict])),
  el('p',{class:'hint'},t('video.v02.hint')),
  el('div',{class:'controls'},
    dl(()=>build().json,'json','application/json',t('video.common.formatJson')),
    dl(()=>build().csv,'csv','text/csv',t('video.common.formatCsv')),
    dl(()=>build().markdown,'md','text/markdown',t('video.common.formatMarkdown')),
    dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('video.common.formatText'))));
}),
V03:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadGeometryMath,out);
  if(!analysis)return;
  const {aspectRatioExports,cropToRatio}=analysis;
  const ratios=[['16:9',16/9],['9:16',9/16],['1:1',1],['4:5',4/5],['4:3',4/3],['21:9',21/9],['2.39:1',2.39]];
  const actual=video.videoWidth/video.videoHeight;
  const closest=ratios.reduce((a,b)=>Math.abs(b[1]-actual)<Math.abs(a[1]-actual)?b:a);
  const offBy=Math.abs(actual-closest[1])/closest[1]*100;
  const cropRows=ratios.map(([name,ratio])=>{
    const c=cropToRatio(video.videoWidth,video.videoHeight,ratio);
    return {name,width:c.width,height:c.height,
      retainedPercent:c.retainedPercent,croppedPercent:c.croppedPercent};});
  const buildAspect=()=>aspectRatioExports({width:video.videoWidth,
    height:video.videoHeight,crops:cropRows},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const aspectA=buildAspect().analysis;
  out.append(resultTable([[t('video.common.verdict'),aspectA.verdict],
    ...aspectA.reasons.map(x=>[t('video.common.note'),x]),
    [t('video.v03.dimensions'),t('video.common.dimensions',{width:String(video.videoWidth),height:String(video.videoHeight)})],
    [t('video.v03.exactRatio'),aspectRatio(video.videoWidth,video.videoHeight)],[t('video.v03.decimal'),t('video.v03.decimalValue',{value:actual.toFixed(4)})],
    [t('video.v03.closestRatio'),t('video.v03.closestValue',{ratio:closest[0],note:offBy<0.1?t('video.v03.exact'):t('video.v03.pctOff',{value:offBy.toFixed(2)})})],
    [t('video.v03.heightAt1920'),t('video.common.pxValue',{value:String(Math.round(1920/actual))})],[t('video.v03.widthAt1080'),t('video.common.pxValue',{value:String(Math.round(1080*actual))})],
    [t('video.v03.frameFacts'),t('video.v03.frameFactsValue',{mp:String(aspectA.megapixels),crop:aspectA.bestCrop,pct:String(aspectA.bestRetainedPercent)})]]),
    el('h3',{},t('video.v03.cropHeading')),
    dataTable([t('video.v03.targetRatio'),t('video.v03.croppedSizeHead'),t('video.v03.retainedHead'),t('video.v03.croppedAwayHead')],
      cropRows.map(c=>[c.name,t('video.common.dimensions',{width:String(c.width),height:String(c.height)}),
        t('video.common.percentValue',{value:String(c.retainedPercent)}),t('video.common.percentValue',{value:String(c.croppedPercent)})])),
    el('p',{class:'hint'},t('video.v03.hint')));
  const cropRatio=selectInput(ratios.map(([name])=>[name,name]),closest[0]);
  const cropTime=numInput(0,{min:0,step:0.1});
  const cropPrev=el('div',{});
  const cropBtn=el('button',{class:'btn primary'},t('video.v03.exportCropButton'));
  cropBtn.onclick=busy(cropBtn,st,async()=>{
    const ratio=ratios.find(([name])=>name===cropRatio.value)[1];
    const c=cropToRatio(video.videoWidth,video.videoHeight,ratio);
    const tsec=checkTime(cropTime.value,video);
    await seek(video,tsec);
    if(!cropBtn.isConnected)return; // superseded by a newer pick / Reset
    if(c.width*c.height>MAX_CANVAS_PIXELS)
      throw new Error(t('video.v03.errCroppedTooLarge',{width:String(c.width),height:String(c.height)}));
    const canvas=document.createElement('canvas');
    canvas.width=c.width;canvas.height=c.height;
    canvas.getContext('2d').drawImage(video,c.x,c.y,c.width,c.height,0,0,c.width,c.height);
    canvas.className='media-preview';canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',t('video.v03.previewHeading'));
    cropPrev.replaceChildren(canvas);
    downloadBlob(await canvasBlob(canvas,'image/png'),
      `${fileStem(file.name)}-crop-${cropRatio.value.replace(':','x')}-${tsec}s.png`);
    st.ok(t('video.v03.cropExported',{width:String(c.width),height:String(c.height),ratio:cropRatio.value,pct:String(c.retainedPercent)}));
  });
  const dlAspect=(get,name,mime)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-aspect-ratio.${name}`,mime);
    st.ok(t('video.v03.aspectDownloaded',{format:name.toUpperCase()}));}},
    t('video.v03.downloadAspect',{format:name.toUpperCase()}));
  out.append(el('h3',{},t('video.v03.previewHeading')),
    el('div',{class:'controls'},field(t('video.v03.targetRatio'),cropRatio),
      field(t('video.common.timestampSeconds'),cropTime),cropBtn),cropPrev,
    el('div',{class:'controls'},
      dlAspect(()=>buildAspect().json,'json','application/json'),
      dlAspect(()=>buildAspect().csv,'csv','text/csv'),
      dlAspect(()=>buildAspect().markdown,'md','text/markdown'),
      dlAspect(()=>buildAspect().txt,'txt','text/plain;charset=utf-8')));
}),
V04:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadInspectMath,out);
  if(!analysis)return;
  const {specCheckExports,bitrateMbps}=analysis;
  const ratio=video.videoWidth/video.videoHeight;
  // State values stay English: analysis-video.js counts/exports them by
  // exact value. Only the displayed state label is catalogued (below).
  const hi=(video.videoWidth>=1920&&video.videoHeight>=1080)||(video.videoWidth>=1080&&video.videoHeight>=1920);
  const checks=[
    [t('video.v04.checkLandscape'),Math.abs(ratio-16/9)<0.02?'Passed':Math.abs(ratio-9/16)<0.02||Math.abs(ratio-1)<0.02?'Not applicable':'Warning',
      t('video.v04.measured',{width:String(video.videoWidth),height:String(video.videoHeight),ratio:aspectRatio(video.videoWidth,video.videoHeight)})],
    [t('video.v04.check1080'),hi?'Passed':'Warning',
      hi?t('video.v04.meets1080'):t('video.v04.below1080')],
    [t('video.v04.checkVertical'),Math.abs(ratio-9/16)<0.02?'Passed':'Not applicable',
      Math.abs(ratio-9/16)<0.02?t('video.v04.matchesVertical'):t('video.v04.notVertical')],
    [t('video.v04.checkSquare'),Math.abs(ratio-1)<0.02?'Passed':'Not applicable',
      Math.abs(ratio-1)<0.02?t('video.v04.matchesSquare'):t('video.v04.notSquare')],
    [t('video.v04.checkDuration'),Number.isFinite(video.duration)&&video.duration>0?'Passed':'Failed',
      durText(video)],
    [t('video.v04.checkBitrate'),Number.isFinite(video.duration)&&video.duration>0?'Passed':'Warning',
      Number.isFinite(video.duration)&&video.duration>0
        ?t('video.v04.bitrateDetail',{value:bitrateMbps(file.size,video.duration).toFixed(2)})
        :t('video.v04.bitrateUnknownDetail')],
    [t('video.v04.checkFileSize'),file.size<2e9?'Passed':'Warning',formatBytes(file.size)]];
  const build=()=>specCheckExports(checks,
    {width:video.videoWidth,height:video.videoHeight,sizeBytes:file.size,
     durationSec:Number.isFinite(video.duration)?video.duration:null},
    {fileName:file.name,generatedAt:new Date().toISOString(),
     guidance:PRESET_VERSION});
  const a=build().analysis;
  const dl=(get,ext,mime,label)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-spec-check.${ext}`,mime);
    st.ok(t('video.common.downloaded',{label}));}},t('video.v04.downloadCheck',{label}));
  out.append(el('p',{class:'hint'},t('video.v04.guidanceHint',{guidance:PRESET_VERSION})),
    resultTable([[t('video.common.verdict'),a.verdict],
      [t('video.v04.summary'),t('video.v04.summaryValue',{passed:a.passed,applicable:a.applicable,warnings:a.warnings,failed:a.failed,notApplicable:a.notApplicable})],
      ...a.reasons.map(x=>[t('video.v04.review'),x])]),
    dataTable([t('video.v04.checkHead'),t('video.v04.stateHead'),t('video.v04.detailHead')],
      checks.map(([check,state,detail])=>[check,
        state==='Passed'?t('video.v04.statePassed'):state==='Warning'?t('video.v04.stateWarning')
        :state==='Failed'?t('video.v04.stateFailed'):t('video.v04.stateNotApplicable'),detail])),
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json',t('video.common.formatJson')),
      dl(()=>build().csv,'csv','text/csv',t('video.common.formatCsv')),
      dl(()=>build().markdown,'md','text/markdown',t('video.common.formatMarkdown')),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('video.common.formatText'))));
}),
V05:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadFrames,out);
  if(!analysis)return;
  const {frameExtractExports}=analysis;
  const time=numInput(0,{min:0,step:0.1}),fmt=selectInput([['image/png',t('video.common.formatPng')],['image/jpeg',t('video.common.formatJpeg')]]);
  const fps=selectInput([['24',t('video.common.fpsValue',{fps:'24'})],['25',t('video.common.fpsValue',{fps:'25'})],['30',t('video.common.fpsValue',{fps:'30'})],['60',t('video.common.fpsValue',{fps:'60'})]],'30');
  const scale=numInput(100,{min:5,max:200,step:5});
  const quality=numInput(92,{min:10,max:100,step:1});
  const preview=el('div',{});
  const btn=el('button',{class:'btn primary'},t('video.v05.extractButton'));
  btn.onclick=busy(btn,st,async()=>{
    const tsec=checkTime(time.value,video);
    const size=scaledFrameSize(video.videoWidth,video.videoHeight,scale.value);
    const q=num(quality.value,92,10,100)/100;
    await seek(video,tsec);
    if(!btn.isConnected)return; // superseded by a newer pick / Reset
    const c=frameCanvas(video,size.width,size.height);
    c.className='media-preview';preview.replaceChildren(c);
    const blob=await canvasBlob(c,fmt.value,q);
    downloadBlob(blob,`${fileStem(file.name)}-frame-${tsec}s.${fmt.value==='image/png'?'png':'jpg'}`);
    st.ok(t('video.v05.frameExtracted',{time:formatTimestampTenths(tsec),seconds:String(tsec),width:String(c.width),height:String(c.height),scaleNote:size.scalePct!==100?t('video.v05.scaleNote',{pct:String(size.scalePct)}):''}));
  });
  // Frame stepping: pause, move the timestamp by 1/fps (or 1 s), seek,
  // and show the resulting frame so the step is verifiable before export.
  const stepBtn=(label,deltaFn,aria)=>{
    const b=el('button',{class:'btn','aria-label':aria},label);
    b.onclick=busy(b,st,async()=>{
      video.pause();
      const base=checkTime(time.value,video);
      const tsec=stepTimestamp(base,deltaFn(),video.duration);
      time.value=tsec;showFrame();
      await seek(video,tsec);
      if(!b.isConnected)return;
      const size=scaledFrameSize(video.videoWidth,video.videoHeight,scale.value);
      const c=frameCanvas(video,size.width,size.height);
      c.className='media-preview';preview.replaceChildren(c);
      st.info(t('video.v05.playheadStatus',{time:formatTimestampTenths(tsec),seconds:tsec.toFixed(3)}));
    });
    return b;
  };
  const playheadBtn=el('button',{class:'btn'},t('video.v05.playheadButton'));
  playheadBtn.onclick=()=>{time.value=Math.round(video.currentTime*1000)/1000;showFrame();
    st.info(t('video.v05.playheadSet',{time:formatTimestampTenths(video.currentTime)}));};
  const stepRow=el('div',{class:'controls'},
    field(t('video.v05.frameRateField'),fps),
    stepBtn(t('video.v05.stepBackFrame'),()=>-frameStepSeconds(fps.value),t('video.v05.stepBackFrameAria')),
    stepBtn(t('video.v05.stepForwardFrame'),()=>frameStepSeconds(fps.value),t('video.v05.stepForwardFrameAria')),
    stepBtn(t('video.v05.stepBackSecond'),()=>-1,t('video.v05.stepBackSecondAria')),
    stepBtn(t('video.v05.stepForwardSecond'),()=>1,t('video.v05.stepForwardSecondAria')),
    playheadBtn);
  const strip=el('div',{class:'controls'});
  if(Number.isFinite(video.duration)&&video.duration>0){
    const stripBtn=el('button',{class:'btn'},t('video.v05.showStrip'));
    stripBtn.onclick=busy(stripBtn,st,async()=>{
      strip.replaceChildren();
      const N=8,tw=160,th=Math.max(1,Math.round(160*video.videoHeight/video.videoWidth));
      for(let i=0;i<N;i++){
        if(!stripBtn.isConnected)return;
        const ts=video.duration*(i+0.5)/N;
        await seek(video,ts);
        const c=frameCanvas(video,tw,th);c.setAttribute('aria-hidden','true');
        const b=el('button',{class:'btn ghost','aria-label':t('video.v05.useFrameAria',{seconds:ts.toFixed(1)}),
          onclick:()=>{time.value=ts.toFixed(1);showFrame();
            seek(video,ts).catch(e=>st.error(e.message));}},c,el('span',{},formatDuration(ts)));
        strip.append(b);
      }
      st.info(t('video.v05.clickFrameHint'));
    });
    strip.append(stripBtn);
  }
  const planBox=el('div',{});
  const buildFrame=()=>frameExtractExports({timestampSec:num(time.value,NaN),
      durationSec:Number.isFinite(video.duration)?video.duration:null,
      width:video.videoWidth,height:video.videoHeight,
      scalePct:num(scale.value,NaN),format:fmt.value,
      qualityPct:num(quality.value,NaN),fps:num(fps.value,NaN)},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const showFrame=()=>{try{const a=buildFrame().analysis;
      planBox.replaceChildren(resultTable([[t('video.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('video.common.note'),x])]));
    }catch(e){planBox.replaceChildren(
      el('p',{role:'status',class:'status error'},e.message));}};
  [time,scale,quality].forEach(c=>c.addEventListener('input',showFrame));
  [fmt,fps].forEach(c=>c.addEventListener('change',showFrame));
  const dlFrame=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(file.name)}-frame-plan.${ext}`,mime);
      st.ok(t('video.v05.framePlanDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('video.v05.downloadFramePlan',{format:ext.toUpperCase()}));
  out.append(el('p',{class:'hint'},t('video.v05.hint')),
    el('div',{class:'controls'},field(t('video.common.timestampSeconds'),time),field(t('video.common.format'),fmt),
      field(t('video.v05.outputScaleField'),scale),field(t('video.common.jpegQuality'),quality),btn),
    stepRow,strip,planBox,
    el('div',{class:'controls'},
      dlFrame(()=>buildFrame().json,'json','application/json'),
      dlFrame(()=>buildFrame().csv,'csv','text/csv'),
      dlFrame(()=>buildFrame().markdown,'md','text/markdown'),
      dlFrame(()=>buildFrame().txt,'txt','text/plain;charset=utf-8')),
    preview);
  showFrame();
}),
V06:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadOverlay,out);
  if(!analysis)return;
  const {thumbnailGenExports}=analysis;
  const time=numInput(0,{min:0,step:0.1}),title=el('input',{type:'text',placeholder:t('video.v06.titlePlaceholder'),maxlength:120});
  const position=selectInput([['bottom',t('video.v06.positionBottom')],['top',t('video.v06.positionTop')],['center',t('video.v06.positionCentre')]]);
  const textScale=selectInput([['0.75',t('video.v06.sizeSmall')],['1',t('video.v06.sizeMedium')],['1.3',t('video.v06.sizeLarge')]],'1');
  const barOpacity=selectInput([['0',t('video.v06.barNone')],['0.35',t('video.v06.barLight')],
    ['0.55',t('video.v06.barMedium')],['0.8',t('video.v06.barDark')]],'0.55');
  const guides=el('input',{type:'checkbox',checked:true});
  const charCount=el('p',{class:'hint','aria-live':'polite'},'');
  const updateCount=()=>{const n=title.value.trim().length;
    charCount.textContent=n?t('video.v06.charCount',{count:n}):t('video.v06.noTitle');};
  title.addEventListener('input',updateCount);updateCount();
  const preview=el('div',{});
  const layout=()=>thumbnailLayout({position:position.value,
    textScale:Number(textScale.value),barOpacity:Number(barOpacity.value)});
  const render=async(withGuides)=>{
    const tsec=checkTime(time.value,video);
    const L=layout();
    await seek(video,tsec);
    const c=document.createElement('canvas');c.width=L.width;c.height=L.height;const x=c.getContext('2d');
    const scale=Math.max(L.width/video.videoWidth,L.height/video.videoHeight);
    const w=video.videoWidth*scale,h=video.videoHeight*scale;
    x.drawImage(video,(L.width-w)/2,(L.height-h)/2,w,h);
    const text=title.value.trim();
    if(text){
      if(L.barOpacity>0){x.fillStyle=`rgba(0,0,0,${L.barOpacity})`;
        x.fillRect(0,L.barY,L.width,L.barH);}
      x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
      let size=L.baseFont;x.font=`bold ${size}px system-ui`;
      while(x.measureText(text).width>L.maxTextWidth&&size>20){size-=4;x.font=`bold ${size}px system-ui`;}
      let shown=text;
      if(x.measureText(shown).width>L.maxTextWidth){
        while(shown.length>1&&x.measureText(shown+'…').width>L.maxTextWidth)shown=shown.slice(0,-1);
        shown=shown.trimEnd()+'…';
      }
      // Soft shadow keeps white text legible when the bar is off/light.
      x.shadowColor='rgba(0,0,0,.65)';x.shadowBlur=L.barOpacity>0.35?0:6;
      x.fillText(shown,L.width/2,L.textY);
      x.shadowBlur=0;
    }
    if(withGuides){
      // Preview-only guides: 5% text-safe inset + approximate duration-badge
      // zone. Never drawn into the exported file.
      x.strokeStyle='rgba(255,60,60,.95)';x.lineWidth=3;x.setLineDash([14,10]);
      x.strokeRect(L.safe.x,L.safe.y,L.safe.width,L.safe.height);
      x.strokeStyle='rgba(255,190,0,.95)';
      x.strokeRect(L.badgeZone.x,L.badgeZone.y,L.badgeZone.width,L.badgeZone.height);
      x.setLineDash([]);x.fillStyle='rgba(255,60,60,.95)';
      x.font='bold 22px system-ui';x.textAlign='left';x.textBaseline='top';
      x.fillText(t('video.v06.guideTextSafe'),L.safe.x+8,L.safe.y+8);
      x.fillStyle='rgba(255,190,0,.95)';x.textAlign='right';
      x.fillText(t('video.v06.guideBadge'),L.badgeZone.x+L.badgeZone.width-8,L.badgeZone.y+8);
    }
    c.className='media-preview';c.setAttribute('role','img');
    c.setAttribute('aria-label',t('video.v06.previewButton'));
    preview.replaceChildren(c);return c;};
  const prevBtn=el('button',{class:'btn'},t('video.v06.previewButton'));
  prevBtn.onclick=busy(prevBtn,st,async()=>{await render(guides.checked);
    st.info(guides.checked?t('video.v06.previewGuides'):t('video.v06.previewNoGuides'));});
  const expBtn=el('button',{class:'btn primary'},t('video.v06.exportButton'));
  expBtn.onclick=busy(expBtn,st,async()=>{
    const c=await render(false); // export never includes guides
    if(!expBtn.isConnected)return; // superseded by a newer pick / Reset
    downloadBlob(await canvasBlob(c,'image/jpeg',0.9),`${fileStem(file.name)}-thumbnail-1280x720.jpg`);
    st.ok(t('video.v06.exported',{upscaleNote:video.videoWidth<1280?t('video.v06.upscaleNote'):'',cropNote:Math.abs(video.videoWidth/video.videoHeight-16/9)>0.02?t('video.v06.cropNote'):''}));
  });
  const panel=planPanel(()=>thumbnailGenExports({width:video.videoWidth,
      height:video.videoHeight,
      durationSec:Number.isFinite(video.duration)?video.duration:null,
      timestampSec:num(time.value,NaN),title:title.value,
      position:position.value,textScale:Number(textScale.value),
      barOpacity:Number(barOpacity.value)},
    {fileName:file.name,generatedAt:new Date().toISOString()}),
    `${fileStem(file.name)}-thumbnail-plan`,st,t('video.v06.planLabel'));
  [time,title].forEach(c=>c.addEventListener('input',panel.show));
  [position,textScale,barOpacity].forEach(c=>
    c.addEventListener('change',panel.show));
  out.append(el('p',{class:'hint'},t('video.v06.hint')),
    el('div',{class:'controls'},field(t('video.common.timestampSeconds'),time),field(t('video.v06.titleField'),title),
      field(t('video.v06.titlePositionField'),position),field(t('video.v06.titleSizeField'),textScale),
      field(t('video.v06.titleBarField'),barOpacity),field(t('video.v06.guidesField'),guides),
      prevBtn,expBtn),charCount,panel.box,panel.downloads,preview);
  panel.show();
}),
V07:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadFrames,out);
  if(!analysis)return;
  const {contactSheetExports}=analysis;
  const count=numInput(12,{min:2,max:60}),cols=numInput(4,{min:1,max:8});
  const startPct=numInput(0,{min:0,max:99,step:1}),endPct=numInput(100,{min:1,max:100,step:1});
  const labelMode=selectInput([['index-timestamp',t('video.v07.labelIndexTimestamp')],
    ['timestamp',t('video.v07.labelTimestampOnly')],['none',t('video.v07.labelNone')]],'index-timestamp');
  const fmt=selectInput([['image/jpeg',t('video.common.formatJpeg')],['image/png',t('video.common.formatPng')]]);
  const quality=numInput(88,{min:10,max:100,step:1});
  const preview=el('div',{});
  let cancelled=false;
  const btn=el('button',{class:'btn primary'},t('video.v07.generateButton'));
  btn.onclick=busy(btn,st,async()=>{
    // Validates duration, count and sampling window with specific errors.
    const times=contactSheetTimes({duration:video.duration,
      count:count.value,startPct:startPct.value,endPct:endPct.value});
    const n=times.length,cl=Math.floor(num(cols.value,4,1,8));
    const labelH=labelMode.value==='none'?0:22;
    cancelled=false;
    // Cap cell size so extreme aspect ratios cannot create a gigantic canvas.
    let tw=320,th=Math.round(320*video.videoHeight/video.videoWidth);
    if(th>640){th=640;tw=Math.round(640*video.videoWidth/video.videoHeight);}
    const rows=Math.ceil(n/cl);
    if(cl*tw*rows*(th+labelH)>MAX_CANVAS_PIXELS)
      throw new Error(t('video.v07.errGridTooLarge'));
    const c=document.createElement('canvas');c.width=cl*tw;c.height=rows*(th+labelH);
    const x=c.getContext('2d');x.fillStyle='#111';x.fillRect(0,0,c.width,c.height);
    x.fillStyle='#fff';x.font='14px system-ui';
    for(let i=0;i<n;i++){
      if(!btn.isConnected)return; // superseded by a newer pick / Reset
      if(cancelled){st.warn(t('video.v07.cancelled'));return;}
      const ts=times[i];await seek(video,ts);
      const dx=(i%cl)*tw,dy=Math.floor(i/cl)*(th+labelH);
      x.drawImage(video,dx,dy,tw,th);
      const label=contactSheetLabel(i,ts,labelMode.value);
      if(label)x.fillText(label,dx+6,dy+th+16);
      st.info(t('video.v07.sampling',{current:i+1,total:n}));}
    c.className='media-preview';c.setAttribute('role','img');
    c.setAttribute('aria-label',t('video.v07.generateButton'));
    preview.replaceChildren(c);
    const isPng=fmt.value==='image/png';
    downloadBlob(await canvasBlob(c,fmt.value,num(quality.value,88,10,100)/100),
      `${fileStem(file.name)}-contact-sheet.${isPng?'png':'jpg'}`);
    st.ok(t('video.v07.downloadedStatus',{count:n,start:startPct.value,end:endPct.value,duration:formatDuration(video.duration),columns:cl,format:isPng?t('video.common.formatPng'):t('video.common.formatJpeg')}));
  });
  const planBox=el('div',{});
  const buildSheet=()=>contactSheetExports({durationSec:video.duration,
      count:num(count.value,NaN),cols:num(cols.value,NaN),
      startPct:num(startPct.value,NaN),endPct:num(endPct.value,NaN),
      width:video.videoWidth,height:video.videoHeight,
      labelMode:labelMode.value,format:fmt.value,
      qualityPct:num(quality.value,NaN)},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const showSheet=()=>{try{const a=buildSheet().analysis;
      planBox.replaceChildren(resultTable([[t('video.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('video.common.note'),x]),
        [t('video.v07.sheetFacts'),t('video.v07.sheetFactsValue',{width:String(a.sheetWidth),height:String(a.sheetHeight),mp:String(a.sheetMegapixels),empty:String(a.emptyCells)})],
        [t('video.v07.sampleTimes'),a.times.join(', ')]]));
    }catch(e){planBox.replaceChildren(
      el('p',{role:'status',class:'status error'},e.message));}};
  [count,cols,startPct,endPct,quality].forEach(c=>c.addEventListener('input',showSheet));
  [labelMode,fmt].forEach(c=>c.addEventListener('change',showSheet));
  const dlSheet=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(file.name)}-contact-sheet-plan.${ext}`,mime);
      st.ok(t('video.v07.planDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('video.v07.downloadSheetPlan',{format:ext.toUpperCase()}));
  out.append(el('p',{class:'hint'},t('video.v07.hint')),
    el('div',{class:'controls'},field(t('video.v07.framesField'),count),field(t('video.v07.columnsField'),cols),
      field(t('video.v07.sampleFromField'),startPct),field(t('video.v07.sampleToField'),endPct),
      field(t('video.v07.labelsField'),labelMode),field(t('video.common.format'),fmt),field(t('video.common.jpegQuality'),quality),btn,
      el('button',{class:'btn ghost',onclick:()=>{cancelled=true;}},t('video.common.cancel'))),
    planBox,
    el('div',{class:'controls'},
      dlSheet(()=>buildSheet().json,'json','application/json'),
      dlSheet(()=>buildSheet().csv,'csv','text/csv'),
      dlSheet(()=>buildSheet().markdown,'md','text/markdown'),
      dlSheet(()=>buildSheet().txt,'txt','text/plain;charset=utf-8')),
    preview);
  showSheet();
}),
V08:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadOverlay,out);
  if(!analysis)return;
  const {safeZoneExports}=analysis;
  const preset=selectInput([['shorts',t('video.v08.presetShorts')],
    ['feed',t('video.v08.presetFeed')],
    ['landscape',t('video.v08.presetLandscape')],
    ['broadcast',t('video.v08.presetBroadcast')]]);
  const labels=el('input',{type:'checkbox',checked:true});
  const centre=el('input',{type:'checkbox'});
  const stage=el('div',{class:'safe-stage'});video.remove();
  const overlay=el('div',{class:'safe-overlay','aria-hidden':'true'});
  stage.append(video,overlay);
  const readout=el('div',{});
  const zonesFor=()=>preset.value==='shorts'
      ?[[t('video.v08.zoneTopUi'),0,0,100,12],[t('video.v08.zoneBottomCaption'),0,78,100,22],[t('video.v08.zoneRightRail'),86,45,14,35]]
      :preset.value==='feed'
      ?[[t('video.v08.zoneTopAccount'),0,0,100,10],[t('video.v08.zoneBottomCaption'),0,82,100,18],[t('video.v08.zoneRightRail'),88,55,12,30]]
      :preset.value==='landscape'
      ?[[t('video.v08.zoneTopTitle'),0,0,100,10],[t('video.v08.zoneBottomControls'),0,88,100,12]]
      :[[t('video.v08.zoneActionSafe'),3.5,3.5,93,93],[t('video.v08.zoneTitleSafe'),5,5,90,90]];
  const draw=()=>{overlay.replaceChildren();
    const zones=zonesFor();
    for(const [label,x,y,w,h] of zones)
      overlay.append(el('div',{class:'safe-zone',style:`left:${x}%;top:${y}%;width:${w}%;height:${h}%`},
        labels.checked?el('span',{},label):null));
    if(centre.checked){
      overlay.append(
        el('div',{class:'safe-zone',style:'left:49.9%;top:0;width:.2%;height:100%'}),
        el('div',{class:'safe-zone',style:'left:0;top:49.9%;width:100%;height:.2%'}));
    }
    // Pixel coordinates in the source frame, for placing text/faces in an
    // editor. Percentages map onto the frame exactly (the preview element
    // has the frame's own aspect ratio); platform UI itself is approximate.
    const plan=safeZoneExports({preset:preset.value,
      width:video.videoWidth,height:video.videoHeight,zones},
      {fileName:file.name,generatedAt:new Date().toISOString()}).analysis;
    readout.replaceChildren(
      resultTable([[t('video.common.verdict'),plan.verdict],
        [plan.mode==='keep-inside'?t('video.v08.titleSafeArea'):t('video.v08.clearArea'),
         t('video.v08.clearValue',{pct:String(plan.clearPct)})],
        [t('video.v08.zoneFacts'),t('video.v08.zoneFactsValue',{count:String(plan.zoneCount),zone:plan.largestZone,pct:String(plan.largestZonePct),obscured:String(plan.obscuredPct)})],
        ...plan.reasons.map(x=>[t('video.common.note'),x])]),
      dataTable([t('video.v08.zoneHead'),t('video.v08.xPxHead'),t('video.v08.yPxHead'),t('video.v08.widthPxHead'),t('video.v08.heightPxHead')],
        plan.zones.map(z=>[z.label,z.xPx,z.yPx,z.widthPx,z.heightPx])),
      el('p',{class:'hint'},t('video.v08.coordinatesHint',{width:String(video.videoWidth),height:String(video.videoHeight),note:preset.value==='broadcast'?t('video.v08.broadcastNote'):t('video.v08.clearNote')})));
  };
  preset.addEventListener('change',draw);
  labels.addEventListener('change',draw);
  centre.addEventListener('change',draw);
  draw();
  const build=()=>safeZoneExports({preset:preset.value,
    width:video.videoWidth,height:video.videoHeight,zones:zonesFor()},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const dl=(get,ext,mime,label)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-safe-zones.${ext}`,mime);
    st.ok(t('video.common.downloaded',{label}));}},t('video.v08.downloadPlan',{label}));
  out.append(el('p',{class:'hint'},t('video.v08.hint')),
    el('div',{class:'controls'},field(t('video.v08.overlayPresetField'),preset),
      field(t('video.v08.showLabelsField'),labels),field(t('video.v08.centreGuidesField'),centre)),stage,readout,
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json',t('video.common.formatJson')),
      dl(()=>build().csv,'csv','text/csv',t('video.common.formatCsv')),
      dl(()=>build().markdown,'md','text/markdown',t('video.common.formatMarkdown')),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('video.common.formatText'))));
}),
V09:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadEncode,out);
  if(!analysis)return;
  const {bitrateExports}=analysis;
  const ok=Number.isFinite(video.duration)&&video.duration>0;
  const audioKbps=numInput(192,{min:0,max:2000,step:32});
  const fps=numInput(30,{min:1,max:240,step:1});
  const res=el('div',{});
  const build=()=>bitrateExports({sizeBytes:file.size,
    durationSec:ok?video.duration:null,width:video.videoWidth,
    height:video.videoHeight,audioKbps:num(audioKbps.value,192,0,2000),
    fps:num(fps.value,30,1,240)},
    {fileName:file.name,generatedAt:new Date().toISOString()});
  const run=()=>{
    const a=build().analysis;
    if(!a.measurable){res.replaceChildren(
      el('p',{role:'status',class:'status warn'},a.reasons[0]));return;}
    res.replaceChildren(resultTable([
      [t('video.common.verdict'),a.verdict],
      ...a.reasons.map(x=>[a.verdict.startsWith('Warning')
        ?t('video.common.warning'):t('video.common.note'),x]),
      [t('video.v09.avgTotalBitrate'),t('video.common.mbpsValue',{value:a.totalMbps.toFixed(2)})],
      [t('video.v09.assumedAudio'),t('video.v09.assumedAudioValue',{value:(a.audioMbps).toFixed(3)})],
      [t('video.v09.estimatedVideoBitrate'),t('video.common.mbpsValue',{value:a.videoMbps.toFixed(2)})],
      [t('video.v09.sizePerMinute'),t('video.v09.sizePerMinuteValue',{size:formatBytes(a.bytesPerMinute)})],
      [t('video.v09.bitsPerPixel'),t('video.v09.bitsPerPixelValue',{value:String(a.bitsPerPixelFrame??'—'),fps:String(a.fpsAssumed)})]]),
      el('h3',{},t('video.v09.sensitivityHeading')),
      dataTable([t('video.v09.assumedFrameRateHead'),t('video.v09.bitsPerPixelHead')],
        a.sensitivity.byFps.map(x=>[t('video.common.fpsValue',{fps:String(x.fps)}),x.bitsPerPixelFrame??'—'])),
      dataTable([t('video.v09.assumedAudioHead'),t('video.v09.estimatedVideoHead')],
        a.sensitivity.byAudioKbps.map(x=>[t('video.v09.kbpsValue',{value:String(x.audioKbps)}),t('video.common.mbpsValue',{value:x.videoMbps.toFixed(2)})])));
  };
  audioKbps.addEventListener('input',run);fps.addEventListener('input',run);
  const dl=(get,ext,mime,label)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(file.name)}-bitrate.${ext}`,mime);
    st.ok(t('video.common.downloaded',{label}));}},t('video.v09.downloadBitrate',{label}));
  out.append(resultTable([[t('video.common.fileSize'),formatBytes(file.size)],[t('video.common.duration'),durText(video)],
    [t('video.common.formula'),t('video.v09.formulaValue')],
    [t('video.common.note'),t('video.v09.wholeFileNote')]]),
    el('div',{class:'controls'},field(t('video.v09.assumedAudioField'),audioKbps),
      field(t('video.v09.assumedFrameRateField'),fps),
      el('button',{class:'btn ghost',onclick:()=>{audioKbps.value=192;fps.value=30;run();
        st.info(t('video.v09.assumptionsReset'));}},t('video.v09.resetAssumptions'))),
    res,
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json',t('video.v09.bitrateJsonLabel')),
      dl(()=>build().csv,'csv','text/csv',t('video.v09.bitrateCsvLabel')),
      dl(()=>build().markdown,'md','text/markdown',t('video.v09.bitrateMarkdownLabel')),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('video.v09.bitrateTxtLabel'))));
  run();
}),
V10:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  // Loading state while the V10-only modules arrive; a load failure is
  // stated plainly with a working Retry (the loader does not cache
  // rejections) and no export is offered until the real probe ran.
  const loading=el('div',{},el('h3',{},t('video.v10.engineHeading')),
    el('p',{role:'status',class:'hint'},t('video.v10.engineLoading')));
  out.append(loading);
  let v10;
  for(;;){
    try{v10=await loadV10();break;}
    catch{
      if(!loading.isConnected)return;
      const retry=await new Promise(resolve=>{
        // Load failure is never stated as an unsupported browser.
        const btn=el('button',{class:'btn primary',
          onclick:()=>resolve(true)},t('video.v10.retryEngine'));
        loading.replaceChildren(el('h3',{},t('video.v10.engineHeading')),
          el('p',{role:'status',class:'status warn'},
            t('video.v10.engineLoadFailed')),
          el('div',{class:'controls'},btn));
      });
      if(!retry||!loading.isConnected)return;
      loading.replaceChildren(el('h3',{},t('video.v10.engineHeading')),
        el('p',{role:'status',class:'hint'},t('video.v10.engineLoading')));
    }
  }
  if(!loading.isConnected)return; // superseded by a newer pick / Reset
  loading.remove();
  const {probeMediaRecorderMimeTypes,segmentExportPlan,
    segmentVerdictAnalysis,segmentPlanExports}=v10;
  const mimeRows=probeMediaRecorderMimeTypes();
  const chosen=(typeof video.captureStream==='function')
    ?mimeRows.find(x=>x.supported===true)||null:null;
  const enginePanel=exportEnginePanel(file,video,chosen,mimeRows,v10);
  if(!chosen){
    out.append(enginePanel,
      el('p',{role:'status',class:'status warn'},t('video.v10.unsupported')));
    return;}
  const {mimeType,extension:ext}=chosen;
  const start=numInput(0,{min:0,step:0.1,'aria-label':t('video.v10.startSeconds')}),
    end=numInput(Number.isFinite(video.duration)?Math.min(10,video.duration).toFixed(1):10,{min:0,step:0.1,'aria-label':t('video.v10.endSeconds')});
  let recorder=null,cancelled=false,tick=null,exporting=false;
  const stopTick=()=>{if(tick){clearInterval(tick);tick=null;}};
  // Navigating away mid-export must stop the recorder and playback.
  const onCleanup=()=>{cancelled=true;stopTick();
    try{video.pause();}catch{}
    if(recorder&&recorder.state!=='inactive')recorder.stop();
    window.removeEventListener('finalora:cleanup',onCleanup);};
  window.addEventListener('finalora:cleanup',onCleanup);
  const btn=el('button',{class:'btn primary'},t('video.v10.exportSegmentButton',{format:ext.toUpperCase()}));
  // Live segment plan; export disabled unless ready (600 s cap) / idle.
  const planBox=el('div',{id:'v10-segment-plan'});
  btn.setAttribute('aria-describedby','v10-segment-plan');
  const updatePlan=()=>{
    if(String(start.value).trim()===''||String(end.value).trim()===''
        ||!Number.isFinite(Number(start.value))
        ||!Number.isFinite(Number(end.value))){
      btn.disabled=true;
      planBox.replaceChildren(el('h3',{},t('video.v10.segmentPlanHeading')),
        el('p',{role:'status',class:'status warn'},
          t('video.v10.enterTimes')));
      return;
    }
    const s=Number(start.value),e=Number(end.value);
    // Unknown duration: pass 0 (share/estimate stay null); range + cap
    // still block, the unknown-duration warning alone does not.
    const durationKnown=Number.isFinite(video.duration)&&video.duration>0;
    const plan=segmentExportPlan({durationSec:durationKnown?video.duration:0,
      startSec:s,endSec:e,sourceBytes:file.size,maxSegmentSec:600});
    const ready=durationKnown?plan.ready:s>=0&&e>s&&plan.lengthSec<=600;
    btn.disabled=exporting||!ready;
    planBox.replaceChildren(el('h3',{},t('video.v10.segmentPlanHeading')),
      resultTable([[t('video.v10.segmentLength'),t('video.v10.secondsValue',{seconds:String(plan.lengthSec)})],
        [t('video.v10.shareOfSource'),plan.pctOfSource===null
          ?t('video.v10.shareUnknown'):t('video.common.percentValue',{value:String(plan.pctOfSource)})],
        [t('video.v10.realtimeLabel'),t('video.v10.realtimeValue',{seconds:String(plan.realtimeExportSec)})],
        [t('video.common.estimatedSize'),plan.estimatedBytes===null
          ?t('video.v10.estimateUnknown')
          :t('video.v10.estimateValue',{size:formatBytes(plan.estimatedBytes)})],
        [t('video.v10.segmentCapLabel'),t('video.v10.segmentCapValue')],
        [t('video.common.verdict'),
          segmentVerdictAnalysis({durationSec:durationKnown?video.duration:0,
            startSec:s,endSec:e,sourceBytes:file.size,maxSegmentSec:600,
            format:ext}).verdict]],
        t('video.v10.planCaption')),
      ...(plan.warnings.length
        ?plan.warnings.map(w=>el('p',{role:'status',class:'status warn'},w))
        :[el('p',{role:'status',class:'status ok'},
            t('video.v10.planReady'))]),
      ...(!durationKnown&&ready
        ?[el('p',{class:'hint'},t('video.v10.durationUnknownHint'))]:[]),
      el('p',{class:'hint'},plan.estimateNote));
  };
  start.addEventListener('input',updatePlan);
  end.addEventListener('input',updatePlan);
  const runExport=busy(btn,st,async()=>{
    const s=checkTime(start.value,video,t('video.v10.start')),e=checkTime(end.value,video,t('video.v10.end'));
    if(!(e>s))throw new Error(t('video.v10.errEndAfterStart'));
    if(e-s>600)throw new Error(t('video.v10.errSegmentCap'));
    cancelled=false;await seek(video,s);
    if(cancelled){st.warn(t('video.v10.exportCancelled'));return;}
    const chunks=[];let recorderFailed=false;
    try{recorder=new MediaRecorder(video.captureStream(),{mimeType});}
    catch{throw new Error(t('video.v10.errEncoderRefused',{mime:mimeType}));}
    const finished=new Promise(resolve=>{
      recorder.ondataavailable=ev=>{if(ev.data.size)chunks.push(ev.data);};
      recorder.onerror=()=>{recorderFailed=true;stopTick();video.pause();video.muted=true;
        st.error(t('video.v10.recordingFailed'));resolve();};
      recorder.onstop=()=>{stopTick();video.pause();video.muted=true;
        if(recorderFailed){resolve();return;} // error already reported; never download after it
        if(cancelled){st.warn(t('video.v10.exportCancelled'));resolve();return;}
        if(!chunks.length){st.error(t('video.v10.recorderNoData'));resolve();return;}
        downloadBlob(new Blob(chunks,{type:mimeType.split(';')[0]}),`${fileStem(file.name)}-${s}s-${e}s.${ext}`);
        st.ok(t('video.v10.segmentExported',{format:ext.toUpperCase()}));
        resolve();};
    });
    video.muted=false; // a muted element can capture silent audio
    recorder.start(250);
    try{await video.play();}
    catch{cancelled=true;if(recorder.state!=='inactive')recorder.stop();
      throw new Error(t('video.v10.errPlaybackBlocked'));}
    st.info(t('video.v10.recordingStatus',{seconds:(e-s).toFixed(1)}));
    tick=setInterval(()=>{
      if(video.currentTime>=e||video.ended||cancelled){
        stopTick();if(recorder&&recorder.state!=='inactive')recorder.stop();}
      else st.info(t('video.v10.recordingLeft',{seconds:Math.max(0,e-video.currentTime).toFixed(1)}));
    },200);
    await finished;
  });
  btn.onclick=async()=>{
    if(btn.disabled||exporting)return;
    exporting=true;
    // updatePlan() restores plan-correct disabled state after busy().
    try{await runExport();}
    finally{exporting=false;updatePlan();}
  };
  out.append(el('p',{class:'hint'},t('video.v10.hint',{format:ext.toUpperCase()})),
   el('div',{class:'controls'},field(t('video.v10.startSeconds'),start),field(t('video.v10.endSeconds'),end),btn,
    el('button',{class:'btn ghost',onclick:()=>{cancelled=true;
      if(recorder&&recorder.state!=='inactive')recorder.stop();}},t('video.common.cancel'))),
   planBox,
   // Round 21 pass 20: plan report downloads (measured facts + labelled
   // estimate) from the same inputs the live plan shows.
   el('div',{class:'controls'},
     ...[['json','application/json'],['csv','text/csv'],
       ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
       .map(([ext2,mime])=>el('button',{class:'btn',onclick:()=>{
         const s=Number(start.value),e=Number(end.value);
         if(String(start.value).trim()===''||String(end.value).trim()===''
             ||!Number.isFinite(s)||!Number.isFinite(e)){
           st.error(t('video.v10.enterTimes'));return;}
         const ex=segmentPlanExports({durationSec:
             Number.isFinite(video.duration)&&video.duration>0
               ?video.duration:0,
           startSec:s,endSec:e,sourceBytes:file.size,maxSegmentSec:600,
           format:ext},{fileName:file.name,
           generatedAt:new Date().toISOString()});
         downloadText(ext2==='md'?ex.markdown:ex[ext2],
           `${fileStem(file.name)}-segment-plan.${ext2}`,mime);
         st.ok(t('video.common.planDownloaded',
           {label:t('video.v10.segmentPlanHeading'),
            format:ext2.toUpperCase()}));}},
         t('video.v08.downloadPlan',{label:ext2.toUpperCase()})))),
   enginePanel);
  updatePlan();
}),
V11:(r,tool)=>{void (async()=>{
  const analysis=await loadAnalysis(loadEncodeMath,r);
  if(!analysis)return;
  const {sizeEstimateExports,estimateSizeBytes}=analysis;
  try{
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const dur=numInput(600,{min:1}),v=numInput(16,{min:0.1,step:0.1}),a=numInput(192,{min:0});
  const targetMB=numInput(500,{min:1,step:10});
  const calc=()=>{
    const d=num(dur.value,0,0),vm=num(v.value,0,0),ak=num(a.value,0,0);
    const bytes=estimateSizeBytes(d,vm,ak);
    const rows=[[t('video.common.estimatedSize'),formatBytes(bytes)],
      [t('video.v11.inMebibytes'),t('video.v11.mibValue',{value:(bytes/1048576).toFixed(1)})],
      [t('video.common.formula'),t('video.v11.formulaValue')]];
    // Reverse direction: bitrate needed to hit a target size (e.g. an
    // upload limit). Invalid inputs show the specific reason, not NaN.
    try{
      const req=requiredBitrateMbps({targetBytes:num(targetMB.value,0,0)*1e6,
        durationSec:d,audioKbps:ak});
      rows.push([t('video.v11.targetSize'),t('video.v11.targetSizeValue',{size:formatBytes(num(targetMB.value,0,0)*1e6)})],
        [t('video.v11.requiredTotal'),t('video.common.mbpsValue',{value:req.totalMbps.toFixed(2)})],
        [t('video.v11.requiredVideo'),req.audioExceedsTarget
          ?t('video.v11.audioExceeds')
          :t('video.v11.requiredVideoValue',{value:req.videoMbps.toFixed(2),audio:String(ak)})],
        [t('video.v11.currentSetting'),t('video.v11.currentValue',{value:vm.toFixed(2),note:bytes<=num(targetMB.value,0,0)*1e6?t('video.v11.withinTarget'):t('video.v11.overTarget')})]);
    }catch(e){rows.push([t('video.v11.targetCalc'),e.message]);}
    try{const a=sizeEstimateExports({durationSec:d,videoMbps:vm,
        audioKbps:ak,targetBytes:num(targetMB.value,0,0)*1e6}).analysis;
      rows.push([t('video.common.verdict'),a.verdict],...a.reasons.map(x=>[t('video.common.note'),x]));
      if(a.targetUtilisationPct!==null)rows.push([t('video.v11.targetFacts'),t('video.v11.targetFactsValue',{pct:String(a.targetUtilisationPct),size:formatBytes(Math.max(0,a.headroomBytes))})]);
    }catch(e){rows.push([t('video.common.verdict'),t('video.v11.verdictWarning',{message:e.message})]);}
    rows.push([t('video.common.note'),t('video.v11.estimateNote')]);
    out.replaceChildren(resultTable(rows));
  };
  [dur,v,a,targetMB].forEach(i=>i.addEventListener('input',calc));calc();
  // Round 67: V11 is the one Video Studio tool not on videoTool()
  // (the file only fills the duration), so it wires the same session
  // banner/auto-load itself: a session video fills the duration on
  // open; picking here stores the session file for the other tools.
  let pickGen=0,currentFile=null,loading=false,blocked=false;
  const bannerBox=el('div',{});
  const picker=filePicker({label:t('video.v11.fillDurationLabel'),accept:'video/*',limitMB:tool.limitMB,
    onFiles:files=>{
      let file;
      try{[file]=validateFiles(files,{limitMB:tool.limitMB});}
      catch(e){pickGen++;loading=false;renderBanner();
        st.error(e.message);return;}
      return loadFile(file,false);
    }});
  function renderBanner(){
    const entry=sessionFiles.get('video');
    const state=blocked&&entry?'blocked'
      :entry&&currentFile&&isSameSessionFile(entry.file,currentFile)
        ?'current':'available';
    const banner=sessionBanner({el,copy:videoSessionCopy,entry,
      otherEntry:sessionFiles.others('video')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('video');
        if(e)void loadFile(e.file,true);},
      onSwitch:()=>picker.click(),
      onRemove:()=>{
        const removed=sessionFiles.clear('video');
        if(!removed)return;
        pickGen++;loading=false;blocked=false;
        if(currentFile&&isSameSessionFile(removed.file,currentFile)){
          currentFile=null;dur.value=600;calc();}
        renderBanner();
        st.info(t('video.session.removed',{name:removed.name}));
      }});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  async function loadFile(file,fromSession){
    const gen=++pickGen;loading=true;blocked=false;renderBanner();
    try{
      const check=checkSessionFile(file,{limitMB:tool.limitMB});
      if(!check.ok){
        if(check.reason==='too-large'&&fromSession){
          blocked=true;
          throw new Error(t('video.session.blockedTooLarge',
            {name:file.name,size:formatBytes(file.size),
             limit:formatLimitMB(tool.limitMB)}));
        }
        validateFiles([file],{limitMB:tool.limitMB});
      }
      if(fromSession)st.info(t('video.session.loading',{name:file.name}));
      const {video,url}=await loadVideo(file);
      // The probe video/URL are always released here; the session
      // keeps only the File, never an object URL.
      const release=()=>{video.pause();video.removeAttribute('src');
        video.load();URL.revokeObjectURL(url);};
      if(gen!==pickGen){release();return;}
      sessionFiles.set('video',file);
      loading=false;
      if(Number.isFinite(video.duration)){
        currentFile=file;dur.value=Math.round(video.duration);calc();
        st.ok(t('video.v11.durationFilled',{name:file.name}));}
      else{currentFile=null;st.warn(t('video.v11.noDurationWarn'));}
      release();renderBanner();
    }catch(e){
      if(gen===pickGen){loading=false;renderBanner();st.error(e.message);}
    }
  }
  r.append(bannerBox,el('div',{class:'controls'},field(t('video.v11.durationField'),dur),field(t('video.v11.videoBitrateField'),v),
    field(t('video.v11.audioBitrateField'),a),
    field(t('video.v11.targetSizeField'),targetMB,t('video.v11.targetSizeHint'))),
    el('div',{class:'controls'},
      ...[['json','application/json'],['csv','text/csv'],
        ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
        .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
          try{const ex=sizeEstimateExports({durationSec:num(dur.value,0,0),
              videoMbps:num(v.value,0,0),audioKbps:num(a.value,0,0),
              targetBytes:num(targetMB.value,0,0)*1e6},
              {generatedAt:new Date().toISOString()});
            downloadText(ext==='md'?ex.markdown:ex[ext],
              `file-size-estimate.${ext}`,mime);
            st.ok(t('video.v11.estimateDownloaded',{format:ext.toUpperCase()}));
          }catch(e){st.error(e.message);}}},
          t('video.v11.downloadEstimate',{format:ext.toUpperCase()}))),
      el('button',{class:'btn ghost',onclick:()=>{
        dur.value=600;v.value=16;a.value=192;targetMB.value=500;calc();
        currentFile=null;blocked=false;renderBanner();
        st.info(t('video.v11.resetDefaults'));}},t('video.common.reset'))),
    picker,st.box,out);
  renderBanner();
  watchToolMount(r,{
    onConnected:()=>{
      const entry=sessionFiles.get('video');
      if(entry&&!currentFile)void loadFile(entry.file,true);
      else renderBanner();
    },
    onTeardown:()=>{pickGen++;loading=false;},
  });
  }catch(e){if(r.isConnected){const st=statusBox();r.append(st.box);
    st.error(e?.message||t('tool.loadFailed'));}}
})();},
V12:(r,tool)=>videoTool(r,tool,async({file,video,out,st})=>{
  const analysis=await loadAnalysis(loadInspectMath,out);
  if(!analysis)return;
  const {videoReportExports,bitrateMbps}=analysis;
  const build=()=>videoReportExports({fileName:file.name,type:file.type,
    sizeBytes:file.size,width:video.videoWidth,height:video.videoHeight,
    durationSec:Number.isFinite(video.duration)?video.duration:null,
    lastModified:file.lastModified||null},
    {generatedAt:new Date().toISOString(),presetGuidance:PRESET_VERSION});
  const a=build().analysis;
  const dl=(get,ext,mime,label,primary)=>el('button',
    {class:'btn'+(primary?' primary':''),onclick:()=>{
      downloadText(get(),`${fileStem(file.name)}-video-report.${ext}`,mime);
      st.ok(t('video.v12.reportDownloaded',{label}));}},t('video.v12.downloadReport',{label}));
  out.append(resultTable([...meta(file,video,bitrateMbps),
      [t('video.v01.megapixels'),t('video.v01.mpValue',{value:String(a.megapixels??'—')})],
      [t('video.common.verdict'),a.verdict],...a.reasons.map(x=>[t('video.common.note'),x])]),
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json',t('video.common.formatJson'),true),
      dl(()=>build().markdown,'md','text/markdown',t('video.common.formatMarkdown')),
      dl(()=>build().csv,'csv','text/csv',t('video.common.formatCsv')),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8',t('video.common.formatText'))));
}),
};
