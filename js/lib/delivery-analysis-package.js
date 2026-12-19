// Delivery Studio analysis, lazy group (Round 29): E01 rename plan, E08 ZIP package plan.
// Moved verbatim from analysis-delivery.js so tools/delivery.js can
// dynamically import only the group a tool needs, on file pick or
// tool open, instead of shipping every verdict/export builder with
// the studio. Measured facts only, Node-testable, no browser globals.
import {toCsv,sanitizeFilename} from './text.js';
import {sanitizeZipPath,finite,round,WINDOWS_RESERVED,STORED_EXTS,mdSafe} from './analysis-shared.js';

// Round 42 pass 41 (E01): duplicate/source keys are NFC-normalised
// (composed vs decomposed spellings collide on real filesystems),
// non-string rows and control characters in either name are
// inconsistent facts, and '.'/'..' new names warn as path segments.
// Round 36 pass 35 (E01): names single-line in every warning/export
// (a newline in a name cannot forge report lines), duplicate keys
// ignore the trailing dots/spaces Windows strips, duplicate source
// names and case-only changes derived, passed-reason on Ready.
// Round 72 pass 67 (E01): caller verdict/reasons/flag and
// derived count/share/list/warning copies that disagree and a
// source name carrying a path separator downgrade (previously
// Ready, caller copies ignored entirely); forged/bidi/control
// names and stamp drop whole in warnings, reasons and exports
// (SECRET previously exported); rows bounded, true counts.
// Round 50 pass 49 (E01): empty source names, hidden dotfile new
// names and over-255-byte source names warn/downgrade (previously
// Ready); duplicate reasons bounded; names/stamp string-only,
// control-free in every export.
const oneLine36=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim():'';
const badName67=v=>typeof v!=='string'
  ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
    .test(v);
const shownName67=(v,n=80)=>badName67(v)?'(unnamed)'
  :oneLine36(v).slice(0,n);
