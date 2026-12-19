// Audio Studio loudness/quality report analysis helpers (A11/A12; Round 30 lazy
// split of analysis-audio.js, moved verbatim; measured facts only,
// Node-testable, no browser globals). Dynamically imported by
// tools/audio.js on file pick; see analysis-audio.js barrel.
import {toCsv} from './text.js';
import {finite,round,numOrNull,mdSafe,metricCsv,reportExports} from './analysis-shared.js';
// Round 27 pass 26 helpers: hostile caller facts are normalised, never
// trusted (counts whole/non-negative, names single-line).
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const countOrNull=v=>{const n=numOrNull(v);return n===null||n<0?null:Math.floor(n);};

// ---- A11 loudness target plan ----------------------------------------------
// Gain arithmetic only: how much plain gain reaches each target and what
// that does to the measured sample peak. No limiter is simulated.
export const LOUDNESS_TARGETS=[
  {id:'streaming',label:'Streaming / video platforms',lufs:-14},
  {id:'podcast',label:'Podcast (common guidance)',lufs:-16},
  {id:'broadcast',label:'Broadcast (EBU R128)',lufs:-23},
];

// Round 75 pass 70 (A11): non-number integrated/peak facts are
// unmeasurable (boolean true previously invented 1 LUFS), and a
// forged/bidi/control target id/label drops whole instead of
// exporting; the target list is bounded.
export function loudnessTargetPlan({integratedLufs,peakDb}={},
    targets=LOUDNESS_TARGETS){
  // null/'' mean silence/below-gate in report records; Number(null)===0
  // would invent target gains for silence, so they stay unmeasurable.
  const integrated=typeof integratedLufs==='number'
    ?integratedLufs:NaN;
  const peak=typeof peakDb==='number'?peakDb:NaN;
  const measurable=Number.isFinite(integrated)
    &&integrated<=0&&integrated>=-70;
  const clean70=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':oneLine(v).slice(0,300);
  return (Array.isArray(targets)?targets:[]).slice(0,20).map(t=>{
    const target=typeof t?.lufs==='number'
      &&Number.isFinite(t.lufs)&&t.lufs<=0&&t.lufs>=-70
      ?t.lufs:null;
    const id=clean70(t?.id),label=clean70(t?.label);
    if(!measurable||target===null)return {id,label,targetLufs:target,
      gainDb:null,resultingPeakDb:null,verdict:'Not measurable — integrated loudness is below the BS.1770 gate (silence or near-silence).'};
    const gain=round(target-integrated,2);
    const resultingPeak=Number.isFinite(peak)&&peak<=0&&peak>=-120
      ?round(peak+gain,2):null;
    const verdict=resultingPeak===null
      ?'Peak unknown — check headroom before applying this gain.'
      :resultingPeak>-1
        ?`Plain gain would push the sample peak to ${resultingPeak} dBFS (above −1 dBFS) — a limiter or lower target is needed; this tool does not limit.`
        :Math.abs(gain)<0.5?'Already within 0.5 LU of this target.'
        :gain>0?'Plain gain reaches the target with peak headroom to spare.'
        :'Turning down reaches the target; no clipping risk from gain reduction.';
    return {id,label,targetLufs:target,gainDb:gain,
      resultingPeakDb:resultingPeak,verdict};
  });
}

