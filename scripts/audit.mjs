// مراجعة شاملة للموقع الحي (قراءة بس، مفيش أي طلب حجز بيتبعت):
// كل الصفحات على ٣ مقاسات، الأخطاء، اللينكات والصور البايظة، العرض الزيادة، النصوص الغلط، والزراير الصغيرة.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'https://moharebmohamed13-crypto.github.io/aqar-mohareb/';
const OUT = 'out'; mkdirSync(OUT, { recursive: true });
const chalets = JSON.parse(readFileSync('data/chalets.json', 'utf8'));
const villages = JSON.parse(readFileSync('data/villages.json', 'utf8'));
const withCh = villages.filter((v) => chalets.some((c) => c.village_id === v.id));
const empty = villages.find((v) => !chalets.some((c) => c.village_id === v.id));
const rent = chalets.find((c) => c.offer_type === 'rent');
const sale = chalets.find((c) => c.offer_type === 'sale');

const pages = [
  ['home', 'index.html'], ['home-en', 'index.html?lang=en'], ['home-sale', 'index.html?o=sale#list'],
  ...chalets.map((c) => [`chalet-${c.code}`, `chalet.html?id=${c.id}`]),
  ['chalet-short', 'chalet.html?c=3'], ['chalet-en', `chalet.html?id=${rent.id}&lang=en`], ['chalet-bad', 'chalet.html?id=00000000-0000-0000-0000-000000000000'],
  ...withCh.map((v) => [`village-${v.slug}`, `village.html?v=${v.slug}`]),
  ...(empty ? [['village-empty', `village.html?v=${empty.slug}`]] : []),
  ['guide', 'ras-sedr.html'], ['notfound', 'nope-page.html'], ['share', `c/${rent.id}.html`],
  ['owner-nolink', 'owner.html'], ['owner-badlink', 'owner.html?t=badtoken123456789012345'], ['admin-login', 'admin.html'], ['old', 'index-old.html'], ['lh', 'lh.html'],
];
const sizes = { m: { width: 390, height: 844, mobile: true }, s: { width: 360, height: 740, mobile: true }, d: { width: 1366, height: 900, mobile: false } };
const shots = new Set(['home', 'home-en', 'home-sale', `chalet-${rent.code}`, sale ? `chalet-${sale.code}` : '', 'chalet-bad', `village-${withCh[0]?.slug}`, 'village-empty', 'guide', 'notfound', 'owner-badlink', 'admin-login']);

const browser = await chromium.launch();
const report = { at: new Date().toISOString(), pages: [], links: {}, flows: [] };
const links = new Set();

