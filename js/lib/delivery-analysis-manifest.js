// Delivery Studio analysis, lazy group (Round 29): E07 project manifest, E10 manifest comparison.
// Moved verbatim from analysis-delivery.js so tools/delivery.js can
// dynamically import only the group a tool needs, on file pick or
// tool open, instead of shipping every verdict/export builder with
// the studio. Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {round,mdSafe,numOrNull,reportExports} from './analysis-shared.js';

const DIFF_CHANGES=['Added','Removed','Changed','Unchanged',
  'Unknown (no hash)'];
// Round 36 pass 35 (E10): change re-derived from the hashes when both
// are present (a caller "Unchanged" cannot hide differing hashes),
// Added/Removed cross-checked against absent-side facts, sizeDelta
// and before/after counts and totals derived from the rows, whole
// non-negative sizes, single-line names, duplicate names flagged,
// passed-reason on Ready.
// Round 67 pass 62 (E10): caller verdict/summary/difference
// copies, string/absurd sizes, non-hex/over-long hashes,
// bidi/forged/traversal/over-long names and an empty-file
// digest at a non-zero size downgrade (previously Ready,
// SECRET/bidi exported raw); forged names/stamp dropped,
// exported row list bounded at 1,000 with true counts.
const EMPTY_SHA256='e3b0c44298fc1c149afbf4c8996fb924'
  +'27ae41e4649b934ca495991b7852b855';
