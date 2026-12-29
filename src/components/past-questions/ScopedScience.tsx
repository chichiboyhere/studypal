import { useCallback,useEffect,useRef,useState } from 'react';
import { ActivityIndicator,AppState,Text } from 'react-native';
import { useFocusEffect } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { COLORS } from '../../constants/theme';
import { captureLearningScope,type LearningScope } from '../../utils/storage';
import { AccountHeading,AccountPage,Button,Notice,Panel,styles } from '../account/AccountUI';
import ScienceStudy from './ScienceStudy';
import { SCIENCE_LABELS,type ScienceSubject } from '../../lib/science-pilot/subject';
import { OFFLINE_MS,AccessChanged,usableOffline,type Result } from '../../lib/math-pilot/contract';
import type { Attempt,Study } from '../../lib/science-pilot/platform-types';
import { synchronise,readStudy,recordAnswer,setBookmark } from '../../lib/science-pilot/service';

const messages:Record<Exclude<Result<ScienceSubject>['status'],'ready'>,string>={
 not_allowed:'Your account has not been enrolled for this private Science pilot, or access has been withdrawn.',
 not_released:'This subject pack has not been released yet.',
 refresh_required:'This release has been paused or changed. Connect again after the academic team publishes the new version.',
 connection_required:'An internet connection is needed to download or revalidate your question pack.',
 invalid_pack:'The release could not be validated. Connect and try again; an unverified or withdrawn pack will not be opened.',
 storage_error:'Could not access local question storage. Retry before practising.',
};
const emptyStudy:Study={savedIds:[],attempts:[]};

export default function ScopedScience({scope,subject}:{scope:LearningScope;subject:ScienceSubject}){
  const [result,setResult]=useState<Result<ScienceSubject>|null>(null);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
  const [study,setStudy]=useState<Study>(emptyStudy);
  const [storageWarning,setStorageWarning]=useState('');
  const [clock,setClock]=useState(Date.now());
  const [connected,setConnected]=useState<boolean|null>(null);
  const request=useRef<()=>void>(()=>{});
  const alive=useRef(false);
  const studyLoaded=useRef(false);
  // Account identity is checked immediately before and after asynchronous work.
  const current=()=>alive.current&&captureLearningScope()===scope;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useFocusEffect(useCallback(()=>{
    let focused=true,inFlight=false,queued=false;
    const controller=new AbortController();
    const isCurrent=()=>focused&&captureLearningScope()===scope;
    async function refresh(){
      if(!isCurrent())return;
      if(inFlight){queued=true;return;}
      inFlight=true;setBusy(true);setProgress(null);setClock(Date.now());
      try{
        const next=await synchronise(scope,subject,controller.signal,()=>{
          if(isCurrent())setResult({status:'invalid_pack'});
        },(done,total)=>{if(isCurrent())setProgress({done,total});});
        if(!isCurrent())return;
        if(next.status==='ready'&&!studyLoaded.current){
          try{const value=await readStudy(scope,subject);if(isCurrent()){setStudy(value);studyLoaded.current=true;}}
          catch{if(isCurrent()){setStorageWarning('Local practice history could not be loaded.');studyLoaded.current=true;}}
        }
        if(!isCurrent())return;
        setResult(next);setClock(Date.now());
      }catch(e){
        if(isCurrent()&&!(e instanceof AccessChanged))setResult({status:'storage_error'});
      }finally{
        inFlight=false;
        if(isCurrent()){
          setBusy(false);
          if(queued){queued=false;void refresh();}
        }
      }
    }
    request.current=()=>void refresh();
    // Check on tab entry and on return from the background. A reconnect
    // while studying also refreshes automatically; avoid initial duplicate.
    let wasConnected:boolean|null=null;
    const network=NetInfo.addEventListener(state=>{
      const online=state.isConnected===false||state.isInternetReachable===false?false:state.isConnected===true?true:null;
      if(isCurrent())setConnected(online);
      if(online===true&&wasConnected===false)void refresh();
      if(online!==null)wasConnected=online;
    });
    const app=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
    const expiryClock=setInterval(()=>{if(isCurrent())setClock(Date.now());},15000);
    const recheck=setInterval(()=>{if(isCurrent()&&wasConnected===true&&AppState.currentState==='active')void refresh();},300000);
    void refresh();
    return ()=>{
      focused=false;controller.abort();network();app.remove();clearInterval(expiryClock);clearInterval(recheck);
      request.current=()=>{};
    };
  },[scope,subject]));

  // Best-effort pilot offline validity. A cache cannot be renewed by time
  // spent offline. A clock rollback before checkedAt fails closed as well.
  const cache=result?.status==='ready'?result.cache:null;
  useEffect(()=>{
    if(!cache)return;
    const timeout=Math.max(0,cache.checkedAt+OFFLINE_MS-Date.now());
    const timer=setTimeout(()=>{setClock(Date.now());request.current();},timeout+20);
    return()=>clearTimeout(timer);
  },[cache?.checkedAt]);

  async function bookmark(id:string,saved:boolean){
    if(!current())return;
    try{
      await setBookmark(scope,subject,id,saved);if(!current())return;
      setStudy(s=>({...s,savedIds:saved?[...new Set([...s.savedIds,id])]:s.savedIds.filter(x=>x!==id)}));
      setStorageWarning('');
    }catch{if(current())setStorageWarning('Bookmark could not be saved. Please try again.');}
  }
  async function answer(a:Attempt){
    if(!current())return;
    try{
      await recordAnswer(scope,subject,a);if(!current())return;
      setStudy(s=>({...s,attempts:[a,...s.attempts.filter(x=>x.questionId!==a.questionId)]}));
      setStorageWarning('');
    }catch{if(current())setStorageWarning('Your answer was checked but local history could not be saved.');}
  }

  if(result?.status==='ready'&&usableOffline(result.cache,clock)){
    const r=result.cache.response;
    return <ScienceStudy key={r.version+':'+r.sha256} cache={result.cache} study={study} offline={result.offline||connected===false} busy={busy}
      sync={()=>request.current()} saveBookmark={bookmark} saveAnswer={answer} storageWarning={storageWarning}/>;
  }
  return <AccountPage>
    <AccountHeading title={SCIENCE_LABELS[subject]} subtitle="JAMB UTME · Past questions" icon="book-outline"/>
    <Panel>
      {busy||!result?<><ActivityIndicator color={COLORS.primary}/><Text style={styles.muted}>{progress&&progress.total>0?`Verifying diagrams ${progress.done} of ${progress.total}`:'Checking the published question pack…'}</Text></>:
        <Notice text={result.status==='ready'?messages.connection_required:messages[result.status]} error={result.status==='invalid_pack'||result.status==='storage_error'}/>}
      <Button title="Check and download" onPress={()=>request.current()} disabled={busy} />
    </Panel>
    <Text style={styles.muted}>This private pilot stores only validated releases, for your enrolled account on this device.</Text>
  </AccountPage>;
}