export function renamePlanWarnings(names){
  if(!Array.isArray(names))throw new Error('Names must be a list.');
  if(names.length>100000)
    throw new Error('Names list is implausibly large.');
  const warnings=[];let unchanged=0;
  const encoder=new TextEncoder();
  for(const row of names){
    const to=String(row?.to??''),shown=shownName67(to);
    const from=String(row?.from??'');
    if(from===to)unchanged++;
    if(!from.trim())
      warnings.push(`A row with no current name would become "${shown}" — check the plan rows are the files you meant.`);
    else if(encoder.encode(from).length>255)
      warnings.push(`Current name "${shownName67(from,40)}…" is over 255 bytes; most filesystems will reject it.`);
    if(/^\.[^.]/.test(to.trim()))
      warnings.push(`"${shown}" starts with a dot, so it will be hidden on Unix-like systems.`);
    if(!to.trim())warnings.push(`"${shownName67(row?.from)}" would become an empty name.`);
    else{
      if(/[<>:"/\\|?*\u0000-\u001f]/.test(to))
        warnings.push(`"${shown}" contains characters Windows forbids in filenames (< > : " / \\ | ? *).`);
      if(to.trim()==='.'||to.trim()==='..')
        warnings.push(`"${shown}" is a path segment, not a filename.`);
      if(WINDOWS_RESERVED.test(to.trim()))
        warnings.push(`"${shown}" is a reserved Windows device name.`);
      if(/[.\s]$/.test(to))
        warnings.push(`"${shown}" ends with a dot or space, which Windows strips — the saved name will differ.`);
      if(encoder.encode(to).length>255)
        warnings.push(`"${shown.slice(0,40)}…" is over 255 bytes; most filesystems will reject it.`);
    }
  }
  return {warnings,unchanged,changed:names.length-unchanged};
}

export function renamePlanExports(names,{generatedAt=null,...rest}={}){
  if(!Array.isArray(names))throw new Error('Names must be a list.');
  const allRows=names.map(r=>({
    from:badName67(r?.from)?'':oneLine36(r.from).slice(0,300),
    to:badName67(r?.to)?'':oneLine36(r.to).slice(0,300)}));
  const rows=allRows.slice(0,1000);
  generatedAt=badName67(generatedAt)?null
    :oneLine36(generatedAt).slice(0,80)||null;
  const a=renamePlanAnalysis(names,rest);
  const limitations='Plan only — browsers cannot rename files in place; the ZIP download carries the new names. Portability checks cover Windows-forbidden characters, reserved device names, trailing dots/spaces and the 255-byte limit; other filesystems may differ.';
  const keyCounts=new Map();
  for(const r of allRows){if(!r.to.trim())continue;
    const k=r.to.normalize('NFC').replace(/[. ]+$/,'').toLowerCase();
    keyCounts.set(k,(keyCounts.get(k)||0)+1);}
  const dupKeys=new Set([...keyCounts].filter(([,n])=>n>1)
    .map(([k])=>k));
  const extOf=n=>{const d=n.lastIndexOf('.');
    return d>0?n.slice(d+1).toLowerCase():'';};
  return {analysis:a,csv:toCsv(rows.map(r=>({from:r.from,to:r.to,
      changed:r.from!==r.to,
      extension_changed:!!r.to&&extOf(r.from)!==extOf(r.to),
      duplicate_new_name:dupKeys.has(
        r.to.normalize('NFC').replace(/[. ]+$/,'').toLowerCase()),
      count:a.count,changed_count:a.changed,
      warning_count:a.warningCount,longest_bytes:a.longestBytes,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      empty_source_names:a.emptySourceNames,
      hidden_names:a.hiddenNames,
      overlong_source_names:a.overlongSourceNames,
      bidi_names:a.bidiNames,forged_names:a.forgedNames,
      overlong_names:a.overlongNames,
      name_issue_count:a.nameIssueCount,
      duplicate_count:a.duplicateCount,
      changed_pct:a.changedPct,caller_mismatch:a.callerMismatch,
      rows_shown:a.rowsShown,rows_truncated:a.rowsTruncatedCount,
      rows_truncated_flag:a.rowsTruncated,
      unchanged_count:a.unchanged,
      duplicate_source_count:a.duplicateSourceCount,
      case_only_changes:a.caseOnlyChanges,
      empty_names:a.emptyNames,ext_changed:a.extChanged,
      longest_from_bytes:a.longestFromBytes,
      non_string_rows:a.nonStringRows,
      control_char_names:a.controlCharNames,
      path_source_names:a.pathSourceNames})),
    ['from','to','changed','extension_changed','duplicate_new_name',
     'count','changed_count','warning_count','longest_bytes',
     'inconsistent_facts','verdict','empty_source_names',
     'hidden_names','overlong_source_names','bidi_names',
     'forged_names','overlong_names','name_issue_count',
     'duplicate_count','changed_pct','caller_mismatch',
     'rows_shown','rows_truncated','rows_truncated_flag',
     'unchanged_count','duplicate_source_count',
     'case_only_changes','empty_names','ext_changed',
     'longest_from_bytes','non_string_rows','control_char_names',
     'path_source_names']),
    txt:rows.map(r=>`${r.from} -> ${r.to}`).join('\n')
      +(rows.length?'\n':'')
      +(a.rowsTruncatedCount
        ?`… (${a.rowsTruncatedCount} more row(s) truncated)\n`:''),
    markdown:['# Finalora E01 — Rename Plan','',
      `- Generated: ${generatedAt||'—'}`,
      `- Files: ${a.count} · Changed: ${a.changed} · Unchanged: ${a.unchanged} · Longest new name: ${a.longestBytes} bytes`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      '| Current name | New name |','|---|---|',
      ...rows.slice(0,100).map(r=>`| ${mdSafe(r.from)} | ${mdSafe(r.to)} |`),
      ...(a.count>100?[`| … (${a.count-100} more file(s)) | |`]:[]),'',
      '## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora E01 Batch Rename plan',count:rows.length,
      generatedAt,changed:a.changed,unchanged:a.unchanged,
      duplicates:a.duplicates,duplicateCount:a.duplicateCount,
      duplicateSourceNames:a.duplicateSourceNames,
      caseOnlyChanges:a.caseOnlyChanges,warningCount:a.warningCount,
      emptyNames:a.emptyNames,extChanged:a.extChanged,
      longestBytes:a.longestBytes,longestFromBytes:a.longestFromBytes,
      nonStringRows:a.nonStringRows,controlCharNames:a.controlCharNames,
      emptySourceNames:a.emptySourceNames,hiddenNames:a.hiddenNames,
      overlongSourceNames:a.overlongSourceNames,
      bidiNames:a.bidiNames,forgedNames:a.forgedNames,
      overlongNames:a.overlongNames,nameIssueCount:a.nameIssueCount,
      duplicateSourceCount:a.duplicateSourceCount,
      changedPct:a.changedPct,callerMismatch:a.callerMismatch,
      rowsShown:a.rowsShown,rowsTruncatedCount:a.rowsTruncatedCount,
      rowsTruncated:a.rowsTruncated,
      duplicatesShown:a.duplicatesShown,
      duplicatesTruncatedCount:a.duplicatesTruncatedCount,
      duplicateSourceShown:a.duplicateSourceShown,
      duplicateSourceTruncatedCount:
        a.duplicateSourceTruncatedCount,
      warningsShown:a.warningsShown,
      warningsTruncatedCount:a.warningsTruncatedCount,
      pathSourceNames:a.pathSourceNames,
      inconsistentFacts:a.inconsistentFacts,
      verdict:a.verdict,reasons:a.reasons,
      files:rows,limitations},null,2)};
}

export function zipPackagePlan(files,{folder='delivery',
    maxTotalBytes=2048*1024*1024}={}){ // Round 39: matches E01/E08 2 GiB guard
  if(!Array.isArray(files))throw new Error('Files must be a list.');
  if(files.length>100000)
    throw new Error('Files list is implausibly large.');
  maxTotalBytes=finite(maxTotalBytes,'maxTotalBytes');
  if(maxTotalBytes<=0)
    throw new Error('maxTotalBytes must be positive.');
  const dir=sanitizeZipPath(String(folder||'delivery').trim()||'delivery');
  const seen=new Set();let renamed=0,totalBytes=0;
  const entries=files.map((f,i)=>{
    const size=Math.floor(Math.max(0,
      finite(f?.size??0,`files[${i}].size`)));
    totalBytes+=size;
    const base=`${dir}/${sanitizeFilename(String(f?.name??'file'),'file')}`;
    let entryName=base;
    if(seen.has(entryName.toLowerCase())){
      renamed++;
      const dot=base.lastIndexOf('.'),slash=base.lastIndexOf('/');
      const stem=dot>slash?base.slice(0,dot):base,ext=dot>slash?base.slice(dot):'';
      let n=2;
      while(seen.has(`${stem}-${n}${ext}`.toLowerCase()))n++;
      entryName=`${stem}-${n}${ext}`;
    }
    seen.add(entryName.toLowerCase());
    const ext=(String(f?.name??'').match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'';
    const rawName=typeof f?.name==='string'?f.name:'';
    const nameBad70=/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(rawName)
      ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(rawName)
      ||rawName.length>300;
    return {name:nameBad70?''
        :rawName.replace(/[\r\n]+/g,' ').trim(),
      entryName,sizeBytes:size,
      renamed:entryName!==base,likelyStored:STORED_EXTS.has(ext)};
  });
  for(const e of entries)
    e.sharePct=totalBytes>0?round(e.sizeBytes/totalBytes*100,1):0;
  const empty=entries.filter(e=>e.sizeBytes===0);
  const storedBytes=entries.filter(e=>e.likelyStored)
    .reduce((s,e)=>s+e.sizeBytes,0);
  const warnings=[
    ...(totalBytes>maxTotalBytes
      ?[`Total ${totalBytes} bytes exceeds the ${maxTotalBytes}-byte local ZIP guard — package in smaller batches.`]:[]),
    ...(renamed?[`Duplicate/sanitised names: ${renamed} entr${renamed===1?'y':'ies'} will be numbered (-2, -3…) inside the ZIP.`]:[]),
    ...(empty.length?[`Empty (0-byte) file(s): ${empty.slice(0,5).map(e=>e.name||e.entryName).join(', ')}${empty.length>5?` and ${empty.length-5} more`:''}.`]:[]),
    ...(totalBytes>0&&storedBytes/totalBytes>0.9
      ?['Over 90% of the package is already-compressed media/documents — expect little deflate saving; entries that would not shrink are stored as-is.']:[]),
  ];
  return {folder:dir,entries,count:entries.length,totalBytes,renamed,
    emptyCount:empty.length,likelyStoredBytes:storedBytes,
    overGuard:totalBytes>maxTotalBytes,maxTotalBytes,warnings};
}

// Round 24 pass 23: E08 was warnings-only with JSON/CSV/Markdown plan
// exports and no txt. Verdict/reasons derive from the same measured
// plan facts (count, bytes, guard, renames, empties, stored share).
// Round 48 pass 47 (E08): non-number sizes, non-boolean
// renamed/likelyStored flags, control-char/non-string names,
// an absurd guard (over the 2 GiB local limit) or entry size,
// and caller sharePct/likelyStored lies downgrade; the empty-
// file warning names at most 5 files (count, not a 34k-char
// list); stamp string-only single-line.
// Round 33 pass 32: E08 analysis+exports were the thinnest delivery
// tool and trusted the caller plan entirely — warnings:[] hid empty/
// over-guard entries, totals/shares/stored flags were caller copies,
// and multi-line entry names forged report lines. Every fact and
// warning is now re-derived from the entries; caller totals that
// disagree flag inconsistency and downgrade Ready.
const numOrNullSafe=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
// Round 59 pass 58 (E08): caller stored/total/guard/count copies
// that disagree, bidi/forged/over-long entry names and traversal
// or drive-absolute entry paths downgrade (previously Ready);
// names stripped of bidi/forged labels, duplicate-name list and
// export entry rows bounded with true counts, forged stamp
// stripped in exports.
// Round 75 pass 70 (E08): caller verdict/reasons/warnings/flag/
// largest/duplicate-list copies that disagree and a reserved
// or path-bearing entry name downgrade (previously Ready);
// forged/bidi/control folder/entry/name/stamp drop whole and
// arbitrary caller plan fields are no longer spread into the
// analysis/exports (SECRET previously exported).
export function zipPackageAnalysis(plan){
  if(!plan||typeof plan!=='object'||!Array.isArray(plan.entries))
    throw new Error('A ZIP package plan is required.');
  if(plan.entries.length>100000)
    throw new Error('Plan entries list is implausibly large.');
  const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
  let invalidEntries=0;
  const segBad70=v=>typeof v!=='string'||v.length>300
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v);
  const cleanName=(v,segFallback='file')=>
    typeof v!=='string'||v===''?''
    :v.split('/').map(seg=>segBad70(seg)?segFallback
      :seg.replace(/[\r\n]+/g,' ').trim()).join('/');
  const nameBad=v=>typeof v==='string'
    &&(segBad70(v)
      ||v.split('/').some(seg=>segBad70(seg)
        ||WINDOWS_RESERVED.test(seg.trim())));
  const pathBad=v=>typeof v==='string'
    &&(/(^|\/)\.\.(\/|$)/.test(v.replace(/\\/g,'/'))
      ||/^[a-zA-Z]:[\\/]/.test(v)||v.startsWith('/'));
  const entries=plan.entries.map(e=>{
    const raw=Number(e?.sizeBytes);
    if(!Number.isFinite(raw)||raw<0||!Number.isInteger(raw)
      ||typeof e?.sizeBytes!=='number'||raw>8589934592
      ||(e?.renamed!==undefined&&typeof e.renamed!=='boolean')
      ||[e?.name,e?.entryName].some(v=>v!==undefined
        &&(typeof v!=='string'
          ||/[\u0000-\u001f\u007f]/.test(v)||nameBad(v)))
      ||pathBad(e?.entryName)||pathBad(e?.name)
      ||(typeof e?.name==='string'&&/[\\/]/.test(e.name)))
      invalidEntries++;
    const entryName=cleanName(e?.entryName).slice(0,300)||'file';
    const ext=(entryName.match(/\.([^.]+)$/)||[])[1]?.toLowerCase()||'';
    const stored=STORED_EXTS.has(ext);
    if(e?.likelyStored!==undefined
      &&(typeof e.likelyStored!=='boolean'
        ||e.likelyStored!==stored))invalidEntries++;
    return {name:cleanName(e?.name,'').slice(0,300),entryName,
      sizeBytes:Number.isFinite(raw)?Math.floor(Math.max(0,raw)):0,
      renamed:e?.renamed===true,likelyStored:stored,
      callerSharePct:numOrNullSafe(e?.sharePct)};});
  const count=entries.length,
    totalBytes=entries.reduce((s,e)=>s+e.sizeBytes,0),
    renamed=entries.filter(e=>e.renamed).length,
    empty=entries.filter(e=>e.sizeBytes===0),
    storedBytes=entries.filter(e=>e.likelyStored)
      .reduce((s,e)=>s+e.sizeBytes,0),
    folder=typeof plan.folder==='string'&&nameBad(plan.folder)
      ?'delivery'
      :sanitizeZipPath(oneLine(plan.folder)||'delivery');
  for(const e of entries){
    e.sharePct=totalBytes>0?round(e.sizeBytes/totalBytes*100,1):0;
    if(e.callerSharePct!==null
      &&Math.abs(e.callerSharePct-e.sharePct)>0.1)invalidEntries++;
    delete e.callerSharePct;}
  const seen=new Map(),duplicateEntryNames=[];
  for(const e of entries){
    const key=e.entryName.toLowerCase();
    if(seen.has(key)&&!duplicateEntryNames.includes(key))
      duplicateEntryNames.push(key);
    seen.set(key,true);}
  let maxTotalBytes=Number(plan.maxTotalBytes),guardInvalid=false;
  if(!Number.isFinite(maxTotalBytes)||maxTotalBytes<=0
    ||typeof plan.maxTotalBytes!=='number'
    ||maxTotalBytes>2048*1024*1024){
    if(maxTotalBytes>2048*1024*1024)guardInvalid=true;
    else{maxTotalBytes=2048*1024*1024;guardInvalid=true;}}
  const overGuard=totalBytes>maxTotalBytes;
  const warnings=[
    ...(overGuard
      ?[`Total ${totalBytes} bytes exceeds the ${maxTotalBytes}-byte local ZIP guard — package in smaller batches.`]:[]),
    ...(renamed?[`Duplicate/sanitised names: ${renamed} entr${renamed===1?'y':'ies'} will be numbered (-2, -3…) inside the ZIP.`]:[]),
    ...(empty.length?[`Empty (0-byte) file(s): ${empty.slice(0,5).map(e=>e.name||e.entryName).join(', ')}${empty.length>5?` and ${empty.length-5} more`:''}.`]:[]),
    ...(duplicateEntryNames.length
      ?[`Duplicate entry name(s) inside the ZIP: ${duplicateEntryNames.slice(0,5).join(', ')}${duplicateEntryNames.length>5?`, and ${duplicateEntryNames.length-5} more`:''} — entries would collide on extraction.`]:[]),
    ...(totalBytes>0&&storedBytes/totalBytes>0.9
      ?['Over 90% of the package is already-compressed media/documents — expect little deflate saving; entries that would not shrink are stored as-is.']:[]),
  ];
  const mismatch=(v,derived)=>v!==undefined&&v!==null&&v!==derived;
  const nearMis=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=mismatch(plan.count,count)
    ||mismatch(plan.totalBytes,totalBytes)
    ||mismatch(plan.renamed,renamed)
    ||mismatch(plan.emptyCount,empty.length)
    ||mismatch(plan.likelyStoredBytes,storedBytes)
    ||mismatch(plan.overGuard,overGuard)
    ||nearMis(plan.storedPct,totalBytes>0
      ?round(storedBytes/totalBytes*100,1):0,0.11)
    ||nearMis(plan.totalMiB,round(totalBytes/1048576,3),0.0011)
    ||nearMis(plan.totalGiB,round(totalBytes/1073741824,3),0.0011)
    ||nearMis(plan.guardUsedPct,
      round(totalBytes/maxTotalBytes*100,1),0.11)
    ||mismatch(plan.guardHeadroomBytes,maxTotalBytes-totalBytes)
    ||mismatch(plan.storedCount,
      entries.filter(e=>e.likelyStored).length)
    ||mismatch(plan.compressibleBytes,totalBytes-storedBytes)
    ||nearMis(plan.averageEntryBytes,
      count?Math.round(totalBytes/count):null,0)
    ||nearMis(plan.emptyPct,count
      ?round(empty.length/count*100,1):null,0.11)
    ||(plan.duplicateEntryNames!==undefined
      &&plan.duplicateEntryNames!==null
      &&(!Array.isArray(plan.duplicateEntryNames)
        ||plan.duplicateEntryNames.length
          !==Math.min(50,duplicateEntryNames.length)
        ||plan.duplicateEntryNames.some((x,i)=>
          x!==duplicateEntryNames[i])))
    ||mismatch(plan.duplicateEntryNameCount,
      duplicateEntryNames.length)
    ||mismatch(plan.duplicateEntryNamesTruncated,
      duplicateEntryNames.length>50)
    ||mismatch(plan.invalidEntries,invalidEntries)
    ||(plan.warnings!==undefined&&plan.warnings!==null
      &&(!Array.isArray(plan.warnings)
        ||plan.warnings.length!==warnings.length
        ||plan.warnings.some((x,i)=>x!==warnings[i])));
  let inconsistent=guardInvalid||invalidEntries>0||callerMismatch||
    (plan.folder!==undefined&&oneLine(plan.folder)!==folder);
  const storedPct=totalBytes>0?round(storedBytes/totalBytes*100,1):0;
  const largest=entries.reduce((m,e)=>
    !m||e.sizeBytes>m.sizeBytes?e:m,null);
  const reasons=[...warnings];
  if(inconsistent)
    reasons.push('Some supplied plan facts contradicted the entries (totals, guard, folder or entry sizes); derived values above replace the caller copies.');
  if(!count)reasons.push('No files are in the package plan.');
  else if(!warnings.length&&!inconsistent)
    reasons.push(`Passed: ${count} file(s), ${totalBytes} bytes into ${folder}/ — within the ${maxTotalBytes}-byte local ZIP guard, no renames or empty files.`);
  if(count&&storedPct<=90)
    reasons.push(`${storedPct}% of the package looks already-compressed (stored as-is); the rest may deflate — the real saving is measured only after packaging.`);
  let verdict=!count?'Failed — nothing to package'
      :overGuard?'Failed — over the local ZIP guard'
      :(warnings.length||inconsistent)
        ?'Warning — packageable, with the notes below'
      :'Ready — package plan is sound';
  const largestEntry=largest?{entryName:largest.entryName,
    sizeBytes:largest.sizeBytes,sharePct:largest.sharePct}:null;
  const copyMismatch70=(plan.verdict!==undefined
      &&plan.verdict!==null&&plan.verdict!==verdict)
    ||(plan.reasons!==undefined&&plan.reasons!==null
      &&(!Array.isArray(plan.reasons)
        ||plan.reasons.length!==reasons.length
        ||plan.reasons.some((x,i)=>x!==reasons[i])))
    ||mismatch(plan.inconsistentFacts,inconsistent)
    ||mismatch(plan.callerMismatch,callerMismatch)
    ||(plan.largestEntry!==undefined&&plan.largestEntry!==null
      &&(!largestEntry||typeof plan.largestEntry!=='object'
        ||plan.largestEntry.entryName!==largestEntry.entryName
        ||plan.largestEntry.sizeBytes!==largestEntry.sizeBytes
        ||nearMis(plan.largestEntry.sharePct,
          largestEntry.sharePct,0.11)));
  if(copyMismatch70){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag/largest-entry copies disagreed with the entries; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — packageable, with the notes below';}
  return {folder,entries,count,totalBytes,renamed,
    emptyCount:empty.length,likelyStoredBytes:storedBytes,
    overGuard,maxTotalBytes,warnings,storedPct,
    totalMiB:round(totalBytes/1048576,3),
    averageEntryBytes:count?Math.round(totalBytes/count):null,
    storedCount:entries.filter(e=>e.likelyStored).length,
    compressibleBytes:totalBytes-storedBytes,
    guardUsedPct:round(totalBytes/maxTotalBytes*100,1),
    duplicateEntryNames:duplicateEntryNames.slice(0,50),
    duplicateEntryNameCount:duplicateEntryNames.length,
    duplicateEntryNamesTruncated:duplicateEntryNames.length>50,
    invalidEntries,callerMismatch,
    inconsistentFacts:inconsistent,largestEntry,
    totalGiB:round(totalBytes/1073741824,3),
    guardHeadroomBytes:maxTotalBytes-totalBytes,
    emptyPct:count?round(empty.length/count*100,1):null,
    verdict,reasons};
}

export function zipPackageExports(plan,{generatedAt=null}={}){
  const a=zipPackageAnalysis(plan);
  const shown=a.entries.slice(0,1000);
  const entriesTruncated=Math.max(0,a.entries.length-1000);
  const limitations='Plan only, from names and sizes: exact archive size and compression saving are known only after packaging. Entry names mirror the ZIP writer sanitisation/de-duplication.';
  return {analysis:a,csv:toCsv(shown.map(e=>({entry:e.entryName,
      size_bytes:e.sizeBytes,share_pct:e.sharePct,renamed:e.renamed,
      likely_stored:e.likelyStored,total_bytes:a.totalBytes,
      total_gib:a.totalGiB,guard_used_pct:a.guardUsedPct,
      guard_headroom_bytes:a.guardHeadroomBytes,
      empty_count:a.emptyCount,empty_pct:a.emptyPct,
      caller_mismatch:a.callerMismatch,
      duplicate_entry_name_count:a.duplicateEntryNameCount,
      entries_truncated:entriesTruncated,entry_count:a.count,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['entry','size_bytes','share_pct','renamed','likely_stored',
       'total_bytes','total_gib','guard_used_pct',
       'guard_headroom_bytes','empty_count','empty_pct',
       'caller_mismatch','duplicate_entry_name_count',
       'entries_truncated','entry_count',
       'inconsistent_facts','verdict']),
    markdown:['# Finalora E08 — ZIP package plan','',
      `- Folder inside ZIP: ${mdSafe(a.folder)}`,`- Files: ${a.count}`,
      `- Total: ${a.totalBytes} bytes (${a.totalMiB} MiB, ${a.guardUsedPct}% of guard)`,
      `- Likely stored: ${a.storedPct}% · Compressible: ${a.compressibleBytes} bytes`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...shown.map(e=>`- \`${mdSafe(e.entryName)}\` (${e.sizeBytes} bytes, ${e.sharePct}%)`),
      '','## Limitations','',limitations,''].join('\n'),
    txt:['Finalora E08 — ZIP package plan',
      `Folder inside ZIP: ${a.folder} · Files: ${a.count} · Total: ${a.totalBytes} bytes (${a.guardUsedPct}% of guard)`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...shown.map(e=>`- ${e.entryName} (${e.sizeBytes} bytes, ${e.sharePct}%${e.renamed?', renamed to avoid a collision':''})`),
      '',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora E08 ZIP package plan',
      generatedAt:typeof generatedAt!=='string'
        ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
        ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(generatedAt)
        ?null:generatedAt.replace(/[\r\n]+/g,' ').trim()
          .slice(0,300)||null,
      ...a,entries:shown,entriesTruncated,limitations},null,2)};
}

// ---- Round 21 pass 20: E01 rename verdict / E10 manifest diff -------------
// Thinnest delivery handlers left (E01 warnings but no verdict and no
// Markdown; E10 counts but no verdict and JSON/CSV only).
export function renamePlanAnalysis(names,caller={}){
  if(!Array.isArray(names))throw new Error('Names must be a list.');
  if(names.length>100000)
    throw new Error('Names list is implausibly large.');
  const rows=names.map(r=>({from:String(r?.from??''),
    to:String(r?.to??'')}));
  const nonStringRows=names.filter(r=>typeof r?.from!=='string'
    ||typeof r?.to!=='string').length;
  const controlCharNames=rows.filter(r=>
    /[\u0000-\u001f\u007f]/.test(r.from+r.to)).length;
  const emptySourceNames=rows.filter(r=>!r.from.trim()).length;
  const hiddenNames=rows.filter(r=>/^\.[^.]/.test(r.to.trim())).length;
  // Round 54 pass 53 (E01): bidi/forged-label/over-255-byte
  // names are inconsistent (bidi previously only changed the
  // extension warning); duplicate lists capped, counts true.
  const bidiNames=rows.filter(r=>
    /[\u202a-\u202e\u2066-\u2069]/.test(r.from+r.to)).length;
  const forgedNames=rows.filter(r=>
    /^\s*-?\s*(passed|verdict|failed|ready|warning)\s*:/i
      .test(oneLine36(r.to))
    ||/^\s*-?\s*(passed|verdict|failed|ready|warning)\s*:/i
      .test(oneLine36(r.from))).length;
  const pathSourceNames=rows.filter(r=>/[/\\]/.test(r.from)).length;
  const enc54=new TextEncoder();
  const overlongNames=rows.filter(r=>
    enc54.encode(r.to).length>255).length;
  const nameIssueCount=bidiNames+forgedNames+overlongNames;
  let inconsistent=nonStringRows>0||controlCharNames>0
    ||emptySourceNames>0||nameIssueCount>0||pathSourceNames>0;
  const check=renamePlanWarnings(rows);
  const seen=new Map(),duplicates=[];
  for(const r of rows){
    if(!r.to.trim())continue;
    const key=r.to.normalize('NFC').replace(/[. ]+$/,'').toLowerCase();
    if(seen.has(key)&&!duplicates.includes(key))duplicates.push(key);
    seen.set(key,true);
  }
  const seenFrom=new Set(),duplicateSourceNames=[];
  for(const r of rows){
    const key=r.from.normalize('NFC').replace(/[. ]+$/,'').toLowerCase();
    if(!key)continue;
    if(r.from&&seenFrom.has(key)
        &&!duplicateSourceNames.includes(key))
      duplicateSourceNames.push(key);
    seenFrom.add(key);}
  const extOf=n=>{const d=n.lastIndexOf('.');
    return d>0?n.slice(d+1).toLowerCase():'';};
  const extChanged=rows.filter(r=>r.to.trim()
    &&extOf(r.from)!==extOf(r.to)).length;
  const caseOnlyChanges=rows.filter(r=>r.from!==r.to
    &&r.from.toLowerCase()===r.to.toLowerCase()).length;
  const emptyNames=rows.filter(r=>!r.to.trim()).length;
  const encoder=new TextEncoder();
  const longestBytes=rows.reduce((m,r)=>
    Math.max(m,encoder.encode(r.to).length),0);
  const longestFromBytes=rows.reduce((m,r)=>
    Math.max(m,encoder.encode(r.from).length),0);
  const reasons=[...check.warnings.slice(0,20)];
  if(check.warnings.length>20)
    reasons.push(`…and ${check.warnings.length-20} more name warning(s) of the same kinds.`);
  const bounded=list=>list.slice(0,5).map(v=>shownName67(v)).join(', ')
    +(list.length>5?` and ${list.length-5} more`:'');
  if(duplicates.length)
    reasons.push(`Duplicate new name(s): ${bounded(duplicates)} — the ZIP download is blocked until every name is unique (case-insensitively).`);
  if(extChanged)
    reasons.push(`${extChanged} file(s) change extension — the contents do not change, so players may misread the format.`);
  if(rows.length&&check.changed===0)
    reasons.push('No name changes — the ZIP would carry the original names.');
  if(duplicateSourceNames.length)
    reasons.push(`Duplicate source name(s): ${bounded(duplicateSourceNames)} — two inputs share a name, so check the plan rows are the files you meant.`);
  if(caseOnlyChanges)
    reasons.push(`${caseOnlyChanges} rename(s) change letter case only — case-insensitive filesystems may treat the name as unchanged.`);
  if(inconsistent)
    reasons.push('Some supplied names were non-text or contained control/bidi characters, forged report labels or over-255-byte names; single-line bidi-free values are used in reports and the names themselves need fixing.');
  let verdict=!rows.length?'Failed — no files to rename'
      :(duplicates.length||emptyNames)?'Failed — duplicate or empty new names'
      :reasons.length?'Warning — renameable, with the notes below'
      :'Ready — every new name is unique and portable';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: all ${rows.length} new name(s) are unique (case-insensitively, ignoring stripped trailing dots/spaces) and portable; ${check.changed} changed, ${check.unchanged} unchanged.`);
  const rowsShown=Math.min(rows.length,1000);
  const rowsTruncatedCount=rows.length-rowsShown;
  const overlongSourceNames=rows.filter(r=>
    encoder.encode(r.from).length>255).length;
  const changedPct=rows.length
    ?round(check.changed/rows.length*100,1):null;
  const warningsShown=Math.min(check.warnings.length,20);
  const warningsTruncatedCount
    =check.warnings.length-warningsShown;
  const dis=(v,d,tol=0.11)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=dis(caller.count,rows.length,0)
    ||dis(caller.changed,check.changed,0)
    ||dis(caller.unchanged,check.unchanged,0)
    ||dis(caller.duplicateCount,duplicates.length,0)
    ||dis(caller.duplicateSourceCount,duplicateSourceNames.length,0)
    ||dis(caller.bidiNames,bidiNames,0)
    ||dis(caller.forgedNames,forgedNames,0)
    ||dis(caller.overlongNames,overlongNames,0)
    ||dis(caller.nameIssueCount,nameIssueCount,0)
    ||dis(caller.caseOnlyChanges,caseOnlyChanges,0)
    ||dis(caller.warningCount,check.warnings.length,0)
    ||dis(caller.emptyNames,emptyNames,0)
    ||dis(caller.extChanged,extChanged,0)
    ||dis(caller.longestBytes,longestBytes,0)
    ||dis(caller.longestFromBytes,longestFromBytes,0)
    ||dis(caller.nonStringRows,nonStringRows,0)
    ||dis(caller.controlCharNames,controlCharNames,0)
    ||dis(caller.emptySourceNames,emptySourceNames,0)
    ||dis(caller.hiddenNames,hiddenNames,0)
    ||dis(caller.overlongSourceNames,overlongSourceNames,0)
    ||dis(caller.changedPct,changedPct)
    ||dis(caller.rowsShown,rowsShown,0)
    ||dis(caller.rowsTruncatedCount,rowsTruncatedCount,0)
    ||dis(caller.duplicatesShown,Math.min(duplicates.length,20),0)
    ||dis(caller.duplicatesTruncatedCount,
      duplicates.length-Math.min(duplicates.length,20),0)
    ||dis(caller.duplicateSourceShown,
      Math.min(duplicateSourceNames.length,20),0)
    ||dis(caller.duplicateSourceTruncatedCount,
      duplicateSourceNames.length
        -Math.min(duplicateSourceNames.length,20),0)
    ||dis(caller.warningsShown,warningsShown,0)
    ||dis(caller.warningsTruncatedCount,warningsTruncatedCount,0)
    ||dis(caller.pathSourceNames,pathSourceNames,0)
    ||(caller.rowsTruncated!==undefined
      &&caller.rowsTruncated!==(rowsTruncatedCount>0))
    ||(caller.duplicates!==undefined&&caller.duplicates!==null
      &&(!Array.isArray(caller.duplicates)
        ||caller.duplicates.length
          !==Math.min(duplicates.length,20)
        ||caller.duplicates.some((x,i)=>x!==duplicates[i])))
    ||(caller.duplicateSourceNames!==undefined
      &&caller.duplicateSourceNames!==null
      &&(!Array.isArray(caller.duplicateSourceNames)
        ||caller.duplicateSourceNames.length
          !==Math.min(duplicateSourceNames.length,20)
        ||caller.duplicateSourceNames
          .some((x,i)=>x!==duplicateSourceNames[i])))
    ||(caller.warnings!==undefined&&caller.warnings!==null
      &&(!Array.isArray(caller.warnings)
        ||caller.warnings.length!==check.warnings.length
        ||caller.warnings.some((x,i)=>x!==check.warnings[i])));
  if(callerMismatch&&!inconsistent){
    inconsistent=true;
    reasons.push('Caller rename-plan copies disagreed with the derived plan; derived counts above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — renameable, with the notes below';
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);}
  else if(callerMismatch)inconsistent=true;
  const copyMismatch=(caller.verdict!==undefined
        &&caller.verdict!==null&&caller.verdict!==verdict)
    ||(caller.reasons!==undefined&&caller.reasons!==null
      &&(!Array.isArray(caller.reasons)
        ||caller.reasons.length!==reasons.length
        ||caller.reasons.some((r,i)=>r!==reasons[i])))
    ||(caller.inconsistentFacts!==undefined
      &&caller.inconsistentFacts!==null
      &&caller.inconsistentFacts!==inconsistent)
    ||(caller.callerMismatch!==undefined
      &&caller.callerMismatch!==null
      &&caller.callerMismatch!==callerMismatch);
  if(copyMismatch){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived rename plan; derived counts replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — renameable, with the notes below';}
  return {count:rows.length,changed:check.changed,
    unchanged:check.unchanged,duplicates:duplicates.slice(0,20),
    duplicateCount:duplicates.length,
    duplicateSourceNames:duplicateSourceNames.slice(0,20),
    duplicateSourceCount:duplicateSourceNames.length,
    bidiNames,forgedNames,overlongNames,nameIssueCount,
    caseOnlyChanges,
    warningCount:check.warnings.length,emptyNames,extChanged,longestBytes,
    longestFromBytes,nonStringRows,controlCharNames,
    emptySourceNames,hiddenNames,overlongSourceNames,changedPct,
    callerMismatch,rowsShown,rowsTruncatedCount,
    rowsTruncated:rowsTruncatedCount>0,
    duplicatesShown:Math.min(duplicates.length,20),
    duplicatesTruncatedCount:
      duplicates.length-Math.min(duplicates.length,20),
    duplicateSourceShown:Math.min(duplicateSourceNames.length,20),
    duplicateSourceTruncatedCount:duplicateSourceNames.length
      -Math.min(duplicateSourceNames.length,20),
    warningsShown,warningsTruncatedCount,pathSourceNames,
    inconsistentFacts:inconsistent,verdict,reasons};
}
