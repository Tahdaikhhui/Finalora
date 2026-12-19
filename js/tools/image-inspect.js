// Image Studio inspect tool builds (I06, I07, I08, I10, I11), split verbatim
// from js/tools/image.js in Round 49 so opening Image Studio (or
// any other image tool) does not download this group: image.js
// dynamically imports it on first file pick in one of these tools
// (loading state, honest failure + Retry via loadAnalysis there).
// Shared shell/helpers stay in image.js and are imported from it;
// the picker shell itself renders before this module loads, so
// first paint is unchanged. Bodies are byte-identical to the
// pre-split handlers apart from the wrapper line/ending.
import {el,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,formatBytes} from '../ui.js';
import {aspectRatio,num,fileStem} from '../lib/text.js';
import {t} from '../lib/i18n.js';
import {loadAnalysis,loadInspect,loadInspectMath,MAX_CANVAS_PIXELS,drawTo,toBlob,busy,planPanel,previewOf,thumb,paletteExports,compareFacts,metadataSummary,parseExif} from './image.js';

export const builds={
buildI06:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadInspect,out);
  if(!analysis)return;
  const {thumbnailSimExports}=analysis;
  const sizes=[[360,t('image.i06.desktopLarge')],[210,t('image.i06.desktopFeed')],
    [168,t('image.i06.mobileFeed')],[120,t('image.i06.mobileSmall')],
    [84,t('image.i06.tinySidebar')]];
  const stage=el('div',{class:'thumb-sim'});
  const dark=el('input',{type:'checkbox'});
  const gray=el('input',{type:'checkbox'});
  const customW=numInput(168,{min:32,max:1280});
  const useCustom=el('input',{type:'checkbox'});
  const render=()=>{
    const list=useCustom.checked
      ?[[Math.floor(num(customW.value,168,32,1280)),
        t('image.i06.customWidth')],...sizes]
      :sizes;
    stage.replaceChildren(...list.map(([w,label])=>{
      const c=drawTo(im.source,w,w*im.h/im.w);
      if(gray.checked)c.style.filter='grayscale(1)';
      return el('figure',{},c,el('figcaption',{},
        t('image.i06.sizeCaption',{label,width:String(w)})));}));
    stage.style.background=dark.checked?'#0f0f0f':'#ffffff';
    stage.style.color=dark.checked?'#f1f1f1':'#0f0f0f';
    stage.style.padding='1rem';stage.style.borderRadius='12px';
  };
  dark.addEventListener('change',render);
  gray.addEventListener('change',render);
  useCustom.addEventListener('change',render);
  customW.addEventListener('input',()=>{if(useCustom.checked)render();});
  render();
  const sheetBtn=el('button',{class:'btn'},t('image.i06.sheetButton'));
  sheetBtn.onclick=busy(sheetBtn,st,async()=>{
    // Compose the same sizes on one sheet at 2x for sharing/QA records.
    const list=sizes.map(([w,label])=>[w*2,label]);
    const gap=24,labelH=28;
    const W=Math.max(...list.map(([w])=>w))+gap*2;
    const H=list.reduce((sum,[w])=>sum+Math.round(w*im.h/im.w)+labelH+gap,gap);
    if(W*H>MAX_CANVAS_PIXELS)throw new Error(t('image.i06.errSheetTooLarge'));
    const c=document.createElement('canvas');c.width=W;c.height=H;
    const x=c.getContext('2d');
    x.fillStyle=dark.checked?'#0f0f0f':'#ffffff';x.fillRect(0,0,W,H);
    x.fillStyle=dark.checked?'#f1f1f1':'#0f0f0f';x.font='20px system-ui';
    let y=gap;
    for(const [w,label] of list){
      const h=Math.round(w*im.h/im.w);
      if(gray.checked)x.filter='grayscale(1)';
      x.drawImage(im.source,gap,y,w,h);
      x.filter='none';
      x.fillText(t('image.i06.sizeCaption',{label,width:String(w/2)}),
        gap,y+h+20);
      y+=h+labelH+gap;
    }
    downloadBlob(await toBlob(c,'image/png'),
      `${fileStem(im.file.name)}-thumbnail-simulation.png`);
    st.ok(t('image.i06.sheetDownloaded'));
  });
  const planBox=el('div',{});
  const simList=()=>useCustom.checked
    ?[[Math.floor(num(customW.value,168,32,1280)),
        t('image.i06.customWidth')],...sizes]
    :sizes;
  const buildSim=()=>thumbnailSimExports({width:im.w,height:im.h,
      sizes:simList().map(([width,label])=>({width,label}))},
    {fileName:im.file.name,generatedAt:new Date().toISOString()});
  const showSim=()=>{try{const a=buildSim().analysis;
      planBox.replaceChildren(resultTable(
        [[t('image.common.verdict'),a.verdict],
        ...a.reasons.map(x=>[t('image.common.note'),x])]),
        dataTable([t('image.i06.placementHead'),t('image.common.widthField'),
            t('image.common.heightField'),t('image.i06.scaleHead'),
            t('image.i06.downscaleHead')],
          a.sizes.map(s=>[s.label,
            t('image.common.pxValue',{value:String(s.width)}),
            t('image.common.pxValue',{value:String(s.height)}),
            t('image.common.percentValue',{value:String(s.scalePct)}),
            t('image.i06.downscaleValue',{value:String(s.downscaleFactor)})])));
    }catch(e){planBox.replaceChildren(
      el('p',{role:'status',class:'status error'},e.message));}};
  useCustom.addEventListener('change',showSim);
  customW.addEventListener('input',()=>{if(useCustom.checked)showSim();});
  const dlSim=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    try{downloadText(get(),`${fileStem(im.file.name)}-thumbnail-simulation.${ext}`,mime);
      st.ok(t('image.i06.simPlanDownloaded',{format:ext.toUpperCase()}));
    }catch(e){st.error(e.message);}}},
    t('image.i06.downloadSimPlan',{format:ext.toUpperCase()}));
  out.append(el('div',{class:'controls'},
      field(t('image.i06.darkField'),dark),
      field(t('image.i06.grayscaleField'),gray),
      field(t('image.i06.addCustomField'),useCustom),
      field(t('image.i06.customWidthField'),customW),
      sheetBtn),stage,planBox,
    el('div',{class:'controls'},
      dlSim(()=>buildSim().json,'json','application/json'),
      dlSim(()=>buildSim().csv,'csv','text/csv'),
      dlSim(()=>buildSim().markdown,'md','text/markdown'),
      dlSim(()=>buildSim().txt,'txt','text/plain;charset=utf-8')),
    el('p',{class:'hint'},t('image.i06.simHint')));
  showSim();
},
buildI07:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadInspectMath,out);
  if(!analysis)return;
  const {thumbnailCheckExports,thumbnailFacts}=analysis;
  const f=thumbnailFacts(im.w,im.h,im.file.size);
  const rows=[[t('image.common.dimensionsLabel'),
      t('image.common.dimensions',{width:String(im.w),height:String(im.h)})],
    [t('image.i07.aspectRatioLabel'),aspectRatio(im.w,im.h)],
    [t('image.i07.megapixelsLabel'),
      t('image.common.mpValue',{value:String(f.megapixels)})],
    [t('image.common.fileSize'),formatBytes(im.file.size)],
    [t('image.i07.bytesPerPixel'),String(f.bytesPerPixel)],
    [t('image.i07.guidance1280'),f.is1280x720?t('image.common.passed')
      :f.is16x9?t('image.i07.warning169Not1280'):t('image.i07.warningNot169')],
    [t('image.i07.under2mb'),
      f.under2MB?t('image.common.passed'):t('image.common.warning')],
    [t('image.i07.minWidth640'),
      f.minWidth640?t('image.common.passed'):t('image.common.warning')],
    [t('image.i07.scaleTo1280'),f.upscaleTo1280>1
      ?t('image.i07.upscaleValue',{value:String(f.upscaleTo1280)})
      :t('image.i07.scaleValue',{value:String(f.upscaleTo1280)})]];
  const build=()=>thumbnailCheckExports({width:im.w,height:im.h,
    sizeBytes:im.file.size},{fileName:im.file.name,
    generatedAt:new Date().toISOString()});
  const check=build().analysis;
  const dl=(get,ext,mime)=>el('button',{class:'btn',onclick:()=>{
    downloadText(get(),`${fileStem(im.file.name)}-thumbnail-check.${ext}`,mime);
    st.ok(t('image.i07.thumbnailCheckDownloaded'));}},
    t('image.i07.downloadCheck',{format:ext.toUpperCase()}));
  out.append(thumb(im,480),resultTable([...rows,
      [t('image.common.verdict'),check.verdict],
      ...check.reasons.map(x=>[t('image.i07.fixLabel'),x]),
      [t('image.i07.heightAt1280'),
        t('image.common.pxValue',{value:String(check.heightAt1280Wide)})],
      [t('image.i07.cropRetained'),t('image.i07.cropRetainedValue',
        {value:String(check.cropRetainedPctTo16x9)})]]),
    // Round 25 pass 24: JSON from the same builder as CSV/Markdown/txt
    // (the hand-rolled JSON had no verdict/reasons and a second shape).
    el('button',{class:'btn',onclick:()=>{downloadText(build().json,
      `${fileStem(im.file.name)}-thumbnail-check.json`,'application/json');
      st.ok(t('image.i07.thumbnailCheckJsonDownloaded'));}},
      t('image.i07.downloadCheckJson')),
    dl(()=>build().csv,'csv','text/csv'),
    dl(()=>build().markdown,'md','text/markdown'),
    dl(()=>build().txt,'txt','text/plain;charset=utf-8'),
    el('p',{class:'hint'},t('image.i07.technicalHint')));
},
buildI08:async({loaded:[im],out,st})=>{
  // Inspect+math: image-math carries the Round 36 JPEG XL signature
  // sniffer used below (both already lazy-on-pick modules).
  const analysis=await loadAnalysis(loadInspectMath,out);
  if(!analysis)return;
  const {metadataExports,sniffJxlSignature}=analysis;
  const buf=new Uint8Array(await im.file.arrayBuffer());const found=[];
  let containerParsed=true;
  const dec=new TextDecoder();
  const jxlSignature=sniffJxlSignature(buf);
  if(buf[0]===0x89&&buf[1]===0x50){ // PNG chunks
    let o=8;
    while(o+8<=buf.length&&found.length<=40){
      const len=((buf[o]<<24)|(buf[o+1]<<16)|(buf[o+2]<<8)|buf[o+3])>>>0;
      const type=dec.decode(buf.slice(o+4,o+8));
      if(o+12+len>buf.length){found.push(`PNG chunk ${type} claims ${len} bytes — beyond end of file (truncated or corrupt)`);break;}
      found.push(`PNG chunk ${type} (${len} bytes)`);
      if(type==='IEND')break;o+=12+len;}
  }else if(buf[0]===0xFF&&buf[1]===0xD8){ // JPEG segments + basic EXIF
    let o=2;
    while(o+4<=buf.length&&found.length<=40){
      if(buf[o]!==0xFF){found.push('JPEG structure desynchronised — file may be corrupt');break;}
      const marker=buf[o+1];
      if(marker===0xDA)break;                       // start of scan
      if(marker===0x01||(marker>=0xD0&&marker<=0xD9)){o+=2;continue;} // standalone
      const len=(buf[o+2]<<8)|buf[o+3];
      if(len<2||o+2+len>buf.length){found.push('JPEG segment length is invalid — file may be truncated');break;}
      const name={0xE0:'APP0 (JFIF)',0xE1:'APP1 (EXIF/XMP)',0xE2:'APP2 (ICC)',0xDB:'Quantisation table',0xC0:'Start of frame',0xC4:'Huffman table'}[marker]||('Marker FF'+marker.toString(16).toUpperCase());
      found.push(`JPEG ${name} (${len} bytes)`);
      if(marker===0xE1&&dec.decode(buf.slice(o+4,o+10))==='Exif\0\0')
        found.push(...parseExif(buf,o+10,o+2+len));
      o+=2+len;}
  }else if(dec.decode(buf.slice(0,4))==='RIFF'&&dec.decode(buf.slice(8,12))==='WEBP'){
    let o=12;
    while(o+8<=buf.length&&found.length<=40){
      const type=dec.decode(buf.slice(o,o+4));
      const len=(buf[o+4]|(buf[o+5]<<8)|(buf[o+6]<<16)|(buf[o+7]<<24))>>>0;
      if(o+8+len>buf.length){found.push(`WebP chunk ${type} claims ${len} bytes — beyond end of file (truncated or corrupt)`);break;}
      found.push(`WebP chunk ${type} (${len} bytes)`);
      o+=8+len+(len%2);}
  }else if(dec.decode(buf.slice(0,3))==='GIF'){
    if(buf.length<13)found.push('GIF header present but file is truncated (under 13 bytes)');
    else found.push(`GIF header ${dec.decode(buf.slice(0,6))}`,
      `Logical screen ${(buf[6]|(buf[7]<<8))} × ${(buf[8]|(buf[9]<<8))}`);
  }else if(jxlSignature){containerParsed=false;
    // Signature verified and this browser decoded it (the tool only
    // runs after a successful decode); JPEG XL boxes/codestream are
    // not parsed here, and no JPEG XL export exists in browsers.
    found.push(jxlSignature==='container'
      ?'JPEG XL container signature verified (JXL box); container boxes not parsed in-browser. Decode-only: exports stay JPEG/PNG/WebP.'
      :'JPEG XL codestream signature verified (FF 0A); codestream not parsed in-browser. Decode-only: exports stay JPEG/PNG/WebP.');
  }else{containerParsed=false;
    found.push('Container structure not parsed for this format in-browser.');}
  const sum=metadataSummary(found);
  // Round 22 pass 21: measured verdict + JSON/CSV/Markdown/txt exports.
  const buildReport=()=>metadataExports({summary:sum,findings:found,
    fileName:im.file.name,fileType:im.file.type||null,
    sizeBytes:im.file.size,width:im.w,height:im.h,containerParsed,
    lastModified:new Date(im.file.lastModified).toISOString(),
    generatedAt:new Date().toISOString()});
  const metaA=buildReport().analysis;
  const dlMeta=(get,ext,mime,label)=>el('button',{class:'btn',
    onclick:()=>{downloadText(get(),
      `${fileStem(im.file.name)}-metadata.${ext}`,mime);
      st.ok(ext==='json'?t('image.i08.metadataJsonDownloaded')
        :ext==='txt'?t('image.i08.metadataTextDownloaded')
        :t('image.i08.metadataReportDownloaded',{format:label}));}},
    ext==='json'?t('image.i08.downloadReportJson')
      :ext==='csv'?t('image.i08.downloadReportCsv')
      :ext==='md'?t('image.i08.downloadReportMd')
      :t('image.i08.downloadReportTxt'));
  out.append(resultTable([[t('image.i08.fileLabel'),im.file.name],
    [t('image.i08.typeLabel'),im.file.type||t('image.i08.unknown')],
    [t('image.i08.sizeLabel'),formatBytes(im.file.size)],
    [t('image.common.dimensionsLabel'),
      t('image.common.dimensions',{width:String(im.w),height:String(im.h)})],
    [t('image.i08.lastModified'),
      new Date(im.file.lastModified).toLocaleString()],
    [t('image.i08.exifPresent'),
      sum.hasExif?t('image.common.yes'):t('image.common.no')],
    [t('image.i08.gpsBlock'),sum.gpsPresent
      ?t('image.i08.gpsPresent'):t('image.i08.notFound')],
    ...(jxlSignature?[[t('image.i08.jxlSignatureLabel'),
      jxlSignature==='container'?t('image.i08.jxlContainer')
        :t('image.i08.jxlCodestream')]]:[]),
    [t('image.common.verdict'),metaA.verdict],
    ...metaA.reasons.map(x=>[t('image.common.note'),x])]),
    ...sum.privacyWarnings.map(m=>el('p',{role:'status',class:'status warn'},m)),
    ...sum.structureWarnings.map(m=>el('p',{role:'status',class:'status error'},m)),
    el('h3',{},t('image.i08.structureHeading')),
    el('ul',{},found.map(f=>el('li',{},f))),
    el('div',{class:'controls'},
      dlMeta(()=>buildReport().json,'json','application/json','JSON'),
      dlMeta(()=>buildReport().csv,'csv','text/csv','CSV'),
      dlMeta(()=>buildReport().markdown,'md','text/markdown','Markdown'),
      dlMeta(()=>buildReport().txt,'txt','text/plain;charset=utf-8','TXT'),
      el('button',{class:'btn',onclick:async()=>{try{
        await navigator.clipboard.writeText(found.join('\n'));
        st.ok(t('image.i08.findingsCopied'));}
        catch{st.info(t('image.i08.clipboardDownload'));}}},
        t('image.i08.copyFindings'))),
    el('p',{class:'hint'},t('image.i08.metadataHint')));
},
buildI10:async({loaded:[im],out,st})=>{
  const analysis=await loadAnalysis(loadInspectMath,out);
  if(!analysis)return;
  const {paletteReportExports,extractPalette}=analysis;
  const c=drawTo(im.source,Math.min(400,im.w),Math.min(400,im.w)*im.h/im.w);
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const count=selectInput([4,6,8,12,16].map(n=>[String(n),
    t('image.i10.coloursOption',{count:n})]),'8');
  const stage=el('div',{});
  const render=()=>{
    const palette=extractPalette(data,{colors:Number(count.value)});
    if(!palette.length){
      stage.replaceChildren(el('p',{role:'status',class:'status warn'},
        t('image.i10.noOpaque')));
      return;
    }
    const exp=paletteExports(palette);
    const panel=planPanel(()=>paletteReportExports(
      {colours:exp.rows,requested:Number(count.value),
       sampledWidth:c.width,sampledHeight:c.height},
      {fileName:im.file.name,generatedAt:new Date().toISOString()}),
      `${fileStem(im.file.name)}-palette-report`,st,
      t('image.i10.paletteReportLabel'));
    panel.show();
    stage.replaceChildren(panel.box,
      el('div',{class:'palette'},palette.map(p=>
        el('button',{class:'swatch',style:`background:${p.hex}`,
          title:t('image.i10.copyHexTitle',{hex:p.hex}),
          'aria-label':t('image.i10.copyHexAria',
            {hex:p.hex,percent:String(p.percent)}),
          onclick:async()=>{try{await navigator.clipboard.writeText(p.hex);
            st.ok(t('image.i10.copiedHex',{hex:p.hex}));}
            catch{st.info(p.hex);}}},
          el('span',{},t('image.i10.swatchLabel',
            {hex:p.hex,percent:String(p.percent)}))))),
      dataTable([t('image.i10.colourHead'),t('image.i10.shareHead'),
          t('image.i10.textOnItHead'),t('image.i10.contrastHead'),
          t('image.i10.aaHead')],
        exp.rows.map(x=>[x.hex,
          t('image.common.percentValue',{value:String(x.percent)}),
          x.recommendedText==='black'?t('image.i10.recommendedBlack')
            :t('image.i10.recommendedWhite'),
          t('image.i10.contrastValue',{black:String(x.contrastOnBlack),
            white:String(x.contrastOnWhite)}),
          x.aaOnRecommended?t('image.common.yes'):t('image.common.no')])),
      el('div',{class:'controls'},
        el('button',{class:'btn',
          onclick:()=>downloadText(exp.txt,'palette.txt')},
          t('image.i10.downloadPaletteTxt')),
        el('button',{class:'btn',onclick:()=>{downloadText(exp.css,
          'palette.css','text/css');st.ok(t('image.i10.cssDownloaded'));}},
          t('image.i10.downloadCss')),
        el('button',{class:'btn',onclick:()=>{downloadText(
          JSON.stringify(exp.json,null,2),'palette.json','application/json');
          st.ok(t('image.i10.paletteJsonDownloaded'));}},
          t('image.i10.downloadPaletteJson')),
        el('button',{class:'btn',onclick:async()=>{try{
          await navigator.clipboard.writeText(exp.css);
          st.ok(t('image.i10.cssCopied'));}
          catch{st.info(t('image.i10.clipboardCss'));}}},
          t('image.i10.copyCss'))),
      panel.downloads);
  };
  count.addEventListener('change',render);render();
  out.append(previewOf(c),
    el('div',{class:'controls'},field(t('image.i10.coloursField'),count)),
    stage,el('p',{class:'hint'},t('image.i10.paletteHint')));
},
buildI11:async({loaded,out,st})=>{
  if(loaded.length<2){out.append(el('p',{role:'status',class:'status warn'},
      t('image.i11.chooseTwo')));return;}
  const analysis=await loadAnalysis(loadInspect,out);
  if(!analysis)return;
  const {compareExports}=analysis;
  let order=[loaded[0],loaded[1]];
  const stageWrap=el('div',{}),factsWrap=el('div',{});
  const render=()=>{
    const [a,b]=order,W=Math.min(900,Math.max(a.w,b.w)),H=Math.round(W*a.h/a.w);
    const stage=el('div',{class:'compare-stage',style:`aspect-ratio:${W}/${H}`});
    const ca=drawTo(a.source,W,H),cb=drawTo(b.source,W,H);
    ca.className='compare-img';cb.className='compare-img after';
    ca.setAttribute('role','img');cb.setAttribute('role','img');
    ca.setAttribute('aria-label',`${t('image.i11.beforeLabel')}: ${a.file.name}`);
    cb.setAttribute('aria-label',`${t('image.i11.afterLabel')}: ${b.file.name}`);
    const slider=el('input',{type:'range',min:0,max:100,value:50,
      'aria-label':t('image.i11.dividerAria')});
    const set=()=>{cb.style.clipPath=`inset(0 0 0 ${slider.value}%)`;};
    slider.addEventListener('input',set);set();stage.append(ca,cb);
    const presets=[0,25,50,75,100].map(v=>el('button',{class:'btn small',
      onclick:()=>{slider.value=v;set();}},
      t('image.common.percentValue',{value:String(v)})));
    stageWrap.replaceChildren(stage,field(t('image.i11.dividerField'),slider),
      el('div',{class:'controls'},presets,
        el('button',{class:'btn',dataset:{swap:'1'},onclick:()=>{order=[order[1],order[0]];render();
          st.ok(t('image.i11.swappedStatus'));
          // render() replaced this button; restore focus to its twin.
          stageWrap.querySelector('[data-swap]')?.focus({preventScroll:true});}},
          t('image.i11.swapButton'))));
    const f=compareFacts({w:a.w,h:a.h,size:a.file.size},
      {w:b.w,h:b.h,size:b.file.size});
    const panel=planPanel(()=>compareExports({
        before:{name:a.file.name,width:a.w,height:a.h,sizeBytes:a.file.size},
        after:{name:b.file.name,width:b.w,height:b.h,sizeBytes:b.file.size}},
      {generatedAt:new Date().toISOString()}),
      'image-comparison',st,t('image.i11.comparisonReportLabel'));
    panel.show();
    const delta=v=>v===null?'—':(v>0?'+':'')+
      t('image.common.percentValue',{value:String(v)});
    const orientLabel=o=>o==='landscape'
      ?t('image.i11.orientationLandscape'):o==='portrait'
      ?t('image.i11.orientationPortrait'):t('image.i11.orientationSquare');
    factsWrap.replaceChildren(
      f.aspectMismatch?el('p',{role:'status',class:'status warn'},
        t('image.i11.aspectMismatchWarn')):null,
      resultTable([[t('image.i11.beforeLabel'),t('image.i11.compareValue',
          {name:a.file.name,width:String(a.w),height:String(a.h),
           mp:String(f.before.megapixels),size:formatBytes(a.file.size),
           orientation:orientLabel(f.before.orientation)})],
        [t('image.i11.afterLabel'),t('image.i11.compareValue',
          {name:b.file.name,width:String(b.w),height:String(b.h),
           mp:String(f.after.megapixels),size:formatBytes(b.file.size),
           orientation:orientLabel(f.after.orientation)})],
        [t('image.i11.fileSizeChange'),delta(f.sizeDeltaPct)],
        [t('image.i11.pixelCountChange'),delta(f.pixelDeltaPct)],
        [t('image.i11.sameDimensions'),
          f.sameDimensions?t('image.common.yes'):t('image.common.no')]]),
      panel.box,panel.downloads);
  };
  render();
  out.append(stageWrap,factsWrap,
    loaded.length>2?el('p',{class:'hint'},
      t('image.i11.comparingFirst',{count:loaded.length})):null);
},
};
