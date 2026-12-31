import { SUPABASE_URL } from './config.js?v=19';
// خانتين العمولة: مبلغ (في الليلة أو الإيجارة كلها) أو نسبة من الإيجار بس، من غير الهاوس ولا التأمين
const digits = (s) => String(s || '').replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/٫/g, '.').replace(/[,،٬\s%٪]/g, '');
const f0 = (n) => `${Math.round(n).toLocaleString('ar-EG')} ج`;
const css = `.cmx-2{display:grid;grid-template-columns:3fr 2fr;gap:10px}.cmx label{display:block;min-width:0;font-size:14px;color:#6E6458}.cmx .cmx-2 input{display:block;width:100%!important;height:54px!important;margin:6px 0 0!important;padding:0 14px!important;border:1px solid #CFC7B6;border-radius:12px!important;background:#fff;color:#30312D;font:inherit;font-size:19px!important;font-weight:600;box-sizing:border-box}.cmx .cmx-2 input::placeholder{color:#A69E90;font-weight:400;font-size:15px}.cmx-s{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.cmx-s button{min-height:44px;padding:0 6px;border:1px solid #DDD2BF;border-radius:12px!important;background:#fff;color:#3F4937;font:inherit;font-size:14px;font-weight:600}.cmx-s [aria-pressed=true]{background:#3F4937;border-color:#3F4937;color:#fff}.cmx-w{margin-top:12px}.cmx-w>span{font-size:14px;color:#6E6458}.cmx-w .cmx-s{margin-top:6px}.cmx-r{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:12px;padding:11px 14px;border-radius:12px!important;background:#EDF1E6;color:#3F4937;font-size:14px}.cmx-r b{font-size:20px!important;font-weight:600}.cmx-h{margin:8px 0 0!important;font-size:13px!important;line-height:1.6;color:#6E6458!important}`;
export function commBox(host, { rent, nights, cur = null, onchange = () => {} }) {
  if (!document.getElementById('cmx-css')) { const s = document.createElement('style'); s.id = 'cmx-css'; s.textContent = css; document.head.append(s); }
  host.classList.add('cmx'); let per = false;
  host.innerHTML = `<div class="cmx-2"><label>المبلغ بالجنيه<input data-m inputmode="numeric" autocomplete="off" value="${cur == null ? '' : Number(cur)}" placeholder="مثال: 500"></label><label>أو نسبة ٪<input data-p inputmode="decimal" autocomplete="off" placeholder="مثال: 10"></label></div>
    <div class="cmx-s" role="group" aria-label="المبلغ ده"><button type="button" data-per="0" aria-pressed="true">في الإيجارة كلها</button><button type="button" data-per="1" aria-pressed="false">في الليلة</button></div>
    <div class="cmx-r" aria-live="polite"><span></span><b></b></div><p class="cmx-h"></p>`;
  const m = host.querySelector('[data-m]'); const p = host.querySelector('[data-p]'); const [rl, rv] = host.querySelector('.cmx-r').children; const h = host.querySelector('.cmx-h'); const seg = host.querySelector('.cmx-s');
  const read = () => { const R = Number(rent()) || 0; const N = Number(nights()) || 0; const a = digits(m.value); const b = digits(p.value);
    if (b !== '') { if (!/^\d+(\.\d+)?$/.test(b) || Number(b) > 100) return { err: 'النسبة لازم تكون من 0 لـ 100' }; return { v: Math.round((R * Number(b)) / 100), t: `${Number(b).toLocaleString('ar-EG')}٪ من ${f0(R)}` }; }
    if (a === '') return { empty: true, err: 'اكتب المبلغ أو النسبة. لو مفيش عمولة، اكتب 0' };
    if (!/^\d+$/.test(a)) return { err: 'اكتب المبلغ أرقام بس' };
    const v = per ? Number(a) * N : Number(a); return v > R ? { err: `العمولة أكبر من الإيجار (${f0(R)})` } : { v, t: per ? `${f0(Number(a))} × ${N.toLocaleString('ar-EG')} ${N === 1 ? 'ليلة' : 'ليالي'}` : 'في الإيجارة كلها' }; };
  const refresh = () => { const r = read(); seg.style.display = digits(p.value) !== '' ? 'none' : ''; rl.textContent = r.err ? (r.empty ? 'عمولتك' : r.err) : r.t; rv.textContent = r.err ? '—' : f0(r.v); h.textContent = `النسبة من الإيجار بس (${f0(Number(rent()) || 0)})، من غير الهاوس والتأمين.`; onchange(r); };
  m.oninput = () => { p.value = ''; refresh(); }; p.oninput = () => { m.value = ''; refresh(); };
  seg.onclick = (e) => { const b = e.target.closest('[data-per]'); if (!b) return; per = b.dataset.per === '1'; [...seg.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); refresh(); };
  let touched = false; host.addEventListener('input', () => { touched = true; });
  // اقتراح جاهز (فرق السعرين). ما بيلمسش رقم محارب كتبه
  const suggest = (v) => { if (touched || cur != null || !(v > 0) || v > (Number(rent()) || 0)) return; m.value = v; refresh(); h.textContent = `ده فرق سعرك عن سعر المالك. غيّره لو عايز. ${h.textContent}`; m.select(); };
  refresh(); return { read, refresh, suggest, focus: () => { m.focus(); m.select(); } };
}

