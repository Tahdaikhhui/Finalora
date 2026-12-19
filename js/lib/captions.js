// Pure subtitle logic — Node + browser.
export function parseTimestamp(s){
  // Hours capped at 6 digits: an unbounded \d+ overflowed to Infinity,
  // which then poisoned cue math and JSON exports (Infinity -> null).
  const m=String(s).trim().match(/^(?:(\d{1,6}):)?(\d{1,3}):(\d{2})[.,](\d{1,3})$/);
  if(!m) return null;
  const hours=m[1]===undefined?0:Number(m[1]), mins=Number(m[2]), secs=Number(m[3]);
  if(secs>59) return null;
  if(m[1]!==undefined&&mins>59) return null; // mm:ss form may exceed 59 minutes
  const ms=Number(m[4].padEnd(3,'0'));
  const total=((hours*60+mins)*60+secs)*1000+ms;
  return Number.isFinite(total)?total:null;
}
export function formatTimestamp(ms,sep=','){
  ms=Number.isFinite(ms)?Math.max(0,Math.round(ms)):0;
  const h=Math.floor(ms/3600000),mi=Math.floor(ms%3600000/60000),se=Math.floor(ms%60000/1000),m=ms%1000;
  const p=(n,l=2)=>String(n).padStart(l,'0');
  return `${p(h)}:${p(mi)}:${p(se)}${sep}${p(m,3)}`;
}
const TIME_LINE=/^(\S+)\s+-->\s+(\S+)(.*)$/;
const VTT_HEADER=/^WEBVTT(?:[ \t].*)?$/;
export function parseSubtitles(text,format){
  const clean=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const firstLine=clean.split('\n',1)[0].trim();
  const fmt=format||(VTT_HEADER.test(firstLine)?'vtt':'srt');
  const errors=[],cues=[];
  const blocks=clean.split(/\n{2,}/).map(b=>b.trim()).filter(Boolean);
  let expected=1;
  blocks.forEach((block,bi)=>{
    const lines=block.split('\n');
    if(fmt==='vtt'&&bi===0&&VTT_HEADER.test(lines[0].trim())){
      // Header block may carry metadata lines; drop the whole block unless
      // it also contains a cue (no blank line after the header).
      if(!lines.some(l=>TIME_LINE.test(l))) return;
      lines.shift();
    }
    if(fmt==='vtt'&&/^(NOTE|STYLE|REGION)(?:[ \t]|$)/.test(lines[0])) return;
    let idx=0,id=null;
    if(fmt==='srt'&&/^\d+$/.test(lines[0].trim())){ id=Number(lines[0].trim()); idx=1;
      if(!Number.isSafeInteger(id)){ errors.push({block:bi+1,message:'Sequence number is implausibly large'}); id=null; }
      else if(id!==expected) errors.push({block:bi+1,message:`Sequence number ${id}, expected ${expected}`});
      if(id!==null)expected=id+1;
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
  if(fmt==='vtt'&&!VTT_HEADER.test(firstLine)) errors.unshift({block:0,message:'Missing WEBVTT header'});
  if(!cues.length&&!errors.length) errors.push({block:0,message:'No cues found'});
  return {format:fmt,cues,errors};
}
function safeCueText(text){
  // A blank line inside cue text would split the cue on re-parse; collapse it.
  const t=String(text??'').replace(/\r\n?/g,'\n').replace(/\n[ \t]*\n+/g,'\n').trim();
  return t||' ';
}
// Non-finite times fail loudly; silently dropping the cue produced
// an incomplete download reported as success.
function checkCues(cues){
  if(!Array.isArray(cues))throw new TypeError('Cues must be a list.');
  cues.forEach((c,i)=>{if(!c||!Number.isFinite(c.start)
    ||!Number.isFinite(c.end))
    throw new Error(`Cue ${i+1} has no valid start/end time.`);});
  return cues;
}
export function serializeSubtitles(cues,format){
  const clean=checkCues(cues);
  if(format==='vtt'){
    return 'WEBVTT\n\n'+clean.map(c=>{
      const id=typeof c.id==='string'?c.id.replace(/[\r\n]+/g,' ').trim():'';
      // A cue id of NOTE/STYLE/REGION/WEBVTT would re-parse as a comment/
      // style/header block and silently swallow the cue; drop such ids.
      const idLine=id&&!id.includes('-->')
        &&!/^(NOTE|STYLE|REGION|WEBVTT)(?:[ \t]|$)/.test(id)?id+'\n':'';
      return `${idLine}${formatTimestamp(c.start,'.')} --> ${formatTimestamp(c.end,'.')}${c.settings?' '+String(c.settings).replace(/[\r\n]+/g,' '):''}\n${safeCueText(c.text)}`;
    }).join('\n\n')+'\n';
  }
  return clean.map((c,i)=>`${i+1}\n${formatTimestamp(c.start)} --> ${formatTimestamp(c.end)}\n${safeCueText(c.text)}`).join('\n\n')+'\n';
}
export function shiftCues(cues,offsetMs){
  if(!Number.isFinite(offsetMs)) throw new TypeError('Offset must be a finite number of milliseconds.');
  const dropped=[];
  const out=checkCues(cues)
    .map(c=>({...c,start:c.start+offsetMs,end:c.end+offsetMs}))
    .filter(c=>{ if(c.end<=0){dropped.push(c.index);return false;} c.start=Math.max(0,c.start); return true; });
  return {cues:out,dropped};
}
// Linear tag stripper with the same matches as /<[^>]+>/g. The regex is
// quadratic on hostile cue text with many '<' and no '>' (each '<' rescans
// to end-of-string): 200 KB of '<a' took >10 s. Here indexOf jumps past
// each '>' once, and a '<' with no later '>' ends the scan as literal text.
const stripTags=s=>{
  const str=String(s);let out='',i=0;
  while(i<str.length){
    const lt=str.indexOf('<',i);
    if(lt===-1){out+=str.slice(i);break;}
    const gt=str.indexOf('>',lt+1);
    if(gt===-1){out+=str.slice(i);break;}
    if(gt===lt+1){out+=str.slice(i,lt+1);i=lt+1;continue;} // '<>' is not a tag
    out+=str.slice(i,lt);i=gt+1;
  }
  return out;
};
const charCount=s=>[...s].length; // code points, not UTF-16 units
export function analyzeCues(cues,{maxCps=20,maxLine=42}={}){
  maxCps=Number.isFinite(maxCps)&&maxCps>0?maxCps:20;
  maxLine=Number.isFinite(maxLine)&&maxLine>0?maxLine:42;
  const rows=cues.map(c=>{
    const dur=(c.end-c.start)/1000;
    const text=String(c.text??'');
    const chars=charCount(stripTags(text.replace(/\n/g,' ')));
    const cps=dur>0?chars/dur:Infinity;
    const lines=text.split('\n').map(l=>stripTags(l));
    return {index:c.index,start:c.start,end:c.end,duration:dur,chars,
      cps:Number.isFinite(cps)?Math.round(cps*10)/10:Infinity,
      longLines:lines.filter(l=>charCount(l)>maxLine).map(l=>charCount(l)),
      lineCount:lines.length,tooFast:cps>maxCps};
  });
  // Overlaps must be judged in time order, not file order.
  const sorted=[...cues].sort((a,b)=>a.start-b.start||a.end-b.end);
  const overlaps=[];
  let latestEnd=-Infinity,latestIndex=null;
  for(const c of sorted){
    if(c.start<latestEnd)
      overlaps.push({a:latestIndex,b:c.index,overlapMs:latestEnd-c.start});
    if(c.end>latestEnd){latestEnd=c.end;latestIndex=c.index;}
  }
  const finite=rows.filter(r=>Number.isFinite(r.cps)&&r.duration>0);
  // Duration-weighted average (total chars / total cue time). A plain mean
  // of per-cue rates lets one very short cue dominate the headline number.
  const totalChars=finite.reduce((sum,r)=>sum+r.chars,0);
  const totalDur=finite.reduce((sum,r)=>sum+r.duration,0);
  return {rows,overlaps,tooFast:rows.filter(r=>r.tooFast).length,
    longLineCues:rows.filter(r=>r.longLines.length).length,
    avgCps:totalDur>0?Math.round(totalChars/totalDur*10)/10:0};
}
export function repairSubtitles(text,format){
  const changes=[]; const original=String(text); let t=original.replace(/^\uFEFF/,'');
  if(t!==original) changes.push('Removed byte-order mark');
  if(/\r/.test(t)){ t=t.replace(/\r\n?/g,'\n'); changes.push('Normalised line endings to LF'); }
  const fmt=format||(VTT_HEADER.test(t.split('\n',1)[0].trim())?'vtt':'srt');
  if(fmt==='vtt'&&!VTT_HEADER.test(t.split('\n',1)[0].trim())){
    t='WEBVTT\n\n'+t.trimStart(); changes.push('Added missing WEBVTT header'); }
  // Timestamp decimal separator must match the format (comma SRT, dot WebVTT).
  const fixed=t.replace(
    /^((?:\d{1,3}:)?\d{1,3}:\d{2})([.,])(\d{1,3})(\s+-->\s+(?:\d{1,3}:)?\d{1,3}:\d{2})([.,])(\d{1,3})/gm,
    (m,a,sep1,b,mid,sep2,c)=>fmt==='srt'
      ?`${a},${b}${mid},${c}`:`${a}.${b}${mid}.${c}`);
  if(fixed!==t){ changes.push(fmt==='srt'
    ?'Converted timestamp decimal points to commas (SRT)'
    :'Converted timestamp decimal commas to points (WebVTT)'); t=fixed; }
  if(fmt==='vtt'&&/^(NOTE|STYLE|REGION)(?:[ \t]|$)/m.test(t))
    changes.push('NOTE/STYLE/REGION blocks are not carried into the repaired file');
  const parsed=parseSubtitles(t,fmt);
  const droppedBlocks=parsed.errors.filter(e=>/timestamp/i.test(e.message)).length;
  if(droppedBlocks) changes.push(`${droppedBlocks} block(s) with missing/unparseable timestamps could not be repaired and are NOT in the output — review the original`);
  const cues=parsed.cues.map(c=>({...c}));
  cues.forEach((c,i)=>{
    if(c.end<=c.start){ c.end=c.start+1000; changes.push(`Cue ${i+1}: end set to start + 1s (was not after start)`); }
    if(!c.text.trim()) changes.push(`Cue ${i+1}: has no text (left as-is)`);
  });
  const {overlaps}=analyzeCues(cues);
  if(overlaps.length) changes.push(`${overlaps.length} overlapping cue pair(s) left unchanged — retiming overlaps is an editorial decision`);
  if(fmt==='srt'&&parsed.errors.some(e=>/Sequence|Missing sequence/.test(e.message)))
    changes.push('Renumbered cues sequentially from 1');
  const out=serializeSubtitles(cues,fmt);
  return {text:out,format:fmt,cues,changes,remainingErrors:parseSubtitles(out,fmt).errors};
}
export function mergeCues(parts){ // parts: [{cues, offsetMs}]
  if(!Array.isArray(parts))throw new TypeError('Merge parts must be a list.');
  let all=[]; const dropped=[];
  for(const p of parts){
    // Missing offset = 0; present-but-invalid must not merge at 0.
    const offset=p?.offsetMs===undefined||p?.offsetMs===null?0:p.offsetMs;
    const r=shiftCues(p?.cues,offset);
    all=all.concat(r.cues); dropped.push(...r.dropped);
  }
  all.sort((a,b)=>a.start-b.start||a.end-b.end);
  const cues=all.map((c,i)=>({...c,index:i+1}));
  cues.dropped=dropped; // non-enumerable-ish extra info for callers that check
  return cues;
}
const ENTITIES={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"',"&apos;":"'",'&nbsp;':' '};
export function cuesToText(cues,{timestamps=false}={}){
  return (Array.isArray(cues)?cues:[]).map(c=>(timestamps?`[${formatTimestamp(c?.start)}] `:'')
    +stripTags(c?.text??'').replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g,m=>ENTITIES[m])
      .replace(/&#(\d+|[xX][0-9a-fA-F]+);/g,(m,n)=>{
        const cp=n[0]==='x'||n[0]==='X'?parseInt(n.slice(1),16):Number(n);
        // No NUL/C0 controls (terminal escape in txt exports) and no lone
        // surrogates in the output; out-of-range stays literal.
        return cp>=0x20&&cp<=0x10FFFF&&!(cp>=0xD800&&cp<=0xDFFF)
          &&cp!==0x7F?String.fromCodePoint(cp):m;})
      .replace(/\n/g,' ')).join('\n')+'\n';
}

// Overlap resolution preview (C07): trim each cue's end to just before the
// next cue starts. Text and start times are NEVER changed; a cue that would
// become shorter than minMs is left untouched and reported as unresolved —
// retiming that far is an editorial decision, not an automatic fix.
export function resolveOverlaps(cues,{gapMs=40,minMs=400}={}){
  // Negative gap would falsely report a resolution; clamp to sane values.
  gapMs=Number.isFinite(gapMs)?Math.max(0,gapMs):40;
  minMs=Number.isFinite(minMs)?Math.max(0,minMs):400;
  const sorted=[...(Array.isArray(cues)?cues:[])]
    .sort((a,b)=>a.start-b.start||a.end-b.end)
    .map(c=>({...c}));
  const changes=[],unresolved=[];
  // Trimming cue i to end before cue i+1 also clears it against every
  // later cue, so adjacent trimming is sufficient when it succeeds. When
  // it cannot (unresolved), that long cue may still overlap cues beyond
  // the next one; track the latest-ending earlier cue so those overlaps
  // are reported unresolved instead of silently remaining in the export.
  let latest=null;
  for(let i=0;i<sorted.length;i++){
    const c=sorted[i],next=sorted[i+1];
    if(latest&&c.start<latest.end&&latest!==sorted[i-1])
      unresolved.push({index:latest.index,
        reason:`Still overlaps cue ${c.index} after the attempted trim`});
    if(next&&c.end>next.start){
      const newEnd=next.start-gapMs;
      if(newEnd-c.start>=minMs){
        changes.push({index:c.index,from:c.end,to:newEnd});
        c.end=newEnd;
      }else unresolved.push({index:c.index,
        reason:`Trimming would leave ${Math.max(0,newEnd-c.start)} ms (< ${minMs} ms minimum)`});
    }
    if(!latest||c.end>latest.end)latest=c;
  }
  return {cues:sorted,changes,unresolved};
}
