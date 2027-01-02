// آراء الضيوف: كارت واحد للرئيسية وصفحة الشاليه. اللي بيظهر هنا جاي من لينك خاص بحجز بس
import { esc, img, num, tr, EN } from './lib.js?v=40';
import { nightsN } from './ui.js?v=83';

export const RV_COLS = 'id, name, body, rating, image, chalet_id, stay_in, nights, reply, source, chalets(code)';
export const real = (l) => (l || []).filter((r) => r.source === 'booking');
const month = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(EN ? 'en-GB' : 'ar-EG', { month: 'long', year: 'numeric' });
const stay = (r, chalet) => [chalet && r.chalets?.code ? `${tr('شاليه', 'Chalet')} ${esc(r.chalets.code)}` : '', r.nights ? (EN ? `${num(r.nights)} ${r.nights === 1 ? 'night' : 'nights'}` : nightsN(r.nights)) : '', r.stay_in ? month(r.stay_in) : ''].filter(Boolean).join(' · ');
export const rvCard = (r, chalet = true) => `<article class="gr"><header><b>${esc(r.name === 'ضيف' ? tr('ضيف', 'Guest') : r.name)}</b><span role="img" aria-label="${r.rating} ${tr('من', 'of')} 5">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span></header><small>${stay(r, chalet)}</small><p dir="auto">${esc(r.body)}</p>${r.image ? `<img src="${esc(img(r.image))}" alt="${tr('صورة من الضيف', 'Photo from the guest')}" loading="lazy">` : ''}${r.reply ? `<div><b>${tr('رد محارب', 'Reply from Mohareb')}</b><p dir="auto">${esc(r.reply)}</p></div>` : ''}</article>`;
export const rvNote = () => `<p class="gr-n">${tr('كل رأي هنا مكتوب من لينك خاص بحجز صاحبه.', 'Each review was written from a private link sent after a booking.')}</p>`;
