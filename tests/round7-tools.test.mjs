// Round 7 worker B: hostile-audit regressions + tool-deepening logic.
// Every test pins a defect that was reproduced before the fix, or the
// pure logic behind a deepened tool (V02/V03 geometry, A06 channel
// stats, E02 slug options, D09 readability/top-words, I06 sheet math
// is canvas-only and covered by the presetFit/geometry tests here).
import test from 'node:test';
import assert from 'node:assert/strict';
import {num,csvEscape,textStats,readabilityStats,topWords,
  countSyllables,sanitizeFilename} from '../js/lib/text.js';
import {analyzeCues,resolveOverlaps,repairSubtitles,
  serializeSubtitles,parseSubtitles} from '../js/lib/captions.js';
import {analyzeChannels,encodeWav,channelStats,stereoStats}
  from '../js/lib/audio-math.js';
import {Sha256,sha256HexBytes} from '../js/lib/hash.js';
import {measureLoudness} from '../js/lib/loudness.js';
import {buildZipBlob,createZipBlobParts} from '../js/lib/zip.js';
import {presetFit} from '../js/lib/image-math.js';
import {slugifyList} from '../js/tools/delivery.js';
import {runChecks,normalizeProject} from '../js/passport.js';
// Round 44 pin update: export builders moved to js/lib/passport-exports.js
// (lazy split); import them from there, assertions unchanged.
import {csvCell} from '../js/lib/passport-exports.js';
import {saveCustomPreset,loadCustomPresets,
  importCustomPresets,CUSTOM_PRESET_STORAGE_KEY} from '../js/lib/presets.js';
import {writeSnapshot,listSnapshots} from '../js/lib/opfs-backup.js';

test('num: empty/blank input is "no value", not 0',()=>{
  // Clearing the A05 threshold field used to clamp 0 to -6 dBFS.
  assert.equal(num('',-45,-90,-6),-45);
  assert.equal(num('   ',-45,-90,-6),-45);
  assert.equal(num(null,7),7);
  assert.equal(num(undefined,7),7);
  assert.ok(Number.isNaN(num('',NaN))); // C04 offset: error path, not 0
  assert.equal(num('0',-45,-90,-6),-6); // a real 0 still clamps
  assert.equal(num('-30',-45,-90,-6),-30);
});

test('csvEscape/csvCell: formula guard has no whitespace bypass, numbers stay numeric',()=>{
  assert.equal(csvEscape(' =2+5'),"' =2+5");
  assert.equal(csvEscape('  @SUM(A1)'),"'  @SUM(A1)");
  assert.equal(csvEscape('\t=cmd'),"'\t=cmd");
  assert.equal(csvEscape(-123),'-123'); // E10 size_delta stays a number
  assert.equal(csvEscape('-1.5e3'),'-1.5e3');
  assert.equal(csvEscape('+42'),'+42');
  assert.equal(csvEscape('plain'),'plain');
  assert.equal(csvCell(-5),'-5');
  assert.equal(csvCell(' =x'),"' =x");
  assert.equal(csvCell('a,b'),'"a,b"');
});

test('textStats: unterminated final sentence still counts',()=>{
  assert.equal(textStats('Hello world').sentences,1);
  assert.equal(textStats('Hello world. Bye now').sentences,2);
  assert.equal(textStats('').sentences,0);
  assert.equal(textStats('...').sentences,0);
});

test('sanitizeFilename: truncation never splits a surrogate pair',()=>{
  const name='a'.repeat(199)+'\u{1F600}'+'b'.repeat(50)+'.png';
  const out=sanitizeFilename(name);
  assert.ok(!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(out));
  assert.ok(out.endsWith('.png'));
});

test('analyzeCues: nested overlaps against a long cue are all reported',()=>{
  const cues=[{index:1,start:0,end:10000,text:'a'},
    {index:2,start:1000,end:2000,text:'b'},
    {index:3,start:3000,end:4000,text:'c'}];
  const a=analyzeCues(cues);
  assert.deepEqual(a.overlaps.map(o=>[o.a,o.b]),
    [[1,2],[1,3]]);
});

