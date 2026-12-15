'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source,profile){
 const lines=source.split('\n'),get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];return lines.slice(i,lines.findIndex((x,k)=>k>i&&x==='}')+1).join('\n');};
 const api=new Function('const P=(x,z)=>({x,z}),cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),safeHistory=String;'+['leadThrow','eliteWeather','qbPortraitURL','portraitHTML'].map(get).join('\n')+';return {leadThrow,eliteWeather,qbPortraitURL,portraitHTML};')();
 let flight=(type,weather)=>api.leadThrow({x:0,z:-5},type,1,()=>({x:0,z:25}),1,100,weather);
 for(let type of ['bullet','touch','lob']){let clear=flight(type,'clear'),rain=flight(type,'rain'),wind=flight(type,'headwind');assert(rain.travel>clear.travel&&wind.travel>clear.travel);assert(Math.abs(rain.height(rain.travel)-1.85)<1e-8);}
 assert(flight('bullet','rain').travel/flight('bullet','clear').travel>flight('lob','rain').travel/flight('lob','clear').travel);
 assert(flight('lob','headwind').travel/flight('lob','clear').travel>flight('bullet','headwind').travel/flight('bullet','clear').travel);
 assert.equal(api.eliteWeather(false,2),'clear');assert.equal(new Set([0,1,2].map(x=>api.eliteWeather(true,x))).size,3);
 for(let id of Object.values(profile.qbIds))assert(/^https:\/\/a\.espncdn\.com\/i\/headshots\/nfl\/players\/full\/\d+\.png$/.test(api.qbPortraitURL(id)));
 assert.equal(api.qbPortraitURL('unknown'),'');assert(!api.portraitHTML('New QB','').includes('<img'));
 return {weatherCases:8,portraitMappings:Object.keys(profile.qbIds).length,unknownIdentityFallback:true};
}
module.exports=verify;
if(require.main===module){let root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),JSON.parse(fs.readFileSync(path.join(root,'data/profiles/2026.json'),'utf8')).profile));}
