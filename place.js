// صفحة مكان من دليل القرية (بتفتح فوق أي صفحة من غير ما تسيبها)
import { img, esc, tr, L } from './lib.js?v=40';
import { sheet, shareIcon } from './ui.js?v=83';

const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PIN = '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>';
const closeBtn = () => `<button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
// موقع القرية نفسها: للأماكن اللي جواها ومالهاش علامة لوحدها على الخريطة
const VILLAGE_MAP = 'https://maps.app.goo.gl/jPfZiMgT4HpmfU8KA?g_st=iwb';
const telOf = (n) => `tel:${String(n).replace(/[^\d+]/g, '')}`;
const waOf = (n, text = '') => { let d = String(n).replace(/\D/g, ''); if (d.startsWith('0')) d = `2${d}`; return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`; };

// لوجوهات الأماكن: متصممة بنفس المقاس ونفس النظام (هوية كل مكان، أو اسم بشكل لوجو)
const BRANDS = {
  '3b2fc784-6619-439b-ac5f-a68550742fbe': { k: 'soul', sub: 'RESTAURANT' },
  '3b1ed15d-2d24-4967-8bfb-cc5cd7246ade': { k: 'soul', sub: 'KITESURFING' },
  '096eda21-2307-4db7-83a6-0c674d60050f': { k: 'soul', sub: 'BEACH SHOP' },
  'bfb6ce93-4d2d-4306-9ab2-23bb0b937b42': { k: 'bm' },
  'ef12234e-9408-496e-9546-2ec65e1b4a40': { k: 'sh' },
};
const kindWord = (g, w) => { const n = `${g.name || ''}`; return /ماركت|أسواق/.test(n) ? tr('سوبر ماركت', 'SUPERMARKET') : /حلواني/.test(n) ? tr('حلواني', 'SWEETS') : /صيدلية/.test(n) ? tr('صيدلية', 'PHARMACY') : w; };
const KIND_W = { food: ['مطعم', 'RESTAURANT'], shop: ['تسوق', 'SHOP'], activity: ['نشاط', 'ACTIVITY'], service: ['خدمة', 'SERVICE'] };
// kind: في «الأماكن القريبة» السطر الصغير تحت اللوجو يبقى نوع المكان، والمنطقة بتظهر في الاسم بس
export function mark(g, kind = false) {
  const b = BRANDS[g.id];
  if (b?.k === 'soul') return `<span class="lg lg-soul" dir="ltr"><img src="${img('guide/soul/mark.png')}" alt="soul"><i>${b.sub}</i></span>`;
  if (b?.k === 'bm') return `<span class="lg lg-bm"><span class="lg-ring" dir="ltr"><b>BM</b></span><i>${kind ? tr('سوبر ماركت', 'SUPERMARKET') : tr('باسم ماركت', 'BASEM MARKET')}</i></span>`;
  if (b?.k === 'sh') return `<span class="lg lg-sh"><b>${tr('كامل الشعيري', 'Kamel El Shoairy')}</b><i>${tr('مطعم أسماك', 'SEAFOOD')}</i></span>`;
  let [n, br] = String(L(g, 'name') || '').split('·').map((x) => x.trim());
  let w = tr(...(KIND_W[g.kind] || KIND_W.service));
  const pre = n.match(/^(صيدلية|Pharmacy)\s+(.+)$/);
  if (pre) { w = tr('صيدلية', 'PHARMACY'); n = pre[2]; }
  return `<span class="lg lg-wm"><b>${esc(n)}</b><i>${esc(kind ? kindWord(g, w) : br || w)}</i></span>`;
}

