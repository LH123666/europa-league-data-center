import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {createRequire} from 'node:module';

const dir=path.resolve('public/europa-league-2026'),read=file=>fs.readFileSync(path.join(dir,file),'utf8');
function model(){const c=vm.createContext({window:{}});vm.runInContext(read('results-heatmap.js'),c);return c.window.uelHeatmap;}
const row=(home,away,score,half='—',md=1,source='unverified',date='2026-09-16',stage='league')=>[date,home,away,score,half,stage,'',md,'','21:00',source];
const get=(section,key)=>section.cells.find(cell=>cell.key===key);
const sum=section=>section.cells.reduce((n,cell)=>n+cell.count,0);

test('result distributions share the same effective denominator and match counts',()=>{
  const s=model().summarize([row('A','B','2-0','1-0',1,'official'),row('C','D','1–1','0-1',1,'events'),row('E','F','0-2','0-0',1,'events')]);
  assert.equal(s.total,3);for(const k of ['had','score','goals','half'])assert.equal(sum(s[k]),3);
  assert.equal(get(s.had,'主胜').count,1);assert.equal(get(s.had,'平局').count,1);assert.equal(get(s.had,'客胜').count,1);
  assert.equal(get(s.score,'2:0').count,1);assert.equal(get(s.score,'1:1').count,1);assert.equal(get(s.goals,'2').count,3);
  assert.equal(get(s.half,'胜胜').count,1);assert.equal(get(s.half,'负平').count,1);assert.equal(get(s.half,'平负').count,1);
  assert.ok(Math.abs(get(s.had,'主胜').percent-100/3)<1e-10);
});

test('all exact-score buckets, three other-score outcomes and 7+ goals are exhaustive',()=>{
  const s=model().summarize([row('A','B','7-0'),row('C','D','0-8'),row('E','F','4-4'),row('G','H','5-2'),row('I','J','2-5')]);
  assert.equal(s.score.cells.length,31);assert.equal(s.goals.cells.length,8);
  assert.equal(get(s.score,'胜其他').count,1);assert.equal(get(s.score,'平其他').count,1);assert.equal(get(s.score,'负其他').count,1);
  assert.equal(get(s.score,'5:2').count,1);assert.equal(get(s.score,'2:5').count,1);assert.equal(get(s.goals,'7+').count,5);
  assert.equal(sum(s.score),5);assert.equal(sum(s.goals),5);
});

test('every clickable bucket retains exactly the matches counted in that cell',()=>{
  const rows=[row('A','B','5-2','0-1',1,'official'),row('C','D','1-6','1-0',2,'events'),row('E','F','0-0','0-0',1,'zero-zero'),row('G','H','2-0','1-0',1,'unverified')];
  const s=model().summarize(rows);
  for(const kind of ['goals','half'])for(const cell of s[kind].cells)assert.equal(cell.matches.length,cell.count,kind+' '+cell.key);
  assert.equal(get(s.goals,'7+').matches.length,2);assert.equal(get(s.half,'负胜').matches[0].home,'A');
  assert.equal(get(s.half,'胜负').matches[0].home,'C');assert.equal(get(s.goals,'2').matches[0].half,'—');
  const corrected=model().summarize([...rows,row('A','B','1-0','0-0',1,'official')]);
  assert.equal(get(corrected.goals,'7+').matches.length,1);assert.equal(get(corrected.goals,'1').matches[0].home,'A');
  const round=model().summarize(rows,{matchday:2});assert.equal(get(round.goals,'7+').matches.length,1);assert.equal(get(round.goals,'7+').matches[0].home,'C');
});

test('half-full has nine combinations from the home perspective',()=>{
  const half=['1-0','0-0','0-1'],full=['2-1','1-1','1-2'];
  const rows=half.flatMap((h,i)=>full.map((f,j)=>row(`H${i}${j}`,`A${i}${j}`,f,h,1,'official'))),s=model().summarize(rows);
  assert.equal(s.half.total,9);assert.equal(s.half.present,9);for(const cell of s.half.cells)assert.equal(cell.count,1);
});

test('missing, unverified or impossible halftime scores never become guessed 0-0',()=>{
  const s=model().summarize([row('A','B','1-0'),row('C','D','2-0','1-0'),row('E','F','0-1','2-0',1,'official'),row('G','H','0-0','0-0',1,'zero-zero')]);
  assert.equal(s.total,4);assert.equal(s.half.total,1);assert.equal(s.halfMissing,3);assert.equal(get(s.half,'平平').count,1);
  assert.equal(get(s.half,'平平').percent,100);
});

