// Pure subtitle logic — Node + browser.
export function parseTimestamp(s){
  const m=String(s).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/);
  if(!m) return null;
  const ms=Number(m[4].padEnd(3,'0'));
  return ((Number(m[1]||0)*60+Number(m[2]))*60+Number(m[3]))*1000+ms;
}
export function formatTimestamp(ms,sep=','){
  ms=Math.max(0,Math.round(ms));
  const h=Math.floor(ms/3600000),mi=Math.floor(ms%3600000/60000),se=Math.floor(ms%60000/1000),m=ms%1000;
  const p=(n,l=2)=>String(n).padStart(l,'0');
  return `${p(h)}:${p(mi)}:${p(se)}${sep}${p(m,3)}`;
}
const TIME_LINE=/^(\S+)\s+-->\s+(\S+)(.*)$/;
export function parseSubtitles(text,format){
  const clean=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const fmt=format||(/^\s*WEBVTT/.test(clean)?'vtt':'srt');
  const errors=[],cues=[];
  const blocks=clean.split(/\n{2,}/).map(b=>b.trim()).filter(Boolean);
  let expected=1;
  blocks.forEach((block,bi)=>{
    const lines=block.split('\n');
    if(fmt==='vtt'&&bi===0&&/^WEBVTT/.test(lines[0])){ lines.shift(); if(!lines.length) return; }
    if(fmt==='vtt'&&/^(NOTE|STYLE|REGION)\b/.test(lines[0])) return;
    let idx=0,id=null;
    if(fmt==='srt'&&/^\d+$/.test(lines[0].trim())){ id=Number(lines[0].trim()); idx=1;
      if(id!==expected) errors.push({block:bi+1,message:`Sequence number ${id}, expected ${expected}`});
      expected=id+1;
    } else if(fmt==='vtt'&&!TIME_LINE.test(lines[0])){ id=lines[0].trim(); idx=1; }
    else if(fmt==='srt'){ errors.push({block:bi+1,message:'Missing sequence number'}); }
    const tl=lines[idx]&&lines[idx].match(TIME_LINE);
    if(!tl){ errors.push({block:bi+1,message:'Missing or malformed timestamp line'}); return; }
    const start=parseTimestamp(tl[1]),end=parseTimestamp(tl[2]);
    if(start===null||end===null){ errors.push({block:bi+1,message:`Unparseable timestamp: ${lines[idx]}`}); return; }
    if(end<=start) errors.push({block:bi+1,message:'End time is not after start time'});
    const cueText=lines.slice(idx+1).join('\n').trim();
    if(!cueText) errors.push({block:bi+1,message:'Cue has no text'});
    cues.push({index:cues.length+1,id,start,end,text:cueText,settings:(tl[3]||'').trim()});
  });
  if(fmt==='vtt'&&!/^\s*WEBVTT/.test(clean)) errors.unshift({block:0,message:'Missing WEBVTT header'});
  if(!cues.length&&!errors.length) errors.push({block:0,message:'No cues found'});
  return {format:fmt,cues,errors};
}
export function serializeSubtitles(cues,format){
  if(format==='vtt'){
    return 'WEBVTT\n\n'+cues.map(c=>`${formatTimestamp(c.start,'.')} --> ${formatTimestamp(c.end,'.')}${c.settings?' '+c.settings:''}\n${c.text}`).join('\n\n')+'\n';
  }
  return cues.map((c,i)=>`${i+1}\n${formatTimestamp(c.start)} --> ${formatTimestamp(c.end)}\n${c.text}`).join('\n\n')+'\n';
}
export function shiftCues(cues,offsetMs){
  const dropped=[];
  const out=cues.map(c=>({...c,start:c.start+offsetMs,end:c.end+offsetMs}))
    .filter(c=>{ if(c.end<=0){dropped.push(c.index);return false;} c.start=Math.max(0,c.start); return true; });
  return {cues:out,dropped};
}
export function analyzeCues(cues,{maxCps=20,maxLine=42}={}){
  const rows=cues.map(c=>{
    const dur=(c.end-c.start)/1000;
    const chars=c.text.replace(/\n/g,' ').replace(/<[^>]+>/g,'').length;
    const cps=dur>0?chars/dur:Infinity;
    const lines=c.text.split('\n').map(l=>l.replace(/<[^>]+>/g,''));
    return {index:c.index,start:c.start,end:c.end,duration:dur,chars,cps:Math.round(cps*10)/10,
      longLines:lines.filter(l=>l.length>maxLine).map(l=>l.length),
      lineCount:lines.length,tooFast:cps>maxCps};
  });
  const overlaps=[];
  for(let i=1;i<cues.length;i++) if(cues[i].start<cues[i-1].end)
    overlaps.push({a:cues[i-1].index,b:cues[i].index,overlapMs:cues[i-1].end-cues[i].start});
  return {rows,overlaps,tooFast:rows.filter(r=>r.tooFast).length,
    longLineCues:rows.filter(r=>r.longLines.length).length,
    avgCps:rows.length?Math.round(rows.reduce((s,r)=>s+(isFinite(r.cps)?r.cps:0),0)/rows.length*10)/10:0};
}
export function repairSubtitles(text,format){
  const changes=[]; let t=String(text).replace(/^\uFEFF/,'');
  if(t!==String(text)) changes.push('Removed byte-order mark');
  if(/\r/.test(t)){ t=t.replace(/\r\n?/g,'\n'); changes.push('Normalised line endings to LF'); }
  const fmt=format||(/^\s*WEBVTT/.test(t)?'vtt':'srt');
  if(fmt==='vtt'&&!/^\s*WEBVTT/.test(t)){ t='WEBVTT\n\n'+t.trimStart(); changes.push('Added missing WEBVTT header'); }
  // fix single-digit / dot separators in srt timestamps, spaces around arrow
  const fixed=t.replace(/(\d{1,2}:\d{2}:\d{2})\.(\d{3})/g,(m,a,b)=> fmt==='srt'?`${a},${b}`:m);
  if(fixed!==t){ changes.push('Converted timestamp decimal points to commas (SRT)'); t=fixed; }
  const parsed=parseSubtitles(t,fmt);
  const cues=parsed.cues.map(c=>({...c}));
  cues.forEach((c,i)=>{
    if(c.end<=c.start){ c.end=c.start+1000; changes.push(`Cue ${i+1}: end set to start + 1s (was not after start)`); }
    if(i>0&&c.start<cues[i-1].end){ /* report only, do not silently retime overlaps */ }
  });
  if(fmt==='srt'&&parsed.errors.some(e=>/Sequence|Missing sequence/.test(e.message)))
    changes.push('Renumbered cues sequentially from 1');
  const out=serializeSubtitles(cues,fmt);
  return {text:out,format:fmt,cues,changes,remainingErrors:parseSubtitles(out,fmt).errors};
}
export function mergeCues(parts){ // parts: [{cues, offsetMs}]
  let all=[];
  for(const p of parts){ const {cues}=shiftCues(p.cues,p.offsetMs||0); all=all.concat(cues); }
  all.sort((a,b)=>a.start-b.start);
  return all.map((c,i)=>({...c,index:i+1}));
}
export function cuesToText(cues,{timestamps=false}={}){
  return cues.map(c=>(timestamps?`[${formatTimestamp(c.start)}] `:'')+c.text.replace(/<[^>]+>/g,'').replace(/\n/g,' ')).join('\n')+'\n';
}
