import {useMemo,useRef,useState,type ComponentRef} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {SafeAreaView} from 'react-native-safe-area-context';
import {COLORS} from '../../constants/theme';
import {Button,Panel} from '../account/AccountUI';
import {
  DEMO_GROUPS,KIND_LABELS,LETTERS,checkOption,finishGroup,gapIndex,goTo,passageParts,
  progress,selectOption,startGroup,type PreviewGroup,type Session,
} from '../../lib/english-context-preview/model';

type Props={onClose:()=>void};
const WHITE='#FFFFFF';
const GREEN_BG='#F0FDF4';
const RED_BG='#FEF2F2';
const AMBER='#92400E';

function ExitHeader({onClose}:{onClose:()=>void}){
  return <View style={s.header}>
    <View style={{flex:1,gap:2}}>
      <Text accessibilityRole="header" style={s.headerTitle}>Passage practice</Text>
      <Text style={s.headerCaption}>Original sample content · Development preview</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Close passage preview" onPress={onClose} style={s.headerButton}>
      <Ionicons name="close" size={25} color={WHITE}/>
    </Pressable>
  </View>;
}

export default function EnglishContextPreview({onClose}:Props){
  const [group,setGroup]=useState<PreviewGroup|null>(null);
  // Two gates: authenticated parent renders only in dev, and this component
  // itself renders no preview content in a release build.
  if(!__DEV__)return null;
  return <SafeAreaView style={s.page}>
    <ExitHeader onClose={onClose}/>
    {group?<Reader key={group.id} group={group} chooseAnother={()=>setGroup(null)}/>:
      <ScrollView style={s.page} contentContainerStyle={s.content}>
        <View style={s.hero}>
          <Ionicons name="book-outline" size={28} color={WHITE}/>
          <Text accessibilityRole="header" style={s.heroTitle}>Read. Think. Answer.</Text>
          <Text style={s.heroBody}>Practise reading and contextual vocabulary, five questions at a time.</Text>
          <View style={s.heroStats}>
            <View style={{flex:1}}><Text style={s.heroNumber}>3</Text><Text style={s.heroBody}>Exercises</Text></View>
            <View style={{flex:1}}><Text style={s.heroNumber}>15</Text><Text style={s.heroBody}>Sample questions</Text></View>
          </View>
        </View>
        <View style={s.notice}><Ionicons name="information-circle-outline" size={21} color={AMBER}/>
          <Text style={[s.caption,{flex:1,color:AMBER}]}>These are original demonstration exercises, not past UTME questions. This preview works offline and does not affect your study history.</Text>
        </View>
        <Text accessibilityRole="header" style={s.heading}>Choose an exercise</Text>
        {DEMO_GROUPS.map(g=><Pressable accessible accessibilityRole="button"
          accessibilityLabel={KIND_LABELS[g.kind]+', '+g.title+', '+g.questions.length+' questions'}
          key={g.id} onPress={()=>setGroup(g)} style={s.groupCard}>
          <View style={s.groupIcon}><Ionicons name={g.kind==='comprehension'?'reader-outline':g.kind==='cloze'?'create-outline':'library-outline'} size={24} color={COLORS.primary}/></View>
          <View style={{flex:1,gap:5}}>
            <Text style={s.kicker}>{KIND_LABELS[g.kind]}</Text>
            <Text style={s.groupTitle}>{g.title}</Text>
            <Text style={s.caption}>{g.questions.length} questions{g.kind!=='comprehension'?' · Tap numbered gaps':''}</Text>
          </View>
          <Ionicons name="chevron-forward" color={COLORS.primary} size={20}/>
        </Pressable>)}
        <Button title="Return to Past Qs" secondary onPress={onClose}/>
      </ScrollView>}
  </SafeAreaView>;
}

