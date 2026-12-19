import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  planV10Export,planAfterEngineLoadFailure,
  V10_COPY,V10_ENGINE_DOWNLOAD,V10_LAZY_LOAD_STEPS,
} from '../js/lib/v10-plan.js';

const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');
const rung=(plan,id)=>plan.rungs.find(r=>r.id===id);
const LADDER=['webcodecs-mp4-packet-copy','webcodecs-mp4-reencode',
  'webcodecs-webm-reencode','webcodecs-mp4-video-only',
  'mediarecorder','unsupported'];

// Capability matrices. Probe values are per-configuration results
// (true/false/null=unknown), mirroring capabilities.js three states.
const chromium={ // full: H.264+AAC encode, MP4 source known
  webCodecs:{videoEncoder:true,videoDecoder:true,
    audioEncoder:true,audioDecoder:true},
  videoEncode:{h264:true,vp9:true,av1:true},
  videoDecode:{h264:true,vp9:true,av1:true},
  audioEncode:{aac:true,opus:true},
  audioDecode:{aac:true,opus:true},
  mediaRecorder:{present:true,captureStream:true,mimes:[
    {mimeType:'video/webm;codecs=vp9',extension:'webm',supported:true}]},
  file:{container:'mp4',videoCodec:'h264',audioCodec:'aac',hasAudio:true},
};
const firefoxAacGap={ // no AAC encoder; source AAC must packet-copy
  ...chromium,
  audioEncode:{aac:false,opus:true},
};
const chromeLinuxAacGap={ // same gap, Opus source: MP4 audio impossible
  ...chromium,
  audioEncode:{aac:false,opus:true},
  file:{container:'webm',videoCodec:'vp9',audioCodec:'opus',hasAudio:true},
};
const safariPartial={ // H.264 only, no AudioEncoder, MP4 MediaRecorder
  webCodecs:{videoEncoder:true,videoDecoder:true,
    audioEncoder:false,audioDecoder:false},
  videoEncode:{h264:true,vp9:false,av1:false},
  videoDecode:{h264:true,vp9:false,av1:false},
  audioEncode:{aac:null,opus:null}, // absent interface => definitively no
  mediaRecorder:{present:true,captureStream:true,mimes:[
    {mimeType:'video/webm',extension:'webm',supported:false},
    {mimeType:'video/mp4',extension:'mp4',supported:true}]},
  file:{container:'mp4',videoCodec:'h264',audioCodec:'aac',hasAudio:true},
};
const noWebCodecs={
  webCodecs:{videoEncoder:false,videoDecoder:false,
    audioEncoder:false,audioDecoder:false},
  mediaRecorder:{present:true,captureStream:true,mimes:[
    {mimeType:'video/webm',extension:'webm',supported:true}]},
  file:{container:'mp4',videoCodec:'h264',audioCodec:'aac',hasAudio:true},
};
const nothingWorks={
  webCodecs:{videoEncoder:false,videoDecoder:false,
    audioEncoder:false,audioDecoder:false},
  mediaRecorder:{present:false,captureStream:false,mimes:[]},
  file:{container:'webm',videoCodec:'vp9',audioCodec:'opus',hasAudio:true},
};
const ALL={chromium,firefoxAacGap,chromeLinuxAacGap,safariPartial,
  noWebCodecs,nothingWorks,empty:{},unknownProbes:{
    webCodecs:{videoEncoder:true,videoDecoder:true,
      audioEncoder:true,audioDecoder:true},
    mediaRecorder:{present:true,captureStream:true,mimes:[
      {mimeType:'video/webm',extension:'webm',supported:null}]},
  }};

test('v10 plan: ladder order is fixed and terminates unsupported',()=>{
  for(const [name,facts] of Object.entries(ALL)){
    const plan=planV10Export(facts);
    assert.deepEqual(plan.rungs.map(r=>r.id),LADDER,name);
    assert.equal(plan.rungs.at(-1).state,'unsupported',name);
    // Fallback chain walks the whole ladder, then ends.
    plan.rungs.forEach((r,i)=>{
      assert.equal(r.fallbackTo,LADDER[i+1]||null,`${name}:${r.id}`);});
    // Terminates runnable-or-unsupported, consistently.
    if(plan.selectedRungId){
      assert.equal(plan.outcome,'runnable',name);
      assert.equal(rung(plan,plan.selectedRungId).runnable,true,name);
    }else assert.equal(plan.outcome,'unsupported',name);
  }
});

