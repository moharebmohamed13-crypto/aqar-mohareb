// فحص الموقع الحي من سيرفر جيتهاب (موبايل 390x844): وقت ظهور الكروت، أخطاء الكونسول، وصور للصفحات.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'https://moharebmohamed13-crypto.github.io/aqar-mohareb/';
const OUT = 'out';
mkdirSync(OUT, { recursive: true });
const chalets = JSON.parse(readFileSync('data/chalets.json', 'utf8'));
const ch = chalets.find((c) => c.offer_type === 'rent') || chalets[0];
const vil = ch.villages && (ch.villages.slug || ch.villages.id);

const pages = [
  { name: 'home', url: 'index.html', wait: '#list .rcard' },
  { name: 'chalet', url: `chalet.html?id=${ch.id}`, wait: 'h1' },
  { name: 'village', url: `village.html?v=${vil}`, wait: '.rcard' },
  { name: 'share', url: `c/${ch.id}.html`, wait: 'body' },
  { name: 'guide', url: 'ras-sedr.html', wait: 'body' },
];

const browser = await chromium.launch();
const report = { at: new Date().toISOString(), base: BASE, pages: [] };
for (const p of pages) {
  for (const run of ['cold', 'warm']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG' });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e.message || e)));
    pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    pg.on('response', (r) => { if (r.status() >= 400) errs.push(`${r.status()} ${r.url().replace(BASE, '')}`); });
    if (run === 'warm') { await pg.goto(BASE + p.url, { waitUntil: 'load' }).catch(() => {}); }
    const t0 = Date.now();
    let status = 0, ms = null;
    try {
      const r = await pg.goto(BASE + p.url, { waitUntil: 'commit', timeout: 30000 });
      status = r ? r.status() : 0;
      await pg.waitForSelector(p.wait, { timeout: 15000 });
      ms = Date.now() - t0;
    } catch (e) { errs.push('timeout/err: ' + e.message.split('\n')[0]); }
    await pg.waitForTimeout(2500);
    const info = await pg.evaluate(() => ({ cards: document.querySelectorAll('.rcard').length, title: document.title, overflowX: document.documentElement.scrollWidth > innerWidth })).catch(() => ({}));
    if (run === 'cold') await pg.screenshot({ path: `${OUT}/${p.name}.jpg`, type: 'jpeg', quality: 70 });
    report.pages.push({ page: p.name, run, status, ms_to_content: ms, ...info, errors: errs.slice(0, 8) });
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
