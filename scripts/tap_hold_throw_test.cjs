const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const a=html.indexOf('const TAP_HOLD_SECONDS='),b=html.indexOf('const tapGesture=createTapThrowGesture();',a);
const make=new Function(html.slice(a,b)+';return createTapThrowGesture;')();
const tests=[];
function test(label,fn){fn(make());tests.push(label)}
test('tap waits then lob once',g=>{
 assert(g.begin(0,1,1));assert.equal(g.end(1,1.05),null);assert.equal(g.step(1.26),null);assert.deepEqual(g.step(1.28),{i:0,type:'lob'});assert.equal(g.step(2),null);
});
test('holding releases bullet exactly once',g=>{
 assert(g.begin(1,8,2));assert.equal(g.step(2.24),null);assert.deepEqual(g.step(2.25),{i:1,type:'bullet'});assert.equal(g.end(8,2.3),null);assert.equal(g.step(2.5),null);
});
test('double tap commits bullet same receiver',g=>{
 assert(g.begin(2,1,1));g.end(1,1.03);assert(g.begin(2,2,1.12));assert.deepEqual(g.end(2,1.16),{i:2,type:'bullet'});assert.equal(g.step(3),null);
});
test('different receiver supersedes the pending target',g=>{
 g.begin(2,1,1);g.end(1,1.03);g.begin(3,2,1.12);assert.equal(g.end(2,1.16),null);assert.deepEqual(g.step(1.4),{i:3,type:'lob'});
});
test('gesture cancellation cannot release a phantom pass',g=>{
 g.begin(0,1,1);g.end(1,1.01);g.cancel();assert.equal(g.step(10),null);g.begin(0,2,2);assert(!g.cancel(1));assert(g.cancel(2));assert.equal(g.step(10),null);
});
test('ignore wrong pointer and repeated down',g=>{
 assert(g.begin(1,7,2));assert(!g.begin(0,8,2.01));assert.equal(g.end(8,2.1),null);assert(g.active(7));assert.deepEqual(g.end(7,2.3),{i:1,type:'bullet'});
});
test('wall time cannot determine a gesture',g=>{
 g.begin(1,1,1);g.end(1,1);for(let i=0;i<600;i++)assert.equal(g.step(1),null);assert.deepEqual(g.step(1.23),{i:1,type:'lob'});
});
assert(html.includes("function tapHoldMode(){return !eliteMode()"));
assert(html.indexOf("if(phase==='live'&&pocketClosed())return closePocket();if(phase==='live'&&dispatchSnapAction())return;if(phase==='live'&&tapHoldAdvance())return")>0,'close pocket before gesture');
assert(html.includes("normalizeThrowTiming(readStore('pg-throw-timing-v1',{}).mode)"));
assert(html.includes("if(queueSnapAction('pass',intent.type))return false;"));
assert(html.includes("if(document.hidden)cancelTapHold()"));
console.log(JSON.stringify({passed:tests.length,tests}));
