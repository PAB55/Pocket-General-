'use strict';
const assert=require('node:assert/strict');
// The coverage-practice rule already waits for two observed vertical stems.
// Test that assignment exchange in ordinary Cover 2, without modifying the
// practice drill or offering it to any other scheme in the audit.
function patch(src){
 const key="if(scenarioInfo?.practiceCoverTwo===true&&s[5]==='Cover 2'&&difficulty>1.05";
 assert.equal(src.split(key).length,2);
 return src.replace(key,"if((scenarioInfo?.practiceCoverTwo===true||(!scenarioInfo?.practiceCoverThree&&!input.defensiveCoordination))&&s[5]==='Cover 2'&&difficulty>1.05");
}
module.exports={patch};