// ---- A12 audio quality verdict + exports -----------------------------------
// Round 42 pass 41: fractional/non-number/absurd facts (999 channels,
// 1e12 s, momentary below integrated) downgrade Passed, which now
// carries a Passed: reason; stamp single-line, exports use derived facts.
// Input mirrors A12's measured report fields; null levels = silence/below
// gate, exactly as A12 already records them.
// Round 71 pass 66 (A12): caller verdict/reasons/flag and
// spread/quietest/window-delta/target copies that disagree, and
// a sub-millisecond duration claiming measured loudness,
// downgrade (previously Passed); forged/bidi name/stamp drop
// whole in exports (their text previously exported).
// Round 55 pass 54 (A12): momentary/short-term above 0 or below
// -70 LUFS, short-term above momentary, integrated far above the
// peak, more RMS rows than channels (or any RMS below -120),
// clipping beyond any sample count at 768 kHz, and caller
// headroom/crest/range/plain-gain copies that disagree with the
// derived facts downgrade (previously Passed); name/stamp
// string-only bidi-free in exports.
export function audioQualityVerdict({peakDbfs=null,clippingSamples=null,
    integratedLufs=null,momentaryMaxLufs=null,shortTermMaxLufs=null,
    rmsDbfs=null,durationSec=null,channels=null,
    headroomDb:callerHeadroom,crestFactorDb:callerCrest,
    loudnessRangeDb:callerRange,plainGainTargets:callerPlain,
    targetCount:callerTargets,loudestRmsDbfs:callerLoudest,
    rmsChannelCount:callerRmsCount,durationMinutes:callerDurMin,
    verdict:callerVerdict,reasons:callerReasons,
    inconsistentFacts:callerInconsistent,
    callerMismatch:callerMismatchCopy,
    rmsSpreadDb:callerSpread,quietestRmsDbfs:callerQuietest,
    momentaryMinusIntegratedDb:callerMomDelta,
    shortTermMinusMomentaryDb:callerShortDelta,
    targets:callerTargetRows}={}){
  const peak=numOrNull(peakDbfs),clip=countOrNull(clippingSamples),
    integrated=numOrNull(integratedLufs);
  const rmsList=(Array.isArray(rmsDbfs)?rmsDbfs:[rmsDbfs])
    .map(numOrNull).filter(v=>v!==null);
  const loudestRms=rmsList.length
    ?rmsList.reduce((m,v)=>Math.max(m,v),-Infinity):null;
  const quietestRms=rmsList.length
    ?rmsList.reduce((m,v)=>Math.min(m,v),Infinity):null;
  const crestOk=peak!==null&&loudestRms!==null&&loudestRms<=peak;
  const shortTerm=numOrNull(shortTermMaxLufs);
  const rangeOk=shortTerm!==null&&integrated!==null&&shortTerm>=integrated;
  const durRaw=numOrNull(durationSec);
  const dur=durRaw!==null&&durRaw>0?round(durRaw,3):null;
  const chRaw=countOrNull(channels),ch=chRaw!==null&&chRaw>=1?chRaw:null;
  const momentary=numOrNull(momentaryMaxLufs);
  const baseInconsistent=[peakDbfs,clippingSamples,integratedLufs,
      momentaryMaxLufs,shortTermMaxLufs,durationSec,channels]
      .some(x=>x!==null&&x!==undefined&&typeof x!=='number')
    ||(rmsDbfs!==null&&rmsDbfs!==undefined&&!Array.isArray(rmsDbfs)
      &&typeof rmsDbfs!=='number')
    ||(Array.isArray(rmsDbfs)&&rmsDbfs.some(x=>x!==null
      &&typeof x!=='number'))
    ||(numOrNull(clippingSamples)!==null
      &&numOrNull(clippingSamples)!==Math.floor(numOrNull(clippingSamples)))
    ||(channels!==null&&channels!==undefined
      &&numOrNull(channels)!==ch)
    ||(ch!==null&&ch>32)||(dur!==null&&dur>604800)
    ||(peak!==null&&peak<-120)||(integrated!==null
      &&(integrated>0||integrated<-70))
    ||(momentary!==null&&integrated!==null&&momentary<integrated)
    ||(loudestRms!==null&&loudestRms>0)
    ||[momentary,shortTerm].some(v=>v!==null&&(v>0||v<-70))
    ||(momentary!==null&&shortTerm!==null&&shortTerm>momentary+0.5)
    ||(peak!==null&&integrated!==null&&integrated>peak+6)
    ||(quietestRms!==null&&quietestRms<-120)
    ||rmsList.length>32||(ch!==null&&rmsList.length>ch)
    ||(clip!==null&&dur!==null&&clip>dur*768000*(ch||32))
    ||(durRaw!==null&&durRaw>0&&dur===0);
  const targets=loudnessTargetPlan({integratedLufs:integrated,peakDb:peak});
  const plainGain=integrated===null?null:targets.filter(x=>
    x.gainDb!==null&&x.resultingPeakDb!==null&&x.resultingPeakDb<=-1).length;
  const headroomDb=peak===null?null:round(-peak,2);
  const crestFactorDb=crestOk?round(peak-loudestRms,2):null;
  const loudnessRangeDb=rangeOk?round(shortTerm-integrated,2):null;
  const durationMinutes=dur===null?null:round(dur/60,3);
  const disagree=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const rmsSpreadDb=rmsList.length>1
    ?round(loudestRms-quietestRms,2):null;
  const momDelta=momentary!==null&&integrated!==null
    ?round(momentary-integrated,2):null;
  const shortDelta=shortTerm!==null&&momentary!==null
    ?round(shortTerm-momentary,2):null;
  const targetRowsOk=callerTargetRows===undefined
    ||(Array.isArray(callerTargetRows)
      &&callerTargetRows.length===targets.length
      &&callerTargetRows.every((t,i)=>t&&t.id===targets[i].id
        &&t.gainDb===targets[i].gainDb
        &&t.resultingPeakDb===targets[i].resultingPeakDb));
  const callerMismatch=disagree(callerHeadroom,headroomDb)
    ||disagree(callerCrest,crestFactorDb)
    ||disagree(callerRange,loudnessRangeDb)
    ||disagree(callerPlain,plainGain,0)
    ||disagree(callerTargets,targets.length,0)
    ||disagree(callerLoudest,loudestRms)
    ||disagree(callerRmsCount,rmsList.length,0)
    ||disagree(callerDurMin,durationMinutes,0.0011)
    ||disagree(callerSpread,rmsSpreadDb)
    ||disagree(callerQuietest,quietestRms)
    ||disagree(callerMomDelta,momDelta)
    ||disagree(callerShortDelta,shortDelta)
    ||!targetRowsOk
    ||(callerMismatchCopy!==undefined&&callerMismatchCopy!==false
      &&callerMismatchCopy!==true)
    ||(callerInconsistent!==undefined
      &&typeof callerInconsistent!=='boolean');
  const inconsistent=baseInconsistent||callerMismatch;
  const reasons=[];
  if(clip!==null&&clip>0)
    reasons.push(`${clip} clipping sample(s) at/above 0.999 full scale — audible distortion is likely; re-export with headroom.`);
  if(clip===null)reasons.push('Clipping sample count was not measured, so clipping cannot be ruled out.');
  if(peak!==null&&peak>=0)reasons.push(`Sample peak ${round(peak,2)} dBFS reaches full scale.`);
  else if(peak!==null&&peak>-1)
    reasons.push(`Sample peak ${round(peak,2)} dBFS leaves under 1 dB headroom; lossy re-encoding can push it over.`);
  if(peak===null)reasons.push('No measurable sample peak (silence or below the measurement floor).');
  if(integrated===null)
    reasons.push('Integrated loudness is below the BS.1770 gate — silence or near-silence; check this is the right file.');
  else if(integrated>-9)reasons.push(`Integrated loudness ${round(integrated,1)} LUFS is very loud versus common −14…−23 LUFS targets.`);
  else if(integrated<-30)reasons.push(`Integrated loudness ${round(integrated,1)} LUFS is very quiet versus common −14…−23 LUFS targets.`);
  if(durRaw!==null&&durRaw<=0)reasons.push('Duration is zero — nothing to publish.');
  if(peak!==null&&loudestRms!==null&&!crestOk)
    reasons.push('Loudest-channel RMS sits above the sample peak, which cannot happen in one measurement — crest factor is not reported.');
  if(shortTerm!==null&&integrated!==null&&!rangeOk)
    reasons.push('Short-term maximum sits below integrated loudness, which cannot happen in one measurement — the difference is not reported.');
  if(callerMismatch)
    reasons.push('Caller quality totals (headroom, crest, loudness range, plain-gain targets or RMS count) disagree with the derived facts; the derived values above replace them.');
  if(inconsistent)
    reasons.push('Some quality facts are fractional, non-numeric, or beyond plausible decoded audio (over 32 channels, 7 days, loudness above 0/below −70 LUFS, momentary/short-term ordering impossible, more RMS rows than channels, or RMS outside −120…0 dBFS), so the verdict is downgraded instead of presenting them as measured.');
  let verdict=(clip>0||(peak!==null&&peak>=0))?'Failed — clipping/full-scale peak'
    :reasons.length?'Warning':'Passed (peak, clipping and loudness sanity checks)';
  if(!reasons.length)
    reasons.push(`Passed: peak ${round(peak,2)} dBFS (${round(-peak,2)} dB headroom), no clipping samples, integrated ${round(integrated,1)} LUFS — peak, clipping and loudness sanity checks passed; ${plainGain} of ${targets.length} common target(s) are reachable by plain gain without pushing the peak above −1 dBFS.`);
  // Caller verdict/reasons/flag copies are derived, not trusted:
  // a copy that disagrees downgrades and drops any Passed: reason.
  const copyMismatch=(callerVerdict!==undefined
      &&callerVerdict!==verdict)
    ||(callerReasons!==undefined&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||(callerInconsistent!==undefined
      &&callerInconsistent!==inconsistent)
    ||callerMismatchCopy===true&&!callerMismatch;
  let finalInconsistent=inconsistent,finalMismatch=callerMismatch;
  if(copyMismatch){finalInconsistent=true;finalMismatch=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/flag copies disagree with the derived quality facts; the derived verdict above replaces them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — inconsistent quality facts';}
  return {verdict,reasons,headroomDb,crestFactorDb,loudnessRangeDb,
    momentaryMaxLufs:momentary,inconsistentFacts:finalInconsistent,
    callerMismatch:finalMismatch,rmsChannelCount:rmsList.length,
    durationMinutes,quietestRmsDbfs:quietestRms,
    rmsSpreadDb,momentaryMinusIntegratedDb:momDelta,
    shortTermMinusMomentaryDb:shortDelta,
    shortTermMaxLufs:shortTerm,peakDbfs:peak,clippingSamples:clip,
    integratedLufs:integrated,loudestRmsDbfs:loudestRms,
    plainGainTargets:plainGain,targetCount:targets.length,
    channels:ch,durationSec:dur,targets};
}

const forged66=v=>typeof v!=='string'
  ||/[\u202a-\u202e\u2066-\u2069]/.test(v)
  ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i
    .test(v);
export function audioQualityExports(input,{fileName='',generatedAt=null}={}){
  fileName=forged66(fileName)?'':strictLine49(fileName).slice(0,300);
  generatedAt=forged66(generatedAt)?null
    :strictLine49(generatedAt).slice(0,300)||null;
  const v=audioQualityVerdict(input);
  // Round 24 pass 23: txt export + measured-fact lines in Markdown/txt
  // and the full metric set in CSV (was JSON/Markdown/CSV only, with a
  // six-metric CSV). Null = silence/below gate, stated, never invented.
  const facts=[['durationSec',v.durationSec],['channels',v.channels],
    ['peakDbfs',v.peakDbfs],
    ['headroomDb',v.headroomDb],
    ['clippingSamples',v.clippingSamples],
    ['integratedLufs',v.integratedLufs],
    ['momentaryMaxLufs',v.momentaryMaxLufs],
    ['shortTermMaxLufs',v.shortTermMaxLufs],
    ['inconsistentFacts',v.inconsistentFacts],
    ['rmsChannelCount',v.rmsChannelCount],
    ['durationMinutes',v.durationMinutes],
    ['crestFactorDb',v.crestFactorDb],
    ['loudestRmsDbfs',v.loudestRmsDbfs],
    ['plainGainTargets',v.plainGainTargets],
    ['targetCount',v.targetCount],
    ['loudnessRangeDb',v.loudnessRangeDb],
    ['callerMismatch',v.callerMismatch],
    ['rmsSpreadDb',v.rmsSpreadDb],
    ['momentaryMinusIntegratedDb',v.momentaryMinusIntegratedDb],
    ['shortTermMinusMomentaryDb',v.shortTermMinusMomentaryDb],
    ['quietestRmsDbfs',v.quietestRmsDbfs]];
  const rows=[{metric:'verdict',value:v.verdict},
    ...facts.map(([metric,value])=>({metric,value:value??''}))];
  const limitations='BS.1770 measurement of the browser-decoded signal, not a certified broadcast meter. Sample peak is not true-peak. Crest factor uses the loudest channel RMS. Short-term max minus integrated is not EBU loudness range. Null levels mean silence or below the measurement gate.';
  const dash=x=>x===null||x===undefined?'— (not measurable)':x;
  const factLines=[`Duration: ${dash(v.durationSec)} s · Channels: ${dash(v.channels)}`,
    `Peak: ${dash(v.peakDbfs)} dBFS · Headroom: ${dash(v.headroomDb)} dB · Clipping samples: ${dash(v.clippingSamples)}`,
    `Integrated: ${dash(v.integratedLufs)} LUFS · Momentary max: ${dash(v.momentaryMaxLufs)} LUFS · Short-term max: ${dash(v.shortTermMaxLufs)} LUFS`,
    `Crest factor: ${dash(v.crestFactorDb)} dB · Loudest-channel RMS: ${dash(v.loudestRmsDbfs)} dBFS · Short-term max − integrated: ${dash(v.loudnessRangeDb)} LU`,
    `Plain-gain targets: ${v.plainGainTargets===null?'— (loudness below gate)':v.plainGainTargets+' of '+v.targetCount+' reachable without pushing the peak above −1 dBFS'}`];
  const targetLines=v.targets.map(t=>
    `${t.label} (${t.targetLufs} LUFS): gain ${t.gainDb===null?'—':(t.gainDb>0?'+':'')+t.gainDb+' dB'}, resulting peak ${t.resultingPeakDb===null?'—':t.resultingPeakDb+' dBFS'} — ${t.verdict}`);
  return {verdict:v,csv:toCsv(rows,['metric','value']),
    markdown:['# Finalora A12 — Audio Quality Report','',
      `- File: ${mdSafe(fileName)||'—'}`,`- Generated: ${generatedAt||'—'}`,
      ...factLines.map(l=>`- ${l}`),
      `- Verdict: ${v.verdict}`,
      ...v.reasons.map(r=>`- ${r}`),'','## Gain targets','',
      ...targetLines.map(l=>`- ${l}`),'','## Limitations','',limitations,''].join('\n'),
    txt:['Finalora A12 — Audio Quality Report',
      ...(fileName?[`File: ${fileName}`]:[]),...factLines,
      `Verdict: ${v.verdict}`,...v.reasons.map(r=>`- ${r}`),'',
      'Gain targets (plain gain only; no limiter is simulated):',
      ...targetLines.map(l=>`- ${l}`),'',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora A12 Audio Quality Report',fileName,
      generatedAt,...v,limitations},null,2)};
}

// ---- A11 loudness verdict + exports (Round 22 pass 21; Round 30 deepened) --
// Measured BS.1770 facts in; gated share, crest and window deltas are
// derived, block counts are whole/non-negative, and impossible
// orderings (gated > total, short-term max below integrated, RMS above
// peak) are flagged with the derived fact withheld, never repeated.
// Round 49 pass 48 (A11): non-number facts (boolean integrated
// 1 LUFS previously Passed), integrated above 0/below -70, peak
// below -120, >32 channels silently sliced, fractional blocks and
// a 1 kHz rate are inconsistent (fractional blocks still floor); gated-out/RMS-spread/nearest
// target derived. Stamp/name string-only, control-cleaned.
const strictLine49=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
// Round 75 pass 70 (A11): caller verdict/reasons/flag/headroom/
// crest/gated/nearest/plain-gain/target copies that disagree
// downgrade (previously Passed); forged/bidi/control name/stamp
// drop whole in exports (SECRET previously exported).
export function loudnessAnalysis({integratedLufs=null,
    momentaryMaxLufs=null,shortTermMaxLufs=null,peakDb=null,
    rmsDbPerChannel=[],gatedBlockCount=null,blockCount=null,
    relativeGateLufs=null,sampleRate=null,
    verdict:callerVerdict=null,reasons:callerReasons=null,
    inconsistentFacts:callerInc=null,
    callerMismatch:callerMismatchCopy=null,
    callerFactsConsistent:callerConsistent=null,
    headroomDb:callerHeadroom=null,channelCount:callerChannels=null,
    crestFactorDb:callerCrest=null,
    shortTermMinusIntegratedLu:callerShortDelta=null,
    momentaryMinusShortTermLu:callerMomentaryDelta=null,
    gatedSharePct:callerGatedShare=null,
    samplePeakDbfs:callerPeakCopy=null,
    gatedOutBlocks:callerGatedOut=null,
    gatedOutPct:callerGatedOutPct=null,
    quietestRmsDbfs:callerQuietest=null,
    loudestRmsDbfs:callerLoudest=null,
    rmsSpreadDb:callerSpread=null,
    channelsSupplied:callerSupplied=null,
    nearestTarget:callerNearest=null,
    nearestTargetGainDb:callerNearestGain=null,
    plainGainTargets:callerPlainGain=null,
    targets:callerTargets=null}={}){
  const integrated=numOrNull(integratedLufs),peak=numOrNull(peakDb);
  const momentary=numOrNull(momentaryMaxLufs),
    shortTerm=numOrNull(shortTermMaxLufs);
  const gated=countOrNull(gatedBlockCount),blocks=countOrNull(blockCount);
  const gatedOk=gated!==null&&blocks!==null&&blocks>0&&gated<=blocks;
  const relGate=numOrNull(relativeGateLufs);
  const rateRaw=numOrNull(sampleRate),
    rate=rateRaw!==null&&rateRaw>=8000&&rateRaw<=768000
      &&rateRaw===Math.floor(rateRaw)?rateRaw:null;
  const rms=(Array.isArray(rmsDbPerChannel)?rmsDbPerChannel:[])
    .slice(0,32).map(numOrNull);
  const rmsKnown=rms.filter(v=>v!==null);
  const loudestRms=rmsKnown.length?Math.max(...rmsKnown):null;
  const crestOk=peak!==null&&loudestRms!==null&&loudestRms<=peak;
  const shortDeltaOk=shortTerm!==null&&integrated!==null
    &&shortTerm>=integrated-0.05;
  const momentaryOk=momentary!==null&&shortTerm!==null
    &&momentary>=shortTerm-0.05;
  const badType=[integratedLufs,momentaryMaxLufs,shortTermMaxLufs,
      peakDb,relativeGateLufs,sampleRate,gatedBlockCount,blockCount]
      .some(x=>x!==null&&x!==undefined&&typeof x!=='number')
    ||(rmsDbPerChannel!==undefined&&!Array.isArray(rmsDbPerChannel))
    ||(Array.isArray(rmsDbPerChannel)&&(rmsDbPerChannel.length>32
      ||rmsDbPerChannel.some(x=>x!==null&&typeof x!=='number'
        ||(typeof x==='number'&&(x>0||x<-120)))))
    ||[gatedBlockCount,blockCount].some(x=>typeof x==='number'
      &&(x<0||x>10000000))
    ||[integrated,momentary,shortTerm].some(x=>x!==null
      &&(x>0||x<-70))||(peak!==null&&(peak>0||peak<-120))
    ||(relGate!==null&&(relGate>0||relGate<-100))
    ||(sampleRate!==null&&sampleRate!==undefined
      &&(typeof sampleRate!=='number'||sampleRate!==Math.floor(sampleRate)
        ||sampleRate<8000||sampleRate>768000))
    ||(integrated!==null&&gated===0);
  let inconsistent=badType||(gated!==null&&blocks!==null&&!gatedOk)
    ||(shortTerm!==null&&integrated!==null&&!shortDeltaOk)
    ||(momentary!==null&&shortTerm!==null&&!momentaryOk)
    ||(peak!==null&&loudestRms!==null&&!crestOk)
    ||(relGate!==null&&integrated!==null&&relGate>integrated+0.05);
  const targets=loudnessTargetPlan({integratedLufs:integrated,peakDb:peak});
  const plainGain=targets.filter(x=>x.gainDb!==null
    &&x.resultingPeakDb!==null&&x.resultingPeakDb<=-1).length;
  const reasons=[];
  if(integrated===null)
    reasons.push('Integrated loudness is below the BS.1770 gate (silence or near-silence), so no honest target gain exists.');
  else reasons.push(`Integrated loudness ${round(integrated,1)} LUFS; ${plainGain} of ${targets.length} common target(s) are reachable by plain gain without pushing the sample peak above −1 dBFS.`);
  if(peak===null)reasons.push('No measurable sample peak (silence or below the measurement floor), so headroom is unknown.');
  else if(peak>=0)reasons.push(`Sample peak ${round(peak,2)} dBFS reaches full scale — clipping or inter-sample overshoot is likely on re-encode.`);
  else if(peak>-1)reasons.push(`Sample peak ${round(peak,2)} dBFS leaves under 1 dB of headroom.`);
  else reasons.push(`Sample peak ${round(peak,2)} dBFS leaves ${round(-peak,2)} dB of headroom.`);
  if(shortDeltaOk)
    reasons.push(`Short-term maximum sits ${round(shortTerm-integrated,1)} LU above integrated — a rough dynamics indicator, not a loudness-range measurement.`);
  else if(shortTerm!==null&&integrated!==null)
    reasons.push('Short-term maximum sits below integrated loudness, which cannot happen in one measurement — the difference is not reported.');
  if(momentary!==null&&shortTerm!==null&&!momentaryOk)
    reasons.push('Momentary maximum sits below the short-term maximum, which cannot happen in one measurement — check the measurement facts.');
  if(gated!==null&&blocks!==null&&!gatedOk)
    reasons.push('Gated block count exceeds the total block count, which cannot happen in one measurement — the gated share is not reported.');
  else if(gatedOk)
    reasons.push(`${gated} of ${blocks} block(s) passed the BS.1770 gates (${round(gated/blocks*100,1)}%).`);
  if(peak!==null&&loudestRms!==null&&!crestOk)
    reasons.push('Loudest-channel RMS sits above the sample peak, which cannot happen in one measurement — crest factor is not reported.');
  if(relGate!==null&&integrated!==null&&relGate>integrated+0.05)
    reasons.push('The relative gate sits above integrated loudness, which cannot happen in one BS.1770 measurement — check the measurement facts.');
  if(badType)
    reasons.push('Some loudness facts are non-numeric, fractional, or beyond plausible decoded audio (integrated/momentary/short-term above 0 or below −70 LUFS, peak outside −120…0 dBFS, over 32 channels, absurd block counts, or a sample rate outside 8–768 kHz), so the verdict is downgraded instead of presenting them as measured.');
  let verdict=peak!==null&&peak>=0?'Failed — sample peak at full scale'
    :integrated===null?'Warning — loudness below the gate'
    :peak===null||peak>-1?'Warning — little or unknown headroom'
    :inconsistent?'Warning — measurement facts are inconsistent'
    :'Passed — loudness and headroom measured';
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: integrated ${round(integrated,1)} LUFS with ${round(-peak,2)} dB of sample-peak headroom${crestOk?`, crest factor ${round(peak-loudestRms,2)} dB`:''} — loudness and headroom checks passed on the decoded signal.`);
  const derived={integratedLufs:integrated,momentaryMaxLufs:momentary,
    shortTermMaxLufs:shortTerm,samplePeakDbfs:peak,
    headroomDb:peak===null?null:round(-peak,2),
    rmsDbPerChannel:rms,channelCount:rms.length,
    loudestRmsDbfs:loudestRms,
    crestFactorDb:crestOk?round(peak-loudestRms,2):null,
    shortTermMinusIntegratedLu:shortDeltaOk
      ?round(shortTerm-integrated,2):null,
    momentaryMinusShortTermLu:momentaryOk
      ?round(momentary-shortTerm,2):null,
    gatedBlockCount:gated,blockCount:blocks,
    gatedSharePct:gatedOk?round(gated/blocks*100,1):null,
    relativeGateLufs:relGate,sampleRate:rate,targets,
    inconsistentFacts:inconsistent,
    gatedOutBlocks:gatedOk?blocks-gated:null,
    gatedOutPct:gatedOk?round((blocks-gated)/blocks*100,1):null,
    quietestRmsDbfs:rmsKnown.length?Math.min(...rmsKnown):null,
    rmsSpreadDb:rmsKnown.length>1
      ?round(Math.max(...rmsKnown)-Math.min(...rmsKnown),2):null,
    channelsSupplied:Array.isArray(rmsDbPerChannel)
      ?rmsDbPerChannel.length:0,
    nearestTarget:integrated===null?null:targets.reduce((m,x)=>
      Math.abs(x.gainDb)<Math.abs(m.gainDb)?x:m,targets[0]).id,
    nearestTargetGainDb:integrated===null?null:targets.reduce((m,x)=>
      Math.abs(x.gainDb)<Math.abs(m.gainDb)?x:m,targets[0]).gainDb,
    plainGainTargets:integrated===null?null:plainGain,
    verdict,reasons};
  const dis70=(v,d,tol=0.011)=>v!==null&&v!==undefined
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const disB70=(v,d)=>v!==null&&v!==undefined
    &&(typeof v!=='boolean'||v!==d);
  const callerMismatch=(callerVerdict!==null
      &&callerVerdict!==verdict)
    ||(callerReasons!==null&&(!Array.isArray(callerReasons)
      ||callerReasons.length!==reasons.length
      ||callerReasons.some((r,i)=>r!==reasons[i])))
    ||disB70(callerInc,inconsistent)
    ||disB70(callerMismatchCopy,false)
    ||disB70(callerConsistent,true)
    ||dis70(callerHeadroom,derived.headroomDb)
    ||dis70(callerChannels,derived.channelCount,0)
    ||dis70(callerCrest,derived.crestFactorDb)
    ||dis70(callerShortDelta,derived.shortTermMinusIntegratedLu)
    ||dis70(callerMomentaryDelta,derived.momentaryMinusShortTermLu)
    ||dis70(callerGatedShare,derived.gatedSharePct,0.11)
    ||dis70(callerPeakCopy,peak)
    ||dis70(callerGatedOut,derived.gatedOutBlocks,0)
    ||dis70(callerGatedOutPct,derived.gatedOutPct,0.11)
    ||dis70(callerQuietest,derived.quietestRmsDbfs)
    ||dis70(callerLoudest,loudestRms)
    ||dis70(callerSpread,derived.rmsSpreadDb)
    ||dis70(callerSupplied,derived.channelsSupplied,0)
    ||(callerNearest!==null&&callerNearest!==undefined
      &&callerNearest!==derived.nearestTarget)
    ||dis70(callerNearestGain,derived.nearestTargetGainDb)
    ||dis70(callerPlainGain,derived.plainGainTargets,0)
    ||(callerTargets!==null&&callerTargets!==undefined
      &&(!Array.isArray(callerTargets)
        ||callerTargets.length!==targets.length
        ||callerTargets.some((x,i)=>!x||x.id!==targets[i].id
          ||x.label!==targets[i].label
          ||dis70(x.targetLufs,targets[i].targetLufs)
          ||dis70(x.gainDb,targets[i].gainDb)
          ||dis70(x.resultingPeakDb,targets[i].resultingPeakDb)
          ||x.verdict!==targets[i].verdict)));
  if(callerMismatch){inconsistent=true;
    for(let i=reasons.length-1;i>=0;i--)
      if(/^Passed:/.test(reasons[i]))reasons.splice(i,1);
    reasons.push('Caller verdict/reasons/derived loudness copies disagreed with the measured facts; derived values above replace them.');
    if(verdict.startsWith('Passed'))
      verdict='Warning — measurement facts are inconsistent';}
  return {...derived,inconsistentFacts:inconsistent,
    callerMismatch,callerFactsConsistent:!callerMismatch,
    verdict,reasons};
}
export function loudnessExports(input,{fileName='',generatedAt=null}={}){
  const strip70=v=>typeof v!=='string'
    ||/[\u0000-\u0008\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v)
    ||/(^|[\r\n])\s*-?\s*(passed|verdict|warning|failed|ready)\s*[:\u2014]/i.test(v)
    ?'':oneLine(v).slice(0,300);
  fileName=strip70(fileName);
  generatedAt=strip70(generatedAt)||null;
  const a=loudnessAnalysis(input);
  return reportExports({title:'Finalora A11 — Loudness Report',
    tool:'Finalora A11 Loudness Meter',fileName,generatedAt,analysis:a,
    csv:metricCsv([['integrated_lufs',a.integratedLufs],
      ['momentary_max_lufs',a.momentaryMaxLufs],
      ['short_term_max_lufs',a.shortTermMaxLufs],
      ['short_term_minus_integrated_lu',a.shortTermMinusIntegratedLu],
      ['momentary_minus_short_term_lu',a.momentaryMinusShortTermLu],
      ['sample_peak_dbfs',a.samplePeakDbfs],
      ['headroom_db',a.headroomDb],
      ['loudest_rms_dbfs',a.loudestRmsDbfs],
      ['crest_factor_db',a.crestFactorDb],
      ['channels_measured',a.channelCount],
      ['gated_blocks',a.gatedBlockCount],['total_blocks',a.blockCount],
      ['gated_share_pct',a.gatedSharePct],
      ['relative_gate_lufs',a.relativeGateLufs],
      ['plain_gain_targets',a.plainGainTargets],
      ['gated_out_blocks',a.gatedOutBlocks],
      ['gated_out_pct',a.gatedOutPct],
      ['quietest_rms_dbfs',a.quietestRmsDbfs],
      ['rms_spread_db',a.rmsSpreadDb],
      ['channels_supplied',a.channelsSupplied],
      ['nearest_target',a.nearestTarget],
      ['nearest_target_gain_db',a.nearestTargetGainDb],
      ['inconsistent_facts',a.inconsistentFacts],
      ['caller_mismatch',a.callerMismatch],
      ['sample_rate',a.sampleRate],['verdict',a.verdict]]),
    lines:[`Integrated: ${a.integratedLufs??'below gate'} LUFS · Sample peak: ${a.samplePeakDbfs??'—'} dBFS · Headroom: ${a.headroomDb??'—'} dB`,
      `Gated blocks: ${a.gatedBlockCount??'—'} of ${a.blockCount??'—'} (${a.gatedSharePct??'—'}%) · Crest factor: ${a.crestFactorDb??'—'} dB · Plain-gain targets: ${a.plainGainTargets??'—'} of ${a.targets.length}`],
    mdLines:['','| Target | Gain needed (dB) | Resulting peak (dBFS) |','|---|---:|---:|',
      ...a.targets.map(x=>`| ${mdSafe(x.label)} (${x.targetLufs} LUFS) | ${x.gainDb??'—'} | ${x.resultingPeakDb??'—'} |`)],
    limitations:'BS.1770 measurement of the browser-decoded signal, not a certified broadcast meter. Sample peak is not true-peak. Target gains are plain-gain arithmetic; no limiter is simulated.'});
}
