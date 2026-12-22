// Nền vẽ tay (Flow) cho màn đi đường và màn đánh: một ảnh toàn cảnh 4:1 mỗi vùng (trời, núi, cảnh giữa)
// và một dải đất cắt ngang lặp được (mép trên trong suốt để cỏ nhô lên). Ảnh nạp lười, có cache.
// Ảnh lớn (toàn cảnh 4128×1024, tranh màn chào: giải nén 10–17 MB mỗi tấm) chỉ giữ vài tấm dùng gần nhất,
// vùng đã rời từ lâu thì bỏ khỏi bộ nhớ (quay lại thì nạp lại từ máy, rất nhanh).
const cache = new Map();
const BIG = /img\/canh\/(nen_|chao_|thitran)/;
const KEEP_BIG = 2; // vùng đang đứng và một tấm nữa (màn chào, nền trận đấu, vùng vừa rời)
let lastBig = '';
function keepRecent(src, e) {
  if (src === lastBig || !BIG.test(src)) return;
  lastBig = src;
  cache.delete(src); // đưa về cuối hàng: vừa dùng
  cache.set(src, e);
  let n = 0;
  for (const k of cache.keys()) if (BIG.test(k)) n++;
  for (const [k, v] of cache) {
    if (n <= KEEP_BIG) break;
    if (k === src || !BIG.test(k) || !v.ok) continue; // ảnh đang nạp dở thì để yên (có nơi đang chờ)
    cache.delete(k);
    v.img.onload = v.img.onerror = null;
    v.img.src = '';
    if (scaled && scaled.src === k) { free(scaled.c); scaled = null; }
    n--;
  }
}
export function loadImg(src) {
  let e = cache.get(src);
  if (!e) {
    const img = new Image();
    img.decoding = 'async';
    e = { img, ok: false, p: null };
    e.p = new Promise((res) => {
      img.onload = () => { e.ok = true; res(img); };
      img.onerror = () => res(null);
    });
    img.src = src;
    cache.set(src, e);
  }
  keepRecent(src, e);
  return e;
}
const free = (c) => { c.width = 0; c.height = 0; };
// Bỏ hẳn một ảnh đã nạp (cần lại thì nạp lại từ máy)
export function dropImg(src) {
  const e = cache.get(src);
  if (!e || !e.ok) return;
  cache.delete(src);
  e.img.onload = e.img.onerror = null;
  e.img.src = '';
}
export const imgReady = (src) => !!(src && cache.get(src)?.ok);
export const whenLoaded = (...srcs) => Promise.all(srcs.filter(Boolean).map((s) => loadImg(s).p));

// Dải đất: surface = tỉ lệ chiều cao tính từ mép trên tới mặt đất (đo sẵn khi cắt ảnh), deep = màu lấp phía dưới
export const SOILS = {
  co:    { src: 'img/canh/dat_co.webp',    surface: 0.213, deep: '#5a321c' },
  reu:   { src: 'img/canh/dat_reu.webp',   surface: 0.172, deep: '#2a2030' },
  dado:  { src: 'img/canh/dat_dado.webp',  surface: 0.144, deep: '#8a3524' },
  da:    { src: 'img/canh/dat_da.webp',    surface: 0.115, deep: '#36362e' },
  tuyet: { src: 'img/canh/dat_tuyet.webp', surface: 0.154, deep: '#3e6380' },
};
export const bgSrc = (theme) => theme && theme.bg ? `img/canh/${theme.bg}.webp` : null;
export const soilOf = (theme) => SOILS[theme?.soil] || SOILS.co;
export function preloadTheme(theme) {
  return whenLoaded(bgSrc(theme), soilOf(theme).src);
}

// Màu hàng điểm ảnh trên cùng / dưới cùng của ảnh: lấp phần trời hở phía trên và phần dưới ảnh
const edgeColors = new Map();
export function edgeColor(src, bottom = false) {
  const key = `${src}|${bottom ? 1 : 0}`;
  if (edgeColors.has(key)) return edgeColors.get(key);
  const e = cache.get(src);
  const def = bottom ? '#3a4a2a' : '#9cc4e4';
  if (!e?.ok) return def;
  let col = def;
  try {
    const c = document.createElement('canvas');
    c.width = 8; c.height = 1;
    const g = c.getContext('2d');
    g.drawImage(e.img, 0, bottom ? e.img.height - 2 : 0, e.img.width, 2, 0, 0, 8, 1);
    const d = g.getImageData(0, 0, 8, 1).data;
    let r = 0, gg = 0, b = 0;
    for (let i = 0; i < 8; i++) { r += d[i * 4]; gg += d[i * 4 + 1]; b += d[i * 4 + 2]; }
    col = `rgb(${Math.round(r / 8)},${Math.round(gg / 8)},${Math.round(b / 8)})`;
  } catch { /* ảnh khác nguồn */ }
  edgeColors.set(key, col);
  return col;
}
export const topColor = (src) => edgeColor(src, false);

