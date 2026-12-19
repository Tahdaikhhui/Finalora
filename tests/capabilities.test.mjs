import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  detectCapabilities,probeMediaRecorderMimeTypes,firstSupportedMimeType,
  probeWebCodecsConfig,probeModuleWorker,
  WEBCODECS_PROBE_CONFIGS,MEDIA_RECORDER_CANDIDATES,
} from '../js/lib/capabilities.js';

const src=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');

test('capabilities: empty env reports absence, never invented support',()=>{
  const caps=detectCapabilities({});
  assert.equal(caps.secureContext,null);
  assert.deepEqual(caps.webCodecs,{videoEncoder:false,videoDecoder:false,
    audioEncoder:false,audioDecoder:false,videoEncoderConfigProbe:false});
  assert.deepEqual(caps.mediaRecorder,{present:false,mimeProbe:false});
  assert.equal(caps.opfs,false);
  assert.equal(caps.offscreenCanvas,false);
  assert.equal(caps.worker,false);
  // Unknown, not false: module support is not probed synchronously.
  assert.equal(caps.moduleWorker,null);
  assert.deepEqual(caps.webCrypto,{present:false,subtleDigest:false,
    getRandomValues:false});
});

test('capabilities: full fake env is detected per interface',()=>{
  class Fake{}
  const caps=detectCapabilities({
    isSecureContext:true,
    VideoEncoder:Object.assign(class{}, {isConfigSupported:async()=>({supported:true})}),
    VideoDecoder:Fake,AudioEncoder:Fake,AudioDecoder:Fake,
    MediaRecorder:Object.assign(class{}, {isTypeSupported:()=>true}),
    OffscreenCanvas:Fake,Worker:Fake,
    navigator:{storage:{getDirectory:async()=>({})}},
    crypto:{subtle:{digest:async()=>new ArrayBuffer(0)},
      getRandomValues:a=>a},
  });
  assert.equal(caps.secureContext,true);
  assert.deepEqual(caps.webCodecs,{videoEncoder:true,videoDecoder:true,
    audioEncoder:true,audioDecoder:true,videoEncoderConfigProbe:true});
  assert.deepEqual(caps.mediaRecorder,{present:true,mimeProbe:true});
  assert.equal(caps.opfs,true);
  assert.equal(caps.offscreenCanvas,true);
  assert.equal(caps.worker,true);
  assert.equal(caps.moduleWorker,null); // still unprobed
  assert.deepEqual(caps.webCrypto,{present:true,subtleDigest:true,
    getRandomValues:true});
});

test('capabilities: partial env (no storage, encoder without probe)',()=>{
  const caps=detectCapabilities({
    VideoEncoder:class{}, // present but no isConfigSupported
    navigator:{}, // no storage at all
    crypto:{}, // present but no subtle
  });
  assert.equal(caps.webCodecs.videoEncoder,true);
  assert.equal(caps.webCodecs.videoEncoderConfigProbe,false);
  assert.equal(caps.opfs,false);
  assert.equal(caps.webCrypto.present,true);
  assert.equal(caps.webCrypto.subtleDigest,false);
});

test('capabilities: detection has no probing side effects',()=>{
  let calls=0;
  detectCapabilities({
    VideoEncoder:Object.assign(class{},
      {isConfigSupported:async()=>{calls++;return {supported:true};}}),
    navigator:{storage:{getDirectory:async()=>{calls++;return {};}}},
    MediaRecorder:Object.assign(class{},
      {isTypeSupported:()=>{calls++;return true;}}),
  });
  assert.equal(calls,0);
});

