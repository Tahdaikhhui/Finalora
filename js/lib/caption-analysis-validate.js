// Caption Studio analysis, lazy group (Round 30): C01/C02 validators, C12 quality + batch.
// Moved verbatim from analysis-caption.js so tools/caption.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv,stripTagsLinear} from './text.js';
import {round,numOrNull,strOrEmpty,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
// Hostile caller facts normalised (counts clamped, names single-line);
// exports carry counts, cue numbers and timings only — never cue text.
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();

// ---- C01/C02/C12 caption statistics + verdict ------------------------------
// cues: [{index,start,end,text}] with start/end in milliseconds.
export function captionStats(cues){
  if(!Array.isArray(cues))throw new Error('Cues must be a list.');
  const clean=cues.map(c=>({index:c?.index,start:Number(c?.start),end:Number(c?.end),
    text:String(c?.text??'')}))
    .filter(c=>Number.isFinite(c.start)&&Number.isFinite(c.end));
  const sorted=[...clean].sort((a,b)=>a.start-b.start||a.end-b.end);
  // Union coverage: overlapping cues are counted once.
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

export function captionVerdict({structuralErrors=0,overlaps=0,tooFast=0,
    longLineCues=0,emptyCues=0}={}){
  // Round 30: hostile counts normalised (negative/non-numeric counts
  // cannot invent or hide issues); valid counts are unchanged.
  const whole=v=>Math.max(0,Math.floor(numOrNull(v)??0));
  structuralErrors=whole(structuralErrors);overlaps=whole(overlaps);
  tooFast=whole(tooFast);longLineCues=whole(longLineCues);
  emptyCues=whole(emptyCues);
  const reasons=[];
  if(structuralErrors)reasons.push(`${structuralErrors} structural error(s) — some players will drop or mis-time cues.`);
  if(overlaps)reasons.push(`${overlaps} overlapping cue pair(s).`);
  if(tooFast)reasons.push(`${tooFast} cue(s) over 20 chars/sec reading speed.`);
  if(longLineCues)reasons.push(`${longLineCues} cue(s) with a line over 42 characters.`);
  if(emptyCues)reasons.push(`${emptyCues} empty cue(s).`);
  const verdict=structuralErrors?'Failed — structural errors'
    :(overlaps||tooFast||longLineCues||emptyCues)?'Warning'
    :'Passed (structural + timing checks)';
  return {verdict,reasons};
}

// ---- Round 23 pass 22: C01/C02 validation + C07 overlap reports ----------
// Thinnest caption surfaces left: the shared validator offered JSON plus
// a CSV only when issues existed, and C07 JSON plus a conditional CSV —
// neither had Markdown/txt or (C07) reasons. Issue rows carry kind, cue
// number and measured detail only; cue text is never accepted here.
const countOf=v=>Math.max(0,Math.floor(numOrNull(v)??0));
// Round 46 pass 45 (C01/C02): non-number counts/facts (boolean true
// previously Passed as 1 cue), absurd span/avgCps, more >2s gaps
// than cue boundaries, avgCps contradicting the too-fast count,
// and listed issue rows exceeding their measured totals (a listed
// structural issue with structuralErrors=0 previously Passed) are
// inconsistent and downgrade; issue cue/detail control-stripped
// and forged Passed:/Verdict: prefixes neutralised; name/stamp
// string-only. Cue text fields are never read or exported.
// Round 33 pass 32: C01/C02 shared validator was the thinnest caption
// tool; per-cue counts could exceed the cue count, coverage was
// caller-trusted (covered could exceed span), gap facts could
// contradict each other, and issue cue/detail could forge report
// lines. Coverage/uncovered/cues-per-minute are derived, impossible
// orderings are flagged and downgrade a Passed verdict. Issue rows
// are a sample, so their kind counts are reported, never reconciled
// against the totals. Caption text is still never accepted/exported.
// Round 73 pass 68 (C01/C02): caller verdict/reasons/flag/
// kind-count copies that disagree, an unknown issue kind, a
// cue-text field on an issue row and non-object issue rows
// downgrade (previously Passed); forged/bidi/control issue
// cue/detail and name/stamp drop whole (SECRET previously
// exported); the handler's numeric cue index stays legitimate
// (previously flagged inconsistent); markdown issues bounded.
// Cue text is still never read or exported.
// Round 59 pass 58 (C01/C02): caller uncovered/cues-per-minute/
// issue-count/minute copies that disagree, fractional counts, a
// zero span with cues, and bidi/forged issue cue/detail text
// downgrade (previously Passed); issue text stripped of bidi
// and forged labels, forged name/stamp stripped in exports.
// Cue text is still never read or exported.
export function validationAnalysis({format='',cueCount=0,
    structuralErrors=0,overlaps=0,tooFast=0,longLineCues=0,
    emptyCues=0,nonPositiveCues=0,coveragePct=null,spanSec=null,
    coveredSec=null,avgCps=null,gapsOver2s=0,longestGapSec=null,
    issues=[],uncoveredSec:callerUncovered=null,
    cuesPerMinute:callerCpm=null,issueCount:callerIssueCount=null,
    spanMinutes:callerSpanMin=null,
    coveredMinutes:callerCoveredMin=null,
    issuesTruncated:callerTruncated=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    issueKindCounts:callerKinds=null}={}){
  const formatBad=typeof format!=='string';
  format=oneLine(format).toLowerCase();
  if(!['srt','vtt'].includes(format))
    throw new Error('Format must be srt or vtt.');
  if(!Array.isArray(issues))throw new Error('issues must be a list.');
  const textBad=v=>typeof v==='string'
    &&(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v));
  const strip=v=>textBad(v)?'':oneLine(v).replace(/\s+/g,' ').trim();
  const cueOk=v=>typeof v==='string'
    ||(typeof v==='number'&&Number.isInteger(v)&&v>=0);
  const all=issues.filter(i=>i&&typeof i==='object').map(i=>{
    const detail=typeof i.detail==='string'
      ?strip(i.detail).slice(0,300):'';
    return {kind:['structural','overlap','reading-speed','long-line']
      .includes(i.kind)?i.kind:'structural',
    cue:(typeof i.cue==='number'&&cueOk(i.cue)?String(i.cue)
      :typeof i.cue==='string'?strip(i.cue):'').slice(0,40)||'file',
    detail};});
  const clean=all.slice(0,1000);
  const cues=countOf(cueCount);
  let inconsistent=formatBad||cues>1000000
    ||[cueCount,structuralErrors,overlaps,tooFast,longLineCues,
      emptyCues,nonPositiveCues,gapsOver2s].some(v=>v!==undefined
      &&(typeof v!=='number'||!Number.isInteger(v)||v<0))
    ||[coveragePct,spanSec,coveredSec,avgCps,longestGapSec,
      callerUncovered,callerCpm,callerSpanMin,callerCoveredMin]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number')
    ||[callerIssueCount,callerTruncated].some(v=>v!==null
      &&v!==undefined&&(typeof v!=='number'
        ||!Number.isInteger(v)||v<0))
    ||issues.some(i=>!i||typeof i!=='object'
      ||!['structural','overlap','reading-speed','long-line']
        .includes(i.kind)
      ||'text' in i
      ||textBad(i.detail)||textBad(i.cue)
      ||(i.detail!==undefined&&typeof i.detail!=='string')
      ||(i.cue!==undefined&&!cueOk(i.cue)));
  const perCue=v=>{const n=countOf(v);
    if(n>cues)inconsistent=true;return Math.min(n,cues);};
  const overlapRaw=countOf(overlaps),
    overlapCap=Math.max(0,cues-1);
  if(overlapRaw>overlapCap)inconsistent=true;
  const nonNeg=v=>{const n=numOrNull(v);
    if(n!==null&&n<0){inconsistent=true;return null;}
    return n===null?null:round(n,2);};
  const span=nonNeg(spanSec),covered=nonNeg(coveredSec),
    gap=nonNeg(longestGapSec);
  let cps=numOrNull(avgCps);
  if(cps!==null&&(cps<0||!cues)){if(cps<0)inconsistent=true;cps=null;}
  else if(cps!==null)cps=round(cps,2);
  let gaps=countOf(gapsOver2s);
  if(gaps>Math.max(0,cues-1)){inconsistent=true;
    gaps=Math.max(0,cues-1);}
  if((span!==null&&span>604800)||(covered!==null&&covered>604800)
    ||(cps!==null&&cps>200))inconsistent=true;
  if(gap!==null&&((gaps>0&&gap<=2)||(!gaps&&gap>2)))inconsistent=true;
  if(span!==null&&gap!==null&&gap>span)inconsistent=true;
  let coverage=null,uncovered=null;
  if(span!==null&&covered!==null){
    if(covered>span+0.02)inconsistent=true;
    else{coverage=span>0?Math.min(100,round(covered/span*100,1)):0;
      uncovered=round(span-covered,2);
      const caller=numOrNull(coveragePct);
      if(caller!==null&&Math.abs(caller-coverage)>0.2)
        inconsistent=true;}
  }else{
    const caller=numOrNull(coveragePct);
    if(caller!==null){
      if(caller<0||caller>100)inconsistent=true;
      coverage=round(Math.min(100,Math.max(0,caller)),1);}
  }
  const issueKindCounts={structural:0,overlap:0,
    'reading-speed':0,'long-line':0};
  for(const i of clean)issueKindCounts[i.kind]++;
  const a={format,cueCount:cues,
    structuralErrors:countOf(structuralErrors),
    overlaps:Math.min(overlapRaw,overlapCap),
    tooFast:perCue(tooFast),longLineCues:perCue(longLineCues),
    emptyCues:perCue(emptyCues),
    nonPositiveCues:perCue(nonPositiveCues),
    coveragePct:coverage,spanSec:span,coveredSec:covered,
    uncoveredSec:uncovered,avgCps:cps,
    cuesPerMinute:span>0?round(cues/span*60,1):null,
    gapsOver2s:gaps,longestGapSec:gap,
    issueCount:clean.length,issuesTruncated:all.length-clean.length,
    issueKindCounts,issues:clean,inconsistentFacts:inconsistent};
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||Math.abs(v-d)>tol);
  const callerMismatch=dis(callerUncovered,uncovered)
    ||dis(callerCpm,a.cuesPerMinute,0.11)
    ||dis(callerIssueCount,clean.length,0)
    ||dis(callerSpanMin,span===null?null:round(span/60,2))
    ||dis(callerCoveredMin,covered===null?null:round(covered/60,2))
    ||dis(callerTruncated,all.length-clean.length,0);
  if(callerMismatch)inconsistent=true;
  if(cues>0&&span!==null&&span<=0)inconsistent=true;
  if(issueKindCounts.structural>a.structuralErrors
    ||issueKindCounts.overlap>a.overlaps
    ||issueKindCounts['reading-speed']>a.tooFast
    ||issueKindCounts['long-line']>a.longLineCues
    ||(cps!==null&&cps>20&&!a.tooFast)
    ||(cps===0&&cues>a.emptyCues))inconsistent=true;
  a.inconsistentFacts=inconsistent;a.callerMismatch=callerMismatch;
  a.spanMinutes=span===null?null:round(span/60,2);
  a.coveredMinutes=covered===null?null:round(covered/60,2);
  const base=captionVerdict(a),reasons=[...base.reasons];
  if(a.nonPositiveCues&&!a.structuralErrors)
    reasons.push(`${a.nonPositiveCues} cue(s) end at or before they start.`);
  if(a.gapsOver2s)
    reasons.push(`${a.gapsOver2s} gap(s) over 2 s between cues (longest ${a.longestGapSec??'—'} s) — intentional pauses or missing dialogue; only listening can tell.`);
  if(inconsistent)
    reasons.push('Some supplied validation facts were impossible or contradicted each other (counts above the cue count, covered time above the span, or gap facts that disagree); derived values above replace the caller copies.');
  if(a.issuesTruncated)
    reasons.push(`${a.issuesTruncated} further issue row(s) were not listed (1,000-row report cap); the counts above still include every measured issue.`);
  if(!a.cueCount)reasons.push('No readable cues were measured.');
  if(a.cueCount&&!reasons.length)
    reasons.push(`Passed: ${a.cueCount} cue(s) passed structural, overlap, reading-speed and line-length checks${a.coveragePct!==null?`, covering ${a.coveragePct}% of the ${a.spanSec}s span`:''}.`);
  let verdict=!a.cueCount?'Failed — no readable cues'
      :a.nonPositiveCues&&!a.structuralErrors
        ?'Failed — invalid cue ranges'
      :inconsistent&&base.verdict.startsWith('Passed')
        ?'Warning — inconsistent validation facts':base.verdict;
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch)
    ||(callerKinds!==null&&(typeof callerKinds!=='object'
      ||['structural','overlap','reading-speed','long-line']
        .some(k=>callerKinds[k]!==issueKindCounts[k])));
  if(copyMismatch){a.inconsistentFacts=true;a.callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived validation facts; derived values above replace them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — inconsistent validation facts';}
  return {...a,verdict,reasons};
}
export function validationExports(input,{fileName='',generatedAt=null}={}){
  const a=validationAnalysis(input);
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':oneLine(v).slice(0,300);
  fileName=clean(fileName);generatedAt=clean(generatedAt)||null;
  const tool=a.format==='srt'?'C01':'C02';
  return reportExports({
    title:`Finalora ${tool} — ${a.format.toUpperCase()} Validation Report`,
    tool:`Finalora ${tool} ${a.format.toUpperCase()} Validator`,
    fileName,generatedAt,
    analysis:a,
    csv:toCsv(a.issues.map(i=>({...i,
      caller_mismatch:a.callerMismatch,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      cue_count:a.cueCount,issue_count:a.issueCount,
      issues_truncated:a.issuesTruncated,format:a.format,
      coverage_pct:a.coveragePct??'',span_sec:a.spanSec??'',
      avg_cps:a.avgCps??''})),
      ['kind','cue','detail','caller_mismatch',
       'inconsistent_facts','verdict','cue_count','issue_count',
       'issues_truncated','format','coverage_pct','span_sec',
       'avg_cps']),
    lines:[`Cues: ${a.cueCount} · Coverage: ${a.coveragePct??'—'}% of ${a.spanSec??'—'}s (uncovered ${a.uncoveredSec??'—'}s) · Average speed: ${a.avgCps??'—'} chars/sec · ${a.cuesPerMinute??'—'} cues/min`,
      `Issues: ${a.issueCount} listed (structural ${a.structuralErrors}, overlaps ${a.overlaps}, over 20 cps ${a.tooFast}, long lines ${a.longLineCues}, empty ${a.emptyCues})`,
      `Gaps over 2s: ${a.gapsOver2s} (longest ${a.longestGapSec??'—'}s) · Span: ${a.spanMinutes??'—'} min · Inconsistent facts: ${a.inconsistentFacts}`],
    mdLines:a.issues.length?['','| Kind | Cue | Detail |','|---|---|---|',
      ...a.issues.slice(0,100)
        .map(i=>`| ${i.kind} | ${mdSafe(i.cue)} | ${mdSafe(i.detail)} |`),
      ...(a.issueCount>100
        ?[`| … (${a.issueCount-100} more issue(s)) | | |`]:[])]:[],
    limitations:'Structural + timing validation only; caption meaning was not judged or changed. This report carries counts, cue numbers and measured issue details only — never cue text. An empty issue CSV (header only) means no issues were measured.'});
}

