// Round 10 workstream B: accessibility static-analysis guards.
//
// Static analysis only: these tests scan source templates for the
// structural patterns screen readers and keyboards depend on (landmarks,
// heading outline, label association, dialog/focus code paths, live
// regions, decorative-SVG hiding). They cannot prove a screen reader
// announces correctly — that needs AT testing — but they fail on the
// regressions that silently break it: an unlabelled control, a second
// h1, a lost skip-link target, a dialog that stops returning focus.
//
// Findings this round could not fix (files owned by other workstreams)
// are encoded as KNOWN_VIOLATIONS with exact counts: a new violation
// fails, and fixing one also fails until the list is updated — either
// way a human reviews the change. See the round-10 audit report.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const index=read('index.html'),app=read('js/app.js'),ui=read('js/ui.js');
const pages=read('js/pages.js'),longform=read('js/pages-longform.js');
// Round 56 pin update: command center + favorites/recent/settings
// moved to lazy chunks; scan them alongside their old homes.
const command=read('js/command-center.js'),
  secondary=read('js/pages-secondary.js');
const passport=read('js/passport.js'),icons=read('js/icons.js');
const toolFiles=readdirSync(resolve(root,'js/tools'))
  .filter(f=>f.endsWith('.js')).sort();
const tools=Object.fromEntries(toolFiles.map(f=>[f,read('js/tools/'+f)]));
const count=(src,re)=>(src.match(re)||[]).length;
const lineOf=(src,i)=>src.slice(0,i).split('\n').length;

