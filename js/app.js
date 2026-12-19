import {el,announce,emptyState,prefetchAllowed} from './ui.js';
import {STUDIOS,TOOLS,toolById,studioById} from './lib/registry.js';
import {logoSvg,STUDIO_ICONS,themeIconSvg,searchIconSvg} from './icons.js';
import {prefs} from './store.js';
import {t,applyLocale,syncLocaleFromStorage,getLocale,useEnglishFallback} from './lib/i18n.js';
import * as pages from './pages.js';
import {loadModule} from './lib/load-module.js';
// Capture beforeinstallprompt early (missed = unreplayable).
addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();window.__finaloraInstallPrompt=e;});
addEventListener('appinstalled',()=>{
  window.__finaloraInstallPrompt=null;});
// Lazy route modules (bounded retries via loadModule).
const loadPassport=()=>loadModule(()=>import('./passport.js'));
const loadLongform=()=>loadModule(()=>import('./pages-longform.js'));
const loadSecondary=()=>loadModule(()=>import('./pages-secondary.js'));
const SECONDARY_META={favorites:['title.favorites','desc.favorites','favoritesPage'],
  recent:['title.recent','desc.recent','recentPage'],
  settings:['title.settings','desc.settings','settingsPage']};
const LONGFORM_PAGES=new Map([
  ['help',['title.help','helpPage','desc.help']],
  ['about',['title.about','aboutPage','desc.about']],
  ['privacy',['title.privacy','privacyPage','desc.privacy']],
  ['terms',['title.terms','termsPage','desc.terms']],
  ['accessibility',['title.accessibility','accessibilityPage','desc.accessibility']],
  ['open-source',['title.openSource','openSourcePage','desc.openSource']],
  ['changelog',['title.changelog','changelogPage','desc.changelog']],
  ['roadmap',['title.roadmap','roadmapPage','desc.roadmap']],
]);

const main=document.getElementById('main');
const dock=document.getElementById('dock');
const themeBtn=document.getElementById('theme-toggle');
const isMac=/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||'');
document.getElementById('logo').innerHTML=logoSvg(38); // static authored SVG
document.getElementById('theme-icon').innerHTML=themeIconSvg;
document.getElementById('command-open-icon').innerHTML=searchIconSvg;
if(isMac)document.getElementById('command-kbd').textContent='⌘K';

// Dock scroll-state (Round 67): dim/shrink while actively scrolling so
// mid-page text stays readable; CSS restores on hover/focus-within and
// handles reduced-motion/forced-colours. Class removed ~180ms after
// the last scroll event (scroll stop) and when tab hidden.
let scrollIdleTimer=0;
window.addEventListener('scroll',()=>{
  document.documentElement.classList.add('is-scrolling');
  clearTimeout(scrollIdleTimer);
  scrollIdleTimer=setTimeout(()=>
    document.documentElement.classList.remove('is-scrolling'),180);
},{passive:true});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    clearTimeout(scrollIdleTimer);
    document.documentElement.classList.remove('is-scrolling');}});

// Theme: auto -> light -> dark, persisted, announced.
const THEME_ORDER=['auto','light','dark'];
const THEME_KEYS={auto:'theme.auto',light:'theme.light',dark:'theme.dark'};
const themeLabel=v=>t(THEME_KEYS[v]||THEME_KEYS.auto);
function applyTheme(){
  const theme=prefs.theme;
  const dark=theme==='dark'||(theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.documentElement.classList.toggle('reduce-motion',!!prefs.settings.reduceMotion);
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.content=dark?'#0e1219':'#f7f4ee'); // == --bg tokens
  const next=THEME_ORDER[(THEME_ORDER.indexOf(theme)+1)%THEME_ORDER.length];
  document.getElementById('theme-label').textContent=t('theme.label',{theme:themeLabel(theme)});
  themeBtn.setAttribute('aria-label',t('theme.aria',{current:themeLabel(theme),next:themeLabel(next)}));
}
{const mq=matchMedia('(prefers-color-scheme: dark)');
 if(mq.addEventListener)mq.addEventListener('change',applyTheme);
 else mq.addListener?.(applyTheme);} // older Safari: no addEventListener on MQL
