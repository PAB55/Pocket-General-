'use strict';
// Only these exact opt-in blocks may differ from the browser kernel. Any other source drift fails.
const hooks=[
  // Experimental rush coordination stays out of the neutral comparison.
  ",rushUnit=input.rushCoordination==='contain-v1'&&!scenarioInfo?.tracking&&!calledRun&&passStyle==='standard'?coordinatedRushLanes(ru):null",
  "  if(rushUnit&&time>.45&&(plan.releaseAt===null||time-plan.releaseAt>=.34)){const delayed=sim[Math.max(0,j-Math.round(.15/DT))],observed=delayed.ru[i],qbSeen=qpos(Math.max(0,time-.15)),shared=coordinatedRushTarget(rushUnit[i],observed,qbSeen,delayed.ru);if(shared)target=P(shared.x,shared.z);}\n",
  // This is a worker-only, explicitly opted-in coordination experiment.
  "input.defensiveCoordination==='zone-handoff-v1'&&!scenarioInfo?.tracking&&difficulty>=.95?coordinatedZoneAssignments(threats,bases,flags,zoneMemory,zoneEligible):",
  "if(coverageModel==='observed-leverage-v1'&&difficulty>1.05&&!scenarioInfo?.tracking&&!calledRun&&time>.45&&!modeledRole(s[5],i,cv.length)){\n const locked=man()&&i<5,k=locked?i:zone[i];\n if(k>=0&&!isBlocker(k)){\n  const lag=locked?cl(iq.manLag+(RECEIVERS[i][1]-3)*.045+(variant.name==='OFF / BAIL'?.06:variant.name==='PRESS / INSIDE'?-.035:0)+(noise(960+i*31)-.5)*.12,.055,.36):iq.recognition;\n  const seen=offset=>sim[Math.max(0,j-Math.round((lag+offset)/DT))].rx[k];\n  const bounds=locked?null:zoneResponsibility(bases,flags,i,zoneEligible);\n  target=observedLeverage(target,seen(0),seen(.12),seen(.24),{rating:scenarioInfo?.defensiveTraits?.cv?.[i]?.rating,room:goal(),man:locked,deep:deep&&!locked,left:bounds?.left,right:bounds?.right});\n }\n}",
  "    if(contactModel==='individual-v1'&&difficulty>1.05&&!scenarioInfo?.tracking){const trait=d.rusher?scenarioInfo?.defensiveTraits?.ru?.[d.i-players.cv.length]:scenarioInfo?.defensiveTraits?.cv?.[d.i];if(trait?.id)odds=individualContactOdds(odds,trait.ballContactSkill);}\n"
];
function baselineKernel(worker){for(const hook of hooks){if(worker.split(hook).length!==2)throw Error('Missing or duplicated reviewed shadow hook');worker=worker.replace(hook,'');}const receipt='readSnapShiftMomentum(input.snapShiftReceipt,';if(worker.split(receipt).length!==2)throw Error('Snap momentum interface changed');return worker.replace(receipt,'readSnapShiftMomentum(snapShiftReceipt,');}
// The browser evaluates its opt-in state locally; the worker gets that same
// Boolean via simulationInput. Normalize only this known interface boundary.
function normalizeLiveResolver(browserResolver){
 const browserGate='cover3FlightPreviewActive()?new Set():null';
 if(browserResolver.split(browserGate).length!==2)throw Error('Cover 3 preview interface changed');
 return browserResolver.replace(browserGate,'cover3FlightPreview?new Set():null');
}
module.exports={baselineKernel,normalizeLiveResolver};
