import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({window:{}});
for(const f of ['season-archives.js','season-model.js','results-heatmap.js','league-trend-model.js','league-trend-snapshot.js']){
  vm.runInContext(fs.readFileSync(new URL('../public/europa-league-2026/'+f,import.meta.url),'utf8'),ctx);
}
const w=ctx.window,{build,metric,covers}=w.uelLeagueTrends;
for(const [key,a] of Object.entries(w.uelSeasonArchives))test(key+' 36 clubs finish at official points and rounds reconcile with existing statistics',()=>{
  const canonical=n=>a.aliases[n]||n;
  w.uelCanonical=canonical;w.uelLeagueFixtures=a.leagueFixtures;w.uelTeamInfo=n=>a.catalog.find(t=>t.name===n);
  const m=build(a.matches,a.leagueFixtures,key,canonical),events=w.uelSeasonModel.events(a.matches).filter(f=>f.stage==='league');
  assert.equal(m.teams.size,36);
  for(const t of a.finalStandings){
    const s=m.teams.get(t.name);assert.ok(s.every(g=>g?.points!=null),t.name);assert.equal(s[8].points,t.pts,t.name);
  }
  assert.deepEqual(m.rounds,w.uelTrendSnapshot[key].rounds);
  m.rounds.forEach((r,i)=>{
    const {played,goals,draw}=w.uelSeasonModel.stats(events.filter(f=>f.matchday===i+1));
    assert.equal(played,18);assert.equal(r.played,played);assert.equal(r.goals,goals);assert.equal(r.draws,draw);
  });
});
test('original matchday, deduplication, corrections, missing earlier rounds and actual denominators',()=>{
  const fixtures=[{home:'A',away:'B',matchday:1},{home:'B',away:'C',matchday:2},{home:'D',away:'A',matchday:2}];
  const row=(h,a,s,d='2026-10-02',stage='league')=>[d,h,a,s,'—',stage,'',8];
  const rows=[row('B','C','0-0'),row('A','B','1-0',undefined,'knockout'),row('D','A','VS'),row('A','X','9-0'),row('A','B','9-0','2025-10-02')];
  const make=()=>build(rows,fixtures,'2026-27',n=>n==='alias'?'A':n);
  let m=make();
  assert.equal(metric(m.rounds[0],'draws'),null);assert.equal(metric(m.rounds[1],'draws'),100);assert.equal(metric(m.rounds[1],'goals'),0);
  assert.equal(m.teams.get('B')[2].points,null);assert.equal(m.teams.get('A')[1],null);
  rows.push(row('alias','B','2-0','2026-11-15'),row('A','B','1-1','2026-11-15'));m=make();
  assert.equal(m.rounds[0].played,1);assert.equal(m.rounds[0].draws,1);assert.equal(m.teams.get('B')[2].points,2);
  rows.push(row('A','B','2-0','2026-11-15'));m=make();
  assert.equal(m.teams.get('B')[1].points,0);assert.equal(m.teams.get('B')[2].points,1);
  assert.ok(!covers(m,w.uelTrendSnapshot['2026-27']));
  assert.ok(covers(w.uelTrendSnapshot['2026-27'],w.uelTrendSnapshot['2026-27']));
});
