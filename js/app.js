import {el} from './ui.js';
import {STUDIOS,TOOLS,toolById,studioById} from './lib/registry.js';
import {logoSvg,STUDIO_ICONS} from './icons.js';
import {prefs} from './store.js';
import * as pages from './pages.js';
import {renderPassport,renderProjects} from './passport.js';

const main=document.getElementById('main');
const dock=document.getElementById('dock');
const applyTheme=()=>{
  const t=prefs.theme;
  const dark=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.documentElement.classList.toggle('reduce-motion',!!prefs.settings.reduceMotion);
};
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',applyTheme);
document.getElementById('logo').innerHTML=logoSvg(38); // static authored SVG

// Creative Command Dock
function buildDock(activeStudio){
  dock.replaceChildren(...STUDIOS.map(s=>{
    const icon=el('span',{class:'dock-icon','aria-hidden':'true'});
    icon.innerHTML=STUDIO_ICONS[s.id];
    return el('a',{class:'dock-item'+(activeStudio===s.id?' active':''),href:`#/studio/${s.id}`,
      style:`--accent:${s.accent}`,'aria-label':s.name,
      'aria-current':activeStudio===s.id?'page':undefined},icon,el('span',{class:'dock-label'},s.name.replace(' Studio','').replace(' Lab','')));
  }),
  el('a',{class:'dock-item dock-passport',href:'#/passport','aria-label':'Publishing Passport'},
    el('span',{class:'dock-icon','aria-hidden':'true'},'✦'),el('span',{class:'dock-label'},'Passport')));
}
dock.addEventListener('keydown',e=>{
  if(!['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key))return;
  const items=[...dock.querySelectorAll('.dock-item')];
  const i=items.indexOf(document.activeElement);if(i<0)return;
  e.preventDefault();
  const next=(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+items.length)%items.length;
  items[next].focus();
});

// Command center (Ctrl/Cmd+K)
const dialog=document.getElementById('command-center');
const cmdInput=document.getElementById('command-input');
const cmdResults=document.getElementById('command-results');
function commandItems(q){
  const items=[
    ...TOOLS.map(t=>({label:`${t.id} · ${t.name}`,hint:studioById(t.studio).name,href:`#/tool/${t.id}`,
      hay:(t.id+' '+t.name+' '+t.keywords).toLowerCase()})),
    ...STUDIOS.map(s=>({label:s.name,hint:'Studio',href:`#/studio/${s.id}`,hay:s.name.toLowerCase()})),
    {label:'Publishing Passport',hint:'Flagship',href:'#/passport',hay:'passport publish check'},
    {label:'Workspace',hint:'Page',href:'#/workspace',hay:'workspace project'},
    {label:'All Tools',hint:'Page',href:'#/tools',hay:'all tools search'},
    {label:'Favorites',hint:'Page',href:'#/favorites',hay:'favorites starred'},
    {label:'Recent Activity',hint:'Page',href:'#/recent',hay:'recent history'},
    {label:'Projects & backups',hint:'Page',href:'#/projects',hay:'projects backup import export'},
    {label:'Settings — switch theme',hint:'Page',href:'#/settings',hay:'settings theme dark light'},
    {label:'Help Center',hint:'Docs',href:'#/help',hay:'help documentation'},
  ];
  if(!q)return [...prefs.recent.slice(0,4).map(id=>items.find(i=>i.href===`#/tool/${id}`)).filter(Boolean),
    ...prefs.favorites.slice(0,4).map(id=>items.find(i=>i.href===`#/tool/${id}`)).filter(Boolean),
    ...items.slice(0,6)];
  return items.filter(i=>i.hay.includes(q)||i.label.toLowerCase().includes(q)).slice(0,14);
}
function renderCommands(){
  const q=cmdInput.value.trim().toLowerCase();
  const items=commandItems(q);
  cmdResults.replaceChildren(...(items.length?items.map((item,i)=>
    el('a',{class:'command-item',href:item.href,role:'option',tabindex:-1,
      onclick:()=>dialog.close()},el('span',{},item.label),el('span',{class:'hint'},item.hint)))
    :[el('p',{class:'hint'},'No matches.')]));
}
cmdInput.addEventListener('input',renderCommands);
cmdInput.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();cmdResults.querySelector('.command-item')?.focus();}
  if(e.key==='Enter'){const first=cmdResults.querySelector('.command-item');
    if(first){dialog.close();location.hash=first.getAttribute('href');}}
});
cmdResults.addEventListener('keydown',e=>{
  const items=[...cmdResults.querySelectorAll('.command-item')];
  const i=items.indexOf(document.activeElement);
  if(e.key==='ArrowDown'&&i<items.length-1){e.preventDefault();items[i+1].focus();}
  if(e.key==='ArrowUp'){e.preventDefault();(i>0?items[i-1]:cmdInput).focus();}
});
function openCommand(){renderCommands();dialog.showModal();cmdInput.value='';renderCommands();cmdInput.focus();}
document.getElementById('command-open').addEventListener('click',openCommand);
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCommand();}
});
document.getElementById('theme-toggle').addEventListener('click',()=>{
  prefs.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme();});