// ---- Round 24 pass 23: C12 quality + batch reports -----------------------
// Round 76 pass 71 (C12): caller verdict/reasons/flag/overlap-
// total/coverage/share copies, stats cue/empty counts that
// disagree, overlap rows carrying extra (cue-text) fields,
// batch valid/errors/overlaps copies and row verdict/flag
// copies that disagree, and forged/bidi/traversal/reserved
// batch names downgrade (previously Passed, SECRET exported);
// forged/bidi/control name/stamp/engine drop whole, overlap
// and batch lists bounded at 500 with true counts. Caption
// text is still never read or exported.
// Thinnest caption surface left: C12 offered JSON/Markdown only (batch
// JSON only), with no CSV/txt. Measured counts, cue numbers and timings
// only — overlap rows are reduced to cue numbers + overlap ms here, so
// cue text passed in by mistake cannot leak into any export.
export function captionQualityAnalysis({format='',cueCount=0,
    structuralErrors=0,overlaps=[],avgCps=null,tooFast=0,
    longLineCues=0,emptyCues=0,stats={},
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    overlapPairs:callerPairs=null,
    totalOverlapMs:callerTotalMs=null,
    maxOverlapMs:callerMaxMs=null,
    coveragePct:callerCoverageTop=null,
    uncoveredSec:callerUncovered=null,
    cuesPerMinute:callerCpm=null,
    totalOverlapSec:callerTotalSec=null,
    gapsOver2s:callerGapsTop=null,
    nonPositiveCues:callerNonPosTop=null,
    suppliedOverlapPairs:callerSuppliedPairs=null,
    overlapsTruncated:callerTrunc=null}={}){
  // Round 45 pass 44: non-number/fractional/absurd counts, per-cue
  // counts above the cue count, coverage/span/gap/cue-length
  // contradictions and malformed overlap pairs downgrade Passed
  // (previously 999% coverage and 999 too-fast cues in 10 passed
  // the arithmetic); coverage/uncovered/cues-per-minute are
  // derived, a Passed: reason is added, cue text never accepted.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f]/;
  let inconsistent=typeof format!=='string'
    ||ctrl.test(String(format??''));
  format=oneLine(format).toLowerCase();
  if(!['srt','vtt'].includes(format))
    throw new Error('Format must be srt or vtt.');
  if(!Array.isArray(overlaps))throw new Error('overlaps must be a list.');
  const badCount=v=>typeof v!=='number'||!Number.isFinite(v)
    ||v<0||v!==Math.floor(v)||v>1000000;
  if([cueCount,structuralErrors,tooFast,longLineCues,emptyCues]
      .some(badCount)
    ||(avgCps!==null&&avgCps!==undefined
      &&(typeof avgCps!=='number'||!Number.isFinite(avgCps)
        ||avgCps<0||avgCps>1000))
    ||(stats!==null&&stats!==undefined
      &&(typeof stats!=='object'||Array.isArray(stats))))
    inconsistent=true;
  const cues=countOf(cueCount);
  const seenPairs=new Set();
  const pairs=[];
  for(const o of overlaps){
    if(!o||typeof o!=='object'
      ||Object.keys(o).some(k=>!['a','b','overlapMs'].includes(k))
      ||typeof o.a!=='number'||typeof o.b!=='number'
      ||!Number.isInteger(o.a)||!Number.isInteger(o.b)
      ||o.a<1||o.b<1||o.a===o.b
      ||(cues&&(o.a>cues||o.b>cues))
      ||typeof o.overlapMs!=='number'||!Number.isFinite(o.overlapMs)
      ||o.overlapMs<0||o.overlapMs!==Math.floor(o.overlapMs)
      ||o.overlapMs>604800000){
      inconsistent=true;
      // Keep a measurable pair (hostile rows are flagged, not
      // silently dropped) when both cue numbers are readable.
      if(o&&numOrNull(o.a)!==null&&numOrNull(o.b)!==null)
        pairs.push({a:Math.floor(numOrNull(o.a)),
          b:Math.floor(numOrNull(o.b)),
          overlapMs:countOf(o.overlapMs)});
      continue;
    }
    const k=`${o.a}|${o.b}`;
    if(seenPairs.has(k))inconsistent=true;
    seenPairs.add(k);
    pairs.push({a:o.a,b:o.b,overlapMs:o.overlapMs});
  }
  const st=stats&&typeof stats==='object'&&!Array.isArray(stats)
    ?stats:{};
  const statNum=k=>{
    const v=st[k];
    if(v!==null&&v!==undefined
      &&(typeof v!=='number'||!Number.isFinite(v)))inconsistent=true;
    return numOrNull(v);};
  const span=statNum('spanSec'),covered=statNum('coveredSec'),
    callerCoverage=statNum('coveragePct'),
    longestGap=statNum('longestGapSec'),
    shortest=statNum('shortestCueSec'),
    longestCue=statNum('longestCueSec');
  if([st.gapsOver2s,st.nonPositiveCues].some(
      v=>v!==null&&v!==undefined&&badCount(v)))inconsistent=true;
  if((st.cueCount!==null&&st.cueCount!==undefined
      &&st.cueCount!==cues)
    ||(st.emptyCues!==null&&st.emptyCues!==undefined
      &&st.emptyCues!==countOf(emptyCues)))inconsistent=true;
  let coverage=null,uncovered=null;
  if(span!==null&&covered!==null&&span>=0&&covered>=0){
    if(covered>span+0.02)inconsistent=true;
    else{coverage=span>0?Math.min(100,round(covered/span*100,1)):0;
      uncovered=round(span-covered,2);
      if(callerCoverage!==null
        &&Math.abs(callerCoverage-coverage)>0.2)inconsistent=true;}
  }else if(callerCoverage!==null){
    if(callerCoverage<0||callerCoverage>100)inconsistent=true;
    coverage=round(Math.min(100,Math.max(0,callerCoverage)),1);
  }
  const a={format,cueCount:cues,
    structuralErrors:countOf(structuralErrors),
    overlapPairs:pairs.length,overlaps:pairs.slice(0,500),
    suppliedOverlapPairs:pairs.length,
    overlapsTruncated:pairs.length>500,
    totalOverlapMs:pairs.reduce((n,o)=>n+o.overlapMs,0),
    maxOverlapMs:pairs.length
      ?Math.max(...pairs.map(o=>o.overlapMs)):0,
    avgCps:numOrNull(avgCps),tooFast:countOf(tooFast),
    longLineCues:countOf(longLineCues),emptyCues:countOf(emptyCues),
    coveragePct:coverage,spanSec:span,coveredSec:covered,
    uncoveredSec:uncovered,
    cuesPerMinute:span>0?round(cues/span*60,1):null,
    gapsOver2s:countOf(st.gapsOver2s),
    longestGapSec:longestGap,
    nonPositiveCues:countOf(st.nonPositiveCues),
    shortestCueSec:shortest,longestCueSec:longestCue};
  if(a.tooFast>cues||a.longLineCues>cues||a.emptyCues>cues
    ||a.nonPositiveCues>cues||a.gapsOver2s>cues
    ||a.overlapPairs>Math.max(0,cues-1)
    ||(span!==null&&(span<0||span>604800))
    ||(covered!==null&&covered<0)
    ||(longestGap!==null&&(longestGap<0
      ||(span!==null&&longestGap>span+0.02)
      ||(a.gapsOver2s>0&&longestGap<1.99)
      ||(!a.gapsOver2s&&longestGap>2.01)))
    ||(shortest!==null&&shortest<0)
    ||(longestCue!==null&&(longestCue<0
      ||(span!==null&&longestCue>span+0.02)
      ||(shortest!==null&&shortest>longestCue)))
    ||(a.avgCps!==null&&a.avgCps>20&&!a.tooFast)
    ||(a.avgCps===0&&cues>a.emptyCues&&cues>0))
    inconsistent=true;
  a.inconsistentFacts=inconsistent;
  a.totalOverlapSec=round(a.totalOverlapMs/1000,3);
  const base=captionVerdict({structuralErrors:a.structuralErrors,
    overlaps:a.overlapPairs,tooFast:a.tooFast,
    longLineCues:a.longLineCues,emptyCues:a.emptyCues});
  const reasons=[...base.reasons];
  if(a.nonPositiveCues)
    reasons.push(`${a.nonPositiveCues} cue(s) end at or before they start — players may drop or mis-time them.`);
  if(a.gapsOver2s)
    reasons.push(`${a.gapsOver2s} gap(s) over 2 s between cues (longest ${a.longestGapSec??'—'} s) — intentional pauses or missing dialogue; only listening can tell.`);
  if(inconsistent)
    reasons.push('Some quality facts are inconsistent (non-number/absurd counts, counts above the cue count, or coverage/span/gap facts that contradict each other); derived values above replace the caller copies.');
  if(!a.cueCount)reasons.push('No readable cues were measured.');
  const verdict=!a.cueCount?'Failed — no readable cues'
    :a.nonPositiveCues&&!a.structuralErrors
      ?'Failed — invalid cue ranges'
      :inconsistent&&base.verdict.startsWith('Passed')
        ?'Warning — inconsistent quality facts'
      :a.gapsOver2s&&base.verdict.startsWith('Passed')
        ?'Warning — long gaps between cues':base.verdict;
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: ${a.cueCount} cue(s) passed structural, overlap, reading-speed, line-length and empty-cue checks; coverage is ${a.coveragePct??'—'}% of the ${a.spanSec??'—'} s span.`);
  const dis76=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=(callerVerdict!==null
      &&callerVerdict!==undefined&&callerVerdict!==verdict)
    ||(callerReasons!==null&&callerReasons!==undefined
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||[callerInc,callerMismatchCopy,callerTrunc]
      .some((v,i)=>v!==null&&v!==undefined
        &&(typeof v!=='boolean'
          ||v!==[inconsistent,false,a.overlapsTruncated][i]))
    ||dis76(callerPairs,a.overlapPairs)
    ||dis76(callerTotalMs,a.totalOverlapMs)
    ||dis76(callerMaxMs,a.maxOverlapMs)
    ||dis76(callerCoverageTop,a.coveragePct,0.11)
    ||dis76(callerUncovered,a.uncoveredSec,0.011)
    ||dis76(callerCpm,a.cuesPerMinute,0.11)
    ||dis76(callerTotalSec,a.totalOverlapSec,0.0011)
    ||dis76(callerGapsTop,a.gapsOver2s)
    ||dis76(callerNonPosTop,a.nonPositiveCues)
    ||dis76(callerSuppliedPairs,a.suppliedOverlapPairs);
  if(callerMismatch){a.inconsistentFacts=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/overlap/coverage copies disagreed with the measured counts; derived values above replace them.');
    return {...a,callerMismatch,verdict:a.cueCount
      &&verdict.startsWith('Passed')
      ?'Warning — inconsistent quality facts':verdict,reasons};}
  return {...a,callerMismatch,verdict,reasons};
}
export function captionQualityExports(input,{fileName='',
    generatedAt=null}={}){
  const strip=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ?'':v.replace(/[\r\n\t]+/g,' ').trim().slice(0,300);
  const a=captionQualityAnalysis(input);
  return reportExports({title:'Finalora C12 — Subtitle Quality Report',
    tool:'Finalora C12 Subtitle Quality Report',
    fileName:strip(fileName),
    generatedAt:strip(generatedAt).slice(0,64)||null,
    analysis:a,
    csv:metricCsv([['format',a.format],['cue_count',a.cueCount],
      ['structural_errors',a.structuralErrors],
      ['overlap_pairs',a.overlapPairs],
      ['total_overlap_ms',a.totalOverlapMs],['avg_cps',a.avgCps],
      ['cues_over_20_cps',a.tooFast],
      ['cues_with_lines_over_42',a.longLineCues],
      ['empty_cues',a.emptyCues],['non_positive_cues',a.nonPositiveCues],
      ['coverage_pct',a.coveragePct],['span_sec',a.spanSec],
      ['covered_sec',a.coveredSec],['gaps_over_2s',a.gapsOver2s],
      ['longest_gap_sec',a.longestGapSec],
      ['shortest_cue_sec',a.shortestCueSec],
      ['longest_cue_sec',a.longestCueSec],
      ['uncovered_sec',a.uncoveredSec],
      ['cues_per_minute',a.cuesPerMinute],
      ['total_overlap_sec',a.totalOverlapSec],
      ['max_overlap_ms',a.maxOverlapMs],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['supplied_overlap_pairs',a.suppliedOverlapPairs],
      ['overlaps_truncated',a.overlapsTruncated],
      ['verdict',a.verdict],
      ...a.overlaps.map(o=>[`overlap_cue_${o.a}_${o.b}_ms`,o.overlapMs])]),
    lines:[`Format: ${a.format.toUpperCase()} · Cues: ${a.cueCount} · Coverage: ${a.coveragePct??'—'}% of ${a.spanSec??'—'} s span (uncovered ${a.uncoveredSec??'—'} s, ${a.cuesPerMinute??'—'} cues/min)`,
      `Average reading speed: ${a.avgCps??'—'} chars/sec · Overlaps: ${a.overlapPairs} pair(s), ${a.totalOverlapMs} ms total (max ${a.maxOverlapMs} ms)`,
      `Over 20 cps: ${a.tooFast} · Long lines: ${a.longLineCues} · Empty: ${a.emptyCues} · Invalid ranges: ${a.nonPositiveCues}`,
      ...(a.overlapsTruncated
        ?[`Overlap rows bounded at 500 of ${a.suppliedOverlapPairs} supplied pairs; aggregates cover all.`]:[])],
    mdLines:a.overlaps.length?['','| Cue | Next cue | Overlap (ms) |',
      '|---|---|---|',
      ...a.overlaps.map(o=>`| ${o.a} | ${o.b} | ${o.overlapMs} |`),
      ...(a.overlapsTruncated
        ?[`| … (${a.suppliedOverlapPairs-500} more pair(s)) | | |`]:[])]:[],
    limitations:'Structural + timing checks only (20 chars/sec and 42-char lines are common guidance, not universal rules); caption meaning, spelling and sync against the actual audio/video were not judged. Counts, cue numbers and timings only — never cue text.'});
}
// Batch rows are the batch engine's per-file summaries; only counts are
// kept here (error messages and any other fields are dropped).
export function captionBatchAnalysis(results,caller={}){
  if(!Array.isArray(results))throw new Error('Results must be a list.');
  // Round 45 pass 44: non-number/absurd per-file counts, counts
  // above a file's cue count, zero-cue files (previously Passed),
  // duplicate/control-char names and avgCps contradictions are
  // inconsistent; totals/shares are derived, Passed: reason added.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f]/;
  const badName76=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\\/]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ||v.trim().length>255
    ||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(v.trim());
  const strip=v=>badName76(v)?''
    :v.replace(/[\r\n\t]+/g,' ').trim();
  const badCount=v=>typeof v!=='number'||!Number.isFinite(v)
    ||v<0||v!==Math.floor(v)||v>1000000;
  let inconsistent=false;
  const seenNames=new Set();let duplicateNames=0;
  const rows=results.map(r=>{
    const name=strip(r?.name);
    const nameKey=name.normalize('NFC').toLowerCase();
    if(name&&seenNames.has(nameKey))duplicateNames++;
    if(name)seenNames.add(nameKey);
    const format=typeof r?.format==='string'
      ?oneLine(r.format).toLowerCase():null;
    const row={name,
      format:['srt','vtt'].includes(format)?format:null,
      cueCount:countOf(r?.cueCount),errorCount:countOf(r?.errorCount),
      overlapCount:countOf(r?.overlapCount),tooFast:countOf(r?.tooFast),
      longLineCues:countOf(r?.longLineCues),avgCps:numOrNull(r?.avgCps)};
    const rowBad=!r||typeof r!=='object'
      ||badName76(r?.name)
      ||!name||row.format===null
      ||(r.valid!==undefined
        &&(typeof r.valid!=='boolean'
          ||r.valid!==(row.errorCount===0)))
      ||(r.errors!==undefined
        &&(!Array.isArray(r.errors)
          ||r.errors.length!==row.errorCount))
      ||(r.overlaps!==undefined
        &&(!Array.isArray(r.overlaps)
          ||r.overlaps.length!==row.overlapCount))
      ||[r.cueCount,r.errorCount,r.overlapCount,r.tooFast,
        r.longLineCues].some(badCount)
      ||(r.avgCps!==null&&r.avgCps!==undefined
        &&(typeof r.avgCps!=='number'||!Number.isFinite(r.avgCps)
          ||r.avgCps<0||r.avgCps>1000))
      ||row.tooFast>row.cueCount||row.longLineCues>row.cueCount
      ||row.overlapCount>Math.max(0,row.cueCount-1)
      ||(row.avgCps!==null&&row.avgCps>20&&!row.tooFast)
      ||(row.avgCps===0&&row.cueCount>0&&!row.errorCount);
    row.verdict=row.errorCount||!row.cueCount?'Failed'
      :(row.overlapCount||row.tooFast||row.longLineCues||rowBad)
        ?'Warning':'Passed';
    const copyBad=(r?.verdict!==undefined
        &&r.verdict!==row.verdict)
      ||(r?.inconsistentFacts!==undefined
        &&(typeof r.inconsistentFacts!=='boolean'
          ||r.inconsistentFacts!==rowBad));
    if(copyBad&&row.verdict==='Passed')row.verdict='Warning';
    row.inconsistentFacts=rowBad||copyBad;
    if(row.inconsistentFacts)inconsistent=true;
    return row;});
  if(duplicateNames)inconsistent=true;
  const totals={files:rows.length,
    cues:rows.reduce((n,r)=>n+r.cueCount,0),
    errors:rows.reduce((n,r)=>n+r.errorCount,0),
    overlaps:rows.reduce((n,r)=>n+r.overlapCount,0),
    tooFast:rows.reduce((n,r)=>n+r.tooFast,0),
    longLineCues:rows.reduce((n,r)=>n+r.longLineCues,0),
    passed:rows.filter(r=>r.verdict==='Passed').length,
    warnings:rows.filter(r=>r.verdict==='Warning').length,
    failed:rows.filter(r=>r.verdict==='Failed').length};
  const reasons=[rows.length
    ?`${totals.passed} passed, ${totals.warnings} warning, ${totals.failed} failed of ${totals.files} file(s); ${totals.cues} cue(s), ${totals.errors} structural error(s), ${totals.overlaps} overlapping pair(s) in total.`
    :'No files were validated.'];
  if(totals.failed)reasons.push('Failed files have structural errors or no readable cues — open them in C01/C02 for block-level detail.');
  if(inconsistent)
    reasons.push('Some batch facts are inconsistent (non-number/absurd counts, counts above a file cue count, duplicate names, or reading-speed contradictions); derived totals above replace the caller copies.');
  const verdict=!rows.length?'Failed — no files validated'
      :totals.failed?'Failed — structural errors in batch'
      :totals.warnings||inconsistent
        ?'Warning — timing issues in batch'
      :'Passed — every file passed structural + timing checks';
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: all ${totals.files} file(s) passed structural + timing checks with ${totals.cues} cue(s) and no overlaps, fast cues or long lines.`);
  const passedPct=rows.length
    ?round(totals.passed/rows.length*100,1):null;
  const averageCuesPerFile=rows.length
    ?round(totals.cues/rows.length,1):null;
  const dis76=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=!!caller&&typeof caller==='object'
    &&((caller.verdict!==null&&caller.verdict!==undefined
        &&caller.verdict!==verdict)
      ||(caller.reasons!==null&&caller.reasons!==undefined
        &&(!Array.isArray(caller.reasons)
          ||caller.reasons.length!==reasons.length
          ||caller.reasons.some((r,i)=>r!==reasons[i])))
      ||dis76(caller.files,totals.files)
      ||dis76(caller.cues,totals.cues)
      ||dis76(caller.errors,totals.errors)
      ||dis76(caller.overlaps,totals.overlaps)
      ||dis76(caller.tooFast,totals.tooFast)
      ||dis76(caller.longLineCues,totals.longLineCues)
      ||dis76(caller.passed,totals.passed)
      ||dis76(caller.warnings,totals.warnings)
      ||dis76(caller.failed,totals.failed)
      ||dis76(caller.duplicateNames,duplicateNames)
      ||dis76(caller.passedPct,passedPct,0.11)
      ||dis76(caller.averageCuesPerFile,averageCuesPerFile,0.11)
      ||dis76(caller.suppliedRows,rows.length)
      ||[caller.inconsistentFacts,caller.callerMismatch,
          caller.rowsTruncated]
        .some((v,i)=>v!==null&&v!==undefined
          &&(typeof v!=='boolean'
            ||v!==[inconsistent,false,rows.length>500][i])));
  if(callerMismatch){inconsistent=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/batch-total copies disagreed with the per-file counts; derived totals above replace them.');}
  return {rows:rows.slice(0,500),...totals,duplicateNames,
    suppliedRows:rows.length,rowsTruncated:rows.length>500,
    inconsistentFacts:inconsistent,callerMismatch,
    passedPct,averageCuesPerFile,
    verdict:callerMismatch&&verdict.startsWith('Passed')
      ?'Warning — timing issues in batch':verdict,reasons};
}
export function captionBatchExports(results,{generatedAt=null,
    engine=null}={}){
  const strip=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ?'':v.replace(/[\r\n\t]+/g,' ').trim().slice(0,300);
  const a=captionBatchAnalysis(results);
  const engineClean=strip(engine).slice(0,120);
  return reportExports({title:'Finalora C12 — Batch Validation Report',
    tool:'Finalora C12 batch validation',
    generatedAt:strip(generatedAt).slice(0,64)||null,analysis:a,
    extra:{engine:engineClean||null},
    csv:toCsv(a.rows.map(r=>({file:r.name,format:r.format??'',
      cues:r.cueCount,errors:r.errorCount,overlaps:r.overlapCount,
      over_20_cps:r.tooFast,long_line_cues:r.longLineCues,
      avg_cps:r.avgCps??'',inconsistent_facts:r.inconsistentFacts,
      supplied_rows:a.suppliedRows,rows_truncated:a.rowsTruncated,
      caller_mismatch:a.callerMismatch,verdict:r.verdict})),
      ['file','format','cues','errors','overlaps','over_20_cps',
       'long_line_cues','avg_cps','inconsistent_facts',
       'supplied_rows','rows_truncated','caller_mismatch',
       'verdict']),
    lines:[`Files: ${a.files} · Cues: ${a.cues} (${a.averageCuesPerFile??'—'} per file) · Passed/Warning/Failed: ${a.passed}/${a.warnings}/${a.failed} (${a.passedPct??'—'}% passed)`,
      ...(engineClean?[`Engine: ${engineClean}`]:[]),
      ...(a.rowsTruncated
        ?[`Rows bounded at 500 of ${a.suppliedRows} supplied files; totals cover all.`]:[])],
    mdLines:a.rows.length?['','| File | Cues | Errors | Overlaps | Verdict |',
      '|---|---|---|---|---|',
      ...a.rows.map(r=>`| ${mdSafe(r.name)} | ${r.cueCount} | ${r.errorCount} | ${r.overlapCount} | ${r.verdict} |`),
      ...(a.rowsTruncated
        ?[`| … (${a.suppliedRows-500} more file(s)) | | | | |`]:[])]:[],
    limitations:'Per-file counts only — never cue text, and error messages are not carried here (open a failed file in C01/C02 for block-level detail). A header-only CSV means no files were validated.'});
}
