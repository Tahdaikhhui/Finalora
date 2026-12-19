import {el,field,selectInput,emptyState,announce,captureFocus,restoreFocus} from './ui.js';
import {t,formatBytes,formatDateTime,getLocale} from './lib/i18n.js';
import {STUDIOS,TOOLS,toolsOfStudio,studioById} from './lib/registry.js';
import {STUDIO_ICONS} from './icons.js';
import {prefs,projects,storageEstimate} from './store.js';
import {WORKFLOW_PRESETS,PRESET_VERSION} from './lib/presets.js';
// Home/studio/all-tools/workspace only (homepage graph).
// Favorites/recent/settings: lazy js/pages-secondary.js (R56).

const favLabel=(fav,name)=>t(fav?'common.removeFavoriteAria':'common.addFavoriteAria',{name});
export function toolCard(tool){
  if(!tool)return null;
  const studio=studioById(tool.studio)||{name:t('tool.studioFallback'),accent:'#b3541e'};
  const fav=prefs.isFavorite(tool.id);
  const star=el('button',{type:'button',class:'fav-btn','aria-pressed':String(fav),
    'aria-label':favLabel(fav,tool.name),
    onclick:e=>{e.preventDefault();const now=prefs.toggleFavorite(tool.id);
      star.setAttribute('aria-pressed',String(now));
      star.setAttribute('aria-label',favLabel(now,tool.name));
      star.textContent=now?'★':'☆';
      announce(t(now?'common.addedToFavorites':'common.removedFromFavorites',{name:tool.name})
        +(prefs.storageOk?'':t('common.saveWarningSuffix')));}},
    fav?'★':'☆');
  return el('article',{class:'tool-card',dataset:{studio:tool.studio}},
    el('div',{class:'tool-card-top'},el('span',{class:'tool-id'},tool.id),star),
    el('h3',{},el('a',{href:`#/tool/${tool.id}`},tool.name)),
    el('p',{class:'card-desc'},tool.desc),
    el('p',{class:'hint'},`${studio.name} · ${tool.formats} · ≤${tool.limitLabel}`));
}
export function studioCard(studio){
  const iconWrap=el('div',{class:'studio-icon','aria-hidden':'true'});
  iconWrap.innerHTML=STUDIO_ICONS[studio.id]||''; // static, authored SVG only
  return el('article',{class:'studio-card',dataset:{studio:studio.id}},iconWrap,
    el('h3',{},el('a',{href:`#/studio/${studio.id}`},studio.name)),
    el('p',{class:'studio-tag'},studio.tag),el('p',{class:'card-desc'},studio.desc),
    el('p',{class:'hint'},`${t('common.toolsCount',{count:toolsOfStudio(studio.id).length})} · ${studio.material}`));
}
export const popularCards=n=>['V06','I01','A04','C01','D02','E04'].slice(0,n)
  .map(id=>toolCard(TOOLS.find(tool=>tool.id===id))).filter(Boolean);
export const section=(title,...kids)=>el('section',{class:'page-section'},el('h2',{},title),...kids);
export const para=text=>el('p',{},text);
export const list=items=>el('ul',{},items.map(i=>el('li',{},i)));
const presetCard=p=>{
  const link=(href,key,cls)=>el('a',{class:cls,href,
    'aria-label':`${t(key)}: ${p.name}`},t(key));
  return el('article',{class:'tool-card'},el('h3',{},p.name),para(p.guidance),
  el('p',{class:'hint preset-version'},`${p.version||PRESET_VERSION} · ${t('home.presetChecks',{count:p.checks.length})}`),
  el('p',{class:'hint'},p.source||''),
  el('div',{class:'controls'},link('#/passport','home.presetOpen','btn small'),
    link('#/tool/E11','home.presetCustomize','btn small ghost')));};

