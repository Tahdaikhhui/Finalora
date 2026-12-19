// Finalora service worker — offline app shell, privacy-local.
//
// VERSION BUMP RULE: bump SW_VERSION on every release that changes any
// precached file. The cache names embed it; activation deletes every
// older finalora-* cache. There is no build step to hash files with, so
// this manual constant is the version — forgetting it means returning
// visitors keep the previous shell until a navigation fetches fresh HTML
// (navigations are network-first, so they still converge; static assets
// are stale-while-revalidate, so they converge one visit later).
//
// What is cached, and what never is:
// - Precache (install): ONLY the app shell core listed below (~240 KB raw).
//   Deliberately NOT precached: vendor/pdf/* (~1.9 MB Document Lab engine),
//   assets/og.png (social crawlers only), tool/studio modules, Passport.
// - Runtime: same-origin GET static assets (js/css/assets/manifest and
//   vendor/pdf/*) are cached after their first real use, so a studio or
//   Document Lab opened once online also opens offline. Nothing is
//   fetched speculatively.
// - NEVER cached: cross-origin requests, non-GET, blob:/data: URLs (user
//   files and downloads), range requests, or anything with a query string
//   other than none — user content never enters Cache Storage.
// - Navigations are network-first: fresh HTML whenever online, cached
//   shell only as the offline fallback. No stale-forever page.
// - No automatic skipWaiting: a new worker waits until the user accepts
//   the update notice in app.js (Reload posts SKIP_WAITING), so an open
//   tool is never swapped mid-task.
const SW_VERSION='v49'; // Round 65: shell CSS/JS changed (discoverability intros, compact short-height dock)
const SHELL_CACHE=`finalora-shell-${SW_VERSION}`;
const RUNTIME_CACHE=`finalora-runtime-${SW_VERSION}`;
// Relative to this worker's scope, so the GitHub Pages /Finalora/ subpath
// and a local server root both work unchanged.
// Round 56: command-center.js and pages-secondary.js are lazy
// shell chunks, deliberately not precached (like pages-longform.js);
// they runtime-cache after first use, so homepage-only visitors
// never download them. A first-ever offline open fails honestly
// with the in-dialog / route Retry instead of fake content.
const PRECACHE=[
  './',
  'index.html',
  'css/styles.css',
  'js/app.js',
  'js/ui.js',
  'js/icons.js',
  'js/store.js',
  'js/pages.js',
  'js/lib/registry.js',
  'js/lib/i18n.js',
  'js/lib/load-module.js',
  'js/lib/format.js',
  // hash.js deliberately not precached (Round 45): no shell module
  // imports it; its importers (tools/batch/worker/Passport inspect)
  // are all lazy and runtime-cache it after first use.
  'js/lib/presets.js',
  'manifest.webmanifest',
  'assets/favicon.svg',
];
// Binary icons are uploaded separately from the text snapshot push, so
// they may legitimately be absent on a fresh deploy. They are precached
// best-effort (individually, failures ignored) — never via addAll, whose
// all-or-nothing semantics would silently kill offline entirely.
const OPTIONAL_PRECACHE=[
  'assets/favicon-32.png',
  'assets/icon-192.png',
];

self.addEventListener('install',event=>{
  // No skipWaiting here on purpose (see header). If any precache fetch
  // fails, install fails and the previous worker keeps serving — a
  // half-cached shell is never activated.
  event.waitUntil(caches.open(SHELL_CACHE).then(async cache=>{
    // cache:'reload' bypasses the HTTP cache: addAll otherwise may
    // precache the previous shell under the new version's name.
    const fresh=path=>new Request(path,{cache:'reload'});
    await cache.addAll(PRECACHE.map(fresh));
    await Promise.allSettled(OPTIONAL_PRECACHE.map(p=>cache.add(fresh(p))));
  }));
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keep=new Set([SHELL_CACHE,RUNTIME_CACHE]);
    const names=await caches.keys();
    await Promise.all(names
      .filter(name=>name.startsWith('finalora-')&&!keep.has(name))
      .map(name=>caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message',event=>{
  if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting();
});

const isCacheableStatic=url=>
  /\.(?:js|css|svg|png|webmanifest)$/.test(url.pathname);

self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET')return;
  let url;
  try{url=new URL(request.url);}catch{return;}
  // Same-origin only; blob:/data:/cross-origin (user files, downloads,
  // anything external) always go straight to the browser untouched.
  if(url.origin!==self.location.origin)return;
  if(request.headers.has('range'))return;
  if(url.search)return; // query-string requests are never cached

  if(request.mode==='navigate'){
    // Network-first: never serve stale HTML while online. Offline, fall
    // back to the cached shell (hash routing renders the right route).
    event.respondWith((async()=>{
      try{
        const fresh=await fetch(request);
        // Only the app shell itself may refresh the cached shell:
        // caching any same-origin navigation (e.g. an asset URL
        // opened directly) as index.html would poison offline mode.
        const scopePath=new URL(self.registration.scope).pathname;
        const isShell=url.pathname===scopePath
          ||url.pathname===scopePath+'index.html';
        if(fresh&&fresh.ok&&isShell){
          const cache=await caches.open(SHELL_CACHE);
          // waitUntil: a floating put can be killed when the fetch
          // event ends (shell silently never updates) and a quota
          // rejection would be unhandled.
          event.waitUntil(cache.put('index.html',fresh.clone())
            .catch(()=>{/* quota: fresh page still served */}));
        }
        return fresh;
      }catch{
        const cache=await caches.open(SHELL_CACHE);
        const shell=await cache.match('index.html');
        if(shell)return shell;
        throw new Error('Offline and no cached shell yet.');
      }
    })());
    return;
  }

  if(!isCacheableStatic(url))return;
  // Stale-while-revalidate for static assets (including vendor/pdf/* and
  // lazy tool modules after first use): instant + offline-capable, and
  // refreshed in the background for the next visit. Only successful,
  // basic (same-origin, non-opaque) responses are stored.
  event.respondWith((async()=>{
    const cache=await caches.open(RUNTIME_CACHE);
    const shell=await caches.open(SHELL_CACHE);
    // Runtime first: it holds the revalidated copy. Checking the
    // precached shell first would shadow every refresh forever (the
    // shell copy is only replaced on a version bump), so precached
    // assets could never converge when SW_VERSION was not bumped.
    const cached=(await cache.match(request))||(await shell.match(request));
    const network=fetch(request).then(async response=>{
      if(response&&response.ok&&response.type==='basic'){
        try{await cache.put(request,response.clone());}catch{/* quota: serve anyway */}
      }
      return response;
    });
    if(cached){
      event.waitUntil(network.catch(()=>{}));
      return cached;
    }
    return network;
  })());
});
