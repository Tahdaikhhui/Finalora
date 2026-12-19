// Round 67 worker D: unified playground — session file hand-off.
// One in-memory File per studio (audio/video), shared across that
// studio's tools: auto-loaded on tool mount, updated only after a
// picked file validates AND decodes/loads, removable from the
// loaded-file banner, isolated between studios, lost on reload
// (module state only — no OPFS/storage/upload anywhere in the path).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SESSION_STUDIOS,createSessionFileStore,sessionFiles,
  checkSessionFile,sessionAcceptMatches,isSameSessionFile,
  isSessionFileLike,sessionBanner,watchToolMount}
  from '../js/lib/session-file.js';
import {AUDIO_MESSAGES_EN} from '../js/lib/i18n-audio.js';
import {VIDEO_MESSAGES_EN} from '../js/lib/i18n-video.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const file=(name,size,type='audio/mpeg',lastModified=1)=>
  ({name,size,type,lastModified});

test('round67 playground: store keeps one file per studio, isolated',()=>{
  assert.deepEqual([...SESSION_STUDIOS],['audio','video','image','caption','document','delivery']); // Round 68: all six studios
  const store=createSessionFileStore();
  const song=file('ep.mp3',1000),clip=file('clip.mp4',2000,'video/mp4');
  const a=store.set('audio',song);
  assert.equal(a.file,song);assert.equal(a.name,'ep.mp3');
  assert.equal(store.get('audio'),a);
  assert.equal(store.get('video'),null,'audio file never leaks to video');
  store.set('video',clip);
  assert.equal(store.get('video').file,clip);
  assert.equal(store.get('audio').file,song,'video set leaves audio alone');
  // Replace within a studio; the other studio is untouched.
  const song2=file('ep2.mp3',3000);
  store.set('audio',song2);
  assert.equal(store.get('audio').file,song2);
  assert.equal(store.get('video').file,clip);
  // Clear one studio only.
  assert.equal(store.clear('audio').file,song2);
  assert.equal(store.get('audio'),null);
  assert.equal(store.get('video').file,clip,'clear is studio-scoped');
  assert.equal(store.clear('audio'),null,'double clear is a no-op');
  store.clear('video');
  assert.equal(store.get('video'),null);
  // Unknown studios and non-files are refused, nothing stored.
  assert.equal(store.set('passport',song),null); // Round 68: image is a studio now
  assert.equal(store.set('audio',null),null);
  assert.equal(store.set('audio',{name:'x'}),null);
  assert.equal(store.set('audio',file('',10)),null);
  assert.equal(store.set('audio',file('x.mp3',-1)),null);
  assert.equal(store.get('passport'),null);
  assert.equal(isSessionFileLike(song),true);
  assert.equal(isSessionFileLike({name:'x',size:NaN}),false);
  // The app singleton starts empty in a fresh module graph (reload
  // semantics: nothing persisted anywhere to restore from).
  assert.equal(sessionFiles.get('audio'),null);
  assert.equal(sessionFiles.get('video'),null);
});

test('round67 playground: per-tool cap gate refuses without evicting',()=>{
  const store=createSessionFileStore();
  const big=file('big.wav',101*1024*1024,'audio/wav');
  const entry=store.set('audio',big);
  // Over a 100 MB tool cap: honest refusal, session entry survives
  // for tools that accept it.
  assert.deepEqual(checkSessionFile(entry,{limitMB:100}),
    {ok:false,reason:'too-large',limitMB:100,size:big.size});
  assert.equal(store.get('audio'),entry,'refusal never evicts');
  assert.equal(checkSessionFile(entry,{limitMB:200}).ok,true);
  // Boundary: exactly at the cap is accepted (validateFiles parity).
  const exact=file('exact.mp3',100*1024*1024);
  assert.equal(checkSessionFile(exact,{limitMB:100}).ok,true);
  assert.equal(checkSessionFile(file('e.mp3',0),{limitMB:100}).reason,
    'empty');
  assert.equal(checkSessionFile(null,{limitMB:100}).reason,'missing');
  assert.equal(checkSessionFile(undefined,{}).reason,'missing');
  // Accept matching (only when a caller asks for it).
  assert.equal(sessionAcceptMatches(file('a.mp3',1),'audio/*'),true);
  assert.equal(sessionAcceptMatches(file('a.mp4',1,'video/mp4'),
    'audio/*'),false);
  assert.equal(sessionAcceptMatches(file('a.MP3',1,''),'.mp3'),true);
  assert.equal(sessionAcceptMatches(file('a.mp3',1,''),'audio/*'),false,
    'unknown type does not match a MIME pattern');
  assert.equal(checkSessionFile(file('a.mp4',1,'video/mp4'),
    {limitMB:100,accept:'audio/*'}).reason,'type-mismatch');
  // Same-file detection: identity, then pick metadata.
  const f=file('a.mp3',10,'audio/mpeg',42);
  assert.equal(isSameSessionFile(f,f),true);
  assert.equal(isSameSessionFile(f,file('a.mp3',10,'audio/mpeg',42)),true);
  assert.equal(isSameSessionFile(f,file('a.mp3',11,'audio/mpeg',42)),false);
  assert.equal(isSameSessionFile(f,null),false);
});

