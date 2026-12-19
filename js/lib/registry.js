// Finalora tool registry — single source of truth (75 tools, 6 studios).
// Pure data + i18n resolution, Node-importable.
//
// Round 7 i18n extraction: display strings (studio name/tag/material/desc,
// tool name/desc/formats) live in the lib/i18n.js catalogue under
// studio.<id>.<field> / tool.<ID>.<field> keys. Each entry exposes those
// keys as `i18nKeys` and keeps the legacy fields (name, desc, …) as
// enumerable getters resolving through t() — requested locale, then
// English fallback, then the key itself (never blank). Existing call
// sites in app.js/pages.js therefore work unchanged, and a future
// complete locale re-resolves on next render without touching them.
// Remaining English-only registry data: `keywords` (search synonyms, not
// display text) and ids/limits/accents (not language). Handler integrity
// is by id and is unaffected: all 75 ids are unchanged.
import {t} from './i18n.js';
import {formatLimitMB} from './format.js';

const localized=(entry,fields)=>{
  for(const [field,key] of Object.entries(fields))
    Object.defineProperty(entry,field,{enumerable:true,get:()=>t(key)});
  entry.i18nKeys=Object.freeze({...fields});
  return entry;
};
const studio=(id,accent)=>localized({id,accent},{
  name:`studio.${id}.name`,tag:`studio.${id}.tag`,
  material:`studio.${id}.material`,desc:`studio.${id}.desc`});
export const STUDIOS = [
 studio('video','#2f4fd0'),
 studio('image','#d95d39'),
 studio('audio','#1f7a72'),
 studio('caption','#1e3a5f'),
 studio('document','#9c3d2e'),
 studio('delivery','#6d4a9e'),
];
// Round 39: E01/E08 ZIP total guard 2 GiB; limitMB=2048/file.
export const ZIP_PACKAGE_TOTAL_LIMIT_MB=2048;
export const ZIP_PACKAGE_TOTAL_LIMIT_BYTES=2048*1024*1024;
const T=(id,studioId,limitMB,keywords)=>{
  const entry=localized(
  {id,studio:studioId,limitMB:limitMB,keywords},{
  name:`tool.${id}.name`,desc:`tool.${id}.desc`,formats:`tool.${id}.formats`});
  Object.defineProperty(entry,'limitLabel', // 8192 -> "8 GiB"
    {enumerable:true,get:()=>formatLimitMB(limitMB)});
  return entry;
};
// limitMB = MiB/file. 8192 (8 GiB) = streaming hash/name tools
// (docs/LARGE-FILES.md); decode-bound tools keep honest caps.

export const TOOLS=[
T('V01','video',500,'metadata duration codec container remove metadata privacy clean'),
T('V02','video',500,'resolution 1080p 4k preset'),
T('V03','video',500,'aspect ratio 16:9 9:16'),
T('V04','video',500,'spec youtube preset check'),
T('V05','video',500,'frame still capture screenshot'),
T('V06','video',500,'thumbnail cover'),
T('V07','video',500,'contact sheet storyboard'),
T('V08','video',500,'safe zone overlay shorts ui'),
T('V09','video',500,'bitrate mbps'),
T('V10','video',500,'trim cut segment clip export'),
T('V11','video',500,'file size estimate'),
T('V12','video',500,'report export json'),
T('I01','image',50,'compress optimize smaller'),
T('I02','image',50,'convert png jpg webp'),
T('I03','image',50,'resize scale dimensions'),
T('I04','image',50,'crop trim'),
T('I05','image',25,'batch multiple bulk'),
T('I06','image',50,'thumbnail preview mobile'),
T('I07','image',50,'thumbnail check analyze'),
T('I08','image',50,'exif metadata inspect'),
T('I09','image',50,'remove exif strip privacy'),
T('I10','image',50,'palette colors hex'),
T('I11','image',50,'compare before after'),
T('I12','image',50,'rotate flip mirror'),
T('I13','image',50,'watermark logo text'),
T('I14','image',25,'contact sheet grid collage'),
T('I15','image',50,'size estimate quality'),
T('A01','audio',100,'metadata sample rate channels remove metadata privacy clean'),
T('A02','audio',100,'waveform visual'),
T('A03','audio',100,'peak dbfs level'),
T('A04','audio',100,'clipping distortion'),
T('A05','audio',100,'silence gaps'),
T('A06','audio',100,'stereo mono channels balance'),
T('A07','audio',100,'normalize loudness volume voice enhance noise reduction'),
T('A08','audio',100,'trim cut segment'),
T('A09','audio',100,'fade in out'),
T('A10','audio',100,'convert to wav'),
T('A11','audio',100,'loudness lufs rms'),
T('A12','audio',100,'report quality'),
T('C01','caption',5,'srt validate subtitle'),
T('C02','caption',5,'vtt webvtt validate'),
T('C03','caption',5,'convert srt vtt'),
T('C04','caption',5,'shift offset sync delay'),
T('C05','caption',5,'reading speed cps'),
T('C06','caption',5,'line length characters'),
T('C07','caption',5,'overlap timing'),
T('C08','caption',5,'transcript extract text'),
T('C09','caption',5,'edit editor cues'),
T('C10','caption',5,'repair fix broken'),
T('C11','caption',5,'merge combine'),
T('C12','caption',5,'report quality'),
T('D01','document',100,'pdf metadata pages'),
T('D02','document',100,'merge combine pdf'),
T('D03','document',100,'split ranges pdf'),
T('D04','document',100,'extract pages pdf'),
T('D05','document',100,'organize reorder rotate pages'),
T('D06','document',50,'image to pdf convert'),
T('D07','document',100,'preview render pdf'),
T('D08','document',100,'pdf to image png'),
T('D09','document',5,'word count reading time'),
T('D10','document',100,'checklist publish'),
T('D11','document',8192,'inventory list files'),
T('D12','document',100,'report document'),
T('E01','delivery',2048,'rename batch pattern'),
T('E02','delivery',8192,'readable filename slug'),
T('E03','delivery',8192,'duplicate hash same'),
T('E04','delivery',8192,'sha256 hash checksum'),
T('E05','delivery',8192,'verify checksum integrity'),
T('E06','delivery',8192,'inventory csv json'),
T('E07','delivery',8192,'manifest project json'),
T('E08','delivery',2048,'zip archive package'),
T('E09','delivery',5,'copyright license attribution source provenance prior upload reverse search'),
T('E10','delivery',10,'compare versions diff manifest'),
T('E11','delivery',1,'checklist delivery'),
T('E12','delivery',8192,'client report delivery'),
];
export const toolById=id=>TOOLS.find(t=>t.id===id);
export const studioById=id=>STUDIOS.find(s=>s.id===id);
export const toolsOfStudio=id=>TOOLS.filter(t=>t.studio===id);
export const ROUTES=["","workspace","tools","studio/video","studio/image","studio/audio","studio/caption","studio/document","studio/delivery","passport","projects","favorites","recent","settings","help","about","privacy","terms","accessibility","open-source","changelog","roadmap"];
