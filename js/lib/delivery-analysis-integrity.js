// Delivery Studio analysis, lazy group (Round 29): E03 duplicate finder, E04 SHA-256 hash report, E05 hash verifier (Round 76).
// Moved verbatim from analysis-delivery.js so tools/delivery.js can
// dynamically import only the group a tool needs, on file pick or
// tool open, instead of shipping every verdict/export builder with
// the studio. Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {mdSafe,numOrNull,round,metricCsv,reportExports} from './analysis-shared.js';

// ---- E03 duplicate groups ---------------------------------------------------
// rows: hashed files [{name,size,sha256}]. Keep-first is a suggestion
// list only; nothing is deleted.
// Round 31 pass 30: names single-line, sizes whole/non-negative,
// hashedCount counts only rows actually hashed (rows without a hash
// were previously counted), same-hash/different-size flagged (that
// cannot happen for real SHA-256 matches), and duplicateAnalysis
// re-derives redundant/wasted/unique from the group rows so falsified
// caller totals cannot change the verdict.
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 66 pass 61 (E03): bidi/forged/path-traversal/over-long
// names, non-hex hashes and caller GiB/verdict copies
// downgrade (previously Ready, SECRET/bidi exported raw);
// forged names drop, traversal names export as basenames, and
// the Markdown table is bounded at 500 rows with true counts
// (CSV/txt stay the full functional redundant-copy list).
const BIDI61=/[\u202a-\u202e\u2066-\u2069]/;
const FORGED61=/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i;
const cleanName61=v=>{const t=oneLine(v)
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim();
  if(FORGED61.test(t))return '';
  return t.replace(/\\/g,'/').split('/').filter(Boolean).pop()
    ?.slice(0,255)||'';};
const badName61=v=>typeof v!=='string'||BIDI61.test(v)
  ||/[\u0000-\u001f\u007f]/.test(v)||FORGED61.test(v.trim())
  ||v.trim().length>255||/[\\/]/.test(v.trim());
const wholeBytes=v=>{const n=numOrNull(v);
  return n===null||n<0?0:Math.floor(n);};
export function duplicateGroups(rows){
  if(!Array.isArray(rows))throw new Error('Rows must be a list.');
  // Round 45 pass 44: hash case is normalised (same digest in
  // different case is one group), and non-number/absurd sizes,
  // non-string/control-char names or hashes, over-long hashes
  // and duplicate names are flagged for duplicateAnalysis.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f]/;
  const byHash=new Map(),seenNames=new Set();
  let hashed=0,inconsistentFacts=false;
  for(const r of rows){
    let sha=oneLine(r?.sha256).slice(0,128);
    if(/^[0-9a-f]+$/i.test(sha))sha=sha.toLowerCase();
    if(r?.sha256!==null&&r?.sha256!==undefined&&r?.sha256!==''
      &&(typeof r.sha256!=='string'||ctrl.test(String(r.sha256))
        ||!/^[0-9a-f]+$/i.test(sha)||sha.length>64))inconsistentFacts=true;
    if(!sha)continue;
    hashed++;
    const name=cleanName61(r?.name);
    const nameKey=name.normalize('NFC').toLowerCase();
    if(badName61(r?.name)
      ||!name||seenNames.has(nameKey)
      ||typeof r?.size!=='number'||!Number.isFinite(r.size)
      ||r.size<0||r.size!==Math.floor(r.size)
      ||r.size>8589934592)inconsistentFacts=true;
    seenNames.add(nameKey);
    if(!byHash.has(sha))byHash.set(sha,[]);
    byHash.get(sha).push({name,size:wholeBytes(r?.size)});
  }
  const groups=[...byHash.entries()].filter(([,g])=>g.length>1)
    .map(([sha256,g])=>({sha256,size:g[0].size,count:g.length,
      sizeMismatch:g.some(x=>x.size!==g[0].size),
      files:g.map(x=>x.name),keep:g[0].name,redundant:g.slice(1).map(x=>x.name),
      wastedBytes:g[0].size*(g.length-1)}))
    .sort((a,b)=>b.wastedBytes-a.wastedBytes);
  return {groups,groupCount:groups.length,
    hashedCount:hashed,inconsistentFacts,
    uniqueCount:byHash.size,
    redundantCount:groups.reduce((s,g)=>s+g.redundant.length,0),
    wastedBytes:groups.reduce((s,g)=>s+g.wastedBytes,0)};
}

