// Document Studio analysis, lazy group (Round 29): D06 image-to-PDF, D07 page preview, D08 page images.
// Moved verbatim from analysis-document.js so tools/document.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,strOrEmpty,PAGE_SIZES,WINDOWS_RESERVED,mdSafe,metricCsv,reportExports} from './analysis-shared.js';

// Round 26 pass 25 (D07): capped is derived from requested vs used
// scale (a caller flag cannot hide it), hostile scale/DPI/pixel facts
// are refused, rotation + actual canvas pixels are measured facts
// when the handler supplies them. Page/render facts only — never
// document text content.
// Round 64 pass 59 (D07): caller size-name/orientation/position/
// mm/inch/aspect/DPI/expected-pixel/area/diagonal/scale/MP/RGBA
// copies that disagree and an extreme-strip page (over 100:1)
// downgrade (previously Ready at usable DPI); forged/bidi name
// and stamp stripped/capped. Render facts only, never text.
// Round 76 pass 71 (D07): caller verdict/reasons/flag/strip
// copies that disagree, a used scale above the requested
// scale, and forged/bidi/control warning entries downgrade
// (previously Ready); forged/bidi/control name/stamp drop
// whole (SECRET previously exported). Render facts only.
// Round 47 pass 46 (D07): non-number page/render facts (string and
// boolean facts previously Ready), a fractional or over-360
// rotation, a sub-10pt page or over-10x scale (1x1pt at 7200 DPI
// previously Ready) and caller capped/warnings that disagree with
// the derived cap downgrade; pixel-area/RGBA-MiB facts derived.
export function pagePreviewAnalysis({page,total,pageWidthPt,pageHeightPt,
    requestedScale=null,scale,widthPx,heightPx,dpi,rotation=null,
    canvasWidthPx=null,canvasHeightPx=null,capped:callerCapped=null,
    warnings=null,namedSize:callerNamed=null,
    orientation:callerOrientation=null,
    pagesBefore:callerBefore=null,pagesAfter:callerAfter=null,
    pagePositionPct:callerPosition=null,widthMm:callerWidthMm=null,
    heightMm:callerHeightMm=null,widthIn:callerWidthIn=null,
    heightIn:callerHeightIn=null,aspectDecimal:callerAspect=null,
    derivedDpi:callerDerivedDpi=null,
    expectedWidthPx:callerExpW=null,expectedHeightPx:callerExpH=null,
    tooLarge:callerTooLarge=null,renderPixels:callerRenderPx=null,
    megapixels:callerMp=null,renderRgbaBytes:callerRgbaBytes=null,
    renderRgbaMiB:callerRgbaMiB=null,pageAreaPt2:callerArea=null,
    diagonalMm:callerDiagonal=null,scalePct:callerScalePct=null,
    canvasPixels:callerCanvasPx=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    callerTotalsDisagree:callerTotalsCopy=null,
    extremeStrip:callerStrip=null,
    stripAspect:callerStripAspect=null}={}){
  const pgRaw=finite(page,'page'),tRaw=finite(total,'total'),
    wRaw=finite(widthPx,'widthPx'),hRaw=finite(heightPx,'heightPx');
  const pg=Math.floor(pgRaw),t=Math.floor(tRaw),
    pw=finite(pageWidthPt,'pageWidthPt'),ph=finite(pageHeightPt,'pageHeightPt'),
    sc=finite(scale,'scale'),wpx=Math.floor(wRaw),
    hpx=Math.floor(hRaw),d=finite(dpi,'dpi');
  if(t<1||pg<1||pg>t)throw new Error(`page must be between 1 and ${t}.`);
  if(pw<=0||ph<=0)throw new Error('Page size must be positive.');
  if(sc<=0||d<=0||wpx<1||hpx<1)
    throw new Error('Render scale, DPI and pixel size must be positive.');
  const req=numOrNull(requestedScale);
  if(req!==null&&req<=0)throw new Error('requestedScale must be positive.');
  const capped=req!==null&&req>sc+0.0005;
  const rotRaw=numOrNull(rotation);
  const rot=rotRaw===null?null:((Math.round(rotRaw)%360)+360)%360;
  const rotationDeg=rot!==null&&rot%90===0?rot:null;
  const cw=numOrNull(canvasWidthPx),ch=numOrNull(canvasHeightPx);
  const canvasW=cw!==null&&cw>=1?Math.floor(cw):null,
    canvasH=ch!==null&&ch>=1?Math.floor(ch):null;
  // Round 38 pass 37: DPI and pixel size are cross-checked against
  // scale x page points (9999 DPI on a 10x10 render previously
  // passed Ready); fractional/absurd page facts, a non-right-angle
  // rotation and a one-sided canvas are inconsistent, and a render
  // over the handler's 32 MP guard fails.
  const expW=pw*sc,expH=ph*sc,derivedDpi=72*sc;
  const off=(v,exp)=>Math.abs(v-exp)>Math.max(2,exp*0.01);
  const tooLarge=wpx*hpx>32*1024*1024;
  const callerTotalsDisagree=(callerCapped!==null
      &&callerCapped!==undefined
      &&(typeof callerCapped!=='boolean'||callerCapped!==capped))
    ||(warnings!==null&&warnings!==undefined
      &&(!Array.isArray(warnings)
        ||(capped&&warnings.length===0)
        ||(!capped&&warnings.length>0)
        ||warnings.some(w=>typeof w!=='string'
          ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(w)
          ||/^\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(w))));
  const inconsistent=pgRaw!==pg||tRaw!==t||wRaw!==wpx||hRaw!==hpx
    ||[page,total,pageWidthPt,pageHeightPt,scale,widthPx,heightPx,dpi]
      .some(v=>typeof v!=='number')
    ||[requestedScale,rotation,canvasWidthPx,canvasHeightPx]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number')
    ||(rotRaw!==null&&(rotRaw!==Math.round(rotRaw)
      ||Math.abs(rotRaw)>360))
    ||pw<10||ph<10||sc>10||derivedDpi>720
    ||(req!==null&&req+0.0005<sc)
    ||callerTotalsDisagree
    ||t>100000||pw>14400||ph>14400
    ||Math.abs(d-derivedDpi)>2||off(wpx,expW)||off(hpx,expH)
    ||(rotRaw!==null&&rotationDeg===null)
    ||(canvasWidthPx!==null&&canvasWidthPx!==undefined)
      !==(canvasHeightPx!==null&&canvasHeightPx!==undefined)
    ||(cw!==null&&(cw<1||cw!==Math.floor(cw)))
    ||(ch!==null&&(ch<1||ch!==Math.floor(ch)))
    ||(canvasW!==null&&canvasH!==null
      &&(off(canvasW,wpx)||off(canvasH,hpx)));
  const match=PAGE_SIZES.find(([,a,b])=>
    (Math.abs(pw-a)<=3&&Math.abs(ph-b)<=3)
    ||(Math.abs(pw-b)<=3&&Math.abs(ph-a)<=3));
  const extremeStrip=Math.max(pw,ph)/Math.min(pw,ph)>100;
  const dis64=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=dis64(callerBefore,pg-1,0)
    ||dis64(callerAfter,t-pg,0)
    ||dis64(callerPosition,round(pg/t*100,1),0.11)
    ||dis64(callerWidthMm,round(pw*25.4/72,1),0.11)
    ||dis64(callerHeightMm,round(ph*25.4/72,1),0.11)
    ||dis64(callerWidthIn,round(pw/72,2),0.011)
    ||dis64(callerHeightIn,round(ph/72,2),0.011)
    ||dis64(callerAspect,round(pw/ph,4),0.00011)
    ||dis64(callerDerivedDpi,round(derivedDpi,1),0.11)
    ||dis64(callerExpW,Math.round(expW),0)
    ||dis64(callerExpH,Math.round(expH),0)
    ||dis64(callerRenderPx,wpx*hpx,0)
    ||dis64(callerMp,round(wpx*hpx/1e6,2),0.006)
    ||dis64(callerRgbaBytes,wpx*hpx*4,0)
    ||dis64(callerRgbaMiB,round(wpx*hpx*4/1048576,3),0.0011)
    ||dis64(callerArea,round(pw*ph,1),0.11)
    ||dis64(callerDiagonal,round(Math.hypot(pw,ph)*25.4/72,1),0.11)
    ||dis64(callerScalePct,round(sc*100,1),0.11)
    ||dis64(callerCanvasPx,canvasW!==null&&canvasH!==null
      ?canvasW*canvasH:null,0)
    ||(callerNamed!==null&&callerNamed!==undefined
      &&callerNamed!==(match?match[0]:'Custom / unrecognised'))
    ||(callerOrientation!==null&&callerOrientation!==undefined
      &&callerOrientation!==(pw>ph?'landscape'
        :pw<ph?'portrait':'square'))
    ||(callerTooLarge!==null&&callerTooLarge!==undefined
      &&(typeof callerTooLarge!=='boolean'
        ||callerTooLarge!==tooLarge));
  const inconsistent64=inconsistent||callerMismatch||extremeStrip;
  const reasons=[`Page ${pg} of ${t} is ${round(pw,1)}x${round(ph,1)} pt (${round(pw*25.4/72,1)}x${round(ph*25.4/72,1)} mm, ${match?match[0]:'custom size'}), rendered at ${wpx}x${hpx} px, about ${Math.round(d)} DPI.`];
  if(capped)reasons.push(`Scale was reduced from ${round(req,3)} to ${sc} to stay within the render-size guard for this page.`);
  else if(req!==null)reasons.push(`Requested scale ${round(req,3)} was used in full — the render-size guard did not reduce it.`);
  if(d<72)reasons.push('Below 72 DPI the preview is screen-only; text will look soft and it is not a print proof.');
  else if(d>=144)reasons.push('At 144 DPI or more, fine text and line art are usually legible in the preview; it is still not a print proof.');
  else reasons.push('At 72–143 DPI the preview is readable on screen; zoom in before judging fine detail, and do not treat it as a print proof.');
  if(!match)reasons.push('Page size does not match a standard A/Letter size; check print scaling.');
  if(rotationDeg)reasons.push(`Page rotation is ${rotationDeg}° — the preview viewport already applies it, so width/height above are the displayed orientation.`);
  if(canvasW!==null&&canvasH!==null&&(canvasW!==wpx||canvasH!==hpx))
    reasons.push(`Actual canvas is ${canvasW}x${canvasH} px (viewport rounding), versus the ${wpx}x${hpx} px plan.`);
  if(tooLarge)reasons.push('Render exceeds the 32 MP preview guard and cannot render here — reduce the scale.');
  if(callerTotalsDisagree)reasons.push('Caller capped/warnings facts disagree with the derived render cap; the derived cap above replaces them and warning text is not exported.');
  if(extremeStrip)reasons.push('Page is an extreme strip (over 100:1) — check the page box before treating the preview as a usable page.');
  if(callerMismatch)reasons.push('Caller preview summary copies disagree with the derived page/render facts; derived values above replace them.');
  if(inconsistent64)reasons.push(`Some preview facts are inconsistent (DPI/pixels do not match scale ${sc} on this page: expected about ${Math.round(expW)}x${Math.round(expH)} px at ${Math.round(derivedDpi)} DPI, or non-number/fractional/absurd page facts).`);
  let verdict=capped?'Warning — render scale was capped'
      :tooLarge?'Failed — render exceeds the preview guard'
      :d<72?'Warning — below 72 DPI, screen-only preview'
      :inconsistent64?'Warning — inconsistent preview facts'
      :'Ready — preview render plan is sound';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: page ${pg} of ${t} renders at ${wpx}x${hpx} px matching scale ${sc} (about ${Math.round(derivedDpi)} DPI) within the preview guard.`);
  const verdictMismatch=(callerVerdict!==null
      &&callerVerdict!==undefined&&callerVerdict!==verdict)
    ||(callerReasons!==null&&callerReasons!==undefined
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||[callerInc,callerMismatchCopy,callerTotalsCopy,callerStrip]
      .some((v,i)=>v!==null&&v!==undefined
        &&(typeof v!=='boolean'
          ||v!==[inconsistent64,callerMismatch,
            callerTotalsDisagree,extremeStrip][i]))
    ||dis64(callerStripAspect,
      round(Math.max(pw,ph)/Math.min(pw,ph),2),0.011);
  let inconsistentFinal=inconsistent64;
  if(verdictMismatch){inconsistentFinal=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag/strip copies disagreed with the derived page/render facts; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent preview facts';}
  return {page:pg,total:t,pagesBefore:pg-1,pagesAfter:t-pg,
    pagePositionPct:round(pg/t*100,1),
    pageWidthPt:round(pw,1),pageHeightPt:round(ph,1),
    widthMm:round(pw*25.4/72,1),heightMm:round(ph*25.4/72,1),
    widthIn:round(pw/72,2),heightIn:round(ph/72,2),
    aspectDecimal:round(pw/ph,4),
    namedSize:match?match[0]:'Custom / unrecognised',
    orientation:pw>ph?'landscape':pw<ph?'portrait':'square',
    rotationDeg,requestedScale:req===null?null:round(req,3),
    scale:sc,capped,widthPx:wpx,heightPx:hpx,
    canvasWidthPx:canvasW,canvasHeightPx:canvasH,dpi:Math.round(d),
    derivedDpi:round(derivedDpi,1),
    expectedWidthPx:Math.round(expW),expectedHeightPx:Math.round(expH),
    tooLarge,inconsistentFacts:inconsistentFinal,callerTotalsDisagree,
    callerMismatch:callerMismatch||verdictMismatch,extremeStrip,
    stripAspect:round(Math.max(pw,ph)/Math.min(pw,ph),2),
    renderPixels:wpx*hpx,renderRgbaMiB:round(wpx*hpx*4/1048576,3),
    pageAreaPt2:round(pw*ph,1),
    diagonalMm:round(Math.hypot(pw,ph)*25.4/72,1),
    scalePct:round(sc*100,1),
    canvasPixels:canvasW!==null&&canvasH!==null
      ?canvasW*canvasH:null,
    megapixels:round(wpx*hpx/1e6,2),renderRgbaBytes:wpx*hpx*4,
    verdict,reasons};
}
export function pagePreviewExports(input,{fileName='',generatedAt=null}={}){
  const a=pagePreviewAnalysis(input);
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ?'':v.replace(/[\r\n\t]+/g,' ').trim().slice(0,300);
  return reportExports({title:'Finalora D07 — Page Preview',
    tool:'Finalora D07 Page Preview',fileName:clean(fileName),
    generatedAt:clean(generatedAt).slice(0,64)||null,
    analysis:a,
    csv:metricCsv([['page',a.page],['total_pages',a.total],
      ['pages_before',a.pagesBefore],
      ['pages_after',a.pagesAfter],['page_position_pct',a.pagePositionPct],
      ['page_width_pt',a.pageWidthPt],['page_height_pt',a.pageHeightPt],
      ['width_mm',a.widthMm],['height_mm',a.heightMm],
      ['width_in',a.widthIn],['height_in',a.heightIn],
      ['aspect_decimal',a.aspectDecimal],['named_size',a.namedSize],
      ['orientation',a.orientation],['rotation_deg',a.rotationDeg],
      ['requested_scale',a.requestedScale],['scale',a.scale],
      ['capped',a.capped],['width_px',a.widthPx],['height_px',a.heightPx],
      ['canvas_width_px',a.canvasWidthPx],
      ['canvas_height_px',a.canvasHeightPx],['dpi',a.dpi],
      ['derived_dpi',a.derivedDpi],
      ['expected_width_px',a.expectedWidthPx],
      ['expected_height_px',a.expectedHeightPx],
      ['too_large',a.tooLarge],
      ['inconsistent_facts',a.inconsistentFacts],
      ['megapixels',a.megapixels],['render_rgba_bytes',a.renderRgbaBytes],
      ['render_pixels',a.renderPixels],
      ['render_rgba_mib',a.renderRgbaMiB],
      ['page_area_pt2',a.pageAreaPt2],['diagonal_mm',a.diagonalMm],
      ['scale_pct',a.scalePct],['canvas_pixels',a.canvasPixels],
      ['caller_totals_disagree',a.callerTotalsDisagree],
      ['caller_mismatch',a.callerMismatch],
      ['extreme_strip',a.extremeStrip],
      ['strip_aspect',a.stripAspect],
      ['verdict',a.verdict]]),
    lines:[`Page ${a.page} of ${a.total}: ${a.namedSize} ${a.orientation}, ${a.pageWidthPt}x${a.pageHeightPt} pt (${a.widthMm}x${a.heightMm} mm)`,
      `Render: ${a.widthPx}x${a.heightPx} px (${a.megapixels} MP, ${a.renderRgbaBytes} RGBA bytes) at about ${a.dpi} DPI, scale ${a.scale}${a.capped?' (capped)':''}`,
      `Rotation: ${a.rotationDeg===null?'not reported':a.rotationDeg+'°'} · Actual canvas: ${a.canvasWidthPx===null?'not reported':a.canvasWidthPx+'x'+a.canvasHeightPx+' px'} · Diagonal: ${a.diagonalMm} mm · RGBA: ${a.renderRgbaMiB} MiB`],
    limitations:'Preview page/render facts only; no document text content is included. Document scripts are not executed by the preview, and DPI here describes the render, not the resolution of images embedded in the PDF. RGBA bytes are the uncompressed canvas size, not the PNG file size.'});
}
// ---- Round 19 pass 18: D06 / D08 / D11 --------------------------------------
// D06/D08 verdicts consume the handler's own measured plan facts
// (imagePageLayout / pageExportPlan in tools/document.js) so the analysis
// cannot diverge from the export; D11 consumes inventoried rows + hashes.
// Round 34 pass 33 (D06): option enums/margin validated, names
// single-line, scale/aspect/overflow-crop derived from placed
// geometry; caller crop/upscale flags can add but never hide the
// derived facts, and disagreements downgrade the verdict.
// Round 73 pass 68 (D06, owed from pass 67): caller verdict/
// reasons/flag/scale-summary copies that disagree, a page size
// that is not the named size (either orientation) or the fit
// size, and traversal/reserved page names downgrade (previously
// Ready); forged/bidi/control page/unreadable names and stamp
// drop whole (SECRET previously exported); page/unreadable
// lists bounded with true counts. No document text exported.
// Round 53 pass 52 (D06): non-string/bidi/control/forged/over-long
// page and unreadable names, string page geometry, a non-boolean
// upscaled flag, a string margin and caller page/crop/upscale
// counts that disagree downgrade (previously Ready, bidi/long
// names exported raw, reason name lists unbounded); unbounded
// page/unreadable lists throw; stamp string-only bidi-free.
// Names/geometry only — no document text is read or exported.
export function imagePdfAnalysis({pages=[],unreadable=[],pageSize='a4',
    orientation='auto',fitMode='fit',margin=36,background='white',
    pageCount:callerPageCount=null,croppedCount:callerCropped=null,
    upscaledCount:callerUpscaled=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    unreadableCount:callerUnreadable=null,
    maxCropPct:callerMaxCrop=null,maxScalePct:callerMaxScale=null,
    averageScalePct:callerAvgScale=null,
    minScalePct:callerMinScale=null,
    totalSourcePixels:callerPixels=null,
    nameIssueCount:callerNameIssues=null,
    duplicateNames:callerDupNames=null}={}){
  if(!Array.isArray(pages))throw new Error('pages must be a list.');
  if(!Array.isArray(unreadable))throw new Error('unreadable must be a list.');
  if(pages.length>100000||unreadable.length>100000)
    throw new Error('pages/unreadable list is implausibly large.');
  if(!pages.length&&!unreadable.length)
    throw new Error('pages must be a non-empty list.');
  const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
  const nameBad=v=>typeof v!=='string'||v.length>255
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ||v.includes('/')||v.includes('\\')
    ||WINDOWS_RESERVED.test(v.trim());
  const cleanName=v=>nameBad(v)?'':v.trim().slice(0,255);
  let nameIssueCount=0;
  const optionBad=[pageSize,orientation,fitMode,background]
    .some(v=>typeof v!=='string'
      ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v));
  pageSize=oneLine(pageSize).toLowerCase();
  orientation=oneLine(orientation).toLowerCase();
  fitMode=oneLine(fitMode).toLowerCase();
  background=oneLine(background).toLowerCase();
  const marginN=numOrNull(margin);
  let inconsistent=!['a4','letter','a5','legal','fit'].includes(pageSize)
    ||!['auto','portrait','landscape'].includes(orientation)
    ||!['fit','fill'].includes(fitMode)
    ||!['white','black','none'].includes(background)
    ||typeof margin!=='number'||optionBad
    ||[callerPageCount,callerCropped,callerUpscaled]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number')
    ||marginN===null||marginN<0||marginN>288;
  const marginPt=marginN===null?36:Math.min(288,Math.max(0,marginN));
  const seen=new Set(),duplicateNames=[];
  const rows=pages.map((p,i)=>{
    const num=(v,label)=>{const n=finite(v,`pages[${i}].${label}`);
      if(n<=0)throw new Error(`pages[${i}].${label} must be positive.`);
      return n;};
    const imgWidth=num(p?.imgWidth,'imgWidth'),
      imgHeight=num(p?.imgHeight,'imgHeight');
    if(imgWidth>65535||imgHeight>65535)
      throw new Error(`pages[${i}] image dimensions are implausibly large.`);
    if(imgWidth!==Math.floor(imgWidth)||imgHeight!==Math.floor(imgHeight))
      inconsistent=true;
    const pageWidthPt=round(num(p?.pageWidthPt,'pageWidthPt'),1),
      pageHeightPt=round(num(p?.pageHeightPt,'pageHeightPt'),1),
      placedWidthPt=round(num(p?.placedWidthPt,'placedWidthPt'),1),
      placedHeightPt=round(num(p?.placedHeightPt,'placedHeightPt'),1);
    if([p?.imgWidth,p?.imgHeight,p?.pageWidthPt,p?.pageHeightPt,
        p?.placedWidthPt,p?.placedHeightPt,p?.scalePct]
        .some(v=>typeof v!=='number')
      ||(p?.croppedPct!==undefined&&p?.croppedPct!==null
        &&typeof p.croppedPct!=='number')
      ||(p?.upscaled!==undefined&&typeof p.upscaled!=='boolean'))
      inconsistent=true;
    const givenScale=finite(p?.scalePct,`pages[${i}].scalePct`);
    const scalePct=round(placedWidthPt/imgWidth*100,1);
    const scaleYPct=round(placedHeightPt/imgHeight*100,1);
    if(Math.abs(givenScale-scalePct)>1
      ||Math.abs(scalePct-scaleYPct)>Math.max(1,scalePct*0.02))
      inconsistent=true;
    const availW=pageWidthPt-marginPt*2,availH=pageHeightPt-marginPt*2;
    if(availW<=0||availH<=0)inconsistent=true;
    const named={a4:[595,842],letter:[612,792],a5:[420,595],
      legal:[612,1008]}[pageSize];
    const dimsOk=pageSize==='fit'
      ?Math.abs(pageWidthPt-(imgWidth+marginPt*2))<=1
        &&Math.abs(pageHeightPt-(imgHeight+marginPt*2))<=1
      :named&&((Math.abs(pageWidthPt-named[0])<=1
          &&Math.abs(pageHeightPt-named[1])<=1)
        ||(Math.abs(pageWidthPt-named[1])<=1
          &&Math.abs(pageHeightPt-named[0])<=1));
    if(!dimsOk)inconsistent=true;
    const visible=availW>0&&availH>0
      ?Math.min(placedWidthPt,availW)*Math.min(placedHeightPt,availH)
        /(placedWidthPt*placedHeightPt):0;
    const derivedCrop=round(Math.max(0,(1-visible)*100),1);
    const givenCrop=finite(p?.croppedPct??0,`pages[${i}].croppedPct`);
    if(givenCrop<0||givenCrop>100)inconsistent=true;
    if(fitMode==='fit'&&(givenCrop>0
      ||placedWidthPt>availW+0.6||placedHeightPt>availH+0.6))
      inconsistent=true;
    const croppedPct=round(Math.max(derivedCrop,
      Math.min(100,Math.max(0,givenCrop))),1);
    const derivedUp=scalePct>100.1;
    if(p?.upscaled!==undefined&&!!p.upscaled!==derivedUp
      &&Math.abs(givenScale-scalePct)<=1)inconsistent=true;
    if(nameBad(p?.name)){inconsistent=true;nameIssueCount++;}
    const name=cleanName(p?.name);
    const key=name.normalize('NFC').trim().toLowerCase();
    if(key&&seen.has(key)&&!duplicateNames.includes(name))
      duplicateNames.push(name);
    seen.add(key);
    return {index:i+1,name,imgWidth:Math.floor(imgWidth),
      imgHeight:Math.floor(imgHeight),pageWidthPt,pageHeightPt,
      placedWidthPt,placedHeightPt,scalePct,scaleYPct,croppedPct,
      derivedCroppedPct:derivedCrop,
      upscaled:!!p?.upscaled||derivedUp};});
  const bad=unreadable.map(v=>{
    if(nameBad(v)){inconsistent=true;nameIssueCount++;}
    return cleanName(v)||'(unnamed)';});
  if(duplicateNames.length)inconsistent=true;
  const cropped=rows.filter(r=>r.croppedPct>0),
    upscaled=rows.filter(r=>r.upscaled);
  const maxCropPct=rows.length
    ?Math.max(...rows.map(r=>r.croppedPct)):null;
  const maxScalePct=rows.length
    ?Math.max(...rows.map(r=>r.scalePct)):null;
  const averageScalePct=rows.length
    ?round(rows.reduce((s,r)=>s+r.scalePct,0)/rows.length,1):null;
  const minScalePct=rows.length
    ?Math.min(...rows.map(r=>r.scalePct)):null;
  const totalSourcePixels=rows.reduce(
    (s,r)=>s+r.imgWidth*r.imgHeight,0);
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=(numOrNull(callerPageCount)!==null
      &&numOrNull(callerPageCount)!==rows.length)
    ||(numOrNull(callerCropped)!==null
      &&numOrNull(callerCropped)!==cropped.length)
    ||(numOrNull(callerUpscaled)!==null
      &&numOrNull(callerUpscaled)!==upscaled.length)
    ||dis(callerUnreadable,bad.length,0)
    ||dis(callerMaxCrop,maxCropPct)
    ||dis(callerMaxScale,maxScalePct)
    ||dis(callerAvgScale,averageScalePct)
    ||dis(callerMinScale,minScalePct)
    ||dis(callerPixels,totalSourcePixels,0)
    ||dis(callerNameIssues,nameIssueCount,0)
    ||(callerDupNames!==null&&(!Array.isArray(callerDupNames)
      ||callerDupNames.length!==duplicateNames.length
      ||callerDupNames.some((x,i)=>x!==duplicateNames[i])));
  if(callerMismatch)inconsistent=true;
  const brief=list=>list.slice(0,5).join(', ')
    +(list.length>5?`, … (${list.length-5} more)`:'');
  const reasons=[`${rows.length} page(s) planned, one image per page in the order chosen (${pageSize}, ${orientation}, ${fitMode}, ${marginPt} pt margins, ${background} background). PNG/JPEG bytes embed without re-encoding.`];
  if(bad.length)reasons.push(`${bad.length} image(s) could not be decoded for the layout preview (${brief(bad)}); creation embeds by content check and will refuse non-PNG/JPEG data.`);
  if(cropped.length)reasons.push(`Fill mode crops ${cropped.length} image(s) at the margin box (most: ${maxCropPct}% of the placed area outside the page); cropped pixels stay in the embedded image data, outside the page area.`);
  if(upscaled.length)reasons.push(`${upscaled.length} image(s) are placed larger than their pixel size at 72 pt/inch, so print sharpness is limited by the source pixels.`);
  if(duplicateNames.length)reasons.push(`Duplicate image name(s): ${brief(duplicateNames)}.`);
  if(inconsistent)reasons.push('Layout options or placed geometry disagreed with the derived scale/crop facts (or an option was not a known value); derived geometry wins.');
  reasons.push('EXIF orientation is not applied; sideways photos must be rotated first (I12).');
  let verdict=bad.length?'Warning — some images could not be previewed'
      :cropped.length?'Warning — fill mode crops some images'
      :upscaled.length?'Warning — some images are placed above native size'
      :inconsistent?'Warning — inconsistent layout facts'
      :'Ready — every image fits its page';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${rows.length} page(s) fit inside the margin box at ${rows.length?Math.max(...rows.map(r=>r.scalePct)):0}% maximum scale with no crop or upscale.`);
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
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived layout facts; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent layout facts';}
  return {pageCount:rows.length,pages:rows.slice(0,1000),
    pagesTruncated:Math.max(0,rows.length-1000),
    unreadable:bad.slice(0,1000),
    unreadableTruncated:Math.max(0,bad.length-1000),
    unreadableCount:bad.length,pageSize,orientation,fitMode,
    margin:marginPt,background,
    duplicateNames:duplicateNames.slice(0,1000),
    duplicateNameCount:duplicateNames.length,
    inconsistentFacts:inconsistent,
    croppedCount:cropped.length,upscaledCount:upscaled.length,maxCropPct,
    maxScalePct,averageScalePct,minScalePct,totalSourcePixels,
    nameIssueCount,callerMismatch,
    verdict,reasons};
}
export function imagePdfExports(input,{generatedAt=null}={}){
  const a=imagePdfAnalysis(input);
  const oneLine=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':v.trim().slice(0,300);
  return reportExports({title:'Finalora D06 — Image to PDF',
    tool:'Finalora D06 Image to PDF',
    generatedAt:oneLine(generatedAt)||null,analysis:a,
    csv:toCsv(a.pages.map(r=>({page:r.index,name:r.name,
        img_width:r.imgWidth,img_height:r.imgHeight,
        page_width_pt:r.pageWidthPt,page_height_pt:r.pageHeightPt,
        placed_width_pt:r.placedWidthPt,placed_height_pt:r.placedHeightPt,
        scale_pct:r.scalePct,cropped_pct:r.croppedPct,
        upscaled:r.upscaled,scale_y_pct:r.scaleYPct,
        derived_cropped_pct:r.derivedCroppedPct,
        page_size:a.pageSize,fit_mode:a.fitMode,margin_pt:a.margin,
        name_issue_count:a.nameIssueCount,
        caller_mismatch:a.callerMismatch,
        min_scale_pct:a.minScalePct??'',
        total_source_pixels:a.totalSourcePixels,
        page_count:a.pageCount,pages_truncated:a.pagesTruncated,
        unreadable_count:a.unreadableCount,
        duplicate_name_count:a.duplicateNameCount,
        inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
      ['page','name','img_width','img_height','page_width_pt',
        'page_height_pt','placed_width_pt','placed_height_pt','scale_pct',
        'cropped_pct','upscaled','scale_y_pct','derived_cropped_pct',
        'page_size','fit_mode','margin_pt','name_issue_count',
        'caller_mismatch','min_scale_pct','total_source_pixels','page_count',
        'pages_truncated','unreadable_count',
        'duplicate_name_count','inconsistent_facts','verdict']),
    lines:[`Pages: ${a.pageCount} (${a.pageSize}, ${a.orientation}, ${a.fitMode}, ${a.margin} pt margins, ${a.background} background)`,
      `Cropped: ${a.croppedCount} (most ${a.maxCropPct??'—'}%); placed above native size: ${a.upscaledCount}; unreadable in preview: ${a.unreadableCount}; scale average/max: ${a.averageScalePct??'—'}%/${a.maxScalePct??'—'}%`,
      `Inconsistent facts: ${a.inconsistentFacts} · Pages listed: ${a.pages.length} of ${a.pageCount}`],
    mdLines:a.pages.length?['','## Pages','',
      ...a.pages.slice(0,100).map(r=>`- ${mdSafe(r.name||'(unnamed)')}: ${r.imgWidth}x${r.imgHeight} px at ${r.scalePct}%`),
      ...(a.pageCount>100
        ?[`- … (${a.pageCount-100} more page(s))`]:[])]:[],
    limitations:'Layout plan from decoded pixel sizes; the PDF is written by pdf-lib at creation and its file size is known only then. EXIF orientation is not applied and embedded image data is not re-encoded or stripped.'});
}
// Round 32 pass 31: duplicates and the 200-page cap are derived
// from the page list (caller flags only add the already-deduped
// duplicates the handler removed), quality/fractional pages are
// validated, coverage/omitted facts derived.
// Round 40 pass 39 (D08): fractional/absurd totals (1e12 pages
// previously Ready), non-boolean dedupe/over-cap flags (dedupe:'no'
// previously deduped) and invalid caller duplicate entries are
// inconsistent; cap-remaining, sequential/span and omitted-page
// facts are derived and the generated stamp is single-line.
// Round 54 pass 53 (D08): caller count/coverage/DPI copies,
// string facts, fractional JPEG quality downgrade; page lists
// in reasons/lines capped with true counts; bidi-free name.
// Round 69 pass 64 (D08): caller duplicate-extra/cap-utilisation/
// span/flag copies that disagree and a caller duplicate claim
// for a page that appears once (dedupe off; the deduped-handler
// case stays legitimate) downgrade (previously Ready/Warning
// for the wrong reason); forged/bidi name/stamp dropped whole,
// CSV/JSON page lists bounded with true counts. Document text
// is never carried (page numbers only).
export function pageImageAnalysis({total,pages=[],duplicatePages=[],
    dedupe=false,scale=2,format='image/png',qualityPct=null,
    overCap=false,exportCount:callerExports=null,
    uniquePages:callerUnique=null,coveragePct:callerCoverage=null,
    dpi:callerDpi=null,pageCount:callerCount=null,
    omittedPages:callerOmitted=null,capRemaining:callerCapRem=null,
    sequential:callerSeq=null,firstPage:callerFirst=null,
    lastPage:callerLast=null,...caller}={}){
  const totalRaw=finite(total,'total');
  const t=Math.floor(totalRaw),sc=finite(scale,'scale');
  const dedupeFlag=dedupe===true;
  if(t<1)throw new Error('total must be at least 1.');
  if(!Array.isArray(pages)||!pages.length)
    throw new Error('pages must be a non-empty list.');
  if(pages.length>100000)
    throw new Error('pages list is implausibly large.');
  if(sc<0.5||sc>4)throw new Error('scale must be between 0.5 and 4.');
  format=String(format??'').replace(/[\r\n]+/g,' ').trim().toLowerCase();
  if(!['image/png','image/jpeg'].includes(format))
    throw new Error('format must be PNG or JPEG.');
  let fractionalPages=0;
  const list=pages.map((p,i)=>{const raw=finite(p,`pages[${i}]`);
    const n=Math.floor(raw);if(raw!==n)fractionalPages++;
    if(n<1||n>t)throw new Error(`pages[${i}] must be between 1 and ${t}.`);
    return n;});
  const seen=new Set(),derivedDupes=[];
  for(const p of list){if(seen.has(p)&&!derivedDupes.includes(p))
    derivedDupes.push(p);seen.add(p);}
  const callerDupesRaw=Array.isArray(duplicatePages)
    ?duplicatePages:null;
  const callerDupes=(callerDupesRaw||[])
    .map(v=>numOrNull(v)).filter(v=>v!==null&&Number.isInteger(v)
      &&v>=1&&v<=t);
  const invalidCallerDupes=callerDupesRaw===null
    ?1:callerDupesRaw.length-callerDupes.length;
  const dupes=[...new Set([...derivedDupes,...callerDupes])]
    .sort((a,b)=>a-b);
  const qRaw=numOrNull(qualityPct);
  const q=qRaw!==null&&qRaw>=1&&qRaw<=100?round(qRaw,1):null;
  const invalidQuality=qualityPct!==null&&qualityPct!==undefined
    &&(q===null||typeof qualityPct!=='number'
      ||qRaw!==Math.floor(qRaw));
  const dpi=Math.round(72*sc);
  const unique=seen.size;
  const exportCount=dedupeFlag?unique:list.length;
  const over=exportCount>200;
  const capFlagMismatch=(overCap===true)!==over;
  const nonNumberFacts=typeof total!=='number'
    ||typeof scale!=='number'||typeof format!=='string'
    ||pages.some(v=>typeof v!=='number')
    ||(Array.isArray(duplicatePages)
      &&duplicatePages.some(v=>typeof v!=='number'));
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v-d)>tol);
  const sequential=list.every((p,i)=>i===0||p===list[i-1]+1);
  const callerMismatch=dis(callerExports,exportCount,0)
    ||dis(callerUnique,unique,0)
    ||dis(callerCoverage,round(unique/t*100,1))
    ||dis(callerDpi,dpi,0)||dis(callerCount,list.length,0)
    ||dis(callerOmitted,t-unique,0)
    ||dis(callerCapRem,Math.max(0,200-exportCount),0)
    ||dis(callerFirst,Math.min(...list),0)
    ||dis(callerLast,Math.max(...list),0)
    ||(callerSeq!==null&&callerSeq!==undefined
      &&(typeof callerSeq!=='boolean'||callerSeq!==sequential))
    ||dis(caller.duplicateExtraCount,list.length-unique,0)
    ||dis(caller.capUtilisationPct,round(exportCount/200*100,1))
    ||dis(caller.pageSpan,
      Math.max(...list)-Math.min(...list)+1,0)
    ||dis(caller.fractionalPages,fractionalPages,0)
    ||dis(caller.invalidCallerDuplicates,invalidCallerDupes,0)
    ||(caller.invalidQuality!==undefined
      &&caller.invalidQuality!==invalidQuality)
    ||(caller.nonNumberFacts!==undefined
      &&caller.nonNumberFacts!==nonNumberFacts)
    ||(caller.capFlagMismatch!==undefined
      &&caller.capFlagMismatch!==capFlagMismatch)
    ||'verdict' in caller||'reasons' in caller
    ||'inconsistentFacts' in caller||'callerMismatch' in caller;
  const callerDupeLie=(!dedupeFlag
      &&callerDupes.some(p=>!derivedDupes.includes(p)))
    ||callerDupes.length!==new Set(callerDupes).size;
  const inconsistent=totalRaw!==t||t>1_000_000
    ||typeof dedupe!=='boolean'||typeof overCap!=='boolean'
    ||invalidCallerDupes>0||capFlagMismatch||callerDupeLie
    ||fractionalPages>0||invalidQuality||nonNumberFacts
    ||callerMismatch;
  const reasons=[`${list.length} page image(s) from a ${t}-page PDF at scale ${sc} (about ${dpi} DPI), ${format}${list.length>1?'; multiple pages download as one ZIP':''}.`];
  if(over)reasons.push('Export is capped at 200 pages at a time for browser memory; split the range before exporting.');
  if(capFlagMismatch)
    reasons.push(`Caller over-cap flag (${overCap===true}) disagrees with the derived export count (${exportCount} of the 200-page cap); the derived count wins.`);
  if(fractionalPages)
    reasons.push(`${fractionalPages} page entr${fractionalPages===1?'y was':'ies were'} fractional and floored to whole pages.`);
  if(invalidQuality)
    reasons.push('Supplied quality was outside 1–100%, so it is reported as unknown rather than planned with.');
  if(totalRaw!==t||t>1_000_000||typeof dedupe!=='boolean'
      ||typeof overCap!=='boolean'||invalidCallerDupes>0)
    reasons.push('Some plan facts needed correction (fractional or absurd page total, non-boolean dedupe/over-cap flags, or invalid caller duplicate entries); derived page facts above win.');
  const dupeList=dupes.slice(0,12).join(', ')
    +(dupes.length>12?` and ${dupes.length-12} more (${dupes.length} duplicate page(s) in total)`:'');
  if(dupes.length)reasons.push(dedupeFlag
    ?`Duplicate page(s) ${dupeList} are exported once.`
    :`Page(s) ${dupeList} appear more than once and are exported repeatedly under the same filename, numbered in the ZIP.`);
  if(dpi<100)reasons.push('Below about 100 DPI the images are screen-only; small text will look soft and they are not print proofs.');
  else if(dpi>=200)reasons.push('At 200 DPI or more, renders are large; the 200 MB local guard can still stop very long exports.');
  if(format==='image/jpeg'&&q!==null&&q<70)
    reasons.push(`JPEG quality ${q}% is low; text edges will show artefacts. PNG keeps text crisp.`);
  if(format==='image/png'&&q!==null)
    reasons.push('PNG is lossless, so the supplied quality value does not apply to this export.');
  reasons.push('Each page renders on a white background; transparent page content is composited onto white.');
  const verdict=over?'Failed — export exceeds the 200-page cap'
      :dupes.length&&!dedupeFlag?'Warning — duplicate pages exported repeatedly'
      :dpi<100?'Warning — below 100 DPI, screen-only images'
      :format==='image/jpeg'&&q!==null&&q<70?'Warning — low JPEG quality'
      :inconsistent
        ?'Warning — plan facts needed correction'
      :'Ready — page image plan fits';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${exportCount} export(s) cover ${unique} unique page(s) of ${t} (${round(unique/t*100,1)}%) within the 200-page cap, with no repeated exports.`);
  return {total:t,pages:list,pageCount:list.length,uniquePages:unique,
    exportCount,omittedPages:t-unique,
    coveragePct:round(unique/t*100,1),
    firstPage:Math.min(...list),lastPage:Math.max(...list),
    duplicatePages:dupes,duplicateExtraCount:list.length-unique,
    dedupe:dedupeFlag,scale:sc,dpi,format,
    qualityPct:q,invalidQuality,fractionalPages,
    capUtilisationPct:round(exportCount/200*100,1),
    capRemaining:Math.max(0,200-exportCount),
    derivedDuplicatePages:derivedDupes,
    callerDuplicatePages:[...new Set(callerDupes)],
    invalidCallerDuplicates:invalidCallerDupes,
    sequential,callerMismatch,nonNumberFacts,
    pageSpan:Math.max(...list)-Math.min(...list)+1,
    omittedSample:t<=100000
      ?Array.from({length:t},(_,i)=>i+1)
        .filter(p=>!seen.has(p)).slice(0,12):null,
    inconsistentFacts:inconsistent,
    overCap:over,capFlagMismatch,callerDupeLie,
    pagesShown:Math.min(list.length,200),
    pagesTruncated:Math.max(0,list.length-200),
    verdict,reasons};
}
export function pageImageExports(input,{fileName='',generatedAt=null}={}){
  const a=pageImageAnalysis(input);
  const clean=v=>{const t=typeof v==='string'
    ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim():'';
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean(fileName);
  const seen=new Set();
  const pageList=a.pages.slice(0,12).join(', ')
    +(a.pages.length>12?` and ${a.pages.length-12} more (${a.pageCount} page(s) in total)`:'');
  return reportExports({title:'Finalora D08 — PDF Page to Image',
    tool:'Finalora D08 PDF Page to Image',fileName,
    generatedAt:clean(generatedAt).slice(0,80)||null,
    analysis:a,
    csv:toCsv(a.pages.slice(0,200).map((p,i)=>{const dup=seen.has(p);seen.add(p);
        return {export_index:i+1,page:p,
        scale:a.scale,dpi:a.dpi,format:a.format,
        is_repeat:dup,quality_pct:a.qualityPct??'',
        coverage_pct:a.coveragePct,over_cap:a.overCap,
        cap_remaining:a.capRemaining,sequential:a.sequential,
        caller_mismatch:a.callerMismatch,
        non_number_facts:a.nonNumberFacts,total_pages:a.total,
        unique_pages:a.uniquePages,export_count:a.exportCount,
        inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
        duplicate_extra_count:a.duplicateExtraCount,
        cap_utilisation_pct:a.capUtilisationPct,
        page_span:a.pageSpan,first_page:a.firstPage,
        last_page:a.lastPage,omitted_pages:a.omittedPages,
        pages_shown:a.pagesShown,
        pages_truncated:a.pagesTruncated};}),
      ['export_index','page','scale','dpi','format','is_repeat',
       'quality_pct','coverage_pct','over_cap','cap_remaining',
       'sequential','caller_mismatch','non_number_facts',
       'total_pages','unique_pages','export_count',
       'inconsistent_facts','verdict','duplicate_extra_count',
       'cap_utilisation_pct','page_span','first_page','last_page',
       'omitted_pages','pages_shown','pages_truncated']),
    extra:{pages:a.pages.slice(0,200),
      duplicatePages:a.duplicatePages.slice(0,200)},
    lines:[`Pages: ${pageList} of ${a.total} (${a.uniquePages} unique, ${a.coveragePct}% coverage, ${a.omittedPages} omitted)`,
      `Render: scale ${a.scale} (about ${a.dpi} DPI), ${a.format}${a.qualityPct!==null?`, quality ${a.qualityPct}%`:''} · Exports: ${a.exportCount} (${a.capUtilisationPct}% of the 200-page cap, ${a.capRemaining} remaining) · Sequential: ${a.sequential} · Inconsistent facts: ${a.inconsistentFacts}`],
    limitations:'Plan only; rendered pixel sizes depend on each page size and output file sizes are known only after rendering. DPI describes the render scale, not the resolution of images embedded in the PDF.'});
}
