import type { Letter, Question, Asset } from './contract';
const LETTERS=['a','b','c','d'] as const;
// Never interpolate untrusted HTML, CSS, URLs or JavaScript. Only these bare
// formatting tags are copied; everything else is text. Limited known entities
// are decoded (and then escaped again) without invoking an HTML parser.
const escape=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const entities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',times:'×',divide:'÷',minus:'−',deg:'°',le:'≤',ge:'≥',pi:'π',radic:'√'};
function decode(v:string){return v.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi,(original,key:string)=>{
  if(key[0]==='#'){const n=key[1]?.toLowerCase()==='x'?parseInt(key.slice(2),16):parseInt(key.slice(1),10);return n>31&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):original;}
  return entities[key.toLowerCase()]??original;
});}
export function safeRichText(v:string):string{
  return v.split(/(<\/?(?:b|strong|i|em|u|sup|sub)\s*>|<br\s*\/?>)/gi).map(token=>{
    const m=token.match(/^<(\/?)(b|strong|i|em|u|sup|sub)\s*>$/i);
    if(m)return '<'+m[1]+m[2].toLowerCase()+'>';
    if(/^<br\s*\/?>$/i.test(token))return '<br>';
    return escape(decode(token));
  }).join('');
}
export type Diagram = Asset&{base64:string};
// Pure presentation shape, shared by Mathematics, Physics and Chemistry.
type RenderQuestion = Pick<Question,'instructions'|'stem'|'options'|'answer'|'solution'|'quality'>;
export function questionHtml(q:RenderQuestion,diagrams:Diagram[],selected:Letter|undefined,checked:Letter|undefined,bundleBase64:string, enableChemistry=false):string{
  // The only script source is the build-time bundle and fixed application JS.
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(bundleBase64))throw new Error('Invalid local MathJax bundle');
  const images=diagrams.map(a=>{
    if(!['image/png','image/jpeg'].includes(a.mime)||!/^[A-Za-z0-9+/]+={0,2}$/.test(a.base64))throw new Error('Invalid diagram');
    return '<figure><img alt="Question diagram" src="data:'+a.mime+';base64,'+a.base64+'" width="'+a.width+'" height="'+a.height+'"></figure>';
  }).join('');
  const options=LETTERS.map(l=>{
    const cls=[l===selected?'selected':'',checked&&l===q.answer?'correct':'',checked&&l===checked&&l!==q.answer?'wrong':''].join(' ');
    return '<button type="button" data-letter="'+l+'" class="choice '+cls+'" role="radio" aria-checked="'+(l===selected)+'" '+(checked?'disabled':'')+'><span class="letter">'+l.toUpperCase()+'</span><span class="optionText">'+safeRichText(q.options[l])+'</span></button>';
  }).join('');
  const solution=checked?'<section class="solution '+(checked===q.answer?'correct':'wrong')+'"><strong>'+(checked===q.answer?'Correct!':'Correct answer: '+q.answer.toUpperCase())+'</strong><h3>Explanation</h3><div class="solution-body">'+safeRichText(q.solution)+'</div>'+(q.quality==='provisional'?'<small>AI-assisted explanation awaiting tutor verification.</small>':'')+'</section>':'';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none';">
<style>
*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent;color:#0f172a;font:16px/1.55 system-ui,sans-serif}#content{padding:1px 0 4px;overflow-wrap:anywhere}.instructions{color:#64748b;font-size:14px;white-space:pre-wrap;margin-bottom:10px}.stem{font-size:19px;font-weight:600;white-space:pre-wrap;margin-bottom:12px}figure{margin:10px 0 16px;text-align:center}img{max-width:100%;height:auto;max-height:500px;object-fit:contain}button.choice{width:100%;display:flex;align-items:center;gap:10px;text-align:left;font:inherit;color:inherit;padding:12px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;margin:0 0 9px;white-space:pre-wrap;overflow-wrap:anywhere}.choice:disabled{opacity:1}.letter{display:flex;align-items:center;justify-content:center;width:32px;height:32px;flex:none;border-radius:50%;background:#e2e8f0;font-weight:700}.optionText{min-width:0;flex:1}.selected{border-color:#1e40af!important;background:#eff6ff!important}.selected .letter{background:#1e40af;color:white}.correct{border-color:#16a34a!important;background:#f0fdf4!important}.wrong{border-color:#dc2626!important;background:#fef2f2!important}.solution{width:100%;max-width:100%;min-width:0;margin-top:10px;padding:12px;border:1px solid;border-radius:12px;white-space:pre-wrap;font-size:15px}.solution h3{margin:8px 0;font-size:15px}.solution small{display:block;margin-top:8px;color:#64748b}mjx-container{max-width:100%;overflow-x:auto;overflow-y:hidden}mjx-container[display="true"]{margin:8px 0!important}#renderWarning{color:#92400e;font-size:13px}a{pointer-events:none}

