// Round 18 worker B: folders/tags in backup v3 export/import + OPFS
// snapshots, id remapping, hostile payloads, orphan prune.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  emptyState,assign,getEntry,backupOrganize,readBackupOrganize,
  applyImportedOrganize,orphanOrganize,pruneOrphans,prune,MAX_ENTRIES,
  normalizeState,
} from '../js/lib/project-organize.js';
import {BACKUP_VERSION,buildBackupPayload,parseProjectImport,
  describeOrganizeImport} from '../js/passport.js';
import {validateSnapshot,writeSnapshot,readSnapshot}
  from '../js/lib/opfs-backup.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const src=f=>readFileSync(resolve(root,f),'utf8');
const proj=(id,name=id)=>({id,name,presetId:'youtube',assets:[]});
const seeded=()=>assign(
  assign(assign(emptyState(),'p1',{folder:'Client Work',tags:['Video','urgent']}),
    'p2',{folder:'Personal',tags:[]}),
  'ghost',{folder:'Orphan',tags:['gone']});

test('round18 export: backup v3 includes only exported projects entries',()=>{
  assert.equal(BACKUP_VERSION,3);
  const payload=buildBackupPayload([proj('p1'),proj('p2'),proj('p3')],
    seeded(),{exportedAt:'2026-12-18T00:00:00.000Z'});
  assert.equal(payload.backupVersion,3);
  assert.deepEqual(Object.keys(payload.organize.entries).sort(),['p1','p2'],
    'orphan entry for a non-exported project stays behind');
  assert.equal(payload.organize.version,1);
  assert.deepEqual(payload.organize.entries.p1,
    {folder:'Client Work',tags:['Video','urgent']});
  assert.match(payload.note,/applied only to the imported projects/);
  // No organisation at all still exports a well-formed empty map.
  assert.deepEqual(buildBackupPayload([proj('p1')],emptyState()).organize,
    {version:1,entries:{}});
  assert.deepEqual(backupOrganize(seeded(),['p2','p2','nope']),
    {version:1,entries:{p2:{folder:'Personal',tags:[]}}});
});

test('round18 v2/v1/Passport import compat: organize absent = none, stated',()=>{
  for(const data of [
    {backupVersion:2,projects:[proj('p1')]},
    {backupVersion:1,projects:[proj('p1')]},
    {projects:[proj('p1')]},
    [proj('p1')],
  ]){
    const r=parseProjectImport(JSON.parse(JSON.stringify(data)));
    assert.equal(r.projects.length,1);
    assert.equal(r.organize.present,false);
    assert.equal(r.organize.offered,0);
    const current=seeded();
    const applied=applyImportedOrganize(current,r.organize,r.organize.idMap);
    assert.equal(applied.applied,0);
    assert.deepEqual(applied.state,normalizeState(current),
      'existing organisation untouched by a v2 import');
    assert.match(describeOrganizeImport(r.organize,applied),
      /included no folders\/tags.*existing folders\/tags are unchanged/);
  }
  // Future/malformed declared versions are refused, not guessed.
  assert.throws(()=>parseProjectImport({backupVersion:4,projects:[proj('p1')]}),
    /does not understand/);
  assert.throws(()=>parseProjectImport({backupVersion:'3',projects:[proj('p1')]}),
    /does not understand/);
});

test('round18 v3 round-trip: export -> import -> apply restores entries',()=>{
  const payload=buildBackupPayload([proj('p1'),proj('p2')],seeded());
  const wire=JSON.parse(JSON.stringify(payload));
  const r=parseProjectImport(wire,new Set());
  assert.equal(r.organize.present,true);
  assert.equal(r.organize.offered,2);
  assert.deepEqual(r.organize.idMap,[['p1','p1'],['p2','p2']]);
  const applied=applyImportedOrganize(emptyState(),r.organize,r.organize.idMap);
  assert.equal(applied.applied,2);
  assert.equal(applied.skipped,0);
  assert.deepEqual(getEntry(applied.state,'p1'),
    {folder:'Client Work',tags:['Video','urgent']});
  assert.deepEqual(getEntry(applied.state,'p2'),{folder:'Personal',tags:[]});
  assert.match(describeOrganizeImport(r.organize,applied),
    /2 applied to imported project\(s\), 0 skipped/);
});

