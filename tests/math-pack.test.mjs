import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import {parseResponse,verifyAvailable,verifyCache,decodeBase64,syncPack,filterQuestions,EMPTY_FILTERS,OFFLINE_MS,TemporaryConnectionError,AccessChanged} from '../src/lib/math-pilot/contract.ts';
import {safeRichText,questionHtml} from '../src/lib/math-pilot/document.ts';

const digest=async value=>createHash('sha256').update(value).digest('hex');
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=';
const bytes=Buffer.from(image,'base64');
const asset={sha256:await digest(bytes),mime:'image/png',bytes:bytes.length,width:1,height:1};
const now=1_800_000_000_000;
const q=(i,over={})=>({id:'mathematics-'+i,revisionId:'11111111-1111-4111-8111-'+String(i).padStart(12,'0'),subjectId:'mathematics',quality:'verified',exam:{board:'JAMB',type:'UTME',year:2020},stem:'Find $x$ given $x=2$. ₦ 😀',instructions:null,options:{a:'$2$',b:'$3$',c:'$4$',d:'$5$'},answer:'a',solution:'The given equation is $x=2$. Thus the correct option is A.',branchId:'b1',topicId:'t1',subtopicId:'s1',relatedClassifications:[],questionNumber:i,assets:[],...over});
function payload(questions=[q(1,{assets:[asset.sha256]}),q(2,{quality:'provisional'})],assets=[asset]){
 return {schemaVersion:2,subjectId:'mathematics',subjectName:'Mathematics',examBoard:'JAMB',examType:'UTME',taxonomyVersion:'2.0.0',branches:[{id:'b1',label:'Algebra'}],topics:[{id:'t1',branchId:'b1',label:'Equations'}],subtopics:[{id:'s1',topicId:'t1',label:'Linear equations'}],questions,assetCatalog:assets};
}
async function release(version=1,p=payload()){
 const payloadText=JSON.stringify(p),verified=p.questions.filter(q=>q.quality==='verified').length;
 return {status:'available',subjectId:'mathematics',version,sha256:await digest(payloadText),bytes:Buffer.byteLength(payloadText),questionCount:p.questions.length,verified,provisional:p.questions.length-verified,diagramQuestions:p.questions.filter(x=>x.assets.length).length,assetCount:p.assetCatalog.length,assetBytes:p.assetCatalog.reduce((a,b)=>a+b.bytes,0),payloadText};
}
const header=r=>{const {payloadText,...h}=r;return {...h,status:'not_modified'};};
const imageResponse=r=>({...asset,status:'available',version:r.version,packSha256:r.sha256,base64:image});
const cache=r=>({response:r,images:{[asset.sha256]:image},checkedAt:now-1000});
function setup(initial,r,over={}){
 let row=initial,active=true,clock=now,writes=0,blocks=0,removes=0;
 const calls=[],assets=[],progress=[];
 const deps={store:{read:async()=>row,write:async v=>{row=v;writes++},remove:async()=>{row=null;removes++}},
  remote:async(v,s)=>{calls.push([v,s]);return v===r.version&&s===r.sha256?header(r):r;},
  asset:async(v,s,a)=>{assets.push([v,s,a]);return imageResponse(r);},digest,binaryDigest:digest,active:()=>active,now:()=>clock,onBlock:()=>blocks++,onProgress:(a,b)=>progress.push([a,b]),...over};
 return {deps,row:()=>row,writes:()=>writes,blocks:()=>blocks,removes:()=>removes,calls,assets,progress,stop:()=>active=false,clock:t=>clock=t};
}
test('verified-only 43-question pilot, validates catalog and rechecks header before commit',async()=>{
 const r=await release(1,payload(Array.from({length:43},(_,i)=>q(i+1,{assets:i<6?[asset.sha256]:[]}))));
 const s=setup(null,r);const result=await syncPack(s.deps);
 assert.equal(result.status,'ready');assert.equal(result.cache.response.verified,43);assert.equal(result.cache.response.provisional,0);
 assert.equal(result.cache.response.diagramQuestions,6);assert.equal(s.writes(),1);assert.deepEqual(s.calls,[[null,null],[1,r.sha256]]);assert.equal(s.assets.length,1);
 assert.deepEqual(s.progress,[[0,1],[1,1]]);
});
test('reject wrong subject, count, byte length and hash',async()=>{
 const r=await release();
 for(const bad of [{...r,subjectId:'english'},{...r,assetCount:1001},{...r,assetBytes:25_000_001},{...r,verified:0},{...r,sha256:'x'}])assert.throws(()=>parseResponse(bad));
 await assert.rejects(verifyAvailable({...r,bytes:r.bytes+1},digest));
 await assert.rejects(verifyAvailable({...r,payloadText:r.payloadText.replace('Find','Solve')},digest));
});
test('reject catalog/references, unknown topics, duplicate ids, invalid image bounds',async()=>{
 for(const p of [payload([q(1,{assets:['0'.repeat(64)]})]),payload([q(1)], [asset]),payload([q(1,{assets:[asset.sha256]})],[{...asset,width:5001}]),payload([q(1,{assets:[asset.sha256],topicId:'bad'})]),payload([q(1,{assets:[asset.sha256]}),q(1)]),payload([q(1,{assets:[asset.sha256]})],[asset,asset])]){
  await assert.rejects(verifyAvailable(await release(1,p),digest));
 }
});
test('image bytes are decoded, not hash of base64; reject padding and tampering',async()=>{
 assert.deepEqual(Buffer.from(decodeBase64(image,asset.bytes)),bytes);
 for(const b of ['AB==','A===','AAAA','Zm9='])assert.throws(()=>decodeBase64(b,b==='Zm9='?2:1));
 const r=await release();await assert.rejects(verifyCache({...cache(r),images:{[asset.sha256]:'A'+image.slice(1)}},digest,digest));
});
test('cached image mismatch, missing or extra assets rejected',async()=>{
 const r=await release();for(const images of [{},{[asset.sha256]:image,extra:image},{[asset.sha256]:image.slice(0,-4)}])await assert.rejects(verifyCache({...cache(r),images},digest,digest));
});
test('identical current pack is revalidated without image downloads',async()=>{
 const r=await release(),s=setup(cache(r),r);const result=await syncPack(s.deps);
 assert.equal(result.status,'ready');assert.equal(result.updated,false);assert.equal(result.cache.checkedAt,now);assert.equal(s.assets.length,0);
});
test('offline access remains bounded and never renews timestamp',async()=>{
 const r=await release(),s=setup(cache(r),r,{remote:async()=>{throw new TemporaryConnectionError()}});
 const a=await syncPack(s.deps);assert.equal(a.status,'ready');assert.equal(a.offline,true);assert.equal(a.cache.checkedAt,now-1000);
 s.clock(now+OFFLINE_MS);assert.equal((await syncPack(s.deps)).status,'connection_required');
 s.clock(now-2000);assert.equal((await syncPack(s.deps)).status,'connection_required');
});
test('denials and withdrawal remove cached pack immediately',async()=>{
 const r=await release();
 for(const status of ['not_allowed','not_released','refresh_required']){
  const s=setup(cache(r),r,{remote:async()=>({status})});assert.equal((await syncPack(s.deps)).status,status);assert.equal(s.row(),null);assert.equal(s.blocks(),1);
 }
});
test('interrupted new pack cannot leave old release available offline',async()=>{
 const r=await release(2,payload([q(1,{assets:[asset.sha256]})])),old=await release(1);
 const s=setup(cache(old),r,{remote:async()=>r,asset:async()=>{throw new TemporaryConnectionError()}});
 // Asset can be safely reused; simulate new revision confirmation request timing out.
 let n=0;s.deps.remote=async()=>{if(n++)throw new TemporaryConnectionError();return r};
 assert.equal((await syncPack(s.deps)).status,'connection_required');assert.equal(s.row(),null);assert.equal(s.writes(),0);
});
test('first download interrupted before all assets: no partial cache',async()=>{
 const r=await release(),s=setup(null,r,{asset:async()=>{throw new TemporaryConnectionError()}});
 assert.equal((await syncPack(s.deps)).status,'connection_required');assert.equal(s.row(),null);assert.equal(s.writes(),0);
});
test('asset response must match pack version, hash, metadata and decoded bytes',async()=>{
 const r=await release();
 for(const a of [{...imageResponse(r),version:2},{...imageResponse(r),packSha256:'0'.repeat(64)},{...imageResponse(r),width:2},{...imageResponse(r),base64:'A'+image.slice(1)}]){
  const s=setup(null,r,{asset:async()=>a});assert.equal((await syncPack(s.deps)).status,'invalid_pack');assert.equal(s.writes(),0);
 }
});
test('server advances or withdraws during download: refuse commit',async()=>{
 const r=await release();
 for(const next of [{status:'not_allowed'},await release(2)]){
  let n=0;const s=setup(null,r,{remote:async()=>n++?next:r});const result=await syncPack(s.deps);
  assert.ok(['not_allowed','refresh_required'].includes(result.status));assert.equal(s.writes(),0);
 }
});
test('account changes while downloading prevent commit and return',async()=>{
 const r=await release(),s=setup(null,r);s.deps.asset=async()=>{s.stop();return imageResponse(r)};
 await assert.rejects(syncPack(s.deps),AccessChanged);assert.equal(s.writes(),0);
});
test('aborted final cache write not returned to stale scope',async()=>{
 const r=await release(),s=setup(null,r);s.deps.store.write=async()=>s.stop();
 await assert.rejects(syncPack(s.deps),AccessChanged);
});
test('new version reuses identical images but validates fresh release before commit',async()=>{
 const old=await release(1),r=await release(2),s=setup(cache(old),r);const result=await syncPack(s.deps);
 assert.equal(result.status,'ready');assert.equal(result.cache.response.version,2);assert.equal(s.assets.length,0);assert.equal(s.calls.length,2);
});
test('reject rollback or same-version different payload',async()=>{
 const old=await release(2);
 for(const r of [await release(1),await release(2,payload([q(1,{assets:[asset.sha256]})]))]){
  const s=setup(cache(old),r);assert.equal((await syncPack(s.deps)).status,'invalid_pack');assert.equal(s.row(),null);
 }
});
test('filter by year, topic, verified and bookmark',async()=>{
 const p=await verifyAvailable(await release(),digest);
 assert.equal(filterQuestions(p,{...EMPTY_FILTERS,topic:'t1',year:2020,verifiedOnly:true},new Set()).length,1);
 assert.equal(filterQuestions(p,{...EMPTY_FILTERS,savedOnly:true},new Set(['mathematics-2'])).length,1);
});
test('rendering allows safe formatting only; malicious tags and attributes become text',()=>{
 const raw='<u>x</u> <img src=x onerror=alert(1)> &lt;script&gt; <sup>2</sup> x < y';
 const result=safeRichText(raw);assert.ok(result.includes('<u>x</u>'));assert.ok(result.includes('<sup>2</sup>'));
 assert.ok(result.includes('&lt;img'));assert.ok(result.includes('&lt;script&gt;'));assert.ok(result.includes('x &lt; y'));
});
test('document contains no remote dependencies; options and explanation are gated and script parses',()=>{
 const v=q(1,{stem:'$x^2$ \\(a+b\\) </script><script>alert(1)</script>',assets:[asset.sha256]});
 const before=questionHtml(v,[{...asset,base64:image}],undefined,undefined,'YWJj');
 const after=questionHtml(v,[{...asset,base64:image}],'b','b','YWJj');
 assert.ok(before.includes('img-src data:'));assert.ok(before.includes('connect-src \'none\''));
 assert.ok(before.includes('data:image/png;base64,'+image));assert.ok(!before.includes('Correct answer: A'));assert.ok(!before.includes('</script><script>alert'));
 assert.ok(after.includes('Correct answer: A'));assert.ok(after.includes('role="radio"'));assert.ok(after.includes('disabled'));
 const scripts=[...before.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);new Script(scripts[0][1]);assert.ok(scripts[0][1].includes("['\\\\(','\\\\)']"));
});
test('SQLite chunk rows isolated by project/account and atomic rollback',()=>{
 const src=readFileSync(new URL('../src/lib/math-pilot/platform.native.ts',import.meta.url),'utf8');
 const schema=src.match(/await db.execAsync\(`([\s\S]*?)`\);/)[1];
 const db=new DatabaseSync(':memory:');db.exec(schema);
 const insert=db.prepare('INSERT INTO math_pack VALUES(?,?,?,?)');
 insert.run('p','a',0,'part1');insert.run('p','a',1,'part2');insert.run('p','b',0,'private');
 db.exec('BEGIN');db.prepare('DELETE FROM math_pack WHERE project=? AND owner=?').run('p','a');insert.run('p','a',0,'new');db.exec('ROLLBACK');
 const rows=db.prepare('SELECT cache_json FROM math_pack WHERE project=? AND owner=? ORDER BY part').all('p','a');
 assert.equal(rows.map(r=>r.cache_json).join(''),'part1part2');assert.equal(db.prepare('SELECT cache_json FROM math_pack WHERE project=? AND owner=?').get('p','b').cache_json,'private');
});
