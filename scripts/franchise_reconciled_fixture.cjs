// Synthetic test-only paired QB/receiver boxes. Overrides let tests falsify
// independent team totals after the valid fixture has been constructed.
exports.completePlayerGame=(g,overrides={})=>{
 if(!g.playerLog)return g;
 const b=g.playerLog,lines=b.lines=structuredClone(b.lines),q=lines.filter(l=>l.pos==='QB');
 const sum=(lines,k)=>lines.reduce((s,p)=>s+(Number.isSafeInteger(p.stats?.[k])?p.stats[k]:0),0);
 if(q.length&&sum(q,'attempts')){
  lines.push({id:'fixture-receiver',name:'Fixture receiver',pos:'WR',stats:{targets:sum(q,'attempts'),catches:sum(q,'catches'),yards:sum(q,'yards'),td:sum(q,'td')}});
 }
 const r=lines.filter(l=>l.pos!=='QB');
 g.stats={...g.stats,snaps:b.trackedSnaps,attempts:sum(q,'attempts'),completions:sum(q,'catches'),passYds:sum(q,'yards'),td:sum(q,'td'),picks:sum(q,'picks'),sacks:sum(q,'sacks'),away:sum(q,'attempts')-sum(r,'targets'),readCount:sum(r,'targets'),rushAtt:sum(lines,'rushAttempts'),rushYds:sum(lines,'rushYards'),rushTD:sum(lines,'rushTD'),...overrides};
 return g;
};
exports.validatorSource=(s,includeStats=true)=>(includeStats?s.match(/const franchiseLogStats=.*?;\n/)[0]:'')+
 s.slice(s.indexOf('function franchiseReconciledPlayerLines('),s.indexOf('// Strict career ledger.'));
