import {el,filePicker,statusBox,validateFiles,resultTable,dataTable,downloadText,field,numInput,selectInput,baseName} from '../ui.js';
import {parseSubtitles,serializeSubtitles,shiftCues,analyzeCues,repairSubtitles,mergeCues,cuesToText,formatTimestamp} from '../lib/captions.js';

function captionTool(root,tool,build,{multiple=false}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const paste=el('textarea',{rows:6,placeholder:'…or paste subtitle text here','aria-label':'Paste subtitle text'});
  root.append(filePicker({label:multiple?'Choose subtitle files':'Choose a subtitle file',accept:'.srt,.vtt,text/plain',
    multiple,limitMB:tool.limitMB,onFiles:async files=>{
      try{const list=validateFiles(files,{limitMB:tool.limitMB});
        const docs=[];for(const f of list)docs.push({file:f,text:await f.text(),parsed:parseSubtitles(await f.text())});
        out.replaceChildren();st.ok(`${list.length} file(s) read locally.`);
        build({docs,out,st});
      }catch(e){st.error(e.message);}
    }}),
    multiple?null:el('details',{},el('summary',{},'Paste instead'),paste,
      el('button',{class:'btn',onclick:()=>{if(!paste.value.trim()){st.error('Paste subtitle text first.');return;}
        out.replaceChildren();build({docs:[{file:{name:'pasted-subtitles'},text:paste.value,parsed:parseSubtitles(paste.value)}],out,st});}},'Use pasted text')),
    st.box,out,el('button',{class:'btn ghost',onclick:()=>{out.replaceChildren();st.clear();}},'Reset'));
}
const summary=p=>resultTable([['Format detected',p.format.toUpperCase()],['Cues',p.cues.length],
  ['First cue',p.cues[0]?formatTimestamp(p.cues[0].start):'—'],
  ['Last cue ends',p.cues.length?formatTimestamp(p.cues[p.cues.length-1].end):'—'],
  ['Structural errors',p.errors.length]]);
const errorList=p=>p.errors.length?el('div',{},el('h3',{},'Errors'),
  dataTable(['Block','Problem'],p.errors.map(e=>[e.block||'file',e.message])))
  :el('p',{class:'status ok'},'No structural errors found.');
const cueTable=cues=>dataTable(['#','Start','End','Text'],
  cues.slice(0,200).map(c=>[c.index,formatTimestamp(c.start),formatTimestamp(c.end),c.text.replace(/\n/g,' / ')]));