test('capabilities: default probe configs cover avc1, vp09, av01 at 720p30',()=>{
  assert.deepEqual(WEBCODECS_PROBE_CONFIGS.map(c=>c.id),
    ['h264','vp9','av1']);
  assert.match(WEBCODECS_PROBE_CONFIGS[0].config.codec,/^avc1\./);
  assert.match(WEBCODECS_PROBE_CONFIGS[1].config.codec,/^vp09\./);
  assert.match(WEBCODECS_PROBE_CONFIGS[2].config.codec,/^av01\./);
  for(const {config} of WEBCODECS_PROBE_CONFIGS){
    assert.equal(config.width,1280);
    assert.equal(config.height,720);
    assert.equal(config.framerate,30);
    assert.ok(config.bitrate>0);
  }
  assert.ok(Object.isFrozen(WEBCODECS_PROBE_CONFIGS));
  assert.deepEqual(MEDIA_RECORDER_CANDIDATES.map(c=>c.extension),
    ['webm','webm','webm','mp4']);
});

test('mime probe: supported / refused / throwing / absent stay distinct',()=>{
  const env={MediaRecorder:Object.assign(class{},{
    isTypeSupported:m=>{
      if(m.includes('vp9'))return true;
      if(m.includes('mp4'))throw new Error('boom');
      return false;
    }})};
  const rows=probeMediaRecorderMimeTypes(env);
  assert.deepEqual(rows.map(r=>r.supported),[true,false,false,null]);
  assert.equal(rows[3].error,'boom');
  assert.equal(rows[0].error,null);
  assert.equal(firstSupportedMimeType(env).mimeType,'video/webm;codecs=vp9');

  const absent=probeMediaRecorderMimeTypes({});
  assert.ok(absent.every(r=>r.supported===null&&/not available/.test(r.error)));
  assert.equal(firstSupportedMimeType({}),null);

  // Unknown (null) must never be chosen as if it were support.
  const unknownOnly={MediaRecorder:Object.assign(class{},{
    isTypeSupported:()=>{throw new Error('nope');}})};
  assert.equal(firstSupportedMimeType(unknownOnly),null);
});

test('webcodecs probe: per-config supported, refused, and error rows',async()=>{
  const seen=[];
  const env={VideoEncoder:Object.assign(class{},{
    isConfigSupported:async config=>{
      seen.push(config.codec);
      if(config.codec.startsWith('avc1'))
        return {supported:true,config:{...config,hardwareAcceleration:'prefer-hardware'}};
      if(config.codec.startsWith('vp09'))return {supported:false};
      throw new Error('av1 exploded');
    }})};
  const res=await probeWebCodecsConfig(env);
  assert.equal(res.available,true);
  assert.equal(res.probeable,true);
  assert.equal(seen.length,3);
  assert.deepEqual(res.results.map(r=>r.supported),[true,false,null]);
  assert.equal(res.results[0].supportedConfig.hardwareAcceleration,
    'prefer-hardware');
  assert.equal(res.results[0].error,null);
  assert.equal(res.results[2].error,'av1 exploded');
  assert.equal(res.results[2].supportedConfig,null);
});

test('webcodecs probe: missing encoder / missing probe never throws',async()=>{
  const none=await probeWebCodecsConfig({});
  assert.equal(none.available,false);
  assert.equal(none.probeable,false);
  assert.ok(none.results.every(r=>r.supported===null&&
    /VideoEncoder is not available/.test(r.error)));

  const noProbe=await probeWebCodecsConfig({VideoEncoder:class{}});
  assert.equal(noProbe.available,true);
  assert.equal(noProbe.probeable,false);
  assert.ok(noProbe.results.every(r=>r.supported===null&&
    /isConfigSupported is not available/.test(r.error)));
});

test('webcodecs probe: custom configs and configs-first call form',async()=>{
  const env={VideoEncoder:Object.assign(class{},{
    isConfigSupported:async()=>({supported:true})})};
  const custom=await probeWebCodecsConfig(env,
    [{codec:'avc1.640028',width:1920,height:1080,bitrate:8_000_000,framerate:30}]);
  assert.equal(custom.results.length,1);
  assert.equal(custom.results[0].codec,'avc1.640028');
  assert.equal(custom.results[0].supported,true);
  // Array-first form uses the real global env; in Node there is no
  // VideoEncoder, so the honest result is unavailable, not a throw.
  const globalForm=await probeWebCodecsConfig(
    [{codec:'avc1.42001E',width:1280,height:720,bitrate:1,framerate:30}]);
  assert.equal(globalForm.results.length,1);
  assert.equal(typeof globalForm.available,'boolean');
});

