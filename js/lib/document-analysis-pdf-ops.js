// Document Studio analysis, lazy group (Round 29): D02 merge, D03 split, D04 extract, D05 organise.
// Moved verbatim from analysis-document.js so tools/document.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';

// ---- D02 merge plan + exports -------------------------------------------------
// Round 44 pass 43: non-number pages/sizes, non-string/control-char
// names/title, absurd (>10 TiB) sizes, >1M total pages, NFC
// duplicate names and <1 byte/page over 1000+ pages (all
// previously Ready) are inconsistent; MiB/GiB/shares derived.
// Document text is never exported, only names/counts/sizes.
// Round 35 pass 34: whole pages/bytes (fractional or negative sizes
// flagged, never silently clamped), single-line names/title,
// zero-page/zero-byte/unnamed entries downgrade, Ready carries a
// passed-reason (it previously had no reasons at all).
// Round 72 pass 67 (D02): caller verdict/reasons/flag, GiB/
// average/largest/duplicate-list/bounded-list copies and
// per-row position/range/share copies that disagree, and a
// reserved Windows device name, downgrade (previously Ready);
// forged/bidi/control name/title/stamp drop whole (SECRET
// previously exported); entries bounded, true counts.
// Document text is never read or exported.
// Round 58 pass 57 (D02): caller total/count/share copies that
// disagree, bidi/forged/over-long/traversal/non-PDF names or
// title and a sub-10-byte or under-1-byte-per-page file
// (1-byte PDFs and ../etc/passwd previously Ready) downgrade;
// reason name lists bounded with true counts, duplicate list
// capped, stamp string-only bidi/forged-free. Document text is
// never read or exported.
const oneLine35=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const cleanD02=v=>typeof v!=='string'
  ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
    .test(v)?'':oneLine35(v).slice(0,300);