/* Keep the raw LaTeX out of sight while still allowing MathJax to measure it. */
body[data-math-pending="true"] #content{visibility:hidden}
#mathLoading{display:none;position:absolute;top:0;left:0;right:0;padding:18px 8px;text-align:center;color:#64748b;font-size:14px;line-height:1.6}
body[data-math-pending="true"] #mathLoading{display:block}
.solution-body{display:block;width:100%;max-width:100%;min-width:0;overflow-x:auto;overflow-y:auto;overflow-wrap:anywhere}
.solution-body mjx-container[jax="SVG"]>svg{max-width:none!important}
.solution-body mjx-container[jax="SVG"][display="true"]{display:block;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden}
.solution-body mjx-container[jax="SVG"].math-wide{display:block!important;box-sizing:border-box;width:100%!important;max-width:100%!important;min-width:0!important;overflow-x:auto!important;overflow-y:hidden!important;white-space:nowrap;text-align:left!important;padding-bottom:4px;margin:6px 0!important;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
/* Keep the SVG at its natural rendered dimensions inside the scroll area. */
.solution-body mjx-container[jax="SVG"].math-wide>svg{max-width:none!important;flex-shrink:0}
</style></head><body data-math-pending="true"><div id="mathLoading" role="status" aria-live="polite">Preparing mathematical notation…</div><main id="content" aria-busy="true">${q.instructions?.trim()?'<div class="instructions">'+safeRichText(q.instructions)+'</div>':''}<div class="stem">${safeRichText(q.stem)}</div>${images}<div role="radiogroup" aria-label="Answer options">${options}</div>${solution}<div id="renderWarning" role="status"></div></main>
<script>
(function(){
 const content=document.getElementById('content');
 const send=(value)=>window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(value));
 let pending=true,layoutWidth=-1;
 const solutionBody=content.querySelector('.solution-body');
 function height(){send({type:'height',height:pending?120:Math.ceil(content.getBoundingClientRect().height)+8});}
 // MathJax SVG output sometimes uses an inline container and sometimes a
 // centered display block. An oversized centered equation can overflow on the
 // left as well as the right; switch only wide solution equations to left-
 // aligned, independently scrollable blocks. Recheck after screen-width changes.
 function fitSolutionMath(force){
   if(!solutionBody)return;
   const width=solutionBody.clientWidth;
   if(width<=0||(!force&&width===layoutWidth))return;
   layoutWidth=width;
   solutionBody.querySelectorAll('mjx-container[jax="SVG"]').forEach(math=>{
     const svg=math.querySelector('svg');
     if(!svg)return;
     const wide=Math.max(svg.getBoundingClientRect().width,math.scrollWidth,math.getBoundingClientRect().width)>width+1;
     math.classList.toggle('math-wide',wide);
     if(wide)math.setAttribute('tabindex','0');
     else math.removeAttribute('tabindex');
   });
 }
 window.chooseOption=function(letter){document.querySelectorAll('button.choice').forEach(b=>{const yes=b.dataset.letter===letter;b.classList.toggle('selected',yes);b.setAttribute('aria-checked',String(yes));});};
 document.querySelectorAll('button.choice').forEach(b=>b.addEventListener('click',()=>{if(b.disabled)return;window.chooseOption(b.dataset.letter);send({type:'choose',letter:b.dataset.letter});}));
 document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(!pending)fitSolutionMath(false);height();}).observe(content);
 window.addEventListener('resize',()=>{if(!pending)fitSolutionMath(false);height();});
 window.addEventListener('load',height);height();
 let watchdog;
 function finish(warning){
   clearTimeout(watchdog);
   // Layout is measured before revealing the card, preventing a first-frame
   // flash of either raw TeX or an overflowing solution.
   try{fitSolutionMath(true);}catch(e){/* The bounded solution body is a CSS fallback. */}
   document.getElementById('renderWarning').textContent=warning||'';
   pending=false;
   document.body.setAttribute('data-math-pending','false');
   content.setAttribute('aria-busy','false');
   height();
 }
 function failed(){finish('Some notation could not be typeset. Original text is shown where possible.');}
 // If MathJax startup hangs, reveal the original content with an explanation
 // instead of leaving the student on an indefinite loading screen.
 watchdog=setTimeout(failed,8000);
 window.MathJax={tex:{packages:['base','ams'${enableChemistry?",'mhchem'":""}],inlineMath:[['$','$'],['\\\\(','\\\\)']],displayMath:[['$$','$$'],['\\\\[','\\\\]']],processEscapes:true,maxBuffer:5120,maxMacros:1000},svg:{fontCache:'none'},options:{enableMenu:false},startup:{typeset:false,ready:()=>{try{MathJax.startup.defaultReady();MathJax.startup.promise.then(()=>MathJax.typesetPromise([content])).then(()=>{if(content.querySelector('mjx-merror,[data-mml-node="merror"]'))failed();else finish('');}).catch(failed);}catch(e){failed();}}}};
 try{const script=document.createElement('script');script.text=new TextDecoder().decode(Uint8Array.from(atob('${bundleBase64}'),c=>c.charCodeAt(0)));document.head.appendChild(script);}catch(e){failed();}

})();
</script></body></html>`;
}
