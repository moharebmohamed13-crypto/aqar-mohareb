// فحص رسايل العميل والمالك: بيجرّب كل رسالة في كل حالة، ويوقف لو واحدة ناقصها لينك أو رقم أو سعر.
// تشغيل: node scripts/check-messages.mjs   (لازم ينجح قبل أي تعديل في الرسايل، وبيشتغل لوحده مع كل رفع)
import { readFile } from 'node:fs/promises';
import { clientMsgs, msgGaps } from '../msg.js';
import { idsLine, ownerText, askOwnerText, accountText, paidText } from '../comm.js';

// نفس شكل النصوص اللي في «رسايل الواتساب» (من غير بيانات التحويل الحقيقية)
const TPL = {
  ar: { confirm: 'عشان تأكد الحجز:\n1- حوّل العربون على InstaPay\nالرقم: 01000000000\nباسم: محارب\n2- ابعتلي صورة التحويل\n3- ابعتلي صور البطايق وش وضهر',
    booked: 'تم تأكيد الحجز\n\nالشاليه: {الشاليه}\nالوصول: {الوصول}\nالمغادرة: {المغادرة}\nالليالي: {الليالي}\n\nالاستلام: من 1 لـ 2 الظهر\nالتسليم: من 11 لـ 12 الظهر\n\nتفاصيل الشاليه:\n{اللينك}\n\nلوكيشن القرية:\n{اللوكيشن}\n\nتعليمات الشاليه والقرية:\nhttps://aqarmohareb.com/rules\n\nنورتنا.',
    arrive: 'مستنينك بكره\n\nالشاليه: {الشاليه}\nالاستلام: من 1 لـ 2 الظهر\n\nالمطلوب عند الوصول: {المطلوب}\nمنهم تأمين بيرجعلك: {التأمين}\n\nInstaPay: 01000000000\nباسم: محارب\nحوّل وابعتلي صورة التحويل\n\nاللوكيشن:\n{اللوكيشن}\n\nللمساعدة: 01090400081',
    leave: 'النهارده ميعاد المغادرة\n\nالشاليه: {الشاليه}\nالتأمين: {التأمين}\nبيرجعلك بعد استلام الشاليه لو مفيش تلفيات.\n\nنورتنا.',
    review: 'أهلًا بحضرتك\n\nيا رب تكون الإقامة عجبتك.\n\nاكتبه من هنا، دقيقة واحدة:\n{اللينك}\n\nشكرًا لثقتك فينا.' },
  en: { confirm: 'To confirm your booking:\n1- Send the down payment on InstaPay\nNumber: 01000000000\nName: Mohareb\n2- Send me the transfer receipt\n3- Send me photos of your ID (front and back) or passport',
    booked: 'Your booking is confirmed\n\nChalet: {chalet}\nCheck-in: {check-in}\nCheck-out: {check-out}\nNights: {nights}\n\nCheck-in time: 1 to 2 PM\nCheck-out time: 11 AM to 12 PM\n\nChalet details:\n{link}\n\nResort location:\n{location}\n\nSee you soon.',
    arrive: 'See you tomorrow\n\nChalet: {chalet}\nCheck-in time: 1 to 2 PM\n\nTo pay on arrival: {total due}\nIncluding a refundable deposit: {deposit}\n\nInstaPay: 01000000000\nName: Mohareb\nSend it and share the transfer receipt with me\n\nLocation:\n{location}\n\nFor help: 01090400081',
    leave: 'Today is your check-out day\n\nChalet: {chalet}\nDeposit: {deposit}\nYou get it back after the chalet is checked, if there is no damage.\n\nThank you.',
    review: 'I hope you enjoyed your stay.\n\nWrite it here, it takes one minute:\n{link}\n\nThank you.' },
};
const TOK = 'Ab12Cd34Ef56Gh'; const MAP = 'https://maps.app.goo.gl/abc123?g_st=iwb'; const REV = 'https://aqarmohareb.com/r?0a1b2c3d4e5f6a7b8c9d';
let n = 0; const bad = [];
const fail = (where, why, text) => bad.push(`${where}\n   ${why}\n${String(text).split('\n').map((x) => `   | ${x}`).join('\n')}`);
const digits = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,]/g, '');
const dig = (text, x) => new RegExp(`(^|\\D)${x}(\\D|$)`, 'm').test(digits(text));

