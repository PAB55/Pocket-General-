'use strict';
const fs=require('fs'),assert=require('node:assert/strict');
function load(file){
 const s=fs.readFileSync(require.resolve(file),'utf8'),a=s.indexOf('function tackleContact('),b=s.indexOf('\n}',a);
 return new Function('const difficulty=1.13,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),noise=()=>0;'+s.slice(a,b+2)+';return tackleContact;')();
}
for(const file of ['../index.html','../engine/simulation-worker.js']){
 const tackle=load(file),dt=1/60,carrier={x:0,z:0,vx:0,vz:8},def={x:0,z:.7,vx:0,vz:0},contacts=[.10,0],ctx={designed:true,attempts:{},cooldown:{},time:1,broken:0,power:75},actors=[];
 assert.equal(tackle(carrier,[def],contacts,dt,null,ctx,actors),false);assert.equal(ctx.broken,1);assert.equal(ctx.cooldown[0],1.38);
 def.z=.4;ctx.time=1+dt;
 assert.equal(tackle(carrier,[def],contacts,dt,null,ctx,actors),false,'immediate-contact path must not rewrap recovering defender');assert.deepEqual(actors,[]);
 const second={x:0,z:.4,vx:0,vz:0};
 assert.equal(tackle(carrier,[def,second],contacts,dt,null,ctx,actors),true);assert.deepEqual(actors,[1],'other defenders still tackle');
 actors.length=0;contacts[0]=0;ctx.time=1.38;
 assert.equal(tackle(carrier,[def],contacts,dt,null,ctx,actors),true);assert.deepEqual(actors,[0],'ordinary immediate wrap works after original recovery window');
 assert.equal(tackle(carrier,[def],[0],dt,null,null,[]),true,'non-run contact unchanged');
}
console.log('Broken wrap: same recovering defender cannot shortcut cooldown; independent defenders, expiry, ordinary post-catch contact remain intact in main and worker.');
const worker=require('../engine/simulation-worker'),cases=require('./fixtures/broken-wrap-cooldown.json');
for(const [id,gain] of [['0',1],['42',9],['243',5]]){
 const fixture=cases[id],r=worker.calculateSimulation(fixture.input,{kind:'render-run-timeline'});
 assert.equal(r.play.result,'HANDOFF');assert.equal(r.play.gain,gain);
 assert.equal(r.limit>=fixture.browser.end,true);
 for(const t of r.events.filter(e=>e.kind==='tackle'))assert(!r.events.some(e=>e.kind==='broken'&&e.defender===t.defender&&t.at-e.at>=0&&t.at-e.at<.38-1e-9));
 if(id!=='0')assert(r.play.brokenTackles>0&&gain>fixture.browser.gain);
}
console.log('Actual captured BAL toss and HOU outside-zone runs continue until legal contact; unaffected BUF interior run unchanged.');
