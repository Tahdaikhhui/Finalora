// Image Studio analysis, lazy group (Round 28): I06 thumbnail simulation, I07 thumbnail check, I08 metadata, I10 palette, I11 compare.
// Moved verbatim from analysis-image.js so tools/image.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,strOrEmpty,mdSafe,reportExports} from './analysis-shared.js';
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();

// ---- I07 thumbnail check analysis + exports ---------------------------------
// Round 44 pass 43: non-number facts, a >256 MP source, an absurd
// (>10 GiB) size and a sub-64-byte "image" (1 byte at 1280x720
// previously Passed) are inconsistent; Passed: reason, MiB/GiB
// derived.
// Round 36 pass 35: whole-pixel/whole-byte floor (fractional facts
// flagged, never rounded up into the exact-size check), absurd
// dimensions refused, zero-byte file cannot pass, limit headroom and
// aspect derived, single-line file name/generated stamp in exports.
// Round 54 pass 53 (I07): caller pixel/limit copies and an
// extreme strip downgrade; name/stamp bidi-free, capped.
// Round 50 pass 49 (I07): a file too small for its claimed pixels
// (100 bytes at 1280x720 previously Passed) is inconsistent;
// name/stamp string-only, control-free in exports.
// Round 71 pass 66 (I07): caller verdict/reasons/flag, GiB,
// tiny/extreme, check-row and dimension-delta copies that
// disagree downgrade (previously Passed); forged/bidi
// name/stamp drop whole (SECRET previously exported).
// Round 58 pass 57 (I07): caller aspect/limit/check-count/
// orientation/scale/crop-retained/size copies that disagree
// downgrade (previously Passed); forged name/stamp labels
// stripped in exports.
const clean50=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().slice(0,300):'';
export function thumbnailCheckAnalysis({width,height,sizeBytes,
    megapixels:callerMp=null,bytesPerPixel:callerBpp=null,
    sourcePixels:callerPixels=null,under2MB:callerUnder=null,
    is16x9:caller16=null,is1280x720:callerExact=null,
    headroomBytes:callerHead=null,sizePctOfLimit:callerPct=null,
    aspectDecimal:callerAspect=null,limitBytes:callerLimit=null,
    passedCheckCount:callerPassed=null,
    warningCheckCount:callerWarn=null,orientation:callerOrient=null,
    minWidth640:callerMinW=null,scaleTo1280Wide:callerScale=null,
    heightAt1280Wide:callerH1280=null,
    cropRetainedPctTo16x9:callerRetained=null,
    sizeMiB:callerMiB=null,rgbaMiB:callerRgba=null,
    bytesOverLimit:callerOver=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,sizeGiB:callerGiB=null,
    tinyForPixels:callerTiny=null,extremeAspect:callerExtreme=null,
    checks:callerChecks=null,checkCount:callerCheckCount=null,
    widthDeltaPx:callerWidthDelta=null,
    heightDeltaPx:callerHeightDelta=null}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height'),
    sizeRaw=finite(sizeBytes,'sizeBytes');
  const w=Math.floor(wRaw),h=Math.floor(hRaw),size=Math.floor(sizeRaw);
  if(w<1||h<1)throw new Error('Image dimensions must be positive.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('Image dimensions are implausibly large.');
  if(size<0)throw new Error('sizeBytes cannot be negative.');
  const tinyForPixels=size>0&&size<w*h/2000;
  const is16x9=Math.abs(w/h-16/9)<0.02,exact=w===1280&&h===720;
  const limit=2*1024*1024;
  const extremeAspect=w/h>32||h/w>32;
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-d)>tol);
  const disB=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  // Centre-crop retained share to reach 16:9 (geometry only).
  const target=16/9,ratio=w/h;
  const retainedPct=round((ratio>target?target/ratio:ratio/target)*100,1);
  const passedCount=(exact?1:0)+(size<limit?1:0)+(w>=640?1:0);
  const orient=w>h?'landscape':w<h?'portrait':'square';
  const callerMismatch=dis(callerMp,round(w*h/1e6,2))
    ||dis(callerBpp,round(size/(w*h),2))
    ||dis(callerPixels,w*h,0)||disB(callerUnder,size<limit)
    ||disB(caller16,is16x9)||disB(callerExact,exact)
    ||dis(callerHead,Math.max(0,limit-1-size),0)
    ||dis(callerPct,round(size/limit*100,1),0.11)
    ||dis(callerAspect,round(w/h,4),0.0011)
    ||dis(callerLimit,limit,0)
    ||dis(callerPassed,passedCount,0)
    ||dis(callerWarn,3-passedCount,0)
    ||(callerOrient!==null&&callerOrient!==undefined
      &&callerOrient!==orient)
    ||disB(callerMinW,w>=640)
    ||dis(callerScale,round(1280/w,2))
    ||dis(callerH1280,Math.round(1280*h/w),0)
    ||dis(callerRetained,retainedPct,0.11)
    ||dis(callerMiB,round(size/1048576,3),0.0011)
    ||dis(callerRgba,round(w*h*4/1048576,2))
    ||dis(callerOver,size>=limit?size-limit+1:0,0)
    ||dis(callerGiB,round(size/1024**3,4),0.00011)
    ||disB(callerTiny,tinyForPixels)
    ||disB(callerExtreme,extremeAspect)
    ||dis(callerCheckCount,3,0)
    ||dis(callerWidthDelta,w-1280,0)
    ||dis(callerHeightDelta,h-720,0)
    ||(callerInc!==null&&typeof callerInc!=='boolean')
    ||(callerMismatchCopy!==null
      &&typeof callerMismatchCopy!=='boolean');
  const inconsistent=wRaw!==w||hRaw!==h||sizeRaw!==size
    ||[width,height,sizeBytes].some(v=>typeof v!=='number')
    ||w*h>268435456||size>10*1024**3||(size>0&&size<64)
    ||tinyForPixels||extremeAspect||callerMismatch;
  const checks=[
    {check:'1280×720 (16:9 guidance)',state:exact?'Passed':is16x9?'Warning':'Warning',
     detail:exact?'Exact guidance size':is16x9?`${w}×${h} is 16:9 but not 1280×720`:`${w}×${h} is not 16:9`,
     fix:exact?'':is16x9?'Resize to 1280×720 (I03) — '+(w>1280?'downscaling keeps detail':'upscaling adds no detail')
       :`Centre-crop to 16:9 keeps ${retainedPct}% of the frame (I04), then resize to 1280×720`},
    {check:'Under 2 MB',state:size<limit?'Passed':'Warning',
     detail:size<limit?`${size} bytes`:`${size} bytes — ${size-limit+1} bytes over the 2 MiB guidance limit`,
     fix:size<limit?'':'Compress to a target size (I01) or reduce dimensions first'},
    {check:'Minimum width 640',state:w>=640?'Passed':'Warning',
     detail:`${w} px wide`,
     fix:w>=640?'':'Source is small; upscaling to 1280 wide adds no detail — use a larger original if one exists'},
  ];
  const warnings=checks.filter(c=>c.state!=='Passed');
  const extraReasons=[];
  if(!size)extraReasons.push('File is zero bytes — no thumbnail image can be read from it, whatever the claimed dimensions.');
  if(size>0&&size<64)extraReasons.push(`File is only ${size} byte(s) — too small to contain any ${w}x${h} image header, whatever the claimed dimensions.`);
  else if(tinyForPixels)extraReasons.push(`File is only ${size} byte(s) for ${w}x${h} (${round(size/(w*h),4)} bytes/pixel) — too small to contain that image, whatever the claimed dimensions.`);
  if(w*h>268435456)extraReasons.push(`Source is ${round(w*h/1e6,1)} MP — beyond the 256 MP decode guard; downscale before thumbnail use.`);
  if(extremeAspect)extraReasons.push(`Source is an extreme strip (${w}x${h}); centre-cropping to 16:9 discards most of its length.`);
  if(inconsistent)extraReasons.push('Some supplied thumbnail facts were fractional, non-numeric, implausible or contradicted the derived geometry; whole-pixel/whole-byte values above replace the caller copies.');
  const reasons=[...(warnings.length
      ?warnings.map(c=>`${c.check}: ${c.detail}. Fix: ${c.fix}.`)
      :size&&!inconsistent
        ?[`Passed: All 3 guidance checks passed: exact 1280×720, ${size} bytes (under the 2 MiB guidance limit), ${w} px wide. Guidance only — not a platform policy or click-appeal judgement.`]
        :[]),...extraReasons];
  let verdict=!size?'Warning — zero-byte thumbnail file'
      :warnings.length?`Warning — ${warnings.length} guidance check(s) to fix`
      :inconsistent?'Warning — inconsistent thumbnail facts'
      :'Passed (technical guidance checks)';
  const checksOk=callerChecks===null||(Array.isArray(callerChecks)
    &&callerChecks.length===checks.length
    &&callerChecks.every((c,i)=>c&&c.check===checks[i].check
      &&c.state===checks[i].state&&c.detail===checks[i].detail
      &&c.fix===checks[i].fix));
  const copyMismatch=!checksOk
    ||(callerVerdict!==null&&callerVerdict!==verdict)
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
    reasons.push('Caller verdict/reasons/check-row copies disagree with the derived thumbnail checks; derived checks replace them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — inconsistent thumbnail facts';}
  return {width:w,height:h,sizeBytes:size,megapixels:round(w*h/1e6,2),
    aspectDecimal:round(w/h,4),limitBytes:limit,
    sizePctOfLimit:round(size/limit*100,1),
    headroomBytes:Math.max(0,limit-1-size),
    passedCheckCount:checks.length-warnings.length,
    warningCheckCount:warnings.length,tinyForPixels,extremeAspect,
    callerMismatch:finalMismatch,orientation:orient,
    checkCount:checks.length,widthDeltaPx:w-1280,
    heightDeltaPx:h-720,
    inconsistentFacts:finalInconsistent,
    bytesPerPixel:round(size/(w*h),2),is1280x720:exact,is16x9,
    sizeMiB:round(size/1048576,3),sizeGiB:round(size/1024**3,4),
    sourcePixels:w*h,rgbaMiB:round(w*h*4/1048576,2),
    under2MB:size<limit,bytesOverLimit:Math.max(0,size-limit+1)*(size>=limit?1:0),
    minWidth640:w>=640,scaleTo1280Wide:round(1280/w,2),
    heightAt1280Wide:Math.round(1280*h/w),
    cropRetainedPctTo16x9:retainedPct,checks,verdict,reasons};
}

