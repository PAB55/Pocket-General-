'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function verify(s,worker,createLab,createMixedLab){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const trait=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['deepCount','manScheme','opponentDefensiveTraits'].map(get).join('\n')+';return opponentDefensiveTraits')();
 const positions=['EDGE','EDGE','DT','DT','LB','LB','LB','CB','CB','S','S'],club={depth:positions.map((_,i)=>String(i)),roster:positions.map((pos,i)=>({id:String(i),pos,attrs:{defense:75+i}}))};
 for(const [scheme,n] of [['Cover 3',4],['Cover 0 blitz',6],['Cover 2 Man',4]]){const t=trait(club,scheme,n,11-n);assert.equal(t.ru.length,n);assert.equal(t.cv.length,11-n);assert.equal(new Set(t.ru.concat(t.cv).map(p=>p.id)).size,11);}
 assert.equal(trait(null,'Cover 3',4,7),null);const neutral=trait(club,'Cover 3',4,7),lab=createLab(s,worker),q=lab.scenario('rating-test',true),v=lab.input(q,'Cover 3'),base=worker.calculateSimulation(v);
 const rated=worker.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,defensiveTraits:{ru:neutral.ru.map(p=>({...p,rating:99})),cv:neutral.cv.map(p=>({...p,rating:99}))}}});
 assert(JSON.stringify(base.sim)!==JSON.stringify(rated.sim));
 const mixed=createMixedLab(s,worker,createLab),p={normal:{'DUO':{mean:3,n:100},balanced:{mean:-3,n:100}}};assert(mixed.familyRate({context:'normal'},p)<=.55+1e-9);assert(mixed.familyRate({context:'long'},{} )===.22);
 return {passed:true,uniqueAssignments:true,individualPhysics:true,runRateBound:true};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab,require('./mixed_physics_self_play.cjs').createMixedLab));}
