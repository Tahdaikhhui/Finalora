import test from 'node:test';
import assert from 'node:assert/strict';
import {TOOLS,STUDIOS,ROUTES,toolsOfStudio} from '../js/lib/registry.js';
import {parseSubtitles,serializeSubtitles,shiftCues,analyzeCues,repairSubtitles,mergeCues,cuesToText,parseTimestamp,formatTimestamp} from '../js/lib/captions.js';
import {textStats,slugifyFilename,renameFiles,aspectRatio,toCsv,escapeHtml} from '../js/lib/text.js';
import {crc32,createZipBlobParts} from '../js/lib/zip.js';
import {analyzeChannels,clippingStats,silenceRegions,normalizeGain,encodeWav,peakOf} from '../js/lib/audio-math.js';
import {extractPalette,comparePreset,bitrateMbps,estimateSizeBytes} from '../js/lib/image-math.js';
import {WORKFLOW_PRESETS,CHECK_STATES} from '../js/lib/presets.js';

test('registry: exactly 75 tools, 6 studios, unique ids',()=>{
  assert.equal(TOOLS.length,75);assert.equal(STUDIOS.length,6);
  assert.equal(new Set(TOOLS.map(t=>t.id)).size,75);
  const counts={video:12,image:15,audio:12,caption:12,document:12,delivery:12};
  for(const s of STUDIOS)assert.equal(toolsOfStudio(s.id).length,counts[s.id],s.id);
  for(const t of TOOLS){assert.ok(t.name&&t.desc&&t.formats&&t.limitMB>0,t.id);}
  assert.ok(ROUTES.includes('passport')&&ROUTES.includes('roadmap'));
});
test('captions: parse SRT, validate, convert round-trip',()=>{
  const srt='1\n00:00:01,000 --> 00:00:03,500\nHello world\n\n2\n00:00:04,000 --> 00:00:06,000\nSecond line\n';
  const p=parseSubtitles(srt);assert.equal(p.format,'srt');assert.equal(p.cues.length,2);
  assert.equal(p.errors.length,0);assert.equal(p.cues[0].start,1000);assert.equal(p.cues[0].end,3500);
  const vtt=serializeSubtitles(p.cues,'vtt');assert.match(vtt,/^WEBVTT/);
  const back=parseSubtitles(vtt);assert.equal(back.cues.length,2);assert.equal(back.cues[1].text,'Second line');
  assert.equal(parseTimestamp('01:02:03,250'),3723250);
  assert.equal(formatTimestamp(3723250),'01:02:03,250');
});
test('captions: errors, shift, overlap, reading speed, repair, merge, extract',()=>{
  const bad='2\n00:00:05,000 --> 00:00:04,000\nBackwards\n\n3\nnonsense\nNo timing\n';
  const p=parseSubtitles(bad,'srt');assert.ok(p.errors.length>=2);
  const good=parseSubtitles('1\n00:00:01,000 --> 00:00:02,000\nA very long caption that nobody can read in one second flat\n\n2\n00:00:01,500 --> 00:00:03,000\nOverlap\n');
  const a=analyzeCues(good.cues);assert.equal(a.overlaps.length,1);assert.ok(a.tooFast>=1);
  const shifted=shiftCues(good.cues,-2000);assert.equal(shifted.cues.length,1); // first dropped? ends 0 -> dropped
  const rep=repairSubtitles('00:00:01.000 --> 00:00:02.000\nHi\n','vtt');
  assert.ok(rep.changes.some(c=>/WEBVTT/.test(c)));
  const merged=mergeCues([{cues:good.cues,offsetMs:0},{cues:good.cues,offsetMs:10000}]);
  assert.equal(merged.length,4);assert.ok(merged[3].start>=merged[0].start);
  assert.match(cuesToText(good.cues),/Overlap/);
});
test('text: stats, slug, rename, aspect, csv, escape',()=>{
  const s=textStats('Hello world. This is Finalora!\n\nSecond paragraph here.');
  assert.equal(s.words,8);assert.equal(s.paragraphs,2);assert.ok(s.readingMinutes>0);
  assert.equal(slugifyFilename('My Great Video (Final!).MP4'),'my-great-video-final.mp4');
  assert.equal(slugifyFilename('Café — déjà vu.png'),'cafe-deja-vu.png');
  const r=renameFiles(['a.jpg','b.jpg'],{prefix:'ep01-',numbering:true,start:1,pad:3});
  assert.deepEqual(r.map(x=>x.to),['ep01-a-001.jpg','ep01-b-002.jpg']);
  assert.equal(renameFiles(['x.png'],{pattern:'{name}-{n}.{ext}'})[0].to,'x-001.png');
  assert.equal(aspectRatio(1920,1080),'16:9');assert.equal(aspectRatio(1080,1920),'9:16');
  assert.match(toCsv([{a:'x,"y"'}],['a']),/"x,""y""/);
  assert.equal(escapeHtml('<b>&'), '&lt;b&gt;&amp;');
});
test('zip: crc32 known value + structure',()=>{
  assert.equal(crc32(new TextEncoder().encode('123456789')),0xCBF43926);
  const parts=createZipBlobParts([{name:'a.txt',data:new TextEncoder().encode('hello')},
    {name:'dir/b.txt',data:new TextEncoder().encode('world!')}]);
  const buf=Buffer.concat(parts.map(p=>Buffer.from(p)));
  assert.equal(buf.readUInt32LE(0),0x04034b50); // local header
  assert.equal(buf.readUInt32LE(buf.length-22),0x06054b50); // end of central dir
  assert.equal(buf.readUInt16LE(buf.length-22+10),2); // entries
  assert.ok(buf.includes(Buffer.from('hello')));
});
test('audio math: peak, clipping, silence, normalize, wav header',()=>{
  const ch=new Float32Array(48000);ch.fill(0.5);ch[100]=1;ch[101]=-1;
  assert.equal(peakOf(ch),1);
  const a=analyzeChannels([ch,ch],48000);
  assert.ok(Math.abs(a.peakDb)<0.001);assert.ok(a.correlation>0.999);
  assert.ok(isFinite(a.loudnessEstimateDb));
  const clip=clippingStats([ch],0.999);assert.equal(clip.count,2);
  const quiet=new Float32Array(48000); // 1s silence then tone
  for(let i=24000;i<48000;i++)quiet[i]=0.5;
  const regions=silenceRegions([quiet],48000,{thresholdDb:-45,minSeconds:0.3});
  assert.equal(regions.length,1);assert.ok(regions[0].start<0.05&&regions[0].end>0.45);
  assert.ok(Math.abs(normalizeGain(0.5,-6.0206)-1)<0.01);
  const wav=encodeWav([new Float32Array([0,0.5,-0.5])],44100);
  assert.equal(Buffer.from(wav.slice(0,4)).toString(),'RIFF');
  assert.equal(wav.length,44+6);
});
test('image math: palette, presets, bitrate, size estimate',()=>{
  const rgba=new Uint8ClampedArray(400*4);
  for(let i=0;i<400;i++){const red=i<300;rgba.set(red?[220,40,30,255]:[30,60,200,255],i*4);}
  const pal=extractPalette(rgba,{colors:2});
  assert.equal(pal.length,2);assert.ok(pal[0].percent>60);
  assert.equal(comparePreset(1920,1080,{name:'x',w:1920,h:1080}).exact,true);
  assert.ok(Math.abs(bitrateMbps(100e6,50)-16)<0.001);
  assert.equal(estimateSizeBytes(60,16,192),60*(16e6+192e3)/8);
});
test('presets: 8 workflows, 6 check states',()=>{
  assert.equal(WORKFLOW_PRESETS.length,8);
  assert.deepEqual(CHECK_STATES,['Passed','Warning','Failed','Not tested','Unsupported','Not applicable']);
});
