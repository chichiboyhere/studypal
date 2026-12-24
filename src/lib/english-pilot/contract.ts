// Exact protocol of database/007_english_pack_pilot.sql. Text-only pilot.
export const SUBJECT = 'english' as const;
export const MAX_BYTES = 5_000_000;
export const OFFLINE_MS = 24 * 60 * 60 * 1000;
export const LETTERS = ['a','b','c','d'] as const;
export type Letter = typeof LETTERS[number];
export type Quality = 'verified' | 'provisional';
export type Branch = { id:string; label:string };
export type Topic = Branch & {branchId:string|null};
export type Subtopic = Branch & {topicId:string};
export type Classification = {branchId:string|null; topicId:string; subtopicId:string|null};
export type Question = Classification & {
  id:string; revisionId:string; subjectId:'english'; quality:Quality;
  exam:{board:'JAMB';type:'UTME';year:number}; stem:string; instructions:string|null;
  options:Record<Letter,string>; answer:Letter; solution:string;
  relatedClassifications:Classification[]; questionNumber:number|string|null; assets:never[];
};
export type Pack = {
  schemaVersion:1; subjectId:'english'; subjectName:string; examBoard:'JAMB'; examType:'UTME';
  taxonomyVersion:'2.0.0'; branches:Branch[]; topics:Topic[]; subtopics:Subtopic[]; questions:Question[];
};
export type Header = {
  subjectId:'english'; version:number; sha256:string; bytes:number; questionCount:number;
  verified:number; provisional:number;
};
export type Available = Header & {status:'available';payloadText:string};
export type Response = Available | (Header & {status:'not_modified'}) |
  {status:'not_allowed'} | {status:'not_released'} | {status:'refresh_required'};
