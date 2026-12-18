import {el,filePicker,statusBox,progressBar,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,baseName,formatBytes} from '../ui.js';
import {aspectRatio} from '../lib/text.js';
import {extractPalette} from '../lib/image-math.js';
import {createZipBlob} from '../lib/zip.js';

async function loadImage(file){
  try{const bmp=await createImageBitmap(file);return {source:bmp,w:bmp.width,h:bmp.height};}
  catch{return new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>resolve({source:img,w:img.naturalWidth,h:img.naturalHeight,url});
    img.onerror=()=>reject(new Error(`Browser could not decode "${file.name}". Supported here: PNG, JPEG, WebP, GIF, BMP (AVIF depends on browser).`));
    img.src=url;});}
}
function drawTo(source,w,h,bg){
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
  const x=c.getContext('2d');if(bg){x.fillStyle=bg;x.fillRect(0,0,c.width,c.height);}
  x.drawImage(source,0,0,c.width,c.height);return c;
}
const toBlob=(c,type,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('Encoding failed — this browser may not encode '+type)),type,q));
const FMT=[['image/jpeg','JPEG'],['image/png','PNG'],['image/webp','WebP']];
const extFor=t=>({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[t];
function imageTool(root,tool,build,{multiple=false}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  root.append(filePicker({label:multiple?'Choose images':'Choose an image',accept:'image/*',multiple,
    limitMB:tool.limitMB,onFiles:async files=>{
      try{const list=validateFiles(files,{limitMB:tool.limitMB});st.info('Decoding locally…');
        const loaded=[];for(const f of list)loaded.push({file:f,...await loadImage(f)});
        out.replaceChildren();st.ok(`${list.length} image(s) loaded locally. Nothing was uploaded.`);
        build({loaded,out,st});
      }catch(e){st.error(e.message);}
    }}),st.box,out,
    el('button',{class:'btn ghost',onclick:()=>{out.replaceChildren();st.clear();}},'Reset'));
}
const previewOf=c=>{c.className='media-preview';return c;};
function encodeControls({file,source,w,h},st,{defaultFmt='image/jpeg'}={}){
  const fmt=selectInput(FMT,defaultFmt),q=numInput(85,{min:1,max:100});
  const btn=el('button',{class:'btn primary',onclick:async()=>{
    try{const c=drawTo(source,w,h,fmt.value==='image/jpeg'?'#ffffff':null);
      const blob=await toBlob(c,fmt.value,Number(q.value)/100);
      downloadBlob(blob,`${baseName(file.name)}-finalora.${extFor(fmt.value)}`);
      st.ok(`Exported ${formatBytes(blob.size)} (original ${formatBytes(file.size)}).`);
    }catch(e){st.error(e.message);}}},'Encode & download');
  return el('div',{class:'controls'},field('Format',fmt),field('Quality % (JPEG/WebP)',q),btn);
}
export const imageTools={
I01:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  out.append(previewOf(drawTo(im.source,Math.min(720,im.w),Math.min(720,im.w)*im.h/im.w)),
    resultTable([['Original',`${im.w} × ${im.h} · ${formatBytes(im.file.size)}`]]),
    encodeControls(im,st));
}),
I02:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  out.append(previewOf(drawTo(im.source,Math.min(720,im.w),Math.min(720,im.w)*im.h/im.w)),
    el('p',{class:'hint'},'Conversion is a real re-encode. JPEG has no transparency (white background is composited). Animated GIF/WebP becomes a still first frame.'),
    encodeControls(im,st));
}),
I03:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  const w=numInput(im.w,{min:1}),h=numInput(im.h,{min:1}),pct=numInput(100,{min:1,max:400});
  const lock=el('input',{type:'checkbox',checked:true});
  w.addEventListener('input',()=>{if(lock.checked)h.value=Math.round(Number(w.value)*im.h/im.w);});
  h.addEventListener('input',()=>{if(lock.checked)w.value=Math.round(Number(h.value)*im.w/im.h);});
  pct.addEventListener('input',()=>{w.value=Math.round(im.w*Number(pct.value)/100);h.value=Math.round(im.h*Number(pct.value)/100);});
  const fmt=selectInput(FMT,'image/png'),prev=el('div',{});
  out.append(el('div',{class:'controls'},field('Width (px)',w),field('Height (px)',h),
    field('Or scale %',pct),field('Lock aspect ratio',lock),field('Format',fmt),
    el('button',{class:'btn primary',onclick:async()=>{
      const c=drawTo(im.source,Number(w.value),Number(h.value),fmt.value==='image/jpeg'?'#ffffff':null);
      prev.replaceChildren(previewOf(drawTo(c,Math.min(720,c.width),Math.min(720,c.width)*c.height/c.width)));
      downloadBlob(await toBlob(c,fmt.value,0.92),`${baseName(im.file.name)}-${c.width}x${c.height}.${extFor(fmt.value)}`);
      st.ok(`Resized to ${c.width} × ${c.height}.`);}},'Resize & download')),prev);
}),
I04:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  const x=numInput(0,{min:0}),y=numInput(0,{min:0}),w=numInput(im.w,{min:1}),h=numInput(im.h,{min:1});
  const ratio=selectInput([['free','Free'],['16:9','16:9'],['1:1','1:1'],['4:5','4:5'],['9:16','9:16']]);
  ratio.addEventListener('change',()=>{if(ratio.value==='free')return;
    const [a,b]=ratio.value.split(':').map(Number);let cw=im.w,ch=cw*b/a;
    if(ch>im.h){ch=im.h;cw=ch*a/b;}x.value=Math.round((im.w-cw)/2);y.value=Math.round((im.h-ch)/2);
    w.value=Math.round(cw);h.value=Math.round(ch);});
  const prev=el('div',{});
  out.append(previewOf(drawTo(im.source,Math.min(720,im.w),Math.min(720,im.w)*im.h/im.w)),
   el('div',{class:'controls'},field('Ratio preset (centred)',ratio),field('X',x),field('Y',y),
    field('Width',w),field('Height',h),
    el('button',{class:'btn primary',onclick:async()=>{
      const cx=Math.min(Number(x.value),im.w-1),cy=Math.min(Number(y.value),im.h-1);
      const cw=Math.min(Number(w.value),im.w-cx),ch=Math.min(Number(h.value),im.h-cy);
      if(cw<1||ch<1){st.error('Crop region is outside the image.');return;}
      const c=document.createElement('canvas');c.width=cw;c.height=ch;
      c.getContext('2d').drawImage(im.source,cx,cy,cw,ch,0,0,cw,ch);
      prev.replaceChildren(previewOf(drawTo(c,Math.min(720,cw),Math.min(720,cw)*ch/cw)));
      downloadBlob(await toBlob(c,'image/png'),`${baseName(im.file.name)}-crop-${cw}x${ch}.png`);
      st.ok(`Cropped ${cw} × ${ch} and downloaded as PNG.`);}},'Crop & download PNG')),prev);
}),
I05:(r,t)=>imageTool(r,t,({loaded,out,st})=>{
  const fmt=selectInput(FMT,'image/jpeg'),q=numInput(85,{min:1,max:100}),maxW=numInput(1920,{min:16});
  const prog=progressBar();let cancelled=false;
  out.append(el('p',{},`${loaded.length} image(s) ready.`),
   el('div',{class:'controls'},field('Format',fmt),field('Quality %',q),field('Max width (px)',maxW),
    el('button',{class:'btn primary',onclick:async()=>{
      cancelled=false;const files=[];let before=0,after=0;
      for(let i=0;i<loaded.length;i++){if(cancelled){st.warn('Batch cancelled.');prog.done();return;}
        const im=loaded[i],scale=Math.min(1,Number(maxW.value)/im.w);
        const c=drawTo(im.source,im.w*scale,im.h*scale,fmt.value==='image/jpeg'?'#ffffff':null);
        const blob=await toBlob(c,fmt.value,Number(q.value)/100);
        files.push({name:`${baseName(im.file.name)}.${extFor(fmt.value)}`,data:new Uint8Array(await blob.arrayBuffer())});
        before+=im.file.size;after+=blob.size;prog.set(i+1,loaded.length);}
      prog.done();
      downloadBlob(createZipBlob(files),'finalora-batch-images.zip');
      st.ok(`Processed ${files.length} images: ${formatBytes(before)} → ${formatBytes(after)}. ZIP downloaded (stored, uncompressed archive).`);
    }},'Process all & download ZIP'),
    el('button',{class:'btn ghost',onclick:()=>{cancelled=true;}},'Cancel')),prog.wrap);
},{multiple:true}),
I06:(r,t)=>imageTool(r,t,({loaded:[im],out})=>{
  const sizes=[[360,'Desktop large'],[210,'Desktop feed'],[168,'Mobile feed'],[120,'Mobile small'],[84,'Tiny / sidebar']];
  out.append(el('div',{class:'thumb-sim'},sizes.map(([w,label])=>{
    const c=drawTo(im.source,w,w*im.h/im.w);
    return el('figure',{},c,el('figcaption',{},`${label} · ${w}px wide`));})),
    el('p',{class:'hint'},'Check that text and faces stay readable at the smallest size. Sizes approximate common placements; platforms change layouts.'));
}),
I07:(r,t)=>imageTool(r,t,({loaded:[im],out})=>{
  const rows=[['Dimensions',`${im.w} × ${im.h}`],['Aspect ratio',aspectRatio(im.w,im.h)],
    ['File size',formatBytes(im.file.size)],
    ['1280×720 (16:9 guidance)',im.w===1280&&im.h===720?'Passed':Math.abs(im.w/im.h-16/9)<0.02?'Warning — 16:9 but not 1280×720':'Warning — not 16:9'],
    ['Under 2 MB',im.file.size<2*1024*1024?'Passed':'Warning'],
    ['Minimum width 640',im.w>=640?'Passed':'Warning']];
  out.append(previewOf(drawTo(im.source,Math.min(480,im.w),Math.min(480,im.w)*im.h/im.w)),resultTable(rows),
    el('p',{class:'hint'},'Technical checks only — Finalora cannot judge click appeal or policy compliance.'));
}),
I08:(r,t)=>imageTool(r,t,async({loaded:[im],out})=>{
  const buf=new Uint8Array(await im.file.arrayBuffer());const found=[];
  if(buf[0]===0x89&&buf[1]===0x50){ // PNG chunks
    let o=8;const dec=new TextDecoder();
    while(o+8<=buf.length){const len=(buf[o]<<24)|(buf[o+1]<<16)|(buf[o+2]<<8)|buf[o+3];
      const type=dec.decode(buf.slice(o+4,o+8));found.push(`PNG chunk ${type} (${len} bytes)`);
      if(type==='IEND')break;o+=12+len;if(found.length>40)break;}
  }else if(buf[0]===0xFF&&buf[1]===0xD8){ // JPEG segments
    let o=2;while(o+4<=buf.length&&buf[o]===0xFF){const marker=buf[o+1];
      if(marker===0xDA)break;const len=(buf[o+2]<<8)|buf[o+3];
      const name={0xE0:'APP0 (JFIF)',0xE1:'APP1 (EXIF/XMP)',0xE2:'APP2 (ICC)',0xDB:'Quantisation table',0xC0:'Start of frame',0xC4:'Huffman table'}[marker]||('Marker FF'+marker.toString(16).toUpperCase());
      found.push(`JPEG ${name} (${len} bytes)`);o+=2+len;if(found.length>40)break;}
  }else found.push('Container structure not parsed for this format in-browser.');
  out.append(resultTable([['File',im.file.name],['Type',im.file.type||'unknown'],
    ['Size',formatBytes(im.file.size)],['Dimensions',`${im.w} × ${im.h}`],
    ['Last modified',new Date(im.file.lastModified).toLocaleString()]]),
    el('h3',{},'Embedded structure found'),el('ul',{},found.map(f=>el('li',{},f))),
    el('p',{class:'hint'},'Segment/chunk inventory only. Full EXIF field decoding is not claimed; use I09 to strip metadata by re-encoding.'));
}),
I09:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  out.append(el('p',{},'Re-encodes pixels only into a fresh file — EXIF, GPS, XMP and comments are not copied.'),
    encodeControls(im,st,{defaultFmt:'image/png'}));
}),
I10:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  const c=drawTo(im.source,Math.min(400,im.w),Math.min(400,im.w)*im.h/im.w);
  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const palette=extractPalette(data,{colors:8});
  out.append(previewOf(c),el('div',{class:'palette'},palette.map(p=>
    el('button',{class:'swatch',style:`background:${p.hex}`,title:`Copy ${p.hex}`,
      onclick:async()=>{try{await navigator.clipboard.writeText(p.hex);st.ok(`Copied ${p.hex}`);}catch{st.info(p.hex);}}},
      el('span',{},`${p.hex} · ${p.percent}%`)))),
    el('button',{class:'btn',onclick:()=>downloadText(palette.map(p=>`${p.hex} ${p.percent}%`).join('\n'),'palette.txt')},'Download palette (.txt)'));
}),
I11:(r,t)=>imageTool(r,t,({loaded,out})=>{
  if(loaded.length<2){out.append(el('p',{class:'status warn'},'Choose two images to compare (first = before, second = after).'));return;}
  const [a,b]=loaded,W=Math.min(900,Math.max(a.w,b.w)),H=Math.round(W*a.h/a.w);
  const stage=el('div',{class:'compare-stage',style:`aspect-ratio:${W}/${H}`});
  const ca=drawTo(a.source,W,H),cb=drawTo(b.source,W,H);
  ca.className='compare-img';cb.className='compare-img after';
  const slider=el('input',{type:'range',min:0,max:100,value:50,'aria-label':'Comparison divider position'});
  const set=()=>{cb.style.clipPath=`inset(0 0 0 ${slider.value}%)`;};
  slider.addEventListener('input',set);set();
  stage.append(ca,cb);
  out.append(stage,field('Divider',slider),
    resultTable([['Before',`${a.file.name} · ${a.w}×${a.h} · ${formatBytes(a.file.size)}`],
      ['After',`${b.file.name} · ${b.w}×${b.h} · ${formatBytes(b.file.size)}`]]));
},{multiple:true}),
I12:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  const angle=selectInput([['90','90° clockwise'],['180','180°'],['270','270° clockwise'],['-90','90° counter-clockwise']]);
  const flipH=el('input',{type:'checkbox'}),flipV=el('input',{type:'checkbox'}),prev=el('div',{});
  out.append(el('div',{class:'controls'},field('Rotate',angle),field('Flip horizontal',flipH),field('Flip vertical',flipV),
   el('button',{class:'btn primary',onclick:async()=>{
     const deg=Number(angle.value),swap=Math.abs(deg)%180===90;
     const c=document.createElement('canvas');c.width=swap?im.h:im.w;c.height=swap?im.w:im.h;
     const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.rotate(deg*Math.PI/180);
     x.scale(flipH.checked?-1:1,flipV.checked?-1:1);x.drawImage(im.source,-im.w/2,-im.h/2);
     prev.replaceChildren(previewOf(drawTo(c,Math.min(720,c.width),Math.min(720,c.width)*c.height/c.width)));
     downloadBlob(await toBlob(c,'image/png'),`${baseName(im.file.name)}-rotated.png`);
     st.ok('Transformed image downloaded as PNG.');}},'Apply & download PNG')),prev);
}),
I13:(r,t)=>imageTool(r,t,({loaded:[im],out,st})=>{
  const text=textInput('© Your name'),opacity=numInput(60,{min:5,max:100}),size=numInput(5,{min:1,max:20});
  const pos=selectInput([['br','Bottom right'],['bl','Bottom left'],['tr','Top right'],['tl','Top left'],['center','Center']]);
  const prev=el('div',{});
  const render=()=>{const c=drawTo(im.source,im.w,im.h),x=c.getContext('2d');
    const fs=Math.round(im.w*Number(size.value)/100);x.font=`bold ${fs}px system-ui`;
    x.globalAlpha=Number(opacity.value)/100;x.fillStyle='#ffffff';
    x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=fs/8;
    const pad=fs*0.6,tw=x.measureText(text.value).width;
    const px=pos.value.includes('r')?im.w-tw-pad:pos.value==='center'?(im.w-tw)/2:pad;
    const py=pos.value.startsWith('b')?im.h-pad:pos.value==='center'?im.h/2:pad+fs;
    x.fillText(text.value,px,py);return c;};
  out.append(el('div',{class:'controls'},field('Watermark text',text),field('Opacity %',opacity),
    field('Size (% of width)',size),field('Position',pos),
    el('button',{class:'btn',onclick:()=>prev.replaceChildren(previewOf(drawTo(render(),Math.min(720,im.w),Math.min(720,im.w)*im.h/im.w)))},'Preview'),
    el('button',{class:'btn primary',onclick:async()=>{downloadBlob(await toBlob(render(),'image/png'),`${baseName(im.file.name)}-watermarked.png`);st.ok('Watermarked PNG downloaded.');}},'Export PNG')),prev,
    el('p',{class:'hint'},'Only watermark work you own or are authorised to mark. A watermark is not proof of ownership.'));
}),
I14:(r,t)=>imageTool(r,t,({loaded,out,st})=>{
  const cols=numInput(3,{min:1,max:8}),cell=numInput(400,{min:100,max:1200}),prev=el('div',{});
  out.append(el('p',{},`${loaded.length} image(s) ready.`),
   el('div',{class:'controls'},field('Columns',cols),field('Cell width (px)',cell),
   el('button',{class:'btn primary',onclick:async()=>{
     const cl=Number(cols.value),cw=Number(cell.value),ch=Math.round(cw*0.75),rows=Math.ceil(loaded.length/cl);
     const c=document.createElement('canvas');c.width=cl*cw;c.height=rows*ch;
     const x=c.getContext('2d');x.fillStyle='#181818';x.fillRect(0,0,c.width,c.height);
     loaded.forEach((im,i)=>{const s=Math.max(cw/im.w,ch/im.h),w=im.w*s,h=im.h*s;
       x.save();x.beginPath();x.rect((i%cl)*cw,Math.floor(i/cl)*ch,cw,ch);x.clip();
       x.drawImage(im.source,(i%cl)*cw+(cw-w)/2,Math.floor(i/cl)*ch+(ch-h)/2,w,h);x.restore();});
     prev.replaceChildren(previewOf(drawTo(c,Math.min(900,c.width),Math.min(900,c.width)*c.height/c.width)));
     downloadBlob(await toBlob(c,'image/jpeg',0.9),'finalora-contact-sheet.jpg');
     st.ok('Contact sheet downloaded.');}},'Generate & download')),prev);
},{multiple:true}),
I15:(r,t)=>imageTool(r,t,async({loaded:[im],out,st})=>{
  const c=drawTo(im.source,im.w,im.h, '#ffffff');const rows=[];
  for(const q of [95,85,75,60,45]){const b=await toBlob(c,'image/jpeg',q/100);rows.push(['JPEG quality '+q,formatBytes(b.size)]);}
  for(const q of [90,75,60]){try{const b=await toBlob(c,'image/webp',q/100);rows.push(['WebP quality '+q,formatBytes(b.size)]);}catch{rows.push(['WebP quality '+q,'Unsupported encoder']);}}
  const png=await toBlob(c,'image/png');rows.push(['PNG (lossless)',formatBytes(png.size)]);
  out.append(resultTable([['Original',`${im.w} × ${im.h} · ${formatBytes(im.file.size)}`]]),
    dataTable(['Trial encode (real)','Measured size'],rows),
    el('p',{class:'hint'},'These are real trial encodes of your image, measured — not guesses.'));
  st.ok('Trial encodes complete.');
}),
};
