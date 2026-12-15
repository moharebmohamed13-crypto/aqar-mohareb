// طبقة موسمية مؤقتة (الكريسماس ورأس السنة). للإيقاف: SEASONAL = false أو احذف سطر season.js من الصفحات.
const SEASONAL = true;
const START = '2026-12-20', END = '2027-01-07';      // تظهر من ٢٠ ديسمبر وتختفي بعد ٧ يناير (بتاريخ جهاز الزائر)
const WIN = ['2026-12-24', '2027-01-07'];            // بادج الكارت: فيه ليلة فاضية في الفترة دي

const pad = (n) => String(n).padStart(2, '0');
const d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const force = /[?&]season=1\b/.test(location.search);

// رسومات خطية خفيفة بنفس ستايل لوجو الموقع (SVG، من غير صور)
const TREE = '<svg viewBox="0 0 32 44" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M16 2.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/><path d="M16 11l-6 8h3.5L8 27h4L6 36h20l-6-9h4l-5.5-8H22z"/><path d="M16 36v5"/><circle cx="13" cy="24" r=".9" fill="currentColor"/><circle cx="19.5" cy="30" r=".9" fill="currentColor"/><circle cx="12" cy="32" r=".9" fill="currentColor"/><circle cx="17.5" cy="19" r=".9" fill="currentColor"/></svg>';
const BAUBLE = '<svg viewBox="0 0 20 30" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><rect x="8" y="6" width="4" height="3"/><circle cx="10" cy="18" r="8.5"/><path d="M2.5 15.5c5 2 10 2 15 0M2.5 20.5c5 2 10 2 15 0" stroke-width=".9"/></svg>';
const STAR = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true"><path d="M10 1.5l2.3 5.3 5.7.5-4.3 3.8 1.3 5.6L10 13.8l-5 2.9 1.3-5.6L2 7.3l5.7-.5z"/></svg>';
const hang = (svg, cls) => `<span class="ssn-hang ${cls}"><i></i>${svg}</span>`;

function run() {
  let en = false; try { en = localStorage.getItem('aqar-lang') === 'en' || /[?&]lang=en\b/.test(location.search); } catch {}
  const t = (a, e) => (en ? e : a);
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/season.css?v=6';
  document.head.appendChild(css);
  document.documentElement.classList.add('ssn-on');

  // الشريط
  const s = document.createElement('a');
  s.className = 'ssn-strip'; s.href = 'index.html#res';
  s.innerHTML = `${TREE}<span>${t('حجوزات الكريسماس ورأس السنة — الأيام المتاحة بتخلص', 'Christmas & New Year stays — free dates are going fast')}</span>${TREE}`;
  const hero = document.querySelector('.x-hero');
  if (hero) hero.prepend(s); else document.body.prepend(s);

  // زرار الهيرو (الرئيسية بس) — مثبّت تحت السطر الصغير من غير ما يزق العنوان
  const xin = document.querySelector('.x-in');
  if (xin) {
    const b = document.createElement('a'); b.className = 'ssn-cta'; b.href = '#res';
    b.textContent = t('احجز ليلة رأس السنة', 'Book New Year’s Eve');
    xin.appendChild(b);
    // كور وزينة متعلقة من فوق الصورة + شجرتين جنب الزرار
    const deco = document.createElement('div'); deco.className = 'ssn-deco'; deco.setAttribute('aria-hidden', 'true');
    deco.innerHTML = hang(BAUBLE, 'o1') + hang(STAR, 'o2') + hang(BAUBLE, 'o3') + hang(BAUBLE, 'o4') + hang(STAR, 'o5') + hang(BAUBLE, 'o6');
    xin.closest('.x-hero').appendChild(deco);
    // تلج خفيف على الصورة الرئيسية بس (CSS، ١٤ نقطة)
    const snow = document.createElement('div'); snow.className = 'ssn-snow'; snow.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 14; i++) { const f = document.createElement('i'); f.style.cssText = `left:${(i * 7.3 + 3) % 100}%;animation-duration:${9 + (i % 5) * 2}s;animation-delay:-${(i * 1.7) % 12}s;width:${2 + (i % 3)}px;height:${2 + (i % 3)}px`; snow.appendChild(f); }
    xin.closest('.x-hero').appendChild(snow);
    b.insertAdjacentHTML('afterbegin', `<span class="ssn-tr l">${TREE}</span><span class="ssn-tr r">${TREE}</span>`);
  }

  // بادج الكروت: شاليه فيه ليلة فاضية بين ٢٤ ديسمبر و٧ يناير
  fetch('data/avail.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((av) => {
    if (!av) return;
    const nights = []; for (let x = new Date(WIN[0] + 'T00:00'); ; x.setDate(x.getDate() + 1)) {
      const k = `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; if (k > WIN[1]) break; if (k >= today) nights.push(k);
    }
    const free = (id) => { const b = new Set(av[id] || []); return nights.some((k) => !b.has(k)); };
    const label = t('متاح في الأعياد', 'Free over the holidays');
    const mark = () => document.querySelectorAll('.x-card:not([data-ssn])').forEach((c) => {
      c.dataset.ssn = '1';
      const a = c.querySelector('a[href*="chalet.html?id="]'), m = c.querySelector('.media');
      if (!a || !m || 'ask' in c.dataset || /اطلب معاينة|Request a viewing/.test(c.textContent)) return;
      const id = new URL(a.href, location.href).searchParams.get('id');
      if (id && free(id)) { const g = document.createElement('span'); g.className = 'ssn-badge'; g.innerHTML = `${BAUBLE}<span>${label}</span>`; m.appendChild(g); }
    });
    mark(); new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
  }).catch(() => {});
}

if (SEASONAL && (force || (today >= START && today <= END))) run();