test('aliases, duplicates, postponements and score corrections are applied before statistics',()=>{
  const canonicalize=n=>n==='Alias A'?'A':n;
  const rows=[row('Alias A','B','0-1'),row('A','B','0-1'),row('A','B','1-1','0-0',1,'official','2026-10-01')];
  const s=model().summarize(rows,{canonicalize});assert.equal(s.total,1);assert.equal(get(s.had,'平局').count,1);assert.equal(s.latest,'2026-10-01');
  assert.equal(model().summarize([...rows,row('A','B','2-1','1-0',1,'official','2026-10-01')],{canonicalize}).had.cells[0].count,1);
});

test('only selected-season completed league games count; invalid dates and scores are safe',()=>{
  const s=model().summarize([row('A','B','1-0'),row('C','D','0-1','—',1,'unverified','2026-08-20','qualifying'),row('E','F','1-0','—',1,'unverified','2027-02-18','knockout'),row('G','H','1-0','—',1,'unverified','2025-10-01'),row('I','J','VS'),row('K','L','1-0 (pens)'),row('M','N','2-0','—',1,'unverified','2026-99-99'),row('O','P','2-0','—',1,'unverified','2026-02-30')],{seasonKey:'2026-27'});
  assert.equal(s.total,1);assert.equal(s.invalidScores,2);assert.equal(sum(s.had),1);
});

test('round filters use official fixture matchdays even after a date change',()=>{
  const fixtures=[{home:'A',away:'B',matchday:2}],rows=[row('A','B','1-0','—',null,'unverified','2026-11-01'),row('C','D','1-1')];
  const s=model().summarize(rows,{fixtures,matchday:2});assert.equal(s.total,1);assert.equal(s.latest,'2026-11-01');
  assert.equal(model().summarize(rows,{fixtures,matchday:3}).total,0);
});

test('no samples means undefined proportions, never misleading 0 percent',()=>{
  const s=model().summarize([]);assert.equal(s.total,0);for(const key of ['had','score','goals','half']){assert.equal(s[key].total,0);assert.ok(s[key].cells.every(c=>c.percent===null));}
});

test('shared heat scale is deterministic, with readable foreground contrast',()=>{
  const m=model(),lum=rgb=>rgb.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
  for(let p=0;p<=100;p++){
    const t=m.tone(p),bg=t.background.match(/\d+/g).map(Number),fg=t.foreground.slice(1).match(/.{2}/g).map(x=>parseInt(x,16));
    const [high,low]=[lum(bg),lum(fg)].sort((a,b)=>b-a);assert.ok((high+.05)/(low+.05)>=4.5,`contrast at ${p}%`);
  }
  assert.equal(m.tone(0).background,'rgb(255,255,255)');assert.equal(m.tone(null).background,'#f2f3f4');
});

