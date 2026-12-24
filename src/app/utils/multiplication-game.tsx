import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, AppState } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { useAuth } from '../../providers/AuthProvider';
import { drillMetrics } from '../../lib/drill-model';
import { captureLearningScope, saveMultiplicationRecord, getMultiplicationRecords,
  type LearningScope, type MultiplicationRecord } from '../../utils/storage';

type GamePhase = 'setup' | 'playing' | 'summary';
interface Question { a: number; b: number; answer: number }
interface AttemptLog { question: string; userAnswer: string; correctAnswer: number; isCorrect: boolean }
interface Run {
  scope: LearningScope; startedAt: number; deadline: number; finalized: boolean;
  tableLimit: number; timeLimit: number; currentQ: Question; score: number;
  attempted: number; streak: number; bestStreak: number; history: AttemptLog[];
}
const TABLE_LIMITS = [2,3,4,5,6,7,8,9,10,11,12,15,20];
const TIME_OPTIONS = [30,60,90,120];

function generateQuestion(maxTable: number, prev?: Question): Question {
  let a = Math.floor(Math.random() * maxTable) + 1;
  const b = Math.floor(Math.random() * 12) + 1;
  if (prev && a === prev.a && b === prev.b && maxTable > 1) a = (a % maxTable) + 1;
  return { a, b, answer: a*b };
}
function getSpeedVerdict(score: number, seconds: number) {
  const sec = score ? Math.max(0.01,seconds)/score : Infinity;
  if (!score) return { badge:'Warm-Up Needed', color:COLORS.danger, detail:'No correct answers recorded. Try a lower table limit to build rhythm.' };
  if (sec <= 2.5) return { badge:'Lightning Fast ⚡',color:COLORS.success,detail:'Excellent multiplication recall. Keep practising with different tables.' };
  if (sec <= 4.5) return { badge:'Strong Recall 🎯',color:COLORS.primary,detail:'Strong, reliable recall for timed practice.' };
  if (sec <= 7) return { badge:'Steady Pace 👍',color:'#D97706',detail:'Keep building speed while maintaining accuracy.' };
  return { badge:'Keep Practicing 💪',color:COLORS.danger,detail:'Practise daily to sharpen instant number recall.' };
}

// A change of account (including sign-out and re-login) remounts this game.
// The saved result belongs to the scope captured when Start was pressed.
export default function MultiplicationGame() {
  const { learningScope, loading } = useAuth();
  if (loading) return <View style={styles.container}><ActivityIndicator color={COLORS.primary}/></View>;
  return <ScopedGame key={learningScope.generation} scope={learningScope}/>;
}

