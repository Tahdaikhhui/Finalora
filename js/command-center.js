// Command center (Ctrl/Cmd+K) — lazy shell module (Round 56).
// Moved verbatim from js/app.js: search is not needed for first
// paint, so homepage visitors no longer download the catalogue,
// grouping and keyboard handling. app.js dynamically imports this
// on first open (prefetched on Search hover/focus when the
// connection allows) via lib/load-module.js retry, shows an honest
// loading/failure state in the dialog meanwhile, and passes the
// shell actions it owns (theme, motion, navigation) in. Imports
// below are all already on the homepage graph, so the first-open
// download is this file alone; it runtime-caches after first use
// (not precached, like pages-longform.js).
import {el,announce,emptyState} from './ui.js';
import {STUDIOS,TOOLS,studioById} from './lib/registry.js';
import {prefs} from './store.js';
import {t} from './lib/i18n.js';
export function commandCatalog(themeLabel){
  return [
    ...TOOLS.map(tool=>({label:`${tool.id} · ${tool.name}`,hint:studioById(tool.studio)?.name||t('command.hint.tool'),href:`#/tool/${tool.id}`,
      hay:(tool.id+' '+tool.name+' '+(tool.keywords||'')+' '+(tool.desc||'')).toLowerCase()})),
    ...STUDIOS.map(s=>({label:s.name,hint:t('command.hint.studio'),href:`#/studio/${s.id}`,hay:(s.name+' '+s.tag).toLowerCase()})),
    {label:t('command.page.passport'),hint:t('command.hint.flagship'),href:'#/passport',hay:'passport publish check quality'},
    {label:t('command.page.workspace'),hint:t('command.hint.page'),href:'#/workspace',hay:'workspace project'},
    {label:t('command.page.allTools'),hint:t('command.hint.page'),href:'#/tools',hay:'all tools search browse'},
    {label:t('command.page.favorites'),hint:t('command.hint.page'),href:'#/favorites',hay:'favorites starred pinned'},
    {label:t('command.page.recent'),hint:t('command.hint.page'),href:'#/recent',hay:'recent history'},
    {label:t('command.page.projects'),hint:t('command.hint.page'),href:'#/projects',hay:'projects backup import export'},
    {label:t('command.page.settings'),hint:t('command.hint.page'),href:'#/settings',hay:'settings preferences data'},
    {label:t('command.page.help'),hint:t('command.hint.docs'),href:'#/help',hay:'help documentation support guide guides troubleshooting'},
    {label:t('command.page.createProject'),hint:t('command.hint.flagship'),href:'#/passport',key:'create-project',hay:'create new project passport start'},
    {label:t('command.page.home'),hint:t('command.hint.page'),href:'#/',hay:'home start finalora'},
    {label:t('command.page.about'),hint:t('command.hint.docs'),href:'#/about',hay:'about finalora principles editions community'},
    {label:t('command.page.privacy'),hint:t('command.hint.docs'),href:'#/privacy',hay:'privacy policy local storage tracking uploads data'},
    {label:t('command.page.terms'),hint:t('command.hint.docs'),href:'#/terms',hay:'terms use warranty acceptable use'},
    {label:t('command.page.accessibility'),hint:t('command.hint.docs'),href:'#/accessibility',hay:'accessibility wcag keyboard screen reader barrier'},
    {label:t('command.page.openSource'),hint:t('command.hint.docs'),href:'#/open-source',hay:'open source documentation repository licence license architecture'},
    {label:t('command.page.changelog'),hint:t('command.hint.docs'),href:'#/changelog',hay:'changelog releases versions updates history'},
    {label:t('command.page.roadmap'),hint:t('command.hint.docs'),href:'#/roadmap',hay:'roadmap future plans editions languages'},
    {label:t('command.action.switchTheme',{theme:themeLabel(prefs.theme)}),hint:t('command.hint.action'),action:'theme',hay:'theme dark light auto appearance'},
    {label:t(prefs.settings.reduceMotion?'command.action.disableMotion':'command.action.enableMotion'),hint:t('command.hint.action'),action:'motion',hay:'reduce motion animation accessibility'},
  ];
}
export function commandGroups(q,themeLabel){
  const items=commandCatalog(themeLabel);
  const byHref=new Map(items.filter(i=>i.href).map(i=>[i.href,i]));
  if(!q){
    const seen=new Set();const pick=list=>list.filter(i=>i&&!seen.has(i.href||i.action)&&seen.add(i.href||i.action));
    return [
      ['command.group.recent',pick(prefs.recent.slice(0,4).map(id=>byHref.get(`#/tool/${id}`)))],
      ['command.group.favorites',pick(prefs.favorites.slice(0,4).map(id=>byHref.get(`#/tool/${id}`)))],
      ['command.group.actions',pick(items.filter(i=>i.action||i.key==='create-project'))],
      ['command.group.suggested',pick(items.slice(0,6))],
    ].filter(([,list])=>list.length);
  }
  const tokens=q.split(/\s+/).filter(Boolean);
  const scored=items
    .filter(i=>tokens.every(tok=>i.hay.includes(tok)||i.label.toLowerCase().includes(tok)))
    .map(i=>({i,score:(i.label.toLowerCase().startsWith(tokens[0])?2:0)+(i.hay.startsWith(tokens[0])?1:0)}))
    .sort((a,b)=>b.score-a.score).slice(0,14).map(x=>x.i);
  return scored.length?[['command.group.results',scored]]:[];
}
export function createCommandCenter({themeLabel,cycleTheme,applyTheme,navigate}){
  const dialog=document.getElementById('command-center');
  const cmdInput=document.getElementById('command-input');
  const cmdResults=document.getElementById('command-results');
  const cmdCount=document.getElementById('command-count');
  let lastFocused=null,navigatedFromDialog=false;
  function runCommand(item){
    // Restore focus position after re-render (else <body>).
    const activeIndex=cmdItems().indexOf(document.activeElement);
    const refocus=()=>{const items=cmdItems();
      const i=Math.min(Math.max(activeIndex,0),items.length-1);
      (items[i]||cmdInput).focus();};
    if(item.action==='theme'){cycleTheme();renderCommands();refocus();return;}
    if(item.action==='motion'){
      prefs.settings={...prefs.settings,reduceMotion:!prefs.settings.reduceMotion};
      applyTheme();announce(t(prefs.settings.reduceMotion?'motion.announceOn':'motion.announceOff')
        +(prefs.storageOk?'':t('common.saveWarningSuffix')));renderCommands();refocus();return;
    }
    navigatedFromDialog=true;dialog.close();
    navigate(item.href);
  }
  function renderCommands(){
    const q=cmdInput.value.trim().toLowerCase();
    const groups=commandGroups(q,themeLabel);
    const total=groups.reduce((n,[,l])=>n+l.length,0);
    cmdCount.textContent=q?t('command.resultsCount',{count:total}):'';
    if(!total){
      cmdResults.replaceChildren(emptyState(t('command.noMatches'),t('command.noMatchesHint'),
        el('button',{class:'btn small',type:'button',onclick:()=>{cmdInput.value='';renderCommands();cmdInput.focus();}},t('command.clearSearch'))));
      return;
    }
    cmdResults.replaceChildren(...groups.flatMap(([title,list])=>[
      el('h2',{class:'command-group',id:'cmd-group-'+title.split('.').pop()},t(title)),
      ...list.map(item=>{
        const inner=[el('span',{},item.label),el('span',{class:'hint'},item.hint)];
        return item.href
          ?el('a',{class:'command-item',href:item.href,tabindex:-1,
              onclick:e=>{e.preventDefault();runCommand(item);}},...inner)
          :el('button',{class:'command-item',type:'button',tabindex:-1,
              onclick:()=>runCommand(item)},...inner);
      }),
    ]));
  }
  cmdInput.addEventListener('input',renderCommands);
  const cmdItems=()=>[...cmdResults.querySelectorAll('.command-item')];
  cmdInput.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();cmdItems()[0]?.focus();}
    else if(e.key==='ArrowUp'){e.preventDefault();cmdItems().at(-1)?.focus();}
    else if(e.key==='Enter'){e.preventDefault();cmdItems()[0]?.click();}
  });
  cmdResults.addEventListener('keydown',e=>{
    const items=cmdItems();const i=items.indexOf(document.activeElement);if(i<0)return;
    if(e.key==='ArrowDown'){e.preventDefault();(items[i+1]||cmdInput).focus();}
    else if(e.key==='ArrowUp'){e.preventDefault();(i>0?items[i-1]:cmdInput).focus();}
    else if(e.key==='Home'){e.preventDefault();items[0].focus();}
    else if(e.key==='End'){e.preventDefault();items.at(-1).focus();}
    // Type-to-search (Space still activates the focused item).
    else if((e.key==='Backspace'||(e.key.length===1&&e.key!==' '))
        &&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault();
      cmdInput.value=e.key==='Backspace'
        ?cmdInput.value.slice(0,-1):cmdInput.value+e.key;
      renderCommands();cmdInput.focus();
    }
  });
  function openCommand(opts={}){
    if(dialog.open&&!opts.alreadyOpen){dialog.close();return;} // Ctrl+K toggles; showModal would throw
    lastFocused=opts.lastFocused??document.activeElement;navigatedFromDialog=false;
    // Query typed while the chunk loaded is kept, caret at its end;
    // a fresh open clears and selects, exactly as before the split.
    cmdInput.value=opts.query||'';renderCommands();
    if(!dialog.open)dialog.showModal();
    cmdInput.focus();
    if(opts.query)cmdInput.setSelectionRange(cmdInput.value.length,cmdInput.value.length);
    else cmdInput.select();
  }
  dialog.addEventListener('close',()=>{
    if(!navigatedFromDialog&&lastFocused?.isConnected)lastFocused.focus({preventScroll:true});
  });
  return {open:openCommand};
}
