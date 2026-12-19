// Caption Studio analysis, lazy group (Round 30): C05 reading speed, C07 overlaps, C08 transcript.
// Moved verbatim from analysis-caption.js so tools/caption.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {round,numOrNull,metricCsv,reportExports} from './analysis-shared.js';
// Hostile caller facts normalised; exports carry counts, cue numbers
// and timings only — never cue text or transcript words.
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const countOf=v=>Math.max(0,Math.floor(numOrNull(v)??0));

// ---- Round 22 pass 21: C05 reading-speed / C08 transcript verdicts ------
// Thinnest caption handlers left (C05 buckets with JSON/CSV only and no
// verdict; C08 statistics with JSON/Markdown only and no verdict).
// Exports carry counts and cue numbers only — never cue text or words.
// Round 49 pass 48 (C05): string/fractional row facts previously
// Ready, 100 cues stacked on one span Ready, and zero-char cues
// counted within guidance; overlaps/empty cues now warn, span/
// density/median derived. Counts only, never cue text.
const strictLine49=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
// Round 64 pass 59 (C05): caller cue/too-fast/bucket/average/
// total/span/median/density copies that disagree and cue indexes
// whose order contradicts their start times downgrade
// (previously Ready); forged name/stamp labels stripped/capped.
// Counts/timings only, never cue text (SECRET-asserted).
// Round 75 pass 70 (C05): caller verdict/reasons/flag/short-cue/
// worst/mean copies that disagree downgrade (previously Ready);
// forged/bidi/control name/stamp drop whole and exported rows/
// short-cue lists are bounded with true counts (2,000-row
// exports were unbounded, SECRET previously exported).
export function readingSpeedAnalysis(rep){
  if(!rep||typeof rep!=='object'||!Array.isArray(rep.rows))
    throw new Error('A reading-speed report is required.');
  // Every total is re-derived from the per-cue rows (counts, timings
  // and chars only): caller totals/buckets/worst lists cannot falsify
  // the verdict, and any text field on a hostile row is dropped.
  const limitRaw=numOrNull(rep.maxCps);
  const limit=limitRaw!==null&&limitRaw>=5&&limitRaw<=60?limitRaw:null;
  const minRaw=numOrNull(rep.minDurationSec);
  const minDur=minRaw!==null&&minRaw>=0&&minRaw<=10?minRaw:null;
  let badType=[rep.maxCps,rep.minDurationSec].some(x=>
    x!==null&&x!==undefined&&typeof x!=='number')
    ||rep.rows.length>100000;
  const rows=rep.rows.map(r=>{
    if([r?.index,r?.startMs,r?.endMs,r?.durationSec,r?.chars,r?.cps]
        .some(x=>x!==null&&x!==undefined&&typeof x!=='number')
      ||[r?.index,r?.startMs,r?.endMs,r?.chars].some(x=>
        typeof x==='number'&&x!==Math.floor(x)))badType=true;
    const index=numOrNull(r?.index),start=numOrNull(r?.startMs),
      end=numOrNull(r?.endMs),dur=numOrNull(r?.durationSec),
      chars=numOrNull(r?.chars),cps=numOrNull(r?.cps);
    if(index===null||index<1)return null;
    // Pass 38: timestamps win over a caller duration, and CPS is
    // derived from chars/duration — a lying caller cps (1000 chars
    // in 1 s claimed as 1 cps) previously passed Ready.
    const spanSec=start!==null&&end!==null&&start>=0&&end>=start
      ?round((end-start)/1000,3):null;
    const durationSec=spanSec??(dur!==null?round(dur,3):null);
    const cleanChars=chars!==null&&chars>=0?Math.floor(chars):null;
    const derivedCps=durationSec>0&&cleanChars!==null
      ?round(cleanChars/durationSec,1):null;
    const callerCps=cps!==null&&cps>=0?round(cps,1):null;
    const cpsMismatch=derivedCps!==null&&callerCps!==null&&
      Math.abs(derivedCps-callerCps)>Math.max(0.6,derivedCps*0.05);
    const absurd=durationSec>3600||cleanChars>10000||index>1000000||
      (end!==null&&end>604800000)||
      (dur!==null&&spanSec!==null&&Math.abs(dur-spanSec)>0.05)||
      (start!==null&&end!==null&&end<start);
    return {index:Math.floor(index),
      startMs:start!==null&&start>=0?Math.round(start):null,
      endMs:end!==null&&end>=0?Math.round(end):null,
      durationSec,chars:cleanChars,
      cps:derivedCps??callerCps,cpsDerived:derivedCps!==null,
      cpsMismatch,absurdFacts:!!absurd};
  }).filter(Boolean);
  const cueCount=rows.length;
  const buckets={within:0,over:0,wellOver:0,invalid:0};
  for(const r of rows){
    if(!(r.durationSec>0)||r.cps===null)buckets.invalid++;
    else if(limit===null||r.cps<=limit)buckets.within++;
    else if(r.cps<=limit*1.5)buckets.over++;
    else buckets.wellOver++;
  }
  const tooFast=buckets.over+buckets.wellOver;
  const shortCues=minDur===null?[]
    :rows.filter(r=>r.durationSec>0&&r.durationSec<minDur)
      .map(r=>r.index);
  const worst=rows.filter(r=>r.cps!==null)
    .sort((a,b)=>b.cps-a.cps||a.index-b.index).slice(0,10)
    .map(r=>({index:r.index,cps:r.cps,
      durationSec:r.durationSec,chars:r.chars}));
  const measured=rows.filter(r=>r.durationSec>0&&r.chars!==null);
  const totalDur=measured.reduce((n,r)=>n+r.durationSec,0);
  const avgCps=totalDur>0
    ?round(measured.reduce((n,r)=>n+r.chars,0)/totalDur,1):null;
  const seenIdx=new Set();let dupIdx=0;
  for(const r of rows){if(seenIdx.has(r.index))dupIdx++;seenIdx.add(r.index);}
  const timed=rows.filter(r=>r.startMs!==null&&r.endMs!==null)
    .sort((a,b)=>a.startMs-b.startMs||a.index-b.index);
  let overlappingCues=0,maxEnd=-1;
  for(const r of timed){if(r.startMs<maxEnd)overlappingCues++;
    maxEnd=Math.max(maxEnd,r.endMs);}
  const emptyCues=rows.filter(r=>r.chars===0).length;
  const spanSec=timed.length
    ?round((Math.max(...timed.map(r=>r.endMs))
      -Math.min(...timed.map(r=>r.startMs)))/1000,3):null;
  const cpsVals=rows.map(r=>r.cps).filter(v=>v!==null)
    .sort((a,b)=>a-b);
  const medianCps=cpsVals.length?cpsVals[Math.floor(cpsVals.length/2)]
    :null;
  const byIndex=[...timed].sort((a,b)=>a.index-b.index);
  let orderMismatch=false;
  for(let i=1;i<byIndex.length;i++)
    if(byIndex[i].startMs<byIndex[i-1].startMs)orderMismatch=true;
  const dis64=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=dis64(rep.cueCount,cueCount,0)
    ||(dis64(rep.tooFast,tooFast,0)
      &&dis64(rep.tooFast,tooFast+buckets.invalid,0))
    ||dis64(rep.shortCueCount,shortCues.length,0)
    ||(dis64(rep.avgCps,avgCps)&&rep.avgCps!==0)
    ||dis64(rep.totalChars,measured.reduce((n,r)=>n+r.chars,0),0)
    ||dis64(rep.totalDurationSec,round(totalDur,3),0.0011)
    ||dis64(rep.spanSec,spanSec,0.0011)
    ||dis64(rep.medianCps,medianCps)
    ||dis64(rep.overlappingCues,overlappingCues,0)
    ||dis64(rep.emptyCues,emptyCues,0)
    ||dis64(rep.tooFastPct,cueCount
      ?round(tooFast/cueCount*100,1):null)
    ||dis64(rep.withinPct,cueCount
      ?round(buckets.within/cueCount*100,1):null)
    ||dis64(rep.cuesPerMinute,spanSec>0
      ?round(cueCount/(spanSec/60),1):null)
    ||(rep.buckets!==null&&rep.buckets!==undefined
      &&(typeof rep.buckets!=='object'||Array.isArray(rep.buckets)
        ||['within','over','wellOver','invalid'].some(k=>
          dis64(rep.buckets[k],buckets[k],0))));
  let inconsistentFacts=limit===null||dupIdx>0||badType||
    orderMismatch||callerMismatch||
    rows.some(r=>r.cpsMismatch||r.absurdFacts);
  const totalChars=measured.reduce((n,r)=>n+r.chars,0);
  const reasons=[];
  if(limit===null&&cueCount)reasons.push('No valid chars/sec limit was supplied, so cues cannot be judged within guidance.');
  if(rows.some(r=>r.cpsMismatch))reasons.push('A caller chars/sec value disagreed with chars ÷ duration; the derived value is judged instead.');
  if(dupIdx)reasons.push(`${dupIdx} duplicate cue index value(s) make per-cue rows ambiguous.`);
  if(rows.some(r=>r.absurdFacts))reasons.push('A cue timing/character fact is absurd (over 1 h, 10000 chars, 7 days, or timestamps disagreeing with the supplied duration).');
  if(badType)reasons.push('Some reading-speed facts are non-numeric or fractional (index/timestamps/chars must be whole), or the row list is implausibly large, so the verdict is downgraded.');
  if(orderMismatch)reasons.push('Cue indexes run against their start times, so the row order cannot be trusted as timed.');
  if(callerMismatch)reasons.push('Caller reading-speed totals disagree with the per-cue rows; derived totals above replace them.');
  if(overlappingCues)reasons.push(`${overlappingCues} cue(s) start before an earlier cue ends — overlapping cues cannot all be read as timed (see C07).`);
  if(emptyCues)reasons.push(`${emptyCues} cue(s) contain no characters, so their reading speed is meaningless.`);
  if(!cueCount)reasons.push('No cues to measure.');
  else{
    reasons.push(`${tooFast} of ${cueCount} cue(s) exceed the ${limit??'—'} chars/sec guidance (${buckets.wellOver} of them by more than half again); weighted average ${avgCps??'—'} chars/sec.`);
    if(worst.length)reasons.push(`Fastest cue is #${worst[0].index} at ${worst[0].cps} chars/sec.`);
    if(shortCues.length)reasons.push(`${shortCues.length} cue(s) are shorter than ${minDur??'—'}s (cue ${shortCues.slice(0,10).join(', ')}${shortCues.length>10?', …':''}).`);
    if(buckets.invalid)reasons.push(`${buckets.invalid} cue(s) have no positive duration, so their reading speed cannot be measured.`);
    if(!tooFast&&!shortCues.length&&!buckets.invalid
        &&!overlappingCues&&!emptyCues&&!inconsistentFacts)
      reasons.push(`Passed: every measured cue is within the ${limit} chars/sec guidance${minDur===null?'':` and none is shorter than ${minDur}s`}; CPS derived from chars ÷ duration.`);
  }
  let verdict=!cueCount?'Failed — no cues to measure'
      :buckets.invalid?'Warning — some cues cannot be measured'
      :tooFast||shortCues.length||overlappingCues||emptyCues
        ?'Warning — cues over the reading-speed guidance'
      :inconsistentFacts?'Warning — inconsistent reading-speed facts'
      :'Ready — every cue within the guidance';
  const meanDurationSec=measured.length
    ?round(totalDur/measured.length,3):null;
  const disB70=(v,d)=>v!==undefined&&v!==null
    &&(typeof v!=='boolean'||v!==d);
  const worstBad=rep.worst!==undefined&&rep.worst!==null
    &&(!Array.isArray(rep.worst)||rep.worst.length!==worst.length
      ||rep.worst.some(x=>!x||typeof x!=='object'
        ||!worst.some(w=>w.index===x.index
          &&Math.abs((x.cps??NaN)-w.cps)<=0.11
          &&Math.abs((x.durationSec??NaN)-w.durationSec)<=0.011
          &&x.chars===w.chars)));
  const copyMismatch70=(rep.verdict!==undefined&&rep.verdict!==null
      &&rep.verdict!==verdict)
    ||(rep.reasons!==undefined&&rep.reasons!==null
      &&(!Array.isArray(rep.reasons)
        ||rep.reasons.length!==reasons.length
        ||rep.reasons.some((r,i)=>r!==reasons[i])))
    ||disB70(rep.inconsistentFacts,inconsistentFacts)
    ||disB70(rep.callerMismatch,callerMismatch)
    ||disB70(rep.orderMismatch,orderMismatch)
    ||dis64(rep.duplicateIndexes,dupIdx,0)
    ||dis64(rep.meanDurationSec,meanDurationSec,0.0011)
    ||(rep.shortCues!==undefined&&rep.shortCues!==null
      &&(!Array.isArray(rep.shortCues)
        ||rep.shortCues.length!==shortCues.length
        ||rep.shortCues.some((x,i)=>x!==shortCues[i])))
    ||worstBad;
  if(copyMismatch70){inconsistentFacts=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag/short-cue/worst copies disagreed with the per-cue rows; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent reading-speed facts';}
  return {cueCount,tooFast,buckets,shortCueCount:shortCues.length,
    shortCues,worst,avgCps,maxCps:limit,minDurationSec:minDur,rows,
    rowsShown:Math.min(1000,rows.length),
    rowsTruncatedCount:Math.max(0,rows.length-1000),
    rowsTruncated:rows.length>1000,
    shortCuesShown:Math.min(100,shortCues.length),
    shortCuesTruncatedCount:Math.max(0,shortCues.length-100),
    inconsistentFacts,duplicateIndexes:dupIdx,totalChars,
    callerMismatch,orderMismatch,
    totalDurationSec:round(totalDur,3),
    tooFastPct:cueCount?round(tooFast/cueCount*100,1):null,
    withinPct:cueCount?round(buckets.within/cueCount*100,1):null,
    overlappingCues,emptyCues,spanSec,medianCps,
    cuesPerMinute:spanSec>0?round(cueCount/(spanSec/60),1):null,
    meanDurationSec,verdict,reasons};
}
export function readingSpeedExports(rep,{fileName='',generatedAt=null}={}){
  const strip70=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':oneLine(v).slice(0,300);
  fileName=strip70(fileName);
  generatedAt=strip70(generatedAt)||null;
  const a=readingSpeedAnalysis(rep);
  const rows=a.rows.slice(0,1000).map(r=>({cue:r.index,start_ms:r.startMs??'',
    end_ms:r.endMs??'',duration_s:r.durationSec??'',chars:r.chars??'',
    cps:r.cps??'',
    too_fast:a.maxCps!==null&&r.cps!==null&&r.cps>a.maxCps,
    cps_derived:r.cpsDerived,cps_mismatch:r.cpsMismatch,
    overlapping_cues:a.overlappingCues,empty_cues:a.emptyCues,
    caller_mismatch:a.callerMismatch,order_mismatch:a.orderMismatch,
    too_fast_count:a.tooFast,within_count:a.buckets.within,
    over_count:a.buckets.over,well_over_count:a.buckets.wellOver,
    invalid_count:a.buckets.invalid,avg_cps:a.avgCps??'',
    total_chars:a.totalChars,total_duration_s:a.totalDurationSec,
    span_s:a.spanSec??'',median_cps:a.medianCps??'',
    cues_per_minute:a.cuesPerMinute??'',
    rows_shown:a.rowsShown,
    rows_truncated_count:a.rowsTruncatedCount,
    cue_count:a.cueCount,
    inconsistent_facts:a.inconsistentFacts,verdict:a.verdict}));
  return reportExports({title:'Finalora C05 — Reading-Speed Report',
    tool:'Finalora C05 Reading Speed',fileName,generatedAt,analysis:a,
    extra:{rows:a.rows.slice(0,1000),
      shortCues:a.shortCues.slice(0,100)},
    csv:toCsv(rows,['cue','start_ms','end_ms','duration_s','chars','cps','too_fast',
      'cps_derived','cps_mismatch','overlapping_cues','empty_cues',
       'caller_mismatch','order_mismatch','too_fast_count',
       'within_count','over_count','well_over_count','invalid_count',
       'avg_cps','total_chars','total_duration_s',
       'span_s','median_cps','cues_per_minute','rows_shown',
       'rows_truncated_count','cue_count',
       'inconsistent_facts','verdict']),
    lines:[`Cues: ${a.cueCount} · Over ${a.maxCps??'—'} chars/sec: ${a.tooFast} (${a.tooFastPct??'—'}%) · Average: ${a.avgCps??'—'} chars/sec`,
      `Within: ${a.buckets.within} · Over: ${a.buckets.over} · Well over: ${a.buckets.wellOver} · Invalid: ${a.buckets.invalid} · Short: ${a.shortCueCount} · Total: ${a.totalChars} chars over ${a.totalDurationSec}s`],
    limitations:'Characters are counted without inline tags; the chars/sec limit is guidance chosen in the tool, not a platform rule. This report contains counts, timings and cue numbers only, not cue text.'});
}

// Round 54 pass 53 (C08): string/boolean counts, caller
// pace/coverage/estimate copies, absurd chars-per-word or
// words-per-cue, words with no sentences downgrade; name/stamp
// string-only bidi-free. Counts only, never cue text.
// Round 41 pass 40: absurd/fractional counts and span (1e12 cues
// previously Ready), covered>span, characters<words, a longest
// cue outside the cue range and out-of-range readability are
// inconsistent and downgrade Ready; stamp single-line. Counts
// only — transcript/cue text is still never carried through.
// Round 69 pass 64 (C08): caller longest-share/uncovered/span-
// minute/non-empty/cues-per-minute/chars-per-cue copies, a
// readability band/word/sentence copy contradicting the derived
// band/counts, top-word counts exceeding the word total (word
// text itself still dropped, never exported) and an absurd
// >600 words/min pace downgrade (previously Ready); forged/bidi
// name/stamp dropped whole in exports.
export function transcriptAnalysis(rep){
  if(!rep||typeof rep!=='object')
    throw new Error('A transcript report is required.');
  // Round 30 deepening (C08 was the oldest-deepened caption tool):
  // every derived fact is recomputed from the measured counts, never
  // trusted — a caller average/pace/coverage/estimate/band cannot
  // falsify the verdict, counts are clamped to what can exist, and
  // any text field (topWords, a free-text band) is dropped.
  const count=v=>Math.max(0,Math.floor(numOrNull(v)??0));
  const cueCount=count(rep.cueCount),words=count(rep.words);
  const emptyCues=Math.min(count(rep.emptyCues),cueCount);
  const characters=Math.max(count(rep.characters),words);
  const sentences=Math.min(count(rep.sentences),words);
  const nonNeg=v=>{const n=numOrNull(v);return n!==null&&n>=0?round(n,2):null;};
  const spanSec=nonNeg(rep.spanSec);
  const coveredRaw=nonNeg(rep.coveredSec);
  const coveredSec=coveredRaw===null?null
    :spanSec===null?coveredRaw:Math.min(coveredRaw,spanSec);
  const coveragePct=spanSec>0&&coveredSec!==null
    ?round(coveredSec/spanSec*100,1)
    :(()=>{const c=numOrNull(rep.coveragePct);
      return c===null?null:Math.min(100,Math.max(0,round(c,1)));})();
  const pace=spanSec>0&&words?round(words/(spanSec/60),1):null;
  const avgWordsPerCue=cueCount?round(words/cueCount,1):null;
  const longestRaw=rep.longestCue&&typeof rep.longestCue==='object'
    ?rep.longestCue:null;
  const longestIdx=longestRaw?numOrNull(longestRaw.index):null;
  const longestCue=cueCount&&longestIdx!==null&&longestIdx>=1
    ?{index:Math.floor(longestIdx),
      words:Math.min(count(longestRaw.words),words)}:null;
  const ease=rep.readability&&typeof rep.readability==='object'
    ?numOrNull(rep.readability.readingEase):null;
  const grade=rep.readability&&typeof rep.readability==='object'
    ?numOrNull(rep.readability.gradeLevel):null;
  const fracCount=v=>{const n=numOrNull(v);
    return n!==null&&(n<0||n!==Math.floor(n));};
  const nonNumberFacts=[rep.cueCount,rep.words,rep.emptyCues,
      rep.characters,rep.sentences,rep.spanSec,rep.coveredSec,
      rep.coveragePct,rep.avgWordsPerCue,
      rep.measuredWordsPerMinute,rep.readingMinutesEstimate,
      rep.speakingMinutesEstimate,rep.charsPerWord,
      rep.wordsPerSentence,rep.emptyCuePct,longestRaw?.index,
      longestRaw?.words,rep.readability?.readingEase,
      rep.readability?.gradeLevel].some(v=>v!==null
      &&v!==undefined&&typeof v!=='number');
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const band=ease===null?null:ease>=90?'Very easy':ease>=80?'Easy'
    :ease>=70?'Fairly easy':ease>=60?'Standard'
    :ease>=50?'Fairly difficult':ease>=30?'Difficult':'Very difficult';
  // Count-bearing top-word entries only: bare text entries are
  // dropped text (round41/54 pins), never exported either way.
  const topBad=rep.topWords!==undefined&&(!Array.isArray(rep.topWords)
    ||rep.topWords.length>100
    ||rep.topWords.some(w=>w&&typeof w==='object'
      &&'count' in w&&(typeof w.count!=='number'
        ||!Number.isFinite(w.count)||w.count<0
        ||w.count!==Math.floor(w.count)||w.count>words))
    ||(Array.isArray(rep.topWords)
      &&rep.topWords.reduce((s,w)=>s+(numOrNull(w?.count)??0),0)>words));
  const readRaw=rep.readability&&typeof rep.readability==='object'
    ?rep.readability:null;
  const callerMismatch=dis(rep.avgWordsPerCue,
      cueCount?avgWordsPerCue:0)
    ||dis(rep.measuredWordsPerMinute,pace)
    ||(spanSec>0&&coveredSec!==null
      &&dis(rep.coveragePct,coveragePct))
    ||dis(rep.readingMinutesEstimate,round(words/200,2),0.011)
    ||dis(rep.speakingMinutesEstimate,round(words/150,2),0.011)
    ||dis(rep.charsPerWord,words?round(characters/words,2):null,0.011)
    ||dis(rep.wordsPerSentence,
      sentences?round(words/sentences,1):null)
    ||dis(rep.emptyCuePct,
      cueCount?round(emptyCues/cueCount*100,1):null)
    ||dis(rep.longestCueSharePct,
      longestCue&&words?round(longestCue.words/words*100,1):null)
    ||dis(rep.uncoveredSec,
      spanSec!==null&&coveredSec!==null
        ?round(spanSec-coveredSec,2):null,0.011)
    ||dis(rep.spanMinutes,
      spanSec===null?null:round(spanSec/60,2),0.011)
    ||dis(rep.nonEmptyCues,cueCount-emptyCues,0)
    ||dis(rep.cuesPerMinute,
      spanSec>0?round(cueCount/(spanSec/60),1):null)
    ||dis(rep.charsPerCue,
      cueCount?round(characters/cueCount,1):null)
    ||topBad
    ||(readRaw!==null&&readRaw.band!==undefined
      &&readRaw.band!==band)
    ||dis(readRaw?.words,words,0)
    ||dis(readRaw?.sentences,sentences,0)
    ||dis(readRaw?.wordsPerSentence,
      sentences?round(words/sentences,1):null)
    ||'verdict' in rep||'reasons' in rep
    ||'inconsistentFacts' in rep||'callerMismatch' in rep
    ||'nonNumberFacts' in rep||'absurdFacts' in rep;
  const absurdFacts=(words>0&&characters/words>50)
    ||(cueCount>0&&words/cueCount>1000)
    ||(pace!==null&&pace>600)
    ||(words>0&&sentences===0)
    ||(words>0&&longestCue!==null&&longestCue.words===0);
  const inconsistentFacts=nonNumberFacts||callerMismatch||absurdFacts
    ||[rep.cueCount,rep.words,rep.emptyCues,
      rep.characters,rep.sentences].some(fracCount)
    ||cueCount>1000000||words>100000000
    ||(spanSec!==null&&spanSec>604800)
    ||(coveredRaw!==null&&spanSec!==null&&coveredRaw>spanSec)
    ||count(rep.characters)<words&&numOrNull(rep.characters)!==null
    ||count(rep.emptyCues)>cueCount||count(rep.sentences)>words
    ||(longestIdx!==null&&(longestIdx<1||longestIdx>cueCount
      ||longestIdx!==Math.floor(longestIdx)
      ||count(longestRaw?.words)>words))
    ||(ease!==null&&(ease<0||ease>100))
    ||(grade!==null&&(grade<0||grade>30));
  const reasons=[];
  if(!cueCount)reasons.push('No cues, so there is no transcript to measure.');
  else if(!words)reasons.push('Cues exist but contain no words — the transcript would be empty.');
  else{
    reasons.push(`${words} word(s) across ${cueCount} cue(s), averaging ${avgWordsPerCue} words per cue; captions cover ${coveragePct??'—'}% of the ${spanSec??'—'}s span.`);
    reasons.push(pace===null
      ?'Speaking pace cannot be derived (no positive cue span).'
      :`Measured pace is ${pace} words/min over the cue span; reading/speaking minutes are fixed-rate estimates, labelled as such.`);
    if(emptyCues)reasons.push(`${emptyCues} empty cue(s) contribute nothing to the transcript.`);
    if(inconsistentFacts)
      reasons.push('Some supplied counts were fractional, implausible or contradicted each other; derived facts above use clamped in-range values.');
    if(coveragePct!==null&&coveragePct<50)
      reasons.push('Under half the span is captioned — long uncaptioned stretches may be intentional or missing dialogue; only listening can tell.');
    if(!emptyCues&&pace!==null&&!inconsistentFacts
        &&!(coveragePct!==null&&coveragePct<50))
      reasons.push(`Passed: ${words} word(s) measured over ${cueCount} cue(s) with no empty cues and ${coveragePct??'—'}% span coverage.`);
  }
  return {cueCount,words,characters,sentences,avgWordsPerCue,
    wordsPerSentence:sentences?round(words/sentences,1):null,
    longestCue,
    longestCueSharePct:longestCue&&words
      ?round(longestCue.words/words*100,1):null,
    emptyCues,emptyCuePct:cueCount?round(emptyCues/cueCount*100,1):null,
    spanSec,coveredSec,coveragePct,measuredWordsPerMinute:pace,
    uncoveredSec:spanSec!==null&&coveredSec!==null
      ?round(spanSec-coveredSec,2):null,
    spanMinutes:spanSec===null?null:round(spanSec/60,2),
    nonEmptyCues:cueCount-emptyCues,
    cuesPerMinute:spanSec>0?round(cueCount/(spanSec/60),1):null,
    charsPerCue:cueCount?round(characters/cueCount,1):null,
    charsPerWord:words?round(characters/words,2):null,
    inconsistentFacts,callerMismatch,nonNumberFacts,absurdFacts,
    readingMinutesEstimate:round(words/200,2),
    speakingMinutesEstimate:round(words/150,2),
    readability:ease===null&&grade===null?null
      :{readingEase:ease===null?null:round(ease,1),
        gradeLevel:grade===null?null:round(grade,1),band},
    verdict:!cueCount||!words?'Failed — no transcript words measured'
      :inconsistentFacts
        ?'Warning — inconsistent transcript facts'
      :emptyCues||pace===null||(coveragePct!==null&&coveragePct<50)
        ?'Warning — transcript measured, with gaps to review'
      :'Ready — transcript measured',reasons};
}
export function transcriptExports(rep,{fileName='',generatedAt=null}={}){
  const clean64=v=>{const t=strictLine49(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean64(fileName);
  const a=transcriptAnalysis(rep);
  return reportExports({title:'Finalora C08 — Transcript Report',
    tool:'Finalora C08 Transcript',fileName,
    generatedAt:clean64(generatedAt).slice(0,80)||null,analysis:a,
    csv:metricCsv([['cues',a.cueCount],['words',a.words],
      ['characters',a.characters],['sentences',a.sentences],
      ['avg_words_per_cue',a.avgWordsPerCue],
      ['words_per_sentence',a.wordsPerSentence],
      ['longest_cue',a.longestCue?.index??null],
      ['longest_cue_words',a.longestCue?.words??null],
      ['longest_cue_share_pct',a.longestCueSharePct],
      ['empty_cues',a.emptyCues],['empty_cue_pct',a.emptyCuePct],
      ['span_sec',a.spanSec],
      ['covered_sec',a.coveredSec],['coverage_pct',a.coveragePct],
      ['measured_words_per_minute',a.measuredWordsPerMinute],
      ['reading_minutes_estimate',a.readingMinutesEstimate],
      ['speaking_minutes_estimate',a.speakingMinutesEstimate],
      ['reading_ease_estimate',a.readability?.readingEase??null],
      ['grade_level_estimate',a.readability?.gradeLevel??null],
      ['readability_band_estimate',a.readability?.band??null],
      ['uncovered_sec',a.uncoveredSec],['span_minutes',a.spanMinutes],
      ['chars_per_word',a.charsPerWord],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['non_number_facts',a.nonNumberFacts],
      ['absurd_facts',a.absurdFacts],
      ['non_empty_cues',a.nonEmptyCues],
      ['cues_per_minute',a.cuesPerMinute],
      ['chars_per_cue',a.charsPerCue],
      ['verdict',a.verdict]]),
    lines:[`Cues: ${a.cueCount} · Words: ${a.words} · Coverage: ${a.coveragePct??'—'}% of ${a.spanSec??'—'}s`,
      `Measured pace: ${a.measuredWordsPerMinute??'—'} words/min over the cue span`,
      `Empty cues: ${a.emptyCues} (${a.emptyCuePct??'—'}%) · Longest cue: ${a.longestCue?`#${a.longestCue.index}, ${a.longestCue.words} word(s), ${a.longestCueSharePct??'—'}% of words`:'—'} · Words/sentence: ${a.wordsPerSentence??'—'}`],
    limitations:'Counts and timings only — this report contains no transcript or cue text. Pace is measured over the cue span; reading/speaking minutes and readability figures are labelled estimates (fixed rates / syllable heuristic), not measurements.'});
}

// Round 32 pass 31: cues-involved/share are derived from the pair
// rows (caller totals not trusted), counts are clamped to what can
// exist, impossible pairs (self/reversed/duplicate/out-of-range/
// zero-ms) and dropped rows downgrade an otherwise-Passed verdict.
// Round 40 pass 39 (C07): absurd cue counts (1e12 cues previously
// Passed) and overlap durations, fractional/negative caller counts,
// a non-list unresolved field and auto-trimmable + unresolved
// exceeding the pair count are inconsistent; clean-cue and
// overlap-second facts are derived and the stamp is single-line.
// Counts/timings only — cue text fields are never carried through.
// Round 55 pass 54 (C07): string counts/indices, unresolved reason
// text (caller text, dropped — index only), and caller pair/
// total/clean copies that disagree with the pair rows downgrade
// (previously Passed); name/stamp string-only bidi-free.
// Round 70 pass 65 (C07): caller reasons/flag and clean/share/
// second/density copies that disagree, a string coverage, pairs
// claimed for zero cues and a forged/bidi caller verdict/note
// downgrade (previously Passed; the handler's own verdict/note
// stay legitimate and are never exported); pair/unresolved
// lists bound at 200 with true counts in every export, and
// forged/bidi name/stamp drop whole. Cue text never exported.
export function overlapAnalysis(rep){
  if(!rep||typeof rep!=='object'||!Array.isArray(rep.overlaps))
    throw new Error('An overlap report is required.');
  const cueCount=countOf(rep.cueCount);
  const badCount=v=>{const n=numOrNull(v);
    return v!==undefined&&v!==null
      &&(typeof v!=='number'||n===null||n<0||n!==Math.floor(n));};
  const badText=v=>v!==undefined&&v!==null
    &&(typeof v!=='string'||v.length>500
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*(passed|verdict)\s*:/i.test(v));
  let inconsistent=(badCount(rep.cueCount)||cueCount>1_000_000
    ||rep.overlaps.length>100000
    ||(rep.unresolved!==undefined&&rep.unresolved!==null
      &&!Array.isArray(rep.unresolved))
    ||badCount(rep.invalidRanges)||badCount(rep.autoTrimmable)
    ||badCount(rep.cuesInvolved)
    ||(rep.coveragePct!==undefined&&rep.coveragePct!==null
      &&typeof rep.coveragePct!=='number')
    ||badText(rep.verdict)||badText(rep.note))?1:0;
  const overlaps=[];
  const pairKeys=new Set();
  for(const o of rep.overlaps){
    if([o?.a,o?.b,o?.overlapMs].some(v=>typeof v!=='number'))
      inconsistent++;
    const av=numOrNull(o?.a),bv=numOrNull(o?.b);
    if(av===null||bv===null){inconsistent++;continue;}
    const row={a:Math.floor(av),b:Math.floor(bv),
      overlapMs:countOf(o.overlapMs)};
    const msRaw=numOrNull(o.overlapMs);
    if(av!==row.a||bv!==row.b||row.a<1||row.b<=row.a
      ||(cueCount&&row.b>cueCount)||row.overlapMs<=0
      ||msRaw===null||msRaw!==row.overlapMs
      ||row.overlapMs>86400000)inconsistent++;
    const k=row.a+'/'+row.b;
    if(pairKeys.has(k))inconsistent++;pairKeys.add(k);
    overlaps.push(row);
  }
  const unresolvedSeen=new Set();const unresolved=[];
  for(const u of (Array.isArray(rep.unresolved)?rep.unresolved:[])){
    if(typeof u?.index!=='number')inconsistent++;
    const iv=numOrNull(u?.index);
    if(iv===null){inconsistent++;continue;}
    const index=Math.floor(iv);
    if(iv!==index||index<1||(cueCount&&index>cueCount)
      ||unresolvedSeen.has(index))inconsistent++;
    unresolvedSeen.add(index);
    unresolved.push({index});
  }
  const involved=new Set(overlaps.flatMap(o=>[o.a,o.b]));
  const cuesInvolved=involved.size;
  if(rep.cuesInvolved!==undefined&&rep.cuesInvolved!==null
    &&countOf(rep.cuesInvolved)!==cuesInvolved)inconsistent++;
  const invalidRaw=countOf(rep.invalidRanges);
  const autoRaw=countOf(rep.autoTrimmable);
  if(invalidRaw>cueCount||autoRaw>overlaps.length
    ||unresolved.length>overlaps.length
    ||autoRaw+unresolved.length>overlaps.length)inconsistent++;
  if(!cueCount&&(overlaps.length||unresolved.length
    ||invalidRaw||autoRaw))inconsistent++;
  const coverageRaw=numOrNull(rep.coveragePct);
  if(coverageRaw!==null&&(coverageRaw<0||coverageRaw>100))inconsistent++;
  const totalOverlapMs=overlaps.reduce((n,o)=>n+o.overlapMs,0);
  const maxOverlapMs=overlaps.length
    ?overlaps.reduce((m,o)=>Math.max(m,o.overlapMs),0):0;
  const disagree=(v,d,tol=0)=>v!==undefined&&v!==null
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=disagree(rep.overlapPairs,overlaps.length)
    ||disagree(rep.totalOverlapMs,totalOverlapMs)
    ||disagree(rep.maxOverlapMs,maxOverlapMs)
    ||disagree(rep.meanOverlapMs,overlaps.length
      ?round(totalOverlapMs/overlaps.length,1):0,0.11)
    ||disagree(rep.cleanCues,Math.max(0,cueCount-cuesInvolved))
    ||disagree(rep.unresolvedCount,unresolved.length)
    ||(rep.cuesInvolvedPct!==undefined&&rep.cuesInvolvedPct!==null
      &&!(cueCount===0&&rep.cuesInvolvedPct===0)
      &&disagree(rep.cuesInvolvedPct,
        cueCount?round(cuesInvolved/cueCount*100,1):0,0.11))
    ||['reasons','inconsistentFacts','callerMismatch',
      'inconsistentRows'].some(k=>k in rep)
    ||disagree(rep.cleanPct,cueCount
      ?round(Math.max(0,cueCount-cuesInvolved)/cueCount*100,1):null,0.11)
    ||disagree(rep.totalOverlapSec,round(totalOverlapMs/1000,3),0.0011)
    ||disagree(rep.maxOverlapSec,round(maxOverlapMs/1000,3),0.0011)
    ||disagree(rep.meanOverlapSec,overlaps.length
      ?round(totalOverlapMs/overlaps.length/1000,3):0,0.0011)
    ||disagree(rep.autoTrimmablePct,overlaps.length
      ?round(Math.min(autoRaw,overlaps.length)
        /overlaps.length*100,1):null,0.11)
    ||disagree(rep.unresolvedPct,overlaps.length
      ?round(unresolved.length/overlaps.length*100,1):null,0.11)
    ||disagree(rep.pairsPer100Cues,cueCount
      ?round(overlaps.length/cueCount*100,1):null,0.11)
    ||disagree(rep.overlapsTruncated,
      Math.max(0,overlaps.length-200),0)
    ||disagree(rep.unresolvedTruncated,
      Math.max(0,unresolved.length-200),0);
  if(callerMismatch)inconsistent++;
  const a={cueCount,overlapPairs:overlaps.length,
    cuesInvolved,
    cuesInvolvedPct:cueCount?round(cuesInvolved/cueCount*100,1):null,
    totalOverlapMs,
    meanOverlapMs:overlaps.length
      ?round(totalOverlapMs/overlaps.length,1):0,
    maxOverlapMs,callerMismatch,
    invalidRanges:Math.min(invalidRaw,cueCount),
    coveragePct:coverageRaw===null?null
      :round(Math.min(100,Math.max(0,coverageRaw)),1),
    autoTrimmable:Math.min(autoRaw,overlaps.length),
    cleanCues:Math.max(0,cueCount-cuesInvolved),
    cleanPct:cueCount
      ?round(Math.max(0,cueCount-cuesInvolved)/cueCount*100,1):null,
    totalOverlapSec:round(totalOverlapMs/1000,3),
    maxOverlapSec:round(maxOverlapMs/1000,3),
    autoTrimmablePct:overlaps.length
      ?round(Math.min(autoRaw,overlaps.length)
        /overlaps.length*100,1):null,
    unresolvedPct:overlaps.length
      ?round(unresolved.length/overlaps.length*100,1):null,
    meanOverlapSec:overlaps.length
      ?round(totalOverlapMs/overlaps.length/1000,3):0,
    pairsPer100Cues:cueCount
      ?round(overlaps.length/cueCount*100,1):null,
    overlapsShown:Math.min(overlaps.length,200),
    overlapsTruncated:Math.max(0,overlaps.length-200),
    unresolvedShown:Math.min(unresolved.length,200),
    unresolvedTruncated:Math.max(0,unresolved.length-200),
    inconsistentRows:inconsistent,
    inconsistentFacts:inconsistent>0,
    unresolvedCount:unresolved.length,
    overlaps:overlaps.slice(0,200),
    unresolved:unresolved.slice(0,200)};
  const reasons=[];
  if(!a.cueCount)reasons.push('No cues were measured.');
  if(a.invalidRanges)
    reasons.push(`${a.invalidRanges} cue(s) end at or before they start — fix ranges before trimming overlaps.`);
  if(overlaps.length)
    reasons.push(`${overlaps.length} overlapping pair(s) involving ${a.cuesInvolved} cue(s), ${a.totalOverlapMs} ms total (largest ${a.maxOverlapMs} ms; a cue overlapping two others counts in both).`);
  if(a.autoTrimmable)
    reasons.push(`${a.autoTrimmable} cue end(s) can be auto-trimmed (40 ms gap, 400 ms minimum); text and starts never change.`);
  if(unresolved.length)
    reasons.push(`${unresolved.length} overlap(s) cannot be auto-trimmed without making a cue too short — editorial decision needed.`);
  if(inconsistent)
    reasons.push(`${inconsistent} inconsistent report fact(s) (impossible/duplicate/dropped pair rows, out-of-range counts or a caller total that disagrees with the pair rows) — derived counts above win.`);
  if(a.cueCount&&!overlaps.length&&!a.invalidRanges&&!inconsistent){
    reasons.push(`${a.cueCount} cue(s) measured, no overlaps and all ranges valid.`);
    reasons.push(`Passed: every cue range is positive and no cue starts before the previous one ends (coverage ${a.coveragePct??'—'}%).`);
  }
  return {...a,verdict:!a.cueCount?'Failed — no cues to check'
    :a.invalidRanges?'Failed — invalid cue ranges'
    :unresolved.length?'Warning — overlaps need editorial decisions'
    :overlaps.length?'Warning — overlaps can be auto-trimmed'
    :inconsistent?'Warning — overlap report facts are inconsistent'
    :'Passed — no overlaps',reasons};
}
export function overlapExports(rep,{fileName='',generatedAt=null}={}){
  const clean65=v=>{if(typeof v!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(v)
      ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(v))return '';
    return v.replace(/[\r\n\t]+/g,' ').trim().slice(0,255);};
  fileName=clean65(fileName);
  const a=overlapAnalysis(rep);
  return reportExports({title:'Finalora C07 — Overlap Report',
    tool:'Finalora C07 Overlap Checker',fileName,
    generatedAt:clean65(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:toCsv(a.overlaps.map(o=>({cue:o.a,next_cue:o.b,
      overlap_ms:o.overlapMs,cue_count:a.cueCount,
      clean_cues:a.cleanCues,total_overlap_sec:a.totalOverlapSec,
      inconsistent_rows:a.inconsistentRows,verdict:a.verdict,
      overlap_pairs:a.overlapPairs,cues_involved:a.cuesInvolved,
      cues_involved_pct:a.cuesInvolvedPct??'',
      mean_overlap_ms:a.meanOverlapMs,
      max_overlap_ms:a.maxOverlapMs,
      auto_trimmable:a.autoTrimmable,
      unresolved_count:a.unresolvedCount,
      invalid_ranges:a.invalidRanges,
      coverage_pct:a.coveragePct??'',
      caller_mismatch:a.callerMismatch,
      clean_pct:a.cleanPct??'',max_overlap_sec:a.maxOverlapSec,
      mean_overlap_sec:a.meanOverlapSec,
      auto_trimmable_pct:a.autoTrimmablePct??'',
      unresolved_pct:a.unresolvedPct??'',
      pairs_per_100_cues:a.pairsPer100Cues??'',
      rows_shown:a.overlapsShown,
      rows_truncated:a.overlapsTruncated})),
      ['cue','next_cue','overlap_ms','cue_count','clean_cues',
       'total_overlap_sec','inconsistent_rows','verdict',
       'overlap_pairs','cues_involved','cues_involved_pct',
       'mean_overlap_ms','max_overlap_ms','auto_trimmable',
       'unresolved_count','invalid_ranges','coverage_pct',
       'caller_mismatch','clean_pct','max_overlap_sec',
       'mean_overlap_sec','auto_trimmable_pct','unresolved_pct',
       'pairs_per_100_cues','rows_shown','rows_truncated']),
    lines:[`Cues: ${a.cueCount} · Overlapping pairs: ${a.overlapPairs} involving ${a.cuesInvolved} cue(s) (${a.cuesInvolvedPct??'—'}%) · Clean cues: ${a.cleanCues} (${a.cleanPct??'—'}%) · Coverage: ${a.coveragePct??'—'}%`,
      `Overlap: ${a.totalOverlapMs} ms (${a.totalOverlapSec} s) total · ${a.meanOverlapMs} ms mean · ${a.maxOverlapMs} ms largest · ${a.pairsPer100Cues??'—'} pair(s) per 100 cues`,
      `Auto-trimmable: ${a.autoTrimmable} · Unresolved: ${a.unresolvedCount} · Invalid ranges: ${a.invalidRanges} · Inconsistent facts: ${a.inconsistentRows}`,
      ...(a.overlapsTruncated
        ?[`Pair list bounded: showing ${a.overlapsShown} of ${a.overlapPairs} pair(s); ${a.overlapsTruncated} not listed.`]:[])],
    mdLines:a.overlaps.length?['','| Cue | Next cue | Overlap (ms) |',
      '|---|---|---|',
      ...a.overlaps.map(o=>`| ${o.a} | ${o.b} | ${o.overlapMs} |`),
      ...(a.overlapsTruncated
        ?['',`Showing ${a.overlapsShown} of ${a.overlapPairs} pair(s); ${a.overlapsTruncated} not listed.`]:[])]:[],
    limitations:'Counts, cue numbers and timings only — never cue text. Total overlap sums overlapping pairs. Auto-trim only shortens end times; an empty overlap CSV (header only) means no overlaps were measured.'});
}
