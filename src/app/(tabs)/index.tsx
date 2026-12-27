import { useState } from 'react';
import { ActivityIndicator,Platform,Text,View,Pressable,StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import { useAuth } from '../../providers/AuthProvider';
import { AccountHeading,AccountPage,Button,Notice,Panel,styles } from '../../components/account/AccountUI';
import ScopedEnglish from '../../components/past-questions/ScopedEnglish';
import ScopedMath from '../../components/past-questions/ScopedMath';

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
function SubjectSelector({scope}:{scope:ReturnType<typeof useAuth>['learningScope']}){
  const [subject,setSubject]=useState<'english'|'mathematics'>('english');
  return <View style={s.root}>
    <View style={s.switcher} accessibilityLabel="Choose subject">
      {(['english','mathematics'] as const).map(id=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:subject===id}}
        style={[s.tab,subject===id&&s.active]} onPress={()=>setSubject(id)}>
        <Ionicons name={id==='english'?'book-outline':'calculator-outline'} size={18} color={subject===id?'#fff':COLORS.primary}/>
        <Text style={[s.label,subject===id&&s.activeLabel]}>{id==='english'?'Use of English':'Mathematics'}</Text>
      </Pressable>)}
    </View>
    <View style={{flex:1}}>{subject==='english'?<ScopedEnglish scope={scope}/>:<ScopedMath scope={scope}/>}</View>
  </View>;
}
const s=StyleSheet.create({
  root:{flex:1,backgroundColor:COLORS.background},switcher:{flexDirection:'row',gap:8,paddingHorizontal:16,paddingTop:12,paddingBottom:4,width:'100%',maxWidth:760,alignSelf:'center'},
  tab:{flex:1,minHeight:44,flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center',paddingHorizontal:6,borderRadius:12,borderWidth:1,borderColor:COLORS.border,backgroundColor:COLORS.card},
  active:{borderColor:COLORS.primary,backgroundColor:COLORS.primary},label:{fontWeight:'700',color:COLORS.primary,fontSize:13,flexShrink:1},activeLabel:{color:'#fff'},
});