test('v10 plan: nothing WebCodecs is available in this build (not vendored)',()=>{
  for(const [name,facts] of Object.entries(ALL)){
    const plan=planV10Export(facts); // engineVendored defaults false
    assert.equal(plan.engineVendored,false,name);
    for(const r of plan.rungs.filter(x=>x.engine==='webcodecs')){
      assert.notEqual(r.state,'available',`${name}:${r.id}`);
      assert.equal(r.runnable,false,`${name}:${r.id}`);
      assert.ok(['not-yet-vendored','blocked'].includes(r.state),
        `${name}:${r.id}:${r.state}`);
      if(r.state==='not-yet-vendored')
        assert.match(r.statusText,/not yet included in this build/,
          `${name}:${r.id}`);
      if(r.state==='blocked')assert.ok(r.blockers.length,`${name}:${r.id}`);
    }
    // The only rung that may be available today is MediaRecorder.
    for(const r of plan.rungs.filter(x=>x.state==='available'))
      assert.equal(r.id,'mediarecorder',name);
  }
});

test('v10 plan: Chromium-like full support is ready but not vendored',()=>{
  const plan=planV10Export(chromium);
  for(const id of LADDER.slice(0,4)){
    assert.equal(rung(plan,id).capability,'ready',id);
    assert.equal(rung(plan,id).state,'not-yet-vendored',id);
  }
  assert.equal(rung(plan,'mediarecorder').state,'available');
  assert.equal(plan.selectedRungId,'mediarecorder');
  assert.match(plan.summary,/MediaRecorder/);
});

test('v10 plan: Firefox AAC gap falls to AAC packet-copy, not a fake encoder',()=>{
  const plan=planV10Export(firefoxAacGap);
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').capability,'ready');
  const re=rung(plan,'webcodecs-mp4-reencode');
  assert.equal(re.capability,'ready');
  assert.equal(re.audioHandling,'aac-packet-copy');
  assert.match(re.detail,/copied untouched/);
});

test('v10 plan: AAC gap + Opus source blocks MP4 audio, WebM keeps audio',()=>{
  const plan=planV10Export(chromeLinuxAacGap);
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').capability,'blocked');
  const re=rung(plan,'webcodecs-mp4-reencode');
  assert.equal(re.capability,'blocked');
  assert.match(re.blockers.join(' '),/no AAC encoder/);
  assert.equal(rung(plan,'webcodecs-webm-reencode').capability,'ready');
  // Video-only MP4 exists but ranks below keeping audio in WebM.
  assert.equal(rung(plan,'webcodecs-mp4-video-only').capability,'ready');
  assert.ok(LADDER.indexOf('webcodecs-webm-reencode')<
    LADDER.indexOf('webcodecs-mp4-video-only'));
});

test('v10 plan: Safari partial — no AudioEncoder means AAC encode is false',()=>{
  const plan=planV10Export(safariPartial);
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').capability,'ready');
  assert.equal(rung(plan,'webcodecs-mp4-reencode').audioHandling,
    'aac-packet-copy');
  assert.equal(rung(plan,'webcodecs-webm-reencode').capability,'blocked');
  const mr=rung(plan,'mediarecorder');
  assert.equal(mr.state,'available');
  assert.equal(mr.container,'mp4');
  assert.equal(plan.selectedRungId,'mediarecorder');
});

test('v10 plan: no WebCodecs — packet-copy needs no codecs, re-encode blocked',()=>{
  const plan=planV10Export(noWebCodecs);
  // Packet-copy is demux/mux only; encoder absence does not block it,
  // but it still cannot run until the engine is vendored.
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').capability,'ready');
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').state,
    'not-yet-vendored');
  for(const id of ['webcodecs-mp4-reencode','webcodecs-webm-reencode',
      'webcodecs-mp4-video-only']){
    assert.equal(rung(plan,id).state,'blocked',id);
    assert.match(rung(plan,id).blockers.join(' '),/VideoDecoder/,id);
  }
  assert.equal(plan.selectedRungId,'mediarecorder');
});

test('v10 plan: no MediaRecorder and no engine terminates unsupported',()=>{
  const plan=planV10Export(nothingWorks);
  assert.equal(rung(plan,'mediarecorder').state,'blocked');
  assert.match(rung(plan,'mediarecorder').blockers.join(' '),
    /not available/);
  assert.equal(plan.selectedRungId,null);
  assert.equal(plan.outcome,'unsupported');
  assert.match(plan.summary,/No export engine can run/);
});

