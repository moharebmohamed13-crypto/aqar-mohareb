// نسخة معاينة: بتقرا بس، ومش بتكتب أي حاجة في قاعدة البيانات
const J = {}; const get = (f) => (J[f] ||= fetch(new URL(f === 'villages' ? 'villages.json' : `../data/${f}.json`, import.meta.url), { cache: 'no-cache' }).then((r) => r.json()).catch(() => null));
const SRC = { chalets: () => get('chalets'), villages: () => get('villages'), price_offers: () => get('offers'), reviews: () => get('reviews'), guide_places: () => get('places'), site_settings: () => get('site'),
  blocked_dates: async () => Object.entries((await get('avail')) || {}).flatMap(([chalet_id, d]) => d.map((day) => ({ chalet_id, day }))) };
class Q {
  constructor(t) { this.t = t; this.w = []; }
  f(fn) { this.w.push(fn); return this; }
  select() { return this; } order() { return this; } or() { return this; }
  insert() { this.bad = 1; return this; } update() { this.bad = 1; return this; } upsert() { this.bad = 1; return this; } delete() { this.bad = 1; return this; }
  eq(k, v) { return this.f((x) => !(k in x) || String(x[k]) === String(v)); }
  in(k, a) { return this.f((x) => a.map(String).includes(String(x[k]))); }
  gte(k, v) { return this.f((x) => x[k] >= v); } lte(k, v) { return this.f((x) => x[k] <= v); } lt(k, v) { return this.f((x) => x[k] < v); } gt(k, v) { return this.f((x) => x[k] > v); }
  ilike(k, v) { const s = String(v).replace(/\\/g, '').toLowerCase(); return this.f((x) => String(x[k]).toLowerCase() === s); }
  limit(n) { this.n = n; return this; } maybeSingle() { this.one = 1; return this; } single() { this.one = 1; return this; }
  async run() { if (this.bad) return { data: null, error: { message: 'preview' } }; let r = ((await (SRC[this.t] || (async () => []))()) || []).filter((x) => this.w.every((f) => f(x))); if (this.n) r = r.slice(0, this.n); return { data: this.one ? r[0] || null : r, error: null }; }
  then(a, b) { return this.run().then(a, b); }
}
const no = async () => ({ data: { user: null, session: null }, error: { message: 'preview' } });
export const mock = { from: (t) => new Q(t), rpc: async () => ({ data: null, error: { message: 'preview' } }),
  auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signInWithOtp: no, verifyOtp: no, signInWithOAuth: no, signOut: no } };
