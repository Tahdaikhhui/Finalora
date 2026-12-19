// Caption Studio analysis, lazy group (Round 30): C03 converter, C04 shift, C06 line length.
// Moved verbatim from analysis-caption.js so tools/caption.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
// Hostile caller facts normalised (counts clamped to the cue total,
// names/losses single-line); exports carry counts only — never cue text.
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const clampCount=(v,max)=>Math.min(max,Math.max(0,Math.floor(numOrNull(v)??0)));

// ---- C06 line-length report + exports ----------------------------------------
// long: measured rows from the UI [{index,longLines:[lengths],before,after,
// oversizeWords:[],hasTags}] so the rewrap itself is never recomputed here.
// Round 49 pass 48 (C06/C03): string counts previously Passed/
// Ready, a long-line index beyond the cue total, a rewrap result
// too few lines to hold the worst line, non-boolean hasTags and
// control-char loss notes downgrade; over-by totals and loss-note
// sizes derived. Counts only — cue/word text never exported.
const strictLine49=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
// Round 68 pass 63 (C06): caller clean/total/pct/worst-over/
// over-two/oversize/tagged/verdict copies and per-row worst/
// over-by copies that disagree downgrade (previously
// Passed); row and per-cue line lists bounded with true
// counts (2,000 rows previously exported whole); forged/
// bidi name/stamp dropped. Counts only, never cue text.
export function lineLengthReport({cueCount,maxLine,long=[],
    longLineCues:callerLong=null,cleanPct:callerCleanPct=null,
    worstLineChars:callerWorst=null,cleanCues:callerClean=null,
    totalLongLines:callerTotalLong=null,
    longLinePct:callerLongPct=null,
    worstOverByChars:callerWorstOver=null,
    overTwoLines:callerOverTwo=null,
    oversizeWordCues:callerOversize=null,
    taggedCues:callerTagged=null,...caller}={}){
  const limit=Math.floor(finite(maxLine,'maxLine'));
  if(limit<1)throw new Error('cueCount/maxLine are out of range.');
  if(!Array.isArray(long))throw new Error('long must be a list.');
  // Pass 38: absurd limit/count/lengths (1e9-char limit, 1e12 cues
  // previously Passed), fractional facts and silently dropped or
  // duplicated rows are inconsistent, never a clean Passed.
  let inconsistentFacts=typeof cueCount!=='number'
    ||typeof maxLine!=='number'
    ||limit>1000||Number(maxLine)!==limit||
    Number(cueCount)!==Math.floor(Number(cueCount))||
    Math.floor(Number(cueCount))>1000000;
  // Only genuinely over-limit lengths count; a row with none is not a
  // long-line cue, and measured rows prove at least that many cues.
  const seen=new Set(),rows=[];
  long.forEach((r,i)=>{
    const idxRaw=Math.floor(numOrNull(r?.index)??0);
    const index=idxRaw>=1?idxRaw:i+1;
    if(idxRaw<1||idxRaw>1000000||Number(r?.index)!==idxRaw
      ||typeof r?.index!=='number'
      ||(typeof cueCount==='number'&&idxRaw>cueCount)
      ||(r?.hasTags!==undefined&&typeof r.hasTags!=='boolean')
      ||[r?.before,r?.after].some(x=>x!==undefined&&x!==null
        &&(typeof x!=='number'||x!==Math.floor(x)||x<1||x>1000))
      ||(Array.isArray(r?.oversizeWords)&&r.oversizeWords.some(w=>
        typeof w!=='string'||w.length<=limit))
      ||(!Array.isArray(r?.oversizeWords)&&r?.oversizeWords!==undefined
        &&(typeof r.oversizeWords!=='number'
          ||r.oversizeWords!==Math.floor(r.oversizeWords)
          ||r.oversizeWords<0)))
      inconsistentFacts=true;
    if(seen.has(index)){inconsistentFacts=true;return;}seen.add(index);
    const rawLines=Array.isArray(r?.longLines)?r.longLines:[];
    if(rawLines.some(v=>typeof v!=='number'
      ||Number(v)!==Math.floor(Number(v))||
      Number(v)>100000))inconsistentFacts=true;
    const longLines=rawLines
      .map(v=>Math.floor(numOrNull(v)??0)).filter(v=>v>limit);
    if(!longLines.length){inconsistentFacts=true;return;}
    const whole=v=>{const n=Math.floor(numOrNull(v)??0);return n>=1?n:null;};
    if((r?.worstLineChars!==undefined&&r.worstLineChars!==null
        &&r.worstLineChars!==Math.max(...longLines))
      ||(r?.overByChars!==undefined&&r.overByChars!==null
        &&r.overByChars!==Math.max(...longLines)-limit)
      ||'verdict' in Object(r)||'text' in Object(r))
      inconsistentFacts=true;
    rows.push({index,longLines:longLines.slice(0,100),
      longLineCount:longLines.length,
      linesBefore:whole(r?.before),linesAfter:whole(r?.after),
      oversizeWords:Math.max(0,Array.isArray(r?.oversizeWords)
        ?r.oversizeWords.length:Math.floor(numOrNull(r?.oversizeWords)??0)),
      hasTags:r?.hasTags===true,
      worstLineChars:Math.max(...longLines),
      longLineCharsTotal:longLines.reduce((n,v)=>n+v,0),
      overByChars:Math.max(...longLines)-limit});
  });
  rows.sort((a,b)=>a.index-b.index);
  // Round 56 pass 55 (C06): a rewrap whose lines cannot hold the
  // measured long-line characters (or fewer lines than oversize
  // words, each left whole) and unbounded per-cue lists downgrade.
  if(rows.some(r=>(r.linesAfter!==null&&r.linesAfter>1000)||
    (r.linesAfter===1&&r.oversizeWords===0)||
    (r.linesAfter!==null&&r.oversizeWords===0
      &&r.linesAfter<Math.ceil(r.worstLineChars/limit))||
    (r.linesAfter!==null&&r.oversizeWords===0
      &&r.longLineCharsTotal>r.linesAfter*limit)||
    (r.linesAfter!==null&&r.linesAfter<r.oversizeWords)||
    r.longLineCount>1000||r.oversizeWords>1000||
    r.oversizeWords>r.worstLineChars))inconsistentFacts=true;
  const claimedTotal=Math.floor(finite(cueCount,'cueCount'));
  if(claimedTotal<rows.length)inconsistentFacts=true;
  const total=Math.max(claimedTotal,rows.length);
  if(total<0)throw new Error('cueCount/maxLine are out of range.');
  const worst=rows.reduce((m,r)=>Math.max(m,r.worstLineChars),0);
  const overTwo=rows.filter(r=>r.linesAfter>2).length;
  const oversize=rows.filter(r=>r.oversizeWords>0).length;
  const tagged=rows.filter(r=>r.hasTags).length;
  const callerMismatch=(callerLong!==null
      &&callerLong!==rows.length)
    ||(callerWorst!==null
      &&callerWorst!==(rows.length?worst:null))
    ||(callerCleanPct!==null&&total>0
      &&Math.abs(callerCleanPct-(total-rows.length)/total*100)>0.05);
  const dis63=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const totalLong63=rows.reduce((n,r)=>n+r.longLineCount,0);
  const callerMismatch63=dis63(callerClean,total-rows.length)
    ||dis63(callerTotalLong,totalLong63)
    ||dis63(callerLongPct,total?round(rows.length/total*100,1):0,0.11)
    ||dis63(callerWorstOver,rows.length?worst-limit:null)
    ||dis63(callerOverTwo,overTwo)
    ||dis63(callerOversize,oversize)
    ||dis63(callerTagged,tagged)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller);
  if(callerMismatch||callerMismatch63)inconsistentFacts=true;
  const reasons=[];
  if(rows.length)reasons.push(`${rows.length} of ${total} cue(s) have a line over ${limit} characters (worst ${worst}, ${worst-limit} over).`);
  if(overTwo)reasons.push(`${overTwo} cue(s) would need more than 2 lines at ${limit} chars — shorten those or raise the limit.`);
  if(oversize)reasons.push(`${oversize} cue(s) contain a single word longer than ${limit} chars, left whole on its own line.`);
  if(tagged)reasons.push(`${tagged} rewrapped cue(s) contain inline formatting tags (e.g. <i>), which the rewrap removes — check those cues after download.`);
  if(inconsistentFacts)reasons.push('A limit, count, index or line-length fact was fractional, absurd, duplicated or contradicted the measured rows, so no clean Passed verdict is given.');
  if(!total)reasons.push('No cues were measured, so no line lengths could be checked.');
  else if(!rows.length&&!inconsistentFacts)reasons.push(`Passed: all ${total} cue(s) have every line within ${limit} characters; no rewrap is needed.`);
  const totalLongLines=rows.reduce((n,r)=>n+r.longLineCount,0);
  return {cueCount:total,maxLine:limit,longLineCues:rows.length,
    inconsistentFacts,callerMismatch:callerMismatch||callerMismatch63,
    cleanCues:total-rows.length,
    cleanPct:total?round((total-rows.length)/total*100,1):null,
    totalLongLines,
    avgLongLineChars:totalLongLines?round(rows.reduce((n,r)=>
      n+r.longLineCharsTotal,0)/totalLongLines,1):null,
    worstCueIndex:rows.length?rows.reduce((m,r)=>
      r.worstLineChars>m.worstLineChars?r:m,rows[0]).index:null,
    longLinePct:total?round(rows.length/total*100,1):0,
    worstLineChars:rows.length?worst:null,
    worstOverByChars:rows.length?worst-limit:null,
    totalOverByChars:rows.reduce((n,r)=>n
      +r.longLineCharsTotal-r.longLineCount*limit,0),
    meanOverByChars:totalLongLines?round(rows.reduce((n,r)=>n
      +r.longLineCharsTotal-r.longLineCount*limit,0)
      /totalLongLines,1):null,
    longLinesPerLongCue:rows.length
      ?round(totalLongLines/rows.length,2):null,
    overTwoLines:overTwo,oversizeWordCues:oversize,taggedCues:tagged,
    suppliedLongRows:long.length,rowsTruncated:rows.length>500,
    rows:rows.slice(0,500),
    verdict:!total?'No cues to check':rows.length
      ?(overTwo||oversize?'Warning — rewrap alone cannot fix every cue'
        :'Warning — lines over the limit, rewrap fixes them')
      :inconsistentFacts?'Warning — inconsistent line-length facts'
      :'Passed — no lines over the limit',reasons};
}

