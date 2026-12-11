// صفحة مكان من دليل القرية (بتفتح فوق أي صفحة من غير ما تسيبها)
import { img, esc, tr, L } from './lib.js?v=26';
import { sheet } from './ui.js?v=29';

const SV = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PIN = '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>';
const closeBtn = () => `<button class="x-btn" type="button" data-close aria-label="${tr('إغلاق', 'Close')}" style="background:var(--chip)"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
const telOf = (n) => `tel:${String(n).replace(/[^\d+]/g, '')}`;
const waOf = (n, text = '') => { let d = String(n).replace(/\D/g, ''); if (d.startsWith('0')) d = `2${d}`; return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`; };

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
    g.whatsapp && `<a class="xb line" href="${esc(waOf(g.whatsapp, tr('مرحبًا، وصلت لرقمكم من موقع عقار مُحارب', 'Hello, I found your number on Aqar Mohareb')))}" target="_blank" rel="noopener">${tr('واتساب', 'WhatsApp')}</a>`,
  ].filter(Boolean).join('');
  const sh = sheet(`<div class="sheet-handle"></div>
    <div class="sheet-top"><div><h2>${esc(L(g, 'name'))}</h2>${L(g, 'subtitle') ? `<div class="sub">${esc(L(g, 'subtitle'))}</div>` : ''}</div>${closeBtn()}</div>
    <div class="sheet-pad x-place">
      ${g.logo ? `<img class="x-place-logo" src="${esc(img(g.logo))}" alt="${esc(L(g, 'name'))}">` : ''}
      ${pics.length ? `<div class="x-strip-img">${pics.map((u) => `<img src="${esc(img(u))}" alt="" loading="lazy">`).join('')}</div>` : ''}
      ${lines.length ? `<div class="x-place-txt">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>` : ''}
      ${menuLink ? `<div class="x-place-sec"><h3>${tr('المنيو', 'Menu')}</h3><a class="xb" href="${esc(menuLink)}" target="_blank" rel="noopener">${tr('افتح المنيو', 'Open the menu')}</a></div>` : ''}
      ${menu.length ? `<div class="x-place-sec"><h3>${tr('المنيو', 'Menu')}</h3><div class="x-strip-img menu">${menu.map((u) => `<a href="${esc(img(u))}" target="_blank" rel="noopener"><img src="${esc(img(u))}" alt="${tr('المنيو', 'Menu')}" loading="lazy"></a>`).join('')}</div></div>` : ''}
      ${acts ? `<div class="x-place-acts">${acts}</div>` : ''}
      ${g.link ? `<a class="xb line" href="${esc(g.link)}" target="_blank" rel="noopener">${tr('زيارة الصفحة', 'Visit page')}</a>` : ''}
      ${g.map_url ? `<a class="x-map" href="${esc(g.map_url)}" target="_blank" rel="noopener">${SV(PIN)}${tr('الموقع على الخريطة', 'View on map')}</a>` : ''}
      ${!g.logo && !g.link && !pics.length && !lines.length && !menuAll.length && !acts ? `<p class="x-rvf-lead">${tr('التفاصيل تُضاف قريبًا.', 'Details coming soon.')}</p>` : ''}
      ${onBack ? `<button type="button" class="x-back" data-back>${backLabel || tr('الرجوع للدليل', 'Back to guide')}</button>` : ''}
    </div>`, { label: L(g, 'name') });
  if (onBack) sh.el.querySelector('[data-back]').addEventListener('click', () => { sh.close(); onBack(); });
  return sh;
}

