'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const lines=s.split('\n'),get=n=>{let i=lines.findIndex(l=>l.startsWith('function '+n+'('));return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function('const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,goal=()=>70,difficulty=1.13,defenseIQ=()=>({eyePull:1.3});'+get('competitiveZoneTarget')+'\n'+get('zoneResponsibility')+';return {competitiveZoneTarget,zoneResponsibility}')();
 const bases=[{x:-20,z:6},{x:0,z:10},{x:20,z:6},{x:-14,z:27},{x:14,z:27}],flags=[false,false,false,true,true],eligible=bases.map(()=>true),v={flat:0},start={x:-14,z:12},bound=api.zoneResponsibility(bases,flags,3,eligible),target=(r,time,scheme='Cover 2')=>api.competitiveZoneTarget(bases[3],r,true,null,v,time,start,scheme,bound);
 assert(bound.right<3&&bound.left===-25.5);assert(target(null,0).z===12);assert(target(null,1.65).z===20);
 assert(target({x:22,z:24},2).x<=bound.right);assert(target({x:-12,z:24},2).z>=27);assert(target({x:-12,z:2},2).z>=18.8);
 const flat=api.competitiveZoneTarget(bases[0],{x:-19,z:20},false,null,v,2,{x:-20,z:5},'Cover 2',api.zoneResponsibility(bases,flags,0,eligible));assert(flat.z<=9.7);
 const mirror=api.competitiveZoneTarget(bases[4],{x:12,z:24},true,null,v,2,{x:14,z:12},'Cover 2',api.zoneResponsibility(bases,flags,4,eligible));assert(mirror.x===-target({x:-12,z:24},2).x&&mirror.z===target({x:-12,z:24},2).z);
 assert(target(null,2,'Cover 4').z<target(null,2,'Cover 2').z);
 return {checks:9};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
