// تلج الواجهة: حبيبات ناعمة بتنزل، هوا من النص بيزحها على الجنبين، وتتكوّم في الركنين.
// بيشتغل من season.js، وبيختفي معاه بعد الموسم.
const HERO = { z: 0, side: 0.29, sideMax: 250, top: 0.2, topMax: 84, flakes: 0.15, secs: 32, start: 0.12, dpr: 2 };
// صور الشاليهات: أخف وأوطى عشان الصورة تفضل واضحة
const CARD = { z: 2, side: 0.27, sideMax: 150, top: 0.12, topMax: 46, flakes: 0.065, secs: 18, start: 0.3, dpr: 1.5 };
export const heroSnow = (hero) => snow(hero, HERO, hero.querySelector('.x-search')); // آخر الصورة = أول الجزء الفاتح

// كارت الشاليه: التلج يتعمل والصورة قدام العميل بس، ويتشال لما تعدّي (خفيف على الموبايل)
export function cardSnow() {
  if (!('IntersectionObserver' in window)) return;
  const live = new Map(); const kept = new WeakMap();
  const off = (m) => { const s = live.get(m); if (s) { kept.set(m, s.stop()); live.delete(m); } };
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) off(e.target);
    else if (!live.has(e.target)) { const s = snow(e.target, { ...CARD, start: kept.get(e.target) ?? CARD.start }); if (s) live.set(e.target, s); }
  }), { threshold: 0.05 });
  const seen = new WeakSet();
  const scan = () => { for (const m of live.keys()) if (!m.isConnected) { io.unobserve(m); off(m); }
    document.querySelectorAll('#res .x-card .media, #list .x-card .media').forEach((m) => { if (!seen.has(m)) { seen.add(m); io.observe(m); } }); };
  let q = 0; scan();
  new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; scan(); }); }).observe(document.querySelector('#list') || document.body, { childList: true, subtree: true });
}

