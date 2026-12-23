import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=19';

// مكتبة قاعدة البيانات. في الرئيسية بس بتتحمّل بعد ما الشاليهات تظهر (الصفحة بتترسم من الملفات الثابتة)،
// واللي يتطلب قبلها بيتسجل ويتنفذ أول ما توصل
const loadSb = () => import('./vendor/supabase-2.121.0.js').then((m) => m.createClient(SUPABASE_URL, SUPABASE_KEY));
const HOME = /\/(index\.html)?$/.test(location.pathname) && !/[?&]live\b|code=|access_token/.test(location.search + location.hash);
let goSb; const sbReady = new Promise((ok) => { goSb = ok; });
export const startSb = () => goSb();
function later() {
  let p = null; const get = () => (p ||= sbReady.then(loadSb));
  setTimeout(goSb, 3500); addEventListener('pointerdown', goSb, { once: true, passive: true });
  const rec = (path) => {
    const run = () => get().then((c) => path.reduce((o, [k, a]) => (a ? o[k](...a) : o[k]), c));
    return new Proxy(function () {}, {
      get(_, k) {
        if (typeof k === 'symbol') return undefined;
        if (k === 'then') return path.length ? (r, j) => run().then(r, j) : undefined;
        if (k === 'catch' || k === 'finally') return (...a) => run()[k](...a);
        return rec([...path, [k]]);
      },
      apply(_, __, args) {
        const q = [...path.slice(0, -1), [path[path.length - 1][0], args]]; const o = rec(q);
        if (q[q.length - 1][0] === 'onAuthStateChange') o.then(() => {}, () => {});
        return o;
      },
    });
  };
  return rec([]);
}
export const sb = HOME ? later() : await loadSb();

// جذر الموقع (عشان مسارات الصور تشتغل من أي صفحة)
export const ROOT = new URL('./', import.meta.url).href;

export const img = (src) => !src ? '' : /^(https?:|data:|blob:)/.test(src) ? src : ROOT + src.replace(/^\//, '').replace(/^assets\/(samples|img)\//, '');

// نسخة أصغر للكروت: الصور المخففة (فولدر v2) ليها نسخة -m عرضها 900 بكسل
export const thumb = (src) => (src && /\/v2\/[^/]+\.webp$/.test(src) ? img(src.replace(/\.webp$/, '-m.webp')) : img(src));

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- اللغة: صفحات الهوية الجديدة بس (الموقع القديم يفضل عربي) ----------
// الهوية الجديدة شغالة في كل الصفحات، ما عدا النسخة القديمة index-old.html
export const LUX = !/index-old\.html$/.test(location.pathname);
export const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search);
    if (!LUX) return 'ar';
    if (/\/b(\.html)?$/.test(location.pathname) && (q.get('o') || q.get('s'))) return 'ar'; // صفحات محارب عربي دايمًا، حتى لو جرّب الويب سايت بالإنجليزي
    const ql = q.get('lang');
    if (ql === 'en' || ql === 'ar') localStorage.setItem('aqar-lang', ql);
    const saved = localStorage.getItem('aqar-lang');
    if (saved === 'en' || saved === 'ar') return saved;
    // من غير اختيار: جهاز لغته مش عربي وبرّه مصر يشوف إنجليزي. جوّه مصر عربي حتى لو الموبايل إنجليزي، وزرار EN موجود في كل صفحة
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return !/^ar/i.test(navigator.language || 'ar') && tz && tz !== 'Africa/Cairo' && !navigator.webdriver && !/bot|crawl|spider|externalhit|preview|lighthouse/i.test(navigator.userAgent) ? 'en' : 'ar';
  } catch { return 'ar'; }
})();
export const EN = LANG === 'en';
export const tr = (a, e) => (EN ? e : a);
if (EN) { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
export function setLang(l) { try { localStorage.setItem('aqar-lang', l); } catch { /* */ } const u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.href); }
// قيم بتتكتب بالعربي في لوحة التحكم (الدور والفيو) وترجمتها
const VAL_EN = { 'أرضي بجاردن': 'Ground floor with garden', 'أرضي': 'Ground floor', 'روف': 'Rooftop', 'أول': 'First floor', 'تاني': 'Second floor', 'بحر': 'sea', 'حمام سباحة': 'pool', 'جاردن': 'garden', 'لاجون': 'lagoon' };
export const vt = (x) => (EN && x ? VAL_EN[String(x).trim()] || x : x);
// حقل بالإنجليزي لو موجود، وإلا العربي
export const L = (o, k) => (o ? (EN && o[`${k}_en`] && String(o[`${k}_en`]).trim() ? o[`${k}_en`] : o[k]) : '');

