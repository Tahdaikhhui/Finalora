// Shared UI helpers — safe DOM only.
import {formatBytes,formatLimitMB} from './lib/format.js';
import {t} from './lib/i18n.js';
export {formatBytes};
// Browsers strip tab/newline + leading C0/space before parsing a URL
// scheme ("java\tscript:" executes); normalise the same way first.
const UNSAFE_URL=/^(javascript|vbscript|data:(?!image\/(?:png|jpe?g|gif|webp|avif)[;,]))/i;
// data: only for raster images — svg/html data URLs execute script.
export const isUnsafeUrl=v=>UNSAFE_URL.test(String(v).replace(/[\u0000-\u0020\u007f]/g,''));
const URL_ATTRS=['href','src','action','formaction','xlink:href','data',
  'poster','cite','background','ping','longdesc','manifest','codebase',
  'code','archive','classid','dynsrc','lowsrc'];
const FALSE_IS_VALUE=k=>k.startsWith('aria-')||['draggable','contenteditable','spellcheck'].includes(k);
export function el(tag,attrs={},...children){
  const n=document.createElement(tag);
  let deferredValue,hasDeferredValue=false;
  for(const [rawK,v] of Object.entries(attrs||{})){
    // HTML attribute names are case-insensitive: 'HREF'/'OnClick'/'SRCDOC'
    // must hit the same guards as their lowercase spellings, not slip past
    // them into setAttribute (which lowercases the name for us).
    const k=rawK.toLowerCase();
    if(v===null||v===undefined) continue;
    if(v===false&&!FALSE_IS_VALUE(k)) continue;
    if(k==='class') n.className=v;
    else if(k==='text') n.textContent=v;
    else if(k.startsWith('on')){
      // Function handlers only; strings would be inline-handler injection.
      if(typeof v==='function') n.addEventListener(k.slice(2),v);
    }
    else if(k==='dataset'&&v&&typeof v==='object'){
      for(const [dk,dv] of Object.entries(v))
        if(dv!=null&&dk!=='__proto__'&&dk!=='constructor'&&dk!=='prototype')
          n.dataset[dk]=String(dv);
    }
    // Defer value until children exist (select/textarea drop it early).
    else if(k==='value'&&['INPUT','TEXTAREA','SELECT'].includes(n.tagName)){deferredValue=v;hasDeferredValue=true;}
    else if(k==='checked'&&n.tagName==='INPUT') n.checked=!!v;
    else if(k==='srcdoc') n.setAttribute(k,''); // never inject HTML documents via attrs
    else if(URL_ATTRS.includes(k)&&isUnsafeUrl(v)) n.setAttribute(k,'#');
    else n.setAttribute(k,v===true?'':v);
  }
  for(const c of children.flat(9)){
    if(c===null||c===undefined||c===false||c===true) continue;
    n.append(c.nodeType?c:document.createTextNode(String(c)));
  }
  if(hasDeferredValue) n.value=deferredValue;
  return n;
}
export function downloadBlob(blob,filename){
  // sanitizeFilename defences inlined (lib/text.js stays off the
  // shell graph): bidi spoofing, dots/spaces, reserved names.
  let safe=String(filename||'finalora-download')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g,'_')
    .replace(/^[.\s]+/,'').replace(/[.\s]+$/,'').slice(0,180)
    .replace(/[.\s]+$/,'');
  if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(safe))
    safe=safe.replace(/^(\w+)/,'$1-');
  safe=safe||'finalora-download';
  const url=URL.createObjectURL(blob);
  const a=el('a',{href:url,download:safe});
  try{document.body.append(a);a.click();}
  finally{a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);} // revoke even if click throws; late for large blobs
}
// CSV only: UTF-8 BOM for spreadsheet apps; never doubled.
export function downloadText(text,filename,type='text/plain'){
  const body=typeof text==='string'?text:String(text??'');
  const csv=/\.csv$/i.test(String(filename||''))
    ||/^text\/csv\b/i.test(String(type||''));
  const out=csv&&!body.startsWith('\uFEFF')?'\uFEFF'+body:body;
  return downloadBlob(new Blob([out],{type}),filename);
}
export function statusBox(){
  // tabindex -1: focus landing pad for self-disabling controls.
  const box=el('div',{class:'status',role:'status','aria-live':'polite','aria-atomic':'true',tabindex:-1});
  const set=(kind,m)=>{box.className='status '+kind;box.textContent=m==null?'':String(m);};
  return {box,
    info:m=>set('info',m), ok:m=>set('ok',m), warn:m=>set('warn',m),
    error:m=>set('error',m), clear:()=>set('','')};
}
export function progressBar(label){
  const bar=el('progress',{class:'progress',max:100,value:0,'aria-label':label??t('ui.progressLabel')});
  const wrap=el('div',{class:'progress-wrap',hidden:true},bar);
  return {wrap,bar,
    set:(done,total)=>{wrap.hidden=false;
      const t=Number(total)>0?Number(total):100;
      bar.max=t;bar.value=Math.min(Math.max(Number(done)||0,0),t);},
    indeterminate:()=>{wrap.hidden=false;bar.removeAttribute('value');},
    done:()=>{wrap.hidden=true;bar.max=100;bar.value=0;}};
}
function acceptMatches(file,accept){
  if(!accept) return true;
  const name=(file.name||'').toLowerCase(), type=(file.type||'').toLowerCase();
  return accept.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean).some(rule=>{
    if(rule==='*'||rule==='*/*') return true;
    if(rule.startsWith('.')) return name.endsWith(rule);
    if(rule.endsWith('/*')) return type.startsWith(rule.slice(0,-1));
    return type===rule;
  });
}
export function validateFiles(files,{limitMB,accept}={}){
  const list=[...(files||[])];
  if(!list.length) throw new Error(t('ui.validate.chooseFirst'));
  for(const f of list){
    if(f.size===0) throw new Error(t('ui.validate.empty',{name:f.name}));
    if(limitMB&&f.size>limitMB*1024*1024)
      throw new Error(t('ui.validate.tooLarge',{name:f.name,size:formatBytes(f.size),limit:formatLimitMB(limitMB)}));
    if(accept&&!acceptMatches(f,accept))
      throw new Error(t('ui.validate.formatMismatch',{name:f.name,accept}));
  }
  return list;
}
// Prefetch gate: skip Data Saver/2g (tap still loads); no
// Network Information API (Safari) = allowed.
export const prefetchAllowed=conn=>!conn?.saveData
  &&!['slow-2g','2g'].includes(conn?.effectiveType);
