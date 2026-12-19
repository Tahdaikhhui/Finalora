// Secondary shell pages — favorites, recent, settings (Round 56).
// Moved verbatim from js/pages.js: none is needed for homepage
// first paint, so app.js dynamically imports this module on those
// routes only (lib/load-module.js retry, same skeleton +
// generation-token race guard as long-form/Passport, prefetched on
// link hover/focus). Shared card/section helpers stay in pages.js
// (home/workspace use them) and are imported from there; every
// other import is already on the homepage graph, so a first visit
// to one of these routes downloads this file alone. It
// runtime-caches after first use (not precached, like
// pages-longform.js); Settings still lazy-loads lib/install.js.
import {el,field,selectInput,emptyState,announce} from './ui.js';
import {t,formatBytes,availableLocales,getLocale,setLocale} from './lib/i18n.js';
import {TOOLS} from './lib/registry.js';
import {prefs,storageEstimate} from './store.js';
import {toolCard,popularCards,section,para,list} from './pages.js';

export function favoritesPage(root){
  const favs=prefs.favorites.map(id=>TOOLS.find(tool=>tool.id===id)).filter(Boolean);
  root.append(el('h1',{},t('favorites.heading')),
    favs.length?el('div',{},
      el('p',{class:'hint'},t('favorites.pinned',{count:favs.length})),
      el('h2',{class:'visually-hidden'},t('favorites.heading')),
      el('div',{class:'card-grid'},favs.map(toolCard)))
      :el('div',{},emptyState(t('favorites.empty'),t('favorites.emptyHint'),
          el('a',{class:'btn primary small',href:'#/tools'},t('common.browseAllTools'))),
        section(t('home.popularHeading'),
          el('div',{class:'card-grid'},popularCards(3)))));
}
export function recentPage(root){
  const rec=prefs.recent.map(id=>TOOLS.find(tool=>tool.id===id)).filter(Boolean);
  root.append(el('h1',{},t('recent.heading')),
    rec.length?el('div',{},
      el('div',{class:'controls'},
        el('button',{class:'btn small ghost',type:'button',onclick:()=>{
          const ok=prefs.clearRecent();
          announce(t('recent.cleared')+(ok?'':t('common.saveWarningSuffix')));
          recentPageRefresh(root);}},t('recent.clear'))),
      el('h2',{class:'visually-hidden'},t('recent.heading')),
      el('div',{class:'card-grid'},rec.map(toolCard)))
      :el('div',{},emptyState(t('recent.empty'),t('recent.emptyHint'),
          el('a',{class:'btn primary small',href:'#/tools'},t('common.browseAllTools'))),
        section(t('home.popularHeading'),
          el('div',{class:'card-grid'},popularCards(3)))));
}
function recentPageRefresh(root){
  root.replaceChildren();recentPage(root);
  const heading=root.children?.[0];
  if(heading){heading.tabIndex=-1;heading.focus?.({preventScroll:true});}
}
export function settingsPage(root,applyTheme){
  const status=el('p',{class:'hint',role:'status','aria-live':'polite'});
  const saved=(msg,ok=prefs.storageOk)=>{status.textContent=
    msg+(ok?'':t('settings.saveWarningSuffix'));};
  const theme=selectInput([['auto',t('settings.themeAuto')],['light',t('settings.themeLight')],['dark',t('settings.themeDark')]],prefs.theme);
  theme.addEventListener('change',()=>{prefs.theme=theme.value;applyTheme();saved(t('settings.themeSaved'));});
  const motion=el('input',{type:'checkbox',checked:prefs.settings.reduceMotion||undefined});
  motion.addEventListener('change',()=>{prefs.settings={...prefs.settings,reduceMotion:motion.checked};
    document.documentElement.classList.toggle('reduce-motion',motion.checked);
    saved(t(motion.checked?'settings.motionSavedOn':'settings.motionSavedOff'));});
  const storageLine=el('p',{class:'hint'},t('settings.storageChecking'));
  storageEstimate().then(e=>{
    storageLine.textContent=e&&e.quota
      ?t('settings.storageUsage',{used:formatBytes(e.usage),quota:formatBytes(e.quota)})
      :t('settings.storageUnknown');
  }).catch(()=>{storageLine.textContent=t('settings.storageUnknown');});
  const clearBtn=(label,fn,confirmMsg,doneMsg)=>el('button',{class:'btn small ghost',type:'button',onclick:()=>{
    if(confirm(confirmMsg))saved(doneMsg,fn()!==false&&prefs.storageOk);}},label);
  const language=selectInput(availableLocales().map(l=>[l.code,l.label]),getLocale());
  language.disabled=availableLocales().length<2;
  language.addEventListener('change',()=>{setLocale(language.value);window.dispatchEvent(new CustomEvent('finalora:locale-change'));});
  const installBox=el('div',{},
    el('p',{class:'hint',role:'status','aria-live':'polite'},
      t('settings.installChecking')));
  const loadInstall=()=>import('./lib/install.js')
    // Resolving after leaving Settings must not mount (listener leak).
    .then(m=>{if(/^#\/?settings\/?$/.test(location.hash))m.mountInstallSection(installBox);})
    .catch(()=>{installBox.replaceChildren(el('div',{class:'controls'},
      el('p',{role:'status',class:'status warn'},
        t('settings.installLoadFailed')),
      el('button',{class:'btn small',type:'button',
        onclick:e=>{e.currentTarget.disabled=true;loadInstall();}},
        t('common.retry'))));
      announce(t('settings.installLoadFailed'));});
  loadInstall();
  root.append(el('h1',{},t('settings.heading')),
    field(t('settings.themeField'),theme,t('settings.themeHint')),
    field(t('settings.reduceMotionField'),motion),
    status,
    section(t('settings.languageHeading'),
      field(t('settings.languageField'),language,t('settings.languageBody'))),
    section(t('settings.installHeading'),
      para(t('settings.installBody')),installBox),
    section(t('settings.keyboardHeading'),list([
      t('settings.keyboard1'),t('settings.keyboard2'),t('settings.keyboard3'),t('settings.keyboard4')])),
    section(t('settings.localDataHeading'),
      para(t('settings.localDataBody')),
      storageLine,
      el('div',{class:'controls'},
        clearBtn(t('settings.clearFavorites'),()=>prefs.clearFavorites(),t('settings.confirmClearFavorites'),t('settings.favoritesCleared')),
        clearBtn(t('recent.clear'),()=>prefs.clearRecent(),t('settings.confirmClearRecent'),t('settings.recentCleared')),
        clearBtn(t('settings.reset'),()=>{
          const a=prefs.resetSettings();prefs.theme='auto';
          const ok=a&&prefs.storageOk;applyTheme();
          theme.value=prefs.theme;
          motion.checked=prefs.settings.reduceMotion;return ok;},
          t('settings.confirmReset'),t('settings.resetDone')))));
}
