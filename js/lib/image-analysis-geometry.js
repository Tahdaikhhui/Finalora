// Image Studio analysis, lazy group (Round 28): I03 resize, I04 crop, I09 clean export, I12 rotate/flip.
// Moved verbatim from analysis-image.js so tools/image.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {finite,round,numOrNull,metricCsv,reportExports} from './analysis-shared.js';

// Round 35 pass 34 (I03): whole-pixel geometry, scale/pixel-delta and
// flags derived only (caller copies that disagree are flagged, never
// believed), single-line warnings/name, passed-reason on Ready/Passed.
// Round 40 pass 39 (I03): an absurd gigapixel source (1e6x1e6
// downscale previously Ready), non-boolean caller flags, string
// scale copies and a malformed/duplicated/over-long warning list
// are inconsistent; discarded-pixel and RGBA facts are derived.
const oneLine35=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 50 pass 49 (I03/I04): string-only, control-free name/stamp;
// forged Passed:/Verdict: caller warnings, non-number geometry,
// fractional crop facts, extreme downscale/aspect downgrade.
const clean50=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().slice(0,300):'';
const clean64=v=>typeof v!=='string'
  ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
    .test(v)?'':v.trim().slice(0,300);
// Round 72 pass 67 (I03): caller verdict/reasons/flag and
// warning-list/max-dimension copies that disagree and an output
// dimension over 16384 (canvas limit, previously Ready under
// 64 MP) downgrade; forged/bidi name/stamp drop whole (SECRET
// previously exported); warning list bounded, true counts.
// Round 64 pass 59 (I03): caller aspect/RGBA/min-dimension/
// warning-count copies that disagree and a 1-pixel output
// dimension downgrade (previously Ready); forged name/stamp
// labels stripped in exports.
// Round 54 pass 53 (I03/I04): caller pixel/retained/margin
// copies, extreme strips, bidi warnings/names downgrade/strip.
export function resizeAnalysis({srcW,srcH,width,height,scalePct=null,
    scaleYPct=null,pixelDeltaPct=null,upscale=false,aspectChanged=false,
    tooLarge=false,warnings=[],sourcePixels:callerSrcPx=null,
    outputPixels:callerOutPx=null,retainedPct:callerRetained=null,
    megapixels:callerMp=null,sourceMegapixels:callerSrcMp=null,
    discardedPixels:callerDiscarded=null,
    addedPixels:callerAdded=null,sourceAspect:callerSrcAspect=null,
    outputAspect:callerOutAspect=null,
    minOutputDimension:callerMinDim=null,
    warningCount:callerWarnCount=null,
    outputRgbaBytes:callerRgbaBytes=null,
    outputRgbaMiB:callerRgbaMiB=null,
    sourceRgbaMiB:callerSrcRgbaMiB=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    absurdSource:callerAbsurd=null,
    extremeDownscale:callerExtremeDown=null,
    extremeAspect:callerExtremeAspect=null,
    tinyOutput:callerTiny=null,forgedWarning:callerForged=null,
    warningsTotal:callerWarnTotal=null,
    warningsShown:callerWarnShown=null,
    warningsTruncatedCount:callerWarnTruncCount=null,
    warningsTruncated:callerWarnTruncated=null,
    maxOutputDimension:callerMaxDim=null}={}){
  const raw=[srcW,srcH,width,height].map((v,i)=>
    finite(v,['srcW','srcH','width','height'][i]));
  const [sw,sh,w,h]=raw.map(Math.floor);
  if(sw<=0||sh<=0||w<=0||h<=0)
    throw new Error('Source and output dimensions must be positive.');
  if(Math.max(sw,sh,w,h)>1_000_000)
    throw new Error('Dimensions are implausibly large.');
  const sx=round(w/sw*100,1),sy=round(h/sh*100,1);
  const delta=round((w*h/(sw*sh)-1)*100,1);
  const up=w>sw||h>sh;
  const aspect=Math.abs(w/sw-h/sh)/Math.max(w/sw,h/sh)>0.01;
  const large=w*h>64*1024*1024;
  const near=(v,derived)=>v===null||v===undefined
    ||(typeof v==='number'&&numOrNull(v)!==null
      &&Math.abs(numOrNull(v)-derived)<=0.05);
  const absurdSource=sw*sh>1_000_000_000;
  const extremeDownscale=w*h/(sw*sh)<0.00001&&!(w===sw&&h===sh);
  const extremeAspect=Math.max(sw,sh)/Math.min(sw,sh)>100
    ||Math.max(w,h)/Math.min(w,h)>100;
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-d)>tol);
  const maxOutputDimension=Math.max(w,h);
  const overCanvasDimension=maxOutputDimension>16384;
  let callerMismatch=dis(callerSrcPx,sw*sh,0)
    ||dis(callerOutPx,w*h,0)
    ||dis(callerRetained,round(w*h/(sw*sh)*100,1))
    ||dis(callerMp,round(w*h/1e6,2),0.06)
    ||dis(callerSrcMp,round(sw*sh/1e6,2),0.06)
    ||dis(callerDiscarded,Math.max(0,sw*sh-w*h),0)
    ||dis(callerAdded,Math.max(0,w*h-sw*sh),0)
    ||dis(callerSrcAspect,round(sw/sh,4),0.00011)
    ||dis(callerOutAspect,round(w/h,4),0.00011)
    ||dis(callerMinDim,Math.min(w,h),0)
    ||dis(callerRgbaBytes,w*h*4,0)
    ||dis(callerRgbaMiB,round(w*h*4/1048576,3),0.0011)
    ||dis(callerSrcRgbaMiB,round(sw*sh*4/1048576,3),0.0011)
    ||dis(callerMaxDim,maxOutputDimension,0)
    ||(callerAbsurd!==null&&callerAbsurd!==absurdSource)
    ||(callerExtremeDown!==null
      &&callerExtremeDown!==extremeDownscale)
    ||(callerExtremeAspect!==null
      &&callerExtremeAspect!==extremeAspect);
  let inconsistent=raw.some((v,i)=>v!==[sw,sh,w,h][i])
    ||[srcW,srcH,width,height].some(v=>typeof v!=='number')
    ||extremeDownscale||extremeAspect||callerMismatch
    ||!near(scalePct,sx)||!near(scaleYPct,sy)
    ||!near(pixelDeltaPct,delta)||absurdSource
    ||[upscale,aspectChanged,tooLarge].some(v=>typeof v!=='boolean')
    ||!!upscale!==up||!!aspectChanged!==aspect||!!tooLarge!==large
    ||overCanvasDimension;
  const warnRaw=Array.isArray(warnings)?warnings:null;
  const forgedWarn=(warnRaw||[]).some(v=>typeof v==='string'
    &&(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^(passed|verdict|failed|ready|warning)\s*:/i
        .test(clean50(v))));
  const warnAll=(warnRaw||[])
    .map(v=>typeof v==='string'?clean50(v).slice(0,300):'')
    .filter(v=>v&&!/^(passed|verdict|failed|ready|warning)\s*:/i
      .test(v));
  const warn=[...new Set(warnAll)].slice(0,10);
  if(warnRaw===null||warnAll.length!==warn.length||forgedWarn
      ||(warnRaw||[]).some(v=>typeof v!=='string'
        ||oneLine35(v).length>300))
    inconsistent=true;
  if(warn.length&&!up&&!aspect&&!large)inconsistent=true;
  const tinyOutput=Math.min(w,h)<2&&!(w===sw&&h===sh);
  if(tinyOutput)inconsistent=true;
  if(callerWarnCount!==null&&callerWarnCount!==undefined
      &&(typeof callerWarnCount!=='number'
        ||callerWarnCount!==warn.length)){
    inconsistent=true;callerMismatch=true;}
  const warningsTotal=warnAll.length,warningsShown=warn.length;
  const warningsTruncatedCount=warningsTotal-warningsShown;
  if(dis(callerWarnTotal,warningsTotal,0)
      ||dis(callerWarnShown,warningsShown,0)
      ||dis(callerWarnTruncCount,warningsTruncatedCount,0)
      ||(callerWarnTruncated!==null
        &&callerWarnTruncated!==(warningsTruncatedCount>0))
      ||(callerTiny!==null&&callerTiny!==tinyOutput)
      ||(callerForged!==null&&callerForged!==forgedWarn)){
    inconsistent=true;callerMismatch=true;}
  const reasons=[`Output ${w}x${h} is ${sx}% of source width and ${sy}% of source height (${round(w*h/1e6,2)} MP).`,
    ...warn];
  if(overCanvasDimension)
    reasons.push(`Output dimension ${maxOutputDimension}px exceeds the 16384px canvas limit many browsers enforce, even under 64 MP — reduce the long side.`);
  if(extremeAspect)
    reasons.push('Source or output is an extreme strip (over 100:1) — check the target size before treating it as a usable image.');
  if(extremeDownscale)
    reasons.push(`Output keeps under 0.001% of the source pixels (${w}x${h} from ${sw}x${sh}) — check the target size before discarding nearly all detail.`);
  if(inconsistent)
    reasons.push('Some supplied resize facts were fractional, non-numeric, forged-looking or contradicted the derived geometry; derived values above replace the caller copies.');
  if(!warn.length){
    if(large)reasons.push('Output exceeds the 64 MP canvas guard and cannot render here — reduce a dimension.');
    if(aspect)reasons.push('Width and height scale by different factors, so the image will stretch.');
    if(up)reasons.push('At least one dimension grows beyond the source; upscaling adds no detail.');
  }
  let verdict=large?'Failed — output exceeds the 64 MP canvas guard'
      :up?'Warning — upscaling adds no detail'
      :aspect?'Warning — aspect ratio changes, image will stretch'
      :inconsistent?'Warning — inconsistent resize facts'
      :w===sw&&h===sh?'Passed — dimensions unchanged'
      :'Ready — aspect-preserving downscale';
  if(verdict.startsWith('Ready')||verdict.startsWith('Passed'))
    reasons.push(w===sw&&h===sh
      ?`Passed: dimensions unchanged at ${w}x${h}; only the format/quality re-encode changes the file.`
      :`Passed: downscale keeps the aspect ratio (${sx}% x ${sy}%); detail above the output size is discarded.`);
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch);
  if(copyMismatch){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived geometry; derived values above replace them.');
    if(verdict.startsWith('Ready')||verdict.startsWith('Passed'))
      verdict='Warning — inconsistent resize facts';}
  return {srcW:sw,srcH:sh,width:w,height:h,scalePct:sx,scaleYPct:sy,
    megapixels:round(w*h/1e6,2),
    sourceMegapixels:round(sw*sh/1e6,2),
    sourcePixels:sw*sh,outputPixels:w*h,
    retainedPct:round(w*h/(sw*sh)*100,1),
    sourceAspect:round(sw/sh,4),outputAspect:round(w/h,4),
    pixelDeltaPct:delta,upscale:up,aspectChanged:aspect,
    tooLarge:large,absurdSource,extremeDownscale,extremeAspect,
    callerMismatch,tinyOutput,overCanvasDimension,
    maxOutputDimension,
    minOutputDimension:Math.min(w,h),
    forgedWarning:forgedWarn,warningCount:warn.length,
    warningsTotal,warningsShown,warningsTruncatedCount,
    warningsTruncated:warningsTruncatedCount>0,
    discardedPixels:Math.max(0,sw*sh-w*h),
    addedPixels:Math.max(0,w*h-sw*sh),
    outputRgbaBytes:w*h*4,outputRgbaMiB:round(w*h*4/1048576,3),
    sourceRgbaMiB:round(sw*sh*4/1048576,3),
    inconsistentFacts:inconsistent,
    verdict,reasons};
}
export function resizeExports(input,{fileName='',generatedAt=null}={}){
  const a=resizeAnalysis(input);
  return reportExports({title:'Finalora I03 — Resize Plan',
    tool:'Finalora I03 Resize',fileName:clean64(fileName),
    generatedAt:clean64(generatedAt)||null,
    analysis:a,
    csv:metricCsv([['src_width',a.srcW],['src_height',a.srcH],
      ['src_megapixels',a.sourceMegapixels],
      ['source_pixels',a.sourcePixels],
      ['width',a.width],['height',a.height],['scale_pct',a.scalePct],
      ['scale_y_pct',a.scaleYPct],['megapixels',a.megapixels],
      ['output_pixels',a.outputPixels],['retained_pct',a.retainedPct],
      ['source_aspect',a.sourceAspect],['output_aspect',a.outputAspect],
      ['pixel_delta_pct',a.pixelDeltaPct],['upscale',a.upscale],
      ['aspect_changed',a.aspectChanged],['too_large',a.tooLarge],
      ['absurd_source',a.absurdSource],
      ['extreme_downscale',a.extremeDownscale],
      ['extreme_aspect',a.extremeAspect],
      ['caller_mismatch',a.callerMismatch],
      ['tiny_output',a.tinyOutput],
      ['min_output_dimension',a.minOutputDimension],
      ['forged_warning',a.forgedWarning],
      ['warning_count',a.warningCount],
      ['warnings_total',a.warningsTotal],
      ['warnings_shown',a.warningsShown],
      ['warnings_truncated_count',a.warningsTruncatedCount],
      ['warnings_truncated',a.warningsTruncated],
      ['max_output_dimension',a.maxOutputDimension],
      ['over_canvas_dimension',a.overCanvasDimension],
      ['discarded_pixels',a.discardedPixels],
      ['added_pixels',a.addedPixels],
      ['output_rgba_bytes',a.outputRgbaBytes],
      ['output_rgba_mib',a.outputRgbaMiB],
      ['source_rgba_mib',a.sourceRgbaMiB],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Source: ${a.srcW}x${a.srcH} (${a.sourceMegapixels} MP, ${a.sourceRgbaMiB} MiB RGBA)`,
      `Output: ${a.width}x${a.height} (${a.megapixels} MP, ${a.retainedPct}% of source pixels, ${a.outputRgbaMiB} MiB RGBA)`],
    limitations:'Geometry plan only — output file size depends on format, quality and image content and is known only after encoding.'});
}

// Round 32 pass 31: whole-pixel source, format normalised,
// non-finite rectangle fields flagged (not silently zeroed into a
// Ready), margins/pixel counts derived from the clamped rectangle.
// Round 58 pass 57 (I04): caller left/top margin, removed-pixel,
// kept-share, centre, edge and orientation copies that disagree
// and an extreme-strip source downgrade (previously Ready);
// kept-share verdict thresholds use the unrounded share (24.96%
// previously rounded to 25.0% and passed); forged name/stamp
// labels stripped in exports.
// Round 69 pass 64 (I04): caller source-megapixel/RGBA/min-max-
// dimension/diagonal/requested-rectangle/flag copies that
// disagree downgrade (previously Ready); forged/bidi name/stamp
// dropped whole in exports (payload never exported).
export function cropAnalysis({imgW,imgH,x=0,y=0,width,height,
    format='image/png',keptPct:callerKept=null,
    removedPct:callerRemoved=null,cropPixels:callerCropPx=null,
    sourcePixels:callerSrcPx=null,rightMargin:callerRight=null,
    bottomMargin:callerBottom=null,clamped:callerClamped=null,
    aspect:callerAspect=null,megapixels:callerMp=null,
    leftMargin:callerLeft=null,topMargin:callerTop=null,
    removedPixels:callerRemovedPx=null,
    widthKeptPct:callerWK=null,heightKeptPct:callerHK=null,
    centreXPct:callerCX=null,centreYPct:callerCY=null,
    edgesTouched:callerEdges=null,orientation:callerOrient=null,
    fullFrame:callerFull=null,touchesEdge:callerTouch=null,
    ...caller}={}){
  const iw=Math.floor(finite(imgW,'imgW')),
    ih=Math.floor(finite(imgH,'imgH'));
  if(iw<1||ih<1)throw new Error('imgW and imgH must be positive.');
  // Round 38 pass 37: absurd source dimensions are refused like
  // I12 (1e9x1e9 previously passed Ready), and a crop over the
  // 64 MP canvas guard fails instead of passing.
  if(iw>1_000_000||ih>1_000_000)
    throw new Error('imgW and imgH are implausibly large.');
  const formatBad=typeof format!=='string';
  format=String(format??'').replace(/[\r\n]+/g,' ').trim().toLowerCase();
  if(!['image/png','image/jpeg','image/webp'].includes(format))
    throw new Error('format must be PNG, JPEG or WebP.');
  // Round 43 pass 42 (I04): non-number source/rectangle facts
  // (string/boolean geometry previously Ready) and a >256 MP
  // source are inconsistent facts downgrading Ready; RGBA and
  // source-megapixel facts are derived.
  const badField=v=>v!==undefined&&v!==null&&v!==''
    &&(typeof v!=='number'||!Number.isFinite(Number(v)));
  const invalidRequest=badField(x)||badField(y)
    ||badField(width)||badField(height);
  const fractional=[imgW,imgH,x,y,width,height].some(v=>
    typeof v==='number'&&Number.isFinite(v)&&v!==Math.floor(v));
  let inconsistent=typeof imgW!=='number'
    ||typeof imgH!=='number'||invalidRequest||fractional
    ||formatBad||iw*ih>256_000_000;
  const rx=Math.floor(Number(x)||0),ry=Math.floor(Number(y)||0);
  const cx=Math.min(Math.max(0,rx),iw-1),cy=Math.min(Math.max(0,ry),ih-1);
  const rw=Math.floor(Number(width)||iw-cx),rh=Math.floor(Number(height)||ih-cy);
  const cw=Math.min(Math.max(1,rw),iw-cx),ch=Math.min(Math.max(1,rh),ih-cy);
  const clamped=cx!==rx||cy!==ry||cw!==rw||ch!==rh;
  const keptTrue=cw*ch/(iw*ih)*100,keptPct=round(keptTrue,1);
  const sourceExtremeStrip=Math.max(iw,ih)/Math.min(iw,ih)>100;
  const right=iw-cx-cw,bottom=ih-cy-ch;
  const tooLarge=cw*ch>64*1024*1024;
  const extremeAspect=Math.max(cw,ch)/Math.min(cw,ch)>100;
  const tinyCrop=Math.min(cw,ch)<16;
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-d)>tol);
  const disB=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const orient=cw>ch?'Landscape':cw<ch?'Portrait':'Square';
  const callerMismatch=dis(callerKept,keptPct)
    ||dis(callerRemoved,round(100-keptPct,1))
    ||dis(callerCropPx,cw*ch,0)||dis(callerSrcPx,iw*ih,0)
    ||dis(callerRight,right,0)||dis(callerBottom,bottom,0)
    ||dis(callerLeft,cx,0)||dis(callerTop,cy,0)
    ||dis(callerRemovedPx,iw*ih-cw*ch,0)
    ||dis(callerWK,round(cw/iw*100,1))
    ||dis(callerHK,round(ch/ih*100,1))
    ||dis(callerCX,round((cx+cw/2)/iw*100,1))
    ||dis(callerCY,round((cy+ch/2)/ih*100,1))
    ||dis(callerEdges,(cx===0)+(cy===0)+(right===0)+(bottom===0),0)
    ||dis(callerAspect,round(cw/ch,3),0.011)
    ||dis(callerMp,round(cw*ch/1e6,2),0.06)
    ||(callerOrient!==null&&callerOrient!==undefined
      &&callerOrient!==orient)
    ||disB(callerFull,cx===0&&cy===0&&cw===iw&&ch===ih)
    ||disB(callerTouch,cx===0||cy===0||right===0||bottom===0)
    ||disB(callerClamped,clamped)
    ||dis(caller.sourceMegapixels,round(iw*ih/1e6,2),0.06)
    ||dis(caller.cropRgbaMiB,round(cw*ch*4/1048576,2),0.06)
    ||dis(caller.sourceRgbaMiB,round(iw*ih*4/1048576,1),0.11)
    ||dis(caller.minCropDimension,Math.min(cw,ch),0)
    ||dis(caller.maxCropDimension,Math.max(cw,ch),0)
    ||dis(caller.diagonalPx,round(Math.hypot(cw,ch),1))
    ||dis(caller.sourceDiagonalPx,round(Math.hypot(iw,ih),1))
    ||dis(caller.requestedX,rx,0)||dis(caller.requestedY,ry,0)
    ||dis(caller.requestedWidth,rw,0)
    ||dis(caller.requestedHeight,rh,0)
    ||disB(caller.invalidRequest,invalidRequest)
    ||disB(caller.fractionalFacts,fractional)
    ||disB(caller.extremeAspect,extremeAspect)
    ||disB(caller.sourceExtremeStrip,sourceExtremeStrip)
    ||disB(caller.tinyCrop,tinyCrop)
    ||disB(caller.tooLarge,tooLarge)
    ||'verdict' in caller||'reasons' in caller
    ||'inconsistentFacts' in caller||'callerMismatch' in caller;
  if(callerMismatch||tinyCrop||sourceExtremeStrip)inconsistent=true;
  const verdict=tooLarge?'Failed — crop exceeds the canvas guard'
      :keptTrue<5?'Warning — crop keeps under 5% of the pixels'
      :clamped?'Warning — crop rectangle was clamped to the image'
      :invalidRequest?'Warning — part of the requested rectangle was not a finite number'
      :extremeAspect?'Warning — crop is an extreme strip (over 100:1)'
      :tinyCrop?'Warning — crop is under 16 px on a side'
      :inconsistent?'Warning — inconsistent crop facts'
      :keptTrue<25?'Warning — crop keeps under a quarter of the pixels'
      :'Ready — crop rectangle is inside the image';
  const reasons=[`Crop is ${cw}x${ch} at (${cx}, ${cy}) from ${iw}x${ih}, keeping ${keptPct}% of the pixels (${round(cw/ch,3)}:1).`];
  if(clamped)reasons.push('The requested rectangle was clamped to stay inside the image; the exported rectangle is the clamped one above.');
  if(invalidRequest)reasons.push('Part of the requested rectangle was not a finite number and fell back to the default edge/size; the exported rectangle is the one above.');
  if(tinyCrop)reasons.push(`Crop is only ${cw}x${ch} — under 16 px on a side, too small for most uses.`);
  if(extremeAspect)reasons.push(`Crop aspect is over 100:1 (${cw}x${ch}) — a strip this extreme is usually a rectangle mistake, not a usable crop.`);
  if(inconsistent&&!invalidRequest)reasons.push('Some crop facts are inconsistent (non-number or fractional dimensions/format, or a source over 256 MP); geometry above is derived from the whole-pixel clamped rectangle.');
  if(tooLarge)reasons.push('Crop exceeds the 64 MP canvas guard and cannot render here — crop a smaller rectangle or resize first (I03).');
  if(keptTrue<5)reasons.push('Under 5% of the pixels are kept; check the rectangle before exporting.');
  else if(keptTrue<25)reasons.push('Under a quarter of the pixels are kept, so the crop is much smaller than the source for later resizing or print.');
  if(format==='image/jpeg')reasons.push('JPEG export composites any transparency onto white; whether this image has transparency is not measured here.');
  reasons.push('Cropping re-encodes pixels only; embedded metadata is not copied.');
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: the whole ${cw}x${ch} rectangle lies inside the ${iw}x${ih} source with no clamping (margins left ${cx}, top ${cy}, right ${right}, bottom ${bottom}).`);
  return {imgW:iw,imgH:ih,x:cx,y:cy,width:cw,height:ch,format,clamped,
    invalidRequest,requestedX:rx,requestedY:ry,
    requestedWidth:rw,requestedHeight:rh,
    rightMargin:right,bottomMargin:bottom,tooLarge,
    fractionalFacts:fractional,extremeAspect,sourceExtremeStrip,
    tinyCrop,callerMismatch,leftMargin:cx,topMargin:cy,
    minCropDimension:Math.min(cw,ch),
    maxCropDimension:Math.max(cw,ch),
    diagonalPx:round(Math.hypot(cw,ch),1),
    sourceDiagonalPx:round(Math.hypot(iw,ih),1),
    centreXPct:round((cx+cw/2)/iw*100,1),
    centreYPct:round((cy+ch/2)/ih*100,1),
    edgesTouched:(cx===0)+(cy===0)+(right===0)+(bottom===0),
    touchesEdge:cx===0||cy===0||right===0||bottom===0,
    fullFrame:cx===0&&cy===0&&cw===iw&&ch===ih,
    sourcePixels:iw*ih,cropPixels:cw*ch,removedPixels:iw*ih-cw*ch,
    keptPct,removedPct:round(100-keptPct,1),
    widthKeptPct:round(cw/iw*100,1),heightKeptPct:round(ch/ih*100,1),
    orientation:orient,
    inconsistentFacts:inconsistent,
    sourceMegapixels:round(iw*ih/1e6,2),
    cropRgbaMiB:round(cw*ch*4/1048576,2),
    sourceRgbaMiB:round(iw*ih*4/1048576,1),
    megapixels:round(cw*ch/1e6,2),aspect:round(cw/ch,3),
    verdict,reasons};
}
export function cropExports(input,{fileName='',generatedAt=null}={}){
  const a=cropAnalysis(input);
  const clean=v=>{const t=clean50(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  return reportExports({title:'Finalora I04 — Precision Crop',
    tool:'Finalora I04 Precision Cropper',fileName:clean(fileName),
    generatedAt:clean(generatedAt).slice(0,80)||null,analysis:a,
    csv:metricCsv([['source_width',a.imgW],['source_height',a.imgH],
      ['source_pixels',a.sourcePixels],
      ['crop_x',a.x],['crop_y',a.y],['crop_width',a.width],
      ['crop_height',a.height],['crop_pixels',a.cropPixels],
      ['removed_pixels',a.removedPixels],
      ['left_margin',a.leftMargin],['top_margin',a.topMargin],
      ['right_margin',a.rightMargin],['bottom_margin',a.bottomMargin],
      ['source_extreme_strip',a.sourceExtremeStrip],
      ['centre_x_pct',a.centreXPct],['centre_y_pct',a.centreYPct],
      ['edges_touched',a.edgesTouched],['too_large',a.tooLarge],
      ['fractional_facts',a.fractionalFacts],
      ['extreme_aspect',a.extremeAspect],
      ['min_crop_dimension',a.minCropDimension],
      ['touches_edge',a.touchesEdge],['full_frame',a.fullFrame],
      ['orientation',a.orientation],['aspect',a.aspect],
      ['kept_pct',a.keptPct],['width_kept_pct',a.widthKeptPct],
      ['height_kept_pct',a.heightKeptPct],
      ['removed_pct',a.removedPct],['clamped',a.clamped],
      ['source_megapixels',a.sourceMegapixels],
      ['crop_rgba_mib',a.cropRgbaMiB],
      ['source_rgba_mib',a.sourceRgbaMiB],
      ['inconsistent_facts',a.inconsistentFacts],
      ['invalid_request',a.invalidRequest],
      ['caller_mismatch',a.callerMismatch],
      ['tiny_crop',a.tinyCrop],['megapixels',a.megapixels],
      ['requested_x',a.requestedX],['requested_y',a.requestedY],
      ['requested_width',a.requestedWidth],
      ['requested_height',a.requestedHeight],
      ['max_crop_dimension',a.maxCropDimension],
      ['diagonal_px',a.diagonalPx],
      ['source_diagonal_px',a.sourceDiagonalPx],
      ['format',a.format],['verdict',a.verdict]]),
    lines:[`Crop: ${a.width}x${a.height} at (${a.x}, ${a.y}) from ${a.imgW}x${a.imgH} (${a.orientation}, aspect ${a.aspect}:1)`,
      `Keeps ${a.keptPct}% of pixels (${a.cropPixels} of ${a.sourcePixels}); margins L${a.x} T${a.y} R${a.rightMargin} B${a.bottomMargin}; format ${a.format}`],
    limitations:'Rectangle geometry only. The crop is re-encoded in this browser, so JPEG/WebP output is lossy and metadata is not copied; subject placement inside the rectangle is a human judgement.'});
}
// Round 35 pass 34 (I09): whole-pixel geometry, case-normalised
// format, quality/source-bytes range-checked and flagged, output
// canvas guard derived, single-line name, passed-reason on Ready.
// Round 41 pass 40: absurd source size / bytes-per-pixel (1e15
// bytes for 100x100 previously Ready) and a PNG quality value
// (ignored by PNG) are inconsistent; RGBA/output facts derived.
// Round 46 pass 45 (I09): non-number dimensions/scale/quality/
// bytes and non-string format/background (arrays previously
// coerced to a Ready plan), fractional scale, a >256 MP source
// (decode RGBA unreported) and an effective output scale far
// from the requested scale (10x10 at 5% silently becoming 1x1,
// i.e. 10%) are inconsistent; source RGBA/effective scale
// derived; name/stamp string-only single-line in exports.
// Round 64 pass 59 (I09): caller megapixel/delta/bytes-per-pixel/
// MiB/RGBA/effective-scale/aspect/orientation/flag copies that
// disagree, a custom background on a transparency-preserving
// format, missing lossy quality and a 1x1 source downgrade
// (previously Ready); forged name/stamp labels stripped.
// Round 53 pass 52 (I09): an extreme strip frame (over 100:1, as
// I04), source bytes too small for the claimed pixels (as I01)
// and caller output/source pixel copies that disagree downgrade
// (previously Ready); bidi name/stamp stripped; strip/orientation
// facts derived.
export function cleanExportAnalysis({width,height,scalePct=100,
    format='image/png',background='#ffffff',qualityPct=null,
    sourceBytes=null,outputWidth:callerOutW=null,
    outputHeight:callerOutH=null,outputPixels:callerOutPx=null,
    sourcePixels:callerSrcPx=null,
    sourceMegapixels:callerSrcMp=null,
    outputMegapixels:callerOutMp=null,
    pixelDeltaPct:callerDelta=null,
    sourceBytesPerPixel:callerBpp=null,sourceMiB:callerSrcMiB=null,
    sourceRgbaMiB:callerSrcRgba=null,
    outputRgbaMiB:callerOutRgba=null,
    effectiveScalePct:callerEffScale=null,
    aspectDecimal:callerAspect=null,stripAspect:callerStrip=null,
    orientation:callerOrientation=null,
    preservesTransparency:callerPreserves=null,
    upscale:callerUpscale=null,tooLarge:callerTooLarge=null,
    qualityIgnored:callerQualityIgnored=null}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height'),
    pct=finite(scalePct,'scalePct');
  const w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(w<1||h<1)throw new Error('width and height must be positive.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('width and height are implausibly large.');
  if(pct<5||pct>200)throw new Error('scalePct must be between 5 and 200.');
  const typeBad=typeof width!=='number'||typeof height!=='number'
    ||typeof scalePct!=='number'||typeof format!=='string'
    ||typeof background!=='string'
    ||(qualityPct!==null&&qualityPct!==undefined
      &&typeof qualityPct!=='number')
    ||[sourceBytes,callerOutW,callerOutH,callerOutPx,callerSrcPx,
      callerSrcMp,callerOutMp,callerDelta,callerBpp,callerSrcMiB,
      callerSrcRgba,callerOutRgba,callerEffScale,callerAspect,
      callerStrip]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number')
    ||[callerOrientation].some(v=>v!==null&&v!==undefined
      &&typeof v!=='string')
    ||[callerPreserves,callerUpscale,callerTooLarge,
      callerQualityIgnored].some(v=>v!==null&&v!==undefined
      &&typeof v!=='boolean');
  format=oneLine35(format).toLowerCase();
  if(!['image/png','image/jpeg','image/webp'].includes(format))
    throw new Error('format must be PNG, JPEG or WebP.');
  if(!/^#[0-9a-f]{6}$/i.test(String(background)))
    throw new Error('background must be a #rrggbb colour.');
  let inconsistent=typeBad||wRaw!==w||hRaw!==h
    ||pct!==Math.round(pct)||w*h>268435456;
  let q=numOrNull(qualityPct);
  if(q!==null&&(q<1||q>100||q!==Math.floor(q))){
    inconsistent=true;q=Math.min(100,Math.max(1,Math.floor(q)));}
  let bytes=numOrNull(sourceBytes);
  if(bytes!==null&&(bytes<=0||bytes!==Math.floor(bytes))){
    inconsistent=true;bytes=bytes>0?Math.floor(bytes):null;}
  if(bytes!==null&&(bytes>2147483648||bytes/(w*h)>64))
    inconsistent=true;
  if(format==='image/png'&&q!==null)inconsistent=true;
  const jpeg=format==='image/jpeg';
  const outW=Math.max(1,Math.round(w*pct/100)),
    outH=Math.max(1,Math.round(h*pct/100));
  const tooLarge=outW*outH>64*1024*1024;
  const effectiveScalePct=round(outW/w*100,2);
  if(Math.abs(effectiveScalePct-pct)>1)inconsistent=true;
  const extremeAspect=Math.max(w,h)/Math.min(w,h)>100;
  const tinyForPixels=bytes!==null&&w*h>=100000
    &&bytes<w*h/2000;
  const callerMismatch=(numOrNull(callerOutW)!==null
      &&numOrNull(callerOutW)!==outW)
    ||(numOrNull(callerOutH)!==null&&numOrNull(callerOutH)!==outH)
    ||(numOrNull(callerOutPx)!==null
      &&numOrNull(callerOutPx)!==outW*outH)
    ||(numOrNull(callerSrcPx)!==null
      &&numOrNull(callerSrcPx)!==w*h);
  const dis9=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const orientation9=w>h?'landscape':w<h?'portrait':'square';
  const callerMismatch9=callerMismatch
    ||dis9(callerSrcMp,round(w*h/1e6,2),0.006)
    ||dis9(callerOutMp,round(outW*outH/1e6,2),0.006)
    ||dis9(callerDelta,round((outW*outH/(w*h)-1)*100,1),0.11)
    ||dis9(callerBpp,bytes!==null?round(bytes/(w*h),4):null,0.00011)
    ||dis9(callerSrcMiB,bytes===null?null:round(bytes/1048576,3),0.0011)
    ||dis9(callerSrcRgba,round(w*h*4/1048576,3),0.0011)
    ||dis9(callerOutRgba,round(outW*outH*4/1048576,3),0.0011)
    ||dis9(callerEffScale,effectiveScalePct,0.011)
    ||dis9(callerAspect,round(w/h,4),0.00011)
    ||dis9(callerStrip,round(Math.max(w,h)/Math.min(w,h),2),0.011)
    ||(callerOrientation!==null&&callerOrientation!==undefined
      &&callerOrientation!==orientation9)
    ||(callerPreserves!==null&&callerPreserves!==undefined
      &&callerPreserves!==!jpeg)
    ||(callerUpscale!==null&&callerUpscale!==undefined
      &&callerUpscale!==pct>100)
    ||(callerTooLarge!==null&&callerTooLarge!==undefined
      &&callerTooLarge!==tooLarge)
    ||(callerQualityIgnored!==null
      &&callerQualityIgnored!==undefined
      &&callerQualityIgnored!==(format==='image/png'&&q!==null));
  const backgroundIgnored=!jpeg
    &&String(background).toLowerCase()!=='#ffffff';
  const qualityMissing=format!=='image/png'&&q===null;
  const tinySource=w*h<4;
  if(extremeAspect||tinyForPixels||callerMismatch9
      ||backgroundIgnored||qualityMissing||tinySource)
    inconsistent=true;
  const reasons=[`Pixels are re-encoded into a fresh ${outW}x${outH} ${format} file at ${pct}% scale; EXIF (incl. GPS), XMP, comments and the embedded colour profile are not copied.`];
  if(inconsistent)
    reasons.push('Some supplied facts were fractional or out of range (dimensions, quality or source size); whole in-range values above replace the caller copies.');
  if(tooLarge)
    reasons.push('Output exceeds the 64 MP canvas guard and cannot render here — reduce the scale.');
  if(pct>100)reasons.push('Scale above 100% upscales the pixels and cannot invent detail; it also makes the file larger for no quality gain.');
  if(jpeg)reasons.push(`JPEG composites transparency onto ${String(background).toLowerCase()}; whether this image has transparency is not measured here.`);
  else reasons.push('Transparency is preserved; no background is applied.');
  if(format!=='image/png'&&q!==null&&q<70)
    reasons.push(`Quality ${q}% is low; visible artefacts are likely on detailed areas.`);
  if(format==='image/png')reasons.push('PNG is lossless but often much larger than JPEG/WebP for photographs.');
  reasons.push('Dropping the colour profile can shift colours slightly in colour-managed viewers.');
  const verdict=tooLarge?'Failed — output exceeds the 64 MP canvas guard'
      :pct>100?'Warning — clean export upscales the image'
      :format!=='image/png'&&q!==null&&q<70?'Warning — low export quality'
      :inconsistent?'Warning — inconsistent clean-export facts'
      :jpeg?'Ready — metadata dropped, transparency composited'
      :'Ready — metadata dropped, transparency preserved';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${w}x${h} re-encodes to ${outW}x${outH} ${format} with no metadata copied and no upscale.`);
  return {width:w,height:h,scalePct:pct,format,qualityPct:q,
    background:jpeg?String(background).toLowerCase():null,
    outputWidth:outW,outputHeight:outH,preservesTransparency:!jpeg,
    dropped:['EXIF (incl. GPS)','XMP','comments','embedded colour profile'],
    sourceBytes:bytes,upscale:pct>100,tooLarge,
    sourcePixels:w*h,outputPixels:outW*outH,
    sourceMegapixels:round(w*h/1e6,2),
    outputMegapixels:round(outW*outH/1e6,2),
    pixelDeltaPct:round((outW*outH/(w*h)-1)*100,1),
    sourceBytesPerPixel:bytes!==null?round(bytes/(w*h),4):null,
    sourceMiB:bytes===null?null:round(bytes/1048576,3),
    sourceRgbaMiB:round(w*h*4/1048576,3),effectiveScalePct,
    outputRgbaMiB:round(outW*outH*4/1048576,3),
    aspectDecimal:round(w/h,4),
    qualityIgnored:format==='image/png'&&q!==null,
    extremeAspect,tinyForPixels,callerMismatch:callerMismatch9,
    backgroundIgnored,qualityMissing,tinySource,
    stripAspect:round(Math.max(w,h)/Math.min(w,h),2),
    orientation:w>h?'landscape':w<h?'portrait':'square',
    inconsistentFacts:inconsistent,verdict,reasons};
}
export function cleanExportExports(input,{fileName='',generatedAt=null}={}){
  const a=cleanExportAnalysis(input);
  const clean=v=>typeof v==='string'
    ?oneLine35(v)
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim().replace(/^-?\s*(passed|verdict|failed|ready|warning)\s*:\s*/i,'')
      .slice(0,300):'';
  return reportExports({title:'Finalora I09 — Metadata Remover',
    tool:'Finalora I09 Metadata Remover',fileName:clean(fileName),
    generatedAt:clean(generatedAt)||null,
    analysis:a,
    csv:metricCsv([['source_width',a.width],['source_height',a.height],
      ['source_pixels',a.sourcePixels],
      ['source_megapixels',a.sourceMegapixels],
      ['source_bytes',a.sourceBytes],
      ['source_bytes_per_pixel',a.sourceBytesPerPixel],
      ['scale_pct',a.scalePct],
      ['output_width',a.outputWidth],['output_height',a.outputHeight],
      ['output_pixels',a.outputPixels],
      ['output_megapixels',a.outputMegapixels],
      ['pixel_delta_pct',a.pixelDeltaPct],['upscale',a.upscale],
      ['too_large',a.tooLarge],['format',a.format],
      ['quality_pct',a.qualityPct],['background',a.background],
      ['preserves_transparency',a.preservesTransparency],
      ['source_mib',a.sourceMiB],['output_rgba_mib',a.outputRgbaMiB],
      ['source_rgba_mib',a.sourceRgbaMiB],
      ['effective_scale_pct',a.effectiveScalePct],
      ['aspect_decimal',a.aspectDecimal],
      ['quality_ignored',a.qualityIgnored],
      ['extreme_aspect',a.extremeAspect],
      ['tiny_for_pixels',a.tinyForPixels],
      ['caller_mismatch',a.callerMismatch],
      ['background_ignored',a.backgroundIgnored],
      ['quality_missing',a.qualityMissing],
      ['tiny_source',a.tinySource],
      ['strip_aspect',a.stripAspect],['orientation',a.orientation],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Output: ${a.outputWidth}x${a.outputHeight} ${a.format} at ${a.scalePct}% (${a.outputMegapixels} MP)`,
      `Not copied: ${a.dropped.join(', ')}`],
    limitations:'Plan only; the output file size is known only after encoding. Metadata is dropped by re-encoding pixels, not by editing the original file, and this plan does not inspect what metadata the source actually contains (I08 does).'});
}

// Round 48 pass 47 (I12): an extreme strip frame (aspect over
// 1000:1, e.g. 1x1000000 previously Ready), a caller output
// size that disagrees with the derived bounds, and control-
// char/non-string name/stamp downgrade; diagonal/perimeter
// derived. A Passed: reason stays only on the Ready verdict.
// Round 44 pass 43: non-number dimensions/angle (string/boolean
// facts previously Ready) are invalid; a right-angle JPEG/WebP
// re-encode is lossy, never "lossless"; RGBA sizes derived.
// Round 33 pass 32: I12 was the thinnest image tool; fractional
// dimensions passed as whole pixels, a case/whitespace format threw,
// absurd dimensions/angles minted Infinity/NaN geometry, and no
// passed-reason or mirror/swap facts were derived. Whole-pixel
// normalisation is flagged and downgrades Ready; format is
// case-normalised like I04.
// Round 53 pass 52 (I12): caller source/output pixel, corner and
// mirror/swap copies that disagree with the derived transform
// downgrade (previously Ready); bidi name/stamp stripped and the
// derived output perimeter joins the CSV.
// Round 66 pass 61 (I12): caller megapixel/flag/RGBA/aspect/
// diagonal copies, a 1-pixel source and bidi/control format
// downgrade (previously Ready/threw); forged name/stamp dropped.
export function rotateAnalysis({width,height,degrees=0,flipH=false,
    flipV=false,format='image/png',outputWidth:callerOutW=null,
    outputHeight:callerOutH=null,sourcePixels:callerSrcPx=null,
    outputPixels:callerOutPx=null,cornerPct:callerCorner=null,
    mirrored:callerMirrored=null,
    dimensionsSwapped:callerSwapped=null,...caller}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height'),
    raw=finite(degrees,'degrees');
  const w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(w<=0||h<=0)throw new Error('width and height must be positive.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('width and height are implausibly large.');
  const formatBad=typeof format!=='string'
    ||/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
      .test(format);
  format=String(format??'')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().toLowerCase();
  if(!['image/png','image/jpeg','image/webp'].includes(format))
    throw new Error('format must be image/png, image/jpeg or image/webp.');
  const fractional=wRaw!==w||hRaw!==h;
  const angleImprecise=Math.abs(raw)>=1e12;
  // Round 38 pass 37: a non-boolean flip ('no' previously mirrored
  // the image) is an invalid request, not a truthy flip.
  const flipBad=(flipH!==true&&flipH!==false)
    ||(flipV!==true&&flipV!==false);
  let invalidRequest=fractional||angleImprecise||flipBad
    ||[width,height,degrees].some(v=>typeof v!=='number')
    ||formatBad||w<2||h<2||Math.max(w,h)/Math.min(w,h)>1000;
  flipH=flipH===true;flipV=flipV===true;
  const deg=((raw%360)+360)%360,rad=deg*Math.PI/180;
  const cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad));
  const snap=v=>Math.abs(v-Math.round(v))<1e-9?Math.round(v):Math.ceil(v);
  const outW=snap(w*cos+h*sin),outH=snap(w*sin+h*cos);
  const rightAngle=deg%90===0,tooLarge=outW*outH>64*1024*1024;
  const cornerPct=round((1-(w*h)/(outW*outH))*100,1);
  if((numOrNull(callerOutW)!==null&&numOrNull(callerOutW)!==outW)
    ||(numOrNull(callerOutH)!==null&&numOrNull(callerOutH)!==outH)
    ||[callerOutW,callerOutH].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number'))invalidRequest=true;
  const callerOutputDisagrees=
    (numOrNull(callerOutW)!==null&&numOrNull(callerOutW)!==outW)
    ||(numOrNull(callerOutH)!==null&&numOrNull(callerOutH)!==outH);
  const mirrored=flipH!==flipV;
  const lossyReencode=format!=='image/png';
  const dimensionsSwapped=rightAngle&&deg%180!==0;
  const callerMismatch=(numOrNull(callerSrcPx)!==null
      &&numOrNull(callerSrcPx)!==w*h)
    ||(numOrNull(callerOutPx)!==null
      &&numOrNull(callerOutPx)!==outW*outH)
    ||(numOrNull(callerCorner)!==null
      &&Math.abs(numOrNull(callerCorner)-cornerPct)>0.1)
    ||(callerMirrored!==null&&callerMirrored!==undefined
      &&callerMirrored!==mirrored)
    ||(callerSwapped!==null&&callerSwapped!==undefined
      &&callerSwapped!==dimensionsSwapped)
    ||[callerSrcPx,callerOutPx,callerCorner].some(v=>v!==null
      &&v!==undefined&&typeof v!=='number');
  const callerMismatch61=['verdict','reasons','inconsistentFacts',
      'invalidRequest','callerMismatch','callerOutputDisagrees']
      .some(k=>k in caller)
    ||[['sourceMegapixels',round(w*h/1e6,2)],
      ['outputMegapixels',round(outW*outH/1e6,2)],
      ['pixelDeltaPct',round((outW*outH/(w*h)-1)*100,1)],
      ['sourceRgbaMiB',round(w*h*4/1048576,2)],
      ['outputRgbaMiB',round(outW*outH*4/1048576,2)],
      ['aspectIn',round(w/h,4)],['aspectOut',round(outW/outH,4)],
      ['effectiveDegrees',round((deg+(flipH&&flipV?180:0))%360,2)],
      ['fullTurns',Math.floor(Math.abs(raw)/360)],
      ['sourceDiagonalPx',round(Math.hypot(w,h),1)],
      ['outputDiagonalPx',round(Math.hypot(outW,outH),1)],
      ['outputPerimeterPx',2*(outW+outH)],
      ['stripAspect',round(Math.max(w,h)/Math.min(w,h),2)]]
      .some(([k,d])=>caller[k]!==undefined
        &&(typeof caller[k]!=='number'
          ||Math.abs(caller[k]-d)>0.011))
    ||[['rightAngle',rightAngle],['transparentCorners',!rightAngle],
      ['tooLarge',tooLarge],['lossyReencode',lossyReencode],
      ['identityTransform',deg===0&&!flipH&&!flipV],
      ['orientationChanged',
        (w>h)!==(outW>outH)&&(w!==h)&&(outW!==outH)]]
      .some(([k,d])=>caller[k]!==undefined&&caller[k]!==d);
  if(callerMismatch||callerMismatch61)invalidRequest=true;
  const reasons=[`Normalised angle is ${round(deg,2)} degrees${flipH?', flipped horizontally':''}${flipV?', flipped vertically':''}; output bounds are ${outW}x${outH}.`];
  if(fractional)reasons.push(`Source dimensions ${wRaw}x${hRaw} are not whole pixels; the plan uses ${w}x${h}, so bounds may differ from the decoded image.`);
  if(angleImprecise)reasons.push('The requested angle is so large that its fractional turn cannot be represented exactly; the normalised angle is approximate.');
  if(flipBad)reasons.push('A flip flag was not a boolean and was treated as no flip; the transform above is the one planned.');
  if(invalidRequest&&!fractional&&!angleImprecise&&!flipBad)reasons.push('Some transform facts were not numbers/a format string; whole derived values above replace the caller copies.');
  if(rightAngle&&lossyReencode)reasons.push(`${format==='image/jpeg'?'JPEG':'WebP'} re-encoding is lossy even at a right angle — geometry is exact, pixel values are re-quantised. Choose PNG for a lossless transform.`);
  if(rightAngle)reasons.push('Right-angle rotation: no transparent corners and no resampling blur from the rotation itself.');
  else reasons.push(`Non-right angle adds transparent corners (${cornerPct}% of the output area)${format==='image/jpeg'?', which JPEG export fills white':''}, and the rotated pixels are resampled.`);
  if(flipH&&flipV)reasons.push('Flipping both ways equals a 180-degree rotation of the content.');
  else if(mirrored)reasons.push('Exactly one flip mirrors the content (text in the image will read backwards).');
  if(tooLarge)reasons.push('Output exceeds the 64 MP canvas guard and cannot render here.');
  if(Math.max(w,h)/Math.min(w,h)>1000)
    reasons.push(`Source aspect ${round(Math.max(w,h)/Math.min(w,h),1)}:1 is an extreme strip, not a plausible decoded image frame.`);
  if(callerOutputDisagrees)
    reasons.push('Caller output dimensions disagreed with the derived bounds; derived bounds above replace them.');
  const verdict=tooLarge?'Failed — output exceeds the canvas guard'
    :!rightAngle?'Warning — transparent corners are added'
    :lossyReencode?'Warning — right-angle geometry, lossy re-encode'
    :invalidRequest?'Warning — part of the requested transform was not whole/exact'
    :'Ready — lossless right-angle transform';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${w}x${h} to ${outW}x${outH} keeps every source pixel (${round(w*h/1e6,2)} MP in, ${round(outW*outH/1e6,2)} MP out)${dimensionsSwapped?', with width and height swapped':''}.`);
  return {width:w,height:h,degrees:round(deg,2),flipH,
    flipV,format,outputWidth:outW,outputHeight:outH,
    rightAngle,transparentCorners:!rightAngle,cornerPct,
    pixelDeltaPct:round((outW*outH/(w*h)-1)*100,1),tooLarge,
    sourcePixels:w*h,outputPixels:outW*outH,
    sourceMegapixels:round(w*h/1e6,2),
    outputMegapixels:round(outW*outH/1e6,2),
    mirrored,dimensionsSwapped,invalidRequest,
    inconsistentFacts:invalidRequest,lossyReencode,
    sourceRgbaMiB:round(w*h*4/1048576,2),
    outputRgbaMiB:round(outW*outH*4/1048576,2),
    identityTransform:deg===0&&!flipH&&!flipV,
    orientationChanged:(w>h)!==(outW>outH)&&(w!==h)&&(outW!==outH),
    aspectIn:round(w/h,4),aspectOut:round(outW/outH,4),
    effectiveDegrees:round((deg+(flipH&&flipV?180:0))%360,2),
    fullTurns:Math.floor(Math.abs(raw)/360),
    callerOutputDisagrees,
    callerMismatch:callerMismatch||callerMismatch61,
    sourceDiagonalPx:round(Math.hypot(w,h),1),
    outputDiagonalPx:round(Math.hypot(outW,outH),1),
    outputPerimeterPx:2*(outW+outH),
    stripAspect:round(Math.max(w,h)/Math.min(w,h),2),
    verdict,reasons};
}
export function rotateExports(input,{fileName='',generatedAt=null}={}){
  const a=rotateAnalysis(input);
  const oneLine=v=>{const t=(typeof v==='string'?v:'')
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(t)
      ?'':t;};
  return reportExports({title:'Finalora I12 — Rotate / Flip',
    tool:'Finalora I12 Rotate Flip',
    fileName:oneLine(fileName).slice(0,255),
    generatedAt:oneLine(generatedAt).slice(0,64)||null,analysis:a,
    csv:metricCsv([['source_width',a.width],['source_height',a.height],
      ['degrees',a.degrees],['flip_h',a.flipH],['flip_v',a.flipV],
      ['output_width',a.outputWidth],['output_height',a.outputHeight],
      ['right_angle',a.rightAngle],['corner_pct',a.cornerPct],
      ['source_megapixels',a.sourceMegapixels],
      ['output_megapixels',a.outputMegapixels],
      ['source_pixels',a.sourcePixels],['output_pixels',a.outputPixels],
      ['mirrored',a.mirrored],['dimensions_swapped',a.dimensionsSwapped],
      ['identity_transform',a.identityTransform],
      ['orientation_changed',a.orientationChanged],
      ['aspect_in',a.aspectIn],['aspect_out',a.aspectOut],
      ['effective_degrees',a.effectiveDegrees],
      ['invalid_request',a.invalidRequest],
      ['inconsistent_facts',a.inconsistentFacts],
      ['lossy_reencode',a.lossyReencode],
      ['source_rgba_mib',a.sourceRgbaMiB],
      ['output_rgba_mib',a.outputRgbaMiB],
      ['full_turns',a.fullTurns],
      ['caller_output_disagrees',a.callerOutputDisagrees],
      ['caller_mismatch',a.callerMismatch],
      ['output_perimeter_px',a.outputPerimeterPx],
      ['source_diagonal_px',a.sourceDiagonalPx],
      ['output_diagonal_px',a.outputDiagonalPx],
      ['strip_aspect',a.stripAspect],
      ['pixel_delta_pct',a.pixelDeltaPct],['too_large',a.tooLarge],
      ['format',a.format],['verdict',a.verdict]]),
    lines:[`Transform: ${a.degrees} degrees${a.flipH?', flip H':''}${a.flipV?', flip V':''}${a.mirrored?' (mirrored)':''}`,
      `Output: ${a.outputWidth}x${a.outputHeight} (${a.outputMegapixels} MP, corner area ${a.cornerPct}%)`],
    limitations:'Geometry plan only. Non-right-angle rotation resamples pixels; JPEG fills transparent corners white. Metadata is not copied by canvas re-encoding.'});
}
