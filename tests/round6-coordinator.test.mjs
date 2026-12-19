import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encodeWav,mixdownMono,resampleLinear} from '../js/lib/audio-math.js';

test('encodeWav 24-bit: header fields and sample packing',()=>{
  const bytes=encodeWav([new Float32Array([0,1,-1,0.5])],48000,{bitDepth:24});
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  assert.equal(bytes.length,44+4*3);
  assert.equal(v.getUint16(34,true),24); // bits per sample
  assert.equal(v.getUint16(32,true),3); // block align mono
  assert.equal(v.getUint32(28,true),48000*3); // byte rate
  assert.equal(v.getUint32(40,true),12); // data size
  const s24=o=>{let q=v.getUint8(o)|(v.getUint8(o+1)<<8)|(v.getUint8(o+2)<<16);
    return q&0x800000?q-0x1000000:q;};
  assert.equal(s24(44),0);
  assert.equal(s24(47),0x7fffff);
  assert.equal(s24(50),-0x800000);
  assert.ok(Math.abs(s24(53)/0x7fffff-0.5)<0.001);
});

test('encodeWav default stays 16-bit (backward compatible)',()=>{
  const bytes=encodeWav([new Float32Array([0.25,-0.25])],44100);
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  assert.equal(bytes.length,44+4);
  assert.equal(v.getUint16(34,true),16);
});

test('mixdownMono averages channels and clamps',()=>{
  const [m]=mixdownMono([new Float32Array([1,0.5,-1]),new Float32Array([1,-0.5,1])]);
  assert.deepEqual([...m],[1,0,0]);
  assert.throws(()=>mixdownMono([]),/No audio channels/);
});

test('resampleLinear: length, endpoints, identity, validation',()=>{
  const ch=[new Float32Array([0,1,0,-1])];
  const up=resampleLinear(ch,4,8)[0];
  assert.equal(up.length,8);
  assert.equal(up[0],0);
  assert.ok(Math.abs(up[2]-1)<1e-6);
  const same=resampleLinear(ch,48000,48000)[0];
  assert.deepEqual([...same],[0,1,0,-1]);
  assert.notEqual(same,ch[0]); // copy, not alias
  const down=resampleLinear([new Float32Array(4800)],48000,16000)[0];
  assert.equal(down.length,1600);
  assert.throws(()=>resampleLinear(ch,0,44100),/Invalid sample rate/);
});
