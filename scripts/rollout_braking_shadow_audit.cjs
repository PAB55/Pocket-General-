const fs=require('fs'),assert=require('assert/strict'),root=require('node:path').resolve(__dirname,'..');
const W=require(root+'/engine/simulation-worker'),B=require(require('node:path').resolve(process.argv[2]));
const lab=require(root+'/scripts/diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require(root+'/scripts/physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
let control=0,pairs=0,passes=0,unchanged=0,changed={},total={},motion=[{n:0,high60:0,high150:0,peak:0,mean:0},{n:0,high60:0,high150:0,peak:0,mean:0}],releaseOutcomes={},samples=[];
function motionStats(r,which,ex){const m=motion[which],n=r.positions.length/44;for(let k=Math.ceil(ex*60)+2;k<n;k++){if(k/60>r.limit+1e-8)break;const x=i=>r.positions[i*44],z=i=>r.positions[i*44+1],a=3600*Math.hypot(x(k)-2*x(k-1)+x(k-2),z(k)-2*z(k-1)+z(k-2));m.n++;m.high60+=a>60;m.high150+=a>150;m.peak=Math.max(m.peak,a);m.mean+=a;}}
for(let i=0;i<96;i++){
 let q=lab.scenario('braking-shadow-Dec23-new:'+i,true),cover=covers[i%6],v=lab.input(q,cover);v.ex=0.75+(i%4)*.2;
 for(const dir of [-1,0,1]){
  const x=structuredClone(v);if(dir){x.extended=true;x.side=dir;x.scenarioInfo.playerRollout=true;}
  const baseline=B.calculateSimulation(x,{kind:'render-timeline'}),off=W.calculateSimulation(x,{kind:'render-timeline'});
  assert.deepEqual(off,baseline,'flag off drift');
  const on=structuredClone(x);on.scenarioInfo.smoothRollout=true;
  const trial=W.calculateSimulation(on,{kind:'render-timeline'});
  if(!dir){assert.deepEqual(trial,baseline,'pocket control changed');control++;}else{
   pairs++;motionStats(baseline,0,x.ex);motionStats(trial,1,x.ex);
   const shift=trial.limit-baseline.limit;total.limitDelta=(total.limitDelta||0)+shift;total.limitChanged=(total.limitChanged||0)+(Math.abs(shift)>1e-8);
  }
  for(const k of [0,1]){
   const job={kind:'render-pass-timeline',receiver:(i+2*k)%5,type:['bullet','touch','lob'][(i+k)%3],releaseTick:Math.round((dir?x.ex+.35+k*.55:1.0+k*.6)*60)};
   const a=B.calculateSimulation(x,job),b=W.calculateSimulation(on,job);
   if(!dir){assert.deepEqual(a,b,'pocket throw control changed');control++;continue;}
   passes++;let ar=a.play,br=b.play;releaseOutcomes[ar.result]=(releaseOutcomes[ar.result]||[0,0]);releaseOutcomes[ar.result][0]++;releaseOutcomes[br.result]=(releaseOutcomes[br.result]||[0,0]);releaseOutcomes[br.result][1]++;
   if(ar.result===br.result&&ar.gain===br.gain)unchanged++;else{let key=ar.result+'→'+br.result;changed[key]=(changed[key]||0)+1;if(samples.length<12)samples.push({i,dir,cover,job,ar,br});}
  }
 }
}
console.log(JSON.stringify({pairs,passes,control,unchanged,changed,releaseOutcomes,motion:motion.map(m=>({...m,mean:m.mean/m.n})),pocket:total,samples},null,2))
