'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict'),root=require('node:path').resolve(__dirname,'..'),data=JSON.parse(fs.readFileSync(root+'/data/rosters/2026-jersey-numbers.js','utf8').replace(/^window\.PG_JERSEY_NUMBERS=/,'').replace(/;\s*$/,'')),dims=fs.readFileSync(root+'/data/rosters/2026-listed-dimensions.json'),players=JSON.parse(dims).players;
assert.equal(crypto.createHash('sha256').update(dims).digest('hex'),data.buildIndex.dimensionsSha256);
assert.equal(data.buildIndex.count,1279);assert.equal(Object.keys(data.buildIndex.byTeamNumber).length,1279);
for(const [k,n] of Object.entries(data.players)){const d=players[k];assert.equal(d.sourceWeek,16);assert.equal(d.sourceStatus,'ACT');assert.equal(data.buildIndex.byTeamNumber[k.split(':')[0]+':'+n],Math.round(703*d.listedWeightLb/d.listedHeightIn**2*10));}
const skin=require('../engine/engine2-skinned-quarterback'),team=require('../engine/engine2-skinned-team'),model=require('../engine/engine2-players3d'),frame=team.createFrame(skin,model);
assert.deepEqual([250,270,290,320,null,149,501,270.5].map(v=>team.buildCode(v,1)),[4,3,2,1,0,0,0,0]);
assert.deepEqual([320,340,360,380].map(v=>team.buildCode(v,2)),[4,3,2,1]);
let count=0;
for(let g=0;g<3;g++){
 const role=['QB','SKILL','OL'][g],actor=g===0?0:1,pose=frame.assets[g].bind;
 for(const side of ['offense','defense']){
  team.beginFrame(frame);team.append(frame,skin,{role,team:side},actor,pose,0,0);
  const bone=frame.matrixTexture.slice(),base=frame.streams[g].slice(0,5);
  for(const jerseyNumber of [null,...Array.from({length:100},(_,i)=>i)])for(const listedBuildIndex of [undefined,250,270,290,320,340,360,380,500,501]){
   team.beginFrame(frame);team.append(frame,skin,{role,team:side,jerseyNumber,listedBuildIndex},actor,pose,0,0);
   assert.deepEqual(frame.matrixTexture,bone);assert.deepEqual(frame.streams[g].slice(0,5),base);
   const packed=frame.streams[g][5],mark=Math.floor((packed-Math.floor(packed))*256),build=Math.round(((packed-Math.floor(packed))*256-mark)*16);
   assert.equal(Math.floor(packed),side==='defense'?1:0);
   assert.equal(mark,jerseyNumber===null?0:jerseyNumber+1);assert.equal(build,jerseyNumber===null?0:team.buildCode(listedBuildIndex,g));count++;
  }
 }
}
assert.equal(team.instanceStride,6);assert.deepEqual(frame.assets.map(a=>a.indices.length/3),[936,488,488]);
console.log({exactListedData:data.buildIndex.count,packedCases:count,unchangedBones:true,noExtraTriangles:true,unknownStockMesh:true});
