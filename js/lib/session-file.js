// Unified playground session file (Round 67): one in-memory File per
// studio (all six studios), shared by that studio's tools for this tab,
// so a file chosen once auto-loads in the studio's other tools.
// Honest limits: memory only — never uploaded, never written to
// disk/OPFS/storage, lost on reload/tab close (OPFS rejected:
// persisting user media beyond the tab is a privacy change, not a
// convenience). Studios are isolated; the other studio's entry is
// only ever described in a note, never loaded. No object URLs here:
// each tool creates/revokes its own preview URL from the shared File,
// so existing dispose paths are unchanged. Caps stay per-tool:
// checkSessionFile() refuses without evicting. No imports (el/t/
// formatBytes injected for the banner), so it costs the homepage
// nothing and tests can use isolated store instances. Banner copy
// is resolved by callers; formatBytes likewise.
export const SESSION_STUDIOS=Object.freeze(['audio','video','image','caption','document','delivery']);
const isStudio=s=>SESSION_STUDIOS.includes(s);
// Real File in the browser; plain {name,size,...} in tests. Anything
// else is refused rather than failing mysteriously in the next tool.
export function isSessionFileLike(file){
  return !!file&&typeof file==='object'
    &&typeof file.name==='string'&&file.name.length>0
    &&Number.isFinite(file.size)&&file.size>=0;
}
export function isSameSessionFile(a,b){
  if(!a||!b)return false;
  if(a===b)return true;
  return isSessionFileLike(a)&&isSessionFileLike(b)
    &&a.name===b.name&&a.size===b.size
    &&(a.type||'')===(b.type||'')
    &&(a.lastModified||0)===(b.lastModified||0);
}
// Accept patterns wrappers use ('audio/*', exact MIME, '.ext'). An
// empty reported type never matches a MIME pattern; callers that did
// not type-check manual picks (audio/video validate size, then
// decode) must not pass `accept`, or auto-load would be stricter
// than picking by hand.
export function sessionAcceptMatches(file,accept){
  if(!accept)return true;
  const type=String(file?.type||'').toLowerCase();
  const name=String(file?.name||'').toLowerCase();
  return String(accept).split(',').map(s=>s.trim().toLowerCase())
    .filter(Boolean)
    .some(pat=>pat.startsWith('.')?name.endsWith(pat)
      :pat.endsWith('/*')?type.startsWith(pat.slice(0,-1))
      :type===pat);
}
// Pure per-tool gate: {ok:true} or {ok:false,reason:'missing'|
// 'empty'|'too-large'|'type-mismatch'}. Never mutates the store.
export function checkSessionFile(entry,{limitMB,accept}={}){
  const file=entry?.file??entry;
  if(!isSessionFileLike(file))return {ok:false,reason:'missing'};
  if(file.size===0)return {ok:false,reason:'empty'};
  if(Number.isFinite(limitMB)&&limitMB>0&&file.size>limitMB*1024*1024)
    return {ok:false,reason:'too-large',limitMB,size:file.size};
  if(accept&&!sessionAcceptMatches(file,accept))
    return {ok:false,reason:'type-mismatch',accept};
  return {ok:true};
}
export function createSessionFileStore(){
  const entries=new Map();
  let seq=0;
  return {
    // Store/replace the studio's file; entry or null (unknown
    // studio / non-file: nothing stored).
    set(studio,file){
      if(!isStudio(studio)||!isSessionFileLike(file))return null;
      const entry=Object.freeze({studio,file,name:file.name,
        size:file.size,type:file.type||'',
        lastModified:file.lastModified||0,seq:++seq});
      entries.set(studio,entry);
      return entry;
    },
    get(studio){return isStudio(studio)?entries.get(studio)||null:null;},
    // Remove one studio's file (other studio untouched); returns it.
    // Entries held for OTHER studios (isolation note only, never loaded).
    others(studio){return [...entries.values()].filter(e=>e.studio!==studio);},
    clear(studio){
      if(!isStudio(studio))return null;
      const previous=entries.get(studio)||null;
      if(!previous)return null;
      entries.delete(studio);
      return previous;
    },
  };
}
// App singleton: module state = tab state; reload = empty session.
export const sessionFiles=createSessionFileStore();
// Mount lifecycle for a root rendered detached then swapped in (the
// router does this). onConnected fires once in the document —
// auto-loading before then would decode for a page nobody sees.
// onTeardown fires when a root that WAS connected leaves it, so
// wrappers revoke object URLs/stop playback. Never connected within
// timeoutMs (superseded route): observer disconnects, nothing
// fires, no observer leaks onto <body>. Returns a cancel function.
export function watchToolMount(root,{onConnected,onTeardown,
    timeoutMs=30000}={}){
  if(!root||typeof root!=='object')return ()=>{};
  let connected=!!root.isConnected,done=false,observer=null,timer=null;
  const cleanup=()=>{observer?.disconnect();observer=null;
    if(timer){clearTimeout(timer);timer=null;}};
  const finish=fn=>{if(done)return;done=true;cleanup();fn?.();};
  if(connected)onConnected?.();
  if(typeof MutationObserver==='undefined'
      ||typeof document==='undefined'||!document.body)
    return ()=>finish(null);
  observer=new MutationObserver(()=>{
    if(done)return;
    if(!connected&&root.isConnected){
      connected=true;
      if(timer){clearTimeout(timer);timer=null;}
      onConnected?.();
    }else if(connected&&!root.isConnected)finish(onTeardown);
  });
  observer.observe(document.body,{childList:true,subtree:true});
  if(!connected){
    timer=setTimeout(()=>finish(null),timeoutMs);
    timer?.unref?.();
  }
  return ()=>finish(null);
}
// Loaded-file banner. `copy` carries the studio's catalogue strings
// resolved by the caller (literal t() calls in audio.js/video.js,
// so orphan/placeholder scans see every key): loaded/available/
// otherStudio(name,size), blocked(name,size,limit), and plain
// privacy/use/switch/remove/hint strings (hint = pre-file discoverability). States: current (loaded here:
// Switch/Remove), available (in session, not here, e.g. after
// Reset: Use/Switch/Remove, Use inert while loading), blocked (over
// this tool's cap: honest refusal, file stays in session). No entry
// but the other studio has one: isolation note only. Nothing
// anywhere: renders nothing. Names reach el() as text nodes, never
// innerHTML, so a hostile filename stays inert.
export function sessionBanner({el,copy,entry,otherEntry,
    state='available',limitLabel,loading=false,
    onUse,onSwitch,onRemove}={}){
  if(!entry){
    if(!otherEntry)return copy.hint
      ?el('div',{class:'status info',role:'status'},el('p',{},copy.hint))
      :null;
    return el('div',{class:'status info',role:'status'},
      el('p',{},copy.otherStudio(otherEntry.name,otherEntry.size)));
  }
  const line=state==='blocked'
    ?copy.blocked(entry.name,entry.size,limitLabel)
    :copy[state==='current'?'loaded':'available'](entry.name,entry.size);
  const buttons=[];
  if(state==='available'&&onUse)
    buttons.push(el('button',{type:'button',class:'btn primary',
      disabled:loading||undefined,
      onclick:()=>{if(!loading)onUse();}},copy.use));
  if(onSwitch)
    buttons.push(el('button',{type:'button',class:'btn',
      onclick:()=>onSwitch()},copy.switch));
  if(onRemove)
    buttons.push(el('button',{type:'button',class:'btn ghost',
      onclick:()=>onRemove()},copy.remove));
  return el('div',{class:'status '+(state==='blocked'?'warn':'info'),
      role:'status'},
    el('p',{},line),
    el('p',{class:'hint'},copy.privacy),
    buttons.length?el('div',{class:'controls'},buttons):null);
}
