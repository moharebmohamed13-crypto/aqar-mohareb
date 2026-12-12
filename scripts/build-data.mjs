// بيعمل ملفات بيانات ثابتة في data/ علشان الموقع يفتح بسرعة من غير ما يستنى قاعدة البيانات.
// بيقرا بالمفتاح العام (نفس صلاحيات الزائر)، وبياخد الأعمدة اللي العميل محتاجها بس:
// ممنوع اسم المالك أو العمولة أو أي ملاحظات داخلية.
// تشغيل: SUPABASE_KEY=... node scripts/build-data.mjs   (من غير أي مكتبات)
import { mkdir, writeFile, readFile } from 'node:fs/promises';

const URL_ = 'https://opsidojhkffasrescocy.supabase.co/rest/v1/';
const KEY = process.env.SUPABASE_KEY || 'sb_publishable_0INFRpOSwK8JWcxdGTo34Q_wvKQt10l';

const CHALET_COLS = [
  'id', 'village_id', 'code', 'title', 'title_en', 'description', 'description_en', 'offer_type', 'status', 'is_visible', 'featured',
  'rooms', 'bathrooms', 'area_m2', 'floor', 'view', 'max_guests', 'beds', 'beds_en', 'is_villa', 'pets_allowed', 'nearby',
  'price_night', 'weekend_price', 'price_week', 'price_total', 'down_payment', 'installment_period', 'housekeeping_fee', 'security_deposit',
  'cover_image', 'gallery', 'created_at', 'updated_at',
].join(',');
const QUERIES = {
  site: 'site_settings?select=*&id=eq.1',
  villages: 'villages?select=*,village_features(features(name,name_en,icon,sort_order))&order=sort_order',
  chalets: `chalets?select=${CHALET_COLS},villages(id,name,name_en,slug,tagline,cover_image,map_url,village_features(features(name,sort_order))),chalet_features(features(name,name_en,icon,sort_order,grp))&is_visible=eq.true&order=created_at.desc`,
  reviews: 'reviews?select=id,name,place,body,rating,image,chalet_id,sort_order,created_at&status=eq.approved&order=sort_order,created_at.desc',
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
console.log(changed ? `${changed} ملف اتغير` : 'مفيش تغيير');