// العمولة المقترحة = الإيجار ناقص سعر المالك لنفس الليالي. من غير اقتراح لو المالك ما كتبش سعره، أو الأيام فيها موسم أو عرض بسعر مختلف
export async function commHint(sb, { chalet, from, to, rent }) {
  try {
    if (!chalet) return 0; const [{ data: p }, { data: o }] = await Promise.all([sb.from('chalet_private').select('owner_night, owner_weekend').eq('chalet_id', chalet).maybeSingle(),
      sb.from('price_offers').select('id').eq('chalet_id', chalet).eq('status', 'approved').lt('start_day', to).gte('end_day', from).limit(1)]);
    if (!p || (o || []).length) return 0; let sum = 0;
    for (let d = new Date(`${from}T12:00:00Z`); d.toISOString().slice(0, 10) < to; d.setUTCDate(d.getUTCDate() + 1)) { const x = [4, 5].includes(d.getUTCDay()) ? p.owner_weekend : p.owner_night; if (!(Number(x) > 0)) return 0; sum += Number(x); }
    return Math.max(Math.round(Number(rent) - sum), 0);
  } catch { return 0; }
}
// رسالة تأكيد لصاحب الشاليه أو البروكر. الأسعار كلها بعد خصم العمولة ومن غير ما تتذكر، والتأمين مش مكتوب لأنه بيفضل مع محارب
// المالك يعرف شاليهه برقمه في القرية، مش بكود الويب سايت
export const unitOf = (code, unit) => (String(unit || '').trim() ? `شاليه رقم ${String(unit).trim()}` : `شاليه ${code}`);
// بطاقة جهة اتصال المستأجر: «اسمه مستأجر شاليه رقم كذا» برقمه، والموبايل بيفتحها جاهزة للحفظ
export const contactUrl = (key) => `${SUPABASE_URL}/functions/v1/contact?k=${key}`;
const DAY = (s) => new Date(`${s}T12:00:00`).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
// سعر الليلة بعد خصم العمولة، لتأكيد الحجز ولحساب المالك مع بعض
function nightRates({ n, R, C, wk = 0, wkP = 0, we = 0, weP = 0 }) {
  const net = Math.max(R - C, 0);
  [wk, wkP, we, weP] = [wk, wkP, we, weP].map((x) => Number(x) || 0); const known = wk + we === n && wk * wkP + we * weP === R;
  const flat = (C / n) % 50 === 0; const cut = (p) => (flat ? p - C / n : R ? p * (1 - C / R) : p); // مبلغ ثابت في الليلة، وإلا بنفس النسبة من كل ليلة
  return !known ? [['سعر الليلة', net / n]] : !we || !wk || wkP === weP ? [['سعر الليلة', cut(wk ? wkP : weP)]] : [['سعر الليلة العادية', cut(wkP)], ['سعر ليلة الويك إند', cut(weP)]];
}
export function ownerText({ code, check_in, check_out, guests, rent, commission, housekeeping, wk = 0, wkP = 0, we = 0, weP = 0, ids = '', unit = '', given = 0 }) {
  const n = Math.round((new Date(check_out) - new Date(check_in)) / 864e5) || 1; const R = Number(rent) || 0; const C = Number(commission) || 0; const hk = Number(housekeeping) || 0; const net = Math.max(R - C, 0);
  const night = nightRates({ n, R, C, wk, wkP, we, weP });
  return [`تم تأكيد حجز ${unitOf(code, unit)}`, `الوصول: ${DAY(check_in)}`, `المغادرة: ${DAY(check_out)}`, `عدد الليالي: ${n.toLocaleString('ar-EG')}`, ...(guests ? [`عدد الأفراد: ${Number(guests).toLocaleString('ar-EG')}`] : []),
    ...night.map(([l, v]) => `${l}: ${f0(v)}`), ...(hk ? [`الهاوس كيبنج: ${f0(hk)}`] : []), `الإجمالي: ${f0(net + hk)}`, ...(Number(given) > 0 ? [`وصل لحضرتك: ${f0(given)}`, `الباقي لحضرتك: ${f0(Math.max(net + hk - given, 0))}`] : []), ...(ids ? ['', 'صور البطايق:', `https://aqarmohareb.com/ids?v=${ids}`] : [])].join('\n');
}
export const NO_IDS = 'صور البطايق لسه ما اترفعتش، فمش مكتوبة في الرسالة. الأسعار بعد خصم عمولتك. تقدر تعدّل قبل ما تبعت.';
// ملخص فترة (شهر أو موسم) لصاحب الشاليه: كل حجز وصافي حسابه. لو في حجز من غير عمولة، الملخص بيطلع من غير فلوس بدل ما يكشف سعر العميل
const D2 = (s) => new Date(`${s}T12:00:00`).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
const NW = (n) => (n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${n.toLocaleString('ar-EG')} ${n <= 10 ? 'ليالي' : 'ليلة'}`);
export function summaryText({ code, unit = '', period, list }) {
  const L = [...list].sort((a, b) => a.check_in.localeCompare(b.check_in)); const ok = L.every((b) => b.commission_set); const net = (b) => Math.max(Number(b.rent_total) - Number(b.my_commission), 0);
  const nights = L.reduce((s, b) => s + Number(b.nights), 0); const rent = L.reduce((s, b) => s + net(b), 0); const hk = L.reduce((s, b) => s + (Number(b.housekeeping) || 0), 0);
  return [`ملخص حجوزات ${unitOf(code, unit)}`, `الفترة: ${period}`, '', ...L.flatMap((b, i) => [`${(i + 1).toLocaleString('ar-EG')}- من ${D2(b.check_in)} لـ ${D2(b.check_out)}`, `${NW(Number(b.nights))}${ok ? `: ${f0(net(b))}` : ''}`]), '',
    `عدد الحجوزات: ${L.length.toLocaleString('ar-EG')}`, `عدد الليالي: ${nights.toLocaleString('ar-EG')}`, ...(ok ? [`الإيجار: ${f0(rent)}`, ...(hk ? [`الهاوس كيبنج: ${f0(hk)}`] : []), `الإجمالي: ${f0(rent + hk)}`] : [])].join('\n');
}
// حساب المالك: اللي فاضل له، من غير سعر العميل ولا العمولة
export function accountText(list) {
  list = list.map((b) => ({ ...b, n: Math.round((new Date(b.check_out) - new Date(b.check_in)) / 864e5) || 1 }));
  const rows = list.map((b) => [unitOf(b.code, b.unit), `من: ${D2(b.check_in)}`, `إلى: ${D2(b.check_out)}`, ...nightRates({ ...b, C: b.R - b.rent }).map(([l, v]) => `${l}: ${f0(v)}`), `الإيجار: ${f0(b.rent)}`, ...(b.hk ? [`الهاوس كيبنج: ${f0(b.hk)}`] : []), ...(b.given ? [`وصلك: ${f0(b.given)}`] : []), `الباقي: ${f0(b.left)}`].join('\n'));
  return ['حسابك', ...rows, ...(list.length > 1 ? [`إجمالي الباقي: ${f0(list.reduce((s, b) => s + b.left, 0))}`] : [])].join('\n\n');
}
// بعد ما محارب يسجل دفعة للمالك: وصله كام والباقي كام. left فاضي (العمولة لسه ما اتحددتش) = الباقي ما بيتكتبش
export function paidText({ amount, dep, list, total }) {
  const one = list.length === 1; const L = (b) => [unitOf(b.code, b.unit), `من: ${D2(b.check_in)}`, `إلى: ${D2(b.check_out)}`, ...(one ? [] : [`وصلك: ${f0(b.now)}`]), ...(b.given > b.now ? [`إجمالي اللي وصلك: ${f0(b.given)}`] : []), ...(b.left == null ? [] : b.left ? [`الباقي: ${f0(b.left)}`] : ['الحساب خالص'])].join('\n');
  return [`${dep ? 'وصلك العربون' : 'وصلك'}: ${f0(amount)}`, ...list.map(L), ...(total != null && (!one || total !== list[0].left) ? [total ? `إجمالي الباقي: ${f0(total)}` : 'كل الحساب خالص'] : [])].join('\n\n');
}
const css2 = `.omx{width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 48px);padding:20px;border:0;border-radius:16px!important;background:#fff;color:#30312D;box-sizing:border-box;overflow:auto}.omx::backdrop{background:rgba(30,32,26,.5)}.omx h2{margin:0!important;font-size:20px!important;font-weight:600;color:#3F4937}.omx p{margin:4px 0 12px!important;font-size:14px;line-height:1.7;color:#6E6458}.omx textarea{display:block;width:100%;height:min(290px,46vh);padding:12px 14px;border:1px solid #CFC7B6;border-radius:12px!important;background:#FBFAF6;color:#30312D;font:inherit;font-size:16px;line-height:1.75;box-sizing:border-box;resize:none}.omx div{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.omx a,.omx button{display:grid;place-items:center;min-height:48px;padding:0 8px;border:1px solid #CFC7B6;border-radius:12px!important;background:#fff;color:#3F4937;font:inherit;font-size:15px;font-weight:600;text-decoration:none;text-align:center;box-sizing:border-box;cursor:pointer}.omx .m{background:#535F49;border-color:#535F49;color:#fff}.omx .c{grid-column:1/-1}`;
export function ownerMsgBox(text, phone = '', head = 'رسالة صاحب الشاليه', note = 'الأسعار بعد خصم عمولتك، والعمولة والتأمين مش مكتوبين. تقدر تعدّل قبل ما تبعت.', sent = () => {}) {
  if (!document.getElementById('omx-css')) { const s = document.createElement('style'); s.id = 'omx-css'; s.textContent = css2; document.head.append(s); }
  let n = String(phone || '').replace(/\D/g, '').replace(/^00/, ''); if (n.startsWith('0')) n = `2${n}`; const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const d = document.createElement('dialog'); d.className = 'omx';
  d.innerHTML = `<h2>${head}</h2><p>${note}</p><textarea aria-label="نص الرسالة"></textarea><div><button type="button" class="${n ? '' : 'm'}" data-c>انسخ الرسالة</button><a data-w class="${n ? 'm' : ''}" ${ios ? '' : 'target="_blank" rel="noopener"'}>${n ? 'ابعتها له واتساب' : 'افتح واتساب'}</a><button type="button" class="c" data-x>إغلاق</button></div>`;
  const t = d.querySelector('textarea'); t.value = text; const w = d.querySelector('[data-w]'); const c = d.querySelector('[data-c]');
  const link = () => { const x = encodeURIComponent(t.value); w.href = ios ? `whatsapp-smb://send?${n ? `phone=${n}&` : ''}text=${x}` : `https://wa.me/${n}?text=${x}`; }; t.oninput = link; link();
  let told = false; const tell = () => { if (!told) { told = true; sent(); } }; w.onclick = tell; // اتنسخت أو اتبعتت
  c.onclick = async () => { tell(); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } c.textContent = 'اتنسخت'; setTimeout(() => { c.textContent = 'انسخ الرسالة'; }, 1800); };
  d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }; d.onclose = () => d.remove(); document.body.append(d); d.showModal();
}

