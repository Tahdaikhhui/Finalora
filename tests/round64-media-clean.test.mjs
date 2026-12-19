// Round 64 worker D: privacy metadata cleaning + voice enhancement.
// Pure-function evidence for js/lib/media-clean.js plus handler/i18n
// wiring pins (A01/V01 cleaned copy, A07 voice/noise mode; no new tools).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {inventoryAudioMetadata,stripAudioMetadata,
  inventoryVideoMetadata,stripVideoMetadata,fftInPlace,
  biquadCoefficients,applyBiquad,spectralNoiseReduce,
  compressChannels,normalizePeakChannels,enhanceVoice,
  measureChannels} from '../js/lib/media-clean.js';
import {AUDIO_MESSAGES_EN} from '../js/lib/i18n-audio.js';
import {VIDEO_MESSAGES_EN} from '../js/lib/i18n-video.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const enc=s=>new TextEncoder().encode(s);
const cat=(...parts)=>{const n=parts.reduce((a,p)=>a+p.length,0);
  const out=new Uint8Array(n);let o=0;
  for(const p of parts){out.set(p,o);o+=p.length;}return out;};
const synchsafe=n=>Uint8Array.from([(n>>21)&0x7f,(n>>14)&0x7f,(n>>7)&0x7f,n&0x7f]);
const u32be=n=>Uint8Array.from([(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]);
const u32le=n=>Uint8Array.from([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]);

function mp3Fixture(){
  const frame=(id,payload)=>cat(enc(id),synchsafe(payload.length),
    Uint8Array.from([0,0]),payload);
  const frames=cat(frame('TIT2',cat(Uint8Array.from([3]),enc('Secret Title'))),
    frame('TPE1',cat(Uint8Array.from([3]),enc('Someone'))),
    frame('APIC',new Uint8Array(40).fill(7)));
  const tag=cat(enc('ID3'),Uint8Array.from([4,0,0]),synchsafe(frames.length),frames);
  const audio=new Uint8Array(500);
  for(let i=0;i<audio.length;i++)audio[i]=i%251;
  audio[0]=0xff;audio[1]=0xfb; // frame sync lookalike
  const v1=new Uint8Array(128);v1.set(enc('TAG'),0);v1.set(enc('Secret Title'),3);
  return {file:cat(tag,audio,v1),audio,tagBytes:tag.length};
}
test('round64 mp3: ID3v2+ID3v1 stripped, audio frames byte-identical',()=>{
  const {file,audio,tagBytes}=mp3Fixture();
  const inv=inventoryAudioMetadata(file);
  assert.equal(inv.format,'mp3');
  assert.deepEqual(inv.findings.map(f=>f.kind),['ID3v2.4 tag','ID3v1 tag']);
  assert.match(inv.findings[0].detail,/TIT2, TPE1, APIC/);
  assert.ok(!JSON.stringify(inv).includes('Secret'),
    'inventory lists frame ids, never private tag values');
  const out=stripAudioMetadata(file);
  assert.equal(out.supported,true);
  assert.deepEqual(out.bytes,audio,'essence byte-preserved');
  assert.equal(out.removed.reduce((a,r)=>a+r.bytes,0),tagBytes+128);
  assert.deepEqual(inventoryAudioMetadata(out.bytes).findings,[],
    'cleaned copy inventories clean');
});
test('round64 mp3: malformed ID3 refused, untagged file unchanged',()=>{
  const bad=cat(enc('ID3'),Uint8Array.from([4,0,0,0,0,0,0x80]),new Uint8Array(50));
  assert.throws(()=>stripAudioMetadata(bad),/refusing/);
  const plain=new Uint8Array([0xff,0xfb,1,2,3,4,5]);
  const inv=inventoryAudioMetadata(plain);
  assert.deepEqual(inv.findings,[]);
  assert.match(inv.note,/not proof/,'honest about uninspected containers');
  assert.equal(stripAudioMetadata(enc('fLaC'+'x'.repeat(60))).supported,false,
    'FLAC same-format strip honestly unsupported');
});
function wavFixture(){
  const chunk=(id,payload)=>cat(enc(id),u32le(payload.length),payload,
    payload.length%2?Uint8Array.from([0]):new Uint8Array(0));
  const fmt=chunk('fmt ',cat(Uint8Array.from([1,0,1,0]),u32le(48000),
    u32le(96000),Uint8Array.from([2,0,16,0])));
  const info=chunk('LIST',cat(enc('INFO'),
    chunk('INAM',enc('Secret\0')),chunk('IART',enc('Someone\0'))));
  const bext=chunk('bext',new Uint8Array(60).fill(3));
  const dataPayload=new Uint8Array(200);
  for(let i=0;i<200;i++)dataPayload[i]=(i*7)%256;
  const data=chunk('data',dataPayload);
  const body=cat(enc('WAVE'),fmt,info,bext,data);
  return {file:cat(enc('RIFF'),u32le(body.length),body),dataPayload};
}
test('round64 wav: LIST/bext removed, data chunk byte-identical',()=>{
  const {file,dataPayload}=wavFixture();
  const inv=inventoryAudioMetadata(file);
  assert.equal(inv.format,'wav');
  assert.deepEqual(inv.findings.map(f=>f.kind),
    ['WAV LIST chunk','WAV bext chunk']);
  assert.match(inv.findings[0].detail,/INAM, IART/);
  const out=stripAudioMetadata(file);
  assert.equal(out.supported,true);
  assert.deepEqual(inventoryAudioMetadata(out.bytes).findings,[]);
  const at=out.bytes.findIndex((_,i)=>String.fromCharCode(...out.bytes.slice(i,i+4))==='data');
  assert.deepEqual(out.bytes.slice(at+8,at+8+200),dataPayload);
  const riffSize=out.bytes[4]|(out.bytes[5]<<8)|(out.bytes[6]<<16)|(out.bytes[7]<<24);
  assert.equal(riffSize,out.bytes.length-8,'RIFF size rebuilt');
});

function box(type,payload){return cat(u32be(8+payload.length),enc(type),payload);}
function mp4Fixture({moovFirst=true}={}){
  const ftyp=box('ftyp',cat(enc('isom'),u32be(512),enc('isomiso2')));
  const mvhdPayload=new Uint8Array(100);
  const mv=new DataView(mvhdPayload.buffer);
  mv.setUint32(4,3800000000);mv.setUint32(8,3800001000); // creation/modified
  const mvhd=box('mvhd',mvhdPayload);
  const udta=box('udta',box('©xyz',enc('+27.7000+085.3000/'))); // GPS-ish
  const meta=box('meta',cat(u32be(0),box('ilst',enc('SecretTitle'))));
  const mdatPayload=new Uint8Array(400);
  for(let i=0;i<400;i++)mdatPayload[i]=(i*13)%256;
  const mdat=box('mdat',mdatPayload);
  // stco must point at the mdat payload; compute after layout is known.
  const build=chunkOffset=>{
    const stbl=box('stbl',box('stco',cat(u32be(0),u32be(1),u32be(chunkOffset))));
    const trak=box('trak',box('mdia',box('minf',stbl)));
    const moov=box('moov',cat(mvhd,trak,udta,meta));
    const free=box('free',enc('leftover-secret-data'));
    return moovFirst?cat(ftyp,moov,free,mdat):cat(ftyp,mdat,moov,free);
  };
  // First pass with a dummy offset only to measure layout lengths.
  const probe=build(0);
  const mdatAt=moovFirst
    ?probe.length-mdat.length
    :ftyp.length;
  return {file:build(mdatAt+8),mdatPayload,mdatAt};
}
test('round64 mp4: udta/meta removed, times zeroed, stco adjusted, mdat intact',()=>{
  for(const moovFirst of [true,false]){
    const {file,mdatPayload}=mp4Fixture({moovFirst});
    const inv=inventoryVideoMetadata(file);
    assert.equal(inv.format,'mp4');
    const kinds=inv.findings.map(f=>f.kind);
    assert.ok(kinds.includes('udta box')&&kinds.includes('meta box')
      &&kinds.some(k=>k.startsWith('mvhd')),kinds.join(','));
    const out=stripVideoMetadata(file);
    assert.equal(out.supported,true);
    const text=Buffer.from(out.bytes).toString('latin1');
    assert.ok(!text.includes('SecretTitle')&&!text.includes('085.3000')
      &&!text.includes('leftover-secret'),'metadata bytes gone');
    assert.deepEqual(inventoryVideoMetadata(out.bytes).findings,[],
      'cleaned copy inventories clean');
    // mdat payload byte-identical and stco points at it.
    const mdatAt=text.indexOf('mdat')-4;
    assert.deepEqual(out.bytes.slice(mdatAt+8,mdatAt+8+400),mdatPayload);
    const stcoAt=text.indexOf('stco')-4;
    const dv=new DataView(out.bytes.buffer,out.bytes.byteOffset);
    assert.equal(dv.getUint32(stcoAt+16),mdatAt+8,
      `chunk offset adjusted (moovFirst=${moovFirst})`);
    const mvhdAt=text.indexOf('mvhd')-4;
    assert.equal(dv.getUint32(mvhdAt+8+4),0,'creation time zeroed');
  }
});
test('round64 mp4: malformed and non-MP4 refused honestly',()=>{
  const {file}=mp4Fixture();
  const truncated=file.slice(0,file.length-10);
  assert.throws(()=>stripVideoMetadata(truncated),/refusing/);
  const webm=cat(Uint8Array.from([0x1a,0x45,0xdf,0xa3]),new Uint8Array(80));
  assert.equal(inventoryVideoMetadata(webm).format,'other');
  assert.equal(stripVideoMetadata(webm).supported,false);
});

// ------------------------------------------------------------------ DSP
const SR=48000;
function noisyVoice(seconds=2){
  // Deterministic pseudo-noise + 1 kHz voice-like bursts with pauses.
  let seed=1234567;
  const rand=()=>{seed=(seed*1103515245+12345)&0x7fffffff;
    return seed/0x40000000-1;};
  const n=SR*seconds,ch=new Float32Array(n),clean=new Float32Array(n);
  for(let i=0;i<n;i++){
    const t=i/SR,on=(t%0.5)<0.3;
    clean[i]=on?0.3*Math.sin(2*Math.PI*1000*t):0;
    ch[i]=clean[i]+0.05*rand();
  }
  return {ch,clean};
}
const rmsSeg=(ch,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=ch[i]*ch[i];
  return Math.sqrt(s/(b-a));};
test('round64 dsp: FFT round-trips',()=>{
  const re=Float64Array.from([1,2,3,4,0,0,0,0]),im=new Float64Array(8);
  const orig=[...re];fftInPlace(re,im);fftInPlace(re,im,true);
  re.forEach((v,i)=>assert.ok(Math.abs(v-orig[i])<1e-12));
  assert.throws(()=>fftInPlace(new Float64Array(3),new Float64Array(3)),
    /power of two/);
});
test('round64 dsp: spectral reduction improves measured SNR',()=>{
  const {ch,clean}=noisyVoice();
  const {channel}=spectralNoiseReduce(ch,SR,{strength:'balanced'});
  // Noise-only pause 0.35–0.48 s vs voice burst 0.05–0.25 s.
  const noiseBefore=rmsSeg(ch,0.35*SR,0.48*SR);
  const noiseAfter=rmsSeg(channel,0.35*SR,0.48*SR);
  const voiceBefore=rmsSeg(clean,0.05*SR,0.25*SR);
  const voiceAfter=rmsSeg(channel,0.05*SR,0.25*SR);
  const snrGainDb=20*Math.log10((voiceAfter/noiseAfter)/(voiceBefore/noiseBefore));
  assert.ok(20*Math.log10(noiseBefore/noiseAfter)>=6,
    `pause noise down ${20*Math.log10(noiseBefore/noiseAfter)} dB`);
  assert.ok(Math.abs(20*Math.log10(voiceAfter/voiceBefore))<2.5,
    'voice burst level broadly preserved');
  assert.ok(snrGainDb>=5,`SNR improvement ${snrGainDb.toFixed(1)} dB`);
});
test('round64 dsp: high-pass, compressor, normalize behave as claimed',()=>{
  const tone=f=>Float32Array.from({length:SR},
    (_,i)=>0.5*Math.sin(2*Math.PI*f*i/SR));
  const hp=biquadCoefficients('highpass',SR,80,0.7071);
  const low=rmsSeg(applyBiquad(tone(30),hp),SR/2,SR);
  const mid=rmsSeg(applyBiquad(tone(1000),hp),SR/2,SR);
  assert.ok(20*Math.log10(low/(0.5/Math.SQRT2))<-12,'30 Hz rumble cut >12 dB');
  assert.ok(Math.abs(20*Math.log10(mid/(0.5/Math.SQRT2)))<0.5,'1 kHz kept');
  const loud=[tone(440).map(v=>v*1.8)]; // peak 0.9
  const comp=compressChannels(loud,SR,{thresholdDb:-18,ratio:3});
  assert.ok(comp.maxGainReductionDb>5,
    `gain reduction ${comp.maxGainReductionDb.toFixed(1)} dB`);
  assert.ok(measureChannels(comp.channels).peak
    <measureChannels(loud).peak*0.6,'peak actually reduced');
  const quiet=[Float32Array.from([0.01,-0.02,0.005])];
  const norm=normalizePeakChannels(quiet,-1);
  assert.ok(Math.abs(measureChannels(norm.channels).peakDb-(-1))<0.01,
    'peak normalized to target');
});
test('round64 dsp: enhanceVoice end-to-end report is measured',()=>{
  const {ch}=noisyVoice();
  const {channels,report}=enhanceVoice([ch,ch.slice()],SR,
    {mode:'voice',strength:'balanced',targetDb:-1});
  assert.equal(channels.length,2);
  assert.equal(channels[0].length,ch.length);
  assert.ok(Math.abs(report.afterPeakDb-(-1))<0.05);
  assert.ok(report.maxGainReductionDb>0);
  assert.ok(report.noiseFrames>0);
  const noiseOnly=enhanceVoice([ch],SR,{mode:'noise'});
  assert.equal(noiseOnly.report.maxGainReductionDb,0,
    'noise mode does not claim compression');
  assert.throws(()=>enhanceVoice([new Float32Array(0)],SR),/No audio/);
});

// ------------------------------------------------------------- wiring
test('round64 wiring: handlers extend A01/A07/V01, lib stays lazy',()=>{
  const audio=read('js/tools/audio.js'),video=read('js/tools/video.js');
  for(const src of [audio,video]){
    assert.match(src,/createLazyLoader\(\(\)=>import\('\.\.\/lib\/media-clean\.js'\)\)/);
    assert.doesNotMatch(src,
      /^import[^;]*media-clean/m,'media-clean must not join studio graph');
  }
  assert.match(audio,/audio\.clean\.heading/);
  assert.match(audio,/audio\.a07\.modeVoice/);
  assert.match(audio,/audio\.a07\.modeNoise/);
  assert.match(video,/video\.clean\.heading/);
  // Rights framing is catalogued copy in both studios.
  for(const cat of [AUDIO_MESSAGES_EN,VIDEO_MESSAGES_EN]){
    const rights=Object.values(cat).find(v=>
      v.includes('does not remove copyright ownership'));
    assert.ok(rights,'rights copy present');
    assert.match(rights,/watermarks or content ID/);
    assert.match(rights,/must not be used to strip rights information from other people/);
  }
  assert.match(AUDIO_MESSAGES_EN['audio.a07.enhanceLimits'],
    /not studio AI isolation/);
  assert.ok(!/remove copyright|bypass|evade/i.test(
    read('js/lib/media-clean.js').replace(/do(?:es)? not remove copyright[^.]*\./g,'')),
    'no copyright-evasion claims');
});
test('round64 budgets: studio lazy graphs stay within 55,000 gz',()=>{
  const graph=entry=>{const seen=new Set(),queue=[resolve(root,entry)];
    while(queue.length){const f=queue.pop();if(seen.has(f))continue;
      seen.add(f);
      for(const m of readFileSync(f,'utf8').matchAll(
        /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
        if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));}
    return [...seen].map(f=>relative(root,f));};
  const home=new Set(graph('js/app.js'));
  for(const studio of ['audio','video']){
    const extra=graph(`js/tools/${studio}.js`).filter(f=>!home.has(f));
    assert.ok(!extra.includes('js/lib/media-clean.js'),
      `${studio}: media-clean lazy`);
    const total=extra.reduce((a,f)=>a+
      gzipSync(readFileSync(resolve(root,f)),{level:9}).length,0);
    assert.ok(total<=55_000,`${studio} lazy extra ${total} > 55000`);
  }
});
