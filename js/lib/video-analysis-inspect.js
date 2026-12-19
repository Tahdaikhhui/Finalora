// Video Studio analysis, lazy group (Round 30): V01 metadata, V04 spec check, V12 technical report.
// Moved verbatim from analysis-video.js so tools/video.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
const cleanLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const wholePos=v=>{const n=numOrNull(v);return n>=1?Math.round(n):null;};

// ---- V01 video metadata analysis + exports ---------------------------------
// Round 30 pass 29: oldest-deepened video tool (pass 14). File name
// and MIME type are single-line normalised, container/even-dimension/
// MiB/per-minute facts are derived (never caller-trusted), a missing
// file size warns instead of passing silently, and exports carry the
// derived facts. V12 spreads this analysis, so it gains them too.
// Round 40 pass 39: absurd frame/duration/size (100000x100000,
// 1e12 s, 1e15 bytes previously Passed here; V12 already flagged
// them), fractional whole-unit facts, a non-video MIME type, an
// implausible derived bitrate and an out-of-Date-range modified
// stamp (which threw in exports) are inconsistent facts that
// downgrade Passed; GiB/hour/per-megapixel facts are derived and
// the generated stamp is single-line.
// Round 50 pass 49 (V01): string/boolean facts, control-char or
// non-string name/type, an implausibly low average bitrate (1,000
// bytes over 60 s previously Passed) and an extreme strip frame
// are inconsistent; name/type/stamp string-only, control-free.
// V12 spreads this analysis, so it gains the same guards.
const clean50=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim():'';
// Round 55 pass 54 (V01): a future modified stamp, a video/ type
// with no container subtype, bidi/forged/over-long name or type
// and caller container/pixel/bitrate/orientation copies that
// disagree with the derived facts downgrade (previously Passed);
// name/type/stamp bidi-free and capped. V12 spreads this analysis.
// Round 74 pass 69 (V01): caller verdict/reasons/flag/GiB/hour/
// per-megapixel/per-minute/ISO copies that disagree and a
// sub-16px frame downgrade (previously Passed); forged/bidi/
// control name, type and stamp drop whole (SECRET previously
// exported). V12 strips verdict/reasons/flags before reusing
// this analysis, as its own copies have report semantics.
const clean55=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().slice(0,300):'';
export function videoMetadataAnalysis({fileName='',type='',sizeBytes=null,
    width=null,height=null,durationSec=null,lastModified=null,
    container:callerContainer,pixels:callerPixels,
    megapixels:callerMp,evenDimensions:callerEven,
    aspectDecimal:callerAspect,orientation:callerOrientation,
    averageBitrateMbps:callerBitrate,sizeMiB:callerMiB,
    durationMinutes:callerDurMin,bytesPerSecond:callerBps,
    sizeGiB:callerGiB,durationHours:callerDurHours,
    bytesPerMegapixel:callerBpm,bytesPerMinute:callerBpmn,
    lastModifiedIso:callerIso,absurdFrame:callerAbsurdFrame,
    absurdDuration:callerAbsurdDur,absurdSize:callerAbsurdSize,
    modifiedOutOfRange:callerModRange,
    nonNumberFacts:callerNonNum,controlCharFacts:callerCtrl,
    implausiblyLowBitrate:callerLowBit,extremeAspect:callerExtreme,
    modifiedInFuture:callerModFuture,tinyFrame:callerTiny,
    verdict:callerVerdict,reasons:callerReasons,
    inconsistentFacts:callerInc,callerMismatch:callerMismatchCopy}={}){
  // Dimensions/sizes are whole units; fractional or negative-epoch
  // caller values are normalised instead of leaking into the report.
  const whole=v=>{const n=numOrNull(v);return n===null?null:Math.round(n);};
  const w=whole(width),h=whole(height),size=whole(sizeBytes);
  const fractional=[width,height,sizeBytes].some(v=>{
    const n=numOrNull(v);return n!==null&&n!==Math.round(n);});
  const dur=numOrNull(durationSec);
  if(w!==null&&w<=0)throw new Error('width must be positive.');
  if(h!==null&&h<=0)throw new Error('height must be positive.');
  if(size!==null&&size<0)throw new Error('sizeBytes cannot be negative.');
  // Single-line name/type: a hostile newline cannot forge report
  // lines. Container is derived from the reported MIME subtype
  // (parameters stripped), never a caller-supplied label.
  const nonNumberFacts=[sizeBytes,width,height,durationSec,
    lastModified].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number');
  const forged69=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||v.length>300
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(v);
  const controlCharFacts=(fileName!==''&&forged69(fileName))
    ||(type!==''&&forged69(type));
  const mimeRaw=clean55(type).toLowerCase()||null;
  const mime=mimeRaw&&/^video\/[a-z0-9][a-z0-9.+-]*$/.test(
      mimeRaw.split(';')[0].trim())?mimeRaw:null;
  const container=mime&&mime.includes('/')
    ?clean55(mime.split('/')[1].split(';')[0])||null:null;
  const reasons=[];
  if(w===null||h===null)reasons.push('Frame dimensions were not readable in this browser.');
  if(dur===null||dur<=0)reasons.push('Duration is not declared by the container, so average bitrate cannot be derived.');
  if(!mime)reasons.push('The browser did not report a container/MIME type.');
  if(size===null)reasons.push('File size was not reported, so average bitrate cannot be derived.');
  if(size===0)reasons.push('File is 0 bytes.');
  if(w&&h&&(w%2||h%2))reasons.push(`Odd dimension (${w}×${h}) — some encoders/players require even dimensions for chroma subsampling; check before re-encoding.`);
  const hasWarnings=reasons.length>0;
  const bitrate=size!==null&&dur>0?round(size*8/dur/1e6,3):null;
  const pixels=w&&h?w*h:null;
  const absurdFrame=!!(w>16384||h>16384||(pixels??0)>268435456);
  const absurdDuration=dur!==null&&dur>604800;
  const absurdSize=size!==null&&size>8589934592;
  const modifiedRaw=numOrNull(lastModified);
  const modified=modifiedRaw!==null&&modifiedRaw>0
    ?Math.round(modifiedRaw):null;
  const modifiedOutOfRange=modified!==null&&modified>8.64e15;
  const modifiedInFuture=modified!==null&&!modifiedOutOfRange
    &&modified>Date.now()+86400000;
  const implausiblyLowBitrate=bitrate!==null&&size>0
    &&bitrate<0.005;
  const extremeAspect=!!(w&&h
    &&Math.max(w,h)/Math.min(w,h)>10);
  const tinyFrame=!!(w&&h&&(w<16||h<16));
  const orientation=w&&h?(w>h?'Landscape':w<h?'Portrait':'Square'):null;
  const disagree=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=disagree(callerPixels,pixels,0)
    ||disagree(callerMp,pixels?round(pixels/1e6,2):null)
    ||disagree(callerAspect,w&&h?round(w/h,4):null,0.0011)
    ||disagree(callerBitrate,bitrate,0.0011)
    ||disagree(callerMiB,size===null?null:round(size/1048576,3),0.0011)
    ||disagree(callerDurMin,
      dur!==null&&dur>0?round(dur/60,3):null,0.0011)
    ||disagree(callerBps,
      size!==null&&dur>0?Math.round(size/dur):null,0)
    ||(callerContainer!==undefined&&callerContainer!==null
      &&String(callerContainer).toLowerCase()!==container)
    ||(callerEven!==undefined&&callerEven!==null
      &&callerEven!==(w&&h?!(w%2||h%2):null))
    ||(callerOrientation!==undefined&&callerOrientation!==null
      &&callerOrientation!==orientation);
  let inconsistent=fractional||absurdFrame||absurdDuration
    ||absurdSize||modifiedOutOfRange||modifiedInFuture
    ||nonNumberFacts||callerMismatch
    ||controlCharFacts||implausiblyLowBitrate||extremeAspect
    ||tinyFrame||(!!mimeRaw&&!mime)
    ||(bitrate!==null&&bitrate>10000);
  if(inconsistent)
    reasons.push('Some metadata facts are fractional, non-numeric, control/bidi/forged, non-video or container-less, future-dated, caller totals that disagree, or beyond any plausible browser-decoded video (over 16K/256 MP, 7 days, 8 GiB, 10 Gbps or under 5 kbps average, or a frame over 10:1), so the report is downgraded instead of presenting them as measured.');
  if(!hasWarnings&&!inconsistent){
    reasons.push(`${w}×${h} frame, ${round(dur,2)}s declared duration and a reported container type — every browser-observable fact was readable. Codec and frame rate remain unobservable here.`);
    reasons.push(`Passed: even dimensions need no padding for chroma-subsampled encoders, and the ${bitrate} Mbps average is derived from size ÷ duration (whole file), not read from a stream header.`);
  }
  let verdict=!(w&&h)?'Failed — dimensions unreadable'
      :inconsistent?'Warning — inconsistent metadata facts'
      :hasWarnings?'Warning':'Passed (browser-observable facts complete)';
  const disB69=(v,d)=>v!==undefined&&v!==null
    &&(typeof v!=='boolean'||v!==d);
  const iso69=modified!==null&&!modifiedOutOfRange
    ?new Date(modified).toISOString():null;
  const copyMismatch69=(callerVerdict!==undefined
      &&callerVerdict!==null&&callerVerdict!==verdict)
    ||(callerReasons!==undefined&&callerReasons!==null
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB69(callerInc,inconsistent)
    ||disB69(callerMismatchCopy,callerMismatch)
    ||disagree(callerGiB,size===null?null:round(size/1073741824,3),0.0011)
    ||disagree(callerDurHours,
      dur!==null&&dur>0?round(dur/3600,3):null,0.0011)
    ||disagree(callerBpm,size!==null&&pixels
      ?Math.round(size/(pixels/1e6)):null,0)
    ||disagree(callerBpmn,
      size!==null&&dur>0?Math.round(size/dur*60):null,0)
    ||(callerIso!==undefined&&callerIso!==null&&callerIso!==iso69)
    ||disB69(callerAbsurdFrame,absurdFrame)
    ||disB69(callerAbsurdDur,absurdDuration)
    ||disB69(callerAbsurdSize,absurdSize)
    ||disB69(callerModRange,modifiedOutOfRange)
    ||disB69(callerNonNum,nonNumberFacts)
    ||disB69(callerCtrl,controlCharFacts)
    ||disB69(callerLowBit,implausiblyLowBitrate)
    ||disB69(callerExtreme,extremeAspect)
    ||disB69(callerModFuture,modifiedInFuture)
    ||disB69(callerTiny,tinyFrame);
  if(copyMismatch69){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived metadata facts; derived values above replace them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — inconsistent metadata facts';}
  return {fileName:fileName!==''&&forged69(fileName)
      ?'':clean55(fileName),type:mime,container,
    nonNumberFacts,controlCharFacts,implausiblyLowBitrate,
    extremeAspect,callerMismatch,modifiedInFuture,
    sizeBytes:size,sizeMiB:size===null?null:round(size/1048576,3),
    sizeGiB:size===null?null:round(size/1073741824,3),
    bytesPerMegapixel:size!==null&&pixels
      ?Math.round(size/(pixels/1e6)):null,
    width:w,height:h,pixels,
    megapixels:pixels?round(pixels/1e6,2):null,
    evenDimensions:w&&h?!(w%2||h%2):null,
    aspectDecimal:w&&h?round(w/h,4):null,
    orientation,
    durationSec:dur!==null&&dur>0?round(dur,3):null,
    durationMinutes:dur!==null&&dur>0?round(dur/60,3):null,
    durationHours:dur!==null&&dur>0?round(dur/3600,3):null,
    averageBitrateMbps:bitrate,
    bytesPerSecond:size!==null&&dur>0?Math.round(size/dur):null,
    bytesPerMinute:size!==null&&dur>0?Math.round(size/dur*60):null,
    lastModified:modified,
    lastModifiedIso:modified!==null&&!modifiedOutOfRange
      ?new Date(modified).toISOString():null,
    modifiedOutOfRange,absurdFrame,absurdDuration,absurdSize,
    tinyFrame,inconsistentFacts:inconsistent,verdict,reasons};
}

export function videoMetadataExports(input,{generatedAt=null}={}){
  const a=videoMetadataAnalysis(input);
  generatedAt=typeof generatedAt!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(generatedAt)?null:clean55(generatedAt)||null;
  const limitations='Browser-observable facts only; codec, frame rate and per-stream data are not exposed by standard browser APIs and were not guessed. Average bitrate is file size ÷ duration (whole file, including audio/container).';
  const rows=[['file',a.fileName],['type',a.type],['container',a.container],
    ['size_bytes',a.sizeBytes],['size_mib',a.sizeMiB],
    ['width',a.width],['height',a.height],['pixels',a.pixels],
    ['megapixels',a.megapixels],['even_dimensions',a.evenDimensions],
    ['aspect_decimal',a.aspectDecimal],['orientation',a.orientation],
    ['duration_sec',a.durationSec],['duration_minutes',a.durationMinutes],
    ['average_bitrate_mbps',a.averageBitrateMbps],
    ['bytes_per_second',a.bytesPerSecond],
    ['bytes_per_minute',a.bytesPerMinute],['last_modified',a.lastModified],
    ['size_gib',a.sizeGiB],['duration_hours',a.durationHours],
    ['bytes_per_megapixel',a.bytesPerMegapixel],
    ['last_modified_iso',a.lastModifiedIso],
    ['absurd_frame',a.absurdFrame],['absurd_duration',a.absurdDuration],
    ['absurd_size',a.absurdSize],
    ['non_number_facts',a.nonNumberFacts],
    ['control_char_facts',a.controlCharFacts],
    ['implausibly_low_bitrate',a.implausiblyLowBitrate],
    ['extreme_aspect',a.extremeAspect],
    ['caller_mismatch',a.callerMismatch],
    ['modified_in_future',a.modifiedInFuture],
    ['tiny_frame',a.tinyFrame],
    ['inconsistent_facts',a.inconsistentFacts],
    ['verdict',a.verdict]];
  const facts=[`Resolution: ${a.width??'—'}×${a.height??'—'} (${a.megapixels??'—'} MP, ${a.orientation||'—'}, aspect ${a.aspectDecimal??'—'}, even: ${a.evenDimensions??'unknown'})`,
    `Type: ${a.type||'not reported'} (container: ${a.container||'unknown'}) · Size: ${a.sizeBytes??'unknown'} bytes (${a.sizeMiB??'—'} MiB)`,
    `Duration: ${a.durationSec??'unknown'} s (${a.durationMinutes??'—'} min)`,
    `Average bitrate: ${a.averageBitrateMbps??'unknown'} Mbps (${a.bytesPerSecond??'unknown'} bytes/s, ${a.bytesPerMinute??'unknown'} bytes/min, size ÷ duration)`,
    `Last modified: ${a.lastModifiedIso||(a.modifiedOutOfRange?'out of range':'not reported')} · Size: ${a.sizeGiB??'—'} GiB (${a.bytesPerMegapixel??'—'} bytes/MP) · Duration: ${a.durationHours??'—'} h · Inconsistent facts: ${a.inconsistentFacts}`];
  return {analysis:a,csv:metricCsv(rows),
    // Round 25 pass 24: txt carried no measured facts at all; it now
    // mirrors the Markdown fact lines.
    txt:[`Finalora V01 — Video Metadata`,
      `File: ${a.fileName}`,...facts,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',limitations,''].join('\n'),
    markdown:['# Finalora V01 — Video Metadata','',
      `- File: ${mdSafe(a.fileName)}`,`- Generated: ${generatedAt||'—'}`,
      ...facts.map(f=>`- ${mdSafe(f)}`),
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      '## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora V01 Video Metadata Inspector',
      generatedAt,...a,limitations},null,2)};
}

// ---- V04 publishing spec check analysis + exports --------------------------
// Round 42 pass 41: absurd/fractional/non-number meta downgrades Passed
// (100000x100000 previously Passed); generated stamp single-line.
// checks: [[check,state,detail],...]; 'Not applicable' excluded from rate.
// Round 32 pass 31: duplicate/blank check rows and inconsistent
// supplied meta (one dimension only, 0-byte size with a duration)
// downgrade an otherwise-passing verdict; pixels/aspect/evenness/
// per-second facts are derived, never caller-trusted.
// Round 67 pass 62 (V04): caller verdict/count/rate/meta copies,
// bidi/forged/over-long check rows, a sub-16px frame and a zero
// duration downgrade (previously Passed, SECRET/bidi exported);
// forged rows dropped, check/reason lists bounded with counts.
// Round 51 pass 50 (V04): non-string/control check rows, a forged
// "Passed:" detail, an implausible derived bitrate (1,000 bytes
// over 60 s previously Passed) and an extreme strip frame
// downgrade; name/guidance/stamp string-only, control-free.
const clean62=v=>{if(typeof v!=='string')return '';
  const t=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim();
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
    .test(t)?'':t;};
export function specCheckAnalysis(checks,{width=null,height=null,
    sizeBytes=null,durationSec=null,...caller}={}){
  if(!Array.isArray(checks)||!checks.length)
    throw new Error('Checks must be a non-empty list.');
  if(checks.length>1000)
    throw new Error('Checks list is implausibly large.');
  let malformedRows=0,forgedDetails=0;
  const rows=checks.map(c=>{
    const raw=[c?.[0]??c?.check,c?.[1]??c?.state,c?.[2]??c?.detail];
    if(raw.some(v=>v!==undefined&&v!==null
      &&(typeof v!=='string'
        ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v))))
      malformedRows++;
    if((typeof raw[0]==='string'&&raw[0].length>200)
      ||(typeof raw[2]==='string'&&raw[2].length>500))
      malformedRows++;
    const detail=clean62(raw[2]).slice(0,500);
    if(typeof raw[2]==='string'
      &&/^\s*-?\s*(passed|verdict)\s*:/i.test(raw[2]))
      forgedDetails++;
    return {check:clean62(raw[0]).slice(0,200),
      state:clean62(raw[1]).slice(0,40),detail};});
  const count=s=>rows.filter(r=>r.state===s).length;
  const passed=count('Passed'),warnings=count('Warning'),
    failed=count('Failed'),notApplicable=count('Not applicable');
  const unknown=rows.length-passed-warnings-failed-notApplicable;
  const applicable=rows.length-notApplicable;
  const seen=new Set();let duplicateChecks=0;
  for(const r of rows){const k=r.check.normalize('NFC').toLowerCase();
    if(k&&seen.has(k))duplicateChecks++;if(k)seen.add(k);}
  const blankChecks=rows.filter(r=>!r.check).length;
  const w=wholePos(width),h=wholePos(height),size=numOrNull(sizeBytes),
    dur=numOrNull(durationSec);
  const sizeB=size!==null&&size>=0?Math.round(size):null,
    durS=dur!==null&&dur>0?round(dur,3):null;
  const bitrateMbps=sizeB&&durS?sizeB*8/durS/1e6:null;
  const implausibleBitrate=bitrateMbps!==null
    &&(bitrateMbps<0.01||bitrateMbps>2000);
  const extremeAspect=!!(w&&h&&(w/h>32||h/w>32));
  const tinyFrame=!!(w&&h&&(w<16||h<16));
  const pixels0=w&&h?w*h:null;
  const dis62=(k,d,tol=0.011)=>caller[k]!==undefined
    &&(d===null||typeof caller[k]!=='number'
      ||!Number.isFinite(caller[k])||Math.abs(caller[k]-d)>tol);
  const callerMismatch=['verdict','reasons','inconsistentFacts',
      'callerMismatch'].some(k=>k in caller)
    ||dis62('pixels',pixels0,0)
    ||dis62('megapixels',pixels0?round(pixels0/1e6,2):null)
    ||dis62('aspectDecimal',w&&h?round(w/h,4):null,0.0011)
    ||dis62('sizeMiB',sizeB===null?null:round(sizeB/1048576,3),0.0011)
    ||dis62('sizeGiB',sizeB===null?null:round(sizeB/1073741824,3),0.0011)
    ||dis62('durationMinutes',durS===null?null:round(durS/60,3),0.0011)
    ||dis62('durationHours',durS===null?null:round(durS/3600,3),0.0011)
    ||dis62('averageBitrateMbps',
      sizeB&&durS?round(sizeB*8/durS/1e6,3):null,0.0011)
    ||dis62('bytesPerSecond',sizeB&&durS?Math.round(sizeB/durS):null,0)
    ||dis62('total',rows.length,0)||dis62('applicable',applicable,0)
    ||dis62('passed',passed,0)||dis62('warnings',warnings,0)
    ||dis62('failed',failed,0)
    ||dis62('notApplicable',notApplicable,0)
    ||dis62('unknownStates',unknown,0)
    ||dis62('passRatePct',
      applicable?round(passed/applicable*100,1):null,0.11)
    ||dis62('warningRatePct',
      applicable?round(warnings/applicable*100,1):null,0.11)
    ||dis62('failedRatePct',
      applicable?round(failed/applicable*100,1):null,0.11)
    ||(caller.evenDimensions!==undefined
      &&caller.evenDimensions!==(w&&h?!(w%2||h%2):null))
    ||(caller.orientation!==undefined&&caller.orientation!==
      (w&&h?(w>h?'Landscape':w<h?'Portrait':'Square'):null));
  const metaInconsistent=!!((w===null)!==(h===null)
    ||implausibleBitrate||extremeAspect||tinyFrame||callerMismatch
    ||(durationSec!==null&&durationSec!==undefined
      &&typeof durationSec==='number'&&durationSec<=0)
    ||[width,height].some(x=>typeof x==='number'&&x<=0)
    ||(sizeB===0&&durS!==null)
    ||(w!==null&&(w>16384||h>16384||w*h>268435456))
    ||(sizeB!==null&&sizeB>8589934592)
    ||(durS!==null&&durS>604800)
    ||[width,height,sizeBytes].some(x=>{const n=numOrNull(x);
      return n!==null&&n!==Math.round(n);})
    ||[width,height,sizeBytes,durationSec]
      .some(x=>x!==null&&x!==undefined&&typeof x!=='number'));
  const inconsistent=duplicateChecks+blankChecks+malformedRows
    +forgedDetails+(metaInconsistent?1:0);
  const reviewRows=rows.filter(
    r=>!['Passed','Not applicable'].includes(r.state));
  const reasons=reviewRows.slice(0,50)
    .map(r=>`${r.check}: ${r.detail}${['Failed','Warning'].includes(r.state)?'':` (${r.state})`}`);
  if(reviewRows.length>50)
    reasons.push(`${reviewRows.length-50} more check(s) to review are counted above but not listed individually.`);
  if(duplicateChecks)
    reasons.push(`${duplicateChecks} duplicate check name(s) — the same guidance check may be counted twice in the pass rate.`);
  if(blankChecks)
    reasons.push(`${blankChecks} check row(s) have no name, so what was checked cannot be told from the report.`);
  if(malformedRows)
    reasons.push(`${malformedRows} check row(s) had non-string or control-character fields; cleaned values above replace the caller copies.`);
  if(forgedDetails)
    reasons.push(`${forgedDetails} check detail(s) claimed a Passed: result in caller text; that is not a measured reason.`);
  if(implausibleBitrate)
    reasons.push(`The derived average bitrate (${round(bitrateMbps,4)} Mbps from size ÷ duration) is implausible for a video file, so size or duration cannot both be measured facts.`);
  if(extremeAspect)
    reasons.push(`The frame is an extreme strip (${w}x${h}), not a plausible publishing frame.`);
  if(tinyFrame)
    reasons.push(`The frame is only ${w}x${h} — under 16px on a side, not a plausible publishing frame.`);
  if(callerMismatch)
    reasons.push('Caller verdict/count/rate/meta copies disagreed with the derived check facts; derived values above replace them.');
  if((w===null)!==(h===null))
    reasons.push('Only one frame dimension was supplied, so aspect/orientation cannot be derived from the meta.');
  if(sizeB===0&&durS!==null)
    reasons.push('File size is 0 bytes but a duration was supplied — those facts cannot both describe the same file, so no bitrate is derived.');
  if(metaInconsistent&&!((w===null)!==(h===null))
      &&!(sizeB===0&&durS!==null)&&!implausibleBitrate&&!extremeAspect
      &&!tinyFrame&&!callerMismatch)
    reasons.push('Supplied meta is fractional, non-numeric, or beyond any plausible browser-decoded video (over 16K/256 MP, 8 GiB or 7 days), so the check verdict is downgraded instead of presenting it as measured.');
  if(!reasons.length&&applicable){
    reasons.push(`All ${applicable} applicable Finalora guidance check(s) passed${notApplicable?`; ${notApplicable} not applicable, excluded`:''}. Finalora guidance, not platform policy.`);
    reasons.push(`Passed: no duplicate or unnamed checks, and the supplied meta is internally consistent${w&&h?` (${w}x${h}, ${!(w%2||h%2)?'even':'odd'} dimensions)`:''}.`);
  }
  const pixels=w&&h?w*h:null;
  return {width:w,height:h,sizeBytes:sizeB,
    sizeMiB:sizeB===null?null:round(sizeB/1048576,3),
    durationSec:durS,
    durationMinutes:durS===null?null:round(durS/60,3),
    pixels,megapixels:pixels?round(pixels/1e6,2):null,
    aspectDecimal:w&&h?round(w/h,4):null,
    evenDimensions:w&&h?!(w%2||h%2):null,
    orientation:w&&h?(w>h?'Landscape':w<h?'Portrait':'Square'):null,
    averageBitrateMbps:sizeB&&durS?round(sizeB*8/durS/1e6,3):null,
    sizeGiB:sizeB===null?null:round(sizeB/1073741824,3),
    durationHours:durS===null?null:round(durS/3600,3),
    inconsistentFacts:metaInconsistent||duplicateChecks>0
      ||blankChecks>0||malformedRows>0||forgedDetails>0,
    malformedRows,forgedDetails,implausibleBitrate,extremeAspect,
    warningRatePct:applicable?round(warnings/applicable*100,1):null,
    failedRatePct:applicable?round(failed/applicable*100,1):null,
    bytesPerSecond:sizeB&&durS?Math.round(sizeB/durS):null,
    checks:rows.slice(0,100),suppliedCheckCount:rows.length,
    checksTruncated:rows.length>100,callerMismatch,tinyFrame,
    total:rows.length,applicable,passed,warnings,failed,
    notApplicable,unknownStates:unknown,duplicateChecks,blankChecks,
    metaInconsistent,
    passRatePct:applicable?round(passed/applicable*100,1):null,
    verdict:failed?'Failed — a required fact could not be read'
      :warnings||unknown?`Warning — ${warnings+unknown} guidance check(s) to review`
      :!applicable?'Not tested — no applicable guidance checks'
      :inconsistent?'Warning — check rows or supplied meta are inconsistent'
      :'Passed (applicable guidance checks)',reasons};
}

export function specCheckExports(checks,meta={},
    {fileName='',generatedAt=null,guidance=''}={}){
  const a=specCheckAnalysis(checks,meta),
    g=clean62(guidance).slice(0,200);
  return reportExports({title:'Finalora V04 — Publishing Specification Check',
    tool:'Finalora V04 Publishing Specification Checker',
    fileName:clean62(fileName).slice(0,255),
    generatedAt:clean62(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:toCsv(a.checks.map(c=>({...c,width:a.width??'',height:a.height??'',
      pixels:a.pixels??'',aspect_decimal:a.aspectDecimal??'',
      even_dimensions:a.evenDimensions??'',
      size_bytes:a.sizeBytes??'',duration_sec:a.durationSec??'',
      average_bitrate_mbps:a.averageBitrateMbps??'',
      bytes_per_second:a.bytesPerSecond??'',
      pass_rate_pct:a.passRatePct??'',duplicate_checks:a.duplicateChecks,
      blank_checks:a.blankChecks,meta_inconsistent:a.metaInconsistent,
      malformed_rows:a.malformedRows,forged_details:a.forgedDetails,
      implausible_bitrate:a.implausibleBitrate,
      extreme_aspect:a.extremeAspect,total_checks:a.total,
      applicable_checks:a.applicable,passed_checks:a.passed,
      warning_checks:a.warnings,failed_checks:a.failed,
      not_applicable_checks:a.notApplicable,
      unknown_states:a.unknownStates,verdict:a.verdict,
      size_gib:a.sizeGiB??'',duration_hours:a.durationHours??'',
      supplied_check_count:a.suppliedCheckCount,
      checks_truncated:a.checksTruncated,
      caller_mismatch:a.callerMismatch,tiny_frame:a.tinyFrame,
      inconsistent_facts:a.inconsistentFacts})),
      ['check','state','detail','width','height','pixels','aspect_decimal',
       'even_dimensions','size_bytes','duration_sec',
       'average_bitrate_mbps','bytes_per_second','pass_rate_pct',
       'duplicate_checks','blank_checks','meta_inconsistent',
       'malformed_rows','forged_details','implausible_bitrate',
       'extreme_aspect','total_checks','applicable_checks',
       'passed_checks','warning_checks','failed_checks',
       'not_applicable_checks','unknown_states','verdict','size_gib',
       'duration_hours','supplied_check_count','checks_truncated',
       'caller_mismatch','tiny_frame','inconsistent_facts']),
    lines:[`Guidance: ${g||'Finalora guidance'} — not platform policy`,
      `Measured: ${a.width??'—'}x${a.height??'—'} (${a.megapixels??'—'} MP, ${a.orientation||'—'}, aspect ${a.aspectDecimal??'—'}, even: ${a.evenDimensions??'unknown'}) · ${a.sizeBytes??'unknown'} bytes (${a.sizeMiB??'—'} MiB) · ${a.durationSec??'unknown'} s · ${a.averageBitrateMbps??'unknown'} Mbps avg (${a.bytesPerSecond??'unknown'} bytes/s)`,
      `Passed: ${a.passed}/${a.applicable} (${a.passRatePct??'—'}%, ${a.notApplicable} N/A, ${a.warnings} warning, ${a.failed} failed, ${a.unknownStates} unknown state, ${a.duplicateChecks} duplicate, ${a.blankChecks} unnamed)`],
    mdLines:a.checks.map(c=>`- [${c.state}] ${mdSafe(c.check)}: ${mdSafe(c.detail)}`),
    extra:{guidance:g},
    limitations:'Finalora guidance only, not a platform policy or acceptance guarantee. Codec/frame rate are not exposed by browser APIs and were not checked. Bitrate is size ÷ duration.'});
}

// ---- V12 video technical report exports ------------------------------------
// Reuses V01 analysis so verdicts never disagree on the same file.
// Round 33 pass 32: V12 was exports-only (thinnest video tool) and a
// hostile lastModified past the Date range threw RangeError from
// toISOString, while a future modification time and multi-line
// generatedAt/guidance passed silently. Completeness, reduced aspect
// fraction and decimal size are derived here; inconsistent timestamps
// downgrade a Passed verdict instead of being printed as facts.
// Round 71 pass 66 (V12): caller verdict/reasons/flag and
// completeness/aspect/size-per-minute/age/missing-facts copies
// that disagree downgrade (previously Passed); forged/bidi
// name/type/guidance/stamp drop whole (SECRET previously
// exported raw).
export function videoReportExports(input,{generatedAt=null,
    presetGuidance=''}={}){
  // Round 45 pass 44: non-number facts (boolean/string size, dims,
  // duration, timestamp; non-string/control-char name, type or
  // guidance), a near-empty file claiming a real duration, and
  // base inconsistent facts (previously overwritten here, leaving
  // a V01 Passed: reason inside a downgraded report) downgrade.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f]/;
  const strip=v=>cleanLine(v).replace(
    /[\u0000-\u0008\u000b-\u001f\u007f]+/g,' ').trim();
  const inp=input&&typeof input==='object'?input:{};
  const nonNumber=['sizeBytes','width','height','durationSec',
    'lastModified'].some(k=>inp[k]!==null&&inp[k]!==undefined
      &&typeof inp[k]!=='number')
    ||['fileName','type'].some(k=>inp[k]!==null
      &&inp[k]!==undefined&&typeof inp[k]!=='string')
    ||(presetGuidance!==null&&presetGuidance!==undefined
      &&typeof presetGuidance!=='string')
    ||ctrl.test(String(inp.fileName??''))
    ||ctrl.test(String(inp.type??''))
    ||ctrl.test(String(presetGuidance??''));
  const forged66=v=>typeof v!=='string'
    ||/[\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(v);
  const forgedName=forged66(inp.fileName)&&inp.fileName!==undefined
    &&inp.fileName!=='';
  const forgedType=forged66(inp.type)&&inp.type!==undefined
    &&inp.type!=='';
  const base0=videoMetadataAnalysis({...inp,verdict:undefined,
    reasons:undefined,inconsistentFacts:undefined,
    callerMismatch:undefined});
  const base=forgedType?{...base0,type:null,container:null}:base0;
  const g=forged66(presetGuidance)?''
    :strip(presetGuidance).slice(0,200);
  const gen=forged66(generatedAt)?null:strip(generatedAt)||null;
  const gcd=(x,y)=>y?gcd(y,x%y):x;
  const aspectFraction=base.width&&base.height
    ?`${base.width/gcd(base.width,base.height)}:`+
      `${base.height/gcd(base.width,base.height)}`:null;
  // Date range is ±8.64e15 ms; outside it toISOString throws.
  const modifiedIso=base.lastModified!==null&&
      Math.abs(base.lastModified)<=8.64e15
    ?new Date(base.lastModified).toISOString():null;
  const modifiedOutOfRange=base.lastModified!==null&&!modifiedIso;
  const genMs=gen?Date.parse(gen):NaN;
  const generatedAtInvalid=!!gen&&!Number.isFinite(genMs);
  const modifiedAfterGenerated=modifiedIso&&Number.isFinite(genMs)
    ?base.lastModified>genMs:null;
  const factGroups=[['dimensions',!!(base.width&&base.height)],
    ['duration',base.durationSec!==null],['type',!!base.type],
    ['size',base.sizeBytes!==null],
    ['modification time',base.lastModified!==null]];
  const factsPresent=factGroups.filter(([,ok])=>ok).length;
  const missingFacts=factGroups.filter(([,ok])=>!ok)
    .map(([name])=>name);
  const tinyFile=base.sizeBytes!==null&&base.durationSec!==null
    &&base.bytesPerSecond!==null&&base.bytesPerSecond<10;
  const reasons=[...base.reasons];
  if(modifiedOutOfRange)
    reasons.push('Last-modified timestamp is outside the representable date range, so no modification date is reported.');
  else if(modifiedAfterGenerated)
    reasons.push(`Last modified (${modifiedIso}) is after this report was generated (${gen}) — the file clock or timestamp cannot be trusted as-is.`);
  if(generatedAtInvalid)
    reasons.push('The supplied report generation time is not a parseable date, so timestamp ordering could not be checked.');
  // Pass 38: absurd frame/duration/size facts (a 100000x100000,
  // 1e12 s, 1e15-byte file previously Passed) are inconsistent, not
  // facts; per-megapixel/hour/GiB figures are derived from base.
  const absurdFrame=!!(base.width>16384||base.height>16384||
    (base.pixels??0)>268435456);
  const absurdDuration=base.durationSec!==null&&base.durationSec>604800;
  const absurdSize=base.sizeBytes!==null&&base.sizeBytes>8589934592;
  if(absurdFrame||absurdDuration||absurdSize)
    reasons.push('A frame, duration or size fact is beyond any plausible browser-decoded video (over 16K/256 MP, 7 days or 8 GiB), so the report is downgraded instead of presenting it as measured.');
  const inconsistent=nonNumber||tinyFile||base.inconsistentFacts
    ||forgedName||forgedType
    ||(presetGuidance&&forged66(presetGuidance))
    ||(generatedAt&&forged66(generatedAt))
    ||modifiedOutOfRange||!!modifiedAfterGenerated||
    generatedAtInvalid||absurdFrame||absurdDuration||absurdSize;
  if(nonNumber||tinyFile)
    reasons.push('Some report facts are non-number, control-char or implausibly tiny for the claimed duration (under 10 bytes/sec whole-file), so they are not presented as measured.');
  if(inconsistent){
    // A downgraded report must not keep the base Passed: reason.
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
  }
  if(base.verdict.startsWith('Passed')&&!inconsistent)
    reasons.push(`Passed: report completeness ${factsPresent}/5 browser-observable fact groups (dimensions, duration, type, size, modification time); aspect ${aspectFraction} is derived from the measured frame, not a container label.`);
  const a={...base,fileName:strip(base.fileName),reasons,
    verdict:inconsistent&&base.verdict.startsWith('Passed')
      ?'Warning — inconsistent report facts':base.verdict,
    inconsistentFacts:inconsistent,absurdFrame,absurdDuration,absurdSize,
    durationHours:base.durationSec===null?null
      :round(base.durationSec/3600,3),
    sizeGiB:base.sizeBytes===null?null
      :round(base.sizeBytes/1073741824,3),
    bytesPerMegapixel:base.sizeBytes!==null&&base.pixels
      ?Math.round(base.sizeBytes/(base.pixels/1e6)):null,
    simpleAspect:!!(base.width&&base.height&&
      base.width/gcd(base.width,base.height)<=100&&
      base.height/gcd(base.width,base.height)<=100),
    evenDimensions:base.width&&base.height
      ?!(base.width%2||base.height%2):null,
    sizeMiB:base.sizeBytes===null?null:round(base.sizeBytes/1048576,3),
    sizeMB:base.sizeBytes===null?null:round(base.sizeBytes/1e6,3),
    aspectFraction,factsPresent,factsTotal:5,missingFacts,
    completenessPct:round(factsPresent/5*100,0),
    sizePerMinuteMiB:base.sizeBytes!==null&&base.durationSec
      ?round(base.sizeBytes/1048576/(base.durationSec/60),3):null,
    modifiedAgeDays:modifiedIso&&Number.isFinite(genMs)
      ?round((genMs-base.lastModified)/86400000,1):null,
    guidancePresent:!!g,tinyFile,
    lastModifiedIso:modifiedIso,modifiedOutOfRange,
    modifiedAfterGenerated,generatedAtInvalid};
  if(forgedName)a.fileName='';
  // Caller derived copies (in the input object) are cross-checked
  // against the derived report, never trusted.
  const dis66=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const arrDis66=(v,d)=>v!==undefined&&v!==null
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>x!==d[i]));
  const copyMismatch=dis66(inp.factsPresent,a.factsPresent,0)
    ||dis66(inp.factsTotal,a.factsTotal,0)
    ||dis66(inp.completenessPct,a.completenessPct,0.11)
    ||dis66(inp.sizePerMinuteMiB,a.sizePerMinuteMiB,0.0011)
    ||dis66(inp.modifiedAgeDays,a.modifiedAgeDays,0.11)
    ||dis66(inp.sizeMB,a.sizeMB,0.0011)
    ||arrDis66(inp.missingFacts,a.missingFacts)
    ||(inp.aspectFraction!==undefined&&inp.aspectFraction!==null
      &&inp.aspectFraction!==a.aspectFraction)
    ||(inp.tinyFile!==undefined&&inp.tinyFile!==a.tinyFile)
    ||(inp.simpleAspect!==undefined
      &&inp.simpleAspect!==a.simpleAspect)
    ||(inp.guidancePresent!==undefined
      &&inp.guidancePresent!==a.guidancePresent)
    ||(inp.absurdFrame!==undefined&&inp.absurdFrame!==a.absurdFrame)
    ||(inp.absurdDuration!==undefined
      &&inp.absurdDuration!==a.absurdDuration)
    ||(inp.absurdSize!==undefined&&inp.absurdSize!==a.absurdSize)
    ||(inp.modifiedOutOfRange!==undefined
      &&inp.modifiedOutOfRange!==a.modifiedOutOfRange)
    ||(inp.generatedAtInvalid!==undefined
      &&inp.generatedAtInvalid!==a.generatedAtInvalid)
    ||(inp.lastModifiedIso!==undefined&&inp.lastModifiedIso!==null
      &&inp.lastModifiedIso!==a.lastModifiedIso)
    ||(inp.verdict!==undefined&&inp.verdict!==a.verdict)
    ||(inp.reasons!==undefined&&(!Array.isArray(inp.reasons)
      ||inp.reasons.length!==a.reasons.length
      ||inp.reasons.some((r,i)=>r!==a.reasons[i])))
    ||(inp.inconsistentFacts!==undefined
      &&inp.inconsistentFacts!==a.inconsistentFacts)
    ||(inp.callerMismatch!==undefined
      &&inp.callerMismatch!==base.callerMismatch);
  a.callerMismatch=!!base.callerMismatch||copyMismatch;
  if(copyMismatch){a.inconsistentFacts=true;
    for(let i=a.reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(a.reasons[i]))a.reasons.splice(i,1);
    a.reasons.push('Caller report copies (verdict, completeness, aspect fraction, size-per-minute, age or missing facts) disagree with the derived report; derived facts replace them.');
    if(a.verdict.startsWith('Passed'))
      a.verdict='Warning — inconsistent report facts';}
  const rows=[['file',a.fileName],['type',a.type],['size_bytes',a.sizeBytes],
    ['width',a.width],['height',a.height],['megapixels',a.megapixels],
    ['aspect_decimal',a.aspectDecimal],['orientation',a.orientation],
    ['even_dimensions',a.evenDimensions],['container',a.container],
    ['size_mib',a.sizeMiB],['pixels',a.pixels],
    ['duration_sec',a.durationSec],
    ['duration_minutes',a.durationMinutes],
    ['average_bitrate_mbps',a.averageBitrateMbps],
    ['bytes_per_second',a.bytesPerSecond],
    ['bytes_per_minute',a.bytesPerMinute],
    ['last_modified',a.lastModified],
    ['last_modified_iso',a.lastModifiedIso],
    ['modified_after_generated',a.modifiedAfterGenerated],
    ['aspect_fraction',a.aspectFraction],['size_mb',a.sizeMB],
    ['facts_present',a.factsPresent],['facts_total',a.factsTotal],
    ['completeness_pct',a.completenessPct],
    ['duration_hours',a.durationHours],['size_gib',a.sizeGiB],
    ['bytes_per_megapixel',a.bytesPerMegapixel],
    ['simple_aspect',a.simpleAspect],
    ['inconsistent_facts',a.inconsistentFacts],
    ['missing_facts',a.missingFacts.join('/')||null],
    ['size_per_minute_mib',a.sizePerMinuteMiB],
    ['modified_age_days',a.modifiedAgeDays],
    ['guidance_present',a.guidancePresent],['tiny_file',a.tinyFile],
    ['preset_guidance',g||null],['caller_mismatch',a.callerMismatch],
    ['absurd_frame',a.absurdFrame],['absurd_duration',a.absurdDuration],
    ['absurd_size',a.absurdSize],
    ['modified_out_of_range',a.modifiedOutOfRange],
    ['generated_at_invalid',a.generatedAtInvalid],
    ['verdict',a.verdict]];
  return reportExports({title:'Finalora V12 — Video Technical Report',
    tool:'Finalora V12 Video Technical Report',fileName:a.fileName,
    generatedAt:gen,analysis:a,csv:metricCsv(rows),
    extra:{presetGuidance:g},
    lines:[`Resolution: ${a.width??'—'}x${a.height??'—'} (${a.megapixels??'—'} MP, ${a.orientation||'—'}, aspect ${a.aspectDecimal??'—'} (${a.aspectFraction||'—'}), even: ${a.evenDimensions??'unknown'})`,
      `Type: ${a.type||'not reported'} · Size: ${a.sizeBytes??'unknown'} bytes (${a.sizeMiB??'—'} MiB) · Duration: ${a.durationSec??'unknown'} s`,
      `Average bitrate: ${a.averageBitrateMbps??'unknown'} Mbps (${a.bytesPerSecond??'unknown'} bytes/s; size ÷ duration)`,
      `Completeness: ${a.factsPresent}/${a.factsTotal} fact groups (${a.completenessPct}%${a.missingFacts.length?`; missing ${a.missingFacts.join(', ')}`:''}) · ${a.sizePerMinuteMiB??'—'} MiB/min`,
      `Last modified: ${a.lastModifiedIso||(a.modifiedOutOfRange?'out of range':'not reported')} · Guidance: ${g||'not supplied'} (Finalora guidance, not platform policy)`],
    limitations:'Codec, frame rate and per-stream data are not exposed by browser APIs and are not guessed. Bitrate is size ÷ duration (whole file). Guidance is Finalora guidance, not platform policy.'});
}
