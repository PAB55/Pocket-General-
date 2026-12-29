'use strict';
// The running stride must be visible in the standard field view. The uniform block used to cover
// nearly the whole leg, so players looked like sliding pieces even though their feet were moving.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../engine/tactical-locomotion.js');
const lines=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').split('\n');
const at=name=>lines.findIndex(x=>x.startsWith(name));
const source=lines.slice(at('function tacticalEventVisual('),at('let receiverTags')).join('\n');
const noop=()=>{};
let blocks=[],strokes=[],body=null,offset=[0,0],stack=[],from=null,to=null;
const art=new Proxy({createLinearGradient:()=>({addColorStop:noop}),roundRect:(x,y,w,h)=>blocks.push(y+h)},{get:(o,k)=>k in o?o[k]:noop});
const paint=new Proxy({save(){stack.push(offset.slice());},restore(){offset=stack.pop();},translate(x,y){offset[0]+=x;offset[1]+=y;},
 moveTo(x,y){from=[x,y];},lineTo(x,y){to=[x,y];},stroke(){if(from&&to)strokes.push({from,to,width:paint.lineWidth});from=to=null;},
 drawImage(){body=offset[1];}},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>{o[k]=v;return true;}});
const r=9.2,project=p=>({x:p.x*10,y:-p.z*10});
const draw=new Function('gpuLayers','document','window','project','P','cl','dist','spriteGroundGait','const gpuFrameActive=true;let calledRun=false,frameCarryPalm=null;'+source+';return tacticalSprite;')(
 {batch:{ctx:paint}},{createElement:()=>({getContext:()=>art})},{PGTacticalLocomotion:L},project,(x,z)=>({x,z}),(v,a,b)=>Math.max(a,Math.min(b,v)),(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),true);
function feet(lift,extra={}){
 strokes=[];offset=[0,0];const p={x:0,z:0};
 const lock={phase:.2,feet:[{x:-.2,z:-.3,y:.065},{x:.2,z:.3,y:.065+lift}]};
 draw(0,0,r,false,null,'WR',{run:1,plant:0,cycle:0,heading:{x:0,z:1},tactical:{x:0,z:1,yaw:0,travel:3,brace:0,pace:7,gait:.2,vx:0,vz:7,footLock:lock},...extra},null,p);
 // Each leg draws hip-knee and knee-foot twice; the edge stroke of the lower leg ends at the foot.
 const legs=strokes.filter(s=>s.width===4.1);assert.equal(legs.length,4);
 return {hip:legs[0].from[1],planted:legs[1].to,swing:legs[3].to};
}
const down=feet(0),up=feet(.17);
// Drawing must not move a planted foot off its real spot on the field.
assert(Math.abs(down.planted[0]+2)<1e-9&&Math.abs(down.planted[1]-3)<1e-9,'Planted foot left its ground anchor');
assert.deepEqual(up.planted,down.planted,'Lifting one foot moved the planted foot');
const raised=down.swing[1]-up.swing[1];
assert(raised>=3.5,'Raised foot is too low to see: '+raised);
const hem=Math.max(...blocks)+body,leg=down.planted[1]-hem;
assert(leg>=5,'Uniform still covers the legs: '+leg);
assert(down.hip<=hem+.5,'Gap between the hips and the legs: '+(down.hip-hem));
console.log({visibleLeg:+leg.toFixed(2),raisedFoot:+raised.toFixed(2)});
