import { sb, img, esc, num, money, icon, ROOT, STATUS, OFFER, TEXT_DEFAULTS, SHOW_DEFAULTS, RULE_DEFAULTS, UNIT_DEFAULTS, DAY_NAMES, thumb } from './lib.js?v=40';
import { idsLine, NO_IDS, commBox, commHint, ownerText, ownerMsgBox, summaryText, askOwner, askedAt, plainPhone, ownerForm, unitOf, contactUrl, accountText, paidText } from './comm.js?v=23';
import { mediaManager, dropVideos } from './media.js?v=2';
import { clientMsgs, msgGaps, gapBox, langPick } from './msg.js?v=6';

const app = document.getElementById('app');
let session = null;
let isAdmin = false;

// ============ أدوات ============
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const nOrNull = (v) => (v === '' || v == null ? null : Number(v));
const sOrNull = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());

function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), err ? 5000 : 2600);
}
// النوافذ والرجوع بالسحب: السحب يقفل النافذة بس وتفضل في صفحتك، ومفيش نافذة تفضل مفتوحة فوق صفحة تانية
const closeAll = () => { const l = $$('dialog[open]'); l.forEach((d) => { d.dispatchEvent(new Event('cancel')); if (d.open) d.close(); }); return l.length; };
const showD = HTMLDialogElement.prototype.showModal; let inDlg = !!history.state?.dlg;
HTMLDialogElement.prototype.showModal = function open() { if (!history.state?.dlg) history.pushState({ dlg: 1 }, ''); inDlg = true; showD.call(this); };
window.addEventListener('popstate', () => { const was = inDlg; const url = location.href; inDlg = !!history.state?.dlg; let n = closeAll(); if (n && onBack) { history.pushState({ dlg: 1 }, ''); inDlg = true; } else if (!n && onBack && was) { onBack(); n = 1; } if (was && !inDlg && !n && url === popUrl) history.back(); popUrl = location.href; });
let popUrl = location.href; let onBack = null; // شاشة كاملة مفتوحة: الرجوع يقفلها
window.addEventListener('hashchange', () => { closeAll(); popUrl = location.href; inDlg = !!history.state?.dlg; });
function confirmBox(title, text, yes = 'حذف') {
  const d = $('#confirm');
  $('#confirm-title').textContent = title;
  $('#confirm-text').textContent = text;
  $('#confirm-yes').textContent = yes;
  d.showModal();
  return new Promise((res) => {
    const done = (v) => { d.close(); $('#confirm-yes').onclick = null; $('#confirm-no').onclick = null; res(v); };
    $('#confirm-yes').onclick = () => done(true);
    $('#confirm-no').onclick = () => done(false);
    d.oncancel = () => done(false);
  });
}
function fail(e, msg = 'حصلت مشكلة، جرّب تاني') {
  console.error(e);
  let m = msg;
  if (e?.message?.includes('LOCKED')) m = 'الحساب مقفول، وما اتغيرش حاجة';
  else if (e?.message?.includes('HAS_MONEY')) m = 'الحجز ده فيه فلوس. الغيه، واقفل فلوسه من «حساب الملاك» الأول';
  else if (e?.code === '23505') m = 'فيه عنصر تاني بنفس الكود أو الاسم';
  else if (e?.message?.includes('row-level security')) m = 'مش مسموح — الحساب ده مش أدمن';
  toast(m, true);
}

// ضغط الصورة قبل الرفع: نسخة كبيرة (1600 بكسل) ونسخة للكروت (900 بكسل، اسمها -m)
async function compress(file, max = 1600, q = 0.8) {
  if (file.type && !/^image\//.test(file.type)) throw new Error('نوع الصورة لازم JPG أو PNG أو WebP');
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const out = await new Promise((r) => c.toBlob(r, 'image/webp', q));
  // سفاري ما بيعملش webp وبيرجّع PNG تقيلة، فبنعملها JPG
  return out && out.type === 'image/webp' ? out : new Promise((r) => c.toBlob(r, 'image/jpeg', q));
}
async function upload(file, folder) {
  const [big, med] = await Promise.all([compress(file), compress(file, 900, 0.78)]);
  const base = `${folder}/v2/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const opt = { contentType: big.type || 'image/webp', cacheControl: '31536000' };
  const [r1, r2] = await Promise.all([sb.storage.from('images').upload(`${base}.webp`, big, opt), sb.storage.from('images').upload(`${base}-m.webp`, med, opt)]);
  if (r1.error) throw r1.error;
  if (r2.error) throw r2.error;
  return sb.storage.from('images').getPublicUrl(`${base}.webp`).data.publicUrl;
}
// تخفيف الصور القديمة: كل صورة مش مخففة تترفع تاني بالحجم الجديد، والقديمة تفضل زي ما هي
async function lightenAll(btn) {
  const [{ data: cs }, { data: vs }] = await Promise.all([sb.from('chalets').select('id, cover_image, gallery'), sb.from('villages').select('id, cover_image, gallery')]);
  const rows = [...(cs || []).map((r) => ['chalets', r]), ...(vs || []).map((r) => ['villages', r])];
  const every = [...new Set(rows.flatMap(([, r]) => [r.cover_image, ...(r.gallery || [])]).filter(Boolean))];
  const urls = every.filter((u) => !/\/v2\//.test(u));
  // صور اترفعت من الآيفون قبل كده بصيغة PNG التقيلة: تتخفف هي كمان
  { const lbl0 = btn.textContent; btn.disabled = true; btn.textContent = 'بيدوّر على الصور التقيلة…';
    const q0 = every.filter((u) => /\/v2\//.test(u));
    await Promise.all(Array.from({ length: 8 }, async () => { while (q0.length) { const u = q0.shift(); try { const r = await fetch(img(u), { method: 'HEAD' }); if (r.ok && /png/i.test(r.headers.get('content-type') || '')) urls.push(u); } catch { /* نعدّيها */ } } }));
    btn.disabled = false; btn.textContent = lbl0; }
  if (!urls.length) return toast('كل الصور متخففة خلاص');
  if (!(await confirmBox('تخفيف الصور', `هيتخفف ${num(urls.length)} صورة. سيب الصفحة مفتوحة لحد ما يخلص.`, 'ابدأ'))) return;
  const map = new Map(); let done = 0, bad = 0; const lbl = btn.textContent; btn.disabled = true;
  const work = async (u) => {
    try {
      const res = await fetch(img(u)); if (!res.ok) throw new Error(res.status);
      const blob = await res.blob();
      const folder = /\/(villages|chalets|site|reviews|guide)\//.exec(u)?.[1] || 'chalets';
      map.set(u, await upload(blob, folder));
    } catch { bad++; }
    done++; btn.textContent = `بيتخفف ${num(done)} من ${num(urls.length)}`;
  };
  const q = [...urls]; await Promise.all(Array.from({ length: 3 }, async () => { while (q.length) await work(q.shift()); }));
  const sw = (u) => map.get(u) || u;
  for (const [t, r] of rows) {
    const nc = sw(r.cover_image); const ng = (r.gallery || []).map(sw);
    if (nc !== r.cover_image || ng.some((x, i) => x !== r.gallery[i])) await sb.from(t).update({ cover_image: nc, gallery: ng }).eq('id', r.id);
  }
  btn.disabled = false; btn.textContent = lbl;
  toast(bad ? `اتخفف ${num(map.size)} صورة، و${num(bad)} ما اتخففتش` : `اتخفف ${num(map.size)} صورة`);
}

// مدير الصور: أول صورة = الغلاف (أو صورة "حالية" في الإعدادات)
// صور لسه بترفع: ممنوع الحفظ أو الخروج قبل ما تخلص عشان الصور ما تضيعش
let UPLOADING = 0;
document.addEventListener('submit', (e) => { if (UPLOADING > 0) { e.preventDefault(); e.stopImmediatePropagation(); toast('استنى الصور أو الفيديو يخلص، وبعدين احفظ', true); } }, true);
window.addEventListener('beforeunload', (e) => { if (UPLOADING > 0) { e.preventDefault(); e.returnValue = ''; } });
const imageManager = (el, opt) => mediaManager(el, opt, { upload, toast, fail, confirmBox, busy: (n) => { UPLOADING = Math.max(0, UPLOADING + n); } });

// ============ الهيكل ============
// القايمة: متقسمة مجموعات، والموبايل فيه شريط تحت بأهم ٥ حاجات
// خمس أقسام بس، وكل قسم صفحاته فوق جنب بعض
const NAV = [
  ['today', '#/today', 'النهارده', 'home', 'today'],
  ['requests', '#/requests', 'الطلبات', 'users', 'book'],
  ['calendar', '#/calendar', 'التقويم', 'cal', 'book'],
  ['chalets', '#/chalets', 'الشاليهات', 'roof', 'chalets'],
  ['seasons', '#/seasons', 'المواسم', 'coin', 'chalets'],
  ['owners', '#/owners', 'الملاك', 'key', 'chalets'],
  ['post', '#/post', 'البوستات', 'image', 'chalets'],
  ['ledger', '#/ledger', 'الشيت', 'coin', 'money'],
  ['accounts', '#/accounts', 'حساب الملاك', 'key', 'money'],
  ['report', '#/report', 'الجرد', 'chart', 'money'],
  ['site', '#/site', 'الويب سايت', 'image', 'site'],
  ['settings', '#/settings', 'الصفحة الرئيسية والتواصل', 'image', 'site'],
  ['reviews', '#/reviews', 'آراء العملاء', 'star', 'site'],
  ['messages', '#/messages', 'رسايل الواتساب', 'whatsapp', 'site'],
  ['guide', '#/guide', 'دليل القرية', 'pin', 'site'],
  ['villages', '#/villages', 'القرى', 'lagoon', 'site'],
  ['stats', '#/stats', 'الزيارات', 'chart', 'site'],
  ['appearance', '#/appearance', 'إعدادات متقدمة', 'key', 'site'],
  ['bot', '#/bot', 'المساعد الآلي', 'whatsapp', 'site'],
];
const GROUPS = [['today', 'النهارده', 'home', '#/today'], ['book', 'الحجوزات', 'cal', '#/requests'], ['chalets', 'الشاليهات', 'roof', '#/chalets'], ['money', 'الفلوس', 'coin', '#/ledger'], ['site', 'الويب سايت', 'image', '#/site']];
let pendingCount = 0;
let rvPending = 0;
let ownPending = 0;
// كل عدادات القايمة في طلب واحد مع بعض، ومن غير ما نعيدها مع كل ضغطة
async function refreshPending() {
  const n = (t, f) => f(sb.from(t).select('id', { count: 'exact', head: true })).then((r) => r.count || 0, () => 0);
  const [rq, iq, rv, o1, o2] = await Promise.all([
    n('booking_requests', (q) => q.eq('status', 'pending')), n('inquiries', (q) => q.eq('status', 'new').gte('check_in', todayISO())), n('reviews', (q) => q.eq('status', 'pending')),
    n('owner_price_requests', (q) => q.eq('status', 'pending')), n('price_offers', (q) => q.eq('kind', 'offer').eq('status', 'pending')),
  ]);
  pendingCount = rq + iq; rvPending = rv; ownPending = o1 + o2;
  [['req', pendingCount], ['rv', rvPending], ['own', ownPending]].forEach(([k, v]) => $$(`[data-badge="${k}"]`).forEach((b) => { b.textContent = v; b.hidden = !v; }));
}
// آخر شكل لكل صفحة: يظهر على طول لما ترجعلها، والبيانات الجديدة تحل مكانه من غير ما الصفحة تفضى وتتحرك
const SNAP = new Map(); let shownKey = '';
const keepSnap = () => {
  const m = $('#main'); if (!m || !/^#\/[a-z]+$/.test(shownKey) || m.classList.contains('snap') || !m.firstElementChild) return;
  if (m.querySelector('form, .skeleton, .sh.full, dialog')) SNAP.delete(shownKey); else SNAP.set(shownKey, m.innerHTML);
};
function shell(active, inner) {
  keepSnap();
  const key = location.hash || '#/today'; const same = key === shownKey; const old = /class="skeleton"/.test(inner) ? SNAP.get(key) : null; shownKey = key;
  if (old) inner = old;
  const badge = (k) => { const m = { requests: ['req', pendingCount], book: ['req', pendingCount], reviews: ['rv', rvPending], site: ['rv', rvPending], owners: ['own', ownPending], chalets: ['own', ownPending] }[k]; return m ? `<span class="nav-badge" data-badge="${m[0]}" ${m[1] ? '' : 'hidden'}>${m[1]}</span>` : ''; };
  const cur = NAV.find((n) => n[0] === active); const g = cur ? cur[4] : 'today';
  const subs = NAV.filter((n) => n[4] === g);
  // الأقسام الصغيرة: صفحاتها فوق جنب بعض. «الويب سايت»: صفحة فيها كل حاجة، وزرار رجوع
  // جوّه صفحة (تعديل شاليه، حجز...): التبويبات تختفي ويفضل الرجوع بس
  const deep = cur && location.hash.split('?')[0].replace(/\/inq$/, '') !== cur[1] && location.hash.startsWith(`${cur[1]}/`);
  const top = deep ? `<nav class="a-sub"><a class="back" href="${cur[1]}">${icon('arrow')} ${cur[2]}</a></nav>` : g === 'site' ? (active === 'site' ? '' : `<nav class="a-sub"><a class="back" href="#/site">${icon('arrow')} الويب سايت</a></nav>`)
    : subs.length > 1 ? `<nav class="a-sub" aria-label="صفحات القسم">${subs.map(([k, h, t]) => `<a href="${h}" ${k === active ? 'aria-current="page"' : ''}>${t}${k === g ? '' : badge(k)}</a>`).join('')}</nav>` : '';
  document.body.classList.toggle('is-today', active === 'today');
  const titleH = `${esc((GROUPS.find((x) => x[0] === g) || [])[1] || '')}`;
  const sideH = `      ${GROUPS.map(([k, t]) => `<div class="side-g">${k === 'today' ? '' : `<span class="side-gt">${t}</span>`}
        ${NAV.filter((n) => n[4] === k && n[0] !== 'site').map(([k2, h, t2, ic]) => `<a href="${h}" class="${k2 === active ? 'active' : ''}">${icon(ic)}<span>${t2}</span>${badge(k2)}</a>`).join('')}
      </div>`).join('')}
      <div class="side-foot">
        <small>${esc(session?.user?.email || '')}</small>
        <button class="linklike" type="button" data-logout>${icon('arrow')} تسجيل الخروج</button>
      </div>`;
  const mainH = `${top}<main id="main">${inner}</main>`;
  const tabsH = `    ${GROUPS.map(([k, t, ic, h]) => `<a href="${h}" class="${k === g ? 'active' : ''}">${icon(ic)}<span>${t}</span>${badge(k)}</a>`).join('')}`;
  // الإطار (الهيدر والقايمة) بيفضل مكانه، واللي جوّه بس اللي بيتغير
  if ($('.admin-shell', app)) { $('.a-title', app).innerHTML = titleH; $('.side', app).innerHTML = sideH; $('.admin-main', app).innerHTML = mainH; $('.a-tabs', app).innerHTML = tabsH; }
  else app.innerHTML = `
  <header class="a-top">
    <a class="a-brand" href="#/today"><img src="${ROOT}logo-icon.png" alt=""><span><b>عقار محارب</b><small>لوحة التحكم</small></span></a>
    <span class="a-title">${titleH}</span>
    <a class="a-site" href="${ROOT}index.html" target="_blank" rel="noopener">${icon('eye')}<span>الويب سايت</span></a>
  </header>
  <div class="admin-shell">
    <aside class="side" id="side" aria-label="قائمة لوحة التحكم">
${sideH}
    </aside>
    <div class="admin-main">${mainH}</div>
  </div>
  <nav class="a-tabs" aria-label="التنقل السريع">
${tabsH}
  </nav>`;
  $$('[data-logout]').forEach((b) => (b.onclick = logOut));
  if (Date.now() - (shell.at || 0) > 8000) { shell.at = Date.now(); refreshPending(); }
  if (old) { const m = $('#main'); m.classList.add('snap'); new MutationObserver((_, o) => { m.classList.remove('snap'); o.disconnect(); }).observe(m, { childList: true }); }
  if (!same) window.scrollTo(0, 0);
  return $('#main');
}
const logOut = async () => { PEND.set(null); await sb.auth.signOut(); };
// جهاز محارب ما يتحسبش في الزيارات
const markOwn = () => { if (markOwn.d) return; markOwn.d = 1; try { let v = localStorage.getItem('aqar-vid'); if (!v) { v = crypto.randomUUID(); localStorage.setItem('aqar-vid', v); } localStorage.setItem('aqar-own', '1'); sb.rpc('log_view', { p_page: 'admin', p_chalet: null, p_source: 'own', p_vid: v }).then(() => {}, () => {}); } catch { /* */ } };
// كل جزء في الصفحة بيتفتح ويتقفل، عشان الصفحة الطويلة تبقى سطور قصيرة
function foldBoxes(main, open = 0) {
  $$('section.box', main).forEach((s, i) => {
    const h = s.querySelector(':scope > h2'); if (!h) return;
    const b = document.createElement('div'); b.className = 'fold-b'; while (h.nextSibling) b.append(h.nextSibling); s.append(b); s.classList.add('fold');
    const set = (on) => { s.classList.toggle('open', on); h.setAttribute('aria-expanded', on); };
    h.setAttribute('role', 'button'); h.tabIndex = 0; set(i === open);
    h.onclick = () => set(!s.classList.contains('open'));
    h.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); h.onclick(); } };
  });
}

// ============ الويب سايت: كل حاجة في صفحة واحدة ============
function siteView() {
  const main = shell('site', '');
  const row = (h, ic, t, s, b = '') => `<a class="mini-row" href="${h}"><span class="mi">${icon(ic)}</span><span class="mt"><b>${t}</b><small>${s}</small></span>${b}</a>`;
  main.innerHTML = `
    <div class="admin-top"><div><h1>الويب سايت</h1></div></div>
    <div class="mini-list">
      ${row('#/settings', 'image', 'الصفحة الرئيسية والتواصل', 'الصورة الكبيرة والعنوان، «مين مُحارب»، الأرقام والسوشيال')}
      ${row('#/messages', 'whatsapp', 'رسايل الواتساب', 'كل الرسايل الجاهزة للعميل')}
      ${row('#/reviews', 'star', 'آراء العملاء', 'توافق على الرأي قبل ما يظهر', `<span class="nav-badge" data-badge="rv" ${rvPending ? '' : 'hidden'}>${rvPending}</span>`)}
      ${row('#/guide', 'pin', 'دليل القرية', 'المطاعم والماركت والأنشطة')}
      ${row('#/villages', 'lagoon', 'القرى', 'بيانات كل قرية وصورها')}
      ${row('#/stats', 'chart', 'الزيارات', 'مين دخل، وجه منين، واتفرج على إيه')}
    </div>
    <div class="sec-h"><h2>نادرًا ما تحتاجهم</h2></div>
    <div class="mini-list">
      ${row('#/appearance', 'key', 'إعدادات متقدمة', 'قواعد الحجز والمواعيد، جوجل، المقاسات واللوجو')}
      ${row('#/bot', 'whatsapp', 'المساعد الآلي', 'واقف لحد ما يتربط بالواتساب الرسمي')}
    </div>
    <div class="mini-list" style="margin-top:22px">
      <a class="mini-row" href="${ROOT}index.html" target="_blank" rel="noopener"><span class="mi">${icon('eye')}</span><span class="mt"><b>افتح الويب سايت</b></span></a>
      <button class="mini-row" type="button" data-out><span class="mi">${icon('arrow')}</span><span class="mt"><b>تسجيل الخروج</b></span></button>
    </div>`;
  $('[data-out]', main).onclick = logOut;
}

// ============ حجز جديد: زرار واحد من أي مكان ============
async function newBooking() {
  const v = await formBox(`<b>حجز جديد</b><p>العميل ده دفع العربون؟</p>
    <div class="nb"><button class="btn btn-dark" value="hold">لسه ما دفعش</button><small>الأيام تتحجزله ساعة، والرد يطلعلك مكتوب بالحساب وبيانات التحويل.</small>
    <button class="btn btn-outline" value="done">الحجز متأكد</button><small>تسجّله في الشيت على طول، والأيام تتقفل.</small></div>
    <div class="olink-act sm"><button class="linklike" type="button" data-x>رجوع</button></div>`);
  if (!v) return;
  if (v.by === 'done') { location.hash = '#/ledger/new'; return; }
  await holdBooking();
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-newbk]')) newBooking(); });

// ============ تسجيل الدخول ============
function loginView(msg = '') {
  app.innerHTML = `
  <div class="login">
    <form id="login" method="post">
      <div class="brand" style="justify-content:center"><img src="${ROOT}logo-icon.png" alt="" style="filter:none"><span><span class="brand-name">عقار محارب</span><span class="brand-latin" style="color:var(--gold-dark)">لوحة التحكم</span></span></div>
      ${msg ? `<div class="error-box">${esc(msg)}</div>` : ''}
      <label class="field">الإيميل<input type="email" name="email" autocomplete="username" required dir="ltr"></label>
      <label class="field">الباسوورد<input type="password" name="password" autocomplete="current-password" required dir="ltr"></label>
      <button class="btn btn-gold btn-block" type="submit">دخول</button>
      <a href="${ROOT}index.html" class="muted" style="text-align:center;padding:10px;display:block">الرجوع للموقع</a>
    </form>
  </div>`;
  $('#login').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    f.classList.add('busy');
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    f.classList.remove('busy');
    if (error) loginView('الإيميل أو الباسوورد غلط');
  };
}

// ---------- الكود التاني ----------
// الباسوورد لوحده ما يفتحش البيانات بعد ما الكود يتفعّل (الشرط نفسه جوه is_admin في قاعدة البيانات). مرة واحدة على كل جهاز
const CODE_IN = '<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9٠-٩۰-۹ ]{6,7}" maxlength="7" required dir="ltr" class="code-in" placeholder="000000">';
const codeOf = (f) => f.code.value.replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6F0).replace(/\D/g, '');
const codeErr = (e) => (/invalid|expired/i.test(e.message || '') ? 'الكود غلط أو وقته خلص. اكتب الكود اللي ظاهر دلوقتي.' : 'حصلت مشكلة، جرّب تاني.');
const factors = async () => { const { data, error } = await sb.auth.mfa.listFactors(); return { error, all: data?.all || [], on: (data?.all || []).find((x) => x.factor_type === 'totp' && x.status === 'verified') }; };
async function needCode() {
  try { const { data } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (data?.currentLevel === 'aal2') return false; return !!(await factors()).on; } catch { return false; }
}
function codeView(msg = '') {
  app.innerHTML = `
  <div class="login">
    <form id="code" method="post">
      <div class="brand" style="justify-content:center"><img src="${ROOT}logo-icon.png" alt="" style="filter:none"><span><span class="brand-name">عقار محارب</span><span class="brand-latin" style="color:var(--gold-dark)">كود الدخول</span></span></div>
      ${msg ? `<div class="error-box">${esc(msg)}</div>` : ''}
      <label class="field">الكود من تطبيق كلمات السر (٦ أرقام)${CODE_IN}</label>
      <button class="btn btn-gold btn-block" type="submit">دخول</button>
      <button class="btn ghost btn-block" type="button" id="c-out">تسجيل الخروج</button>
    </form>
  </div>`;
  $('#c-out').onclick = logOut;
  $('#code').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; f.classList.add('busy');
    const { on } = await factors(); const { error } = on ? await sb.auth.mfa.challengeAndVerify({ factorId: on.id, code: codeOf(f) }) : { error: new Error('none') };
    if (error) return codeView(codeErr(error));
    const { data } = await sb.auth.getSession(); setSession(data.session);
  };
}
async function codeBox(box) {
  const { on, all, error } = await factors();
  if (error) { box.innerHTML = '<h2>كود الدخول للوحة</h2><p class="hint" style="margin:0">مش قادر أقرا حالة الكود دلوقتي. افتح الصفحة تاني.</p>'; return; }
  if (on) {
    box.innerHTML = '<h2>كود الدخول للوحة</h2><p class="hint" style="margin:0">شغال. أي جهاز جديد محتاج الباسوورد والكود مع بعض.</p><div class="own-act"><button class="btn ghost" type="button" data-c-off>إيقاف الكود</button></div>';
    $('[data-c-off]', box).onclick = async () => { if (!confirm('اللوحة هترجع تفتح بالباسوورد بس. متأكد؟')) return; const { error: er } = await sb.auth.mfa.unenroll({ factorId: on.id }); if (er) return fail(er); toast('الكود اتوقف'); codeBox(box); };
    return;
  }
  // المفتاح بيفضل هو هو لحد ما يتأكد، حتى لو الصفحة اتحدّثت وهو في تطبيق كلمات السر. (كان كل فتحة بتعمل مفتاح جديد فالأرقام القديمة ترفض)
  const pend = PEND.get();
  if (pend && all.some((x) => x.id === pend.id)) return codeStep(box, pend);
  PEND.set(null);
  box.innerHTML = '<h2>كود الدخول للوحة</h2><p class="hint" style="margin:0">لو حد عرف الباسوورد مش هيقدر يدخل من غير كود من موبايلك. بيتطلب مرة واحدة على كل جهاز.</p><div class="own-act"><button class="btn btn-dark" type="button" data-c-on>تفعيل الكود</button></div>';
  $('[data-c-on]', box).onclick = (ev) => { ev.target.disabled = true; newCode(box); };
}
const PEND = {
  get() { try { const p = JSON.parse(localStorage.getItem('aqar-code')); return p && Date.now() - p.at < 864e5 ? p : null; } catch { return null; } },
  set(p) { try { if (p) localStorage.setItem('aqar-code', JSON.stringify(p)); else localStorage.removeItem('aqar-code'); } catch { /* */ } },
};
async function newCode(box) {
  PEND.set(null);
  const { all } = await factors();
  for (const x of all.filter((y) => y.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'admin', issuer: 'aqarmohareb.com' });
  if (error) { fail(error); return codeBox(box); }
  const p = { id: data.id, uri: data.totp.uri, key: data.totp.secret, step: 1, at: Date.now() }; PEND.set(p); codeStep(box, p);
}
function codeStep(box, p, msg = '') {
  const go = (n) => { p.step = n; PEND.set(p); codeStep(box, p); };
  box.innerHTML = p.step === 1 ? `<h2>كود الدخول: خطوة ١ من ٢</h2>
      <p class="code-p">احفظ الكود في تطبيق كلمات السر.</p>
      <a class="btn btn-dark btn-block" href="${esc(p.uri)}" data-c-open>افتح في كلمات السر</a>
      <button class="btn btn-gold btn-block" type="button" data-c-next>حفظته، كمّل</button>
      <button class="btn ghost btn-block" type="button" data-c-copy>ما فتحش؟ انسخ المفتاح</button>`
    : `<h2>كود الدخول: خطوة ٢ من ٢</h2>
      <p class="code-p">اكتب الـ ٦ أرقام اللي في تطبيق كلمات السر دلوقتي.</p>
      ${msg ? `<p class="error-box">${esc(msg)}</p>` : ''}
      <form data-c-form>${CODE_IN}<button class="btn btn-dark btn-block" type="submit">تأكيد</button></form>
      <button class="btn ghost btn-block" type="button" data-c-back>ارجع للخطوة ١</button>
      <button class="btn ghost btn-block" type="button" data-c-new>ابدأ من الأول</button>`;
  const on = (k, f) => { const b = $(`[data-c-${k}]`, box); if (b) b.onclick = f; };
  on('open', () => setTimeout(() => go(2), 700)); on('next', () => go(2)); on('back', () => go(1));
  on('copy', () => navigator.clipboard.writeText(p.key).then(() => toast('المفتاح اتنسخ'), () => prompt('انسخ المفتاح', p.key)));
  on('new', () => { if (confirm('هيتعمل كود جديد، والقديم مش هينفع. امسح القديم من كلمات السر الأول. تكمّل؟')) newCode(box); });
  const f = $('[data-c-form]', box); if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault(); f.classList.add('busy');
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: p.id, code: codeOf(f) });
    if (error) return codeStep(box, p, /invalid|expired/i.test(error.message || '') ? 'الأرقام دي مش مظبوطة. لو عندك أكتر من كود باسم aqarmohareb.com، امسحهم ودوس «ابدأ من الأول».' : 'حصلت مشكلة، جرّب تاني.');
    PEND.set(null); toast('الكود اشتغل'); codeBox(box);
  };
}

// ============ الشاليهات ============
// لينك المالك: فيه رقم الشاليه عشان يبان، والجزء السري هو اللي بيفتح
const ownerHref = (code, k) => new URL(`owner.html?chalet=${encodeURIComponent(code || '')}&k=${k}`, ROOT).href;
// اسم المالك والعمولة في جدول خاص بالأدمن بس (chalet_private)
const privAll = () => sb.from('chalet_private').select('chalet_id, owner_name, commission_pct, owner_night, owner_weekend').then((r) => r);
async function withPriv(list, pv) {
  const arr = Array.isArray(list) ? list : list ? [list] : [];
  if (!arr.length) return list;
  const { data } = pv ? await pv : await sb.from('chalet_private').select('chalet_id, owner_name, commission_pct, owner_night, owner_weekend').in('chalet_id', arr.map((c) => c.id));
  const m = new Map((data || []).map((r) => [r.chalet_id, r]));
  arr.forEach((c) => { const r = m.get(c.id); c.owner_name = r ? r.owner_name : null; c.commission_pct = r ? r.commission_pct : null; c.owner_night = r ? r.owner_night : null; c.owner_weekend = r ? r.owner_weekend : null; });
  return list;
}
// اسم المالك ورقمه: مكان واحد، ومن غير ما اللينك يتأثر
const saveOwner = (cid, patch) => sb.from('owner_links').upsert({ chalet_id: cid, ...patch });
const saveOwnerForm = async (cid, o) => { const { error } = await saveOwner(cid, { owner_phone: o.phone, ...(o.name ? { owner_name: o.name } : {}), ...(o.unit ? { unit_no: o.unit } : {}) }); if (error) return fail(error, 'بيانات المالك ما اتحفظتش، جرّب تاني'); if (o.name) await savePriv(cid, { owner_name: o.name }); };
const savePriv = (cid, patch) => sb.from('chalet_private').upsert({ chalet_id: cid, ...patch, updated_at: new Date().toISOString() });
const ownerHi = (o) => (o && o.owner_name ? `${o.owner_title ? `${o.owner_title} ` : ''}${o.owner_name}` : '');
const ownerMsg = (o, code, url) => `${ownerHi(o) ? `أهلًا ${ownerHi(o)}،` : 'أهلًا،'}\nده لينك لوحة التحكم الخاصة بشاليه حضرتك رقم ${o?.unit_no || code}:\n${url}\n\nتقدر منها:\n1- تقفل الأيام اللي أجّرتها\n2- تعدّل أسعارك\n3- تعمل عروض بأسعار خاصة\n\nاللينك خاص بحضرتك بس.`;
// لو رقم المالك متسجل، الرسالة بتروح له على طول
const ownerWa = (o, text) => { let d = String(o?.owner_phone || '').replace(/\D/g, ''); if (d.startsWith('0')) d = `2${d}`; return `https://wa.me/${d}?text=${encodeURIComponent(text)}`; };
const ownerFields = (o) => `<div class="own-fields"><select data-ofield="owner_title" aria-label="اللقب"><option value="">اللقب</option><option ${o?.owner_title === 'Mr.' ? 'selected' : ''}>Mr.</option><option ${o?.owner_title === 'Ms.' ? 'selected' : ''}>Ms.</option></select><input data-ofield="owner_name" value="${esc(o?.owner_name || '')}" placeholder="اسم المالك"><input data-ofield="owner_phone" type="tel" dir="ltr" value="${esc(o?.owner_phone || '')}" placeholder="رقم موبايل المالك"><input data-ofield="unit_no" style="grid-column:1/-1;flex:1 1 150px" value="${esc(o?.unit_no || '')}" maxlength="40" placeholder="رقم الشاليه في القرية"></div>`;
// نافذة لينك المالك (من صفحة الشاليهات)
async function ownerLinkBox(c, OL) {
  const make = async () => { const tok = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, ''); const { error } = await sb.from('owner_links').upsert({ chalet_id: c.id, token: tok }); if (error) { fail(error); return null; } OL.set(c.id, tok); return tok; };
  let tok = OL.get(c.id) || await make(); if (!tok) return;
  let oinfo = (await sb.from('owner_links').select('owner_name, owner_title, owner_phone, unit_no').eq('chalet_id', c.id).maybeSingle()).data || {};
  const url = () => ownerHref(c.code, tok);
  const msg = () => ownerMsg(oinfo, c.code, url());
  const d = document.createElement('dialog'); d.className = 'olink-dlg';
  const paint = () => { d.innerHTML = `<b>لينك المالك</b><p>${esc(c.code)} · ${esc(c.title)}</p><div class="olink-name">بيانات المالك ${ownerFields(oinfo)}</div><input class="own-url" readonly value="${esc(url())}">
    <div class="olink-act"><button class="btn" type="button" data-a="copy">نسخ</button><a class="btn" target="_blank" rel="noopener" href="${ownerWa(oinfo, msg())}">${oinfo.owner_phone ? 'ابعته للمالك واتساب' : 'ابعته واتساب'}</a></div>
    <div class="olink-act sm"><button class="linklike" type="button" data-a="new">تغيير اللينك</button><button class="linklike" type="button" data-a="off">إلغاء اللينك</button><button class="linklike" type="button" data-a="close">إغلاق</button></div>`; };
  paint(); document.body.append(d); d.showModal();
  await new Promise((res) => {
    d.addEventListener('close', () => { d.remove(); res(); });
    d.addEventListener('change', async (e) => {
      const k = e.target.dataset.ofield; if (!k) return;
      oinfo[k] = e.target.value.trim() || null;
      const { error } = await sb.from('owner_links').update({ [k]: oinfo[k] }).eq('chalet_id', c.id);
      if (!error && k === 'owner_name') await savePriv(c.id, { owner_name: oinfo[k] });
      if (error) return fail(error); toast('اتحفظ'); paint();
    });
    d.addEventListener('click', async (e) => {
      if (e.target === d) return d.close();
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'close') return d.close();
      if (a === 'copy') { const u = d.querySelector('.own-url'); u.select(); try { await navigator.clipboard.writeText(u.value); } catch { document.execCommand('copy'); } return toast('اتنسخ لينك المالك'); }
      if (a === 'new') { if (!confirm('هيتعمل لينك جديد، والقديم هيبطل يشتغل. متأكد؟')) return; const t2 = await make(); if (t2) { tok = t2; paint(); toast('اتعمل لينك جديد'); } return; }
      if (a === 'off') { if (!confirm('اللينك هيبطل يشتغل. متأكد؟')) return; const { error } = await sb.from('owner_links').update({ token: null }).eq('chalet_id', c.id); if (error) return fail(error); OL.delete(c.id); toast('اللينك اتلغى'); d.close(); }
    });
  });
}

// بوست جاهز للجروبات (عربي + إنجليزي) من بيانات الشاليه، من غير أسعار ولا كود
// مصدر واحد للكلام: نافذة «بوست جاهز» وصفحة البوستات بياخدوا منه
async function postTexts(c, all = []) {
  // لينك الشاليه نفسه (نفس اللينك القصير اللي بيتعمل للمشاركة)
  const slugOf = (x) => String(x.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const sl = slugOf(c); const link = `https://aqarmohareb.com/${sl && all.filter((x) => slugOf(x) === sl).length === 1 ? sl : `c/${c.id}.html`}`;
  const [{ data: st }, { data: cf }] = await Promise.all([
    sb.from('site_settings').select('phone, whatsapp').eq('id', 1).single(),
    sb.from('chalet_features').select('features(name, icon)').eq('chalet_id', c.id),
  ]);
  const ac = (cf || []).some((x) => x.features && (x.features.icon === 'ac' || /تكييف/.test(x.features.name || '')));
  const sale = c.offer_type === 'sale'; const r = c.rooms; const n = (x) => x != null && x !== '' && Number(x) > 0;
  const kindAr = c.is_villa ? 'فيلا' : r === 0 ? 'استوديو' : 'شاليه';
  const kindEn = c.is_villa ? 'Villa' : r === 0 ? 'Studio' : 'Chalet';
  const roomsAr = !n(r) ? '' : r == 1 ? 'غرفة نوم' : r == 2 ? 'غرفتين نوم' : `${r} غرف نوم`;
  const bathAr = !n(c.bathrooms) ? '' : c.bathrooms == 1 ? 'حمام واحد' : c.bathrooms == 2 ? 'حمامين' : `${c.bathrooms} حمامات`;
  const L = (arr) => arr.filter(Boolean).join('\n');
  const descAr = String(c.description || '').trim(); const descEn = String(c.description_en || '').trim();
  const phone = st?.phone || ''; const wa = st?.whatsapp || '';
  // اللي مكتوب في الوصف ما يتكررش تحته
  const inAr = { r: /غرف/, b: /حمام(?!\s*(ال)?سباح)|حمامين|حمامات/, m: /\d\s*(م(?![\u0621-\u064A])|م²|متر)/, g: /أفراد|افراد|أشخاص|اشخاص|\bفرد/, a: /مكيف|تكييف/ };
  const inEn = { r: /bedroom|with a room/i, b: /bathroom/i, m: /\d\s*(m²|m2|sqm)/i, g: /guests?|sleeps|people|persons/i, a: /air.?condition/i };
  const nA = (k) => !inAr[k].test(descAr); const nE = (k) => !inEn[k].test(descEn);
  const ar = [[`⛱️ ${kindAr} ${sale ? 'للبيع' : 'للإيجار'} في لا هاسياندا`, descAr,
    L([nA('r') && roomsAr, nA('b') && bathAr, nA('m') && n(c.area_m2) && `المساحة ${c.area_m2} م²`, nA('g') && n(c.max_guests) && `يستوعب لحد ${c.max_guests} أفراد`, nA('a') && ac && 'مكيف بالكامل'])].filter(Boolean).join('\n'),
    ['للحجز والاستفسار:', phone && `📞 موبايل: ${phone}`, wa && `💬 واتساب: ${wa}`, '•محارب محمد'].filter(Boolean).join('\n'),
    `🌐 أو احجز من الويب سايت:\n${link}`].filter(Boolean).join('\n\n');
  const en = [`🏖️ ${kindEn} for ${sale ? 'Sale' : 'Rent'} in La Hacienda, Ras Sudr`, [descEn,
    L([nE('r') && n(r) && `${r} bedroom${r == 1 ? '' : 's'}`, nE('b') && n(c.bathrooms) && `${c.bathrooms} bathroom${c.bathrooms == 1 ? '' : 's'}`, nE('m') && n(c.area_m2) && `Area ${c.area_m2} m²`, nE('g') && n(c.max_guests) && `Up to ${c.max_guests} guests`, nE('a') && ac && 'Fully air-conditioned'])].filter(Boolean).join('\n'),
    ['For Booking:', phone && `📞 Mobile: ${phone}`, wa && `💬 WhatsApp: ${wa}`, '•Mohareb Mohamed'].filter(Boolean).join('\n'),
    `🌐 Or you can book from the website\n${link}`].filter(Boolean).join('\n\n');
  return { ar, en, descEn };
}
const NO_EN = '<p class="post-note">الشاليه ده مالوش وصف بالإنجليزي. اكتبه من «تعديل» تحت «النسخة الإنجليزي» وهيظهر هنا.</p>';
async function postBox(c, all = []) {
  const { ar, en, descEn } = await postTexts(c, all);
  const d = document.createElement('dialog'); d.className = 'olink-dlg post-dlg';
  d.innerHTML = `<div class="post-h"><b>بوست جاهز</b><button class="btn" type="button" data-x>إغلاق</button></div><p>${esc(c.code)} · ${esc(c.title)}</p>
    ${descEn ? '' : NO_EN}
    <div class="post-blk"><span>عربي</span><textarea readonly rows="7" dir="rtl">${esc(ar)}</textarea><button class="btn" type="button" data-cp>نسخ</button></div>
    <div class="post-blk"><span>English</span><textarea readonly rows="7" dir="ltr">${esc(en)}</textarea><button class="btn" type="button" data-cp>نسخ</button></div>`;
  document.body.append(d); d.showModal();
  await new Promise((res) => {
    d.addEventListener('close', () => { d.remove(); res(); });
    d.addEventListener('click', async (e) => {
      if (e.target === d || e.target.closest('[data-x]')) return d.close();
      const b = e.target.closest('[data-cp]'); if (!b) return;
      const t = b.parentElement.querySelector('textarea'); t.select();
      try { await navigator.clipboard.writeText(t.value); } catch { document.execCommand('copy'); }
      b.textContent = 'اتنسخ'; setTimeout(() => { b.textContent = 'نسخ'; }, 1500);
    });
  });
}

// أنواع الوحدات: نفس تقسيم الرئيسية عند العميل
const UNITS = [[0, 'ستوديو'], [1, 'غرفة'], [2, 'غرفتين'], [3, '٣ غرف'], [4, 'فيلا']];
const unitKind = (c) => (c.is_villa || Number(c.rooms) >= 4 ? 4 : c.rooms == null ? null : Number(c.rooms));
// الأسماء الإنجليزي بتتلاقى لو اتكتبت عربي زي ما بتتنطق: «ماونتن» = Mountain
const SND = { ب: 'b', پ: 'b', p: 'b', ت: 't', ط: 't', ث: 's', س: 's', ص: 's', ز: 's', ظ: 's', ذ: 's', z: 's', ج: 'g', غ: 'g', j: 'g', ح: 'h', ه: 'h', خ: 'k', ك: 'k', ق: 'k', q: 'k', c: 'k', د: 'd', ض: 'd', ر: 'r', ش: '$', ف: 'f', ڤ: 'f', v: 'f', ل: 'l', م: 'm', ن: 'n' };
const sound = (x) => String(x || '').toLowerCase().replace(/sh|ch/g, '$').replace(/ph/g, 'f').replace(/x/g, 'ks').replace(/c(?=[eiy])/g, 's').replace(/([^\s\d])\1+/g, '$1').replace(/[aeiouwyاأإآىيوؤئءعة]/g, '').replace(/[^\s]/g, (h) => SND[h] || (/[a-z$]/.test(h) ? h : ''));
function findChalets(list, text) {
  const words = String(text || '').trim().split(/\s+/).map(plain).filter(Boolean); if (!words.length) return list;
  const hay = (c) => { const k = unitKind(c); return plain([c.title, c.title_en, c.code, k == null ? '' : UNITS[k][1]].join('|')) + `|${plain(String(c.code).replace(/(\D)0+(?=\d)/g, '$1'))}`; };
  const hit = list.filter((c) => { const h = hay(c); return words.every((w) => h.includes(w)); }); if (hit.length || !/[\u0600-\u06FF]/.test(text)) return hit;
  const snd = sound(text).split(/\s+/).filter(Boolean); if (!snd.length || snd.join('').length < 2) return [];
  return list.filter((c) => { const w = sound(`${c.title} ${c.code}`).split(/\s+/); return snd.every((q) => w.some((y) => y.startsWith(q))); });
}
const unitBtns = (all, base, cur) => [['', 'الكل'], ...UNITS.filter(([k]) => all.some((c) => unitKind(c) === k))].map(([k, n]) => { const m = k === '' ? base.length : base.filter((c) => unitKind(c) === k).length; return `<button type="button" data-u="${k}" aria-pressed="${cur === k}" class="${m ? '' : 'z'}">${n} <small>${num(m)}</small></button>`; }).join('');
const chCount = (n) => (n === 1 ? 'شاليه واحد' : n === 2 ? 'شاليهين' : `${num(n)} ${n > 2 && n < 11 ? 'شاليهات' : 'شاليه'}`);
let CLF = null; // البحث بيفضل زي ما هو لما تفتح شاليه وترجع
async function chaletsList() {
  const main = shell('chalets', '<div class="skeleton"></div>');
  const [{ data: chalets, error }, { data: villages }, { data: olinks }] = await Promise.all([
    sb.from('chalets').select('*, villages(name)').order('created_at', { ascending: false }),
    sb.from('villages').select('id, name').order('sort_order'),
    sb.from('owner_links').select('chalet_id, token'),
  ]);
  const OL = new Map((olinks || []).map((x) => [x.chalet_id, x.token]));
  if (error) return fail(error);
  const NOF = { q: '', village: '', type: '', status: '', unit: '' }; const f = CLF = { ...NOF, ...CLF };
  const cnt = (f) => num(chalets.filter(f).length); const vs = (villages || []).filter((v) => chalets.some((c) => c.village_id === v.id));
  main.innerHTML = `
    <div class="sh-top"><a class="btn btn-dark" href="#/chalets/new">${PLUS} شاليه جديد</a><button class="btn btn-outline" type="button" id="lighten">خفّف الصور</button></div>
    <input type="search" class="sh-q" placeholder="دور باسم الشاليه أو الكود" aria-label="دور على شاليه" data-f="q" autocomplete="off" enterkeyhint="search">
    <div class="ut" role="group" aria-label="نوع الوحدة"></div>
    <div class="cl-f">
      ${vs.length > 1 ? `<select data-f="village" aria-label="القرية"><option value="">كل القرى</option>${vs.map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select>` : ''}
      <select data-f="type" aria-label="نوع العرض"><option value="">بيع وإيجار (${num(chalets.length)})</option><option value="rent">إيجار (${cnt((c) => c.offer_type === 'rent')})</option><option value="sale">بيع (${cnt((c) => c.offer_type === 'sale')})</option></select>
      <select data-f="status" aria-label="الحالة"><option value="">كل الحالات</option><option value="available">متاح</option><option value="reserved">محجوز</option><option value="sold">تم البيع</option><option value="hidden">مخفي (${cnt((c) => !c.is_visible)})</option></select></div>
    <div class="ut-n"><span aria-live="polite"></span><button class="linklike" type="button">امسح الاختيارات</button></div>
    <div id="rows" class="cl"></div>`;
  const rows = $('#rows', main); const ut = $('.ut', main); const utn = $('.ut-n', main);
  const show = () => $$('[data-f]', main).forEach((el) => { el.value = f[el.dataset.f]; if (el.selectedIndex === -1) { f[el.dataset.f] = ''; el.value = ''; } });
  show();
  const draw = () => {
    const op = new Set($$('.cl-m[open]', rows).map((d) => d.closest('[data-id]').dataset.id));
    const base = findChalets(chalets, f.q).filter((c) =>
      (!f.village || c.village_id === f.village) && (!f.type || c.offer_type === f.type) && (!f.status || (f.status === 'hidden' ? !c.is_visible : c.status === f.status)));
    const list = base.filter((c) => f.unit === '' || unitKind(c) === f.unit);
    ut.innerHTML = unitBtns(chalets, base, f.unit);
    utn.lastElementChild.hidden = !Object.keys(NOF).some((k) => f[k] !== ''); utn.firstElementChild.textContent = chCount(list.length);
    const ord = (c) => (c.sort_order == null ? 9e9 : c.sort_order);
    list.sort((a, b) => ord(a) - ord(b) || String(b.created_at).localeCompare(String(a.created_at)));
    rows.innerHTML = list.length ? list.map((c) => {
      const st = STATUS[c.status]; const rent = c.offer_type === 'rent';
      const pr = !rent ? money(c.price_total) : `${money(c.price_night)}${c.weekend_price && Number(c.weekend_price) !== Number(c.price_night) ? ` · الويك إند ${money(c.weekend_price)}` : ''}`;
      return `<article class="t-c cl-c ${c.is_visible ? '' : 'off'}" data-id="${c.id}">
        <a class="cl-h" href="#/chalets/${c.id}">${c.cover_image ? `<img src="${esc(thumb(c.cover_image))}" alt="" loading="lazy">` : `<span class="tk-i">${icon('roof')}</span>`}<span class="tk-x"><b>${esc(c.title)}</b><small><bdi dir="ltr">${esc(c.code)}</bdi> · ${unitKind(c) == null ? '' : `${UNITS[unitKind(c)][1]} · `}${rent ? 'إيجار' : 'بيع'}</small><strong>${pr}</strong>${c.status === 'available' && c.is_visible ? '' : `<span class="ch ${c.is_visible ? 's' : 'n'}">${c.is_visible ? st.label : 'مخفي من الويب سايت'}</span>`}</span></a>
        <div class="cl-b"><a class="btn btn-dark" href="#/chalets/${c.id}">تعديل</a><button class="btn" type="button" data-post>بوست جاهز</button>${rent ? '<button class="btn" type="button" data-olink>لينك المالك</button>' : ''}<a class="btn" href="${ROOT}chalet.html?id=${c.id}" target="_blank" rel="noopener">شوفه</a></div>
        <details class="cl-m"><summary>الظهور والترتيب وطريقة الحجز</summary>
          <label class="switch"><span>ظاهر في الويب سايت</span><input type="checkbox" data-vis ${c.is_visible ? 'checked' : ''}></label>
          <label class="switch"><span>اعرضه أول القايمة</span><input type="checkbox" data-feat ${c.featured ? 'checked' : ''}></label>
          <label class="cl-o"><span>ترتيب الظهور<small>١ يظهر الأول، والفاضي في الآخر</small></span><input class="ord-in" type="number" inputmode="numeric" min="1" step="1" data-ord value="${c.sort_order ?? ''}" placeholder="—"></label>
          ${rent ? `<div class="cl-o"><span>طريقة الحجز<small>${c.booking_mode === 'ask' ? 'العميل بيبعت طلب وإنت تأكده' : 'العميل بيحجز من الأيام الفاضية'}</small></span><button class="btn" type="button" data-bmode>غيّرها</button></div>` : ''}
          <button class="linklike cl-x" type="button" data-del>حذف الشاليه</button></details></article>`;
    }).join('') : `<div class="empty">${chalets.length ? 'مفيش نتايج بالاختيارات دي' : 'لسه مفيش شاليهات. دوس «شاليه جديد»'}</div>`;
    op.forEach((id) => rows.querySelector(`[data-id="${id}"] .cl-m`)?.setAttribute('open', ''));
  };
  $$('[data-f]', main).forEach((el) => el.addEventListener('input', () => { f[el.dataset.f] = el.value; draw(); }));
  ut.onclick = (e) => { const b = e.target.closest('[data-u]'); if (!b) return; const k = b.dataset.u === '' ? '' : Number(b.dataset.u); f.unit = f.unit === k ? '' : k; draw(); ut.querySelector(`[data-u="${f.unit}"]`)?.focus({ preventScroll: true }); };
  utn.lastElementChild.onclick = () => { Object.assign(f, NOF); show(); draw(); };
  rows.addEventListener('change', async (e) => {
    if (e.target.matches('[data-ord]')) {
      const oid = e.target.closest('[data-id]').dataset.id;
      const raw = e.target.value.trim();
      const val = raw === '' ? null : Math.max(1, Math.round(Number(raw)));
      if (raw !== '' && !Number.isFinite(val)) { e.target.value = ''; return; }
      const { error: oe } = await sb.from('chalets').update({ sort_order: val }).eq('id', oid);
      if (oe) return fail(oe);
      chalets.find((c) => c.id === oid).sort_order = val;
      draw();
      return toast(val == null ? 'الشاليه هيظهر في الآخر' : `الشاليه بقى رقم ${num(val)} في الترتيب`);
    }
    if (e.target.matches('[data-feat]')) {
      const fid = e.target.closest('[data-id]').dataset.id;
      const on = e.target.checked;
      if (on && chalets.filter((c) => c.featured).length >= 4) toast('الأحسن ٣ أو ٤ بس، عشان اللي فوق يفضل باين');
      const { error: fe } = await sb.from('chalets').update({ featured: on }).eq('id', fid);
      if (fe) { e.target.checked = !on; return fail(fe); }
      chalets.find((c) => c.id === fid).featured = on;
      return toast(on ? 'الشاليه هيظهر أول القايمة' : 'الشاليه رجع لترتيبه العادي');
    }
    if (!e.target.matches('[data-vis]')) return;
    const id = e.target.closest('[data-id]').dataset.id;
    const { error } = await sb.from('chalets').update({ is_visible: e.target.checked }).eq('id', id);
    if (error) { e.target.checked = !e.target.checked; return fail(error); }
    chalets.find((c) => c.id === id).is_visible = e.target.checked;
    toast(e.target.checked ? 'الشاليه ظاهر في الويب سايت' : 'الشاليه اتخفى من الويب سايت');
  });
  main.querySelector('#lighten').onclick = (e) => lightenAll(e.currentTarget);
  rows.addEventListener('click', async (e) => {
    if (e.target.closest('[data-post]')) return postBox(chalets.find((x) => x.id === e.target.closest('[data-id]').dataset.id), chalets);
    if (e.target.closest('[data-olink]')) { const c = chalets.find((x) => x.id === e.target.closest('[data-id]').dataset.id); await ownerLinkBox(c, OL); return draw(); }
    if (e.target.closest('[data-bmode]')) {
      const c = chalets.find((x) => x.id === e.target.closest('[data-id]').dataset.id); const ask = c.booking_mode !== 'ask';
      if (!(await confirmBox('تغيير طريقة الحجز؟', ask ? `«${c.title} – ${c.code}» هيبقى بتأكيدك: العميل يبعت طلب وإنت تأكده.` : `«${c.title} – ${c.code}» هيرجع بالتقويم. اتأكد إن الأيام المحجوزة مقفولة الأول.`, 'غيّر'))) return;
      const { error: be } = await sb.from('chalets').update({ booking_mode: ask ? 'ask' : 'calendar' }).eq('id', c.id);
      if (be) return fail(be);
      c.booking_mode = ask ? 'ask' : 'calendar'; draw();
      return toast(ask ? 'الشاليه بقى «بتأكيدك»' : 'الشاليه رجع «تقويم وحجز»');
    }
    if (!e.target.closest('[data-del]')) return;
    const id = e.target.closest('[data-id]').dataset.id;
    const c = chalets.find((x) => x.id === id);
    if (!(await confirmBox('حذف الشاليه؟', `هيتمسح «${c.title} – ${c.code}» نهائيًا. لو عايز تخفيه بس، اقفل «ظاهر».`))) return;
    const { error } = await sb.from('chalets').delete().eq('id', id);
    if (error) return fail(error);
    await dropVideos(Array.isArray(c.videos) ? c.videos : []);
    chalets.splice(chalets.indexOf(c), 1);
    draw(); toast('اتمسح الشاليه');
  });
  draw();
}

const FLOORS = ['أرضي', 'أرضي بجاردن', 'أول', 'تاني', 'تالت', 'روف'];
const VIEWS = ['بحر', 'لاجون', 'حمام سباحة', 'جاردن'];
const opt = (list, val) => {
  const all = val && !list.includes(val) ? [...list, val] : list;
  return all.map((x) => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('');
};

// محارب بيكتب عربي بس، والإنجليزي بيتترجم لوحده وقت الحفظ. السطر اللي ما اتغيرش بيفضل على ترجمته القديمة
const GLOS = [[/ڤيو بول|فيو بول/g, 'بإطلالة على حمام السباحة'], [/ڤيو|فيو/g, 'إطلالة على'], [/بروف خاص/g, 'مع سطح خاص'], [/(^|\s)(ب?ال)?روف(?=\s|$|[،.])/g, '$1$2سطح'], [/جاردن/g, 'حديقة'], [/ريسبشن/g, 'صالة'], [/ليفنج/g, 'صالة']];
async function trOne(s) {
  const q = GLOS.reduce((x, [a, b]) => x.replace(a, b), s); const c = new AbortController(); const tm = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch(`https://api.mymemory.translated.net/get?langpair=ar|en&q=${encodeURIComponent(q)}`, { signal: c.signal }); const j = await r.json(); const o = String(j?.responseData?.translatedText || '').trim();
    if (!r.ok || Number(j.responseStatus) !== 200 || j.quotaFinished === true || !o || /MYMEMORY|[\u0600-\u06FF]{3}/.test(o)) throw new Error('translate'); return o.charAt(0).toUpperCase() + o.slice(1); } finally { clearTimeout(tm); }
}
async function trLine(l) {
  if (!/[\u0600-\u06FF]/.test(l)) return l; const parts = ['']; // الخدمة بتاخد جمل قصيرة
  l.replace(/([.؟!])\s+/g, '$1\n').split('\n').forEach((p) => { const k = parts.length - 1; if ((parts[k] + p).length > 210 && parts[k]) parts.push(p); else parts[k] = `${parts[k]} ${p}`.trim(); });
  const out = []; for (const p of parts) out.push(await trOne(p.slice(0, 240))); return out.join(' ');
}
async function toEn(ar, oldAr, oldEn) {
  if (!ar) return null; if (ar === oldAr && oldEn) return oldEn;
  const A = ar.split('\n'); const B = (oldAr || '').split('\n'); const E = (oldEn || '').split('\n'); const same = B.length === E.length; const out = [];
  for (const l of A) { const k = same ? B.indexOf(l) : -1; out.push(!l.trim() ? '' : k >= 0 && E[k] ? E[k] : await trLine(l.trim())); }
  return out.join('\n');
}

// مميزات الشاليه: كل قسم تقدر تضيف فيه ميزة مش موجودة. اللي محارب ضافه (ترتيبه من ١٠٠) يقدر يمسحه
const FGRP = [['comfort', 'الراحة والترفيه'], ['kitchen', 'المطبخ'], ['sleep', 'النوم'], ['outdoor', 'برّه الشاليه'], ['safety', 'الأمان'], ['', 'حاجات تانية']];
const featLbl = (x, on) => `<label><input type="checkbox" name="feat" value="${x.id}" ${on ? 'checked' : ''}><span>${esc(x.name)}</span>${x.sort_order >= 100 ? `<button type="button" data-fdel="${x.id}" aria-label="امسح ${esc(x.name)}">×</button>` : ''}</label>`;
function wireFeats(main) {
  const save = async (box) => {
    const [ar] = $$('input', box.querySelector('.feat-n')); const name = ar.value.trim().replace(/\s+/g, ' '); if (name.length < 2) { ar.focus(); return toast('اكتب اسم الميزة', true); }
    const same = $$('[name="feat"]', main).find((i) => i.parentElement.querySelector('span').textContent.trim() === name);
    if (same) { same.checked = true; box.querySelector('.feat-n').remove(); same.parentElement.scrollIntoView({ block: 'center' }); return toast('الميزة دي موجودة، واتعلّم عليها'); }
    const name_en = await trLine(name).catch(() => null);
    const { data, error } = await sb.from('features').insert({ name, name_en, scope: 'chalet', grp: box.dataset.grp || null, icon: 'check', sort_order: 100 + ($$('[data-fdel]', main).length) }).select().single();
    if (error) return fail(error);
    box.querySelector('.checks').insertAdjacentHTML('beforeend', featLbl(data, true)); box.querySelector('.feat-n').remove(); toast('اتضافت واتعلّم عليها. دوس حفظ عشان تظهر');
  };
  main.addEventListener('click', async (e) => {
    const add = e.target.closest('[data-fadd]'); const ok = e.target.closest('[data-fok]'); const no = e.target.closest('[data-fno]'); const del = e.target.closest('[data-fdel]');
    if (add) { const box = add.closest('.feat-g'); if (!box.querySelector('.feat-n')) add.insertAdjacentHTML('beforebegin', '<div class="feat-n"><input maxlength="40" placeholder="اسم الميزة، مثال: تراس" aria-label="اسم الميزة"><div><button class="btn btn-dark" type="button" data-fok>أضف</button><button class="btn btn-outline" type="button" data-fno>إلغاء</button></div></div>'); box.querySelector('.feat-n input').focus(); }
    if (ok) { ok.disabled = true; await save(ok.closest('.feat-g')); ok.disabled = false; }
    if (no) no.closest('.feat-n').remove();
    if (del) { e.preventDefault(); const l = del.closest('label'); const nm = l.querySelector('span').textContent; const { count } = await sb.from('chalet_features').select('chalet_id', { count: 'exact', head: true }).eq('feature_id', del.dataset.fdel);
      if (!(await confirmBox('مسح الميزة؟', `«${nm}» هتتمسح من ${count ? `${num(count)} شاليه` : 'القايمة'}.`, 'امسح'))) return; const { error } = await sb.from('features').delete().eq('id', del.dataset.fdel); if (error) return fail(error); l.remove(); toast('اتمسحت'); }
  });
  main.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.feat-n')) { e.preventDefault(); save(e.target.closest('.feat-g')); } });
}
async function chaletForm(id) {
  const main = shell('chalets', '<div class="skeleton"></div>');
  const [{ data: villages }, { data: feats }, res] = await Promise.all([
    sb.from('villages').select('id, name').order('sort_order'),
    sb.from('features').select('*').eq('scope', 'chalet').order('sort_order'),
    id ? sb.from('chalets').select('*, chalet_features(feature_id)').eq('id', id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const { data: gplaces } = await sb.from('guide_places').select('id, name, dist_min, dist_by').eq('is_visible', true).order('sort_order');
  const [, ow] = res.data ? await Promise.all([withPriv(res.data), sb.from('owner_links').select('owner_name, owner_phone, unit_no, hk_mine, ask_brief').eq('chalet_id', res.data.id).maybeSingle()]) : [];
  if (ow?.error) return fail(ow.error); const ownP = ow?.data?.owner_phone || ''; const ownU = ow?.data?.unit_no || ''; const ownK = ow?.data?.hk_mine ?? null; const ownB = !!ow?.data?.ask_brief; const ownN = res.data?.owner_name || ow?.data?.owner_name || '';
  const c = res.data || { offer_type: 'rent', status: 'available', is_visible: true, gallery: [], chalet_features: [] };
  if (id && !res.data) { main.innerHTML = '<div class="empty">الشاليه ده مش موجود</div>'; return; }
  if (!villages?.length) { main.innerHTML = '<div class="empty">لازم تضيف قرية الأول. <a href="#/villages/new">إضافة قرية</a></div>'; return; }
  const has = new Set((c.chalet_features || []).map((x) => x.feature_id));
  const v = (k) => esc(c[k] ?? '');

  main.innerHTML = `
  <form id="f" novalidate>
    <div class="admin-top">
      <div><h1>${id ? `تعديل شاليه ${esc(c.code)}` : 'إضافة شاليه جديد'}</h1></div>
    </div>
    <div class="form-cols">
      <div class="col-main">
        <section class="box"><h2>البيانات الأساسية</h2>
          <div class="g2">
            <label class="field">القرية *<select name="village_id" required><option value="">اختار القرية</option>${villages.map((x) => `<option value="${x.id}" ${x.id === c.village_id || (!c.id && !c.village_id && /هاسياندا|Hacienda/i.test(x.name)) ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
            <label class="field">كود الشاليه *<input name="code" required placeholder="مثال: A-12" value="${v('code')}" dir="ltr" style="text-align:right"></label>
          </div>
          <label class="field">عنوان الشاليه في الموقع *<input name="title" required placeholder="مثال: شاليه غرفتين · أرضي بجاردن" value="${v('title')}"></label>
          <div class="field"><span>نوع العرض</span>
            <div class="radio-cards">
              <label><input type="radio" name="offer_type" value="rent" ${c.offer_type === 'rent' ? 'checked' : ''}> للإيجار</label>
              <label><input type="radio" name="offer_type" value="sale" ${c.offer_type === 'sale' ? 'checked' : ''}> للبيع</label>
            </div>
          </div>
        </section>
        <section class="box"><h2>بيانات المالك</h2><p class="hint">ليك إنت بس، مش بتظهر للعميل. أي رسالة للمالك بتتبعت بالبيانات دي.</p>
          <label class="field">اسم المالك<input name="owner_name" maxlength="80" value="${esc(ownN)}"></label>
          <label class="field">رقم واتساب المالك<input name="owner_phone" type="tel" inputmode="tel" dir="ltr" style="text-align:right" maxlength="20" value="${esc(ownP)}" placeholder="01xxxxxxxxx"></label>
          <label class="field">رقم الشاليه في القرية<input name="unit_no" maxlength="40" value="${esc(ownU)}"></label>
          <label class="field">رسالة «اسأل المالك»<select name="ask_brief"><option value="0">بتحية واسمه</option><option value="1"${ownB ? ' selected' : ''}>تفاصيل على طول من غير تحية</option></select></label>
          <label class="field">الهاوس كيبنج لمين؟<select name="hk_mine"><option value="">لسه ما اتحددش</option><option value="0"${ownK === false ? ' selected' : ''}>للمالك</option><option value="1"${ownK === true ? ' selected' : ''}>ليك إنت</option></select></label>
        </section>
        <section class="box"><h2>التقسيم والمواصفات</h2>
          <div class="g3">
            <label class="field">عدد الغرف<input type="number" min="0" name="rooms" value="${v('rooms')}"></label>
            <label class="field">عدد الحمامات<input type="number" min="0" name="bathrooms" value="${v('bathrooms')}"></label>
            <label class="field">المساحة (م²)<input type="number" min="1" name="area_m2" value="${v('area_m2')}"></label>
            <label class="field">الدور<select name="floor"><option value="">—</option>${opt(FLOORS, c.floor)}</select></label>
            <label class="field">الفيو<select name="view"><option value="">—</option>${opt(VIEWS, c.view)}</select></label>
            <label class="field">أقصى عدد أفراد<input type="number" min="1" name="max_guests" value="${v('max_guests')}"></label>
          </div>
        </section>
        <section class="box"><h2>السعر</h2>
          <div data-for="rent">
            <div class="g2">
              <label class="field">سعر الليلة – أيام الأسبوع (ج.م)<input type="number" min="0" name="price_night" value="${v('price_night')}"></label>
              <label class="field">سعر ليلة الخميس والجمعة (ج.م)<input type="number" min="0" name="weekend_price" value="${v('weekend_price')}" placeholder="لو فاضي = نفس السعر العادي"></label>
              <label class="field">هاوس كيبنج (ج.م) – مرة واحدة للحجز<input type="number" min="0" name="housekeeping_fee" value="${v('housekeeping_fee')}" placeholder="اختياري"></label>
              <label class="field">التأمين المسترد (ج.م)<input type="number" min="0" name="security_deposit" value="${v('security_deposit')}" placeholder="اختياري"></label>
              <label class="field">سعر الأسبوع (ج.م) – اختياري<input type="number" min="0" name="price_week" value="${v('price_week')}"></label>
            </div>
            <p class="hint" style="margin:8px 0 0">ليلة الخميس والجمعة بتتحسب تلقائي بالسعر بتاعها. الهاوس كيبنج بيتضاف على إجمالي الحجز، والتأمين بيظهر للعميل إنه مسترد لو مفيش تلف.</p>
          </div>
          <div class="g3" data-for="sale">
            <label class="field">السعر الإجمالي (ج.م)<input type="number" min="0" name="price_total" value="${v('price_total')}"></label>
            <label class="field">المقدم (ج.م)<input type="number" min="0" name="down_payment" value="${v('down_payment')}"></label>
            <label class="field">مدة التقسيط<input name="installment_period" placeholder="مثال: ٥ سنين أو كاش" value="${v('installment_period')}"></label>
          </div>
        </section>
        <section class="box"><h2>مميزات الشاليه</h2><p class="hint">أول ٦ مميزات بتظهر في صفحة الشاليه، والباقي في «كل المميزات».</p>
          ${FGRP.map(([g, l]) => `<div class="feat-g" data-grp="${g}"><h3 class="feat-gh">${l}</h3><div class="checks">${(feats || []).filter((x) => (x.grp || '') === g).map((x) => featLbl(x, has.has(x.id))).join('')}</div>
            <button class="feat-add" type="button" data-fadd>${PLUS} أضف ميزة</button></div>`).join('')}
          <div class="g2" style="margin-top:12px">
            <label class="field">السراير<input name="beds" value="${v('beds')}" placeholder="مثال: سرير ١٦٠ + سريرين ١٢٠ + كنبة سرير"></label>
          </div>
          <label class="switch" style="margin-top:8px"><span>الحيوانات الأليفة مسموحة</span><input type="checkbox" name="pets_allowed" ${c.pets_allowed ? 'checked' : ''}></label>
          <label class="switch" style="margin-top:8px"><span>فيلا (تظهر في قسم الفلل مهما كان عدد الغرف)</span><input type="checkbox" name="is_villa" ${c.is_villa ? 'checked' : ''}></label>
          <div class="field" data-for="rent" style="margin-top:14px"><span>طريقة الحجز</span>
            <div class="radio-cards">
              <label><input type="radio" name="booking_mode" value="calendar" ${c.booking_mode === 'ask' ? '' : 'checked'}> تقويم وحجز</label>
              <label><input type="radio" name="booking_mode" value="ask" ${c.booking_mode === 'ask' ? 'checked' : ''}> بتأكيدك</label>
            </div>
            <p class="hint" style="margin:0">«بتأكيدك»: العميل بيختار أيامه ويبعت الطلب، وإنت تتأكد من المالك وترد عليه. الويب سايت مش بيقول إن الشاليه متاح قبل ردك.</p>
          </div>
        </section>
        <section class="box"><h2>الأماكن القريبة</h2><p class="hint">جاهزة لوحدها في كل الشاليهات بنفس الأوقات، ومش محتاج تعمل حاجة هنا. لو وقت اتغير، عدّله مرة واحدة من <a href="#/guide">دليل القرية</a>.</p>
          <div class="np-l">${(gplaces || []).filter((g) => g.dist_min).map((g) => `<div><span>${esc(g.name)}</span><b>${num(g.dist_min)} ${g.dist_min <= 10 ? 'دقايق' : 'دقيقة'} ${g.dist_by === 'car' ? 'بالعربية' : 'مشي'}</b></div>`).join('')}</div></section>
        <section class="box"><label class="field" style="font-size:18px;font-weight:700">وصف الشاليه<textarea name="description" rows="5" placeholder="التشطيب، الفرش، القرب من البحر أو اللاجون...">${v('description')}</textarea></label></section>
        <details class="box en-d"><summary><span>النسخة الإنجليزي</span><small>بتتعمل لوحدها</small></summary><p class="hint">اكتب العربي بس. لما تحفظ، الإنجليزي بيتترجم لوحده ويظهر للي اختار English. لو كلمة مش عاجباك عدّلها هنا، وتعديلك بيفضل زي ما هو.</p>
          <label class="field">اسم الشاليه بالإنجليزي<input name="title_en" dir="ltr" value="${v('title_en')}" placeholder="Sea view villa"></label>
          <label class="field">الوصف بالإنجليزي<textarea name="description_en" dir="ltr" rows="4">${v('description_en')}</textarea></label>
            <label class="field">السراير بالإنجليزي<input name="beds_en" dir="ltr" value="${v('beds_en')}" placeholder="1 queen bed, 2 single beds, sofa bed"></label></details>
      </div>
      <div class="col-side">
        <section class="box"><h2>النشر</h2>
          <label class="field">الحالة<select name="status">${Object.entries(STATUS).map(([k, s]) => `<option value="${k}" ${k === c.status ? 'selected' : ''}>${s.label}</option>`).join('')}</select></label>
          <label class="switch"><span>ظاهر في الموقع<small>اقفله لو عايز تخفيه مؤقتًا</small></span><input type="checkbox" name="is_visible" ${c.is_visible ? 'checked' : ''}></label>
          <label class="switch"><span>اعرضه أول القايمة<small>بيظهر فوق باقي الشاليهات. الأحسن ٣ أو ٤ بس</small></span><input type="checkbox" name="featured" ${c.featured ? 'checked' : ''}></label>
          <button class="btn btn-gold btn-block" type="submit">حفظ الشاليه</button>
          <a class="btn btn-outline btn-block" href="#/chalets">إلغاء</a>
        </section>
        <section class="box"><h2>الصور والفيديو</h2><div id="imgs"></div></section>
      </div>
    </div>
  </form>`;
  wireFeats(main);
  const form = $('#f', main);
  const oldVids = Array.isArray(c.videos) ? c.videos : [];
  const imgs = imageManager($('#imgs', main), { images: [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i), videos: oldVids, folder: 'chalets' });
  const syncOffer = () => {
    const t = form.offer_type.value;
    $$('[data-for]', form).forEach((el) => { el.hidden = el.dataset.for !== t; });
  };
  $$('[name="offer_type"]', form).forEach((r) => r.addEventListener('change', syncOffer));
  syncOffer();

  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (!fd.get('village_id') || !sOrNull(fd.get('code')) || !sOrNull(fd.get('title'))) return toast('كمّل القرية والكود والعنوان', true);
    const rent = fd.get('offer_type') === 'rent';
    const list = imgs.list;
    const row = {
      village_id: fd.get('village_id'),
      code: sOrNull(fd.get('code')),
      title: sOrNull(fd.get('title')),
      offer_type: fd.get('offer_type'),
      rooms: nOrNull(fd.get('rooms')),
      bathrooms: nOrNull(fd.get('bathrooms')),
      area_m2: nOrNull(fd.get('area_m2')),
      floor: sOrNull(fd.get('floor')),
      view: sOrNull(fd.get('view')),
      max_guests: nOrNull(fd.get('max_guests')),
      price_night: rent ? nOrNull(fd.get('price_night')) : null,
      price_week: rent ? nOrNull(fd.get('price_week')) : null,
      weekend_price: rent ? nOrNull(fd.get('weekend_price')) : null,
      housekeeping_fee: rent ? nOrNull(fd.get('housekeeping_fee')) : null,
      security_deposit: rent ? nOrNull(fd.get('security_deposit')) : null,
      price_total: rent ? null : nOrNull(fd.get('price_total')),
      down_payment: rent ? null : nOrNull(fd.get('down_payment')),
      installment_period: rent ? null : sOrNull(fd.get('installment_period')),
      description: sOrNull(fd.get('description')),
      title_en: sOrNull(fd.get('title_en')), description_en: sOrNull(fd.get('description_en')),
      beds: sOrNull(fd.get('beds')), beds_en: sOrNull(fd.get('beds_en')), pets_allowed: !!form.pets_allowed?.checked, is_villa: !!form.is_villa?.checked, booking_mode: fd.get('booking_mode') === 'ask' ? 'ask' : 'calendar',
      status: fd.get('status'),
      is_visible: form.is_visible.checked,
      featured: form.featured.checked,
      cover_image: list[0] || null,
      gallery: list,
    };
    form.classList.add('busy');
    // الإنجليزي: لو محارب عدّله بإيده بيفضل زي ما كتبه، غير كده بيتترجم من العربي
    let trBad = false;
    for (const [k, e] of [['title', 'title_en'], ['description', 'description_en'], ['beds', 'beds_en']]) {
      if ((row[e] || '') !== (c[e] || '')) continue;
      try { row[e] = await toEn(row[k], c[k], c[e]); } catch { trBad = true; row[e] = row[k] === c[k] ? row[e] : null; }
    }
    try {
      try { row.videos = await imgs.saveVideos(); } catch (ve) { return void fail(ve, 'الفيديو ما اترفعش والشاليه ما اتحفظش. اتأكد من النت واحفظ تاني'); }
      let cid = id;
      if (id) { const { error } = await sb.from('chalets').update(row).eq('id', id); if (error) throw error; }
      else { const { data, error } = await sb.from('chalets').insert(row).select('id').single(); if (error) throw error; cid = data.id; }
      { const on = sOrNull(form.owner_name.value); const op = plainPhone(form.owner_phone.value) || null; const ou = sOrNull(form.unit_no.value); const hm = form.hk_mine.value === '' ? null : form.hk_mine.value === '1'; const ab = form.ask_brief.value === '1'; const { error: pe } = await savePriv(cid, { owner_name: on }); if (pe) throw pe;
        if (on !== (ownN || null) || op !== (ownP || null) || ou !== (ownU || null) || hm !== ownK || ab !== ownB) { const { error: oe } = await saveOwner(cid, { owner_name: on, owner_phone: op, unit_no: ou, hk_mine: hm, ask_brief: ab }); if (oe) throw oe; } }
      await dropVideos(oldVids.filter((o) => !row.videos.some((n) => n.url === o.url)));
      const chosen = fd.getAll('feat');
      const { error: d } = await sb.from('chalet_features').delete().eq('chalet_id', cid); if (d) throw d;
      if (chosen.length) { const { error: i } = await sb.from('chalet_features').insert(chosen.map((f) => ({ chalet_id: cid, feature_id: f }))); if (i) throw i; }
      toast(trBad ? 'اتحفظ. الترجمة الإنجليزي ما اتعملتش، احفظ تاني كمان شوية' : 'اتحفظ الشاليه');
      location.hash = '#/chalets';
    } catch (err) { fail(err); } finally { form.classList.remove('busy'); }
  };
}

// ============ القرى ============
async function villagesList() {
  const main = shell('villages', '<div class="skeleton"></div>');
  const { data: villages, error } = await sb.from('villages').select('*, chalets(id)').order('sort_order').order('created_at');
  if (error) return fail(error);
  main.innerHTML = `
    <div class="admin-top"><div><h1>القرى</h1><p>كل قرية بتظهر ككارت في الصفحة الرئيسية بالترتيب ده</p></div><a class="btn btn-gold" href="#/villages/new">+ إضافة قرية</a></div>
    <div class="table-wrap"><table><thead><tr><th>القرية</th><th class="hide-sm">الترتيب</th><th>الشاليهات</th><th>ظاهرة</th><th style="text-align:left">إجراءات</th></tr></thead><tbody id="rows">
    ${villages.length ? villages.map((v) => `<tr data-id="${v.id}">
      <td><div class="row-title">${v.cover_image ? `<img class="thumb" src="${esc(img(v.cover_image))}" alt="">` : '<span class="thumb"></span>'}<div><b>${esc(v.name)}</b><small style="font-family:inherit;direction:rtl">${esc(v.tagline || '')}</small></div></div></td>
      <td class="hide-sm">${num(v.sort_order)}</td>
      <td>${num(v.chalets?.length || 0)} شاليه</td>
      <td><label class="switch"><span class="sr-only">ظاهرة في الموقع</span><input type="checkbox" data-vis ${v.is_visible ? 'checked' : ''}></label></td>
      <td><div class="acts">
        <a class="icon-btn" href="#/villages/${v.id}" aria-label="تعديل" title="تعديل"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg></a>
        <a class="icon-btn" href="${ROOT}village.html?v=${encodeURIComponent(v.slug || v.id)}" target="_blank" rel="noopener" aria-label="معاينة" title="معاينة">${icon('eye')}</a>
        <button class="icon-btn danger" type="button" data-del aria-label="حذف" title="حذف"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>
      </div></td></tr>`).join('') : '<tr><td colspan="5"><div class="empty" style="border:0">لسه مفيش قرى — دوس «إضافة قرية»</div></td></tr>'}
    </tbody></table></div>`;
  const rows = $('#rows', main);
  rows.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-vis]')) return;
    const id = e.target.closest('tr').dataset.id;
    const { error: er } = await sb.from('villages').update({ is_visible: e.target.checked }).eq('id', id);
    if (er) { e.target.checked = !e.target.checked; return fail(er); }
    toast(e.target.checked ? 'القرية ظاهرة في الموقع' : 'القرية وشاليهاتها اتخفوا من الموقع');
  });
  rows.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-del]')) return;
    const id = e.target.closest('tr').dataset.id;
    const v = villages.find((x) => x.id === id);
    if (!(await confirmBox('حذف القرية؟', `هتتمسح «${v.name}» ومعاها ${v.chalets?.length || 0} شاليه نهائيًا. لو عايز تخفيها بس، اقفل «ظاهرة».`))) return;
    const { error: er } = await sb.from('villages').delete().eq('id', id);
    if (er) return fail(er);
    toast('اتمسحت القرية'); villagesList();
  });
}

const slugify = (s) => {
  const latin = String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-');
  return latin || `v-${Math.random().toString(36).slice(2, 8)}`;
};

async function villageForm(id) {
  const main = shell('villages', '<div class="skeleton"></div>');
  const [{ data: feats }, res] = await Promise.all([
    sb.from('features').select('*').eq('scope', 'village').order('sort_order'),
    id ? sb.from('villages').select('*, village_features(feature_id)').eq('id', id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (id && !res.data) { main.innerHTML = '<div class="empty">القرية دي مش موجودة</div>'; return; }
  const v = res.data || { is_visible: true, sort_order: 0, gallery: [], village_features: [] };
  const has = new Set((v.village_features || []).map((x) => x.feature_id));
  const val = (k) => esc(v[k] ?? '');
  const features = [...(feats || [])];

  main.innerHTML = `
  <form id="f" novalidate>
    <div class="admin-top"><div><h1>${id ? `تعديل ${esc(v.name)}` : 'إضافة قرية جديدة'}</h1></div></div>
    <div class="form-cols">
      <div class="col-main">
        <section class="box"><h2>بيانات القرية</h2>
          <div class="g2">
            <label class="field">اسم القرية *<input name="name" required value="${val('name')}" placeholder="مثال: لا هاسيندا"></label>
            <label class="field">سطر تعريفي قصير<input name="tagline" value="${val('tagline')}" placeholder="مثال: على البحر مباشرة"></label>
          </div>
          <label class="field">نبذة عن القرية<textarea name="description" rows="5" placeholder="طبيعة المكان، الشاطئ، الخدمات، ولمين مناسبة...">${val('description')}</textarea></label>
          <div class="g2">
            <label class="field">اسم القرية بالإنجليزي<input name="name_en" dir="ltr" value="${val('name_en')}" placeholder="La Hacienda"></label>
            <label class="field">السطر التعريفي بالإنجليزي<input name="tagline_en" dir="ltr" value="${val('tagline_en')}"></label>
          </div>
          <label class="field">النبذة بالإنجليزي<textarea name="description_en" dir="ltr" rows="4">${val('description_en')}</textarea></label>
          <div class="g2">
            <label class="field">رابط خرائط جوجل<input type="url" name="map_url" value="${val('map_url')}" dir="ltr" placeholder="https://maps.google.com/..."></label>
            <label class="field">رابط الصفحة (بالإنجليزي – اختياري)<input name="slug" value="${val('slug')}" dir="ltr" placeholder="la-hacienda"></label>
          </div>
        </section>
        <section class="box"><h2>مميزات القرية</h2><p class="hint">اختار اللي موجود في القرية دي بس، وهيظهر في صفحتها بأيقونات</p>
          <div class="checks" id="feats">${features.map((x) => `<label><input type="checkbox" name="feat" value="${x.id}" ${has.has(x.id) ? 'checked' : ''}>${esc(x.name)}</label>`).join('')}</div>
          <div style="display:flex;gap:10px;align-items:flex-end">
            <label class="field">ميزة مش في القائمة؟<input id="newfeat" placeholder="مثال: ممشى على البحر"></label>
            <button class="btn btn-outline" type="button" id="addfeat" style="min-height:46px">+ إضافة</button>
          </div>
        </section>
      </div>
      <div class="col-side">
        <section class="box"><h2>النشر</h2>
          <label class="field">ترتيب الظهور في الرئيسية<input type="number" name="sort_order" value="${val('sort_order')}"></label>
          <label class="switch"><span>ظاهرة في الموقع<small>القرية وكل شاليهاتها</small></span><input type="checkbox" name="is_visible" ${v.is_visible ? 'checked' : ''}></label>
          <button class="btn btn-gold btn-block" type="submit">حفظ القرية</button>
          <a class="btn btn-outline btn-block" href="#/villages">إلغاء</a>
        </section>
        <section class="box"><h2>الصور</h2><p class="hint">أول صورة بتظهر في كارت القرية في الرئيسية</p><div id="imgs"></div></section>
      </div>
    </div>
  </form>`;
  const form = $('#f', main);
  const imgs = imageManager($('#imgs', main), { images: [v.cover_image, ...(v.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i), folder: 'villages' });
  $('#addfeat', main).onclick = async () => {
    const name = sOrNull($('#newfeat', main).value);
    if (!name) return;
    const { data, error } = await sb.from('features').insert({ name, scope: 'village', icon: 'star', sort_order: features.length + 1 }).select().single();
    if (error) return fail(error);
    features.push(data);
    $('#feats', main).insertAdjacentHTML('beforeend', `<label><input type="checkbox" name="feat" value="${data.id}" checked>${esc(data.name)}</label>`);
    $('#newfeat', main).value = '';
    toast('اتضافت الميزة');
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = sOrNull(fd.get('name'));
    if (!name) return toast('اكتب اسم القرية', true);
    const list = imgs.list;
    const row = {
      name,
      tagline: sOrNull(fd.get('tagline')),
      name_en: sOrNull(fd.get('name_en')), tagline_en: sOrNull(fd.get('tagline_en')), description_en: sOrNull(fd.get('description_en')),
      description: sOrNull(fd.get('description')),
      map_url: sOrNull(fd.get('map_url')),
      slug: sOrNull(fd.get('slug')) ? slugify(fd.get('slug')) : (v.slug || slugify(name)),
      sort_order: nOrNull(fd.get('sort_order')) ?? 0,
      is_visible: form.is_visible.checked,
      cover_image: list[0] || null,
      gallery: list,
    };
    form.classList.add('busy');
    try {
      let vid = id;
      if (id) { const { error } = await sb.from('villages').update(row).eq('id', id); if (error) throw error; }
      else { const { data, error } = await sb.from('villages').insert(row).select('id').single(); if (error) throw error; vid = data.id; }
      const chosen = fd.getAll('feat');
      const { error: d } = await sb.from('village_features').delete().eq('village_id', vid); if (d) throw d;
      if (chosen.length) { const { error: i } = await sb.from('village_features').insert(chosen.map((f) => ({ village_id: vid, feature_id: f }))); if (i) throw i; }
      toast('اتحفظت القرية');
      location.hash = '#/villages';
    } catch (err) { fail(err); } finally { form.classList.remove('busy'); }
  };
}

// ============ دليل القرية (سول، الماركت، الصيدلية...) ============
// زرار «اطلب رأيه»: بيظهر بعد يوم المغادرة، وبيفتح واتساب العميل برسالة فيها لينك الرأي
function askRv(b) {
  const today = new Date().toISOString().slice(0, 10);
  if (b.status !== 'active' || !b.phone || !b.check_out || b.check_out > today) return '';
  let d = String(b.phone).replace(/\D/g, ''); if (d.startsWith('0')) d = `2${d}`;
  const link = new URL(b.chalet_id ? `index.html?chalet=${b.chalet_id}#review` : 'index.html#review', ROOT).href;
  const msg = `${String(b.tenant || '').startsWith('عميل واتساب') ? 'أهلًا بحضرتك' : `أهلًا ${b.tenant || ''}`}،\nنتمنى تكون استمتعت بإقامتك في لا هاسياندا.\nيسعدنا جدًا تشاركنا رأيك في دقيقة:\n${link}\n\nعقار مُحارب`;
  if (b.lang === 'en') return `<a class="ask-rv" data-askrv href="https://wa.me/${d}?text=${encodeURIComponent(`Hello${String(b.tenant || '').startsWith('عميل واتساب') ? '' : ` ${b.tenant || ''}`},\nWe hope you enjoyed your stay in La Hacienda.\nWe would love to hear your opinion, it takes one minute:\n${link}\n\nAqar Mohareb`)}" target="_blank" rel="noopener">${icon('star')} اطلب رأيه</a>`;
  return `<a class="ask-rv" data-askrv href="https://wa.me/${d}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${icon('star')} اطلب رأيه</a>`;
}

const rvBtn = (b) => askRv(b).replace('class="ask-rv"', 'class="btn btn-dark rv-b"');
async function guideList() {
  const main = shell('guide', '<div class="skeleton"></div>');
  const { data: list, error } = await sb.from('guide_places').select('*').order('sort_order');
  if (error) return fail(error);
  main.innerHTML = `
    <div class="admin-top"><div><h1>دليل القرية</h1><p>بيظهر للعميل من زرار «دليلك» فوق في الموقع. أي مكان مفيهوش بيانات بيظهرله «التفاصيل تُضاف قريبًا».</p></div><a class="btn btn-gold" href="#/guide/new">+ إضافة مكان</a></div>
    <div class="table-wrap"><table><thead><tr><th>المكان</th><th class="hide-sm">الرقم</th><th>ظاهر</th><th style="text-align:left">إجراءات</th></tr></thead><tbody id="rows">
    ${(list || []).map((g) => `<tr data-id="${g.id}">
      <td><div class="row-title">${g.photos?.[0] ? `<img class="thumb" src="${esc(img(g.photos[0]))}" alt="">` : '<span class="thumb"></span>'}<div><b>${esc(g.name)}</b><small style="font-family:inherit;direction:rtl">${esc(g.subtitle || '')}</small></div></div></td>
      <td class="hide-sm" dir="ltr" style="text-align:right">${esc(g.phone || g.whatsapp || '—')}</td>
      <td><label class="switch"><span class="sr-only">ظاهر</span><input type="checkbox" data-vis ${g.is_visible ? 'checked' : ''}></label></td>
      <td><div class="acts"><a class="icon-btn" href="#/guide/${g.id}" aria-label="تعديل" title="تعديل"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg></a>
        <button class="icon-btn danger" type="button" data-del aria-label="حذف" title="حذف"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div></td>
    </tr>`).join('') || '<tr><td colspan="4"><div class="empty" style="border:0">لسه مفيش أماكن</div></td></tr>'}
    </tbody></table></div>`;
  const rows = $('#rows', main);
  rows.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-vis]')) return;
    const { error: er } = await sb.from('guide_places').update({ is_visible: e.target.checked }).eq('id', e.target.closest('tr').dataset.id);
    if (er) { e.target.checked = !e.target.checked; return fail(er); }
    toast(e.target.checked ? 'ظاهر في الدليل' : 'اتخفى من الدليل');
  });
  rows.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-del]')) return;
    const id = e.target.closest('tr').dataset.id;
    const g = list.find((x) => x.id === id);
    if (!(await confirmBox('حذف المكان؟', `هيتمسح «${g.name}» من الدليل. لو عايز تخفيه بس، اقفل «ظاهر».`))) return;
    const { error: er } = await sb.from('guide_places').delete().eq('id', id);
    if (er) return fail(er);
    toast('اتمسح'); guideList();
  });
}

async function guideForm(id) {
  const main = shell('guide', '<div class="skeleton"></div>');
  const res = id ? await sb.from('guide_places').select('*').eq('id', id).maybeSingle() : { data: null };
  if (id && !res.data) { main.innerHTML = '<div class="empty">المكان ده مش موجود</div>'; return; }
  const g = res.data || { is_visible: true, sort_order: 0, photos: [], menu: [] };
  const val = (k) => esc(g[k] ?? '');
  main.innerHTML = `
  <form id="f" class="admin-form" novalidate>
    <div class="admin-top"><div><h1>${id ? `تعديل ${esc(g.name)}` : 'مكان جديد في الدليل'}</h1><p>الرقم والواتساب بيظهروا للعميل كزراير اتصال وواتساب.</p></div></div>
    <div class="form-grid">
      <div class="col-main">
        <section class="box"><h2>البيانات</h2>
          <div class="g2">
            <label class="field">الاسم *<input name="name" required value="${val('name')}" placeholder="مثال: سول"></label>
            <label class="field">سطر قصير<input name="subtitle" value="${val('subtitle')}" placeholder="مثال: كايت سيرف · كافيه · مطعم"></label>
            <label class="field">بعيد كام دقيقة؟<input type="number" inputmode="numeric" min="1" max="180" name="dist_min" value="${val('dist_min')}" placeholder="5"></label>
            <label class="field">مشي ولا بالعربية<select name="dist_by"><option value="walk">مشي</option><option value="car" ${g.dist_by === 'car' ? 'selected' : ''}>بالعربية</option></select></label>
            <label class="field">النوع (بيتجمع تحته في الدليل)<select name="kind">${[['food', 'مطاعم'], ['activity', 'أنشطة'], ['shop', 'تسوق'], ['service', 'خدمات']].map(([k, l]) => `<option value="${k}" ${(g.kind || 'service') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            <label class="field">رقم التليفون<input name="phone" dir="ltr" value="${val('phone')}" placeholder="01xxxxxxxxx"></label>
            <label class="field">رقم الواتساب<input name="whatsapp" dir="ltr" value="${val('whatsapp')}" placeholder="01xxxxxxxxx"></label>
          </div>
          <label class="field">التفاصيل والخدمات (كل سطر لوحده)<textarea name="description" rows="5" placeholder="مواعيد العمل، الخدمات، التوصيل...">${val('description')}</textarea></label>
          <label class="field">لينك الموقع على جوجل ماب<input name="map_url" dir="ltr" value="${val('map_url')}" placeholder="https://maps.google.com/..."></label>
          <label class="field">لينك الصفحة (إنستجرام أو موقعهم أو لينك الكيو آر)<input name="link" dir="ltr" value="${val('link')}" placeholder="https://..."></label>
        </section>
        <details class="box en-d"><summary><span>النسخة الإنجليزي</span></summary><p class="hint">بتظهر للي لغة جهازه إنجليزي أو اختار English بس. ولو فاضية بيظهر العربي.</p>
          <div class="g2">
            <label class="field">الاسم بالإنجليزي<input name="name_en" dir="ltr" value="${val('name_en')}"></label>
            <label class="field">السطر القصير بالإنجليزي<input name="subtitle_en" dir="ltr" value="${val('subtitle_en')}"></label>
          </div>
          <label class="field">التفاصيل بالإنجليزي<textarea name="description_en" dir="ltr" rows="4">${val('description_en')}</textarea></label>
        </details>
      </div>
      <div class="col-side">
        <section class="box"><h2>النشر</h2>
          <label class="field">الترتيب في الدليل<input type="number" name="sort_order" value="${val('sort_order')}"></label>
          <label class="switch"><span>ظاهر في الدليل</span><input type="checkbox" name="is_visible" ${g.is_visible ? 'checked' : ''}></label>
          <button class="btn btn-gold btn-block" type="submit">حفظ</button>
          <a class="btn btn-outline btn-block" href="#/guide">إلغاء</a>
        </section>
        <section class="box"><h2>اللوجو</h2><p class="hint">بيظهر في مربع المكان في الدليل بدل الأيقونة. يفضّل PNG بخلفية شفافة.</p><div id="lg"></div></section>
        <section class="box"><h2>الصور</h2><div id="ph"></div></section>
        <section class="box"><h2>المنيو</h2><p class="hint">صور صفحات المنيو، لو المكان مطعم أو كافيه</p><div id="mn"></div></section>
      </div>
    </div>
  </form>`;
  const lg = imageManager($('#lg', main), { images: g.logo ? [g.logo] : [], folder: 'guide', currentLabel: 'اللوجو' });
  const ph = imageManager($('#ph', main), { images: g.photos || [], folder: 'guide' });
  const mn = imageManager($('#mn', main), { images: g.menu || [], folder: 'guide', currentLabel: 'الأولى' });
  const form = $('#f', main);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const name = sOrNull(fd.get('name'));
    if (!name) return toast('اكتب اسم المكان', true);
    const row = {
      name, subtitle: sOrNull(fd.get('subtitle')), description: sOrNull(fd.get('description')), dist_min: nOrNull(fd.get('dist_min')) || null, dist_by: fd.get('dist_by') === 'car' ? 'car' : 'walk',
      name_en: sOrNull(fd.get('name_en')), subtitle_en: sOrNull(fd.get('subtitle_en')), description_en: sOrNull(fd.get('description_en')),
      phone: sOrNull(fd.get('phone')), whatsapp: sOrNull(fd.get('whatsapp')), map_url: sOrNull(fd.get('map_url')), link: sOrNull(fd.get('link')),
      kind: fd.get('kind') || 'service',
      logo: lg.list[0] || null,
      sort_order: nOrNull(fd.get('sort_order')) ?? 0, is_visible: form.is_visible.checked,
      photos: ph.list, menu: mn.list,
    };
    form.classList.add('busy');
    try {
      const q = id ? sb.from('guide_places').update(row).eq('id', id) : sb.from('guide_places').insert(row);
      const { error } = await q; if (error) throw error;
      toast('اتحفظ'); location.hash = '#/guide';
    } catch (err) { fail(err); } finally { form.classList.remove('busy'); }
  };
}

// لو اتلصقت رسالة البوت كلها، ناخد الـ apikey بس
const cleanKey = (v) => { const t = String(v || '').trim(); if (!t) return null; const m = t.match(/apikey[=:\s]+([A-Za-z0-9]+)/i) || t.match(/(\d{5,})/); return m ? m[1] : t; };

// ============ شكل الموقع والمقاسات ============
const TH_DEF = { gold: '#C9A96A', goldDark: '#8A6D35', btn: '#B8955A', ink: '#1A1A1A', bg: '#FAF9F6', heroText: '#1F2A2E', barBg: '#1A1A1A',
  fs: 1, heroH: 388, heroHD: 540, heroOv: 0.93, h1: 32, h1D: 52, vcH: 150, vcHD: 220, vcCols: 2, vcColsD: 4, galH: 260, galHD: 420, r: 14, cardR: 12, wrapW: 1080 };
const TH_GROUPS = [
  ['الألوان', [
    ['gold', 'اللون الدهبي الأساسي', 'color'], ['goldDark', 'الدهبي الغامق (الروابط)', 'color'], ['btn', 'لون زرار البحث', 'color'],
    ['ink', 'لون النص والأزرار السودا', 'color'], ['bg', 'لون خلفية الموقع', 'color'], ['heroText', 'لون عنوان الواجهة', 'color'], ['barBg', 'لون الشريط العلوي (الصفحات الداخلية)', 'color'],
  ]],
  ['الخط والمساحة', [
    ['fs', 'حجم الخط في الموقع كله', 'range', 0.85, 1.3, 0.05, 'x'], ['wrapW', 'أقصى عرض للمحتوى على الكمبيوتر', 'range', 900, 1400, 20, 'px'],
    ['r', 'استدارة الكروت والصناديق', 'range', 0, 28, 1, 'px'], ['cardR', 'استدارة كروت القرى', 'range', 0, 28, 1, 'px'],
  ]],
  ['الواجهة (أول الصفحة الرئيسية)', [
    ['heroH', 'ارتفاع الواجهة – موبايل', 'range', 300, 700, 10, 'px'], ['heroHD', 'ارتفاع الواجهة – كمبيوتر', 'range', 400, 900, 10, 'px'],
    ['h1', 'حجم العنوان – موبايل', 'range', 22, 48, 1, 'px'], ['h1D', 'حجم العنوان – كمبيوتر', 'range', 32, 80, 1, 'px'],
    ['heroOv', 'قوة التدرج الفاتح فوق الصورة', 'range', 0, 1, 0.05, '%'],
  ]],
  ['كروت القرى', [
    ['vcH', 'ارتفاع الكارت – موبايل', 'range', 110, 320, 5, 'px'], ['vcHD', 'ارتفاع الكارت – كمبيوتر', 'range', 150, 420, 5, 'px'],
    ['vcCols', 'عدد الأعمدة – موبايل', 'range', 1, 3, 1, ''], ['vcColsD', 'عدد الأعمدة – كمبيوتر', 'range', 2, 6, 1, ''],
  ]],
  ['صفحة الشاليه', [
    ['galH', 'ارتفاع الصور – موبايل', 'range', 180, 520, 10, 'px'], ['galHD', 'ارتفاع الصور – كمبيوتر', 'range', 280, 700, 10, 'px'],
  ]],
];
const TX_LABELS = { cancelPolicy: 'سياسة الإلغاء (بتظهر في صفحة الشاليه وطلب الحجز)', quietHours: 'ساعات الهدوء',   footerTitle: 'عنوان الفوتر', checkin: 'ميعاد الدخول', checkout: 'ميعاد المغادرة',
  depositNote: 'ملاحظة التأمين المسترد', seasonNote: 'ملاحظة أسعار الويك إند والمواسم', requestNote: 'الرسالة تحت طلب الحجز',
  navHome: 'القايمة: الرئيسية', navBook: 'القايمة: احجز شاليه', navContact: 'القايمة: تواصل معنا',
  copyright: 'اسم حقوق النشر في الفوتر', btnRequest: 'زرار طلب الحجز', btnViewing: 'زرار طلب المعاينة', };
const SH_LABELS = { socials: 'أيقونات السوشيال والتواصل في الفوتر', share: 'زرار مشاركة الشاليه', thumbs: 'الصور الصغيرة تحت معرض الصور', autoplay: 'حركة الصور التلقائية' };

async function appearanceView() {
  const main = shell('appearance', '<div class="skeleton"></div>');
  const { data: s, error } = await sb.from('site_settings').select('theme').eq('id', 1).single();
  if (error) return fail(error);
  let th = s.theme && typeof s.theme === 'object' ? JSON.parse(JSON.stringify(s.theme)) : {};
  th.texts = th.texts || {}; th.show = th.show || {}; th.brand = th.brand || {}; th.seo = th.seo || {};
  th.rules = { ...RULE_DEFAULTS, ...(th.rules || {}) };
  let units = (Array.isArray(th.units) && th.units.length ? th.units : UNIT_DEFAULTS).map((u) => ({ rooms: u.rooms, name: u.name, guests: u.guests || '' }));
  const cur = (k) => (th[k] ?? TH_DEF[k]);
  const fmt = (v, u) => (u === 'x' ? `${Math.round(v * 100)}%` : u === '%' ? `${Math.round(v * 100)}%` : `${v}${u}`);
  const field = ([k, label, type, min, max, step, u]) => type === 'color'
    ? `<label class="field th-field">${label}<span class="th-color"><input type="color" data-k="${k}" value="${esc(cur(k))}"><code>${esc(cur(k))}</code></span></label>`
    : `<label class="field th-field">${label} <b class="th-val" data-v="${k}">${fmt(cur(k), u)}</b><input type="range" data-k="${k}" data-u="${u}" min="${min}" max="${max}" step="${step}" value="${cur(k)}"></label>`;
  main.innerHTML = `
  <div class="admin-top"><div><h1>إعدادات متقدمة</h1><p>التغيير بيظهر في المعاينة، ومش بينزل للناس غير لما تحفظ.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-outline" type="button" id="th-reset">رجوع للشكل الافتراضي</button></div></div>
  <div class="th-layout">
    <div class="th-form">
      <p class="hint" style="margin:0 2px 4px">ألوان الويب سايت وخطوطه ثابتة على هوية عقار مُحارب، علشان الشكل يفضل واحد في كل الصفحات.</p>
      ${TH_GROUPS.filter(([g]) => !['الألوان', 'الواجهة (أول الصفحة الرئيسية)', 'كروت القرى'].includes(g)).map(([g, fs]) => `<section class="box"><h2>${g}</h2><div class="g2">${fs.map(field).join('')}</div></section>`).join('')}

      <section class="box"><h2>الهوية</h2>
        <div class="g2">
          <div class="field">اللوجو (يفضّل PNG بخلفية شفافة)<div class="th-img" data-img="brand.logo"></div></div>
          <div class="field">أيقونة تاب المتصفح (مربعة)<div class="th-img" data-img="brand.favicon"></div></div>
          <label class="field">اسم الويب سايت<input data-g="brand.name" value="${esc(th.brand.name || '')}" placeholder="عقار محارب"></label>
          <label class="field">الاسم بالإنجليزي<input data-g="brand.latin" value="${esc(th.brand.latin || '')}" placeholder="AQAR MOHAREB" dir="ltr"></label>
        </div></section>
      <section class="box"><h2>الويب سايت بيعرض إيه؟</h2><p class="hint">اختار قرية واحدة والويب سايت كله يبقى ليها بس. القرى التانية بتستخبى ومش بتتمسح، وترجع بمجرد ما تختار "كل القرى".</p>
        <label class="field">الويب سايت يعرض<select id="th-focus"><option value="">كل القرى</option></select></label></section>
      <section class="box"><h2>جوجل والمشاركة</h2><p class="hint">ده اللي بيظهر في نتايج جوجل ولما حد يشارك لينك الويب سايت.</p>
        <div class="g2">
          <label class="field">عنوان الويب سايت في جوجل<input data-g="seo.title" maxlength="70" value="${esc(th.seo.title || '')}" placeholder="عقار محارب | شاليهات للبيع والإيجار"></label>
          <div class="field">صورة المشاركة (1200×630 أفضل)<div class="th-img" data-img="seo.image"></div></div>
          <label class="field" style="grid-column:1/-1">وصف الويب سايت في جوجل<textarea data-g="seo.description" rows="2" maxlength="170" placeholder="اختار قريتك وشاليهك، وشوف الأيام المتاحة واحجز بسهولة.">${esc(th.seo.description || '')}</textarea></label>
        </div></section>
      <section class="box"><h2>قواعد الحجز</h2>
        <div class="field">أيام الويك إند (الليلة دي بتتحسب بسعر الويك إند)
          <div class="checks">${[6, 0, 1, 2, 3, 4, 5].map((d) => `<label><input type="checkbox" data-wk="${d}" ${th.rules.weekend.includes(d) ? 'checked' : ''}>ليلة ${DAY_NAMES[d]}</label>`).join('')}</div></div>
        <div class="g3">
          <label class="field">أقل عدد ليالي<input type="number" min="1" max="30" data-r="minNights" value="${th.rules.minNights}"></label>
          <label class="field">أقصى عدد ليالي<input type="number" min="1" max="365" data-r="maxNights" value="${th.rules.maxNights}"></label>
          <label class="field">الحجز متاح لحد كام يوم قدام<input type="number" min="30" max="730" data-r="windowDays" value="${th.rules.windowDays}"></label>
        </div></section>
      <section class="box"><h2>أنواع الوحدات</h2><p class="hint">بتظهر للعميل في خطوة اختيار نوع الوحدة. آخر نوع (أكبر عدد غرف) بيجيب كمان الشاليهات اللي غرفها أكتر منه.</p>
        <div id="units"></div><div><button class="btn btn-outline" type="button" id="unit-add">+ إضافة نوع</button></div></section>
      <section class="box"><h2>النصوص والمواعيد والسياسات</h2><p class="hint">اللي تسيبه فاضي بيرجع للنص الافتراضي.</p>
        <div class="g2">${Object.entries(TX_LABELS).map(([k, l]) => `<label class="field">${l}<input data-t="${k}" value="${esc(th.texts[k] || '')}" placeholder="${esc(TEXT_DEFAULTS[k])}"></label>`).join('')}</div>
        <label class="field" style="margin-top:12px">تعليمات الإقامة (بتظهر في صفحة الشاليه وطلب الحجز — كل تعليمة في سطر)<textarea data-t="houseRules" rows="6">${esc(th.texts.houseRules || '')}</textarea></label></section>
      <section class="box"><h2>إظهار وإخفاء</h2>
        <div class="checks">${Object.entries(SH_LABELS).map(([k, l]) => `<label><input type="checkbox" data-s="${k}" ${(th.show[k] ?? SHOW_DEFAULTS[k]) ? 'checked' : ''}>${l}</label>`).join('')}</div></section>
      <div class="save-bar"><button class="btn btn-dark" type="button" id="th-save">حفظ ونشر</button></div>
    </div>
    <aside class="th-preview">
      <div class="th-prev-bar"><select id="th-page"><option value="index.html">الرئيسية</option><option value="__chalet">صفحة شاليه</option></select>
        <div class="th-dev"><button type="button" data-w="390" aria-pressed="true">موبايل</button><button type="button" data-w="1200">كمبيوتر</button></div></div>
      <div class="th-frame-wrap"><iframe id="th-frame" title="معاينة الويب سايت" src="${ROOT}index.html?preview=1"></iframe></div>
    </aside>
  </div>`;
  { const f = $('.th-form', main); const by = (x) => $$('section.box', f).find((s) => s.querySelector('h2')?.textContent.includes(x)); ['قواعد الحجز', 'النصوص'].reverse().forEach((x) => { const s = by(x); if (s) f.querySelector('.hint').after(s); }); foldBoxes(f, -1); }
  const frame = $('#th-frame', main);
  const push = () => { try { frame.contentWindow.__applyTheme && frame.contentWindow.__applyTheme(th); } catch { /* */ } };
  frame.addEventListener('load', () => setTimeout(push, 400));
  const getP = (path) => path.split('.').reduce((o, k) => (o || {})[k], th);
  const setP = (path, v) => { const [a, b] = path.split('.'); th[a] = th[a] || {}; if (v === '' || v == null) delete th[a][b]; else th[a][b] = v; };
  const drawImg = (el) => {
    const path = el.dataset.img; const u = getP(path);
    el.innerHTML = `${u ? `<img src="${esc(img(u))}" alt="">` : '<span class="muted">مفيش صورة — بيستخدم الافتراضي</span>'}
      <span class="th-img-btns"><label class="btn btn-outline btn-sm">رفع صورة<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>${u ? '<button class="btn btn-outline btn-sm" type="button" data-rm>شيل</button>' : ''}</span>`;
    $('input', el).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      el.querySelector('label').firstChild.textContent = 'بيرفع...';
      try { setP(path, await upload(f, 'site')); sync(); push(); } catch (er) { fail(er, 'الصورة ماترفعتش'); }
      drawImg(el);
    };
    const rm = $('[data-rm]', el); if (rm) rm.onclick = () => { setP(path, ''); sync(); push(); drawImg(el); };
  };
  main.querySelectorAll('[data-img]').forEach(drawImg);
  const unitsEl = $('#units', main);
  const drawUnits = () => {
    unitsEl.innerHTML = `<div class="units-head"><span>عدد الغرف</span><span>الاسم اللي بيظهر</span><span>عدد الأفراد (وصف)</span><span></span></div>` + units.map((u, i) => `
      <div class="unit-row" data-i="${i}"><input type="number" min="0" max="20" data-u="rooms" value="${u.rooms}" title="٠ = استوديو">
        <input data-u="name" value="${esc(u.name)}" placeholder="مثال: غرفتين"><input data-u="guests" value="${esc(u.guests)}" placeholder="من ٤ لـ ٦ أفراد">
        <button class="btn btn-outline btn-sm" type="button" data-unit-del aria-label="حذف">✕</button></div>`).join('');
  };
  const syncUnits = () => { th.units = units.filter((u) => String(u.name).trim()).map((u) => ({ rooms: Number(u.rooms) || 0, name: u.name.trim(), guests: (u.guests || '').trim() })).sort((a, b) => a.rooms - b.rooms); sync(); };
  drawUnits();
  unitsEl.addEventListener('input', (e) => { const row = e.target.closest('[data-i]'); if (!row || !e.target.dataset.u) return; units[Number(row.dataset.i)][e.target.dataset.u] = e.target.value; syncUnits(); });
  unitsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-unit-del]'); if (!b) return; units.splice(Number(b.closest('[data-i]').dataset.i), 1); drawUnits(); syncUnits(); });
  $('#unit-add', main).addEventListener('click', () => { const mx = units.reduce((m, u) => Math.max(m, Number(u.rooms) || 0), -1); units.push({ rooms: mx + 1, name: '', guests: '' }); drawUnits(); });
  main.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.g) { setP(el.dataset.g, el.value.trim()); sync(); }
    if (el.dataset.r) { th.rules[el.dataset.r] = Math.max(1, Number(el.value) || 1); sync(); }
    if (el.dataset.wk !== undefined) { th.rules.weekend = [...main.querySelectorAll('[data-wk]')].filter((x) => x.checked).map((x) => Number(x.dataset.wk)); sync(); }
  });
  main.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.k) {
      const k = el.dataset.k;
      th[k] = el.type === 'color' ? el.value : Number(el.value);
      if (el.type === 'color') el.nextElementSibling.textContent = el.value;
      else $(`[data-v="${k}"]`, main).textContent = fmt(Number(el.value), el.dataset.u);
      push();
    }
    if (el.dataset.t) { const v = el.value.trim(); if (v) th.texts[el.dataset.t] = v; else delete th.texts[el.dataset.t]; }
    if (el.dataset.s) th.show[el.dataset.s] = el.checked;
  });
  main.addEventListener('change', (e) => { if (e.target.dataset.t || e.target.dataset.s) { const p = frame.src; frame.src = 'about:blank'; frame.src = p; } });
  // نخزن التغييرات مؤقتًا علشان المعاينة تقرأها بعد إعادة التحميل
  const sync = () => { try { localStorage.setItem('aqar-theme-preview', JSON.stringify(th)); } catch { /* */ } };
  main.addEventListener('input', sync); sync();
  $('#th-page', main).addEventListener('change', async (e) => {
    let u = e.target.value;
    if (u === '__chalet') { const { data } = await sb.from('chalets').select('id').eq('is_visible', true).limit(1); u = data && data[0] ? `chalet.html?id=${data[0].id}` : 'index.html'; }
    frame.src = ROOT + u + (u.includes('?') ? '&' : '?') + 'preview=1';
  });
  main.querySelectorAll('.th-dev button').forEach((b) => b.addEventListener('click', () => {
    main.querySelectorAll('.th-dev button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    main.querySelector('.th-frame-wrap').style.setProperty('--fw', `${b.dataset.w}px`);
    main.querySelector('.th-frame-wrap').classList.toggle('desk', b.dataset.w !== '390');
  }));
  {
    const fs = $('#th-focus', main);
    const { data: vs } = await sb.from('villages').select('id, name').order('sort_order');
    fs.insertAdjacentHTML('beforeend', (vs || []).map((v) => `<option value="${v.id}">${esc(v.name)} بس</option>`).join(''));
    fs.value = th.focus || '';
    fs.addEventListener('change', async () => {
      if (fs.value) th.focus = fs.value; else delete th.focus;
      const { data: c } = await sb.from('site_settings').select('theme').eq('id', 1).single();
      const t2 = { ...(c?.theme || {}) }; if (fs.value) t2.focus = fs.value; else delete t2.focus;
      const { error: er } = await sb.from('site_settings').update({ theme: t2 }).eq('id', 1);
      if (er) return fail(er);
      toast(fs.value ? 'الويب سايت بقى للقرية دي بس' : 'رجعت كل القرى');
    });
  }
  $('#th-reset', main).addEventListener('click', () => {
    if (!window.confirm('ترجّع كل الألوان والمقاسات والنصوص للشكل الافتراضي؟ (مش هيتنشر غير لما تضغط حفظ)')) return;
    th = { texts: {}, show: {}, ...(th.focus ? { focus: th.focus } : {}), ...(th.ledger ? { ledger: th.ledger } : {}) }; sync(); appearanceViewReset(main, th, push);
  });
  $('#th-save', main).addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    const clean = { ...th };
    Object.keys(TH_DEF).forEach((k) => { if (clean[k] === TH_DEF[k]) delete clean[k]; });
    const { error: er } = await sb.from('site_settings').update({ theme: clean }).eq('id', 1);
    b.disabled = false;
    if (er) return fail(er);
    toast('اتحفظ واتنشر على الويب سايت');
  });
}
function appearanceViewReset(main, th, push) {
  main.querySelectorAll('[data-k]').forEach((el) => { const k = el.dataset.k; el.value = TH_DEF[k]; el.dispatchEvent(new Event('input', { bubbles: true })); });
  main.querySelectorAll('[data-t]').forEach((el) => { el.value = ''; });
  main.querySelectorAll('[data-s]').forEach((el) => { el.checked = SHOW_DEFAULTS[el.dataset.s]; });
  Object.keys(TH_DEF).forEach((k) => delete th[k]); th.texts = {}; th.show = {}; th.brand = {}; th.seo = {}; th.rules = { ...RULE_DEFAULTS }; delete th.units;
  main.querySelectorAll('[data-g]').forEach((el) => { el.value = ''; });
  main.querySelectorAll('[data-wk]').forEach((el) => { el.checked = RULE_DEFAULTS.weekend.includes(Number(el.dataset.wk)); });
  main.querySelectorAll('[data-r]').forEach((el) => { el.value = RULE_DEFAULTS[el.dataset.r]; });
  main.querySelectorAll('[data-img]').forEach((el) => { el.innerHTML = '<span class="muted">اتشالت — اعمل تحديث للصفحة بعد الحفظ</span>'; });
  push();
}

// ============ إعدادات الويب سايت ============
async function settingsView() {
  const main = shell('settings', '<div class="skeleton"></div>');
  const { data: s, error } = await sb.from('site_settings').select('*').eq('id', 1).single();
  if (error) return fail(error);
  const { data: nt } = await sb.from('admin_notify').select('*').eq('id', 1).maybeSingle();
  const nv = (k) => esc((nt || {})[k] ?? '');
  const val = (k) => esc(s[k] ?? '');
  main.innerHTML = `
  <form id="f">
    <div class="admin-top"><div><h1>الصفحة الرئيسية والتواصل</h1><p>افتح الجزء اللي عايزه، عدّل، واحفظ.</p></div></div>
    <div style="display:flex;flex-direction:column;gap:20px">
      <section class="box"><h2>الصورة الكبيرة والعنوان</h2><p class="hint">أول حاجة العميل بيشوفها. التغيير بيوصل للويب سايت خلال دقايق.</p>
        <div class="form-cols">
          <div class="col-main"><label class="switch"><span>لون سادة بدل الصورة<small>اقفله لو عايز الصورة المختارة تحت تظهر في الواجهة</small></span><input type="checkbox" name="hero_plain" ${s.hero_plain ? 'checked' : ''}></label><div id="imgs"></div></div>
          <div class="col-main">
            <label class="field">العنوان الرئيسي<input name="hero_title" value="${val('hero_title')}"></label>
          </div>
        </div>
      </section>
      <section class="box"><h2>قسم «مين محارب»</h2><p class="hint">بيظهر لما العميل يدوس على «مين مُحارب؟»</p>
        <div class="form-cols">
          <div class="col-main"><div class="hint" style="margin-bottom:6px">صورتك (مربعة أحسن)</div><div id="about-img"></div></div>
          <div class="col-main">
            <label class="field">الكلام عنك<textarea name="about_text" rows="6" placeholder="عرّف الزبون بيك وبخبرتك في راس سدر…">${val('about_text')}</textarea></label>
          </div>
        </div>
      </section>
      <section class="box"><h2>بيانات التواصل</h2>
        <div class="g3">
          <label class="field">رقم التليفون<input type="tel" name="phone" value="${val('phone')}" dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx"></label>
          <label class="field">رقم الواتساب<input type="tel" name="whatsapp" value="${val('whatsapp')}" dir="ltr" style="text-align:right" placeholder="01xxxxxxxxx"></label>
          <label class="field">العنوان<input name="address" value="${val('address')}"></label>
        </div>
        <label class="field">رسالة الواتساب الجاهزة<input name="whatsapp_message" value="${val('whatsapp_message')}"></label>
        <p class="hint" style="margin:0">{code} بيتبدل بكود الشاليه، و{village} باسم القرية.</p>
      </section>
      <section class="box"><h2>السوشيال ميديا</h2>
        <p class="hint" style="margin:0">حط لينك كل حساب كامل (بيبدأ بـ https://) — اللي تسيبه فاضي مش هيظهر في الويب سايت.</p>
        <div class="g3">
          <label class="field">فيسبوك<input type="url" name="facebook" value="${val('facebook')}" dir="ltr" placeholder="https://facebook.com/..."></label>
          <label class="field">إنستجرام<input type="url" name="instagram" value="${val('instagram')}" dir="ltr" placeholder="https://instagram.com/..."></label>
          <label class="field">تيك توك<input type="url" name="tiktok" value="${val('tiktok')}" dir="ltr" placeholder="https://tiktok.com/@..."></label>
        </div>
      </section>
      <section class="box"><h2>تنبيهات الواتساب ليك</h2>
        <p class="hint" style="margin:0;line-height:1.9">أول ما عميل يبعت طلب حجز من الويب سايت، هتوصلك رسالة واتساب فيها كل التفاصيل.<br>
          <b>التفعيل مرة واحدة:</b> ١) سجّل الرقم <b dir="ltr">+34 684 728 023</b> على موبايلك. ٢) ابعتله على واتساب الرسالة دي بالظبط: <b dir="ltr">I allow callmebot to send me messages</b> ٣) هيرد عليك خلال دقيقتين بـ <b>apikey</b> — حطه هنا مع رقمك واضغط حفظ.</p>
        <div class="g3">
          <label class="field">رقم الواتساب اللي يوصله الإشعار<input type="tel" name="wa_phone" value="${nv('wa_phone')}" dir="ltr" style="text-align:right" placeholder="+2010xxxxxxxx"></label>
          <label class="field">الـ apikey<input name="wa_apikey" value="${nv('wa_apikey')}" dir="ltr" style="text-align:right" placeholder="123456" autocomplete="off"></label>
          <label class="field" style="justify-content:flex-end"><span style="display:flex;align-items:center;gap:8px;min-height:48px"><input type="checkbox" name="wa_enabled" style="width:20px;height:20px;min-height:0;padding:0;accent-color:#8A6D35" ${!nt || nt.enabled ? 'checked' : ''}> الإشعارات شغالة</span></label>
        </div>
        <div><button class="btn btn-outline" type="button" id="wa-test">ابعت رسالة تجربة</button></div>
      </section>
    </div>
    <div class="save-bar"><button class="btn btn-dark" type="submit">حفظ التغييرات</button></div>
  </form>`;
  { const cb = document.createElement('div'); cb.className = 'box code-box'; cb.innerHTML = '<h2>كود الدخول للوحة</h2><p class="hint" style="margin:0">لحظة واحدة</p>'; main.append(cb); codeBox(cb); }
  const heroList = [...new Set([s.hero_image, ...(s.hero_images || [])].filter(Boolean))];
  const imgs = imageManager($('#imgs', main), { images: heroList, folder: 'hero', current: s.hero_image, currentLabel: 'ظاهرة الآن', pickMode: true });
  const aboutImg = imageManager($('#about-img', main), { images: s.about_photo ? [s.about_photo] : [], folder: 'about' });
  foldBoxes(main);
  const form = $('#f', main);
  $('#wa-test', main).addEventListener('click', async () => {
    const { error: te } = await sb.rpc('test_admin_wa');
    if (te) return fail(te);
    toast('اتبعتت رسالة التجربة — لو ما وصلتش خلال دقيقة اتأكد إنك ضغطت حفظ والرقم والـ apikey صح');
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const row = { hero_image: imgs.current, hero_images: imgs.list, hero_plain: form.hero_plain.checked };
    ['hero_title', 'phone', 'whatsapp', 'address', 'whatsapp_message', 'facebook', 'instagram', 'tiktok', 'about_text'].forEach((k) => { row[k] = sOrNull(fd.get(k)); });
    row.about_photo = aboutImg.list[0] || null;
    form.classList.add('busy');
    const { error: er } = await sb.from('site_settings').update(row).eq('id', 1);
    let ph = sOrNull(fd.get('wa_phone'));
    if (ph) { ph = ph.replace(/[^\d+]/g, ''); if (ph.startsWith('00')) ph = '+' + ph.slice(2); if (ph.startsWith('0')) ph = '+2' + ph; if (!ph.startsWith('+')) ph = '+' + ph; }
    const { error: er2 } = await sb.from('admin_notify').upsert({ id: 1, wa_phone: ph, wa_apikey: cleanKey(fd.get('wa_apikey')), enabled: !!fd.get('wa_enabled'), updated_at: new Date().toISOString() });
    form.classList.remove('busy');
    if (er) return fail(er);
    if (er2) return fail(er2);
    toast('اتحفظت الإعدادات');
  };
}


// ============ طلبات الحجز ============
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const dstr = (s) => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${num(d)} ${MONTHS_AR[m - 1]}`; };
const nights = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const waNum = (n) => { let d = String(n || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '2' + d; return d; };
const RS = { pending: ['جديد', 'badge-warn'], accepted: ['مؤكد', 'badge-ok'], rejected: ['ملغي', 'badge-off'] };
const PLUS = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const newBtn = `<button class="btn btn-dark" type="button" data-newbk>${PLUS} حجز جديد</button>`;

// «أهلًا أستاذ أحمد» ، ولو العميل من غير اسم: «أهلًا بحضرتك»
// العربون = أغلى ليلة (زي حساب الشيت)
const nightDeposit = (c, a, b) => { let m = 0; for (let d = a; d < b; d = addDays(d, 1)) { const w = new Date(d + 'T00:00:00').getDay(); m = Math.max(m, Number((w === 4 || w === 5) && c?.weekend_price ? c.weekend_price : c?.price_night) || 0); } return m; };

// نافذة صغيرة فيها فورم. بترجّع الفورم لما يتحفظ، أو null
function formBox(html, onReady) {
  const d = document.createElement('dialog'); d.className = 'olink-dlg inq-dlg';
  d.innerHTML = `<form method="dialog">${html}</form>`; document.body.append(d);
  const f = $('form', d); let out = null; onReady?.(f); d.showModal();
  return new Promise((res) => {
    f.onsubmit = (e) => { e.preventDefault(); out = { f, by: e.submitter?.value || '' }; d.close(); };
    f.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) d.close(); });
    d.addEventListener('close', () => { d.remove(); res(out); });
  });
}
const depositBox = (amount, sub) => formBox(`<b>العربون وصل؟</b><p>${sub}</p>
  <label class="field">المبلغ اللي وصل<input name="arb" type="number" inputmode="numeric" min="0" value="${amount || 0}"></label>
  <div class="olink-act"><button class="btn btn-dark" value="yes">وصل</button><button class="btn btn-outline" value="no">لسه</button></div>
  <div class="olink-act sm"><button class="linklike" type="button" data-x>رجوع</button></div>`);

// عميل كلمك على واتساب من غير الويب سايت: نفس خطوات الطلب بالظبط
async function holdBooking() {
  const { data: CHS } = await sb.from('chalets').select('id, code, title').eq('offer_type', 'rent').order('code');
  const t0 = todayISO();
  const v = await formBox(`<b>حجز لعميل لسه ما دفعش</b><p>الأيام هتتحجز للعميل ساعة، والرد هيطلعلك مكتوب بالحساب.</p>
    <div class="inq-f">
      <label class="field wide">الشاليه<select name="ch" required>${(CHS || []).map((c) => `<option value="${c.id}">${esc(c.code)}${c.title ? ` · ${esc(c.title)}` : ''}</option>`).join('')}</select></label>
      <label class="field">الوصول<input name="a" type="date" required min="${t0}"></label>
      <label class="field">المغادرة<input name="b" type="date" required min="${addDays(t0, 1)}"></label>
      <label class="field">الاسم<input name="n" required minlength="2" maxlength="80"></label>
      <label class="field">الموبايل<input name="p" type="tel" inputmode="tel" dir="ltr" required pattern="[0-9+ ]{8,20}" title="رقم موبايل صحيح"></label>
      <label class="field wide">عدد الأفراد<input name="g" type="number" inputmode="numeric" min="1" max="30" required value="2"></label>
    </div>
    <div class="olink-act"><button class="btn btn-dark" value="ok">احجزله وجهّز الرد</button><button class="btn btn-outline" type="button" data-x>رجوع</button></div>`, (f) => {
    f.a.onchange = () => { f.b.min = f.a.value ? addDays(f.a.value, 1) : ''; if (f.a.value && f.b.value <= f.a.value) f.b.value = addDays(f.a.value, 1); };
  });
  if (!v) return;
  const f = v.f;
  const { data, error } = await sb.rpc('admin_new_inquiry', { p_chalet: f.ch.value, p_in: f.a.value, p_out: f.b.value, p_guests: nOrNull(f.g.value), p_name: sOrNull(f.n.value), p_phone: sOrNull(f.p.value) });
  if (error || !data) { fail(error || new Error('empty'), String(error?.message).includes('dates_conflict') ? 'فيه أيام منهم محجوزة أو مقفولة' : 'حصلت مشكلة، جرّب تاني'); return; }
  location.href = `b?o=${data}`;
}

async function requestsView(open, ref) {
  const main = shell('requests', '<div class="skeleton"></div>');
  let filter = 'new';
  let inqs = []; let shut = new Map(); let CHS = [];
  const loadInq = async () => {
    const t0 = todayISO();
    const [{ data, error }, { data: bd }, { data: cs }, { data: ow }] = await Promise.all([
      sb.from('inquiries').select('*, chalets(id, code, title, title_en, price_night, weekend_price, cover_image)').eq('status', 'new').gte('check_in', t0).order('created_at', { ascending: false }).limit(200),
      sb.from('blocked_dates').select('chalet_id, day, inquiry_id').gte('day', t0).limit(5000),
      sb.from('chalets').select('id, code, title').eq('offer_type', 'rent').order('code'),
      sb.from('owner_links').select('chalet_id, owner_name, owner_phone, unit_no, ask_brief'),
    ]);
    if (error) fail(error);
    const OW = new Map((ow || []).map((x) => [x.chalet_id, x])); (data || []).forEach((r) => { const o = OW.get(r.chalet_id); r.owner = { name: o?.owner_name || '', phone: o?.owner_phone || '', unit: o?.unit_no || '', brief: !!o?.ask_brief }; });
    inqs = data || []; shut = new Map((bd || []).map((x) => [`${x.chalet_id}|${x.day}`, x.inquiry_id || 0]));
    if (ref) inqs.sort((a, b) => (b.ref === ref) - (a.ref === ref)); CHS = cs || [];
  };
  const shutDays = (r) => { const o = []; for (let d = r.check_in; d < r.check_out; d = addDays(d, 1)) { const h = shut.get(`${r.chalet_id}|${d}`); if (h !== undefined && h !== r.id) o.push(d); } return o; };
  // حجز محارب سجّله بإيده في الشيت: بيتعرض هنا بنفس شكل الطلب المؤكد (والقديم بتاع الصيف بيفضل في الشيت بس)
  const manRow = (b) => ({ man: true, id: `b${b.id}`, chalet_id: b.chalet_id, kind: 'rent', name: b.tenant || 'عميل', phone: b.phone, check_in: b.check_in, check_out: b.check_out, guests: b.guests, notes: b.notes,
    total: (Number(b.rent_total) || 0) + (Number(b.housekeeping) || 0), housekeeping: b.housekeeping, deposit: b.security, lang: b.lang, created_at: b.created_at, status: b.status === 'cancelled' ? 'rejected' : 'accepted',
    chalets: b.chalets || { code: b.chalet_label || '' }, bookings: b, inquiries: b.inquiries || null, inquiry_id: b.inquiry_id });
  const load = async () => {
    const [, { data, error }, { data: mb, error: e2 }, { data: ab }] = await Promise.all([loadInq(), sb.from('booking_requests').select('*, chalets(id, code, title, title_en, price_night, weekend_price, villages(name, map_url)), bookings(id, arboun, paid_full, status, stay_key, done_sent_at, owner_sent_at, contact_saved_at, arrive_sent_at, leave_sent_at, review_sent_at, security_returned), inquiries(done_sent_at, token, completed_at, owner_key, replied_at, id_docs(id))').order('created_at', { ascending: false }).limit(300),
      sb.from('bookings').select('*, chalets(id, code, title, title_en, price_night, weekend_price, villages(name, map_url)), inquiries!inquiry_id(token, owner_key, replied_at, id_docs(id))').is('request_id', null).or('source.is.null,source.neq."أرشيف"').order('created_at', { ascending: false }).limit(300), sb.rpc('requests_arboun')]);
    if (error) { fail(error); return []; }
    const AB = new Map((ab || []).map((x) => [x.id, Number(x.arb) || 0])); data.forEach((r) => { r.arb = AB.get(r.id) || 0; });
    if (e2) fail(e2);
    return [...data, ...(mb || []).map(manRow)].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  };
  // لينك البطايق ناقص في طلب جديد أو حجز متسجل بالإيد: يتعمل دلوقتي، قبل ما الرسالة تتبعت من غيره
  const heal = async (list) => { const t0 = todayISO(); const miss = list.filter((r) => r.kind === 'rent' && r.chalet_id && ['pending', 'accepted'].includes(r.status) && r.check_out >= t0 && !inqOf(r)?.token).slice(0, 8); if (!miss.length) return list;
    const ok = await Promise.all(miss.map((r) => sb.rpc('admin_fix_ids_link', r.man ? { p_booking: bk(r).id } : { p_request: r.id }).then(({ data }) => !!data, () => false))); return ok.some(Boolean) ? load() : list; };
  let [rows, { data: MSG }] = await Promise.all([load(), sb.from('bot_config').select('confirm_msg, booked_msg, confirm_msg_en, booked_msg_en').eq('id', 1).maybeSingle()]);
  // رسايل الواتساب الجاهزة (من «إعدادات البوت»)
  // الطلب ده كان متأكد قبل كده (ليه حجز في الشيت)؟
  const wasOk = (r) => (Array.isArray(r.bookings) ? r.bookings.length > 0 : !!r.bookings);
  const bk = (r) => (Array.isArray(r.bookings) ? r.bookings[0] : r.bookings) || null;
  const arbOf = (r) => { const b = bk(r); return b?.paid_full ? (Number(r.total) || 0) : Number(b?.arboun) || 0; }; // اللي دفع كله: الباقي التأمين بس
  const nightsN = (r) => Math.round((new Date(r.check_out) - new Date(r.check_in)) / 864e5) || 0;
  const nightsTxt = (r) => { const n = nightsN(r); return n === 1 ? 'ليلة واحدة' : n === 2 ? 'ليلتين' : `${num(n)} ليالي`; };
  // تفصيل الفلوس: الليالي + هاوس كيبنج = الإجمالي، والتأمين سطر لوحده
  const payLines = (r) => {
    const hk = Number(r.housekeeping) || 0, dep = Number(r.deposit) || 0, rent = (Number(r.total) || 0) - hk, n = nightsN(r);
    return [
      [`إجمالي ${n === 1 ? 'الليلة' : nightsTxt(r)}`, money(rent)],
      ...(hk ? [['+ هاوس كيبنج', money(hk)]] : []),
      ['الإجمالي', money(rent + hk)],
      ...(dep ? [['تأمين، بيتدفع عند الوصول وبيرجعله', money(dep)]] : []),
    ];
  };
  const inqOf = (r) => (Array.isArray(r.inquiries) ? r.inquiries[0] : r.inquiries) || null;
  // نص كل رسالة في msg.js، نفس اللي صفحة الطلب بتبعته
  const isE = (r) => r.lang === 'en'; const info = (r) => ({ ...r, chalet: r.chalets, arboun: r.status === 'accepted' ? arbOf(r) : r.arb, map_url: r.chalets?.villages?.map_url });
  const askMsg = (r) => clientMsgs(info(r), r.lang).reply(idsLine(isE(r) ? MSG?.confirm_msg_en : MSG?.confirm_msg, inqOf(r)?.token || r.token, isE(r)));
  const doneMsg = (r) => clientMsgs(info(r), r.lang).done(isE(r) ? MSG?.booked_msg_en : MSG?.booked_msg);
  const idsMsg = (r) => clientMsgs(info(r), r.lang).ids(inqOf(r)?.token);
  const waBtn = (r, text, label, dark, kind) => { const g = msgGaps(kind, text, info(r)); const href = `https://wa.me/${waNum(r.phone)}?text=${encodeURIComponent(text)}`; return g.length ? gapBox(g, `<a href="${href}" target="_blank" rel="noopener">ابعتها ناقصة</a>`) : `<a class="btn ${dark ? 'btn-dark' : 'btn-outline'}" style="min-height:40px;padding:0 12px;font-size:14px" href="${href}" target="_blank" rel="noopener">${icon('whatsapp')} ${label}</a>`; };
  // الحجز المؤكد: زرار واحد للخطوة اللي عليها الدور، واللي خلص ينزل تحت بعلامة صح (ودوسة عليه تبعته تاني)
  const stepsBox = (r) => { const b = bk(r);
    if (b && !r.phone) return `<div class="req-st"><p>مفيش رقم للعميل، سجّله عشان تقدر تبعتله.</p><a class="btn btn-dark btn-block" href="#/ledger/${b.id}">سجّل رقم العميل</a></div>`;
    if (!b) return `<div class="req-wa">${waBtn(r, doneMsg(r), 'ابعتله «تم الحجز»', true, 'done')}</div>`;
    const t = todayISO(); const on = r.check_out >= t; const inq = inqOf(r); const docs = inq?.id_docs?.length || 0; const pg = (k) => `href="b?s=${b.stay_key}&t=${k}"`; const wa = `data-mark="done" href="https://wa.me/${waNum(r.phone)}?text=${encodeURIComponent(doneMsg(r))}" target="_blank" rel="noopener"`;
    const S = [['تم الحجز', 'ابعتله «تم الحجز»', b.done_sent_at || inq?.done_sent_at, on, wa], ['صاحب الشاليه', 'ابعت لصاحب الشاليه', b.owner_sent_at, on, 'href="#" data-omsg'],
      ['البطايق', 'اطلب صور البطايق', docs, on, docs ? `href="ids?o=${inq.owner_key}"` : `data-mark="ids" href="https://wa.me/${waNum(r.phone)}?text=${encodeURIComponent(idsMsg(r))}" target="_blank" rel="noopener"`],
      ['جهة الاتصال', 'أضف جهة اتصال المستأجر', b.contact_saved_at, on, `href="${contactUrl(b.stay_key)}" data-ct`],
      ['الوصول', 'ابعتله رسالة الوصول', b.arrive_sent_at, on && addDays(r.check_in, -1) <= t, pg('arrive')], ['الخروج', 'ابعتله رسالة الخروج', b.leave_sent_at, r.check_out === t, pg('leave')], ['رأيه', 'اطلب رأيه', b.review_sent_at, r.check_out < t || (r.check_out === t && b.security_returned), pg('review')]];
    // رسالة الخروج والوصول ليهم ميعاد: لما ييجي وقتهم بيبقوا الأول، والباقي يفضل ظاهر تحت «لسه»
    const open = S.filter((x) => !x[2] && x[3]); const next = open.find((x) => x[0] === 'الخروج') || open.find((x) => x[0] === 'الوصول') || open.find((x) => x[0] === 'تم الحجز') || (r.man && !inq?.replied_at && open.find((x) => x[0] === 'البطايق')) || open.find((x) => x[0] !== 'البطايق') || open[0]; const nk = next && { 'تم الحجز': ['done', doneMsg], 'البطايق': ['ids', idsMsg] }[next[0]]; const gp = nk ? msgGaps(nk[0], nk[1](r), info(r)) : []; const rest = open.filter((x) => x !== next); const done = S.filter((x) => x[2]);
    return `<div class="req-st">${gp.length ? gapBox(gp, `<a ${next[4]}>ابعتها ناقصة</a>`) : next ? `<a class="btn btn-dark btn-block" ${next[4]}>${next[4].includes('data-ct') ? icon('phone') : icon('whatsapp')} ${next[1]}</a>` : `<p>${r.check_in > t ? `كله تمام. رسالة الوصول هتظهر يوم ${dstr(addDays(r.check_in, -1))}.` : r.check_out > t ? `العميل في الشاليه. رسالة الخروج هتظهر يوم ${dstr(r.check_out)}.` : 'كل الرسايل اتبعتت.'}</p>`}
      ${rest.length ? `<div class="req-dn wt"><small>لسه</small>${rest.map((x) => `<a ${x[4]}>${x[0]}</a>`).join('')}</div>` : ''}
      ${done.length ? `<div class="req-dn"><small>خلص</small>${done.map((x) => `<a ${x[4]}>${icon('check')}${x[0]}</a>`).join('')}</div>` : ''}</div>`; };
  const held = (r) => !!r.hold_until && new Date(r.hold_until) > new Date();
  const leftTxt = (r) => { const m = Math.max(1, Math.round((new Date(r.hold_until) - Date.now()) / 6e4)); return m < 60 ? `${num(m)} دقيقة` : `${num(Math.round(m / 60))} ساعة`; };
  const inqRow = (r) => { const on = held(r); const bad = shutDays(r);
    return `<a class="t-c tk" href="b?o=${r.owner_key}"><img src="${esc(thumb(r.chalets?.cover_image))}" alt="" loading="lazy"><span class="tk-x"><span class="ch ${bad.length ? 's' : on ? 's' : r.offered_at ? 'n' : 'd'}">${bad.length ? 'فيه أيام محجوزة' : on ? `مستني العربون، فاضل ${leftTxt(r)}` : r.offered_at ? 'الوقت خلص' : r.asked_owner_at ? 'مستني رد المالك' : 'طلب جديد'}</span><b>${esc(r.name || `طلب ${r.ref}`)}</b><small>${esc(r.chalets?.code || '')} · ${dstr(r.check_in)}، ${nightsTxt(r)}</small></span><span class="tk-b ${on ? '' : 'p'}">${on ? 'وصل؟' : r.offered_at ? 'افتح' : 'رد عليه'}</span></a>`; };
  const inqCard = (r) => {
    const bad = shutDays(r); const on = held(r);
    return `<article class="box req" data-inq="${r.id}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:17px">${esc(r.name || 'عميل واتساب')}</b><span class="badge ${on ? 'badge-ok' : 'badge-warn'}">${on ? 'مستني العربون' : 'طلب'} ${esc(r.ref)}</span></div>
      <div class="muted" style="font-size:13px">${new Date(r.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</div>
      ${r.phone ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-outline btn-sm" href="tel:${esc(r.phone)}" dir="ltr">${icon('phone')} ${esc(r.phone)}</a><a class="btn btn-outline btn-sm" href="https://wa.me/${waNum(r.phone)}" target="_blank" rel="noopener">${icon('whatsapp')} واتساب</a></div>` : ''}
      <div class="rows-mini">
        <div><span>الشاليه</span><b>${esc(r.chalets?.code || '')}${r.chalets?.title ? ` · ${esc(r.chalets.title)}` : ''}</b></div>
        <div><span>التواريخ</span><b>${dstr(r.check_in)} ← ${dstr(r.check_out)} · ${nightsTxt(r)}</b></div>
        <div><span>الأفراد</span><b>${num(r.guests || 0)}</b></div>
        ${payLines(r).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}
        ${r.notes ? `<div><span>ملاحظات</span><b style="font-weight:400">${esc(r.notes)}</b></div>` : ''}
      </div>
      ${bad.length ? `<p class="inq-bad">محجوز أو مقفول: ${bad.map(dstr).join('، ')}. عدّل التواريخ، أو دوس «مش متاح».</p>` : ''}
      ${on ? `<p class="inq-bad">الأيام محجوزة للعميل، فاضل ${leftTxt(r)}. لو العربون ما وصلش هتفتح لوحدها.</p>
        ${r.token ? `<a class="btn btn-dark" href="b?o=${r.owner_key}">ابعت الرد أو سجّل العربون</a>` : waBtn(r, askMsg(r), 'قوله إنه متاح', true, 'reply')}`
        : `${r.offered_at && !bad.length ? '<p class="inq-bad">الوقت خلص والعربون ما وصلش. الأيام رجعت مفتوحة.</p>' : ''}<button class="btn btn-dark" type="button" data-iav ${bad.length ? 'disabled' : ''}>متاح</button><button class="btn btn-outline" type="button" data-iask>${r.asked_owner_at ? 'اسأل المالك تاني' : 'اسأل المالك'}</button>${r.asked_owner_at ? `<p class="muted" style="margin:0;font-size:14px;text-align:center">${askedAt(r.asked_owner_at)}</p>` : ''}`}
      <div style="display:flex;gap:8px"><button class="btn btn-outline" style="flex:1" type="button" data-iedit>تعديل</button><button class="btn btn-outline" style="flex:1" type="button" data-iok ${bad.length ? 'disabled' : ''}>سجّله أنا</button><button class="btn btn-outline" style="flex:1" type="button" data-ino>${on ? 'إلغاء' : 'مش متاح'}</button></div>
    </article>`;
  };
  const inqEdit = async (r) => {
    const v = await formBox(`<b>تعديل الاستفسار</b><p>السعر بيتحسب لوحده لما تغيّر الشاليه أو التواريخ.</p>
      <div class="inq-f">
        <label class="field wide">الشاليه<select name="ch">${CHS.map((c) => `<option value="${c.id}"${c.id === r.chalet_id ? ' selected' : ''}>${esc(c.code)}${c.title ? ` · ${esc(c.title)}` : ''}</option>`).join('')}</select></label>
        <label class="field">الوصول<input name="a" type="date" required value="${r.check_in}"></label>
        <label class="field">المغادرة<input name="b" type="date" required value="${r.check_out}"></label>
        <label class="field">الاسم<input name="n" minlength="2" maxlength="80" value="${esc(r.name || '')}"></label>
        <label class="field">الموبايل<input name="p" type="tel" inputmode="tel" dir="ltr" pattern="[0-9+ ]{8,20}" title="رقم موبايل صحيح" value="${esc(r.phone || '')}"></label>
        <label class="field">عدد الأفراد<input name="g" type="number" inputmode="numeric" min="1" max="30" value="${r.guests || ''}"></label>
        <label class="field">الإجمالي من غير التأمين<input name="t" type="number" inputmode="numeric" min="0" placeholder="بيتحسب لوحده" value="${r.total ?? ''}"></label>
        <label class="field wide">ملاحظات<textarea name="nt" rows="2" maxlength="500">${esc(r.notes || '')}</textarea></label>
      </div>
      <div class="olink-act"><button class="btn btn-dark" value="ok">حفظ</button><button class="btn btn-outline" type="button" data-x>رجوع</button></div>`, (f) => {
      const re = () => { f.t.value = ''; f.b.min = f.a.value ? addDays(f.a.value, 1) : ''; if (f.a.value && f.b.value <= f.a.value) f.b.value = addDays(f.a.value, 1); };
      f.b.min = addDays(r.check_in, 1); f.ch.onchange = f.a.onchange = f.b.onchange = re;
    });
    if (!v) return false;
    const f = v.f;
    const { error } = await sb.rpc('update_inquiry', { p_id: r.id, p_chalet: f.ch.value, p_in: f.a.value, p_out: f.b.value, p_guests: nOrNull(f.g.value), p_name: sOrNull(f.n.value), p_phone: sOrNull(f.p.value), p_notes: sOrNull(f.nt.value), p_total: nOrNull(f.t.value) });
    if (error) { fail(error, error.message.includes('dates_conflict') ? 'فيه أيام منهم محجوزة أو مقفولة' : 'حصلت مشكلة، جرّب تاني'); return false; }
    if (r.asked_owner_at && (f.ch.value !== r.chalet_id || f.a.value !== r.check_in || f.b.value !== r.check_out)) await sb.from('inquiries').update({ asked_owner_at: null }).eq('id', r.id); // أيام جديدة: لازم يتسأل تاني
    toast('اتحفظ التعديل'); return true;
  };
  const card = (r) => {
        const [lbl, cls] = RS[r.status];
        const n = r.check_in ? nights(r.check_in, r.check_out) : 0;
        return `<article class="box req" data-id="${r.id}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:17px">${esc(r.name)}</b><span class="badge ${cls}">${lbl}</span></div>
          <div class="muted" style="font-size:13px">${r.man ? 'سجّلته إنت' : `#${r.id}`} · ${new Date(r.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap" ${r.phone || r.email ? '' : 'hidden'}>
            ${r.phone ? `<a class="btn btn-outline" style="min-height:40px;padding:0 12px;font-size:14px" href="tel:${esc(r.phone)}" dir="ltr">${icon('phone')} ${esc(r.phone)}</a>
            <a class="btn btn-outline" style="min-height:40px;padding:0 12px;font-size:14px" href="https://wa.me/${waNum(r.phone)}" target="_blank" rel="noopener">${icon('whatsapp')} واتساب</a>` : ''}
            ${r.email ? `<a class="btn btn-outline" style="min-height:40px;padding:0 12px;font-size:14px" href="mailto:${esc(r.email)}" dir="ltr">${esc(r.email)}</a>` : ''}
          </div>
          ${r.kind === 'rent' && r.status === 'pending' ? `${langPick(r.lang)}<div class="req-wa">${waBtn(r, askMsg(r), 'ابعتله المطلوب للتأكيد', true, 'reply')}<small>فيها الحساب والعربون ولينك رفع البطايق (تقدر تعدل الكلام من «بيانات التحويل»)</small></div>` : ''}
          ${r.kind === 'rent' && r.status === 'accepted' ? `${langPick(r.lang)}${stepsBox(r)}` : ''}
          <div class="rows-mini">
            <div><span>الشاليه</span><b>${esc(r.chalets?.code || '')} · ${esc(r.chalets?.villages?.name || '')}</b></div>
            <div><span>النوع</span><b>${r.kind === 'rent' ? 'حجز إيجار' : 'طلب معاينة (بيع)'}</b></div>
            ${r.kind === 'rent' ? `<div><span>التواريخ</span><b>${dstr(r.check_in)} ← ${dstr(r.check_out)} · ${nightsTxt(r)}</b></div>
            <div><span>الأفراد</span><b>${num(r.guests || 0)}</b></div>
            ${payLines(r).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}` : ''}
            ${r.notes ? `<div><span>ملاحظات</span><b style="font-weight:400">${esc(r.notes)}</b></div>` : ''}
          </div>
          ${r.status === 'pending' ? `<div style="display:flex;gap:8px"><button class="btn btn-dark" style="flex:1;background:#2F5A3A" type="button" data-acc>${r.kind === 'rent' ? 'تأكيد الحجز' : 'قبول'}</button><button class="btn btn-outline" type="button" data-rej>رفض</button></div>`
            : r.status === 'accepted' ? `${bk(r) && !Number(bk(r).arboun) && !bk(r).paid_full && r.check_in > todayISO() ? '<button class="btn btn-dark" type="button" data-arb>العربون وصل</button>' : ''}<div style="display:flex;gap:8px">${bk(r) ? `<a class="btn btn-outline" style="flex:1" href="#/ledger/${bk(r).id}">تعديل الحجز</a>` : ''}<button class="btn btn-outline" style="flex:1" type="button" data-rej>إلغاء الحجز</button></div>${!r.man && r.kind === 'rent' && !inqOf(r)?.completed_at && r.check_out >= todayISO() ? '<button class="btn btn-outline" type="button" data-reopen>رجّعه لجديدة</button>' : ''}`
            : r.man ? `<a class="btn btn-outline" href="#/ledger/${bk(r).id}">افتح الحجز (ترجّعه من هناك)</a>`
            : `<div style="display:flex;gap:8px"><button class="btn btn-outline" style="flex:1" type="button" data-back>${wasOk(r) ? 'رجّع الحجز' : 'رجّعه للطلبات الجديدة'}</button><button class="btn btn-outline" style="color:#8A3B2E;border-color:#D9B8B0" type="button" data-purge>حذف نهائي</button></div>`}
        </article>`;
  };
  const draw = () => {
    let list = filter === 'all' ? rows : rows.filter((r) => r.status === (filter === 'new' ? 'pending' : filter));
    // المؤكدة: الأقرب وصولًا الأول، وبعدهم اللي مشي ولسه ما اتطلبش رأيه، واللي خلص كله لوحده تحت
    const t = todayISO(); const gone = (r) => !!r.check_out && r.check_out < t; const over = (r) => gone(r) && !!bk(r)?.review_sent_at;
    let old = [];
    if (filter === 'accepted') { old = list.filter(over).sort((a, b) => b.check_out.localeCompare(a.check_out)); list = list.filter((r) => !over(r)).sort((a, b) => gone(a) - gone(b) || (gone(a) ? b.check_out.localeCompare(a.check_out) : String(a.check_in || '9').localeCompare(String(b.check_in || '9')))); }
    const c = (k) => (k === 'new' ? inqs.length : 0) + rows.filter((r) => k === 'all' || r.status === (k === 'new' ? 'pending' : k)).length;
    main.innerHTML = `
      <div class="admin-top"><div><h1>الطلبات</h1></div>${newBtn}</div>
      <div class="tabs" role="tablist" style="margin-bottom:16px;max-width:560px">
        ${[['new', 'جديدة'], ['accepted', 'مؤكدة'], ['rejected', 'ملغية'], ['all', 'الكل']].map(([k, t]) => `<button role="tab" type="button" data-f="${k}" aria-selected="${filter === k}">${t} (${num(c(k))})</button>`).join('')}
      </div>
      ${filter === 'rejected' && list.some((r) => !r.man) ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px"><small class="muted">الحجز اللي كان متأكد بيرجع متأكد على طول ويرجع في الشيت، والطلب اللي ما اتأكدش بيرجع «جديد».</small><button class="btn btn-outline btn-sm" style="color:#8A3B2E;border-color:#D9B8B0" type="button" data-purge-all>حذف كل الملغية نهائي</button></div>` : ''}
      <div class="req-grid">${filter === 'new' ? inqs.map((r) => (ref === r.ref || !r.token ? inqCard(r) : inqRow(r))).join('') : ''}${list.length ? list.map(card).join('') : old.length || (filter === 'new' && inqs.length) ? '' : '<div class="empty">مفيش طلبات هنا</div>'}</div>
      ${old.length ? `<details class="req-old"><summary>خلصت (${num(old.length)})</summary><div class="req-grid">${old.map(card).join('')}</div></details>` : ''}`;
  };
  main.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; draw(); return; }
    if (e.target.closest('[data-purge-all]')) {
      const ids = rows.filter((r) => r.status === 'rejected' && !r.man).map((r) => r.id);
      if (!ids.length || !(await confirmBox('حذف كل الملغية؟', `هيتمسح ${num(ids.length)} طلب نهائي ومش هتقدر ترجّعهم. الحجوزات اللي في الشيت مش هتتأثر.`, 'حذف نهائي'))) return;
      const { error } = await sb.from('booking_requests').delete().in('id', ids);
      if (error) return fail(error);
      toast('اتمسحوا نهائي'); rows = await load(); draw(); return;
    }
    const ic = e.target.closest('[data-inq]');
    if (ic) {
      const r = inqs.find((x) => x.id === Number(ic.dataset.inq)); if (!r) return;
      if (e.target.closest('[data-iedit]')) { if (!(await inqEdit(r))) return; }
      else if (e.target.closest('[data-iask]')) {
        const go = await askOwner({ code: r.chalets?.code || '', check_in: r.check_in, check_out: r.check_out, owner: r.owner || {},
          save: (o) => saveOwnerForm(r.chalet_id, o),
          sent: async () => { await sb.from('inquiries').update({ asked_owner_at: new Date().toISOString() }).eq('id', r.id); } });
        if (!go) return;
      } else if (e.target.closest('[data-iav]')) {
        ic.classList.add('busy');
        const { error } = await sb.rpc('offer_inquiry', { p_id: r.id });
        if (error) { ic.classList.remove('busy'); return fail(error, error.message.includes('dates_conflict') ? 'فيه أيام منهم محجوزة أو مقفولة. عدّل التواريخ الأول' : 'حصلت مشكلة'); }
        if (r.token) { location.href = `b?o=${r.owner_key}`; return; }
        toast('الأيام اتحجزت للعميل ساعة. قوله إنه متاح');
      } else if (e.target.closest('[data-iok]')) {
        const v = await depositBox(nightDeposit(r.chalets, r.check_in, r.check_out), `${esc(r.chalets?.code || '')} · ${dstr(r.check_in)} ← ${dstr(r.check_out)}. الحجز هيتأكد في الحالتين.`);
        if (!v) return;
        ic.classList.add('busy');
        const arb = v.by === 'no' ? 0 : Number(v.f.arb.value || 0);
        const { error } = await sb.rpc('book_inquiry', { p_id: r.id, p_arboun: arb });
        if (error) { ic.classList.remove('busy'); return fail(error, error.message.includes('dates_conflict') ? 'فيه أيام منهم محجوزة أو مقفولة. عدّل التواريخ الأول' : 'حصلت مشكلة'); }
        toast('الحجز اتأكد واتسجل في الشيت، والأيام اتقفلت'); filter = 'accepted';
        const { data: nr } = await sb.from('booking_requests').select('id').eq('inquiry_id', r.id).limit(1); if (nr?.[0]) await askCmFor('request_id', nr[0].id);
      } else if (e.target.closest('[data-ino]')) {
        if (!(await confirmBox('تشيل الاستفسار؟', held(r) ? 'الأيام هتتفتح تاني.' : 'هيتشال من القائمة.', 'شيله'))) return;
        const { error } = await sb.from('inquiries').update({ status: 'dismissed' }).eq('id', r.id);
        if (error) return fail(error);
        toast('اتشال من القائمة');
      } else return;
      rows = await load(); draw(); return;
    }
    const card = e.target.closest('[data-id]');
    if (!card) return;
    const man = card.dataset.id.startsWith('b'); const id = man ? card.dataset.id : Number(card.dataset.id);
    const lp = e.target.closest('[data-lgp]'); if (lp) { const r0 = rows.find((x) => x.id === id); const lang = lp.dataset.lgp; const old = r0.lang; if (lang === (old || 'ar')) return; r0.lang = lang; draw(); // لغة رسايل الحجز ده
      const rs = await Promise.all(man ? [sb.from('bookings').update({ lang }).eq('id', bk(r0).id)] : [sb.from('booking_requests').update({ lang }).eq('id', id), sb.from('bookings').update({ lang }).eq('request_id', id), r0.inquiry_id ? sb.from('inquiries').update({ lang }).eq('id', r0.inquiry_id) : {}]);
      const bad = rs.find((x) => x.error); if (bad) { r0.lang = old; draw(); fail(bad.error); } return; }
    const mk = e.target.closest('[data-mark]'); if (mk) { const r0 = rows.find((x) => x.id === id); const now = new Date().toISOString(); // بيفتح واتساب، والخطوة تتعلّم
      if (mk.dataset.mark === 'ids') { const q0 = inqOf(r0); if (q0 && r0.inquiry_id) sb.from('inquiries').update({ replied_at: now }).eq('id', r0.inquiry_id).then(({ error: x }) => { if (!x) { q0.replied_at = now; draw(); } }); return; }
      Promise.all([sb.from('bookings').update({ done_sent_at: now }).eq('id', bk(r0).id), r0.inquiry_id ? sb.from('inquiries').update({ done_sent_at: now }).eq('id', r0.inquiry_id) : null]).then(([x]) => { if (!x.error) { bk(r0).done_sent_at = now; draw(); } }); return; }
    if (e.target.closest('[data-ct]')) { const r0 = rows.find((x) => x.id === id); const now = new Date().toISOString(); sb.from('bookings').update({ contact_saved_at: now }).eq('id', bk(r0).id).then(({ error: x }) => { if (!x) { bk(r0).contact_saved_at = now; draw(); } }); return; } // بتفتح بطاقة الاتصال، والخطوة تتعلّم
    if (e.target.closest('[data-omsg]')) { e.preventDefault(); const r0 = rows.find((x) => x.id === id); return void sendOwner(bk(r0).id, undefined, () => { bk(r0).owner_sent_at = new Date().toISOString(); draw(); }); }
    if (e.target.closest('[data-arb]')) {
      const r0 = rows.find((x) => x.id === id);
      const v = await depositBox(r0.arb || nightDeposit(r0.chalets, r0.check_in, r0.check_out), `${esc(r0.name)} · ${esc(r0.chalets?.code || '')}`);
      if (!v || v.by === 'no') return;
      const { error } = await upB(bk(r0).id, { arboun: Number(v.f.arb.value || 0) });
      if (error) return fail(error);
      toast('العربون اتسجل في الشيت'); await askCmFor('id', bk(r0).id);
    } else if (e.target.closest('[data-reopen]')) {
      if (!(await confirmBox('ترجّعه لجديدة؟', 'الأيام هتفضل مقفولة باسم العميل، والحجز هيتشال من الشيت لحد ما تأكده تاني.', 'رجّعه'))) return;
      card.classList.add('busy');
      const { error } = await sb.rpc('reopen_request', { p_id: id });
      if (error) { card.classList.remove('busy'); return fail(error); }
      toast('الطلب رجع لجديدة، وأيامه لسه مقفولة'); filter = 'new';
    } else if (e.target.closest('[data-acc]')) {
      const r0 = rows.find((x) => x.id === id); let paid = null;
      if (r0.kind === 'rent') {
        const v = await depositBox(r0.arb || nightDeposit(r0.chalets, r0.check_in, r0.check_out), `${esc(r0.name)} · ${esc(r0.chalets?.code || '')}. الحجز هيتأكد في الحالتين.`);
        if (!v) return;
        paid = v.by === 'no' ? 0 : Math.max(Number(v.f.arb.value) || 0, 0);
      }
      card.classList.add('busy');
      const { error } = paid === null ? await sb.rpc('accept_request', { p_id: id }) : await sb.rpc('accept_request_paid', { p_id: id, p_arboun: paid });
      if (error) { card.classList.remove('busy'); return fail(error, error.message.includes('dates_conflict') ? 'الأيام دي فيها حجز تاني — مينفعش تتقبل' : 'حصلت مشكلة'); }
      const { data: bm } = await sb.functions.invoke('wa-bot', { body: { action: 'booked', id } });
      toast(bm?.sent ? 'اتأكد الحجز واتسجل في الشيت، واتبعتت رسالة «تم الحجز» للعميل' : 'اتأكد الحجز واتسجل في الشيت'); if (r0.kind === 'rent') filter = 'accepted'; await askCmFor('request_id', id);
    } else if (e.target.closest('[data-rej]')) {
      if (!(await confirmBox('رفض / إلغاء الطلب؟', 'لو الطلب كان مقبول، أيامه هترجع متاحة في التقويم.', 'تأكيد'))) return;
      card.classList.add('busy');
      const { error } = man ? await sb.from('bookings').update({ status: 'cancelled' }).eq('id', bk(rows.find((x) => x.id === id)).id) : await sb.rpc('reject_request', { p_id: id });
      if (error) { card.classList.remove('busy'); return fail(error); }
      toast('اتحدث الطلب');
    } else if (e.target.closest('[data-back]')) {
      card.classList.add('busy');
      const r0 = rows.find((x) => x.id === id);
      if (r0 && wasOk(r0)) {
        // كان متأكد: يرجع متأكد، وأيامه تتقفل تاني، وحجزه يرجع شغال في الشيت
        const { error } = await sb.rpc('accept_request', { p_id: id });
        if (error) { card.classList.remove('busy'); return fail(error, error.message.includes('dates_conflict') ? 'مينفعش يرجع: أيامه اتحجزت لحد تاني' : 'حصلت مشكلة'); }
        toast('الحجز رجع متأكد، ورجع في الشيت والتقويم');
      } else {
        const { error } = await sb.from('booking_requests').update({ status: 'pending' }).eq('id', id);
        if (error) { card.classList.remove('busy'); return fail(error); }
        toast('الطلب رجع للطلبات الجديدة');
      }
    } else if (e.target.closest('[data-purge]')) {
      if (!(await confirmBox('حذف الطلب نهائي؟', 'هيتمسح ومش هتقدر ترجّعه. لو له حجز في الشيت، الحجز هيفضل زي ما هو.', 'حذف نهائي'))) return;
      card.classList.add('busy');
      const { error } = await sb.from('booking_requests').delete().eq('id', id);
      if (error) { card.classList.remove('busy'); return fail(error); }
      toast('اتمسح نهائي');
    } else return;
    rows = await load(); draw(); refreshPending();
  });
  draw(); heal(rows).then((l) => { if (l !== rows && main.isConnected) { rows = l; draw(); } });
}

// ============ آراء العملاء ============
const RVS = { pending: ['مستني موافقتك', 'badge-warn'], approved: ['ظاهر في الموقع', 'badge-ok'], hidden: ['مخفي', 'badge-off'] };
const rvStars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
async function reviewsView() {
  const main = shell('reviews', '<div class="skeleton"></div>');
  let filter = 'pending';
  const link = new URL('index.html#review', ROOT).href;
  const load = async () => {
    const { data, error } = await sb.from('reviews').select('*').order('sort_order').order('created_at', { ascending: false }).limit(500);
    if (error) { fail(error); return []; }
    return data;
  };
  let [rows, { data: chs }, { data: cts }] = await Promise.all([load(), sb.from('chalets').select('id, code, title').order('code'), sb.from('review_contacts').select('review_id, phone')]);
  const PH = Object.fromEntries((cts || []).map((x) => [x.review_id, x.phone]));
  const CH = chs || [];
  const chName = (id) => { const x = CH.find((c) => c.id === id); return x ? `${x.code} · ${x.title}` : ''; };
  let linkCh = '';
  const linkFor = (id) => new URL(id ? `index.html?chalet=${id}#review` : 'index.html#review', ROOT).href;
  if (!rows.some((r) => r.status === 'pending')) filter = 'approved';
  const draw = () => {
    const list = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
    const c = (k) => rows.filter((r) => k === 'all' || r.status === k).length;
    main.innerHTML = `
      <div class="admin-top"><div><h1>آراء العملاء</h1><p>الرأي اللي العميل بيكتبه من الموقع مش بيظهر غير لما توافق عليه</p></div><button class="btn btn-gold" type="button" data-new>+ إضافة رأي</button></div>
      <section class="box" style="margin-bottom:16px">
        <h2 style="margin-top:0">اجمع آراء من عملائك</h2>
        <p class="hint" style="margin:0 0 10px">بعد ما العميل يخلص إقامته، اختار الشاليه اللي أجّره وابعتله اللينك على واتساب — رأيه هيتسجل على الشاليه ده.</p>
        <label class="field" style="margin-bottom:10px">الشاليه<select data-linkch style="min-height:44px;border:1px solid #E4DFD5;border-radius:12px;padding:0 10px;font:inherit"><option value="">رأي عام (من غير شاليه)</option>${CH.map((c) => `<option value="${c.id}" ${c.id === linkCh ? 'selected' : ''}>${esc(c.code)} · ${esc(c.title)}</option>`).join('')}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input readonly data-linkbox value="${esc(linkFor(linkCh))}" dir="ltr" style="flex:1;min-width:220px;min-height:44px;padding:0 12px;border:1px solid #E4DFD5;border-radius:12px;background:#FAF9F6">
          <button class="btn btn-outline" type="button" data-copy>نسخ اللينك</button>
          <a class="btn btn-dark" target="_blank" rel="noopener" data-wa href="https://wa.me/?text=${encodeURIComponent('أهلًا! اتشرفنا بالتعامل معاك. لو تحب، اكتبلنا رأيك في تجربتك مع عقار محارب من هنا (دقيقة واحدة): ' + linkFor(linkCh))}">${icon('whatsapp')} ابعته على واتساب</a>
        </div>
      </section>
      <div class="tabs" role="tablist" style="margin-bottom:16px;max-width:620px">
        ${[['pending', 'جديدة'], ['approved', 'ظاهرة'], ['hidden', 'مخفية'], ['all', 'الكل']].map(([k, t]) => `<button role="tab" type="button" data-f="${k}" aria-selected="${filter === k}">${t} (${num(c(k))})</button>`).join('')}
      </div>
      <div class="req-grid">${list.length ? list.map((r) => {
        const [lbl, cls] = RVS[r.status];
        return `<article class="box req" data-id="${r.id}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:17px">${esc(r.name)}</b><span class="badge ${cls}">${lbl}</span></div>
          <div class="muted" style="font-size:13px">${esc(r.place || '')}${r.place ? ' · ' : ''}${new Date(r.created_at).toLocaleDateString('ar-EG', { dateStyle: 'medium' })} · ${r.source === 'site' ? 'من الموقع' : 'أضفته إنت'}${r.chalet_id ? ` · <b>${esc(chName(r.chalet_id))}</b>` : ' · رأي عام'}</div>
          ${PH[r.id] ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-outline" style="min-height:38px;padding:0 12px;font-size:13px" href="tel:${esc(PH[r.id])}" dir="ltr">${icon('phone')} ${esc(PH[r.id])}</a><a class="btn btn-outline" style="min-height:38px;padding:0 12px;font-size:13px" href="https://wa.me/${waNum(PH[r.id])}" target="_blank" rel="noopener">${icon('whatsapp')} واتساب</a></div>` : ''}
          <div style="color:#535F49;letter-spacing:2px;font-size:18px">${rvStars(r.rating)}</div>
          <p style="margin:0;line-height:1.85;white-space:pre-line">${esc(r.body)}</p>
          ${r.image ? `<img src="${esc(img(r.image))}" alt="" style="max-height:200px;border-radius:12px;object-fit:cover;object-position:top">` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${r.status !== 'approved' ? `<button class="btn btn-dark" style="flex:1;background:#2F5A3A" type="button" data-st="approved">${r.status === 'pending' ? 'موافقة وإظهار' : 'إظهار'}</button>` : `<button class="btn btn-outline" style="flex:1" type="button" data-st="hidden">إخفاء</button>`}
            <button class="btn btn-outline" type="button" data-edit>تعديل</button>
            <button class="icon-btn danger" type="button" data-del aria-label="حذف" title="حذف"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>
          </div>
        </article>`;
      }).join('') : `<div class="empty">${filter === 'pending' ? 'مفيش آراء جديدة — ابعت لينك الآراء لعملائك' : 'مفيش آراء هنا'}</div>`}</div>`;
  };
  const editor = (r) => {
    const d = document.createElement('dialog');
    d.style.cssText = 'max-width:520px;width:calc(100% - 24px);border:0;border-radius:18px;padding:20px';
    d.innerHTML = `<form method="dialog" id="rvf" style="display:flex;flex-direction:column;gap:12px">
      <h3 style="margin:0">${r ? 'تعديل الرأي' : 'إضافة رأي'}</h3>
      <p class="hint" style="margin:0">اكتب كلام العميل زي ما قاله بالظبط، وخد إذنه قبل ما تحط اسمه (أو اكتب أول حرف بس).</p>
      <label class="field">اسم العميل<input name="name" required maxlength="60" value="${esc(r?.name || '')}" placeholder="مثلاً: أ. محمد"></label>
      <label class="field">القرية أو المدينة<input name="place" maxlength="80" value="${esc(r?.place || '')}" placeholder="مثلاً: لاهاسيندا — القاهرة"></label>
      <label class="field">على أنهي شاليه؟<select name="chalet_id"><option value="">رأي عام (من غير شاليه)</option>${CH.map((c) => `<option value="${c.id}" ${r?.chalet_id === c.id ? 'selected' : ''}>${esc(c.code)} · ${esc(c.title)}</option>`).join('')}</select></label>
      <label class="field">التقييم<select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${(r?.rating || 5) === n ? 'selected' : ''}>${rvStars(n)}</option>`).join('')}</select></label>
      <label class="field">الرأي<textarea name="body" required maxlength="600" rows="5">${esc(r?.body || '')}</textarea></label>
      <div><div class="hint" style="margin-bottom:6px">سكرين شوت (اختياري) — امسح منه رقم التليفون والصورة الشخصية قبل الرفع</div>
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp">
        ${r?.image ? `<label style="display:flex;gap:6px;align-items:center;margin-top:6px;font-size:13px"><input type="checkbox" name="rmimg"> امسح السكرين شوت الحالي</label>` : ''}</div>
      <label class="field">الترتيب (الأصغر يظهر الأول)<input type="number" name="sort_order" value="${r?.sort_order ?? 0}"></label>
      <div style="display:flex;gap:8px"><button class="btn btn-gold" style="flex:1" type="submit" value="ok">حفظ${r ? '' : ' وإظهار'}</button><button class="btn btn-outline" type="button" data-x>إلغاء</button></div>
    </form>`;
    document.body.appendChild(d);
    d.querySelector('[data-x]').onclick = () => d.close();
    d.addEventListener('close', () => d.remove());
    d.querySelector('#rvf').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const row = { name: String(fd.get('name')).trim(), place: sOrNull(fd.get('place')), body: String(fd.get('body')).trim(), rating: Number(fd.get('rating')), sort_order: Number(fd.get('sort_order')) || 0, chalet_id: fd.get('chalet_id') || null };
      e.target.classList.add('busy');
      try {
        const file = fd.get('file');
        if (file && file.size) row.image = await upload(file, 'reviews');
        else if (fd.get('rmimg')) row.image = null;
      } catch (er) { e.target.classList.remove('busy'); return fail(er, er.message || 'مشكلة في رفع الصورة'); }
      const { error } = r ? await sb.from('reviews').update(row).eq('id', r.id) : await sb.from('reviews').insert({ ...row, status: 'approved', source: 'admin' });
      e.target.classList.remove('busy');
      if (error) return fail(error, 'اتأكد إن الاسم حرفين على الأقل والرأي ٥ حروف على الأقل');
      d.close(); toast(r ? 'اتحفظ الرأي' : 'اتضاف الرأي وظهر في الموقع');
      rows = await load(); draw(); refreshPending();
    });
    d.showModal();
  };
  main.addEventListener('change', (e) => {
    if (!e.target.matches('[data-linkch]')) return;
    linkCh = e.target.value;
    const L = linkFor(linkCh);
    $('[data-linkbox]', main).value = L;
    $('[data-wa]', main).href = 'https://wa.me/?text=' + encodeURIComponent('أهلًا! اتشرفنا بالتعامل معاك. لو تحب، اكتبلنا رأيك في تجربتك مع عقار محارب من هنا (دقيقة واحدة): ' + L);
  });
  main.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; draw(); return; }
    if (e.target.closest('[data-new]')) return editor(null);
    if (e.target.closest('[data-copy]')) { try { await navigator.clipboard.writeText(linkFor(linkCh)); toast('اتنسخ اللينك'); } catch { toast('انسخ اللينك يدوي من المربع', true); } return; }
    const card = e.target.closest('[data-id]');
    if (!card) return;
    const r = rows.find((x) => x.id === Number(card.dataset.id));
    if (e.target.closest('[data-edit]')) return editor(r);
    const st = e.target.closest('[data-st]');
    if (st) {
      card.classList.add('busy');
      const { error } = await sb.from('reviews').update({ status: st.dataset.st }).eq('id', r.id);
      if (error) { card.classList.remove('busy'); return fail(error); }
      toast(st.dataset.st === 'approved' ? 'الرأي ظهر في الموقع' : 'الرأي اتخفى');
    } else if (e.target.closest('[data-del]')) {
      if (!(await confirmBox('حذف الرأي؟', `هيتمسح رأي «${r.name}» نهائيًا. لو عايز تشيله من الموقع بس، دوس «إخفاء».`))) return;
      const { error } = await sb.from('reviews').delete().eq('id', r.id);
      if (error) return fail(error);
      toast('اتمسح الرأي');
    } else return;
    rows = await load(); draw(); refreshPending();
  });
  draw();
}

// ============ مساعد واتساب ============
// ============ رسايل الواتساب الجاهزة ============
const MSGS = [
  ['مع الحجز', [
    ['confirm_msg', 'بيانات التحويل', 'بتنزل في آخر رد «الشاليه متاح»، بعد الحساب. سطر «ابعتلي صور البطايق» بيتبدل لوحده بلينك الرفع. لو غيّرت رقم InstaPay، غيّره في العربي والإنجليزي'],
    ['booked_msg', 'تم الحجز', 'الكلمات {الشاليه} {الوصول} {المغادرة} {الليالي} {اللينك} {اللوكيشن} بتتبدل لوحدها'],
    ['arrive_msg', 'مستنينك بكره', 'الكلمات {الشاليه} {الوصول} {الباقي} {التأمين} {المطلوب} {اللوكيشن} بتتبدل لوحدها. {المطلوب} هو الباقي والتأمين مع بعض. لو غيّرت رقم InstaPay، غيّره هنا كمان في العربي والإنجليزي'],
    ['house_rules_msg', 'تعليمات الشاليه', 'بتظهر للعميل في صفحة aqarmohareb.com/rules، ولينكها في آخر رسالة «تم الحجز». كل تعليمة في سطر لوحدها'],
    ['leave_msg', 'يوم المغادرة', 'الكلمات {الشاليه} {المغادرة} {التأمين} بتتبدل لوحدها'],
    ['review_msg', 'طلب الرأي', 'كلمة {اللينك} بتتبدل بلينك الرأي'],
  ]],
  ['للي بيسأل على الواتساب', [
    ['rent_ask_msg', 'بيسأل على إيجار', 'انسخها وابعتها'],
    ['sale_ask_msg', 'عايز يشتري', 'انسخها وابعتها'],
    ['offer_ask_msg', 'عايز يبيع شاليهه', 'انسخها وابعتها'],
    ['unavailable_msg', 'الشاليه مش متاح', 'انسخها وابعتها'],
  ]],
];
async function messagesView() {
  const main = shell('messages', '<div class="skeleton"></div>');
  const { data: C, error } = await sb.from('bot_config').select('*').eq('id', 1).single();
  if (error) return fail(error);
  main.innerHTML = `<div class="admin-top"><div><h1>رسايل الواتساب</h1><p>دوس على الرسالة، عدّلها، واحفظ.</p></div></div>
    ${MSGS.map(([g, l]) => `<div class="sec-h"><h2>${g}</h2></div><div class="msgs">${l.map(([k, t, n]) => `<section class="box"><h2>${t}</h2><p class="hint" style="margin:0">${n}</p>
      ${[[k, 'عربي'], ...(k === 'house_rules_msg' ? [] : [[`${k}_en`, 'English']])].map(([f, l]) => `<div class="mg"><b>${l}</b><textarea data-m="${f}" ${f === k ? '' : 'dir="ltr" lang="en"'} rows="${Math.min(16, Math.max(5, String(C[f] || '').split('\n').length + 1))}" maxlength="3000" aria-label="${t} ${l}">${esc(C[f] || '')}</textarea>
      <div style="display:flex;gap:8px"><button class="btn btn-dark" style="flex:1" type="button" data-msave>حفظ</button><button class="btn btn-outline" style="flex:1" type="button" data-mcopy>نسخ</button></div></div>`).join('')}</section>`).join('')}</div>`).join('')}`;
  foldBoxes(main, -1);
  main.addEventListener('click', async (e) => {
    const s = e.target.closest('.mg'); if (!s) return; const a = $('textarea', s);
    if (e.target.closest('[data-mcopy]')) { try { await navigator.clipboard.writeText(a.value); toast('الرسالة اتنسخت'); } catch { a.select(); toast('انسخها من المربع', true); } }
    if (e.target.closest('[data-msave]')) {
      const b = e.target.closest('button'); b.disabled = true;
      const { error: er } = await sb.from('bot_config').update({ [a.dataset.m]: a.value.trim(), updated_at: new Date().toISOString() }).eq('id', 1);
      b.disabled = false; if (er) return fail(er); toast('اتحفظت');
    }
  });
}

async function botView() {
  const main = shell('bot', '<div class="skeleton"></div>');
  let tab = 'q';
  let Q = [], A = [], C = null, OUT = [];
  const T = []; // محادثة التجربة
  const load = async () => {
    const [q, a, c] = await Promise.all([
      sb.from('bot_questions').select('*').eq('status', 'pending').order('created_at', { ascending: false }),
      sb.from('bot_answers').select('*').order('sort_order').order('id'),
      sb.from('bot_config').select('*').eq('id', 1).single(),
    ]);
    if (q.error || a.error || c.error) fail(q.error || a.error || c.error);
    Q = q.data || []; A = a.data || []; C = c.data;
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const { data: o } = await sb.from('booking_requests').select('id, name, phone, chalet_id, lang, chalets(code, title)').eq('status', 'accepted').eq('kind', 'rent').eq('check_out', today);
    OUT = o || [];
  };
  await load();
  if (!Q.length && !OUT.length) tab = 'a';
  const inp = 'min-height:44px;border:1px solid #E4DFD5;border-radius:12px;padding:8px 12px;font:inherit;width:100%';
  const draw = () => {
    main.innerHTML = `
      <div class="admin-top"><div><h1>المساعد الآلي</h1><p>المساعد بيرد على العملاء من بيانات الموقع ومن ردودك هنا. اللي مش عارفه بيسألك فيه.</p></div>
        <span class="badge ${C?.enabled ? 'badge-ok' : 'badge-off'}">${C?.enabled ? 'شغّال' : 'متوقف — لسه مش متربط بواتساب'}</span></div>
      <div class="tabs" role="tablist" style="margin-bottom:16px;max-width:620px">
        ${[['q', `أسئلة مستنية ردك (${num(Q.length)})`], ['a', `ردودك (${num(A.length)})`], ['t', 'جرّب المساعد'], ['s', 'الإعدادات']].map(([k, t]) => `<button role="tab" type="button" data-tab="${k}" aria-selected="${tab === k}">${t}</button>`).join('')}
      </div>
      ${tab === 'q' ? qHtml() : tab === 'a' ? aHtml() : tab === 't' ? tHtml() : sHtml()}`;
    if (tab === 't') { const l = $('#tlog', main); l.scrollTop = l.scrollHeight; $('#tin', main)?.focus(); }
  };
  const bub = (m) => {
    if (m.role === 'customer') return `<div style="align-self:flex-start;max-width:85%;background:#fff;border:1px solid #E4DFD5;border-radius:14px;padding:8px 12px;white-space:pre-line">${esc(m.body)}</div>`;
    if (m.role === 'note') return `<div class="muted" style="align-self:center;font-size:13px;text-align:center">${esc(m.body)}</div>`;
    return `<div style="align-self:flex-end;max-width:85%;background:#F3EBD9;border-radius:14px;padding:8px 12px;white-space:pre-line">${esc(m.body)}${(m.cards || []).map((c) => `<a href="${esc(c.link)}" target="_blank" rel="noopener" style="display:block;margin-top:8px;background:#fff;border-radius:12px;overflow:hidden;color:inherit;text-decoration:none">${c.img ? `<img src="${esc(c.img)}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block">` : ''}<div style="padding:8px 10px;font-size:14px"><b>${esc(c.title)}</b> — ${esc(c.village || '')}<br>كود ${esc(c.code)}${c.price ? ` · ${num(c.price)} جنيه${c.type === 'إيجار' ? ' في الليلة' : ''}` : ''}</div></a>`).join('')}${m.list ? `<a href="${esc(m.list)}" target="_blank" rel="noopener" dir="ltr" style="display:block;margin-top:8px;font-size:13px;word-break:break-all">${esc(m.list)}</a>` : ''}</div>`;
  };
  const tHtml = () => `
    <section class="box" style="max-width:620px">
      <p class="hint" style="margin:0 0 10px">اكتب كأنك عميل بيسأل على واتساب، وشوف المساعد هيرد إزاي. التجربة دي مش بتتبعت لحد.</p>
      <div id="tlog" style="display:flex;flex-direction:column;gap:8px;height:420px;overflow:auto;background:#FAF9F6;border-radius:14px;padding:12px;margin-bottom:10px">${T.length ? T.map(bub).join('') : '<div class="muted" style="margin:auto">مثلاً: عايز شاليه غرفتين في لاسياندا من 15 لـ 19 ديسمبر</div>'}</div>
      <form id="tform" style="display:flex;gap:8px"><input id="tin" name="t" required maxlength="500" autocomplete="off" placeholder="اكتب رسالة العميل" style="${inp};flex:1"><button class="btn btn-dark" type="submit">إرسال</button></form>
      ${T.length ? '<button class="linklike" type="button" data-treset style="margin-top:8px">ابدأ محادثة جديدة</button>' : ''}
    </section>`;
  const revLink = (b) => new URL(`index.html?chalet=${b.chalet_id}#review`, ROOT).href;
  const outHtml = () => OUT.length ? `<section class="box" style="margin-bottom:16px">
      <h2 style="margin-top:0">مغادرين النهارده</h2>
      <p class="hint" style="margin:0 0 10px">ابعتلهم رسالة التقييم بضغطة. (المساعد بيبعتها لوحده لو العميل كلمه النهارده)</p>
      ${OUT.map((b) => `<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:8px 0;border-top:1px solid #EEE">
        <span><b>${esc(b.name)}</b> · ${esc(b.chalets?.code || '')}</span>
        <a class="btn btn-dark" style="min-height:38px" target="_blank" rel="noopener" href="https://wa.me/${waNum(b.phone)}?text=${encodeURIComponent(b.lang === 'en' ? String(C?.review_msg_en || '').split('{link}').join(revLink(b)) : String(C?.review_msg || '').split('{اللينك}').join(revLink(b)))}">${icon('whatsapp')} ابعت رسالة التقييم</a>
      </div>`).join('')}
    </section>` : '';
  const qHtml = () => outHtml() + `<div class="req-grid">${Q.length ? Q.map((q) => `
    <article class="box req" data-q="${q.id}">
      <div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(q.customer_name || 'عميل')}</b><span class="muted" style="font-size:13px" dir="ltr">${esc(q.wa_phone)}</span></div>
      <div class="muted" style="font-size:13px">${new Date(q.created_at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' })}</div>
      <p style="margin:0;line-height:1.85;white-space:pre-line">${esc(q.question)}</p>
      <textarea data-ans rows="3" placeholder="اكتب الرد هنا" style="${inp}"></textarea>
      <label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" data-save checked> احفظ الرد ده في ردودي عشان المساعد يستخدمه بعد كده</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-dark" style="flex:1" type="button" data-send>إرسال الرد</button>
        <button class="btn btn-outline" type="button" data-dismiss>تجاهل</button>
      </div>
    </article>`).join('') : '<div class="empty">مفيش أسئلة مستنية ردك</div>'}</div>`;
  const aHtml = () => `
    <section class="box" style="margin-bottom:16px">
      <h2 style="margin-top:0">رد جديد</h2>
      <p class="hint" style="margin:0 0 10px">اكتب السؤال زي ما العميل بيسأله، والرد اللي عايز المساعد يقوله. مش لازم تكتب الأسعار والمواصفات، المساعد بياخدها من الموقع لوحده.</p>
      <form id="newans" style="display:flex;flex-direction:column;gap:10px">
        <input name="question" required maxlength="300" placeholder="مثلاً: فيه حمام سباحة؟" style="${inp}">
        <textarea name="answer" required maxlength="1500" rows="3" placeholder="مثلاً: أيوه، كل شاليهات لاسياندا قريبة من حمام السباحة والبحر" style="${inp}"></textarea>
        <button class="btn btn-gold" type="submit">إضافة</button>
      </form>
    </section>
    <div class="req-grid">${A.length ? A.map((a) => `
      <article class="box req" data-a="${a.id}">
        <input data-aq value="${esc(a.question)}" maxlength="300" style="${inp};font-weight:600">
        <textarea data-aa rows="3" maxlength="1500" style="${inp}">${esc(a.answer)}</textarea>
        <div style="display:flex;gap:8px"><button class="btn btn-outline" style="flex:1" type="button" data-asave>حفظ</button>
        <button class="icon-btn danger" type="button" data-adel aria-label="حذف" title="حذف"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div>
      </article>`).join('') : '<div class="empty">لسه مفيش ردود — ابدأ بأكتر الأسئلة اللي العملاء بيسألوها</div>'}</div>`;
  const sHtml = () => `
    <form class="box" id="botcfg" style="display:flex;flex-direction:column;gap:12px;max-width:620px">
      <label class="field">اسم المساعد<input name="assistant_name" required maxlength="60" value="${esc(C?.assistant_name || '')}" style="${inp}"></label>
      <label class="field">رسالة الترحيب<textarea name="greeting" rows="3" maxlength="500" style="${inp}">${esc(C?.greeting || '')}</textarea></label>
      <label class="field">سؤال إيجار ولا بيع<input name="ask_type_msg" maxlength="300" value="${esc(C?.ask_type_msg || '')}" style="${inp}"></label>
      <label class="field">رسالة المتابعة (بعد 3 ساعات لو العميل ما ردش على الشاليه)<textarea name="followup_msg" rows="2" maxlength="500" style="${inp}">${esc(C?.followup_msg || '')}</textarea></label>
      <label class="field">الرد على الفويس<textarea name="voice_msg" rows="2" maxlength="500" style="${inp}">${esc(C?.voice_msg || '')}</textarea></label>
      <label class="field">حدود المساعد (حاجات ما يعملهاش)<textarea name="rules" rows="4" maxlength="1500" style="${inp}">${esc(C?.rules || '')}</textarea></label>
      <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="enabled" ${C?.enabled ? 'checked' : ''}> المساعد شغّال</label>
      <button class="btn btn-gold" type="submit">حفظ</button>
    </form>`;
  main.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) { tab = t.dataset.tab; draw(); return; }
    if (e.target.closest('[data-treset]')) { T.length = 0; draw(); return; }
    const qc = e.target.closest('[data-q]');
    if (qc) {
      const q = Q.find((x) => x.id === Number(qc.dataset.q));
      if (e.target.closest('[data-dismiss]')) {
        await sb.from('bot_questions').update({ status: 'dismissed' }).eq('id', q.id);
      } else if (e.target.closest('[data-send]')) {
        const ans = $('[data-ans]', qc).value.trim();
        if (!ans) return toast('اكتب الرد الأول', true);
        qc.classList.add('busy');
        const { error } = await sb.from('bot_questions').update({ status: 'answered', answer: ans, answered_at: new Date().toISOString() }).eq('id', q.id);
        if (error) { qc.classList.remove('busy'); return fail(error); }
        if ($('[data-save]', qc).checked) await sb.from('bot_answers').insert({ question: q.question, answer: ans });
        let sent = false;
        if (C?.enabled) { const { data } = await sb.functions.invoke('wa-bot', { body: { action: 'owner_reply', id: q.id } }); sent = !!data?.sent; }
        toast(sent ? 'اتبعت الرد للعميل' : C?.enabled ? 'اتحفظ الرد، بس ما اتبعتش — جرّب تبعته من واتساب' : 'اتحفظ الرد');
      } else return;
      await load(); draw(); return;
    }
    const ac = e.target.closest('[data-a]');
    if (ac) {
      const id = Number(ac.dataset.a);
      if (e.target.closest('[data-asave]')) {
        const { error } = await sb.from('bot_answers').update({ question: $('[data-aq]', ac).value.trim(), answer: $('[data-aa]', ac).value.trim(), updated_at: new Date().toISOString() }).eq('id', id);
        if (error) return fail(error);
        toast('اتحفظ');
      } else if (e.target.closest('[data-adel]')) {
        if (!(await confirmBox('حذف الرد؟', 'المساعد مش هيستخدم الرد ده تاني.'))) return;
        const { error } = await sb.from('bot_answers').delete().eq('id', id);
        if (error) return fail(error);
        await load(); draw();
      }
    }
  });
  main.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (e.target.id === 'tform') {
      const text = String(fd.get('t')).trim();
      if (!text) return;
      const history = T.filter((m) => m.role !== 'note').map((m) => ({ role: m.role, body: m.body + (m.cards || []).map((c) => ` [شاليه ${c.code}]`).join('') + (m.list ? ' [لينك الشاليهات]' : '') }));
      T.push({ role: 'customer', body: text }); draw();
      e.target.classList.add('busy');
      const { data, error } = await sb.functions.invoke('wa-bot', { body: { action: 'test', text, history } });
      if (error || data?.error) T.push({ role: 'note', body: 'المساعد مش شغال لسه — ' + (data?.error || 'جرّب تاني بعد شوية') });
      else {
        T.push({ role: 'bot', body: data.reply || (data.need_owner ? 'تمام، هتأكد من المعلومة دي وأرجعلك في أقرب وقت.' : ''), cards: data.cards, list: data.list });
        (data.extra || []).forEach((x) => T.push({ role: 'bot', body: x }));
        if (data.lead) T.push({ role: 'note', body: 'هنا هيوصلك ملخص عرض الشاليه: ' + data.lead });
        if (data.need_owner) T.push({ role: 'note', body: 'في الحقيقة السؤال ده هيوصلك عشان ترد عليه: ' + (data.owner_question || text) });
        if (data.booking_ready) T.push({ role: 'note', body: 'هنا هيوصلك تنبيه إن العميل جاهز يحجز' });
      }
      draw(); return;
    }
    if (e.target.id === 'newans') {
      const { error } = await sb.from('bot_answers').insert({ question: String(fd.get('question')).trim(), answer: String(fd.get('answer')).trim() });
      if (error) return fail(error);
      toast('اتضاف الرد');
    } else if (e.target.id === 'botcfg') {
      const { error } = await sb.from('bot_config').update({ assistant_name: String(fd.get('assistant_name')).trim(), greeting: String(fd.get('greeting')).trim(), rules: String(fd.get('rules')).trim(), ask_type_msg: String(fd.get('ask_type_msg')).trim(), ...Object.fromEntries(['followup_msg', 'voice_msg'].map((k) => [k, String(fd.get(k) || '').trim()])), enabled: !!fd.get('enabled'), updated_at: new Date().toISOString() }).eq('id', 1);
      if (error) return fail(error);
      toast('اتحفظت الإعدادات');
    }
    await load(); draw();
  });
  draw();
}

// ============ تقويم الحجوزات ============
// اختيار شاليه من قايمة فيها بحث: بيتجاهل الشرطة والنقطة والمسافة والحروف الكبيرة، وبيفهم الأرقام العربي
const plain = (x) => String(x || '').toLowerCase().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ڤ/g, 'ف').replace(/[\s_.\-·]/g, '');
const pickChalet = (list, cur) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg pk'; let out = null;
  d.innerHTML = `<div class="post-h"><b>اختار الشاليه</b><button class="btn" type="button" data-x>إغلاق</button></div><input type="search" class="sh-q" placeholder="دور بالكود أو الاسم" aria-label="دور على شاليه" autocomplete="off" enterkeyhint="search"><div class="pk-l"></div>`;
  const q = d.querySelector('input'); const box = d.querySelector('.pk-l'); let hits = list;
  const draw = () => { const k = plain(q.value); hits = list.filter((c) => !k || plain(c.code).includes(k) || plain(c.title).includes(k)); box.innerHTML = hits.map((c) => `<button type="button" data-c="${c.id}" ${c.id === cur ? 'aria-current="true"' : ''}><b><bdi dir="ltr">${esc(c.code)}</bdi></b>${c.title && c.title !== c.code ? `<small>${esc(c.title)}</small>` : ''}</button>`).join('') || '<p class="xs-empty">مفيش شاليه بالاسم ده</p>'; };
  q.oninput = () => { draw(); box.scrollTop = 0; }; q.onkeydown = (e) => { if (e.key === 'Enter' && hits.length === 1) { out = hits[0].id; d.close(); } };
  d.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) out = b.dataset.c; if (b || e.target === d || e.target.closest('[data-x]')) d.close(); };
  d.onclose = () => { d.remove(); res(out); }; draw(); document.body.append(d); d.showModal(); const on = box.querySelector('[aria-current]'); if (on) box.scrollTop = on.offsetTop - box.offsetTop - 60;
});
// دوسة على يوم محجوز في التقويم: مين، ومن إمتى لإمتى، و«اطلب رأيه» لو الإقامة خلصت
async function dayBooking(r) {
  const { data } = await sb.from('bookings').select('*').eq(r.booking_id ? 'id' : 'request_id', r.booking_id || r.request_id).limit(1); const b = (data || [])[0]; if (!b) return false;
  const ph = String(b.phone || '').replace(/\D/g, ''); const wa = ph.startsWith('0') ? `2${ph}` : ph; const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d';
  d.innerHTML = `<div class="sh-dh"><b>${esc(b.tenant || 'عميل')}</b></div><p>${esc((b.chalet_label || '').split(' · ')[0])} · ${dstr(b.check_in)} لـ ${dstr(b.check_out)} · ${num(b.nights)} ${Number(b.nights) === 1 ? 'ليلة' : 'ليالي'}</p>
    ${ph ? `<div class="olink-act"><a class="btn" href="tel:${esc(b.phone)}">اتصل</a><a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">واتساب</a></div>` : ''}${rvBtn(b)}${b.status === 'active' ? '<button class="btn sh-om" type="button" data-om>رسالة صاحب الشاليه</button>' : ''}${b.status === 'active' && ph ? `<a class="btn sh-om" href="${contactUrl(b.stay_key)}">أضف جهة اتصال المستأجر</a>` : ''}
    <div class="olink-act"><a class="btn" href="#/ledger/${b.id}">تفاصيل الحجز</a><button class="btn" type="button" data-x>إغلاق</button></div>`;
  document.body.append(d); const om = d.querySelector('[data-om]'); if (om) om.onclick = () => { d.close(); sendOwner(b.id); }; d.onclose = () => d.remove(); d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]') || e.target.closest('a[href^="#/"]')) d.close(); }; d.showModal(); return true;
}
async function calendarView() {
  const main = shell('calendar', '<div class="skeleton"></div>');
  const [{ data: chalets, error }, { data: links }] = await Promise.all([sb.from('chalets').select('id, code, title, offer_type, price_night, weekend_price').eq('offer_type', 'rent').order('code'), sb.from('owner_links').select('chalet_id, token')]);
  if (error) return fail(error);
  if (!chalets.length) { main.innerHTML = '<div class="empty">مفيش شاليهات إيجار لسه</div>'; return; }
  const OL = new Map((links || []).map((x) => [x.chalet_id, x.token]));
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  let cid = q.get('c') && chalets.some((c) => c.id === q.get('c')) ? q.get('c') : chalets[0].id;
  // الشهور ورا بعض وبتتحرك لفوق: من الشهر ده ولسنة قدام، واللي فات بزرار
  const t0 = new Date(); let from = 0; const MON = (k) => new Date(t0.getFullYear(), t0.getMonth() + k, 1);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let blocked = new Map(); let pending = new Map();
  async function load() {
    const a = iso(MON(from)); const b = iso(new Date(t0.getFullYear(), t0.getMonth() + 12, 0));
    const [{ data: bd, error: e1 }, { data: rq }, { data: po }] = await Promise.all([
      sb.from('blocked_dates').select('day, request_id, booking_id, inquiry_id, by_owner, booking_requests(name), bookings(tenant)').eq('chalet_id', cid).gte('day', a).lte('day', b),
      sb.from('booking_requests').select('id, name, check_in, check_out').eq('chalet_id', cid).eq('status', 'pending').eq('kind', 'rent').lte('check_in', b).gte('check_out', a),
      sb.from('price_offers').select('id, kind, price, start_day, end_day').eq('chalet_id', cid).eq('status', 'approved').gte('end_day', a),
    ]);
    off = po || [];
    if (e1) fail(e1);
    blocked = new Map((bd || []).map((r) => [r.day, r])); pending = new Map();
    (rq || []).forEach((r) => { for (let d = r.check_in; d < r.check_out; d = addDays(d, 1)) pending.set(d, r.name); });
  }
  // زي تقويم إير بي إن بي: أيام الأسبوع فوق كل شهر، سعر الليلة تحت الرقم، والحجز شريط باسم العميل
  let off = []; let wkd = [4, 5];
  const price = (k) => { const c = chalets.find((x) => x.id === cid); const o = off.filter((x) => k >= x.start_day && k <= x.end_day).sort((a, b) => (b.kind === 'season') - (a.kind === 'season') || b.id - a.id)[0]; return o ? o.price : wkd.includes(new Date(`${k}T00:00:00`).getDay()) ? c.weekend_price ?? c.price_night : c.price_night; };
  const at = (k) => { const d = new Date(`${k}T00:00:00`); const lead = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 1) % 7; const i = lead + d.getDate() - 1; return [Math.floor(i / 7) + 1, (i % 7) + 1]; };
  const stay = (k) => { const b = blocked.get(k); if (b && (b.request_id || b.booking_id)) return { id: `b${b.booking_id || b.request_id}`, n: b.booking_requests?.name || b.bookings?.tenant || 'محجوز', c: '' }; if (b && b.inquiry_id) return { id: `i${b.inquiry_id}`, n: 'محجوز لعميل ساعة', c: 'hold' }; return !b && pending.has(k) ? { id: `p${pending.get(k)}`, n: `طلب: ${pending.get(k)}`, c: 'ask' } : null; };
  const cell = (k) => {
    const b = blocked.get(k); const st = stay(k); const past = k < todayISO(); const [r, c] = at(k); const shut = b && !st;
    const label = st ? st.n : shut ? (b.by_owner ? 'قفله المالك' : 'مقفول') : ''; const p = price(k);
    return `<button type="button" class="ab-c ${st ? 'st' : ''} ${shut ? `off ${b.by_owner ? 'own' : ''}` : ''} ${past ? 'past' : ''} ${k === todayISO() ? 'now' : ''}" style="grid-area:${r}/${c}" data-day="${k}" data-l="${esc(label)}" aria-label="${dstr(k)} ${esc(label || 'فاضي')}" ${past && !label ? 'disabled' : ''}><b>${num(Number(k.slice(8)))}</b>${st ? '' : `<small>${shut ? (b.by_owner ? 'المالك' : 'مقفول') : past || !p ? '' : nf0(p)}</small>`}</button>`;
  };
  const bars = (ks) => { const out = []; let s = null; ks.forEach((k, i) => { const x = stay(k); const [r, c] = at(k); if (s && x && x.id === s.id && s.r === r) { s.e = c; } else { if (s) out.push(s); s = x ? { ...x, r, s: c, e: c, first: i > 0 ? stay(ks[i - 1])?.id !== x.id : stay(addDays(k, -1))?.id !== x.id } : null; } if (s) s.last = stay(addDays(k, 1))?.id !== s.id; }); if (s) out.push(s);
    return out.map((x) => `<span class="ab-b ${x.c} ${x.s === x.e ? 'one' : ''} ${x.first ? 'f' : ''} ${x.last ? 'l' : ''}" style="grid-area:${x.r}/${x.s}/auto/${x.e + 1}">${esc(x.n)}</span>`).join(''); };
  const month = (n) => { const m = MON(n); const ks = Array.from({ length: new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate() }, (_, i) => iso(new Date(m.getFullYear(), m.getMonth(), i + 1)));
    return `<section class="cal-m" data-n="${n}"><h2>${MONTHS_AR[m.getMonth()]} ${yr(m.getFullYear())}</h2><div class="ab-w">${['سبت', 'أحد', 'إتنين', 'تلات', 'أربع', 'خميس', 'جمعة'].map((w) => `<span>${w}</span>`).join('')}</div><div class="ab-g">${ks.map(cell).join('')}${bars(ks)}</div></section>`; };
  const months = () => { $('#cal-ms', main).innerHTML = Array.from({ length: 12 - from }, (_, i) => month(from + i)).join(''); };
  main.innerHTML = `
    <div class="cal-bar"><div class="cal-pick"><button type="button" id="ch" class="ch-b" aria-haspopup="dialog"><span></span>${icon('search')}</button><button class="btn btn-outline" type="button" data-olink>لينك المالك</button></div></div>
    <p class="hint">دوس على يوم فاضي يتقفل، ودوس تاني يتفتح. دوس على الحجز تشوف العميل، ولو خلص إقامته تطلب رأيه.</p>
    <button class="linklike cal-prev" type="button" data-prev>الشهور اللي فاتت</button>
    <div id="cal-ms"></div>`;
  $('.cal-bar', main).style.top = `${$('.a-top')?.offsetHeight || 0}px`;
  const reload = async () => { await load(); months(); };
  const chName = () => { const c = chalets.find((x) => x.id === cid); $('#ch span', main).innerHTML = `<bdi dir="ltr">${esc(c.code)}</bdi>${c.title && c.title !== c.code ? ` · ${esc(c.title)}` : ''}`; }; chName();
  $('#ch', main).onclick = async () => { const id = await pickChalet(chalets, cid); if (!id || id === cid) return; cid = id; chName(); await reload(); };
  main.addEventListener('click', async (e) => {
    if (e.target.closest('[data-olink]')) return ownerLinkBox(chalets.find((x) => x.id === cid), OL);
    if (e.target.closest('[data-prev]')) { const first = $('.cal-m', main); const y = first.getBoundingClientRect().top; const n = first.dataset.n; from -= 3; await reload(); scrollBy(0, $(`.cal-m[data-n="${n}"]`, main).getBoundingClientRect().top - y); return; }
    const c = e.target.closest('[data-day]'); if (!c || c.classList.contains('busy')) return;
    const k = c.dataset.day; const b = blocked.get(k);
    if (b && (b.request_id || b.booking_id)) { c.classList.add('busy'); const ok = await dayBooking(b); c.classList.remove('busy'); if (ok) return; }
    if (k < todayISO() || (b && (b.request_id || b.booking_id || b.inquiry_id))) return c.dataset.l && toast(`${dstr(k)}: ${c.dataset.l}`);
    c.classList.add('busy');
    const { error: er } = b
      ? await sb.from('blocked_dates').delete().eq('chalet_id', cid).eq('day', k).is('request_id', null).is('booking_id', null)
      : await sb.from('blocked_dates').insert({ chalet_id: cid, day: k });
    if (er) { c.classList.remove('busy'); return fail(er); }
    if (b) blocked.delete(k); else blocked.set(k, { day: k });
    c.outerHTML = cell(k); // اليوم نفسه بس بيتغير، والصفحة تفضل مكانها
  });
  const { data: ss } = await sb.from('site_settings').select('theme').eq('id', 1).maybeSingle(); if (Array.isArray(ss?.theme?.rules?.weekend)) wkd = ss.theme.rules.weekend.map(Number);
  await reload();
}


// ============ الملاك: لينك كل مالك + الموافقة على أسعاره وعروضه ============
let OWN_MONTH = new Date().toISOString().slice(0, 7);
async function ownersView() {
  const main = shell('owners', '<div class="skeleton"></div>');
  const [{ data: chalets, error }, { data: links }, { data: reqs }, { data: offers }, books, oPr] = await Promise.all([
    sb.from('chalets').select('id, code, title, price_night, weekend_price, price_week').eq('offer_type', 'rent').order('code').then(((pv) => async (r) => { if (r.data) await withPriv(r.data, pv); return r; })(privAll())),
    sb.from('owner_links').select('chalet_id, token, owner_name, owner_title, owner_phone, unit_no'),
    sb.from('owner_price_requests').select('*').eq('status', 'pending'),
    sb.from('price_offers').select('id, chalet_id, start_day, end_day, price, status, by_owner, promote').eq('kind', 'offer').neq('status', 'rejected').gte('end_day', new Date().toISOString().slice(0, 10)).order('start_day'),
    loadBookings(), sb.rpc('offer_owner_prices').then((r) => r),
  ]);
  { const M = new Map((oPr?.data || []).map((x) => [x.id, x.owner_price])); (offers || []).forEach((o) => { o.owner_price = M.get(o.id) ?? null; }); }
  if (error) return fail(error);
  // تقرير الشهر لكل مالك: حقه = الإيجار ناقص عمولتك
  const [ry, rmn] = OWN_MONTH.split('-').map(Number);
  const mName = `${MONTHS_AR[rmn - 1]} ${yr(ry)}`;
  const monthOpts = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const k = d.toISOString().slice(0, 7); return `<option value="${k}" ${k === OWN_MONTH ? 'selected' : ''}>${MONTHS_AR[d.getMonth()]} ${yr(d.getFullYear())}</option>`; }).join('');
  const rep = (cid) => {
    const list = (books || []).filter((b) => b.chalet_id === cid && b.status === 'active' && b.check_in.slice(0, 7) === OWN_MONTH).sort((a, b) => a.check_in.localeCompare(b.check_in));
    const share = (b) => Math.max(Number(b.rent_total || 0) - Number(b.my_commission || 0), 0);
    return { list, nights: list.reduce((x, b) => x + Number(b.nights || 0), 0), total: list.reduce((x, b) => x + share(b), 0), share, un: noCm(list) };
  };
  const repMsg = (o, c, r) => (r.list.length ? summaryText({ code: c.code, unit: o?.unit_no, period: mName, list: r.list.map((b) => ({ ...b, housekeeping: ownHk(b) })) }) : `ملخص حجوزات ${unitOf(c.code, o?.unit_no)}\nالفترة: ${mName}\n\nمفيش حجوزات عن طريقي الشهر ده.`);
  const L = new Map((links || []).map((x) => [x.chalet_id, x.token]));
  const LN = new Map((links || []).map((x) => [x.chalet_id, x]));
  const m = (v) => (v == null ? '—' : money(v));
  const dd = (s) => new Date(s).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  main.innerHTML = `
    <div class="admin-top"><div><h1>الملاك</h1><p>ابعت لكل صاحب شاليه لينك يقفل منه الأيام اللي أجّرها، ويبعت أسعاره وعروضه. أي سعر أو عرض بيوصلك هنا الأول. اكتب سعرك جنب سعره، ودوس «موافق».</p></div></div>
    <div class="own-month"><label>تقرير شهر <select id="own-m">${monthOpts}</select></label><small>حق المالك = الإيجار ناقص عمولتك، من حجوزات الشيت</small></div>
    <div class="own-list">${chalets.map((c) => {
      const tok = L.get(c.id); const rq = (reqs || []).find((r) => r.chalet_id === c.id); const of = (offers || []).filter((o) => o.chalet_id === c.id);
      const R = rep(c.id); const O = LN.get(c.id);
      const repLine = `<div class="own-rep"><div><b>${mName}</b><span>${R.list.length ? `${num(R.list.length)} حجز · ${num(R.nights)} ليلة${R.un ? '' : ` · حقه ${LM(R.total)}`}` : 'مفيش حجوزات'}</span></div>${R.un ? `<small>حدد عمولتك في ${num(R.un)} حجز الأول، عشان حق المالك يطلع مظبوط</small>` : O?.owner_phone ? `<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="${ownerWa(O, repMsg(O, c, R))}">${icon('whatsapp')} ابعتله التقرير</a>` : '<small>سجّل رقم المالك علشان تبعتله التقرير</small>'}</div>`;
      return `<div class="box own-card" data-cid="${c.id}">
        <div class="own-head"><b><bdi dir="ltr">${esc(c.code)}</bdi></b>${c.title && c.title !== c.code ? `<span>${esc(c.title)}</span>` : ''}</div>
        ${tok ? `<div class="own-link">${ownerFields(LN.get(c.id))}<input class="own-url" readonly value="${esc(ownerHref(c.code, tok))}">
            <div class="own-act"><button class="btn" type="button" data-copy>نسخ اللينك</button><a class="btn btn-dark" target="_blank" rel="noopener" href="${ownerWa(LN.get(c.id), ownerMsg(LN.get(c.id), c.code, ownerHref(c.code, tok)))}">ابعته واتساب</a><button class="btn ghost" type="button" data-new>تغيير اللينك</button><button class="btn ghost" type="button" data-off>إلغاء اللينك</button></div></div>`
          : '<div class="own-link"><button class="btn btn-dark" type="button" data-new>اعمل لينك للمالك</button></div>'}
        ${tok ? repLine : ''}
        ${c.owner_night == null && c.owner_weekend == null ? '' : `<div class="own-pr"><b></b><b>سعر المالك</b><b>سعرك</b>
          ${[['الليلة', 'night', c.owner_night, c.price_night], ['خميس وجمعة', 'weekend', c.owner_weekend, c.weekend_price]].filter((x) => x[2] != null).map(([l, k, a, b]) => `<span>${l}</span><input type="number" inputmode="numeric" min="0" step="50" data-ow="${k}" value="${a ?? ''}" placeholder="اكتبه" aria-label="سعر المالك، ${l}"><input type="number" inputmode="numeric" min="0" step="50" data-my="${k}" value="${b ?? ''}" placeholder="اكتبه" aria-label="سعرك، ${l}">`).join('')}
          <button class="btn btn-dark" type="button" data-psave hidden>احفظ الأسعار</button></div>`}
        ${rq ? `<div class="own-req"><b>أسعار جديدة من المالك</b>
            <table><tr><th></th><th>سعر المالك</th><th>الويب سايت</th><th>الحالي</th></tr>
            <tr><td>الليلة</td><td>${m(rq.night)}</td><td><input class="own-price" type="number" min="0" step="50" data-sp="night" placeholder="سعرك"></td><td>${m(c.price_night)}</td></tr>
            <tr><td>خميس وجمعة</td><td>${m(rq.weekend)}</td><td>${rq.weekend != null ? `<input class="own-price" type="number" min="0" step="50" data-sp="weekend" placeholder="سعرك">` : '—'}</td><td>${m(c.weekend_price)}</td></tr>
            <tr><td>الأسبوع</td><td>${m(rq.week)}</td><td>${rq.week != null ? `<input class="own-price" type="number" min="0" step="50" data-sp="week" placeholder="سعرك">` : '—'}</td><td>${m(c.price_week)}</td></tr></table>
            <div class="own-act"><button class="btn btn-dark" type="button" data-ok-req="${rq.id}">موافق</button><button class="btn ghost" type="button" data-no-req="${rq.id}">رفض</button></div></div>` : ''}
        ${of.length ? `<div class="own-offs"><b>العروض</b>${of.map((o) => `<div class="own-off"><div class="own-ot"><b>${dd(o.start_day)} – ${dd(o.end_day)}</b>${o.status === 'pending' ? '<span class="ch d">مستني موافقتك</span>' : '<span class="ch g">شغال</span>'}</div><div class="own-op"><span><small>سعر المالك</small>${m(o.owner_price)}</span><span><small>الويب سايت</small>${o.status === 'pending' ? `<input class="own-price" type="number" inputmode="numeric" min="0" step="50" data-op="${o.id}" placeholder="سعرك">` : m(o.price)}</span></div>${o.promote ? '<small>عايزه يظهر في «عروض خاصة»</small>' : ''}${o.status === 'pending' ? `<div class="own-act"><button class="btn btn-dark" type="button" data-ok-off="${o.id}">موافق</button><button class="btn ghost" type="button" data-no-off="${o.id}">رفض</button></div>` : ''}</div>`).join('')}</div>` : ''}
      </div>`;
    }).join('')}</div>`;
  main.oninput = (e) => { if (e.target.matches('[data-ow], [data-my]')) e.target.closest('.own-pr').querySelector('[data-psave]').hidden = false; };
  main.onchange = async (e) => {
    if (e.target.id === 'own-m') { OWN_MONTH = e.target.value; return ownersView(); }
    if (e.target.dataset.ofield) {
      const cid = e.target.closest('[data-cid]').dataset.cid;
      const { error: er } = await sb.from('owner_links').update({ [e.target.dataset.ofield]: e.target.value.trim() || null }).eq('chalet_id', cid);
      if (!er && e.target.dataset.ofield === 'owner_name') await savePriv(cid, { owner_name: e.target.value.trim() || null });
      if (er) return fail(er); toast('اتحفظ'); return ownersView();
    }
  };
  main.onclick = async (e) => {
    const card = e.target.closest('[data-cid]'); if (!card) return;
    const cid = card.dataset.cid; const b = e.target.closest('button'); if (!b) return;
    let er = null;
    if (b.matches('[data-psave]')) {
      const c = chalets.find((x) => x.id === cid); const was = { ow: { night: c.owner_night, weekend: c.owner_weekend }, my: { night: c.price_night, weekend: c.weekend_price } };
      const g = (a, k) => { const x = card.querySelector(`[data-${a}="${k}"]`); return !x ? was[a][k] : x.value === '' ? null : Number(x.value); };
      const on = g('ow', 'night'); const ow = g('ow', 'weekend'); const mn = g('my', 'night'); const mw = g('my', 'weekend');
      if (c.price_night != null && !(mn > 0)) return toast('اكتب سعرك في الليلة', true);
      if (((on && mn && mn < on) || (ow && (mw ?? mn) && (mw ?? mn) < ow)) && !(await confirmBox('سعرك أقل من سعر المالك', 'كده هتأجّر بأقل من اللي المالك طالبه. تحفظ برضه؟', 'احفظ'))) return;
      b.disabled = true; const { error: e1 } = await savePriv(cid, { owner_night: on, owner_weekend: ow }); const chg = mn !== c.price_night || mw !== c.weekend_price;
      const { error: e2 } = e1 || !chg ? { error: e1 } : await sb.from('chalets').update({ price_night: mn, weekend_price: mw }).eq('id', cid); b.disabled = false; if (e2) return fail(e2);
      Object.assign(c, { owner_night: on, owner_weekend: ow, price_night: mn, weekend_price: mw }); b.hidden = true; return toast(chg ? 'اتحفظ، وسعرك هينزل على الويب سايت خلال دقايق' : 'سعر المالك اتحفظ');
    }
    if (b.dataset.okReq || b.dataset.okOff) { const box = b.closest('.own-req, .own-off'); const miss = $$('.own-price', box).find((x) => !(Number(x.value) > 0)); if (miss) { miss.focus(); return toast('اكتب سعرك الأول', true); } }
    if (b.matches('[data-copy]')) { const u = card.querySelector('.own-url'); u.select(); try { await navigator.clipboard.writeText(u.value); } catch { document.execCommand('copy'); } b.textContent = 'اتنسخ'; return; }
    if (b.matches('[data-new]')) { if (L.has(cid) && !confirm('هيتعمل لينك جديد، والقديم هيبطل يشتغل. متأكد؟')) return; ({ error: er } = await sb.from('owner_links').upsert({ chalet_id: cid, token: (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '') })); }
    else if (b.matches('[data-off]')) { if (!confirm('اللينك هيبطل يشتغل. متأكد؟')) return; ({ error: er } = await sb.from('owner_links').update({ token: null }).eq('chalet_id', cid)); }
    else if (b.dataset.okReq) { const g = (k) => { const x = card.querySelector(`[data-sp="${k}"]`); return x && x.value !== '' ? Number(x.value) : null; }; ({ error: er } = await sb.rpc('approve_owner_prices', { p_id: Number(b.dataset.okReq), p_night: g('night'), p_weekend: g('weekend'), p_week: g('week') })); }
    else if (b.dataset.noReq) ({ error: er } = await sb.from('owner_price_requests').update({ status: 'rejected' }).eq('id', b.dataset.noReq));
    else if (b.dataset.okOff) { const x = card.querySelector(`[data-op="${b.dataset.okOff}"]`); ({ error: er } = await sb.rpc('approve_offer', { p_id: Number(b.dataset.okOff), p_price: x && x.value !== '' ? Number(x.value) : null })); }
    else if (b.dataset.noOff) ({ error: er } = await sb.from('price_offers').update({ status: 'rejected' }).eq('id', b.dataset.noOff));
    else return;
    if (er) return fail(er);
    // بعد أي موافقة أو رفض: الصفحة تفضل عند نفس الشاليه، مش ترجع لأولها
    const y0 = card.getBoundingClientRect().top;
    await refreshPending(); await ownersView();
    const nc = document.querySelector(`[data-cid="${cid}"]`);
    if (nc) window.scrollBy(0, nc.getBoundingClientRect().top - y0);
    if (b.dataset.okOff || b.dataset.okReq) toast('اتوافق، وهيظهر على الويب سايت خلال دقايق');
    else if (b.dataset.noOff || b.dataset.noReq) toast('اترفض');
  };
}

// ============ أسعار المواسم: أيام بسعر مختلف (زي رأس السنة) لكل الشاليهات من شاشة واحدة ============
let SEA_EDIT = null;
async function seasonsView() {
  const main = shell('seasons', '<div class="skeleton"></div>');
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: chalets, error }, { data: rows, error: e2 }] = await Promise.all([
    sb.from('chalets').select('id, code, title, title_en, rooms, is_villa, price_night, weekend_price').eq('offer_type', 'rent').order('code'),
    sb.from('price_offers').select('id, chalet_id, start_day, end_day, price, label, label_en').eq('kind', 'season').gte('end_day', today).order('start_day'),
  ]);
  if (error || e2) return fail(error || e2);
  const key = (r) => `${r.label || ''}|${r.start_day}|${r.end_day}`;
  const groups = new Map();
  (rows || []).forEach((r) => { const k = key(r); if (!groups.has(k)) groups.set(k, { k, label: r.label, label_en: r.label_en, from: r.start_day, to: r.end_day, rows: [] }); groups.get(k).rows.push(r); });
  const G = SEA_EDIT ? groups.get(SEA_EDIT) : null;
  const priceOf = (cid) => { const r = G && G.rows.find((x) => x.chalet_id === cid); return r ? r.price : ''; };
  const dd = (s) => new Date(s).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
  const top = (c) => Math.max(Number(c.price_night) || 0, Number(c.weekend_price) || 0);
  main.innerHTML = `
    <div class="admin-top"><div><h1>أسعار المواسم</h1><p>حدد أيام الموسم (زي رأس السنة) وسعر الليلة لكل شاليه. العميل هيشوف السعر ده في التقويم وفي حساب الحجز، ومكتوب جنبه اسم الموسم. الشاليه اللي سعره فاضي يفضل بسعره العادي.</p></div></div>
    ${groups.size ? `<div class="box"><h2 class="sec-h">المواسم الجاية</h2>${[...groups.values()].map((g) => `<div class="own-off sea-o"><span><b>${esc(g.label || '')}</b> · ${dd(g.from)} – ${dd(g.to)} · ${num(g.rows.length)} شاليه</span><span class="own-act"><button class="btn btn-outline btn-sm" type="button" data-edit="${esc(g.k)}">تعديل</button><button class="btn ghost" type="button" data-del="${esc(g.k)}">حذف</button></span></div>`).join('')}</div>` : ''}
    <form class="box" id="sea-f">
      <h2 class="sec-h">${G ? 'تعديل الموسم' : 'موسم جديد'}</h2>
      <label class="field">اسم الموسم (هيظهر للعميل)<input name="label" required maxlength="40" placeholder="سعر رأس السنة" value="${esc(G?.label || '')}"></label>
      <label class="field">الاسم بالإنجليزي (للنسخة الإنجليزي)<input name="label_en" maxlength="40" placeholder="New Year rate" dir="ltr" value="${esc(G?.label_en || '')}"></label>
      <div class="two-d"><label class="field">أول ليلة<input type="date" name="from" required value="${G?.from || ''}"></label><label class="field">آخر ليلة<input type="date" name="to" required value="${G?.to || ''}"></label></div>
      <p class="hint">آخر ليلة يعني آخر ليلة العميل بيبات فيها بالسعر ده، مش يوم المغادرة.</p>
      <div class="sea-s"><input type="search" class="sh-q" placeholder="دور باسم الشاليه أو الكود" aria-label="دور على شاليه" autocomplete="off" enterkeyhint="search">
        <div class="ut" role="group" aria-label="نوع الوحدة"></div>
        <div class="ut-n"><span aria-live="polite"></span><button class="linklike" type="button">امسح الاختيارات</button></div></div>
      <div class="sea-p"><span>زيادة على أعلى سعر عادي</span><i><input class="own-price" type="number" inputmode="numeric" id="sea-pct" min="0" max="500" step="5" placeholder="40">٪</i><button type="button" class="btn btn-outline btn-sm" id="sea-apply">طبّق على كل الشاليهات</button></div>
      <div class="table-wrap"><table><thead><tr><th>الشاليه</th><th>السعر العادي</th><th>سعر الموسم / الليلة</th></tr></thead><tbody>
        ${(chalets || []).map((c) => `<tr data-row="${c.id}"><td><b>${esc(c.code)}</b> <span class="muted">${esc(c.title || '')}</span></td><td>${money(c.price_night)}${c.weekend_price && Number(c.weekend_price) !== Number(c.price_night) ? ` · ويك إند ${money(c.weekend_price)}` : ''}</td><td><input class="own-price" type="number" min="0" step="50" data-sp="${c.id}" data-top="${top(c)}" value="${priceOf(c.id)}"></td></tr>`).join('')}
      </tbody></table></div><p class="empty sea-no" hidden>مفيش شاليه بالاختيارات دي</p>
      <p class="hint sea-c" aria-live="polite"></p>
      <div class="own-act" style="margin-top:16px"><button class="btn btn-dark" type="submit">${G ? 'احفظ التعديل' : 'احفظ الموسم'}</button>${G ? '<button class="btn ghost" type="button" id="sea-cancel">إلغاء</button>' : ''}</div>
    </form>`;
  const f = $('#sea-f', main);
  // البحث والنوع بيخفوا الصفوف بس: أي سعر مكتوب بيفضل محفوظ في مكانه وبيتحفظ مع الموسم
  const sq = $('.sea-s .sh-q', f); const ut = $('.ut', f); const utn = $('.ut-n', f); let unit = '';
  const filled = () => { const l = $$('[data-sp]', f).filter((i) => Number(i.value) > 0); const n = l.length; const h = l.filter((i) => i.closest('[data-row]').hidden).length; $('.sea-c', f).textContent = n ? `هيتحفظ سعر الموسم لـ ${chCount(n)}${h ? `، منهم ${num(h)} مش ظاهرين دلوقتي` : ''}` : 'لسه ما كتبتش سعر لأي شاليه'; };
  const sift = () => {
    const base = findChalets(chalets, sq.value); const list = base.filter((c) => unit === '' || unitKind(c) === unit); const on = new Set(list.map((c) => c.id)); const any = !!sq.value.trim() || unit !== '';
    $$('[data-row]', f).forEach((t) => { t.hidden = !on.has(t.dataset.row); }); $('.table-wrap', f).hidden = !list.length; $('.sea-no', f).hidden = !!list.length;
    ut.innerHTML = unitBtns(chalets, base, unit); utn.firstElementChild.textContent = chCount(list.length); utn.lastElementChild.hidden = !any;
    const ap = $('#sea-apply', f); ap.disabled = !list.length; ap.textContent = any ? `طبّق على ${list.length === 1 ? 'الشاليه الظاهر' : `الظاهرين بس (${num(list.length)})`}` : 'طبّق على كل الشاليهات'; filled();
  };
  const wipe = () => { sq.value = ''; unit = ''; sift(); };
  sq.oninput = sift; sq.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); sq.blur(); } };
  ut.onclick = (e) => { const b = e.target.closest('[data-u]'); if (!b) return; const k = b.dataset.u === '' ? '' : Number(b.dataset.u); unit = unit === k ? '' : k; sift(); ut.querySelector(`[data-u="${unit}"]`)?.focus({ preventScroll: true }); };
  utn.lastElementChild.onclick = wipe;
  f.addEventListener('input', (e) => { if (e.target.matches('[data-sp]')) filled(); });
  // سعر مكتوب غلط في صف مخفي: يظهر عشان يتصلح
  f.addEventListener('invalid', (e) => { if (e.target.closest('[data-row]')?.hidden) wipe(); }, true);
  sift();
  $('#sea-apply', main).onclick = () => {
    const p = Number($('#sea-pct', main).value); if (!(p >= 0)) return toast('اكتب نسبة الزيادة الأول', true);
    $$('[data-row]:not([hidden]) [data-sp]', f).forEach((i) => { const t = Number(i.dataset.top); if (t) i.value = Math.round((t * (1 + p / 100)) / 50) * 50; }); filled();
  };
  if ($('#sea-cancel', main)) $('#sea-cancel', main).onclick = () => { SEA_EDIT = null; seasonsView(); };
  main.onclick = async (e) => {
    const b = e.target.closest('[data-edit],[data-del]'); if (!b) return;
    if (b.dataset.edit) { SEA_EDIT = b.dataset.edit; await seasonsView(); $('#sea-f').scrollIntoView({ behavior: 'smooth' }); return; }
    const g = groups.get(b.dataset.del); if (!g || !confirm(`هيتمسح «${g.label}» من كل الشاليهات، وترجع لسعرها العادي. متأكد؟`)) return;
    const { error: er } = await sb.from('price_offers').delete().in('id', g.rows.map((r) => r.id));
    if (er) return fail(er); if (SEA_EDIT === g.k) SEA_EDIT = null; toast('اتمسح'); seasonsView();
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f); const label = String(fd.get('label')).trim(); const label_en = String(fd.get('label_en')).trim() || null;
    const from = fd.get('from'); const to = fd.get('to');
    if (!label || !from || !to) return toast('اكتب اسم الموسم والتواريخ', true);
    if (to < from) return toast('آخر ليلة لازم تكون بعد أول ليلة', true);
    const list = $$('[data-sp]', f).filter((i) => Number(i.value) > 0).map((i) => ({ chalet_id: i.dataset.sp, start_day: from, end_day: to, owner_price: Number(i.value), price: Number(i.value), status: 'approved', by_owner: false, kind: 'season', label, label_en }));
    if (!list.length) return toast('اكتب سعر الموسم لشاليه واحد على الأقل', true);
    const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
    const { error: er } = await sb.from('price_offers').insert(list);
    if (!er && G) { const { error: e3 } = await sb.from('price_offers').delete().in('id', G.rows.map((r) => r.id)); if (e3) { btn.disabled = false; return fail(e3); } }
    if (er) { btn.disabled = false; return fail(er); }
    SEA_EDIT = null; toast('اتحفظ، والسعر ظاهر على الويب سايت دلوقتي'); seasonsView();
  };
}

// ============ التوجيه ============

// ============ البوستات: دور على الشاليه، اختار المكان، وانشر. السجل لوحده ============
const agoTxt = (t) => { const f = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); const n = Math.round((Date.parse(f(Date.now())) - Date.parse(f(t))) / 864e5); return n <= 0 ? 'النهارده' : n === 1 ? 'امبارح' : n === 2 ? 'من يومين' : `من ${num(n)} ${n < 11 ? 'أيام' : 'يوم'}`; };
const postPics = (c) => [c.cover_image, ...(c.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
const social = async (body) => { const { data, error } = await sb.functions.invoke('social', { body }); if (error) throw error; return data; };
const grpCount = (n) => (n === 1 ? 'جروب واحد' : n === 2 ? 'جروبين' : `${num(n)} ${n > 2 && n < 11 ? 'جروبات' : 'جروب'}`);
let POQ = ''; // البحث بيفضل زي ما هو لما تفتح شاليه وترجع
async function postList() {
  const main = shell('post', '<div class="skeleton" style="min-height:300px"></div>');
  const [{ data: cs, error }, { data: lg }] = await Promise.all([sb.from('chalets').select('id, code, title, title_en, rooms, is_villa, cover_image, offer_type').eq('is_visible', true), sb.from('post_log').select('id, chalet_id, posted_at, state').order('posted_at', { ascending: false }).limit(1000)]);
  if (error) return fail(error); const plan = new Map(); settle(lg);
  const last = new Map(); (lg || []).forEach((x) => { if (x.state === 'failed') return; if (x.state === 'scheduled') return void plan.set(x.chalet_id, x.posted_at); if (!last.has(x.chalet_id)) last.set(x.chalet_id, x.posted_at); });
  const at = (c) => (last.has(c.id) ? Date.parse(last.get(c.id)) : 0);
  const L = [...cs].sort((a, b) => at(a) - at(b) || String(a.code).localeCompare(b.code));
  main.innerHTML = `<div class="admin-top"><div><h1>انشر شاليه</h1></div></div>
    <input type="search" class="sh-q" placeholder="دور باسم الشاليه أو الكود" aria-label="دور على شاليه" autocomplete="off" enterkeyhint="search">
    <div class="po-2"><a class="btn btn-dark" href="#/post/week">جدول الأسبوع</a><a class="btn" href="#/post/groups">الجروبات والربط</a></div>
    <div class="t-c sh-l" data-l></div>`;
  const inp = $('.sh-q', main); const box = $('[data-l]', main); let hit = L;
  const paint = () => { POQ = inp.value; hit = findChalets(L, POQ);
    box.innerHTML = hit.length ? hit.map((c) => `<a class="tk" href="#/post/${c.id}"><img src="${esc(thumb(c.cover_image))}" alt="" loading="lazy"><span class="tk-x"><b><bdi dir="ltr">${esc(c.code)}</bdi></b><small>${esc(c.title && c.title !== c.code ? c.title : OFFER[c.offer_type] || '')}</small></span>${plan.has(c.id) ? `<span class="ch s">هينزل ${dayTxt(plan.get(c.id))}</span>` : last.has(c.id) ? `<span class="ch g">نزل ${agoTxt(last.get(c.id))}</span>` : ''}</a>`).join('') : '<div class="empty">مفيش شاليه بالاسم ده</div>'; };
  inp.value = POQ; paint(); inp.oninput = paint;
  inp.onkeydown = (e) => { if (e.key === 'Enter' && POQ.trim() && hit.length) { e.preventDefault(); location.hash = `#/post/${hit[0].id}`; } };
}
// الصورة من webp لـ JPG، عشان تترفع في أي حتة. إنستجرام بيقبل من 4:5 لحد 1.91:1، فالزيادة بتتقص من الأطراف
const jpgOf = async (url, name, ig) => { const r = await fetch(url, { mode: 'cors' }); if (!r.ok) throw new Error('img'); const bm = await createImageBitmap(await r.blob()); let w = bm.width, h = bm.height; if (ig) { if (w / h < 0.8) h = Math.round(w / 0.8); else if (w / h > 1.91) w = Math.floor(h * 1.91); } const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(bm, (bm.width - w) / 2, (bm.height - h) / 2, w, h, 0, 0, w, h); const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92)); return new File([b], name, { type: 'image/jpeg' }); };
const cairoDay = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const dayTxt = (t) => { const d = cairoDay(t); const n = Math.round((Date.parse(d) - Date.parse(cairoDay(Date.now()))) / 864e5); return n === 0 ? 'النهارده' : n === 1 ? 'بكرة' : new Date(`${d}T12:00:00Z`).toLocaleDateString('ar-EG', { timeZone: 'UTC', weekday: 'long' }); };
// الساعة ٥ بتوقيت القاهرة، صيفي أو شتوي
const at5 = (d) => { const t = new Date(`${d}T15:00:00Z`); const h = Number(t.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit' })); return new Date(t.getTime() + (17 - h) * 36e5); };
// البوستات المتجدولة اللي ميعادها عدّى: نتأكد إنها نزلت
const settle = (l) => Promise.all((l || []).filter((x) => x.state === 'scheduled' && Date.parse(x.posted_at) < Date.now() - 6e4).slice(0, 20).map((x) => social({ act: 'check', id: x.id }).then((r) => { if (r.state === 'failed') toast('فيه بوست متجدول ما نزلش. شوفه من جدول الأسبوع', true); return r.state !== 'scheduled'; }, () => false))).then((a) => a.some(Boolean));
const PO_TO = { facebook: 'صفحة فيسبوك', instagram: 'إنستجرام', groups: 'جروبات فيسبوك' };
const poErr = (r) => ({ key: 'الربط مش شغال. اربط الحساب من جديد من «جروبات الفيسبوك والربط»', off: 'الحساب مش مربوط', image: 'الصور ما اترفعتش', long: 'الكلام أطول من اللي إنستجرام بيقبله', busy: 'فيه ضغط على الرفع، استنى دقيقة وجرّب تاني', due: 'الميعاد عدّى' }[r.error] || 'ما نزلش');
async function postForm(id) {
  const main = shell('post', '<div class="skeleton" style="min-height:300px"></div>');
  const [{ data: c, error }, { data: lg }, { data: codes }, { data: gs, error: ge }, { data: gl }, conn] = await Promise.all([
    sb.from('chalets').select('*').eq('id', id).maybeSingle(), sb.from('post_log').select('id, place, posted_at, state, url').eq('chalet_id', id).order('posted_at', { ascending: false }).limit(20), sb.from('chalets').select('id, code'),
    sb.from('fb_groups').select('*').order('set_name').order('created_at'), sb.from('post_log').select('group_id, posted_at').eq('chalet_id', id).not('group_id', 'is', null).order('posted_at', { ascending: false }).limit(500),
    social({ act: 'status' }).catch(() => ({ bad: true }))]);
  if (error || ge) return fail(error || ge); if (!c) { main.innerHTML = '<div class="empty">الشاليه ده مش موجود</div>'; return; }
  const P = postPics(c); const V = (Array.isArray(c.videos) ? c.videos : []).filter((v) => v?.url); const on = new Set(P); const vOn = new Set(); const TX = await postTexts(c, codes || []); let log = lg || []; let lang = 'ar'; const to = new Set([!conn.bad && conn.facebook && 'facebook', !conn.bad && conn.instagram && 'instagram', 'groups'].filter(Boolean));
  const glast = new Map(); (gl || []).forEach((x) => { if (!glast.has(x.group_id)) glast.set(x.group_id, x.posted_at); });
  const sets = [...new Set(gs.map((g) => g.set_name))]; const inSet = (s) => gs.filter((g) => g.set_name === s);
  const phone = matchMedia('(pointer: coarse)').matches && !!navigator.canShare; const nm = String(c.code).replace(/[\\/:*?"<>|]/g, ' ');
  const row = (k, sub, off) => `<label class="po-c"><input type="checkbox" data-to="${k}" ${off ? 'disabled' : ''} ${to.has(k) ? 'checked' : ''}><span><b>${PO_TO[k]}</b><small>${sub}</small></span></label>`;
  const cs = (k) => (conn.bad ? ['ما قدرناش نوصل للربط، افتح الصفحة تاني', 1] : conn[k] ? ['بينزل لوحده', 0] : ['محتاج ربط مرة واحدة', 1]);
  main.innerHTML = `<div class="admin-top"><div><h1><bdi dir="ltr">${esc(c.code)}</bdi></h1>${c.title && c.title !== c.code ? `<p>${esc(c.title)}</p>` : ''}</div></div>
    <section class="box"><h2>هتنشر فين؟</h2>
      ${row('facebook', ...cs('facebook'))}${row('instagram', ...cs('instagram'))}${row('groups', 'بيفتحلك فيسبوك وتعلّم على الجروبات بنفسك')}
      ${!conn.bad && !(conn.facebook && conn.instagram) ? '<a class="btn po-gl" href="#/post/groups">اربط الحسابات</a>' : ''}
      <div class="seg po-l" role="group" aria-label="لغة البوست"><button type="button" data-lg="ar" aria-pressed="true">عربي</button><button type="button" data-lg="en" aria-pressed="false">English</button></div>
      <button class="btn btn-dark po-go" type="button" data-go>انشر</button></section>
    <section class="box"><h2>${V.length ? 'الصور والفيديوهات' : 'الصور'}</h2><p class="hint" data-n></p><div class="po-g">${P.map((u) => `<button type="button" data-u="${esc(u)}" aria-pressed="false" aria-label="صورة"><img src="${esc(thumb(u))}" alt="" loading="lazy"></button>`).join('')}${V.map((v, i) => `<button type="button" class="po-v" data-v="${i}" aria-pressed="false" aria-label="فيديو ${num(i + 1)}"><img src="${esc(thumb(v.poster))}" alt="" loading="lazy"><i></i></button>`).join('')}</div>${V.length ? '<p class="hint">الفيديو بينزل في الجروبات بس. الصفحة وإنستجرام بينزلوا بالصور.</p>' : ''}</section>
    <section class="box" data-lb><h2>نزل فين</h2><div class="sh-r" data-log></div></section>`;
  const chosen = () => P.filter((u) => on.has(u)); const vids = () => V.filter((_, i) => vOn.has(i));
  const paint = () => {
    $('[data-n]', main).textContent = `اخترت ${num(on.size)} من ${num(P.length)}.${on.size > 10 ? ` الجروبات بتاخدهم كلهم، والصفحة وإنستجرام بياخدوا أول ${num(10)}.` : ''}`;
    $$('[data-u]', main).forEach((b) => b.setAttribute('aria-pressed', on.has(b.dataset.u))); $$('[data-v]', main).forEach((b) => b.setAttribute('aria-pressed', vOn.has(Number(b.dataset.v)))); $$('[data-lg]', main).forEach((b) => b.setAttribute('aria-pressed', b.dataset.lg === lang));
  };
  const dlog = () => { $('[data-lb]', main).hidden = !log.length; $('[data-log]', main).innerHTML = log.map((x) => `<div><span>${esc(x.place)}</span><b>${x.state === 'sending' ? 'بينزل دلوقتي' : x.state === 'unknown' ? 'مش متأكدين، راجع الصفحة' : x.state === 'failed' ? 'ما نزلش' : x.state === 'scheduled' ? `هينزل ${dayTxt(x.posted_at)} الساعة ${num(5)}` : agoTxt(x.posted_at)} ${x.url && x.place === PO_TO.facebook && gs.length ? `<button class="linklike" type="button" data-shp="${x.id}">شاركه في الجروبات</button> ` : ''}<button class="linklike" type="button" data-rm="${x.id}">امسح</button></b></div>`).join(''); };
  const reLog = async () => { const { data } = await sb.from('post_log').select('id, place, posted_at, state, url').eq('chalet_id', id).order('posted_at', { ascending: false }).limit(20); if (data && main.isConnected) { log = data; dlog(); } };
  const copyNow = (v) => { const x = document.createElement('textarea'); x.value = v; x.readOnly = true; x.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; ($('dialog[open]') || document.body).append(x); x.select(); x.setSelectionRange(0, v.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* */ } x.remove(); if (!ok) navigator.clipboard?.writeText(v).catch(() => toast('الكلام ما اتنسخش', true)); };
  const dlg = (html) => { const d = document.createElement('dialog'); d.className = 'olink-dlg po-d'; d.innerHTML = html; document.body.append(d); d.onclose = () => { d.remove(); if (main.isConnected) reLog(); }; d.showModal(); return d; };
  const save = async (fs) => { for (const f of fs) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); await new Promise((r) => setTimeout(r, 250)); } };
  const files = async (pics, ig) => { const o = []; for (let i = 0; i < pics.length; i++) o.push(await jpgOf(img(pics[i]), `${nm} - ${String(i + 1).padStart(2, '0')}.jpg`, ig)); return o; };
  // للجروبات: الصور وبعدها الفيديوهات زي ما هي
  const pack = async (pics, vs) => [...await files(pics), ...await Promise.all(vs.map(async (v, i) => { const q = await fetch(v.url); if (!q.ok) throw new Error('video'); return new File([await q.blob()], `${nm} - فيديو ${i + 1}.mp4`, { type: 'video/mp4' }); }))];

  // المراجعة: بيشوف البوست زي ما هينزل، ومفيش حاجة بتنزل قبل «موافق»
  function review() {
    const pics = chosen(); const T = ['facebook', 'instagram', 'groups'].filter((k) => to.has(k)); 
    if (!T.length) return toast('اختار هتنشر فين', true); const vs = to.has('groups') ? vids() : []; if (!pics.length && !(vs.length && to.size === 1)) return toast('اختار صورة واحدة على الأقل', true); if (vOn.size && !to.has('groups')) toast('الفيديو بينزل في الجروبات بس');
    if (lang === 'en' && !TX.descEn) return toast('الشاليه ده مالوش وصف بالإنجليزي. اكتبه من صفحة الشاليهات', true);
    const shot = to.has('groups') ? pack(pics, vs) : null; shot?.catch(() => {}); let ready = false; shot?.then(() => { ready = true; }, () => {}); const text = TX[lang]; const ks = T.filter((k) => k !== 'groups');
    const d = dlg(`<div class="post-h"><b>راجع البوست</b><button class="btn" type="button" data-x>رجوع</button></div>
      <div class="po-pv">${pics.map((u) => `<img src="${esc(thumb(u))}" alt="">`).join('')}${vs.map((v) => `<span class="po-v"><img src="${esc(thumb(v.poster))}" alt="فيديو"><i></i></span>`).join('')}</div><div class="po-tx" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">${esc(text)}</div>
      <p class="po-w">لغة البوست: ${lang === 'ar' ? 'عربي' : 'إنجليزي'}</p><p class="po-w">هينزل في: ${T.map((k) => (pics.length > 10 ? `${PO_TO[k]} (${k === 'groups' ? `${num(pics.length)} صورة` : `أول ${num(10)} صور`})` : PO_TO[k])).join('، ')}</p>
      <div class="olink-act"><button class="btn btn-dark" type="button" data-ok>${ks.length ? 'موافق، انشر' : 'موافق'}</button></div>`);
    d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); if (!e.target.closest('[data-ok]')) return;
const q = shot && { text, pics, vs, shot };
      ks.length ? run(d, ks, pics, text, q) : groups(d, q, ready); };
  }
  // فيسبوك وإنستجرام: كل واحد لوحده، ولو واحد فشل التاني بيكمل
  function run(d, ks, pics, text, q) {
    d.innerHTML = `<div class="post-h"><b>النشر</b></div>${ks.map((k) => `<div class="po-st" data-k="${k}"><span>${PO_TO[k]}</span><b aria-live="polite"></b></div>`).join('')}<div class="olink-act" data-end></div>`;
    const reqs = Object.fromEntries(ks.map((k) => [k, crypto.randomUUID()])); let live = 0; let tries = 0;
    const say = (k, t, again) => { const b = d.querySelector(`[data-k="${k}"] b`); if (b) b.innerHTML = `${esc(t)}${again ? ` <button class="linklike" type="button" data-again="${k}">جرّب تاني</button>` : ''}`; };
    const end = () => { const e = d.querySelector('[data-end]'); if (e) e.innerHTML = live ? '<p class="hint">سيب الصفحة مفتوحة لحد ما يخلص.</p>' : q ? '<button class="btn btn-dark" type="button" data-next>كمّل للجروبات</button>' : '<button class="btn btn-dark" type="button" data-x>تمام</button>'; };
    const one = async (k) => { live++; end(); const n = ++tries;
      try {
        say(k, 'الصور بتترفع'); const fs = await files(pics.slice(0, 10), k === 'instagram'); const paths = fs.map((_, i) => `posts/${reqs[k]}/${k}-${n}-${i + 1}.jpg`);
        const up = await Promise.all(fs.map((f, i) => sb.storage.from('images').upload(paths[i], f, { contentType: 'image/jpeg' }))); if (up.some((x) => x.error)) throw new Error('upload');
        say(k, 'بينزل دلوقتي'); let r = await social({ act: 'send', to: k, chalet: id, req: reqs[k], text, paths });
        for (let i = 0; i < 12 && r.state === 'sending'; i++) { await new Promise((ok) => setTimeout(ok, i < 4 ? 3000 : 6000)); r = await social({ act: 'check', id: r.id }); }
        if (r.state === 'sent') say(k, 'نزل واتسجل'); else if (r.state === 'sending') say(k, 'لسه بينزل، والسجل هيتحدث لوحده'); else if (r.state === 'unknown') say(k, 'النت قطع. راجع الصفحة قبل ما تعيد'); else { reqs[k] = crypto.randomUUID(); console.warn(r); say(k, r.state === 'error' ? 'ما نزلش' : poErr(r), true); }
      } catch (e) { console.error(e); say(k, 'النت قطع', true); }
      live--; end(); };
    const stop = (e) => { if (live) e.preventDefault(); }; d.addEventListener('cancel', stop);
    d.onclick = (e) => { const a = e.target.closest('[data-again]'); if (a) return one(a.dataset.again); if (live) return; if (e.target.closest('[data-next]')) return groups(d, q); if (e.target.closest('[data-x]')) d.close(); };
    ks.forEach(one);
  }
  // الجروبات: الكلام بيتنسخ وقايمة المشاركة بتفتح بالصور، وهو بيعلّم على الجروبات من فيسبوك نفسه. ولما يرجع بيتسجل لوحده
  function groups(d, q, now) {
    let fs = null; let bad = false; let row = null; let busy = false;
    const draw = () => { d.innerHTML = `<div class="post-h"><b>جروبات فيسبوك</b><button class="btn" type="button" data-x>${row ? 'تمام' : 'إغلاق'}</button></div>
      ${row ? '<div class="po-st"><span>جروبات فيسبوك</span><b>اتسجل <button class="linklike" type="button" data-un>تراجع، ما نشرتش</button></b></div>' : ''}
      <p class="po-w">${phone ? 'اختار فيسبوك، وبعدها الجروبات، وعلّم على اللي عايزه. الكلام منسوخ، الصقه وانشر.' : 'الكلام بيتنسخ والصور بتنزل في التنزيلات، وصفحة جروباتك بتفتح.'}</p>
      <div class="olink-act"><button class="btn ${row ? '' : 'btn-dark'}" type="button" data-op ${fs || bad ? '' : 'disabled'}>${fs ? (row ? 'افتح فيسبوك تاني' : 'افتح فيسبوك') : bad ? 'ما اتجهزوش، جرّب تاني' : q.vs.length ? 'الصور والفيديو بيتجهزوا' : 'الصور بتتجهز'}</button></div>`; };
    const prep = (x) => { bad = false; draw(); return x.then((v) => { fs = v; draw(); }, () => { bad = true; draw(); }); };
    const open = async () => { if (busy) return; if (!fs) return prep(pack(q.pics, q.vs)); busy = true; copyNow(q.text);
      try { if (phone && navigator.canShare({ files: fs })) await navigator.share({ files: fs }); else { window.open('https://www.facebook.com/groups/feed/', '_blank', 'noopener'); await save(fs); }
        if (!row) { const { data, error: er } = await sb.from('post_log').insert({ chalet_id: id, place: PO_TO.groups }).select('id').single(); if (er) fail(er, 'ما اتسجلش، جرّب تاني'); else row = data; } }
      catch (er) { if (er.name !== 'AbortError' && er.name !== 'NotAllowedError') { console.error(er); toast('ما فتحش، جرّب تاني', true); } }
      busy = false; draw(); };
    d.onclick = async (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); if (e.target.closest('[data-op]')) return open();
      if (e.target.closest('[data-un]') && row) { const { error: er } = await sb.from('post_log').delete().eq('id', row.id); if (er) return fail(er); row = null; draw(); } };
    if (now) q.shot.then((v) => { fs = v; draw(); }); else prep(q.shot);
    // الصور جاهزة من شاشة المراجعة: قايمة المشاركة تفتح من نفس الدوسة
    if (now) { draw(); q.shot.then(open); }
  }
  // بوست الصفحة يتشارك في الجروبات من فيسبوك نفسه، من غير لصق ولا صور. هنا بيعلّم على اللي شارك فيه
  function sharePage(d, url) {
    const S = new Set(); d.innerHTML = `<div class="post-h"><b>شاركه في الجروبات</b><button class="btn" type="button" data-x>إغلاق</button></div>
      <div class="olink-act"><a class="btn btn-dark" target="_blank" rel="noopener" href="${esc(url)}">${num(1)}. افتح البوست</a></div>
      <p class="po-w"><b>${num(2)}.</b> دوس «مشاركة»، وبعدها «مشاركة في مجموعة»، واختار الجروب.</p><p class="po-w"><b>${num(3)}.</b> ارجع وعلّم على الجروبات اللي شاركت فيها:</p>
      <div class="po-gs po-sg">${sets.map((s) => `<details><summary><span>${esc(s)}</span><small>${num(inSet(s).length)}</small></summary>${inSet(s).map((g) => `<label class="po-c"><input type="checkbox" data-sg="${g.id}"><span><b>${esc(g.name)}</b><small>${glast.has(g.id) ? `الشاليه ده نزل فيه ${agoTxt(glast.get(g.id))}` : ''}</small></span></label>`).join('')}</details>`).join('')}</div>
      <div class="olink-act po-sb"><button class="btn btn-dark" type="button" data-ok disabled>سجّل</button></div>`;
    const ok = d.querySelector('[data-ok]'); d.scrollTop = 0;
    d.onchange = (e) => { const x = e.target; if (!x.dataset.sg) return; x.checked ? S.add(x.dataset.sg) : S.delete(x.dataset.sg); ok.disabled = !S.size; ok.textContent = S.size ? `سجّل ${grpCount(S.size)}` : 'سجّل'; };
    d.onclick = async (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); if (!e.target.closest('[data-ok]') || ok.disabled) return; ok.disabled = true;
      const L = gs.filter((g) => S.has(g.id)); const { error: er } = await sb.from('post_log').insert(L.map((g) => ({ chalet_id: id, group_id: g.id, place: `جروب ${g.name}`.slice(0, 60) })));
      if (er) { ok.disabled = false; return fail(er); } const now = new Date().toISOString(); L.forEach((g) => glast.set(g.id, now)); toast('اتسجل'); d.close(); };
  }
  paint(); dlog();
  settle(log).then((y) => { if (y) reLog(); });
  log.filter((x) => x.state === 'sending').forEach((x) => social({ act: 'check', id: x.id }).then((r) => { if (r.state !== 'sending') reLog(); if (r.state === 'error') toast(`${x.place}: ما نزلش`, true); }).catch(() => {}));
  main.onchange = (e) => { const k = e.target.dataset.to; if (k) e.target.checked ? to.add(k) : to.delete(k); };
  main.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.u) { if (on.has(b.dataset.u)) on.delete(b.dataset.u); else on.add(b.dataset.u); return paint(); }
    if (b.dataset.v) { const i = Number(b.dataset.v); vOn.has(i) ? vOn.delete(i) : vOn.add(i); return paint(); }
    if (b.dataset.lg) { lang = b.dataset.lg; return paint(); }
    if (b.matches('[data-go]')) return review();
    if (b.dataset.shp) { const x = log.find((y) => String(y.id) === b.dataset.shp); return x && sharePage(dlg(''), x.url); }
    if (b.dataset.rm && log.some((x) => String(x.id) === b.dataset.rm && x.state === 'scheduled')) { if (!await confirmBox('تشيله من الجدول؟', 'البوست مش هينزل في ميعاده.', 'شيله')) return; try { const r = await social({ act: 'cancel', id: Number(b.dataset.rm) }); if (r.error) toast(r.error === 'late' ? 'ميعاده عدّى أو نزل خلاص' : 'ما اتشالش، جرّب تاني', true); else toast('اتشال من الجدول'); } catch (er) { fail(er); } return reLog(); }
    if (b.dataset.rm) { if (!await confirmBox('تمسح السطر ده؟', 'بيتمسح من السجل بس، البوست نفسه بيفضل مكانه.', 'امسح')) return; const { error: er } = await sb.from('post_log').delete().eq('id', b.dataset.rm); if (er) return fail(er); log = log.filter((x) => String(x.id) !== b.dataset.rm); dlog(); }
  };
}
// الجروبات والربط: بيتعملوا مرة واحدة
async function postGroups() {
  const main = shell('post', '<div class="skeleton" style="min-height:300px"></div>');
  const [{ data: gs, error }, conn] = await Promise.all([sb.from('fb_groups').select('*').order('set_name').order('created_at'), social({ act: 'status' }).catch(() => ({ bad: true }))]);
  if (error) return fail(error); const sets = [...new Set(gs.map((g) => g.set_name))]; const on = conn.facebook || conn.instagram;
  main.innerHTML = `<div class="admin-top"><div><h1>الجروبات والربط</h1></div></div>
    <section class="box"><h2>ضيف جروب</h2><form class="po-f" novalidate>
      <label class="field">اسم الجروب<input name="n" maxlength="80" autocomplete="off"></label><label class="field">لينك الجروب<input name="u" dir="ltr" inputmode="url" autocomplete="off" placeholder="https://www.facebook.com/groups/"></label>
      <label class="field">المجموعة<input name="s" maxlength="40" list="po-sets" autocomplete="off" placeholder="لاسياندا"></label><datalist id="po-sets">${sets.map((s) => `<option value="${esc(s)}">`).join('')}</datalist><button class="btn btn-dark">ضيف</button></form></section>
    <section class="box"><h2>كل الجروبات</h2><div class="po-gs">${sets.map((s) => { const l = gs.filter((g) => g.set_name === s); return `<details ${postGroups.open === s ? 'open' : ''} data-sn="${esc(s)}"><summary><span>${esc(s)}</span><small>${num(l.length)}</small></summary><div class="sh-r">${l.map((g) => `<div><span>${esc(g.name)}</span><b><button class="linklike" type="button" data-d="${g.id}">امسح</button></b></div>`).join('')}</div></details>`; }).join('')}</div></section>
    <section class="box"><h2>ربط فيسبوك وإنستجرام</h2>${conn.bad ? '<p class="hint">ما قدرناش نوصل للربط. افتح الصفحة تاني.</p>' : `<div class="sh-r"><div><span>صفحة فيسبوك</span><b>${esc(conn.facebook || 'مش مربوطة')}</b></div><div><span>إنستجرام</span><b><bdi>${esc(conn.instagram || 'مش مربوط')}</bdi></b></div></div>`}
      <form class="po-k" method="post" novalidate><p class="hint">افتح Buffer، اعمل مفتاح API، انسخه والصقه هنا. بيتحفظ في مكان مقفول وما بيظهرش تاني.</p><a class="btn po-gl" target="_blank" rel="noopener" href="https://publish.buffer.com/settings/api">افتح Buffer</a>
      <label class="field">المفتاح<input name="k" type="password" dir="ltr" autocomplete="off"></label><button class="btn btn-dark">${on ? 'بدّل المفتاح' : 'اربط'}</button></form>${on ? '<button class="linklike" type="button" data-off>افصل الربط</button>' : ''}</section>`;
  const f = $('.po-f', main); f.s.value = postGroups.last || '';
  f.onsubmit = async (e) => { e.preventDefault(); const n = f.n.value.trim(); let u = f.u.value.trim(); const s = f.s.value.trim() || 'عام'; if (!n) return toast('اكتب اسم الجروب', true); u = u.replace(/^(http:\/\/|(?=(www\.|m\.|web\.)?facebook\.com))/i, 'https://'); if (!/^https:\/\/(www\.|m\.|web\.)?facebook\.com\/(groups|share)\/./.test(u)) return toast('ده مش لينك جروب فيسبوك', true);
    const b = $('button', f); b.disabled = true; const { error: er } = await sb.from('fb_groups').insert({ name: n, url: u, set_name: s }); b.disabled = false; if (er) return er.code === '23505' ? toast('الجروب ده متضاف قبل كده', true) : fail(er); postGroups.last = s; toast('الجروب اتضاف'); postGroups(); };
  const k = $('.po-k', main); k.onsubmit = async (e) => { e.preventDefault(); const v = k.k.value.replace(/[\s\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ''); if (!v) return toast('الصق المفتاح الأول', true); if (!/^[\x21-\x7e]{10,500}$/.test(v)) { k.k.value = ''; return toast('اللي اتلصق مش المفتاح. انسخه من Buffer بزرار النسخ والصقه تاني', true); } const b = $('button', k); b.disabled = true; try { const r = await social({ act: 'connect', key: v }); if (r.error) toast(r.error === 'none' ? 'مفيش صفحة فيسبوك أو إنستجرام على الحساب ده' : 'المفتاح مش شغال، انسخه تاني', true); else { toast('اتربط'); return postGroups(); } } catch (er) { fail(er); } b.disabled = false; };
  main.onclick = async (e) => { const op = e.target.closest('details[data-sn]'); if (op) postGroups.open = op.dataset.sn;
    const d = e.target.closest('[data-d]'); if (d) { if (!await confirmBox('تمسح الجروب ده؟', 'بيتشال من القايمة، وسجل البوستات بيفضل.', 'امسح')) return; const { error: er } = await sb.from('fb_groups').delete().eq('id', d.dataset.d); return er ? fail(er) : postGroups(); }
    if (e.target.closest('[data-off]')) { if (!await confirmBox('تفصل الربط؟', 'النشر على فيسبوك وإنستجرام هيقف لحد ما تربط تاني.', 'افصل')) return; try { await social({ act: 'off' }); postGroups(); } catch (er) { fail(er); } } };
}
// جدول الأسبوع: شاليه كل يوم الساعة ٥ على فيسبوك وإنستجرام. موافقة واحدة، وبينزل لوحده
async function postWeek() {
  const main = shell('post', '<div class="skeleton" style="min-height:300px"></div>');
  const load = () => sb.from('post_log').select('id, chalet_id, place, posted_at, state').order('posted_at', { ascending: false }).limit(1000);
  let [{ data: cs, error }, { data: lg, error: le }, conn] = await Promise.all([sb.from('chalets').select('*').eq('is_visible', true), load(), social({ act: 'status' }).catch(() => ({ bad: true }))]);
  if (error || le) return fail(error || le);
  if (await settle(lg)) lg = (await load()).data || lg; if (!main.isConnected) return;
  if (conn.bad || !(conn.facebook || conn.instagram)) { main.innerHTML = `<div class="admin-top"><div><h1>جدول الأسبوع</h1></div></div><div class="empty">${conn.bad ? 'ما قدرناش نوصل للربط، افتح الصفحة تاني' : 'اربط فيسبوك وإنستجرام الأول'}</div>${conn.bad ? '' : '<a class="btn btn-dark po-gl" href="#/post/groups">الربط</a>'}`; return; }
  const by = new Map(cs.map((c) => [c.id, c])); const T = ['facebook', 'instagram'].filter((k) => conn[k]);
  const last = new Map(); lg.forEach((x) => { if (!['scheduled', 'failed'].includes(x.state) && !last.has(x.chalet_id)) last.set(x.chalet_id, Date.parse(x.posted_at)); });
  const pool = cs.filter((c) => c.cover_image && c.status === 'available').sort((a, b) => (last.get(a.id) || 0) - (last.get(b.id) || 0) || String(a.code).localeCompare(b.code));
  const t0 = Date.now() + 10 * 6e4; const days = []; for (let i = 0; days.length < 7; i++) { const d = cairoDay(Date.now() + i * 864e5); if (!days.includes(d) && at5(d).getTime() > t0) days.push(d); }
  const planned = () => { const m = new Map(); lg.filter((x) => x.state === 'scheduled' && Date.parse(x.posted_at) > Date.now()).forEach((x) => { const d = cairoDay(x.posted_at); m.set(d, [...(m.get(d) || []), x]); }); return m; };
  const bad = lg.filter((x) => x.state === 'failed' && Date.parse(x.posted_at) > Date.now() - 7 * 864e5);
  let P = planned(); const draft = new Map(); const tx = new Map(); const taken = () => new Set([...draft.values(), ...[...P.values()].flat().map((x) => x.chalet_id)]);
  const next = () => { const t = taken(); return pool.find((c) => !t.has(c.id))?.id; };
  days.filter((d) => !P.has(d)).forEach((d) => { const c = next(); if (c) draft.set(d, c); });
  const textOf = async (c) => { if (!tx.has(c.id)) tx.set(c.id, (await postTexts(c, cs)).ar); return tx.get(c.id); };
  const pics = (c) => postPics(c).slice(0, 8); let busy = false;
  const dName = (d) => `${dayTxt(`${d}T12:00:00Z`)} ${dstr(d)}`;
  const item = (d) => { const pl = P.get(d); const c = by.get(pl ? pl[0].chalet_id : draft.get(d));
    if (!c) return `<div class="pwk"><div class="pwk-d"><b>${dName(d)}</b><button class="linklike" type="button" data-ch="${d}">اختار شاليه</button></div></div>`;
    return `<div class="pwk" data-day="${d}"><div class="pwk-d"><b>${dName(d)}</b><span class="ch ${pl ? 'g' : 's'}" data-st>${pl ? 'متجدول' : 'مستني موافقتك'}</span></div>
      <div class="tk"><img src="${esc(thumb(c.cover_image))}" alt=""><span class="tk-x"><b><bdi dir="ltr">${esc(c.code)}</bdi></b><small>${esc(pl ? T.map((k) => PO_TO[k]).filter((n) => pl.some((x) => x.place === n)).join('، ') : c.title && c.title !== c.code ? c.title : OFFER[c.offer_type] || '')}</small></span></div>
      <div class="pwk-a">${pl ? `<button class="linklike" type="button" data-cx="${d}">شيله من الجدول</button>` : `<button class="linklike" type="button" data-see="${d}">شوف البوست</button><button class="linklike" type="button" data-ch="${d}">بدّله</button><button class="linklike" type="button" data-no="${d}">شيله</button>`}</div></div>`; };
  const paint = () => { const n = [...draft.values()].filter(Boolean).length; const y = scrollY;
    main.innerHTML = `<div class="admin-top"><div><h1>جدول الأسبوع</h1><p>شاليه كل يوم الساعة ${num(5)} على ${T.map((k) => PO_TO[k]).join(' و')}. وافق مرة واحدة، وبينزلوا لوحدهم.</p></div></div>
      ${bad.length ? `<section class="box"><h2>ما نزلش</h2><div class="sh-r">${bad.map((x) => `<div><span><bdi dir="ltr">${esc(by.get(x.chalet_id)?.code || '')}</bdi>، ${esc(x.place)}، ${dstr(cairoDay(x.posted_at))}</span><b><a class="linklike" href="#/post/${x.chalet_id}">انشره دلوقتي</a></b></div>`).join('')}</div></section>` : ''}
      <div class="pwk-l">${days.map(item).join('')}</div>${n ? `<button class="btn btn-dark po-go" type="button" data-all>موافق، جدول ${n === 1 ? 'بوست واحد' : n === 2 ? 'بوستين' : `${num(n)} ${n < 11 ? 'بوستات' : 'بوست'}`}</button>` : ''}<p class="hint" data-msg aria-live="polite">${n ? '' : P.size ? 'الأسبوع متجدول. الجروبات بس اللي بإيدك.' : ''}</p>`; window.scrollTo(0, y); };
  const dlg = (html) => { const d = document.createElement('dialog'); d.className = 'olink-dlg po-d'; d.innerHTML = html; document.body.append(d); d.onclose = () => d.remove(); d.showModal(); return d; };
  const pick = (day) => { const d = dlg(`<div class="post-h"><b>${dName(day)}</b><button class="btn" type="button" data-x>رجوع</button></div><input type="search" class="sh-q" placeholder="دور باسم الشاليه أو الكود" aria-label="دور على شاليه" autocomplete="off"><div class="pwk-p" data-l></div>`); d.classList.add('pwk-pk');
    const q = d.querySelector('input'); const t = taken(); const draw = () => { d.querySelector('[data-l]').innerHTML = findChalets(pool.filter((c) => !t.has(c.id)), q.value).map((c) => `<button type="button" class="tk" data-c="${c.id}"><img src="${esc(thumb(c.cover_image))}" alt="" loading="lazy"><span class="tk-x"><b><bdi dir="ltr">${esc(c.code)}</bdi></b><small>${last.has(c.id) ? `نزل ${agoTxt(last.get(c.id))}` : 'لسه ما نزلش'}</small></span></button>`).join('') || '<div class="empty">مفيش شاليه بالاسم ده</div>'; }; q.oninput = draw; draw();
    d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); const b = e.target.closest('[data-c]'); if (b) { draft.set(day, b.dataset.c); d.close(); paint(); } }; };
  const see = async (day) => { const c = by.get(draft.get(day)); const t = await textOf(c); const d = dlg(`<div class="post-h"><b><bdi dir="ltr">${esc(c.code)}</bdi></b><button class="btn" type="button" data-x>رجوع</button></div><div class="po-pv">${pics(c).map((u) => `<img src="${esc(thumb(u))}" alt="">`).join('')}</div><div class="po-tx" dir="rtl">${esc(t)}</div>`); d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); }; };
  // كل بوست لوحده: لو واحد وقف، الباقي بيكمل، واللي فشل يفضل مكانه يتجرب تاني
  const reqs = new Map();
  const all = async () => { busy = true; UPLOADING++; const L = days.filter((d) => draft.get(d)); let ok = 0; let why = '';
    $$('button', main).forEach((b) => { b.disabled = true; }); const go = $('[data-all]', main); const st = (d, t) => { const x = $(`[data-day="${d}"] [data-st]`, main); if (x) x.textContent = t; };
    for (const [i, d] of L.entries()) { const c = by.get(draft.get(d)); if (go) go.textContent = `بيتجدول ${num(i + 1)} من ${num(L.length)}، سيب الصفحة مفتوحة`; st(d, 'بيتجهز');
      const key = `${d}|${c.id}`; if (!reqs.has(key)) reqs.set(key, Object.fromEntries(T.map((k) => [k, crypto.randomUUID()]))); const to = reqs.get(key);
      try { const text = await textOf(c); const run = crypto.randomUUID(); const ph = pics(c); const paths = [];
        const up = await Promise.all(ph.map(async (u, j) => { const f = await jpgOf(img(u), `${j}.jpg`, true); const p = `posts/${run}/week-${j + 1}.jpg`; paths[j] = p; return sb.storage.from('images').upload(p, f, { contentType: 'image/jpeg' }); })); if (up.some((x) => x.error)) throw new Error('upload');
        const r = await social({ act: 'send', to, chalet: c.id, text, paths, due: at5(d).toISOString() }); if (r.error) throw Object.assign(new Error('refused'), { r });
        const bads = T.filter((k) => r[k]?.error); if (bads.length < T.length) { ok++; draft.delete(d); st(d, bads.length ? `${PO_TO[bads[0]]} ما اتجدولش` : 'اتجدول'); if (bads.length) why = `${dName(d)}: ${PO_TO[bads[0]]} ما اتجدولش`; } else { why = poErr(r[bads[0]]).replace('ما نزلش', 'جرّب تاني'); st(d, 'ما اتجدولش'); }
      } catch (e) { console.error(e); why = e.r ? poErr(e.r) : 'النت قطع'; st(d, 'ما اتجدولش'); } }
    UPLOADING = Math.max(0, UPLOADING - 1); busy = false; const { data } = await load(); if (data) { lg = data; P = planned(); P.forEach((_, d) => draft.delete(d)); }
    if (!main.isConnected) return; paint(); toast(ok === L.length && !why ? 'الأسبوع اتجدول' : `اتجدول ${num(ok)} من ${num(L.length)}. ${why}`, !!why); };
  paint();
  main.onclick = async (e) => { const b = e.target.closest('button'); if (!b || busy) return; const D = b.dataset;
    if (D.see) return see(D.see); if (D.ch) return pick(D.ch); if (D.no) { draft.set(D.no, ''); return paint(); } if (b.matches('[data-all]')) return all();
    if (D.cx) { if (!await confirmBox('تشيله من الجدول؟', `${dName(D.cx)}، مش هينزل.`, 'شيله')) return; busy = true; b.disabled = true; let er = '';
      for (const x of P.get(D.cx) || []) { try { const r = await social({ act: 'cancel', id: x.id }); if (r.error) er = r.error === 'late' ? 'ميعاده عدّى أو نزل خلاص' : 'ما اتشالش، جرّب تاني'; } catch { er = 'النت قطع، جرّب تاني'; } }
      const { data } = await load(); if (data) { lg = data; P = planned(); } if (!P.has(D.cx)) draft.set(D.cx, ''); busy = false; paint(); toast(er || 'اتشال من الجدول', !!er); } };
}

// ============ النهارده + سجل الحجوزات + الجرد ============
const LM = (n) => `${nf0(n)} ج`;
const yr = (y) => String(y).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const nf0 = (n) => Math.round(Number(n || 0)).toLocaleString('ar-EG');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const addDays = (iso, k) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// من DLV_FROM: الباقي بيتحسب لما يدوس «تم التسليم» بس. اللي قبله بيتعتبر اتدفع لوحده يوم الوصول زي ما كان. والتأمين من BACK_FROM بيفضل معاه لحد ما يسجّل إنه رجع (الخروج اللي قبله بيتعتبر رجع لوحده زي ما كان)
const BACK_FROM = '2027-01-02';
const DLV_FROM = '2026-12-31';
const dlvOn = (b) => b.check_in >= DLV_FROM && b.source !== 'أرشيف';
const arrived = (b) => (dlvOn(b) ? !!b.delivered_at : b.check_in <= todayISO());
const leftOf = (b) => (b.delivered_at ? Number(b.arrive_left) || 0 : 0); // اللي العميل ما دفعوش وقت التسليم
const isPaid = (b) => b.paid_full || (arrived(b) && !leftOf(b));
const secBack = (b) => b.security_returned || (b.check_out < todayISO() && (b.check_out < BACK_FROM || b.source === 'أرشيف'));
const secKept = (b) => (b.security_returned ? Number(b.security_kept) || 0 : 0); // اللي اتخصم من التأمين وما رجعش
// التأمين: معاه من يوم الوصول (مع الباقي) لحد ما يرجع للعميل. قبل الوصول لسه ما استلموش
// لو دفع ناقص: الناقص بيتحسب من الإيجار والهاوس الأول، واللي يزيد عنهم من التأمين
const rentDue = (b) => (b.paid_full ? 0 : Math.max(Number(b.rent_total) + Number(b.housekeeping) - Number(b.arboun), 0));
const secHeld = (b) => (!secBack(b) && arrived(b) ? Math.max(Number(b.security) - Math.max(leftOf(b) - rentDue(b), 0), 0) : 0);
const secNext = (b) => (!secBack(b) && !arrived(b) ? Number(b.security) : 0);
const remainingOf = (b) => { if (isPaid(b)) return 0; const m = Math.max(Number(b.rent_total) - Number(b.arboun), 0); return arrived(b) ? Math.min(leftOf(b), m) : m; };
// العمولة رقم محارب كتبه بنفسه. فاضية = لسه ما اتحددتش، وما بتدخلش في أي مجموع
const hasCm = (b) => !!b.commission_set;
const netOf = (b) => (hasCm(b) ? Number(b.my_commission) - Number(b.broker_commission) : 0);
// ---------- فلوس المالك: الفلوس كلها بتتستلم عند محارب، وهو بيبعت للمالك حقه. العربون نفسه ما بيتغيرش، بنسجل بس اتبعت منه كام ----------
// الهاوس كيبنج بتاع مين: متثبت جوه الحجز نفسه (hk_mine)، فتغييره في الشاليه ما يلمسش الحسابات القديمة. فاضي = لسه ما اتحددش (بيتحسب للمالك)
const ownHk = (b) => (b.hk_mine === true ? 0 : Number(b.housekeeping) || 0);
const hkAsk = (b) => b.hk_mine == null && !!b.chalet_id && Number(b.housekeeping) > 0;
// أي تعديل في فلوس حجز. الحساب الخالص مقفول من قاعدة البيانات، وبيطلب تأكيد
const upB = async (id, patch) => { const go = (x) => sb.from('bookings').update(x).eq('id', id).select().single(); let r = await go(patch);
  if (r.error?.message?.includes('LOCKED') && await confirmBox('الحساب ده خلص ومقفول', 'التعديل هيغيّر حساب متقفل مع المالك. القديم والجديد هيتسجلوا في سجل الحجز.', 'عدّل برضه')) r = await go({ ...patch, unlocked_at: new Date().toISOString() });
  return r; };
const ownDue = (b) => Math.max(Number(b.rent_total) - Number(b.my_commission), 0) + ownHk(b);
const ownGiven = (b) => Number(b.owner_given) || 0;
const ownLeft = (b) => (b.owner_settled || !hasCm(b) ? 0 : Math.max(ownDue(b) - ownGiven(b), 0));
// ملغي ولسه فيه فلوس وصلت أو اتدفعت للمالك، ومحارب لسه ما قفلوش
const cxMoney = (b) => b.status === 'cancelled' && b.source !== 'أرشيف' && !b.cancel_closed_at && (Number(b.arboun) > 0 || Number(b.owner_given) > 0 || b.paid_full || !!b.delivered_at);
const coming = (b) => b.check_in > todayISO();
const depMine = (b) => (coming(b) && !b.owner_settled ? Math.max(Number(b.arboun) - ownGiven(b), 0) : 0);
const depOwner = (b) => (coming(b) ? Math.min(Number(b.arboun), ownGiven(b)) : 0);
const oweOwner = (b) => (coming(b) ? 0 : ownLeft(b));
// سطر الحالة: [الكلام، المبلغ، الزرار]
const ownState = (b) => { const g = ownGiven(b), a = Number(b.arboun);
  if (b.owner_settled) return null;
  if (coming(b)) return g >= a && g ? ['العربون عند المالك', g, 'عدّل'] : g ? ['باقي من العربون معاك', a - g, 'عدّل'] : a ? ['العربون معاك', a, 'بعته للمالك'] : null;
  if (!hasCm(b)) return ['حساب المالك', null, 'سجّل'];
  return ownLeft(b) ? ['فاضل للمالك', ownLeft(b), 'سجّل الدفع'] : ['المالك استلم حسابه', g, 'عدّل']; };
const askGiven = (b) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d own-pay'; let out = null; const a = Number(b.arboun) || 0; const hk = Number(b.housekeeping) || 0; const ask = hkAsk(b); let pick = null;
  d.innerHTML = `<form novalidate><div class="sh-dh"><b>بعت كام للمالك؟</b></div><p>${esc(b.tenant || 'عميل')} · ${esc((b.chalet_label || '').split(' · ')[0])} · ${dstr(b.check_in)}</p>
    ${ask ? `<div class="op-hk"><span>الهاوس كيبنج في الشاليه ده (${LM(hk)}) لمين؟</span><div class="op-q"><button type="button" data-hk="1" aria-pressed="false">ليك</button><button type="button" data-hk="0" aria-pressed="false">للمالك</button></div></div>` : ''}
    <div class="op-q">${a ? `<button type="button" data-q="a">العربون بس</button>` : ''}${hasCm(b) ? '<button type="button" data-q="d">حقه كله</button>' : ''}<button type="button" data-q="0">ولا حاجة</button></div>
    <label class="field">إجمالي اللي بعته له لحد دلوقتي<input name="g" type="number" inputmode="numeric" min="0" step="1" value="${ownGiven(b) || a || ''}"></label>
    <div class="sh-r" data-sum></div><p class="cm-e" role="alert"></p>
    <div class="olink-act"><button class="btn btn-dark">احفظ</button><button class="btn" type="button" data-x>رجوع</button></div></form>`;
  document.body.append(d); const f = d.querySelector('form'); const er = d.querySelector('.cm-e');
  const due = () => Math.max(Number(b.rent_total) - Number(b.my_commission), 0) + (pick === true ? 0 : ownHk(b)); const top = () => (hasCm(b) ? due() : Number(b.rent_total) + hk);
  const calc = () => { er.textContent = ''; const g = Number(f.g.value) || 0; const r = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
    d.querySelector('[data-sum]').innerHTML = hasCm(b) ? r('حق المالك', LM(due())) + r('فاضل له', LM(Math.max(due() - g, 0))) : r('حق المالك', 'حدد عمولتك الأول');
    d.querySelectorAll('[data-q]').forEach((x) => x.setAttribute('aria-pressed', f.g.value !== '' && g === { a, d: due(), 0: 0 }[x.dataset.q])); };
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); const q = e.target.closest('[data-q]'); const h = e.target.closest('[data-hk]');
    if (q) { f.g.value = { a, d: due(), 0: 0 }[q.dataset.q]; calc(); } if (h) { pick = h.dataset.hk === '1'; d.querySelectorAll('[data-hk]').forEach((x) => x.setAttribute('aria-pressed', x === h)); calc(); } });
  f.g.oninput = calc; calc();
  f.onsubmit = async (e) => { e.preventDefault(); const g = f.g.value === '' ? NaN : Number(f.g.value);
    if (!(g >= 0)) { er.textContent = 'اكتب المبلغ'; return f.g.focus(); } if (g > top()) { er.textContent = `أكبر من ${hasCm(b) ? 'حق المالك' : 'إجمالي الحجز'} (${LM(top())})`; return f.g.focus(); }
    const bt = f.querySelector('.btn-dark'); bt.disabled = true; const bad = () => { bt.disabled = false; er.textContent = 'ما اتحفظش، جرّب تاني'; };
    if (pick !== null) { const { error } = await saveOwner(b.chalet_id, { hk_mine: pick }); if (error) return bad(); b.hk_mine = pick; }
    const { data, error } = await upB(b.id, { owner_given: g, owner_given_at: g ? new Date().toISOString() : null });
    if (error) return bad(); out = data; toast('اتسجل'); d.close(); };
  d.onclose = () => { d.remove(); res(out); }; d.showModal();
});
// رسالة «وصلك كذا والباقي كذا» بتفتح لوحدها بعد تسجيل دفعة للمالك. rows: [الحجز بعد الحفظ، المبلغ اللي اتبعت دلوقتي]، rest: باقي حجوزاته اللي عليها حساب
const paidMsg = async (rows, rest = []) => {
  rows = rows.filter(([, x]) => x > 0); if (!rows.length) return;
  const { data } = await sb.from('owner_links').select('chalet_id, owner_phone, unit_no').in('chalet_id', rows.map(([b]) => b.chalet_id).filter(Boolean)); const O = new Map((data || []).map((x) => [x.chalet_id, x]));
  const [f, x0] = rows[0]; const known = rows.every(([b]) => hasCm(b)); const ids = new Set(rows.map(([b]) => b.id));
  const total = known ? [...rows.map(([b]) => b), ...rest.filter((b) => !ids.has(b.id))].reduce((s, b) => s + ownLeft(b), 0) : null;
  ownerMsgBox(paidText({ amount: rows.reduce((s, [, x]) => s + x, 0), dep: rows.length === 1 && coming(f) && ownGiven(f) === x0 && x0 <= Number(f.arboun), total,
    list: rows.map(([b, now]) => ({ code: (b.chalet_label || '').split(' · ')[0], unit: O.get(b.chalet_id)?.unit_no, check_in: b.check_in, check_out: b.check_out, now, given: ownGiven(b), left: hasCm(b) ? ownLeft(b) : null })) }),
  plainPhone(O.get(f.chalet_id)?.owner_phone || ''), 'ابعت للمالك إن الفلوس وصلت', known ? 'الباقي محسوب بعد خصم عمولتك. تقدر تعدّل قبل ما تبعت.' : 'العمولة لسه ما اتحددتش، فالباقي مش مكتوب.');
};
const noCm = (l) => l.filter((b) => b.status === 'active' && !hasCm(b)).length;
const cmNote = (l, ok) => { const n = noCm(l); return n ? `${num(n)} حجز من غير عمولة` : ok; };
// خانة العمولة لوحدها: بتفتح قدامه على طول من أي مكان. بترجّع الحجز بعد الحفظ، أو null لو قفلها
const hkQ = (b) => `<div class="op-hk"><span>الهاوس كيبنج في الشاليه ده (${LM(b.housekeeping)}) لمين؟</span><div class="op-q"><button type="button" data-hk="1" aria-pressed="false">ليك</button><button type="button" data-hk="0" aria-pressed="false">للمالك</button></div></div>`;
const askCm = (b, title = 'عمولتك كام؟') => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d'; let out = null; const rent = Number(b.rent_total) || 0;
  d.innerHTML = `<form><div class="sh-dh"><b>${title}</b></div><p>${esc(b.tenant || 'عميل')} · ${esc((b.chalet_label || '').split(' · ')[0])} · ${dstr(b.check_in)}<br>الإيجار ${LM(rent)}</p>
    <div data-cmx></div>${hkAsk(b) ? hkQ(b) : ''}<p class="cm-e" role="alert"></p>
    <div class="olink-act"><button class="btn btn-dark">احفظ</button><button class="btn" type="button" data-x>بعدين</button></div></form>`;
  document.body.append(d); const f = d.querySelector('form'); const er = d.querySelector('.cm-e'); const nt = Number(b.nights) || nights(b.check_in, b.check_out);
  const cx = commBox(d.querySelector('[data-cmx]'), { rent: () => rent, nights: () => nt, cur: hasCm(b) ? b.my_commission : null, onchange: () => { er.textContent = ''; } });
  if (!hasCm(b)) commHint(sb, { chalet: b.chalet_id, from: b.check_in, to: b.check_out, rent }).then(cx.suggest);
  f.onsubmit = async (e) => { e.preventDefault(); const r = cx.read(); if (r.err) { er.textContent = r.err; return cx.focus(); }
    if (hkAsk(b) && hk === null) { er.textContent = 'حدد الهاوس كيبنج لمين'; return; }
    const bt = f.querySelector('.btn-dark'); bt.disabled = true; if (hk !== null) { const { error: e1 } = await saveOwner(b.chalet_id, { hk_mine: hk }); if (e1) { bt.disabled = false; er.textContent = 'ما اتحفظتش، جرّب تاني'; return; } }
    const { data, error } = await upB(b.id, { my_commission: r.v, commission_set: true });
    if (error) { bt.disabled = false; er.textContent = 'ما اتحفظتش، جرّب تاني'; return; } out = data || b; toast('العمولة اتحفظت'); d.close(); };
  let hk = null; d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); const h = e.target.closest('[data-hk]'); if (h) { hk = h.dataset.hk === '1'; er.textContent = ''; d.querySelectorAll('[data-hk]').forEach((x) => x.setAttribute('aria-pressed', x === h)); } }; d.onclose = () => { d.remove(); res(out); };
  d.showModal(); cx.focus();
});
// رسالة صاحب الشاليه: لو العمولة لسه ما اتحددتش يسأله عليها الأول، عشان الحساب يطلع صح
const sendOwner = async (id, saved = () => {}, sent = () => {}) => {
  let { data: b, error } = await sb.from('bookings').select('*').eq('id', id).single(); if (error || !b) return fail(error || new Error('booking'));
  if (!hasCm(b)) { b = await askCm(b, 'حدد عمولتك الأول'); if (!b) return; saved(b); }
  let { data: o } = b.chalet_id ? await sb.from('owner_links').select('owner_name, owner_title, owner_phone, unit_no, ask_brief').eq('chalet_id', b.chalet_id).maybeSingle() : { data: null };
  const { data: z } = b.request_id ? await sb.from('booking_requests').select('inquiries(ids_key, id_docs(id))').eq('id', b.request_id).maybeSingle() : b.inquiry_id ? await sb.from('inquiries').select('ids_key, id_docs(id)').eq('id', b.inquiry_id).maybeSingle() : { data: null }; const iq = b.request_id ? [z?.inquiries].flat()[0] : z; const ids = iq?.id_docs?.length ? iq.ids_key : '';
  if (b.chalet_id && !(o?.owner_phone && (o?.unit_no || o?.ask_brief))) { const v = await ownerForm({ code: (b.chalet_label || '').split(' · ')[0], owner: { name: o?.owner_name || b.owner || '', unit: o?.unit_no || '', phone: o?.owner_phone || '' }, btn: 'احفظ وكمّل', save: (x) => saveOwnerForm(b.chalet_id, x) }); if (!v) return; o = { owner_phone: v.phone, unit_no: v.unit }; }
  ownerMsgBox(ownerText({ ids, unit: o?.unit_no, code: (b.chalet_label || '').split(' · ')[0], check_in: b.check_in, check_out: b.check_out, guests: b.guests, rent: b.rent_total, commission: b.my_commission, housekeeping: ownHk(b), given: ownGiven(b), wk: b.weekday_nights, wkP: b.weekday_price, we: b.weekend_nights, weP: b.weekend_price }), o?.owner_phone, undefined, iq && !ids ? NO_IDS : undefined, async () => { const { error: e } = await sb.from('bookings').update({ owner_sent_at: new Date().toISOString() }).eq('id', id); if (!e) sent(); });
};
// ملخص فترة لصاحب الشاليه: من الجرد، ومن تذكير أول الشهر في «النهارده»
const chLbl = (g) => (g[0].chalet_label || 'غير محدد').split(' · ')[0]; const sumKey = (b) => plain((b.chalet_label || '').split(' · ')[0]);
const openSum = async (k, list, period, sent) => { const un = noCm(list);
  const { data: os } = await sb.from('owner_links').select('owner_phone, unit_no, chalets(code)'); const o = (os || []).find((x) => plain(x.chalets?.code) === k);
  ownerMsgBox(summaryText({ code: chLbl(list), unit: o?.unit_no, period, list: list.map((b) => ({ ...b, housekeeping: ownHk(b) })) }), o?.owner_phone, 'ملخص لصاحب الشاليه', un ? `${num(un)} حجز من غير عمولة، فالملخص طالع من غير فلوس عشان سعر العميل ما يبانش. حدد عمولتك في الشيت، والحساب يظهر لوحده.` : undefined, sent); };
// أول ١٠ أيام في الشهر: ملخص الشهر اللي فات لكل شاليه اشتغل فيه، وفي نوفمبر ملخص الصيف كمان. اللي اتبعت ما بيرجعش
const sumDue = (act, t, done) => { if (Number(t.slice(8)) > 10) return []; const y = Number(t.slice(0, 4)); const m = Number(t.slice(5, 7)); const p = m === 1 ? [y - 1, 12] : [y, m - 1]; const ym = `${p[0]}-${String(p[1]).padStart(2, '0')}`;
  const P = [[ym, `${MONTHS_AR[p[1] - 1]} ${yr(p[0])}`, (b) => b.check_in.slice(0, 7) === ym]]; if (m === 11) P.push([`summer-${y}`, `صيف ${yr(y)}`, (b) => b.check_in >= `${y}-06-01` && b.check_in <= `${y}-10-31`]);
  return P.flatMap(([id, name, f]) => { const g = new Map(); act.filter((b) => b.source !== 'أرشيف' && f(b)).forEach((b) => { const k = sumKey(b); g.set(k, [...(g.get(k) || []), b]); }); return [...g].filter(([k]) => !done.has(`${k}|${id}`)).map(([k, list]) => ({ k, id, name, list })); }); };
// بعد تأكيد حجز من الطلبات: اسأله على العمولة فورًا
const askCmFor = async (col, val) => { const { data } = await sb.from('bookings').select('*').eq(col, val).eq('status', 'active').limit(1); const b = (data || [])[0]; if (b && !hasCm(b)) await askCm(b, 'الحجز اتأكد. عمولتك كام؟'); };
const SOURCES = ['الموقع', 'واتساب', 'فيسبوك', 'انستجرام', 'تيك توك', 'بروكر', 'عميل قديم', 'تاني'];
const PAYS = ['إنستاباي', 'كاش', 'فودافون كاش', 'تحويل بنكي'];
async function loadBookings() {
  const [{ data, error }] = await Promise.all([sb.from('bookings').select('*').order('check_in', { ascending: false }).limit(2000)]);
  if (error) { fail(error); return []; }
  return data;
}
const miniRow = (href, ic, title, sub, val = '') => `<a class="mini-row" href="${href}"><span class="mi">${icon(ic)}</span><span class="mt"><b>${title}</b><small>${sub}</small></span>${val ? `<span class="mv">${val}</span>` : ''}</a>`;

// اللي هيستلمه من العميل عند الوصول: الإيجار والهاوس والتأمين ناقص العربون
const dueOf = (b) => rentDue(b) + Number(b.security);
// ---------- تسليمات النهارده: «تم التسليم» بيسأل استلمت كام، وبيسجل الوقت والفلوس ----------
const askDlv = (b) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d own-pay'; let out = null; const due = dueOf(b); const line = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
  d.innerHTML = `<form novalidate><div class="sh-dh"><b>${due ? `استلمت ${LM(due)} كلها؟` : 'سلمت الشاليه؟'}</b></div><p>${esc(b.tenant || 'عميل')} · ${esc((b.chalet_label || '').split(' · ')[0])}</p>
    ${due ? `<div class="sh-r">${line('باقي الإيجار والهاوس', LM(rentDue(b)))}${line('التأمين', LM(b.security))}</div>
    <div data-part hidden><label class="field">اللي وصلك فعلًا<input name="g" type="number" inputmode="numeric" min="0" step="1"></label><div class="sh-r" data-sum></div></div>` : ''}<p class="cm-e" role="alert"></p>
    <div class="olink-act"><button class="btn btn-dark" data-ok>${due ? 'أيوه، كلها' : 'تم التسليم'}</button><button class="btn" type="button" data-no>${due ? 'لأ، أقل' : 'رجوع'}</button></div></form>`;
  document.body.append(d); const f = d.querySelector('form'); const er = d.querySelector('.cm-e'); let part = false;
  if (due) f.g.oninput = () => { er.textContent = ''; d.querySelector('[data-sum]').innerHTML = f.g.value === '' ? '' : line('يفضل عليه', LM(Math.max(due - Number(f.g.value), 0))); };
  d.onclick = (e) => { if (e.target === d) return d.close(); if (!e.target.closest('[data-no]')) return; if (!due || part) return d.close();
    part = true; d.querySelector('[data-part]').hidden = false; d.querySelector('[data-ok]').textContent = 'احفظ'; d.querySelector('[data-no]').textContent = 'رجوع'; f.g.focus(); };
  f.onsubmit = async (e) => { e.preventDefault(); const g = !part ? due : f.g.value === '' ? NaN : Number(f.g.value);
    if (!(g >= 0)) { er.textContent = 'اكتب المبلغ'; return f.g.focus(); } if (g > due) { er.textContent = `أكبر من المطلوب (${LM(due)})`; return f.g.focus(); }
    const bt = d.querySelector('[data-ok]'); bt.disabled = true; const { data, error } = await sb.from('bookings').update({ delivered_at: new Date().toISOString(), arrive_left: due - g }).eq('id', b.id).select().single();
    if (error) { console.error(error); bt.disabled = false; er.textContent = 'ما اتسجلش، جرّب تاني'; return; } out = data; toast('اتسلم'); d.close(); };
  d.onclose = () => { d.remove(); res(out); }; d.showModal();
});
const cairoISO = (x) => new Date(x).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const dlvList = (act, t) => act.filter((b) => dlvOn(b) && b.check_in <= t && (b.check_in === t || !b.delivered_at || leftOf(b) || cairoISO(b.delivered_at) === t)).sort((a, b) => !!a.delivered_at - !!b.delivered_at || a.check_in.localeCompare(b.check_in) || a.id - b.id);
// أسعار الليالي الحقيقية من إجمالي الإيجار. لو العادي والويك إند مختلفين ومجموعهم مظبوط بيرجعوا الاتنين، غير كده سعر واحد
const ratesOf = (b, en) => { const w = Number(b.weekday_nights), e = Number(b.weekend_nights), wp = Number(b.weekday_price), ep = Number(b.weekend_price), n = w + e, rent = Number(b.rent_total);
  if (!n) return []; const mix = w && e && wp !== ep && w * wp + e * ep === rent;
  return mix ? [[en ? 'Weekday night' : 'الليلة العادية', wp, w], [en ? 'Thursday/Friday night' : 'ليلة الخميس والجمعة', ep, e]] : [[en ? 'Price per night' : 'سعر الليلة', rent / n, n]]; };
// محارب عنده واتسابين على الآيفون: whatsapp-smb بيفتح «واتساب للأعمال» (012) على طول، زي b.js
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
// «ابعتله الباقي»: رسالة الحساب جاهزة في شات العميل
const leftHref = (b, code, M) => { if (!b.phone || !dueOf(b)) return ''; const en = b.lang === 'en';
  const tx = clientMsgs({ name: b.tenant, chalet: { code }, check_in: b.check_in, check_out: b.check_out, total: Number(b.rent_total) + Number(b.housekeeping), housekeeping: b.housekeeping, arboun: b.paid_full ? Number(b.rent_total) + Number(b.housekeeping) : b.arboun, deposit: b.security, rates: ratesOf(b, en) }, b.lang).left(en ? M?.arrive_msg_en : M?.arrive_msg);
  return tx ? `${IOS ? 'whatsapp-smb://send?phone=' : 'https://wa.me/'}${waNum(b.phone)}${IOS ? '&' : '?'}text=${encodeURIComponent(tx)}` : ''; };
const dlvHtml = (l, CH, t, M) => { if (!l.length) return ''; const ok = l.filter((b) => b.delivered_at).length;
  return `<h2 class="t-h">تسليمات النهارده <span class="dl-n">${ok ? `سلمت ${num(ok)} من ${num(l.length)}` : `عليك ${num(l.length)}`}</span></h2><div class="t-c">${l.map((b) => { const c = CH.get(b.chalet_id); const img = c?.cover_image; const code = esc(c?.code || (b.chalet_label || '').split(' · ')[0]); const lf = leftOf(b);
    const x = `<a class="dl-h" href="#/ledger/${b.id}">${img ? `<img src="${esc(thumb(img))}" alt="" loading="lazy">` : `<span class="tk-i">${icon('key')}</span>`}<span class="tk-x"><b>${esc(b.tenant || 'عميل')}</b><small>${code}${b.check_in < t ? ` · وصوله كان ${dstr(b.check_in)}` : ''}</small>`;
    if (b.delivered_at) return `<div class="dl ok">${x}<span class="dl-s">${icon('check')} اتسلم ${new Date(b.delivered_at).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' })}</span>${lf ? `<span class="dl-l">باقي عليه ${LM(lf)}</span>` : ''}</span></a><div class="dl-a">${lf ? `<button class="btn btn-dark" type="button" data-dl="left" data-id="${b.id}">الباقي وصل</button>` : ''}<button class="linklike" type="button" data-dl="undo" data-id="${b.id}">تراجع</button></div></div>`;
    const lh = leftHref(b, c?.code || (b.chalet_label || '').split(' · ')[0], M); const hm = (d) => new Date(d).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' });
    return `<div class="dl">${x}<span class="dl-m">هتستلم ${LM(dueOf(b))}</span></span></a><div class="dl-a">${b.phone ? `<a class="btn" href="tel:${esc(b.phone)}" aria-label="اتصل بالعميل">${icon('phone')}</a><a class="btn" href="${b.arrive_sent_at || !b.stay_key ? `https://wa.me/${waNum(b.phone)}" target="_blank" rel="noopener` : `b?s=${b.stay_key}&t=arrive`}" aria-label="واتساب العميل">${icon('whatsapp')}</a>` : ''}<button class="btn btn-dark" type="button" data-dl="ok" data-id="${b.id}">تم التسليم</button></div>${lh ? `<a class="btn btn-outline dl-w" href="${esc(lh)}" ${IOS ? '' : 'target="_blank" rel="noopener"'} data-left="${b.id}">${b.due_sent_at ? `${icon('check')} اتبعت ${hm(b.due_sent_at)}، ابعته تاني` : 'ابعتله الباقي'}</a>` : ''}</div>`; }).join('')}</div>`; };
// ---------- خارجين النهارده: رسالة الخروج، وبعدها التأمين رجع، وبعدها رأيه. اللي تأمينه ما رجعش بيفضل ظاهر ----------
const askBack = (b) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d own-pay'; let out = null; const held = secHeld(b); const line = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
  d.innerHTML = `<form novalidate><div class="sh-dh"><b>رجّعت ${LM(held)} كلها؟</b></div><p>${esc(b.tenant || 'عميل')} · ${esc((b.chalet_label || '').split(' · ')[0])}</p>
    <div data-part hidden><label class="field">رجّعت كام فعلًا؟<input name="g" type="number" inputmode="numeric" min="0" step="1"></label><div class="sh-r" data-sum></div></div><p class="cm-e" role="alert"></p>
    <div class="olink-act"><button class="btn btn-dark" data-ok>أيوه، كلها</button><button class="btn" type="button" data-no>لأ، خصمت منه</button></div></form>`;
  document.body.append(d); const f = d.querySelector('form'); const er = d.querySelector('.cm-e'); let part = false;
  f.g.oninput = () => { er.textContent = ''; d.querySelector('[data-sum]').innerHTML = f.g.value === '' ? '' : line('اتخصم منه', LM(Math.max(held - Number(f.g.value), 0))); };
  d.onclick = (e) => { if (e.target === d) return d.close(); if (!e.target.closest('[data-no]')) return; if (part) return d.close();
    part = true; d.querySelector('[data-part]').hidden = false; d.querySelector('[data-ok]').textContent = 'احفظ'; d.querySelector('[data-no]').textContent = 'رجوع'; f.g.focus(); };
  f.onsubmit = async (e) => { e.preventDefault(); const g = !part ? held : f.g.value === '' ? NaN : Number(f.g.value);
    if (!(g >= 0)) { er.textContent = 'اكتب المبلغ'; return f.g.focus(); } if (g > held) { er.textContent = `أكبر من التأمين (${LM(held)})`; return f.g.focus(); }
    const bt = d.querySelector('[data-ok]'); bt.disabled = true; const { data, error } = await sb.from('bookings').update({ security_returned: true, security_kept: Number(b.security) - g }).eq('id', b.id).select().single();
    if (error) { console.error(error); bt.disabled = false; er.textContent = 'ما اتسجلش، جرّب تاني'; return; } out = data; toast('التأمين اتسجل إنه رجع'); d.close(); };
  d.onclose = () => { d.remove(); res(out); }; d.showModal();
});
const canMsg = (b) => !!b.phone && !!b.stay_key;
const outDone = (b) => !secHeld(b) && (!!b.review_sent_at || !canMsg(b));
const outList = (act, t) => act.filter((b) => b.source !== 'أرشيف' && b.check_out >= BACK_FROM && b.check_out <= t && (b.check_out === t || secHeld(b) > 0 || (!b.review_sent_at && b.check_out >= addDays(t, -3)) || (b.security_back_at && cairoISO(b.security_back_at) === t))).sort((a, b) => outDone(a) - outDone(b) || a.check_out.localeCompare(b.check_out) || a.id - b.id);
const outHtml = (l, CH, t) => { if (!l.length) return ''; const ok = l.filter(outDone).length; const hm = (d) => new Date(d).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' });
  return `<h2 class="t-h">خارجين النهارده <span class="dl-n">${ok ? `خلص ${num(ok)} من ${num(l.length)}` : `عليك ${num(l.length)}`}</span></h2><div class="t-c">${l.map((b) => { const c = CH.get(b.chalet_id); const img = c?.cover_image; const code = esc(c?.code || (b.chalet_label || '').split(' · ')[0]); const held = secHeld(b); const back = b.security_returned && Number(b.security) > 0; const kept = secKept(b); const end = outDone(b);
    const lv = !b.leave_sent_at && b.check_out === t && canMsg(b) && !back; const rv = !held && !lv && !b.review_sent_at && canMsg(b);
    const st = (x) => `<span class="dl-s">${icon('check')} ${x}</span>`; const go = (k, x, dark) => `<a class="btn ${dark ? 'btn-dark' : 'btn-outline'}" href="b?s=${b.stay_key}&t=${k}">${icon('whatsapp')} ${x}</a>`;
    return `<div class="dl ot${end ? ' ok' : ''}"><a class="dl-h" href="#/ledger/${b.id}">${img ? `<img src="${esc(thumb(img))}" alt="" loading="lazy">` : `<span class="tk-i">${icon('key')}</span>`}<span class="tk-x"><b>${esc(b.tenant || 'عميل')}</b><small>${code}${b.check_out < t ? ` · خروجه كان ${dstr(b.check_out)}` : ''}</small>${held ? `<span class="dl-m">هترجّعله ${LM(held)}</span>` : ''}${b.leave_sent_at && !back ? st('رسالة الخروج اتبعتت') : ''}${back ? st(`التأمين رجع ${LM(Number(b.security) - kept)}${b.security_back_at ? `، ${hm(b.security_back_at)}` : ''}`) : ''}${kept ? `<span class="dl-l">اتخصم منه ${LM(kept)}</span>` : ''}${b.review_sent_at ? st('رأيه اتطلب') : ''}</span></a>
      ${lv || held || rv || back ? `<div class="dl-a">${lv ? go('leave', 'رسالة الخروج', 1) : ''}${held ? `<button class="btn ${lv ? 'btn-outline' : 'btn-dark'}" type="button" data-dl="back" data-id="${b.id}">التأمين رجع</button>` : ''}${rv ? go('review', 'اطلب رأيه', 1) : ''}${back ? `<button class="linklike" type="button" data-dl="unback" data-id="${b.id}">تراجع</button>` : ''}</div>` : ''}</div>`; }).join('')}</div>`; };
async function todayView() {
  const main = shell('today', '<div class="skeleton" style="min-height:300px"></div>');
  const t = todayISO(); const tmr = addDays(t, 1); const now = Date.now();
  const CHC = 'chalets(code, title, cover_image)';
  const [books, { data: iq }, { data: cf }, { data: reqs }, { data: rv }, { data: op }, { data: oo }, { data: nh }, { data: chs }, { data: ss }, { data: rqs }, { data: TM }] = await Promise.all([
    loadBookings(),
    sb.from('inquiries').select(`id, ref, name, check_in, check_out, offered_at, asked_owner_at, hold_until, replied_at, owner_key, token, ${CHC}`).eq('status', 'new').gte('check_in', t).order('created_at', { ascending: false }).limit(30),
    sb.from('inquiries').select(`id, ref, name, check_in, check_out, owner_key, done_sent_at, ${CHC}`).eq('status', 'confirmed').gte('check_out', t).order('created_at', { ascending: false }).limit(60),
    sb.from('booking_requests').select(`id, name, kind, check_in, check_out, ${CHC}`).eq('status', 'pending').order('created_at', { ascending: false }).limit(20),
    sb.from('reviews').select('id, name').eq('status', 'pending').limit(10),
    sb.from('owner_price_requests').select('id').eq('status', 'pending'),
    sb.from('price_offers').select('id').eq('kind', 'offer').eq('status', 'pending'),
    sb.rpc('notify_health'),
    sb.from('chalets').select('id, code, title, cover_image'),
    sb.from('owner_summary_sent').select('chalet_key, period').order('sent_at', { ascending: false }).limit(300),
    sb.from('booking_requests').select('id, inquiry_id').not('inquiry_id', 'is', null).order('created_at', { ascending: false }).limit(200),
    sb.from('bot_config').select('arrive_msg, arrive_msg_en').eq('id', 1).maybeSingle(),
  ]);
  const CH = new Map((chs || []).map((c) => [c.id, c]));
  const act = books.filter((b) => b.status === 'active');
  // الحجوزات اللي جاية من طلب: عربونها وصل ولا لأ، والتأكيد اتبعت ولا لأ
  const rq = rqs || [];
  const bkOf = (iid) => { const r = rq.find((x) => x.inquiry_id === iid); return r ? act.find((b) => b.request_id === r.id) : null; };
  const nW = (a, b) => { const n = nights(a, b); return n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${num(n)} ليالي`; };
  const outs = new Set(outList(act, t).map((b) => b.id)); // دول ليهم قسم لوحدهم فوق، فما يتكرروش تحت
  const T = []; const add = (o) => T.push(o);
  (iq || []).forEach((r) => {
    const base = { img: r.chalets?.cover_image, name: r.name || `طلب ${r.ref}`, href: r.token ? `b?o=${r.owner_key}` : `#/requests/inq/${r.ref}` }; const d = `${r.chalets?.code || ''} · ${dstr(r.check_in)}، ${nW(r.check_in, r.check_out)}`;
    const left = r.hold_until ? Math.round((new Date(r.hold_until) - now) / 6e4) : 0;
    if (!r.offered_at) add({ ...base, p: 0, k: 'd', chip: r.asked_owner_at ? 'مستني رد المالك' : 'طلب جديد', sub: d, btn: 'رد عليه', main: 1 });
    else if (left > 0) add({ ...base, p: r.replied_at ? 2 : 1, k: 's', chip: r.replied_at ? `مستني العربون، فاضل ${left > 60 ? `${num(Math.floor(left / 60))} س ${num(left % 60)} د` : `${num(left)} دقيقة`}` : 'الرد لسه ما اتبعتش', sub: d, btn: r.replied_at ? 'وصل؟' : 'ابعت الرد', main: r.replied_at ? 0 : 1 });
    else if (left > -1440) add({ ...base, p: 6, k: 'n', chip: 'الوقت خلص', sub: d, btn: 'فكّره' });
  });
  (reqs || []).forEach((r) => add({ p: 0, k: 'd', chip: r.kind === 'rent' ? 'طلب جديد' : 'طلب معاينة', img: r.chalets?.cover_image, name: r.name, sub: `${r.chalets?.code || ''}${r.check_in ? ` · ${dstr(r.check_in)}، ${nW(r.check_in, r.check_out)}` : ''}`, btn: 'رد عليه', main: 1, href: '#/requests' }));
  (cf || []).forEach((r) => { const b = bkOf(r.id); if (!b) return; const o = { img: r.chalets?.cover_image, name: b.tenant || r.name, href: `b?o=${r.owner_key}`, sub: `${r.chalets?.code || ''} · ${dstr(b.check_in)}، ${nW(b.check_in, b.check_out)}` };
    if (!Number(b.arboun) && !b.paid_full) add({ ...o, p: 2, k: 's', chip: 'مستني العربون', btn: 'وصل؟' }); else if (!r.done_sent_at) add({ ...o, p: 1, k: 'd', chip: 'العربون وصل', btn: 'ابعت التأكيد', main: 1 }); });
  act.forEach((b) => { const c = CH.get(b.chalet_id); if (!hasCm(b) && b.source !== 'أرشيف') add({ p: 3, k: 's', chip: 'عمولتك كام؟', img: c?.cover_image, name: b.tenant || 'عميل', sub: `${c?.code || b.chalet_label || ''} · ${dstr(b.check_in)}، إيجار ${LM(b.rent_total)}`, btn: 'حددها', href: `#/ledger/${b.id}`, cm: b.id });
    const o = { img: c?.cover_image, name: b.tenant || 'عميل', href: `b?s=${b.stay_key}&t=` }; const code = c?.code || b.chalet_label || '';
    if (b.check_out === t && !b.leave_sent_at && !outs.has(b.id)) add({ ...o, p: 3, k: 'g', chip: 'خارج النهارده', sub: `${code}${Number(b.security) ? ` · تأمين ${LM(b.security)}` : ''}`, btn: 'رسالة', wa: 1, href: `${o.href}leave` });
    if (b.check_in === tmr && !b.arrive_sent_at) add({ ...o, p: 4, k: 'g', chip: 'واصل بكره', sub: `${code} · ${nW(b.check_in, b.check_out)}`, btn: 'فكّره', wa: 1, href: `${o.href}arrive` });
    if (b.check_out < t && b.check_out >= addDays(t, -3) && !b.review_sent_at && !outs.has(b.id)) add({ ...o, p: 5, k: 'n', chip: b.check_out === addDays(t, -1) ? 'خرج امبارح' : `خرج ${dstr(b.check_out)}`, sub: code, btn: 'خد رأيه', wa: 1, href: `${o.href}review` }); });
  const due = sumDue(act, t, new Set((ss || []).map((x) => `${x.chalet_key}|${x.period}`)));
  due.forEach((x, i) => { const n = x.list.reduce((s, b) => s + Number(b.nights || 0), 0); const un = noCm(x.list); add({ p: 4, k: 's', chip: `ملخص ${x.name}`, img: CH.get(x.list[0].chalet_id)?.cover_image, name: chLbl(x.list), sub: `${num(x.list.length)} حجز · ${num(n)} ليلة${un ? ' · العمولة ناقصة' : ''}`, btn: 'ابعته', href: '#/report', sm: i + 1, ic: 'key' }); });
  (rv || []).forEach((r) => add({ p: 5, k: 'n', chip: 'رأي جديد', name: r.name, sub: 'مستني موافقتك عشان يظهر', btn: 'شوفه', href: '#/reviews', ic: 'star' }));
  const own = (op || []).length + (oo || []).length; if (own) add({ p: 5, k: 'n', chip: 'سعر أو عرض من مالك', name: `${num(own)} ${own === 1 ? 'طلب' : 'طلبات'}`, sub: 'مستني موافقتك', btn: 'شوفه', href: '#/owners', ic: 'key' });
  T.sort((a, b) => a.p - b.p);
  const hr = new Date().getHours(); const week = [...Array(7)].map((_, i) => addDays(t, i)); const ym = t.slice(0, 7); const month = act.filter((b) => b.check_in.slice(0, 7) === ym);
  const inn = (d) => act.filter((b) => b.check_in === d); const out = (d) => act.filter((b) => b.check_out === d);
  const dayList = (d) => { const l = [...inn(d).map((b) => [b, 'واصل', 'g']), ...out(d).map((b) => [b, 'خارج', 's'])]; return l.length ? l.map(([b, x, k]) => `<a class="wk-r" href="#/ledger/${b.id}"><span class="ch ${k}">${x}</span><b>${esc(b.tenant || 'عميل')}</b><small>${esc(CH.get(b.chalet_id)?.code || b.chalet_label || '')}</small></a>`).join('') : `<p>${d === t ? 'مفيش وصول ولا خروج النهارده.' : 'اليوم ده فاضي.'}</p>`; };
  const dlv = () => outHtml(outList(act, t), CH, t) + dlvHtml(dlvList(act, t), CH, t, TM);
  const mny = () => `<i><small>هتستلمه من الجايين</small>${LM(act.reduce((s, b) => s + (arrived(b) ? leftOf(b) : dueOf(b)), 0))}</i><i><small>تأمينات هترجّعها</small>${LM(act.reduce((s, b) => s + secHeld(b), 0))}</i>`;
  main.innerHTML = `
    <section class="t-hero"><div class="t-top"><span><img src="${ROOT}logo-icon.png" alt="">عقار مُحارب</span><a href="${ROOT}index.html" target="_blank" rel="noopener" aria-label="افتح الويب سايت">${icon('eye')}</a></div>
      <h1>${hr >= 4 && hr < 12 ? 'صباح الخير' : 'مساء الخير'} يا محارب</h1><p>${new Date().toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</p></section>
    <button class="btn btn-dark t-new" type="button" data-newbk>${PLUS} حجز جديد</button>
    ${nh && nh.bad ? `<div class="nh-warn"><b>تنبيهات الواتساب فيها مشكلة</b><span>${num(nh.bad)} تنبيه ما وصلكش آخر ٧ أيام${nh.last_bad?.detail ? `. آخر سبب: ${esc(nh.last_bad.detail)}` : ''}. اللي مستني ردك كله هنا، وراجع إعداد CallMeBot من «الويب سايت».</span></div>` : ''}
    <div id="dlv">${dlv()}</div>
    <h2 class="t-h">عليك دلوقتي ${T.length ? `<em>${num(T.length)}</em>` : ''}</h2>
    <div class="t-c">${T.map((x) => `<a class="tk" href="${x.href}"${x.cm ? ` data-cm="${x.cm}"` : ''}${x.sm ? ` data-sm="${x.sm - 1}"` : ''}>${x.img ? `<img src="${esc(thumb(x.img))}" alt="" loading="lazy">` : `<span class="tk-i">${icon(x.ic || 'users')}</span>`}<span class="tk-x"><span class="ch ${x.k}">${x.chip}</span><b>${esc(x.name)}</b><small>${x.sub}</small></span><span class="tk-b ${x.main ? 'p' : ''}">${x.wa ? icon('whatsapp') : ''}${x.btn}</span></a>`).join('') || `<div class="t-ok">${icon('check')}<b>خلصت كل اللي عليك</b><small>أي طلب جديد هيظهر هنا، ويوصلك على الواتساب.</small></div>`}</div>
    <h2 class="t-h">الأسبوع ده <a href="#/calendar">التقويم</a></h2>
    <div class="t-c"><div class="wk">${week.map((d, i) => `<button type="button" data-d="${d}" aria-pressed="${!i}"><span>${['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'][new Date(`${d}T00:00:00`).getDay()]}</span><b>${num(Number(d.slice(8)))}</b><u>${inn(d).map(() => '<s></s>').join('')}${out(d).map(() => '<s class="o"></s>').join('')}</u></button>`).join('')}</div>
      <div class="wk-l" id="wk-l">${dayList(t)}</div><div class="wk-k"><span><s></s>واصل</span><span><s class="o"></s>خارج</span></div></div>
    <h2 class="t-h">فلوسك الشهر ده <a href="#/ledger">الشيت</a></h2>
    <a class="t-c t-m" href="#/report"><small>عمولتك من ${num(month.length - noCm(month))} حجز${noCm(month) ? `، و${num(noCm(month))} لسه ما حددتش عمولته` : ''}</small><b>${LM(month.reduce((s, b) => s + netOf(b), 0))}</b><span id="t-mny">${mny()}</span></a>`;
  $('#dlv', main).onclick = async (e) => { const la = e.target.closest('[data-left]');
    if (la) { const b = act.find((x) => x.id === Number(la.dataset.left)); const at = new Date().toISOString(); const { error } = await sb.from('bookings').update({ due_sent_at: at }).eq('id', b.id); if (error) return console.error(error); b.due_sent_at = at; $('#dlv', main).innerHTML = dlv(); return; }
    const bt = e.target.closest('[data-dl]'); if (!bt) return; const b = act.find((x) => x.id === Number(bt.dataset.id)); const k = bt.dataset.dl; let nb = null;
    if (k === 'ok') nb = await askDlv(b);
    else if (k === 'back') nb = await askBack(b);
    else if (k === 'unback') { if (!(await confirmBox('التأمين لسه ما رجعش؟', `تأمين ${b.tenant || 'العميل'} هيرجع في اللي عليك.`, 'تراجع'))) return;
      bt.disabled = true; const { data, error } = await sb.from('bookings').update({ security_returned: false }).eq('id', b.id).select().single(); if (error) { bt.disabled = false; return fail(error); } nb = data; toast('اتسجل'); }
    else { if (!(await (k === 'undo' ? confirmBox('تتراجع عن التسليم؟', `${b.tenant || 'العميل'} هيرجع في اللي لسه ما اتسلمش، والمبلغ هيرجع عليه.`, 'تراجع') : confirmBox('الباقي وصل؟', `استلمت ${LM(leftOf(b))} من ${b.tenant || 'العميل'}.`, 'أيوه، وصل')))) return;
      bt.disabled = true; const { data, error } = await upB(b.id, k === 'undo' ? { delivered_at: null, arrive_left: null } : { arrive_left: 0 }); if (error) { bt.disabled = false; return fail(error); } nb = data; toast('اتسجل'); }
    if (!nb) return; Object.assign(b, nb); $('#dlv', main).innerHTML = dlv(); $('#t-mny', main).innerHTML = mny(); };
  $$('[data-sm]', main).forEach((a) => { a.onclick = (e) => { e.preventDefault(); const x = due[Number(a.dataset.sm)]; let ok = false;
    openSum(x.k, x.list, x.name, async () => { const { error } = await sb.from('owner_summary_sent').upsert({ chalet_key: x.k, period: x.id }); if (error) return fail(error); ok = true; }).then(() => { const d = $('.omx'); if (d) d.addEventListener('close', () => setTimeout(async () => { if (!ok) return; const y = scrollY; await todayView(); scrollTo(0, y); }, 250)); }); }; });
  $$('[data-cm]', main).forEach((a) => { a.onclick = async (e) => { e.preventDefault(); const b = act.find((r) => r.id === Number(a.dataset.cm)); if (!(await askCm(b))) return; const y = scrollY; await todayView(); scrollTo(0, y); }; });
  $$('[data-d]', main).forEach((b) => { b.onclick = () => { $$('[data-d]', main).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#wk-l', main).innerHTML = dayList(b.dataset.d); }; });
}

// ---------- الزيارات ----------
const SRC_AR = { facebook: 'فيسبوك', instagram: 'إنستجرام', google: 'جوجل', tiktok: 'تيك توك', whatsapp: 'واتساب', direct: 'واتساب أو لينك مباشر', site: 'من جوه الويب سايت', other: 'مواقع تانية', fb: 'فيسبوك', wa: 'واتساب', ig: 'إنستجرام', tt: 'تيك توك' };
const PAGE_AR = { index: 'الصفحة الرئيسية', lh: 'الصفحة الرئيسية', chalet: 'صفحات الشاليهات', village: 'صفحة القرية', results: 'نتايج البحث', book: 'الحجز', 'index-old': 'الصفحة القديمة' };
let STATS_DAYS = 7;
async function statsView() {
  const main = shell('stats', '<div class="skeleton" style="min-height:300px"></div>');
  const [{ data: d, error }, { data: bs }] = await Promise.all([sb.rpc('admin_stats', { p_days: STATS_DAYS }), sb.rpc('book_steps_stats', { p_days: STATS_DAYS })]);
  const head = `<div class="admin-top"><div><h1>الزيارات</h1><p>ناس حقيقية بس: كل واحد لمس الصفحة أو قعد عليها ١٠ ثواني. إنت وتجاربك مش محسوبين. العد بدأ يوم ٢٣ ديسمبر ٢٠٢٦.</p></div></div>
    <div class="seg per" role="group" aria-label="الفترة" style="margin-bottom:16px">${[[1, 'النهارده'], [7, 'آخر ٧ أيام'], [30, 'آخر ٣٠ يوم'], [90, 'آخر ٣ شهور']].map(([k, t]) => `<button type="button" data-days="${k}" aria-pressed="${k === STATS_DAYS}">${t}</button>`).join('')}</div>`;
  if (error || !d || !Array.isArray(d.days)) { main.innerHTML = `${head}<div class="empty">الإحصائيات لسه بتتجهز. جرب كمان شوية.</div>`; return bind(); }
  const max = Math.max(1, ...d.days.map((x) => x.u));
  const bar = (label, n, of, sub = '') => `<div class="st-row"><span>${label}</span><i><em style="width:${Math.round((n / Math.max(of, 1)) * 100)}%"></em></i><b>${num(n)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const srcMax = Math.max(1, ...d.sources.map((x) => x.n));
  const chMax = Math.max(1, ...d.chalets.map((x) => x.u));
  main.innerHTML = `${head}
    <div class="kpis">
      <div class="kpi gold"><span>زوار</span><b>${num(d.visitors)}</b><small>كل جهاز بيتحسب مرة</small></div>
      <div class="kpi"><span>مشاهدات</span><b>${num(d.views)}</b><small>صفحات اتفتحت</small></div>
      <div class="kpi"><span>طلبات حجز</span><b>${num(d.requests)}</b><small>عملا طلبوا من الويب سايت</small></div>
      <div class="kpi"><span>نسبة الطلبات</span><b>${d.visitors ? `${num(Math.round((d.requests / d.visitors) * 1000) / 10)}٪` : '—'}</b><small>طلبات ÷ زوار</small></div>
    </div>
    ${STATS_DAYS > 1 && d.days.length ? `<div class="sec-h"><h2>كل يوم</h2></div><div class="box st-days">${d.days.map((x) => `<div title="${num(x.u)} زائر"><i style="height:${Math.max(4, Math.round((x.u / max) * 100))}%"></i><small>${dstr(x.d).split(' ')[0]}</small></div>`).join('')}</div>` : ''}
    <div class="sec-h"><h2>الناس جاية منين</h2></div>
    <div class="box st-list">${d.sources.length ? d.sources.map((x) => bar(SRC_AR[x.s] || x.s, x.n, srcMax, 'زائر')).join('') : '<div class="mini-empty">لسه مفيش زيارات.</div>'}</div>
    <div class="sec-h"><h2>أكتر شاليهات اتشافت</h2></div>
    <div class="box st-list">${d.chalets.length ? d.chalets.map((x) => bar(`${esc(x.code)} <small>${esc(x.title || '')}</small>`, x.u, chMax, 'زائر')).join('') : '<div class="mini-empty">لسه مفيش زيارات لشاليهات.</div>'}</div>
    <div class="sec-h"><h2>خطوات الحجز</h2></div>
    <div class="box st-list">${bs && bs.a ? [['داسوا «احجز»', bs.a], ['اختاروا الأيام', bs.b], ['بعتوا الطلب', bs.c]].map(([l, n]) => bar(l, n, bs.a, 'زائر')).join('') : '<div class="mini-empty">لسه محدش داس «احجز». العد بدأ يوم ٢٤ ديسمبر ٢٠٢٦.</div>'}</div>
    <div class="sec-h"><h2>الصفحات</h2></div>
    <div class="box st-list">${d.pages.length ? d.pages.map((x) => bar(PAGE_AR[x.p] || esc(x.p), x.n, d.pages[0].n)).join('') : '<div class="mini-empty">لسه مفيش زيارات.</div>'}</div>
    <p class="hint" style="margin-top:14px">انزل بالبوست عادي ومش محتاج تكتب حاجة في اللينك: فيسبوك وإنستجرام وتيك توك وجوجل بيتعرفوا لوحدهم. الواتساب ما بيقولش إن الزائر جه منه، فبيتحسب مع اللينك المباشر.</p>`;
  bind();
  function bind() { main.querySelectorAll('[data-days]').forEach((b) => (b.onclick = () => { STATS_DAYS = Number(b.dataset.days); statsView(); })); }
}

// ---------- سجل الحجوزات ----------
async function ledgerView() {
  const main = shell('ledger', '<div class="skeleton" style="min-height:300px"></div>');
  let rows = await loadBookings();
  // نفس تقسيم ملف الإكسل: صفحة لكل موسم، والملغي لوحده
  const OLD = 'صيف 2026'; const CXL = 'الملغي'; let q = ''; let mon = ''; let edit = false; let full = false; let black = new Set();
  let z = 1; try { z = Number(localStorage.getItem('sh-z')) || 1; } catch { /* */ }
  const pageOf = (b) => (b.status === 'cancelled' ? CXL : b.source === 'أرشيف' ? OLD : String(Math.max(2027, Number(b.check_in.slice(0, 4)))));
  const pages = () => { const s = new Set(rows.map(pageOf)); s.add('2027'); return [...s].filter((x) => x !== CXL).sort((a, b) => Number(b.slice(-4)) - Number(a.slice(-4))).concat(s.has(CXL) ? [CXL] : []); };
  let pg = '2027';
  const inPage = () => rows.filter((b) => pageOf(b) === pg);
  const filtered = () => (q ? rows.filter((b) => [b.tenant, b.phone, b.chalet_label, b.owner, b.broker, b.notes].join(' ').toLowerCase().includes(q)) : inPage().filter((b) => !mon || b.check_in.slice(0, 7) === mon));
  const e0 = (n) => Math.round(Number(n || 0)).toLocaleString('en-US'); const dm = (s) => `${Number(s.slice(8))}/${Number(s.slice(5, 7))}`;
  const stOf = (b) => (b.status === 'cancelled' ? ['ملغي', 'n'] : isPaid(b) ? ['خالص', 'g'] : Number(b.arboun) ? ['عربون', 's'] : ['مستني العربون', 'r']);
  // ترتيب شيت محارب بالظبط
  const COL = [['شاليه', (b) => esc((b.chalet_label || '').split(' · ')[0])], ['المستأجر', (b) => esc(b.tenant)], ['الموبايل', (b) => `<bdi dir="ltr">${esc(b.phone || '')}</bdi>`], ['من', (b) => dm(b.check_in)], ['إلى', (b) => dm(b.check_out)], ['ليلة', (b) => b.nights, (b) => b.nights],
    ['السعر', (b) => e0(b.nights ? b.rent_total / b.nights : 0)], ['الإجمالي', (b) => e0(b.rent_total), (b) => b.rent_total], ['عربون', (b) => e0(b.arboun), (b) => b.arboun], ['المتبقي', (b) => e0(Math.max(b.rent_total - b.arboun, 0)), (b) => Math.max(b.rent_total - b.arboun, 0)],
    ['هاوس', (b) => e0(b.housekeeping), (b) => b.housekeeping], ['تأمين', (b) => e0(b.security), (b) => b.security], ['الحالة', (b) => { const s = stOf(b); return `<span class="ch ${s[1]}">${s[0]}</span>`; }], ['ملاحظات', (b) => esc(b.notes || '')], ['بروكر', (b) => esc(b.broker || '')], ['الأونر', (b) => esc(b.owner || '')],
    ['للأونر', (b) => (hasCm(b) ? e0(b.rent_total - b.my_commission) : ''), (b) => (hasCm(b) ? b.rent_total - b.my_commission : 0)], ['عمولتك', (b) => (hasCm(b) ? e0(netOf(b)) : b.status === 'cancelled' ? '' : '<u>حددها</u>'), netOf], ['رأيه', (b) => askRv(b)]];
  // العمود الأول والعناوين جداول لوحدهم برّه الجزء اللي بيتحرك، عشان ما يختفوش ولا يتهزوا على الآيفون (بدل position: sticky)
  const frame = (heads, tots, trs, ed, empty) => { const cg = (n) => `<colgroup>${'<col>'.repeat(n)}</colgroup>`; const cls = `sh-t${ed ? ' xs-ed' : ''}`; const st = `style="font-size:${ed ? 14 : 13 * z}px"`;
    const hd = (a, k = '') => `<table class="${cls}" ${st}>${cg(a.length)}<thead><tr class="${k}">${a.map((h) => `<th>${h}</th>`).join('')}</tr></thead></table>`; const line = (a, k) => `<div class="sh-hd ${k ? 'ft' : ''}"><div class="sh-a">${hd(a.slice(0, 2), k)}</div><div class="sh-hx">${hd(a.slice(2), k)}</div></div>`;
    const bd = (f) => `<table class="${cls}" ${st}>${cg(f([...heads]).length)}<tbody>${trs.map((r) => `<tr ${r.at} class="${r.cl}">${f(r.td).join('')}</tr>`).join('')}</tbody></table>`;
    return `<div class="sh-f">${line(heads)}
      <div class="sh-v">${trs.length ? `<div class="sh-a">${bd((a) => a.slice(0, 2))}</div><div class="sh-x">${bd((a) => a.slice(2))}</div>` : `<p class="xs-empty">${empty}</p>`}</div>${trs.length ? line(tots, 'tot') : ''}</div>`; };
  // عرض كل عمود واحد في العناوين وفي الصفوف
  const fit = () => { const F = main.querySelector('.sh-f'); if (!F) return; const w = (t) => { t.style.tableLayout = 'auto'; t.style.width = 'auto'; [...t.querySelectorAll('col')].forEach((c) => { c.style.width = ''; }); return [...(t.querySelector('tr')?.children || [])].map((c) => c.getBoundingClientRect().width); };
    const put = (ts, room) => { ts = ts.filter(Boolean); const W = ts.map(w); let c = W[0].map((_, i) => Math.ceil(Math.max(...W.map((a) => a[i] || 0)))); const sum = c.reduce((a, b) => a + b, 0); if (room > sum) c = c.map((x) => (x * room) / sum); const all = c.reduce((a, b) => a + b, 0);
      ts.forEach((t) => { [...t.querySelectorAll('col')].forEach((k, i) => { k.style.width = `${c[i]}px`; }); t.style.width = `${all}px`; t.style.tableLayout = 'fixed'; }); return all; };
    // كل الصفوف بارتفاع واحد في الجدولين مهما كان التصغير
    F.style.removeProperty('--rh'); const rh = Math.ceil(Math.max(0, ...[...F.querySelectorAll('.sh-v tr')].map((r) => r.getBoundingClientRect().height))); if (rh) F.style.setProperty('--rh', `${rh}px`);
    const q1 = (x) => F.querySelector(x); const a = put([...F.querySelectorAll('.sh-a table')], 0); put([...F.querySelectorAll('.sh-hx table, .sh-x table')], F.clientWidth - a - (q1('.sh-v').offsetWidth - q1('.sh-v').clientWidth));
    const x = q1('.sh-x'); const hs = [...F.querySelectorAll('.sh-hx')]; if (x) { const go = () => hs.forEach((h) => { h.scrollLeft = x.scrollLeft; }); x.onscroll = go; go(); } };
  const sheetHtml = (list) => { const L = list.slice().sort((a, b) => a.check_in.localeCompare(b.check_in) || a.id - b.id); const t0 = todayISO();
    return frame(['م', ...COL.map((c) => c[0])], ['', ...COL.map((c, i) => (i === 0 ? 'الإجمالي' : i === 1 ? `${L.length} حجز` : c[2] ? e0(L.reduce((s, b) => s + Number(c[2](b) || 0), 0)) : ''))],
      L.map((b, i) => ({ at: `data-open="${b.id}"`, cl: `${b.check_out <= t0 || b.status === 'cancelled' ? 'done' : ''} ${black.has(pKey(b.phone)) ? 'blk' : ''}`, td: [`<td class="no">${i + 1}</td>`, ...COL.map((c) => `<td>${c[1](b)}</td>`)] })), false, q ? 'مفيش نتيجة بالاسم ده' : 'مفيش حجوزات هنا لسه. أي حجز تأكده هينزل لوحده.'); };
  let was = '';
  const draw = () => {
    const list = filtered(); const act = list.filter((b) => b.status === 'active'); const tot = (f) => act.reduce((s, b) => s + Number(f(b) || 0), 0); const un = noCm(act);
    const ms = [...new Set(inPage().map((b) => b.check_in.slice(0, 7)))].sort(); const cnt = (x) => rows.filter((b) => pageOf(b) === x).length;
    const o1 = main.querySelector('.sh-x'); const o2 = main.querySelector('.sh-v'); const key = `${pg}|${mon}|${q}`; const keep = was.startsWith(`${key}|`) && o2 ? [was === `${key}|${edit}` && o1 ? o1.scrollLeft : 0, o2.scrollTop] : null; was = `${key}|${edit}`;
    main.querySelector('#l-body').innerHTML = full ? `
      <section class="sh full"><div class="sh-h"><b>${pg}</b><span>${edit ? '' : '<button type="button" data-z="-1" aria-label="صغّر الشيت">−</button><button type="button" data-z="1" aria-label="كبّر الشيت">+</button>'}${pg === CXL ? '<button type="button" class="del" data-wipe>امسح الكل</button>' : `<button type="button" data-edit aria-pressed="${edit}">${edit ? 'خلصت' : 'تعديل'}</button>`}<button type="button" data-full>إغلاق</button></span></div>
        ${ms.length < 2 ? '' : `<div class="sh-m">${[['', 'كل الشهور'], ...ms.map((m) => [m, MONTHS_AR[Number(m.slice(5)) - 1]])].map(([k, l]) => `<button type="button" data-mon="${k}" aria-pressed="${k === mon}">${l}</button>`).join('')}</div>`}
        ${edit ? gridHtml(list) : sheetHtml(list)}
        <nav class="sh-p" aria-label="صفحات الشيت">${pages().map((x) => `<button type="button" data-pg="${x}" aria-pressed="${x === pg}">${x}</button>`).join('')}</nav></section>`
      : q ? `<div class="t-c sh-l">${list.slice(0, 60).map((b) => `<button type="button" class="tk" data-hit="${b.id}"><span class="tk-x"><b>${esc(b.tenant)}</b><small>${esc((b.chalet_label || '').split(' · ')[0])} · ${dstr(b.check_in)} · ${LM(b.rent_total)}</small></span><span class="ch ${stOf(b)[1]}">${stOf(b)[0]}</span></button>`).join('') || '<p class="xs-empty">مفيش نتيجة بالاسم ده</p>'}</div>`
      : `<h2 class="t-h">افتح الشيت</h2><div class="t-c sh-l">${pages().map((x) => `<button type="button" class="tk" data-sheet="${x}"><span class="tk-i">${icon(x === CXL ? 'cal' : 'grid')}</span><span class="tk-x"><b>${x === CXL ? 'الحجوزات الملغية' : x === OLD ? x : `حجوزات ${x}`}</b><small>${num(cnt(x))} حجز</small></span><span class="tk-b ${x === '2027' ? 'p' : ''}">افتح</span></button>`).join('')}</div>
      <h2 class="t-h">نسخة إكسل</h2><div class="t-c sh-x1"><p>ملف تحفظه على موبايلك أو تبعته لحد. الشغل كله من هنا، وأي تعديل في الملف مش بيرجع للوحة.</p><button class="btn btn-outline" type="button" data-xls>${icon('grid')} نزّل نسخة إكسل</button></div>
      ${pg === CXL ? '' : `<h2 class="t-h">حسابات ${pg}${mon ? ` · ${MONTHS_AR[Number(mon.slice(5)) - 1]}` : ''}</h2><div class="t-c sh-k"><div class="big"><small>عمولتك</small><b>${un === act.length && un ? 'لسه ما اتحددتش' : LM(tot(netOf))}</b>${un ? `<small>${num(un)} حجز من غير عمولة</small>` : ''}</div><span><i><small>الإيجارات</small>${LM(tot((b) => b.rent_total))}</i><i><small>${num(act.length)} حجز</small>${num(tot((b) => b.nights))} ليلة</i><i><small>باقي عند العملا</small>${LM(tot(remainingOf))}</i><i><small>تأمينات معاك</small>${LM(tot(secHeld))}</i></span></div>`}`;
    document.body.classList.toggle('sh-lock', full); fit();
    if (keep && full) { const x = main.querySelector('.sh-x'); if (x) x.scrollLeft = keep[0]; main.querySelector('.sh-v').scrollTop = keep[1]; }
  };
  // تفاصيل الحجز لما يدوس على السطر
  const openRow = (b) => {
    const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d'; const s = stOf(b); const r = (l, v) => (v === '' || v == null ? '' : `<div><span>${l}</span><b>${v}</b></div>`); const ph = String(b.phone || '').replace(/\D/g, ''); const wa = ph.startsWith('0') ? `2${ph}` : ph;
    d.innerHTML = `<div class="sh-dh"><b>${esc(b.tenant)}</b><span class="ch ${s[1]}">${s[0]}</span></div><p>${esc((b.chalet_label || '').split(' · ')[0])} · ${dstr(b.check_in)} لـ ${dstr(b.check_out)} · ${num(b.nights)} ${b.nights === 1 ? 'ليلة' : 'ليالي'}</p>
      ${ph ? `<div class="olink-act"><a class="btn" href="tel:${esc(b.phone)}">اتصل</a><a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">واتساب</a></div>` : ''}${rvBtn(b)}
      ${b.status === 'cancelled' ? '' : `<div class="sh-cm"><span>عمولتك<b>${hasCm(b) ? LM(b.my_commission) : 'لسه ما اتحددتش'}</b></span><button class="btn btn-dark" type="button" data-cmo>${hasCm(b) ? 'عدّلها' : 'حددها'}</button></div>${ownState(b) ? `<div class="sh-cm"><span>${ownState(b)[0]}<b>${ownState(b)[1] == null ? '—' : LM(ownState(b)[1])}</b></span><button class="btn btn-dark" type="button" data-own>${ownState(b)[2]}</button></div>` : ''}<button class="btn sh-om" type="button" data-om>رسالة صاحب الشاليه</button>${ph ? `<a class="btn sh-om" href="${contactUrl(b.stay_key)}">أضف جهة اتصال المستأجر</a>` : ''}`}
      <div class="sh-r">${r('الموبايل', b.phone ? `<bdi dir="ltr">${esc(b.phone)}</bdi>` : '')}${r('الإجمالي', LM(b.rent_total))}${r('العربون', LM(b.arboun))}${r('المتبقي', LM(Math.max(b.rent_total - b.arboun, 0)))}${r('الهاوس', LM(b.housekeeping))}${r('التأمين', LM(b.security))}${r('اتبعت للمالك', ownGiven(b) ? `${LM(ownGiven(b))}${b.owner_given_at ? ` · ${dstr(new Date(b.owner_given_at).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }))}` : ''}` : b.owner_settled ? 'حسابه خالص' : '')}${r('البروكر', esc(b.broker || ''))}${r('الأونر', esc(b.owner || ''))}${r('ملاحظات', esc(b.notes || ''))}</div>
      <div class="olink-act"><a class="btn" href="#/ledger/${b.id}">تعديل الحجز</a><button class="btn" type="button" data-x>إغلاق</button></div>${b.status === 'cancelled' ? '<button class="btn del" type="button" data-w1>امسح الحجز نهائي</button>' : ''}`;
    document.body.append(d); d.showModal(); d.onclose = () => d.remove(); d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]') || e.target.closest('a[href^="#/"]')) d.close(); };
    const w1 = d.querySelector('[data-w1]'); if (w1) w1.onclick = () => { d.close(); wipe([b]); };
    const om = d.querySelector('[data-om]'); if (om) om.onclick = () => { d.close(); sendOwner(b.id, (nb) => { Object.assign(b, nb); draw(); }); };
    const ob = d.querySelector('[data-own]'); if (ob) ob.onclick = async () => { const was = ownGiven(b); const nb = await askGiven(b); if (nb) { Object.assign(b, nb); d.close(); draw(); openRow(b); paidMsg([[b, ownGiven(b) - was]]); } };
    const cb = d.querySelector('[data-cmo]'); if (cb) cb.onclick = async () => { const nb = await askCm(b); if (nb) { Object.assign(b, nb); d.close(); draw(); } };
  };
  // ---------- الشيت: كل خانة بتتكتب فيها مباشرة وبتتحفظ لوحدها ----------
  const CH = [];
  const chLabel = (c) => [c.code, c.villages?.name].filter(Boolean).join(' · ');
  const f0 = (n) => Math.round(Number(n || 0)).toLocaleString('en-US');
  const state = (b) => (b.status === 'cancelled' ? 'ملغي' : isPaid(b) ? 'خالص' : 'عربون');
  const cell = (k, v, t = 'text', w = '') => `<td><input class="xc${w ? ` ${w}` : ''}" data-k="${k}" type="${t}" ${t === 'number' ? 'inputmode="numeric" min="0"' : ''}${k === 'chalet_label' ? ' list="l-chs"' : ''}${k === 'phone' ? ' inputmode="tel" dir="ltr"' : ''} value="${esc(v ?? '')}"></td>`;
  const dcell = (k, v) => `<td class="dt"><span>${v ? dm(v) : 'اختار'}</span><input class="xc" data-k="${k}" type="date" aria-label="${k === 'check_in' ? 'من' : 'إلى'}" value="${v || ''}"></td>`;
  const EH = ['م', 'الشاليه', 'المستأجر', 'الموبايل', 'من', 'إلى', 'ليلة', 'السعر', 'الإجمالي', 'عربون', 'المتبقي', 'هاوس', 'تأمين', 'الحالة', 'ملاحظات', 'بروكر', 'الأونر', 'عمولتك', ''];
  const rowHtml = (b, i) => {
    const n = b ? Number(b.nights) || 0 : 0;
    return { at: b ? `data-row="${b.id}"` : 'data-new', cl: b && b.status === 'cancelled' ? 'xs-cx' : '', td: [`<td class="no">${b ? i + 1 : ''}</td>`,
      cell('chalet_label', b?.chalet_label, 'text', 'w-ch').replace('<input', b ? '<input' : '<input placeholder="+ حجز جديد"'), cell('tenant', b?.tenant, 'text', 'w-nm'), cell('phone', b?.phone, 'text', 'w-ph'),
      dcell('check_in', b?.check_in), dcell('check_out', b?.check_out), `<td data-c="n">${b ? n : ''}</td>`,
      cell('_price', b && n ? Math.round(Number(b.rent_total) / n) : '', 'number'), cell('rent_total', b ? Number(b.rent_total) : '', 'number', 'w-b'), cell('arboun', b ? Number(b.arboun) : '', 'number'),
      `<td data-c="left">${b ? f0(Math.max(Number(b.rent_total) - Number(b.arboun), 0)) : ''}</td>`,
      cell('housekeeping', b ? Number(b.housekeeping) : '', 'number'), cell('security', b ? Number(b.security) : '', 'number'),
      `<td><select class="xc" data-k="_state">${(b ? ['عربون', 'خالص', 'ملغي'] : ['عربون', 'خالص']).map((x) => `<option${b && state(b) === x ? ' selected' : ''}>${x}</option>`).join('')}</select></td>`,
      cell('notes', b?.notes, 'text', 'w-nt'), cell('broker', b?.broker), cell('owner', b?.owner), cell('my_commission', b && hasCm(b) ? Number(b.my_commission) : '', 'number').replace('<input', b && !hasCm(b) && b.status === 'active' ? '<input placeholder="كام؟"' : '<input'),
      `<td>${b ? `<a class="xs-more" href="#/ledger/${b.id}" title="كل التفاصيل">تفاصيل</a>${askRv(b)}` : '<small class="muted">صف جديد</small>'}</td>`] };
  };
  const gridHtml = (list) => {
    const live = list.filter((b) => b.status !== 'cancelled');
    const sum = (k) => f0(live.reduce((a, b) => a + Number(b[k] || 0), 0));
    return `<datalist id="l-chs">${CH.map((c) => `<option value="${esc(chLabel(c))}">`).join('')}</datalist>${frame(EH,
      ['', 'الإجمالي', `${live.length} حجز`, '', '', '', sum('nights'), '', sum('rent_total'), sum('arboun'), f0(live.reduce((a, b) => a + Math.max(Number(b.rent_total) - Number(b.arboun), 0), 0)), sum('housekeeping'), sum('security'), '', '', '', '', sum('my_commission'), ''],
      [...list.slice().sort((a, b) => a.check_in.localeCompare(b.check_in) || a.id - b.id), ...(q || pg === OLD || pg === CXL ? [] : [null])].map(rowHtml), true, 'مفيش حجوزات هنا')}`;
  };
  // الصف مقسوم على جدولين (الشاليه لوحده)، فبنجيب الاتنين مع بعض
  const both = (tr) => $$(tr.hasAttribute('data-new') ? '[data-new]' : `[data-row="${tr.dataset.row}"]`, main);
  const nightsOf = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const readRow = (tr) => Object.fromEntries(both(tr).flatMap((t) => [...t.querySelectorAll('[data-k]')]).map((i) => [i.dataset.k, i.value]));
  const paint = (tr, b) => {
    const n = Number(b.nights) || nightsOf(b.check_in, b.check_out);
    tr.querySelector('[data-c="n"]').textContent = n;
    tr.querySelector('[data-c="left"]').textContent = f0(Math.max(Number(b.rent_total) - Number(b.arboun), 0));
    const p = tr.querySelector('[data-k="_price"]'); if (document.activeElement !== p) p.value = n ? Math.round(Number(b.rent_total) / n) : '';
    const r = tr.querySelector('[data-k="rent_total"]'); if (document.activeElement !== r) r.value = Number(b.rent_total);
    const m = tr.querySelector('[data-k="my_commission"]'); if (document.activeElement !== m) m.value = hasCm(b) ? Number(b.my_commission) : '';
    ['check_in', 'check_out'].forEach((k) => { const i = tr.querySelector(`[data-k="${k}"]`); i.value = b[k]; i.previousElementSibling.textContent = dm(b[k]); });
    both(tr).forEach((t) => t.classList.toggle('xs-cx', b.status === 'cancelled'));
  };
  main.addEventListener('change', async (e) => {
    const inp = e.target.closest('.xc'); if (!inp) return;
    const tr = both(inp.closest('tr')).pop(); const k = inp.dataset.k; const v = inp.value;
    if (inp.type === 'date') inp.previousElementSibling.textContent = v ? dm(v) : 'اختار';
    // صف جديد: يتسجل أول ما البيانات الأساسية تكمل
    if (tr.hasAttribute('data-new')) {
      const d = readRow(tr);
      const c = CH.find((x) => chLabel(x) === d.chalet_label.trim());
      if (k === 'chalet_label' && c) { // نملا السعر والهاوس والتأمين من بيانات الشاليه
        const fill = (kk, val) => { const x = tr.querySelector(`[data-k="${kk}"]`); if (x && x.value === '' && val) x.value = Number(val); };
        fill('_price', c.price_night); fill('housekeeping', c.housekeeping_fee); fill('security', c.security_deposit);
      }
      const r = readRow(tr);
      if (!r.chalet_label.trim() || !r.tenant.trim() || !r.check_in || !r.check_out) return;
      if (r.check_out <= r.check_in) return toast('يوم المغادرة لازم يكون بعد يوم الوصول', true);
      const n = nightsOf(r.check_in, r.check_out);
      const rent = Number(r.rent_total) || (Number(r._price) || 0) * n;
      const row = { chalet_id: c ? c.id : null, chalet_label: r.chalet_label.trim(), tenant: r.tenant.trim(), phone: sOrNull(r.phone), check_in: r.check_in, check_out: r.check_out,
        weekday_nights: n, weekday_price: n ? Math.round(rent / n) : 0, weekend_nights: 0, weekend_price: 0, rent_total: rent, arboun: Number(r.arboun) || 0, paid_full: r._state === 'خالص',
        housekeeping: Number(r.housekeeping) || 0, security: Number(r.security) || 0, notes: sOrNull(r.notes), broker: sOrNull(r.broker), owner: sOrNull(r.owner),
        my_commission: Number(r.my_commission) || 0, commission_set: r.my_commission !== '', booked_at: todayISO() };
      both(tr).forEach((t) => t.classList.add('busy'));
      const { error } = await sb.from('bookings').insert(row);
      both(tr).forEach((t) => t.classList.remove('busy'));
      if (error) return fail(error);
      toast('اتسجل الحجز'); rows = await loadBookings(); draw(); return;
    }
    const id = Number(tr.dataset.row); const b = rows.find((x) => x.id === id); if (!b) return;
    const n = Number(b.nights) || nightsOf(b.check_in, b.check_out);
    let patch = {};
    if (k === 'chalet_label') { const c = CH.find((x) => chLabel(x) === v.trim()); patch = { chalet_label: sOrNull(v), chalet_id: c ? c.id : (v.trim() === (b.chalet_label || '') ? b.chalet_id : null) }; }
    else if (k === 'check_in' || k === 'check_out') {
      const ci = k === 'check_in' ? v : b.check_in; const co = k === 'check_out' ? v : b.check_out;
      if (!ci || !co || co <= ci) { inp.value = b[k]; inp.previousElementSibling.textContent = dm(b[k]); return toast('يوم المغادرة لازم يكون بعد يوم الوصول', true); }
      const nn = nightsOf(ci, co); const per = n ? Number(b.rent_total) / n : 0; const rent = Math.round(per * nn);
      patch = { [k]: v, weekday_nights: nn, weekend_nights: 0, weekday_price: Math.round(per), rent_total: rent };
    } else if (k === '_price') { const rent = (Number(v) || 0) * n; patch = { rent_total: rent, weekday_price: Number(v) || 0, weekday_nights: n, weekend_nights: 0 }; }
    else if (k === 'rent_total') { const rent = Number(v) || 0; patch = { rent_total: rent }; }
    else if (k === '_state') patch = v === 'ملغي' ? { status: 'cancelled' } : { status: 'active', paid_full: v === 'خالص', ...(v === 'خالص' ? { arrive_left: 0 } : {}) };
    else if (k === 'my_commission') patch = { my_commission: Number(v) || 0, commission_set: v !== '' };
    else if (['arboun', 'housekeeping', 'security'].includes(k)) patch = { [k]: Number(v) || 0 };
    else if (k === 'tenant') { if (!v.trim()) { inp.value = b.tenant; return toast('اسم المستأجر مينفعش يبقى فاضي', true); } patch = { tenant: v.trim() }; }
    else patch = { [k]: sOrNull(v) };
    inp.classList.add('saving');
    const { data: nb, error } = await upB(id, patch);
    inp.classList.remove('saving');
    if (error) { inp.value = b[k] ?? ''; return fail(error); }
    Object.assign(b, nb); paint(tr, b); inp.classList.add('saved'); setTimeout(() => inp.classList.remove('saved'), 900);
  });
  main.innerHTML = `
    <div class="sh-top one"><button class="btn btn-dark" type="button" data-newbk>${PLUS} حجز جديد</button></div>
    <input type="search" id="l-q" class="sh-q" placeholder="دور باسم العميل أو الرقم أو الشاليه" aria-label="بحث">
    <div id="l-body"></div>`;
  main.addEventListener('click', (e) => { if (e.target.matches('.dt input')) { try { e.target.showPicker(); } catch { /* */ } } });
  const refit = () => (main.isConnected && $('#l-body') ? fit() : removeEventListener('resize', refit)); addEventListener('resize', refit); document.fonts?.ready.then(refit);
  // مسح الملغي نهائي: من الشيت بس، وما بيلمسش الحجوزات الشغالة ولا التقويم
  const wipe = async (l) => { l = l.filter((b) => b.status === 'cancelled'); const mn = l.filter(cxMoney).length; l = l.filter((b) => !cxMoney(b)); if (!l.length) { if (mn) toast('الملغي ده لسه فيه فلوس. اقفلها من «حساب الملاك» الأول', true); return false; }
    if (!(await confirmBox(l.length > 1 ? `مسح ${num(l.length)} حجز ملغي؟` : 'مسح الحجز الملغي؟', l.length > 1 ? 'هيتمسحوا نهائي ومش هترجعهم. لو محتاجهم، نزّل نسخة إكسل الأول.' : `حجز «${l[0].tenant || 'عميل'}» هيتمسح نهائي ومش هترجعه.`, 'امسح نهائي'))) return false;
    const { data, error } = await sb.from('bookings').delete().in('id', l.map((b) => b.id)).eq('status', 'cancelled').select('id'); if (error) { fail(error); return false; }
    const gone = new Set((data || []).map((x) => x.id)); rows = rows.filter((b) => !gone.has(b.id)); toast(`اتمسح ${num(gone.size)} حجز`);
    if (pg === CXL && !rows.some((b) => pageOf(b) === CXL)) { pg = '2027'; shut(); } else draw(); return true; };
  const shut = () => { full = false; edit = false; onBack = null; draw(); scrollTo(0, 0); };
  $('#l-q').oninput = (e) => { q = e.target.value.trim().toLowerCase(); draw(); };
  main.addEventListener('click', (e) => {
    const g = (s) => e.target.closest(s); let x;
    if ((x = g('[data-pg]'))) { pg = x.dataset.pg; mon = ''; if (q) { q = ''; $('#l-q').value = ''; } return draw(); }
    if ((x = g('[data-mon]'))) { mon = x.dataset.mon; return draw(); }
    if ((x = g('[data-z]'))) { const S = [0.45, 0.6, 0.8, 1, 1.2]; const n = S.indexOf(z) < 0 ? 3 : S.indexOf(z); z = S[Math.min(S.length - 1, Math.max(0, n + Number(x.dataset.z)))]; try { localStorage.setItem('sh-z', z); } catch { /* */ } $$('.sh-t', main).forEach((t) => { t.style.fontSize = `${13 * z}px`; }); fit(); return; }
    if ((x = g('[data-sheet]'))) { pg = x.dataset.sheet; mon = ''; full = true; edit = false; onBack = shut; if (!history.state?.dlg) history.pushState({ dlg: 1 }, ''); inDlg = true; return draw(); }
    if (g('[data-full]')) return shut();
    if (g('[data-xls]')) { formBox(`<b>تنزّل إيه؟</b><p>كل الحجوزات في ملف واحد، أو صفحة واحدة بس.</p><div class="nb"><button class="btn btn-dark" value="all">كل الحجوزات (${num(rows.length)})</button>${pages().map((p) => `<button class="btn btn-outline" value="${p}">${p === CXL ? 'الملغية' : p === OLD ? p : `حجوزات ${p}`} (${num(rows.filter((b) => pageOf(b) === p).length)})</button>`).join('')}</div><div class="olink-act sm"><button class="linklike" type="button" data-x>رجوع</button></div>`).then((v) => { if (v) exportXlsx(v.by === 'all' ? rows : rows.filter((b) => pageOf(b) === v.by), v.by === 'all' ? undefined : `حجوزات ${v.by}`); }); return; }
    if (g('[data-wipe]')) { wipe(rows.filter((b) => pageOf(b) === CXL)); return; }
    if ((x = g('[data-hit]'))) { const b = rows.find((r) => r.id === Number(x.dataset.hit)); if (b) openRow(b); return; }
    if (g('[data-edit]')) { edit = !edit; return draw(); }
    if ((x = g('[data-open]')) && !g('a')) { const b = rows.find((r) => r.id === Number(x.dataset.open)); if (!b) return;
      if (b.status !== 'cancelled' && g('.sh-x') && e.target.closest('td') === x.lastElementChild.previousElementSibling) { askCm(b).then((nb) => { if (nb) { Object.assign(b, nb); draw(); } }); return; } openRow(b); }
  });
  window.addEventListener('hashchange', () => { onBack = null; document.body.classList.remove('sh-lock'); }, { once: true });
  sb.from('client_blacklist').select('phone_key').then(({ data }) => { if (data && data.length) { black = new Set(data.map((r) => r.phone_key)); draw(); } }, () => {});
  const [{ data: cs }] = await Promise.all([
    sb.from('chalets').select('id, code, offer_type, price_night, housekeeping_fee, security_deposit, villages(name)').eq('offer_type', 'rent').order('code').then(((pv) => async (r) => { if (r.data) await withPriv(r.data, pv); return r; })(privAll()))]);
  CH.push(...(cs || []));
  draw();
}

// إكسل بشكل شيت محارب: من اليمين، صفحة لكل موسم، وملخص، وملغي. كل الحجوزات مش اللي ظاهر بس
const XJS = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
const loadXls = () => (loadXls.p ||= window.ExcelJS ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = XJS; s.onload = ok; s.onerror = () => { loadXls.p = null; no(new Error('load')); }; document.head.appendChild(s); }));
const pKey = (p) => String(p || '').replace(/\D/g, '').slice(-10);
async function buildXlsx(list, black) {
  const wb = new window.ExcelJS.Workbook(); const t = todayISO();
  const fill = (c) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${c}` } }); const ln = { style: 'thin', color: { argb: 'FFCCD4C2' } }; const bd = { top: ln, bottom: ln, left: ln, right: ln };
  const mid = { horizontal: 'center', vertical: 'middle' }; const day = (s) => new Date(`${s}T00:00:00Z`); const col = (i) => String.fromCharCode(64 + i);
  const C = [['شاليه', 17, (b) => (b.chalet_label || '').split(' · ')[0]], ['المستأجر', 21, (b) => b.tenant || ''], ['الموبايل', 15, (b) => b.phone || ''], ['من', 8, (b) => day(b.check_in), 'd/m'], ['إلى', 8, (b) => day(b.check_out), 'd/m'], ['ليلة', 7, (b) => Number(b.nights) || 0, 0, 1],
    ['السعر', 10, (b) => (Number(b.nights) ? Math.round(Number(b.rent_total) / Number(b.nights)) : 0)], ['الإجمالي', 13, (b) => Number(b.rent_total), 0, 1], ['عربون', 11, (b) => Number(b.arboun), 0, 1], ['المتبقي', 11, (b) => (b.source === 'أرشيف' ? Math.max(Number(b.rent_total) - Number(b.arboun), 0) : b.status === 'cancelled' ? 0 : remainingOf(b)), 0, 1],
    ['هاوس', 9, (b) => Number(b.housekeeping), 0, 1], ['تأمين', 10, (b) => Number(b.security), 0, 1], ['الحالة', 14, (b) => (b.status === 'cancelled' ? 'ملغي' : isPaid(b) ? 'خالص' : Number(b.arboun) ? 'عربون' : 'مستني العربون')], ['ملاحظات', 30, (b) => b.notes || ''], ['بروكر', 15, (b) => b.broker || ''], ['الأونر', 13, (b) => b.owner || ''],
    ['للأونر', 11, (b) => (hasCm(b) ? Number(b.rent_total) - Number(b.my_commission) : null), 0, 1], ['عمولتك', 11, (b) => (hasCm(b) ? netOf(b) : null), 0, 1]];
  const page = (name, heads, widths) => { const ws = wb.addWorksheet(name, { pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }, views: [{ rightToLeft: true, state: 'frozen', xSplit: 1, ySplit: 2 }] }); ws.columns = widths.map((width) => ({ width })); ws.addRow(heads); return ws; };
  const paint = (r, bg, font) => { r.height = 22; r.eachCell({ includeEmpty: true }, (c) => { c.alignment = mid; c.border = bd; c.font = { name: 'Arial', size: 11, ...font }; if (bg) c.fill = fill(bg); }); };
  const sheet = (name, rows, sums = true) => {
    const ws = page(name, C.map((c) => c[0]), C.map((c) => c[1])); const last = rows.length + 2;
    ws.addRow(C.map((c, i) => (i === 0 ? 'الإجمالي' : i === 1 ? `${rows.length} حجز` : c[4] && sums ? { formula: `SUM(${col(i + 1)}3:${col(i + 1)}${Math.max(last, 3)})`, result: rows.reduce((s, b) => s + (Number(c[2](b)) || 0), 0) } : '')));
    rows.forEach((b, k) => { const r = ws.addRow(C.map((c) => c[2](b))); const bad = black.has(pKey(b.phone)); const done = b.check_out <= t || b.status === 'cancelled';
      paint(r, bad ? '404040' : k % 2 ? '' : 'E8EDE0', { strike: done, color: { argb: bad ? 'FFFFFFFF' : 'FF30312D' } });
      C.forEach((c, i) => { if (c[3]) r.getCell(i + 1).numFmt = c[3]; else if (i > 4) r.getCell(i + 1).numFmt = '#,##0'; });
      if (!bad && !done) r.getCell(13).fill = fill(isPaid(b) ? 'DDE6D3' : Number(b.arboun) ? 'F0E3CC' : 'F6DCD2'); });
    paint(ws.getRow(1), '535F49', { bold: true, color: { argb: 'FFFFFFFF' } }); paint(ws.getRow(2), 'E8DDCC', { bold: true }); ws.getRow(2).eachCell((c, i) => { if (i > 5) c.numFmt = '#,##0'; });
  };
  const L = list.slice().sort((a, b) => a.check_in.localeCompare(b.check_in) || a.id - b.id); const act = L.filter((b) => b.status !== 'cancelled'); const cx = L.filter((b) => b.status === 'cancelled');
  const g = new Map(); act.forEach((b) => { const k = b.source === 'أرشيف' ? 'صيف 2026' : String(Math.max(2027, Number(b.check_in.slice(0, 4)))); if (!g.has(k)) g.set(k, []); g.get(k).push(b); });
  [...g.keys()].sort((a, b) => Number(a.slice(-4)) - Number(b.slice(-4))).forEach((k) => sheet(k, g.get(k)));
  const mon = [...new Set(act.map((b) => b.check_in.slice(0, 7)))].sort(); const MN = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const ws = page('الملخص', ['الشهر', 'الحجوزات', 'الليالي', 'الإيجارات', 'العربون', 'عمولتك'], [16, 12, 10, 14, 14, 13]);
  const MR = mon.map((m) => { const x = act.filter((b) => b.check_in.slice(0, 7) === m); const S = (f) => x.reduce((s, b) => s + f(b), 0); return [`${MN[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`, x.length, S((b) => Number(b.nights) || 0), S((b) => Number(b.rent_total)), S((b) => Number(b.arboun)), S(netOf)]; });
  ws.addRow(['الإجمالي', ...[1, 2, 3, 4, 5].map((i) => ({ formula: `SUM(${col(i + 1)}3:${col(i + 1)}${Math.max(MR.length + 2, 3)})`, result: MR.reduce((s, r) => s + r[i], 0) }))]);
  MR.forEach((r, k) => paint(ws.addRow(r), k % 2 ? '' : 'E8EDE0', {})); paint(ws.getRow(1), '535F49', { bold: true, color: { argb: 'FFFFFFFF' } }); paint(ws.getRow(2), 'E8DDCC', { bold: true });
  ws.eachRow((r) => r.eachCell((c, i) => { if (i > 1) c.numFmt = '#,##0'; }));
  if (cx.length) sheet('الملغي', cx, false);
  return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
async function exportXlsx(list, name = 'حجوزات عقار محارب') {
  toast('بيتجهز الملف...'); let file;
  try {
    const [, rows, { data: bl }] = await Promise.all([loadXls(), list || loadBookings(), sb.from('client_blacklist').select('phone_key')]);
    if (!rows.length) return toast('مفيش حجوزات في الفترة دي', true);
    file = new File([await buildXlsx(rows, new Set((bl || []).map((x) => x.phone_key)))], `${name}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); file.n = rows.length;
  } catch (e) { return fail(e, 'الملف ما اتجهزش، جرّب تاني'); }
  const down = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); };
  if (!(navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches)) { down(); return toast('اتنزل الملف'); }
  // الموبايل: «حفظ في الملفات» هي اللي بتخلي الملف يفضل موجود
  const d = document.createElement('dialog'); d.className = 'olink-dlg inq-dlg';
  d.innerHTML = `<b>الملف جاهز، ${num(file.n)} حجز</b><p>دوس «احفظ الملف»، واختار «حفظ في الملفات». ولو سألك تستبدل القديم، وافق.<br>بعدها افتحه من تطبيق إكسل أو الملفات في أي وقت.</p><div class="olink-act"><button class="btn btn-dark" type="button" data-s>احفظ الملف</button><button class="btn btn-outline" type="button" data-x>رجوع</button></div>`;
  document.body.appendChild(d); d.showModal(); d.onclose = () => d.remove(); d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-s]').onclick = async () => { try { await navigator.share({ files: [file] }); d.close(); } catch (e) { if (e.name !== 'AbortError') { down(); d.close(); } } };
}

// ---------- تسجيل / تعديل حجز ----------
async function ledgerForm(id) {
  const main = shell('ledger', '<div class="skeleton" style="min-height:300px"></div>');
  const [{ data: cs }, rowRes] = await Promise.all([
    sb.from('chalets').select('id, code, offer_type, price_night, weekend_price, housekeeping_fee, security_deposit, villages(name)').order('code').then(((pv) => async (r) => { if (r.data) await withPriv(r.data, pv); return r; })(privAll())),
    id ? sb.from('bookings').select('*').eq('id', id).single() : Promise.resolve({ data: null }),
  ]);
  const chalets = (cs || []).filter((c) => c.offer_type === 'rent');
  const b = rowRes.data || { tenant: '', phone: '', check_in: todayISO(), check_out: addDays(todayISO(), 1), guests: null, weekday_nights: 0, weekday_price: 0, weekend_nights: 0, weekend_price: 0, rent_total: 0, housekeeping: 0, arboun: 0, paid_full: false, security: 0, security_returned: false, payment_method: 'إنستاباي', source: 'واتساب', broker: '', broker_commission: 0, owner: '', my_commission: null, status: 'active', notes: '', booked_at: todayISO(), chalet_id: null, chalet_label: '' };
  if (id && !rowRes.data) { main.innerHTML = '<div class="empty">الحجز ده مش موجود. <a href="#/ledger">ارجع للشيت</a></div>'; return; }
  const opt = (arr, v) => arr.map((x) => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
  const nIn = (name, label, v, extra = '') => `<label class="field">${label}<input name="${name}" type="number" inputmode="numeric" min="0" value="${v ?? ''}" ${extra}></label>`;
  main.innerHTML = `
    <div class="admin-top"><div><h1>${id ? 'تعديل حجز' : 'تسجيل حجز جديد'}</h1><p>${b.request_id ? `جاي من طلب الويب سايت رقم ${num(b.request_id)}` : 'الحسابات بتتعمل لوحدها، وتقدر تعدّل أي رقم'}</p></div></div>
    <form class="form-cols l-form" id="lf" novalidate>
      <div class="col-main">
        <section class="box"><h2>الشاليه والعميل</h2>
          <div class="g2">
            <label class="field">الشاليه<select name="chalet_id"><option value="">شاليه مش على الويب سايت</option>${chalets.map((c) => `<option value="${c.id}"${c.id === b.chalet_id ? ' selected' : ''}>${esc(c.code)} · ${esc(c.villages?.name || '')}</option>`).join('')}</select></label>
            <label class="field">اسم الشاليه (لو مش على الويب سايت)<input name="chalet_label" value="${esc(b.chalet_label || '')}"></label>
            <label class="field">المستأجر<input name="tenant" required value="${esc(b.tenant)}"></label>
            <label class="field">الموبايل<input name="phone" inputmode="tel" dir="ltr" value="${esc(b.phone || '')}"></label>
            ${nIn('guests', 'عدد الأفراد', b.guests)}
            <label class="field">جه منين<select name="source">${opt(SOURCES, b.source)}</select></label>
          </div></section>
        <section class="box"><h2>التواريخ والسعر</h2>
          <div class="g2">
            <label class="field">من (الاستلام)<input name="check_in" type="date" required value="${b.check_in}"></label>
            <label class="field">إلى (الخروج)<input name="check_out" type="date" required value="${b.check_out}"></label>
            ${nIn('weekday_nights', 'ليالي عادية', b.weekday_nights)}${nIn('weekday_price', 'سعر الليلة العادية', b.weekday_price)}
            ${nIn('weekend_nights', 'ليالي خميس وجمعة', b.weekend_nights)}${nIn('weekend_price', 'سعر ليلة الخميس والجمعة', b.weekend_price)}
            ${nIn('rent_total', 'المبلغ الإجمالي', b.rent_total)}${nIn('housekeeping', 'هاوس كيبنج', b.housekeeping)}
            <label class="field">الهاوس لمين؟<select name="hk_mine"><option value="">زي المتسجل في الشاليه</option><option value="0"${b.hk_mine === false ? ' selected' : ''}>للمالك</option><option value="1"${b.hk_mine === true ? ' selected' : ''}>ليك</option></select></label>
          </div>
          <p class="hint" style="margin:0">الليالي والإجمالي بيتحسبوا لوحدهم من التواريخ وسعر الشاليه.</p></section>
        <section class="box"><h2>عمولتك في الحجز ده</h2><input type="hidden" name="my_commission" value="${hasCm(b) ? Number(b.my_commission) : ''}"><div id="l-cm"></div></section>
        <details class="box l-more"${id ? '' : ' open'}><summary><h2>العربون والتأمين والمالك</h2><small>بتتحسب لوحدها — افتحها بس لو حاجة اختلفت</small></summary>
          <div class="g2">
            ${nIn('arboun', 'العربون اللي وصلك', b.arboun)}
            <label class="field">طريقة الدفع<select name="payment_method">${opt(PAYS, b.payment_method)}</select></label>
            ${nIn('security', 'التأمين', b.security)}
            <label class="field">تاريخ الحجز<input name="booked_at" type="date" value="${b.booked_at}"></label>
          </div>
          <label class="switch"><span>دفع الباقي<small>بيتحسب لوحده لما تدوس «تم التسليم»</small></span><input type="checkbox" name="paid_full" ${b.paid_full ? 'checked' : ''}></label>
          <label class="switch"><span>التأمين رجع<small>${id && b.check_out < BACK_FROM ? 'بيتعلّم لوحده بعد يوم الخروج' : 'بتسجّله من «خارجين النهارده»'}</small></span><input type="checkbox" name="security_returned" ${b.security_returned ? 'checked' : ''}></label>
          <h2 style="margin-top:6px">المالك والبروكر</h2>
          <div class="g2">
            <label class="field">الأونر (المالك)<input name="owner" value="${esc(b.owner || '')}"></label>
            <label class="field">البروكر<input name="broker" value="${esc(b.broker || '')}"></label>
            ${nIn('broker_commission', 'عمولة البروكر', b.broker_commission)}
          </div>
          <label class="field">ملاحظات<textarea name="notes" rows="2">${esc(b.notes || '')}</textarea></label>
        </details>
      </div>
      <aside class="col-side">
        <section class="box"><h2>الحساب</h2><div class="l-sum" id="l-sum"></div>
          <button class="btn btn-dark btn-block" type="submit">${id ? 'حفظ التعديل' : 'سجّل الحجز'}</button>
          ${id && b.source !== 'أرشيف' ? '<button class="btn btn-outline btn-block" type="button" id="l-log">سجل الفلوس والتعديلات</button>' : ''}
          ${id ? `<button class="btn btn-outline btn-block" type="button" id="l-status">${b.status === 'cancelled' ? 'رجّع الحجز' : 'إلغاء الحجز'}</button>
          ${b.request_id ? '' : '<button class="linklike" type="button" id="l-del" style="color:#9B3B2E;background:none;border:0;cursor:pointer;font:inherit">مسح الحجز نهائي</button>'}` : ''}
        </section>
      </aside>
    </form>`;
  const f = $('#lf');
  const V = (n) => Number(f[n].value || 0);
  let manualT = !!id;
  const chalet = () => chalets.find((c) => c.id === f.chalet_id.value);
  // سعر الليلة لازم يطلع نفس الإجمالي، عشان تغيير التاريخ ما يرجّعش السعر القديم
  const syncPrice = () => { const w = V('weekday_nights'), e = V('weekend_nights'), rent = V('rent_total'); if (!(w + e) || !rent || w * V('weekday_price') + e * V('weekend_price') === rent) return;
    const p = Math.round(rent / (w + e) * 100) / 100; if (w || !V('weekday_price')) f.weekday_price.value = p; if (e || !V('weekend_price')) f.weekend_price.value = p; };
  const sum = () => {
    const x = { ...b, check_in: f.check_in.value || b.check_in, check_out: f.check_out.value || b.check_out, paid_full: f.paid_full.checked, security_returned: f.security_returned.checked, ...Object.fromEntries(['rent_total', 'housekeeping', 'arboun', 'security', 'weekday_nights', 'weekday_price', 'weekend_nights', 'weekend_price'].map((n) => [n, V(n)])) };
    const back = secBack(x), kept = secKept(x), sec = back ? kept : x.security, all = x.rent_total + x.housekeeping + sec;
    const left = Math.min(arrived(x) ? (x.paid_full ? 0 : leftOf(x)) : rentDue(x) + sec, all); const paid = all - left; const late = paid - x.arboun;
    const row = (l, v, big) => `<div${big ? ' class="big"' : ''}><span>${l}</span><b>${v}</b></div>`; const cm = f.my_commission.value !== ''; const nn = (n) => (n === 1 ? 'ليلة' : n === 2 ? 'ليلتين' : `${num(n)} ليالي`);
    $('#l-sum').innerHTML = row('من', dstr(x.check_in)) + row('إلى', dstr(x.check_out)) + ratesOf(x).map(([l, p, n]) => row(l, `${LM(p)} × ${nn(n)}`)).join('')
      + row('الإيجار', LM(x.rent_total)) + row('هاوس كيبنج', LM(x.housekeeping)) + row(back ? 'التأمين (رجع للعميل)' : 'التأمين (بيرجع للعميل)', LM(x.security - kept)) + (kept ? row('اتخصم من التأمين', LM(kept)) : '') + row('الإجمالي كله', LM(all), 1)
      + row('العربون', LM(x.arboun)) + (late > 0 && x.arboun ? row('دفع بعد العربون', LM(late)) + row('دفع كله', LM(paid)) : '') + (b.payment_method ? row('طريقة الدفع', esc(f.payment_method.value)) : '')
      + row(arrived(x) ? 'الباقي عليه' : 'الباقي عند الوصول', LM(left), 1)
      + row('عمولتك', cm ? LM(V('my_commission')) : 'لسه ما اتحددتش') + (cm ? row('للمالك من الإيجار', LM(Math.max(x.rent_total - V('my_commission'), 0))) : '')
      + (V('broker_commission') && cm ? row('صافي ليك بعد البروكر', LM(V('my_commission') - V('broker_commission'))) : '');
  };
  let cmR = {}; const cx = commBox($('#l-cm'), { rent: () => V('rent_total'), nights: () => V('weekday_nights') + V('weekend_nights'), cur: hasCm(b) ? b.my_commission : null, onchange: (r) => { cmR = r; f.my_commission.value = r.err ? '' : r.v; } });
  $('#l-cm').addEventListener('input', () => sum()); $('#l-cm').addEventListener('click', () => sum());
  const recalc = (fromDates) => {
    const c = chalet();
    if (fromDates && f.check_in.value && f.check_out.value && f.check_out.value > f.check_in.value) {
      let wk = 0, we = 0;
      for (let d = f.check_in.value; d < f.check_out.value; d = addDays(d, 1)) { const w = new Date(d + 'T00:00:00').getDay(); if (w === 4 || w === 5) we++; else wk++; }
      f.weekday_nights.value = wk; f.weekend_nights.value = we;
    }
    if (!manualT) f.rent_total.value = V('weekday_nights') * V('weekday_price') + V('weekend_nights') * V('weekend_price');
    if (!f.chalet_label.value && c) f.chalet_label.value = `${c.code} · ${c.villages?.name || ''}`;
    cx.refresh(); sum();
  };
  f.chalet_id.onchange = () => {
    const c = chalet();
    if (c) {
      f.chalet_label.value = `${c.code} · ${c.villages?.name || ''}`;
      f.weekday_price.value = c.price_night || 0; f.weekend_price.value = c.weekend_price || c.price_night || 0;
      if (!V('housekeeping')) f.housekeeping.value = c.housekeeping_fee || 0;
      if (!V('security')) f.security.value = c.security_deposit || 0;
      if (c.owner_name && !f.owner.value) f.owner.value = c.owner_name;
      manualT = false;
    }
    recalc(true);
  };
  f.rent_total.oninput = () => { manualT = true; syncPrice(); recalc(); };
  f.check_in.onchange = f.check_out.onchange = () => { if (f.check_out.value <= f.check_in.value) f.check_out.value = addDays(f.check_in.value, 1); manualT = false; recalc(true); };
  ['weekday_nights', 'weekday_price', 'weekend_nights', 'weekend_price'].forEach((n) => (f[n].oninput = () => { manualT = false; recalc(); }));
  ['arboun', 'housekeeping', 'security', 'broker_commission'].forEach((n) => (f[n].oninput = sum));
  f.paid_full.onchange = f.security_returned.onchange = sum;
  f.payment_method.onchange = () => { b.payment_method = f.payment_method.value; sum(); };
  if (!id) recalc(true); else { syncPrice(); sum(); }
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (!f.tenant.value.trim()) { f.tenant.focus(); return toast('اكتب اسم المستأجر', true); }
    if (!f.chalet_id.value && !f.chalet_label.value.trim()) { f.chalet_label.focus(); return toast('اختار الشاليه أو اكتب اسمه', true); }
    if (cmR.err && (!id || !cmR.empty)) { cx.focus(); return toast(cmR.err, true); }
    const row = {
      chalet_id: f.chalet_id.value || null, chalet_label: sOrNull(f.chalet_label.value), tenant: f.tenant.value.trim(), phone: sOrNull(f.phone.value), guests: nOrNull(f.guests.value),
      check_in: f.check_in.value, check_out: f.check_out.value, weekday_nights: V('weekday_nights'), weekday_price: V('weekday_price'), weekend_nights: V('weekend_nights'), weekend_price: V('weekend_price'),
      rent_total: V('rent_total'), housekeeping: V('housekeeping'), ...(f.hk_mine.value ? { hk_mine: f.hk_mine.value === '1' } : {}), arboun: V('arboun'), paid_full: f.paid_full.checked, ...(f.paid_full.checked && !b.paid_full && b.delivered_at ? { arrive_left: 0 } : {}), security: V('security'), security_returned: f.security_returned.checked,
      payment_method: f.payment_method.value, source: f.source.value, broker: sOrNull(f.broker.value), broker_commission: V('broker_commission'), owner: sOrNull(f.owner.value), my_commission: V('my_commission'), commission_set: f.my_commission.value !== '',
      notes: sOrNull(f.notes.value), booked_at: f.booked_at.value || todayISO(),
    };
    // تحذير لو الأيام دي محجوزة أو مقفولة لحد تاني
    if (row.chalet_id && row.check_out > row.check_in && row.status !== 'cancelled') {
      const { data: hit } = await sb.from('blocked_dates').select('day, request_id, booking_id, by_owner, booking_requests(name), bookings(tenant)')
        .eq('chalet_id', row.chalet_id).gte('day', row.check_in).lt('day', row.check_out).order('day');
      const mine = (x) => (id && x.booking_id === Number(id)) || (b.request_id && x.request_id === b.request_id);
      const clash = (hit || []).filter((x) => !mine(x));
      if (clash.length) {
        const who = clash[0].booking_requests?.name || clash[0].bookings?.tenant || (clash[0].by_owner ? 'المالك قافلها' : 'مقفولة من التقويم');
        const days = clash.map((x) => dstr(x.day)).join('، ');
        if (!(await confirmBox('الأيام دي مش فاضية', `${days}\n(${who})\nتسجل الحجز برضه؟`, 'سجّل برضه'))) return;
      }
    }
    f.classList.add('busy');
    const { error } = id ? await upB(id, row) : await sb.from('bookings').insert(row);
    f.classList.remove('busy');
    if (error) return fail(error);
    toast(id ? 'اتحفظ التعديل' : 'اتسجل الحجز');
    location.hash = '#/ledger';
  };
  if ($('#l-log')) $('#l-log').onclick = () => bookingLog(b);
  if ($('#l-status')) $('#l-status').onclick = async () => {
    const to = b.status === 'cancelled' ? 'active' : 'cancelled';
    if (to === 'cancelled' && !(await confirmBox('إلغاء الحجز؟', Number(b.arboun) || ownGiven(b) ? 'الحجز ده فيه فلوس. هتلاقيه في «حساب الملاك» تحت «ملغي وفيه فلوس» لحد ما تقفله.' : 'هيفضل في الشيت بس مش هيتحسب في الجرد.', 'إلغاء الحجز'))) return;
    const { error } = await sb.from('bookings').update({ status: to }).eq('id', id);
    if (error) return fail(error);
    toast(to === 'cancelled' ? 'الحجز اتلغى' : 'الحجز رجع'); ledgerForm(id);
  };
  if ($('#l-del')) $('#l-del').onclick = async () => {
    if (!(await confirmBox('مسح الحجز نهائي؟', 'مش هتقدر ترجّعه تاني.'))) return;
    const { error } = await sb.from('bookings').delete().eq('id', id);
    if (error) return fail(error);
    toast('اتمسح'); location.hash = '#/ledger';
  };
}

// ---------- حساب الملاك: كل مالك في كارت، حقه ودفعتله كام والباقي ----------
// الدفعة بتتوزع على حجوزاته من الأقدم للأحدث
const payOwner = (name, list) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d own-pay'; let out = null; const pick = new Map();
  const L = list.filter(hasCm).sort((a, b) => a.check_in.localeCompare(b.check_in) || a.id - b.id); const code = (b) => (b.chalet_label || '').split(' · ')[0];
  const ask = [...new Map(L.filter(hkAsk).map((b) => [b.chalet_id, b])).values()];
  const left = (b) => Math.max(Number(b.rent_total) - Number(b.my_commission), 0) + (b.hk_mine == null && pick.get(b.chalet_id) === true ? 0 : ownHk(b)) - ownGiven(b); const lf = (b) => Math.max(left(b), 0);
  const now = () => L.filter((b) => !coming(b)).reduce((s, b) => s + lf(b), 0); const max = () => L.reduce((s, b) => s + lf(b), 0);
  d.innerHTML = `<form novalidate><div class="sh-dh"><b>سجّل دفعة</b></div><p>${esc(name)}</p>
    ${ask.map((b) => `<div class="op-hk"><span>الهاوس كيبنج في ${esc(code(b))} (${LM(b.housekeeping)}) لمين؟</span><div class="op-q"><button type="button" data-hk="1" data-c="${b.chalet_id}" aria-pressed="false">ليك</button><button type="button" data-hk="0" data-c="${b.chalet_id}" aria-pressed="false">للمالك</button></div></div>`).join('')}
    <label class="field">بعتله كام؟<input name="g" type="number" inputmode="numeric" min="0" step="1" value="${now() || ''}"></label>
    <label class="field">طريقة الدفع<select name="m">${PAYS.map((x) => `<option>${x}</option>`).join('')}</select></label>
    <div class="sh-r" data-sum></div><p class="cm-e" role="alert"></p>
    <div class="olink-act"><button class="btn btn-dark">احفظ</button><button class="btn" type="button" data-x>رجوع</button></div></form>`;
  document.body.append(d); const f = d.querySelector('form'); const er = d.querySelector('.cm-e'); let typed = false; let key = '', kv = '';
  const split = (g) => { const r = []; for (const b of L) { const x = Math.min(g, lf(b)); if (x > 0) { r.push([b, x]); g -= x; } } return r; };
  const calc = () => { er.textContent = ''; const g = Number(f.g.value) || 0; const r = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`; const sp = split(g);
    d.querySelector('[data-sum]').innerHTML = (L.length > 1 ? sp.map(([b, x]) => r(`${esc(code(b))} · ${dstr(b.check_in)}`, LM(x))).join('') : '') + r('فاضل له بعدها', LM(Math.max((now() || max()) - g, 0))); };
  f.g.oninput = () => { typed = true; calc(); }; calc();
  d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); const h = e.target.closest('[data-hk]'); if (!h) return;
    pick.set(h.dataset.c, h.dataset.hk === '1'); d.querySelectorAll(`[data-c="${h.dataset.c}"]`).forEach((x) => x.setAttribute('aria-pressed', x === h)); if (!typed) f.g.value = now() || ''; calc(); };
  f.onsubmit = async (e) => { e.preventDefault(); const g = Number(f.g.value) || 0;
    if (!(g > 0)) { er.textContent = 'اكتب المبلغ'; return f.g.focus(); } if (g > max()) { er.textContent = `أكبر من اللي فاضل له (${LM(max())})`; return f.g.focus(); }
    const bt = f.querySelector('.btn-dark'); bt.disabled = true; const bad = (t) => { bt.disabled = false; er.textContent = t; };
    for (const [c, v] of pick) { const { error } = await saveOwner(c, { hk_mine: v }); if (error) return bad('ما اتحفظش، جرّب تاني'); }
    // نفس الدفعة ليها رقم واحد: لو النت قطع وداس تاني ما تتسجلش مرتين. والدفعة كلها تتسجل أو ما تتسجلش
    const it = split(g).map(([b, x]) => ({ id: b.id, amount: x })); const sg = JSON.stringify([it, f.m.value]); if (sg !== kv) { kv = sg; key = crypto.randomUUID(); }
    const { error } = await sb.rpc('pay_owner', { p_items: it, p_method: f.m.value, p_batch: key });
    if (error) { console.error(error); return bad(error.message?.includes('over') ? 'المبلغ أكبر من الفاضل له. اقفل وافتح الصفحة تاني' : 'مش متأكدين إنها اتسجلت. دوس احفظ تاني، ومش هتتكرر'); }
    out = it; toast('الدفعة اتسجلت'); d.close(); };
  d.onclose = () => { d.remove(); res(out); }; d.showModal();
});
async function accountsView() {
  const main = shell('accounts', '<div class="skeleton" style="min-height:300px"></div>');
  let books, NET; const lim = addDays(todayISO(), -60);
  const load = async () => { const b0 = await loadBookings(); const ids = b0.filter((b) => b.source !== 'أرشيف' && (b.check_out >= lim || cxMoney(b))).map((b) => b.id); const { data, error } = ids.length ? await sb.from('payments').select('booking_id, amount').eq('side', 'client').is('voided_at', null).in('booking_id', ids) : { data: [] };
    books = b0; NET = new Map(error ? [] : ids.map((i) => [i, 0])); (data || []).forEach((p) => NET.set(p.booking_id, (NET.get(p.booking_id) || 0) + Number(p.amount))); };
  const [, { data: ol }] = await Promise.all([load(), sb.from('owner_links').select('chalet_id, owner_name, owner_phone, unit_no')]);
  const O = new Map((ol || []).map((x) => [x.chalet_id, x])); let all = []; const code = (b) => (b.chalet_label || '').split(' · ')[0];
  const nameOf = (b) => O.get(b.chalet_id)?.owner_name || b.owner || ''; const phoneOf = (b) => plainPhone(O.get(b.chalet_id)?.owner_phone || '');
  const S = (l, f) => l.reduce((s, b) => s + f(b), 0); const isDone = (b) => hasCm(b) && !ownLeft(b); let G = [];
  const draw = () => {
    all = books.filter((b) => b.status === 'active' && !b.owner_settled); const RV = all.map((b) => [b, issuesOf(b, NET.get(b.id))]).filter(([, i]) => i.length); const CX = books.filter(cxMoney);
    const m = new Map(); all.slice().sort((a, b) => a.check_in.localeCompare(b.check_in) || a.id - b.id).forEach((b) => { const k = phoneOf(b) || plain(nameOf(b)) || `c${b.chalet_id || b.chalet_label}`; if (!m.has(k)) m.set(k, []); m.get(k).push(b); });
    G = [...m.values()].map((l) => { const open = l.filter((b) => !isDone(b)); const now = open.filter((b) => !coming(b)); return { all: l, name: nameOf(l[0]) || `مالك ${code(l[0])}`, phone: phoneOf(l[0]), open, now, next: open.filter(coming), left: S(now, ownLeft) }; });
    const row = (b) => { const st = ownState(b); const c = !hasCm(b) ? ['d', 'حدد عمولتك'] : isDone(b) ? ['g', 'خلص'] : !coming(b) ? ['r', `فاضل ${LM(ownLeft(b))}`] : st ? [depMine(b) ? 's' : 'g', `${st[0]} ${LM(st[1])}`] : ['n', 'لسه جاي'];
      return `<button type="button" class="tk" data-b="${b.id}"><span class="tk-x"><b>${esc(code(b))}</b><small>${dstr(b.check_in)} لـ ${dstr(b.check_out)} · ${esc(b.tenant || 'عميل')}</small>${hasCm(b) ? `<small>حقه ${LM(ownDue(b))} · دفعتله ${LM(ownGiven(b))}</small>` : ''}</span><span class="ch ${c[0]}">${c[1]}</span></button>`; };
    const card = (g) => { const l = g.now.length ? g.now : g.next; const cell = (t, v) => `<span><small>${t}</small>${LM(v)}</span>`;
      return `<article class="t-c rp-c ac"><b>${esc(g.name)}</b><div>${cell('حقه', S(l.filter(hasCm), ownDue))}${cell('دفعتله', S(l.filter(hasCm), ownGiven))}${cell('فاضل له', S(l, ownLeft))}</div>
        <section class="sh-l">${[...g.now, ...g.next].map(row).join('')}</section>
        <footer>${g.open.some(hasCm) ? `<button class="btn btn-dark" type="button" data-pay="${G.indexOf(g)}">سجّل دفعة</button>` : ''}${g.left ? `<button class="btn btn-outline" type="button" data-msg="${G.indexOf(g)}">ابعتله حسابه</button>` : ''}</footer>${g.all.some(ownGiven) ? `<button class="linklike ac-lg" type="button" data-log="${G.indexOf(g)}">سجل دفعاته</button>` : ''}</article>`; };
    const A = G.filter((g) => g.now.length).sort((a, b) => b.left - a.left); const N = G.filter((g) => !g.now.length && g.next.length); const D = all.filter(isDone).sort((a, b) => b.check_in.localeCompare(a.check_in)); const un = all.filter((b) => !coming(b) && !hasCm(b)).length;
    main.querySelector('#ac-b').innerHTML = `<div class="kpis"><div class="kpi wide one"><div><span>عليك للملاك دلوقتي</span><b>${LM(S(all, oweOwner))}</b><small>عملاء وصلوا ولسه ما بعتش باقي حق المالك${un ? ` · ${num(un)} حجز من غير عمولة` : ''}</small></div></div></div>
      ${RV.length ? `<div class="sec-h"><h2>محتاج مراجعة</h2></div><div class="t-c ac-r">${RV.map(([b, i]) => `<div class="lg"><a href="#/ledger/${b.id}"><b>${esc(b.tenant || 'عميل')} · ${esc(code(b))}</b>${i.map((x) => `<small>${x[1]}</small>`).join('')}</a>${i.some((x) => x[2]) ? `<button class="linklike" type="button" data-ok="${b.id}">الرقم صح</button>` : ''}</div>`).join('')}</div>` : ''}
      ${CX.length ? `<div class="sec-h"><h2>ملغي وفيه فلوس</h2></div><div class="t-c sh-l">${CX.map((b) => `<button type="button" class="tk" data-cx="${b.id}"><span class="tk-x"><b>${esc(b.tenant || 'عميل')}</b><small>${esc(code(b))} · ${dstr(b.check_in)}</small><small>وصلك ${LM(NET.get(b.id) || 0)} · وصل للمالك ${LM(ownGiven(b))}</small></span><span class="ch r">اقفله</span></button>`).join('')}</div>` : ''}
      ${A.length ? `<div class="sec-h"><h2>فاضل لهم</h2></div><div class="rp-l">${A.map(card).join('')}</div>` : '<div class="empty">مفيش حاجة عليك للملاك دلوقتي.</div>'}
      ${N.length ? `<div class="sec-h"><h2>حجوزاتهم لسه جاية</h2></div><div class="rp-l">${N.map(card).join('')}</div>` : ''}
      ${D.length ? `<details class="ac-d"><summary>حسابات خلصت (${num(D.length)})</summary><div class="t-c sh-l">${D.map((b) => row(b).replace('<small>', `<small>${esc(nameOf(b))} · `)).join('')}</div></details>` : ''}`;
  };
  main.innerHTML = '<div id="ac-b"></div>'; draw();
  main.querySelector('#ac-b').onclick = async (e) => {
    const p = e.target.closest('[data-pay]'); if (p) { const g = G[p.dataset.pay]; const it = await payOwner(g.name, g.open); if (it) { await load(); draw(); const by = new Map(books.map((b) => [b.id, b])); paidMsg(it.map((x) => [by.get(x.id), x.amount]).filter(([b]) => b), g.now.map((b) => by.get(b.id)).filter(Boolean)); } return; }
    const lg = e.target.closest('[data-log]'); if (lg) { const g = G[lg.dataset.log]; const ids = g.all.map((b) => b.id); if (await logBox(`دفعات ${esc(g.name)}`, async () => { const { data, error } = await sb.from('payments').select('*').eq('side', 'owner').in('booking_id', ids).order('paid_at', { ascending: false }).order('id', { ascending: false }); return error ? { error } : { pays: data, html: payRows(data, (p) => { const b = g.all.find((x) => x.id === p.booking_id); return b ? `${code(b)} (${dstr(b.check_in)})` : ''; }) }; })) { await load(); draw(); } return; }
    const cx = e.target.closest('[data-cx]'); if (cx) { const b = books.find((x) => x.id === Number(cx.dataset.cx)); if (await askCx(b, NET.get(b.id) || 0)) { await load(); draw(); } return; }
    const ok = e.target.closest('[data-ok]'); if (ok) { const b = all.find((x) => x.id === Number(ok.dataset.ok)); const i = issuesOf(b, NET.get(b.id)).filter((x) => x[2]); if (!(await confirmBox('راجعت الرقم وهو صح؟', i.map((x) => x[1]).join('\n'), 'أيوه، صح'))) return; const v = [b.review_ok, ...i.map((x) => x[0])].filter(Boolean).join('|'); const { error } = await sb.from('bookings').update({ review_ok: v }).eq('id', b.id); if (error) return fail(error); b.review_ok = v; draw(); return; }
    const w = e.target.closest('[data-msg]'); if (w) { const g = G[w.dataset.msg]; const l = g.now.filter((b) => ownLeft(b)); ownerMsgBox(accountText(l.map((b) => ({ code: code(b), unit: O.get(b.chalet_id)?.unit_no, check_in: b.check_in, check_out: b.check_out, R: Number(b.rent_total) || 0, wk: b.weekday_nights, wkP: b.weekday_price, we: b.weekend_nights, weP: b.weekend_price, rent: Math.max(Number(b.rent_total) - Number(b.my_commission), 0), hk: ownHk(b), given: ownGiven(b), left: ownLeft(b) }))), g.phone, 'حساب المالك'); return; }
    const r = e.target.closest('[data-b]'); if (!r) return; const b = all.find((x) => x.id === Number(r.dataset.b)); const was = ownGiven(b); const nb = hasCm(b) ? await askGiven(b) : await askCm(b); if (nb) { await load(); draw(); paidMsg([[nb, ownGiven(nb) - was]]); }
  };
}

// ---------- سجل الفلوس: كل مبلغ دخل أو خرج، وكل رقم اتغير ----------
const PK = { deposit: 'عربون من العميل', rest: 'باقي الإيجار من العميل', arrive: 'الباقي من العميل', security: 'تأمين من العميل', security_back: 'التأمين رجع للعميل', refund: 'رجع للعميل', pay: 'دفعة للمالك', fix: 'تصحيح دفعة المالك', back: 'رجع من المالك' };
const CK = { chalet_label: 'الشاليه', check_in: 'الوصول', check_out: 'الخروج', rent_total: 'الإيجار', housekeeping: 'الهاوس كيبنج', hk_mine: 'الهاوس لمين', security: 'التأمين', security_returned: 'التأمين رجع', security_kept: 'اتخصم من التأمين', arboun: 'العربون', paid_full: 'دفع الباقي', arrive_left: 'الباقي على العميل', delivered_at: 'التسليم', my_commission: 'عمولتك', broker_commission: 'عمولة البروكر', owner_given: 'اللي وصل للمالك', status: 'الحجز' };
const cv = (k, v) => (k === 'hk_mine' ? (v == null ? 'مش محدد' : v ? 'ليك' : 'للمالك') : k === 'status' ? (v === 'cancelled' ? 'ملغي' : 'شغال') : k === 'delivered_at' ? (v ? 'اتسلم' : 'لسه') : typeof v === 'boolean' ? (v ? 'أيوه' : 'لأ') : k === 'check_in' || k === 'check_out' ? dstr(v) : v == null || v === '' ? 'فاضي' : k === 'chalet_label' ? esc(v.split(' · ')[0]) : LM(v));
const logAt = (x) => `${dstr(cairoISO(x))}، ${new Date(x).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Cairo' })}`;
const payRows = (l, code) => l.map((p) => `<div class="lg${p.voided_at ? ' v' : ''}"><span><b>${PK[p.kind] || ''}${Number(p.amount) < 0 && p.kind === 'deposit' ? ' (تصحيح)' : ''}</b><small>${code ? `${esc(code(p))} · ` : ''}${p.note === 'old' ? 'متسجلة قبل السجل' : logAt(p.paid_at)}${p.method ? ` · ${esc(p.method)}` : ''}${p.voided_at ? ' · اتلغت' : ''}</small></span><span><b>${LM(p.amount)}</b>${p.kind === 'pay' && !p.voided_at ? `<button class="linklike" type="button" data-void="${p.id}">إلغاء</button>` : ''}</span></div>`).join('');
const logBox = (title, load) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d own-pay'; let ch = false; let P = [];
  d.innerHTML = `<div class="sh-dh"><b>${title}</b></div><div data-l><p>بيفتح...</p></div><div class="olink-act"><button class="btn" type="button" data-x>إغلاق</button></div>`;
  const draw = async () => { const r = await load(); if (r.error) { d.querySelector('[data-l]').innerHTML = '<p>السجل ما اتفتحش، جرّب تاني</p>'; return; } P = r.pays; d.querySelector('[data-l]').innerHTML = r.html || '<p>لسه مفيش فلوس متسجلة.</p>'; };
  d.onclick = async (e) => { if (e.target === d || e.target.closest('[data-x]')) return d.close(); const v = e.target.closest('[data-void]'); if (!v) return; const p = P.find((x) => x.id === Number(v.dataset.void));
    if (!(await confirmBox('تلغي الدفعة دي؟', `${LM(p.amount)} هترجع على حساب المالك. الدفعة هتفضل باينة في السجل إنها اتلغت.`, 'الغي الدفعة'))) return;
    v.disabled = true; const { error } = await sb.rpc('void_payment', { p_id: p.id }); if (error) { v.disabled = false; return fail(error, error.message?.includes('over') ? 'اتعمل تصحيح بعدها. عدّل الرقم من الحجز نفسه' : undefined); } ch = true; toast('الدفعة اتلغت'); draw(); };
  d.onclose = () => { d.remove(); res(ch); }; document.body.append(d); d.showModal(); draw();
});
const bookingLog = async (b) => { const ch = await logBox(`${esc(b.tenant || 'عميل')} · ${esc((b.chalet_label || '').split(' · ')[0])}`, async () => {
  const [p, c] = await Promise.all([sb.from('payments').select('*').eq('booking_id', b.id).order('paid_at', { ascending: false }).order('id', { ascending: false }), sb.from('booking_changes').select('*').eq('booking_id', b.id).order('id', { ascending: false }).limit(60)]);
  if (p.error || c.error) return { error: true };
  const cs = (c.data || []).map((x) => { const l = Object.entries(x.changed).filter(([k]) => CK[k]); return l.length ? `<div class="lg"><span><b>${l.map(([k, [o, n]]) => `${CK[k]}: ${cv(k, o)} بقى ${cv(k, n)}`).join('<br>')}</b><small>${logAt(x.at)}</small></span></div>` : ''; }).join('');
  return { pays: p.data, html: `${p.data.length ? `<h3 class="lg-h">الفلوس</h3>${payRows(p.data)}` : ''}${cs ? `<h3 class="lg-h">الأرقام اللي اتغيرت</h3>${cs}` : ''}` }; });
  if (ch) ledgerForm(b.id); };
// حجز ملغي وفيه فلوس: رجع كام للعميل، ورجع كام من المالك، وبعدها يتقفل
const askCx = (b, got) => new Promise((res) => {
  const d = document.createElement('dialog'); d.className = 'olink-dlg sh-d cm-d own-pay'; let out = null; const g = ownGiven(b); const r = (l, v) => `<div><span>${l}</span><b>${v}</b></div>`;
  d.innerHTML = `<form novalidate><div class="sh-dh"><b>اقفل فلوس الملغي</b></div><p>${esc(b.tenant || 'عميل')} · ${esc((b.chalet_label || '').split(' · ')[0])} · ${dstr(b.check_in)}</p>
    <div class="sh-r">${r('وصلك من العميل', LM(got))}${r('وصل للمالك', LM(g))}</div>
    ${got > 0 ? '<label class="field">رجّعت كام للعميل؟<input name="r" type="number" inputmode="numeric" min="0" step="1" placeholder="لو مفيش اكتب 0"></label>' : ''}${g ? '<label class="field">المالك رجّعلك كام؟<input name="k" type="number" inputmode="numeric" min="0" step="1" placeholder="لو مفيش اكتب 0"></label>' : ''}
    <div class="sh-r" data-sum></div><p class="cm-e" role="alert"></p><div class="olink-act"><button class="btn btn-dark">اقفل الحساب</button><button class="btn" type="button" data-x>رجوع</button></div></form>`;
  document.body.append(d); const f = d.querySelector('form'); const er = d.querySelector('.cm-e'); const V = (n) => (f[n] ? (f[n].value === '' ? NaN : Number(f[n].value)) : 0);
  f.oninput = () => { er.textContent = ''; d.querySelector('[data-sum]').innerHTML = r('يفضل معاك', LM(got - (V('r') || 0) - g + (V('k') || 0))); }; f.oninput();
  d.onclick = (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); };
  f.onsubmit = async (e) => { e.preventDefault(); const a = V('r'), k = V('k'); if (!(a >= 0)) { er.textContent = 'اكتب رجّعت كام للعميل'; return f.r.focus(); } if (!(k >= 0)) { er.textContent = 'اكتب المالك رجّعلك كام'; return f.k.focus(); }
    if (a > got) { er.textContent = `أكبر من اللي وصلك (${LM(got)})`; return f.r.focus(); } if (k > g) { er.textContent = `أكبر من اللي وصله (${LM(g)})`; return f.k.focus(); }
    const bt = f.querySelector('.btn-dark'); bt.disabled = true; const { error } = await sb.rpc('close_cancelled', { p_id: b.id, p_refund: a, p_back: k }); if (error) { console.error(error); bt.disabled = false; er.textContent = 'ما اتقفلش، جرّب تاني'; return; } out = true; toast('الحساب اتقفل'); d.close(); };
  d.onclose = () => { d.remove(); res(out); }; d.showModal();
});
// محتاج مراجعة: [المفتاح، الكلام، ينفع يتقفل بـ«الرقم صح»]. net: صافي اللي وصل من العميل في السجل
const issuesOf = (b, net) => { const t = todayISO(); const I = []; const g = ownGiven(b), a = Number(b.arboun), rent = Number(b.rent_total); const full = Math.max(rent + Number(b.housekeeping), a); if (b.status !== 'active' || b.source === 'أرشيف') return I;
  if (!hasCm(b)) { if (!coming(b)) I.push(['cm', 'عمولتك لسه ما اتحددتش']); } else {
    if (g > ownDue(b)) I.push([`over:${g}:${ownDue(b)}`, `المالك وصله ${LM(g)} وحقه ${LM(ownDue(b))} بس`, 1]);
    if (Number(b.my_commission) >= rent && rent) I.push([`big:${b.my_commission}`, `عمولتك ${LM(b.my_commission)} والإيجار ${LM(rent)}`, 1]);
    if (b.check_out < t && ownLeft(b)) I.push(['ow', `العميل خرج ولسه فاضل للمالك ${LM(ownLeft(b))}`]); }
  if (coming(b) && g > a) I.push([`dep:${g}`, `المالك وصله ${LM(g)} والعربون اللي وصلك ${LM(a)} بس`, 1]);
  if (dlvOn(b) && !b.delivered_at && b.check_in < t) I.push(['nod', `وصوله كان ${dstr(b.check_in)} والتسليم لسه ما اتسجلش`]);
  if (b.check_out <= t && leftOf(b)) I.push(['cl', `العميل خارج وباقي عليه ${LM(leftOf(b))}`]);
  if (hkAsk(b) && !coming(b)) I.push(['hk', `الهاوس كيبنج (${LM(b.housekeeping)}) لسه ما اتحددش لمين`]);
  const exp = b.delivered_at ? full + (b.security_returned ? secKept(b) : Number(b.security)) - leftOf(b) : b.paid_full ? full : a;
  if (net !== undefined && Math.abs(net - exp) >= 1) I.push([`log:${net}:${exp}`, `العميل دفع ${LM(net)} والحساب بيقول ${LM(exp)}`, 1]);
  const ok = String(b.review_ok || '').split('|'); return I.filter((x) => !x[2] || !ok.includes(x[0])); };

// ---------- الجرد ----------
async function reportView() {
  const main = shell('report', '<div class="skeleton" style="min-height:300px"></div>');
  const all = (await loadBookings()).filter((b) => b.status === 'active');
  const t = todayISO(), y = Number(t.slice(0, 4)), m = Number(t.slice(5, 7));
  const iso = (yy, mm, dd) => `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const lastDay = (yy, mm) => new Date(yy, mm, 0).getDate();
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1];
  const P = {
    month: ['الشهر ده', iso(y, m, 1), iso(y, m, lastDay(y, m))],
    prev: ['الشهر اللي فات', iso(pm[0], pm[1], 1), iso(pm[0], pm[1], lastDay(pm[0], pm[1]))],
    season: [`صيف ${yr(y)}`, iso(y, 6, 1), iso(y, 10, 31)],
    ...(y > 2026 ? { lastseason: [`صيف ${yr(y - 1)}`, iso(y - 1, 6, 1), iso(y - 1, 10, 31)] } : {}), // محارب بدأ في ٢٠٢٦
    year: [`سنة ${yr(y)}`, iso(y, 1, 1), iso(y, 12, 31)],
    all: ['كل الحجوزات', '2000-01-01', '2100-12-31'],
  };
  let key = 'month', from = P.month[1], to = P.month[2];
  // نفس الشاليه ممكن يكون متسجل «Pilot studio» أو «Pilot studio · لا هاسياندا»
  const nm = chLbl; const chKey = sumKey;
  const fullD = (s) => `${dstr(s)} ${yr(Number(s.slice(0, 4)))}`; const perName = () => (key === 'month' || key === 'prev' ? `${MONTHS_AR[Number(from.slice(5, 7)) - 1]} ${yr(Number(from.slice(0, 4)))}` : key === 'all' ? 'كل الحجوزات' : key === 'custom' ? `من ${fullD(from)} لـ ${fullD(to)}` : P[key][0]);
  const sendSum = async (k) => { const list = all.filter((b) => b.check_in >= from && b.check_in <= to && chKey(b) === k); if (list.length) await openSum(k, list, perName()); };
  const draw = () => {
    const L = all.filter((b) => b.check_in >= from && b.check_in <= to);
    const S = (f) => L.reduce((s, b) => s + f(b), 0);
    const nightsTot = S((b) => b.nights);
    const days = key === 'all' ? 0 : Math.round((new Date(to) - new Date(from)) / 86400000) + 1;
    const by = (k) => { const g = {}; L.forEach((b) => { const kk = k(b) || 'غير محدد'; (g[kk] ||= []).push(b); }); return Object.entries(g).sort((a, b) => b[1].reduce((s, x) => s + netOf(x), 0) - a[1].reduce((s, x) => s + netOf(x), 0)); };
    const months = {}; L.forEach((b) => { const k = b.check_in.slice(0, 7); months[k] = (months[k] || 0) + netOf(b); });
    const mk = Object.keys(months).sort();
    const maxM = Math.max(1, ...Object.values(months));
    const srcs = by((b) => b.source);
    const A = (f) => all.reduce((s, b) => s + f(b), 0); // الفلوس دلوقتي: كل الحجوزات، مش الفترة المختارة بس
    const PM = all.filter((b) => depMine(b) || depOwner(b) || oweOwner(b)).sort((a, b) => a.check_in.localeCompare(b.check_in)); const unA = all.filter((b) => !coming(b) && !b.owner_settled && !hasCm(b)).length;
    const now = `<div class="sec-h"><h2>فلوس أصحاب الشاليهات دلوقتي</h2></div><div class="kpis">
        <div class="kpi"><span>عربون معاك</span><b>${LM(A(depMine))}</b><small>حجوزات لسه جاية</small></div>
        <div class="kpi"><span>عربون عند الملاك</span><b>${LM(A(depOwner))}</b><small>بعته ليهم</small></div>
        <div class="kpi wide one"><div><span>عليك للملاك</span><b>${LM(A(oweOwner))}</b><small>عملاء وصلوا ولسه ما بعتش باقي حق المالك${unA ? ` · ${num(unA)} حجز من غير عمولة` : ''}</small></div></div></div>
      ${PM.length ? `<div class="t-c sh-l">${PM.map((b) => { const st = ownState(b); return `<button type="button" class="tk" data-given="${b.id}"><span class="tk-x"><b>${esc(b.tenant)}</b><small>${esc(nm([b]))}${b.owner ? ` · ${esc(b.owner)}` : ''} · ${dstr(b.check_in)}</small></span><span class="ch ${depMine(b) ? 's' : depOwner(b) ? 'g' : 'r'}">${st[0]} ${LM(st[1])}</span></button>`; }).join('')}</div>` : ''}`;
    const card = (name, cells, sum = '') => `<article class="t-c rp-c"><b>${esc(name)}</b><div class="${cells.length === 4 ? 'c4' : ''}">${cells.map(([l, v]) => `<span><small>${l}</small>${v}</span>`).join('')}</div>${sum ? `<button class="btn btn-outline" type="button" data-sum="${esc(sum)}">ملخص لصاحب الشاليه</button>` : ''}</article>`; const cmTxt = (g, v) => (noCm(g) ? 'ناقصة' : nf0(v));
    main.querySelector('#r-body').innerHTML = `
      <div class="kpis">
        <div class="kpi gold"><span>كسبت</span><b>${L.length && noCm(L) === L.length ? '—' : LM(S(netOf))}</b><small>${cmNote(L, 'عمولتك بعد البروكر')}</small></div>
        <div class="kpi"><span>أجّرت</span><b>${num(L.length)} حجز</b><small>${num(nightsTot)} ليلة · ${num(new Set(L.map((b) => b.chalet_id || b.chalet_label)).size)} شاليه</small></div>
        <div class="kpi"><span>إجمالي الإيجارات</span><b>${LM(S((b) => Number(b.rent_total)))}</b><small>هاوس ليك: ${LM(S((b) => Number(b.housekeeping) - ownHk(b)))} · للملاك: ${LM(S(ownHk))}</small></div>
        <div class="kpi"><span>استلمت</span><b>${LM(S((b) => Number(b.rent_total) - remainingOf(b)))}</b><small>باقي عند العملا: ${LM(S(remainingOf))}</small></div>
        <div class="kpi wide"><div><span>تأمينات معاك دلوقتي</span><b>${LM(S(secHeld))}</b><small>بترجع للعميل عند الخروج، ومش من مكسبك</small></div><div><span>هتستلمه عند الوصول</span><b>${LM(S(secNext))}</b><small>مع باقي الفلوس</small></div></div>
      </div>
      ${now}
      ${L.length ? `
      <div class="sec-h"><h2>كل شاليه</h2></div>
      <div class="rp-l">${by(chKey).map(([k, g]) => { const n = g.reduce((s, b) => s + Number(b.nights), 0); return card(nm(g), [['حجوزات', num(g.length)], ['ليالي', num(n)], ...(days ? [['الإشغال', `${num(Math.min(100, Math.round(n / days * 100)))}٪`]] : []), ['الإيجار', nf0(g.reduce((s, b) => s + Number(b.rent_total), 0))], ['عمولتك', cmTxt(g, g.reduce((s, b) => s + netOf(b), 0))]], k); }).join('')}</div>
      ${mk.length > 1 ? `<div class="sec-h"><h2>كل شهر</h2></div><div class="box"><div class="bar-chart">${mk.map((k) => `<div class="br"><span>${MONTHS_AR[Number(k.slice(5)) - 1]} ${yr(k.slice(0, 4))}</span><span class="bt"><i style="width:${Math.round(months[k] / maxM * 100)}%"></i></span><span class="bv">${LM(months[k])}</span></div>`).join('')}</div></div>` : ''}
      <div class="sec-h"><h2>كل مالك</h2></div>
      <div class="rp-l">${by((b) => b.owner).map(([k, g]) => { const r = g.reduce((s, b) => s + Number(b.rent_total), 0), c = g.reduce((s, b) => s + Number(b.my_commission), 0); return card(k, [['حجوزات', num(g.length)], ['الإيجار', nf0(r)], ['عمولتك', cmTxt(g, c)], ['للمالك', cmTxt(g, r - c)]]); }).join('')}</div>
      <div class="sec-h"><h2>الحجوزات جت منين</h2></div>
      <div class="box"><div class="bar-chart">${srcs.map(([k, g]) => `<div class="br"><span>${esc(k)}</span><span class="bt"><i style="width:${Math.round(g.length / L.length * 100)}%"></i></span><span class="bv">${num(g.length)} حجز</span></div>`).join('')}</div></div>` : '<div class="empty" style="margin-top:8px">مفيش حجوزات في الفترة دي.</div>'}`;
  };
  main.innerHTML = `
    <div class="rp-p" role="group" aria-label="الفترة">${Object.entries(P).map(([k, [t]]) => `<button type="button" data-p="${k}" aria-pressed="${k === key}">${t}</button>`).join('')}</div>
    <div class="rp-d"><label>من<input type="date" id="r-from" value="${from}"></label><label>لحد<input type="date" id="r-to" value="${to}"></label></div>
    <button class="btn btn-outline rp-x" type="button" id="r-xls">${icon('grid')} تنزيل إكسل للفترة دي</button>
    <div id="r-body"></div>`;
  main.addEventListener('click', (e) => {
    const sm = e.target.closest('[data-sum]'); if (sm) return void sendSum(sm.dataset.sum);
    const gv = e.target.closest('[data-given]'); if (gv) { const bk = all.find((x) => x.id === Number(gv.dataset.given)); const was = ownGiven(bk); return void askGiven(bk).then((nb) => { if (nb) { Object.assign(bk, nb); draw(); paidMsg([[bk, ownGiven(bk) - was]]); } }); }
    const b = e.target.closest('[data-p]');
    if (!b) return;
    key = b.dataset.p; [, from, to] = P[key];
    $('#r-from').value = key === 'all' ? '' : from; $('#r-to').value = key === 'all' ? '' : to;
    $$('[data-p]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw();
  });
  const custom = () => { key = 'custom'; from = $('#r-from').value || '2000-01-01'; to = $('#r-to').value || '2100-12-31'; $$('[data-p]').forEach((x) => x.setAttribute('aria-pressed', 'false')); draw(); };
  $('#r-from').onchange = custom; $('#r-to').onchange = custom;
  $('#r-xls').onclick = () => exportXlsx(all.filter((b) => b.check_in >= from && b.check_in <= to), `حجوزات من ${from} لـ ${to}`);
  draw();
}

let lastHash = location.hash; let skipGuard = false;
async function route() {
  if (skipGuard) { skipGuard = false; return; }
  if (UPLOADING > 0 && !confirm('في صور لسه بترفع، ولو خرجت هتضيع. تخرج برضه؟')) { skipGuard = true; location.hash = lastHash; return; }
  UPLOADING = 0; lastHash = location.hash;
  if (!session) return loginView();
  if (!isAdmin) {
    if (await needCode()) return codeView();
    app.innerHTML = `<div class="login"><div class="box" style="max-width:420px"><h2>الحساب ده مش أدمن</h2><p class="muted">${esc(session.user.email)} مالوش صلاحية على لوحة التحكم.</p><button class="btn btn-dark" id="out">تسجيل الخروج</button></div></div>`;
    $('#out').onclick = () => sb.auth.signOut();
    return;
  }
  const h = location.hash || '#/today';
  let m;
  if ((m = h.match(/^#\/chalets\/(new|[0-9a-f-]{36})$/))) return chaletForm(m[1] === 'new' ? null : m[1]);
  if ((m = h.match(/^#\/villages\/(new|[0-9a-f-]{36})$/))) return villageForm(m[1] === 'new' ? null : m[1]);
  if (h === '#/villages') return villagesList();
  if (h === '#/site') return siteView();
  if (h === '#/messages') return messagesView();
  if (h === '#/settings') return settingsView();
  if (h === '#/reviews') return reviewsView();
  if (h === '#/guide') return guideList();
  if ((m = h.match(/^#\/guide\/(new|[0-9a-f-]{36})$/))) return guideForm(m[1] === 'new' ? null : m[1]);
  if (h === '#/bot') return botView();
  if (h === '#/appearance') return appearanceView();
  if (h === '#/requests') return requestsView();
  if (h === '#/requests/inq') return requestsView('inq');
  if ((m = h.match(/^#\/requests\/inq\/(\d{4,6})$/))) return requestsView('inq', m[1]);
  markOwn();
  if (h === '#/today') return todayView();
  if (h === '#/ledger') return ledgerView();
  if ((m = h.match(/^#\/ledger\/(new|\d+)$/))) return ledgerForm(m[1] === 'new' ? null : Number(m[1]));
  if (h === '#/report') return reportView();
  if (h === '#/accounts') return accountsView();
  if (h === '#/stats') return statsView();
  if (h.startsWith('#/calendar')) return calendarView();
  if (h === '#/owners') return ownersView();
  if (h === '#/sheet') { location.hash = '#/ledger'; return; }
  if (h === '#/seasons') return seasonsView();
  if (h === '#/post') return postList();
  if (h === '#/post/groups') return postGroups();
  if (h === '#/post/week') return postWeek();
  if ((m = h.match(/^#\/post\/([0-9a-f-]{36})$/))) return postForm(m[1]);
  return chaletsList();
}

async function setSession(s) {
  session = s;
  isAdmin = false;
  if (!s) { SNAP.clear(); shownKey = ''; app.replaceChildren(); try { localStorage.removeItem('aqar-adm'); } catch { /* */ } return route(); }
  // الجهاز ده دخل قبل كده كأدمن: نفتح على طول ونتأكد في الخلفية (البيانات نفسها محمية في قاعدة البيانات)
  let known = false; try { known = localStorage.getItem('aqar-adm') === s.user.id; } catch { /* */ }
  const check = sb.rpc('is_admin').then(({ data, error }) => { if (error) return known; try { if (data) localStorage.setItem('aqar-adm', s.user.id); else localStorage.removeItem('aqar-adm'); } catch { /* */ } return !!data; }, () => known);
  if (known) { isAdmin = true; route(); check.then((ok) => { if (!ok && session === s) { isAdmin = false; route(); } }); return; }
  isAdmin = await check;
  route();
}
window.addEventListener('hashchange', route);
const { data: { session: initial } } = await sb.auth.getSession();
await setSession(initial);
sb.auth.onAuthStateChange((event, s) => {
  if (event === 'SIGNED_IN' && session?.access_token === s?.access_token) return;
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setSession(s);
  else session = s;
});

// النسخة الجديدة من اللوحة تتفتح لوحدها: لما يرجع للتطبيق أو يغيّر الصفحة، ومن غير ما نقاطع كتابة أو نافذة
const MYV = new URL(import.meta.url).searchParams.get('v'); let vAt = 0;
async function fresh() {
  if (Date.now() - vAt < 60000) return; vAt = Date.now();
  try { const h = await (await fetch('admin.html', { cache: 'no-store' })).text(); const v = h.match(/admin\.js\?v=(\d+)/)?.[1];
    if (v && MYV && Number(v) > Number(MYV) && !UPLOADING && !document.querySelector('dialog[open], .sh.full, #main form') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) location.reload(); } catch { /* */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) fresh(); }); window.addEventListener('hashchange', () => setTimeout(fresh, 300));
