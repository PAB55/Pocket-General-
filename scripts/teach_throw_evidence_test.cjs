'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const part=s.match(/^function actualPassExplanation\(e\)\{[^]*?^\}/m)?.[0];
assert(part);const reason=new Function(s.match(/^function recordedCatchHeight\(e\)\{[^]*?^\}/m)[0]+'\n'+part+';return actualPassExplanation')();
const base={i:1,release:1.19,end:2.1,result:'INCOMPLETE'};
const attempt={elapsed:.33,separation:6.21,reach:.42};
let r=reason({...base,deadReason:'DROPPED PASS',catchAttempt:attempt});
assert.equal(r.label,'View catch attempt');assert.equal(r.at,1.52);assert.match(r.message,/open receiver.*drop.*6\.2 yd.*0\.4 yd/);
r=reason({...base,deadReason:'CONTESTED PASS BREAKUP',catchAttempt:{...attempt,separation:1.25}});
assert.match(r.message,/contest/);assert.doesNotMatch(r.message,/open receiver/);
r=reason({...base,deadReason:'OFF TARGET · DIFFICULT CATCH',catchAttempt:attempt,offTarget:true});assert.match(r.message,/off target/);
r=reason({...base,deadReason:'OFF TARGET · INCOMPLETE',offTarget:true});assert.match(r.message,/didn’t give/);
r=reason({...base,deadReason:'BATTED AT LINE',passContact:{kind:'tip',at:.23,rusher:true,nearLine:true}});
assert.equal(r.label,'View deflection');assert.equal(r.at,1.42);assert.match(r.message,/batted/);
r=reason({...base,deadReason:'NO REACHABLE CATCH · TIMING / TRAJECTORY'});assert.match(r.message,/No catch attempt/);assert.equal(r.at,base.end);
r=reason({...base,deadReason:'PASS OUT OF BOUNDS'});assert.match(r.message,/out of bounds/);
r=reason({...base,result:'INTERCEPTION',passContact:{kind:'pick',at:.77}});assert.equal(r.label,'View interception');assert.equal(r.at,1.96);
r=reason({...base,result:'INTERCEPTION',passContact:{kind:'tip',at:.43},tipRecovery:{secured:true,time:.68}});
assert.equal(r.label,'View tipped interception');assert.equal(r.at,1.87);assert.match(r.message,/another caught it/);
r=reason({...base,result:'COMPLETE',passContact:{kind:'tip',at:.41},tipRecovery:{secured:true,offense:true,time:.66}});
assert.equal(r.label,'View tipped catch');assert.equal(r.at,1.85);assert.match(r.message,/intended receiver caught/);


assert.equal(reason({...base,result:'COMPLETE'}),null);assert.equal(reason({...base,i:-1,result:'SACK'}),null);
assert(s.includes("t=evidence.at;draw();"));assert(s.includes("Decision grade '+e.score+'/200"));
console.log('Teach Tape says what happened and scrubs to the actual recorded event.');
