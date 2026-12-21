// Màn chào và thị trấn nhà (Vọng Hải Trấn) vẽ tay bằng Flow; nhân vật và hiệu ứng vẽ chồng lên mỗi khung hình.
import { loadImg, imgReady, whenLoaded } from './backdrops.js';
import { drawFigure } from './chars.js';

// ground: tỉ lệ chiều cao ảnh tại mặt đất (nơi nhân vật đứng)
export const TITLE_ART = {
  doc: { src: 'img/canh/chao_doc.webp', ground: 0.8 },
  ngang: { src: 'img/canh/chao_ngang.webp', ground: 0.84 },
};
export const HOME_ART = { src: 'img/canh/thitran.webp', ground: 0.9 };
const titleOf = (w, h) => (w > h ? TITLE_ART.ngang : TITLE_ART.doc);

export function preloadTitleArt(land) {
  return whenLoaded((land ? TITLE_ART.ngang : TITLE_ART.doc).src);
}
export const preloadHomeArt = () => whenLoaded(HOME_ART.src);
export const titleArtReady = (land) => imgReady((land ? TITLE_ART.ngang : TITLE_ART.doc).src);
export const homeArtReady = () => imgReady(HOME_ART.src);

// Phủ kín khung (như object-fit: cover); ay: neo dọc (0 trên, 1 dưới)
function cover(img, w, h, ax = 0.5, ay = 0.5) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  return { x: (w - dw) * ax, y: (h - dh) * ay, w: dw, h: dh };
}

// Phủ kín khung và đặt mặt đất của ảnh (tỉ lệ g) đúng ở độ cao T; phóng to thêm nếu cần
function fitGround(img, w, h, T, g) {
  const asp = img.width / img.height;
  let dh = Math.max(h, w / asp, (h - T) / (1 - g));
  if (T - g * dh > 0) dh = Math.max(dh, T / g);
  const dw = dh * asp;
  return { x: (w - dw) / 2, y: Math.min(0, Math.max(h - dh, T - g * dh)), w: dw, h: dh };
}

// Cánh hoa đào bay lơ lửng
function petals(ctx, w, h, t, n, k) {
  for (let i = 0; i < n; i++) {
    const ph = (t * (0.05 + (i % 5) * 0.008) + i / n) % 1;
    const x = ((i * 137) % (w + 60)) - 30 + ph * w * 0.35 + Math.sin(t * 0.8 + i) * 14 * k;
    const y = -10 + ph * (h + 20);
    const a = Math.sin(ph * Math.PI);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * (0.6 + (i % 3) * 0.3) + i);
    ctx.scale(1, 0.55 + 0.45 * Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(255,${190 + (i % 3) * 15},${210 + (i % 2) * 20},${0.85 * a})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.4 * k, 2 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Màn chào. part 'back': ảnh nền (vẽ một lần), 'front': ba hiệp khách và cánh hoa (mỗi khung hình).
// footMax: mép trên của nút (màn dọc), để chân nhân vật không bị nút che. Trả về false nếu ảnh chưa nạp.
let titleFit = null;
export function paintTitleArt(ctx, w, h, t = 0, part = 'back', footMax = null) {
  const art = titleOf(w, h);
  const e = loadImg(art.src);
  if (!e.ok) return false;
  const land = w > h;
  const k = Math.min(w / 360, h / 600);
  if (part === 'back' || !titleFit || titleFit.w !== w || titleFit.h !== h) {
    const T = land ? h * 0.88 : Math.min(h * 0.82, (footMax || h * 0.76) - 8 * k);
    titleFit = { w, h, r: fitGround(e.img, w, h, T, art.ground) };
  }
  const r = titleFit.r;
  if (part === 'back') {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(e.img, r.x, r.y, r.w, r.h);
    return true;
  }
  const footY = r.y + r.h * art.ground;
  const hs = (land ? 2.5 : 2.35) * k;
  const squad = land
    ? [['hero_thuy', 'thuy', 2, 0.1, 0, 1], ['hero_hoa', 'hoa', 0, 0.21, 6, 1], ['hero_loi', 'loi', 3, 0.85, 2, -1]]
    : [['hero_thuy', 'thuy', 2, 0.2, -10, 1], ['hero_loi', 'loi', 3, 0.8, -5, -1], ['hero_hoa', 'hoa', 0, 0.5, 0, 1]];
  squad.forEach(([kind, el, look, px, dy, f], i) => {
    ctx.save();
    ctx.translate(w * px, footY + dy * k);
    ctx.scale(hs, hs);
    drawFigure(ctx, { kind, look }, el, { t: t + i * 1.3, state: 'idle', facing: f });
    ctx.restore();
  });
  petals(ctx, w, h, t, 16, k);
  return true;
}

// Thị trấn nhà: ảnh nền neo đáy, nhân vật đứng giữa quảng trường
export function paintHomeArt(ctx, w, h, { t = 0, hero = null, part = 'back' } = {}) {
  const e = loadImg(HOME_ART.src);
  if (!e.ok) return false;
  const r = cover(e.img, w, h, 0.5, 1);
  if (part === 'back') {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(e.img, r.x, r.y, r.w, r.h);
    return true;
  }
  const k = h / 200;
  const gy = r.y + r.h * HOME_ART.ground;
  if (hero) {
    ctx.save();
    ctx.translate(w / 2 - 20 * k, gy);
    ctx.scale(1.55 * k, 1.55 * k);
    drawFigure(ctx, { kind: hero.kind, look: hero.look }, hero.element || 'hoa', { t, state: 'idle', enh: hero.enh || 0 });
    ctx.restore();
  }
  petals(ctx, w, h, t, 8, k * 0.8);
  return true;
}
