// Render plain RN Text spans, not HTML, JS or external network resources.
// Supports the actual English corpus's bold, italic, and underline markup.
export type Span={text:string;bold:boolean;italic:boolean;underline:boolean};
const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—',lsquo:'‘',rsquo:'’',ldquo:'“',rdquo:'”',hellip:'…',times:'×',divide:'÷',deg:'°',minus:'−'};
function decode(text:string):string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,(whole,key:string)=>{
    if(key[0]==='#'){
      const hex=key[1].toLowerCase()==='x',n=parseInt(key.slice(hex?2:1),hex?16:10);
      return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):'�';
    }
    return Object.prototype.hasOwnProperty.call(entities,key.toLowerCase())?entities[key.toLowerCase()]:whole;
  });
}
export function textSpans(input:string):Span[] {
  const source=input.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
  const spans:Span[]=[];
  const stack:string[]=[];
  const tag=/<\/?[a-zA-Z][a-zA-Z0-9]*\b[^>]*>/g;
  const canon=(s:string)=>s==='strong'?'b':s==='em'?'i':s==='ins'?'u':s;
  function add(s:string){
    if(!s)return;
    const text=decode(s);
    spans.push({text,bold:stack.includes('b'),italic:stack.includes('i'),underline:stack.includes('u')});
  }
  let last=0;
  for(const m of source.matchAll(tag)){
    const index=m.index??0;add(source.slice(last,index));last=index+m[0].length;
    const closing=m[0].startsWith('</'),name=canon(m[0].match(/^<\/?([a-z0-9]+)/i)?.[1].toLowerCase()??'');
    if(name==='br'||(closing&&['p','div','li'].includes(name)))add('\n');
    else if(['b','i','u'].includes(name)){
      if(closing){const i=stack.lastIndexOf(name);if(i>=0)stack.splice(i,1);}
      else if(!m[0].endsWith('/>'))stack.push(name);
    }else if(!closing&&name==='sup')add('^');
    else if(!closing&&name==='sub')add('_');
  }
  add(source.slice(last));
  return spans;
}
