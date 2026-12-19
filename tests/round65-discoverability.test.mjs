// Round 65 child A: feature discoverability. A01/V01 privacy
// metadata-removal panels (+ rights disclaimer) and the A07 mode
// selector must be visible before a file is chosen, with controls
// disabled, then be replaced (not duplicated) by the live panels
// build() renders after a successful load, and restored on Reset.
// Static/source assertions in the round64 style; the DOM behaviour
// itself is covered by the parent's live QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {AUDIO_MESSAGES_EN} from '../js/lib/i18n-audio.js';
import {VIDEO_MESSAGES_EN} from '../js/lib/i18n-video.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const audio=read('js/tools/audio.js'),video=read('js/tools/video.js');
// Source slice from a marker to the next marker (fails loudly if the
// anchor moved, instead of silently asserting on the wrong code).
const slice=(src,from,to)=>{
  const a=src.indexOf(from);assert.ok(a>=0,`missing anchor: ${from}`);
  const b=to?src.indexOf(to,a+from.length):src.length;
  assert.ok(b>a,`missing end anchor: ${to}`);
  return src.slice(a,b);
};

test('round65 scaffold: intro renders pre-file, hides on load, Reset restores',()=>{
  for(const [src,scaffold,decode,build] of [
    [audio,'function audioTool(root,tool,build,intro)',
      'const audio=await decode(file);','await build({file,audio'],
    [video,'function videoTool(root,tool,build,intro)',
      'const {video,url}=await loadVideo(file);',
      'await build({file,video']]){
    assert.ok(src.includes(scaffold),'optional intro builder param');
    const body=slice(src,scaffold,'\n}\n');
    // Shown on mount, before the picker/out append completes the page.
    assert.match(body,/const showIntro=\(\)=>introBox\.replaceChildren/);
    assert.ok(body.indexOf('showIntro();')<body.indexOf('root.append('),
      'intro is built before mount, not inside build()');
    assert.match(body,/st\.box,introBox,out/,
      'intro slot sits between status and output, visible initially');
    // Hidden only after a successful load, before build() renders the
    // live panel — so intro and live panel never coexist (no dupes),
    // and a failed decode leaves the intro in place.
    const hideAt=body.indexOf('hideIntro();');
    assert.ok(hideAt>body.indexOf(decode),'hide after successful load');
    assert.ok(hideAt<body.indexOf(build),'hide before live build()');
    assert.equal(body.split('hideIntro();').length-1,1,
      'exactly one hide site');
    // Reset restores a fresh intro (fresh nodes: no stale state/ids).
    // Round 67: the reset sequence lives in unloadTool() (shared by
    // Reset and session-remove); Reset still calls it + st.clear().
    assert.match(body,/out\.replaceChildren\(\);showIntro\(\);/,
      'unload restores the intro');
    assert.match(body,/onclick:\(\)=>\{unloadTool\(\);renderBanner\(\);st\.clear\(\);\}/,
      'Reset unloads, re-renders the session banner, clears status');
  }
});

test('round65 A01/V01: privacy panel + disclaimer visible, button disabled',()=>{
  for(const [src,prefix,catalogue] of [
    [audio,'audio.clean',AUDIO_MESSAGES_EN],
    [video,'video.clean',VIDEO_MESSAGES_EN]]){
    const intro=slice(src,'function privacyCleanIntro()','\n}\n');
    for(const key of ['heading','rights','chooseFirst','check'])
      assert.ok(intro.includes(`t('${prefix}.${key}')`),
        `${prefix}.${key} in intro`);
    assert.match(intro,/el\('h3',\{\}/,'heading rendered pre-file');
    assert.match(intro,/'btn primary',disabled:true/,
      'check/download button present but disabled until a file loads');
    assert.doesNotMatch(intro,/onclick/,
      'no fake functionality behind the disabled button');
    assert.doesNotMatch(intro,/\bid\s*[:=]/,
      'intro carries no static ids to duplicate');
    // The live panel keeps the same heading/rights copy, so hiding
    // the intro and rendering build() is a replacement, not a dupe.
    const live=slice(src,'function privacyCleanPanel(','\n}\n');
    assert.ok(live.includes(`t('${prefix}.heading')`));
    assert.ok(live.includes(`t('${prefix}.rights')`));
    // Honest rights disclaimer + choose-first hint are catalogued.
    assert.match(catalogue[`${prefix}.rights`],
      /does not remove copyright ownership, watermarks or content ID/);
    assert.match(catalogue[`${prefix}.rights`],
      /must not be used to strip rights information from other people/);
    assert.match(catalogue[`${prefix}.chooseFirst`],
      /Choose an? (audio|video) file above first/);
    assert.match(catalogue[`${prefix}.chooseFirst`],
      /cleaned-copy download become available/);
  }
  // Wired as the intro for exactly A01 / V01.
  assert.match(slice(audio,'\nA01:','\nA02:'),/\},privacyCleanIntro\),/);
  assert.match(slice(video,'\nV01:','\nV02:'),/\},privacyCleanIntro\),/);
});

test('round65 A07: all three modes visible pre-file, selector disabled',()=>{
  const options=slice(audio,'const a07ModeOptions=',';\n');
  for(const [value,key] of [['normalize','modeNormalize'],
      ['voice','modeVoice'],['noise','modeNoise']])
    assert.ok(options.includes(`['${value}',t('audio.a07.${key}')]`),
      `${value} mode offered`);
  assert.equal((options.match(/\['/g)||[]).length,3,
    'exactly the three modes, no extras');
  const intro=slice(audio,'function a07ModeIntro()','\n}\n');
  assert.match(intro,/selectInput\(a07ModeOptions\(\),'normalize'\)/);
  assert.match(intro,/mode\.disabled=true/,
    'selector disabled until a file is chosen');
  for(const key of ['modeField','chooseFirst','hint','enhanceLimits'])
    assert.ok(intro.includes(`t('audio.a07.${key}')`),
      `audio.a07.${key} in intro`);
  assert.doesNotMatch(intro,/onclick/,'no fake pre-file action');
  assert.doesNotMatch(intro,/\bid\s*[:=]/,
    'field() generates the label id; no static ids to duplicate');
  // Live A07 uses the same shared options and stays enabled, and the
  // intro is wired for exactly A07.
  const a07=slice(audio,'\nA07:','\nA08:');
  assert.match(a07,/const mode=selectInput\(a07ModeOptions\(\),'normalize'\)/);
  assert.doesNotMatch(a07,/mode\.disabled=true/,
    'live selector is not disabled');
  assert.match(a07,/\},a07ModeIntro\),/);
  assert.match(AUDIO_MESSAGES_EN['audio.a07.chooseFirst'],
    /Choose an audio file above first/);
  assert.match(AUDIO_MESSAGES_EN['audio.a07.enhanceLimits'],
    /not studio AI isolation/,'limits hint shown pre-file');
  assert.equal(AUDIO_MESSAGES_EN['audio.a07.modeNormalize'],
    'Peak normalize');
  assert.match(AUDIO_MESSAGES_EN['audio.a07.modeVoice'],/^Voice enhance/);
  assert.match(AUDIO_MESSAGES_EN['audio.a07.modeNoise'],
    /noise reduction only$/);
});
