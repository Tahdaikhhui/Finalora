// Dynamic-import retry helper: backoff, success-only caching, honest rethrow.
const defaultSleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function normalizeRetries(retries){
  if(retries===undefined)return 2;
  const n=Number(retries);
  if(!Number.isFinite(n))return 2;
  return Math.min(10,Math.max(0,Math.floor(n)));
}
function normalizeMs(value,fallback){
  if(value===undefined)return fallback;
  const n=Number(value);
  if(!Number.isFinite(n)||n<0)return fallback;
  return Math.min(60000,n);
}

export async function loadModule(loaderFn,options={}){
  if(typeof loaderFn!=='function')
    throw new TypeError('loadModule requires a loader function, e.g. ()=>import("./x.js")');
  const {retries,delay,maxDelay,sleep,onRetry}=options||{};
  const maxRetries=normalizeRetries(retries);
  const baseDelay=normalizeMs(delay,300);
  const cap=normalizeMs(maxDelay,4000);
  const wait=typeof sleep==='function'?sleep:defaultSleep;
  let attempt=0;
  for(;;){
    try{
      return await loaderFn(attempt);
    }catch(error){
      if(attempt>=maxRetries)throw error;
      const delayMs=Math.min(cap,baseDelay*2**attempt);
      if(typeof onRetry==='function'){
        try{onRetry({attempt,nextAttempt:attempt+1,delayMs,error});}catch{/* announce-only */}
      }
      attempt++;
      if(delayMs>0){
        try{await wait(delayMs);}catch{/* retry regardless */}
      }
    }
  }
}

export function createLazyLoader(loaderFn,options={}){
  if(typeof loaderFn!=='function')
    throw new TypeError('createLazyLoader requires a loader function, e.g. ()=>import("./x.js")');
  let cached=null; // Promise<module> once loading has started; cleared on failure
  return function load(){
    if(!cached){
      cached=loadModule(loaderFn,options).catch(error=>{
        cached=null;
        throw error;
      });
    }
    return cached;
  };
}