test('round67 playground: banner states, buttons, isolation note',()=>{
  const el=(tag,attrs={},...children)=>({tag,attrs,children});
  // Resolved copy as audio.js/video.js pass it (literal t() there).
  const copy={
    loaded:(name,size)=>`audio.session.loaded:${name}:${size} B`,
    available:(name,size)=>`audio.session.available:${name}:${size} B`,
    blocked:(name,size,limit)=>
      `audio.session.blockedTooLarge:${name}:${size} B:${limit}`,
    otherStudio:(name,size)=>`audio.session.otherStudio:${name}:${size} B`,
    privacy:'audio.session.privacy',use:'audio.session.use',
    switch:'audio.session.switch',remove:'audio.session.remove'};
  const entry={name:'ep.mp3',size:1234,file:file('ep.mp3',1234)};
  const other={name:'clip.mp4',size:99,file:file('clip.mp4',99,'video/mp4')};
  const calls=[];
  const mk=over=>sessionBanner({el,copy,
    entry,otherEntry:other,state:'current',limitLabel:'100 MB',
    onUse:()=>calls.push('use'),onSwitch:()=>calls.push('switch'),
    onRemove:()=>calls.push('remove'),...over});
  const text=node=>JSON.stringify(node);
  const buttons=node=>{
    const found=[];
    const walk=n=>{if(!n||typeof n!=='object')return;
      if(Array.isArray(n)){n.forEach(walk);return;}
      if(n.tag==='button')found.push(n);
      (n.children||[]).forEach(walk);};
    walk(node);return found;
  };
  // Current: loaded line + privacy + Switch/Remove (no Use).
  let b=mk({});
  assert.match(text(b),/audio\.session\.loaded/);
  assert.match(text(b),/ep\.mp3/);assert.match(text(b),/1234 B/);
  assert.match(text(b),/audio\.session\.privacy/);
  assert.deepEqual(buttons(b).map(x=>x.children[0]),
    ['audio.session.switch','audio.session.remove']);
  buttons(b)[0].attrs.onclick();buttons(b)[1].attrs.onclick();
  assert.deepEqual(calls,['switch','remove']);
  // Available: Use appears; disabled (and inert) while loading.
  b=mk({state:'available'});
  assert.match(text(b),/audio\.session\.available/);
  assert.deepEqual(buttons(b).map(x=>x.children[0]),
    ['audio.session.use','audio.session.switch','audio.session.remove']);
  b=mk({state:'available',loading:true});
  assert.equal(buttons(b)[0].attrs.disabled,true);
  const before=calls.length;buttons(b)[0].attrs.onclick();
  assert.equal(calls.length,before,'loading Use is inert');
  // Blocked: honest cap line with the limit, warn styling, no Use.
  b=mk({state:'blocked'});
  assert.match(text(b),/audio\.session\.blockedTooLarge/);
  assert.match(text(b),/100 MB/);
  assert.match(b.attrs.class,/warn/);
  assert.deepEqual(buttons(b).map(x=>x.children[0]),
    ['audio.session.switch','audio.session.remove']);
  // No entry here, other studio loaded: isolation note only.
  b=mk({entry:null});
  assert.match(text(b),/audio\.session\.otherStudio/);
  assert.match(text(b),/clip\.mp4/);
  assert.equal(buttons(b).length,0);
  // Nothing anywhere: no banner clutter.
  assert.equal(mk({entry:null,otherEntry:null}),null);
});

test('round67 playground: mount watch fires connected, not detached',()=>{
  let connected=0;
  const cancel=watchToolMount({isConnected:true},
    {onConnected:()=>connected++});
  assert.equal(connected,1,'already-connected root fires immediately');
  cancel();
  connected=0;
  const cancel2=watchToolMount({isConnected:false},
    {onConnected:()=>connected++,timeoutMs:5});
  assert.equal(connected,0,'detached root does not auto-load');
  cancel2();
});

