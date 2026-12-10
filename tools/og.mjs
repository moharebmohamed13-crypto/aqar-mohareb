// بيعمل صفحة صغيرة لكل شاليه في c/<id>.html فيها صورة الشاليه واسمه وسعره،
// عشان اللينك يظهر بصورته على فيسبوك وواتساب، وبعدين بتحوّل العميل لصفحة الشاليه.
// الاستخدام: node tools/og.mjs data.json   (data.json = صفوف الشاليهات الظاهرة)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SITE = 'https://moharebmohamed13-crypto.github.io/aqar-mohareb/';
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'));

const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const money = (n) => `${AR(Number(n).toLocaleString('en-US').replace(/,/g, '٬'))} ج`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (s) => (!s ? `${SITE}hero.jpg` : /^https?:/.test(s) ? s : SITE + s.replace(/^\//, ''));
const rw = (r) => (r === 0 ? 'استوديو' : r === 1 ? 'غرفة' : r === 2 ? 'غرفتين' : r != null ? `${AR(r)} غرف` : '');

mkdirSync(new URL('../c/', import.meta.url), { recursive: true });
for (const c of rows) {
  const v = c.village || '';
  const head = [c.rooms === 0 ? 'استوديو' : `شاليه ${rw(c.rooms)}`.trim(), c.floor].filter(Boolean).join(' · ');
  const title = `${head}${v ? ` – ${v}` : ''} | عقار محارب`;
  const price = c.offer_type === 'rent' ? (c.price_night ? `${money(c.price_night)} / الليلة` : '') : (c.price_total ? `${money(c.price_total)}` : '');
  const desc = [c.offer_type === 'rent' ? 'للإيجار' : 'للبيع', price, c.max_guests ? `يكفي ${AR(c.max_guests)} أفراد` : '', c.view ? `فيو ${c.view}` : '', 'راس سدر'].filter(Boolean).join(' · ');
  const target = `../chalet.html?id=${c.id}`;
  const page = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="عقار محارب">
<meta property="og:locale" content="ar_EG">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(process.env.OG_JPG ? `https://opsidojhkffasrescocy.supabase.co/storage/v1/object/public/images/og/${c.id}.jpg` : img(c.cover_image))}">${process.env.OG_JPG ? '\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">' : ''}
<meta property="og:url" content="${SITE}c/${c.id}.html">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${target}">
<script>location.replace(${JSON.stringify(target)} + location.search.replace(/^\\?/, '&') + location.hash);</script>
</head><body><a href="${target}">${esc(title)}</a></body></html>
`;
  writeFileSync(new URL(`../c/${c.id}.html`, import.meta.url), page);
}
console.log(`og pages: ${rows.length}`);
