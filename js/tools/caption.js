import {el,filePicker,statusBox,validateFiles,resultTable,dataTable,downloadText,field,numInput,selectInput,captureFocus,restoreFocus,formatBytes} from '../ui.js';
import {parseSubtitles,serializeSubtitles,shiftCues,analyzeCues,repairSubtitles,mergeCues,cuesToText,formatTimestamp,resolveOverlaps} from '../lib/captions.js';
import {num,fileStem,textStats,readabilityStats,topWords,stripTagsLinear} from '../lib/text.js';
import {createLazyLoader} from '../lib/load-module.js';
import {formatLimitMB} from '../lib/format.js';
import {sessionFiles,checkSessionFile,isSameSessionFile,
  sessionBanner,watchToolMount} from '../lib/session-file.js';
import {t} from '../lib/i18n.js';
// Lazy Caption Studio catalogue: registers caption.* messages on import.
// Only this studio module imports it, so it stays off the homepage graph.
import '../lib/i18n-caption.js';
// Round 30: verdict/report builders (~50 KB raw) load only when a
// file is picked in a tool that needs them, split by tool group,
// instead of shipping with every Caption Studio open. Successful
// loads are cached; failures are not, so the Retry in loadAnalysis
// genuinely retries (Round 28 image.js pattern). captions.js stays
// static: parsing/serialising and the synchronous pure helpers
// below (convertCues/cpsReport/shiftPlan/…) need it on pick.
const loadValidate=createLazyLoader(()=>import('../lib/caption-analysis-validate.js'));
const loadConvert=createLazyLoader(()=>import('../lib/caption-analysis-convert.js'));
const loadAnalyze=createLazyLoader(()=>import('../lib/caption-analysis-analyze.js'));
const loadEdit=createLazyLoader(()=>import('../lib/caption-analysis-edit.js'));
// Loading state in the tool output while the group arrives; a load
// failure is stated plainly with a working Retry and no verdict or
// export is offered until the real module loaded. Returns null when
// superseded (new pick / paste / Reset detached the output mid-load).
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
// Batch engine (~61 KB raw plus its transitive graph) loads only when a
// multi-file batch validation actually starts, not when any Caption
// Studio tool opens. Successful load is cached; a failed load is not,
// so retrying works.
const loadBatch=createLazyLoader(()=>import('../lib/batch.js'));
// Phase H: on-device Translator/Detector engine loads only when the
// C09 editor opens; absent-API browsers get an explained state.
const loadTranslate=createLazyLoader(
  ()=>import('../lib/caption-translate-ui.js'));

const MIME={srt:'text/plain;charset=utf-8',vtt:'text/vtt;charset=utf-8'};
const downloadSubs=(cues,format,name)=>downloadText(serializeSubtitles(cues,format),name,MIME[format]);
// Round 68 unified playground (audio/video pattern, Round 67): one
// in-memory session file shared across Caption Studio tools. The
// accept gate for session loads matches the picker/manual validation
// exactly. Pasted text is not a file: it is never stored as the
// session file, and using it only unloads the session file from THIS
// tool (the banner then offers it again). Session banner copy,
// resolved here so every catalogue key is a literal t() call in this
// file (orphan/placeholder scans). `seed` copy is for C11, which
// truly needs two or more files: the session file is offered as a
// starting file, never auto-loaded into a dead end. C12 is multiple
// but works with one file, so it auto-loads like the single tools.
const CAPTION_SESSION_ACCEPT='.srt,.vtt,text/plain';
function captionSessionCopy({seed=false,blockedType=false}={}){
  return {
    loaded:(name,size)=>seed
      ?t('caption.session.loadedSeed',{name,size:formatBytes(size)})
      :t('caption.session.loaded',{name,size:formatBytes(size)}),
    available:(name,size)=>seed
      ?t('caption.session.availableSeed',{name,size:formatBytes(size)})
      :t('caption.session.available',{name,size:formatBytes(size)}),
    blocked:(name,size,limit)=>blockedType
      ?t('caption.session.blockedType',{name,size:formatBytes(size)})
      :t('caption.session.blockedTooLarge',
        {name,size:formatBytes(size),limit}),
    otherStudio:(name,size)=>t('caption.session.otherStudio',
      {name,size:formatBytes(size)}),
    get privacy(){return t('caption.session.privacy');},
    get use(){return seed?t('caption.session.useSeed')
      :t('caption.session.use');},
    get switch(){return t('caption.session.switch');},
    get remove(){return t('caption.session.remove');},
    get hint(){return t('caption.session.hint');},
  };
}
function captionTool(root,tool,build,{multiple=false,seedOnly=false}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const bannerBox=el('div',{});
  let generation=0;
  // `currentFiles` are the files built in THIS tool (empty after a
  // paste: pasted text is not a file); the session entry is the
  // single file shared across Caption Studio. Reset unloads this
  // tool only; removing from the session unloads this tool only if
  // it shows that file. A failed pick/read never replaces the
  // session file. `switching` marks a banner Switch pick: in the
  // seed-only tool (C11) a plain single pick beside a seeded
  // starting file merges as the next file, while a Switch pick
  // replaces the starting file.
  let currentFiles=[],loading=false,blockedReason=null,switching=false;
  const paste=el('textarea',{rows:6,placeholder:t('caption.common.pastePlaceholder'),'aria-label':t('caption.common.pasteAria')});
  const accept=docs=>{
    const container=el('div',{});
    out.replaceChildren(container);
    const built=build({docs,out:container,st});
    if(built&&typeof built.catch==='function')
      built.catch(e=>{if(container.isConnected)st.error(e.message);});
  };
  const picker=filePicker({label:multiple?t('caption.common.chooseFiles'):t('caption.common.chooseFile'),accept:CAPTION_SESSION_ACCEPT,
    multiple,limitMB:tool.limitMB,onFiles:files=>loadPicked(files)});
  function renderBanner(){
    const entry=sessionFiles.get('caption');
    const state=blockedReason&&entry?'blocked'
      :entry&&currentFiles.some(f=>isSameSessionFile(entry.file,f))
        ?'current':'available';
    const banner=sessionBanner({el,
      copy:captionSessionCopy({seed:seedOnly,
        blockedType:blockedReason==='type-mismatch'}),
      entry,otherEntry:sessionFiles.others('caption')[0]||null,state,
      limitLabel:formatLimitMB(tool.limitMB),loading,
      onUse:()=>{const e=sessionFiles.get('caption');
        if(e)void loadFiles([e.file],true);},
      // Switch = open the same picker (choose or drop a replacement);
      // the session file is replaced only after the new file parses.
      onSwitch:()=>{switching=true;picker.click();},
      onRemove:removeSession});
    bannerBox.replaceChildren(...(banner?[banner]:[]));
  }
  function unloadTool(){
    generation++;loading=false;currentFiles=[];blockedReason=null;
    switching=false;out.replaceChildren();
  }
  function removeSession(){
    const removed=sessionFiles.clear('caption');
    if(!removed)return;
    // Cancel any in-flight load: it must not re-store the file the
    // user just removed (or become the new session file unseen).
    generation++;loading=false;blockedReason=null;switching=false;
    // Removing a file this tool is showing unloads the tool too; a
    // paste or a different build here stays.
    if(currentFiles.some(f=>isSameSessionFile(removed.file,f)))
      unloadTool();
    renderBanner();
    st.info(t('caption.session.removed',{name:removed.name}));
  }
  async function loadFiles(files,fromSession){
    const gen=++generation;loading=true;blockedReason=null;renderBanner();
    try{
      let list;
      if(fromSession){
        // Per-tool limit + accept gate, exactly as this tool's
        // picker: a session file over this tool's cap or of a type
        // this tool cannot open is refused honestly and stays in
        // the session for other tools (blocked banner), never
        // evicted. (All Caption Studio tools share the 5 MB cap
        // today, so the size refusal is a guard, not a common path.)
        const [file]=files;
        const check=checkSessionFile(file,{limitMB:tool.limitMB,
          accept:CAPTION_SESSION_ACCEPT});
        if(!check.ok){
          if(check.reason==='too-large'||check.reason==='type-mismatch'){
            blockedReason=check.reason;
            throw new Error(check.reason==='too-large'
              ?t('caption.session.blockedTooLarge',{name:file.name,
                size:formatBytes(file.size),
                limit:formatLimitMB(tool.limitMB)})
              :t('caption.session.blockedType',{name:file.name,
                size:formatBytes(file.size)}));
          }
          validateFiles(files,{limitMB:tool.limitMB,
            accept:CAPTION_SESSION_ACCEPT}); // throws its message
        }
        list=[file];
      }else list=validateFiles(files,{limitMB:tool.limitMB,
        accept:CAPTION_SESSION_ACCEPT});
      if(fromSession)
        st.info(t('caption.session.loading',{name:list[0].name}));
      const docs=[];
      for(const f of list){
        const text=await f.text();
        docs.push({file:f,text,parsed:parseSubtitles(text)});
      }
      if(gen!==generation)return;
      // Only files that validated, read AND parsed become the
      // session file, and only a single-file load sets it: the
      // session holds one file, so a multi-file pick (or C11's
      // seeded set) leaves the existing session file untouched
      // rather than silently promoting the first pick. A file with
      // structural errors still parses (C01/C02/C10 exist to show
      // and repair them), so it seeds like any readable file.
      if(list.length===1)sessionFiles.set('caption',list[0]);
      currentFiles=[...list];loading=false;
      const mojibake=docs.some(d=>(d.text.match(/\uFFFD/g)||[]).length>3);
      st.ok(t('caption.common.filesRead',{count:list.length})+
        (mojibake?t('caption.common.mojibakeWarning'):''));
      renderBanner();
      accept(docs);
    }catch(e){
      if(gen===generation){loading=false;renderBanner();st.error(e.message);}
    }
  }
  function loadPicked(files){
    const wasSwitching=switching;switching=false;
    // Seed-only tool with a starting file loaded: one more plain
    // pick is the next file to merge, not a replacement.
    if(seedOnly&&!wasSwitching&&currentFiles.length===1
        &&files?.length===1
        &&!isSameSessionFile(files[0],currentFiles[0]))
      return loadFiles([currentFiles[0],files[0]],false);
    return loadFiles(files,false);
  }
  root.append(bannerBox,picker,
    el('details',{},el('summary',{},t('caption.common.pasteInstead')),paste,
      el('button',{class:'btn',onclick:()=>{
        generation++; // a pending file read must not overwrite the paste
        loading=false;
        if(!paste.value.trim()){renderBanner();
          st.error(t('caption.common.pasteFirst'));return;}
        if(new Blob([paste.value]).size>tool.limitMB*1024*1024){
          renderBanner();
          st.error(t('caption.common.pasteTooBig',{limit:tool.limitMB}));return;}
        // Pasted text is not a file and is never stored in the
        // session; it only replaces what this tool is showing, so
        // the banner offers the session file again afterwards.
        currentFiles=[];blockedReason=null;switching=false;
        st.ok(t('caption.common.pastedRead'));
        renderBanner();
        accept([{file:{name:'pasted-subtitles'},text:paste.value,parsed:parseSubtitles(paste.value)}]);
      }},t('caption.common.usePasted'))),
    st.box,out,el('button',{class:'btn ghost',
      onclick:()=>{unloadTool();st.clear();paste.value='';
        renderBanner();}},t('caption.common.reset')));
  renderBanner();
  // Auto-load the session file once the mount is actually in the
  // document (the router renders detached, then swaps) — except in
  // the seed-only tool, where the banner honestly offers it as a
  // starting file instead. Teardown cancels any in-flight read so
  // it cannot store a session file for a page nobody sees; the
  // session File itself stays for the next Caption Studio tool.
  watchToolMount(root,{
    onConnected:()=>{
      const entry=sessionFiles.get('caption');
      if(entry&&!seedOnly&&!currentFiles.length)
        void loadFiles([entry.file],true);
      else renderBanner();
    },
    onTeardown:()=>{generation++;loading=false;},
  });
}
// Round 20 pass 19: live verdict panel + 4-format report downloads.
function reportPanel(build,stem,st,label=t('caption.c04.shiftPlanLabel')){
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
      body.replaceChildren(resultTable([[t('caption.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('caption.common.note'),x])]));
      if(a.verdict!==lastVerdict){lastVerdict=a.verdict;
        live.textContent=`${label}: ${a.verdict}`;}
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
          st.ok(t('caption.common.reportPanelDownloaded',{label:label[0].toUpperCase()+label.slice(1),format:ext.toUpperCase()}));
        }catch(e){st.error(e.message);}}},
        t('caption.common.reportPanelButton',{label,format:ext.toUpperCase()}))));
  return {box,show,downloads};
}
const summary=p=>resultTable([[t('caption.common.formatDetected'),p.format.toUpperCase()],[t('caption.common.cues'),p.cues.length],
  [t('caption.common.firstCue'),p.cues[0]?formatTimestamp(p.cues[0].start):'—'],
  [t('caption.common.lastCueEnds'),p.cues.length?formatTimestamp(p.cues[p.cues.length-1].end):'—'],
  [t('caption.common.structuralErrors'),p.errors.length]]);
