// Video Studio analysis, lazy group (Round 30): V09 bitrate, V10 segment plan, V11 size estimate.
// Moved verbatim from analysis-video.js so tools/video.js can
// dynamically import only the group a tool needs, on file pick or
// tool open (V11), instead of shipping every verdict/export builder
// with the studio. Measured facts only, Node-testable.
import {finite,round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
const cleanLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();

// ---- V10 segment export plan -------------------------------------------------
// Real-time re-record; size is a labelled average-bitrate estimate.
// Round 31 pass 30: derived effective end/length (an end past the
// source no longer inflates the share), cap utilisation, remaining
// source, whole-byte source size (negative/fractional caller bytes
// never trusted), non-positive cap flagged instead of silently
// blocking/allowing, passed-reason, single-line format/file name.
// Round 41 pass 40: absurd duration/cap/size (1e12s previously
// Ready) and fractional bytes are inconsistent; stamp single-line.
// Round 47 pass 46 (V10): non-number times/cap/bytes (string and
// boolean facts previously Ready), a source under 1,000 bytes/sec
// (1 byte over 100 s), a control-char/non-string format and caller
// length/estimate totals that disagree with the derived plan
// downgrade; byte-rate/minute facts are derived.
// Round 59 pass 58 (V10): caller cap-utilisation/remaining/share/
// rate/estimate copies and ready/truncated flags that disagree, a
// sub-millisecond segment, an over-1-Gbps source rate and a bidi/
// forged format downgrade (previously Ready); forged name/stamp
// labels stripped in exports, caller mismatch derived.
// Round 75 pass 70 (V10): a sub-millisecond segment and an
// over-1-Gbps source rate warn in the plan itself (ready was
// true), caller verdict/reasons/warnings/flag copies that
// disagree downgrade (previously Ready), ready follows the
// verdict, and forged/bidi/control format/name/stamp drop
// whole (SECRET previously exported).
export function segmentExportPlan({durationSec,startSec,endSec,
    sourceBytes=null,maxSegmentSec=600}={}){
  const dur=finite(durationSec,'durationSec'),start=finite(startSec,'startSec'),
    end=finite(endSec,'endSec'),cap=finite(maxSegmentSec,'maxSegmentSec');
  const warnings=[];
  if(dur<=0)warnings.push('Source duration is unknown or zero.');
  if(cap<=0)warnings.push('Segment cap must be more than 0 seconds.');
  if(start<0)warnings.push('Start is before 0.');
  if(end<=start)warnings.push('End must be after start.');
  if(dur>0&&start>=dur)warnings.push('Start is at or past the source duration — nothing would be recorded.');
  if(dur>0&&end>dur)warnings.push(`End (${end}s) is past the source duration (${round(dur,2)}s); export stops at the real end.`);
  const length=Math.max(0,end-start);
  if(cap>0&&length>cap)warnings.push(`Segment is ${round(length,1)}s — over the ${cap}s cap (real-time re-record held in memory). Split it into parts.`);
  const rawBytes=numOrNull(sourceBytes);
  const bytes=rawBytes!==null&&rawBytes>0?Math.floor(rawBytes):null;
  const absurdFacts=dur>604800||cap>604800||start>604800||end>604800
    ||[durationSec,startSec,endSec,maxSegmentSec]
      .some(v=>typeof v!=='number')
    ||(sourceBytes!==null&&typeof sourceBytes!=='number')
    ||(bytes!==null&&dur>0&&bytes/dur<1000)
    ||(bytes!==null&&bytes>1099511627776)
    ||(rawBytes!==null&&rawBytes!==bytes&&bytes!==null);
  if(absurdFacts)warnings.push('Some supplied facts were fractional or implausible (duration, cap, segment times or source size); the plan above uses whole in-range values.');
  if(rawBytes!==null&&bytes===null)
    warnings.push('Source size was not a positive byte count, so no size estimate is derived.');
  if(length>0&&length<0.001)
    warnings.push('The segment is under a millisecond long \u2014 no real-time re-record can capture it as set.');
  if(bytes!==null&&dur>0&&bytes/dur>125000000)
    warnings.push('The source byte rate is over 1 Gbps, implausible for a video file; the size estimate is not trusted.');
  const effEnd=dur>0?Math.min(end,dur):end;
  const effLength=Math.max(0,effEnd-Math.max(0,start));
  const estimated=bytes!==null&&dur>0&&effLength>0
    ?Math.round(bytes*effLength/dur):null;
  return {startSec:start,endSec:end,lengthSec:round(length,3),
    effectiveEndSec:round(effEnd,3),effectiveLengthSec:round(effLength,3),
    truncatedBySource:dur>0&&end>dur,
    pctOfSource:dur>0?round(effLength/dur*100,1):null,
    startPctOfSource:dur>0?round(Math.max(0,start)/dur*100,1):null,
    remainingAfterSec:dur>0?round(Math.max(0,dur-effEnd),3):null,
    capUtilisationPct:cap>0?round(length/cap*100,1):null,
    realtimeExportSec:round(effLength,1),
    sourceBytes:bytes,sourceMiB:bytes===null?null:round(bytes/1048576,3),
    sourceBytesPerSec:bytes!==null&&dur>0?Math.round(bytes/dur):null,
    sourceKbps:bytes!==null&&dur>0?round(bytes*8/dur/1000,1):null,
    lengthMinutes:round(length/60,3),
    effectiveLengthMinutes:round(effLength/60,3),
    capRemainingSec:cap>0?round(cap-length,3):null,
    estimatedKbps:estimated!==null&&effLength>0
      ?round(estimated*8/effLength/1000,1):null,
    inconsistentFacts:absurdFacts,estimatedBytes:estimated,
    estimatedMiB:estimated===null?null:round(estimated/1048576,3),
    estimateNote:'Size estimate assumes the source average bitrate; MediaRecorder re-encoding picks its own bitrate, so the exported file will differ. Export is not frame-accurate.',
    ready:warnings.length===0,warnings};
}

// ---- V09 bitrate analysis + exports -----------------------------------------
// Total measured (size÷duration); audio/fps assumptions labelled.
// Round 30 pass 29: oldest-deepened video tool (pass 14) and the
// only one whose measured verdict carried no reasons. Whole-unit
// size/dimensions are normalised (fractional/negative caller values
// never leak), shares/MiB/per-minute facts are derived from the
// measured total, a passed reason states the derivation, and the
// export file name is single-line.
// Round 52 pass 51 (V09): fractional size/dimensions, a sub-0.1s
// duration minting an absurd Mbps, a 1x1 frame and a whole-file
// average under 0.05 Mbps downgrade; name/stamp string-only and
// bidi/control-stripped in exports (numeric name previously raw).
// Round 72 pass 67 (V09): caller verdict/reasons/flag, MiB/GiB/
// aspect/megapixel/minute/hour/audio-Mbps/assumption/bpp/
// per-minute/sensitivity copies that disagree, assumed audio
// consuming the whole file (video 0) and under 0.01 bits per
// pixel per frame downgrade (previously Measured); forged/bidi
// name/stamp drop whole (SECRET previously exported).
// Round 57 pass 56 (V09): an extreme strip frame (65535x16), a
// whole-file average over 1000 Mbps and caller total/video/share
// copies that disagree with size/duration downgrade (previously
// Measured); forged Passed:/Verdict: name/stamp labels are
// stripped and bounded in exports, caller mismatch derived.
export function bitrateAnalysis({sizeBytes,durationSec=null,width=null,
    height=null,audioKbps=192,fps=30,totalMbps:callerTotal=null,
    totalKbps:callerKbps=null,videoMbps:callerVideo=null,
    videoSharePct:callerVShare=null,audioSharePct:callerAShare=null,
    bytesPerSecond:callerBps=null,pixels:callerPixels=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    measurable:callerMeasurable=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,sizeMiB:callerMiB=null,
    sizeGiB:callerGiB=null,aspectRatio:callerAspect=null,
    megapixels:callerMp=null,durationMinutes:callerMins=null,
    durationHours:callerHours=null,audioMbps:callerAudioMbps=null,
    fpsAssumed:callerFpsAssumed=null,
    audioAssumedKbps:callerAudioAssumed=null,
    bitsPerPixelFrame:callerBpp=null,
    bytesPerMinute:callerBpm=null,fractionalFacts:callerFrac=null,
    extremeStrip:callerStrip=null,absurdMbps:callerAbsurd=null,
    sensitivity:callerSensitivity=null}={}){
  const size=Math.round(finite(sizeBytes,'sizeBytes'));
  if(size<0)throw new Error('sizeBytes cannot be negative.');
  const dur=numOrNull(durationSec);
  const wholePos=v=>{const n=numOrNull(v);
    return n!==null&&n>=1?Math.round(n):null;};
  const w=wholePos(width),h=wholePos(height);
  const audioAssumedKbps=Math.min(2000,Math.max(0,finite(audioKbps,'audioKbps')));
  const fpsAssumed=Math.min(240,Math.max(1,finite(fps,'fps')));
  // Round 43 pass 42 (V09): non-number facts, a zero-byte file
  // with a duration, absurd size/duration/frame and out-of-range
  // audio/fps assumptions (previously clamped silently, and a
  // 1e15-byte / 1e12 s file measured clean) are inconsistent
  // facts downgrading the verdict; GiB/hour/pixel facts derived.
  const fractional=(typeof sizeBytes==='number'
      &&sizeBytes!==Math.round(sizeBytes))
    ||[width,height].some(v=>typeof v==='number'
      &&v!==Math.round(v));
  const extremeStrip=w!==null&&h!==null
    &&(w>16384||h>16384||w/h>32||h/w>32);
  const absurdMbps=dur>0&&size*8/dur/1e6>1000;
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const derivedTotal=dur>0?size*8/dur/1e6:null;
  const derivedAudio=derivedTotal===null?null
    :Math.min(derivedTotal,Math.min(2000,Math.max(0,
      Number(audioKbps)||0))/1000);
  const derivedVideo=derivedTotal===null?null
    :Math.max(0,derivedTotal-derivedAudio);
  const bppOf=(f,vm=derivedVideo)=>w>0&&h>0&&vm!==null
    ?round(vm*1e6/(w*h*f),3):null;
  const derivedSensitivity=derivedTotal===null
    ?{byFps:[],byAudioKbps:[]}
    :{byFps:[24,25,30,60].map(f=>({fps:f,
        bitsPerPixelFrame:bppOf(f)})),
      byAudioKbps:[0,128,192,320].map(k=>({audioKbps:k,
        videoMbps:round(Math.max(0,derivedTotal
          -Math.min(derivedTotal,k/1000)),3)}))};
  const sensMismatch=callerSensitivity!==null
    &&JSON.stringify(callerSensitivity)
      !==JSON.stringify(derivedSensitivity);
  const audioConsumesTotal=derivedTotal>0&&derivedAudio>0
    &&derivedVideo===0;
  const tinyBpp=w>0&&h>0&&derivedVideo!==null
    &&derivedVideo*1e6/(w*h*fpsAssumed)<0.01;
  const callerMismatch=dis(callerTotal,
      derivedTotal===null?null:round(derivedTotal,3))
    ||dis(callerKbps,derivedTotal===null?null
      :round(derivedTotal*1000,1),0.11)
    ||dis(callerVideo,derivedTotal===null?null
      :round(Math.max(0,derivedTotal-derivedAudio),3))
    ||dis(callerVShare,derivedTotal>0
      ?round(Math.max(0,derivedTotal-derivedAudio)
        /derivedTotal*100,1):null,0.11)
    ||dis(callerAShare,derivedTotal>0
      ?round(derivedAudio/derivedTotal*100,1):null,0.11)
    ||dis(callerBps,dur>0?Math.round(size/dur):null,0)
    ||dis(callerPixels,w&&h?w*h:null,0)
    ||dis(callerMiB,round(size/1048576,3),0.0011)
    ||dis(callerGiB,round(size/1073741824,3),0.0011)
    ||dis(callerAspect,w&&h?round(w/h,4):null,0.00011)
    ||dis(callerMp,w&&h?round(w*h/1e6,2):null,0.011)
    ||dis(callerMins,dur>0?round(dur/60,3):null,0.0011)
    ||dis(callerHours,dur>0?round(dur/3600,3):null,0.0011)
    ||dis(callerAudioMbps,derivedAudio===null?null
      :round(derivedAudio,3))
    ||dis(callerFpsAssumed,fpsAssumed,0.0011)
    ||dis(callerAudioAssumed,audioAssumedKbps,0.0011)
    ||dis(callerBpp,bppOf(fpsAssumed),0.0011)
    ||dis(callerBpm,dur>0?Math.round(size/dur*60):null,0)
    ||(callerMeasurable!==null
      &&callerMeasurable!==!!(dur>0))
    ||(callerFrac!==null&&callerFrac!==fractional)
    ||(callerStrip!==null&&callerStrip!==extremeStrip)
    ||(callerAbsurd!==null&&callerAbsurd!==absurdMbps)
    ||sensMismatch;
  const inconsistent=fractional||extremeStrip||absurdMbps
    ||callerMismatch||typeof sizeBytes!=='number'
    ||[durationSec,width,height].some(v=>v!==null
      &&typeof v!=='number')
    ||typeof audioKbps!=='number'||typeof fps!=='number'
    ||size>1e12||(dur!==null&&dur>604800)
    ||(size===0&&dur>0)
    ||(w!==null&&h!==null&&w*h>256_000_000)
    ||audioKbps<0||audioKbps>2000||fps<1||fps>240
    ||(dur!==null&&dur>0&&dur<0.1)
    ||(w!==null&&h!==null&&(w<16||h<16))
    ||(dur>0&&size*8/dur/1e6<0.05)
    ||audioConsumesTotal||tinyBpp;
  const applyCopies=a=>{
    const copyMismatch=(callerVerdict!==null
        &&callerVerdict!==a.verdict)
      ||(callerReasons!==null&&(!Array.isArray(callerReasons)
        ||callerReasons.length!==a.reasons.length
        ||callerReasons.some((r,i)=>r!==a.reasons[i])))
      ||(callerInc!==null&&callerInc!==a.inconsistentFacts)
      ||(callerMismatchCopy!==null
        &&callerMismatchCopy!==a.callerMismatch);
    if(copyMismatch){a.inconsistentFacts=true;a.callerMismatch=true;
      for(let i=a.reasons.length-1;i>=0;i--)
        if(/^Passed:/.test(a.reasons[i]))a.reasons.splice(i,1);
      a.reasons.push('Caller verdict/reasons/flag copies disagreed with the derived bitrate facts; derived values above replace them.');
      if(a.verdict.startsWith('Measured'))a.verdict='Warning';}
    return a;};
  if(dur===null||dur<=0)return applyCopies({measurable:false,sizeBytes:size,
    sizeMiB:round(size/1048576,3),
    sizeGiB:round(size/1073741824,3),
    pixels:w&&h?w*h:null,inconsistentFacts:inconsistent,
    fractionalFacts:fractional,extremeStrip,absurdMbps,
    callerMismatch,aspectRatio:w&&h?round(w/h,4):null,
    durationHours:null,width:w,height:h,
    megapixels:w&&h?round(w*h/1e6,2):null,
    durationSec:null,durationMinutes:null,totalMbps:null,
    totalKbps:null,audioAssumedKbps,fpsAssumed,
    audioMbps:null,videoMbps:null,videoSharePct:null,
    audioSharePct:null,bitsPerPixelFrame:null,bytesPerSecond:null,
    bytesPerMinute:null,sensitivity:{byFps:[],byAudioKbps:[]},
    verdict:'Not measurable — duration unknown',
    reasons:['The container does not declare a duration, so no average bitrate can be derived. Nothing was estimated.']});
  const totalMbps=size*8/dur/1e6;
  const audioMbps=Math.min(totalMbps,audioAssumedKbps/1000);
  const videoMbps=Math.max(0,totalMbps-audioMbps);
  const bpp=(f,vm=videoMbps)=>w>0&&h>0?round(vm*1e6/(w*h*f),3):null;
  const reasons=[];
  if(audioAssumedKbps/1000>totalMbps)
    reasons.push(`Assumed audio (${audioAssumedKbps} kbps) exceeds the whole-file average (${round(totalMbps*1000,0)} kbps) — the assumption cannot hold for this file; video bitrate is shown as 0.`);
  if(!(w>0&&h>0))reasons.push('Frame dimensions unknown, so bits-per-pixel cannot be derived.');
  if(audioConsumesTotal)
    reasons.push('Assumed audio consumes the whole-file average, leaving no bitrate for video — the assumption cannot hold for this file.');
  if(tinyBpp)
    reasons.push('Bits per pixel per frame under 0.01 at the assumed frame rate — far below plausible video compression for this frame size; check the size, duration and frame facts.');
  if(inconsistent)reasons.push('Some bitrate facts are inconsistent (non-number facts, a zero-byte file with a duration, absurd size/duration/frame, or out-of-range audio/fps assumptions); the measured total above is derived, not a caller copy.');
  const videoSharePct=totalMbps>0?round(videoMbps/totalMbps*100,1):null;
  const hasWarnings=reasons.length>0;
  if(!hasWarnings)
    reasons.push(`Passed: ${size} bytes over ${round(dur,2)}s measures ${round(totalMbps,3)} Mbps whole-file average; after the assumed ${audioAssumedKbps} kbps audio, about ${round(videoMbps,3)} Mbps (${videoSharePct}% of the total) remains for video at the assumed ${fpsAssumed} fps. The split is assumed, the total is measured.`);
  return applyCopies({measurable:true,sizeBytes:size,
    sizeMiB:round(size/1048576,3),
    sizeGiB:round(size/1073741824,3),
    pixels:w&&h?w*h:null,inconsistentFacts:inconsistent,
    fractionalFacts:fractional,extremeStrip,absurdMbps,
    callerMismatch,aspectRatio:w&&h?round(w/h,4):null,
    durationSec:round(dur,3),
    durationMinutes:round(dur/60,3),
    durationHours:round(dur/3600,3),
    width:w,height:h,megapixels:w&&h?round(w*h/1e6,2):null,
    totalMbps:round(totalMbps,3),totalKbps:round(totalMbps*1000,1),
    audioAssumedKbps,audioMbps:round(audioMbps,3),
    videoMbps:round(videoMbps,3),videoSharePct,
    audioSharePct:totalMbps>0?round(audioMbps/totalMbps*100,1):null,
    fpsAssumed,
    bitsPerPixelFrame:bpp(fpsAssumed),
    bytesPerSecond:Math.round(size/dur),
    bytesPerMinute:Math.round(size/dur*60),
    sensitivity:derivedSensitivity,
    verdict:hasWarnings?'Warning':'Measured (audio/fps split is assumed)',
    reasons});
}

export function bitrateExports(input,{fileName='',generatedAt=null}={}){
  const clean52=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
      .test(v)?'':v.trim().slice(0,255);
  fileName=clean52(fileName);
  generatedAt=clean52(generatedAt).slice(0,80)||null;
  const a=bitrateAnalysis(input);
  const limitations='Whole-file average (video + audio + container). Per-stream split and bits-per-pixel use your assumed audio bitrate and frame rate because browsers do not expose stream bitrates or frame rate; bits-per-pixel is a compression-density indicator, not a quality score.';
  const rows=[['file',fileName],['size_bytes',a.sizeBytes],
    ['size_mib',a.sizeMiB],['duration_sec',a.durationSec],
    ['duration_minutes',a.durationMinutes],['width',a.width],
    ['height',a.height],['megapixels',a.megapixels],
    ['total_mbps',a.totalMbps],['total_kbps',a.totalKbps],
    ['audio_kbps_assumed',a.audioAssumedKbps],
    ['audio_mbps_assumed',a.audioMbps],
    ['video_mbps_estimated',a.videoMbps],
    ['video_share_pct',a.videoSharePct],
    ['audio_share_pct',a.audioSharePct],
    ['fps_assumed',a.fpsAssumed],['bits_per_pixel_frame',a.bitsPerPixelFrame],
    ['bytes_per_second',a.bytesPerSecond],
    ['bytes_per_minute',a.bytesPerMinute],
    ['size_gib',a.sizeGiB],['duration_hours',a.durationHours],
    ['pixels',a.pixels],
    ['inconsistent_facts',a.inconsistentFacts],
    ['fractional_facts',a.fractionalFacts],
    ['extreme_strip',a.extremeStrip],['absurd_mbps',a.absurdMbps],
    ['caller_mismatch',a.callerMismatch],
    ['aspect_ratio',a.aspectRatio],
    ...a.sensitivity.byFps.map(x=>
      [`bpp_at_${x.fps}fps`,x.bitsPerPixelFrame]),
    ...a.sensitivity.byAudioKbps.map(x=>
      [`video_mbps_audio_${x.audioKbps}kbps`,x.videoMbps]),
    ['measurable',a.measurable],['verdict',a.verdict]];
  return {analysis:a,csv:metricCsv(rows),
    markdown:['# Finalora V09 — Bitrate Analysis','',
      `- File: ${mdSafe(fileName)}`,`- Generated: ${generatedAt||'—'}`,
      `- Size: ${a.sizeBytes} bytes (${a.sizeMiB} MiB) · Duration: ${a.durationSec??'unknown'} s · Frame: ${a.width??'—'}x${a.height??'—'} (${a.megapixels??'—'} MP)`,
      `- Average total bitrate: ${a.totalMbps??'unknown'} Mbps (${a.totalKbps??'unknown'} kbps, ${a.bytesPerMinute??'unknown'} bytes/min)`,
      `- Estimated video-only: ${a.videoMbps??'unknown'} Mbps (after assumed ${a.audioAssumedKbps} kbps audio; video share ${a.videoSharePct??'unknown'}%, audio share ${a.audioSharePct??'unknown'}%)`,
      `- Bits per pixel per frame: ${a.bitsPerPixelFrame??'unknown'} at assumed ${a.fpsAssumed} fps`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      '## Limitations','',limitations,''].join('\n'),
    txt:['Finalora V09 — Bitrate Analysis',
      ...(fileName?[`File: ${fileName}`]:[]),
      `Size: ${a.sizeBytes} bytes (${a.sizeMiB} MiB) · Duration: ${a.durationSec??'unknown'} s · Frame: ${a.width??'—'}x${a.height??'—'}`,
      `Average total bitrate: ${a.totalMbps??'unknown'} Mbps · Estimated video-only: ${a.videoMbps??'unknown'} Mbps (assumed ${a.audioAssumedKbps} kbps audio, ${a.fpsAssumed} fps; video share ${a.videoSharePct??'unknown'}%)`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora V09 Bitrate Analyzer',fileName,
      generatedAt,...a,limitations},null,2)};
}