function cycleTheme(){
  const next=THEME_ORDER[(THEME_ORDER.indexOf(prefs.theme)+1)%THEME_ORDER.length];
  prefs.theme=next;applyTheme();
  announce(t(prefs.storageOk?'theme.announce':'theme.announceUnsaved',{theme:themeLabel(next)}));
}
themeBtn.addEventListener('click',cycleTheme);
// Cross-tab sync + throttled stale-data notice.
let ctAt=0;
const ctNotice=kind=>{const now=Date.now(),h=location.hash;
  if(now-ctAt>=15000&&((kind==='projects'&&h.startsWith('#/workspace'))
    ||(kind!=='projects'&&h.startsWith('#/settings')))){
    ctAt=now;announce(t('storage.crossTabNotice'));}};
window.addEventListener('storage',e=>{
  if(!e.key){ // localStorage.clear() in another tab: key is null, not absent news
    applyTheme();
    if(/^#\/(favorites|recent)/.test(location.hash))routeSafe();
    ctNotice('projects');
    return;
  }
  if(!e.key.startsWith('finalora:'))return;
  if(e.key==='finalora:locale'){syncLocaleFromStorage(false);refreshLocaleSafe();return;}
  applyTheme();
  if(['finalora:favorites','finalora:recent'].includes(e.key)&&/^#\/(favorites|recent)/.test(location.hash))routeSafe();
  else if(/finalora:(projects-|theme|settings|favorites|recent)/.test(e.key))
    ctNotice(e.key.includes('projects-')?'projects':'settings');
});

// Offline/online banner: loaded tools work locally; say what
// needs a connection. Clears dock; dismissible (320px).
let netWasOffline=false,netBanner=null,netBannerText=null,netDismissBtn=null;
function showOffline(){
  netWasOffline=true;
  if(netBanner){netBannerText.textContent=t('net.offline');
    netDismissBtn.textContent=t('common.dismiss');return;}
  netBannerText=el('span',{role:'status','aria-live':'polite'},t('net.offline'));
  netDismissBtn=el('button',{class:'btn ghost',type:'button',
    onclick:()=>{netBanner.remove();netBanner=null;
      main.focus({preventScroll:true});}},t('common.dismiss'));
  netBanner=el('div',{id:'net-offline-notice',
    class:'status info toast'},
    netBannerText,netDismissBtn);
  document.body.append(netBanner);
}
addEventListener('offline',showOffline);
addEventListener('online',()=>{if(!netWasOffline)return;
  netWasOffline=false;netBanner?.remove();netBanner=null;
  announce(t('net.online'));});
if(navigator.onLine===false)showOffline();

// Locale gate: English sync; others load lazy shell first.
let localeGen=0,localeReady=false;
async function refreshLocale(){
  const gen=++localeGen,code=getLocale();
  let localeFailed=false;
  if(code!=='en'){
    const ok=await import('./lib/i18n-locale-loader.js')
      .then(m=>m.ensureLocaleCatalogues(code)).catch(()=>false);
    if(gen!==localeGen)return;
    if(!ok){useEnglishFallback();localeFailed=true;}
  }
  localeReady=true;
  applyLocale();applyTheme();buildDock();routeSafe();
  if(netBanner)showOffline(); // re-text in the settled locale
  // Silent English fallback left the user guessing; name the fix.
  if(localeFailed)announce(t('locale.loadFailed'));
}
const refreshLocaleSafe=()=>refreshLocale()
  .catch(()=>announce(t('router.somethingWrongBody')));
window.addEventListener('finalora:locale-change',refreshLocaleSafe);
// Skip link must not become a hash route (#main would 404 in the router).
document.querySelector('.skip-link')?.addEventListener('click',e=>{
  e.preventDefault();main.focus({preventScroll:true});main.scrollIntoView();
});

// Command Dock: roving tabindex + arrows/type-ahead.
const dockItems=[];
function buildDock(){
  dockItems.length=0; // rebuild-safe
  const mk=(href,label,short,studioId,iconHtml)=>{
    const icon=el('span',{class:'dock-icon','aria-hidden':'true'});
    if(iconHtml)icon.innerHTML=iconHtml;else icon.textContent='✦';
    const a=el('a',{class:'dock-item',href,
      'aria-label':label,tabindex:-1,dataset:{dock:href,studio:studioId}},icon,el('span',{class:'dock-label'},short));
    dockItems.push(a);return a;
  };
  dock.replaceChildren(
    ...STUDIOS.map(s=>mk(`#/studio/${s.id}`,s.name,t(`studio.${s.id}.short`),s.id,STUDIO_ICONS[s.id])),
    mk('#/passport',t('dock.passport'),t('dock.passportShort'),'passport',null));
  dockItems[dockItems.length-1].classList.add('dock-passport');
}
function updateDock(activeHref){
  let tabbable=null;
  for(const a of dockItems){
    const active=a.dataset.dock===activeHref;
    a.classList.toggle('active',active);
    if(active){a.setAttribute('aria-current','page');tabbable=a;}
    else a.removeAttribute('aria-current');
    a.tabIndex=-1;
  }
  (tabbable||dockItems[0]).tabIndex=0;
}
dock.addEventListener('keydown',e=>{
  const i=dockItems.indexOf(document.activeElement);if(i<0)return;
  let next=null;
  const rtl=document.documentElement.dir==='rtl';
  if(e.key==='ArrowDown'||e.key===(rtl?'ArrowLeft':'ArrowRight'))next=(i+1)%dockItems.length;
  else if(e.key==='ArrowUp'||e.key===(rtl?'ArrowRight':'ArrowLeft'))next=(i-1+dockItems.length)%dockItems.length;
  else if(e.key==='Home')next=0;
  else if(e.key==='End')next=dockItems.length-1;
  else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    const start=dockItems.findIndex((a,j)=>j>i&&a.getAttribute('aria-label').toLowerCase().startsWith(e.key.toLowerCase()));
    next=start>=0?start:dockItems.findIndex(a=>a.getAttribute('aria-label').toLowerCase().startsWith(e.key.toLowerCase()));
    if(next<0)return;
  }else return;
  e.preventDefault();
  dockItems.forEach(a=>a.tabIndex=-1);dockItems[next].tabIndex=0;dockItems[next].focus();
});
dock.addEventListener('click',e=>{
  const a=e.target.closest?.('.dock-item');
  if(a&&location.hash===a.getAttribute('href')){
    e.preventDefault();window.scrollTo({top:0,behavior:'instant'});}
});
dock.addEventListener('focusin',e=>{
  const a=e.target.closest?.('.dock-item');if(!a)return;
  dockItems.forEach(x=>x.tabIndex=x===a?0:-1);
});

// Command center (Ctrl/Cmd+K): lazy chunk (Round 56 split —
// js/command-center.js holds the catalogue/grouping/keyboard code;
// it is not needed for first paint). First open shows an honest
// loading state in the dialog; failure names the connection and
// offers in-place Retry (loadModule bounded retries underneath).
// Hover/focus on Search prefetches, gated like studio prefetch.
const dialog=document.getElementById('command-center');
// First Escape must close, not just clear the type=search query.
dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&dialog.open){e.preventDefault();dialog.close();}
});
let command=null,commandLoad=null,commandFrom=null,commandGen=0;
function ensureCommand(){
  commandLoad??=loadModule(()=>import('./command-center.js'))
    .then(m=>command=m.createCommandCenter({themeLabel,cycleTheme,applyTheme,
      navigate:href=>{if(location.hash===href)routeSafe();else location.hash=href;}}))
    .catch(err=>{commandLoad=null;throw err;}); // failure not cached: Retry refetches
  return commandLoad;
}
function startCommand(){
  const input=document.getElementById('command-input');
  const results=document.getElementById('command-results');
  document.getElementById('command-count').textContent='';
  results.replaceChildren(el('p',{class:'hint',role:'status'},
    t('common.loading')));
  const gen=++commandGen; // slow-link escalation, like lazy routes
  const slow=setTimeout(()=>{if(gen===commandGen&&dialog.open&&!command)
    results.append(el('p',{class:'hint',role:'status'},
      t('common.loadingSlow')));},4000);
  ensureCommand().then(c=>{
    clearTimeout(slow);
    // Closed while loading: stay closed; next open is instant.
    if(dialog.open)c.open({alreadyOpen:true,lastFocused:commandFrom,
      query:input.value});
  }).catch(()=>{
    clearTimeout(slow);
    if(!dialog.open)return;
    const failed=emptyState(t('router.loadFailed'),t('tool.loadFailedHint'),
      el('button',{class:'btn primary',type:'button',
        onclick:e=>{e.currentTarget.disabled=true;startCommand();}},
        t('common.retry')));
    failed.classList.add('error-state');
    failed.setAttribute('role','alert');
    results.replaceChildren(failed);
    announce(t('router.loadFailed'));
  });
}
function openCommand(){
  if(command){command.open();return;}
  if(dialog.open){dialog.close();return;} // toggle while loading/failed
  commandFrom=document.activeElement;
  document.getElementById('command-input').value='';
  dialog.showModal();
  document.getElementById('command-input').focus();
  startCommand();
}
const commandBtn=document.getElementById('command-open');
commandBtn.addEventListener('click',openCommand);
for(const evt of ['mouseover','focus'])
  commandBtn.addEventListener(evt,()=>{
    if(!command&&prefetchAllowed(navigator.connection))
      ensureCommand().catch(()=>{}); // failure surfaces on open, not hover
  },{passive:true});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&typeof e.key==='string'&&e.key.toLowerCase()==='k'){
    e.preventDefault();openCommand();
  }
});

