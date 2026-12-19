// Image Studio analysis, lazy group (Round 28): I01 compress target, I02 conversion, I15 trial encodes.
// Moved verbatim from analysis-image.js so tools/image.js can
// dynamically import only the group a tool needs, on file pick,
// instead of shipping every verdict/export builder with the studio.
// Measured facts only, Node-testable, no browser globals.
import {toCsv} from './text.js';
import {finite,round,numOrNull,strOrEmpty,mdSafe,metricCsv,reportExports} from './analysis-shared.js';

// ---- I15 trial-encode summary ---------------------------------------------
// trials: [{label,format,quality,bytes|null,error?}] — measured encodes.
export function trialEncodeSummary(trials,originalBytes){
  if(!Array.isArray(trials))throw new Error('Trials must be a list.');
  const orig=finite(originalBytes,'originalBytes');
  if(orig<0)throw new Error('originalBytes cannot be negative.');
  const clean=v=>String(v??'').replace(/[\r\n]+/g,' ').trim().slice(0,120);
  const ok=trials.filter(t=>Number.isFinite(t?.bytes)&&t.bytes>=0)
    .map(t=>({...t,label:clean(t.label)||'trial',
      format:clean(t.format).toLowerCase(),
      quality:Number.isFinite(t.quality)&&t.quality>=0&&t.quality<=100
        ?t.quality:null,bytes:Math.floor(t.bytes),
      savingsPct:orig>0?round((1-Math.floor(t.bytes)/orig)*100,1):null}))
    .sort((a,b)=>a.bytes-b.bytes);
  const failed=trials.filter(t=>!(Number.isFinite(t?.bytes)&&t.bytes>=0));
  return {ranked:ok,failed:failed.length,
    smallest:ok[0]??null,largest:ok[ok.length-1]??null,
    allLargerThanOriginal:ok.length>0&&orig>0&&ok.every(t=>t.bytes>=orig)};
}

// Highest-quality measured trial at or under a byte target, per format
// preference order given by the caller (first format with a fit wins only
// when preferFormat is set; otherwise the largest fit overall — closest
// to the target usually keeps the most quality). Returns null honestly
// when no measured trial fits; never extrapolates an unmeasured quality.
export function pickTrialUnder(trials,targetBytes){
  const target=finite(targetBytes,'targetBytes');
  if(target<=0)throw new Error('targetBytes must be positive.');
  const fits=(Array.isArray(trials)?trials:[])
    .filter(t=>Number.isFinite(t?.bytes)&&t.bytes>=0&&t.bytes<=target)
    .sort((a,b)=>b.bytes-a.bytes);
  return fits[0]??null;
}

