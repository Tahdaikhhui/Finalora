import {el,filePicker,statusBox,validateFiles,resultTable,dataTable,downloadBlob,downloadText,field,numInput,selectInput,baseName,formatBytes} from '../ui.js';
import {formatDuration} from '../lib/text.js';
import {analyzeChannels,clippingStats,silenceRegions,normalizeGain,applyGain,fadeChannels,trimChannels,encodeWav,waveformPeaks,dbfs} from '../lib/audio-math.js';

async function decode(file){
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  try{const buf=await ctx.decodeAudioData(await file.arrayBuffer());
    const channels=[];for(let i=0;i<buf.numberOfChannels;i++)channels.push(buf.getChannelData(i));
    return {channels,sampleRate:buf.sampleRate,duration:buf.duration};
  }catch{throw new Error(`Browser could not decode "${file.name}". Try WAV, MP3, OGG or M4A — codec support varies (FLAC is not universal).`);}
  finally{ctx.close();}
}
function audioTool(root,tool,build){
  const st=statusBox(),out=el('div',{class:'tool-out'});
  root.append(filePicker({label:'Choose an audio file',accept:'audio/*',limitMB:tool.limitMB,onFiles:async files=>{
    try{const [file]=validateFiles(files,{limitMB:tool.limitMB});st.info('Decoding locally…');
      const audio=await decode(file);out.replaceChildren();
      st.ok(`${file.name} decoded locally (${formatDuration(audio.duration)}). Nothing was uploaded.`);
      build({file,audio,out,st,analysis:analyzeChannels(audio.channels,audio.sampleRate)});
    }catch(e){st.error(e.message);}
  }}),st.box,out,el('button',{class:'btn ghost',onclick:()=>{out.replaceChildren();st.clear();}},'Reset'));
}
function waveformCanvas(channels,w=900,h=220){
  const c=document.createElement('canvas');c.width=w;c.height=h;c.className='media-preview';
  const x=c.getContext('2d');x.fillStyle='#14181d';x.fillRect(0,0,w,h);
  const colors=['#4fc3a1','#e0a458'];
  channels.slice(0,2).forEach((ch,ci)=>{
    const peaks=waveformPeaks(ch,w),bandH=h/Math.min(2,channels.length),mid=bandH*ci+bandH/2;
    x.strokeStyle=colors[ci];x.beginPath();
    peaks.forEach(([mn,mx],i)=>{x.moveTo(i,mid-mx*bandH*0.48);x.lineTo(i,mid-mn*bandH*0.48);});
    x.stroke();});
  return c;
}
const fmtDb=v=>isFinite(v)?v.toFixed(2)+' dBFS':'−∞ dBFS (silence)';
const wavDownload=(channels,sr,name)=>downloadBlob(new Blob([encodeWav(channels,sr)],{type:'audio/wav'}),name);
export const audioTools={
A01:(r,t)=>audioTool(r,t,({file,audio,out})=>out.append(resultTable([
  ['File',file.name],['Type',file.type||'unknown'],['Size',formatBytes(file.size)],
  ['Duration',formatDuration(audio.duration)+` (${audio.duration.toFixed(2)} s)`],
  ['Sample rate',audio.sampleRate+' Hz'],['Channels',audio.channels.length],
  ['Samples per channel',audio.channels[0].length.toLocaleString()],
  ['Note','Decoded stream facts. Original codec/bitrate tags are not exposed by decodeAudioData and are not guessed.']]))),
A02:(r,t)=>audioTool(r,t,({file,audio,out,st})=>{
  const c=waveformCanvas(audio.channels);
  out.append(c,el('button',{class:'btn',onclick:()=>c.toBlob(b=>{downloadBlob(b,`${baseName(file.name)}-waveform.png`);st.ok('Waveform PNG downloaded.');})},'Download waveform PNG'));
}),
A03:(r,t)=>audioTool(r,t,({audio,analysis,out})=>out.append(waveformCanvas(audio.channels),
  dataTable(['Channel','Peak (linear)','Peak dBFS','RMS dBFS'],
    analysis.perChannel.map((p,i)=>[i+1,p.peak.toFixed(4),fmtDb(p.peakDb),fmtDb(p.rmsDb)])))),
A04:(r,t)=>audioTool(r,t,({audio,out})=>{
  const s=clippingStats(audio.channels,0.999),near=clippingStats(audio.channels,0.99);
  out.append(resultTable([['Method','Count decoded samples with |sample| ≥ 0.999 (near full scale). This detects likely clipping in the decoded signal; it cannot prove where clipping occurred.'],
    ['Samples ≥ 0.999',`${s.count.toLocaleString()} (${s.percent.toFixed(4)}%)`],
    ['Longest run at full scale',s.longestRun+' samples'],
    ['Samples ≥ 0.99',`${near.count.toLocaleString()} (${near.percent.toFixed(4)}%)`],
    ['Verdict',s.count===0?'No full-scale samples found':s.count<10?'Warning — isolated full-scale samples':'Failed — sustained clipping likely']]));
}),
A05:(r,t)=>audioTool(r,t,({audio,out})=>{
  const thr=numInput(-45,{min:-90,max:-6}),min=numInput(0.3,{min:0.05,step:0.05}),res=el('div',{});
  const run=()=>{const regions=silenceRegions(audio.channels,audio.sampleRate,
      {thresholdDb:Number(thr.value),minSeconds:Number(min.value)});
    res.replaceChildren(regions.length
      ?dataTable(['Start','End','Length'],regions.map(g=>[formatDuration(g.start),formatDuration(g.end),(g.end-g.start).toFixed(2)+' s']))
      :el('p',{},'No silence regions at this threshold.'));};
  out.append(el('div',{class:'controls'},field('Threshold (dBFS)',thr),field('Minimum length (s)',min),
    el('button',{class:'btn primary',onclick:run},'Detect silence')),res);run();
}),
A06:(r,t)=>audioTool(r,t,({audio,analysis,out})=>{
  const rows=analysis.perChannel.map((p,i)=>[i===0?'Left / mono':'Right',fmtDb(p.peakDb),fmtDb(p.rmsDb)]);
  out.append(dataTable(['Channel','Peak','RMS'],rows),resultTable([
    ['Layout',audio.channels.length===1?'Mono':audio.channels.length===2?'Stereo':audio.channels.length+' channels'],
    ['L/R correlation',analysis.correlation===null?'Not applicable (mono)':analysis.correlation.toFixed(3)+' (1 = identical, 0 = unrelated, −1 = phase-inverted)'],
    ['Balance (RMS L−R)',audio.channels.length>=2?(analysis.perChannel[0].rmsDb-analysis.perChannel[1].rmsDb).toFixed(2)+' dB':'Not applicable']]));
}),
A07:(r,t)=>audioTool(r,t,({file,audio,analysis,out,st})=>{
  const target=numInput(-1,{min:-24,max:0,step:0.5});
  out.append(resultTable([['Current peak',fmtDb(analysis.peakDb)]]),
   el('div',{class:'controls'},field('Target peak (dBFS)',target),
   el('button',{class:'btn primary',onclick:()=>{
     const gain=normalizeGain(analysis.peak,Number(target.value));
     wavDownload(applyGain(audio.channels,gain),audio.sampleRate,`${baseName(file.name)}-normalized.wav`);
     st.ok(`Peak-normalized (gain ×${gain.toFixed(3)}) and exported as WAV. Peak normalization does not change dynamics or perceived loudness balance.`);}},'Normalize & download WAV')));
}),
A08:(r,t)=>audioTool(r,t,({file,audio,out,st})=>{
  const start=numInput(0,{min:0,step:0.1}),end=numInput(audio.duration.toFixed(1),{min:0,step:0.1});
  out.append(waveformCanvas(audio.channels),
   el('div',{class:'controls'},field('Start (s)',start),field('End (s)',end),
   el('button',{class:'btn primary',onclick:()=>{
     const s=Number(start.value),e=Number(end.value);
     if(!(e>s)||e>audio.duration+0.1){st.error('End must be after start and within the duration.');return;}
     wavDownload(trimChannels(audio.channels,audio.sampleRate,s,e),audio.sampleRate,`${baseName(file.name)}-${s}s-${e}s.wav`);
     st.ok('Segment exported as WAV.');}},'Trim & download WAV')));
}),
A09:(r,t)=>audioTool(r,t,({file,audio,out,st})=>{
  const fi=numInput(1,{min:0,step:0.1}),fo=numInput(1,{min:0,step:0.1});
  const curve=selectInput([['linear','Linear'],['equal-power','Equal-power (sine)']]);
  out.append(el('div',{class:'controls'},field('Fade-in (s)',fi),field('Fade-out (s)',fo),field('Curve',curve),
   el('button',{class:'btn primary',onclick:()=>{
     wavDownload(fadeChannels(audio.channels,audio.sampleRate,{fadeIn:Number(fi.value),fadeOut:Number(fo.value),curve:curve.value}),
       audio.sampleRate,`${baseName(file.name)}-faded.wav`);
     st.ok('Fades applied; WAV downloaded.');}},'Apply fades & download WAV')));
}),
A10:(r,t)=>audioTool(r,t,({file,audio,out,st})=>{
  out.append(el('p',{},'Finalora exports decoded audio as 16-bit PCM WAV — a genuine, lossless-from-decoded conversion. MP3/AAC encoding is not available in standard browser APIs without heavy encoders, so it is not offered or faked.'),
   el('button',{class:'btn primary',onclick:()=>{wavDownload(audio.channels,audio.sampleRate,`${baseName(file.name)}.wav`);
     st.ok('WAV exported.');}},'Convert to WAV & download'),
   resultTable([['Source',file.name],['Decoded',`${audio.sampleRate} Hz · ${audio.channels.length} channel(s) · ${formatDuration(audio.duration)}`]]));
}),
A11:(r,t)=>audioTool(r,t,({analysis,out})=>out.append(resultTable([
  ['Sample peak',fmtDb(analysis.peakDb)],
  ['RMS level (per channel)',analysis.perChannel.map(p=>fmtDb(p.rmsDb)).join(' / ')],
  ['Integrated loudness ESTIMATE',isFinite(analysis.loudnessEstimateDb)?analysis.loudnessEstimateDb.toFixed(1)+' LUFS (estimate)':'−∞'],
  ['Method & honesty','RMS-based estimate with a −0.691 offset. This is NOT a validated ITU-R BS.1770 LUFS measurement (no K-weighting or gating) and must not be used as broadcast-compliance evidence. Use a validated meter for delivery specs.'],
  ['Headroom to 0 dBFS',isFinite(analysis.peakDb)?Math.abs(analysis.peakDb).toFixed(2)+' dB':'—']]))),
A12:(r,t)=>audioTool(r,t,({file,audio,analysis,out,st})=>{
  const clip=clippingStats(audio.channels,0.999);
  const report={tool:'Finalora A12 Audio Quality Report',generatedAt:new Date().toISOString(),
    file:{name:file.name,type:file.type,sizeBytes:file.size},durationSec:audio.duration,
    sampleRate:audio.sampleRate,channels:audio.channels.length,
    peakDbfs:analysis.peakDb,rmsDbfs:analysis.perChannel.map(p=>p.rmsDb),
    clippingSamples:clip.count,loudnessEstimateLufs:analysis.loudnessEstimateDb,
    limitations:'Loudness is an RMS-based estimate, not validated BS.1770 LUFS. Codec tags not exposed by browser decoding.'};
  out.append(waveformCanvas(audio.channels),resultTable([['Peak',fmtDb(analysis.peakDb)],
    ['Clipping samples',clip.count],['Loudness estimate',report.loudnessEstimateLufs.toFixed(1)+' LUFS (estimate)']]),
   el('button',{class:'btn primary',onclick:()=>{downloadText(JSON.stringify(report,null,2),`${baseName(file.name)}-audio-report.json`,'application/json');st.ok('JSON report downloaded.');}},'Download JSON report'));
}),
};
