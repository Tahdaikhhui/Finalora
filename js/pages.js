import {el,field,selectInput} from './ui.js';
import {STUDIOS,TOOLS,toolsOfStudio,studioById} from './lib/registry.js';
import {STUDIO_ICONS} from './icons.js';
import {prefs,projects} from './store.js';
import {WORKFLOW_PRESETS,PRESET_VERSION} from './lib/presets.js';

export function toolCard(tool){
  const fav=prefs.isFavorite(tool.id);
  const star=el('button',{class:'fav-btn','aria-pressed':String(fav),
    'aria-label':(fav?'Remove ':'Add ')+tool.name+(fav?' from':' to')+' favorites',
    onclick:e=>{e.preventDefault();const now=prefs.toggleFavorite(tool.id);
      star.setAttribute('aria-pressed',String(now));star.textContent=now?'★':'☆';}},fav?'★':'☆');
  const studio=studioById(tool.studio);
  return el('article',{class:'tool-card',style:`--accent:${studio.accent}`},
    el('div',{class:'tool-card-top'},el('span',{class:'tool-id'},tool.id),star),
    el('h3',{},el('a',{href:`#/tool/${tool.id}`},tool.name)),
    el('p',{},tool.desc),
    el('p',{class:'hint'},`${studio.name} · ${tool.formats} · ≤${tool.limitMB} MB`));
}
export function studioCard(studio){
  const iconWrap=el('div',{class:'studio-icon','aria-hidden':'true'});
  iconWrap.innerHTML=STUDIO_ICONS[studio.id]; // static, authored SVG only
  return el('article',{class:'studio-card',style:`--accent:${studio.accent}`},iconWrap,
    el('h3',{},el('a',{href:`#/studio/${studio.id}`},studio.name)),
    el('p',{class:'studio-tag'},studio.tag),el('p',{},studio.desc),
    el('p',{class:'hint'},`${toolsOfStudio(studio.id).length} tools · ${studio.material}`));
}
const section=(title,...kids)=>el('section',{class:'page-section'},el('h2',{},title),...kids);
const para=t=>el('p',{},t);
const list=items=>el('ul',{},items.map(i=>el('li',{},i)));