async function audit(name, url, sz, key) {
  const ctx = await browser.newContext({ viewport: { width: sz.width, height: sz.height }, deviceScaleFactor: sz.mobile ? 2 : 1, isMobile: sz.mobile, hasTouch: sz.mobile, locale: 'ar-EG' });
  const pg = await ctx.newPage();
  const errs = []; const bad = [];
  pg.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  pg.on('response', (r) => { if (r.status() >= 400 && !/nope-page/.test(r.url())) bad.push(`${r.status()} ${r.url().replace(BASE, '').slice(0, 120)}`); });
  const t0 = Date.now();
  try { await pg.goto(BASE + url, { waitUntil: 'networkidle', timeout: 30000 }); } catch (e) { errs.push('load: ' + e.message.split('\n')[0]); }
  await pg.waitForTimeout(1500);
  const info = await pg.evaluate((vw) => {
    const out = { title: document.title, h1: document.querySelector('h1')?.textContent.trim().slice(0, 80) || '' };
    const W = innerWidth;
    out.overflow = document.documentElement.scrollWidth > W + 1;
    out.wide = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && (r.right > W + 2 || r.left < -2) && cs.position !== 'fixed' && !e.closest('[class*="slide"], .x-qrow, .mslides, .thumbs, .x-strip, [style*="overflow"], .sheet, .ab-sheet'); }).slice(0, 6).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} r=${Math.round(e.getBoundingClientRect().right)}`);
    const txt = document.body.innerText;
    out.badText = ['undefined', 'null', 'NaN', '[object', 'Infinity', '{{', '${'].filter((w) => new RegExp(`(^|[^a-z])${w.replace(/[[{$]/g, '\\$&')}`).test(txt));
    out.brokenImg = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src && !i.src.startsWith('data:') && getComputedStyle(i).display !== 'none').map((i) => i.src.slice(-60)).slice(0, 5);
    out.noAlt = [...document.images].filter((i) => !i.hasAttribute('alt')).length;
    const tap = [...document.querySelectorAll('a, button, input, select, label')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && (r.height < 32 || r.width < 32) && !e.closest('.ab-d, .mdots, footer'); });
    out.smallTap = tap.slice(0, 8).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}:${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}:${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 20)}`);
    const small = new Map();
    for (const e of document.querySelectorAll('body *')) { if (!e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const fs = parseFloat(getComputedStyle(e).fontSize); const r = e.getBoundingClientRect(); if (fs < 12 && r.width > 0 && getComputedStyle(e).visibility !== 'hidden') small.set(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}@${fs}`, (e.textContent || '').trim().slice(0, 25)); }
    out.smallFont = [...small].slice(0, 8).map(([k, v]) => `${k}:${v}`);
    out.emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(txt);
    out.links = [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(location.origin));
    out.fonts = [...new Set([...document.querySelectorAll('h1,h2,h3,p,a,button,span')].slice(0, 300).map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '')))];
    return out;
  }, sz.width).catch((e) => ({ evalErr: e.message.slice(0, 120) }));
  (info.links || []).forEach((l) => links.add(l.split('#')[0])); delete info.links;
  const ms = Date.now() - t0;
  if (shots.has(name)) await pg.screenshot({ path: `${OUT}/${name}-${key}.jpg`, type: 'jpeg', quality: 60, fullPage: true }).catch(() => {});
  report.pages.push({ name, size: key, ms, errors: errs, bad, ...info });
  await ctx.close();
}

for (const [key, sz] of Object.entries(sizes)) for (const [name, url] of pages) {
  if (key !== 'm' && !shots.has(name) && !name.startsWith('chalet-')) continue;
  await audit(name, url, sz, key);
}

// فحص اللينكات الداخلية
for (const l of links) { try { const r = await fetch(l, { method: 'GET' }); report.links[l.replace(BASE, '')] = r.status; } catch (e) { report.links[l] = 'ERR'; } }

// خطوات العميل (من غير إرسال أي حاجة)
async function flow(name, fn) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  const notes = [];
  try { await fn(pg, notes); } catch (e) { notes.push('FAIL: ' + e.message.split('\n')[0]); }
  report.flows.push({ name, notes, errors: errs });
  await ctx.close();
}
const snap = (pg, n) => pg.screenshot({ path: `${OUT}/flow-${n}.jpg`, type: 'jpeg', quality: 60 });

await flow('home-menus', async (pg, notes) => {
  await pg.goto(BASE + 'index.html', { waitUntil: 'networkidle' }); await pg.waitForTimeout(1200);
  for (const sel of ['[data-menu="contact"]', '[data-menu="guide"]']) {
    await pg.click(sel); await pg.waitForTimeout(700); await snap(pg, sel.replace(/\W/g, ''));
    notes.push(`${sel}: sheet=${await pg.locator('.sheet').count()}`);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(400);
    if (await pg.locator('.sheet').count()) { await pg.locator('[data-close]').last().click().catch(() => {}); await pg.waitForTimeout(400); }
  }
  const btns = await pg.$$eval('header button, header a', (bs) => bs.map((b) => (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 30)));
  notes.push('header: ' + btns.join(' | '));
  // كل أزرار الهيدر
  const hb = await pg.$$('header .x-pair button, header .x-pair a');
  for (let i = 0; i < hb.length; i++) {
    const b = (await pg.$$('header .x-pair button, header .x-pair a'))[i]; if (!b) continue;
    const lbl = (await b.getAttribute('aria-label')) || (await b.textContent());
    const href = await b.getAttribute('href');
    if (href && !href.startsWith('#')) { notes.push(`link ${lbl?.trim().slice(0, 20)} -> ${href}`); continue; }
    await b.click().catch(() => {}); await pg.waitForTimeout(700);
    await snap(pg, `hdr${i}`); notes.push(`hdr${i} ${lbl?.trim().slice(0, 25)}: sheets=${await pg.locator('.sheet').count()}`);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
    while (await pg.locator('.sheet [data-close]').count()) { await pg.locator('.sheet [data-close]').last().click().catch(() => {}); await pg.waitForTimeout(350); if (await pg.locator('.sheet').count() > 3) break; }
  }
  // فلاتر
  for (const r of ['0', '1', '2', '3', '4', 'all']) {
    const b = pg.locator(`[data-r="${r}"]`); if (!(await b.count())) continue;
    await b.first().click(); await pg.waitForTimeout(300);
    notes.push(`filter ${r}: cards=${await pg.locator('#list .rcard').count()} label=${await b.first().innerText().then((t) => t.replace(/\n/g, ' '))}`);
  }
  await pg.click('[data-o="sale"]'); await pg.waitForTimeout(400); notes.push(`sale cards=${await pg.locator('#list .rcard').count()}`); await snap(pg, 'sale');
  await pg.click('[data-o="rent"]'); await pg.waitForTimeout(400);
  // سلايدر الصور في الكارت والمفضلة
  const fav = pg.locator('#list [data-fav]').first(); await fav.click(); await pg.waitForTimeout(400);
  notes.push(`fav pressed=${await fav.getAttribute('aria-pressed')}`);
  await fav.click(); await pg.waitForTimeout(300);
  const nx = pg.locator('#list .marr.next').first(); if (await nx.count()) { await nx.click(); await pg.waitForTimeout(500); notes.push('card next ok'); }
  // صف الشاليهات المختارة بيتسحب
  const row = pg.locator('.x-qrow'); if (await row.count()) { const sw = await row.evaluate((e) => [e.scrollWidth, e.clientWidth]); notes.push(`quick row scroll ${sw}`); }
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.waitForTimeout(800); await snap(pg, 'home-bottom');
});

await flow('chalet-booking-ui', async (pg, notes) => {
  await pg.goto(BASE + `chalet.html?id=${rent.id}`, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1200);
  await snap(pg, 'ch-top');
  const req = pg.locator('[data-req]').first(); await req.click(); await pg.waitForTimeout(1500);
  await snap(pg, 'ch-cal');
  const days = pg.locator('.ab-d:not([disabled])');
  notes.push(`free days=${await days.count()} booked=${await pg.locator('.ab-d.booked').count()}`);
  const bk = await pg.locator('.ab-d.booked em').first().textContent().catch(() => null); notes.push(`booked label=${bk}`);
  const prices = await pg.$$eval('.ab-d em', (es) => es.slice(0, 60).map((e) => [e.textContent, e.scrollWidth > e.clientWidth + 1]).filter((x) => x[1]).length);
  notes.push(`clipped prices=${prices}`);
  await days.nth(6).click(); await pg.waitForTimeout(200); await days.nth(8).click(); await pg.waitForTimeout(300);
  notes.push(`title=${await pg.locator('[data-title]').innerText()} total=${await pg.locator('[data-total]').innerText()} note=${await pg.locator('[data-note]').innerText()}`);
  // دوسة على اليوم اللي قبل الوصول: لازم يسأل
  await days.nth(5).click(); await pg.waitForTimeout(300);
  notes.push(`ask shown=${await pg.locator('.ab-msg.ask:not([hidden])').count()}`); await snap(pg, 'ch-ask');
  await pg.locator('[data-no]').click().catch(() => {}); await pg.waitForTimeout(200);
  await pg.locator('[data-go]').click(); await pg.waitForTimeout(800);
  notes.push(`badge=${await pg.locator('.badge').first().innerText().catch(() => '-')}`);
  await snap(pg, 'ch-dates');
  await pg.locator('[data-req]').first().click(); await pg.waitForTimeout(900);
  await snap(pg, 'rq-top');
  await pg.locator('#rq-go').scrollIntoViewIfNeeded(); await pg.locator('#rq-go').click(); await pg.waitForTimeout(900);
  notes.push(`empty err=${await pg.locator('#e-name:not([hidden])').innerText().catch(() => '-')} focus=${await pg.evaluate(() => document.activeElement?.name)}`);
  await snap(pg, 'rq-err');
});

await flow('chalet-gallery-share', async (pg, notes) => {
  await pg.goto(BASE + `chalet.html?id=${rent.id}`, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1000);
  const all = pg.locator('text=عرض كل الصور'); if (await all.count()) { await all.first().click(); await pg.waitForTimeout(800); await snap(pg, 'gallery'); notes.push('gallery opened'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(400); }
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.waitForTimeout(800); await snap(pg, 'ch-bottom');
  notes.push('sections: ' + (await pg.$$eval('h2, h3', (hs) => hs.map((h) => h.textContent.trim().slice(0, 25)).join(' | '))));
});

await browser.close();
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log('pages', report.pages.length, 'links', Object.keys(report.links).length);
