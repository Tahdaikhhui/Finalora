// Web install (Round 36): guarded feature detection only — no fake
// button, no nagging. Three real routes, in priority order:
//   1. navigator.install() (Web Install API; Round-53 research: Chrome 160 Beta, stable ~Jan 2027 — feature-detected, never assumed)
//   2. a deferred beforeinstallprompt event (Chromium install prompt;
//      app.js captures it early into window.__finaloraInstallPrompt
//      because it fires once, usually before Settings is opened)
//   3. manual instructions (iOS Safari Share -> Add to Home Screen,
//      or the generic browser-menu route) with NO button at all.
// Already-installed (display-mode: standalone, or iOS
// navigator.standalone) wins over every route: offering install inside
// the installed app would be a lie. This module is dynamically
// imported from Settings only, so it costs the homepage graph nothing;
// its ui/i18n imports are already-loaded shell modules. Pure decision
// logic (detectInstallState/isIosSafari/readInstallEnv) and the
// controller are Node-testable with fake window/navigator objects;
// only mountInstallSection touches the DOM.
import {el} from '../ui.js';
import {t} from './i18n.js';

export const INSTALL_STATES=Object.freeze(['installed','install-api',
  'deferred-prompt','manual-ios','manual-generic']);

// iOS Safari is the one platform with a known manual route and no
// install prompt/API. iPadOS desktop-mode Safari reports a Macintosh
// UA, so MacIntel + multi-touch counts as iOS; Chrome/Firefox/Edge/
// Opera on iOS (CriOS/FxiOS/EdgiOS/OPiOS) are not Safari and get the
// generic browser-menu instructions instead.
export function isIosSafari({userAgent='',platform='',
    maxTouchPoints=0}={}){
  const ua=String(userAgent||'');
  const ios=/iPhone|iPad|iPod/.test(ua)
    ||(platform==='MacIntel'&&Number(maxTouchPoints)>1);
  if(!ios)return false;
  return /Safari\//.test(ua)
    &&!/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser/.test(ua);
}

// Pure state decision from already-read environment facts. canPrompt
// is true only when a real prompt/API exists to call.
export function detectInstallState({standalone=false,
    hasInstallApi=false,hasDeferredPrompt=false,iosSafari=false}={}){
  if(standalone)return {state:'installed',canPrompt:false};
  if(hasInstallApi)return {state:'install-api',canPrompt:true};
  if(hasDeferredPrompt)return {state:'deferred-prompt',canPrompt:true};
  if(iosSafari)return {state:'manual-ios',canPrompt:false};
  return {state:'manual-generic',canPrompt:false};
}

// Read the facts from a window/navigator pair, guarding every access:
// a throwing getter or missing matchMedia must degrade to manual
// instructions, never break Settings.
export function readInstallEnv(win=globalThis,nav=win?.navigator){
  let standalone=false,hasInstallApi=false,hasDeferredPrompt=false;
  try{
    standalone=!!win?.matchMedia?.('(display-mode: standalone)')?.matches
      ||nav?.standalone===true;
  }catch{/* keep false */}
  try{hasInstallApi=typeof nav?.install==='function';}catch{/* false */}
  try{
    hasDeferredPrompt=typeof win?.__finaloraInstallPrompt?.prompt
      ==='function';
  }catch{/* keep false */}
  let iosSafari=false;
  try{
    iosSafari=isIosSafari({userAgent:nav?.userAgent,
      platform:nav?.platform,maxTouchPoints:nav?.maxTouchPoints});
  }catch{/* keep false */}
  return {standalone,hasInstallApi,hasDeferredPrompt,iosSafari};
}