export function thumbnailCheckExports(input,{fileName='',generatedAt=null}={}){
  const forged66=v=>typeof v!=='string'
    ||/[\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(v);
  const clean=v=>forged66(v)?'':clean50(v);
  fileName=clean(fileName);
  generatedAt=clean(generatedAt)||null;
  const a=thumbnailCheckAnalysis(input);
  const limitations='Technical guidance checks only; not a platform policy, click-appeal or policy-compliance judgement. Crop retained share is centre-crop geometry — check faces/text survive it.';
  const facts=[`Size: ${a.width}×${a.height} (${a.megapixels} MP) · ${a.sizeBytes} bytes · ${a.bytesPerPixel} bytes/pixel`,
    `Scale to 1280 wide: ${a.scaleTo1280Wide}× (height would be ${a.heightAt1280Wide} px)`,
    `Centre-crop to 16:9 retains ${a.cropRetainedPctTo16x9}% of the frame`,
    `Orientation: ${a.orientation} · Guidance checks passed: ${a.passedCheckCount}/${a.checkCount} · Size headroom: ${a.headroomBytes} bytes (${a.sizePctOfLimit}% of limit)`];
  return {analysis:a,
    // Round 25 pass 24: CSV rows carry the measured facts + verdict
    // beside each check (they were checks only), txt carries facts and
    // the fix reasons (it had neither).
    csv:toCsv(a.checks.map(c=>({check:c.check,state:c.state,
      detail:c.detail,fix:c.fix,width:a.width,height:a.height,
      size_bytes:a.sizeBytes,bytes_per_pixel:a.bytesPerPixel,
      scale_to_1280_wide:a.scaleTo1280Wide,
      crop_retained_pct_to_16x9:a.cropRetainedPctTo16x9,
      verdict:a.verdict,aspect_decimal:a.aspectDecimal,
      limit_bytes:a.limitBytes,size_pct_of_limit:a.sizePctOfLimit,
      headroom_bytes:a.headroomBytes,
      passed_checks:a.passedCheckCount,
      size_mib:a.sizeMiB,size_gib:a.sizeGiB,
      source_pixels:a.sourcePixels,rgba_mib:a.rgbaMiB,
      tiny_for_pixels:a.tinyForPixels,
      warning_checks:a.warningCheckCount,
      is_16x9:a.is16x9,under_2mb:a.under2MB,
      min_width_640:a.minWidth640,
      inconsistent_facts:a.inconsistentFacts,
      caller_mismatch:a.callerMismatch,extreme_aspect:a.extremeAspect,
      orientation:a.orientation,bytes_over_limit:a.bytesOverLimit,
      height_at_1280_wide:a.heightAt1280Wide,
      check_count:a.checkCount,width_delta_px:a.widthDeltaPx,
      height_delta_px:a.heightDeltaPx})),
      ['check','state','detail','fix','width','height','size_bytes',
       'bytes_per_pixel','scale_to_1280_wide','crop_retained_pct_to_16x9',
       'verdict','aspect_decimal','limit_bytes','size_pct_of_limit',
       'headroom_bytes','passed_checks','size_mib','size_gib',
       'source_pixels','rgba_mib','tiny_for_pixels','warning_checks',
       'is_16x9','under_2mb','min_width_640','inconsistent_facts',
       'caller_mismatch','extreme_aspect','orientation',
       'bytes_over_limit','height_at_1280_wide','check_count',
       'width_delta_px','height_delta_px']),
    txt:[`Finalora I07 — Thumbnail Check`,
      `File: ${String(fileName).replace(/[\r\n]+/g,' ')}`,...facts,
      `Verdict: ${a.verdict}`,
      ...a.checks.map(c=>`- [${c.state}] ${c.check}: ${c.detail}`),
      ...a.reasons.map(r=>`- ${r}`),
      '',limitations,''].join('\n'),
    markdown:['# Finalora I07 — Thumbnail Check','',
      `- File: ${mdSafe(fileName)}`,`- Generated: ${generatedAt||'—'}`,
      ...facts.map(f=>`- ${mdSafe(f)}`),
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      '## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora I07 Thumbnail Checker',fileName,
      generatedAt,...a,limitations},null,2)};
}

