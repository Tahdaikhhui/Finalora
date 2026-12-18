import {el,filePicker,statusBox,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,baseName,formatBytes} from '../ui.js';
import {formatDuration,aspectRatio} from '../lib/text.js';
import {VIDEO_PRESETS,comparePreset,estimateSizeBytes,bitrateMbps} from '../lib/image-math.js';
import {PRESET_VERSION} from '../lib/presets.js';

function loadVideo(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file),v=document.createElement('video');
    v.preload='metadata';v.muted=true;v.playsInline=true;v.controls=true;v.className='media-preview';
    v.onloadedmetadata=()=>resolve({video:v,url});
    v.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('This browser could not decode that video. Try MP4 (H.264) or WebM — codec support varies by browser.'));};
    v.src=url;
  });
}
const meta=(file,v)=>[['File',file.name],['Container / type',file.type||'unknown (browser did not report)'],
 ['File size',formatBytes(file.size)],['Duration',formatDuration(v.duration)+` (${v.duration.toFixed(2)} s)`],
 ['Resolution',`${v.videoWidth} × ${v.videoHeight}`],['Aspect ratio',aspectRatio(v.videoWidth,v.videoHeight)],
 ['Orientation',v.videoWidth>v.videoHeight?'Landscape':v.videoWidth<v.videoHeight?'Portrait':'Square'],
 ['Average bitrate (size÷duration)',bitrateMbps(file.size,v.duration).toFixed(2)+' Mbps'],
 ['Codec / frame rate','Not exposed by standard browser APIs — not guessed. Use a desktop probe (e.g. ffprobe) for codec-level detail.']];
function seek(v,t){return new Promise(res=>{const h=()=>{v.removeEventListener('seeked',h);res();};
  v.addEventListener('seeked',h);v.currentTime=Math.min(Math.max(0,t),Math.max(0,v.duration-0.05));});}
function frameCanvas(v,w=v.videoWidth,h=v.videoHeight){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  c.getContext('2d').drawImage(v,0,0,w,h);return c;
}
const canvasBlob=(c,type='image/png',q)=>new Promise(r=>c.toBlob(r,type,q));

