// Round 30 worker A: tool deepening pass 29 (V01/V09). Selection
// basis: oldest-deepened video tools (pass 14, Round 15) still
// trusting caller facts — V01 kept a raw multi-line file name/MIME
// type and passed silently with no file size; V09 was the only
// video tool whose measured verdict carried no reasons, trusted
// fractional dimensions/size, and exported a raw file name.
// Pattern: passed-reasons, derived-not-trusted facts (container
// from MIME subtype, even dimensions, MiB, per-minute bytes,
// video/audio shares of the measured total), hostile-input
// normalisation (single-line name/type, whole units, missing size
// warns), fuller JSON/CSV/Markdown/txt of measured facts only.
// V12 spreads the V01 analysis, so its exports gain the derived
// facts too. No new UI strings, so no catalogue keys; the V09
// handler now labels a measured verdict's reasons as notes, not
// warnings. Export bytes for V01/V09/V12 therefore differ from
// the pre-split hashes on purpose (see round30-video-lazy).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {videoMetadataAnalysis,videoMetadataExports,
  videoReportExports} from '../js/lib/video-analysis-inspect.js';
import {bitrateAnalysis,bitrateExports}
  from '../js/lib/video-analysis-encode.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const oneLine=s=>!s.includes('\n')&&!s.includes('\r');

