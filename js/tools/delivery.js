import {el,filePicker,statusBox,progressBar,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,baseName,formatBytes,sha256Hex} from '../ui.js';
import {slugifyFilename,renameFiles,toCsv,escapeHtml} from '../lib/text.js';
import {createZipBlob} from '../lib/zip.js';

function filesTool(root,tool,build,{multiple=true,label='Choose files',accept='*/*'}={}){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  root.append(filePicker({label,accept,multiple,limitMB:tool.limitMB,onFiles:async files=>{
    try{const list=validateFiles(files,{limitMB:tool.limitMB});out.replaceChildren();
      st.ok(`${list.length} file(s) selected locally. Nothing was uploaded.`);
      await build({files:list,out,st});
    }catch(e){st.error(e.message);}
  }}),st.box,out,el('button',{class:'btn ghost',onclick:()=>{out.replaceChildren();st.clear();}},'Reset'));
}
async function hashAll(files,prog){
  const rows=[];
  for(let i=0;i<files.length;i++){const f=files[i];
    rows.push({name:f.name,size:f.size,type:f.type||'unknown',sha256:await sha256Hex(f)});
    if(prog)prog.set(i+1,files.length);}
  if(prog)prog.done();return rows;
}
export const deliveryTools={
E01:(r,t)=>filesTool(r,t,({files,out,st})=>{
  const prefix=textInput(''),suffix=textInput(''),find=textInput(''),replace=textInput('');
  const pattern=textInput('',{placeholder:'Optional pattern, e.g. {name}-{n}{ext}'});
  const numbering=el('input',{type:'checkbox'}),start=numInput(1,{min:0}),pad=numInput(3,{min:1,max:6});
  const preview=el('div',{});
  const compute=()=>renameFiles(files.map(f=>f.name),{prefix:prefix.value,suffix:suffix.value,
    find:find.value,replace:replace.value,pattern:pattern.value,numbering:numbering.checked,
    start:Number(start.value),pad:Number(pad.value)});
  const show=()=>preview.replaceChildren(dataTable(['Current name','New name'],
    compute().map(x=>[x.from,x.to])));
  [prefix,suffix,find,replace,pattern,start,pad].forEach(i=>i.addEventListener('input',show));
  numbering.addEventListener('change',show);show();
  out.append(el('div',{class:'controls'},field('Prefix',prefix),field('Suffix (before extension)',suffix),
    field('Find',find),field('Replace with',replace),field('Pattern {name} {n} {ext}',pattern),
    field('Add numbering',numbering),field('Start at',start),field('Number padding',pad)),
    preview,el('div',{class:'controls'},
    el('button',{class:'btn primary',onclick:async()=>{
      const names=compute();const dupes=names.map(x=>x.to).filter((v,i,a)=>a.indexOf(v)!==i);
      if(dupes.length){st.error(`Duplicate output names: ${[...new Set(dupes)].join(', ')}. Adjust the pattern.`);return;}
      const parts=[];for(let i=0;i<files.length;i++)
        parts.push({name:names[i].to,data:new Uint8Array(await files[i].arrayBuffer())});
      downloadBlob(createZipBlob(parts),'finalora-renamed.zip');
      st.ok(`Renamed ${files.length} file(s) into a ZIP. Browsers cannot rename files in place on your disk.`);}},
      'Download renamed files (ZIP)'),
    el('button',{class:'btn',onclick:()=>downloadText(compute().map(x=>`${x.from} -> ${x.to}`).join('\n'),'rename-plan.txt')},
      'Download rename plan (.txt)')));
}),
E02:(r,t)=>{
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const names=el('textarea',{rows:5,placeholder:'One filename or title per line','aria-label':'Filenames or titles'});
  const render=list=>{out.replaceChildren(dataTable(['Original','SEO-friendly filename'],
    list.map(n=>[n,slugifyFilename(n)])),
    el('button',{class:'btn',onclick:()=>downloadText(list.map(n=>slugifyFilename(n)).join('\n'),'seo-filenames.txt')},
      'Download list (.txt)'));};
  names.addEventListener('input',()=>render(names.value.split('\n').map(s=>s.trim()).filter(Boolean)));
  r.append(field('Filenames / titles',names),
    filePicker({label:'Or choose files',multiple:true,limitMB:t.limitMB,
      onFiles:files=>render(files.map(f=>f.name))}),
    el('p',{class:'hint'},'Readable lowercase hyphenated names. This does not promise search-engine ranking improvements.'),
    st.box,out);
},
E03:(r,t)=>filesTool(r,t,async({files,out,st})=>{
  const prog=progressBar();out.append(prog.wrap);
  const rows=await hashAll(files,prog);
  const groups=new Map();rows.forEach(x=>{if(!groups.has(x.sha256))groups.set(x.sha256,[]);groups.get(x.sha256).push(x);});
  const dupes=[...groups.values()].filter(g=>g.length>1);
  out.append(dupes.length
    ?el('div',{},el('h3',{},`${dupes.length} duplicate group(s)`),
      dataTable(['SHA-256 (first 16)','Files','Size each'],
        dupes.map(g=>[g[0].sha256.slice(0,16)+'…',g.map(x=>x.name).join(', '),formatBytes(g[0].size)])))
    :el('p',{class:'status ok'},`No exact duplicates among ${files.length} file(s).`),
    el('p',{class:'hint'},'Exact content duplicates only (SHA-256). Similar-looking files with different bytes are not duplicates.'));
  st.ok('Duplicate check complete.');
}),
E04:(r,t)=>filesTool(r,t,async({files,out,st})=>{
  const prog=progressBar();out.append(prog.wrap);const rows=await hashAll(files,prog);
  out.append(dataTable(['File','Size','SHA-256'],rows.map(x=>[x.name,formatBytes(x.size),x.sha256])),
    el('div',{class:'controls'},
     el('button',{class:'btn primary',onclick:()=>downloadText(
       rows.map(x=>`${x.sha256}  ${x.name}`).join('\n')+'\n','SHA256SUMS.txt')},'Download SHA256SUMS.txt'),
     el('button',{class:'btn',onclick:async()=>{try{await navigator.clipboard.writeText(rows.map(x=>x.sha256).join('\n'));
       st.ok('Hashes copied.');}catch{st.info('Copy the hashes from the table.');}}},'Copy hashes')));
}),
E05:(r,t)=>filesTool(r,t,async({files:[file],out,st})=>{
  const expected=textInput('',{placeholder:'Paste expected SHA-256 (64 hex characters)'});
  const actual=await sha256Hex(file);
  out.append(resultTable([['File',file.name],['Calculated SHA-256',actual]]),
   el('div',{class:'controls'},field('Expected SHA-256',expected),
   el('button',{class:'btn primary',onclick:()=>{
     const exp=expected.value.trim().toLowerCase();
     if(!/^[0-9a-f]{64}$/.test(exp)){st.error('Expected value must be 64 hexadecimal characters.');return;}
     exp===actual?st.ok('Match — file integrity verified against the expected hash.')
       :st.error('Mismatch — this file does not match the expected hash. Do not trust it as the original.');
   }},'Verify')));
},{multiple:false,label:'Choose a file'}),
E06:(r,t)=>filesTool(r,t,async({files,out,st})=>{
  const prog=progressBar();out.append(prog.wrap);const rows=await hashAll(files,prog);
  const total=rows.reduce((s,x)=>s+x.size,0);
  out.append(resultTable([['Files',rows.length],['Total size',formatBytes(total)]]),
    dataTable(['File','Size','Type'],rows.map(x=>[x.name,formatBytes(x.size),x.type])),
    el('div',{class:'controls'},
     el('button',{class:'btn primary',onclick:()=>downloadText(
       toCsv(rows.map(x=>({name:x.name,size_bytes:x.size,type:x.type,sha256:x.sha256})),
         ['name','size_bytes','type','sha256']),'file-inventory.csv','text/csv')},'Download CSV'),
     el('button',{class:'btn',onclick:()=>downloadText(JSON.stringify(
       {generatedAt:new Date().toISOString(),totalBytes:total,files:rows},null,2),
       'file-inventory.json','application/json')},'Download JSON'),
     el('button',{class:'btn',onclick:()=>downloadText(
       '# File inventory\n\n| File | Size | SHA-256 |\n|---|---|---|\n'+
       rows.map(x=>`| ${x.name} | ${formatBytes(x.size)} | \`${x.sha256.slice(0,16)}…\` |`).join('\n'),
       'file-inventory.md')},'Download Markdown')));
}),
E07:(r,t)=>filesTool(r,t,async({files,out,st})=>{
  const project=textInput('My project'),version=textInput('1.0');
  const prog=progressBar();out.append(prog.wrap);const rows=await hashAll(files,prog);
  const build=()=>({manifestVersion:1,generator:'Finalora E07',project:project.value,version:version.value,
    generatedAt:new Date().toISOString(),fileCount:rows.length,
    totalBytes:rows.reduce((s,x)=>s+x.size,0),files:rows});
  out.append(el('div',{class:'controls'},field('Project name',project),field('Version',version),
    el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(build(),null,2),
      'project-manifest.json','application/json');st.ok('Manifest downloaded. Keep it with the delivery for E10 comparisons.');}},
      'Download manifest JSON')),
    dataTable(['File','Size'],rows.map(x=>[x.name,formatBytes(x.size)])));
}),
E08:(r,t)=>filesTool(r,t,({files,out,st})=>{
  const folder=textInput('delivery'),prog=progressBar();
  out.append(dataTable(['File','Size'],files.map(f=>[f.name,formatBytes(f.size)])),
   el('p',{class:'hint'},'ZIP uses the store method (no compression): the archive is organised and portable, but not smaller than its contents. Total limit 200 MB for browser memory safety.'),
   el('div',{class:'controls'},field('Folder inside ZIP',folder),
   el('button',{class:'btn primary',onclick:async()=>{
     const total=files.reduce((s,f)=>s+f.size,0);
     if(total>200*1024*1024){st.error(`Total ${formatBytes(total)} exceeds the 200 MB local ZIP limit.`);return;}
     const parts=[];for(let i=0;i<files.length;i++){
       parts.push({name:`${folder.value.trim()||'delivery'}/${files[i].name}`,
         data:new Uint8Array(await files[i].arrayBuffer())});prog.set(i+1,files.length);}
     prog.done();downloadBlob(createZipBlob(parts),'finalora-delivery.zip');
     st.ok(`ZIP created with ${files.length} file(s), ${formatBytes(total)}.`);}},'Create & download ZIP')),
   prog.wrap);
}),
E09:(r,t)=>{
  const st=statusBox(),out=el('div',{class:'tool-out'});let entries=[];
  try{entries=JSON.parse(localStorage.getItem('finalora:sources')||'[]');}catch{}
  const asset=textInput(''),origin=textInput(''),licence=textInput(''),attribution=textInput('');
  const list=el('div',{});
  const render=()=>{localStorage.setItem('finalora:sources',JSON.stringify(entries));
    list.replaceChildren(entries.length?dataTable(['Asset','Origin','Licence','Attribution'],
      entries.map(e=>[e.asset,e.origin,e.licence,e.attribution]))
      :el('p',{},'No source records yet.'));};
  render();
  r.append(el('p',{class:'hint'},'Your own records of where assets came from. A register entry is not proof of ownership or licence validity — keep original licence documents too. Stored only in this browser.'),
   el('div',{class:'controls'},field('Asset name',asset),field('Origin / source',origin),
    field('Licence',licence),field('Attribution required',attribution),
    el('button',{class:'btn primary',onclick:()=>{
      if(!asset.value.trim()){st.error('Asset name is required.');return;}
      entries.push({asset:asset.value,origin:origin.value,licence:licence.value,
        attribution:attribution.value,recordedAt:new Date().toISOString()});
      asset.value=origin.value=licence.value=attribution.value='';render();st.ok('Source recorded locally.');}},
      'Add record')),
   list,el('div',{class:'controls'},
    el('button',{class:'btn',onclick:()=>downloadText(JSON.stringify(entries,null,2),'source-register.json','application/json')},'Download JSON'),
    el('button',{class:'btn',onclick:()=>downloadText(toCsv(entries,['asset','origin','licence','attribution','recordedAt']),'source-register.csv','text/csv')},'Download CSV'),
    el('button',{class:'btn ghost',onclick:()=>{entries=[];render();st.warn('Register cleared from this browser.');}},'Clear register')),
   st.box,out);
},
E10:(r,t)=>filesTool(r,t,async({files,out,st})=>{
  if(files.length!==2){out.append(el('p',{class:'status warn'},'Choose exactly two manifest JSON files (older first, newer second).'));return;}
  const parse=async f=>{try{const j=JSON.parse(await f.text());
      const list=j.files||j.assets||[];const map=new Map();
      list.forEach(x=>map.set(x.name,x.sha256||x.hash||''));return map;}
    catch{throw new Error(`"${f.name}" is not valid JSON.`);}};
  const [a,b]=[await parse(files[0]),await parse(files[1])];
  const added=[...b.keys()].filter(k=>!a.has(k)),removed=[...a.keys()].filter(k=>!b.has(k));
  const changed=[...b.keys()].filter(k=>a.has(k)&&a.get(k)!==b.get(k));
  const same=[...b.keys()].filter(k=>a.has(k)&&a.get(k)===b.get(k));
  out.append(resultTable([['Added',added.length],['Removed',removed.length],
      ['Changed (hash differs)',changed.length],['Unchanged',same.length]]),
    dataTable(['Change','File'],[...added.map(f=>['Added',f]),...removed.map(f=>['Removed',f]),
      ...changed.map(f=>['Changed',f])]));
  st.ok('Manifest comparison complete.');
},{accept:'.json,application/json',label:'Choose two manifests'}),
E11:(r,t)=>{
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const defaults=['All deliverables included','Filenames final and versioned','Quality checks passed (Publishing Passport)',
    'Source/licence register complete','Hashes/manifest generated','Client report written','Backup archived'];
  let items=defaults.map(label=>({label,done:false}));
  const list=el('div',{}),custom=textInput('');
  const render=()=>list.replaceChildren(...items.map((item,i)=>{
    const box=el('input',{type:'checkbox',checked:item.done||undefined});
    box.onchange=()=>item.done=box.checked;
    return el('label',{class:'check-row'},box,item.label,
      el('button',{class:'btn small ghost',onclick:e=>{e.preventDefault();items.splice(i,1);render();}},'Remove')); }));
  render();
  r.append(list,el('div',{class:'controls'},field('Add custom item',custom),
    el('button',{class:'btn',onclick:()=>{if(custom.value.trim()){items.push({label:custom.value.trim(),done:false});custom.value='';render();}}},'Add'),
    el('button',{class:'btn primary',onclick:()=>{
      const done=items.filter(i=>i.done).length;
      downloadText(`Delivery Checklist\n${new Date().toISOString()}\n\n`+
        items.map(i=>`[${i.done?'x':' '}] ${i.label}`).join('\n')+`\n\n${done}/${items.length} complete.\n`,
        'delivery-checklist.txt');
      st.ok(`Checklist exported (${done}/${items.length}).`);}},'Export checklist (.txt)')),
   st.box,out);
},
E12:(r,t)=>filesTool(r,t,async({files,out,st})=>{
  const client=textInput(''),project=textInput(''),notes=el('textarea',{rows:3,'aria-label':'Delivery notes'});
  const prog=progressBar();out.append(prog.wrap);const rows=await hashAll(files,prog);
  out.append(el('div',{class:'controls'},field('Client',client),field('Project',project),field('Notes',notes),
   el('button',{class:'btn primary',onclick:()=>{
     const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>Delivery Report — ${escapeHtml(project.value||'Project')}</title>
<style>body{font-family:system-ui,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;color:#1c222b}
table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:14px}
code{font-size:11px;word-break:break-all}h1{font-size:26px}.meta{color:#555}</style></head><body>
<h1>Delivery Report</h1><p class="meta">Project: ${escapeHtml(project.value||'—')} · Client: ${escapeHtml(client.value||'—')}<br>
Generated ${new Date().toLocaleString()} with Finalora (files processed locally)</p>
${notes.value?`<p>${escapeHtml(notes.value)}</p>`:''}
<table><thead><tr><th>File</th><th>Size</th><th>SHA-256</th></tr></thead><tbody>
${rows.map(x=>`<tr><td>${escapeHtml(x.name)}</td><td>${formatBytes(x.size)}</td><td><code>${x.sha256}</code></td></tr>`).join('')}
</tbody></table><p class="meta">${rows.length} file(s), ${formatBytes(rows.reduce((s,x)=>s+x.size,0))} total.
Hashes verify file integrity; they do not prove ownership or authenticity.</p>
<script>/* print to PDF from your browser if needed */<\/script></body></html>`;
     downloadText(html,'client-delivery-report.html','text/html');
     st.ok('Printable HTML report downloaded — open it and print to PDF if you need a PDF.');
   }},'Download delivery report (HTML)')),
   dataTable(['File','Size'],rows.map(x=>[x.name,formatBytes(x.size)])));
}),
};
