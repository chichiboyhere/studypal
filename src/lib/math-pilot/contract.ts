// Shared image-pack protocol (Math 014, Science 017/020). Existing Math exports default to Mathematics.
export const SUBJECT = 'mathematics' as const;
export const IMAGE_PILOT_SUBJECTS = ['mathematics', 'physics', 'chemistry', 'biology', 'economics', 'commerce', 'government', 'englishlit', 'crk'] as const;
export type PilotSubject = typeof IMAGE_PILOT_SUBJECTS[number];
export const MAX_BYTES = 5_000_000;
export const OFFLINE_MS = 24 * 60 * 60 * 1000;
export const LETTERS = ['a','b','c','d'] as const;
export type Letter = typeof LETTERS[number];
export type Quality = 'verified' | 'provisional';
export type Branch = { id:string; label:string };
export type Topic = Branch & {branchId:string|null};
export type Subtopic = Branch & {topicId:string};
export type Classification = {branchId:string|null; topicId:string; subtopicId:string|null};
export type Question<S extends PilotSubject=typeof SUBJECT> = Classification & {
  id:string; revisionId:string; subjectId:S; quality:Quality;
  exam:{board:'JAMB';type:'UTME';year:number}; stem:string; instructions:string|null;
  options:Record<Letter,string>; answer:Letter; solution:string;
  relatedClassifications:Classification[]; questionNumber:number|string|null; assets:string[];
};
export type Pack<S extends PilotSubject=typeof SUBJECT> = {
  schemaVersion:2; subjectId:S; subjectName:string; examBoard:'JAMB'; examType:'UTME';
  taxonomyVersion:'2.0.0'; branches:Branch[]; topics:Topic[]; subtopics:Subtopic[]; questions:Question<S>[]; assetCatalog:Asset[];
};
export type Header<S extends PilotSubject=typeof SUBJECT> = {
  subjectId:S; version:number; sha256:string; bytes:number; questionCount:number;
  verified:number; provisional:number; diagramQuestions:number; assetCount:number; assetBytes:number;
};
export type Available<S extends PilotSubject=typeof SUBJECT> = Header<S> & {status:'available';payloadText:string};
export type Response<S extends PilotSubject=typeof SUBJECT> = Available<S> | (Header<S> & {status:'not_modified'}) |
  {status:'not_allowed'} | {status:'not_released'} | {status:'refresh_required'};
export type Asset = {sha256:string; mime:"image/png"|"image/jpeg"; bytes:number; width:number; height:number};
export type Cached<S extends PilotSubject=typeof SUBJECT> = {response:Available<S>; checkedAt:number; images:Record<string,string>};
export type ValidCache<S extends PilotSubject=typeof SUBJECT> = Cached<S> & {pack:Pack<S>};
export type Digest = (text:string)=>Promise<string>;

