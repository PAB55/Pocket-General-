'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),root=require('node:path').resolve(__dirname,'..'),s=fs.readFileSync(root+'/index.html','utf8'),reference=JSON.parse(fs.readFileSync(root+'/data/rosters/2026-jersey-numbers.js','utf8').replace(/^window\.PG_JERSEY_NUMBERS=/,'').replace(/;\s*$/,''));
const start=s.indexOf('function visualListedNumber('),end=s.indexOf('let visualJerseySnap=',start),{number,lineup,profileMarks}=new Function(s.slice(start,end)+';return {number:visualListedNumber,lineup:franchiseVisualNumbers,profileMarks:profileVisualNumbers};')();
assert.equal(reference.count,1279);assert.equal(Object.keys(reference.players).length,1279);const numbersByTeam={};for(const [k,n] of Object.entries(reference.players)){assert(/^\w+:00-\d{7}$/.test(k));assert(Number.isInteger(n)&&n>=0&&n<=99);const team=k.split(':')[0],a=numbersByTeam[team]??=new Set();assert(!a.has(n));a.add(n);}
const roster=require('../data/rosters/2026.json').teams,mk=(team,arr)=>({team,year:1,sourceSeason:'2026',realRosterSeason:2026,roster:arr.map((p,i)=>({...p,id:team+'-'+i,realId:p.id})),depth:arr.map((_,i)=>team+'-'+i)}),known=(team,pos,used)=>roster[team].find(p=>p.pos===pos&&!used.includes(p.id)&&Object.hasOwn(reference.players,team+':'+p.id)),take=(team,roles)=>{let used=[];return roles.map(pos=>{const p=known(team,pos,used);assert(p,pos);used.push(p.id);return p})};
const o=mk('BUF',take('BUF',['QB','LT','LG','C','RG','RT','WR','WR','TE','WR','RB'])),d=mk('MIA',take('MIA',['CB','CB','LB','LB','LB','S','S','EDGE','DT','DT','EDGE'])),traits={cv:d.roster.slice(0,7).map(p=>({id:p.id})),ru:d.roster.slice(7).map(p=>({id:p.id}))},roles=['WR','WR','TE','WR','RB'];const before=JSON.stringify([o,d,traits]);
const expected=[number(o,o.roster[0],reference),...d.roster.map(p=>number(d,p,reference)),...o.roster.slice(1).map(p=>number(o,p,reference))];assert.deepEqual(lineup(o,d,traits,roles,reference),expected);assert.equal(expected.length,22);assert(expected.every(n=>n!==null));assert.equal(JSON.stringify([o,d,traits]),before);
assert.equal(number({...o,year:2},o.roster[0],reference),null);assert.equal(number({...o,team:'NYJ'},o.roster[0],reference),null);assert.equal(number(o,{realId:'BASE-BUF-0'},reference),null);assert.equal(number(o,o.roster[0],null),null);
const duplicate=structuredClone(traits);duplicate.cv[1]=duplicate.cv[0];const marks=lineup(o,d,duplicate,roles,reference);assert.equal(marks[1],null);assert.equal(marks[2],null);
const profile=require('../data/profiles/2026.json').profile,used=new Set(),rx=roles.map(pos=>{const p=profile.receivers.SF.find(x=>x.pos===pos&&!used.has(x.id));if(!p)return ['generic'];used.add(p.id);return p.values;});
const noncamp=profileMarks('SF','Brock Purdy',profile,roles,rx,reference);
assert.equal(noncamp[0],13);assert(noncamp.slice(1,17).every(x=>x===null));assert.equal(noncamp.length,22);assert(noncamp.slice(17).some(x=>x===85));
assert.equal(profileMarks('LAR','Brock Purdy',profile,roles,rx,reference),null);
const wrongRows=structuredClone(rx);wrongRows[0][0]='An unrelated player';assert.equal(profileMarks('SF','Brock Purdy',profile,roles,wrongRows,reference)[17],null);
const skin=require('../engine/engine2-skinned-quarterback'),team=require('../engine/engine2-skinned-team'),model=require('../engine/engine2-players3d'),frame=team.createFrame(skin,model),asset=frame.assets[0],pose=asset.bind,e={role:'QB',team:'offense'};
team.beginFrame(frame);team.append(frame,skin,e,0,pose,0,0);const original=Array.from(frame.matrixTexture),stream=Array.from(frame.streams[0].slice(0,6));
for(const jerseyNumber of [0,9,17,99,null,-1,100]){
 team.beginFrame(frame);team.append(frame,skin,{...e,jerseyNumber},0,pose,0,0);
 assert.deepEqual(Array.from(frame.matrixTexture),original);
 assert.deepEqual(Array.from(frame.streams[0].slice(0,5)),stream.slice(0,5));
 const m=frame.streams[0][5];assert.equal(m,Number.isInteger(jerseyNumber)&&jerseyNumber>=0&&jerseyNumber<=99?(jerseyNumber+1)/256:0);
}
const atlas=team.jerseyAtlas();assert.equal(atlas.length,60*7*4);
for(let i=0;i<10;i++){let ink=0;for(let y=0;y<7;y++){assert.equal(atlas[(y*60+i*6+5)*4+3],0);for(let x=0;x<5;x++)ink+=atlas[(y*60+i*6+x)*4+3]?1:0;}assert(ink>8);}
console.log({matchedNumbers:reference.count,actualLineupMarks:expected.length,duplicatesRefused:true,unknownUnmarked:true,yearAndTeamGate:true,exactBonePalette:true,unchangedInstanceStride:team.instanceStride,atlasBytes:atlas.length});
