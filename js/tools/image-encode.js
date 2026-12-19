// Image Studio encode tool builds (I01, I02, I15), split verbatim
// from js/tools/image.js in Round 49 so opening Image Studio (or
// any other image tool) does not download this group: image.js
// dynamically imports it on first file pick in one of these tools
// (loading state, honest failure + Retry via loadAnalysis there).
// Shared shell/helpers stay in image.js and are imported from it;
// the picker shell itself renders before this module loads, so
// first paint is unchanged. Bodies are byte-identical to the
// pre-split handlers apart from the wrapper line/ending.
import {el,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,formatBytes} from '../ui.js';
import {num,fileStem} from '../lib/text.js';
import {t} from '../lib/i18n.js';
import {loadAnalysis,loadEncode,loadEncodeMath,drawTo,toBlob,fmtOptions,extFor,busy,thumb,showOptRecordSave,encodeControls} from './image.js';

export const builds={
buildI01:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadEncodeMath,out);
  if(!analysis)return;
  const {compressTargetExports,findQualityForTarget}=analysis;
  const targetKB=numInput(500,{min:10,max:51200});
  const targetFmt=selectInput(fmtOptions().filter(([v])=>v!=='image/png'),'image/jpeg');
  const targetBtn=el('button',{class:'btn'},t('image.i01.compressTargetButton'));
  const targetOptBox=el('div',{});
  targetBtn.onclick=busy(targetBtn,st,async()=>{
    const target=Math.round(num(targetKB.value,500,10,51200)*1024);
    if(im.w*im.h>20*1024*1024)throw new Error(t('image.i01.errTargetTooLarge'));
    const c=drawTo(im.source,im.w,im.h,targetFmt.value==='image/jpeg'?'#ffffff':null);
    const found=await findQualityForTarget(
      q=>toBlob(c,targetFmt.value,q/100),target,
      {onStep:({quality,size,attempt})=>st.info(t('image.i01.trialStatus',
        {attempt,quality:String(quality),size:formatBytes(size),
         target:formatBytes(target)}))});
    const outputName=`${fileStem(im.file.name)}-compressed.${extFor(targetFmt.value)}`;
    downloadBlob(found.result,outputName);
    if(found.reached)st.ok(t('image.i01.downloadedTarget',
      {size:formatBytes(found.size),quality:String(found.quality),
       target:formatBytes(target),attempts:found.attempts}));
    else st.warn(t('image.i01.downloadedSmallest',
      {size:formatBytes(found.size),quality:String(found.quality),
       note:found.note}));
    showOptRecordSave(targetOptBox,[{tool:'I01',
      originalName:im.file.name,outputName,
      originalSizeBytes:im.file.size,optimizedSizeBytes:found.size,
      optimizedFormat:targetFmt.value,optimizedWidth:c.width,
      optimizedHeight:c.height,quality:found.quality}],st);
  });
  const planBox=el('div',{});
  const buildCompress=()=>compressTargetExports({width:im.w,height:im.h,
    sizeBytes:im.file.size,
    targetBytes:Math.round(num(targetKB.value,500,10,51200)*1024),
    format:targetFmt.value},
    {fileName:im.file.name,generatedAt:new Date().toISOString()});
  const showCompress=()=>{try{const a=buildCompress().analysis;
      planBox.replaceChildren(resultTable([[t('image.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('image.common.note'),x])]));
    }catch(e){planBox.replaceChildren(
      el('p',{role:'status',class:'status error'},e.message));}};
  targetKB.addEventListener('input',showCompress);
  targetFmt.addEventListener('change',showCompress);showCompress();
  const dlCompress=(get,name,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(im.file.name)}-compress-plan.${name}`,mime);
      st.ok(t('image.i01.compressPlanDownloaded',{format:name.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('image.i01.downloadCompressPlan',{format:name.toUpperCase()}));
  out.append(thumb(im),
    resultTable([[t('image.common.original'),
        t('image.common.originalValue',{width:String(im.w),
          height:String(im.h),size:formatBytes(im.file.size)})],
      [t('image.common.note'),t('image.i01.reencodeNote')]]),
    encodeControls(im,st,{optRecordTool:'I01'}),
    el('h3',{},t('image.i01.orTargetHeading')),
    el('p',{class:'hint'},t('image.i01.targetHint')),
    el('div',{class:'controls'},field(t('image.common.targetSizeField'),targetKB),
      field(t('image.common.format'),targetFmt),targetBtn),
    planBox,
    el('div',{class:'controls'},
      dlCompress(()=>buildCompress().json,'json','application/json'),
      dlCompress(()=>buildCompress().csv,'csv','text/csv'),
      dlCompress(()=>buildCompress().markdown,'md','text/markdown'),
      dlCompress(()=>buildCompress().txt,'txt','text/plain;charset=utf-8')),
    targetOptBox);
},
buildI02:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadEncodeMath,out);
  if(!analysis)return;
  const {imageConversionExports,alphaStats}=analysis;
  // Sampled alpha scan (stated as sampled) so format advice is measured.
  const sc=drawTo(im.source,Math.min(400,im.w),Math.min(400,im.w)*im.h/im.w);
  const stats=alphaStats(sc.getContext('2d').getImageData(0,0,sc.width,sc.height).data);
  const advice=stats.hasAlpha
    ?t('image.i02.adviceAlpha',
      {transparent:String(stats.transparentPercent),
       translucent:String(stats.translucentPercent)})
    :t('image.i02.adviceNoAlpha');
  const build=()=>imageConversionExports({width:im.w,height:im.h,
    sizeBytes:im.file.size,sourceType:im.file.type,alpha:stats},
    {fileName:im.file.name,generatedAt:new Date().toISOString()});
  const plan=build().analysis;
  const dl=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(im.file.name)}-conversion-plan.${ext}`,mime);
    st.ok(t('image.i02.conversionPlanDownloaded'));}},
    t('image.i02.downloadPlan',{format:ext.toUpperCase()}));
  out.append(thumb(im),
    el('p',{class:'hint'},t('image.i02.conversionHint')),
    resultTable([[t('image.i02.sourceFormat'),
        im.file.type||t('image.i02.unknownType')],
      [t('image.common.dimensionsLabel'),
        t('image.common.dimensions',{width:String(im.w),height:String(im.h)})],
      [t('image.common.fileSize'),formatBytes(im.file.size)],
      [t('image.i02.transparencySampled'),
        stats.hasAlpha?t('image.i02.present'):t('image.i02.noneDetected')],
      [t('image.common.verdict'),plan.verdict],
      [t('image.i02.formatAdvice'),advice],
      ...plan.reasons.slice(stats.hasAlpha?1:0)
        .map(x=>[t('image.common.note'),x])]),
    dataTable([t('image.common.format'),t('image.i02.lossyHead'),
        t('image.i02.keepsTransparencyHead'),t('image.i02.recommendedHead'),
        t('image.i02.whatHappensHead')],
      plan.formats.map(f=>[f.label,
        f.lossy?t('image.common.yes'):t('image.i02.noLossless'),
        f.preservesAlpha?t('image.common.yes'):t('image.i02.noFlattened'),
        f.recommended?t('image.common.yes'):t('image.common.no'),f.note])),
    el('div',{class:'controls'},
      dl(()=>build().json,'json','application/json'),
      dl(()=>build().csv,'csv','text/csv'),
      dl(()=>build().markdown,'md','text/markdown'),
      dl(()=>build().txt,'txt','text/plain;charset=utf-8')),
    encodeControls(im,st,{defaultFmt:stats.hasAlpha?'image/png':'image/jpeg'}));
},
buildI15:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadEncode,out);
  if(!analysis)return;
  const {trialEncodeSummary,pickTrialUnder,trialEncodeExports}=analysis;
  st.info(t('image.i15.runningTrials'));
  const trials=[];
  // JPEG needs an opaque background; PNG/WebP trials keep transparency so
  // their measured sizes are honest for transparent images.
  const opaque=drawTo(im.source,im.w,im.h,'#ffffff');
  const plain=drawTo(im.source,im.w,im.h);
  const trial=async(label,format,quality,canvas)=>{
    try{const b=await toBlob(canvas,format,quality===null?undefined:quality/100);
      trials.push({label,format,quality,bytes:b.size,blob:b});}
    catch(e){trials.push({label,format,quality,bytes:null,
      error:format==='image/webp'?t('image.i15.unsupportedEncoder')
        :e.message});}};
  for(const q of [95,85,75,60,45])await trial(
    t('image.i15.jpegQualityLabel',{quality:String(q)}),'image/jpeg',q,opaque);
  for(const q of [90,75,60])await trial(
    t('image.i15.webpQualityLabel',{quality:String(q)}),'image/webp',q,plain);
  await trial(t('image.i15.pngLosslessLabel'),'image/png',null,plain);
  const summary=trialEncodeSummary(trials,im.file.size);
  const rows=trials.map(x=>[x.label,x.bytes===null?x.error
    :im.file.size?t('image.i15.trialSizeValue',{size:formatBytes(x.bytes),
        sign:x.bytes<im.file.size?'−':'+',
        pct:String(Math.abs(Math.round((1-x.bytes/im.file.size)*100)))})
      :formatBytes(x.bytes)]);
  // Target picker over measured trials only — no extrapolated quality.
  const targetKb=numInput(Math.max(1,Math.round(im.file.size/2048)),{min:1});
  const pickBox=el('div',{}),verdictBox=el('div',{});
  // Round 22 pass 21: verdict follows the target; downloads export the
  // measured trials (never the blobs) in four formats.
  const buildTrials=()=>trialEncodeExports(trials,im.file.size,
    {targetBytes:num(targetKb.value,0,0)*1024||null,fileName:im.file.name,
     generatedAt:new Date().toISOString()});
  const showPick=()=>{
    const ta=buildTrials().analysis;
    verdictBox.replaceChildren(resultTable(
      [[t('image.common.verdict'),ta.verdict],
       ...ta.reasons.map(x=>[t('image.common.note'),x])]));
    const target=num(targetKb.value,0,0)*1024;
    const pick=target>0?pickTrialUnder(trials,target):null;
    pickBox.replaceChildren(pick
      ?el('div',{},el('p',{class:'status ok'},
          t('image.i15.largestTrial',{target:formatBytes(target),
            label:pick.label,size:formatBytes(pick.bytes)})),
        el('button',{class:'btn primary',onclick:()=>{
          downloadBlob(pick.blob,`${fileStem(im.file.name)}.${extFor(pick.format)}`);
          st.ok(t('image.i15.downloadedTrial',{label:pick.label,
            size:formatBytes(pick.bytes)}));}},
          t('image.i15.downloadMeasured')))
      :el('p',{class:'status warn'},
          t('image.i15.noTrialFits',{target:formatBytes(target),
            smallest:summary.smallest?formatBytes(summary.smallest.bytes)
              :t('image.i15.unavailable')})));
  };
  targetKb.addEventListener('input',showPick);showPick();
  out.append(thumb(im,480),resultTable([[t('image.common.original'),
      t('image.common.originalValue',{width:String(im.w),
        height:String(im.h),size:formatBytes(im.file.size)})],
    [t('image.i15.smallestLabel'),summary.smallest
      ?t('image.i15.smallestValue',{label:summary.smallest.label,
          size:formatBytes(summary.smallest.bytes)})
      :t('image.i15.noneSucceeded')],
    ...(summary.allLargerThanOriginal
      ?[[t('image.common.note'),t('image.i15.allLargerNote')]]:[])]),
    dataTable([t('image.i15.trialHead'),t('image.i15.measuredSizeHead')],rows),
    el('div',{class:'controls'},
      field(t('image.common.targetSizeField'),targetKb)),
    pickBox,verdictBox,
    el('div',{class:'controls'},
      ...[['json','application/json','JSON'],['csv','text/csv','CSV'],
          ['md','text/markdown','Markdown'],
          ['txt','text/plain;charset=utf-8','TXT']]
        .map(([ext,mime,label])=>el('button',{class:'btn',onclick:()=>{
          const ex=buildTrials();
          downloadText(ext==='md'?ex.markdown:ex[ext],
            `${fileStem(im.file.name)}-size-trials.${ext}`,mime);
          st.ok(ext==='json'?t('image.i15.trialJsonDownloaded')
            :t('image.i15.trialReportDownloaded',{format:label}));}},
          ext==='json'?t('image.i15.downloadTrialJson')
            :t('image.i15.downloadReportFormat',{format:label})))),
    el('p',{class:'hint'},t('image.i15.trialsHint')));
  st.ok(t('image.i15.trialsComplete'));
},
};