function requireValue(ok:unknown, message:string): asserts ok {
  if (!ok) throw new Error(message);
}
function object(v:unknown): Record<string,unknown> {
  requireValue(v!==null && typeof v==='object' && !Array.isArray(v),'Expected object');
  return v as Record<string,unknown>;
}
function str(v:unknown,max=200_000):string {
  requireValue(typeof v==='string' && v.trim().length>0 && v.length<=max && !v.includes('\u0000'),'Invalid text');
  return v;
}
function id(v:unknown):string { return str(v,300); }
function nullableId(v:unknown):string|null { return v===null?null:id(v); }
function integer(v:unknown,min:number,max:number):number {
  requireValue(typeof v==='number' && Number.isSafeInteger(v) && v>=min && v<=max,'Invalid integer');
  return v;
}
function array(v:unknown,max=20_000):unknown[] {
  requireValue(Array.isArray(v) && v.length<=max,'Invalid array'); return v;
}
function unique<T extends {id:string}>(rows:T[]):Map<string,T> {
  const map=new Map(rows.map(row=>[row.id,row]));
  requireValue(map.size===rows.length,'Duplicate identity'); return map;
}
export function utf8Bytes(text:string):number {
  let n=0;
  for (const c of text) {
    const cp=c.codePointAt(0)!;
    n+=cp<=0x7f?1:cp<=0x7ff?2:cp<=0xffff?3:4;
  }
  return n;
}
export function parseResponse(raw:unknown):Response { return parseResponseFor(SUBJECT,raw); }
export function parseResponseFor<S extends PilotSubject>(subject:S,raw:unknown):Response<S> {
  requireValue((IMAGE_PILOT_SUBJECTS as readonly string[]).includes(subject),'Invalid pilot subject');
  const r=object(raw);
  if (r.status==='not_allowed'||r.status==='not_released'||r.status==='refresh_required') return {status:r.status};
  requireValue(r.status==='available'||r.status==='not_modified','Unknown response status');
  requireValue(r.subjectId===subject,'Unexpected subject');
  const sha256=str(r.sha256,64);
  requireValue(/^[a-f0-9]{64}$/.test(sha256),'Invalid checksum');
  const h:Header<S>={subjectId:subject,version:integer(r.version,1,Number.MAX_SAFE_INTEGER),
    sha256,bytes:integer(r.bytes,1,MAX_BYTES),questionCount:integer(r.questionCount,1,10_000),
    verified:integer(r.verified,0,10_000),provisional:integer(r.provisional,0,10_000),diagramQuestions:integer(r.diagramQuestions,0,10_000),assetCount:integer(r.assetCount,0,1000),assetBytes:integer(r.assetBytes,0,25_000_000)};
  requireValue(h.questionCount===h.verified+h.provisional,'Quality counts do not reconcile');
  if (r.status==='not_modified') return {...h,status:'not_modified'};
  const payloadText=str(r.payloadText,MAX_BYTES);
  return {...h,status:'available',payloadText};
}
export function parsePack<S extends PilotSubject>(raw:unknown,h:Header<S>):Pack<S> {
  const p=object(raw);
  requireValue(p.schemaVersion===2 && p.taxonomyVersion==='2.0.0' && p.subjectId===h.subjectId &&
    p.examBoard==='JAMB' && p.examType==='UTME','Unsupported pack schema');
  const branches=array(p.branches).map(x=>{const v=object(x);return {id:id(v.id),label:str(v.label,300)}});
  const bm=unique(branches);
  const topics=array(p.topics).map(x=>{const v=object(x);const branchId=nullableId(v.branchId);
    requireValue(branchId===null||bm.has(branchId),'Unknown topic branch');
    return {id:id(v.id),label:str(v.label,300),branchId};});
  const tm=unique(topics);
  const subtopics=array(p.subtopics).map(x=>{const v=object(x);const topicId=id(v.topicId);
    requireValue(tm.has(topicId),'Unknown subtopic topic');
    return {id:id(v.id),label:str(v.label,300),topicId};});
  const sm=unique(subtopics);
  function cls(v:Record<string,unknown>):Classification {
    const branchId=nullableId(v.branchId),topicId=id(v.topicId),subtopicId=nullableId(v.subtopicId);
    const t=tm.get(topicId);
    requireValue(t && t.branchId===branchId,'Question classification mismatch');
    requireValue(subtopicId===null||sm.get(subtopicId)?.topicId===topicId,'Question subtopic mismatch');
    return {branchId,topicId,subtopicId};
  }
  const assetCatalog=array(p.assetCatalog,1000).map(x=>parseAsset(x));
  const am=new Map(assetCatalog.map(a=>[a.sha256,a]));
  requireValue(am.size===assetCatalog.length && am.size===h.assetCount,'Asset count mismatch');
  requireValue(assetCatalog.reduce((n,a)=>n+a.bytes,0)===h.assetBytes,'Asset bytes mismatch');
  const references=new Set<string>();
  const questions:Question<S>[]=array(p.questions,10_000).map((x):Question<S>=>{
    const q=object(x),exam=object(q.exam),o=object(q.options);
    requireValue(q.subjectId===h.subjectId && exam.board==='JAMB' && exam.type==='UTME','Question subject/exam mismatch');
    requireValue(q.quality==='verified'||q.quality==='provisional','Unknown quality');
    const assets=array(q.assets,8).map(x=>{const sha=hash(x);requireValue(am.has(sha),'Unknown asset');references.add(sha);return sha;});
    requireValue(new Set(assets).size===assets.length,'Duplicate question asset');
    requireValue(Object.keys(o).length===4 && LETTERS.every(k=>Object.prototype.hasOwnProperty.call(o,k)),'Invalid options');
    const options={a:str(o.a),b:str(o.b),c:str(o.c),d:str(o.d)};
    requireValue(new Set(Object.values(options)).size===4,'Duplicate options');
    requireValue(LETTERS.includes(q.answer as Letter),'Invalid answer');
    const revisionId=id(q.revisionId);
    requireValue(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(revisionId),'Invalid revision');
    const qn=q.questionNumber;
    requireValue(qn===null||(typeof qn==='number'&&Number.isFinite(qn))||(typeof qn==='string'&&qn.length<=80),'Invalid question number');
    requireValue(q.instructions===null||typeof q.instructions==='string'&&q.instructions.length<=200_000,'Invalid instructions');
    return {...cls(q),id:id(q.id),revisionId,subjectId:h.subjectId,quality:q.quality,
      exam:{board:'JAMB',type:'UTME',year:integer(exam.year,1900,2100)},
      stem:str(q.stem),instructions:q.instructions as string|null,options,answer:q.answer as Letter,solution:str(q.solution),
      relatedClassifications:array(q.relatedClassifications,100).map(v=>cls(object(v))),
      questionNumber:qn as number|string|null,assets};
  });
  unique(questions);
  requireValue(new Set(questions.map(q=>q.revisionId)).size===questions.length,'Duplicate revision');
  requireValue(questions.length===h.questionCount&&questions.filter(q=>q.quality==='verified').length===h.verified,'Question/quality mismatch');
  requireValue(references.size===am.size && questions.filter(q=>q.assets.length>0).length===h.diagramQuestions,'Diagram count mismatch');
  return {schemaVersion:2,subjectId:h.subjectId,subjectName:str(p.subjectName,300),examBoard:'JAMB',examType:'UTME',
    taxonomyVersion:'2.0.0',branches,topics,subtopics,questions,assetCatalog};
}
export async function verifyAvailable<S extends PilotSubject>(r:Available<S>,digest:Digest):Promise<Pack<S>> {
  requireValue(utf8Bytes(r.payloadText)===r.bytes,'Download byte count mismatch');
  requireValue(await digest(r.payloadText)===r.sha256,'Download checksum mismatch');
  return parsePack(JSON.parse(r.payloadText),r);
}
export type BinaryDigest = (bytes:Uint8Array<ArrayBuffer>)=>Promise<string>;
function hash(v:unknown):string {const s=str(v,64);requireValue(/^[a-f0-9]{64}$/.test(s),'Invalid hash');return s;}
function parseAsset(raw:unknown):Asset{
  const a=object(raw),mime=a.mime;
  requireValue(mime==='image/png'||mime==='image/jpeg','Invalid image MIME');
  const width=integer(a.width,1,5000),height=integer(a.height,1,5000);
  requireValue(width*height<=12_000_000,'Image pixel limit');
  return {sha256:hash(a.sha256),mime,width,height,bytes:integer(a.bytes,1,1_000_000)};
}
function sameAsset(a:Asset,b:Asset){return a.sha256===b.sha256&&a.mime===b.mime&&a.bytes===b.bytes&&a.width===b.width&&a.height===b.height;}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function decodeBase64(raw:unknown,expected:number):Uint8Array<ArrayBuffer>{
  requireValue(typeof raw==='string'&&raw.length===Math.ceil(expected/3)*4&&/^[A-Za-z0-9+/]*={0,2}$/.test(raw),'Bad base64');
  const output=new Uint8Array(expected);let n=0;
  for(let i=0;i<raw.length;i+=4){
    const a=alphabet.indexOf(raw[i]),b=alphabet.indexOf(raw[i+1]),c=raw[i+2]==='='?0:alphabet.indexOf(raw[i+2]),d=raw[i+3]==='='?0:alphabet.indexOf(raw[i+3]);
    requireValue(a>=0&&b>=0&&c>=0&&d>=0,'Bad base64 quartet');
    output[n++]=(a<<2)|(b>>4);
    if(raw[i+2]!=='=')output[n++]=(b<<4)|(c>>2);
    else requireValue(raw[i+3]==='='&&(b&15)===0,'Bad padding');
    if(raw[i+3]!=='=')output[n++]=(c<<6)|d;
    else if(raw[i+2]!=='=')requireValue((c&3)===0,'Bad padding');
  }
  requireValue(n===expected,'Image size mismatch');
  return output;
}
export async function verifyImage(base64:unknown,a:Asset,digest:BinaryDigest):Promise<string>{
  const bytes=decodeBase64(base64,a.bytes);
  requireValue(await digest(bytes)===a.sha256,'Image checksum mismatch');
  requireValue(a.mime==='image/png'?bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v):bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255,'Unexpected image signature');
  return base64 as string;
}
export async function verifyCache(raw:unknown,digest:Digest,binaryDigest:BinaryDigest):Promise<ValidCache>{
  return verifyCacheFor(SUBJECT,raw,digest,binaryDigest);
}
export async function verifyCacheFor<S extends PilotSubject>(subject:S,raw:unknown,digest:Digest,binaryDigest:BinaryDigest):Promise<ValidCache<S>>{
  const v=object(raw),response=parseResponseFor(subject,v.response);
  requireValue(response.status==='available','Incomplete cache');
  const checkedAt=integer(v.checkedAt,1,Number.MAX_SAFE_INTEGER),pack=await verifyAvailable(response,digest);
  const obj=object(v.images);
  requireValue(Object.keys(obj).length===pack.assetCatalog.length,'Missing/extra cached images');
  const images:Record<string,string>={};
  for(const a of pack.assetCatalog)images[a.sha256]=await verifyImage(obj[a.sha256],a,binaryDigest);
  return {response,checkedAt,pack,images};
}
export function usableOffline<S extends PilotSubject>(cache:ValidCache<S>|null,now:number):cache is ValidCache<S> {
  return cache!==null && now>=cache.checkedAt && now-cache.checkedAt<OFFLINE_MS;
}
export function sameHeader(a:Header<PilotSubject>,b:Header<PilotSubject>) {
  return a.subjectId===b.subjectId&&a.version===b.version&&a.sha256===b.sha256&&a.bytes===b.bytes&&
    a.questionCount===b.questionCount&&a.verified===b.verified&&a.provisional===b.provisional&&a.assetCount===b.assetCount&&a.assetBytes===b.assetBytes&&a.diagramQuestions===b.diagramQuestions;
}
export type Filters={year:number|null; branch:string|null; topic:string|null; subtopic:string|null; savedOnly:boolean; verifiedOnly:boolean};
export const EMPTY_FILTERS:Filters={year:null,branch:null,topic:null,subtopic:null,savedOnly:false,verifiedOnly:false};
export function filterQuestions<S extends PilotSubject>(pack:Pack<S>,f:Filters,saved:ReadonlySet<string>):Question<S>[] {
  return pack.questions.filter(q=>
    (f.year===null||q.exam.year===f.year) && (!f.savedOnly||saved.has(q.id)) &&
    (!f.verifiedOnly||q.quality==='verified') &&
    [q,...q.relatedClassifications].some(c=>(!f.branch||c.branchId===f.branch)&&(!f.topic||c.topicId===f.topic)&&(!f.subtopic||c.subtopicId===f.subtopic)));
}
export function shuffle<T>(rows:readonly T[],random=Math.random):T[] {
  const a=[...rows];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}

