// قياس السرعة وثبات الصفحة على الويب سايت الحقيقي: نت موبايل بطيء (٤G بطيء + معالج أبطأ ٤ مرات). ٣ مرات وناخد الوسط
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
const BASE = process.env.BASE || 'https://aqarmohareb.com/';
mkdirSync('out', { recursive: true });
const chs = JSON.parse(readFileSync('data/chalets.json', 'utf8'));
const id = chs.find((c) => c.code === 'La_04').id;
const PAGES = { home: ['index.html?me=1', '#list article h3'], chalet: [`chalet.html?id=${id}&me=1`, '#page h1, #page h2'], village: ['village.html?v=la-hacienda&me=1', '.rcard'], admin: ['admin.html', '#app input, .login'] };
const INIT = () => {
  window.__cls = 0; window.__sh = []; window.__lcp = 0;
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) { window.__cls += e.value; window.__sh.push([Math.round(e.startTime), +e.value.toFixed(3), (e.sources || []).slice(0, 3).map((s) => { const n = s.node; return n && n.nodeType === 1 ? `${n.tagName}.${String(n.className).slice(0, 30)}#${n.id}` : ''; }).join(' , ')]); } })).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => { const e = l.getEntries().pop(); window.__lcp = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true });
};
const browser = await chromium.launch(); const res = { at: new Date().toISOString() };
const med = (a) => a.filter((x) => x != null).sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const [name, [path, ready]] of Object.entries(PAGES)) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ar-EG', timezoneId: 'Africa/Cairo' });
    const pg = await ctx.newPage(); await pg.addInitScript(INIT);
    const cdp = await ctx.newCDPSession(pg); await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const go = async (tag) => {
      const t0 = Date.now(); await pg.goto(BASE + path, { waitUntil: 'commit', timeout: 60000 });
      let r = null; try { await pg.waitForSelector(ready, { state: 'visible', timeout: 30000 }); r = Date.now() - t0; } catch { /* */ }
      await pg.waitForTimeout(4000);
      const m = await pg.evaluate(() => { const rs = performance.getEntriesByType('resource'); return { fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0), lcp: window.__lcp, cls: +window.__cls.toFixed(3), sh: window.__sh, reqs: rs.length, kb: Math.round(rs.reduce((a, e) => a + (e.transferSize || 0), 0) / 1024) }; });
      return { [`${tag}ready`]: r, ...Object.fromEntries(Object.entries(m).map(([k, v]) => [tag + k, v])) };
    };
    runs.push({ ...(await go('')), ...(await go('again_')) }); await ctx.close();
  }
  const o = {}; for (const k of Object.keys(runs[0])) if (!k.endsWith('sh')) o[k] = med(runs.map((r) => r[k]));
  o.shifts = runs[1].sh; res[name] = o; console.log(name, JSON.stringify(o));
}
await browser.close();
writeFileSync('out/perf.json', JSON.stringify(res, null, 1));
