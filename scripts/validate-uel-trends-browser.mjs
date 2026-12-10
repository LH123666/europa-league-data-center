import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const base=process.argv[3]||'http://127.0.0.1:8092/europa-site/public/europa-league-2026/index.html';
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{
  for(const width of [1440,390])for(const season of ['2024-25','2025-26','2026-27']){
    const page=await browser.newPage({viewport:{width,height:920},hasTouch:width===390});
    const errors=[];let requests=0;
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/fonts.googleapis.com/**',r=>r.abort());
    await page.route('**/api/uel-live**',r=>{requests++;return r.abort();});
    await page.goto(base+'?season='+season);
    const hub=page.locator('#leagueTrends'),points=hub.locator('[data-chart="points"]'),picker=points.locator('details');
    assert.equal(await page.locator('#resultsHeatmap + #leagueTrends').count(),1);
    assert.equal(await hub.locator('.trend-plot svg').count(),3);
    assert.equal(await picker.locator('input[type=checkbox]').count(),36);
    const original=await points.locator('.trend-legend span').allTextContents();
    assert.equal(original.length,3);
    await picker.locator('summary').click();await picker.locator('input[type=search]').fill(original[0]);
    const selected=picker.locator('input[type=checkbox]:checked');
    await selected.first().click();
    assert.equal(await points.locator('.trend-legend span').count(),2);
    await picker.locator('[data-top]').click();assert.deepEqual(await points.locator('.trend-legend span').allTextContents(),original);
    await picker.locator('summary').click();
    const round=points.locator('[data-md="8"]');
    if(width===390)await round.tap();else await round.focus();
    assert.match(await points.locator('.trend-readout').textContent(),season==='2026-27'?/暂无完赛记录/:/累计 \d+ 分/);
    for(const k of ['draws','goals']){
      const chart=hub.locator('[data-chart="'+k+'"]');
      assert.equal(await chart.locator('.trend-legend span').count(),3);
      await chart.locator('[data-md="5"]').click();
      assert.match(await chart.locator('.trend-readout').textContent(),k==='draws'?/4 场平局 \/ 18 场＝22.2%/:/56 球 \/ 18 场＝3.11/);
      await chart.locator('[data-md="8"]').click();
      assert.match(await chart.locator('.trend-readout').textContent(),/2026\/27 暂无完赛记录/);
    }
    const read=()=>points.locator('.trend-readout').textContent(),before=await read();
    await page.locator('#heatmapRound').selectOption('2');assert.equal(await read(),before);
    const heat=page.locator('[data-heatmap-select="goals"][data-key="2"]');
    if(season!=='2026-27'){
      await heat.click();assert.ok(await page.locator('[data-heatmap-match]').count()>0);
      await page.locator('[data-close-heatmap]').click();
      assert.equal(requests,0);
      assert.ok(await page.locator('#standings .upset-badge').count()>0);
    }
    await page.locator('#latestBtn').click();assert.equal(await hub.isVisible(),false);
    await page.locator('nav button').first().click();assert.ok(await hub.isVisible());
    assert.ok(await hub.evaluate(e=>e.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
    console.log(width+'px '+season+' passed');await page.close();
  }
}finally{await browser.close();}
