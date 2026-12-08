// وضع التعليم لصاحب الموقع بس: بيشتغل لما تفتح أي صفحة بـ ?edit=1 (ويتقفل بـ ?edit=0)
(() => {
  if (window.__pk2) return;
  window.__pk2 = true;
  let arm = false, last;
  const st = document.createElement('style');
  st.textContent = '.__pk-hover{outline:3px dashed #e11 !important;cursor:crosshair !important}.__pk-sel{outline:4px solid #e11 !important;outline-offset:2px}#__pk-btn{position:fixed;bottom:14px;left:14px;z-index:999999;background:#e11;color:#fff;border:0;font:700 15px system-ui;padding:12px 18px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.35);direction:rtl;cursor:pointer}#__pk-btn.on{background:#111}';
  document.head.appendChild(st);
  const b = document.createElement('button'); b.id = '__pk-btn'; b.type = 'button';
  const idle = () => { arm = false; b.classList.remove('on'); b.textContent = '📍 علّم حاجة'; last && last.classList.remove('__pk-hover'); };
  idle();
  b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); if (arm) return idle(); arm = true; b.classList.add('on'); b.textContent = 'دوس على الحاجة… (أو هنا للإلغاء)'; }, true);
  const mount = () => document.body.appendChild(b);
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);
  document.addEventListener('mouseover', (e) => { if (!arm || e.target === b) return; last && last.classList.remove('__pk-hover'); last = e.target; last.classList.add('__pk-hover'); }, true);
  document.addEventListener('click', (e) => {
    if (!arm || e.target === b) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.target; el.classList.add('__pk-sel');
    const path = []; let n = el;
    while (n && n !== document.body && path.length < 6) { path.unshift(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + [...n.classList].filter((c) => !c.startsWith('__pk')).map((c) => '.' + c).join('')); n = n.parentElement; }
    const rec = { page: location.pathname + location.search, path: path.join(' > '), text: (el.innerText || el.alt || '').trim().slice(0, 200), at: new Date().toLocaleTimeString() };
    try { const a = JSON.parse(localStorage.getItem('aqar-marks') || '[]'); a.push(rec); localStorage.setItem('aqar-marks', JSON.stringify(a.slice(-30))); } catch { /* */ }
    idle(); b.textContent = '✅ اتعلّمت — اكتب لClaude التعديل';
    setTimeout(() => { if (!arm) b.textContent = '📍 علّم حاجة'; }, 3000);
  }, true);
})();
