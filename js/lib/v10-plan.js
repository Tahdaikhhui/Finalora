// V10 segment-export engine plan — pure decision logic. No DOM, no
// downloads, no encoding: given capability facts, it returns the ordered
// fallback ladder the UI must show, with an honest state per rung.
//
// This is Roadmap Phase B preparation, written BEFORE the WebCodecs
// engine (Mediabunny) is vendored. Honesty contract:
//  - A rung is 'available' only if it can actually run in this build.
//    WebCodecs rungs require capability 'ready' AND
//    facts.engineVendored === true (default false), so in this build
//    they can only be 'not-yet-vendored' or 'blocked'. MediaRecorder
//    is the only runnable export today.
//  - Unknown probe results (null / missing) never count as support:
//    capability is 'ready' | 'blocked' | 'unknown', and unknown is
//    rendered as "not checked yet", never as a promise.
//  - The ladder always terminates runnable-or-unsupported, and an
//    engine load failure falls through to MediaRecorder/unsupported
//    with a stated message — never a silent engine switch, and never
//    a file labelled as produced by an engine that did not run.

// Measured in Round 9 for the pinned bundle (docs/RESEARCH-NEXT-PHASE.md).
// If the vendored version ever moves, re-measure and update these numbers
// in the same change — the UI quotes them to the user before download.
export const V10_ENGINE_DOWNLOAD=Object.freeze({
  name:'Mediabunny',
  version:'1.66.8',
  file:'mediabunny.min.mjs',
  rawBytes:767157,
  gzipBytes:199167,
  licence:'MPL-2.0',
  sourceUrl:'https://github.com/Vanilagy/mediabunny',
  vendored:false, // this build does not include the engine file
});

// Exact user-facing copy. The panel renders these strings verbatim so
// tests can guard the honesty wording in one place.
export const V10_COPY=Object.freeze({
  notYetVendored:'Prepared — engine not yet included in this build.',
  downloadWhat:'When included, the faster engine is Mediabunny 1.66.8, '+
    'a media demux/mux library that runs with this browser\u2019s '+
    'WebCodecs codecs. It is library code only.',
  downloadCost:'Download cost, stated before anything downloads: about '+
    '199 KB compressed (199,167 bytes gzip, measured for Mediabunny '+
    '1.66.8; 767,157 bytes uncompressed). Actual transfer depends on '+
    'the compression the server applies.',
  downloadWhen:'It would download only when you explicitly choose the '+
    'faster engine export — never on page load, never when you open '+
    'this tool, and never in the background.',
  privacy:'Your video file never leaves this device: the download is '+
    'library code coming in, not your file going out. Processing '+
    'stays local, as with every Finalora tool.',
  licence:'Mediabunny is open source under the Mozilla Public License '+
    '2.0 (MPL-2.0); its licence text would ship alongside the library '+
    'file, unmodified.',
  cancelBefore:'You can cancel before confirming and nothing will '+
    'have downloaded.',
  cancelDuring:'If you cancel while it is downloading, the export will '+
    'not start and your video will not be processed. A dynamic import '+
    'cannot always be aborted mid-transfer, so the library file may '+
    'still finish into the browser cache — but it will not run.',
  loadFailure:'If the engine download fails (for example, the '+
    'connection drops), Finalora will say so plainly and offer the '+
    'next option in the list below. It will never silently switch '+
    'engines, and never label a file as made by an engine that did '+
    'not run.',
  inspectFirst:'Standard browser APIs do not expose your file\u2019s '+
    'codecs, so the exact rung can only be confirmed after the engine '+
    'inspects the file locally. Until then, codec-dependent rungs '+
    'stay marked as not checked rather than guessed.',
  packetCopyPrecision:'Packet-copy does not re-encode, so there is no '+
    'quality loss and encoder gaps (such as missing AAC encoding) do '+
    'not apply — but cuts land on keyframes, so the segment may start '+
    'slightly before the requested time. That would be stated on the '+
    'result, not hidden.',
});

