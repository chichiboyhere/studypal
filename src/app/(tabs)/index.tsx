import { useState } from 'react';
import { ActivityIndicator,Platform,Text,View,Pressable,StyleSheet,Modal,ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { useAuth } from '../../providers/AuthProvider';
import { AccountHeading,AccountPage,Button,Notice,Panel,styles } from '../../components/account/AccountUI';
import ScopedEnglish from '../../components/past-questions/ScopedEnglish';
import ScopedMath from '../../components/past-questions/ScopedMath';
import ScopedScience from '../../components/past-questions/ScopedScience';
import EnglishContextPreview from '../../components/past-questions/EnglishContextPreview';
import { SCIENCE_SUBJECTS,SCIENCE_LABELS,type ScienceSubject } from '../../lib/science-pilot/subject';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PastQuestionsScreen(){
  const {session,loading,learningScope}=useAuth();
  if(loading)return <AccountPage><Panel><ActivityIndicator color={COLORS.primary}/><Text style={styles.muted}>Restoring your account…</Text></Panel></AccountPage>;
  if(Platform.OS==='web')return <AccountPage><AccountHeading title="Past questions" subtitle="This private offline pilot runs on Android and iOS." icon="book-outline"/><Notice text="Open the app on your phone to download and practise."/></AccountPage>;
  if(!session||!learningScope.accountId)return <AccountPage>
    <AccountHeading title="Past questions" subtitle="JAMB UTME" icon="book-outline"/>
    <Panel><Text style={styles.sectionTitle}>Sign in to the private pilot</Text><Text style={styles.muted}>Downloads are restricted to enrolled tester accounts. All existing free utilities remain available.</Text>
      <Button title="Go to Profile" onPress={()=>router.navigate('/(tabs)/profile')}/></Panel>
  </AccountPage>;
  return <SubjectSelector key={learningScope.generation} scope={learningScope}/>;
}
type Subject='english'|'mathematics'|ScienceSubject;
const SUBJECTS:readonly {id:Subject;name:string}[]=[
  {id:'english',name:'Use of English'},
  {id:'mathematics',name:'Mathematics'},
  ...SCIENCE_SUBJECTS.map(id=>({id,name:SCIENCE_LABELS[id]})),
];
function SubjectSelector({scope}:{scope:ReturnType<typeof useAuth>['learningScope']}){
  const [subject,setSubject]=useState<Subject>('english');
  const [open,setOpen]=useState(false);
  const [previewOpen,setPreviewOpen]=useState(false);
  const label=SUBJECTS.find(x=>x.id===subject)?.name??'Use of English';
  return <View style={s.root}>
    <View style={s.switcher}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Choose subject: '+label} accessibilityState={{expanded:open}} style={s.selector} onPress={()=>setOpen(true)}>
        <Ionicons name="book-outline" size={22} color={COLORS.primary}/>
        <View style={{flex:1,gap:2}}><Text style={s.caption}>Subject</Text><Text style={s.label}>{label}</Text></View>
        <Ionicons name="chevron-down" size={20} color={COLORS.primary}/>
      </Pressable>
      {__DEV__&&subject==='english'?<Pressable accessibilityRole="button" accessibilityLabel="Open passage practice preview"
        style={s.previewLink} onPress={()=>setPreviewOpen(true)}>
        <Ionicons name="reader-outline" size={19} color={COLORS.primary}/>
        <Text style={s.previewText}>Passage practice preview</Text>
        <Ionicons name="chevron-forward" size={17} color={COLORS.primary}/>
      </Pressable>:null}
    </View>
    <View style={{flex:1}}>{subject==='english'?<ScopedEnglish scope={scope}/>:subject==='mathematics'?<ScopedMath scope={scope}/>:<ScopedScience key={subject} scope={scope} subject={subject}/>}</View>
    {__DEV__&&subject==='english'&&previewOpen?<Modal visible animationType="slide" onRequestClose={()=>setPreviewOpen(false)}>
      <EnglishContextPreview onClose={()=>setPreviewOpen(false)}/>
    </Modal>:null}
    <Modal visible={open} animationType="slide" onRequestClose={()=>setOpen(false)}>
      <SafeAreaView style={s.root}>
        <View style={s.modalHeader}><Text style={s.heading}>Choose subject</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close subject selector" style={s.close} onPress={()=>setOpen(false)}><Ionicons name="close" size={25} color={COLORS.primary}/></Pressable>
        </View>
        <ScrollView contentContainerStyle={{padding:16,gap:8,paddingBottom:32}}>
          {SUBJECTS.map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityState={{checked:item.id===subject}}
            style={[s.row,item.id===subject&&s.selected]} onPress={()=>{setSubject(item.id);setOpen(false);}}>
            <Text style={[s.rowText,item.id===subject&&{color:COLORS.primary}]}>{item.name}</Text>
            {item.id===subject?<Ionicons name="checkmark-circle" size={22} color={COLORS.primary}/>:<Ionicons name="chevron-forward" size={18} color={COLORS.muted}/>}
          </Pressable>)}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </View>;
}
const s=StyleSheet.create({
  root:{flex:1,backgroundColor:COLORS.background},
  switcher:{paddingHorizontal:16,paddingTop:12,paddingBottom:4,width:'100%',maxWidth:760,alignSelf:'center'},
  selector:{minHeight:60,flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:14,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.card},
  previewLink:{flexDirection:'row',alignItems:'center',gap:9,marginTop:8,paddingHorizontal:12,minHeight:44,borderRadius:12,backgroundColor:COLORS.primaryLight},
  previewText:{flex:1,fontSize:14,fontWeight:'700',color:COLORS.primary},
  caption:{fontSize:12,fontWeight:'600',color:COLORS.muted},label:{fontSize:17,fontWeight:'700',color:COLORS.primary},
  modalHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',padding:16,borderBottomWidth:1,borderColor:COLORS.border},
  heading:{fontSize:23,fontWeight:'800',color:COLORS.text},close:{padding:9,borderRadius:10,backgroundColor:COLORS.primaryLight},
  row:{minHeight:54,flexDirection:'row',alignItems:'center',gap:10,padding:14,borderRadius:12,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.card},
  selected:{borderColor:COLORS.primary,backgroundColor:COLORS.primaryLight},rowText:{flex:1,fontSize:16,fontWeight:'600',color:COLORS.text},
});
