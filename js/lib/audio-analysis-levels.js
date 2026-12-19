// Audio Studio levels analysis helpers (A03/A04/A05; Round 30 lazy
// split of analysis-audio.js, moved verbatim; measured facts only,
// Node-testable, no browser globals). Dynamically imported by
// tools/audio.js on file pick; see analysis-audio.js barrel.
import {toCsv} from './text.js';
import {finite,round,numOrNull,mdSafe,reportExports} from './analysis-shared.js';
// Round 27 pass 26 helpers: hostile caller facts are normalised, never
// trusted (counts whole/non-negative, names single-line).
const oneLine=v=>String(v??'').replace(/[\r\n]+/g,' ').trim();
const countOrNull=v=>{const n=numOrNull(v);return n===null||n<0?null:Math.floor(n);};

// ---- A03 peak analysis + exports ---------------------------------------------
// perChannel: [{peak (linear), peakDb, rmsDb}] as measured; -Infinity dB
// (silence) becomes null, never a fake number.
// Round 34 pass 33: linear and dB peaks are cross-checked (a caller
// pair that disagrees cannot hide full scale or invent headroom),
// silence contradictions and absurd dB/channel counts are flagged.
// Round 51 pass 50 (A03): string/boolean peak facts (a boolean
// peak previously Failed as full scale, strings Passed), a row
// with no measured fact at all (previously just "silent") and a
// -Infinity dB contradicting a positive linear peak are
// inconsistent; name/stamp string-only, control-free. An explicit
// -Infinity dB with a zero/absent linear peak stays honest silence.
const clean51=v=>typeof v==='string'
  ?v.replace(/[\u0000-\u001f\u007f]+/g,' ').trim():'';
// Round 68 pass 63 (A03): caller per-row derived copies
// (crest/silent/full-scale/channel/verdict) that disagree,
// an RMS with no peak, an implausible crest and a linear
// peak beyond +12 dB downgrade (previously Passed); forged/
// bidi name/stamp dropped whole in exports.
const clean63=v=>{if(typeof v!=='string')return '';
  const t=v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,' ')
    .trim();
  return /^(passed|verdict|warning|failed|ready)\s*[:\u2014-]/i
    .test(t)?'':t.slice(0,255);};
