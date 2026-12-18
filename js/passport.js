import {el,statusBox,filePicker,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,textInput,formatBytes,sha256Hex} from './ui.js';
import {escapeHtml,toCsv,aspectRatio} from './lib/text.js';
import {createZipBlob} from './lib/zip.js';
import {WORKFLOW_PRESETS,CHECK_DEFS,CHECK_STATES,PRESET_VERSION} from './lib/presets.js';
import {projects,newProject,prefs,storageEstimate} from './store.js';
import {parseSubtitles,analyzeCues} from './lib/captions.js';

const stateBadge=s=>el('span',{class:'badge state-'+s.toLowerCase().replaceAll(' ','-')},s);
async function inspectAsset(file){
  const asset={name:file.name,size:file.size,type:file.type||'unknown',
    addedAt:new Date().toISOString(),sha256:await sha256Hex(file),kind:'file',facts:{}};
  try{
    if(file.type.startsWith('image/')){const bmp=await createImageBitmap(file);
      asset.kind='image';asset.facts={width:bmp.width,height:bmp.height,aspect:aspectRatio(bmp.width,bmp.height)};}
    else if(file.type.startsWith('video/')){
      asset.kind='video';
      const v=document.createElement('video');v.preload='metadata';v.muted=true;
      const url=URL.createObjectURL(file);
      await new Promise((res,rej)=>{v.onloadedmetadata=res;v.onerror=rej;v.src=url;});
      asset.facts={width:v.videoWidth,height:v.videoHeight,durationSec:v.duration,
        aspect:aspectRatio(v.videoWidth,v.videoHeight)};URL.revokeObjectURL(url);}
    else if(file.type.startsWith('audio/')){
      asset.kind='audio';
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const buf=await ctx.decodeAudioData(await file.arrayBuffer());
      let peak=0;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);
        for(let i=0;i<d.length;i+=7){const a=Math.abs(d[i]);if(a>peak)peak=a;}}
      asset.facts={durationSec:buf.duration,sampleRate:buf.sampleRate,channels:buf.numberOfChannels,
        peakDbfs:peak>0?20*Math.log10(peak):null};
      ctx.close();}
    else if(/\.(srt|vtt)$/i.test(file.name)){
      asset.kind='captions';const p=parseSubtitles(await file.text());const a=analyzeCues(p.cues);
      asset.facts={format:p.format,cues:p.cues.length,errors:p.errors.length,overlaps:a.overlaps.length,avgCps:a.avgCps};}
    else if(file.type==='application/pdf'){asset.kind='document';
      asset.facts={note:'Page count via Document Lab D01 (library); not loaded here to keep Passport dependency-free.'};}
  }catch(e){asset.facts={inspectionError:'Browser could not inspect this file: '+e.message};}
  return asset;
}
function runChecks(project){
  const preset=WORKFLOW_PRESETS.find(p=>p.id===project.presetId)||WORKFLOW_PRESETS[0];
  const A=project.assets,checks={};
  const has=k=>A.some(a=>a.kind===k);
  const set=(id,state,detail)=>{checks[id]={state,detail,checkedAt:new Date().toISOString()};};
  for(const id of preset.checks){
    switch(id){
      case 'video-specs':{const v=A.find(a=>a.kind==='video');
        if(!v)set(id,'Not tested','No video asset in project.');
        else if(v.facts.width>=1920)set(id,'Passed',`${v.facts.width}×${v.facts.height} ${v.facts.aspect}`);
        else set(id,'Warning',`${v.facts.width}×${v.facts.height} — below 1920 wide guidance.`);break;}
      case 'thumbnail':{const im=A.find(a=>a.kind==='image');
        if(!im)set(id,'Not tested','No image asset in project.');
        else if(im.facts.width===1280&&im.facts.height===720)set(id,'Passed','1280×720');
        else set(id,'Warning',`${im.facts.width}×${im.facts.height} — guidance is 1280×720 for video thumbnails.`);break;}
      case 'image-size':{const im=A.find(a=>a.kind==='image');
        im?set(id,'Passed',`${im.facts.width}×${im.facts.height} ${im.facts.aspect}`)
          :set(id,'Not tested','No image asset in project.');break;}
      case 'captions':{const c=A.find(a=>a.kind==='captions');
        if(!c)set(id,'Not tested','No subtitle asset in project.');
        else if(c.facts.errors)set(id,'Failed',`${c.facts.errors} structural error(s) — see Caption Studio.`);
        else set(id,'Passed',`${c.facts.cues} cues, valid ${String(c.facts.format).toUpperCase()}.`);break;}
      case 'reading-speed':{const c=A.find(a=>a.kind==='captions');
        if(!c)set(id,'Not tested','No subtitle asset.');
        else set(id,c.facts.avgCps>20?'Warning':'Passed',`Average ${c.facts.avgCps} chars/sec.`);break;}
      case 'overlaps':{const c=A.find(a=>a.kind==='captions');
        if(!c)set(id,'Not tested','No subtitle asset.');
        else set(id,c.facts.overlaps?'Failed':'Passed',`${c.facts.overlaps} overlapping cue pair(s).`);break;}
      case 'audio-peak':{const a=A.find(x=>x.kind==='audio');
        if(!a)set(id,'Not tested','No audio asset in project.');
        else if(a.facts.peakDbfs===null||a.facts.peakDbfs===undefined)set(id,'Unsupported','Peak unavailable.');
        else set(id,a.facts.peakDbfs>-0.1?'Warning':'Passed',`Sample peak ≈ ${a.facts.peakDbfs.toFixed(2)} dBFS (sampled).`);break;}
      case 'audio-silence': case 'loudness-estimate':
        set(id,has('audio')?'Not tested':'Not applicable','Run Audio Lab A05/A11 for this measurement.');break;
      case 'hash':A.length?set(id,'Passed',`SHA-256 recorded for ${A.length} asset(s).`)
        :set(id,'Not tested','No assets yet.');break;
      case 'inventory': case 'manifest':
        A.length?set(id,'Passed',`${A.length} asset(s) inventoried.`):set(id,'Not tested','No assets yet.');break;
      case 'filename':{const bad=A.filter(a=>/\s|final-final|untitled/i.test(a.name));
        A.length?set(id,bad.length?'Warning':'Passed',
          bad.length?`Review names: ${bad.map(a=>a.name).join(', ')}`:'Names look clean.')
        :set(id,'Not tested','No assets yet.');break;}
      case 'sources':project.sources?.length?set(id,'Passed',`${project.sources.length} source record(s).`)
        :set(id,'Warning','No source/licence records yet (Delivery Studio E09).');break;
      case 'checklist':{const items=project.checklist||[];
        items.length&&items.every(i=>i.done)?set(id,'Passed','Checklist complete.')
          :set(id,'Warning',`${items.filter(i=>i.done).length}/${items.length} checklist items done.`);break;}
      case 'report':set(id,'Not tested','Generate the Passport report below to complete this.');break;
      case 'metadata':set(id,'Not tested','Decide and record metadata handling (Image Studio I08/I09).');break;
      case 'pdf-pages':set(id,has('document')?'Not tested':'Not applicable',
        has('document')?'Verify page count in Document Lab D01.':'No PDF asset.');break;
      case 'duplicates':{const seen=new Map();let dup=0;
        A.forEach(a=>{if(seen.has(a.sha256))dup++;seen.set(a.sha256,1);});
        A.length?set(id,dup?'Warning':'Passed',dup?`${dup} exact duplicate(s).`:'No exact duplicates.')
        :set(id,'Not tested','No assets yet.');break;}
      default:set(id,'Not tested','');
    }
  }
  return checks;
}
export async function renderPassport(root,projectId){
  const st=statusBox();
  let list=await projects.list();
  let project=list.find(p=>p.id===projectId)||list[0]||null;
  const wrap=el('div',{class:'passport'});
  const render=async()=>{
    list=await projects.list();
    if(project)project=list.find(p=>p.id===project.id)||project;
    wrap.replaceChildren();
    const nameInput=textInput('',{placeholder:'New project name'});
    const presetSel=selectInput(WORKFLOW_PRESETS.map(p=>[p.id,p.name]));
    wrap.append(el('div',{class:'controls'},
      field('New project name',nameInput),field('Workflow preset',presetSel),
      el('button',{class:'btn primary',onclick:async()=>{
        project=newProject(nameInput.value.trim()||'Untitled project',presetSel.value);
        await projects.save(project);st.ok(`Project "${project.name}" created locally.`);render();}},
        'Create project')));
    if(list.length){
      const sel=selectInput(list.map(p=>[p.id,`${p.name} (${p.assets.length} assets)`]),project?.id);
      sel.addEventListener('change',()=>{project=list.find(p=>p.id===sel.value);render();});
      wrap.append(el('div',{class:'controls'},field('Open project',sel)));
    }
    if(!project){wrap.append(el('p',{},'Create a project to start a Publishing Passport. Projects live only in this browser (IndexedDB) — export a backup to keep them safe.'));return;}
    const preset=WORKFLOW_PRESETS.find(p=>p.id===project.presetId)||WORKFLOW_PRESETS[0];
    const rename=textInput(project.name);
    wrap.append(el('div',{class:'passport-card'},
      el('div',{class:'passport-head'},el('div',{},
        el('p',{class:'eyebrow'},'Publishing Passport'),el('h2',{},project.name),
        el('p',{class:'hint'},`ID ${project.id} · Preset: ${preset.name} · ${PRESET_VERSION}`),
        el('p',{class:'hint'},preset.guidance)),
        el('div',{class:'passport-seal','aria-hidden':'true'},'F')),
      el('div',{class:'controls'},field('Rename project',rename),
        el('button',{class:'btn',onclick:async()=>{project.name=rename.value.trim()||project.name;
          await projects.save(project);st.ok('Renamed.');render();}},'Rename'),
        el('button',{class:'btn ghost',onclick:async()=>{
          if(confirm(`Delete project "${project.name}" from this browser? Exported backups are unaffected.`)){
            await projects.remove(project.id);project=null;st.warn('Project deleted.');render();}}},'Delete project'))));
    wrap.append(filePicker({label:'Add assets to project',multiple:true,limitMB:500,onFiles:async files=>{
      try{const list2=validateFiles(files,{limitMB:500});st.info('Inspecting assets locally…');
        for(const f of list2)project.assets.push(await inspectAsset(f));
        project.history.push({at:new Date().toISOString(),event:`Added ${list2.length} asset(s)`});
        await projects.save(project);st.ok('Assets added and inspected. File contents are not stored — only facts and hashes.');
        render();}catch(e){st.error(e.message);}}}));
    if(project.assets.length){
      wrap.append(el('h3',{},'Asset inventory'),
        dataTable(['Asset','Kind','Size','Key facts','SHA-256',''],
          project.assets.map((a,i)=>[a.name,a.kind,formatBytes(a.size),
            Object.entries(a.facts).map(([k,v])=>`${k}: ${v}`).join(' · ')||'—',
            a.sha256.slice(0,12)+'…',
            ''])),
        el('div',{class:'controls'},project.assets.map((a,i)=>
          el('button',{class:'btn small ghost',onclick:async()=>{project.assets.splice(i,1);
            await projects.save(project);render();}},`Remove ${a.name}`))));
    }
    // checklist
    if(!project.checklist?.length)project.checklist=['Final version confirmed','Filenames final',
      'Source register complete','Backup stored'].map(label=>({label,done:false}));
    wrap.append(el('h3',{},'Publishing checklist'),
      project.checklist.map(item=>{const box=el('input',{type:'checkbox',checked:item.done||undefined});
        box.onchange=async()=>{item.done=box.checked;await projects.save(project);};
        return el('label',{class:'check-row'},box,item.label);}));
    wrap.append(el('div',{class:'controls'},
      el('button',{class:'btn primary',onclick:async()=>{
        project.checks=runChecks(project);
        project.history.push({at:new Date().toISOString(),event:'Ran Publishing Passport checks'});
        await projects.save(project);st.ok('Checks executed against actual project assets.');render();}},
        'Run passport checks')));
    const checkEntries=Object.entries(project.checks||{});
    if(checkEntries.length){
      wrap.append(el('h3',{},'Check results'),
        el('div',{class:'table-wrap'},el('table',{class:'result-table'},
          el('thead',{},el('tr',{},['Check','State','Detail'].map(x=>el('th',{scope:'col'},x)))),
          el('tbody',{},checkEntries.map(([id,c])=>el('tr',{},
            el('td',{},CHECK_DEFS[id]||id),el('td',{},stateBadge(c.state)),el('td',{},c.detail)))))),
        el('p',{class:'hint'},'A Passed state is awarded only after the check actually ran on your assets. The Passport never guarantees copyright compliance, monetisation, authenticity or platform acceptance.'));
    }
    const manifest=()=>({passportVersion:1,generator:'Finalora Publishing Passport',
      project:{id:project.id,name:project.name,preset:preset.name,presetGuidance:PRESET_VERSION,
        createdAt:new Date(project.createdAt).toISOString()},
      exportedAt:new Date().toISOString(),assets:project.assets,checks:project.checks,
      sources:project.sources||[],checklist:project.checklist,history:project.history,
      limitations:'Technical preparation record only. No guarantee of copyright compliance, monetisation approval, authenticity or platform acceptance.'});
    wrap.append(el('h3',{},'Export'),
      el('div',{class:'controls'},
      el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(manifest(),null,2),
        `${project.name}-passport.json`,'application/json');st.ok('Passport JSON downloaded.');}},'Passport JSON'),
      el('button',{class:'btn',onclick:()=>downloadText(
        toCsv(project.assets.map(a=>({name:a.name,kind:a.kind,size_bytes:a.size,type:a.type,sha256:a.sha256})),
          ['name','kind','size_bytes','type','sha256']),`${project.name}-inventory.csv`,'text/csv')},'Inventory CSV'),
      el('button',{class:'btn',onclick:()=>{
        const m=manifest();
        const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Publishing Passport — ${escapeHtml(project.name)}</title>
<style>body{font-family:system-ui;max-width:820px;margin:40px auto;padding:0 20px;color:#1c222b}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:14px}code{font-size:11px;word-break:break-all}</style></head><body>
<h1>Publishing Passport</h1><p>${escapeHtml(project.name)} · ${escapeHtml(preset.name)} · ${escapeHtml(PRESET_VERSION)}<br>Exported ${escapeHtml(m.exportedAt)}</p>
<h2>Assets</h2><table><tr><th>Asset</th><th>Kind</th><th>Size</th><th>SHA-256</th></tr>
${project.assets.map(a=>`<tr><td>${escapeHtml(a.name)}</td><td>${escapeHtml(a.kind)}</td><td>${formatBytes(a.size)}</td><td><code>${a.sha256}</code></td></tr>`).join('')}</table>
<h2>Checks</h2><table><tr><th>Check</th><th>State</th><th>Detail</th></tr>
${checkEntries.map(([id,c])=>`<tr><td>${escapeHtml(CHECK_DEFS[id]||id)}</td><td>${escapeHtml(c.state)}</td><td>${escapeHtml(c.detail)}</td></tr>`).join('')}</table>
<p>${escapeHtml(m.limitations)} Print this page to PDF for a PDF report.</p></body></html>`;
        downloadText(html,`${project.name}-passport.html`,'text/html');
        st.ok('Printable Passport report downloaded (print to PDF if needed).');}},'Printable report (HTML → PDF)'),
      el('button',{class:'btn',onclick:()=>{
        const enc=new TextEncoder();
        downloadBlob(createZipBlob([
          {name:'passport.json',data:enc.encode(JSON.stringify(manifest(),null,2))},
          {name:'inventory.csv',data:enc.encode(toCsv(project.assets.map(a=>({name:a.name,kind:a.kind,size_bytes:a.size,sha256:a.sha256})),['name','kind','size_bytes','sha256']))},
          {name:'README.txt',data:enc.encode('Finalora Publishing Passport package.\nAsset files themselves are not included — add your masters before delivery.\n'+manifest().limitations+'\n')}
        ]),`${project.name}-passport-package.zip`);
        st.ok('Passport ZIP package downloaded (records only — add your asset files for delivery).');}},
        'Passport ZIP package')));
    if(project.history?.length)wrap.append(el('h3',{},'History'),
      el('ul',{},project.history.slice(-10).map(hx=>el('li',{},`${new Date(hx.at).toLocaleString()} — ${hx.event}`))));
  };
  root.append(wrap,st.box);
  await render();
}
export async function renderProjects(root){
  const st=statusBox();const wrap=el('div',{});
  const render=async()=>{
    const list=await projects.list();const est=await storageEstimate();
    wrap.replaceChildren(
      est?el('p',{class:'hint'},`Browser storage used: ${formatBytes(est.usage)} of about ${formatBytes(est.quota)} available. Clearing browsing data can delete projects — export backups.`):null,
      list.length?dataTable(['Project','Preset','Assets','Updated',''],
        list.map(p=>[p.name,(WORKFLOW_PRESETS.find(x=>x.id===p.presetId)||{}).name||p.presetId,
          p.assets.length,new Date(p.updatedAt).toLocaleString(),'']))
        :el('p',{},'No projects yet. Create one in the Publishing Passport or Workspace.'),
      el('div',{class:'controls'},list.map(p=>el('a',{class:'btn small',href:'#/passport'},`Open ${p.name}`))),
      el('div',{class:'controls'},
        el('button',{class:'btn primary',onclick:async()=>{
          downloadText(JSON.stringify({backupVersion:1,exportedAt:new Date().toISOString(),
            projects:await projects.list()},null,2),'finalora-projects-backup.json','application/json');
          st.ok('Backup downloaded.');}},'Export all projects (backup JSON)'),
        filePicker({label:'Import backup',accept:'.json,application/json',limitMB:10,onFiles:async files=>{
          try{const [f]=validateFiles(files,{limitMB:10});
            const data=JSON.parse(await f.text());
            const incoming=data.projects||(Array.isArray(data)?data:null);
            if(!incoming)throw new Error('Not a Finalora projects backup (no projects array).');
            let n=0;for(const p of incoming){if(p&&p.id&&p.name){await projects.save(p);n++;}}
            st.ok(`Imported ${n} project(s).`);render();
          }catch(e){st.error('Import failed: '+e.message);}}})));
  };
  root.append(wrap,st.box);await render();
}
