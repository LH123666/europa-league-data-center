import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {createRequire} from 'node:module';

const dir=path.resolve('public/europa-league-2026');
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
function model(){
  const c=vm.createContext({window:{}});
  for(const f of ['matches-data.js','league-data.js','upset-badges.js'])vm.runInContext(read(f),c);
  return c.window;
}
const row=(home,away,score,date='2026-09-16',stage='league')=>[date,home,away,score,'—',stage];
const sum=(stats,key)=>[...stats.values()].reduce((n,s)=>n+s[key],0);

test('low-pot wins at home and away credit the winner bull and loser rabbit',()=>{
  const w=model(),rows=[row('Ararat-Armenia','Sparta Prague','2-1'),row('Leverkusen','Celje','0–1')];
  const s=w.uelUpsets.calculate(rows,w.uelLeagueCatalog,w.uelCanonical,'2026-27');
  assert.equal(s.get('Ararat-Armenia').bull,1);assert.equal(s.get('Sparta Prague').rabbit,1);
  assert.equal(s.get('Celje').bull,1);assert.equal(s.get('Leverkusen').rabbit,1);
  assert.equal(sum(s,'bull'),2);assert.equal(sum(s,'rabbit'),2);
});

test('favorites, draws, same-pot games, missing pots, qualifiers and unplayed games do not count',()=>{
  const w=model(),rows=[row('Leverkusen','Celje','2-0'),row('Ararat-Armenia','Sparta Prague','1-1'),row('Milan','Benfica','0-2'),row('Unknown','Leverkusen','1-0'),row('Ararat-Armenia','Sparta Prague','1-0','2026-08-20','qualifying'),row('Ararat-Armenia','Leverkusen','VS'),row('Celje','Leverkusen','1-0 (4-3 pens)')];
  const s=w.uelUpsets.calculate(rows,[...w.uelLeagueCatalog,{name:'Unknown',pot:0}],w.uelCanonical,'2026-27');
  assert.equal(sum(s,'bull'),0);assert.equal(sum(s,'rabbit'),0);
});

test('a middle-pot club can accumulate both badges independently',()=>{
  const w=model(),rows=[row('Leverkusen','Celje','0-1'),row('Ararat-Armenia','Celje','1-0')];
  const s=w.uelUpsets.calculate(rows,w.uelLeagueCatalog,w.uelCanonical,'2026-27');
  assert.equal(s.get('Celje').bull,1);assert.equal(s.get('Celje').rabbit,1);
});

test('duplicates and aliases merge, and a rescheduled fixture is counted once',()=>{
  const w=model(),rows=[row('AC Milan','Celje','0-1'),row('Milan','Celje','0-1'),row('Milan','Celje','0-2','2026-09-18')];
  const s=w.uelUpsets.calculate(rows,w.uelLeagueCatalog,w.uelCanonical,'2026-27');
  assert.equal(sum(s,'bull'),1);assert.equal(s.get('Milan').rabbit,1);
  assert.equal(s.get('Celje').wins[0].date,'2026-09-18');
});

test('refresh is idempotent and score corrections can remove previous badges',()=>{
  const w=model();w.uelSeason={key:'2026-27',label:'2026/27'};
  const rows=[row('Leverkusen','Celje','0-1')];
  w.uelUpsets.refresh(rows);w.uelUpsets.refresh(rows);
  assert.equal(w.uelUpsets.get('Celje').bull,1);assert.match(w.uelUpsets.slot('Celje'),/data-count="1"/);
  w.uelUpsets.refresh([row('Leverkusen','Celje','1-1')]);
  assert.equal(w.uelUpsets.get('Celje').bull,0);assert.doesNotMatch(w.uelUpsets.slot('Celje'),/role="img"/);
});

test('knockout single-leg wins count separately; a tied score with penalties is not a win',()=>{
  const w=model(),rows=[row('Celje','Leverkusen','1-0','2027-02-18','knockout'),row('Leverkusen','Celje','0-2','2027-02-25','knockout'),row('Ararat-Armenia','Sparta Prague','1-1','2027-03-04','knockout')];
  const s=w.uelUpsets.calculate(rows,w.uelLeagueCatalog,w.uelCanonical,'2026-27');
  assert.equal(s.get('Celje').bull,2);assert.equal(s.get('Leverkusen').rabbit,2);assert.equal(s.get('Ararat-Armenia').bull,0);
});

