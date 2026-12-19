// Audio Studio inspect analysis helpers (A01/A02/A06; Round 30 lazy
// split of analysis-audio.js, moved verbatim; measured facts only,
// Node-testable, no browser globals). Dynamically imported by
// tools/audio.js on file pick; see analysis-audio.js barrel.
import {toCsv} from './text.js';
import {finite,round,numOrNull,strOrEmpty,metricCsv,reportExports} from './analysis-shared.js';
// Hostile caller facts are normalised, never trusted (names single-line).
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();

// ---- A01 audio metadata analysis + exports ---------------------------------
// Round 33 pass 32: A01 was the thinnest audio tool not deepened in
// passes 28-31; multi-line name/type leaked, hostile channel counts /
// sample rates minted absurd PCM estimates, a 0-byte file also got a
// "very low bitrate" reason, and no Passed: reason/completeness was
// derived. Implausible facts withhold the derived estimates.
// Round 41 pass 40: fractional facts were rounded silently and
// absurd size/duration/samples (1e15 bytes over 1e12s) or a
// non-audio MIME type could still Pass; now inconsistent.
// Round 50 pass 49 (A01): string/boolean facts, control-char or
// non-string name/type and missing size/rate/samples downgrade
// (previously Passed at 3/6 completeness); name/type/stamp
// string-only, control-free.
// Round 72 pass 67 (A01): caller verdict/reasons/flag, GiB/hour/
// PCM-MiB/equivalent/ratio/expected/drift/missing-list copies
// that disagree downgrade (previously Passed); forged/bidi
// name/type/stamp drop whole (SECRET previously exported).
// Round 58 pass 57 (A01): caller completeness/size/duration/
// bitrate/PCM/layout copies that disagree, zero samples or a
// sub-10ms duration (previously Passed complete), and bidi/
// forged/over-long name or type downgrade; name/type/stamp
// bidi-free, forged labels stripped, capped.
const cleanA01=v=>typeof v!=='string'
  ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
  ?'':v.trim().slice(0,300);
