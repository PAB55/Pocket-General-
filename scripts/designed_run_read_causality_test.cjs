'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),W=require('../engine/simulation-worker'),T=require('../engine/engine2-timeline');
const src=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8'),marker='fit=cl(seen.x+dx*h,-25.8,25.8);\n    }else fit=concept.dir*(concept.stretch?7.0:concept.gap);',end='e.deadReason=reason;if(hand||designed)';
assert.equal(src.split(marker).length,2);assert.equal(src.split(end).length,2);
const Q=new Function(src.replace('let frames=[],tacklers=[],reason=','let evidence=[];let frames=[],tacklers=[],reason=').replace(marker,marker.replace('\n    }else','evidence.push({k,idx,olderIdx,lag,dx,h,seenX:seen.x,fit,dir:concept.dir,gap:concept.gap});\n    }else')).replace(end,'if(hand)e.readFitEvidence=evidence;'+end)+'\nreturn {calculateSimulation,packSimulation};')();
let cases=0,cues=0,opposite=0;
for(const name of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1])for(const seed of [552001,552002]){
 const x=T.demoRunInput(name,dir,seed),clip=W.calculateSimulation(x,{kind:'render-run-timeline'});assert.equal(clip.play.result,'HANDOFF');
 const job={kind:'run',timeline:W.packSimulation(W.calculateSimulation(x)),event:{i:-1,result:'HANDOFF',gain:0,score:0,end:clip.play.mesh}};
 const a=Q.calculateSimulation(x,job),b=W.calculateSimulation(x,job),w=a.readFitEvidence;delete a.readFitEvidence;assert.deepEqual(a,b);
 for(const e of w){assert(e.idx<e.k&&e.olderIdx<=e.idx&&e.lag>=.18);assert.equal(e.fit,Math.max(-25.8,Math.min(25.8,e.seenX+e.dx*e.h)));if(e.dx*e.dir<-.5)opposite++;cues++;}
 cases++;
}
assert(cues>0,'actual delayed run fit exercised');
console.log({cases,cues,opposite,workerParity:true,readsActualCarrier:true});