export const captionTools={
C01:(r,t)=>captionTool(r,t,({docs:[d],out})=>{
  const p=parseSubtitles(d.text,'srt');
  out.append(el('p',{class:'hint'},'Validated as SRT (sequence numbers, timestamp syntax, end after start, non-empty text).'),
    summary(p),errorList(p),cueTable(p.cues));}),
C02:(r,t)=>captionTool(r,t,({docs:[d],out})=>{
  const p=parseSubtitles(d.text,'vtt');
  out.append(el('p',{class:'hint'},'Validated as WebVTT (header, cue timing syntax, end after start, non-empty text). NOTE/STYLE/REGION blocks are skipped, not validated in depth.'),
    summary(p),errorList(p),cueTable(p.cues));}),
C03:(r,t)=>captionTool(r,t,({docs:[d],out,st})=>{
  const target=d.parsed.format==='srt'?'vtt':'srt';
  out.append(summary(d.parsed),errorList(d.parsed),
    el('button',{class:'btn primary',onclick:()=>{
      downloadText(serializeSubtitles(d.parsed.cues,target),`${baseName(d.file.name)}.${target}`);
      st.ok(`Converted to ${target.toUpperCase()} and downloaded. Timing and text preserved.`);}},
      `Convert to ${target.toUpperCase()} & download`));}),
C04:(r,t)=>captionTool(r,t,({docs:[d],out,st})=>{
  const offset=numInput(0,{step:100});
  out.append(summary(d.parsed),el('div',{class:'controls'},field('Offset (milliseconds, can be negative)',offset),
    el('button',{class:'btn primary',onclick:()=>{
      const {cues,dropped}=shiftCues(d.parsed.cues,Number(offset.value));
      downloadText(serializeSubtitles(cues,d.parsed.format),`${baseName(d.file.name)}-shifted.${d.parsed.format}`);
      st.ok(`Shifted by ${offset.value} ms.${dropped.length?` Dropped ${dropped.length} cue(s) that moved before 0:00.`:' '}`);}},
      'Shift & download')));}),
C05:(r,t)=>captionTool(r,t,({docs:[d],out})=>{
  const max=numInput(20,{min:5,max:40}),res=el('div',{});
  const run=()=>{const a=analyzeCues(d.parsed.cues,{maxCps:Number(max.value)});
    res.replaceChildren(resultTable([['Average reading speed',a.avgCps+' chars/sec'],
      ['Cues over limit',a.tooFast+' of '+d.parsed.cues.length]]),
      dataTable(['Cue','Duration (s)','Chars','Chars/sec','Verdict'],
        a.rows.filter(x=>x.tooFast).slice(0,100).map(x=>[x.index,x.duration.toFixed(2),x.chars,x.cps,'Too fast'])));};
  out.append(summary(d.parsed),el('div',{class:'controls'},field('Max characters per second',max),
    el('button',{class:'btn primary',onclick:run},'Analyse')),res);run();}),
C06:(r,t)=>captionTool(r,t,({docs:[d],out})=>{
  const max=numInput(42,{min:10,max:100}),res=el('div',{});
  const run=()=>{const a=analyzeCues(d.parsed.cues,{maxLine:Number(max.value)});
    res.replaceChildren(resultTable([['Cues with long lines',a.longLineCues+' of '+d.parsed.cues.length]]),
      dataTable(['Cue','Long line lengths'],a.rows.filter(x=>x.longLines.length).slice(0,100)
        .map(x=>[x.index,x.longLines.join(', ')])));};
  out.append(summary(d.parsed),el('div',{class:'controls'},field('Max characters per line',max),
    el('button',{class:'btn primary',onclick:run},'Check')),res);run();}),
C07:(r,t)=>captionTool(r,t,({docs:[d],out})=>{
  const a=analyzeCues(d.parsed.cues);
  const invalid=d.parsed.cues.filter(c=>c.end<=c.start);
  out.append(summary(d.parsed),
    a.overlaps.length?dataTable(['Cue','Next cue','Overlap (ms)'],a.overlaps.map(o=>[o.a,o.b,o.overlapMs]))
      :el('p',{class:'status ok'},'No overlapping cues.'),
    invalid.length?el('p',{class:'status error'},`${invalid.length} cue(s) end at or before they start.`)
      :el('p',{class:'status ok'},'All cue ranges are valid.'));}),
C08:(r,t)=>captionTool(r,t,({docs:[d],out,st})=>{
  const ts=el('input',{type:'checkbox'});const pre=el('pre',{class:'text-preview'},cuesToText(d.parsed.cues));
  ts.addEventListener('change',()=>{pre.textContent=cuesToText(d.parsed.cues,{timestamps:ts.checked});});
  out.append(summary(d.parsed),field('Include timestamps',ts),pre,
    el('button',{class:'btn primary',onclick:()=>{downloadText(pre.textContent,`${baseName(d.file.name)}-transcript.txt`);
      st.ok('Transcript downloaded.');}},'Download transcript (.txt)'));}),
C09:(r,t)=>captionTool(r,t,({docs:[d],out,st})=>{
  let cues=d.parsed.cues.map(c=>({...c}));
  const tbody=el('tbody',{});
  const render=()=>{tbody.replaceChildren(...cues.map((c,i)=>{
    const start=numInput(c.start,{min:0,step:100,'aria-label':`Cue ${i+1} start ms`});
    const end=numInput(c.end,{min:0,step:100,'aria-label':`Cue ${i+1} end ms`});
    const text=el('textarea',{rows:2,'aria-label':`Cue ${i+1} text`},c.text);
    start.onchange=()=>c.start=Number(start.value);end.onchange=()=>c.end=Number(end.value);
    text.onchange=()=>c.text=text.value;
    return el('tr',{},el('td',{},i+1),el('td',{},start),el('td',{},end),el('td',{},text),
      el('td',{},el('button',{class:'btn small ghost',onclick:()=>{cues.splice(i,1);render();}},'Delete'))); }));};
  render();
  const fmt=selectInput([['srt','SRT'],['vtt','WebVTT']],d.parsed.format);
  out.append(el('p',{class:'hint'},'Times are milliseconds. Meaning is never rewritten for you — edits are yours.'),
    el('div',{class:'table-wrap'},el('table',{class:'result-table editor-table'},
      el('thead',{},el('tr',{},['#','Start (ms)','End (ms)','Text',''].map(x=>el('th',{scope:'col'},x)))),tbody)),
    el('div',{class:'controls'},
      el('button',{class:'btn',onclick:()=>{const last=cues[cues.length-1];
        cues.push({index:cues.length+1,start:last?last.end:0,end:last?last.end+2000:2000,text:'New cue'});render();}},'Add cue'),
      field('Export format',fmt),
      el('button',{class:'btn primary',onclick:()=>{
        const bad=cues.filter(c=>c.end<=c.start);
        if(bad.length){st.error(`${bad.length} cue(s) end at or before they start — fix before export.`);return;}
        downloadText(serializeSubtitles(cues,fmt.value),`${baseName(d.file.name)}-edited.${fmt.value}`);
        st.ok('Edited subtitles downloaded.');}},'Export subtitles')));}),
C10:(r,t)=>captionTool(r,t,({docs:[d],out,st})=>{
  const rep=repairSubtitles(d.text);
  out.append(el('h3',{},'Proposed repairs'),
    rep.changes.length?el('ul',{},rep.changes.map(c=>el('li',{},c)))
      :el('p',{},'No safely correctable structural problems found.'),
    el('h3',{},'Remaining errors after repair'),
    rep.remainingErrors.length?dataTable(['Block','Problem'],rep.remainingErrors.map(e=>[e.block||'file',e.message]))
      :el('p',{class:'status ok'},'None.'),
    el('p',{class:'hint'},'Overlaps and wording are never silently changed — review remaining errors yourself.'),
    el('button',{class:'btn primary',onclick:()=>{downloadText(rep.text,`${baseName(d.file.name)}-repaired.${rep.format}`);
      st.ok('Repaired file downloaded.');}},'Download repaired file'));}),
C11:(r,t)=>captionTool(r,t,({docs,out,st})=>{
  if(docs.length<2){out.append(el('p',{class:'status warn'},'Choose at least two subtitle files, in merge order.'));return;}
  const offsets=docs.map((d,i)=>numInput(0,{step:1000,'aria-label':`Offset ms for ${d.file.name}`}));
  const fmt=selectInput([['srt','SRT'],['vtt','WebVTT']],'srt');
  out.append(dataTable(['Order','File','Cues'],docs.map((d,i)=>[i+1,d.file.name,d.parsed.cues.length])),
    el('div',{class:'controls'},docs.map((d,i)=>field(`Offset ms — ${d.file.name}`,offsets[i])),
    field('Output format',fmt),
    el('button',{class:'btn primary',onclick:()=>{
      const merged=mergeCues(docs.map((d,i)=>({cues:d.parsed.cues,offsetMs:Number(offsets[i].value)})));
      downloadText(serializeSubtitles(merged,fmt.value),`merged-subtitles.${fmt.value}`);
      st.ok(`Merged ${merged.length} cues, sorted by start time. Check overlaps with C07.`);}},'Merge & download')));},
  {multiple:true}),
C12:(r,t)=>captionTool(r,t,({docs:[d],out,st})=>{
  const a=analyzeCues(d.parsed.cues);
  const report={tool:'Finalora C12 Subtitle Quality Report',generatedAt:new Date().toISOString(),
    file:d.file.name,format:d.parsed.format,cues:d.parsed.cues.length,
    structuralErrors:d.parsed.errors,overlaps:a.overlaps,averageCps:a.avgCps,
    cuesOver20Cps:a.tooFast,cuesWithLinesOver42:a.longLineCues,
    verdict:d.parsed.errors.length?'Failed — structural errors':(a.overlaps.length||a.tooFast)?'Warning':'Passed (structural + timing checks)'};
  out.append(summary(d.parsed),resultTable([['Verdict',report.verdict],
    ['Average reading speed',a.avgCps+' chars/sec'],['Overlaps',a.overlaps.length]]),errorList(d.parsed),
    el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),
      `${baseName(d.file.name)}-subtitle-report.json`,'application/json');st.ok('JSON report downloaded.');}},
      'Download JSON report'));})};
