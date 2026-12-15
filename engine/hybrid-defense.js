'use strict';
// Hybrid coordinator: bounded roster suitability × completed opponent-local tendencies. No live user input.
(function(root){
function hybridCoverage(weights,state,ledger,team,club){
 const copy=weights.map(x=>x.slice()),cl=(x,a,b)=>Math.max(a,Math.min(b,x));
 if(!state||![state.down,state.need,state.spot].every(Number.isFinite)||!club||!Array.isArray(club.roster)||!Array.isArray(club.depth))return copy;
 const starters=club.roster.filter(p=>p&&club.depth.includes(p.id)&&!(p.injury?.weeks>0));
 const rating=(positions,key)=>{const a=starters.filter(p=>positions.includes(p.pos)&&Number.isFinite(p.attrs?.[key])).map(p=>cl(p.attrs[key]-cl(Number.isFinite(p.fatigue)?p.fatigue:0,0,100)*.04,40,99));return a.length?{mean:a.reduce((s,x)=>s+x,0)/a.length,n:a.length}:null;};
 const rush=rating(['EDGE','DT'],'rush'),corners=rating(['CB'],'defense'),safety=rating(['S'],'defense'),backers=rating(['LB'],'defense');
 if(!rush||!corners||!safety||!backers)return copy;
 const bucket=(state.down>=3?'late':'early')+':'+(state.need<=4?'short':state.need>=9?'long':'medium')+':'+(state.spot>=80?'red':'field');
 const valid=(Array.isArray(ledger?.rows)?ledger.rows:[]).slice(-120).filter(x=>x&&x.team===team&&['pass','run','scramble'].includes(x.kind));
 let pass=0,deep=0,short=0,run=0,middle=0,loc=0,slow=0,timed=0,total=0;
 for(let i=0;i<valid.length;i++){const x=valid[i],w=Math.pow(.97,valid.length-i-1)*(x.bucket===bucket?1:.4);total+=w;
 if(x.kind==='run')run+=w;
 if(x.kind==='pass'&&Number.isFinite(x.depth)){pass+=w;deep+=w*Number(x.depth>=20);short+=w*Number(x.depth<9);}
 if(x.kind==='pass'&&['middle','outside'].includes(x.location)){loc+=w;middle+=w*Number(x.location==='middle');}
 if(x.kind==='pass'&&Number.isFinite(x.release)&&x.release>=0&&x.release<=8){timed+=w;slow+=w*Number(x.release>=2.8);}
 }
 const signal=(hits,n,prior)=>n<5?0:cl((hits+8*prior)/(n+8)-prior,-.4,.4)*Math.min(1,n/16);
 const tendency={deep:signal(deep,pass,.20),short:signal(short,pass,.50),run:signal(run,total,.43),middle:signal(middle,loc,.50),slow:signal(slow,timed,.35)};
 // Ratings are deliberately coarse: existing roster data has one defensive rating per position group.
 const strength=x=>cl((x.mean-76)/20,-1,1),R=strength(rush),C=strength(corners),S=strength(safety),L=strength(backers);
 const coefficients={
 'Cover 0 blitz':[.7,.3,0,0,'slow'],'Cover 1':[.35,.5,.15,0,'run'],'Cover 1 Robber':[.15,.4,.15,.3,'middle'],'Cover 2':[.10,.25,.40,.25,'short'],'Cover 2 Man':[.10,.55,.35,0,'deep'],'Cover 3':[.15,.2,.35,.30,'run'],'Cover 3 Sim Pressure':[.4,.1,.15,.35,'slow'],'Cover 4':[.05,.30,.55,.10,'deep'],'Cover 6':[.10,.30,.45,.15,'deep'],'Cover 9':[.10,.35,.35,.20,'deep'],'Tampa 2':[.05,.20,.35,.40,'middle']};
 return copy.map(([name,w])=>{const c=Object.hasOwn(coefficients,name)?coefficients[name]:null;if(!c||!Number.isFinite(w)||w<=0)return [name,w];const fit=c[0]*R+c[1]*C+c[2]*S+c[3]*L,interaction=Math.max(0,fit)*Math.max(0,tendency[c[4]]);return [name,w*cl(1+.10*fit+.12*interaction,.88,1.12)];});
}
function selfTest(){
 const weights=[['Cover 0 blitz',2],['Cover 4',3],['Unknown',1],['Cover 2',0]],state={down:3,need:10,spot:50},club=(r,c,s,l)=>({depth:['e','d','c','s','l'],roster:[{id:'e',pos:'EDGE',attrs:{rush:r}},{id:'d',pos:'DT',attrs:{rush:r}},{id:'c',pos:'CB',attrs:{defense:c}},{id:'s',pos:'S',attrs:{defense:s}},{id:'l',pos:'LB',attrs:{defense:l}}]});
 const rows=Array.from({length:40},(_,i)=>({team:'BUF',bucket:'late:long:field',kind:'pass',depth:25,release:3.2,location:'middle',snapId:String(i)})),ledger={rows};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),assert=(v,s)=>{if(!v)throw Error(s);};
 const neutral=club(76,76,76,76),rush=club(96,56,56,76),secondary=club(56,96,96,76),frozen=JSON.stringify({weights,state,ledger,secondary});
 assert(same(hybridCoverage(weights,state,ledger,'BUF',neutral),weights),'Neutral roster must preserve prior');
 const a=hybridCoverage(weights,state,ledger,'BUF',rush),b=hybridCoverage(weights,state,ledger,'BUF',secondary);
 assert(a[0][1]>b[0][1]&&b[1][1]>a[1][1],'Roster strengths must affect scheme fit');
 assert(b[1][1]>hybridCoverage(weights,state,ledger,'MIA',secondary)[1][1],'Opponent-local completed history must affect fit');
 assert(same(hybridCoverage(weights,state,ledger,'MIA',secondary),hybridCoverage(weights,state,{rows:[]},'MIA',secondary)),'Other teams cannot read private tendency evidence');
 assert(b[2][1]===1&&b[3][1]===0&&b.every(([n,v],i)=>n===weights[i][0]&&v>=weights[i][1]*.88-1e-9&&v<=weights[i][1]*1.12+1e-9),'Preserve call support and bounded weights');
 assert(same(hybridCoverage(weights,state,ledger,'BUF',null),weights),'Missing roster fallback');
 assert(JSON.stringify({weights,state,ledger,secondary})===frozen,'Inputs mutated');
 assert(same(hybridCoverage(weights,state,ledger,'BUF',secondary),b),'Determinism');
 return {neutral:true,rosterFit:true,localHistory:true,callSupport:true,fallback:true,immutability:true,determinism:true};
}
function tendencySnapshot(ledger,state,team){
 const out={deep:0,middle:0,short:0,n:0},cl=(x,a,b)=>Math.max(a,Math.min(b,x));
 if(!state||![state.down,state.need,state.spot].every(Number.isFinite)||typeof team!=='string'||!team)return out;
 const bucket=(state.down>=3?'late':'early')+':'+(state.need<=4?'short':state.need>=9?'long':'medium')+':'+(state.spot>=80?'red':'field'),seen=new Set();
 const rows=(Array.isArray(ledger?.rows)?ledger.rows:[]).slice(-120).filter(x=>x&&x.team===team&&x.kind==='pass'&&typeof x.snapId==='string'&&x.snapId.length>0&&['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','SCRAMBLE','QB RUN','HANDOFF','THROW AWAY'].includes(x.result??'COMPLETE')).reverse().filter(x=>{if(seen.has(x.snapId))return false;seen.add(x.snapId);return true;});
 let depth=0,deep=0,short=0,loc=0,mid=0;
 for(let i=0;i<rows.length;i++){const x=rows[i],w=Math.pow(.97,i)*(x.bucket===bucket?1:.35);if(Number.isFinite(x.depth)){depth+=w;deep+=w*Number(x.depth>=20);short+=w*Number(x.depth<9);}if(['middle','outside'].includes(x.location)){loc+=w;mid+=w*Number(x.location==='middle');}}
 const signal=(hits,n,prior)=>n<6?0:cl((hits+8*prior)/(n+8)-prior,-.4,.4)*Math.min(1,n/20);
 return {deep:signal(deep,depth,.20),middle:signal(mid,loc,.50),short:signal(short,depth,.50),n:rows.length};
}
const api=Object.freeze({hybridCoverage,selfTest,tendencySnapshot});if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PGHybridDefense=api;
})(typeof globalThis!=='undefined'?globalThis:this);
