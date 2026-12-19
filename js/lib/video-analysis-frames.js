// Video Studio analysis, lazy group (Round 30): V05 frame extract, V07 contact sheet.
// Moved verbatim from analysis-video.js so tools/video.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,metricCsv,reportExports} from './analysis-shared.js';
const cleanLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();

// ---- Round 18 pass 17: V05 frame extract + V07 contact sheet -------------
// Frame index is arithmetic at declared fps, never a decoded-frame claim.
// Round 40 pass 39 (V05): format case-normalised, absurd source/
// duration facts downgrade Ready, an output over the 64 MP canvas
// guard fails instead of passing as an upscale, pixel/RGBA-MiB/area
// facts are derived, and the generated stamp is single-line.
// Round 49 pass 48 (V05): string/boolean facts (height:true
// previously Ready; fractional size still rounds), an extreme strip
// aspect and control/non-string format downgrade; total frames,
// remaining share and source RGBA derived.
// Round 55 pass 54 (V05): a quality outside 1-100 on any format, a
// sub-16px source side and caller output/pct/frame-index copies
// that disagree with the derived plan downgrade (previously
// Ready); orientation/diagonal facts derived.
// Round 70 pass 65 (V05): caller verdict/reasons/flag and
// megapixel/aspect/area/remaining/total-frame/diagonal/step
// copies that disagree and fractional JPEG quality downgrade
// (previously Ready; fractional dimensions still round, as
// pinned); a timestamp exactly at
// the duration is flagged distinctly (no frame exists there),
// and forged/bidi name/stamp drop whole in exports.
const strictLine49=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
export function frameExtractAnalysis({timestampSec,durationSec=null,
    width,height,scalePct=100,format='image/png',qualityPct=92,
    fps=30,outputWidth:callerOutW,outputHeight:callerOutH,
    outputPixels:callerOutPixels,pctThrough:callerPct,
    remainingSec:callerRemaining,approxFrameIndex:callerFrame,
    beyondDuration:callerBeyond,upscale:callerUpscale,
    sourcePixels:callerSourcePixels,...caller}={}){
  const badType=[timestampSec,durationSec,width,height,scalePct,
      qualityPct,fps].some(x=>x!==null&&x!==undefined
      &&typeof x!=='number')
    ||typeof format!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(format);
  format=strictLine49(format).toLowerCase();
  const t=finite(timestampSec,'timestampSec'),
    wRaw=finite(width,'width'),hRaw=finite(height,'height'),
    w=Math.round(wRaw),h=Math.round(hRaw),
    s=finite(scalePct,'scalePct'),
    q=finite(qualityPct,'qualityPct'),f=finite(fps,'fps');
  const fractionalFacts=q!==Math.floor(q);
  if(t<0)throw new Error('timestampSec must be 0 or more.');
  if(w<=0||h<=0)throw new Error('width and height must be positive.');
  if(s<5||s>200)throw new Error('scalePct must be between 5 and 200.');
  if(f<1||f>240)throw new Error('fps must be between 1 and 240.');
  if(!['image/png','image/jpeg'].includes(format))
    throw new Error('format must be image/png or image/jpeg.');
  if(format==='image/jpeg'&&(q<1||q>100))
    throw new Error('qualityPct must be between 1 and 100.');
  const dur=numOrNull(durationSec);
  if(dur!==null&&dur<=0)throw new Error('durationSec must be more than 0.');
  const outW=Math.max(1,Math.round(w*s/100)),
    outH=Math.max(1,Math.round(h*s/100));
  const beyond=dur!==null&&t>dur;
  const atDuration=dur!==null&&t===dur;
  const nearEnd=dur!==null&&!beyond&&t>dur-0.1;
  const tooLarge=outW*outH>64*1024*1024;
  const absurdFrame=w>16384||h>16384||w*h>268435456;
  const absurdTime=t>604800||(dur!==null&&dur>604800);
  const stripAspect=w/h>32||h/w>32;
  const tinySource=Math.min(w,h)<16;
  const badQuality=q<1||q>100;
  const disagree=(v,d,tol=0.11)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=disagree(callerOutW,outW,0)
    ||disagree(callerOutH,outH,0)
    ||disagree(callerOutPixels,outW*outH,0)
    ||disagree(callerSourcePixels,w*h,0)
    ||disagree(callerPct,dur===null?null:round(t/dur*100,1))
    ||disagree(callerRemaining,dur===null?null:round(dur-t,3),0.0011)
    ||disagree(callerFrame,Math.round(t*f),0)
    ||(callerBeyond!==undefined&&callerBeyond!==null
      &&callerBeyond!==beyond)
    ||(callerUpscale!==undefined&&callerUpscale!==null
      &&callerUpscale!==(s>100))
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller)
    ||disagree(caller.outputMegapixels,round(outW*outH/1e6,2),0.011)
    ||disagree(caller.sourceMegapixels,round(w*h/1e6,2),0.011)
    ||disagree(caller.aspectRatio,round(w/h,3),0.0011)
    ||disagree(caller.outputAspectRatio,round(outW/outH,3),0.0011)
    ||disagree(caller.outputRgbaBytes,outW*outH*4,0)
    ||disagree(caller.outputRgbaMiB,round(outW*outH*4/1048576,3),0.0011)
    ||disagree(caller.sourceRgbaMiB,round(w*h*4/1048576,3),0.0011)
    ||disagree(caller.areaScalePct,round(outW*outH/(w*h)*100,1))
    ||disagree(caller.remainingFrames,
      dur===null?null:Math.round((dur-t)*f),0)
    ||disagree(caller.totalFramesApprox,
      dur===null?null:Math.round(dur*f),0)
    ||disagree(caller.timestampMs,Math.round(t*1000),0)
    ||disagree(caller.remainingPct,
      dur===null?null:round((dur-t)/dur*100,1))
    ||disagree(caller.outputDiagonalPx,round(Math.hypot(outW,outH),1))
    ||disagree(caller.sourceDiagonalPx,round(Math.hypot(w,h),1))
    ||disagree(caller.stepSec,round(1/f,4),0.00011)
    ||disagree(caller.scaleFactor,round(s/100,4),0.00011)
    ||[['nearEnd',nearEnd],['atDuration',atDuration],
      ['tooLarge',tooLarge],['absurdFrame',absurdFrame],
      ['absurdTime',absurdTime],['stripAspect',stripAspect],
      ['tinySource',tinySource],['badQuality',badQuality],
      ['durationKnown',dur!==null],['isDownscale',s<100],
      ['isSameSize',s===100],['fractionalFacts',fractionalFacts]]
      .some(([k,v])=>caller[k]!==undefined&&caller[k]!==null
        &&caller[k]!==v)
    ||(caller.orientation!==undefined&&caller.orientation!==null
      &&caller.orientation!==(w>h?'landscape':w<h?'portrait':'square'));
  const inconsistent=absurdFrame||absurdTime||badType||stripAspect
    ||tinySource||badQuality||callerMismatch||fractionalFacts;
  const reasons=[`Output frame is ${outW}x${outH} (${s}% of the measured ${w}x${h} source).`,
    `At the declared ${f} fps this timestamp is about frame ${Math.round(t*f)}; one step is ${round(1/f,4)}s of media time.`];
  if(dur===null)reasons.push('The container does not declare a duration, so the timestamp cannot be checked against the end of the video.');
  else reasons.push(`Timestamp is ${round(t/dur*100,1)}% through the ${round(dur,2)}s video.`);
  if(beyond)reasons.push(`Timestamp ${t}s is beyond the ${round(dur,2)}s duration — extraction will be refused.`);
  if(atDuration)reasons.push('Timestamp is exactly at the duration — no frame exists at the end instant, so seeking clamps to just before the final frame.');
  else if(nearEnd)reasons.push('Within 0.1s of the end — seeking clamps to just before the final frame, so the extracted frame may not be the last one.');
  if(s>100)reasons.push(`Upscaling to ${s}% cannot invent detail; the file grows without new information.`);
  if(format==='image/jpeg'&&q<70)
    reasons.push(`JPEG quality ${q}% is low — expect visible artefacts around text and edges.`);
  if(format==='image/png')
    reasons.push('PNG is lossless and usually much larger than JPEG for a photographic frame.');
  if(tooLarge)
    reasons.push('Output exceeds the 64 MP canvas guard and cannot render here — reduce the scale.');
  if(callerMismatch)
    reasons.push('Caller frame totals (output size, share through, remaining time or frame index) disagree with the derived plan; the derived values above replace them.');
  if(inconsistent)
    reasons.push('A frame or time fact is non-numeric, an extreme strip aspect (over 32:1), a sub-16px source side, a quality outside 1-100, or beyond any plausible browser-decoded video (over 16K/256 MP or 7 days), so the plan is downgraded instead of presenting it as measured.');
  if(!beyond&&!nearEnd&&s<=100&&!tooLarge&&!inconsistent
      &&!(format==='image/jpeg'&&q<70))
    reasons.push(dur===null
      ?'Passed: scale and format need no warning; only the end-of-video check is unavailable.'
      :`Passed: the timestamp sits inside the video with ${round(dur-t,2)}s to spare and the output is not upscaled.`);
  return {timestampSec:t,durationSec:dur,width:w,height:h,scalePct:s,
    format,qualityPct:format==='image/jpeg'?q:null,fps:f,
    outputWidth:outW,outputHeight:outH,
    outputMegapixels:round(outW*outH/1e6,2),
    pctThrough:dur===null?null:round(t/dur*100,1),
    remainingSec:dur===null?null:round(dur-t,3),
    aspectRatio:round(w/h,3),outputRgbaBytes:outW*outH*4,
    sourcePixels:w*h,sourceMegapixels:round(w*h/1e6,2),
    outputPixels:outW*outH,
    outputRgbaMiB:round(outW*outH*4/1048576,3),
    areaScalePct:round(outW*outH/(w*h)*100,1),
    remainingFrames:dur===null?null:Math.round((dur-t)*f),
    totalFramesApprox:dur===null?null:Math.round(dur*f),
    timestampMs:Math.round(t*1000),
    remainingPct:dur===null?null:round((dur-t)/dur*100,1),
    sourceRgbaMiB:round(w*h*4/1048576,3),
    outputDiagonalPx:round(Math.hypot(outW,outH),1),
    stripAspect,tinySource,badQuality,callerMismatch,
    orientation:w>h?'landscape':w<h?'portrait':'square',
    sourceDiagonalPx:round(Math.hypot(w,h),1),
    outputAspectRatio:round(outW/outH,3),
    approxFrameIndex:Math.round(t*f),stepSec:round(1/f,4),
    scaleFactor:round(s/100,4),durationKnown:dur!==null,
    isDownscale:s<100,isSameSize:s===100,fractionalFacts,
    beyondDuration:beyond,nearEnd,atDuration,upscale:s>100,tooLarge,
    absurdFrame,absurdTime,inconsistentFacts:inconsistent,
    verdict:beyond?'Failed — timestamp is beyond the duration'
      :tooLarge?'Failed — output exceeds the 64 MP canvas guard'
      :inconsistent?'Warning — inconsistent frame facts'
      :nearEnd?'Warning — timestamp is at the very end'
      :s>100?'Warning — upscaling the extracted frame'
      :format==='image/jpeg'&&q<70?'Warning — low JPEG quality'
      :'Ready — frame plan is within the video',reasons};
}
export function frameExtractExports(input,{fileName='',generatedAt=null}={}){
  const clean65=v=>{if(typeof v!=='string'
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(v)
      ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(v))return '';
    return v.replace(/[\r\n\t]+/g,' ').trim().slice(0,255);};
  fileName=clean65(fileName);
  const a=frameExtractAnalysis(input);
  return reportExports({title:'Finalora V05 — Frame Extract',
    tool:'Finalora V05 Frame Extract',fileName,
    generatedAt:clean65(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:metricCsv([['timestamp_sec',a.timestampSec],
      ['duration_sec',a.durationSec],['pct_through',a.pctThrough],
      ['approx_frame_index',a.approxFrameIndex],['declared_fps',a.fps],
      ['step_sec',a.stepSec],['source_width',a.width],
      ['source_height',a.height],['scale_pct',a.scalePct],
      ['output_width',a.outputWidth],['output_height',a.outputHeight],
      ['output_megapixels',a.outputMegapixels],
      ['output_rgba_bytes',a.outputRgbaBytes],
      ['remaining_sec',a.remainingSec],['aspect_ratio',a.aspectRatio],
      ['beyond_duration',a.beyondDuration],['near_end',a.nearEnd],
      ['upscale',a.upscale],
      ['format',a.format],['quality_pct',a.qualityPct],
      ['source_pixels',a.sourcePixels],
      ['source_megapixels',a.sourceMegapixels],
      ['output_pixels',a.outputPixels],
      ['output_rgba_mib',a.outputRgbaMiB],
      ['area_scale_pct',a.areaScalePct],
      ['remaining_frames',a.remainingFrames],
      ['too_large',a.tooLarge],['absurd_frame',a.absurdFrame],
      ['absurd_time',a.absurdTime],
      ['inconsistent_facts',a.inconsistentFacts],
      ['total_frames_approx',a.totalFramesApprox],
      ['timestamp_ms',a.timestampMs],
      ['remaining_pct',a.remainingPct],
      ['source_rgba_mib',a.sourceRgbaMiB],
      ['output_diagonal_px',a.outputDiagonalPx],
      ['strip_aspect',a.stripAspect],
      ['tiny_source',a.tinySource],['bad_quality',a.badQuality],
      ['caller_mismatch',a.callerMismatch],
      ['orientation',a.orientation],
      ['source_diagonal_px',a.sourceDiagonalPx],
      ['output_aspect_ratio',a.outputAspectRatio],
      ['at_duration',a.atDuration],
      ['duration_known',a.durationKnown],
      ['scale_factor',a.scaleFactor],
      ['is_downscale',a.isDownscale],['is_same_size',a.isSameSize],
      ['fractional_facts',a.fractionalFacts],
      ['verdict',a.verdict]]),
    lines:[`Timestamp: ${a.timestampSec}s (${a.pctThrough??'unknown'}% through, ${a.remainingSec??'unknown'}s remaining)`,
      `Output: ${a.outputWidth}x${a.outputHeight} ${a.format} (${a.outputMegapixels} MP, ${a.areaScalePct}% of source area, ${a.outputRgbaMiB} MiB RGBA)`,
      `Source: ${a.width}x${a.height} ${a.orientation} · Scale factor: ${a.scaleFactor} · Approx frame: ${a.approxFrameIndex} of ${a.totalFramesApprox??'unknown'}`],
    limitations:'Browser seeking is approximate (keyframe/container dependent), so the extracted frame can differ from the exact frame at this timestamp. The frame index is arithmetic at the declared fps, not a decoded-frame count.'});
}
// Round 68 pass 63 (V07): caller coverage/window/interval/
// empty-cell/filled/distinct/verdict copies that disagree
// and a JPEG quality on a PNG sheet downgrade (previously
// Ready); forged/bidi name/stamp dropped whole in exports.
// Round 53 pass 52 (V07): caller row/sheet/cell/sample-time copies
// that disagree with the derived grid, an extreme strip frame
// (over 32:1, as V05) and a fractional JPEG quality downgrade
// (previously Ready); name/stamp string-only bidi-free in exports
// (a numeric name was coerced, bidi exported raw).
export function contactSheetAnalysis({durationSec,count,cols=4,
    startPct=0,endPct=100,width,height,labelMode='index-timestamp',
    format='image/jpeg',qualityPct=null,rows:callerRows=null,
    sheetWidth:callerSheetW=null,sheetHeight:callerSheetH=null,
    cellWidth:callerCellW=null,cellHeight:callerCellH=null,
    times:callerTimes=null,coveragePct:callerCoverage=null,
    windowSec:callerWindow=null,intervalSec:callerInterval=null,
    emptyCells:callerEmpty=null,filledPct:callerFilled=null,
    distinctSampleTimes:callerDistinct=null,
    sheetMegapixels:callerMp=null,labelHeightPx:callerLabelH=null,
    tooLarge:callerTooLarge=null,upscaled:callerUpscaled=null,
    ...caller}={}){
  // Round 38 pass 37: fractional count/cols/dims (width previously
  // rounded UP), an absurd duration (1e12 s passed Ready) and an
  // out-of-range quality are inconsistent facts; label/format enums
  // are case-normalised instead of throwing on case alone.
  // Round 45 pass 44: non-number facts (boolean/string duration,
  // count, cols, dims, window, quality; non-string/control-char
  // enums), duplicate rounded sample times on a sub-second window
  // and cells that upscale a tiny source downgrade Ready instead
  // of passing; distinct times/RGBA MiB/aspect are derived.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;
  const nonNumber=[durationSec,count,cols,startPct,endPct,width,
    height].some(v=>typeof v!=='number')
    ||[qualityPct,callerRows,callerSheetW,callerSheetH,callerCellW,
      callerCellH].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number')
    ||(callerTimes!==null&&callerTimes!==undefined
      &&!Array.isArray(callerTimes))
    ||typeof labelMode!=='string'||typeof format!=='string'
    ||ctrl.test(String(labelMode??''))||ctrl.test(String(format??''));
  const d=finite(durationSec,'durationSec'),
    nRaw=finite(count,'count'),clRaw=finite(cols,'cols'),
    wRaw=finite(width,'width'),hRaw=finite(height,'height');
  const n=Math.floor(nRaw),cl=Math.floor(clRaw),
    a0=finite(startPct,'startPct'),b0=finite(endPct,'endPct'),
    w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(d<=0)throw new Error('durationSec must be more than 0.');
  if(n<2||n>60)throw new Error('count must be between 2 and 60.');
  if(cl<1||cl>8)throw new Error('cols must be between 1 and 8.');
  if(a0<0||b0>100||a0>=b0)
    throw new Error('Sampling window must satisfy 0 <= start % < end % <= 100.');
  if(w<1||h<1)throw new Error('width and height must be positive.');
  labelMode=cleanLine(labelMode).toLowerCase();
  format=cleanLine(format).toLowerCase();
  if(!['index-timestamp','timestamp','none'].includes(labelMode))
    throw new Error('labelMode must be index-timestamp, timestamp or none.');
  if(!['image/jpeg','image/png'].includes(format))
    throw new Error('format must be image/jpeg or image/png.');
  const qRaw=numOrNull(qualityPct);
  const quality=format==='image/jpeg'&&qRaw!==null
    &&qRaw>=1&&qRaw<=100?round(qRaw,0):null;
  const start=d*a0/100,span=d*(b0-a0)/100;
  const times=Array.from({length:n},(_,i)=>round(start+span*(i+0.5)/n,3));
  const distinctTimes=new Set(times).size;
  // Mirror the handler's cell cap so the plan matches the rendered sheet.
  let cellW=320,cellH=Math.round(320*h/w);
  if(cellH>640){cellH=640;cellW=Math.round(640*w/h);}
  const upscaled=cellW>w||cellH>h;
  const stripAspect=Math.max(w,h)/Math.min(w,h)>32;
  let inconsistent=nonNumber||d>604800||nRaw!==n||clRaw!==cl
    ||wRaw!==w||hRaw!==h||w>16384||h>16384||distinctTimes<n
    ||cellW<1||cellH<1||stripAspect
    ||(qualityPct!==null&&qualityPct!==undefined
      &&format==='image/jpeg'
      &&(quality===null||qRaw!==Math.floor(qRaw)));
  const labelH=labelMode==='none'?0:22,rows=Math.ceil(n/cl);
  const sheetW=cl*cellW,sheetH=rows*(cellH+labelH);
  const callerMismatch=(numOrNull(callerRows)!==null
      &&numOrNull(callerRows)!==rows)
    ||(numOrNull(callerSheetW)!==null
      &&numOrNull(callerSheetW)!==sheetW)
    ||(numOrNull(callerSheetH)!==null
      &&numOrNull(callerSheetH)!==sheetH)
    ||(numOrNull(callerCellW)!==null
      &&numOrNull(callerCellW)!==cellW)
    ||(numOrNull(callerCellH)!==null
      &&numOrNull(callerCellH)!==cellH)
    ||(Array.isArray(callerTimes)
      &&(callerTimes.length!==n||callerTimes.some((t,i)=>
        typeof t!=='number'||Math.abs(t-times[i])>0.001)));
  const tooLarge=sheetW*sheetH>64*1024*1024;
  const emptyCells=rows*cl-n;
  const dis63=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch63=dis63(callerCoverage,round(b0-a0,1),0.11)
    ||dis63(callerWindow,round(span,3),0.0011)
    ||dis63(callerInterval,round(span/n,3),0.0011)
    ||dis63(callerEmpty,emptyCells,0)
    ||dis63(callerFilled,round(n/(rows*cl)*100,1),0.11)
    ||dis63(callerDistinct,distinctTimes,0)
    ||dis63(callerMp,round(sheetW*sheetH/1e6,2))
    ||dis63(callerLabelH,labelH,0)
    ||(callerTooLarge!==null&&callerTooLarge!==tooLarge)
    ||(callerUpscaled!==null&&callerUpscaled!==upscaled)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller)
    ||(qualityPct!==null&&qualityPct!==undefined
      &&format==='image/png');
  if(callerMismatch||callerMismatch63)inconsistent=true;
  const reasons=[`${n} frames sampled every ${round(span/n,2)}s across ${a0}%-${b0}% of the ${round(d,2)}s video (window centre of each slice, so intro/outro edges are not sampled exactly).`,
    `Sheet is ${sheetW}x${sheetH} (${cl} columns x ${rows} rows of ${cellW}x${cellH} cells${labelH?' plus 22px labels':', no labels'}).`];
  if(emptyCells)reasons.push(`The last row has ${emptyCells} empty cell(s) — ${n} frames do not fill a ${cl}-column grid exactly.`);
  if(format==='image/png')
    reasons.push('PNG sheets are lossless and usually far larger than JPEG for photographic frames.');
  else if(quality!==null&&quality<60)
    reasons.push(`JPEG quality ${quality}% is low — labels and fine detail may show artefacts.`);
  if(tooLarge)reasons.push('The sheet exceeds the 64 MP canvas guard and cannot render here — reduce frames or columns.');
  if(n>=40)reasons.push(`${n} seeks can take a while; each frame is decoded by seeking, and slow containers may time out.`);
  if(b0-a0<50)reasons.push(`The window covers only ${round(b0-a0,1)}% of the video — frames outside it are not represented.`);
  if(cellH>=640)reasons.push('Portrait frames hit the 640px cell-height cap, so cells are narrower than 320px.');
  if(distinctTimes<n)reasons.push(`Only ${distinctTimes} distinct sample time(s) for ${n} frames at millisecond precision — the window is too short to sample ${n} different moments.`);
  if(upscaled)reasons.push(`Cells (${cellW}x${cellH}) upscale the ${w}x${h} source, so the sheet invents no detail the frames do not have.`);
  if(inconsistent)reasons.push('Some contact-sheet facts are inconsistent (non-number or fractional facts, absurd duration/frame, duplicate sample times, or out-of-range quality); the plan above uses whole, capped values.');
  if(!tooLarge&&n<40&&b0-a0>=50&&!inconsistent&&!upscaled)
    reasons.push(`Passed: all ${n} sample times fall inside the window (${times[0]}s to ${times[n-1]}s) and the sheet fits the canvas guard.`);
  return {durationSec:d,count:n,cols:cl,rows,startPct:a0,endPct:b0,
    coveragePct:round(b0-a0,1),windowSec:round(span,3),
    intervalSec:round(span/n,3),times,
    firstTimeSec:times[0],lastTimeSec:times[n-1],
    width:w,height:h,cellWidth:cellW,cellHeight:cellH,
    cellScalePct:round(cellW/w*100,1),labelMode,labelHeightPx:labelH,
    format,qualityPct:quality,emptyCells,
    sheetWidth:sheetW,sheetHeight:sheetH,
    sheetMegapixels:round(sheetW*sheetH/1e6,2),
    sheetRgbaBytes:sheetW*sheetH*4,
    sheetRgbaMiB:round(sheetW*sheetH*4/1048576,2),tooLarge,
    gridCells:rows*cl,filledPct:round(n/(rows*cl)*100,1),
    labelAreaPct:round(rows*cl*cellW*labelH/(sheetW*sheetH)*100,1),
    durationMinutes:round(d/60,3),distinctSampleTimes:distinctTimes,
    duplicateSampleTimes:n-distinctTimes,upscaled,
    sourceAspect:round(w/h,4),
    stripAspect,callerMismatch:callerMismatch||callerMismatch63,
    cellPixels:cellW*cellH,
    sheetAspect:round(sheetW/sheetH,4),
    sourceMegapixels:round(w*h/1e6,2),
    inconsistentFacts:inconsistent,
    verdict:tooLarge?'Failed — sheet exceeds the canvas guard'
      :inconsistent?'Warning — inconsistent contact-sheet facts'
      :n>=40?'Warning — many seeks, generation may be slow'
      :b0-a0<50?'Warning — narrow sampling window'
      :upscaled?'Warning — cells upscale the source frames'
      :'Ready — contact sheet plan fits',reasons};
}
export function contactSheetExports(input,{fileName='',generatedAt=null}={}){
  const strip=v=>{const t=strictLine49(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=strip(fileName);
  const a=contactSheetAnalysis(input);
  return reportExports({title:'Finalora V07 — Contact Sheet',
    tool:'Finalora V07 Contact Sheet',fileName,
    generatedAt:strip(generatedAt).slice(0,80)||null,analysis:a,
    csv:toCsv(a.times.map((t,i)=>({frame:i+1,timestamp_sec:t,
      pct_of_video:round(t/a.durationSec*100,2),
      row:Math.floor(i/a.cols)+1,column:i%a.cols+1,
      sheet_width:a.sheetWidth,sheet_height:a.sheetHeight,
      format:a.format,quality_pct:a.qualityPct??'',
      verdict:a.verdict,grid_cells:a.gridCells,filled_pct:a.filledPct,
      inconsistent_facts:a.inconsistentFacts,
      distinct_sample_times:a.distinctSampleTimes,
      sheet_rgba_mib:a.sheetRgbaMiB,upscaled:a.upscaled,
      strip_aspect:a.stripAspect,caller_mismatch:a.callerMismatch,
      cell_pixels:a.cellPixels,sheet_aspect:a.sheetAspect,
      source_aspect:a.sourceAspect,coverage_pct:a.coveragePct,
      window_sec:a.windowSec,interval_sec:a.intervalSec,
      empty_cells:a.emptyCells,sheet_megapixels:a.sheetMegapixels,
      duplicate_sample_times:a.duplicateSampleTimes})),
      ['frame','timestamp_sec','pct_of_video','row','column',
       'sheet_width','sheet_height','format','quality_pct','verdict',
       'grid_cells','filled_pct','inconsistent_facts',
       'distinct_sample_times','sheet_rgba_mib','upscaled',
       'strip_aspect','caller_mismatch','cell_pixels','sheet_aspect',
       'source_aspect','coverage_pct','window_sec','interval_sec',
       'empty_cells','sheet_megapixels','duplicate_sample_times']),
    lines:[`Frames: ${a.count} every ${a.intervalSec}s (${a.startPct}%-${a.endPct}%, ${a.firstTimeSec}s to ${a.lastTimeSec}s, ${a.distinctSampleTimes} distinct)`,
      `Sheet: ${a.sheetWidth}x${a.sheetHeight} (${a.sheetMegapixels} MP, ${a.sheetRgbaMiB} MiB RGBA, ${a.emptyCells} empty cell(s), ${a.filledPct}% filled) · ${a.format}${a.qualityPct===null?'':` quality ${a.qualityPct}%`}`],
    limitations:'Sample times are the centres of equal slices of the chosen window. Browser seeking is approximate, so a sampled frame can differ slightly from its labelled timestamp. Sheet RGBA size is the in-memory canvas, not the encoded file size.'});
}
