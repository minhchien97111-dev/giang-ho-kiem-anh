// Đồ vật vẽ tay (Flow): cây, đá, đèn đá, sơn trại, rương, bậc nhảy... cắt từ tấm nền xanh (img/vat/*.webp).
// Mỗi món vẽ với chân đặt tại (x, y) theo đơn vị thế giới. Chưa nạp xong thì trả về false để dùng hình vẽ bằng code.
import { loadImg } from './backdrops.js';

// h: chiều cao khi s = 1 (đơn vị thế giới); sink: phần chân lún xuống dưới mặt đất
export const PROP = {
  // cây
  tre: { h: 150, sink: 4 }, dao: { h: 128, sink: 5 }, tung: { h: 118, sink: 5 }, lieu: { h: 140, sink: 5 },
  phong: { h: 124, sink: 5 }, quy: { h: 132, sink: 5 }, tuyet_tung: { h: 134, sink: 4 }, cay: { h: 130, sink: 5 },
  // đồ nhỏ
  da: { h: 34, sink: 3 }, da_reu: { h: 40, sink: 3 }, den: { h: 48, sink: 2 }, bui: { h: 36, sink: 4 }, bui_hoa: { h: 36, sink: 4 },
  lau: { h: 50, sink: 3 }, bia: { h: 50, sink: 2 }, bien: { h: 56, sink: 2 }, rom: { h: 44, sink: 2 }, vo_ruou: { h: 34, sink: 2 },
  gieng: { h: 62, sink: 2 }, mieu: { h: 64, sink: 2 },
  // sơn trại
  cong_dong: { h: 150, sink: 2 }, cong_mo: { h: 150, sink: 2 }, rao: { h: 70, sink: 3 }, leu: { h: 100, sink: 3 },
  gia_vk: { h: 54, sink: 2 }, co: { h: 112, sink: 2 }, lua: { h: 32, sink: 3 }, ruong: { h: 26, sink: 1 }, ruong_mo: { h: 30, sink: 1 },
  // bậc nhảy: mặt ván và cột chống
  be_go: { h: 30 }, be_da: { h: 24 }, be_tre: { h: 22 }, cot_go: { h: 0 }, cot_da: { h: 0 }, cot_tre: { h: 0 },
};
export const TREES = ['tre', 'dao', 'tung', 'lieu', 'phong', 'quy', 'tuyet_tung', 'cay'];
const src = (n) => `img/vat/${n}.webp`;
const img = (n) => {
  const e = loadImg(src(n));
  return e.ok ? e.img : null;
};
export function preloadProps(names) {
  return Promise.all([...new Set(names)].filter((n) => PROP[n]).map((n) => loadImg(src(n)).p));
}
export const propReady = (n) => !!img(n);
export function propSize(n, s = 1) {
  const im = img(n);
  const p = PROP[n];
  if (!im || !p) return null;
  const h = p.h * s;
  return { w: (im.width / im.height) * h, h };
}

// Vẽ một món: chân giữa đặt tại (x, y). flip: lật ngang.
export function drawProp2(ctx, n, x, y, { s = 1, flip = false, alpha = 1 } = {}) {
  const im = img(n);
  const p = PROP[n];
  if (!im || !p) return false;
  const h = p.h * s;
  const w = (im.width / im.height) * h;
  const by = y + (p.sink || 0) * s;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, by - h, w, h);
    ctx.restore();
  } else ctx.drawImage(im, x - w / 2, by - h, w, h);
  if (alpha !== 1) ctx.globalAlpha = 1;
  return true;
}

// Dải lặp ngang (hàng rào): từ x0 tới x1, chân tại y
export function drawPropRow(ctx, n, x0, x1, y, s = 1) {
  const sz = propSize(n, s);
  if (!sz) return false;
  const step = sz.w * 0.92;
  for (let x = x0 + sz.w / 2; x - sz.w / 2 < x1; x += step) drawProp2(ctx, n, x, y, { s });
  return true;
}

// Cắt 3 khúc theo chiều ngang (đầu trái, thân lặp, đầu phải) để kéo dài mà không méo
function slice3h(ctx, im, x, y, w, h, cap = 0.16) {
  const sw = im.width, sh = im.height;
  const cw = sw * cap;
  const dw = Math.min((cw / sh) * h, w / 2);
  ctx.drawImage(im, 0, 0, cw, sh, x, y, dw + 0.4, h);
  ctx.drawImage(im, sw - cw, 0, cw, sh, x + w - dw, y, dw, h);
  const midS = sw - cw * 2;
  const midD = (midS / sh) * h;
  const rest = w - dw * 2;
  const n = Math.max(1, Math.round(rest / midD));
  const seg = rest / n;
  for (let i = 0; i < n; i++) ctx.drawImage(im, cw, 0, midS, sh, x + dw + i * seg - 0.2, y, seg + 0.6, h);
}
// Cắt 3 khúc theo chiều dọc (đầu cột, thân lặp, chân cột)
function slice3v(ctx, im, x, y, w, h, top = 0.18, bot = 0.14) {
  const sw = im.width, sh = im.height;
  const k = w / sw;
  const th = Math.min(sh * top * k, h * 0.4), bh = Math.min(sh * bot * k, h * 0.4);
  ctx.drawImage(im, 0, 0, sw, sh * top, x, y, w, th + 0.4);
  ctx.drawImage(im, 0, sh * (1 - bot), sw, sh * bot, x, y + h - bh, w, bh);
  const ms = sh * (1 - top - bot);
  const md = ms * k;
  const rest = h - th - bh;
  if (rest <= 0) return;
  const n = Math.max(1, Math.round(rest / md));
  const seg = rest / n;
  for (let i = 0; i < n; i++) ctx.drawImage(im, 0, sh * top, sw, ms, x, y + th + i * seg - 0.2, w, seg + 0.6);
}

const PLAT = {
  wood: { slab: 'be_go', post: 'cot_go', pw: 15, top: 3 },
  stone: { slab: 'be_da', post: 'cot_da', pw: 17, top: 2 },
  bamboo: { slab: 'be_tre', post: 'cot_tre', pw: 12, top: 2 },
};
export const platParts = (style) => { const p = PLAT[style] || PLAT.wood; return [p.slab, p.post]; };
// Bậc nhảy: mặt trên tại (x, y), rộng w, cột chống dài drop xuống tới đất
export function drawPlatform2(ctx, style, x, y, w, drop) {
  const p = PLAT[style] || PLAT.wood;
  const slab = img(p.slab), post = img(p.post);
  if (!slab || !post) return false;
  const sh = PROP[p.slab].h;
  const postTop = y + sh * 0.4;
  const posts = w >= 76 ? [x + w * 0.2, x + w * 0.8] : [x + w / 2];
  for (const px of posts) slice3v(ctx, post, px - p.pw / 2, postTop, p.pw, y + drop - postTop);
  slice3h(ctx, slab, x - 4, y - p.top, w + 8, sh);
  return true;
}
