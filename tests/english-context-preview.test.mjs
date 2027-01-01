import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEMO_GROUPS,LETTERS,passageParts,validateGroup,startGroup,selectOption,checkOption,goTo,gapIndex,finishGroup,progress} from '../src/lib/english-context-preview/model.ts';
const [comprehension,cloze,register]=DEMO_GROUPS;
const read=rel=>readFileSync(new URL(rel,import.meta.url),'utf8');

test('three complete original groups with unique synthetic IDs and five questions each',()=>{
  assert.deepEqual(DEMO_GROUPS.map(g=>g.kind),['comprehension','cloze','register']);
  for(const g of DEMO_GROUPS){validateGroup(g);assert.equal(g.questions.length,5);}
  const ids=DEMO_GROUPS.flatMap(g=>g.questions.map(q=>q.id));
  assert.equal(new Set(ids).size,15);assert.ok(ids.every(id=>id.startsWith('demo-')));
});
test('passage tokenizer retains paragraph structure and separates exact numbered gaps',()=>{
  assert.deepEqual(passageParts('One\n\nTwo {{gap:1}} three {{gap:2}} four'),[
    {kind:'text',text:'One\n\nTwo '},{kind:'gap',number:1},{kind:'text',text:' three '},{kind:'gap',number:2},{kind:'text',text:' four'}]);
  assert.equal(passageParts(comprehension.passage).length,1);
});
test('register and cloze gaps navigate to matching group-local question',()=>{
  for(const g of [cloze,register]) {
    assert.deepEqual(passageParts(g.passage).filter(p=>p.kind==='gap').map(p=>p.number),[1,2,3,4,5]);
    for(let n=1;n<=5;n++)assert.equal(gapIndex(g,n),n-1);
    assert.equal(gapIndex(g,6),null);
  }
});
test('invalid gap markers and ordering rejected',()=>{
  for(const p of ['{{gap:x}}','{{gap:0}}','{{gap:01}}','{{gap:99999999999999999999}}','{{gap:1}'])assert.throws(()=>passageParts(p));
  for(const p of [cloze.passage.replace('{{gap:2}}','{{gap:1}}'),cloze.passage.replace('{{gap:5}}',''),cloze.passage.replace('{{gap:3}}','{{gap:9}}')])assert.throws(()=>validateGroup({...cloze,passage:p}));
  assert.throws(()=>validateGroup({...comprehension,passage:'{{gap:1}}'}));
});
test('group validator rejects duplicate options, invalid answer or duplicate identity',()=>{
  const g=structuredClone(comprehension);g.questions[0].options.b=g.questions[0].options.a;
  assert.throws(()=>validateGroup(g));
  const a=structuredClone(comprehension);a.questions[0].answer='z';
  assert.throws(()=>validateGroup(a));
  const d=structuredClone(comprehension);d.questions[1].id=d.questions[0].id;
  assert.throws(()=>validateGroup(d));
});
test('selecting only does not count as attempted until Check answer',()=>{
  let s=startGroup(comprehension);
  assert.deepEqual(progress(comprehension,s),{total:5,answered:0,correct:0,unanswered:5});
  assert.equal(checkOption(comprehension,s),s);
  s=selectOption(comprehension,s,'a');
  assert.equal(progress(comprehension,s).answered,0);
  s=selectOption(comprehension,s,'b');s=checkOption(comprehension,s);
  assert.deepEqual(progress(comprehension,s),{total:5,answered:1,correct:1,unanswered:4});
});
test('checked answer is immutable and repeat checks cannot increase scores',()=>{
  const s=checkOption(comprehension,selectOption(comprehension,startGroup(comprehension),'a'));
  assert.equal(checkOption(comprehension,s),s);
  assert.equal(selectOption(comprehension,s,'b'),s);
  assert.deepEqual(progress(comprehension,s),{total:5,answered:1,correct:0,unanswered:4});
});
test('previous, next and numbered-gap navigation preserve choices and checks',()=>{
  let s=startGroup(cloze);
  s=checkOption(cloze,selectOption(cloze,s,'b'));
  s=goTo(cloze,s,gapIndex(cloze,4));s=selectOption(cloze,s,'d');
  s=goTo(cloze,s,0);
  assert.equal(s.checked[cloze.questions[0].id],'b');
  s=goTo(cloze,s,3);
  assert.equal(s.choices[cloze.questions[3].id],'d');
  assert.equal(s.checked[cloze.questions[3].id],undefined);
  assert.equal(goTo(cloze,s,5),s);
  assert.equal(goTo(cloze,s,-1),s);
});
test('finish supports skipped questions and review without losing score',()=>{
  let s=startGroup(register);
  s=checkOption(register,selectOption(register,s,'b'));
  s=goTo(register,s,4);s=selectOption(register,s,'b');
  s=finishGroup(register,s);
  assert.equal(s.finished,true);assert.deepEqual(progress(register,s),{total:5,answered:1,correct:1,unanswered:4});
  assert.equal(checkOption(register,s),s);
  s=goTo(register,s,0);
  assert.equal(s.finished,false);
  assert.equal(progress(register,s).correct,1);
});
test('complete run with all correct choices; retry starts clean',()=>{
  for(const g of DEMO_GROUPS){
    let s=startGroup(g);
    for(let i=0;i<g.questions.length;i++){
      s=goTo(g,s,i);s=checkOption(g,selectOption(g,s,g.questions[i].answer));
    }
    assert.deepEqual(progress(g,finishGroup(g,s)),{total:5,answered:5,correct:5,unanswered:0});
    assert.equal(progress(g,startGroup(g)).answered,0);
  }
});
test('mixed correct and wrong answers score accurately without counting skips',()=>{
  let s=startGroup(comprehension);
  for(let i=0;i<4;i++){
    s=goTo(comprehension,s,i);
    const q=comprehension.questions[i];
    s=checkOption(comprehension,selectOption(comprehension,s,i%2===0?q.answer:LETTERS.find(l=>l!==q.answer)));
  }
  assert.deepEqual(progress(comprehension,s),{total:5,answered:4,correct:2,unanswered:1});
});
test('cross-context session reuse rejected',()=>{
  const s=startGroup(comprehension);
  assert.throws(()=>selectOption(cloze,s,'a'));
  assert.throws(()=>progress(register,s));
});
test('preview entry and modal require development mode; existing study views remain mounted',()=>{
  const index=read('../src/app/(tabs)/index.tsx');
  assert.match(index,/if\(!session\|\|!learningScope\.accountId\)/);
  assert.match(index,/SubjectSelector key=\{learningScope\.generation\}/);
  assert.match(index,/__DEV__&&subject==='english'\?<Pressable/);
  assert.match(index,/__DEV__&&subject==='english'&&previewOpen\?<Modal/);
  assert.match(index,/<ScopedEnglish scope=\{scope\}\/>/);
  assert.match(index,/<ScopedMath scope=\{scope\}\/>/);
  assert.match(index,/<ScopedScience key=\{subject\} scope=\{scope\} subject=\{subject\}\/>/);
  assert.match(index,/onRequestClose=\{\(\)=>setPreviewOpen\(false\)\}/);
});
test('preview source includes second dev gate and no network, storage or analytics imports',()=>{
  const ui=read('../src/components/past-questions/EnglishContextPreview.tsx');
  const model=read('../src/lib/english-context-preview/model.ts');
  assert.match(ui,/if\(!__DEV__\)return null/);
  assert.match(ui,/onPress=\{\(\)=>navigate\(index,true\)\}/);
  assert.match(ui,/Original sample content/);
  for(const code of [ui,model])assert.doesNotMatch(code,/\b(?:fetch\(|supabase\.|AsyncStorage|expo-sqlite|saveAnswer|saveMultiplicationRecord|rpc\()/);
});
