'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const code=src.slice(src.indexOf('const endZonePaintTiles='),src.indexOf('function drawFieldBrand('));
const {endZonePaintLayout, endZonePaintTile}=new Function('document',code+';return {endZonePaintLayout,endZonePaintTile}')({
 createElement:()=>({getContext:()=>new Proxy({measureText:()=>({width:200})},{get:(a,k)=>a[k]||(()=>{})})})
});
for(const los of [1,25,50,92,99]){
 const front=endZonePaintLayout(los,100-los,110-los),back=endZonePaintLayout(los,-10-los,-los);
 assert.equal(front.length,4);assert.equal(back.length,4);
 assert.deepEqual(front.map(a=>a.kind),['POCKET','GENERAL','hash','hash']);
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
assert.equal(endZonePaintLayout(90,17,18).length,4); // Partially visible crop
assert.equal(endZonePaintLayout(90,19,20).length,0);
assert(src.includes('drawEndZonePaint(ctx,los,low,high);'));
console.log('Both end zones, paint orientation, dimensions, partial crops and 4K / WebGL textures passed.');