// The lazy-load UX, step by step, as designed for the vendoring round.
// Nothing here executes today; it is the contract the future click
// handler must implement, in this order.
export const V10_LAZY_LOAD_STEPS=Object.freeze([
  Object.freeze({id:'disclose',text:'Show the ladder, the download '+
    'cost, the privacy note and the licence line before any download '+
    'control is enabled.'}),
  Object.freeze({id:'confirm',text:'Download starts only on an '+
    'explicit click choosing the faster engine. Cancelling at this '+
    'point downloads nothing.'}),
  Object.freeze({id:'download',text:'Lazy dynamic import of the '+
    'vendored library file only; the user\u2019s video is not sent '+
    'anywhere. Cancel during download prevents the export from '+
    'starting (the file may still land in cache, unused).'}),
  Object.freeze({id:'failure',text:'On load failure, report it, mark '+
    'every engine rung blocked for this attempt, and offer the next '+
    'rung (MediaRecorder, or an honest unsupported message). No '+
    'silent fallback, no retry loop.'}),
  Object.freeze({id:'run',text:'Inspect the file locally, confirm the '+
    'rung against its real codecs, export with progress and cancel, '+
    'and name the engine that produced the file.'}),
]);

const tri=v=>v===true?true:v===false?false:null;
// Probe results arrive either as a map {h264:true,...} or as rows
// [{id:'h264',supported:true},...] (capabilities.js probe shape).
function probeMap(input){
  const out=Object.create(null); // '__proto__' probe ids cannot set a prototype
  if(Array.isArray(input)){
    for(const row of input)
      if(row&&row.id)out[row.id]=tri(row.supported);
  }else if(input&&typeof input==='object'){
    for(const [k,v] of Object.entries(input))out[k]=tri(v);
  }
  return out;
}
// A confirmed probe wins; an absent interface is a definitive no;
// anything else stays unknown.
function probe(map,id,presence){
  if(map[id]===true)return true;
  if(presence===false)return false;
  return tri(map[id]);
}

function normaliseFacts(facts){
  const f=facts||{};
  const wc=f.webCodecs||{};
  const presence={
    videoEncoder:tri(wc.videoEncoder),videoDecoder:tri(wc.videoDecoder),
    audioEncoder:tri(wc.audioEncoder),audioDecoder:tri(wc.audioDecoder),
  };
  const vEnc=probeMap(f.videoEncode),vDec=probeMap(f.videoDecode);
  const aEnc=probeMap(f.audioEncode),aDec=probeMap(f.audioDecode);
  const mr=f.mediaRecorder||{};
  const mimes=Array.isArray(mr.mimes)?mr.mimes:[];
  const file=f.file||{};
  return {
    engineVendored:f.engineVendored===true,
    presence,
    videoEncode:{h264:probe(vEnc,'h264',presence.videoEncoder),
      vp9:probe(vEnc,'vp9',presence.videoEncoder),
      av1:probe(vEnc,'av1',presence.videoEncoder)},
    videoDecode:{h264:probe(vDec,'h264',presence.videoDecoder),
      vp9:probe(vDec,'vp9',presence.videoDecoder),
      av1:probe(vDec,'av1',presence.videoDecoder)},
    audioEncode:{aac:probe(aEnc,'aac',presence.audioEncoder),
      opus:probe(aEnc,'opus',presence.audioEncoder)},
    audioDecode:{aac:probe(aDec,'aac',presence.audioDecoder),
      opus:probe(aDec,'opus',presence.audioDecoder)},
    mediaRecorder:{
      present:tri(mr.present),captureStream:tri(mr.captureStream),
      mimes,
      chosen:mimes.find(m=>m&&m.supported===true)||null,
    },
    file:{
      container:typeof file.container==='string'?file.container:null,
      videoCodec:typeof file.videoCodec==='string'?file.videoCodec:null,
      audioCodec:typeof file.audioCodec==='string'?file.audioCodec:null,
      hasAudio:tri(file.hasAudio),
    },
  };
}

// checks: [{ok:true|false|null, blocked:'reason', unknown:'reason'}]
function assess(checks){
  const blockers=[],unknowns=[];
  for(const c of checks){
    if(c.ok===false&&c.blocked)blockers.push(c.blocked);
    else if(c.ok===null&&c.unknown)unknowns.push(c.unknown);
  }
  return {
    capability:blockers.length?'blocked':unknowns.length?'unknown':'ready',
    blockers,unknowns,
  };
}

