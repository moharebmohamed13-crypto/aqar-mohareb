// صور البطايق: العميل بيرفع (?k=)، محارب بيراجع (?o=)، وصاحب الشاليه بيشوف (?v=). الصور نفسها في مكان مقفول
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=19';

const qs = new URLSearchParams(location.search); const kind = ['k', 'o', 'v'].find((x) => qs.get(x)); const key = kind ? qs.get(kind) : '';
const m = document.getElementById('m'); let EN = false; const t = (a, e) => (EN ? e : a);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n) => Number(n).toLocaleString(EN ? 'en-US' : 'ar-EG');
const day = (s) => new Date(`${s}T12:00:00`).toLocaleDateString(EN ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'long' });
const api = async (act, body = '{}', extra = {}) => {
  const r = await fetch(`${SUPABASE_URL}/functions/v1/ids`, { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': body instanceof Blob ? 'application/octet-stream' : 'application/json', 'x-act': act, 'x-kind': kind, 'x-key': key, ...extra }, body });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'server'); return d;
};
// بتتصغّر على الموبايل قبل الرفع، وده كمان بيشيل مكان التصوير من الصورة
const shrink = async (f) => {
  const u = URL.createObjectURL(f);
  try {
    const i = new Image(); i.src = u; await i.decode(); const s = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => { c.toBlob((b) => (b ? ok(b) : no(new Error('type'))), 'image/jpeg', 0.86); });
  } catch { throw new Error('type'); } finally { URL.revokeObjectURL(u); }
};
const why = (e) => ({ type: t('الملف ده مش صورة. اختار صورة من الموبايل.', 'This file is not a photo. Please choose a photo.'), full: t('وصلت لأقصى عدد (١٢ صورة).', 'You reached the limit of 12 photos.'), closed: t('اللينك ده اتقفل. كلمني على واتساب.', 'This link is closed. Please message me on WhatsApp.') }[e.message] || t('الصورة ما اترفعتش، جرّب تاني.', 'The photo was not uploaded, please try again.'));
const WA = 'https://wa.me/201271064555';
const say = (h, p, btn = '') => { m.innerHTML = `<h1>${h}</h1>${p ? `<p>${p}</p>` : ''}${btn}`; };

// رجوع: من لينك محارب للحجز نفسه، ومن لينك المالك للحجز لو ده موبايل محارب، وإلا للصفحة اللي قبلها لو فيه
const back = () => { let o = kind === 'o' ? key : ''; let adm = false; if (kind === 'v') try { o = (JSON.parse(localStorage.getItem('aqar-ids-back')) || {})[key] || ''; adm = !!localStorage.getItem('aqar-adm'); } catch { /* */ }
  return /^[0-9a-f]{32}$/.test(o) ? `<a class="btn s" href="b?o=${o}">رجوع للحجز</a>` : adm ? '<a class="btn s" href="admin.html#/today">رجوع للوحة التحكم</a>' : history.length > 1 ? '<button class="btn s" type="button" data-back>رجوع</button>' : ''; };
let D = null; let list = []; let busy = 0; let err = '';
const head = () => `<h1>${t('صور البطايق', 'ID photos')}</h1><p class="sub">${t('الشاليه', 'Chalet')} ${esc(D.code)}<br>${t(`من ${day(D.check_in)} لـ ${day(D.check_out)}`, `${day(D.check_in)} to ${day(D.check_out)}`)}</p>`;
function draw() {
  const add = `<input id="f" type="file" accept="image/*" multiple hidden>`;
  const fig = (x) => `<figure><img src="${esc(x.url)}" alt="${t('صورة بطاقة', 'ID photo')}">${x.wait ? `<figcaption>${t('بتترفع', 'Uploading')}</figcaption>` : kind === 'v' ? '' : `<button type="button" data-del="${esc(x.id)}">${t('مسح', 'Remove')}</button>`}</figure>`;
  const grid = list.length ? `<div class="g">${list.map(fig).join('')}</div>` : '';
  const er = err ? `<p class="err" role="alert">${err}</p>` : '';
  if (kind === 'k') {
    const old = D.count ? `<p>${t(`وصلنا قبل كده: ${num(D.count)} ${D.count > 2 && D.count < 11 ? 'صور' : 'صورة'}. تقدر تضيف غيرها.`, `Received before: ${num(D.count)}. You can add more.`)}</p>` : '';
    m.innerHTML = `${head()}<p>${t('ارفع صورة وش وضهر لكل بطاقة، وتكون واضحة.', 'Upload clear photos of the front and back of each ID, or the passport page.')}</p><p class="note">${t('الصور لتصريح الدخول بس، وبتتمسح بعد الإقامة.', 'The photos are only for the entry permit, and are deleted after your stay.')}</p>${old}${grid}${er}${add}
      <button class="btn ${list.length ? 's' : ''}" type="button" data-add>${list.length ? t('ضيف صور تاني', 'Add more photos') : t('ضيف صور البطايق', 'Add ID photos')}</button>
      ${list.length ? `<button class="btn" type="button" data-done ${busy ? 'disabled' : ''}>${busy ? t('ثواني، الصور بتترفع', 'Uploading, one moment') : t('تم', 'Done')}</button>` : ''}`;
  } else {
    m.className = 'v';
    m.innerHTML = `${back()}${head()}${list.length ? '' : '<p>لسه مفيش صور وصلت.</p>'}${er}
      ${list.length ? (ready ? `<div class="act"><div><button class="btn" type="button" data-wa>ابعتهم على واتساب</button><p>${canShare() ? 'اختار واتساب، وبعدها جروب القرية' : 'احفظ الصور الأول، وبعدها ابعتها من واتساب'}</p></div><div><button class="btn s" type="button" data-save>احفظهم على الموبايل</button><p>${IOS && canShare() ? 'اختار «حفظ الصور»' : 'هتلاقيهم في الصور أو التنزيلات'}</p></div></div>`
        : '<div class="act"><div><button class="btn" type="button" disabled>ابعتهم على واتساب</button><p>ثواني، الصور بتجهز</p></div><div><button class="btn s" type="button" disabled>احفظهم على الموبايل</button><p>&nbsp;</p></div></div>') : ''}${grid}
      ${kind === 'o' ? `${add}<button class="btn s" type="button" data-add>ضيف صور من عندك</button>` : ''}<p class="sub">الصور بتتمسح لوحدها بعد المغادرة بيومين.</p>`;
  }
}
async function up(files) {
  err = '';
  const jobs = [...files].slice(0, 12).map((f) => { const x = { id: '', url: URL.createObjectURL(f), wait: true, f }; list.push(x); return x; });
  busy += jobs.length; draw();
  for (const x of jobs) {
    try { x.id = (await api('up', await shrink(x.f))).id; x.wait = false; } catch (e) { list = list.filter((y) => y !== x); err = why(e); }
    x.f = null; busy -= 1; draw();
  }
  if (kind !== 'k' && list.length) prep();
}
m.addEventListener('change', (e) => { if (e.target.id === 'f' && e.target.files.length) up(e.target.files); });
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
let files = null; let ready = false; const canShare = () => !!files && !!navigator.canShare?.({ files });
// متجهزة قبل الدوسة، لأن الآيفون بيرفض المشاركة لو استنت تحميل
const prep = async () => { ready = false; try { files = await Promise.all(list.map(async (x, i) => { const b = await (await fetch(x.url)).blob(); return new File([b], `id-${i + 1}.${(b.type.split('/')[1] || 'jpeg').replace('jpeg', 'jpg')}`, { type: b.type || 'image/jpeg' }); })); } catch { files = null; err = 'الصور ما جهزتش. دوس مطوّل على أي صورة واحفظها، أو حدّث الصفحة.'; } ready = !!files; if (!busy) draw(); };
const dl = () => files.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); }, i * 400));
const share = async () => { try { await navigator.share({ files }); } catch { /* قفل النافذة */ } };
m.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if ('back' in b.dataset) return void history.back();
  if ('add' in b.dataset) document.getElementById('f').click();
  if ('del' in b.dataset) { if (!confirm(t('تمسح الصورة دي؟', 'Remove this photo?'))) return; b.disabled = true; err = ''; try { await api('del', '{}', { 'x-doc': b.dataset.del }); list = list.filter((x) => x.id !== b.dataset.del); files = null; if (kind !== 'k') prep(); } catch (er) { err = er.message === 'closed' ? why(er) : t('الصورة ما اتمسحتش، جرّب تاني.', 'The photo was not removed, please try again.'); } draw(); }
  if ('done' in b.dataset) { b.disabled = true; await api('done').catch(() => {}); say(t('الصور وصلت، شكرًا', 'Photos received, thank you'), t('كده مش محتاج تبعت البطايق على واتساب.', 'No need to send your IDs on WhatsApp.'), `<a class="btn" href="${WA}">${t('رجوع للواتساب', 'Back to WhatsApp')}</a>`); scrollTo(0, 0); }
  if ('wa' in b.dataset && files) { if (canShare()) share(); else { dl(); setTimeout(() => { location.href = 'https://wa.me/'; }, files.length * 400 + 600); } }
  if ('save' in b.dataset && files) { if (IOS && canShare()) share(); else dl(); } // الآيفون بيحفظ في «الصور» من نافذة المشاركة بس
});
async function start() {
  if (!kind) return say('اللينك ده مش شغال', '');
  try { D = await api('get'); } catch (e) { return say(e.message === 'forbidden' ? 'اللينك ده مش شغال' : 'الصفحة ما اتحملتش', '', e.message === 'forbidden' ? '' : '<button class="btn" type="button" onclick="location.reload()">جرّب تاني</button>'); }
  EN = kind === 'k' && D.lang === 'en'; if (EN) { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; document.title = 'ID photos | Aqar Mohareb'; document.querySelector('header div').lastChild.textContent = 'Aqar Mohareb'; }
  if (!D.live) return say(t('اللينك ده اتقفل', 'This link is closed'), kind === 'k' ? t('لو محتاج حاجة، كلمني على واتساب.', 'If you need anything, message me on WhatsApp.') : 'الصور بتظهر والحجز شغال بس، وبتتمسح بعد المغادرة بيومين.', kind === 'k' ? `<a class="btn" href="${WA}">${t('واتساب', 'WhatsApp')}</a>` : '');
  list = D.docs || []; draw(); if (kind !== 'k' && list.length) prep(); return null;
}
start();