const errorList=p=>p.errors.length?el('div',{},el('h3',{},t('caption.common.errors')),
  dataTable([t('caption.common.block'),t('caption.common.problem')],p.errors.slice(0,100).map(e=>[e.block||t('caption.common.file'),e.message])),
  p.errors.length>100?el('p',{class:'hint'},t('caption.common.showingErrors',{count:p.errors.length})):null)
  :el('p',{role:'status',class:'status ok'},t('caption.common.noStructuralErrors'));
const cueTable=cues=>el('div',{},
  dataTable(['#',t('caption.common.start'),t('caption.common.end'),t('caption.common.text')],
    cues.slice(0,200).map(c=>[c.index,formatTimestamp(c.start),formatTimestamp(c.end),c.text.replace(/\n/g,' / ')])),
  cues.length>200?el('p',{class:'hint'},t('caption.common.showingCues',{count:cues.length})):null);
// Proportional cue timeline: real positions/durations, overlaps visible.
function timeline(cues){
  if(!cues.length)return null;
  const end=Math.max(...cues.map(c=>c.end),1);
  const shown=cues.slice(0,500);
  const bar=el('div',{class:'caption-timeline',role:'img',
    style:'position:relative;height:30px;border:1px solid var(--border,#888);border-radius:8px;overflow:hidden;margin:.5rem 0',
    'aria-label':t('caption.common.timelineAria',{count:cues.length,end:formatTimestamp(end)})});
  for(const c of shown){
    const seg=el('div',{class:'caption-seg',
      title:t('caption.common.timelineSegment',{index:c.index,start:formatTimestamp(c.start),end:formatTimestamp(c.end),text:c.text.replace(/\n/g,' ').slice(0,80)}),
      style:`position:absolute;top:4px;bottom:4px;border-radius:3px;background:var(--accent,#8c6a1d);opacity:.75;left:${(c.start/end*100).toFixed(2)}%;width:${Math.max(0.2,(c.end-c.start)/end*100).toFixed(2)}%`});
    bar.append(seg);
  }
  return el('div',{},el('h3',{},t('caption.common.timelineHeading')),bar,
    el('p',{class:'hint'},t('caption.common.timelineHint',{end:formatTimestamp(end),
      first500:cues.length>500?t('caption.common.timelineFirst500'):''})));
}
function requireCues(d,st){
  if(d.parsed.cues.length)return true;
  st.error(t('caption.common.noReadableCues'));
  return false;
}
// Greedy word-wrap for C06: line breaks only — words, order and timing are
// never changed. A single word longer than the limit stays on its own line
// (it cannot be split without altering the text) and is reported as such.
function wrapCueText(text,maxLine){
  const words=stripTagsLinear(text).split(/\s+/).filter(Boolean);
  if(!words.length)return {lines:[],oversizeWords:[]};
  const lines=[];let line='';
  for(const w of words){
    if(!line)line=w;
    else if([...line].length+1+[...w].length<=maxLine)line+=' '+w;
    else{lines.push(line);line=w;}
  }
  if(line)lines.push(line);
  return {lines,oversizeWords:words.filter(w=>[...w].length>maxLine)};
}
function validatorView(d,format,out,st,note,analysis){
  const {captionStats,captionVerdict,validationExports}=analysis;
  const p=parseSubtitles(d.text,format);
  const a=analyzeCues(p.cues);
  const stats=captionStats(p.cues);
  const {verdict,reasons}=captionVerdict({structuralErrors:p.errors.length,
    overlaps:a.overlaps.length,tooFast:a.tooFast,longLineCues:a.longLineCues,
    emptyCues:stats.emptyCues});
  const issueRows=[
    ...p.errors.map(e=>({kind:'structural',cue:e.block||'file',detail:e.message})),
    ...a.overlaps.map(o=>({kind:'overlap',cue:`${o.a} / ${o.b}`,
      detail:t('caption.validator.issueOverlap',{ms:o.overlapMs})})),
    ...a.rows.filter(r=>r.tooFast).map(r=>({kind:'reading-speed',cue:r.index,
      detail:t('caption.validator.issueSpeed',{cps:String(r.cps)})})),
    ...a.rows.filter(r=>r.longLines.length).map(r=>({kind:'long-line',cue:r.index,
      detail:t('caption.validator.issueLongLine',{chars:Math.max(...r.longLines)})}))];
  out.append(el('p',{class:'hint'},note),summary(p),
    resultTable([[t('caption.common.verdict'),verdict],
      [t('caption.common.coverage'),t('caption.validator.coverage',{pct:String(stats.coveragePct),span:String(stats.spanSec),covered:String(stats.coveredSec)})],
      [t('caption.common.avgSpeed'),t('caption.common.charsPerSec',{value:String(a.avgCps)})],
      [t('caption.validator.cuesOver20'),a.tooFast],
      [t('caption.validator.cuesLongLine'),a.longLineCues],
      [t('caption.validator.emptyCues'),stats.emptyCues],
      [t('caption.common.gapsOver2s'),t('caption.common.gapsValue',{count:stats.gapsOver2s,longest:String(stats.longestGapSec)})],
      [t('caption.validator.shortestLongest'),stats.shortestCueSec===null?'—'
        :t('caption.validator.shortestLongestValue',{shortest:String(stats.shortestCueSec),longest:String(stats.longestCueSec)})]]),
    reasons.length?el('div',{},el('h3',{},t('caption.common.why')),el('ul',{},
      ...reasons.map(r=>el('li',{},r)))):null,
    errorList(p),
    // Round 23 pass 22: one measured builder for JSON/CSV/Markdown/txt;
    // the issue CSV is offered even when clean (header only = no issues).
    el('div',{class:'controls'},
      ...[['json','application/json',t('caption.validator.downloadValidation')],
          ['csv','text/csv',t('caption.validator.downloadIssues')],
          ['md','text/markdown',
            t('caption.validator.downloadReportFormat',{format:'Markdown'})],
          ['txt','text/plain;charset=utf-8',
            t('caption.validator.downloadReportFormat',{format:'TXT'})]]
        .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
          const ex=validationExports({format,cueCount:p.cues.length,
            structuralErrors:p.errors.length,overlaps:a.overlaps.length,
            tooFast:a.tooFast,longLineCues:a.longLineCues,
            emptyCues:stats.emptyCues,
            nonPositiveCues:stats.nonPositiveCues,
            coveragePct:stats.coveragePct,spanSec:stats.spanSec,
            coveredSec:stats.coveredSec,avgCps:a.avgCps,
            gapsOver2s:stats.gapsOver2s,
            longestGapSec:stats.longestGapSec,issues:issueRows},
            {fileName:d.file.name,
             generatedAt:new Date().toISOString()});
          downloadText(ext==='md'?ex.markdown:ex[ext],
            `${fileStem(d.file.name)}-${format}-validation.${ext}`,mime);
          st.ok(ext==='csv'?t('caption.validator.issuesDownloaded')
            :t('caption.validator.validationDownloaded'));}},label))),
    timeline(p.cues),cueTable(p.cues));
}

