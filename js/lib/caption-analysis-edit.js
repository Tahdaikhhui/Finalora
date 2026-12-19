// Caption Studio analysis, lazy group (Round 30): C09 cue editor, C10 repair, C11 merge.
// Moved verbatim from analysis-caption.js so tools/caption.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv,stripTagsLinear} from './text.js';
import {round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
// Hostile caller facts normalised (counts clamped, names single-line);
// exports carry counts and cue indexes only — never cue text.
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const clampCount=(v,max)=>Math.min(max,Math.max(0,Math.floor(numOrNull(v)??0)));

// ---- Round 21 pass 20: C09 editor / C10 repair / C11 merge ----------------
// Thinnest caption handlers left (no verdict; C09 no report exports, C10
// and C11 JSON only). Counts and cue indexes only — cue text is never
// included in these reports.
const countOr0=v=>Math.max(0,Math.floor(numOrNull(v)??0));
// Round 36 pass 35 (C09): format case-normalised, edit cap and
// original count whole/bounded (fractional or absurd values flagged),
// fractional/absurd cue times and out-of-order starts flagged and
// downgrade Ready, derived valid/share/rate facts, passed-reason.
// Counts and cue numbers only — cue text is never exported.
// Round 50 pass 49 (C09): string/boolean cue times, non-string or
// control-only cue text, string counts/format are inconsistent
// (previously Ready); invalid/empty lists capped with true counts;
// name/stamp string-only, control-free. Cue text never exported.
// Round 58 pass 57 (C09): caller count/share/span copies that
// disagree, an absurd original count (1e12 previously Ready),
// bidi cue text and a cue over 10,000 characters (multi-line
// text evaded the line check) downgrade; text volume derived
// as counts only, forged name/stamp labels stripped.
const clean50=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim():'';
// Round 74 pass 69 (C09): caller verdict/reasons/flag and
// derived share/rate/text-volume/list copies that disagree
// downgrade (previously Ready); forged/bidi/control name/
// stamp drop whole (SECRET previously exported). Cue text
// is still never exported.
export function cueEditorAnalysis(cues,{originalCount=null,editCap=500,
    format='',cueCount:callerCues=null,validCount:callerValid=null,
    invalidCount:callerInvalid=null,emptyCount:callerEmpty=null,
    overlapsAfter:callerOverlaps=null,tooFastCues:callerFast=null,
    longLineCues:callerLong=null,validPct:callerValidPct=null,
    spanSec:callerSpan=null,firstStartMs:callerFirst=null,
    lastEndMs:callerLast=null,beyondCap:callerBeyond=null,
    totalCueDurationSec:callerDur=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    netChange:callerNet=null,spanCoveragePct:callerCoverage=null,
    emptyPct:callerEmptyPct=null,tooFastPct:callerFastPct=null,
    avgDurationSec:callerAvg=null,cuesPerMinute:callerCpm=null,
    outOfOrderCues:callerOutOfOrder=null,
    totalTextChars:callerTextChars=null,
    maxCueChars:callerMaxChars=null,bidiTextCues:callerBidi=null,
    hugeTextCues:callerHuge=null,invalidTruncated:callerInvTrunc=null,
    emptyTruncated:callerEmptyTrunc=null,
    invalidCues:callerInvalidCues=null,
    emptyCues:callerEmptyCues=null}={}){
  if(!Array.isArray(cues))throw new Error('Cues must be a list.');
  if(cues.length>100000)
    throw new Error('Cues list is implausibly large.');
  let inconsistent=(originalCount!==null
      &&typeof originalCount!=='number')
    ||typeof editCap!=='number'||typeof format!=='string';
  const capNum=numOrNull(editCap);
  if(capNum!==null&&(capNum<1||capNum>100000
      ||capNum!==Math.floor(capNum)))inconsistent=true;
  const capRaw=Math.floor(capNum??500);
  const cap=capRaw>=1?Math.min(capRaw,100000):500;
  const invalid=[],empty=[];let tooFast=0,longLine=0,outOfOrder=0;
  let totalTextChars=0,maxCueChars=0,bidiTextCues=0,hugeTextCues=0;
  const timed=[];let prevStart=null;
  cues.forEach((c,i)=>{
    if(typeof c?.start!=='number'||typeof c?.end!=='number'
        ||typeof c?.text!=='string'
        ||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(c?.text??''))
      inconsistent=true;
    if(typeof c?.text==='string'
      &&/[\u202a-\u202e\u2066-\u2069]/.test(c.text)){
      inconsistent=true;bidiTextCues++;}
    const startRaw=Number(c?.start),endRaw=Number(c?.end);
    const start=Math.round(startRaw),end=Math.round(endRaw);
    if(Number.isFinite(startRaw)&&startRaw!==start)inconsistent=true;
    if(Number.isFinite(endRaw)&&endRaw!==end)inconsistent=true;
    if(end>7*24*3600*1000)inconsistent=true;
    const text=typeof c?.text==='string'
      ?c.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,''):'';
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start)
      invalid.push(i+1);
    else{
      if(prevStart!==null&&start<prevStart)outOfOrder++;
      prevStart=start;
      timed.push({start,end});
      const chars=[...stripTagsLinear(text).replace(/\n/g,' ')].length;
      if(chars/((end-start)/1000)>20)tooFast++;
    }
    if(!text.trim())empty.push(i+1);
    if(text.split('\n').some(l=>[...stripTagsLinear(l)].length>42))
      longLine++;
    const textChars=[...text].length;
    totalTextChars+=textChars;
    maxCueChars=Math.max(maxCueChars,textChars);
    if(textChars>10000){inconsistent=true;hugeTextCues++;}
  });
  timed.sort((a,b)=>a.start-b.start||a.end-b.end);
  let overlaps=0,latestEnd=-Infinity;
  for(const c of timed){if(c.start<latestEnd)overlaps++;
    latestEnd=Math.max(latestEnd,c.end);}
  const originalRaw=numOrNull(originalCount);
  if(originalRaw!==null&&(originalRaw<0||originalRaw>100000
      ||originalRaw!==Math.floor(originalRaw)))inconsistent=true;
  const original=originalRaw!==null&&originalRaw>=0
    &&originalRaw<=100000?Math.floor(originalRaw):null;
  const fmt=oneLine(format).toLowerCase();
  if(format&&!['srt','vtt'].includes(fmt))inconsistent=true;
  const firstStartMs=timed.length?Math.min(...timed.map(c=>c.start)):null;
  const lastEndMs=timed.length?Math.max(...timed.map(c=>c.end)):null;
  const cueMsEarly=timed.reduce((n,c)=>n+(c.end-c.start),0);
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=dis(callerCues,cues.length,0)
    ||dis(callerValid,timed.length,0)
    ||dis(callerInvalid,invalid.length,0)
    ||dis(callerEmpty,empty.length,0)
    ||dis(callerOverlaps,overlaps,0)
    ||dis(callerFast,tooFast,0)||dis(callerLong,longLine,0)
    ||dis(callerValidPct,cues.length
      ?round(timed.length/cues.length*100,1):null,0.11)
    ||dis(callerSpan,firstStartMs!==null&&lastEndMs!==null
      ?round((lastEndMs-firstStartMs)/1000,2):null)
    ||dis(callerFirst,firstStartMs,0)
    ||dis(callerLast,lastEndMs,0)
    ||dis(callerBeyond,Math.max(0,cues.length-cap),0)
    ||dis(callerDur,round(cueMsEarly/1000,2));
  if(callerMismatch)inconsistent=true;
  const reasons=[];
  if(invalid.length)reasons.push(`Cue(s) ${invalid.slice(0,10).join(', ')} have invalid times (negative, non-numeric, or end at/before start) — export is blocked until fixed.`);
  if(empty.length)reasons.push(`Cue(s) ${empty.slice(0,10).join(', ')} are empty — export is blocked until filled or deleted.`);
  if(overlaps)reasons.push(`${overlaps} overlapping cue pair(s) in the edited timing.`);
  if(tooFast)reasons.push(`${tooFast} cue(s) over 20 chars/sec reading speed.`);
  if(longLine)reasons.push(`${longLine} cue(s) with a line over 42 characters.`);
  if(cues.length>cap)reasons.push(`Only the first ${cap} of ${cues.length} cues are editable in the table; the rest export unchanged.`);
  if(outOfOrder)reasons.push(`${outOfOrder} cue(s) start before the previous cue — export order is kept as shown, so players may reorder or drop them.`);
  if(inconsistent)reasons.push('Some supplied editor facts were fractional, absurd or out of range (times, edit cap, original count or format); whole derived values above replace the caller copies.');
  let verdict=!cues.length?'Failed — no cues to export'
      :(invalid.length||empty.length)?'Failed — fix invalid or empty cues'
      :reasons.length?'Warning — exportable, with the notes below'
      :'Ready — edited cues pass timing checks';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${cues.length} cue(s) pass invalid/empty, overlap, 20 chars/sec and 42-char line checks; span ${firstStartMs}–${lastEndMs} ms.`);
  const cueMs=timed.reduce((n,c)=>n+(c.end-c.start),0);
  const disB69=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const arrDis69=(v,d)=>v!==null&&v!==undefined
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>x!==d[i]));
  const copyMismatch69=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB69(callerInc,inconsistent)
    ||disB69(callerMismatchCopy,callerMismatch)
    ||dis(callerNet,original===null?null:cues.length-original,0)
    ||dis(callerCoverage,firstStartMs!==null&&lastEndMs>firstStartMs
      ?round(cueMs/(lastEndMs-firstStartMs)*100,1):null,0.11)
    ||dis(callerEmptyPct,cues.length
      ?round(empty.length/cues.length*100,1):null,0.11)
    ||dis(callerFastPct,cues.length
      ?round(tooFast/cues.length*100,1):null,0.11)
    ||dis(callerAvg,timed.length
      ?round(cueMs/timed.length/1000,2):null)
    ||dis(callerCpm,firstStartMs!==null&&lastEndMs>firstStartMs
      ?round(cues.length/((lastEndMs-firstStartMs)/60000),1):null,0.11)
    ||dis(callerOutOfOrder,outOfOrder,0)
    ||dis(callerTextChars,totalTextChars,0)
    ||dis(callerMaxChars,maxCueChars,0)
    ||dis(callerBidi,bidiTextCues,0)
    ||dis(callerHuge,hugeTextCues,0)
    ||disB69(callerInvTrunc,invalid.length>100)
    ||disB69(callerEmptyTrunc,empty.length>100)
    ||arrDis69(callerInvalidCues,invalid.slice(0,100))
    ||arrDis69(callerEmptyCues,empty.slice(0,100));
  if(copyMismatch69){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived cue timing facts; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — exportable, with the notes below';}
  return {cueCount:cues.length,originalCount:original,
    netChange:original===null?null:cues.length-original,
    invalidCues:invalid.slice(0,100),emptyCues:empty.slice(0,100),
    invalidCount:invalid.length,emptyCount:empty.length,
    invalidTruncated:invalid.length>100,
    emptyTruncated:empty.length>100,
    totalCueDurationSec:round(cueMs/1000,2),
    spanCoveragePct:firstStartMs!==null&&lastEndMs>firstStartMs
      ?round(cueMs/(lastEndMs-firstStartMs)*100,1):null,
    validPct:cues.length?round(timed.length/cues.length*100,1):null,
    overlapsAfter:overlaps,
    tooFastCues:tooFast,longLineCues:longLine,editCap:cap,
    beyondCap:Math.max(0,cues.length-cap),
    format:['srt','vtt'].includes(fmt)?fmt:'unknown',
    validCount:timed.length,outOfOrderCues:outOfOrder,
    emptyPct:cues.length?round(empty.length/cues.length*100,1):null,
    tooFastPct:cues.length?round(tooFast/cues.length*100,1):null,
    avgDurationSec:timed.length?round(timed.reduce(
      (n,c)=>n+(c.end-c.start),0)/timed.length/1000,2):null,
    cuesPerMinute:firstStartMs!==null&&lastEndMs>firstStartMs
      ?round(cues.length/((lastEndMs-firstStartMs)/60000),1):null,
    inconsistentFacts:inconsistent,callerMismatch,
    totalTextChars,maxCueChars,bidiTextCues,hugeTextCues,
    firstStartMs,lastEndMs,
    spanSec:firstStartMs!==null&&lastEndMs!==null
      ?round((lastEndMs-firstStartMs)/1000,2):null,
    verdict,reasons};
}
export function cueEditorExports(cues,opts={}){
  const {fileName='',generatedAt=null,...rest}=opts;
  const a=cueEditorAnalysis(cues,rest);
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':clean50(v).slice(0,300);
  return reportExports({title:'Finalora C09 — Cue Editor Report',
    tool:'Finalora C09 Cue Editor',fileName:clean(fileName),
    generatedAt:clean(generatedAt)||null,
    analysis:a,
    csv:metricCsv([['cue_count',a.cueCount],
      ['original_count',a.originalCount],['net_change',a.netChange],
      ['invalid_cues',a.invalidCount],
      ['empty_cues',a.emptyCount],['overlaps',a.overlapsAfter],
      ['invalid_truncated',a.invalidTruncated],
      ['empty_truncated',a.emptyTruncated],
      ['total_cue_duration_sec',a.totalCueDurationSec],
      ['span_coverage_pct',a.spanCoveragePct],
      ['valid_pct',a.validPct],
      ['too_fast_cues',a.tooFastCues],['long_line_cues',a.longLineCues],
      ['beyond_edit_cap',a.beyondCap],['format',a.format],
      ['edit_cap',a.editCap],['first_start_ms',a.firstStartMs],
      ['last_end_ms',a.lastEndMs],['span_sec',a.spanSec],
      ['valid_cues',a.validCount],['out_of_order_cues',a.outOfOrderCues],
      ['empty_pct',a.emptyPct],['too_fast_pct',a.tooFastPct],
      ['avg_duration_sec',a.avgDurationSec],
      ['cues_per_minute',a.cuesPerMinute],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['total_text_chars',a.totalTextChars],
      ['max_cue_chars',a.maxCueChars],
      ['bidi_text_cues',a.bidiTextCues],
      ['huge_text_cues',a.hugeTextCues],
      ['verdict',a.verdict]]),
    lines:[`Cues: ${a.cueCount}${a.netChange===null?'':` (net ${a.netChange>=0?'+':''}${a.netChange} vs loaded file)`} · Span: ${a.spanSec??'—'}s (${a.firstStartMs??'—'}–${a.lastEndMs??'—'} ms)`,
      `Invalid: ${a.invalidCount} · Empty: ${a.emptyCount} · Overlaps: ${a.overlapsAfter} · Over 20 cps: ${a.tooFastCues} · Long lines: ${a.longLineCues} · Beyond edit cap: ${a.beyondCap}`],
    limitations:'Timing and length checks only (20 chars/sec and 42-char lines are guidance, not player rules); wording and sync against the video are not judged. This report contains counts and cue numbers only, not cue text.'});
}
// Round 71 pass 66 (C10): caller verdict/reasons/flag and
// per-cue/pairs/char-per-cue/change-count copies that disagree,
// and recovered cues with no known format, downgrade
// (previously Ready); forged/bidi name/stamp drop whole
// (SECRET previously exported). Cue/change text never exported.
// Round 52 pass 51 (C10): non-string/forged change-list entries,
// an unbounded changes list, remaining errors beyond 10x the
// recovered cues and char counts implying >100k chars per cue
// downgrade (previously Ready); change text never exported,
// name/stamp bidi-stripped in exports.
// Round 57 pass 56 (C10): caller size-ratio/non-empty/share and
// per-cue copies that disagree with the derived counts, a flood
// of duplicate change entries (5000 for 10 cues) and over-long
// change entries downgrade (previously Ready); duplicate/unique
// change counts derived, cue/change text never exported,
// forged name/stamp labels stripped in exports.
export function subtitleRepairAnalysis({format='',cuesRecovered=0,
    changeCount=null,changes:changesList=null,remainingErrorCount=0,
    overlapsRemaining=0,emptyCues=0,
    originalChars=null,repairedChars=null,
    sizeRatioPct:callerRatio=null,nonEmptyPct:callerNonEmptyPct=null,
    emptyCuePct:callerEmptyPct=null,changesPerCue:callerPerCue=null,
    charDelta:callerCharDelta=null,nonEmptyCues:callerNonEmpty=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    remainingPerCue:callerRemainingPerCue=null,
    overlapPairsPossible:callerPairs=null,
    repairedCharsPerCue:callerRepairedPerCue=null,
    originalCharsPerCue:callerOriginalPerCue=null,
    charDeltaPct:callerCharDeltaPct=null,
    badChangeEntries:callerBadChanges=null,
    duplicateChangeCount:callerDupChanges=null,
    uniqueChangeCount:callerUniqueChanges=null,
    changesListed:callerChangesListed=null,
    changesTruncated:callerChangesTruncated=null,
    duplicateChangeFlood:callerDupFlood=null,
    issueCount:callerIssues=null}={}){
  // Round 30 deepening (C10, with C08 the oldest-deepened caption
  // tools): format is case-normalised, counts are clamped to what
  // the recovered cues can contain, char counts are whole and
  // non-negative, and the size ratio/delta/empty share are derived.
  // Round 38 pass 37: fractional/negative/absurd counts, empty or
  // overlap counts beyond what the recovered cues can contain, an
  // unknown format and zero char counts for recovered cues are
  // inconsistent facts that downgrade Ready (previously clamped
  // silently, and 1e12 remaining errors were reported verbatim).
  // Round 43 pass 42 (C10): non-number counts/chars, changes with
  // no recovered cues, >1000 changes per cue and a repaired file
  // over 10x the original are inconsistent (previously boolean/
  // string facts and a 100000000% size ratio passed Ready).
  // Round 47 pass 46 (C10): the handler's changes list is re-counted
  // (a lying changeCount is flagged, list text never exported),
  // chars-per-cue too small to hold a timestamp line, a repaired
  // file under 10% of the original, and a large size change with
  // zero changes downgrade (previously Ready/Passed).
  const bad=(v,cap)=>v!==null&&v!==undefined&&v!==''&&
    (typeof v!=='number'||numOrNull(v)===null||numOrNull(v)<0
      ||numOrNull(v)!==Math.floor(numOrNull(v))||numOrNull(v)>cap);
  const recovered=Math.min(100000,countOr0(cuesRecovered));
  const changesListed=Array.isArray(changesList)
    ?changesList.length:null;
  // Count entry kinds without reading/exporting change text.
  let badChangeEntries=0;
  const seenChanges=new Set();let duplicateChangeCount=0;
  if(Array.isArray(changesList))
    for(let i=0;i<Math.min(changesList.length,100000);i++){
      const c=changesList[i];
      if(typeof c==='string'){
        const k=c.trim().toLowerCase();
        if(k&&seenChanges.has(k))duplicateChangeCount++;
        if(k)seenChanges.add(k);}
      if(typeof c!=='string'||!c.trim()||c.length>1000
        ||/^\s*-?\s*(passed|verdict)\s*:/i.test(c)
        ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(c))
        badChangeEntries++;}
  const changes=Math.min(1000000,changesListed??countOr0(changeCount));
  const remaining=Math.min(100000,countOr0(remainingErrorCount));
  const pairs=recovered*(recovered-1)/2;
  const overlaps=Math.min(countOr0(overlapsRemaining),pairs,100000);
  const empty=Math.min(countOr0(emptyCues),recovered);
  const chars=v=>{const n=numOrNull(v);
    return n!==null&&n>=0&&n<=100_000_000?Math.floor(n):null;};
  const orig=chars(originalChars),repaired=chars(repairedChars);
  const fmt0=oneLine(format).toLowerCase();
  let inconsistent=bad(cuesRecovered,100000)||bad(changeCount,1000000)
    ||bad(remainingErrorCount,100000)||bad(overlapsRemaining,pairs)
    ||bad(emptyCues,recovered)||bad(originalChars,100_000_000)
    ||bad(repairedChars,100_000_000)
    ||(fmt0!==''&&!['srt','vtt'].includes(fmt0))
    ||(recovered>0&&!['srt','vtt'].includes(fmt0))
    ||(recovered>0&&(orig===0||repaired===0))
    ||(!recovered&&changes>0)
    ||(recovered>0&&changes>recovered*1000)
    ||(orig>0&&repaired!==null&&repaired>orig*10)
    ||(changesList!==null&&!Array.isArray(changesList))
    ||(changesListed!==null&&(changesListed>1000000
      ||(typeof changeCount==='number'&&changeCount!==changesListed)))
    ||(recovered>0&&((orig!==null&&orig>0&&orig/recovered<15)
      ||(repaired!==null&&repaired>0&&repaired/recovered<15)))
    ||(orig>0&&repaired!==null&&repaired<orig/10)
    ||(!changes&&orig>0&&repaired!==null
      &&(repaired<orig/2||repaired>orig*2))
    ||badChangeEntries>0
    ||(changesListed!==null&&changesListed>100000)
    ||(recovered>0&&remaining>recovered*10)
    ||(recovered>0&&((orig!==null&&orig/recovered>100000)
      ||(repaired!==null&&repaired/recovered>100000)));
  const sizeRatioPct=orig!==null&&repaired!==null&&orig>0
    ?round(repaired/orig*100,1):null;
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const duplicateFlood=duplicateChangeCount
    >Math.max(100,recovered*10);
  const callerMismatch=dis(callerRatio,sizeRatioPct)
    ||dis(callerNonEmptyPct,recovered
      ?round((recovered-empty)/recovered*100,1):null)
    ||dis(callerEmptyPct,recovered
      ?round(empty/recovered*100,1):null)
    ||dis(callerPerCue,recovered?round(changes/recovered,2):null,0.011)
    ||dis(callerCharDelta,orig!==null&&repaired!==null
      ?repaired-orig:null,0)
    ||dis(callerNonEmpty,recovered-empty,0)
    ||dis(callerRemainingPerCue,recovered
      ?round(remaining/recovered,2):null,0.011)
    ||dis(callerPairs,pairs,0)
    ||dis(callerRepairedPerCue,recovered&&repaired!==null
      ?round(repaired/recovered,1):null)
    ||dis(callerOriginalPerCue,recovered&&orig!==null
      ?round(orig/recovered,1):null)
    ||dis(callerCharDeltaPct,sizeRatioPct===null?null
      :round(sizeRatioPct-100,1))
    ||dis(callerBadChanges,badChangeEntries,0)
    ||dis(callerDupChanges,duplicateChangeCount,0)
    ||dis(callerUniqueChanges,seenChanges.size,0)
    ||dis(callerChangesListed,changesListed,0)
    ||dis(callerIssues,remaining+overlaps+empty,0)
    ||(callerChangesTruncated!==null
      &&callerChangesTruncated!==(changesListed!==null
        &&changesListed>100000))
    ||(callerDupFlood!==null&&callerDupFlood!==duplicateFlood)
    ||(callerInc!==null&&typeof callerInc!=='boolean')
    ||(callerMismatchCopy!==null
      &&typeof callerMismatchCopy!=='boolean');
  const inconsistent57=callerMismatch||duplicateFlood
    ||((orig===null)!==(repaired===null)
      &&(originalChars!==null||repairedChars!==null));
  inconsistent=inconsistent||inconsistent57;
  const reasons=[];
  if(recovered&&changes)reasons.push(`${changes} repair change(s) were applied to recover ${recovered} cue(s) — review the change list before publishing.`);
  if(remaining)reasons.push(`${remaining} structural error(s) remain after repair; those blocks are not in the download.`);
  if(overlaps)reasons.push(`${overlaps} overlapping cue pair(s) were left unchanged — retiming overlaps is an editorial decision.`);
  if(empty)reasons.push(`${empty} recovered cue(s) are empty.`);
  if(sizeRatioPct!==null)
    reasons.push(`Repaired file is ${repaired} characters vs ${orig} in the original (${sizeRatioPct}%).`);
  if(changesListed!==null&&typeof changeCount==='number'
      &&changeCount!==changesListed)
    reasons.push(`Caller change count (${changeCount}) disagrees with the ${changesListed} listed change(s); the listed count is used and change text is not exported.`);
  if(inconsistent)reasons.push('Some repair facts are inconsistent (fractional, absurd, a lying change count, or char counts too small for the recovered cues); counts above are capped/derived, not caller copies.');
  if(recovered&&!remaining&&!overlaps&&!empty&&!inconsistent)
    reasons.push(`Passed: ${recovered} cue(s) recovered with no remaining structural errors, overlaps or empty cues; ${changes} change(s)${sizeRatioPct===null?'':`, repaired size ${sizeRatioPct}% of the original`}.`);
  let verdict=!recovered?'Failed — no cues recovered'
      :(remaining||overlaps||empty)?'Warning — recovered with issues left'
      :inconsistent?'Warning — inconsistent repair facts'
      :changes?'Ready — repaired, review the changes'
      :'Ready — no repairs were needed';
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy===true&&!callerMismatch)
    ||(callerMismatchCopy===false&&callerMismatch);
  let finalInconsistent=inconsistent,finalMismatch=callerMismatch;
  if(copyMismatch){finalInconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagree with the derived repair counts; derived counts replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent repair facts';}
  return {format:['srt','vtt'].includes(fmt0)?fmt0:'unknown',
    cuesRecovered:recovered,changeCount:changes,changesListed,
    nonEmptyPct:recovered?round((recovered-empty)/recovered*100,1):null,
    remainingPerCue:recovered?round(remaining/recovered,2):null,
    changesPerCue:recovered?round(changes/recovered,2):null,
    remainingErrorCount:remaining,overlapsRemaining:overlaps,
    overlapPairsPossible:pairs,emptyCues:empty,
    nonEmptyCues:recovered-empty,
    emptyCuePct:recovered?round(empty/recovered*100,1):null,
    originalChars:orig,repairedChars:repaired,sizeRatioPct,
    repairedCharsPerCue:recovered&&repaired!==null
      ?round(repaired/recovered,1):null,
    originalCharsPerCue:recovered&&orig!==null
      ?round(orig/recovered,1):null,
    charDeltaPct:sizeRatioPct===null?null
      :round(sizeRatioPct-100,1),
    inconsistentFacts:finalInconsistent,badChangeEntries,
    callerMismatch:finalMismatch,issueCount:remaining+overlaps+empty,
    duplicateChangeCount,uniqueChangeCount:seenChanges.size,
    duplicateChangeFlood:duplicateFlood,
    changesTruncated:changesListed!==null&&changesListed>100000,
    charDelta:orig!==null&&repaired!==null?repaired-orig:null,
    verdict,reasons};
}
export function subtitleRepairExports(input,{fileName='',
    generatedAt=null}={}){
  const forged66=v=>typeof v!=='string'
    ||/[\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(v);
  const clean=v=>forged66(v)?''
    :oneLine(v).replace(/[\u0000-\u001f\u007f]+/g,' ')
      .trim().slice(0,255);
  fileName=clean(fileName);
  const a=subtitleRepairAnalysis(input);
  return reportExports({title:'Finalora C10 — Subtitle Repair Report',
    tool:'Finalora C10 Subtitle Repair',fileName,
    generatedAt:clean(generatedAt).slice(0,80)||null,analysis:a,
    csv:metricCsv([['format',a.format],['cues_recovered',a.cuesRecovered],
      ['changes',a.changeCount],['changes_per_cue',a.changesPerCue],
      ['remaining_errors',a.remainingErrorCount],
      ['overlaps_remaining',a.overlapsRemaining],
      ['overlap_pairs_possible',a.overlapPairsPossible],
      ['empty_cues',a.emptyCues],['non_empty_cues',a.nonEmptyCues],
      ['empty_cue_pct',a.emptyCuePct],
      ['original_chars',a.originalChars],['repaired_chars',a.repairedChars],
      ['repaired_chars_per_cue',a.repairedCharsPerCue],
      ['size_ratio_pct',a.sizeRatioPct],['char_delta',a.charDelta],
      ['original_chars_per_cue',a.originalCharsPerCue],
      ['char_delta_pct',a.charDeltaPct],
      ['changes_listed',a.changesListed],
      ['non_empty_pct',a.nonEmptyPct],
      ['remaining_per_cue',a.remainingPerCue],
      ['bad_change_entries',a.badChangeEntries],
      ['caller_mismatch',a.callerMismatch],
      ['duplicate_change_count',a.duplicateChangeCount],
      ['unique_change_count',a.uniqueChangeCount],
      ['duplicate_change_flood',a.duplicateChangeFlood],
      ['changes_truncated',a.changesTruncated],
      ['issue_count',a.issueCount],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Format: ${a.format.toUpperCase()} · Recovered: ${a.cuesRecovered} cue(s) · Changes: ${a.changeCount} (${a.changesPerCue??'—'} per cue)`,
      `Remaining errors: ${a.remainingErrorCount} · Overlaps left: ${a.overlapsRemaining} · Empty: ${a.emptyCues} (${a.emptyCuePct??'—'}%) · Size: ${a.repairedChars??'—'} vs ${a.originalChars??'—'} chars (${a.sizeRatioPct??'—'}%)`],
    limitations:'Repair fixes structure (numbering, timestamps, encoding artefacts); it does not judge wording, translation or sync, and overlapping cues are left as found. This report contains counts only, not cue text.'});
}
// Round 72 pass 67 (C11): caller verdict/reasons/flag, derived
// total/share/offset/span/rate/list copies, per-row kept-share
// copies and a warnings list that disagrees with the derived
// dropped/error/overlap conditions downgrade (previously
// Ready); forged/bidi row names and stamp drop whole (SECRET
// and bidi previously exported); cue density impossible without
// overlaps downgrades; markdown rows bounded, true counts.
// Cue text is never exported.
// Round 34 pass 33 (C11): caller totals/span/gap/overlap counts are
// cross-checked against the per-file rows; impossible kept+dropped,
// negative ranges, missing offsets, duplicate names and a one-file
// "merge" downgrade instead of passing clean. Counts only, no cue text.
// Round 51 pass 50 (C11): string/boolean/fractional counts, times
// and offsets, control/non-string or over-long file names, absurd
// per-file cue counts/spans and an unbounded file list (the range
// overlap sweep is quadratic) downgrade/throw; stamp string-only.
// File names and counts only — cue text is never exported.
export function subtitleMergeAnalysis(plan={}){
  if(!plan||typeof plan!=='object'||!Array.isArray(plan.files))
    throw new Error('A merge plan with files is required.');
  if(plan.files.length>1000)
    throw new Error('Merge file list is implausibly large.');
  let inconsistent=false,callerMismatch=false;
  const seen=new Set();
  const badNum=v=>v!==undefined&&v!==null
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||v!==Math.floor(v));
  const files=plan.files.map((f,i)=>{
    if([f?.cueCount,f?.kept,f?.dropped,f?.clampedToZero,f?.errors,
        f?.offsetMs,f?.firstStartMs,f?.lastEndMs].some(badNum))
      inconsistent=true;
    const badName=f?.name!==undefined&&(typeof f.name!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(f.name)
      ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
        .test(f.name)||f.name.length>300);
    if(badName)inconsistent=true;
    const cueCount=countOr0(f?.cueCount);
    if(cueCount>1000000)inconsistent=true;
    const keptRaw=countOr0(f?.kept),droppedRaw=countOr0(f?.dropped);
    if(keptRaw>cueCount||keptRaw+droppedRaw!==cueCount
      &&(f?.kept!==undefined||f?.dropped!==undefined))inconsistent=true;
    const kept=clampCount(f?.kept,cueCount);
    const dropped=clampCount(f?.dropped,cueCount-kept);
    if(countOr0(f?.clampedToZero)>kept)inconsistent=true;
    const offsetMs=numOrNull(f?.offsetMs);
    if(f?.offsetMs!==undefined&&offsetMs===null)inconsistent=true;
    let first=numOrNull(f?.firstStartMs),last=numOrNull(f?.lastEndMs);
    if((first!==null&&first<0)||(last!==null&&last<0))inconsistent=true;
    if(first!==null)first=Math.max(0,first);
    if(last!==null)last=Math.max(0,last);
    const rangeOk=first!==null&&last!==null&&last>=first;
    if(kept>0&&(first===null||last===null||!rangeOk))inconsistent=true;
    if(kept===0&&(first!==null||last!==null)
      &&f?.firstStartMs!==undefined&&f?.firstStartMs!==null)
      inconsistent=true;
    const keptPct=cueCount?round(kept/cueCount*100,1):null;
    if(f?.keptPct!==undefined&&f?.keptPct!==null
        &&(typeof f.keptPct!=='number'||keptPct===null
          ||Math.abs(f.keptPct-keptPct)>0.11)){
      inconsistent=true;callerMismatch=true;}
    const name=badName?`File ${i+1}`
      :clean50(f?.name).slice(0,300)||`File ${i+1}`;
    const key=name.toLowerCase();
    if(seen.has(key))inconsistent=true;seen.add(key);
    return {name,offsetMs,cueCount,kept,dropped,
      clampedToZero:clampCount(f?.clampedToZero,kept),
      errors:countOr0(f?.errors),
      keptPct,
      firstStartMs:rangeOk?first:null,lastEndMs:rangeOk?last:null};});
  const total=files.reduce((n,f)=>n+f.kept,0);
  const sourceCues=files.reduce((n,f)=>n+f.cueCount,0);
  const dropped=files.reduce((n,f)=>n+f.dropped,0);
  if([plan.overlapsAfter,plan.largestGapMs,plan.totalCues,
      plan.dropped,plan.firstStartMs,plan.lastEndMs].some(badNum))
    inconsistent=true;
  let overlaps=countOr0(plan.overlapsAfter);
  const maxOverlaps=total*(total-1)/2;
  if(overlaps>maxOverlaps){inconsistent=true;overlaps=maxOverlaps;}
  const ranged=files.filter(f=>f.firstStartMs!==null);
  const firstStartMs=ranged.length
    ?Math.min(...ranged.map(f=>f.firstStartMs)):null;
  const lastEndMs=ranged.length
    ?Math.max(...ranged.map(f=>f.lastEndMs)):null;
  const spanMs=firstStartMs!==null&&lastEndMs!==null
    ?lastEndMs-firstStartMs:null;
  if(spanMs!==null&&spanMs>604800000)inconsistent=true;
  if(files.some(f=>f.offsetMs!==null
    &&Math.abs(f.offsetMs)>604800000))inconsistent=true;
  const gapRaw=numOrNull(plan.largestGapMs);
  if(gapRaw!==null&&(gapRaw<0||(spanMs!==null&&gapRaw>spanMs)))
    inconsistent=true;
  const gapMs=spanMs===null?0
    :Math.min(spanMs,Math.max(0,gapRaw??0));
  for(const [given,derived] of [[plan.totalCues,total],
      [plan.dropped,dropped],[plan.firstStartMs,firstStartMs],
      [plan.lastEndMs,lastEndMs]])
    if(given!==undefined&&given!==null&&numOrNull(given)!==derived)
      inconsistent=true;
  let rangeOverlapPairs=0;
  for(let i=0;i<ranged.length;i++)for(let j=i+1;j<ranged.length;j++)
    if(ranged[i].firstStartMs<ranged[j].lastEndMs
      &&ranged[j].firstStartMs<ranged[i].lastEndMs)rangeOverlapPairs++;
  const sourceErrors=files.reduce((s,f)=>s+f.errors,0);
  const clamped=files.reduce((s,f)=>s+f.clampedToZero,0);
  const emptySources=files.filter(f=>f.cueCount===0).length;
  const filesWithDrops=files.filter(f=>f.dropped>0).length;
  const filesWithErrors=files.filter(f=>f.errors>0).length;
  const offsets=files.filter(f=>f.offsetMs!==null)
    .map(f=>f.offsetMs);
  const minOffsetMs=offsets.length?Math.min(...offsets):null;
  const maxOffsetMs=offsets.length?Math.max(...offsets):null;
  const keptPctTotal=sourceCues?round(total/sourceCues*100,1):null;
  const droppedPct=sourceCues?round(dropped/sourceCues*100,1):null;
  const cuesPerMinute=spanMs?round(total/(spanMs/60000),1):null;
  const largestGapPctOfSpan=spanMs?round(gapMs/spanMs*100,1):null;
  const spanSec=spanMs===null?null:round(spanMs/1000,2);
  const filesShown=Math.min(files.length,1000);
  const filesTruncatedCount=files.length-filesShown;
  const warningCount=(dropped>0)+(sourceErrors>0)+(overlaps>0);
  const warningsListed=Array.isArray(plan.warnings)
    ?plan.warnings.length:null;
  if(plan.warnings!==undefined
      &&(!Array.isArray(plan.warnings)
        ||plan.warnings.length!==warningCount
        ||plan.warnings.some(w=>typeof w!=='string'||!w.trim()
          ||w.length>300
          ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(w)
          ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
            .test(w)))){
    inconsistent=true;callerMismatch=true;}
  if(sourceCues>1000000)inconsistent=true;
  const impossibleDensity=overlaps===0&&spanMs!==null
    &&total>spanMs;
  if(impossibleDensity)inconsistent=true;
  const dis=(v,d,tol=0.11)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  if(dis(plan.fileCount,files.length,0)
      ||dis(plan.sourceCues,sourceCues,0)
      ||dis(plan.keptPct,keptPctTotal)
      ||dis(plan.droppedPct,droppedPct)
      ||dis(plan.clampedToZero,clamped,0)
      ||dis(plan.sourceErrors,sourceErrors,0)
      ||dis(plan.rangeOverlapPairs,rangeOverlapPairs,0)
      ||dis(plan.emptySources,emptySources,0)
      ||dis(plan.filesWithDrops,filesWithDrops,0)
      ||dis(plan.filesWithErrors,filesWithErrors,0)
      ||dis(plan.minOffsetMs,minOffsetMs,0)
      ||dis(plan.maxOffsetMs,maxOffsetMs,0)
      ||dis(plan.spanMs,spanMs,0)
      ||dis(plan.cuesPerMinute,cuesPerMinute)
      ||dis(plan.largestGapPctOfSpan,largestGapPctOfSpan)
      ||dis(plan.spanSec,spanSec,0.011)
      ||dis(plan.filesShown,filesShown,0)
      ||dis(plan.filesTruncatedCount,filesTruncatedCount,0)
      ||dis(plan.warningCount,warningCount,0)
      ||(Array.isArray(plan.warnings)
        &&dis(plan.warningsListed,warningsListed,0))
      ||(plan.filesTruncated!==undefined
        &&plan.filesTruncated!==(filesTruncatedCount>0))){
    inconsistent=true;callerMismatch=true;}
  const reasons=[];
  if(files.length<2)reasons.push('A merge needs at least two source files; this plan has fewer.');
  if(dropped)reasons.push(`${dropped} cue(s) end at or before 0 ms after their offset and are dropped from the merge.`);
  if(clamped)reasons.push(`${clamped} cue(s) start before 0 ms and are clamped to 0, shortening them.`);
  if(sourceErrors)reasons.push(`${sourceErrors} structural error(s) in the source files — unreadable blocks are not merged.`);
  if(overlaps)reasons.push(`${overlaps} overlapping cue pair(s) in the merged timing — adjust offsets or fix in C09.`);
  if(gapMs>10000)reasons.push(`Largest gap between consecutive cues is ${round(gapMs/1000,1)}s — check the offsets leave no unintended uncaptioned stretch.`);
  if(emptySources)reasons.push(`${emptySources} source file(s) contain no cues and contribute nothing to the merge.`);
  if(impossibleDensity)
    reasons.push('Merged cue count exceeds the merged span in milliseconds with no overlaps reported — non-overlapping cues each need at least 1 ms, so the counts or ranges cannot all hold.');
  if(inconsistent)reasons.push('Caller merge totals/ranges disagreed with the per-file rows (or a count was impossible); derived row totals win.');
  let verdict=!total?'Failed — merge would contain no cues'
      :inconsistent?'Warning — inconsistent merge plan facts'
      :reasons.length?'Warning — mergeable, with the notes below'
      :'Ready — files merge cleanly at these offsets';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${files.length} file(s) merge into ${total} cue(s) with nothing dropped or clamped, no source errors and no overlaps; merged span ${spanMs===null?'—':round(spanMs/1000,2)+'s'}.`);
  const copyMismatch=(plan.verdict!==undefined
        &&plan.verdict!==null&&plan.verdict!==verdict)
    ||(plan.reasons!==undefined&&plan.reasons!==null
      &&(!Array.isArray(plan.reasons)
        ||plan.reasons.length!==reasons.length
        ||plan.reasons.some((r,i)=>r!==reasons[i])))
    ||(plan.inconsistentFacts!==undefined
      &&plan.inconsistentFacts!==null
      &&plan.inconsistentFacts!==inconsistent)
    ||(plan.callerMismatch!==undefined
      &&plan.callerMismatch!==null
      &&plan.callerMismatch!==callerMismatch);
  if(copyMismatch){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived merge counts; derived counts replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent merge plan facts';}
  return {files,fileCount:files.length,totalCues:total,sourceCues,
    keptPct:keptPctTotal,dropped,droppedPct,
    clampedToZero:clamped,sourceErrors,overlapsAfter:overlaps,
    rangeOverlapPairs,emptySources,inconsistentFacts:inconsistent,
    callerMismatch,filesWithDrops,filesWithErrors,
    minOffsetMs,maxOffsetMs,spanMs,cuesPerMinute,
    largestGapMs:gapMs,largestGapPctOfSpan,
    firstStartMs,lastEndMs,spanSec,warningCount,warningsListed,
    filesShown,filesTruncatedCount,
    filesTruncated:filesTruncatedCount>0,impossibleDensity,
    verdict,reasons};
}
export function subtitleMergeExports(plan,{generatedAt=null}={}){
  const a=subtitleMergeAnalysis(plan);
  const stamp=typeof generatedAt!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(generatedAt)?null
    :generatedAt.trim().slice(0,80)||null;
  return reportExports({title:'Finalora C11 — Subtitle Merge Plan',
    tool:'Finalora C11 Merge Plan',
    generatedAt:stamp,analysis:a,
    csv:toCsv(a.files.map(f=>({file:f.name,offset_ms:f.offsetMs??'',
      cues:f.cueCount,kept:f.kept,dropped:f.dropped,
      clamped_to_zero:f.clampedToZero,source_errors:f.errors,
      first_start_ms:f.firstStartMs??'',last_end_ms:f.lastEndMs??'',
      merged_total_cues:a.totalCues,overlaps_after:a.overlapsAfter,
      largest_gap_ms:a.largestGapMs,span_sec:a.spanSec??'',
      verdict:a.verdict,kept_pct:f.keptPct??'',
      source_cues:a.sourceCues,kept_pct_total:a.keptPct??'',
      range_overlap_pairs:a.rangeOverlapPairs,
      cues_per_minute:a.cuesPerMinute??'',
      file_count:a.fileCount,empty_sources:a.emptySources,
      dropped_pct_total:a.droppedPct??'',
      clamped_total:a.clampedToZero,
      source_errors_total:a.sourceErrors,
      largest_gap_pct_of_span:a.largestGapPctOfSpan??'',
      files_with_drops:a.filesWithDrops,
      files_with_errors:a.filesWithErrors,
      min_offset_ms:a.minOffsetMs??'',max_offset_ms:a.maxOffsetMs??'',
      span_ms:a.spanMs??'',
      caller_mismatch:a.callerMismatch,
      warning_count:a.warningCount,
      warnings_listed:a.warningsListed??'',
      files_shown:a.filesShown,rows_shown:a.filesShown,
      rows_truncated:a.filesTruncatedCount,
      files_truncated:a.filesTruncated,
      impossible_density:a.impossibleDensity,
      inconsistent_facts:a.inconsistentFacts})),
      ['file','offset_ms','cues','kept','dropped','clamped_to_zero',
       'source_errors','first_start_ms','last_end_ms','merged_total_cues',
       'overlaps_after','largest_gap_ms','span_sec','verdict','kept_pct',
       'source_cues','kept_pct_total','range_overlap_pairs',
       'cues_per_minute','file_count','empty_sources',
       'dropped_pct_total','clamped_total','source_errors_total',
       'largest_gap_pct_of_span','files_with_drops','files_with_errors',
       'min_offset_ms','max_offset_ms','span_ms',
       'inconsistent_facts','caller_mismatch','warning_count',
       'warnings_listed','files_shown','rows_shown',
       'rows_truncated','files_truncated','impossible_density']),
    lines:[`Files: ${a.fileCount} · Merged cues: ${a.totalCues} of ${a.sourceCues} source (${a.keptPct??'—'}% kept) · Dropped: ${a.dropped} · Clamped: ${a.clampedToZero}`,
      `Overlaps: ${a.overlapsAfter} · Largest gap: ${a.largestGapMs} ms (${a.largestGapPctOfSpan??'—'}% of span) · Merged span: ${a.spanSec??'—'}s (${a.firstStartMs??'—'}–${a.lastEndMs??'—'} ms) · Source errors: ${a.sourceErrors}`],
    mdLines:['','| File | Offset (ms) | Kept | Dropped |','|---|---:|---:|---:|',
      ...a.files.slice(0,100).map(f=>`| ${mdSafe(f.name)} | ${f.offsetMs??'—'} | ${f.kept} | ${f.dropped} |`),
      ...(a.fileCount>100
        ?[`| … (${a.fileCount-100} more file(s)) | | | |`]:[])],
    limitations:'Offsets are applied exactly as set; sync against the actual video is not measured, and structural errors in sources are reported, not repaired (see C10). This report contains file names and counts only, not cue text.'});
}
