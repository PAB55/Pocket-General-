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
assert(!/s\[5\]|deepRole|modeledRole|defenderLabel|shell|rush\b.*\?/.test(roles.replace(/\/\/.*$/gm,'')),'letters must not read the called coverage');
const view=new Function('state',roles.replace(/\bphase\b/g,'state.phase').replace(/\bsim\b/g,'state.sim')+';return {show:visibleDefenderRoles,role:alignmentRole};');
const state={phase:'pre',sim:[]},{show,role}=view(state),spots=(cv,ru)=>({cv:cv.map(([x,z])=>({x,z})),ru:ru.map(([x,z])=>({x,z}))});
const look=spots([[-21,7],[20,2],[-10,5],[3,4],[0,14]],[[-4,1],[1,1],[4,1]]);state.sim=[look];
assert.deepEqual(show(look),{cv:['CB','CB','NB','LB','S'],ru:['DL','DL','DL']});
// A coverage player who walks up and a called rusher who hides behind him trade places: the letters must follow the spots.
const sim3=spots([[-7,1.9]],[[-5.5,3.5]]),swapped=spots([[-5.5,3.5]],[[-7,1.9]]);
assert.deepEqual(show(sim3),{cv:['DL'],ru:['LB']},'a simulated pressure must not be spelled out');
assert.deepEqual([show(sim3).cv[0],show(sim3).ru[0]],[show(swapped).ru[0],show(swapped).cv[0]],'same spot, same letter, whoever is really rushing');
assert(/role:letters\?\.ru\[j\]/.test(src)&&!/l:true,role:'DL'/.test(src),'rushers go through the same rule as everyone else');
for(const x of [0,7.7,-8.4])assert.equal(role({x,z:9}),'S','a safety nine yards deep is a safety');
// Snapping during a shift keeps the look at the snap, and nobody is relabelled downfield.
const run=spots(look.cv.map(p=>[-p.x*.2,p.z+20]),look.ru.map(p=>[p.x,-4]));
for(const phase of ['live','choose','flight','yac','post','film']){state.phase=phase;assert.deepEqual(show(run),{cv:['CB','CB','NB','LB','S'],ru:['DL','DL','DL']},phase);}
state.phase='snapping';assert.equal(show(spots([[-21,7],[20,2],[-8.7,5],[3,4],[0,14]],[[-4,1],[1,1],[4,1]])).cv[2],'NB','the snap uses the positions on screen');
// Situation chips sit on the field, so the field starts higher and nothing jumps at the snap.
const arena=src.slice(src.indexOf('<div class="arena">'),src.indexOf('<canvas id="vfield"'));
for(const id of ['vdown','vspot','vconcept','vclock'])assert(arena.includes('id="'+id+'"'),id+' belongs to the field chip');
assert(/\.arena \.hud\{position:absolute[^}]*pointer-events:none/.test(src),'the chip must not block taps on a receiver');
assert(src.includes("syncFieldSituation();syncFieldTools()")&&/const chip=!helmet&&fieldCamera\(\)===TILTED_FIELD_CAMERA;/.test(src),'only the tilted field has stands for the chip; every other view keeps the row');
assert(/syncFieldSituation\(\);cacheKey='';draw\(\);/.test(src),'the row must follow a field style change');
assert(!/<[^>]*id="pg5"[^>]*data-camera/.test(src),'the first draw places the row, so a saved Read View starts with it');
assert(/\.arena \.hud\{position:absolute[^}]*flex-direction:column/.test(src),'a stacked chip stays over the stands, not over a deep receiver');
console.log('Tilted field: '+trips+' projection round trips, letters and chips passed.');