export function duplicateExports(result,{filesChecked=null,
    candidatesHashed=null,generatedAt=null}={}){
  const a=duplicateAnalysis(result,{filesChecked,candidatesHashed});
  generatedAt=(()=>{const t=typeof generatedAt==='string'
      ?generatedAt.replace(
        /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ').trim():'';
    return (FORGED61.test(t)?'':t).slice(0,64)||null;})();
  const rows=a.groups.flatMap(g=>g.redundant.map(name=>(
    {redundantCopy:name,keep:g.keep,sizeBytes:g.size,sha256:g.sha256,
      verdict:a.verdict,inconsistentFacts:a.inconsistentFacts,
      wastedBytes:a.wastedBytes,wastedGiB:a.wastedGiB})));
  const limitations='Exact SHA-256 duplicates only. The keep/redundant split keeps the first file in selection order — review before deleting anything; Finalora deletes nothing.';
  return {analysis:a,csv:toCsv(rows,['redundantCopy','keep','sizeBytes','sha256',
      'verdict','inconsistentFacts','wastedBytes','wastedGiB']),
    txt:rows.map(r=>r.redundantCopy).join('\n')+(rows.length?'\n':''),
    markdown:['# Finalora E03 — Duplicate Report','',
      `- Generated: ${generatedAt||'—'}`,
      `- Files checked: ${a.filesChecked??'—'} · Hashed candidates: ${a.hashedCount}`,
      `- Groups: ${a.groupCount} · Redundant copies: ${a.redundantCount} · Wasted: ${a.wastedBytes} bytes (${a.wastedGiB} GiB)`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...(rows.length?['| Redundant copy | Keep | Bytes |','|---|---|---:|',
        ...rows.slice(0,500).map(r=>`| ${mdSafe(r.redundantCopy)} | ${mdSafe(r.keep)} | ${r.sizeBytes} |`),
        ...(rows.length>500
          ?[`Table bounded at 500 of ${rows.length} redundant copies; the CSV/txt lists are complete.`]:[]),
        '']:[]),
      '## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora E03 Duplicate Finder',
      generatedAt,groupCount:a.groupCount,
      redundantCount:a.redundantCount,
      wastedBytes:a.wastedBytes,duplicateBytes:a.duplicateBytes,
      wastedPctOfDuplicateBytes:a.wastedPctOfDuplicateBytes,
      zeroByteGroups:a.zeroByteGroups,wastedGiB:a.wastedGiB,
      duplicateGiB:a.duplicateGiB,groupFiles:a.groupFiles,
      largestGroupWastedBytes:a.largestGroupWastedBytes,
      redundantPctOfHashed:a.redundantPctOfHashed,
      inconsistentFacts:a.inconsistentFacts,
      callerMismatch:a.callerMismatch,
      redundantRowCount:rows.length,
      markdownRowsBounded:rows.length>500,
      totalsInconsistent:a.totalsInconsistent,groups:a.groups,
      verdict:a.verdict,reasons:a.reasons,filesChecked:a.filesChecked,
      hashedCount:a.hashedCount,uniqueCount:a.uniqueCount,
      limitations},null,2)};
}

