'use strict';
// Offline full-game controller; slot identities are synthetic, not NFL roster IDs.
function controller(api,worker,initial=null,mode="train",offense=true,defense=true){
 if(!["train","frozen","neutral"].includes(mode))throw Error("Invalid mode");
 const state=initial?JSON.parse(JSON.stringify(initial)):{schema:1,qb:{},defenders:{}};
 let current=null,action=null,skills={},recorded=0,passes=0,choices=0,defenderOddsChanged=0;const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
 function ctx(s){return s.spot>=80?"red":s.need<=4?"short":s.need>=9?"long":"normal";}
 function bucket(depth){return depth<9?"quick":depth<20?"intermediate":"deep";}
 function identity(i,rusher,count){return rusher?"rush:"+(i-count):"coverage:"+i;}
 function prepare(x){current=x;action=null;skills={};if(defense&&mode!=="neutral")for(const [id,h] of Object.entries(state.defenders))skills[id]=api.confidenceSkill(h);}
 function choose(options,at){if(!options.length)throw Error("No options");const key=ctx(current.state),stats=state.qb[key]||{};const score=o=>{const r=stats[bucket(o.depth)];return o.v+(offense&&mode!=="neutral"&&r?.n>=6?cl((r.mean-.5)*r.n/(r.n+16),-.25,.25)*2:0);};const selected=options.slice().sort((a,b)=>score(b)-score(a)||options.indexOf(a)-options.indexOf(b))[0];action={key,kind:bucket(selected.depth)};choices++;return selected.j;}
 function contactOdds(i,rusher,count,odds){const next=worker.individualContactOdds(odds,skills[identity(i,rusher,count)]);if(next.pick!==odds.pick||next.tip!==odds.tip)defenderOddsChanged++;return next;}
 function observe(e){if(!["COMPLETE","INCOMPLETE","INTERCEPTION"].includes(e.result))return;passes++;if(mode!=="train")return;
  if(action&&offense){const row=state.qb[action.key]??={},r=row[action.kind]??={n:0,mean:.5};const reward=e.result==="INTERCEPTION"?0:e.result==="INCOMPLETE"?.2:cl(.4+.3*Number(e.gain>=current.state.need)+.02*Math.min(15,e.gain),0,1);r.n++;r.mean+=(reward-r.mean)/Math.min(40,r.n+5);}
  if(defense)for(const c of e.contactOpportunities||[]){const id=identity(c.defender,c.rusher,11-current.nr),h=state.defenders[id]??=api.createContactHistory();if(api.recordContact(h,{id:current.game+":"+current.snap,pick:c.basePickChance,tip:c.baseTipChance,outcome:c.outcome}))recorded++;}
 }
 return {prepare,choose,contactOdds,observe,snapshot:()=>JSON.parse(JSON.stringify(state)),metrics:()=>({passes,choices,recorded,defenderOddsChanged,defenders:Object.keys(state.defenders).length,experienced:Object.values(state.defenders).filter(h=>h.rows.length>=25).length})};
}
module.exports={controller};