test('V01 metadata: derived facts, passed reasons, fuller exports',()=>{
  const a=videoMetadataAnalysis({fileName:'clip.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60});
  assert.equal(a.container,'mp4');
  assert.equal(a.evenDimensions,true);
  assert.equal(a.pixels,1920*1080);
  assert.equal(a.sizeMiB,11.444);
  assert.equal(a.durationMinutes,1);
  assert.equal(a.bytesPerMinute,12_000_000);
  assert.match(a.verdict,/^Passed/);
  assert.ok(a.reasons.some(r=>/every browser-observable fact/.test(r)));
  assert.ok(a.reasons.some(r=>/^Passed: even dimensions/.test(r)));
  const ex=videoMetadataExports({fileName:'clip.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60},
    {generatedAt:'2026-12-19T00:00:00.000Z'});
  assert.match(ex.csv,/container,mp4/);
  assert.match(ex.csv,/even_dimensions,true/);
  assert.match(ex.csv,/size_mib,11\.444/);
  assert.match(ex.csv,/bytes_per_minute,12000000/);
  assert.match(ex.txt,/container: mp4/);
  assert.match(ex.markdown,/even: true/);
  assert.equal(JSON.parse(ex.json).container,'mp4');
  // V12 spreads the V01 analysis: derived facts reach its exports.
  const report=videoReportExports({fileName:'clip.mp4',type:'video/mp4',
    sizeBytes:12_000_000,width:1920,height:1080,durationSec:60},
    {generatedAt:'2026-12-19T00:00:00.000Z',presetGuidance:'g1'});
  assert.match(report.csv,/container,mp4/);
  assert.match(report.csv,/bytes_per_minute,12000000/);
  assert.equal(report.analysis.bytesPerMinute,12_000_000);
});

test('V01 metadata: hostile name/type normalised, missing size warns',()=>{
  const a=videoMetadataAnalysis({fileName:'evil\nname.mp4',
    type:'Video/MP4; codecs="avc1"\r\nX-Injected: 1',
    sizeBytes:1000,width:640,height:360,durationSec:10});
  assert.equal(a.fileName,'evil name.mp4');
  assert.ok(oneLine(a.type),'MIME type stays single-line');
  assert.equal(a.container,'mp4',
    'container derived from subtype, parameters stripped');
  const ex=videoMetadataExports({fileName:'evil\nname.mp4',
    type:'video/mp4',sizeBytes:1000,width:640,height:360,
    durationSec:10});
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.equal(JSON.parse(ex.json).fileName,'evil name.mp4');
  // Missing size no longer passes silently: bitrate stays null.
  const noSize=videoMetadataAnalysis({fileName:'x.mp4',
    type:'video/mp4',width:640,height:360,durationSec:10});
  assert.match(noSize.verdict,/^Warning/);
  assert.ok(noSize.reasons.some(r=>/File size was not reported/.test(r)));
  assert.equal(noSize.averageBitrateMbps,null);
  assert.equal(noSize.sizeMiB,null);
  assert.equal(noSize.bytesPerMinute,null);
  // No MIME type: container stays unknown, never guessed from name.
  const noType=videoMetadataAnalysis({fileName:'x.mp4',type:'',
    sizeBytes:1000,width:640,height:360,durationSec:10});
  assert.equal(noType.type,null);
  assert.equal(noType.container,null);
  assert.match(noType.verdict,/^Warning/);
});

test('V09 bitrate: passed reason, derived shares, fuller exports',()=>{
  const a=bitrateAnalysis({sizeBytes:75_000_000,durationSec:60,
    width:1920,height:1080,audioKbps:192,fps:30});
  assert.match(a.verdict,/^Measured/);
  assert.ok(a.reasons.some(r=>/^Passed:/.test(r)),
    'measured verdict now carries a passed reason');
  assert.ok(a.reasons.some(r=>/total is measured/.test(r)));
  assert.equal(a.totalKbps,10000);
  assert.equal(a.sizeMiB,71.526);
  assert.equal(a.durationMinutes,1);
  assert.equal(a.megapixels,2.07);
  assert.equal(a.videoSharePct,98.1);
  assert.equal(a.audioSharePct,1.9);
  assert.equal(a.bytesPerSecond,1_250_000);
  const ex=bitrateExports({sizeBytes:75_000_000,durationSec:60,
    width:1920,height:1080,audioKbps:192,fps:30},
    {fileName:'clip.mp4',generatedAt:'2026-12-19T00:00:00.000Z'});
  assert.match(ex.csv,/total_kbps,10000/);
  assert.match(ex.csv,/video_share_pct,98\.1/);
  assert.match(ex.csv,/size_mib,71\.526/);
  assert.match(ex.csv,/bytes_per_minute,75000000/);
  assert.match(ex.txt,/video share 98\.1%/);
  assert.match(ex.markdown,/audio share 1\.9%/);
  assert.equal(JSON.parse(ex.json).videoSharePct,98.1);
  // Impossible audio still warns and gets no passed reason.
  const impossible=bitrateAnalysis({sizeBytes:600_000,durationSec:60,
    width:640,height:360,audioKbps:192,fps:30});
  assert.match(impossible.verdict,/^Warning/);
  assert.ok(!impossible.reasons.some(r=>/^Passed:/.test(r)));
  assert.equal(impossible.videoSharePct,0);
  assert.equal(impossible.audioSharePct,100);
});

test('V09 bitrate: hostile units normalised, unknown stays null',()=>{
  const a=bitrateAnalysis({sizeBytes:75_000_000.6,durationSec:60,
    width:1920.4,height:1079.6,audioKbps:192,fps:30});
  assert.equal(a.sizeBytes,75_000_001,'fractional size normalised');
  assert.equal(a.width,1920);
  assert.equal(a.height,1080);
  const ex=bitrateExports({sizeBytes:75_000_000,durationSec:60,
    width:1920,height:1080},{fileName:'evil\nname.mp4'});
  assert.ok(oneLine(ex.txt.split('\n')[1]),'file name single-line');
  assert.equal(JSON.parse(ex.json).fileName,''); // Round 72 pass 67: control-char name dropped whole (V01 above still strips)
  assert.ok(!ex.csv.includes('evil\nname'));
  // Unknown duration: same derived shape, unknowns stay null.
  const unknown=bitrateAnalysis({sizeBytes:1000,durationSec:null,
    width:-5,height:0});
  assert.equal(unknown.measurable,false);
  assert.equal(unknown.width,null,'negative width not trusted');
  assert.equal(unknown.height,null);
  assert.equal(unknown.totalKbps,null);
  assert.equal(unknown.videoSharePct,null);
  assert.equal(unknown.sizeMiB,0.001,'size MiB still derived');
  assert.ok(unknown.reasons.some(r=>/Nothing was estimated/.test(r)));
  assert.throws(()=>bitrateAnalysis({sizeBytes:-1}),/negative/);
});

test('round30 wiring: lazy groups reachable, V09 reasons labelled',()=>{
  const video=readFileSync(resolve(root,'js/tools/video.js'),'utf8');
  for(const n of ['videoMetadataExports({fileName:file.name',
      'bitrateExports({sizeBytes:file.size',
      "await loadAnalysis(loadInspectMath,out)",
      "await loadAnalysis(loadEncodeMath,r)",
      "a.verdict.startsWith('Warning')"])
    assert.ok(video.includes(n),'video missing '+n);
});