test('three seasons use their own catalog and never carry over counters',()=>{
  const c=vm.createContext({window:{}});vm.runInContext(read('season-archives.js'),c);
  for(const [key,archive] of Object.entries(c.window.uelSeasonArchives)){
    const w=model(),s=w.uelUpsets.calculate(archive.matches,archive.catalog,n=>archive.aliases[n]||n,key);
    assert.equal(sum(s,'bull'),sum(s,'rabbit'));assert.ok(sum(s,'bull')>0);
    // Independent check against the archive's 144 league-phase games.
    const pots=new Map(archive.catalog.map(t=>[t.name,t.pot]));
    let expected=0;
    for(const r of archive.matches.filter(r=>r[5]==='league'||r[5]==='knockout')){
      const h=archive.aliases[r[1]]||r[1],a=archive.aliases[r[2]]||r[2],score=/^(\d+)[-–](\d+)$/.exec(r[3]);
      if(!score||!pots.has(h)||!pots.has(a))continue;
      const hg=Number(score[1]),ag=Number(score[2]);
      if(hg!==ag&&pots.get(h)!==pots.get(a)&&(hg>ag?pots.get(h)>pots.get(a):pots.get(a)>pots.get(h)))expected++;
    }
    assert.equal(sum(s,'bull'),expected,key);
  }
  const w=model(),s=w.uelUpsets.calculate([row('Celje','Leverkusen','1-0','2025-10-01')],w.uelLeagueCatalog,w.uelCanonical,'2026-27');
  assert.equal(sum(s,'bull'),0);
});

test('badges are vector heads with centered counts, clear labels, and no zero markers',()=>{
  const w=model();w.uelSeason={key:'2026-27',label:'2026/27'};
  w.uelUpsets.refresh([row('Leverkusen','Celje','0-1'),row('Ararat-Armenia','Celje','1-0')]);
  const html=w.uelUpsets.slot('Celje');
  assert.match(html,/upset-bull/);assert.match(html,/upset-rabbit/);assert.match(html,/低档胜高档 1 次/);assert.match(html,/高档负低档 1 次/);
  assert.match(html,/<text x="24"[^>]*text-anchor="middle"/);
  assert.equal((html.match(/role="img"/g)||[]).length,2);
  assert.doesNotMatch(w.uelUpsets.slot('Benfica'),/role="img"/);assert.equal(w.uelUpsets.slot('Unknown'),'');
});

test('all team views share live counters and open drawers refresh without accumulating',async()=>{
  const require=createRequire(import.meta.url),{JSDOM}=require(process.env.UEL_JSDOM_PATH||'jsdom');
  const dom=new JSDOM(read('index.html'),{url:'https://example.test/europa-league-2026/?season=2026-27',runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,c=dom.getInternalVMContext(),errors=[];
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.scrollTo=()=>{};w.setInterval=()=>0;
  w.addEventListener('error',e=>errors.push(e.error));
  let scores=[row('Ararat-Armenia','Sparta Prague','2-1'),row('Leverkusen','Celje','0-1'),row('Ararat-Armenia','Celje','1-0','2027-01-21')];
  w.fetch=async url=>({ok:true,json:async()=>String(url).includes('/api/uel-live')?{authoritative:true,matches:scores.map(r=>({date:r[0],home:r[1],away:r[2],score:r[3],half:r[4],stage:r[5]})),fixtures:[],source:'TEST ONLY',sourceUpdatedAt:'2027-01-21',checkedAt:'2027-01-22T10:00:00Z',coverage:{league:true},ties:[],playoffTies:[]}:{events:[]}});
  for(const s of [...w.document.querySelectorAll('script[src]')]){
    const f=s.getAttribute('src').split('?')[0];vm.runInContext(read(f),c,{filename:f});
    if(f==='season-context.js')for(const data of ['matches-data.js','league-data.js','qualification-data.js'])vm.runInContext(read(data),c,{filename:data});
  }
  const wait=()=>new Promise(resolve=>setTimeout(resolve,35));await wait();
  const q=s=>w.document.querySelector(s),count=(selector,kind)=>q(selector).querySelector(`[data-upset-kind="${kind}"]`)?.dataset.count;
  assert.equal(count('#standings [data-team="Ararat-Armenia"]','bull'),'2');
  assert.equal(count('#standings [data-team="Sparta Prague"]','rabbit'),'1');
  assert.equal(count('#standings [data-team="Celje"]','bull'),'1');assert.equal(count('#standings [data-team="Celje"]','rabbit'),'1');
  assert.equal(count('#drawGrid [data-team="Celje"] .draw-team-title','rabbit'),'1');
  assert.equal(count('#resultGrid [data-upset-team="Celje"]','bull'),'1');
  assert.equal(count('#scheduleGrid [data-upset-team="Ararat-Armenia"]','bull'),'2');
  assert.match(q('.upset-legend').textContent,/第1档最高/);
  w.openUelTeam('Celje');assert.equal(count('#drawerContent .team-hero','rabbit'),'1');
  q('#updateBtn').click();await wait();assert.equal(count('#drawerContent .team-hero','bull'),'1');
  assert.equal(count('#standings [data-team="Ararat-Armenia"]','bull'),'2');
  scores=[row('Leverkusen','Celje','1-1')];q('#updateBtn').click();await wait();
  assert.equal(q('#drawerContent .team-hero').querySelectorAll('.upset-badge').length,0);
  assert.equal(q('#standings').querySelectorAll('.upset-badge').length,0);
  assert.deepEqual(errors,[]);dom.window.close();
});
