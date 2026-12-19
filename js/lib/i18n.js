// Finalora i18n: only COMPLETE locales register (English alone).
// Adding one: lazy lib/i18n-shell-<code>.js + LOCALES + loader thunk.

export const DEFAULT_LOCALE='en';

// complete:true gates selection, even via hand-edited localStorage.
export const LOCALES=Object.freeze({
  en:Object.freeze({code:'en',label:'English',dir:'ltr',complete:true}),
});

// Shell catalogue: {placeholder} strings or plural objects
// (Intl.PluralRules on count; numbers Intl-formatted, ids as strings).
export const MESSAGES=Object.freeze({
  en:Object.freeze({
    'meta.title':'Finalora — Create. Refine. Deliver.',
    'meta.titleWithPage':'{page} — Finalora',
    'meta.description':'Finalora is a privacy-first creative workspace: inspect, refine, organize and prepare video, images, audio, captions and documents locally in your browser. 75 tools, six studios, Publishing Passport.',
    'meta.ogDescription':'Every great creation deserves a perfect finish. Privacy-first local tools for video, image, audio, captions, documents and delivery.',
    'brand.slogan':'Create. Refine. Deliver.',
    'brand.homeAria':'Finalora home',
    'nav.skip':'Skip to content',
    'nav.primaryAria':'Primary',
    'nav.workspace':'Workspace',
    'nav.allTools':'All Tools',
    'nav.passport':'Passport',
    'nav.projects':'Projects',
    'nav.help':'Help',
    'nav.search':'Search',
    'nav.mainAria':'Page content',
    'footer.aria':'Footer',
    'footer.tagline':'Create. Refine. Deliver. Files are processed on your device.',
    'footer.about':'About',
    'footer.privacy':'Privacy',
    'footer.terms':'Terms',
    'footer.accessibility':'Accessibility',
    'footer.openSource':'Open-source',
    'footer.changelog':'Changelog',
    'footer.roadmap':'Roadmap',
    'footer.settings':'Settings',
    'footer.note':'Community edition · No account · No tracking · Publishing guidance is preparation help, not a platform guarantee.',
    'dock.aria':'Creative Command Dock — studios',
    'dock.passport':'Publishing Passport',
    'dock.passportShort':'Passport',
    'theme.name':'Theme',
    'theme.auto':'Auto',
    'theme.light':'Light',
    'theme.dark':'Dark',
    'theme.label':'Theme: {theme}',
    'theme.aria':'Theme: {current}. Activate to switch to {next}',
    'theme.announce':'Theme: {theme}',
    'theme.announceUnsaved':'Theme: {theme} (could not be saved in this browser — free up browser storage or leave private browsing, then try again)',
    'motion.announceOn':'Reduced motion on',
    'motion.announceOff':'Reduced motion off',
    'command.aria':'Command center',
    'command.inputLabel':'Search tools, studios and pages',
    'command.placeholder':'Search tools, studios, pages…',
    'command.resultsAria':'Results',
    'command.hint':'↑↓ move · Enter open · Esc close',
    'command.close':'Close (Esc)',
    'command.resultsCount':{one:'{count} result',other:'{count} results'},
    'command.group.recent':'Recent',
    'command.group.favorites':'Favorites',
    'command.group.actions':'Actions',
    'command.group.suggested':'Suggested',
    'command.group.results':'Results',
    'command.hint.studio':'Studio',
    'command.hint.page':'Page',
    'command.hint.docs':'Docs',
    'command.hint.action':'Action',
    'command.hint.flagship':'Flagship',
    'command.hint.tool':'Tool',
    'command.page.passport':'Publishing Passport',
    'command.page.workspace':'Workspace',
    'command.page.allTools':'All Tools',
    'command.page.favorites':'Favorites',
    'command.page.recent':'Recent Activity',
    'command.page.projects':'Projects & backups',
    'command.page.settings':'Settings',
    'command.page.help':'Help Center',
    'command.page.home':'Home',
    'command.page.createProject':'Create a project',
    'command.page.about':'About Finalora',
    'command.page.privacy':'Privacy Policy',
    'command.page.terms':'Terms of Use',
    'command.page.accessibility':'Accessibility',
    'command.page.openSource':'Open-source documentation',
    'command.page.changelog':'Changelog',
    'command.page.roadmap':'Roadmap',
    'command.action.switchTheme':'Switch theme (now {theme})',
    'command.action.enableMotion':'Enable reduced motion',
    'command.action.disableMotion':'Disable reduced motion',
    'command.noMatches':'No matches',
    'command.noMatchesHint':'Try a tool code (V06), a format (PDF, SRT) or a task (compress, merge).',
    'command.clearSearch':'Clear search',
    'common.home':'Home',
    'common.retry':'Retry',
    'common.browseAllTools':'Browse all tools',
    'common.loading':'Loading…',
    'common.loadingTool':'Loading tool…',
    'common.addToFavorites':'☆ Add to favorites',
    'common.favorited':'★ Favorited',
    'common.addFavoriteAria':'Add {name} to favorites',
    'common.removeFavoriteAria':'Remove {name} from favorites',
    'common.addedToFavorites':'{name} added to favorites',
    'common.removedFromFavorites':'{name} removed from favorites',
    'common.saveWarningSuffix':' — warning: this browser could not save it, so it may reset when you leave. Free up browser storage or leave private browsing, then try again.',
    'common.unknownDate':'unknown date',
    'common.toolsCount':{one:'{count} tool',other:'{count} tools'},
    'tool.breadcrumbAria':'Breadcrumb',
    'tool.studioFallback':'Studio',
    'tool.formatsLine':'Formats: {formats} · Limit: {limit} per file · Processed on this device; nothing is uploaded.',
    'tool.moreIn':'More in {studio}',
    'tool.loadFailed':'This tool failed to load',
    'tool.loadFailedHint':'Check your connection and retry — if it keeps failing, reload the page. Your files were not sent anywhere.',
    'tool.backTo':'Back to {studio}',
    'router.notFound':'Page not found',
    'router.notFoundBody':'That route does not exist in Finalora. Check the address, search for a tool, or head back home.',
    'router.requested':'Requested:',
    'router.searchShortcut':'Search (Ctrl/Cmd+K)',
    'router.somethingWrong':'Something went wrong',
    'router.somethingWrongHeading':'Something went wrong on this page',
    'router.somethingWrongBody':'Your files and projects on this device are unaffected. Try again, or head back home.',
    'title.workspace':'Workspace',
    'title.allTools':'All Tools',
    'title.passport':'Publishing Passport',
    'title.projects':'Projects',
    'title.favorites':'Favorites',
    'title.recent':'Recent Activity',
    'title.settings':'Settings',
    'title.help':'Help Center',
    'title.about':'About',
    'title.privacy':'Privacy Policy',
    'title.terms':'Terms of Use',
    'title.accessibility':'Accessibility',
    'title.openSource':'Open-source documentation',
    'title.changelog':'Changelog',
    'title.roadmap':'Roadmap',
    'desc.workspace':'Your local projects, workflow presets and studios — stored only in this browser.',
    'desc.passport':'One honest pre-publishing record: real checks on your assets, exported as PDF, JSON, CSV or ZIP. Records only, no platform-acceptance guarantee.',
    'desc.projects':'Publishing Passport projects stored only in this browser, with backup export, import and snapshots.',
    'desc.favorites':'Tools you pinned, stored only in this browser.',
    'desc.recent':'Tools you opened recently, stored only in this browser.',
    'desc.settings':'Theme, motion, language and local-data controls. Everything is stored in this browser only.',
    'desc.help':'Guides for all six studios, the Publishing Passport workflow, limits and troubleshooting.',
    'desc.about':'What Finalora is, its principles and the free noncommercial community edition.',
    'desc.privacy':'Files are processed locally in your browser: no account, no uploads, no tracking by default.',
    'desc.terms':'Terms for the Finalora community edition, provided as-is without warranty.',
    'desc.accessibility':'WCAG 2.2 AA target, known gaps stated honestly, and how barriers are handled.',
    'desc.openSource':'Repository documents, architecture and licence status of the community edition.',
    'desc.changelog':'Dated summary of Finalora releases; unreleased local work is labelled as such.',
    'desc.roadmap':'Intentions, not promises: browser-matrix and screen-reader passes, then validated editions.',
    'home.eyebrow':'Finalora · Create. Refine. Deliver.',
    'home.heading':'Every great creation deserves a perfect finish.',
    'home.lede':'Inspect, refine, organize and prepare your digital content in one intelligent, privacy-first creative workspace.',
    'home.enterWorkspace':'Enter Workspace',
    'home.exploreTools':'Explore All Tools',
    'home.stats':{one:'{count} tool across six studios. Files are processed on your device — no account, no uploads, no tracking.',
      other:'{count} tools across six studios. Files are processed on your device — no account, no uploads, no tracking.'},
    'home.layer.video.name':'VIDEO',
    'home.layer.video.sub':'inspect · extract',
    'home.layer.image.name':'IMAGE',
    'home.layer.image.sub':'refine · compare',
    'home.layer.audio.name':'AUDIO',
    'home.layer.audio.sub':'measure · normalize',
    'home.layer.caption.name':'CAPTIONS',
    'home.layer.caption.sub':'validate · repair',
    'home.layer.document.name':'DOCUMENT',
    'home.layer.document.sub':'merge · render',
    'home.layer.delivery.name':'DELIVERY',
    'home.layer.delivery.sub':'hash · package',
    'home.heroPassportTop':'PUBLISHING',
    'home.heroPassport':'PASSPORT',
    'home.heroPassportChecks':'✓ checks recorded',
    'home.studiosHeading':'Six studios, one instrument',
    'home.passportHeading':'The Publishing Passport',
    'home.passportBody':'Finalora’s flagship connects every studio into one project-level quality-control record: add your video, thumbnail, audio, captions and documents, run real checks, and export a passport — JSON, CSV, PDF report, printable report or ZIP package. Exports carry records and measured facts only, not your asset files. A check only passes after it actually ran on your assets, and the Passport never promises platform acceptance.',
    'home.openPassport':'Open Publishing Passport',
    'home.privacyHeading':'Privacy architecture',
    'home.privacyItem1':'Supported files are processed directly in your browser using Canvas, Web Audio, Web Crypto and local storage.',
    'home.privacyItem2':'No mandatory registration, no cloud storage, no paid AI APIs, no hidden uploads, no third-party tracking by default.',
    'home.privacyItem3':'Document Lab’s pdf-lib/pdf.js library code is served from this site itself (vendored, hash-pinned) and loads only when a Document Lab tool — or Publishing Passport PDF inspection — actually needs it — no third-party origin is contacted. Your documents still never leave the device.',
    'home.privacyItem4':'Projects persist in IndexedDB on this browser only. Export backups — clearing browsing data can remove them.',
    'home.popularHeading':'Popular starting points',
    'home.popularNote':'A curated starting set, one tool per studio — Finalora has no tracking, so it does not measure which tools are most used.',
    'home.capabilitiesHeading':'What Finalora really does',
    'home.capabilitiesIntro':'Real local processing, with the limits stated up front — no uploads, and unsupported work is named instead of faked.',
    'home.capability1':'Video Lab — inspect specs, extract frames, thumbnails and contact sheets, visualise safe zones, estimate bitrate/size, and re-record a segment (real time, usually WebM, not frame-accurate).',
    'home.capability2':'Image Studio — compress, convert, resize, crop, batch-process, compare, extract palettes, watermark, and inspect or strip metadata by real re-encoding.',
    'home.capability3':'Audio Lab — waveform, sample peak, clipping, silence, channels and ITU-R BS.1770 loudness measurement; fixes export WAV (no MP3/AAC encoding in browser APIs).',
    'home.capability4':'Caption Studio — validate, convert, shift, repair and quality-check SRT/WebVTT. No speech transcription: captions come from files you already have.',
    'home.capability5':'Document Lab — inspect, merge, split, organise and render PDFs locally. No OCR or redaction; encrypted/signed PDFs are refused, never silently altered.',
    'home.capability6':'Delivery Studio — batch rename, readable filenames, SHA-256 hashes, duplicate detection, inventories, manifests, source registers and delivery ZIPs/reports.',
    'home.presetChecks':{one:'{count} check',other:'{count} checks'},
    'home.presetOpen':'Use in Passport',
    'home.presetCustomize':'Customize in E11',
    'home.workflowsHeading':'Creator workflows',
    'home.helpHeading':'Help & documentation',
    'home.helpBody':'New here? Start with the Help Center, read how privacy works, or browse the open-source documentation.',
    'home.helpCenter':'Help Center',
    'home.privacyLink':'Privacy',
    'home.openSourceDocs':'Open-source docs',
    'search.toolsPlaceholder':'Search {count} tools — try “thumbnail”, “hash”, “subtitle”…',
    'search.toolsLabel':'Search tools',
    'search.allStudios':'All studios',
    'search.studioField':'Studio',
    'search.toolsCount':'{count} of {total} tools',
    'search.noMatch':'No tools match that search',
    'search.noMatchHint':'Try a format (PDF, SRT), a task (compress, merge), or clear the filters.',
    'search.clearFilters':'Clear search & filters',
    'search.allToolsIntro':{one:'{count} genuinely local tool. Press Ctrl/Cmd+K anywhere for the command center.',
      other:'{count} genuinely local tools. Press Ctrl/Cmd+K anywhere for the command center.'},
    'studio.toolsLine':{one:'{count} local tool · processed on this device · nothing uploaded',
      other:'{count} local tools · processed on this device · nothing uploaded'},
    'workspace.heading':'Creative Workspace',
    'workspace.projectsHeading':'Your projects',
    'workspace.updated':'updated {date}',
    'workspace.assets':{one:'{count} asset',other:'{count} assets'},
    'workspace.favorites':'Favorites',
    'workspace.recent':'Recent Activity',
    'workspace.filterLabel':'Filter projects',
    'workspace.filterPlaceholder':'Filter by project name…',
    'workspace.sortLabel':'Sort projects',
    'workspace.sortUpdated':'Recently updated',
    'workspace.sortName':'Name (A–Z)',
    'workspace.sortAssets':'Most assets',
    'workspace.noMatch':'No projects match that filter',
    'workspace.noMatchHint':'Clear the filter to see every project stored in this browser.',
    'workspace.clearFilter':'Clear filter',
    'workspace.storageLine':'Browser storage: {used} used of about {quota} available to this site. Projects live here only — export backups from Projects & backups.',
    'workspace.storageUnknown':'This browser does not report storage usage. Projects live here only — export backups from Projects & backups.',
    'favorites.heading':'Favorites',
    'favorites.pinned':{one:'{count} pinned tool, stored only in this browser.',
      other:'{count} pinned tools, stored only in this browser.'},
    'favorites.empty':'No favorites yet',
    'favorites.emptyHint':'Tap the star on any tool card to pin it here — or start with one of these.',
    'recent.heading':'Recent Activity',
    'recent.clear':'Clear recent activity',
    'recent.cleared':'Recent activity cleared',
    'recent.empty':'Nothing here yet',
    'recent.emptyHint':'Tools you open will appear here, stored only in this browser. Start with one of these.',
    'settings.heading':'Settings',
    'settings.themeField':'Theme',
    'settings.themeAuto':'Auto (system)',
    'settings.themeLight':'Light — porcelain',
    'settings.themeDark':'Dark — graphite',
    'settings.themeHint':'Auto follows your system. The header Theme button cycles Auto → Light → Dark.',
    'settings.reduceMotionField':'Reduce motion (in addition to your system setting)',
    'settings.themeSaved':'Theme saved.',
    'settings.motionSavedOn':'Reduced motion on.',
    'settings.motionSavedOff':'Reduced motion off.',
    'settings.saveWarningSuffix':' — warning: this browser refused to save (storage full or blocked), so this may reset when you leave. Free up browser storage or leave private browsing, then try again.',
    'settings.languageHeading':'Language',
    'settings.languageField':'Interface language',
    'settings.languageBody':'Finalora is currently available in English only. More languages will appear here only when their translation is complete — never as partial or placeholder text.',
    'settings.keyboardHeading':'Keyboard',
    'settings.keyboard1':'Ctrl/Cmd + K — command center (search, recent, favorites, theme & motion actions); press again or Esc to close',
    'settings.keyboard2':'Arrow keys, Home/End, or first letter — move in the Creative Command Dock (Tab reaches it once)',
    'settings.keyboard3':'Arrow keys + Enter — move and open in command results',
    'settings.keyboard4':'Esc — close dialogs',
    'settings.localDataHeading':'Your local data',
    'settings.localDataBody':'Favorites, recent tools, settings and projects are stored in this browser only (localStorage + IndexedDB). Clearing site data removes them; export project backups from Projects.',
    'settings.storageChecking':'Checking browser storage…',
    'settings.storageUsage':'This browser reports {used} used of {quota} available to this site.',
    'settings.storageUnknown':'Storage usage is not reported by this browser. Projects live here only — export backups from Projects & backups so a browser clear cannot lose them.',
    'settings.clearFavorites':'Clear favorites',
    'settings.confirmClearFavorites':'Remove all favorite tools?',
    'settings.favoritesCleared':'Favorites cleared.',
    'settings.confirmClearRecent':'Clear recent activity?',
    'settings.recentCleared':'Recent activity cleared.',
    'settings.reset':'Reset settings',
    'settings.confirmReset':'Reset theme and motion settings to defaults?',
    'settings.resetDone':'Settings reset to defaults.',
    // Round 36: web install (Settings). Optional, same local app;
    // manual states show instructions and never a button.
    'settings.installHeading':'Install Finalora',
    'settings.installBody':'Optional. Installing adds Finalora to your home screen or app list; it is the same local app — no account, no tracking, and your files stay on this device.',
    'settings.installChecking':'Checking install options in this browser…',
    'settings.installButton':'Install Finalora',
    'settings.installReady':'This browser can install Finalora now.',
    'settings.installInstalled':'You are using Finalora as an installed app on this device.',
    'settings.installManualIos':'On iPhone or iPad Safari: tap Share, then “Add to Home Screen”, then Add. Finalora then opens from your home screen like an app.',
    'settings.installManualGeneric':'Use your browser menu to install: look for “Install app”, “Install Finalora” or “Add to Home Screen”. If no such option appears, this browser cannot install web apps — Finalora still works fully in the browser.',
    'settings.installing':'Opening the browser install prompt…',
    'settings.installAccepted':'Install accepted — your browser is adding Finalora to this device.',
    'settings.installDismissed':'Install dismissed. Nothing changed; you can install later from here or your browser menu.',
    'settings.installInstalledNow':'Finalora installed on this device.',
    'settings.installError':'The browser could not open an install prompt ({error}). Nothing was installed; try your browser menu instead.',
    'settings.installLoadFailed':'Install options could not be loaded here. You can still install from your browser menu, or reload and try again.',
    // R38 storage-safety notices (also used by lazy Passport/Image).
    'storage.importDegradedConfirm':'Warning: existing projects could not be fully read ({error}). Importing could overwrite an unseen project with a matching ID. Cancel writes nothing. Continue?',
    'storage.crossTabNotice':'Another tab changed your Finalora data; this tab may be stale. Reload before editing so you do not overwrite it.',
    'storage.imageDecodeTimeout':'Decoding “{name}” timed out after {seconds}s — try again or convert to PNG/JPEG elsewhere. Nothing uploaded.',
    'ui.progressLabel':'Processing progress',
    'ui.chooseFile':'Choose file',
    'ui.dragHint':'or drag & drop here · processed on this device',
    'ui.dragHintWithLimit':'or drag & drop here · max {limit} per file · processed on this device',
    'ui.fileProcessFailed':'That file could not be processed: {error} — check the file, then choose it again. Nothing was uploaded.',
    'ui.tableRegion':'Table: {names}',
    'ui.table':'Table',
    'ui.validate.chooseFirst':'Choose at least one file first.',
    'ui.validate.empty':'"{name}" is empty (0 bytes) — choose a file with content; an empty file has nothing to process.',
    'ui.validate.tooLarge':"\"{name}\" is {size} — over this tool's {limit} local-processing limit. Try a smaller file; nothing was uploaded.",
    'ui.validate.formatMismatch':"\"{name}\" does not match this tool's accepted formats ({accept}). Choose a file in one of those formats — renaming the file will not convert it. Nothing was uploaded.",
    'ui.drop.none':'That drop contained no file — drop a file from your device, or use the choose button.',
    'ui.drop.firstOnly':'This tool takes one file, so only the first of {count} dropped files was used. Drop the others one at a time.',
    'update.ready':'A new version of Finalora is ready. Reloading keeps your local projects and settings; finish any unsaved tool work first.',
    'update.reloadNow':'Reload now',
    'update.later':'Later',
    // Round 55 UX audit 2 (slow-connection/error recovery): +6 keys,
    // shell catalogue 543 -> 549.
    'common.dismiss':'Dismiss',
    'common.loadingSlow':'Still loading — on a slow connection this can take a while. Keep this tab open; your files stay on this device.',
    'net.offline':'You are offline. Tools already loaded keep working on this device; opening a new studio or page may need a connection. Reconnect, then retry.',
    'net.online':'Back online. You can retry anything that failed to load.',
    'router.loadFailed':'This page failed to load',
    'locale.loadFailed':'That language could not be loaded, so Finalora is showing English. Check your connection, then choose the language again in Settings.',
    'studio.toolsHeading':'{studio} tools',
    // Registry catalogue (Round 7): studio/tool display strings; the
    // registry holds ids + keys and resolves them through t().
    'studio.video.name':'Video Lab',
    'studio.video.short':'Video',
    'studio.video.tag':'Cinematic inspection & preparation',
    'studio.video.material':'Obsidian optical glass · spectral edge',
    'studio.video.desc':'Inspect resolution, aspect, bitrate and publishing fit; extract frames, thumbnails and contact sheets — locally.',
    'studio.image.name':'Image Studio',
    'studio.image.short':'Image',
    'studio.image.tag':'Gallery-grade image refinement',
    'studio.image.material':'Satin ceramic · coral-amber pigment',
    'studio.image.desc':'Compress, convert, resize, crop, compare and analyse images with real canvas encoding.',
    'studio.audio.name':'Audio Lab',
    'studio.audio.short':'Audio',
    'studio.audio.tag':'Acoustic measurement instrument',
    'studio.audio.material':'Brushed titanium · anodized teal',
    'studio.audio.desc':'Waveforms, peaks, clipping, silence, channels, normalisation and BS.1770 loudness measurement.',
    'studio.caption.name':'Caption Studio',
    'studio.caption.short':'Caption',
    'studio.caption.tag':'Editorial subtitle precision',
    'studio.caption.material':'Porcelain paper · ink navy, signal yellow',
    'studio.caption.desc':'Validate, convert, shift, repair and quality-check SRT and WebVTT subtitles.',
    'studio.document.name':'Document Lab',
    'studio.document.short':'Document',
    'studio.document.tag':'Sculptural document handling',
    'studio.document.material':'Folded paper · graphite, stamp red',
    'studio.document.desc':'Inspect, merge, split, organise and render PDFs locally (library code loads from this site only when needed; files never leave your device).',
    'studio.delivery.name':'Delivery Studio',
    'studio.delivery.short':'Delivery',
    'studio.delivery.tag':'Engineered final packaging',
    'studio.delivery.material':'Engineered polymer · violet, amber seal',
    'studio.delivery.desc':'Rename, hash, inventory, register sources and package a professional delivery ZIP.',
    'tool.V01.name':'Video Metadata Inspector',
    'tool.V01.desc':'Container, duration, resolution, aspect, size and codec hints the browser exposes, plus a panel to inventory and strip MP4/MOV container metadata from your own file (unsafe cases refused).',
    'tool.V01.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V02.name':'Video Resolution Analyzer',
    'tool.V02.desc':'Compare dimensions with common publishing presets.',
    'tool.V02.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V03.name':'Aspect Ratio Checker',
    'tool.V03.desc':'Landscape, portrait, square and custom ratio analysis.',
    'tool.V03.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V04.name':'Publishing Specification Checker',
    'tool.V04.desc':'Check against versioned Finalora guidance presets (not platform guarantees).',
    'tool.V04.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V05.name':'Video Frame Extractor',
    'tool.V05.desc':'Extract a frame at any timestamp as PNG/JPEG.',
    'tool.V05.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V06.name':'Video Frame Thumbnail Exporter',
    'tool.V06.desc':'Extract a frame from your video, crop/scale it to 1280×720, optionally add a title bar, and export a JPEG. No artwork is generated.',
    'tool.V06.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V07.name':'Video Contact Sheet Generator',
    'tool.V07.desc':'Chronological grid of sampled frames in one image.',
    'tool.V07.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V08.name':'Video Safe Zone Visualizer',
    'tool.V08.desc':'Configurable interface-overlay and safe-area guides over your video.',
    'tool.V08.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V09.name':'Video Bitrate Estimator',
    'tool.V09.desc':'Average bitrate from file size and duration, with the maths shown.',
    'tool.V09.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V10.name':'Video Segment Exporter',
    'tool.V10.desc':'Re-record a segment locally — usually WebM, or MP4 where the browser encoder offers it.',
    'tool.V10.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.V11.name':'Video Size Estimator',
    'tool.V11.desc':'Estimate output size from duration and encoding assumptions.',
    'tool.V11.formats':'No file needed (optional video ≤500 MB to fill duration)',
    'tool.V12.name':'Video Technical Report',
    'tool.V12.desc':'Downloadable structured report of measured characteristics.',
    'tool.V12.formats':'MP4, WebM, MOV (browser-dependent)',
    'tool.I01.name':'Image Compressor',
    'tool.I01.desc':'Re-encode with adjustable quality or a target size and compare the real output size (it can be larger).',
    'tool.I01.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I02.name':'Image Format Converter',
    'tool.I02.desc':'Convert between PNG, JPEG and WebP by real re-encoding.',
    'tool.I02.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I03.name':'Image Resizer',
    'tool.I03.desc':'Resize by pixels or percentage with aspect lock.',
    'tool.I03.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I04.name':'Precision Image Cropper',
    'tool.I04.desc':'Numeric + preset-ratio crop with live preview.',
    'tool.I04.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I05.name':'Batch Image Processor',
    'tool.I05.desc':'Apply resize/format/quality to many images, download as ZIP (store-only archive).',
    'tool.I05.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I06.name':'Thumbnail Preview Simulator',
    'tool.I06.desc':'Preview at realistic desktop and mobile thumbnail sizes.',
    'tool.I06.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I07.name':'Thumbnail Technical Analyzer',
    'tool.I07.desc':'Dimensions, size, aspect and legibility-scale checks.',
    'tool.I07.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I08.name':'Image Metadata Inspector',
    'tool.I08.desc':'File facts plus PNG chunks / JPEG segments / basic EXIF tags found.',
    'tool.I08.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I09.name':'Image Metadata Remover',
    'tool.I09.desc':'Re-encode pixels only, dropping embedded metadata.',
    'tool.I09.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I10.name':'Image Color Palette Extractor',
    'tool.I10.desc':'Representative palette sampled from actual pixels.',
    'tool.I10.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I11.name':'Image Comparison Studio',
    'tool.I11.desc':'Before/after slider for two images or an original vs processed.',
    'tool.I11.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I12.name':'Image Rotation and Flip',
    'tool.I12.desc':'Rotate 90° steps / arbitrary angle and flip, then export.',
    'tool.I12.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I13.name':'Watermark Studio',
    'tool.I13.desc':'Text or image watermark with opacity, position and scale.',
    'tool.I13.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I14.name':'Image Contact Sheet',
    'tool.I14.desc':'Arrange images into a downloadable grid composition.',
    'tool.I14.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.I15.name':'Image File Size Estimator',
    'tool.I15.desc':'Real trial encodes at several qualities to measure output size.',
    'tool.I15.formats':'PNG, JPEG, WebP, GIF, BMP, AVIF/JPEG XL (where supported)',
    'tool.A01.name':'Audio Metadata Inspector',
    'tool.A01.desc':'Duration, sample rate, channels and container facts, plus a panel to inventory and strip MP3/WAV container metadata from your own file (unsafe cases refused).',
    'tool.A01.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A02.name':'Audio Waveform Visualizer',
    'tool.A02.desc':'Waveform rendered from decoded samples; export PNG.',
    'tool.A02.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A03.name':'Audio Peak Analyzer',
    'tool.A03.desc':'Sample peak per channel in dBFS (not true-peak).',
    'tool.A03.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A04.name':'Audio Clipping Detector',
    'tool.A04.desc':'Samples at/near full scale, method explained.',
    'tool.A04.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A05.name':'Silence Detector',
    'tool.A05.desc':'Regions below your amplitude threshold.',
    'tool.A05.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A06.name':'Audio Channel Analyzer',
    'tool.A06.desc':'Mono/stereo balance, correlation and per-channel RMS.',
    'tool.A06.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A07.name':'Audio Normalization',
    'tool.A07.desc':'Peak-normalize to a target dBFS, or classical-DSP voice-enhance / noise-reduction modes (not AI separation); export WAV.',
    'tool.A07.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A08.name':'Audio Trimmer',
    'tool.A08.desc':'Export a selected segment as WAV.',
    'tool.A08.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A09.name':'Audio Fade Studio',
    'tool.A09.desc':'Fade-in/out with linear or equal-power curves, export WAV.',
    'tool.A09.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A10.name':'Audio to WAV Converter',
    'tool.A10.desc':'Decode and export WAV (16/24-bit PCM, optional mono mixdown and resampling). MP3/AAC encoding is not offered — browsers cannot encode it natively.',
    'tool.A10.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A11.name':'Loudness Analyzer',
    'tool.A11.desc':'Integrated/momentary/short-term loudness per ITU-R BS.1770 (K-weighting + gating), RMS and peak.',
    'tool.A11.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.A12.name':'Audio Quality Report',
    'tool.A12.desc':'Structured technical inspection report download.',
    'tool.A12.formats':'MP3, WAV, OGG, M4A, FLAC*',
    'tool.C01.name':'SRT Validator',
    'tool.C01.desc':'Structure, timestamps and sequence numbering checks.',
    'tool.C01.formats':'.srt',
    'tool.C02.name':'WebVTT Validator',
    'tool.C02.desc':'WEBVTT header, cue timing and syntax checks.',
    'tool.C02.formats':'.vtt',
    'tool.C03.name':'Subtitle Format Converter',
    'tool.C03.desc':'Convert SRT ↔ WebVTT preserving timing and text.',
    'tool.C03.formats':'.srt, .vtt',
    'tool.C04.name':'Subtitle Time Shifter',
    'tool.C04.desc':'Shift all cues by a signed offset with validation.',
    'tool.C04.formats':'.srt, .vtt',
    'tool.C05.name':'Subtitle Reading-Speed Analyzer',
    'tool.C05.desc':'Characters-per-second per cue; flags dense captions.',
    'tool.C05.formats':'.srt, .vtt',
    'tool.C06.name':'Subtitle Line-Length Checker',
    'tool.C06.desc':'Lines exceeding your configurable limit.',
    'tool.C06.formats':'.srt, .vtt',
    'tool.C07.name':'Subtitle Overlap Detector',
    'tool.C07.desc':'Overlapping or invalid cue time ranges.',
    'tool.C07.formats':'.srt, .vtt',
    'tool.C08.name':'Subtitle Text Extractor',
    'tool.C08.desc':'Readable plain-text transcript from a subtitle file.',
    'tool.C08.formats':'.srt, .vtt',
    'tool.C09.name':'Subtitle Editor',
    'tool.C09.desc':'Edit cue timing/text in a table, preview, export.',
    'tool.C09.formats':'.srt, .vtt',
    'tool.C10.name':'Subtitle Repair',
    'tool.C10.desc':'Fix safely correctable structure; shows every change first.',
    'tool.C10.formats':'.srt, .vtt',
    'tool.C11.name':'Subtitle Merger',
    'tool.C11.desc':'Combine files in your order with per-file offsets.',
    'tool.C11.formats':'.srt, .vtt',
    'tool.C12.name':'Subtitle Quality Report',
    'tool.C12.desc':'Measured findings, warnings and remaining errors.',
    'tool.C12.formats':'.srt, .vtt',
    'tool.D01.name':'PDF Metadata Inspector',
    'tool.D01.desc':'Pages and document properties, plus metadata editing (info dictionary only; XMP is not rewritten).',
    'tool.D01.formats':'.pdf',
    'tool.D02.name':'PDF Merge',
    'tool.D02.desc':'Combine PDFs locally into one document.',
    'tool.D02.formats':'.pdf',
    'tool.D03.name':'PDF Split',
    'tool.D03.desc':'Split into page ranges, one PDF per range (ZIP).',
    'tool.D03.formats':'.pdf',
    'tool.D04.name':'PDF Page Extractor',
    'tool.D04.desc':'Extract selected pages into a new PDF.',
    'tool.D04.formats':'.pdf',
    'tool.D05.name':'PDF Page Organizer',
    'tool.D05.desc':'Reorder, remove and rotate pages, then export.',
    'tool.D05.formats':'.pdf',
    'tool.D06.name':'Image to PDF',
    'tool.D06.desc':'Images into a configurable PDF (page size, fit, margins).',
    'tool.D06.formats':'PNG, JPEG',
    'tool.D07.name':'PDF Page Preview',
    'tool.D07.desc':'Render pages locally to inspect layout.',
    'tool.D07.formats':'.pdf',
    'tool.D08.name':'PDF Page to Image',
    'tool.D08.desc':'Export rendered pages as PNG/JPEG.',
    'tool.D08.formats':'.pdf',
    'tool.D09.name':'Text Statistics Analyzer',
    'tool.D09.desc':'Characters, words, sentences, paragraphs, reading time.',
    'tool.D09.formats':'.txt, .md or paste',
    'tool.D10.name':'Document Publishing Checklist',
    'tool.D10.desc':'Your own tick-off pre-delivery checklist; the documents themselves are not verified.',
    'tool.D10.formats':'Any files',
    'tool.D11.name':'Document Inventory',
    'tool.D11.desc':'Inventory of files with sizes, types and hashes.',
    'tool.D11.formats':'Any files',
    'tool.D12.name':'Document Technical Report',
    'tool.D12.desc':'Structured inspection summary download.',
    'tool.D12.formats':'.pdf, .txt, .md',
    'tool.E01.name':'Batch File Renamer',
    'tool.E01.desc':'Prefix, suffix, numbering, find/replace patterns; ZIP or list.',
    'tool.E01.formats':'Any files',
    'tool.E02.name':'Readable Filename Generator',
    'tool.E02.desc':'Readable lowercase hyphenated filenames (no ranking promises).',
    'tool.E02.formats':'Any files or text',
    'tool.E03.name':'Duplicate File Detector',
    'tool.E03.desc':'Exact duplicates by SHA-256 content hash.',
    'tool.E03.formats':'Any files',
    'tool.E04.name':'SHA-256 File Hash Generator',
    'tool.E04.desc':'Cryptographic integrity identifiers for your files.',
    'tool.E04.formats':'Any files',
    'tool.E05.name':'File Integrity Verifier',
    'tool.E05.desc':'Compare a file hash with an expected value.',
    'tool.E05.formats':'Any file',
    'tool.E06.name':'File Inventory Generator',
    'tool.E06.desc':'Downloadable CSV/JSON/Markdown file inventory.',
    'tool.E06.formats':'Any files',
    'tool.E07.name':'Project Manifest Generator',
    'tool.E07.desc':'Structured project metadata and asset manifest JSON.',
    'tool.E07.formats':'Any files',
    'tool.E08.name':'ZIP Package Creator',
    'tool.E08.desc':'Organised delivery archive under a single folder name, built locally.',
    'tool.E08.formats':'Any files',
    'tool.E09.name':'Copyright Source Register',
    'tool.E09.desc':'Record asset origins, licences and attribution (your records, not proof), plus an embedded-provenance inventory. Stored in this browser only.',
    'tool.E09.formats':'Form + register JSON import',
    'tool.E10.name':'Version Comparison',
    'tool.E10.desc':'Compare two manifests/hashes: added, removed, changed.',
    'tool.E10.formats':'.json manifests',
    'tool.E11.name':'Professional Delivery Checklist',
    'tool.E11.desc':'Customisable completion checklist with export.',
    'tool.E11.formats':'Form + preset JSON import',
    'tool.E12.name':'Client Delivery Report',
    'tool.E12.desc':'Professionally styled printable delivery report.',
    'tool.E12.formats':'Any files + form',
  }),
});

