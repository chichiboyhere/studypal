import * as Crypto from 'expo-crypto';
import { captureLearningScope, type LearningScope } from '../../utils/storage';
import { supabase } from '../supabase';
import { database } from './platform';
import type { Owner, Attempt } from './platform-types';
import { syncPackFor, AccessChanged, TemporaryConnectionError, type Result } from '../math-pilot/contract';
import { isScienceSubject,isAdditionalSubject,type ScienceSubject } from './subject';

// Namespace by Supabase origin AND Auth UUID, not by academic profile/email.
function owner(scope:LearningScope,subject:ScienceSubject):Owner {
  if(!isScienceSubject(subject))throw new Error('Unsupported science subject');
  if(captureLearningScope()!==scope||!scope.accountId)throw new AccessChanged('Account changed');
  const url=process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  if(!url||!supabase)throw new Error('Authentication is not configured');
  return {project:new URL(url).origin,accountId:scope.accountId,subjectId:subject};
}
const active=(scope:LearningScope)=>Boolean(scope.accountId)&&captureLearningScope()===scope;
function assertActive(scope:LearningScope){if(!active(scope))throw new AccessChanged('Account changed');}
const digest=(text:string)=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,text);
const binaryDigest=async(bytes:Uint8Array<ArrayBuffer>)=>Array.from(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,bytes)),b=>b.toString(16).padStart(2,"0")).join("");

// Serialize all syncs even across a rapid logout/login. No stale operation
// can update the newly active account's row or return data to its UI.
let queue:Promise<unknown>=Promise.resolve();
export function synchronise(scope:LearningScope,subject:ScienceSubject,signal:AbortSignal,onBlock:()=>void,onProgress?:(done:number,total:number)=>void):Promise<Result<ScienceSubject>> {
  const work=queue.then(async()=>{
    if(signal.aborted)throw new AccessChanged('Screen closed');
    const o=owner(scope,subject),db=await database(subject);
    const inScope=()=>active(scope)&&!signal.aborted;
    const rpc=async(name:string,args:Record<string,unknown>)=>{
      if(!inScope())throw new AccessChanged('Account changed or screen closed');
      if(!supabase)throw new Error('Authentication unavailable');
      const timerController=new AbortController();
      const abort=()=>timerController.abort();
      signal.addEventListener('abort',abort);
      const timer=setTimeout(abort,15000);
      try {
        const {data,error,status}=await supabase.rpc(name,args).abortSignal(timerController.signal);
        if(!inScope())throw new AccessChanged('Account changed or screen closed');
        if(error) {
          if(status===401||status===403)return {status:'not_allowed'};
          if(status===0||status===408||status===429||status===502||status===503||status===504)
            throw new TemporaryConnectionError('Cannot reach server');
          throw new Error('Download rejected');
        }
        return data;
      } catch(e) {
        if(!inScope())throw new AccessChanged('Account changed or screen closed');
        if(e instanceof TemporaryConnectionError)throw e;
        // Modern Supabase normally returns status=0 for fetch failure.
        // A thrown network TypeError or explicit timeout is also transient.
        if(timerController.signal.aborted||e instanceof TypeError)throw new TemporaryConnectionError('Connection interrupted');
        throw e;
      } finally { clearTimeout(timer);signal.removeEventListener('abort',abort); }
    };
    const additional=isAdditionalSubject(subject);
    return syncPackFor(subject,{store:{read:()=>db.read(o),write:c=>db.write(o,c),remove:()=>db.remove(o)},
      remote:(version,sha)=>additional
        ?rpc("prepnaija_additional_pilot_pack",{p_subject_id:subject,p_known_version:version,p_known_sha256:sha})
        :rpc("prepnaija_science_pilot_pack",{p_subject_id:subject,p_known_version:version,p_known_sha256:sha}),
      asset:(version,sha,assetSha)=>additional
        ?rpc("prepnaija_additional_pilot_asset",{p_subject_id:subject,p_version:version,p_pack_sha256:sha,p_asset_sha256:assetSha})
        :rpc("prepnaija_science_pilot_asset",{p_subject_id:subject,p_version:version,p_pack_sha256:sha,p_asset_sha256:assetSha}),
      digest,binaryDigest,active:inScope,now:Date.now,onBlock,onProgress});
  });
  queue=work.catch(()=>undefined);
  return work;
}
export async function readStudy(scope:LearningScope,subject:ScienceSubject){
  const o=owner(scope,subject),db=await database(subject);assertActive(scope);
  const s=await db.study(o);assertActive(scope);return s;
}
export async function setBookmark(scope:LearningScope,subject:ScienceSubject,questionId:string,saved:boolean){
  const o=owner(scope,subject),db=await database(subject);assertActive(scope);
  await db.bookmark(o,questionId,saved);assertActive(scope);
}
export async function recordAnswer(scope:LearningScope,subject:ScienceSubject,a:Attempt){
  const o=owner(scope,subject),db=await database(subject);assertActive(scope);
  await db.answer(o,a);assertActive(scope);
}