export function peakAnalysis(perChannel){
  if(!Array.isArray(perChannel)||!perChannel.length)
    throw new Error('perChannel must be a non-empty list.');
  if(perChannel.length>64)
    throw new Error('Channel count is implausibly large.');
  const db=v=>typeof v==='number'&&Number.isFinite(v)?round(v,2):null;
  let inconsistent=false,unmeasured=0,callerMismatch=false;
  const rows=perChannel.map((p,i)=>{
    if([p?.peak,p?.peakDb,p?.rmsDb].some(v=>v!==undefined&&v!==null
      &&typeof v!=='number'))inconsistent=true;
    let peak=typeof p?.peak==='number'&&Number.isFinite(p.peak)
      ?p.peak:null,peakDb=db(p?.peakDb);
    const rmsDb=db(p?.rmsDb);
    if(peak===null&&peakDb===null&&rmsDb===null
      &&p?.peakDb!==-Infinity){unmeasured++;inconsistent=true;}
    if(p?.peakDb===-Infinity&&peak!==null&&peak>0)inconsistent=true;
    if(p?.rmsDb===-Infinity&&rmsDb===null&&peakDb!==null)
      inconsistent=true;
    if(peak!==null&&peak<0){peak=null;inconsistent=true;}
    if((peakDb!==null&&(peakDb>12||peakDb<-200))
      ||(rmsDb!==null&&(rmsDb>12||rmsDb<-200)))inconsistent=true;
    if(peak!==null&&peakDb!==null){
      if(peak===0){inconsistent=true;peakDb=null;}
      else if(Math.abs(20*Math.log10(peak)-peakDb)>0.05){
        inconsistent=true;peakDb=round(20*Math.log10(peak),2);}
    }else if(peakDb===null&&peak!==null&&peak>0)
      peakDb=round(20*Math.log10(peak),2);
    else if(peak===null&&peakDb!==null)peak=round(10**(peakDb/20),4);
    if(rmsDb!==null&&peakDb!==null&&rmsDb>peakDb)inconsistent=true;
    const crestOk=peakDb!==null&&rmsDb!==null&&rmsDb<=peakDb;
    const crest=crestOk?round(peakDb-rmsDb,2):null;
    const silent=peakDb===null;
    const atFullScale=(peak!==null&&peak>=0.999)
      ||(peakDb!==null&&peakDb>=0);
    if((rmsDb!==null&&peakDb===null&&p?.peakDb!==-Infinity)
      ||(peak!==null&&peak>4)||(crest!==null&&crest>90))
      inconsistent=true;
    const dis=(v,d,tol=0.011)=>v!==undefined&&v!==null
      &&(d===null||typeof v!=='number'||!Number.isFinite(v)
        ||Math.abs(v-d)>tol);
    if(dis(p?.crestFactorDb,crest)||dis(p?.channel,i+1,0)
      ||(p?.silent!==undefined&&p.silent!==silent)
      ||(p?.atFullScale!==undefined&&p.atFullScale!==atFullScale)
      ||'verdict' in Object(p)||'reasons' in Object(p))
      {inconsistent=true;callerMismatch=true;}
    return {channel:i+1,peakLinear:peak===null?null:round(peak,4),
      peakDb,rmsDb,crestFactorDb:crest,silent,atFullScale};
  });
  const audible=rows.filter(r=>r.peakDb!==null);
  const overallPeakDb=audible.length?Math.max(...audible.map(r=>r.peakDb)):null;
  const loudest=audible.length
    ?audible.reduce((m,r)=>r.peakDb>m.peakDb?r:m,audible[0]):null;
  const loudestRmsDb=rows.some(r=>r.rmsDb!==null)
    ?Math.max(...rows.map(r=>r.rmsDb??-Infinity)):null;
  const imbalanceDb=audible.length>1
    ?round(Math.max(...audible.map(r=>r.peakDb))
      -Math.min(...audible.map(r=>r.peakDb)),2):null;
  const silentChannels=rows.filter(r=>r.silent).map(r=>r.channel);
  const reasons=[];
  if(!audible.length)reasons.push('Every channel is silent — there is no peak to measure.');
  if(rows.some(r=>r.atFullScale))
    reasons.push(`Channel(s) ${rows.filter(r=>r.atFullScale).map(r=>r.channel).join(', ')} reach full scale (≥0.999) — clipping is likely; re-export with headroom.`);
  else if(overallPeakDb!==null&&overallPeakDb>-1)
    reasons.push(`Overall peak ${overallPeakDb} dBFS leaves under 1 dB headroom; lossy re-encoding can push it over.`);
  if(silentChannels.length&&audible.length)
    reasons.push(`Channel(s) ${silentChannels.join(', ')} are silent while others are not — check for a one-sided recording.`);
  if(imbalanceDb!==null&&imbalanceDb>6)
    reasons.push(`Channel peak imbalance is ${imbalanceDb} dB — one side is much hotter; check balance before delivery.`);
  if(rows.some(r=>r.peakDb!==null&&r.rmsDb!==null&&r.rmsDb>r.peakDb))
    reasons.push('A channel RMS sits above its sample peak, which cannot happen in one measurement — that crest factor is not reported.');
  if(unmeasured)
    reasons.push(`${unmeasured} channel row(s) carried no measured peak or RMS fact at all, so silence cannot be told from missing measurement there.`);
  if(inconsistent)
    reasons.push('Linear/dB peak facts disagreed (or a value was non-numeric or implausible); peaks above are derived from the linear measurement where present.');
  const verdict=rows.some(r=>r.atFullScale)?'Failed — full-scale peak (likely clipping)'
    :inconsistent?'Warning — inconsistent peak facts'
    :reasons.length?'Warning':'Passed (peak/headroom checks)';
  if(verdict.startsWith('Passed'))
    reasons.push(`Passed: ${rows.length} channel(s) measured; overall peak ${overallPeakDb} dBFS leaves ${round(-overallPeakDb,2)} dB headroom${imbalanceDb!==null?`, channel imbalance ${imbalanceDb} dB`:''} — peak/headroom checks passed.`);
  return {channels:rows,channelCount:rows.length,
    audibleChannelCount:audible.length,
    silentChannelCount:silentChannels.length,
    loudestChannel:loudest?loudest.channel:null,
    quietestAudibleDb:audible.length
      ?Math.min(...audible.map(r=>r.peakDb)):null,
    inconsistentFacts:inconsistent,overallPeakDb,
    headroomDb:overallPeakDb===null?null:round(-overallPeakDb,2),
    gainToMinus1Db:overallPeakDb===null?null:round(-1-overallPeakDb,2),
    gainToMinus3Db:overallPeakDb===null?null:round(-3-overallPeakDb,2),
    crestFactorDb:overallPeakDb!==null&&loudestRmsDb!==null
      &&loudestRmsDb<=overallPeakDb
      ?round(overallPeakDb-loudestRmsDb,2):null,
    channelImbalanceDb:imbalanceDb,silentChannels,
    unmeasuredChannelCount:unmeasured,callerMismatch,
    fullScaleCount:rows.filter(r=>r.atFullScale).length,
    audiblePct:round(audible.length/rows.length*100,1),
    maxCrestFactorDb:rows.some(r=>r.crestFactorDb!==null)
      ?Math.max(...rows.filter(r=>r.crestFactorDb!==null)
        .map(r=>r.crestFactorDb)):null,
    overFullScaleCount:rows.filter(r=>r.peakLinear!==null
      &&r.peakLinear>1).length,
    maxPeakLinear:rows.some(r=>r.peakLinear!==null)
      ?Math.max(...rows.map(r=>r.peakLinear??0)):null,
    minCrestFactorDb:rows.some(r=>r.crestFactorDb!==null)
      ?Math.min(...rows.filter(r=>r.crestFactorDb!==null)
        .map(r=>r.crestFactorDb)):null,
    verdict,reasons};
}

