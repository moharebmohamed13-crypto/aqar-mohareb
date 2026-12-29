// نسخة معاينة: بيانات محفوظة، من غير أي اتصال بقاعدة البيانات
import DB from './data.js';
class Q {
  constructor(t) { this.r = structuredClone(DB[t] || []); this.o = []; }
  f(fn) { this.r = this.r.filter(fn); return this; }
  select() { return this; }
  eq(k, v) { return this.f((x) => String(x[k]) === String(v)); }
  neq(k, v) { return this.f((x) => String(x[k]) !== String(v)); }
  in(k, a) { return this.f((x) => a.map(String).includes(String(x[k]))); }
  gte(k, v) { return this.f((x) => x[k] != null && x[k] >= v); }
  lte(k, v) { return this.f((x) => x[k] != null && x[k] <= v); }
  ilike(k, v) { const s = String(v).replace(/\\/g, '').toLowerCase(); return this.f((x) => String(x[k]).toLowerCase() === s); }
  or() { return this; }
  order(k, o) { this.o.push([k, o && o.ascending === false ? -1 : 1]); return this; }
  limit(n) { this.n = n; return this; }
  maybeSingle() { this.one = 1; return this; }
  single() { return this.maybeSingle(); }
  then(a, b) {
    const r = this.r.sort((x, y) => { for (const [k, d] of this.o) { if (x[k] === y[k]) continue; if (x[k] == null) return 1; if (y[k] == null) return -1; return (x[k] < y[k] ? -1 : 1) * d; } return 0; });
    const out = this.n ? r.slice(0, this.n) : r;
    return Promise.resolve({ data: this.one ? out[0] || null : out, error: null }).then(a, b);
  }
}
export const createClient = () => ({
  from: (t) => new Q(t),
  rpc: async (n) => (n === 'client_count' ? { data: 0, error: null } : { data: null, error: { message: 'preview' } }),
});
