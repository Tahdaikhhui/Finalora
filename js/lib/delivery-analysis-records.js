// Delivery Studio analysis, lazy group (Round 29): E09 source & licence register, E11 delivery checklist.
// Moved verbatim from analysis-delivery.js so tools/delivery.js can
// dynamically import only the group a tool needs, on file pick or
// tool open, instead of shipping every verdict/export builder with
// the studio. Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {round,strOrEmpty,mdSafe} from './analysis-shared.js';

// ---- E09 source register analysis + exports ----------------------------------
// Round 41 pass 40: fields single-line (a multi-line asset could
// forge a verdict line in txt/Markdown/attribution exports),
// future recorded dates and absurd register sizes downgrade a
// Passed verdict, passed-reason prefix, single-line stamp.
// Round 47 pass 46 (E09): control-char or non-string fields (a
// numeric attribution/date previously Passed), duplicate keys are
// NFC/whitespace-normalised, impossible calendar dates
// (2020-02-30) and pre-1970 recorded dates downgrade, and the
// incomplete-record reason is bounded instead of listing rows.
// Round 68 pass 63 (E09): bidi/forged-label/over-long fields
// are dropped whole and downgrade (previously Passed with
// SECRET/bidi exported raw), caller complete/missing/index/
// verdict copies that disagree downgrade, and returned rows
// plus the licence table are bounded with true counts
// (2,000 rows previously exported whole).
export function sourceRegisterAnalysis(entries){
  if(!Array.isArray(entries))throw new Error('Entries must be a list.');
  const caps={asset:255,origin:255,licence:255,attribution:500,
    recordedAt:80};
  const oneLine=(v,cap)=>{const t=strOrEmpty(v)
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,cap);};
  const fields=['asset','origin','licence','attribution','recordedAt'];
  let controlFieldRecords=0,nonStringFieldRecords=0,
    forgedFieldRecords=0,callerMismatch=false;
  const rows=entries.map((e,i)=>{
    if(fields.some(f=>typeof e?.[f]==='string'
        &&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
          .test(e[f])))controlFieldRecords++;
    if(fields.some(f=>e?.[f]!==undefined&&e?.[f]!==null
        &&typeof e[f]!=='string'))nonStringFieldRecords++;
    if(fields.some(f=>typeof e?.[f]==='string'
        &&(/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(e[f].trim())||e[f].trim().length>caps[f])))
      forgedFieldRecords++;
    const row={asset:oneLine(e?.asset,caps.asset),
      origin:oneLine(e?.origin,caps.origin),
      licence:oneLine(e?.licence,caps.licence),
      attribution:oneLine(e?.attribution,caps.attribution),
      recordedAt:oneLine(e?.recordedAt,caps.recordedAt)};
    row.missingFields=['asset','origin','licence'].filter(f=>!row[f]);
    row.complete=row.missingFields.length===0;
    row.index=i+1;
    if((e?.complete!==undefined&&e.complete!==row.complete)
      ||(e?.index!==undefined&&e.index!==row.index)
      ||(e?.missingFields!==undefined
        &&JSON.stringify(e.missingFields)
          !==JSON.stringify(row.missingFields))
      ||'verdict' in Object(e)||'reasons' in Object(e))
      callerMismatch=true;
    return row;
  });
  const keys=new Set();let duplicates=0;
  for(const r of rows){
    // Tuple key: a '|' join would collide distinct field splits.
    const k=JSON.stringify([r.asset,r.origin,r.licence]
      .map(v=>v.normalize('NFC').toLowerCase()
        .replace(/\s+/g,' ').trim()));
    if(keys.has(k))duplicates++;keys.add(k);
  }
  // Map + fromEntries: a licence literally named "__proto__" must be
  // counted as data, not swallowed by the prototype setter.
  const licenceCounts=new Map();
  for(const r of rows)if(r.licence)
    licenceCounts.set(r.licence,(licenceCounts.get(r.licence)||0)+1);
  const byLicence=Object.fromEntries(
    [...licenceCounts].slice(0,100));
  const byLicenceTruncated=licenceCounts.size>100;
  const badCalendar=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v);
    if(!m)return false;
    const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
    return d.getUTCFullYear()!==+m[1]||d.getUTCMonth()!==+m[2]-1
      ||d.getUTCDate()!==+m[3];};
  const dates=rows.filter(r=>!badCalendar(r.recordedAt))
    .map(r=>Date.parse(r.recordedAt)).filter(Number.isFinite);
  const invalidRecordedDates=rows.filter(r=>r.recordedAt
    &&(!Number.isFinite(Date.parse(r.recordedAt))
      ||badCalendar(r.recordedAt))).length;
  const ancientRecordedDates=dates
    .filter(d=>d<Date.UTC(1970,0,1)).length;
  const unrecordedDates=rows.filter(r=>!r.recordedAt).length;
  const futureRecordedDates=dates.filter(d=>d>Date.now()).length;
  const inconsistentFacts=rows.length>10000||futureRecordedDates>0
    ||controlFieldRecords>0||nonStringFieldRecords>0
    ||ancientRecordedDates>0||forgedFieldRecords>0
    ||callerMismatch;
  const assetKeys=rows.filter(r=>r.asset).map(r=>r.asset
    .normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim());
  const uniqueAssets=new Set(assetKeys).size;
  const duplicateAssets=assetKeys.length-uniqueAssets;
  const complete=rows.filter(r=>r.complete).length;
  const reasons=[];
  if(rows.length&&complete<rows.length){
    const inc=rows.filter(r=>!r.complete);
    reasons.push(`${inc.length} record(s) incomplete (asset + origin + licence required): `
      +inc.slice(0,10).map(r=>`#${r.index} missing ${r.missingFields.join('/')}`).join('; ')
      +(inc.length>10?`; and ${inc.length-10} more`:'')+'.');}
  if(duplicates)reasons.push(`${duplicates} duplicate record(s) (same asset/origin/licence).`);
  const noAttr=rows.filter(r=>r.complete&&!r.attribution).length;
  if(noAttr)reasons.push(`${noAttr} complete record(s) have no attribution text — fine only if the licence needs none.`);
  if(futureRecordedDates)reasons.push(`${futureRecordedDates} record(s) have a recorded date in the future — check the date before relying on the register.`);
  if(rows.length>10000)reasons.push('The register has implausibly many records; counts above are as supplied.');
  if(invalidRecordedDates)reasons.push(`${invalidRecordedDates} record(s) have an unreadable recorded date (or impossible calendar date) — the date range below ignores them.`);
  if(controlFieldRecords||nonStringFieldRecords)
    reasons.push(`${controlFieldRecords} record(s) had control characters, ${nonStringFieldRecords} non-string fields; cleaned values replace them.`);
  if(ancientRecordedDates)reasons.push(`${ancientRecordedDates} record(s) have a recorded date before 1970 — check the date before relying on the register.`);
  if(duplicateAssets)reasons.push(`${duplicateAssets} record(s) repeat an asset name (maybe another origin/licence).`);
  if(rows.length&&unrecordedDates)reasons.push(`${unrecordedDates} record(s) have no recorded date.`);
  if(!rows.length)reasons.push('The register is empty — nothing has been recorded or checked.');
  else if(complete===rows.length&&!duplicates&&!invalidRecordedDates
      &&!inconsistentFacts)
    reasons.push(`Passed: All ${rows.length} record(s) are complete (asset + origin + licence) with no duplicates; ${rows.filter(r=>r.attribution).length} carry attribution text. Completeness is about the record, not licence validity.`);
  return {rows:rows.slice(0,500),rowsTruncated:rows.length>500,
    suppliedCount:rows.length,forgedFieldRecords,callerMismatch,
    byLicenceTruncated,
    count:rows.length,complete,incomplete:rows.length-complete,
    completenessPct:rows.length?round(complete/rows.length*100):null,
    duplicates,byLicence,invalidRecordedDates,unrecordedDates,
    attributionReady:rows.filter(r=>r.attribution).length,
    attributionPct:rows.length
      ?round(rows.filter(r=>r.attribution).length/rows.length*100,1):null,
    licenceKinds:licenceCounts.size,futureRecordedDates,
    controlFieldRecords,nonStringFieldRecords,ancientRecordedDates,
    uniqueAssets,duplicateAssets,
    uniqueOrigins:new Set(rows.filter(r=>r.origin)
      .map(r=>r.origin.normalize('NFC').toLowerCase())).size,
    recordedSpanDays:dates.length>1
      ?round((Math.max(...dates)-Math.min(...dates))/86400000,1):null,
    inconsistentFacts,
    earliestRecorded:dates.length?new Date(Math.min(...dates)).toISOString():null,
    latestRecorded:dates.length?new Date(Math.max(...dates)).toISOString():null,
    verdict:!rows.length?'Not tested — register is empty'
      :complete===rows.length&&!duplicates&&!invalidRecordedDates
        &&!inconsistentFacts
        ?'Passed (register completeness checks)'
      :'Warning',reasons};
}