export function audioMetadataAnalysis({fileName='',type='',sizeBytes=null,
    durationSec=null,sampleRate=null,channels=null,
    samplesPerChannel=null,completenessPct:callerPct=null,
    factsPresent:callerFacts=null,sizeMiB:callerMiB=null,
    durationMinutes:callerMins=null,bytesPerSecond:callerBps=null,
    nyquistHz:callerNyq=null,totalSamples:callerTotal=null,
    containerAverageKbps:callerAvg=null,
    decodedPcmBytes16Bit:callerPcm=null,layout:callerLayout=null,
    missingCount:callerMissing=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,sizeGiB:callerGiB=null,
    durationHours:callerHours=null,
    decodedPcmMiB16Bit:callerPcmMiB=null,
    pcmEquivalentKbps:callerPcmKbps=null,
    decodedToFileRatio:callerRatio=null,
    expectedDurationSec:callerExpected=null,
    durationDriftSec:callerDrift=null,factsTotal:callerFactsTotal=null,
    implausibleFacts:callerImplausible=null,
    nonAudioType:callerNonAudio=null,zeroSamples:callerZero=null,
    tinyDuration:callerTiny=null,nonNumberFacts:callerNonNum=null,
    controlCharFacts:callerControl=null,
    missingFacts:callerMissingFacts=null}={}){
  // Whole-unit facts; impossible values (negative channels/rate/
  // samples) become unknown instead of producing negative PCM sizes.
  const whole=v=>{const n=numOrNull(v);return n===null?null:Math.round(n);};
  const size=whole(sizeBytes),dur=numOrNull(durationSec);
  const rateRaw=numOrNull(sampleRate),
    rate=rateRaw!==null&&rateRaw>0?Math.round(rateRaw):null;
  const chRaw=whole(channels),ch=chRaw!==null&&chRaw>=1?chRaw:null;
  const samplesRaw=whole(samplesPerChannel),
    samples=samplesRaw!==null&&samplesRaw>=0?samplesRaw:null;
  if(size!==null&&size<0)throw new Error('sizeBytes cannot be negative.');
  const frac=v=>{const n=numOrNull(v);
    return n!==null&&n!==Math.round(n);};
  const typeClean=cleanA01(type).toLowerCase();
  const nonNumberFacts=[sizeBytes,durationSec,sampleRate,channels,
    samplesPerChannel].some(v=>v!==null&&v!==undefined
      &&typeof v!=='number');
  const controlCharFacts=[fileName,type].some(v=>
    typeof v!=='string'
    ||/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*(Passed|Verdict):/i.test(v)||v.length>300);
  const nonAudioType=!!typeClean
    &&!/^(audio\/[a-z0-9][a-z0-9.+-]*|application\/(ogg|x-ogg|octet-stream))$/.test(typeClean);
  const absurdFacts=(size!==null&&size>8589934592)
    ||(dur!==null&&dur>604800)
    ||(samples!==null&&samples>768000*604800);
  const zeroSamples=samples===0,tinyDuration=dur!==null&&dur>0&&dur<0.01;
  let inconsistentFacts=frac(sizeBytes)||frac(sampleRate)
    ||frac(channels)||frac(samplesPerChannel)||nonAudioType
    ||absurdFacts||nonNumberFacts||controlCharFacts
    ||zeroSamples||tinyDuration;
  const implausible=(ch!==null&&ch>32)||(rate!==null&&rate>768000);
  const avgRaw=size>0&&dur>0?round(size*8/dur/1000,1):null;
  // Over 100 Mbps average is not a plausible audio container fact;
  // withhold it rather than printing an absurd bitrate.
  const avgImplausible=avgRaw!==null&&avgRaw>100000;
  const avgKbps=avgImplausible?null:avgRaw;
  const decodedPcmBytes16Bit=!implausible&&samples!==null&&ch!==null
    ?44+samples*ch*2:null;
  const expectedSec=samples!==null&&rate>0?round(samples/rate,3):null;
  const durationDriftSec=expectedSec!==null&&dur!==null
    ?round(Math.abs(expectedSec-dur),3):null;
  const reasons=[];
  if(dur===null||dur<=0)reasons.push('Decoded duration is zero or unreadable — nothing to publish.');
  if(ch===null||ch<1)reasons.push('No decoded channels were reported.');
  else if(ch>2)reasons.push(`${ch} channels decoded — more than stereo; some players downmix or drop extra channels, so check the delivery layout.`);
  if(!strOrEmpty(type))reasons.push('The browser did not report a container/MIME type.');
  const missingFacts=[size===null&&'file size',rate===null&&'sample rate',
    samples===null&&'samples per channel'].filter(Boolean);
  if(missingFacts.length)
    reasons.push(`Not reported: ${missingFacts.join(', ')} — completeness is partial, so no clean Passed verdict is given.`);
  if(size===0)reasons.push('File is 0 bytes.');
  if(avgKbps!==null&&avgKbps<32)
    reasons.push(`Container average bitrate is ${avgKbps} kbps (file size ÷ duration) — very low; fine for speech, but music will sound heavily compressed. This is an average, not a quality measurement.`);
  if(rate!==null&&(rate<8000||rate>192000))
    reasons.push(`Decoded sample rate ${rate} Hz is outside the usual 8–192 kHz range (the browser resamples to its device rate; the file's original rate is not exposed).`);
  if(durationDriftSec!==null&&durationDriftSec>0.5)
    reasons.push(`Decoded duration (${dur}s) and samples÷sample-rate (${expectedSec}s) differ by ${durationDriftSec}s — the container timing may be unreliable.`);
  if(implausible)
    reasons.push(`Reported ${ch??'unknown'} channel(s) at ${rate??'unknown'} Hz is implausible for decoded audio, so PCM size/rate estimates are withheld.`);
  if(avgImplausible)
    reasons.push('File size ÷ duration implies over 100 Mbps average — not a plausible audio container fact, so the average bitrate is withheld.');
  if(inconsistentFacts)
    reasons.push('Some supplied facts were fractional, implausible or not an audio type; whole in-range values above replace the caller copies.');
  const factsPresent=[size!==null,dur>0,rate!==null,ch!==null,
    samples!==null,!!cleanA01(type)].filter(Boolean).length;
  const layout=ch===1?'Mono':ch===2?'Stereo'
    :ch>2?`${ch} channels`:null;
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=dis(callerPct,round(factsPresent/6*100,1),0.11)
    ||dis(callerFacts,factsPresent,0)
    ||dis(callerMiB,size===null?null:round(size/1048576,3),0.0011)
    ||dis(callerMins,dur>0?round(dur/60,3):null,0.0011)
    ||dis(callerBps,size!==null&&dur>0?Math.round(size/dur):null,0)
    ||dis(callerNyq,rate!==null?rate/2:null,0)
    ||dis(callerTotal,!implausible&&samples!==null&&ch!==null
      ?samples*ch:null,0)
    ||dis(callerAvg,avgKbps,0.11)
    ||dis(callerPcm,decodedPcmBytes16Bit,0)
    ||(callerLayout!==null&&callerLayout!==undefined
      &&callerLayout!==layout)
    ||dis(callerMissing,missingFacts.length,0)
    ||dis(callerGiB,size===null?null:round(size/1073741824,3),0.0011)
    ||dis(callerHours,dur>0?round(dur/3600,3):null,0.0011)
    ||dis(callerPcmMiB,decodedPcmBytes16Bit===null?null
      :round(decodedPcmBytes16Bit/1048576,3),0.0011)
    ||dis(callerPcmKbps,!implausible&&rate!==null&&ch!==null
      ?round(rate*ch*16/1000,1):null,0.11)
    ||dis(callerRatio,decodedPcmBytes16Bit!==null&&size>0
      ?round(decodedPcmBytes16Bit/size,2):null)
    ||dis(callerExpected,expectedSec,0.0011)
    ||dis(callerDrift,durationDriftSec,0.0011)
    ||dis(callerFactsTotal,6,0)
    ||(callerImplausible!==null
      &&callerImplausible!==(implausible||avgImplausible
        ||inconsistentFacts))
    ||(callerNonAudio!==null&&callerNonAudio!==nonAudioType)
    ||(callerZero!==null&&callerZero!==zeroSamples)
    ||(callerTiny!==null&&callerTiny!==tinyDuration)
    ||(callerNonNum!==null&&callerNonNum!==nonNumberFacts)
    ||(callerControl!==null&&callerControl!==controlCharFacts)
    ||(callerMissingFacts!==null
      &&(!Array.isArray(callerMissingFacts)
        ||callerMissingFacts.length!==missingFacts.length
        ||callerMissingFacts.some((x,i)=>x!==missingFacts[i])));
  if(callerMismatch){inconsistentFacts=true;
    if(!reasons.some(r=>/caller copies/.test(r)))
      reasons.push('Caller completeness/bitrate/PCM copies disagreed with the derived decoded facts; derived values above replace them.');}
  const hasWarnings=reasons.length>0;
  if(!hasWarnings){
    reasons.push(`${round(dur,2)}s decoded, ${ch===1?'mono':ch===2?'stereo':ch+' channels'} at ${rate} Hz (device rate) — every decoded fact was readable. Original codec and tag metadata remain unobservable here.`);
    reasons.push(`Passed: completeness ${factsPresent}/6 decoded fact groups; Nyquist limit ${rate/2} Hz is derived from the device sample rate, not measured from the file.`);
  }
  let verdict=!(dur>0)||!(ch>=1)?'Failed — no decodable audio facts'
      :hasWarnings?'Warning':'Passed (decoded facts complete)';
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistentFacts)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch);
  let finalMismatch=callerMismatch;
  if(copyMismatch){inconsistentFacts=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived decoded facts; derived values above replace them.');
    if(verdict.startsWith('Passed'))verdict='Warning';}
  return {fileName:cleanA01(fileName),type:cleanA01(type)||null,
    callerMismatch:finalMismatch,zeroSamples,tinyDuration,
    nonNumberFacts,controlCharFacts,missingFacts,
    missingCount:missingFacts.length,
    sizeBytes:size,sizeMiB:size===null?null:round(size/1048576,3),
    durationSec:dur!==null&&dur>0?round(dur,3):null,
    durationMinutes:dur>0?round(dur/60,3):null,
    bytesPerSecond:size!==null&&dur>0?Math.round(size/dur):null,
    decodedSampleRate:rate,nyquistHz:rate!==null?rate/2:null,
    channels:ch,samplesPerChannel:samples,
    totalSamples:!implausible&&samples!==null&&ch!==null?samples*ch:null,
    containerAverageKbps:avgKbps,decodedPcmBytes16Bit,
    pcmEquivalentKbps:!implausible&&rate!==null&&ch!==null
      ?round(rate*ch*16/1000,1):null,
    decodedToFileRatio:decodedPcmBytes16Bit!==null&&size>0
      ?round(decodedPcmBytes16Bit/size,2):null,
    expectedDurationSec:expectedSec,durationDriftSec,
    factsPresent,factsTotal:6,implausibleFacts:implausible||avgImplausible||inconsistentFacts,
    inconsistentFacts,nonAudioType,
    sizeGiB:size===null?null:round(size/1073741824,3),
    durationHours:dur>0?round(dur/3600,3):null,
    completenessPct:round(factsPresent/6*100,1),
    decodedPcmMiB16Bit:decodedPcmBytes16Bit===null?null
      :round(decodedPcmBytes16Bit/1048576,3),
    layout,
    verdict,reasons};
}