export function peakExports(perChannel,{fileName='',generatedAt=null}={}){
  fileName=clean63(fileName);
  generatedAt=clean63(generatedAt).slice(0,80)||null;
  const a=peakAnalysis(perChannel);
  const limitations='Sample peak of the browser-decoded signal. Inter-sample (true) peaks can be higher after D/A conversion or lossy encoding; −1 dBFS is a common delivery ceiling, not a guarantee.';
  return {analysis:a,
    csv:toCsv(a.channels.map(c=>({channel:c.channel,peak_linear:c.peakLinear??'',
      peak_dbfs:c.peakDb??'',rms_dbfs:c.rmsDb??'',
      crest_factor_db:c.crestFactorDb??'',silent:c.silent,
      at_full_scale:c.atFullScale,overall_peak_dbfs:a.overallPeakDb??'',
      headroom_db:a.headroomDb??'',gain_to_minus1_db:a.gainToMinus1Db??'',
      gain_to_minus3_db:a.gainToMinus3Db??'',
      channel_imbalance_db:a.channelImbalanceDb??'',verdict:a.verdict,
      audible_channels:a.audibleChannelCount,
      loudest_channel:a.loudestChannel??'',
      channel_count:a.channelCount,
      silent_channels:a.silentChannelCount,
      quietest_audible_dbfs:a.quietestAudibleDb??'',
      crest_factor_overall_db:a.crestFactorDb??'',
      min_crest_factor_db:a.minCrestFactorDb??'',
      max_peak_linear:a.maxPeakLinear??'',
      over_full_scale_count:a.overFullScaleCount,
      unmeasured_channels:a.unmeasuredChannelCount,
      inconsistent_facts:a.inconsistentFacts,
      caller_mismatch:a.callerMismatch,
      full_scale_count:a.fullScaleCount,audible_pct:a.audiblePct,
      max_crest_factor_db:a.maxCrestFactorDb??''})),
      ['channel','peak_linear','peak_dbfs','rms_dbfs','crest_factor_db','silent',
       'at_full_scale','overall_peak_dbfs','headroom_db','gain_to_minus1_db',
       'gain_to_minus3_db','channel_imbalance_db','verdict',
       'audible_channels','loudest_channel','channel_count',
       'silent_channels','quietest_audible_dbfs',
       'crest_factor_overall_db','min_crest_factor_db',
       'max_peak_linear','over_full_scale_count','unmeasured_channels',
       'inconsistent_facts','caller_mismatch','full_scale_count',
       'audible_pct','max_crest_factor_db']),
    markdown:['# Finalora A03 — Peak Analysis','',
      `- File: ${mdSafe(fileName)}`,`- Generated: ${generatedAt||'—'}`,
      `- Overall sample peak: ${a.overallPeakDb??'−∞ (silent)'} dBFS`,
      `- Headroom: ${a.headroomDb??'—'} dB · Gain to −1 dBFS: ${a.gainToMinus1Db??'—'} dB · Gain to −3 dBFS: ${a.gainToMinus3Db??'—'} dB`,
      `- Channels: ${a.channelCount} (${a.audibleChannelCount} audible, loudest ${a.loudestChannel??'—'}) · Silent: ${a.silentChannels.join(', ')||'none'} · Imbalance: ${a.channelImbalanceDb??'—'} dB · Crest: ${a.crestFactorDb??'—'} dB`,
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${mdSafe(r)}`),'',
      '## Limitations','',limitations,''].join('\n'),
    txt:['Finalora A03 — Peak Analysis',
      ...(fileName?[`File: ${fileName}`]:[]),
      `Overall sample peak: ${a.overallPeakDb??'−∞ (silent)'} dBFS · Headroom: ${a.headroomDb??'—'} dB · Gain to −1/−3 dBFS: ${a.gainToMinus1Db??'—'}/${a.gainToMinus3Db??'—'} dB`,
      `Channels: ${a.channelCount} (${a.audibleChannelCount} audible, loudest ${a.loudestChannel??'—'}) · Silent: ${a.silentChannels.join(', ')||'none'} · Imbalance: ${a.channelImbalanceDb??'—'} dB · Crest: ${a.crestFactorDb??'—'} dB`,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      ...a.channels.map(c=>`Channel ${c.channel}: peak ${c.peakDb??'−∞'} dBFS, RMS ${c.rmsDb??'−∞'} dBFS, crest ${c.crestFactorDb??'—'} dB`),
      '',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora A03 Peak Analyzer',fileName,
      generatedAt,...a,limitations},null,2)};
}

// ---- A04 clipping verdict + exports (Round 22 pass 21; Round 30 deepened) --
// Counts are the measured decoded signal; threshold dB and percent are
// derived (20·log10, count ÷ decoded samples), never trusted from the
// caller, and impossible rows (run longer than count, counts shrinking
// as the threshold loosens) are normalised or flagged, not repeated.
// Round 46 pass 45 (A04): non-number/fractional threshold, count,
// run and meta facts (boolean/string previously Passed), duplicate
// thresholds disagreeing on count/run, a run longer than its count
// or zero with samples present, and a caller percent contradicting
// its count are inconsistent; the Passed: reason no longer survives
// a downgraded verdict. Name/method/stamp string-only in exports.
// Round 69 pass 64 (A04): caller loosest/longest/percent/clean/
// gap/duplicate/per-minute copies and per-row thresholdDb copies
// that disagree, and a sub-sample duration rounding to a zero
// sample total (previously Passed with a NaN percent) downgrade;
// forged/bidi name/method/stamp dropped whole in exports.
export function clippingAnalysis(rows,{channels=null,sampleRate=null,
    durationSec=null,totalSamples:callerTotal=null,
    strictestCount:callerStrict=null,
    thresholdCount:callerThresholds=null,...caller}={}){
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('Clipping threshold rows are required.');
  const chRaw=countOrNull(channels),
    ch=chRaw!==null&&chRaw>=1&&chRaw<=32?chRaw:null;
  const rateRaw=numOrNull(sampleRate),
    rate=rateRaw!==null&&rateRaw>=1000&&rateRaw<=768000
      ?Math.round(rateRaw):null;
  const durRaw=numOrNull(durationSec),
    dur=durRaw!==null&&durRaw>0&&durRaw<=86400?round(durRaw,3):null;
  // Pass 38: absurd rate/duration (1e12 Hz/s previously Passed with
  // a caller percent believed), invalid supplied meta and dropped threshold rows downgrade.
  let inconsistentFacts=(channels!==null&&ch===null)||
    (sampleRate!==null&&rate===null)||
    (durationSec!==null&&dur===null)
    ||[channels,sampleRate,durationSec].some(v=>v!==null
      &&v!==undefined&&typeof v!=='number')
    ||(typeof channels==='number'&&channels!==Math.floor(channels))
    ||(typeof sampleRate==='number'&&sampleRate!==Math.round(sampleRate))
    ||dur===0||rows.length>1024;
  let duplicateThresholds=0;
  const totalSamples=ch!==null&&rate!==null&&dur!==null
    ?Math.round(dur*rate)*ch:null;
  if(totalSamples===0)inconsistentFacts=true;
  const byThreshold=new Map();
  for(const r of rows){
    const threshold=numOrNull(r?.threshold);
    if(threshold===null||threshold<=0||threshold>1){
      inconsistentFacts=true;continue;}
    const count=countOrNull(r?.count)??0;
    if(count>1e12||(r?.count!==undefined&&countOrNull(r.count)===null))
      inconsistentFacts=true;
    if([r?.threshold,r?.count,r?.longestRun,r?.percent,r?.thresholdDb]
      .some(v=>v!==undefined&&v!==null&&typeof v!=='number')
      ||(r?.thresholdDb!==undefined&&r.thresholdDb!==null
        &&(typeof r.thresholdDb!=='number'
          ||!Number.isFinite(r.thresholdDb)
          ||Math.abs(r.thresholdDb
            -round(20*Math.log10(threshold),2))>0.011))
      ||(typeof r?.count==='number'&&r.count!==Math.floor(r.count))
      ||(typeof r?.longestRun==='number'
        &&(r.longestRun!==Math.floor(r.longestRun)
          ||(count>0&&(r.longestRun>count||r.longestRun===0))))
      ||(totalSamples===null&&typeof r?.percent==='number'
        &&count===0&&r.percent>0))
      inconsistentFacts=true;
    const prev=byThreshold.get(threshold);
    if(prev){duplicateThresholds++;
      if(prev.count!==count
        ||(countOrNull(r?.longestRun)??0)!==(prev.longestRun??0))
        inconsistentFacts=true;}
    // Round 56 pass 55 (A04): a caller percent contradicting the
    // derived share (99% at zero count previously Passed) or
    // outside 0-100 is inconsistent; derived percent wins.
    const pct=numOrNull(r?.percent);
    if(pct!==null&&(pct<0||pct>100
      ||(totalSamples!==null&&totalSamples>0&&count<=totalSamples
        &&Math.abs(pct-count/totalSamples*100)
          >Math.max(0.5,count/totalSamples*10))))inconsistentFacts=true;
    byThreshold.set(threshold,{
      threshold,count:Math.max(count,prev?.count??0),
      callerPercent:numOrNull(r?.percent),
      longestRun:Math.min(Math.max(count,prev?.count??0),
        Math.max(countOrNull(r?.longestRun)??0,prev?.longestRun??0))});
  }
  const clean=[...byThreshold.values()]
    .sort((x,y)=>y.threshold-x.threshold)
    .map(r=>({threshold:r.threshold,
      thresholdDb:round(20*Math.log10(r.threshold),2),
      count:r.count,
      percent:totalSamples!==null
        ?(totalSamples>0&&r.count<=totalSamples
          ?round(r.count/totalSamples*100,6):null)
        :(r.callerPercent!==null&&r.callerPercent>=0&&r.callerPercent<=100
          ?round(r.callerPercent,6):null),
      longestRun:r.longestRun}));
  // Caller percent is ignored in favour of the derived share
  // (round-30 precedent), so a lying copy cannot falsify the report.
  if(!clean.length)throw new Error('Clipping threshold rows are required.');
  const strict=clean[0],loose=clean[clean.length-1];
  const overTotal=totalSamples!==null&&clean.some(r=>r.count>totalSamples);
  const nonMonotonic=clean.some((r,i)=>i>0&&r.count<clean[i-1].count);
  const dis64=(v,d,tol=0.011)=>v!==undefined&&v!==null
    &&(d===null||typeof v!=='number'||!Number.isFinite(v)
      ||Math.abs(v-d)>tol);
  const callerMismatch=(callerTotal!==null
      &&callerTotal!==totalSamples)
    ||(callerStrict!==null&&callerStrict!==strict.count)
    ||(callerThresholds!==null&&callerThresholds!==clean.length)
    ||dis64(caller.loosestCount,loose.count,0)
    ||dis64(caller.longestRun,strict.longestRun,0)
    ||dis64(caller.strictestPercent,strict.percent,0.000001)
    ||dis64(caller.cleanSamples,
      totalSamples!==null&&strict.count<=totalSamples
        ?totalSamples-strict.count:null,0)
    ||dis64(caller.strictestPerMinute,
      dur?round(strict.count/(dur/60),2):null)
    ||dis64(caller.gapCount,loose.count-strict.count,0)
    ||dis64(caller.duplicateThresholds,duplicateThresholds,0)
    ||(caller.percentDerived!==undefined
      &&caller.percentDerived!==(totalSamples!==null))
    ||'verdict' in caller||'reasons' in caller
    ||'inconsistentFacts' in caller||'callerMismatch' in caller;
  if(callerMismatch)inconsistentFacts=true;
  const clean0=strict.count===0&&!inconsistentFacts
    &&!overTotal&&!nonMonotonic;
  const reasons=[strict.count===0
    ?`${clean0?'Passed: no':'No'} decoded sample reaches the strictest threshold (${strict.threshold}, ${strict.thresholdDb} dBFS)${totalSamples!==null?` out of ${totalSamples} decoded sample(s)`:''}.`
    :`${strict.count} decoded sample(s) (${strict.percent??'—'}%) reach the strictest threshold (${strict.threshold}, ${strict.thresholdDb} dBFS); longest run ${strict.longestRun} sample(s).`];
  if(clean.length>1)
    reasons.push(`${loose.count} sample(s) reach the loosest threshold shown (${loose.threshold}, ${loose.thresholdDb} dBFS) — the gap between rows is how close the programme sits to full scale.`);
  if(strict.longestRun>=10)
    reasons.push('A run of 10+ consecutive samples at the strictest threshold is a flattened peak, not a single transient.');
  if(overTotal)
    reasons.push('A threshold count exceeds the decoded sample total implied by channels × sample rate × duration, which cannot happen in one measurement — that percent is not reported.');
  if(nonMonotonic)
    reasons.push('Counts shrink as the threshold loosens, which cannot happen in one measurement — the rows are inconsistent, so only the strictest count is judged.');
  if(inconsistentFacts)
    reasons.push('A supplied channel/rate/duration/count/percent fact was absurd, invalid, duplicated or disagreed with the derived sample total, so no clean Passed verdict is given.');
  return {rows:clean,channels:ch,sampleRate:rate,durationSec:dur,
    totalSamples,thresholdCount:clean.length,
    strictestCount:strict.count,strictestPercent:strict.percent,
    loosestCount:loose.count,longestRun:strict.longestRun,
    inconsistentFacts:!!(inconsistentFacts||overTotal||nonMonotonic),
    cleanSamples:totalSamples!==null&&strict.count<=totalSamples
      ?totalSamples-strict.count:null,
    strictestPerMinute:dur?round(strict.count/(dur/60),2):null,
    gapCount:loose.count-strict.count,duplicateThresholds,
    percentDerived:totalSamples!==null,callerMismatch,
    rowsShown:Math.min(clean.length,200),
    rowsTruncated:Math.max(0,clean.length-200),
    verdict:strict.count>=10?'Failed — clipping at the strictest threshold'
      :strict.count>0?'Warning — a few samples at full scale'
      :(overTotal||nonMonotonic||inconsistentFacts)
        ?'Warning — threshold rows are inconsistent'
      :'Passed — no samples at the strictest threshold',reasons};
}
export function clippingExports(rows,{fileName='',generatedAt=null,
    method='',...meta}={}){
  fileName=clean63(fileName);
  method=clean63(method).slice(0,240);
  generatedAt=clean63(generatedAt).slice(0,80)||null;
  const a=clippingAnalysis(rows,meta);
  return reportExports({title:'Finalora A04 — Clipping Report',
    tool:'Finalora A04 Clipping Detector',fileName,generatedAt,analysis:a,
    csv:toCsv(a.rows.slice(0,200).map(r=>({threshold:r.threshold,
      threshold_dbfs:r.thresholdDb,count:r.count,
      percent:r.percent===null?'':r.percent,
      longest_run:r.longestRun,total_samples:a.totalSamples??'',
      verdict:a.verdict,clean_samples:a.cleanSamples??'',
      strictest_per_minute:a.strictestPerMinute??'',
      duplicate_thresholds:a.duplicateThresholds,
      percent_derived:a.percentDerived,
      inconsistent_facts:a.inconsistentFacts,
      channels:a.channels??'',sample_rate:a.sampleRate??'',
      duration_sec:a.durationSec??'',
      strictest_count:a.strictestCount,
      caller_mismatch:a.callerMismatch,
      loosest_count:a.loosestCount,gap_count:a.gapCount,
      strictest_percent:a.strictestPercent??'',
      threshold_count:a.thresholdCount,
      rows_shown:a.rowsShown,rows_truncated:a.rowsTruncated})),
      ['threshold','threshold_dbfs','count','percent','longest_run',
       'total_samples','verdict','clean_samples',
       'strictest_per_minute','duplicate_thresholds',
       'percent_derived','inconsistent_facts','channels',
       'sample_rate','duration_sec','strictest_count',
       'caller_mismatch','loosest_count','gap_count',
       'strictest_percent','threshold_count',
       'rows_shown','rows_truncated']),
    lines:[`Channels: ${a.channels??'—'} · Sample rate: ${a.sampleRate??'—'} Hz · Duration: ${a.durationSec??'—'}s · Decoded samples: ${a.totalSamples??'—'}`,
      `Strictest threshold: ${a.rows[0].threshold} (${a.rows[0].thresholdDb} dBFS) · Samples at/above it: ${a.strictestCount} (${a.strictestPercent??'—'}%) · Longest run: ${a.longestRun}`,
      ...(method?[`Method: ${method}`]:[])],
    mdLines:['','| Threshold | dBFS | Samples | Longest run |','|---:|---:|---:|---:|',
      ...a.rows.slice(0,50).map(r=>`| ${r.threshold} | ${r.thresholdDb} | ${r.count} | ${r.longestRun} |`),
      ...(a.rows.length>50?[`| … | ${a.rows.length-50} more threshold row(s) in JSON/CSV | | |`]:[])],
    extra:{thresholds:a.rows.slice(0,200),rows:a.rows.slice(0,200),
      method:method||null},
    limitations:'Counts are decoded samples at or above each threshold in this browser; inter-sample (true-peak) overshoot after resampling or lossy encoding is not measured. The verdict is judged at the strictest threshold only.'});
}

// ---- A05 silence summary ---------------------------------------------------
// regions: [{start,end}] seconds, as detected. Overlaps are merged for
// totals so double-counted silence can never exceed the duration.
export function silenceSummary(regions,durationSec){
  if(!Array.isArray(regions))throw new Error('Regions must be a list.');
  const dur=finite(durationSec,'durationSec');
  if(dur<0)throw new Error('durationSec cannot be negative.');
  const clean=regions.map((r,i)=>{
    const start=Math.max(0,finite(r?.start,`regions[${i}].start`));
    const end=Math.min(dur||Infinity,finite(r?.end,`regions[${i}].end`));
    if(end<start)throw new Error(`regions[${i}] ends before it starts.`);
    return {start,end,length:end-start};
  }).filter(r=>r.length>0).sort((a,b)=>a.start-b.start);
  const merged=[];
  for(const r of clean){
    const last=merged[merged.length-1];
    if(last&&r.start<=last.end){last.end=Math.max(last.end,r.end);last.length=last.end-last.start;}
    else merged.push({...r});
  }
  const total=merged.reduce((s,r)=>s+r.length,0);
  const longest=merged.reduce((m,r)=>r.length>(m?.length??-1)?r:m,null);
  // Round 45 pass 44: non-number/out-of-range region facts are
  // flagged on the summary instead of silently coerced/clamped.
  const inconsistentFacts=typeof durationSec!=='number'||dur>604800
    ||regions.some(r=>typeof r?.start!=='number'
      ||typeof r?.end!=='number'||r.start<0
      ||(dur>0&&r.end>dur));
  return {regions:merged,count:merged.length,inconsistentFacts,
    totalSilenceSec:round(total,3),
    silencePct:dur>0?round(total/dur*100,1):0,
    speechSec:round(Math.max(0,dur-total),3),
    longest:longest?{start:longest.start,end:longest.end,length:round(longest.length,3)}:null,
    leadingSec:merged.length&&merged[0].start===0?round(merged[0].length,3):0,
    trailingSec:merged.length&&dur>0&&merged[merged.length-1].end>=dur-1e-9
      ?round(merged[merged.length-1].length,3):0,
    // Speech segments are the gaps between merged silence regions.
    speechSegments:merged.length?merged.length+1-(merged[0].start===0?1:0)
      -(dur>0&&merged[merged.length-1].end>=dur-1e-9?1:0):(dur>0?1:0)};
}

export function silenceExports(summary,{thresholdDb=null,minSeconds=null,
    durationSec=null,fileName='',generatedAt=null}={}){
  const strip=v=>oneLine(v)
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g,' ').trim();
  fileName=strip(fileName);
  generatedAt=generatedAt===null?null:strip(generatedAt)||null;
  const a=silenceAnalysis(summary,{thresholdDb,minSeconds,durationSec});
  // Rows are the derived merged regions, not raw caller rows.
  const rows=a.regions.map((r,i)=>({index:i+1,
    startSec:r.start,endSec:r.end,lengthSec:r.length}));
  const limitations='Regions are where the decoded signal stayed below the chosen threshold for at least the minimum length; quiet speech below the threshold counts as silence. Thresholds are settings, not a quality judgement.';
  const lines=[`Threshold: ${a.thresholdDb??'—'} dB · Minimum length: ${a.minSeconds??'—'}s`,
    `Regions: ${a.count} · Silence: ${a.totalSilenceSec??'—'}s (${a.silencePct}%, average ${a.averageRegionSec??'—'}s)`,
    `Non-silent: ${a.speechSec??'—'}s in ${a.speechSegments??'—'} segment(s)`];
  return {analysis:a,
    csv:toCsv(rows.map(r=>({...r,threshold_db:a.thresholdDb??'',
      min_seconds:a.minSeconds??'',silence_pct:a.silencePct,
      speech_pct:a.speechPct??'',verdict:a.verdict,
      duration_sec:a.durationSec??'',
      total_silence_sec:a.totalSilenceSec,
      inconsistent_facts:a.inconsistentFacts})),
      ['index','startSec','endSec','lengthSec','threshold_db',
       'min_seconds','silence_pct','speech_pct','verdict',
       'duration_sec','total_silence_sec','inconsistent_facts']),
    txt:['Finalora A05 — Silence Report',
      ...(fileName?[`File: ${fileName}`]:[]),...lines,
      `Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      limitations,''].join('\n'),
    markdown:['# Finalora A05 — Silence Report','',
      ...(fileName?[`- File: ${mdSafe(fileName)}`]:[]),
      `- Generated: ${generatedAt||'—'}`,
      ...lines.map(l=>`- ${mdSafe(l)}`),
      `- Verdict: ${a.verdict}`,...a.reasons.map(r=>`- ${r}`),'',
      '## Limitations','',limitations,''].join('\n'),
    json:JSON.stringify({tool:'Finalora A05 Silence Finder',fileName,
      generatedAt,thresholdDb:a.thresholdDb,minSeconds:a.minSeconds,
      durationSec:a.durationSec,count:a.count,
      totalSilenceSec:a.totalSilenceSec,silencePct:a.silencePct,
      speechPct:a.speechPct,verdict:a.verdict,reasons:a.reasons,
      speechSec:a.speechSec,speechSegments:a.speechSegments,
      longest:a.longest,leadingSec:a.leadingSec,
      trailingSec:a.trailingSec,droppedRegions:a.droppedRegions,
      overlappingRegions:a.overlappingRegions,
      callerTotalsConsistent:a.callerTotalsConsistent,
      inconsistentFacts:a.inconsistentFacts,
      durationMinutes:a.durationMinutes,
      averageRegionSec:a.averageRegionSec,
      longestSharePct:a.longestSharePct,
      regions:rows,limitations},null,2),
  };
}

