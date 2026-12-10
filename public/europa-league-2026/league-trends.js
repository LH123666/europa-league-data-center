(function(root){
  'use strict';
  const seasons=['2024-25','2025-26','2026-27'],current=seasons[2],cacheKey='uel-round-totals-v1:'+current;
  const colors=['#2358bb','#a94a17','#793eb0','#00766d','#a42e63','#516117'];
  const dashes=['','7 3','2 3','10 4 2 4','4 4','12 3'];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const api=root.uelLeagueTrends, fmt=k=>k.replace('-','/');
  const clubName=n=>root.uelTeamInfo(n)?.zh||n;
  let panel,model,compare,roster=[],picked=[],manual=false,active={points:null,draws:null,goals:null};
  const pinnedRound=new Set();
  function comparison(key,season){
    const data={...root.uelTrendSnapshot}, observed={rounds:season.rounds,latest:season.latest};
    try{
      const cached=JSON.parse(localStorage.getItem(cacheKey));
      if(api.covers(cached,data[current]))data[current]=cached;
    }catch{}
    if(key!==current)data[key]=observed;
    else if(api.covers(observed,data[current])){
      data[current]=observed;
      try{localStorage.setItem(cacheKey,JSON.stringify(observed));}catch{}
    }
    return data;
  }
  function mount(){
    panel=document.createElement('section');panel.id='leagueTrends';panel.className='uel-trends';panel.setAttribute('aria-labelledby','trendsTitle');
    const chart=(k,title,sub)=>`<article class="trend-card" data-chart="${k}"><h3>${title}</h3><p class="trend-note">${sub}</p><div class="trend-tools"></div><div class="trend-legend"></div><div class="trend-plot"></div><div class="trend-readout" aria-live="polite" aria-atomic="true"></div></article>`;
    panel.innerHTML='<p class="eyebrow">LEAGUE PHASE · TRENDS</p><h2 id="trendsTitle">联赛阶段走势</h2><p class="trend-note">按官方轮次统计已完赛比赛。点选或悬停轮次查看数值。</p><div class="trend-layout">'+chart('points','球队累计积分','赛前从 0 分起算；负场积分不变，未赛或前序赛果缺失时不连线。')+chart('draws','每轮平局率','当轮平局场数 ÷ 已完赛场数')+chart('goals','每轮场均进球','当轮主客队总进球 ÷ 已完赛场数')+'</div><p class="trend-asof"></p>';
    document.querySelector('#resultsHeatmap').after(panel);
    const tools=panel.querySelector('.trend-tools');
    tools.innerHTML='<details class="trend-picker"><summary>选择对比球队</summary><div><label>搜索球队 <input type="search" placeholder="输入中文或英文名"></label><button type="button" data-top>恢复前三</button><div class="trend-options"></div></div></details><span class="trend-selection"></span>';
    tools.querySelector('input').oninput=options;
    tools.querySelector('[data-top]').onclick=()=>{manual=false;picked=roster.slice(0,3);options();draw("points");};
    tools.addEventListener('change',e=>{
      if(!e.target.matches('input[type=checkbox]'))return;
      const n=roster[Number(e.target.value)];manual=true;
      picked=e.target.checked?[...picked,n]:picked.filter(x=>x!==n);options();draw('points');
      tools.querySelector(`input[value="${roster.indexOf(n)}"]`)?.focus({preventScroll:true});
    });
    for(const event of ['click','pointerover','focusin','keydown'])panel.addEventListener(event,e=>{
      const hit=e.target.closest('[data-md]');if(!hit)return;
      if(event==='keydown'&&!['Enter',' '].includes(e.key))return;
      if(event==='keydown')e.preventDefault();
      const card=hit.closest('[data-chart]'),k=card.dataset.chart,n=Number(hit.dataset.md);
      pinnedRound.add(k);if(active[k]===n)return;
      active[k]=n;readout(k);
    });
  }
  function options(){
    const q=panel.querySelector('input[type=search]').value.trim().toLowerCase();
    const names=roster.filter(n=>(n+' '+clubName(n)).toLowerCase().includes(q));
    panel.querySelector('.trend-options').innerHTML=names.map(n=>`<label><input type="checkbox" value="${roster.indexOf(n)}" ${picked.includes(n)?'checked':picked.length>=6?'disabled':''}>${esc(clubName(n))}</label>`).join('')||'未找到匹配球队';
    panel.querySelector('.trend-selection').textContent=`已选 ${picked.length} 队 · 最多同时比较 6 队`;
  }
  const card=k=>panel.querySelector(`[data-chart="${k}"]`);
  const series=k=>k==='points'?picked.map((n,i)=>({label:clubName(n),index:i,values:model.teams.get(n).map(g=>g?.points??null)})):
    seasons.map((s,i)=>({label:fmt(s),index:i,season:s,values:compare[s].rounds.map(r=>api.metric(r,k))}));
  function readout(k){
    const el=card(k),n=active[k],team=k==='points';
    el.querySelectorAll('[data-md]').forEach(hit=>{hit.classList.toggle('on',Number(hit.dataset.md)===n);hit.setAttribute('aria-pressed',String(Number(hit.dataset.md)===n));});
    const lines=team?picked.map((name,i)=>{
      const g=model.teams.get(name)[n];
      return line(i,clubName(name),!n?'0 分':!g?'暂无完赛记录':`${g.venue} · 对 ${clubName(g.opponent)} · 主客比分 ${g.score} · 本轮 +${g.gained} · ${g.points==null?'前序轮次缺失，累计待核实':'累计 '+g.points+' 分'}`);
    }):seasons.map((s,i)=>{
      const r=compare[s].rounds[n-1],v=api.metric(r,k);
      return line(i,fmt(s),v==null?'暂无完赛记录':(k==='draws'?`${r.draws} 场平局 / ${r.played} 场＝${v.toFixed(1)}%`:`${r.goals} 球 / ${r.played} 场＝${v.toFixed(2)} 球/场`)+(r.played<18?` · 暂定 ${r.played}/18`:''));
    });
    el.querySelector('.trend-readout').innerHTML='<b>'+(n?'第 '+n+' 轮':'赛前')+'</b>'+ (lines.join('')||'请先选择球队');
  }
  const line=(i,name,value)=>`<div><span style="--series:${colors[i]}">${esc(name)}</span> ${esc(value)}</div>`;
  function draw(k){
    const el=card(k),team=k==='points',lines=series(k),start=team?0:1,end=8;
    const w=Math.max(305,el.querySelector('.trend-plot').clientWidth||560),h=team?245:216,left=39,right=w-22,top=16,bottom=h-34;
    const ymax=team?24:k==='draws'?100:Math.max(4,Math.ceil(Math.max(...lines.flatMap(l=>l.values).filter(Number.isFinite))/4)*4);
    const x=n=>left+(right-left)*(n-start)/(end-start),y=v=>bottom-(bottom-top)*v/ymax;
    const label=n=>team&&n===0?'赛前':String(n);
    if(!pinnedRound.has(k)){
      const available=team?lines:lines.filter(l=>l.season===root.uelSeason.key);
      active[k]=Math.max(start,...available.flatMap(l=>l.values.map((v,i)=>v!=null?i+start:start)));
    }
    const legend=el.querySelector('.trend-legend');
    legend.innerHTML=lines.map(l=>`<span ${l.season===root.uelSeason.key?'class="trend-chosen"':''}><svg width="25" height="12" aria-hidden="true"><path d="M1 6H24" stroke="${colors[l.index]}" stroke-width="3" stroke-dasharray="${dashes[l.index]}"/></svg>${esc(l.label)}</span>`).join('');
    const parts=[];
    for(let i=0;i<=4;i++){const v=ymax*i/4;parts.push(`<path class="trend-rule" d="M${left} ${y(v)}H${right}"/><text x="${left-6}" y="${y(v)+4}" text-anchor="end">${v}${k==='draws'?'%':''}</text>`);}
    for(let n=start;n<=8;n++)parts.push(`<text x="${x(n)}" y="${bottom+22}" text-anchor="middle">${label(n)}</text>`);
    for(const l of lines){
      const color=colors[l.index],pts=[],path=[];let joined=false;
      l.values.forEach((v,i)=>{
        if(v==null){joined=false;return;}
        const px=x(i+start),py=y(v),partial=!team&&compare[l.season].rounds[i].played<18;
        path.push((joined?'L':'M')+px+' '+py);joined=true;
        pts.push(`<circle cx="${px}" cy="${py}" r="4" fill="${partial?'white':color}" stroke="${color}" stroke-width="2"/>`);
      });
      parts.push(`<path d="${path.join(' ')}" fill="none" stroke="${color}" stroke-width="${l.season===root.uelSeason.key?3.5:2.5}" stroke-dasharray="${dashes[l.index]}"/>`+pts.join(''));
    }
    const step=(right-left)/(end-start);
    for(let n=start;n<=8;n++)parts.push(`<rect x="${Math.max(0,x(n)-step/2)}" y="0" width="${Math.min(w,x(n)+step/2)-Math.max(0,x(n)-step/2)}" height="${h}" rx="3" data-md="${n}" tabindex="0" role="button" aria-label="查看${n?'第'+n+'轮':'赛前'}数据"/>`);
    el.querySelector('.trend-plot').innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(el.querySelector('h3').textContent)}，横轴为轮次">${parts.join('')}</svg>`;
    readout(k);
  }
  let width=0;
  function render(rows){
    if(!document.querySelector('#resultsHeatmap'))return;
    const key=root.uelSeason.key;
    model=api.build(rows,root.uelLeagueFixtures,key,root.uelCanonical);
    compare=comparison(key,model);
    roster=teams.map(t=>t[1]).filter(n=>model.teams.has(n));
    if(!manual)picked=roster.slice(0,3);
    if(!panel){
      mount();
      if(root.ResizeObserver)new ResizeObserver(entries=>{
        const next=Math.round(entries[0].contentRect.width);
        if(next>0&&next!==width){width=next;['points','draws','goals'].forEach(draw);}
      }).observe(panel);
    }
    const played=model.rounds.reduce((sum,r)=>sum+r.played,0);
    card('points').querySelector('.trend-note').textContent=`${fmt(key)} · 已匹配欧联赛程 ${played} 场${model.latest?'，截至 '+model.latest:''}。赛前从 0 分起算；负场积分不变，未赛或前序赛果缺失时不连线。`;
    options();['points','draws','goals'].forEach(draw);
    const source=compare[current];
    panel.querySelector('.trend-asof').textContent=`跨赛季对比：两季历史归档；2026/27 对比曲线数据截至 ${source.latest}（${source.rounds.reduce((s,r)=>s+r.played,0)} 场）。空心点表示该轮尚未收齐 18 场，无样本不画点。球队积分图使用当前所选赛季积分榜的赛果。`;
  }
  root.uelRenderLeagueTrends=render;
})(window);