export function homePage(root){
  const heroArt=el('div',{class:'hero-art','aria-hidden':'true'},
    el('div',{class:'hero-layer layer-video'},'VIDEO'),
    el('div',{class:'hero-layer layer-image'},'IMAGE'),
    el('div',{class:'hero-layer layer-audio'},'AUDIO'),
    el('div',{class:'hero-layer layer-caption'},'CAPTIONS'),
    el('div',{class:'hero-passport'},el('span',{},'PUBLISHING'),el('strong',{},'PASSPORT'),
      el('span',{class:'hero-check'},'✓ checks recorded')));
  root.append(
   el('section',{class:'hero'},el('div',{class:'hero-copy'},
     el('p',{class:'eyebrow'},'Finalora · Create. Refine. Deliver.'),
     el('h1',{},'Every great creation deserves a perfect finish.'),
     para('Inspect, refine, organize and prepare your digital content in one intelligent, privacy-first creative workspace.'),
     el('div',{class:'hero-actions'},
       el('a',{class:'btn primary big',href:'#/workspace'},'Enter Workspace'),
       el('a',{class:'btn big',href:'#/tools'},'Explore All Tools')),
     para('75 tools across six studios. Files are processed on your device — no account, no uploads, no tracking.')),
     heroArt),
   section('Six studios, one instrument',
     el('div',{class:'card-grid'},STUDIOS.map(studioCard))),
   section('The Publishing Passport',
     para('Finalora’s flagship connects every studio into one project-level quality-control record: add your video, thumbnail, audio, captions and documents, run real checks, and export a passport — JSON, CSV, printable report or ZIP package. A check only passes after it actually ran on your assets, and the Passport never promises platform acceptance.'),
     el('a',{class:'btn primary',href:'#/passport'},'Open Publishing Passport')),
   section('Privacy architecture',
     list(['Supported files are processed directly in your browser using Canvas, Web Audio, Web Crypto and local storage.',
       'No mandatory registration, no cloud storage, no paid AI APIs, no hidden uploads, no third-party tracking by default.',
       'One disclosed exception: Document Lab loads pinned pdf-lib/pdf.js library code from cdnjs (with integrity hashes) only when you open those tools. Your documents still never leave the device.',
       'Projects persist in IndexedDB on this browser only. Export backups — clearing browsing data can remove them.'])),
   section('Popular tools',
     el('div',{class:'card-grid'},['V06','I01','A04','C01','D02','E04']
       .map(id=>toolCard(TOOLS.find(t=>t.id===id))))),
   section('Creator workflows',
     el('div',{class:'card-grid'},WORKFLOW_PRESETS.map(p=>
       el('article',{class:'tool-card'},el('h3',{},p.name),para(p.guidance),
         el('p',{class:'hint'},PRESET_VERSION))))),
   section('Help & documentation',
     para('New here? Start with the Help Center, read how privacy works, or browse the open-source documentation.'),
     el('div',{class:'controls'},el('a',{class:'btn',href:'#/help'},'Help Center'),
       el('a',{class:'btn',href:'#/privacy'},'Privacy'),el('a',{class:'btn',href:'#/open-source'},'Open-source docs'))));
}
export function studioPage(root,studio){
  const iconWrap=el('div',{class:'studio-icon large','aria-hidden':'true'});
  iconWrap.innerHTML=STUDIO_ICONS[studio.id];
  root.append(el('section',{class:'studio-hero',style:`--accent:${studio.accent}`},iconWrap,
      el('div',{},el('p',{class:'eyebrow'},studio.material),el('h1',{},studio.name),
        el('p',{class:'studio-tag'},studio.tag),para(studio.desc))),
    el('div',{class:'card-grid'},toolsOfStudio(studio.id).map(toolCard)));
}
export function allToolsPage(root){
  const search=el('input',{type:'search',placeholder:'Search 75 tools — try “thumbnail”, “hash”, “subtitle”…',
    'aria-label':'Search tools'});
  const grid=el('div',{class:'card-grid'});
  const render=()=>{const q=search.value.trim().toLowerCase();
    const hits=TOOLS.filter(t=>!q||(t.id+' '+t.name+' '+t.desc+' '+t.keywords).toLowerCase().includes(q));
    grid.replaceChildren(...(hits.length?hits.map(toolCard)
      :[el('p',{},'No tools match that search. Try a format (PDF, SRT) or a task (compress, merge).')]));};
  search.addEventListener('input',render);render();
  root.append(el('h1',{},'All Tools'),para(`${TOOLS.length} genuinely local tools. Press Ctrl/Cmd+K anywhere for the command center.`),
    field('Search tools',search),grid);
}
export async function workspacePage(root){
  const list=await projects.list();
  root.append(el('h1',{},'Creative Workspace'),
    para('Manage a whole project without bouncing between disconnected tools: create a project, add assets, run Publishing Passport checks, and export a delivery package. Everything stays in this browser.'),
    el('div',{class:'controls'},el('a',{class:'btn primary',href:'#/passport'},'Publishing Passport'),
      el('a',{class:'btn',href:'#/projects'},'Projects & backups'),
      el('a',{class:'btn',href:'#/tools'},'All Tools')),
    section('Your projects',list.length
      ?el('div',{class:'card-grid'},list.map(p=>el('article',{class:'tool-card'},
          el('h3',{},p.name),para(`${p.assets.length} asset(s) · updated ${new Date(p.updatedAt).toLocaleString()}`),
          el('a',{class:'btn small',href:'#/passport'},'Open in Passport'))))
      :para('No projects yet — create your first in the Publishing Passport.')),
    section('Workflow presets',el('div',{class:'card-grid'},WORKFLOW_PRESETS.map(p=>
      el('article',{class:'tool-card'},el('h3',{},p.name),para(p.guidance))))),
    section('Studios',el('div',{class:'card-grid'},STUDIOS.map(studioCard))));
}
export function favoritesPage(root){
  const favs=prefs.favorites.map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean);
  root.append(el('h1',{},'Favorites'),
    favs.length?el('div',{class:'card-grid'},favs.map(toolCard))
      :para('No favorites yet. Tap the star on any tool card to pin it here.'));
}
export function recentPage(root){
  const rec=prefs.recent.map(id=>TOOLS.find(t=>t.id===id)).filter(Boolean);
  root.append(el('h1',{},'Recent Activity'),
    rec.length?el('div',{class:'card-grid'},rec.map(toolCard))
      :para('Tools you open will appear here, stored only in this browser.'));
}
export function settingsPage(root,applyTheme){
  const theme=selectInput([['auto','Auto (system)'],['light','Light — porcelain'],['dark','Dark — graphite']],prefs.theme);
  theme.addEventListener('change',()=>{prefs.theme=theme.value;applyTheme();});
  const settings=prefs.settings;
  const motion=el('input',{type:'checkbox',checked:settings.reduceMotion||undefined});
  motion.addEventListener('change',()=>{prefs.settings={...prefs.settings,reduceMotion:motion.checked};
    document.documentElement.classList.toggle('reduce-motion',motion.checked);});
  root.append(el('h1',{},'Settings'),
    field('Theme',theme),field('Reduce motion (in addition to your system setting)',motion),
    section('Keyboard',list(['Ctrl/Cmd + K — command center','Arrow keys — move in the Creative Command Dock and command results','Esc — close dialogs'])),
    section('Your local data',para('Favorites, recent tools, settings and projects are stored in this browser only (localStorage + IndexedDB). Clearing site data removes them; export project backups from Projects.')));
}
const simplePage=(title,...blocks)=>(root)=>root.append(el('h1',{},title),...blocks);
export const helpPage=simplePage('Help Center',
  section('Getting started',list([
    'Pick a studio from the Creative Command Dock, or press Ctrl/Cmd+K and search.',
    'Drop a file onto a tool. Processing happens on your device; watch the status line for results and honest limitations.',
    'Download your result, or add assets to a project and run Publishing Passport checks before delivery.'])),
  section('Limits & formats',para('Each tool states its formats and size limit. Limits protect your browser from running out of memory — they are not paywalls. Codec support depends on your browser: if a video or audio file cannot be decoded, Finalora says so instead of guessing.')),
  section('Troubleshooting',list([
    'PDF tools need library code from cdnjs on first use — if you are offline they will explain and stop; your file is never uploaded.',
    'Segment export (V10) needs MediaRecorder; where unsupported you get a clear message, not a fake export.',
    'Projects missing? They live in this browser’s storage. Restore from a backup JSON on the Projects page.'])));
