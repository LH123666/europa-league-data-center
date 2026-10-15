(function(root){
  'use strict';
  const SCORE_KEYS=['1:0','2:0','2:1','3:0','3:1','3:2','4:0','4:1','4:2','5:0','5:1','5:2','胜其他','0:0','1:1','2:2','3:3','平其他','0:1','0:2','1:2','0:3','1:3','2:3','0:4','1:4','2:4','0:5','1:5','2:5','负其他'];
  const HALF_KEYS=['胜胜','胜平','胜负','平胜','平平','平负','负胜','负平','负负'];
  const HALF_SOURCES=new Set(['official','events','zero-zero']);
  const parseScore=value=>{const m=/^(\d{1,2})\s*[-–:]\s*(\d{1,2})$/.exec(String(value??'').trim());return m?[Number(m[1]),Number(m[2])]:null;};
  const outcome=([home,away])=>home>away?'胜':home<away?'负':'平';
  const bins=keys=>Object.fromEntries(keys.map(key=>[key,0]));
  const distribution=(counts,total)=>({total,present:Object.values(counts).filter(n=>n>0).length,cells:Object.entries(counts).map(([key,count])=>({key,count,percent:total?count/total*100:null}))});
  const validDate=value=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return false;const date=new Date(value+'T12:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;};

  // The table is a league-phase table, so these samples use the same phase.
  // No live scores, qualifiers, aggregate scores or inferred handicaps enter it.
  function summarize(rows,{fixtures=[],canonicalize=value=>String(value||'').trim(),seasonKey='',matchday=0}={}){
    const pair=(home,away)=>`${canonicalize(home)}|${canonicalize(away)}`;
    const baseline=new Map(fixtures.map(f=>[pair(f.home,f.away),f]));
    const games=new Map(),year=/^\d{4}-\d{2}$/.test(seasonKey)?Number(seasonKey.slice(0,4)):null;
    for(const row of rows||[]){
      if(!Array.isArray(row)||row[5]!=='league'||!validDate(row[0]))continue;
      if(year&&(row[0]<`${year}-07-01`||row[0]>`${year+1}-06-30`))continue;
      const home=canonicalize(row[1]),away=canonicalize(row[2]);
      if(!home||!away||home===away)continue;
      const key=pair(home,away),base=baseline.get(key),md=Number(row[7]||base?.matchday)||null;
      const game={date:row[0],home,away,score:row[3],half:row[4],halfSource:row[10],matchday:md};
      if(!games.has(key)||game.date>=games.get(key).date)games.set(key,game);
    }
    const counts={had:bins(['主胜','平局','客胜']),score:bins(SCORE_KEYS),goals:bins(['0','1','2','3','4','5','6','7+']),half:bins(HALF_KEYS)};
    let total=0,halfTotal=0,invalidScores=0,latest='';
    for(const game of games.values()){
      if(matchday&&game.matchday!==Number(matchday))continue;
      const full=parseScore(game.score);
      if(!full){invalidScores++;continue;}
      total++;if(game.date>latest)latest=game.date;
      const result=outcome(full),key=full.join(':');
      counts.had[{胜:'主胜',平:'平局',负:'客胜'}[result]]++;
      counts.score[Object.hasOwn(counts.score,key)?key:result+'其他']++;
      const goals=full[0]+full[1];counts.goals[goals>=7?'7+':String(goals)]++;
      const half=parseScore(game.half);
      if(half&&HALF_SOURCES.has(game.halfSource)&&half[0]<=full[0]&&half[1]<=full[1]){
        halfTotal++;counts.half[outcome(half)+result]++;
      }
    }
    return {total,latest,invalidScores,halfMissing:total-halfTotal,handicapAvailable:false,
      had:distribution(counts.had,total),score:distribution(counts.score,total),goals:distribution(counts.goals,total),half:distribution(counts.half,halfTotal)};
  }

  // One absolute percentage scale is shared by all panels, not normalized per row.
  const stops=[[0,[255,255,255]],[1,[255,244,208]],[8,[255,190,37]],[16,[255,122,15]],[25,[217,43,32]],[40,[180,8,52]],[55,[101,7,60]],[100,[72,6,41]]];
  const luminance=rgb=>rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
  function tone(percent){
    if(percent===null)return {background:'#f2f3f4',foreground:'#6c7177'};
    const p=Math.max(0,Math.min(100,percent));let lower=stops[0],upper=stops[1];
    for(let i=1;i<stops.length;i++){upper=stops[i];lower=stops[i-1];if(p<=upper[0])break;}
    const ratio=(p-lower[0])/(upper[0]-lower[0]),rgb=lower[1].map((v,i)=>Math.round(v+(upper[1][i]-v)*ratio)),l=luminance(rgb),dark=[54,24,12];
    const whiteContrast=1.05/(l+.05),darkContrast=(l+.05)/(luminance(dark)+.05);
    const foreground=Math.max(whiteContrast,darkContrast)<4.5?'#000000':whiteContrast>darkContrast?'#ffffff':'#36180c';
    return {background:`rgb(${rgb.join(',')})`,foreground};
  }

  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const pct=percent=>percent===null?'—':percent.toFixed(2)+'%';
  function cell(value,total){
    const colors=tone(value.percent),label=`${value.key}：${value.count}次，${pct(value.percent)}，${total}场有效样本`;
    return `<div class="heatmap-cell${value.percent===null?' heatmap-no-data':''}" role="listitem" data-key="${esc(value.key)}" data-count="${value.count}" data-total="${total}" style="background:${colors.background};color:${colors.foreground}" title="${esc(label)}"><span>${esc(value.key)}</span><strong>${pct(value.percent)}</strong><small>${total?`${value.count}次出现 / ${total}场`:'暂无有效样本'}</small></div>`;
  }
  function panel(kind,title,code,data,note=''){
    const meta=`${data.total}场有效样本 · ${data.present}种结果已出现`;
    return `<section class="heatmap-panel" data-heatmap-kind="${kind}" aria-label="${title}分布"><div class="heatmap-panel-head"><h3>${title} <small>${code}</small></h3><span>${meta}</span></div><div class="heatmap-grid heatmap-${kind}" role="list" aria-label="${title}出现次数与比例">${data.cells.map(value=>cell(value,data.total)).join('')}</div>${note?`<p class="heatmap-panel-note">${note}</p>`:''}</section>`;
  }
  let selectedRound=0,latestRows=[],container;
  function mount(){
    if(container)return container;
    const layout=root.document?.querySelector('.layout');if(!layout)return null;
    container=root.document.createElement('section');container.id='resultsHeatmap';container.className='uel-heatmap';container.setAttribute('aria-labelledby','heatmapTitle');
    container.innerHTML=`<div class="heatmap-intro"><div><p class="eyebrow">RESULT DISTRIBUTION</p><h2 id="heatmapTitle">赛果分布热力图</h2><p id="heatmapSampleStatus" aria-live="polite">正在整理联赛阶段赛果…</p></div><label class="heatmap-filter" for="heatmapRound">联赛轮次 <select id="heatmapRound"><option value="0">全部8轮</option>${Array.from({length:8},(_,i)=>`<option value="${i+1}">第${i+1}轮</option>`).join('')}</select></label></div><div id="heatmapPanels"></div><div class="heatmap-footnote"><div class="heatmap-scale"><b>出现比例</b><span>低</span>${[0,8,16,25,40,55].map(v=>`<i style="background:${tone(v).background}" aria-hidden="true"></i>`).join('')}<span>高</span></div><p>以主队为视角；仅统计所选赛季已获取的联赛阶段完赛比分，不含资格赛、淘汰赛和点球大战。颜色表示历史出现比例，不是下一场比赛的预测概率。半全场仅使用有来源且与全场比分一致的半场数据，分母单独计算；无数据以“—”显示。</p></div>`;
    layout.insertAdjacentElement('afterend',container);
    container.querySelector('#heatmapRound').onchange=event=>{selectedRound=Number(event.target.value);render(latestRows);};
    return container;
  }
  function render(rows){
    latestRows=rows||[];const el=mount();if(!el)return;
    const stats=summarize(latestRows,{fixtures:root.uelLeagueFixtures||[],canonicalize:root.uelCanonical,seasonKey:root.uelSeason?.key||'',matchday:selectedRound});
    const scope=selectedRound?`第${selectedRound}轮`:'全部轮次';
    el.querySelector('#heatmapSampleStatus').textContent=`${root.uelSeason?.label||''} · 联赛阶段 · ${scope} · 已获取${stats.total}场完赛样本${stats.latest?' · 最新赛果日期 '+stats.latest:''}${stats.invalidScores?' · '+stats.invalidScores+'场比分无效未纳入':''}。样本数不代表赛季赛果已完整更新。`;
    const halfNote=stats.halfMissing?`${stats.halfMissing}场缺少可核验或一致的半场比分，未纳入本项统计。`:'半场来源：官方半场字段、经核对的进球事件或0–0结果校验。';
    const missing={total:0,present:0,cells:['让球主胜','让球平局','让球客胜'].map(key=>({key,count:0,percent:null}))};
    el.querySelector('#heatmapPanels').innerHTML=panel('had','胜平负','H / D / A',stats.had)
      +panel('handicap','让球胜平负','HHAD',missing,'当前数据源未提供可核验的让球数，本项暂不统计。抽签档位、积分排名均不等同于让球数。')
      +panel('score','比分','SCORE',stats.score)
      +panel('goals','总进球数','GOALS',stats.goals)
      +panel('half','半全场','HT / FT',stats.half,halfNote);
    return stats;
  }
  root.uelHeatmap={summarize,parseScore,tone,render};
})(typeof window!=='undefined'?window:globalThis);
