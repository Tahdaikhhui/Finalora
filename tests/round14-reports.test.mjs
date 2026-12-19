// Round 14 child A: UI wiring for the Round 13 pure logic — A12 verdict/
// plan/export (audio.js), D12 verdict/report exports (document.js), V10
// live segment plan (video.js). Static wiring assertions in the style of
// round10-v10, plus pure-logic gaps the new UI depends on. No rendered
// QA is claimed: there is no browser in this environment.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audioQualityExports,documentReportExports,segmentExportPlan,
  loudnessTargetPlan} from '../js/lib/tool-analysis.js';

const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const audio=src('../js/tools/audio.js');
const doc=src('../js/tools/document.js');
const video=src('../js/tools/video.js');
const videoCat=src('../js/lib/i18n-video.js'); // Round 20 catalogue
// Handler slices so assertions cannot be satisfied by a different tool.
const a12=audio.slice(audio.indexOf('A12:'))+src('../js/lib/i18n-audio.js'); // Round 18 catalogue
const d12=doc.slice(doc.indexOf('D12:'))+src('../js/lib/i18n-document.js'); // Round 22 catalogue
const v10=video.slice(video.indexOf('V10:'),video.indexOf('V11:'))+videoCat;

test('A12: audioQualityExports lazy-loaded (Round 30) and wired into the handler',()=>{
  assert.match(audio,/import\('\.\.\/lib\/audio-analysis-report\.js'\)/);
  assert.match(audio,/const \{audioQualityExports,loudnessTargetPlan\}=m;/);
  assert.match(a12,/audioQualityExports\(\{peakDbfs:report\.peakDbfs,/);
  assert.match(a12,/clippingSamples:clip\.count/);
  assert.match(a12,/rmsDbfs:report\.rmsDbfs/);
  // Verdict merged into the existing full report; no field dropped.
  assert.match(a12,/report\.verdict=v;/);
  for(const field of ['analysisEngine','decodedSampleRate','peakDbfs',
      'clippingSamples','gatedBlocks','relativeGateLufs'])
    assert.ok(a12.includes(field),field);
  // Honest limitations text preserved in UI and Markdown download.
  assert.match(a12,/not a certified broadcast meter\. Null levels mean silence/);
  assert.match(a12,/el\('p',\{class:'hint'\},report\.limitations\)/);
  assert.match(a12,/qualityExports\.markdown\+'\\n## Full measurement limitations/);
});

test('A12: accessible verdict, reasons, measurement rows, targets table',()=>{
  assert.match(a12,/el\('p',\{role:'status',class:'status '\+verdictClass\},t\('audio\.a12\.verdictLine',\{verdict:v\.verdict\}\)\)/);
  assert.match(a12,/'aria-label':t\('audio\.a12\.reasonsAria'\)/);
  assert.match(a12,/v\.reasons\.map\(r=>el\('li',\{\},r\)\)/);
  for(const row of ['Headroom to 0 dBFS','Crest factor (peak − loudest channel RMS)',
      'Short-term max − integrated (not EBU LRA)'])
    assert.ok(a12.includes(row),row);
  assert.match(a12,/t\('audio\.a12\.measurementsCaption'\)\)/);
  // Targets table only when loudness is measurable; silence says why not.
  assert.match(a12,/Number\.isFinite\(loud\.integratedLufs\)/);
  assert.match(a12,/dataTable\(\[t\('audio\.common\.targetHead'\),t\('audio\.common\.gainNeededHead'\),t\('audio\.common\.resultingPeakHead'\),t\('audio\.common\.whatItMeansHead'\)\],\s*\n?\s*v\.targets\.map/);
  assert.match(a12,/Loudness targets are not shown: integrated loudness is below the BS\.1770 gate/);
  assert.match(a12,/does not simulate a limiter or a platform/);
});

test('A12: JSON (full) + Markdown + CSV downloads from the exports',()=>{
  assert.match(a12,/-audio-report\.json`,'application\/json'/);
  assert.match(a12,/qualityExports\.markdown/);
  assert.match(a12,/-audio-report\.md`,'text\/markdown'/);
  assert.match(a12,/downloadText\(qualityExports\.csv,/);
  assert.match(a12,/-audio-report\.csv`,'text\/csv'/);
  for(const label of ['Download full report (JSON)','Download report (Markdown)',
      'Download report (CSV)'])
    assert.ok(a12.includes(label),label);
});

test('D12: documentReportExports imported and wired, SHA-256 kept',()=>{
  // Round 29: builders lazy-load per group; D12 destructures from the
  // loaded inspect+hash module instead of a static analysis import.
  assert.match(doc,/createLazyLoader\(\(\)=>import\('\.\.\/lib\/document-analysis-inspect\.js'\)\)/);
  assert.match(doc,/const \{documentReportExports,sha256Hex\}=analysis;/);
  assert.match(d12,/documentReportExports\(\{\.\.\.detail,sizeBytes:file\.size\}/);
  assert.match(d12,/report\.analysis=a;/);
  assert.match(d12,/sha256:await sha256Hex\(file\)/);
  assert.match(d12,/\[t\('document\.d12\.shaLabel'\),report\.file\.sha256\]/);
  assert.ok(d12.includes('- SHA-256: \\`${report.file.sha256}\\`'));
  // Existing detail fields still rendered/exported, not replaced.
  for(const field of ['detail.title','detail.author','detail.subject',
      'detail.keywords','detail.creator','detail.producer','detail.created',
      'detail.modified','detail.textStatistics.words',
      'detail.textStatistics.characters'])
    assert.ok(d12.includes(field),field);
  assert.match(d12,/Encrypted\/signed PDFs and advanced redaction are not supported/);
});

test('D12: accessible verdict, page/metadata/bytes rows, text stats',()=>{
  assert.match(d12,/el\('p',\{role:'status',class:'status '\+verdictClass\},t\('document\.common\.verdictLine',\{verdict:a\.verdict\}\)\)/);
  assert.match(d12,/'aria-label':t\('document\.d12\.verdictReasonsAria'\)/);
  for(const row of ['First page size','Metadata completeness','Bytes per page',
      'Words','Characters (no spaces)','Reading time (200 wpm)'])
    assert.ok(d12.includes(row),row);
  assert.match(d12,/a\.pageSize\.namedSize/);
  assert.match(d12,/a\.metadataPresent\.join/);
  assert.match(d12,/a\.metadataMissing\.join/);
  assert.match(d12,/resultTable\(rows,t\('document\.d12\.reportCaption'\)\)/);
  assert.match(d12,/Page size is the first page only/);
  // Raw JSON demoted to a labelled disclosure, still complete.
  assert.match(d12,/el\('details',\{\},el\('summary',\{\},t\('document\.d12\.fullReportJson'\)\)/);
});

test('D12: JSON (full) + Markdown + CSV downloads from the exports',()=>{
  assert.match(d12,/-document-report\.json`,'application\/json'/);
  assert.match(d12,/reportExports\.markdown/);
  assert.match(d12,/-document-report\.md`,'text\/markdown'/);
  assert.match(d12,/downloadText\(reportExports\.csv,/);
  assert.match(d12,/-document-report\.csv`,'text\/csv'/);
  for(const label of ['Download full report (JSON)','Download report (Markdown)',
      'Download report (CSV)'])
    assert.ok(d12.includes(label),label);
});

test('V10: segmentExportPlan lazy-loaded (Round 30), live plan on start/end input',()=>{
  assert.match(video,/import\('\.\.\/lib\/video-analysis-encode\.js'\)/);
  assert.match(video,/const \{probeMediaRecorderMimeTypes,segmentExportPlan,/);
  assert.match(v10,/segmentExportPlan\(\{durationSec:durationKnown\?video\.duration:0,/);
  assert.match(v10,/sourceBytes:file\.size,maxSegmentSec:600/);
  assert.match(v10,/start\.addEventListener\('input',updatePlan\)/);
  assert.match(v10,/end\.addEventListener\('input',updatePlan\)/);
  assert.match(v10,/updatePlan\(\);/); // initial render
  for(const row of ['Segment length','Share of source','Real-time export time',
      'Estimated size','Segment cap'])
    assert.ok(v10.includes(row),row);
  assert.match(v10,/resultTable\(\[\[t\('video\.v10\.segmentLength'\),t\('video\.v10\.secondsValue',\{seconds:String\(plan\.lengthSec\)\}\)\]/);
  assert.match(v10,/t\('video\.v10\.planCaption'\)/);
  // Estimate is labelled an estimate, with the planner's own note shown.
  assert.match(v10,/t\('video\.v10\.estimateValue',\{size:formatBytes\(plan\.estimatedBytes\)\}\)/);
  assert.match(v10,/el\('p',\{class:'hint'\},plan\.estimateNote\)/);
  assert.match(v10,/plan\.warnings\.map\(w=>el\('p',\{role:'status',class:'status warn'\},w\)\)/);
});

test('V10: export disabled when plan not ready; hard caps unchanged',()=>{
  assert.match(v10,/btn\.disabled=exporting\|\|!ready;/);
  assert.match(v10,/btn\.setAttribute\('aria-describedby','v10-segment-plan'\)/);
  assert.match(v10,/id:'v10-segment-plan'/);
  // Empty/non-finite inputs disable export with an accessible reason.
  assert.match(v10,/Enter a start and end time in seconds to see the export plan/);
  // busy() re-enables unconditionally, so the wrapper restores plan state.
  assert.match(v10,/finally\{exporting=false;updatePlan\(\);\}/);
  // Existing hard checks inside the export handler stay as defence.
  assert.match(v10,/if\(e-s>600\)throw new Error\(t\('video\.v10\.errSegmentCap'\)\)/);
  assert.match(v10,/if\(!\(e>s\)\)throw new Error\(t\('video\.v10\.errEndAfterStart'\)\)/);
  assert.match(v10,/checkTime\(start\.value,video,t\('video\.v10\.start'\)\)/);
  // Unsupported-encoder branch unchanged (engine panel + honest status).
  assert.match(v10,/out\.append\(enginePanel,/);
  assert.match(v10,/Unsupported in this browser: segment export needs MediaRecorder/);
});

test('A12/D12/V10 wiring: no innerHTML with user data in touched files',()=>{
  for(const [name,s] of [['audio.js',audio],['document.js',doc],['video.js',video]])
    assert.ok(!s.includes('innerHTML'),name);
});

// ---- Pure-logic gaps the new UI relies on -----------------------------------
test('V10 plan: unknown-duration sentinel keeps share/estimate null',()=>{
  // video.js passes durationSec:0 when the container declares no duration.
  const plan=segmentExportPlan({durationSec:0,startSec:2,endSec:12,
    sourceBytes:1000000,maxSegmentSec:600});
  assert.equal(plan.lengthSec,10);
  assert.equal(plan.realtimeExportSec,10);
  assert.equal(plan.pctOfSource,null);
  assert.equal(plan.estimatedBytes,null);
  assert.ok(plan.warnings.some(w=>/unknown or zero/.test(w)));
  assert.match(plan.estimateNote,/will differ/);
  const neg=segmentExportPlan({durationSec:100,startSec:-1,endSec:5});
  assert.equal(neg.ready,false);
  assert.ok(neg.warnings.some(w=>/before 0/.test(w)));
  const past=segmentExportPlan({durationSec:100,startSec:90,endSec:120});
  assert.equal(past.ready,false);
  assert.ok(past.warnings.some(w=>/past the source duration/.test(w)));
  assert.equal(segmentExportPlan({durationSec:900,startSec:0,endSec:600}).ready,true);
  assert.equal(segmentExportPlan({durationSec:900,startSec:0,endSec:600.1}).ready,false);
});

test('A12 exports: silence stays null-honest in CSV/Markdown/JSON',()=>{
  const ex=audioQualityExports({peakDbfs:null,clippingSamples:0,
    integratedLufs:null,momentaryMaxLufs:null,shortTermMaxLufs:null,
    rmsDbfs:[null],durationSec:3,channels:1},
    {fileName:'silence.wav',generatedAt:'2026-12-18T00:00:00Z'});
  assert.match(ex.verdict.verdict,/^Warning/);
  assert.equal(ex.verdict.headroomDb,null);
  assert.equal(ex.verdict.crestFactorDb,null);
  assert.equal(ex.verdict.loudnessRangeDb,null);
  // Round 14 coordinator fix: loudnessTargetPlan itself now treats
  // null/'' as unmeasurable (Number(null)===0 invented silence gains).
  // The A12 handler's NaN-sentinel recompute stays as defence in depth.
  assert.match(a12,/v\.targets=loudnessTargetPlan\(\{\s*\n?\s*integratedLufs:report\.loudness\.integratedLufs\?\?NaN,/);
  assert.match(a12,/peakDb:report\.peakDbfs\?\?NaN\}\)/);
  assert.ok(ex.verdict.targets.every(t=>t.gainDb===null
    &&t.resultingPeakDb===null&&/Not measurable/.test(t.verdict)));
  const honest=loudnessTargetPlan({integratedLufs:null,peakDb:null});
  assert.ok(honest.every(t=>t.gainDb===null&&t.resultingPeakDb===null));
  assert.ok(honest.every(t=>/Not measurable/.test(t.verdict)));
  assert.match(ex.csv,/headroomDb,\r?\n/);
  assert.match(ex.markdown,/silence\.wav/);
  assert.match(ex.markdown,/not a certified broadcast meter/);
  const json=JSON.parse(ex.json);
  assert.equal(json.headroomDb,null);
  assert.ok(json.reasons.length>=2);
});

test('D12 exports: text-file path has no invented PDF facts',()=>{
  const ex=documentReportExports({sizeBytes:120,
    textStatistics:{words:0,characters:0}},
    {fileName:'empty.txt',generatedAt:'2026-12-18T00:00:00Z'});
  assert.equal(ex.analysis.isPdf,false);
  assert.equal(ex.analysis.pageSize,null);
  assert.equal(ex.analysis.metadataCompletenessPct,null);
  assert.equal(ex.analysis.bytesPerPage,null);
  assert.match(ex.analysis.verdict,/^Warning/);
  assert.ok(ex.analysis.reasons.some(r=>/no words/.test(r)));
  assert.match(ex.markdown,/empty\.txt/);
  assert.match(ex.markdown,/first page only/);
  const ok=documentReportExports({sizeBytes:120,
    textStatistics:{words:42,characters:240}},{fileName:'notes.md'});
  assert.match(ok.analysis.verdict,/^Passed/);
  assert.deepEqual(ok.analysis.reasons,[]);
});