// --- Tool loading: lazy per studio, prefetched.
const loaders={
  video:()=>loadModule(()=>import('./tools/video.js')).then(m=>m.videoTools),
  image:()=>loadModule(()=>import('./tools/image.js')).then(m=>m.imageTools),
  audio:()=>loadModule(()=>import('./tools/audio.js')).then(m=>m.audioTools),
  caption:()=>loadModule(()=>import('./tools/caption.js')).then(m=>m.captionTools),
  document:()=>loadModule(()=>import('./tools/document.js')).then(m=>m.documentTools),
  delivery:()=>loadModule(()=>import('./tools/delivery.js')).then(m=>m.deliveryTools),
};
const prefetched=new Set();
const prefetch=(key,load)=>{if(prefetched.has(key))return;
  // Data Saver/2g: no hover-guess spend; key unmarked for retry.
  if(!prefetchAllowed(navigator.connection))return;
  prefetched.add(key);load().catch(()=>prefetched.delete(key));};
const prefetchStudio=id=>{if(loaders[id])prefetch(id,loaders[id]);};
for(const evt of ['mouseover','focusin']){
  document.addEventListener(evt,e=>{
    const a=e.target.closest?.('a[href^="#/"]');if(!a)return;
    const [,kind,arg]=a.getAttribute('href').split('/');
    if(kind==='passport'||kind==='projects'){prefetch('passport',loadPassport);return;}
    if(LONGFORM_PAGES.has(kind)){prefetch('longform',loadLongform);return;}
    if(['favorites','recent','settings'].includes(kind)){prefetch('secondary',loadSecondary);return;}
    if(kind==='studio'||kind==='tool')
      prefetchStudio(kind==='studio'?arg:toolById((arg||'').toUpperCase())?.studio);
  },{passive:true});
}
async function toolPage(root,tool,isCurrent,onFirstPaint){
  const studio=studioById(tool.studio)||{id:tool.studio,name:t('tool.studioFallback'),accent:'#b3541e'};
  const fav=prefs.isFavorite(tool.id);
  const starName=isFav=>`${t(isFav?'common.favorited':'common.addToFavorites')}: ${tool.name}`;
  const star=el('button',{type:'button',class:'btn ghost','aria-pressed':String(fav),
    'aria-label':starName(fav),
    onclick:()=>{const now=prefs.toggleFavorite(tool.id);
      star.setAttribute('aria-pressed',String(now));
      star.setAttribute('aria-label',starName(now));
      star.textContent=t(now?'common.favorited':'common.addToFavorites');
      announce(t(now?'common.addedToFavorites':'common.removedFromFavorites',{name:tool.name})
        +(prefs.storageOk?'':t('common.saveWarningSuffix')));}},
    t(fav?'common.favorited':'common.addToFavorites'));
  const mount=el('div',{class:'tool-mount','aria-busy':'true',dataset:{studio:tool.studio}},
    el('p',{class:'visually-hidden',role:'status'},t('common.loadingTool')),
    el('div',{class:'skeleton','aria-hidden':'true'},
      el('div',{class:'skeleton-bar w60'}),el('div',{class:'skeleton-bar'}),
      el('div',{class:'skeleton-bar w40'}),el('div',{class:'skeleton-block'})));
  const related=TOOLS.filter(x=>x.studio===tool.studio&&x.id!==tool.id).slice(0,3);
  root.append(
    el('nav',{class:'breadcrumb','aria-label':t('tool.breadcrumbAria')},
      el('ol',{},
        el('li',{},el('a',{href:'#/tools'},t('nav.allTools'))),
        el('li',{},el('a',{href:`#/studio/${studio.id}`},studio.name)),
        el('li',{'aria-current':'page'},tool.id))),
    el('div',{class:'tool-head',dataset:{studio:studio.id}},
      el('div',{},el('p',{class:'eyebrow'},`${tool.id} · ${studio.name}`),el('h1',{},tool.name),
        el('p',{},tool.desc),
        el('p',{class:'hint'},t('tool.formatsLine',{formats:tool.formats,limit:tool.limitLabel}))),
      star),
    mount,
    related.length?el('section',{class:'page-section related-tools'},
      el('h2',{},t('tool.moreIn',{studio:studio.name})),
      el('div',{class:'card-grid'},related.map(pages.toolCard))):null);
  onFirstPaint?.();slowLoadNotice(mount);
  try{
    const tools=await loaders[tool.studio]();
    if(!isCurrent())return;
    if(typeof tools?.[tool.id]!=='function')throw new Error('tool-missing');
    mount.replaceChildren();mount.removeAttribute('aria-busy');
    // h2 scaffold: tool templates use h3.
    mount.append(el('h2',{class:'visually-hidden'},`${tool.name} — ${t('title.workspace')}`));
    tools[tool.id](mount,tool);
    prefs.pushRecent(tool.id);
  }catch(err){
    if(!isCurrent())return;
    mount.removeAttribute('aria-busy');
    mount.replaceChildren(emptyState(t('tool.loadFailed'),t('tool.loadFailedHint'),
      el('button',{class:'btn primary',type:'button',onclick:()=>routeSafe()},t('common.retry')),
      el('a',{class:'btn',href:`#/studio/${studio.id}`},t('tool.backTo',{studio:studio.name}))));
    mount.firstChild.classList.add('error-state');
    // Async failure alerts on insertion.
    mount.firstChild.setAttribute('role','alert');
  }
}

