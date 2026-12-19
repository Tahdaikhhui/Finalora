// Round 46 workstream A: accessibility static audit pass 2.
//
// Static analysis only (same honesty rule as round10-a11y): these
// tests pin the structural patterns keyboards and screen readers
// depend on. They cannot prove announcement or focus behaviour in
// a real browser/AT — that remains unverified — but they fail on
// the regressions pass 2 fixed:
//  - verdict tables inside aria-live containers re-announcing the
//    whole table (plus a nested role=status) on every keystroke
//  - route titles announced twice on lazy routes
//  - focus dropping to <body> when a focused control disables,
//    hides or is rebuilt away (cancel/retry/list re-renders)
//  - unnamed preview canvases and identical per-row button names
//  - heading-level skip for deleted projects on h1-only pages
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const app=read('js/app.js'),ui=read('js/ui.js');
// Round 56 pin update: install announce in pages-secondary.js,
// command keyboard handling in command-center.js.
const pages=read('js/pages.js')+read('js/pages-secondary.js'),
  command=read('js/command-center.js');
const passport=read('js/passport.js');
const toolFiles=readdirSync(resolve(root,'js/tools'))
  .filter(f=>f.endsWith('.js')).sort();
const tools=Object.fromEntries(toolFiles.map(f=>[f,read('js/tools/'+f)]));
// Round 49: image handler bodies split into lazy per-group modules;
// tools['image.js'] covers image.js + groups so pins span all handlers.
tools['image.js']+=['encode','geometry','inspect','compose']
  .map(g=>tools[`image-${g}.js`]).join('');
const count=(src,re)=>(src.match(re)||[]).length;

// ------------------------------------------------------------ live regions
test('live regions: no table/list container is aria-live in tools',()=>{
  // Whole-container live regions announced every replaced table.
  // Short summary announcers (char count, progress lines) remain.
  for(const [f,src] of Object.entries(tools))
    assert.equal(count(src,/el\('div',\{'aria-live':'polite'\}\)/g),0,
      f+': div aria-live container');
});

