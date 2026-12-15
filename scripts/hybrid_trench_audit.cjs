'use strict';
function audit(lab,w,old){
 let parity=0,active=0,changed=0,contactChanged=0,earlier=0,later=0,noneBefore=0,noneAfter=0,delta=0;const byScheme={};
 for(let i=0;i<12;i++)for(const scheme of ['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man']){
 const q=lab.scenario('hybrid-trenches:99717:'+i,true),v=lab.input(q,scheme),a=w.calculateSimulation(v);if(old&&JSON.stringify(a)!==JSON.stringify(old.calculateSimulation(v)))throw Error('Default parity');parity++;
 const b=w.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,hybridTrenches:true}});if(a.sim.length!==b.sim.length)throw Error('Timeline length');let different=false;
 for(let k=0;k<a.sim.length;k+=15){for(const key of ['rx','cv'])if(JSON.stringify(a.sim[k][key])!==JSON.stringify(b.sim[k][key]))throw Error('Unrelated trajectory');for(const key of ['ru','ol']){if(a.sim[k][key].length!==b.sim[k][key].length)throw Error('Roster count');for(let j=0;j<b.sim[k][key].length;j++){const p=b.sim[k][key][j];if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>26)throw Error('Invalid trench position');if(JSON.stringify(p)!==JSON.stringify(a.sim[k][key][j]))different=true;}}}
 const x=a.contactTime??8,y=b.contactTime??8,stat=byScheme[scheme]??={n:0,changed:0,earlier:0,later:0,delta:0};stat.n++;stat.changed+=Number(different);stat.earlier+=Number(y<x);stat.later+=Number(y>x);stat.delta+=y-x;changed+=Number(different);contactChanged+=Number(a.contactTime!==b.contactTime);earlier+=Number(y<x);later+=Number(y>x);noneBefore+=Number(a.contactTime===null);noneAfter+=Number(b.contactTime===null);delta+=y-x;active++;
 }
 return {seed:99717,parity,active,changed,contactChanged,earlier,later,noneBefore,noneAfter,meanCappedContactDelta:delta/active,byScheme,scope:'Synthetic trajectory invariants, not sack-rate calibration'};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);console.log(JSON.stringify(audit(lab,worker,null),null,2));}