const nf = new Intl.NumberFormat(EN ? 'en-US' : 'ar-EG');
export const num = (n) => (n == null || n === '' ? '—' : nf.format(Number(n)));
export const money = (n) => (n == null || n === '' ? tr('السعر عند التواصل', 'Price on request') : EN ? `EGP ${nf.format(Number(n))}` : `${nf.format(Number(n))} ج.م`);

export const qs = (k) => new URLSearchParams(location.search).get(k);

export const STATUS = {
  available: { label: 'متاح', cls: 'badge-ok' },
  reserved: { label: 'محجوز', cls: 'badge-warn' },
  sold: { label: 'تم البيع', cls: 'badge-off' },
};
export const OFFER = { sale: 'للبيع', rent: 'للإيجار' };

// ---------- أيقونات ----------
const P = {
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  whatsapp: '<path d="M3 21l1.65-4.8A8.5 8.5 0 1 1 7.8 19.4L3 21z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8c-1-.5-1.8-1.3-2.3-2.3l.8-1-1-2L9 9.5z"/>',
  arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  bed: '<path d="M3 18V7M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="1.5"/>',
  bath: '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3zM6 12V5a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2"/>',
  area: '<path d="M3 3h7M3 3v7M21 21h-7M21 21v-7M3 3l7 7M21 21l-7-7"/>',
  floor: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 7M21 20c0-3-1.8-5.3-4.5-5.9"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  beach: '<circle cx="12" cy="9" r="3.5"/><path d="M12 2v1.5M5 9H3.5M20.5 9H19M6.8 3.8l1 1M17.2 3.8l-1 1"/><path d="M2 17c2 0 2-1.5 4-1.5S8 17 10 17s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 21c2 0 2-1.5 4-1.5S8 21 10 21s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>',
  lagoon: '<path d="M2 8c2 0 2-1.5 4-1.5S8 8 10 8s2-1.5 4-1.5S16 8 18 8s2-1.5 4-1.5M2 13c2 0 2-1.5 4-1.5S8 13 10 13s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>',
  pool: '<path d="M8 15V5a2 2 0 0 1 2-2M16 15V5a2 2 0 0 1 2-2M8 8h8M8 12h8"/><path d="M2 19c2 0 2-1.5 4-1.5S8 19 10 19s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/>',
  aqua: '<path d="M4 4v16M4 7h4c5 0 6 13 12 13M20 20v-4"/>',
  food: '<path d="M5 3v6a2 2 0 0 0 4 0V3M7 3v18M17 21V3c-2 2-3 5-3 8h3"/>',
  security: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
  sports: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  kids: '<path d="M12 3a5 5 0 0 1 5 5c0 3.5-3 6-5 6s-5-2.5-5-6a5 5 0 0 1 5-5z"/><path d="M11 16h2l-1-2-1 2zM12 16c0 2 2 3 0 5"/>',
  gym: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
  market: '<path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="17" cy="20" r="1"/>',
  clinic: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6-2-3 1-5 4 2 2 4M11 15l3 6"/>',
  sofa: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h18v5H3zM5 16v3M19 16v3"/>',
  ac: '<rect x="3" y="4" width="18" height="8" rx="2"/><path d="M7 16v3M12 16v4M17 16v3M7 9h10"/>',
  garden: '<path d="M12 21v-8M12 13c-4 0-6-3-6-7 4 0 6 3 6 7zM12 13c4 0 6-3 6-7-4 0-6 3-6 7zM4 21h16"/>',
  roof: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>',
  kitchen: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 10h16M8 6h.01M12 6h.01M8 14v3"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
  washer: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13" r="4.5"/><path d="M8 6.5h.01M11 6.5h.01"/>',
  parking: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M10 16V8h3a2.5 2.5 0 0 1 0 5h-3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-.9-1.7-1.5-3-1.5-1.9 0-3 1-3 2.2 0 2.8 6 1.4 6 4.3 0 1.3-1.3 2.5-3.1 2.5-1.4 0-2.6-.6-3.2-1.6M12 6v2M12 16.5v2"/>',
  door: '<path d="M14 3H6a1 1 0 0 0-1 1v17h10V4a1 1 0 0 0-1-1zM15 6h3a1 1 0 0 1 1 1v14M11 12h.01M3 21h18"/>',
  out: '<path d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M9 8l-4 4 4 4M5 12h10"/>',
  ev: '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  towel: '<path d="M6 3h12v14H6z"/><path d="M6 7h12M9 17v4h6v-4"/>',
  fridge: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 9h12M9 5v2M9 12v3"/>',
  micro: '<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="10" height="8" rx="1"/><path d="M18 9v.01M18 12v.01"/>',
  coffee: '<path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M8 2v3M12 2v3"/>',
  tv: '<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8"/>',
  heater: '<path d="M12 3c2 3 4 5 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-7z"/><path d="M6 21h12"/>',
  bbq: '<path d="M4 9h16a8 8 0 0 1-16 0z"/><path d="M8 17l-2 4M16 17l2 4M9 5c0-1 1-1 1-2M13 5c0-1 1-1 1-2"/>',
  aid: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M9 6V4h6v2M12 10v6M9 13h6"/>',
  fire: '<path d="M8 21h8M10 21V9h4v12M12 9V6M12 6c0-2 2-3 4-3M9 9l-3-3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  moon: '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
  nosmoke: '<path d="M3 15h13v3H3zM19 15v3M21 15v3M4 4l16 16"/>',
  noparty: '<path d="M8 3l-4 18 18-4z"/><path d="M4 4l16 16"/>',
  paw: '<circle cx="7" cy="9" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="10" cy="5" r="2"/><circle cx="14" cy="5" r="2"/><path d="M8 17a4 4 0 0 1 8 0c0 2-2 3-4 3s-4-1-4-3z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
};
export const icon = (name, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.star}</svg>`;

// ---------- إعدادات الموقع ----------
let _settings;
// ---------- شكل الموقع اللي الأدمن بيتحكم فيه ----------
// كل مفتاح هنا بيتحول لمتغير CSS؛ القيم الافتراضية في app.css
export const THEME_VARS = {
  gold: ['--gold', 'c'], goldDark: ['--gold-dark', 'c'], btn: ['--btn', 'c'], ink: ['--ink', 'c'], bg: ['--bg', 'c'],
  heroText: ['--hero-text', 'c'], barBg: ['--bar-bg', 'c'],
  fs: ['--fs', ''], heroH: ['--hero-h', 'px'], heroHD: ['--hero-h-d', 'px'], heroOv: ['--hero-ov', ''],
  h1: ['--h1', 'px'], h1D: ['--h1-d', 'px'], vcH: ['--vc-h', 'px'], vcHD: ['--vc-h-d', 'px'],
  vcCols: ['--vc-cols', ''], vcColsD: ['--vc-cols-d', ''], galH: ['--gal-h', 'px'], galHD: ['--gal-h-d', 'px'],
  r: ['--r', 'px'], cardR: ['--card-r', 'px'], wrapW: ['--wrap-w', 'px'],
};
export const TEXT_DEFAULTS = {
  villagesTitle: 'اختر قريتك', villagesSub: 'اكتشف القرى واستعرض الشاليهات المتاحة.', moreVillages: 'عرض جميع القرى',
  searchBtn: 'بحث', footerTitle: 'تابعنا وكلمنا', rentInfoTitle: 'قبل ما تحجز',
  checkin: 'الاستلام من الساعة ١ لـ ٢ الظهر', checkout: 'المغادرة من الساعة ١١ لـ ١٢ الظهر',
  depositNote: 'تأمين مسترد بالكامل عند تسليم الشاليه لو مفيش أي تلف.',
  seasonNote: 'سعر ليلة الخميس والجمعة أعلى من باقي الأيام، والسعر اليومي ممكن يختلف في الأعياد والمناسبات.',
  requestNote: 'مفيش دفع من هنا. هنتواصل معاك ونبعتلك تفاصيل الإنستاباي.',
  searchVillage: 'اختر القرية', searchOffer: 'بيع أو إيجار',
  navHome: 'الرئيسية', navBook: 'احجز شاليه', navContact: 'تواصل معنا',
  copyright: 'عقار محارب', btnRequest: 'اطلب الحجز', btnViewing: 'اطلب معاينة', btnDates: 'اختار التواريخ',
  hkNote: 'رسوم نظافة وتجهيز بتتدفع مرة واحدة للحجز',
  houseRules: '',
  cancelPolicy: 'العربون بيأكد الحجز. لو الإلغاء قبل ميعاد الوصول بأقل من ٧ أيام، العربون مش بيرجع.',
  quietHours: 'هدوء من ١٢ بالليل لـ ٩ الصبح',
};
export const RULE_DEFAULTS = { weekend: [4, 5], minNights: 1, maxNights: 60, windowDays: 365 };
export const UNIT_DEFAULTS = [
  { rooms: 0, n: 'S', name: 'استوديو', guests: 'من ١ لـ ٢ أفراد' },
  { rooms: 1, n: '١', name: 'غرفة', guests: 'من ٢ لـ ٤ أفراد' },
  { rooms: 2, n: '٢', name: 'غرفتين', guests: 'من ٤ لـ ٦ أفراد' },
  { rooms: 3, n: '٣', name: '٣ غرف', guests: 'من ٦ لـ ٨ أفراد' },
  { rooms: 4, n: '٤', name: '٤ غرف أو أكتر', guests: 'من ٨ لـ ١٠ أفراد' },
];
export const DAY_NAMES = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['الأحد', 'الإتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export const SHOW_DEFAULTS = { villageCount: true, socials: true, rentInfo: true, share: true, thumbs: true, autoplay: true };
let _theme = {};
export function applyTheme(t) {
  _theme = t && typeof t === 'object' ? t : {};
  const root = document.documentElement;
  Object.entries(THEME_VARS).forEach(([k, [v, unit]]) => {
    const val = _theme[k];
    if (val === undefined || val === null || val === '') root.style.removeProperty(v);
    else root.style.setProperty(v, unit === 'c' ? String(val) : `${Number(val)}${unit}`);
  });
  try { applyBrandSeo(); } catch { /* */ }
}
export const TEXT_EN = {
  footerTitle: 'Follow us', checkin: 'Check-in from 1 to 2 pm', checkout: 'Check-out from 11 am to 12 pm',
  depositNote: 'Fully refundable when the chalet is handed back undamaged.',
  seasonNote: 'Thursday and Friday nights are priced higher, and rates may change during holidays and peak seasons.',
  requestNote: 'No payment here. We will contact you and send the InstaPay details.',
  navHome: 'Home', navBook: 'Book', navContact: 'Contact',
  cancelPolicy: 'Your deposit confirms the booking. If you cancel less than 7 days before arrival, the deposit is non-refundable.',
  quietHours: 'Quiet hours from midnight to 9 am',
  copyright: 'Aqar Mohareb', btnRequest: 'Request to book', btnViewing: 'Request a viewing', btnDates: 'Choose dates',
  hkNote: 'A one-time cleaning and preparation fee per booking', rentInfoTitle: 'Before you book',
  houseRules: 'Please keep the chalet clean throughout your stay, and tidy the kitchen and wash the dishes after use.\nThe booking does not include cleaning appliances such as the stove, fridge and microwave.\nIf anything is left needing extra cleaning or is damaged, a fair compensation amount is set after the housekeeping team reviews it.\nPlease use the bins provided for waste, inside and outside the chalet.\nIf you notice any fault or need anything, contact us at any time.\nFor the comfort of all guests, any misconduct ends the booking immediately without a refund.',
};
export const T = (k) => { if (EN && TEXT_EN[k] != null) return TEXT_EN[k]; const v = _theme.texts && _theme.texts[k]; return v != null && String(v).trim() !== '' ? String(v) : TEXT_DEFAULTS[k]; };
export const RULES = () => ({ ...RULE_DEFAULTS, ...(_theme.rules || {}) });
export const UNITS_CFG = () => (Array.isArray(_theme.units) && _theme.units.length ? _theme.units.map((u) => ({ ...u, rooms: Number(u.rooms), n: Number(u.rooms) === 0 ? 'S' : num(Number(u.rooms)) })) : UNIT_DEFAULTS);
export const BRAND = () => ({ logo: '', favicon: '', name: 'عقار مُحارب', latin: 'AQAR MOHAREB', ...(_theme.brand || {}) });
export const FOCUS = () => (typeof _theme.focus === 'string' ? _theme.focus : '');
export const SEO = () => ({ title: '', description: '', image: '', ...(_theme.seo || {}) });
export const weekendLabel = (sep = ' و') => { const d = RULES().weekend || []; return d.length ? d.map((i) => DAY_NAMES[i]).join(EN ? (sep.trim() === 'و' ? ' & ' : sep) : sep) : tr('الويك إند', 'Weekend'); };
function setMeta(attr, key, val) {
  if (!val) return;
  let m = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!m) { m = document.createElement('meta'); m.setAttribute(attr, key); document.head.appendChild(m); }
  m.setAttribute('content', val);
}
function applyBrandSeo() {
  const b = BRAND(); const seo = SEO();
  if (b.favicon) { let l = document.head.querySelector('link[rel="icon"]'); if (!l) { l = document.createElement('link'); l.rel = 'icon'; document.head.appendChild(l); } l.href = img(b.favicon); }
  const home = /(^|\/)(index\.html)?$/.test(location.pathname);
  if (home && seo.title) document.title = seo.title;
  if (seo.description) { setMeta('name', 'description', seo.description); setMeta('property', 'og:description', seo.description); }
  if (seo.title) setMeta('property', 'og:title', seo.title);
  if (seo.image) setMeta('property', 'og:image', img(seo.image));
}
export const SHOW = (k) => { const v = _theme.show && _theme.show[k]; return v === undefined ? SHOW_DEFAULTS[k] : !!v; };
window.__applyTheme = applyTheme;

// ---------- بيانات ثابتة (data/*.json) بتتحدث من قاعدة البيانات كل شوية: الصفحة بتفتح منها على طول ----------
const _sd = {};
export const LIVE = new URLSearchParams(location.search).has('live');
export function staticData(name) {
  if (LIVE) return Promise.resolve(null);
  if (name === 'chalets' && window.__pc) return window.__pc;
  if (window.__sd && window.__sd[name]) return window.__sd[name];
  return _sd[name] || (_sd[name] = fetch(new URL(`data/${name}.json`, ROOT), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
}
// بيقارن الملف الثابت بقاعدة البيانات في الخلفية: لو شاليه اتعدل أو اتضاف أو اتشال يرجّع true
export async function chaletsChanged(list) {
  try {
    const { data, error } = await sb.from('chalets').select('id, updated_at').eq('is_visible', true);
    if (error || !data) return false;
    const m = new Map((list || []).map((c) => [c.id, c.updated_at]));
    return m.size !== data.length || data.some((r) => m.get(r.id) !== r.updated_at);
  } catch { return false; }
}

export async function getSettings() {
  if (_settings) return _settings;
  const pre = window.__ps ? await window.__ps : !LIVE ? ((await staticData('site')) || [])[0] || null : null;
  const { data } = pre ? { data: pre } : await sb.from('site_settings').select('*').eq('id', 1).maybeSingle();
  _settings = data || {};
  let t = _settings.theme;
  // جوه معاينة لوحة التحكم: نستخدم التعديلات اللي لسه ما اتحفظتش
  try { if (window.self !== window.top) { const pv = localStorage.getItem('aqar-theme-preview'); if (pv) t = JSON.parse(pv); } } catch { /* */ }
  applyTheme(t);
  return _settings;
}

export function waNumber(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '2' + d; // رقم مصري محلي
  return d;
}
export function waLink(settings, text) {
  const n = waNumber(settings.whatsapp || settings.phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text || 'أهلًا، عايز أستفسر عن الشاليهات المتاحة')}`;
}
export function waMessage(settings, chalet, village) {
  const t = EN ? 'Hello, I am interested in chalet {code} in {village}' : settings.whatsapp_message || 'أهلًا، أنا مهتم بشاليه {code} في قرية {village}';
  return t.replace('{code}', chalet?.code || '').replace('{village}', village?.name || '');
}

