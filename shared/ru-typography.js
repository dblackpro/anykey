/* Shared Russian typographic standard: prevent hanging short function words.
   Only display text is modified. No API payloads, user inputs, URLs or code. */
(function(){
"use strict";
const short="а|в|и|к|о|с|у|я|но|не|ни|да|что|как|чтоб|чем|до|за|из|на|об|от|по|ко|со|во|без|для|над|под|при|про|меж";
const lead=new RegExp("(^|[^\\p{L}\\p{N}_])("+short+")[ \\t]+(?=[\\p{L}\\p{N}«„“\"'(#—–])","giu");
const tail=new RegExp("(^|[^\\p{L}\\p{N}_])("+short+")[ \\t]+$","iu");
const particles=/([\p{L}\p{N}»”])[\t ]+(б|бы|ж|же|ль|ли)(?![\p{L}\p{N}_])/giu;
function protect(value, joinsInline=false){
 let out=String(value??"");const before=out;
 // The match consumes its left boundary, so repeat for chained particles/prepositions.
 for(let i=0;i<8;i++){const next=out.replace(lead,(_,prefix,word)=>prefix+word+"\u00a0").replace(particles,(_,word,particle)=>word+"\u00a0"+particle);if(next===out)break;out=next}
 if(joinsInline)out=out.replace(tail,(_,prefix,word)=>prefix+word+"\u00a0");
 return out===before?before:out;
}
const skip="script,style,pre,code,textarea,input,select,option,svg,math,noscript,[contenteditable=true],[data-no-typography]";
const inline="a,b,strong,em,i,small,span,mark,u,abbr,s,sub,sup";
function eligible(node){return node?.parentElement&&!node.parentElement.closest(skip)}
function hasInlineAfter(node){
 let next=node.nextSibling;
 while(next&&next.nodeType===8)next=next.nextSibling;
 return !!(next&&(next.nodeType===3&&/\S/.test(next.nodeValue||"") || next.nodeType===1&&next.matches(inline)&&/\S/.test(next.textContent||"")));
}
function apply(node){
 if(!node)return;
 if(node.nodeType===3){if(eligible(node)){let next=protect(node.nodeValue,hasInlineAfter(node));if(next!==node.nodeValue)node.nodeValue=next;}return}
 if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return;
 if(node.nodeType===1&&node.closest(skip))return;
 const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT,{acceptNode(n){return eligible(n)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});
 let txt;while(txt=walker.nextNode())apply(txt);
}
let observer;
function observe(root=document.body){
 if(!root)return;
 apply(root);if(observer)return;
 observer=new MutationObserver(records=>{for(const r of records){if(r.type==="characterData")apply(r.target);else{for(const n of r.addedNodes)apply(n);for(const n of r.addedNodes){if(n.previousSibling?.nodeType===3)apply(n.previousSibling)}}}});
 observer.observe(root,{childList:true,subtree:true,characterData:true});
}
window.RuTypography=Object.freeze({text:protect,apply,observe});
})();