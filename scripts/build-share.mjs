// بيعمل صفحة مشاركة c/<id>.html لكل شاليه ظاهر على الموقع، وصورة معاينة JPG في c/img/<id>.jpg
// بيشتغل من GitHub Actions (share-pages.yml). لو شاليه ظاهر ملوش صفحة في الآخر، الشغل بيفشل.
// تشغيل محلي: node scripts/build-share.mjs  (محتاج sharp لصور المعاينة: npm i sharp)
import { mkdir, writeFile, readdir, readFile, copyFile, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
// اللينك القصير: aqarmohareb.com/<الكود من غير رموز> زي aqarmohareb.com/LH08 (نفس الدالة في ui.js)
const slugOf = (code) => String(code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
const MARK = '<meta name="aqar-share" content="1">';

const URL_ = 'https://opsidojhkffasrescocy.supabase.co';
const KEY = 'sb_publishable_0INFRpOSwK8JWcxdGTo34Q_wvKQt10l';
const SITE = 'https://aqarmohareb.com/';

const AR = '٠١٢٣٤٥٦٧٨٩';
const num = (n) => Math.round(Number(n)).toLocaleString('en-US').replace(/,/g, '٬').replace(/\d/g, (d) => AR[d]);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const roomsWord = (r) => (r === 0 ? 'استوديو' : r === 1 ? 'غرفة' : r === 2 ? 'غرفتين' : r != null ? `${num(r)} غرف` : '');
const headline = (c) => { const u = roomsWord(c.rooms); return [c.is_villa ? (u ? `فيلا ${u}` : 'فيلا') : u ? (c.rooms === 0 ? 'استوديو' : `شاليه ${u}`) : 'شاليه', c.floor].filter(Boolean).join(' · '); };
const abs = (u) => (!u ? '' : /^https?:/.test(u) ? u : SITE + u.replace(/^\.?\//, ''));

async function get(path) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
      if (r.ok) return r.json();
      console.error('HTTP', r.status, await r.text());
    } catch (e) { console.error(e.message); }
    await new Promise((ok) => setTimeout(ok, 4000 * (i + 1)));
  }
  throw new Error('Supabase مش بيرد');
}

// خطوط صورة المشاركة (في scripts/fonts): لازم تتركب قبل sharp
try { const d = `${homedir()}/.fonts`; await mkdir(d, { recursive: true }); for (const f of await readdir('scripts/fonts')) await copyFile(`scripts/fonts/${f}`, `${d}/${f}`); } catch (e) { console.warn('خطوط', e.message); }
let sharp = null;
try { sharp = (await import('sharp')).default; } catch { console.warn('sharp مش موجود، صور المعاينة هتبقى صورة الغلاف نفسها'); }

const rows = await get('chalets?select=id,code,title,description,offer_type,rooms,is_villa,floor,view,max_guests,bathrooms,price_night,price_total,cover_image,villages!inner(name,is_visible)&is_visible=eq.true');
const list = rows.filter((c) => c.villages?.is_visible !== false);
await mkdir('c/img', { recursive: true });
await mkdir('c/t', { recursive: true });
const tinies = new Set();
// صورة المشاركة: الغلاف + لوجو عقار مُحارب + اسم الشاليه. من غير سعر عن قصد: فيسبوك بيحتفظ بالصورة القديمة، فالسعر يتغير عندنا ويفضل قديم هناك
let LOGO = null;
if (sharp) { const { data, info } = await sharp('logo-icon.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 0; i < data.length; i += 4) { data[i] = 248; data[i + 1] = 246; data[i + 2] = 240; } LOGO = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).resize({ height: 104 }).png().toBuffer(); }
const hasAr = (s) => /[\u0621-\u064A]/.test(s || '');
async function shareImg(buf, c, v) {
  const name = hasAr(c.title) ? c.title.trim() : headline(c);
  const size = name.length > 34 ? 46 : name.length > 24 ? 54 : 64;
  const sub = `${c.offer_type === 'rent' ? 'للإيجار' : 'للبيع'} في ${v || 'راس سدر'}${v ? '، راس سدر' : ''}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#1E1F1C" fill-opacity=".5"/>
    <g text-anchor="middle" fill="#F8F6F0" direction="rtl"><text x="600" y="262" font-family="El Messiri" font-weight="600" font-size="46">عقار مُحارب</text>
    <path d="M520 306h64M616 306h64" stroke="#C9A96A" stroke-width="2"/><circle cx="600" cy="306" r="4" fill="#C9A96A"/>
    <text x="600" y="408" font-family="El Messiri" font-weight="600" font-size="${size}">${esc(name)}</text>
    <text x="600" y="478" font-family="IBM Plex Sans Arabic" font-size="32">${esc(sub)}</text></g></svg>`;
  return sharp(buf).resize(1200, 630, { fit: 'cover' }).composite([{ input: Buffer.from(svg) }, { input: LOGO, left: 600 - Math.round((await sharp(LOGO).metadata()).width / 2), top: 92 }]).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
}
// الأكواد اللي بتتكرر بعد شيل الرموز ملهاش لينك قصير (404.html بيوديها لأول شاليه بالكود ده)
const seen = {};
for (const c of list) { const s = slugOf(c.code); if (s) seen[s] = (seen[s] || 0) + 1; }
// ما نكتبش فوق أي صفحة أصلية في الموقع (index.html, admin.html ...)
async function ours(f) { try { return (await readFile(f, 'utf8')).includes(MARK); } catch { return true; } }

for (const c of list) {
  const v = c.villages?.name || '';
  // نفس عنوان صفحة الشاليه (chaletTitle في ui.js)، والوصف أول سطرين من وصف الشاليه
  const nm = String(c.title || '').trim(); const cd = String(c.code || '').trim();
  const name = nm && nm !== cd ? (nm.includes(cd) ? nm : `${nm} · ${cd}`) : nm && !/^[A-Za-z]{1,3}_?[A-Za-z]?\.?\d+$/.test(nm) ? nm : `${headline(c)} · ${cd}`;
  const title = `${name} | عقار محارب`;
  const rent = c.offer_type === 'rent';
  const two = String(c.description || '').split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 2).join(' ');
  const desc = two ? (two.length > 200 ? `${two.slice(0, 200).replace(/\s+\S*$/, '')}…` : two) : [rent ? 'للإيجار' : 'للبيع', c.max_guests ? `يكفي ${c.max_guests === 1 ? 'فرد واحد' : c.max_guests === 2 ? 'فردين' : `${num(c.max_guests)} ${c.max_guests > 10 ? 'فرد' : 'أفراد'}`}` : '', c.view ? `فيو ${c.view}` : '', `كود ${c.code}`, 'راس سدر'].filter(Boolean).join(' · ');
  let image = abs(c.cover_image);
  if (sharp && c.cover_image) {
    try {
      const buf = Buffer.from(await (await fetch(abs(c.cover_image))).arrayBuffer());
      const out = await shareImg(buf, c, v);
      await writeFile(`c/img/${c.id}.jpg`, out);
      // رقم من محتوى الصورة: لو اتغيرت، فيسبوك وواتساب ياخدوا الجديدة
      image = `${SITE}c/img/${c.id}.jpg?v=${createHash('md5').update(out).digest('hex').slice(0, 8)}`;
      const k = /\/v2\/([^/]+)\.webp$/.exec(c.cover_image)?.[1];
      if (k) { await writeFile(`c/t/${k}.webp`, await sharp(buf).resize(320, 240, { fit: 'cover' }).webp({ quality: 72 }).toBuffer()); tinies.add(`${k}.webp`); }
    } catch (e) { console.warn('صورة', c.code, e.message); }
  }
  const official = `${SITE}chalet.html?id=${c.id}`;
  const page = (url, target) => `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
${MARK}
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="عقار محارب">
<meta property="og:locale" content="ar_EG">
<meta property="og:title" content="${esc(name)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${url}">
<link rel="icon" href="/favicon.ico">
<link rel="canonical" href="${official}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${target}">
<script>try{if(document.referrer.indexOf(location.origin)!==0)sessionStorage.setItem('aqar-ref',document.referrer)}catch(e){}location.replace("${target}" + location.search.replace(/^\\?/, '&') + location.hash);</script>
</head><body><a href="${target}">${esc(title)}</a></body></html>
`;
  // الصفحة القديمة c/<id>.html بتفضل شغالة عشان اللينكات اللي اتبعتت قبل كده
  const slug = slugOf(c.code);
  const short = slug && seen[slug] === 1 && (await ours(`${slug}.html`));
  const url = short ? `${SITE}${slug}` : `${SITE}c/${c.id}.html`;
  await writeFile(`c/${c.id}.html`, page(url, `../chalet.html?id=${c.id}`));
  if (short) await writeFile(`${slug}.html`, page(url, `chalet.html?id=${c.id}`));
  else console.warn('من غير لينك قصير:', c.code);
  console.log('✓', c.code, short ? `→ /${slug}` : '');
}

if (tinies.size) for (const f of await readdir('c/t')) if (!tinies.has(f)) await unlink(`c/t/${f}`);

// فحص: كل شاليه ظاهر لازم يكون ليه صفحة
const files = new Set(await readdir('c'));
const missing = list.filter((c) => !files.has(`${c.id}.html`));
if (missing.length) { console.error('شاليهات من غير صفحة مشاركة:', missing.map((c) => c.code).join(', ')); process.exit(1); }
console.log(`تمام: ${list.length} صفحة مشاركة`);