// ---------- مشاركة الخدمة: لينك قصير باسمها زي aqarmohareb.com/soul-restaurant (نفس placeSlug في scripts/build-share.mjs و 404.html) ----------
const EMERGENCY = '1d682589-e6f2-4063-8b61-8ee853969eb6'; // أرقام الطوارئ من غير زرار مشاركة
const placeSlug = (g) => String(g.name_en || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const placeUrl = (g) => new URL(placeSlug(g) || `?place=${g.id}`, location.origin + location.pathname.replace(/[^/]*$/, '')).href;
async function sharePlace(g) {
  const url = placeUrl(g); const title = L(g, 'name'); const text = [title, L(g, 'subtitle')].filter(Boolean).join('\n');
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const s = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><h2>${tr('شارك المكان', 'Share this place')}</h2>${closeBtn()}</div>
    <div class="sheet-pad" style="display:flex;flex-direction:column;gap:10px">
      <div class="share-link" dir="ltr">${esc(url)}</div>
      <button class="xb" type="button" data-copy>${tr('نسخ اللينك', 'Copy link')}</button>
      <a class="xb line" href="https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}" target="_blank" rel="noopener">${tr('ابعته على واتساب', 'Send on WhatsApp')}</a>
      <a class="xb line" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">${tr('فيسبوك', 'Facebook')}</a>
    </div>`, { label: tr('شارك المكان', 'Share this place') });
  s.el.querySelector('[data-copy]').addEventListener('click', async (e) => { const b = e.currentTarget;
    try { await navigator.clipboard.writeText(url); } catch { const ta = document.createElement('textarea'); ta.value = url; s.el.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    b.textContent = tr('اللينك اتنسخ', 'Link copied'); });
}

export function placeSheet(g, { onBack, backLabel } = {}) {
  if (!g) return;
  const pics = (g.photos || []).filter(Boolean);
  const menuAll = (g.menu || []).filter(Boolean);
  const isImg = (u) => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u) || u.includes('/storage/v1/object/');
  const menu = menuAll.filter(isImg);
  const menuLink = menuAll.find((u) => !isImg(u));
  const lines = String(L(g, 'description') || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const acts = [
    g.phone && `<a class="xb" href="${esc(telOf(g.phone))}">${tr('اتصال', 'Call')}</a>`,
    g.whatsapp && `<a class="xb line" href="${esc(waOf(g.whatsapp, tr('مرحبًا، وصلت لرقمكم من ويب سايت عقار مُحارب', 'Hello, I found your number on Aqar Mohareb')))}" target="_blank" rel="noopener">${tr('واتساب', 'WhatsApp')}</a>`,
  ].filter(Boolean).join('');
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><div><h2>${esc(L(g, 'name'))}</h2>${L(g, 'subtitle') ? `<div class="sub">${esc(L(g, 'subtitle'))}</div>` : ''}</div><span style="display:flex;order:1">${closeBtn()}</span>${g.id === EMERGENCY ? '' : `<button class="share-btn" type="button" data-sharep aria-label="${tr('مشاركة المكان', 'Share this place')}">${shareIcon()}<span>${tr('مشاركة', 'Share')}</span></button>`}</div>
    <div class="sheet-pad x-place">
      <div class="x-place-mark">${mark(g)}</div>
      ${pics.length ? `<div class="x-strip-img">${pics.map((u) => `<img src="${esc(img(u))}" alt="" loading="lazy">`).join('')}</div>` : ''}
      ${lines.length ? `<div class="x-place-txt">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
      ${menuLink ? `<div class="x-place-sec"><h3>${tr('المنيو', 'Menu')}</h3><a class="xb" href="${esc(menuLink)}" target="_blank" rel="noopener">${tr('افتح المنيو', 'Open the menu')}</a></div>` : ''}
      ${menu.length ? `<div class="x-place-sec"><h3>${tr('المنيو', 'Menu')}</h3><div class="x-strip-img menu">${menu.map((u) => `<a href="${esc(img(u))}" target="_blank" rel="noopener"><img src="${esc(img(u))}" alt="${tr('المنيو', 'Menu')}" loading="lazy"></a>`).join('')}</div></div>` : ''}
      ${acts ? `<div class="x-place-acts">${acts}</div>` : ''}
      ${g.link ? `<a class="xb line" href="${esc(g.link)}" target="_blank" rel="noopener">${tr('زيارة الصفحة', 'Visit page')}</a>` : ''}
      ${g.map_url ? `<a class="x-map" href="${esc(g.map_url)}" target="_blank" rel="noopener">${SV(PIN)}${tr('الموقع على الخريطة', 'View on map')}</a>` : g.dist_by === 'walk' && g.dist_min ? `<a class="x-map" href="${VILLAGE_MAP}" target="_blank" rel="noopener">${SV(PIN)}${tr('جوه لا هاسياندا، افتح القرية على الخريطة', 'Inside La Hacienda, open the village on the map')}</a>` : ''}
      ${!g.logo && !g.link && !pics.length && !lines.length && !menuAll.length && !acts ? `<p class="x-rvf-lead">${tr('التفاصيل تُضاف قريبًا.', 'Details coming soon.')}</p>` : ''}
      ${onBack ? `<button type="button" class="x-back" data-back>${backLabel || tr('الرجوع للدليل', 'Back to guide')}</button>` : ''}
    </div>`, { label: L(g, 'name') });
  sh.el.querySelector('[data-sharep]')?.addEventListener('click', () => sharePlace(g));
  if (onBack) sh.el.querySelector('[data-back]').addEventListener('click', () => { sh.close(); onBack(); });
  return sh;
}

