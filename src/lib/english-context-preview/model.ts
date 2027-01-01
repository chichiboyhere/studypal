/**
 * Development-only original exercises. No actual past-question, staged booklet,
 * Supabase, or production analytics data is used by this preview.
 */
export const LETTERS = ['a', 'b', 'c', 'd'] as const;
export type Letter = (typeof LETTERS)[number];
export type Kind = 'comprehension' | 'cloze' | 'register';
export type PreviewQuestion = {
  id: string;
  number: number;
  gapNumber?: number;
  stem: string;
  options: Record<Letter, string>;
  answer: Letter;
  solution: string;
};
export type PreviewGroup = {
  id: string;
  kind: Kind;
  title: string;
  instructions: string;
  passage: string;
  questions: readonly PreviewQuestion[];
};
export const KIND_LABELS: Record<Kind, string> = {
  comprehension: 'Comprehension',
  cloze: 'Cloze passage',
  register: 'Register',
};
function q(group: string, number: number, stem: string, options: readonly [string,string,string,string],
  answer: Letter, solution: string, gapNumber?: number): PreviewQuestion {
  return {id: `demo-${group}-${number}`, number, stem,
    options: {a: options[0], b: options[1], c: options[2], d: options[3]},
    answer, solution, ...(gapNumber===undefined?{}:{gapNumber})};
}
export const DEMO_GROUPS: readonly PreviewGroup[] = [
  {
    id: 'demo-comprehension', kind: 'comprehension', title: 'A school garden',
    instructions: 'Read the passage carefully and answer the five questions that follow.',
    passage: 'When the school announced a gardening project, most pupils were enthusiastic. They expected to see green shoots within days. Bisi, however, noticed that the seeds planted near a leaking tap were failing to sprout. She examined the soil and found that it was waterlogged.\n\nInstead of replacing the seeds immediately, she suggested digging narrow channels to drain the excess water. Her classmates agreed to help. Within a fortnight, several healthy shoots appeared. Their teacher praised the pupils not merely for their harvest, but for their willingness to observe a problem before attempting to solve it.\n\nBisi later explained that gardening had taught her a lesson which applied beyond the classroom: a careful response can be more useful than a hurried one.',
    questions: [
      q('comprehension',1,'Why did the seeds near the tap fail to sprout?',
        ['The soil was too dry.','The soil contained too much water.','The pupils had not planted seeds.','The teacher removed the seeds.'],'b',
        'Bisi found that the soil near the leaking tap was waterlogged. Excess water was the problem, so improving drainage helped the seeds grow.'),
      q('comprehension',2,'What did Bisi suggest doing first?',
        ['Digging channels to drain the water','Buying new seeds','Moving the tap indoors','Abandoning the garden'],'a',
        'Bisi proposed creating narrow channels to remove excess water. She chose to address the cause of the problem rather than replace the seeds.'),
      q('comprehension',3,'In the passage, a fortnight means',
        ['one day','one week','four weeks','two weeks'],'d',
        'A fortnight is a period of fourteen days, or two weeks. The expression describes how long it took for healthy shoots to appear.'),
      q('comprehension',4,'What did the teacher particularly appreciate?',
        ['The speed of the harvest','The size of the garden','The pupils’ thoughtful approach','The number of seeds used'],'c',
        'The teacher valued the pupils’ willingness to observe a problem before solving it. The lesson concerned careful thinking as well as gardening.'),
      q('comprehension',5,'Which statement best expresses the main idea?',
        ['Careful observation helps people solve problems.','All gardening projects succeed immediately.','A large harvest is the only measure of success.','Problems should always be ignored.'],'a',
        'Bisi learned that a considered response is often better than haste. The gardening experience illustrates the general value of observation and thoughtful action.'),
    ],
  },
  {
    id: 'demo-cloze', kind: 'cloze', title: 'Preparing for a debate',
    instructions: 'Choose the option that best completes each numbered gap. Tap a gap to go directly to its question.',
    passage: 'When Tunde joined the debating club, he was nervous about speaking in public. His coach advised him to prepare {{gap:1}} before each meeting. He began to read widely in order to {{gap:2}} his knowledge. Although his first speech was brief, the audience listened with {{gap:3}}. As the weeks passed, he became more {{gap:4}} and eventually spoke without referring {{gap:5}} his notes.',
    questions: [
      q('cloze',1,'Choose the best word for gap 1.',['careless','carefully','care','careful'],'b','The verb prepare needs an adverb describing how the action is performed. Carefully is the correct adverb.',1),
      q('cloze',2,'Choose the best word for gap 2.',['forget','divide','broaden','withdraw'],'c','To broaden one’s knowledge is to increase its range. Reading widely helps Tunde develop a wider understanding.',2),
      q('cloze',3,'Choose the best word for gap 3.',['interest','absence','permission','hunger'],'a','Listening with interest means paying close attention to a speaker. This expression fits the audience’s response.',3),
      q('cloze',4,'Choose the best word for gap 4.',['confidence','confidently','confide','confident'],'d','The linking verb became is followed here by an adjective. Confident describes Tunde’s developing ability to speak without fear.',4),
      q('cloze',5,'Choose the best word for gap 5.',['at','with','to','on'],'c','The established expression is refer to something. Tunde eventually spoke without consulting his notes.',5),
    ],
  },
  {
    id: 'demo-register', kind: 'register', title: 'At the library',
    instructions: 'Select the appropriate library term for each gap. Tap a numbered gap to answer the corresponding question.',
    passage: 'Amina visited the school library to borrow a book on agriculture. She searched the {{gap:1}} to locate its title and shelf number. The {{gap:2}} helped her find the book and recorded the {{gap:3}} date on which it should be returned. When she realised she needed more time, she requested a {{gap:4}}. A book kept for consultation within the library is often placed in the {{gap:5}} section.',
    questions: [
      q('register',1,'Choose the appropriate library term for gap 1.',['ledger','catalogue','timetable','recipe'],'b','A library catalogue lists its holdings and helps readers locate material. A title and shelf number are typical catalogue information.',1),
      q('register',2,'Choose the appropriate library term for gap 2.',['cashier','mechanic','referee','librarian'],'d','A librarian manages library resources and assists readers. Finding books and recording loans are appropriate library duties.',2),
      q('register',3,'Choose the appropriate library term for gap 3.',['due','birth','departure','expiry'],'a','The due date is the specified date on which a borrowed item must be returned. It is the standard term used for library loans.',3),
      q('register',4,'Choose the appropriate library term for gap 4.',['withdrawal','rehearsal','renewal','receipt'],'c','Renewing a loan extends the period for which the reader may keep the item, subject to library rules. Amina requests a renewal because she needs more time.',4),
      q('register',5,'Choose the appropriate library term for gap 5.',['checkout','reference','playground','assembly'],'b','Reference material is generally intended for consultation and may be restricted to use inside the library. The reference section is therefore the appropriate term.',5),
    ],
  },
];

