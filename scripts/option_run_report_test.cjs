'use strict';
const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=s.slice(s.indexOf('function optionRunReport('),s.indexOf('function runMenu('));
const {optionRunReport:r,optionCallDirection:d,powerReadApproximation:p}=new Function(part+'return {optionRunReport,optionCallDirection,powerReadApproximation};')();
for(const name of ['ZONE READ','POWER READ'])for(const called of ['LEFT','RIGHT'])for(const choice of ['GIVE','KEEP']){
 const lane=choice==='KEEP'?(called==='LEFT'?'RIGHT':'LEFT'):called,raw=name+' '+lane+' · '+choice;
 assert.equal(r(raw),name+' '+called+' · '+(choice==='KEEP'?'QB KEEP ':'RB GIVE ')+lane+(name==='POWER READ'?' · backside power option approximation':''));
 assert.equal(d({name,option:true,qb:choice==='KEEP',dir:lane==='LEFT'?-1:1}),called==='LEFT'?-1:1);
}
assert.equal(r('POWER LEFT'),'POWER LEFT');assert.equal(r('RPO HANDOFF'),'RPO HANDOFF');assert.equal(r('POWER READ'), 'POWER READ');assert.equal(r(undefined),undefined);
assert.equal(p({name:'ZONE READ'}),'');assert.match(p({name:'POWER READ'}),/not the standard playside Power Read/);
console.log('Recorded original option call and actual carrier lane separated; standard Power Read approximation disclosed; non-option exact.');
