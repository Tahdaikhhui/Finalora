// Document Studio analysis, lazy group (Round 29): D01 metadata, D12 technical report.
// Moved verbatim from analysis-document.js so tools/document.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {round,numOrNull,strOrEmpty,PAGE_SIZES,mdSafe,metricCsv,reportExports} from './analysis-shared.js';

// Round 36 pass 35 (D12): whole pages/bytes (fractional/negative
// flagged, never reported as measured), page points beyond the PDF
// 14,400 pt limit, unparseable or out-of-order created/modified
// dates, text word/character impossibilities and a detail object
// with no document facts at all downgrade instead of passing clean;
// dates/names single-line, passed-reason on the PDF path. Counts
// only for text — document text is never exported.
// Round 51 pass 50 (D12): string/boolean counts, non-string or
// control-char metadata, absurd page counts (1e9 pages previously
// Passed), under a byte per page, an absurd average word length
// and future created/modified dates downgrade. Name/stamp
// string-only; metadata
// values and document text are never exported, counts only.
// Round 67 pass 62 (D12): caller verdict/derived copies, bidi/
// forged/over-long metadata or dates, a sub-100-byte PDF,
// pre-1970 dates and text words with no character count
// downgrade (previously Passed, SECRET/bidi exported raw);
// forged name/stamp/dates dropped whole.
const clean51=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim():'';
const clean62=v=>{const t=clean51(v);
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
    .test(t)?'':t;};