const UNKNOWN_FILE='source codecs are not known yet — standard browser '+
  'APIs do not expose them; the engine would inspect the file locally first';

function decodeChecks(f){
  const checks=[{ok:f.presence.videoDecoder,
    blocked:'this browser has no WebCodecs VideoDecoder',
    unknown:'WebCodecs VideoDecoder presence has not been checked'}];
  const codec=f.file.videoCodec;
  if(codec&&codec in f.videoDecode)
    checks.push({ok:f.videoDecode[codec],
      blocked:`decoding the source ${codec} video was refused by this browser`,
      unknown:`decoding the source ${codec} video has not been checked yet`});
  else if(!codec)
    checks.push({ok:null,unknown:UNKNOWN_FILE});
  return checks;
}

// Audio for an MP4 output: AAC re-encode, else packet-copy source AAC
// (the Firefox / Chrome-on-Linux path), else honestly blocked — the
// rejected @mediabunny/aac-encoder is never silently assumed.
function mp4Audio(f){
  if(f.file.hasAudio===false)
    return {ok:true,handling:'none',note:'no audio track to carry'};
  if(f.audioEncode.aac===true)
    return {ok:true,handling:'aac-re-encode',note:'audio re-encoded to AAC'};
  if(f.file.audioCodec==='aac')
    return {ok:true,handling:'aac-packet-copy',
      note:'source AAC audio copied untouched (this browser has no '+
        'AAC encoder, so it is not re-encoded)'};
  if(f.audioEncode.aac===false&&f.file.audioCodec)
    return {ok:false,handling:'blocked',
      blocked:'this browser has no AAC encoder and the source audio '+
        `is ${f.file.audioCodec}, not AAC that could be copied — `+
        'see the WebM rung (keeps audio) or the video-only MP4 rung'};
  return {ok:null,handling:'unknown',
    unknown:'whether the audio can be carried as AAC has not been '+
      'checked yet (AAC encoding and source audio codec unknown)'};
}

function webmAudio(f){
  if(f.file.hasAudio===false)
    return {ok:true,handling:'none',note:'no audio track to carry'};
  if(f.audioEncode.opus===true)
    return {ok:true,handling:'opus-re-encode',note:'audio re-encoded to Opus'};
  if(f.file.audioCodec==='opus')
    return {ok:true,handling:'opus-packet-copy',
      note:'source Opus audio copied untouched'};
  if(f.audioEncode.opus===false&&f.file.audioCodec)
    return {ok:false,handling:'blocked',
      blocked:'this browser has no Opus encoder and the source audio '+
        `is ${f.file.audioCodec}, not Opus that could be copied`};
  return {ok:null,handling:'unknown',
    unknown:'whether the audio can be carried as Opus has not been '+
      'checked yet (Opus encoding and source audio codec unknown)'};
}

