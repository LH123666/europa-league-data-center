// Pipe the production /api/uel-live response to stdin; output only aggregate round counts.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=name=>fs.readFileSync(new URL('../public/europa-league-2026/'+name,import.meta.url),'utf8');
const context=vm.createContext({window:{}});
for(const name of ['matches-data.js','league-data.js','season-archives.js','results-heatmap.js','league-trend-model.js'])vm.runInContext(read(name),context);
const w=context.window, live=JSON.parse(fs.readFileSync(0,'utf8')),cutoff=process.argv[2],data={};
assert.match(cutoff||'',/^202[67]-\d\d-\d\d$/);
function save(key,rows,fixtures,canonical){
  const {rounds,latest}=w.uelLeagueTrends.build(rows,fixtures,key,canonical);
  assert.equal(rounds.reduce((n,r)=>n+r.played,0),rows.length,'Unmatched or duplicate fixture: '+key);
  assert.ok(rounds.every(r=>r.played<=18));
  data[key]={rounds,latest};
}
for(const [key,a] of Object.entries(w.uelSeasonArchives)){
  save(key,a.matches.filter(r=>r[5]==='league'),a.leagueFixtures,n=>a.aliases[n]||n);
  assert.ok(data[key].rounds.every(r=>r.played===18));
}
assert.equal(live.coverage?.league,true);
assert.equal(live.stale,false);
const rows=live.matches.filter(r=>r.stage==='league'&&r.date<=cutoff).map(r=>[r.date,r.home,r.away,r.score,'—','league']);
assert.ok(rows.length>0);
save('2026-27',rows,w.uelLeagueFixtures,w.uelCanonical);
console.log('window.uelTrendSnapshot='+JSON.stringify(data)+';');