function ScopedGame({ scope }: { scope: LearningScope }) {
  const [phase,setPhase] = useState<GamePhase>('setup');
  const [tableLimit,setTableLimit] = useState(6);
  const [timeLimit,setTimeLimit] = useState(60);
  const [timeLeft,setTimeLeft] = useState(60);
  const [currentQ,setCurrentQ] = useState<Question>({a:2,b:3,answer:6});
  const [score,setScore] = useState(0);
  const [attempted,setAttempted] = useState(0);
  const [streak,setStreak] = useState(0);
  const [bestStreak,setBestStreak] = useState(0);
  const [history,setHistory] = useState<AttemptLog[]>([]);
  const [userInput,setUserInput] = useState('');
  const [feedback,setFeedback] = useState<'correct'|'wrong'|null>(null);
  const [savedRecords,setSavedRecords] = useState<MultiplicationRecord[]>([]);
  const [historyReady,setHistoryReady] = useState(false);
  const [historyError,setHistoryError] = useState(false);
  const [saveState,setSaveState] = useState<'idle'|'saving'|'saved'|'failed'>('idle');
  const [elapsed,setElapsed] = useState(60);
  const [completed,setCompleted] = useState(true);
  const runRef = useRef<Run|null>(null);
  const inputValue = useRef('');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout>|null>(null);
  const mounted = useRef(false);
  const scopeIsActive = () => mounted.current && captureLearningScope() === scope;
  useEffect(() => {
    mounted.current = true;
    let active = true;
    getMultiplicationRecords(scope).then(rows => {
      if (active && captureLearningScope() === scope) setSavedRecords(rows);
    }).catch(() => { if (active) setHistoryError(true); })
      .finally(() => { if (active) setHistoryReady(true); });
    return () => {
      mounted.current = false; active = false;
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
      runRef.current = null;
    };
  },[scope]);

  function startGame() {
    if (!scopeIsActive() || saveState === 'saving' || !historyReady) return;
    if (runRef.current && !runRef.current.finalized) return;
    if (!TABLE_LIMITS.includes(tableLimit) || !TIME_OPTIONS.includes(timeLimit)) {
      Alert.alert('Invalid Settings','Please select a valid table and time limit.'); return;
    }
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    const first = generateQuestion(tableLimit);
    const now = Date.now();
    runRef.current = { scope, startedAt:now,deadline:now+timeLimit*1000,finalized:false,
      tableLimit,timeLimit,currentQ:first,score:0,attempted:0,streak:0,bestStreak:0,history:[] };
    inputValue.current = '';
    setCurrentQ(first); setTimeLeft(timeLimit); setScore(0); setAttempted(0); setStreak(0);
    setBestStreak(0); setHistory([]); setUserInput(''); setFeedback(null); setSaveState('idle');
    setPhase('playing');
  }

  function finish() {
    const run = runRef.current;
    if (!run || run.finalized || !scopeIsActive() || run.scope !== scope) return;
    // Synchronous guard: timeout, AppState and End Early cannot save twice.
    run.finalized = true;
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    const finishedAt = Date.now();
    const full = finishedAt >= run.deadline;
    const seconds = full ? run.timeLimit : Math.min(run.timeLimit, Math.max(0.01,(finishedAt-run.startedAt)/1000));
    setElapsed(seconds); setCompleted(full); setTimeLeft(full ? 0 : Math.ceil((run.deadline-finishedAt)/1000));
    setPhase('summary'); setSaveState('saving');
    const metrics = drillMetrics(run.score,run.attempted,seconds);
    saveMultiplicationRecord({
      tableLimit:run.tableLimit,timeLimit:run.timeLimit,score:run.score,attempted:run.attempted,
      bestStreak:run.bestStreak,...metrics, verdict:getSpeedVerdict(run.score,seconds).badge,
      elapsedSeconds:seconds,completed:full,isGlobalEligible:false,
    },run.scope).then(saved => {
      if (!scopeIsActive()) return;
      setSavedRecords(old => [saved,...old].slice(0,100)); setSaveState('saved');
    }).catch(() => { if (scopeIsActive()) setSaveState('failed'); });
  }

  useEffect(() => {
    if (phase !== 'playing') return;
    const tick = () => {
      const run = runRef.current;
      if (!run || run.finalized || !scopeIsActive()) return;
      const remaining = Math.max(0,Math.ceil((run.deadline-Date.now())/1000));
      setTimeLeft(remaining);
      if (remaining <= 0) finish();
    };
    const timer = setInterval(tick, 200);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') tick(); });
    tick();
    return () => { clearInterval(timer); subscription.remove(); };
    // The run ref is the authoritative timer and score, not render-time values.
  },[phase,scope]);

  function changeInput(value: string) {
    const clean = value.replace(/[^0-9]/g,'');
    inputValue.current = clean; setUserInput(clean);
  }
  function answer(skip = false) {
    const run = runRef.current;
    if (!run || run.finalized || !scopeIsActive()) return;
    if (Date.now() >= run.deadline) { finish(); return; }
    const value = inputValue.current.trim();
    if (!skip && !/^\d+$/.test(value)) return;
    inputValue.current = ''; setUserInput('');
    const correct = !skip && Number(value) === run.currentQ.answer;
    run.attempted++;
    run.history.unshift({question:run.currentQ.a+' × '+run.currentQ.b,userAnswer:skip?'Skipped':value,
      correctAnswer:run.currentQ.answer,isCorrect:correct});
    if (correct) { run.score++; run.streak++; run.bestStreak=Math.max(run.bestStreak,run.streak); }
    else run.streak=0;
    setAttempted(run.attempted); setScore(run.score); setStreak(run.streak); setBestStreak(run.bestStreak);
    setHistory([...run.history]);
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(skip ? null : correct ? 'correct':'wrong');
    feedbackTimer.current = setTimeout(() => { if (scopeIsActive()) setFeedback(null); },350);
    run.currentQ = generateQuestion(run.tableLimit,run.currentQ);
    setCurrentQ(run.currentQ); inputRef.current?.focus();
  }

  if (phase === 'setup') return (
    <ScrollView style={styles.container} contentContainerStyle={{paddingBottom:32}}>
      <View style={styles.card}>
        <View style={styles.heroHeader}><Ionicons name="flash" size={28} color={COLORS.primary}/><Text style={styles.heroTitle}>Mental Speed Drill</Text></View>
        <Text style={styles.instruction}>Choose your highest multiplication table (1 up to your limit × 1 to 12) and your countdown timer.</Text>
        <Text style={styles.sectionLabel}>Table Limit: 1 to {tableLimit} (× 1..12)</Text>
        <View style={styles.chipGrid}>{TABLE_LIMITS.map(num => <TouchableOpacity key={num} style={[styles.chip,tableLimit===num&&styles.chipSelected]} onPress={()=>setTableLimit(num)} accessibilityState={{selected:tableLimit===num}}>
          <Text style={[styles.chipText,tableLimit===num&&styles.chipTextSelected]}>{num}</Text></TouchableOpacity>)}</View>
        <Text style={[styles.sectionLabel,{marginTop:18}]}>Time Limit: {timeLimit} Seconds</Text>
        <View style={styles.timeGrid}>{TIME_OPTIONS.map(sec => <TouchableOpacity key={sec} style={[styles.timeChip,timeLimit===sec&&styles.chipSelected]} onPress={()=>setTimeLimit(sec)} accessibilityState={{selected:timeLimit===sec}}>
          <Text style={[styles.chipText,timeLimit===sec&&styles.chipTextSelected]}>{sec}s</Text></TouchableOpacity>)}</View>
        <Text style={[styles.instruction,{marginTop:16,marginBottom:0}]}>{scope.accountId?'Your account practice history · this device':'Guest practice history · this device'}</Text>
        {historyError ? <Text style={styles.warning}>Could not load saved scores. You can practise, but storage may be unavailable.</Text> : null}
        {savedRecords.length>0 && <View style={styles.pbBanner}><Ionicons name="trophy-outline" size={18} color="#B45309"/><Text style={styles.pbText}>Recent drills: {savedRecords.length} • Best Score: {Math.max(...savedRecords.map(r=>r.score))} pts</Text></View>}
        <TouchableOpacity style={[styles.startBtn,!historyReady&&{opacity:0.5}]} disabled={!historyReady} onPress={startGame}><Ionicons name="play" size={20} color="#fff"/><Text style={styles.startBtnText}>{historyReady?'Start Quiz':'Loading history…'}</Text></TouchableOpacity>
      </View>
    </ScrollView>
  );
  if (phase === 'playing') return (
    <View style={styles.container}>
      <View style={styles.hudRow}>
        <View style={styles.hudBadge}><Ionicons name="time-outline" size={18} color={timeLeft<=10?COLORS.danger:COLORS.primary}/><Text style={[styles.hudText,timeLeft<=10&&{color:COLORS.danger}]}>{timeLeft}s</Text></View>
        <View style={styles.hudBadge}><Ionicons name="checkmark-circle-outline" size={18} color={COLORS.success}/><Text style={[styles.hudText,{color:COLORS.success}]}>Score: {score}</Text></View>
        <View style={styles.hudBadge}><Ionicons name="flame-outline" size={18} color="#D97706"/><Text style={[styles.hudText,{color:'#D97706'}]}>{streak}</Text></View>
      </View>
      <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${timeLeft/timeLimit*100}%`,backgroundColor:timeLeft<=10?COLORS.danger:COLORS.primary}]}/></View>
      <View style={[styles.flashCard,feedback==='correct'&&styles.flashCorrect,feedback==='wrong'&&styles.flashWrong]}>
        <Text style={styles.flashHint}>Solve quickly</Text><Text style={styles.questionText}>{currentQ.a} × {currentQ.b}</Text>
        <TextInput ref={inputRef} style={styles.answerInput} keyboardType="number-pad" placeholder="?" placeholderTextColor={COLORS.muted} value={userInput} onChangeText={changeInput} onSubmitEditing={()=>answer()} submitBehavior="submit" autoFocus accessibilityLabel="Multiplication answer"/>
        <View style={styles.playBtnRow}><TouchableOpacity style={styles.skipBtn} onPress={()=>answer(true)}><Text style={styles.skipBtnText}>Skip</Text></TouchableOpacity>
          <TouchableOpacity style={styles.submitBtn} onPress={()=>answer()}><Text style={styles.submitBtnText}>Submit</Text></TouchableOpacity></View>
      </View>
      <TouchableOpacity style={styles.quitLink} onPress={finish}><Text style={styles.quitLinkText}>End Quiz Early</Text></TouchableOpacity>
    </View>
  );
  const verdict=getSpeedVerdict(score,elapsed);
  const m=drillMetrics(score,attempted,elapsed);
  return (
    <ScrollView style={styles.container} contentContainerStyle={{paddingBottom:32}}>
      <View style={styles.card}>
        <Text style={styles.summaryHeader}>{completed?"Time's Up! Quiz Results":'Quiz Ended Early'}</Text>
        <View style={[styles.verdictBanner,{borderColor:verdict.color}]}><Text style={[styles.verdictTitle,{color:verdict.color}]}>{verdict.badge}</Text><Text style={styles.verdictDesc}>{verdict.detail}</Text></View>
        <View style={styles.statsGrid}>{[[score+' / '+attempted,'Correct'],[m.accuracy+'%','Accuracy'],[m.secPerQ===null?'—':m.secPerQ.toFixed(1)+'s','Avg Speed'],[m.qPerMin.toFixed(1),'Ans / Min']].map(([value,label]) => <View key={label} style={styles.statBox}><Text style={styles.statVal}>{value}</Text><Text style={styles.statLbl}>{label}</Text></View>)}</View>
        <Text style={styles.streakNote}>Best Streak: {bestStreak} in a row • Table Limit: 1–{tableLimit}</Text>
        <Text style={styles.streakNote}>Elapsed: {elapsed.toFixed(1)}s / {timeLimit}s</Text>
        <Text style={[styles.streakNote,saveState==='failed'&&styles.warning]}>{saveState==='saving'?'Saving locally…':saveState==='saved'?'Saved locally · not a leaderboard entry':saveState==='failed'?'Score could not be saved on this device.':'Personal practice only'}</Text>
        <View style={styles.btnRow}>
          <TouchableOpacity disabled={saveState==='saving'} style={[styles.startBtn,saveState==='saving'&&{opacity:0.5}]} onPress={startGame}><Ionicons name="refresh" size={18} color="#fff"/><Text style={styles.startBtnText}>Play Again</Text></TouchableOpacity>
          <TouchableOpacity disabled={saveState==='saving'} style={[styles.changeBtn,saveState==='saving'&&{opacity:0.5}]} onPress={()=>setPhase('setup')}><Text style={styles.changeBtnText}>Change Settings</Text></TouchableOpacity>
        </View>
      </View>
      {history.length>0&&<View style={[styles.card,{marginTop:14}]}><Text style={styles.logTitle}>Question Breakdown</Text>{history.map((item,idx)=><View key={idx} style={styles.logRow}><Text style={styles.logQ}>{item.question}</Text><Text style={[styles.logAns,{color:item.isCorrect?COLORS.success:COLORS.danger}]}>{item.isCorrect?'✓ '+item.userAnswer:'✗ '+item.userAnswer+' (Ans: '+item.correctAnswer+')'}</Text></View>)}</View>}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  container:{flex:1,backgroundColor:COLORS.background,padding:16},
  card:{backgroundColor:COLORS.card,borderRadius:16,padding:18,borderWidth:1,borderColor:COLORS.border},
  heroHeader:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:6},
  heroTitle:{fontSize:20,fontWeight:'700',color:COLORS.text},
  instruction:{fontSize:14,color:COLORS.muted,marginBottom:18,lineHeight:20},
  sectionLabel:{fontSize:14,fontWeight:'700',color:COLORS.text,marginBottom:10},
  chipGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
  chip:{width:'18%',paddingVertical:11,borderRadius:10,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.background,alignItems:'center'},
  timeGrid:{flexDirection:'row',justifyContent:'space-between',gap:8},
  timeChip:{flex:1,paddingVertical:12,borderRadius:10,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.background,alignItems:'center'},
  chipSelected:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},
  chipText:{fontSize:15,fontWeight:'700',color:COLORS.text},chipTextSelected:{color:'#fff'},
  startBtn:{flex:1,flexDirection:'row',backgroundColor:COLORS.success,paddingVertical:14,borderRadius:12,alignItems:'center',justifyContent:'center',gap:8,marginTop:22},
  startBtnText:{color:'#fff',fontSize:16,fontWeight:'700'},
  hudRow:{flexDirection:'row',justifyContent:'space-between',marginBottom:10,gap:4},
  hudBadge:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:COLORS.card,paddingHorizontal:10,paddingVertical:8,borderRadius:10,borderWidth:1,borderColor:COLORS.border},
  hudText:{fontSize:15,fontWeight:'700',color:COLORS.primary},
  progressTrack:{height:6,backgroundColor:COLORS.border,borderRadius:4,overflow:'hidden',marginBottom:18},
  progressFill:{height:'100%'},
  flashCard:{backgroundColor:COLORS.card,borderRadius:18,padding:24,borderWidth:2,borderColor:COLORS.border,alignItems:'center'},
  flashCorrect:{borderColor:COLORS.success,backgroundColor:'#F0FDF4'},
  flashWrong:{borderColor:COLORS.danger,backgroundColor:'#FEF2F2'},
  flashHint:{fontSize:12,fontWeight:'700',color:COLORS.muted,textTransform:'uppercase'},
  questionText:{fontSize:44,fontWeight:'800',color:COLORS.text,marginVertical:16},
  answerInput:{width:'70%',borderWidth:2,borderColor:COLORS.primary,borderRadius:12,paddingVertical:12,fontSize:28,fontWeight:'700',textAlign:'center',color:COLORS.text,backgroundColor:COLORS.background,marginBottom:18},
  playBtnRow:{flexDirection:'row',gap:12,width:'100%'},
  skipBtn:{flex:1,paddingVertical:13,borderRadius:10,backgroundColor:'#E2E8F0',alignItems:'center'},
  skipBtnText:{fontSize:15,fontWeight:'700',color:COLORS.text},
  submitBtn:{flex:2,paddingVertical:13,borderRadius:10,backgroundColor:COLORS.primary,alignItems:'center'},
  submitBtnText:{fontSize:15,fontWeight:'700',color:'#fff'},
  quitLink:{marginTop:16,alignItems:'center'},quitLinkText:{color:COLORS.danger,fontWeight:'600',fontSize:14},
  summaryHeader:{fontSize:20,fontWeight:'800',color:COLORS.text,textAlign:'center',marginBottom:14},
  verdictBanner:{backgroundColor:COLORS.background,borderWidth:2,borderRadius:12,padding:14,marginBottom:16},
  verdictTitle:{fontSize:18,fontWeight:'800',marginBottom:4},
  verdictDesc:{fontSize:13.5,color:COLORS.text,lineHeight:19},
  statsGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:10},
  statBox:{width:'48%',backgroundColor:COLORS.background,padding:12,borderRadius:10,alignItems:'center'},
  statVal:{fontSize:18,fontWeight:'800',color:COLORS.primary},statLbl:{fontSize:12,color:COLORS.muted,marginTop:2},
  streakNote:{fontSize:13,color:COLORS.muted,textAlign:'center',marginTop:12},
  btnRow:{flexDirection:'row',gap:10},
  changeBtn:{flex:1,backgroundColor:COLORS.primaryLight,paddingVertical:14,borderRadius:12,alignItems:'center',justifyContent:'center',marginTop:22},
  changeBtnText:{color:COLORS.primary,fontSize:15,fontWeight:'700'},
  logTitle:{fontSize:15,fontWeight:'700',color:COLORS.text,marginBottom:10},
  logRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:8,borderBottomWidth:1,borderBottomColor:COLORS.border},
  logQ:{fontSize:15,fontWeight:'700',color:COLORS.text},
  logAns:{fontSize:14,fontWeight:'600',flexShrink:1,textAlign:'right'},
  pbBanner:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'#FEF3C7',padding:10,borderRadius:10,marginTop:16},
  pbText:{fontSize:13,fontWeight:'700',color:'#92400E',flex:1},
  warning:{color:COLORS.danger,fontSize:13,marginTop:8},
});