// Round 52 pass 51 (I06): forged Passed:/Verdict: labels, bidi or
// over-long labels and caller height/pixel copies that disagree
// with the derived geometry downgrade (previously Ready); label/
// mismatch counts derived, name/stamp bidi-stripped in exports.
// Round 57 pass 56 (I06): caller size/downscale/upscale/equal
// counts and per-size scale/area/factor copies that disagree
// with the derived rows, and an extreme strip source, downgrade
// (previously Ready); forged name/stamp labels stripped.
// Round 46 pass 45 (I06): a same-width simulation is not a downscale
// (previously counted as one and Passed), control-char labels are
// stripped/flagged, row pixels + equal count derived, name/stamp
// string-only single-line in exports.
// Round 42 pass 41 (I06): >256 MP source, non-number facts/labels and
// derived heights over 16K are inconsistent; pixel counts derived.
// Round 37 pass 36 (I06): whole-pixel floor (fractional source/size
// widths flagged, never rounded up), absurd source refused, duplicate
// labels flagged; upscale/downscale counts derived from the rows.
// Round 70 pass 65 (I06): caller verdict/reasons/flag and
// aspect/scale-range/height/pixel/orientation copies that
// disagree, a sub-16px source side downgrade (previously only
// an upscale warning); forged/bidi/control/over-long labels
// drop whole to "size N" (their text previously exported), and
// forged/bidi name/stamp drop whole in exports.
export function thumbnailSimAnalysis({width,height,sizes=[],
    sizeCount:callerSizeCount=null,
    downscaleCount:callerDown=null,upscaleCount:callerUp=null,
    equalCount:callerEqual=null,sourcePixels:callerPixels=null,
    megapixels:callerMp=null,smallestWidth:callerSmall=null,
    largestWidth:callerLarge=null,...caller}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height');
  const w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(w<1||h<1)throw new Error('width and height must be positive.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('Image dimensions are implausibly large.');
  let inconsistent=wRaw!==w||hRaw!==h||w*h>268435456
    ||typeof width!=='number'||typeof height!=='number';
  if(!Array.isArray(sizes)||!sizes.length||sizes.length>24)
    throw new Error('sizes must be a non-empty list of at most 24 widths.');
  const seen=new Set();let duplicatesRemoved=0;
  let labelIssueCount=0,callerMismatchCount=0;
  const rows=[];
  const labels=new Set();
  sizes.forEach((s,i)=>{
    if(typeof s?.width!=='number'
      ||(s?.label!==undefined&&typeof s.label!=='string'))
      inconsistent=true;
    const swRaw=finite(s?.width,`sizes[${i}].width`);
    const sw=Math.floor(swRaw);
    if(swRaw!==sw)inconsistent=true;
    if(sw<16||sw>4096)
      throw new Error(`sizes[${i}].width must be between 16 and 4096.`);
    if(seen.has(sw)){duplicatesRemoved++;return;}
    seen.add(sw);
    const sh=Math.max(1,Math.round(sw*h/w));
    if(sh>16384)inconsistent=true;
    const dis=(v,d,tol=0)=>v!==undefined&&v!==null
      &&(typeof v!=='number'||!Number.isFinite(v)
        ||Math.abs(v-d)>tol);
    if((s?.height!==undefined&&s.height!==sh)
      ||(s?.pixels!==undefined&&s.pixels!==sw*sh)
      ||dis(s?.scalePct,round(sw/w*100,1),0.11)
      ||dis(s?.areaPct,round(sw*sh/(w*h)*100,2),0.011)
      ||dis(s?.downscaleFactor,round(w/sw,2),0.011)
      ||(s?.upscale!==undefined&&s.upscale!==(sw>w))
      ||(s?.equal!==undefined&&s.equal!==(sw===w))
      ||(s&&typeof s==='object'
        &&('verdict' in s||'reasons' in s))){
      callerMismatchCount++;inconsistent=true;}
    const labelBad=typeof s?.label==='string'
      &&(s.label.length>80
        ||/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
          .test(s.label)
        ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
          .test(s.label)
        ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(s.label));
    if(labelBad){labelIssueCount++;inconsistent=true;}
    const label=labelBad?`size ${i+1}`
      :oneLine(s?.label).trim().slice(0,80)||`size ${i+1}`;
    if(labels.has(label.toLowerCase()))inconsistent=true;
    labels.add(label.toLowerCase());
    rows.push({label,
      width:sw,height:sh,
      scalePct:round(sw/w*100,1),downscaleFactor:round(w/sw,2),
      areaPct:round(sw*sh/(w*h)*100,2),pixels:sw*sh,
      upscale:sw>w,equal:sw===w});});
  const smallest=rows.reduce((a,b)=>b.width<a.width?b:a);
  const largest=rows.reduce((a,b)=>b.width>a.width?b:a);
  const aspect=round(w/h,3);
  const disTop=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const orientation=w>h?'landscape':w<h?'portrait':'square';
  const tinySource=Math.min(w,h)<16;
  const callerMismatch=callerMismatchCount>0
    ||disTop(callerSizeCount,rows.length)
    ||disTop(callerDown,rows.filter(r=>r.width<w).length)
    ||disTop(callerUp,rows.filter(r=>r.upscale).length)
    ||disTop(callerEqual,rows.filter(r=>r.equal).length)
    ||disTop(callerPixels,w*h)||disTop(callerMp,round(w*h/1e6,2),0.011)
    ||disTop(callerSmall,smallest.width)
    ||disTop(callerLarge,largest.width)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller)
    ||disTop(caller.aspect,aspect,0.0011)
    ||disTop(caller.smallestScalePct,smallest.scalePct,0.11)
    ||disTop(caller.largestScalePct,largest.scalePct,0.11)
    ||disTop(caller.smallestHeight,smallest.height)
    ||disTop(caller.largestHeight,largest.height)
    ||disTop(caller.smallestPixels,smallest.pixels)
    ||disTop(caller.largestPixels,largest.pixels)
    ||disTop(caller.smallestAreaPct,smallest.areaPct,0.011)
    ||disTop(caller.largestAreaPct,largest.areaPct,0.011)
    ||disTop(caller.widthRangePx,largest.width-smallest.width)
    ||disTop(caller.duplicatesRemoved,duplicatesRemoved)
    ||disTop(caller.labelIssueCount,labelIssueCount)
    ||disTop(caller.callerMismatchCount,callerMismatchCount)
    ||[['anyUpscale',rows.some(r=>r.upscale)],
      ['extremeAspect',aspect>2.4||aspect<0.5],
      ['tinySource',tinySource]]
      .some(([k,v])=>caller[k]!==undefined&&caller[k]!==null
        &&caller[k]!==v)
    ||(caller.orientation!==undefined&&caller.orientation!==null
      &&caller.orientation!==orientation);
  if(callerMismatch)inconsistent=true;
  if(w/h>32||h/w>32||w>32768||h>32768||tinySource)inconsistent=true;
  const reasons=[`Source is ${w}x${h} (${aspect}:1); simulated widths run ${smallest.width}-${largest.width}px.`,
    `Smallest simulation (${smallest.label}, ${smallest.width}x${smallest.height}) is ${smallest.scalePct}% of the source width — check text and faces there first.`];
  const equalCount=rows.filter(r=>r.equal).length;
  if(equalCount)
    reasons.push(`${equalCount} simulation(s) match the ${w}px source width exactly — same size, not a downscale, so no smaller-size legibility is tested there.`);
  if(largest.upscale)
    reasons.push(`The ${largest.label} simulation (${largest.width}px) is wider than the ${w}px source, so it upscales and looks softer than a natively larger image would.`);
  if(aspect>2.4||aspect<0.5)
    reasons.push(`Aspect ratio ${aspect}:1 is extreme for feed placements, which commonly crop — the simulation shows the full frame, not a platform crop.`);
  if(smallest.width<100)
    reasons.push(`At ${smallest.width}px wide, small text in the image is unlikely to stay readable; Finalora cannot judge the content itself.`);
  if(duplicatesRemoved)
    reasons.push(`${duplicatesRemoved} duplicate width(s) were removed, so each simulated size appears once.`);
  if(inconsistent)
    reasons.push('Some simulation facts are inconsistent (fractional dimensions or duplicate labels); whole-pixel floors are reported.');
  if(!largest.upscale&&!equalCount&&aspect<=2.4&&aspect>=0.5&&!inconsistent)
    reasons.push(`Passed: all ${rows.length} simulation(s) downscale the ${w}x${h} source, so none of them invents detail.`);
  return {width:w,height:h,aspect,
    megapixels:round(w*h/1e6,2),sizes:rows,
    smallestWidth:smallest.width,largestWidth:largest.width,
    sizeCount:rows.length,duplicatesRemoved,inconsistentFacts:inconsistent,
    upscaleCount:rows.filter(r=>r.upscale).length,equalCount,
    downscaleCount:rows.filter(r=>r.width<w).length,
    smallestScalePct:smallest.scalePct,largestScalePct:largest.scalePct,
    sourcePixels:w*h,labelIssueCount,callerMismatchCount,
    callerMismatch,
    extremeAspect:aspect>2.4||aspect<0.5,
    smallestHeight:smallest.height,largestHeight:largest.height,
    smallestPixels:smallest.width*smallest.height,
    largestPixels:largest.width*largest.height,
    smallestAreaPct:smallest.areaPct,largestAreaPct:largest.areaPct,
    widthRangePx:largest.width-smallest.width,
    orientation,tinySource,
    anyUpscale:rows.some(r=>r.upscale),
    verdict:largest.upscale?'Warning — a simulation upscales the source'
      :equalCount?'Warning — a simulation matches the source size'
      :aspect>2.4||aspect<0.5?'Warning — extreme aspect ratio for feeds'
      :inconsistent?'Warning — inconsistent simulation facts'
      :'Ready — all simulations downscale the source',reasons};
}
export function thumbnailSimExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>{if(typeof v!=='string'
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(v)
      ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(v))return '';
    return v.replace(/[\r\n\t]+/g,' ').trim().slice(0,255);};
  fileName=clean(fileName);
  generatedAt=clean(generatedAt).slice(0,80)||null;
  const a=thumbnailSimAnalysis(input);
  return reportExports({title:'Finalora I06 — Thumbnail Simulation',
    tool:'Finalora I06 Thumbnail Simulation',fileName,
    generatedAt,analysis:a,
    csv:toCsv(a.sizes.map(s=>({label:s.label,width:s.width,
      height:s.height,scale_pct:s.scalePct,area_pct:s.areaPct,
      pixels:s.pixels,equal_count:a.equalCount,
      downscale_factor:s.downscaleFactor,upscale:s.upscale,
      source_width:a.width,source_height:a.height,
      source_pixels:a.sourcePixels,
      inconsistent_facts:a.inconsistentFacts,
      verdict:a.verdict,aspect:a.aspect,megapixels:a.megapixels,
      size_count:a.sizeCount,downscale_count:a.downscaleCount,
      smallest_scale_pct:a.smallestScalePct,
      largest_scale_pct:a.largestScalePct,
      label_issue_count:a.labelIssueCount,
      caller_mismatch:a.callerMismatch,
      caller_mismatch_count:a.callerMismatchCount,
      extreme_aspect:a.extremeAspect,
      upscale_count:a.upscaleCount,
      duplicates_removed:a.duplicatesRemoved,
      orientation:a.orientation,tiny_source:a.tinySource,
      smallest_area_pct:a.smallestAreaPct,
      largest_area_pct:a.largestAreaPct,
      width_range_px:a.widthRangePx})),
      ['label','width','height','scale_pct','area_pct','pixels',
       'equal_count','downscale_factor','upscale','source_width',
       'source_height','source_pixels','inconsistent_facts','verdict',
       'aspect','megapixels','size_count','downscale_count',
       'smallest_scale_pct','largest_scale_pct','label_issue_count',
       'caller_mismatch','caller_mismatch_count','extreme_aspect',
       'upscale_count','duplicates_removed','orientation',
       'tiny_source','smallest_area_pct','largest_area_pct',
       'width_range_px']),
    lines:[`Source: ${a.width}x${a.height} (${a.aspect}:1, ${a.orientation})`,
      `Simulated widths: ${a.smallestWidth}-${a.largestWidth}px · ${a.downscaleCount} downscale(s), ${a.upscaleCount} upscale(s), ${a.equalCount} equal`,
      `Scale range: ${a.smallestScalePct}-${a.largestScalePct}% · Label issues: ${a.labelIssueCount} · Caller geometry mismatches: ${a.callerMismatchCount}`],
    limitations:'Sizes approximate common placements; platforms change layouts and may crop. Geometry only — legibility of text and faces at each size is a human judgement.'});
}

