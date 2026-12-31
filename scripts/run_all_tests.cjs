'use strict';
// Runs every test script in this folder, two at a time, and lists the ones that fail.
//   node scripts/run_all_tests.cjs          every test script
//   node scripts/run_all_tests.cjs WORD     only those with WORD in the file name (upper or lower case)
// Test scripts are *_test.cjs, *_regression.cjs and test_*.py. Each runs with no arguments, from the
// repository root, and is stopped after two minutes. Exit code: 0 all passed, 1 otherwise
// (also when no script name has WORD).
// Nothing is written to the repository; the run also fails if any repository file changed meanwhile.
const {spawn,execFileSync}=require('node:child_process'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');

const AT_ONCE=2,LIMIT_MS=120000,KEEP=1<<20;
const root=path.resolve(__dirname,'..');
const tests=fs.readdirSync(__dirname).filter(f=>/_(test|regression)\.cjs$|^test_.*\.py$/.test(f)).sort();
const args=process.argv.slice(2),word=args[0];
const chosen=word?tests.filter(f=>f.toLowerCase().includes(word.toLowerCase())):tests;

// Some scripts save a report when these are set; never let that happen from here.
const env={...process.env,PYTHONDONTWRITEBYTECODE:'1'};
delete env.AUDIT_JSON;delete env.AUDIT_PROGRESS;

function snapshot(){
 const names=execFileSync('git',['ls-files','-z','--cached','--others','--exclude-standard'],{cwd:root,encoding:'utf8',maxBuffer:1<<28}).split('\0').filter(Boolean);
 return new Map(names.map(name=>{
  try{return [name,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex')];}
  catch(error){return [name,error.code];}
 }));
}

const running=new Set();
// Each script leads its own process group, so stopping the group also stops anything it started.
function stop(child){try{process.kill(-child.pid,'SIGKILL');}catch{}}

function reason(stderr,stdout){
 const lines=(stderr.trim()||stdout.trim()).split('\n').map(line=>line.trim()).filter(Boolean);
 const line=lines.find(line=>/^(\w+\.)*\w*Error\b/.test(line))||lines.at(-1)||'no output';
 return line.length>160?line.slice(0,157)+'...':line;
}

function run(name){
 return new Promise(resolve=>{
  const started=Date.now(),python=name.endsWith('.py');
  const child=spawn(python?'python3':process.execPath,[path.join('scripts',name)],{cwd:root,env,detached:true,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='',timedOut=false,startError=null;
  running.add(child);
  // Keep reading after the cap, or a noisy script would block on a full pipe.
  child.stdout.setEncoding('utf8').on('data',text=>{stdout=(stdout+text).slice(-KEEP);});
  child.stderr.setEncoding('utf8').on('data',text=>{stderr=(stderr+text).slice(-KEEP);});
  const timer=setTimeout(()=>{timedOut=true;stop(child);},LIMIT_MS);
  child.on('error',error=>{startError=error;});
  child.on('close',(code,signal)=>{
   clearTimeout(timer);running.delete(child);
   if(child.pid)stop(child);
   let failure=null;
   if(startError)failure=`could not start: ${startError.message}`;
   else if(timedOut)failure=`stopped after ${LIMIT_MS/1000} seconds`;
   else if(signal)failure=`killed by ${signal}`;
   else if(code!==0)failure=`exit ${code}: ${reason(stderr,stdout)}`;
   resolve({name,failure,seconds:(Date.now()-started)/1000});
  });
 });
}

for(const [signal,code] of [['SIGINT',130],['SIGTERM',143],['SIGHUP',129]])process.on(signal,()=>{
 for(const child of running)stop(child);
 console.log(`\nInterrupted by ${signal}; the run is incomplete.`);
 process.exit(code);
});

function refuse(message){console.error(message);process.exitCode=1;}

async function main(){
 if(!tests.length)throw Error('No test scripts found in '+__dirname);
 if(args.length>1||word==='')return refuse('Give one word, or none to run every test script.');
 if(!chosen.length)return refuse(`No test script has "${word}" in its name; nothing was run.`);
 const before=snapshot(),results=[],started=Date.now();
 let next=0;
 console.log(`Running ${chosen.length}${word?` of ${tests.length}`:''} test scripts${word?` with "${word}" in the name`:''}, ${AT_ONCE} at a time.`);
 await Promise.all(Array.from({length:AT_ONCE},async()=>{
  while(next<chosen.length){
   const result=await run(chosen[next++]);
   results.push(result);
   console.log(`[${results.length}/${chosen.length}] ${result.failure?'FAIL':'ok  '} ${result.name} (${result.seconds.toFixed(1)}s)`);
  }
 }));
 const failed=results.filter(result=>result.failure).sort((a,b)=>a.name<b.name?-1:1);
 const after=snapshot(),changed=[...new Set([...before.keys(),...after.keys()])].filter(name=>before.get(name)!==after.get(name));
 if(failed.length){
  console.log(`\nFailed (${failed.length}):`);
  for(const {name,failure} of failed)console.log(`  ${name}\n      ${failure}`);
 }
 if(changed.length)console.log(`\nWARNING: repository files changed during the run:\n  ${changed.join('\n  ')}`);
 console.log(`\n${results.length-failed.length} passed, ${failed.length} failed, ${results.length} total in ${Math.round((Date.now()-started)/1000)}s.`);
 process.exitCode=failed.length||changed.length?1:0;
}
main().catch(error=>{console.error(error);process.exitCode=1;});
