// Phase H (Round 35): C09 on-device translation panel UI. Lazy by
// construction: js/tools/caption.js dynamically imports this module
// only when the subtitle editor opens, so the panel and the engine
// (caption-translate.js) stay off the Caption Studio static graph.
// Guard rails live in the engine; this module owns disclosure,
// confirm-before-download, progress, cancel and undo.
import {el,field,selectInput} from '../ui.js';
import {t} from './i18n.js';
import {stripTagsLinear} from './text.js';
import {TRANSLATE_LANGUAGES,hasTranslatorApi,probeTranslator,
  probeDetector,detectSourceLanguage,planCueTranslation,
  applyTranslations,undoTranslations,translateCueJobs}
  from './caption-translate.js';

// Phase H (Round 35): guarded on-device translation panel for C09.
// `cues` is the editor's live array (mutated in place on apply so
// every editor closure sees the result); `render` repaints the table.
// Nothing downloads and no engine is created until the user presses
// Translate — and if a pack/model download is needed, a second,
// clearly-labelled confirm press is required after disclosure.
export async function translatePanel(cues,render,st){
  const box=el('section',{'aria-labelledby':'c09-translate-heading'},
    el('h3',{id:'c09-translate-heading'},
      t('caption.c09.translateHeading')),
    el('p',{class:'hint'},t('caption.c09.translateIntro')));
  if(!hasTranslatorApi()){
    box.append(el('p',{role:'status',class:'status warn'},
      t('caption.c09.translateUnsupported')));
    return box;
  }
  let names=null;
  try{names=new Intl.DisplayNames(['en'],{type:'language'});}
  catch{names=null;}
  const label=code=>{
    let name=null;
    try{name=names?.of(code);}catch{name=null;}
    return name&&name!==code?`${name} (${code})`:code;};
  const sourceSel=selectInput(
    [['auto',t('caption.c09.translateAuto')],
     ...TRANSLATE_LANGUAGES.map(c=>[c,label(c)])],'auto');
  const targetSel=selectInput(
    TRANSLATE_LANGUAGES.map(c=>[c,label(c)]),'bn');
  const status=el('p',{role:'status','aria-live':'polite',
    class:'hint'});
  const bar=el('progress',{class:'progress',max:100,value:0,
    'aria-label':t('caption.c09.translateHeading'),hidden:true});
  const checkBtn=el('button',{class:'btn'},
    t('caption.c09.translateCheck'));
  const goBtn=el('button',{class:'btn primary'},
    t('caption.c09.translateButton'));
  const cancelBtn=el('button',{class:'btn ghost',hidden:true},
    t('caption.c09.translateCancel'));
  const undoBtn=el('button',{class:'btn ghost',hidden:true},
    t('caption.c09.translateUndo'));
  // Round 52 edit race: the editor table stays live during a run.
  // Per-cue sourceText versions (engine) keep edits made during
  // translation from being overwritten on apply, and undoChanges
  // versions keep edits made after translation from being
  // overwritten on undo. runGeneration guards the panel itself: a
  // superseded check/run never writes status or cues over a newer
  // one. Cancel still keeps completed cues; undo still restores
  // the last applied run.
  let confirmPending=null,cancelled=false,undoChanges=null;
  let busy=false,runGeneration=0;
  const resetConfirm=()=>{
    confirmPending=null;
    goBtn.textContent=t('caption.c09.translateButton');};
  sourceSel.onchange=resetConfirm;
  targetSel.onchange=resetConfirm;
  const setBusy=next=>{
    busy=next;
    checkBtn.disabled=busy;goBtn.disabled=busy;
    sourceSel.disabled=busy;targetSel.disabled=busy;
    undoBtn.disabled=busy;
    cancelBtn.hidden=!busy;bar.hidden=!busy;};
  cancelBtn.onclick=()=>{cancelled=true;};
  undoBtn.onclick=()=>{
    if(busy||!undoChanges?.length)return;
    const undone=undoTranslations(cues,undoChanges);
    cues.splice(0,cues.length,...undone.cues);
    undoChanges=undone.remainingChanges.length
      ?undone.remainingChanges:null;
    undoBtn.hidden=!undoChanges;render();
    const editedPart=undone.editedSkipped
      ?t('caption.c09.translateEditedPart',
        {count:undone.editedSkipped}):'';
    st.ok(undone.restored
      ?t('caption.c09.translateUndone')+editedPart
      :editedPart.trim());};
  checkBtn.onclick=async()=>{
    if(busy)return;
    const generation=runGeneration;
    const stale=()=>busy||generation!==runGeneration;
    resetConfirm();
    status.textContent=t('caption.c09.translateChecking');
    if(sourceSel.value==='auto'){
      const det=await probeDetector(globalThis);
      if(stale())return;
      status.textContent=!det.usable
        ?t('caption.c09.translateDetectFailed')
        :det.needsDownload
          ?t('caption.c09.translateNeedsDownload',
            {source:t('caption.c09.translateAuto'),
             target:label(targetSel.value)})
          :t('caption.c09.translateReady',
            {source:t('caption.c09.translateAuto'),
             target:label(targetSel.value)});
      return;
    }
    const {decision}=await probeTranslator(globalThis,
      sourceSel.value,targetSel.value);
    if(stale())return;
    status.textContent=
      decision.state==='ready'?t('caption.c09.translateReady',
        {source:label(sourceSel.value),
         target:label(targetSel.value)})
      :decision.state==='needs-download'
        ?t('caption.c09.translateNeedsDownload',
          {source:label(sourceSel.value),
           target:label(targetSel.value)})
      :decision.state==='same-language'
        ?t('caption.c09.translateSame')
        :t('caption.c09.translateUnavailable',
          {source:label(sourceSel.value),
           target:label(targetSel.value)});
  };
  goBtn.onclick=async()=>{
    if(busy)return;
    const generation=++runGeneration;
    cancelled=false;
    let source=sourceSel.value;
    const target=targetSel.value;
    setBusy(true);bar.value=0;
    try{
      if(source==='auto'){
        const det=await probeDetector(globalThis);
        if(!det.usable){
          status.textContent=t('caption.c09.translateDetectFailed');
          return;}
        if(det.needsDownload&&confirmPending!=='detector'){
          confirmPending='detector';
          goBtn.textContent=t('caption.c09.translateDownloadButton');
          status.textContent=t('caption.c09.translateNeedsDownload',
            {source:t('caption.c09.translateAuto'),
             target:label(target)});
          return;}
        status.textContent=t('caption.c09.translateDetecting');
        const sample=cues.map(c=>stripTagsLinear(c.text,' '))
          .join(' ');
        const found=await detectSourceLanguage(globalThis,sample,{
          onProgress:f=>{bar.value=Math.round(f*100);
            status.textContent=t('caption.c09.translateDownloading',
              {pct:Math.round(f*100)});}});
        if(!found.accepted){
          status.textContent=t('caption.c09.translateDetectFailed');
          return;}
        source=found.language;
        status.textContent=t('caption.c09.translateDetected',
          {language:label(source),
           confidence:Math.round((found.confidence||0)*100)});
      }
      if(source===target){
        status.textContent=t('caption.c09.translateSame');return;}
      const {decision}=await probeTranslator(globalThis,source,target);
      if(decision.state==='unavailable'
        ||decision.state==='unknown'
        ||decision.state==='unsupported-api'){
        status.textContent=t('caption.c09.translateUnavailable',
          {source:label(source),target:label(target)});
        return;}
      if(decision.needsDownload&&confirmPending!=='pack'){
        confirmPending='pack';
        goBtn.textContent=t('caption.c09.translateDownloadButton');
        status.textContent=t('caption.c09.translateNeedsDownload',
          {source:label(source),target:label(target)});
        return;}
      const plan=planCueTranslation(cues);
      if(!plan.jobs.length){
        status.textContent=t('caption.c09.translateNoCues');return;}
      if(plan.tagged)
        status.textContent=t('caption.c09.translateTagged',
          {count:plan.tagged});
      const run=await translateCueJobs(globalThis,plan.jobs,{
        source,target,
        isCancelled:()=>cancelled||generation!==runGeneration,
        onProgress:f=>{if(generation!==runGeneration)return;
          bar.value=Math.round(f*100);
          status.textContent=t('caption.c09.translateDownloading',
            {pct:Math.round(f*100)});},
        onCue:(done,total)=>{if(generation!==runGeneration)return;
          bar.value=Math.round(done/total*100);
          status.textContent=t('caption.c09.translateProgress',
            {done,total});}});
      if(generation!==runGeneration)return;
      if(run.code!=='ok'&&run.code!=='cancelled'
        &&!run.results.length){
        // Previous undo stays armed: this run changed nothing.
        status.textContent=t('caption.c09.translateError',
          {code:run.code});
        return;}
      // Apply against the cues as they are now: edits made during
      // the run keep their text (editedSkipped), structural edits
      // keep their cues, timing edits ride along untouched.
      const applied=applyTranslations(cues,run.results);
      cues.splice(0,cues.length,...applied.cues);
      render();
      if(applied.applied>0)undoChanges=applied.changes;
      undoBtn.hidden=!undoChanges?.length;
      const editedPart=applied.editedSkipped
        ?t('caption.c09.translateEditedPart',
          {count:applied.editedSkipped}):'';
      const message=run.cancelled
        ?t('caption.c09.translateCancelled',{count:applied.applied})
          +editedPart
        :t('caption.c09.translateDone',{count:applied.applied,
          failed:(run.failed?t('caption.c09.translateFailedPart',
            {count:run.failed}):'')+editedPart});
      status.textContent=message;
      st.ok(message);
      resetConfirm();
    }catch(e){
      if(generation===runGeneration)
        status.textContent=t('caption.c09.translateError',
          {code:e?.name||'failed'});
    }finally{
      if(generation===runGeneration)setBusy(false);}
  };
  box.append(el('div',{class:'controls'},
      field(t('caption.c09.translateSource'),sourceSel),
      field(t('caption.c09.translateTarget'),targetSel),
      checkBtn,goBtn,cancelBtn,undoBtn),
    bar,status);
  return box;
}
