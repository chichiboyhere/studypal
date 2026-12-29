import { Text } from 'react-native';
import type { Question,Letter,ValidCache } from '../../lib/math-pilot/contract';
import type { ScienceSubject } from '../../lib/science-pilot/subject';
export default function ScienceQuestionCard(_props:{q:Question<ScienceSubject>;cache:ValidCache<ScienceSubject>;selected?:Letter;checked?:Letter;choose:(letter:Letter)=>void}){
  return <Text>Open the Science pilot on Android or iOS.</Text>;
}
