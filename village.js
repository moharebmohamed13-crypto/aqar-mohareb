import { sb, img, esc, num, money, icon, waLink, FOCUS } from './lib.js?v=23';
import { $, params, bar, footer, slidesHtml, wireSlider } from './ui.js?v=26';

const p = params();
try { if (p.lux === '1') sessionStorage.setItem('aqar-lux', '1'); if (sessionStorage.getItem('aqar-lux') === '1') document.body.classList.add('lux'); } catch { /* */ }
const page = $('#page');
const fromSite = document.referrer && new URL(document.referrer).host === location.host;
const s = await bar({ back: fromSite ? 'javascript:history.back()' : 'index.html', title: 'تفاصيل القرية' });
footer(s);
const key = p.v || p.id || '';
const isUuid = /^[0-9a-f-]{36}$/i.test(key);
const { data: v } = key
  ? await sb.from('villages').select('*, village_features(features(name, icon, sort_order))').eq(isUuid ? 'id' : 'slug', key).maybeSingle()
  : { data: null };

if (v && FOCUS() && v.id !== FOCUS()) location.replace('index.html');
if (!v) {
  page.innerHTML = '<div class="wrap" style="padding-top:24px"><div class="empty">القرية دي مش موجودة. <a href="index.html">ارجع للرئيسية</a></div></div>';
} else {
  const { data: cs } = await sb.from('chalets').select('*, villages(id, name), chalet_features(features(name, icon, sort_order))').eq('village_id', v.id).order('created_at', { ascending: false });
  const chalets = (cs || []).sort((a, b) => (a.status === 'available' ? 0 : 1) - (b.status === 'available' ? 0 : 1));
  document.title = `${v.name} | عقار محارب`;
  const pics = [v.cover_image, ...(v.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const feats = (v.village_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  const rent = chalets.filter((c) => c.offer_type === 'rent');
  const sale = chalets.filter((c) => c.offer_type === 'sale');
  const rentMin = Math.min(...rent.filter((c) => c.price_night).map((c) => c.price_night));
  const saleMin = Math.min(...sale.filter((c) => c.price_total).map((c) => c.price_total));
  const ask = waLink(s, `أهلًا، عايز أستفسر عن قرية ${v.name}`);

  const lines = String(v.description || '').split('\n').map((x) => x.trim()).filter(Boolean);
  page.innerHTML = `
  <div class="wrap c-layout v-page">
    <div>
      ${pics.length ? slidesHtml(pics, v.name, 'gal') : ''}
      <div class="c-head am-up">
        <h1>قرية ${esc(v.name)}</h1>
        ${v.tagline ? `<span class="sub">${esc(v.tagline)}</span>` : ''}
        ${v.map_url ? `<a class="v-map" href="${esc(v.map_url)}" target="_blank" rel="noopener">${icon('pin')}<span><b>الموقع على الخريطة</b><small>افتح اللوكيشن في جوجل ماب</small></span></a>` : ''}
      </div>
      ${lines.length ? `<div class="block"><h2 class="h3">نبذة</h2><div class="v-about-txt">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>` : ''}
      ${feats.length ? `<div class="block"><h2 class="h3">مميزات القرية</h2><div class="feat-grid am-list">${feats.map((f) => `<div class="feat">${icon(f.icon)}${esc(f.name)}</div>`).join('')}</div></div>` : ''}
      <div class="block"><a class="v-ask" href="${ask}" target="_blank" rel="noopener">${icon('whatsapp')}<span>عندك سؤال؟ كلمنا واتساب</span></a></div>
    </div>
  </div>`;
  wireSlider(page);
}