export function manifestDiffAnalysis(rows,{beforeCount=null,
    afterCount=null,skipped=0,duplicates=0,oldTotalBytes=null,
    newTotalBytes=null,...caller}={}){
  if(!Array.isArray(rows))throw new Error('Rows must be a list.');
  if(rows.length>100000)
    throw new Error('Rows list is implausibly large.');
  const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
  let inconsistent=false,invalidNameCount=0,invalidHashCount=0;
  const sizeOf=v=>{if(v!==undefined&&v!==null
      &&typeof v!=='number')inconsistent=true;
    const n=numOrNull(v);
    if(n===null)return null;
    if(n<0||n!==Math.floor(n)||n>1e15){inconsistent=true;
      return n<0?null:Math.floor(n);}
    return n;};
  const hashOf=v=>{if(v!==undefined&&v!==null&&v!==''
      &&typeof v!=='string'){inconsistent=true;
      invalidHashCount++;return '';}
    const h=oneLine(v).toLowerCase();
    if(h&&(!/^[0-9a-f]+$/.test(h)||h.length>64)){
      inconsistent=true;invalidHashCount++;return '';}
    return h;};
  const seen=new Set();
  const clean=rows.map(r=>{
    const rawName=r?.name;
    if(rawName!==undefined&&rawName!==null
      &&(typeof rawName!=='string'
        ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
          .test(rawName)||rawName.length>255
        ||/^\s*-?\s*(passed|verdict)\s*:/i.test(rawName)
        ||rawName.split(/[\\/]/).includes('..')
        ||/^([a-z]:)?[\\/]/i.test(rawName.trim()))){
      inconsistent=true;invalidNameCount++;}
    let name=typeof rawName==='string'?rawName
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim().slice(0,255):'';
    if(/(passed|verdict)\s*:/i.test(name)
      ||/^(warning|failed|ready)\s*[:\u2014-]/i.test(name))
      name='';
    if(!name)inconsistent=true;
    const key=name.normalize('NFC').toLowerCase();
    if(name&&seen.has(key))inconsistent=true;
    seen.add(key);
    const oldSize=sizeOf(r?.oldSize),newSize=sizeOf(r?.newSize),
      oldHash=hashOf(r?.oldHash),newHash=hashOf(r?.newHash);
    if(r?.change!==undefined&&!DIFF_CHANGES.includes(r.change))
      inconsistent=true;
    let change=DIFF_CHANGES.includes(r?.change)?r.change
      :'Unknown (no hash)';
    if((oldHash===EMPTY_SHA256&&oldSize!==null&&oldSize!==0)
      ||(newHash===EMPTY_SHA256&&newSize!==null&&newSize!==0)
      ||(oldSize===0&&oldHash&&oldHash!==EMPTY_SHA256
        &&oldHash.length===64)
      ||(newSize===0&&newHash&&newHash!==EMPTY_SHA256
        &&newHash.length===64))inconsistent=true;
    if(oldHash&&newHash){
      const derived=oldHash===newHash?'Unchanged':'Changed';
      if(change!==derived)inconsistent=true;
      change=derived;
      if(oldHash===newHash&&oldSize!==null&&newSize!==null
          &&oldSize!==newSize)inconsistent=true;
    }else if(change==='Changed'||change==='Unchanged')
      inconsistent=true;
    if(change==='Added'&&(oldHash||oldSize!==null))
      inconsistent=true;
    if(change==='Removed'&&(newHash||newSize!==null))
      inconsistent=true;
    if(change==='Added'&&!newHash&&newSize===null)
      inconsistent=true;
    if(change==='Removed'&&!oldHash&&oldSize===null)
      inconsistent=true;
    const sizeDelta=oldSize!==null&&newSize!==null
      ?newSize-oldSize:null;
    const givenDelta=numOrNull(r?.sizeDelta);
    if(givenDelta!==null&&givenDelta!==sizeDelta)
      inconsistent=true;
    return {name,change,oldSize,newSize,sizeDelta,oldHash,newHash};});
  const count=c=>clean.filter(x=>x.change===c).length;
  const summary={added:count('Added'),removed:count('Removed'),
    changed:count('Changed'),unchanged:count('Unchanged'),
    unknown:count('Unknown (no hash)')};
  const wholeCount=v=>{if(v!==undefined&&v!==null
      &&typeof v!=='number')inconsistent=true;
    const n=numOrNull(v);
    if(n!==null&&(n<0||n!==Math.floor(n)))inconsistent=true;
    return Math.max(0,Math.floor(n??0));};
  const skip=wholeCount(skipped),dup=wholeCount(duplicates);
  const derivedBefore=clean.length-summary.added,
    derivedAfter=clean.length-summary.removed;
  for(const [given,derived] of [[beforeCount,derivedBefore],
      [afterCount,derivedAfter]]){
    if(given!==undefined&&given!==null
      &&typeof given!=='number')inconsistent=true;
    const n=numOrNull(given);
    if(n!==null&&n!==derived)inconsistent=true;}
  const totalFor=(side,change)=>{
    const relevant=clean.filter(x=>x.change!==change);
    return relevant.every(x=>x[side]!==null)
      ?relevant.reduce((n,x)=>n+x[side],0):null;};
  const derivedOld=totalFor('oldSize','Added'),
    derivedNew=totalFor('newSize','Removed');
  const totalOf=(given,derived)=>{
    if(given!==undefined&&given!==null
      &&typeof given!=='number')inconsistent=true;
    const n=numOrNull(given);
    if(n!==null&&(n<0||n!==Math.floor(n)))inconsistent=true;
    if(n!==null&&derived!==null&&n!==derived)inconsistent=true;
    return derived!==null?derived
      :n!==null&&n>=0?Math.floor(n):null;};
  const oldTotal=totalOf(oldTotalBytes,derivedOld),
    newTotal=totalOf(newTotalBytes,derivedNew);
  const delta=oldTotal!==null&&newTotal!==null
    &&derivedOld!==null&&derivedNew!==null?newTotal-oldTotal:null;
  const differences0=summary.added+summary.removed+summary.changed;
  const num62=(k,d,tol=0)=>caller[k]!==undefined
    &&(d===null||typeof caller[k]!=='number'
      ||Math.abs(caller[k]-d)>tol);
  const callerMismatch=['verdict','reasons','inconsistentFacts',
      'callerMismatch'].some(k=>k in caller)
    ||num62('differences',differences0)
    ||num62('comparedCount',clean.length)
    ||num62('totalDeltaBytes',delta)
    ||num62('totalDeltaPct',
      delta!==null&&oldTotal>0?round(delta/oldTotal*100,1):null,0.11)
    ||(caller.summary!==undefined&&(typeof caller.summary!=='object'
      ||caller.summary===null||Array.isArray(caller.summary)
      ||['added','removed','changed','unchanged','unknown']
        .some(k=>caller.summary[k]!==undefined
          &&caller.summary[k]!==summary[k])));
  if(callerMismatch)inconsistent=true;
  const reasons=[];
  if(summary.unknown)
    reasons.push(`${summary.unknown} file(s) have no hash on one or both sides, so changed-vs-unchanged cannot be told from these manifests.`);
  if(skip)reasons.push(`${skip} manifest entr(ies) had no usable name and were skipped.`);
  if(dup)reasons.push(`${dup} duplicate name entr(ies) overwrote earlier ones within a manifest — only the last was compared.`);
  if(delta!==null&&oldTotal>0)
    reasons.push(`Total size ${delta>=0?'+':''}${delta} bytes (${round(delta/oldTotal*100,1)}%) across entries with known sizes.`);
  else if(delta===null&&clean.length)
    reasons.push('Total size is not shown because at least one entry has no recorded size.');
  if(inconsistent)
    reasons.push('Some supplied comparison facts contradicted the rows (change labels vs hashes, size deltas, counts or totals); derived row values above replace the caller copies.');
  const differences=summary.added+summary.removed+summary.changed;
  const verdict=!clean.length?'Failed — neither manifest lists any files'
      :(summary.unknown||skip||dup)
        ?'Warning — comparison has blind spots'
      :inconsistent?'Warning — inconsistent manifest comparison facts'
      :differences?'Ready — differences measured'
      :'Ready — manifests match';
  if(verdict.startsWith('Ready'))
    reasons.push(differences
      ?`Passed: ${differences} difference(s) measured across ${clean.length} compared file(s) with hashes on both sides where needed.`
      :`Passed: all ${clean.length} compared file(s) have identical hashes on both sides.`);
  return {rows:clean.slice(0,1000),suppliedRowCount:clean.length,
    rowsTruncated:clean.length>1000,callerMismatch,
    invalidNameCount,invalidHashCount,
    summary,beforeCount:derivedBefore,
    afterCount:derivedAfter,skipped:skip,duplicates:dup,
    oldTotalBytes:oldTotal,newTotalBytes:newTotal,
    totalDeltaBytes:delta,
    totalDeltaPct:delta!==null&&oldTotal>0
      ?round(delta/oldTotal*100,1):null,
    differences,comparedCount:clean.length,
    inconsistentFacts:inconsistent,verdict,reasons};
}