// --- Round 9 pure logic (Node-testable; no browser globals) ---
// C03 conversion plan: what survives, what is honestly lost, per target.
export function convertCues(cues,{from,to,stripTags=false}={}){
  if(!['srt','vtt'].includes(from)||!['srt','vtt'].includes(to))
    throw new Error(t('caption.c03.errFormats'));
  if(!Array.isArray(cues))throw new Error(t('caption.common.errCuesList'));
  const tagged=cues.filter(c=>stripTagsLinear(c.text||'')!==(c.text||'')).length;
  const withSettings=cues.filter(c=>c.settings).length;
  const withIds=cues.filter(c=>typeof c.id==='string'&&c.id).length;
  const invalid=cues.filter(c=>!(c.end>c.start)).length;
  const losses=[];
  if(to==='srt'&&withSettings)losses.push(t('caption.c03.lossSettings',{count:withSettings}));
  if(to==='srt'&&withIds)losses.push(t('caption.c03.lossIds',{count:withIds}));
  if(from==='vtt'&&to==='srt')losses.push(t('caption.c03.lossBlocks'));
  if(stripTags&&tagged)losses.push(t('caption.c03.lossTags',{count:tagged}));
  if(invalid)losses.push(t('caption.c03.lossInvalid',{count:invalid}));
  const out=cues.map(c=>({...c,
    text:stripTags?stripTagsLinear(c.text||''):c.text,
    ...(to==='srt'?{settings:'',id:undefined}:{})}));
  return {cues:out,from,to,losses,taggedCues:tagged,
    settingsDropped:to==='srt'?withSettings:0,
    idsDropped:to==='srt'?withIds:0,invalidRanges:invalid,
    sameFormat:from===to};
}
// C05 reading-speed report: distribution buckets + too-short cues, so a
// single average never hides the worst cues.
export function cpsReport(cues,{maxCps=20,minDurationSec=1}={}){
  const limit=Number(maxCps),minDur=Number(minDurationSec);
  if(!Number.isFinite(limit)||limit<5||limit>60)
    throw new Error(t('caption.c05.errMaxCps'));
  if(!Number.isFinite(minDur)||minDur<0||minDur>10)
    throw new Error(t('caption.c05.errMinDuration'));
  const a=analyzeCues(cues,{maxCps:limit});
  const buckets={within:0,over:0,wellOver:0,invalid:0};
  for(const r of a.rows){
    if(!(r.duration>0))buckets.invalid++;
    else if(r.cps<=limit)buckets.within++;
    else if(r.cps<=limit*1.5)buckets.over++;
    else buckets.wellOver++;
  }
  const short=a.rows.filter(r=>r.duration>0&&r.duration<minDur);
  const worst=[...a.rows].filter(r=>Number.isFinite(r.cps))
    .sort((x,y)=>y.cps-x.cps).slice(0,10)
    .map(r=>({index:r.index,cps:r.cps,durationSec:Math.round(r.duration*100)/100,chars:r.chars}));
  return {maxCps:limit,minDurationSec:minDur,cueCount:cues.length,
    avgCps:a.avgCps,tooFast:a.tooFast,buckets,
    shortCues:short.map(r=>r.index),worst,
    rows:a.rows.map(r=>({index:r.index,startMs:r.start,endMs:r.end,
      durationSec:Math.round(r.duration*1000)/1000,chars:r.chars,
      cps:Number.isFinite(r.cps)?r.cps:null,tooFast:r.tooFast}))};
}

// --- Round 10 pure logic ---
// C04 shift plan: dropped vs clamped-to-zero are different outcomes and
// are counted separately; overlaps after the shift are reported, and a
// frame-based offset is exact arithmetic (frames x 1000/fps), labelled
// with the fps the user chose — no frame rate is detected from the file.
export function shiftPlan(cues,offsetMs){
  if(!Array.isArray(cues))throw new Error(t('caption.common.errCuesList'));
  const off=Number(offsetMs);
  if(!Number.isFinite(off))throw new Error(t('caption.c04.errOffset'));
  const {cues:out,dropped}=shiftCues(cues,off);
  const clamped=cues.filter(c=>c.start+off<0&&c.end+off>0).length;
  return {offsetMs:off,cueCount:cues.length,kept:out.length,
    dropped:dropped.length,clampedToZero:clamped,
    firstStartMs:out.length?out[0].start:null,
    lastEndMs:out.length?out[out.length-1].end:null,
    overlapsAfter:analyzeCues(out).overlaps.length,cues:out};
}
export function framesToMs(frames,fps){
  const f=Number(frames),r=Number(fps);
  if(!Number.isFinite(f)||!Number.isFinite(r)||r<=0)
    throw new Error(t('caption.c04.errFrames'));
  return Math.round(f*1000/r);
}
// C10 repair summary: what changed, what remains, what was recovered —
// counts only; wording/timing judgement stays with the user.
export function repairSummary(rep,originalText=''){
  if(!rep||!Array.isArray(rep.cues)||!Array.isArray(rep.changes))
    throw new Error(t('caption.c10.errNoResult'));
  return {format:rep.format,cuesRecovered:rep.cues.length,
    changeCount:rep.changes.length,changes:[...rep.changes],
    remainingErrorCount:(rep.remainingErrors||[]).length,
    overlapsRemaining:analyzeCues(rep.cues).overlaps.length,
    emptyCues:rep.cues.filter(c=>!String(c.text||'').trim()).length,
    originalChars:String(originalText).length,
    repairedChars:String(rep.text||'').length,
    note:t('caption.c10.note')};
}

// --- Round 11 pure logic ---
// C11 merge plan: per-file shifted ranges, dropped/clamped counts and
// merged overlaps/gaps, computed before anything is downloaded.
export function mergePlan(parts){
  if(!Array.isArray(parts)||parts.length<2)
    throw new Error(t('caption.c11.errChooseTwo'));
  const files=parts.map((part,i)=>{
    const cues=part.cues||[],off=Number(part.offsetMs);
    if(!Number.isFinite(off))
      throw new Error(t('caption.c11.errOffset',{index:i+1}));
    const {cues:out,dropped}=shiftCues(cues,off);
    return {name:part.name||t('caption.c11.fileFallback',{index:i+1}),offsetMs:off,cueCount:cues.length,
      kept:out.length,dropped:dropped.length,
      clampedToZero:cues.filter(c=>c.start+off<0&&c.end+off>0).length,
      errors:part.errors||0,
      firstStartMs:out.length?Math.min(...out.map(c=>c.start)):null,
      lastEndMs:out.length?Math.max(...out.map(c=>c.end)):null};
  });
  const merged=mergeCues(parts.map(x=>({cues:x.cues||[],offsetMs:Number(x.offsetMs)})));
  const sorted=[...merged].sort((a,b)=>a.start-b.start);
  let largestGapMs=0;
  for(let i=1;i<sorted.length;i++)
    largestGapMs=Math.max(largestGapMs,sorted[i].start-sorted[i-1].end);
  const warnings=[];
  if(files.some(f=>f.dropped))warnings.push(t('caption.c11.warnDropped'));
  if(files.some(f=>f.errors))warnings.push(t('caption.c11.warnErrors'));
  const overlaps=analyzeCues(merged).overlaps.length;
  if(overlaps)warnings.push(t('caption.c11.warnOverlaps',{count:overlaps}));
  return {files,totalCues:merged.length,
    dropped:files.reduce((n,f)=>n+f.dropped,0),
    firstStartMs:sorted.length?sorted[0].start:null,
    lastEndMs:sorted.length?Math.max(...sorted.map(c=>c.end)):null,
    overlapsAfter:overlaps,largestGapMs:Math.max(0,largestGapMs),warnings};
}
// Offsets that place each file after the previous one ends (file order
// kept; first file unshifted). Exact arithmetic on measured cue ends.
export function sequentialOffsets(parts){
  if(!Array.isArray(parts)||!parts.length)
    throw new Error(t('caption.c11.errChooseOne'));
  const offsets=[];let cursor=0;
  for(const part of parts){
    const cues=part.cues||[];
    const first=cues.length?Math.min(...cues.map(c=>c.start)):0;
    const last=cues.length?Math.max(...cues.map(c=>c.end)):first;
    const off=cursor-first;offsets.push(off);cursor=last+off;
  }
  return offsets;
}

// Local mirror of caption-analysis-validate.js captionStats (the
// synchronous pure helpers below cannot await the lazy group).
// Equivalence is locked by tests/round30-caption-lazy.test.mjs; if
// the group implementation changes, change this too.
function localCaptionStats(cues){
  const round=(v,places=2)=>{const f=10**places;
    return Math.round(v*f)/f;};
  const clean=cues.map(c=>({index:c?.index,start:Number(c?.start),end:Number(c?.end),
    text:String(c?.text??'')}))
    .filter(c=>Number.isFinite(c.start)&&Number.isFinite(c.end));
  const sorted=[...clean].sort((a,b)=>a.start-b.start||a.end-b.end);
  let coveredMs=0,curStart=null,curEnd=null,gapsOver2s=0,longestGapMs=0;
  for(const c of sorted){
    if(curStart===null){curStart=c.start;curEnd=c.end;continue;}
    if(c.start>curEnd){
      coveredMs+=Math.max(0,curEnd-curStart);
      const gap=c.start-curEnd;
      if(gap>2000)gapsOver2s++;
      longestGapMs=Math.max(longestGapMs,gap);
      curStart=c.start;curEnd=c.end;
    }else curEnd=Math.max(curEnd,c.end);
  }
  if(curStart!==null)coveredMs+=Math.max(0,curEnd-curStart);
  const spanMs=sorted.length?Math.max(...sorted.map(c=>c.end))-sorted[0].start:0;
  const durations=clean.map(c=>(c.end-c.start)/1000).filter(d=>d>0);
  return {cueCount:clean.length,
    spanSec:round(spanMs/1000,2),coveredSec:round(coveredMs/1000,2),
    coveragePct:spanMs>0?round(coveredMs/spanMs*100,1):0,
    emptyCues:clean.filter(c=>!stripTagsLinear(c.text).trim()).length,
    nonPositiveCues:clean.filter(c=>c.end<=c.start).length,
    gapsOver2s,longestGapSec:round(longestGapMs/1000,2),
    shortestCueSec:durations.length?round(Math.min(...durations),2):null,
    longestCueSec:durations.length?round(Math.max(...durations),2):null};
}
// --- Round 14 pure logic (pass 13: C07/C08, the oldest caption tools) ---
// C07 overlap verdict: measured pairs only. Total overlap sums pair
// overlaps (a cue overlapping two others counts in both pairs — stated,
// not hidden); resolvable/unresolved come from the same resolveOverlaps
// preview the download uses, so the verdict can never promise more.
export function overlapReport(cues){
  if(!Array.isArray(cues))throw new Error(t('caption.common.errCuesList'));
  const a=analyzeCues(cues),stats=localCaptionStats(cues);
  const fixed=resolveOverlaps(cues);
  const involved=new Set(a.overlaps.flatMap(o=>[o.a,o.b]));
  const totalOverlapMs=a.overlaps.reduce((n,o)=>n+o.overlapMs,0);
  const verdict=!cues.length?t('caption.c07.verdictNone')
    :stats.nonPositiveCues?t('caption.c07.verdictInvalid')
    :fixed.unresolved.length?t('caption.c07.verdictEditorial')
    :a.overlaps.length?t('caption.c07.verdictTrimmable')
    :t('caption.c07.verdictPassed');
  return {verdict,cueCount:cues.length,overlapPairs:a.overlaps.length,
    cuesInvolved:involved.size,
    cuesInvolvedPct:cues.length?Math.round(involved.size/cues.length*1000)/10:0,
    totalOverlapMs,maxOverlapMs:a.overlaps.length
      ?Math.max(...a.overlaps.map(o=>o.overlapMs)):0,
    invalidRanges:stats.nonPositiveCues,coveragePct:stats.coveragePct,
    autoTrimmable:fixed.changes.length,unresolved:fixed.unresolved,
    overlaps:a.overlaps,
    note:t('caption.c07.note')};
}
// C08 transcript report: measured words/coverage/pace over the cue span.
// Reading/speaking minutes and Flesch figures are labelled estimates
// (fixed wpm / syllable heuristic), never presented as measured facts.
export function transcriptReport(cues){
  if(!Array.isArray(cues))throw new Error(t('caption.common.errCuesList'));
  const text=cuesToText(cues),stats=textStats(text),cap=localCaptionStats(cues);
  const perCue=cues.map(c=>({index:c.index,
    words:textStats(cuesToText([c])).words}));
  const longest=[...perCue].sort((x,y)=>y.words-x.words)[0]||null;
  return {cueCount:cues.length,words:stats.words,
    characters:stats.characters,sentences:stats.sentences,
    avgWordsPerCue:cues.length?Math.round(stats.words/cues.length*10)/10:0,
    longestCue:longest,emptyCues:cap.emptyCues,
    spanSec:cap.spanSec,coveredSec:cap.coveredSec,
    coveragePct:cap.coveragePct,
    measuredWordsPerMinute:cap.spanSec>0
      ?Math.round(stats.words/(cap.spanSec/60)*10)/10:null,
    readingMinutesEstimate:stats.readingMinutes,
    speakingMinutesEstimate:stats.speakingMinutes,
    readability:readabilityStats(text),
    topWords:topWords(text,{limit:10}),
    note:t('caption.c08.note')};
}
export const captionTools={
C01:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadValidate,out);
  if(!analysis)return;
  validatorView(d,'srt',out,st,t('caption.c01.note'),analysis);}),
