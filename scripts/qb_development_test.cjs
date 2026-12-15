'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const a=source.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),rosterStarters=(c,pos)=>c.roster.filter(p=>p.pos===pos&&c.depth.includes(p.id)),safeHistory=s=>s;'+['developQuarterback','qbDevelopmentStyle','qbDevelopmentHTML','rosterQB'].map(get).join('\n')+';return {developQuarterback,qbDevelopmentStyle,qbDevelopmentHTML,rosterQB}')();
 const p={id:'a',name:'QB A',pos:'QB',attrs:{accuracy:75,arm:75,mobility:75},potential:85,fatigue:0},backup={...p,id:'b',attrs:{...p.attrs}},c={roster:[p,backup],depth:['a']},base=[2.8,15,8,0,90,1,7.2],fresh=api.rosterQB(c,base);
 const good={result:'COMPLETE',i:0,read:80,pass:20,timing:40,chains:40,eyeScore:20,release:2.2,pressure:2,target:{z:8},gradeParts:{version:4,timingCompared:true,trajectoryComparable:true,eyesCompared:false}};
 const context=i=>({year:1,snapId:'1:1:'+i,need:10});
 assert.equal(api.developQuarterback(p,{result:'HANDOFF'},context(-1)),null);assert(!p.qbDevelopment);
 api.developQuarterback(p,good,context(0));assert.equal(api.developQuarterback(p,good,context(0)),null);assert.equal(p.qbDevelopment.snaps,1);assert(!p.qbDevelopment.skills.eyes);
 for(let i=1;i<120;i++)api.developQuarterback(p,{...good,result:i%2?'COMPLETE':'INCOMPLETE'},context(i));
 assert.equal(p.attrs.accuracy,78);assert.equal(p.attrs.arm,75);assert.equal(p.qbDevelopment.earned.accuracy,3);assert.equal(p.qbDevelopment.skills.read.n,120);assert(api.rosterQB(c,base)[3]>fresh[3]);
 for(let i=120;i<180;i++)api.developQuarterback(p,{result:'SCRAMBLE',i:-1,gain:10},context(i));
 assert.equal(p.attrs.mobility,77);assert.equal(p.qbDevelopment.earned.mobility,2);assert(api.rosterQB(c,base)[6]>fresh[6]);assert(!backup.qbDevelopment);
 const saved=JSON.parse(JSON.stringify(p));api.developQuarterback(saved,good,{year:2,snapId:'2:1:0',need:10});assert.equal(saved.qbDevelopment.earned.accuracy,0);assert.equal(saved.qbDevelopment.snaps,181);
 saved.potential=saved.attrs.accuracy;for(let i=1;i<70;i++)api.developQuarterback(saved,good,{year:2,snapId:'2:1:'+i,need:10});assert.equal(saved.attrs.accuracy,78);
 const poor={...good,read:0,pass:0,gradeParts:{version:4,trajectoryComparable:true}};for(let i=0;i<60;i++)api.developQuarterback(backup,poor,context(i));assert.equal(backup.attrs.accuracy,75);assert(backup.qbDevelopment.skills.read.mean<.2);assert(!backup.qbDevelopment.skills.timing);
 assert(api.qbDevelopmentHTML(c).includes('QB A'));assert(api.qbDevelopmentHTML(c).includes('180 evaluated snaps'));assert(source.includes('developQuarterback(qb,e,{year:c.year'));assert(source.includes('if(isCampaign()&&camp){recordStats(camp.stats,e);recordStats(camp.gameStats,e);earnRoster(camp,e)}'));
 return {passed:true,checks:24,accuracy:p.attrs.accuracy,mobility:p.attrs.mobility,backupAccuracy:backup.attrs.accuracy,style:api.qbDevelopmentStyle(p.qbDevelopment)};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
