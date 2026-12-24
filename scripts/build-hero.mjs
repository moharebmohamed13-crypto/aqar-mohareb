// الهيرو من إعدادات لوحة التحكم: الصورة (٣ مقاسات webp) + العنوان والسطر الصغير في index.html
// المصدر: HERO_SRC (لو اتكتب يدوي) ← hero_images[0] ← hero_image ← hero.jpg اللي في الريبو
// الإعدادات بتتقري من Supabase مباشرة (مش من /data/site.json اللي عليه كاش ١٠ دقايق)،
// ولو Supabase مش بيرد بنقرا data/site.json من الريبو نفسه.
// لو الصورة ما اتغيرتش (نفس الرابط في img/hero.json) مش بنعيد تصغيرها.
// خروج بكود ٣ = محتاج sharp ومش متسطب (الـ workflow بيسطبه ويعيد).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const API = 'https://opsidojhkffasrescocy.supabase.co/rest/v1/site_settings?select=hero_image,hero_images,hero_title,hero_eyebrow,hero_subtitle,hero_plain,hero_title_en,hero_eyebrow_en,updated_at&id=eq.1';
const KEY = process.env.SUPABASE_KEY || 'sb_publishable_0INFRpOSwK8JWcxdGTo34Q_wvKQt10l';
const DEFAULT = 'hero.jpg';

async function settings() {
  try {
    const r = await fetch(API, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Cache-Control': 'no-cache' } });
    if (r.ok) { const [s] = await r.json(); if (s) return { s, from: 'supabase' }; }
    console.error('Supabase HTTP', r.status);
  } catch (e) { console.error('Supabase:', e.message); }
  const [s] = JSON.parse(await readFile('data/site.json', 'utf8'));
  return { s: s || {}, from: 'data/site.json' };
}

const { s, from } = await settings();
const src = (process.env.HERO_SRC || '').trim() || (s.hero_images || []).find(Boolean) || s.hero_image || DEFAULT;
console.log('settings from', from, s.updated_at || '', '| hero src:', src);

// ---------- الصورة ----------
const meta = JSON.parse(await readFile('img/hero.json', 'utf8').catch(() => '{}'));
let sizes = meta;
if (meta.src !== src || !meta['800'] || process.env.HERO_FORCE) {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { console.error('sharp مش متسطب'); process.exit(3); }
  let buf;
  if (/^https?:/.test(src)) {
    const r = await fetch(src, { headers: { 'Cache-Control': 'no-cache' } });
    if (!r.ok) throw new Error(`مش قادر أنزل الصورة ${r.status}: ${src}`);
    buf = Buffer.from(await r.arrayBuffer());
  } else buf = await readFile(src);
  const m0 = await sharp(buf).metadata();
  console.log('source', m0.width, 'x', m0.height);
  await mkdir('img', { recursive: true });
  sizes = { src, v: createHash('sha1').update(buf).digest('hex').slice(0, 8) };
  // نفس السلوك القديم: العرض ثابت والارتفاع بالنسبة (من غير قص)
  for (const [w, q, max] of [[420, 62, 80], [800, 64, 200], [1600, 66, 320]]) {
    let qq = q, b;
    do { b = await sharp(buf).rotate().resize({ width: w }).webp({ quality: qq, effort: 6 }).toBuffer(); qq -= 4; } while (b.length > max * 1024 && qq > 30);
    await writeFile(`img/hero-${w}.webp`, b);
    const m = await sharp(b).metadata();
    sizes[w] = { kb: Math.round(b.length / 1024), w: m.width, h: m.height };
  }
  await writeFile('img/hero.json', JSON.stringify(sizes));
  console.log(sizes);
} else console.log('الصورة زي ما هي، مفيش تصغير');

// ---------- index.html ----------
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let html = await readFile('index.html', 'utf8');
const before = html;
const v = sizes.v ? `?v=${sizes.v}` : '';
const once = (re, fn, what) => { let n = 0; html = html.replace(re, (...a) => { n++; return fn(...a); }); if (n !== 1) throw new Error(`index.html: لقيت ${what} ${n} مرة بدل مرة واحدة`); };

// روابط الصور برقم نسخة، علشان المتصفح والكاش ما يفضلوش على الصورة القديمة
html = html.replace(/img\/hero-(420|800|1600)\.webp(\?v=[\w]+)?/g, (_, w) => `img/hero-${w}.webp${v}`);
// مقاس الصورة الحقيقي (عشان الصفحة ما تتنططش)
if (sizes['800']) once(/(<img class="x-bg" id="hero-bg"[^>]*?)width="\d+" height="\d+"/, (_, a) => `${a}width="${sizes['800'].w}" height="${sizes['800'].h}"`, 'img#hero-bg');

// النصوص: العنوان والسطر الصغير. data-en بيتكتب بس لو فيه ترجمة في الإعدادات، غير كده بيتشال
// (أحسن من إن النسخة الإنجليزي تفضل تعرض العنوان القديم)
const tag = (open, ar, en) => `${open}${en ? ` data-en="${esc(en)}"` : ''}>${esc(ar)}`;
// آخر كلمة في العنوان الكبير بلون اللوجو (زي lh.js)
const gold = (h) => h.replace(/(\S+)$/, '<em>$1</em>');
const tagH = (open, ar, en) => `${open}${en ? ` data-en="${esc(gold(esc(en)))}"` : ''}>${gold(esc(ar))}`;
if (s.hero_title) once(/<h1 id="h"(?: data-en="[^"]*")?>[\s\S]*?(?=<\/h1>)/, () => tagH('<h1 id="h"', s.hero_title, s.hero_title_en), 'h1#h');
if (s.hero_eyebrow) once(/<p class="x-eyebrow"(?: data-en="[^"]*")?>[\s\S]*?(?=<\/p>)/, () => tag('<p class="x-eyebrow"', s.hero_eyebrow, s.hero_eyebrow_en), 'p.x-eyebrow');

// لون سادة ولا صورة: السادة بيقفل تحميل الصورة خالص (بتفضل جوه template)، ومفتاحها في إعدادات لوحة التحكم
if (typeof s.hero_plain === 'boolean') {
  const P = s.hero_plain;
  once(/(<section class="x-hero" data-plain=")[^"]*"/, (_, a) => `${a}${P ? '1' : ''}"`, 'x-hero data-plain');
  once(/(?:<template id="hero-pic">)?(<picture><source media="\(min-width: 900px\)" srcset="img\/hero-1600[\s\S]*?<\/picture>)(?:<\/template>)?/, (_, a) => (P ? `<template id="hero-pic">${a}</template>` : a), 'hero picture');
  html = html.replace(/<link rel="(?:preload|off)" as="image" href="img\/hero-/g, `<link rel="${P ? 'off' : 'preload'}" as="image" href="img/hero-`);
}

if (html !== before) { await writeFile('index.html', html); console.log('index.html اتحدث'); } else console.log('index.html زي ما هو');