export function mergePlan(entries,{title='',
    totalPages:callerPages=null,totalBytes:callerBytes=null,
    count:callerCount=null,duplicateNames:callerDup=null,
    zeroPageCount:callerZeroP=null,zeroByteCount:callerZeroB=null,
    unnamedCount:callerUnnamed=null,bytesPerPage:callerBpp=null,
    averagePages:callerAvgPages=null,totalMiB:callerMiB=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    nameIssues:callerNameIssues=null,
    duplicateNameListTruncated:callerDupTruncated=null,
    duplicateNameListShown:callerDupShown=null,
    duplicateNameListTruncatedCount:callerDupTruncCount=null,
    duplicateNameList:callerDupList=null,totalGiB:callerGiB=null,
    averageBytes:callerAvgBytes=null,largest:callerLargest=null,
    entriesShown:callerEntriesShown=null,
    entriesTruncatedCount:callerEntriesTruncCount=null,
    entriesTruncated:callerEntriesTruncated=null,
    reservedNameCount:callerReserved=null}={}){
  if(!Array.isArray(entries))throw new Error('Entries must be a list.');
  if(entries.length>10000)
    throw new Error('Entries list is implausibly large.');
  let pageCursor=1,inconsistent=false,nameIssues=0;
  let rowMismatch=false,reservedNameCount=0;
  const rows=entries.map((e,i)=>{
    const pagesRaw=finite(e?.pages,`entries[${i}].pages`);
    const pages=Math.floor(pagesRaw);
    if(pages<0)throw new Error(`entries[${i}].pages cannot be negative.`);
    if(pages>1_000_000)
      throw new Error(`entries[${i}].pages is implausibly large.`);
    if(pagesRaw!==pages||typeof e?.pages!=='number')inconsistent=true;
    if(typeof e?.name!=='string'
      ||(typeof e?.name==='string'&&/[\u0000-\u0008\u000b-\u001f\u007f]/.test(e.name)))
      inconsistent=true;
    const sizeRaw=e?.sizeBytes===undefined||e?.sizeBytes===null
      ?null:numOrNull(e.sizeBytes);
    let size=sizeRaw;
    if(size===null||size<0){inconsistent=true;size=null;}
    else if(size!==Math.floor(size)){
      inconsistent=true;size=Math.floor(size);}
    if(e?.sizeBytes!==undefined&&e?.sizeBytes!==null
      &&typeof e.sizeBytes!=='number')inconsistent=true;
    if(size!==null&&size>10*1024**4)inconsistent=true;
    if(size!==null&&size>0&&pages>=1&&(size<10||size<pages))
      inconsistent=true;
    if(typeof e?.name==='string'&&e.name.trim()
      &&(/[\u202a-\u202e\u2066-\u2069]/.test(e.name)
        ||/^\s*(Passed|Verdict):/i.test(e.name)||e.name.length>300
        ||/[/\\]/.test(e.name)
        ||(/\.[a-z0-9]+$/i.test(e.name.trim())
          &&!/\.pdf$/i.test(e.name.trim())))){
      inconsistent=true;nameIssues++;}
    const name=cleanD02(e?.name);
    if(name&&/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
        .test(name)){inconsistent=true;reservedNameCount++;}
    const row={position:i+1,name,pages,sizeBytes:size,
      mergedStartPage:pages?pageCursor:null,
      mergedEndPage:pages?pageCursor+pages-1:null};
    if((e?.position!==undefined&&e?.position!==null
          &&e.position!==row.position)
        ||(e?.mergedStartPage!==undefined
          &&e?.mergedStartPage!==row.mergedStartPage)
        ||(e?.mergedEndPage!==undefined
          &&e?.mergedEndPage!==row.mergedEndPage)){
      inconsistent=true;rowMismatch=true;}
    pageCursor+=pages;return row;
  });
  const totalPages=pageCursor-1;
  if(totalPages>1_000_000)inconsistent=true;
  if(typeof title!=='string'
    ||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(title))inconsistent=true;
  const totalBytes=rows.length&&rows.every(r=>r.sizeBytes!==null)
    ?rows.reduce((s,r)=>s+r.sizeBytes,0):null;
  for(const r of rows)r.pageSharePct=totalPages
    ?round(r.pages/totalPages*100,1):null;
  rows.forEach((r,i)=>{const given=entries[i]?.pageSharePct;
    if(given!==undefined&&given!==null
        &&(typeof given!=='number'||r.pageSharePct===null
          ||Math.abs(given-r.pageSharePct)>0.11)){
      inconsistent=true;rowMismatch=true;}});
  const seen=new Map(),dupList=[];let dupNames=0,dupDistinct=0;
  for(const r of rows){const k=r.name.normalize('NFC').trim().toLowerCase();
    if(k&&seen.has(k)){dupNames++;
      if(seen.get(k)===1)dupDistinct++;
      if(dupList.length<50&&!dupList.includes(r.name))
        dupList.push(r.name);}
    seen.set(k,(seen.get(k)||0)+1);}
  const zeroPage=rows.filter(r=>r.pages===0);
  const zeroByte=rows.filter(r=>r.sizeBytes===0);
  const unnamed=rows.filter(r=>!r.name);
  if(typeof title==='string'&&title.trim()
    &&(/[\u202a-\u202e\u2066-\u2069]/.test(title)
      ||/^\s*(Passed|Verdict):/i.test(title)||title.length>300)){
    inconsistent=true;nameIssues++;}
  const largest=rows.length?rows.reduce((m,r)=>
    r.pages>m.pages?r:m,rows[0]):null;
  const largestOut=largest?{name:largest.name,pages:largest.pages,
    pageSharePct:largest.pageSharePct}:null;
  const entriesShown=Math.min(rows.length,1000);
  const entriesTruncatedCount=rows.length-entriesShown;
  const dupShown=dupList.length;
  const dupTruncCount=dupDistinct-dupShown;
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=rowMismatch||dis(callerPages,totalPages,0)
    ||dis(callerBytes,totalBytes,0)
    ||dis(callerCount,rows.length,0)
    ||dis(callerDup,dupNames,0)
    ||dis(callerZeroP,zeroPage.length,0)
    ||dis(callerZeroB,zeroByte.length,0)
    ||dis(callerUnnamed,unnamed.length,0)
    ||dis(callerBpp,totalBytes!==null&&totalPages
      ?round(totalBytes/totalPages,1):null,0.11)
    ||dis(callerAvgPages,rows.length
      ?round(totalPages/rows.length,2):null)
    ||dis(callerMiB,totalBytes===null?null
      :round(totalBytes/1048576,3),0.0011)
    ||dis(callerNameIssues,nameIssues,0)
    ||dis(callerDupShown,dupShown,0)
    ||dis(callerDupTruncCount,dupTruncCount,0)
    ||dis(callerGiB,totalBytes===null?null
      :round(totalBytes/1024**3,4),0.00011)
    ||dis(callerAvgBytes,totalBytes!==null&&rows.length
      ?round(totalBytes/rows.length,1):null,0.11)
    ||dis(callerEntriesShown,entriesShown,0)
    ||dis(callerEntriesTruncCount,entriesTruncatedCount,0)
    ||dis(callerReserved,reservedNameCount,0)
    ||(callerDupTruncated!==null
      &&callerDupTruncated!==(dupDistinct>dupList.length))
    ||(callerEntriesTruncated!==null
      &&callerEntriesTruncated!==(entriesTruncatedCount>0))
    ||(callerDupList!==null&&(!Array.isArray(callerDupList)
      ||callerDupList.length!==dupList.length
      ||callerDupList.some((x,i)=>x!==dupList[i])))
    ||(callerLargest!==null&&(largestOut===null
      ||typeof callerLargest!=='object'
      ||callerLargest.name!==largestOut.name
      ||callerLargest.pages!==largestOut.pages
      ||callerLargest.pageSharePct!==largestOut.pageSharePct));
  if(callerMismatch)inconsistent=true;
  const boundedNames=list=>list.slice(0,10)
    .map(r=>r.name||'(unnamed)').join(', ')
    +(list.length>10?`, and ${list.length-10} more`:'');
  const reasons=[];
  if(rows.length<2)reasons.push('At least two PDFs are needed to merge.');
  if(rows.length>=2&&!totalPages)
    reasons.push('No entry has any pages — there is nothing to merge.');
  if(zeroPage.length)reasons.push(`Zero-page PDF(s): ${boundedNames(zeroPage)} — they contribute nothing to the merged file.`);
  if(zeroByte.length)reasons.push(`Zero-byte file(s): ${boundedNames(zeroByte)} — an empty file cannot be a readable PDF.`);
  if(unnamed.length)reasons.push(`${unnamed.length} entr(ies) have no file name.`);
  if(dupNames)reasons.push(`${dupNames} duplicate filename(s) in the merge list — check the order is really the files you meant.`);
  if(inconsistent)
    reasons.push('Some supplied page/size facts were fractional, negative or missing; whole values above replace the caller copies and totals stay unknown where a size is missing.');
  if(totalBytes!==null&&totalBytes>200*1024*1024)reasons.push('Combined size exceeds the 200 MB local merge guard — merge in smaller batches.');
  let verdict=rows.length<2||!totalPages
        ||(totalBytes!==null&&totalBytes>200*1024*1024)
      ?'Not ready to merge'
      :reasons.length?'Warning'
      :'Ready — merge order and page ranges planned';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${rows.length} PDF(s) merge in order into ${totalPages} page(s)${totalBytes!==null?` from ${totalBytes} input bytes`:''}, with no zero-page, zero-byte or duplicate-name entries.`);
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch);
  let finalMismatch=callerMismatch;
  if(copyMismatch){inconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived merge plan; derived values above replace them.');
    if(verdict.startsWith('Ready'))verdict='Warning';}
  return {title:cleanD02(title),callerMismatch:finalMismatch,
    nameIssues,reservedNameCount,
    duplicateNameListTruncated:dupDistinct>dupList.length,
    duplicateNameListShown:dupShown,
    duplicateNameListTruncatedCount:dupTruncCount,
    entries:rows.slice(0,1000),entriesShown,
    entriesTruncatedCount,
    entriesTruncated:entriesTruncatedCount>0,count:rows.length,
    totalMiB:totalBytes===null?null:round(totalBytes/1048576,3),
    totalGiB:totalBytes===null?null:round(totalBytes/1024**3,4),
    averageBytes:totalBytes!==null&&rows.length
      ?round(totalBytes/rows.length,1):null,
    totalPages,totalBytes,duplicateNames:dupNames,
    duplicateNameList:dupList,zeroPageCount:zeroPage.length,
    zeroByteCount:zeroByte.length,unnamedCount:unnamed.length,
    averagePages:rows.length?round(totalPages/rows.length,2):null,
    bytesPerPage:totalBytes!==null&&totalPages
      ?round(totalBytes/totalPages,1):null,
    largest:largestOut,
    inconsistentFacts:inconsistent,verdict,reasons};
}

export function mergePlanExports(entries,{title='',generatedAt=null,
    ...rest}={}){
  const a=mergePlan(entries,{title,...rest});
  generatedAt=cleanD02(generatedAt)||null;
  const limitations='Plan from measured page counts and file sizes. Merged output size is known only after merging (shared resources may be deduplicated or copied); bookmarks/annotations handling depends on the source files.';
  return {analysis:a,
    csv:toCsv(a.entries.map(e=>({position:e.position,file:e.name,
      pages:e.pages,size_bytes:e.sizeBytes??'',
      merged_start_page:e.mergedStartPage??'',
      merged_end_page:e.mergedEndPage??'',
      page_share_pct:e.pageSharePct??'',
      total_pages:a.totalPages,total_bytes:a.totalBytes??'',
      total_mib:a.totalMiB??'',total_gib:a.totalGiB??'',
      average_pages:a.averagePages??'',
      bytes_per_page:a.bytesPerPage??'',
      duplicate_names:a.duplicateNames,
      zero_page_count:a.zeroPageCount,zero_byte_count:a.zeroByteCount,
      unnamed_count:a.unnamedCount,average_bytes:a.averageBytes??'',
      caller_mismatch:a.callerMismatch,name_issues:a.nameIssues,
      duplicate_name_list_truncated:a.duplicateNameListTruncated,
      reserved_name_count:a.reservedNameCount,
      duplicate_name_list_shown:a.duplicateNameListShown,
      duplicate_name_list_truncated_count:
        a.duplicateNameListTruncatedCount,
      entries_shown:a.entriesShown,rows_shown:a.entriesShown,
      rows_truncated:a.entriesTruncatedCount,
      entries_truncated:a.entriesTruncated,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['position','file','pages','size_bytes','merged_start_page',
       'merged_end_page','page_share_pct','total_pages','total_bytes',
       'total_mib','total_gib','average_pages','bytes_per_page',
       'duplicate_names','zero_page_count','zero_byte_count',
       'unnamed_count','average_bytes','caller_mismatch','name_issues',
       'duplicate_name_list_truncated','inconsistent_facts','verdict',
       'reserved_name_count','duplicate_name_list_shown',
       'duplicate_name_list_truncated_count','entries_shown',
       'rows_shown','rows_truncated','entries_truncated']),
    markdown:['# Finalora D02 — Merge Plan','',
      `- Generated: ${generatedAt||'—'}`,
      ...(a.title?[`- Merged title: ${mdSafe(a.title)}`]:[]),
      `- Files: ${a.count} · Total pages: ${a.totalPages} · Combined input: ${a.totalBytes??'unknown'} bytes`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      ...a.entries.slice(0,100).map(e=>`${e.position}. ${mdSafe(e.name)} — ${e.pages} page(s)`+
        (e.pages?` → merged pages ${e.mergedStartPage}–${e.mergedEndPage}`:' → contributes no pages')),
      ...(a.count>100?[`… (${a.count-100} more file(s))`]:[]),
      '','## Limitations','',limitations,''].join('\n'),
    txt:['Finalora D02 — Merge Plan',
      ...(a.title?[`Merged title: ${a.title}`]:[]),
      `Files: ${a.count} · Total pages: ${a.totalPages} · Combined input: ${a.totalBytes??'unknown'} bytes`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...a.entries.map(e=>`${e.position}. ${e.name} — ${e.pages} page(s), ${e.sizeBytes??'unknown'} bytes`+
        (e.pages?` → merged pages ${e.mergedStartPage}–${e.mergedEndPage}`:' → contributes no pages')),
      ...(a.entriesTruncatedCount
        ?[`… (${a.entriesTruncatedCount} more file(s) truncated)`]:[]),
      '',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora D02 PDF Merger plan',generatedAt,
      ...a,limitations},null,2)};
}
// ---- D05 page-organiser plan analysis + exports ----------------------------
// Round 71 pass 66 (D05): caller verdict/reasons/flag,
// truncation/missing/list copies and per-row plan-position
// copies that disagree downgrade (previously Ready);
// forged/bidi name/stamp drop whole (SECRET previously
// exported); lists bounded with true shown/truncated counts.
// Document text is never read or exported.
// order: [{page,rotate,remove}] in planned output order (original page
// numbers). The plan is the user's intent, so removals/rotations are
// reported as facts, not warnings — except removing everything.
// Round 42 pass 41: non-number page/rotation, |rotate|>270 (720 was
// silently 0) and >10000-page plans are inconsistent; shares derived.
// Round 36 pass 35: fractional page/rotation, non-boolean remove and
// a plan that is not a permutation of 1..N (missing/out-of-range
// pages the handler never produces) are flagged and downgrade Ready;
// kept/removed shares derived, passed-reason on Ready.
// Round 46 pass 45 (D05): planRows derivation was O(n^2)
// (kept.find per page; a 100k-page hostile plan could hang) and
// removed/rotated reason lists were unbounded; both are now
// linear/capped with counts derived. Missing/unchanged counts
// derived; name/stamp string-only single-line. Document text
// fields on plan rows are never read or exported.
// Round 52 pass 51 (D05): a negative rotation silently normalised
// to 270 and extra caller count copies are cross-checked
// (previously Ready); name/stamp bidi-stripped in exports.
// Document text/title fields are never read or exported.
// Round 57 pass 56 (D05): caller kept/removed/rotated/moved
// percent, unchanged count, output order/positions and per-row
// output-position/moved copies that disagree with the derived
// plan downgrade (previously Ready); exported lists are capped
// at 1000 with true counts/truncation flags, forged name/stamp
// labels stripped. Document text is never read or exported.
export function organizePlanAnalysis(order,caller={}){
  if(!Array.isArray(order)||!order.length)
    throw new Error('Order must be a non-empty list.');
  if(order.length>100000)
    throw new Error('Order list is implausibly large.');
  const seen=new Set();let inconsistent=order.length>10000;
  const rows=order.map((o,i)=>{
    if(typeof o?.page!=='number'
      ||(o?.rotate!==undefined&&o?.rotate!==null
        &&typeof o.rotate!=='number'))inconsistent=true;
    const pageRaw=finite(o?.page,`order[${i}].page`);
    const page=Math.floor(pageRaw);
    if(pageRaw!==page)inconsistent=true;
    if(page<1)throw new Error(`order[${i}].page must be positive.`);
    if(seen.has(page))throw new Error(`Page ${page} appears twice in the plan.`);
    seen.add(page);
    const rotateRaw=o?.rotate===undefined||o?.rotate===null?0
      :finite(o.rotate,`order[${i}].rotate`);
    if(rotateRaw!==Math.round(rotateRaw)
      ||rotateRaw<0||rotateRaw>270)inconsistent=true;
    const rotate=((Math.round(rotateRaw)%360)+360)%360;
    if(rotate%90!==0)
      throw new Error(`order[${i}].rotate must be a multiple of 90 degrees.`);
    if(o?.remove!==undefined&&typeof o.remove!=='boolean')
      inconsistent=true;
    return {page,rotate,remove:o?.remove===true,planPosition:i+1,
      callerOutputPosition:o?.outputPosition,
      callerPlanPosition:o?.planPosition,
      callerMoved:o?.moved};
  });
  const maxPage=Math.max(...rows.map(r=>r.page));
  const missingPages=[];
  for(let pg=1;pg<=rows.length&&missingPages.length<20;pg++)
    if(!seen.has(pg))missingPages.push(pg);
  if(maxPage!==rows.length||missingPages.length)inconsistent=true;
  const missingCount=rows.length
    -rows.filter(r=>r.page<=rows.length).length;
  const pageList=list=>list.slice(0,20).join(', ')
    +(list.length>20?`, … (${list.length-20} more)`:'');
  const kept=rows.filter(r=>!r.remove)
    .map((r,i)=>({...r,outputPosition:i+1,
      moved:i+1!==r.page}));
  const removed=rows.filter(r=>r.remove);
  const rotated=kept.filter(r=>r.rotate);
  const reasons=[];
  if(!kept.length)reasons.push('All pages are removed — restore at least one before exporting.');
  if(removed.length)reasons.push(`${removed.length} page(s) will be removed: ${pageList(removed.map(r=>r.page))}.`);
  if(removed.length&&removed.length>=rows.length/2&&kept.length)
    reasons.push('At least half the document is being removed — double-check the range before exporting.');
  if(rotated.length)reasons.push(`${rotated.length} kept page(s) will be rotated: ${pageList(rotated.map(r=>`page ${r.page} by ${r.rotate}°`))}.`);
  const moved=kept.filter(r=>r.moved).length;
  if(moved)reasons.push(`${moved} kept page(s) change position versus the original order.`);
  if(kept.length&&!removed.length&&!rotated.length&&!moved)
    reasons.push('No changes planned — the export will be a page-for-page copy.');
  const rotatedRemoved=removed.filter(r=>r.rotate).length;
  if(rotatedRemoved)
    reasons.push(`${rotatedRemoved} removed page(s) also carry a rotation, which has no effect once removed.`);
  if(inconsistent)
    reasons.push(`Some supplied plan facts were fractional, non-boolean or not a permutation of pages 1–${rows.length}${missingPages.length?` (missing page(s): ${missingPages.join(', ')})`:''}; whole derived values above replace the caller copies.`);
  const unchanged=kept.filter(r=>!r.moved&&!r.rotate).length;
  const derived={totalPages:rows.length,keptCount:kept.length,
    removedCount:removed.length,rotatedCount:rotated.length,
    movedCount:moved,unchangedCount:unchanged,
    rotatedRemovedCount:rotatedRemoved,missingCount,maxPage};
  const pcts={keptPct:round(kept.length/rows.length*100,1),
    removedPct:round(removed.length/rows.length*100,1),
    movedPct:kept.length?round(moved/kept.length*100,1):0,
    rotatedPct:kept.length
      ?round(rotated.length/kept.length*100,1):0};
  const keptByPage=new Map(kept.map(k=>[k.page,k]));
  const outOrder=kept.map(r=>r.page);
  const outPositions=kept.map(r=>r.outputPosition);
  const arrDis=(v,d)=>v!==undefined&&v!==null
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>x!==d[i]));
  const callerMismatch=Object.keys(derived).some(k=>
      caller?.[k]!==undefined&&caller[k]!==derived[k])
    ||Object.keys(pcts).some(k=>caller?.[k]!==undefined
      &&(typeof caller[k]!=='number'
        ||Math.abs(caller[k]-pcts[k])>0.11))
    ||arrDis(caller?.outputOrder,outOrder)
    ||arrDis(caller?.outputPosition,outPositions)
    ||arrDis(caller?.outputPositions,outPositions)
    ||arrDis(caller?.removedPages,removed.map(r=>r.page))
    ||arrDis(caller?.missingPages,missingPages)
    ||(caller?.verdict!==undefined&&caller.verdict!==null
      &&typeof caller.verdict!=='string')
    ||(caller?.inconsistentFacts!==undefined
      &&typeof caller.inconsistentFacts!=='boolean')
    ||(caller?.callerMismatch!==undefined
      &&typeof caller.callerMismatch!=='boolean')
    ||['rowsTruncated','planRowsTruncated','outputOrderTruncated',
      'removedPagesTruncated','rotationsTruncated'].some(k=>
      caller?.[k]!==undefined&&caller[k]!==({
        rowsTruncated:kept.length>1000,
    rowsShown:Math.min(kept.length,1000),
    rowsTruncatedCount:Math.max(0,kept.length-1000),
        planRowsTruncated:rows.length>1000,
    planRowsShown:Math.min(rows.length,1000),
    planRowsTruncatedCount:Math.max(0,rows.length-1000),
        outputOrderTruncated:outOrder.length>1000,
        removedPagesTruncated:removed.length>1000,
        rotationsTruncated:rotated.length>1000}[k]))
    ||['rowsShown','planRowsShown','outputOrderShown',
      'removedPagesShown','rotationsShown'].some(k=>
      caller?.[k]!==undefined&&caller[k]!==({
        rowsShown:Math.min(kept.length,1000),
        planRowsShown:Math.min(rows.length,1000),
        outputOrderShown:Math.min(outOrder.length,1000),
        removedPagesShown:Math.min(removed.length,1000),
        rotationsShown:Math.min(rotated.length,1000)}[k]))
    ||['rowsTruncatedCount','planRowsTruncatedCount',
      'outputOrderTruncatedCount','removedPagesTruncatedCount',
      'rotationsTruncatedCount'].some(k=>
      caller?.[k]!==undefined&&caller[k]!==({
        rowsTruncatedCount:Math.max(0,kept.length-1000),
        planRowsTruncatedCount:Math.max(0,rows.length-1000),
        outputOrderTruncatedCount:Math.max(0,outOrder.length-1000),
        removedPagesTruncatedCount:Math.max(0,removed.length-1000),
        rotationsTruncatedCount:Math.max(0,rotated.length-1000)}[k]))
    ||rows.some(r=>{const k=keptByPage.get(r.page);
      return (r.callerOutputPosition!==undefined
        &&r.callerOutputPosition!==(k?k.outputPosition:null))
        ||(r.callerMoved!==undefined
          &&r.callerMoved!==(k?k.moved:false))
        ||(r.callerPlanPosition!==undefined
          &&r.callerPlanPosition!==r.planPosition);});
  if(callerMismatch){inconsistent=true;
    reasons.push('Caller plan copies (counts, percents, output order or output positions) disagree with the derived plan; the derived values above replace them.');}
  let verdict=!kept.length?'Not ready — every page is removed'
      :inconsistent?'Warning — inconsistent page plan facts'
      :`Ready — plan exports ${kept.length} of ${rows.length} page(s)`;
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: plan is a complete permutation of ${rows.length} page(s) exporting ${kept.length} (${round(kept.length/rows.length*100,1)}%) in the order shown.`);
  const copyMismatch=(caller?.verdict!==undefined
      &&caller.verdict!==null&&caller.verdict!==verdict)
    ||(caller?.reasons!==undefined&&caller.reasons!==null
      &&(!Array.isArray(caller.reasons)
        ||caller.reasons.length!==reasons.length
        ||caller.reasons.some((r,i)=>r!==reasons[i])))
    ||(caller?.inconsistentFacts!==undefined
      &&caller.inconsistentFacts!==inconsistent)
    ||(caller?.callerMismatch===true&&!callerMismatch)
    ||(caller?.callerMismatch===false&&callerMismatch);
  let finalInconsistent=inconsistent,finalMismatch=callerMismatch;
  if(copyMismatch){finalInconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagree with the derived page plan; the derived plan replaces them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent page plan facts';}
  return {totalPages:rows.length,keptCount:kept.length,
    keptPct:round(kept.length/rows.length*100,1),
    removedPct:round(removed.length/rows.length*100,1),
    maxPage,missingPages,missingCount,
    unchangedCount:unchanged,
    callerMismatch:finalMismatch,
    rotatedRemovedCount:rotatedRemoved,
    inconsistentFacts:finalInconsistent,
    removedCount:removed.length,rotatedCount:rotated.length,
    movedCount:moved,movedPct:kept.length
      ?round(moved/kept.length*100,1):0,
    rotatedPct:kept.length?round(rotated.length/kept.length*100,1):0,
    // Lists capped at 1000 (the handler cap) with true counts
    // above; a hostile 100k-page plan cannot mint a huge export.
    outputOrder:outOrder.slice(0,1000),
    outputOrderTruncated:outOrder.length>1000,
    outputOrderShown:Math.min(outOrder.length,1000),
    outputOrderTruncatedCount:Math.max(0,outOrder.length-1000),
    removedPages:removed.slice(0,1000).map(r=>r.page),
    removedPagesTruncated:removed.length>1000,
    removedPagesShown:Math.min(removed.length,1000),
    removedPagesTruncatedCount:Math.max(0,removed.length-1000),
    rotations:rotated.slice(0,1000).map(r=>({page:r.page,
      rotate:r.rotate,outputPosition:r.outputPosition})),
    rotationsTruncated:rotated.length>1000,
    rotationsShown:Math.min(rotated.length,1000),
    rotationsTruncatedCount:Math.max(0,rotated.length-1000),
    rows:kept.slice(0,1000).map(r=>({
      outputPosition:r.outputPosition,page:r.page,
      rotate:r.rotate,moved:r.moved})),
    rowsTruncated:kept.length>1000,
    rowsShown:Math.min(kept.length,1000),
    rowsTruncatedCount:Math.max(0,kept.length-1000),
    planRows:rows.slice(0,1000).map(r=>{
      const k=keptByPage.get(r.page);
      return {outputPosition:k?k.outputPosition:null,page:r.page,
        rotate:r.rotate,moved:k?k.moved:false,remove:r.remove};}),
    planRowsTruncated:rows.length>1000,
    planRowsShown:Math.min(rows.length,1000),
    planRowsTruncatedCount:Math.max(0,rows.length-1000),
    verdict,reasons};
}

