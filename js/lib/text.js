// Pure text / naming logic.
export function textStats(text){
  const t=String(text);
  const words=(t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)||[]).length;
  const sentences=(t.match(/[^.!?…]+[.!?…]+/g)||[]).length;
  const paragraphs=t.split(/\n\s*\n/).filter(p=>p.trim()).length;
  const lines=t?t.split('\n').length:0;
  return {characters:t.length,charactersNoSpaces:t.replace(/\s/g,'').length,words,sentences,paragraphs,lines,
    readingMinutes:Math.round(words/200*100)/100,speakingMinutes:Math.round(words/150*100)/100,
    avgWordLength:words?Math.round(t.replace(/[^A-Za-zÀ-ÿ]/g,'').length/words*100)/100:0};
}
export function slugifyFilename(name,{lowercase=true,separator='-',maxLength=80,keepExtension=true}={}){
  let base=String(name),ext='';
  const m=base.match(/(\.[A-Za-z0-9]{1,10})$/);
  if(m&&keepExtension){ ext=m[1].toLowerCase(); base=base.slice(0,-m[1].length); }
  base=base.normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/&/g,' and ').replace(/[^A-Za-z0-9]+/g,separator)
    .replace(new RegExp(`\\${separator}{2,}`,'g'),separator)
    .replace(new RegExp(`^\\${separator}|\\${separator}$`,'g'),'');
  if(lowercase) base=base.toLowerCase();
  if(!base) base='file';
  if(base.length>maxLength) base=base.slice(0,maxLength).replace(new RegExp(`\\${separator}$`),'');
  return base+ext;
}
export function renameFiles(names,{prefix='',suffix='',find='',replace='',numbering=false,start=1,pad=3,pattern='',lowercase=false,spaces='keep'}={}){
  return names.map((name,i)=>{
    const m=String(name).match(/^(.*?)(\.[^.]+)?$/); let base=m[1],ext=m[2]||'';
    if(find) base=base.split(find).join(replace);
    if(spaces==='hyphen') base=base.replace(/\s+/g,'-');
    if(spaces==='underscore') base=base.replace(/\s+/g,'_');
    if(lowercase) base=base.toLowerCase();
    const num=String(start+i).padStart(pad,'0');
    let out;
    if(pattern) out=pattern.replaceAll('{name}',base).replaceAll('{n}',num).replaceAll('{ext}',ext.replace('.',''));
    else out=`${prefix}${base}${suffix}${numbering?'-'+num:''}${ext}`;
    return {from:name,to:out};
  });
}
export function formatBytes(n){
  if(!isFinite(n)) return '—';
  const u=['B','KB','MB','GB','TB']; let i=0,v=Math.abs(n);
  while(v>=1024&&i<u.length-1){v/=1024;i++;}
  return `${(n<0?'-':'')}${v>=100||i===0?v.toFixed(0):v.toFixed(1)} ${u[i]}`;
}
export function formatDuration(sec){
  if(!isFinite(sec)) return '—';
  sec=Math.round(sec); const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  const p=n=>String(n).padStart(2,'0');
  return h?`${h}:${p(m)}:${p(s)}`:`${m}:${p(s)}`;
}
export function gcd(a,b){return b?gcd(b,a%b):a;}
export function aspectRatio(w,h){
  if(!w||!h) return '—'; const g=gcd(Math.round(w),Math.round(h));
  const rw=Math.round(w)/g,rh=Math.round(h)/g;
  return (rw<=64&&rh<=64)?`${rw}:${rh}`:`${(w/h).toFixed(2)}:1`;
}
export function csvEscape(v){ const s=String(v??''); return /[",\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s; }
export function toCsv(rows,headers){
  return [headers.join(','),...rows.map(r=>headers.map(h=>csvEscape(r[h])).join(','))].join('\n')+'\n';
}
export function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
