import { sb, img, esc, num, money, icon, waLink } from './lib.js?v=19';
import { $, $$, params, bar, footer, slidesHtml, wireSlider, chaletCardHtml, wireCards } from './ui.js?v=20';

const p = params();
const page = $('#page');
const fromSite = document.referrer && new URL(document.referrer).host === location.host;
const s = await bar({ back: fromSite ? 'javascript:history.back()' : 'index.html', title: 'عن القرية' });
footer(s);
const key = p.v || p.id || '';
const isUuid = /^[0-9a-f-]{36}$/i.test(key);
const { data: v } = key
  ? await sb.from('villages').select('*, village_features(features(name, icon, sort_order))').eq(isUuid ? 'id' : 'slug', key).maybeSingle()
  : { data: null };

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

  page.innerHTML = `
  <div class="wrap c-layout v-page">
    <div>
      ${pics.length ? slidesHtml(pics, v.name, 'gal') : ''}
      <div class="c-head am-up">
        <h1>${esc(v.name)}</h1>
        ${v.tagline ? `<span class="sub">${esc(v.tagline)}</span>` : ''}
        ${v.map_url ? `<a href="${esc(v.map_url)}" target="_blank" rel="noopener" style="display:flex;gap:6px;align-items:center;font-size:14px">${icon('pin')} الموقع على الخريطة</a>` : ''}
      </div>
      <div class="block am-up"><h2 class="h3">المتاح في القرية</h2><div class="rows">
        <div><span>للإيجار${rent.length ? ` (${num(rent.length)})` : ''}</span><b>${rent.length && isFinite(rentMin) ? `من ${money(rentMin)} / الليلة` : rent.length ? '' : 'اسأل عن المتاح'}</b></div>
        <div><span>للبيع${sale.length ? ` (${num(sale.length)})` : ''}</span><b>${sale.length && isFinite(saleMin) ? `من ${money(saleMin)}` : sale.length ? '' : 'اسأل عن المتاح'}</b></div>
      </div>
      <div class="v-cta">
        ${chalets.length ? '<a class="btn btn-dark" href="#chalets">شوف الشاليهات</a>' : ''}
        <a class="btn btn-soft" href="${ask}" target="_blank" rel="noopener">${icon('whatsapp')} اسأل عن القرية</a>
      </div></div>
      ${v.description ? `<div class="block"><h2 class="h3">عن القرية</h2><p class="prose">${esc(v.description)}</p></div>` : ''}
      ${feats.length ? `<div class="block"><h2 class="h3">مميزات القرية</h2><div class="feat-grid am-list">${feats.map((f) => `<div class="feat" style="background:#fff;border:1px solid var(--line)">${icon(f.icon)}${esc(f.name)}</div>`).join('')}</div></div>` : ''}
      ${chalets.length ? `<div class="block" id="chalets"><h2 class="h3">شاليهات القرية</h2>
        ${rent.length && sale.length ? `<div class="v-tabs" role="tablist" aria-label="نوع العرض"><button type="button" role="tab" data-tab="rent">للإيجار (${num(rent.length)})</button><button type="button" role="tab" data-tab="sale">للبيع (${num(sale.length)})</button></div>` : ''}
        <div class="list" id="grid" style="padding-top:4px"></div></div>` : ''}
    </div>
  </div>`;
  wireSlider(page);
  const grid = $('#grid');
  if (grid) {
    let tab = rent.length ? 'rent' : 'sale';
    const draw = () => {
      $$('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
      grid.innerHTML = (tab === 'rent' ? rent : sale).map((c) => chaletCardHtml(c, { village: false })).join('');
    };
    $$('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
    wireCards(grid);
    draw();
  }
}