// ---- V11 size estimate ------------------------------------------------------
// Round 42 pass 41: estimates/targets over 8 GiB and non-number facts
// are inconsistent (83 TB previously Passed); GiB/hours derived.
// Entered bitrates; sizes are labelled estimates (Round 17 pass 16).
// Round 37 pass 36: implausible duration/bitrates, a fractional target
// and an estimate that rounds to 0 bytes despite non-zero bitrates are
// inconsistent facts downgrading a Ready verdict; passed-reason added.
// Round 47 pass 46 (V11): a sub-10-kbps video bitrate and an audio
// bitrate over 10x the video bitrate (99% audio previously Passed)
// are inconsistent; single-stream estimates gain a Passed: reason
// and per-minute/hour facts are derived.
// Round 52 pass 51 (V11): sub-second durations, audio-only rates
// over 2 Mbps, video over 200 Mbps and caller estimated/total
// copies that disagree with duration x bitrate downgrade
// (previously Ready); stamp bidi-stripped in exports.
// Round 64 pass 59 (V11): caller MiB/MB/GiB/rate/duration/target
// copies that disagree, fractional audio kbps, over-precise video
// Mbps and a sub-4-KiB estimate (container overhead alone exceeds
// it) downgrade (previously Ready); tiny-estimate fact derived.
// Round 76 pass 71 (V11): caller verdict/reasons/flag/video-
// and audio-MiB copies that disagree downgrade (previously
// Ready); forged/bidi/control stamp and file name drop whole
// in exports (SECRET previously exported).
// Round 57 pass 56 (V11): audio over 90% of a video estimate
// (99.5% previously Ready, the old guard needed >2 Mbps audio)
// and caller video/audio-byte, share and within-target copies
// that disagree with the derived estimate downgrade.
export function sizeEstimateAnalysis({durationSec,videoMbps,audioKbps=0,
    targetBytes=null,estimatedBytes:callerEst=null,
    totalMbps:callerTotal=null,videoBytes:callerVideoBytes=null,
    audioBytes:callerAudioBytes=null,withinTarget:callerWithin=null,
    audioSharePct:callerAShare=null,videoSharePct:callerVShare=null,
    headroomBytes:callerHeadroom=null,estimatedMiB:callerMiB=null,
    estimatedMB:callerMB=null,estimatedGiB:callerGiB=null,
    bytesPerSecond:callerBps=null,bytesPerMinute:callerBpm=null,
    estimatedBytesPerHour:callerBph=null,
    durationMinutes:callerDurMin=null,durationHours:callerDurH=null,
    targetMiB:callerTargetMiB=null,
    targetUtilisationPct:callerUtil=null,headroomPct:callerHeadPct=null,
    requiredTotalMbps:callerReqTotal=null,
    requiredVideoMbps:callerReqVideo=null,
    audioExceedsTarget:callerAudioExceeds=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    audioDominant:callerDominant=null,
    tinyEstimate:callerTiny=null,
    videoMiB:callerVideoMiB=null,
    audioMiB:callerAudioMiB=null}={}){
  const d=finite(durationSec,'durationSec'),v=finite(videoMbps,'videoMbps'),
    a=finite(audioKbps,'audioKbps');
  if(d<=0)throw new Error('durationSec must be more than 0.');
  if(v<0||a<0)throw new Error('Bitrates cannot be negative.');
  const videoBytes=Math.round(d*v*1e6/8),
    audioBytes=Math.round(d*a*1e3/8),
    estimatedBytes=videoBytes+audioBytes;
  const targetRaw=targetBytes===null?null:finite(targetBytes,'targetBytes');
  const target=targetRaw===null?null:Math.floor(targetRaw);
  if(target!==null&&target<=0)throw new Error('targetBytes must be more than 0.');
  const requiredTotalMbps=target===null?null:round(target*8/d/1e6,3);
  const audioMbps=a/1000,totalMbps=round(v+audioMbps,3);
  const audioExceedsTarget=target!==null&&audioMbps>requiredTotalMbps;
  const requiredVideoMbps=target===null?null
    :round(Math.max(0,requiredTotalMbps-audioMbps),3);
  const withinTarget=target===null?null:estimatedBytes<=target;
  const dis=(v,d,tol=0)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const audioDominant=v>0&&audioMbps>v*9;
  const callerMismatch=(callerEst!==null
      &&callerEst!==estimatedBytes)
    ||dis(callerVideoBytes,videoBytes)
    ||dis(callerAudioBytes,audioBytes)
    ||dis(callerAShare,estimatedBytes
      ?round(audioBytes/estimatedBytes*100,1):null,0.11)
    ||dis(callerVShare,estimatedBytes
      ?round(videoBytes/estimatedBytes*100,1):null,0.11)
    ||dis(callerHeadroom,target===null?null
      :target-estimatedBytes)
    ||(callerWithin!==null&&callerWithin!==undefined
      &&(typeof callerWithin!=='boolean'
        ||callerWithin!==withinTarget))
    ||(callerTotal!==null&&(typeof callerTotal!=='number'
      ||Math.abs(callerTotal-totalMbps)>0.001))
    ||dis(callerMiB,round(estimatedBytes/1048576,3),0.0011)
    ||dis(callerMB,round(estimatedBytes/1e6,3),0.0011)
    ||dis(callerGiB,round(estimatedBytes/1073741824,3),0.0011)
    ||dis(callerBps,Math.round(estimatedBytes/d),0)
    ||dis(callerBpm,Math.round(estimatedBytes/d*60),0)
    ||dis(callerBph,Math.round(estimatedBytes/d*3600),0)
    ||dis(callerDurMin,round(d/60,2),0.011)
    ||dis(callerDurH,round(d/3600,3),0.0011)
    ||dis(callerTargetMiB,target===null?null
      :round(target/1048576,3),0.0011)
    ||dis(callerUtil,target===null?null
      :round(estimatedBytes/target*100,1),0.11)
    ||dis(callerHeadPct,target===null?null
      :round((target-estimatedBytes)/target*100,1),0.11)
    ||dis(callerReqTotal,requiredTotalMbps,0.0011)
    ||dis(callerReqVideo,requiredVideoMbps,0.0011)
    ||(callerAudioExceeds!==null&&callerAudioExceeds!==undefined
      &&(typeof callerAudioExceeds!=='boolean'
        ||callerAudioExceeds!==audioExceedsTarget));
  const tinyEstimate=estimatedBytes>0&&estimatedBytes<4096;
  let inconsistent=d>604800||v>1000||a>100000||tinyEstimate
    ||a!==Math.floor(a)||round(v,3)!==v
    ||d<1||v>200||(v===0&&a>2000)||callerMismatch
    ||(v>0&&v<0.01)||audioDominant
    ||targetRaw!==null&&targetRaw!==target
    ||estimatedBytes===0&&(v>0||a>0)
    ||estimatedBytes>8589934592||(target!==null&&target>8589934592)
    ||[durationSec,videoMbps,audioKbps,targetBytes]
      .some(x=>x!==null&&x!==undefined&&typeof x!=='number');
  const reasons=[`Estimate: ${d}s at ${v} Mbps video + ${a} kbps audio is about ${estimatedBytes} bytes (duration x bitrate / 8).`];
  if(v===0&&a===0)
    reasons.push('Both bitrates are zero, so the estimate is 0 bytes — that is no file at all, not a small encode. Enter a video or audio bitrate.');
  else if(v===0)reasons.push('Video bitrate is zero: this estimate is audio only, with no picture stream allowed for.');
  else if(a===0)reasons.push('Audio bitrate is zero: no audio stream is allowed for in this estimate.');
  else reasons.push(`Audio is ${round(audioBytes/estimatedBytes*100,1)}% of the estimated size (${audioBytes} of ${estimatedBytes} bytes).`);
  if(target!==null)reasons.push(audioExceedsTarget
    ?`Audio alone (${a} kbps) exceeds the ${target}-byte target — lower the audio bitrate or raise the target.`
    :withinTarget?`Within the ${target}-byte target by ${target-estimatedBytes} bytes (${round(estimatedBytes/target*100,1)}% of the target) at these settings.`
    :`Over the ${target}-byte target by ${estimatedBytes-target} bytes (${round(estimatedBytes/target*100,1)}% of the target); video at ${requiredVideoMbps} Mbps would hit it at this duration and audio rate.`);
  if(inconsistent)reasons.push('Some estimate facts are inconsistent (implausible duration/bitrate, fractional target, or an estimate rounding to 0 bytes); treat the size as unmeasured.');
  if(!inconsistent&&withinTarget)reasons.push(`Passed: the estimate fits the target with ${target-estimatedBytes} bytes to spare.`);
  else if(!inconsistent&&target===null&&estimatedBytes>0)
    reasons.push(`Passed: ${v>0&&a>0?'video and audio shares sum to':v>0?'the video-only settings give':'the audio-only settings give'} the ${estimatedBytes}-byte estimate (${totalMbps} Mbps total, ${Math.round(estimatedBytes/d*60)} bytes/min).`);
  let verdict=v===0&&a===0?'Warning — both bitrates are zero'
      :audioExceedsTarget?'Warning — audio alone exceeds the target'
      :withinTarget===false?'Warning — estimate is over the target'
      :inconsistent?'Warning — inconsistent estimate facts'
      :withinTarget?'Ready — estimate is within the target'
      :'Ready — estimate calculated (no target set)';
  const derived={durationSec:d,videoMbps:v,audioKbps:a,totalMbps,
    videoBytes,audioBytes,estimatedBytes,
    audioSharePct:estimatedBytes?round(audioBytes/estimatedBytes*100,1):null,
    videoSharePct:estimatedBytes?round(videoBytes/estimatedBytes*100,1):null,
    inconsistentFacts:inconsistent,callerMismatch,audioDominant,
    tinyEstimate,
    videoMiB:round(videoBytes/1048576,3),
    audioMiB:round(audioBytes/1048576,3),
    durationMinutes:round(d/60,2),
    targetMiB:target===null?null:round(target/1048576,3),
    bytesPerSecond:Math.round(estimatedBytes/d),
    estimatedMiB:round(estimatedBytes/1048576,3),
    estimatedMB:round(estimatedBytes/1e6,3),targetBytes:target,
    withinTarget,requiredTotalMbps,requiredVideoMbps,audioExceedsTarget,
    targetUtilisationPct:target===null?null
      :round(estimatedBytes/target*100,1),
    headroomBytes:target===null?null:target-estimatedBytes,
    estimatedGiB:round(estimatedBytes/1073741824,3),
    bytesPerMinute:Math.round(estimatedBytes/d*60),
    estimatedBytesPerHour:Math.round(estimatedBytes/d*3600),
    headroomPct:target===null?null
      :round((target-estimatedBytes)/target*100,1),
    durationHours:round(d/3600,3),verdict,reasons};
  const verdictMismatch=(callerVerdict!==null
      &&callerVerdict!==undefined&&callerVerdict!==verdict)
    ||(callerReasons!==null&&callerReasons!==undefined
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||[callerInc,callerMismatchCopy,callerDominant,callerTiny]
      .some((v,i)=>v!==null&&v!==undefined
        &&(typeof v!=='boolean'
          ||v!==[inconsistent,callerMismatch,audioDominant,
            tinyEstimate][i]))
    ||dis(callerVideoMiB,derived.videoMiB,0.0011)
    ||dis(callerAudioMiB,derived.audioMiB,0.0011);
  if(verdictMismatch){inconsistent=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag/MiB copies disagreed with the duration x bitrate estimate; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent estimate facts';}
  return {...derived,inconsistentFacts:inconsistent,
    callerMismatch:callerMismatch||verdictMismatch,verdict,reasons};
}
export function sizeEstimateExports(input,{fileName='',
    generatedAt=null}={}){
  const a=sizeEstimateAnalysis(input);
  const clean76=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ?'':v.replace(/[\r\n\t]+/g,' ').trim().slice(0,300);
  return reportExports({title:'Finalora V11 — File Size Estimator',
    tool:'Finalora V11 File Size Estimator',
    fileName:clean76(fileName),
    generatedAt:clean76(generatedAt).slice(0,64)||null,analysis:a,
    csv:metricCsv([['duration_sec',a.durationSec],['video_mbps',a.videoMbps],
      ['audio_kbps',a.audioKbps],['total_mbps',a.totalMbps],
      ['video_bytes',a.videoBytes],['audio_bytes',a.audioBytes],
      ['audio_share_pct',a.audioSharePct],
      ['bytes_per_second',a.bytesPerSecond],
      ['estimated_bytes',a.estimatedBytes],
      ['estimated_mib',a.estimatedMiB],['estimated_mb',a.estimatedMB],
      ['target_bytes',a.targetBytes],
      ['target_utilisation_pct',a.targetUtilisationPct],
      ['headroom_bytes',a.headroomBytes],
      ['within_target',a.withinTarget],
      ['required_total_mbps',a.requiredTotalMbps],
      ['required_video_mbps',a.requiredVideoMbps],
      ['audio_exceeds_target',a.audioExceedsTarget],
      ['video_share_pct',a.videoSharePct],
      ['duration_minutes',a.durationMinutes],
      ['estimated_gib',a.estimatedGiB],
      ['bytes_per_minute',a.bytesPerMinute],
      ['estimated_bytes_per_hour',a.estimatedBytesPerHour],
      ['headroom_pct',a.headroomPct],
      ['duration_hours',a.durationHours],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['audio_dominant',a.audioDominant],
      ['tiny_estimate',a.tinyEstimate],
      ['video_mib',a.videoMiB],['audio_mib',a.audioMiB],
      ['target_mib',a.targetMiB],
      ['file_name',clean76(fileName)],
      ['verdict',a.verdict]]),
    lines:[`Estimated size: ${a.estimatedBytes} bytes (${a.estimatedMiB} MiB, ${a.estimatedMB} MB)`,
      `Settings: ${a.durationSec}s, ${a.videoMbps} Mbps video, ${a.audioKbps} kbps audio (${a.totalMbps} Mbps total)`,
      `Rate: ${a.bytesPerSecond} bytes/sec · ${a.bytesPerMinute} bytes/min · Video share: ${a.videoSharePct??'—'}% · Audio share: ${a.audioSharePct??'—'}%`,
      ...(a.targetBytes===null?[]:[`Target: ${a.targetBytes} bytes · Utilisation: ${a.targetUtilisationPct}% · Headroom: ${a.headroomBytes} bytes (${a.headroomPct}%)`])],
    limitations:'Estimate only — actual encoders vary with content, rate control and container overhead. Container/metadata bytes are not included.'});
}

// ---- Round 21 pass 20: V10 segment verdict + plan exports -----------------
// Size stays a labelled estimate; unknown duration stays null.
export function segmentVerdictAnalysis(input={}){
  if(!input||typeof input!=='object')input={};
  const plan=segmentExportPlan(input);
  const cap=numOrNull(input.maxSegmentSec)??600;
  const durationKnown=Number(input.durationSec)>0;
  const formatBad=input.format!==undefined&&input.format!==null
    &&(typeof input.format!=='string'
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/
        .test(input.format)||input.format.length>80
      ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
        .test(input.format));
  const format=!formatBad&&typeof input.format==='string'
    ?cleanLine(input.format).slice(0,80)||null:null;
  const rawLen=Number(input.endSec)-Number(input.startSec);
  const tinySegment=Number.isFinite(rawLen)&&rawLen>0&&rawLen<0.001;
  const implausibleRate=plan.sourceBytesPerSec!==null
    &&plan.sourceBytesPerSec>125000000;
  const disagree=(v,derived,tol=0.01)=>v!==undefined&&v!==null
    &&(derived===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-derived)>tol);
  const boolDis=(v,d)=>v!==undefined&&v!==null
    &&(typeof v!=='boolean'||v!==d);
  const callerTotalsDisagree=disagree(input.lengthSec,plan.lengthSec)
    ||disagree(input.effectiveLengthSec,plan.effectiveLengthSec)
    ||disagree(input.pctOfSource,plan.pctOfSource,0.11)
    ||disagree(input.estimatedBytes,plan.estimatedBytes,1)
    ||disagree(input.capUtilisationPct,plan.capUtilisationPct,0.11)
    ||disagree(input.remainingAfterSec,plan.remainingAfterSec)
    ||disagree(input.startPctOfSource,plan.startPctOfSource,0.11)
    ||disagree(input.effectiveEndSec,plan.effectiveEndSec)
    ||disagree(input.capRemainingSec,plan.capRemainingSec)
    ||disagree(input.sourceKbps,plan.sourceKbps,0.11)
    ||disagree(input.sourceBytesPerSec,plan.sourceBytesPerSec,1)
    ||disagree(input.estimatedMiB,plan.estimatedMiB,0.0011)
    ||disagree(input.estimatedKbps,plan.estimatedKbps,0.11)
    ||disagree(input.lengthMinutes,plan.lengthMinutes,0.0011)
    ||disagree(input.sourceMiB,plan.sourceMiB,0.0011)
    ||boolDis(input.truncatedBySource,plan.truncatedBySource)
    ||boolDis(input.durationKnown,durationKnown);
  let inconsistentFacts=plan.inconsistentFacts||formatBad
    ||callerTotalsDisagree||tinySegment||implausibleRate;
  const readyDisagree=boolDis(input.ready,
    plan.warnings.length===0&&!inconsistentFacts);
  const blocked=plan.startSec<0||plan.endSec<=plan.startSec||cap<=0
    ||plan.lengthSec>cap
    ||(durationKnown&&plan.startSec>=Number(input.durationSec));
  const reasons=[...plan.warnings];
  if(formatBad)reasons.push('The supplied format fact was non-string, over-long, forged or carried control characters, so it is dropped whole.');
  if(callerTotalsDisagree||readyDisagree)reasons.push('Caller segment totals (length, share, cap use, remaining source, rates or estimated size) disagree with the derived plan; the derived values above replace them.');
  if(!blocked&&durationKnown&&plan.endSec<=Number(input.durationSec))
    reasons.push(`Segment is ${plan.lengthSec}s (${plan.pctOfSource}% of the source) and exports by real-time re-recording, so it takes about ${plan.realtimeExportSec}s of wall-clock time.`);
  if(!blocked&&!durationKnown)
    reasons.push('Export can still run: the recorder stops at the real end of the file, but the share of source and size estimate cannot be derived.');
  if(plan.estimatedBytes!==null)
    reasons.push(`Estimated size ${plan.estimatedBytes} bytes assumes the source average bitrate — the re-encode picks its own bitrate, so the real file will differ.`);
  let verdict=blocked?'Failed — segment cannot be exported as set'
      :plan.warnings.length||formatBad||callerTotalsDisagree
        ||readyDisagree||tinySegment||implausibleRate
        ?'Warning — exportable, with the notes below'
      :'Ready — segment within the cap';
  if(verdict.startsWith('Ready')&&!inconsistentFacts)
    reasons.push(`Passed: start/end are ordered inside the source, length is ${plan.capUtilisationPct}% of the ${cap}s cap, and ${plan.remainingAfterSec}s of source remains after the segment.`);
  let callerMismatch=callerTotalsDisagree||readyDisagree;
  const copyMismatch70=(input.verdict!==undefined
      &&input.verdict!==null&&input.verdict!==verdict)
    ||(input.reasons!==undefined&&input.reasons!==null
      &&(!Array.isArray(input.reasons)
        ||input.reasons.length!==reasons.length
        ||input.reasons.some((r,i)=>r!==reasons[i])))
    ||(input.warnings!==undefined&&input.warnings!==null
      &&(!Array.isArray(input.warnings)
        ||input.warnings.length!==plan.warnings.length
        ||input.warnings.some((r,i)=>r!==plan.warnings[i])))
    ||boolDis(input.inconsistentFacts,inconsistentFacts)
    ||boolDis(input.callerMismatch,callerMismatch)
    ||boolDis(input.callerTotalsDisagree,callerTotalsDisagree)
    ||boolDis(input.tinySegment,tinySegment)
    ||boolDis(input.implausibleRate,implausibleRate)
    ||disagree(input.effectiveLengthMinutes,
      plan.effectiveLengthMinutes,0.0011)
    ||disagree(input.realtimeExportSec,plan.realtimeExportSec,0.11)
    ||(input.estimateNote!==undefined&&input.estimateNote!==null
      &&input.estimateNote!==plan.estimateNote);
  if(copyMismatch70){inconsistentFacts=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/warnings/flag copies disagreed with the derived segment plan; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — exportable, with the notes below';}
  return {...plan,durationKnown,format,maxSegmentSec:cap,
    ready:verdict.startsWith('Ready'),
    inconsistentFacts:inconsistentFacts||readyDisagree,
    callerTotalsDisagree:callerTotalsDisagree||readyDisagree,
    callerMismatch,
    tinySegment,implausibleRate,verdict,reasons};
}
export function segmentPlanExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':cleanLine(v).slice(0,300);
  fileName=clean(fileName);
  const a=segmentVerdictAnalysis(input);
  return reportExports({title:'Finalora V10 — Segment Export Plan',
    tool:'Finalora V10 Segment Export plan',fileName,
    generatedAt:clean(generatedAt)||null,analysis:a,
    csv:metricCsv([['start_sec',a.startSec],['end_sec',a.endSec],
      ['length_sec',a.lengthSec],['effective_end_sec',a.effectiveEndSec],
      ['effective_length_sec',a.effectiveLengthSec],
      ['truncated_by_source',a.truncatedBySource],
      ['pct_of_source',a.pctOfSource],
      ['start_pct_of_source',a.startPctOfSource],
      ['remaining_after_sec',a.remainingAfterSec],
      ['cap_utilisation_pct',a.capUtilisationPct],
      ['realtime_export_sec',a.realtimeExportSec],
      ['source_bytes',a.sourceBytes],
      ['estimated_bytes',a.estimatedBytes],['estimated_mib',a.estimatedMiB],
      ['format',a.format],
      ['max_segment_sec',a.maxSegmentSec],['ready',a.ready],
      ['source_mib',a.sourceMiB],['cap_remaining_sec',a.capRemainingSec],
      ['estimated_kbps',a.estimatedKbps],
      ['duration_known',a.durationKnown],
      ['source_bytes_per_sec',a.sourceBytesPerSec],
      ['source_kbps',a.sourceKbps],
      ['length_minutes',a.lengthMinutes],
      ['caller_totals_disagree',a.callerTotalsDisagree],
      ['caller_mismatch',a.callerMismatch],
      ['tiny_segment',a.tinySegment],
      ['implausible_rate',a.implausibleRate],
      ['effective_length_minutes',a.effectiveLengthMinutes],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Segment: ${a.startSec}s to ${a.endSec}s (${a.lengthSec}s; effective ${a.effectiveLengthSec}s)`,
      `Format: ${a.format||'browser-chosen'} · Real-time export: about ${a.realtimeExportSec}s · Cap used: ${a.capUtilisationPct??'—'}%`,
      `Source: ${a.sourceBytes??'unknown'} bytes (${a.sourceKbps??'—'} kbps derived) · Estimated segment: ${a.estimatedBytes??'unknown'} bytes · Remaining after: ${a.remainingAfterSec??'—'}s`],
    limitations:'Export re-records playback in real time with MediaRecorder and is not frame-accurate; the container/codec is whatever this browser supports. Size is an average-bitrate estimate only. Nothing was exported by generating this plan.'});
}
