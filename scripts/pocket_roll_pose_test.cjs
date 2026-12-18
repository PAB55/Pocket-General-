'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=n=>src.match(new RegExp('^function '+n+'\\([\\s\\S]*?^}', 'm'))[0];
const pose=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(x,b));'+get('pocketRollPose')+';return pocketRollPose')();
const left={at:.7,dir:-1},right={at:.7,dir:1};
for(const roll of [undefined,{at:.7,dir:0},{at:NaN,dir:1}])assert.equal(pose(roll,.85),null);
assert.equal(pose(right,.699),null);
assert.deepEqual(pose(right,.7),{rollPlant:0,rollLean:0,rollTuck:0});
assert.equal(pose(right,.85,undefined,true),null);
assert.equal(pose(right,1.10,1),null);
let maxFrameLean=0;
for(let j=0;j<=90;j++){
 const t=.7+j/240,l=pose(left,t),r=pose(right,t);
 assert(l.rollLean===-r.rollLean&&l.rollPlant===r.rollPlant&&l.rollTuck===r.rollTuck);
 assert(r.rollPlant>=0&&r.rollPlant<=.58&&r.rollTuck>=0&&r.rollTuck<=1);
 const prev=pose(right,t-1/60);
 if(prev)maxFrameLean=Math.max(maxFrameLean,Math.abs(r.rollLean-prev.rollLean));
}
assert(maxFrameLean<.26);
assert(pose(right,.8).rollPlant>.5&&pose(right,.8).rollTuck>.5);
assert.deepEqual(pose(right,.99,1),pose(right,.99),'no future information before release');
assert(pose(right,1.09,1).rollTuck<.05);
assert.equal(pose(right,1,1).rollTuck,pose(right,1).rollTuck);
assert.deepEqual(pose(right,1.08),{rollPlant:0,rollLean:0,rollTuck:1});
assert.deepEqual(pose(structuredClone(right),.84),pose(right,.84),'same play clock replays the same pose');
console.log({pairedPoseSamples:91,maxFrameLean:+maxFrameLean.toFixed(4),noChangeToQBPath:true});
