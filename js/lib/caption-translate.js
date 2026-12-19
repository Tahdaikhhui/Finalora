// On-device caption translation (Phase H, Round 35) — guarded
// integration with the browser built-in Translator + Language
// Detector APIs. Honesty contract:
// - Feature-detected, never assumed. Absent API => an explained
//   unsupported state, never a dead button or fake translation.
// - Nothing is created (so no language pack/model downloads) except
//   from an explicit user action in the UI; availability() probes
//   download nothing. The UI discloses the possible pack download
//   before that action and asks again when a download is needed.
// - Cue text is passed only to the browser's on-device engine; this
//   module makes no network request and sends text nowhere else.
// - Timings, order and cue count are never changed; only text of
//   cues the engine actually translated is replaced, and the result
//   is labelled machine translation for the user to review.
// Pure decision logic is separated from the injectable-env adapter
// so every branch is Node-testable without a browser.

// Chrome's documented Translator language list (2026-12-02 docs).
// Availability is still probed per pair at runtime; this list only
// populates the pickers and validates detector output.
import {stripTagsLinear} from './text.js';
export const TRANSLATE_LANGUAGES=Object.freeze([
  'ar','bg','bn','cs','da','de','el','en','es','fi','fr','he','hi',
  'hr','hu','id','it','ja','kn','ko','lt','mr','nl','no','pl','pt',
  'ro','ru','sk','sl','sv','ta','te','th','tr','uk','vi','zh',
  'zh-Hant',
]);
const SUPPORTED=new Set(TRANSLATE_LANGUAGES);

// Normalise a BCP 47 tag to a supported short code, or null.
// 'en-US' -> 'en', 'zh-Hant-TW' -> 'zh-Hant', 'und'/junk -> null.
export function normalizeLanguage(code){
  if(typeof code!=='string')return null;
  const parts=code.trim().split('-').filter(Boolean);
  if(!parts.length)return null;
  const primary=parts[0].toLowerCase();
  if(!/^[a-z]{2,3}$/.test(primary)||primary==='und')return null;
  if(primary==='zh'&&parts.some(p=>p.toLowerCase()==='hant'))
    return 'zh-Hant';
  return SUPPORTED.has(primary)?primary:null;
}

export const AVAILABILITY_STATES=Object.freeze([
  'available','downloadable','downloading','unavailable']);

// Pure decision: what may the UI do next? `availability` is the raw
// Translator.availability() result (or null if not probed yet).
// Returns {state, canTranslate, needsDownload, reason} where state is
// one of: unsupported-api, invalid-language, same-language,
// not-probed, ready, needs-download, unavailable, unknown.
export function decideTranslation({hasTranslator,source,target,
    availability=null}={}){
  if(!hasTranslator)return {state:'unsupported-api',
    canTranslate:false,needsDownload:false,
    reason:'This browser has no built-in Translator API.'};
  const src=normalizeLanguage(source),tgt=normalizeLanguage(target);
  if(!src||!tgt)return {state:'invalid-language',
    canTranslate:false,needsDownload:false,
    reason:'Source and target must be supported language codes.'};
  if(src===tgt)return {state:'same-language',
    canTranslate:false,needsDownload:false,
    reason:'Source and target language are the same.'};
  if(availability===null||availability===undefined)
    return {state:'not-probed',canTranslate:false,
      needsDownload:false,
      reason:'Availability has not been checked yet.'};
  if(availability==='available')return {state:'ready',
    canTranslate:true,needsDownload:false,
    reason:'The language pack is already on this device.'};
  if(availability==='downloadable'||availability==='downloading')
    return {state:'needs-download',canTranslate:true,
      needsDownload:true,
      reason:'A language pack download is required first.'};
  if(availability==='unavailable')return {state:'unavailable',
    canTranslate:false,needsDownload:false,
    reason:'This language pair is unavailable on this device.'};
  return {state:'unknown',canTranslate:false,needsDownload:false,
    reason:`Unrecognised availability state: ${String(availability)}`};
}

// Pure decision for detector output: ranked [{detectedLanguage,
// confidence}]. Only a supported language at/above the confidence
// floor is accepted; anything else means "ask the user", never guess.
export function chooseDetectedLanguage(results,{minConfidence=0.5}={}){
  if(!Array.isArray(results)||!results.length)
    return {language:null,confidence:null,accepted:false,
      reason:'The detector returned no candidates.'};
  const top=results[0]||{};
  const language=normalizeLanguage(top.detectedLanguage);
  const confidence=Number.isFinite(top.confidence)?top.confidence:null;
  if(!language)return {language:null,confidence,accepted:false,
    reason:'The detected language is not one the Translator supports.'};
  if(confidence===null||confidence<minConfidence)
    return {language,confidence,accepted:false,
      reason:'Detection confidence is too low to trust.'};
  return {language,confidence,accepted:true,
    reason:'Detected on-device with sufficient confidence.'};
}

