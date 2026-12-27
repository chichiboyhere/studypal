import { Text } from "react-native";
// import type { Question,Letter,ValidCache } from '../../lib/math-pilot/contract';
import type { Question, Letter, ValidCache } from "@/lib/math-pilot/contract";
export default function MathQuestionCard(_props: {
  q: Question;
  cache: ValidCache;
  selected?: Letter;
  checked?: Letter;
  choose: (letter: Letter) => void;
}) {
  return <Text>Open the Mathematics pilot on Android or iOS.</Text>;
}
