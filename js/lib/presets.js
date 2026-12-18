// Workflow presets + publishing guidance. These are Finalora guidance v1.0,
// dated 2026-12-18 — NOT platform policy and NOT a guarantee of acceptance.
export const PRESET_VERSION='Finalora guidance v1.0 · 2026-12-18';
export const WORKFLOW_PRESETS=[
 {id:'youtube',name:'YouTube video publishing preparation',checks:['video-specs','thumbnail','captions','audio-peak','filename','hash'],
  guidance:'Landscape 16:9 master (1920×1080 or higher), thumbnail 1280×720, captions validated, audio peak below 0 dBFS with headroom.'},
 {id:'documentary',name:'Documentary delivery',checks:['video-specs','captions','audio-peak','sources','manifest','hash'],
  guidance:'Master + captions + source/licence register + manifest with hashes for archive integrity.'},
 {id:'freelancer',name:'Freelancer client handover',checks:['inventory','manifest','hash','checklist','report'],
  guidance:'Inventory, manifest, hashes and a client delivery report in one ZIP package.'},
 {id:'social-image',name:'Social media image preparation',checks:['image-size','thumbnail','filename','metadata'],
  guidance:'Correct aspect per placement, readable at small sizes, metadata removed if privacy matters.'},
 {id:'podcast',name:'Podcast audio inspection',checks:['audio-peak','audio-silence','loudness-estimate','metadata'],
  guidance:'No clipping, silence trimmed intentionally, loudness estimate reviewed (not broadcast certification).'},
 {id:'subtitle-qc',name:'Subtitle quality control',checks:['captions','reading-speed','overlaps'],
  guidance:'Valid structure, no overlaps, reading speed within your chosen limit.'},
 {id:'document',name:'Document delivery',checks:['pdf-pages','inventory','hash','checklist'],
  guidance:'Page count verified, inventory and hashes recorded, checklist complete.'},
 {id:'photography',name:'Photography asset organization',checks:['inventory','duplicates','filename','metadata','manifest'],
  guidance:'Duplicates removed, consistent filenames, metadata decision recorded, manifest exported.'},
];
export const CHECK_DEFS={
 'video-specs':'Video dimensions / aspect checked','thumbnail':'Thumbnail dimensions checked',
 'captions':'Subtitle file validated','audio-peak':'Audio peak / clipping checked',
 'filename':'Filenames reviewed','hash':'SHA-256 hashes recorded','sources':'Source & licence register present',
 'manifest':'Project manifest exported','inventory':'File inventory generated','checklist':'Delivery checklist complete',
 'report':'Client delivery report generated','image-size':'Image dimensions checked','metadata':'Metadata decision recorded',
 'audio-silence':'Silence regions reviewed','loudness-estimate':'Loudness estimate reviewed',
 'reading-speed':'Caption reading speed checked','overlaps':'Caption overlaps checked',
 'pdf-pages':'PDF page count verified','duplicates':'Duplicate files checked'};
export const CHECK_STATES=['Passed','Warning','Failed','Not tested','Unsupported','Not applicable'];