export function sourceRegisterExports(entries,{generatedAt=null}={}){
  const a=sourceRegisterAnalysis(entries);
  generatedAt=typeof generatedAt==='string'
    ?(()=>{const t=generatedAt
        .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
        .trim();
      return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(t)?null:t.slice(0,80)||null;})()
    :null;
  const limitations='Your own records only — a register entry is not proof of ownership or licence validity. Keep original licence documents too.';
  const attributionLines=a.rows.filter(r=>r.attribution)
    .map(r=>`${r.asset||'(unnamed asset)'} — ${r.attribution}`
      +(r.licence?` (${r.licence})`:'')+(r.origin?` · Source: ${r.origin}`:''));
  const facts=[`Records: ${a.count} (${a.complete} complete, ${a.completenessPct??'—'}%)`,
    `Attribution text ready: ${a.attributionReady} · Duplicates: ${a.duplicates}`,
    `Recorded: ${a.earliestRecorded?a.earliestRecorded.slice(0,10)+' to '+a.latestRecorded.slice(0,10):'not recorded'} (${a.unrecordedDates} without a date, ${a.invalidRecordedDates} unreadable)`,
    `Licence kinds: ${a.licenceKinds} · Unique assets: ${a.uniqueAssets} · Unique origins: ${a.uniqueOrigins} · Repeated asset names: ${a.duplicateAssets}`,
    ...(a.rowsTruncated?[`Row list bounded at 500 of ${a.suppliedCount} supplied record(s); counts above are for all records.`]:[])];
  const oneLine=v=>String(v??'')
    .replace(/[\u0000-\u001f\u007f]+/g,' ');
  return {analysis:a,
    attributionTxt:attributionLines.join('\n')+(attributionLines.length?'\n':''),
    // Round 25 pass 24: a real txt report (verdict/reasons/facts), not
    // only the attribution list; JSON/CSV now come from this builder in
    // the handler too, so every format carries the same verdict.
    txt:['Finalora E09 — Source & Licence Register',
      ...(generatedAt?[`Generated: ${generatedAt}`]:[]),...facts,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...a.rows.map(r=>`${r.index}. ${oneLine(r.asset)||'(unnamed asset)'} — ${oneLine(r.origin)||'origin not recorded'} · ${oneLine(r.licence)||'licence not recorded'}${r.complete?'':' (missing '+r.missingFields.join('/')+')'}`),
      '',limitations,''].join('\n'),
    csv:toCsv(a.rows.map(r=>({index:r.index,asset:r.asset,origin:r.origin,
      licence:r.licence,attribution:r.attribution,recorded_at:r.recordedAt,
      complete:r.complete,missing_fields:r.missingFields.join('/'),
      supplied_count:a.suppliedCount,rows_truncated:a.rowsTruncated,
      caller_mismatch:a.callerMismatch,
      forged_field_records:a.forgedFieldRecords,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['index','asset','origin','licence','attribution','recorded_at',
       'complete','missing_fields','supplied_count','rows_truncated',
       'caller_mismatch','forged_field_records','inconsistent_facts',
       'verdict']),
    markdown:['# Source & licence register','',
      ...facts.map(f=>`- ${mdSafe(f)}`),
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      ...a.rows.map(r=>`- **${mdSafe(r.asset)||'(unnamed)'}** — ${mdSafe(r.origin)||'origin not recorded'} · ${mdSafe(r.licence)||'licence not recorded'}${r.attribution?` · Attribution: ${mdSafe(r.attribution)}`:''}`),
      '','## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora E09 Source Register',generatedAt,
      count:a.count,complete:a.complete,incomplete:a.incomplete,
      completenessPct:a.completenessPct,duplicates:a.duplicates,
      attributionReady:a.attributionReady,
      earliestRecorded:a.earliestRecorded,latestRecorded:a.latestRecorded,
      invalidRecordedDates:a.invalidRecordedDates,
      unrecordedDates:a.unrecordedDates,
      attributionPct:a.attributionPct,licenceKinds:a.licenceKinds,
      futureRecordedDates:a.futureRecordedDates,
      recordedSpanDays:a.recordedSpanDays,
      controlFieldRecords:a.controlFieldRecords,
      nonStringFieldRecords:a.nonStringFieldRecords,
      ancientRecordedDates:a.ancientRecordedDates,
      uniqueAssets:a.uniqueAssets,duplicateAssets:a.duplicateAssets,
      uniqueOrigins:a.uniqueOrigins,suppliedCount:a.suppliedCount,
      rowsTruncated:a.rowsTruncated,callerMismatch:a.callerMismatch,
      forgedFieldRecords:a.forgedFieldRecords,
      byLicenceTruncated:a.byLicenceTruncated,
      inconsistentFacts:a.inconsistentFacts,
      verdict:a.verdict,reasons:a.reasons,
      byLicence:a.byLicence,entries:a.rows,limitations},null,2)};
}

// ---- E11 checklist analysis + exports -----------------------------------------
// Round 46 pass 45 (E11): control-char labels previously Passed and
// were exported raw; they are stripped, counted and downgrade.
// Title/stamp are string-only single-line; CSV carries the full
// derived counts, not only per-item state.
// Round 32 pass 31: labels/title single-line (no forged report
// lines), blank/non-boolean rows counted instead of silently
// dropped/coerced, duplicate detection is Unicode/whitespace
// aware, and duplicates downgrade an all-checked Passed.
// Round 51 pass 50 (E11): unchecked/duplicate/remaining label
// lists are bounded with true counts (2,000 unchecked previously
// made a 20k-char reason), non-string and forged "Passed:"/
// "Verdict:" labels are counted and downgrade an all-checked
// Passed; fuller derived counts in every export.
// Round 58 pass 57 (E11): caller total/done/remaining/percent/
// unique/duplicate/label-size copies that disagree and bidi
// labels (previously Passed, exported raw) downgrade; forged/
// bidi title and stamp stripped in exports.
// Round 70 pass 65 (E11): caller verdict/reasons/flag and
// label-issue/all-checked copies that disagree downgrade
// (previously Passed); forged/bidi/control labels drop whole
// to an "item N (label dropped)" placeholder (their text
// previously exported), forged/bidi title/stamp drop whole,
// and txt/Markdown item lists bound at 200 with true counts
// (CSV/JSON keep every item: they are the checklist record).
export function checklistAnalysis(items,caller={}){
  if(!Array.isArray(items))throw new Error('Items must be a list.');
  if(items.length>10000)
    throw new Error('Items list is implausibly large.');
  const oneLine=v=>String(v??'').replace(/[\r\n\t]+/g,' ')
    .replace(/\s+/g,' ').trim();
  let droppedBlank=0,nonBooleanDone=0,truncatedLabels=0,controlLabels=0,
    nonStringLabels=0,forgedLabels=0,bidiLabels=0;
  const rows=[];
  for(const i of items){
    if(i?.label!==undefined&&typeof i.label!=='string')nonStringLabels++;
    if(typeof i?.label==='string'
      &&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(i.label))controlLabels++;
    if(typeof i?.label==='string'
      &&/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(i.label))bidiLabels++;
    const raw=oneLine(typeof i?.label==='string'?i.label:'')
      .replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .replace(/\s+/g,' ').trim();
    if(!raw){droppedBlank++;continue;}
    if(raw.length>300)truncatedLabels++;
    const forged=typeof i?.label==='string'
      &&(/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(i.label)
        ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(i.label));
    if(forged)forgedLabels++;
    if(i?.done!==undefined&&typeof i.done!=='boolean')nonBooleanDone++;
    const labelBad=forged
      ||(typeof i?.label==='string'
        &&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/
          .test(i.label));
    rows.push({label:labelBad
        ?`item ${rows.length+1} (label dropped)`
        :raw.slice(0,300),
      done:i?.done===true});
  }
  const seen=new Set(),duplicateLabels=[],dupKeys=new Set();
  let duplicates=0;
  for(const r of rows){
    const k=r.label.normalize('NFC').toLowerCase();
    if(seen.has(k)){duplicates++;dupKeys.add(k);
      if(duplicateLabels.length<50
        &&!duplicateLabels.includes(r.label))duplicateLabels.push(r.label);}
    seen.add(k);}
  const duplicateLabelCount=dupKeys.size;
  const done=rows.filter(r=>r.done).length;
  const bounded=(list,cap)=>list.slice(0,cap).join('; ')
    +(list.length>cap?`; and ${list.length-cap} more`:'');
  const reasons=[...(duplicates?[`Duplicate checklist label(s): ${duplicates} (${bounded(duplicateLabels,10)}${duplicateLabelCount>duplicateLabels.length?`; ${duplicateLabelCount} distinct duplicated label(s) in total`:''}) — check they are not the same task twice.`]:[])];
  if(droppedBlank)
    reasons.push(`${droppedBlank} blank item(s) were dropped and are not attested by this checklist.`);
  if(nonBooleanDone)
    reasons.push(`${nonBooleanDone} item(s) had a non-boolean done value; only an explicit true counts as checked.`);
  if(truncatedLabels)
    reasons.push(`${truncatedLabels} label(s) exceeded 300 characters and are truncated in this report.`);
  if(controlLabels)
    reasons.push(`${controlLabels} label(s) contained control characters and were dropped whole in this report.`);
  if(nonStringLabels)
    reasons.push(`${nonStringLabels} item(s) had a non-string label and cannot be attested as written.`);
  if(forgedLabels)
    reasons.push(`${forgedLabels} label(s) start with a Passed:/Verdict: claim; a label is attestation text, not a measured verdict.`);
  if(bidiLabels)
    reasons.push(`${bidiLabels} label(s) contained bidirectional text controls and were dropped whole in this report.`);
  if(!rows.length)reasons.push('The checklist is empty — nothing has been attested.');
  else if(done===rows.length)
    reasons.push(`All ${rows.length} item(s) are checked — your own attestation, not a measured verification.`);
  else reasons.push(`${rows.length-done} of ${rows.length} item(s) still unchecked: ${bounded(rows.filter(r=>!r.done).map(r=>r.label),10)}.`);
  const totalChars=rows.reduce((n,r)=>n+r.label.length,0);
  const longestChars=rows.length
    ?Math.max(...rows.map(r=>r.label.length)):null;
  const shortestChars=rows.length
    ?Math.min(...rows.map(r=>r.label.length)):null;
  const allChecked=rows.length>0&&done===rows.length;
  const noneChecked=rows.length>0&&done===0;
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const c=caller&&typeof caller==='object'?caller:{};
  const callerMismatch=dis(c.total,rows.length,0)
    ||dis(c.done,done,0)||dis(c.remaining,rows.length-done,0)
    ||dis(c.pct,rows.length?round(done/rows.length*100):null,0.11)
    ||dis(c.remainingPct,rows.length
      ?round((rows.length-done)/rows.length*100):null,0.11)
    ||dis(c.uniqueLabels,seen.size,0)
    ||dis(c.duplicates,duplicates,0)
    ||dis(c.duplicateLabelCount,duplicateLabelCount,0)
    ||dis(c.droppedBlank,droppedBlank,0)
    ||dis(c.totalLabelChars,totalChars,0)
    ||dis(c.longestLabelChars,longestChars,0)
    ||dis(c.averageLabelChars,rows.length
      ?round(totalChars/rows.length,1):null,0.11)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in c)
    ||dis(c.nonBooleanDone,nonBooleanDone,0)
    ||dis(c.truncatedLabels,truncatedLabels,0)
    ||dis(c.controlLabels,controlLabels,0)
    ||dis(c.nonStringLabels,nonStringLabels,0)
    ||dis(c.forgedLabels,forgedLabels,0)
    ||dis(c.bidiLabels,bidiLabels,0)
    ||dis(c.shortestLabelChars,shortestChars,0)
    ||dis(c.txtMdItemsShown,Math.min(rows.length,200),0)
    ||dis(c.txtMdItemsTruncated,Math.max(0,rows.length-200),0)
    ||[['allChecked',allChecked],['noneChecked',noneChecked]]
      .some(([k,v])=>c[k]!==undefined&&c[k]!==null&&c[k]!==v);
  if(callerMismatch)
    reasons.push('Caller checklist count/percent copies disagreed with the derived rows; derived values above replace them.');
  // Pass 38: a truncated label previously still Passed (the report
  // did not carry the attested text); label-size facts are derived.
  const inconsistentFacts=!!(duplicates||droppedBlank||
    nonBooleanDone||truncatedLabels||controlLabels
    ||nonStringLabels||forgedLabels||bidiLabels||callerMismatch);
  const verdict=!rows.length?'Not tested — checklist is empty'
      :done<rows.length?`Warning — ${rows.length-done} item(s) still unchecked`
      :inconsistentFacts
        ?'Warning — every kept item is checked, but the list needs cleanup'
      :'Passed — every item checked';
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: ${done} unique item(s), none blank or duplicated, each explicitly checked.`);
  const remainingAll=rows.filter(r=>!r.done).map(r=>r.label);
  return {items:rows,total:rows.length,done,remaining:rows.length-done,
    remainingLabels:remainingAll.slice(0,100),
    remainingLabelsTruncated:remainingAll.length>100,
    pct:rows.length?round(done/rows.length*100):null,
    remainingPct:rows.length?round((rows.length-done)/rows.length*100):null,
    uniqueLabels:seen.size,duplicates,duplicateLabels,duplicateLabelCount,
    droppedBlank,nonBooleanDone,truncatedLabels,controlLabels,
    nonStringLabels,forgedLabels,bidiLabels,callerMismatch,
    totalLabelChars:totalChars,
    inconsistentFacts,
    longestLabelChars:longestChars,
    shortestLabelChars:shortestChars,
    allChecked,noneChecked,
    txtMdItemsShown:Math.min(rows.length,200),
    txtMdItemsTruncated:Math.max(0,rows.length-200),
    averageLabelChars:rows.length
      ?round(totalChars/rows.length,1):null,
    verdict,reasons};
}

export function checklistExports(items,{title='Delivery Checklist',
    generatedAt=null,...caller}={}){
  const a=checklistAnalysis(items,caller);
  const clean=v=>{if(typeof v!=='string'
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/
        .test(v)
      ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(v)
      ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(v))return '';
    return v.replace(/\s+/g,' ').trim().slice(0,300);};
  title=(clean(title)||'Delivery Checklist').slice(0,200);
  generatedAt=clean(generatedAt).slice(0,80)||null;
  const shown=a.items.slice(0,200);
  const truncNote=a.txtMdItemsTruncated
    ?`\nShowing ${a.txtMdItemsShown} of ${a.total} item(s); `
      +`${a.txtMdItemsTruncated} not listed here `
      +`(CSV/JSON carry every item).` :'';
  const limitations='Checklist state is your own record; ticking an item does not verify the underlying work. Run Publishing Passport checks for measured facts.';
  // Round 24 pass 23: txt/Markdown carry verdict + reasons +
  // limitations like the JSON (they were bare tick lists).
  return {analysis:a,
    txt:`${title}\n${generatedAt||''}\n\n`
      +shown.map(i=>`[${i.done?'x':' '}] ${i.label}`).join('\n')
      +truncNote
      +`\n\n${a.done}/${a.total} complete (${a.pct??0}%; ${a.remaining} remaining, ${a.uniqueLabels} unique, ${a.duplicates} duplicate, ${a.droppedBlank} blank dropped).\n`
      +`Verdict: ${a.verdict}\n`
      +a.reasons.map(r=>`- ${r}`).join('\n')
      +`\n\n${limitations}\n`,
    markdown:`# ${mdSafe(title)}\n\nGenerated ${generatedAt||'—'}\n\n`
      +shown.map(i=>`- [${i.done?'x':' '}] ${mdSafe(i.label)}`).join('\n')
      +truncNote
      +`\n\n${a.done}/${a.total} complete (${a.pct??0}%; ${a.remaining} remaining, ${a.uniqueLabels} unique, ${a.duplicates} duplicate, ${a.droppedBlank} blank dropped).\n\n`
      +`- Verdict: ${a.verdict}\n`
      +a.reasons.map(r=>`- ${mdSafe(r)}`).join('\n')
      +`\n\n## Limitations\n\n${limitations}\n`,
    csv:toCsv(a.items.map((i,idx)=>({index:idx+1,label:i.label,
      done:i.done,status:i.done?'checked':'unchecked',
      complete:a.done,total:a.total,pct:a.pct??'',
      remaining:a.remaining,unique_labels:a.uniqueLabels,
      duplicates:a.duplicates,dropped_blank:a.droppedBlank,
      non_boolean_done:a.nonBooleanDone,
      truncated_labels:a.truncatedLabels,
      control_labels:a.controlLabels,
      non_string_labels:a.nonStringLabels,
      forged_labels:a.forgedLabels,bidi_labels:a.bidiLabels,
      caller_mismatch:a.callerMismatch,
      duplicate_label_count:a.duplicateLabelCount,
      remaining_pct:a.remainingPct??'',
      longest_label_chars:a.longestLabelChars??'',
      average_label_chars:a.averageLabelChars??'',
      total_label_chars:a.totalLabelChars,
      shortest_label_chars:a.shortestLabelChars??'',
      all_checked:a.allChecked,none_checked:a.noneChecked,
      txt_md_items_shown:a.txtMdItemsShown,
      txt_md_items_truncated:a.txtMdItemsTruncated,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['index','label','done','status','complete','total','pct',
       'remaining','unique_labels','duplicates','dropped_blank',
       'non_boolean_done','truncated_labels','control_labels',
       'non_string_labels','forged_labels','bidi_labels',
      'caller_mismatch','duplicate_label_count',
       'remaining_pct','longest_label_chars','average_label_chars',
       'total_label_chars','shortest_label_chars','all_checked',
       'none_checked','txt_md_items_shown',
       'txt_md_items_truncated','inconsistent_facts','verdict']),
    json:JSON.stringify({tool:'Finalora E11 Delivery Checklist',generatedAt,
      title,complete:a.done,total:a.total,remaining:a.remainingLabels,
      remainingCount:a.remaining,pct:a.pct,remainingPct:a.remainingPct,
      uniqueLabels:a.uniqueLabels,duplicates:a.duplicates,
      duplicateLabels:a.duplicateLabels,droppedBlank:a.droppedBlank,
      nonBooleanDone:a.nonBooleanDone,truncatedLabels:a.truncatedLabels,
      controlLabels:a.controlLabels,
      nonStringLabels:a.nonStringLabels,forgedLabels:a.forgedLabels,
      bidiLabels:a.bidiLabels,callerMismatch:a.callerMismatch,
      duplicateLabelCount:a.duplicateLabelCount,
      remainingLabelsTruncated:a.remainingLabelsTruncated,
      totalLabelChars:a.totalLabelChars,
      shortestLabelChars:a.shortestLabelChars,
      allChecked:a.allChecked,noneChecked:a.noneChecked,
      txtMdItemsShown:a.txtMdItemsShown,
      txtMdItemsTruncated:a.txtMdItemsTruncated,
      inconsistentFacts:a.inconsistentFacts,
      longestLabelChars:a.longestLabelChars,
      averageLabelChars:a.averageLabelChars,
      verdict:a.verdict,reasons:a.reasons,checks:a.items,
      limitations},null,2)};
}
