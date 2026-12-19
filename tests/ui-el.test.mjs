import {test} from 'node:test';
import assert from 'node:assert/strict';
// Minimal DOM stub: el() must apply ALL attributes (regression: dangling
// else after the dataset branch silently dropped type/value/aria/etc.).
class FakeEl{
  constructor(tag){this.tagName=tag.toUpperCase();this.attrs={};this.dataset={};
    this.children=[];this.className='';this.textContent='';this.listeners={};}
  setAttribute(k,v){this.attrs[k]=String(v);}
  addEventListener(k,f){this.listeners[k]=f;}
  append(...c){this.children.push(...c);}
}
globalThis.document={createElement:t=>new FakeEl(t),
  createTextNode:t=>({nodeType:3,textContent:String(t)})};
const {el}=await import('../js/ui.js');
test('el applies type/value/checked/disabled/aria/accept/href attributes',()=>{
  const input=el('input',{type:'checkbox',checked:true,disabled:true,
    'aria-label':'Pick','data-x':'1',dataset:{studio:'video'}});
  assert.equal(input.attrs.type,'checkbox');
  assert.equal(input.checked,true);
  assert.equal(input.attrs.disabled,'');
  assert.equal(input.attrs['aria-label'],'Pick');
  assert.equal(input.dataset.studio,'video');
  const file=el('input',{type:'file',accept:'audio/*',value:''});
  assert.equal(file.attrs.type,'file'); assert.equal(file.attrs.accept,'audio/*');
  const a=el('a',{href:'#/tools',class:'btn'},'Tools');
  assert.equal(a.attrs.href,'#/tools'); assert.equal(a.className,'btn');
  const opt=el('option',{value:'48000'},'48 kHz');
  assert.equal(opt.attrs.value,'48000');
  const bad=el('a',{href:'javascript:alert(1)'},'x');
  assert.equal(bad.attrs.href,'#');
});
