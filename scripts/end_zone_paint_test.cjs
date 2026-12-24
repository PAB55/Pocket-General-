'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code=src.slice(src.indexOf('const endZonePaintTiles='),src.indexOf('function drawFieldBrand('));
const {endZonePaintLayout, endZonePaintTile,endZonePaintStrip,endZoneStripCache}=new Function('document',code+';return {endZonePaintLayout,endZonePaintTile,endZonePaintStrip,endZoneStripCache}')({
 createElement:()=>({getContext:()=>new Proxy({measureText:()=>({width:200})},{get:(a,k)=>a[k]||(()=>{})})})
});
for(const los of [1,25,50,92,99]){
 const front=endZonePaintLayout(los,100-los,110-los),back=endZonePaintLayout(los,-10-los,-los);
 assert.equal(front.length,2);assert.equal(back.length,2);
 assert.deepEqual(front.map(a=>a.kind),['POCKET','GENERAL']);
 assert(front.every(p=>p.w>0&&p.h<0&&p.z===105-los));
 assert(back.every(p=>p.w<0&&p.h>0&&p.z===-5-los));
 for(const p of [...front,...back]){
  assert(Math.abs(p.x)+Math.abs(p.w)/2<80/3);
  assert(Math.abs(p.h)/2<5);
  const tile=endZonePaintTile(p.kind),hd=endZonePaintTile(p.kind,true);
  assert(tile.width<=124&&tile.height<=124);
  assert.equal(hd.width,3*tile.width);assert.equal(hd.height,3*tile.height);
  assert.equal(endZonePaintTile(p.kind),tile);
 }
 assert.deepEqual(endZonePaintLayout(los,5-los,95-los),[]);
}
assert.equal(endZonePaintLayout(90,17,18).length,2); // Partially visible crop
assert.equal(endZonePaintLayout(90,19,20).length,0);
assert(src.includes('drawEndZonePaint(ctx,los,low,high);'));
console.log('Both end zones, paint orientation, dimensions, partial crops and 4K / WebGL textures passed.');
const teamBlock=src.slice(src.indexOf('const TEAM_ART='),src.indexOf('function uniformVisual('));
const themed=new Function('document',teamBlock+'\n'+src.split('\n').find(x=>x.startsWith('function isCoveragePractice('))+'\n'+code+';return {teamVisual,stadiumHomeKey,stadiumPaint,STADIUM_NAMES,endZonePaintLayout};')({});
assert.equal(Object.keys(themed.STADIUM_NAMES).length,32);
for(const [key,names] of Object.entries(themed.STADIUM_NAMES)){
 const t=themed.stadiumPaint(key);
 assert.equal(t.key,key);assert.match(t.fill,/^#[a-f0-9]{6}$/);
 assert.equal(themed.endZonePaintLayout(92,8,18,t)[0].kind,names[1]);
 assert.equal(themed.endZonePaintLayout(8,-18,-8,t)[0].kind,names[0]);
}
assert.equal(themed.stadiumHomeKey({season:2026,id:'2026_01_NE_BUF:1'},{off:'NE',def:'BUF'},null,'daily'),'BUF');
assert.equal(themed.stadiumHomeKey({season:2026,id:'2026_01_NE_BUF:1'},{off:'ARI',def:'BUF'},null,'daily'),'');
assert.equal(themed.stadiumHomeKey({}, {off:'BUF',def:'PHI'},['BUF','PHI'],'dynasty',true),'PHI');
assert.equal(themed.stadiumHomeKey({}, {off:'BUF',def:'PHI'},null,'dynasty',true),'');
assert.equal(themed.stadiumHomeKey({}, {off:'BUF',def:'PHI'},null,'cover2practice'),'');
console.log('32 team palettes, home/away resolution, and neutral fallback passed.');

assert.equal(themed.stadiumHomeKey({season:2026,week:14,id:'SHIELD:2026_14_HOU_WAS:100'},{off:'HOU',def:'WAS'},null,'daily'),'WAS');
assert.equal(themed.stadiumHomeKey({season:2026,week:14,id:'SHIELD:2026_14_HOU_WAS:100'},{off:'WAS',def:'HOU'},null,'daily'),'WAS');
assert.equal(themed.stadiumHomeKey({season:2026,week:13,id:'SHIELD:2026_14_HOU_WAS:100'},{off:'HOU',def:'WAS'},null,'daily'),'');
assert.equal(themed.stadiumHomeKey({season:2025,week:14,id:'SHIELD:2026_14_HOU_WAS:100'},{off:'HOU',def:'WAS'},null,'daily'),'');
assert.equal(themed.stadiumHomeKey({season:2026,id:'ESPN:123:45'},{off:'HOU',def:'WAS'},null,'daily'),'');
const base=require('node:path').resolve(__dirname,'../data/scenarios'),unique=new Map();
for(const name of fs.readdirSync(base).filter(x=>/^2026-week.*\.json$/.test(x)))for(const row of JSON.parse(fs.readFileSync(require('node:path').join(base,name),'utf8')).plays||[])if(row.apiSource==='SHIELD')unique.set(row.id,row);
let qualified=0,neutral=0;const homes=new Set();
for(const row of unique.values()){
 const parsed=row.id.match(/^SHIELD:(\d{4})_(\d{2})_([A-Z]{2,3})_([A-Z]{2,3}):/);assert(parsed,row.id);
 const away=themed.teamVisual(parsed[3]).key,home=themed.teamVisual(parsed[4]).key,teams=[themed.teamVisual(row.offense).key,themed.teamVisual(row.defense).key];
 const key=themed.stadiumHomeKey(row,{off:row.offense,def:row.defense},null,'daily');
 if(home&&away&&home!==away&&teams.includes(home)&&teams.includes(away)&&Number(parsed[1])===row.season&&Number(parsed[2])===row.week){assert.equal(key,home,row.id);qualified++;homes.add(home);}else{assert.equal(key,'',row.id);neutral++;}
}
assert(qualified>100&&homes.size>=30);
console.log({shieldUniqueRows:unique.size,qualified,neutral,homeClubs:homes.size,sourceVenueOnly:true});

const strips=endZonePaintStrip('COMMANDERS','#8d2c13');
assert.equal(strips.length,3);assert(strips.every(t=>t.width===120&&t.height===112));assert.equal(endZonePaintStrip('COMMANDERS','#8d2c13'),strips);
for(let i=0;i<20;i++)endZonePaintStrip('TEST'+i);
assert.equal(endZoneStripCache.size,12);assert(!endZoneStripCache.has('COMMANDERS:#8d2c13'));
console.log('High-resolution 360×112 stencil; 3 atlas-safe tiles and bounded cache passed.');
