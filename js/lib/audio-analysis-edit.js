// Audio Studio edit/convert analysis helpers (A07/A08/A09/A10; Round 30 lazy
// split of analysis-audio.js, moved verbatim; measured facts only,
// Node-testable, no browser globals). Dynamically imported by
// tools/audio.js on file pick; see analysis-audio.js barrel.
import {finite,round,numOrNull,metricCsv,reportExports} from './analysis-shared.js';
// Round 27 pass 26 helpers: hostile caller facts are normalised, never
// trusted (counts whole/non-negative, names single-line).
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const countOrNull=v=>{const n=numOrNull(v);return n===null||n<0?null:Math.floor(n);};

// ---- Round 17 pass 16: A07 normalize + A08 trim --------------------------
// Thinnest remaining audio handlers (live plans, no verdict/exports).
// Peak/RMS/selection facts are measured by the caller; peak normalization
// is never presented as loudness matching.
// Round 46 pass 45 (A07): non-number peak/RMS/target/caller facts
// (strings/booleans previously coerced to a Ready plan), a caller
// warning that forges Passed:/Verdict: reason lines are fixed
// (peak-only Ready keeps no Passed: reason, round-31 decision);
// RMS linear
// facts derived, name/stamp string-only single-line in exports.
// Round 53 pass 52 (A07): caller crest/headroom/linear-gain copies
// that disagree with the derived plan and a bidi-bearing warning
// or name/stamp downgrade/strip (previously Ready, bidi exported
// raw); caller-derived mismatch derived.
// Round 59 pass 58 (A07): caller amplitude/noise-floor/linear
// peak-RMS copies that disagree and a forged/over-long warning
// downgrade (previously Ready); forged name/stamp stripped.
// Round 70 pass 65 (A07): caller verdict/reasons/flag copies and
// peak-headroom/gain-abs/boost-cut/result-crest/RMS-share copies
// that disagree downgrade (previously Ready); a forged/bidi/
// over-long warning is dropped whole, never quoted in reasons
// (its text previously exported), a peak/RMS at or below
// -120 dBFS is inconsistent, silent reasons no longer quote a
// null peak/gain, and forged/bidi name/stamp drop whole.
export function normalizeAnalysis({peakDb=null,rmsDb=null,silent=null,
    targetDb,gainDb=null,resultPeakDb=null,resultRmsDb=null,
    direction=null,warning=null,crestFactorDb=null,headroomDb=null,
    gainLinear=null,gain:callerGain=null,
    amplitudeChangePct:callerAmp=null,
    noiseFloorRiseDb:callerNoise=null,peakLinear:callerPeakLin=null,
    resultPeakLinear:callerResPeakLin=null,
    rmsLinear:callerRmsLin=null,
    resultRmsLinear:callerResRmsLin=null,...caller}={}){
  const target=finite(targetDb,'targetDb');
  const typeBad=typeof targetDb!=='number'
    ||(peakDb!==null&&peakDb!==undefined&&typeof peakDb!=='number')
    ||(rmsDb!==null&&rmsDb!==undefined&&typeof rmsDb!=='number')
    ||[gainDb,resultPeakDb,resultRmsDb,crestFactorDb,headroomDb,
      gainLinear,callerGain,callerAmp,callerNoise,callerPeakLin,
      callerResPeakLin,callerRmsLin,callerResRmsLin].some(v=>v!==null
      &&v!==undefined&&typeof v!=='number')
    ||(silent!==null&&silent!==undefined&&typeof silent!=='boolean')
    ||(direction!==null&&direction!==undefined
      &&typeof direction!=='string')
    ||(warning!==null&&warning!==undefined&&typeof warning!=='string');
  if(target<-24||target>0)throw new Error('targetDb must be between -24 and 0.');
  // Measured peak decides silence; gain/result/direction are derived
  // from peak+target, never trusted from the caller.
  const peak=numOrNull(peakDb),rms=numOrNull(rmsDb);
  const isSilent=peak===null;
  const gain=isSilent?null:round(target-peak,2);
  const resultPeak=isSilent?null:target;
  const crestOk=!isSilent&&rms!==null&&rms<=peak;
  const resultRms=crestOk?round(rms+gain,2):null;
  const dir=isSilent||Math.abs(gain)<=0.05?'none':gain>0?'up':'down';
  // Round 31 pass 30: impossible orderings (peak/RMS above 0 dBFS,
  // RMS above peak, implausibly deep peak) are flagged and downgrade
  // the verdict instead of passing silently; amplitude change and
  // noise-floor rise are derived from the gain, passed-reason added.
  // Round 38 pass 37: caller gain/result/direction/silent flags are
  // cross-checked against the derived plan (a lying gain previously
  // passed Ready), absurdly deep peak/RMS (<-120 dBFS, minting a
  // +999 dB gain) and RMS without a peak are inconsistent.
  const near=(v,derived)=>v===null||v===undefined
    ||(numOrNull(v)!==null&&derived!==null
      &&Math.abs(numOrNull(v)-derived)<=0.1);
  const lin=gain===null?null:10**(gain/20);
  const nearLin=v=>v===null||v===undefined
    ||(numOrNull(v)!==null&&lin!==null
      &&Math.abs(numOrNull(v)-lin)<=Math.max(0.01,lin*0.01));
  const nearVal=(v,d,tol)=>v===null||v===undefined
    ||(numOrNull(v)!==null&&d!==null&&Math.abs(numOrNull(v)-d)<=tol);
  const linOf=db=>db===null?null:10**(db/20);
  const derivedBad=!near(crestFactorDb,crestOk?peak-rms:null)
    ||!near(headroomDb,isSilent?null:-target)
    ||!nearLin(gainLinear)||!nearLin(callerGain)
    ||!nearVal(callerAmp,gain===null?null:(lin-1)*100,
      Math.max(0.11,Math.abs((lin??1)-1)*1))
    ||!near(callerNoise,gain===null?null:Math.max(0,gain))
    ||!nearVal(callerPeakLin,linOf(isSilent?null:peak),0.0011)
    ||!nearVal(callerResPeakLin,linOf(isSilent?null:target),0.0011)
    ||!nearVal(callerRmsLin,crestOk?linOf(rms):null,0.0011)
    ||!nearVal(callerResRmsLin,linOf(resultRms),0.0011);
  const peakHeadroomDb=isSilent?null:round(-peak,2);
  const gainAbsDb=gain===null?null:round(Math.abs(gain),2);
  const rmsToPeakPct=crestOk?round(10**((rms-peak)/20)*100,2):null;
  const dis65=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerCopyBad=['verdict','reasons','inconsistentFacts',
      'callerMismatch','callerDerivedMismatch','warningSanitized',
      'measurementsInconsistent','callerFactsConsistent']
      .some(k=>k in caller)
    ||dis65(caller.peakHeadroomDb,peakHeadroomDb)
    ||dis65(caller.gainAbsDb,gainAbsDb)
    ||dis65(caller.resultCrestFactorDb,
      crestOk?round(peak-rms,2):null)
    ||dis65(caller.rmsToPeakPct,rmsToPeakPct)
    ||(caller.isBoost!==undefined&&caller.isBoost!==null
      &&caller.isBoost!==(dir==='up'))
    ||(caller.isCut!==undefined&&caller.isCut!==null
      &&caller.isCut!==(dir==='down'));
  const callerBad=!near(gainDb,gain)||!near(resultPeakDb,resultPeak)
    ||!near(resultRmsDb,resultRms)||derivedBad||callerCopyBad
    ||(direction!==null&&direction!==undefined&&direction!==dir)
    ||(silent!==null&&silent!==undefined
      &&(silent===true)!==isSilent);
  const warnBad=typeof warning==='string'
    &&(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(warning)
      ||/^\s*-?\s*(Passed|Verdict|Warning|Failed|Ready)\s*[:\u2014-]/i
        .test(warning)
      ||warning.length>240);
  const inconsistent=typeBad||callerBad||warnBad||(isSilent&&rms!==null)
    ||(!isSilent&&(peak>0||peak<=-120
      ||(rms!==null&&(rms>0||rms>peak||rms<=-120))));
  const reasons=[];
  if(isSilent)reasons.push('The decoded file is silent — there is no peak to normalize.');
  if(inconsistent&&isSilent)
    reasons.push('Caller facts contradict the silent measurement (RMS or plan values supplied for a file with no peak).');
  else if(!isSilent){
    reasons.push(`Peak moves from ${peak} dBFS to ${target} dBFS (gain ${gain>0?'+':''}${gain} dB, ${dir}).`);
    if(peak>0)reasons.push('Measured peak is above 0 dBFS — the source already exceeds full scale (float overs or a measurement error); gain still lands the peak on target.');
    if(callerBad)reasons.push('Caller gain/result/direction facts contradict the derived plan and were not trusted.');
    if(peak<=-120||(rms!==null&&rms<=-120))reasons.push('Peak/RMS at or below -120 dBFS is implausible for a decoded file; the derived gain is reported but the measurement is inconsistent.');
    if(resultRms!==null)
      reasons.push(`Loudest-channel RMS after gain: ${resultRms} dBFS (from ${rms} dBFS); crest factor ${round(peak-rms,2)} dB is unchanged by plain gain.`);
    else if(rms!==null)
      reasons.push('Loudest-channel RMS sits above the sample peak, which cannot happen in one measurement — RMS after gain is not reported.');
    else reasons.push('No RMS measurement supplied — RMS after gain and crest factor stay unknown, not estimated.');
    if(peak<-60)reasons.push('Peak below -60 dBFS is near-silence; normalizing it mostly amplifies the noise floor.');
    reasons.push(`Headroom after gain is ${round(-target,2)} dB.`);
    if(target>-0.3)reasons.push('Ceiling above -0.3 dBFS leaves almost no headroom — intersample peaks on playback can clip.');
    if(gain>12)reasons.push('Gain over +12 dB also raises the noise floor audibly — check quiet passages.');
    // A forged/bidi/over-long warning is dropped whole: quoting
    // it (even re-labelled) would export caller text as a reason.
    const warn=!warnBad&&typeof warning==='string'
      ?oneLine(warning).trim().slice(0,240):'';
    if(warnBad)
      reasons.push('Caller warning: dropped (forged verdict wording, control/bidi characters or excess length); its text is not quoted.');
    if(warn&&!reasons.some(r=>warn.includes(r.slice(0,24))))
      reasons.push(warn);
  }
  const verdict=isSilent?'Failed — silent file, nothing to normalize'
      :inconsistent?'Warning — peak/RMS measurements are inconsistent'
      :target>-0.3?'Warning — ceiling leaves almost no headroom'
      :gain!==null&&gain>12?'Warning — large gain raises the noise floor'
      :!isSilent&&peak<-60?'Warning — near-silent source, gain amplifies noise'
      :'Ready — peak ceiling set';
  if(verdict.startsWith('Ready')&&crestOk)
    reasons.push('Passed: peak/RMS ordering is consistent (RMS at or below peak) and the derived gain lands the peak exactly on target.');
  return {peakDb:peak,rmsDb:rms,silent:isSilent,
    targetDb:target,gainDb:gain,
    gainLinear:gain===null?null:round(10**(gain/20),4),
    amplitudeChangePct:gain===null?null:round((10**(gain/20)-1)*100,1),
    noiseFloorRiseDb:gain===null?null:round(Math.max(0,gain),2),
    peakLinear:isSilent?null:round(10**(peak/20),4),
    resultPeakLinear:isSilent?null:round(10**(target/20),4),
    callerFactsConsistent:!callerBad,callerMismatch:callerBad,
    callerDerivedMismatch:derivedBad,warningSanitized:warnBad,
    measurementsInconsistent:inconsistent,
    inconsistentFacts:inconsistent,
    resultPeakDb:resultPeak,resultRmsDb:resultRms,direction:dir,
    headroomDb:isSilent?null:round(-target,2),
    crestFactorDb:crestOk?round(peak-rms,2):null,
    resultCrestFactorDb:crestOk?round(peak-rms,2):null,
    peakHeadroomDb,gainAbsDb,isBoost:dir==='up',isCut:dir==='down',
    rmsToPeakPct,
    rmsLinear:crestOk?round(10**(rms/20),4):null,
    resultRmsLinear:resultRms===null?null:round(10**(resultRms/20),4),
    verdict,reasons};
}
export function normalizeExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>{if(typeof v!=='string'
      ||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
      ||/^\s*(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
        .test(v)
      ||/[\r\n]\s*-?\s*(passed|verdict)\s*:/i.test(v))return '';
    return v.replace(/[\r\n\t]+/g,' ').trim().slice(0,255);};
  fileName=clean(fileName);
  generatedAt=clean(generatedAt).slice(0,80)||null;
  const a=normalizeAnalysis(input);
  return reportExports({title:'Finalora A07 — Peak Normalize Plan',
    tool:'Finalora A07 Normalize',fileName,
    generatedAt,analysis:a,
    csv:metricCsv([['peak_dbfs',a.peakDb],['rms_dbfs',a.rmsDb],
      ['rms_linear',a.rmsLinear],['result_rms_linear',a.resultRmsLinear],
      ['peak_linear',a.peakLinear],
      ['result_peak_linear',a.resultPeakLinear],
      ['silent',a.silent],['target_dbfs',a.targetDb],['gain_db',a.gainDb],
      ['gain_linear',a.gainLinear],
      ['amplitude_change_pct',a.amplitudeChangePct],
      ['noise_floor_rise_db',a.noiseFloorRiseDb],
      ['caller_facts_consistent',a.callerFactsConsistent],
      ['caller_mismatch',a.callerMismatch],
      ['caller_derived_mismatch',a.callerDerivedMismatch],
      ['warning_sanitized',a.warningSanitized],
      ['measurements_inconsistent',a.measurementsInconsistent],
      ['inconsistent_facts',a.inconsistentFacts],
      ['result_peak_dbfs',a.resultPeakDb],['result_rms_dbfs',a.resultRmsDb],
      ['headroom_db',a.headroomDb],['crest_factor_db',a.crestFactorDb],
      ['result_crest_factor_db',a.resultCrestFactorDb],
      ['peak_headroom_db',a.peakHeadroomDb],
      ['gain_abs_db',a.gainAbsDb],['is_boost',a.isBoost],
      ['is_cut',a.isCut],['rms_to_peak_pct',a.rmsToPeakPct],
      ['direction',a.direction],['verdict',a.verdict]]),
    lines:[`Peak: ${a.peakDb??'silent'} dBFS -> ${a.resultPeakDb??'—'} dBFS · Peak headroom before: ${a.peakHeadroomDb??'—'} dB`,
      `Gain: ${a.gainDb??'—'} dB (${a.direction}, amplitude ${a.amplitudeChangePct??'—'}%) · Headroom after: ${a.headroomDb??'—'} dB`,
      `Loudest-channel RMS: ${a.rmsDb??'—'} dBFS -> ${a.resultRmsDb??'—'} dBFS · Crest: ${a.crestFactorDb??'—'} dB · RMS/peak: ${a.rmsToPeakPct??'—'}%`],
    limitations:'Peak normalization only — it does not measure or match loudness (LUFS), change dynamics, or remove clipping already in the source. Use A11 to measure loudness.'});
}
// Round 74 pass 69 (A08): caller verdict/reasons/flag/end-
// clamped/requested-end copies that disagree downgrade
// (previously Ready); forged/bidi/control name/stamp drop
// whole in exports (SECRET previously exported).
// Round 59 pass 58 (A08): caller removed/start/end percent,
// samples, WAV MiB/GiB, fade-ms/share, unfaded and whole-file
// copies that disagree and a sub-millisecond kept selection
// downgrade (previously Ready); forged/bidi name/stamp stripped
// and stamp string-only in exports (numeric stamp was raw).
export function trimAnalysis({durationSec,start,end,keptSec=null,
    removedSec=null,keptPercent=null,wavBytes=null,fadeSec=0,
    fadeClamped=false,requestedFadeSec=null,channels=null,
    sampleRate=null,removedPercent:callerRemovedPct=null,
    startPct:callerStartPct=null,endPct:callerEndPct=null,
    samplesKept:callerSamples=null,wavMiB:callerWavMiB=null,
    wavGiB:callerWavGiB=null,fadeMs:callerFadeMs=null,
    fadePctOfKept:callerFadePct=null,unfadedSec:callerUnfaded=null,
    wholeFile:callerWhole=null,keptMinutes:callerKeptMin=null,
    durationMinutes:callerDurMin=null,
    removedBeforeSec:callerBefore=null,
    removedAfterSec:callerAfter=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    callerFactsConsistent:callerConsistent=null,
    requestedEndSec:callerReqEnd=null,
    endClamped:callerEndClamped=null,
    riffLimitExceeded:callerRiff=null,tinyKept:callerTiny=null,
    formatFactsInvalid:callerFmtInvalid=null}={}){
  // Round 45 pass 44: non-number facts, caller kept/removed/pct/
  // WAV copies that contradict the derived geometry, an absurd
  // duration, an end far past the file, a sub-sample selection
  // and a WAV estimate past the classic 4 GiB RIFF limit
  // downgrade Ready; GiB/minute facts are derived.
  const nonNumber=[durationSec,start,end,fadeSec].some(
      v=>typeof v!=='number')
    ||[keptSec,removedSec,keptPercent,wavBytes,requestedFadeSec,
      channels,sampleRate,callerRemovedPct,callerStartPct,
      callerEndPct,callerSamples,callerWavMiB,callerWavGiB,
      callerFadeMs,callerFadePct,callerUnfaded,callerKeptMin,
      callerDurMin,callerBefore,callerAfter]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number')
    ||typeof fadeClamped!=='boolean'
    ||(callerWhole!==null&&callerWhole!==undefined
      &&typeof callerWhole!=='boolean');
  const dur=finite(durationSec,'durationSec'),s=finite(start,'start'),
    e0=finite(end,'end');
  if(dur<=0)throw new Error('durationSec must be more than 0.');
  if(s<0)throw new Error('start must be 0 or more.');
  if(s>=dur)throw new Error('start must be inside the file.');
  // Pass 27: kept/removed/percent are derived from the selection
  // geometry (caller copies are ignored); end past the file is
  // clamped to the decoded duration and stated, as the handler does.
  const e=Math.min(e0,dur),kept=round(e-s,3);
  if(kept<=0)throw new Error('Selection must keep more than 0 seconds.');
  const requested=numOrNull(requestedFadeSec)
    ??finite(fadeSec,'fadeSec');
  if(requested<0)throw new Error('fadeSec cannot be negative.');
  const fade=round(Math.min(requested,kept/2),3);
  const clamped=requested>kept/2
    ||(requestedFadeSec===null&&!!fadeClamped&&fade>0);
  // Round 32 pass 31: channel/sample-rate facts are whole and in a
  // plausible decoded-audio range, or they are unknown — a hostile
  // 10^9 Hz rate must not mint an absurd WAV estimate as fact.
  const chRaw=numOrNull(channels),srRaw=numOrNull(sampleRate);
  const ch=chRaw!==null&&Number.isInteger(chRaw)
    &&chRaw>=1&&chRaw<=64?chRaw:null;
  const sr=srRaw!==null&&Number.isInteger(srRaw)
    &&srRaw>=8000&&srRaw<=384000?srRaw:null;
  const formatFactsInvalid=(channels!==null&&channels!==undefined&&ch===null)
    ||(sampleRate!==null&&sampleRate!==undefined&&sr===null)
    ||((ch===null)!==(sr===null)
      &&channels!==null&&channels!==undefined
      &&sampleRate!==null&&sampleRate!==undefined);
  const samplesKept=sr?Math.round(kept*sr):null;
  const wav=ch&&sr?44+samplesKept*ch*2
    :(numOrNull(wavBytes)!==null&&wavBytes>=0
      ?Math.floor(wavBytes):null);
  const keptPct=round(kept/dur*100,1);
  const near=(v,derived,tol)=>v===null||v===undefined
    ||(typeof v==='number'&&Math.abs(v-derived)<=tol);
  const nearNull=(v,d,tol)=>v===null||v===undefined
    ||(typeof v==='number'&&d!==null&&Math.abs(v-d)<=tol);
  let callerBad=!near(keptSec,kept,0.01)
    ||!near(removedSec,round(dur-kept,3),0.01)
    ||!near(keptPercent,keptPct,0.2)
    ||!near(callerRemovedPct,round(100-keptPct,1),0.2)
    ||!near(callerStartPct,round(s/dur*100,1),0.2)
    ||!near(callerEndPct,round(e/dur*100,1),0.2)
    ||!nearNull(callerSamples,samplesKept,0)
    ||!nearNull(callerWavMiB,wav===null?null:round(wav/1048576,3),0.0011)
    ||!nearNull(callerWavGiB,wav===null?null:round(wav/1073741824,3),0.0011)
    ||!near(callerFadeMs,Math.round(fade*1000),0)
    ||!near(callerFadePct,round(fade/kept*100,1),0.2)
    ||!near(callerUnfaded,round(Math.max(0,kept-2*fade),3),0.01)
    ||!near(callerKeptMin,round(kept/60,3),0.0011)
    ||!near(callerDurMin,round(dur/60,3),0.0011)
    ||!near(callerBefore,round(s,3),0.01)
    ||!near(callerAfter,round(dur-e,3),0.01)
    ||(callerWhole!==null&&callerWhole!==undefined
      &&callerWhole!==(s===0&&e>=dur))
    ||(wavBytes!==null&&wavBytes!==undefined
      &&(typeof wavBytes!=='number'||wavBytes<0
        ||wavBytes!==Math.floor(wavBytes)
        ||(ch&&sr&&wavBytes!==wav)));
  const tinyKept=(e-s)<0.001;
  const riffLimitExceeded=wav!==null&&wav>4294967295;
  let inconsistent=nonNumber||callerBad||dur>604800||tinyKept
    ||e0>dur+0.1||riffLimitExceeded
    ||(samplesKept!==null&&samplesKept<1);
  const reasons=[`Keeping ${kept}s of ${round(dur,2)}s (${keptPct}%); removing ${round(dur-kept,3)}s (${round(s,3)}s before, ${round(dur-e,3)}s after).`];
  if(e0>dur)reasons.push(`End ${e0}s is past the ${round(dur,2)}s duration — the selection is clamped to the real end of the file.`);
  if(fade<=0)reasons.push('No edge fade — cuts at non-zero crossings may click.');
  else reasons.push(`Edge fade ${Math.round(fade*1000)} ms in/out${clamped?' (clamped to half the selection)':''} prevents clicks at the cut.`);
  if(keptPct<5)reasons.push('Selection keeps under 5% of the file — check the start/end times are the intended segment.');
  if(formatFactsInvalid)
    reasons.push('Supplied channel/sample-rate facts were not whole plausible decoded-audio values (1–64 channels, 8000–384000 Hz), so they are reported as unknown and no WAV size is derived from them.');
  if(riffLimitExceeded)
    reasons.push(`The derived WAV estimate (${wav} bytes) exceeds the classic 4 GiB RIFF limit, so a plain WAV export cannot hold this selection as one file.`);
  if(inconsistent)
    reasons.push('Some trim facts are inconsistent (non-number facts, caller copies contradicting the derived geometry, absurd duration, or an end far past the file); derived values above replace the caller copies.');
  if(s===0&&e>=dur)reasons.push('The selection is the whole file — trimming only re-saves it as WAV (plus the edge fades).');
  else if(fade>0&&keptPct>=5)
    reasons.push('Selection is inside the file with click-guard fades at both cuts.');
  let verdict=fade<=0?'Warning — no edge fade, cuts may click'
      :keptPct<5?'Warning — selection keeps under 5% of the file'
      :formatFactsInvalid?'Warning — channel/sample-rate facts are implausible'
      :inconsistent?'Warning — inconsistent trim facts'
      :clamped?'Ready — fade clamped to half the selection'
      :'Ready — selection and edge fades set';
  if(verdict==='Ready — selection and edge fades set')
    reasons.push(`Passed: start/end lie inside the ${round(dur,2)}s file in order, and the ${Math.round(fade*1000)} ms fades fit within the ${kept}s selection without clamping.`);
  const disB69=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const copyMismatch69=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB69(callerInc,inconsistent)
    ||disB69(callerMismatchCopy,callerBad)
    ||disB69(callerConsistent,!callerBad)
    ||!near(callerReqEnd,e0,0.0011)
    ||disB69(callerEndClamped,e0>dur)
    ||disB69(callerRiff,riffLimitExceeded)
    ||disB69(callerTiny,tinyKept)
    ||disB69(callerFmtInvalid,formatFactsInvalid);
  if(copyMismatch69){inconsistent=true;callerBad=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived trim geometry; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent trim facts';}
  return {durationSec:round(dur,3),start:round(s,3),end:round(e,3),
    requestedEndSec:e0,endClamped:e0>dur,keptSec:kept,
    keptMinutes:round(kept/60,3),
    removedSec:round(dur-kept,3),removedBeforeSec:round(s,3),
    removedAfterSec:round(dur-e,3),keptPercent:keptPct,
    removedPercent:round(100-keptPct,1),
    startPct:round(s/dur*100,1),endPct:round(e/dur*100,1),
    wholeFile:s===0&&e>=dur,wavBytes:wav,
    wavMiB:wav===null?null:round(wav/1048576,3),
    wavGiB:wav===null?null:round(wav/1073741824,3),
    durationMinutes:round(dur/60,3),riffLimitExceeded,
    callerFactsConsistent:!callerBad,callerMismatch:callerBad,
    tinyKept,inconsistentFacts:inconsistent,
    channels:ch,sampleRate:sr,samplesKept,formatFactsInvalid,
    fadeSec:fade,fadeMs:Math.round(fade*1000),
    unfadedSec:round(Math.max(0,kept-2*fade),3),
    requestedFadeSec:round(requested,3),
    fadePctOfKept:round(fade/kept*100,1),fadeClamped:clamped,
    verdict,reasons};
}
export function trimExports(input,{fileName='',generatedAt=null}={}){
  const strip=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':oneLine(v).slice(0,300);
  fileName=strip(fileName);
  const a=trimAnalysis(input);
  return reportExports({title:'Finalora A08 — Trim Plan',
    tool:'Finalora A08 Trim',fileName,
    generatedAt:strip(generatedAt)||null,analysis:a,
    csv:metricCsv([['duration_sec',a.durationSec],['start_sec',a.start],
      ['end_sec',a.end],['end_clamped',a.endClamped],
      ['kept_sec',a.keptSec],['removed_sec',a.removedSec],
      ['removed_before_sec',a.removedBeforeSec],
      ['removed_after_sec',a.removedAfterSec],
      ['kept_pct',a.keptPercent],['removed_pct',a.removedPercent],
      ['start_pct',a.startPct],['end_pct',a.endPct],
      ['kept_minutes',a.keptMinutes],['whole_file',a.wholeFile],
      ['channels',a.channels],['sample_rate',a.sampleRate],
      ['samples_kept',a.samplesKept],
      ['format_facts_invalid',a.formatFactsInvalid],
      ['wav_bytes_estimate',a.wavBytes],['wav_mib_estimate',a.wavMiB],
      ['fade_sec',a.fadeSec],['fade_ms',a.fadeMs],
      ['unfaded_sec',a.unfadedSec],
      ['requested_fade_sec',a.requestedFadeSec],
      ['fade_pct_of_kept',a.fadePctOfKept],
      ['fade_clamped',a.fadeClamped],
      ['duration_minutes',a.durationMinutes],['wav_gib',a.wavGiB],
      ['riff_limit_exceeded',a.riffLimitExceeded],
      ['caller_facts_consistent',a.callerFactsConsistent],
      ['caller_mismatch',a.callerMismatch],['tiny_kept',a.tinyKept],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Keeping: ${a.start}s to ${a.end}s (${a.keptSec}s, ${a.keptPercent}%, ${a.startPct}%–${a.endPct}% of the file)`,
      `Removing: ${a.removedBeforeSec}s before · ${a.removedAfterSec}s after (${a.removedPercent}%)`,
      `Edge fade: ${a.fadeMs} ms${a.fadeClamped?' (clamped)':''} · Unfaded middle: ${a.unfadedSec}s · WAV estimate: ${a.wavBytes??'unknown'} bytes (${a.wavMiB??'—'} MiB, ${a.samplesKept??'unknown'} samples)`],
    limitations:'Selection geometry from the decoded duration; kept/removed shares are derived from start/end, not caller copies. WAV size is the 16-bit PCM estimate for the kept samples. Trimming does not change levels inside the selection.'});
}

// ---- A09 fade + A10 WAV convert (Round 20 pass 19) --------------------------
// Round 37 pass 36: curve names normalised case-insensitively;
// implausible durations, fractional/negative/absurd WAV bytes and a
// non-boolean clamped flag (A09) and implausible rates, fractional
// channels/bytes and a zero-byte source (A10) are inconsistent facts
// downgrading a Ready verdict instead of minting absurd estimates.
// Round 43 pass 42 (A09/A10): non-number facts (boolean/string
// duration, fades, curve, WAV/source bytes, rates, channels,
// bit depth), absurd requested fades, fades that only meet at an
// instant (full level 0s previously Ready/Passed), an absurd
// source size and a derived WAV past the classic 4 GiB RIFF limit
// downgrade instead of passing; GiB/minute facts are derived.
// Round 47 pass 46 (A09): handler plan totals (overlap/full-level/
// midpoint, clamped=false) are cross-checked against the derived
// geometry, a WAV size whose byte rate cannot hold the duration
// (44 B for an hour, 10 GB for a second previously Passed) and
// sub-millisecond durations/fades downgrade; ms/rate facts derived.
// Round 52 pass 51 (A09): sub-millisecond duration/fade precision
// silently rounded in the ms facts, a full-level section under
// 1% of the clip and caller WAV-rate copies that disagree with
// wavBytes/duration downgrade (previously Ready); name/stamp
// bidi-stripped in exports.
// Round 67 pass 62 (A09): caller verdict/reasons/ms/end/start
// copies and an impossible clamped claim downgrade (previously
// Ready); bidi curve flagged, forged name/stamp dropped whole.
// Round 57 pass 56 (A09): caller full-level/fade-share percent,
// total-fade, duration-minute and WAV MiB/byte-rate copies that
// disagree with the derived geometry downgrade (previously
// Ready); forged name/stamp labels stripped in exports.
export function fadeAnalysis({durationSec,fadeInSec=0,fadeOutSec=0,
    curve='linear',clamped=false,wavBytes=null,overlapSec=null,
    fullLevelSec=null,midpointGain:callerMid=null,
    wavKbps:callerKbps=null,fullLevelPct:callerFullPct=null,
    wavMiB:callerWavMiB=null,fadeInPct:callerInPct=null,
    fadeOutPct:callerOutPct=null,fadeSharePct:callerShare=null,
    totalFadeSec:callerTotalFade=null,
    durationMinutes:callerMinutes=null,
    wavBytesPerSec:callerWavBps=null,fadeInMs:callerInMs=null,
    fadeOutMs:callerOutMs=null,fullLevelMs:callerFullMs=null,
    fadeInEndSec:callerInEnd=null,
    fadeOutStartSec:callerOutStart=null,
    durationMs:callerDurMs=null,...caller}={}){
  const dur=finite(durationSec,'durationSec');
  if(dur<=0)throw new Error('durationSec must be more than 0.');
  const curveBad=typeof curve!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(curve);
  curve=oneLine(curve).replace(
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim().toLowerCase();
  if(!['linear','equal-power','s-curve'].includes(curve))
    throw new Error('curve must be linear, equal-power or s-curve.');
  const reqIn=finite(fadeInSec,'fadeInSec'),
    reqOut=finite(fadeOutSec,'fadeOutSec');
  if(reqIn<0||reqOut<0)throw new Error('Fade lengths cannot be negative.');
  // Mirror the handler clamp, then derive overlap/full-level/midpoint
  // from geometry + curve shape: caller totals cannot falsify them.
  // `clamped` stays caller provenance (the handler passes already-
  // clamped lengths), OR-ed with any clamp derived here.
  const fi=Math.min(reqIn,dur),fo=Math.min(reqOut,dur);
  const wasClamped=!!clamped||reqIn>dur||reqOut>dur;
  const overlap=round(Math.max(0,fi+fo-dur),3);
  const full=round(Math.max(0,dur-fi-fo),3);
  const shape=x=>curve==='equal-power'?Math.sin(x*Math.PI/2)
    :curve==='s-curve'?x*x*(3-2*x):x;
  const mid=dur/2;
  const midpointGain=round((fi>0&&mid<fi?shape(mid/fi):1)
    *(fo>0&&mid>dur-fo?shape((dur-mid)/fo):1),3);
  const wavRaw=numOrNull(wavBytes);
  const nonNum=[durationSec,fadeInSec,fadeOutSec]
      .some(v=>typeof v!=='number')
    ||curveBad
    ||wavBytes!==null&&typeof wavBytes!=='number';
  const wav=wavRaw!==null&&wavRaw>0&&wavRaw<=1e15?Math.floor(wavRaw):null;
  const wavRate=wav===null?null:wav/dur;
  const disagree=(v,derived)=>v!==null&&v!==undefined
    &&(typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-derived)>0.002);
  const callerTotalsDisagree=disagree(overlapSec,overlap)
    ||disagree(fullLevelSec,full)||disagree(callerMid,midpointGain)
    ||(clamped===false&&(reqIn>dur||reqOut>dur));
  const subMs=[dur,reqIn,reqOut].some(v=>
    Math.abs(v*1000-Math.round(v*1000))>1e-6);
  const tinyFullLevel=full>0&&full/dur<0.01;
  const wavKbpsMismatch=callerKbps!==null
    &&(typeof callerKbps!=='number'||wavRate===null
      ||Math.abs(callerKbps-wavRate*8/1000)>0.1);
  const dis=(v,d,tol=0.11)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=callerTotalsDisagree||wavKbpsMismatch
    ||dis(callerFullPct,round(full/dur*100,1))
    ||dis(callerWavMiB,wav===null?null:round(wav/1048576,3),0.0011)
    ||dis(callerInPct,round(fi/dur*100,1))
    ||dis(callerOutPct,round(fo/dur*100,1))
    ||dis(callerShare,round(Math.min(dur,fi+fo)/dur*100,1))
    ||dis(callerTotalFade,round(fi+fo,3),0.0011)
    ||dis(callerMinutes,round(dur/60,3),0.0011)
    ||dis(callerWavBps,wavRate===null?null:Math.round(wavRate),0)
    ||dis(callerInMs,Math.round(fi*1000),0)
    ||dis(callerOutMs,Math.round(fo*1000),0)
    ||dis(callerFullMs,Math.round(full*1000),0)
    ||dis(callerInEnd,round(fi,3),0.0011)
    ||dis(callerOutStart,round(dur-fo,3),0.0011)
    ||dis(callerDurMs,Math.round(dur*1000),0)
    ||['verdict','reasons','inconsistentFacts','callerMismatch']
      .some(k=>k in caller)
    ||(clamped===true&&fi<dur&&fo<dur);
  const inconsistent=dur>604800||reqIn>604800||reqOut>604800||nonNum
    ||subMs||tinyFullLevel||wavKbpsMismatch||callerMismatch
    ||dur<0.001||(fi>0&&fi<0.001)||(fo>0&&fo<0.001)
    ||callerTotalsDisagree
    ||wavRaw!==null&&(wavRaw<=0||wavRaw!==Math.floor(wavRaw)||wavRaw>1e15)
    ||(wav!==null&&(wav<44||wavRate<1000||wavRate>20_000_000))
    ||typeof clamped!=='boolean';
  const reasons=[];
  if(fi===0&&fo===0)reasons.push('No fades — the export starts and ends at full level, which can click if the waveform is not at a zero crossing.');
  else reasons.push(`Fade in ${fi}s, fade out ${fo}s (${curve} curve); full level for ${full}s of ${round(dur,2)}s.`);
  if(overlap>0)reasons.push(`The fades overlap by ${overlap}s, so the clip never reaches full level (midpoint gain ${midpointGain}) — shorten a fade if that is not intended.`);
  if(wasClamped)reasons.push('A fade length was clamped to the clip duration.');
  if(callerTotalsDisagree)reasons.push('Caller fade totals (overlap, full-level, midpoint gain or clamped flag) disagree with the derived geometry; the derived values above replace them.');
  if(inconsistent)reasons.push('Some fade facts are inconsistent (non-number or implausible duration/fades, a WAV size whose byte rate cannot hold this duration, or a non-boolean clamped flag).');
  if(full===0&&overlap===0&&(fi>0||fo>0))
    reasons.push('The fades leave no full-level section — full level is reached only for an instant, if at all.');
  if(overlap===0&&!wasClamped&&full>0&&!inconsistent)
    reasons.push(`Passed: the fades leave ${full}s at full level (${round(full/dur*100,1)}% of the clip) and the midpoint gain is ${midpointGain}.`);
  if(fi>0&&fi<0.01||fo>0&&fo<0.01)reasons.push('A fade under 10 ms is effectively a click guard, not an audible fade.');
  return {durationSec:round(dur,3),fadeInSec:round(fi,3),
    fadeOutSec:round(fo,3),curve,inconsistentFacts:inconsistent,
    requestedFadeInSec:round(reqIn,3),requestedFadeOutSec:round(reqOut,3),
    fadeInPct:round(fi/dur*100,1),fadeOutPct:round(fo/dur*100,1),
    clamped:wasClamped,overlapSec:overlap,fullLevelSec:full,
    fullLevelPct:round(full/dur*100,1),
    fadeSharePct:round(Math.min(dur,fi+fo)/dur*100,1),
    midpointGain,wavBytes:wav,callerTotalsDisagree,callerMismatch,
    subMsPrecision:subMs,tinyFullLevel,wavKbpsMismatch,
    totalFadeSec:round(fi+fo,3),fadeInMs:Math.round(fi*1000),
    fadeOutMs:Math.round(fo*1000),fullLevelMs:Math.round(full*1000),
    wavBytesPerSec:wavRate===null?null:Math.round(wavRate),
    wavKbps:wavRate===null?null:round(wavRate*8/1000,1),
    wavMiB:wav===null?null:round(wav/1048576,3),
    durationMinutes:round(dur/60,3),
    durationMs:Math.round(dur*1000),
    overlapPct:round(overlap/dur*100,1),
    fadeInEndSec:round(fi,3),fadeOutStartSec:round(dur-fo,3),
    verdict:overlap>0?'Warning — fades overlap, never full level'
      :wasClamped?'Warning — fade clamped to the clip duration'
      :fi===0&&fo===0?'Warning — no fades applied'
      :full===0?'Warning — fades leave no full-level section'
      :inconsistent?'Warning — inconsistent fade facts'
      :'Ready — fades set',reasons};
}
export function fadeExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>{if(typeof v!=='string')return '';
    const t=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
      .trim();
    return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
      .test(t)?'':t.slice(0,255);};
  fileName=clean(fileName);
  const a=fadeAnalysis(input);
  return reportExports({title:'Finalora A09 — Fade Plan',
    tool:'Finalora A09 Fades',fileName,
    generatedAt:clean(generatedAt).slice(0,80)||null,analysis:a,
    csv:metricCsv([['duration_sec',a.durationSec],
      ['fade_in_sec',a.fadeInSec],['fade_out_sec',a.fadeOutSec],
      ['curve',a.curve],['overlap_sec',a.overlapSec],
      ['clamped',a.clamped],['fade_share_pct',a.fadeSharePct],
      ['full_level_sec',a.fullLevelSec],
      ['full_level_pct',a.fullLevelPct],
      ['midpoint_gain',a.midpointGain],['wav_bytes',a.wavBytes],
      ['fade_in_pct',a.fadeInPct],['fade_out_pct',a.fadeOutPct],
      ['requested_fade_in_sec',a.requestedFadeInSec],
      ['requested_fade_out_sec',a.requestedFadeOutSec],
      ['fade_out_start_sec',a.fadeOutStartSec],
      ['duration_minutes',a.durationMinutes],['wav_mib',a.wavMiB],
      ['duration_ms',a.durationMs],['overlap_pct',a.overlapPct],
      ['total_fade_sec',a.totalFadeSec],['fade_in_ms',a.fadeInMs],
      ['fade_out_ms',a.fadeOutMs],['full_level_ms',a.fullLevelMs],
      ['wav_bytes_per_sec',a.wavBytesPerSec],['wav_kbps',a.wavKbps],
      ['caller_totals_disagree',a.callerTotalsDisagree],
      ['caller_mismatch',a.callerMismatch],
      ['sub_ms_precision',a.subMsPrecision],
      ['tiny_full_level',a.tinyFullLevel],
      ['wav_kbps_mismatch',a.wavKbpsMismatch],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`Fade in: ${a.fadeInSec}s (${a.fadeInPct}%) · Fade out: ${a.fadeOutSec}s (${a.fadeOutPct}%, ${a.curve})`,
      `Full level: ${a.fullLevelSec}s of ${a.durationSec}s (${a.fullLevelPct}%) · Midpoint gain: ${a.midpointGain} · Overlap: ${a.overlapSec}s`,
      ...(a.wavBytes===null?[]:[`WAV export: ${a.wavBytes} bytes (${a.wavMiB} MiB, ${a.wavKbps} kbps derived)`])],
    limitations:'Fade geometry from the decoded duration and the chosen curve shape; whether a fade sounds smooth depends on the programme material and is not measured here.'});
}
// Round 48 pass 47 (A10): a sub-sample duration and source bytes
// implying an absurd container bitrate (<1 or >100,000 kbps)
// downgrade; source samples/bytes-per-sample derived; the
// name/stamp are string-only and control-free in exports.
// Round 53 pass 52 (A10): caller WAV-size/sample/rate copies that
// disagree with the derived PCM arithmetic downgrade; bidi in
// name/stamp stripped; WAV kbps/caller mismatch derived.
// Round 73 pass 68 (A10): caller verdict/reasons/flag/source-MiB
// copies that disagree downgrade (previously Ready; fractional
// rate flooring stays pinned, flag only); forged/bidi/control
// name/stamp drop whole
// in exports (SECRET previously exported).
// Round 58 pass 57 (A10): caller MiB/kbps/ratio/Nyquist/ratio-to-
// source and resample/mixdown flag copies that disagree, a rate
// outside 8-192 kHz, over 8 channels or a sub-millisecond
// duration (1000 Hz / 32ch previously Ready) downgrade; forged
// name/stamp labels stripped and capped in exports.
export function wavConvertAnalysis({durationSec,sourceRate,targetRate=null,
    sourceChannels=1,outputChannels=null,bitDepth=16,
    sourceBytes=null,wavBytes:callerWavBytes=null,
    outputSamplesPerChannel:callerSamples=null,
    bytesPerSecond:callerBps=null,
    sourceSamplesPerChannel:callerSrcSamples=null,
    wavMiB:callerMiB=null,wavGiB:callerGiB=null,
    wavKbps:callerKbps=null,rateRatio:callerRatio=null,
    nyquistHz:callerNyq=null,durationMinutes:callerMins=null,
    sourceKbps:callerSrcKbps=null,sizeRatio:callerSizeRatio=null,
    resampled:callerResampled=null,mixdown:callerMix=null,
    upmix:callerUpmix=null,headerBytes:callerHeader=null,
    wavBytesPerSampleFrame:callerFrame=null,
    sourceMiB:callerSrcMiB=null,verdict:callerVerdict=null,
    reasons:callerReasons=null,inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    fractionalRate:callerFrac=null,implausibleRate:callerImpl=null,
    manyChannels:callerMany=null,tinyDuration:callerTiny=null}={}){
  const dur=finite(durationSec,'durationSec');
  if(dur<=0)throw new Error('durationSec must be more than 0.');
  const sr=Math.floor(finite(sourceRate,'sourceRate'));
  if(sr<1000)throw new Error('sourceRate must be at least 1000.');
  if(sr>768000)throw new Error('sourceRate is implausibly large.');
  const target=targetRate===null?sr
    :Math.floor(finite(targetRate,'targetRate'));
  if(target<1000)throw new Error('targetRate must be at least 1000.');
  if(target>768000)throw new Error('targetRate is implausibly large.');
  const chInRaw=finite(sourceChannels,'sourceChannels');
  const chOutRaw=outputChannels===null?null
    :finite(outputChannels,'outputChannels');
  const chIn=Math.floor(chInRaw);
  const chOut=chOutRaw===null?chIn:Math.floor(chOutRaw);
  if(chIn<1||chIn>32||chOut<1||chOut>32)
    throw new Error('Channel counts must be between 1 and 32.');
  const depthBad=typeof bitDepth!=='number';
  bitDepth=Number(bitDepth);
  if(![16,24].includes(bitDepth))
    throw new Error('bitDepth must be 16 or 24.');
  const outSamples=Math.max(1,Math.round(dur*target));
  const wavBytes=44+outSamples*chOut*(bitDepth/8);
  const srcRaw=numOrNull(sourceBytes);
  const nonNum=[durationSec,sourceRate,sourceChannels]
      .some(v=>typeof v!=='number')
    ||[targetRate,outputChannels,sourceBytes,callerWavBytes,
      callerSamples,callerBps,callerSrcSamples,callerMiB,callerGiB,
      callerKbps,callerRatio,callerNyq,callerMins,callerSrcKbps,
      callerSizeRatio,callerHeader,callerFrame]
      .some(v=>v!==null&&v!==undefined&&typeof v!=='number');
  const fractionalRate=finite(sourceRate,'sourceRate')!==sr
    ||(targetRate!==null&&finite(targetRate,'targetRate')!==target);
  const srcBytesOk=srcRaw!==null&&srcRaw>0&&srcRaw<=1e10
    ?Math.floor(srcRaw):null;
  const dis=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const disB=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const callerMismatch=(numOrNull(callerWavBytes)!==null
      &&numOrNull(callerWavBytes)!==wavBytes)
    ||(numOrNull(callerSamples)!==null
      &&numOrNull(callerSamples)!==outSamples)
    ||(numOrNull(callerBps)!==null
      &&numOrNull(callerBps)!==target*chOut*(bitDepth/8))
    ||(numOrNull(callerSrcSamples)!==null
      &&numOrNull(callerSrcSamples)!==Math.round(dur*sr))
    ||dis(callerMiB,round(wavBytes/1048576,3),0.0011)
    ||dis(callerGiB,round(wavBytes/1073741824,3),0.0011)
    ||dis(callerKbps,round(target*chOut*bitDepth/1000,1),0.11)
    ||dis(callerRatio,round(target/sr,4),0.0011)
    ||dis(callerNyq,target/2,0)
    ||dis(callerMins,round(dur/60,3),0.0011)
    ||dis(callerSrcKbps,srcBytesOk
      ?round(srcBytesOk*8/dur/1000,1):null,0.11)
    ||dis(callerSizeRatio,srcBytesOk>0
      ?round(wavBytes/srcBytesOk,2):null)
    ||disB(callerResampled,target!==sr)
    ||disB(callerMix,chOut<chIn)||disB(callerUpmix,chOut>chIn)
    ||dis(callerHeader,44,0)
    ||dis(callerFrame,chOut*(bitDepth/8),0)
    ||dis(callerSrcMiB,srcBytesOk===null?null
      :round(srcBytesOk/1048576,3),0.0011);
  const implausibleRate=sr<8000||sr>192000
    ||target<8000||target>192000;
  const manyChannels=chIn>8||chOut>8,tinyDuration=dur<0.001;
  const srcKbpsRaw=srcRaw!==null&&srcRaw>0?srcRaw*8/dur/1000:null;
  const inconsistent=dur>604800||chInRaw!==chIn||nonNum
    ||callerMismatch||implausibleRate||manyChannels||tinyDuration
    ||chOutRaw!==null&&chOutRaw!==chOut||depthBad
    ||Math.round(dur*sr)===0||Math.round(dur*target)===0
    ||srcRaw!==null&&(srcRaw<=0||srcRaw!==Math.floor(srcRaw)
      ||srcRaw>1e10)
    ||(srcKbpsRaw!==null&&(srcKbpsRaw<1||srcKbpsRaw>100000))
    ||wavBytes>4294967295;
  const srcBytes=srcBytesOk;
  const reasons=[];
  if(target<sr)reasons.push(`Downsampling ${sr} Hz to ${target} Hz discards content above ${target/2} Hz (Nyquist); how much programme sits up there is not measured here.`);
  else if(target>sr)reasons.push(`Upsampling ${sr} Hz to ${target} Hz adds no detail — it only matches a delivery rate.`);
  else reasons.push(`Sample rate kept at ${sr} Hz; no resampling.`);
  if(chOut<chIn)reasons.push(`Mixing ${chIn} channels down to ${chOut} can change balances and phase relationships; preview before delivering.`);
  if(chOut>chIn)reasons.push(`Writing ${chOut} channels from ${chIn} duplicates or pads channels; it adds file size, not spatial information.`);
  if(wavBytes>4294967295)reasons.push(`Derived WAV size ${wavBytes} bytes (${round(wavBytes/1073741824,2)} GiB) exceeds the classic 4 GiB RIFF/WAV limit — many tools cannot write or read it as plain WAV.`);
  if(inconsistent)reasons.push('Some conversion facts are inconsistent (non-number facts, implausible duration, fractional channels, caller size copies that disagree, or fractional/zero/absurd source bytes); derived PCM arithmetic wins.');
  if(target===sr&&chOut===chIn&&!inconsistent)
    reasons.push(`Passed: rate and channel count are kept, so the WAV is a straight PCM re-encode (${outSamples} samples per channel).`);
  if(bitDepth===24)reasons.push('24-bit WAV is 50% larger than 16-bit for the same audio; it preserves headroom for further editing, not extra audible detail from a 16-bit source.');
  if(srcBytes>0)reasons.push(`WAV size ${wavBytes} bytes is ${round(wavBytes/srcBytes,2)}x the source file (uncompressed PCM).`);
  let verdict=target<sr?'Warning — downsampling discards high frequencies'
      :chOut<chIn?'Warning — channel mixdown changes the balance'
      :chOut>chIn?'Warning — extra channels add no information'
      :inconsistent?'Warning — inconsistent conversion facts'
      :target>sr?'Ready — upsampled for delivery rate only'
      :'Ready — WAV conversion set';
  const copyMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInc!==null&&callerInc!==inconsistent)
    ||(callerMismatchCopy!==null
      &&callerMismatchCopy!==callerMismatch)
    ||(callerFrac!==null&&callerFrac!==fractionalRate)
    ||(callerImpl!==null&&callerImpl!==implausibleRate)
    ||(callerMany!==null&&callerMany!==manyChannels)
    ||(callerTiny!==null&&callerTiny!==tinyDuration);
  let finalInconsistent=inconsistent,finalMismatch=callerMismatch;
  if(copyMismatch){finalInconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagreed with the derived PCM arithmetic; derived values above replace them.');
    if(verdict.startsWith('Ready'))
      verdict='Warning — inconsistent conversion facts';}
  return {durationSec:round(dur,3),sourceRate:sr,targetRate:target,
    sourceChannels:chIn,outputChannels:chOut,bitDepth,
    outputSamplesPerChannel:outSamples,wavBytes,
    bytesPerSecond:target*chOut*(bitDepth/8),
    resampled:target!==sr,mixdown:chOut<chIn,upmix:chOut>chIn,
    nyquistHz:target/2,sourceBytes:srcBytes,inconsistentFacts:finalInconsistent,
    wavMiB:round(wavBytes/1048576,3),
    wavGiB:round(wavBytes/1073741824,3),
    sourceMiB:srcBytes===null?null:round(srcBytes/1048576,3),
    durationMinutes:round(dur/60,3),
    sourceKbps:srcBytes?round(srcBytes*8/dur/1000,1):null,
    sourceSamplesPerChannel:Math.round(dur*sr),
    wavBytesPerSampleFrame:chOut*(bitDepth/8),
    rateRatio:round(target/sr,4),
    wavKbps:round(target*chOut*bitDepth/1000,1),
    fractionalRate,callerMismatch:finalMismatch,implausibleRate,manyChannels,
    tinyDuration,headerBytes:44,
    sizeRatio:srcBytes>0?round(wavBytes/srcBytes,2):null,
    verdict,reasons};
}
export function wavConvertExports(input,{fileName='',generatedAt=null}={}){
  const clean=v=>typeof v!=='string'
    ||/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/^\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':v.trim().slice(0,300);
  fileName=clean(fileName);
  const a=wavConvertAnalysis(input);
  return reportExports({title:'Finalora A10 — WAV Conversion Plan',
    tool:'Finalora A10 Convert',fileName,
    generatedAt:clean(generatedAt)||null,analysis:a,
    csv:metricCsv([['duration_sec',a.durationSec],
      ['source_rate_hz',a.sourceRate],['target_rate_hz',a.targetRate],
      ['source_channels',a.sourceChannels],
      ['output_channels',a.outputChannels],['bit_depth',a.bitDepth],
      ['output_samples_per_channel',a.outputSamplesPerChannel],
      ['wav_bytes',a.wavBytes],['bytes_per_second',a.bytesPerSecond],
      ['resampled',a.resampled],['mixdown',a.mixdown],
      ['upmix',a.upmix],['nyquist_hz',a.nyquistHz],
      ['source_bytes',a.sourceBytes],['size_ratio',a.sizeRatio],
      ['wav_mib',a.wavMiB],['wav_gib',a.wavGiB],
      ['source_mib',a.sourceMiB],
      ['duration_minutes',a.durationMinutes],
      ['source_kbps',a.sourceKbps],
      ['source_samples_per_channel',a.sourceSamplesPerChannel],
      ['rate_ratio',a.rateRatio],['header_bytes',a.headerBytes],
      ['wav_kbps',a.wavKbps],['fractional_rate',a.fractionalRate],
      ['caller_mismatch',a.callerMismatch],
      ['wav_bytes_per_sample_frame',a.wavBytesPerSampleFrame],
      ['implausible_rate',a.implausibleRate],
      ['many_channels',a.manyChannels],
      ['tiny_duration',a.tinyDuration],
      ['inconsistent_facts',a.inconsistentFacts],
      ['verdict',a.verdict]]),
    lines:[`${a.sourceRate} Hz / ${a.sourceChannels} ch -> ${a.targetRate} Hz / ${a.outputChannels} ch, ${a.bitDepth}-bit`,
      `WAV size: ${a.wavBytes} bytes (${a.wavMiB} MiB)`,
      `Inconsistent facts: ${a.inconsistentFacts} · Caller mismatch: ${a.callerMismatch}`],
    limitations:'Sizes are exact PCM arithmetic for the decoded duration; the resampling engine (browser or labelled linear fallback) is reported in the status line after conversion, not predicted here. WAV is uncompressed — expect a much larger file than MP3/M4A.'});
}
