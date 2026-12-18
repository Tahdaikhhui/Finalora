import {el,filePicker,statusBox,progressBar,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,baseName,formatBytes,sha256Hex} from '../ui.js';
import {textStats} from '../lib/text.js';
import {createZipBlob} from '../lib/zip.js';

// Pinned CDN libraries, loaded ONLY when a Document Lab tool needs them.
// SRI hashes verified against the served files at build time (2026-12-18).
// File contents never leave the device; only library code is fetched.
const CDN={
 pdfLib:{src:'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
   integrity:'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI',global:'PDFLib'},
 pdfJs:{src:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
   integrity:'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e',global:'pdfjsLib',
   worker:'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'}};
const loading={};
function loadLib(key){
  if(window[CDN[key].global]) return Promise.resolve(window[CDN[key].global]);
  if(loading[key]) return loading[key];
  loading[key]=new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src=CDN[key].src;s.integrity=CDN[key].integrity;s.crossOrigin='anonymous';
    s.onload=()=>{const lib=window[CDN[key].global];
      if(key==='pdfJs'&&lib) lib.GlobalWorkerOptions.workerSrc=CDN.pdfJs.worker;
      lib?resolve(lib):reject(new Error('Library loaded but did not initialise.'));};
    s.onerror=()=>{delete loading[key];
      reject(new Error('Could not load the PDF library from cdnjs.cloudflare.com (offline or blocked). Your file was not uploaded anywhere. Reconnect and retry, or use a tool that needs no library.'));};
    document.head.append(s);
  });
  return loading[key];
}
async function loadPdf(file){
  const {PDFDocument}=await loadLib('pdfLib');
  try{return await PDFDocument.load(await file.arrayBuffer(),{ignoreEncryption:false});}
  catch(e){throw new Error(`Could not open "${file.name}" — it may be encrypted, corrupted, or not a PDF. Encrypted/signed PDFs are not supported and are never silently altered.`);}
}
function docTool(root,tool,build,{accept='application/pdf,.pdf',multiple=false,label='Choose a PDF'}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  root.append(filePicker({label,accept,multiple,limitMB:tool.limitMB,onFiles:async files=>{
    try{const list=validateFiles(files,{limitMB:tool.limitMB});out.replaceChildren();
      st.info('Processing locally…');await build({files:list,out,st});
    }catch(e){st.error(e.message);}
  }}),st.box,out,el('button',{class:'btn ghost',onclick:()=>{out.replaceChildren();st.clear();}},'Reset'));
}
const savePdf=async(doc,name,st,msg)=>{const bytes=await doc.save();
  downloadBlob(new Blob([bytes],{type:'application/pdf'}),name);st.ok(msg);};