// ---- Round 20 pass 19: E04 hash report verdict + exports -----------------
// Round 71 pass 66 (E04): caller verdict/reasons/flag and
// average/GiB/redundant/count/truncation copies, per-row
// share/traversal copies and reserved names downgrade
// (previously Ready); forged/bidi row names drop whole to
// (unnamed) and forged/bidi stamps drop whole (SECRET
// previously exported raw); lists bounded, true counts.
// Thinnest remaining delivery handler (SHA256SUMS/JSON only, no verdict
// and no CSV/Markdown/txt report). Rows/duplicates are measured by the
// caller (hashExports); identical hashes mean identical bytes.
// Round 44 pass 43 (E04): non-hex hashes, non-number/absurd
// (>10 TiB) sizes, non-string/control-char names, NFC duplicate
// names and zero-byte/empty-hash contradictions (all previously
// Ready) are inconsistent; GiB/coverage derived.
// Round 34 pass 33 (E04): duplicate groups are derived from the rows
// (a caller list can neither hide nor invent identical content),
// names/hashes single-line, sizes whole, sort whitelisted, and
// same-hash/different-size or missing hashes downgrade the verdict.
// Round 52 pass 51 (E04): unbounded row/caller-duplicate lists
// throw, bidi/over-long/forged Passed: names downgrade, reason
// name lists are capped with true counts, and the generated
// stamp is string-only single-line (numeric stamp previously
// coerced, multi-line stamp could forge a verdict line).
// Round 57 pass 56 (E04): caller total/file-count/unique/wasted
// copies that disagree with the rows and path-traversal names
// (../etc/passwd previously Ready, exported raw) downgrade;
// traversal names export as basenames only, Markdown/file/name
// lists are capped with true counts, forged stamp stripped.
export function hashReportAnalysis(rows,{sort='original',duplicates=[],
    totalBytes:callerTotal=null,fileCount:callerCount=null,
    uniqueHashes:callerUnique=null,wastedBytes:callerWasted=null,
    duplicateGroups:callerDupGroups=null,
    hashCoveragePct:callerCoverage=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    averageBytes:callerAverage=null,totalGiB:callerGiB=null,
    totalMiB:callerMiB=null,redundantCopies:callerRedundant=null,
    duplicateFiles:callerDupFiles=null,
    duplicateNameCount:callerDupNameCount=null,
    zeroByteCount:callerZeroCount=null,
    missingHashCount:callerMissingCount=null,
    invalidHashCount:callerInvalidCount=null,
    pathTraversalCount:callerTraversalCount=null,
    reservedNameCount:callerReservedCount=null,
    filesTruncated:callerFilesTruncated=null,
    duplicatesTruncated:callerDupsTruncated=null,
    filesShown:callerFilesShown=null,
    filesTruncatedCount:callerFilesTruncatedCount=null,
    largestFile:callerLargest=null}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('rows must be a non-empty list.');
  if(rows.length>100000)
    throw new Error('rows list is implausibly large.');
  if(Array.isArray(duplicates)&&duplicates.length>100000)
    throw new Error('duplicates list is implausibly large.');
  let inconsistent=false;
  const sortOk=['original','name','size-desc','size-asc'].includes(sort);
  if(!sortOk)inconsistent=true;
  const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  const clean=rows.map((r,i)=>{
    const size=Number(r?.size);
    if(!Number.isFinite(size)||size<0)
      throw new Error(`rows[${i}].size must be 0 or more.`);
    if(size!==Math.floor(size)||typeof r?.size!=='number'
      ||size>10*1024**4)inconsistent=true;
    if(typeof r?.name!=='string'
      ||(typeof r?.name==='string'&&(r.name.length>255
        ||/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(r.name)
        ||/^\s*-?\s*(passed|verdict)\s*:/i.test(r.name)))
      ||(r?.sha256!==undefined&&r?.sha256!==null
        &&typeof r.sha256!=='string'))inconsistent=true;
    let sha256=oneLine(r?.sha256);
    if(/^[0-9a-f]+$/i.test(sha256))sha256=sha256.toLowerCase();
    const rawName=oneLine(r?.name)
      .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim().slice(0,255);
    const pathTraversal=typeof r?.name==='string'
      &&(/(^|[\\/])\.\.([\\/]|$)/.test(r.name)
        ||/^[\\/]/.test(r.name)||/^[a-zA-Z]:[\\/]/.test(r.name)
        ||r.name.includes('\\'));
    if(pathTraversal)inconsistent=true;
    const forgedName=typeof r?.name==='string'
      &&(/[\u202a-\u202e\u2066-\u2069]/.test(r.name)
        ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
          .test(r.name));
    if(forgedName)inconsistent=true;
    const reservedName=typeof r?.name==='string'
      &&/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
        .test(rawName);
    if(reservedName)inconsistent=true;
    const name=forgedName?'(unnamed)':(pathTraversal
      ?rawName.split(/[\\/]/).filter(x=>x&&x!=='.'&&x!=='..')
        .pop()||'file':rawName);
    if(sha256&&!/^[0-9a-f]{64}$/.test(sha256))inconsistent=true;
    if((size===0&&sha256&&sha256!==EMPTY)
      ||(size>0&&sha256===EMPTY))inconsistent=true;
    return {name,size:Math.floor(size),sha256,pathTraversal,
      reservedName,forgedName,callerSharePct:r?.sharePct,
      callerPathTraversal:r?.pathTraversal};
  });
  const invalidHashes=clean.filter(r=>r.sha256
    &&!/^[0-9a-f]{64}$/.test(r.sha256)).map(r=>r.name);
  const byHash=new Map();
  for(const r of clean){if(!r.sha256)continue;
    if(!byHash.has(r.sha256))byHash.set(r.sha256,[]);
    byHash.get(r.sha256).push(r);}
  const dups=[...byHash.entries()].filter(([,g])=>g.length>1)
    .map(([sha256,g])=>({sha256,names:g.map(x=>x.name),
      size:g[0].size,sizeMismatch:g.some(x=>x.size!==g[0].size),
      wastedBytes:g[0].size*(g.length-1)}));
  if(dups.some(d=>d.sizeMismatch))inconsistent=true;
  const caller=(Array.isArray(duplicates)?duplicates:[])
    .map(d=>({sha256:oneLine(d?.sha256).toLowerCase(),
      names:(Array.isArray(d?.names)?d.names:[]).map(oneLine)}))
    .filter(d=>d.names.length>1);
  const key=d=>d.sha256+'|'+[...d.names].sort().join('|');
  if(caller.length!==dups.length
    ||caller.some(d=>!dups.some(x=>key(x)===key(d))))inconsistent=true;
  const dupFiles=dups.reduce((n,d)=>n+d.names.length,0);
  const missingHashes=clean.filter(r=>!r.sha256).map(r=>r.name);
  if(missingHashes.length)inconsistent=true;
  const zeroByte=clean.filter(r=>r.size===0).map(r=>r.name);
  const seen=new Set(),dupNames=[];
  for(const r of clean){const k=r.name.normalize('NFC').trim().toLowerCase();
    if(k&&seen.has(k)&&!dupNames.includes(r.name))dupNames.push(r.name);
    seen.add(k);}
  if(clean.some(r=>!r.name))inconsistent=true;
  const totalBytes=clean.reduce((n,r)=>n+r.size,0);
  const largest=clean.reduce((m,r)=>r.size>m.size?r:m,clean[0]);
  const wastedBytes=dups.reduce((n,d)=>n+d.wastedBytes,0);
  const pathTraversalCount=clean.filter(r=>r.pathTraversal).length;
  const reservedNameCount=clean.filter(r=>r.reservedName).length;
  const rowMismatch=clean.some(r=>
    (r.callerPathTraversal!==undefined
      &&r.callerPathTraversal!==r.pathTraversal)
    ||(r.callerSharePct!==undefined&&r.callerSharePct!==null
      &&(typeof r.callerSharePct!=='number'
        ||Math.abs(r.callerSharePct-(totalBytes
          ?round(r.size/totalBytes*100,1):0))>0.11)));
  const coverage=round(clean.filter(
    r=>/^[0-9a-f]{64}$/.test(r.sha256)).length/clean.length*100,1);
  const dis=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=dis(callerTotal,totalBytes)
    ||dis(callerCount,clean.length)||dis(callerUnique,byHash.size)
    ||dis(callerWasted,wastedBytes)
    ||dis(callerDupGroups,dups.length)
    ||dis(callerCoverage,coverage,0.11)
    ||dis(callerAverage,round(totalBytes/clean.length,1))
    ||dis(callerGiB,round(totalBytes/1024**3,4),0.00011)
    ||dis(callerMiB,round(totalBytes/1048576,3),0.0011)
    ||dis(callerRedundant,
      dups.reduce((n,d)=>n+d.names.length-1,0))
    ||dis(callerDupFiles,dupFiles)
    ||dis(callerDupNameCount,dupNames.length)
    ||dis(callerZeroCount,zeroByte.length)
    ||dis(callerMissingCount,missingHashes.length)
    ||dis(callerInvalidCount,invalidHashes.length)
    ||dis(callerTraversalCount,pathTraversalCount)
    ||dis(callerReservedCount,reservedNameCount)
    ||dis(callerFilesShown,Math.min(clean.length,1000))
    ||dis(callerFilesTruncatedCount,Math.max(0,clean.length-1000))
    ||(callerFilesTruncated!==null
      &&callerFilesTruncated!==(clean.length>1000))
    ||(callerDupsTruncated!==null
      &&callerDupsTruncated!==(dups.length>100))
    ||(callerLargest!==null&&(!callerLargest
      ||callerLargest.name!==largest.name
      ||callerLargest.size!==largest.size))
    ||(callerInc!==null&&typeof callerInc!=='boolean')
    ||(callerMismatchCopy!==null
      &&typeof callerMismatchCopy!=='boolean')
    ||rowMismatch;
  if(callerMismatch)inconsistent=true;
  const capList=list=>list.slice(0,20).join(', ')
    +(list.length>20?`, … (${list.length-20} more)`:'');
  const reasons=[];
  reasons.push(`${clean.length} file(s) hashed, ${totalBytes} bytes total, listed in ${sortOk?sort:'original'} order.`);
  if(dups.length)reasons.push(`${dups.length} identical-content group(s) covering ${dupFiles} files — same SHA-256 means same bytes, whatever the names.`);
  if(dupNames.length)reasons.push(`Duplicate filename(s): ${capList(dupNames)} — SHA256SUMS entries with the same name are ambiguous for verification tools.`);
  if(zeroByte.length)reasons.push(`Zero-byte file(s): ${capList(zeroByte)} — they share the empty-file hash.`);
  if(missingHashes.length)reasons.push(`Missing hash for: ${capList(missingHashes)} — those files cannot be verified from this report.`);
  if(invalidHashes.length)reasons.push(`Hash is not 64 hex characters for: ${capList(invalidHashes)} — not a SHA-256 digest, so those files cannot be verified.`);
  if(reservedNameCount)reasons.push(`${reservedNameCount} file name(s) are Windows-reserved names (CON/PRN/AUX/NUL/COM/LPT), which verification tools on Windows cannot open as-is.`);
  if(pathTraversalCount)reasons.push(`${pathTraversalCount} file name(s) carried a path-traversal prefix; only the basename is exported.`);
  if(callerMismatch)reasons.push('Caller totals (bytes, file count, unique hashes, wasted bytes, groups or coverage) disagree with the rows; derived row facts win.');
  if(inconsistent)reasons.push('Caller duplicate list, sort, sizes or hashes disagreed with the rows (or a hash was missing/impossible); derived row facts win.');
  let verdict=dupNames.length
      ?'Warning — duplicate filenames make the sums ambiguous'
      :inconsistent?'Warning — inconsistent hash report facts'
      :dups.length?'Warning — identical content present'
      :zeroByte.length?'Warning — zero-byte files present'
      :'Ready — hashes recorded';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${clean.length} file(s) with ${byHash.size} distinct hash(es), no duplicate names or content, and totals reconciling at ${totalBytes} bytes.`);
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
    reasons.push('Caller verdict/reasons/flag copies disagree with the derived hash rows; derived rows replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent hash report facts';}
  return {sort:sortOk?sort:'original',fileCount:clean.length,totalBytes,
    averageBytes:round(totalBytes/clean.length,1),
    largestFile:{name:largest.name,size:largest.size,
      sharePct:totalBytes?round(largest.size/totalBytes*100,1):null},
    uniqueHashes:byHash.size,
    missingHashes:missingHashes.slice(0,100),
    invalidHashes:invalidHashes.slice(0,100),
    invalidHashCount:invalidHashes.length,
    hashCoveragePct:coverage,callerMismatch:finalMismatch,
    pathTraversalCount,reservedNameCount,
    totalGiB:round(totalBytes/1024**3,4),
    totalMiB:round(totalBytes/1048576,3),
    redundantCopies:dups.reduce((n,d)=>n+d.names.length-1,0),
    wastedBytes,inconsistentFacts:finalInconsistent,
    files:clean.slice(0,1000).map(r=>({name:r.name,size:r.size,
      sha256:r.sha256,pathTraversal:r.pathTraversal})),
    filesTruncated:clean.length>1000,
    filesShown:Math.min(clean.length,1000),
    filesTruncatedCount:Math.max(0,clean.length-1000),
    duplicates:dups.slice(0,100).map(d=>({...d,
      names:d.names.slice(0,100),namesTruncated:d.names.length>100})),
    duplicatesTruncated:dups.length>100,
    duplicateGroups:dups.length,
    duplicateNameCount:dupNames.length,
    zeroByteCount:zeroByte.length,
    missingHashCount:missingHashes.length,
    duplicateFiles:dupFiles,
    duplicateNames:dupNames.slice(0,100),
    zeroByteFiles:zeroByte.slice(0,100),
    verdict,reasons};
}

export function hashReportExports(rows,opts={}){
  const {generatedAt=null,...rest}=opts;
  const a=hashReportAnalysis(rows,rest);
  return reportExports({title:'Finalora E04 — SHA-256 Hash Report',
    tool:'Finalora E04 SHA-256',
    generatedAt:typeof generatedAt==='string'
      &&!/[\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
      &&!/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
        .test(generatedAt)
      ?generatedAt.replace(/[\u0000-\u001f\u007f]+/g,' ')
        .trim().slice(0,80)||null
      :null,analysis:a,
    csv:toCsv(a.files.map(r=>({name:r.name,size_bytes:r.size,
      sha256:r.sha256,share_pct:a.totalBytes
        ?Math.round(r.size/a.totalBytes*1000)/10:'',
      file_count:a.fileCount,total_bytes:a.totalBytes,
      unique_hashes:a.uniqueHashes,duplicate_groups:a.duplicateGroups,
      wasted_bytes:a.wastedBytes,sort:a.sort,
      total_gib:a.totalGiB,total_mib:a.totalMiB,
      hash_coverage_pct:a.hashCoveragePct,
      invalid_hash_count:a.invalidHashCount,
      redundant_copies:a.redundantCopies,
      duplicate_name_count:a.duplicateNameCount,
      zero_byte_count:a.zeroByteCount,
      missing_hash_count:a.missingHashCount,
      caller_mismatch:a.callerMismatch,
      path_traversal_count:a.pathTraversalCount,
      reserved_name_count:a.reservedNameCount,
      files_shown:a.filesShown,
      rows_shown:a.filesShown,
      rows_truncated:a.filesTruncatedCount,
      files_truncated:a.filesTruncated,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['name','size_bytes','sha256','share_pct','file_count','total_bytes',
       'unique_hashes','duplicate_groups','wasted_bytes','sort',
       'total_gib','total_mib','hash_coverage_pct','invalid_hash_count',
       'redundant_copies','duplicate_name_count','zero_byte_count',
       'missing_hash_count','inconsistent_facts','verdict',
       'caller_mismatch','path_traversal_count','files_truncated',
       'reserved_name_count','files_shown','rows_shown',
       'rows_truncated']),
    lines:[`Files: ${a.fileCount} · Total: ${a.totalBytes} bytes · Order: ${a.sort} · Distinct hashes: ${a.uniqueHashes}`,
      `Largest: ${a.largestFile.name} (${a.largestFile.size} bytes, ${a.largestFile.sharePct??'—'}%) · Duplicate groups: ${a.duplicateGroups} · Redundant copies: ${a.redundantCopies} (${a.wastedBytes} bytes)`],
    mdLines:['','| File | Size | SHA-256 |','|---|---|---|',
      ...a.files.slice(0,100).map(r=>
        `| ${mdSafe(r.name)} | ${r.size} | \`${r.sha256}\` |`),
      ...(a.fileCount>100
        ?[`| … (${a.fileCount-100} more file(s)) | | |`]:[])],
    limitations:'SHA-256 was computed locally from the chosen files. Identical hashes mean identical bytes; hashes verify integrity against a trusted copy, they do not prove ownership or authenticity.'});
}