for (const lang of ['ar', 'en']) for (const ref of ['', '4821']) for (const hold of ['', '2027-01-01T21:58:00Z']) for (const dep of [0, 2000]) for (const hk of [0, 500])
  for (const guests of [null, 4]) for (const name of ['', 'أحمد علي', 'عميل واتساب 3']) for (const title of ['', 'LA029', 'شاليه ٣ غرف دور أرضي']) {
    const t = TPL[lang]; const total = 7000 + hk; const arb = 3500; const rest = total - arb;
    const r = { name, ref, hold_until: hold, deposit: dep, housekeeping: hk, guests, total, arboun: arb, check_in: '2026-12-31', check_out: '2027-01-02', map_url: MAP, chalet: { id: 'x', code: 'LA029', title, title_en: title ? 'Three-bedroom chalet' : '' } };
    const m = clientMsgs(r, lang); const pay = idsLine(t.confirm, TOK, lang === 'en'); const over = lang === 'en' ? { link: REV } : { 'اللينك': REV };
    const all = { reply: m.reply(pay, false), reply2: m.reply(pay, true), pay: m.pay(pay), done: m.done(t.booked), arrive: m.fill(t.arrive), leave: m.fill(t.leave), review: m.fill(t.review, over), ids: m.ids(TOK), no: m.no(), remind: m.remind(), gone: m.gone(),
      full: clientMsgs({ ...r, arboun: total }, lang).done(t.booked) };
    for (const [k, text] of Object.entries(all)) {
      n++; const kind = { reply2: 'reply', full: 'done' }[k] || k; const where = `${lang} ${k} (عربون ${arb}، تأمين ${dep}، هاوس ${hk}، ${title || 'من غير اسم'})`;
      const g = msgGaps(kind, text, r); if (g.length) fail(where, `ناقصها: ${g.join('، ')}`, text);
      if (/\n{3,}|^\s|\s$/.test(text)) fail(where, 'سطور فاضية زيادة', text);
      if (['reply', 'reply2', 'pay', 'done'].includes(k)) { if (![total, arb, rest].every((x) => dig(text, x))) fail(where, `الحساب مش مظبوط: المفروض ${total} و${arb} و${rest}`, text); }
      if (['reply', 'pay', 'done'].includes(k) && dep) { if (!dig(text, dep)) fail(where, 'التأمين مش مكتوب', text); if (dig(text, total + dep)) fail(where, 'التأمين محسوب جوه إجمالي الإيجار', text); if (!dig(text, rest + dep)) fail(where, 'إجمالي اللي هيدفعه عند الوصول مش مكتوب', text); }
      if (k === 'arrive' && !dig(text, rest + dep)) fail(where, 'إجمالي اللي هيدفعه عند الوصول مش مكتوب', text);
      if (!dep && /تأمين|التأمين|deposit/i.test(text.replace(/down payment/gi, ''))) fail(where, 'مكتوب تأمين والحجز من غير تأمين', text);
      if (lang === 'en' && /[\u0600-\u06FF]/.test(text.replace(/^Hello.*$/m, ''))) fail(where, 'كلام عربي في رسالة إنجليزي', text);
    }
  }
