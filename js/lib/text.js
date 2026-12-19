// Pure text / naming logic.
// formatBytes moved to lib/format.js (Round 33 homepage split);
// re-exported here so existing importers keep the identical function.
import {formatBytes} from './format.js';
export {formatBytes};
// Round 54: guarded Intl.Segmenter counting + Temporal plain dates
// live in lazy lib/segment.js; re-exported so tool modules reach
// them through the one text helper they already import.
import {textCounts,wordTokens,graphemeCounts} from './segment.js';
export {parsePlainDate,plainDateDiffDays,wordTokens,graphemeCounts}
  from './segment.js';
// Word/character counts come from textCounts: Intl.Segmenter when
// the runtime has it (Thai/CJK/Bengali word breaks, grapheme
// characters), the historical regex/code-point counts verbatim
// when it does not. countMethod labels which produced the numbers
// (ICU data varies by runtime, so counts are not canonical).
// opts {env,locale} is injectable for tests; callers omit it.
export function textStats(text,opts){
  const t=String(text);
  const counts=textCounts(t,opts),words=counts.words;
  // Linear sentence scan (the regex form was quadratic on
  // punctuation-free text): a terminator run preceded by a
  // non-terminator ends a sentence; a trailing word run adds one.
  let term=0,pend=false,word=false;
  for(const ch of t){
    if('.!?…'.includes(ch)){if(pend){term++;pend=word=false;}}
    else{pend=true;if(!word&&/[\p{L}\p{N}]/u.test(ch))word=true;}
  }
  const sentences=term+(word?1:0);
  const paragraphs=t.split(/\n\s*\n/).filter(p=>p.trim()).length;
  const lines=t?t.split('\n').length:0;
  return {characters:counts.characters,
    charactersNoSpaces:counts.charactersNoSpaces,words,sentences,
    paragraphs,lines,
    readingMinutes:Math.round(words/200*100)/100,speakingMinutes:Math.round(words/150*100)/100,
    avgWordLength:counts.avgWordLength,countMethod:counts.method};
}
// Finite-number coercion for form inputs: NaN/empty/out-of-range never propagate.
// Linear tag stripper (regex form is quadratic on hostile '<' text).
export function stripTagsLinear(s,replacement=''){
  const str=String(s);let out='',i=0;
  while(i<str.length){
    const lt=str.indexOf('<',i);
    if(lt===-1){out+=str.slice(i);break;}
    const gt=str.indexOf('>',lt+1);
    if(gt===-1){out+=str.slice(i);break;}
    if(gt===lt+1){out+=str.slice(i,lt+1);i=lt+1;continue;}
    out+=str.slice(i,lt)+replacement;i=gt+1;
  }
  return out;
}
export function num(value,fallback=0,min=-Infinity,max=Infinity){
  if(value===null||value===undefined||(typeof value==='string'&&!value.trim()))
    return Math.min(max,Math.max(min,fallback));
  const n=Number(value);
  if(!Number.isFinite(n)) return Math.min(max,Math.max(min,fallback));
  return Math.min(max,Math.max(min,n));
}
const RESERVED=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
// One filename safe for download / ZIP entry: no path separators, no characters
// illegal on Windows/macOS, no trailing dots/spaces, no reserved device names.
export function sanitizeFilename(name,fallback='file'){
  // Bidi overrides/isolates and direction marks are stripped too: a name
  // like 'invoice\u202Efdp.exe' renders reversed and spoofs its extension
  // in file managers and ZIP listings (same set sanitizeDisplayName uses).
  let s=String(name??'')
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .replace(/[\\/:*?\"<>|\u0000-\u001f\u007f]/g,'-')
    .replace(/\s+/g,' ').replace(/^[-.\s]+/,'').replace(/[.\s]+$/,'').trim();
  if(!s) return fallback;
  const dot=s.lastIndexOf('.');
  // An "extension" longer than 20 chars is not an extension; treating it
  // as one let 'a.'+'x'*300 sail past the 200-char cap below.
  const stem=dot>0&&s.length-dot<=21?s.slice(0,dot):s;
  const ext=dot>0&&s.length-dot<=21?s.slice(dot):'';
  if(RESERVED.test(stem)) s=stem+'-'+ext;
  if(s.length>200){
    let cut=s.slice(0,Math.max(1,200-ext.length));
    if(/[\uD800-\uDBFF]$/.test(cut))cut=cut.slice(0,-1); // lone surrogate
    s=cut.replace(/[.\s]+$/,'')+ext;
  }
  return s||fallback;
}
// Filename without extension, never empty (dotfiles / extension-only names).
export function fileStem(name,fallback='finalora'){
  const base=String(name??'').split(/[\\/]/).pop()||'';
  return sanitizeFilename(base.replace(/\.[^.]+$/,''),fallback);
}
export function slugifyFilename(name,{lowercase=true,separator='-',maxLength=80,keepExtension=true}={}){
  if(separator!=='-'&&separator!=='_') separator='-';
  maxLength=Math.max(1,Math.floor(num(maxLength,80,1,200)));
  let base=String(name),ext='';
  const m=base.match(/(\.[A-Za-z0-9]{1,10})$/);
  if(m&&keepExtension&&base.length>m[1].length){ ext=m[1].toLowerCase(); base=base.slice(0,-m[1].length); }
  base=base.normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/&/g,' and ').replace(/[^A-Za-z0-9]+/g,separator)
    .replace(new RegExp(`\\${separator}{2,}`,'g'),separator)
    .replace(new RegExp(`^\\${separator}|\\${separator}$`,'g'),'');
  if(lowercase) base=base.toLowerCase();
  if(!base||RESERVED.test(base)) base=base?base+'-file':'file'; // CON.txt is a device name on Windows
  if(base.length>maxLength) base=base.slice(0,maxLength).replace(new RegExp(`\\${separator}$`),'')||'file';
  if(RESERVED.test(base)) base=base+separator+'file'; // truncation must not recreate CON/PRN/…
  return base+ext;
}
export function renameFiles(names,{prefix='',suffix='',find='',replace='',numbering=false,start=1,pad=3,pattern='',lowercase=false,spaces='keep'}={}){
  start=Math.floor(num(start,1,-999999,999999));
  pad=Math.floor(num(pad,3,0,10));
  return names.map((name,i)=>{
    const m=String(name).match(/^(.*?)(\.[^.]+)?$/); let base=m[1],ext=m[2]||'';
    if(find) base=base.split(find).join(replace);
    if(spaces==='hyphen') base=base.replace(/\s+/g,'-');
    if(spaces==='underscore') base=base.replace(/\s+/g,'_');
    if(lowercase) base=base.toLowerCase();
    const numStr=String(start+i).padStart(pad,'0');
    let out;
    if(pattern) out=pattern.replaceAll('{name}',base).replaceAll('{n}',numStr).replaceAll('{ext}',ext.replace('.',''));
    else out=`${prefix}${base}${suffix}${numbering?'-'+numStr:''}${ext}`;
    // A pattern/prefix must never create a path or illegal name inside a ZIP.
    return {from:name,to:sanitizeFilename(out,'renamed-file')};
  });
}
export function formatDuration(sec){
  if(!Number.isFinite(sec)||sec<0) return '—';
  sec=Math.round(sec); const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  const p=n=>String(n).padStart(2,'0');
  return h?`${h}:${p(m)}:${p(s)}`:`${m}:${p(s)}`;
}
export function gcd(a,b){a=Math.abs(Math.round(a));b=Math.abs(Math.round(b));return b?gcd(b,a%b):a;}
export function aspectRatio(w,h){
  if(!w||!h||!Number.isFinite(w)||!Number.isFinite(h)) return '—';
  const g=gcd(w,h)||1;
  const rw=Math.round(w)/g,rh=Math.round(h)/g;
  return (rw<=64&&rh<=64)?`${rw}:${rh}`:`${(w/h).toFixed(2)}:1`;
}
export function csvEscape(v){
  let s=String(v??'');
  // Spreadsheet formula-injection guard: cells starting = + - @ (possibly
  // after leading whitespace, which some spreadsheets trim) can execute
  // as formulas when the CSV is opened in a spreadsheet application.
  // Plain numbers are exempt: "-123" is data, not a formula, and quoting
  // it would silently turn a numeric column into text.
  if(/^[\s\uFEFF\u200B]*[=+\-@|]/.test(s)&&!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s.trim()))
    s="'"+s;
  return /[",\n\r]/.test(s)?`"${s.replaceAll('"','""')}"`:s;
}
export function toCsv(rows,headers){
  return [headers.map(csvEscape).join(','),...rows.map(r=>headers.map(h=>csvEscape(r[h])).join(','))].join('\r\n')+'\r\n';
}
export function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

// Readability estimate (Flesch Reading Ease + Flesch-Kincaid grade) with a
// vowel-group syllable heuristic. This is an estimate for English prose;
// it is not valid for other languages, code, or lists, and callers must
// label it as such. Returns null when there is too little text to judge.
export function countSyllables(word){
  const w=String(word).toLowerCase().replace(/[^a-z]/g,'');
  if(!w)return 0;
  if(w.length<=3)return 1;
  const groups=w.replace(/e$/,'').match(/[aeiouy]+/g);
  return Math.max(1,groups?groups.length:1);
}
export function readabilityStats(text,opts){
  const stats=textStats(text,opts);
  const words=wordTokens(text,opts).tokens;
  if(stats.words<10||!stats.sentences)return null;
  const syllables=words.reduce((sum,w)=>sum+countSyllables(w),0);
  const wordsPerSentence=stats.words/stats.sentences;
  const syllablesPerWord=syllables/stats.words;
  const readingEase=206.835-1.015*wordsPerSentence-84.6*syllablesPerWord;
  const gradeLevel=0.39*wordsPerSentence+11.8*syllablesPerWord-15.59;
  const band=readingEase>=90?'Very easy':readingEase>=80?'Easy'
    :readingEase>=70?'Fairly easy':readingEase>=60?'Standard'
    :readingEase>=50?'Fairly difficult':readingEase>=30?'Difficult'
    :'Very difficult';
  return {words:stats.words,sentences:stats.sentences,syllables,
    wordsPerSentence:Math.round(wordsPerSentence*10)/10,
    syllablesPerWord:Math.round(syllablesPerWord*100)/100,
    readingEase:Math.round(readingEase*10)/10,
    gradeLevel:Math.round(gradeLevel*10)/10,band,
    countMethod:stats.countMethod};
}
// Most frequent words (case-insensitive, length >= minLength), for spotting
// repetition. Counts are exact for the tokenisation textStats uses
// (same wordTokens path, so top-word totals never exceed the word
// count); minLength is graphemes under Segmenter, code points in
// the fallback, matching each method's character definition.
export function topWords(text,{limit=15,minLength=3,env,locale}={}){
  const counts=new Map(),lengths=new Map();
  for(const w of wordTokens(text,{env,locale}).tokens){
    const key=w.toLowerCase();
    if(!lengths.has(key))
      lengths.set(key,graphemeCounts(key,{env,locale}).characters);
    if(lengths.get(key)<minLength)continue;
    counts.set(key,(counts.get(key)||0)+1);
  }
  return [...counts.entries()]
    .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
    .slice(0,Math.max(0,limit))
    .map(([word,count])=>({word,count}));
}
