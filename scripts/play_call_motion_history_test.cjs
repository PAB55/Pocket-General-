'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),src=fs.readFileSync(require.resolve('../index.html'),'utf8'),lines=src.split('\n');
function get(n){let i=lines.findIndex(x=>x.startsWith('function '+n+'('));assert(i>=0,n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((x,j)=>j>i&&x==='}')+1).join('\n')}
const unit=new Function(`let s=['FIX','2nd',8,34,3,'Cover 3',[[[-20,0],[-20,5]],[[-12,-1.5],[-12,6]],[[9,-1.5],[9,4]],[[20,0],[20,5]],[[4,-5],[4,0]]]],motionHome=[],motionTemplates=[],motionPending={inProgress:true},motionLog=[{player:1,label:'SLOT L',moved:[1]}],phase='pre',calledRun=null,aud=0,protection={},protectionChanged=false,passStyle='standard',hot={},scenarioInfo={},menu=[];
const role=()=> 'both',activeCoachRole=role,hasCoachControls=()=>true,coachCanAdjust=()=>true,coachMotionProtectionLegal=()=>true,coachPassCalls=['STICK'],routeSets={STICK:['slant','quickout','hitch','slant','check']},motionClone=a=>structuredClone(a),settlePreShift=()=>{},buildSim=()=>{},header=()=>{},preControls=()=>{},msg=()=>{},draw=()=>{},canProtect=()=>true,goal=()=>66,routeFor=(n,x,z)=>[[x,z],[x,z+5]],motionDestinationOptions=()=>[],settleFormation=()=>[],targets=()=>{},adjustButtons=x=>menu=x,queueControlsVisible=()=>{},motionLabel=()=> 'H',$=()=>({textContent:''});
${['resetMotionHome','showMotionDestinations','callSpecialPass','coachCallPass'].map(get).join('\n')}
return {callSpecialPass,coachCallPass,resetMotionHome,read:()=>({motionLog,motionHome,motionTemplates,motionPending,paths:s[6],passStyle}),menu:()=>{showMotionDestinations(1);return menu.map(x=>x[0])},shift:()=>{s[6][1][0][0]+=2;motionLog.push({player:1,label:'shift',moved:[1]})}};`)();
const old=structuredClone(unit.read().motionLog);
unit.coachCallPass('STICK');assert.deepEqual(unit.read().motionLog,old);assert.deepEqual(unit.read().motionHome,unit.read().paths.map(x=>x[0]));assert.equal(unit.read().motionPending,null);assert(!unit.menu().includes('RESET ALIGNMENT'));
unit.callSpecialPass('rpo');unit.callSpecialPass('screen');assert.deepEqual(unit.read().motionLog,old);assert(!unit.menu().includes('RESET ALIGNMENT'));
unit.shift();assert(unit.menu().includes('RESET ALIGNMENT'));unit.coachCallPass('STICK');assert.equal(unit.read().motionLog.length,2);assert(!unit.menu().includes('RESET ALIGNMENT'));unit.resetMotionHome();assert.deepEqual(unit.read().motionLog,[]);
unit.coachCallPass('STICK');unit.callSpecialPass('rpo');assert.deepEqual(unit.read().motionLog,[]);
assert.equal((src.match(/resetMotionHome\(true\)/g)||[]).length,2);
for(const n of ['setPersonnel','prep'])assert(get(n).includes('resetMotionHome()'));
console.log('Retain actual shift history on route-only calls, repeated calls, reset alignment availability after rebase; prep/personnel clear history.');
