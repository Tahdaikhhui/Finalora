// Image Studio analysis, lazy group (Round 28): I05 batch, I13 watermark, I14 contact sheet.
// Moved verbatim from analysis-image.js so tools/image.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv,fileStem} from './text.js';
import {finite,round,numOrNull,strOrEmpty,mdSafe,metricCsv,reportExports} from './analysis-shared.js';

// ---- I05 batch image plan -------------------------------------------------
// Mirrors the batch engine's real geometry (scale=min(1,maxWidth/width),
// never upscale) and the ZIP writer's case-insensitive de-duplication
// (name.ext, name-2.ext, …) so the preview matches what processing does.
// Round 48 pass 47 (I05): non-number row facts (boolean 1x1
// previously Ready), control-char/non-string names, a 1-byte
// multi-megapixel row, lying resized flags (re-derived from
// out vs in width), string quality/format and numeric stamps
// are inconsistent; output pixels/bytes-per-pixel derived.
// Round 76 pass 71 (I05): caller verdict/reasons/count/share/
// pixel/byte/warning copies that disagree, forged/bidi/
// traversal/reserved/over-long names, a zero-byte or absurd
// bytes-per-pixel row, aspect-breaking output geometry and a
// non-image format downgrade (previously Ready, SECRET
// exported); forged names drop whole, exported rows bounded
// at 500 with the true count, stamp forged/bidi drops whole.
// Round 41 pass 40: names single-line, fractional/absurd row facts
// flagged, and batchImageAnalysis re-derives resized/collisions/
// totals from the rows (lying caller totals previously produced
// negative unchanged counts); passed-reason, single-line stamp.
export function batchImagePlan(items,{ext='jpg',maxWidth=1920}={}){
  if(!Array.isArray(items))throw new Error('Items must be a list.');
  const mw=Math.floor(finite(maxWidth,'maxWidth'));
  if(mw<16||mw>16384)throw new Error('maxWidth must be between 16 and 16384.');
  const cleanExt=String(ext).replace(/^\./,'').toLowerCase();
  if(!/^[a-z0-9]{2,5}$/.test(cleanExt))throw new Error('ext must be a short file extension.');
  const oneLine=v=>(typeof v==='string'?v:'')
    .replace(/[\u0000-\u001f\u007f]+/g,' ').trim();
  const badName76=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\\/]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ||v.trim().length>255;
  const reserved76=v=>/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
    .test(String(v??'').trim());
  const seen=new Set();let collisions=0,resized=0,totalBytes=0,
    inconsistentFacts=false;
  const rows=items.map((it,i)=>{
    const wRaw=finite(it?.width,`items[${i}].width`),
      hRaw=finite(it?.height,`items[${i}].height`);
    const w=Math.round(wRaw),h=Math.round(hRaw);
    if(w<1||h<1)throw new Error(`items[${i}] must have positive dimensions.`);
    const sizeRaw=finite(it?.size??0,`items[${i}].size`);
    const size=Math.max(0,Math.floor(sizeRaw));
    if(wRaw!==w||hRaw!==h||sizeRaw!==size||w>32768||h>32768
      ||w*h>268435456||size>2147483648
      ||[it?.width,it?.height,it?.size].some(v=>v!==undefined
        &&typeof v!=='number')
      ||(it?.name!==undefined&&(badName76(it.name)
        ||reserved76(it.name)))
      ||size===0||size>w*h*8+16384
      ||(w*h>=1000000&&size<100))inconsistentFacts=true;
    totalBytes+=size;
    const scale=Math.min(1,mw/w);
    const outW=Math.max(1,Math.round(w*scale));
    const outH=Math.max(1,Math.round(h*scale));
    if(scale<1)resized++;
    const cleanName=it?.name===undefined||badName76(it.name)
      ?'':oneLine(it.name);
    const base=fileStem(cleanName||'image');
    let outputName=`${base}.${cleanExt}`;
    if(seen.has(outputName.toLowerCase())){
      collisions++;
      let n=2;
      while(seen.has(`${base}-${n}.${cleanExt}`.toLowerCase()))n++;
      outputName=`${base}-${n}.${cleanExt}`;
    }
    seen.add(outputName.toLowerCase());
    return {name:cleanName,width:w,height:h,sizeBytes:size,
      outputName,outWidth:outW,outHeight:outH,resized:scale<1};
  });
  return {rows,count:rows.length,resized,unchanged:rows.length-resized,
    collisions,totalBytes,maxWidth:mw,ext:cleanExt,inconsistentFacts,
    totalMegapixels:round(rows.reduce((s,r)=>s+r.width*r.height,0)/1e6,2),
    warnings:[
      ...(inconsistentFacts?['Some supplied row facts were fractional or implausible (dimensions or sizes); whole in-range values above replace the caller copies.']:[]),
      ...(collisions?[`${collisions} output name(s) collided and will be numbered (-2, -3…) in the ZIP.`]:[]),
      ...(rows.length&&resized===rows.length?['Every image is wider than the max width and will be downscaled.']:[]),
    ]};
}