export function audioMetadataExports(input,{generatedAt=null}={}){
  const a=audioMetadataAnalysis(input);
  const rows=[['file',a.fileName],['type',a.type],['size_bytes',a.sizeBytes],
    ['duration_sec',a.durationSec],['decoded_sample_rate_hz',a.decodedSampleRate],
    ['channels',a.channels],['layout',a.layout],
    ['samples_per_channel',a.samplesPerChannel],
    ['total_samples',a.totalSamples],
    ['container_average_kbps',a.containerAverageKbps],
    ['pcm_equivalent_kbps',a.pcmEquivalentKbps],
    ['decoded_pcm_bytes_16bit',a.decodedPcmBytes16Bit],
    ['decoded_to_file_ratio',a.decodedToFileRatio],
    ['expected_duration_sec',a.expectedDurationSec],
    ['duration_drift_sec',a.durationDriftSec],
    ['size_mib',a.sizeMiB],['duration_minutes',a.durationMinutes],
    ['bytes_per_second',a.bytesPerSecond],['nyquist_hz',a.nyquistHz],
    ['facts_present',a.factsPresent],['facts_total',a.factsTotal],
    ['implausible_facts',a.implausibleFacts],
    ['inconsistent_facts',a.inconsistentFacts],
    ['size_gib',a.sizeGiB],['duration_hours',a.durationHours],
    ['completeness_pct',a.completenessPct],
    ['decoded_pcm_mib_16bit',a.decodedPcmMiB16Bit],
    ['non_number_facts',a.nonNumberFacts],
    ['control_char_facts',a.controlCharFacts],
    ['missing_count',a.missingCount],
    ['caller_mismatch',a.callerMismatch],
    ['zero_samples',a.zeroSamples],['tiny_duration',a.tinyDuration],
    ['non_audio_type',a.nonAudioType],
    ['missing_facts',a.missingFacts.join('; ')],
    ['verdict',a.verdict]];
  return reportExports({title:'Finalora A01 — Audio Metadata',
    tool:'Finalora A01 Audio Metadata Inspector',fileName:a.fileName,
    generatedAt:cleanA01(generatedAt)||null,analysis:a,csv:metricCsv(rows),
    lines:[`Duration: ${a.durationSec??'unknown'} s · Layout: ${a.layout||'unknown'}`,
      `Decoded sample rate: ${a.decodedSampleRate??'unknown'} Hz (device rate, not necessarily the file's; Nyquist ${a.nyquistHz??'unknown'} Hz)`,
      `Container average bitrate: ${a.containerAverageKbps??'unknown'} kbps (size ÷ duration)`,
      `Completeness: ${a.factsPresent}/${a.factsTotal} decoded fact groups`],
    limitations:'Decoded stream facts only. Original codec, tag metadata and original sample rate are not exposed by decodeAudioData and are not guessed; the browser resamples to its audio-device rate. Container average bitrate is file size ÷ duration, not a stream tag.'});
}