export function organizePlanExports(order,{fileName='',
    generatedAt=null,...caller}={}){
  const a=organizePlanAnalysis(order,caller);
  const forged66=v=>typeof v!=='string'
    ||/[\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(v);
  const oneLine=v=>forged66(v)?''
    :v.replace(/[\u0000-\u001f\u007f]+/g,' ')
      .replace(/\s+/g,' ').trim().slice(0,255);
  return reportExports({title:'Finalora D05 — Page Organiser Plan',
    tool:'Finalora D05 PDF Page Organiser plan',
    fileName:oneLine(fileName),
    generatedAt:oneLine(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:toCsv(a.planRows.map(r=>({output_position:r.outputPosition??'',
      original_page:r.page,rotate_degrees:r.rotate,moved:r.moved,
      removed:r.remove,total_pages:a.totalPages,
      kept_count:a.keptCount,kept_pct:a.keptPct,
      removed_count:a.removedCount,rotated_count:a.rotatedCount,
      caller_mismatch:a.callerMismatch,
      moved_count:a.movedCount,moved_pct:a.movedPct,
      rotated_pct:a.rotatedPct,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      max_page:a.maxPage,missing_count:a.missingCount,
      plan_rows_truncated:a.planRowsTruncated,
      output_order_truncated:a.outputOrderTruncated,
      unchanged_count:a.unchangedCount,
      rows_shown:a.planRowsShown,
      rows_truncated:a.planRowsTruncatedCount,
      removed_pages_truncated:a.removedPagesTruncated,
      rotations_truncated:a.rotationsTruncated})),
      ['output_position','original_page','rotate_degrees','moved','removed',
       'total_pages','kept_count','kept_pct','removed_count',
       'rotated_count','moved_count','moved_pct','rotated_pct',
       'inconsistent_facts','verdict','max_page','missing_count',
       'unchanged_count','caller_mismatch','plan_rows_truncated',
       'output_order_truncated','rows_shown','rows_truncated',
       'removed_pages_truncated','rotations_truncated']),
    lines:[`Pages: ${a.totalPages} planned · ${a.keptCount} kept · ${a.removedCount} removed · ${a.rotatedCount} rotated · ${a.movedCount} moved`,
      `Output order (original pages): ${a.outputOrder.slice(0,50).join(', ')||'—'}${a.keptCount>50?`, … (${a.keptCount-50} more)`:''}`,
      `Removed pages: ${a.removedPages.slice(0,50).join(', ')||'none'}${a.removedCount>50?`, … (${a.removedCount-50} more)`:''}`],
    limitations:'Plan from your organiser choices; output file size is known only after export. Rotations add to each page\'s existing rotation. Bookmarks/annotations handling depends on the source file.'});
}
// ---- Round 17 pass 16: D04 extract pages ---------------------------------
// Thinnest remaining document handler (live plan, no verdict/exports).
// Page facts come from the parsed ranges against the loaded page count.
// Round 49 pass 48 (D04): string/boolean page facts, a
// 1e9-page whole document Passed, a caller omittedCount lie
// ignored, and control label/name/stamp downgrade/clean;
// caller-omitted disagreement and duplicated share derived.
// Page counts only — document text never exported.
const strictLine49=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
// Round 64 pass 59 (D04): caller share/count/order/run copies and
// a duplicated list contradicting the pages sequence downgrade,
// a descending (reverse-order) selection warns instead of
// Passing as whole/in-order, forged label/name/stamp stripped,
// omitted-page CSV list bounded with its true count. Page
// counts only, never document text (SECRET-asserted).
// Round 75 pass 70 (D04): caller verdict/reasons/flag/range/
// omitted-list copies that disagree downgrade (previously
// Ready/Passed); forged/bidi/control label/name/stamp drop
// whole and exported duplicated/omitted lists are bounded
// with true counts (SECRET previously exported, JSON
// omitted list unbounded). Document text never exported.
export function extractAnalysis({total,pageCount=null,uniquePages=null,
    duplicatedPages=[],omittedCount=null,label='',pages=null,
    keptPct:callerKept=null,omittedPct:callerOmittedPct=null,
    outputPct:callerOutputPct=null,
    duplicatedCount:callerDupCount=null,
    extraCopies:callerExtra=null,wholeDocument:callerWhole=null,
    runs:callerRuns=null,inOrder:callerInOrder=null,
    firstPage:callerFirst=null,lastPage:callerLast=null,
    maxCopies:callerMaxCopies=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    descending:callerDescending=null,
    dupListMismatch:callerDupListMismatch=null,
    countsMismatch:callerCountsMismatch=null,
    invalidPages:callerInvalidPages=null,
    pagesDerived:callerPagesDerived=null,
    duplicatedPct:callerDupPct=null,
    meanRunLength:callerMeanRun=null,
    omittedPages:callerOmittedPages=null,
    omittedListTruncated:callerOmittedTrunc=null,
    callerOmittedDisagrees:callerOmittedDisCopy=null,
    ranges:callerRanges=null}={}){
  let badType=[total,pageCount,uniquePages,omittedCount].some(x=>
      x!==null&&x!==undefined&&typeof x!=='number')
    ||[total,pageCount,uniquePages,omittedCount].some(x=>
      typeof x==='number'&&x!==Math.floor(x))
    ||(label!==''&&label!==null&&label!==undefined
      &&(typeof label!=='string'||label.length>200
        ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(label)
        ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
          .test(label)))
    ||(duplicatedPages!==undefined&&!Array.isArray(duplicatedPages))
    ||(Array.isArray(duplicatedPages)&&duplicatedPages.some(x=>
      typeof x!=='number'||x!==Math.floor(x)))
    ||(Array.isArray(pages)&&pages.some(x=>typeof x!=='number'
      ||x!==Math.floor(x)));
  const t=Math.floor(finite(total,'total'));
  if(t>100000)badType=true;
  if(t<1)throw new Error('total must be at least 1 page.');
  // Pass 27: omitted/extra copies are derived; the duplicated list is
  // sanitised to in-range pages and only believed when extra copies
  // actually exist (a caller list cannot invent duplication).
  // Round 33 pass 32: D04 was the thinnest document tool and ignored
  // the pages[] sequence the handler already passes, trusting caller
  // counts instead. When pages are supplied every count, the omitted
  // list, runs and order are derived from the sequence; caller counts
  // that disagree (or a duplicated list longer than the extra copies
  // can explain) flag inconsistency and downgrade Passed/Ready.
  let n,u,dup,invalidPages=0,countsMismatch=false,inconsistent=false,
    runs=null,inOrder=null,firstPage=null,lastPage=null,maxCopies=null,
    omittedPages=null,omittedListTruncated=false,validSet=null;
  const labelBad=label!==''&&label!==null&&label!==undefined
    &&(typeof label!=='string'||label.length>200
      ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(label)
      ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
        .test(label));
  const callerN=pageCount===null||pageCount===undefined?null
      :Math.floor(finite(pageCount,'pageCount')),
    callerU=uniquePages===null||uniquePages===undefined?null
      :Math.floor(finite(uniquePages,'uniquePages'));
  if(pages!==null&&pages!==undefined){
    if(!Array.isArray(pages)||!pages.length)
      throw new Error('pages must be a non-empty list when supplied.');
    if(pages.length>100000)
      throw new Error('pages list is implausibly large.');
    const valid=pages.map(Number)
      .filter(p=>Number.isInteger(p)&&p>=1&&p<=t);
    invalidPages=pages.length-valid.length;
    if(!valid.length)
      throw new Error('pages contains no in-range page.');
    const counts=new Map();
    for(const p of valid)counts.set(p,(counts.get(p)||0)+1);
    validSet=new Set(valid);
    n=valid.length;u=counts.size;
    dup=[...counts.entries()].filter(([,c])=>c>1)
      .map(([p])=>p).sort((a,b)=>a-b);
    maxCopies=Math.max(...counts.values());
    runs=1;inOrder=true;
    for(let i=1;i<valid.length;i++){
      if(valid[i]!==valid[i-1]+1)runs++;
      if(valid[i]<valid[i-1])inOrder=false;}
    firstPage=valid[0];lastPage=valid[valid.length-1];
    if(t<=10000)omittedPages=Array.from({length:t},(_,i)=>i+1)
      .filter(p=>!counts.has(p));
    else omittedListTruncated=t-u>0;
    countsMismatch=(callerN!==null&&callerN!==n)||
      (callerU!==null&&callerU!==u);
    inconsistent=invalidPages>0||countsMismatch||badType;
    if(labelBad||!String(label??'').trim())
      label=valid.slice(0,24).join(', ')+
        (valid.length>24?` … (${valid.length} pages)`:'');
  }else{
    n=callerN;u=callerU;
    if(n===null||u===null)
      throw new Error('pageCount/uniquePages are required without pages.');
    if(n<1||u<1||u>t||n<u)
      throw new Error('pageCount/uniquePages are inconsistent with total.');
    const listed=Array.isArray(duplicatedPages)
      ?[...new Set(duplicatedPages.map(Number)
        .filter(p=>Number.isInteger(p)&&p>=1&&p<=t))]
        .sort((a,b)=>a-b):[];
    // Each duplicated page needs at least one extra copy, and with no
    // extra copies no page is duplicated: a longer list contradicts
    // the counts and cannot be believed as named.
    if(listed.length>n-u){inconsistent=true;dup=[];}
    else dup=listed;
    if(labelBad)label='';
    if(badType)inconsistent=true;
  }
  const extra=n-u,omitted=t-u;
  const dupListMismatch=pages!==null&&pages!==undefined
    &&Array.isArray(duplicatedPages)&&duplicatedPages.length>0
    &&([...new Set(duplicatedPages.map(Number))]
      .sort((a,b)=>a-b).join(',')!==dup.join(','));
  if(dupListMismatch)inconsistent=true;
  const descending=inOrder===false&&n>1&&firstPage>lastPage
    &&runs===n;
  const dis64=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=dis64(callerKept,round(u/t*100,1))
    ||dis64(callerOmittedPct,round(omitted/t*100,1))
    ||dis64(callerOutputPct,round(n/t*100,1))
    ||dis64(callerDupCount,dup.length,0)
    ||dis64(callerExtra,extra,0)
    ||dis64(callerRuns,runs,0)
    ||dis64(callerFirst,firstPage,0)
    ||dis64(callerLast,lastPage,0)
    ||dis64(callerMaxCopies,maxCopies,0)
    ||(callerWhole!==null&&callerWhole!==undefined
      &&(typeof callerWhole!=='boolean'
        ||callerWhole!==(omitted===0&&!extra)))
    ||(callerInOrder!==null&&callerInOrder!==undefined
      &&(typeof callerInOrder!=='boolean'
        ||callerInOrder!==inOrder));
  if(callerMismatch)inconsistent=true;
  const callerOmittedDisagrees=omittedCount!==null
    &&omittedCount!==undefined&&Number(omittedCount)!==omitted;
  if(callerOmittedDisagrees)inconsistent=true;
  const reasons=[`Output has ${n} page(s) from ${u} unique source page(s) of ${t}; ${omitted} page(s) omitted.`];
  if(extra)reasons.push(dup.length
    ?`Duplicated in output: ${dup.slice(0,24).join(', ')}${dup.length>24?`, … (${dup.length} duplicated pages)`:''} (${extra} extra cop${extra===1?'y':'ies'}) — repeating a page duplicates it, order is kept.`
    :`${extra} extra cop${extra===1?'y':'ies'} in the output, but the duplicated pages were not named.`);
  if(inconsistent)
    reasons.push('Some supplied page facts contradicted the derived selection (out-of-range pages, caller counts that disagree, or a duplicated list the extra copies cannot explain); derived values above replace the caller copies.');
  if(descending)reasons.push('Pages run in reverse document order — check this is intentional before extracting.');
  if(callerMismatch||dupListMismatch)
    reasons.push('Caller selection copies disagree with the derived page sequence; derived values above replace them.');
  if(omitted===0&&!extra&&!inconsistent&&!descending)reasons.push('Passed: whole document, in order — extraction only re-saves it (plus any title set).');
  else if(omitted>t/2)reasons.push('More than half the document is omitted — check the ranges cover every intended page.');
  else if(!extra&&!inconsistent&&!descending)reasons.push('Passed: no page is duplicated; every output page appears once, within the document page range.');
  let verdict=extra?'Warning — duplicated pages in output'
      :inconsistent?'Warning — inconsistent page facts'
      :descending?'Warning — pages in reverse document order'
      :omitted===0?'Passed — whole document extracted'
      :omitted>t/2?'Warning — most of the document is omitted'
      :'Ready — page selection set';
  const duplicatedPct=u?round(dup.length/u*100,1):null;
  const meanRunLength=runs?round(n/runs,2):null;
  const disB70=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const omittedBad=callerOmittedPages!==null
    &&callerOmittedPages!==undefined
    &&(!Array.isArray(callerOmittedPages)
      ||callerOmittedPages.length!==omitted
      ||callerOmittedPages.some((p,i)=>typeof p!=='number'
        ||p!==Math.floor(p)||p<1||p>t
        ||(i>0&&p<=callerOmittedPages[i-1])
        ||(validSet&&validSet.has(p))));
  const rangesBad=callerRanges!==null&&callerRanges!==undefined
    &&(!Array.isArray(callerRanges)||!callerRanges.length
      ||callerRanges.length>100000
      ||callerRanges.some(r=>!Array.isArray(r)||r.length!==2
        ||r.some(x=>typeof x!=='number'||x!==Math.floor(x))
        ||r[0]<1||r[1]<r[0]||r[1]>t)
      ||callerRanges.reduce((s,r)=>s+(r[1]-r[0]+1),0)!==n);
  const copyMismatch70=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB70(callerInc,inconsistent)
    ||disB70(callerMismatchCopy,callerMismatch)
    ||disB70(callerDescending,descending)
    ||disB70(callerDupListMismatch,dupListMismatch)
    ||disB70(callerCountsMismatch,countsMismatch)
    ||dis64(callerInvalidPages,invalidPages,0)
    ||disB70(callerPagesDerived,pages!==null&&pages!==undefined)
    ||dis64(callerDupPct,duplicatedPct)
    ||dis64(callerMeanRun,meanRunLength)
    ||disB70(callerOmittedTrunc,omittedListTruncated)
    ||disB70(callerOmittedDisCopy,callerOmittedDisagrees)
    ||omittedBad||rangesBad;
  if(copyMismatch70){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag/range/omitted-list copies disagreed with the derived page sequence; derived values above replace them.');
    if(verdict.startsWith('Ready')||verdict.startsWith('Passed'))
      verdict='Warning — inconsistent page facts';}
  return {total:t,pageCount:n,uniquePages:u,duplicatedPages:dup,
    duplicatedCount:dup.length,extraCopies:extra,
    duplicatedShown:Math.min(100,dup.length),
    duplicatedTruncatedCount:Math.max(0,dup.length-100),
    omittedShown:omittedPages
      ?Math.min(100,omittedPages.length):null,
    omittedTruncatedCount:omittedPages
      ?Math.max(0,omittedPages.length-100):omitted,
    omittedCount:omitted,omittedPct:round(omitted/t*100,1),
    keptPct:round(u/t*100,1),outputPct:round(n/t*100,1),
    wholeDocument:omitted===0&&!extra,
    pagesDerived:pages!==null&&pages!==undefined,
    invalidPages,countsMismatch,inconsistentFacts:inconsistent,
    runs,inOrder,firstPage,lastPage,maxCopies,
    omittedPages,omittedListTruncated,
    callerOmittedDisagrees,callerMismatch,dupListMismatch,
    descending,duplicatedPct,meanRunLength,
    label:typeof label==='string'
      ?strictLine49(label).slice(0,200):'',
    verdict,reasons};
}
export function extractExports(input,{fileName='',generatedAt=null}={}){
  const strip70=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':v.replace(/[\r\n]+/g,' ').trim().slice(0,300);
  fileName=strip70(fileName);
  const a=extractAnalysis(input);
  return reportExports({title:'Finalora D04 — Extract Pages Plan',
    tool:'Finalora D04 Extract Pages',fileName,
    generatedAt:strip70(generatedAt)||null,
    analysis:a,
    extra:{duplicatedPages:a.duplicatedPages.slice(0,100),
      omittedPages:a.omittedPages
        ?a.omittedPages.slice(0,100):null},
    csv:metricCsv([['total_pages',a.total],['output_pages',a.pageCount],
      ['unique_source_pages',a.uniquePages],['omitted_pages',a.omittedCount],
      ['omitted_pct',a.omittedPct],['kept_pct',a.keptPct],
      ['output_pct',a.outputPct],
      ['extra_copies',a.extraCopies],
      ['duplicated_pages',a.duplicatedPages.slice(0,100).join(' ')
        +(a.duplicatedTruncatedCount
          ?` … (${a.duplicatedCount} duplicated)`:'')],
      ['duplicated_shown',a.duplicatedShown],
      ['duplicated_truncated_count',a.duplicatedTruncatedCount],
      ['omitted_truncated_count',a.omittedTruncatedCount],
      ['omitted_page_list',a.omittedPages
        ?a.omittedPages.slice(0,100).join(' ')
          +(a.omittedPages.length>100
            ?` … (${a.omittedPages.length} omitted)`:''):null],
      ['omitted_list_shown',a.omittedPages
        ?Math.min(100,a.omittedPages.length):null],
      ['caller_mismatch',a.callerMismatch],
      ['dup_list_mismatch',a.dupListMismatch],
      ['descending',a.descending],
      ['runs',a.runs],['in_order',a.inOrder],
      ['first_page',a.firstPage],['last_page',a.lastPage],
      ['max_copies',a.maxCopies],['invalid_pages',a.invalidPages],
      ['counts_mismatch',a.countsMismatch],
      ['caller_omitted_disagrees',a.callerOmittedDisagrees],
      ['duplicated_pct',a.duplicatedPct],
      ['mean_run_length',a.meanRunLength],
      ['inconsistent_facts',a.inconsistentFacts],
      ['whole_document',a.wholeDocument],
      ['pages',a.label],['verdict',a.verdict]]),
    lines:[`Output: ${a.pageCount} page(s): ${a.label||'—'}`,
      `Unique source pages: ${a.uniquePages} of ${a.total} (${a.keptPct}%) · Extra copies: ${a.extraCopies}`,
      ...(a.pagesDerived?[`Order: ${a.inOrder?'in document order':'not in document order'} · ${a.runs} run(s) · first ${a.firstPage}, last ${a.lastPage}`,
        `Omitted: ${a.omittedPages?(a.omittedPages.slice(0,24).join(', ')||'none')+(a.omittedPages.length>24?' …':''):'list withheld for a very large document'}`]:[])],
    limitations:'Page-selection plan from parsed ranges and the loaded page count; omitted and extra-copy counts are derived, not caller copies. It does not inspect page content, fonts or annotations carried into the extracted PDF.'});
}
// Round 50 pass 49 (D03): string/boolean page facts, non-string/
// control/over-long labels and a mode that contradicts the parts
// (single with many parts, every with unequal non-last parts;
// previously Ready) are inconsistent; name/stamp string-only,
// control-free. Document text is never exported.
const clean50=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim():'';
// Round 74 pass 69 (D03): caller verdict/reasons/flag/range/
// duplicate-list/mode/label-issue/gap copies that disagree
// and a reserved/traversal output label downgrade
// (previously Ready); forged/bidi/control labels and name/
// stamp drop whole (SECRET previously exported); exported
// part list bounded at 1,000 with true counts, markdown
// parts bounded at 100. Document text never exported.
// Round 59 pass 58 (D03): caller part/coverage/unique/output/
// size copies and per-part page copies that disagree and bidi/
// forged output labels downgrade (previously Ready); labels
// stripped of bidi/forged prefixes, duplicate-label reason list
// bounded with a true count, forged name/stamp stripped.
// Document text is never read or exported.
export function splitAnalysis({mode='ranges',total,parts=[],
    partCount:callerParts=null,coveragePct:callerCoverage=null,
    uniquePages:callerUnique=null,outputFiles:callerFiles=null,
    pageCount:callerPageCount=null,
    uncoveredPages:callerUncovered=null,
    largestPartPages:callerLargest=null,
    smallestPartPages:callerSmallest=null,
    averagePartPages:callerAverage=null,
    adjacentBoundaries:callerAdjacent=null,
    extraPageCopies:callerExtra=null,
    duplicatedPageCount:callerDupPages=null,
    gapRangeCount:callerGaps=null,
    medianPartPages:callerMedian=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    partSizeRange:callerRange=null,
    duplicateLabels:callerDupLabels=null,
    duplicateLabelCount:callerDupLabelCount=null,
    duplicateLabelsTruncated:callerDupTrunc=null,
    modeMismatch:callerModeMismatch=null,
    labelIssues:callerLabelIssues=null,
    gapsTruncated:callerGapsTrunc=null,
    uncoveredRanges:callerGapsList=null,
    duplicatedPages:callerDupPagesList=null,
    duplicatedTruncated:callerDupPagesTrunc=null}={}){
  const t=Math.floor(finite(total,'total'));
  if(t<1)throw new Error('total must be at least 1.');
  if(!Array.isArray(parts)||!parts.length||parts.length>100000)
    throw new Error('parts must be a non-empty list of at most 100000.');
  // Pass 38: absurd totals (1e12 pages previously planned), fractional
  // page facts, unknown modes and case-only label collisions (which
  // collide on Windows/macOS file systems) downgrade the verdict.
  const cleanMode=typeof mode==='string'
    ?mode.trim().toLowerCase():'';
  let inconsistentFacts=t>1000000||Number(total)!==t
    ||typeof total!=='number'||typeof mode!=='string'||
    !['ranges','every','single'].includes(cleanMode);
  let labelIssues=0;
  const rows=parts.map((p,i)=>{
    const from=Math.floor(finite(p?.from,`parts[${i}].from`)),
      to=Math.floor(finite(p?.to,`parts[${i}].to`));
    if(Number(p.from)!==from||Number(p.to)!==to
      ||typeof p?.from!=='number'||typeof p?.to!=='number')
      inconsistentFacts=true;
    const labelBad69=p?.label!==undefined&&p?.label!==null
      &&(typeof p.label!=='string'
        ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069/\\]/.test(p.label)
        ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(p.label)
        ||/[. ]$/.test(p.label.trim())
        ||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i
          .test(p.label.trim())
        ||p.label.trim()==='..'||p.label.trim()==='.'
        ||clean50(p.label).length>120);
    if(labelBad69){inconsistentFacts=true;labelIssues++;}
    if(p?.pages!==undefined&&p?.pages!==null
        &&p.pages!==to-from+1)inconsistentFacts=true;
    if(from<1||to<from||to>t)
      throw new Error(`parts[${i}] must satisfy 1 <= from <= to <= ${t}.`);
    const label=labelBad69?'':clean50(p?.label).trim().slice(0,120);
    return {from,to,pages:to-from+1,
      label:label||(from===to?`page-${from}`:`pages-${from}-${to}`)};});
  // Round 31 pass 30: interval sweep instead of a per-page loop, so a
  // hostile/huge page count cannot hang the plan; duplicated-page
  // list is capped with the true count derived, gap ranges, duplicate
  // output labels and adjacent mergeable parts are flagged.
  const pageCount=rows.reduce((s,r)=>s+r.pages,0);
  const events=[];
  for(const r of rows){events.push([r.from,1],[r.to+1,-1]);}
  events.sort((a,b)=>a[0]-b[0]||b[1]-a[1]);
  let depth=0,prev=1,unique=0,dupCount=0,gapRanges=0;
  const duplicated=[],gaps=[];
  for(const [at,delta] of events){
    if(at>prev){
      const span=at-prev;
      if(depth===0){gapRanges++;
        if(gaps.length<50)gaps.push({from:prev,to:at-1});}
      else{unique+=span;
        if(depth>1){dupCount+=span;
          for(let pg=prev;pg<at&&duplicated.length<1000;pg++)
            duplicated.push(pg);}}
      prev=at;}
    depth+=delta;}
  if(prev<=t){gapRanges++;
    if(gaps.length<50)gaps.push({from:prev,to:t});}
  const uncovered=t-unique;
  const labels=rows.map(r=>r.label);
  const lowerLabels=labels.map(l=>l.toLowerCase());
  const dupLabels=[...new Set(labels.filter((l,i)=>
    lowerLabels.indexOf(lowerLabels[i])!==i))];
  if(dupLabels.length&&labels.some((l,i)=>
    labels.indexOf(l)===i&&lowerLabels.indexOf(lowerLabels[i])!==i))
    inconsistentFacts=true;
  const sorted=[...rows].sort((a,b)=>a.from-b.from);
  const adjacent=sorted.filter((r,i)=>i&&sorted[i-1].to+1===r.from).length;
  const modeMismatch=(cleanMode==='single'&&rows.length!==1)
    ||(cleanMode==='every'&&sorted.some((r,i)=>
      i<sorted.length-1?r.pages!==sorted[0].pages
        :r.pages>sorted[0].pages));
  if(modeMismatch)inconsistentFacts=true;
  const dis=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const sizes=rows.map(r=>r.pages).sort((x,y)=>x-y);
  const median=sizes.length%2?sizes[(sizes.length-1)/2]
    :round((sizes[sizes.length/2-1]+sizes[sizes.length/2])/2,1);
  let callerMismatch=dis(callerParts,rows.length)
    ||dis(callerCoverage,round(unique/t*100,1),0.11)
    ||dis(callerUnique,unique)||dis(callerFiles,rows.length)
    ||dis(callerPageCount,pageCount)
    ||dis(callerUncovered,uncovered)
    ||dis(callerLargest,Math.max(...rows.map(r=>r.pages)))
    ||dis(callerSmallest,Math.min(...rows.map(r=>r.pages)))
    ||dis(callerAverage,round(pageCount/rows.length,2),0.011)
    ||dis(callerAdjacent,adjacent)
    ||dis(callerExtra,pageCount-unique)
    ||dis(callerDupPages,dupCount)||dis(callerGaps,gapRanges)
    ||dis(callerMedian,median,0.11);
  if(callerMismatch)inconsistentFacts=true;
  const reasons=[`${rows.length} part(s) covering ${unique} of ${t} page(s) (${round(unique/t*100,1)}%).`,
    `Largest part is ${Math.max(...rows.map(r=>r.pages))} page(s); smallest is ${Math.min(...rows.map(r=>r.pages))}.`];
  if(dupCount)
    reasons.push(`Page(s) ${duplicated.slice(0,10).join(', ')}${dupCount>10?` and ${dupCount-10} more`:''} appear in more than one part and will be duplicated across output PDFs.`);
  if(uncovered)reasons.push(`${uncovered} page(s) are not included in any part${gaps.length?` (first gap: pages ${gaps[0].from}-${gaps[0].to})`:''}.`);
  if(dupLabels.length)
    reasons.push(`Duplicate output label(s) (${dupLabels.slice(0,5).join(', ')}${dupLabels.length>5?`, and ${dupLabels.length-5} more`:''}) would collide as file names in the ZIP.`);
  if(rows.length>100)
    reasons.push(`${rows.length} output PDFs is a lot to manage; the ZIP is store-only, so total size is roughly the sum of the parts.`);
  if(rows.length===1&&!uncovered)
    reasons.push('A single part covering every page is a copy, not a split.');
  if(modeMismatch)
    reasons.push(`Mode "${cleanMode}" contradicts the ${rows.length} part(s) supplied, so the plan is described by its parts, not the mode label.`);
  if(inconsistentFacts)
    reasons.push('A page total, mode or output label fact was fractional, non-numeric, absurd, unknown, mode-contradicting or unsafe as a file name, so no clean Ready verdict is given.');
  let verdict=dupCount?'Warning — pages duplicated across parts'
      :uncovered?'Warning — some pages are not included'
      :dupLabels.length?'Warning — duplicate output labels would collide'
      :rows.length>100?'Warning — very many output files'
      :inconsistentFacts?'Warning — inconsistent split facts'
      :'Ready — split covers every page once';
  if(verdict.startsWith('Ready')&&rows.length>1)
    reasons.push(`Passed: parts partition all ${t} page(s) exactly once with unique output labels (${adjacent} adjacent boundary/boundaries).`);
  const disB69=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const arrDis69=(v,d)=>v!==null&&v!==undefined
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>JSON.stringify(x)!==JSON.stringify(d[i])));
  const copyMismatch69=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB69(callerInc,inconsistentFacts)
    ||disB69(callerMismatchCopy,callerMismatch)
    ||dis(callerRange,Math.max(...rows.map(r=>r.pages))
      -Math.min(...rows.map(r=>r.pages)))
    ||arrDis69(callerDupLabels,dupLabels.slice(0,50))
    ||dis(callerDupLabelCount,dupLabels.length)
    ||disB69(callerDupTrunc,dupLabels.length>50)
    ||disB69(callerModeMismatch,modeMismatch)
    ||dis(callerLabelIssues,labelIssues)
    ||disB69(callerGapsTrunc,gapRanges>gaps.length)
    ||arrDis69(callerGapsList,gaps)
    ||arrDis69(callerDupPagesList,duplicated)
    ||disB69(callerDupPagesTrunc,dupCount>duplicated.length);
  if(copyMismatch69){inconsistentFacts=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived split plan; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent split facts';}
  const sortedSizes=rows.map(r=>r.pages).sort((x,y)=>x-y);
  return {mode:['ranges','every','single'].includes(cleanMode)
      ?cleanMode:'ranges',inconsistentFacts,
    medianPartPages:sortedSizes.length%2
      ?sortedSizes[(sortedSizes.length-1)/2]
      :round((sortedSizes[sortedSizes.length/2-1]+
        sortedSizes[sortedSizes.length/2])/2,1),
    partSizeRange:Math.max(...rows.map(r=>r.pages))-
      Math.min(...rows.map(r=>r.pages)),
    outputFiles:rows.length,
    total:t,parts:rows,
    partCount:rows.length,pageCount,uniquePages:unique,
    coveragePct:round(unique/t*100,1),uncoveredPages:uncovered,
    uncoveredRanges:gaps,
    duplicatedPages:duplicated,duplicatedPageCount:dupCount,
    duplicatedTruncated:dupCount>duplicated.length,
    extraPageCopies:pageCount-unique,
    largestPartPages:Math.max(...rows.map(r=>r.pages)),
    smallestPartPages:Math.min(...rows.map(r=>r.pages)),
    averagePartPages:round(pageCount/rows.length,2),
    duplicateLabels:dupLabels.slice(0,50),
    duplicateLabelCount:dupLabels.length,
    duplicateLabelsTruncated:dupLabels.length>50,
    adjacentBoundaries:adjacent,callerMismatch,
    modeMismatch,labelIssues,gapRangeCount:gapRanges,
    gapsTruncated:gapRanges>gaps.length,
    verdict,reasons};
}
export function splitExports(input,{fileName='',generatedAt=null}={}){
  const a0=splitAnalysis(input);
  const a={...a0,parts:a0.parts.slice(0,1000),
    partsTruncated:Math.max(0,a0.partCount-1000)};
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':clean50(v).trim().slice(0,300);
  return reportExports({title:'Finalora D03 — Split Plan',
    tool:'Finalora D03 Split Plan',fileName:clean(fileName),
    generatedAt:clean(generatedAt)||null,analysis:a,
    csv:toCsv(a.parts.map((p,i)=>({part:i+1,label:p.label,from:p.from,
      to:p.to,pages:p.pages,share_pct:round(p.pages/a.total*100,1),
      coverage_pct:a.coveragePct,median_part_pages:a.medianPartPages,
      mode_mismatch:a.modeMismatch,label_issues:a.labelIssues,
      gap_ranges:a.gapRangeCount,caller_mismatch:a.callerMismatch,
      duplicate_label_count:a.duplicateLabelCount,
      parts_truncated:a.partsTruncated,
      part_count:a.partCount,unique_pages:a.uniquePages,
      uncovered_pages:a.uncoveredPages,
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['part','label','from','to','pages','share_pct','coverage_pct',
       'median_part_pages','mode_mismatch','label_issues','gap_ranges',
       'caller_mismatch','duplicate_label_count','parts_truncated',
       'part_count',
       'unique_pages','uncovered_pages',
       'inconsistent_facts','verdict']),
    lines:[`Mode: ${a.mode}; ${a.partCount} part(s) from ${a.total} page(s)`,
      `Coverage: ${a.coveragePct}% (${a.uniquePages} unique pages) · Output pages: ${a.pageCount} · Extra copies: ${a.extraPageCopies}`,
      `Part sizes: largest ${a.largestPartPages}, smallest ${a.smallestPartPages}, average ${a.averagePartPages} · Duplicated pages: ${a.duplicatedPageCount} · Uncovered: ${a.uncoveredPages}`],
    mdLines:['','| Part | Label | Pages |','|---|---|---|',
      ...a.parts.slice(0,100).map((p,i)=>
        `| ${i+1} | ${p.label} | ${p.from}-${p.to} |`),
      ...(a.partCount>100
        ?[`… and ${a.partCount-100} more part(s)`]:[])],
    limitations:'Plan only — output file sizes are known only after each part is written. Split copies pages with pdf-lib; encrypted or signed PDFs are refused, never silently altered.'});
}