test('live regions: verdict panels announce verdict changes only',()=>{
  for(const f of ['video.js','image.js','document.js','caption.js','audio.js']){
    const src=tools[f];
    assert.match(src,/const live=el\('p',\{class:'visually-hidden',role:'status'\}\)/,
      f+' short announcer');
    assert.match(src,/const body=el\('div',\{\}\);\s*\n\s*const box=el\('div',\{\},live,body\)/,
      f+' announcer stays mounted outside replaced body');
    assert.match(src,/if\(a\.verdict!==lastVerdict\)\{lastVerdict=a\.verdict;/,
      f+' announces on change, not per keystroke');
    assert.match(src,/if\(e\.message!==lastError\)\{lastError=e\.message;/,
      f+' identical errors announce once');
    assert.doesNotMatch(src,/box\.replaceChildren\(resultTable/,
      f+' table no longer replaces the live container');
  }
});

test('live regions: per-keystroke status repeats removed',()=>{
  // E12 re-renders on client/project/notes typing; D03 plan line and
  // I15 pick message re-render on numeric typing. Plain styling,
  // no live role. D03 errors keep role=status.
  assert.doesNotMatch(tools['delivery.js'],
    /warnBox\.replaceChildren\(\s*\n\s*el\('p',\{role:'status'/);
  assert.match(tools['document.js'],
    /preview\.replaceChildren\(el\('p',\{class:'status ok'\}/);
  assert.match(tools['document.js'],
    /preview\.replaceChildren\(el\('p',\{role:'status',class:'status error'\},e\.message\)\)/);
  assert.doesNotMatch(tools['image.js'],
    /pickBox\.replaceChildren\(pick\s*\n\s*\?el\('div',\{\},el\('p',\{role:'status'/);
  // D02/D05 summaries announce only when the text actually changes.
  assert.match(tools['document.js'],
    /if\(summary\.textContent!==summaryText\)summary\.textContent=summaryText/);
  assert.match(tools['document.js'],
    /if\(bulkSummary\.textContent!==bulkText\)bulkSummary\.textContent=bulkText/);
});

test('live regions: route title announced once, SW notice split',()=>{
  // Lazy route: skeleton announces loading, completion announces
  // the title; the immediate announce is suppressed while pending.
  assert.match(app,/if\(pendingAtSwap&&!wasFirstRoute\)announce\(title\|\|document\.title\)/);
  assert.match(app,/else\{main\.focus\(\{preventScroll:true\}\);\s*\n\s*if\(!pendingAtSwap\)announce\(title\|\|document\.title\);\}/);
  // Update notice: live region wraps the message only, and
  // dismissing it returns focus instead of dropping it to <body>.
  assert.match(app,/el\('span',\{role:'status','aria-live':'polite'\},t\('update\.ready'\)\)/); // Round 48: copy catalogued
  assert.doesNotMatch(app,/id:'sw-update-notice',class:'status info',\s*\n\s*role:'status'/);
  assert.match(app,/onclick:\(\)=>\{notice\.remove\(\);main\.focus\(\{preventScroll:true\}\);}\},t\('update\.later'\)\)/);
  // Workspace degraded-load Retry sits outside the live region;
  // async load failures announce instead of inserting silently.
  assert.doesNotMatch(pages,/loadDegraded',\{error:loadError\.message\}\)\+' ',retryBtn/);
  assert.match(pages,/announce\(t\('passport\.workspace\.organizeLoadFailed'\)\)/);
  assert.match(pages,/announce\(t\('settings\.installLoadFailed'\)\)/);
});

// ------------------------------------------------------------- focus order
test('focus: capture/restore uses label text and positional fallback',()=>{
  // Inputs have no textContent; the associated <label> distinguishes
  // them. Removed controls fall back to the same-tag control now at
  // the captured position, and disabled targets are skipped.
  assert.match(ui,/const focusLabel=\(c,n\)=>\{/);
  assert.match(ui,/l\.htmlFor===n\.id/);
  assert.match(ui,/pos:all\.indexOf\(a\)/);
  assert.match(ui,/\.filter\(n=>!n\.disabled&&n\.focus\)/);
  assert.match(ui,/\|\|all\[Math\.min\(key\.pos\?\?0,all\.length-1\)\]/);
  // Status box is a focus landing pad for self-disabling controls.
  assert.match(ui,/role:'status','aria-live':'polite','aria-atomic':'true',tabindex:-1/);
});

test('focus: re-rendered lists restore focus (D02/D05/D10/workspace)',()=>{
  // D10 captured focus but never restored it before pass 2.
  assert.equal(count(tools['document.js'],/restoreFocus\(list,focusKey\)/g),3,
    'document D02+D05+D10 restore');
  assert.match(pages,/const focusKey=captureFocus\(projectGrid\);\s*\n\s*renderProjects\(\);restoreFocus\(projectGrid,focusKey\)/);
  // Projects page and snapshot list had no focus preservation.
  assert.match(passport,/const focusKey=captureFocus\(wrap\);\s*\n\s*wrap\.replaceChildren\(/);
  assert.match(passport,/restoreFocus\(wrap,focusKey\);\s*\n\s*\};\s*\n\s*await render\(\);/);
  assert.match(passport,/const snapFocus=captureFocus\(opfsBox\)/);
  assert.match(passport,/restoreFocus\(opfsBox,snapFocus\)/);
  // I11 swap and delivery preset edit/delete/cancel keep focus.
  assert.match(tools['image.js'],/stageWrap\.querySelector\('\[data-swap\]'\)\?\.focus/);
  assert.match(tools['delivery.js'],/saveBtn\.focus\(\{preventScroll:true\}\);};/);
  assert.match(tools['delivery.js'],/name\.focus\(\{preventScroll:true\}\);/);
});

test('focus: cancel/retry never disable or hide while focused',()=>{
  const all={...tools,'passport.js':passport};
  for(const [f,src] of Object.entries(all))
    assert.doesNotMatch(src,/onclick:\(\)=>\{cancelBtn\.disabled=true/,
      f+': cancel disables itself on press');
  assert.doesNotMatch(passport,/assetCancelBtn\.disabled=true/);
  assert.doesNotMatch(passport,/currentTarget\.disabled=true/,
    'passport buttons must not disable themselves while focused');
  // Finishing panels land focus on the status box when the
  // cancel/retry button held it; retry-hiding returns to Cancel.
  for(const f of ['audio.js','caption.js','delivery.js'])
    assert.match(tools[f],
      /if\(document\.activeElement===retryBtn\)\s*\n\s*\(cancelBtn\.disabled\?st\.box:cancelBtn\)\.focus/,
      f+' retry hide keeps focus');
  for(const f of ['audio.js','caption.js','delivery.js','document.js'])
    assert.ok(count(tools[f],/st\.box\.focus\(\{preventScroll:true\}\)/g)>=1,
      f+' status focus landing');
  // Hand-rolled busy buttons restore focus like busy() does.
  assert.match(tools['audio.js'],/const hadFocus=document\.activeElement===detectBtn/);
  assert.match(tools['audio.js'],/const hadFocus=document\.activeElement===convertBtn/);
  assert.match(tools['image.js'],/if\(hadFocus\)st\.box\.focus\(\{preventScroll:true\}\);/);
});

test('keyboard: command results support Backspace editing',()=>{
  assert.match(command,/e\.key==='Backspace'[\s\S]{0,300}?cmdInput\.value\.slice\(0,-1\)/);
});

// --------------------------------------------------------- accessible names
test('names: preview canvases are named or decorative-hidden',()=>{
  const video=tools['video.js'];
  assert.match(video,/canvas\.setAttribute\('aria-label',t\('video\.v03\.previewHeading'\)\)/);
  assert.match(video,/c\.setAttribute\('aria-label',t\('video\.v06\.previewButton'\)\)/);
  assert.match(video,/c\.setAttribute\('aria-label',t\('video\.v07\.generateButton'\)\)/);
  // V05 strip canvas sits inside an aria-labelled button.
  assert.match(video,/const c=frameCanvas\(video,tw,th\);c\.setAttribute\('aria-hidden','true'\)/);
  // I11 before/after canvases carry file names.
  assert.match(tools['image.js'],
    /ca\.setAttribute\('aria-label',`\$\{t\('image\.i11\.beforeLabel'\)\}: \$\{a\.file\.name\}`\)/);
  assert.match(tools['image.js'],
    /cb\.setAttribute\('aria-label',`\$\{t\('image\.i11\.afterLabel'\)\}: \$\{b\.file\.name\}`\)/);
});

test('names: repeated per-row buttons carry their item',()=>{
  // Visible text first in every aria-label (label-in-name).
  assert.match(tools['caption.js'],
    /'aria-label':`\$\{t\('caption\.c09\.delete'\)\}: \$\{i\+1\}`/);
  assert.match(tools['delivery.js'],
    /'aria-label':`\$\{t\('delivery\.preset\.edit'\)\}: \$\{p\.name\}`/);
  assert.match(tools['delivery.js'],
    /'aria-label':`\$\{t\('delivery\.preset\.delete'\)\}: \$\{p\.name\}`/);
  assert.match(tools['document.js'],
    /'aria-label':`\$\{t\('document\.d05\.rotate90'\)\}: \$\{item\.page\}`/);
  assert.match(passport,
    /'aria-label':`\$\{t\('passport\.deleted\.restoreButton'\)\}: /);
  assert.match(passport,
    /'aria-label':`\$\{t\('passport\.deleted\.deleteButton'\)\}: /);
  assert.match(passport,
    /'aria-label':`\$\{t\('passport\.snapshots\.restoreButton'\)\}: \$\{name\}`/);
  assert.match(passport,
    /'aria-label':`\$\{t\('passport\.snapshots\.deleteButton'\)\}: \$\{name\}`/);
  // Preset cards: identical link text, per-preset names.
  assert.match(pages,/link\('#\/passport','home\.presetOpen','btn small'\)/);
  assert.match(pages,/link\('#\/tool\/E11','home\.presetCustomize','btn small ghost'\)/);
  assert.match(pages,/'aria-label':`\$\{t\(key\)\}: \$\{p\.name\}`/);
});

// --------------------------------------------------------------- headings
test('headings: deleted-projects level follows page outline',()=>{
  // h1-only pages (no project yet; Projects) get h2, the project
  // page (h1 -> project h2) keeps h3. No h1 -> h3 skip.
  assert.match(passport,/function deletedProjectsSection\(st,onChange,level=3\)/);
  assert.match(passport,/el\(level===2\?'h2':'h3',\{\},t\('passport\.deleted\.heading'\)\)/);
  assert.equal(count(passport,/deletedProjectsSection\(st,[\s\S]{0,80}?,2\)/g),2,
    'two h2 call sites');
});

// ------------------------------------------------------------ target sizes
test('targets: no sub-24px inline sizes in JS-generated markup',()=>{
  // CSS-side targets are the design worker's (see round-46 report:
  // 20px checkbox). JS markup must not add its own small targets;
  // the one inline height is the 30px decorative timeline bar.
  const all={...tools,'app.js':app,'ui.js':ui,'pages.js':pages,
    'passport.js':passport};
  for(const [f,src] of Object.entries(all))
    for(const m of src.matchAll(/style:'[^']*(?:width|height):(\d+)px/g))
      assert.ok(Number(m[1])>=24,`${f}: inline ${m[1]}px target`);
});