test('round18 id remapping: clash/invalid/duplicate ids follow the copy',()=>{
  const data={backupVersion:3,projects:[
      proj('p1','Clash'),proj('bad id!','Invalid'),proj('p1','Dupe')],
    organize:{version:1,entries:{
      p1:{folder:'Clash Folder',tags:['a']},
      'bad id!':{folder:'Invalid Folder',tags:['b']}}}};
  const existingState=assign(emptyState(),'p1',{folder:'Existing',tags:['keep']});
  const r=parseProjectImport(JSON.parse(JSON.stringify(data)),new Set(['p1']));
  assert.equal(r.renamed,2); // clash + duplicate; invalid regenerated in normalize
  const [clash,invalid,dupe]=r.projects;
  assert.notEqual(clash.id,'p1');
  assert.notEqual(invalid.id,'bad id!');
  assert.notEqual(dupe.id,'p1');
  assert.deepEqual(r.organize.idMap.map(([o])=>o),['p1','bad id!','p1']);
  const applied=applyImportedOrganize(existingState,r.organize,r.organize.idMap);
  assert.equal(applied.applied,2);
  assert.equal(applied.skipped,0);
  // Entry followed the imported copy, NOT the pre-existing p1.
  assert.deepEqual(getEntry(applied.state,'p1'),{folder:'Existing',tags:['keep']});
  assert.equal(getEntry(applied.state,clash.id).folder,'Clash Folder');
  assert.equal(getEntry(applied.state,invalid.id).folder,'Invalid Folder');
  // Duplicate source id: first copy wins, second gets nothing.
  assert.equal(getEntry(applied.state,dupe.id),null);
});

test('round18 never overwrites existing entry for the target id',()=>{
  // Orphan entry left by a deleted project; import reuses the id.
  const current=assign(emptyState(),'p9',{folder:'Orphan Keep',tags:[]});
  const r=parseProjectImport({backupVersion:3,projects:[proj('p9')],
    organize:{version:1,entries:{p9:{folder:'From Backup',tags:['x']}}}});
  const applied=applyImportedOrganize(current,r.organize,r.organize.idMap);
  assert.equal(applied.applied,0);
  assert.equal(applied.skipped,1);
  assert.equal(getEntry(applied.state,'p9').folder,'Orphan Keep');
});

test('round18 hostile organize payloads are normalised/skipped safely',()=>{
  const hostile=JSON.parse('{"backupVersion":3,"projects":['
    +'{"id":"ok","name":"Ok","presetId":"youtube","assets":[]}],'
    +'"organize":{"version":1,"entries":{'
    +'"__proto__":{"folder":"Evil","tags":["x"]},'
    +'"constructor":{"folder":"C","tags":[]},'
    +'"ok":{"folder":"  Real\\u0000 Folder  ","tags":["#One","one","'
    +'two","three","four","five","six","seven","eight","nine"]},'
    +'"ghost":{"folder":"No such project","tags":[]},'
    +'"junk":"nope","empty":{"folder":" ","tags":[]},'
    +'"long":{"folder":"'+'x'.repeat(90)+'","tags":["'+'y'.repeat(90)+'"]}}}}');
  const r=parseProjectImport(hostile);
  assert.equal(r.organize.offered,7);
  const applied=applyImportedOrganize(emptyState(),r.organize,r.organize.idMap);
  assert.equal({}.folder,undefined);
  assert.equal(Object.prototype.folder,undefined);
  assert.equal(applied.applied,1,'only the imported project entry applies');
  assert.equal(applied.skipped,6);
  const entry=getEntry(applied.state,'ok');
  assert.equal(entry.folder,'Real Folder');
  assert.equal(entry.tags.length,8,'tag cap enforced');
  assert.equal(entry.tags[0],'One');
  // Caps on folder/tag length via readBackupOrganize directly.
  const read=readBackupOrganize(hostile.organize);
  assert.equal([...read.entries.long.folder].length,40);
  assert.equal([...read.entries.long.tags[0]].length,24);
  // Malformed / future organize shapes: present but unsupported, none applied.
  for(const bad of ['nope',42,[],{version:2,entries:{ok:{folder:'F'}}},
    {version:1,entries:[]},{entries:'x'}]){
    const rr=readBackupOrganize(bad);
    assert.equal(rr.present,true);
    assert.equal(rr.unsupported,true,JSON.stringify(bad));
    const a=applyImportedOrganize(seeded(),rr,[['ok','ok']]);
    assert.equal(a.applied,0);
    assert.match(describeOrganizeImport(rr,a),/unsupported format/);
  }
  assert.deepEqual(readBackupOrganize(undefined),
    {present:false,unsupported:false,offered:0,entries:{}});
  // Entry cap: a full current state skips new entries, keeps its own.
  const many={version:1,entries:{}};
  for(let i=0;i<MAX_ENTRIES;i++)many.entries['id'+i]={folder:'F',tags:[]};
  const full=applyImportedOrganize(normalizeState(many),
    {version:1,entries:{new1:{folder:'N',tags:[]}}},[['new1','new1']]);
  assert.equal(full.applied,0);
  assert.equal(full.skipped,1);
});

