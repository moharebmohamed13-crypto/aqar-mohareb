// تجهيز فيديو الشاليه قبل الرفع: بيتصغّر ويتضغط على جهاز محارب نفسه (720 بكسل، لحد ٤٥ ثانية)
// المكتبة تقيلة، فالملف ده بيتحمّل بس لما يختار فيديو
import { Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, CanvasSink, ALL_FORMATS } from './vendor/mediabunny-1.66.8.js';

export const MAX_SEC = 45;
const err = (m) => Object.assign(new Error(m), { user: true });

export async function openVideo(file) {
  if (typeof VideoEncoder === 'undefined') throw err('المتصفح ده قديم على الفيديو. حدّث الموبايل أو افتح اللوحة من كروم');
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let track; let sec;
  try { track = await input.getPrimaryVideoTrack(); sec = await input.computeDuration(); } catch { throw err('الملف ده مش فيديو سليم'); }
  if (!track) throw err('الملف ده مش فيديو');
  if (!(await track.canDecode())) throw err('الجهاز ده مش بيقرا نوع الفيديو. جرّب من الموبايل اللي صوّره');
  return { input, track, sec };
}

export async function makeVideo({ input, track, sec }, { mute = false, onPct = () => {} } = {}) {
  const end = Math.min(sec, MAX_SEC);
  const w = await track.getDisplayWidth(); const h = await track.getDisplayHeight();
  const k = Math.min(1, 720 / Math.min(w, h), 1280 / Math.max(w, h));
  const even = (n) => Math.max(2, Math.round((n * k) / 2) * 2);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const conv = await Conversion.init({
    input, output, tracks: 'primary', showWarnings: false, trim: { start: 0, end },
    video: { codec: 'avc', width: even(w), height: even(h), fit: 'fill', frameRate: 30, bitrate: 1_800_000, keyFrameInterval: 2, forceTranscode: true, allowTransformationMetadata: false },
    audio: mute ? { discard: true } : { codec: 'aac' },
    tags: {}, // من غير مكان التصوير ولا أي بيانات من الموبايل
  });
  if (!conv.isValid || conv.discardedTracks.some((d) => d.track.type === 'video')) throw err('الجهاز ده ماقدرش يجهّز الفيديو. جرّب من جهاز تاني');
  conv.onProgress = (p) => onPct(Math.round(p * 100));
  await conv.execute();
  const blob = new Blob([output.target.buffer], { type: 'video/mp4' });
  // صورة ثابتة من أول الفيديو، بتظهر للعميل قبل ما يدوس تشغيل
  const at = (await track.getFirstTimestamp()) + Math.min(1, end / 2);
  const shot = await new CanvasSink(track).getCanvas(at);
  if (!shot) throw err('ماقدرتش آخد صورة من الفيديو');
  const c = shot.canvas;
  const poster = c.convertToBlob ? await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 }) : await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  return { blob, poster };
}
