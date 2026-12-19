// Delivery Studio analysis, lazy group (Round 29): E06 file inventory, E12 client delivery report.
// Moved verbatim from analysis-delivery.js so tools/delivery.js can
// dynamically import only the group a tool needs, on file pick or
// tool open, instead of shipping every verdict/export builder with
// the studio. Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,mdSafe,WINDOWS_RESERVED,reportExports} from './analysis-shared.js';

// ---- E06 inventory analysis + exports -----------------------------------------
// Round 40 pass 39: names/types/hashes are single-line (hashes
// case-normalised so AAAA/aaaa group), duplicate names (case- and
// trailing-space-insensitive), same-hash-different-size rows,
// fractional/negative/absurd sizes and unnamed rows are flagged
// instead of passing; hash coverage, redundant duplicate bytes and
// GiB totals are derived, a Passed: reason is added, and the
// generated stamp is single-line.
// Round 69 pass 64 (E06): caller total/average/median/share/
// extension/hash/duplicate copies and per-row share/empty/valid/
// duplicate copies that disagree, path-traversal names (exported
// as basenames only) and Windows-reserved names downgrade
// (previously Passed, traversal exported raw); forged/bidi
// name/type/stamp dropped whole, txt/Markdown file and extension
// lists bounded with true counts (CSV/JSON keep every row: the
// JSON files array is the E10 import format).
export function inventoryAnalysis(rows,{fileCount:callerCount=null,
    totalBytes:callerTotal=null,hashedCount:callerHashed=null,
    ...caller}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('Rows must be a non-empty list.');
  // Round 56 pass 55 (E06): bidi/forged/over-long or non-string
  // names/types/hashes, string/boolean sizes, a non-SHA-256 hash
  // claimed as hashed, and unbounded rows downgrade (previously
  // Passed); reason name lists are bounded with true counts.
  const oneLine=v=>typeof v==='string'
    ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    :'';
  const bad56=v=>v!==undefined&&v!==null&&v!==''
    &&(typeof v!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v));
  let inconsistent=rows.length>10000;
  let pathTraversalCount=0,reservedNameCount=0;
  const forged64=v=>typeof v==='string'
    &&/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(v);
  const clean=rows.map((r,i)=>{
    const rawSize=finite(r?.size??0,`rows[${i}].size`);
    if(rawSize<0||rawSize!==Math.floor(rawSize)
      ||rawSize>8589934592||typeof r?.size!=='number'
      ||bad56(r?.name)||bad56(r?.type)||bad56(r?.sha256)
      ||forged64(r?.name)||forged64(r?.type)
      ||(typeof r?.name==='string'&&r.name.trim().length>255))
      inconsistent=true;
    let name=forged64(r?.name)?'':oneLine(r?.name??'');
    if(/[/\\]/.test(name)){pathTraversalCount++;inconsistent=true;
      name=name.split(/[/\\]/).filter(Boolean).pop()||'';}
    if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
      .test(name.trim())){
      reservedNameCount++;inconsistent=true;}
    if(!name.trim())inconsistent=true;
    return {name,size:Math.max(0,Math.floor(rawSize)),
      type:forged64(r?.type)?''
        :oneLine(r?.type??'').trim().toLowerCase().slice(0,255),
      sha256:oneLine(r?.sha256??'').trim().toLowerCase()};});
  const totalBytes=clean.reduce((s,r)=>s+r.size,0);
  const sizes=[...clean.map(r=>r.size)].sort((a,b)=>a-b);
  const median=sizes.length%2?sizes[(sizes.length-1)/2]
    :Math.round((sizes[sizes.length/2-1]+sizes[sizes.length/2])/2);
  const largest=[...clean].sort((a,b)=>b.size-a.size)[0];
  const byHash=new Map();
  for(const r of clean){if(!r.sha256)continue;
    if(!byHash.has(r.sha256))byHash.set(r.sha256,[]);
    byHash.get(r.sha256).push(r);}
  const duplicateGroups=[...byHash.entries()]
    .filter(([,n])=>n.length>1)
    .map(([sha256,group])=>({sha256,names:group.map(r=>r.name),
      count:group.length,
      redundantBytes:group.reduce((s,r)=>s+r.size,0)
        -Math.max(...group.map(r=>r.size))}));
  if(duplicateGroups.some(g=>new Set(
      byHash.get(g.sha256).map(r=>r.size)).size>1))
    inconsistent=true;
  const nameKey=n=>n.normalize('NFC').trim().replace(/[. ]+$/,'').toLowerCase();
  const byName=new Map();
  for(const r of clean){const k=nameKey(r.name);if(!k)continue;
    byName.set(k,(byName.get(k)||0)+1);}
  const duplicateNames=[...byName.entries()].filter(([,n])=>n>1)
    .map(([name,count])=>({name,count}));
  const dupNameKeys=new Set(duplicateNames.map(d=>d.name));
  const validHash=r=>/^[0-9a-f]{64}$/.test(r.sha256);
  const hashedCount=clean.filter(r=>r.sha256).length;
  const validHashCount=clean.filter(validHash).length;
  if(hashedCount!==validHashCount)inconsistent=true;
  let callerMismatch=(callerCount!==null
      &&callerCount!==clean.length)
    ||(callerHashed!==null&&callerHashed!==hashedCount)
    ||(callerTotal!==null&&callerTotal!==totalBytes);
  if(callerMismatch)inconsistent=true;
  if(totalBytes>1099511627776)inconsistent=true;
  const empty=clean.filter(r=>r.size===0).map(r=>r.name);
  const extensionless=clean.filter(r=>!/\.[A-Za-z0-9]{1,10}$/.test(r.name))
    .map(r=>r.name);
  const largestSharePct=totalBytes?round(largest.size/totalBytes*100,1):0;
  const dupHashes=new Set(duplicateGroups.map(g=>g.sha256));
  const files=clean.map(r=>({...r,
    sharePct:totalBytes?round(r.size/totalBytes*100,1):0,
    empty:r.size===0,validSha256:validHash(r),
    duplicateName:dupNameKeys.has(nameKey(r.name)),
    duplicateContent:!!r.sha256&&dupHashes.has(r.sha256)}));
  const byExt=new Map();
  for(const r of clean){
    const m=/\.([A-Za-z0-9]{1,10})$/.exec(r.name);
    const ext=m?'.'+m[1].toLowerCase():'(none)';
    const cur=byExt.get(ext)||{extension:ext,count:0,bytes:0};
    cur.count++;cur.bytes+=r.size;byExt.set(ext,cur);
  }
  const byExtension=[...byExt.values()]
    .sort((a,b)=>b.bytes-a.bytes||b.count-a.count)
    .map(x=>({...x,sharePct:totalBytes?round(x.bytes/totalBytes*100,1):0}));
  const dis64=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  if(dis64(caller.totalMiB,round(totalBytes/1048576,3),0.0011)
    ||dis64(caller.totalGiB,round(totalBytes/1073741824,3),0.0011)
    ||dis64(caller.averageBytes,
      Math.round(totalBytes/clean.length),0)
    ||dis64(caller.medianBytes,median,0)
    ||dis64(caller.largestSharePct,largestSharePct,0.11)
    ||dis64(caller.extensionCount,byExtension.length,0)
    ||dis64(caller.validHashCount,validHashCount,0)
    ||dis64(caller.hashCoveragePct,
      round(hashedCount/clean.length*100,1),0.11)
    ||dis64(caller.duplicateFileCount,
      duplicateGroups.reduce((s,g)=>s+g.count,0),0)
    ||dis64(caller.redundantBytes,
      duplicateGroups.reduce((s,g)=>s+g.redundantBytes,0),0)
    ||dis64(caller.pathTraversalCount,pathTraversalCount,0)
    ||dis64(caller.reservedNameCount,reservedNameCount,0)
    ||'verdict' in caller||'reasons' in caller
    ||'inconsistentFacts' in caller||'callerMismatch' in caller
    ||rows.some((r,i)=>dis64(r?.sharePct,files[i].sharePct,0.11)
      ||(r?.empty!==undefined&&r.empty!==files[i].empty)
      ||(r?.validSha256!==undefined
        &&r.validSha256!==files[i].validSha256)
      ||(r?.duplicateName!==undefined
        &&r.duplicateName!==files[i].duplicateName)
      ||(r?.duplicateContent!==undefined
        &&r.duplicateContent!==files[i].duplicateContent))){
    callerMismatch=true;inconsistent=true;}
  const reasons=[];
  const shown=n=>String(n).replace(/[\r\n\t]+/g,' ');
  const brief=list=>list.slice(0,5).map(shown).join(', ')
    +(list.length>5?`, … (${list.length-5} more)`:'');
  if(empty.length)reasons.push(`Empty (0-byte) file(s): ${brief(empty)}.`);
  if(duplicateGroups.length)
    reasons.push(`${duplicateGroups.length} identical-content group(s) (same SHA-256): ${duplicateGroups.slice(0,5).map(g=>brief(g.names)).join('; ')}${duplicateGroups.length>5?`; … (${duplicateGroups.length-5} more group(s))`:''}.`);
  if(clean.length>1&&largestSharePct>50)
    reasons.push(`"${shown(largest.name)}" is ${largestSharePct}% of the total size — one file dominates this inventory.`);
  if(extensionless.length)
    reasons.push(`No file extension: ${brief(extensionless)} — recipients' systems may not know how to open them.`);
  if(duplicateNames.length)
    reasons.push(`Duplicate file name(s) (case-insensitive): ${duplicateNames.slice(0,5).map(d=>`${shown(d.name)} x${d.count}`).join(', ')}${duplicateNames.length>5?`, … (${duplicateNames.length-5} more)`:''} — recipients may overwrite one with another.`);
  if(pathTraversalCount)
    reasons.push(`${pathTraversalCount} file name(s) carried a path; only the basename is exported.`);
  if(reservedNameCount)
    reasons.push(`${reservedNameCount} file name(s) are Windows-reserved device names; recipients on Windows cannot save them as-is.`);
  if(inconsistent)
    reasons.push('Some inventory facts are impossible or absurd (non-number/fractional/negative/over-8-GiB sizes, unnamed/bidi/forged/over-long rows, a non-SHA-256 hash, caller copies disagreeing, a total over 1 TiB, or one hash claimed for different sizes); derived totals above use whole clamped sizes.');
  const hasWarnings=reasons.length>0;
  if(!hasWarnings){
    reasons.push(`${clean.length} file(s), ${totalBytes} bytes total (median ${median} bytes); no empty files, identical content or extensionless names found.`);
    reasons.push(`Passed: ${hashedCount}/${clean.length} file(s) carry a hash (${validHashCount} in SHA-256 format) and no name, size or content check failed.`);
  }
  const smallest=[...clean].sort((a,b)=>a.size-b.size)[0];
  return {files,byExtension,fileCount:clean.length,totalBytes,
    totalMiB:round(totalBytes/1048576,3),
    totalGiB:round(totalBytes/1073741824,3),
    averageBytes:Math.round(totalBytes/clean.length),medianBytes:median,
    largest:{name:largest.name,size:largest.size},largestSharePct,
    smallest:{name:smallest.name,size:smallest.size},
    extensionCount:byExtension.length,
    hashedCount,validHashCount,
    hashCoveragePct:round(hashedCount/clean.length*100,1),
    duplicateFileCount:duplicateGroups
      .reduce((s,g)=>s+g.count,0),
    redundantBytes:duplicateGroups
      .reduce((s,g)=>s+g.redundantBytes,0),
    duplicateNames,inconsistentFacts:inconsistent,callerMismatch,
    pathTraversalCount,reservedNameCount,
    filesShown:Math.min(clean.length,200),
    filesTruncated:Math.max(0,clean.length-200),
    emptyFiles:empty,extensionlessFiles:extensionless,duplicateGroups,
    verdict:inconsistent?'Warning — inconsistent inventory facts'
      :hasWarnings?'Warning':'Passed (inventory sanity checks)',
    reasons};
}

