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
import {SCIENCE_LABELS,SCIENCE_SUBJECTS,ADDITIONAL_SUBJECTS,isAdditionalSubject,isScienceSubject} from '../src/lib/science-pilot/subject.ts';
const subjectLabel=s=>SCIENCE_LABELS[s];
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

for(const sid of ADDITIONAL_SUBJECTS){
 test(sid+' valid text-only release, verified/provisional, direct topic and offline reuse',async()=>{
   const p=payload(sid,12,0);p.questions[1].quality='provisional';
   const r=await release(sid,1,p),s=setup(null,r),result=await syncPackFor(sid,s.deps);
   assert.equal(result.status,'ready');assert.equal(result.cache.pack.subjectId,sid);
   assert.equal(result.cache.response.verified,11);assert.equal(s.requests.length,0);
   assert.equal(filterQuestions(result.cache.pack,{...EMPTY_FILTERS,topic:sid+'-topic',verifiedOnly:true},new Set()).length,11);
   const offline=setup(s.row(),r,{remote:async()=>{throw new TemporaryConnectionError()}});
   assert.equal((await syncPackFor(sid,offline.deps)).offline,true);
   assert.equal(offline.row().checkedAt,now);
   offline.clock(now+OFFLINE_MS);assert.equal((await syncPackFor(sid,offline.deps)).status,'connection_required');
 });
 test(sid+' image pack checksum and subject isolation',async()=>{
   const r=await release(sid,1,payload(sid,3,1)),s=setup(null,r);
   assert.equal((await syncPackFor(sid,s.deps)).status,'ready');assert.equal(s.requests.length,1);
   const other=await release('chemistry');
   assert.throws(()=>parseResponseFor(sid,other));
   await assert.rejects(verifyCacheFor(sid,cache(other),digest,digest));
   const bad=setup(null,r,{asset:async(_v,_sha,a)=>({...imageResponse(r,a),base64:'X'+imageResponse(r,a).base64.slice(1)})});
   assert.equal((await syncPackFor(sid,bad.deps)).status,'invalid_pack');assert.equal(bad.writes(),0);
 });
}
test('all eight allowlisted subjects and six new IDs, reject arbitrary subject',()=>{
 assert.equal(SCIENCE_SUBJECTS.length,8);assert.equal(ADDITIONAL_SUBJECTS.length,6);
 assert.equal(isAdditionalSubject('physics'),false);assert.equal(isAdditionalSubject('chemistry'),false);
 assert.equal(isScienceSubject('english'),false);assert.equal(isScienceSubject('invalid'),false);
 assert.throws(()=>parseResponseFor('unknown',{status:'not_allowed'}));
});
test('SQLite additions are separate and existing schema stays compatible',()=>{
 const src=readFileSync(new URL('../src/lib/science-pilot/platform.native.ts',import.meta.url),'utf8');
 const schema=src.match(/await db.execAsync\(`([\s\S]*?)`\);/)[1];
 const original=schema.replaceAll(SCIENCE_SUBJECTS.map(x=>"'"+x+"'").join(','),"'physics','chemistry'");
 const db=new DatabaseSync(':memory:');db.exec(original);
 db.prepare('INSERT INTO science_bookmark VALUES(?,?,?,?)').run('project','owner','physics','saved');
 db.prepare('INSERT INTO science_answer VALUES(?,?,?,?,?,?,?,?)').run('project','owner','chemistry','q','rev','a',1,123);
 db.exec(schema); // existing CREATE IF NOT EXISTS must not rewrite or remove rows
 assert.equal(db.prepare('SELECT question_id FROM science_bookmark').get().question_id,'saved');
 assert.equal(db.prepare('SELECT revision_id FROM science_answer').get().revision_id,'rev');
 const extra=new DatabaseSync(':memory:');extra.exec(schema);
 for(const sid of ADDITIONAL_SUBJECTS){
   extra.prepare('INSERT INTO science_pack VALUES(?,?,?,?,?)').run('project','owner',sid,0,sid);
   extra.prepare('INSERT INTO science_bookmark VALUES(?,?,?,?)').run('project','owner',sid,'same-id');
 }
 for(const sid of ADDITIONAL_SUBJECTS){
   assert.equal(extra.prepare('SELECT cache_json FROM science_pack WHERE project=? AND owner=? AND subject=?').get('project','owner',sid).cache_json,sid);
   assert.equal(extra.prepare('SELECT count(*) n FROM science_pack WHERE project=? AND owner=? AND subject=?').get('project','other',sid).n,0);
 }
 extra.prepare('DELETE FROM science_pack WHERE project=? AND owner=? AND subject=?').run('project','owner','biology');
 assert.equal(extra.prepare('SELECT count(*) n FROM science_pack').get().n,5);
 assert.equal(db.prepare('SELECT count(*) n FROM science_bookmark').get().n,1);
 assert.throws(()=>extra.prepare('INSERT INTO science_pack VALUES(?,?,?,?,?)').run('project','owner','bogus',0,'invalid'));
 assert.match(src,/prepnaija-additional-pilot-v1\.db/);assert.match(src,/prepnaija-science-pilot-v1\.db/);
 db.close();extra.close();
});
test('RPC routing retains old protocol and uses new endpoints only for new subjects',()=>{
 const src=readFileSync(new URL('../src/lib/science-pilot/service.ts',import.meta.url),'utf8');
 assert.match(src,/const additional=isAdditionalSubject\(subject\)/);
 for (const prefix of ['prepnaija_additional_pilot','prepnaija_science_pilot']){
   assert.ok(src.includes('rpc("'+prefix+'_pack",{p_subject_id:subject'));
   assert.ok(src.includes('rpc("'+prefix+'_asset",{p_subject_id:subject'));
 }
});
