// طبقة موسمية مؤقتة (الكريسماس ورأس السنة). للإيقاف: SEASONAL = false أو احذف سطر season.js من الصفحات.
// صفحات محارب (لوحة التحكم ولينكات الطلبات الخاصة بيه b?o= و b?s=) من غير أي زينة
const OWNER = /\/b(\.html)?$/.test(location.pathname) && /[?&][os]=/.test(location.search);
const SEASONAL = !OWNER;
const START = '2026-12-15', END = '2027-01-07';      // تظهر من ١٥ ديسمبر وتختفي لوحدها بعد ٧ يناير (بتاريخ جهاز الزائر)
const WIN = ['2026-12-24', '2027-01-07'];            // بادج الكارت: فيه ليلة فاضية في الفترة دي
const NY = new Date('2027-01-01T00:00:00+02:00');    // بداية السنة بتوقيت القاهرة (للعد التنازلي)

const pad = (n) => String(n).padStart(2, '0');
const d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const force = /[?&]season=1\b/.test(location.search);

const STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C12.7 7.4 16.6 11.3 24 12 16.6 12.7 12.7 16.6 12 24 11.3 16.6 7.4 12.7 0 12 7.4 11.3 11.3 7.4 12 0z"/></svg>';
const snowHtml = (n) => `<div class="ssn-snow" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-duration:${10 + (i % 5) * 2}s;animation-delay:-${(i * 1.7) % 12}s;width:${[9, 13, 11, 16][i % 4]}px;height:${[9, 13, 11, 16][i % 4]}px"></i>`).join('')}</div>`;

// ---------- تلج متراكم فوق الأيقونات والشرايط ----------
const SNOW_ICONS = '.x-nav svg, .x-when > svg:first-child, .x-soc svg, .x-act svg, .x-mb svg, .share-btn svg, .all-ph svg, .spec svg, .am-hi svg, .c-beds svg, .dock svg';
const SNOW_BARS = '.x-nav, .x-when, .dock';
const NS = 'http://www.w3.org/2000/svg';
const caps = new Map(); // نفس الأيقونة بتتحسب مرة واحدة
// بياخد أعلى خط في رسمة الأيقونة، ويحط التلج ماشي عليه
function iconCap(svg) {
  const pts = [];
  svg.querySelectorAll('path, rect, circle, ellipse, line, polyline, polygon').forEach((g) => {
    if (g.closest('defs, clipPath, mask')) return;
    let len = 0; try { len = g.getTotalLength(); } catch { return; }
    const n = Math.min(64, Math.max(8, Math.round(len * 1.6)));
    for (let i = 0; i <= n; i++) { const p = g.getPointAtLength((len * i) / n); pts.push([p.x, p.y]); }
  });
  if (pts.length < 8) return '';
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const h = Math.max(...ys) - y0; const w = x1 - x0;
  if (w < 4 || h < 3) return '';
  const N = Math.max(8, Math.round(w)); const top = Array(N).fill(Infinity);
  pts.forEach(([x, y]) => { const k = Math.min(N - 1, Math.floor(((x - x0) / w) * N)); if (y < top[k]) top[k] = y; });
  // كل سطح باين من فوق ياخد تلجه لوحده (درجات السلم، راسين الأفراد…)
  const lim = y0 + h * 0.62; const jump = Math.max(1.6, h * 0.16); const runs = []; let st = -1;
  for (let k = 0; k <= N; k++) {
    const ok = k < N && top[k] <= lim; const cut = ok && st >= 0 && Math.abs(top[k] - top[k - 1]) > jump;
    if (st >= 0 && (!ok || cut)) { runs.push([st, k - 1]); st = -1; } if (ok && st < 0) st = k;
  }
  const px = (k) => x0 + ((k + 0.5) / N) * w; const fit = runs.filter(([a, b]) => b - a >= 2);
  const draw = ([a, b]) => {
  const m = b - a; const T = Math.min(3.4, 1.3 + m * 0.14); const low = []; const up = [];
  for (let k = a; k <= b; k++) {
    const y = (top[Math.max(a, k - 1)] + top[k] * 2 + top[Math.min(b, k + 1)]) / 4; const u = ((k - a) / m) * 2 - 1;
    const t = T * Math.pow(Math.max(0, 1 - u * u), 0.42) * (1 + 0.12 * Math.sin(k * 1.7 + x0));
    low.push([px(k), y + 0.6 + 0.3 * Math.sin(k * 1.1)]); up.push([px(k), y + 0.2 - t]);
  }
  low[0][1] = up[0][1] = (low[0][1] + up[0][1]) / 2; low[m][1] = up[m][1] = (low[m][1] + up[m][1]) / 2;
  const line = (l) => l.map((p, i) => { if (!i) return ''; const q = l[i - 1]; const c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return `Q${q[0].toFixed(2)} ${q[1].toFixed(2)} ${c[0].toFixed(2)} ${c[1].toFixed(2)}`; }).join('') + `L${l[l.length - 1].map((z) => z.toFixed(2)).join(' ')}`;
  return `M${up[0].map((z) => z.toFixed(2)).join(' ')}${line(up)}${line([...low].reverse())}Z`;
  };
  return fit.map(draw).join('');
}
// شريط تلج بعرض العنصر: أطرافه مدورة وسطحه مش مستوي
function barCap(w) {
  const H = 11; const base = H - 1; const n = Math.max(4, Math.round(w / 46)); const st = w / n; const rnd = (i) => { const v = Math.sin(i * 127.1 + n * 11.7) * 43758.5; return v - Math.floor(v); };
  const y = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 4.6 : 1.2 + rnd(i) * 3.6));
  let d = `M-2 ${base + 2}C-3.5 ${base - 3} -1 ${y[0]} 5 ${y[0]}`;
  for (let i = 1; i <= n; i++) { const xa = i === 1 ? 5 : (i - 1) * st; const xb = i === n ? w - 5 : i * st; const c = (xb - xa) / 2; d += `C${(xa + c).toFixed(1)} ${y[i - 1].toFixed(1)} ${(xb - c).toFixed(1)} ${y[i].toFixed(1)} ${xb.toFixed(1)} ${y[i].toFixed(1)}`; }
  d += `C${w + 1} ${y[n]} ${w + 3.5} ${base - 3} ${w + 2} ${base + 2}`;
  for (let i = n; i >= 1; i--) { const xa = i === n ? w + 2 : i * st; const xb = i === 1 ? -2 : (i - 1) * st; d += `Q${((xa + xb) / 2).toFixed(1)} ${(base + 1 + rnd(i + 40) * 3.4).toFixed(1)} ${xb.toFixed(1)} ${base + (i === 1 ? 2 : 1)}`; }
  return `<svg width="${w}" height="${H + 4}" viewBox="0 0 ${w} ${H + 4}"><path d="${d}Z"/></svg>`;
}
function snowCaps() {
  const lum = (c) => { const [r, g, b] = (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
  // القراية كلها الأول وبعدها الكتابة، والأيقونات الجديدة بتتحسب واحدة واحدة عشان الصفحة ما تتقلش
  const put = (l) => l.forEach(([v, d, lt]) => { if (v.querySelector('.sn-i')) return; if (!d) { v.dataset.sn = '0'; return; } const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', lt ? 'sn-i lt' : 'sn-i'); v.appendChild(p); });
  const later = (f) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 30));
  const icons = () => {
    const l = [...document.querySelectorAll(SNOW_ICONS)].filter((v) => v.dataset.sn !== '0' && !v.querySelector('.sn-i') && !v.closest('.sn-b') && v.getClientRects().length).map((v) => [v, v.innerHTML, lum(getComputedStyle(v).color) <= 0.62]);
    put(l.filter(([, k]) => caps.has(k)).map(([v, k, lt]) => [v, caps.get(k), lt]));
    const by = new Map(); l.filter(([, k]) => !caps.has(k)).forEach((x) => { if (!by.has(x[1])) by.set(x[1], []); by.get(x[1]).push(x); });
    const q = [...by]; const next = () => { const it = q.shift(); if (!it) return; const [k, vs] = it; if (!caps.has(k)) { let d = ''; try { d = iconCap(vs[0][0]); } catch { /* */ } caps.set(k, d); } put(vs.map(([v, , lt]) => [v, caps.get(k), lt])); later(next); };
    if (q.length) later(next);
  };
  const bars = () => document.querySelectorAll(SNOW_BARS).forEach((el) => {
    const w = Math.round(el.offsetWidth); if (!w || getComputedStyle(el).position === 'static' && !el.matches('.x-when')) return;
    let s = el.querySelector(':scope > .sn-b'); if (s && s.dataset.w === String(w)) return;
    if (!s) { s = document.createElement('span'); s.className = 'sn-b'; s.setAttribute('aria-hidden', 'true'); el.appendChild(s); }
    s.dataset.w = w; s.innerHTML = barCap(w);
  });
  const go = () => { bars(); icons(); };
  go();
  // الصفحة بترسم أجزاء منها تاني: التلج يتحط قبل ما تبان عشان مفيش حاجة ترمش
  new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && !n.matches('.sn-b, .sn-i, .ssn-badge')))) go(); }).observe(document.body, { childList: true, subtree: true });
  let tm; addEventListener('resize', () => { clearTimeout(tm); tm = setTimeout(go, 120); });
}

function run() {
  // صفحة الدليل عربي بس، فالتهنئة فيها عربي دايمًا
  const guide = !!document.querySelector('header.top');
  let en = false; try { en = !guide && (/[?&]lang=en\b/.test(location.search) || (!/[?&]lang=ar\b/.test(location.search) && (document.documentElement.lang === 'en' || localStorage.getItem('aqar-lang') === 'en' || (!localStorage.getItem('aqar-lang') && !/^ar/i.test(navigator.language || 'ar') && Intl.DateTimeFormat().resolvedOptions().timeZone !== 'Africa/Cairo' && !navigator.webdriver && !/bot|crawl|spider/i.test(navigator.userAgent))))); } catch {}
  const t = (a, e) => (en ? e : a);
  const num = (n) => (en ? String(n) : String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[x]));
  const after = Date.now() >= NY.getTime();

  if (!document.documentElement.classList.contains('ssn-on')) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/season.css?v=19'; document.head.appendChild(css); }
  document.documentElement.classList.add('ssn-on');

  const hero = document.querySelector('.x-hero');

  // الواجهة: تلج خفيف بس
  if (hero) {
    // تجربة: التلج المتكوّم على الجنبين يظهر بس مع ‎?snow=1‎ لحد ما محارب يوافق
    if (/[?&]snow=1\b/.test(location.search)) import('./snow.js?v=1').then((m) => m.heroSnow(hero)).catch(() => hero.insertAdjacentHTML('beforeend', snowHtml(14)));
    else hero.insertAdjacentHTML('beforeend', snowHtml(14));
  }

  // الحركة تشتغل بس وهي ظاهرة على الشاشة (توفير للبطارية)
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('ssn-off', !e.isIntersecting)));
    [hero].filter(Boolean).forEach((e) => io.observe(e));
  }

  // صفحة إكمال الحجز بتفضل هادية من غير تلج على الأيقونات
  if (!/\/b(\.html)?$/.test(location.pathname)) snowCaps();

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
