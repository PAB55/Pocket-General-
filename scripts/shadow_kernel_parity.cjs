'use strict';
// Only these exact opt-in blocks may differ from the browser kernel. Any other source drift fails.
const hooks=[
  "if(coverageModel==='observed-leverage-v1'&&difficulty>1.05&&!scenarioInfo?.tracking&&!calledRun&&time>.45&&!modeledRole(s[5],i,cv.length)){\n const locked=man()&&i<5,k=locked?i:zone[i];\n if(k>=0&&!isBlocker(k)){\n  const lag=locked?cl(iq.manLag+(RECEIVERS[i][1]-3)*.045+(variant.name==='OFF / BAIL'?.06:variant.name==='PRESS / INSIDE'?-.035:0)+(noise(960+i*31)-.5)*.12,.055,.36):iq.recognition;\n  const seen=offset=>sim[Math.max(0,j-Math.round((lag+offset)/DT))].rx[k];\n  const bounds=locked?null:zoneResponsibility(bases,flags,i,zoneEligible);\n  target=observedLeverage(target,seen(0),seen(.12),seen(.24),{rating:scenarioInfo?.defensiveTraits?.cv?.[i]?.rating,room:goal(),man:locked,deep:deep&&!locked,left:bounds?.left,right:bounds?.right});\n }\n}",
  "    if(contactModel==='individual-v1'&&difficulty>1.05&&!scenarioInfo?.tracking){const trait=d.rusher?scenarioInfo?.defensiveTraits?.ru?.[d.i-players.cv.length]:scenarioInfo?.defensiveTraits?.cv?.[d.i];if(trait?.id)odds=individualContactOdds(odds,trait.ballContactSkill);}\n"
];
function baselineKernel(worker){for(const hook of hooks){if(worker.split(hook).length!==2)throw Error('Missing or duplicated reviewed shadow hook');worker=worker.replace(hook,'');}return worker;}
module.exports={baselineKernel};
