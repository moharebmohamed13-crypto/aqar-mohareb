// طبقة موسمية مؤقتة (الكريسماس ورأس السنة). للإيقاف: SEASONAL = false أو احذف سطر season.js من الصفحات.
const SEASONAL = true;
const START = '2026-12-15', END = '2027-01-07';      // تظهر من ١٥ ديسمبر وتختفي لوحدها بعد ٧ يناير (بتاريخ جهاز الزائر)
const WIN = ['2026-12-24', '2027-01-07'];            // بادج الكارت: فيه ليلة فاضية في الفترة دي
const NY = new Date('2027-01-01T00:00:00+02:00');    // بداية السنة بتوقيت القاهرة (للعد التنازلي)

const pad = (n) => String(n).padStart(2, '0');
const d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const force = /[?&]season=1\b/.test(location.search);

const STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C12.7 7.4 16.6 11.3 24 12 16.6 12.7 12.7 16.6 12 24 11.3 16.6 7.4 12.7 0 12 7.4 11.3 11.3 7.4 12 0z"/></svg>';
const GARLAND = '<span class="ssn-gar" aria-hidden="true"><i></i></span>';
const ball = (k, cls) => `<span class="ssn-ball ${cls}"><i></i><img src="img/season/ball-${k}.webp" alt=""></span>`;
const snowHtml = (n) => `<div class="ssn-snow" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-duration:${10 + (i % 5) * 2}s;animation-delay:-${(i * 1.7) % 12}s;width:${2 + (i % 3)}px;height:${2 + (i % 3)}px"></i>`).join('')}</div>`;

function run() {
  // صفحة الدليل عربي بس، فالتهنئة فيها عربي دايمًا
  const guide = !!document.querySelector('header.top');
  let en = false; try { en = !guide && (/[?&]lang=en\b/.test(location.search) || (!/[?&]lang=ar\b/.test(location.search) && (document.documentElement.lang === 'en' || localStorage.getItem('aqar-lang') === 'en' || (!localStorage.getItem('aqar-lang') && !/^ar/i.test(navigator.language || 'ar') && Intl.DateTimeFormat().resolvedOptions().timeZone !== 'Africa/Cairo' && !navigator.webdriver && !/bot|crawl|spider/i.test(navigator.userAgent))))); } catch {}
  const t = (a, e) => (en ? e : a);
  const num = (n) => (en ? String(n) : String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x]));
  const after = Date.now() >= NY.getTime();

  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/season.css?v=8';
  document.head.appendChild(css);
  document.documentElement.classList.add('ssn-on');

  // الشريط
  const s = document.createElement('a');
  s.className = 'ssn-strip'; s.href = 'index.html#res';
  s.innerHTML = `${STAR}<span>${after ? t('عام جديد سعيد، وكل سنة وأنتم طيبين', 'Happy New Year from Aqar Mohareb') : t('كل سنة وأنتم طيبين · احجز إجازة رأس السنة', 'Season’s greetings · Book your New Year stay')}</span>${STAR}`;
  const hero = document.querySelector('.x-hero');
  if (hero) hero.prepend(s); else document.body.prepend(s);

  // الواجهة: فرع زينة فوق، كور متعلقة، وفرعين على ركن خانة البحث
  if (hero) {
    const deco = document.createElement('div'); deco.className = 'ssn-deco'; deco.setAttribute('aria-hidden', 'true');
    deco.innerHTML = GARLAND + ball('gold', 'o1') + ball('ivory', 'o2') + ball('ivory', 'o3') + ball('gold', 'o4') + ball('pine', 'o5') + ball('pine', 'o6');
    hero.appendChild(deco);
    hero.insertAdjacentHTML('beforeend', snowHtml(14));
    const xs = hero.querySelector('.x-search');
    if (xs) xs.insertAdjacentHTML('beforeend', '<span class="ssn-spray r" aria-hidden="true"></span><span class="ssn-spray l" aria-hidden="true"></span>');
  }

  // التهنئة: في الرئيسية بعد «مختارة لك»، وفي باقي الصفحات قبل آخر الصفحة
  const g = document.createElement('section');
  g.className = `ssn-greet${hero ? '' : ' end'}`; g.setAttribute('aria-label', t('تهنئة بالعام الجديد', 'New Year greeting'));
  // شريط صغير: التهنئة + باقي كام يوم + زرار
  const left = Math.max(1, Math.ceil((NY - Date.now()) / 864e5));
  const leftAr = left === 1 ? 'باقي يوم واحد' : left === 2 ? 'باقي يومين' : `باقي ${num(left)} ${left <= 10 ? 'أيام' : 'يوم'}`;
  g.innerHTML = `${GARLAND}<div class="ssn-in">
    <div class="ssn-tx"><h2>${t('كل سنة وأنتم طيبين', 'Happy New Year')}</h2>
    <p>${after ? t('عام جديد سعيد عليكم', 'From Aqar Mohareb') : t(`${leftAr} على السنة الجديدة`, `${left} ${left === 1 ? 'day' : 'days'} to New Year`)}</p></div>
    <a class="ssn-cta" href="index.html#res">${after ? t('اختار شاليه', 'Find a chalet') : t('احجز إجازتك', 'Book now')}</a>
  </div>`;
  const quick = document.getElementById('quick'), foot = document.querySelector('footer');
  if (hero && quick) quick.after(g); else if (foot) foot.before(g);
  // الحركة تشتغل بس وهي ظاهرة على الشاشة (توفير للبطارية)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('ssn-off', !e.isIntersecting)));
    [hero, g].filter(Boolean).forEach((e) => io.observe(e));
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
      if (id && free(id)) { const b = document.createElement('span'); b.className = 'ssn-badge'; b.innerHTML = `${STAR}<span>${label}</span>`; m.appendChild(b); }
    });
    mark(); new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
  }).catch(() => {});
}

// صفحات محارب (b?o= و b?s=) من غير زينة
const OWNV = /[?&][os]=/.test(location.search) && /\/b(\.html)?$/.test(location.pathname);
if (SEASONAL && !OWNV && (force || (today >= START && today <= END))) run();