// ---------- الهيدر والفوتر ----------
export async function mountChrome(active) {
  const s = await getSettings();
  const nav = [
    ['home', 'index.html', 'الرئيسية'],
    ['villages', 'index.html#villages', 'القرى'],
    ['chalets', 'index.html#results', 'الشاليهات'],
    ['contact', '#contact', 'تواصل معنا'],
  ];
  const links = nav.map(([k, href, t]) => `<a href="${href.startsWith('#') ? href : ROOT + href}" class="${k === active ? 'active' : ''}">${t}</a>`).join('');
  const header = document.getElementById('site-header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container">
      <a class="brand" href="${ROOT}index.html" aria-label="عقار محارب – الرئيسية">
        <img src="${ROOT}logo-icon.png" alt="">
        <span><span class="brand-name">عقار محارب</span><span class="brand-latin">AQAR MOHAREB</span></span>
      </a>
      <nav class="nav" aria-label="القائمة الرئيسية">${links}</nav>
      <div class="header-actions">
        ${s.phone ? `<a class="btn btn-outline-light btn-call" href="tel:${esc(s.phone)}">${icon('phone')}<span class="btn-text">اتصل بنا</span></a>` : ''}
        <a class="btn btn-gold" href="${waLink(s)}" target="_blank" rel="noopener">${icon('whatsapp')}<span class="btn-text">واتساب</span></a>
        <button class="menu-btn" type="button" aria-label="القائمة" aria-expanded="false">${icon('menu')}</button>
      </div>
    </div>
    <nav class="mobile-nav" aria-label="القائمة">${links}</nav>`;
  const btn = header.querySelector('.menu-btn');
  const mnav = header.querySelector('.mobile-nav');
  btn.addEventListener('click', () => {
    const open = mnav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open);
  });
  mnav.addEventListener('click', (e) => { if (e.target.tagName === 'A') mnav.classList.remove('open'); });

  const footer = document.getElementById('site-footer');
  footer.className = 'site-footer';
  footer.id = 'contact';
  footer.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div style="max-width:360px">
          <a class="brand" href="${ROOT}index.html"><img src="${ROOT}logo-icon.png" alt=""><span><span class="brand-name">عقار محارب</span><span class="brand-latin">AQAR MOHAREB</span></span></a>
          <p style="margin:16px 0 0">شاليهات للبيع والإيجار في قرى سياحية مختارة.</p>
        </div>
        <div><h4>روابط</h4><a href="${ROOT}index.html#villages">القرى</a><a href="${ROOT}index.html#results">الشاليهات</a></div>
        <div><h4>تواصل معنا</h4>
          ${s.phone ? `<a href="tel:${esc(s.phone)}">تليفون: <span dir="ltr" style="display:inline">${esc(s.phone)}</span></a>` : ''}
          ${s.whatsapp ? `<a href="${waLink(s)}" target="_blank" rel="noopener">واتساب: <span dir="ltr" style="display:inline">${esc(s.whatsapp)}</span></a>` : ''}
          ${s.address ? `<span>العنوان: ${esc(s.address)}</span>` : ''}
        </div>
      </div>
      <div class="footer-bottom">© ${new Date().getFullYear()} عقار محارب. جميع الحقوق محفوظة.</div>
    </div>`;

  if (!document.querySelector('.wa-float')) {
    const a = document.createElement('a');
    a.className = 'wa-float';
    a.href = waLink(s);
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', 'تواصل عبر واتساب');
    a.innerHTML = icon('whatsapp');
    document.body.appendChild(a);
  }

  return s;
}

// ---------- عرض بالسحب يمين وشمال (موبايل وتابلت) ----------
export function carousel(el) {
  if (!el) return;
  el.classList.add('carousel');
  let dots = el.nextElementSibling;
  if (!dots || !dots.classList.contains('dots')) {
    dots = document.createElement('div');
    dots.className = 'dots';
    el.after(dots);
  }
  const items = [...el.children].filter((c) => !c.classList.contains('empty') && !c.classList.contains('skeleton'));
  if (items.length < 2) { dots.innerHTML = ''; return; }
  dots.innerHTML = items.map((_, i) => `<button type="button" aria-label="عنصر ${i + 1}" ${i === 0 ? 'aria-current="true"' : ''}></button>`).join('')
    + `<span class="dots-count">${num(1)} / ${num(items.length)}</span>`;
  const btns = [...dots.querySelectorAll('button')];
  const count = dots.querySelector('.dots-count');
  btns.forEach((b, i) => b.addEventListener('click', () => items[i].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })));
  if (el._io) el._io.disconnect();
  el._io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = items.indexOf(e.target);
      btns.forEach((b, j) => b.toggleAttribute('aria-current', j === i));
      count.textContent = `${num(i + 1)} / ${num(items.length)}`;
    });
  }, { root: el, threshold: 0.6 });
  items.forEach((it) => el._io.observe(it));
}

