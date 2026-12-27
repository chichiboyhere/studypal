import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {questionHtml} from '../src/lib/math-pilot/document.ts';

const q={id:'math-test',revisionId:'test-1',quality:'verified',stem:'Evaluate $x^2$.',instructions:null,
options:{a:'$1$',b:'$2$',c:'$3$',d:'$4$'},answer:'a',solution:'Using the formula: $x=1$ and $$f(x)=x^2$$.'};
const html=checked=>questionHtml(q,[],'a',checked,'YWJj');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
const flush=async()=>{await new Promise(resolve=>setImmediate(resolve));};
function harness({withSolution=true,hasMathError=false,failBundle=false,neverStart=false}={}){
 const text=html(withSolution?'a':undefined);
 const script=text.match(/<script>([\s\S]*?)<\/script>/)[1];
 const attr={pending:'true',busy:'true'},warning={textContent:''},heights=[],events={},timers=new Map();
 const math=(width)=>{const set=new Set();const attrs={};return {set,attrs,
   querySelector:()=>({getBoundingClientRect:()=>({width})}),
   scrollWidth:width,getBoundingClientRect:()=>({width}),
   classList:{toggle:(name,on)=>on?set.add(name):set.delete(name)},
   setAttribute:(name,value)=>{attrs[name]=value;},removeAttribute:name=>delete attrs[name]}};
 const wide=math(800),short=math(90),solutionBody={clientWidth:280,querySelectorAll:()=>[wide,short]};
 const content={
   querySelector:selector=>selector==='.solution-body'?(withSolution?solutionBody:null):(hasMathError?{}:null),
   setAttribute:(_name,v)=>{attr.busy=v;},getBoundingClientRect:()=>({height:420})
 };
 const rendering=deferred();let context,id=0;
 const document={
  getElementById:id=>id==='content'?content:warning,
  body:{setAttribute:(_name,value)=>{attr.pending=value;}},
  querySelectorAll:()=>[],addEventListener:()=>{},createElement:()=>({}),
  head:{appendChild:()=>{
   if(failBundle)throw new Error('Bundle failed');
   if(neverStart)return;
   context.MathJax.startup.defaultReady=()=>{context.MathJax.startup.promise=Promise.resolve()};
   context.MathJax.typesetPromise=()=>rendering.promise;
   context.MathJax.startup.ready();
  }}
 };
 context={document,TextDecoder,Uint8Array,atob,
  ReactNativeWebView:{postMessage:msg=>heights.push(JSON.parse(msg).height)},
  addEventListener:(name,fn)=>{events[name]=fn;},
  setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id;},
  clearTimeout:timer=>timers.delete(timer)
 };
 context.window=context;
 runInNewContext(script,context);
 return {text,attr,warning,heights,wide,short,solutionBody,rendering,events,timers};
}
test('initial HTML hides raw LaTeX before any bundle can execute, with a loading status',()=>{
 const h=html('a');
 assert.match(h,/body\[data-math-pending="true"\] #content\{visibility:hidden\}/);
 assert.match(h,/<body data-math-pending="true">/);
 assert.match(h,/Preparing mathematical notation/);
 assert.match(h,/aria-busy="true"/);
});
test('pending typeset stays hidden, completion reveals only after fitting math and measuring final height',async()=>{
 const h=harness();await flush();
 assert.equal(h.attr.pending,'true');assert.equal(h.attr.busy,'true');assert.equal(h.heights.at(-1),120);
 h.rendering.resolve();await flush();
 assert.equal(h.attr.pending,'false');assert.equal(h.attr.busy,'false');assert.equal(h.heights.at(-1),428);
 assert.ok(h.wide.set.has('math-wide'));assert.ok(!h.short.set.has('math-wide'));assert.equal(h.timers.size,0);
});
test('wide formula class is reapplied or removed when available width changes',async()=>{
 const h=harness();h.rendering.resolve();await flush();
 assert.ok(h.wide.set.has('math-wide'));assert.equal(h.wide.attrs.tabindex,'0');
 h.solutionBody.clientWidth=1000;h.events.resize();
 assert.ok(!h.wide.set.has('math-wide'));assert.equal(h.wide.attrs.tabindex,undefined);
 h.solutionBody.clientWidth=250;h.events.resize();assert.ok(h.wide.set.has('math-wide'));
});
test('render rejection and MathJax error nodes reveal readable fallback with a warning',async()=>{
 const h=harness();await flush();h.rendering.reject(new Error('typeset failed'));await flush();
 assert.equal(h.attr.pending,'false');assert.match(h.warning.textContent,/could not be typeset/);
 const e=harness({hasMathError:true});e.rendering.resolve();await flush();
 assert.equal(e.attr.pending,'false');assert.match(e.warning.textContent,/could not be typeset/);
});
test('stuck startup has an 8-second watchdog; throwing bundle also falls back',()=>{
 const h=harness({neverStart:true});
 assert.equal(h.attr.pending,'true');assert.equal(h.timers.size,1);
 const t=[...h.timers.values()][0];assert.equal(t.ms,8000);t.fn();
 assert.equal(h.attr.pending,'false');assert.match(h.warning.textContent,/could not be typeset/);
 const e=harness({failBundle:true});assert.equal(e.attr.pending,'false');assert.match(e.warning.textContent,/could not be typeset/);
});
test('solution scroll styling bounds the card without scaling or clipping normal notation',()=>{
 const h=html('a');
 assert.match(h,/class="solution-body"/);
 assert.match(h,/\.solution-body\{[^}]*max-width:100%;[^}]*overflow-x:auto/);
 assert.match(h,/\.solution-body mjx-container\[jax="SVG"\]\.math-wide\{[^}]*width:100%!important;[^}]*overflow-x:auto!important;[^}]*text-align:left!important/);
 assert.match(h,/\.math-wide>svg\{max-width:none!important/);
 assert.ok(!html(undefined).includes('class="solution-body"'));
});
test('question-only render completes with no solution container',async()=>{
 const h=harness({withSolution:false});h.rendering.resolve();await flush();
 assert.equal(h.attr.pending,'false');assert.equal(h.warning.textContent,'');
});