export const aboutPage=simplePage('About Finalora',
  para('Finalora — Create. Refine. Deliver. — is a privacy-first digital content preparation, quality control and professional delivery workspace for creators, freelancers, professionals and organizations.'),
  para('Its vision: become the final destination for digital content before it reaches the world. One beautifully engineered instrument instead of dozens of disconnected utility sites — with your files staying on your device.'),
  section('Principles',list(['Exceptional originality','Uncompromising visual craftsmanship',
    'Genuine practical usefulness','Privacy-first processing','Minimal operational costs',
    'Intuitive human interaction','High computational performance','Sustainable solo-founder maintenance',
    'Strong security and reliability','Evidence-based quality verification'])),
  section('Editions',para('This is the noncommercial community edition: all 75 tools, free, no account. Future Professional/Studio editions (advanced batch workflows, branded reports, templates, optional sync) are planned only after customer validation and would run on separate commercial infrastructure — never as fake client-side paywalls here.')));
export const privacyPage=simplePage('Privacy Policy',
  para('Finalora is designed so your files never need to leave your device.'),
  section('What happens to your files',list([
    'Supported tools process files locally in your browser (Canvas, Web Audio, Web Crypto, IndexedDB).',
    'There is no mandatory registration, cloud storage, hidden upload, or third-party tracking by default.',
    'Document Lab loads pinned pdf-lib/pdf.js library code from cdnjs.cloudflare.com (SRI-verified) only when you open those tools. Only library code is fetched; document contents are not sent anywhere.',
    'Downloads are generated locally as blobs.'])),
  section('Local storage',para('Projects, favorites, recent tools and settings are stored in your browser (IndexedDB/localStorage). We cannot see them. Clearing browsing/site data can delete them — export backups.')),
  section('What we never claim',para('Hashes and source registers do not prove ownership. The Publishing Passport does not guarantee copyright compliance, monetisation, authenticity or platform acceptance.')));