export const availableLocales=()=>Object.values(LOCALES).filter(l=>l.complete);
// Exact codes and regional variants of a complete locale ('en-US'->'en');
// anything else resolves to the default, inventing no language.
export function resolveLocale(code){
  if(typeof code!=='string')return DEFAULT_LOCALE;
  const norm=code.trim().toLowerCase().replace('_','-');
  if(LOCALES[norm]?.complete)return norm;
  const base=norm.split('-')[0];
  return LOCALES[base]?.complete?base:DEFAULT_LOCALE;
}
export const isSupportedLocale=code=>
  typeof code==='string'&&!!LOCALES[code.trim().toLowerCase()]?.complete;
export const localeInfo=code=>LOCALES[resolveLocale(code)];
export const localeDir=code=>localeInfo(code).dir;

// Lazy catalogues: 'shell' must match inline English exactly;
// identical re-register no-ops, conflicts refused, no shell claims.
const LAZY=new Map(),LAZY_NS=new Map();
const validMessage=v=>(typeof v==='string'&&!!v.trim())||
  (!!v&&typeof v==='object'&&typeof v.other==='string'&&!!v.other.trim()
   &&Object.values(v).every(x=>typeof x==='string'&&!!x.trim()));
const phSet=s=>[...new Set([...String(s).matchAll(/\{(\w+)\}/g)]
  .map(m=>m[1]))].sort().join();