C02:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadValidate,out);
  if(!analysis)return;
  validatorView(d,'vtt',out,st,t('caption.c02.note'),analysis);}),
C03:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadConvert,out);
  if(!analysis)return;
  const {conversionReportExports}=analysis;
  const from=d.parsed.format;
  const target=selectInput([['vtt',t('caption.c03.vttOption')],['srt',t('caption.c03.srtOption')]],
    from==='srt'?'vtt':'srt');
  const strip=el('input',{type:'checkbox'});
  const preview=el('div',{});
  const plan=()=>convertCues(d.parsed.cues,
    {from,to:target.value,stripTags:strip.checked});
  const report=()=>{const p=plan();return conversionReportExports(
    {from,to:target.value,stripTags:strip.checked,
     cueCount:d.parsed.cues.length,losses:p.losses,
     taggedCues:p.taggedCues,settingsDropped:p.settingsDropped,
     idsDropped:p.idsDropped,invalidRanges:p.invalidRanges,
     sameFormat:p.sameFormat,structuralErrors:d.parsed.errors.length},
    {fileName:d.file.name,generatedAt:new Date().toISOString()});};
  const show=()=>{
    const p=plan(),a=report().analysis;
    preview.replaceChildren(
      resultTable([[t('caption.common.verdict'),a.verdict],
        [t('caption.common.cues'),t('caption.c03.cuesConverted',{count:a.cueCount,from:a.from.toUpperCase(),to:a.to.toUpperCase()})],
        [t('caption.c03.lossCount'),a.lossCount],
        ...a.reasons.map(x=>[t('caption.common.note'),x])]),
      (a.lossCount||a.structuralErrors||a.sameFormat)?null
        :el('p',{role:'status',class:'status ok'},t('caption.c03.noLosses')),
      el('h3',{},t('caption.c03.previewHeading')),
      el('pre',{class:'text-preview'},
        serializeSubtitles(p.cues.slice(0,5),target.value)));
  };
  target.addEventListener('change',show);
  strip.addEventListener('change',show);show();
  out.append(summary(d.parsed),errorList(d.parsed),timeline(d.parsed.cues),
    el('div',{class:'controls'},field(t('caption.c03.convertTo'),target),
      field(t('caption.c03.stripTags'),strip),
      el('button',{class:'btn primary',onclick:()=>{
        if(!requireCues(d,st))return;
        const p=plan();
        downloadSubs(p.cues,target.value,
          `${fileStem(d.file.name)}${p.sameFormat?'-reserialised':''}.${target.value}`);
        st[p.losses.length||d.parsed.errors.length?'warn':'ok'](
          t('caption.c03.convertedStatus',{action:p.sameFormat
            ?t('caption.c03.reserialised'):t('caption.c03.convertedTo'),
            format:target.value.toUpperCase()})+
          (p.losses.length?' '+p.losses.join(' '):'')+
          (d.parsed.errors.length?t('caption.c03.structuralNotConverted',{count:d.parsed.errors.length}):''));
      }},t('caption.c03.convertDownload'))),
    el('div',{class:'controls'},
      ...[['json','application/json','JSON'],['csv','text/csv','CSV'],
          ['md','text/markdown','Markdown'],
          ['txt','text/plain;charset=utf-8',t('caption.common.textLabel')]].map(([ext,mime,label])=>
        el('button',{class:'btn',onclick:()=>{
          const ex=report();
          downloadText(ext==='md'?ex.markdown:ex[ext],
            `${fileStem(d.file.name)}-conversion-plan.${ext}`,mime);
          st.ok(t('caption.c03.planDownloaded',{label}));}},
          t('caption.c03.downloadPlan',{label})))),preview);}),
C04:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadConvert,out);
  if(!analysis)return;
  const {shiftExports}=analysis;
  const offset=numInput(0,{step:100});
  const frames=numInput(0,{step:1}),fps=selectInput(
    ['23.976','24','25','29.97','30','50','60']
      .map(f=>[f,t('caption.c04.fpsOption',{fps:f})]),'25');
  const preview=el('div',{});
  const panel=reportPanel(()=>{const p=shiftPlan(d.parsed.cues,
      num(offset.value,NaN));
    return shiftExports({offsetMs:p.offsetMs,cueCount:p.cueCount,
      kept:p.kept,dropped:p.dropped,clampedToZero:p.clampedToZero,
      firstStartMs:p.firstStartMs,lastEndMs:p.lastEndMs,
      overlapsAfter:p.overlapsAfter,format:d.parsed.format},
      {fileName:d.file.name,generatedAt:new Date().toISOString()});},
    `${fileStem(d.file.name)}-shift-plan`,st);
  const showPreview=()=>{panel.show();
    const off=num(offset.value,NaN);
    if(!Number.isFinite(off)||!d.parsed.cues.length){
      preview.replaceChildren(el('p',{role:'status',class:'status error'},
        t('caption.c04.offsetError')));return;}
    const p=shiftPlan(d.parsed.cues,off);
    preview.replaceChildren(
      resultTable([[t('caption.c04.offset'),t('caption.c04.offsetValue',{offset:p.offsetMs})],
        [t('caption.c04.cuesKept'),t('caption.c04.keptValue',{kept:p.kept,total:p.cueCount})],
        [t('caption.c04.droppedLabel'),p.dropped],
        [t('caption.c04.clampedLabel'),p.clampedToZero],
        [t('caption.c04.firstStarts'),p.firstStartMs===null?'—':formatTimestamp(p.firstStartMs)],
        [t('caption.c04.lastEnds'),p.lastEndMs===null?'—':formatTimestamp(p.lastEndMs)],
        [t('caption.c04.overlapsAfter'),p.overlapsAfter]]),
      timeline(p.cues));
  };
  offset.addEventListener('input',showPreview);showPreview();
  const preset=v=>el('button',{class:'btn small',
    onclick:()=>{offset.value=Number(offset.value||0)+v;showPreview();}},
    t('caption.c04.presetMs',{value:(v>0?'+':'')+v}));
  out.append(summary(d.parsed),el('div',{class:'controls'},
    field(t('caption.c04.offsetLabel'),offset,t('caption.c04.offsetHint')),
    el('button',{class:'btn primary',onclick:()=>{
      if(!requireCues(d,st))return;
      const off=num(offset.value,NaN);
      if(!Number.isFinite(off)){st.error(t('caption.c04.offsetError'));return;}
      const p=shiftPlan(d.parsed.cues,off);
      if(!p.cues.length){st.error(t('caption.c04.allBeforeZero'));return;}
      downloadSubs(p.cues,d.parsed.format,`${fileStem(d.file.name)}-shifted.${d.parsed.format}`);
      st.ok(t('caption.c04.shiftedStatus',{offset:off})+
        (p.dropped?t('caption.c04.droppedPart',{count:p.dropped}):'')+
        (p.clampedToZero?t('caption.c04.clampedPart',{count:p.clampedToZero}):''));
    }},t('caption.c04.shiftDownload'))),
    el('div',{class:'controls'},preset(-1000),preset(-500),preset(-100),
      preset(100),preset(500),preset(1000),
      el('button',{class:'btn small',onclick:()=>{offset.value=0;showPreview();}},t('caption.c04.resetZero'))),
    el('div',{class:'controls'},field(t('caption.c04.framesLabel'),frames),
      field(t('caption.c04.fpsLabel'),fps),
      el('button',{class:'btn',onclick:()=>{
        try{offset.value=framesToMs(num(frames.value,NaN),fps.value);showPreview();
          st.ok(t('caption.c04.frameOffsetSet',{offset:offset.value,frames:frames.value,fps:fps.value}));}
        catch(e){st.error(e.message);}}},t('caption.c04.useFrameOffset'))),
    preview,panel.box,panel.downloads);}),