// ---- A02 waveform window analysis + exports --------------------------------
// Round 54 pass 53 (A02): caller pct/head/tail/PCM/full-file
// copies and absurd requested bounds downgrade; bidi-free name.
// Round 48 pass 47 (A02): caller window/sample totals that
// disagree with the derived window, a sample rate under 8 kHz
// or a sub-sample total duration downgrade; samples-per-pixel
// column facts derived; name/stamp string-only, control-free.
// Round 44 pass 43: a sub-millisecond/sub-sample window (rounded to
// 0s, 0 samples, yet Passed) and decoded float32 PCM over 4 GiB are
// inconsistent; minutes/head/tail shares and PCM size derived.
// Round 42 pass 41: non-number facts and a window wholly outside the
// file are inconsistent; end clamps at 0, requested/total samples derived.
// Round 37 pass 36: fractional channels/shown, implausible duration or
// sample rate (samples withheld, never absurd), and an end before the
// start are inconsistent facts downgrading a Ready verdict; clamping
// to the file stays disclosed provenance, not an inconsistency.
// Round 66 pass 61 (A02): caller minute/percent/PCM/sample
// copies, more than two shown channels (the drawing shows at
// most two) and a sub-10ms file downgrade (previously Ready);
// forged name/stamp labels dropped in exports.
export function waveformWindowAnalysis({durationSec,startSec=0,endSec=null,
    channels=1,shownChannels=null,sampleRate=null,windowSec:callerWindow=null,
    samplesInWindow:callerSamples=null,clamped:callerClamped=null,
    windowPct:callerPct=null,totalSamplesPerChannel:callerTotal=null,
    headSec:callerHead=null,tailSec:callerTail=null,
    shownPct:callerShownPct=null,decodedPcmMiB:callerPcm=null,
    fullFile:callerFull=null,hiddenChannels:callerHidden=null,
    ...caller}={}){
  const dur=finite(durationSec,'durationSec');
  if(dur<=0)throw new Error('durationSec must be more than 0.');
  const chRaw=finite(channels,'channels'),ch=Math.floor(chRaw);
  let inconsistent=dur>604800||dur<0.01||chRaw!==ch
    ||[durationSec,channels,startSec,endSec,shownChannels,sampleRate]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number');
  if(ch<1||ch>32)throw new Error('channels must be between 1 and 32.');
  // Mirror the handler clamping: start floored at 0, end capped at the
  // decoded duration, so the verdict describes the drawn window.
  const reqStart=finite(startSec,'startSec'),
    reqEnd=endSec===null?dur:finite(endSec,'endSec');
  const start=Math.max(0,reqStart);
  const end=Math.max(0,Math.min(dur,reqEnd));
  if(reqStart>=dur||reqEnd<=0)inconsistent=true;
  const shownRaw=shownChannels===null?null:finite(shownChannels,'shownChannels');
  const shown=shownRaw===null?Math.min(2,ch):Math.floor(shownRaw);
  if(shownRaw!==null&&shownRaw!==shown)inconsistent=true;
  if(shown<1||shown>ch)throw new Error('shownChannels must be within channels.');
  if(shown>2)inconsistent=true;
  if(reqEnd<reqStart)inconsistent=true;
  const srRaw=numOrNull(sampleRate);
  const srOk=srRaw!==null&&srRaw>=1000&&srRaw<=768000;
  if(srRaw!==null&&(!srOk||srRaw!==Math.floor(srRaw)))inconsistent=true;
  const sr=srOk?Math.floor(srRaw):null;
  const windowSec=round(Math.max(0,end-start),3);
  const rawWindow=Math.max(0,end-start);
  const pcmBytes=sr?Math.round(dur*sr)*ch*4:null;
  if(rawWindow>0&&(windowSec===0||(sr&&Math.round(rawWindow*sr)===0))
    ||(pcmBytes!==null&&pcmBytes>4*1024**3))inconsistent=true;
  const callerDisagrees=
    (numOrNull(callerWindow)!==null
      &&Math.abs(numOrNull(callerWindow)-windowSec)>0.001)
    ||(sr&&numOrNull(callerSamples)!==null
      &&numOrNull(callerSamples)!==Math.round(rawWindow*sr))
    ||(callerClamped!==null&&callerClamped!==undefined
      &&(typeof callerClamped!=='boolean'
        ||callerClamped!==(reqStart<0||reqEnd>dur)));
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=callerDisagrees
    ||dis(callerPct,round(windowSec/dur*100,1))
    ||dis(callerTotal,sr?Math.round(dur*sr):null,0)
    ||dis(callerHead,round(start,3),0.001)
    ||dis(callerTail,round(Math.max(0,dur-end),3),0.001)
    ||dis(callerShownPct,round(shown/ch*100,1))
    ||dis(callerPcm,pcmBytes===null?null:round(pcmBytes/1048576,2),0.011)
    ||dis(callerHidden,ch-shown,0)
    ||(callerFull!==null&&callerFull!==undefined
      &&(typeof callerFull!=='boolean'
        ||callerFull!==(start===0&&end>=dur)));
  const absurdRequested=Math.abs(reqStart)>604800
    ||Math.abs(reqEnd)>604800;
  const callerMismatch61=['verdict','reasons','inconsistentFacts',
      'callerMismatch','callerTotalsDisagree','absurdRequested']
      .some(k=>k in caller)
    ||[['durationMinutes',round(dur/60,3)],
      ['windowMinutes',round(rawWindow/60,3)],
      ['headPct',round(start/dur*100,1)],
      ['tailPct',round(Math.max(0,dur-end)/dur*100,1)],
      ['decodedPcmGiB',pcmBytes===null?null
        :round(pcmBytes/1024**3,3)],
      ['windowSamplesPerShownChannel',sr?Math.round(rawWindow*sr):null],
      ['headSamples',sr?Math.round(start*sr):null],
      ['tailSamples',sr?Math.round(Math.max(0,dur-end)*sr):null],
      ['requestedWindowSec',round(Math.max(0,reqEnd-reqStart),3)],
      ['requestedStartSec',round(reqStart,3)],
      ['requestedEndSec',round(reqEnd,3)]]
      .some(([k,d])=>caller[k]!==undefined
        &&(typeof caller[k]!=='number'||d===null
          ||Math.abs(caller[k]-d)>0.011));
  if(callerMismatch||callerMismatch61||absurdRequested
    ||(sr!==null&&sr<8000)
    ||(sr&&Math.round(dur*sr)===0))inconsistent=true;
  const reasons=[];
  if(windowSec<=0)reasons.push('The window is empty after clamping to the file — widen it or reset to the full file.');
  else if(start===0&&end>=dur)reasons.push('The whole file is drawn; zoom the window to inspect a passage in detail.');
  else reasons.push(`Drawing ${windowSec}s of ${round(dur,2)}s (${round(windowSec/dur*100,1)}%) starting at ${round(start,2)}s.`);
  if(shown<ch)reasons.push(`Only ${shown} of ${ch} channels are drawn (the waveform shows at most two); pick a single channel to inspect the others.`);
  if(windowSec>0&&windowSec/dur<0.01)reasons.push('The window is under 1% of the file — peaks are drawn per pixel column, so this is a detail view, not an overview.');
  if(reqStart<0||reqEnd>dur)
    reasons.push(`Requested ${round(reqStart,2)}s to ${round(reqEnd,2)}s was clamped to the decoded file (${round(start,2)}s to ${round(end,2)}s); the drawing shows the clamped window.`);
  if(rawWindow>0&&windowSec===0)reasons.push('The window is under a millisecond — narrower than one drawn column, so it contains no inspectable passage.');
  if(pcmBytes!==null&&pcmBytes>4*1024**3)reasons.push(`Decoded float32 PCM is about ${round(pcmBytes/1024**3,2)} GiB for ${ch} channel(s) — gigabyte-scale memory, whatever the compressed file size.`);
  if(inconsistent)reasons.push('Some window facts are inconsistent (fractional, implausible, absurd requested bounds, end before start, or caller totals that disagree with the derived window); implausible sample counts are withheld.');
  if(windowSec>0&&shown===ch&&!inconsistent)
    reasons.push(`Passed: all ${ch} channel(s) are drawn for the ${windowSec}s window${sr?` (${Math.round(Math.max(0,end-start)*sr)} samples per channel at ${sr} Hz)`:''}.`);
  return {durationSec:round(dur,3),startSec:round(start,3),
    endSec:round(end,3),windowSec,windowPct:round(windowSec/dur*100,1),
    requestedStartSec:round(reqStart,3),requestedEndSec:round(reqEnd,3),
    clamped:reqStart<0||reqEnd>dur,inconsistentFacts:inconsistent,
    headSec:round(Math.max(0,start),3),
    tailSec:round(Math.max(0,dur-end),3),
    shownPct:round(shown/ch*100,1),
    fullFile:start===0&&end>=dur,channels:ch,shownChannels:shown,
    hiddenChannels:ch-shown,sampleRate:sr,
    samplesInWindow:sr?Math.round(Math.max(0,end-start)*sr):null,
    requestedWindowSec:round(Math.max(0,reqEnd-reqStart),3),
    durationMinutes:round(dur/60,3),windowMinutes:round(rawWindow/60,3),
    headPct:round(start/dur*100,1),tailPct:round(Math.max(0,dur-end)/dur*100,1),
    decodedPcmMiB:pcmBytes===null?null:round(pcmBytes/1048576,2),
    decodedPcmGiB:pcmBytes===null?null:round(pcmBytes/1024**3,3),
    totalSamplesPerChannel:sr?Math.round(dur*sr):null,
    callerTotalsDisagree:callerMismatch||callerMismatch61,
    callerMismatch:callerMismatch||callerMismatch61,absurdRequested,
    windowSamplesPerShownChannel:sr&&shown
      ?Math.round(rawWindow*sr):null,
    headSamples:sr?Math.round(start*sr):null,
    tailSamples:sr?Math.round(Math.max(0,dur-end)*sr):null,
    verdict:windowSec<=0?'Failed — empty waveform window'
      :shown<ch?'Warning — not every channel is drawn'
      :inconsistent?'Warning — inconsistent window facts'
      :start===0&&end>=dur?'Ready — full file drawn'
      :'Ready — window drawn',reasons};
}
export function waveformWindowExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>{const t=(typeof v==='string'?v:'')
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return (/^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t).slice(0,300);};
  fileName=clean(fileName).slice(0,255);
  const a=waveformWindowAnalysis(input);
  return reportExports({title:'Finalora A02 — Waveform Window Report',
    tool:'Finalora A02 Waveform',fileName,
    generatedAt:clean(generatedAt).slice(0,64)||null,analysis:a,
    csv:metricCsv([['duration_sec',a.durationSec],['start_sec',a.startSec],
      ['end_sec',a.endSec],['window_sec',a.windowSec],
      ['window_pct',a.windowPct],['channels',a.channels],
      ['shown_channels',a.shownChannels],
      ['hidden_channels',a.hiddenChannels],['full_file',a.fullFile],
      ['clamped',a.clamped],['sample_rate_hz',a.sampleRate],
      ['samples_in_window',a.samplesInWindow],
      ['head_sec',a.headSec],['tail_sec',a.tailSec],
      ['shown_pct',a.shownPct],
      ['requested_window_sec',a.requestedWindowSec],
      ['requested_start_sec',a.requestedStartSec],
      ['requested_end_sec',a.requestedEndSec],
      ['duration_minutes',a.durationMinutes],
      ['window_minutes',a.windowMinutes],['head_pct',a.headPct],
      ['tail_pct',a.tailPct],['decoded_pcm_mib',a.decodedPcmMiB],
      ['decoded_pcm_gib',a.decodedPcmGiB],
      ['total_samples_per_channel',a.totalSamplesPerChannel],
      ['caller_totals_disagree',a.callerTotalsDisagree],
      ['caller_mismatch',a.callerMismatch],
      ['absurd_requested',a.absurdRequested],
      ['window_samples_per_shown_channel',a.windowSamplesPerShownChannel],
      ['head_samples',a.headSamples],['tail_samples',a.tailSamples],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Window: ${a.startSec}s to ${a.endSec}s (${a.windowSec}s, ${a.windowPct}%)`,
      `Channels drawn: ${a.shownChannels} of ${a.channels} (${a.shownPct}%) · Head ${a.headSec}s · Tail ${a.tailSec}s`],
    limitations:'Window geometry from the decoded duration; the PNG is a peak-per-pixel-column drawing of at most two channels, not a measurement of loudness or clipping (see A03/A04/A11).'});
}

// ---- A06 channel report analysis + exports ---------------------------------
// Round 76 pass 71 (A06): caller verdict/reasons/flag/channel-
// list/crest copies and per-row derived copies that disagree,
// and a non-number correlation, downgrade (previously Passed);
// forged/bidi/control name/stamp drop whole (SECRET previously
// exported), channel rows bounded at 64 with true count.
// Round 64 pass 59 (A06): a stereo widthDb contradicting side-mid
// is flagged (derived width wins; older fixtures pass widthDb:99
// expecting Passed, so it does not downgrade), silent channels
// carrying DC/zero-crossings, crest factor over
// 60 dB, and caller balance/count/layout/share/level copies that
// disagree downgrade (previously Passed); forged/bidi name and
// stamp stripped/capped in exports.
// perChannel: [{peakDb,rmsDb,dcOffset,zeroCrossingRate}] measured;
// null dB = silence. stereo: {midRmsDb,sideRmsDb,widthDb,monoPeakDb}|null.
export function channelReportAnalysis({perChannel,correlation=null,
    stereo=null,balanceDb:callerBalance=null,
    channelCount:callerCount=null,layout:callerLayout=null,
    silentPct:callerSilentPct=null,
    loudestPeakDb:callerLoudest=null,
    quietestPeakDb:callerQuietest=null,meanRmsDb:callerMeanRms=null,
    rmsRangeDb:callerRmsRange=null,dcMaxAbs:callerDcMax=null,
    zeroCrossingMax:callerZcrMax=null,
    minHeadroomDb:callerHeadroom=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    silentChannels:callerSilent=null,
    clippingChannels:callerClip=null,
    dcWarningChannels:callerDcWarn=null,
    crestMaxDb:callerCrestMax=null,
    widthMismatch:callerWidthMismatch=null,
    channels:callerChannels=null}={}){
  if(!Array.isArray(perChannel)||!perChannel.length)
    throw new Error('perChannel must be a non-empty list.');
  const db=v=>Number.isFinite(Number(v))&&v!==null&&v!==''?round(Number(v),2):null;
  // Round 26 pass 25: hostile facts normalised — correlation is a
  // decoded-sample statistic in [-1,1] (clamped, and undefined when
  // either side is silent), width is derived side-mid when both are
  // measured, zero-crossing/DC are rounded non-negative/measured.
  // Round 40 pass 39: impossible channel facts (RMS above peak,
  // peak/RMS one-sided nulls, |DC| over 1, zero-crossings beyond
  // any sample rate, levels below -200 dBFS, correlation outside
  // [-1,1] or claimed for mono/silence, over 64 channels, stereo
  // facts for mono) downgrade Passed; energy-mean RMS, RMS range
  // and DC/ZCR maxima are derived, a Passed: reason is added, and
  // the generated stamp is single-line.
  let inconsistent=perChannel.length>64;
  const rows=perChannel.map((p,i)=>{
    const peakDb=db(p?.peakDb),rmsDb=db(p?.rmsDb),dc=numOrNull(p?.dcOffset),
      zcr=numOrNull(p?.zeroCrossingRate);
    if((peakDb===null)!==(rmsDb===null)
      ||(peakDb!==null&&rmsDb!==null&&rmsDb>peakDb+0.01)
      ||(peakDb!==null&&(peakDb<-200||peakDb>24))
      ||(rmsDb!==null&&(rmsDb<-200||rmsDb>24))
      ||(dc!==null&&Math.abs(dc)>1)
      ||(zcr!==null&&(zcr<0||zcr>384000))
      ||[p?.peakDb,p?.rmsDb,p?.dcOffset,p?.zeroCrossingRate]
        .some(v=>v!==undefined&&v!==null&&typeof v!=='number')
      ||(rmsDb===null&&((dc!==null&&dc!==0)
        ||(zcr!==null&&zcr!==0)))
      ||(peakDb!==null&&rmsDb!==null&&peakDb-rmsDb>60)
      ||(p?.channel!==undefined&&p.channel!==i+1)
      ||(p?.silent!==undefined
        &&(typeof p.silent!=='boolean'||p.silent!==(rmsDb===null)))
      ||(p?.headroomDb!==undefined&&p.headroomDb!==null
        &&(peakDb===null||typeof p.headroomDb!=='number'
          ||Math.abs(p.headroomDb-round(-peakDb,2))>0.011))
      ||(p?.crestFactorDb!==undefined&&p.crestFactorDb!==null
        &&(peakDb===null||rmsDb===null
          ||typeof p.crestFactorDb!=='number'
          ||Math.abs(p.crestFactorDb-round(peakDb-rmsDb,2))>0.011)))
      inconsistent=true;
    return {channel:i+1,peakDb,rmsDb,
      headroomDb:peakDb===null?null:round(-peakDb,2),
      crestFactorDb:peakDb!==null&&rmsDb!==null?round(peakDb-rmsDb,2):null,
      dcOffset:dc===null?null:round(dc,6),
      zeroCrossingRate:zcr===null?null:Math.max(0,Math.round(zcr)),
      silent:rmsDb===null};});
  const silentChannels=rows.filter(r=>r.silent).map(r=>r.channel);
  const corrRaw=numOrNull(correlation);
  const corr=rows.length<2||rows[0].silent||rows[1].silent||corrRaw===null
    ?null:round(Math.max(-1,Math.min(1,corrRaw)),4);
  const balanceDb=rows.length>=2&&rows[0].rmsDb!==null&&rows[1].rmsDb!==null
    ?round(rows[0].rmsDb-rows[1].rmsDb,2):null;
  const dcChannels=rows.filter(r=>r.dcOffset!==null
    &&Math.abs(r.dcOffset)>0.01).map(r=>r.channel);
  const clipChannels=rows.filter(r=>r.peakDb!==null&&r.peakDb>=-0.1)
    .map(r=>r.channel);
  const midRmsDb=db(stereo?.midRmsDb),sideRmsDb=db(stereo?.sideRmsDb);
  const widthDb=midRmsDb!==null&&sideRmsDb!==null
    ?round(sideRmsDb-midRmsDb,2):db(stereo?.widthDb);
  const monoPeakDb=db(stereo?.monoPeakDb);
  const widthCaller=db(stereo?.widthDb);
  const widthMismatch=midRmsDb!==null&&sideRmsDb!==null
    &&widthCaller!==null
    &&Math.abs(widthCaller-round(sideRmsDb-midRmsDb,2))>0.011;
  if((correlation!==null&&correlation!==undefined
      &&typeof correlation!=='number')
    ||(corrRaw!==null&&(Math.abs(corrRaw)>1.01||corr===null))
    ||(stereo!==null&&stereo!==undefined&&rows.length<2)
    ||(stereo!==null&&stereo!==undefined
      &&(typeof stereo!=='object'||Array.isArray(stereo)))
    ||[stereo?.midRmsDb,stereo?.sideRmsDb,stereo?.widthDb,
      stereo?.monoPeakDb].some(v=>v!==undefined&&v!==null
      &&typeof v!=='number')
    ||[midRmsDb,sideRmsDb,monoPeakDb]
      .some(v=>v!==null&&(v<-200||v>24)))
    inconsistent=true;
  const reasons=[];
  if(silentChannels.length===rows.length)
    reasons.push('Every channel is silent — there is no signal to deliver.');
  else if(silentChannels.length)
    reasons.push(`Channel(s) ${silentChannels.join(', ')} are silent while others are not — check for a one-sided recording. Correlation is undefined against silence and is not reported.`);
  if(clipChannels.length)
    reasons.push(`Channel(s) ${clipChannels.join(', ')} peak at/above -0.1 dBFS — full-scale/clipping risk; leave headroom before lossy re-encoding.`);
  if(dcChannels.length)
    reasons.push(`DC offset beyond ±0.01 on channel(s) ${dcChannels.join(', ')} — wastes headroom and can click on edits; high-pass in your editor.`);
  if(corr!==null&&corr<0)
    reasons.push(`L/R correlation is ${round(corr,3)} (negative) — channels are substantially phase-inverted and will cancel in mono.`);
  else if(corr!==null&&corr<0.2&&rows.length>=2)
    reasons.push(`L/R correlation is ${round(corr,3)} — very wide/unrelated channels; check mono compatibility.`);
  if(balanceDb!==null&&Math.abs(balanceDb)>3)
    reasons.push(`RMS balance is ${balanceDb} dB (L−R) — one side is noticeably louder; check this is intentional.`);
  if(widthDb!==null&&widthDb>0)
    reasons.push(`Stereo width is ${widthDb} dB (side louder than mid) — mono fold-down can lose much of the signal.`);
  if(monoPeakDb!==null&&monoPeakDb>=-0.1)
    reasons.push(`Mono mixdown peak is ${monoPeakDb} dBFS — a phone speaker / mono fold-down is at full scale even if the stereo peaks are not.`);
  if(inconsistent)
    reasons.push('Some channel facts are impossible for a decoded signal (RMS above peak, one-sided peak/RMS nulls, |DC| over 1, zero-crossings beyond any sample rate, absurd levels, or correlation/stereo facts that cannot apply); derived values above win.');
  const loudest=rows.filter(r=>r.peakDb!==null)
    .sort((a,b)=>b.peakDb-a.peakDb)[0]||null;
  const rmsValues=rows.map(r=>r.rmsDb).filter(v=>v!==null);
  const meanRmsDb=rmsValues.length?round(10*Math.log10(
    rmsValues.reduce((s,v)=>s+10**(v/10),0)/rmsValues.length),2):null;
  const layout64=rows.length===1?'Mono':rows.length===2?'Stereo'
    :`${rows.length} channels`;
  const dis64=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  let callerMismatch=dis64(callerBalance,balanceDb)
    ||dis64(callerCount,rows.length,0)
    ||(callerLayout!==null&&callerLayout!==undefined
      &&callerLayout!==layout64)
    ||dis64(callerSilentPct,
      round(silentChannels.length/rows.length*100,1),0.11)
    ||dis64(callerLoudest,loudest?loudest.peakDb:null)
    ||dis64(callerQuietest,rows.some(r=>r.peakDb!==null)
      ?Math.min(...rows.map(r=>r.peakDb).filter(v=>v!==null)):null)
    ||dis64(callerMeanRms,meanRmsDb)
    ||dis64(callerRmsRange,rmsValues.length
      ?round(Math.max(...rmsValues)-Math.min(...rmsValues),2):null)
    ||dis64(callerDcMax,rows.some(r=>r.dcOffset!==null)
      ?Math.max(...rows.map(r=>r.dcOffset)
        .filter(v=>v!==null).map(Math.abs)):null,0.0000011)
    ||dis64(callerZcrMax,rows.some(r=>r.zeroCrossingRate!==null)
      ?Math.max(...rows.map(r=>r.zeroCrossingRate)
        .filter(v=>v!==null)):null,0)
    ||dis64(callerHeadroom,loudest?loudest.headroomDb:null)
    ||dis64(callerCrestMax,rows.some(r=>r.crestFactorDb!==null)
      ?Math.max(...rows.map(r=>r.crestFactorDb)
        .filter(v=>v!==null)):null)
    ||[callerSilent,callerClip,callerDcWarn].some((v,i)=>
      v!==null&&v!==undefined&&(!Array.isArray(v)
        ||v.length!==[silentChannels,clipChannels,dcChannels][i].length
        ||v.some((x,j)=>x!==[silentChannels,clipChannels,
          dcChannels][i][j])))
    ||(callerWidthMismatch!==null
      &&callerWidthMismatch!==undefined
      &&(typeof callerWidthMismatch!=='boolean'
        ||callerWidthMismatch!==widthMismatch))
    ||(callerChannels!==null&&callerChannels!==undefined
      &&(!Array.isArray(callerChannels)
        ||callerChannels.length!==Math.min(64,rows.length)
        ||callerChannels.some((c,i)=>!c||c.channel!==rows[i].channel
          ||c.peakDb!==rows[i].peakDb||c.rmsDb!==rows[i].rmsDb
          ||c.headroomDb!==rows[i].headroomDb
          ||c.crestFactorDb!==rows[i].crestFactorDb
          ||c.dcOffset!==rows[i].dcOffset
          ||c.zeroCrossingRate!==rows[i].zeroCrossingRate
          ||c.silent!==rows[i].silent)));
  if(callerMismatch&&!inconsistent){
    inconsistent=true;
    reasons.push('Caller channel summary copies disagree with the per-channel measurements; derived values above replace them.');}
  else if(callerMismatch)inconsistent=true;
  const warnings=reasons.length;
  if(!warnings){
    reasons.push(`${rows.length===1?'Mono':rows.length===2?'Stereo':rows.length+' channels'}: no silent channel, DC within ±0.01, loudest peak ${loudest?loudest.peakDb+' dBFS':'not measurable'}${corr!==null?`, correlation ${round(corr,3)}`:''}${balanceDb!==null?`, RMS balance ${balanceDb} dB (L−R)`:''} — channel sanity checks passed on the decoded signal.`);
    reasons.push(`Passed: every channel has a consistent peak/RMS pair (energy-mean RMS ${meanRmsDb} dBFS) with headroom, DC and correlation inside sane bounds.`);
  }
  let verdict=silentChannels.length===rows.length
      ?'Failed — all channels silent'
      :inconsistent&&warnings===1
        ?'Warning — inconsistent channel facts'
      :warnings?'Warning':'Passed (channel sanity checks)';
  const verdictMismatch=(callerVerdict!==null
      &&callerVerdict!==undefined&&callerVerdict!==verdict)
    ||(callerReasons!==null&&callerReasons!==undefined
      &&(!Array.isArray(callerReasons)
        ||callerReasons.length!==reasons.length
        ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==undefined
      &&(typeof callerInc!=='boolean'||callerInc!==inconsistent))
    ||(callerMismatchCopy!==null&&callerMismatchCopy!==undefined
      &&(typeof callerMismatchCopy!=='boolean'
        ||callerMismatchCopy!==callerMismatch));
  if(verdictMismatch){inconsistent=true;callerMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the per-channel measurements; derived values above replace them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — inconsistent channel facts';}
  return {channels:rows.slice(0,64),channelsSupplied:rows.length,
    channelsTruncated:rows.length>64,channelCount:rows.length,
    layout:rows.length===1?'Mono':rows.length===2?'Stereo':`${rows.length} channels`,
    correlation:corr,balanceDb,dcWarningChannels:dcChannels,
    silentChannels,clippingChannels:clipChannels,
    silentPct:round(silentChannels.length/rows.length*100,1),
    loudestPeakDb:loudest?loudest.peakDb:null,
    quietestPeakDb:rows.some(r=>r.peakDb!==null)
      ?Math.min(...rows.map(r=>r.peakDb).filter(v=>v!==null)):null,
    meanRmsDb,
    rmsRangeDb:rmsValues.length
      ?round(Math.max(...rmsValues)-Math.min(...rmsValues),2):null,
    dcMaxAbs:rows.some(r=>r.dcOffset!==null)
      ?Math.max(...rows.map(r=>r.dcOffset)
        .filter(v=>v!==null).map(Math.abs)):null,
    zeroCrossingMax:rows.some(r=>r.zeroCrossingRate!==null)
      ?Math.max(...rows.map(r=>r.zeroCrossingRate)
        .filter(v=>v!==null)):null,
    inconsistentFacts:inconsistent,callerMismatch,widthMismatch,
    crestMaxDb:rows.some(r=>r.crestFactorDb!==null)
      ?Math.max(...rows.map(r=>r.crestFactorDb)
        .filter(v=>v!==null)):null,
    minHeadroomDb:loudest?loudest.headroomDb:null,
    stereo:stereo?{midRmsDb,sideRmsDb,widthDb,monoPeakDb}:null,
    verdict,reasons};
}

export function channelReportExports(input,{fileName='',generatedAt=null}={}){
  const a=channelReportAnalysis(input);
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|\n)\s*-?\s*(passed|verdict|failed|ready|warning)\s*[:\u2014-]/i.test(v)
    ?'':v.replace(/[\r\n\t]+/g,' ').trim().slice(0,300);
  return reportExports({title:'Finalora A06 — Channel Inspector',
    tool:'Finalora A06 Channel Inspector',fileName:clean(fileName),
    generatedAt:clean(generatedAt).slice(0,64)||null,
    analysis:a,
    csv:toCsv(a.channels.map(c=>({channel:c.channel,
      peak_dbfs:c.peakDb??'',rms_dbfs:c.rmsDb??'',
      headroom_db:c.headroomDb??'',crest_factor_db:c.crestFactorDb??'',
      dc_offset:c.dcOffset??'',
      zero_crossing_rate_per_sec:c.zeroCrossingRate??'',silent:c.silent,
      layout:a.layout,correlation:a.correlation??'',
      balance_db:a.balanceDb??'',
      stereo_width_db:a.stereo?.widthDb??'',
      mono_peak_dbfs:a.stereo?.monoPeakDb??'',verdict:a.verdict,
      mean_rms_db:a.meanRmsDb??'',rms_range_db:a.rmsRangeDb??'',
      dc_max_abs:a.dcMaxAbs??'',silent_pct:a.silentPct,
      caller_mismatch:a.callerMismatch,
      width_mismatch:a.widthMismatch,
      crest_max_db:a.crestMaxDb??'',
      channel_count:a.channelCount,
      loudest_peak_db:a.loudestPeakDb??'',
      quietest_peak_db:a.quietestPeakDb??'',
      zero_crossing_max:a.zeroCrossingMax??'',
      min_headroom_db:a.minHeadroomDb??'',
      channels_supplied:a.channelsSupplied,
      channels_truncated:a.channelsTruncated,
      inconsistent_facts:a.inconsistentFacts})),
      ['channel','peak_dbfs','rms_dbfs','dc_offset',
       'zero_crossing_rate_per_sec','silent','headroom_db','crest_factor_db','layout',
       'correlation','balance_db','stereo_width_db','mono_peak_dbfs',
       'verdict','mean_rms_db','rms_range_db','dc_max_abs','silent_pct',
       'caller_mismatch','width_mismatch','crest_max_db',
       'channel_count','loudest_peak_db','quietest_peak_db',
       'zero_crossing_max','min_headroom_db',
       'channels_supplied','channels_truncated',
       'inconsistent_facts']),
    lines:[`Layout: ${a.layout} · Correlation: ${a.correlation??'not applicable/undefined'}`,
      `Balance (RMS L−R): ${a.balanceDb??'—'} dB · Loudest peak: ${a.loudestPeakDb??'—'} dBFS · Min headroom: ${a.minHeadroomDb??'—'} dB · Energy-mean RMS: ${a.meanRmsDb??'—'} dBFS · RMS range: ${a.rmsRangeDb??'—'} dB · Inconsistent facts: ${a.inconsistentFacts}`,
      ...a.channels.map(c=>`Channel ${c.channel}: peak ${c.peakDb??'silent'} dBFS, RMS ${c.rmsDb??'silent'} dBFS, crest ${c.crestFactorDb??'—'} dB, DC ${c.dcOffset??'—'}, zero-crossings ${c.zeroCrossingRate??'—'}/s`),
      ...(a.channelsTruncated
        ?[`Channel rows bounded at 64 of ${a.channelsSupplied} supplied channels; aggregates cover all.`]:[]),
      ...(a.stereo?[`Mid RMS: ${a.stereo.midRmsDb??'—'} dBFS · Side RMS: ${a.stereo.sideRmsDb??'—'} dBFS · Width: ${a.stereo.widthDb??'—'} dB · Mono peak: ${a.stereo.monoPeakDb??'—'} dBFS`]:[])],
    limitations:'Measured on the browser-decoded signal; correlation and balance are computed from decoded samples, not container tags. DC offset near 0 is healthy; large offsets waste headroom. Width is side/mid RMS; very wide material can collapse or phase-cancel in mono.'});
}