export function registerMessages(namespace,locale,messages){
  if(!/^[a-z][a-z0-9-]*$/.test(namespace??'')
    ||!isSupportedLocale(locale)||!messages||typeof messages!=='object')
    return false;
  const code=locale.trim().toLowerCase(),entries=Object.entries(messages),
    shell=namespace==='shell';
  if(!entries.length)return false;
  const cats=new Intl.PluralRules(code).resolvedOptions().pluralCategories;
  for(const [key,value]of entries)
    if((!shell&&(!key.startsWith(namespace+'.')
        ||Object.hasOwn(MESSAGES[DEFAULT_LOCALE],key)))
      ||!/^[a-z][\w-]*(\.[\w-]+)+$/i.test(key)
      ||/(^|\.)(__proto__|constructor|prototype)(\.|$)/i.test(key)
      ||!validMessage(value)
      ||(typeof value==='object'
        &&Object.keys(value).some(c=>!cats.includes(c))))return false;
  const id=namespace+'\0'+code,keys=entries.map(([k])=>k).sort().join('\0');
  if(LAZY_NS.has(id)) // idempotent only when identical, else refuse whole
    return LAZY_NS.get(id)===keys&&entries.every(([k,v])=>
      JSON.stringify(LAZY.get(code+'\0'+k))===JSON.stringify(v));
  // Inline shell is authoritative: identical re-register is a
  // no-op, never an override.
  if(shell&&MESSAGES[code])
    return keys===Object.keys(MESSAGES[code]).sort().join('\0')
      &&entries.every(([k,v])=>
        JSON.stringify(MESSAGES[code][k])===JSON.stringify(v));
  // Completeness: non-English matches English keys + placeholders
  // (shell reference: the inline English catalogue).
  if(code!==DEFAULT_LOCALE){
    const ref=shell?Object.keys(MESSAGES[DEFAULT_LOCALE]).sort().join('\0')
      :LAZY_NS.get(namespace+'\0'+DEFAULT_LOCALE);
    if(ref!==keys)return false;
    for(const [k,v]of entries){
      const e=shell?MESSAGES[DEFAULT_LOCALE][k]
        :LAZY.get(DEFAULT_LOCALE+'\0'+k),
        want=phSet(typeof e==='string'?e:Object.values(e).join(' '));
      if((typeof v==='string'?[v]:Object.values(v))
        .some(f=>phSet(f)!==want))return false;
    }
  }
  LAZY_NS.set(id,keys);
  for(const [k,v]of entries)LAZY.set(code+'\0'+k,
    typeof v==='string'?v:Object.freeze({...v}));
  return true;
}