// ---- Round 21 pass 20: A05 silence verdict --------------------------------
// Thinnest audio handler left (regions table, JSON/CSV only, no verdict).
// Input is the silenceSummary result plus the settings that produced it;
// thresholds are user settings, not a judgement of the recording.
export function silenceAnalysis(summary,{thresholdDb=null,
    minSeconds=null,durationSec=null}={}){
  if(!summary||typeof summary!=='object'||!Array.isArray(summary.regions))
    throw new Error('A silence summary with regions is required.');
  // Round 45 pass 44: non-number settings/regions, a threshold
  // above 0 dBFS, absurd duration/minimum, dropped/overlapping/
  // beyond-duration/below-minimum regions and caller pct/speech
  // facts contradicting the regions downgrade Ready (previously
  // a 999 dB threshold Passed); a Passed: reason is added and
  // merged regions/averages are derived for exports.
  const durRaw=numOrNull(durationSec);
  const dur=durRaw!==null&&durRaw>0?durRaw:null;
  let inconsistent=[thresholdDb,minSeconds,durationSec].some(
      v=>v!==null&&v!==undefined&&typeof v!=='number')
    ||(durRaw!==null&&durRaw<=0)||(dur!==null&&dur>604800)
    ||summary.regions.some(r=>!r||typeof r!=='object'
      ||typeof r.start!=='number'||typeof r.end!=='number'
      ||r.start<0||r.end<=r.start||(dur!==null&&r.end>dur));
  // Recompute from the regions themselves (merged, clamped) whenever
  // the duration is known; caller totals/counts are never trusted.
  const cleanRegions=summary.regions
    .map(r=>({start:numOrNull(r?.start),end:numOrNull(r?.end)}))
    .filter(r=>r.start!==null&&r.end!==null&&r.end>r.start&&r.end>0)
    .map(r=>({start:Math.max(0,r.start),end:dur?Math.min(dur,r.end):r.end}))
    .filter(r=>r.end>r.start);
  const sum=dur?silenceSummary(cleanRegions,dur):null;
  const mergedRegions=sum?sum.regions
    :[...cleanRegions].sort((a,b)=>a.start-b.start);
  const count=sum?sum.count:cleanRegions.length;
  const total=sum?sum.totalSilenceSec
    :round(cleanRegions.reduce((n,r)=>n+(r.end-r.start),0),3);
  const callerSpeech=numOrNull(summary.speechSec);
  let pct=sum?sum.silencePct:null;
  if(!sum){
    // No duration: derive the share from region total + caller
    // non-silent seconds, never trust a caller percentage alone.
    if(callerSpeech!==null&&callerSpeech>=0&&total+callerSpeech>0){
      pct=round(total/(total+callerSpeech)*100,1);
      const callerPct=numOrNull(summary.silencePct);
      if(callerPct!==null&&Math.abs(callerPct-pct)>0.2)
        inconsistent=true;
    }else{
      if(summary.speechSec!==null&&summary.speechSec!==undefined
        &&(typeof summary.speechSec!=='number'||callerSpeech<0))
        inconsistent=true;
      pct=Math.min(100,Math.max(0,numOrNull(summary.silencePct)??0));
      if(numOrNull(summary.silencePct)!==null
        &&(summary.silencePct<0||summary.silencePct>100))
        inconsistent=true;
    }
  }
  const speechSec=sum?sum.speechSec
    :(callerSpeech!==null&&callerSpeech>=0?callerSpeech:null);
  const leading=sum?sum.leadingSec
    :Math.max(0,numOrNull(summary.leadingSec)??0);
  const trailing=sum?sum.trailingSec
    :Math.max(0,numOrNull(summary.trailingSec)??0);
  const longest=sum?sum.longest
    :(cleanRegions.length?cleanRegions.reduce((m,r)=>
      r.end-r.start>m.length?{start:r.start,length:round(r.end-r.start,3)}:m,
      {start:cleanRegions[0].start,length:0}):null);
  const thr=numOrNull(thresholdDb);
  const minRaw=numOrNull(minSeconds);
  const minValid=minRaw!==null&&minRaw>=0?minRaw:null;
  const sortedClean=[...cleanRegions].sort((a,b)=>a.start-b.start);
  let overlappingRegions=0;
  for(let i=1;i<sortedClean.length;i++)
    if(sortedClean[i].start<sortedClean[i-1].end)overlappingRegions++;
  const droppedRegions=summary.regions.length-cleanRegions.length;
  if((thr!==null&&(thr>0||thr<-120))
    ||(minRaw!==null&&(minRaw<0||minRaw>3600
      ||(dur!==null&&minRaw>dur)))
    ||overlappingRegions>0
    ||(minValid!==null&&mergedRegions.some(
      r=>(r.end-r.start)<minValid-0.01)))
    inconsistent=true;
  const callerTotalsConsistent=!sum||[
    ['count',sum.count],['totalSilenceSec',sum.totalSilenceSec],
    ['silencePct',sum.silencePct],['speechSec',sum.speechSec],
    ['leadingSec',sum.leadingSec],['trailingSec',sum.trailingSec],
    ['speechSegments',sum.speechSegments]].every(([k,derived])=>{
      const v=summary[k];
      return v===null||v===undefined
        ||(typeof v==='number'&&Math.abs(v-derived)<=0.011);});
  const reasons=[];
  if(count&&speechSec!==null&&speechSec<=0)
    reasons.push('No non-silent audio remains at this threshold — either the file is silent or the threshold is above the signal.');
  if(leading>=2)reasons.push(`${leading}s of leading silence before the first sound above the threshold.`);
  if(trailing>=2)reasons.push(`${trailing}s of trailing silence after the last sound above the threshold.`);
  if(longest&&longest.length>=10&&count>1)
    reasons.push(`Longest silent region is ${longest.length}s — check it is an intended pause, not a dropout.`);
  if(pct>50&&speechSec>0)
    reasons.push(`${pct}% of the file is below the threshold; quiet speech below ${thr??'the chosen'} dB counts as silence here.`);
  if(inconsistent)
    reasons.push('Some silence facts are inconsistent (non-number or out-of-range settings, dropped/overlapping/beyond-duration/below-minimum regions, or caller shares contradicting the regions); merged derived values above replace the caller copies.');
  const verdict=speechSec!==null&&speechSec<=0&&count
      ?'Failed — nothing above the threshold'
      :inconsistent?'Warning — inconsistent silence facts'
      :reasons.length?'Warning — silence worth reviewing'
      :count?'Ready — silence regions measured'
      :'Ready — no silence at these settings';
  if(verdict.startsWith('Ready'))
    reasons.push(count
      ?`Passed: ${count} silence region(s) totalling ${total}s (${pct}%); ${speechSec??'—'}s stays above the threshold in ${sum?sum.speechSegments:'—'} segment(s), with no long leading/trailing silence.`
      :`Passed: no region stayed below ${thr??'the chosen'} dB for the minimum length — the whole file is above the threshold at these settings.`);
  return {count,totalSilenceSec:total,silencePct:pct,
    speechPct:dur?round(100-pct,1)
      :(speechSec!==null?round(100-pct,1):null),speechSec,
    speechSegments:sum?sum.speechSegments:countOrNull(summary.speechSegments),
    longest,leadingSec:leading,trailingSec:trailing,
    regions:mergedRegions.map(r=>({start:round(r.start,3),
      end:round(r.end,3),length:round(r.end-r.start,3)})),
    droppedRegions,overlappingRegions,callerTotalsConsistent,
    inconsistentFacts:inconsistent,
    durationMinutes:dur?round(dur/60,3):null,
    totalSilenceMinutes:round(total/60,3),
    averageRegionSec:count?round(total/count,3):null,
    longestSharePct:longest&&total
      ?round(longest.length/total*100,1):null,
    thresholdDb:thr,minSeconds:minValid,
    durationSec:dur,verdict,reasons};
}