test('analyzeCues: avgCps is duration-weighted, not a mean of rates',()=>{
  // One 0.1s cue at 100cps + one 10s cue at 1cps: mean-of-rates = 50.5,
  // weighted = 20 chars / 10.1s ≈ 2.0.
  const cues=[{index:1,start:0,end:100,text:'0123456789'},
    {index:2,start:1000,end:11000,text:'0123456789'}];
  assert.equal(analyzeCues(cues).avgCps,2);
});

test('resolveOverlaps: unresolved long cue still reports later overlaps',()=>{
  const cues=[{index:1,start:0,end:10000,text:'a'},
    {index:2,start:1000,end:2000,text:'b'},
    {index:3,start:3000,end:4000,text:'c'}];
  const r=resolveOverlaps(cues,{minMs:2000});
  assert.equal(r.changes.length,0);
  assert.ok(r.unresolved.some(u=>u.index===1&&/cue 3/.test(u.reason)),
    'overlap with cue 3 must be reported, not silently left in export');
});

test('repairSubtitles: dialogue timestamps are never rewritten',()=>{
  const rep=repairSubtitles(
    '1\n00:00:01.000 --> 00:00:02.000\nMeet at 01:02:03.456 sharp\n');
  assert.match(rep.text,/00:00:01,000 --> 00:00:02,000/);
  assert.match(rep.text,/Meet at 01:02:03\.456 sharp/);
});

test('repairSubtitles: mm:ss timestamp form gets its separator fixed',()=>{
  const rep=repairSubtitles('1\n00:01.000 --> 00:02.500\nHi\n');
  assert.match(rep.text,/00:00:01,000 --> 00:00:02,500/); // serialised hh:mm:ss
  assert.equal(rep.remainingErrors.length,0);
});

test('serializeSubtitles: WebVTT cue identifiers survive a round-trip',()=>{
  const parsed=parseSubtitles(
    'WEBVTT\n\nintro-cue\n00:00:01.000 --> 00:00:02.000\nHello\n');
  assert.equal(parsed.cues[0].id,'intro-cue');
  const out=serializeSubtitles(parsed.cues,'vtt');
  assert.match(out,/intro-cue\n00:00:01\.000/);
  // A hostile id containing --> is dropped, never emitted as a timing line.
  const evil=serializeSubtitles(
    [{index:1,id:'x --> y',start:0,end:1000,text:'Hi'}],'vtt');
  assert.equal(parseSubtitles(evil).cues.length,1);
  assert.equal(parseSubtitles(evil).cues[0].text,'Hi');
});

test('analyzeChannels: NaN samples do not poison correlation',()=>{
  const a=analyzeChannels(
    [Float32Array.from([NaN,0.5,-0.5]),Float32Array.from([0.5,0.5,-0.5])],
    48000);
  assert.equal(a.correlation,1); // finite pairs are identical
});

test('encodeWav: empty or ragged channels fail loudly',()=>{
  assert.throws(()=>encodeWav([new Float32Array(0)],48000),/empty/);
  assert.throws(()=>encodeWav(
    [new Float32Array(4),new Float32Array(2)],48000),/different lengths/);
  assert.equal(encodeWav([Float32Array.from([0,0.5])],48000).length,48);
});

test('channelStats/stereoStats: DC, zero-crossings, mid/side, mono peak',()=>{
  const dc=new Float32Array(4800).fill(0.25);
  const [stats]=channelStats([dc],48000);
  assert.equal(stats.dcOffset,0.25);
  assert.equal(stats.zeroCrossings,0);
  const square=Float32Array.from({length:4800},(_,i)=>i%2?0.5:-0.5);
  assert.ok(channelStats([square],48000)[0].zeroCrossingRate>40000);
  const identical=stereoStats([square,Float32Array.from(square)]);
  assert.equal(identical.sideRms,0);
  assert.equal(identical.monoPeak,0.5);
  const inverted=stereoStats([square,square.map(v=>-v)]);
  assert.equal(inverted.midRms,0);
  assert.equal(inverted.monoPeak,0); // total mono cancellation
  assert.equal(stereoStats([square]),null);
});

