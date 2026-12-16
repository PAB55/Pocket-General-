'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const start=html.indexOf('function runMenu(){'),end=html.indexOf('function callRunBall(',start);
assert.ok(start>=0&&end>start,'Expected production run-menu function');
assert.match(html, /\['RUN BALL',runMenu\]/, 'Season control must call the production run menu');
const app=new Function('assert',`
let phase='pre', campaign=true, open=false, buttons=[], call=null;
const isCampaign=()=>campaign, setPlayMenu=value=>{open=value};
const adjustButtons=items=>{buttons=items};
const callRunBall=(name,dir)=>{call={name,dir}};
const msg=()=>{};
const preControls=()=>{open=false;buttons=[]};
${html.slice(start,end)}
const choose=name=>{
 assert(open,'The menu must be visible before selecting '+name);
 const handler=buttons.find(([label])=>label===name)?.[1];
 assert(handler,'Missing '+name);handler()
};
return {runMenu, choose, state:()=>({open, labels:buttons.map(([text])=>text),call}),
        setScenario:(p,c)=>{phase=p;campaign=c;open=false;buttons=[]}};
`)(assert);
app.runMenu();assert.equal(app.state().open,true);
app.choose('ZONE');app.choose('INSIDE ZONE');app.choose('RIGHT');
assert.deepEqual(app.state().call,{name:'INSIDE ZONE',dir:1});
app.runMenu();app.choose('BACK');assert.equal(app.state().open,false);
for(const [phase,campaign] of [['live',true],['pre',false]]){
 app.setScenario(phase,campaign);app.runMenu();assert.deepEqual(app.state().labels,[]);assert.equal(app.state().open,false);
}
console.log('Season run menu opens on the first tap; concept and direction are reachable.');