C05:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadAnalyze,out);
  if(!analysis)return;
  const {readingSpeedExports}=analysis;
  const preset=selectInput([['17',t('caption.c05.preset17')],
    ['20',t('caption.c05.preset20')],['25',t('caption.c05.preset25')],
    ['custom',t('caption.c05.presetCustom')]],'20');
  const max=numInput(20,{min:5,max:60}),minDur=numInput(1,{min:0,max:10,step:0.1});
  const res=el('div',{});
  const limit=()=>preset.value==='custom'?num(max.value,NaN):Number(preset.value);
  const run=()=>{
    let rep;try{rep=cpsReport(d.parsed.cues,
      {maxCps:limit(),minDurationSec:num(minDur.value,NaN)});}
    catch(e){res.replaceChildren(el('p',{role:'status',class:'status error'},e.message));return;}
    const fast=rep.rows.filter(x=>x.tooFast);
    // Round 22 pass 21: verdict with reasons; Markdown/txt join the
    // existing JSON/CSV (counts and cue numbers only, never cue text).
    const buildReport=()=>readingSpeedExports(rep,{fileName:d.file.name,
      generatedAt:new Date().toISOString()});
    const speedA=buildReport().analysis;
    res.replaceChildren(resultTable([
      [t('caption.common.verdict'),speedA.verdict],
      ...speedA.reasons.map(x=>[t('caption.common.note'),x]),
      [t('caption.c05.avgSpeedWeighted'),t('caption.common.charsPerSec',{value:String(rep.avgCps)})],
      [t('caption.c05.cuesOverLimit',{limit:String(rep.maxCps)}),
        t('caption.c05.overValue',{count:rep.tooFast,total:rep.cueCount})],
      [t('caption.c05.withinLimit'),rep.buckets.within],
      [t('caption.c05.overUpTo'),rep.buckets.over],
      [t('caption.c05.wellOver'),rep.buckets.wellOver],
      [t('caption.c05.invalidDuration'),rep.buckets.invalid],
      [t('caption.c05.shorterThan',{seconds:String(rep.minDurationSec)}),
        t('caption.c05.shorterValue',{count:rep.shortCues.length,
          suffix:rep.shortCues.length?t('caption.c05.shortCueList',
            {list:rep.shortCues.slice(0,20).join(', '),
             more:rep.shortCues.length>20?'…':''}):''})]]),
      rep.worst.length?el('div',{},el('h3',{},t('caption.c05.fastestCues')),
        dataTable([t('caption.common.cue'),t('caption.c05.charsSecHead'),t('caption.c05.durationHead'),t('caption.c05.charsHead')],
          rep.worst.map(x=>[x.index,x.cps,x.durationSec,x.chars]))):null,
      fast.length?dataTable([t('caption.common.cue'),t('caption.c05.durationHead'),t('caption.c05.charsHead'),t('caption.c05.charsSecHead'),t('caption.common.verdict')],
        fast.slice(0,100).map(x=>[x.index,x.durationSec.toFixed(2),
          x.chars,x.cps===null?t('caption.c05.zeroDuration'):x.cps,t('caption.c05.tooFast')]))
        :el('p',{role:'status',class:'status ok'},t('caption.c05.noCuesOverLimit')),
      el('div',{class:'controls'},
        ...[['json','application/json','JSON'],['csv','text/csv','CSV'],
            ['md','text/markdown','Markdown'],
            ['txt','text/plain;charset=utf-8','TXT']]
          .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
            const ex=buildReport();
            downloadText(ext==='md'?ex.markdown:ex[ext],
              `${fileStem(d.file.name)}-reading-speed.${ext}`,mime);
            st.ok(ext==='json'?t('caption.c05.reportDownloaded')
              :ext==='csv'?t('caption.c05.perCueCsvDownloaded')
              :t('caption.c05.reportDownloadedFormat',{format:label}));}},
            ext==='json'?t('caption.common.downloadReportJson')
              :ext==='csv'?t('caption.c05.downloadPerCueCsv')
              :t('caption.c05.downloadReportFormat',{format:label})))));
  };
  preset.addEventListener('change',()=>{if(preset.value!=='custom')max.value=preset.value;run();});
  max.addEventListener('input',()=>{preset.value='custom';run();});
  minDur.addEventListener('input',run);
  out.append(summary(d.parsed),timeline(d.parsed.cues),
    el('div',{class:'controls'},field(t('caption.c05.guidanceLabel'),preset),
    field(t('caption.c05.maxCpsLabel'),max),
    field(t('caption.c05.flagShorterLabel'),minDur),
    el('button',{class:'btn primary',onclick:run},t('caption.c05.analyse'))),res);run();}),
C06:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadConvert,out);
  if(!analysis)return;
  const {lineLengthExports}=analysis;
  const max=numInput(42,{min:10,max:100}),res=el('div',{});
  const run=()=>{
    const limit=num(max.value,42,10,200);
    const a=analyzeCues(d.parsed.cues,{maxLine:limit});
    const long=a.rows.filter(x=>x.longLines.length);
    const byIndex=new Map(d.parsed.cues.map(c=>[c.index,c]));
    const rewrapped=long.map(x=>{
      const cue=byIndex.get(x.index);
      const {lines,oversizeWords}=wrapCueText(cue.text,limit);
      return {index:x.index,before:cue.text.split('\n').length,
        after:lines.length,text:lines.join('\n'),oversizeWords};
    });
    const overTwo=rewrapped.filter(x=>x.after>2).length;
    const oversize=rewrapped.filter(x=>x.oversizeWords.length).length;
    const tagged=long.filter(x=>stripTagsLinear(byIndex.get(x.index).text)!==byIndex.get(x.index).text).length;
    const buildReport=()=>lineLengthExports({cueCount:d.parsed.cues.length,
      maxLine:limit,long:rewrapped.map(x=>({index:x.index,
        longLines:long.find(y=>y.index===x.index).longLines,
        before:x.before,after:x.after,oversizeWords:x.oversizeWords,
        hasTags:stripTagsLinear(byIndex.get(x.index).text)!==byIndex.get(x.index).text}))},
      {fileName:d.file.name,generatedAt:new Date().toISOString()});
    const rep=buildReport().analysis;
    const reportBtns=el('div',{class:'controls'},
      ...[['json','application/json'],['csv','text/csv'],
        ['md','text/markdown'],
        ['txt','text/plain;charset=utf-8']].map(([ext,mime])=>
        el('button',{class:'btn',onclick:()=>{downloadText(
          ext==='json'?buildReport().json:ext==='csv'?buildReport().csv
            :ext==='txt'?buildReport().txt:buildReport().markdown,
          `${fileStem(d.file.name)}-line-length.${ext}`,mime);
          st.ok(t('caption.c06.reportDownloaded'));}},
          t('caption.c06.downloadReport',{format:ext.toUpperCase()}))));
    res.replaceChildren(resultTable([[t('caption.common.verdict'),rep.verdict],
        ...rep.reasons.map(x=>[t('caption.common.note'),x]),
        [t('caption.c06.cuesLongLines'),t('caption.c06.longValue',
          {count:a.longLineCues,total:d.parsed.cues.length,
           worst:rep.worstLineChars?t('caption.c06.worstPart',{chars:rep.worstLineChars}):''})],
        [t('caption.c06.longLineShare'),t('caption.c06.longLineShareValue',{pct:String(rep.longLinePct)})]]),
      reportBtns,
      long.length?el('div',{},
        dataTable([t('caption.common.cue'),t('caption.c06.longLineLengths'),t('caption.c06.linesBeforeAfter'),t('caption.c06.rewrappedPreview')],
          rewrapped.slice(0,100).map(x=>[x.index,
            long.find(y=>y.index===x.index).longLines.join(', '),
            `${x.before} → ${x.after}`,x.text.replace(/\n/g,' / ')])),
        rewrapped.length>100?el('p',{class:'hint'},t('caption.c06.showingRewrapped',{count:rewrapped.length})):null,
        el('p',{class:'hint'},t('caption.c06.rewrapHint')+
          (overTwo?t('caption.c06.overTwoPart',{count:overTwo,limit}):'')+
          (oversize?t('caption.c06.oversizePart',{count:oversize,limit}):'')+
          (tagged?t('caption.c06.taggedPart',{count:tagged}):' ')),
        el('button',{class:'btn primary',onclick:()=>{
          if(!requireCues(d,st))return;
          const byIdx=new Map(rewrapped.map(x=>[x.index,x]));
          const fixed=d.parsed.cues.map(c=>{
            const r=byIdx.get(c.index);
            return r?{...c,text:r.text}:c;});
          downloadSubs(fixed,d.parsed.format,`${fileStem(d.file.name)}-rewrapped.${d.parsed.format}`);
          st.ok(t('caption.c06.rewrappedStatus',{count:rewrapped.length,limit}));
        }},t('caption.c06.downloadRewrapped')))
        :el('p',{role:'status',class:'status ok'},t('caption.c06.noLinesOver')));};
  max.addEventListener('input',run);
  out.append(summary(d.parsed),el('div',{class:'controls'},field(t('caption.c06.maxLineLabel'),max),
    el('button',{class:'btn primary',onclick:run},t('caption.c06.check'))),res);run();}),
