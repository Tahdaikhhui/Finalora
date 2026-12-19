import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSubtitles,serializeSubtitles,shiftCues,analyzeCues,
  repairSubtitles,mergeCues,cuesToText,parseTimestamp,formatTimestamp}
  from '../js/lib/captions.js';
import {textStats,slugifyFilename,renameFiles,aspectRatio,toCsv,escapeHtml,
  formatBytes,formatDuration,gcd,csvEscape} from '../js/lib/text.js';
import {crc32,createZipBlobParts} from '../js/lib/zip.js';
import {dbfs,peakOf,rmsOf,analyzeChannels,clippingStats,silenceRegions,
  normalizeGain,applyGain,fadeChannels,trimChannels,encodeWav,waveformPeaks}
  from '../js/lib/audio-math.js';
import {extractPalette,comparePreset,bitrateMbps,estimateSizeBytes,VIDEO_PRESETS}
  from '../js/lib/image-math.js';
import {WORKFLOW_PRESETS,CHECK_DEFS,CHECK_STATES,PRESET_VERSION}
  from '../js/lib/presets.js';

test('captions edge: BOM, CRLF, VTT blocks, settings, ids',()=>{
  const vtt='\uFEFFWEBVTT - title\r\n\r\nNOTE a comment\r\nmore note\r\n\r\n'
    +'cue-1\r\n00:00:01.000 --> 00:00:02.500 align:center\r\nHello <b>world</b>\r\n\r\n'
    +'00:01:00.000 --> 00:01:02.000\r\nLater\r\n';
  const p=parseSubtitles(vtt);
  assert.equal(p.format,'vtt');
  assert.equal(p.cues.length,2);
  assert.equal(p.cues[0].id,'cue-1');
  assert.equal(p.cues[0].settings,'align:center');
  assert.equal(p.cues[1].start,60000);
  assert.equal(p.errors.length,0);
  const forced=parseSubtitles('00:00:01.000 --> 00:00:02.000\nHi\n','vtt');
  assert.ok(forced.errors.some(e=>/WEBVTT header/.test(e.message)));
  const empty=parseSubtitles('');
  assert.equal(empty.cues.length,0);
  assert.ok(empty.errors.length>=1);
  const noText=parseSubtitles('1\n00:00:01,000 --> 00:00:02,000\n\n');
  assert.ok(noText.errors.length>=1);
});

test('captions edge: timestamps, shift clamp/drop, repair, merge order',()=>{
  assert.equal(parseTimestamp('02:03,5'),123500);
  assert.equal(parseTimestamp('1:02:03.250'),3723250);
  assert.equal(parseTimestamp('nonsense'),null);
  assert.equal(parseTimestamp('00:00:01'),null);
  assert.equal(formatTimestamp(0),'00:00:00,000');
  assert.equal(formatTimestamp(3661007,'.'),'01:01:01.007');
  assert.equal(formatTimestamp(-500),'00:00:00,000');
  const cues=parseSubtitles(
    '1\n00:00:01,000 --> 00:00:03,000\nA\n\n2\n00:00:04,000 --> 00:00:05,000\nB\n').cues;
  const shifted=shiftCues(cues,-3000);
  assert.equal(shifted.cues.length,1);
  assert.equal(shifted.cues[0].start,1000);
  assert.deepEqual(shifted.dropped,[1]);
  const clamped=shiftCues(cues,-1500);
  assert.equal(clamped.cues[0].start,0); // clamped, not negative
  const rep=repairSubtitles('1\n00:00:01.000 --> 00:00:01.000\nHi\n','srt');
  assert.ok(rep.changes.some(c=>/decimal points/.test(c)));
  assert.ok(rep.changes.some(c=>/end set to start/.test(c)));
  assert.equal(rep.remainingErrors.length,0);
  const merged=mergeCues([{cues,offsetMs:10000},{cues,offsetMs:0}]);
  assert.deepEqual(merged.map(c=>c.start),[1000,4000,11000,14000]);
  assert.deepEqual(merged.map(c=>c.index),[1,2,3,4]);
  assert.match(cuesToText(cues,{timestamps:true}),/\[00:00:01,000\] A/);
  assert.equal(serializeSubtitles([],'vtt'),'WEBVTT\n\n\n');
});

