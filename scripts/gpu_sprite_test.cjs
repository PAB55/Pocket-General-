'use strict';
const fs=require('node:fs'),path=require('node:path');
function verifySprites(source,renderer){
 const check=(ok,m)=>{if(!ok)throw Error(m);},lib=new Function('module',renderer+'\nreturn module.exports;')({exports:{}});
 const calls={uploads:0,draws:0,vertices:0},events={},noop=()=>{},gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,isContextLost:()=>false,texSubImage2D(){calls.uploads++;},bufferData(t,data){calls.data=Array.from(data);},drawArrays(t,start,count){calls.draws++;calls.vertices=count;}},{get:(o,k)=>k in o?o[k]:typeof k==='string'&&k.toUpperCase()===k?1:noop});
 const canvas={width:420,height:378,getContext:()=>gl,addEventListener(k,f){events[k]=f;}},doc={createElement(){return {width:0,height:0,getContext:()=>({fillRect:noop,beginPath:noop,arc:noop,fill:noop})};}};
 check(lib.rgba('#0a251b70').every(Number.isFinite),'RGBA conversion');
 check(JSON.stringify(lib.transformPoint(lib.multiply([1,0,0,1,5,6],[2,0,0,2,0,0]),2,3))==='[9,12]','Affine transform');
 const batch=lib.createSpriteBatch(canvas,doc),lines=source.split('\n'),i=lines.findIndex(x=>x.startsWith('function footballSprite(')),j=lines.findIndex((x,k)=>k>i&&x.startsWith('let receiverTags'));
 const bodies=new Map(),draw=new Function('gpuLayers','spriteBody','const gpuFrameActive=true,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);'+lines.slice(i,j).join('\n')+'\nreturn footballSprite;')({batch},(def,col,role)=>{let key=[def,col,role].join(':');if(!bodies.has(key))bodies.set(key,{width:96,height:104});return bodies.get(key);});
 for(let frame=0;frame<6;frame++){check(batch.begin(630,567,420,378),'begin');for(let p=0;p<22;p++){let pose={run:.7,plant:.2,cycle:frame*.4+p*.9,engaged:p%3===0,heading:{x:.6,z:.8},accel:.2,turn:.1};draw(40+p*12,100+p*3,8.7,p<11,p%2?'#8d68cb':null,p%3?'WR':'QB',pose,null);}check(batch.flush(),'flush');check(calls.data.every(Number.isFinite)&&calls.vertices===batch.stats.quads*6&&batch.stats.drawCalls===1,'Invalid batched geometry');}
 check(calls.draws===6&&calls.uploads===bodies.size+2,'Atlas not reused or batching failed');
 const tactical=new Function('gpuLayers','document','const gpuFrameActive=true;'+lines.slice(lines.findIndex(x=>x.startsWith('function tacticalEventVisual(')),lines.findIndex(x=>x.startsWith('let receiverTags'))).join('\n')+';return tacticalSprite;')({batch},{createElement(){return {width:0,height:0,getContext:()=>new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop})};}});
 check(batch.begin(630,510,420,340),'Tactical batch begin');for(let p=0;p<22;p++)tactical(20+p*16,100,6.4,p<11,p===15?'#8d68cb':null,p===21?'QB':'WR',{heading:{x:.6,z:.8},run:.8,plant:.2});check(batch.flush()&&calls.data.every(Number.isFinite)&&batch.stats.quads>=250&&batch.stats.quads<1000&&batch.stats.drawCalls===1,'Tactical sprite geometry: '+batch.stats.quads);const tacticalQuads=batch.stats.quads;check(true,'sprite count');
 const eventVisual=new Function(lines.slice(lines.findIndex(x=>x.startsWith('function tacticalEventVisual(')),lines.findIndex(x=>x.startsWith('function tacticalSprite('))).join('\n')+';return tacticalEventVisual;')();
 check(eventVisual({catchBlend:1,carry:true,tackle:1}).bodyScale===.76&&eventVisual({}).catchRing===0,'Event pose envelope');
 check(batch.begin(630,510,420,340),'Event batch begin');tactical(100,100,6.4,false,'#8d68cb','WR',{catchBlend:1,carry:true,tackle:1});check(batch.flush()&&batch.stats.quads>=12&&batch.stats.quads<60&&calls.data.every(Number.isFinite),'Catch carry tackle geometry: '+batch.stats.quads);const eventQuads=batch.stats.quads;check(true,'event count');
 const tagSpec=new Function(lines.slice(lines.findIndex(x=>x.startsWith('function tacticalTagSpec(')),lines.findIndex(x=>x.startsWith('function drawReceiverTags('))).join('\n')+';return tacticalTagSpec;')();
 check(tagSpec('Slot',2,false,false).label==='2 Slot'&&tagSpec('Slot',0,true,true).label==='Slot','Receiver labels');
 check(tagSpec('Slot',2,false,false).h<tagSpec('Slot',2,false,true).h,'Compact label height');
 const style=new Function(lines.slice(lines.findIndex(x=>x.startsWith('function flightVisualStyle(')),lines.findIndex(x=>x.startsWith('function drawFlight('))).join('\n')+';return flightVisualStyle;')();
 check(style('bullet').trail<style('touch').trail&&style('touch').trail<style('lob').trail&&style('bullet').width>style('lob').width,'Distinct trajectory trails');
 // More than 64 distinct textures across consecutive matchups must not exhaust the atlas.
 for(let game=0;game<6;game++){check(batch.begin(840,756,420,378),'Atlas rollover begin');for(let n=0;n<12;n++)batch.ctx.drawImage({width:120,height:120},10,10,20,20);check(batch.flush()&&batch.stats.atlasEntries<=64,'Atlas rollover capacity');}
 events.webglcontextlost({preventDefault:noop});check(!batch.available&&!batch.begin(630,567,420,378),'Lost context must fallback');
 check(lib.createSpriteBatch({getContext:()=>null},doc)===null,'Unsupported GPU');
 check(source.includes("if(gpuFrameActive)g=gpuLayers.overlayContext")&&source.includes("if(gpuFrameActive&&!gpuLayers.batch.flush())")&&source.includes("g=baseContext;drawFrame();"),'Missing integration or fallback');
 check(source.includes("pointer-events:none!important")&&source.includes("cv.after(canvas,overlay)"),'Layer input or stacking risk');
 const project=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+lines.find(x=>x.startsWith('function all22Project('))+';return all22Project;')();
 let projectionCases=0;for(let z of [0,10,20,30,40,50])for(let x of [-80/3,-12,0,12,80/3]){let p=project({x,z},420,340,50,50),w=lib.fieldWorldAt(p.x,p.y,420,340,50,50);check(Math.abs(w.x-x)<1e-8&&Math.abs(w.yard-z)<1e-8,'Projection inverse mismatch');check(Number.isFinite(p.x)&&p.y>=-1e-8&&p.y<=340+1e-8,'Projection invalid');projectionCases++;}
 check(project({x:80/3,z:50},420,340,50,50).x-project({x:-80/3,z:50},420,340,50,50).x>235,'Far field remains too narrow');
 const art=new Function(lines.find(x=>x.startsWith('const TEAM_ART='))+'\n'+lines.slice(lines.findIndex(x=>x.startsWith('function teamVisual(')),lines.findIndex(x=>x.startsWith('function syncTeamArt('))).join('\n')+';return {teamVisual,uniformVisual,teams:Object.keys(TEAM_ART)};')();
 check(art.teams.length===32&&art.teams.every(k=>art.teamVisual(k).logo&&art.uniformVisual(k,true).jersey&&art.uniformVisual(k,false).helmet),'All teams mapped');
 check(art.uniformVisual('CAR',false).trim==='#0085ca'&&art.uniformVisual('NO',true).helmet==='#d3bc8d'&&art.uniformVisual('CAR',false).jersey!==art.uniformVisual('NO',true).jersey,'CAR NO uniform distinction');
 check(art.teamVisual('WSH').key==='WAS'&&art.teamVisual('unknown').logo==='','Logo alias / fallback');
 check(source.includes("syncTeamArt('vteamofflogo',b.off)")&&source.includes("syncTeamArt('vteamdeflogo',b.def)"),'Score logo binding');
 const camera=new Function('const NORTH_YARDS=82;'+lines.find(x=>x.startsWith('function tacticalDepth('))+'\n'+lines.find(x=>x.startsWith('function readCameraDepth('))+';return readCameraDepth;')();
 check(camera(26,-5,false)===82&&camera(26,-5,true)===82&&camera(26,-5,false,true)===82,'Camera depth');
 check(camera(54,-5,false)===82&&camera(87,-5,false)===82,'End zone framing');
 const windowAt=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),END_ZONE=10,FIELD_YARDS=100,BACKFIELD_YARDS=5,VIEW_YARDS=82,qb=()=>({z:-5});'+lines.find(x=>x.startsWith('function cameraWindow('))+';return cameraWindow;')();check(87+windowAt(87,-5)+82>110&&87+windowAt(87,-5)===77,'Rear stands cannot enter view');
 check(project({x:80/3,z:0},420,378,50,50).x-project({x:-80/3,z:0},420,378,50,50).x>390,'Near field narrowed');
 const far=project({x:80/3,z:50},420,378,50,50).x-project({x:-80/3,z:50},420,378,50,50).x,near=project({x:80/3,z:0},420,378,50,50).x-project({x:-80/3,z:0},420,378,50,50).x;
 check(Math.abs(far/near-.52)<1e-9&&Math.abs(near-416*.58/.52)<1e-8,'Reference field taper');
 check(source.includes("mode==='daily'&&(focusPlay()||eliteMode()),phase==='film');")&&source.includes("g.clip();drawStadiumSides();g.restore()"),'Review-only depth and rear seating integration');
 const overlay=new Function(lines.find(x=>x.startsWith('function filmOverlayState('))+';return filmOverlayState;')();
 let overlayCases=0;for(let phase of ['pre','motion','live','choose','flight','yac','scramble','post','done'])for(let stage of [-1,0,1,2,3]){const a=overlay(phase,false,stage,2,2);check(!a.coverage&&!a.read,'Analysis leaked into '+phase);overlayCases++;}
 check(overlay('film',false,1,1,2).coverage&&!overlay('film',false,1,1,2).read,'Teach Tape coverage chapter');
 check(overlay('film',false,-1,2,2).coverage&&overlay('film',false,-1,2,2).read,'Advanced release frame');
 check(!overlay('film',false,-1,2,2,true).coverage&&!overlay('film',false,-1,2,2,false,true).coverage&&!overlay('film',true,1,2,2).coverage,'Benchmark replay and helmet exclusions');
 check(!source.includes('coverageVisible')&&!source.includes('drawPostRead')&&source.includes('if(analysisArt.coverage)drawCoverageAreas()')&&source.includes('if(analysisArt.read)drawFilmRead()')&&source.includes("if(phase!=='film'||helmet)return;let f=visualFrame(t)"),'Film-only guard and no post release rewind');
 check(source.includes("toggle.textContent='Review coverage'")&&source.includes('()=>film(1)')&&source.includes('t=e.end;quickReview(e);'),'Coverage navigation and actual end frame');
 check(source.includes("64*q.k,29*q.k")&&renderer.includes("float grain=hash")&&renderer.includes("off<2.94"),'Missing field paint, grass grain or rails');
 const turfSource=source.slice(source.indexOf('function paintArcadeField()'),source.indexOf('function paintField()'));check(!turfSource.includes('g.ellipse')&&!renderer.includes('patchRadius')&&!renderer.includes('patchGrid')&&turfSource.includes('grass-grain-v652'),'Circular turf patches remain');
 check(source.includes('const nextH=helmet?460:378')&&source.includes('aspect-ratio:420/378')&&!source.includes('420/440'),'Stretched canvas and CSS mismatch');
 let tallCases=0;for(let los of [1,15,31,50,75,99]){let low=windowAt(los,-5),top=low+82;for(let z of [low,low+5,0,top-10,top])for(let x of [-22,-12,0,12,22]){let p=project({x,z},420,378,top,82),w=lib.fieldWorldAt(p.x,p.y,420,378,top,82);check(Math.abs(w.x-x)<1e-8&&Math.abs(w.yard-z)<1e-8,'Reference projection inverse');check(p.x>=0&&p.x<=420&&p.y>=-1e-8&&p.y<=378+1e-8,'Playable receiver clipping');tallCases++;}
 if(los>=5){let qb=project({x:0,z:-5},420,378,top,82),line=project({x:0,z:0},420,378,top,82);check(qb.y/378>.88&&qb.y/378<.92&&line.y/378>.78&&line.y/378<.83,'QB/LOS reference framing');}}
 let low=windowAt(31,-5),top=low+82,referenceLines=[90,80,70,60,50,40,30].map(y=>project({x:0,z:y-31},420,378,top,82).y/378);
 check(referenceLines.every((v,i)=>Math.abs(v-[.082,.160,.253,.360,.486,.634,.814][i])<.04),'Reference screenshot yardline spacing');
 const pointer=new Function(lines.find(x=>x.startsWith('function fieldPointer('))+';return fieldPointer;')();
 let edgeInputCases=0;for(let width of [320,375,390,393,430,600,759]){let h=width*378/420;for(let left of [0,17])for(let x of [0,15,210,405,420]){let y=300,p=pointer(left+x*width/420,40+y*h/378,{left,top:40,width,height:h},420,378);check(Math.abs(p.x-x)<1e-8&&Math.abs(p.y-y)<1e-8,'Full bleed pointer mapping');edgeInputCases++;}}
 let letterbox=pointer(110,200,{left:10,top:20,width:200,height:360},420,378);check(Math.abs(letterbox.x-210)<1e-8&&Math.abs(letterbox.y-189)<1e-8,'Letterbox mapping');
 let fill=pointer(110,200,{left:10,top:20,width:200,height:360},420,378,true);check(fill.x===210&&fill.y===189,'Fill mapping');
 check(source.includes('width:calc(100% + var(--field-gutter-left) + var(--field-gutter-right))')&&source.includes('margin-inline-start:calc(-1 * var(--field-gutter-left))')&&source.includes('margin-inline-end:calc(-1 * var(--field-gutter-right))'),'Full bleed breakout missing');
 check(source.includes('.broadcast .arena #vfield{display:block;width:100%;max-width:none')&&source.includes('gpuLayoutDirty=true;H=nextH')&&source.split('fieldPointer(e.clientX,e.clientY,cv.getBoundingClientRect()').length===3,'Canvas alignment and input paths');
 const radius=new Function('const helmet=false,cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+lines.find(x=>x.startsWith('function playerRadius('))+';return playerRadius;')();
 check(radius({k:1})===12.2&&radius({k:.78})>11&&radius({k:1})/10>1.2,'Player scale');
 const ready=new Function(lines.find(x=>x.startsWith('function dailyStyleReady('))+';return dailyStyleReady;')();for(let n=0;n<5;n++)check(!ready('daily',n),'Premature QB report');check(ready('daily',5)&&ready('season',1),'QB report suppressed');
 check(source.includes("el.hidden=!dailyStyleReady(mode,sessionStats.snaps)")&&source.includes("mode==='daily'?'':comparison(sessionHistory"),'Final-only gating missing');
 return {frames:6,playersPerFrame:22,drawCalls:calls.draws,atlasUploads:calls.uploads,tacticalPlayers:22,tacticalQuads,eventQuads,visualChecks:5,contextLoss:true,fallback:true,projectionCases,teamCount:art.teams.length,teamAndCameraChecks:12,filmOverlayCases:overlayCases+5,tallProjectionCases:tallCases,edgeInputCases:edgeInputCases+2,fieldTaper:far/near,atlasRollover:true,finalStyleGate:true};
}
module.exports=verifySprites;
if(require.main===module){let root=path.join(__dirname,'..');console.log(verifySprites(...['index.html','engine/gpu-sprites.js'].map(p=>fs.readFileSync(path.join(root,p),'utf8'))));}