export function documentReportAnalysis(detail={}){
  if(!detail||typeof detail!=='object'||Array.isArray(detail))detail={};
  const oneLine=v=>clean51(v);
  let inconsistent=false;
  const wholeOrNull=v=>{if(v!==undefined&&v!==null
      &&typeof v!=='number')inconsistent=true;
    const n=typeof v==='number'&&Number.isFinite(v)?v:null;
    if(n===null)return null;
    if(n<0||n!==Math.floor(n))inconsistent=true;
    return n<0?null:Math.floor(n);};
  const pages=wholeOrNull(detail.pages),
    size=wholeOrNull(detail.sizeBytes);
  const fp=detail.firstPagePoints;
  let pageSize=null;
  if(fp!==undefined&&fp!==null&&(typeof fp!=='object'
    ||[fp.width,fp.height].some(v=>v!==undefined&&v!==null
      &&typeof v!=='number')))inconsistent=true;
  if(fp&&typeof fp==='object'
      &&(numOrNull(fp.width)!==null||numOrNull(fp.height)!==null)){
    const w=typeof fp.width==='number'?fp.width:null,
      h=typeof fp.height==='number'?fp.height:null;
    if(w===null||h===null||w<=0||h<=0||w>14400||h>14400)
      inconsistent=true;
    else{
      const match=PAGE_SIZES.find(([,pw,ph])=>
        (Math.abs(w-pw)<=3&&Math.abs(h-ph)<=3)
        ||(Math.abs(w-ph)<=3&&Math.abs(h-pw)<=3));
      pageSize={widthPt:round(w,1),heightPt:round(h,1),
        widthMm:round(w*25.4/72,1),heightMm:round(h*25.4/72,1),
        orientation:w>h?'landscape':w<h?'portrait':'square',
        namedSize:match?match[0]:'Custom / unrecognised'};}}
  const metaFields=['title','author','subject','keywords','creator','producer'];
  if(metaFields.some(f=>detail[f]!==undefined&&detail[f]!==null
    &&(typeof detail[f]!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
        .test(detail[f])||detail[f].length>1000
      ||/^\s*-?\s*(passed|verdict)\s*:/i.test(detail[f]))))
    inconsistent=true;
  if([detail.created,detail.modified].some(v=>v!==undefined&&v!==null
    &&(typeof v!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||v.length>64
      ||/^\s*-?\s*(passed|verdict)\s*:/i.test(v))))
    inconsistent=true;
  const present=metaFields.filter(f=>clean51(detail[f]));
  const missing=metaFields.filter(f=>!clean51(detail[f]));
  const date62=v=>clean62(v).slice(0,64)||null;
  const created=date62(detail.created),
    modified=date62(detail.modified);
  const createdMs=created?Date.parse(created):null,
    modifiedMs=modified?Date.parse(modified):null;
  const futureMs=Date.now()+86400000;
  if((detail.created&&!created)||(detail.modified&&!modified)
      ||(created&&Number.isNaN(createdMs))
      ||(modified&&Number.isNaN(modifiedMs))
      ||(createdMs!==null&&createdMs>futureMs)
      ||(modifiedMs!==null&&modifiedMs>futureMs)
      ||(createdMs!==null&&createdMs<0)
      ||(modifiedMs!==null&&modifiedMs<0)
      ||(createdMs!==null&&modifiedMs!==null
        &&!Number.isNaN(createdMs)&&!Number.isNaN(modifiedMs)
        &&modifiedMs<createdMs))inconsistent=true;
  const ts=detail.textStatistics&&typeof detail.textStatistics==='object'
    &&!Array.isArray(detail.textStatistics)
    ?detail.textStatistics:null;
  if(detail.textStatistics!==undefined&&detail.textStatistics!==null
    &&!ts)inconsistent=true;
  const textWords=ts?wholeOrNull(ts.words):null,
    textCharacters=ts?wholeOrNull(ts.characters):null;
  const avgCharsPerWord=textWords>0&&textCharacters!==null
    ?round(textCharacters/textWords,2):null;
  if(ts&&(textWords===null
      ||(textWords>0&&textCharacters===null)
      ||textWords>10000000
      ||(textCharacters!==null&&textCharacters>50000000)
      ||(textCharacters!==null&&textWords!==null
        &&textWords>textCharacters)
      ||(avgCharsPerWord!==null&&avgCharsPerWord>100)))
    inconsistent=true;
  if(pages!==null&&pages>1000000)inconsistent=true;
  if(pages>0&&size!==null&&(size<pages||size<100))
    inconsistent=true;
  const isPdf=pages!==null||pageSize!==null
    ||detail.pages!==undefined||detail.firstPagePoints!==undefined;
  const hasFacts=isPdf||ts!==null;
  const num62=(k,d,tol=0.0011)=>detail[k]!==undefined
    &&(d===null||typeof detail[k]!=='number'
      ||Math.abs(detail[k]-d)>tol);
  const callerMismatch=['verdict','reasons','inconsistentFacts',
      'callerMismatch'].some(k=>k in detail)
    ||num62('sizeMiB',size===null?null:round(size/1048576,3))
    ||num62('sizeGiB',size===null?null:round(size/1073741824,3))
    ||num62('bytesPerPage',
      pages>0&&size!==null?Math.round(size/pages):null,0)
    ||num62('metadataPresentCount',present.length,0)
    ||num62('metadataMissingCount',missing.length,0)
    ||num62('metadataCompletenessPct',
      isPdf?round(present.length/metaFields.length*100):null,0.11)
    ||num62('pageAspect',pageSize
      ?round(pageSize.widthPt/pageSize.heightPt,4):null)
    ||num62('textWords',textWords,0)
    ||num62('textCharacters',textCharacters,0)
    ||num62('avgCharsPerWord',avgCharsPerWord)
    ||(detail.isPdf!==undefined&&detail.isPdf!==isPdf)
    ||(detail.metadataPresent!==undefined
      &&JSON.stringify(detail.metadataPresent)
        !==JSON.stringify(present))
    ||(detail.metadataMissing!==undefined
      &&JSON.stringify(detail.metadataMissing)
        !==JSON.stringify(missing));
  if(callerMismatch)inconsistent=true;
  const reasons=[];
  if(isPdf&&pages!==null&&pages<=0)reasons.push('PDF reports zero pages.');
  if(isPdf&&pages===null)
    reasons.push('Page count is unknown, so per-page facts cannot be checked.');
  if(isPdf&&!clean51(detail.title))reasons.push('No document title metadata — readers and search indexes will fall back to the filename.');
  if(isPdf&&!clean51(detail.author))reasons.push('No author metadata recorded.');
  if(pageSize&&pageSize.namedSize.startsWith('Custom'))
    reasons.push(`First page is ${pageSize.widthMm}×${pageSize.heightMm} mm — not a standard A/Letter size; check print scaling.`);
  if(!isPdf&&ts&&!(textWords>0))
    reasons.push('Text file contains no words.');
  if(!hasFacts)
    reasons.push('No document facts were supplied — neither PDF page/metadata facts nor text statistics — so nothing could be checked.');
  if(inconsistent)
    reasons.push('Some supplied document facts were fractional, negative, out of range or contradicted each other (pages, size, page points, dates or text counts); whole derived values above replace the caller copies.');
  const verdict=(isPdf&&pages!==null&&pages<=0)?'Failed — zero pages'
    :reasons.length?'Warning':'Passed (document sanity checks)';
  if(isPdf&&verdict.startsWith('Passed'))
    reasons.push(`Passed: ${pages} page(s)${pageSize?`, first page ${pageSize.namedSize} ${pageSize.orientation}`:''}, title and author metadata present.`);
  // Text path keeps its established empty-reasons Passed shape
  // (locked in round14/36 tests); PDF path carries Passed: above.
  return {verdict,reasons,isPdf,pages,sizeBytes:size,
    sizeMiB:size===null?null:round(size/1048576,3),
    sizeGiB:size===null?null:round(size/1073741824,3),pageSize,
    pageAspect:pageSize?round(pageSize.widthPt/pageSize.heightPt,4):null,
    metadataPresent:present,metadataMissing:missing,
    metadataPresentCount:present.length,
    metadataMissingCount:missing.length,
    metadataCompletenessPct:isPdf?round(present.length/metaFields.length*100):null,
    bytesPerPage:pages>0&&size!==null?Math.round(size/pages):null,
    textWords,textCharacters,avgCharsPerWord,callerMismatch,
    inconsistentFacts:inconsistent,
    created,modified};
}

