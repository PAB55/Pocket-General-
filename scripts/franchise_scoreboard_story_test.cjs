'use strict';
// Compare actual checked standing and story input paths against exact previous source
// for every team's clean schedule (including byes); prove malformed scores fail closed.
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..');
const source=fs.readFileSync(root+'/index.html','utf8'),old=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null;
function extract(s,n){const lines=s.split('\n'),i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];let j=lines.findIndex((x,k)=>k>i&&x==='}');if(j<0)throw Error(n+' unclosed');return lines.slice(i,j+1).join('\n');}
function load(s,candidate){const constants=['clubs','leagueDivisions','leagueDivision'].map(k=>s.match(new RegExp('const '+k+'=.*?;'))[0]).join('\n'),names=['hash32','rng','balanceLeagueHome','leagueCalendar','ensureLeague','leagueFixture','leagueGame','leagueResults','leagueStandings','leagueScoringModel','winRecord',...(candidate?['franchiseUniqueFinal','franchiseScoreFinals','franchiseScoreCoverage']:[])];
return new Function(constants+'\nconst cl=(x,a,b)=>Math.max(a,Math.min(b,x));\n'+names.map(n=>extract(s,n)).join('\n')+'\nreturn {clubs,leagueCalendar,leagueResults,leagueStandings,leagueScoringModel,winRecord'+(candidate?',franchiseScoreFinals,franchiseScoreCoverage':'')+'};')();}
const b=load(source,true),a=old?load(old,old.includes('function franchiseScoreFinals(')):b;
const expectedRecord=c=>{const w=c.results.filter(g=>g.points>g.opp).length,l=c.results.filter(g=>g.points<g.opp).length;return w+'-'+l+'-'+(c.results.length-w-l);};
const scheduleScope={};new Function('window',fs.readFileSync(root+'/data/schedules/2026.js','utf8'))(scheduleScope);
let clean=0,scoreRows=0,byes=0,finals=0;
for(const year of [1,2,3,7,12])for(const team of a.clubs){
 const schedule=year===1?scheduleScope.PG_SCHEDULE_2026.weeks:a.leagueCalendar(year,true),c={year,team,schedule,results:[],postResults:[],week:1,pending:false};
 assert.equal(schedule.flat().length,272);
 for(let week=1;week<=19;week++){
  c.week=week;c.pending=false;const before=JSON.stringify(c),prev=a.leagueStandings(c),next=b.leagueStandings(c);
  assert.deepEqual(next.games,prev.games);assert.deepEqual(next.games,b.leagueResults(c,next.through));assert.deepEqual(next.divisions,prev.divisions);assert.equal(prev.through,next.through);assert.equal(next.excludedScoreboardRows,0);assert.equal(next.missingOwnFinals,0);
  assert.equal(a.winRecord(c),b.winRecord(c));assert.equal(b.winRecord(c),expectedRecord(c));assert.equal(b.franchiseScoreCoverage(c).incomplete,false);assert.equal(JSON.stringify(c),before);
  const checked=b.leagueScoringModel(c,next);assert.equal(checked.excluded,0);assert.equal(checked.recordedGames,c.results.length);assert.equal(checked.acceptedGames.length,prev.games.length);
  for(const r of checked.rows){const found=next.divisions.flatMap(x=>x.teams).find(x=>x.team===r.team);for(const k of ['w','l','t','pf','pa'])assert.equal(found[k],r[k]);}
  clean++;scoreRows+=next.games.length;
  if(week===19)break;
  const fixture=schedule[week-1].find(g=>g.includes(team));if(!fixture){byes++;continue;}
  const points=(week*17+team.charCodeAt(0)+year)%51,opp=(week*13+team.charCodeAt(1)+year)%44;
  c.results.push({week,opponent:fixture.find(t=>t!==team),points,opp});finals++;
  // Current week's just-finished game contributes even before advancing.
  c.pending=true;const oldEnd=a.leagueStandings(c),newEnd=b.leagueStandings(c);assert.deepEqual(oldEnd.games,newEnd.games);assert.deepEqual(oldEnd.divisions,newEnd.divisions);assert.equal(a.winRecord(c),b.winRecord(c));assert.equal(b.winRecord(c),expectedRecord(c));assert.equal(b.franchiseScoreCoverage(c).incomplete,false);clean++;
 }
 assert.equal(c.results.length,17);
}
const year=2,team='BUF',schedule=a.leagueCalendar(year,true);
const slots=schedule.flatMap((fixtures,i)=>fixtures.some(f=>f.includes(team))?[{week:i+1,opponent:fixtures.find(f=>f.includes(team)).find(t=>t!==team)}]:[]).slice(0,7);
const good=(i,points,opp)=>({...slots[i],points,opp});
const c={year,team,schedule,week:slots[6].week,pending:false,results:[good(0,24,17),good(1,13,20),good(2,31,17),good(2,32,17),good(3,999,17),{...good(4,48,7),opponent:'NOT SCHEDULED'},good(5,25,null),{...good(0,50,17),week:19},good(6,70,10)],postResults:[{...good(0,40,17),week:2},{...good(0,40,17),week:19},{...good(0,50,17),week:19}]};
const snapshot=JSON.stringify(c),st=b.leagueStandings(c),m=b.leagueScoringModel(c,st),cov=b.franchiseScoreCoverage(c);
assert.equal(b.winRecord(c),'1-1-0');assert.equal(cov.regular.length,2);assert.equal(cov.post.length,0);assert.equal(cov.excluded,10);assert.equal(cov.missing,4);assert.equal(st.missingOwnFinals,4);assert.equal(st.excludedScoreboardRows,4);assert.equal(m.excluded,4);assert.equal(m.recordedGames,2);assert.equal(JSON.stringify(c),snapshot);
assert.equal(st.games.filter(g=>g.away===team||g.home===team).length,2);
const archive={year:1,results:[{week:1,points:0,opp:0},{week:2,points:7,opp:8},{week:2,points:9,opp:8},{week:19,points:40,opp:7}],postResults:[{week:19,points:21,opp:10},{week:3,points:7,opp:3}]};
assert.equal(b.franchiseScoreFinals(archive,'regular').length,1);assert.equal(b.franchiseScoreFinals(archive,'post').length,1);assert.equal(b.winRecord(archive),'0-0-1');
console.log(JSON.stringify({cleanSnapshots:clean,scoreRows,byes,finals,malformed:{coverage:cov,record:b.winRecord(c),excludedScoreboard:st.excludedScoreboardRows},exact:!!old,independentRecordAndRollup:true},null,2));