// Generic single-video tool scaffold
function videoTool(root,tool,build){
  const st=statusBox(),out=el('div',{class:'tool-out'});let cleanup=null;
  const picker=filePicker({label:'Choose a video',accept:'video/*',limitMB:tool.limitMB,onFiles:async files=>{
    try{const [file]=validateFiles(files,{limitMB:tool.limitMB});st.info('Reading video locally…');
      const {video,url}=await loadVideo(file);
      if(cleanup)cleanup();cleanup=()=>URL.revokeObjectURL(url);
      out.replaceChildren(video);st.ok(`${file.name} loaded locally. Nothing was uploaded.`);
      build({file,video,out,st});
    }catch(e){st.error(e.message);}
  }});
  root.append(picker,st.box,out,
    el('button',{class:'btn ghost',onclick:()=>{out.replaceChildren();st.clear();if(cleanup)cleanup();}},'Reset'));
}
export const videoTools={
V01:(r,t)=>videoTool(r,t,({file,video,out})=>out.append(resultTable(meta(file,video)))),
V02:(r,t)=>videoTool(r,t,({video,out})=>out.append(
  el('p',{},`Your video: ${video.videoWidth} × ${video.videoHeight} (${aspectRatio(video.videoWidth,video.videoHeight)})`),
  dataTable(['Preset','Size','Verdict'],VIDEO_PRESETS.map(p=>{const c=comparePreset(video.videoWidth,video.videoHeight,p);
    return [c.name,`${c.w} × ${c.h}`,c.verdict];})))),
V03:(r,t)=>videoTool(r,t,({video,out})=>{
  const ratios=[['16:9',16/9],['9:16',9/16],['1:1',1],['4:5',4/5],['4:3',4/3],['21:9',21/9],['2.39:1',2.39]];
  const actual=video.videoWidth/video.videoHeight;
  const closest=ratios.reduce((a,b)=>Math.abs(b[1]-actual)<Math.abs(a[1]-actual)?b:a);
  out.append(resultTable([['Dimensions',`${video.videoWidth} × ${video.videoHeight}`],
    ['Exact ratio',aspectRatio(video.videoWidth,video.videoHeight)],['Decimal',actual.toFixed(4)+':1'],
    ['Closest common ratio',closest[0]],
    ['Height at 1920 wide',Math.round(1920/actual)+' px'],['Width at 1080 high',Math.round(1080*actual)+' px']]));
}),
V04:(r,t)=>videoTool(r,t,({file,video,out})=>{
  const checks=[
    ['Landscape 16:9 (long-form guidance)',Math.abs(video.videoWidth/video.videoHeight-16/9)<0.02?'Passed':'Warning'],
    ['At least 1920×1080',video.videoWidth>=1920&&video.videoHeight>=1080?'Passed':'Warning'],
    ['Vertical 9:16 (short-form guidance)',Math.abs(video.videoWidth/video.videoHeight-9/16)<0.02?'Passed':'Not applicable'],
    ['Duration readable',isFinite(video.duration)?'Passed':'Failed'],
    ['File size under 2 GB',file.size<2e9?'Passed':'Warning']];
  out.append(el('p',{class:'hint'},`Checked against ${PRESET_VERSION}. This is preparation guidance, not a platform policy or acceptance guarantee.`),
    dataTable(['Check','State'],checks));
}),
V05:(r,t)=>videoTool(r,t,({file,video,out,st})=>{
  const time=numInput(0,{min:0,step:0.1}),fmt=selectInput([['image/png','PNG'],['image/jpeg','JPEG']]);
  const preview=el('div',{});
  out.append(el('div',{class:'controls'},field('Timestamp (seconds)',time),field('Format',fmt),
    el('button',{class:'btn primary',onclick:async()=>{await seek(video,Number(time.value));
      const c=frameCanvas(video);c.className='media-preview';preview.replaceChildren(c);
      const blob=await canvasBlob(c,fmt.value,0.92);
      downloadBlob(blob,`${baseName(file.name)}-frame-${time.value}s.${fmt.value==='image/png'?'png':'jpg'}`);
      st.ok('Frame extracted and downloaded.');}},'Extract & download frame')),preview);
}),
V06:(r,t)=>videoTool(r,t,({file,video,out,st})=>{
  const time=numInput(0,{min:0,step:0.1}),title=el('input',{type:'text',placeholder:'Optional title text'});
  const preview=el('div',{});
  const render=async()=>{await seek(video,Number(time.value));
    const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d');
    const scale=Math.max(1280/video.videoWidth,720/video.videoHeight);
    const w=video.videoWidth*scale,h=video.videoHeight*scale;
    x.drawImage(video,(1280-w)/2,(720-h)/2,w,h);
    if(title.value.trim()){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,560,1280,160);
      x.fillStyle='#fff';x.font='bold 64px system-ui';x.textAlign='center';
      x.fillText(title.value.trim(),640,660,1200);}
    c.className='media-preview';preview.replaceChildren(c);return c;};
  out.append(el('div',{class:'controls'},field('Timestamp (seconds)',time),field('Title text (optional)',title),
    el('button',{class:'btn',onclick:render},'Preview thumbnail'),
    el('button',{class:'btn primary',onclick:async()=>{const c=await render();
      downloadBlob(await canvasBlob(c,'image/jpeg',0.9),`${baseName(file.name)}-thumbnail-1280x720.jpg`);
      st.ok('Thumbnail exported at 1280×720.');}},'Export 1280×720 JPEG')),preview);
}),
V07:(r,t)=>videoTool(r,t,({file,video,out,st})=>{
  const count=numInput(12,{min:2,max:60}),cols=numInput(4,{min:1,max:8});const preview=el('div',{});
  out.append(el('div',{class:'controls'},field('Frames',count),field('Columns',cols),
    el('button',{class:'btn primary',onclick:async()=>{
      const n=Math.min(60,Math.max(2,Number(count.value))),cl=Math.min(8,Math.max(1,Number(cols.value)));
      const tw=320,th=Math.round(320*video.videoHeight/video.videoWidth),rows=Math.ceil(n/cl);
      const c=document.createElement('canvas');c.width=cl*tw;c.height=rows*(th+22);
      const x=c.getContext('2d');x.fillStyle='#111';x.fillRect(0,0,c.width,c.height);
      x.fillStyle='#fff';x.font='14px system-ui';
      for(let i=0;i<n;i++){const ts=video.duration*(i+0.5)/n;await seek(video,ts);
        const dx=(i%cl)*tw,dy=Math.floor(i/cl)*(th+22);
        x.drawImage(video,dx,dy,tw,th);x.fillText(formatDuration(ts),dx+6,dy+th+16);
        st.info(`Sampling frame ${i+1} of ${n}…`);}
      c.className='media-preview';preview.replaceChildren(c);
      downloadBlob(await canvasBlob(c,'image/jpeg',0.88),`${baseName(file.name)}-contact-sheet.jpg`);
      st.ok('Contact sheet downloaded.');}},'Generate & download')),preview);
}),
V08:(r,t)=>videoTool(r,t,({video,out})=>{
  const preset=selectInput([['shorts','Vertical short-form UI (approx.)'],['landscape','Landscape player UI (approx.)'],['broadcast','Broadcast title-safe 90% / action-safe 93%']]);
  const stage=el('div',{class:'safe-stage'});video.remove();
  const overlay=el('div',{class:'safe-overlay','aria-hidden':'true'});
  stage.append(video,overlay);
  const draw=()=>{overlay.replaceChildren();
    const zones=preset.value==='shorts'
      ?[['Top UI',0,0,100,12],['Bottom caption / actions',0,78,100,22],['Right action rail',86,45,14,35]]
      :preset.value==='landscape'
      ?[['Top title bar',0,0,100,10],['Bottom controls',0,88,100,12]]
      :[['Action-safe 93%',3.5,3.5,93,93],['Title-safe 90%',5,5,90,90]];
    for(const [label,x,y,w,h] of zones)
      overlay.append(el('div',{class:'safe-zone',style:`left:${x}%;top:${y}%;width:${w}%;height:${h}%`},el('span',{},label)));
  };
  preset.addEventListener('change',draw);draw();
  out.append(el('p',{class:'hint'},'Guides are approximations for composition checking; platform interfaces change and vary by device.'),
    el('div',{class:'controls'},field('Overlay preset',preset)),stage);
}),
V09:(r,t)=>videoTool(r,t,({file,video,out})=>{
  const mbps=bitrateMbps(file.size,video.duration);
  out.append(resultTable([['File size',formatBytes(file.size)],['Duration',video.duration.toFixed(2)+' s'],
    ['Average total bitrate',mbps.toFixed(2)+' Mbps'],
    ['Formula','bitrate = file bytes × 8 ÷ duration seconds'],
    ['Note','This is the whole-file average (video + audio + container), not a per-stream measurement.']]));
}),
V10:(r,t)=>videoTool(r,t,({file,video,out,st})=>{
  if(!('MediaRecorder' in window)||!video.captureStream){
    out.append(el('p',{class:'status warn'},'Unsupported in this browser: segment export needs MediaRecorder + captureStream. Your video was not modified. Try a recent Chrome/Edge/Firefox, or use a desktop editor for frame-accurate trimming.'));
    return;}
  const start=numInput(0,{min:0,step:0.1}),end=numInput(Math.min(10,video.duration).toFixed(1),{min:0,step:0.1});
  let recorder=null,cancelled=false;
  out.append(el('p',{class:'hint'},'Exports by re-recording playback in real time to WebM. It is not frame-accurate and re-encodes; long segments take as long as they play.'),
   el('div',{class:'controls'},field('Start (s)',start),field('End (s)',end),
    el('button',{class:'btn primary',onclick:async()=>{
      const s=Number(start.value),e=Number(end.value);
      if(!(e>s)||e>video.duration+0.1){st.error('End must be after start and within the video duration.');return;}
      cancelled=false;await seek(video,s);
      const chunks=[];recorder=new MediaRecorder(video.captureStream(),{mimeType:MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'});
      recorder.ondataavailable=ev=>chunks.push(ev.data);
      recorder.onstop=()=>{video.pause();
        if(cancelled){st.warn('Export cancelled. Nothing was saved.');return;}
        downloadBlob(new Blob(chunks,{type:'video/webm'}),`${baseName(file.name)}-${s}s-${e}s.webm`);
        st.ok('Segment exported as WebM.');};
      recorder.start(250);await video.play();st.info(`Recording segment… ${(e-s).toFixed(1)} s in real time.`);
      const tick=setInterval(()=>{if(video.currentTime>=e||cancelled){clearInterval(tick);
        if(recorder.state!=='inactive')recorder.stop();}},100);
    }},'Export segment (WebM)'),
    el('button',{class:'btn ghost',onclick:()=>{cancelled=true;if(recorder&&recorder.state!=='inactive')recorder.stop();}},'Cancel')));
}),
V11:(r,t)=>{ // no file required
  const st=statusBox(),out=el('div',{class:'tool-out'});
  const dur=numInput(600,{min:1}),v=numInput(16,{min:0.1,step:0.1}),a=numInput(192,{min:0});
  const calc=()=>{const bytes=estimateSizeBytes(Number(dur.value),Number(v.value),Number(a.value));
    out.replaceChildren(resultTable([['Estimated size',formatBytes(bytes)],
      ['Formula','size ≈ duration × (video Mbps×10⁶ + audio kbps×10³) ÷ 8'],
      ['Note','Estimate only — actual encoders vary with content and settings.']]));};
  [dur,v,a].forEach(i=>i.addEventListener('input',calc));calc();
  r.append(el('div',{class:'controls'},field('Duration (seconds)',dur),field('Video bitrate (Mbps)',v),
    field('Audio bitrate (kbps)',a)),st.box,out);
},
V12:(r,t)=>videoTool(r,t,({file,video,out,st})=>{
  const report={tool:'Finalora V12 Video Technical Report',generatedAt:new Date().toISOString(),
    file:{name:file.name,type:file.type,sizeBytes:file.size},durationSec:video.duration,
    width:video.videoWidth,height:video.videoHeight,aspect:aspectRatio(video.videoWidth,video.videoHeight),
    averageBitrateMbps:Number(bitrateMbps(file.size,video.duration).toFixed(3)),
    limitations:'Codec, frame rate and per-stream data are not exposed by standard browser APIs and are not guessed.',
    presetGuidance:PRESET_VERSION};
  out.append(resultTable(meta(file,video)),
    el('div',{class:'controls'},
      el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),`${baseName(file.name)}-video-report.json`,'application/json');st.ok('JSON report downloaded.');}},'Download JSON report')));
}),
};