test('v10 plan: unknown probes are unknown, never ready or available',()=>{
  const plan=planV10Export(ALL.unknownProbes);
  for(const id of LADDER.slice(0,4)){
    assert.equal(rung(plan,id).capability,'unknown',id);
    assert.equal(rung(plan,id).state,'not-yet-vendored',id);
    assert.match(rung(plan,id).statusText,/not checked yet/,id);
  }
  // Unconfirmed MediaRecorder mime cannot be offered either.
  assert.equal(rung(plan,'mediarecorder').state,'blocked');
  assert.match(rung(plan,'mediarecorder').statusText,/Not checked yet/);
  assert.equal(plan.outcome,'unsupported');
  // Empty facts: everything unknown/blocked, nothing invented.
  const empty=planV10Export({});
  assert.ok(empty.rungs.every(r=>!r.runnable));
  assert.equal(empty.outcome,'unsupported');
});

test('v10 plan: probe rows from capabilities.js shape are accepted',()=>{
  const plan=planV10Export({...chromium,
    videoEncode:[{id:'h264',supported:true},{id:'vp9',supported:false},
      {id:'av1',supported:null}]});
  assert.equal(rung(plan,'webcodecs-mp4-reencode').capability,'ready');
  // VP9 refused but AV1 unknown: WebM rung stays unknown, not blocked.
  assert.equal(rung(plan,'webcodecs-webm-reencode').capability,'unknown');
});

test('v10 plan: future vendored mode — ready rungs available, unknown not',()=>{
  const plan=planV10Export({...chromium,engineVendored:true});
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').state,'available');
  assert.equal(plan.selectedRungId,'webcodecs-mp4-packet-copy');
  const unknown=planV10Export({...ALL.unknownProbes,engineVendored:true});
  for(const id of LADDER.slice(0,4)){
    assert.notEqual(rung(unknown,id).state,'available',id);
    assert.equal(rung(unknown,id).state,'blocked',id);
  }
  // Blocked capability stays blocked even when vendored.
  const gap=planV10Export({...chromeLinuxAacGap,engineVendored:true});
  assert.equal(rung(gap,'webcodecs-mp4-reencode').state,'blocked');
  assert.equal(gap.selectedRungId,'webcodecs-webm-reencode');
});

test('v10 plan: engine load failure falls through, never silently',()=>{
  const plan=planV10Export({...chromium,engineVendored:true});
  const after=planAfterEngineLoadFailure(plan,new Error('network dropped'));
  for(const r of after.rungs.filter(x=>x.engine==='webcodecs')){
    assert.equal(r.state,'blocked',r.id);
    assert.match(r.statusText,/download failed/,r.id);
    assert.match(r.statusText,/network dropped/,r.id);
  }
  assert.equal(after.selectedRungId,'mediarecorder');
  assert.match(after.loadFailure.message,/never silently switch/);
  assert.match(after.loadFailure.message,/Next option: MediaRecorder/);
  // Original plan untouched (pure function).
  assert.equal(rung(plan,'webcodecs-mp4-packet-copy').state,'available');
  // With no MediaRecorder either, failure terminates unsupported.
  const dead=planAfterEngineLoadFailure(
    planV10Export({...nothingWorks,engineVendored:true}));
  assert.equal(dead.outcome,'unsupported');
  assert.match(dead.loadFailure.message,/No other export can run/);
});

test('v10 copy: cost, timing, privacy, licence, cancel, failure all stated',()=>{
  assert.equal(V10_ENGINE_DOWNLOAD.version,'1.66.8');
  assert.equal(V10_ENGINE_DOWNLOAD.rawBytes,767157);
  assert.equal(V10_ENGINE_DOWNLOAD.gzipBytes,199167);
  assert.equal(V10_ENGINE_DOWNLOAD.licence,'MPL-2.0');
  assert.equal(V10_ENGINE_DOWNLOAD.vendored,false);
  assert.match(V10_COPY.downloadCost,/199,167 bytes gzip/);
  assert.match(V10_COPY.downloadCost,/767,157 bytes uncompressed/);
  assert.match(V10_COPY.downloadCost,/before anything downloads/);
  assert.match(V10_COPY.downloadWhen,/only when you explicitly choose/);
  assert.match(V10_COPY.downloadWhen,/never on page load/);
  assert.match(V10_COPY.privacy,/never leaves this device/);
  assert.match(V10_COPY.privacy,/library code coming in/);
  assert.match(V10_COPY.licence,/Mozilla Public License 2\.0/);
  assert.match(V10_COPY.cancelBefore,/nothing will have downloaded/);
  assert.match(V10_COPY.cancelDuring,/will not start/);
  assert.match(V10_COPY.loadFailure,/never silently switch/);
  assert.match(V10_COPY.notYetVendored,/not yet included in this build/);
  assert.deepEqual(V10_LAZY_LOAD_STEPS.map(s=>s.id),
    ['disclose','confirm','download','failure','run']);
  // Every WebCodecs rung carries the download facts + copy keys.
  const plan=planV10Export(chromium);
  for(const r of plan.rungs.filter(x=>x.engine==='webcodecs')){
    assert.equal(r.download.gzipBytes,199167,r.id);
    assert.equal(r.download.vendored,false,r.id);
    for(const k of ['downloadCost','downloadWhen','privacy','licence',
        'cancelBefore','loadFailure'])
      assert.ok(r.copyKeys.includes(k),`${r.id}:${k}`);
  }
});