// ---- Round 22 pass 21: E03 duplicate verdict ------------------------------
// Thinnest delivery handler left (groups table with CSV/txt/JSON only
// and no verdict; the no-duplicates case offered no report at all).
// Exact-hash facts only; keep-first stays a suggestion, nothing deleted.
export function duplicateAnalysis(result,{filesChecked=null,
    candidatesHashed=null}={}){
  if(!result||typeof result!=='object'||!Array.isArray(result.groups))
    throw new Error('A duplicate-groups result is required.');
  const count=v=>Math.max(0,Math.floor(numOrNull(v)??0));
  // Re-derive every total from the group rows; caller totals are
  // cross-checked, never trusted.
  // Round 45 pass 44: split groups (same digest twice), duplicate
  // names, non-number/absurd sizes or counts, over-long/control-
  // char hashes, keep/count contradictions and empty-hash/size
  // contradictions are inconsistent; GiB facts are derived.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f]/;
  const strip=v=>oneLine(v)
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g,' ').trim();
  const stripName=v=>cleanName61(v);
  const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  let inconsistent=result.inconsistentFacts===true
    ||[filesChecked,candidatesHashed].some(v=>v!==null
      &&v!==undefined&&(typeof v!=='number'
        ||v!==Math.floor(v)||v<0||v>1000000));
  const groups=[],seenHashes=new Set(),seenNames=new Set();
  for(const g of result.groups){
    const rawFiles=Array.isArray(g?.files)?g.files:[];
    const files=rawFiles.map(stripName);
    const redundantNames=(Array.isArray(g?.redundant)?g.redundant:[])
      .map(stripName);
    const keep=files[0]??stripName(g?.keep);
    const redundant=files.length?files.slice(1):redundantNames;
    const size=wholeBytes(g?.size);
    let sha=strip(g?.sha256).slice(0,128);
    if(/^[0-9a-f]+$/i.test(sha))sha=sha.toLowerCase();
    if(typeof g?.sha256!=='string'||ctrl.test(String(g?.sha256??''))
      ||!/^[0-9a-f]+$/.test(sha)||sha.length>64||seenHashes.has(sha)
      ||typeof g?.size!=='number'||!Number.isFinite(g.size)
      ||g.size<0||g.size!==Math.floor(g.size)||g.size>8589934592
      ||(g?.count!==undefined&&g.count!==redundant.length+1)
      ||(g?.keep!==undefined&&files.length&&stripName(g.keep)!==keep)
      ||(g?.keep!==undefined&&badName61(g.keep))
      ||(Array.isArray(g?.redundant)
        &&g.redundant.some(f=>badName61(f)))
      ||(g?.sizeMismatch!==undefined
        &&typeof g.sizeMismatch!=='boolean')
      ||rawFiles.some(f=>badName61(f)||!stripName(f))
      ||(/^[0-9a-f]{64}$/.test(sha)
        &&((size===0&&sha!==EMPTY)||(size>0&&sha===EMPTY))))
      inconsistent=true;
    seenHashes.add(sha);
    for(const name of files.length?files:[keep,...redundant]){
      const k=name.normalize('NFC').toLowerCase();
      if(seenNames.has(k))inconsistent=true;
      seenNames.add(k);}
    if(files.length&&redundantNames.length
      &&redundantNames.join('\n')!==redundant.join('\n'))inconsistent=true;
    if(g?.sizeMismatch===true)inconsistent=true;
    if(redundant.length<1){inconsistent=true;continue;}
    groups.push({sha256:sha,size,
      count:redundant.length+1,sizeMismatch:g?.sizeMismatch===true,
      files:files.length?files:[keep,...redundant],keep,redundant,
      wastedBytes:size*redundant.length});}
  const redundant=groups.reduce((s,g)=>s+g.redundant.length,0);
  const wasted=groups.reduce((s,g)=>s+g.wastedBytes,0);
  const duplicateBytes=groups.reduce((s,g)=>s+g.size*g.count,0);
  const groupFiles=groups.reduce((s,g)=>s+g.count,0);
  let hashed=count(candidatesHashed??result.hashedCount);
  if(hashed<groupFiles){inconsistent=true;hashed=groupFiles;}
  const unique=Math.max(0,hashed-redundant);
  const checkedRaw=numOrNull(filesChecked);
  const checked=checkedRaw===null?null:count(checkedRaw);
  if(checked!==null&&checked>0&&checked<hashed)inconsistent=true;
  for(const [declared,derived] of [[result.groupCount,groups.length],
      [result.redundantCount,redundant],[result.wastedBytes,wasted],
      [result.uniqueCount,unique]])
    if(numOrNull(declared)!==null&&count(declared)!==derived)
      inconsistent=true;
  const callerMismatch=['verdict','reasons','totalsInconsistent']
      .some(k=>k in result)
    ||[['duplicateBytes',duplicateBytes],['groupFiles',groupFiles],
      ['zeroByteGroups',groups.filter(g=>g.size===0).length],
      ['largestGroupWastedBytes',groups.length
        ?Math.max(...groups.map(g=>g.wastedBytes)):0],
      ['wastedGiB',round(wasted/1073741824,3)],
      ['duplicateGiB',round(duplicateBytes/1073741824,3)],
      ['redundantPctOfHashed',hashed
        ?round(redundant/hashed*100,1):null],
      ['wastedPctOfDuplicateBytes',duplicateBytes
        ?Math.round(wasted/duplicateBytes*1000)/10:null]]
      .some(([k,d])=>result[k]!==undefined
        &&(typeof result[k]!=='number'||d===null
          ||Math.abs(result[k]-d)>0.011));
  if(callerMismatch)inconsistent=true;
  const zeroByteGroups=groups.filter(g=>g.size===0).length;
  const reasons=[];
  if(checked!==null&&checked<=0)
    reasons.push('No files were checked.');
  else if(groups.length)
    reasons.push(`${groups.length} exact-duplicate group(s): ${redundant} redundant cop${redundant===1?'y':'ies'} wasting ${wasted} bytes. Keep-first follows selection order — review before deleting anything.`);
  else reasons.push('No exact duplicates among the hashed files.');
  if(zeroByteGroups)
    reasons.push(`${zeroByteGroups} group(s) are zero-byte files — identical by definition, wasting no space.`);
  if(inconsistent)
    reasons.push('Caller totals did not match the group rows (or a group was malformed); totals above are re-derived from the rows.');
  if(checked!==null&&checked>hashed)
    reasons.push(`${checked-hashed} file(s) had a unique size and were not hashed — a different size cannot be an exact duplicate, so they need no hash to rule out.`);
  if(hashed)reasons.push(`${hashed} same-size candidate(s) were SHA-256 hashed; ${unique} distinct content(s) among them.`);
  const verdict=checked!==null&&checked<=0?'Failed — no files checked'
      :groups.length?'Warning — exact duplicates found'
      :inconsistent?'Warning — duplicate totals were inconsistent'
      :'Ready — no exact duplicates';
  if(verdict.startsWith('Ready')&&hashed)
    reasons.push(`Passed: all ${hashed} hashed file(s) have distinct SHA-256 content and the totals reconcile.`);
  return {groups,groupCount:groups.length,redundantCount:redundant,
    wastedBytes:wasted,duplicateBytes,
    wastedGiB:round(wasted/1073741824,3),
    duplicateGiB:round(duplicateBytes/1073741824,3),
    groupFiles,
    largestGroupWastedBytes:groups.length
      ?Math.max(...groups.map(g=>g.wastedBytes)):0,
    redundantPctOfHashed:hashed
      ?round(redundant/hashed*100,1):null,
    wastedPctOfDuplicateBytes:duplicateBytes
      ?Math.round(wasted/duplicateBytes*1000)/10:null,
    zeroByteGroups,callerMismatch,totalsInconsistent:inconsistent,
    inconsistentFacts:inconsistent,
    hashedCount:hashed,uniqueCount:unique,filesChecked:checked,
    verdict,reasons};
}

