import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {parseResponse,verifyAvailable,verifyCache,utf8Bytes,usableOffline,OFFLINE_MS,
  syncPack,TemporaryConnectionError,AccessChanged,filterQuestions,EMPTY_FILTERS,shuffle} from '../src/lib/english-pilot/contract.ts';
import {textSpans} from '../src/lib/english-pilot/rich-text.ts';

const digest=async text=>createHash('sha256').update(text,'utf8').digest('hex');
const now=1_800_000_000_000;
const q=(i,over={})=>({
 id:'english-test-'+i, revisionId:'11111111-1111-4111-8111-'+String(i).padStart(12,'0'),
 subjectId:'english',quality:'verified',exam:{board:'JAMB',type:'UTME',year:2020},
 stem:'Choose the meaning of <u>large</u>. ₦ 😀',instructions:null,options:{a:'big',b:'small',c:'short',d:'tiny'},
 answer:'a',solution:'Large means big. It does not mean small.',branchId:'b1',topicId:'t1',subtopicId:'s1',
 relatedClassifications:[],questionNumber:i,assets:[],...over,
});
function payload(questions=[q(1),q(2,{quality:'provisional',exam:{board:'JAMB',type:'UTME',year:2022},
  branchId:'b2',topicId:'t2',subtopicId:'s2',relatedClassifications:[{branchId:'b1',topicId:'t1',subtopicId:'s1'}]})]){
 return {schemaVersion:1,subjectId:'english',subjectName:'Use of English',examBoard:'JAMB',examType:'UTME',taxonomyVersion:'2.0.0',
 branches:[{id:'b1',label:'Lexis'},{id:'b2',label:'Oral forms'}],topics:[{id:'t1',branchId:'b1',label:'Synonyms'},{id:'t2',branchId:'b2',label:'Vowels'}],
 subtopics:[{id:'s1',topicId:'t1',label:'Meaning'},{id:'s2',topicId:'t2',label:'Vowel sounds'}],questions};
}
async function pack(version=1,p=payload()){
 const payloadText=JSON.stringify(p),verified=p.questions.filter(q=>q.quality==='verified').length;
 return {status:'available',subjectId:'english',version,sha256:await digest(payloadText),bytes:Buffer.byteLength(payloadText),questionCount:p.questions.length,
  verified,provisional:p.questions.length-verified,payloadText};
}
function setup(initial,remote){
 let row=initial,active=true,clock=now,removed=0,writes=0,blocks=0;
 const hints=[];
 const deps={store:{read:async()=>row,write:async v=>{row=v;writes++},remove:async()=>{row=null;removed++}},
  remote:async(v,h)=>{hints.push([v,h]);return remote(v,h)},digest,active:()=>active,now:()=>clock,onBlock:()=>blocks++};
 return {deps,hints,row:()=>row,removed:()=>removed,writes:()=>writes,blocks:()=>blocks,deactivate:()=>active=false,clock:t=>clock=t};
}
test('UTF-8 bytes correctly count naira and astral characters',()=>assert.equal(utf8Bytes('é ₦ 😀'),Buffer.byteLength('é ₦ 😀')));
test('exact UTF-8 SHA256 and schema validate',async()=>{
 const r=await pack();const parsed=await verifyAvailable(parseResponse(r),digest);
 assert.equal(parsed.questions.length,2);assert.equal(parsed.questions[1].quality,'provisional');
});
test('tampering with content or byte count fails before parse',async()=>{
 const r=await pack();
 await assert.rejects(verifyAvailable({...r,payloadText:r.payloadText.replace('large','small')},digest),/checksum/);
 await assert.rejects(verifyAvailable({...r,bytes:r.bytes+1},digest),/byte count/);
});
test('unknown status, wrong subject, incorrect counts and bad SHA rejected',async()=>{
 const r=await pack();
 for(const bad of [{...r,status:'surprise'},{...r,subjectId:'math'},{...r,questionCount:100},{...r,sha256:'0'},{...r,bytes:5_000_001}])
  assert.throws(()=>parseResponse(bad));
});
test('foreign classifications, incorrect answer, assets, duplicate question and taxonomy rejected',async()=>{
 for(const p of [payload([q(1,{branchId:'b2'})]),payload([q(1,{subtopicId:'s2'})]),payload([q(1,{answer:'z'})]),payload([q(1,{assets:['image.png']})]),payload([q(1),q(1)]),{...payload(),taxonomyVersion:'3.0.0'}]){
  const r=await pack(1,p);await assert.rejects(verifyAvailable(r,digest));
 }
});
test('preview scenario first download includes only 30 verified questions',async()=>{
 const r=await pack(1,payload(Array.from({length:30},(_,i)=>q(i+1))));
 const s=setup(null,async()=>r);const result=await syncPack(s.deps);
 assert.equal(result.status,'ready');assert.equal(result.cache.pack.questions.length,30);
 assert.equal(result.cache.response.provisional,0);assert.equal(s.writes(),1);assert.deepEqual(s.hints,[[null,null]]);
});
test('cache hit revalidates identical bytes and timestamps without re-download',async()=>{
 const r=await pack(),{payloadText,...head}=r;
 const s=setup({response:r,checkedAt:now-1000},async()=>({...head,status:'not_modified'}));
 const result=await syncPack(s.deps); assert.equal(result.status,'ready');assert.equal(result.updated,false);
 assert.equal(result.cache.checkedAt,now);assert.deepEqual(s.hints,[[r.version,r.sha256]]);
});
test('network failure serves intact 24-hour offline cache without renewing it',async()=>{
 const r=await pack(),cached={response:r,checkedAt:now-2000};
 const s=setup(cached,async()=>{throw new TemporaryConnectionError();});const result=await syncPack(s.deps);
 assert.equal(result.status,'ready');assert.equal(result.offline,true);assert.equal(result.cache.checkedAt,cached.checkedAt);assert.equal(s.writes(),0);
 s.clock(cached.checkedAt+OFFLINE_MS);assert.equal((await syncPack(s.deps)).status,'connection_required');
});
test('offline clock rollback fails closed; first offline start needs download',async()=>{
 const r=await pack(),s=setup({response:r,checkedAt:now+1000},async()=>{throw new TemporaryConnectionError();});
 assert.equal((await syncPack(s.deps)).status,'connection_required');
 assert.equal((await syncPack(setup(null,async()=>{throw new TemporaryConnectionError();}).deps)).status,'connection_required');
});
test('explicit denial, paused release, and no release erase cached pack and block view',async()=>{
 const r=await pack();
 for(const status of ['not_allowed','refresh_required','not_released']){
  const s=setup({response:r,checkedAt:now},async()=>({status}));
  assert.equal((await syncPack(s.deps)).status,status);assert.equal(s.row(),null);assert.equal(s.blocks(),1);
 }
});
test('non-transient server failure is not treated as offline authorization',async()=>{
 const s=setup({response:await pack(),checkedAt:now},async()=>{throw new Error('unauthorized')});
 assert.equal((await syncPack(s.deps)).status,'invalid_pack');assert.equal(s.row(),null);
});
test('corrupt cache is never used as a version hint or offline material',async()=>{
 const r=await pack();const s=setup({response:{...r,payloadText:r.payloadText+' '},checkedAt:now},async()=>{throw new TemporaryConnectionError();});
 assert.equal((await syncPack(s.deps)).status,'connection_required');assert.deepEqual(s.hints,[[null,null]]);assert.equal(s.row(),null);
});
test('inconsistent not modified metadata fails closed',async()=>{
 const r=await pack(),{payloadText,...h}=r;
 const s=setup({response:r,checkedAt:now},async()=>({...h,status:'not_modified',version:r.version+1}));
 assert.equal((await syncPack(s.deps)).status,'invalid_pack');assert.equal(s.row(),null);
});
test('new version replaces prior snapshot atomically; older version blocked',async()=>{
 const r=await pack(),r2=await pack(2,payload([q(3)]));
 const s=setup({response:r,checkedAt:now},async()=>r2);
 const result=await syncPack(s.deps);assert.equal(result.status,'ready');assert.equal(result.updated,true);assert.equal(s.row().response.version,2);
 const old=setup(s.row(),async()=>r);assert.equal((await syncPack(old.deps)).status,'invalid_pack');assert.equal(old.row(),null);
});
test('same version with changed hash is rejected',async()=>{
 const r=await pack(),next=await pack(1,payload([q(3)]));
 const s=setup({response:r,checkedAt:now},async()=>next);
 assert.equal((await syncPack(s.deps)).status,'invalid_pack');assert.equal(s.row(),null);
});
test('sign-out or account switch while awaiting network rejects late result',async()=>{
 const r=await pack();let release;
 const s=setup(null,()=>new Promise(resolve=>release=resolve));
 const work=syncPack(s.deps);
 while(!release)await Promise.resolve();
 s.deactivate();release(r);
 await assert.rejects(work,AccessChanged);assert.equal(s.writes(),0);
});
test('SQLite save failure cannot be reported as available',async()=>{
 const s=setup(null,async()=>await pack());s.deps.store.write=async()=>{throw new Error('disk full')};
 assert.equal((await syncPack(s.deps)).status,'storage_error');
});
test('direct topic and related classification filters, consistent branch and subtopic pairing',()=>{
 const p=payload();
 assert.deepEqual(filterQuestions(p,{...EMPTY_FILTERS,topic:'t1'},new Set()).map(x=>x.id),['english-test-1','english-test-2']);
 assert.equal(filterQuestions(p,{...EMPTY_FILTERS,branch:'b2',topic:'t1'},new Set()).length,0);
 assert.equal(filterQuestions(p,{...EMPTY_FILTERS,year:2022,subtopic:'s1'},new Set()).length,1);
 assert.equal(filterQuestions(p,{...EMPTY_FILTERS,savedOnly:true,verifiedOnly:true},new Set(['english-test-2'])).length,0);
});
test('random practice shuffles without mutating or duplicating questions',()=>{
 const src=[1,2,3,4],a=shuffle(src,()=>0);
 assert.deepEqual(src,[1,2,3,4]);assert.deepEqual([...a].sort(),src);assert.notDeepEqual(a,src);
});
test('HTML formatting preserves underline, bold, italic and entities with no web execution',()=>{
 const spans=textSpans('<b>Choose <u>one</u></b> <i>word</i>&nbsp;&amp; &#x1F600; <script>alert(1)</script><img src="https://example.invalid">');
 assert.equal(spans.find(s=>s.text==='one').underline,true);assert.equal(spans.find(s=>s.text==='one').bold,true);
 assert.equal(spans.find(s=>s.text==='word').italic,true);
 assert.equal(spans.map(s=>s.text).join(''),'Choose one word & 😀 ');
});
test('actual SQLite schema and bound statements isolate account and project, replace cache and retain bookmarks/history',()=>{
 const source=readFileSync(new URL('../src/lib/english-pilot/platform.native.ts',import.meta.url),'utf8');
 const sql=source.match(/await db\.execAsync\(\x60([\s\S]+?)\x60\)/)[1];
 const db=new DatabaseSync(':memory:');db.exec(sql);
 const command=(start)=>source.match(new RegExp("'("+start+"[^']*)'"))[1];
 const write=db.prepare(command('INSERT INTO english_pack'));
 const read=db.prepare(command('SELECT cache_json FROM english_pack'));
 write.run('dev','user-a','first');write.run('dev','user-b','other');write.run('prod','user-a','different project');
 write.run('dev','user-a','replacement');
 assert.equal(read.get('dev','user-a').cache_json,'replacement');assert.equal(read.get('dev','user-b').cache_json,'other');
 assert.equal(read.get('prod','user-a').cache_json,'different project');
 const save=db.prepare(command('INSERT INTO english_bookmark'));save.run('dev','user-a',"id';--");save.run('dev','user-a',"id';--");
 assert.equal(db.prepare(command('SELECT question_id FROM english_bookmark')).all('dev','user-a').length,1);
 assert.equal(db.prepare(command('SELECT question_id FROM english_bookmark')).all('dev','user-b').length,0);
 const answer=db.prepare(command('INSERT INTO english_answer'));answer.run('dev','user-a','q','r1','a',1,now);answer.run('dev','user-a','q','r2','b',0,now+1);
 const rows=db.prepare(command('SELECT question_id,revision_id,selected,correct FROM english_answer')).all('dev','user-a');
 assert.equal(rows.length,1);assert.equal(rows[0].revision_id,'r2');assert.equal(rows[0].correct,0);
 db.prepare(command('DELETE FROM english_pack')).run('dev','user-a');
 assert.equal(read.get('dev','user-a'),undefined);assert.equal(read.get('dev','user-b').cache_json,'other');
 db.close();
});