C07:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadAnalyze,out);
  if(!analysis)return;
  const {overlapExports}=analysis;
  const a=analyzeCues(d.parsed.cues),rep=overlapReport(d.parsed.cues);
  const buildReport=()=>overlapExports(rep,{fileName:d.file.name,
    generatedAt:new Date().toISOString()});
  const overlapA=buildReport().analysis;
  const invalid=d.parsed.cues.filter(c=>c.end<=c.start);
  out.append(summary(d.parsed),
    resultTable([[t('caption.common.verdict'),rep.verdict],
      [t('caption.c07.overlappingPairs'),rep.overlapPairs],
      [t('caption.c07.cuesInvolved'),t('caption.c07.involvedValue',{involved:rep.cuesInvolved,total:rep.cueCount,pct:String(rep.cuesInvolvedPct)})],
      [t('caption.c07.totalLargest'),t('caption.c07.overlapValue',{total:rep.totalOverlapMs,largest:rep.maxOverlapMs})],
      [t('caption.c07.trimmableLabel'),t('caption.c07.trimmableValue',{trimmable:rep.autoTrimmable,unresolved:rep.unresolved.length})],
      ...overlapA.reasons.map(x=>[t('caption.common.note'),x])]),
    el('p',{class:'hint'},rep.note),
    // Round 23 pass 22: Markdown/txt added; CSV offered even when clean.
    el('div',{class:'controls'},
      ...[['json','application/json',t('caption.common.downloadReportJson')],
          ['csv','text/csv',t('caption.c07.downloadOverlapsCsv')],
          ['md','text/markdown',
            t('caption.c07.downloadReportFormat',{format:'Markdown'})],
          ['txt','text/plain;charset=utf-8',
            t('caption.c07.downloadReportFormat',{format:'TXT'})]]
        .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
          const ex=buildReport();
          downloadText(ext==='md'?ex.markdown:ex[ext],
            `${fileStem(d.file.name)}-overlap-report.${ext}`,mime);
          st.ok(ext==='csv'?t('caption.c07.overlapsCsvDownloaded')
            :t('caption.c07.reportDownloaded'));}},label))),
    timeline(d.parsed.cues),
    a.overlaps.length?dataTable([t('caption.common.cue'),t('caption.c07.nextCue'),t('caption.c07.overlapMsHead')],
      a.overlaps.slice(0,100).map(o=>[o.a,o.b,o.overlapMs]))
      :el('p',{role:'status',class:'status ok'},t('caption.c07.noOverlaps')),
    a.overlaps.length>100?el('p',{class:'hint'},t('caption.c07.showingOverlaps',{count:a.overlaps.length})):null,
    invalid.length?el('p',{role:'status',class:'status error'},t('caption.c07.invalidRanges',{count:invalid.length}))
      :el('p',{role:'status',class:'status ok'},t('caption.c07.allRangesValid')));
  if(a.overlaps.length){
    const fixed=resolveOverlaps(d.parsed.cues);
    out.append(el('h3',{},t('caption.c07.resolutionHeading')),
      el('p',{class:'hint'},t('caption.c07.resolutionHint',
        {count:fixed.changes.length,
         suffix:fixed.unresolved.length
           ?t('caption.c07.unresolvedPart',{count:fixed.unresolved.length}):''})),
      fixed.changes.length?dataTable([t('caption.common.cue'),t('caption.c07.endBefore'),t('caption.c07.endAfter')],
        fixed.changes.slice(0,100).map(c=>[c.index,formatTimestamp(c.from),formatTimestamp(c.to)])):null,
      fixed.unresolved.length?dataTable([t('caption.c07.unresolvedCue'),t('caption.c07.reason')],
        fixed.unresolved.slice(0,100).map(u=>[u.index,u.reason])):null,
      fixed.changes.length?el('button',{class:'btn primary',onclick:()=>{
        downloadSubs(fixed.cues,d.parsed.format,
          `${fileStem(d.file.name)}-overlaps-fixed.${d.parsed.format}`);
        st.ok(t('caption.c07.trimmedStatus',{count:fixed.changes.length}));
      }},t('caption.c07.downloadTrimmed')):null);
  }
}),
C08:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadAnalyze,out);
  if(!analysis)return;
  const {transcriptExports}=analysis;
  const ts=el('input',{type:'checkbox'});
  const full=()=>cuesToText(d.parsed.cues,{timestamps:ts.checked});
  const pre=el('pre',{class:'text-preview'});
  const show=()=>{const text=full();
    pre.textContent=text.length>20000?text.slice(0,20000)+t('caption.c08.previewTruncated'):text;};
  ts.addEventListener('change',show);show();
  const stats=textStats(cuesToText(d.parsed.cues));
  const rep=transcriptReport(d.parsed.cues);
  // Round 22 pass 21: verdict with reasons + CSV/txt report downloads;
  // report exports carry counts only (no transcript/cue text or words).
  const buildReport=()=>transcriptExports(rep,{fileName:d.file.name,
    generatedAt:new Date().toISOString()});
  const transA=buildReport().analysis;
  out.append(summary(d.parsed),
    resultTable([[t('caption.common.verdict'),transA.verdict],
      ...transA.reasons.map(x=>[t('caption.common.note'),x]),
      [t('caption.c08.transcriptWords'),stats.words.toLocaleString()],
      [t('caption.c08.characters'),stats.characters.toLocaleString()],
      [t('caption.c08.avgWordsPerCue'),String(rep.avgWordsPerCue)],
      [t('caption.c08.longestCue'),rep.longestCue?t('caption.c08.longestCueValue',{index:rep.longestCue.index,words:rep.longestCue.words}):'—'],
      [t('caption.common.coverage'),t('caption.common.coverageShort',{pct:String(rep.coveragePct),span:String(rep.spanSec)})],
      [t('caption.c08.measuredPace'),rep.measuredWordsPerMinute===null?'—'
        :t('caption.c08.paceValue',{wpm:String(rep.measuredWordsPerMinute)})],
      [t('caption.c08.readingEstimate'),t('caption.c08.minutesValue',{minutes:String(stats.readingMinutes)})],
      [t('caption.c08.speakingEstimate'),t('caption.c08.minutesValue',{minutes:String(stats.speakingMinutes)})],
      ...(rep.readability?[[t('caption.c08.readabilityEstimate'),
        t('caption.c08.readabilityValue',{ease:String(rep.readability.readingEase),band:rep.readability.band,grade:String(rep.readability.gradeLevel)})]]:[]),
      ...(rep.topWords.length?[[t('caption.c08.frequentWords'),
        rep.topWords.map(w=>`${w.word} ×${w.count}`).join(', ')]]:[])]),
    el('p',{class:'hint'},rep.note),
    field(t('caption.c08.includeTimestamps'),ts),pre,
    el('div',{class:'controls'},
    el('button',{class:'btn primary',onclick:()=>{
      if(!requireCues(d,st))return;
      downloadText(full(),`${fileStem(d.file.name)}-transcript.txt`,'text/plain;charset=utf-8');
      st.ok(t('caption.c08.transcriptDownloaded'));}},t('caption.c08.downloadTranscript')),
    ...[['json','application/json','JSON'],['csv','text/csv','CSV'],
        ['md','text/markdown','Markdown'],
        ['txt','text/plain;charset=utf-8','TXT']]
      .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
        const ex=buildReport();
        downloadText(ext==='md'?ex.markdown:ex[ext],
          `${fileStem(d.file.name)}-transcript-report.${ext}`,mime);
        st.ok(ext==='json'||ext==='md'?t('caption.c08.reportDownloaded')
          :t('caption.c08.reportDownloadedFormat',{format:label}));}},
        ext==='json'?t('caption.common.downloadReportJson')
          :ext==='md'?t('caption.common.downloadReportMd')
          :t('caption.c08.downloadReportFormat',{format:label})))));}),
C09:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadEdit,out);
  if(!analysis)return;
  const {cueEditorExports}=analysis;
  const cues=d.parsed.cues.map(c=>({...c}));
  const EDIT_CAP=500;
  const tbody=el('tbody',{});
  const tlWrap=el('div',{});
  const preview=el('div',{});
  // Round 21 pass 20: live editor verdict + report downloads (counts
  // only, never cue text), refreshed on every edit/render.
  const panel=reportPanel(()=>cueEditorExports(cues,
    {originalCount:d.parsed.cues.length,editCap:EDIT_CAP,
     format:d.parsed.format,fileName:d.file.name,
     generatedAt:new Date().toISOString()}),
    `${fileStem(d.file.name)}-editor-report`,st,t('caption.c09.editorReportLabel'));
  const spanBox=el('div',{});
  let previewIdx=-1;
  const showPreview=i=>{
    previewIdx=i;
    const c=cues[i];
    if(!c){preview.replaceChildren();return;}
    const dur=(c.end-c.start)/1000;
    const chars=[...stripTagsLinear(c.text).replace(/\n/g,' ')].length;
    const cps=dur>0?chars/dur:Infinity;
    // Caption-style preview: dark bar, centred white text, as players render.
    const bar=el('div',{style:'background:#000;color:#fff;text-align:center;'+
      'padding:1rem;border-radius:10px;font-size:1.15rem;line-height:1.45;max-width:640px'},
      c.text.split('\n').map(line=>el('div',{},line||' ')));
    preview.replaceChildren(el('h3',{},t('caption.c09.previewHeading',{index:i+1})),
      bar,
      el('p',{class:'hint'},t('caption.c09.previewHint',
        {start:formatTimestamp(c.start),end:formatTimestamp(c.end),
         duration:Number.isFinite(dur)?dur.toFixed(2):'?',chars,
         speed:Number.isFinite(cps)
           ?t('caption.common.charsPerSec',{value:cps.toFixed(1)})
           :t('caption.c09.speedUnknown'),
         over:Number.isFinite(cps)&&cps>20?t('caption.c09.overGuidance'):''})));
  };
  const nudge=(i,delta)=>{
    const c=cues[i];
    if(!Number.isFinite(c.start)||!Number.isFinite(c.end)){
      st.error(t('caption.c09.invalidTimesNudge',{index:i+1}));return;}
    const shift=c.start+delta<0?-c.start:delta; // clamp at 0, keep duration
    c.start+=shift;c.end+=shift;
    render();showPreview(i);
    st.info(t('caption.c09.movedStatus',{index:i+1,shift:(shift>=0?'+':'')+shift,start:formatTimestamp(c.start)}));
  };
  const split=i=>{
    const c=cues[i];
    if(!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.end-c.start<200){
      st.error(t('caption.c09.tooShortSplit',{index:i+1}));return;}
    const words=c.text.trim().split(/\s+/).filter(Boolean);
    if(words.length<2){
      st.error(t('caption.c09.singleWordSplit',{index:i+1}));return;}
    const half=Math.ceil(words.length/2),mid=Math.round((c.start+c.end)/2);
    const second={...c,index:Math.max(0,...cues.map(x=>x.index||0))+1,start:mid,
      text:words.slice(half).join(' ')};
    c.end=mid;c.text=words.slice(0,half).join(' ');
    cues.splice(i+1,0,second);
    render();showPreview(i);
    st.ok(t('caption.c09.splitStatus',{index:i+1,time:formatTimestamp(mid)}));
  };
  const render=()=>{
    const focusKey=captureFocus(tbody);
    tlWrap.replaceChildren(timeline(cues)||el('p',{class:'hint'},t('caption.c09.noCues')));
    tbody.replaceChildren(...cues.slice(0,EDIT_CAP).map((c,i)=>{
      const start=numInput(c.start,{min:0,step:100,'aria-label':t('caption.c09.startMsAria',{index:i+1})});
      const end=numInput(c.end,{min:0,step:100,'aria-label':t('caption.c09.endMsAria',{index:i+1})});
      const text=el('textarea',{rows:2,'aria-label':t('caption.c09.textAria',{index:i+1})},c.text);
      start.oninput=()=>{c.start=num(start.value,NaN);panel.show();if(previewIdx===i)showPreview(i);};
      end.oninput=()=>{c.end=num(end.value,NaN);panel.show();if(previewIdx===i)showPreview(i);};
      text.oninput=()=>{c.text=text.value;panel.show();if(previewIdx===i)showPreview(i);};
      return el('tr',{},el('td',{},i+1),el('td',{},start),el('td',{},end),el('td',{},text),
        el('td',{},
          el('button',{class:'btn small ghost','aria-label':t('caption.c09.previewAria',{index:i+1}),
            onclick:()=>showPreview(i)},t('caption.c09.preview')),
          el('button',{class:'btn small ghost','aria-label':t('caption.c09.earlierAria',{index:i+1}),
            onclick:()=>nudge(i,-100)},t('caption.c09.minus100')),
          el('button',{class:'btn small ghost','aria-label':t('caption.c09.laterAria',{index:i+1}),
            onclick:()=>nudge(i,100)},t('caption.c09.plus100')),
          el('button',{class:'btn small ghost','aria-label':t('caption.c09.splitAria',{index:i+1}),
            onclick:()=>split(i)},t('caption.c09.split')),
          el('button',{class:'btn small ghost',
            'aria-label':`${t('caption.c09.delete')}: ${i+1}`,onclick:()=>{
            cues.splice(i,1);previewIdx=-1;preview.replaceChildren();render();
            st.info(t('caption.c09.delete')+': '+(i+1));}},t('caption.c09.delete')))); }));
    restoreFocus(tbody,focusKey);panel.show();
    const spanA=cueEditorExports(cues,{originalCount:d.parsed.cues.length,
      editCap:EDIT_CAP,format:d.parsed.format}).analysis;
    spanBox.replaceChildren(resultTable(
      [[t('caption.c09.editorSpan'),spanA.spanSec===null?'—'
        :t('caption.c09.editorSpanValue',{seconds:String(spanA.spanSec)})]]));};
  render();
  const fmt=selectInput([['srt',t('caption.common.formatSrt')],['vtt',t('caption.common.formatVtt')]],d.parsed.format);
  const translateWrap=el('div',{});
  loadTranslate().then(m=>m.translatePanel(cues,render,st)).then(p=>{
    if(translateWrap.isConnected)translateWrap.replaceChildren(p);
  }).catch(()=>{
    if(translateWrap.isConnected)translateWrap.replaceChildren(
      el('p',{role:'status',class:'status warn'},
        t('tool.loadFailed')));});
  out.append(el('p',{class:'hint'},t('caption.c09.editorHint')+
      (cues.length>EDIT_CAP?t('caption.c09.showingPart',{cap:EDIT_CAP,total:cues.length}):' ')),
    tlWrap,translateWrap,panel.box,spanBox,panel.downloads,preview,
    el('div',{class:'table-wrap',role:'region',tabindex:0,'aria-label':t('caption.c09.editorTableAria')},el('table',{class:'result-table editor-table'},
      el('thead',{},el('tr',{},['#',t('caption.c09.startMs'),t('caption.c09.endMs'),t('caption.common.text'),''].map(x=>el('th',{scope:'col'},x)))),tbody)),
    el('div',{class:'controls'},
      el('button',{class:'btn',onclick:()=>{const last=cues[cues.length-1];
        cues.push({index:Math.max(0,...cues.map(c=>c.index||0))+1,start:last?last.end:0,end:last?last.end+2000:2000,text:t('caption.c09.newCue')});
        render();
        if(cues.length>EDIT_CAP)
          st.warn(t('caption.c09.addedBeyond',{position:cues.length,cap:EDIT_CAP}));
      }},t('caption.c09.addCue')),
      field(t('caption.c09.exportFormat'),fmt),
      el('button',{class:'btn primary',onclick:()=>{
        const bad=cues.filter(c=>!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start);
        if(bad.length){st.error(t('caption.c09.invalidExport',{count:bad.length}));return;}
        const empty=cues.filter(c=>!c.text.trim());
        if(empty.length){st.error(t('caption.c09.emptyExport',{count:empty.length}));return;}
        const sorted=[...cues].sort((a,b)=>a.start-b.start);
        const overlaps=analyzeCues(sorted).overlaps.length;
        downloadSubs(sorted,fmt.value,`${fileStem(d.file.name)}-edited.${fmt.value}`);
        st.ok(t('caption.c09.exportedStatus',{warning:overlaps
          ?t('caption.c09.overlapWarning',{count:overlaps}):' '}));
      }},t('caption.c09.exportSubtitles'))));}),
