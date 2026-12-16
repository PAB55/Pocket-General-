'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const rule=s.match(/^function fieldReview4K\(.*$/m)[0];
const can=new Function(rule+';return fieldReview4K')();
for(const phase of ['pre','live','choose','flight','motion','yac','scramble'])assert.equal(can(true,phase,false),false);
for(const phase of ['film','post','done']){assert(can(true,phase,false));assert(!can(true,phase,true));assert(!can(false,phase,false));}
const fn=s.slice(s.indexOf('function drawRegulationGoalpost('),s.indexOf('let sideStadiumCache='));
const draw=new Function('const P=(x,z)=>({x,z}),project=p=>({x:3*p.x,y:100,k:1,visible:true});'+fn+';return drawRegulationGoalpost')();
const segments=[],ctx={lineWidth:1,save(){},restore(){},beginPath(){},moveTo(x,y){this.pos=[x,y]},lineTo(x,y){segments.push([this.pos,[x,y]])},stroke(){},fillRect(){}};
draw(ctx,1,0,10);
const [a,b]=segments[1];
assert.equal(b[0]-a[0],18.5);
assert.equal(a[1],b[1]);
assert(segments[2][1][1]<segments[2][0][1]);
draw(ctx,11,0,10);assert.equal(segments.length,4);
assert(s.includes('<option value="broadcast">Broadcast · NFL-style field</option><option value="read">'));
assert(s.includes("if(readStore('pg-fieldstyle-v1',{}).mode==='read')"));
console.log({reviewOnly4K:true,broadcastDefault:true,goalpostSpanFeet:18.5});
