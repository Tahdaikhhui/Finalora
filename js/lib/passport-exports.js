// Publishing Passport export builders (Round 44 lazy split).
//
// These pure builders (manifest JSON, inventory/sources/summary CSV,
// ZIP README, HTML report, PDF report) moved verbatim out of
// js/passport.js so the Passport route no longer statically ships
// them — or js/lib/pdf-writer.js, which only buildPassportPdf uses —
// to every visitor who merely opens a project. js/passport.js loads
// this module via createLazyLoader (js/lib/load-module.js: retries
// with backoff, never caches a rejection) on the first export click;
// a load failure surfaces the existing passport.export.failed error
// before anything is marked exported, and pressing the button again
// genuinely retries. Export bytes are unchanged: the builder bodies
// below are the pre-split code, moved without edits.
//
// The shared pure helpers (completeness, warnings, thumbnail detail,
// display labels, limitations) stay in js/passport.js and are
// imported from there. That is a deliberate one-way cycle resolved
// by the dynamic import: passport.js never statically imports this
// module, so by the time this module evaluates, passport.js has
// fully initialised (and its i18n catalogue is registered, which
// the t() call in buildPassportPdf relies on). Importing this
// module directly (tests) evaluates passport.js first, same order.
import {formatBytes} from '../ui.js';
import {escapeHtml,csvEscape} from './text.js';
import * as presetsModule from './presets.js';
import {CHECK_DEFS,PRESET_VERSION} from './presets.js';
import {createPdfDocument,statusColor} from './pdf-writer.js';
import {t} from './i18n.js';
import {PASSPORT_LIMITATIONS,sanitizeDisplayName,assetDisplayLabel,
  presetOf,presetVersionOf,isoOrNull,summarizeChecks,
  inspectionSummary,thumbnailInspection,thumbnailDetail,
  imageOptimizationRecords,passportCompleteness,projectWarnings,
  remainingWarnings} from '../passport.js';

