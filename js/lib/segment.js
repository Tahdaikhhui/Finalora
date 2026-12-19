// Round 54 adopt-now-guarded Intl.Segmenter + Temporal. Lazy-only
// via lib/text.js (off the homepage graph, Round 33); homepage
// modules format.js/i18n.js are deliberately untouched.
// Injectable env ({Segmenter}/{Temporal}): omitted reads the
// platform global, given-without-the-key forces the fallback, so
// tests prove fallback identity. Fallbacks are pre-Round-54
// behaviour verbatim (word regex + code-point counts; strict
// Gregorian calendar math). Results carry a method label because
// ICU segmentation data varies by runtime: counts are measured
// by a named method, never canonical constants.

const wordRe=()=>/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;

// Cached segmenters for the platform constructor only; injected
// constructors are built per call so test fakes stay isolated.
const cache=new Map();
function segmenter(env,locale,granularity){
  const Ctor=env===undefined?globalThis.Intl?.Segmenter:env?.Segmenter;
  if(typeof Ctor!=='function')return null;
  if(env!==undefined){
    try{return new Ctor(locale,{granularity});}catch{return null;}
  }
  const key=granularity+'\0'+String(locale??'');
  if(!cache.has(key)){
    try{cache.set(key,new Ctor(locale,{granularity}));}
    catch{cache.set(key,null);}
  }
  return cache.get(key);
}
// Segment list, or null when absent/throwing/malformed: callers
// then use the whole fallback, never mixing methods in one count.
function segments(env,locale,granularity,text){
  const seg=segmenter(env,locale,granularity);
  if(!seg||typeof seg.segment!=='function')return null;
  try{
    const out=[];
    for(const part of seg.segment(text)){
      if(!part||typeof part.segment!=='string')return null;
      out.push(part);
    }
    return out;
  }catch{return null;}
}

export function wordTokens(text,{env,locale}={}){
  const t=String(text),parts=segments(env,locale,'word',t);
  return parts
    ?{tokens:parts.filter(p=>p.isWordLike).map(p=>p.segment),
      method:'intl-segmenter'}
    :{tokens:t.match(wordRe())||[],method:'regex-fallback'};
}
export function graphemeCounts(text,{env,locale}={}){
  const t=String(text),parts=segments(env,locale,'grapheme',t);
  if(!parts)return {characters:[...t].length,
    charactersNoSpaces:[...t.replace(/\s/g,'')].length,
    method:'regex-fallback'};
  let charactersNoSpaces=0;
  for(const p of parts)if(!/^\s+$/u.test(p.segment))charactersNoSpaces++;
  return {characters:parts.length,charactersNoSpaces,
    method:'intl-segmenter'};
}
// One consistent count set for textStats: both granularities from
// Segmenter or both from fallback, so words<=charactersNoSpaces
// and avgWordLength stays derivable from exported counts (D09
// cross-checks both). Segmenter avgWordLength is mean grapheme
// length of word tokens (letters/words would exceed grapheme
// charactersNoSpaces/words for conjuncts, e.g. Bengali ক্ষ =
// 2 letters, 1 grapheme); fallback is historical letters/words.
export function textCounts(text,{env,locale}={}){
  const t=String(text);
  const wordParts=segments(env,locale,'word',t);
  const graphemeParts=wordParts?segments(env,locale,'grapheme',t):null;
  if(!wordParts||!graphemeParts)return fallbackCounts(t);
  const tokens=wordParts.filter(p=>p.isWordLike).map(p=>p.segment);
  let charactersNoSpaces=0,tokenGraphemes=0;
  for(const p of graphemeParts)
    if(!/^\s+$/u.test(p.segment))charactersNoSpaces++;
  const tokenLengths=new Map(); // repeated words segment once
  for(const token of tokens){
    if(!tokenLengths.has(token)){
      const g=segments(env,locale,'grapheme',token);
      if(!g)return fallbackCounts(t);
      tokenLengths.set(token,g.length);
    }
    tokenGraphemes+=tokenLengths.get(token);
  }
  return {tokens,words:tokens.length,characters:graphemeParts.length,
    charactersNoSpaces,method:'intl-segmenter',
    avgWordLength:tokens.length
      ?Math.round(tokenGraphemes/tokens.length*100)/100:0};
}
function fallbackCounts(t){
  const tokens=t.match(wordRe())||[];
  const letters=(t.match(/\p{L}/gu)||[]).length;
  return {tokens,words:tokens.length,characters:[...t].length,
    charactersNoSpaces:[...t.replace(/\s/g,'')].length,
    method:'regex-fallback',
    avgWordLength:tokens.length
      ?Math.round(letters/tokens.length*100)/100:0};
}

// Temporal plain dates (guarded). Strict YYYY-MM-DD only: no time
// or zone, so no timezone shift can move the day, and impossible
// dates (2026-02-30) are rejected instead of Date rolling over
// to March. The fallback validates the same calendar, so valid
// inputs agree on both paths and invalid ones reject on both.
// Not wired into i18n formatDate: i18n.js is homepage-graph and
// its margin above the 3,000 gz pin is ~187 gz.
const PLAIN_DATE_RE=/^(\d{4})-(\d{2})-(\d{2})$/;
const daysInMonth=(y,m)=>[31,y%4===0&&(y%100!==0||y%400===0)?29:28,
  31,30,31,30,31,31,30,31,30,31][m-1];
function temporalOf(env){
  const T=env===undefined?globalThis.Temporal:env?.Temporal;
  return T&&typeof T.PlainDate?.from==='function'?T:null;
}
// {date:'YYYY-MM-DD',method} or null (no trimming, no times).
export function parsePlainDate(value,{env}={}){
  if(typeof value!=='string')return null;
  const m=PLAIN_DATE_RE.exec(value);
  if(!m)return null;
  const [y,mo,d]=[+m[1],+m[2],+m[3]],T=temporalOf(env);
  if(T){
    try{
      const p=T.PlainDate.from(value,{overflow:'reject'});
      if(p.year!==y||p.month!==mo||p.day!==d)return null;
      return {date:value,method:'temporal'};
    }catch{return null;} // Temporal rejection is final
  }
  return mo>=1&&mo<=12&&d>=1&&d<=daysInMonth(y,mo)
    ?{date:value,method:'date-fallback'}:null;
}
// Signed whole days a->b ({days,method}), null if either invalid.
export function plainDateDiffDays(a,b,{env}={}){
  const pa=parsePlainDate(a,{env}),pb=parsePlainDate(b,{env});
  if(!pa||!pb)return null;
  if(pa.method==='temporal'){
    try{
      const T=temporalOf(env),days=T.PlainDate.from(pa.date)
        .until(T.PlainDate.from(pb.date),{largestUnit:'days'}).days;
      if(Number.isInteger(days))return {days,method:'temporal'};
    }catch{/* identical calendar math below */}
  }
  const utc=s=>{
    const [y,mo,d]=s.split('-').map(Number),dt=new Date(0);
    dt.setUTCFullYear(y,mo-1,d);dt.setUTCHours(0,0,0,0);
    return dt.getTime();
  };
  return {days:Math.round((utc(pb.date)-utc(pa.date))/86400000),
    method:'date-fallback'};
}
