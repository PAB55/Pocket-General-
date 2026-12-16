'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const smoke=require('./full_game_smoke_test.cjs'),api=require('../engine/contact-progression.js'),worker=require('../engine/simulation-worker.js');
const {controller}=require('./full_game_learning_controller.cjs'),{evaluate}=require('./full_game_learning_audit.cjs');
// Deliberately warm every synthetic defender slot to test wiring, not effectiveness.
const snapshot={schema:1,qb:{},defenders:{}};
for(const role of ['coverage','rush'])for(let i=0;i<11;i++){
 const history=snapshot.defenders[role+':'+i]=api.createContactHistory();
 for(let j=0;j<30;j++)assert.ok(api.recordContact(history,{id:'fixture:'+j,pick:.2,tip:.3,outcome:j<20?'pick':'tip'}));
 const skill=api.confidenceSkill(history);assert.ok(skill.pick!==1||skill.tip!==1);
}
const receipt=evaluate(source,smoke,api,worker,controller,snapshot,200);
assert.equal(receipt.neutralParity,true);
for(const arm of ['neutral','offense'])assert.equal(receipt.results[arm].metrics.defenderOddsChanged,0);
assert.ok(receipt.results.both.metrics.defenderOddsChanged>0,'Warmed defensive arm must change real contact odds in the full-game harness');
assert.equal(receipt.defenderTreatmentExercised,true);
assert.equal(receipt.deploy,false);
console.log(JSON.stringify({neutralParity:true,warmedFixtureDefenderOddsChanged:receipt.results.both.metrics.defenderOddsChanged,deploy:false}));