export type PassagePart = {kind:'text'; text:string} | {kind:'gap'; number:number};
export function passageParts(passage:string): PassagePart[] {
  const parts:PassagePart[]=[];
  const re=/\{\{gap:([1-9]\d*)\}\}/g;
  let last=0;
  for(const match of passage.matchAll(re)) {
    const index=match.index!;
    if(index>last)parts.push({kind:'text',text:passage.slice(last,index)});
    const number=Number(match[1]);
    if(!Number.isSafeInteger(number))throw new Error('Invalid gap number');
    parts.push({kind:'gap',number});
    last=index+match[0].length;
  }
  if(last<passage.length)parts.push({kind:'text',text:passage.slice(last)});
  if(parts.some(part=>part.kind==='text'&&part.text.includes('{{gap')))throw new Error('Malformed gap marker');
  return parts;
}
export function validateGroup(group:PreviewGroup): void {
  if(!group.id.startsWith('demo-')||!(group.kind in KIND_LABELS)||!group.title.trim()||!group.instructions.trim()||!group.passage.trim()||!group.questions.length)
    throw new Error('Invalid preview group');
  const ids=new Set<string>();
  for(const [i,question] of group.questions.entries()) {
    if(!question.id.startsWith(group.id+'-')||ids.has(question.id)||question.number!==i+1||!question.stem.trim()||!question.solution.trim()||!LETTERS.includes(question.answer))
      throw new Error('Invalid question identity/answer');
    ids.add(question.id);
    if(Object.keys(question.options).length!==4||LETTERS.some(l=>typeof question.options[l]!=='string'||!question.options[l].trim())||
      new Set(LETTERS.map(l=>question.options[l].trim().toLowerCase())).size!==4)throw new Error('Invalid options');
  }
  const gaps=passageParts(group.passage).flatMap(p=>p.kind==='gap'?[p.number]:[]);
  if(group.kind==='comprehension') {
    if(gaps.length||group.questions.some(q=>q.gapNumber!==undefined))throw new Error('Unexpected comprehension gaps');
  } else {
    if(gaps.length!==group.questions.length||new Set(gaps).size!==gaps.length||
      group.questions.some((q,i)=>q.gapNumber!==gaps[i]||i>0&&gaps[i]<=gaps[i-1]))throw new Error('Gap/question mismatch');
  }
}
export function gapIndex(group:PreviewGroup,number:number):number|null {
  const index=group.questions.findIndex(q=>q.gapNumber===number);
  return index<0?null:index;
}
export type Session = {
  groupId:string;
  index:number;
  choices:Record<string,Letter>;
  checked:Record<string,Letter>;
  finished:boolean;
};
export function startGroup(group:PreviewGroup):Session {
  validateGroup(group);
  return {groupId:group.id,index:0,choices:{},checked:{},finished:false};
}
function current(group:PreviewGroup,state:Session):PreviewQuestion{
  if(group.id!==state.groupId||!Number.isInteger(state.index)||!group.questions[state.index])throw new Error('Session/group mismatch');
  return group.questions[state.index];
}
export function selectOption(group:PreviewGroup,state:Session,letter:Letter):Session {
  const question=current(group,state);
  if(state.finished||state.checked[question.id]||!LETTERS.includes(letter))return state;
  return {...state,choices:{...state.choices,[question.id]:letter}};
}
export function checkOption(group:PreviewGroup,state:Session):Session {
  const question=current(group,state);
  const answer=state.choices[question.id];
  if(state.finished||state.checked[question.id]||!answer||!LETTERS.includes(answer))return state;
  return {...state,checked:{...state.checked,[question.id]:answer}};
}
export function goTo(group:PreviewGroup,state:Session,index:number):Session {
  current(group,state);
  if(!Number.isInteger(index)||index<0||index>=group.questions.length)return state;
  return {...state,index,finished:false};
}
export function finishGroup(group:PreviewGroup,state:Session):Session {
  current(group,state);return {...state,finished:true};
}
export function progress(group:PreviewGroup,state:Session) {
  current(group,state);
  let answered=0,correct=0;
  for(const question of group.questions) {
    const picked=state.checked[question.id];
    if(picked&&LETTERS.includes(picked)){answered++;if(picked===question.answer)correct++;}
  }
  return {total:group.questions.length,answered,correct,unanswered:group.questions.length-answered};
}
