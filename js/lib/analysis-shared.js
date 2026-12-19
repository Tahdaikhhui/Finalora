// Shared pure helpers for per-studio tool analysis (Round 16 split of
// tool-analysis.js so each studio's lazy graph carries only its own
// analysis code; see docs/PERFORMANCE-BUDGET.md). Node-testable, no
// browser globals, measured facts only.
import {toCsv,sanitizeFilename} from './text.js';

// Local mirror of zip.js sanitizeZipPath (5 lines) so this module does
// not pull the whole ZIP writer into every studio's lazy graph.
// Equivalence with zip.js is locked by tests/round16-tools.test.mjs;
// if zip.js sanitisation changes, change this too.
export const sanitizeZipPath=name=>String(name??'').replace(/\\/g,'/').split('/')
  .filter(part=>part&&part!=='.'&&part!=='..')
  .map(part=>sanitizeFilename(part,'file')).join('/')||'file';

export const finite=(v,name)=>{const n=Number(v);
  if(!Number.isFinite(n))throw new Error(`${name} must be a finite number.`);
  return n;};

export const round=(v,places=2)=>{const f=10**places;return Math.round(v*f)/f;};

// ---- E01 rename plan warnings + exports ------------------------------------
export const WINDOWS_RESERVED=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

// ---- Round 13 pass 12: A12 / D12 / V10 / E08 / E09 / E11 -------------------
// These were the thinnest tools left (not deepened in rounds 8–12). Same
// rule as above: measured/parsed facts in, verdicts with reasons out;
// estimates are labelled estimates and missing facts stay null.
export const numOrNull=v=>Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):null;

export const strOrEmpty=v=>typeof v==='string'?v.trim():'';

// ---- D12 document report analysis + exports ---------------------------------
export const PAGE_SIZES=[['A3',842,1191],['A4',595,842],['A5',420,595],
  ['Letter',612,792],['Legal',612,1008],['Tabloid',792,1224]];

// ---- E08 ZIP package plan -----------------------------------------------------
export const STORED_EXTS=new Set(['mp4','mov','webm','mkv','mp3','m4a','aac','ogg',
  'jpg','jpeg','png','webp','gif','avif','zip','gz','7z','rar','pdf','docx','xlsx','pptx']);

// ---- Round 15 pass 14: V01/V09/I02/I07/A03/C06/D02/E06 ---------------------
// Measured as the thinnest remaining handlers (fewest lines, no verdict
// and/or a single export format). Same rule: measured facts in, verdicts
// with reasons out; assumptions and unknowns stay labelled/null.
// Markdown-export escaping for untrusted values (filenames, EXIF strings,
// imported labels): newline/pipe alone left raw-HTML (<img onerror>),
// link/image (image-beacon URL) and code-span injection into
// reports users render on GitHub etc. Escape the structural characters;
// ordinary names/reasons are unchanged.
export const mdSafe=v=>String(v??'')
  .replace(/[\u0000-\u001f\u007f]/g,' ')
  .replace(/\\/g,'\\\\').replace(/([`<>\[\]|])/g,'\\$1');

export const metricCsv=rows=>toCsv(rows.map(([metric,value])=>({metric,value:value??''})),
  ['metric','value']);

// Shared 4-format report builder for pass 15: one measured analysis,
// CSV rows and fact lines in; JSON/CSV/Markdown/txt out. Keeping this
// in one place is also what keeps the shared module's gzip bounded.
export const reportExports=({title,tool,fileName='',generatedAt=null,analysis,
    csv,lines=[],mdLines=[],limitations,extra={}})=>({analysis,csv,
  txt:[title,...(fileName?[`File: ${fileName}`]:[]),...lines,
    `Verdict: ${analysis.verdict}`,
    ...analysis.reasons.map(r=>`- ${r}`),'',limitations,''].join('\n'),
  markdown:[`# ${title}`,'',
    ...(fileName?[`- File: ${mdSafe(fileName)}`]:[]),
    `- Generated: ${generatedAt||'—'}`,
    ...lines.map(l=>`- ${mdSafe(l)}`),...mdLines,
    `- Verdict: ${mdSafe(analysis.verdict)}`,
    ...analysis.reasons.map(r=>`- ${mdSafe(r)}`),'',
    '## Limitations','',limitations,''].join('\n'),
  json:JSON.stringify({tool,fileName,generatedAt,...analysis,...extra,
    limitations},null,2)});