// Tool loading (lazy per studio — homepage stays light)
const loaders={
  video:()=>import('./tools/video.js').then(m=>m.videoTools),
  image:()=>import('./tools/image.js').then(m=>m.imageTools),
  audio:()=>import('./tools/audio.js').then(m=>m.audioTools),
  caption:()=>import('./tools/caption.js').then(m=>m.captionTools),
  document:()=>import('./tools/document.js').then(m=>m.documentTools),
  delivery:()=>import('./tools/delivery.js').then(m=>m.deliveryTools),
};
async function toolPage(tool){
  const studio=studioById(tool.studio);
  prefs.pushRecent(tool.id);
  const fav=prefs.isFavorite(tool.id);
  const star=el('button',{class:'btn ghost','aria-pressed':String(fav),
    onclick:()=>{const now=prefs.toggleFavorite(tool.id);
      star.setAttribute('aria-pressed',String(now));
      star.textContent=now?'★ Favorited':'☆ Add to favorites';}},
    fav?'★ Favorited':'☆ Add to favorites');
  const mount=el('div',{class:'tool-mount'},el('p',{class:'hint'},'Loading tool…'));
  main.replaceChildren(
    el('nav',{class:'breadcrumb','aria-label':'Breadcrumb'},
      el('a',{href:'#/tools'},'All Tools'),' / ',
      el('a',{href:`#/studio/${studio.id}`},studio.name),' / ',tool.id),
    el('div',{class:'tool-head',style:`--accent:${studio.accent}`},
      el('div',{},el('p',{class:'eyebrow'},`${tool.id} · ${studio.name}`),el('h1',{},tool.name),
        el('p',{},tool.desc),
        el('p',{class:'hint'},`Formats: ${tool.formats} · Limit: ${tool.limitMB} MB per file · Processed on this device; nothing is uploaded.`)),
      star),
    mount);
  document.title=`${tool.name} (${tool.id}) — Finalora`;
  try{const tools=await loaders[tool.studio]();mount.replaceChildren();tools[tool.id](mount,tool);}
  catch(e){mount.replaceChildren(el('p',{class:'status error'},
    'This tool failed to load. Check your connection and refresh — your files were not sent anywhere.'));}
}
function setTitle(t){document.title=t?`${t} — Finalora`:'Finalora — Create. Refine. Deliver.';}
async function route(){
  const hash=location.hash.replace(/^#\/?/,'');
  const [head,arg]=hash.split('/');
  buildDock(head==='studio'?arg:head==='tool'?toolById(arg)?.studio:null);
  main.replaceChildren();window.scrollTo(0,0);
  const page=(title,fn,...a)=>{setTitle(title);fn(main,...a);};
  switch(head){
    case '': case undefined: setTitle('');pages.homePage(main);break;
    case 'workspace': setTitle('Workspace');await pages.workspacePage(main);break;
    case 'tools': page('All Tools',pages.allToolsPage);break;
    case 'studio':{const s=studioById(arg);
      s?page(s.name,pages.studioPage,s):notFound();break;}
    case 'tool':{const t=toolById((arg||'').toUpperCase());
      t?await toolPage(t):notFound();break;}
    case 'passport': setTitle('Publishing Passport');await renderPassport(main);break;
    case 'projects': setTitle('Projects');await renderProjects(main);break;
    case 'favorites': page('Favorites',pages.favoritesPage);break;
    case 'recent': page('Recent Activity',pages.recentPage);break;
    case 'settings': page('Settings',pages.settingsPage,applyTheme);break;
    case 'help': page('Help Center',pages.helpPage);break;
    case 'about': page('About',pages.aboutPage);break;
    case 'privacy': page('Privacy Policy',pages.privacyPage);break;
    case 'terms': page('Terms of Use',pages.termsPage);break;
    case 'accessibility': page('Accessibility',pages.accessibilityPage);break;
    case 'open-source': page('Open-source documentation',pages.openSourcePage);break;
    case 'changelog': page('Changelog',pages.changelogPage);break;
    case 'roadmap': page('Roadmap',pages.roadmapPage);break;
    default: notFound();
  }
  main.focus({preventScroll:true});
}
function notFound(){
  setTitle('Page not found');
  main.replaceChildren(el('h1',{},'Page not found'),
    el('p',{},'That route does not exist in Finalora.'),
    el('div',{class:'controls'},el('a',{class:'btn primary',href:'#/'},'Home'),
      el('a',{class:'btn',href:'#/tools'},'All Tools')));
}
window.addEventListener('hashchange',route);
route();
