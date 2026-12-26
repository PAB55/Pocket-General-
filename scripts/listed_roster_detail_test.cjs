'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8'),roster=JSON.parse(fs.readFileSync(path.join(root,'data/rosters/2026.json'))),sidecar=JSON.parse(fs.readFileSync(path.join(root,'data/rosters/2026-listed-dimensions.json')));
const start=html.indexOf('// Source-listed dimensions are a read-only detail'),end=html.indexOf('function rosterHTML(c)',start),source=html.slice(start,end);
assert(start>0&&end>start);
assert.equal(html.split('listedRosterDimensionHTML(c,p)').length,3); // definition and one existing detail
assert.equal(html.split("bindListedRosterDimensions($('dashbody'))").length,2); // dashboard only
let requests=0,parse=0,fail=false,hold=null,signal=null;
const ctx=vm.createContext({window:{PG_PRELOADED_2026:{roster}},AbortController,safeHistory:s=>s,fetch:async(url,opts)=>{
 assert.equal(url,'./data/rosters/2026-listed-dimensions.json?v=1');requests++;signal=opts.signal;
 if(hold)await hold;
 if(fail)throw Error('offline');
 return {ok:true,json:async()=>{parse++;return sidecar;}};
}});
vm.runInContext(source,ctx);
const key=(c,p)=>ctx.listedRosterDimensionKey(c,p),label=k=>ctx.listedRosterDimensionText(sidecar,k),placeholder=(c,p)=>ctx.listedRosterDimensionHTML(c,p);
const fixtures=Object.entries(roster.teams).flatMap(([team,rows])=>rows.map(r=>({c:{year:1,sourceSeason:'2026',realRosterSeason:2026,team},p:{id:'BASE-'+r.id,realId:r.id,name:r.name},k:team+':'+r.id})));
let checked=0,shown=0;
for(const x of fixtures){
 Object.freeze(x.c);Object.freeze(x.p);assert.equal(key(x.c,x.p),x.k);assert(placeholder(x.c,x.p).includes(x.k));checked++;
 if(label(x.k))shown++;
}
assert.equal(checked,1462);assert.equal(shown,1450);assert.equal(requests,0);
const matched=fixtures.find(x=>label(x.k)),flagged=fixtures.find(x=>!label(x.k));
assert.match(label(matched.k),/Listed size: \d+ ft \d+ in · \d+ lb · NFLverse 2026 season roster/);
assert.equal(label(flagged.k),null);assert.equal(label('bad'),null);
for(const c of [{...matched.c,year:2},{...matched.c,sourceSeason:2025},{...matched.c,realRosterSeason:2025},{...matched.c,team:'NEVER'}])assert.equal(key(c,matched.p),null);
for(const p of [{...matched.p,realId:undefined},{...matched.p,realId:'espn:12'},{...matched.p,name:'Different'},{...matched.p,realId:'BASE-QB'}])assert.equal(key(matched.c,p),null);
assert.equal(ctx.listedRosterDimensionText({players:{x:{listedHeightIn:0,listedWeightLb:200}}},'x'),null);
assert.equal(ctx.listedRosterDimensionText({players:{x:{listedHeightIn:74,listedWeightLb:'200'}}},'x'),null);
function surface(k){
 const dialog={open:true,closeFn:null,addEventListener(type,fn){assert.equal(type,'close');this.closeFn=fn;},removeEventListener(type,fn){assert.equal(type,'close');if(this.closeFn===fn)this.closeFn=null;},close(){this.open=false;this.closeFn?.();}};
 const detail={open:false,fn:null,closest:s=>{assert.equal(s,'dialog');return dialog;},addEventListener(type,fn){assert.equal(type,'toggle');this.fn=fn;}};
 const out={hidden:true,isConnected:true,textContent:'',dataset:{listedRosterDimension:k},closest:s=>{assert.equal(s,'.rosterplayer');return detail;}};
 const host={querySelectorAll:s=>{assert.equal(s,'[data-listed-roster-dimension]');return [out];}};
 ctx.bindListedRosterDimensions(host);return {dialog,detail,out};
}
(async()=>{
 const a=surface(matched.k);assert.equal(requests,0);await a.detail.fn();assert.equal(requests,0);
 a.detail.open=true;fail=true;await a.detail.fn();assert.equal(requests,1);assert(a.out.hidden);
 fail=false;let resume;hold=new Promise(r=>resume=r);const interrupted=a.detail.fn();assert.equal(requests,2);a.dialog.close();assert(signal.aborted);resume();await interrupted;hold=null;assert(a.out.hidden);assert.equal(parse,0);
 const b=surface(matched.k);b.detail.open=true;await b.detail.fn();assert.equal(requests,3);assert.equal(parse,1);assert.equal(b.out.hidden,false);assert.equal(b.out.textContent,label(matched.k));
 const c=surface(flagged.k);c.detail.open=true;await c.detail.fn();assert.equal(requests,3);assert(c.out.hidden);assert.equal(c.out.textContent,'');
 const d=surface(matched.k);d.detail.open=true;d.out.isConnected=false;await d.detail.fn();assert(d.out.hidden);assert.equal(requests,3);
 console.log(JSON.stringify({targetIdentities:checked,displayEligible:shown,excluded:checked-shown,lazyFetch:true,abortedClose:true,offlineRetry:true,cacheReuse:true,readOnly:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});
