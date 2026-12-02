const { chromium } = require('playwright');

(async () => {
  const viewports = [
    { name: 'desktop', w: 1440, h: 900 },
    { name: 'tablet', w: 1024, h: 768 },
    { name: 'mobile', w: 480, h: 800 }
  ];

  const browser = await chromium.launch({ headless: true });
  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
    page.on('pageerror', err => console.log('PAGE_ERROR', err.message));
    page.on('console', msg => console.log('BROWSER_CONSOLE', msg.type(), msg.text()));

    await page.goto('http://localhost:8000/', { waitUntil: 'load', timeout: 30000 });
    // Enter greenhouse
    try { await page.click('#enter-btn', { timeout: 5000 }); } catch (e) { /* ignore */ }
    await page.waitForTimeout(1200);

    // Try opening Charts modal
    const hasChartsBtn = await page.locator('#btn-charts').count();
    if (hasChartsBtn) {
      try { await page.click('#btn-charts', { timeout: 5000 }); } catch (e) { /* ignore */ }
      await page.waitForTimeout(1200);
    }

    console.log(vp.name.toUpperCase());
    console.log('APP_HIDDEN', await page.locator('#app').evaluate(el => el.hidden));
    console.log('VIEW_CANVAS_COUNT', await page.locator('#greenhouse-view canvas').count());
    console.log('CHART_CANVAS_COUNT', await page.locator('canvas[id$="Chart"]').count());
    console.log('CHARTS_MODAL_HIDDEN', await page.locator('#modal-charts').evaluate(el => el ? el.hidden : 'no-modal'));
    console.log('CHART_GLOBAL', await page.evaluate(() => typeof window.Chart !== 'undefined' ? 'ok' : 'missing'));

    await page.screenshot({ path: `final-verify-${vp.name}.png`, fullPage: true });
    await page.close();
  }

  await browser.close();
})();