// ---- E05 hash verification analysis + exports ------------------------------
// Round 76 pass 71 (E05, handler-only until now): the measured
// actual hash and the parsed expected hash are re-derived here;
// caller verdict/reasons/match/first-difference/flag copies
// that disagree, non-hex or short hashes, a fractional/string/
// absurd size, an implausible listing count, and forged/bidi/
// control/traversal/reserved file or matched names downgrade
// (the handler report previously exported them raw, SECRET
// included). Forged names/stamps drop whole; the parsed note
// text is never exported (only that a note was present). A
// match proves byte identity with the expected hash, nothing
// about who produced the file.
const badVerifyName76=(v,allowPath=false)=>typeof v!=='string'
  ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||(!allowPath&&/[\\/]/.test(v))
  ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
  ||v.trim().length>255;
const reservedVerify76=v=>/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
  .test(String(v??'').trim().split(/[\\/]/).pop()||'');
export function hashVerifyAnalysis({fileName='',size=null,
    sizeBytes=null,actual='',calculated=null,expected=null,
    parsed=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,match:callerMatch=null,
    firstDifference:callerFirst=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    listingEntries:callerEntries=null,
    matchedName:callerMatched=null}={}){
  const hex=v=>typeof v==='string'&&/^[0-9a-f]{64}$/i.test(v.trim())
    ?v.trim().toLowerCase():null;
  const expectedRaw=parsed&&typeof parsed==='object'
    ?parsed.hash:expected;
  const expectedHash=hex(expectedRaw),actualHash=hex(actual);
  const sizeRaw=sizeBytes!==null&&sizeBytes!==undefined
    ?sizeBytes:size;
  const sizeOk=typeof sizeRaw==='number'&&Number.isFinite(sizeRaw)
    &&sizeRaw>=0&&sizeRaw===Math.floor(sizeRaw)
    &&sizeRaw<=8589934592;
  const matchedRaw=parsed&&typeof parsed==='object'
    ?parsed.matchedName:callerMatched;
  const entriesRaw=parsed&&typeof parsed==='object'
    &&parsed.candidates!==undefined?parsed.candidates
    :callerEntries;
  const entriesOk=entriesRaw===null||entriesRaw===undefined
    ||(typeof entriesRaw==='number'&&Number.isInteger(entriesRaw)
      &&entriesRaw>=1&&entriesRaw<=100000);
  const listingEntries=entriesOk&&entriesRaw!=null
    ?entriesRaw:1;
  const nameBad=fileName!==''&&fileName!==null
    &&fileName!==undefined&&(badVerifyName76(fileName)
      ||reservedVerify76(fileName));
  const cleanFileName=badVerifyName76(fileName)?''
    :String(fileName).replace(/[\r\n\t]+/g,' ').trim();
  const matchedBad=matchedRaw!==null&&matchedRaw!==undefined
    &&matchedRaw!==''&&(badVerifyName76(matchedRaw,true)
      ||reservedVerify76(matchedRaw));
  const matchedName=matchedRaw&&!badVerifyName76(matchedRaw,true)
    ?String(matchedRaw).replace(/[\r\n\t]+/g,' ').trim():null;
  let inconsistent=!expectedHash||!actualHash
    ||(sizeRaw!==null&&sizeRaw!==undefined&&!sizeOk)
    ||!entriesOk||nameBad||matchedBad
    ||(parsed!==null&&parsed!==undefined
      &&(typeof parsed!=='object'||!!parsed.error))
    ||(expected!==null&&expected!==undefined
      &&parsed&&typeof parsed==='object'
      &&hex(expected)!==expectedHash)
    ||(calculated!==null&&calculated!==undefined
      &&hex(calculated)!==actualHash)
    ||(size!==null&&size!==undefined
      &&sizeBytes!==null&&sizeBytes!==undefined
      &&size!==sizeBytes)
    ||(listingEntries>1&&!matchedName)
    ||(!!matchedName&&entriesRaw!=null&&entriesOk
      &&listingEntries<1);
  const match=!!expectedHash&&!!actualHash
    &&expectedHash===actualHash;
  let firstDifference=null;
  if(expectedHash&&actualHash&&!match){
    let i=0;while(expectedHash[i]===actualHash[i])i++;
    firstDifference=i+1;}
  const notePresent=!!(parsed&&typeof parsed==='object'
    &&parsed.note);
  const reasons=[match
      ?'Calculated SHA-256 matches the expected hash exactly.'
      :expectedHash&&actualHash
        ?`Calculated SHA-256 differs from the expected hash at character ${firstDifference} of 64.`
        :'A valid 64-character hex SHA-256 hash is missing on one or both sides, so no match can be claimed.',
    !matchedName?'The expected hash was supplied directly, not taken from a checksum listing.'
      :listingEntries===1
        ?`The expected hash came from the single listing entry for ${matchedName}.`
        :`The expected hash came from the listing entry for ${matchedName}, chosen from ${listingEntries} entries.`,
    ...(notePresent
      ?['The checksum listing carried a note; its text is not exported here.']:[])];
  if(inconsistent)
    reasons.push('Some verification facts are inconsistent (non-hex/short hash, fractional or absurd size, implausible listing facts, or a forged/reserved name); derived values above replace the caller copies.');
  let verdict=match&&!inconsistent?'Passed — SHA-256 match'
    :match?'Warning — hash matches but facts are inconsistent'
    :expectedHash&&actualHash?'Failed — SHA-256 mismatch'
    :'Failed — hash facts are invalid';
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: the calculated hash matches the expected hash${sizeOk?` for the ${sizeRaw}-byte file`:''}; this proves byte identity with that hash, not who produced the file.`);
  const callerMismatch=(callerVerdict!==null
      &&callerVerdict!==undefined&&callerVerdict!==verdict)
    ||(callerReasons!==null&&callerReasons!==undefined
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||[callerMatch,callerInc,callerMismatchCopy]
      .some((v,i)=>v!==null&&v!==undefined
        &&(typeof v!=='boolean'
          ||v!==[match,inconsistent,false][i]))
    ||(callerFirst!==null&&callerFirst!==undefined
      &&callerFirst!==firstDifference)
    ||(callerEntries!==null&&callerEntries!==undefined
      &&parsed&&typeof parsed==='object'
      &&callerEntries!==listingEntries)
    ||(callerMatched!==null&&callerMatched!==undefined
      &&parsed&&typeof parsed==='object'
      &&callerMatched!==matchedName);
  if(callerMismatch){inconsistent=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/match/flag copies disagreed with the derived hash comparison; derived values above replace them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — hash matches but facts are inconsistent';}
  return {fileName:cleanFileName,
    sizeBytes:sizeOk?sizeRaw:null,
    expected:expectedHash,calculated:actualHash,
    match,firstDifference,matchedName,listingEntries,
    notePresent,inconsistentFacts:inconsistent,
    callerMismatch,verdict,reasons};
}
export function hashVerifyExports(input,{generatedAt=null}={}){
  const a=hashVerifyAnalysis(input);
  const stamp=typeof generatedAt!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(generatedAt)
    ?null:generatedAt.replace(/[\r\n\t]+/g,' ').trim()
      .slice(0,64)||null;
  return reportExports({title:'Finalora E05 — File Integrity Verifier',
    tool:'Finalora E05 File Integrity Verifier',
    fileName:a.fileName,generatedAt:stamp,analysis:a,
    csv:metricCsv([['file_name',a.fileName],
      ['size_bytes',a.sizeBytes],['match',a.match],
      ['first_difference',a.firstDifference],
      ['expected',a.expected],['calculated',a.calculated],
      ['matched_name',a.matchedName],
      ['listing_entries',a.listingEntries],
      ['note_present',a.notePresent],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['verdict',a.verdict]]),
    lines:[`Expected: ${a.expected??'not a valid SHA-256 hash'}`,
      `Calculated: ${a.calculated??'not a valid SHA-256 hash'}`,
      `Size: ${a.sizeBytes??'—'} bytes · Listing entries: ${a.listingEntries}${a.matchedName?` · Matched entry: ${a.matchedName}`:''}`],
    limitations:'A match proves the file is byte-identical to whatever produced the expected SHA-256 hash; it does not prove who produced the file or that the expected hash itself came from a trustworthy source.'});
}
