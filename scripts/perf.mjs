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
// فحص التقويم على L_H.01 (قراءة بس): ٢٠ ← ٢١ لازم ينفع، ٢٠ ← ٢٤ لازم يترفض
const cal = {};
try {
  const chs = JSON.parse((await import('node:fs')).readFileSync('data/chalets.json', 'utf8'));
  const ch = chs.find((c) => c.code === 'La_01');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  await pg.goto(BASE + `chalet.html?id=${ch.id}`, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1000);
  await pg.locator('[data-req]').first().click(); await pg.waitForTimeout(1500);
  const D = (d) => `2026-12-${d}`; const cl = (d) => pg.locator(`[data-day="${D(d)}"]`).click({ force: true });
  const st = () => pg.evaluate(() => [document.querySelector('[data-go]').disabled, document.querySelector('[data-title]').textContent, document.querySelector('[data-total]').textContent, (document.querySelector('[data-msg]:not([hidden])') || {}).textContent || '']);
  cal.booked = await pg.$$eval('.ab-d.booked', (b) => b.map((x) => x.dataset.day).filter((d) => d.startsWith('2026-12')));
  await cl(20); await pg.waitForTimeout(200); await cl(21); await pg.waitForTimeout(300); cal.d20_21 = await st();
  for (const d of [24, 22, 23]) { await pg.locator('[data-reset]').click(); await cl(20); await pg.waitForTimeout(150); await cl(d); await pg.waitForTimeout(300); cal[`d20_${d}`] = await st(); }
  await pg.locator('[data-reset]').click(); await cl(19); await cl(20); await pg.waitForTimeout(300); cal.d19_20 = await st();
  await pg.locator('[data-reset]').click(); await cl(20); await cl(21); await pg.locator('[data-go]').click(); await pg.waitForTimeout(2000);
  await pg.locator('[data-close]').last().click().catch(() => {}); await pg.waitForTimeout(800);
  cal.badge = await pg.locator('.badge').first().innerText().catch(() => '-');
  cal.payRows = await pg.$$eval('.rows .arb span', (x) => x.map((e) => e.textContent));
  await ctx.close();
  // صف «مختارة لك» في الرئيسية زي ما بيظهر فعلًا
  const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const p2 = await c2.newPage();
  await p2.goto(BASE + 'index.html?r=' + Date.now(), { waitUntil: 'networkidle' }); await p2.waitForTimeout(2500);
  cal.quickLabel = await p2.locator('.x-qk').innerText().catch(() => '-');
  cal.quick = await p2.$$eval('.x-q .x-qc span', (x) => x.map((e) => e.textContent));
  await c2.close();
} catch (e) { cal.err = e.message.split('\n')[0]; }
await browser.close();
const mid = (k) => runs.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b)[1];
const res = { at: new Date().toISOString(), fcp: mid('fcp'), heroEnd: mid('heroEnd'), load: mid('load'), runs, cal };
writeFileSync('out/perf.json', JSON.stringify(res, null, 1)); console.log(JSON.stringify(res));
