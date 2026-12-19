// Image Studio geometry tool builds (I03, I04, I09, I12), split verbatim
// from js/tools/image.js in Round 49 so opening Image Studio (or
// any other image tool) does not download this group: image.js
// dynamically imports it on first file pick in one of these tools
// (loading state, honest failure + Retry via loadAnalysis there).
// Shared shell/helpers stay in image.js and are imported from it;
// the picker shell itself renders before this module loads, so
// first paint is unchanged. Bodies are byte-identical to the
// pre-split handlers apart from the wrapper line/ending.
import {el,resultTable,downloadBlob,downloadText,field,numInput,selectInput,formatBytes} from '../ui.js';
import {num,fileStem} from '../lib/text.js';
import {t} from '../lib/i18n.js';
import {loadAnalysis,loadGeometry,MAX_CANVAS_PIXELS,drawTo,toBlob,fmtOptions,extFor,qualityOf,busy,planPanel,thumb,cleanExportPlan,resizePlan,cropPlan,rotatePlan} from './image.js';

export const builds={
buildI03:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadGeometry,out);
  if(!analysis)return;
  const {resizeExports}=analysis;
  const w=numInput(im.w,{min:1,max:16384}),h=numInput(im.h,{min:1,max:16384}),pct=numInput(100,{min:1,max:400});
  const lock=el('input',{type:'checkbox',checked:true});
  w.addEventListener('input',()=>{if(lock.checked&&Number(w.value)>0)h.value=Math.max(1,Math.round(Number(w.value)*im.h/im.w));});
  h.addEventListener('input',()=>{if(lock.checked&&Number(h.value)>0)w.value=Math.max(1,Math.round(Number(h.value)*im.w/im.h));});
  pct.addEventListener('input',()=>{const p=num(pct.value,100,1,400);
    w.value=Math.max(1,Math.round(im.w*p/100));h.value=Math.max(1,Math.round(im.h*p/100));});
  const fmt=selectInput(fmtOptions(),'image/png'),prev=el('div',{});
  const q=numInput(92,{min:1,max:100});
  const planEl=el('p',{class:'hint',role:'status'},'');
  const reasonsBox=el('div',{});
  const buildResize=()=>{const p=resizePlan({srcW:im.w,srcH:im.h,
      width:num(w.value,NaN),height:num(h.value,NaN)});
    return resizeExports({srcW:im.w,srcH:im.h,...p},
      {fileName:im.file.name,generatedAt:new Date().toISOString()});};
  const showPlan=()=>{try{const p=resizePlan({srcW:im.w,srcH:im.h,
      width:num(w.value,NaN),height:num(h.value,NaN)});
    planEl.textContent=t('image.i03.verdictPlan',
      {verdict:buildResize().analysis.verdict,width:String(p.width),
       height:String(p.height),mp:String(p.megapixels),
       scale:String(p.scalePct),sign:p.pixelDeltaPct>0?'+':'',
       delta:String(p.pixelDeltaPct),warnings:p.warnings.length
         ?t('image.common.warningsSuffix',{warnings:p.warnings.join(' ')}):''});
    // Round 25 pass 24: reasons were export-only; show them live.
    reasonsBox.replaceChildren(resultTable(
      buildResize().analysis.reasons.map(x=>[t('image.common.note'),x])));
  }catch(e){planEl.textContent=e.message;reasonsBox.replaceChildren();}};
  [w,h,pct].forEach(i=>i.addEventListener('input',showPlan));
  const presetBtns=[1920,1280,1080,800].filter(v=>v!==im.w).map(v=>
    el('button',{class:'btn small',onclick:()=>{w.value=v;
      h.value=Math.max(1,Math.round(v*im.h/im.w));pct.value=Math.round(v/im.w*100);
      showPlan();}},t('image.i03.pxWide',{value:String(v)})));
  const btn=el('button',{class:'btn primary'},t('image.i03.resizeButton'));
  btn.onclick=busy(btn,st,async()=>{
    const p=resizePlan({srcW:im.w,srcH:im.h,
      width:num(w.value,im.w,1,16384),height:num(h.value,im.h,1,16384)});
    if(p.tooLarge)throw new Error(p.warnings.join(' '));
    const c=drawTo(im.source,p.width,p.height,fmt.value==='image/jpeg'?'#ffffff':null);
    prev.replaceChildren(thumb({source:c,w:c.width,h:c.height}));
    downloadBlob(await toBlob(c,fmt.value,qualityOf(q)),`${fileStem(im.file.name)}-${c.width}x${c.height}.${extFor(fmt.value)}`);
    st.ok(t('image.i03.resizedStatus',{width:String(c.width),
      height:String(c.height),scale:String(p.scalePct)}));
  });
  out.append(thumb(im,480),el('div',{class:'controls'},
    field(t('image.i03.widthPxField'),w),field(t('image.i03.heightPxField'),h),
    field(t('image.i03.orScaleField'),pct),
    field(t('image.i03.lockAspectField'),lock),
    field(t('image.common.format'),fmt),
    field(t('image.common.qualityField'),q),btn),
    el('div',{class:'controls'},presetBtns),planEl,reasonsBox,
    el('div',{class:'controls'},
      ...[['json','application/json'],['csv','text/csv'],
        ['md','text/markdown'],['txt','text/plain;charset=utf-8']]
        .map(([ext,mime])=>el('button',{class:'btn',onclick:()=>{
          try{const ex=buildResize();
            downloadText(ext==='md'?ex.markdown:ex[ext],
              `${fileStem(im.file.name)}-resize-plan.${ext}`,mime);
            st.ok(t('image.i03.resizePlanDownloaded',
              {format:ext.toUpperCase()}));
          }catch(e){st.error(e.message);}}},
          t('image.i03.downloadResizePlan',{format:ext.toUpperCase()})))),
    prev);showPlan();
},
buildI04:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadGeometry,out);
  if(!analysis)return;
  const {cropExports}=analysis;
  const x=numInput(0,{min:0}),y=numInput(0,{min:0}),w=numInput(im.w,{min:1}),h=numInput(im.h,{min:1});
  const ratio=selectInput([['free',t('image.i04.ratioFree')],['16:9','16:9'],
    ['1:1','1:1'],['4:5','4:5'],['9:16','9:16']]);
  ratio.addEventListener('change',()=>{if(ratio.value==='free')return;
    const [a,b]=ratio.value.split(':').map(Number);let cw=im.w,ch=cw*b/a;
    if(ch>im.h){ch=im.h;cw=ch*a/b;}x.value=Math.round((im.w-cw)/2);y.value=Math.round((im.h-ch)/2);
    w.value=Math.round(cw);h.value=Math.round(ch);});
  const prev=el('div',{}),fmt=selectInput(fmtOptions(),'image/png');
  const planEl=el('p',{class:'hint',role:'status'},'');
  const plan=()=>cropPlan({imgW:im.w,imgH:im.h,x:num(x.value,0),
    y:num(y.value,0),width:num(w.value,NaN),height:num(h.value,NaN)});
  const panel=planPanel(()=>cropExports({imgW:im.w,imgH:im.h,
      x:num(x.value,0),y:num(y.value,0),width:num(w.value,NaN),
      height:num(h.value,NaN),format:fmt.value},
    {fileName:im.file.name,generatedAt:new Date().toISOString()}),
    `${fileStem(im.file.name)}-crop-plan`,st,t('image.i04.cropPlanLabel'));
  fmt.addEventListener('change',panel.show);
  const btn=el('button',{class:'btn primary'},t('image.i04.cropButton'));
  btn.onclick=busy(btn,st,async()=>{
    const p=plan();
    const c=document.createElement('canvas');c.width=p.width;c.height=p.height;
    const ctx=c.getContext('2d');
    if(fmt.value==='image/jpeg'){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,p.width,p.height);}
    ctx.drawImage(im.source,p.x,p.y,p.width,p.height,0,0,p.width,p.height);
    prev.replaceChildren(thumb({source:c,w:p.width,h:p.height}));
    downloadBlob(await toBlob(c,fmt.value,0.92),
      `${fileStem(im.file.name)}-crop-${p.width}x${p.height}.${extFor(fmt.value)}`);
    st.ok(t('image.i04.croppedStatus',{width:String(p.width),
      height:String(p.height),kept:String(p.keptPct)}));
  });
  const liveCrop=()=>{
    const cx=Math.floor(num(x.value,0,0,im.w-1)),cy=Math.floor(num(y.value,0,0,im.h-1));
    const cw=Math.floor(num(w.value,im.w-cx,1,im.w-cx)),ch=Math.floor(num(h.value,im.h-cy,1,im.h-cy));
    if(cw<1||ch<1)return;
    // Preview at display size directly from the source region; copying
    // the full-resolution crop on every keystroke stalls on large images.
    const scale=Math.min(1,720/cw);
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(cw*scale));c.height=Math.max(1,Math.round(ch*scale));
    c.getContext('2d').drawImage(im.source,cx,cy,cw,ch,0,0,c.width,c.height);
    c.className='media-preview';c.setAttribute('role','img');
    c.setAttribute('aria-label',t('image.i04.cropPreviewAria',
      {width:String(cw),height:String(ch)}));
    try{const p=plan();planEl.textContent=t('image.i04.cropPlanLine',
      {width:String(p.width),height:String(p.height),x:String(p.x),
       y:String(p.y),kept:String(p.keptPct),warnings:p.warnings.length
         ?t('image.common.warningsSuffix',{warnings:p.warnings.join(' ')}):''});}
    catch(e){planEl.textContent=e.message;}
    prev.replaceChildren(el('p',{class:'hint'},
      t('image.i04.cropPreview',{width:String(cw),height:String(ch)})),c);
    panel.show();
  };
  [x,y,w,h].forEach(i=>i.addEventListener('input',liveCrop));
  ratio.addEventListener('change',liveCrop);
  out.append(thumb(im),
   el('div',{class:'controls'},
    field(t('image.i04.ratioPresetField'),ratio),field('X',x),field('Y',y),
    field(t('image.common.widthField'),w),
    field(t('image.common.heightField'),h),
    field(t('image.common.format'),fmt),btn),planEl,
   panel.box,panel.downloads,prev);
  liveCrop();
},
buildI09:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadGeometry,out);
  if(!analysis)return;
  const {cleanExportExports}=analysis;
  const fmt=selectInput(fmtOptions(),'image/png'),q=numInput(92,{min:1,max:100});
  const scale=numInput(100,{min:5,max:200});
  const bg=selectInput([['#ffffff',t('image.i09.white')],
    ['#000000',t('image.i09.black')],
    ['#808080',t('image.i09.midGrey')]],'#ffffff');
  const planBox=el('div',{}),prev=el('div',{});
  const plan=()=>cleanExportPlan({width:im.w,height:im.h,
    scalePct:num(scale.value,NaN),format:fmt.value,background:bg.value});
  const show=()=>{try{const p=plan();
    planBox.replaceChildren(resultTable([
      [t('image.i09.outputLabel'),t('image.i09.outputValue',
        {width:String(p.width),height:String(p.height),
         format:extFor(p.format).toUpperCase()})],
      [t('image.i09.transparencyLabel'),p.preservesTransparency
        ?t('image.i09.preserved')
        :t('image.i09.compositedOnto',{background:p.background})],
      [t('image.i09.notCopied'),p.dropped.join(', ')],
      [t('image.common.note'),t('image.i09.noteWithProfile',{note:p.note})]]));
  }catch(e){planBox.replaceChildren(el('p',{role:'status',class:'status error'},e.message));}};
  const panel=planPanel(()=>cleanExportExports({width:im.w,height:im.h,
      scalePct:num(scale.value,NaN),format:fmt.value,background:bg.value,
      qualityPct:num(q.value,NaN),sourceBytes:im.file.size},
    {fileName:im.file.name,generatedAt:new Date().toISOString()}),
    `${fileStem(im.file.name)}-clean-plan`,st,t('image.i09.cleanPlanLabel'));
  const showAll=()=>{show();panel.show();};
  [fmt,bg].forEach(c=>c.addEventListener('change',showAll));
  [scale,q].forEach(c=>c.addEventListener('input',showAll));showAll();
  const btn=el('button',{class:'btn primary'},t('image.i09.stripButton'));
  btn.onclick=busy(btn,st,async()=>{
    const p=plan();
    const c=drawTo(im.source,p.width,p.height,p.background);
    const blob=await toBlob(c,p.format,qualityOf(q));
    prev.replaceChildren(thumb({source:c,w:c.width,h:c.height},480));
    downloadBlob(blob,`${fileStem(im.file.name)}-clean.${extFor(p.format)}`);
    st.ok(t('image.i09.cleanDownloaded',{width:String(p.width),
      height:String(p.height),size:formatBytes(blob.size),
      original:formatBytes(im.file.size)}));
  });
  out.append(thumb(im,480),
    el('p',{},t('image.i09.reencodePixels')),
    el('div',{class:'controls'},field(t('image.common.format'),fmt),
      field(t('image.common.qualityField'),q),
      field(t('image.i09.scaleField'),scale),
      field(t('image.i09.jpegBackgroundField'),bg),btn),
    planBox,panel.box,panel.downloads,prev);
},
buildI12:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadGeometry,out);
  if(!analysis)return;
  const {rotateExports}=analysis;
  const angle=numInput(90,{min:-360,max:360,step:1});
  const flipH=el('input',{type:'checkbox'}),flipV=el('input',{type:'checkbox'}),prev=el('div',{});
  const fmt=selectInput(fmtOptions(),'image/png');
  const planEl=el('p',{class:'hint',role:'status'},'');
  const reasonsBox=el('div',{});
  const render=()=>{
    const deg=num(angle.value,0,-3600,3600),rad=deg*Math.PI/180;
    const {width:W,height:H}=rotatePlan({width:im.w,height:im.h,degrees:deg});
    if(W*H>MAX_CANVAS_PIXELS)throw new Error(t('image.i12.errRotatedTooLarge'));
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const x=c.getContext('2d');x.translate(W/2,H/2);x.rotate(rad);
    x.scale(flipH.checked?-1:1,flipV.checked?-1:1);x.drawImage(im.source,-im.w/2,-im.h/2);
    return {c,deg,W,H};
  };
  const buildRotate=()=>rotateExports({width:im.w,height:im.h,
      degrees:num(angle.value,NaN),flipH:flipH.checked,
      flipV:flipV.checked,format:fmt.value},
    {fileName:im.file.name,generatedAt:new Date().toISOString()});
  const live=()=>{try{const {c,W,H}=render();
    const p=rotatePlan({width:im.w,height:im.h,degrees:num(angle.value,0),
      flipH:flipH.checked,flipV:flipV.checked});
    planEl.textContent=t('image.i12.verdictPlan',
      {verdict:buildRotate().analysis.verdict,degrees:String(p.degrees),
       flipH:p.flipH?t('image.i12.flippedHPart'):'',
       flipV:p.flipV?t('image.i12.flippedVPart'):'',
       width:String(p.width),height:String(p.height),
       warnings:p.warnings.length
         ?t('image.common.warningsSuffix',{warnings:p.warnings.join(' ')}):''});
    // Round 25 pass 24: reasons were export-only; show them live.
    reasonsBox.replaceChildren(resultTable(
      buildRotate().analysis.reasons.map(x=>[t('image.common.note'),x])));
    prev.replaceChildren(el('p',{class:'hint'},
        t('image.i12.previewOutput',{width:String(W),height:String(H)})),
      thumb({source:c,w:W,h:H}));
  }catch(e){planEl.textContent='';reasonsBox.replaceChildren();
    prev.replaceChildren(el('p',{role:'status',class:'status error'},e.message));}};
  angle.addEventListener('input',live);
  flipH.addEventListener('change',live);flipV.addEventListener('change',live);
  fmt.addEventListener('change',live);
  const dlRotate=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(im.file.name)}-rotate-plan.${ext}`,mime);
      st.ok(t('image.i12.rotatePlanDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('image.i12.downloadRotatePlan',{format:ext.toUpperCase()}));
  const btn=el('button',{class:'btn primary'},t('image.i12.applyButton'));
  btn.onclick=busy(btn,st,async()=>{
    let {c,deg}=render();
    if(fmt.value==='image/jpeg'){ // transparent corners need a background
      const flat=document.createElement('canvas');flat.width=c.width;flat.height=c.height;
      const fx=flat.getContext('2d');fx.fillStyle='#ffffff';
      fx.fillRect(0,0,flat.width,flat.height);fx.drawImage(c,0,0);c=flat;}
    downloadBlob(await toBlob(c,fmt.value,0.92),
      `${fileStem(im.file.name)}-rotated.${extFor(fmt.value)}`);
    st.ok(t('image.i12.transformedStatus',{degrees:String(deg),
      flipH:flipH.checked?t('image.i12.flippedHPart'):'',
      flipV:flipV.checked?t('image.i12.flippedVPart'):''}));
  });
  const angleBtns=[[-90,t('image.common.degreesValue',{value:'−90'})],
    [90,t('image.common.degreesValue',{value:'90'})],
    [180,t('image.common.degreesValue',{value:'180'})],
    [0,t('image.i12.resetAngle')]].map(([v,label])=>
    el('button',{class:'btn small',onclick:()=>{angle.value=v;live();}},label));
  out.append(thumb(im,480),el('div',{class:'controls'},
    field(t('image.i12.rotateField'),angle),
    field(t('image.i12.flipHField'),flipH),
    field(t('image.i12.flipVField'),flipV),
    field(t('image.common.format'),fmt),btn),
    el('div',{class:'controls'},angleBtns),planEl,reasonsBox,
    el('div',{class:'controls'},
      dlRotate(()=>buildRotate().json,'json','application/json'),
      dlRotate(()=>buildRotate().csv,'csv','text/csv'),
      dlRotate(()=>buildRotate().markdown,'md','text/markdown'),
      dlRotate(()=>buildRotate().txt,'txt','text/plain;charset=utf-8')),
    prev);
  live();
},
};