test('Sha256: digest is single-read; update after finalize throws',()=>{
  const h=new Sha256().update(new TextEncoder().encode('abc'));
  assert.equal(h.digestHex(),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.throws(()=>h.digestHex(),/finalized/);
  assert.throws(()=>h.update(new Uint8Array(1)),/finalized/);
  assert.throws(()=>new Sha256().update('abc'),/needs bytes/);
  // ArrayBuffer input is accepted and correct.
  assert.equal(sha256HexBytes(new TextEncoder().encode('abc').buffer),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('loudness: trailing partial segment does not dilute integrated',()=>{
  const sr=48000;
  const sine=seconds=>{const c=new Float32Array(Math.round(sr*seconds));
    for(let i=0;i<c.length;i++)c[i]=0.1*Math.sin(2*Math.PI*1000*i/sr);
    return c;};
  const full=measureLoudness([sine(0.4)],sr).integratedLufs;
  const partial=measureLoudness([sine(0.45)],sr).integratedLufs;
  assert.ok(Math.abs(full-partial)<0.05,
    `0.45s (${partial}) should read like 0.4s (${full}), not diluted`);
  assert.throws(()=>measureLoudness([sine(1)],100),/too low/);
});

test('zip: streaming deflate shrinks, stores incompressible, sizes honest',async()=>{
  const compressible=new Uint8Array(100000).fill(65);
  const r1=await buildZipBlob(
    [{name:'a.txt',data:compressible}],{compress:true});
  assert.equal(r1.compressionUsed,true);
  assert.equal(r1.entries[0].method,8);
  assert.ok(r1.archiveBytes<r1.totalBytes);
  assert.equal(r1.blob.size,r1.archiveBytes);
  // Deterministic pseudo-random bytes do not shrink: stored, not claimed.
  const noise=new Uint8Array(50000);
  globalThis.crypto.getRandomValues(noise);
  const r2=await buildZipBlob([{name:'b.bin',data:noise}],{compress:true});
  assert.equal(r2.entries[0].method,0);
  assert.equal(r2.compressionUsed,false);
  assert.equal(r2.blob.size,r2.archiveBytes);
  // Blob input path (streamed slices) also works.
  const r3=await buildZipBlob(
    [{name:'c.txt',blob:new Blob([compressible])}],{compress:true});
  assert.equal(r3.entries[0].method,8);
  assert.throws(()=>createZipBlobParts([{name:'x',data:'nope'}]),
    /Uint8Array or ArrayBuffer/);
  // Invalid date falls back instead of writing zeroed DOS fields.
  const parts=createZipBlobParts(
    [{name:'x.txt',data:new Uint8Array([65])}],{date:new Date('junk')});
  assert.ok(parts.length>0);
});

test('presetFit: letterbox pads and fill-crop retention are exact',()=>{
  const fit=presetFit(1920,1080,{w:1080,h:1920}); // 16:9 into vertical
  assert.equal(fit.fitW,1080);
  assert.equal(fit.fitH,608); // round(1080*1080/1920)=608
  assert.equal(fit.padY,656);
  assert.equal(fit.fillCropH,1080);
  assert.ok(fit.fillRetainedPercent<32&&fit.fillRetainedPercent>31);
  const exact=presetFit(1280,720,{w:1280,h:720});
  assert.equal(exact.padX+exact.padY,0);
  assert.equal(exact.fillRetainedPercent,100);
  assert.equal(presetFit(0,720,{w:1280,h:720}),null);
});

test('slugifyList: options and duplicate numbering',()=>{
  const plain=slugifyList(['My Video.mp4','My Video.mp4','Café Tour.mov']);
  assert.deepEqual(plain.slugs,
    ['my-video.mp4','my-video.mp4','cafe-tour.mov']);
  assert.deepEqual(plain.collisions,['my-video.mp4']);
  const numbered=slugifyList(
    ['My Video.mp4','my video.mp4','My Video.mp4'],
    {numberDuplicates:true});
  assert.deepEqual(numbered.slugs,
    ['my-video.mp4','my-video-2.mp4','my-video-3.mp4']);
  const under=slugifyList(['Hello World'],{separator:'_',lowercase:false});
  assert.deepEqual(under.slugs,['Hello_World']);
  const noExt=slugifyList(['Hello World.mp4'],{keepExtension:false});
  assert.deepEqual(noExt.slugs,['hello-world']);
});

test('readabilityStats/topWords: estimates labelled, counts exact',()=>{
  assert.equal(countSyllables('cat'),1);
  assert.equal(countSyllables('banana'),3);
  const easy=readabilityStats(
    'The cat sat on the mat. The dog ran in the sun. '+
    'We like to play all day. It is fun to run and jump.');
  assert.ok(easy.readingEase>70);
  assert.ok(easy.gradeLevel<8);
  assert.equal(readabilityStats('Too short.'),null);
  assert.deepEqual(topWords('Apple apple banana Apple banana cherry'),
    [{word:'apple',count:3},{word:'banana',count:2},
     {word:'cherry',count:1}]);
  assert.deepEqual(topWords('a bb ccc',{minLength:3}),
    [{word:'ccc',count:1}]);
});

test('passport audio-silence: near-fully-silent asset warns, not passes',()=>{
  const {project}=normalizeProject({id:'p1',name:'T',presetId:'podcast',
    assets:[{name:'voice.wav',size:1000,kind:'audio',
      recordSource:'device-inspection',
      facts:{peakDbfs:-3,silenceRegionCount:1,silenceTotalSec:59.5,
        durationSec:60,loudnessEstimateDb:-20}}]});
  const checks=runChecks(project);
  assert.equal(checks['audio-silence'].state,'Warning');
  const {project:ok}=normalizeProject({id:'p2',name:'T',presetId:'podcast',
    assets:[{name:'voice.wav',size:1000,kind:'audio',
      recordSource:'device-inspection',
      facts:{peakDbfs:-3,silenceRegionCount:2,silenceTotalSec:1.2,
        durationSec:60,loudnessEstimateDb:-20}}]});
  assert.equal(runChecks(ok)['audio-silence'].state,'Passed');
});

test('presets: saving never clobbers unreadable/corrupt storage',()=>{
  const corrupt={getItem:()=>'{not json',setItem:()=>{
    throw new Error('must not be called');}};
  assert.deepEqual(loadCustomPresets(corrupt),[]); // UI stays alive
  assert.throws(()=>saveCustomPreset(
    {name:'Mine',checks:['hash']},corrupt),/corrupted/);
  const blocked={getItem:()=>{throw new Error('denied');},
    setItem:()=>{throw new Error('must not be called');}};
  assert.throws(()=>saveCustomPreset(
    {name:'Mine',checks:['hash']},blocked),/could not be read/);
  const huge=Array.from({length:501},(_,i)=>({name:'P'+i,checks:['hash']}));
  const mem=new Map();
  const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  assert.throws(()=>importCustomPresets(huge,storage),/500-entry/);
  assert.equal(mem.has(CUSTOM_PRESET_STORAGE_KEY),false);
});

test('opfs: same-millisecond snapshots do not overwrite each other',async()=>{
  const files=new Map();
  const dir={
    async getDirectoryHandle(){return dir;},
    async getFileHandle(name,{create}={}){
      if(!files.has(name)&&!create){
        const e=new Error('not found');e.name='NotFoundError';throw e;}
      return {async createWritable(){let buf='';
        return {async write(t){buf+=t;},
          async close(){files.set(name,buf);},async abort(){}};},
        async getFile(){return {text:async()=>files.get(name)};}};
    },
    async removeEntry(name){files.delete(name);},
    async *values(){for(const name of files.keys())
      yield {kind:'file',name};},
  };
  const data={projects:[{id:'a'}]};
  const when=new Date('2026-12-18T00:00:00.000Z');
  const first=await writeSnapshot(data,dir,when);
  const second=await writeSnapshot(data,dir,when);
  assert.notEqual(first.name,second.name);
  assert.equal((await listSnapshots(dir)).length,2);
  assert.equal(first.pruneError,null);
});
