// بيعمل ملفات بيانات ثابتة في data/ علشان الموقع يفتح بسرعة من غير ما يستنى قاعدة البيانات.
// بيقرا بالمفتاح العام (نفس صلاحيات الزائر)، وبياخد الأعمدة اللي العميل محتاجها بس:
// ممنوع اسم المالك أو العمولة أو أي ملاحظات داخلية.
// تشغيل: SUPABASE_KEY=... node scripts/build-data.mjs   (من غير أي مكتبات)
import { mkdir, writeFile, readFile } from 'node:fs/promises';

const URL_ = 'https://opsidojhkffasrescocy.supabase.co/rest/v1/';
const KEY = process.env.SUPABASE_KEY || 'sb_publishable_0INFRpOSwK8JWcxdGTo34Q_wvKQt10l';

const CHALET_COLS = [
  'id', 'village_id', 'code', 'title', 'title_en', 'description', 'description_en', 'offer_type', 'status', 'is_visible', 'featured', 'sort_order',
  'rooms', 'bathrooms', 'area_m2', 'floor', 'view', 'max_guests', 'beds', 'beds_en', 'is_villa', 'pets_allowed', 'booking_mode', 'nearby',
  'price_night', 'weekend_price', 'price_week', 'price_total', 'down_payment', 'installment_period', 'housekeeping_fee', 'security_deposit',
  'cover_image', 'gallery', 'videos', 'created_at', 'updated_at',
].join(',');
const QUERIES = {
  site: 'site_settings?select=*&id=eq.1',
  villages: 'villages?select=*,village_features(features(name,name_en,icon,sort_order))&order=sort_order',
  chalets: `chalets?select=${CHALET_COLS},villages(id,name,name_en,slug,tagline,cover_image,map_url,village_features(features(name,sort_order))),chalet_features(features(name,name_en,icon,sort_order,grp))&is_visible=eq.true&order=created_at.desc`,
  reviews: 'reviews?select=id,name,body,rating,image,chalet_id,stay_in,nights,reply,source,created_at,chalets(code)&status=eq.approved&source=eq.booking&order=created_at.desc',
  places: 'guide_places?select=*&is_visible=eq.true&order=sort_order',
};

async function get(q) {
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(URL_ + q, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
      if (r.ok) return r.json();
      console.error('HTTP', r.status, await r.text());
    } catch (e) { console.error(e.message); }
    await new Promise((ok) => setTimeout(ok, 3000 * (i + 1)));
  }
  throw new Error(`Supabase مش بيرد: ${q}`);
}

const out = {};
for (const [name, q] of Object.entries(QUERIES)) out[name] = await get(q);

// العروض السارية، عشان تظهر مع الصفحة على طول (من غير سعر المالك)
out.offers = await get(`price_offers?select=id,chalet_id,start_day,end_day,price,kind,label,label_en&status=eq.approved&end_day=gte.${new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10)}&order=start_day`);

// الأيام المقفولة لكل شاليه لـ ١٢٠ يوم قدام (بس التاريخ، من غير أي تفاصيل حجز)، عشان «أقرب يوم فاضي»
const iso = (d) => d.toISOString().slice(0, 10);
const t0 = new Date(Date.now() + 2 * 3600e3); // توقيت مصر
const until = new Date(t0.getTime() + 120 * 864e5);
const bd = await get(`blocked_dates?select=chalet_id,day&day=gte.${iso(t0)}&day=lte.${iso(until)}&order=day`);
const ids = new Set(out.chalets.map((c) => c.id));
out.avail = {};
for (const r of bd) if (ids.has(r.chalet_id)) (out.avail[r.chalet_id] ||= []).push(r.day);

// حاجات داخلية ما تتنشرش
for (const s of out.site) { if (s.theme && typeof s.theme === 'object') delete s.theme.ledger; }
const BANNED = ['owner_name', 'commission_pct', 'owner_phone', 'notes'];
for (const c of out.chalets) for (const k of BANNED) if (k in c) throw new Error(`عمود داخلي في الملف: ${k}`);
if (!out.chalets.length) throw new Error('مفيش شاليهات، غالبًا في مشكلة، مش هكتب ملفات فاضية');

await mkdir('data', { recursive: true });
let changed = 0;
for (const [name, rows] of Object.entries(out)) {
  const txt = `${JSON.stringify(rows)}\n`;
  const path = `data/${name}.json`;
  const old = await readFile(path, 'utf8').catch(() => '');
  if (old !== txt) { await writeFile(path, txt); changed++; console.log('اتحدث', path, rows.length); }
}

// مكان خيار «عروض خاصة» في الرئيسية: محجوز من أول لحظة لو في عروض، عشان الصفحة ما تتحركش
{ const rentIds = new Set(out.chalets.filter((c) => c.offer_type === 'rent').map((c) => c.id)); const on = out.offers.some((o) => (o.kind || 'offer') === 'offer' && rentIds.has(o.chalet_id)) ? '1' : '';
  const h0 = await readFile('index.html', 'utf8'); const h1 = h0.replace(/(<section class="x-hero"[^>]*? data-off=")[^"]*"/, `$1${on}"`); if (h1 !== h0) { await writeFile('index.html', h1); changed++; } }

// خريطة الموقع بتتعمل لوحدها من الشاليهات والقرى الظاهرة
const SITE = 'https://aqarmohareb.com/';
const day = (x) => String(x || '').slice(0, 10) || iso(t0);
const urls = [[SITE, iso(t0)],
  ...out.villages.filter((v) => v.is_visible !== false && v.slug && out.chalets.some((c) => c.village_id === v.id)).map((v) => [`${SITE}village.html?v=${v.slug}`, day(v.updated_at)]),
  ...out.chalets.map((c) => [`${SITE}chalet.html?id=${c.id}`, day(c.updated_at)]),
  [`${SITE}ras-sedr.html`, null]];
const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
const oldSm = await readFile('sitemap.xml', 'utf8').catch(() => '');
// تاريخ الرئيسية بيتغير كل يوم؛ نكتب الملف بس لو حاجة غير التاريخ اتغيرت
if (oldSm.replace(/<lastmod>[^<]*<\/lastmod>/, '') !== sm.replace(/<lastmod>[^<]*<\/lastmod>/, '')) { await writeFile('sitemap.xml', sm); changed++; console.log('اتحدث sitemap.xml', urls.length); }
console.log(changed ? `${changed} ملف اتغير` : 'مفيش تغيير');