export const termsPage=simplePage('Terms of Use',
  para('Finalora community edition is provided as-is, without warranty. You are responsible for the files you process and for having the rights to use them.'),
  section('Acceptable use',list(['Only process content you own or are authorised to use.',
    'Watermarks, hashes and registers are records, not legal proof.',
    'Publishing guidance presets are preparation help, not platform policy or acceptance guarantees.',
    'Do not use Finalora to infringe copyright or misrepresent authenticity.'])),
  section('Availability',para('Browser capabilities vary; some tools report honest unsupported states. Features may change between versions — see the Changelog.')));
export const accessibilityPage=simplePage('Accessibility',
  para('Finalora targets WCAG 2.2 AA: semantic HTML, keyboard operation, visible focus, labelled controls, status announcements, contrast-checked porcelain/graphite themes, reduced-motion support and static fallbacks for dimensional graphics.'),
  section('Known gaps',para('Canvas previews (waveforms, contact sheets) are visual; numeric results are always also given as text/tables. Screen-reader testing across every tool is ongoing — unverified areas are recorded in the project quality ledger rather than claimed as passed.')),
  para('Found a barrier? The Help Center explains workarounds; accessibility fixes are treated as defects, not enhancements.'));
export const openSourcePage=simplePage('Open-source documentation',
  para('Finalora’s community edition is a dependency-light static site: modular vanilla JavaScript, no build step, relative paths, hash routing. That keeps it fast on slow connections and maintainable by a solo founder.'),
  section('Repository documents',list(['README.md — overview and live link','ARCHITECTURE.md — decisions and data flow',
    'SECURITY.md — threat model','PRIVACY.md — privacy architecture','CONTRIBUTING.md — how to help',
    'TESTING.md — how verification works','DEPLOYMENT.md — GitHub Pages (main / root) and fallbacks',
    'docs/DESIGN.md — three concepts and Design DNA','docs/VERIFICATION.md — tool-by-tool matrix',
    'docs/QUALITY-LEDGER.md — honest 20-check evidence ledger'])),
  section('Licence status',para('No open-source licence has been chosen yet by the owner. Until one is added, default copyright applies — please do not redistribute the code. Third-party libraries (pdf-lib, pdf.js) remain under their own licences; see the asset/licence inventory in the repository.')));
export const changelogPage=simplePage('Changelog',
  section('1.0.0 — 2026-12-18',list([
    'First complete community edition: six studios, 75 local tools, Publishing Passport, projects with IndexedDB persistence.',
    'Creative Command Dock + Ctrl/Cmd+K command center, porcelain/graphite themes, original SVG identity.',
    'Node test suite for pure logic; CI validation workflow; GitHub Pages from main/root configuration documented.'])));
export const roadmapPage=simplePage('Roadmap',
  section('Next',list(['Live deployment verification on the chosen host (GitHub Pages main/root or approved free fallback).',
    'Screenshot-based visual critique across desktop/tablet/mobile and remediation.',
    'More browser-matrix testing (Chrome, Edge, Firefox, Safari).'])),
  section('Later, if validated',list(['Professional edition: advanced batch workflows, custom passports, branded client reports, templates.',
    'Studio edition: team collaboration and optional sync on commercial infrastructure.',
    'Additional languages via the translation-ready architecture — only complete translations, never placeholders.'])),
  para('Roadmap items are intentions, not promises or release dates.'));
