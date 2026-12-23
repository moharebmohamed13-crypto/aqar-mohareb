// رسايل العميل بالإنجليزي. العربي مكانه b.js و admin.js زي ما هو
const EM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const nf = new Intl.NumberFormat('en-US');
const egp = (n) => `EGP ${nf.format(Number(n) || 0)}`;
const day = (s) => { const [, m, d] = String(s).split('-').map(Number); return `${d} ${EM[m - 1]}`; };
const nightsOf = (r) => Math.round((new Date(r.check_out) - new Date(r.check_in)) / 864e5) || 0;
const slugOf = (c) => String(c?.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
const link = (c) => { const s = slugOf(c); return s ? `https://aqarmohareb.com/${s}` : c?.id ? `https://aqarmohareb.com/chalet.html?id=${c.id}` : ''; };
const hi = (n) => { const w = String(n || '').trim(); return !w || w.startsWith('عميل واتساب') ? 'Hello' : `Hello ${w.split(/\s+/)[0]}`; };
const nameEn = (c) => { const t = String(c?.title_en || '').trim(); return t && t !== c.code && !/[\u0600-\u06FF]/.test(t) ? t : ''; };
const till = (h) => new Date(h).toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' });

// r: name, ref, chalet {id, code, title_en}, check_in, check_out, guests, total, deposit, arboun, hold_until, map_url
export function enMsgs(r) {
  const c = r.chalet || {}; const tot = Number(r.total) || 0; const dep = Number(r.deposit) || 0; const arb = Number(r.arboun) || 0; const n = nightsOf(r);
  const stay = `Check-in: ${day(r.check_in)}\nCheck-out: ${day(r.check_out)}\nNights: ${n}`;
  const dates = `Chalet: ${c.code || ''}\n${stay}`;
  const photos = [`Chalet: ${c.code || ''}`, nameEn(c), ...(link(c) ? ['Photos:', link(c)] : [])].filter(Boolean).join('\n');
  const sums = (got) => [`Rent total: ${egp(tot)}`, ...(dep ? [`Refundable deposit: ${egp(dep)}`, `Total: ${egp(tot + dep)}`] : []), ...(arb ? [`${got ? 'Down payment (received)' : 'Down payment'}: ${egp(arb)}`] : []), `Due on arrival: ${egp(tot + dep - arb)}`].join('\n');
  const bill = `${r.ref ? `Booking no.: ${r.ref}\n` : ''}${photos}\n\n${stay}${r.guests ? `\nGuests: ${r.guests}` : ''}\n\n${sums(false)}`;
  const due = r.due ?? tot + dep - arb;
  const words = { chalet: `${c.code || ''}${nameEn(c) ? ` (${nameEn(c)})` : ''}`, 'check-in': day(r.check_in), 'check-out': day(r.check_out), nights: String(n), link: link(c), location: r.map_url || '', due: due ? egp(due) : '', deposit: dep ? egp(dep) : '', name: r.name || '' };
  // السطر اللي معلومته مش موجودة بيتشال كله، ومعاه عنوانه
  const fill = (tpl, over = {}) => { const m = { ...words, ...over }; const none = (x) => [...String(x || '').matchAll(/\{([^}]+)\}/g)].some(([, w]) => w in m && !m[w]);
    return String(tpl || '').replace(/^You get it back after.*\n?/gm, (x) => (dep ? x : ''))
      .split('\n').filter((l, i, a) => !none(l) && !(/:\s*$/.test(l) && none(a[i + 1]))).join('\n')
      .replace(/\{([^}]+)\}/g, (x, w) => (w in m ? m[w] : x)).replace(/\n{3,}/g, '\n\n').trim(); };
  const H = hi(r.name);
  return {
    reply: (tpl, more) => `${H}, the chalet is available\n\n${bill}${r.hold_until ? `\n\nThe chalet is held for you${more ? '' : ' for one hour'}\nUntil: ${till(r.hold_until)}\nNeed more time? Just tell me.` : ''}\n\n${fill(tpl)}`,
    pay: (tpl) => `${H}, your booking is registered, only the down payment is left\n\n${bill}\n\n${fill(tpl)}`,
    no: () => `${H}\n\nSorry, the chalet is not available on these dates\n\n${dates}\n\nIf you would like me to suggest another chalet, just tell me.\n\nAll chalets:\nhttps://aqarmohareb.com`,
    done: (tpl) => { const b = fill(tpl); const k = '\n\nCheck-in time'; return `${H}\n\n${b.includes(k) ? b.replace(k, () => `\n\n${sums(true)}${k}`) : `${b}\n\n${sums(true)}`}`; },
    remind: () => `The time is up and the chalet is no longer held for you\n\n${dates}\n\nIf you still want it, tell me and I will hold it for you again.`,
    gone: () => `The booking was cancelled because the down payment was not received\n\n${r.ref ? `Booking no.: ${r.ref}\n` : ''}${dates}\n\nIf you still want it, tell me and I will book it for you again.`,
    fill: (tpl, over) => `${H}\n\n${fill(tpl, over)}`,
  };
}
// اختيار لغة الرسالة: عربي | English
export const langPick = (l) => `<div class="lgp" role="group" aria-label="لغة الرسالة"><span>لغة الرسالة</span><div><button type="button" data-lgp="ar" aria-pressed="${l !== 'en'}">عربي</button><button type="button" data-lgp="en" aria-pressed="${l === 'en'}" lang="en">English</button></div></div>`;
