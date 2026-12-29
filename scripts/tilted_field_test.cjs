'use strict';
// The standard field view is a tilted stadium camera. Drawing, GPU turf and tap targets must agree on it,
// and the letters on defenders must never reveal the called coverage.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'index.html'),'utf8'),gpu=fs.readFileSync(path.join(root,'engine/gpu-sprites.js'),'utf8');
const lib=require('../engine/gpu-sprites.js'),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),near=(a,b,e=1e-8)=>Math.abs(a-b)<e;
const line=name=>{const l=src.split('\n').find(x=>x.startsWith(name));assert(l,name);return l;};
const between=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,a);return src.slice(i,j);};
const {project,TILTED_FIELD_CAMERA:tilt,CLASSIC_FIELD_CAMERA:classic}=new Function('cl',line('const CLASSIC_FIELD_CAMERA=')+line('function all22Project(')+';return {project:all22Project,TILTED_FIELD_CAMERA,CLASSIC_FIELD_CAMERA};')(cl);
const W=420,H=378,edge=80/3;let trips=0;
for(const camera of [tilt,classic])for(const depth of [36,58,82])for(const top of [20,77,110])for(const u of [0,.2,.5,.8,1])for(const x of [-edge,-9,0,14,edge]){
 const p=project({x,z:top-u*depth},W,H,top,depth,camera),w=lib.fieldWorldAt(p.x,p.y,W,H,top,depth,camera);
 assert(near(w.x,x)&&near(w.yard,top-u*depth),'GPU turf and drawn players disagree');assert(p.x>=0&&p.x<=W&&p.y>=-1e-8&&p.y<=H+1e-8,'a player on the field must stay on screen');trips++;
}
const width=(z,camera)=>project({x:edge,z},W,H,82,82,camera).x-project({x:-edge,z},W,H,82,82,camera).x;
assert(near(width(0,tilt),W-4),'the near sidelines still use the full width');
assert(width(82,tilt)/width(0,tilt)<.62,'the far end must narrow enough to show the stands');
assert(near(project({x:3,z:9},W,H,82,82).y,project({x:3,z:9},W,H,82,82,classic).y),'other callers keep the classic camera');
// The 3D renderer's shaders hold classic constants; mixing cameras would slide its players off the turf.
const pickCamera=new Function('engine2PreviewRequested','readFieldView','CLASSIC_FIELD_CAMERA','TILTED_FIELD_CAMERA',line('function fieldCamera(')+';return fieldCamera();');
assert.equal(pickCamera(true,()=>false,classic,tilt),classic);assert.equal(pickCamera(false,()=>true,classic,tilt),classic);assert.equal(pickCamera(false,()=>false,classic,tilt),tilt);
assert(/uniform vec2 uCamera/.test(gpu)&&!/0\.68\+0\.32\*v/.test(gpu),'the turf shader must take the camera it is given');
assert(src.includes('camera:fieldCamera()})')&&/gpu-sprites\.js\?v=720/.test(src),'returning players need the matching turf file');
// Letters: same alignment, same letter, whatever the coverage; and they hold once the ball is snapped.
const roles=between('function alignmentRole(','function tacticalSprite(');
assert(!/s\[5\]|deepRole|modeledRole|defenderLabel/.test(roles),'letters must not read the called coverage');
const view=new Function('state','const sim=null;'+roles.replace(/\bphase\b/g,'state.phase').replace(/\bsim\b/g,'state.sim')+';return visibleDefenderRoles;');
const state={phase:'pre',sim:[{cv:[]}]},show=view(state),look=[{x:-21,z:7},{x:20,z:2},{x:-9,z:5},{x:3,z:4},{x:0,z:14}];
assert.deepEqual(show(look),['CB','CB','NB','LB','S']);
state.phase='live';assert.deepEqual(show(look.map(p=>({x:-p.x*.2,z:p.z+20}))),['CB','CB','NB','LB','S'],'letters stay with the player during the play');
state.sim=[{cv:look}];assert.deepEqual(show(look.map(p=>({x:0,z:30}))),['CB','CB','NB','LB','S'],'a rebuilt play must not relabel from downfield spots');
// Situation chips sit on the field, so the field starts higher and nothing jumps at the snap.
const arena=src.slice(src.indexOf('<div class="arena">'),src.indexOf('<canvas id="vfield"'));
for(const id of ['vdown','vspot','vconcept','vclock'])assert(arena.includes('id="'+id+'"'),id+' belongs to the field chip');
assert(/\.arena \.hud\{position:absolute[^}]*pointer-events:none/.test(src),'the chip must not block taps on a receiver');
console.log('Tilted field: '+trips+' projection round trips, letters and chips passed.');
