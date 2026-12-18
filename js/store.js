// Local persistence: IndexedDB for projects, localStorage for prefs/favorites/recent.
// Browser storage can be cleared by the user/browser — never claim permanence.
const LS={get(k,d){try{const v=localStorage.getItem('finalora:'+k);return v?JSON.parse(v):d;}catch{return d;}},
  set(k,v){try{localStorage.setItem('finalora:'+k,JSON.stringify(v));}catch{}}};
export const prefs={
  get theme(){return LS.get('theme','auto');},set theme(v){LS.set('theme',v);},
  get favorites(){return LS.get('favorites',[]);},
  toggleFavorite(id){const f=new Set(this.favorites);f.has(id)?f.delete(id):f.add(id);LS.set('favorites',[...f]);return f.has(id);},
  isFavorite(id){return this.favorites.includes(id);},
  get recent(){return LS.get('recent',[]);},
  pushRecent(id){LS.set('recent',[id,...this.recent.filter(x=>x!==id)].slice(0,12));},
  get settings(){return LS.get('settings',{reduceMotion:false,commandKey:'k'});},
  set settings(v){LS.set('settings',v);}
};
function openDb(){
  return new Promise((resolve,reject)=>{
    if(!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable in this browser'));
    const req=indexedDB.open('finalora',1);
    req.onupgradeneeded=()=>{req.result.createObjectStore('projects',{keyPath:'id'});};
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
async function tx(mode,fn){
  const db=await openDb();
  return new Promise((resolve,reject)=>{
    const t=db.transaction('projects',mode),store=t.objectStore('projects');
    const out=fn(store);
    t.oncomplete=()=>resolve(out.result!==undefined?out.result:out);
    t.onerror=()=>reject(t.error);
    if(out&&out.onsuccess!==undefined){out.onsuccess=()=>resolve(out.result);out.onerror=()=>reject(out.error);}
  }).finally(()=>db.close());
}
export const projects={
  async list(){try{const all=await tx('readonly',s=>s.getAll());return (all||[]).sort((a,b)=>b.updatedAt-a.updatedAt);}
    catch{return LS.get('projects-fallback',[]);}},
  async get(id){return (await this.list()).find(p=>p.id===id)||null;},
  async save(p){p.updatedAt=Date.now();
    try{await tx('readwrite',s=>s.put(p));}
    catch{const all=LS.get('projects-fallback',[]);const i=all.findIndex(x=>x.id===p.id);
      i>=0?all[i]=p:all.push(p);LS.set('projects-fallback',all);}
    return p;},
  async remove(id){try{await tx('readwrite',s=>s.delete(id));}catch{}
    LS.set('projects-fallback',LS.get('projects-fallback',[]).filter(p=>p.id!==id));},
};
export function newProject(name,presetId='youtube'){
  return {id:'p-'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
    name:name||'Untitled project',presetId,createdAt:Date.now(),updatedAt:Date.now(),
    assets:[],checks:{},sources:[],checklist:[],history:[]};
}
export async function storageEstimate(){
  try{if(navigator.storage?.estimate){const e=await navigator.storage.estimate();
    return {usage:e.usage||0,quota:e.quota||0};}}catch{}
  return null;
}
