// Round 52 worker A: flagged fixes from the Round 51 hostile audit.
// 1. Presets strict-load subset persistence: a write must never
//    persist the lenient load's readable subset over corrupt/future
//    stored data — it fails loudly, stored bytes untouched.
// 2. Passport sources cap: excess over maxSources is reported with
//    its count (new passport.sources.limitReached key) on
//    normalize/import, refused on manual add, counted on E09
//    import, and surfaced on local load — never silently truncated.
// 3. Caption-translate edit race: per-cue sourceText versions keep
//    edits made during a run (and after it, on undo) from being
//    overwritten; cancel keeps completed cues, undo restores the
//    last applied run. No browser claim: fake engines + static UI
//    wiring scans only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  CUSTOM_PRESET_LIMITS,CUSTOM_PRESET_STORAGE_KEY,loadCustomPresets,
  saveCustomPreset,deleteCustomPreset,importCustomPresets,
} from '../js/lib/presets.js';
import {normalizeProject,parseProjectImport,PASSPORT_LIMITS}
  from '../js/passport.js';
import {PASSPORT_MESSAGES_EN} from '../js/lib/i18n-passport.js';
import {CAPTION_MESSAGES_EN} from '../js/lib/i18n-caption.js';
import {planCueTranslation,applyTranslations,undoTranslations,
  translateCueJobs} from '../js/lib/caption-translate.js';

const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

// --- 1. Presets -----------------------------------------------------

function seededStorage(raw){
  const mem=new Map([[CUSTOM_PRESET_STORAGE_KEY,raw]]);
  let writes=0;
  return {writes:()=>writes,
    raw:()=>mem.get(CUSTOM_PRESET_STORAGE_KEY),
    getItem:k=>mem.get(k)??null,
    setItem:(k,v)=>{writes++;mem.set(k,v);}};
}
const good={id:'good-one',name:'Good One',checks:['hash'],guidance:'',
  custom:true,version:'Custom · 2026-12-18',
  guidanceVersion:'Custom · 2026-12-18',guidanceDate:'2026-12-18',
  source:'User-created custom preset stored only in this browser — not Finalora or platform guidance.',
  createdAt:'2026-12-18T00:00:00.000Z',
  updatedAt:'2026-12-18T00:00:00.000Z'};

test('round52 presets: corrupt/future subset is never persisted',()=>{
  const cases={
    'unknown future check':[good,
      {name:'Future',checks:['hash','future-check']}],
    'duplicate id':[good,{...good,name:'Copy'}],
    'built-in impostor':[good,
      {id:'youtube',name:'Impostor',checks:['hash']}],
    'non-object entry':[good,'garbage'],
    'unknown future field':[good,{...good,id:'future-one',
      name:'Future One',futureField:{nested:true}}],
    'foreign provenance':[good,{...good,id:'future-two',
      name:'Future Two',version:'Custom · 2099-01-01'}],
    'unreadable timestamp':[good,{...good,id:'bad-time',
      name:'Bad Time',updatedAt:'not-a-date'}],
    'duplicate checks':[good,{...good,id:'dup-checks',
      name:'Dup Checks',checks:['hash','hash']}],
    'over the cap':Array.from(
      {length:CUSTOM_PRESET_LIMITS.maxPresets+1},(_,i)=>(
        {name:'Preset '+i,checks:['hash']})),
  };
  for(const [label,entries] of Object.entries(cases)){
    const raw=JSON.stringify(entries);
    const s=seededStorage(raw);
    // Lenient load still serves the readable subset to the UI...
    assert.ok(loadCustomPresets(s).length>=1,label+': UI subset');
    // ...but every write path refuses and leaves bytes untouched.
    assert.throws(()=>saveCustomPreset(
      {name:'New One',checks:['hash']},s),
      /left untouched/,label+': save');
    assert.throws(()=>deleteCustomPreset('good-one',s),
      /left untouched/,label+': delete');
    assert.throws(()=>importCustomPresets(
      [{name:'Imported',checks:['hash']}],s),
      /left untouched/,label+': import');
    assert.equal(s.writes(),0,label+': no write attempted');
    assert.equal(s.raw(),raw,label+': stored bytes identical');
  }
  // A wrapper is another writer's shape (export format), not the
  // stored list: readable by the lenient load, refused on write.
  const wrapped=seededStorage(JSON.stringify(
    {format:'finalora-custom-presets',version:99,presets:[good]}));
  assert.equal(loadCustomPresets(wrapped).length,1);
  assert.throws(()=>saveCustomPreset(
    {name:'New One',checks:['hash']},wrapped),/left untouched/);
  assert.equal(wrapped.writes(),0);
});

