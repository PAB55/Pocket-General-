/* NFL Big Data Bowl 2025 (2022 season) private browser importer.
   No source data is included. Only complete 11-personnel, five-route passing snaps qualify. */
(function(root){
 const num=v=>v==null||String(v).trim()===''||/^(NA|NULL|NAN)$/i.test(v)?null:Number.isFinite(Number(v))?Number(v):null;
 const flag=v=>/^(true|t)$/i.test(String(v))||num(v)===1;
 const coverage=v=>({COVER0:'Cover 0 blitz',COVER1:'Cover 1',COVER2:'Cover 2',COVER2MAN:'Cover 2 Man','2MAN':'Cover 2 Man',COVER3:'Cover 3',COVER4:'Cover 4',QUARTERS:'Cover 4',COVER6:'Cover 6',COVER9:'Cover 9'})[String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'')]||null;
 const deep=c=>({'Cover 0 blitz':0,'Cover 1':1,'Cover 2':2,'Cover 2 Man':2,'Cover 3':3,'Cover 4':4,'Cover 6':3,'Cover 9':3})[c];
 const man=c=>['Cover 0 blitz','Cover 1','Cover 2 Man'].includes(c);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const clean=v=>String(v||'').replace(/[\x00-\x1f<>]/g,' ').slice(0,100);
 function builder(){
  let games=new Map(),players=new Map(),plays=new Map(),pp=new Map(),rows=[],seen=new Set(),current=null,stats={eligible:0,accepted:0,skipped:0};
  const key=v=>v('gameId')+':'+v('playId');
  const reader=fn=>{let idx=null;return(row,head)=>{idx??=Object.fromEntries(head.map((x,i)=>[x,i]));fn(k=>row[idx[k]])}};
  let game=reader(v=>{if(num(v('season'))===2022)games.set(v('gameId'),{week:num(v('week')),home:v('homeTeamAbbr'),away:v('visitorTeamAbbr'),date:v('gameDate')})});
  let player=reader(v=>players.set(v('nflId'),{pos:v('position'),name:clean(v('displayName'))}));
  let play=reader(v=>{
   let g=games.get(v('gameId')),cov=coverage(v('pff_passCoverage')),down=num(v('down')),need=num(v('yardsToGo')),line=num(v('yardlineNumber')),off=v('possessionTeam'),def=v('defensiveTeam'),clock=String(v('gameClock')).match(/^(\d+):(\d+)$/),spot=line===50?50:v('yardlineSide')===off?line:100-line;
   if(!g||!cov||!['C','I','IN'].includes(v('passResult'))||!flag(v('isDropback'))||v('playNullifiedByPenalty')==='Y'||flag(v('qbSpike'))||!Number.isInteger(down)||down<1||down>4||!Number.isInteger(line)||line<1||line>50||!Number.isInteger(spot)||spot<1||spot>99||!Number.isInteger(need)||need<1||need>100-spot||!clock||![g.home,g.away].includes(off)||![g.home,g.away].includes(def)||off===def)return;
   let home=off===g.home,offScore=num(v(home?'preSnapHomeScore':'preSnapVisitorScore')),defScore=num(v(home?'preSnapVisitorScore':'preSnapHomeScore'));
   plays.set(key(v),{id:'BDB2025:'+key(v),season:2022,week:g.week,offense:off,defense:def,down,need,spot,quarter:num(v('quarter')),seconds:Number(clock[1])*60+Number(clock[2]),offScore,defScore,scoreDiff:offScore!=null&&defScore!=null?offScore-defScore:0,coverage:cov,coverageRaw:clean(v('pff_passCoverage')),formation:clean(v('offenseFormation')),timeToThrow:num(v('timeToThrow')),apiSource:'BDB2025',original:{text:String(v('playDescription')||'').slice(0,500),gain:num(v('yardsGained')),actualEPA:num(v('expectedPointsAdded')),actualWPA:num(v(home?'homeTeamWinProbabilityAdded':'visitorTeamWinProbabilityAdded'))}});
  });
  let playerPlay=reader(v=>{let k=key(v),p=plays.get(k),id=v('nflId'),meta=players.get(id);if(!p||!meta)return;let a=pp.get(k)||[];a.push({id,...meta,team:v('teamAbbr'),route:flag(v('wasRunningRoute')),label:clean(v('routeRan')),rush:flag(v('wasInitialPassRusher')),target:flag(v('wasTargettedReceiver')),match:v('pff_primaryDefensiveCoverageMatchupNflId'),assignment:clean(v('pff_defensiveCoverageAssignment'))});pp.set(k,a)});
  function metadata(k){let p=plays.get(k),a=pp.get(k);if(!p||!a||a.length!==22||new Set(a.map(x=>x.id)).size!==22)return null;
   let off=a.filter(x=>x.team===p.offense),def=a.filter(x=>x.team===p.defense),qb=off.filter(x=>x.pos==='QB'),ol=off.filter(x=>['C','G','T','OG','OT','OL'].includes(x.pos)),wr=off.filter(x=>x.pos==='WR'&&x.route),te=off.filter(x=>x.pos==='TE'&&x.route),rb=off.filter(x=>['RB','FB'].includes(x.pos)&&x.route),ru=def.filter(x=>x.rush),cv=def.filter(x=>!x.rush);
   if(off.length!==11||def.length!==11||qb.length!==1||ol.length!==5||wr.length!==3||te.length!==1||rb.length!==1||ru.length<2||ru.length>7||cv.length<deep(p.coverage)||man(p.coverage)&&cv.length<5+deep(p.coverage))return null;
   return {p,qb:qb[0],ol,wr,te:te[0],rb:rb[0],ru,cv};
  }
  function flush(){
   let c=current;current=null;if(!c?.meta)return;stats.eligible++;
   let m=c.meta,snap=c.snap,release=c.release;
   const reject=()=>{stats.skipped++};
   if(!Number.isInteger(snap)||!Number.isInteger(release)||release-snap<5||release-snap>80)return reject();
   let first=c.frames.get(snap),ball=first?.get('BALL'),sign=c.dir==='right'?1:c.dir==='left'?-1:0;if(!ball||!sign)return reject();
   let normalize=p=>[Math.round(sign*(p[1]-80/3)*100)/100,Math.round(sign*(p[0]-ball[0])*100)/100],at=p=>{let x=first.get(p.id);return x?normalize(x):null};
   if([m.qb,...m.ol,...m.wr,m.te,m.rb,...m.ru,...m.cv].some(p=>!at(p)))return reject();
   let wr=m.wr.slice().sort((a,b)=>at(a)[0]-at(b)[0]),rx=[wr[0],wr[1],m.te,wr[2],m.rb],ol=m.ol.slice().sort((a,b)=>at(a)[0]-at(b)[0]),ru=m.ru.slice().sort((a,b)=>at(a)[0]-at(b)[0]),cv=m.cv.slice();
   if(man(m.p.coverage)){let ordered=[];for(let x of rx){let match=cv.find(d=>d.match===x.id)||cv.slice().sort((a,b)=>distance(at(a),at(x))-distance(at(b),at(x)))[0];if(!match)return reject();ordered.push(match);cv=cv.filter(d=>d!==match)}cv=ordered.concat(cv.sort((a,b)=>at(a)[1]-at(b)[1]))}else cv.sort((a,b)=>at(a)[1]-at(b)[1]);
   let order=[m.qb,...rx,...ol,...ru,...cv],frames=[];
   for(let f=snap;f<=release;f++){let map=c.frames.get(f);if(!map||order.some(p=>!map.has(p.id)))return reject();let pts=order.map(p=>normalize(map.get(p.id)));if(pts.some(p=>Math.abs(p[0])>27||p[1]<-m.p.spot-10.5||p[1]>110.5-m.p.spot))return reject();frames.push(pts.flat())}
   for(let j=1;j<frames.length;j++)for(let k=0;k<44;k+=2)if(Math.hypot(frames[j][k]-frames[j-1][k],frames[j][k+1]-frames[j-1][k+1])>1.6)return reject();
   let target=rx.find(p=>p.target);rows.push({...m.p,rush:ru.length,route:target?.label,targetName:target?.name,targetRole:target?.pos,tracking:{hz:10,frames,routeLabels:rx.map(p=>p.label),receiverNames:rx.map(p=>p.name),qbName:m.qb.name,coverageAssignments:cv.map(p=>p.assignment),positions:order.map(p=>p.pos)}});stats.accepted++;
  }
  let track=reader(v=>{let k=key(v);if(current?.key!==k){flush();if(seen.has(k))throw Error('Tracking must be grouped by gameId and playId');seen.add(k);current={key:k,meta:metadata(k),frames:new Map(),snap:null,release:null,dir:v('playDirection')}}
   if(!current.meta)return;let f=num(v('frameId')),event=String(v('event')||''),id=v('nflId'),x=num(v('x')),y=num(v('y'));
   if(!Number.isInteger(f)||x==null||y==null)return;
   if(v('frameType')==='SNAP'||event==='ball_snap')current.snap=f;
   if(event==='pass_forward'&&(current.release===null||f<current.release))current.release=f;
   // Rows can be player-major. Do not discard a player's earlier frames based on a previous player's release.
   if(v('frameType')==='BEFORE_SNAP'||current.snap!==null&&f<current.snap||current.release!==null&&f>current.release)return;
   let map=current.frames.get(f)||new Map();map.set(num(id)==null?'BALL':id,[x,y]);current.frames.set(f,map);
  });
  return {game,player,play,playerPlay,track,result(){flush();return {rows,stats}}};
 }
 root.PGBDB={builder,coverage};
})(globalThis);