export function homePage(root){
  const layers=[['video','home.layer.video.name','home.layer.video.sub'],
    ['image','home.layer.image.name','home.layer.image.sub'],
    ['audio','home.layer.audio.name','home.layer.audio.sub'],
    ['caption','home.layer.caption.name','home.layer.caption.sub'],
    ['document','home.layer.document.name','home.layer.document.sub'],
    ['delivery','home.layer.delivery.name','home.layer.delivery.sub']];
  const heroArt=el('div',{class:'hero-art','aria-hidden':'true'},
    el('div',{class:'hero-scene'},
      el('div',{class:'hero-floor'}),
      layers.map(([id,name,sub])=>{
        const layerIcon=el('span',{class:'hero-layer-icon'});
        layerIcon.innerHTML=STUDIO_ICONS[id]||''; // static, authored SVG only
        return el('div',{class:'hero-layer layer-'+id,dataset:{studio:id}},layerIcon,
          el('span',{class:'hero-layer-text'},
            el('span',{class:'hero-layer-name'},t(name)),el('span',{class:'hero-layer-sub'},t(sub))));}),
      el('div',{class:'hero-passport',dataset:{studio:'passport'}},el('span',{},t('home.heroPassportTop')),el('strong',{},t('home.heroPassport')),
        el('span',{class:'hero-check'},t('home.heroPassportChecks')))));
  if(matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches){
    let raf=0;
    heroArt.addEventListener('pointermove',e=>{
      if(document.documentElement.classList.contains('reduce-motion'))return;
      const r=heroArt.getBoundingClientRect();
      const x=((e.clientX-r.left)/r.width-.5)*10,y=((e.clientY-r.top)/r.height-.5)*-8;
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(()=>{heroArt.style.setProperty('--tilt-y',x.toFixed(2)+'deg');
        heroArt.style.setProperty('--tilt-x',y.toFixed(2)+'deg');});
    });
    heroArt.addEventListener('pointerleave',()=>{
      cancelAnimationFrame(raf);raf=0; // queued frame must not re-apply tilt
      heroArt.style.setProperty('--tilt-y','0deg');heroArt.style.setProperty('--tilt-x','0deg');});
  }
  root.append(
   el('section',{class:'hero'},el('div',{class:'hero-copy'},
     el('p',{class:'eyebrow'},t('home.eyebrow')),
     el('h1',{},t('home.heading')),
     el('p',{class:'lede'},t('home.lede')),
     el('div',{class:'hero-actions'},
       el('a',{class:'btn primary big',href:'#/workspace'},t('home.enterWorkspace')),
       el('a',{class:'btn big',href:'#/tools'},t('home.exploreTools'))),
     para(t('home.stats',{count:TOOLS.length}))),
     heroArt),
   section(t('home.studiosHeading'),
     el('div',{class:'card-grid'},STUDIOS.map(studioCard))),
   section(t('home.passportHeading'),
     para(t('home.passportBody')),
     el('a',{class:'btn primary',href:'#/passport'},t('home.openPassport'))),
   section(t('home.privacyHeading'),
     list([t('home.privacyItem1'),t('home.privacyItem2'),t('home.privacyItem3'),t('home.privacyItem4')])),
   section(t('home.popularHeading'),
     para(t('home.popularNote')),
     el('div',{class:'card-grid'},popularCards(6))),
   section(t('home.capabilitiesHeading'),
     para(t('home.capabilitiesIntro')),
     list([t('home.capability1'),t('home.capability2'),t('home.capability3'),
       t('home.capability4'),t('home.capability5'),t('home.capability6')])),
   section(t('home.workflowsHeading'),
     el('div',{class:'card-grid'},WORKFLOW_PRESETS.map(presetCard))),
   section(t('home.helpHeading'),
     para(t('home.helpBody')),
     el('div',{class:'controls'},el('a',{class:'btn',href:'#/help'},t('home.helpCenter')),
       el('a',{class:'btn',href:'#/privacy'},t('home.privacyLink')),el('a',{class:'btn',href:'#/open-source'},t('home.openSourceDocs')))));
}
export function studioPage(root,studio){
  const iconWrap=el('div',{class:'studio-icon large','aria-hidden':'true'});
  iconWrap.innerHTML=STUDIO_ICONS[studio.id]||'';
  const tools=toolsOfStudio(studio.id);
  root.append(el('section',{class:'studio-hero',dataset:{studio:studio.id}},iconWrap,
      el('div',{},el('p',{class:'eyebrow'},studio.material),el('h1',{},studio.name),
        el('p',{class:'studio-tag'},studio.tag),el('p',{class:'lede'},studio.desc),
        el('p',{class:'hint'},t('studio.toolsLine',{count:tools.length})))),
    el('h2',{class:'visually-hidden'},t('studio.toolsHeading',{studio:studio.name})),
    el('div',{class:'card-grid'},tools.map(toolCard)));
}
export function allToolsPage(root){
  const search=el('input',{type:'search',enterkeyhint:'search',autocomplete:'off',
    placeholder:t('search.toolsPlaceholder',{count:TOOLS.length}),
    'aria-label':t('search.toolsLabel')});
  const studioFilter=selectInput([['',t('search.allStudios')],...STUDIOS.map(s=>[s.id,s.name])],'');
  const count=el('p',{class:'hint',role:'status','aria-live':'polite'});
  const grid=el('div',{class:'card-grid'});
  const render=()=>{
    const tokens=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hits=TOOLS.filter(tool=>(!studioFilter.value||tool.studio===studioFilter.value)
      &&tokens.every(tok=>(tool.id+' '+tool.name+' '+tool.desc+' '+(tool.keywords||'')).toLowerCase().includes(tok)));
    count.textContent=t('search.toolsCount',{count:hits.length,total:TOOLS.length});
    grid.replaceChildren(...(hits.length?hits.map(toolCard)
      :[emptyState(t('search.noMatch'),t('search.noMatchHint'),
          el('button',{class:'btn small',type:'button',onclick:()=>{
            search.value='';studioFilter.value='';render();search.focus();}},t('search.clearFilters')))]));
  };
  search.addEventListener('input',render);
  studioFilter.addEventListener('change',render);
  render();
  root.append(el('h1',{},t('title.allTools')),para(t('search.allToolsIntro',{count:TOOLS.length})),
    el('div',{class:'controls'},field(t('search.toolsLabel'),search),field(t('search.studioField'),studioFilter)),count,
    el('h2',{class:'visually-hidden'},t('title.allTools')),grid);
}
export async function workspacePage(root){
  await import('./lib/i18n-passport.js').catch(()=>{});
  let list=[],listFailed=false,loadError=null;
  // Degraded reads must not look empty/complete.
  try{const r=await projects.listWithStatus();list=r.projects;
    loadError=r.errors[0]||null;listFailed=!!loadError&&!list.length;}
  catch{listFailed=true;}
  const when=p=>{const d=new Date(p.updatedAt);return Number.isNaN(d.getTime())?t('common.unknownDate'):formatDateTime(d);};
  const storageLine=el('p',{class:'hint'},t('settings.storageChecking'));
  storageEstimate().then(e=>{
    storageLine.textContent=e&&e.quota
      ?t('workspace.storageLine',{used:formatBytes(e.usage),quota:formatBytes(e.quota)})
      :t('workspace.storageUnknown');
  }).catch(()=>{storageLine.textContent=t('workspace.storageUnknown');});
  const projectGrid=el('div',{}),orgSlot=el('div',{});
  let org=null; // folders/tags UI, lazy-loaded below (off homepage graph)
  const filter=el('input',{type:'search',enterkeyhint:'search',autocomplete:'off',
    placeholder:t('workspace.filterPlaceholder'),
    'aria-label':t('workspace.filterLabel')});
  const sort=selectInput([['updated',t('workspace.sortUpdated')],
    ['name',t('workspace.sortName')],['assets',t('workspace.sortAssets')]],'updated');
  const assetCount=p=>Array.isArray(p.assets)?p.assets.length:0;
  const renderProjects=()=>{
    const q=filter.value.trim().toLowerCase();
    const shown=list.filter(p=>(!q||String(p.name||'').toLowerCase().includes(q))
        &&(!org||org.matches(p)))
      .sort((a,b)=>sort.value==='name'
        ?String(a.name||'').localeCompare(String(b.name||''),getLocale())
        :sort.value==='assets'?assetCount(b)-assetCount(a)
        :(b.updatedAt||0)-(a.updatedAt||0));
    projectGrid.replaceChildren(shown.length
      ?el('div',{class:'card-grid'},shown.map(p=>el('article',{class:'tool-card'},
          // Title link: bigger 320px tap target than Open alone.
          el('h3',{},el('a',{href:'#/passport/'+encodeURIComponent(p.id)},
            String(p.name||t('passport.common.untitledProject')))),
          para(`${t('workspace.assets',{count:assetCount(p)})} · ${t('workspace.updated',{date:when(p)})}`),
          org?org.card(p):null,
          el('a',{class:'btn small',href:'#/passport/'+encodeURIComponent(p.id)},
            t('passport.workspace.openInPassport')))))
      :emptyState(t('workspace.noMatch'),t('workspace.noMatchHint'),
          el('button',{class:'btn small',type:'button',onclick:()=>{
            filter.value='';orgSlot.querySelector('button')?.click();
            renderProjects();filter.focus();}},t('workspace.clearFilter'))));
  };
  filter.addEventListener('input',renderProjects);
  sort.addEventListener('change',renderProjects);
  if(list.length&&!listFailed){renderProjects();
    if(!loadError){
      const loadOrganize=()=>import('./lib/project-organize.js').then(m=>{
        // Resolving after leaving Workspace must not mount detached.
        if(!/^#\/?workspace\/?$/.test(location.hash))return;
        org=m.createOrganizeUI(el,field,selectInput,()=>list,renderProjects);
        orgSlot.replaceChildren(org.node);
        // Grid re-render must not drop focus placed while loading.
        const focusKey=captureFocus(projectGrid);
        renderProjects();restoreFocus(projectGrid,focusKey);
      }).catch(()=>{orgSlot.replaceChildren(el('div',{class:'controls'},
        el('p',{class:'status warn',role:'status'},
          t('passport.workspace.organizeLoadFailed')),
        // In-place retry for a dropped chunk (no full reload).
        el('button',{class:'btn small',type:'button',
          onclick:e=>{e.currentTarget.disabled=true;loadOrganize();}},
          t('common.retry'))));
        announce(t('passport.workspace.organizeLoadFailed'));});
      loadOrganize();}}
  const retryBtn=el('button',{class:'btn primary small',type:'button',onclick:async e=>{
    if(e.currentTarget.disabled)return; // double-click guard
    e.currentTarget.disabled=true;
    root.replaceChildren();await workspacePage(root);
    const h=root.children?.[0];
    if(h&&root.isConnected){h.tabIndex=-1;h.focus({preventScroll:true});}}},
    t('common.retry'));
  root.append(el('h1',{},t('workspace.heading')),
    para(t('passport.workspace.intro')),
    storageLine,
    el('div',{class:'controls'},
      el('a',{class:'btn primary',href:'#/passport'},
        t('passport.common.publishingPassport')),
      el('a',{class:'btn',href:'#/projects'},
        t('passport.workspace.projectsBackups')),
      el('a',{class:'btn',href:'#/tools'},t('passport.workspace.allTools')),
      el('a',{class:'btn',href:'#/favorites'},t('workspace.favorites')),
      el('a',{class:'btn',href:'#/recent'},t('workspace.recent')),
      el('a',{class:'btn',href:'#/help'},t('passport.workspace.helpGuides'))),
    section(t('workspace.projectsHeading'),
      loadError&&list.length?el('div',{class:'controls'},
        el('p',{class:'status warn',role:'status'},
          t('passport.persist.loadDegraded',{error:loadError.message})),
        retryBtn):null,
      listFailed
      ?emptyState(t('passport.workspace.loadFailedTitle'),
          t('passport.workspace.loadFailedBody'),
          retryBtn,
          el('a',{class:'btn small',href:'#/projects'},
            t('passport.workspace.projectsBackups')))
      :list.length
      ?el('div',{},el('div',{class:'controls'},
          field(t('workspace.filterLabel'),filter),field(t('workspace.sortLabel'),sort)),
          orgSlot,projectGrid)
      :emptyState(t('passport.workspace.noProjectsTitle'),
          t('passport.workspace.noProjectsBody'),
          el('a',{class:'btn primary small',href:'#/passport'},
            t('passport.workspace.createProject')))),
    section(t('passport.workspace.workflowPresets'),
      el('div',{class:'card-grid'},WORKFLOW_PRESETS.map(presetCard))),
    section(t('passport.workspace.studios'),
      el('div',{class:'card-grid'},STUDIOS.map(studioCard))));
}
