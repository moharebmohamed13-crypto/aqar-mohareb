// صورة تأكيد الحجز: بتترسم على جهاز العميل من بيانات حجزه، ومش بتترفع في أي مكان
// r: ref, name, chalet {code, title, title_en}, check_in, check_out, total (إيجار + هاوس), housekeeping, deposit, arboun
const N = (x) => Number(x) || 0;
const T = {
  ar: { dir: 'rtl', loc: 'ar-EG', serif: 'Amiri', brand: 'عقار مُحارب', where: 'لا هاسياندا، راس سدر', ref: 'رقم الحجز', ok: 'حجزك متأكد', by: (n) => `باسم ${n}`, code: 'كود', from: 'الوصول', to: 'المغادرة', t1: 'من ١ لـ ٢ الظهر', t2: 'من ١١ لـ ١٢ الظهر', tot: 'الإجمالي', hk: 'الإجمالي بالهاوس كيبنج', arb: 'العربون (وصل)', rest: 'المطلوب عند الوصول', full: 'المبلغ كله وصل', only: 'تأمين عند الوصول', back: 'بيرجعلك كامل عند الخروج', dep: (x) => `منهم ${x} تأمين بيرجعلك عند الخروج`, me: 'محارب محمد', cash: (x) => `${new Intl.NumberFormat('ar-EG').format(x)} ج.م` },
  en: { dir: 'ltr', loc: 'en-GB', serif: 'Cormorant Garamond', brand: 'Aqar Mohareb', where: 'La Hacienda, Ras Sudr', ref: 'Booking no.', ok: 'Your booking is confirmed', by: (n) => n, code: 'Code', from: 'Check-in', to: 'Check-out', t1: '1 to 2 PM', t2: '11 AM to 12 PM', tot: 'Total', hk: 'Total with housekeeping', arb: 'Down payment (received)', rest: 'Due on arrival', full: 'Paid in full', only: 'Deposit on arrival', back: 'Fully refunded at check-out', dep: (x) => `Includes ${x} deposit, refunded at check-out`, me: 'Mohareb Mohamed', cash: (x) => `EGP ${new Intl.NumberFormat('en-US').format(x)}` },
};
const SANS = '"IBM Plex Sans Arabic"';
const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });

export async function bookCard(r, lang, logo) {
  const X = T[lang === 'en' ? 'en' : 'ar']; const ar = X === T.ar;
  await Promise.all([`400 60px "${X.serif}"`, `400 30px ${SANS}`, `600 30px ${SANS}`].map((f) => document.fonts.load(f, ar ? 'حجزك ١٢ 12 LA' : 'Booking 12')));
  const lg = await load(logo);
  const dep = N(r.deposit); const all = N(r.total); const arb = Math.min(N(r.arboun), all); const left = all - arb; const rest = left + dep;
  const W = 1080; const P = 64; const c = document.createElement('canvas'); c.width = W; c.height = 1700; const g = c.getContext('2d');
  const S = ar ? W - P : P; const E = ar ? P : W - P; // بداية السطر ونهايته حسب اللغة
  const st = ar ? 'right' : 'left'; const en = ar ? 'left' : 'right';
  const tx = (s, x, y, size, { w = 400, col = '#30312D', al = st, serif = false, dir = X.dir, max = W - 2 * P } = {}) => { g.direction = dir; g.textAlign = al; g.fillStyle = col; let z = size; const f = () => { g.font = `${w} ${z}px ${serif ? `"${X.serif}"` : SANS}`; }; f(); while (g.measureText(s).width > max && z > 24) { z -= 2; f(); } g.fillText(s, x, y); };
  const line = (y) => { g.fillStyle = '#DDD6C6'; g.fillRect(P, y, W - 2 * P, 2); };
  g.fillStyle = '#F8F6F0'; g.fillRect(0, 0, W, c.height); g.fillStyle = '#3F4937'; g.fillRect(0, 0, W, 236);
  const lh = 116; const lw = lh * lg.width / lg.height; g.drawImage(lg, ar ? S - lw : S, 60, lw, lh);
  const bx = ar ? S - lw - 28 : S + lw + 28;
  tx(X.brand, bx, 116, ar ? 58 : 54, { serif: true, col: '#F8F6F0', max: 520 }); tx(X.where, bx, 172, 33, { col: '#DDE0D5', max: 520 });
  if (r.ref) { tx(X.ref, E, 112, 32, { al: en, col: '#DDE0D5' }); tx(String(r.ref), E, 170, 50, { al: en, w: 600, col: '#F8F6F0', dir: 'ltr' }); }
  const mute = '#6B7061'; const ch = r.chalet || {}; const t0 = String((ar ? ch.title : ch.title_en) || '').trim(); const title = t0 && t0 !== ch.code ? t0 : '';
  let y = 350; tx(X.ok, S, y, ar ? 82 : 76, { serif: true, col: '#535F49' });
  if (r.name) { y += 70; tx(X.by(r.name), S, y, 38, { col: mute }); }
  y += 44; line(y); y += 68;
  if (title) { tx(title, S, y, 42, { w: 600 }); y += 58; tx(`${X.code} \u2066${ch.code}\u2069`, S, y, 36, { col: mute }); } else tx(`${X.code} \u2066${ch.code}\u2069`, S, y, 42, { w: 600 });
  y += 44; line(y); const top = y; const mid = W / 2; const S2 = ar ? mid - 40 : mid + 40;
  const day = (s) => { const d = new Date(`${s}T12:00:00`); const f = (o) => new Intl.DateTimeFormat(X.loc, o).format(d); return `${f({ weekday: 'long' })} ${f({ day: 'numeric' })} ${f({ month: 'long' })}`; };
  [[S, X.from, r.check_in, X.t1], [S2, X.to, r.check_out, X.t2]].forEach(([x, a, d, h]) => { tx(a, x, top + 62, 34, { col: mute, max: 430 }); tx(day(d), x, top + 122, 42, { w: 600, max: 430 }); tx(h, x, top + 180, 34, { col: mute, max: 430 }); });
  y = top + 216; g.fillStyle = '#DDD6C6'; g.fillRect(mid - 1, top, 2, y - top); line(y);
  const row = (a, b) => { y += 66; tx(a, S, y, 38, { max: 560 }); tx(b, E, y, 38, { al: en, w: 600 }); };
  y += 10; row(N(r.housekeeping) ? X.hk : X.tot, X.cash(all)); if (arb && left) row(X.arb, X.cash(arb)); else if (arb) { y += 66; tx(X.full, S, y, 38); }
  y += 34; g.fillStyle = '#E8DDCC'; g.fillRect(P, y, W - 2 * P, 116); const pad = ar ? -34 : 34;
  tx(!rest ? X.full : left ? X.rest : X.only, S + pad, y + 73, 44, { w: 600, max: 560 }); if (rest) tx(X.cash(rest), E - pad, y + 73, 46, { al: en, w: 600 }); y += 116;
  if (dep) { y += 58; tx(left ? X.dep(X.cash(dep)) : X.back, S, y, 34, { col: mute }); }
  y += 48; line(y); y += 72; tx(X.me, S, y, 38); tx('01090400081', E, y, 38, { al: en, w: 600, dir: 'ltr' }); y += 56;
  const o = document.createElement('canvas'); o.width = W; o.height = y; o.getContext('2d').drawImage(c, 0, 0);
  return new Promise((ok) => o.toBlob(ok, 'image/png'));
}