function parseRanges(str,total){
  const ranges=[];
  for(const part of String(str).split(',').map(s=>s.trim()).filter(Boolean)){
    const m=part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if(!m) throw new Error(`Cannot parse range "${part}". Use e.g. 1-3, 5, 8-10.`);
    const a=Number(m[1]),b=m[2]?Number(m[2]):a;
    if(a<1||b>total||a>b) throw new Error(`Range ${part} is outside 1–${total}.`);
    ranges.push([a,b]);
  }
  if(!ranges.length) throw new Error('Enter at least one page range.');
  return ranges;
}
export const documentTools={
D01:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  const doc=await loadPdf(file);
  out.append(resultTable([['File',file.name],['Size',formatBytes(file.size)],
    ['Pages',doc.getPageCount()],['Title',doc.getTitle()||'—'],['Author',doc.getAuthor()||'—'],
    ['Subject',doc.getSubject()||'—'],['Keywords',doc.getKeywords()||'—'],
    ['Creator',doc.getCreator()||'—'],['Producer',doc.getProducer()||'—'],
    ['Created',doc.getCreationDate()?.toLocaleString()||'—'],
    ['Modified',doc.getModificationDate()?.toLocaleString()||'—'],
    ['First page size',(()=>{const s=doc.getPage(0).getSize();return `${s.width.toFixed(0)} × ${s.height.toFixed(0)} pt`;})()],
    ['Note','Metadata is whatever the file declares; it can be absent or inaccurate.']]));
  st.ok('PDF inspected locally.');
}),
D02:(r,t)=>docTool(r,t,async({files,out,st})=>{
  if(files.length<2){out.append(el('p',{class:'status warn'},'Choose at least two PDFs, in merge order.'));return;}
  const {PDFDocument}=await loadLib('pdfLib');const merged=await PDFDocument.create();let pages=0;
  for(const f of files){const src=await loadPdf(f);
    (await merged.copyPages(src,src.getPageIndices())).forEach(p=>merged.addPage(p));
    pages+=src.getPageCount();}
  out.append(dataTable(['Order','File','Size'],files.map((f,i)=>[i+1,f.name,formatBytes(f.size)])),
    el('button',{class:'btn primary',onclick:()=>savePdf(merged,'finalora-merged.pdf',st,
      `Merged ${files.length} PDFs (${pages} pages) locally.`)} ,'Merge & download PDF'));
},{multiple:true,label:'Choose PDFs'}),
D03:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  const doc=await loadPdf(file),total=doc.getPageCount();
  const ranges=textInput(`1-${Math.min(2,total)}`);
  out.append(el('p',{},`${file.name} has ${total} page(s).`),
   el('div',{class:'controls'},field('Ranges (one PDF per range)',ranges,'Example: 1-3, 4-6, 7'),
   el('button',{class:'btn primary',onclick:async()=>{
     try{const {PDFDocument}=await loadLib('pdfLib');const parts=[];
       for(const [a,b] of parseRanges(ranges.value,total)){
         const part=await PDFDocument.create();
         const idx=Array.from({length:b-a+1},(_,i)=>a-1+i);
         (await part.copyPages(doc,idx)).forEach(p=>part.addPage(p));
         parts.push({name:`${baseName(file.name)}-pages-${a}-${b}.pdf`,data:await part.save()});}
       downloadBlob(createZipBlob(parts),`${baseName(file.name)}-split.zip`);
       st.ok(`Split into ${parts.length} PDF(s), downloaded as ZIP.`);
     }catch(e){st.error(e.message);}}},'Split & download ZIP')));
}),
D04:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  const doc=await loadPdf(file),total=doc.getPageCount();const pages=textInput('1');
  out.append(el('p',{},`${file.name} has ${total} page(s).`),
   el('div',{class:'controls'},field('Pages to extract',pages,'Example: 1, 3-5, 9'),
   el('button',{class:'btn primary',onclick:async()=>{
     try{const {PDFDocument}=await loadLib('pdfLib');const outDoc=await PDFDocument.create();
       const idx=[];for(const [a,b] of parseRanges(pages.value,total))
         for(let p=a;p<=b;p++)idx.push(p-1);
       (await outDoc.copyPages(doc,idx)).forEach(p=>outDoc.addPage(p));
       await savePdf(outDoc,`${baseName(file.name)}-extracted.pdf`,st,`Extracted ${idx.length} page(s).`);
     }catch(e){st.error(e.message);}}},'Extract & download PDF')));
}),
D05:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  const doc=await loadPdf(file),total=doc.getPageCount();
  let order=Array.from({length:total},(_,i)=>({page:i+1,rotate:0,remove:false}));
  const list=el('ol',{class:'page-organizer'});
  const render=()=>{list.replaceChildren(...order.map((item,i)=>
    el('li',{},el('span',{},`Page ${item.page}${item.rotate?` · rotate ${item.rotate}°`:''}${item.remove?' · REMOVED':''}`),
      el('button',{class:'btn small',disabled:i===0||undefined,'aria-label':`Move page ${item.page} up`,
        onclick:()=>{[order[i-1],order[i]]=[order[i],order[i-1]];render();}},'↑'),
      el('button',{class:'btn small',disabled:i===order.length-1||undefined,'aria-label':`Move page ${item.page} down`,
        onclick:()=>{[order[i+1],order[i]]=[order[i],order[i+1]];render();}},'↓'),
      el('button',{class:'btn small',onclick:()=>{item.rotate=(item.rotate+90)%360;render();}},'Rotate 90°'),
      el('button',{class:'btn small ghost',onclick:()=>{item.remove=!item.remove;render();}},
        item.remove?'Restore':'Remove'))));};
  render();
  out.append(list,el('button',{class:'btn primary',onclick:async()=>{
    const keep=order.filter(o=>!o.remove);
    if(!keep.length){st.error('All pages are removed — restore at least one.');return;}
    const {PDFDocument,degrees}=await loadLib('pdfLib');const outDoc=await PDFDocument.create();
    const copied=await outDoc.copyPages(doc,keep.map(o=>o.page-1));
    copied.forEach((p,i)=>{if(keep[i].rotate)p.setRotation(degrees((p.getRotation().angle+keep[i].rotate)%360));
      outDoc.addPage(p);});
    await savePdf(outDoc,`${baseName(file.name)}-organized.pdf`,st,`Exported ${keep.length} page(s) in your order.`);
  }},'Export organized PDF'));
  st.ok(`${total} page(s) loaded. Reorder, rotate or remove, then export.`);
}),
D06:(r,t)=>docTool(r,t,async({files,out,st})=>{
  const size=selectInput([['a4','A4 (595×842 pt)'],['letter','Letter (612×792 pt)'],['fit','Fit page to image']]);
  const margin=numInput(36,{min:0,max:144});
  out.append(dataTable(['#','Image','Size'],files.map((f,i)=>[i+1,f.name,formatBytes(f.size)])),
   el('div',{class:'controls'},field('Page size',size),field('Margin (pt)',margin),
   el('button',{class:'btn primary',onclick:async()=>{
     try{const {PDFDocument}=await loadLib('pdfLib');const doc=await PDFDocument.create();
       for(const f of files){const bytes=await f.arrayBuffer();
         let img;try{img=f.type==='image/png'?await doc.embedPng(bytes):await doc.embedJpg(bytes);}
         catch{throw new Error(`"${f.name}" could not be embedded. Image-to-PDF supports PNG and JPEG directly; convert other formats in Image Studio (I02) first.`);}
         const m=Number(margin.value);
         const [pw,ph]=size.value==='a4'?[595,842]:size.value==='letter'?[612,792]:[img.width+m*2,img.height+m*2];
         const page=doc.addPage([pw,ph]);
         const scale=Math.min((pw-m*2)/img.width,(ph-m*2)/img.height);
         page.drawImage(img,{x:(pw-img.width*scale)/2,y:(ph-img.height*scale)/2,
           width:img.width*scale,height:img.height*scale});}
       await savePdf(doc,'finalora-images.pdf',st,`Created PDF with ${files.length} page(s).`);
     }catch(e){st.error(e.message);}}},'Create & download PDF')));
},{accept:'image/png,image/jpeg',multiple:true,label:'Choose images (PNG/JPEG)'}),
D07:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  const pdfjs=await loadLib('pdfJs');
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  const pageNum=numInput(1,{min:1,max:pdf.numPages}),holder=el('div',{});
  const render=async()=>{const page=await pdf.getPage(Math.min(pdf.numPages,Math.max(1,Number(pageNum.value))));
    const viewport=page.getViewport({scale:1.4});
    const c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height;
    c.className='media-preview';
    await page.render({canvasContext:c.getContext('2d'),viewport}).promise;
    holder.replaceChildren(c);};
  out.append(el('p',{},`${file.name} · ${pdf.numPages} page(s). Rendered locally; document scripts are not executed by this preview.`),
    el('div',{class:'controls'},field('Page',pageNum),
    el('button',{class:'btn primary',onclick:render},'Render page')),holder);
  await render();st.ok('Page rendered locally.');
}),
D08:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  const pdfjs=await loadLib('pdfJs');
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  const pages=textInput('1'),scale=numInput(2,{min:0.5,max:4,step:0.5});
  const fmt=selectInput([['image/png','PNG'],['image/jpeg','JPEG']]);
  out.append(el('p',{},`${file.name} · ${pdf.numPages} page(s).`),
   el('div',{class:'controls'},field('Pages',pages,'Example: 1, 3-5'),field('Render scale',scale),
    field('Format',fmt),
   el('button',{class:'btn primary',onclick:async()=>{
     try{const idx=[];for(const [a,b] of parseRanges(pages.value,pdf.numPages))
         for(let p=a;p<=b;p++)idx.push(p);
       const parts=[];
       for(const p of idx){const page=await pdf.getPage(p);
         const viewport=page.getViewport({scale:Number(scale.value)});
         const c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height;
         const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
         await page.render({canvasContext:ctx,viewport}).promise;
         const blob=await new Promise(res=>c.toBlob(res,fmt.value,0.92));
         parts.push({name:`${baseName(file.name)}-page-${p}.${fmt.value==='image/png'?'png':'jpg'}`,
           data:new Uint8Array(await blob.arrayBuffer())});}
       if(parts.length===1)downloadBlob(new Blob([parts[0].data],{type:fmt.value}),parts[0].name);
       else downloadBlob(createZipBlob(parts),`${baseName(file.name)}-pages.zip`);
       st.ok(`Exported ${parts.length} page image(s).`);
     }catch(e){st.error(e.message);}}},'Export page images')));
}),
D09:(r,t)=>{
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const area=el('textarea',{rows:10,placeholder:'Paste text, or choose a .txt/.md file below','aria-label':'Text to analyse'});
  const run=()=>{const s=textStats(area.value);
    out.replaceChildren(resultTable([['Characters',s.characters.toLocaleString()],
      ['Characters (no spaces)',s.charactersNoSpaces.toLocaleString()],['Words',s.words.toLocaleString()],
      ['Sentences',s.sentences],['Paragraphs',s.paragraphs],['Lines',s.lines],
      ['Average word length',s.avgWordLength+' chars'],
      ['Reading time (≈200 wpm)',s.readingMinutes+' min'],
      ['Speaking time (≈150 wpm)',s.speakingMinutes+' min']]));};
  area.addEventListener('input',run);
  r.append(field('Text',area),
    filePicker({label:'Or choose a text file',accept:'.txt,.md,text/plain',limitMB:t.limitMB,
      onFiles:async files=>{try{const [f]=validateFiles(files,{limitMB:t.limitMB});
        area.value=await f.text();run();st.ok(`${f.name} loaded locally.`);}catch(e){st.error(e.message);}}}),
    st.box,out);run();
},
D10:(r,t)=>docTool(r,t,async({files,out,st})=>{
  const items=['Final version confirmed (not a draft)','Filenames are clear and versioned',
    'Metadata reviewed (author/title intentional)','Fonts/images embedded or supplied',
    'Page count and order verified','Source/licence register updated','Backup copy stored separately'];
  const boxes=items.map(()=>el('input',{type:'checkbox'}));
  out.append(dataTable(['File','Size','Type'],files.map(f=>[f.name,formatBytes(f.size),f.type||'unknown'])),
    el('fieldset',{},el('legend',{},'Pre-delivery checks'),
      items.map((label,i)=>el('label',{class:'check-row'},boxes[i],label))),
    el('button',{class:'btn primary',onclick:()=>{
      const done=boxes.filter(b=>b.checked).length;
      const text=`Document Publishing Checklist\nGenerated ${new Date().toISOString()}\n\nFiles:\n`+
        files.map(f=>`- ${f.name} (${formatBytes(f.size)})`).join('\n')+'\n\nChecks:\n'+
        items.map((label,i)=>`[${boxes[i].checked?'x':' '}] ${label}`).join('\n')+
        `\n\n${done}/${items.length} complete.\n`;
      downloadText(text,'document-checklist.txt');
      st.ok(`Checklist exported (${done}/${items.length} complete).`);}},'Export checklist (.txt)'));
},{accept:'*/*',multiple:true,label:'Choose documents'}),
D11:(r,t)=>docTool(r,t,async({files,out,st})=>{
  const prog=progressBar();const rows=[];
  for(let i=0;i<files.length;i++){const f=files[i];
    rows.push({name:f.name,size:f.size,type:f.type||'unknown',
      modified:new Date(f.lastModified).toISOString(),sha256:await sha256Hex(f)});
    prog.set(i+1,files.length);}
  prog.done();
  out.append(dataTable(['File','Size','Type','SHA-256 (first 16)'],
      rows.map(x=>[x.name,formatBytes(x.size),x.type,x.sha256.slice(0,16)+'…'])),
    el('div',{class:'controls'},
      el('button',{class:'btn primary',onclick:()=>downloadText(JSON.stringify(
        {generatedAt:new Date().toISOString(),files:rows},null,2),'document-inventory.json','application/json')},
        'Download inventory JSON'),
      el('button',{class:'btn',onclick:()=>downloadText(
        'name,size_bytes,type,modified,sha256\n'+rows.map(x=>[`"${x.name.replaceAll('"','""')}"`,x.size,x.type,x.modified,x.sha256].join(',')).join('\n'),
        'document-inventory.csv','text/csv')},'Download inventory CSV')));
  st.ok(`Inventoried ${rows.length} file(s) with SHA-256 hashes.`);
},{accept:'*/*',multiple:true,label:'Choose files'}),
D12:(r,t)=>docTool(r,t,async({files:[file],out,st})=>{
  let detail={};
  if(file.type==='application/pdf'||file.name.toLowerCase().endsWith('.pdf')){
    const doc=await loadPdf(file);
    detail={pages:doc.getPageCount(),title:doc.getTitle()||null,author:doc.getAuthor()||null,
      creator:doc.getCreator()||null,producer:doc.getProducer()||null};
  }else{const s=textStats(await file.text());detail={textStatistics:s};}
  const report={tool:'Finalora D12 Document Technical Report',generatedAt:new Date().toISOString(),
    file:{name:file.name,type:file.type,sizeBytes:file.size,sha256:await sha256Hex(file)},...detail,
    limitations:'Encrypted/signed PDFs and advanced redaction are not supported. Metadata is as declared by the file.'};
  out.append(el('pre',{class:'text-preview'},JSON.stringify(report,null,2)),
    el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),
      `${baseName(file.name)}-document-report.json`,'application/json');st.ok('Report downloaded.');}},
      'Download JSON report'));
},{accept:'application/pdf,.pdf,.txt,.md',label:'Choose a PDF or text file'}),
};
