// Video Studio analysis, lazy group (Round 30): V06 thumbnail generator, V08 safe-zone checker.
// Moved verbatim from analysis-video.js so tools/video.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
const cleanLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();

// ---- Round 19 pass 18: V06 thumbnail generator ----------------------------
// Mirrors handler geometry (centre-crop to 1280x720); legibility unmeasured.
// Round 44 pass 43: non-number frame/time/scale facts and a
// non-string/control-char title (previously Ready) are
// inconsistent; >90% centre-crop warns; aspect/RGBA derived.
// Title text itself is never exported, only its length.
// Round 41 pass 40: fractional/absurd frame or duration facts (a
// 100000x100000 frame over a 1e12s duration previously Passed) are
// inconsistent and downgrade Ready; stamp is single-line.
// Round 51 pass 50 (V06): an extreme (>400%) upscale (1x1 source),
// an extreme strip frame and a timestamp exactly at the duration
// (previously Ready; no frame exists at the end) warn distinctly;
// name/stamp string-only, control-free. Title never exported.
const clean51=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().slice(0,300):'';
// Round 67 pass 62 (V06): caller verdict/words/megapixel/aspect/
// remaining copies and a case/space position variant downgrade
// (previously Ready); forged name/stamp dropped whole. Title
// text itself is still never exported, only its length.
// Round 54 pass 53 (V06): caller scale/crop/title/bar copies,
// bidi or absurd-length titles downgrade; title never exported.
export function thumbnailGenAnalysis({width,height,durationSec=null,
    timestampSec=0,title='',position='bottom',textScale=1,
    barOpacity=0.55,scalePct:callerScale=null,
    croppedPct:callerCropped=null,visiblePct:callerVisible=null,
    titleLength:callerTitleLen=null,barH:callerBarH=null,
    barY:callerBarY=null,outputWidth:callerOutW=null,
    outputHeight:callerOutH=null,sourcePixels:callerSrcPx=null,
    pctThrough:callerPct=null,upscale:callerUpscale=null,
    badgeOverlap:callerBadge=null,titleWords:callerWords=null,
    barAreaPct:callerBarArea=null,baseFontPx:callerFont=null,
    sourceMegapixels:callerMp=null,outputPixels:callerOutPx=null,
    remainingSec:callerRemaining=null,
    sourceAspect:callerAspect=null,rgbaMiB:callerRgba=null,
    clearHeightPx:callerClear=null,barBottomPx:callerBarBottom=null,
    ...caller}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height');
  const w=Math.round(wRaw),h=Math.round(hRaw),
    t=finite(timestampSec,'timestampSec'),ts=finite(textScale,'textScale'),
    bo=finite(barOpacity,'barOpacity');
  if(w<=0||h<=0)throw new Error('width and height must be positive.');
  if(t<0)throw new Error('timestampSec must be 0 or more.');
  const positionBad=typeof position!=='string'
    ||position!==position.trim().toLowerCase()
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
      .test(String(position??''));
  position=typeof position==='string'
    ?position.trim().toLowerCase():'bottom';
  if(!['bottom','top','center'].includes(position))
    throw new Error('position must be bottom, top or center.');
  if(ts<0.6||ts>1.6)throw new Error('textScale must be between 0.6 and 1.6.');
  if(bo<0||bo>0.9)throw new Error('barOpacity must be between 0 and 0.9.');
  const dur=numOrNull(durationSec);
  if(dur!==null&&dur<=0)throw new Error('durationSec must be more than 0.');
  const titleBad=(title!==undefined&&title!==null
    &&typeof title!=='string')
    ||(typeof title==='string'
      &&/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(title));
  const text=String(title??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim(),titleLength=[...text].length;
  const scale=Math.max(1280/w,720/h);
  const visiblePct=round((1280*720)/(w*scale*h*scale)*100,1);
  const croppedPct=round(100-visiblePct,1),upscale=scale>1;
  const barH=Math.round(160*Math.min(ts,1.25));
  const barY=position==='top'?0:position==='center'
    ?Math.round((720-barH)/2):720-barH;
  // Badge zone mirrors thumbnailLayout (approximate player overlay).
  const badgeOverlap=titleLength>0&&position==='bottom';
  const beyond=dur!==null&&t>dur;
  const atDuration=dur!==null&&t===dur;
  const extremeUpscale=scale>4;
  const extremeAspect=w/h>32||h/w>32;
  const absurdFrame=w>32768||h>32768||w*h>268435456;
  const absurdTime=(dur!==null&&dur>604800)||t>604800;
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const disB=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const callerMismatch=dis(callerScale,round(scale*100,1))
    ||dis(callerCropped,croppedPct)||dis(callerVisible,visiblePct)
    ||dis(callerTitleLen,titleLength,0)||dis(callerBarH,barH,0)
    ||dis(callerBarY,barY,0)||dis(callerOutW,1280,0)
    ||dis(callerOutH,720,0)||dis(callerSrcPx,w*h,0)
    ||dis(callerPct,dur===null?null:round(t/dur*100,1))
    ||disB(callerUpscale,upscale)||disB(callerBadge,badgeOverlap)
    ||dis(callerWords,text?text.split(/\s+/).length:0,0)
    ||dis(callerBarArea,round(barH/720*100,1))
    ||dis(callerFont,Math.round(64*ts),0)
    ||dis(callerMp,round(w*h/1e6,2))
    ||dis(callerOutPx,1280*720,0)
    ||dis(callerRemaining,
      dur===null?null:round(Math.max(0,dur-t),2))
    ||dis(callerAspect,round(w/h,4),0.0011)
    ||dis(callerRgba,round(w*h*4/1048576,2))
    ||dis(callerClear,720-barH,0)
    ||dis(callerBarBottom,barY+barH,0)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller);
  const absurdTitle=titleLength>1000;
  const inconsistentFacts=wRaw!==w||hRaw!==h||absurdFrame||absurdTime
    ||titleBad||callerMismatch||absurdTitle||positionBad
    ||[width,height,timestampSec,textScale,barOpacity]
      .some(v=>typeof v!=='number')
    ||(durationSec!==null&&durationSec!==undefined
      &&typeof durationSec!=='number');
  const reasons=[`Source ${w}x${h} is scaled ${round(scale*100,1)}% and centre-cropped to fill 1280x720; ${croppedPct}% of the scaled frame falls outside the canvas.`];
  if(inconsistentFacts)reasons.push('Some supplied facts were fractional, non-numeric or implausible (frame size, duration/timestamp, scale/opacity or title); whole in-range values above replace the caller copies.');
  if(croppedPct>=90)reasons.push(`Centre-crop discards ${croppedPct}% of the scaled frame — almost none of the source composition survives into 1280x720.`);
  if(upscale)reasons.push('The source frame is smaller than 1280x720 in at least one dimension, so the export upscales it and cannot invent detail.');
  if(extremeUpscale)reasons.push(`The upscale is extreme (${round(scale*100,1)}%): the source holds almost none of the detail a 1280x720 thumbnail implies.`);
  if(extremeAspect)reasons.push(`The source is an extreme strip (${w}x${h}); centre-cropping it to 1280x720 discards most of its length.`);
  if(atDuration)reasons.push(`Timestamp ${t}s is exactly the duration; no frame exists at the very end, so move it slightly earlier.`);
  if(beyond)reasons.push(`Timestamp ${t}s is beyond the ${round(dur,2)}s duration; export will fail until it is moved inside the video.`);
  else if(dur===null)reasons.push('The container does not declare a duration, so the timestamp cannot be checked against the end.');
  if(titleLength===0)reasons.push('No title text: the export is the frame only.');
  else{
    reasons.push(`Title is ${titleLength} character(s) at ${Math.round(64*ts)}px base size in a ${barH}px ${position} bar; long titles shrink to fit 1200px and may truncate with an ellipsis.`);
    if(titleLength>40)reasons.push('Over 40 characters the title usually shrinks below comfortable small-size reading; shorten it or accept smaller text.');
    if(bo===0)reasons.push('No title bar: white text sits directly on the frame with a soft shadow, so legibility depends on the frame brightness, which is not measured here.');
    if(badgeOverlap)reasons.push('A bottom title bar shares the bottom-right corner with the approximate duration-badge zone; keep the title short enough that its end stays clear of that corner.');
  }
  if(!beyond&&!atDuration&&!extremeAspect&&!inconsistentFacts&&!upscale&&croppedPct<90&&titleLength<=40
      &&!(titleLength>0&&bo===0)&&!(badgeOverlap&&titleLength>24))
    reasons.push(`Passed: the frame fills 1280x720 without upscaling, ${visiblePct}% of it stays visible${titleLength?', and the title fits the bar at the chosen size':''}.`);
  return {width:w,height:h,durationSec:dur,timestampSec:t,
    pctThrough:dur===null?null:round(t/dur*100,1),beyondDuration:beyond,
    outputWidth:1280,outputHeight:720,scalePct:round(scale*100,1),
    croppedPct,visiblePct,upscale,titleLength,
    titleWords:text?text.split(/\s+/).length:0,
    position,textScale:ts,barOpacity:bo,
    barAreaPct:round(barH/720*100,1),safeInsetXPx:64,safeInsetYPx:36,
    barY,barH,baseFontPx:Math.round(64*ts),badgeOverlap,
    sourcePixels:w*h,sourceMegapixels:round(w*h/1e6,2),
    outputPixels:1280*720,remainingSec:dur===null?null:round(Math.max(0,dur-t),2),
    barBottomPx:barY+barH,clearHeightPx:720-barH,
    absurdFrame,absurdTime,inconsistentFacts,callerMismatch,absurdTitle,
    atDuration,extremeUpscale,extremeAspect,
    sourceAspect:round(w/h,4),rgbaMiB:round(w*h*4/1048576,2),
    durationMinutes:dur===null?null:round(dur/60,3),
    timestampMs:Math.round(t*1000),
    outputMegapixels:round(1280*720/1e6,2),
    barOpacityPct:round(bo*100,1),positionBad,
    titleControlChars:titleBad,
    verdict:beyond?'Failed — timestamp is beyond the duration'
      :inconsistentFacts?'Warning — inconsistent thumbnail facts'
      :atDuration?'Warning — timestamp is exactly at the duration'
      :croppedPct>=90?'Warning — centre-crop discards over 90% of the frame'
      :extremeUpscale?'Warning — extreme upscale to 1280x720'
      :extremeAspect?'Warning — extreme strip source frame'
      :upscale?'Warning — source frame is upscaled to 1280x720'
      :titleLength>40?'Warning — long title will shrink or truncate'
      :titleLength>0&&bo===0?'Warning — title has no backing bar'
      :badgeOverlap&&titleLength>24
        ?'Warning — title may reach the duration-badge zone'
      :'Ready — thumbnail plan fits 1280x720',reasons};
}
export function thumbnailGenExports(input,{fileName='',generatedAt=null}={}){
  const clean62=v=>{const t=clean51(v);
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean62(fileName);
  const a=thumbnailGenAnalysis(input);
  return reportExports({title:'Finalora V06 — Frame Thumbnail Exporter',
    tool:'Finalora V06 Frame Thumbnail Exporter',fileName,
    generatedAt:clean62(generatedAt).slice(0,80)||null,analysis:a,
    csv:metricCsv([['source_width',a.width],['source_height',a.height],
      ['duration_sec',a.durationSec],['timestamp_sec',a.timestampSec],
      ['pct_through',a.pctThrough],['output_width',a.outputWidth],
      ['output_height',a.outputHeight],['scale_pct',a.scalePct],
      ['cropped_pct',a.croppedPct],['visible_pct',a.visiblePct],
      ['upscale',a.upscale],['beyond_duration',a.beyondDuration],
      ['title_length',a.titleLength],['title_words',a.titleWords],
      ['title_position',a.position],['text_scale',a.textScale],
      ['bar_opacity',a.barOpacity],['bar_y',a.barY],['bar_h',a.barH],
      ['bar_area_pct',a.barAreaPct],['base_font_px',a.baseFontPx],
      ['badge_overlap',a.badgeOverlap],
      ['source_megapixels',a.sourceMegapixels],
      ['output_pixels',a.outputPixels],['remaining_sec',a.remainingSec],
      ['clear_height_px',a.clearHeightPx],
      ['source_pixels',a.sourcePixels],['source_aspect',a.sourceAspect],
      ['rgba_mib',a.rgbaMiB],['bar_bottom_px',a.barBottomPx],
      ['safe_inset_x_px',a.safeInsetXPx],['safe_inset_y_px',a.safeInsetYPx],
      ['at_duration',a.atDuration],['extreme_upscale',a.extremeUpscale],
      ['extreme_aspect',a.extremeAspect],
      ['title_control_chars',a.titleControlChars],
      ['caller_mismatch',a.callerMismatch],
      ['duration_minutes',a.durationMinutes],
      ['timestamp_ms',a.timestampMs],
      ['output_megapixels',a.outputMegapixels],
      ['bar_opacity_pct',a.barOpacityPct],
      ['position_bad',a.positionBad],
      ['absurd_title',a.absurdTitle],
      ['inconsistent_facts',a.inconsistentFacts],['verdict',a.verdict]]),
    lines:[`Frame: ${a.width}x${a.height} at ${a.timestampSec}s, scaled ${a.scalePct}% (${a.croppedPct}% cropped)`,
      `Title: ${a.titleLength} character(s), ${a.position} bar at ${a.barOpacity} opacity`],
    limitations:'Geometry and settings only; the title text itself is not included. Browser seeking is approximate, guides are preview-only, and the duration-badge zone is an approximation that varies by platform. Frame brightness and title legibility are not measured.'});
}

// ---- V08 safe-zone plan + exports ------------------------------------------
// zones: [[label,x,y,w,h],...] % of frame; UI zones are obscured areas
// (exact union), broadcast zones keep-inside (clear = title-safe box).
// Pass 27: zone geometry is clipped to the frame before any area is
// derived (an out-of-frame zone cannot make clear area negative or
// inflate it), preset is whitelisted, labels are single-line.
// Round 46 pass 45 (V08): non-number/fractional frame and zone
// facts (boolean/string previously Ready), >256 MP frames,
// duplicate/control-char zone labels and an unbounded zone list
// (union sweep is quadratic in zone edges) downgrade/throw;
// Passed: reason added; stamp was exported raw (verdict-line
// forgery) and is now string-only single-line like the name.
// Round 73 pass 68 (V08): caller verdict/reasons/flag/mode/
// largest/outside-list copies that disagree and a zone rounding
// to 0 px downgrade (previously Ready); forged/bidi/control
// zone labels and name/stamp drop whole (SECRET previously
// exported).
// Round 58 pass 57 (V08): caller clear/obscured/zone-count/
// largest/aspect/clear-area copies that disagree, an extreme
// strip or sub-16px frame (16384x16 / 1x1 previously Ready) and
// bidi/forged/over-long zone labels downgrade; labels capped,
// forged name/stamp labels stripped in exports.
export function safeZonePlan({preset='shorts',width,height,zones,
    clearPct:callerClear=null,obscuredPct:callerObscured=null,
    zoneCount:callerZones=null,largestZonePct:callerLargest=null,
    aspectDecimal:callerAspect=null,clearAreaPx:callerClearPx=null,
    outsideCount:callerOutside=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,mode:callerMode=null,
    largestZone:callerLargestZone=null,
    outsideZones:callerOutsideZones=null,
    duplicateLabels:callerDup=null,labelIssues:callerLabel=null,
    extremeStrip:callerStrip=null,tinyFrame:callerTiny=null}={}){
  const w=Math.round(finite(width,'width')),
    h=Math.round(finite(height,'height'));
  if(w<1||h<1)throw new Error('Frame dimensions must be positive.');
  if(!Array.isArray(zones)||!zones.length||zones.length>64)
    throw new Error('Zones must be a non-empty list of at most 64 zones.');
  const extremeStrip=w/h>32||h/w>32,tinyFrame=Math.min(w,h)<16;
  let labelIssues=0;
  let inconsistent=typeof width!=='number'||typeof height!=='number'
    ||width!==w||height!==h||w>16384||h>16384||w*h>268435456
    ||typeof preset!=='string'||extremeStrip||tinyFrame;
  const name=['shorts','feed','landscape','broadcast'].includes(preset)
    ?preset:'custom';
  const clip=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const rows=zones.map((z,i)=>{
    const [label,x,y,zw,zh]=Array.isArray(z)
      ?z:[z?.label,z?.x,z?.y,z?.width,z?.height];
    if([x,y,zw,zh].some(v=>typeof v!=='number')
      ||(label!==undefined&&typeof label!=='string')
      ||(typeof label==='string'
        &&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(label)))
      inconsistent=true;
    if(typeof label==='string'&&(/[\u202a-\u202e\u2066-\u2069]/.test(label)
      ||/^\s*(Passed|Verdict):/i.test(label)||label.length>120)){
      inconsistent=true;labelIssues++;}
    const nums=[x,y,zw,zh].map((v,j)=>finite(v,`zones[${i}][${j+1}]`));
    if(nums[2]<=0||nums[3]<=0)
      throw new Error(`zones[${i}] must have positive size.`);
    const cx0=clip(nums[0],0,100),cy0=clip(nums[1],0,100),
      cx1=clip(nums[0]+nums[2],0,100),cy1=clip(nums[1]+nums[3],0,100);
    const px=(v,total)=>Math.round(v/100*total);
    if((cx1-cx0>0&&px(cx1-cx0,w)===0)
      ||(cy1-cy0>0&&px(cy1-cy0,h)===0))inconsistent=true;
    return {label:(typeof label==='string'
        &&!/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(label)
        &&!/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(label)
        ?cleanLine(label).slice(0,120):'')
        ||`zone ${i+1}`,
      xPct:round(nums[0],2),yPct:round(nums[1],2),
      widthPct:round(nums[2],2),heightPct:round(nums[3],2),
      clippedXPct:round(cx0,2),clippedYPct:round(cy0,2),
      clippedWidthPct:round(Math.max(0,cx1-cx0),2),
      clippedHeightPct:round(Math.max(0,cy1-cy0),2),
      outsideFrame:cx0!==nums[0]||cy0!==nums[1]
        ||cx1!==nums[0]+nums[2]||cy1!==nums[1]+nums[3],
      xPx:px(cx0,w),yPx:px(cy0,h),
      widthPx:px(Math.max(0,cx1-cx0),w),
      heightPx:px(Math.max(0,cy1-cy0),h),
      areaPct:round(Math.max(0,cx1-cx0)*Math.max(0,cy1-cy0)/100,1)};
  });
  const labelKeys=zones.map((z,i)=>{
    const raw=Array.isArray(z)?z[0]:z?.label;
    return (typeof raw==='string'?raw:rows[i].label)
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .normalize('NFC').trim().toLowerCase();});
  const duplicateLabels=labelKeys.length-new Set(labelKeys).size;
  if(duplicateLabels)inconsistent=true;
  const broadcast=name==='broadcast';
  let clearPct;
  if(broadcast)clearPct=round(Math.min(...rows.map(r=>r.areaPct)),1);
  else{
    const xs=[...new Set(rows.flatMap(r=>[r.clippedXPct,
      r.clippedXPct+r.clippedWidthPct]))].sort((a,b)=>a-b);
    const ys=[...new Set(rows.flatMap(r=>[r.clippedYPct,
      r.clippedYPct+r.clippedHeightPct]))].sort((a,b)=>a-b);
    let union=0;
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
      const cx=(xs[i]+xs[i+1])/2,cy=(ys[j]+ys[j+1])/2;
      if(rows.some(r=>cx>=r.clippedXPct
        &&cx<=r.clippedXPct+r.clippedWidthPct
        &&cy>=r.clippedYPct&&cy<=r.clippedYPct+r.clippedHeightPct))
        union+=(xs[i+1]-xs[i])*(ys[j+1]-ys[j]);
    }
    clearPct=round(Math.min(100,Math.max(0,100-union/100)),1);
  }
  const ratio=w/h,reasons=[];
  const outside=rows.filter(r=>r.outsideFrame);
  const largest=rows.reduce((a,b)=>b.areaPct>a.areaPct?b:a);
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-d)>tol);
  const callerMismatch=dis(callerClear,clearPct)
    ||dis(callerObscured,round(100-clearPct,1))
    ||dis(callerZones,rows.length,0)
    ||dis(callerLargest,largest.areaPct)
    ||dis(callerAspect,round(ratio,4),0.0011)
    ||dis(callerClearPx,Math.round(w*h*clearPct/100),0)
    ||dis(callerOutside,outside.length,0);
  if(callerMismatch)inconsistent=true;
  if(inconsistent)
    reasons.push('Some supplied frame/zone facts were non-number, fractional, duplicated, sub-pixel or implausibly large; whole derived values above replace the caller copies.');
  if(name==='custom')
    reasons.push('Unrecognised overlay preset — zones are measured as supplied, with no platform shape assumed.');
  if(name==='shorts'&&w>=h)
    reasons.push(`Source is ${w}×${h} (not portrait) but the vertical short-form overlay is selected — the zones assume a 9:16-ish frame.`);
  if(name==='landscape'&&h>=w)
    reasons.push(`Source is ${w}×${h} (not landscape) but the landscape overlay is selected.`);
  if(name==='feed'&&(ratio>1.2||ratio<0.6))
    reasons.push(`Source ratio ${round(ratio,2)}:1 is outside square/4:5 feed shapes — the feed overlay is only approximate for this frame.`);
  if(outside.length)
    reasons.push(`${outside.length} zone(s) extend outside the frame (${outside.slice(0,10).map(r=>r.label).join(', ')}${outside.length>10?`, and ${outside.length-10} more`:''}) — only the in-frame part is counted in the clear area.`);
  if(!broadcast&&clearPct<55)
    reasons.push(`Only ${clearPct}% of the frame stays clear of the overlay zones — keep faces and burned-in text in the clear area.`);
  if(broadcast)
    reasons.push('Keep action inside the 93% box and text inside the 90% (title-safe) box.');
  else if(clearPct>=55&&!outside.length&&name!=='custom')
    reasons.push(`${clearPct}% of the frame stays clear of all ${rows.length} zone(s); the largest is ${largest.label} at ${largest.areaPct}% of the frame.`);
  let verdict=reasons.some(r=>/not portrait|not landscape|outside square/.test(r))
      ?'Warning — overlay preset does not match the frame shape'
      :outside.length?'Warning — a zone extends outside the frame'
      :name==='custom'?'Warning — unrecognised overlay preset'
      :clearPct<55?'Warning — most of the frame is covered'
      :inconsistent?'Warning — inconsistent safe-zone facts'
      :'Ready — clear area measured';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${clearPct}% of the ${w}x${h} frame stays clear of all ${rows.length} ${name} zone(s), none extending outside the frame.`);
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch)
    ||(callerMode!==null
      &&callerMode!==(broadcast?'keep-inside':'obscured'))
    ||(callerLargestZone!==null&&callerLargestZone!==largest.label)
    ||(callerOutsideZones!==null
      &&(!Array.isArray(callerOutsideZones)
        ||callerOutsideZones.length!==outside.length
        ||callerOutsideZones.some((x,i)=>x!==outside[i].label)))
    ||(callerDup!==null&&callerDup!==duplicateLabels)
    ||(callerLabel!==null&&callerLabel!==labelIssues)
    ||(callerStrip!==null&&callerStrip!==extremeStrip)
    ||(callerTiny!==null&&callerTiny!==tinyFrame);
  let finalMismatch=callerMismatch;
  if(copyMismatch){inconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived safe-zone facts; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent safe-zone facts';}
  return {preset:name,width:w,height:h,inconsistentFacts:inconsistent,
    duplicateLabels,callerMismatch:finalMismatch,extremeStrip,tinyFrame,labelIssues,
    outsideCount:outside.length,
    aspectDecimal:round(ratio,4),zones:rows,zoneCount:rows.length,
    mode:broadcast?'keep-inside':'obscured',
    clearPct,obscuredPct:round(100-clearPct,1),
    clearAreaPx:Math.round(w*h*clearPct/100),
    largestZone:largest.label,largestZonePct:largest.areaPct,
    outsideZones:outside.map(r=>r.label),verdict,reasons};
}

export function safeZoneExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':cleanLine(v).slice(0,300);
  fileName=clean(fileName);generatedAt=clean(generatedAt)||null;
  const a=safeZonePlan(input);
  return reportExports({title:'Finalora V08 — Safe Zone Checker',
    tool:'Finalora V08 Safe Zone Checker',fileName,generatedAt,analysis:a,
    csv:toCsv(a.zones.map(z=>({zone:z.label,x_px:z.xPx,y_px:z.yPx,
      width_px:z.widthPx,height_px:z.heightPx,area_pct:z.areaPct,
      x_pct:z.clippedXPct,y_pct:z.clippedYPct,
      width_pct:z.clippedWidthPct,height_pct:z.clippedHeightPct,
      outside_frame:z.outsideFrame,preset:a.preset,clear_pct:a.clearPct,
      obscured_pct:a.obscuredPct,verdict:a.verdict,
      zone_count:a.zoneCount,duplicate_labels:a.duplicateLabels,
      inconsistent_facts:a.inconsistentFacts,
      caller_mismatch:a.callerMismatch,extreme_strip:a.extremeStrip,
      tiny_frame:a.tinyFrame,label_issues:a.labelIssues,
      outside_count:a.outsideCount,aspect_decimal:a.aspectDecimal,
      clear_area_px:a.clearAreaPx,mode:a.mode,
      largest_zone:a.largestZone,largest_zone_pct:a.largestZonePct})),
      ['zone','x_px','y_px','width_px','height_px','area_pct','x_pct',
       'y_pct','width_pct','height_pct','outside_frame','preset',
       'clear_pct','obscured_pct','verdict','zone_count',
       'duplicate_labels','inconsistent_facts','caller_mismatch',
       'extreme_strip','tiny_frame','label_issues','outside_count',
       'aspect_decimal','clear_area_px','mode','largest_zone','largest_zone_pct']),
    lines:[`Preset: ${a.preset} · Frame: ${a.width}x${a.height} (aspect ${a.aspectDecimal}:1)`,
      `Clear area: ${a.clearPct}% (${a.mode}, ${a.clearAreaPx} px) · Obscured: ${a.obscuredPct}%`,
      `Zones: ${a.zoneCount} · Largest: ${a.largestZone} (${a.largestZonePct}%) · Outside frame: ${a.outsideZones.length}`],
    mdLines:a.zones.map(z=>`- ${mdSafe(z.label)}: x ${z.xPx}px, y ${z.yPx}px, ${z.widthPx}×${z.heightPx}px (${z.areaPct}% of frame)`),
    limitations:'Overlay zones are approximations for composition checking; platform interfaces change and vary by device. Pixel coordinates map the in-frame percentages onto the source frame exactly; zone parts outside the frame are clipped, not counted.'});
}