// Fallback: requested locale -> English -> the key itself (never blank).
export function translate(locale,key,params){
  const code=resolveLocale(locale);
  // hasOwn: a key like 'constructor' must not resolve via Object.prototype.
  const lookup=c=>Object.hasOwn(MESSAGES[c]??{},key)
    ?MESSAGES[c][key]:LAZY.get(c+'\0'+key);
  let value=lookup(code)??lookup(DEFAULT_LOCALE);
  if(value===undefined)return String(key);
  if(value&&typeof value==='object'){
    const count=Number(params?.count);
    let category='other';
    try{category=new Intl.PluralRules(code).select(count);}catch{/* keep other */}
    value=value[category]??value.other??String(key);
  }
  return String(value).replace(/\{(\w+)\}/g,(match,name)=>{
    if(!params||!Object.prototype.hasOwnProperty.call(params,name)
      ||params[name]===null||params[name]===undefined)return match;
    const v=params[name];
    return typeof v==='number'?formatNumber(v,undefined,code):String(v);
  });
}

export function formatNumber(value,options,locale){
  const n=Number(value);
  if(!Number.isFinite(n))return '—';
  try{return new Intl.NumberFormat(resolveLocale(locale??currentLocale),options).format(n);}
  catch{return String(n);}
}
function toDate(value){
  const d=value instanceof Date?value:new Date(value);
  return Number.isNaN(d.getTime())?null:d;
}
export function formatDate(value,options,locale){
  const d=toDate(value);if(!d)return '—';
  try{return new Intl.DateTimeFormat(resolveLocale(locale??currentLocale),
    options??{dateStyle:'medium'}).format(d);}
  catch{return d.toISOString().slice(0,10);}
}
export function formatDateTime(value,options,locale){
  return formatDate(value,options??{dateStyle:'medium',timeStyle:'short'},locale);
}
// Same unit ladder as lib/text.js formatBytes, locale-formatted mantissa.
export function formatBytes(bytes,locale){
  const n=Number(bytes);
  if(!Number.isFinite(n))return '—';
  const units=['B','KB','MB','GB','TB'];let i=0,v=Math.abs(n);
  while(v>=1024&&i<units.length-1){v/=1024;i++;}
  const mantissa=formatNumber(v,{maximumFractionDigits:(v>=100||i===0)?0:1,
    minimumFractionDigits:(v>=100||i===0)?0:1},locale);
  return `${n<0?'-':''}${mantissa} ${units[i]}`;
}

