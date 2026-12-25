'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function get(name){const start=source.indexOf('function '+name+'('),begin=source.indexOf('{',start);assert(start>=0);let depth=0;for(let i=begin;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);}throw Error(name);}
const create=new Function('cfg',`
 let {phase,mode,role,tracking,extra,style}=cfg,protection={extra},passStyle=style,scenarioInfo={tracking},calls=0;
 const hasCoachControls=()=>['coach','dynasty'].includes(mode),activeCoachRole=()=>role;
 ${['coachCanAdjust','coachMotionProtectionLegal','coachAdjustment'].map(get).join('\n')}
 return {allowed:coachCanAdjust,legal:coachMotionProtectionLegal,invoke:()=>{coachAdjustment(()=>calls++)();return calls;}};
`);
let count=0;
for(const phase of ['pre','motion','live','choose','post'])for(const mode of ['daily','coach','dynasty','season'])for(const role of ['qb','coach','both'])for(const tracking of [false,true]){
 const h=create({phase,mode,role,tracking,extra:0,style:'standard'}),allowed=phase==='pre'&&['coach','dynasty'].includes(mode)&&role!=='qb'&&!tracking;
 assert.equal(h.allowed(),allowed);assert.equal(h.invoke(),+allowed);count+=2;
}
const points=(rb,te)=>[[-20,0],[-8,-1.5],te,[20,0],rb];
for(let extra=0;extra<=2;extra++)for(const style of ['standard','chip','fake','screen','rpo']){
 const h=create({phase:'pre',mode:'coach',role:'both',tracking:false,extra,style});
 assert(h.legal(points([5,-5],[8,-1.5])));
 assert.equal(h.legal(points([15,-5],[8,-1.5])),extra===0&&style==='standard');
 assert.equal(h.legal(points([5,0],[8,-1.5])),extra===0&&style==='standard');
 assert.equal(h.legal(points([5,-5],[16,-1.5])),extra!==2);
 assert.equal(h.legal(points([5,-5],[8,1])),extra!==2);
 assert.equal(h.legal(null),false);count+=6;
}
console.log({assertions:count,scope:'extracted ownership and protection alignment guards'});
