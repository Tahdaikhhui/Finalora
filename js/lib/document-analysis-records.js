// Document Studio analysis, lazy group (Round 29): D09 text, D10 checklist, D11 inventory.
// Moved verbatim from analysis-document.js so tools/document.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';

// Round 35 pass 34 (D11): whole-byte sizes, single-line
// name/type/modified, hashes case-normalised (same hash at
// different sizes is contradictory and cannot claim reclaimable
// duplicates; missing hashes mean duplicates are unknown, not
// absent), passed-reason on Ready.
const oneLine35=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 70 pass 65 (D11): caller verdict/reasons/flag and
// total/median/share/duplicate/extension copies (top-level and
// per-row) that disagree, forged/bidi/control/over-long names
// and types, path-traversal and Windows-reserved names and
// invalid/future modified stamps downgrade (previously Ready,
// forged/traversal text exported raw); forged/bidi name/type
// drop whole, traversal exports as basename only, invalid
// stamps drop, file/extension/duplicate/zero-byte lists bound
// with true counts, forged/bidi stamp drops whole. Document
// text fields are never exported.
export function documentInventoryAnalysis(rows,caller={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('rows must be a non-empty list.');
  if(rows.length>100000)
    throw new Error('rows list is implausibly large.');
  // Round 45 pass 44: non-number/absurd sizes, non-string/
  // control-char name/type/modified/hash, over-long hashes,
  // future modification dates, empty-hash/size contradictions,
  // duplicate (NFC/case-insensitive) names and unnamed files
  // downgrade Ready; GiB/median/hashed-share facts are derived.
  // Document text is never accepted or exported — names only.
  const ctrl=/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
  const forged65=v=>typeof v==='string'
    &&/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(v);
  const strip=v=>typeof v==='string'?v.trim():'';
  const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  let inconsistent=false;
  let pathTraversalCount=0,reservedNameCount=0,nameIssueCount=0,
    typeIssueCount=0,invalidModifiedCount=0;
  const clean=rows.map((r,i)=>{
    const sizeRaw=finite(r?.size,`rows[${i}].size`);
    if(sizeRaw<0)throw new Error(`rows[${i}].size must be 0 or more.`);
    if(typeof r?.size!=='number'||sizeRaw!==Math.floor(sizeRaw)
      ||sizeRaw>8589934592)inconsistent=true;
    const hashRaw=typeof r?.sha256==='string'
      ?r.sha256.trim().toLowerCase():'';
    const hashBad=hashRaw.length>64||ctrl.test(hashRaw)
      ||/[\s`|]/.test(hashRaw);
    const hash=hashRaw&&!hashBad?hashRaw:'';
    if(hashBad
      ||(r?.sha256!==null&&r?.sha256!==undefined&&r?.sha256!==''
        &&typeof r.sha256!=='string')
      ||(/^[0-9a-f]{64}$/.test(hash)
        &&((sizeRaw===0&&hash!==EMPTY)
          ||(sizeRaw>0&&hash===EMPTY))))
      inconsistent=true;
    let modified=strip(r?.modified);
    if(modified&&(typeof r.modified!=='string'||ctrl.test(modified)
        ||forged65(modified)||Number.isNaN(Date.parse(modified))
        // 7-day clock-skew tolerance; far-future dates are facts
        // no real file clock can produce.
        ||Date.parse(modified)>Date.now()+7*86400000)){
      inconsistent=true;invalidModifiedCount++;modified='';}
    if(r?.modified!==null&&r?.modified!==undefined
      &&r?.modified!==''&&typeof r.modified!=='string'){
      inconsistent=true;invalidModifiedCount++;modified='';}
    let name=strip(r?.name);
    if(name&&(typeof r.name!=='string'||ctrl.test(name)
        ||forged65(name))){
      inconsistent=true;nameIssueCount++;name='';}
    if(r?.name!==null&&r?.name!==undefined&&r?.name!==''
      &&typeof r.name!=='string'){
      inconsistent=true;nameIssueCount++;name='';}
    if(name.length>255){
      inconsistent=true;nameIssueCount++;name=name.slice(0,255);}
    if(/[/\\]/.test(name)){pathTraversalCount++;inconsistent=true;
      name=name.split(/[/\\]/).filter(Boolean).pop()||'';}
    if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(name)){
      reservedNameCount++;inconsistent=true;}
    let type=strip(r?.type);
    if(type&&(typeof r.type!=='string'||ctrl.test(type)
        ||forged65(type)||type.length>255)){
      inconsistent=true;typeIssueCount++;type='';}
    if(r?.type!==null&&r?.type!==undefined&&r?.type!==''
      &&typeof r.type!=='string'){
      inconsistent=true;typeIssueCount++;type='';}
    return {name:name||'(unnamed)',
      size:Math.floor(sizeRaw),
      type:type||'unknown',modified,sha256:hash};});
  const totalBytes=clean.reduce((s,r)=>s+r.size,0);
  const byExt=new Map(),byHash=new Map();
  for(const r of clean){
    const dot=r.name.lastIndexOf('.');
    let ext=dot>0?r.name.slice(dot+1).toLowerCase()||'(none)':'(none)';
    if(ext!=='(none)'&&(ext.length>20||!/^[a-z0-9][a-z0-9+-]*$/.test(ext))){
      ext='(other)';inconsistent=true;}
    const e=byExt.get(ext)||{extension:ext,count:0,bytes:0};
    e.count++;e.bytes+=r.size;byExt.set(ext,e);
    if(r.sha256){if(!byHash.has(r.sha256))byHash.set(r.sha256,[]);
      byHash.get(r.sha256).push(r);}
  }
  const dupRows=[...byHash.entries()].filter(([,n])=>n.length>1);
  const contradictory=dupRows.filter(([,n])=>
    new Set(n.map(r=>r.size)).size>1);
  if(contradictory.length)inconsistent=true;
  const duplicateGroupsFull=dupRows
    .filter(([,n])=>new Set(n.map(r=>r.size)).size===1)
    .map(([sha256,n])=>({sha256,names:n.map(r=>r.name)}));
  const duplicateGroups=duplicateGroupsFull.slice(0,100)
    .map(g=>({sha256:g.sha256,names:g.names.slice(0,50)}));
  const duplicateBytes=duplicateGroupsFull.reduce((s,g)=>{
    const one=clean.find(r=>r.sha256===g.sha256)?.size||0;
    return s+one*(g.names.length-1);},0);
  const duplicateFileCount=duplicateGroupsFull
    .reduce((s,g)=>s+g.names.length,0);
  const zeroByte=clean.filter(r=>r.size===0).map(r=>r.name);
  const unknownType=clean.filter(r=>r.type==='unknown').length;
  const unhashed=clean.filter(r=>!r.sha256).length;
  const unnamed=clean.filter(r=>r.name==='(unnamed)').length;
  const seenNames=new Map();
  for(const r of clean){
    if(r.name==='(unnamed)')continue;
    const k=r.name.normalize('NFC').toLowerCase();
    seenNames.set(k,(seenNames.get(k)||0)+1);}
  const duplicateNames=[...seenNames.entries()]
    .filter(([,n])=>n>1).map(([name])=>name);
  const duplicateNameCount=duplicateNames
    .reduce((s,name)=>s+seenNames.get(name)-1,0);
  const sizes=[...clean].map(r=>r.size).sort((a,b)=>a-b);
  const medianBytes=sizes.length%2
    ?sizes[(sizes.length-1)/2]
    :(sizes[sizes.length/2-1]+sizes[sizes.length/2])/2;
  const largest=[...clean].sort((a,b)=>b.size-a.size)[0];
  const c=caller&&typeof caller==='object'?caller:{};
  const dis65=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const dupNameSet=new Set(duplicateGroupsFull
    .flatMap(g=>g.names));
  const callerMismatch=['verdict','reasons','inconsistentFacts',
      'callerMismatch'].some(k=>k in c)
    ||dis65(c.fileCount,clean.length,0)
    ||dis65(c.totalBytes,totalBytes,0)
    ||dis65(c.totalMiB,round(totalBytes/1048576,3),0.0011)
    ||dis65(c.totalGiB,round(totalBytes/1073741824,3),0.0011)
    ||dis65(c.hashedCount,clean.length-unhashed,0)
    ||dis65(c.unhashedCount,unhashed,0)
    ||dis65(c.hashedPct,
      round((clean.length-unhashed)/clean.length*100,1),0.11)
    ||dis65(c.medianBytes,medianBytes,0)
    ||dis65(c.smallestBytes,sizes[0],0)
    ||dis65(c.averageBytes,round(totalBytes/clean.length,1),0.11)
    ||dis65(c.duplicateBytes,duplicateBytes,0)
    ||dis65(c.duplicateFileCount,duplicateFileCount,0)
    ||dis65(c.duplicateGroupCount,duplicateGroupsFull.length,0)
    ||dis65(c.duplicateNameCount,duplicateNameCount,0)
    ||dis65(c.unknownTypeCount,unknownType,0)
    ||dis65(c.unnamedCount,unnamed,0)
    ||dis65(c.zeroByteCount,zeroByte.length,0)
    ||dis65(c.contradictoryHashGroups,contradictory.length,0)
    ||dis65(c.extensionCount,byExt.size,0)
    ||dis65(c.pathTraversalCount,pathTraversalCount,0)
    ||dis65(c.reservedNameCount,reservedNameCount,0)
    ||dis65(c.nameIssueCount,nameIssueCount,0)
    ||dis65(c.typeIssueCount,typeIssueCount,0)
    ||dis65(c.invalidModifiedCount,invalidModifiedCount,0)
    ||dis65(c.filesTruncated,Math.max(0,clean.length-200),0)
    ||dis65(c.largestSharePct,totalBytes
      ?round(largest.size/totalBytes*100,1):null,0.11)
    ||dis65(c.reclaimablePct,totalBytes
      ?round(duplicateBytes/totalBytes*100,1):null,0.11)
    ||rows.some((r,i)=>dis65(r?.sharePct,totalBytes
        ?round(clean[i].size/totalBytes*100,1):null,0.11)
      ||[['exactDuplicate',dupNameSet.has(clean[i].name)],
        ['empty',clean[i].size===0],
        ['zeroByte',clean[i].size===0],
        ['hashed',!!clean[i].sha256]]
        .some(([k,v])=>r?.[k]!==undefined&&r?.[k]!==null
          &&r[k]!==v));
  if(callerMismatch)inconsistent=true;
  const reasons=[`${clean.length} file(s), ${totalBytes} bytes total, ${byExt.size} extension group(s); largest is ${largest.name} (${largest.size} bytes${totalBytes?`, ${round(largest.size/totalBytes*100,1)}% of the total`:''}).`];
  if(duplicateGroupsFull.length)reasons.push(`${duplicateGroupsFull.length} exact duplicate group(s) by SHA-256; keeping one copy of each would save ${duplicateBytes} bytes. Nothing is deleted for you.`);
  else if(!unhashed&&!contradictory.length)reasons.push('No exact duplicates: every SHA-256 hash is distinct (same content under different names would still match).');
  if(contradictory.length)
    reasons.push(`${contradictory.length} hash(es) are recorded at different file sizes, which identical bytes cannot do; those rows are not counted as duplicates.`);
  if(unhashed)
    reasons.push(`${unhashed} file(s) have no usable SHA-256 recorded, so exact duplicates involving them cannot be ruled out.`);
  const bounded65=(list,cap)=>list.slice(0,cap).join(', ')
    +(list.length>cap?`, and ${list.length-cap} more`:'');
  if(zeroByte.length)reasons.push(`${zeroByte.length} zero-byte file(s): ${bounded65(zeroByte,10)}.`);
  if(unnamed)reasons.push(`${unnamed} file(s) have no name.`);
  if(duplicateNameCount)
    reasons.push(`${duplicateNameCount} duplicate file name(s) (case/Unicode-insensitive): ${bounded65(duplicateNames,10)} — rows with the same name are ambiguous in this inventory.`);
  if(inconsistent&&!contradictory.length)
    reasons.push('Some supplied inventory facts were non-number, fractional, absurd or malformed; whole single-line values above replace the caller copies.');
  if(unknownType)reasons.push(`${unknownType} file(s) have no browser-reported type; the extension grouping still applies.`);
  const verdict=duplicateGroupsFull.length?'Warning — exact duplicates present'
      :inconsistent?'Warning — inconsistent inventory facts'
      :unhashed?'Warning — duplicates unknown without hashes'
      :zeroByte.length?'Warning — zero-byte files present'
      :unnamed?'Warning — unnamed files present'
      :duplicateNameCount?'Warning — duplicate file names present'
      :'Ready — inventory complete, no duplicates';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: all ${clean.length} file(s) hashed, no duplicate or zero-byte entries, ${totalBytes} bytes inventoried.`);
  const byExtensionFull=[...byExt.values()]
    .sort((a,b)=>b.bytes-a.bytes
      ||a.extension.localeCompare(b.extension));
  return {fileCount:clean.length,totalBytes,
    files:clean.slice(0,200).map(r=>({...r,
      sharePct:totalBytes?round(r.size/totalBytes*100,1):null,
      exactDuplicate:dupNameSet.has(r.name)})),
    filesShown:Math.min(clean.length,200),
    filesTruncated:Math.max(0,clean.length-200),
    byExtension:byExtensionFull.slice(0,100),
    extensionCount:byExt.size,
    byExtensionTruncated:Math.max(0,byExtensionFull.length-100),
    duplicateGroups,duplicateBytes,duplicateFileCount,
    duplicateGroupCount:duplicateGroupsFull.length,
    duplicateGroupsTruncated:
      Math.max(0,duplicateGroupsFull.length-100),
    contradictoryHashGroups:contradictory.length,
    hashedCount:clean.length-unhashed,unhashedCount:unhashed,
    unnamedCount:unnamed,zeroByteFiles:zeroByte.slice(0,100),
    zeroByteCount:zeroByte.length,
    duplicateNames:duplicateNames.slice(0,100),duplicateNameCount,
    unknownTypeCount:unknownType,
    pathTraversalCount,reservedNameCount,nameIssueCount,
    typeIssueCount,invalidModifiedCount,callerMismatch,
    largestSharePct:totalBytes
      ?round(largest.size/totalBytes*100,1):null,
    totalMiB:round(totalBytes/1048576,3),
    totalGiB:round(totalBytes/1073741824,3),
    hashedPct:round((clean.length-unhashed)/clean.length*100,1),
    medianBytes,smallestBytes:sizes[0],
    averageBytes:round(totalBytes/clean.length,1),
    reclaimablePct:totalBytes
      ?round(duplicateBytes/totalBytes*100,1):null,
    largest:{name:largest.name,size:largest.size,
      sharePct:totalBytes?round(largest.size/totalBytes*100,1):null},
    inconsistentFacts:inconsistent,verdict,reasons};
}
export function documentInventoryExports(rows,
    {generatedAt=null,...caller}={}){
  const a=documentInventoryAnalysis(rows,caller);
  const clean65=v=>{if(typeof v!=='string'
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(v)
      ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(v))return '';
    return v.replace(/[\r\n\t]+/g,' ').trim().slice(0,80);};
  return reportExports({title:'Finalora D11 — Document Inventory',
    tool:'Finalora D11 Document Inventory',
    generatedAt:clean65(generatedAt)||null,
    analysis:a,
    csv:toCsv(a.files.map(r=>({name:r.name,size_bytes:r.size,
        type:r.type,modified:r.modified,sha256:r.sha256,
        share_pct:r.sharePct??'',
        exact_duplicate:r.exactDuplicate,
        file_count:a.fileCount,total_bytes:a.totalBytes,
        duplicate_groups:a.duplicateGroupCount,
        unhashed_count:a.unhashedCount,
        inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
        total_gib:a.totalGiB,hashed_pct:a.hashedPct,
        duplicate_name_count:a.duplicateNameCount,
        median_bytes:a.medianBytes,
        rows_shown:a.filesShown,rows_truncated:a.filesTruncated,
        extension_count:a.extensionCount,
        duplicate_file_count:a.duplicateFileCount,
        zero_byte_count:a.zeroByteCount,
        unnamed_count:a.unnamedCount,
        unknown_type_count:a.unknownTypeCount,
        path_traversal_count:a.pathTraversalCount,
        reserved_name_count:a.reservedNameCount,
        name_issue_count:a.nameIssueCount,
        type_issue_count:a.typeIssueCount,
        invalid_modified_count:a.invalidModifiedCount,
        caller_mismatch:a.callerMismatch,
        average_bytes:a.averageBytes,
        smallest_bytes:a.smallestBytes,
        reclaimable_pct:a.reclaimablePct??'',
        hashed_count:a.hashedCount,
        largest_share_pct:a.largestSharePct??''})),
      ['name','size_bytes','type','modified','sha256','share_pct',
       'exact_duplicate','file_count','total_bytes','duplicate_groups',
       'unhashed_count','inconsistent_facts','verdict','total_gib',
       'hashed_pct','duplicate_name_count','median_bytes',
       'rows_shown','rows_truncated','extension_count',
       'duplicate_file_count','zero_byte_count','unnamed_count',
       'unknown_type_count','path_traversal_count',
       'reserved_name_count','name_issue_count','type_issue_count',
       'invalid_modified_count','caller_mismatch','average_bytes',
       'smallest_bytes','reclaimable_pct','hashed_count',
       'largest_share_pct']),
    lines:[`Files: ${a.fileCount}; total ${a.totalBytes} bytes (${a.totalGiB} GiB, median ${a.medianBytes}); hashed ${a.hashedCount}/${a.fileCount} (${a.hashedPct}%)`,
      `Duplicate groups: ${a.duplicateGroupCount} (${a.duplicateBytes} bytes reclaimable, ${a.reclaimablePct??'—'}%) · Zero-byte: ${a.zeroByteCount} · Duplicate names: ${a.duplicateNameCount}`,
      ...(a.filesTruncated
        ?[`File list bounded: showing ${a.filesShown} of ${a.fileCount} file(s); ${a.filesTruncated} not listed.`]:[])],
    mdLines:['','| File | Size | Type | SHA-256 |','|---|---|---|---|',
      ...a.files.map(r=>`| ${mdSafe(r.name)} | ${r.size} | ${mdSafe(r.type)} | \`${r.sha256}\` |`),
      ...(a.filesTruncated
        ?['',`Showing ${a.filesShown} of ${a.fileCount} file(s); ${a.filesTruncated} not listed.`]:[])],
    limitations:'Hashes and sizes were measured locally from the chosen files. Identical SHA-256 means identical bytes; near-duplicates with different bytes are not detected, and nothing is deleted or moved.'});
}
// ---- Round 20 pass 19: D09 text analysis verdict + exports --------------
// Thinnest remaining document handler (JSON/Markdown only, no verdict).
// Statistics/readability/top-words are measured by the caller; Flesch
// figures stay labelled estimates and the text itself is not exported.
// Round 36 pass 35 (D09): whole non-negative counts, reading/speaking
// minutes and words-per-sentence derived from the word count (caller
// copies cross-checked), impossible orderings (no-space chars above
// total chars, top-word counts above the word count, readability
// claimed under 10 words) flagged and downgrade Ready, top words
// single-line/merged/sorted, passed-reason on Ready. Text itself and
// document text are still never exported (top words only, as before).
// Round 66 pass 61 (D09): caller verdict/reasons/top-word/share
// copies, bidi/forged top words, an unbounded top-word list,
// readability figures contradicting their own Flesch inputs and
// absurd word counts downgrade (previously Ready, SECRET/bidi
// exported raw); name/stamp forged labels dropped, list bounded
// at 50 with true counts. Document text is never exported.
const clean61=v=>{if(typeof v!=='string')return '';
  const t=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim();
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(t)
    ?'':t;};
export function textAnalysis({statistics,readability=null,topWords=[],
    ...caller}={}){
  const s=statistics;
  if(!s||!Number.isFinite(Number(s.words)))
    throw new Error('statistics with a word count are required.');
  let inconsistent=Number(s.words)!==Math.floor(Number(s.words))
    ||Number(s.words)<0;
  const whole=v=>{const n=numOrNull(v);
    if(n===null)return 0;
    if(n<0||n!==Math.floor(n))inconsistent=true;
    return Math.max(0,Math.floor(n));};
  const words=whole(s.words),characters=whole(s.characters),
    charactersNoSpaces=whole(s.charactersNoSpaces),
    sentences=whole(s.sentences),paragraphs=whole(s.paragraphs),
    lines=whole(s.lines);
  if(charactersNoSpaces>characters||words>charactersNoSpaces
      ||words>10000000||sentences>words&&words>0
      ||(words>0&&(!sentences||!paragraphs||!lines
        ||paragraphs>lines||paragraphs>sentences))
      ||(!words&&(sentences||paragraphs)))
    inconsistent=true;
  if([s.words,s.characters,s.charactersNoSpaces,s.sentences,
      s.paragraphs,s.lines].some(v=>v!==undefined&&v!==null
      &&typeof v!=='number'))inconsistent=true;
  const readingMinutes=round(words/200,2),
    speakingMinutes=round(words/150,2);
  for(const [given,derived] of [[s.readingMinutes,readingMinutes],
      [s.speakingMinutes,speakingMinutes]]){
    const n=numOrNull(given);
    if(n!==null&&Math.abs(n-derived)>0.011)inconsistent=true;}
  let avgWordLength=numOrNull(s.avgWordLength);
  if(avgWordLength!==null&&(avgWordLength<0
      ||(words&&avgWordLength>charactersNoSpaces/words+0.011)
      ||(!words&&avgWordLength>0))){inconsistent=true;
    avgWordLength=words?round(Math.min(avgWordLength,
      charactersNoSpaces/words),2):0;}
  else if(avgWordLength!==null)avgWordLength=round(avgWordLength,2);
  if(words&&avgWordLength!==null
      &&avgWordLength<charactersNoSpaces/words*0.5)
    inconsistent=true;
  const byWord=new Map();
  const suppliedTopWords=Array.isArray(topWords)?topWords.length:0;
  if(!Array.isArray(topWords)||suppliedTopWords>100)
    inconsistent=true;
  for(const w of Array.isArray(topWords)?topWords:[]){
    const rawWord=w?.word;
    if(typeof rawWord!=='string'
        ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(rawWord)
        ||rawWord.trim().length>80
        ||/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(rawWord.trim())
        ||(w?.count!==undefined&&typeof w.count!=='number'))
      inconsistent=true;
    const word=clean61(rawWord).slice(0,80);
    const raw=numOrNull(w?.count);
    if(!word||raw===null)continue;
    if(raw<0||raw!==Math.floor(raw))inconsistent=true;
    const count=Math.max(0,Math.floor(raw));
    const key=word.toLowerCase();
    if(count&&byWord.has(key))inconsistent=true;
    if(count)byWord.set(key,(byWord.get(key)||0)+count);}
  const allTops=[...byWord].map(([word,count])=>({word,count}))
    .sort((a,b)=>b.count-a.count||a.word.localeCompare(b.word));
  const tops=allTops.slice(0,50);
  if(allTops.some(w=>w.count>words)
      ||allTops.reduce((n,w)=>n+w.count,0)>words)inconsistent=true;
  for(const w of allTops)w.count=Math.min(w.count,words);
  const top=tops[0]||null;
  const topSharePct=top&&words?round(top.count/words*100,1):null;
  let read=null;
  if(readability&&typeof readability==='object'){
    const ease=numOrNull(readability.readingEase),
      grade=numOrNull(readability.gradeLevel),
      wps=numOrNull(readability.wordsPerSentence),
      spw=numOrNull(readability.syllablesPerWord);
    const bandFor=e=>e>=90?'Very easy':e>=80?'Easy':e>=70?'Fairly easy'
      :e>=60?'Standard':e>=50?'Fairly difficult':e>=30?'Difficult'
      :'Very difficult';
    if(words<10||ease===null||grade===null||ease>122||grade<-4
        ||spw===null||spw<0.5||spw>10)inconsistent=true;
    if([readability.words,readability.sentences].some(
        (v,i)=>v!==undefined&&v!==null
          &&numOrNull(v)!==[words,sentences][i]))
      inconsistent=true;
    if(numOrNull(readability.syllables)!==null&&spw!==null
        &&Math.abs(numOrNull(readability.syllables)-spw*words)>words*0.02+1)
      inconsistent=true;
    const wpsRaw=wps;
    if(ease!==null&&grade!==null&&wpsRaw!==null&&spw!==null
        &&(Math.abs(ease-(206.835-1.015*wpsRaw-84.6*spw))>2
          ||Math.abs(grade-(0.39*wpsRaw+11.8*spw-15.59))>2))
      inconsistent=true;
    const derivedWps=sentences?round(words/sentences,1):null;
    if(wps!==null&&derivedWps!==null
        &&Math.abs(wps-derivedWps)>0.11)inconsistent=true;
    const band=ease===null?oneLine35(readability.band).slice(0,40)
      :bandFor(ease);
    if(ease!==null&&oneLine35(readability.band)
        &&oneLine35(readability.band).toLowerCase()
          !==band.toLowerCase())inconsistent=true;
    read={readingEase:ease===null?null:round(ease,1),
      gradeLevel:grade===null?null:round(grade,1),band,
      wordsPerSentence:derivedWps,
      syllablesPerWord:spw===null?null:round(spw,2)};}
  if(readability!==null&&readability!==undefined
      &&typeof readability!=='object')inconsistent=true;
  const derivedTopWord=tops[0]?.word??null;
  const callerMismatch=['verdict','reasons','inconsistentFacts']
      .some(k=>k in caller)
    ||(caller.topWord!==undefined&&caller.topWord!==derivedTopWord)
    ||[['topSharePct',topSharePct],
      ['wordsPerSentence',sentences?round(words/sentences,1):null],
      ['wordsPerParagraph',paragraphs?round(words/paragraphs,1):null],
      ['spaceSharePct',characters
        ?round((characters-charactersNoSpaces)/characters*100,1):null]]
      .some(([k,d])=>caller[k]!==undefined
        &&(typeof caller[k]!=='number'||d===null
          ||Math.abs(caller[k]-d)>0.11));
  if(callerMismatch)inconsistent=true;
  const reasons=[];
  if(!words)reasons.push('No words yet — paste or load text to analyse.');
  else{
    reasons.push(`${words} words in ${sentences} sentence(s), ${paragraphs} paragraph(s); about ${readingMinutes} min reading / ${speakingMinutes} min speaking at the stated rates.`);
    if(!read)reasons.push('Readability is not estimated — it needs at least 10 words of prose.');
    else if(read.gradeLevel>12)reasons.push(`Flesch-Kincaid grade estimate ${read.gradeLevel} is dense for a general audience; shorter sentences would lower it.`);
    else reasons.push(`Readability estimate: ${read.readingEase} (${read.band}), grade ${read.gradeLevel}.`);
    if(topSharePct!==null&&topSharePct>=5)
      reasons.push(`"${top.word}" alone is ${topSharePct}% of all words — check for repetition (counts cover words of 3+ characters).`);
  }
  if(allTops.length>tops.length)
    reasons.push(`Top-word list is bounded at ${tops.length} of ${allTops.length} distinct supplied words; counts above cover every supplied word.`);
  if(inconsistent)
    reasons.push('Some supplied text facts were impossible or contradicted each other (counts, derived minutes, top-word totals or readability inputs); derived whole values above replace the caller copies.');
  const verdict=!words?'Failed — no text to analyse'
      :read&&read.gradeLevel>12?'Warning — dense readability estimate'
      :topSharePct!==null&&topSharePct>=5
        ?'Warning — one word dominates the text'
      :inconsistent?'Warning — inconsistent text statistics'
      :'Ready — text analysed';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${words} word(s) analysed with consistent counts${read?` and a grade ${read.gradeLevel} readability estimate`:''}; no single word reaches 5% of the text.`);
  return {characters,charactersNoSpaces,words,sentences,paragraphs,
    lines,avgWordLength,readingMinutes,speakingMinutes,
    wordsPerSentence:sentences?round(words/sentences,1):null,
    wordsPerParagraph:paragraphs?round(words/paragraphs,1):null,
    spaceSharePct:characters
      ?round((characters-charactersNoSpaces)/characters*100,1):null,
    readability:read,topWords:tops,topWord:top?top.word:null,
    topSharePct,topWordCount:allTops.length,
    suppliedTopWordCount:suppliedTopWords,
    topWordsTruncated:allTops.length>tops.length,
    callerMismatch,inconsistentFacts:inconsistent,verdict,reasons};
}
export function textExports(input,{fileName='',generatedAt=null}={}){
  const a=textAnalysis(input);
  return reportExports({title:'Finalora D09 — Text Analysis',
    tool:'Finalora D09 Text Analysis',
    fileName:clean61(fileName).slice(0,255),
    generatedAt:clean61(generatedAt).slice(0,64)||null,
    analysis:a,
    csv:metricCsv([['characters',a.characters],
      ['characters_no_spaces',a.charactersNoSpaces],['words',a.words],
      ['sentences',a.sentences],['paragraphs',a.paragraphs],
      ['lines',a.lines],['avg_word_length',a.avgWordLength],
      ['reading_minutes_200wpm',a.readingMinutes],
      ['speaking_minutes_150wpm',a.speakingMinutes],
      ['flesch_reading_ease_estimate',a.readability?.readingEase??null],
      ['flesch_kincaid_grade_estimate',a.readability?.gradeLevel??null],
      ['top_word',a.topWord],['top_word_share_pct',a.topSharePct],
      ['words_per_sentence',a.wordsPerSentence],
      ['words_per_paragraph',a.wordsPerParagraph],
      ['space_share_pct',a.spaceSharePct],
      ['readability_band',a.readability?.band??null],
      ['words_per_sentence_estimate',
        a.readability?.wordsPerSentence??null],
      ['syllables_per_word_estimate',
        a.readability?.syllablesPerWord??null],
      ['top_word_count',a.topWordCount],
      ['supplied_top_word_count',a.suppliedTopWordCount],
      ['top_words_truncated',a.topWordsTruncated],
      ['caller_mismatch',a.callerMismatch],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Words: ${a.words} · Sentences: ${a.sentences} · Characters: ${a.characters}`,
      `Reading: about ${a.readingMinutes} min (200 wpm) · Speaking: about ${a.speakingMinutes} min (150 wpm)`],
    mdLines:['','## Most frequent words','',
      ...(a.topWords.length?a.topWords.map(w=>`- ${mdSafe(w.word)}: ${w.count}`)
        :['- (none)'])],
    limitations:'Readability is a Flesch estimate with a syllable heuristic, valid only as a rough guide for English prose — not for other languages, code or lists. Reading/speaking times assume 200/150 words per minute. The analysed text itself is not included in this report.'});
}
// ---- Round 21 pass 20: D10 checklist verdict + CSV ------------------------
// Thinnest document handler left (progress count, txt/Markdown/JSON, no
// verdict, no CSV). The checklist is the user's own attestation — this
// counts boxes, it does not verify the documents themselves.
// Round 34 pass 33: names/labels/types single-line, sizes whole and
// non-negative, duplicate/zero-byte/unnamed files and duplicate or
// empty labels downgrade; a Ready verdict now carries a passed reason.
// Round 41 pass 40: non-list files/items, non-boolean done flags
// and absurd file sizes/counts (1e15 bytes previously Ready) are
// inconsistent; MiB/sized/type facts derived.
const oneLine34=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 49 pass 48 (D10): string sizes and numeric/control
// names/labels previously Ready; zero-byte/duplicate/open lists
// in reasons bounded (5 + count, was 34k chars at 5,000 rows);
// done/sized/zero-byte shares derived.
const clean49=v=>String(v??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
const badStr49=v=>v!==undefined&&v!==null
  &&(typeof v!=='string'||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v));