// Locale state: 'finalora:' prefix, JSON-encoded, storage-guarded.
const STORAGE_KEY='finalora:locale';
function loadPersistedLocale(){
  try{
    const raw=globalThis.localStorage?.getItem(STORAGE_KEY);
    return resolveLocale(raw===null||raw===undefined?undefined:JSON.parse(raw));
  }catch{return DEFAULT_LOCALE;}
}
let currentLocale=loadPersistedLocale();
export const getLocale=()=>currentLocale;
// Only a registered complete locale can be selected.
export function setLocale(code){
  if(!isSupportedLocale(code))return currentLocale;
  currentLocale=code.trim().toLowerCase();
  try{globalThis.localStorage?.setItem(STORAGE_KEY,JSON.stringify(currentLocale));}
  catch{/* persistence is best-effort; the in-memory locale still applies */}
  return currentLocale;
}
// apply=false: app.js loads lazy catalogues before binding.
export function syncLocaleFromStorage(apply=true){
  currentLocale=loadPersistedLocale();
  return apply?applyLocale():localeInfo(currentLocale);
}
// Session-only English fallback; persisted preference retries next boot.
export const useEnglishFallback=()=>(currentLocale=DEFAULT_LOCALE);
export const t=(key,params)=>translate(currentLocale,key,params);

// DOM: <html lang/dir> + data-i18n* binding (static English fallback).
const BINDINGS=[
  ['[data-i18n]','i18n',el=>{el.textContent=t(el.dataset.i18n);}],
  ['[data-i18n-aria-label]','i18nAriaLabel',el=>el.setAttribute('aria-label',t(el.dataset.i18nAriaLabel))],
  ['[data-i18n-placeholder]','i18nPlaceholder',el=>el.setAttribute('placeholder',t(el.dataset.i18nPlaceholder))],
  ['[data-i18n-title]','i18nTitle',el=>el.setAttribute('title',t(el.dataset.i18nTitle))],
  ['[data-i18n-content]','i18nContent',el=>el.setAttribute('content',t(el.dataset.i18nContent))],
];
export function applyLocale(scope){
  const info=localeInfo(currentLocale);
  const doc=scope?.documentElement?scope:globalThis.document;
  if(!doc)return info;
  doc.documentElement.lang=info.code;
  doc.documentElement.dir=info.dir;
  const root=scope?.querySelectorAll?scope:doc;
  for(const [selector,,bind] of BINDINGS)
    root.querySelectorAll(selector).forEach(bind);
  return info;
}
