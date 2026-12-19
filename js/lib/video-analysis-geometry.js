// Video Studio analysis, lazy group (Round 30): V02 preset comparison, V03 aspect ratio.
// Moved verbatim from analysis-video.js so tools/video.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,reportExports} from './analysis-shared.js';
const cleanLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 56 pass 55 (V02/V03): string-only bidi/control-free names and
// stamps (bidi preset/crop names and numeric stamps previously
// exported raw/coerced), forged Passed:/Verdict: labels flagged.
const clean56=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim():'';
const badLabel56=v=>v!==undefined&&v!==null&&(typeof v!=='string'
  ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/^\s*(passed|verdict)\s*:/i.test(v)||v.trim().length>120);
const wholePos=v=>{const n=numOrNull(v);return n>=1?Math.round(n):null;};
// Round 69 pass 64 (V02): forged/bidi name/stamp dropped whole
// (payload never exported), capped single-line string-only.
const clean64=v=>{const t=clean56(v);
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(t)
    ?'':t.slice(0,255);};

// ---- V02 preset comparison analysis + exports ------------------------------
// rows: structured preset geometry from the UI.
// Round 34 pass 33: scale/fit/pads/fill-crop/retained are derived from
// source+preset geometry (presetFit semantics), never trusted; caller
// disagreement, fractional/absurd dimensions, duplicate/empty preset
// names and an unknown source downgrade the verdict.
// Round 69 pass 64 (V02): caller count/aspect/megapixel/
// recommended/source-known copies and per-row scalePct/scaling/
// match/exact/same-aspect/retained copies that disagree, a
// sub-16px source/preset and a forged preset name downgrade
// (previously Passed, payload exported). Row verdict stays
// ignored-not-trusted (round26 pin); derived match wins.
export function presetComparisonAnalysis(rows,{width=null,height=null,
    presetCount:callerCount=null,exactMatches:callerExact=null,
    recommendedPreset:callerRec=null,...caller}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('Rows must be a non-empty list.');
  const dim=v=>{const n=numOrNull(v);
    if(n!==null&&n>65535)throw new Error('Dimensions are implausibly large.');
    return n>=1?Math.round(n):null;};
  const frac=v=>{const n=numOrNull(v);return n!==null&&n>=1&&n!==Math.round(n);};
  const srcW=dim(width),srcH=dim(height),sourceKnown=!!(srcW&&srcH);
  let inconsistent=frac(width)||frac(height)||rows.length>200
    ||[width,height].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number')
    ||(sourceKnown&&(srcW/srcH>32||srcH/srcW>32
      ||srcW<16||srcH<16));
  const seen=new Set();
  const clean=rows.map((r,i)=>{
    const given=finite(r?.scale,`rows[${i}].scale`);
    if(given<=0)throw new Error(`rows[${i}].scale must be positive.`);
    const w=dim(r?.width),h=dim(r?.height),preset=clean64(r?.preset);
    if(frac(r?.width)||frac(r?.height)||!preset||!w||!h
      ||(w&&w<16)||(h&&h<16)
      ||badLabel56(r?.preset)
      ||[r?.width,r?.height,r?.scale].some(v=>v!==undefined
        &&v!==null&&typeof v!=='number')
      ||(w&&h&&(w/h>32||h/w>32)))inconsistent=true;
    const key=preset.normalize('NFC').toLowerCase();
    if(key&&seen.has(key))inconsistent=true;seen.add(key);
    let scale=given,derivedRet=null,fitW=dim(r?.fitW),fitH=dim(r?.fitH),
      padX=Math.max(0,Math.round(numOrNull(r?.padX)??0)),
      padY=Math.max(0,Math.round(numOrNull(r?.padY)??0)),
      fillCropW=dim(r?.fillCropW),fillCropH=dim(r?.fillCropH),
      ret=numOrNull(r?.fillRetainedPercent);
    ret=ret===null?null:round(Math.min(100,Math.max(0,ret)),1);
    if(sourceKnown&&w&&h){
      scale=Math.min(w/srcW,h/srcH);
      const dFitW=Math.max(1,Math.round(srcW*scale)),
        dFitH=Math.max(1,Math.round(srcH*scale));
      let cw=srcW,ch=Math.round(srcW/(w/h));
      if(ch>srcH){ch=srcH;cw=Math.round(srcH*(w/h));}
      cw=Math.max(1,Math.min(srcW,cw));ch=Math.max(1,Math.min(srcH,ch));
      const dRet=derivedRet=round(cw*ch/(srcW*srcH)*100,1),
        dPadX=Math.max(0,Math.round((w-dFitW)/2)),
        dPadY=Math.max(0,Math.round((h-dFitH)/2));
      if(Math.abs(given-scale)>Math.max(0.01,scale*0.01)
        ||(fitW!==null&&Math.abs(fitW-dFitW)>1)
        ||(fitH!==null&&Math.abs(fitH-dFitH)>1)
        ||(numOrNull(r?.padX)!==null&&Math.abs(padX-dPadX)>1)
        ||(numOrNull(r?.padY)!==null&&Math.abs(padY-dPadY)>1)
        ||(fillCropW!==null&&Math.abs(fillCropW-cw)>1)
        ||(fillCropH!==null&&Math.abs(fillCropH-ch)>1)
        ||(ret!==null&&Math.abs(ret-dRet)>0.2))inconsistent=true;
      fitW=dFitW;fitH=dFitH;padX=dPadX;padY=dPadY;
      fillCropW=cw;fillCropH=ch;
      // fillRetainedPercent keeps its clamped-caller meaning for
      // compatibility; derivedRetainedPercent is the geometry fact
      // used for recommendation/reasons.
      if(ret===null)ret=dRet;
    }
    const match=sourceKnown&&w&&h?(srcW===w&&srcH===h?'Exact match'
      :Math.abs(srcW/srcH-w/h)<0.01?'Same aspect, different size'
      :'Different aspect'):'Unknown';
    const scaling=scale>1.001?'upscale':scale<0.999?'downscale':'native';
    const dis64=(v,d,tol=0.11)=>v!==undefined&&v!==null
      &&(d===null||typeof v!=='number'||!Number.isFinite(v)
        ||Math.abs(v-d)>tol);
    if(dis64(r?.scalePct,round(scale*100,1))
      ||dis64(r?.derivedRetainedPercent,derivedRet,0.11)
      ||(r?.scaling!==undefined&&r.scaling!==scaling)
      ||(r?.match!==undefined&&r.match!==match)
      ||(r?.exact!==undefined
        &&r.exact!==(match==='Exact match'))
      ||(r?.sameAspect!==undefined
        &&r.sameAspect!==(match==='Exact match'
          ||match==='Same aspect, different size')))
      inconsistent=true;
    return {preset:preset||`preset ${i+1}`,width:w,height:h,
      scale:round(scale,4),scalePct:round(scale*100,1),
      scaling:scale>1.001?'upscale':scale<0.999?'downscale':'native',
      fitW,fitH,padX,padY,fillCropW,fillCropH,
      fillRetainedPercent:ret,derivedRetainedPercent:derivedRet,match};
  });
  const exact=clean.filter(r=>r.match==='Exact match');
  const sameAspect=clean.filter(r=>r.match==='Exact match'
    ||r.match==='Same aspect, different size');
  const upscale=clean.filter(r=>r.scaling==='upscale');
  const byScaleDesc=[...sameAspect].filter(r=>r.scaling!=='upscale')
    .sort((a,b)=>b.scale-a.scale);
  const byScaleAsc=[...sameAspect].sort((a,b)=>a.scale-b.scale);
  const byRetained=[...clean].sort((a,b)=>
    (b.derivedRetainedPercent??b.fillRetainedPercent??0)-(a.derivedRetainedPercent??a.fillRetainedPercent??0)
    ||Math.abs(1-a.scale)-Math.abs(1-b.scale));
  const recommended=exact[0]||byScaleDesc[0]||byScaleAsc[0]||byRetained[0];
  const reasons=[];
  if(!sourceKnown)reasons.push('Source dimensions are unknown, so preset match, bars and crop cannot be derived — caller verdicts are not trusted.');
  else if(exact.length)reasons.push(`Exact match: ${exact.slice(0,5).map(r=>r.preset).join(', ')}${exact.length>5?` … (${exact.length-5} more)`:''} — no scaling, bars or crop needed.`);
  else if(sameAspect.length)reasons.push(`No exact preset, but ${sameAspect.length} preset(s) share the source aspect ratio, so they need scaling only — no bars, no crop.`);
  else reasons.push('No preset shares the source aspect ratio: every preset needs letterbox bars (whole frame kept) or a fill-crop (frame area lost).');
  if(inconsistent)reasons.push('Caller geometry disagreed with the derived preset geometry (or a dimension/name was fractional, missing or duplicated); derived values win.');
  if(recommended.scaling==='upscale')
    reasons.push(`Even the closest preset (${recommended.preset}) needs ${recommended.scalePct}% scaling — upscaling adds no detail; a smaller native size usually looks better.`);
  reasons.push(`Recommended ${recommended.preset}: ${recommended.scaling} at ${recommended.scalePct}%, bars ${recommended.padX}/${recommended.padY}px${recommended.fillRetainedPercent!==null?`, fill retains ${recommended.derivedRetainedPercent??recommended.fillRetainedPercent}%`:''}.`);
  if(sourceKnown&&!exact.length&&!sameAspect.length&&(recommended.derivedRetainedPercent??recommended.fillRetainedPercent)!==null)
    reasons.push(`Least-crop fill is ${recommended.preset}, retaining ${recommended.derivedRetainedPercent??recommended.fillRetainedPercent}% of the source frame; check faces/text survive the centre-crop (V03 previews it).`);
  const disTop=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=(callerCount!==null
      &&callerCount!==clean.length)
    ||(callerExact!==null&&callerExact!==exact.length)
    ||(callerRec!==null&&callerRec!==recommended.preset)
    ||disTop(caller.sameAspectCount,sameAspect.length,0)
    ||disTop(caller.upscaleCount,upscale.length,0)
    ||disTop(caller.downscaleCount,
      clean.filter(r=>r.scaling==='downscale').length,0)
    ||disTop(caller.nativeCount,
      clean.filter(r=>r.scaling==='native').length,0)
    ||disTop(caller.aspectDecimal,
      sourceKnown?round(srcW/srcH,4):null)
    ||disTop(caller.megapixels,
      sourceKnown?round(srcW*srcH/1e6,2):null)
    ||disTop(caller.recommendedIndex,clean.indexOf(recommended),0)
    ||disTop(caller.recommendedScalePct,recommended.scalePct,0.11)
    ||disTop(caller.recommendedRetainedPercent,
      recommended.derivedRetainedPercent
        ??recommended.fillRetainedPercent,0.11)
    ||(caller.sourceKnown!==undefined
      &&caller.sourceKnown!==sourceKnown)
    ||'verdict' in caller||'reasons' in caller
    ||'inconsistentFacts' in caller||'callerMismatch' in caller;
  if(callerMismatch){inconsistent=true;
    reasons.push('Caller preset/exact/recommended copies disagreed with the derived rows; derived values win.');}
  const verdict=!sourceKnown?'Warning — source dimensions unknown'
    :inconsistent?'Warning — inconsistent preset geometry'
    :exact.length?'Passed — exact preset match'
    :sameAspect.length?'Ready — same-aspect preset available (scaling only)'
    :'Warning — every preset needs bars or a crop';
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: ${exact.length} exact preset(s) among ${clean.length} compared at native scale with derived geometry reconciling.`);
  return {width:srcW,height:srcH,sourceKnown,
    inconsistentFacts:inconsistent,callerMismatch,
    aspectDecimal:sourceKnown?round(srcW/srcH,4):null,
    megapixels:sourceKnown?round(srcW*srcH/1e6,2):null,
    rows:clean,presetCount:clean.length,exactMatches:exact.length,
    sameAspectCount:sameAspect.length,upscaleCount:upscale.length,
    downscaleCount:clean.filter(r=>r.scaling==='downscale').length,
    nativeCount:clean.filter(r=>r.scaling==='native').length,
    recommendedPreset:recommended.preset,
    recommendedIndex:clean.indexOf(recommended),
    recommendedScalePct:recommended.scalePct,
    recommendedRetainedPercent:recommended.derivedRetainedPercent??recommended.fillRetainedPercent,
    rowsShown:Math.min(clean.length,200),
    rowsTruncated:Math.max(0,clean.length-200),
    verdict,reasons};
}

export function presetComparisonExports(rows,{width=null,height=null,
    fileName='',generatedAt=null,...caller}={}){
  const a=presetComparisonAnalysis(rows,{width,height,...caller});
  return reportExports({title:'Finalora V02 — Resolution & Preset Comparison',
    tool:'Finalora V02 Resolution & Preset Comparison',
    fileName:clean64(fileName),
    generatedAt:clean64(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:toCsv(a.rows.slice(0,200).map((r,i)=>({preset:r.preset,width:r.width??'',
      height:r.height??'',scale_pct:r.scalePct,scaling:r.scaling,
      letterbox:r.fitW&&r.fitH?`${r.fitW}x${r.fitH}`:'',
      pad_x:r.padX,pad_y:r.padY,
      fill_crop:r.fillCropW&&r.fillCropH?`${r.fillCropW}x${r.fillCropH}`:'',
      fill_retained_pct:r.fillRetainedPercent??'',match:r.match,
      recommended:i===a.recommendedIndex,
      source_known:a.sourceKnown,inconsistent_facts:a.inconsistentFacts,
      verdict:a.verdict,derived_retained_pct:r.derivedRetainedPercent??'',
      preset_count:a.presetCount,exact_matches:a.exactMatches,
      recommended_preset:a.recommendedPreset,
      caller_mismatch:a.callerMismatch,
      source_megapixels:a.megapixels??'',
      same_aspect_count:a.sameAspectCount,
      upscale_count:a.upscaleCount,downscale_count:a.downscaleCount,
      native_count:a.nativeCount,source_aspect:a.aspectDecimal??'',
      recommended_scale_pct:a.recommendedScalePct,
      recommended_retained_pct:a.recommendedRetainedPercent??'',
      rows_shown:a.rowsShown,rows_truncated:a.rowsTruncated})),
      ['preset','width','height','scale_pct','scaling','letterbox',
       'pad_x','pad_y','fill_crop','fill_retained_pct','match','recommended',
       'source_known','inconsistent_facts','verdict','derived_retained_pct',
       'preset_count','exact_matches','recommended_preset',
       'caller_mismatch','source_megapixels','same_aspect_count',
       'upscale_count','downscale_count','native_count','source_aspect',
       'recommended_scale_pct','recommended_retained_pct',
       'rows_shown','rows_truncated']),
    extra:{rows:a.rows.slice(0,200)},
    lines:[`Source: ${a.width??'—'}x${a.height??'—'} (${a.megapixels??'—'} MP, aspect ${a.aspectDecimal??'—'}:1)`,
      `Presets: ${a.presetCount} · exact ${a.exactMatches} · same-aspect ${a.sameAspectCount} · up ${a.upscaleCount} · down ${a.downscaleCount} · native ${a.nativeCount}`,
      `Recommended: ${a.recommendedPreset} (${a.recommendedScalePct}% scale, fill retains ${a.recommendedRetainedPercent??'—'}%)`],
    limitations:'Geometry only — no video is re-encoded here. Presets are preparation guidance, not platform policy. Upscaling cannot invent detail.'});
}

// ---- Round 17 pass 16: V03 aspect ratio + V11 size estimate --------------
// Measured geometry / entered bitrates; sizes are labelled estimates.
// Pass 27: V03 retained share is derived from crop area when crop
// dimensions are supplied (a caller percentage cannot hide loss);
// V11 shares/utilisation are derived and a zero-bitrate estimate is
// a warning, never a ready 0-byte file.
// Round 48 pass 47 (V03): non-number frame/crop facts (string
// and boolean dimensions previously Passed), control-char or
// non-string crop names, a crop whose dimensions contradict
// the ratio in its name (100x100 named 16:9), a retained lie
// over 0.2 points, and a sub-16px frame downgrade; retained
// pixels and mean retained derived; name/stamp string-only.
// Round 37 pass 36 (V03): whole-pixel floor, absurd frame refused,
// caller retained % cross-checked against crop area or, with no crop
// dimensions, against the ratio named in the crop (a "9:16" crop of a
// 16:9 frame cannot retain 100%); oversize/duplicate/unverifiable
// crops are inconsistent and downgrade an exact-frame Passed.
// Round 66 pass 61 (V03): caller megapixel/orientation/ratio/
// worst/lossless copies and per-crop cropped/pixel/flag lies
// downgrade (previously Passed); forged crop names and forged
// name/stamp labels are dropped, not exported with their payload.
const clean61=v=>{const t=clean56(v);
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(t)
    ?'':t;};
export function aspectRatioAnalysis({width,height,crops=[],
    cropCount:callerCount=null,bestCrop:callerBest=null,
    bestRetainedPercent:callerBestPct=null,
    meanRetainedPercent:callerMean=null,...caller}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height');
  const w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(w<1||h<1)throw new Error('width and height must be positive.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('Frame dimensions are implausibly large.');
  if(!Array.isArray(crops)||!crops.length)
    throw new Error('crops must be a non-empty list.');
  if(crops.length>100)throw new Error('crops list is implausibly large.');
  let inconsistent=wRaw!==w||hRaw!==h
    ||typeof width!=='number'||typeof height!=='number'
    ||w<16||h<16||w>16384||h>16384||w*h>67108864
    ||w/h>32||h/w>32;
  const names=new Set();
  const rows=crops.map((c,i)=>{
    const cwRaw=numOrNull(c?.width),chRaw=numOrNull(c?.height);
    if(cwRaw!==null&&cwRaw!==Math.floor(cwRaw)
      ||chRaw!==null&&chRaw!==Math.floor(chRaw))inconsistent=true;
    const cw=cwRaw>=1?Math.floor(cwRaw):null,
      ch=chRaw>=1?Math.floor(chRaw):null;
    if([c?.width,c?.height,c?.retainedPercent].some(v=>
        v!==null&&v!==undefined&&typeof v!=='number')
      ||badLabel56(c?.name))
      inconsistent=true;
    const name=clean61(c?.name).slice(0,120)||`crop ${i+1}`;
    if(names.has(name.normalize('NFC').toLowerCase()))
      inconsistent=true;
    names.add(name.normalize('NFC').toLowerCase());
    const claimed=numOrNull(c?.retainedPercent);
    let retained,derived=false;
    if(cw&&ch){retained=Math.min(100,cw*ch/(w*h)*100);derived=true;
      if(cw>w||ch>h)inconsistent=true;
      if(claimed!==null&&Math.abs(claimed-retained)>0.2)
        inconsistent=true;
      const m=/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(name);
      if(m&&Number(m[2])>0){
        const target=Number(m[1])/Number(m[2]);
        if(Math.abs(cw/ch-target)/target>0.03)inconsistent=true;}}
    else{
      const m=/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(name);
      const target=m?Number(m[1])/Number(m[2]):null;
      if(target>0){const actual=w/h;
        retained=Math.min(actual,target)/Math.max(actual,target)*100;
        derived=true;
        if(claimed!==null&&Math.abs(claimed-retained)>0.2)
          inconsistent=true;}
      else{retained=finite(c?.retainedPercent,
          `crops[${i}].retainedPercent`);
        inconsistent=true;}
      if(retained<0||retained>100)
        throw new Error(`crops[${i}].retainedPercent must be 0-100.`);
    }
    const retainedPct=round(retained,1);
    if([['croppedPercent',round(100-retained,1)],
        ['retainedPixels',cw&&ch?cw*ch:Math.round(w*h*retained/100)]]
        .some(([k,d])=>c?.[k]!==undefined&&c?.[k]!==null
          &&(typeof c[k]!=='number'||Math.abs(c[k]-d)>0.2))
      ||(c?.oversize!==undefined
        &&c.oversize!==!!(cw&&ch&&(cw>w||ch>h)))
      ||(c?.retainedDerived!==undefined
        &&c.retainedDerived!==derived))inconsistent=true;
    return {name,width:cw,height:ch,retainedDerived:derived,
      oversize:!!(cw&&ch&&(cw>w||ch>h)),
      retainedPercent:round(retained,1),
      retainedPixels:cw&&ch?cw*ch:Math.round(w*h*retained/100),
      croppedPercent:round(100-retained,1)};});
  const actual=w/h;
  const standards=[['16:9',16/9],['9:16',9/16],['1:1',1],['4:5',4/5],
    ['4:3',4/3],['21:9',21/9],['2.39:1',2.39]];
  const [closestName,closestRatio]=standards.reduce((a,b)=>
    Math.abs(b[1]-actual)<Math.abs(a[1]-actual)?b:a);
  const offByPercent=round(Math.abs(actual-closestRatio)/closestRatio*100,2);
  const bestCrop=rows.reduce((a,b)=>b.retainedPercent>a.retainedPercent?b:a);
  const worstCrop=rows.reduce((a,b)=>b.retainedPercent<a.retainedPercent?b:a);
  const gcd=(a,b)=>b?gcd(b,a%b):a,g=gcd(w,h);
  const exactRatio=w/g<=100&&h/g<=100?`${w/g}:${h/g}`:null;
  const lossless=rows.filter(r=>r.retainedPercent>=99.95).length;
  const reasons=[`Closest common ratio is ${closestName}, ${offByPercent}% off the measured ${round(actual,4)}:1 frame.`,
    `Least-loss centre-crop is ${bestCrop.name}, retaining ${bestCrop.retainedPercent}% of the frame; the heaviest listed crop (${worstCrop.name}) retains ${worstCrop.retainedPercent}%.`];
  if(lossless)reasons.push(`${lossless} listed crop(s) retain the whole frame, so no picture area is discarded for those ratios.`);
  if(rows.some(r=>r.oversize))
    reasons.push('A listed crop is larger than the source frame — retained share is capped at 100% and that crop cannot be a centre-crop of this frame.');
  if(bestCrop.retainedPercent<70)
    reasons.push('Every listed centre-crop discards over 30% of the frame — check faces and text survive the retained area, or pad instead of cropping.');
  const meanRetained=round(rows.reduce((s,r)=>
    s+r.retainedPercent,0)/rows.length,1);
  const callerMismatch=(callerCount!==null
      &&callerCount!==rows.length)
    ||(callerBest!==null&&callerBest!==bestCrop.name)
    ||(callerBestPct!==null
      &&Math.abs(callerBestPct-bestCrop.retainedPercent)>0.05)
    ||(callerMean!==null&&Math.abs(callerMean-meanRetained)>0.05);
  const callerMismatch61=['verdict','reasons','inconsistentFacts']
      .some(k=>k in caller)
    ||[['megapixels',round(w*h/1e6,2)],['aspectDecimal',round(actual,4)],
      ['offByPercent',offByPercent],['framePixels',w*h],
      ['worstRetainedPercent',worstCrop.retainedPercent],
      ['losslessCrops',lossless],
      ['oversizeCrops',rows.filter(r=>r.oversize).length],
      ['unverifiedCrops',rows.filter(r=>!r.retainedDerived).length]]
      .some(([k,d])=>caller[k]!==undefined
        &&(typeof caller[k]!=='number'
          ||Math.abs(caller[k]-d)>0.011))
    ||[['orientation',w>h?'Landscape':w<h?'Portrait':'Square'],
      ['exactRatio',exactRatio],['closestRatio',closestName],
      ['worstCrop',worstCrop.name]]
      .some(([k,d])=>caller[k]!==undefined&&caller[k]!==d);
  if(callerMismatch||callerMismatch61)inconsistent=true;
  if(inconsistent)
    reasons.push('Some crop facts are inconsistent (fractional, oversize, duplicate, unverifiable, bidi/forged-labelled, an absurd/strip frame, caller copies disagreeing, or a retained share that disagrees with the geometry); derived shares are reported.');
  if(!inconsistent&&bestCrop.retainedPercent>=70&&offByPercent<2)
    reasons.push(`Passed: the least-loss crop (${bestCrop.name}) retains ${bestCrop.retainedPercent}% of the measured frame.`);
  return {width:w,height:h,aspectDecimal:round(actual,4),exactRatio,
    megapixels:round(w*h/1e6,2),
    orientation:w>h?'Landscape':w<h?'Portrait':'Square',
    closestRatio:closestName,offByPercent,crops:rows,cropCount:rows.length,
    bestCrop:bestCrop.name,bestRetainedPercent:bestCrop.retainedPercent,
    worstCrop:worstCrop.name,worstRetainedPercent:worstCrop.retainedPercent,
    losslessCrops:lossless,inconsistentFacts:inconsistent,
    oversizeCrops:rows.filter(r=>r.oversize).length,
    meanRetainedPercent:meanRetained,
    callerMismatch:callerMismatch||callerMismatch61,
    framePixels:w*h,
    unverifiedCrops:rows.filter(r=>!r.retainedDerived).length,
    verdict:inconsistent?'Warning — inconsistent crop facts'
      :offByPercent<0.1?`Passed — exact ${closestName} frame`
      :offByPercent<2?`Ready — within 2% of ${closestName}`
      :'Warning — non-standard aspect ratio',reasons};
}
export function aspectRatioExports(input,{fileName='',generatedAt=null}={}){
  fileName=clean61(fileName).slice(0,255);
  const a=aspectRatioAnalysis(input);
  return reportExports({title:'Finalora V03 — Aspect Ratio',
    tool:'Finalora V03 Aspect Ratio',fileName,
    generatedAt:clean61(generatedAt).slice(0,64)||null,analysis:a,
    csv:toCsv(a.crops.map(c=>({target_ratio:c.name,crop_width:c.width??'',
      crop_height:c.height??'',retained_pct:c.retainedPercent,
      retained_pixels:c.retainedPixels,
      mean_retained_pct:a.meanRetainedPercent,
      frame_pixels:a.framePixels,
      cropped_pct:c.croppedPercent,retained_derived:c.retainedDerived,
      source_width:a.width,source_height:a.height,oversize:c.oversize,
      closest_ratio:a.closestRatio,off_by_pct:a.offByPercent,
      inconsistent_facts:a.inconsistentFacts,
      verdict:a.verdict,crop_count:a.cropCount,
      best_crop:a.bestCrop,worst_retained_pct:a.worstRetainedPercent,
      caller_mismatch:a.callerMismatch,
      worst_crop:a.worstCrop,lossless_crops:a.losslessCrops,
      oversize_crops:a.oversizeCrops,
      unverified_crops:a.unverifiedCrops,
      orientation:a.orientation,megapixels:a.megapixels})),
      ['target_ratio','crop_width','crop_height','retained_pct',
       'retained_pixels','mean_retained_pct','frame_pixels',
       'cropped_pct','retained_derived','source_width','source_height',
       'closest_ratio','off_by_pct','oversize','inconsistent_facts',
       'verdict','crop_count','best_crop','worst_retained_pct',
       'caller_mismatch','worst_crop','lossless_crops',
       'oversize_crops','unverified_crops','orientation',
       'megapixels']),
    lines:[`Frame: ${a.width}x${a.height} (${a.aspectDecimal}:1, ${a.orientation}, ${a.megapixels} MP)`,
      `Closest common ratio: ${a.closestRatio} (${a.offByPercent}% off) · Exact reduced ratio: ${a.exactRatio||'—'}`,
      `Best crop: ${a.bestCrop} (${a.bestRetainedPercent}% retained) · Worst: ${a.worstCrop} (${a.worstRetainedPercent}%)`],
    limitations:'Centre-crop geometry only — Finalora does not re-encode video here. Retained share is area geometry derived from crop dimensions when supplied; it does not judge whether faces or text survive the crop.'});
}
