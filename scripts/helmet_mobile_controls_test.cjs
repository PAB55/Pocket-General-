'use strict';
function verifyMobile(source){
const get=n=>{let a=source.split("\n"),i=a.findIndex(l=>l.startsWith("function "+n+"("));if(i<0)throw Error(n);let j=a[i].endsWith("}")?i:a.findIndex((l,k)=>k>i&&l==="}");return a.slice(i,j+1).join("\n")};
const {helmetMotion,helmetGesture,helmetViewportHeight,helmetCamera,helmetAssistState}=new Function(["helmetMotion","helmetGesture","helmetViewportHeight","helmetCamera","helmetAssistState"].map(get).join("\n")+";return {helmetMotion,helmetGesture,helmetViewportHeight,helmetCamera,helmetAssistState}")();
let checks=0;const check=(ok,m)=>{if(!ok)throw Error(m);checks++;};
for(const width of [320,375,390,430,600])for(const viewport of [568,667,740,844,932]){let h=helmetViewportHeight(width,viewport,true);check(h>=305&&h<=620,"bounded viewport");check(h===helmetViewportHeight(width,viewport,true),"stable viewport");}
check(helmetViewportHeight(1024,500,false)===460,"desktop unchanged");check(helmetViewportHeight(0,0,true)===460,"fallback");
for(const width of [320,390,430]){let start={pan:0,dragged:false};check(!helmetGesture(start,3,4,width).dragged,"small tap");let left=helmetGesture(start,-width*.5,0,width);check(left.dragged&&left.pan===24.5,"left pan");let right=helmetGesture(start,width*.5,0,width);check(right.dragged&&right.pan===-24.5,"right pan");check(helmetGesture({...start,dragged:true},0,0,width).dragged,"drag cannot become tap");check(helmetGesture(start,0,30,width).dragged,"vertical swipe cancels throw");check(helmetGesture({pan:20},-width,0,width).pan===24.5,"clamp");}
for(let i=0;i<60;i++){let t=(i+1)/30,q={x:2,z:-6},p={x:2.2,z:-5.2},m=helmetMotion(q,p,t);check(Math.abs(m.eye)<=.042001&&Math.abs(m.pitch)<=.008001,"bounded movement");check(JSON.stringify(m)===JSON.stringify(helmetMotion(q,p,t)),"repeatable");check(helmetMotion(q,p,t,true).eye===0&&helmetMotion(q,p,t,true).pitch===0,"reduced motion");let c=helmetCamera(q,0,420,460,m);check(c.eye>=1.887&&c.eye<=1.973,"camera height");}
check(helmetMotion({x:0,z:0},{x:0,z:0},1).eye===0,"stationary");check(source.includes("helmet=helmetPreferred;settleMobileQuality()"),"camera restored");check(source.includes("if(phase!=='film')helmetPreferred=helmet"),"film preference isolated");check(source.includes("if(next.dragged){touch=null;"),"drag cancelled");check(source.includes("if(!activeAnimation())draw()"),"no duplicate active redraw");check(source.includes("if(b.disabled!==disabled)b.disabled=disabled"),"visibility state guarded");for(const phase of ["pre","motion","live","choose","flight","yac","scramble","post","film","done"]){
 const off=helmetAssistState(false,phase,1);
 check(!off.scan&&!off.pocket,"All-22 assist stays hidden");
 const on=helmetAssistState(true,phase,1);
 check(on.scan===["pre","live"].includes(phase),"Scan only before and during a read");
 check(on.pocket===(["live","choose"].includes(phase)?"pressure":""),"Pocket feedback only on interactive read phases");
}
for(const [space,label] of [[1.99,"pressure"],[2,"tight"],[3.49,"tight"],[3.5,"clear"],[NaN,""]]){
 check(helmetAssistState(true,"live",space).pocket===label,"Same pocket thresholds as normal HUD");
}
const runReturn=new Function("helmet","phase","mobileGame","cv","window",get("returnToHelmetField")+";returnToHelmetField();");
for(const [view,stage,mobile,y,visibleTop,expected] of [
 [true,"pre",true,-114,0,[[0,-122]]],
 [true,"pre",true,3,0,[]],
 [true,"pre",true,3,20,[[0,-25]]],
 [false,"pre",true,-114,0,[]],
 [true,"pre",false,-114,0,[]],
 [true,"live",true,-114,0,[]],
 [true,"choose",true,-114,0,[]],
]){
 const calls=[];
 runReturn(view,stage,()=>mobile,{getBoundingClientRect:()=>({top:y})},{visualViewport:{offsetTop:visibleTop},scrollBy:(...args)=>calls.push(args)});
 check(JSON.stringify(calls)===JSON.stringify(expected),"Only restore a clipped mobile pre-snap helmet view");
}
check(source.includes("fn===next?()=>{fn();if(!isCampaign())returnToHelmetField();}:fn"),"Explicit Next Snap restores field after prep");
const scanButtons=Array.from(source.matchAll(/data-pan="(-?\d+)"/g),m=>Number(m[1]));
check(scanButtons.join(",")==="-17,0,17","Fixed left / center / right camera angles");
check(source.includes("if(helmet&&!hits.some(h=>h.i===i))"),"Keep blind receiver selection blocked");
check(source.includes("if(!helmetAssistState(helmet,phase).scan||physicsPending)return"),"Scan cannot fire outside a readable moment");
return {checks,scope:"Synthetic viewport and gesture tests; no device pixels or touch event dispatch."};
}
module.exports={verifyMobile};
if(require.main===module){const fs=require('node:fs'),path=require('node:path');console.log(verifyMobile(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));}
