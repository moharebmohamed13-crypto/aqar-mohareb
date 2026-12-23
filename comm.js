// خانتين العمولة: مبلغ (في الليلة أو الإيجارة كلها) أو نسبة من الإيجار بس، من غير الهاوس ولا التأمين
const digits = (s) => String(s || '').replace(/[٠-٩]/g, (x) => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/٫/g, '.').replace(/[,،٬\s%٪]/g, '');
const f0 = (n) => `${Math.round(n).toLocaleString('ar-EG')} ج`;
const css = `.cmx-2{display:grid;grid-template-columns:3fr 2fr;gap:10px}.cmx label{display:block;min-width:0;font-size:14px;color:#6E6458}.cmx .cmx-2 input{display:block;width:100%!important;height:54px!important;margin:6px 0 0!important;padding:0 14px!important;border:1px solid #CFC7B6;border-radius:12px!important;background:#fff;color:#30312D;font:inherit;font-size:19px!important;font-weight:600;box-sizing:border-box}.cmx .cmx-2 input::placeholder{color:#A69E90;font-weight:400;font-size:15px}.cmx-s{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.cmx-s button{min-height:44px;padding:0 6px;border:1px solid #DDD2BF;border-radius:12px!important;background:#fff;color:#3F4937;font:inherit;font-size:14px;font-weight:600}.cmx-s [aria-pressed=true]{background:#3F4937;border-color:#3F4937;color:#fff}.cmx-r{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:12px;padding:11px 14px;border-radius:12px!important;background:#EDF1E6;color:#3F4937;font-size:14px}.cmx-r b{font-size:20px!important;font-weight:600}.cmx-h{margin:8px 0 0!important;font-size:13px!important;line-height:1.6;color:#6E6458!important}`;
export function commBox(host, { rent, nights, cur = null, onchange = () => {} }) {
  if (!document.getElementById('cmx-css')) { const s = document.createElement('style'); s.id = 'cmx-css'; s.textContent = css; document.head.append(s); }
  host.classList.add('cmx'); let per = false;
  host.innerHTML = `<div class="cmx-2"><label>المبلغ بالجنيه<input data-m inputmode="numeric" autocomplete="off" value="${cur == null ? '' : Number(cur)}" placeholder="مثال: 500"></label><label>أو نسبة ٪<input data-p inputmode="decimal" autocomplete="off" placeholder="مثال: 10"></label></div>
    <div class="cmx-s" role="group" aria-label="المبلغ ده"><button type="button" data-per="0" aria-pressed="true">في الإيجارة كلها</button><button type="button" data-per="1" aria-pressed="false">في الليلة</button></div>
    <div class="cmx-r" aria-live="polite"><span></span><b></b></div><p class="cmx-h"></p>`;
  const m = host.querySelector('[data-m]'); const p = host.querySelector('[data-p]'); const [rl, rv] = host.querySelector('.cmx-r').children; const h = host.querySelector('.cmx-h'); const seg = host.querySelector('.cmx-s');
  const read = () => { const R = Number(rent()) || 0; const N = Number(nights()) || 0; const a = digits(m.value); const b = digits(p.value);
    if (b !== '') { if (!/^\d+(\.\d+)?$/.test(b) || Number(b) > 100) return { err: 'النسبة لازم تكون من 0 لـ 100' }; return { v: Math.round((R * Number(b)) / 100), t: `${Number(b).toLocaleString('ar-EG')}٪ من ${f0(R)}` }; }
    if (a === '') return { empty: true, err: 'اكتب المبلغ أو النسبة. لو مفيش عمولة، اكتب 0' };
    if (!/^\d+$/.test(a)) return { err: 'اكتب المبلغ أرقام بس' };
    const v = per ? Number(a) * N : Number(a); return v > R ? { err: `العمولة أكبر من الإيجار (${f0(R)})` } : { v, t: per ? `${f0(Number(a))} × ${N.toLocaleString('ar-EG')} ${N === 1 ? 'ليلة' : 'ليالي'}` : 'في الإيجارة كلها' }; };
  const refresh = () => { const r = read(); seg.style.display = digits(p.value) !== '' ? 'none' : ''; rl.textContent = r.err ? (r.empty ? 'عمولتك' : r.err) : r.t; rv.textContent = r.err ? '—' : f0(r.v); h.textContent = `النسبة من الإيجار بس (${f0(Number(rent()) || 0)})، من غير الهاوس والتأمين.`; onchange(r); };
  m.oninput = () => { p.value = ''; refresh(); }; p.oninput = () => { m.value = ''; refresh(); };
  seg.onclick = (e) => { const b = e.target.closest('[data-per]'); if (!b) return; per = b.dataset.per === '1'; [...seg.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); refresh(); };
  refresh(); return { read, refresh, focus: () => { m.focus(); m.select(); } };
}