// Controller: owns the deferred-prompt slot, the appinstalled /
// late-beforeinstallprompt listeners, and one install() attempt.
// onChange receives {state,canPrompt,status,errorName} where status
// is null for a plain state re-render or one of 'accepted',
// 'dismissed', 'installed-now', 'error' after an attempt/event.
// install() resolves {outcome,...} with outcome 'accepted',
// 'dismissed', 'error', 'busy' or 'unavailable' (manual/installed:
// nothing was called, nothing is claimed).
export function createInstallController({win=globalThis,
    nav=win?.navigator,onChange}={}){
  let installed=false,accepted=false,busy=false,disposed=false;
  const current=()=>{
    const s=installed?{state:'installed',canPrompt:false}
      :detectInstallState(readInstallEnv(win,nav));
    // After an accepted prompt the browser is finishing the install;
    // offering the button again before appinstalled could only error.
    return {...s,canPrompt:s.canPrompt&&!accepted&&!busy};
  };
  const emit=(status=null,errorName=null)=>{
    if(!disposed)onChange?.({...current(),status,errorName});
  };
  const onPrompt=e=>{
    // Deferring is the documented pattern: preventDefault stops the
    // browser's own mini-UI so the Settings button owns the prompt.
    e?.preventDefault?.();
    try{win.__finaloraInstallPrompt=e;}catch{/* slot is best-effort */}
    emit();
  };
  const onInstalled=()=>{
    installed=true;accepted=false;
    try{win.__finaloraInstallPrompt=null;}catch{/* best-effort */}
    emit('installed-now');
  };
  win?.addEventListener?.('beforeinstallprompt',onPrompt);
  win?.addEventListener?.('appinstalled',onInstalled);
  async function install(){
    if(busy)return {outcome:'busy',...current()};
    const {state}=current();
    if(state!=='install-api'&&state!=='deferred-prompt')
      return {outcome:'unavailable',...current()};
    busy=true;
    try{
      let outcome;
      if(state==='install-api'){
        // No argument: install this document's app. Resolution means
        // the browser accepted/completed it; dismissal rejects
        // (AbortError/NotAllowedError class), handled below.
        await nav.install();
        outcome='accepted';
      }else{
        const event=win.__finaloraInstallPrompt;
        // Single-use: clear before prompting so a second click can
        // never replay a spent event.
        try{win.__finaloraInstallPrompt=null;}catch{/* best-effort */}
        await event.prompt();
        const choice=await event.userChoice;
        outcome=choice?.outcome==='accepted'?'accepted':'dismissed';
      }
      if(outcome==='accepted')accepted=true;
      busy=false;
      emit(outcome);
      return {outcome,...current()};
    }catch(e){
      busy=false;
      const errorName=e?.name||'Error';
      // A user-dismissed API prompt is a dismissal, not a failure.
      if(errorName==='AbortError'){
        emit('dismissed');
        return {outcome:'dismissed',...current()};
      }
      emit('error',errorName);
      return {outcome:'error',errorName,...current()};
    }
  }
  return {state:current,install,
    dispose(){disposed=true;
      win?.removeEventListener?.('beforeinstallprompt',onPrompt);
      win?.removeEventListener?.('appinstalled',onInstalled);}};
}

const NOTE_KEYS={installed:'settings.installInstalled',
  'manual-ios':'settings.installManualIos',
  'manual-generic':'settings.installManualGeneric'};
const STATUS_KEYS={accepted:'settings.installAccepted',
  dismissed:'settings.installDismissed',
  'installed-now':'settings.installInstalledNow'};

// Settings section body. The button exists in the DOM only while a
// real prompt/API is available; manual states render instructions
// alone. Status is an aria-live region so prompt outcomes (including
// dismissal and errors) are announced, not just shown.
export function mountInstallSection(box,{win=globalThis,
    nav=win?.navigator}={}){
  const note=el('p',{});
  note.tabIndex=-1; // focus target if the button vanishes after a click
  const status=el('p',{class:'hint',role:'status',
    'aria-live':'polite','aria-atomic':'true'});
  const btn=el('button',{type:'button',class:'btn primary'},
    t('settings.installButton'));
  let wasConnected=false;
  const dispose=()=>{
    win?.removeEventListener?.('finalora:cleanup',dispose);
    controller.dispose();};
  const render=({state,canPrompt,status:code,errorName})=>{
    if(box.isConnected)wasConnected=true;
    else if(wasConnected){dispose();return;}
    note.textContent=t(NOTE_KEYS[state]||'settings.installReady');
    status.textContent=code==='error'
      ?t('settings.installError',{error:errorName||'Error'})
      :code?t(STATUS_KEYS[code]):'';
    const hadFocus=typeof document!=='undefined'
      &&document.activeElement===btn;
    box.replaceChildren(note,
      ...(canPrompt?[el('div',{class:'controls'},btn)]:[]),status);
    // Removing the focused button would drop keyboard focus to
    // <body>; land it on the instructions/status note instead.
    if(hadFocus&&!canPrompt)note.focus?.({preventScroll:true});
  };
  const controller=createInstallController({win,nav,onChange:render});
  // Route change disposes even if this section mounted into a root
  // that was never connected (import resolved after leaving Settings);
  // otherwise its window listeners would leak for the session.
  win?.addEventListener?.('finalora:cleanup',dispose,{once:true});
  btn.addEventListener('click',async()=>{
    btn.disabled=true;
    status.textContent=t('settings.installing');
    await controller.install(); // render() via onChange settles UI
    btn.disabled=false;
  });
  render({...controller.state(),status:null,errorName:null});
  return controller;
}