// ============ اسأل المالك: الشاليه فاضي في الأيام دي؟ من غير اسم العميل ولا رقمه ولا السعر ============
export const plainPhone = (s) => digits(s).replace(/[^\d+]/g, '');
// brief: صاحبه، فالرسالة تفاصيل على طول من غير تحية ولا مقدمة
export function askOwnerText({ code, unit = '', check_in, check_out, name = '', brief = false }) {
  const n = Math.round((new Date(check_out) - new Date(check_in)) / 864e5) || 1;
  if (brief) return [String(unit || '').trim() ? unitOf(code, unit) : code, `الوصول: ${DAY(check_in)}`, `المغادرة: ${DAY(check_out)}`, `الليالي: ${n.toLocaleString('ar-EG')}`, 'فاضي؟'].join('\n');
  const w = String(name || '').trim();
  const hi = !w ? 'أهلًا بحضرتك' : /^(أ\/|ا\/|د\/|م\/|أستاذ|استاذ|mr\b|ms\b|mrs\b|ميس|مدام|مستر|دكتور|باشمهندس|حاج)/i.test(w) ? `أهلًا ${w}` : `أهلًا أ/ ${w}`;
  return [hi, '', `${unitOf(code, unit)} فاضي في الأيام دي؟`, '', `الوصول: ${DAY(check_in)}`, `المغادرة: ${DAY(check_out)}`, `الليالي: ${n.toLocaleString('ar-EG')}`].join('\n');
}
export const askedAt = (t) => { const d = new Date(t); const day = (x) => x.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  return `سألت المالك ${day(d) === day(new Date()) ? 'الساعة' : `يوم ${d.toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long' })} الساعة`} ${d.toLocaleTimeString('ar-EG', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' })}`; };
// بيانات المالك: الاسم ورقم الواتساب ورقم الشاليه في القرية. بتتسجل مرة واحدة وتفضل في بيانات الشاليه
// onok بيشتغل جوه الدوسة نفسها عشان الموبايل يسمح بفتح واتساب
export function ownerForm({ code, owner = {}, btn = 'احفظ', save, onok = () => {} }) {
  return new Promise((res) => {
    if (!document.getElementById('omx-css')) { const s = document.createElement('style'); s.id = 'omx-css'; s.textContent = css2; document.head.append(s); }
    if (!document.getElementById('aox-css')) { const s = document.createElement('style'); s.id = 'aox-css'; s.textContent = '.aox label{display:block;margin-top:10px;font-size:14px;color:#6E6458}.aox input{display:block;width:100%!important;height:52px!important;margin:6px 0 0!important;padding:0 14px!important;border:1px solid #CFC7B6;border-radius:12px!important;background:#fff;color:#30312D;font:inherit;font-size:18px!important;box-sizing:border-box}.aox .er{margin:10px 0 0!important;color:#9B3B2E}'; document.head.append(s); }
    const d = document.createElement('dialog'); d.className = 'omx aox'; let out = null;
    d.innerHTML = '<form method="dialog" novalidate><h2>بيانات المالك</h2><p></p><label>اسم المالك<input name="n" maxlength="80"></label><label>رقم واتساب المالك<input name="p" type="tel" inputmode="tel" dir="ltr" maxlength="20" placeholder="01xxxxxxxxx"></label><label>رقم الشاليه في القرية<input name="u" maxlength="40"></label><p class="er" role="alert" hidden></p><div><button class="m"></button><button type="button" data-x>رجوع</button></div></form>';
    d.querySelector('p').textContent = owner.phone ? `اكتب رقم شاليه ${code} في القرية، عشان الرسالة توصل للمالك برقم شاليهه. مرة واحدة بس.` : `شاليه ${code} لسه من غير رقم مالك. سجّله مرة واحدة ومش هيتطلب تاني.`; const f = d.querySelector('form'); f.querySelector('.m').textContent = btn; f.n.value = owner.name || ''; f.u.value = owner.unit || ''; f.p.value = owner.phone || '';
    f.onsubmit = (e) => { e.preventDefault(); const ph = plainPhone(f.p.value); const er = d.querySelector('.er');
      if (!/^\+?\d{8,15}$/.test(ph)) { er.textContent = 'اكتب رقم موبايل صحيح'; er.hidden = false; f.p.focus(); return; }
      const o = { name: f.n.value.trim(), phone: ph, unit: f.u.value.trim() }; out = Promise.resolve(save(o)).then(() => o); onok(o); d.close(); };
    d.querySelector('[data-x]').onclick = () => d.close(); d.onclose = () => { d.remove(); res(out); }; document.body.append(d); d.showModal(); (owner.phone ? f.u : f.n.value ? f.p : f.n).focus();
  });
}
// بيفتح شات المالك على طول. لو رقمه مش متسجل بيسجله الأول. بيرجّع true لو اتفتح واتساب
export async function askOwner({ code, check_in, check_out, owner = {}, save, sent }) {
  const open = (o) => { let n = plainPhone(o.phone).replace(/\D/g, '').replace(/^00/, ''); if (n.startsWith('0')) n = `2${n}`; const x = encodeURIComponent(askOwnerText({ code, unit: o.unit, check_in, check_out, name: o.name, brief: owner.brief }));
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) location.href = `whatsapp-smb://send?phone=${n}&text=${x}`; else window.open(`https://wa.me/${n}?text=${x}`, '_blank', 'noopener'); };
  let p; const go = (o) => { p = sent(); open(o); };
  if (owner.phone && (owner.brief || String(owner.unit || '').trim())) go(owner); else if (!(await ownerForm({ code, owner, btn: 'احفظ واسأله', save, onok: go }))) return false;
  await p; return true;
}
// خانة «المبلغ اللي وصل»: الفرق بيترحل على الباقي عند الوصول قدام عينه
// given: اللي اتبعت للمالك من الحجز ده لحد دلوقتي. «عند المالك» = العربون كله عنده
export function arbBox(host, { full, total, deposit, given = 0 }) {
  if (!document.getElementById('cmx-css')) { const s = document.createElement('style'); s.id = 'cmx-css'; s.textContent = css; document.head.append(s); }
  host.classList.add('cmx'); host.innerHTML = `<div class="cmx-2" style="grid-template-columns:1fr"><label>المبلغ اللي وصل<input data-arb inputmode="numeric" autocomplete="off" value="${Number(full) || ''}"></label></div><div class="cmx-w"><span id="arb-w">العربون مع مين؟</span><div class="cmx-s" role="group" aria-labelledby="arb-w"><button type="button" data-w="0">معايا</button><button type="button" data-w="1">عند المالك</button></div></div><div class="cmx-r" aria-live="polite"><span></span><b></b></div>`;
  const g0 = Number(given) || 0; const f1 = Number(full) || 0; let w = !g0 ? 0 : g0 >= f1 ? 1 : null; // null: جزء بس عند المالك، ما بيتغيرش غير لو اختار
  const ws = [...host.querySelectorAll('[data-w]')]; const mark = () => ws.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.w) === w))); ws.forEach((b) => { b.onclick = () => { w = Number(b.dataset.w); mark(); }; }); mark();
  const i = host.querySelector('input'); const [l, v] = host.querySelector('.cmx-r').children;
  const read = () => { const a = digits(i.value); if (!/^\d+$/.test(a) || Number(a) < 1) return { err: 'اكتب المبلغ اللي وصل' }; if (total > 0 && Number(a) > total) return { err: `أكبر من إجمالي الإيجار (${f0(total)})` }; return { v: Number(a), given: w === null ? Math.min(g0, Number(a)) : w ? (g0 > f1 ? Math.max(g0, Number(a)) : Number(a)) : 0 }; };
  const show = () => { const r = read(); l.textContent = r.err || 'الباقي عند الوصول'; v.textContent = r.err ? '—' : f0(Math.max(total - r.v, 0)); };
  i.addEventListener('input', show); show(); return { read, focus: () => { i.focus(); i.select(); } };
}
// سعر الليلة المتفق عليه في الحجز ده بس. سعر المالك لمحارب لوحده، ومنه بيبان هيفضله كام
export function priceBox(host, { night, owner, nights, hk, deposit, site }) {
  if (!document.getElementById('cmx-css')) { const s = document.createElement('style'); s.id = 'cmx-css'; s.textContent = css; document.head.append(s); }
  host.classList.add('cmx'); host.innerHTML = `<div class="cmx-2"><label>سعر الليلة للعميل<input data-pn inputmode="numeric" autocomplete="off" value="${Number(night) || ''}" placeholder="${f0(Math.round(site / nights))}"></label><label>سعر المالك لليلة<input data-po inputmode="numeric" autocomplete="off" value="${Number(owner) || ''}" placeholder="اختياري"></label></div>${['إيجار الليالي', 'الإجمالي بالهاوس والتأمين', 'العربون', 'هيفضلك'].map((x) => `<div class="cmx-r"><span>${x}</span><b></b></div>`).join('')}`;
  const [pn, po] = host.querySelectorAll('input'); const v = [...host.querySelectorAll('.cmx-r b')]; const val = (i) => { const x = digits(i.value); return x === '' ? null : /^\d+$/.test(x) ? Number(x) : NaN; };
  const read = () => { const a = val(pn); const b = val(po); if (Number.isNaN(a) || a === 0 || a > 1e6) return { err: 'اكتب سعر الليلة صح' }; if (Number.isNaN(b) || b > 1e6) return { err: 'اكتب سعر المالك صح' };
    const rent = a == null ? site : a * nights; return { night: a, owner: b || null, rent, mine: b ? rent - b * nights : null }; };
  const show = () => { const r = read(); const x = r.err ? ['—', '—', '—', '—'] : [f0(r.rent), f0(r.rent + hk + deposit), r.night == null ? 'زي الويب سايت' : f0(r.night), r.mine == null ? '—' : r.mine < 0 ? `أقل من المالك بـ ${f0(-r.mine)}` : f0(r.mine)]; v.forEach((b, i) => { b.textContent = x[i]; }); };
  [pn, po].forEach((i) => i.addEventListener('input', show)); show(); return { read, focus: () => { pn.focus(); pn.select(); } };
}

// سطر البطايق في بيانات التحويل بيتبدل بلينك الرفع (k = مفتاح العميل)
export const idsLine = (tpl, k, en) => { const x = String(tpl || ''); if (!k) return x; const u = `https://aqarmohareb.com/ids?k=${k}`;
  const a = x.replace(/^(.*)ابعتلي صور البطايق(.*)$/m, (_, p, z) => `${p}ارفع صور البطايق${z} من هنا:\n${u}`).replace(/^(.*)Send me photos of your ID(.*)$/mi, (_, p, z) => `${p}Upload photos of your ID${z} here:\n${u}`);
  return a !== x ? a : `${x}\n\n${en ? 'Upload your ID photos here:' : 'ارفع صور البطايق من هنا:'}\n${u}`; };
