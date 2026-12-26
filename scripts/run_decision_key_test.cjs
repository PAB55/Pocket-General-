'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),s=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function get(name){const i=s.indexOf('function '+name+'('),j=s.indexOf('{',i);let n=0;for(let k=j;k<s.length;k++){if(s[k]==='{')n++;if(s[k]==='}'&&--n===0)return s.slice(i,k+1);}throw Error(name);}
const api=new Function(['optionReadEdge','runDecisionKey'].map(get).join('\n')+';return runDecisionKey;')();
const initial={ru:[{x:-6,z:1},{x:-2,z:1},{x:1,z:1},{x:5,z:1}]},current={ru:[{x:-1,z:-1},{x:-8,z:2},{x:9,z:2},{x:1,z:-1}]};let cases=0;
for(const name of ['ZONE READ','POWER READ'])for(const dir of [-1,1])for(const phase of ['live','choose']){
 const edge=dir>0?0:3,call={name,dir,option:true,readEdge:edge},q=api(call,phase,phase==='live'?{kind:'option'}:null,initial,current);
 assert.equal(q.edge,edge);assert.strictEqual(q.actor,current.ru[edge]);assert.deepEqual(Object.keys(q),['edge','actor']);cases++;
 for(const invalid of ['pre','film','post','yac','scramble'])assert.equal(api(call,invalid,{kind:'option'},initial,current),null);
 assert.equal(api({...call,option:false},phase,{kind:'option'},initial,current),null);
 assert.equal(api(call,'live',{kind:'handoff'},initial,current),null);
 assert.equal(api({...call,readEdge:99},'choose',null,initial,current),null);
}
console.log({cases,scope:'actual initial edge identity retained at live/frozen mesh; no answer or future position'});
