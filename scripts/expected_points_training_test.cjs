'use strict';
const assert=require('node:assert/strict'),{train,normalize,predict}=require('./train_expected_points.cjs');
function audit(){
 const rows=[];
 for(const season of [2023,2024,2025])for(let i=0;i<1800;i++){
  const spot=1+(i*17%99),down=1+i%4,need=Math.min(100-spot,1+i*7%20),half=i*43%1801;
  rows.push({season,down,ydstogo:need,yardline_100:100-spot,half_seconds_remaining:half,posteam_timeouts_remaining:i%4,defteam_timeouts_remaining:Math.floor(i/3)%4,ep:-1+spot*.055-down*.25-need*.035,qtr:1+i%4,game_id:season+'_'+Math.floor(i/100),play_id:i,season_type:'REG',play_type:'pass',posteam:'BUF',home_team:i%2?'BUF':'MIA',roof:i%3?'open':'closed'});
 }
 const config={minRows:1000,minGroup:20},result=train(rows,config);
 assert.equal(result.referenceGatePassed,true);assert.equal(result.releaseEligible,false);
 assert.equal(result.split.counts.test,1800);assert.ok(result.test.all.rmse<result.test.all.lookupRMSE);
 assert.deepEqual(train(rows,config),result);
 assert.throws(()=>train([...rows,rows[0]],config),/Duplicate/);
 assert.throws(()=>train(rows,{...config,testYear:2024}),/chronological/);
 assert.throws(()=>train(rows.slice(0,3600),config),/test split too small/);
 const leaked=rows.map((r,i)=>i===3600?{...r,game_id:rows[0].game_id,play_id:99999}:r);
 assert.throws(()=>train(leaked,config),/Game leakage/);
 for(const bad of [{ep:null},{ep:''},{qtr:5},{ydstogo:1000},{roof:null},{posteam_timeouts_remaining:4}])assert.equal(normalize({...rows[0],...bad}),null);
 const shifted=rows.map(r=>r.season===2025?{...r,ep:r.ep+3}:r),failed=train(shifted,config);
 assert.equal(failed.referenceGatePassed,false);assert.equal(failed.releaseEligible,false);
 assert.deepEqual(failed.weights,result.weights);
 assert.throws(()=>predict(normalize(rows[0]),[NaN]),/Invalid model weights/);
 return {syntheticRows:rows.length,chronologicalSplit:true,duplicateAndLeakageRejected:true,shiftedHoldoutRejected:true,referenceGatePassed:result.referenceGatePassed,releaseEligible:result.releaseEligible};
}
module.exports=audit;
if(require.main===module)console.log(audit());