export function documentReportExports(detail,{fileName='',generatedAt=null}={}){
  fileName=clean62(fileName).slice(0,255);
  generatedAt=clean62(generatedAt).slice(0,80)||null;
  const a=documentReportAnalysis(detail);
  const limitations='Encrypted/signed PDFs and advanced redaction are not supported. Metadata is as declared by the file; page size is the first page only.';
  // Round 24 pass 23: txt export + fuller measured facts in CSV/
  // Markdown/txt (was JSON/Markdown/CSV only, five CSV metrics).
  const rows=[{metric:'verdict',value:a.verdict},
    {metric:'isPdf',value:a.isPdf},{metric:'pages',value:a.pages??''},
    {metric:'namedPageSize',value:a.pageSize?.namedSize??''},
    {metric:'pageWidthMm',value:a.pageSize?.widthMm??''},
    {metric:'pageHeightMm',value:a.pageSize?.heightMm??''},
    {metric:'orientation',value:a.pageSize?.orientation??''},
    {metric:'metadataCompletenessPct',value:a.metadataCompletenessPct??''},
    {metric:'metadataPresent',value:a.metadataPresent.join(' ')},
    {metric:'metadataMissing',value:a.metadataMissing.join(' ')},
    {metric:'bytesPerPage',value:a.bytesPerPage??''},
    {metric:'created',value:a.created??''},
    {metric:'modified',value:a.modified??''},
    {metric:'sizeBytes',value:a.sizeBytes??''},
    {metric:'metadataPresentCount',value:a.metadataPresentCount},
    {metric:'textWords',value:a.textWords??''},
    {metric:'textCharacters',value:a.textCharacters??''},
    {metric:'avgCharsPerWord',value:a.avgCharsPerWord??''},
    {metric:'sizeMiB',value:a.sizeMiB??''},
    {metric:'sizeGiB',value:a.sizeGiB??''},
    {metric:'pageAspect',value:a.pageAspect??''},
    {metric:'metadataMissingCount',value:a.metadataMissingCount},
    {metric:'callerMismatch',value:a.callerMismatch},
    {metric:'inconsistentFacts',value:a.inconsistentFacts}];
  const factLines=[`Kind: ${a.isPdf?'PDF':'text'} · Pages: ${a.pages??'—'} · Size: ${a.sizeBytes??'—'} bytes (${a.sizeMiB??'—'} MiB) · Bytes per page: ${a.bytesPerPage??'—'}`,
    `Text: ${a.textWords??'—'} word(s), ${a.textCharacters??'—'} character(s), ${a.avgCharsPerWord??'—'} chars/word (counts only)`,
    a.pageSize?`First page: ${a.pageSize.namedSize}, ${a.pageSize.widthMm}×${a.pageSize.heightMm} mm (${a.pageSize.widthPt}×${a.pageSize.heightPt} pt, ${a.pageSize.orientation})`:'First page: — (no page size measured)',
    `Metadata completeness: ${a.metadataCompletenessPct===null?'—':a.metadataCompletenessPct+'%'} (present: ${a.metadataPresent.join(', ')||'none'}; missing: ${a.metadataMissing.join(', ')||'none'})`,
    `Created: ${a.created||'—'} · Modified: ${a.modified||'—'}`];
  return {analysis:a,csv:toCsv(rows,['metric','value']),
    markdown:['# Finalora D12 — Document Technical Report','',
      `- File: ${mdSafe(fileName)||'—'}`,`- Generated: ${generatedAt||'—'}`,
      ...factLines.map(l=>`- ${l}`),
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),
      '','## Limitations','',limitations,''].join('\n'),
    txt:['Finalora D12 — Document Technical Report',
      ...(fileName?[`File: ${fileName}`]:[]),...factLines,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora D12 Document Technical Report',
      fileName,generatedAt,...a,limitations},null,2)};
}
// ---- Round 18 pass 17: D01 metadata + D03 split + D07 page preview ------
// Thinnest remaining document handlers (no verdict; D01 no export at all).
// Declared metadata and measured page geometry only — metadata can be
// absent or inaccurate and is reported as declared, never verified.
// Round 55 pass 54 (D01): no size at all, a scan with no distinct
// count, bidi/forged declared fields and caller completeness/
// bytes-per-page/field-count copies that disagree with the derived
// facts downgrade (previously Passed); name/stamp/declared fields
// bidi-free. Declared metadata is reported as declared; document
// text fields are never read or exported.
const clean55=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim():'';
// Round 68 pass 63 (D01): forged declared fields are dropped
// whole (previously flagged but exported raw with SECRET),
// caller sizeGiB/unscanned/declared-completeness/char-count/
// flag/verdict copies that disagree and a sub-100-byte PDF
// downgrade; forged name/stamp dropped in exports. Declared
// metadata only; document text never read or exported.
export function pdfMetadataAnalysis({pages=null,sizeBytes=null,title='',
    author='',subject='',keywords='',creator='',producer='',
    distinctSizeCount=null,scannedPages=null,
    completenessPct:callerComplete,declaredFieldCount:callerDeclared,
    bytesPerPage:callerBpp,sizeMiB:callerMiB,
    mixedPageSizes:callerMixed,presentFields:callerPresent,
    missingFields:callerMissing,scannedPct:callerScannedPct,
    sizeGiB:callerGiB,unscannedPages:callerUnscanned,
    declaredCompletenessPct:callerDeclaredPct,
    titleChars:callerTitleChars,authorChars:callerAuthorChars,
    declaredChars:callerDeclaredChars,
    bytesPerPageMiB:callerBppMiB,creatorPresent:callerCreatorP,
    producerPresent:callerProducerP,missingSize:callerMissingSize,
    ...caller}={}){
  // Pass 27: counts are whole/non-negative or unknown (null) — a
  // negative size or fractional page count is never reported as a
  // measured fact; declared strings are single-line in the report.
  // Round 37 pass 36: fractional/absurd counts, a zero-byte file with
  // pages, distinct sizes beyond the pages actually scanned, and a
  // scanned count beyond the page count are inconsistent facts that
  // downgrade a Passed/Ready verdict (values capped/derived, and
  // declared metadata text itself is still reported as declared).
  const whole=v=>{const n=numOrNull(v);
    return n===null||n<0?null:Math.floor(n);};
  // Round 48 pass 47 (D01): an absurd bytes-per-page (1 page
  // at 100 GB previously Passed), scannedPages=0 with pages
  // present, and non-string/control name/stamp downgrade;
  // field-length facts derived. Declared metadata only —
  // document text fields are never read or exported.
  // Round 43 pass 42 (D01): non-number counts, an absurd file
  // size (1e15 bytes previously Passed), under 10 bytes per
  // page, distinct sizes claimed with no scan, and non-string/
  // control-char/over-long declared fields are inconsistent;
  // declared text is single-line and capped, never document text.
  const badWhole=v=>{const n=numOrNull(v);
    return v!==null&&v!==undefined&&(typeof v!=='number'
      ||n!==null&&(n<0||n!==Math.floor(n)));};
  const rawFields=[title,author,subject,keywords,creator,producer];
  const fieldBad=rawFields.some(v=>v!==''&&v!==null
    &&v!==undefined&&(typeof v!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||v.length>2000
      ||/^\s*(passed|verdict)\s*:/i.test(v)));
  const line=v=>{const t=clean55(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,2000);};
  const p=whole(pages),size=whole(sizeBytes);
  let inconsistent=badWhole(pages)||badWhole(sizeBytes)
    ||badWhole(distinctSizeCount)||badWhole(scannedPages)
    ||p>1_000_000||p>0&&size===0||size>1e12||fieldBad
    ||(p>0&&size!==null&&size<100)
    ||(p>0&&size>0&&size<p*10)
    ||(p>0&&size!==null&&size/p>268435456);
  const editable={title:line(title),author:line(author),
    subject:line(subject),keywords:line(keywords)};
  const present=Object.keys(editable).filter(k=>editable[k]);
  const missing=Object.keys(editable).filter(k=>!editable[k]);
  let distinct=whole(distinctSizeCount);
  let scanned=whole(scannedPages);
  if(p!==null&&scanned!==null&&scanned>p){inconsistent=true;scanned=p;}
  if(distinct!==null&&scanned!==null&&distinct>scanned){
    inconsistent=true;distinct=scanned;}
  if(distinct!==null&&p!==null&&distinct>p){
    inconsistent=true;distinct=p;}
  if(distinct===0&&scanned>0||scanned===0&&distinct>0)
    inconsistent=true;
  if(distinct>0&&scanned===null)inconsistent=true;
  if(p>0&&scanned===0)inconsistent=true;
  if(p>0&&size===null)inconsistent=true;
  if(scanned>0&&distinct===null)inconsistent=true;
  const disagree=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const listDiff=(v,d)=>v!==undefined&&v!==null
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>x!==d[i]));
  const callerMismatch=disagree(callerComplete,present.length*25,0)
    ||disagree(callerDeclared,present.length
      +(line(creator)?1:0)+(line(producer)?1:0),0)
    ||disagree(callerBpp,p>0&&size!==null?Math.round(size/p):null,0)
    ||disagree(callerMiB,size===null?null:round(size/1048576,3),0.0011)
    ||disagree(callerScannedPct,
      p>0&&scanned!==null?round(scanned/p*100,1):null,0.11)
    ||(callerMixed!==undefined&&callerMixed!==null
      &&callerMixed!==(distinct!==null&&distinct>1))
    ||listDiff(callerPresent,present)||listDiff(callerMissing,missing);
  const callerMismatch63=disagree(callerGiB,
      size===null?null:round(size/1073741824,3),0.0011)
    ||disagree(callerUnscanned,
      p!==null&&scanned!==null?Math.max(0,p-scanned):null,0)
    ||disagree(callerDeclaredPct,round((present.length
      +(line(creator)?1:0)+(line(producer)?1:0))/6*100,1),0.11)
    ||disagree(callerTitleChars,editable.title.length,0)
    ||disagree(callerAuthorChars,editable.author.length,0)
    ||disagree(callerDeclaredChars,rawFields.reduce((sum,v)=>
      sum+(typeof v==='string'?Math.min(v.length,2000):0),0),0)
    ||disagree(callerBppMiB,p>0&&size!==null
      ?round(size/p/1048576,3):null,0.0011)
    ||(callerCreatorP!==undefined&&callerCreatorP!==null
      &&callerCreatorP!==!!line(creator))
    ||(callerProducerP!==undefined&&callerProducerP!==null
      &&callerProducerP!==!!line(producer))
    ||(callerMissingSize!==undefined&&callerMissingSize!==null
      &&callerMissingSize!==(p>0&&size===null))
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller);
  if(callerMismatch||callerMismatch63)inconsistent=true;
  const reasons=[];
  if(p===0)reasons.push('The PDF reports zero pages.');
  else if(p===null)reasons.push('Page count is unknown, so completeness per page cannot be checked.');
  if(missing.includes('title'))
    reasons.push('No title metadata — readers and search indexes fall back to the filename.');
  if(missing.includes('author'))
    reasons.push('No author metadata recorded.');
  if(distinct!==null&&distinct>1)
    reasons.push(`${distinct} distinct page sizes found — check print scaling and binding margins per size.`);
  if(p>0&&scanned!==null&&scanned<p)
    reasons.push(`Page sizes were scanned for the first ${scanned} of ${p} pages only.`);
  if(inconsistent)
    reasons.push('Some document facts are inconsistent (non-number/fractional/absurd counts or size, missing size, zero-byte or implausibly small file, distinct sizes beyond/without a scan or a scan with no distinct count, caller totals that disagree, or non-string/control/bidi/forged declared fields); counts above are capped/derived.');
  if(!missing.length&&!inconsistent&&p>0&&!(distinct>1))
    reasons.push('Passed: all four editable fields (title, author, subject, keywords) are present.');
  else if(!missing.length)
    reasons.push('All four editable fields (title, author, subject, keywords) are present.');
  else if(present.length)
    reasons.push(`Present: ${present.join(', ')} (${present.length} of 4 editable fields).`);
  if(p>0&&size!==null)
    reasons.push(`Average ${Math.round(size/p)} bytes per page across ${p} page(s) (whole file ÷ pages, not a per-page measurement).`);
  const creatorS=line(creator),producerS=line(producer);
  return {pages:p,sizeBytes:size,
    sizeMiB:size===null?null:round(size/1048576,3),
    sizeGiB:size===null?null:round(size/1073741824,3),
    bytesPerPage:p>0&&size!==null?Math.round(size/p):null,
    ...editable,creator:creatorS,producer:producerS,
    creatorPresent:!!creatorS,producerPresent:!!producerS,
    declaredFieldCount:present.length+(creatorS?1:0)+(producerS?1:0),
    presentFields:present,missingFields:missing,
    completenessPct:present.length*25,
    distinctSizeCount:distinct,scannedPages:scanned,
    scannedPct:p>0&&scanned!==null?round(scanned/p*100,1):null,
    unscannedPages:p!==null&&scanned!==null?Math.max(0,p-scanned):null,
    declaredCompletenessPct:round((present.length
      +(creatorS?1:0)+(producerS?1:0))/6*100,1),
    titleChars:editable.title.length,
    authorChars:editable.author.length,
    declaredChars:rawFields.reduce((s,v)=>
      s+(typeof v==='string'?Math.min(v.length,2000):0),0),
    bytesPerPageMiB:p>0&&size!==null
      ?round(size/p/1048576,3):null,
    inconsistentFacts:inconsistent,
    callerMismatch:callerMismatch||callerMismatch63,
    missingSize:p>0&&size===null,
    mixedPageSizes:distinct!==null&&distinct>1,
    verdict:p===0?'Failed — PDF reports zero pages'
      :missing.includes('title')?'Warning — no title metadata'
      :distinct!==null&&distinct>1?'Warning — mixed page sizes'
      :p===null?'Warning — page count unknown'
      :inconsistent?'Warning — inconsistent document facts'
      :missing.length?'Ready — metadata partly complete'
      :'Passed — metadata complete',reasons};
}
export function pdfMetadataExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>{const t=clean55(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean(fileName);
  const a=pdfMetadataAnalysis(input);
  return reportExports({title:'Finalora D01 — PDF Metadata',
    tool:'Finalora D01 PDF Metadata',fileName,
    generatedAt:clean(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:metricCsv([['pages',a.pages],['size_bytes',a.sizeBytes],
      ['size_mib',a.sizeMiB],['size_gib',a.sizeGiB],
      ['bytes_per_page',a.bytesPerPage],['title',a.title],
      ['author',a.author],['subject',a.subject],['keywords',a.keywords],
      ['creator',a.creator],['producer',a.producer],
      ['declared_fields_of_6',a.declaredFieldCount],
      ['present_fields',a.presentFields.join(' ')],
      ['missing_fields',a.missingFields.join(' ')],
      ['completeness_pct',a.completenessPct],
      ['distinct_page_sizes',a.distinctSizeCount],
      ['scanned_pages',a.scannedPages],['scanned_pct',a.scannedPct],
      ['unscanned_pages',a.unscannedPages],
      ['declared_completeness_pct',a.declaredCompletenessPct],
      ['title_chars',a.titleChars],['author_chars',a.authorChars],
      ['declared_chars',a.declaredChars],
      ['bytes_per_page_mib',a.bytesPerPageMiB],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['missing_size',a.missingSize],
      ['mixed_page_sizes',a.mixedPageSizes],
      ['creator_present',a.creatorPresent],
      ['producer_present',a.producerPresent],
      ['verdict',a.verdict]]),
    lines:[`Pages: ${a.pages??'unknown'} · Size: ${a.sizeBytes??'unknown'} bytes (${a.sizeMiB??'—'} MiB, ${a.bytesPerPage??'—'} bytes/page); metadata ${a.completenessPct}% complete`,
      `Present: ${a.presentFields.join(', ')||'none'} · Missing: ${a.missingFields.join(', ')||'none'}`,
      `Page sizes scanned: ${a.scannedPages??'unknown'}${a.scannedPct===null?'':` (${a.scannedPct}%)`} · Distinct sizes: ${a.distinctSizeCount??'unknown'}`],
    limitations:'Metadata is whatever the file declares; it can be absent or inaccurate, and declared values are shown single-line. XMP metadata, if present, is not read or rewritten here, so some readers may show different XMP values. No document text content is included.'});
}