// Round 34 pass 33 (I11): whole-pixel/byte facts, single-line names,
// absurd dimensions refused, derived aspect/bytes-per-pixel/deltas;
// fractional or zero-byte facts downgrade instead of passing silently.
// Round 47 pass 46 (I11): non-number dimensions/sizes, non-string or
// control-char names, a sub-64-byte side at >=0.1 MP and caller
// pixel/megapixel copies that disagree with width x height
// downgrade (string/boolean facts and a 1-byte 12 MP side
// previously Passed, control names exported raw); same-name and
// size/pixel ratio facts are derived.
// Round 55 pass 54 (I11): an extreme strip side (over 32:1), an
// implausible bytes-per-pixel (over 64), bidi/forged names and
// caller delta/ratio/per-side copies that disagree with the
// derived comparison downgrade (previously Ready).
// Round 75 pass 70 (I11): caller verdict/reasons/flag/delta
// copies that disagree and a reserved (CON) side name downgrade
// (previously Ready); forged/bidi/control side names and stamp
// drop whole (SECRET previously exported).
export function compareAnalysis({before,after,
    sizeDeltaPct:callerSizeDelta,pixelDeltaPct:callerPixelDelta,
    aspectDeltaPct:callerAspectDelta,savedBytes:callerSaved,
    sizeRatioPct:callerSizeRatio,sameDimensions:callerSameDims,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    sameName:callerSameName=null,
    extremeAspect:callerExtreme=null,
    implausibleBpp:callerBpp=null,
    aspectMismatch:callerAspectMismatch=null,
    identicalFacts:callerIdentical=null,
    zeroByte:callerZero=null,absurdFacts:callerAbsurd=null,
    invalidRequest:callerInvalid=null,
    orientationChanged:callerOrientChanged=null,
    sizeDeltaBytes:callerSizeDeltaBytes=null,
    pixelDelta:callerPixelDeltaCount=null,
    pixelRatioPct:callerPixelRatio=null,
    widthDelta:callerWidthDelta=null,
    heightDelta:callerHeightDelta=null,
    widthScalePct:callerWidthScale=null,
    heightScalePct:callerHeightScale=null}={}){
  for(const [label,im] of [['before',before],['after',after]]){
    if(!im||!(im.width>0)||!(im.height>0)||!(im.sizeBytes>=0)
      ||!Number.isFinite(Number(im.width))||!Number.isFinite(Number(im.height))
      ||!Number.isFinite(Number(im.sizeBytes)))
      throw new Error(`${label} needs readable width, height and sizeBytes.`);
    if(im.width>65535||im.height>65535)
      throw new Error(`${label} dimensions are implausibly large.`);}
  const invalid=[before,after].some(im=>
    [im.width,im.height,im.sizeBytes].some(v=>Number(v)!==Math.floor(Number(v))));
  const typeBad=[before,after].some(im=>
    [im.width,im.height,im.sizeBytes].some(v=>typeof v!=='number')
    ||(im.name!==undefined&&typeof im.name!=='string')
    ||(typeof im.name==='string'
      &&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(im.name))
    ||(im.pixels!==undefined&&(typeof im.pixels!=='number'
      ||im.pixels!==Math.floor(im.width)*Math.floor(im.height)))
    ||(im.megapixels!==undefined&&(typeof im.megapixels!=='number'
      ||Math.abs(im.megapixels
        -Math.floor(im.width)*Math.floor(im.height)/1e6)>0.01))
    ||(typeof im.name==='string'
      &&(/[\u202a-\u202e\u2066-\u2069]/.test(im.name)
        ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
          .test(im.name)
        ||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
          .test(im.name.trim().split(/[\\/]/).pop())
        ||im.name.length>300))
    ||['bytesPerPixel','aspectDecimal','sizeMiB','bitsPerPixel']
      .some(k=>im[k]!==undefined&&(typeof im[k]!=='number'
        ||!Number.isFinite(im[k])))
    ||(im.orientation!==undefined&&!['landscape','portrait','square']
      .includes(im.orientation)));
  const name70=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ||v.length>300?'':clean50(v).slice(0,200);
  const facts=im=>{const width=Math.floor(im.width),height=Math.floor(im.height),
      sizeBytes=Math.floor(im.sizeBytes),pixels=width*height;
    return {name:name70(im.name),width,height,pixels,
      megapixels:round(pixels/1e6,2),sizeBytes,
      aspectDecimal:round(width/height,4),
      bytesPerPixel:pixels?round(sizeBytes/pixels,4):null,
      orientation:width>height?'landscape'
        :width<height?'portrait':'square',
      sizeMiB:round(sizeBytes/1048576,3),
      bitsPerPixel:pixels?round(sizeBytes*8/pixels,3):null};};
  const b=facts(before),a=facts(after);
  const pct=(x,y)=>x?round((y-x)/x*100,1):null;
  const sizeDeltaPct=pct(b.sizeBytes,a.sizeBytes),
    pixelDeltaPct=pct(b.pixels,a.pixels);
  const aspectDeltaPct=round(Math.abs(b.width/b.height-a.width/a.height)
    /(b.width/b.height)*100,2);
  const aspectMismatch=aspectDeltaPct>1;
  const sameDimensions=b.width===a.width&&b.height===a.height;
  const identicalFacts=sameDimensions&&b.sizeBytes===a.sizeBytes;
  const zeroByte=b.sizeBytes===0||a.sizeBytes===0;
  // Pass 38: 65535x65535 (4.3 GP) or a 1e15-byte side previously
  // passed Ready; beyond browser-decodable scale is inconsistent.
  const absurd=[b,a].some(im=>im.pixels>268435456||
    im.sizeBytes>1073741824
    ||(im.sizeBytes>0&&im.sizeBytes<64&&im.pixels>=100000));
  const extremeAspect=[b,a].some(im=>
    Math.max(im.width,im.height)/Math.min(im.width,im.height)>32);
  const implausibleBpp=[b,a].some(im=>im.bytesPerPixel>64);
  const sideMismatch=[before,after].some((im,i)=>{
    const f=i?a:b;
    const near=(v,d,tol)=>v===undefined||v===null
      ||(typeof v==='number'&&Math.abs(v-d)<=tol);
    return !near(im.bytesPerPixel,f.bytesPerPixel,0.0011)
      ||!near(im.aspectDecimal,f.aspectDecimal,0.0011)
      ||!near(im.sizeMiB,f.sizeMiB,0.0011)
      ||!near(im.bitsPerPixel,f.bitsPerPixel,0.0011)
      ||(im.orientation!==undefined&&im.orientation!==f.orientation);});
  const disagree=(v,d,tol=0.11)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=sideMismatch
    ||disagree(callerSizeDelta,sizeDeltaPct)
    ||disagree(callerPixelDelta,pixelDeltaPct)
    ||disagree(callerAspectDelta,aspectDeltaPct,0.011)
    ||disagree(callerSaved,b.sizeBytes-a.sizeBytes,0)
    ||disagree(callerSizeRatio,
      b.sizeBytes?round(a.sizeBytes/b.sizeBytes*100,1):null)
    ||(callerSameDims!==undefined&&callerSameDims!==null
      &&callerSameDims!==sameDimensions);
  const normName=v=>v.normalize('NFC').toLowerCase()
    .replace(/\s+/g,' ').trim();
  const sameName=!!b.name&&normName(b.name)===normName(a.name);
  const reasons=[`Before is ${b.width}x${b.height} (${b.megapixels} MP, ${b.sizeBytes} bytes); after is ${a.width}x${a.height} (${a.megapixels} MP, ${a.sizeBytes} bytes).`];
  if(invalid)reasons.push('A dimension or size was fractional; whole-pixel/byte values above are floored and the comparison is downgraded.');
  if(zeroByte)reasons.push('A zero-byte side cannot be a readable image file; size change from/to empty is not a compression saving.');
  if(absurd)reasons.push('A side exceeds 256 MP or 1 GiB, or is under 64 bytes at 0.1 MP or more, beyond a plausible browser-decoded image, so the comparison is downgraded instead of presenting it as measured.');
  if(typeBad)reasons.push('Some comparison facts are inconsistent (non-number dimensions/sizes, a non-string/control/bidi/forged name, or caller pixel counts that disagree with width x height); derived whole values above replace them.');
  if(extremeAspect)reasons.push('A side is an extreme strip (over 32:1), beyond a plausible browser-decoded comparison frame, so the comparison is downgraded.');
  if(implausibleBpp)reasons.push('A side carries over 64 bytes per pixel, beyond a plausible encoded image at these dimensions, so the comparison is downgraded.');
  if(callerMismatch)reasons.push('Caller comparison totals (deltas, ratios, saved bytes or per-side facts) disagree with the derived comparison; the derived values above replace them.');
  if(sameName)reasons.push('Both sides carry the same file name, so the report cannot tell the copies apart by name alone.');
  if(aspectMismatch)reasons.push('Aspect ratios differ by more than 1%, so the divider view stretches the after image to the before frame; do not judge geometry from the overlay.');
  if(sameDimensions)reasons.push('Dimensions are identical, so the divider compares the same frame pixel-for-pixel in size (content is not diffed).');
  if(b.orientation!==a.orientation)reasons.push(`Orientation changes from ${b.orientation} to ${a.orientation}.`);
  if(sizeDeltaPct!==null&&sizeDeltaPct>0)
    reasons.push(`The after file is ${sizeDeltaPct}% larger${pixelDeltaPct!==null&&pixelDeltaPct<=0?' despite no pixel-count gain, which suggests weaker compression or added metadata':''}.`);
  if(sizeDeltaPct!==null&&sizeDeltaPct<0)
    reasons.push(`The after file is ${-sizeDeltaPct}% smaller${pixelDeltaPct!==null&&pixelDeltaPct<0?' with fewer pixels, so some of the saving is resolution, not compression':''}.`);
  let verdict=aspectMismatch?'Warning — aspect ratios differ, overlay stretches'
      :invalid||zeroByte||absurd||typeBad||extremeAspect
        ||implausibleBpp||callerMismatch
        ?'Warning — inconsistent comparison facts'
      :sizeDeltaPct!==null&&sizeDeltaPct>0
        ?'Warning — after file is larger than before'
      :'Ready — dimensions and sizes compared';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: aspect agrees within ${aspectDeltaPct}% and the after file is not larger (${a.bytesPerPixel} vs ${b.bytesPerPixel} bytes/pixel).`);
  const inconsistent0=invalid||zeroByte||absurd||typeBad
    ||extremeAspect||implausibleBpp||callerMismatch;
  const disB70=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const copyMismatch70=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB70(callerInc,inconsistent0)
    ||disB70(callerMismatchCopy,callerMismatch)
    ||disB70(callerSameName,sameName)
    ||disB70(callerExtreme,extremeAspect)
    ||disB70(callerBpp,implausibleBpp)
    ||disB70(callerAspectMismatch,aspectMismatch)
    ||disB70(callerIdentical,identicalFacts)
    ||disB70(callerZero,zeroByte)||disB70(callerAbsurd,absurd)
    ||disB70(callerInvalid,invalid)
    ||disB70(callerOrientChanged,b.orientation!==a.orientation)
    ||disagree(callerSizeDeltaBytes,a.sizeBytes-b.sizeBytes,0)
    ||disagree(callerPixelDeltaCount,a.pixels-b.pixels,0)
    ||disagree(callerPixelRatio,
      b.pixels?round(a.pixels/b.pixels*100,1):null)
    ||disagree(callerWidthDelta,a.width-b.width,0)
    ||disagree(callerHeightDelta,a.height-b.height,0)
    ||disagree(callerWidthScale,
      b.width?round(a.width/b.width*100,1):null)
    ||disagree(callerHeightScale,
      b.height?round(a.height/b.height*100,1):null);
  if(copyMismatch70){callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag/delta copies disagreed with the derived comparison; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent comparison facts';}
  return {before:b,after:a,sizeDeltaPct,pixelDeltaPct,
    sizeDeltaBytes:a.sizeBytes-b.sizeBytes,
    pixelDelta:a.pixels-b.pixels,aspectDeltaPct,aspectMismatch,
    sameDimensions,identicalFacts,invalidRequest:invalid,zeroByte,
    inconsistentFacts:invalid||zeroByte||absurd||typeBad
      ||extremeAspect||implausibleBpp||callerMismatch,
    absurdFacts:absurd,sameName,extremeAspect,implausibleBpp,
    callerMismatch,
    sizeRatioPct:b.sizeBytes?round(a.sizeBytes/b.sizeBytes*100,1):null,
    pixelRatioPct:b.pixels?round(a.pixels/b.pixels*100,1):null,
    widthDelta:a.width-b.width,heightDelta:a.height-b.height,
    widthScalePct:b.width?round(a.width/b.width*100,1):null,
    heightScalePct:b.height?round(a.height/b.height*100,1):null,
    savedBytes:b.sizeBytes-a.sizeBytes,
    orientationChanged:b.orientation!==a.orientation,
    verdict,reasons};
}
export function compareExports(input,{generatedAt=null}={}){
  const a=compareAnalysis(input);
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':clean50(v);
  return reportExports({title:'Finalora I11 — Image Comparison',
    tool:'Finalora I11 Image Comparison',
    generatedAt:clean(generatedAt)||null,analysis:a,
    csv:toCsv([{side:'before',...a.before},{side:'after',...a.after}]
      .map(r=>({side:r.side,name:r.name,width:r.width,height:r.height,
        pixels:r.pixels,megapixels:r.megapixels,size_bytes:r.sizeBytes,
        aspect_decimal:r.aspectDecimal,bytes_per_pixel:r.bytesPerPixel,
        orientation:r.orientation,size_delta_pct:a.sizeDeltaPct??'',
        pixel_delta_pct:a.pixelDeltaPct??'',
        aspect_delta_pct:a.aspectDeltaPct,verdict:a.verdict,
        size_mib:r.sizeMiB,bits_per_pixel:r.bitsPerPixel,
        saved_bytes:a.savedBytes,width_scale_pct:a.widthScalePct??'',
        height_scale_pct:a.heightScalePct??'',
        same_name:a.sameName,size_ratio_pct:a.sizeRatioPct??'',
        pixel_ratio_pct:a.pixelRatioPct??'',
        width_delta:a.widthDelta,height_delta:a.heightDelta,
        identical_facts:a.identicalFacts,zero_byte:a.zeroByte,
        absurd_facts:a.absurdFacts,
        inconsistent_facts:a.inconsistentFacts,
        caller_mismatch:a.callerMismatch,
        extreme_aspect:a.extremeAspect,
        implausible_bpp:a.implausibleBpp,
        aspect_mismatch:a.aspectMismatch,
        same_dimensions:a.sameDimensions,
        orientation_changed:a.orientationChanged})),
      ['side','name','width','height','pixels','megapixels','size_bytes',
        'aspect_decimal','bytes_per_pixel','orientation','size_delta_pct',
        'pixel_delta_pct','aspect_delta_pct','verdict','size_mib',
        'bits_per_pixel','saved_bytes','width_scale_pct',
        'height_scale_pct','same_name','size_ratio_pct',
        'pixel_ratio_pct','width_delta','height_delta',
        'identical_facts','zero_byte','absurd_facts',
        'inconsistent_facts','caller_mismatch','extreme_aspect',
        'implausible_bpp','aspect_mismatch','same_dimensions',
        'orientation_changed']),
    lines:[`Before: ${a.before.name||'(unnamed)'} ${a.before.width}x${a.before.height}, ${a.before.sizeBytes} bytes (${a.before.bytesPerPixel} bytes/pixel)`,
      `After: ${a.after.name||'(unnamed)'} ${a.after.width}x${a.after.height}, ${a.after.sizeBytes} bytes (${a.after.bytesPerPixel} bytes/pixel)`,
      `Size change: ${a.sizeDeltaBytes} bytes (${a.sizeDeltaPct??'unknown'}%, after is ${a.sizeRatioPct??'unknown'}% of before); pixel change: ${a.pixelDelta} (${a.pixelDeltaPct??'unknown'}%); aspect change: ${a.aspectDeltaPct}%`],
    limitations:'Dimensions and file sizes only; no pixel-difference, sharpness or quality score is computed or claimed. The divider overlay stretches the after image when aspect ratios differ.'});
}

// Round 35 pass 34 (I10): luminance/contrast/recommended-text/AA
// derived from each hex (caller copies that disagree are flagged,
// never believed), percent shares range/sum-checked, duplicate
// hexes flagged, single-line names, passed-reason on Ready.
// Round 74 pass 69 (I10): caller verdict/reasons/flag/
// unaccounted/duplicate copies and per-row best-contrast
// copies that disagree, a zero total share and one-sided
// sampled dimensions downgrade (previously Ready); forged/
// bidi/control swatch names and name/stamp drop whole
// (SECRET previously exported).
// Round 55 pass 54 (I10): string percent/requested/sampled facts,
// bidi/forged/over-long swatch names, an absurd sampled frame
// (over 16K/256 MP) and caller count/dominant/total copies that
// disagree with the derived palette downgrade (previously Ready);
// name/stamp string-only bidi-free in exports.
export function paletteAnalysis({colours=[],requested=null,
    sampledWidth=null,sampledHeight=null,
    colourCount:callerCount,dominantHex:callerDominant,
    dominantPct:callerDominantPct,percentTotal:callerTotal,
    aaPassCount:callerAa,sampledPixels:callerSampledPixels,
    verdict:callerVerdict,reasons:callerReasons,
    inconsistentFacts:callerInc,callerMismatch:callerMismatchCopy,
    unaccountedPct:callerUnaccounted,
    duplicateHexes:callerDupHexes,duplicateCount:callerDupCount}={}){
  if(!Array.isArray(colours)||!colours.length)
    throw new Error('colours must be a non-empty list.');
  if(colours.length>64)
    throw new Error('colours list is implausibly large.');
  let inconsistent=false;
  const lumOf=hex=>{const rgb=[1,3,5].map(i=>
      parseInt(hex.slice(i,i+2),16)/255);
    const f=v=>v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4;
    return .2126*f(rgb[0])+.7152*f(rgb[1])+.0722*f(rgb[2]);};
  const rows=colours.map((c,i)=>{
    const hex=String(c?.hex??'');
    if(!/^#[0-9a-f]{6}$/i.test(hex))
      throw new Error(`colours[${i}].hex must be #rrggbb.`);
    const upper=hex.toUpperCase(),lum=lumOf(upper);
    const onBlack=round((lum+.05)/.05,2),
      onWhite=round(1.05/(lum+.05),2);
    const recommended=onBlack>=onWhite?'black':'white';
    const aa=Math.max(onBlack,onWhite)>=4.5;
    const near=(v,d)=>v===null||v===undefined
      ||(numOrNull(v)!==null&&Math.abs(numOrNull(v)-d)<=0.01);
    if(!near(c?.contrastOnBlack,onBlack)
        ||!near(c?.bestContrast,Math.max(onBlack,onWhite))
        ||!near(c?.contrastOnWhite,onWhite)
        ||!near(c?.luminance,round(lum,2))
        ||(c?.recommendedText!==undefined
          &&c.recommendedText!==recommended)
        ||(c?.aaOnRecommended!==undefined
          &&(c.aaOnRecommended===true)!==aa))inconsistent=true;
    let percent=numOrNull(c?.percent);
    if(c?.percent!==undefined&&c?.percent!==null
        &&typeof c.percent!=='number')inconsistent=true;
    if(percent!==null&&(percent<0||percent>100)){
      inconsistent=true;percent=null;}
    const nameBad69=c?.name!==undefined
      &&(typeof c.name!=='string'
        ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
          .test(c.name)
        ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
          .test(c.name)
        ||c.name.length>80);
    if(nameBad69)inconsistent=true;
    return {name:nameBad69?`colour-${i+1}`
        :clean50(c?.name).slice(0,80)||`colour-${i+1}`,
      hex:upper,percent:percent===null?null:round(percent,1),
      luminance:round(lum,4),recommendedText:recommended,
      contrastOnBlack:onBlack,contrastOnWhite:onWhite,
      bestContrast:Math.max(onBlack,onWhite),aaOnRecommended:aa};
  });
  const dupHexes=[...new Set(rows.map(r=>r.hex)
    .filter((x,i,a)=>a.indexOf(x)!==i))];
  if(dupHexes.length)inconsistent=true;
  const known=rows.filter(r=>r.percent!==null);
  const percentTotal=known.length
    ?round(known.reduce((s,r)=>s+r.percent,0),1):null;
  if(percentTotal!==null&&percentTotal>100.1)inconsistent=true;
  if(known.length===rows.length&&percentTotal===0)
    inconsistent=true;
  if(known.length&&known.length<rows.length)inconsistent=true;
  if(requested!==null&&requested!==undefined
      &&typeof requested!=='number')inconsistent=true;
  let req=numOrNull(requested);
  if(req!==null&&(req<1||req>32||req!==Math.floor(req))){
    inconsistent=true;
    req=req>=1?Math.min(32,Math.floor(req)):null;}
  if(req!==null&&rows.length>req)inconsistent=true;
  const dim=v=>{const n=numOrNull(v);
    if(v!==null&&v!==undefined&&typeof v!=='number')
      inconsistent=true;
    if(n===null)return null;
    if(n<1||n!==Math.floor(n))inconsistent=true;
    return n>=1?Math.floor(n):null;};
  const sw=dim(sampledWidth),sh=dim(sampledHeight);
  if(sw>16384||sh>16384||(sw!==null&&sh!==null&&sw*sh>268435456))
    inconsistent=true;
  if((sampledWidth!==null&&sampledWidth!==undefined)
      !==(sampledHeight!==null&&sampledHeight!==undefined))
    inconsistent=true;
  const dominant=known.length&&percentTotal!==null
      &&percentTotal<=100.1
    ?known.reduce((m,r)=>r.percent>m.percent?r:m,known[0]):null;
  const aaPassCount=rows.filter(r=>r.aaOnRecommended).length;
  const disagree=(v,d,tol=0.11)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=disagree(callerCount,rows.length,0)
    ||disagree(callerDominantPct,dominant?dominant.percent:null)
    ||disagree(callerTotal,percentTotal)
    ||disagree(callerAa,aaPassCount,0)
    ||disagree(callerSampledPixels,
      sw!==null&&sh!==null?sw*sh:null,0)
    ||(callerDominant!==undefined&&callerDominant!==null
      &&String(callerDominant).toUpperCase()
        !==(dominant?dominant.hex:null));
  if(callerMismatch)inconsistent=true;
  const reasons=[];
  if(req!==null&&rows.length<req)
    reasons.push(`Asked for ${req} colours, got ${rows.length} — near-duplicate buckets were merged, so the sampled image has fewer distinct colour groups.`);
  if(dominant&&dominant.percent>=50)
    reasons.push(`${dominant.hex} covers ${dominant.percent}% of sampled opaque pixels — the palette is dominated by one colour (often a background).`);
  if(dupHexes.length)
    reasons.push(`Duplicate swatch(es) ${dupHexes.join(', ')} appear more than once; merged colour buckets should not repeat.`);
  if(percentTotal!==null&&percentTotal>100.1)
    reasons.push(`Colour shares total ${percentTotal}%, over 100% of sampled opaque pixels, so the shares cannot all be right.`);
  if(callerMismatch)
    reasons.push('Caller palette totals (count, dominant swatch, share total, AA count or sampled pixels) disagree with the derived palette; derived values above replace them.');
  if(inconsistent&&!dupHexes.length
      &&!(percentTotal!==null&&percentTotal>100.1))
    reasons.push('Some supplied palette facts contradicted the derived contrast/share values (or were string/bidi/forged/absurd-sample facts); derived values above replace the caller copies.');
  reasons.push('Every swatch passes WCAG AA 4.5:1 with its recommended black or white text (the better of the two ratios is always at least about 4.58:1).');
  let verdict=dominant&&dominant.percent>=50
      ?'Warning — one colour dominates the sampled pixels'
      :inconsistent?'Warning — inconsistent palette facts'
      :req!==null&&rows.length<req
        ?'Ready — fewer distinct colours than requested'
        :'Ready — palette extracted';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${rows.length} distinct swatch(es) with derived AA-passing text colours${percentTotal!==null?`, shares totalling ${percentTotal}% of sampled opaque pixels`:''}.`);
  const disB69=(v,d)=>v!==undefined&&v!==null
    &&(typeof v!=='boolean'||v!==d);
  const copyMismatch69=(callerVerdict!==undefined
      &&callerVerdict!==null&&callerVerdict!==verdict)
    ||(callerReasons!==undefined&&callerReasons!==null
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB69(callerInc,inconsistent)
    ||disB69(callerMismatchCopy,callerMismatch)
    ||disagree(callerUnaccounted,percentTotal!==null
      &&percentTotal<=100.1?round(100-percentTotal,1):null)
    ||disagree(callerDupCount,dupHexes.length,0)
    ||(callerDupHexes!==undefined&&callerDupHexes!==null
      &&(!Array.isArray(callerDupHexes)
        ||callerDupHexes.length!==dupHexes.length
        ||callerDupHexes.some((x,i)=>x!==dupHexes[i])));
  if(copyMismatch69){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived palette; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent palette facts';}
  return {requested:req,colourCount:rows.length,colours:rows,
    dominantHex:dominant?dominant.hex:null,
    dominantPct:dominant?dominant.percent:null,
    percentTotal,
    unaccountedPct:percentTotal!==null&&percentTotal<=100.1
      ?round(100-percentTotal,1):null,
    duplicateHexes:dupHexes,
    aaPassCount,callerMismatch,
    duplicateCount:dupHexes.length,
    sampledWidth:sw,sampledHeight:sh,
    sampledPixels:sw!==null&&sh!==null?sw*sh:null,
    inconsistentFacts:inconsistent,verdict,reasons};
}
export function paletteReportExports(input,{fileName='',generatedAt=null}={}){
  const a=paletteAnalysis(input);
  const clean69=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':clean50(v);
  return reportExports({title:'Finalora I10 — Palette Report',
    tool:'Finalora I10 Palette',fileName:clean69(fileName),
    generatedAt:clean69(generatedAt)||null,
    analysis:a,
    csv:toCsv(a.colours.map(r=>({name:r.name,hex:r.hex,
      percent:r.percent??'',recommended_text:r.recommendedText,
      contrast_on_black:r.contrastOnBlack,
      contrast_on_white:r.contrastOnWhite,
      best_contrast:r.bestContrast,
      aa_on_recommended:r.aaOnRecommended,luminance:r.luminance,
      colour_count:a.colourCount,requested:a.requested??'',
      percent_total:a.percentTotal??'',
      dominant_hex:a.dominantHex??'',
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      dominant_pct:a.dominantPct??'',
      unaccounted_pct:a.unaccountedPct??'',
      aa_pass_count:a.aaPassCount,
      duplicate_count:a.duplicateCount,
      sampled_width:a.sampledWidth??'',
      sampled_height:a.sampledHeight??'',
      sampled_pixels:a.sampledPixels??'',
      caller_mismatch:a.callerMismatch})),
      ['name','hex','percent','recommended_text',
       'contrast_on_black','contrast_on_white','best_contrast',
       'aa_on_recommended','luminance','colour_count','requested','percent_total',
       'dominant_hex','inconsistent_facts','verdict','dominant_pct',
       'unaccounted_pct','aa_pass_count','duplicate_count',
       'sampled_width','sampled_height','sampled_pixels',
       'caller_mismatch']),
    lines:[`Colours: ${a.colourCount}${a.requested!==null?` of ${a.requested} requested`:''} · Shares total: ${a.percentTotal??'—'}%`,
      `Dominant: ${a.dominantHex??'—'}${a.dominantPct!==null?` (${a.dominantPct}%)`:''} · AA-passing text: ${a.aaPassCount}/${a.colourCount}`],
    mdLines:['','| Colour | Share | Text | Contrast black/white |',
      '|---|---|---|---|',
      ...a.colours.map(r=>`| ${r.hex} | ${r.percent??'—'}% | ${r.recommendedText} | ${r.contrastOnBlack}:1 / ${r.contrastOnWhite}:1 |`)],
    limitations:'Percentages are share of sampled opaque pixels from a downscaled copy, not a full-resolution census; transparent pixels are excluded. Contrast is the WCAG ratio against pure black / pure white text only.'});
}

// Round 34 pass 33 (I08): when findings are supplied, GPS/EXIF/
// structure/finding-count are derived from them (a summary claiming
// clean cannot hide a GPS finding); names/types/findings/warnings are
// single-line and file facts whole/non-negative.
// Round 40 pass 39 (I08): non-boolean parsed/GPS/EXIF flags (a
// truthy string previously reached Ready with containerParsed
// false), absurd finding/warning counts (1e12 findings Passed),
// malformed warning lists and over-long findings are inconsistent;
// warning totals and a clean-parsed flag are derived, and absurd
// export file facts downgrade Ready in metadataExports.
// Round 73 pass 68 (I08): caller verdict/reasons/flag copies in
// the summary that disagree and a forged/bidi summary note
// downgrade (previously Ready); forged/bidi/control findings,
// warnings, name, type and stamp drop whole (SECRET previously
// exported in every format); markdown findings bounded.
// Round 59 pass 58 (I08): caller warning/clean/parsed copies in
// the summary that disagree with the derived facts and bidi/
// forged finding or warning text downgrade (previously Ready,
// bidi exported raw); findings/warnings stripped of bidi and
// forged labels, forged name/stamp stripped in exports.
export function metadataAnalysis(summary,{containerParsed=true,
    findings=null}={}){
  if(!summary||typeof summary!=='object')
    throw new Error('A metadata summary is required.');
  const parsed=containerParsed===true;
  const textBad=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v);
  const cleanText=v=>textBad(v)?'':oneLine(v);
  const cleanList=v=>Array.isArray(v)
    ?[...new Set(v.map(x=>typeof x==='string'
      ?cleanText(x).slice(0,500):'').filter(Boolean))].slice(0,100):[];
  const listBad=v=>v!==undefined&&v!==null&&(!Array.isArray(v)
    ||v.length>100||v.some(x=>typeof x!=='string'
      ||oneLine(x).length>500||textBad(x)));
  const structureList=cleanList(summary.structureWarnings),
    privacyList=cleanList(summary.privacyWarnings);
  let structure=structureList.length,privacy=privacyList.length;
  let gps=summary.gpsPresent===true,exif=summary.hasExif===true;
  const fcRaw=numOrNull(summary.findingCount);
  let findingCount=fcRaw!==null&&fcRaw>=0&&fcRaw===Math.floor(fcRaw)
    ?fcRaw:null;
  let inconsistent=(fcRaw!==null&&findingCount===null)
    ||(findingCount!==null&&findingCount>100000)
    ||typeof containerParsed!=='boolean'
    ||(summary.gpsPresent!==undefined
      &&typeof summary.gpsPresent!=='boolean')
    ||(summary.hasExif!==undefined
      &&typeof summary.hasExif!=='boolean')
    ||listBad(summary.structureWarnings)
    ||listBad(summary.privacyWarnings)
    ||(summary.note!==undefined&&summary.note!==null
      &&(typeof summary.note!=='string'||summary.note.length>500
        ||textBad(summary.note)))
    ||(findings!==null&&!Array.isArray(findings));
  if(Array.isArray(findings)){
    if(findings.length>10000
      ||findings.some(f=>typeof f!=='string'
        ||oneLine(f).length>500||textBad(f)))inconsistent=true;
    const rows=findings.map(f=>typeof f==='string'?f:'');
    const dGps=rows.some(f=>/GPS block: PRESENT/.test(f)),
      dExif=rows.some(f=>/EXIF|eXIf/.test(f)),
      dStruct=rows.filter(f=>/truncat|corrupt|desynchronised|beyond end|invalid|not parseable/i.test(f)).length;
    if(dGps!==gps||dExif!==exif||dStruct!==structure
      ||(findingCount!==null&&findingCount!==rows.length))
      inconsistent=true;
    gps=gps||dGps;exif=exif||dExif;
    structure=Math.max(structure,dStruct);findingCount=rows.length;
  }
  const callerMismatch=(summary.warningCount!==undefined
      &&summary.warningCount!==null
      &&(typeof summary.warningCount!=='number'
        ||summary.warningCount!==structure+privacy))
    ||(summary.cleanParsed!==undefined&&summary.cleanParsed!==null
      &&(typeof summary.cleanParsed!=='boolean'
        ||summary.cleanParsed!==(parsed&&!gps&&!exif&&!structure
          &&!privacy&&!inconsistent)))
    ||(summary.containerParsed!==undefined
      &&summary.containerParsed!==null
      &&(typeof summary.containerParsed!=='boolean'
        ||summary.containerParsed!==parsed))
    ||(summary.structureWarningCount!==undefined
      &&summary.structureWarningCount!==null
      &&summary.structureWarningCount!==structure)
    ||(summary.privacyWarningCount!==undefined
      &&summary.privacyWarningCount!==null
      &&summary.privacyWarningCount!==privacy);
  if(callerMismatch)inconsistent=true;
  const reasons=[];
  if(!parsed)
    reasons.push('This container structure is not parsed in-browser, so embedded metadata cannot be ruled in or out — absence of findings is not proof of absence.');
  if(gps)reasons.push('A GPS block is present (location data embedded; values are never decoded here) — strip metadata before sharing publicly.');
  if(structure)reasons.push(`${structure} structure warning(s): part of the file claims bytes beyond its end or does not parse — the file may be truncated or corrupt.`);
  if(exif&&!gps)reasons.push('EXIF metadata is present (camera/date/artist fields may identify you or your device).');
  if(privacy&&!gps&&!exif)reasons.push(`${privacy} privacy-related segment warning(s) were reported for this file.`);
  if(inconsistent)reasons.push('Summary facts disagreed with the findings list (or a count was impossible); derived finding facts win.');
  if(parsed&&!gps&&!exif&&!structure&&!privacy&&!inconsistent)
    reasons.push('No EXIF, GPS block or structure problem was found in the parsed segments/chunks.');
  let verdict=!parsed?'Warning — container not parsed, metadata unknown'
      :gps?'Warning — GPS location block present'
      :structure?'Warning — file structure problems found'
      :exif?'Warning — EXIF metadata present'
      :privacy?'Warning — privacy-related metadata segments present'
      :inconsistent?'Warning — inconsistent metadata summary'
      :'Ready — no EXIF/GPS found in parsed structure';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${findingCount??0} finding(s) parsed with no EXIF, GPS, structure or privacy warnings.`);
  const copyMismatch=(summary.verdict!==undefined
      &&summary.verdict!==null&&summary.verdict!==verdict)
    ||(summary.reasons!==undefined&&summary.reasons!==null
      &&(!Array.isArray(summary.reasons)
        ||summary.reasons.length!==reasons.length
        ||summary.reasons.some((r,i)=>r!==reasons[i])))
    ||(summary.inconsistentFacts!==undefined
      &&summary.inconsistentFacts!==null
      &&summary.inconsistentFacts!==inconsistent)
    ||(summary.callerMismatch!==undefined
      &&summary.callerMismatch!==null
      &&summary.callerMismatch!==callerMismatch);
  let finalMismatch=callerMismatch;
  if(copyMismatch){inconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies in the summary disagreed with the derived finding facts; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent metadata summary';}
  return {findingCount,hasExif:exif,gpsPresent:gps,
    structureWarningCount:structure,privacyWarningCount:privacy,
    warningCount:structure+privacy,
    cleanParsed:parsed&&!gps&&!exif&&!structure&&!privacy
      &&!inconsistent,
    containerParsed:parsed,inconsistentFacts:inconsistent,
    callerMismatch:finalMismatch,verdict,reasons};
}
export function metadataExports({summary,findings=[],fileName='',
    fileType=null,sizeBytes=null,width=null,height=null,
    containerParsed=true,lastModified=null,generatedAt=null}={}){
  const textBad=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v);
  const cleanText=v=>textBad(v)?'':oneLine(v);
  const allFindings=Array.isArray(findings)?findings:[];
  const rows=allFindings.slice(0,1000)
    .map((f,i)=>({index:i+1,finding:cleanText(f).slice(0,500)}));
  let a=metadataAnalysis(summary,{containerParsed,
    findings:allFindings.map(f=>typeof f==='string'?f:'')});
  const whole=(v,min)=>{const n=numOrNull(v);
    return n!==null&&n>=min?Math.floor(n):null;};
  const size=whole(sizeBytes,0),w=whole(width,1),h=whole(height,1);
  const fractional=[sizeBytes,width,height].some(v=>{
    const n=numOrNull(v);return n!==null&&n!==Math.floor(n);});
  const typeClean=fileType===null||textBad(fileType)
    ?null:oneLine(fileType).toLowerCase();
  const modifiedClean=lastModified===null||textBad(lastModified)
      ||!Number.isFinite(Date.parse(oneLine(lastModified)))
    ?null:oneLine(lastModified);
  const exportBad=fractional||size===0
    ||(fileName!==''&&textBad(fileName))
    ||(generatedAt!==null&&textBad(generatedAt))
    ||(fileType!==null&&textBad(fileType))
    ||(lastModified!==null&&modifiedClean===null)
    ||(size!==null&&size>8589934592)
    ||w>65535||h>65535||(w&&h&&w*h>1_000_000_000)
    ||(!!typeClean&&!typeClean.startsWith('image/'))
    ||(lastModified!==null
      &&!Number.isFinite(Date.parse(oneLine(lastModified))));
  if(exportBad&&a.verdict.startsWith('Ready'))
    a={...a,verdict:'Warning — inconsistent metadata summary',
      inconsistentFacts:true,cleanParsed:false,
      reasons:[...a.reasons.filter(r=>!/^Passed:/.test(r)),
        'Export file facts are fractional, zero-byte, non-image or beyond plausible image bounds (over 8 GiB, 65535 px a side or 1 GP), so the report is downgraded.']};
  else if(exportBad&&!a.inconsistentFacts)
    a={...a,inconsistentFacts:true,cleanParsed:false};
  const cleanList=v=>Array.isArray(v)
    ?[...new Set(v.map(x=>typeof x==='string'
      ?cleanText(x).slice(0,500):'').filter(Boolean))].slice(0,100):[];
  const cleanName=v=>cleanText(v).slice(0,300);
  return reportExports({title:'Finalora I08 — Image Metadata Report',
    tool:'Finalora I08 Image Metadata Inspector',
    fileName:cleanName(fileName),
    generatedAt:cleanName(generatedAt)||null,analysis:a,
    csv:toCsv(rows.map(r=>({...r,gps_present:a.gpsPresent,
      exif_present:a.hasExif,verdict:a.verdict,
      size_bytes:size??'',width:w??'',height:h??'',
      warning_count:a.warningCount,clean_parsed:a.cleanParsed,
      caller_mismatch:a.callerMismatch,
      findings_truncated:Math.max(0,allFindings.length-1000),
      structure_warning_count:a.structureWarningCount,
      privacy_warning_count:a.privacyWarningCount,
      container_parsed:a.containerParsed,
      inconsistent_facts:a.inconsistentFacts})),
      ['index','finding','gps_present','exif_present','verdict',
       'size_bytes','width','height','warning_count','clean_parsed',
       'caller_mismatch','findings_truncated',
       'structure_warning_count','privacy_warning_count',
       'container_parsed','inconsistent_facts']),
    lines:[`Type: ${typeClean||'unknown'} · Size: ${size??'—'} bytes · Dimensions: ${w??'—'}x${h??'—'}${w&&h?` (${round(w*h/1e6,2)} MP)`:''}`,
      `Findings: ${allFindings.length} · EXIF: ${a.hasExif?'present':'not found'} · GPS block: ${a.gpsPresent?'PRESENT':'not found'} · Structure warnings: ${a.structureWarningCount} · Privacy warnings: ${a.privacyWarningCount} · Inconsistent facts: ${a.inconsistentFacts}`],
    mdLines:['','## Findings','',
      ...rows.slice(0,100).map(r=>`- ${mdSafe(r.finding)}`),
      ...(rows.length>100
        ?[`- … (${allFindings.length-100} more finding(s))`]:[])],
    extra:{lastModified:modifiedClean,
      fileType:typeClean,sizeBytes:size,
      width:w,height:h,megapixels:w&&h?round(w*h/1e6,2):null,
      sizeMiB:size===null?null:round(size/1048576,3),
      aspectDecimal:w&&h?round(w/h,4):null,
      orientation:w&&h?(w>h?'Landscape':w<h?'Portrait':'Square'):null,
      exportInconsistentFacts:exportBad,
      bytesPerPixel:w&&h&&size!==null?round(size/(w*h),4):null,
      findings:rows.map(r=>r.finding),
      findingsTruncated:Math.max(0,allFindings.length-1000),
      structureWarnings:cleanList(summary?.structureWarnings),
      privacyWarnings:cleanList(summary?.privacyWarnings)},
    limitations:'Inventory of segments/chunks found in the file bytes of the formats parsed in-browser (PNG/JPEG/WebP/GIF); other containers are reported as not parsed, never as clean. GPS is presence-only — values are never decoded or exported. EXIF descriptive values shown are your own file metadata.'});
}