test('v10 plan module: pure — no DOM, no import(), no fetch, no vendoring',()=>{
  const code=src('../js/lib/v10-plan.js');
  assert.doesNotMatch(code,/document\.|window\.|fetch\(|import\(/);
  assert.doesNotMatch(code,/from\s+['"][^'"]*mediabunny/i);
});

test('V10 panel: ladder, disclosure before disabled affordance, MR intact',()=>{
  const video=src('../js/tools/video.js')+src('../js/lib/i18n-video.js'); // Round 20 catalogue
  // Round 27: v10-plan/capabilities are V10-only dynamic imports.
  assert.match(video,/import\('\.\.\/lib\/v10-plan\.js'\)/);
  assert.match(video,/import\('\.\.\/lib\/capabilities\.js'\)/);
  assert.doesNotMatch(video,/^\s*import[^;]*from\s+'\.\.\/lib\/(v10-plan|capabilities)\.js'/m);
  assert.match(video,/planV10Export\(/);
  // Accessible list semantics + live summary, status as text.
  assert.match(video,/el\('ol',\{'aria-label':/);
  assert.match(video,/'aria-live':'polite'/);
  assert.match(video,/r\.statusText/);
  // Disclosure copy rendered, and before the disabled control in source.
  for(const k of ['downloadWhat','downloadCost','downloadWhen','privacy',
      'licence','cancelBefore','cancelDuring','loadFailure','inspectFirst'])
    assert.match(video,new RegExp('V10_COPY\\.'+k),k);
  assert.ok(video.indexOf('V10_COPY.downloadCost')<
    video.indexOf("t('video.v10.fasterEngineButton')"), 'cost before affordance');
  // Disabled-with-reason, explained, describedby the visible reason.
  assert.match(video,/disabled:true,\s*\n?\s*'aria-describedby':'v10-engine-reason'/);
  assert.match(video,/id:'v10-engine-reason'/);
  assert.match(video,/disabled on purpose/);
  assert.match(video,/Mediabunny source \(GitHub\)/);
  // Honesty strings retained; no control offers the future engine.
  assert.match(video,/MP4 export via WebCodecs is not yet enabled/);
  assert.match(video,/Roadmap Phase B/);
  for(const line of video.split('\n'))
    if(/button|btn/.test(line))assert.doesNotMatch(line,/WebCodecs/,line);
  // No dynamic import of any engine, nothing vendored by this round.
  // (Round 27 lazy v10-plan/capabilities; Round 30 lazy per-group
  // video-analysis-*/image-math modules — all local, asserted in
  // tests/round30-video-lazy.test.mjs. Round 64: media-clean.js
  // joins the allowlist — local MP4/MOV metadata stripping for
  // V01, lazy-loaded only when asked, not an export engine.)
  assert.doesNotMatch(video,/import\('(?!\.\.\/lib\/(v10-plan|capabilities|video-analysis-[a-z]+|image-math|media-clean)\.js')/);
  assert.doesNotMatch(video,/mediabunny\.min/);
  // Current MediaRecorder export handler fully intact.
  assert.match(video,/new MediaRecorder\(video\.captureStream\(\),\{mimeType\}\)/);
  assert.match(video,/t\('video\.v10\.exportSegmentButton',\{format:ext\.toUpperCase\(\)\}\)/);
  assert.match(video,/Unsupported in this browser: segment export needs MediaRecorder/);
  assert.match(video,/out\.append\(enginePanel,/);
});
