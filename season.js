// طبقة موسمية مؤقتة (الكريسماس ورأس السنة). للإيقاف: SEASONAL = false أو احذف سطر season.js من الصفحات.
const SEASONAL = true;
const START = '2026-12-20', END = '2027-01-07';      // تظهر من ٢٠ ديسمبر وتختفي بعد ٧ يناير (بتاريخ جهاز الزائر)
const WIN = ['2026-12-24', '2027-01-07'];            // بادج الكارت: فيه ليلة فاضية في الفترة دي

const pad = (n) => String(n).padStart(2, '0');
const d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const force = /[?&]season=1\b/.test(location.search);
if (SEASONAL && (force || (today >= START && today <= END))) run();

function run() {
  let en = false; try { en = localStorage.getItem('aqar-lang') === 'en' || /[?&]lang=en\b/.test(location.search); } catch {}
  const t = (a, e) => (en ? e : a);
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/season.css?v=1';
  document.head.appendChild(css);
  document.documentElement.classList.add('season');

  // الشريط
  const s = document.createElement('a');
  s.className = 'ssn-strip'; s.href = 'index.html#res';
  s.textContent = t('حجوزات الكريسماس ورأس السنة — الأيام المتاحة بتخلص', 'Christmas & New Year stays — free dates are going fast');
  const hero = document.querySelector('.x-hero');
  if (hero) hero.prepend(s); else document.body.prepend(s);

  // زرار الهيرو (الرئيسية بس) — مثبّت تحت السطر الصغير من غير ما يزق العنوان
  const xin = document.querySelector('.x-in');
  if (xin) {
    const b = document.createElement('a'); b.className = 'ssn-cta'; b.href = '#res';
    b.textContent = t('احجز ليلة رأس السنة', 'Book New Year’s Eve');
    xin.appendChild(b);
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
      if (!a || !m || /اطلب معاينة|Request a viewing/.test(c.textContent)) return;
      const id = new URL(a.href, location.href).searchParams.get('id');
      if (id && free(id)) { const g = document.createElement('span'); g.className = 'ssn-badge'; g.textContent = label; m.appendChild(g); }
    });
    mark(); new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
  }).catch(() => {});
}