function rungSpecs(f){
  const mp4AudioResult=mp4Audio(f);
  const webmAudioResult=webmAudio(f);
  const vp9=f.videoEncode.vp9,av1=f.videoEncode.av1;
  const webmVideo=vp9===true?{ok:true,note:'VP9 video'}
    :av1===true?{ok:true,note:'AV1 video (VP9 encoding unavailable; AV1 is slower)'}
    :(vp9===false&&av1===false)
      ?{ok:false,blocked:'this browser refused both VP9 and AV1 encoding at the probed configuration'}
      :{ok:null,unknown:'VP9/AV1 encoding has not been checked yet'};
  const mr=f.mediaRecorder;
  const mrMime=mr.chosen
    ?{ok:true}
    :mr.mimes.length&&mr.mimes.every(m=>m&&m.supported===false)
      ?{ok:false,blocked:'no WebM/MP4 MediaRecorder encoder was confirmed in this browser'}
      :{ok:null,unknown:'MediaRecorder encoders have not been checked yet'};
  return [
    {id:'webcodecs-mp4-packet-copy',engine:'webcodecs',container:'mp4',
      mode:'packet-copy',
      label:'MP4 packet-copy (no re-encode)',
      detail:'Fastest and lossless: copies the existing H.264/AV1 + AAC '+
        'packets into a trimmed MP4. '+V10_COPY.packetCopyPrecision,
      audioHandling:f.file.hasAudio===false?'none'
        :f.file.audioCodec==='aac'?'aac-packet-copy':'unknown',
      ...assess([
        {ok:f.file.container===null?null
            :['mp4','mov'].includes(f.file.container),
          blocked:`source container is ${f.file.container}; its packets `+
            'cannot be copied into MP4 — re-encoding would be needed',
          unknown:UNKNOWN_FILE},
        {ok:f.file.videoCodec===null?null
            :['h264','av1'].includes(f.file.videoCodec),
          blocked:`source video is ${f.file.videoCodec}; this rung `+
            'carries H.264/AV1 only',
          unknown:UNKNOWN_FILE},
        {ok:f.file.hasAudio===false||f.file.audioCodec==='aac'?true
            :f.file.audioCodec?false:null,
          blocked:`source audio is ${f.file.audioCodec}; MP4 packet-copy `+
            'needs AAC audio or no audio',
          unknown:UNKNOWN_FILE},
      ])},
    {id:'webcodecs-mp4-reencode',engine:'webcodecs',container:'mp4',
      mode:'re-encode',
      label:'MP4 re-encode (H.264 + AAC)',
      detail:'Frame-accurate trim, re-encoded faster than real time '+
        'where hardware codecs allow. '+(mp4AudioResult.note||''),
      audioHandling:mp4AudioResult.handling,
      ...assess([...decodeChecks(f),
        {ok:f.videoEncode.h264,
          blocked:'this browser refused H.264 encoding at the probed configuration',
          unknown:'H.264 encoding has not been checked yet'},
        mp4AudioResult])},
    {id:'webcodecs-webm-reencode',engine:'webcodecs',container:'webm',
      mode:'re-encode',
      label:'WebM re-encode (VP9/AV1 + Opus)',
      detail:'Frame-accurate trim keeping audio, for browsers without '+
        'an AAC encoder. '+(webmVideo.note?webmVideo.note+'. ':'')+
        (webmAudioResult.note||''),
      audioHandling:webmAudioResult.handling,
      ...assess([...decodeChecks(f),webmVideo,webmAudioResult])},
    {id:'webcodecs-mp4-video-only',engine:'webcodecs',container:'mp4',
      mode:'re-encode',
      label:'MP4 video-only (audio dropped, labelled)',
      detail:'Last MP4 resort when audio cannot be carried as AAC. '+
        'Dropping audio would be stated before export and on the '+
        'result — never silent.',
      audioHandling:'dropped-labelled',
      ...assess([...decodeChecks(f),
        {ok:f.videoEncode.h264,
          blocked:'this browser refused H.264 encoding at the probed configuration',
          unknown:'H.264 encoding has not been checked yet'},
        {ok:f.file.hasAudio,
          blocked:'the source has no audio, so the MP4 re-encode rung '+
            'above already covers this without dropping anything',
          unknown:'whether the source has audio to drop is not known yet'}])},
    {id:'mediarecorder',engine:'mediarecorder',
      container:mr.chosen?mr.chosen.extension||null:null,
      mode:'re-record',
      label:'MediaRecorder re-recording'+
        (mr.chosen?` (${mr.chosen.mimeType})`:''),
      detail:'The export that runs today: re-records playback in real '+
        'time, re-encodes, and is not frame-accurate. Audio is '+
        'captured if the source has it.',
      audioHandling:'captured-if-present',
      ...assess([
        {ok:mr.present,
          blocked:'MediaRecorder is not available in this browser',
          unknown:'MediaRecorder presence has not been checked'},
        {ok:mr.captureStream,
          blocked:'captureStream is unavailable, so MediaRecorder '+
            'cannot record this video',
          unknown:'captureStream availability has not been checked'},
        mrMime])},
    {id:'unsupported',engine:'none',container:null,mode:'none',
      label:'No export in this browser',
      detail:'End of the ladder: if every rung above is blocked, '+
        'Finalora says so and suggests a recent Chrome/Edge/Firefox '+
        'or a desktop editor. Your video is not modified.',
      audioHandling:'none',
      capability:'blocked',
      blockers:['no rung above can run in this browser'],unknowns:[]},
  ];
}

