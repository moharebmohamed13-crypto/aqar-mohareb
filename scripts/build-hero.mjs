// صورة الهيرو بمقاسين webp على نفس الموقع (٤٢٠ و٨٠٠) بدل صورة ١٦٠٠ من موقع تاني
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
const SRC = (process.env.HERO_SRC || '').trim() || 'https://images.unsplash.com/photo-1688904851329-c41d0a57f536?auto=format&fit=crop&q=90&w=1600';
const buf = Buffer.from(await (await fetch(SRC)).arrayBuffer());
mkdirSync('img', { recursive: true });
const out = {};
for (const [w, q, max] of [[420, 62, 80], [800, 64, 200], [1600, 66, 320]]) {
  let qq = q, b;
  do { b = await sharp(buf).resize({ width: w }).webp({ quality: qq, effort: 6 }).toBuffer(); qq -= 4; } while (b.length > max * 1024 && qq > 30);
  writeFileSync(`img/hero-${w}.webp`, b);
  const m = await sharp(b).metadata();
  out[w] = { kb: Math.round(b.length / 1024), w: m.width, h: m.height };
}
writeFileSync('img/hero.json', JSON.stringify(out));
console.log(out);