// Plan which cues go to the engine. Formatting tags are stripped for
// translation (counted, disclosed in UI); empty/tag-only cues are
// skipped untouched. Line breaks become spaces: the engine returns
// prose, and re-wrapping is the editor's job, not invented here.
// Round 52 edit race: the editor's cue list stays live while a run
// downloads/translates, so each job also carries sourceText — the
// exact cue text at plan time, acting as that cue's version. A
// result is only applied over text that still matches its version;
// a cue the user edited (or that shifted into this index after a
// split/delete/add) in the meantime is kept as edited, never
// overwritten by a translation of text that is no longer there.
export function planCueTranslation(cues){
  const jobs=[];let skipped=0,tagged=0;
  (Array.isArray(cues)?cues:[]).forEach((cue,index)=>{
    const raw=typeof cue?.text==='string'?cue.text:'';
    if(stripTagsLinear(raw)!==raw)tagged++;
    const text=stripTagsLinear(raw,' ')
      .replace(/\s+/g,' ').trim();
    if(!text){skipped++;return;}
    jobs.push({index,text,sourceText:raw});
  });
  return {jobs,skipped,tagged,total:Array.isArray(cues)?cues.length:0};
}

// Apply engine results ({index,text,sourceText?}) to a copy of the
// cues as they are NOW. Only a non-empty string result replaces
// text, and only when the cue still carries the result's sourceText
// version (results without one keep the pre-Round-52 behaviour);
// edited/shifted cues are counted in editedSkipped, not applied.
// Timings/order/count and every other field — including timing
// edits made during the run — are preserved exactly. `changes`
// ({index,from,to} per applied cue) is the undo record.
export function applyTranslations(cues,results){
  const byIndex=new Map();
  for(const r of Array.isArray(results)?results:[]){
    if(r&&Number.isInteger(r.index)&&typeof r.text==='string'
      &&r.text.trim())byIndex.set(r.index,r);
  }
  let applied=0,editedSkipped=0;
  const changes=[];
  const out=(Array.isArray(cues)?cues:[]).map((cue,index)=>{
    const r=byIndex.get(index);
    if(!r)return {...cue};
    if(r.sourceText!==undefined&&cue?.text!==r.sourceText){
      editedSkipped++;return {...cue};}
    applied++;
    const to=r.text.trim();
    changes.push({index,
      from:r.sourceText!==undefined?r.sourceText:cue?.text,to});
    return {...cue,text:to};
  });
  return {cues:out,applied,editedSkipped,changes,
    unapplied:(Array.isArray(cues)?cues.length:0)-applied};
}

// Undo applied changes against the cues as they are NOW, with the
// same version guard: a cue is restored only while it still carries
// the translated text (`to`). A cue edited after translation (or
// shifted into this index) is kept as edited and its change stays
// in remainingChanges, so Undo can be pressed again if the user
// edits it back; restored changes are consumed.
export function undoTranslations(cues,changes){
  const byIndex=new Map();
  for(const c of Array.isArray(changes)?changes:[]){
    if(c&&Number.isInteger(c.index)&&typeof c.from==='string'
      &&typeof c.to==='string')byIndex.set(c.index,c);
  }
  let restored=0,editedSkipped=0;
  const remainingChanges=[];
  const out=(Array.isArray(cues)?cues:[]).map((cue,index)=>{
    const c=byIndex.get(index);
    if(!c)return {...cue};
    byIndex.delete(index);
    if(cue?.text!==c.to){
      editedSkipped++;remainingChanges.push(c);return {...cue};}
    restored++;
    return {...cue,text:c.from};
  });
  // Changes whose index no longer exists (cues deleted since) can
  // never be restored; count them as kept-edited, not lost silently,
  // and drop them so Undo does not stay armed forever.
  editedSkipped+=byIndex.size;
  return {cues:out,restored,editedSkipped,remainingChanges};
}

const isFn=v=>typeof v==='function';
export const hasTranslatorApi=(env=globalThis)=>
  isFn(env?.Translator?.availability)&&isFn(env?.Translator?.create);
export const hasDetectorApi=(env=globalThis)=>
  isFn(env?.LanguageDetector?.availability)
  &&isFn(env?.LanguageDetector?.create);

// Probe only: availability() downloads nothing and needs no gesture.
export async function probeTranslator(env,source,target){
  if(!hasTranslatorApi(env))return {availability:null,
    decision:decideTranslation({hasTranslator:false,source,target})};
  let availability;
  try{
    availability=await env.Translator.availability(
      {sourceLanguage:normalizeLanguage(source),
       targetLanguage:normalizeLanguage(target)});
  }catch{availability='unavailable';}
  return {availability,decision:decideTranslation(
    {hasTranslator:true,source,target,availability})};
}