const SHEET_RATIO_MAP={'4:3':[4,3],'1:1':[1,1],'16:9':[16,9],'3:4':[3,4]};
// Round 36 pass 35 (I14): fractional geometry/count flagged (never
// silently floored into a Ready plan), images[] length cross-checked
// against count, per-image names single-line and dimensions whole,
// unmeasured per-image crop downgrades Ready, passed-reason on Ready.
// Round 51 pass 50 (I14): string/boolean geometry and per-image
// facts (previously Ready), control/non-string image names and an
// extreme (>400%) cell upscale (1x1 sources previously Ready) are
// inconsistent/warned; name/stamp string-only, control-free.
// Round 65 pass 60 (I14, thinnest eligible non-audio/video tool at
// 132 analysis+exports lines): caller copies of derived facts
// (rows/cellH/sheet size/MP/aspect/empty/filled/tooLarge/loss and
// scale aggregates, per-image index/scale/loss/upscale flags) that
// disagree are inconsistent — derived values win; a caller
// verdict/reasons/perImage is never believed or exported; an empty
// images list no longer passes as merely unmeasured; bidi, path,
// forged-label (Passed:/Verdict:/…) and >255-char names are
// stripped/dropped and downgrade; the per-image list is bounded at
// 500 rows with the true supplied count kept, and exports carry
// source MP/aspect plus duplicate-name and truncation facts. No
// new UI strings, so no catalogue keys.
const clean51=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim():'';
const SHEET_BIDI=/[\u202a-\u202e\u2066-\u2069]/;
const SHEET_FORGED=/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i;
export function imageSheetAnalysis({count,cols=3,cellW=400,ratio='4:3',
    gap=0,padding=0,fit='cover',format='image/jpeg',images=null,
    ...caller}={}){
  const raw=[count,cols,cellW,gap,padding].map(Number);
  let inconsistent=raw.some(v=>!Number.isFinite(v)
    ||v!==Math.floor(v))
    ||[count,cols,cellW,gap,padding].some(v=>typeof v!=='number')
    ||[ratio,fit,format].some(v=>typeof v!=='string');
  const n=Math.floor(finite(count,'count')),
    cl=Math.floor(finite(cols,'cols')),cw=Math.floor(finite(cellW,'cellW')),
    g=Math.floor(finite(gap,'gap')),pad=Math.floor(finite(padding,'padding'));
  if(n>100000)throw new Error('count is implausibly large.');
  if(n<1)throw new Error('count must be at least 1.');
  if(cl<1||cl>8)throw new Error('cols must be between 1 and 8.');
  if(cw<100||cw>1200)throw new Error('cellW must be between 100 and 1200.');
  if(g<0||g>64||pad<0||pad>128)
    throw new Error('gap must be 0-64 and padding 0-128.');
  if(!Object.hasOwn(SHEET_RATIO_MAP,ratio))
    throw new Error('ratio must be 4:3, 1:1, 16:9 or 3:4.');
  if(!['cover','contain'].includes(fit))
    throw new Error('fit must be cover or contain.');
  if(!['image/jpeg','image/png'].includes(format))
    throw new Error('format must be JPEG or PNG.');
  const [rw,rh]=SHEET_RATIO_MAP[ratio],cellH=Math.round(cw*rh/rw);
  const rows=Math.ceil(n/cl),emptyCells=rows*cl-n;
  const width=pad*2+cl*cw+(cl-1)*g,height=pad*2+rows*cellH+(rows-1)*g;
  const tooLarge=width*height>64*1024*1024;
  // Per-image crop/letterbox only when the handler passes decoded sizes.
  let perImage=null,maxLossPct=null;
  if(images!==null&&images!==undefined&&!Array.isArray(images))
    throw new Error('images must be a list.');
  if(Array.isArray(images)&&images.length!==n)inconsistent=true;
  if(Array.isArray(images)&&images.length){
    perImage=images.map((im,i)=>{
      const iwRaw=finite(im?.width,`images[${i}].width`),
        ihRaw=finite(im?.height,`images[${i}].height`);
      const iw=Math.floor(iwRaw),ih=Math.floor(ihRaw);
      if(iwRaw!==iw||ihRaw!==ih
        ||typeof im?.width!=='number'||typeof im?.height!=='number'
        ||(im?.name!==undefined&&(typeof im.name!=='string'
          ||/[\u0000-\u001f\u007f]/.test(im.name)
          ||SHEET_BIDI.test(im.name)||/[\\/]/.test(im.name)
          ||im.name.length>255
          ||SHEET_FORGED.test(clean51(im.name)))))
        inconsistent=true;
      if(iw<1||ih<1)throw new Error(`images[${i}] must have positive dimensions.`);
      if(iw>1_000_000||ih>1_000_000)
        throw new Error(`images[${i}] dimensions are implausibly large.`);
      const s=fit==='cover'?Math.max(cw/iw,cellH/ih)
        :Math.min(cw/iw,cellH/ih);
      const lossPct=fit==='cover'
        ?round((1-(cw*cellH)/(iw*s*ih*s))*100,1)
        :round((1-(iw*s*ih*s)/(cw*cellH))*100,1);
      const scalePct=round(s*100,1);
      for(const [k,derived] of [['index',i+1],
          ['scalePct',scalePct],['lossPct',lossPct]])
        if(im?.[k]!==undefined&&(typeof im[k]!=='number'
          ||Math.abs(im[k]-derived)>0.051))inconsistent=true;
      for(const [k,derived] of [['upscale',s>1],
          ['extremeUpscale',s>4]])
        if(im?.[k]!==undefined&&im[k]!==derived)
          inconsistent=true;
      const rawName=typeof im?.name==='string'?im.name:'';
      const baseName=rawName.split(/[\\/]/).pop()??'';
      const cleanName=SHEET_FORGED.test(clean51(baseName))?''
        :clean51(baseName.replace(/[\u202a-\u202e\u2066-\u2069]+/g,' ')).slice(0,255);
      return {index:i+1,name:cleanName,
        width:iw,height:ih,
        sourceMegapixels:round(iw*ih/1e6,2),
        sourceAspect:round(iw/ih,4),
        scalePct,lossPct,upscale:s>1,
        extremeUpscale:s>4};});
    maxLossPct=Math.max(...perImage.map(r=>r.lossPct));
  }
  const extremeUpscaleCount=perImage
    ?perImage.filter(r=>r.extremeUpscale).length:null;
  const maxScalePct=perImage
    ?Math.max(...perImage.map(r=>r.scalePct)):null;
  const minLossPct=perImage
    ?Math.min(...perImage.map(r=>r.lossPct)):null;
  const meanLossPct=perImage?round(perImage.reduce((x,r)=>x+r.lossPct,0)
    /perImage.length,1):null;
  const upscaleCount=perImage?perImage.filter(r=>r.upscale).length:null;
  const suppliedImageCount=Array.isArray(images)?images.length:null;
  const nameCounts=new Map();
  for(const r of perImage??[])if(r.name)
    nameCounts.set(r.name.toLowerCase(),
      (nameCounts.get(r.name.toLowerCase())??0)+1);
  const duplicateNameCount=[...nameCounts.values()]
    .reduce((sum,c)=>sum+Math.max(0,c-1),0);
  // Derived-not-trusted: caller copies of derived facts must agree
  // with the geometry recomputed above or the verdict downgrades.
  const derivedFacts={rows,cellH,width,height,
    megapixels:round(width*height/1e6,2),
    sheetAspect:round(width/height,4),emptyCells,
    cellsTotal:rows*cl,filledPct:round(n/(rows*cl)*100,1),
    maxLossPct,minLossPct,meanLossPct,upscaleCount,
    extremeUpscaleCount,maxScalePct,duplicateNameCount,
    suppliedImageCount};
  for(const [k,derived] of Object.entries(derivedFacts))
    if(caller[k]!==undefined&&(typeof caller[k]!=='number'
      ||derived===null||Math.abs(caller[k]-derived)>0.051))
      inconsistent=true;
  if(caller.tooLarge!==undefined&&caller.tooLarge!==tooLarge)
    inconsistent=true;
  if(caller.verdict!==undefined||caller.reasons!==undefined
    ||caller.perImage!==undefined
    ||caller.inconsistentFacts===true)inconsistent=true;
  const perImageTruncated=perImage!==null&&perImage.length>500;
  if(perImageTruncated)perImage=perImage.slice(0,500);
  const reasons=[`Sheet is ${width}x${height} (${cl} columns x ${rows} rows of ${cw}x${cellH} cells, ${fit} fit).`];
  if(tooLarge)reasons.push('The sheet exceeds the 64 MP canvas guard and cannot render here; reduce cell width, columns or image count.');
  if(emptyCells)reasons.push(`${emptyCells} empty cell(s) in the last row are filled with the background colour.`);
  if(perImage){
    reasons.push(fit==='cover'
      ?`Cover fit centre-crops each image to the cell; the most-cropped image loses ${maxLossPct}% of its scaled area.`
      :`Contain fit shows each whole image; the emptiest cell is ${maxLossPct}% background.`);
    const up=perImage.filter(r=>r.upscale).length;
    if(up)reasons.push(`${up} image(s) are smaller than their cell and are upscaled to fill it.`);
    if(extremeUpscaleCount)reasons.push(`${extremeUpscaleCount} image(s) are upscaled over 400% (worst ${maxScalePct}%) to fill their cell — no real detail exists at that size.`);
  }else reasons.push('Per-image crop/letterbox was not measured because decoded image sizes were not supplied.');
  if(perImageTruncated)
    reasons.push(`Per-image rows are bounded at 500 of ${suppliedImageCount} supplied images in this report; aggregates above cover all of them.`);
  if(inconsistent)
    reasons.push('Some supplied sheet facts were fractional, non-numeric, forged or disagreed with the derived geometry; whole derived values above replace the caller copies.');
  const verdict=tooLarge?'Failed — sheet exceeds the canvas guard'
      :maxLossPct!==null&&maxLossPct>=40
        ?`Warning — ${fit==='cover'?'heavy centre-crop':'mostly background'} in some cells`
      :extremeUpscaleCount?'Warning — extreme cell upscale'
      :emptyCells?'Warning — empty cells in the last row'
      :inconsistent?'Warning — inconsistent contact sheet facts'
      :!perImage?'Warning — per-image crop not measured'
      :'Ready — contact sheet plan fits';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${n} image(s) fill the ${cl}x${rows} grid exactly at ${width}x${height}, worst cell loss ${maxLossPct}%.`);
  return {count:n,cols:cl,rows,cellW:cw,cellH,ratio,gap:g,padding:pad,
    fit,format,width,height,megapixels:round(width*height/1e6,2),
    sheetAspect:round(width/height,4),
    emptyCells,cellsTotal:rows*cl,
    filledPct:round(n/(rows*cl)*100,1),tooLarge,perImage,maxLossPct,
    minLossPct,meanLossPct,upscaleCount,
    extremeUpscaleCount,maxScalePct,duplicateNameCount,
    suppliedImageCount,perImageTruncated,
    inconsistentFacts:inconsistent,verdict,reasons};
}
export function imageSheetExports(input,{generatedAt=null}={}){
  const a=imageSheetAnalysis(input);
  const stampRaw=typeof generatedAt==='string'?generatedAt:'';
  const stamp=/(passed|verdict)\s*:/i.test(stampRaw)?null
    :clean51(stampRaw.replace(/[\u202a-\u202e\u2066-\u2069]+/g,' ')).slice(0,64)||null;
  return reportExports({title:'Finalora I14 — Image Contact Sheet',
    tool:'Finalora I14 Image Contact Sheet',
    generatedAt:stamp,
    analysis:a,
    csv:a.perImage?toCsv(a.perImage.map(r=>({index:r.index,name:r.name,
        width:r.width,height:r.height,scale_pct:r.scalePct,
        loss_pct:r.lossPct,upscale:r.upscale,
        extreme_upscale:r.extremeUpscale,
        sheet_width:a.width,sheet_height:a.height,
        sheet_megapixels:a.megapixels,sheet_aspect:a.sheetAspect,
        empty_cells:a.emptyCells,filled_pct:a.filledPct,
        max_loss_pct:a.maxLossPct,mean_loss_pct:a.meanLossPct,
        min_loss_pct:a.minLossPct,max_scale_pct:a.maxScalePct,
        upscale_count:a.upscaleCount,
        extreme_upscale_count:a.extremeUpscaleCount,
        source_megapixels:r.sourceMegapixels,
        source_aspect:r.sourceAspect,cols:a.cols,rows:a.rows,
        cell_width:a.cellW,cell_height:a.cellH,
        duplicate_name_count:a.duplicateNameCount,
        supplied_image_count:a.suppliedImageCount,
        per_image_truncated:a.perImageTruncated,
        inconsistent_facts:a.inconsistentFacts,verdict:a.verdict})),
        ['index','name','width','height','scale_pct','loss_pct','upscale',
         'extreme_upscale','sheet_width','sheet_height',
         'sheet_megapixels','sheet_aspect','empty_cells','filled_pct',
         'max_loss_pct','mean_loss_pct','min_loss_pct','max_scale_pct',
         'upscale_count','extreme_upscale_count','source_megapixels',
         'source_aspect','cols','rows','cell_width','cell_height',
         'duplicate_name_count','supplied_image_count',
         'per_image_truncated','inconsistent_facts','verdict'])
      :metricCsv([['count',a.count],['cols',a.cols],['rows',a.rows],
        ['cell_width',a.cellW],['cell_height',a.cellH],
        ['ratio',a.ratio],['gap',a.gap],['padding',a.padding],
        ['fit',a.fit],['format',a.format],
        ['sheet_width',a.width],['sheet_height',a.height],
        ['sheet_megapixels',a.megapixels],['sheet_aspect',a.sheetAspect],
        ['cells_total',a.cellsTotal],['too_large',a.tooLarge],
        ['empty_cells',a.emptyCells],['filled_pct',a.filledPct],
        ['duplicate_name_count',a.duplicateNameCount],
        ['supplied_image_count',a.suppliedImageCount],
        ['per_image_truncated',a.perImageTruncated],
        ['inconsistent_facts',a.inconsistentFacts],
        ['verdict',a.verdict]]),
    lines:[`Sheet: ${a.width}x${a.height} (${a.cols}x${a.rows} grid of ${a.cellW}x${a.cellH} cells)`,
      `Fit: ${a.fit}; format ${a.format}; empty cells ${a.emptyCells} (${a.filledPct}% filled)`,
      ...(a.perImageTruncated
        ?[`Per-image rows bounded at 500 of ${a.suppliedImageCount} supplied images; aggregates cover all.`]:[])],
    limitations:'Geometry plan only; output file size is known only after encoding. Loss percentage is cropped area (cover) or background share (contain) per cell, not a quality score.'});
}

// Round 35 pass 34 (I13): whole-pixel geometry, opacity/size clamped
// to the handler ranges and flagged, pad/font/logo-exceeds derived
// (a caller exceedsImage:false cannot hide an oversized logo),
// single-line warnings/format/name, passed-reason on Ready.
// Round 51 pass 50 (I13): string/boolean facts, an array format, a
// forged "Passed:" caller warning, control/non-string warnings and
// an extreme strip frame whose font exceeds the image height
// (previously Ready) downgrade; name/stamp string-only.
// Round 66 pass 61 (I13): caller alpha/megapixel/aspect/flag
// copies, bidi or Verdict:/Warning:-forged warnings, a sub-16px
// image and logo percentage lies downgrade (previously Ready,
// SECRET/bidi exported raw); name/stamp forged labels dropped.
const clean61=v=>{const t=clean51(v)
    .replace(/[\u202a-\u202e\u2066-\u2069]+/g,' ').trim();
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(t)
    ?'':t;};
export function watermarkAnalysis({imgW,imgH,mode='text',position='br',
    opacityPct,sizePct,pad=null,fontPx=null,logo=null,warnings=[],
    format='image/png',...caller}={}){
  const wRaw=finite(imgW,'imgW'),hRaw=finite(imgH,'imgH');
  const w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(w<1||h<1)throw new Error('Image size is not readable.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('Image dimensions are implausibly large.');
  if(!['text','logo'].includes(mode))
    throw new Error('mode must be text or logo.');
  if(!['br','bl','tr','tl','center'].includes(position))
    throw new Error('position must be a corner or center.');
  const formatBad=typeof format!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(format);
  format=String(format??'')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().toLowerCase();
  if(!['image/png','image/jpeg','image/webp'].includes(format))
    throw new Error('format must be PNG, JPEG or WebP.');
  let inconsistent=wRaw!==w||hRaw!==h||formatBad||w<16||h<16
    ||[imgW,imgH,opacityPct,sizePct].some(v=>typeof v!=='number')
    ||[pad,fontPx].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number');
  const clamp=(v,lo,hi,name)=>{const n=finite(v,name);
    if(n<lo||n>hi)inconsistent=true;
    return Math.min(hi,Math.max(lo,n));};
  const opacity=clamp(opacityPct,5,100,'opacityPct');
  const size=clamp(sizePct,1,20,'sizePct');
  const suppliedWarnings=Array.isArray(warnings)?warnings.length:0;
  if(warnings!==undefined&&!Array.isArray(warnings))inconsistent=true;
  let forgedWarning=false;
  const warn=(Array.isArray(warnings)?warnings:[]).slice(0,10)
    .map(v=>{if(typeof v!=='string'
        ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
        ||v.trim().length>300)inconsistent=true;
      const s=clean51(v)
        .replace(/[\u202a-\u202e\u2066-\u2069]+/g,' ').trim()
        .slice(0,300);
      if(/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i.test(s))
        {forgedWarning=true;return '';}
      return s;}).filter(Boolean);
  if(forgedWarning||suppliedWarnings>10)inconsistent=true;
  const derivedPad=Math.round(w*0.02);
  if(pad!==null&&pad!==undefined&&numOrNull(pad)!==derivedPad)
    inconsistent=true;
  const derivedFont=mode==='text'
    ?Math.max(8,Math.round(w*size/100)):null;
  if(mode==='text'&&fontPx!==null&&fontPx!==undefined
      &&numOrNull(fontPx)!==derivedFont)inconsistent=true;
  let logoOut=null,logoAreaPct=null;
  if(mode==='logo'){
    const lwRaw=numOrNull(logo?.width),lhRaw=numOrNull(logo?.height);
    if(lwRaw===null||lhRaw===null||lwRaw<1||lhRaw<1){
      inconsistent=true;
    }else{
      const lw=Math.floor(lwRaw),lh=Math.floor(lhRaw);
      const exceeds=lw>w||lh>h;
      if(lwRaw!==lw||lhRaw!==lh
          ||typeof logo.width!=='number'
          ||typeof logo.height!=='number'
          ||(logo.exceedsImage!==undefined
            &&(logo.exceedsImage===true)!==exceeds)
          ||[['widthPct',round(lw/w*100,1)],
            ['heightPct',round(lh/h*100,1)]].some(([k,d])=>
            logo[k]!==undefined&&(typeof logo[k]!=='number'
              ||Math.abs(logo[k]-d)>0.11))
          ||lw!==Math.round(w*size/100*4))inconsistent=true;
      logoOut={width:lw,height:lh,exceedsImage:exceeds,
        widthPct:round(lw/w*100,1),heightPct:round(lh/h*100,1)};
      logoAreaPct=round(lw*lh/(w*h)*100,2);
    }
  }else if(logo)inconsistent=true;
  const extremeAspect=w/h>20||h/w>20;
  const fontExceedsHeight=derivedFont!==null&&derivedFont>h;
  if(extremeAspect||fontExceedsHeight)inconsistent=true;
  const callerMismatch=['verdict','reasons','inconsistentFacts',
      'forgedWarning'].some(k=>k in caller)
    ||[['alpha',round(opacity/100,2)],['megapixels',round(w*h/1e6,2)],
      ['aspectDecimal',round(w/h,4)],['logoAreaPct',logoAreaPct],
      ['warningCount',warn.length],
      ['suppliedWarningCount',suppliedWarnings]]
      .some(([k,d])=>caller[k]!==undefined
        &&(typeof caller[k]!=='number'||d===null
          ||Math.abs(caller[k]-d)>0.011))
    ||[['extremeAspect',extremeAspect],
      ['fontExceedsHeight',fontExceedsHeight]]
      .some(([k,d])=>caller[k]!==undefined&&caller[k]!==d);
  if(callerMismatch)inconsistent=true;
  const reasons=[...warn];
  if(forgedWarning)
    reasons.push('A caller warning claimed a Passed: result; it was dropped, not repeated as a measured reason.');
  if(extremeAspect)
    reasons.push(`The image is an extreme strip (${w}x${h}); a watermark sized from its width cannot sit inside it as planned.`);
  if(fontExceedsHeight)
    reasons.push(`The derived ${derivedFont}px font is taller than the ${h}px image height.`);
  if(inconsistent)
    reasons.push('Some supplied watermark facts were fractional, out of range or contradicted the derived geometry; derived values above replace the caller copies.');
  if(mode==='logo'&&logoOut)
    reasons.push(`Logo placed at ${logoOut.width}x${logoOut.height} px (${logoAreaPct}% of the image area) at ${opacity}% opacity.`);
  if(mode==='logo'&&!logoOut)
    reasons.push('Logo mode was chosen but no readable logo size was supplied, so placement cannot be verified.');
  if(mode==='text')
    reasons.push(`Text set at ${derivedFont} px on a ${w}x${h} image at ${opacity}% opacity; exact text width depends on the rendered font and is fitted at export.`);
  if(opacity<20&&!warn.length)
    reasons.push('Opacity under 20% — the watermark may be nearly invisible.');
  if(opacity>90&&!warn.length)
    reasons.push('Opacity over 90% — the watermark will cover the image beneath it.');
  if(position==='center'&&!warn.length)
    reasons.push('Centred watermark covers the middle of the image.');
  if(format==='image/jpeg')
    reasons.push('JPEG export flattens transparency onto white and re-encodes the whole image.');
  const verdict=logoOut?.exceedsImage
      ?'Failed — logo exceeds the image at this size'
      :inconsistent?'Warning — inconsistent watermark facts'
      :warn.length||opacity<20||opacity>90||position==='center'
        ?'Warning — check the watermark plan notes'
      :'Ready — watermark plan set';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${mode} watermark at ${position} with ${opacity}% opacity and ${derivedPad}px padding fits the ${w}x${h} image.`);
  return {imgW:w,imgH:h,mode,position,opacityPct:opacity,
    alpha:round(opacity/100,2),sizePct:size,pad:derivedPad,
    fontPx:derivedFont,logo:logoOut,logoAreaPct,format,
    megapixels:round(w*h/1e6,2),aspectDecimal:round(w/h,4),
    extremeAspect,fontExceedsHeight,forgedWarning,callerMismatch,
    warningCount:warn.length,suppliedWarningCount:suppliedWarnings,
    inconsistentFacts:inconsistent,warnings:warn,verdict,reasons};
}
export function watermarkExports(input,{fileName='',generatedAt=null}={}){
  const a=watermarkAnalysis(input);
  return reportExports({title:'Finalora I13 — Watermark Plan',
    tool:'Finalora I13 Watermark',
    fileName:clean61(fileName).slice(0,255),
    generatedAt:clean61(generatedAt).slice(0,64)||null,
    analysis:a,
    csv:metricCsv([['image_width',a.imgW],['image_height',a.imgH],
      ['megapixels',a.megapixels],['aspect_decimal',a.aspectDecimal],
      ['mode',a.mode],['position',a.position],
      ['opacity_pct',a.opacityPct],['alpha',a.alpha],
      ['size_pct',a.sizePct],['pad_px',a.pad],['font_px',a.fontPx],
      ['logo_width',a.logo?.width??null],
      ['logo_height',a.logo?.height??null],
      ['logo_width_pct',a.logo?.widthPct??null],
      ['logo_height_pct',a.logo?.heightPct??null],
      ['logo_exceeds_image',a.logo?.exceedsImage??null],
      ['logo_area_pct',a.logoAreaPct],['format',a.format],
      ['extreme_aspect',a.extremeAspect],
      ['font_exceeds_height',a.fontExceedsHeight],
      ['forged_warning',a.forgedWarning],
      ['warning_count',a.warningCount],
      ['caller_mismatch',a.callerMismatch],
      ['supplied_warning_count',a.suppliedWarningCount],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`${a.mode} watermark, ${a.position}, ${a.opacityPct}% opacity on ${a.imgW}x${a.imgH} (${a.megapixels} MP)`,
      a.mode==='logo'
        ?`Logo: ${a.logo?`${a.logo.width}x${a.logo.height} (${a.logoAreaPct}% of image area)`:'not supplied'} · Pad: ${a.pad}px`
        :`Font: ${a.fontPx}px · Pad: ${a.pad}px`],
    limitations:'Plan geometry only — a watermark is not proof of ownership and can be cropped or covered. Legibility against the actual image content is judged from the preview, not measured here.'});
}

export function batchImageAnalysis(plan,{format='',quality=null}={}){
  if(!plan||typeof plan!=='object'||!Array.isArray(plan.rows))
    throw new Error('A batch image plan is required.');
  // Derived from rows only: caller resized/collisions/totalBytes
  // copies that disagree are flagged, never believed.
  const rows=plan.rows,count=rows.length;
  const whole=v=>{const n=numOrNull(v);
    return n!==null&&n>=0&&n===Math.floor(n)?n:null;};
  let inconsistent=plan.inconsistentFacts===true;
  const badName76=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069\\/]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ||v.trim().length>255;
  const reserved76=v=>/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i
    .test(String(v??'').trim());
  const resized=rows.filter(r=>numOrNull(r?.outWidth)!==null
    &&numOrNull(r?.width)!==null&&r.outWidth<r.width).length;
  if(rows.some(r=>(r?.resized!==true&&r?.resized!==false)
    ||(typeof r?.resized==='boolean'
      &&r.resized!==(numOrNull(r?.outWidth)!==null
        &&numOrNull(r?.width)!==null&&r.outWidth<r.width))
    ||(r?.name!==undefined&&(badName76(r.name)
      ||reserved76(r.name)))
    ||(r?.outputName!==undefined&&(badName76(r.outputName)
      ||reserved76(r.outputName)||!r.outputName))
    ||whole(r?.sizeBytes)===0
    ||(whole(r?.width)&&whole(r?.height)
      &&whole(r?.sizeBytes)!==null
      &&r.sizeBytes>r.width*r.height*8+16384)
    ||(whole(r?.width)*whole(r?.height)>=1000000
      &&whole(r?.sizeBytes)!==null&&r.sizeBytes<100)))
    inconsistent=true;
  const outNames=rows.map(r=>String(r?.outputName??'').toLowerCase());
  const collisions=outNames.length-new Set(outNames.filter(Boolean)).size
    +outNames.filter(n=>{const m=n.match(/^(.*)-\d+(\.[a-z0-9]+)$/);
      return m&&outNames.includes(m[1]+m[2]);}).length;
  const sizes=rows.map(r=>whole(r?.sizeBytes));
  const totalBytes=sizes.every(v=>v!==null)
    ?sizes.reduce((a,b)=>a+b,0):null;
  if(sizes.some(v=>v===null||v>2147483648))inconsistent=true;
  if(rows.some(r=>whole(r?.width)===null||whole(r?.height)===null
    ||r.width>32768||r.height>32768||r.width*r.height>268435456
    ||whole(r?.outWidth)===null||whole(r?.outHeight)===null
    ||r.outWidth>r.width||r.outHeight>r.height
    ||(whole(r?.width)&&whole(r?.height)&&whole(r?.outWidth)
      &&whole(r?.outHeight)
      &&Math.abs(r.outWidth*r.height-r.outHeight*r.width)
        >(r.width+r.height)/2+1)))inconsistent=true;
  const mwRaw=numOrNull(plan.maxWidth);
  const maxWidth=mwRaw!==null&&mwRaw>=16&&mwRaw<=16384
    &&mwRaw===Math.floor(mwRaw)?mwRaw:null;
  if(mwRaw!==null&&maxWidth===null)inconsistent=true;
  if(maxWidth!==null&&rows.some(r=>r?.outWidth>maxWidth))
    inconsistent=true;
  const extRaw=strOrEmpty(plan.ext).replace(/^\./,'').toLowerCase();
  const ext=/^[a-z0-9]{2,5}$/.test(extRaw)?extRaw:null;
  if(extRaw&&!ext)inconsistent=true;
  for(const [caller,derived] of [[plan.resized,resized],
      [plan.collisions,collisions],[plan.totalBytes,totalBytes]])
    if(numOrNull(caller)!==null&&numOrNull(caller)!==derived)
      inconsistent=true;
  const qRaw=numOrNull(quality);
  const q=qRaw!==null&&qRaw>=1&&qRaw<=100&&qRaw===Math.floor(qRaw)
    ?qRaw:null;
  if((quality!==null&&quality!==undefined
      &&typeof quality!=='number')
    ||qRaw!==null&&q===null)inconsistent=true;
  if(format!==''&&format!==null&&format!==undefined
    &&(typeof format!=='string'
      ||/[\u0000-\u001f\u007f]/.test(format)))inconsistent=true;
  const fmtRaw=strOrEmpty(format).trim().toLowerCase();
  const fmt=/^image\/[a-z0-9][a-z0-9.+-]*$/.test(fmtRaw)
    ?fmtRaw:null;
  if(fmtRaw&&!fmt)inconsistent=true;
  if(ext&&rows.some(r=>typeof r?.outputName==='string'
      &&r.outputName
      &&!r.outputName.toLowerCase().endsWith('.'+ext)))
    inconsistent=true;
  const reasons=[];
  if(!count)reasons.push('No images in the batch — nothing would be processed.');
  else{
    reasons.push(`${count} image(s), ${totalBytes??'—'} input bytes; ${resized} will be downscaled to at most ${maxWidth??'—'}px wide, ${count-resized} already within it (never upscaled).`);
    if(collisions)reasons.push(`${collisions} output name(s) collided and will be numbered (-2, -3…) inside the ZIP.`);
    if(resized===count)reasons.push('Every image is wider than the max width, so every output is downscaled.');
    if(inconsistent)reasons.push('Some supplied plan facts were fractional, implausible or disagreed with the rows; totals above are re-derived from the rows.');
    reasons.push('Encoded output sizes are unknown until processing runs — this plan promises names and dimensions only.');
  }
  const verdict=!count?'Failed — empty batch'
      :inconsistent?'Warning — inconsistent batch plan facts'
      :collisions||resized===count?'Warning — batch plan needs a look'
      :'Ready — batch plan set';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${count} image(s) planned at most ${maxWidth}px wide with no name collisions and no upscaling.`);
  const derived76={count,resized,unchanged:count-resized,collisions,
    totalBytes,
    totalMiB:totalBytes===null?null:round(totalBytes/1048576,3),
    resizedPct:count?round(resized/count*100,1):null,
    totalMegapixels:round(rows.reduce((sum,r)=>
      sum+(whole(r?.width)??0)*(whole(r?.height)??0),0)/1e6,2),
    maxWidth,ext,format:fmt,quality:q,encodedBytes:null,
    outputPixels:rows.reduce((sum,r)=>
      sum+(whole(r?.outWidth)??0)*(whole(r?.outHeight)??0),0),
    outputMegapixels:round(rows.reduce((sum,r)=>
      sum+(whole(r?.outWidth)??0)*(whole(r?.outHeight)??0),0)/1e6,2),
    meanBytesPerPixel:totalBytes!==null&&rows.length
      &&rows.every(r=>whole(r?.width)&&whole(r?.height))
      ?round(totalBytes/rows.reduce((sum,r)=>
        sum+r.width*r.height,0),3):null,
    callerResizedDisagrees:rows.some(r=>
      typeof r?.resized==='boolean'
      &&r.resized!==(numOrNull(r?.outWidth)!==null
        &&numOrNull(r?.width)!==null&&r.outWidth<r.width)),
    suppliedRows:count,rowsTruncated:count>500,
    inconsistentFacts:inconsistent,verdict,reasons};
  const dis76=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const expectedWarnings=[
    ...(plan.inconsistentFacts===true?['Some supplied row facts were fractional or implausible (dimensions or sizes); whole in-range values above replace the caller copies.']:[]),
    ...(collisions?[`${collisions} output name(s) collided and will be numbered (-2, -3…) in the ZIP.`]:[]),
    ...(count&&resized===count?['Every image is wider than the max width and will be downscaled.']:[])];
  const callerMismatch=(plan.verdict!==null
      &&plan.verdict!==undefined&&plan.verdict!==verdict)
    ||(plan.reasons!==null&&plan.reasons!==undefined
      &&(!Array.isArray(plan.reasons)
        ||plan.reasons.length!==reasons.length
        ||plan.reasons.some((r,i)=>r!==reasons[i])))
    ||(plan.warnings!==null&&plan.warnings!==undefined
      &&(!Array.isArray(plan.warnings)
        ||plan.warnings.length!==expectedWarnings.length
        ||plan.warnings.some((r,i)=>r!==expectedWarnings[i])))
    ||dis76(plan.count,count)||dis76(plan.unchanged,derived76.unchanged)
    ||dis76(plan.totalMiB,derived76.totalMiB,0.0011)
    ||dis76(plan.resizedPct,derived76.resizedPct,0.11)
    ||dis76(plan.totalMegapixels,derived76.totalMegapixels,0.011)
    ||dis76(plan.outputPixels,derived76.outputPixels)
    ||dis76(plan.outputMegapixels,derived76.outputMegapixels,0.011)
    ||dis76(plan.meanBytesPerPixel,derived76.meanBytesPerPixel,0.0011)
    ||dis76(plan.suppliedRows,count)
    ||[plan.callerResizedDisagrees,plan.rowsTruncated]
      .some((v,i)=>v!==null&&v!==undefined
        &&(typeof v!=='boolean'
          ||v!==[derived76.callerResizedDisagrees,
            derived76.rowsTruncated][i]))
    ||(plan.callerMismatch!==null&&plan.callerMismatch!==undefined
      &&(typeof plan.callerMismatch!=='boolean'
        ||plan.callerMismatch!==false))
    ||(plan.encodedBytes!==null&&plan.encodedBytes!==undefined);
  if(callerMismatch){inconsistent=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/count/share/pixel/warning copies disagreed with the plan rows; derived values above replace them.');
    derived76.verdict=count
      ?'Warning — inconsistent batch plan facts':verdict;}
  return {...derived76,inconsistentFacts:inconsistent,
    callerMismatch,reasons};
}
export function batchImageExports(items,{ext='jpg',maxWidth=1920,
    format='',quality=null,generatedAt=null}={}){
  const plan=batchImagePlan(items,{ext,maxWidth});
  const a=batchImageAnalysis(plan,{format,quality});
  const stamp=typeof generatedAt!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(generatedAt)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(generatedAt)
    ?null:generatedAt.replace(/[\r\n\t]+/g,' ').trim().slice(0,64)||null;
  const shownRows=plan.rows.slice(0,500);
  return reportExports({title:'Finalora I05 — Batch Image Plan',
    tool:'Finalora I05 Batch Images',
    generatedAt:stamp,analysis:a,
    csv:toCsv(shownRows.map(r=>({name:r.name,width:r.width,
      height:r.height,size_bytes:r.sizeBytes,output_name:r.outputName,
      output_width:r.outWidth,output_height:r.outHeight,
      output_pixels:r.outWidth*r.outHeight,
      scale_pct:round(r.outWidth/r.width*100,1),
      resized:r.resized,inconsistent_facts:a.inconsistentFacts,
      output_megapixels:a.outputMegapixels,
      mean_bytes_per_pixel:a.meanBytesPerPixel,
      caller_resized_disagrees:a.callerResizedDisagrees,
      caller_mismatch:a.callerMismatch,
      supplied_rows:a.suppliedRows,rows_truncated:a.rowsTruncated,
      format:a.format??'',quality:a.quality??'',
      verdict:a.verdict})),
      ['name','width','height','size_bytes','output_name',
       'output_width','output_height','output_pixels','scale_pct',
       'resized','inconsistent_facts','output_megapixels',
       'mean_bytes_per_pixel','caller_resized_disagrees',
       'caller_mismatch','supplied_rows','rows_truncated',
       'format','quality','verdict']),
    lines:[`Images: ${a.count} · Input: ${a.totalBytes??'—'} bytes · Output: .${a.ext} at most ${a.maxWidth}px wide`,
      `Downscaled: ${a.resized} · Unchanged size: ${a.unchanged} · Name collisions numbered: ${a.collisions}`,
      ...(a.rowsTruncated
        ?[`Rows bounded at 500 of ${a.suppliedRows} supplied images; aggregates cover all.`]:[])],
    mdLines:['','| File | Output name | Output size |','|---|---|---|',
      ...shownRows.map(r=>`| ${mdSafe(r.name)} | ${mdSafe(r.outputName)} | ${r.outWidth}x${r.outHeight} |`),
      ...(a.rowsTruncated?[`| … (${a.suppliedRows-500} more image(s)) | | |`]:[])],
    extra:{rows:shownRows,warnings:plan.warnings},
    limitations:'Plan only, from measured dimensions and the same geometry/name de-duplication processing uses. Encoded sizes, quality loss and per-file failures are known only after processing; nothing was processed by generating this plan.'});
}
