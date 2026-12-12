// قياس سرعة الرئيسية على نت موبايل بطيء (٤G بطيء + معالج أبطأ ٤ مرات)، ٣ مرات وناخد الوسط
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'https://moharebmohamed13-crypto.github.io/aqar-mohareb/';
mkdirSync('out', { recursive: true });
const browser = await chromium.launch();
const runs = [];
for (let i = 0; i < 3; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  const cdp = await ctx.newCDPSession(pg);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pg.goto(BASE + 'index.html?nocache=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
  await pg.waitForTimeout(1500);
  const m = await pg.evaluate(() => {
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    const hero = document.querySelector('#hero-bg');
    const src = hero?.currentSrc || '';
    const r = performance.getEntriesByType('resource').find((e) => e.name === src);
    const lcp = window.__lcp || null;
    const cards = performance.getEntriesByType('mark');
    return { fcp: Math.round(fcp), hero: src.split('/').pop().slice(0, 60), heroEnd: r ? Math.round(r.responseEnd) : null, heroKB: r ? Math.round((r.transferSize || r.encodedBodySize) / 1024) : null, load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd) };
  });
  runs.push(m); await ctx.close();
}
await browser.close();
const mid = (k) => runs.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b)[1];
const res = { at: new Date().toISOString(), fcp: mid('fcp'), heroEnd: mid('heroEnd'), load: mid('load'), runs };
writeFileSync('out/perf.json', JSON.stringify(res, null, 1)); console.log(JSON.stringify(res));
