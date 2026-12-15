'use strict';
const assert=require('node:assert/strict'),{train,examples}=require('./train_tracking_experts.cjs');
function verify(){
 const positions=['QB','WR','WR','TE','WR','RB','C','G','T','G','T','DE','DT','DT','DE','CB','CB','LB','LB','CB','S','S'],rows=[];
 for(let g=0;g<5;g++)for(let p=0;p<3;p++){const frames=Array.from({length:26},(_,j)=>positions.flatMap((_,k)=>[(k%6-3)*4+j*.05+(j*j*.001)*(k%2?1:-1),Math.floor(k/6)*4+j*.1+j*j*.006]));rows.push({id:'BDB2025:'+(2022090100+g)+':'+p,rush:4,coverage:'Cover 3',tracking:{hz:10,positions,frames}})}
 const ex=examples(rows),first=ex[0];assert(first.x.every(Number.isFinite));assert(first.y.every(Number.isFinite));
 const copy=JSON.parse(JSON.stringify(rows[0]));copy.tracking.frames[4][0]+=1;const changed=examples([copy])[0];assert.deepEqual(first.x,changed.x);assert.notDeepEqual(first.y,changed.y);
 const m=train(rows,{minTrain:1,minTest:1});assert.equal(m.trainGames.length,4);assert.equal(m.testGames.length,1);assert(m.trainGames.every(g=>!m.testGames.includes(g)));assert(Object.keys(m.models).includes('CB')&&Object.keys(m.models).includes('S')&&Object.keys(m.models).includes('OL'));
 assert(Object.values(m.models).every(v=>v.weights.every(w=>w.every(Number.isFinite))));assert.throws(()=>train(rows.slice(0,1)));return {examples:ex.length,roles:Object.keys(m.models),checks:8,syntheticOnly:true};
}
module.exports=verify;if(require.main===module)console.log(verify());
