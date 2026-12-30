// وضع الملاحظات لمحارب بس: بيشتغل من ?edit=1 ويتقفل من «اقفل» أو ?edit=0
// يدوس على أي حاجة ويكتب ملاحظته، وفي الآخر «انسخ الكل» ويلزقها لClaude. الملاحظات على موبايله بس
(() => {
  if (window.__pk2) return; window.__pk2 = true;
  const KEY = 'aqar-notes';
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const put = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const host = document.createElement('div'); host.id = '__pk'; host.dir = 'rtl';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none';
  const R = host.attachShadow({ mode: 'open' });
  R.innerHTML = `<style>
    *{box-sizing:border-box;-webkit-tap-highlight-color:transparent;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif}
    button,textarea{font-size:16px;line-height:1.5}
    button{border:0;cursor:pointer;min-height:46px;padding:0 16px;background:#3F4937;color:#fff}
    button.s{background:#E8DDCC;color:#30312D}
    button.t{background:none;color:#535F49;text-decoration:underline;padding:0 6px}
    .bar{position:absolute;top:calc(8px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);display:flex;gap:1px;pointer-events:auto;box-shadow:0 6px 20px rgba(30,34,26,.35);white-space:nowrap}
    .bar button.on{background:#E7CF9C;color:#2B3226}
    .box{position:absolute;border:2px solid #C2A05F;background:rgba(194,160,95,.16);display:none}
    .sh{position:absolute;inset:auto 0 0;max-height:78%;overflow:auto;background:#F8F6F0;color:#30312D;padding:18px 16px calc(18px + env(safe-area-inset-bottom));pointer-events:auto;box-shadow:0 -10px 30px rgba(30,34,26,.3);max-width:560px;margin:auto}
    .sh[hidden]{display:none}
    .on2{margin:0 0 10px;font-size:16px;color:#535F49;overflow-wrap:anywhere}
    textarea{display:block;width:100%;min-height:110px;padding:12px;border:1px solid #C9BFA9;background:#fff;color:#30312D;border-radius:0;resize:vertical}
    .r{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}.r button:first-child{flex:1}
    .n{border-bottom:1px solid #E8DDCC;padding:10px 0;display:flex;gap:10px;align-items:flex-start;font-size:16px;line-height:1.6}
    .n div{flex:1;min-width:0;overflow-wrap:anywhere}.n span{display:block;color:#6A6C5F}
  </style><div class="box"></div><div class="bar"><button type="button" data-a="arm"></button><button type="button" data-a="list"></button></div><div class="sh" role="dialog" aria-label="ملاحظاتي" hidden></div>`;
  const q = (s) => R.querySelector(s); const armB = q('[data-a="arm"]'); const listB = q('[data-a="list"]'); const sh = q('.sh'); const box = q('.box');
  let arm = false; let cur = null;
  const paint = () => { armB.textContent = arm ? 'دوس على الحاجة' : 'اكتب ملاحظة'; armB.classList.toggle('on', arm); listB.textContent = `ملاحظاتي (${get().length})`; };
  const close = () => { sh.hidden = true; box.style.display = 'none'; cur = null; };
  const mark = (el) => { const b = el.getBoundingClientRect(); box.style.cssText = `display:block;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`; };
  const where = () => { const p = location.pathname.replace(/^\/|\.html$/g, '') || 'index'; const n = { index: 'الرئيسية', chalet: 'صفحة الشاليه', village: 'صفحة القرية', b: 'صفحة الحجز' }[p.replace('-try', '')] || p;
    const code = /chalet/.test(p) ? (document.title.match(/[A-Z]{1,4}_?[A-Z.]*\d+/) || [''])[0] : ''; return `${n}${code ? ` ${code}` : ''}${p.includes('-try') ? ' (التجربة)' : ''}`; };
  const pathOf = (el) => { const o = []; let n = el; while (n && n !== document.body && n.nodeType === 1 && o.length < 5) { o.unshift(n.tagName.toLowerCase() + (n.id ? `#${n.id}` : '') + [...n.classList].slice(0, 3).map((c) => `.${c}`).join('')); if (n.id) break; n = n.parentElement; } return o.join(' > '); };
  const write = (el) => {
    const text = (el.innerText || el.alt || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 90);
    cur = { page: where(), url: location.pathname + location.search, on: text || (el.closest('img,picture,video') ? 'صورة' : 'المكان ده'), path: pathOf(el) };
    sh.innerHTML = `<p class="on2">على: ${esc(cur.on)}</p><textarea aria-label="ملاحظتك" placeholder="اكتب أو اتكلم من مايك الكيبورد"></textarea><div class="r"><button type="button" data-a="save">احفظ</button><button type="button" class="s" data-a="close">إلغاء</button></div>`;
    sh.hidden = false; mark(el); q('textarea').focus();
  };
  const list = () => { const a = get(); box.style.display = 'none'; cur = null;
    sh.innerHTML = `${a.length ? a.map((n, i) => `<div class="n"><div>${esc(n.note)}<span>${esc(n.page)}، على: ${esc(n.on)}</span></div><button type="button" class="t" data-del="${i}">امسح</button></div>`).join('') : '<p class="on2">لسه مفيش ملاحظات. دوس «اكتب ملاحظة» وبعدها دوس على أي حاجة في الصفحة.</p>'}
      <div class="r">${a.length ? '<button type="button" data-a="copy">انسخ الكل</button>' : ''}<button type="button" class="s" data-a="close">رجوع</button></div>
      <div class="r">${a.length ? '<button type="button" class="t" data-a="clear">امسح الكل</button>' : ''}<button type="button" class="t" data-a="off">اقفل وضع الملاحظات</button></div>`; sh.hidden = false; };
  const all = () => `ملاحظاتي على الويب سايت:\n\n${get().map((n, i) => `${i + 1}. ${n.note}\nفين: ${n.page}، على: ${n.on}\n[${n.url} | ${n.path}]`).join('\n\n')}`;
  const copy = async (b) => { let ok = false; try { await navigator.clipboard.writeText(all()); ok = true; } catch { /* */ }
    if (ok) { b.textContent = 'اتنسخت، الزقها لClaude'; return; }
    sh.innerHTML = `<p class="on2">انسخ الكلام ده:</p><textarea readonly>${esc(all())}</textarea><div class="r"><button type="button" class="s" data-a="list">رجوع</button></div>`; q('textarea').select(); };
  R.addEventListener('click', (e) => {
    const d = e.target.closest('[data-del]'); if (d) { const a = get(); a.splice(Number(d.dataset.del), 1); put(a); list(); return paint(); }
    const b = e.target.closest('[data-a]'); if (!b) return; const k = b.dataset.a;
    if (k === 'arm') { close(); arm = !arm; }
    if (k === 'list') { arm = false; list(); }
    if (k === 'close') close();
    if (k === 'save') { const t = q('textarea'); const v = t.value.trim(); if (!v || !cur) return t.focus(); if (!put([...get(), { ...cur, note: v }])) { b.textContent = 'ما اتحفظتش، جرّب تاني'; return; } close(); }
    if (k === 'copy') copy(b);
    if (k === 'clear') { if (b.dataset.sure) { put([]); list(); } else { b.dataset.sure = 1; b.textContent = 'متأكد؟ دوس تاني'; } }
    if (k === 'off') { try { localStorage.removeItem('aqar-edit'); } catch { /* */ } const u = new URL(location.href); u.searchParams.delete('edit'); location.replace(u); }
    paint();
  });
  // اللي بيحصل جوه الأداة ما يوصلش للصفحة (نوافذ الويب سايت بتمسك الكيبورد والدوس)
  ['click', 'keydown', 'keyup', 'focusin', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown'].forEach((t) => host.addEventListener(t, (e) => e.stopPropagation()));
  addEventListener('click', (e) => { if (!arm || e.target === host) return; e.preventDefault(); e.stopImmediatePropagation(); arm = false; paint(); write(e.target); }, true);
  addEventListener('scroll', () => { box.style.display = 'none'; }, { passive: true, capture: true });
  const mount = () => { document.documentElement.appendChild(host); paint(); };
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);
})();