function snow(hero, O, floor = null) {
  const cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = `position:absolute;left:0;top:0;z-index:${O.z};pointer-events:none`;
  hero.appendChild(cv);
  const g = cv.getContext('2d');
  if (!g) { cv.remove(); return null; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const STEP = 3; // عرض عمود الكومة بالبكسل
  let W = 0, H = 0, S = 0, cap = [], pile = [], grain = [], fl = [], gain = 0, fill = null;

  // حبة تلج ناعمة مرسومة مرة واحدة
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  { const c = dot.getContext('2d'); const r = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, '#fff'); r.addColorStop(0.45, 'rgba(255,255,255,.95)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = r; c.fillRect(0, 0, 32, 32); }

  const fresh = (f, top) => { f.r = rnd(1.4, 3.6); f.x = rnd(-10, W + 10); f.y = top ? rnd(-30, -4) : rnd(-20, H * 0.9);
    f.v = 24 + f.r * 10 + rnd(0, 12); f.a = rnd(0.6, 1); f.p = rnd(0, 6.28); f.s = 0; return f; };

  function size() {
    const w = hero.clientWidth; const h = floor ? floor.offsetTop : hero.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    const done = cap.length ? pile.reduce((a, b) => a + b, 0) / cap.reduce((a, b) => a + b, 0) : (calm ? 1 : O.start);
    W = w; H = h; const R = Math.min(devicePixelRatio || 1, O.dpr);
    cv.width = Math.round(W * R); cv.height = Math.round(H * R); cv.style.width = `${W}px`; cv.style.height = `${H}px`; g.setTransform(R, 0, 0, R, 0, 0);
    const n = Math.ceil(W / STEP) + 1; const side = Math.min(W * O.side, O.sideMax); const top = Math.min(H * O.top, O.topMax);
    const pr = (d, k) => { const u = 1 - d / side; return u <= 0 ? 0 : top * k * Math.pow(u, 1.55) * (1 + 0.07 * Math.sin(d / 15 + k * 9 + 1) + 0.02 * Math.sin(d / 6)); };
    cap = Array.from({ length: n }, (_, i) => pr(i * STEP, 1) + pr(W - i * STEP, 0.88));
    pile = cap.map((c) => c * done); grain = cap.map(() => rnd(-0.3, 0.3));
    S = Math.min(130, Math.round(W * O.flakes)); fl = Array.from({ length: S }, () => fresh({}, false));
    gain = cap.reduce((a, b) => a + b, 0) / ((S * 48) / H * O.secs); // الركنين يتملوا في O.secs ثانية تقريبًا
    fill = g.createLinearGradient(0, H - top, 0, H); fill.addColorStop(0, '#fff'); fill.addColorStop(0.55, '#F4F6F7'); fill.addColorStop(1, '#DFE5E8');
    draw();
  }
  const at = (x) => pile[Math.max(0, Math.min(pile.length - 1, Math.round(x / STEP)))] || 0;
  // نص الحبة بيقع مكانه، ونصها بيتفرد على الكومة كلها عشان تعلى ناعمة وأعلاها عند الحرف
  function drop(x, r) {
    const c = Math.round(x / STEP); const q = gain * (r / 2.5); const half = pile.length / 2; const a = c < half ? 0 : Math.ceil(half); const b = c < half ? Math.floor(half) : pile.length;
    for (let k = -4; k <= 4; k++) { const i = c + k; if (i >= 0 && i < pile.length) pile[i] = Math.min(cap[i], pile[i] + q * 0.03 * (1.6 - Math.abs(k) * 0.24)); }
    let left = 0; for (let i = a; i < b; i++) left += cap[i] - pile[i];
    if (left > 1) { const u = Math.min(1, (q * 0.75) / left); for (let i = a; i < b; i++) pile[i] += (cap[i] - pile[i]) * u; }
  }
  function step(dt, t) {
    const gust = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 0.9)), 2); const mid = W / 2;
    for (const f of fl) {
      const side = f.x < mid ? -1 : 1; const far = Math.min(1, Math.abs(f.x - mid) / mid);
      if (f.s) { // على الأرض: الهوا بيزقها ناحية الركن
        f.x += side * (35 + 120 * gust) * dt; f.y = H - 1.5 - Math.abs(Math.sin(t * 7 + f.p)) * 5 * gust;
        if (at(f.x) > 4 || f.x < 0 || f.x > W) { drop(f.x, f.r); fresh(f, true); }
        continue;
      }
      const low = Math.max(0, f.y / H - 0.3) / 0.7;
      f.y += f.v * dt * (1 - 0.25 * gust * low);
      f.x += (Math.sin(t * 1.1 + f.p) * 7 + side * low * low * gust * 95 * (1 - far * 0.75)) * dt;
      const h = at(f.x);
      if (f.y >= H - h) { if (h > 3) { drop(f.x, f.r); fresh(f, true); } else { f.s = 1; } }
      else if (f.x < -20 || f.x > W + 20) { drop(f.x < 0 ? rnd(0, 30) : W - rnd(0, 30), f.r); fresh(f, true); }
    }
  }
  function heap(a, b) {
    g.beginPath(); g.moveTo(a * STEP, H + 2);
    for (let i = a; i <= b; i++) { const y = H - pile[i] - (pile[i] > 3 ? grain[i] : 0); g.lineTo(i * STEP, pile[i] < 0.4 ? H + 1 : y); }
    g.lineTo(b * STEP, H + 2); g.closePath(); g.fill();
  }
  function draw() {
    g.clearRect(0, 0, W, H); g.fillStyle = fill;
    const m = Math.floor(pile.length / 2); heap(0, m); heap(m, pile.length - 1);
    if (!calm) for (const f of fl) { g.globalAlpha = f.a; g.drawImage(dot, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
    g.globalAlpha = 1;
  }
  let on = false, seen = true, last = 0;
  const tick = (now) => { if (!on) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt, now / 1000); draw(); requestAnimationFrame(tick); };
  const sync = () => { const go = !calm && seen && !document.hidden; if (go && !on) { on = true; last = performance.now(); requestAnimationFrame(tick); } else if (!go) on = false; };
  size();
  let ro = null, io = null;
  if ('ResizeObserver' in window) { ro = new ResizeObserver(size); ro.observe(hero); } else addEventListener('resize', size);
  if ('IntersectionObserver' in window) { io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }); io.observe(cv); }
  document.addEventListener('visibilitychange', sync);
  sync();
  // بيرجّع نسبة اللي اتكوّم، عشان لما الكارت يظهر تاني يكمّل من مكانه
  return { stop() { on = false; seen = false; ro?.disconnect(); io?.disconnect(); removeEventListener('resize', size); document.removeEventListener('visibilitychange', sync); cv.remove();
    const full = cap.reduce((a, b) => a + b, 0); const f = full ? pile.reduce((a, b) => a + b, 0) / full : O.start; cv.width = cv.height = 0; return Math.min(1, f); } };
}