export function lineLengthExports(input,{fileName='',generatedAt=null}={}){
  const clean63=v=>{const t=strictLine49(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean63(fileName);
  generatedAt=clean63(generatedAt).slice(0,80)||null;
  const a=lineLengthReport(input);
  const limitations='Line lengths count visible characters with inline tags stripped. Rewrap changes line breaks only — words, order and timing are untouched; reading speed (CPS) is checked in C01/C02, not here.';
  return {analysis:a,
    csv:toCsv(a.rows.map(r=>({cue:r.index,
      long_line_lengths:r.longLines.join(' '),
      lines_before:r.linesBefore??'',lines_after:r.linesAfter??'',
      oversize_words:r.oversizeWords,has_tags:r.hasTags,
      worst_line_chars:r.worstLineChars,over_by_chars:r.overByChars,
      limit_chars:a.maxLine,cue_count:a.cueCount,
      long_line_pct:a.longLinePct,verdict:a.verdict,
      clean_cues:a.cleanCues,total_long_lines:a.totalLongLines,
      inconsistent_facts:a.inconsistentFacts,
      caller_mismatch:a.callerMismatch,
      worst_over_by_chars:a.worstOverByChars??'',
      clean_pct:a.cleanPct??'',long_line_count:r.longLineCount,
      supplied_long_rows:a.suppliedLongRows,
      rows_truncated:a.rowsTruncated,
      total_over_by_chars:a.totalOverByChars})),
      ['cue','long_line_lengths','lines_before','lines_after','oversize_words','has_tags',
       'worst_line_chars','over_by_chars','limit_chars','cue_count',
       'long_line_pct','verdict','clean_cues','total_long_lines',
       'inconsistent_facts','caller_mismatch',
       'worst_over_by_chars','clean_pct','long_line_count',
       'supplied_long_rows','rows_truncated',
       'total_over_by_chars']),
    json:JSON.stringify({tool:'Finalora C06 Line Length Checker',fileName,
      generatedAt,...a,limitations},null,2),
    markdown:['# Finalora C06 — Line Length Report','',
      `- File: ${mdSafe(fileName)}`,`- Generated: ${generatedAt||'—'}`,
      `- Limit: ${a.maxLine} chars · Long-line cues: ${a.longLineCues} of ${a.cueCount} (${a.longLinePct}%)`,
      `- Worst line: ${a.worstLineChars??'—'} chars · Over 2 lines after rewrap: ${a.overTwoLines} · Oversize-word cues: ${a.oversizeWordCues} · Tagged cues: ${a.taggedCues}`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      '## Limitations','',limitations,''].join('\n'),
    txt:['Finalora C06 — Line Length Report',
      ...(fileName?[`File: ${fileName}`]:[]),
      `Limit: ${a.maxLine} chars · Long-line cues: ${a.longLineCues} of ${a.cueCount} (${a.longLinePct}%)`,
      `Worst line: ${a.worstLineChars??'—'} chars · Over 2 lines after rewrap: ${a.overTwoLines} · Oversize-word cues: ${a.oversizeWordCues} · Tagged cues: ${a.taggedCues}`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      limitations,'Counts, cue numbers and line lengths only — never cue text. A header-only CSV means no long-line cues were measured.',''].join('\n')};
}

// ---- C03 conversion report analysis + exports ------------------------------
// Round 44 pass 43: non-number counts (string counts previously
// Ready), a non-boolean sameFormat flag, and caller loss notes that
// forge Passed:/Verdict: lines are inconsistent/neutralised; loss
// shares derived. Counts only — cue text never exported.
// Round 67 pass 62 (C03): caller verdict/percent/count copies
// downgrade (previously Ready); forged/control/over-long loss
// notes are dropped whole instead of neutralised with their
// payload kept, forged name/stamp dropped. Counts only out.
// Input mirrors convertCues' measured plan plus source structural
// errors; cue text is deliberately not included in the report exports.
export function conversionReportAnalysis({from,to,stripTags=false,
    cueCount=0,losses=[],taggedCues=0,settingsDropped=0,idsDropped=0,
    invalidRanges=0,sameFormat=null,structuralErrors=0,
    lossCount:callerLossCount=null,affectedPct:callerAffected=null,
    droppedCategoryTotal:callerDropped=null,...caller}={}){
  // Round 38 pass 37: formats are case-normalised ('SRT' previously
  // threw); fractional/absurd cue and error counts, a caller
  // same-format flag contradicting the formats, non-boolean
  // stripTags, a non-list losses value and settings/ids claimed
  // dropped into VTT (which carries both) are inconsistent facts.
  const badFormat=[from,to].some(x=>typeof x!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(x));
  from=strictLine49(from).toLowerCase();
  to=strictLine49(to).toLowerCase();
  if(!['srt','vtt'].includes(from)||!['srt','vtt'].includes(to))
    throw new Error('Formats must be srt or vtt.');
  const countRaw=finite(cueCount,'cueCount');
  const count=Math.min(100000,Math.floor(countRaw));
  if(count<0)throw new Error('cueCount cannot be negative.');
  // Losses are structural notes, single-lined and de-duplicated; counts
  // cannot exceed the cues measured; same-format is derived, not trusted.
  const lossBad=Array.isArray(losses)&&losses.some(v=>
    typeof v==='string'&&(v.length>240
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)));
  const forgedLossNotes=Array.isArray(losses)?losses.filter(v=>
    typeof v==='string'&&(/^\s*-?\s*(passed|verdict)\s*:/i.test(v)
      ||v.length>240
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)))
    .length:0;
  const suppliedLossCount=Array.isArray(losses)?losses.length:0;
  const lossList=[...new Set((Array.isArray(losses)?losses.slice(0,200):[])
    .filter(v=>typeof v==='string'&&v.length<=240
      &&!/^\s*-?\s*(passed|verdict)\s*:/i.test(v)
      &&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v))
    .map(v=>strictLine49(v).slice(0,240).replace(/^-+\s*/,''))
    .filter(Boolean))].slice(0,50);
  const errRaw=numOrNull(structuralErrors);
  const errors=Math.min(100000,
    Math.max(0,Math.floor(errRaw??0)));
  const same=from===to;
  let inconsistent=badFormat||lossBad||forgedLossNotes>0
    ||countRaw!==Math.floor(countRaw)||countRaw>100000
    ||[cueCount,taggedCues,settingsDropped,idsDropped,invalidRanges,
      structuralErrors].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number')
    ||(sameFormat!==null&&sameFormat!==undefined
      &&typeof sameFormat!=='boolean')
    ||(Array.isArray(losses)&&losses.some(v=>typeof v!=='string'))
    ||(errRaw!==null&&(errRaw<0||errRaw!==Math.floor(errRaw)
      ||errRaw>100000))
    ||(sameFormat!==null&&sameFormat!==undefined
      &&(sameFormat===true)!==same)
    ||(stripTags!==true&&stripTags!==false)
    ||!Array.isArray(losses)
    ||(to!=='srt'&&(numOrNull(settingsDropped)>0
      ||numOrNull(idsDropped)>0))
    // Round 56 pass 55 (C03): SRT carries no settings/ids to drop,
    // and silently truncated loss-note lists (over 50 kept) are
    // inconsistent rather than quietly shortened.
    ||(from==='srt'&&(numOrNull(settingsDropped)>0
      ||numOrNull(idsDropped)>0))
    ||(Array.isArray(losses)&&losses.length>50);
  // Round 31 pass 30: dropped/invalid counts are losses even when the
  // caller forgot the loss note (they previously passed as Ready);
  // counts above the cue total are impossible and flagged, not just
  // clamped; derived category sum + affected-cue upper bound added.
  const raw={taggedCues,settingsDropped,idsDropped,invalidRanges};
  const clamped=Object.fromEntries(Object.entries(raw)
    .map(([k,v])=>[k,clampCount(v,count)]));
  const impossible=Object.entries(raw).filter(([,v])=>{
    const n=numOrNull(v);return n===null||n<0
      ||n!==Math.floor(n)||Math.floor(n)>count;})
    .map(([k])=>k);
  if(impossible.length)inconsistent=true;
  const droppedTotal=clamped.settingsDropped+clamped.idsDropped
    +clamped.invalidRanges;
  const reasons=[...lossList];
  if(clamped.settingsDropped&&!lossList.length)
    reasons.push(`${clamped.settingsDropped} cue(s) lose WebVTT settings that SRT cannot carry.`);
  if(clamped.idsDropped&&!lossList.length)
    reasons.push(`${clamped.idsDropped} cue identifier(s) are dropped — SRT numbering replaces them.`);
  if(clamped.invalidRanges)
    reasons.push(`${clamped.invalidRanges} cue(s) have invalid timing ranges and need repair (C10) before they can convert cleanly.`);
  if(stripTags===true&&clamped.taggedCues)
    reasons.push(`Tags are stripped from ${clamped.taggedCues} tagged cue(s) by request — formatting, not text, is removed.`);
  if(impossible.length)
    reasons.push(`Caller count(s) (${impossible.join(', ')}) were fractional, negative or exceeded the ${count} cue(s) measured and were clamped — the plan facts are inconsistent.`);
  else if(inconsistent)
    reasons.push('Some conversion facts are inconsistent (fractional/absurd counts or caller flags contradicting the formats); counts above are derived/capped, not caller copies.');
  if(errors)reasons.push(`${errors} structural error(s) in the source — unreadable blocks are not converted.`);
  if(same)reasons.push(`Source is already ${from.toUpperCase()} — this re-serialises it (normalising numbering/timestamps) rather than converting.`);
  const affectedPre=Math.min(count,clamped.taggedCues+droppedTotal);
  const pct62=(k,num)=>caller[k]!==undefined
    &&(typeof caller[k]!=='number'||!count
      ||Math.abs(caller[k]-round(num/count*100,1))>0.11);
  const num62=(k,d,tol=0)=>caller[k]!==undefined
    &&(d===null||typeof caller[k]!=='number'
      ||Math.abs(caller[k]-d)>tol);
  const callerMismatch=(callerLossCount!==null
      &&callerLossCount!==lossList.length)
    ||(callerDropped!==null&&callerDropped!==droppedTotal)
    ||(callerAffected!==null&&count>0
      &&Math.abs(callerAffected-affectedPre/count*100)>0.05)
    ||['verdict','reasons','inconsistentFacts','callerMismatch',
      'countsInconsistent'].some(k=>k in caller)
    ||pct62('taggedPct',clamped.taggedCues)
    ||pct62('settingsDroppedPct',clamped.settingsDropped)
    ||pct62('idsDroppedPct',clamped.idsDropped)
    ||pct62('invalidPct',clamped.invalidRanges)
    ||num62('lossNoteChars',
      lossList.reduce((n,v)=>n+v.length,0))
    ||num62('longestLossNoteChars',lossList.length
      ?Math.max(...lossList.map(v=>v.length)):0)
    ||num62('structuralErrorsPer100Cues',
      count?round(errors/count*100,1):null,0.11)
    ||num62('affectedCueUpperBound',affectedPre)
    ||num62('unaffectedCueLowerBound',count-affectedPre)
    ||num62('suppliedLossCount',suppliedLossCount)
    ||num62('forgedLossNotes',forgedLossNotes);
  if(callerMismatch&&!inconsistent){inconsistent=true;
    reasons.push('Caller loss/affected/dropped copies disagreed with the derived counts; derived values win.');}
  else if(callerMismatch)inconsistent=true;
  const verdict=!count?'Failed — no readable cues to convert'
      :reasons.length?'Warning — conversion carries losses or source errors'
      :'Ready — timing, text and structure all carry over';
  if(!reasons.length&&count)
    reasons.push(`Passed: ${count} cue(s) convert ${from.toUpperCase()} to ${to.toUpperCase()} with no losses, no dropped settings/ids and no structural errors.`);
  const affected=Math.min(count,clamped.taggedCues+droppedTotal);
  return {from,to,stripTags:stripTags===true,cueCount:count,
    losses:lossList,lossCount:lossList.length,...clamped,
    taggedPct:count?round(clamped.taggedCues/count*100,1):null,
    settingsDroppedPct:count?round(clamped.settingsDropped/count*100,1):null,
    idsDroppedPct:count?round(clamped.idsDropped/count*100,1):null,
    affectedPct:count?round(affected/count*100,1):null,
    invalidPct:count?round(clamped.invalidRanges/count*100,1):null,
    droppedCategoryTotal:droppedTotal,
    lossNoteChars:lossList.reduce((n,v)=>n+v.length,0),
    longestLossNoteChars:lossList.length
      ?Math.max(...lossList.map(v=>v.length)):0,
    structuralErrorsPer100Cues:count
      ?round(errors/count*100,1):null,
    lossCategoriesPresent:[clamped.taggedCues&&stripTags===true,
      clamped.settingsDropped,clamped.idsDropped,
      clamped.invalidRanges,errors].filter(Boolean).length,
    affectedCueUpperBound:affected,
    unaffectedCueLowerBound:count-affected,
    countsInconsistent:inconsistent,inconsistentFacts:inconsistent,
    callerMismatch,suppliedLossCount,forgedLossNotes,
    droppedLossNotes:Math.max(0,suppliedLossCount-lossList.length),
    sameFormat:same,structuralErrors:errors,verdict,reasons};
}

