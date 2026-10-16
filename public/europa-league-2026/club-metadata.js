(function(root){
  'use strict';
  // Seasonal facts only: ranks are domestic FINAL positions, not UEFA coefficients,
  // regular-season positions or positions in the season of the selected match.
  const sources={
    uefa2425:{label:'UEFA 2024/25参赛球队介绍',url:'https://www.uefa.com/uefaeuropaleague/news/0290-1bbc0a27c0fb-60ca2d2bab36-1000--meet-the-europa-league-inaugural-league-phase-teams/'},
    uefa2526:{label:'UEFA 2025/26参赛球队介绍',url:'https://www.uefa.com/uefaeuropaleague/news/029c-1e982c79daa1-597a684fc805-1000--2025-26-europa-league-meet-the-league-phase-teams/'},
    uefa2627:{label:'UEFA 2026/27参赛球队介绍',url:'https://www.uefa.com/uefaeuropaleague/news/02a8-217364fd42e6-7e49801d8daf-1000--2026-27-europa-league-meet-the-league-phase-teams/'},
    domestic2324:{label:'UEFA 2023/24国内联赛最终排名汇总',url:'https://editorial.uefa.com/resources/0290-1bba67b46b87-fb69e389a4d7-1000/first_division_clubs_2024-25.pdf'},
    ucl2526:{label:'2025/26欧冠参赛表（上季国内名次）',url:'https://en.wikipedia.org/wiki/2025%E2%80%9326_UEFA_Champions_League#Teams'},
    uel2526:{label:'2025/26欧联参赛表（上季国内名次）',url:'https://en.wikipedia.org/wiki/2025%E2%80%9326_UEFA_Europa_League#Teams'},
    bologna:{label:'博洛尼亚2024/25赛季记录',url:'https://en.wikipedia.org/wiki/2024%E2%80%9325_Bologna_FC_1909_season'},
    stuttgart:{label:'斯图加特官方2024/25联赛回顾',url:'https://www.vfb.de/en/vfb/latest/news/professionals/2425/saisonrueckblick-des-vfb--bundesliga-2024-2025-/'},
    eagles:{label:'沃尔夫斯堡官方：前进之鹰2024/25成绩',url:'https://www.vfl-wolfsburg.de/en/newsdetails/news-detail/detail/news/a-trophy-at-the-first-attempt'}
  };
  // Each tuple is [league, previous domestic season, final rank, source ID].
  // Nordic / Latvian calendar-year leagues retain their actual year.
  const domestic={
    '2024-25':{
      'AS Roma':['意甲','2023/24',6],'Manchester United':['英超','2023/24',8],'FC Porto':['葡超','2023/24',3],
      'Ajax':['荷甲','2023/24',5],'Rangers':['苏超','2023/24',2],'Eintracht Frankfurt':['德甲','2023/24',6],
      'Lazio':['意甲','2023/24',7],'Tottenham Hotspur':['英超','2023/24',5],'Slavia Prague':['捷甲','2023/24',2],
      'Real Sociedad':['西甲','2023/24',6],'AZ Alkmaar':['荷甲','2023/24',4],'Braga':['葡超','2023/24',4],
      'Olympiacos':['希超','2023/24',3],'Lyon':['法甲','2023/24',6],'PAOK':['希超','2023/24',1],
      'Fenerbahce':['土超','2023/24',2],'Maccabi Tel-Aviv':['以超','2023/24',1],'Ferencvaros':['匈甲','2023/24',1],
      'Qarabag':['阿塞超','2023/24',1],'Galatasaray':['土超','2023/24',1],'Viktoria Plzen':['捷甲','2023/24',3],
      'Bodo/Glimt':['挪超','2023',1],'Union Saint-Gilloise':['比甲','2023/24',2],'Dynamo Kyiv':['乌超','2023/24',2],
      'Ludogorets':['保甲','2023/24',1],'Midtjylland':['丹超','2023/24',1],'Malmo':['瑞典超','2023',1],
      'Athletic Club':['西甲','2023/24',5],'Hoffenheim':['德甲','2023/24',7],'Nice':['法甲','2023/24',5],
      'Anderlecht':['比甲','2023/24',3],'Twente':['荷甲','2023/24',3],'Besiktas':['土超','2023/24',6],
      'FCSB':['罗甲','2023/24',1],'RFS':['拉脱超','2023',1],'Elfsborg':['瑞典超','2023',2]
    },
    '2025-26':{
      'AS Roma':['意甲','2024/25',5,'uefa2526'],'FC Porto':['葡超','2024/25',3,'uefa2526'],'Rangers':['苏超','2024/25',2,'ucl2526'],
      'Feyenoord':['荷甲','2024/25',3,'ucl2526'],'Lille':['法甲','2024/25',5,'uefa2526'],'Dinamo Zagreb':['克甲','2024/25',2,'uefa2526'],
      'Real Betis':['西甲','2024/25',6,'uefa2526'],'Salzburg':['奥甲','2024/25',2,'ucl2526'],'Aston Villa':['英超','2024/25',6,'uefa2526'],
      'Fenerbahce':['土超','2024/25',2,'ucl2526'],'Braga':['葡超','2024/25',4,'uel2526'],'Crvena Zvezda':['塞超','2024/25',1,'ucl2526'],
      'Lyon':['法甲','2024/25',6,'uefa2526'],'PAOK':['希超','2024/25',3,'uel2526'],'Viktoria Plzen':['捷甲','2024/25',2,'ucl2526'],
      'Ferencvaros':['匈甲','2024/25',1,'ucl2526'],'Celtic':['苏超','2024/25',1,'ucl2526'],'Maccabi Tel-Aviv':['以超','2024/25',1,'ucl2526'],
      'Young Boys':['瑞士超','2024/25',3,'uel2526'],'Basel':['瑞士超','2024/25',1,'ucl2526'],'Midtjylland':['丹超','2024/25',2,'uel2526'],
      'Freiburg':['德甲','2024/25',5,'uefa2526'],'Ludogorets':['保甲','2024/25',1,'ucl2526'],'Nottingham Forest':['英超','2024/25',7,'uefa2526'],
      'Sturm Graz':['奥甲','2024/25',1,'ucl2526'],'FCSB':['罗甲','2024/25',1,'ucl2526'],'Nice':['法甲','2024/25',4,'ucl2526'],
      'Bologna':['意甲','2024/25',9,'bologna'],'Celta':['西甲','2024/25',7,'uefa2526'],'Stuttgart':['德甲','2024/25',9,'stuttgart'],
      'Panathinaikos':['希超','2024/25',2,'ucl2526'],'Malmo':['瑞典超','2024',1,'ucl2526'],'Go Ahead Eagles':['荷甲','2024/25',7,'eagles'],
      'Utrecht':['荷甲','2024/25',4,'uel2526'],'Genk':['比甲','2024/25',3,'uel2526'],'Brann':['挪超','2024',2,'ucl2526']
    }
  };
  const entries={
    direct:['直接晋级','凭国内联赛席位直接进入欧联联赛阶段'],
    uel:['欧联资格赛晋级','通过欧联资格赛附加赛，进入联赛阶段'],
    uclPO:['欧冠附加赛转入','欧冠资格赛附加赛出局，直接转入欧联联赛阶段'],
    uclQ3:['欧冠资格赛转入','欧冠资格赛第3轮联赛路径出局，直接转入欧联联赛阶段'],
    cupENG:['直接晋级 · 足总杯冠军','凭英格兰足总杯冠军席位直接进入欧联联赛阶段'],
    cupESP:['直接晋级 · 国王杯冠军','凭西班牙国王杯冠军席位直接进入欧联联赛阶段'],
    cupPOR:['直接晋级 · 葡杯冠军','凭葡萄牙杯冠军席位直接进入欧联联赛阶段'],
    cupITA:['直接晋级 · 意杯冠军','凭意大利杯冠军席位直接进入欧联联赛阶段'],
    cupGER:['直接晋级 · 德国杯冠军','凭德国杯冠军席位直接进入欧联联赛阶段'],
    cupNED:['直接晋级 · 荷兰杯冠军','凭荷兰杯冠军席位直接进入欧联联赛阶段'],
    uecl:['直接晋级 · 欧协联冠军','凭上届欧协联冠军席位直接进入欧联联赛阶段']
  };
  // UEFA profiles distinguish direct UCL transfers from UEL qualifying winners.
  // Do not trust archive.entry=direct: the archive generator groups both together.
  const qualification={
    '2024-25':{
      'AS Roma':'direct','Manchester United':'cupENG','FC Porto':'cupPOR','Ajax':'uel','Rangers':'uclQ3','Eintracht Frankfurt':'direct',
      'Lazio':'direct','Tottenham Hotspur':'direct','Slavia Prague':'uclPO','Real Sociedad':'direct','AZ Alkmaar':'direct','Braga':'uel',
      'Olympiacos':'uecl','Lyon':'direct','PAOK':'uel','Fenerbahce':'uclQ3','Maccabi Tel-Aviv':'uel','Ferencvaros':'uel',
      'Qarabag':'uclPO','Galatasaray':'uclPO','Viktoria Plzen':'uel','Bodo/Glimt':'uclPO','Union Saint-Gilloise':'uclQ3','Dynamo Kyiv':'uclPO',
      'Ludogorets':'uel','Midtjylland':'uclPO','Malmo':'uclPO','Athletic Club':'cupESP','Hoffenheim':'direct','Nice':'direct',
      'Anderlecht':'uel','Twente':'uclQ3','Besiktas':'uel','FCSB':'uel','RFS':'uel','Elfsborg':'uel'
    },
    '2025-26':{
      'AS Roma':'direct','FC Porto':'direct','Rangers':'uclPO','Feyenoord':'uclQ3','Lille':'direct','Dinamo Zagreb':'direct',
      'Real Betis':'direct','Salzburg':'uclQ3','Aston Villa':'direct','Fenerbahce':'uclPO','Braga':'uel','Crvena Zvezda':'uclPO',
      'Lyon':'direct','PAOK':'uel','Viktoria Plzen':'uclQ3','Ferencvaros':'uclPO','Celtic':'uclPO','Maccabi Tel-Aviv':'uel',
      'Young Boys':'uel','Basel':'uclPO','Midtjylland':'uel','Freiburg':'direct','Ludogorets':'uel','Nottingham Forest':'direct',
      'Sturm Graz':'uclPO','FCSB':'uel','Nice':'uclQ3','Bologna':'cupITA','Celta':'direct','Stuttgart':'cupGER',
      'Panathinaikos':'uel','Malmo':'uel','Go Ahead Eagles':'cupNED','Utrecht':'uel','Genk':'uel','Brann':'uel'
    }
  };
  const profileSource={'2024-25':'uefa2425','2025-26':'uefa2526','2026-27':'uefa2627'};
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function get(raw){
    const season=root.uelSeason?.key||'',team=root.uelTeamInfo?.(raw),name=team?.name||raw;
    const source=profileSource[season],previous=season==='2026-27'?'2025/26':season==='2025-26'?'2024/25':season==='2024-25'?'2023/24':'';
    const result={season,name,pot:Number.isInteger(team?.pot)&&team.pot>=1&&team.pot<=4?team.pot:null,entry:null,domestic:null,basis:null};
    if(qualification[season]?.[name]){
      const key=qualification[season][name],entrySource=season==='2024-25'&&['cupESP','cupPOR'].includes(key)?'domestic2324':source;
      result.entry={key,label:entries[key][0],detail:entries[key][1],source:entrySource};
    }
    const record=domestic[season]?.[name];
    if(record)result.domestic={league:record[0],season:record[1],rank:record[2],source:record[3]||'domestic2324'};
    // Existing current-season profiles are never a fallback for an archive.
    if(season==='2026-27'&&team){
      const history=root.uelTeamContext?.[name],text=history?.[0]||'',match=/^(.+?)(?:第(\d+)|冠军)$/.exec(text);
      if(match&&!/杯|欧协联/.test(match[1]))result.domestic={league:match[1],season:previous,rank:match[2]?Number(match[2]):1,source};
      else if(text)result.basis={label:text,season:name==='Lillestrom'?'2025':previous,source};
      const label=root.uelEntryLabels?.[team.entry];
      if(label)result.entry={key:team.entry,label,detail:label,source};
    }
    result.previousSeason=previous;
    return result;
  }
  function tags(raw){
    const info=get(raw),rank=info.domestic;
    return [
      {kind:'pot-'+(info.pot||0),label:info.pot?`第${info.pot}档`:'档位待核实',title:`${info.season.replace('-','/')}欧联联赛阶段抽签分档，第1档最高`},
      {kind:'entry',label:info.entry?.label||'参赛方式待核实',title:info.entry?`${info.entry.detail}；来源：${sources[info.entry.source]?.label||''}`:'未找到所选赛季的可核验参赛路径'},
      {kind:'domestic'+(rank?'':' missing'),label:rank?`${rank.season} ${rank.league}第${rank.rank}`:`${info.previousSeason?info.previousSeason+' ':''}联赛名次待核实`,title:rank?`${rank.season}国内联赛最终第${rank.rank}名（含争冠阶段最终名次，不是当前赛季排名）；来源：${sources[rank.source]?.label||''}`:'不以杯赛冠军、欧战成绩或其他赛季排名代替国内联赛名次'},
      ...(info.basis?[{kind:'basis',label:info.basis.label,title:`${info.basis.season}资格依据；不等同于国内联赛排名`}]:[])
    ];
  }
  function html(raw){return `<span class="heatmap-club-tags">${tags(raw).map(tag=>`<span class="heatmap-club-tag ${esc(tag.kind)}" title="${esc(tag.title)}">${esc(tag.label)}</span>`).join('')}</span>`;}
  function describe(raw){return tags(raw).map(tag=>tag.label).join('，');}
  function references(){
    const season=root.uelSeason?.key||'',ids=new Set([profileSource[season]]);
    for(const team of root.uelLeagueCatalog||[]){const info=get(team.name);if(info.domestic)ids.add(info.domestic.source);}
    return [...ids].filter(id=>sources[id]).map(id=>({...sources[id]}));
  }
  root.uelClubMetadata={get,tags,html,describe,references};
})(typeof window!=='undefined'?window:globalThis);
