import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {parseResponse,parseResponseFor,verifyAvailable,verifyCacheFor,syncPackFor,filterQuestions,EMPTY_FILTERS,OFFLINE_MS,TemporaryConnectionError,AccessChanged} from '../src/lib/math-pilot/contract.ts';
import {questionHtml,safeRichText} from '../src/lib/math-pilot/document.ts';
const digest=async value=>createHash('sha256').update(value).digest('hex');
const now=1_800_000_000_000;
const fixtures=[
 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=',
 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMAAAA0dAQNqwpvpAAAAAElFTkSuQmCC',
 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNkYPjPwMDAxMDAwMAAAAsfAQOYhZd+AAAAAElFTkSuQmCC'
];
const assets=await Promise.all(fixtures.map(async(base64,i)=>{const bytes=Buffer.from(base64,'base64');return {meta:{sha256:await digest(bytes),mime:'image/png',bytes:bytes.length,width:i?2:1,height:i?2:1},base64};}));
const subjectLabel=s=>s==='physics'?'Physics':'Chemistry';
const question=(sid,i,over={})=>({id:sid+'-'+i,revisionId:'11111111-1111-4111-8111-'+String(i).padStart(12,'0'),subjectId:sid,quality:'verified',exam:{board:'JAMB',type:'UTME',year:2020},stem:'Synthetic question: evaluate $x^2$.',instructions:null,options:{a:'$2$',b:'$3$',c:'$4$',d:'$5$'},answer:'c',solution:'Synthetic explanation: $2^2=4$.',branchId:null,topicId:sid+'-topic',subtopicId:sid+'-subtopic',relatedClassifications:[],questionNumber:null,assets:[],...over});
function payload(sid,count=sid==='physics'?67:21,diagramCount=sid==='physics'?3:2){
 const catalog=assets.slice(0,diagramCount).map(x=>x.meta);
 return {schemaVersion:2,subjectId:sid,subjectName:subjectLabel(sid),examBoard:'JAMB',examType:'UTME',taxonomyVersion:'2.0.0',branches:[],
 topics:[{id:sid+'-topic',label:'Synthetic topic',branchId:null}],subtopics:[{id:sid+'-subtopic',label:'Synthetic subtopic',topicId:sid+'-topic'}],
 questions:Array.from({length:count},(_,i)=>question(sid,i+1,{assets:i<diagramCount?[catalog[i].sha256]:[]})),assetCatalog:catalog};
}
async function release(sid,version=1,p=payload(sid)){
 const payloadText=JSON.stringify(p),verified=p.questions.filter(q=>q.quality==='verified').length;
 return {status:'available',subjectId:sid,version,sha256:await digest(payloadText),bytes:Buffer.byteLength(payloadText),questionCount:p.questions.length,verified,provisional:p.questions.length-verified,diagramQuestions:p.questions.filter(x=>x.assets.length).length,assetCount:p.assetCatalog.length,assetBytes:p.assetCatalog.reduce((a,b)=>a+b.bytes,0),payloadText};
}
const header=r=>{const {payloadText,...h}=r;return {...h,status:'not_modified'};};
const images=r=>Object.fromEntries(JSON.parse(r.payloadText).assetCatalog.map(a=>[a.sha256,assets.find(x=>x.meta.sha256===a.sha256).base64]));
const cache=r=>({response:r,images:images(r),checkedAt:now-1000});
const imageResponse=(r,sha)=>{const a=assets.find(x=>x.meta.sha256===sha);return {...a.meta,status:'available',version:r.version,packSha256:r.sha256,base64:a.base64};};
function setup(initial,r,over={}){
 let row=initial,active=true,clock=now,writes=0,blocks=0;
 const calls=[],requests=[],progress=[];
 const deps={store:{read:async()=>row,write:async v=>{row=v;writes++},remove:async()=>{row=null}},remote:async(v,s)=>{calls.push([v,s]);return v===r.version&&s===r.sha256?header(r):r;},
 asset:async(v,s,a)=>{requests.push([v,s,a]);return imageResponse(r,a);},digest,binaryDigest:digest,active:()=>active,now:()=>clock,onBlock:()=>blocks++,onProgress:(a,b)=>progress.push([a,b]),...over};
 return {deps,row:()=>row,writes:()=>writes,blocks:()=>blocks,calls,requests,progress,stop:()=>active=false,clock:t=>clock=t};
}
for(const sid of ['physics','chemistry']){
 test(sid+' verified-only release, diagram downloads and final release revalidation',async()=>{
  const r=await release(sid),s=setup(null,r),result=await syncPackFor(sid,s.deps);
  assert.equal(result.status,'ready');assert.equal(result.cache.pack.subjectId,sid);
  assert.equal(result.cache.response.verified,sid==='physics'?67:21);
  assert.equal(result.cache.response.provisional,0);assert.equal(result.cache.response.diagramQuestions,sid==='physics'?3:2);
  assert.equal(s.requests.length,result.cache.response.assetCount);assert.deepEqual(s.calls,[[null,null],[1,r.sha256]]);
  assert.deepEqual(s.progress.at(-1),[r.assetCount,r.assetCount]);assert.equal(s.writes(),1);
 });
 test(sid+' bounded offline use with no refresh of offline expiry',async()=>{
  const r=await release(sid),s=setup(cache(r),r,{remote:async()=>{throw new TemporaryConnectionError()}});
  assert.equal((await syncPackFor(sid,s.deps)).offline,true);assert.equal(s.writes(),0);assert.equal(s.row().checkedAt,now-1000);
  s.clock(now+OFFLINE_MS);assert.equal((await syncPackFor(sid,s.deps)).status,'connection_required');
  s.clock(now-2000);assert.equal((await syncPackFor(sid,s.deps)).status,'connection_required');
 });
 test(sid+' supports branchless topic/subtopic classification and diagram selection',async()=>{
  const p=await verifyAvailable(await release(sid),digest);
  assert.equal(p.branches.length,0);
  const results=filterQuestions(p,{...EMPTY_FILTERS,topic:sid+'-topic',subtopic:sid+'-subtopic'},new Set());
  assert.equal(results.length,p.questions.length);
  assert.equal(results.filter(q=>q.assets.length>0).length,sid==='physics'?3:2);
  assert.equal(filterQuestions(p,{...EMPTY_FILTERS,savedOnly:true},new Set([sid+'-2'])).length,1);
 });
}
test('Mathematics default still rejects science; explicit subject rejects wrong header/payload/question',async()=>{
 const physics=await release('physics'),chem=await release('chemistry');
 assert.throws(()=>parseResponse(physics));assert.throws(()=>parseResponseFor('chemistry',physics));assert.throws(()=>parseResponseFor('physics',chem));
 const wrong=payload('physics');wrong.questions[0].subjectId='chemistry';
 await assert.rejects(verifyAvailable(await release('physics',1,wrong),digest));
 const wrongp=payload('science');await assert.rejects(verifyAvailable(await release('physics',1,wrongp),digest));
});
test('science cache is validated for exact expected subject and cross-subject data is discarded',async()=>{
 const p=await release('physics'),c=await release('chemistry');
 await assert.rejects(verifyCacheFor('physics',cache(c),digest,digest));
 const s=setup(cache(c),p,{remote:async()=>{throw new TemporaryConnectionError()}});
 assert.equal((await syncPackFor('physics',s.deps)).status,'connection_required');assert.equal(s.row(),null);
 const t=setup(cache(p),p,{remote:async()=>c});
 assert.equal((await syncPackFor('physics',t.deps)).status,'invalid_pack');assert.equal(t.row(),null);
});
test('tampered asset or foreign pack hash cannot be cached',async()=>{
 const r=await release('physics'),c=await release('chemistry');
 for(const transform of [a=>({...a,packSha256:c.sha256}),a=>({...a,base64:'A'+a.base64.slice(1)}),a=>({...a,width:4000})]){
  const s=setup(null,r,{asset:async(_v,_s,sha)=>transform(imageResponse(r,sha))});
  assert.equal((await syncPackFor('physics',s.deps)).status,'invalid_pack');assert.equal(s.writes(),0);assert.equal(s.row(),null);
 }
});
test('online matching release avoids downloading the verified images again',async()=>{
 const r=await release('chemistry'),s=setup(cache(r),r);
 const result=await syncPackFor('chemistry',s.deps);
 assert.equal(result.status,'ready');assert.equal(result.updated,false);assert.equal(s.requests.length,0);assert.equal(s.row().checkedAt,now);
});
test('withdrawal/denial invalidates only active subject through its store',async()=>{
 const p=await release('physics'),c=await release('chemistry');
 const stores={physics:cache(p),chemistry:cache(c)};
 const deps={store:{read:async()=>stores.physics,write:async v=>stores.physics=v,remove:async()=>stores.physics=null},
 remote:async()=>({status:'refresh_required'}),asset:async()=>{throw Error('unexpected')},digest,binaryDigest:digest,active:()=>true,now:()=>now};
 assert.equal((await syncPackFor('physics',deps)).status,'refresh_required');assert.equal(stores.physics,null);assert.equal(stores.chemistry.response.sha256,c.sha256);
});
test('a new release interrupted before final header never reopens old pack',async()=>{
 const old=await release('chemistry'),r=await release('chemistry',2);const s=setup(cache(old),r);
 let n=0;s.deps.remote=async()=>{if(n++)throw new TemporaryConnectionError();return r;};
 assert.equal((await syncPackFor('chemistry',s.deps)).status,'connection_required');assert.equal(s.row(),null);
});
test('account or screen cancellation prevents completing a science download',async()=>{
 const r=await release('physics'),s=setup(null,r);s.deps.asset=async(_v,_s,sha)=>{s.stop();return imageResponse(r,sha);};
 await assert.rejects(syncPackFor('physics',s.deps),AccessChanged);assert.equal(s.writes(),0);
});
test('later provisional questions are preserved and filterable',async()=>{
 const p=payload('chemistry');p.questions[1].quality='provisional';
 const r=await release('chemistry',2,p),s=setup(null,r);
 const result=await syncPackFor('chemistry',s.deps);assert.equal(result.status,'ready');
 assert.equal(result.cache.response.provisional,1);
 assert.equal(filterQuestions(result.cache.pack,{...EMPTY_FILTERS,verifiedOnly:true},new Set()).length,20);
});
test('chemistry enables local mhchem only when requested; original math configuration unchanged',()=>{
 const q=question('chemistry',1,{stem:String.raw`Balance $\ce{H2 + O2 -> H2O}$.`,solution:String.raw`$\ce{2H2 + O2 -> 2H2O}$`});
 const before=questionHtml(q,[],undefined,undefined,'YWJj',true);
 const after=questionHtml(q,[],'c','c','YWJj',true);
 assert.match(before,/packages:\['base','ams','mhchem'\]/);
 assert.match(questionHtml(q,[],undefined,undefined,'YWJj'),/packages:\['base','ams'\]/);
 assert.ok(!before.includes('2H2 + O2'));assert.ok(after.includes('2H2 + O2'));
 assert.ok(before.includes("connect-src 'none'"));assert.ok(before.includes('Preparing mathematical notation'));
 assert.match(after,/\.solution-body/);
 new Script(after.match(/<script>([\s\S]*?)<\/script>/)[1]);
 assert.ok(safeRichText('<img onerror=alert(1)>').startsWith('&lt;img'));
});
test('science storage schema and actual SQL isolate subject/account/project, and rollback chunks',()=>{
 const src=readFileSync(new URL('../src/lib/science-pilot/platform.native.ts',import.meta.url),'utf8');
 const schema=src.match(/await db.execAsync\(`([\s\S]*?)`\);/)[1];
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const sql=(pattern)=>{const match=src.match(pattern);assert.ok(match);return db.prepare(match[1]);};
 const insert=sql(/txn.runAsync\('(INSERT INTO science_pack[^']+)'/);
 const del=sql(/txn.runAsync\('(DELETE FROM science_pack[^']+)'/);
 const read=sql(/getAllAsync<\{part:number;cache_json:string\}>\('(SELECT[^']+)'/);
 const mark=sql(/db.runAsync\('(INSERT INTO science_bookmark[^']+)'/);
 const unmark=sql(/db.runAsync\('(DELETE FROM science_bookmark[^']+)'/);
 const getMarks=sql(/getAllAsync<\{question_id:string\}>\('(SELECT[^']+)'/);
 const ans=sql(/db.runAsync\('(INSERT INTO science_answer[^']+)'/);
 const getAns=sql(/getAllAsync<\{question_id:string;revision_id:string;selected:string;correct:number\}>\('(SELECT[^']+)'/);
 const scopes=[['p','a','physics'],['p','a','chemistry'],['p','b','physics'],['other','a','physics']];
 for(let i=0;i<scopes.length;i++){const o=scopes[i];insert.run(...o,0,'data'+i);mark.run(...o,'same-id');ans.run(...o,'same-id','rev','a',1,i);}
 db.exec('BEGIN');del.run(...scopes[0]);insert.run(...scopes[0],0,'partial');db.exec('ROLLBACK');
 assert.equal(read.get(...scopes[0]).cache_json,'data0');
 del.run(...scopes[0]);unmark.run(...scopes[0],'same-id');ans.run(...scopes[0],'same-id','rev2','b',0,100);
 assert.equal(read.get(...scopes[0]),undefined);assert.equal(getMarks.all(...scopes[0]).length,0);assert.equal(getAns.get(...scopes[0]).selected,'b');
 for(let i=1;i<scopes.length;i++){const o=scopes[i];assert.equal(read.get(...o).cache_json,'data'+i);assert.equal(getMarks.all(...o).length,1);assert.equal(getAns.get(...o).selected,'a');}
 assert.throws(()=>insert.run('p','a','mathematics',0,'no'));
});
test('mobile call sites pass subject to both RPCs, key screens, and retain existing Math/English routes',()=>{
 const svc=readFileSync(new URL('../src/lib/science-pilot/service.ts',import.meta.url),'utf8');
 assert.match(svc,/prepnaija_science_pilot_pack",\{p_subject_id:subject/);
 assert.match(svc,/prepnaija_science_pilot_asset",\{p_subject_id:subject/);
 const index=readFileSync(new URL('../src/app/(tabs)/index.tsx',import.meta.url),'utf8');
 assert.match(index,/<ScopedEnglish scope=\{scope\}/);assert.match(index,/<ScopedMath scope=\{scope\}/);assert.match(index,/<ScopedScience key=\{subject\}/);
 const study=readFileSync(new URL('../src/components/past-questions/ScienceStudy.tsx',import.meta.url),'utf8');
 assert.match(study,/Diagram questions only/);assert.match(study,/key!=='branch'\|\|branches.length>0/);
});