// Round 35 pass 34 (I02): whole-pixel geometry, alpha derived from
// sampled counts/percents (a caller hasAlpha:false cannot hide
// transparent pixels; missing alpha facts stay unknown, not Ready),
// single-line source type/name, passed-reason on Ready.
const oneLine35=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
// Round 68 pass 63 (I02): a sub-16px frame, a forged/non-
// image source type, partial alpha counts that cannot prove
// the flag, and caller aspect/opaque/sampled/recommended/
// same-as-source/verdict copies that disagree downgrade
// (previously Ready); forged name/stamp dropped in exports.
export function imageConversionPlan({width,height,sizeBytes=null,
    sourceType='',alpha=null,pixels:callerPixels=null,
    megapixels:callerMp=null,bytesPerPixel:callerBpp=null,
    aspectDecimal:callerAspect=null,opaquePercent:callerOpaque=null,
    alphaSampledPixels:callerSampled=null,
    recommendedFormats:callerRecommended=null,
    sameAsSourceFormats:callerSame=null,
    hasAlpha:callerHasAlpha=null,alphaKnown:callerAlphaKnown=null,
    ...caller}={}){
  const wRaw=finite(width,'width'),hRaw=finite(height,'height');
  const w=Math.floor(wRaw),h=Math.floor(hRaw);
  if(w<1||h<1)throw new Error('Image dimensions must be positive.');
  if(w>1_000_000||h>1_000_000)
    throw new Error('Image dimensions are implausibly large.');
  // Round 56 pass 55 (I02): string/boolean dimensions or size,
  // bidi/non-string source type, an extreme strip, and a size
  // implausible for the pixel count (1 byte for megapixels, or
  // gigabytes for a thumbnail) downgrade instead of Ready.
  let inconsistent=wRaw!==w||hRaw!==h
    ||typeof width!=='number'||typeof height!=='number'
    ||(sizeBytes!==null&&sizeBytes!==undefined
      &&typeof sizeBytes!=='number')
    ||(sourceType!==''&&sourceType!==null&&sourceType!==undefined
      &&(typeof sourceType!=='string'
        ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(sourceType)))
    ||w/h>32||h/w>32;
  let bytes=numOrNull(sizeBytes);
  if(bytes!==null&&(bytes<=0||bytes!==Math.floor(bytes))){
    inconsistent=true;bytes=bytes>0?Math.floor(bytes):null;}
  let src=(typeof sourceType==='string'?sourceType:'')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().toLowerCase().slice(0,80)||null;
  const tinyFrame=w<16||h<16;
  if(tinyFrame)inconsistent=true;
  if(src&&(/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/
      .test(src)||!/^image\/[a-z0-9.+-]+$/.test(src))){
    inconsistent=true;
    const m=/^image\/[a-z0-9.+-]+/.exec(src);
    src=m?m[0]:null;}
  if(bytes!==null&&(bytes<Math.max(16,w*h/1000)
    ||bytes>w*h*64||bytes>8589934592))inconsistent=true;
  // Alpha facts: counts win over percents win over the caller flag.
  const cnt=k=>{const n=numOrNull(alpha?.[k]);
    return n!==null&&n>=0&&n===Math.floor(n)?n:null;};
  const tCount=cnt('transparent'),trCount=cnt('translucent'),
    oCount=cnt('opaque');
  let sampled=cnt('sampled');
  if(sampled!==null&&sampled===0)sampled=null;
  let tPct=numOrNull(alpha?.transparentPercent),
    trPct=numOrNull(alpha?.translucentPercent);
  for(const [k,v] of [['transparentPercent',tPct],
      ['translucentPercent',trPct]])
    if(v!==null&&(v<0||v>100)){inconsistent=true;
      if(k==='transparentPercent')tPct=null;else trPct=null;}
  if(tPct!==null&&trPct!==null&&tPct+trPct>100.1){
    inconsistent=true;tPct=trPct=null;}
  let hasAlpha=null,alphaKnown=false;
  if(tCount!==null&&trCount!==null&&oCount!==null
      &&tCount+trCount+oCount>0){
    const total=tCount+trCount+oCount;
    if(sampled!==null&&sampled!==total)inconsistent=true;
    sampled=total;
    const dT=round(tCount/total*100,1),dTr=round(trCount/total*100,1);
    if((tPct!==null&&Math.abs(tPct-dT)>0.05)
        ||(trPct!==null&&Math.abs(trPct-dTr)>0.05))inconsistent=true;
    tPct=dT;trPct=dTr;hasAlpha=tCount+trCount>0;alphaKnown=true;
  }else if(tPct!==null||trPct!==null){
    hasAlpha=(tPct??0)>0||(trPct??0)>0;alphaKnown=sampled!==null;
    if(!alphaKnown)inconsistent=true;
  }else if(alpha&&typeof alpha.hasAlpha==='boolean'&&sampled!==null){
    hasAlpha=alpha.hasAlpha;alphaKnown=true;
  }
  if(alpha&&typeof alpha.hasAlpha==='boolean'&&hasAlpha!==null
      &&alpha.hasAlpha!==hasAlpha)inconsistent=true;
  const partialCounts=[tCount,trCount,oCount]
    .filter(v=>v!==null).length;
  if(partialCounts>0&&partialCounts<3){
    if((tCount??0)+(trCount??0)>0&&hasAlpha!==true){
      hasAlpha=true;alphaKnown=sampled!==null;}
    if(alpha?.hasAlpha===false&&(tCount??0)+(trCount??0)>0)
      inconsistent=true;
    if(oCount!==null&&tCount===null&&trCount===null
      &&sampled!==null&&oCount>sampled)inconsistent=true;}
  if(alpha&&['transparent','translucent','opaque','sampled',
      'transparentPercent','translucentPercent'].some(k=>
      alpha[k]!==undefined&&alpha[k]!==null
      &&typeof alpha[k]!=='number'))inconsistent=true;
  if(sampled!==null&&sampled>w*h*1.02+16)inconsistent=true;
  const callerMismatch=(callerPixels!==null&&callerPixels!==w*h)
    ||(callerMp!==null&&Math.abs(callerMp-w*h/1e6)>0.005)
    ||(callerBpp!==null&&bytes!==null
      &&Math.abs(callerBpp-bytes/(w*h))>0.00005);
  if(callerMismatch)inconsistent=true;
  if(hasAlpha===null)hasAlpha=false;
  const formats=[
    {format:'image/jpeg',label:'JPEG',lossy:true,preservesAlpha:false,
     note:hasAlpha?'Transparency is composited onto white — the alpha channel is lost.'
       :alphaKnown?'No transparency detected in sampled pixels, so nothing structural is lost.'
       :'Transparency was not measured, so JPEG may flatten alpha onto white.'},
    {format:'image/png',label:'PNG',lossy:false,preservesAlpha:true,
     note:'Lossless and preserves transparency; often much larger than JPEG/WebP for photographs.'},
    {format:'image/webp',label:'WebP',lossy:true,preservesAlpha:true,
     note:'Preserves transparency and usually compresses smaller than JPEG at similar quality; encoder support varies by browser and is verified at encode time.'},
  ].map(f=>({...f,sameAsSource:src===f.format,
    recommended:hasAlpha||!alphaKnown?f.preservesAlpha
      :f.format!=='image/png'}));
  const dis63=(v,d,tol=0.0011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const listDiff63=(v,d)=>v!==null&&v!==undefined
    &&(!Array.isArray(v)||v.length!==d.length
      ||v.some((x,i)=>x!==d[i]));
  const callerMismatch63=dis63(callerAspect,round(w/h,4))
    ||dis63(callerOpaque,tPct!==null&&trPct!==null
      ?round(100-tPct-trPct,1):null,0.11)
    ||dis63(callerSampled,sampled,0)
    ||listDiff63(callerRecommended,
      formats.filter(f=>f.recommended).map(f=>f.label))
    ||listDiff63(callerSame,
      formats.filter(f=>f.sameAsSource).map(f=>f.label))
    ||(callerHasAlpha!==null&&callerHasAlpha!==hasAlpha)
    ||(callerAlphaKnown!==null&&callerAlphaKnown!==alphaKnown)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller);
  if(callerMismatch63)inconsistent=true;
  const reasons=[];
  if(hasAlpha)reasons.push(`Transparency in sampled pixels (${tPct??'?'}% fully transparent, ${trPct??'?'}% translucent) — JPEG would flatten it onto white.`);
  else if(!alphaKnown)
    reasons.push('Transparency was not measured on sampled pixels, so whether JPEG would flatten alpha is unknown — PNG/WebP preserve it either way.');
  if(inconsistent)
    reasons.push('Some supplied conversion facts were fractional, out of range or contradicted each other; derived values above replace the caller copies.');
  if(src&&formats.some(f=>f.sameAsSource))
    reasons.push(`Converting to the source format (${src}) still re-encodes: embedded metadata is dropped and lossy formats lose a generation.`);
  reasons.push('Animated GIF/WebP becomes a still first frame; embedded metadata (EXIF etc.) is not carried into the re-encode.');
  const verdict=hasAlpha?'Warning — transparency present'
      :!alphaKnown?'Warning — transparency not measured'
      :inconsistent?'Warning — inconsistent conversion facts'
      :'Ready — no transparency detected (sampled)';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${sampled} sampled pixel(s) showed no transparency at ${w}x${h}, so JPEG/WebP lose nothing structural.`);
  return {width:w,height:h,sizeBytes:bytes,sourceType:src,
    pixels:w*h,megapixels:round(w*h/1e6,2),
    aspectDecimal:round(w/h,4),
    bytesPerPixel:bytes!==null?round(bytes/(w*h),4):null,
    hasAlpha,alphaKnown,transparentPercent:tPct,
    translucentPercent:trPct,
    opaquePercent:tPct!==null&&trPct!==null
      ?round(100-tPct-trPct,1):null,
    alphaSampledPixels:sampled,formats,
    recommendedFormats:formats.filter(f=>f.recommended).map(f=>f.label),
    sameAsSourceFormats:formats.filter(f=>f.sameAsSource)
      .map(f=>f.label),
    inconsistentFacts:inconsistent,tinyFrame,
    orientation:w>h?'landscape':w<h?'portrait':'square',
    rgbaMiB:round(w*h*4/1048576,3),
    sizeMiB:bytes!==null?round(bytes/1048576,3):null,
    callerMismatch:callerMismatch||callerMismatch63,verdict,reasons};
}

export function imageConversionExports(input,{fileName='',generatedAt=null}={}){
  const a=imageConversionPlan(input);
  const clean56=v=>{if(typeof v!=='string')return '';
    const t=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean56(fileName);
  generatedAt=clean56(generatedAt).slice(0,80)||null;
  const limitations='Transparency is measured on sampled pixels (downscaled scan), so a few transparent pixels in a large image can be missed. Output size is known only from a measured encode (the live trial encode in the tool), never estimated here.';
  return {analysis:a,
    csv:toCsv(a.formats.map(f=>({format:f.label,lossy:f.lossy,
      preserves_alpha:f.preservesAlpha,recommended:f.recommended,
      same_as_source:f.sameAsSource,note:f.note,
      source_type:a.sourceType??'',width:a.width,height:a.height,
      megapixels:a.megapixels,size_bytes:a.sizeBytes??'',
      bytes_per_pixel:a.bytesPerPixel??'',has_alpha:a.hasAlpha,
      alpha_known:a.alphaKnown,
      transparent_percent:a.transparentPercent??'',
      translucent_percent:a.translucentPercent??'',
      alpha_sampled_pixels:a.alphaSampledPixels??'',
      inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
      caller_mismatch:a.callerMismatch,pixels:a.pixels,
      opaque_percent:a.opaquePercent??'',
      recommended_formats:a.recommendedFormats.join(' '),
      tiny_frame:a.tinyFrame,orientation:a.orientation,
      rgba_mib:a.rgbaMiB,size_mib:a.sizeMiB??'',
      aspect_decimal:a.aspectDecimal})),
      ['format','lossy','preserves_alpha','recommended','same_as_source',
       'note','source_type','width','height','megapixels','size_bytes',
       'bytes_per_pixel','has_alpha','alpha_known','transparent_percent',
       'translucent_percent','alpha_sampled_pixels','inconsistent_facts',
       'verdict','caller_mismatch','pixels','opaque_percent',
       'recommended_formats','tiny_frame','orientation','rgba_mib',
       'size_mib','aspect_decimal']),
    markdown:['# Finalora I02 — Conversion Plan','',
      `- File: ${mdSafe(fileName)}`,`- Generated: ${generatedAt||'—'}`,
      `- Source: ${a.sourceType||'unknown'} · ${a.width}×${a.height} (${a.megapixels} MP)`,
      `- Transparency: ${a.alphaKnown?(a.hasAlpha?'present':'none detected (sampled)'):'not measured'}`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      ...a.formats.map(f=>`- **${f.label}**${f.recommended?' (recommended)':''}: ${f.note}`),
      '','## Limitations','',limitations,''].join('\n'),
    txt:['Finalora I02 — Conversion Plan',
      ...(fileName?[`File: ${fileName}`]:[]),
      `Source: ${a.sourceType||'unknown'} · ${a.width}×${a.height} (${a.megapixels} MP)`,
      `Transparency: ${a.alphaKnown?(a.hasAlpha?'present':'none detected (sampled)'):'not measured'}`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...a.formats.map(f=>`${f.label}${f.recommended?' (recommended)':''}: ${f.note}`),
      '',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora I02 Image Format Converter plan',
      fileName,generatedAt,...a,limitations},null,2)};
}

// ---- Round 17 pass 16: I01 compress target + I03 resize ------------------
// Thinnest remaining image handlers (no verdict/exports). The compress
// verdict judges the target against the measured original only — whether
// a quality setting reaches it is decided by measured trial encodes.
// Round 31 pass 30: whole-pixel/whole-byte normalisation (fractional
// caller facts never leak), single-line format/file name, derived
// pixels/aspect/target bytes-per-pixel/KiB, lossless-format and
// very-large-canvas cautions downgrading Ready, passed-reason.
// Round 52 pass 51 (I01): a format carrying extra words, an
// extreme-aspect strip, size/target too small for the claimed
// pixels and caller pixel/megapixel copies that disagree with
// width x height downgrade (previously Ready); facts derived.
// Round 67 pass 62 (I01): caller verdict/orientation/size-copy
// lies and a sub-16px frame (1x1 previously Ready) downgrade;
// forged format/name/stamp labels dropped whole.
// Round 57 pass 56 (I01): fractional dimensions/bytes, an
// implausible bytes-per-pixel (1x1 at 1e6 B/px), bidi in the
// format and caller saving/share copies that disagree with the
// derived target downgrade (previously Ready, bidi exported
// raw); forged name/stamp labels stripped in exports.
export function compressTargetAnalysis({width,height,sizeBytes,targetBytes,
    format='',pixels:callerPixels=null,megapixels:callerMp=null,
    savingBytes:callerSaving=null,savingPct:callerSavingPct=null,
    targetPctOfOriginal:callerTargetPct=null,
    bytesPerPixel:callerBpp=null,aspectRatio:callerAspect=null,
    ...caller}={}){
  const w=Math.floor(finite(width,'width')),
    h=Math.floor(finite(height,'height')),
    size=Math.floor(finite(sizeBytes,'sizeBytes')),
    target=Math.floor(finite(targetBytes,'targetBytes'));
  if(w<=0||h<=0)throw new Error('width and height must be positive.');
  // Round 38 pass 37: absurd dimensions are refused like I12 (a
  // 1e9x1e9 source minted 1e18 pixels); absurd byte counts and a
  // format carrying extra words are inconsistent facts. Only the
  // first format token is kept, so it cannot forge report lines.
  if(w>1_000_000||h>1_000_000)
    throw new Error('width and height are implausibly large.');
  if(size<=0)throw new Error('sizeBytes must be more than 0.');
  if(target<=0)throw new Error('targetBytes must be more than 0.');
  const fmtRaw=(typeof format==='string'?format:'')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().toLowerCase();
  const fmtToken=fmtRaw.split(/\s+/)[0].slice(0,80);
  const fmt=/^(passed|verdict|warning|failed|ready)[:\u2014-]/
    .test(fmtToken)?'':fmtToken;
  const pixels=w*h,targetPct=round(target/size*100,1);
  // Round 47 pass 46 (I01): a sub-64-byte original or target at
  // >=0.1 MP and control chars in the format downgrade (fractional
  // facts keep the Round 31 whole-unit floor); orientation and
  // saving-MiB facts are derived.
  // Round 43 pass 42 (I01): non-number facts, a non-string or
  // unknown format (a 'pnggg' previously read as lossless PNG)
  // and a >256 MP source are inconsistent; lossless is exact.
  const base=fmt.replace(/^image\//,'').replace(/^x-/,'');
  const known=['jpeg','jpg','png','webp','avif','gif','bmp',
    'tiff','svg+xml','heic','heif'];
  const tinyForPixels=pixels>=100000
    &&(size<pixels/2000||target<pixels/2000);
  const extremeAspect=w/h>50||w/h<0.02;
  const dis=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const fractionalFacts=[width,height,sizeBytes,targetBytes]
    .some(v=>typeof v==='number'&&v!==Math.floor(v));
  const implausibleBpp=size/pixels>4096||target/pixels>4096;
  const tinyFrame=w<16||h<16;
  const num62=(k,d,tol=0.011)=>caller[k]!==undefined
    &&(typeof caller[k]!=='number'||!Number.isFinite(caller[k])
      ||Math.abs(caller[k]-d)>tol);
  const callerMismatch=(callerPixels!==null
      &&callerPixels!==pixels)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller)
    ||num62('bitsPerPixel',round(size*8/pixels,3),0.0011)
    ||num62('targetBytesPerPixel',round(target/pixels,3),0.0011)
    ||num62('targetBitsPerPixel',round(target*8/pixels,3),0.0011)
    ||num62('sizeKiB',round(size/1024,1),0.11)
    ||num62('targetKiB',round(target/1024,1),0.11)
    ||num62('sizeMiB',round(size/1048576,2))
    ||num62('targetMiB',round(target/1048576,2))
    ||num62('sizeGiB',round(size/1073741824,3),0.0011)
    ||num62('targetGiB',round(target/1073741824,3),0.0011)
    ||num62('rgbaMiB',round(pixels*4/1048576,1),0.11)
    ||num62('rgbaGiB',round(pixels*4/1073741824,3),0.0011)
    ||num62('savingMiB',
      round(Math.max(0,size-target)/1048576,3),0.0011)
    ||(caller.orientation!==undefined&&caller.orientation!==
      (w>h?'landscape':w<h?'portrait':'square'))
    ||(caller.losslessSource!==undefined
      &&caller.losslessSource!==['png','bmp','gif','tiff']
        .includes(fmt.replace(/^image\//,'').replace(/^x-/,'')))
    ||(caller.veryLargeCanvas!==undefined
      &&caller.veryLargeCanvas!==(pixels>100_000_000))
    ||dis(callerSaving,Math.max(0,size-target))
    ||dis(callerSavingPct,
      round(Math.max(0,(1-target/size)*100),1),0.11)
    ||dis(callerTargetPct,targetPct,0.11)
    ||dis(callerBpp,round(size/pixels,2),0.011)
    ||dis(callerAspect,round(w/h,4),0.0011)
    ||(callerMp!==null&&(typeof callerMp!=='number'
      ||Math.abs(callerMp-pixels/1e6)>0.01));
  const inconsistent=size>10_000_000_000||target>10_000_000_000
    ||tinyForPixels||extremeAspect||callerMismatch||tinyFrame
    ||fmt!==fmtToken
    ||fractionalFacts||implausibleBpp
    ||(typeof format==='string'
      &&/[\u202a-\u202e\u2066-\u2069]/.test(format))
    ||(typeof format==='string'
      &&format.split(/\r?\n/)[0].trim().split(/\s+/)
        .filter(Boolean).length>1)
    ||[width,height,sizeBytes,targetBytes]
      .some(v=>typeof v!=='number')
    ||(pixels>=100000&&(size<64||target<64))
    ||(typeof format==='string'
      &&/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(format))
    ||(format!==''&&typeof format!=='string')
    ||(base!==''&&!known.includes(base))||pixels>256_000_000;
  const lossless=['png','bmp','gif','tiff'].includes(base);
  const huge=pixels>100_000_000;
  const reasons=[`Target is ${targetPct}% of the measured ${size}-byte original at ${w}x${h}.`];
  if(target>=size)reasons.push('Target is at or above the original size — re-encoding may still grow the file; no saving is needed or guaranteed.');
  else if(targetPct<10)reasons.push('Target under 10% of the original usually forces very low quality or smaller dimensions (I03); the trial encodes will show the smallest measured result.');
  else reasons.push('Measured trial encodes search for the highest quality at or under this target; the plan does not predict the quality they will reach.');
  if(lossless&&target<size)
    reasons.push(`Source format (${fmt}) is lossless/palette-based — reaching a smaller target usually means a lossy re-encode (JPEG/WebP), not the same format smaller.`);
  if(huge)
    reasons.push(`${round(pixels/1e6,1)} MP canvas: trial encodes hold full-size bitmaps in memory and may be slow or fail on low-memory devices.`);
  if(inconsistent)
    reasons.push('Some compress-target facts are inconsistent (non-number facts, an unknown format, a sub-64-byte original/target at this size, byte counts above 10 GB, or a source over 256 MP); whole derived values above replace caller copies.');
  const verdict=target>=size?'Warning — target is not smaller than the original'
      :targetPct<10?'Warning — aggressive target, quality loss likely'
      :huge?'Warning — very large canvas, trial encodes may strain memory'
      :inconsistent?'Warning — inconsistent compress-target facts'
      :'Ready — target set, trial encodes decide quality';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: target is below the original with ${round(target/pixels,3)} target bytes per pixel derived from the measured dimensions, saving ${size-target} bytes (${round((1-target/size)*100,1)}%) if reached.`);
  return {width:w,height:h,sizeBytes:size,targetBytes:target,
    format:fmt,pixels,megapixels:round(pixels/1e6,2),
    aspectRatio:round(w/h,4),
    bytesPerPixel:round(size/pixels,2),
    bitsPerPixel:round(size*8/pixels,3),
    targetBytesPerPixel:round(target/pixels,3),
    targetBitsPerPixel:round(target*8/pixels,3),
    sizeKiB:round(size/1024,1),targetKiB:round(target/1024,1),
    sizeMiB:round(size/1048576,2),targetMiB:round(target/1048576,2),
    sizeGiB:round(size/1073741824,3),
    targetGiB:round(target/1073741824,3),
    rgbaMiB:round(pixels*4/1048576,1),
    losslessSource:lossless,veryLargeCanvas:huge,
    orientation:w>h?'landscape':w<h?'portrait':'square',
    savingMiB:round(Math.max(0,size-target)/1048576,3),
    rgbaGiB:round(pixels*4/1073741824,3),
    tinyForPixels,extremeAspect,callerMismatch,tinyFrame,
    fractionalFacts,implausibleBytesPerPixel:implausibleBpp,
    inconsistentFacts:inconsistent,
    targetPctOfOriginal:targetPct,
    savingBytes:Math.max(0,size-target),
    savingPct:round(Math.max(0,(1-target/size)*100),1),
    verdict,reasons};
}
export function compressTargetExports(input,{fileName='',generatedAt=null}={}){
  const oneLine=v=>{if(typeof v!=='string')return '';
    const t=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=oneLine(fileName);
  const a=compressTargetAnalysis(input);
  return reportExports({title:'Finalora I01 — Compress to Target',
    tool:'Finalora I01 Compress to Target',fileName,
    generatedAt:oneLine(generatedAt).slice(0,80)||null,analysis:a,
    csv:metricCsv([['width',a.width],['height',a.height],
      ['pixels',a.pixels],['megapixels',a.megapixels],
      ['aspect_ratio',a.aspectRatio],
      ['size_bytes',a.sizeBytes],['target_bytes',a.targetBytes],
      ['size_kib',a.sizeKiB],['target_kib',a.targetKiB],
      ['size_mib',a.sizeMiB],['target_mib',a.targetMiB],
      ['size_gib',a.sizeGiB],['target_gib',a.targetGiB],
      ['rgba_mib',a.rgbaMiB],
      ['bytes_per_pixel',a.bytesPerPixel],
      ['bits_per_pixel',a.bitsPerPixel],
      ['target_bytes_per_pixel',a.targetBytesPerPixel],
      ['target_bits_per_pixel',a.targetBitsPerPixel],
      ['target_pct_of_original',a.targetPctOfOriginal],
      ['saving_bytes',a.savingBytes],['saving_pct',a.savingPct],
      ['orientation',a.orientation],['saving_mib',a.savingMiB],
      ['rgba_gib',a.rgbaGiB],
      ['tiny_for_pixels',a.tinyForPixels],
      ['tiny_frame',a.tinyFrame],
      ['extreme_aspect',a.extremeAspect],
      ['fractional_facts',a.fractionalFacts],
      ['implausible_bytes_per_pixel',a.implausibleBytesPerPixel],
      ['caller_mismatch',a.callerMismatch],
      ['lossless_source',a.losslessSource],
      ['very_large_canvas',a.veryLargeCanvas],
      ['inconsistent_facts',a.inconsistentFacts],
      ['format',a.format],['verdict',a.verdict]]),
    lines:[`Original: ${a.width}x${a.height} (${a.megapixels} MP), ${a.sizeBytes} bytes (${a.bitsPerPixel} bits/pixel)`,
      `Target: ${a.targetBytes} bytes (${a.targetPctOfOriginal}% of original, ${a.targetBitsPerPixel} bits/pixel)`,
      `Saving if reached: ${a.savingBytes} bytes (${a.savingPct}%, ${a.savingMiB} MiB) · Format: ${a.format||'not reported'} · Orientation: ${a.orientation} · Decoded RGBA: ${a.rgbaMiB} MiB`],
    limitations:'Plan only, from measured original size and dimensions. Achievable quality at the target is known only after measured trial encodes; PNG is lossless and often larger than a JPEG original.'});
}

// Round 59 pass 58 (I15): caller succeeded/failed/count/range/
// savings/headroom copies that disagree, bidi/forged/over-long
// trial labels, a sub-32-byte "encode" or original and over 100
// trials downgrade (previously Ready); export rows bounded at
// 100 with the true count, forged name/stamp labels stripped.
export function trialEncodeAnalysis(trials,originalBytes,
    {targetBytes=null,succeeded:callerOk=null,failed:callerFailed=null,
     trialCount:callerCount=null,sizeRangeBytes:callerRange=null,
     smallestSavedBytes:callerSaved=null,
     targetHeadroomBytes:callerHeadroom=null,
     succeededPct:callerOkPct=null,failedPct:callerFailPct=null,
     allLargerThanOriginal:callerAllLarger=null,
     duplicateTrials:callerDup=null}={}){
  const s=trialEncodeSummary(trials,originalBytes);
  // Round 45 pass 44: non-number original/target/trial facts, a
  // zero-byte "successful" encode, error+bytes contradictions,
  // control-char/non-string labels and duplicate format+quality
  // encodes downgrade Ready; MiB/pick-savings facts are derived.
  const targetRaw=numOrNull(targetBytes);
  const targetValid=targetBytes===null||targetBytes===undefined
    ||(typeof targetBytes==='number'&&targetRaw>0
      &&Number.isInteger(targetRaw)&&targetRaw<=1073741824);
  const target=targetValid?targetRaw:null;
  const pick=target!==null&&target>0?pickTrialUnder(trials,target):null;
  // Pass 38: absurd quality/bytes, a zero-byte original, duplicate
  // trials and non-image formats previously passed Ready; labels
  // could forge report lines. Savings/headroom are derived.
  const ctrl=/[\u0000-\u0008\u000b-\u001f\u007f]/;
  const seenTrial=new Set(),seenEncode=new Set();let dupTrial=0;
  for(const t of Array.isArray(trials)?trials:[]){
    const k=`${String(t?.label??'').trim().toLowerCase()}|${t?.format}|${t?.quality}`;
    const k2=`${String(t?.format??'').trim().toLowerCase()}|${t?.quality}`;
    if(seenTrial.has(k)||seenEncode.has(k2))dupTrial++;
    seenTrial.add(k);seenEncode.add(k2);}
  const labelIssues=(Array.isArray(trials)?trials:[]).filter(t=>
    typeof t?.label==='string'&&(/[\u202a-\u202e\u2066-\u2069]/.test(t.label)
      ||/^\s*(Passed|Verdict):/i.test(t.label)
      ||t.label.length>120)).length;
  const tinyTrials=(Array.isArray(trials)?trials:[]).filter(t=>
    typeof t?.bytes==='number'&&t.bytes>0&&t.bytes<32).length;
  const dis=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const totalTrials=Array.isArray(trials)?trials.length:0;
  const callerMismatch=dis(callerOk,s.ranked.length)
    ||dis(callerFailed,s.failed)||dis(callerCount,totalTrials)
    ||dis(callerRange,s.ranked.length
      ?s.largest.bytes-s.smallest.bytes:null)
    ||dis(callerSaved,s.smallest&&Number(originalBytes)>0
      ?Math.floor(Number(originalBytes))-s.smallest.bytes:null)
    ||dis(callerHeadroom,pick
      ?Math.floor(target)-Math.floor(pick.bytes):null)
    ||dis(callerOkPct,totalTrials
      ?round(s.ranked.length/totalTrials*100,1):null,0.11)
    ||dis(callerFailPct,totalTrials
      ?round(s.failed/totalTrials*100,1):null,0.11)
    ||dis(callerDup,dupTrial)
    ||(callerAllLarger!==null&&callerAllLarger!==undefined
      &&(typeof callerAllLarger!=='boolean'
        ||callerAllLarger!==s.allLargerThanOriginal));
  const inconsistentFacts=dupTrial>0||!targetValid||labelIssues>0
    ||tinyTrials>0||callerMismatch||totalTrials>100
    ||(typeof originalBytes==='number'&&originalBytes>0
      &&originalBytes<32&&s.ranked.length>0)
    ||typeof originalBytes!=='number'
    ||!Number.isInteger(Number(originalBytes))||Number(originalBytes)>1073741824||
    (Number(originalBytes)===0&&s.ranked.length>0)||
    (Array.isArray(trials)?trials:[]).some(t=>
      (t?.quality!==null&&t?.quality!==undefined&&
        !(Number.isFinite(t.quality)&&t.quality>=0&&t.quality<=100))||
      (t?.bytes!==null&&t?.bytes!==undefined&&
        (typeof t.bytes!=='number'||!Number.isFinite(t.bytes)
          ||t.bytes<=0||t.bytes>1073741824
          ||!Number.isInteger(t.bytes)))||
      (t?.error&&Number.isFinite(t?.bytes))||
      typeof t?.label!=='string'||ctrl.test(String(t?.label??''))
      ||(t?.format!==undefined&&(typeof t.format!=='string'
        ||!/^image\/[a-z0-9.+-]+$/i.test(String(t.format).trim())))||
      !String(t?.label??'').trim());
  const cleanLabel=v=>String(v??'').replace(/[\r\n]+/g,' ')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().replace(/^(Passed|Verdict):\s*/i,'').slice(0,120);
  const reasons=[];
  if(inconsistentFacts)reasons.push('A trial fact was absurd, fractional, duplicated or mislabelled (non-number/zero-byte encode, quality outside 0–100, bytes over 1 GiB, zero-byte original, invalid target, or a non-image format), so no clean Ready verdict is given.');
  if(callerMismatch)reasons.push('Caller trial totals (succeeded/failed counts, size range, savings or headroom) disagree with the measured trials; the measured values above replace them.');
  if(tinyTrials)reasons.push(`${tinyTrials} trial encode(s) under 32 bytes cannot hold a real image; those sizes are not trusted.`);
  if(!s.ranked.length)
    reasons.push('Every trial encode failed in this browser, so no measured size exists to choose from.');
  else{
    reasons.push(`${s.ranked.length} measured trial encode(s); smallest is ${cleanLabel(s.smallest.label)} at ${s.smallest.bytes} bytes${s.smallest.savingsPct===null?'':` (${s.smallest.savingsPct}% versus the original)`}.`);
    if(s.failed)reasons.push(`${s.failed} trial encode(s) failed (for example an unsupported encoder) and are excluded, not estimated.`);
    if(s.allLargerThanOriginal)
      reasons.push('Every measured trial is larger than the original file — keeping the original is the smallest option.');
    if(target!==null&&target>0)
      reasons.push(pick
        ?`Largest measured trial at or under the ${target}-byte target: ${cleanLabel(pick.label)} at ${pick.bytes} bytes.`
        :`No measured trial fits the ${target}-byte target; no unmeasured quality is extrapolated.`);
  }
  const verdict=!s.ranked.length?'Failed — no trial encode succeeded'
      :s.allLargerThanOriginal?'Warning — original is already smallest'
      :target!==null&&target>0&&!pick?'Warning — no measured trial fits the target'
      :s.failed?'Warning — some encoders failed'
      :inconsistentFacts?'Warning — inconsistent trial facts'
      :'Ready — measured trials to choose from';
  if(verdict.startsWith('Ready'))
    reasons.push(`Passed: ${s.ranked.length} measured trial(s), smallest ${s.smallest.bytes} bytes (${s.smallest.savingsPct}% versus the original)${pick?`, largest fit leaves ${Math.floor(target)-Math.floor(pick.bytes)} byte(s) of target headroom`:''} — every size measured, none estimated.`);
  return {originalBytes:numOrNull(originalBytes),
    inconsistentFacts,duplicateTrials:dupTrial,
    callerMismatch,labelIssues,tinyTrials,
    largestBytes:s.largest?s.largest.bytes:null,
    succeededPct:s.ranked.length+s.failed
      ?round(s.ranked.length/(s.ranked.length+s.failed)*100,1):null,
    sizeRangeBytes:s.ranked.length
      ?s.largest.bytes-s.smallest.bytes:null,
    smallestSavedBytes:s.smallest&&Number(originalBytes)>0
      ?Math.floor(Number(originalBytes))-s.smallest.bytes:null,
    targetHeadroomBytes:pick?Math.floor(target)-Math.floor(pick.bytes):null,
    originalMiB:typeof originalBytes==='number'
      ?round(originalBytes/1048576,3):null,
    smallestMiB:s.smallest?round(s.smallest.bytes/1048576,3):null,
    targetPctOfOriginal:target!==null&&Number(originalBytes)>0
      ?round(target/Number(originalBytes)*100,1):null,
    pickSavingsPct:pick&&Number(originalBytes)>0
      ?round((1-Math.floor(pick.bytes)/Number(originalBytes))*100,1)
      :null,
    failedPct:s.ranked.length+s.failed
      ?round(s.failed/(s.ranked.length+s.failed)*100,1):null,
    trialCount:Array.isArray(trials)?trials.length:0,
    succeeded:s.ranked.length,failed:s.failed,
    smallest:s.smallest?{label:cleanLabel(s.smallest.label),format:s.smallest.format,
      quality:s.smallest.quality??null,bytes:s.smallest.bytes,
      savingsPct:s.smallest.savingsPct}:null,
    allLargerThanOriginal:s.allLargerThanOriginal,
    targetBytes:target,
    pick:pick?{label:cleanLabel(pick.label),
      format:String(pick.format??'').replace(/[\r\n]+/g,' ').trim().toLowerCase(),
      quality:Number.isFinite(pick.quality)&&pick.quality>=0&&pick.quality<=100
        ?pick.quality:null,bytes:Math.floor(pick.bytes)}:null,
    verdict,reasons};
}
export function trialEncodeExports(trials,originalBytes,
    {targetBytes=null,fileName='',generatedAt=null}={}){
  const a=trialEncodeAnalysis(trials,originalBytes,{targetBytes});
  const oneLine=v=>typeof v==='string'?v.replace(/[\r\n]+/g,' ')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().replace(/^(Passed|Verdict):\s*/i,'').slice(0,300):'';
  const cleanLabel=v=>oneLine(v).slice(0,120);
  const allRows=Array.isArray(trials)?trials:[];
  const rows=allRows.slice(0,100).map(x=>({
    label:cleanLabel(x?.label),format:oneLine(x?.format).toLowerCase(),
    quality:Number.isFinite(x?.quality)&&x.quality>=0&&x.quality<=100
      ?x.quality:'',
    bytes:Number.isFinite(x?.bytes)&&x.bytes>=0?Math.floor(x.bytes):'',
    savings_pct:Number.isFinite(x?.bytes)&&x.bytes>=0&&originalBytes>0
      ?round((1-Math.floor(x.bytes)/originalBytes)*100,1):'',
    saved_bytes:Number.isFinite(x?.bytes)&&x.bytes>=0&&originalBytes>0
      ?Math.floor(originalBytes)-Math.floor(x.bytes):'',
    failed:!(Number.isFinite(x?.bytes)&&x.bytes>0),
    inconsistent_facts:a.inconsistentFacts,verdict:a.verdict,
    original_bytes:a.originalBytes??'',
    target_bytes:a.targetBytes??'',
    succeeded_pct:a.succeededPct??'',
    caller_mismatch:a.callerMismatch,label_issues:a.labelIssues,
    tiny_trials:a.tinyTrials,trial_count:a.trialCount,
    rows_truncated:Math.max(0,allRows.length-100)}));
  return reportExports({title:'Finalora I15 — Size Trial Report',
    tool:'Finalora I15 Size Estimator',fileName:oneLine(fileName),
    generatedAt:oneLine(generatedAt)||null,
    analysis:a,
    csv:toCsv(rows,['label','format','quality','bytes','savings_pct','failed',
      'saved_bytes','inconsistent_facts','verdict','original_bytes',
      'target_bytes','succeeded_pct','caller_mismatch','label_issues',
      'tiny_trials','trial_count','rows_truncated']),
    lines:[`Original: ${a.originalBytes??'—'} bytes (${a.originalMiB??'—'} MiB) · Trials measured: ${a.succeeded}/${a.trialCount} (${a.succeededPct??'—'}%)`,
      `Smallest: ${a.smallest?`${a.smallest.label} (${a.smallest.bytes} bytes)`:'none succeeded'}${a.targetBytes?` · Target: ${a.targetBytes} bytes (${a.targetPctOfOriginal??'—'}% of original)`:''}`],
    mdLines:['','| Trial | Measured bytes |','|---|---:|',
      ...rows.map(r=>`| ${mdSafe(r.label)} | ${r.bytes===''?'failed':r.bytes} |`)],
    extra:{trials:rows,trialCount:a.trialCount,
      rowsTruncated:Math.max(0,allRows.length-100)},
    limitations:'Every size is a real trial encode of this image in this browser, measured — not an estimate. JPEG trials composite transparency onto white. Other encoders may differ slightly, and no unmeasured quality is extrapolated for a target.'});
}