test('captions edge: analysis flags tags, long lines, zero duration',()=>{
  const cues=[
    {index:1,start:0,end:1000,text:'<b>'+'x'.repeat(50)+'</b>'},
    {index:2,start:1000,end:1000,text:'instant'},
    {index:3,start:2000,end:4000,text:'short\nlines'}];
  const a=analyzeCues(cues);
  assert.equal(a.rows[0].chars,50); // tags stripped
  assert.equal(a.rows[0].longLines.length,1);
  assert.ok(a.tooFast>=1);
  assert.equal(a.overlaps.length,0); // touching is not overlapping
  assert.ok(isFinite(a.avgCps)); // zero-duration cue cannot poison the average
});

test('text edge: slug, rename, stats, formatting',()=>{
  assert.equal(slugifyFilename('!!!.png'),'file.png');
  assert.equal(slugifyFilename('My File.MP4',{separator:'!'}),'my-file.mp4'); // invalid separator falls back
  assert.equal(slugifyFilename('a b c.png',{separator:'_'}),'a_b_c.png');
  assert.equal(slugifyFilename('Rock & Roll.mp3'),'rock-and-roll.mp3');
  assert.ok(slugifyFilename('x'.repeat(120)+'.png').length<=84);
  assert.equal(slugifyFilename('UPPER Case.PNG',{lowercase:false}),'UPPER-Case.png');
  const r=renameFiles(['My Clip.mov','other.mov'],
    {find:'Clip',replace:'Scene',spaces:'underscore',lowercase:true});
  assert.equal(r[0].to,'my_scene.mov');
  assert.equal(renameFiles(['a.jpg'],{start:9,pad:2,numbering:true})[0].to,'a-09.jpg');
  assert.equal(renameFiles(['noext'],{prefix:'p-'})[0].to,'p-noext');
  const empty=textStats('');
  assert.equal(empty.words,0);assert.equal(empty.lines,0);
  assert.ok(textStats('Café naïve résumé').words>=3);
  assert.equal(formatBytes(0),'0 B');
  assert.equal(formatBytes(1536),'1.5 KB');
  assert.equal(formatBytes(NaN),'—');
  assert.equal(formatDuration(3661),'1:01:01');
  assert.equal(formatDuration(61),'1:01');
  assert.equal(formatDuration(Infinity),'—');
  assert.equal(gcd(1920,1080),120);
  assert.equal(aspectRatio(0,1080),'—');
  assert.match(aspectRatio(1919,1079),/:1$/);
  assert.equal(csvEscape('plain'),'plain');
  assert.equal(csvEscape(null),'');
  assert.equal(escapeHtml(`"'&<>`),'&quot;&#39;&amp;&lt;&gt;');
  assert.ok(toCsv([],['a','b']).startsWith('a,b'));
});

test('zip edge: UTF-8 names, empty files, central directory integrity',()=>{
  assert.equal(crc32(new Uint8Array(0)),0);
  const enc=new TextEncoder();
  const parts=createZipBlobParts([
    {name:'café-日本語.txt',data:enc.encode('héllo')},
    {name:'empty.bin',data:new Uint8Array(0)},
    {name:'/leading-slash.txt',data:enc.encode('x')}]);
  const buf=Buffer.concat(parts.map(p=>Buffer.from(p)));
  // UTF-8 flag set on first local header; name stored as UTF-8 bytes.
  assert.equal(buf.readUInt16LE(6),0x0800);
  const nameLen=buf.readUInt16LE(26);
  assert.equal(buf.subarray(30,30+nameLen).toString('utf8'),'café-日本語.txt');
  assert.equal(buf.readUInt32LE(14),crc32(enc.encode('héllo')));
  // End record: 3 entries, central directory offset points at a central header.
  const end=buf.length-22;
  assert.equal(buf.readUInt32LE(end),0x06054b50);
  assert.equal(buf.readUInt16LE(end+10),3);
  const centralOffset=buf.readUInt32LE(end+16);
  assert.equal(buf.readUInt32LE(centralOffset),0x02014b50);
  assert.equal(buf.readUInt32LE(end+12),end-centralOffset);
  assert.ok(!buf.includes(Buffer.from('/leading-slash.txt')));
  assert.ok(buf.includes(Buffer.from('leading-slash.txt')));
  // Empty archives are rejected loudly instead of producing a useless file.
  assert.throws(()=>createZipBlobParts([]),/Nothing to put/);
});

