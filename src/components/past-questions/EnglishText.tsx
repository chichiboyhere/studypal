import { Text, type TextProps } from 'react-native';
import { useMemo } from 'react';
import { textSpans } from '../../lib/english-pilot/rich-text';
export default function EnglishText({value,...props}:TextProps&{value:string}) {
  const spans=useMemo(()=>textSpans(value),[value]);
  return <Text {...props}>{spans.map((s,i)=><Text key={i} style={{
    ...(s.bold?{fontWeight:'700' as const}:{}),
    ...(s.italic?{fontStyle:'italic' as const}:{}),
    ...(s.underline?{textDecorationLine:'underline' as const}:{}),
  }}>{s.text}</Text>)}</Text>;
}