// ---------- كارت الشاليه ----------
export function chaletCard(c, villageName) {
  const st = STATUS[c.status] || STATUS.available;
  const price = c.offer_type === 'rent'
    ? `<div class="price">${money(c.price_night)} <small>/ الليلة</small></div>`
    : `<div><div class="price">${money(c.price_total)}</div>${c.down_payment ? `<div class="price-note">مقدم ${money(c.down_payment)}${c.installment_period ? ` · تقسيط ${esc(c.installment_period)}` : ''}</div>` : ''}</div>`;
  return `
  <a class="card" href="${ROOT}chalet.html?id=${c.id}">
    <div class="card-media">
      ${c.cover_image ? `<img src="${esc(thumb(c.cover_image))}" alt="${esc(c.title)}" loading="lazy">` : ''}
      <div class="badges"><span class="badge ${st.cls}">${st.label}</span><span class="badge ${c.offer_type === 'rent' ? 'badge-gold' : 'badge-dark'}">${OFFER[c.offer_type]}</span></div>
      <span class="code-tag">${esc(c.code)}</span>
    </div>
    <div class="card-body">
      <h3>${esc(c.title)}</h3>
      ${villageName ? `<div class="card-sub">${icon('pin', 'icon')} ${esc(villageName)}</div>` : ''}
      <div class="specs">
        ${c.rooms != null ? `<span>${icon('bed')}${num(c.rooms)} غرف</span>` : ''}
        ${c.bathrooms != null ? `<span>${icon('bath')}${num(c.bathrooms)} حمام</span>` : ''}
        ${c.floor ? `<span>${icon('floor')}${esc(c.floor)}</span>` : ''}
        ${c.view ? `<span>${icon('eye')}${esc(c.view)}</span>` : ''}
      </div>
      <div class="card-foot">${price}<span class="more">التفاصيل ${icon('arrow')}</span></div>
    </div>
  </a>`;
}

