import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dir=new URL('../public/europa-league-2026/',import.meta.url),read=f=>fs.readFileSync(new URL(f,dir),'utf8');
function metadata(season){
  const context=vm.createContext({window:{uelSeason:{key:season,current:season==='2026-27'}}}),w=context.window;
  for(const file of season==='2026-27'?['matches-data.js','league-data.js','schedule-upgrade.js']:['season-archives.js','archive-runtime.js'])vm.runInContext(read(file),context,{filename:file});
  vm.runInContext(read('club-metadata.js'),context,{filename:'club-metadata.js'});
  return w;
}

for(const season of ['2024-25','2025-26'])test(`${season}: all 36 clubs have seasonal pots, qualification routes and sourced domestic ranks`,()=>{
  const w=metadata(season),m=w.uelClubMetadata;
  for(const team of w.uelLeagueCatalog){
    const info=m.get(team.name);assert.equal(info.pot,team.pot);assert.ok(info.entry?.label,team.name);assert.ok(info.domestic?.rank>=1,team.name);assert.ok(info.domestic?.source,team.name);
    assert.equal(m.tags(team.name).length,3);assert.doesNotMatch(m.html(team.name),/待核实|历史归档/);
    assert.ok(info.domestic.season.startsWith(season==='2024-25'?'2023':'2024'));
  }
  assert.ok(m.references().every(s=>s.url.startsWith('https://')));
});

test('2025/26 reference teams use 2024/25 domestic results and distinct final entry paths',()=>{
  const m=metadata('2025-26').uelClubMetadata;
  const fcsb=m.get('FCSB'),fener=m.get('Fenerbahce');assert.equal(fcsb.pot,3);assert.equal(fener.pot,2);
  assert.equal(fcsb.entry.key,'uel');assert.equal(fener.entry.key,'uclPO');assert.equal(fcsb.domestic.rank,1);assert.equal(fener.domestic.rank,2);
  assert.match(m.html('FCSB'),/2024\/25 罗甲第1/);assert.match(m.html('Fenerbahce'),/2024\/25 土超第2/);
  assert.equal(m.get('Nice').entry.key,'uclQ3');assert.equal(m.get('Nice').domestic.rank,4);
  assert.match(m.describe('Bologna'),/意杯冠军/);assert.equal(m.get('Bologna').domestic.rank,9);
  assert.equal(m.get('Stuttgart').domestic.rank,9);assert.equal(m.get('Go Ahead Eagles').domestic.rank,7);
  assert.match(m.describe('Malmo'),/2024 瑞典超第1/);assert.match(m.describe('Brann'),/2024 挪超第2/);
});

test('2024/25 ranks are final league standings, not cup qualifications or regular-season positions',()=>{
  const m=metadata('2024-25').uelClubMetadata;
  assert.equal(m.get('Manchester United').domestic.rank,8);assert.match(m.describe('Manchester United'),/足总杯冠军/);
  assert.equal(m.get('Union Saint-Gilloise').domestic.rank,2);assert.equal(m.get('Anderlecht').domestic.rank,3);
  assert.equal(m.get('Besiktas').domestic.rank,6);assert.equal(m.get('Olympiacos').domestic.rank,3);assert.equal(m.get('Olympiacos').entry.key,'uecl');
  assert.equal(m.get('Fenerbahce').entry.key,'uclQ3');assert.equal(m.get('Malmo').entry.key,'uclPO');assert.match(m.describe('Elfsborg'),/2023 瑞典超第2/);
});

test('unknown clubs, absent ranks and unsupported seasons never borrow current profiles',()=>{
  const w=metadata('2025-26'),m=w.uelClubMetadata;
  w.uelTeamContext={'Lyon':['法甲第4','欧罗巴十六强']};assert.equal(m.get('Lyon').domestic.rank,6);
  const unknown=m.get('<unknown>');assert.equal(unknown.pot,null);assert.equal(unknown.entry,null);assert.equal(unknown.domestic,null);
  assert.match(m.html('<unknown>'),/档位待核实/);assert.match(m.html('<unknown>'),/联赛名次待核实/);
  w.uelSeason={key:'2030-31'};assert.equal(m.get('Lyon').domestic,null);assert.equal(m.get('Lyon').entry,null);assert.equal(m.references().length,0);
});

test('current-year domestic titles and cup bases are not fabricated league positions',()=>{
  const m=metadata('2026-27').uelClubMetadata;
  assert.equal(m.get('Lyon').domestic.rank,4);assert.equal(m.get('Lyon').domestic.season,'2025/26');
  assert.equal(m.get('Celtic').domestic.rank,1);assert.equal(m.get('AZ Alkmaar').domestic,null);
  assert.equal(m.get('AZ Alkmaar').basis.label,'荷兰杯冠军');assert.match(m.describe('AZ Alkmaar'),/联赛名次待核实.*荷兰杯冠军/);
});