test('audio edge: silence, correlation, gain, fade, trim, wav, waveform',()=>{
  assert.equal(dbfs(0),-Infinity);
  assert.equal(dbfs(1),0);
  assert.equal(peakOf(new Float32Array(0)),0);
  assert.equal(rmsOf(new Float32Array([1,-1,1,-1])),1);
  const a=new Float32Array([0.5,-0.5,0.5]),b=new Float32Array([-0.5,0.5,-0.5]);
  assert.ok(analyzeChannels([a,b],48000).correlation<-0.999);
  assert.equal(analyzeChannels([],48000).duration,0);
  const clip=clippingStats([new Float32Array([1,1,0,1])],0.999);
  assert.equal(clip.count,3);assert.equal(clip.longestRun,2);
  assert.equal(silenceRegions([new Float32Array(48000)],48000).length,1);
  assert.equal(silenceRegions([new Float32Array(4800).fill(0.5)],48000).length,0);
  assert.equal(normalizeGain(0),1);
  assert.deepEqual([...applyGain([new Float32Array([0.9,-0.9])],2)[0]],[1,-1]);
  const faded=fadeChannels([new Float32Array(100).fill(1)],100,{fadeIn:0.5,fadeOut:0.5})[0];
  assert.equal(faded[0],0);assert.ok(faded[50]>0.9);
  assert.equal(trimChannels([new Float32Array(100)],100,0.2,0.5)[0].length,30);
  const wav=encodeWav([new Float32Array([0,1]),new Float32Array([0,-1])],48000);
  assert.equal(Buffer.from(wav.subarray(0,4)).toString(),'RIFF');
  assert.equal(new DataView(wav.buffer).getUint16(22,true),2); // stereo
  assert.equal(wav.length,44+8);
  const peaks=waveformPeaks(new Float32Array([0,1,-1,0]),2);
  assert.equal(peaks.length,2);
});

test('image edge: palette transparency, presets, bitrate guards',()=>{
  assert.deepEqual(extractPalette(new Uint8ClampedArray(0)),[]);
  const transparent=new Uint8ClampedArray([255,0,0,0, 0,0,255,255]);
  const pal=extractPalette(transparent,{colors:4,sampleStep:1});
  assert.equal(pal.length,1);
  assert.equal(pal[0].hex,'#0000FF');
  assert.equal(comparePreset(1280,720,{name:'x',w:1920,h:1080}).sameAspect,true);
  assert.equal(comparePreset(1000,1000,{name:'x',w:1920,h:1080}).verdict,'Different aspect');
  assert.equal(bitrateMbps(1000,0),0);
  assert.equal(estimateSizeBytes(0,16,192),0);
  assert.ok(VIDEO_PRESETS.every(p=>p.w>0&&p.h>0&&p.name));
});

test('presets integrity: unique ids, known checks, honest version',()=>{
  assert.equal(new Set(WORKFLOW_PRESETS.map(p=>p.id)).size,WORKFLOW_PRESETS.length);
  for(const p of WORKFLOW_PRESETS){
    assert.ok(p.name&&p.guidance,p.id);
    assert.ok(p.checks.length>=3,p.id);
    assert.equal(new Set(p.checks).size,p.checks.length,p.id);
    for(const c of p.checks)assert.ok(CHECK_DEFS[c],`${p.id}:${c}`);
  }
  const used=new Set(WORKFLOW_PRESETS.flatMap(p=>p.checks));
  for(const id of Object.keys(CHECK_DEFS))assert.ok(used.has(id),id);
  assert.equal(CHECK_STATES.length,6);
  assert.match(PRESET_VERSION,/guidance v\d/);
  assert.match(PRESET_VERSION,/\d{4}-\d{2}-\d{2}/);
});
