// Shared UI helpers — safe DOM only (textContent, never innerHTML with user data).
import {formatBytes} from './lib/text.js';
export {formatBytes};
export function el(tag,attrs={},...children){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v===null||v===undefined||v===false) continue;
    if(k==='class') n.className=v;
    else if(k==='text') n.textContent=v;
    else if(k.startsWith('on')&&typeof v==='function') n.addEventListener(k.slice(2),v);
    else if(k==='dataset') Object.assign(n.dataset,v);
    else n.setAttribute(k,v===true?'':v);
  }
  for(const c of children.flat(9)){
    if(c===null||c===undefined||c===false) continue;
    n.append(c.nodeType?c:document.createTextNode(String(c)));
  }
  return n;
}
export const h=(t,a,...c)=>el(t,a,...c);
export function downloadBlob(blob,filename){
  const url=URL.createObjectURL(blob);
  const a=el('a',{href:url,download:filename});document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
export const downloadText=(text,filename,type='text/plain')=>downloadBlob(new Blob([text],{type}),filename);
export function statusBox(){
  const box=el('div',{class:'status',role:'status','aria-live':'polite'});
  return {box,
    info:m=>{box.className='status info';box.textContent=m;},
    ok:m=>{box.className='status ok';box.textContent=m;},
    warn:m=>{box.className='status warn';box.textContent=m;},
    error:m=>{box.className='status error';box.textContent=m;},
    clear:()=>{box.className='status';box.textContent='';}};
}
export function progressBar(){
  const bar=el('progress',{class:'progress',max:100,value:0,'aria-label':'Processing progress'});
  const wrap=el('div',{class:'progress-wrap',hidden:true},bar);
  return {wrap,set:(done,total)=>{wrap.hidden=false;bar.max=total||100;bar.value=done;},
    done:()=>{wrap.hidden=true;}};
}
export function validateFiles(files,{limitMB,accept}={}){
  const list=[...files];
  if(!list.length) throw new Error('Choose at least one file first.');
  for(const f of list){
    if(limitMB&&f.size>limitMB*1024*1024)
      throw new Error(`"${f.name}" is ${formatBytes(f.size)} — over this tool's ${limitMB} MB local-processing limit. Try a smaller file; nothing was uploaded.`);
    if(f.size===0) throw new Error(`"${f.name}" is empty (0 bytes).`);
  }
  return list;
}
// Accessible file picker + drag/drop. onFiles(FileList/array)
export function filePicker({label='Choose file',accept='',multiple=false,limitMB,onFiles,hint=''}){
  const input=el('input',{type:'file',accept,multiple:multiple||undefined,class:'visually-hidden',
    'aria-label':label,onchange:e=>{if(e.target.files.length)onFiles([...e.target.files]);}});
  const btn=el('button',{type:'button',class:'btn primary',onclick:()=>input.click()},label);
  const drop=el('div',{class:'dropzone',tabindex:0,role:'button','aria-label':label+' — or drop files here',
    onclick:e=>{if(e.target===drop||e.target.classList.contains('drop-hint'))input.click();},
    onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();input.click();}},
    ondragover:e=>{e.preventDefault();drop.classList.add('drag');},
    ondragleave:()=>drop.classList.remove('drag'),
    ondrop:e=>{e.preventDefault();drop.classList.remove('drag');
      if(e.dataTransfer.files.length)onFiles([...e.dataTransfer.files]);}},
    btn,el('p',{class:'drop-hint'},hint||`or drag & drop here${limitMB?` · max ${limitMB} MB per file`:''} · processed on this device`),input);
  return drop;
}
export function field(labelText,control,hint){
  const id='f-'+Math.random().toString(36).slice(2,9);
  control.id=control.id||id;
  return el('div',{class:'field'},el('label',{for:control.id},labelText),control,
    hint?el('p',{class:'hint'},hint):null);
}
export const numInput=(value,attrs={})=>el('input',{type:'number',value,...attrs});
export const textInput=(value='',attrs={})=>el('input',{type:'text',value,...attrs});
export function selectInput(options,value){
  const s=el('select',{},options.map(([v,t])=>el('option',{value:v},t)));
  if(value!==undefined)s.value=value; return s;
}
export function resultTable(rows){ // rows: [label, value]
  return el('div',{class:'table-wrap'},el('table',{class:'result-table'},
    el('tbody',{},rows.map(([k,v])=>el('tr',{},el('th',{scope:'row'},k),el('td',{},String(v)))))));
}
export function dataTable(headers,rows){
  return el('div',{class:'table-wrap'},el('table',{class:'result-table'},
    el('thead',{},el('tr',{},headers.map(x=>el('th',{scope:'col'},x)))),
    el('tbody',{},rows.map(r=>el('tr',{},r.map(c=>el('td',{},String(c))))))));
}
export async function sha256Hex(fileOrBuffer){
  const buf=fileOrBuffer instanceof ArrayBuffer?fileOrBuffer:await fileOrBuffer.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',buf);
  return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export function baseName(name){return name.replace(/\.[^.]+$/,'');}
export function extOf(name){const m=name.match(/\.([^.]+)$/);return m?m[1].toLowerCase():'';}