export function conversionReportExports(input,{fileName='',
    generatedAt=null}={}){
  const clean62=v=>{const t=strictLine49(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean62(fileName);
  const a=conversionReportAnalysis(input);
  const rows=[['file',fileName],['from',a.from],['to',a.to],
    ['cue_count',a.cueCount],['strip_tags',a.stripTags],
    ['tagged_cues',a.taggedCues],['settings_dropped',a.settingsDropped],
    ['ids_dropped',a.idsDropped],['invalid_ranges',a.invalidRanges],
    ['tagged_pct',a.taggedPct],['invalid_pct',a.invalidPct],
    ['settings_dropped_pct',a.settingsDroppedPct],
    ['ids_dropped_pct',a.idsDroppedPct],['affected_pct',a.affectedPct],
    ['dropped_category_total',a.droppedCategoryTotal],
    ['affected_cue_upper_bound',a.affectedCueUpperBound],
    ['unaffected_cue_lower_bound',a.unaffectedCueLowerBound],
    ['counts_inconsistent',a.countsInconsistent],
    ['inconsistent_facts',a.inconsistentFacts],
    ['loss_count',a.lossCount],
    ['loss_note_chars',a.lossNoteChars],
    ['longest_loss_note_chars',a.longestLossNoteChars],
    ['structural_errors_per_100_cues',
      a.structuralErrorsPer100Cues],
    ['loss_categories_present',a.lossCategoriesPresent],
    ['caller_mismatch',a.callerMismatch],
    ['supplied_loss_count',a.suppliedLossCount],
    ['forged_loss_notes',a.forgedLossNotes],
    ['dropped_loss_notes',a.droppedLossNotes],
    ['same_format',a.sameFormat],
    ['structural_errors',a.structuralErrors],['verdict',a.verdict]];
  return reportExports({title:'Finalora C03 — Subtitle Conversion Plan',
    tool:'Finalora C03 Subtitle Converter plan',fileName,
    generatedAt:clean62(generatedAt).slice(0,80)||null,
    analysis:a,csv:metricCsv(rows),
    lines:[`${a.from.toUpperCase()} → ${a.to.toUpperCase()} · ${a.cueCount} cue(s)`,
      `Losses: ${a.lossCount} · Tagged cues: ${a.taggedCues} (${a.taggedPct??'—'}%) · Settings dropped: ${a.settingsDropped} · Ids dropped: ${a.idsDropped} · Invalid ranges: ${a.invalidRanges} · Structural errors: ${a.structuralErrors}`],
    limitations:'Timing and text are preserved; only the listed structural items change. NOTE/STYLE/REGION blocks are not carried into SRT. This report contains counts only, not cue text.'});
}

// ---- Round 20 pass 19: C04 shift report ----------------------------------
// Round 44 pass 43: fractional offset/first/last milliseconds
// (previously Ready, silently rounded) are inconsistent; clamped
// share, head and span minutes derived. Counts only exported.
// Round 48 pass 47 (C04): an absurd cue density (10,000 cues in
// a 1s span previously Ready), clamped cues whose first kept
// cue does not start at 0, and non-string/control format or
// stamp downgrade; cues-per-minute derived. Cue text (any
// caller text field) is never read or exported.
// Round 42 pass 41: caller dropped must equal derived total-kept (an
// under-report no longer hides losses), non-number facts and a zero
// span across multiple kept cues are inconsistent; counts only exported.
// Counts mirror shiftPlan exactly; cue text is never exported.
// Round 37 pass 36: fractional/absurd counts, caller dropped/clamped/
// overlap counts beyond what can exist, drops/clamps claimed for a
// non-negative shift, inverted/absurd first-last times and unknown
// formats are inconsistent facts that downgrade a Ready verdict.
// Round 53 pass 52 (C04): caller kept/dropped share, span and
// cues-per-minute copies that disagree with the derived counts,
// and a lone kept cue spanning under 100 ms, downgrade (previously
// Ready); bidi name/stamp stripped. Counts only — cue text (any
// caller text field) is never read or exported.
// Round 66 pass 61 (C04): caller second/percent/span copies, a
// first cue landing before the positive offset that moved it
// (impossible without a clamp) and bidi format downgrade
// (previously Ready); forged name/stamp labels dropped. Counts
// only — cue text is never exported.
export function shiftAnalysis({offsetMs,cueCount,kept,dropped=null,
    clampedToZero=0,firstStartMs=null,lastEndMs=null,overlapsAfter=0,
    format='',keptPct:callerKeptPct=null,
    droppedPct:callerDroppedPct=null,spanSec:callerSpanSec=null,
    cuesPerMinute:callerCpm=null,...caller}={}){
  const off=finite(offsetMs,'offsetMs');
  const totalRaw=finite(cueCount,'cueCount'),keptRaw=finite(kept,'kept');
  const total=Math.floor(totalRaw),keptN=Math.floor(keptRaw);
  let inconsistent=totalRaw!==total||keptRaw!==keptN||total>100000
    ||Math.abs(off)>604800000||off!==Math.round(off)
    ||[offsetMs,cueCount,kept,dropped,clampedToZero,firstStartMs,
      lastEndMs,overlapsAfter,callerKeptPct,callerDroppedPct,
      callerSpanSec,callerCpm].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number');
  if(total<0||keptN<0||keptN>total)
    throw new Error('kept must be between 0 and cueCount.');
  // Dropped is derived (total - kept): a caller total cannot hide
  // lost cues. Clamped/overlap counts are capped by what can exist.
  const drop=total-keptN;
  const clamped=clampCount(clampedToZero,keptN);
  const overlaps=clampCount(overlapsAfter,Math.max(0,keptN-1));
  const badCount=(v,cap)=>{const n=numOrNull(v);
    return n!==null&&(n<0||n!==Math.floor(n)||n>cap);};
  if(badCount(dropped,total)
    ||(numOrNull(dropped)!==null&&numOrNull(dropped)!==drop)
    ||badCount(clampedToZero,keptN)
    ||badCount(overlapsAfter,Math.max(0,keptN-1))
    ||(drop>0||clamped>0)&&off>=0)inconsistent=true;
  const firstRaw=numOrNull(firstStartMs),lastRaw=numOrNull(lastEndMs);
  const badTime=v=>v!==null&&(v<0||v>604800000);
  if((firstRaw!==null&&firstRaw!==Math.round(firstRaw))
    ||(lastRaw!==null&&lastRaw!==Math.round(lastRaw)))inconsistent=true;
  if(badTime(firstRaw)||badTime(lastRaw)
    ||firstRaw!==null&&lastRaw!==null&&lastRaw<firstRaw
    ||!keptN&&(firstRaw!==null||lastRaw!==null)
    ||keptN>1&&firstRaw!==null&&firstRaw===lastRaw)inconsistent=true;
  const first=firstRaw!==null&&!badTime(firstRaw)?Math.round(firstRaw):null;
  const last=lastRaw!==null&&!badTime(lastRaw)?Math.round(lastRaw):null;
  const fmt=(typeof format==='string'?format:'')
    .replace(/[\u0000-\u001f\u007f]+/g,' ').trim().toLowerCase();
  if(fmt&&!['srt','vtt'].includes(fmt))inconsistent=true;
  if(format!==''&&format!==null&&format!==undefined
    &&(typeof format!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(format)))
    inconsistent=true;
  // Density/clamp geometry: kept cues need a plausible span,
  // clamped cues start at 0 by construction, and a negative
  // shift that lands the first cue at 0 must claim a clamp/drop.
  if(keptN>1&&first!==null&&last!==null
    &&last-first<keptN*100)inconsistent=true;
  if(clamped>0&&first!==null&&first!==0)inconsistent=true;
  if(keptN===1&&first!==null&&last!==null&&last-first<100)
    inconsistent=true;
  if(off>0&&first!==null&&first<off&&!clamped)inconsistent=true;
  const nearPct=(v,derived)=>numOrNull(v)===null
    ||Math.abs(numOrNull(v)-derived)<=0.1;
  const spanDerived=first!==null&&last!==null&&last>=first
    ?(last-first)/1000:null;
  const cpmDerived=keptN&&first!==null&&last!==null&&last>first
    ?keptN/((last-first)/60000):null;
  const callerMismatch=!nearPct(callerKeptPct,
      total?keptN/total*100:0)
    ||!nearPct(callerDroppedPct,total?drop/total*100:0)
    ||(numOrNull(callerSpanSec)!==null
      &&(spanDerived===null
        ||Math.abs(numOrNull(callerSpanSec)-spanDerived)>0.01))
    ||(numOrNull(callerCpm)!==null
      &&(cpmDerived===null
        ||Math.abs(numOrNull(callerCpm)-cpmDerived)>0.01));
  const callerMismatch61=['verdict','reasons','inconsistentFacts',
      'callerMismatch','callerDroppedDisagrees','callerDropped']
      .some(k=>k in caller)
    ||[['offsetSec',round(off/1000,3)],
      ['clampedPct',keptN?round(clamped/keptN*100,1):0],
      ['overlapsPct',keptN>1?round(overlaps/(keptN-1)*100,1):0],
      ['headSec',first===null?null:round(first/1000,3)],
      ['spanMinutes',spanDerived===null?null
        :round(spanDerived/60,3)],
      ['offsetMinutes',round(off/60000,3)],
      ['averageCueSpanSec',keptN&&spanDerived!==null
        ?round(spanDerived/keptN,3):null],
      ['firstStartSec',first===null?null:round(first/1000,3)],
      ['lastEndSec',last===null?null:round(last/1000,3)]]
      .some(([k,d])=>caller[k]!==undefined
        &&(typeof caller[k]!=='number'||d===null
          ||Math.abs(caller[k]-d)>0.011));
  if(callerMismatch||callerMismatch61)inconsistent=true;
  const reasons=[];
  if(off===0)reasons.push('Offset is zero — the download re-serialises the file unchanged in timing.');
  else reasons.push(`Every cue moves ${off>0?'+':''}${off} ms; durations and gaps are unchanged.`);
  if(drop)reasons.push(`${drop} cue(s) end at or before 0 ms after the shift and are dropped from the download.`);
  if(clamped)reasons.push(`${clamped} cue(s) start before 0 ms and are clamped to start at 0, shortening them.`);
  if(overlaps)reasons.push(`${overlaps} overlapping cue pair(s) remain after the shift (a uniform shift cannot create or fix overlaps).`);
  if(first!==null&&first>10000)reasons.push(`First cue now starts at ${round(first/1000,2)}s — check that long uncaptioned head is intended.`);
  if(inconsistent)reasons.push('Some shift facts are inconsistent (fractional, absurd, or impossible for this offset); counts above are derived/capped, not caller copies.');
  if(keptN&&!drop&&!clamped&&!overlaps&&!inconsistent)
    reasons.push(`Passed: all ${total} cue(s) survive the shift with none clamped to zero and no overlaps remaining.`);
  return {offsetMs:off,offsetSec:round(off/1000,3),
    format:['srt','vtt'].includes(fmt)?fmt:'',cueCount:total,
    kept:keptN,dropped:drop,clampedToZero:clamped,
    keptPct:total?round(keptN/total*100,1):0,
    droppedPct:total?round(drop/total*100,1):0,inconsistentFacts:inconsistent,
    firstStartMs:first,lastEndMs:last,
    spanSec:first!==null&&last!==null&&last>=first
      ?round((last-first)/1000,2):null,
    overlapsAfter:overlaps,callerDropped:numOrNull(dropped),
    clampedPct:keptN?round(clamped/keptN*100,1):0,
    overlapsPct:keptN>1?round(overlaps/(keptN-1)*100,1):0,
    headSec:first!==null?round(first/1000,3):null,
    spanMinutes:first!==null&&last!==null&&last>=first
      ?round((last-first)/60000,3):null,
    offsetMinutes:round(off/60000,3),
    averageCueSpanSec:keptN&&first!==null&&last!==null&&last>=first
      ?round((last-first)/keptN/1000,3):null,
    cuesPerMinute:keptN&&first!==null&&last!==null&&last>first
      ?round(keptN/((last-first)/60000),2):null,
    callerDroppedDisagrees:numOrNull(dropped)!==null
      &&numOrNull(dropped)!==drop,
    callerMismatch:callerMismatch||callerMismatch61,
    firstStartSec:first===null?null:round(first/1000,3),
    lastEndSec:last===null?null:round(last/1000,3),
    verdict:!total?'Failed — no cues to shift'
      :!keptN?'Failed — every cue is shifted before zero'
      :drop?'Warning — cues are dropped by this shift'
      :clamped?'Warning — cues are clamped to zero'
      :overlaps?'Warning — overlaps remain after the shift'
      :inconsistent?'Warning — inconsistent shift facts'
      :off===0?'Ready — zero offset, timing unchanged'
      :'Ready — shift keeps every cue',reasons};
}
export function shiftExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>{const t=(typeof v==='string'?v:'')
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(t)
      ?'':t;};
  fileName=clean(fileName).slice(0,255);
  const a=shiftAnalysis(input);
  return reportExports({title:'Finalora C04 — Subtitle Shift Plan',
    tool:'Finalora C04 Shift',fileName,
    generatedAt:clean(generatedAt).slice(0,64)||null,analysis:a,
    csv:metricCsv([['offset_ms',a.offsetMs],['offset_sec',a.offsetSec],
      ['format',a.format],
      ['cue_count',a.cueCount],['kept',a.kept],['dropped',a.dropped],
      ['clamped_to_zero',a.clampedToZero],['kept_pct',a.keptPct],
      ['dropped_pct',a.droppedPct],
      ['first_start_ms',a.firstStartMs],['last_end_ms',a.lastEndMs],
      ['span_sec',a.spanSec],['overlaps_after',a.overlapsAfter],
      ['caller_dropped',a.callerDropped],
      ['average_cue_span_sec',a.averageCueSpanSec],
      ['clamped_pct',a.clampedPct],['overlaps_pct',a.overlapsPct],
      ['head_sec',a.headSec],['span_minutes',a.spanMinutes],
      ['offset_minutes',a.offsetMinutes],
      ['cues_per_minute',a.cuesPerMinute],
      ['caller_dropped_disagrees',a.callerDroppedDisagrees],
      ['caller_mismatch',a.callerMismatch],
      ['first_start_sec',a.firstStartSec],
      ['last_end_sec',a.lastEndSec],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Offset: ${a.offsetMs>0?'+':''}${a.offsetMs} ms · Kept: ${a.kept} of ${a.cueCount} cue(s) (${a.keptPct}%)`,
      `First cue: ${a.firstStartMs??'unknown'} ms · Last end: ${a.lastEndMs??'unknown'} ms · Span: ${a.spanSec??'unknown'}s`],
    limitations:'A uniform shift moves every cue by the same amount; it cannot fix drift that grows over time, and sync against the actual video is not measured here. This report contains counts only, not cue text.'});
}
