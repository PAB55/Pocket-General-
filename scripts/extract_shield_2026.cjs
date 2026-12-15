'use strict';
// Extract observed situations and descriptive rushing/attempt benchmarks from NFL Shield
// game detail mirrored by SportsDataverse. No inferred coverage, EPA, or player tracking.
const normalize=t=>({LA:'LAR',LARC:'LAC',AZ:'ARI',JAC:'JAX',WSH:'WAS'}[t]||t);
const teams=new Set('BUF MIA NE NYJ BAL CIN CLE PIT HOU IND JAX TEN DEN KC LV LAC DAL NYG PHI WAS CHI DET GB MIN ATL CAR NO TB ARI LAR SF SEA'.split(' '));
function extract(game,path,sha){
 const key=path.split('/').pop().replace(/\.json$/,'');
 const m=/^2026_(\d{2})_([A-Z]+)_([A-Z]+)$/.exec(key);
 if(!m||game.season!==2026||game.week!==+m[1]||game.seasonType!=='REG'||!['FINAL','FINAL_OVERTIME'].includes(game.summary?.phase)||!Array.isArray(game.driveChart?.plays)||game.driveChart.plays.length<100||!game.driveChart.plays.some(p=>p.playType==='END_GAME'))throw Error('Incomplete or non-final game');
 const away=normalize(m[2]),home=normalize(m[3]);if(!teams.has(away)||!teams.has(home)||away===home)throw Error('Invalid matchup');
 const scores=(game.driveChart.scoringSummaries||[]).filter(x=>Number.isFinite(x.scoringPlayId)&&Number.isFinite(x.homeScore)&&Number.isFinite(x.awayScore)).sort((a,b)=>a.scoringPlayId-b.scoringPlayId);
 const rows=[],seen=new Set(),observations={};let h=0,a=0,k=0;
 const blank=()=>({pass:0,complete:0,incomplete:0,pick:0,unclassifiedPass:0,completeYards:0,sack:0,rush:0,rushYards:0,rush20:0,rushNegative:0,scramble:0,scrambleYards:0});
 for(const p of [...game.driveChart.plays].sort((x,y)=>x.playId-y.playId)){
  while(k<scores.length&&scores[k].scoringPlayId<p.playId){h=scores[k].homeScore;a=scores[k].awayScore;k++;}
  if(p.playDeleted||!['PASS','SACK','RUSH'].includes(p.playType)||seen.has(p.playId)||!Number.isInteger(p.playId))continue;
  const off=normalize((p.prePlayByPlay||'').trim().split(/\s+/)[0]),def=off===home?away:off===away?home:null;
  const yl=/^([A-Z]+)\s+(\d+)$/.exec(p.yardLine||''),clock=/^(\d*):(\d{2})$/.exec(p.clockTime||'');
  const spot=p.yardLine==='50'?50:yl?(normalize(yl[1])===off?+yl[2]:normalize(yl[1])===def?100-+yl[2]:NaN):NaN;
  const down=p.down,need=p.yardsRemaining,quarter=p.quarter,seconds=clock?+clock[1]*60+ +clock[2]:NaN;
  if(!def||!Number.isInteger(spot)||spot<1||spot>99||!Number.isInteger(need)||need<1||need>100-spot||!Number.isInteger(down)||down<1||down>4||!Number.isInteger(quarter)||quarter<1||quarter>5||!Number.isFinite(seconds)||seconds>900)continue;
  const desc=p.playDescription||'',gain=p.yardsGained;seen.add(p.playId);
  if(/No Play/i.test(desc))continue;
  if(!/PENALTY|kneels|spikes/i.test(desc)&&Number.isFinite(gain)){
   const b=observations[off]||(observations[off]=blank());
   if(p.playType==='SACK')b.sack++;
   else if(p.playType==='RUSH'){if(/scrambles/i.test(desc)){b.scramble++;b.scrambleYards+=gain;}else{b.rush++;b.rushYards+=gain;b.rush20+=+(gain>=20);b.rushNegative+=+(gain<0);}}
   else {b.pass++;if(/intercepted/i.test(desc))b.pick++;else if(/incomplete/i.test(desc))b.incomplete++;else if(/pass (?:short|deep|complete)/i.test(desc)&&/ to /i.test(desc)){b.complete++;b.completeYards+=gain;}else b.unclassifiedPass++;}
  }
  if(p.playType==='RUSH')continue;
  const os=off===home?h:a,ds=off===home?a:h,after=scores[k]?.scoringPlayId===p.playId?scores[k]:null;
  rows.push({id:'SHIELD:'+key+':'+p.playId,season:2026,week:game.week,offense:off,defense:def,down,need,spot,quarter,seconds,offScore:os,defScore:ds,scoreDiff:os-ds,apiSource:'SHIELD',shotgun:+/\(Shotgun\)/i.test(desc),noHuddle:+/No Huddle/i.test(desc),original:{text:desc.slice(0,500),gain:Number.isFinite(gain)?gain:null,date:game.date,offAfter:after?(off===home?after.homeScore:after.awayScore):os,defAfter:after?(off===home?after.awayScore:after.homeScore):ds}});
 }
 if(rows.length<15||new Set(rows.map(r=>r.offense)).size!==2)throw Error('Insufficient passing situations');
 return {rows,source:{path,blob_sha:sha,week:game.week,plays:rows.length},observations};
}
function makeWeek(week,results,excluded,expected){
 const rows=results.flatMap(r=>r.rows).sort((a,b)=>a.id.localeCompare(b.id)),sources=results.map(r=>r.source).sort((a,b)=>a.path.localeCompare(b.path));
 if(!rows.length||new Set(rows.map(x=>x.id)).size!==rows.length||new Set(sources.map(x=>x.path)).size!==sources.length||sources.length+excluded.length!==expected)throw Error('Incomplete accounting or duplicate rows');
 const observed={};for(const r of results)for(const [team,stats] of Object.entries(r.observations)){const t=observed[team]||(observed[team]={});for(const [k,v] of Object.entries(stats))t[k]=(t[k]||0)+v;}
 return {season:2026,generated_at:'2026-12-14',source:'NFL Shield game detail via SportsDataverse; actual historical situations; tactics modeled',sourceType:'shield-sample',source_repo:'https://github.com/sportsdataverse/nfl-raw',coverage:{games:sources.length,weeks:[week],teams:new Set(rows.flatMap(x=>[x.offense,x.defense])).size,excluded,expected_games:expected},sources,observations:{method:'Description-classified, eligible non-penalty scrimmage plays; unknown pass outcomes counted separately; scrambles separate from other rushes; not official totals or tracking',teams:observed},plays:rows};
}
module.exports={extract,makeWeek};