function Reader({group,chooseAnother}:{group:PreviewGroup;chooseAnother:()=>void}){
  const [state,setState]=useState<Session>(()=>startGroup(group));
  const [expanded,setExpanded]=useState(true);
  const scroll=useRef<ComponentRef<typeof ScrollView>>(null);
  const question=group.questions[state.index];
  const choice=state.choices[question.id];
  const checked=state.checked[question.id];
  const results=progress(group,state);
  const parts=useMemo(()=>passageParts(group.passage),[group.passage]);

  function top(){scroll.current?.scrollTo({y:0,animated:false});}
  function navigate(index:number,fromGap=false){
    setState(old=>goTo(group,old,index));
    if(fromGap)setExpanded(false);
    top();
  }
  function finish(){
    setState(old=>finishGroup(group,old));top();
  }
  function retry(){
    setState(startGroup(group));setExpanded(true);top();
  }

  return <View style={{flex:1}}>
    <View style={s.toolbar}>
      <View style={s.between}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose another exercise" onPress={chooseAnother} style={s.inlineButton}>
          <Ionicons name="arrow-back" color={COLORS.primary} size={18}/><Text style={s.link}>Exercises</Text>
        </Pressable>
        {!state.finished?<Pressable accessibilityRole="button" accessibilityLabel={expanded?'Collapse passage':'Expand passage'}
          accessibilityState={{expanded}} onPress={()=>{setExpanded(old=>!old);top();}} style={s.inlineButton}>
          <Ionicons name={expanded?'chevron-up':'book-outline'} color={COLORS.primary} size={18}/><Text style={s.link}>{expanded?'Hide passage':'Read passage'}</Text>
        </Pressable>:null}
      </View>
      <View style={s.between}>
        <Text style={s.kicker}>{KIND_LABELS[group.kind]}</Text>
        <Text style={s.caption}>{results.answered} of {results.total} answered</Text>
      </View>
      <View style={s.progressTrack} accessibilityRole="progressbar" accessibilityValue={{min:0,max:results.total,now:results.answered}}>
        <View style={[s.progressFill,{width:`${100*results.answered/results.total}%`}]}/>
      </View>
    </View>
    <ScrollView ref={scroll} style={s.page} contentContainerStyle={s.content}>
      {state.finished?<Panel>
        <Text accessibilityRole="header" style={s.heading}>Practice summary</Text>
        <View style={s.summaryScore}>
          <Ionicons name="checkmark-circle-outline" color={COLORS.primary} size={32}/>
          <Text style={s.score}>{results.correct} / {results.total}</Text>
          <Text style={s.caption}>Correct answers</Text>
        </View>
        <View style={s.stats}>
          <Stat value={results.answered} label="Answered"/>
          <Stat value={results.correct} label="Correct"/>
          <Stat value={results.unanswered} label="Unanswered"/>
        </View>
        <Text style={s.caption}>Only checked answers count as attempted. Results are for this preview session only.</Text>
        <Button title="Review questions" secondary onPress={()=>navigate(0)}/>
        <Button title="Try again" onPress={retry}/>
        <Button title="Choose another exercise" secondary onPress={chooseAnother}/>
      </Panel>:<>
        <Panel>
          <View style={s.between}>
            <Text accessibilityRole="header" style={[s.heading,{flex:1}]}>{group.title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={expanded?'Collapse passage':'Expand passage'}
              accessibilityState={{expanded}} onPress={()=>setExpanded(old=>!old)} style={s.iconButton}>
              <Ionicons name={expanded?'chevron-up':'chevron-down'} size={21} color={COLORS.primary}/>
            </Pressable>
          </View>
          {expanded?<View style={{gap:12}}>
            <Text style={s.instructions}>{group.instructions}</Text>
            <View style={s.reading}>
              <Text style={s.passage}>{parts.map((part,i)=>{
                if(part.kind==='text')return <Text key={i}>{part.text}</Text>;
                const index=gapIndex(group,part.number);
                if(index===null)return null; // startGroup rejects mismatched markers
                const related=group.questions[index];
                const answered=state.checked[related.id];
                const isCurrent=index===state.index;
                return <Text key={i} accessibilityRole="button"
                  accessibilityLabel={'Go to gap '+part.number+(answered?', answered':'')}
                  onPress={()=>navigate(index,true)}
                  style={[s.gap,isCurrent&&s.gapActive,answered&&{color:answered===related.answer?COLORS.success:COLORS.danger}]}>{' ['+part.number+'] '}</Text>;
              })}</Text>
            </View>
            {group.kind!=='comprehension'?<Text style={s.caption}>Blue numbered gaps link to their questions. Green or red gaps have been checked.</Text>:null}
          </View>:<Text style={s.caption}>Passage collapsed. Tap Read passage at any time to revisit it.</Text>}
        </Panel>
        <View style={s.between}>
          <Text accessibilityRole="header" style={s.heading}>Question {state.index+1} of {group.questions.length}</Text>
          {question.gapNumber!==undefined?<View style={s.gapBadge}><Text style={s.link}>Gap {question.gapNumber}</Text></View>:null}
        </View>
        <View style={s.questionGrid}>
          {group.questions.map((q,index)=>{
            const picked=state.checked[q.id];
            const current=state.index===index;
            return <Pressable key={q.id} accessibilityRole="button" accessibilityLabel={'Question '+(index+1)+(picked?picked===q.answer?', correct':', incorrect':', not checked')}
              accessibilityState={{selected:current}} onPress={()=>navigate(index)}
              style={[s.numberChip,picked&&{backgroundColor:picked===q.answer?GREEN_BG:RED_BG,borderColor:picked===q.answer?COLORS.success:COLORS.danger},current&&s.numberCurrent]}>
              <Text style={[s.numberText,current&&{color:WHITE}]}>{index+1}</Text>
              {picked?<Ionicons name={picked===q.answer?'checkmark':'close'} size={14} color={current?WHITE:picked===q.answer?COLORS.success:COLORS.danger}/>:null}
            </Pressable>;
          })}
        </View>
        <Panel>
          <Text style={s.stem}>{question.stem}</Text>
          {LETTERS.map(letter=>{
            const correct=Boolean(checked)&&question.answer===letter;
            const wrong=Boolean(checked)&&checked===letter&&letter!==question.answer;
            const picked=choice===letter;
            return <Pressable key={letter} accessibilityRole="radio" accessibilityState={{checked:picked,disabled:Boolean(checked)}}
              accessibilityLabel={letter.toUpperCase()+'. '+question.options[letter]+(correct?', correct answer':wrong?', incorrect answer':'')}
              disabled={Boolean(checked)}
              onPress={()=>setState(old=>selectOption(group,old,letter))}
              style={[s.option,picked&&s.selectedOption,correct&&s.correctOption,wrong&&s.wrongOption]}>
              <View style={[s.letter,picked&&s.selectedLetter]}><Text style={[s.letterText,picked&&{color:WHITE}]}>{letter.toUpperCase()}</Text></View>
              <Text style={s.optionText}>{question.options[letter]}</Text>
              {correct?<Ionicons name="checkmark-circle" color={COLORS.success} size={22}/>:wrong?<Ionicons name="close-circle" color={COLORS.danger} size={22}/>:null}
            </Pressable>;
          })}
          {checked?<View accessibilityLiveRegion="polite" style={[s.solution,checked===question.answer?{backgroundColor:GREEN_BG,borderColor:COLORS.success}:{backgroundColor:RED_BG,borderColor:COLORS.danger}]}>
            <Text style={[s.solutionTitle,{color:checked===question.answer?COLORS.success:COLORS.danger}]}>{checked===question.answer?'Correct!':'Correct answer: '+question.answer.toUpperCase()+'. '+question.options[question.answer]}</Text>
            <Text style={s.solutionBody}>{question.solution}</Text>
          </View>:<Button title="Check answer" disabled={!choice} onPress={()=>setState(old=>checkOption(group,old))}/>}
        </Panel>
        <View style={s.nav}>
          <View style={{flex:1}}><Button title="Previous" secondary disabled={state.index===0} onPress={()=>navigate(state.index-1)}/></View>
          <View style={{flex:1}}><Button title={state.index===group.questions.length-1?'Finish':checked?'Next':'Skip'} onPress={()=>state.index===group.questions.length-1?finish():navigate(state.index+1)}/></View>
        </View>
        {state.index<group.questions.length-1?<Button title="Finish exercise" secondary onPress={finish}/>:null}
      </>}
    </ScrollView>
  </View>;
}
function Stat({value,label}:{value:number;label:string}){
  return <View style={s.stat}><Text style={s.statValue}>{value}</Text><Text style={s.caption}>{label}</Text></View>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:COLORS.background},
  content:{padding:16,paddingBottom:32,gap:14,width:'100%',maxWidth:760,alignSelf:'center'},
  header:{backgroundColor:COLORS.primary,padding:16,flexDirection:'row',alignItems:'center',gap:12},
  headerTitle:{color:WHITE,fontSize:19,fontWeight:'800'},
  headerCaption:{color:'#DBEAFE',fontSize:12,lineHeight:17},
  headerButton:{padding:9,backgroundColor:'#FFFFFF22',borderRadius:12},
  hero:{backgroundColor:COLORS.primary,borderRadius:18,padding:20,gap:10},
  heroTitle:{fontSize:27,fontWeight:'800',color:WHITE},
  heroBody:{fontSize:14,lineHeight:20,color:'#DBEAFE'},
  heroStats:{flexDirection:'row',gap:12,borderTopWidth:1,borderTopColor:'#93C5FD',paddingTop:14,marginTop:4},
  heroNumber:{fontSize:25,fontWeight:'800',color:WHITE},
  notice:{backgroundColor:'#FFFBEB',borderWidth:1,borderColor:'#FDE68A',borderRadius:12,padding:13,flexDirection:'row',gap:9,alignItems:'flex-start'},
  heading:{fontSize:19,fontWeight:'800',color:COLORS.text},
  groupCard:{backgroundColor:COLORS.card,borderWidth:1,borderColor:COLORS.border,borderRadius:15,padding:15,gap:13,alignItems:'center',flexDirection:'row'},
  groupIcon:{padding:12,borderRadius:12,backgroundColor:COLORS.primaryLight},
  kicker:{fontSize:12,fontWeight:'700',color:COLORS.primary},
  groupTitle:{fontSize:17,fontWeight:'700',color:COLORS.text},
  caption:{fontSize:13,lineHeight:19,color:COLORS.muted},
  toolbar:{width:'100%',maxWidth:760,alignSelf:'center',paddingHorizontal:16,paddingTop:8,paddingBottom:9,gap:8,borderBottomColor:COLORS.border,borderBottomWidth:1},
  inlineButton:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:9,paddingHorizontal:3},
  between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  link:{fontSize:14,fontWeight:'700',color:COLORS.primary},
  progressTrack:{height:7,borderRadius:5,backgroundColor:COLORS.border,overflow:'hidden'},
  progressFill:{height:'100%',borderRadius:5,backgroundColor:COLORS.primary},
  iconButton:{padding:8,borderRadius:10,backgroundColor:COLORS.primaryLight},
  instructions:{fontSize:13,color:COLORS.muted,lineHeight:20,fontWeight:'600'},
  reading:{backgroundColor:COLORS.background,borderWidth:1,borderColor:COLORS.border,borderRadius:12,padding:14},
  passage:{fontSize:16,lineHeight:27,color:COLORS.text},
  gap:{color:COLORS.primary,fontWeight:'800',textDecorationLine:'underline'},
  gapActive:{backgroundColor:'#DBEAFE'},
  gapBadge:{backgroundColor:COLORS.primaryLight,borderRadius:9,paddingHorizontal:10,paddingVertical:7},
  questionGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
  numberChip:{minWidth:44,minHeight:44,borderRadius:11,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.card,paddingHorizontal:9,flexDirection:'row',gap:3,alignItems:'center',justifyContent:'center'},
  numberCurrent:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},
  numberText:{fontWeight:'800',fontSize:15,color:COLORS.text},
  stem:{fontSize:17,lineHeight:25,fontWeight:'700',color:COLORS.text},
  option:{flexDirection:'row',alignItems:'center',gap:11,padding:12,minHeight:55,borderRadius:12,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.card},
  selectedOption:{borderColor:COLORS.primary,backgroundColor:COLORS.primaryLight},
  correctOption:{borderColor:COLORS.success,backgroundColor:GREEN_BG},
  wrongOption:{borderColor:COLORS.danger,backgroundColor:RED_BG},
  letter:{width:31,height:31,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:COLORS.background},
  selectedLetter:{backgroundColor:COLORS.primary},
  letterText:{fontWeight:'800',color:COLORS.primary},
  optionText:{flex:1,fontSize:15,lineHeight:21,color:COLORS.text},
  solution:{padding:14,gap:9,borderRadius:12,borderWidth:1},
  solutionTitle:{fontSize:16,fontWeight:'800',lineHeight:22},
  solutionBody:{fontSize:15,lineHeight:23,color:COLORS.text},
  nav:{flexDirection:'row',gap:10},
  summaryScore:{alignItems:'center',gap:7,padding:20,backgroundColor:COLORS.primaryLight,borderRadius:14},
  score:{fontSize:34,fontWeight:'800',color:COLORS.primary},
  stats:{flexDirection:'row',gap:8},
  stat:{flex:1,alignItems:'center',padding:12,backgroundColor:COLORS.background,borderRadius:10,gap:4},
  statValue:{fontSize:22,fontWeight:'800',color:COLORS.primary},
});