export function showError(el, err) {
  console.error(err);
  el.innerHTML = `<div class="error-box">حصلت مشكلة في تحميل البيانات. جرّب تعمل تحديث للصفحة.</div>`;
}

export function lightbox() {
  let lb = document.querySelector('.lightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = '<button type="button" aria-label="إغلاق">×</button><img alt="">';
    lb.addEventListener('click', (e) => { if (e.target !== lb.querySelector('img')) lb.classList.remove('open'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') lb.classList.remove('open'); });
    document.body.appendChild(lb);
  }
  return (src) => { lb.querySelector('img').src = src; lb.classList.add('open'); };
}

// ---------- إحصائيات الزيارات (من غير أي خدمة برا) ----------
// زيارة صادقة بس: حد لمس الصفحة أو فضل فاتحها ١٠ ثواني، ومش محارب، ومش برنامج
(function trackView() {
  try {
    const p = location.pathname.split('/').pop() || 'index.html'; const q = new URLSearchParams(location.search);
    if (q.has('me')) localStorage.setItem('aqar-own', '1'); // جهاز محارب: ما يتحسبش
    if (/^(admin|owner|preview|b|r)(\.html)?$/.test(p) || window.self !== window.top || localStorage.getItem('aqar-own') === '1' || navigator.webdriver) return;
    const ua = navigator.userAgent; if (/bot|crawl|spider|externalhit|preview|headless|lighthouse|prerender|gptbot|slurp/i.test(ua)) return;
    const page = p.replace(/\.html$/, '') || 'index';
    let vid = localStorage.getItem('aqar-vid');
    if (!vid) { vid = (crypto.randomUUID ? crypto.randomUUID() : `v${String(Math.random()).slice(2)}00000000`).slice(0, 36); localStorage.setItem('aqar-vid', vid); }
    // المصدر بدليل: اللينك جاي منه فعلًا، أو الصفحة مفتوحة جوه التطبيق نفسه. غير كده «مش معروف»
    let r = document.referrer; const host = (u) => { try { return new URL(u).host; } catch { return ''; } };
    const kept = sessionStorage.getItem('aqar-ref'); if (kept !== null) { sessionStorage.removeItem('aqar-ref'); if (host(r) === location.host) r = kept; } // اللينك القصير بيسجل المصدر قبل ما يحوّل
    const h = host(r); const tag = (q.get('s') || q.get('utm_source') || '').toLowerCase();
    const src = /instagram/i.test(ua) || /(^|\.)instagram\.com$/.test(h) ? 'instagram'
      : /FBAN|FBAV|FB_IAB/.test(ua) || /(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(h) || q.has('fbclid') ? 'facebook'
        : /tiktok|musical_ly|bytedance/i.test(ua) || /(^|\.)tiktok\.com$/.test(h) || q.has('ttclid') ? 'tiktok'
          : /(^|\.)google\.[a-z.]+$/.test(h) || q.has('gclid') ? 'google'
            : /(^|\.)(whatsapp\.com|wa\.me)$/.test(h) || /^(wa|whatsapp)$/.test(tag) ? 'whatsapp'
              : h === location.host ? 'site' : h ? 'other' : 'direct';
    let done = false; let sec = 0; let tm = 0; const EV = ['pointerdown', 'touchmove', 'wheel', 'keydown'];
    const go = () => {
      if (done || document.hidden) return;
      const id = page === 'chalet' ? (/^[0-9a-f-]{36}$/i.test(q.get('id') || '') ? q.get('id') : window.__cid || null) : null;
      if (page === 'chalet' && !id) return; // لسه الشاليه ما ظهرش
      done = true; clearInterval(tm); EV.forEach((e) => removeEventListener(e, touch, true));
      sb.rpc('log_visit', { p_page: page, p_chalet: id, p_source: src, p_vid: vid }).then(() => {}, () => {});
    };
    const touch = (e) => { if (e.isTrusted) setTimeout(go, 800); };
    EV.forEach((e) => addEventListener(e, touch, { capture: true, passive: true }));
    tm = setInterval(() => { if (!document.hidden && ++sec >= 10) go(); }, 1000);
  } catch { /* */ }
})();
// نسخة قديمة كانت بتحفظ الملفات على الموبايل: نشيلها
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations?.().then((r) => r.forEach((x) => x.unregister())).catch(() => {});
