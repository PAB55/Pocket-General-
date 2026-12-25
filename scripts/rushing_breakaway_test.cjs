'use strict';
// Controlled post-escape geometry, not a frequency test or empirical calibration.
const {fixture}=require('./controlled_run_fixture.cjs');
 let results=[];for(let kind of ['HANDOFF','SCRAMBLE'])for(let spot of [1,20,40])for(let mobile of [7.2,9.5]){
 const setup=fixture(kind,spot,mobile);
 // Controlled post-escape state: all 11 defenders trailing and outside the lane.
 let at=kind==='HANDOFF'?(setup.meshTime()??.65):1.5;
 setup.openField();
 let e=setup.run({i:-1,result:kind,gain:0,end:at});if((kind==='HANDOFF'||mobile===9.5)&&(e.gain!==100-spot||e.deadReason!=='TOUCHDOWN'))throw Error('Open field failed '+JSON.stringify({kind,spot,mobile,gain:e.gain,reason:e.deadReason}));results.push({kind,spot,mobile,gain:e.gain,reason:e.deadReason,seconds:e.end-at});
 }console.log(JSON.stringify(results,null,2));
