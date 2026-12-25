const assert=require('assert/strict'),fs=require('fs'),T=require(process.argv[2]+'/engine/engine2-timeline'),A=require(process.argv[2]+'/engine/simulation-worker'),B=require(process.argv[3]+'/engine/simulation-worker'),ref=require(process.argv[2]+'/scripts/live_run_reference.cjs')(fs.readFileSync(process.argv[2]+'/index.html','utf8'),fs.readFileSync(process.argv[2]+'/engine/simulation-worker.js','utf8')).liveReference;
const rows=[];let unchanged=0,active=0,others=0,pre=0;
for(const seeds of [[443011,443019],[832711,832719]])for(let seed=seeds[0];seed<seeds[1];seed++)for(const dir of [0,-1,1]){
 const x=T.demoInput(dir,seed);if(dir)x.scenarioInfo.smoothRollout=true;const R=ref(x);
 for(const releaseTick of [90,120])for(const receiver of [0,1,2,3,4])for(const type of ['bullet','touch','lob']){
  const job={kind:'render-pass-timeline',receiver,type,releaseTick},a=A.calculateSimulation(x,job),b=B.calculateSimulation(x,job);
  if(!dir||a.play.result!=='COMPLETE'){assert.deepEqual(a,b);unchanged++;continue;}
  active++;assert.deepEqual(a.play,b.play);assert.deepEqual(a.ball,b.ball);assert.equal(a.limit,b.limit);assert.equal(a.contactTime,b.contactTime);assert.deepEqual(a.entities,b.entities);
  const start=Math.ceil(a.play.arrival*60-1e-7),n=a.positions.length/44;
  let baseLab=0,baseLive=0,cand=0,baseLabMin=Infinity,baseLiveMin=Infinity,candMin=Infinity,postD=0;
  for(let j=0;j<n;j++){for(let i=2;i<44;i++){assert.equal(a.positions[j*44+i],b.positions[j*44+i]);others++;}
   if(j<start){assert.equal(a.positions[j*44],b.positions[j*44]);assert.equal(a.positions[j*44+1],b.positions[j*44+1]);pre++;continue;}
   const q=R.qb(Math.min(a.limit,j/60));for(let i=1;i<22;i++){const px=b.positions[j*44+i*2],pz=b.positions[j*44+i*2+1],da=Math.hypot(px-a.positions[j*44],pz-a.positions[j*44+1]),dl=Math.hypot(px-q.x,pz-q.z),db=Math.hypot(px-b.positions[j*44],pz-b.positions[j*44+1]);baseLab+=da<.72;baseLive+=dl<.72;cand+=db<.72;baseLabMin=Math.min(baseLabMin,da);baseLiveMin=Math.min(baseLiveMin,dl);candMin=Math.min(candMin,db);}
   postD=Math.max(postD,Math.hypot(b.positions[j*44]-a.positions[j*44],b.positions[j*44+1]-a.positions[j*44+1]));
  }
  rows.push({seed,dir,releaseTick,receiver,type,baseLab,baseLive,cand,baseLabMin,baseLiveMin,candMin,postD});
 }
}
assert.equal(active,469);assert.equal(unchanged,971);assert(rows.every(r=>!r.cand||r.baseLive&&r.candMin>=r.baseLiveMin), 'No new/worsened close-body case');
console.log(JSON.stringify({unchanged,active,otherChannelsExact:others,preFramesExact:pre,baseLabOverlap:rows.filter(r=>r.baseLab).length,baseLiveOverlap:rows.filter(r=>r.baseLive).length,candidateOverlap:rows.filter(r=>r.cand).length,newVsBoth:rows.filter(r=>r.cand&&!r.baseLive&&!r.baseLab).length,candidateMin:Math.min(...rows.map(r=>r.candMin)),rows},null,2))