function finaliseRung(spec,f,index,specs){
  let state,statusText;
  if(spec.id==='unsupported'){
    state='unsupported';
    statusText='Unsupported — end of the fallback ladder';
  }else if(spec.engine==='webcodecs'&&spec.capability==='blocked'){
    state='blocked';
    statusText='Blocked in this browser — '+spec.blockers[0];
  }else if(spec.engine==='webcodecs'&&!f.engineVendored){
    state='not-yet-vendored';
    statusText=V10_COPY.notYetVendored+
      (spec.capability==='unknown'
        ?' Codec support for this rung is also not checked yet.':'');
  }else if(spec.capability==='ready'){
    state='available';
    statusText='Available now';
  }else{
    // Capability unknown (or blocked MediaRecorder): cannot be offered.
    state='blocked';
    statusText=(spec.capability==='unknown'
      ?'Not checked yet — ':'Blocked in this browser — ')+
      (spec.blockers[0]||spec.unknowns[0]||'reason unknown');
  }
  return {
    id:spec.id,label:spec.label,engine:spec.engine,
    container:spec.container,mode:spec.mode,detail:spec.detail,
    audioHandling:spec.audioHandling,
    capability:spec.capability,blockers:spec.blockers,
    unknowns:spec.unknowns,
    state,runnable:state==='available',statusText,
    download:spec.engine==='webcodecs'
      ?{...V10_ENGINE_DOWNLOAD,vendored:f.engineVendored}:null,
    copyKeys:spec.engine==='webcodecs'
      ?['notYetVendored','downloadWhat','downloadCost','downloadWhen',
        'privacy','licence','cancelBefore','cancelDuring','loadFailure']
      :[],
    fallbackTo:index<specs.length-1?specs[index+1].id:null,
  };
}

// Main entry: facts -> plan. See normaliseFacts for the accepted shape;
// every field is optional and missing facts stay unknown, never assumed.
export function planV10Export(facts){
  const f=normaliseFacts(facts);
  const specs=rungSpecs(f);
  const rungs=specs.map((s,i)=>finaliseRung(s,f,i,specs));
  const selected=rungs.find(r=>r.runnable)||null;
  return {
    engineVendored:f.engineVendored,
    rungs,
    selectedRungId:selected?selected.id:null,
    outcome:selected?'runnable':'unsupported',
    summary:selected
      ?`Export that runs in this build: ${selected.label}.`
      :'No export engine can run in this browser in this build.',
    copy:V10_COPY,
    download:{...V10_ENGINE_DOWNLOAD,vendored:f.engineVendored},
    lazyLoadSteps:V10_LAZY_LOAD_STEPS,
  };
}

// Engine download/import failed: every WebCodecs rung is blocked for
// this attempt (they share one library), selection falls through to
// MediaRecorder or unsupported, and the message says exactly that.
// Pure: returns a new plan, never mutates the input.
export function planAfterEngineLoadFailure(plan,error){
  const reason='the faster-engine download failed'+
    (error?` (${String(error&&error.message?error.message:error)})`:'')+
    '; nothing was exported by that engine';
  const rungs=(plan?.rungs||[]).map(r=>r.engine==='webcodecs'
    ?{...r,state:'blocked',runnable:false,capability:'blocked',
      blockers:[reason,...r.blockers],
      statusText:'Blocked for this attempt — '+reason}
    :{...r});
  const selected=rungs.find(r=>r.runnable)||null;
  return {
    ...plan,rungs,
    selectedRungId:selected?selected.id:null,
    outcome:selected?'runnable':'unsupported',
    loadFailure:{reason,message:V10_COPY.loadFailure+
      (selected?` Next option: ${selected.label}.`
        :' No other export can run in this browser.')},
    summary:selected
      ?`Engine download failed. Export that can still run: ${selected.label}.`
      :'Engine download failed, and no other export can run in this browser.',
  };
}
