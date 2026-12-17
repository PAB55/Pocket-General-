'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function postPlayActions('),html.indexOf('function bindGameButton('));
const fixture=new Function('focus','continuous','phase','campaign','driveDone','terminal','entry',`
 const log=[], make=()=>({child:[],attrs:{},dataset:{},append(x){this.child.push(x);},prepend(x){this.child.unshift(x);},setAttribute(k,v){this.attrs[k]=v;}});
 const deck=make(),$=()=>deck, document={createElement:make};
 const film=()=>{},next=()=>{},actions=a=>log.push(a.map(([name])=>name)),isCampaign=()=>campaign,isLast=()=>terminal,campaignNextLabel=()=>'GAME SUMMARY';
 const focusPlay=()=>focus,continuousQBMode=()=>continuous,captureSnapReview=e=>e,dailyPlayReveal=r=>({outcome:r.result}),epaFmt=n=>n.toFixed(2),syncFinishDockViewport=()=>log.push('safe-area');
 `+source+';postPlayActions(entry);return {log,deck};');
const result={result:'COMPLETE',gain:12,score:197,epa:{value:1.32}};
let out=fixture(true,true,'post',false,false,false,result);
assert.deepEqual(out.log,[['TEACH TAPE','NEXT SNAP'],'safe-area']);
assert.deepEqual(out.deck.dataset,{finishDock:'true'});
const status=out.deck.child[0];
assert.equal(status.attrs.role,'status');
assert.deepEqual(status.child.map(x=>x.textContent),['COMPLETE · +12 yd','1.32 EST. EPA']);
out=fixture(true,true,'post',true,true,false,{result:'FIELD GOAL',good:false});
assert.deepEqual(out.log,[['TEACH TAPE','GAME SUMMARY'],'safe-area']);
assert.deepEqual(out.deck.child[0].child.map(x=>x.textContent),['FIELD GOAL MISSED']);
out=fixture(true,true,'post',false,false,true,result);
assert.deepEqual(out.log,[['TEACH TAPE','RESULTS'],'safe-area']);
for(const args of [[false,true,'post'],[true,false,'post'],[true,true,'film']]){
 const no=fixture(...args,false,false,false,result);assert.deepEqual(no.deck.child,[]);assert.deepEqual(no.deck.dataset,{});
}
assert.match(html,/delete \$\('vactions'\).dataset.finishDock/);
assert.match(html,/msg\('Review complete\.'\);postPlayActions\(record\)/);
assert.match(html,/postPlayActions\(e\);draw\(\)/);
console.log('Post-play dock preserves summary, Next Snap and Teach Tape; result/EPA announced, no dock in unchanged modes');