export type Result<S extends PilotSubject=typeof SUBJECT> =
  {status:'ready';cache:ValidCache<S>;offline:boolean;updated:boolean} |
  {status:'not_allowed'|'not_released'|'refresh_required'|'connection_required'|'invalid_pack'|'storage_error'};

export type Store<S extends PilotSubject=typeof SUBJECT>={read:()=>Promise<unknown|null>;write:(row:Cached<S>)=>Promise<void>;remove:()=>Promise<void>};
export class TemporaryConnectionError extends Error {}
export class AccessChanged extends Error {}
type Denial='not_allowed'|'not_released'|'refresh_required'|'invalid_pack';
export type SyncDeps<S extends PilotSubject=typeof SUBJECT>={store:Store<S>;remote:(version:number|null,sha:string|null)=>Promise<unknown>;asset:(version:number,packSha:string,assetSha:string)=>Promise<unknown>;digest:Digest;binaryDigest:BinaryDigest;active:()=>boolean;now:()=>number;onBlock?:()=>void;onProgress?:(done:number,total:number)=>void};
export async function syncPack(d:SyncDeps):Promise<Result>{return syncPackFor(SUBJECT,d);}
export async function syncPackFor<S extends PilotSubject>(subject:S,d:SyncDeps<S>):Promise<Result<S>>{
  const active=()=>{if(!d.active())throw new AccessChanged('Account changed or screen closed');};
  active();
  let previous:ValidCache<S>|null=null;
  try{
    const raw=await d.store.read();active();
    if(raw!==null){try{previous=await verifyCacheFor(subject,raw,d.digest,d.binaryDigest);active();}
      catch(e){if(e instanceof AccessChanged)throw e;active();d.onBlock?.();await d.store.remove();active();}}
  }catch(e){if(e instanceof AccessChanged)throw e;return {status:'storage_error'};}
  async function invalidate(status:Denial):Promise<Result<S>>{
    active();d.onBlock?.();
    try{await d.store.remove();active();}catch(e){if(e instanceof AccessChanged)throw e;return {status:'storage_error'};}
    return {status};
  }
  // Only an unreachable server before learning of a new release permits old offline access.
  let raw:unknown;
  try{raw=await d.remote(previous?.response.version??null,previous?.response.sha256??null);active();}
  catch(e){active();if(e instanceof TemporaryConnectionError)return usableOffline(previous,d.now())?{status:'ready',cache:previous,offline:true,updated:false}:{status:'connection_required'};return invalidate('invalid_pack');}
  try{
    const r=parseResponseFor(subject,raw);
    if(r.status==='not_allowed'||r.status==='not_released'||r.status==='refresh_required')return invalidate(r.status);
    if(r.status==='not_modified'){
      if(!previous||!sameHeader(r,previous.response))return invalidate('invalid_pack');
      const checkedAt=d.now(),cache={...previous,checkedAt};active();
      try{await d.store.write({response:cache.response,images:cache.images,checkedAt});active();}
      catch(e){if(e instanceof AccessChanged)throw e;return {status:'storage_error'};}
      return {status:'ready',cache,offline:false,updated:false};
    }
    if(previous&&(r.version<previous.response.version||(r.version===previous.response.version&&!sameHeader(r,previous.response))))return invalidate('invalid_pack');
    // Server says a new revision is current: stop old UI immediately. A partial
    // download must not reopen stale content even on a subsequent offline launch.
    d.onBlock?.();await d.store.remove();active();
    const pack=await verifyAvailable(r,d.digest);active();
    const images:Record<string,string>={};let done=0;d.onProgress?.(0,pack.assetCatalog.length);
    for(const a of pack.assetCatalog){
      active();
      // Reuse only already validated bytes of exactly the same asset metadata.
      const old=previous?.pack.assetCatalog.find(x=>sameAsset(a,x));
      if(old&&previous)images[a.sha256]=previous.images[a.sha256];
      else{
        const rawAsset=object(await d.asset(r.version,r.sha256,a.sha256));active();
        if(rawAsset.status==='not_allowed'||rawAsset.status==='not_released'||rawAsset.status==='refresh_required')return invalidate(rawAsset.status);
        requireValue(rawAsset.status==='available'&&rawAsset.version===r.version&&rawAsset.packSha256===r.sha256&&sameAsset(parseAsset(rawAsset),a),'Asset release mismatch');
        images[a.sha256]=await verifyImage(rawAsset.base64,a,d.binaryDigest);active();
      }
      d.onProgress?.(++done,pack.assetCatalog.length);
    }
    // Catch a withdrawal or a concurrent release before any cache is committed.
    const final=parseResponseFor(subject,await d.remote(r.version,r.sha256));active();
    if(final.status==='not_allowed'||final.status==='not_released'||final.status==='refresh_required')return invalidate(final.status);
    if(final.status!=='not_modified'||!sameHeader(final,r))return invalidate('refresh_required');
    const checkedAt=d.now(),cache={response:r,checkedAt,pack,images};active();
    try{await d.store.write({response:r,checkedAt,images});active();}
    catch(e){if(e instanceof AccessChanged)throw e;return {status:'storage_error'};}
    return {status:'ready',cache,offline:false,updated:true};
  }catch(e){if(e instanceof AccessChanged)throw e;active();if(e instanceof TemporaryConnectionError)return {status:'connection_required'};return invalidate('invalid_pack');}
}
