'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{let i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);if(a[i].endsWith('}'))return a[i];return a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const catchAt=new Function('difficulty','const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,snapCalibration=null,scenarioInfo={},camp=null,isCampaign=()=>false,calibrationTeam=()=>null;'+get('receiverCatchChance')+';return receiverCatchChance');
 let cases=0;for(const sep of [0,.5,1,2,3,4,8])for(const reach of [0,.5,1,1.4])for(const hands of [65,75,90]){
  const args=[sep,reach,3,hands,0,false,15],c=catchAt(1.13)(...args),p=catchAt(1)(...args),r=catchAt(.87)(...args);
  assert(c<=p&&p<=r&&c>=.10&&r<=.985);cases++;
 }
 const c=catchAt(1.13);assert(c(3.5,.5,3,75,0,false)>c(1,.5,3,75,0,false));assert(c(2,.4,3,75,0,false)>c(2,1.4,3,75,0,false));assert(c(2,.5,3,90,0,false)>c(2,.5,3,65,0,false));
 const q=new Function(get('chooseMobileDensity')+';return chooseMobileDensity')();
 assert.deepEqual(q(2,0,10,200,8),{cap:2,stable:0});
 assert.deepEqual(q(2,0,60,900,15),{cap:1.75,stable:0});
 assert.deepEqual(q(1.25,0,60,900,15),{cap:1.25,stable:0});
 assert.deepEqual(q(2,0,60,300,0),{cap:2,stable:1});
 assert.deepEqual(q(2,1,60,300,0),{cap:2.25,stable:0});
 assert.deepEqual(q(2.5,1,60,300,0),{cap:2.5,stable:0});
 assert.deepEqual(q(2,1,60,600,2),{cap:2,stable:0});
 const cap=new Function(get('liveResolutionCap')+';return liveResolutionCap')();
 assert.equal(cap(true,2.5,'low'),1.5);assert.equal(cap(true,1.25,'low'),1.25);
 assert.equal(cap(true,2.5,'auto'),2.5);assert.equal(cap(false,2.5,'low'),3);
 assert.match(s,/function prep\(\)\{[^}]*settleMobileQuality\(\)/);
 assert(s.includes('captureActiveDraw(now-drawStarted,phase)'));
 return {difficultyCases:cases,qualityCases:11};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