// دفع كله ومفيش تأمين: «مستنينك» من غير InstaPay ولا مبلغ
for (const lang of ['ar', 'en']) { n++; const text = clientMsgs({ total: 7000, arboun: 7000, deposit: 0, due: 0, check_in: '2026-12-31', check_out: '2027-01-02', map_url: MAP, chalet: { code: 'LA029' } }, lang).fill(TPL[lang].arrive);
  if (/InstaPay|\{|المطلوب|To pay|تأمين/.test(text) || !text.includes(MAP)) fail(`${lang} مستنينك مدفوع كله`, 'طالب فلوس من عميل دفع كله', text); }
// الحارس نفسه لازم يمسك الرسالة الناقصة
{ const r = { deposit: 2000, total: 7000, arboun: 3500, check_in: '2026-12-31', check_out: '2027-01-02', map_url: '', chalet: { code: 'LA029' } }; const m = clientMsgs(r, 'ar');
  const must = (kind, text, over, what) => { n++; if (!msgGaps(kind, text, { ...r, ...over }).includes(what)) fail('الحارس', `ما مسكش: ${what}`, text); };
  must('reply', m.reply(idsLine(TPL.ar.confirm, undefined)), {}, 'لينك صور البطايق'); must('reply', m.reply(idsLine(TPL.ar.confirm.replace('01000000000', ''), TOK)), {}, 'رقم إنستا باي');
  must('done', m.done(TPL.ar.booked), {}, 'لوكيشن القرية'); must('reply', '', { arboun: 0 }, 'مبلغ العربون'); must('done', '', { total: 0 }, 'السعر'); must('ids', m.ids(''), {}, 'لينك صور البطايق'); must('leave', 'الشاليه: {كلمة}', {}, 'كلمة في نص الرسالة'); }
// رسالة صاحب الشاليه: من غير سعر العميل ولا العمولة
for (const ids of ['', 'f'.repeat(32)]) for (const given of [0, 1000]) { n++; const text = ownerText({ code: 'LA029', unit: '12', check_in: '2026-12-31', check_out: '2027-01-02', guests: 4, rent: 9000, commission: 1000, housekeeping: 500, wk: 0, we: 2, weP: 4500, ids, given });
  if (/undefined|NaN|null/.test(text) || !dig(text, 8500) || dig(text, 9000) || dig(text, 9500) || dig(text, 4500) || /عمول/.test(text) || (ids && !text.includes(`ids?v=${ids}`))) fail('المالك', 'الحساب أو اللينك مش مظبوط', text); }
{ n++; const b = { code: 'Princess', check_in: '2026-12-31', check_out: '2027-01-02', R: 11000, rent: 10000, wk: 0, wkP: 4500, we: 2, weP: 5000, hk: 500, given: 0, left: 10500 };
  const text = accountText([b]); if (/undefined|NaN|null|عمول/.test(text) || !dig(text, 5000) || !dig(text, 10000) || !dig(text, 10500) || dig(text, 11000)) fail('حساب المالك', 'سعر الليلة أو الحساب مش مظبوط', text); }
{ n++; const b = { code: 'Princess', check_in: '2026-12-31', check_out: '2027-01-02', now: 4000, given: 4000, left: 6500 };
  const text = paidText({ amount: 4000, dep: true, list: [b], total: 6500 }); if (/undefined|NaN|null|عمول/.test(text) || !/العربون/.test(text) || !dig(text, 4000) || !dig(text, 6500)) fail('دفعة المالك', 'الواصل أو الباقي مش مظبوط', text);
  if (/الباقي/.test(paidText({ amount: 4000, list: [{ ...b, left: null }], total: null }))) fail('دفعة المالك', 'الباقي اتكتب من غير عمولة', ''); }
for (const brief of [true, false]) { n++; const text = askOwnerText({ code: 'LA029', unit: '12', check_in: '2026-12-31', check_out: '2027-01-02', name: 'أحمد', brief }); if (/undefined|NaN|ج/.test(text.replace(/الخروج|يجي/g, '')) || !/فاضي/.test(text)) fail('اسأل المالك', 'الرسالة مش مظبوطة', text); }
// ممنوع نص رسالة يتكتب في مكان تاني غير msg.js، ده اللي سبب مشكلة اللينك الناقص
for (const f of ['b.js', 'admin.js']) { n++; const s = await readFile(new URL(`../${f}`, import.meta.url), 'utf8'); if (/الشاليه متاح\\n|الباقي عند الوصول: \$\{|العربون: \$\{money/.test(s.replace(/`أهلًا، كمّلت حجزي[^`]*`/g, ''))) fail(f, 'فيه نص رسالة مكتوب بره msg.js', ''); }

if (bad.length) { console.error(`${bad.length} مشكلة في الرسايل:\n\n${bad.slice(0, 12).join('\n\n')}`); process.exit(1); }
console.log(`تمام: ${n} رسالة اتفحصت، ومفيش حاجة ناقصة`);