// Dropped-file feedback must never look like silent success.
export const dropNotice=(n,multiple)=>!n?t('ui.drop.none')
  :!multiple&&n>1?t('ui.drop.firstOnly',{count:n}):null;
// File picker + drag/drop; button is the single keyboard control.
let pickerSeq=0;
export function filePicker({label,accept='',multiple=false,limitMB,onFiles,hint=''}){
  const deliver=files=>{try{
    Promise.resolve(onFiles(files)).catch(e=>
      announce(t('ui.fileProcessFailed',{error:e?.message||e})));
  }catch(e){announce(t('ui.fileProcessFailed',{error:e?.message||e}));}};
  // tabindex -1 + aria-hidden: input must not be a second invisible stop.
  const input=el('input',{type:'file',accept,multiple:multiple||undefined,class:'visually-hidden',
    tabindex:-1,'aria-hidden':'true',onchange:e=>{
      const picked=[...e.target.files];
      e.target.value=''; // allow re-choosing the same file (change must fire again)
      if(picked.length&&onFiles)deliver(picked);}});
  const hintId='fp-hint-'+(++pickerSeq);
  const btn=el('button',{type:'button',class:'btn primary','aria-describedby':hintId,
    onclick:()=>input.click()},label??t('ui.chooseFile'));
  let dragDepth=0;
  const drop=el('div',{class:'dropzone',
    onclick:e=>{if(e.target!==btn&&!btn.contains(e.target))input.click();},
    ondragenter:e=>{e.preventDefault();dragDepth++;drop.classList.add('drag');},
    ondragover:e=>{e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';drop.classList.add('drag');},
    ondragleave:()=>{if(--dragDepth<=0){dragDepth=0;drop.classList.remove('drag');}},
    ondrop:e=>{e.preventDefault();dragDepth=0;drop.classList.remove('drag');
      // Single-file picker must not hand tools extra dropped files.
      const all=[...(e.dataTransfer?.files||[])];
      const note=dropNotice(all.length,multiple);if(note)announce(note);
      const dropped=all.slice(0,multiple?undefined:1);
      if(dropped.length&&onFiles)deliver(dropped);}},
    btn,el('p',{class:'drop-hint',id:hintId},hint||(limitMB?t('ui.dragHintWithLimit',{limit:formatLimitMB(limitMB)}):t('ui.dragHint'))),input);
  return drop;
}
let fieldSeq=0;
export function field(labelText,control,hint){
  control.id=control.id||('f-'+(++fieldSeq)+'-'+Math.random().toString(36).slice(2,7));
  let hintEl=null;
  if(hint){
    hintEl=el('p',{class:'hint',id:control.id+'-hint'},hint);
    const prev=(control.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
    if(!prev.includes(hintEl.id))prev.push(hintEl.id); // re-wrapping must not duplicate
    control.setAttribute('aria-describedby',prev.join(' '));
  }
  return el('div',{class:'field'},el('label',{for:control.id},labelText),control,hintEl);
}
export const numInput=(value,attrs={})=>el('input',{type:'number',...(value===undefined||value===null?{}:{value}),...attrs});
export const textInput=(value='',attrs={})=>el('input',{type:'text',value:value??'',...attrs});
export function selectInput(options,value){
  const s=el('select',{},(options||[]).map(o=>{
    const [v,t]=Array.isArray(o)?o:[o,o];
    return el('option',{value:v},t??v);}));
  if(value!==undefined&&[...s.options].some(o=>o.value===String(value)))s.value=value;
  return s;
}
const cell=v=>v===null||v===undefined?'':String(v);
// Scrollable wrap needs a name: caption, else headers.
const tableRegionName=(caption,labels)=>{
  if(caption)return String(caption);
  const names=(labels||[]).map(cell).filter(Boolean).slice(0,4);
  return names.length?t('ui.tableRegion',{names:names.join(', ')}):t('ui.table');
};
export function resultTable(rows,caption){ // rows: [label, value]
  return el('div',{class:'table-wrap',tabindex:0,role:'region',
    'aria-label':tableRegionName(caption,(rows||[]).map(r=>r?.[0]))},
    el('table',{class:'result-table'},
    caption?el('caption',{},caption):null,
    el('tbody',{},(rows||[]).map(([k,v])=>el('tr',{},el('th',{scope:'row'},cell(k)),el('td',{},cell(v)))))));
}
export function dataTable(headers,rows,caption){
  return el('div',{class:'table-wrap',tabindex:0,role:'region',
    'aria-label':tableRegionName(caption,headers)},
    el('table',{class:'result-table'},
    caption?el('caption',{},caption):null,
    el('thead',{},el('tr',{},(headers||[]).map(x=>el('th',{scope:'col'},cell(x))))),
    el('tbody',{},(rows||[]).map(r=>el('tr',{},r.map(c=>el('td',{},cell(c))))))));
}
export function extOf(name){
  const s=String(name??'');
  const m=s.match(/\.([^.]+)$/);
  return m&&m.index>0?m[1].toLowerCase():'';
}
export function emptyState(title,message,...actions){
  return el('div',{class:'empty-state'},el('p',{class:'empty-title'},title),
    message?el('p',{class:'hint'},message):null,
    actions.length?el('div',{class:'controls'},...actions):null);
}
let announceSeq=0;
export function announce(message){
  // Round 53 research adoption: ariaNotify() (Baseline Sep 2026) is the
  // native announcement path where present; the live region below is the
  // fallback. Never both — double announcements are worse than either.
  // A throwing native path falls through to the live region.
  if(typeof document.ariaNotify==='function'){
    try{document.ariaNotify(String(message));return;}catch{/* fall back */}
  }
  let live=document.getElementById('route-announcer');
  if(!live){live=el('p',{id:'route-announcer',class:'visually-hidden',role:'status','aria-live':'polite'});
    document.body.append(live);}
  // Token guard against stale announcements.
  const seq=++announceSeq;
  live.textContent='';requestAnimationFrame(()=>{if(seq===announceSeq)live.textContent=message;});
}

// Focus preservation across rebuilds. Label includes associated
// <label> text (inputs have no textContent).
const focusLabel=(c,n)=>{
  const own=(n.getAttribute?.('aria-label')||'').trim();
  if(own||!/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName))
    return (own||n.textContent||'').trim().slice(0,80);
  const lab=(n.id&&[...c.querySelectorAll('label')]
    .find(l=>l.htmlFor===n.id))||n.closest?.('label');
  return (lab?.textContent||'').trim().slice(0,80);
};
export function captureFocus(c){
  try{const a=document.activeElement;
    if(!a||!c?.contains(a)||a===c)return null;
    const tag=a.tagName.toLowerCase(),label=focusLabel(c,a);
    const all=[...c.querySelectorAll(tag)];
    return {tag,label,pos:all.indexOf(a),
      index:Math.max(0,all.filter(n=>focusLabel(c,n)===label).indexOf(a))};
  }catch{return null;}
}
export function restoreFocus(c,key){
  if(!key||!c)return false;
  try{const all=[...c.querySelectorAll(key.tag)]
      .filter(n=>!n.disabled&&n.focus);
    const same=all.filter(n=>focusLabel(c,n)===key.label);
    // Exact label first; removed control falls back to the
    // same-tag control at the captured position, never <body>.
    const target=same[Math.min(key.index,same.length-1)]
      ||all[Math.min(key.pos??0,all.length-1)];
    if(target){target.focus({preventScroll:true});return true;}
  }catch{/* best-effort */}
  return false;
}