test('round67 playground: catalogues carry the 10 session keys each',()=>{
  const suffixes=['loaded','available','blockedTooLarge','privacy',
    'use','switch','remove','removed','loading','otherStudio'];
  for(const [cat,prefix] of [[AUDIO_MESSAGES_EN,'audio.session'],
      [VIDEO_MESSAGES_EN,'video.session']]){
    for(const suffix of suffixes){
      const v=cat[`${prefix}.${suffix}`];
      assert.equal(typeof v,'string',`${prefix}.${suffix} exists`);
      assert.ok(v.length>0);
    }
    // Placeholders the wrappers/banner actually pass.
    assert.match(cat[`${prefix}.loaded`],/\{name\}.*\{size\}/);
    assert.match(cat[`${prefix}.available`],/\{name\}.*\{size\}/);
    assert.match(cat[`${prefix}.blockedTooLarge`],
      /\{name\}.*\{size\}.*\{limit\}/);
    assert.match(cat[`${prefix}.removed`],/\{name\}/);
    assert.match(cat[`${prefix}.loading`],/\{name\}/);
    assert.match(cat[`${prefix}.otherStudio`],/\{name\}.*\{size\}/);
    // Honest privacy: memory-only, never uploaded/saved, lost on
    // reload, studios separate. No persistence promise anywhere.
    const privacy=cat[`${prefix}.privacy`];
    assert.match(privacy,/only in this tab’s memory/);
    assert.match(privacy,/never uploaded, never saved to disk/);
    assert.match(privacy,/lost when you reload or close the tab/);
    assert.match(privacy,/separate session file/);
    assert.match(cat[`${prefix}.blockedTooLarge`],
      /stays available to other/);
  }
});

test('round67 playground: wrappers auto-load, store after decode, remove',()=>{
  const audio=read('js/tools/audio.js'),video=read('js/tools/video.js');
  const session=read('js/lib/session-file.js');
  for(const [src,studio,prefix] of [[audio,'audio','audio.session'],
      [video,'video','video.session']]){
    assert.match(src,/from '\.\.\/lib\/session-file\.js'/);
    assert.match(src,new RegExp(
      `sessionFiles\\.get\\('${studio}'\\)`));
    assert.match(src,new RegExp(
      `sessionFiles\\.set\\('${studio}',file\\)`));
    assert.match(src,new RegExp(
      `sessionFiles\\.clear\\('${studio}'\\)`));
    assert.match(src,/watchToolMount\(root,\{/);
    assert.match(src,/onConnected:\(\)=>\{/);
    assert.match(src,/void loadFile\(entry\.file,true\)/,
      'session file auto-loads on mount');
    assert.match(src,/checkSessionFile\(file,\{limitMB:tool\.limitMB\}\)/,
      'per-tool cap checked before auto-load');
    assert.match(src,/blocked=true;/);
    assert.match(src,new RegExp(
      `t\\('${prefix.replace('.','\\.')}\\.blockedTooLarge'`));
    assert.match(src,/onSwitch:\(\)=>picker\.click\(\)/);
    assert.match(src,/onRemove:removeSession/);
    assert.match(src,new RegExp(
      `otherEntry:sessionFiles\\.others\\('${studio}'\\)\\[0\\]`), // Round 68
      'other-studio entry is note-only');
    // No accept passed to the session gate: auto-load must not be
    // stricter than a manual pick (wrappers validate size, then decode).
    assert.doesNotMatch(src,/checkSessionFile\([^)]*accept/);
  }
  // Session is stored only after successful decode/load, so a failed
  // switch cannot poison the session for other tools.
  assert.ok(audio.indexOf('const audio=await decode(file);')
    <audio.indexOf("sessionFiles.set('audio',file)"),
    'audio: decode before session store');
  assert.ok(video.indexOf('const {video,url}=await loadVideo(file);')
    <video.indexOf("sessionFiles.set('video',file)"),
    'video: load before session store');
  // Remove cancels in-flight loads (cannot re-store the removed file)
  // and unloads the tool only when it shows the removed file.
  for(const src of [audio,video]){
    assert.match(src,/generation\+\+;loading=false;/);
    assert.match(src,
      /if\(currentFile&&isSameSessionFile\(removed\.file,currentFile\)\)/);
  }
  // Teardown disposes this tool's object URLs, never the session File.
  assert.match(audio,/onTeardown:\(\)=>\{generation\+\+;loading=false;\s+disposePlayer\(\);disposePreviews\(\);\}/);
  assert.match(video,/onTeardown:\(\)=>\{generation\+\+;loading=false;dispose\(\);\}/);
  assert.doesNotMatch(audio,/onTeardown:[^}]*sessionFiles\.clear/);
  assert.doesNotMatch(video,/onTeardown:[^}]*sessionFiles\.clear/);
  // V11 (custom tool): same banner + auto-fill + store on pick.
  assert.match(video,/V11 is the one Video Studio tool not on videoTool/);
  assert.equal((video.match(/watchToolMount\(/g)||[]).length,2,
    'videoTool wrapper + V11 both watch mount');
  assert.match(video,/currentFile=file;dur\.value=Math\.round\(video\.duration\)/);
  // Privacy by construction: the session module persists nothing,
  // uploads nothing, and creates no object URLs of its own.
  for(const banned of ['localStorage','sessionStorage','indexedDB',
      'getDirectory','createObjectURL','fetch(','XMLHttpRequest',
      'sendBeacon'])
    assert.ok(!session.includes(banned),
      `session-file.js must not use ${banned}`);
  // All twelve audio tools ride audioTool; V01-V10+V12 ride videoTool.
  assert.equal((audio.match(/audioTool\(r,tool/g)||[]).length,12);
  assert.equal((video.match(/videoTool\(r,tool/g)||[]).length,11);
});