export async function probeDetector(env){
  if(!hasDetectorApi(env))return {availability:null,usable:false};
  let availability;
  try{availability=await env.LanguageDetector.availability();}
  catch{availability='unavailable';}
  return {availability,
    usable:AVAILABILITY_STATES.includes(availability)
      &&availability!=='unavailable',
    needsDownload:availability==='downloadable'
      ||availability==='downloading'};
}

function monitor(onProgress){
  return m=>{
    if(m&&isFn(m.addEventListener))
      m.addEventListener('downloadprogress',e=>{
        const loaded=Number.isFinite(e?.loaded)?e.loaded:null;
        if(loaded!==null&&isFn(onProgress))
          onProgress(Math.min(1,Math.max(0,loaded)));
      });
  };
}

const errorCode=e=>{
  const name=e?.name||'';
  if(name==='NotAllowedError')return 'not-allowed';
  if(name==='NotSupportedError')return 'not-supported';
  if(name==='QuotaExceededError')return 'quota-exceeded';
  if(name==='AbortError')return 'aborted';
  return 'failed';
};

// Detect the source language from a text sample. Creating the
// detector may download its model, so callers must only invoke this
// from an explicit user action after disclosure. Returns the pure
// chooseDetectedLanguage verdict; never throws for API absence.
export async function detectSourceLanguage(env,sample,
    {onProgress}={}){
  if(!hasDetectorApi(env))return {language:null,confidence:null,
    accepted:false,code:'unsupported-api',
    reason:'This browser has no built-in Language Detector API.'};
  const text=String(sample||'').slice(0,2000).trim();
  if(!text)return {language:null,confidence:null,accepted:false,
    code:'empty-sample',reason:'No caption text to detect from.'};
  let detector=null;
  try{
    detector=await env.LanguageDetector.create(
      {monitor:monitor(onProgress)});
    const results=await detector.detect(text);
    return {...chooseDetectedLanguage(results),code:'ok'};
  }catch(e){
    return {language:null,confidence:null,accepted:false,
      code:errorCode(e),
      reason:'On-device detection failed in this browser.'};
  }finally{
    try{detector?.destroy?.();}catch{/* already gone */}
  }
}

// Translate planned cue jobs sequentially (the API processes calls
// sequentially anyway). Explicit-action only: create() may download
// the language pack. Cancellation is cooperative between cues; a
// cancelled run returns the results gathered so far, clearly marked.
// Per-cue failures are counted, never silently replaced with the
// source text dressed as translation.
export async function translateCueJobs(env,jobs,
    {source,target,onProgress,onCue,isCancelled}={}){
  const src=normalizeLanguage(source),tgt=normalizeLanguage(target);
  if(!hasTranslatorApi(env))
    return {results:[],failed:jobs?.length||0,cancelled:false,
      code:'unsupported-api'};
  if(!src||!tgt||src===tgt)
    return {results:[],failed:jobs?.length||0,cancelled:false,
      code:'invalid-language'};
  const list=Array.isArray(jobs)?jobs:[];
  let translator=null;
  const results=[];let failed=0,cancelled=false;
  try{
    translator=await env.Translator.create({sourceLanguage:src,
      targetLanguage:tgt,monitor:monitor(onProgress)});
    for(let i=0;i<list.length;i++){
      if(isFn(isCancelled)&&isCancelled()){cancelled=true;break;}
      const job=list[i];
      try{
        // Respect the per-call input quota when the engine exposes
        // it: an over-quota cue fails honestly instead of throwing
        // mid-run or being truncated without disclosure.
        if(isFn(translator.measureInputUsage)
          &&Number.isFinite(translator.inputQuota)){
          const usage=await translator.measureInputUsage(job.text);
          if(usage>translator.inputQuota){failed++;
            if(isFn(onCue))onCue(i+1,list.length);
            continue;}
        }
        const text=await translator.translate(job.text);
        if(typeof text==='string'&&text.trim())
          results.push({index:job.index,text,
            ...(job.sourceText!==undefined
              ?{sourceText:job.sourceText}:{})});
        else failed++;
      }catch{failed++;}
      if(isFn(onCue))onCue(i+1,list.length);
    }
    return {results,failed,cancelled,code:cancelled?'cancelled':'ok'};
  }catch(e){
    return {results,failed:failed+(list.length-results.length-failed),
      cancelled,code:errorCode(e)};
  }finally{
    try{translator?.destroy?.();}catch{/* already gone */}
  }
}