async function page(season='2026-27',initial=[]){
  const require=createRequire(import.meta.url),{JSDOM}=require(process.env.UEL_JSDOM_PATH||'jsdom');
  const dom=new JSDOM(read('index.html'),{url:`https://example.test/europa-league-2026/?season=${season}`,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,context=dom.getInternalVMContext(),errors=[];let rows=initial,calls=0;
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.scrollTo=()=>{};w.setInterval=()=>0;
  w.addEventListener('error',e=>errors.push(e.error));
  w.fetch=async url=>{if(String(url).includes('/api/uel-live')){calls++;return {ok:true,json:async()=>({authoritative:true,matches:rows.map(r=>({date:r[0],home:r[1],away:r[2],score:r[3],half:r[4],stage:r[5],matchday:r[7],halfSource:r[10]})),fixtures:[],ties:[],playoffTies:[],source:'TEST ONLY',sourceUpdatedAt:'2026-09-17',coverage:{league:true},checkedAt:'2026-09-18T10:00:00Z'})};}return {ok:true,json:async()=>({events:[]})};};
  for(const script of [...w.document.querySelectorAll('script[src]')]){
    const f=script.getAttribute('src').split('?')[0];vm.runInContext(read(f),context,{filename:f});
    if(f==='season-context.js')for(const data of season==='2026-27'?['matches-data.js','league-data.js','qualification-data.js']:['season-archives.js','archive-runtime.js'])vm.runInContext(read(data),context,{filename:data});
  }
  const wait=()=>new Promise(resolve=>setTimeout(resolve,40));await wait();
  return {w,dom,context,errors,wait,setRows:value=>{rows=value;},calls:()=>calls};
}

test('heatmap sits below standings, follows navigation and preserves round filter on refresh',async()=>{
  const p=await page('2026-27',[row('Ararat-Armenia','Sparta Prague','2-1','1-0',1,'events'),row('Leverkusen','Celje','0-1','0-0',1,'official')]);
  try{
    const q=s=>p.w.document.querySelector(s),panels=()=>p.w.document.querySelectorAll('.heatmap-panel');
    assert.equal(q('.layout').nextElementSibling.id,'resultsHeatmap');assert.equal(panels().length,4);
    assert.match(q('#heatmapSampleStatus').textContent,/已获取2场/);assert.equal(q('[data-heatmap-kind="had"] [data-key="主胜"]').dataset.count,'1');
    assert.equal(q('[data-heatmap-kind="handicap"]'),null);assert.doesNotMatch(q('#resultsHeatmap').textContent,/让球胜平负|HHAD/);
    assert.equal(p.w.document.querySelectorAll('[data-heatmap-kind="score"] .heatmap-cell').length,31);
    assert.equal(q('#resultsHeatmap').hidden,false);q('#latestBtn').click();assert.equal(q('#resultsHeatmap').hidden,true);p.w.document.querySelector('nav button').click();assert.equal(q('#resultsHeatmap').hidden,false);
    const picker=q('#heatmapRound');picker.value='2';picker.dispatchEvent(new p.w.Event('change'));assert.match(q('#heatmapSampleStatus').textContent,/第2轮.*已获取0场/);assert.equal(q('[data-heatmap-kind="had"] strong').textContent,'—');
    p.setRows([row('Ararat-Armenia','Sparta Prague','0-0','0-0',2,'zero-zero','2026-10-15')]);q('#updateBtn').click();await p.wait();
    assert.equal(picker.value,'2');assert.match(q('#heatmapSampleStatus').textContent,/已获取1场/);assert.equal(q('[data-heatmap-kind="had"] [data-key="平局"]').dataset.count,'1');
    assert.equal(q('[data-heatmap-kind="half"] [data-key="平平"] strong').textContent,'100.00%');assert.equal(p.calls(),2);assert.deepEqual(p.errors,[]);
  }finally{p.dom.window.close();}
});

for(const season of ['2024-25','2025-26'])test(`${season} heatmap has 144 complete independent league samples and verified halftime sources`,async()=>{
  const p=await page(season);
  try{
    const q=s=>p.w.document.querySelector(s),s=p.w.uelHeatmap.render(vm.runInContext('matches',p.context));
    assert.equal(s.total,144);assert.equal(s.half.total,144);assert.equal(s.halfMissing,0);assert.equal(sum(s.had),144);assert.equal(sum(s.score),144);assert.equal(p.calls(),0);
    assert.match(q('#heatmapSampleStatus').textContent,new RegExp(season.replace('-','/')));
    q('#heatmapRound').value='8';q('#heatmapRound').dispatchEvent(new p.w.Event('change'));assert.match(q('#heatmapSampleStatus').textContent,/第8轮.*已获取18场/);assert.deepEqual(p.errors,[]);
  }finally{p.dom.window.close();}
});

test('clickable cells reveal the correct games, support empty results, close and match details',async()=>{
  const p=await page('2026-27',[row('Ararat-Armenia','Sparta Prague','2-1','1-0',1,'events'),row('Leverkusen','Celje','0-1','0-0',1,'official')]);
  try{
    const q=s=>p.w.document.querySelector(s),goal=key=>q(`[data-heatmap-select="goals"][data-key="${key}"]`),half=key=>q(`[data-heatmap-select="half"][data-key="${key}"]`),list=()=>q('#heatmapMatchDetails');
    assert.equal(p.w.document.querySelectorAll('button[data-heatmap-select]').length,17);
    goal('3').click();assert.match(list().textContent,/总进球 3球/);assert.equal(list().querySelectorAll('[data-heatmap-match]').length,1);assert.match(list().textContent,/亚美尼亚阿拉特/);assert.doesNotMatch(list().textContent,/勒沃库森/);
    assert.equal(goal('3').getAttribute('aria-expanded'),'true');assert.equal(p.w.document.activeElement,list());
    q('[data-close-heatmap]').click();assert.equal(list().hidden,true);assert.equal(p.w.document.activeElement,goal('3'));
    goal('7+').click();assert.equal(list().querySelectorAll('[data-heatmap-match]').length,0);assert.match(list().textContent,/暂无符合条件/);
    half('平负').click();assert.equal(list().querySelectorAll('[data-heatmap-match]').length,1);assert.match(list().textContent,/主队半场打平、全场落败/);assert.match(list().textContent,/勒沃库森/);assert.doesNotMatch(list().textContent,/亚美尼亚阿拉特/);
    let opened;p.w.openFixtureDetail=(...args)=>{opened=args;};q('[data-heatmap-match="0"]').click();assert.deepEqual(opened,['Leverkusen','Celje','2026-09-16','21:00']);
    list().dispatchEvent(new p.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(list().hidden,true);assert.equal(p.w.document.activeElement,half('平负'));
    half('平负').click();half('平负').click();assert.equal(list().hidden,true);assert.deepEqual(p.errors,[]);
  }finally{p.dom.window.close();}
});

test('an expanded match list follows round changes and live score corrections',async()=>{
  const p=await page('2026-27',[row('Ararat-Armenia','Sparta Prague','2-1','1-0',1,'events')]);
  try{
    const q=s=>p.w.document.querySelector(s),rows=()=>p.w.document.querySelectorAll('#heatmapMatchDetails [data-heatmap-match]');
    q('[data-heatmap-select="goals"][data-key="3"]').click();assert.equal(rows().length,1);
    q('#heatmapRound').value='2';q('#heatmapRound').dispatchEvent(new p.w.Event('change'));assert.equal(rows().length,0);assert.match(q('#heatmapMatchDetails').textContent,/第2轮/);
    p.setRows([row('Leverkusen','Celje','1-2','0-0',2,'events','2026-10-15')]);q('#updateBtn').click();await p.wait();
    assert.equal(rows().length,1);assert.match(q('#heatmapMatchDetails').textContent,/勒沃库森/);assert.doesNotMatch(q('#heatmapMatchDetails').textContent,/亚美尼亚阿拉特/);
    p.setRows([row('Leverkusen','Celje','1-1','0-0',2,'events','2026-10-15')]);q('#updateBtn').click();await p.wait();assert.equal(rows().length,0);
    assert.equal(q('[data-heatmap-select="goals"][data-key="3"]').getAttribute('aria-expanded'),'true');assert.deepEqual(p.errors,[]);
  }finally{p.dom.window.close();}
});

test('2025/26 reference examples reveal three 7+ goal games and three half-full comebacks',async()=>{
  const p=await page('2025-26');
  try{
    const q=s=>p.w.document.querySelector(s),s=p.w.uelHeatmap.render(vm.runInContext('matches',p.context));
    for(const [kind,key] of [['goals','7+'],['half','负胜']]){
      const cell=get(s[kind],key);assert.equal(cell.count,3);assert.equal(cell.matches.length,3);
      q(`[data-heatmap-select="${kind}"][data-key="${key}"]`).click();
      const rows=p.w.document.querySelectorAll('#heatmapMatchDetails [data-heatmap-match]');assert.equal(rows.length,3);
      const expected=[...cell.matches].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)||a.home.localeCompare(b.home));
      for(const [i,game] of expected.entries()){
        assert.match(rows[i].textContent,new RegExp(game.score));
        assert.ok(rows[i].textContent.includes(p.w.uelTeamInfo(game.home)?.zh||game.home));
      }
    }
    assert.equal(p.calls(),0);assert.deepEqual(p.errors,[]);
  }finally{p.dom.window.close();}
});

test('heatmap match rows show both clubs seasonal tags, accessible labels and source links',async()=>{
  const p=await page('2025-26');
  try{
    const q=s=>p.w.document.querySelector(s);
    q('[data-heatmap-select="half"][data-key="负平"]').click();
    const rows=[...p.w.document.querySelectorAll('#heatmapMatchDetails [data-heatmap-match]')];assert.equal(rows.length,5);
    const reference=rows.find(el=>el.textContent.includes('布加勒斯特星'));assert.ok(reference);
    const teams=reference.querySelectorAll('.heatmap-match-club');assert.equal(teams.length,2);
    assert.match(teams[0].textContent,/第3档.*欧联资格赛晋级.*2024\/25 罗甲第1/);
    assert.match(teams[1].textContent,/第2档.*欧冠附加赛转入.*2024\/25 土超第2/);
    assert.equal(reference.querySelectorAll('.heatmap-club-tag').length,6);
    assert.match(reference.getAttribute('aria-label'),/第3档.*罗甲第1.*第2档.*土超第2/);
    assert.doesNotMatch(reference.textContent,/2025\/26 法甲|2026\/27|待核实/);
    assert.ok(q('.heatmap-context-sources a[href*="uefa.com"]'));assert.ok(q('.heatmap-context-sources a[href*="wikipedia.org"]'));
    assert.equal(reference.querySelector('a'),null,'no interactive links nested in the match button');
    let opened;p.w.openFixtureDetail=(...args)=>{opened=args;};teams[0].querySelector('.heatmap-club-tag').click();assert.equal(opened[0],'FCSB');assert.equal(opened[1],'Fenerbahce');
    q('#heatmapRound').value='8';q('#heatmapRound').dispatchEvent(new p.w.Event('change'));assert.equal(q('#heatmapMatchDetails').querySelectorAll('[data-heatmap-match]').length,1);
    assert.match(q('#heatmapMatchDetails').textContent,/罗甲第1/);assert.deepEqual(p.errors,[]);
  }finally{p.dom.window.close();}
});
