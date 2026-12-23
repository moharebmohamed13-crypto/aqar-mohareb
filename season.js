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

  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/season.css?v=7';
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
  g.innerHTML = `${GARLAND}${snowHtml(10)}<div class="ssn-in">
    <p class="ssn-k">${t('من عقار مُحارب', 'From Aqar Mohareb')}</p>
    <h2>${t('كل سنة وأنتم طيبين', 'Happy New Year')}</h2>
    <div class="ssn-orn" aria-hidden="true"><i></i>${STAR}<i></i></div>
    <p class="ssn-msg">${t('عام جديد سعيد عليكم وعلى أهلكم. نتمنى لكم سنة ٢٠٢٧ كلها خير وراحة بال ولمّة حلوة.', 'Wishing you and your family a 2027 full of joy, peace of mind and good company.')}</p>
    ${hero && !after ? `<div class="ssn-count" role="timer" aria-label="${t('باقي على السنة الجديدة', 'Time left until the New Year')}"><div><b data-cd="d"></b><small>${t('يوم', 'Days')}</small></div><div><b data-cd="h"></b><small>${t('ساعة', 'Hours')}</small></div><div><b data-cd="m"></b><small>${t('دقيقة', 'Minutes')}</small></div></div>` : ''}
    <a class="ssn-cta" href="index.html#res">${after ? t('اختار شاليه إجازتك', 'Find your chalet') : t('احجز إجازة رأس السنة', 'Book your New Year stay')}</a>
  </div>`;
  const quick = document.getElementById('quick'), foot = document.querySelector('footer');
  if (hero && quick) quick.after(g); else if (foot) foot.before(g);
  if (hero && !after) {
    const tick = () => {
      const m = Math.max(0, Math.ceil((NY - Date.now()) / 60000));
      const v = { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 };
      g.querySelectorAll('[data-cd]').forEach((b) => { b.textContent = num(v[b.dataset.cd]); });
    };
    tick(); setInterval(tick, 15000);
  }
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
