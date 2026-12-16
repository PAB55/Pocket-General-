'use strict';
function verify(source){
 const lines=source.split('\n'),i=lines.findIndex(x=>x.startsWith('function developQuarterback(')),j=lines.findIndex((x,k)=>k>i&&x==='}');
 if(i<0||j<0)throw Error('Missing QB development function');
 const develop=new Function(lines.slice(i,j+1).join('\n')+';return developQuarterback')();
 let checks=0;const check=(x,m)=>{if(!x)throw Error(m);checks++;};
 const player=()=>({id:'qb',pos:'QB',attrs:{accuracy:75,arm:75,mobility:75,processing:75},potential:90});
 const good={result:'COMPLETE',i:0,read:80,timing:40,chains:40,pass:20,gradeParts:{version:4,timingCompared:true,trajectoryComparable:true}},ctx=(n,year=1)=>({year,snapId:year+':1:'+n,need:10});
 const p=player();check(develop(p,good,{year:0,snapId:'x'})===null&&!p.qbDevelopment,'invalid year');
 check(develop(p,good,{year:1,snapId:''})===null&&!p.qbDevelopment,'invalid snap');
 for(let k=0;k<100;k++)develop(p,{...good,result:k%2?'COMPLETE':'INCOMPLETE'},ctx(k));
 check(p.attrs.processing===77,'processing annual cap');check(p.attrs.accuracy===78,'existing accuracy cap');check(p.attrs.arm===75&&p.attrs.mobility===75,'unrelated physical ratings unchanged');
 check(p.qbDevelopment.earned.processing===2&&p.qbDevelopment.snaps===100,'accounting');
 const frozen=JSON.stringify(p);check(develop(p,good,ctx(12))===null&&JSON.stringify(p)===frozen,'nonconsecutive replay rejected');
 const saved=JSON.parse(frozen);check(develop(saved,good,ctx(99))===null&&JSON.stringify(saved)===frozen,'replay rejected after save');
 for(let k=0;k<40;k++)develop(saved,good,ctx(k,2));check(saved.attrs.processing===78&&saved.qbDevelopment.earned.processing===1,'season reset');
 const old=JSON.stringify(saved);check(develop(saved,good,ctx(999,1))===null&&JSON.stringify(saved)===old,'old season rejected');
 const low=player();low.potential=76;for(let k=0;k<100;k++)develop(low,good,ctx(k));check(low.attrs.processing===76,'potential cap');
 for(const bad of [{...good,read:0},{...good,timing:0},{...good,chains:0},{...good,gradeParts:{...good.gradeParts,timingCompared:false}},{...good,timing:NaN},{...good,gradeParts:{...good.gradeParts,version:3}}]){
  const q=player();for(let k=0;k<100;k++)develop(q,bad,ctx(k));check(q.attrs.processing===75,'unqualified evidence cannot upgrade');
 }
 const legacy=player();develop(legacy,good,ctx(0));delete legacy.qbDevelopment.recentSnaps;delete legacy.qbDevelopment.credit.processing;delete legacy.qbDevelopment.earned.processing;
 check(develop(legacy,good,ctx(0))===null,'legacy last snap preserved');for(let k=1;k<=40;k++)develop(legacy,good,ctx(k));check(legacy.attrs.processing===76,'legacy ledger migration');
 const missing=player();delete missing.attrs.processing;for(let k=0;k<80;k++)develop(missing,good,ctx(k));check(!Object.hasOwn(missing.attrs,'processing'),'missing rating not fabricated');
 const long=player();for(let k=0;k<400;k++)develop(long,good,ctx(k));check(long.qbDevelopment.recentSnaps.length===256,'bounded save growth');check(develop(long,good,ctx(399))===null,'recent replay rejected after bound');
 check(source.includes("processing '+(d?.earned?.processing||0)"),'UI exposes processing credit');
 return {checks,scope:'Extracted production QB development function; synthetic grade fixtures, not empirical calibration or a browser test'};
}
module.exports=verify;
if(require.main===module)console.log(verify(require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8')));