export function inventoryExports(rows,{generatedAt=null,...caller}={}){
  const a=inventoryAnalysis(rows,caller);
  const limitations='Extension grouping is by filename suffix only; type is the browser-reported MIME type, which can be empty or wrong. Identical content means identical SHA-256; nothing is merged or deleted.';
  const oneLine=v=>typeof v==='string'
    ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    :'';
  const stamp=oneLine(generatedAt).trim();
  generatedAt=/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
    .test(stamp)?null:stamp.slice(0,80)||null;
  return {analysis:a,
    // Round 25 pass 24: CSV joins the builder (the handler hand-rolled
    // CSV/JSON/Markdown without the verdict); exports use the cleaned
    // rows, never raw caller objects with extra fields.
    csv:toCsv(a.files.map(r=>({name:r.name,size_bytes:r.size,type:r.type,
      sha256:r.sha256,share_pct:r.sharePct,empty:r.empty,
      duplicate_content:r.duplicateContent,
      valid_sha256:r.validSha256,duplicate_name:r.duplicateName,
      total_gib:a.totalGiB,hash_coverage_pct:a.hashCoveragePct,
      redundant_bytes:a.redundantBytes,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      caller_mismatch:a.callerMismatch,file_count:a.fileCount,
      total_bytes:a.totalBytes,hashed_count:a.hashedCount,
      valid_hash_count:a.validHashCount,total_mib:a.totalMiB,
      average_bytes:a.averageBytes,median_bytes:a.medianBytes,
      largest_share_pct:a.largestSharePct,
      extension_count:a.extensionCount,
      duplicate_file_count:a.duplicateFileCount,
      path_traversal_count:a.pathTraversalCount,
      reserved_name_count:a.reservedNameCount,
      files_shown:a.filesShown,files_truncated:a.filesTruncated})),
      ['name','size_bytes','type','sha256','share_pct','empty',
       'duplicate_content','valid_sha256','duplicate_name','total_gib',
       'hash_coverage_pct','redundant_bytes','inconsistent_facts',
       'verdict','caller_mismatch','file_count','total_bytes',
       'hashed_count','valid_hash_count','total_mib','average_bytes',
       'median_bytes','largest_share_pct','extension_count',
       'duplicate_file_count','path_traversal_count',
       'reserved_name_count','files_shown','files_truncated']),
    txt:[`Finalora E06 — File Inventory`,
      `Files: ${a.fileCount} · Total: ${a.totalBytes} bytes (${a.totalGiB} GiB) · Average: ${a.averageBytes} bytes · Median: ${a.medianBytes} bytes · Hash coverage: ${a.hashCoveragePct}% · Redundant duplicate bytes: ${a.redundantBytes}`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...a.files.slice(0,200).map(r=>`${oneLine(r.name)}\t${r.size}\t${r.sha256}\t${oneLine(r.type)}`),
      ...(a.filesTruncated
        ?[`… ${a.filesTruncated} more file(s) in CSV/JSON (${a.fileCount} in total)`]:[]),
      '',limitations,''].join('\n'),
    markdown:['# Finalora E06 — File Inventory','',
      `- Generated: ${generatedAt||'—'}`,
      `- Files: ${a.fileCount} · Total: ${a.totalBytes} bytes (${a.totalGiB} GiB) · Average: ${a.averageBytes} bytes · Median: ${a.medianBytes} bytes · Hash coverage: ${a.hashCoveragePct}% · Redundant duplicate bytes: ${a.redundantBytes}`,
      `- Largest: ${mdSafe(a.largest.name)} (${a.largestSharePct}% of total) · Smallest: ${mdSafe(a.smallest.name)} (${a.smallest.size} bytes) · Extensions: ${a.extensionCount}`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      '## By extension','',
      ...a.byExtension.slice(0,50).map(x=>`- ${x.extension}: ${x.count} file(s), ${x.bytes} bytes (${x.sharePct}%)`),
      ...(a.byExtension.length>50
        ?[`- … ${a.byExtension.length-50} more extension(s) in JSON (${a.extensionCount} in total)`]:[]),
      '','## Files','',
      ...a.files.slice(0,200).map(r=>`- ${mdSafe(r.name)} — ${r.size} bytes (${r.sharePct}%)${r.sha256?' — `'+r.sha256.slice(0,16)+'…`':''}`),
      ...(a.filesTruncated
        ?[`- … ${a.filesTruncated} more file(s) in CSV/JSON (${a.fileCount} in total)`]:[]),
      '','## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora E06 File Inventory',generatedAt,
      ...a,limitations},null,2)};
}