C10:(r,t)=>captionTool(r,t,async({docs:[d],out,st})=>{
  const analysis=await loadAnalysis(loadEdit,out);
  if(!analysis)return;
  const {subtitleRepairAnalysis,subtitleRepairExports}=analysis;
  const fmtSel=selectInput([['auto',t('caption.c10.detectAuto')],
    ['srt',t('caption.c10.treatSrt')],['vtt',t('caption.c10.treatVtt')]]);
  const body=el('div',{});
  const render=()=>{
    const rep=repairSubtitles(d.text,
      fmtSel.value==='auto'?undefined:fmtSel.value);
    const sum=repairSummary(rep,d.text);
    const verdict=subtitleRepairAnalysis(sum);
    const report=()=>subtitleRepairExports(sum,{fileName:d.file.name,
      generatedAt:new Date().toISOString()});
    body.replaceChildren(
      resultTable([[t('caption.common.verdict'),verdict.verdict],
        ...verdict.reasons.map(x=>[t('caption.common.note'),x]),
        [t('caption.common.format'),sum.format.toUpperCase()],
        [t('caption.c10.cuesRecovered'),sum.cuesRecovered],
        [t('caption.c10.changesMade'),sum.changeCount],
        [t('caption.c10.remainingErrors'),sum.remainingErrorCount],
        [t('caption.c10.overlapsLeft'),sum.overlapsRemaining],
        [t('caption.c10.emptyLeft'),sum.emptyCues],
        [t('caption.c10.charsLabel'),t('caption.c10.charsValue',{original:sum.originalChars,repaired:sum.repairedChars})]]),
      el('h3',{},t('caption.c10.proposedRepairs')),
      rep.changes.length?el('ul',{},rep.changes.map(c=>el('li',{},c)))
        :el('p',{},t('caption.c10.noRepairs')),
      el('h3',{},t('caption.c10.remainingHeading')),
      rep.remainingErrors.length?dataTable([t('caption.common.block'),t('caption.common.problem')],rep.remainingErrors.slice(0,100).map(e=>[e.block||t('caption.common.file'),e.message]))
        :el('p',{role:'status',class:'status ok'},t('caption.c10.none')),
      rep.cues.length?el('div',{},el('h3',{},t('caption.c10.firstRecovered')),
        dataTable(['#',t('caption.common.start'),t('caption.common.end'),t('caption.common.text')],rep.cues.slice(0,5).map(c=>
          [c.index,formatTimestamp(c.start),formatTimestamp(c.end),
           c.text.replace(/\n/g,' / ')]))):null,
      timeline(rep.cues),
      el('p',{class:'hint'},t('caption.c10.downloadHint',{note:sum.note})),
      el('div',{class:'controls'},
        el('button',{class:'btn primary',onclick:()=>{
          if(!rep.cues.length){st.error(t('caption.c10.noCuesRecovered'));return;}
          downloadText(rep.text,`${fileStem(d.file.name)}-repaired.${rep.format}`,MIME[rep.format]);
          st.ok(t('caption.c10.repairedDownloaded'));}},t('caption.c10.downloadRepaired')),
        el('button',{class:'btn',onclick:()=>{downloadText(JSON.stringify(
          {tool:'Finalora C10 Subtitle Repair',file:d.file.name,
           generatedAt:new Date().toISOString(),...sum,
           remainingErrors:rep.remainingErrors},null,2),
          `${fileStem(d.file.name)}-repair-report.json`,'application/json');
          st.ok(t('caption.c10.repairReportDownloaded'));}},t('caption.c10.downloadRepairReport')),
        ...[['csv','text/csv'],['md','text/markdown'],
          ['txt','text/plain;charset=utf-8']]
          .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
            const ex=report();
            downloadText(ext==='md'?ex.markdown:ex[ext],
              `${fileStem(d.file.name)}-repair-report.${ext}`,mime);
            st.ok(t('caption.c10.repairReportDownloadedFormat',{format:ext.toUpperCase()}));}},
            t('caption.c10.downloadRepairReportFormat',{format:ext.toUpperCase()})))));
  };
  fmtSel.addEventListener('change',render);render();
  out.append(el('div',{class:'controls'},field(t('caption.c10.inputFormat'),fmtSel)),body);}),
C11:(r,t)=>captionTool(r,t,async({docs,out,st})=>{
  if(docs.length<2){out.append(el('p',{role:'status',class:'status warn'},t('caption.c11.chooseTwo')));return;}
  const analysis=await loadAnalysis(loadEdit,out);
  if(!analysis)return;
  const {subtitleMergeAnalysis,subtitleMergeExports}=analysis;
  const offsets=docs.map((d,i)=>numInput(0,{step:1000,'aria-label':t('caption.c11.offsetAria',{name:d.file.name})}));
  const fmt=selectInput([['srt',t('caption.common.formatSrt')],['vtt',t('caption.common.formatVtt')]],'srt');
  const preview=el('div',{});
  const compute=()=>{
    const parts=docs.map((d,i)=>({cues:d.parsed.cues,offsetMs:num(offsets[i].value,NaN)}));
    if(parts.some(p=>!Number.isFinite(p.offsetMs)))return null;
    return mergeCues(parts);
  };
  const planParts=()=>docs.map((d,i)=>({name:d.file.name,
    cues:d.parsed.cues,errors:d.parsed.errors.length,
    offsetMs:num(offsets[i].value,NaN)}));
  const showPreview=()=>{
    let plan;try{plan=mergePlan(planParts());}
    catch(e){preview.replaceChildren(el('p',{role:'status',class:'status error'},e.message));return;}
    const merged=compute();
    const verdict=subtitleMergeAnalysis(plan);
    preview.replaceChildren(el('div',{},
      resultTable([[t('caption.common.verdict'),verdict.verdict],
        ...verdict.reasons.map(x=>[t('caption.common.note'),x]),
        [t('caption.c11.mergedSpan'),verdict.spanSec===null?'—':t('caption.c11.mergedSpanValue',{seconds:String(verdict.spanSec)})]]),
      el('p',{class:'hint',role:'status'},t('caption.c11.mergedHint',
        {count:plan.totalCues,
         dropped:plan.dropped?t('caption.c11.droppedPart',{count:plan.dropped}):'',
         overlaps:plan.overlapsAfter,
         gap:(plan.largestGapMs/1000).toFixed(1)})),
      ...plan.warnings.map(m=>el('p',{role:'status',class:'status warn'},m)),
      dataTable([t('caption.common.fileHead'),t('caption.c11.offsetMsHead'),t('caption.c04.cuesKept'),t('caption.c11.droppedHead'),t('caption.c11.shiftedRange')],
        plan.files.map(f=>[f.name,f.offsetMs,f.kept,f.dropped,
          f.firstStartMs===null?'—':t('caption.c11.rangeValue',{start:formatTimestamp(f.firstStartMs),end:formatTimestamp(f.lastEndMs)})])),
      timeline(merged),
      el('button',{class:'btn',onclick:()=>{downloadText(JSON.stringify(
        {tool:'Finalora C11 Merge Plan',generatedAt:new Date().toISOString(),...plan},
        null,2),'subtitle-merge-plan.json','application/json');
        st.ok(t('caption.c11.mergePlanDownloaded'));}},t('caption.c11.downloadMergePlan')),
      ...[['csv','text/csv'],['md','text/markdown'],
        ['txt','text/plain;charset=utf-8']]
        .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
          const ex=subtitleMergeExports(plan,
            {generatedAt:new Date().toISOString()});
          downloadText(ext==='md'?ex.markdown:ex[ext],
            `subtitle-merge-plan.${ext}`,mime);
          st.ok(t('caption.c11.mergePlanDownloadedFormat',{format:ext.toUpperCase()}));}},
          t('caption.c11.downloadMergePlanFormat',{format:ext.toUpperCase()})))));
  };
  offsets.forEach(o=>o.addEventListener('input',showPreview));showPreview();
  const srcErrors=docs.reduce((s,d)=>s+d.parsed.errors.length,0);
  out.append(dataTable([t('caption.c11.orderHead'),t('caption.common.fileHead'),t('caption.common.cues'),t('caption.common.errorsHead')],docs.map((d,i)=>[i+1,d.file.name,d.parsed.cues.length,d.parsed.errors.length])),
    srcErrors?el('p',{role:'status',class:'status warn'},t('caption.c11.srcErrors',{count:srcErrors})):null,
    el('div',{class:'controls'},docs.map((d,i)=>field(t('caption.c11.offsetField',{name:d.file.name}),offsets[i])),
    field(t('caption.c11.outputFormat'),fmt),
    el('button',{class:'btn',onclick:()=>{
      sequentialOffsets(docs.map(d=>({cues:d.parsed.cues})))
        .forEach((off,i)=>{offsets[i].value=off;});
      showPreview();
      st.ok(t('caption.c11.sequentialSet'));}},
      t('caption.c11.offsetSequential')),
    el('button',{class:'btn primary',onclick:()=>{
      const merged=compute();
      if(!merged){st.error(t('caption.c11.offsetsMustBeNumbers'));return;}
      if(!merged.length){st.error(t('caption.c11.noCuesMerge'));return;}
      downloadSubs(merged,fmt.value,`merged-subtitles.${fmt.value}`);
      st.ok(t('caption.c11.mergedStatus',{count:merged.length,overlaps:analyzeCues(merged).overlaps.length}));
    }},t('caption.c11.mergeDownload'))),preview);},
  // seedOnly: merging truly needs two or more files, so the session
  // file is offered as a starting file, not auto-loaded (Round 68).
  {multiple:true,seedOnly:true}),
