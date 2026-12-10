(function(root){
  'use strict';
  const roundsCount=8, gamesPerRound=18;
  const pair=(home,away)=>JSON.stringify([home,away]);
  function build(rows,fixtures,seasonKey,canonicalize=s=>String(s||'').trim()){
    const schedule=new Map(),teams=new Map(),rounds=Array.from({length:roundsCount},()=>({played:0,draws:0,goals:0}));
    for(const f of fixtures){
      const home=canonicalize(f.home),away=canonicalize(f.away),md=Number(f.matchday);
      if(!home||!away||home===away||!Number.isInteger(md)||md<1||md>roundsCount)continue;
      schedule.set(pair(home,away),md);
      for(const n of [home,away])if(!teams.has(n))teams.set(n,[{points:0},...Array(roundsCount).fill(null)]);
    }
    let latest='';
    // Goal bins contain every valid full-time sample exactly once, including games without halftime data.
    const {goals}=root.uelHeatmap.summarize(rows,{seasonKey,canonicalize});
    for(const {matches} of goals.cells)for(const g of matches){
      const md=schedule.get(pair(g.home,g.away));
      if(!md)continue;
      const r=rounds[md-1],[h,a]=root.uelHeatmap.parseScore(g.score);
      r.played++;r.draws+=Number(h===a);r.goals+=h+a;
      if(g.date>latest)latest=g.date;
      teams.get(g.home)[md]={opponent:g.away,venue:'主场',score:g.score,gained:h===a?1:h>a?3:0};
      teams.get(g.away)[md]={opponent:g.home,venue:'客场',score:g.score,gained:h===a?1:a>h?3:0};
    }
    for(const route of teams.values())for(let n=1;n<=roundsCount;n++){
      if(!route[n])continue;
      const prev=route[n-1]?.points;
      route[n].points=prev==null?null:prev+route[n].gained;
    }
    return {rounds,latest,teams};
  }
  const metric=(r,k)=>r?.played?(k==='draws'?100*r.draws/r.played:r.goals/r.played):null;
  function usable(s){
    return s&&/^\d{4}-\d{2}-\d{2}$/.test(s.latest)&&Array.isArray(s.rounds)&&s.rounds.length===roundsCount&&
      s.rounds.every(r=>r&&[r.played,r.draws,r.goals].every(n=>Number.isInteger(n)&&n>=0)&&r.played<=gamesPerRound&&r.draws<=r.played&&(r.played||!r.goals));
  }
  // Do not let an older or less complete refresh replace a verified comparison.
  const covers=(next,prev)=>usable(next)&&(!usable(prev)||(next.latest>=prev.latest&&next.rounds.every((r,i)=>r.played>=prev.rounds[i].played)));
  root.uelLeagueTrends={build,metric,covers};
})(typeof window==='undefined'?globalThis:window);