// ---- Round 16 pass 15: V02/V04/V08/V12/A01/A06/C03/D05 --------------------
// Measured thinnest remaining handlers after passes 5-14 (C01/C02 are
// 2-line delegations to the shared 47-line validatorView, already
// deepened). Same rule: measured facts in, verdicts with reasons out;
// unknowns stay null and guidance is never presented as platform policy.

// ---- Round 17 pass 16: E12 client delivery report ------------------------
// Thinnest remaining delivery handler (warnings + HTML/MD/txt/JSON, no
// verdict or CSV). Facts are the measured hashes/sizes already computed.
// Round 43 pass 42 (E12): duplicate names are NFC/case/trailing-
// space-insensitive (as E06), same-hash-different-size rows,
// non-string names/client/project, non-number/fractional/absurd
// sizes and absurd legacy totals are inconsistent facts that
// downgrade Passed (previously a 1e15-byte file, NFC duplicates
// and boolean sizes passed clean); hash coverage, redundant
// duplicate bytes and GiB totals are derived, a Passed: reason
// is stated, and the generated stamp/hash lines are single-line.
// Round 73 pass 68 (E12): caller verdict/reasons/flag/summary
// copies that disagree and traversal/reserved row names
// downgrade (previously Passed); forged/bidi/control names,
// client/project, warnings, stamp and non-hex hashes drop
// whole (SECRET previously exported in every format); row and
// issue lists bounded with true counts.
// Round 55 pass 54 (E12): caller totals/lists that disagree with
// the rows (duplicate-name list may be the shell's exact-name
// subset), a legacy zero-byte total with unnamed empties,
// bidi/forged/over-long names, client/project or warnings, and
// unbounded warning lists downgrade (previously Passed); issue
// name lists are bounded with true counts in the fields.
const clean55=v=>typeof v!=='string'
  ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
  ?'':v.replace(/`/g,' ').trim();
export function deliveryReportAnalysis({fileCount,totalBytes,
    duplicateNames,duplicateContentCount,emptyFiles,warnings,
    client='',project='',rows=null,
    averageBytes:callerAvg,hashCoveragePct:callerCoverage,
    redundantDuplicateBytes:callerRedundant,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    totalMiB:callerMiB=null,totalGiB:callerGiB=null,
    duplicateContentFiles:callerDupFiles=null,
    sameHashDifferentSizeGroups:callerSameHash=null,
    warningCount:callerWarnCount=null,
    issueCount:callerIssueCount=null,emptyCount:callerEmptyCount=null,
    duplicateNameCount:callerDupNameCount=null,
    invalidHashCount:callerInvalid=null,
    largestFile:callerLargest=null,
    smallestFile:callerSmallest=null}={}){
  // Pass 27: when hashed rows are supplied every count is derived
  // from them (caller totals/names cannot hide duplicates, empty
  // files or invalid hashes); without rows, legacy caller facts are
  // sanitised and an empty warnings list cannot pass a report whose
  // own facts show issues.
  const line=v=>clean55(v);
  const badLabel=(v,max=300)=>v!==''&&v!==null&&v!==undefined
    &&(typeof v!=='string'||v.length>max
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*(passed|verdict)\s*:/i.test(v));
  const cleanList=v=>Array.isArray(v)
    ?[...new Set(v.map(x=>line(x).slice(0,500)).filter(Boolean))]
      .slice(0,100):[];
  let files=null,invalidHashes=0,inconsistent=false,
    sameHashDiffSize=0,redundantBytes=0,dupContentFiles=0,
    callerMismatch=false;
  if(warnings!==undefined&&(!Array.isArray(warnings)
      ||warnings.length>100
      ||(Array.isArray(warnings)&&warnings.some(w=>badLabel(w,500)))))
    inconsistent=true;
  if([duplicateNames,emptyFiles].some(v=>v!==undefined
      &&(!Array.isArray(v)
      ||(Array.isArray(v)&&v.some(x=>badLabel(x))))))
    inconsistent=true;
  if(Array.isArray(rows)&&rows.length>100000)inconsistent=true;
  if(Array.isArray(rows)&&rows.length){
    files=rows.map((x,i)=>{
      const size=Number(x?.size);
      if(!Number.isFinite(size)||size<0)
        throw new Error(`rows[${i}].size must be 0 or more.`);
      if(typeof x?.name!=='string'||typeof x?.size!=='number'
        ||size!==Math.floor(size)||size>1e12
        ||badLabel(x?.name)
        ||(typeof x?.name==='string'
          &&(x.name.includes('/')||x.name.includes('\\')
            ||WINDOWS_RESERVED.test(x.name.trim()))))
        inconsistent=true;
      const shaRaw=typeof x?.sha256==='string'
        ?x.sha256.trim().toLowerCase():'';
      const sha=/^[0-9a-f]+$/.test(shaRaw)?shaRaw:'';
      const hashValid=/^[0-9a-f]{64}$/.test(sha);
      if(!hashValid)invalidHashes++;
      return {name:line(x?.name).slice(0,300)||`file ${i+1}`,
        size:Math.floor(size),sha256:sha,hashValid};});
  }
  let n,bytes,dupNames,empty,dupGroups;
  if(files){
    n=files.length;bytes=files.reduce((a,x)=>a+x.size,0);
    const seen=new Set();dupNames=[];
    for(const x of files){
      const key=x.name.normalize('NFC').trim().toLowerCase();
      if(seen.has(key)&&!dupNames.includes(x.name))
        dupNames.push(x.name);
      seen.add(key);}
    empty=files.filter(x=>x.size===0).map(x=>x.name);
    const byHash=new Map();
    for(const x of files)if(x.hashValid){
      const g=byHash.get(x.sha256)||[];
      g.push(x);byHash.set(x.sha256,g);}
    const groups=[...byHash.values()].filter(g=>g.length>1);
    dupGroups=groups.length;
    dupContentFiles=groups.reduce((a,g)=>a+g.length,0);
    redundantBytes=groups.reduce((a,g)=>a
      +g.slice(1).reduce((s,x)=>s+x.size,0),0);
    sameHashDiffSize=groups.filter(g=>
      new Set(g.map(x=>x.size)).size>1).length;
    if(sameHashDiffSize)inconsistent=true;
    const callerDups=cleanList(duplicateNames);
    const callerEmpty=cleanList(emptyFiles);
    callerMismatch=(fileCount!==undefined
        &&fileCount!==n)
      ||(totalBytes!==undefined&&totalBytes!==bytes)
      ||(duplicateContentCount!==undefined
        &&duplicateContentCount!==dupGroups)
      ||(duplicateNames!==undefined
        &&callerDups.some(x=>!dupNames.includes(x)))
      ||(emptyFiles!==undefined
        &&(callerEmpty.length!==empty.length
        ||callerEmpty.some(x=>!empty.includes(x))))
      ||(callerAvg!==undefined&&callerAvg!==null
        &&callerAvg!==Math.round(bytes/n))
      ||(callerCoverage!==undefined&&callerCoverage!==null
        &&Math.abs(callerCoverage
          -round((n-invalidHashes)/n*100,1))>0.11)
      ||(callerRedundant!==undefined&&callerRedundant!==null
        &&callerRedundant!==redundantBytes);
    if(callerMismatch)inconsistent=true;
  }else{
    n=Math.floor(finite(fileCount,'fileCount'));
    bytes=Math.floor(finite(totalBytes,'totalBytes'));
    if(n<1)throw new Error('fileCount must be at least 1.');
    if(bytes<0)throw new Error('totalBytes cannot be negative.');
    dupNames=cleanList(duplicateNames);empty=cleanList(emptyFiles);
    dupGroups=Math.max(0,Math.floor(
      Number(duplicateContentCount??0)||0));
    if(typeof fileCount!=='number'||typeof totalBytes!=='number'
      ||fileCount!==n||totalBytes!==bytes||n>1e6||bytes>1e12
      ||dupGroups>Math.floor(n/2)||dupNames.length>n
      ||empty.length>n
      ||(duplicateContentCount!==undefined
        &&(typeof duplicateContentCount!=='number'
        ||duplicateContentCount!==dupGroups))
      ||(bytes===0&&empty.length<n)
      ||(bytes>0&&empty.length>=n))inconsistent=true;
  }
  if(badLabel(client)||badLabel(project))inconsistent=true;
  const clientS=line(client).slice(0,300),
    projectS=line(project).slice(0,300);
  const issues=[];
  if(!clientS)issues.push('Client name is empty.');
  if(!projectS)issues.push('Project name is empty.');
  const nameList=list=>list.length>5
    ?`${list.slice(0,5).join(', ')} and ${list.length-5} more`
    :list.join(', ');
  if(dupNames.length)
    issues.push(`Duplicate filenames: ${nameList(dupNames)}.`);
  if(dupGroups)
    issues.push(`${dupGroups} identical-content group(s) in this delivery.`);
  if(empty.length)
    issues.push(`Empty (0-byte) file(s): ${nameList(empty)}.`);
  if(invalidHashes)
    issues.push(`${invalidHashes} file(s) have no valid SHA-256 hash recorded.`);
  if(sameHashDiffSize)
    issues.push(`${sameHashDiffSize} identical-hash group(s) list different sizes — the same content cannot have two sizes; re-hash before delivering.`);
  if(callerMismatch)
    issues.push('Caller delivery totals or lists disagree with the hashed rows; the derived counts above replace them.');
  if(inconsistent&&!sameHashDiffSize)
    issues.push('Some delivery facts are inconsistent (non-string/control/bidi/forged/over-long names, client/project or warnings, non-number/fractional/absurd sizes, caller totals that disagree, or absurd totals); counts above are derived, not caller copies.');
  const callerWarns=cleanList(warnings);
  let warns=files?[...new Set([...issues,...callerWarns])]
    :callerWarns.length?callerWarns:issues;
  const largest=files?files.reduce((a,b)=>b.size>a.size?b:a):null;
  const reasons=[`${n} file(s), ${bytes} bytes total, hashed locally.`];
  if(largest)reasons.push(`Largest file is ${largest.name} at ${largest.size} bytes${bytes?` (${round(largest.size/bytes*100,1)}% of the delivery)`:''}; average ${Math.round(bytes/n)} bytes per file.`);
  reasons.push(...issues);
  if(!warns.length)
    reasons.push(`Passed: No empty files, duplicate names or identical content found, client/project are named, and ${files?`${n-invalidHashes} of ${n}`:'the listed'} file(s) carry a valid SHA-256 hash.`);
  const smallest=files?files.reduce((a,b)=>b.size<a.size?b:a):null;
  const largestFile=largest?{name:largest.name,size:largest.size,
    sharePct:bytes?round(largest.size/bytes*100,1):null}:null;
  const smallestFile=smallest
    ?{name:smallest.name,size:smallest.size}:null;
  let verdict=warns.length
    ?`Warning — ${warns.length} report issue(s) to review`
    :'Passed — delivery report clean';
  const fileCopy=(v,d)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='object'||v.name!==d.name
      ||v.size!==d.size
      ||('sharePct' in d&&v.sharePct!==undefined
        &&v.sharePct!==d.sharePct));
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch)
    ||(callerMiB!==null&&callerMiB!==round(bytes/1048576,3))
    ||(callerGiB!==null&&callerGiB!==round(bytes/1073741824,3))
    ||(callerDupFiles!==null&&callerDupFiles!==dupContentFiles)
    ||(callerSameHash!==null&&callerSameHash!==sameHashDiffSize)
    ||(callerWarnCount!==null&&callerWarnCount!==warns.length)
    ||(callerIssueCount!==null&&callerIssueCount!==issues.length)
    ||(callerEmptyCount!==null&&callerEmptyCount!==empty.length)
    ||(callerDupNameCount!==null
      &&callerDupNameCount!==dupNames.length)
    ||(callerInvalid!==null&&callerInvalid!==invalidHashes)
    ||fileCopy(callerLargest,largestFile)
    ||fileCopy(callerSmallest,smallestFile);
  if(copyMismatch){inconsistent=true;callerMismatch=true;
    const msg='Caller verdict/reasons/flag copies disagreed with the derived delivery facts; derived values above replace them.';
    issues.push(msg);
    if(!warns.includes(msg))warns=[...warns,msg];
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push(msg);
    verdict=`Warning — ${warns.length} report issue(s) to review`;}
  return {fileCount:n,totalBytes:bytes,
    totalMiB:round(bytes/1048576,3),
    totalGiB:round(bytes/1073741824,3),
    hashCoveragePct:files?round((n-invalidHashes)/n*100,1):null,
    duplicateContentFiles:dupContentFiles,
    redundantDuplicateBytes:redundantBytes,
    sameHashDifferentSizeGroups:sameHashDiffSize,
    inconsistentFacts:inconsistent,callerMismatch,
    warningCount:warns.length,
    smallestFile,averageBytes:Math.round(bytes/n),largestFile,
    duplicateNames:dupNames.slice(0,1000),
    duplicateNamesTruncated:Math.max(0,dupNames.length-1000),
    duplicateNameCount:dupNames.length,
    duplicateContentGroups:dupGroups,
    emptyFiles:empty.slice(0,1000),
    emptyFilesTruncated:Math.max(0,empty.length-1000),
    emptyCount:empty.length,invalidHashCount:invalidHashes,
    issueCount:issues.length,warnings:warns.slice(0,1000),
    client:clientS,project:projectS,verdict,reasons};
}

export function deliveryReportExports({rows=[],...input}={},
    {generatedAt=null}={}){
  if(!Array.isArray(rows))throw new Error('rows must be a list.');
  const a=deliveryReportAnalysis({...input,rows});
  const allFiles=rows.map((x,i)=>({name:clean55(x?.name).slice(0,300)
      ||`file ${i+1}`,
    size:Math.floor(Number(x?.size)||0),
    sha256:/^[0-9a-f]+$/i.test(String(x?.sha256??'').trim())
      ?String(x.sha256).trim().toLowerCase().slice(0,128):''}));
  const files=allFiles.slice(0,1000);
  const filesTruncated=Math.max(0,allFiles.length-1000);
  return reportExports({title:'Finalora E12 — Client Delivery Report',
    tool:'Finalora E12 Client Delivery Report',
    generatedAt:clean55(generatedAt).slice(0,300)||null,analysis:a,
    csv:toCsv(files.map(x=>({name:x.name,size_bytes:x.size,
      sha256:x.sha256,
      share_pct:a.totalBytes?round(x.size/a.totalBytes*100,1):'',
      empty:x.size===0,
      hash_valid:/^[0-9a-f]{64}$/.test(x.sha256),
      verdict:a.verdict,
      inconsistent_facts:a.inconsistentFacts,
      total_gib:a.totalGiB,hash_coverage_pct:a.hashCoveragePct,
      file_count:a.fileCount,total_bytes:a.totalBytes,
      average_bytes:a.averageBytes,empty_count:a.emptyCount,
      duplicate_name_count:a.duplicateNameCount,
      duplicate_content_groups:a.duplicateContentGroups,
      invalid_hash_count:a.invalidHashCount,
      redundant_duplicate_bytes:a.redundantDuplicateBytes,
      caller_mismatch:a.callerMismatch,
      issue_count:a.issueCount,warning_count:a.warningCount,
      files_truncated:filesTruncated})),
      ['name','size_bytes','sha256','share_pct','empty','hash_valid',
       'verdict','inconsistent_facts','total_gib',
       'hash_coverage_pct','file_count','total_bytes',
       'average_bytes','empty_count','duplicate_name_count',
       'duplicate_content_groups','invalid_hash_count',
       'redundant_duplicate_bytes','caller_mismatch','issue_count',
       'warning_count','files_truncated']),
    lines:[`Client: ${a.client||'—'} · Project: ${a.project||'—'}`,
      `Files: ${a.fileCount} · Total: ${a.totalBytes} bytes (${a.totalMiB} MiB / ${a.totalGiB} GiB) · Average: ${a.averageBytes} bytes · Hash coverage: ${a.hashCoveragePct??'—'}%`,
      `Largest: ${a.largestFile?a.largestFile.name:'—'} · Empty: ${a.emptyCount} · Duplicate names: ${a.duplicateNameCount} · Identical-content groups: ${a.duplicateContentGroups}`,
      `Files listed: ${files.length} of ${allFiles.length} · Inconsistent facts: ${a.inconsistentFacts}`],
    mdLines:[...files.slice(0,100)
        .map(x=>`- ${mdSafe(x.name)} — ${x.size} bytes — \`${x.sha256}\``),
      ...(allFiles.length>100
        ?[`- … (${allFiles.length-100} more file(s))`]:[])],
    extra:{filesTruncated},
    limitations:'Hashes verify file integrity; they do not prove ownership or authenticity. Sizes and hashes are measured locally in the browser; counts in this report are derived from the listed rows.'});
}