export function manifestDiffExports(rows,opts={}){
  const {generatedAt=null,...rest}=opts;
  const a=manifestDiffAnalysis(rows,rest);
  const stamp=typeof generatedAt==='string'?generatedAt
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim():'';
  const cleanStamp=/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
    .test(stamp)?null:stamp.slice(0,80)||null;
  const shown=a.rows.filter(r=>r.change!=='Unchanged').slice(0,500);
  const nonUnchanged=a.comparedCount-a.summary.unchanged;
  const limitations='Comparison is only as complete as the two manifests: files absent from both, and entries without hashes, cannot be judged. Hash equality means identical bytes were recorded, not that either copy is authentic.';
  return {analysis:a,
    csv:toCsv(a.rows.map(x=>({change:x.change,name:x.name,
      size_before:x.oldSize??'',size_after:x.newSize??'',
      size_delta:x.sizeDelta??'',sha256_before:x.oldHash,
      sha256_after:x.newHash,compared_count:a.comparedCount,
      differences:a.differences,
      supplied_row_count:a.suppliedRowCount,
      rows_truncated:a.rowsTruncated,
      caller_mismatch:a.callerMismatch,
      invalid_name_count:a.invalidNameCount,
      invalid_hash_count:a.invalidHashCount,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['change','name','size_before','size_after','size_delta',
       'sha256_before','sha256_after','compared_count','differences',
       'supplied_row_count','rows_truncated','caller_mismatch',
       'invalid_name_count','invalid_hash_count',
       'inconsistent_facts','verdict']),
    json:JSON.stringify({tool:'Finalora E10 Manifest Comparison',
      generatedAt:cleanStamp,
      summary:a.summary,beforeCount:a.beforeCount,
      afterCount:a.afterCount,skipped:a.skipped,duplicates:a.duplicates,
      oldTotalBytes:a.oldTotalBytes,newTotalBytes:a.newTotalBytes,
      totalDeltaBytes:a.totalDeltaBytes,totalDeltaPct:a.totalDeltaPct,
      comparedCount:a.comparedCount,differences:a.differences,
      suppliedRowCount:a.suppliedRowCount,
      rowsTruncated:a.rowsTruncated,callerMismatch:a.callerMismatch,
      invalidNameCount:a.invalidNameCount,
      invalidHashCount:a.invalidHashCount,
      inconsistentFacts:a.inconsistentFacts,verdict:a.verdict,
      reasons:a.reasons,changes:a.rows,limitations},null,2),
    txt:['Finalora E10 — Manifest Comparison',
      `Added: ${a.summary.added} · Removed: ${a.summary.removed} · Changed: ${a.summary.changed} · Unchanged: ${a.summary.unchanged} · Unknown: ${a.summary.unknown}`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...shown.map(r=>`${r.change}: ${r.name}`),
      ...(nonUnchanged>shown.length
        ?[`…and ${nonUnchanged-shown.length} more difference(s) in the JSON/CSV.`]:[]),
      '',limitations,''].join('\n'),
    markdown:['# Finalora E10 — Manifest Comparison','',
      `- Generated: ${cleanStamp||'—'}`,
      `- Added: ${a.summary.added} · Removed: ${a.summary.removed} · Changed: ${a.summary.changed} · Unchanged: ${a.summary.unchanged} · Unknown: ${a.summary.unknown}`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      '| Change | File | Size before | Size after |','|---|---|---:|---:|',
      ...shown.map(r=>`| ${r.change} | ${mdSafe(r.name)} | ${r.oldSize??'—'} | ${r.newSize??'—'} |`),
      '', '## Limitations','',limitations,''].join('\n')};
}

// ---- Round 23 pass 22: E07 manifest verdict + report ----------------------
// Thinnest delivery handler left (warnings + manifest JSON/CSV/sums, no
// verdict/reasons and no Markdown/txt report). Facts are the hashed rows
// already measured; project/version are the user's own labels, stated
// empty when empty, never silently filled.
// Round 35 pass 34: whole-byte sizes, single-line name/type/project/
// version, duplicate names case-insensitive, hashes case-normalised
// (same hash at different sizes is contradictory, not identical
// content), unnamed files downgrade, passed-reason on Ready.
const oneLine35=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 49 pass 48 (E07): string sizes, numeric/control labels
// and a 1e15-byte file previously Ready; duplicate/empty name
// lists in reasons are bounded (5 + count); MiB/median/hashed
// share derived. Coerced label text is kept but flagged.
// Round 53 pass 52 (E07): a non-hex or over-64-char hash, a
// 64-hex empty-file hash recorded at a non-zero size (or another
// digest at 0 bytes), forged Passed:/Verdict: or over-255-char
// name/type/project/version labels and NFC-equivalent duplicate
// names downgrade (previously Ready, long labels exported raw);
// invalid-hash/label-issue counts and total GiB derived.
const clean49=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
const badStr49=v=>v!==undefined&&v!==null
  &&(typeof v!=='string'||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v));
const labelBad53=v=>badStr49(v)
  ||(typeof v==='string'&&(v.length>255
    ||/^\s*-?\s*(passed|verdict)\s*:/i.test(v)));
// Round 74 pass 69 (E07): caller verdict/reasons/flag/
// identical/contradictory/smallest/invalid-hash/label-issue/
// duplicate/empty counts and largest/duplicate/empty lists
// that disagree downgrade (previously Ready); forged/bidi/
// control name/type/project/version/stamp and a non-hex hash
// drop whole (SECRET previously exported); exported file
// list bounded at 1,000 with true counts, markdown bounded
// at 100. Short hex hash tokens stay legitimate (pinned).
// Round 64 pass 59 (E07): caller count/total/share/hash-count
// copies that disagree and traversal/absolute/reserved file
// names downgrade (previously Ready); forged project/version/
// stamp labels stripped, duplicate/empty name lists bounded in
// exports with true counts.
export function manifestAnalysis(rows,{project='',version='',
    fileCount:callerCount=null,totalBytes:callerTotal=null,
    hashedCount:callerHashed=null,unhashedFiles:callerUnhashed=null,
    unnamedFiles:callerUnnamed=null,
    duplicateNames:callerDupNames=null,
    identicalContentGroups:callerIdentical=null,
    emptyFiles:callerEmpty=null,averageBytes:callerAverage=null,
    medianBytes:callerMedian=null,totalMiB:callerMiB=null,
    totalGiB:callerGiB=null,hashedPct:callerHashedPct=null,
    emptyPct:callerEmptyPct=null,typeCount:callerTypeCount=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    identicalFileCount:callerIdenticalFiles=null,
    contradictoryHashGroups:callerContradictory=null,
    smallestBytes:callerSmallest=null,
    invalidHashCount:callerInvalidHash=null,
    labelIssueCount:callerLabelIssues=null,
    duplicateNameCount:callerDupNameCount=null,
    emptyFileCount:callerEmptyCount=null,
    largest:callerLargest=null}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('Rows must be a non-empty list.');
  if(rows.length>100000)
    throw new Error('Rows list is implausibly large.');
  let inconsistent=false,labelIssueCount=0,invalidHashCount=0;
  const rawHashes69=[];
  const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  const clean=rows.map((r,i)=>{
    const size=Number(r?.size);
    if(!Number.isFinite(size)||size<0)
      throw new Error(`rows[${i}].size must be 0 or more.`);
    if(labelBad53(r?.name)||labelBad53(r?.type))labelIssueCount++;
    const rawName=typeof r?.name==='string'?r.name:'';
    if(/(^|[\\/])\.\.([\\/]|$)/.test(rawName)
        ||/^[a-z]:[\\/]/i.test(rawName)||rawName.startsWith('/')
        ||rawName.startsWith('\\\\')
        ||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i
          .test(rawName.split(/[\\/]/).pop()||'')){
      inconsistent=true;labelIssueCount++;}
    if(size!==Math.floor(size)||typeof r?.size!=='number'
      ||size>8589934592||labelBad53(r?.name)||labelBad53(r?.type)
      ||badStr49(r?.sha256))inconsistent=true;
    const hashRaw=clean49(r?.sha256).toLowerCase();
    let hash=/^[0-9a-f]+$/.test(hashRaw)&&hashRaw.length<=64
      ?hashRaw:'';
    if(hashRaw&&!hash){inconsistent=true;invalidHashCount++;}
    if(hash&&((size===0&&hash.length===64&&hash!==EMPTY)
      ||(size>0&&hash===EMPTY))){
      inconsistent=true;invalidHashCount++;hash='';}
    rawHashes69.push(hashRaw);
    const drop69=v=>typeof v==='string'&&labelBad53(v)
      ?'':clean49(v).slice(0,255);
    return {name:drop69(r?.name),
      size:Math.floor(size),
      type:drop69(r?.type),sha256:hash};
  });
  const seen=new Set(),dupNames=[];
  for(const r of clean){
    const k=r.name.normalize('NFC').trim().toLowerCase();
    if(k&&seen.has(k)&&!dupNames.some(
      n=>n.normalize('NFC').trim().toLowerCase()===k))
      dupNames.push(r.name);
    seen.add(k);}
  const byHash=new Map();
  clean.forEach((r,i)=>{const h=rawHashes69[i];if(!h)return;
    if(!byHash.has(h))byHash.set(h,[]);
    byHash.get(h).push(r);});
  const dupHash=[...byHash.values()].filter(n=>n.length>1);
  const contradictory=dupHash.filter(n=>
    new Set(n.map(r=>r.size)).size>1);
  if(contradictory.length)inconsistent=true;
  const identical=dupHash.filter(n=>
    new Set(n.map(r=>r.size)).size===1);
  const identicalGroups=identical.length;
  const emptyFiles=clean.filter(r=>r.size===0).map(r=>r.name);
  const unhashed=clean.filter(r=>!r.sha256).length;
  const unnamed=clean.filter(r=>!r.name).length;
  const totalBytes=clean.reduce((n,r)=>n+r.size,0);
  const largest=[...clean].sort((a,b)=>b.size-a.size)[0];
  if(labelBad53(project)||labelBad53(version)){
    inconsistent=true;labelIssueCount++;}
  const proj=typeof project==='string'&&labelBad53(project)
      ?'':clean49(project).slice(0,255),
    ver=typeof version==='string'&&labelBad53(version)
      ?'':clean49(version).slice(0,255);
  const median64=(()=>{const s=clean.map(r=>r.size)
    .sort((a,b)=>a-b);return s[Math.floor(s.length/2)];})();
  const typeCount64=new Set(clean.map(r=>r.type.toLowerCase())
    .filter(Boolean)).size;
  const dis64=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const listMismatch=(v,d)=>v!==null&&v!==undefined
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>x!==d[i]));
  let callerMismatch=dis64(callerCount,clean.length,0)
    ||dis64(callerTotal,totalBytes,0)
    ||dis64(callerHashed,clean.length-unhashed,0)
    ||dis64(callerUnhashed,unhashed,0)
    ||dis64(callerUnnamed,unnamed,0)
    ||dis64(callerIdentical,identicalGroups,0)
    ||dis64(callerAverage,round(totalBytes/clean.length,1),0.11)
    ||dis64(callerMedian,median64,0)
    ||dis64(callerMiB,round(totalBytes/1048576,3),0.0011)
    ||dis64(callerGiB,round(totalBytes/1073741824,4),0.00011)
    ||dis64(callerHashedPct,
      round((clean.length-unhashed)/clean.length*100,1),0.11)
    ||dis64(callerEmptyPct,
      round(emptyFiles.length/clean.length*100,1),0.11)
    ||dis64(callerTypeCount,typeCount64,0)
    ||listMismatch(callerDupNames,dupNames)
    ||listMismatch(callerEmpty,emptyFiles);
  if(callerMismatch)inconsistent=true;
  const brief=list=>list.slice(0,5).join(', ')
    +(list.length>5?`, … (${list.length-5} more)`:'');
  const reasons=[`${clean.length} file(s), ${totalBytes} bytes total, hashed locally.`];
  if(dupNames.length)
    reasons.push(`Duplicate filename(s): ${brief(dupNames)} — manifest comparison (E10) is ambiguous until renamed.`);
  if(identicalGroups)
    reasons.push(`${identicalGroups} identical-content group(s) — same bytes under different names.`);
  if(contradictory.length)
    reasons.push(`${contradictory.length} hash(es) are recorded at different file sizes, which identical bytes cannot do; those rows are not counted as identical content.`);
  if(emptyFiles.length)
    reasons.push(`Empty (0-byte) file(s): ${brief(emptyFiles)}.`);
  if(unhashed)
    reasons.push(`${unhashed} file(s) have no SHA-256 recorded — the manifest cannot verify them.`);
  if(unnamed)
    reasons.push(`${unnamed} file(s) have no name — the manifest cannot identify them.`);
  if(inconsistent&&!contradictory.length)
    reasons.push('Some supplied manifest facts were fractional, non-numeric, control-bearing, or beyond the 8 GiB per-file limit; whole single-line values above replace the caller copies.');
  if(!proj)reasons.push('Project name is empty — the manifest will carry a blank project.');
  if(!ver)reasons.push('Version is empty — the manifest will carry a blank version.');
  let verdict=dupNames.length||unhashed||unnamed
      ?'Warning — manifest has ambiguity to review'
      :inconsistent?'Warning — inconsistent manifest facts'
      :identicalGroups||emptyFiles.length||!proj||!ver
        ?'Warning — manifest ready, with notes'
        :'Ready — manifest clean';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${clean.length} named file(s) hashed for ${proj} ${ver}, with no duplicate names, identical content or empty files.`);
  const disB69=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const largest69={name:largest.name,size:largest.size,
    sharePct:totalBytes?round(largest.size/totalBytes*100,1):null};
  const copyMismatch69=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB69(callerInc,inconsistent)
    ||disB69(callerMismatchCopy,callerMismatch)
    ||dis64(callerIdenticalFiles,
      identical.reduce((s,n)=>s+n.length,0),0)
    ||dis64(callerContradictory,contradictory.length,0)
    ||dis64(callerSmallest,Math.min(...clean.map(r=>r.size)),0)
    ||dis64(callerInvalidHash,invalidHashCount,0)
    ||dis64(callerLabelIssues,labelIssueCount,0)
    ||dis64(callerDupNameCount,dupNames.length,0)
    ||dis64(callerEmptyCount,emptyFiles.length,0)
    ||(callerLargest!==null&&callerLargest!==undefined
      &&(typeof callerLargest!=='object'
        ||callerLargest.name!==largest69.name
        ||callerLargest.size!==largest69.size
        ||callerLargest.sharePct!==largest69.sharePct));
  if(copyMismatch69){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived manifest facts; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent manifest facts';}
  return {project:proj,version:ver,fileCount:clean.length,totalBytes,
    largest:{name:largest.name,size:largest.size,
      sharePct:totalBytes?round(largest.size/totalBytes*100,1):null},
    averageBytes:round(totalBytes/clean.length,1),
    duplicateNames:dupNames,identicalContentGroups:identicalGroups,
    identicalFileCount:identical.reduce((s,n)=>s+n.length,0),
    contradictoryHashGroups:contradictory.length,
    emptyFiles,unhashedFiles:unhashed,unnamedFiles:unnamed,
    hashedCount:clean.length-unhashed,files:clean,
    totalMiB:round(totalBytes/1048576,3),
    medianBytes:(()=>{const s=clean.map(r=>r.size)
      .sort((a,b)=>a-b);return s[Math.floor(s.length/2)];})(),
    smallestBytes:Math.min(...clean.map(r=>r.size)),
    hashedPct:round((clean.length-unhashed)/clean.length*100,1),
    emptyPct:round(emptyFiles.length/clean.length*100,1),
    typeCount:new Set(clean.map(r=>r.type.toLowerCase())
      .filter(Boolean)).size,
    invalidHashCount,labelIssueCount,callerMismatch,
    duplicateNameCount:dupNames.length,
    emptyFileCount:emptyFiles.length,
    totalGiB:round(totalBytes/1073741824,4),
    inconsistentFacts:inconsistent,verdict,reasons};
}

export function manifestReportExports(rows,{project='',version='',
    generatedAt=null,...caller}={}){
  const a0=manifestAnalysis(rows,{project,version,...caller});
  const a={...a0,files:a0.files.slice(0,1000),
    filesTruncated:Math.max(0,a0.fileCount-1000),
    duplicateNames:a0.duplicateNames.slice(0,100),
    emptyFiles:a0.emptyFiles.slice(0,100)};
  const dupKeys=new Set(a.duplicateNames.map(
    n=>n.normalize('NFC').trim().toLowerCase()));
  const identicalHashes=new Set(a.files
    .filter(r=>r.sha256&&a.files.some(x=>x!==r
      &&x.sha256===r.sha256&&x.size===r.size))
    .map(r=>r.sha256));
  return reportExports({title:'Finalora E07 — Project Manifest Report',
    tool:'Finalora E07 Project Manifest',
    generatedAt:typeof generatedAt!=='string'
      ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
      ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(generatedAt)
      ?null:clean49(generatedAt).slice(0,300)||null,
    analysis:a,
    csv:toCsv(a.files.map(r=>({name:r.name,size_bytes:r.size,
      type:r.type,sha256:r.sha256,
      share_pct:a.totalBytes?round(r.size/a.totalBytes*100,1):'',
      duplicate_name:dupKeys.has(
        r.name.normalize('NFC').trim().toLowerCase()),
      identical_content:identicalHashes.has(r.sha256),
      total_mib:a.totalMiB,median_bytes:a.medianBytes,
      hashed_pct:a.hashedPct,empty_pct:a.emptyPct,
      type_count:a.typeCount,invalid_hash_count:a.invalidHashCount,
      label_issue_count:a.labelIssueCount,total_gib:a.totalGiB,
      caller_mismatch:a.callerMismatch,
      duplicate_name_count:a.duplicateNameCount,
      files_truncated:a.filesTruncated,
      empty_file_count:a.emptyFileCount,
      hashed_count:a.hashedCount,unhashed_files:a.unhashedFiles,
      unnamed_files:a.unnamedFiles,
      identical_content_groups:a.identicalContentGroups,
      average_bytes:a.averageBytes,smallest_bytes:a.smallestBytes,
      project:a.project,version:a.version,
      file_count:a.fileCount,total_bytes:a.totalBytes,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['name','size_bytes','type','sha256','share_pct',
       'duplicate_name','identical_content','total_mib',
       'median_bytes','hashed_pct','empty_pct','type_count',
       'invalid_hash_count','label_issue_count','total_gib',
       'caller_mismatch','duplicate_name_count','files_truncated',
       'empty_file_count',
       'hashed_count','unhashed_files','unnamed_files',
       'identical_content_groups','average_bytes','smallest_bytes',
       'project','version',
       'file_count','total_bytes','inconsistent_facts','verdict']),
    lines:[`Project: ${a.project||'—'} · Version: ${a.version||'—'}`,
      `Files: ${a.fileCount} · Total: ${a.totalBytes} bytes · Largest: ${a.largest.name} (${a.largest.size} bytes, ${a.largest.sharePct??'—'}%)`,
      `Hashed: ${a.hashedCount}/${a.fileCount} · Duplicate names: ${a.duplicateNameCount} · Identical-content groups: ${a.identicalContentGroups}`],
    mdLines:['','| File | Size | SHA-256 |','|---|---|---|',
      ...a.files.slice(0,100).map(r=>`| ${mdSafe(r.name)} | ${r.size} | \`${r.sha256}\` |`),
      ...(a.fileCount>100
        ?[`… and ${a.fileCount-100} more file(s)`]:[])],
    limitations:'Hashes verify file integrity against this manifest; they do not prove ownership or authenticity. Keep the manifest JSON with the delivery for E10 comparisons.'});
}