test('round18 orphan prune logic: counts before/after, explicit only',()=>{
  const s=seeded(); // p1, p2, ghost
  assert.deepEqual(orphanOrganize(s,['p1','p2']),
    {orphanIds:['ghost'],count:1,remaining:2});
  assert.deepEqual(orphanOrganize(s,[{id:'p1'}]).orphanIds.sort(),
    ['ghost','p2']);
  const result=pruneOrphans(s,['p1','p2']);
  assert.equal(result.removed,1);
  assert.deepEqual(result.removedIds,['ghost']);
  assert.equal(result.remaining,2);
  assert.deepEqual(Object.keys(result.state.entries).sort(),['p1','p2']);
  // Input state is not mutated; prune() compat wrapper agrees.
  assert.ok(getEntry(s,'ghost'));
  assert.deepEqual(prune(s,['p1','p2']),result.state);
  assert.equal(pruneOrphans(s,['p1','p2','ghost']).removed,0);
  assert.equal(pruneOrphans(emptyState(),[]).removed,0);
  // Hostile ids prune without prototype damage.
  const hostile=assign(s,'__proto__',{folder:'Evil',tags:[]});
  const cleaned=pruneOrphans(hostile,['p1','p2']);
  assert.equal(cleaned.removed,2);
  assert.equal({}.folder,undefined);
});

test('round18 snapshot validation accepts v3 + v2, refuses future',async()=>{
  const v3=buildBackupPayload([proj('p1')],seeded());
  assert.deepEqual(validateSnapshot(v3),
    {ok:true,projectCount:1,backupVersion:3});
  assert.deepEqual(validateSnapshot({backupVersion:2,projects:[proj('p1')]}),
    {ok:true,projectCount:1,backupVersion:2});
  assert.equal(validateSnapshot({projects:[]}).ok,true,'absent version tolerated');
  assert.equal(validateSnapshot({backupVersion:4,projects:[]}).ok,false);
  assert.equal(validateSnapshot({backupVersion:'3',projects:[]}).ok,false);
  // v3 payload survives a write/read cycle through fake OPFS intact.
  const files=new Map();
  const dir={
    async getFileHandle(name,opts={}){
      if(!files.has(name)&&!opts.create)throw new Error('NotFoundError');
      if(!files.has(name))files.set(name,'');
      return {kind:'file',name,
        async createWritable(){let buf='';return {
          async write(s){buf+=s;},async close(){files.set(name,buf);},
          async abort(){}};},
        async getFile(){const text=files.get(name);
          return {async text(){return text;}};}};
    },
    async *values(){for(const name of files.keys())yield {kind:'file',name};},
    async removeEntry(name){if(!files.delete(name))throw new Error('NotFoundError');},
  };
  const rootHandle={async getDirectoryHandle(){return dir;}};
  const written=await writeSnapshot(JSON.parse(JSON.stringify(v3)),rootHandle);
  const back=await readSnapshot(written.name,rootHandle);
  assert.equal(back.backupVersion,3);
  const r=parseProjectImport(back,new Set(['p1'])); // restore beside existing
  const applied=applyImportedOrganize(
    assign(emptyState(),'p1',{folder:'Existing',tags:[]}),
    r.organize,r.organize.idMap);
  assert.equal(applied.applied,1);
  assert.equal(getEntry(applied.state,'p1').folder,'Existing');
  assert.equal(getEntry(applied.state,r.projects[0].id).folder,'Client Work');
});

test('round18 UI copy/wiring: truthful backup + prune affordance',()=>{
  const passport=src('js/passport.js')+src('js/lib/i18n-passport.js'),lib=src('js/lib/project-organize.js'); // R23
  for(const needle of [
    'buildBackupPayload(await loadProjects(),org.state)',
    'backup v3, including folders/tags',
    'older v2 backups contain no folders/tags',
    'applyOrganizeAfterImport(organize,savedIds)',
    'describeOrganizeImport(organize,applied)',
    'Snapshots use the same backup v3 format',
  ])assert.ok(passport.includes(needle),'passport missing '+needle);
  assert.doesNotMatch(passport,/backupVersion:2/);
  for(const needle of [
    'Remove entries for missing projects (',
    'pruneOrphans(state,projects.map(p=>p?.id))',
    'entries remain','no longer listed',
    'Backup JSON exports and browser snapshots',
    'Passport exports and older v2 backups do not',
  ])assert.ok(lib.includes(needle),'lib missing '+needle);
  assert.doesNotMatch(lib,/not '\s*\+'included in Passport exports or backups/);
});