// ---------- Exports (pure builders; unit-tested) ----------
// One formula-injection guard for every CSV (lib/text.js csvEscape);
// this alias keeps the export name without a second copy to drift.
export const csvCell=csvEscape;
export function buildInventoryCsv(project){
  // 'name' is the original filename, as before; 'display_name' is the
  // optional Passport label (empty when none) — never a replacement.
  // Rows are in stored asset order; `position` (appended last so the
  // existing columns keep their places) makes that order explicit.
  const head=['name','display_name','kind','size_bytes','type','sha256','added_at','record_source','facts_json','position'];
  const rows=(project.assets||[]).map((a,i)=>[a.name,
    sanitizeDisplayName(a.displayName)||'',a.kind,a.size,a.type,a.sha256||'',
    a.addedAt||'',a.recordSource||'',JSON.stringify(a.facts||{}),i+1]);
  return [head,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function buildSourcesCsv(project){
  const head=['asset','origin','licence','attribution','recorded_at'];
  const rows=(project.sources||[]).map(s=>[s.asset,s.origin,s.licence,s.attribution,s.recordedAt||'']);
  return [head,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}

// One CSV that carries the whole §19 summary — project, preset
// provenance, dates, check states, remaining warnings, completeness and
// limitations — so the CSV export is not the one format missing them.
// (Inventory/sources CSVs keep their plain tabular shape for tooling.)
export function buildSummaryCsv(project,{exportedAt=new Date().toISOString()}={}){
  const m=buildManifest(project,{exportedAt});
  const rows=[['section','item','value']];
  const add=(section,item,value)=>rows.push([section,item,
    value===null||value===undefined?'':String(value)]);
  add('project','name',m.project.name);add('project','id',m.project.id);
  add('project','presetId',m.project.presetId);
  add('preset','name',m.preset?.name);add('preset','version',m.preset?.version);
  add('preset','guidanceDate',m.preset?.guidanceDate);
  add('preset','source',m.preset?.source);
  add('preset','custom',m.preset?.custom);
  add('preset','checks',(m.preset?.checks||[]).join(' '));
  add('dates','createdAt',m.inspection.projectCreatedAt);
  add('dates','updatedAt',m.inspection.projectUpdatedAt);
  add('dates','importedAt',m.inspection.importedAt);
  add('dates','assetsInspectedFrom',m.inspection.assetsInspectedFrom);
  add('dates','assetsInspectedTo',m.inspection.assetsInspectedTo);
  add('dates','lastCheckRunAt',m.inspection.lastCheckRunAt);
  add('dates','exportedAt',exportedAt);
  add('summary','assetCount',m.summary.assetCount);
  add('summary','totalBytes',m.summary.totalBytes);
  for(const [state,n]of Object.entries(m.summary.checks.counts))
    add('checkCounts',state,n);
  for(const [id,c]of Object.entries(m.checks))
    add('check',Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id,
      `${c.state} — ${c.detail||''} (checked ${c.checkedAt||'not recorded'})`);
  for(const sec of m.completeness)add('completeness',sec.label,`${sec.status} — ${sec.detail}`);
  add('thumbnail','designated',m.thumbnail.designated);
  add('thumbnail','asset',m.thumbnail.assetName);
  add('thumbnail','displayName',m.thumbnail.assetDisplayName);
  for(const a of m.assets)
    add('asset',a.name,(a.displayName
      ?`display name: ${a.displayName} (original filename: ${a.name})`
      :'no display name')+`; position ${a.position} of ${m.assets.length}`);
  add('thumbnail','dimensions',m.thumbnail.width&&m.thumbnail.height
    ?`${m.thumbnail.width}×${m.thumbnail.height}`:null);
  add('thumbnail','aspect',m.thumbnail.aspect);
  add('thumbnail','megapixels',m.thumbnail.megapixels);
  add('thumbnail','format',m.thumbnail.format
    ?`${m.thumbnail.format} (${m.thumbnail.formatSource})`:null);
  add('thumbnail','sizeBytes',m.thumbnail.sizeBytes);
  add('thumbnail','dimensionsVerdict',m.thumbnail.dimensionsVerdict);
  add('thumbnail','sizeVerdict',m.thumbnail.sizeVerdict);
  add('thumbnail','guidance',m.thumbnail.guidance);
  for(const r of m.imageOptimization.records)
    add('imageOptimization',r.asset,`${r.status}${r.displayName?`, display name: ${r.displayName} (original filename: ${r.asset})`:''}${r.savingsPct!==null?`, saved ${r.savingsPct}%`:''} — ${r.note}`);
  if(m.remainingWarnings.length)
    for(const w of m.remainingWarnings)add('remainingWarning','',w);
  else add('remainingWarning','','None recorded. This is not a guarantee of copyright compliance, monetisation or platform acceptance.');
  for(const l of m.limitations)add('limitation','',l);
  return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
// ZIP package README (pure; unit-tested). Lists every asset with its
// display name AND original filename, so the plain-text entry point of
// the package carries the same provenance as passport.json.
export function buildPackageReadme(project,manifest){
  const assets=manifest.assets||[];
  return `Finalora Publishing Passport package
Project: ${project.name}
Project ID: ${project.id}
Created: ${manifest.inspection.projectCreatedAt||'not recorded'}
Assets inspected: ${manifest.inspection.assetsInspectedFrom||'not recorded'}${manifest.inspection.assetsInspectedTo&&manifest.inspection.assetsInspectedTo!==manifest.inspection.assetsInspectedFrom?' to '+manifest.inspection.assetsInspectedTo:''}
Last check run: ${manifest.inspection.lastCheckRunAt||'not run'}
Exported: ${manifest.exportedAt}
Preset: ${manifest.preset?manifest.preset.name+' ('+manifest.preset.id+')':'unknown'}
Guidance: ${manifest.preset?.version||PRESET_VERSION} · ${manifest.preset?.source||''}
Checks: ${Object.entries(manifest.summary.checks.counts).filter(([,n])=>n).map(([k,n])=>k+' '+n).join(', ')||'not run'}

Asset files themselves are not included — add your masters before delivery.
Display names below are Passport labels only; original filenames, measured facts and SHA-256 hashes are unchanged (see passport.json / inventory.csv for the separate fields).

Assets (in Passport order; position is derived from that order):
${assets.length?assets.map((a,i)=>`${a.position??i+1}. `+assetDisplayLabel(a)
  +` [${a.kind||'file'}, SHA-256: ${a.sha256||'not recorded'}]`).join('\n')
  :'- No assets recorded.'}

Remaining warnings:
${manifest.remainingWarnings.length?manifest.remainingWarnings.map(w=>'- '+w).join('\n'):'- None recorded. This is not a guarantee of copyright compliance, monetisation or platform acceptance.'}

Limitations:
${PASSPORT_LIMITATIONS.map(l=>'- '+l).join('\n')}
`;
}
export function buildManifest(project,{exportedAt=new Date().toISOString()}={}){
  const preset=presetOf(project),A=project.assets||[];
  const byKind=Object.create(null); // '__proto__' kind must count as data
  for(const a of A){const k=typeof a?.kind==='string'?a.kind:'file';
    byKind[k]=(Object.hasOwn(byKind,k)?byKind[k]:0)+1;}
  return {
    passportVersion:2,generator:'Finalora Publishing Passport',exportedAt,
    project:{id:project.id,name:project.name,presetId:project.presetId,
      presetName:preset?preset.name:null,
      presetGuidanceVersion:preset?presetVersionOf(preset):PRESET_VERSION,
      presetVersionRecorded:project.presetVersion||null,
      createdAt:isoOrNull(project.createdAt),updatedAt:isoOrNull(project.updatedAt),
      importedAt:project.importedAt||null,
      thumbnailAssetId:project.thumbnailAssetId||null},
    summary:{assetCount:A.length,totalBytes:A.reduce((s,a)=>s+(a.size||0),0),byKind,
      checks:summarizeChecks(project.checks)},
    metadataDecision:project.metadataDecision||'',
    preset:typeof presetsModule.presetProvenance==='function'
      ?presetsModule.presetProvenance(preset):null,
    inspection:inspectionSummary(project,{exportedAt}),
    thumbnail:thumbnailInspection(project),
    imageOptimization:imageOptimizationRecords(project),
    completeness:passportCompleteness(project),
    // Each asset carries `name` (original filename) and `displayName`
    // (label or null) as distinct fields, re-sanitised here so even a
    // hand-built project cannot export a hostile/oversized label.
    // `position` is the derived 1-based place in the stored order,
    // stamped after the spread so a stale/hostile position already on
    // the asset can never disagree with the actual array order.
    assets:A.map((a,i)=>({...a,displayName:sanitizeDisplayName(a?.displayName),
      position:i+1})),
    checks:project.checks||{},sources:project.sources||[],
    checklist:project.checklist||[],history:project.history||[],
    exports:project.exports||{},
    warnings:projectWarnings(project),
    remainingWarnings:remainingWarnings(project),
    limitations:PASSPORT_LIMITATIONS,
  };
}
const factText=a=>Object.entries(a.facts||{}).map(([k,v])=>`${k}: ${v}`).join(' · ')||'—';
export function buildReportHtml(project,{exportedAt=new Date().toISOString()}={}){
  const m=buildManifest(project,{exportedAt}),e=escapeHtml;
  const checkRows=Object.entries(project.checks||{}).map(([id,c])=>
    `<tr><td>${e(Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id)}</td><td>${e(c.state)}</td><td>${e(c.detail)}</td><td>${e(c.checkedAt||'—')}</td></tr>`).join('');
  // Defence in depth for a file users may share/host: even if an escaping
  // miss existed, this CSP gives the report no script/network capability.
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Publishing Passport — ${e(project.name)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:860px;margin:40px auto;padding:0 20px;color:#1c222b;line-height:1.5}table{width:100%;border-collapse:collapse;margin:12px 0 24px}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:14px;vertical-align:top}code{font-size:11px;word-break:break-all}h2{margin-top:32px}@media print{body{margin:0}}</style></head><body>
<h1>Publishing Passport</h1>
<p><strong>${e(project.name)}</strong><br>
Project ID: <code>${e(project.id)}</code><br>
Preset: ${e(m.project.presetName||project.presetId)} · Guidance: ${e(m.project.presetGuidanceVersion)}${project.presetVersion&&project.presetVersion!==m.project.presetGuidanceVersion?` (project created under ${e(project.presetVersion)})`:''}<br>
Created: ${e(m.project.createdAt||'not recorded')} · Assets inspected: ${e(m.inspection.assetsInspectedFrom||'not recorded')}${m.inspection.assetsInspectedTo&&m.inspection.assetsInspectedTo!==m.inspection.assetsInspectedFrom?' – '+e(m.inspection.assetsInspectedTo):''} · Last check run: ${e(m.inspection.lastCheckRunAt||'not run')} · Exported: ${e(exportedAt)}<br>
Preset provenance: ${e(m.preset?`${m.preset.version||'version not recorded'} · guidance date ${m.preset.guidanceDate||'not recorded'} · ${m.preset.source||'source not recorded'}`:'unknown preset')}<br>
Assets: ${m.summary.assetCount} · Total size: ${e(formatBytes(m.summary.totalBytes))} · Checks: ${e(Object.entries(m.summary.checks.counts).filter(([,n])=>n).map(([s,n])=>`${s} ${n}`).join(', ')||'not run')}</p>
<h2>Assets</h2>
${project.assets.length?`<table><tr><th>Position</th><th>Original filename</th><th>Display name (label only)</th><th>Kind</th><th>Size</th><th>Added</th><th>Facts</th><th>SHA-256</th></tr>
${project.assets.map((a,i)=>`<tr><td>${i+1}</td><td>${e(a.name)}</td><td>${e(sanitizeDisplayName(a.displayName)||'—')}</td><td>${e(a.kind)}</td><td>${e(formatBytes(a.size))}</td><td>${e(a.addedAt||'—')}</td><td>${e(factText(a))}</td><td><code>${e(a.sha256||'not recorded')}</code></td></tr>`).join('')}</table>`
:'<p>No assets recorded.</p>'}
<h2>Checks</h2>
${checkRows?`<table><tr><th>Check</th><th>State</th><th>Detail</th><th>Checked at (UTC)</th></tr>${checkRows}</table>`
:'<p>Checks have not been run against the current project contents.</p>'}
<h2>Source &amp; licence records</h2>
${project.sources.length?`<table><tr><th>Asset</th><th>Origin</th><th>Licence</th><th>Attribution</th><th>Recorded</th></tr>
${project.sources.map(s=>`<tr><td>${e(s.asset)}</td><td>${e(s.origin)}</td><td>${e(s.licence)}</td><td>${e(s.attribution)}</td><td>${e(s.recordedAt||'—')}</td></tr>`).join('')}</table>`
:'<p>No source records. Records are the creator\u2019s notes, not proof of rights.</p>'}
<h2>Publishing checklist</h2>
${project.checklist.length?`<ul>${project.checklist.map(i=>`<li>${i.done?'☑':'☐'} ${e(i.label)}</li>`).join('')}</ul>`:'<p>Checklist is empty.</p>'}
<h2>History</h2>
${project.history.length?`<ul>${project.history.slice(-50).map(h=>`<li>${e(h.at||'—')} — ${e(h.event)}</li>`).join('')}</ul>`:'<p>No history recorded.</p>'}
<h2>Thumbnail</h2>
<p>${e(thumbnailDetail(m.thumbnail))}</p>
<h2>Image optimization records</h2>
${m.imageOptimization.records.length?`<table><tr><th>Image</th><th>Status</th><th>Detail</th></tr>
${m.imageOptimization.records.map(r=>`<tr><td>${e(assetDisplayLabel({name:r.asset,displayName:r.displayName}))}</td><td>${e(r.status)}</td><td>${e(r.note)}${r.savingsPct!==null?` Saved ${e(r.savingsPct)}%.`:''}</td></tr>`).join('')}</table>`
:'<p>Not applicable — no image assets.</p>'}
<h2>Passport completeness</h2>
<table><tr><th>Section</th><th>Status</th><th>Detail</th></tr>
${m.completeness.map(sec=>`<tr><td>${e(sec.label)}</td><td>${e(sec.status)}</td><td>${e(sec.detail)}</td></tr>`).join('')}</table>
<h2>Remaining warnings</h2>
${m.remainingWarnings.length?`<ul>${m.remainingWarnings.map(w=>`<li>${e(w)}</li>`).join('')}</ul>`
:'<p>None recorded. This is not a guarantee of copyright compliance, monetisation or platform acceptance.</p>'}
<h2>Limitations</h2>
<ul>${PASSPORT_LIMITATIONS.map(l=>`<li>${e(l)}</li>`).join('')}</ul>
<p>Generated locally by Finalora. A PDF version of this report is available from the Passport Export section; this page also prints cleanly.</p>
</body></html>`;
}

// Real PDF report (js/lib/pdf-writer.js — own code, no dependencies),
// built from the same manifest data as the JSON/HTML exports so every
// format tells the same story. Returns Uint8Array bytes.
export function buildPassportPdf(project,{exportedAt=new Date().toISOString()}={}){
  if(!project||typeof project!=='object')
    throw new Error(t('passport.export.pdfProjectRequired'));
  const m=buildManifest(project,{exportedAt});
  const counts=m.summary.checks.counts;
  const fmt=v=>{const iso=isoOrNull(v);
    return iso?iso.slice(0,16).replace('T',' ')+' UTC':'not recorded';};
  const doc=createPdfDocument({
    title:`Publishing Passport \u2014 ${project.name}`,
    author:'Finalora Publishing Passport',
    subject:`${m.project.presetName||project.presetId} \u00b7 ${m.project.presetGuidanceVersion}`,
    creator:'Finalora Publishing Passport',
    createdAt:exportedAt,
    headerTitle:'Publishing Passport',
    headerSubtitle:project.name,
    footerText:`Finalora Publishing Passport \u00b7 ${project.id} \u00b7 Exported ${fmt(exportedAt)}`,
  });
  doc.heading('Project');
  doc.keyValues([
    ['Project',project.name],
    ['Project ID',project.id],
    ['Workflow preset',m.project.presetName
      ?`${m.project.presetName} (${project.presetId})`
      :`unknown (${project.presetId})`],
    ['Guidance version',m.project.presetGuidanceVersion
      +(project.presetVersion&&project.presetVersion!==m.project.presetGuidanceVersion
        ?` (project created under ${project.presetVersion})`:'')],
    ['Preset provenance',m.preset
      ?`${m.preset.version||'version not recorded'} \u00b7 guidance date ${m.preset.guidanceDate||'not recorded'} \u00b7 ${m.preset.source||'source not recorded'}`
      :'unknown preset'],
    ['Created',fmt(m.project.createdAt)],
    ['Updated',fmt(m.project.updatedAt)],
    ['Assets inspected',m.inspection.assetsInspectedFrom
      ?fmt(m.inspection.assetsInspectedFrom)
        +(m.inspection.assetsInspectedTo!==m.inspection.assetsInspectedFrom
          ?` \u2013 ${fmt(m.inspection.assetsInspectedTo)}`:'')
      :'not recorded'],
    ['Last check run',fmt(m.inspection.lastCheckRunAt)],
    ...(m.project.importedAt?[['Imported',fmt(m.project.importedAt)]]:[]),
    ['Exported',fmt(exportedAt)],
    ['Metadata decision',m.metadataDecision||'not recorded'],
    ['Assets',`${m.summary.assetCount} asset(s), ${formatBytes(m.summary.totalBytes)} total`
      +(Object.keys(m.summary.byKind).length
        ?` (${Object.entries(m.summary.byKind).map(([k,n])=>`${k} ${n}`).join(', ')})`:'')],
    ['Exports recorded',Object.entries(m.exports).length
      ?Object.entries(m.exports).map(([k,v])=>`${k.replace(/At$/,'')} ${fmt(v)}`).join('; ')
      :'none recorded'],
  ]);
  doc.heading('Summary');
  doc.statRow([
    {label:'Assets',value:m.summary.assetCount},
    {label:'Passed',value:counts.Passed||0,status:'Passed'},
    {label:'Warning',value:counts.Warning||0,status:'Warning'},
    {label:'Failed',value:counts.Failed||0,status:'Failed'},
  ]);
  doc.paragraph(m.summary.checks.total
    ?`Checks run: ${m.summary.checks.total} \u2014 `
      +Object.entries(counts).filter(([,n])=>n).map(([s,n])=>`${s} ${n}`).join(', ')
      +'. A Passed state is awarded only after the check actually ran on '
      +'recorded asset facts, and never for imported records that have not '
      +'been inspected on this device.'
    :'Checks have not been run against the current project contents.',
    {size:9.5,color:statusColor('neutral').text});
  doc.heading('Remaining warnings');
  if(m.remainingWarnings.length){
    for(const w of m.remainingWarnings)
      doc.bullet(w,{marker:'!',markerColor:statusColor('Warning').text});
  }else doc.paragraph('None recorded. This is not a guarantee of copyright '
    +'compliance, monetisation or platform acceptance.');
  doc.heading('Checks');
  const checkEntries=Object.entries(m.checks);
  if(checkEntries.length)doc.table({
    columns:[{label:'Check',width:138},{label:'State',width:88},
      {label:'Detail',width:187},{label:'Checked (UTC)',width:86}],
    rows:checkEntries.map(([id,c])=>[Object.hasOwn(CHECK_DEFS,id)?CHECK_DEFS[id]:id,{pill:c.state},
      c.detail||'\u2014',fmt(c.checkedAt)]),
  });
  else doc.paragraph('Checks have not been run against the current project contents.');
  doc.heading('Assets');
  if(m.assets.length)doc.table({
    columns:[{label:'#',width:26,align:'right'},{label:'Asset',width:134},
      {label:'Kind',width:54},{label:'Size',width:58,align:'right'},
      {label:'Facts',width:227}],
    rows:m.assets.map((a,i)=>[String(a.position??i+1),
      {text:assetDisplayLabel(a),bold:true},a.kind,formatBytes(a.size),
      `${factText(a)}\nAdded: ${fmt(a.addedAt)} \u00b7 Record: ${a.recordSource||'local-record'}`
      +`\nSHA-256: ${a.sha256||'not recorded'}`]),
  });
  else doc.paragraph('No assets recorded.');
  doc.heading('Source & licence records');
  if(m.sources.length)doc.table({
    columns:[{label:'Asset',width:118},{label:'Origin',width:142},
      {label:'Licence',width:102},{label:'Attribution',width:137}],
    rows:m.sources.map(s=>[s.asset||'\u2014',s.origin||'\u2014',s.licence||'\u2014',
      (s.attribution||'\u2014')+(s.recordedAt?`\nRecorded: ${fmt(s.recordedAt)}`:'')]),
  });
  else doc.paragraph('No source records. Records are the creator\u2019s notes, not proof of rights.');
  doc.heading('Publishing checklist');
  if(m.checklist.length)for(const item of m.checklist)
    doc.bullet(item.label,{marker:item.done?'[x]':'[ ]',indent:24,
      markerColor:statusColor(item.done?'Passed':'neutral').text});
  else doc.paragraph('Checklist is empty.');
  doc.heading('History');
  if(m.history.length){
    if(m.history.length>50)
      doc.paragraph(`Showing the latest 50 of ${m.history.length} event(s).`,
        {size:9.5,color:statusColor('neutral').text});
    for(const h of m.history.slice(-50))
      doc.bullet(`${fmt(h.at)} \u2014 ${h.event}`);
  }else doc.paragraph('No history recorded.');
  doc.heading('Thumbnail');
  doc.paragraph(thumbnailDetail(m.thumbnail));
  doc.heading('Image optimization records');
  if(m.imageOptimization.records.length)doc.table({
    columns:[{label:'Image',width:160},{label:'Status',width:90},
      {label:'Detail',width:249}],
    rows:m.imageOptimization.records.map(r=>[assetDisplayLabel({name:r.asset,displayName:r.displayName}),r.status,
      r.note+(r.savingsPct!==null?` Saved ${r.savingsPct}%.`:'')]),
  });
  else doc.paragraph('Not applicable \u2014 no image assets.');
  doc.heading('Passport completeness');
  doc.table({
    columns:[{label:'Section',width:150},{label:'Status',width:90},
      {label:'Detail',width:259}],
    rows:m.completeness.map(sec=>[sec.label,sec.status,sec.detail]),
  });
  doc.heading('Limitations');
  for(const l of PASSPORT_LIMITATIONS)doc.bullet(l);
  doc.spacer(6);
  doc.paragraph('Generated locally by Finalora. Asset files themselves are not '
    +'included in this report \u2014 only names, sizes, hashes and inspected facts. '
    +'This PDF uses the Helvetica core font (WinAnsi character set): characters '
    +'outside that set are transliterated or shown as "?", while the Passport '
    +'JSON export preserves the exact text.',
    {size:8.5,color:statusColor('neutral').text});
  return doc.build();
}
