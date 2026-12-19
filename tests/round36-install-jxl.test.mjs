// Round 36 worker A: Web Install API + JPEG XL decode verification.
//
// Install: guarded feature detection only — navigator.install()
// (Web Install API, Chrome 158 class) first, then a deferred
// beforeinstallprompt captured early by a minimal app.js hook into
// window.__finaloraInstallPrompt (the event fires once, usually
// before Settings is opened), then manual instructions (iOS Safari
// Share -> Add to Home Screen, generic browser menu) with NO button.
// Already-installed (display-mode standalone / navigator.standalone)
// wins over every route. The adapter module (js/lib/install.js) is
// dynamically imported from Settings only, so it stays off the
// homepage graph; dismissal, AbortError, NotAllowedError-class
// errors and appinstalled all surface honestly in an aria-live
// status. Real-browser install behaviour is UNVERIFIED (no browser
// in this environment); logic is tested with fake window/navigator.
//
// JPEG XL: decode-only verification in Image Studio. Pure helpers in
// lib/image-math.js (isJxlFile claim, sniffJxlSignature bytes,
// jxlVerdict) combine name/type claim + real signature + actual
// decode result, so a renamed PNG named .jxl is a signature
// mismatch, never a claimed JPEG XL decode, and a real JPEG XL
// renamed .png still gets the honest unsupported message on decode
// failure (Chrome 155+/Firefox 158+/Safari 17+ stills per
// docs/RESEARCH-NEXT-PHASE.md). No JPEG XL export exists or is
// implied; output formats are unchanged. Real-browser JXL decode is
// UNVERIFIED here.
//
// Catalogue: shell 503 -> 517 (+14 settings.install*), image
// 370 -> 377 (+7). Coordinator pins to update (not owned here):
// round7-design-i18n / round25-i18n / round26-i18n shell counts and
// bn inventory (total 3429 -> 3450, placeholder keys +4: installError
// {error} and three image {name} keys), round17-organize pages.js
// gz pin (5481 -> 5591; homepage budget/margin still hold),
// round21-i18n hard-coded-string allowlist (+ 'status ok',
// 'status warn' CSS classes and the two I08 JPEG XL finding lines,
// both documented exclusion categories).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {dirname,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {INSTALL_STATES,isIosSafari,detectInstallState,readInstallEnv,
  createInstallController} from '../js/lib/install.js';
import {isJxlFile,sniffJxlSignature,jxlVerdict}
  from '../js/lib/image-math.js';
