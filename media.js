// مدير الصور والفيديوهات في لوحة التحكم: شبكة واحدة، ضغطة مطولة على أي حتة في الصورة ترفعها، وتتحط في أي مكان
import { esc, img, icon, num, sb, thumb } from './lib.js?v=40';

const VID_MAX = 5;
const vidPath = (u) => decodeURIComponent((/\/videos\/(.+)$/.exec(String(u || '')) || [])[1] || '');
export const dropVideos = async (list) => { const ps = list.map((v) => vidPath(v.url)).filter(Boolean); if (ps.length) await sb.storage.from('videos').remove(ps).catch(() => {}); };
const S = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const X = S('<path d="M6 6l12 12M18 6L6 18"/>');
const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.5 5.6v12.8L18.6 12z"/></svg>';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const touchy = matchMedia('(pointer: coarse)');
let seq = 0;

// videos = null يعني المكان ده صور بس. host: { upload, toast, fail, confirmBox, busy }
export function mediaManager(el, { images = [], videos = null, folder, current = null, currentLabel = 'الغلاف', pickMode = false }, host) {
  const photo = (u) => ({ id: ++seq, k: 'p', u });
  let items = images.map(photo);
  // مكان كل فيديو متسجل معاه (pos)، والقديم اللي من غير مكان بيبقى بعد الغلاف
  (videos || []).map((v, i) => ({ ...v, pos: Number.isInteger(v.pos) ? v.pos : i + 1 })).sort((a, b) => a.pos - b.pos).forEach((v) => items.splice(Math.min(v.pos, items.length), 0, { id: ++seq, k: 'v', url: v.url, posterUrl: v.poster }));
  let cur = pickMode ? items.find((x) => x.u === current) || (current ? null : items[0]) : null;
  const orphan = pickMode && current && !cur ? current : null; // صورة ظاهرة مش من القايمة
  const made = []; let job = null; let mute = false; let undo = null; let drag = null; let late = false;
  const nodes = new Map();
  el.classList.add('mm');
  el.innerHTML = `<div class="mm-g"><span class="mm-slot" hidden></span>
      <label class="mm-add"><input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden>${icon('image')}<span>أضف صور</span></label>
      ${videos ? `<label class="mm-add" data-va><input type="file" accept="video/*" hidden><i class="mm-pl">${PLAY}</i><span>أضف فيديو</span></label>` : ''}</div>
    <div class="mm-undo" hidden><span></span><button type="button">تراجع</button></div>
    <p class="imgs-hint"></p>
    ${videos ? '<label class="switch"><span>الفيديو من غير صوت<small>شغّله قبل ما تختار الفيديو لو فيه كلام أو دوشة</small></span><input type="checkbox" data-mute></label>' : ''}`;
  const $ = (s) => el.querySelector(s);
  const grid = $('.mm-g'); const slot = $('.mm-slot'); const adds = [...el.querySelectorAll('.mm-add')]; const bar = $('.mm-undo'); const hint = $('.imgs-hint');
  const isCur = (x, list = items) => x.k === 'p' && (pickMode ? x === cur : x === list.find((y) => y.k === 'p'));
  const pic = (x) => (x.k === 'v' ? x.pv || thumb(x.posterUrl) : x.pv || thumb(x.u));
  const word = (x) => (x.k === 'v' ? 'فيديو' : 'صورة');

  function node(x) {
    let n = nodes.get(x.id);
    if (!n) {
      n = document.createElement('div'); n.className = 'mm-i'; n.dataset.id = x.id; n.tabIndex = 0; n.setAttribute('role', 'button');
      n.innerHTML = `<img alt="" draggable="false">${x.k === 'v' ? `<i class="mm-pl">${PLAY}</i>` : ''}<span class="mm-n"></span><span class="mm-up"><i></i></span><button type="button" class="mm-x" aria-label="حذف">${X}</button>`;
      const im = n.querySelector('img'); im.onerror = () => { if (x.u && im.src !== img(x.u)) im.src = img(x.u); }; im.src = pic(x);
      nodes.set(x.id, n);
    }
    return n;
  }
  // الأرقام وعلامة الغلاف بتتحدث حتى أثناء السحب
  function label(list = items) {
    list.forEach((x, i) => {
      const n = node(x); const c = isCur(x, list);
      n.classList.toggle('cur', c); n.classList.toggle('ups', !!x.up);
      n.querySelector('.mm-n').textContent = c ? currentLabel : num(i + 1);
      n.setAttribute('aria-label', `${word(x)} ${num(i + 1)} من ${num(list.length)}`);
    });
  }
  const rects = () => new Map(items.map((x) => [x.id, nodes.get(x.id)?.isConnected ? nodes.get(x.id).getBoundingClientRect() : null]));
  function draw(from = rects()) {
    if (drag?.on) { late = true; return; }
    const keep = new Set(items.map((x) => x.id));
    nodes.forEach((n, id) => { if (!keep.has(id)) { n.remove(); nodes.delete(id); } });
    items.forEach((x, i) => { const n = node(x); if (grid.children[i + 1] !== n) grid.insertBefore(n, grid.children[i + 1] || null); });
    label();
    if (!calm.matches) items.forEach((x) => {
      const n = nodes.get(x.id); const a = from.get(x.id); const b = n.getBoundingClientRect();
      if (a && (Math.abs(a.left - b.left) > 1 || Math.abs(a.top - b.top) > 1)) n.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    if (videos) { const full = items.filter((x) => x.k === 'v').length >= VID_MAX; $('[data-va]').hidden = full || !!job; $('[data-mute]').disabled = !!job; }
    hint.textContent = job ? 'الفيديو بيتجهّز، سيب الصفحة مفتوحة لحد ما يخلص'
      : items.length > 1 ? `${touchy.matches ? 'اضغط مطولًا على أي' : 'اسحب أي'} ${videos ? 'صورة أو فيديو وحطه' : 'صورة وحطها'} في المكان اللي عايزه. دوسة سريعة ${touchy.matches ? '' : 'بالماوس '}بتفتحها كبيرة.${pickMode ? '' : ` أول صورة هي ${currentLabel}.`}`
      : 'تقدر تختار كذا صورة مرة واحدة.';
    bar.hidden = !undo; if (undo) bar.querySelector('span').textContent = undo.x.k === 'v' ? 'اتشال الفيديو' : 'اتشالت الصورة';
  }
  const moveTo = (x, to) => { const r = rects(); items.splice(items.indexOf(x), 1); items.splice(to, 0, x); draw(r); };
  function del(x) {
    if (x.up) return;
    const r = rects(); const i = items.indexOf(x); undo = { x, i, cur: x === cur }; items.splice(i, 1);
    if (x === cur) cur = items.find((y) => y.k === 'p') || null;
    draw(r);
  }
  bar.querySelector('button').onclick = () => { if (!undo) return; const r = rects(); items.splice(Math.min(undo.i, items.length), 0, undo.x); if (undo.cur) cur = undo.x; undo = null; draw(r); };

  // ---------- السحب: كل صورة بتتحرك بـ transform بس، والترتيب بيتثبت لما تسيبها ----------
  grid.addEventListener('pointerdown', (e) => {
    const n = e.target.closest('.mm-i');
    if (!n || e.target.closest('.mm-x') || e.button > 0 || drag) return;
    const touch = e.pointerType !== 'mouse';
    drag = { n, x: items.find((y) => y.id === Number(n.dataset.id)), pid: e.pointerId, touch, x0: e.clientX, y0: e.clientY, px: e.clientX, py: e.clientY, on: false };
    if (touch) { n.classList.add('press'); drag.timer = setTimeout(lift, 220); }
  });
  function lift() {
    const d = drag; if (!d || d.on) return;
    clearTimeout(d.timer); d.on = true; d.n.classList.remove('press');
    const g = grid.getBoundingClientRect(); d.gx = g.left; d.gy = g.top;
    d.slots = items.map((x) => { const r = nodes.get(x.id).getBoundingClientRect(); return { l: r.left - g.left, t: r.top - g.top, w: r.width, h: r.height }; });
    d.from = items.indexOf(d.x); d.to = d.from; d.order = [...items]; d.base = [...items];
    grid.classList.add('sorting'); document.documentElement.classList.add('mm-drag'); d.n.classList.add('lift');
    slot.hidden = false; place(); follow();
    if (navigator.vibrate) navigator.vibrate(12);
    d.raf = requestAnimationFrame(edge);
  }
  function place() {
    const d = drag; const s = d.slots[d.to];
    Object.assign(slot.style, { left: `${s.l}px`, top: `${s.t}px`, width: `${s.w}px`, height: `${s.h}px` });
    d.order.forEach((x, i) => { if (x === d.x) return; const a = d.slots[d.base.indexOf(x)]; const b = d.slots[i]; nodes.get(x.id).style.transform = a === b ? '' : `translate(${b.l - a.l}px,${b.t - a.t}px)`; });
    label(d.order);
  }
  function follow() {
    const d = drag; const g = grid.getBoundingClientRect(); const s = d.slots[d.from];
    const dx = d.px - d.x0 - (g.left - d.gx); const dy = d.py - d.y0 - (g.top - d.gy);
    d.n.style.transform = `translate(${dx}px,${dy}px) scale(1.07)`;
    // أقرب مكان لنص الصورة اللي في إيدك
    const cx = s.l + s.w / 2 + dx; const cy = s.t + s.h / 2 + dy; let best = d.to; let min = Infinity;
    d.slots.forEach((q, i) => { const m = Math.hypot(q.l + q.w / 2 - cx, q.t + q.h / 2 - cy) - (i === d.to ? s.w * 0.12 : 0); if (m < min) { min = m; best = i; } });
    if (best !== d.to) { d.to = best; d.order = d.base.filter((x) => x !== d.x); d.order.splice(best, 0, d.x); place(); }
  }
  // الصفحة بتنزل أو تطلع لوحدها لما تقرّب من الحرف
  function edge() {
    const d = drag; if (!d?.on) return;
    const top = 110; const bot = innerHeight - 130;
    const g = grid.getBoundingClientRect(); const z = d.slots[d.slots.length - 1];
    const up = g.top < top + 10; const down = g.top + z.t + z.h > bot - 20; // بتقف لما أول أو آخر صورة تبان
    const v = d.py < top && up ? -Math.min(1, (top - d.py) / 90) : d.py > bot && down ? Math.min(1, (d.py - bot) / 90) : 0;
    if (v) { const was = scrollY; window.scrollBy(0, v * 13); if (scrollY !== was) follow(); }
    d.raf = requestAnimationFrame(edge);
  }
  function finish(keep) {
    const d = drag; if (!d) return;
    clearTimeout(d.timer); d.n.classList.remove('press');
    if (!d.on) { drag = null; return; }
    if (d.done) return; d.done = true; cancelAnimationFrame(d.raf);
    if (!keep) { d.to = d.from; d.order = [...d.base]; place(); }
    const a = d.slots[d.from]; const b = d.slots[d.to];
    d.n.classList.add('drop'); d.n.style.transform = b === a ? 'none' : `translate(${b.l - a.l}px,${b.t - a.t}px)`;
    d.on = 'end';
    setTimeout(() => {
      const gone = new Set(d.order); const added = items.filter((x) => !gone.has(x)); // صور خلصت أو اتضافت أثناء السحب
      const live = new Set(items); items = [...d.order.filter((x) => live.has(x)), ...added];
      grid.classList.remove('sorting'); document.documentElement.classList.remove('mm-drag'); d.n.classList.remove('lift', 'drop'); slot.hidden = true;
      nodes.forEach((n) => { n.style.transform = ''; });
      drag = null; late = false; draw(new Map());
    }, calm.matches ? 0 : 190);
  }
  const live = () => el.isConnected;
  const onMove = (e) => {
    const d = drag; if (!d || e.pointerId !== d.pid || d.done) return;
    d.px = e.clientX; d.py = e.clientY;
    if (!d.on) { const far = Math.hypot(d.px - d.x0, d.py - d.y0); if (d.touch) { if (far > 10) finish(false); } else if (far > 5) { quiet = true; lift(); } return; }
    e.preventDefault(); follow();
  };
  let quiet = false; // السحب ما يتحسبش دوسة
  const onUp = (e) => { if (drag && e.pointerId === drag.pid) { if (drag.on) { quiet = true; setTimeout(() => { quiet = false; }, 60); } finish(true); } };
  const onKey = (e) => { if (e.key === 'Escape' && drag?.on) { e.preventDefault(); finish(false); } };
  const wire = (f) => { f.call(window, 'pointermove', onMove, { passive: false }); f.call(window, 'pointerup', onUp); f.call(window, 'pointercancel', onUp); f.call(window, 'keydown', onKey); };
  wire(window.addEventListener);
  window.addEventListener('hashchange', function off() { setTimeout(() => { if (live()) return; window.removeEventListener('hashchange', off); if (drag) { cancelAnimationFrame(drag.raf); clearTimeout(drag.timer); drag = null; document.documentElement.classList.remove('mm-drag'); } wire(window.removeEventListener); }, 0); });
  grid.addEventListener('touchmove', (e) => { if (drag?.on && e.cancelable) e.preventDefault(); }, { passive: false });
  grid.addEventListener('contextmenu', (e) => { if (e.target.closest('.mm-i')) e.preventDefault(); });
  grid.addEventListener('dragstart', (e) => e.preventDefault());
  grid.addEventListener('click', (e) => {
    const n = e.target.closest('.mm-i'); if (!n) return;
    if (quiet) { quiet = false; return; }
    const x = items.find((y) => y.id === Number(n.dataset.id)); if (!x) return;
    if (e.target.closest('.mm-x')) del(x); else if (!x.up) view(x);
  });
  grid.addEventListener('keydown', (e) => { if (e.target.classList.contains('mm-i') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); } });

  // ---------- دوسة سريعة: تتفتح كبيرة ومعاها الأوامر ----------
  function view(x) {
    const d = document.createElement('dialog'); d.className = 'mm-v'; document.body.append(d);
    const paint = () => {
      const i = items.indexOf(x); const c = isCur(x);
      d.innerHTML = `<div class="mm-vt"><b>${word(x)} ${num(i + 1)} من ${num(items.length)}</b><button type="button" data-a="close" aria-label="إغلاق">${X}</button></div>
        <div class="mm-vm">${x.k === 'v' ? `<video src="${esc(x.src || x.url)}" poster="${esc(x.pv || img(x.posterUrl))}" controls playsinline preload="none"></video>` : `<img src="${esc(img(x.u))}" alt="">`}</div>
        <div class="mm-vb"><button type="button" data-a="prev" ${i ? '' : 'disabled'}>${x.k === 'v' ? 'قدّمه' : 'قدّمها'}</button><button type="button" data-a="next" ${i < items.length - 1 ? '' : 'disabled'}>${x.k === 'v' ? 'أخّره' : 'أخّرها'}</button>
        ${x.k === 'p' ? `<button type="button" data-a="cover" ${c ? 'disabled' : ''}>${c ? (pickMode ? currentLabel : 'دي الغلاف') : pickMode ? 'خليها الظاهرة' : `خليها ${currentLabel}`}</button>` : ''}<button type="button" data-a="del" class="bad">حذف</button></div>`;
    };
    d.addEventListener('click', (e) => {
      if (e.target === d) return d.close();
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; const i = items.indexOf(x);
      if (a === 'close') return d.close();
      if (a === 'del') { d.close(); return del(x); }
      if (a === 'prev') moveTo(x, i - 1);
      if (a === 'next') moveTo(x, i + 1);
      if (a === 'cover') { if (pickMode) { cur = x; draw(); } else moveTo(x, items.findIndex((y) => y.k === 'p')); }
      // الأزرار بس اللي بتتغير، عشان الصورة ما ترمش
      const old = d.querySelector('.mm-vm'); paint(); d.querySelector('.mm-vm').replaceWith(old);
      (d.querySelector(`[data-a="${a}"]:not(:disabled)`) || d.querySelector('[data-a="close"]')).focus();
    });
    d.addEventListener('close', () => { d.remove(); });
    paint(); d.showModal();
  }

  // ---------- الإضافة ----------
  adds[0].querySelector('input').onchange = (e) => { const f = [...e.target.files]; e.target.value = ''; addPhotos(f); };
  if (videos) { adds[1].querySelector('input').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) addVideo(f); }; $('[data-mute]').onchange = (e) => { mute = e.target.checked; }; }
  el.addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); el.classList.add('drag'); } });
  el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('drag'); });
  el.addEventListener('drop', (e) => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); el.classList.remove('drag'); const f = [...e.dataTransfer.files]; addPhotos(f); const v = videos && f.find((q) => /^video\//.test(q.type)); if (v) addVideo(v); });
  const pct = (x, p) => { const n = nodes.get(x.id); if (n) n.querySelector('.mm-up i').style.width = `${p}%`; };
  const drop = (x) => { items = items.filter((y) => y !== x); };
  async function addPhotos(files) {
    files = files.filter((f) => /^image\//.test(f.type)); if (!files.length) return;
    undo = null; const r = rects();
    // بتظهر على طول بنفس ترتيب اختيارك، وتقدر تحركها وهي بترفع
    const jobs = files.map((f) => ({ f, x: { id: ++seq, k: 'p', up: true, pv: URL.createObjectURL(f) } }));
    items.push(...jobs.map((j) => j.x)); host.busy(jobs.length); draw(r);
    let k = 0; let ok = 0;
    const worker = async () => {
      while (k < jobs.length) {
        const { f, x } = jobs[k++]; let p = 8; pct(x, p); const t = setInterval(() => { if (p < 90) pct(x, p += 6); }, 400);
        try { x.u = await host.upload(f, folder); x.up = false; ok++; if (pickMode && !cur && !orphan) cur = x; } catch (err) { drop(x); host.fail(err, err.message?.startsWith('نوع') ? err.message : 'صورة ماترفعتش'); }
        clearInterval(t); host.busy(-1); if (drag?.on) nodes.get(x.id)?.classList.toggle('ups', !!x.up); draw();
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    if (ok) host.toast(ok === 1 ? 'الصورة اترفعت' : `اترفع ${num(ok)} صور`);
  }
  async function addVideo(file) {
    if (job) return;
    if (items.filter((x) => x.k === 'v').length >= VID_MAX) return host.toast(`آخرك ${num(VID_MAX)} فيديوهات للشاليه`, true);
    undo = null; job = true; host.busy(1); let x = null; draw();
    try {
      const m = await import('./video.js?v=1');
      const src = await m.openVideo(file);
      if (src.sec > m.MAX_SEC + 1 && !(await host.confirmBox('الفيديو طويل', `مدته ${num(Math.round(src.sec))} ثانية. هناخد أول ${num(m.MAX_SEC)} ثانية بس. لو عايز جزء تاني، قصّه من الموبايل الأول.`, 'خد أول ٤٥ ثانية'))) return;
      x = { id: ++seq, k: 'v', up: true, pv: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' }; items.push(x); draw();
      const r = await m.makeVideo(src, { mute, onPct: (p) => pct(x, p) });
      if (r.blob.size > 25 * 1024 * 1024) throw Object.assign(new Error('الفيديو لسه كبير بعد الضغط. قصّره وجرّب تاني'), { user: true });
      Object.assign(x, { up: false, blob: r.blob, pb: r.poster, src: URL.createObjectURL(r.blob), pv: URL.createObjectURL(r.poster) });
      const n = nodes.get(x.id); if (n) { n.querySelector('img').src = x.pv; n.classList.remove('ups'); }
      host.toast('الفيديو جاهز. احفظ الشاليه عشان يترفع');
    } catch (e) { if (x) drop(x); host.fail(e, e.user ? e.message : 'الفيديو ما اتجهّزش، جرّب تاني'); }
    finally { job = null; host.busy(-1); draw(); }
  }
  draw();
  return {
    get list() { return items.filter((x) => x.k === 'p' && x.u).map((x) => x.u); },
    get current() { return cur?.u ?? orphan ?? null; },
    // بيرفع الفيديوهات الجديدة بس، ومع كل واحد مكانه وسط الصور
    async saveVideos() {
      for (const v of items) {
        if (v.k !== 'v' || v.url) continue;
        if (!v.posterUrl) v.posterUrl = await host.upload(v.pb, 'chalets');
        const path = `chalets/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.mp4`;
        const { error } = await sb.storage.from('videos').upload(path, v.blob, { contentType: 'video/mp4', cacheControl: '31536000' });
        if (error) throw error;
        v.url = sb.storage.from('videos').getPublicUrl(path).data.publicUrl; made.push(v);
      }
      const out = items.map((v, pos) => ({ v, pos })).filter((o) => o.v.k === 'v').map(({ v, pos }) => ({ url: v.url, poster: v.posterUrl, pos }));
      await dropVideos(made.filter((m) => !items.includes(m)));
      return out;
    },
  };
}
