// مميزات الضيف من غير تسجيل: المفضلة، وبياناته، وطلباته (محفوظين على موبايله)
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem('old:' + k) || 'null'); return v ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem('old:' + k, JSON.stringify(v)); } catch { /* */ } };

export const favs = () => get('aqar-fav', []);
export const isFav = (id) => favs().includes(id);
export function toggleFav(id) {
  const f = favs();
  const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.unshift(id);
  set('aqar-fav', f.slice(0, 50));
  return i < 0;
}

export const me = () => get('aqar-me', {});
export const saveMe = (name, phone) => set('aqar-me', { name, phone });

export const reqs = () => get('aqar-reqs', []);
export function addReq(id, phone) {
  const r = reqs().filter((x) => x.id !== id);
  r.unshift({ id: Number(id), phone });
  set('aqar-reqs', r.slice(0, 20));
}

export const heartSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';

// رسالة صغيرة تحت الشاشة
export function note(text) {
  let el = document.getElementById('x-note');
  if (!el) { el = document.createElement('div'); el.id = 'x-note'; el.className = 'x-note'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(note.t);
  note.t = setTimeout(() => el.classList.remove('on'), 2600);
}