import {MESSAGES,t} from '../js/lib/i18n.js';
import {IMAGE_MESSAGES_EN} from '../js/lib/i18n-image.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const gz=p=>gzipSync(readFileSync(resolve(root,p)),{level:9}).length;
function staticGraph(entry){
  const seen=new Set(),queue=[resolve(root,entry)];
  while(queue.length){
    const f=queue.pop();if(seen.has(f))continue;seen.add(f);
    for(const m of readFileSync(f,'utf8').matchAll(
      /^\s*(?:import|export)\s+(?:[^'"]*?\sfrom\s*)?'([^']+)'/gm))
      if(m[1].startsWith('.'))queue.push(resolve(dirname(f),m[1]));
  }
  return [...seen].map(f=>relative(root,f)).sort();
}
const sumGz=files=>files.reduce((a,f)=>a+gz(f),0);

// Fake window: listener registry + matchMedia + prompt slot.
function fakeWin({standalone=false}={}){
  const listeners=new Map();
  return {
    __finaloraInstallPrompt:null,
    matchMedia:q=>({matches:standalone
      &&q==='(display-mode: standalone)'}),
    addEventListener:(type,fn)=>{
      if(!listeners.has(type))listeners.set(type,new Set());
      listeners.get(type).add(fn);},
    removeEventListener:(type,fn)=>listeners.get(type)?.delete(fn),
    dispatch:(type,event={})=>{
      for(const fn of [...(listeners.get(type)||[])])fn(event);},
    listenerCount:type=>listeners.get(type)?.size||0,
  };
}
const deferredEvent=(outcome,{promptError=null}={})=>{
  const ev={prevented:false,promptCalls:0,
    preventDefault(){ev.prevented=true;},
    async prompt(){ev.promptCalls++;
      if(promptError)throw promptError;},
    userChoice:Promise.resolve({outcome})};
  return ev;
};
const namedError=name=>Object.assign(new Error(name),{name});

test('round36 install: state decision priority, canPrompt honesty',()=>{
  assert.deepEqual([...INSTALL_STATES],['installed','install-api',
    'deferred-prompt','manual-ios','manual-generic']);
  // Installed wins over every route, even with API + prompt present.
  assert.deepEqual(detectInstallState({standalone:true,
    hasInstallApi:true,hasDeferredPrompt:true,iosSafari:true}),
    {state:'installed',canPrompt:false});
  assert.deepEqual(detectInstallState({hasInstallApi:true,
    hasDeferredPrompt:true}),{state:'install-api',canPrompt:true});
  assert.deepEqual(detectInstallState({hasDeferredPrompt:true,
    iosSafari:true}),{state:'deferred-prompt',canPrompt:true});
  assert.deepEqual(detectInstallState({iosSafari:true}),
    {state:'manual-ios',canPrompt:false});
  assert.deepEqual(detectInstallState({}),
    {state:'manual-generic',canPrompt:false});
  assert.deepEqual(detectInstallState(),
    {state:'manual-generic',canPrompt:false});
});

test('round36 install: iOS Safari detection incl. hostile UAs',()=>{
  const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) '
    +'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 '
    +'Mobile/15E148 Safari/604.1';
  assert.equal(isIosSafari({userAgent:iphone,platform:'iPhone',
    maxTouchPoints:5}),true);
  // Chrome/Firefox on iOS are not Safari: generic instructions.
  assert.equal(isIosSafari({userAgent:iphone.replace('Version/17.0',
    'CriOS/120.0'),platform:'iPhone',maxTouchPoints:5}),false);
  assert.equal(isIosSafari({userAgent:iphone.replace('Version/17.0',
    'FxiOS/120.0'),platform:'iPhone',maxTouchPoints:5}),false);
  // iPadOS desktop-mode Safari: Macintosh UA + MacIntel + touch.
  const ipadDesktop='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
    +'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 '
    +'Safari/605.1.15';
  assert.equal(isIosSafari({userAgent:ipadDesktop,
    platform:'MacIntel',maxTouchPoints:5}),true);
  // A real Mac (no multi-touch) is not iOS.
  assert.equal(isIosSafari({userAgent:ipadDesktop,
    platform:'MacIntel',maxTouchPoints:0}),false);
  assert.equal(isIosSafari({userAgent:'Mozilla/5.0 (Linux; Android 14) '
    +'AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36',
    platform:'Linux armv8l',maxTouchPoints:5}),false);
  assert.equal(isIosSafari({}),false);
  assert.equal(isIosSafari({userAgent:null,platform:undefined}),
    false);
});

test('round36 install: env reading is guarded',()=>{
  const win=fakeWin({standalone:true});
  assert.equal(readInstallEnv(win,{}).standalone,true);
  assert.equal(readInstallEnv(fakeWin(),{standalone:true}).standalone,
    true,'iOS navigator.standalone');
  assert.equal(readInstallEnv(fakeWin(),{standalone:false}).standalone,
    false);
  const win2=fakeWin();
  win2.__finaloraInstallPrompt=deferredEvent('accepted');
  const env=readInstallEnv(win2,{install:async()=>{}});
  assert.equal(env.hasInstallApi,true);
  assert.equal(env.hasDeferredPrompt,true);
  // Non-function install / prompt-less slot do not count.
  const win3=fakeWin();win3.__finaloraInstallPrompt={};
  const env3=readInstallEnv(win3,{install:'yes'});
  assert.equal(env3.hasInstallApi,false);
  assert.equal(env3.hasDeferredPrompt,false);
  // Throwing matchMedia / getters degrade, never throw.
  const hostile={matchMedia(){throw new Error('nope');}};
  const nav={};Object.defineProperty(nav,'install',
    {get(){throw new Error('nope');}});
  assert.deepEqual(readInstallEnv(hostile,nav),
    {standalone:false,hasInstallApi:false,hasDeferredPrompt:false,
     iosSafari:false});
  assert.deepEqual(readInstallEnv(undefined,undefined),
    {standalone:false,hasInstallApi:false,hasDeferredPrompt:false,
     iosSafari:false});
});

test('round36 install: deferred prompt accepted/dismissed/error',async()=>{
  // Accepted: prompt called once, slot cleared, button suppressed
  // while the browser finishes (no replay of a spent event).
  const win=fakeWin(),events=[];
  const ev=deferredEvent('accepted');
  win.__finaloraInstallPrompt=ev;
  const c=createInstallController({win,nav:{},
    onChange:s=>events.push(s)});
  assert.deepEqual(c.state(),{state:'deferred-prompt',
    canPrompt:true});
  const res=await c.install();
  assert.equal(res.outcome,'accepted');
  assert.equal(ev.promptCalls,1);
  assert.equal(win.__finaloraInstallPrompt,null,'slot cleared');
  assert.equal(c.state().canPrompt,false,'no second offer');
  assert.equal(events.at(-1).status,'accepted');
  // A second install() call cannot replay anything.
  assert.equal((await c.install()).outcome,'unavailable');
  assert.equal(ev.promptCalls,1);
  c.dispose();

  // Dismissed: honest status, falls back to manual instructions.
  const win2=fakeWin(),events2=[];
  win2.__finaloraInstallPrompt=deferredEvent('dismissed');
  const c2=createInstallController({win:win2,nav:{},
    onChange:s=>events2.push(s)});
  assert.equal((await c2.install()).outcome,'dismissed');
  assert.equal(events2.at(-1).status,'dismissed');
  assert.deepEqual(c2.state(),{state:'manual-generic',
    canPrompt:false});
  c2.dispose();

  // prompt() rejects (NotAllowedError class): error outcome + name.
  const win3=fakeWin(),events3=[];
  win3.__finaloraInstallPrompt=deferredEvent('accepted',
    {promptError:namedError('NotAllowedError')});
  const c3=createInstallController({win:win3,nav:{},
    onChange:s=>events3.push(s)});
  const res3=await c3.install();
  assert.equal(res3.outcome,'error');
  assert.equal(res3.errorName,'NotAllowedError');
  assert.equal(events3.at(-1).status,'error');
  assert.equal(events3.at(-1).errorName,'NotAllowedError');
  c3.dispose();
});

test('round36 install: navigator.install API route + errors',async()=>{
  let calls=0;
  const win=fakeWin(),events=[];
  const c=createInstallController({win,
    nav:{install:async()=>{calls++;}},
    onChange:s=>events.push(s)});
  assert.deepEqual(c.state(),{state:'install-api',canPrompt:true});
  assert.equal((await c.install()).outcome,'accepted');
  assert.equal(calls,1);
  assert.equal(c.state().canPrompt,false,
    'accepted: button suppressed until appinstalled');
  assert.equal(events.at(-1).status,'accepted');
  c.dispose();

  // AbortError = user dismissal, not a failure; retry stays possible.
  const c2=createInstallController({win:fakeWin(),
    nav:{install:async()=>{throw namedError('AbortError');}}});
  assert.equal((await c2.install()).outcome,'dismissed');
  assert.equal(c2.state().canPrompt,true);
  c2.dispose();

  // NotAllowedError surfaces with its name; nothing claimed installed.
  const events3=[];
  const c3=createInstallController({win:fakeWin(),
    nav:{install:async()=>{throw namedError('NotAllowedError');}},
    onChange:s=>events3.push(s)});
  const res3=await c3.install();
  assert.equal(res3.outcome,'error');
  assert.equal(res3.errorName,'NotAllowedError');
  assert.notEqual(c3.state().state,'installed');
  c3.dispose();
});

test('round36 install: manual/installed never prompt; events; busy',
  async()=>{
    // Manual iOS: install() is unavailable and calls nothing.
    const c=createInstallController({win:fakeWin(),nav:{
      userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac '
        +'OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1',
      platform:'iPhone',maxTouchPoints:5}});
    assert.deepEqual(c.state(),{state:'manual-ios',canPrompt:false});
    assert.equal((await c.install()).outcome,'unavailable');
    c.dispose();

    // Already installed: unavailable even with the API present.
    let calls=0;
    const c2=createInstallController({win:fakeWin({standalone:true}),
      nav:{install:async()=>{calls++;}}});
    assert.deepEqual(c2.state(),{state:'installed',canPrompt:false});
    assert.equal((await c2.install()).outcome,'unavailable');
    assert.equal(calls,0);
    c2.dispose();

    // Late beforeinstallprompt (Settings already open) is captured
    // and deferred; appinstalled flips to installed and clears slot.
    const win=fakeWin(),events=[];
    const c3=createInstallController({win,nav:{},
      onChange:s=>events.push(s)});
    assert.equal(c3.state().state,'manual-generic');
    const ev=deferredEvent('accepted');
    win.dispatch('beforeinstallprompt',ev);
    assert.equal(ev.prevented,true);
    assert.equal(c3.state().state,'deferred-prompt');
    win.dispatch('appinstalled');
    assert.deepEqual(c3.state(),{state:'installed',canPrompt:false});
    assert.equal(win.__finaloraInstallPrompt,null);
    assert.equal(events.at(-1).status,'installed-now');
    c3.dispose();
    assert.equal(win.listenerCount('beforeinstallprompt'),0);
    assert.equal(win.listenerCount('appinstalled'),0);

    // Busy: a second concurrent install() does not double-prompt.
    let release;const gate=new Promise(r=>{release=r;});
    let apiCalls=0;
    const c4=createInstallController({win:fakeWin(),
      nav:{install:async()=>{apiCalls++;await gate;}}});
    const first=c4.install();
    assert.equal((await c4.install()).outcome,'busy');
    release();
    assert.equal((await first).outcome,'accepted');
    assert.equal(apiCalls,1);
    c4.dispose();
  });

test('round36 jxl: claim check by type/extension, hostile names',()=>{
  assert.equal(isJxlFile({name:'photo.jxl',type:''}),true);
  assert.equal(isJxlFile({name:'PHOTO.JXL',type:''}),true);
  assert.equal(isJxlFile({name:'photo',type:'image/jxl'}),true);
  assert.equal(isJxlFile({name:'photo',type:'IMAGE/JXL; x=1'}),true);
  assert.equal(isJxlFile({name:'photo.jxl ',type:''}),true);
  assert.equal(isJxlFile({name:'photo.jxl.png',type:'image/png'}),
    false,'double extension is not a claim');
  assert.equal(isJxlFile({name:'photo.png',type:'image/png'}),false);
  assert.equal(isJxlFile({name:'.jxl',type:''}),true);
  assert.equal(isJxlFile(null),false);
  assert.equal(isJxlFile(undefined),false);
  assert.equal(isJxlFile('photo.jxl'),false,'not a file object');
  assert.equal(isJxlFile({}),false);
});

test('round36 jxl: signature sniffing incl. truncated/hostile bytes',
  ()=>{
    const container=[0x00,0x00,0x00,0x0C,0x4A,0x58,0x4C,0x20,
      0x0D,0x0A,0x87,0x0A];
    assert.equal(sniffJxlSignature(new Uint8Array(container)),
      'container');
    assert.equal(sniffJxlSignature(
      new Uint8Array([...container,0x00,0x00,0x00,0x14])),
      'container','trailing boxes fine');
    assert.equal(sniffJxlSignature(new Uint8Array([0xFF,0x0A,0x00])),
      'codestream');
    // Truncated container prefix proves nothing.
    assert.equal(sniffJxlSignature(
      new Uint8Array(container.slice(0,11))),null);
    assert.equal(sniffJxlSignature(
      new Uint8Array(container.slice(0,4))),null);
    // One flipped byte breaks the container signature.
    const flipped=[...container];flipped[4]=0x4B;
    assert.equal(sniffJxlSignature(new Uint8Array(flipped)),null);
    assert.equal(sniffJxlSignature(new Uint8Array([0xFF])),null,
      'lone FF is not a codestream');
    assert.equal(sniffJxlSignature(new Uint8Array([0xFF,0xD8,0xFF])),
      null,'JPEG SOI is not JPEG XL');
    assert.equal(sniffJxlSignature(
      new Uint8Array([0x89,0x50,0x4E,0x47])),null,'PNG signature');
    assert.equal(sniffJxlSignature(new Uint8Array([])),null);
    assert.equal(sniffJxlSignature(null),null);
    assert.equal(sniffJxlSignature(undefined),null);
    assert.equal(sniffJxlSignature('FF0A'),null,
      'string bytes are not bytes');
  });

test('round36 jxl: verdict combines claim + signature + decode',()=>{
  const jxl={name:'a.jxl',type:'image/jxl'};
  const png={name:'a.png',type:'image/png'};
  assert.equal(jxlVerdict({file:jxl,signature:'container',
    decoded:true}).status,'decoded');
  assert.equal(jxlVerdict({file:jxl,signature:'codestream',
    decoded:false}).status,'unsupported');
  // Renamed real JPEG XL: signature wins over the .png name.
  assert.equal(jxlVerdict({file:png,signature:'container',
    decoded:false}).status,'unsupported');
  assert.equal(jxlVerdict({file:png,signature:'codestream',
    decoded:true}).status,'decoded');
  // Renamed PNG claiming .jxl: mismatch whether or not it decoded;
  // never reported as a JPEG XL decode.
  assert.equal(jxlVerdict({file:jxl,signature:null,
    decoded:true}).status,'signature-mismatch');
  assert.equal(jxlVerdict({file:jxl,signature:null,
    decoded:false}).status,'signature-mismatch');
  assert.equal(jxlVerdict({file:png,signature:null,
    decoded:true}).status,'not-jxl');
  assert.equal(jxlVerdict({file:png,signature:null,
    decoded:false}).status,'not-jxl');
  // Forged signature value is normalised away.
  assert.equal(jxlVerdict({file:png,signature:'yes',
    decoded:true}).status,'not-jxl');
  assert.equal(jxlVerdict().status,'not-jxl');
});

test('round36 catalogue: new keys, counts, honest copy, all wired',
  ()=>{
    const shell=MESSAGES.en;
    assert.equal(Object.keys(shell).length,549,'shell 543 + 6 Round-55 offline/slow-load/load-failed keys');
    assert.equal(Object.keys(IMAGE_MESSAGES_EN).length,392, // Round 68: +15 playground keys
      'image 370 + 7');
    const installKeys=Object.keys(shell)
      .filter(k=>k.startsWith('settings.install'));
    assert.equal(installKeys.length,14);
    const jxlKeys=Object.keys(IMAGE_MESSAGES_EN)
      .filter(k=>k.includes('.jxl'));
    assert.equal(jxlKeys.length,7);
    // Every new key is referenced by the code that displays it.
    // Round 56 pin update: Settings moved to pages-secondary.js.
    const installSrc=read('js/lib/install.js')+read('js/pages-secondary.js');
    for(const k of installKeys)
      assert.ok(installSrc.includes(`'${k}'`),k+' wired');
    // Round 49: JXL keys wired in image.js + lazy group modules.
    const imageSrc=read('js/tools/image.js')
      +['encode','geometry','inspect','compose']
        .map(g=>read(`js/tools/image-${g}.js`)).join('');
    for(const k of jxlKeys)
      assert.ok(imageSrc.includes(`'${k}'`),k+' wired');
    // Honest copy: optional, same local app, no account/tracking,
    // files stay on device; manual routes named; error placeholder.
    assert.match(shell['settings.installBody'],/Optional/);
    assert.match(shell['settings.installBody'],/same local app/);
    assert.match(shell['settings.installBody'],/no account/);
    assert.match(shell['settings.installBody'],/no tracking/);
    assert.match(shell['settings.installBody'],
      /files stay on this device/);
    assert.match(shell['settings.installManualIos'],
      /Share.*Add to Home Screen/);
    assert.match(shell['settings.installManualGeneric'],
      /browser menu/);
    assert.match(shell['settings.installManualGeneric'],
      /cannot install web apps/);
    assert.equal(t('settings.installError',{error:'NotAllowedError'}),
      'The browser could not open an install prompt '
      +'(NotAllowedError). Nothing was installed; try your browser '
      +'menu instead.');
    // JXL copy: decode-only, named browser support, convert
    // elsewhere, nothing uploaded, exports unchanged.
    assert.match(IMAGE_MESSAGES_EN['image.common.jxlDecodedNote'],
      /Decode-only/);
    assert.match(IMAGE_MESSAGES_EN['image.common.jxlDecodedNote'],
      /exports from here stay JPEG, PNG or WebP/);
    const unsupported=IMAGE_MESSAGES_EN['image.common.jxlUnsupported'];
    assert.match(unsupported,/Chrome 155\+/);
    assert.match(unsupported,/Firefox 158\+/);
    assert.match(unsupported,/Safari 17\+/);
    assert.match(unsupported,/Convert it to PNG, JPEG or WebP/);
    assert.match(unsupported,/nothing was uploaded/);
    assert.match(
      IMAGE_MESSAGES_EN['image.common.jxlSignatureMismatch'],
      /signature is not JPEG XL/);
    // No key anywhere promises JPEG XL export/encoding.
    for(const [k,v] of [...Object.entries(shell),
        ...Object.entries(IMAGE_MESSAGES_EN)])
      if(typeof v==='string'&&/JPEG XL/.test(v))
        assert.doesNotMatch(v,/export(s|ed)? (as|to) JPEG XL|encode(s|d)? (as|to) JPEG XL/i,k);
  });

test('round36 wiring: lazy install, early capture, budgets',()=>{
  // Round 56 pin update: Settings (install wiring) is in the lazy
  // secondary chunk now, not homepage pages.js.
  const pages=read('js/pages-secondary.js'),app=read('js/app.js'),
    install=read('js/lib/install.js'),
    // Round 49: I08 body in lazy image-inspect.js; read groups too.
    image=read('js/tools/image.js')
      +['encode','geometry','inspect','compose']
        .map(g=>read(`js/tools/image-${g}.js`)).join('');
  // Settings dynamically imports the adapter; no static import of it
  // anywhere on the homepage graph.
  assert.match(pages,/import\('\.\/lib\/install\.js'\)/);
  assert.doesNotMatch(pages,/^import[^;]*install\.js/m);
  assert.doesNotMatch(app,/^import[^;]*install\.js/m);
  const home=staticGraph('js/app.js');
  assert.ok(!home.includes('js/lib/install.js'),
    'install module off the homepage graph');
  const homeTotal=sumGz(home);
  assert.ok(homeTotal<=54_000,
    `homepage JS gz ${homeTotal} > 54000 budget`);
  // Round 56: floor raised 1,800 -> 3,500 after the command-
  // center + secondary-pages lazy split (homepage JS 52,092 ->
  // 49,947 gz, margin 4,053; 54,000 budget unchanged). See
  // tests/round56-homepage.test.mjs.
  assert.ok(54_000-homeTotal>=3_500,
    `homepage margin ${54_000-homeTotal} < 3500 (Round-56 split; 54k budget unchanged)`);
  // Minimal early capture in app.js: stash + clear, nothing else.
  assert.match(app,/addEventListener\('beforeinstallprompt'/);
  assert.match(app,/window\.__finaloraInstallPrompt=e/);
  assert.match(app,/addEventListener\('appinstalled'/);
  // Adapter: aria-live status, button only while canPrompt, manual
  // states render instructions (note) without the button.
  assert.match(install,/'aria-live':'polite'/);
  assert.match(install,/role:'status'/);
  assert.match(install,/\.\.\.\(canPrompt\?\[el\('div'/);
  assert.match(install,/navigator\.install|nav\.install\(\)/);
  // Not precached (runtime-cached after first Settings use, like the
  // other lazy modules); sw.js itself is coordinator-owned.
  assert.doesNotMatch(read('sw.js'),/install\.js/);
  // Image lazy extra stays inside the 55,000 budget (and the
  // round28 39,500 target), helpers stay in lazy image-math.
  const extra=staticGraph('js/tools/image.js')
    .filter(f=>!home.includes(f));
  assert.ok(!extra.includes('js/lib/image-math.js'),
    'image-math stays lazy');
  const extraTotal=sumGz(extra);
  assert.ok(extraTotal<=55_000,
    `image lazy extra gz ${extraTotal} > 55000 budget`);
  assert.ok(extraTotal<=40_500,
    `image lazy extra gz ${extraTotal} > 40500 round38 target (decode-timeout wiring)`);
  // JXL wiring: accept lists .jxl, failure classification, success
  // note, I08 signature row via inspect+math loader.
  assert.match(image,/accept:'image\/\*,\.jxl'/);
  assert.match(image,/classifyJxl\(file,false\)/);
  assert.match(image,/classifyJxl\(im\.file,true\)/);
  assert.match(image,/loadAnalysis\(loadInspectMath,out\)/);
  assert.match(image,/sniffJxlSignature\(buf\)/);
  // Output formats unchanged: no JPEG XL encoder is offered.
  assert.doesNotMatch(image,/'image\/jxl':/);
  assert.match(image,/const extFor=t=>\(\{'image\/jpeg':'jpg',\s*'image\/png':'png','image\/webp':'webp'\}\)\[t\];/);
});