// Ảnh toàn cảnh thu sẵn về đúng cỡ trên màn (chỉ khi phải thu nhỏ): mỗi khung vẽ gần 1:1, khỏi thu nhỏ ảnh 4128 điểm ảnh
// với chế độ mịn cao (rất chậm). Phóng to hoặc gần bằng thì vẽ thẳng ảnh gốc. Chỉ giữ một bản (đổi cỡ màn thì làm lại).
let scaled = null; // { src, h, c }
export function panoramaFor(src, img, hPx) {
  hPx = Math.round(hPx);
  if (!img || !img.height || typeof document === 'undefined' || hPx >= img.height * 0.9) return img;
  if (scaled && scaled.src === src && scaled.h === hPx) return scaled.c;
  if (scaled) free(scaled.c);
  const c = document.createElement('canvas');
  c.height = hPx;
  c.width = Math.round((img.width * hPx) / img.height);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  scaled = { src, h: hPx, c };
  return c;
}

// Vẽ ảnh toàn cảnh lặp ngang kiểu soi gương (ảnh, ảnh lật, ảnh...) để không lộ đường nối.
// x0: độ lệch (đơn vị vẽ) đã nhân hệ số thị sai; (top, h): vị trí và chiều cao ảnh; vw: bề rộng cần phủ.
export function drawPanorama(ctx, img, x0, top, h, vw) {
  const w = (img.width / img.height) * h;
  const P = w * 2;
  let off = ((x0 % P) + P) % P;
  for (let x = -off; x < vw; x += w) {
    const k = Math.round((x + off) / w);
    if (k % 2 === 0) ctx.drawImage(img, x, top, w + 0.5, h);
    else {
      ctx.save();
      ctx.translate(x + w, top);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, w + 0.5, h);
      ctx.restore();
    }
  }
}

// Làm mờ mép trên của ảnh vào màu trời (khi màn cao hơn ảnh)
export function skyFade(ctx, src, top, h, vw) {
  if (top <= 0) return;
  const c = topColor(src);
  const gr = ctx.createLinearGradient(0, top - 1, 0, top + h);
  gr.addColorStop(0, c);
  gr.addColorStop(1, c.replace('rgb(', 'rgba(').replace(')', ',0)'));
  ctx.fillStyle = gr;
  ctx.fillRect(0, top - 1, vw, h + 1);
}

// Dải đất: mặt đất nằm ở groundY, lặp từ x0 tới x1 (đơn vị thế giới). h: chiều cao ảnh đất khi vẽ.
export function drawSoil(ctx, soil, x0, x1, groundY, h, bottom) {
  const e = cache.get(soil.src);
  if (!e?.ok) return false;
  const img = e.img;
  const w = (img.width / img.height) * h;
  const top = groundY - soil.surface * h;
  const start = Math.floor(x0 / w) * w;
  for (let x = start; x < x1; x += w) ctx.drawImage(img, x, top, w + 0.5, h);
  if (bottom > top + h) {
    ctx.fillStyle = soil.deep;
    ctx.fillRect(x0, top + h - 1, x1 - x0, bottom - top - h + 1);
  }
  return true;
}

// Nền trận: ảnh toàn cảnh phủ từ mép trên xuống dưới mặt đất một chút, rồi dải đất. Trả về false nếu ảnh chưa nạp.
export function paintPaintedBattle(ctx, w, h, theme, groundY, pan = 0.35) {
  const src = bgSrc(theme);
  const soil = soilOf(theme);
  const e = cache.get(src);
  if (!e?.ok || !cache.get(soil.src)?.ok) return false;
  const img = e.img;
  ctx.fillStyle = topColor(src);
  ctx.fillRect(0, 0, w, h);
  const hb = Math.max(groundY + 40, w / 4 + 1);
  const wb = (img.width / img.height) * hb;
  ctx.save();
  ctx.imageSmoothingQuality = 'high'; // chỉ cho ảnh nền, trả lại như cũ ngay sau đó (để lâu làm mọi hình vẽ sau chậm hẳn)
  drawPanorama(ctx, img, Math.max(0, wb - w) * pan, groundY + 40 - hb, hb, w);
  ctx.restore();
  const hs = Math.max(140, Math.min(w * 0.42, 260));
  drawSoil(ctx, soil, 0, w, groundY, hs, h);
  return true;
}
