// مميزات الضيف: المفضلة، وبياناته، وطلباته
// من غير تسجيل: محفوظين على موبايله. ولو سجّل (ضيوف مُحارب): محفوظين على حسابه وبيظهروا على أي موبايل
import { sb } from './lib.js?v=38';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=19';
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };

export const favs = () => get('aqar-fav', []);
export const isFav = (id) => favs().includes(id);
export function toggleFav(id) {
  const f = favs();
  const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.unshift(id);
  set('aqar-fav', f.slice(0, 50));
  pushAcc({ favs: f.slice(0, 50) });
  return i < 0;
}

export const me = () => get('aqar-me', {});
export const saveMe = (name, phone, email) => { const em = email || me().email || ''; set('aqar-me', { name, phone, ...(em ? { email: em } : {}) }); pushAcc({ name, phone }); };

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

// ---------- ضيوف مُحارب (حساب الزبون) ----------
export let ACC = null; // { id, email, name, phone }
const accListeners = [];
export const onAcc = (fn) => { accListeners.push(fn); };
const fire = () => accListeners.forEach((fn) => { try { fn(ACC); } catch { /* */ } });
function pushAcc(patch) {
  if (!ACC) return;
  Object.assign(ACC, patch);
  sb.from('guests').update({ ...patch, updated_at: new Date().toISOString() }).eq('user_id', ACC.id).then(() => {});
}
async function loadAcc(user) {
  if (!user) { ACC = null; fire(); return; }
  let { data: g } = await sb.from('guests').select('*').eq('user_id', user.id).maybeSingle();
  if (!g) { const m = me(); const r = await sb.from('guests').insert({ user_id: user.id, name: m.name || null, phone: m.phone || null, favs: favs() }).select('*').maybeSingle(); g = r.data || { favs: [] }; }
  // نجمع المفضلة اللي على الموبايل مع اللي على الحساب
  const merged = [...new Set([...(g.favs || []), ...favs()])].slice(0, 50);
  set('aqar-fav', merged);
  if (merged.length !== (g.favs || []).length) await sb.from('guests').update({ favs: merged }).eq('user_id', user.id);
  if (g.name || g.phone) set('aqar-me', { ...me(), name: g.name || me().name || '', phone: g.phone || me().phone || '' });
  ACC = { id: user.id, email: user.email, name: g.name || '', phone: g.phone || '' };
  // نربط الطلبات اللي اتبعتت من الموبايل ده بالحساب
  for (const r of reqs().slice(0, 10)) sb.rpc('link_request_to_me', { p_id: r.id, p_phone: r.phone || ACC.phone || '' }).then(() => {});
  // والطلبات اللي اتكتب فيها نفس الإيميل (حتى لو من موبايل تاني)
  sb.rpc('link_requests_by_email').then(() => {});
  fire();
}
sb.auth.getSession().then(({ data }) => loadAcc(data.session?.user || null));
sb.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') loadAcc(session?.user || null); });
export async function signInEmail(email) {
  const back = new URL(location.pathname, location.origin).href;
  return sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: back } });
}
// كود الدخول اللي بيوصل على الإيميل (بدل ما يدوس على لينك)
export const verifyCode = (email, token) => sb.auth.verifyOtp({ email, token, type: 'email' });
// الدخول بحساب جوجل: بنعرض الزرار بس لو جوجل متفعّل في Supabase
export async function googleOn() {
  try { const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } }); const j = await r.json(); return !!j?.external?.google; } catch { return false; }
}
export function signInGoogle() {
  return sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL(location.pathname, location.origin).href } });
}
export async function signOutAcc() { await sb.auth.signOut(); ACC = null; fire(); }