test('module worker probe: reply, timeout, and absence are distinct',async()=>{
  let terminated=false,revoked=null;
  class ReplyWorker{
    constructor(url,opts){this.url=url;this.opts=opts;}
    postMessage(){queueMicrotask(()=>this.onmessage?.());}
    terminate(){terminated=true;}
  }
  const env={Worker:ReplyWorker,Blob:class{},
    URL:{createObjectURL:()=>'blob:fake',
      revokeObjectURL:u=>{revoked=u;}}};
  assert.equal(await probeModuleWorker(env),true);
  assert.equal(terminated,true);
  assert.equal(revoked,'blob:fake');

  class SilentWorker{postMessage(){} terminate(){terminated=true;}}
  terminated=false;
  assert.equal(await probeModuleWorker({...env,Worker:SilentWorker},
    {timeoutMs:10}),null);
  assert.equal(terminated,true);

  assert.equal(await probeModuleWorker({}),null);
  class ThrowWorker{constructor(){throw new Error('CSP');}}
  assert.equal(await probeModuleWorker({...env,Worker:ThrowWorker}),null);
});

test('V10: export engine panel is honest, no fake WebCodecs button',()=>{
  const video=src('../js/tools/video.js')+src('../js/lib/i18n-video.js'); // Round 20 catalogue
  assert.match(video,/Export engine/);
  assert.match(video,/probeWebCodecsConfig/);
  assert.match(video,/MP4 export via WebCodecs is not yet enabled/);
  assert.match(video,/Roadmap Phase B/);
  assert.match(video,/MediaRecorder \(current export engine\)/);
  // Unsupported state still exists and the panel shows in that state too.
  assert.match(video,/Unsupported in this browser: segment export needs MediaRecorder/);
  assert.match(video,/out\.append\(enginePanel,/);
  // No control may offer WebCodecs/MP4 export as if it worked.
  for(const line of video.split('\n'))
    if(/button|btn/.test(line))assert.doesNotMatch(line,/WebCodecs/,line);
});

test('deepened tools expose their new real controls (static scan)',()=>{
  const video=src('../js/tools/video.js')+src('../js/lib/i18n-video.js'); // Round 20 catalogue
  const caption=src('../js/tools/caption.js')+src('../js/lib/i18n-caption.js'); // Round 17: caption UI strings live in lazy catalogue
  const delivery=src('../js/tools/delivery.js')+src('../js/lib/i18n-delivery.js'); // Round 19 catalogue
  // V08: feed preset, labels/centre toggles, source-pixel readout.
  assert.match(video,/Square \/ 4:5 feed UI/);
  assert.match(video,/Show zone labels/);
  assert.match(video,/Centre guides/);
  assert.match(video,/Width \(px\)/);
  // C06: rewrap preview + download, words/timing untouched, tag warning.
  assert.match(caption,/Download rewrapped subtitles/);
  assert.match(caption,/line breaks only/);
  assert.match(caption,/inline formatting tags/);
  // C09: preview, ±100 ms nudge, split.
  assert.match(caption,/preview`\)|preview/);
  assert.match(caption,/−100 ms/);
  assert.match(caption,/\+100 ms/);
  assert.match(caption,/'Split'/);
  assert.match(caption,/chars\/sec/);
  // E10: size/hash detail, filter, JSON+CSV diff downloads.
  assert.match(delivery,/Size before/);
  assert.match(delivery,/SHA-256 before → after/);
  assert.match(delivery,/Download diff report \(JSON\)/);
  assert.match(delivery,/Download diff \(CSV\)/);
  assert.match(delivery,/renamed file appears as one removal plus one addition/);
});