export type Cached = {response:Available; checkedAt:number};
export type ValidCache = Cached & {pack:Pack};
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
export function parseResponse(raw:unknown):Response {
  const r=object(raw);
  if (r.status==='not_allowed'||r.status==='not_released'||r.status==='refresh_required') return {status:r.status};
  requireValue(r.status==='available'||r.status==='not_modified','Unknown response status');
  requireValue(r.subjectId===SUBJECT,'Unexpected subject');
  const sha256=str(r.sha256,64);
  requireValue(/^[a-f0-9]{64}$/.test(sha256),'Invalid checksum');
  const h:Header={subjectId:SUBJECT,version:integer(r.version,1,Number.MAX_SAFE_INTEGER),
    sha256,bytes:integer(r.bytes,1,MAX_BYTES),questionCount:integer(r.questionCount,1,10_000),
    verified:integer(r.verified,0,10_000),provisional:integer(r.provisional,0,10_000)};
  requireValue(h.questionCount===h.verified+h.provisional,'Quality counts do not reconcile');
  if (r.status==='not_modified') return {...h,status:'not_modified'};
  const payloadText=str(r.payloadText,MAX_BYTES);
  return {...h,status:'available',payloadText};
}
export function parsePack(raw:unknown,h:Header):Pack {
  const p=object(raw);
  requireValue(p.schemaVersion===1 && p.taxonomyVersion==='2.0.0' && p.subjectId===SUBJECT &&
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
  const questions:Question[]=array(p.questions,10_000).map((x):Question=>{
    const q=object(x),exam=object(q.exam),o=object(q.options);
    requireValue(q.subjectId===SUBJECT && exam.board==='JAMB' && exam.type==='UTME','Question subject/exam mismatch');
    requireValue(q.quality==='verified'||q.quality==='provisional','Unknown quality');
    requireValue(array(q.assets,0).length===0,'Images not supported in this pilot');
    requireValue(Object.keys(o).length===4 && LETTERS.every(k=>Object.prototype.hasOwnProperty.call(o,k)),'Invalid options');
    const options={a:str(o.a),b:str(o.b),c:str(o.c),d:str(o.d)};
    requireValue(new Set(Object.values(options)).size===4,'Duplicate options');
    requireValue(LETTERS.includes(q.answer as Letter),'Invalid answer');
    const revisionId=id(q.revisionId);
    requireValue(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(revisionId),'Invalid revision');
    const qn=q.questionNumber;
    requireValue(qn===null||(typeof qn==='number'&&Number.isFinite(qn))||(typeof qn==='string'&&qn.length<=80),'Invalid question number');
    requireValue(q.instructions===null||typeof q.instructions==='string'&&q.instructions.length<=200_000,'Invalid instructions');
    return {...cls(q),id:id(q.id),revisionId,subjectId:SUBJECT,quality:q.quality,
      exam:{board:'JAMB',type:'UTME',year:integer(exam.year,1900,2100)},
      stem:str(q.stem),instructions:q.instructions as string|null,options,answer:q.answer as Letter,solution:str(q.solution),
      relatedClassifications:array(q.relatedClassifications,100).map(v=>cls(object(v))),
      questionNumber:qn as number|string|null,assets:[]};
  });
  unique(questions);
  requireValue(new Set(questions.map(q=>q.revisionId)).size===questions.length,'Duplicate revision');
  requireValue(questions.length===h.questionCount&&questions.filter(q=>q.quality==='verified').length===h.verified,'Question/quality mismatch');
  return {schemaVersion:1,subjectId:SUBJECT,subjectName:str(p.subjectName,300),examBoard:'JAMB',examType:'UTME',
    taxonomyVersion:'2.0.0',branches,topics,subtopics,questions};
}
export async function verifyAvailable(r:Available,digest:Digest):Promise<Pack> {
  requireValue(utf8Bytes(r.payloadText)===r.bytes,'Download byte count mismatch');
  requireValue(await digest(r.payloadText)===r.sha256,'Download checksum mismatch');
  return parsePack(JSON.parse(r.payloadText),r);
}
export async function verifyCache(raw:unknown,digest:Digest):Promise<ValidCache> {
  const v=object(raw),response=parseResponse(v.response);
  requireValue(response.status==='available','Incomplete cache');
  const checkedAt=integer(v.checkedAt,1,Number.MAX_SAFE_INTEGER);
  return {response,checkedAt,pack:await verifyAvailable(response,digest)};
}
export function usableOffline(cache:ValidCache|null,now:number):cache is ValidCache {
  return cache!==null && now>=cache.checkedAt && now-cache.checkedAt<OFFLINE_MS;
}
export function sameHeader(a:Header,b:Header) {
  return a.subjectId===b.subjectId&&a.version===b.version&&a.sha256===b.sha256&&a.bytes===b.bytes&&
    a.questionCount===b.questionCount&&a.verified===b.verified&&a.provisional===b.provisional;
}
export type Filters={year:number|null; branch:string|null; topic:string|null; subtopic:string|null; savedOnly:boolean; verifiedOnly:boolean};
export const EMPTY_FILTERS:Filters={year:null,branch:null,topic:null,subtopic:null,savedOnly:false,verifiedOnly:false};
export function filterQuestions(pack:Pack,f:Filters,saved:ReadonlySet<string>):Question[] {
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

export type Result =
  {status:'ready';cache:ValidCache;offline:boolean;updated:boolean} |
  {status:'not_allowed'|'not_released'|'refresh_required'|'connection_required'|'invalid_pack'|'storage_error'};
export type Store = {
  read:()=>Promise<unknown|null>;
  write:(row:Cached)=>Promise<void>;
  remove:()=>Promise<void>;
};
export type Remote = (version:number|null,sha:string|null)=>Promise<unknown>;
export class TemporaryConnectionError extends Error {}
export class AccessChanged extends Error {}
export type SyncDeps = {store:Store;remote:Remote;digest:Digest;active:()=>boolean;now:()=>number;onBlock?:()=>void};

export async function syncPack(d:SyncDeps):Promise<Result> {
  const active=()=>{if(!d.active())throw new AccessChanged('Account changed');};
  active();
  let previous:ValidCache|null=null;
  try {
    const raw=await d.store.read();active();
    if(raw!==null) {
      try { previous=await verifyCache(raw,d.digest);active(); }
      catch(e) { if(e instanceof AccessChanged)throw e; active(); await d.store.remove();active(); }
    }
  } catch(e) { if(e instanceof AccessChanged)throw e; return {status:'storage_error'}; }

  async function invalidate(status:'not_allowed'|'not_released'|'refresh_required'|'invalid_pack'):Promise<Result> {
    active(); d.onBlock?.();
    try { await d.store.remove();active(); }
    catch(e) { if(e instanceof AccessChanged)throw e; return {status:'storage_error'}; }
    return {status};
  }

  let raw:unknown;
  try {
    raw=await d.remote(previous?.response.version??null,previous?.response.sha256??null);active();
  } catch(e) {
    active();
    if(e instanceof TemporaryConnectionError) {
      return usableOffline(previous,d.now())?{status:'ready',cache:previous,offline:true,updated:false}:{status:'connection_required'};
    }
    // Explicit authorization/config/server failures cannot extend local access.
    return invalidate('invalid_pack');
  }

  try {
    const r=parseResponse(raw);
    if(r.status==='not_allowed'||r.status==='not_released'||r.status==='refresh_required') return invalidate(r.status);
    if(r.status==='not_modified') {
      if(!previous||!sameHeader(r,previous.response)) return invalidate('invalid_pack');
      const checkedAt=d.now();
      active();
      try { await d.store.write({response:previous.response,checkedAt});active(); }
      catch(e){if(e instanceof AccessChanged)throw e;return {status:'storage_error'};}
      return {status:'ready',cache:{...previous,checkedAt},offline:false,updated:false};
    }
    if(previous && (r.version<previous.response.version ||
      (r.version===previous.response.version && !sameHeader(r,previous.response)))) {
      return invalidate('invalid_pack');
    }
    const pack=await verifyAvailable(r,d.digest);active();
    const checkedAt=d.now();
    try { await d.store.write({response:r,checkedAt});active(); }
    catch(e){if(e instanceof AccessChanged)throw e;return {status:'storage_error'};}
    return {status:'ready',cache:{response:r,checkedAt,pack},offline:false,
      updated:!previous||!sameHeader(r,previous.response)};
  } catch(e) {
    if(e instanceof AccessChanged)throw e;
    return invalidate('invalid_pack');
  }
}
