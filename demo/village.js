import { sb, img, esc, num, money, icon, waLink, FOCUS, tr, L, EN, staticData } from './lib.js?v=40';
import { $, params, bar, footer, slidesHtml, wireSlider, chaletCardHtml, wireCards, setAvail } from './ui.js?v=83';
const availP = staticData('avail');

const p = params();
document.body.classList.add('lux');
const page = $('#page');
const fromSite = document.referrer && new URL(document.referrer).host === location.host;
const s = await bar({ back: fromSite ? 'javascript:history.back()' : 'index.html', title: tr('تفاصيل القرية', 'About the village') });
footer(s);
const key = p.v || p.id || FOCUS() || 'la-hacienda'; // من غير ?v= تفتح لا هاسياندا
const isUuid = /^[0-9a-f-]{36}$/i.test(key);
const vList = await staticData('villages');
const vHit = (vList || []).find((x) => (isUuid ? x.id === key : x.slug === key));
const { data: v } = vHit ? { data: vHit } : key
  ? await sb.from('villages').select('*, village_features(features(name, name_en, icon, sort_order))').eq(isUuid ? 'id' : 'slug', key).maybeSingle()
  : { data: null };

if (!v) {
  page.innerHTML = `<div class="wrap" style="padding-top:24px"><div class="empty">${tr('القرية دي مش موجودة.', 'Village not found.')} <a href="index.html">${tr('ارجع للرئيسية', 'Back to home')}</a></div></div>`;
} else {
  const cAll = await staticData('chalets');
  setAvail(await availP);
  const { data: cs } = cAll ? { data: cAll.filter((x) => x.village_id === v.id) } : await sb.from('chalets').select('*, villages(id, name), chalet_features(features(name, icon, sort_order))').eq('village_id', v.id).eq('is_visible', true).order('created_at', { ascending: false });
  const ord = (c) => (c.sort_order == null ? 9e9 : c.sort_order);
  const chalets = (cs || []).sort((a, b) => (a.status === 'available' ? 0 : 1) - (b.status === 'available' ? 0 : 1) || ord(a) - ord(b));
  if (EN) { v.name = L(v, 'name'); v.tagline = L(v, 'tagline'); v.description = L(v, 'description'); }
  document.title = `${v.name} | ${tr('عقار مُحارب', 'Aqar Mohareb')}`;
  const pics = [v.cover_image, ...(v.gallery || [])].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
  const feats = (v.village_features || []).map((x) => x.features).filter(Boolean).sort((a, b) => a.sort_order - b.sort_order);
  const rent = chalets.filter((c) => c.offer_type === 'rent');
  const sale = chalets.filter((c) => c.offer_type === 'sale');
  const rentMin = Math.min(...rent.filter((c) => c.price_night).map((c) => c.price_night));
  const saleMin = Math.min(...sale.filter((c) => c.price_total).map((c) => c.price_total));
  const ask = waLink(s, tr(`أهلًا، عايز أستفسر عن قرية ${v.name}`, `Hello, I would like to ask about ${v.name}`));

  const lines = String(v.description || '').split('\n').map((x) => x.trim()).filter(Boolean);
  page.innerHTML = `
  <div class="wrap c-layout v-page">
    <div>
      ${pics.length ? slidesHtml(pics, v.name, 'gal') : ''}
      <div class="c-head am-up">
        <h1>${tr('قرية', '')} ${esc(v.name)}</h1>
        ${v.tagline ? `<span class="sub">${esc(v.tagline)}</span>` : ''}
        ${v.map_url ? `<a class="v-map" href="${esc(v.map_url)}" target="_blank" rel="noopener">${icon('pin')}<span><b>${tr('الموقع على الخريطة', 'Location')}</b><small>${tr('افتح اللوكيشن في جوجل ماب', 'Open in Google Maps')}</small></span></a>` : ''}
      </div>
      ${lines.length ? `<div class="block"><h2 class="h3">${tr('نبذة', 'Overview')}</h2><div class="v-about-txt">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></div>` : ''}
      ${feats.length ? `<div class="block"><h2 class="h3">${tr('مميزات القرية', 'Facilities')}</h2><div class="feat-grid am-list">${feats.map((f) => `<div class="feat">${icon(f.icon)}${esc(L(f, 'name'))}</div>`).join('')}</div></div>` : ''}
      ${rent.length ? `<div class="block v-chalets"><h2 class="h3">${tr('شاليهات للإيجار', 'Chalets for rent')}</h2>
        <div class="v-list">${rent.map((c) => chaletCardHtml(c, { village: false })).join('')}</div>
        <a class="btn btn-soft btn-block" href="index.html#list" style="margin-top:12px">${tr('فلتر الشاليهات بعدد الغرف', 'Filter chalets by bedrooms')}</a></div>` : ''}
      ${sale.length ? `<div class="block v-chalets"><h2 class="h3">${tr('شاليهات للتمليك', 'Chalets for sale')}</h2>
        <div class="v-list">${sale.map((c) => chaletCardHtml(c, { village: false })).join('')}</div>
        <a class="btn btn-soft btn-block" href="index.html?o=sale#list" style="margin-top:12px">${tr('كل شاليهات التمليك', 'All chalets for sale')}</a></div>` : ''}
      ${chalets.length ? '' : `<div class="block"><h2 class="h3">${tr('التمليك هنا', 'Buying here')}</h2><p class="v-none">${tr('قولنا بتدوّر على إيه في القرية دي، ونرد عليك بالمتاح.', 'Tell us what you are looking for here, and we will send you what is available.')}</p><a class="xb v-want" href="index.html?o=sale&want=${encodeURIComponent(v.slug || v.id)}">${tr('اطلب وحدة في القرية', 'Request a unit here')}</a></div>`}
      <div class="block"><a class="v-ask" href="${ask}" target="_blank" rel="noopener">${icon('whatsapp')}<span>${tr('عندك سؤال؟ كلمنا واتساب', 'Questions? Message us on WhatsApp')}</span></a></div>
    </div>
  </div>`;
  wireSlider(page);
  wireCards(page);
}