test('round52 presets: lossless stored data still saves/edits/deletes',()=>{
  // Canonical entries written by this version round-trip.
  const s=seededStorage(JSON.stringify([good]));
  const saved=saveCustomPreset({name:'Second',checks:['manifest']},s);
  assert.equal(saved.id,'second');
  assert.deepEqual(loadCustomPresets(s).map(p=>p.id),
    ['good-one','second']);
  saveCustomPreset({id:'good-one',name:'Good One Edited',
    checks:['hash','manifest']},s);
  assert.equal(loadCustomPresets(s)[0].name,'Good One Edited');
  assert.equal(loadCustomPresets(s)[0].createdAt,good.createdAt);
  assert.equal(deleteCustomPreset('second',s),true);
  assert.deepEqual(loadCustomPresets(s).map(p=>p.id),['good-one']);
  // Legacy minimal entries ({name,checks}) lose nothing when the
  // derived id/timestamps/provenance are filled in, so they pass.
  const legacy=seededStorage(JSON.stringify(
    [{name:'Legacy Flow',checks:['hash']}]));
  saveCustomPreset({name:'Another',checks:['captions']},legacy);
  assert.deepEqual(loadCustomPresets(legacy).map(p=>p.id),
    ['legacy-flow','another']);
  // Empty/absent storage is a clean start, as before.
  const empty=seededStorage('[]');
  saveCustomPreset({name:'First',checks:['hash']},empty);
  assert.equal(loadCustomPresets(empty).length,1);
});

// --- 2. Passport sources cap ----------------------------------------

const source=i=>({asset:'asset-'+i+'.mp4',origin:'Own camera',
  licence:'Own work',attribution:'',recordedAt:null});
const projectWithSources=n=>({id:'p-cap',name:'Cap film',
  presetId:'youtube',assets:[],
  sources:Array.from({length:n},(_,i)=>source(i))});

test('round52 passport: sources cap excess reported, not silent',()=>{
  const max=PASSPORT_LIMITS.maxSources;
  const atCap=normalizeProject(projectWithSources(max));
  assert.equal(atCap.project.sources.length,max);
  assert.ok(!atCap.warnings.some(w=>/Source record limit/.test(w)),
    'exactly at cap: no warning');
  const over=normalizeProject(projectWithSources(max+3));
  assert.equal(over.project.sources.length,max);
  assert.ok(over.warnings.includes(
    `Source record limit reached (${max}); 3 record(s) were not kept.`),
    'warning names cap and dropped count: '+over.warnings.join(' | '));
  // Import surfaces the same warning to the user.
  const imported=parseProjectImport([projectWithSources(max+1)]);
  assert.equal(imported.projects[0].sources.length,max);
  assert.ok(imported.warnings.some(
    w=>/Source record limit reached \(500\); 1 record\(s\)/.test(w)),
    'import warning: '+imported.warnings.join(' | '));
  // New catalogue key: English complete, placeholders exact.
  assert.equal(PASSPORT_MESSAGES_EN['passport.sources.limitReached'],
    'Source record limit reached ({max}); {dropped} record(s) were not kept.');
});