// Round 68 pass 63 (D10): forged/traversal names, labels
// and types are dropped whole (previously flagged but
// exported raw with SECRET), caller remaining/MiB/sized/
// pct/type-count/verdict copies that disagree downgrade
// (previously Ready), and file/check lists are bounded
// with true counts in analysis and exports.
export function docChecklistAnalysis({files=[],items=[],
    done:callerDone=null,total:callerTotal=null,
    completePct:callerPct=null,fileCount:callerFiles=null,
    totalBytes:callerBytes=null,remainingCount:callerRemaining=null,
    totalMiB:callerMiB=null,sizedFiles:callerSized=null,
    unsizedFiles:callerUnsized=null,remainingPct:callerRemPct=null,
    fileTypeCount:callerTypes=null,donePct:callerDonePct=null,
    sizedPct:callerSizedPct=null,zeroBytePct:callerZeroPct=null,
    averageBytes:callerAvg=null,emptyLabels:callerEmpty=null,
    unnamedFiles:callerUnnamed=null,...caller}={}){
  let inconsistent=!Array.isArray(files)||!Array.isArray(items)
    ||(Array.isArray(files)&&files.length>10000)
    ||(Array.isArray(items)&&items.length>10000);
  const clean63=(v,cap)=>{const t=clean49(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,cap);};
  const fileRows=(Array.isArray(files)?files:[]).map(f=>{
    const raw=numOrNull(f?.size??f?.sizeBytes);
    if(raw!==null&&(raw<0||raw!==Math.floor(raw)
      ||raw>8589934592))inconsistent=true;
    if((f?.size??f?.sizeBytes)!==undefined
      &&(f?.size??f?.sizeBytes)!==null
      &&typeof (f?.size??f?.sizeBytes)!=='number')
      inconsistent=true;
    if(badStr49(f?.name)||badStr49(f?.type)
      ||(typeof f?.name==='string'&&(f.name.trim().length>255
        ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(f.name)
        ||/(^|[\\/])\.\.([\\/]|$)/.test(f.name)))
      ||(typeof f?.type==='string'
        &&/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(f.type)))
      inconsistent=true;
    return {name:clean63(f?.name,255),
      sizeBytes:raw!==null&&raw>=0?Math.floor(raw):null,
      type:clean63(f?.type,80)};});
  const checks=(Array.isArray(items)?items:[]).map(i=>{
    if(i?.done!==true&&i?.done!==false)inconsistent=true;
    if(badStr49(i?.label)
      ||(typeof i?.label==='string'&&(i.label.trim().length>240
        ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(i.label))))
      inconsistent=true;
    return {label:clean63(i?.label,240),done:i?.done===true};});
  const done=checks.filter(i=>i.done).length;
  const remaining=checks.filter(i=>!i.done).map(i=>i.label);
  const dupOf=rows=>{const seen=new Set(),dups=[];
    for(const v of rows){const k=v.normalize('NFC').toLowerCase();
      if(k&&seen.has(k)&&!dups.includes(v))dups.push(v);seen.add(k);}
    return dups;};
  const duplicates=dupOf(checks.map(c=>c.label));
  const duplicateFiles=dupOf(fileRows.map(f=>f.name));
  const emptyLabels=checks.filter(i=>!i.label).length;
  const unnamedFiles=fileRows.filter(f=>!f.name).length;
  const zeroByteFiles=fileRows.filter(f=>f.sizeBytes===0)
    .map(f=>f.name||'(unnamed)');
  const totalBytes=fileRows.length
    &&fileRows.every(f=>f.sizeBytes!==null)
    ?fileRows.reduce((s,f)=>s+f.sizeBytes,0):null;
  const sized=fileRows.filter(f=>f.sizeBytes!==null);
  const largest=sized.length
    ?sized.reduce((m,f)=>f.sizeBytes>m.sizeBytes?f:m,sized[0]):null;
  const brief=list=>list.slice(0,5).join('; ')
    +(list.length>5?`; … (${list.length-5} more)`:'');
  const reasons=[];
  if(!fileRows.length)
    reasons.push('No files are listed — the checklist is not tied to a delivery set.');
  if(remaining.length)
    reasons.push(`${remaining.length} check(s) still open: ${brief(remaining)}`);
  if(duplicates.length)
    reasons.push(`Duplicate check label(s): ${brief(duplicates)} — ticking one does not tick the other.`);
  if(emptyLabels)reasons.push(`${emptyLabels} check(s) have an empty label.`);
  if(duplicateFiles.length)
    reasons.push(`Duplicate file name(s): ${brief(duplicateFiles)} — the checklist cannot tell those files apart.`);
  if(unnamedFiles)reasons.push(`${unnamedFiles} listed file(s) have no name.`);
  if(zeroByteFiles.length)
    reasons.push(`Zero-byte file(s): ${brief(zeroByteFiles)} — an empty file is unlikely to be the intended document.`);
  if(inconsistent)
    reasons.push('Some supplied facts were malformed or implausible (non-list files/items, non-boolean done flags, non-numeric/control-bearing names or labels, or negative/fractional/absurd sizes); totals use whole non-negative bytes only.');
  const dis63=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=(callerDone!==null&&callerDone!==done)
    ||(callerTotal!==null&&callerTotal!==checks.length)
    ||(callerFiles!==null&&callerFiles!==fileRows.length)
    ||(callerBytes!==null&&callerBytes!==totalBytes)
    ||(callerPct!==null&&checks.length>0
      &&Math.abs(callerPct-done/checks.length*100)>0.05)
    ||dis63(callerRemaining,remaining.length)
    ||dis63(callerMiB,totalBytes===null?null
      :round(totalBytes/1048576,3),0.0011)
    ||dis63(callerSized,sized.length)
    ||dis63(callerUnsized,fileRows.length-sized.length)
    ||dis63(callerRemPct,checks.length
      ?round(remaining.length/checks.length*100,1):null,0.11)
    ||dis63(callerTypes,new Set(fileRows.map(f=>f.type.toLowerCase())
      .filter(Boolean)).size)
    ||dis63(callerDonePct,checks.length
      ?round(done/checks.length*100,1):null,0.11)
    ||dis63(callerSizedPct,fileRows.length
      ?round(sized.length/fileRows.length*100,1):null,0.11)
    ||dis63(callerZeroPct,fileRows.length
      ?round(zeroByteFiles.length/fileRows.length*100,1):null,0.11)
    ||dis63(callerAvg,totalBytes!==null&&fileRows.length
      ?round(totalBytes/fileRows.length,1):null,0.11)
    ||dis63(callerEmpty,emptyLabels)
    ||dis63(callerUnnamed,unnamedFiles)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller);
  if(callerMismatch){inconsistent=true;
    reasons.push('Caller done/total/percent/file/byte copies disagreed with the derived checklist rows; derived values win.');}
  const flawed=inconsistent||duplicates.length||emptyLabels
    ||duplicateFiles.length||unnamedFiles||zeroByteFiles.length;
  const verdict=!checks.length?'Failed — checklist is empty'
      :remaining.length?'Warning — checks still open'
      :!fileRows.length?'Warning — all checks done, no files listed'
      :flawed?'Warning — checklist facts need attention'
      :'Ready — every check ticked for the listed files';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: all ${checks.length} check(s) ticked for ${fileRows.length} listed file(s)${totalBytes!==null?` (${totalBytes} bytes total)`:''}, with no duplicate or empty labels.`);
  return {fileCount:fileRows.length,files:fileRows.slice(0,500),
    filesTruncated:fileRows.length>500,
    checksTruncated:checks.length>500,totalBytes,
    averageBytes:totalBytes!==null&&fileRows.length
      ?round(totalBytes/fileRows.length,1):null,
    largestFile:largest?{name:largest.name,sizeBytes:largest.sizeBytes,
      sharePct:totalBytes?round(largest.sizeBytes/totalBytes*100,1):null}:null,
    total:checks.length,done,remainingCount:remaining.length,
    remaining:remaining.slice(0,500),
    completePct:checks.length?round(done/checks.length*100,1):0,
    duplicateLabels:duplicates.slice(0,100),
    duplicateFiles:duplicateFiles.slice(0,100),emptyLabels,
    unnamedFiles,zeroByteFiles:zeroByteFiles.slice(0,100),
    inconsistentFacts:!!inconsistent,callerMismatch,
    totalMiB:totalBytes===null?null:round(totalBytes/1048576,3),
    sizedFiles:sized.length,unsizedFiles:fileRows.length-sized.length,
    remainingPct:checks.length
      ?round(remaining.length/checks.length*100,1):null,
    fileTypeCount:new Set(fileRows.map(f=>f.type.toLowerCase())
      .filter(Boolean)).size,
    donePct:checks.length?round(done/checks.length*100,1):null,
    sizedPct:fileRows.length
      ?round(sized.length/fileRows.length*100,1):null,
    zeroBytePct:fileRows.length
      ?round(zeroByteFiles.length/fileRows.length*100,1):null,
    checks:checks.slice(0,500),verdict,reasons};
}
export function docChecklistExports(input,{generatedAt=null}={}){
  const a=docChecklistAnalysis(input);
  generatedAt=typeof generatedAt==='string'
    ?(()=>{const t=clean49(generatedAt);
      return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(t)?null:t.slice(0,80)||null;})():null;
  const limitations='A ticked box is your attestation, not a measurement: Finalora did not open the listed files to verify metadata, fonts, page order or backups.';
  const base=reportExports({title:'Finalora D10 — Document Publishing Checklist',
    tool:'Finalora D10 Document Publishing Checklist',generatedAt,analysis:a,
    csv:toCsv(a.checks.map(c=>({check:c.label,done:c.done,
      complete_pct:a.completePct,file_count:a.fileCount,
      total_bytes:a.totalBytes??'',total_mib:a.totalMiB??'',
      sized_files:a.sizedFiles,remaining_pct:a.remainingPct??'',
      done_pct:a.donePct??'',sized_pct:a.sizedPct??'',
      zero_byte_pct:a.zeroBytePct??'',
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      caller_mismatch:a.callerMismatch,
      remaining_count:a.remainingCount,
      file_type_count:a.fileTypeCount})),
      ['check','done','complete_pct','file_count','total_bytes',
       'total_mib','sized_files','remaining_pct','done_pct',
       'sized_pct','zero_byte_pct','inconsistent_facts',
       'verdict','caller_mismatch','remaining_count',
       'file_type_count']),
    lines:[`Files: ${a.fileCount}${a.totalBytes===null?'':` (${a.totalBytes} bytes, largest ${a.largestFile?.name||'—'} ${a.largestFile?.sharePct??'—'}%)`}`,
      `Checks: ${a.done}/${a.total} complete (${a.completePct}%) · Remaining: ${a.remainingCount}`],
    mdLines:['','## Files','',
      ...(a.files.length?a.files.slice(0,200).map(f=>`- ${mdSafe(f.name)} (${f.sizeBytes??'—'} bytes)`)
        :['- (none)']),
      ...(a.files.length>200?[`- … (${a.files.length-200} more file(s) in JSON)`]:[]),
      '','## Checks','',
      ...a.checks.slice(0,200).map(c=>`- [${c.done?'x':' '}] ${mdSafe(c.label)}`),
      ...(a.checks.length>200?[`- … (${a.checks.length-200} more check(s) in JSON)`]:[])],
    limitations});
  return {...base,json:JSON.stringify({tool:'Finalora D10 Document Publishing Checklist',
    generatedAt,complete:a.done,total:a.total,completePct:a.completePct,
    remainingCount:a.remainingCount,fileCount:a.fileCount,
    totalBytes:a.totalBytes,largestFile:a.largestFile,
    duplicateLabels:a.duplicateLabels,duplicateFiles:a.duplicateFiles,
    zeroByteFiles:a.zeroByteFiles,inconsistentFacts:a.inconsistentFacts,
    callerMismatch:a.callerMismatch,
    totalMiB:a.totalMiB,sizedFiles:a.sizedFiles,
    unsizedFiles:a.unsizedFiles,remainingPct:a.remainingPct,
    fileTypeCount:a.fileTypeCount,donePct:a.donePct,
    sizedPct:a.sizedPct,zeroBytePct:a.zeroBytePct,
    verdict:a.verdict,reasons:a.reasons,files:a.files,checks:a.checks,
    filesTruncated:a.filesTruncated,checksTruncated:a.checksTruncated,
    limitations},null,2)};
}
