// Image Studio compose tool builds (I05, I13, I14), split verbatim
// from js/tools/image.js in Round 49 so opening Image Studio (or
// any other image tool) does not download this group: image.js
// dynamically imports it on first file pick in one of these tools
// (loading state, honest failure + Retry via loadAnalysis there).
// Shared shell/helpers stay in image.js and are imported from it;
// the picker shell itself renders before this module loads, so
// first paint is unchanged. Bodies are byte-identical to the
// pre-split handlers apart from the wrapper line/ending.
import {el,filePicker,progressBar,validateFiles,resultTable,dataTable,downloadBlob,field,numInput,selectInput,textInput,formatBytes} from '../ui.js';
import {num,fileStem} from '../lib/text.js';
import {t} from '../lib/i18n.js';
import {loadAnalysis,loadCompose,loadBatch,loadZip,MAX_PIXELS,MAX_CANVAS_PIXELS,MAX_BATCH_BYTES,loadImage,drawTo,toBlob,fmtOptions,extFor,qualityOf,busy,planPanel,thumb,showOptRecordSave,SHEET_RATIOS,contactSheetPlan,watermarkPlan} from './image.js';

export const builds={
buildI05:async({loaded,out,st})=>{
  const analysis=await loadAnalysis(loadCompose,out);
  if(!analysis)return;
  const {batchImagePlan,batchImageExports}=analysis;
  const fmt=selectInput(fmtOptions(),'image/jpeg'),q=numInput(85,{min:1,max:100}),maxW=numInput(1920,{min:16,max:16384});
  fmt.setAttribute('aria-label',t('image.common.format'));
  const prog=progressBar();
  // Engine is decided when processing starts (worker handshake), and the
  // label always states which engine actually ran — including the exact
  // fallback reason when the worker path is unavailable.
  const engineLabel=el('p',{class:'hint'},t('image.i05.engineHint'));
  let controller=null;
  const optBox=el('div',{});
  const btn=el('button',{class:'btn primary'},t('image.i05.processButton'));
  btn.onclick=busy(btn,st,async()=>{
    controller=new AbortController();
    try{
      st.info(t('image.i05.loadingEngine'));
      engineLabel.textContent=t('image.i05.engineLoading');
      let processImagesInBatch;
      try{({processImagesInBatch}=await loadBatch());}
      catch(e){
        engineLabel.textContent=t('image.i05.engineLoadFailed');
        // busy() re-enables the button: pressing it again is the retry,
        // and a failed load is not cached, so the retry really retries.
        throw new Error(t('image.i05.errEngineLoad'),{cause:e});
      }
      if(controller.signal.aborted||!engineLabel.isConnected){
        st.warn(t('image.i05.batchCancelled'));return;
      }
      st.info(t('image.i05.processing'));
      const batch=await processImagesInBatch(
        loaded.map(im=>({name:im.file.name,
          outputName:`${fileStem(im.file.name)}.${extFor(fmt.value)}`,
          blob:im.file,size:im.file.size,type:im.file.type})),
        {format:fmt.value,quality:qualityOf(q),
          maxWidth:num(maxW.value,1920,16,16384),
          maxCanvasPixels:MAX_CANVAS_PIXELS,maxPixels:MAX_PIXELS},
        {signal:controller.signal,
          maxTotalOutputBytes:MAX_BATCH_BYTES,
          maxTotalMessage:t('image.i05.errBatchTooBig'),
          onEngine:info=>{engineLabel.textContent=
            t('image.i05.engineLine',{label:info.label});},
          onProgress:p=>{
            // If the user loaded different images or reset mid-batch,
            // this panel is detached — stop instead of finishing a
            // batch nobody is looking at.
            if(!engineLabel.isConnected)controller?.abort();
            else if(p.phase!=='main-thread-retry')prog.set(p.done,p.total);
          }});
      prog.done();
      const files=[],failures=[],okResults=[];let before=0,after=0;
      for(const result of batch.results){
        if(result.ok){
          files.push({name:result.outputName,data:result.data});
          okResults.push(result);
          before+=result.originalSize;after+=result.size;
        }else failures.push(`${result.name}: ${result.error}`);
      }
      if(!files.length)throw new Error(t('image.i05.errNoImages',
        {failures:failures.join(' ')}));
      // Actual ZIP entry names (sanitised/de-duplicated the same way
      // createZipBlob plans them) so a saved record's outputName is the
      // filename the user will extract and later add to the Passport.
      let createZipBlob,planZipEntries;
      try{({createZipBlob,planZipEntries}=await loadZip());}
      catch{throw new Error(t('image.i05.errZipLoad'));}
      const entryNames=planZipEntries(files.map(f=>
        ({name:f.name,size:f.data.length}))).entries.map(e=>e.name);
      downloadBlob(createZipBlob(files),'finalora-batch-images.zip');
      st.ok(t('image.i05.processedStatus',{done:files.length,
        total:loaded.length,before:formatBytes(before),
        after:formatBytes(after),label:batch.label,failures:failures.length
          ?t('image.i05.failuresPart',{failures:failures.join(' ')}):''}));
      showOptRecordSave(optBox,okResults.map((result,i)=>({tool:'I05',
        originalName:result.name,outputName:entryNames[i],
        originalSizeBytes:result.originalSize,
        optimizedSizeBytes:result.size,
        optimizedFormat:fmt.value,optimizedWidth:result.width,
        optimizedHeight:result.height,
        quality:fmt.value==='image/png'?null:Math.round(qualityOf(q)*100)})),st);
    }catch(e){
      prog.done();
      if(e?.code==='cancelled'||e?.name==='AbortError'){
        st.warn(t('image.i05.batchCancelled'));return;
      }
      throw e;
    }finally{controller=null;}
  });
  // Live plan (Round 12): exact output names/dimensions from the same
  // geometry + ZIP de-duplication processing uses — no size is promised,
  // encoded sizes are only known after processing.
  const planBox=el('div',{});
  const showPlan=()=>{
    try{
      const plan=batchImagePlan(loaded.map(im=>({name:im.file.name,width:im.w,
        height:im.h,size:im.file.size})),
        {ext:extFor(fmt.value),maxWidth:num(maxW.value,1920,16,16384)});
      planBox.replaceChildren(
        el('h3',{},t('image.i05.batchPlanHeading')),
        resultTable([[t('image.i05.imagesLabel'),plan.count],
          [t('image.i05.willDownscale'),plan.resized],
          [t('image.i05.alreadyWithin'),plan.unchanged],
          [t('image.i05.totalInputSize'),formatBytes(plan.totalBytes)]]),
        ...plan.warnings.map(w=>el('p',{role:'status',class:'status warn'},w)),
        dataTable([t('image.i05.fileHead'),t('image.i05.nowHead'),
            t('image.i05.outputNameHead'),t('image.i05.outputSizeHead')],
          plan.rows.slice(0,200).map(r=>[r.name,
            t('image.common.dimensions',{width:String(r.width),
              height:String(r.height)}),r.outputName,
            t('image.common.dimensions',{width:String(r.outWidth),
              height:String(r.outHeight)})])),
        plan.rows.length>200?el('p',{class:'hint'},
          t('image.i05.showingFirst',{count:plan.rows.length})):null,
        el('p',{class:'hint'},t('image.i05.batchPlanHint')));
    }catch(e){planBox.replaceChildren(el('p',{role:'status',class:'status warn'},e.message));}
  };
  // Round 22 pass 21: live batch verdict + 4-format plan downloads.
  const panel=planPanel(()=>batchImageExports(
    loaded.map(im=>({name:im.file.name,width:im.w,height:im.h,
      size:im.file.size})),
    {ext:extFor(fmt.value),maxWidth:num(maxW.value,1920,16,16384),
     format:fmt.value,
     quality:fmt.value==='image/png'?null:Math.round(qualityOf(q)*100),
     generatedAt:new Date().toISOString()}),
    'finalora-batch-plan',st,t('image.i05.batchPlanLabel'));
  const showAll=()=>{showPlan();panel.show();};
  fmt.addEventListener('change',showAll);maxW.addEventListener('input',showAll);
  q.addEventListener('input',panel.show);
  showAll();
  out.append(el('p',{},t('image.common.readyStatus',{count:loaded.length})),
   engineLabel,
   el('div',{class:'controls'},field(t('image.common.format'),fmt),
    field(t('image.i05.qualityFieldShort'),q),
    field(t('image.i05.maxWidthField'),maxW),btn,
    el('button',{class:'btn ghost',onclick:()=>controller?.abort()},
      t('image.common.cancel'))),prog.wrap,optBox,planBox,
    panel.box,panel.downloads);
},
buildI13:async({loaded:[im],out,st,registerDisposer})=>{
  const analysis=await loadAnalysis(loadCompose,out);
  if(!analysis)return;
  const {watermarkExports}=analysis;
  const text=textInput(t('image.i13.defaultText')),
    opacity=numInput(60,{min:5,max:100}),size=numInput(5,{min:1,max:20});
  const pos=selectInput([['br',t('image.i13.bottomRight')],
    ['bl',t('image.i13.bottomLeft')],['tr',t('image.i13.topRight')],
    ['tl',t('image.i13.topLeft')],['center',t('image.i13.center')]]);
  const colour=selectInput([['#ffffff',t('image.i13.whiteText')],
    ['#000000',t('image.i13.blackText')]]);
  const fmt=selectInput(fmtOptions(),'image/png');
  const planEl=el('p',{class:'hint',role:'status'},'');
  const prev=el('div',{});let logo=null,logoGeneration=0;
  // The logo bitmap/object URL is released on main-image replace, Reset
  // and route teardown, exactly like the main image.
  registerDisposer(()=>{logoGeneration++;if(logo){logo.dispose();logo=null;}});
  const logoPicker=filePicker({label:t('image.i13.logoPickerLabel'),accept:'image/*,.jxl',
    limitMB:tool.limitMB,onFiles:async files=>{
      const gen=++logoGeneration;
      try{const [f]=validateFiles(files,{limitMB:tool.limitMB});
        // Decode the replacement first and swap only on success: the old
        // logo stays usable if the new file fails, and is never left
        // pointing at a closed bitmap.
        const next={file:f,...await loadImage(f)};
        if(next.w*next.h>MAX_PIXELS){next.dispose();
          throw new Error(t('image.i13.errLogoTooLarge',{name:f.name,width:String(next.w),height:String(next.h)}));}
        if(gen!==logoGeneration){next.dispose();return;} // superseded pick
        if(logo)logo.dispose();
        logo=next;
        st.ok(t('image.i13.logoLoaded',{name:f.name}));liveWm();
      }catch(e){if(gen===logoGeneration)st.error(e.message);}
    }});
  const render=()=>{
    const c=drawTo(im.source,im.w,im.h),x=c.getContext('2d');
    const alpha=num(opacity.value,60,5,100)/100;
    const pad=Math.round(im.w*0.02);
    x.globalAlpha=alpha;
    if(logo){
      const lw=Math.round(im.w*num(size.value,5,1,50)/100*4); // size% scaled for logos
      const lh=Math.round(lw*logo.h/logo.w);
      const px=pos.value.includes('r')?im.w-lw-pad:pos.value==='center'?(im.w-lw)/2:pad;
      const py=pos.value.startsWith('b')?im.h-lh-pad:pos.value==='center'?(im.h-lh)/2:pad;
      x.drawImage(logo.source,px,py,lw,lh);
    }else{
      if(!text.value.trim())throw new Error(t('image.i13.errEnterText'));
      let fs=Math.max(8,Math.round(im.w*num(size.value,5,1,20)/100));
      x.fillStyle=colour.value;
      x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=fs/8;
      x.font=`bold ${fs}px system-ui`;
      // Shrink to fit the image width instead of clipping silently.
      while(x.measureText(text.value).width>im.w-pad*2&&fs>8){
        fs-=2;x.font=`bold ${fs}px system-ui`;x.shadowBlur=fs/8;}
      const tw=x.measureText(text.value).width;
      const px=pos.value.includes('r')?im.w-tw-pad:pos.value==='center'?(im.w-tw)/2:pad;
      const py=pos.value.startsWith('b')?im.h-pad:pos.value==='center'?im.h/2:pad+fs;
      x.fillText(text.value,px,py);
    }
    x.globalAlpha=1;return c;};
  const prevBtn=el('button',{class:'btn'},t('image.i13.previewButton'));
  prevBtn.onclick=busy(prevBtn,st,async()=>{
    const c=render();prev.replaceChildren(thumb({source:c,w:c.width,h:c.height}));});
  const expBtn=el('button',{class:'btn primary'},t('image.i13.exportButton'));
  expBtn.onclick=busy(expBtn,st,async()=>{
    let c=render();
    if(fmt.value==='image/jpeg'){
      const flat=document.createElement('canvas');flat.width=c.width;flat.height=c.height;
      const fx=flat.getContext('2d');fx.fillStyle='#ffffff';
      fx.fillRect(0,0,flat.width,flat.height);fx.drawImage(c,0,0);c=flat;}
    downloadBlob(await toBlob(c,fmt.value,0.92),
      `${fileStem(im.file.name)}-watermarked.${extFor(fmt.value)}`);
    st.ok(t('image.i13.watermarkedDownloaded'));});
  let wmTimer=null;
  const panel=planPanel(()=>{const p=watermarkPlan({imgW:im.w,imgH:im.h,
      opacity:num(opacity.value,NaN),sizePct:num(size.value,NaN),
      position:pos.value,mode:logo?'logo':'text',
      logoW:logo?.w,logoH:logo?.h});
    return watermarkExports({imgW:im.w,imgH:im.h,...p,
      format:fmt.value},
      {fileName:im.file.name,generatedAt:new Date().toISOString()});},
    `${fileStem(im.file.name)}-watermark-plan`,st,t('image.i13.watermarkPlanLabel'));
  const showPlan=()=>{panel.show();try{const p=watermarkPlan({imgW:im.w,imgH:im.h,
      opacity:num(opacity.value,NaN),sizePct:num(size.value,NaN),
      position:pos.value,mode:logo?'logo':'text',
      logoW:logo?.w,logoH:logo?.h});
    planEl.textContent=(logo?t('image.i13.planLogo',
        {width:String(p.logo.width),height:String(p.logo.height)})
      :t('image.i13.planText',{fontPx:String(p.fontPx)}))
      +t('image.i13.planSuffix',{opacity:String(p.opacityPct),
        pad:String(p.pad),warnings:p.warnings.length
          ?t('image.common.warningsSuffix',{warnings:p.warnings.join(' ')}):''});
  }catch(e){planEl.textContent=e.message;}};
  const liveWm=()=>{showPlan();clearTimeout(wmTimer);wmTimer=setTimeout(()=>{
    if(!prev.isConnected)return; // superseded by a newer pick / Reset
    try{const c=render();
      prev.replaceChildren(thumb({source:c,w:c.width,h:c.height}));
    }catch(e){prev.replaceChildren(el('p',{role:'status',class:'status error'},e.message));}
  },300);};
  [text,opacity,size].forEach(i=>i.addEventListener('input',liveWm));
  pos.addEventListener('change',liveWm);colour.addEventListener('change',liveWm);
  fmt.addEventListener('change',showPlan);
  out.append(thumb(im,480),logoPicker,
    el('div',{class:'controls'},field(t('image.i13.watermarkTextField'),text),
    field(t('image.i13.opacityField'),opacity),
    field(t('image.i13.sizeField'),size),field(t('image.i13.positionField'),pos),
    field(t('image.i13.textColourField'),colour),
    field(t('image.common.format'),fmt),prevBtn,expBtn),
    planEl,panel.box,panel.downloads,prev,
    el('p',{class:'hint'},t('image.i13.watermarkHint')));
},
buildI14:async({loaded,out,st})=>{
  const analysis=await loadAnalysis(loadCompose,out);
  if(!analysis)return;
  const {imageSheetExports}=analysis;
  const cols=numInput(3,{min:1,max:8}),cell=numInput(400,{min:100,max:1200});
  const gap=numInput(0,{min:0,max:64}),pad=numInput(0,{min:0,max:128});
  const ratio=selectInput(Object.keys(SHEET_RATIOS).map(k=>[k,
    t('image.i14.cellsOption',{ratio:k})]),'4:3');
  const fit=selectInput([['cover',t('image.i14.coverLabel')],
    ['contain',t('image.i14.containLabel')]]);
  const bg=selectInput([['#181818',t('image.i14.darkBackground')],
    ['#ffffff',t('image.i14.whiteBackground')],
    ['#808080',t('image.i14.midGreyBackground')]]);
  const fmt=selectInput([['image/jpeg',t('image.common.formatJpeg')],
    ['image/png',t('image.common.formatPng')]]);
  const prev=el('div',{}),planEl=el('p',{class:'hint'},'');
  const plan=()=>contactSheetPlan({count:loaded.length,cols:num(cols.value,3),
    cellW:num(cell.value,400),ratio:ratio.value,gap:num(gap.value,0),
    padding:num(pad.value,0)});
  const showPlan=()=>{try{const p=plan();
    planEl.textContent=t('image.i14.sheetPlanLine',{cols:p.cols,rows:p.rows,
      width:String(p.width),height:String(p.height),
      mp:String(p.megapixels),empty:p.emptyCells
        ?t('image.i14.emptyCellsPart',{count:p.emptyCells}):'',
      tooLarge:p.tooLarge?t('image.i14.tooLargePart'):''});
  }catch(e){planEl.textContent=e.message;}};
  const panel=planPanel(()=>imageSheetExports({count:loaded.length,
      cols:num(cols.value,NaN),cellW:num(cell.value,NaN),ratio:ratio.value,
      gap:num(gap.value,NaN),padding:num(pad.value,NaN),fit:fit.value,
      format:fmt.value,
      images:loaded.map(im=>({name:im.file.name,width:im.w,height:im.h}))},
    {generatedAt:new Date().toISOString()}),
    'finalora-contact-sheet-plan',st,t('image.i14.sheetPlanLabel'));
  const showAll=()=>{showPlan();panel.show();};
  [cols,cell,gap,pad].forEach(i=>i.addEventListener('input',showAll));
  [ratio,fit,fmt,bg].forEach(c=>c.addEventListener('change',showAll));
  showAll();
  const btn=el('button',{class:'btn primary'},t('image.i14.generateButton'));
  btn.onclick=busy(btn,st,async()=>{
    const p=plan();
    if(p.tooLarge)throw new Error(t('image.i14.errSheetTooLarge'));
    const c=document.createElement('canvas');c.width=p.width;c.height=p.height;
    const x=c.getContext('2d');x.fillStyle=bg.value;x.fillRect(0,0,c.width,c.height);
    loaded.forEach((im,i)=>{
      const cx=p.padding+(i%p.cols)*(p.cellW+p.gap);
      const cy=p.padding+Math.floor(i/p.cols)*(p.cellH+p.gap);
      const s=fit.value==='cover'?Math.max(p.cellW/im.w,p.cellH/im.h)
        :Math.min(p.cellW/im.w,p.cellH/im.h);
      const w=im.w*s,h=im.h*s;
      x.save();x.beginPath();x.rect(cx,cy,p.cellW,p.cellH);x.clip();
      x.drawImage(im.source,cx+(p.cellW-w)/2,cy+(p.cellH-h)/2,w,h);x.restore();});
    prev.replaceChildren(thumb({source:c,w:c.width,h:c.height},900));
    downloadBlob(await toBlob(c,fmt.value,0.9),
      `finalora-contact-sheet.${extFor(fmt.value)}`);
    st.ok(t('image.i14.sheetDownloaded',{count:loaded.length,
      width:String(p.width),height:String(p.height),ratio:ratio.value,
      fit:fit.value}));
  });
  out.append(el('p',{},t('image.common.readyStatus',{count:loaded.length})),
   el('div',{class:'controls'},field(t('image.i14.columnsField'),cols),
    field(t('image.i14.cellWidthField'),cell),
    field(t('image.i14.cellRatioField'),ratio),field(t('image.i14.fitField'),fit),
    field(t('image.i14.gapField'),gap),field(t('image.i14.paddingField'),pad),
    field(t('image.i14.backgroundField'),bg),
    field(t('image.common.format'),fmt),btn),
   planEl,panel.box,panel.downloads,prev);
},
};