test('round52 passport: add/E09/load cap paths are wired',()=>{
  const s=read('js/passport.js');
  // Manual add refuses at the cap before pushing (checklist pattern).
  const add=s.slice(s.indexOf('passport.sources.assetRequired'));
  assert.ok(add.indexOf('sourcesLimitNote(1)')
    <add.indexOf('project.sources.push'),
    'add guard precedes push');
  // E09 import counts cap-dropped records and reports them; a
  // cap-only no-op does not claim "already present".
  assert.match(s,/droppedCap\+\+/);
  assert.match(s,/if\(!added\)\{st\.warn\(capNote\|\|/);
  assert.match(s,/saved&&!droppedCap\?'ok':'warn'/);
  // Local load counts stored excess and surfaces it instead of
  // discarding normalize warnings.
  assert.match(s,/lastSourcesCapDropped=list\.reduce/);
  assert.match(s,/const sourcesCapWarning=/);
  assert.ok((s.match(/sourcesCapWarning\(\)/g)||[]).length>=5,
    'cap warning wired into passport/projects/backup/snapshot');
  // The one limitReached call site passes exactly {max,dropped};
  // normalize/add/E09/load all report through that helper.
  const calls=[...s.matchAll(
    /passport\.sources\.limitReached',\s*\{([^}]*)\}/g)];
  assert.equal(calls.length,1);
  assert.match(calls[0][1],/max:/);
  assert.match(calls[0][1],/dropped/);
  assert.ok((s.match(/sourcesLimitNote\(/g)||[]).length>=4);
});

// --- 3. Caption-translate edit race ---------------------------------

const cueSet=()=>[
  {index:1,start:0,end:2000,text:'Hello world'},
  {index:2,start:2000,end:4000,text:'Second line'},
  {index:3,start:4000,end:6000,text:'Third line'},
  {index:4,start:6000,end:8000,text:'Fourth line'},
];
function fakeEnv(onTranslate){
  return {Translator:{
    async availability(){return 'available';},
    async create(){
      return {inputQuota:null,
        async translate(text){
          if(onTranslate)onTranslate(text);
          return '[bn] '+text;},
        destroy(){}};}}};
}

test('round52 caption: edits during translation are kept',async()=>{
  const cues=cueSet();
  const plan=planCueTranslation(cues);
  assert.equal(plan.jobs[0].sourceText,'Hello world');
  // While the engine runs, the user edits cue 1's text, cue 2's
  // timing, deletes cue 4 and adds a new cue.
  let edited=false;
  const run=await translateCueJobs(fakeEnv(()=>{
    if(edited)return;edited=true;
    cues[0].text='Hello world — my edit';
    cues[1].start=2100;cues[1].end=4100;
    cues.splice(3,1);
    cues.push({index:5,start:8000,end:9000,text:'Brand new cue'});
  }),plan.jobs,{source:'en',target:'bn'});
  assert.equal(run.code,'ok');
  assert.equal(run.results[0].sourceText,'Hello world');
  const applied=applyTranslations(cues,run.results);
  // Edited text kept, not overwritten; counted honestly.
  assert.equal(applied.cues[0].text,'Hello world — my edit');
  // Edited cue 1 + deleted cue 4 (its translation must not land
  // on the brand-new cue now at its index).
  assert.equal(applied.editedSkipped,2);
  // Timing edit rides along; translation still applies.
  assert.equal(applied.cues[1].text,'[bn] Second line');
  assert.equal(applied.cues[1].start,2100);
  assert.equal(applied.cues[1].end,4100);
  assert.equal(applied.cues[2].text,'[bn] Third line');
  // Deleted cue stays deleted, added cue untouched, count honest.
  assert.equal(applied.cues.length,4);
  assert.equal(applied.cues[3].text,'Brand new cue');
  assert.equal(applied.applied,2);
  assert.deepEqual(applied.changes.map(c=>c.index),[1,2]);
});

test('round52 caption: split/shift during run cannot misapply',()=>{
  const cues=cueSet();
  const plan=planCueTranslation(cues);
  const results=plan.jobs.map(j=>({index:j.index,
    text:'[bn] '+j.text,sourceText:j.sourceText}));
  // Split cue 1 (text halves + inserted cue shifts every index).
  cues[0].text='Hello';
  cues.splice(1,0,{index:9,start:1000,end:2000,text:'world'});
  const applied=applyTranslations(cues,results);
  // Nothing lands on a cue whose text is not the planned source:
  // the split halves and shifted cues are all kept as edited.
  assert.equal(applied.applied,0);
  assert.equal(applied.editedSkipped,4);
  assert.deepEqual(applied.cues.map(c=>c.text),
    ['Hello','world','Second line','Third line','Fourth line']);
});

test('round52 caption: cancel keeps completed, edits still kept',async()=>{
  const cues=cueSet();
  const plan=planCueTranslation(cues);
  let calls=0;
  const run=await translateCueJobs(fakeEnv(()=>{
    calls++;
    if(calls===1)cues[0].text='Edited while cancelling';
  }),plan.jobs,{source:'en',target:'bn',
    isCancelled:()=>calls>=2});
  assert.equal(run.cancelled,true);
  assert.equal(run.results.length,2);
  const applied=applyTranslations(cues,run.results);
  assert.equal(applied.cues[0].text,'Edited while cancelling');
  assert.equal(applied.cues[1].text,'[bn] Second line');
  assert.equal(applied.cues[2].text,'Third line');
  assert.equal(applied.editedSkipped,1);
});

test('round52 caption: undo restores only unedited translations',()=>{
  const cues=cueSet();
  const plan=planCueTranslation(cues);
  const applied=applyTranslations(cues,plan.jobs.map(j=>(
    {index:j.index,text:'[bn] '+j.text,sourceText:j.sourceText})));
  const live=applied.cues.map(c=>({...c}));
  // User polishes one translated cue, deletes another.
  live[1].text='[bn] Second line — polished';
  live.splice(3,1);
  const undone=undoTranslations(live,applied.changes);
  assert.equal(undone.cues[0].text,'Hello world');
  assert.equal(undone.cues[1].text,'[bn] Second line — polished',
    'post-translation edit kept');
  assert.equal(undone.cues[2].text,'Third line');
  assert.equal(undone.restored,2);
  assert.equal(undone.editedSkipped,2,
    'edited cue + deleted cue both reported');
  assert.equal(undone.remainingChanges.length,1,
    'edited change stays armed');
  // Editing it back to the translated text lets Undo finish.
  const live2=undone.cues.map(c=>({...c}));
  live2[1].text='[bn] Second line';
  const again=undoTranslations(live2,undone.remainingChanges);
  assert.equal(again.cues[1].text,'Second line');
  assert.equal(again.restored,1);
  assert.deepEqual(again.remainingChanges,[]);
  // Results without a sourceText version keep legacy behaviour.
  const legacy=applyTranslations(cueSet(),
    [{index:0,text:'হ্যালো'}]);
  assert.equal(legacy.applied,1);
  assert.equal(legacy.editedSkipped,0);
});

test('round52 caption: UI generation/undo/reporting wiring',()=>{
  const ui=read('js/lib/caption-translate-ui.js');
  assert.match(ui,/runGeneration/);
  assert.match(ui,/generation!==runGeneration/);
  assert.match(ui,/undoTranslations\(cues,undoChanges\)/);
  assert.match(ui,/undoBtn\.disabled=busy/);
  assert.match(ui,/caption\.c09\.translateEditedPart/);
  assert.ok(!ui.includes('originalTexts'),
    'index-based undo snapshot is gone');
  assert.equal(CAPTION_MESSAGES_EN['caption.c09.translateEditedPart'],
    ' ({count} cue(s) you edited were kept as edited and not overwritten)');
});