// --- Router: generation token + detached root.
let routeGen=0,firstRoute=true,lastHash=location.hash,backNav=false;
const scrollMemory=new Map();
window.addEventListener('popstate',()=>{backNav=true;});
// Per-route metadata; canonical stays base.
const CANONICAL=document.querySelector('link[rel="canonical"]')?.href
  ||location.href.split('#')[0];
function updateMeta(page,description){
  const title=page?t('meta.titleWithPage',{page}):t('meta.title');
  const desc=description||(page?`${page} — ${t('meta.ogDescription')}`:t('meta.description'));
  document.title=title;
  for(const [sel,val] of [['meta[name="description"]',desc],
    ['meta[property="og:title"]',title],['meta[property="og:description"]',desc],
    ['meta[property="og:url"]',CANONICAL],['meta[name="twitter:title"]',title],
    ['meta[name="twitter:description"]',desc]]){
    const m=document.querySelector(sel);if(m)m.content=val;
  }
  const canonical=document.querySelector('link[rel="canonical"]');
  if(canonical)canonical.href=CANONICAL;
  return title;
}
function setTitle(page,description){return updateMeta(page,description);}
// Slow-link escalation at 4s (shimmer alone reads as stuck);
// connected+busy guard self-clears on success/failure/supersede.
function slowLoadNotice(mount){
  setTimeout(()=>{if(mount.isConnected
      &&mount.getAttribute('aria-busy')==='true')
    mount.append(el('p',{class:'hint',role:'status'},
      t('common.loadingSlow')));},4000);
}
// Loading skeleton for lazy routes.
function loadingSkeleton(root){
  const loadingLabel=t('common.loading');
  const wrap=el('div',{class:'tool-mount','aria-busy':'true'},
    el('p',{class:'visually-hidden',role:'status'},
      loadingLabel==='common.loading'?'Loading…':loadingLabel),
    el('div',{class:'skeleton','aria-hidden':'true'},
      el('div',{class:'skeleton-bar w60'}),el('div',{class:'skeleton-bar'}),
      el('div',{class:'skeleton-bar w40'}),el('div',{class:'skeleton-block'})));
  root.append(wrap);slowLoadNotice(wrap);
}
function notFound(root,raw){
  root.append(el('h1',{},t('router.notFound')),
    el('p',{},t('router.notFoundBody')),
    raw?el('p',{class:'hint'},t('router.requested')+' ',el('code',{},raw.slice(0,120))):null,
    el('div',{class:'controls'},el('a',{class:'btn primary',href:'#/'},t('common.home')),
      el('a',{class:'btn',href:'#/tools'},t('nav.allTools')),
      el('button',{class:'btn',type:'button',onclick:openCommand},t('router.searchShortcut'))));
  return t('router.notFound');
}
async function route(){
  const rawHash=location.hash;
  // Skip-link target: focus only.
  if(rawHash==='#main'&&!firstRoute){main.focus({preventScroll:true});return;}
  // Let tools stop recorders/players before replacement.
  window.dispatchEvent(new CustomEvent('finalora:cleanup'));
  const gen=++routeGen;
  const isCurrent=()=>gen===routeGen;
  scrollMemory.set(lastHash,window.scrollY);
  while(scrollMemory.size>50)scrollMemory.delete(scrollMemory.keys().next().value);
  lastHash=rawHash;
  let segments=[];
  if(rawHash!=='#main'){
    try{segments=rawHash.replace(/^#\/?/,'').split('/').filter(Boolean).map(decodeURIComponent);}
    catch{segments=['__bad__'];}
  }
  // Route names case-insensitive; project id keeps case.
  const head=segments[0]?.toLowerCase();
  const arg=segments[1];
  const studioArg=head==='studio'?arg?.toLowerCase():arg;
  const extra=segments.length>2;
  const tool=head==='tool'?toolById((arg||'').toUpperCase()):null;
  updateDock(head==='studio'?`#/studio/${studioArg}`:tool?`#/studio/${tool.studio}`:head==='passport'?'#/passport':null);
  document.querySelectorAll('.top-nav a').forEach(a=>{
    const active=a.getAttribute('href')===`#/${head}`;
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  const root=el('div',{class:'page',dataset:{studio:
    head==='studio'?studioArg:tool?tool.studio:head==='passport'?'passport':''}});
  main.setAttribute('aria-busy','true');
  let title='';
  let firstPaintResolve;const firstPaint=new Promise(r=>firstPaintResolve=r);
  // Render detached; swap when ready.
  let loadFailed=false; // lazy chunk failed (vs page code threw)
  const render=(async()=>{
    try{
      if(extra)title=setTitle(notFound(root,rawHash));
      else switch(head){
        case '': case undefined: title=setTitle('');pages.homePage(root);break;
        case 'workspace': title=setTitle(t('title.workspace'),t('desc.workspace'));await pages.workspacePage(root);break;
        case 'tools': title=setTitle(t('title.allTools'),t('search.allToolsIntro',{count:TOOLS.length}));pages.allToolsPage(root);break;
        case 'studio':{const s=studioById(studioArg);
          title=s?(setTitle(s.name,s.desc),pages.studioPage(root,s),s.name):(setTitle(t('router.notFound')),notFound(root,rawHash));break;}
        case 'tool': title=tool?(setTitle(`${tool.name} (${tool.id})`,tool.desc),await toolPage(root,tool,isCurrent,firstPaintResolve),tool.name)
          :(setTitle(t('router.notFound')),notFound(root,rawHash));break;
        case 'passport': case 'projects':{
          title=setTitle(t(head==='passport'?'title.passport':'title.projects'),t(head==='passport'?'desc.passport':'desc.projects'));
          loadingSkeleton(root);
          firstPaintResolve();
          const mod=await loadPassport()
            .catch(e=>{loadFailed=true;throw e;});
          if(!isCurrent())break; // superseded while loading: render nothing stale
          root.replaceChildren();
          if(head==='passport')await mod.renderPassport(root,arg||undefined);
          else await mod.renderProjects(root);
          break;}
        case 'favorites': case 'recent': case 'settings':{
          // Lazy secondary pages (R56): skeleton + race guard +
          // honest load-failed error, same as long-form below.
          title=setTitle(t(SECONDARY_META[head][0]),t(SECONDARY_META[head][1]));
          loadingSkeleton(root);firstPaintResolve();
          const mod=await loadSecondary()
            .catch(e=>{loadFailed=true;throw e;});
          if(!isCurrent())break;
          root.replaceChildren();
          mod[SECONDARY_META[head][2]](root,applyTheme);break;}
        case 'help': case 'about': case 'privacy': case 'terms':
        case 'accessibility': case 'open-source': case 'changelog':
        case 'roadmap':{
          const [titleKey,fn,descKey]=LONGFORM_PAGES.get(head);
          title=setTitle(t(titleKey),descKey?t(descKey):undefined);
          loadingSkeleton(root);firstPaintResolve();
          const mod=await loadLongform()
            .catch(e=>{loadFailed=true;throw e;});
          if(!isCurrent())break; // superseded while loading: render nothing stale
          root.replaceChildren();
          mod[fn](root);
          break;}
        default: title=setTitle(t('router.notFound'));notFound(root,rawHash);
      }
    }catch(err){
      // Lazy-chunk failure: name connection+retry, like tool loads.
      const head=loadFailed?'router.loadFailed':'router.somethingWrongHeading';
      if(isCurrent())title=setTitle(t(head));
      root.replaceChildren(
        el('h1',{class:'visually-hidden'},t(head)),
        emptyState(t(head),
          t(loadFailed?'tool.loadFailedHint':'router.somethingWrongBody'),
        el('button',{class:'btn primary',type:'button',onclick:()=>routeSafe()},t('common.retry')),
        el('a',{class:'btn',href:'#/'},t('common.home'))));
      root.lastChild.classList.add('error-state');
      root.lastChild.setAttribute('role','alert');
    }
  })();
  let renderSettled=false;
  render.finally(()=>{renderSettled=true;});
  await Promise.race([render,firstPaint,new Promise(r=>setTimeout(r,300))]);
  if(!isCurrent())return;
  const restore=backNav?scrollMemory.get(rawHash):undefined;
  backNav=false;
  // Swap guard: transition callbacks may be stale.
  const swap=()=>{if(!isCurrent())return;main.replaceChildren(root);
    // Instant, not CSS-smooth: animated route scroll left headings under the dock.
    window.scrollTo({top:restore??0,left:0,behavior:'instant'});};
  const motionOk=!matchMedia('(prefers-reduced-motion: reduce)').matches
    &&!document.documentElement.classList.contains('reduce-motion');
  if(!firstRoute&&motionOk&&typeof document.startViewTransition==='function'){
    try{await document.startViewTransition(swap).updateCallbackDone;}
    catch{swap();}
  }else swap();
  if(!isCurrent())return;
  const pendingAtSwap=!renderSettled,wasFirstRoute=firstRoute;
  render.finally(()=>{
    if(!isCurrent())return;
    main.removeAttribute('aria-busy');
    if(pendingAtSwap&&!wasFirstRoute)announce(title||document.title);
  });
  if(firstRoute){firstRoute=false;}
  // Pending lazy route: completion handler announces the title
  // once; announcing here too made SRs hear it twice.
  else{main.focus({preventScroll:true});
    if(!pendingAtSwap)announce(title||document.title);}
}
const routeSafe=()=>route().catch(()=>announce(t('router.somethingWrongBody')));
window.addEventListener('hashchange',()=>{if(localeReady)routeSafe();});
refreshLocaleSafe(); // boot

// --- Offline SW: guarded; updates never forced.
if('serviceWorker' in navigator&&window.isSecureContext
    &&/^https?:$/.test(location.protocol)){
  let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloading)return;reloading=true;location.reload();
  });
  const showUpdateNotice=worker=>{
    if(document.getElementById('sw-update-notice'))return;
    // Live region wraps the message only, never the buttons.
    const notice=el('div',{id:'sw-update-notice',
      class:'status info toast'},
      el('span',{role:'status','aria-live':'polite'},t('update.ready')),
      el('button',{class:'btn primary',type:'button',
        onclick:()=>worker.postMessage({type:'SKIP_WAITING'})},t('update.reloadNow')),
      el('button',{class:'btn ghost',type:'button',
        onclick:()=>{notice.remove();main.focus({preventScroll:true});}},t('update.later')));
    document.body.append(notice);
  };
  navigator.serviceWorker.register('sw.js').then(registration=>{
    if(registration.waiting&&navigator.serviceWorker.controller)
      showUpdateNotice(registration.waiting);
    registration.addEventListener('updatefound',()=>{
      const worker=registration.installing;
      if(!worker)return;
      worker.addEventListener('statechange',()=>{
        if(worker.state==='installed'&&navigator.serviceWorker.controller)
          showUpdateNotice(worker);
      });
    });
  }).catch(()=>{/* offline support unavailable here; app unaffected */});
}