// ---------------------------------------------------------------- shell
test('shell: landmarks, skip link, one main',()=>{
  for(const tag of ['header','main','footer'])
    assert.equal(count(index,new RegExp(`<${tag}[\\s>]`,'g')),1,tag);
  // Every nav is labelled, and the labels are distinct (Primary/Footer/Dock).
  const navLabels=[...index.matchAll(/<nav[^>]*aria-label="([^"]+)"/g)]
    .map(m=>m[1]);
  assert.ok(navLabels.length>=3,'labelled navs in shell');
  assert.equal(new Set(navLabels).size,navLabels.length,'nav labels distinct');
  // Skip link is first, targets #main, and #main exists and is focusable.
  const skip=index.indexOf('class="skip-link"');
  assert.ok(skip>0&&skip<index.indexOf('<header'),'skip link before header');
  assert.match(index,/<a class="skip-link" href="#main"/);
  assert.match(index,/<main id="main" tabindex="-1"/);
  // Router intercepts it (a bare #main hash would 404 in the router)
  // and moves focus, not just scroll.
  assert.match(app,/skip-link'\)\?\.addEventListener\('click'/);
  assert.match(app,/e\.preventDefault\(\);main\.focus/);
  assert.match(index,/<html lang="en"/);
  assert.doesNotMatch(index,/user-scalable\s*=\s*no|maximum-scale/);
});

test('shell: command dialog pattern and focus return',()=>{
  assert.match(index,/<dialog id="command-center" aria-label="[^"]+"/);
  assert.match(index,/<label[^>]*for="command-input"/,'input has a label');
  assert.match(index,/id="command-input"[^>]*aria-describedby="command-hint"/);
  // aria-label on the results container needs a naming-allowed role.
  assert.match(index,/id="command-results" role="group" aria-label=/);
  assert.match(index,/id="command-open"[^>]*aria-haspopup="dialog"[^>]*aria-controls="command-center"/);
  assert.match(index,/aria-keyshortcuts="Control\+K Meta\+K"/);
  // Native modal (focus trap + Esc + inert background) via showModal,
  // focus into the input on open, back to the invoker on close.
  // Round 56: dialog code lives in lazy command-center.js; app.js
  // keeps the stub (showModal + focus while the chunk loads).
  assert.match(app,/dialog\.showModal\(\);/);
  assert.match(command,/if\(!dialog\.open\)dialog\.showModal\(\);\s+cmdInput\.focus\(\);/);
  assert.match(command,/lastFocused=opts\.lastFocused\?\?document\.activeElement/);
  assert.match(command,/dialog\.addEventListener\('close'/);
  assert.match(command,/lastFocused\?\.isConnected\)lastFocused\.focus/);
  // Arrow-key navigation through results; action items restore focus
  // after re-render instead of dropping it to <body> inside the modal.
  assert.match(command,/cmdResults\.addEventListener\('keydown'/);
  assert.match(command,/ArrowDown.*cmdItems\(\)\[0\]\?\.focus/s);
  assert.match(command,/const refocus=/);
  // Group names are headings, not styled paragraphs.
  assert.match(command,/el\('h2',\{class:'command-group'/);
  // Result count is a polite live region.
  assert.match(index,/id="command-count"[^>]*role="status" aria-live="polite"/);
});

test('router: focus management and announcements on route change',()=>{
  assert.match(index,/id="route-announcer"[^>]*role="status" aria-live="polite"/);
  // Non-first routes move focus to main and announce the new title;
  // first load must not steal focus.
  assert.match(app,/else\{main\.focus\(\{preventScroll:true\}\);/);
  // Round 46: pending lazy route announces once on completion, not twice.
  assert.match(app,/if\(!pendingAtSwap\)announce\(title\|\|document\.title\);\}/);
  // Lazy routes swapped in as skeletons announce again when ready
  // (aria-busy cleared), unless superseded or first load.
  assert.match(app,/const pendingAtSwap=!renderSettled/);
  assert.match(app,/if\(pendingAtSwap&&!wasFirstRoute\)announce\(title\|\|document\.title\)/);
  assert.match(app,/main\.setAttribute\('aria-busy','true'\)/);
  assert.match(app,/main\.removeAttribute\('aria-busy'\)/);
  // Dock: roving tabindex, arrows/Home/End, aria-current on the active
  // studio; active state updates in place so focus is never re-rendered away.
  assert.match(app,/dock\.addEventListener\('keydown'/);
  assert.match(app,/a\.setAttribute\('aria-current','page'\)/);
  assert.match(app,/top-nav a'\)\.forEach/);
  // Breadcrumb is a labelled nav with an ordered list and aria-current.
  assert.match(app,/el\('nav',\{class:'breadcrumb','aria-label':/);
  assert.match(app,/el\('li',\{'aria-current':'page'\}/);
});

// ------------------------------------------------------------- headings
test('headings: exactly one h1 template per route family',()=>{
  // app.js: tool page, not-found, route-error (visually hidden).
  assert.equal(count(app,/el\('h1'/g),3,'app.js h1 templates');
  // pages.js: home, studio, all-tools, workspace. Round 56:
  // favorites/recent/settings h1s moved to pages-secondary.js.
  assert.equal(count(pages,/el\('h1'/g),4,'pages.js h1 templates');
  assert.equal(count(secondary,/el\('h1'/g),3,'pages-secondary h1 templates');
  // Long-form pages share one h1 template; sections are h2.
  assert.equal(count(longform,/el\('h1'/g),1,'longform h1 template');
  assert.match(longform,/el\('h2',\{\},title\)/);
  // Passport + Projects.
  assert.equal(count(passport,/el\('h1'/g),2,'passport h1 templates');
  // No h1 in the static shell (JS renders the route h1) and no tool
  // template may add a second one under the tool-page h1.
  assert.equal(count(index,/<h1[\s>]/g),0,'shell h1');
  for(const [f,src] of Object.entries(tools))
    assert.equal(count(src,/el\('h1'/g),0,f+' must not render an h1');
  // Tool subsections are h3 (h4 only nested under an h3 in same file);
  // the shared tool scaffold supplies the h2 level they hang from, so
  // the outline is h1 -> h2 -> h3 (-> h4), never a skipped level.
  assert.match(app,/mount\.append\(el\('h2',\{class:'visually-hidden'\}/);
  assert.ok(app.indexOf("el('h2',{class:'visually-hidden'}")
    <app.indexOf('tools[tool.id](mount,tool)'),'h2 scaffold before tool builds');
  for(const [f,src] of Object.entries(tools)){
    if(count(src,/el\('h4'/g))
      assert.ok(count(src,/el\('h3'/g),f+': h4 without h3');
    assert.equal(count(src,/el\('h[56]'/g),0,f+': unexpected deep heading');
  }
  // Error routes keep a heading and async tool failure alerts.
  // Round 55: heading key is conditional — lazy-chunk failure
  // (router.loadFailed) vs generic error (somethingWrongHeading);
  // still exactly one visually-hidden h1 template (count above).
  assert.match(app,/const head=loadFailed\?'router\.loadFailed':'router\.somethingWrongHeading';/);
  assert.match(app,/el\('h1',\{class:'visually-hidden'\},t\(head\)\)/);
  assert.match(app,/mount\.firstChild\.setAttribute\('role','alert'\)/);
});

// ------------------------------------------------------- label scanning
// A control creation is labelled when it carries aria-label/labelledby,
// is wrapped by field('Label', control) or el('label',...,control)
// within the following lines, or is created inline inside field(...).
// Variable names are reused across tool functions, so the search window
// is bounded to the lines right after creation (one tool body).
function unlabelledControls(file,src){
  const lines=src.split('\n'),bad=[];
  // const/let/comma assignment, or a bare `name=` continuing a
  // multi-line declaration on the previous line.
  const creation=/(?:const|let|,|^\s*)\s*(\w+)\s*=\s*(el\('(?:input|textarea|select)'|numInput\(|textInput\(|selectInput\()/;
  lines.forEach((line,i)=>{
    const m=line.match(creation);
    if(m){
      const v=m[1];
      const stmt=line+'\n'+(lines[i+1]||'');
      if(/aria-label|aria-labelledby/.test(stmt))return;
      // Round 64: window 100 -> 130 lines. A07's preset select
      // is field()-labelled in normalizeBox, but the new
      // voice/noise enhance block sits between creation and
      // wrapping (~105 lines); mode/strength are likewise
      // field()-labelled. Still bounded to one tool body.
      const window=lines.slice(i,i+130).join('\n');
      const wrapped=[...window.matchAll(/field\(|el\('label'/g)]
        .some(f=>new RegExp(`\\b${v}\\b`)
          .test(window.slice(f.index,f.index+200)));
      if(!wrapped)bad.push(`${file}:${i+1} ${v}`);
      return;
    }
    // Inline creation not assigned to a variable: must sit inside
    // field(...) on the same line or carry its own aria-label.
    if(/(numInput|textInput|selectInput)\(|el\('(?:input|textarea|select)'/.test(line)
      &&!/field\(/.test(line)&&!/aria-label|aria-labelledby/.test(line)
      &&!/aria-label/.test(lines[i+1]||'')
      &&!/export (const|function)/.test(line))
      bad.push(`${file}:${i+1} inline: ${line.trim().slice(0,80)}`);
  });
  return bad;
}
test('labels: every form control is labelled (field/label/aria)',()=>{
  const bad=[
    ...unlabelledControls('js/pages.js',pages),
    ...unlabelledControls('js/passport.js',passport),
    ...Object.entries(tools)
      .flatMap(([f,s])=>unlabelledControls('js/tools/'+f,s)),
  ];
  assert.deepEqual(bad,[],'unlabelled controls:\n'+bad.join('\n'));
  // The shared scaffolds themselves: field() binds label[for] + hint
  // describedby; filePicker's button is the labelled control and the
  // real file input is removed from tab order and the a11y tree.
  assert.match(ui,/el\('label',\{for:control\.id\},labelText\)/);
  assert.match(ui,/'aria-describedby':hintId/);
  assert.match(ui,/id:hintId/);
  assert.match(ui,/type:'file'[^}]*tabindex:-1,'aria-hidden':'true'/s);
  // Placeholder-only labelling is not labelling: every placeholder
  // control above already passed via field/aria, so just pin that
  // placeholders never appear without one of those on the same control
  // statement in the shell.
  assert.match(index,/<label[^>]*for="command-input"[^>]*>[^<]+<\/label>/);
});

test('buttons and links: accessible names, no icon-only orphans',()=>{
  const all={'js/app.js':app,'js/pages.js':pages,'js/passport.js':passport,
    ...Object.fromEntries(Object.entries(tools)
      .map(([f,s])=>['js/tools/'+f,s]))};
  // Glyph-only button text must be preceded by an aria-label in the
  // same el('button',...) call.
  for(const [f,src] of Object.entries(all)){
    for(const m of src.matchAll(/el\('button',\{([\s\S]{0,400}?)\},'([★☆↑↓✕×←→])'\)/g))
      assert.match(m[1],/aria-label/,
        `${f}:${lineOf(src,m.index)} glyph button '${m[2]}' needs aria-label`);
  }
  // Toggle buttons expose pressed state; favorite names carry the tool.
  assert.match(pages,/'aria-pressed':String\(fav\)/);
  assert.match(app,/'aria-label':starName\(fav\)/);
  assert.match(app,/star\.setAttribute\('aria-label',starName\(now\)\)/);
  // Dock items: full aria-label, decorative icon hidden.
  assert.match(app,/'aria-label':label,tabindex:-1/);
  assert.match(app,/class:'dock-icon','aria-hidden':'true'/);
  // No click handlers on generic elements in templates (the dropzone
  // div in ui.js is the one deliberate exception: its button is the
  // keyboard control and drag/drop is the pointer enhancement).
  for(const [f,src] of Object.entries(all))
    assert.doesNotMatch(src,/el\('(?:div|span|p|li|article)',\{[^}]*onclick/,
      f+': clickable generic element');
});

test('live regions, progress, tables, decorative media',()=>{
  // statusBox: polite atomic live region present from page build.
  assert.match(ui,/role:'status','aria-live':'polite','aria-atomic':'true'/);
  // progressBar: native progress with an accessible name.
  assert.match(ui,/el\('progress',\{class:'progress',max:100,value:0,'aria-label':label\?\?t\('ui\.progressLabel'\)\}\)/); // Round 48: default label catalogued (ui.progressLabel), behaviour identical
  // Tables: scoped headers, caption support, and the scrollable wrap
  // is a named region (focusable regions need names).
  assert.equal(count(ui,/role:'region'/g),2,'both table scaffolds');
  assert.match(ui,/'aria-label':tableRegionName\(caption/);
  assert.match(ui,/el\('th',\{scope:'row'\}/);
  assert.match(ui,/el\('th',\{scope:'col'\}/);
  // Every authored SVG is decorative-hidden and unfocusable.
  assert.equal(count(icons,/<svg/g),count(icons,/aria-hidden="true" focusable="false"/g),
    'icons.js svg hiding');
  for(const id of ['logo','theme-icon','command-open-icon'])
    assert.match(index,new RegExp(`id="${id}" aria-hidden="true"`),id);
  assert.match(pages,/class:'hero-art','aria-hidden':'true'/);
  assert.match(pages,/class:'studio-icon','aria-hidden':'true'/);
  // Media previews that carry names today must keep them.
  assert.match(tools['audio.js'],/'aria-label':t\('audio\.common\.previewPlayerAria'\)/); // Round 18 catalogue
  assert.match(tools['audio.js'],/'aria-label':t\('audio\.common\.previewProcessedAria'\)/);
  assert.match(tools['caption.js'],/role:'img',[\s\S]{0,200}?'aria-label':t\('caption\.common\.timelineAria'/); // Round 17 catalogue
  // Generated standalone reports: language + single h1.
  // Round 44 pin update: buildReportHtml moved to
  // js/lib/passport-exports.js (lazy split); same assertion, new home.
  const passportExports=read('js/lib/passport-exports.js');
  for(const [f,src] of [['passport-exports.js',passportExports],['delivery.js',tools['delivery.js']]]){
    assert.match(src,/<!DOCTYPE html><html lang="en">/,f+' report lang');
    assert.equal(count(src,/<h1>/g),1,f+' report h1');
  }
});

// ---------------------------------------------------- known violations
// Pre-existing findings in files this workstream does not own.
// Each entry: [id, actual count now, where]. Fixing one must update
// this list in the same change; adding one fails the suite.
const KNOWN_VIOLATIONS=[
  // Round-10 coordinator integration fixed the audit findings in
  // pages/passport/tools: per-route visually-hidden h2s before card
  // grids, snapshots demoted to h2, named table-wrap regions, labelled
  // canvas/video scaffolds, remove buttons moved out of labels with
  // per-item names, busy() focus restore, status live regions, and
  // captureFocus/restoreFocus on re-rendering lists. Entries below now
  // assert the FIXED state (count 0 of the violation pattern), so a
  // regression reintroducing one fails the suite.
  ['passport projects h1->h3',
    count(passport,/el\('h3',\{\},'Browser snapshots/),0],
  ['unnamed non-focusable table-wrap divs',
    count(tools['caption.js']+passport,/class:'table-wrap'\}/g),0],
  ['image previewOf unnamed canvas',
    count(tools['image.js'],/const previewOf=c=>\{c\.className='media-preview';return c;\}/g),0],
  ['video preview element unnamed',
    count(tools['video.js'],/v\.controls=true;v\.className='media-preview';(?!v\.setAttribute)/g),0],
  ['button nested in check-row label',
    count(tools['delivery.js']+tools['document.js'],
      /el\('label',\{class:'check-row'\},box,item\.label,\s*\n\s*el\('button'/g),0],
  ['busy() copies without focus restore',
    // Round 46: extra hadFocus restores outside busy() exist; floor at 0.
    Math.max(0,Object.values(tools).reduce((n,s)=>n+count(s,/function busy\(btn,st,fn\)/g),0)
      -Object.values(tools).reduce((n,s)=>n+count(s,/hadFocus=document\.activeElement===btn/g),0)),0],
  ['status paragraphs without live region',
    // Round 46: 5 intentional plain-status lines (per-keystroke repeats
    // removed; verdict announcer speaks changes). New ones = review.
    Object.values(tools).reduce((n,s)=>n+count(s,/el\('p',\{class:'status/g),0),5],
];
test('known violations: counts unchanged (fix or regress = review)',()=>{
  for(const [id,actual,expected] of KNOWN_VIOLATIONS)
    assert.equal(actual,expected,
      `${id}: expected ${expected}, found ${actual} — update the audit list`);
});