C12:(r,t)=>captionTool(r,t,async({docs,out,st})=>{
  const analysis=await loadAnalysis(loadValidate,out);
  if(!analysis)return;
  const {captionStats,captionQualityExports,captionBatchExports}=analysis;
  const d=docs[0];
  const a=analyzeCues(d.parsed.cues);
  const stats=captionStats(d.parsed.cues);
  const quality=captionQualityExports({format:d.parsed.format,
    cueCount:d.parsed.cues.length,
    structuralErrors:d.parsed.errors.length,overlaps:a.overlaps,
    avgCps:a.avgCps,tooFast:a.tooFast,longLineCues:a.longLineCues,
    emptyCues:stats.emptyCues,stats},
    {fileName:d.file.name,generatedAt:new Date().toISOString()});
  const {verdict,reasons}=quality.analysis;
  const report={tool:'Finalora C12 Subtitle Quality Report',generatedAt:new Date().toISOString(),
    file:d.file.name,format:d.parsed.format,cues:d.parsed.cues.length,
    structuralErrors:d.parsed.errors,overlaps:a.overlaps,averageCps:a.avgCps,
    cuesOver20Cps:a.tooFast,cuesWithLinesOver42:a.longLineCues,stats,
    verdict,reasons,
    limitations:'Structural + timing checks only (20 chars/sec and 42-char lines are common guidance, not universal rules); caption meaning, spelling and sync against the actual audio/video were not judged.'};
  const md=['# Subtitle quality report — '+d.file.name,'',
    `- Format: ${d.parsed.format.toUpperCase()} · Cues: ${d.parsed.cues.length}`,
    `- Verdict: ${verdict}`,
    ...(reasons.length?['','## Why',...reasons.map(r=>'- '+r)]:[]),'',
    `- Coverage: ${stats.coveragePct}% of ${stats.spanSec} s span`,
    `- Average reading speed: ${a.avgCps} chars/sec`,
    `- Overlaps: ${a.overlaps.length} · Over 20 cps: ${a.tooFast} · Long lines: ${a.longLineCues} · Empty cues: ${stats.emptyCues}`,
    '',report.limitations,''].join('\n');
  out.append(summary(d.parsed),timeline(d.parsed.cues),
    resultTable([[t('caption.common.verdict'),report.verdict],
    [t('caption.common.avgSpeed'),t('caption.common.charsPerSec',{value:String(a.avgCps)})],[t('caption.common.overlaps'),a.overlaps.length],
    [t('caption.common.coverage'),t('caption.common.coverageShort',{pct:String(stats.coveragePct),span:String(stats.spanSec)})],
    [t('caption.c12.cuesOverLongEmpty'),
      `${a.tooFast} / ${a.longLineCues} / ${stats.emptyCues}`],
    [t('caption.common.gapsOver2s'),t('caption.common.gapsValue',{count:stats.gapsOver2s,longest:String(stats.longestGapSec)})]]),
    reasons.length?el('div',{},el('h3',{},t('caption.common.why')),el('ul',{},
      ...reasons.map(r=>el('li',{},r)))):null,
    errorList(d.parsed),
    el('div',{class:'controls'},
    el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),
      `${fileStem(d.file.name)}-subtitle-report.json`,'application/json');st.ok(t('caption.c12.jsonDownloaded'));}},
      t('caption.c12.downloadJson')),
    el('button',{class:'btn',onclick:()=>{downloadText(md,
      `${fileStem(d.file.name)}-subtitle-report.md`,'text/markdown');st.ok(t('caption.c12.markdownDownloaded'));}},
      t('caption.c12.downloadMarkdown')),
    el('button',{class:'btn',onclick:()=>{downloadText(quality.csv,
      `${fileStem(d.file.name)}-subtitle-report.csv`,'text/csv');st.ok(t('caption.c12.csvDownloaded'));}},
      t('caption.c12.downloadCsv')),
    el('button',{class:'btn',onclick:()=>{downloadText(quality.txt,
      `${fileStem(d.file.name)}-subtitle-report.txt`,'text/plain;charset=utf-8');st.ok(t('caption.c12.txtDownloaded'));}},
      t('caption.c12.downloadTxt'))));
  if(docs.length>1){
    // Batch validation of every chosen file through the Phase C engine:
    // worker when it really handshakes, labelled main-thread fallback else.
    const bar=el('progress',{class:'progress',max:docs.length,value:0,'aria-label':t('caption.c12.batchProgressAria')});
    const engineLine=el('p',{class:'hint'},t('caption.c12.batchLoading'));
    const controller=new AbortController();
    const cancelBtn=el('button',{class:'btn ghost',onclick:()=>controller.abort()},t('caption.c12.cancelBatch'));
    // Shown only if the lazily loaded batch engine fails to load; this
    // flow stays pending so a successful retry resumes the validation.
    const retryBtn=el('button',{class:'btn primary',hidden:true},
      t('caption.c12.retryBatch'));
    const batchOut=el('div',{});
    out.append(el('h3',{},t('caption.c12.batchHeading',{count:docs.length})),engineLine,bar,cancelBtn,retryBtn,batchOut);
    // Resolves true on Retry, false if the user cancels while waiting.
    const waitForRetry=()=>new Promise(resolve=>{
      const done=value=>{if(document.activeElement===retryBtn)
          (cancelBtn.disabled?st.box:cancelBtn).focus({preventScroll:true});
        retryBtn.hidden=true;retryBtn.onclick=null;
        controller.signal.removeEventListener('abort',onAbort);resolve(value);};
      const onAbort=()=>done(false);
      retryBtn.hidden=false;
      retryBtn.onclick=()=>done(true);
      if(controller.signal.aborted)done(false);
      else controller.signal.addEventListener('abort',onAbort,{once:true});
    });
    try{
      let validateCaptionsInBatch;
      for(;;){
        engineLine.textContent=t('caption.c12.batchLoading');
        try{({validateCaptionsInBatch}=await loadBatch());break;}
        catch(e){
          if(controller.signal.aborted)throw e;
          engineLine.textContent=t('caption.c12.batchLoadFailed');
          if(out.isConnected)st.error(t('caption.c12.batchLoadError'));
          if(!await waitForRetry())
            throw new Error(t('caption.c12.batchCancelledLoading'));
        }
      }
      if(controller.signal.aborted)
        throw new Error(t('caption.c12.batchCancelledLoading'));
      const {results,label}=await validateCaptionsInBatch(
        docs.map(x=>({name:x.file.name,text:x.text})),
        {signal:controller.signal,
         onEngine:l=>{engineLine.textContent=t('caption.c12.engineLine',{label:l});},
         onProgress:p=>{bar.value=p.done;}});
      engineLine.textContent=t('caption.c12.engineLine',{label});
      {const hadFocus=[cancelBtn,retryBtn].includes(document.activeElement);
        cancelBtn.disabled=true;retryBtn.hidden=true;
        if(hadFocus)st.box.focus({preventScroll:true});}
      const batchEx=captionBatchExports(results,
        {generatedAt:new Date().toISOString(),engine:label});
      batchOut.append(dataTable([t('caption.common.fileHead'),t('caption.common.format'),t('caption.common.cues'),t('caption.common.errorsHead'),t('caption.common.overlaps'),t('caption.c12.avgCpsHead'),t('caption.common.verdict')],
        batchEx.analysis.rows.map(x=>[x.name,(x.format||'?').toUpperCase(),x.cueCount,x.errorCount,
          x.overlapCount,x.avgCps,x.verdict==='Failed'?t('caption.common.failed'):x.verdict==='Warning'?t('caption.common.warning'):t('caption.common.passed')])),
        el('div',{class:'controls'},
        el('button',{class:'btn',onclick:()=>{downloadText(JSON.stringify(
          {tool:'Finalora C12 batch validation',generatedAt:new Date().toISOString(),
           engine:label,results},null,2),'finalora-caption-batch-report.json','application/json');
          st.ok(t('caption.c12.batchReportDownloaded'));}},t('caption.c12.downloadBatchReport')),
        ...[['csv','text/csv'],['md','text/markdown'],
          ['txt','text/plain;charset=utf-8']].map(([ext,mime])=>
          el('button',{class:'btn',onclick:()=>{downloadText(
            ext==='md'?batchEx.markdown:batchEx[ext],
            `finalora-caption-batch-report.${ext}`,mime);
            st.ok(t('caption.c12.batchReportDownloadedFormat',
              {format:ext.toUpperCase()}));}},
            t('caption.c12.downloadBatchReportFormat',
              {format:ext.toUpperCase()})))));
      if(out.isConnected)
        st.ok(t('caption.c12.batchComplete',{count:results.length,label}));
    }catch(e){
      {const hadFocus=[cancelBtn,retryBtn].includes(document.activeElement);
        cancelBtn.disabled=true;retryBtn.hidden=true;
        if(hadFocus)st.box.focus({preventScroll:true});}
      if(out.isConnected)
        st.warn(controller.signal.aborted?t('caption.c12.batchCancelled')
          :t('caption.c12.batchFailed',{message:String(e.message||e)}));
    }
  }
},{multiple:true})};
