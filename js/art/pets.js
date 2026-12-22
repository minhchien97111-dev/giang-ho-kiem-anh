// Vẽ linh thú cử động: từ một ảnh vẽ tay (img/linh/<id>.webp) uốn ra bộ khung hình (vỗ cánh, vẫy đuôi, bước chân, uốn mình)
// rồi dán lại như phim. Mỗi khung chỉ uốn một lần, lúc cần tới. Dáng (nhấc, nghiêng, nhịp) do petWalk.js tính.
import { loadImg } from './backdrops.js';
import { makeCanvas } from './draw.js';
import { PETS } from '../pets.js';
import { petPose } from '../petWalk.js';

const TAU = Math.PI * 2;
const FRAMES = 16;
const COLS = 4;
const H = 160;                       // chiều cao ảnh trong bộ khung (px)
const PAD = { x: 26, t: 34, b: 12 }; // chừa mép cho cánh, đuôi vung ra
// chiều cao trên bản đồ (đơn vị thế giới)
export const PET_H = {
  hoa_ly: 36, bang_tho: 37, loi_ung: 37, xich_ho: 37, huyen_quy: 30, tu_long: 43,
  diem_cau: 45, tuyet_lang: 41, kim_hau: 42, kim_o: 45, bach_loc: 54, dien_bao: 45, phuong_hoang: 62, cuu_vi: 53, ky_lan: 57,
};
export const PET_W = {
  hoa_ly: 1.02, bang_tho: 0.78, loi_ung: 0.85, xich_ho: 0.99, huyen_quy: 1.28, tu_long: 0.9,
  diem_cau: 0.83, tuyet_lang: 0.98, kim_hau: 0.91, kim_o: 0.96, bach_loc: 0.57, dien_bao: 0.9, phuong_hoang: 0.77, cuu_vi: 0.88, ky_lan: 0.71,
}; // bề ngang so với chiều cao
const TRAIL = { hoa: ['#ffb53a', '#ff7a2a', '#ffe08a'], thuy: ['#e8f8ff', '#a8e0ff', '#ffffff'], loi: ['#ffe45a', '#c89aff', '#fff6b0'] };
export const PET_GLOW = { hoa: 'rgba(255,150,70,0.9)', thuy: 'rgba(140,215,255,0.85)', loi: 'rgba(200,150,255,0.9)' };

const ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
// Bước chân: chân sau và chân trước đánh ngược chiều nhau. hip: từ đâu trở xuống là chân; mid: ranh giữa hai cặp chân
const legs = (u, v, s, c, hip, mid, amp) => {
  const g = 1 - 2 * ss(mid - 0.17, mid + 0.17, u);
  const w = ss(hip, 1, v);
  return [amp * s * g * w, -amp * 0.45 * Math.max(0, c * g) * w];
};
// Uốn ảnh: (u, v) là chỗ trên ảnh (0..1), a là nhịp (radian); trả về [lệch ngang, lệch dọc] theo chiều cao ảnh
const BEND = {
  hoa_ly: (u, v, a, run) => {
    const tail = ss(0.52, 0.06, u) * (1 - ss(0.72, 0.96, v));
    const ear = ss(0.3, 0, v) * ss(0.4, 0.55, u);
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.74, 0.62, 0.085) : [0, 0];
    return [lx + tail * 0.03 * Math.cos(a) + ear * 0.012 * Math.sin(a * 2), ly + tail * (run ? 0.06 : 0.05) * Math.sin(a + u * 2.6)];
  },
  xich_ho: (u, v, a, run) => {
    const tail = ss(0.3, 0.02, u) * (1 - ss(0.6, 0.85, v));
    const scarf = ss(0.42, 0.18, u) * ss(0.36, 0.46, v) * (1 - ss(0.55, 0.68, v));
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.74, 0.52, 0.09) : [0, 0];
    return [lx + tail * 0.06 * Math.sin(a + v * 3), ly + tail * 0.02 * Math.cos(a) + scarf * 0.025 * Math.sin(a * 2 + u * 6)];
  },
  bang_tho: (u, v, a, run) => {
    const ear = ss(0.36, 0, v);
    const [lx, ly] = run ? legs(u, v, Math.sin(a), 0, 0.8, 0.55, 0.07) : [0, 0];
    return [lx + ear * (run ? 0.07 : 0.022) * Math.sin(a + (run ? 2.4 : u * 3)), ly + ear * 0.01 * Math.cos(a)];
  },
  loi_ung: (u, v, a) => {
    const low = 1 - ss(0.64, 0.9, v);
    const wing = (ss(0.42, 0, u) + ss(0.72, 1, u)) * low;
    const tail = ss(0.45, 0.1, u) * ss(0.74, 0.9, v);
    return [tail * 0.012 * Math.sin(a), wing * -0.17 * Math.sin(a) + tail * 0.03 * Math.sin(a + 1)];
  },
  tu_long: (u, v, a) => {
    const tail = ss(0.42, 0, u);
    return [0.018 * Math.sin(a + v * 5) + tail * 0.03 * Math.cos(a), 0.022 * Math.sin(a + u * 5) + tail * 0.05 * Math.sin(a + 1.2)];
  },
  huyen_quy: (u, v, a) => {
    const [lx, ly] = legs(u, v, Math.sin(a), Math.cos(a), 0.7, 0.5, 0.06);
    const head = ss(0.62, 0.85, u) * (1 - ss(0.45, 0.62, v));
    return [lx, ly + head * 0.018 * Math.sin(a + 0.8)];
  },
  diem_cau: (u, v, a, run) => {
    const tail = ss(0.36, 0.04, u) * ss(0.36, 0.5, v) * (1 - ss(0.76, 0.9, v));
    const mane = ss(0.68, 0.36, u) * ss(0.24, 0.42, u) * (1 - ss(0.36, 0.5, v));
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.68, 0.55, 0.11) : [0, 0];
    return [lx + mane * 0.024 * Math.sin(a + v * 9) + tail * 0.03 * Math.cos(a), ly + tail * 0.06 * Math.sin(a + u * 4) + mane * 0.012 * Math.cos(a + u * 6)];
  },
  tuyet_lang: (u, v, a, run) => {
    const tail = ss(0.34, 0.03, u) * (1 - ss(0.76, 0.92, v));
    const scarf = ss(0.55, 0.22, u) * ss(0.4, 0.47, v) * (1 - ss(0.58, 0.68, v)) * ss(0.18, 0.26, u);
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.76, 0.58, 0.09) : [0, 0];
    return [lx + tail * 0.03 * Math.cos(a), ly + tail * 0.055 * Math.sin(a + u * 2.6) + scarf * 0.02 * Math.sin(a * 2 + u * 7)];
  },
  kim_hau: (u, v, a, run) => {
    const tail = ss(0.36, 0.02, u) * ss(0.36, 0.5, v);
    const staff = ss(0.84, 0.98, u) * (1 - ss(0.76, 0.84, v)) * 0.5;
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.84, 0.6, 0.08) : [0, 0];
    return [lx + tail * 0.035 * Math.sin(a + v * 3), ly + tail * 0.04 * Math.cos(a + 0.6) + staff * 0.02 * Math.sin(a)];
  },
  kim_o: (u, v, a) => {
    const low = 1 - ss(0.62, 0.84, v);
    const wing = (ss(0.42, 0, u) + ss(0.72, 1, u)) * low;
    const tail = ss(0.45, 0.1, u) * ss(0.74, 0.88, v);
    return [tail * 0.012 * Math.sin(a), wing * -0.16 * Math.sin(a) + tail * 0.03 * Math.sin(a + 1)];
  },
  bach_loc: (u, v, a, run) => {
    const horn = 1 - ss(0.1, 0.34, v);
    const tail = ss(0.24, 0.02, u) * ss(0.48, 0.56, v) * (1 - ss(0.7, 0.8, v));
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.7, 0.5, 0.085) : [0, 0];
    return [lx + horn * 0.012 * Math.sin(a), ly + tail * 0.03 * Math.sin(a * 2)];
  },
  dien_bao: (u, v, a, run) => {
    const tail = ss(0.42, 0.06, u) * (1 - ss(0.6, 0.78, v));
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.78, 0.55, 0.09) : [0, 0];
    return [lx + tail * 0.06 * Math.sin(a + v * 3.4), ly + tail * 0.018 * Math.cos(a)];
  },
  phuong_hoang: (u, v, a) => {
    const wing = (ss(0.52, 0.02, u) + ss(0.7, 0.98, u)) * (1 - ss(0.42, 0.6, v));
    const tail = ss(0.62, 1, v);
    return [tail * 0.06 * Math.sin(a + v * 5), wing * -0.13 * Math.sin(a) + tail * 0.03 * Math.sin(a + u * 5)];
  },
  cuu_vi: (u, v, a, run) => {
    // chín đuôi xoè sau lưng: phe phẩy lệch nhịp nhau theo góc quanh hông
    const fan = ss(0.66, 0.2, u + Math.max(0, 0.5 - v) * -0.6) * (1 - ss(0.72, 0.95, v) * 0.6) * (1 - ss(0.54, 0.64, u) * ss(0.24, 0.36, v));
    const ribbon = ss(0.92, 1, u) * ss(0.3, 0.5, v);
    const [lx, ly] = run ? legs(u, v, Math.sin(a), Math.cos(a), 0.84, 0.66, 0.06) : [0, 0];
    const q = Math.atan2(v - 0.75, u - 0.6) * 3;
    return [lx + fan * 0.035 * Math.sin(a + q) + ribbon * 0.03 * Math.sin(a + v * 6), ly + fan * 0.03 * Math.cos(a + q)];
  },
  ky_lan: (u, v, a) => {
    const tail = ss(0.36, 0.05, u) * (1 - ss(0.55, 0.7, v));
    const mane = ss(0.3, 0.42, u) * (1 - ss(0.58, 0.72, u)) * (1 - ss(0.42, 0.55, v)) * ss(0.1, 0.2, v);
    const [lx, ly] = legs(u, v, Math.sin(a), Math.cos(a), 0.74, 0.5, 0.05);
    return [lx + tail * 0.05 * Math.sin(a + v * 6) + mane * 0.02 * Math.sin(a + v * 9), ly + tail * 0.03 * Math.cos(a)];
  },
};
const HAS_RUN = new Set(['hoa_ly', 'xich_ho', 'bang_tho', 'diem_cau', 'tuyet_lang', 'kim_hau', 'bach_loc', 'dien_bao', 'cuu_vi']); // con chạy dưới đất có thêm bộ khung chạy

const src = (id) => `img/linh/${id}.webp`;
export const preloadPet = (id) => loadImg(src(id)).p;
const books = new Map(); // `${id}|${run}` -> bộ khung
function bookOf(id, run) {
  const key = `${id}|${run ? 1 : 0}`;
  let b = books.get(key);
  if (b) return b;
  const e = loadImg(src(id));
  if (!e.ok) return null;
  const w = Math.round((e.img.width / e.img.height) * H);
  const cw = w + PAD.x * 2;
  const ch = H + PAD.t + PAD.b;
  const one = makeCanvas(w, H);
  const g = one.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(e.img, 0, 0, w, H);
  let px = null;
  try { px = g.getImageData(0, 0, w, H).data; } catch { /* không đọc được điểm ảnh: dán ảnh tĩnh */ }
  const sheet = makeCanvas(cw * COLS, ch * Math.ceil(FRAMES / COLS));
  b = { id, run, w, cw, ch, one, px, sheet, g: sheet.getContext('2d'), done: new Uint8Array(FRAMES), last: 0, at: -1e9 };
  books.set(key, b);
  return b;
}
function bake(b, i) {
  b.done[i] = 1;
  b.last = i;
  b.at = performance.now();
  const ox = (i % COLS) * b.cw;
  const oy = Math.floor(i / COLS) * b.ch;
  if (!b.px) { b.g.drawImage(b.one, ox + PAD.x, oy + PAD.t); return; }
  const { px, w, cw, ch } = b;
  const out = b.g.createImageData(cw, ch);
  const d = out.data;
  const bend = BEND[b.id];
  const a = (i / FRAMES) * TAU;
  for (let y = 0; y < ch; y++) {
    const v = (y - PAD.t) / H;
    for (let x = 0; x < cw; x++) {
      const m = bend((x - PAD.x) / w, v, a, b.run);
      const fx = x - PAD.x - m[0] * H;
      const fy = y - PAD.t - m[1] * H;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      if (ix < -1 || iy < -1 || ix >= w || iy >= H) continue;
      const tx = fx - ix;
      const ty = fy - iy;
      // trộn 4 điểm ảnh theo độ đậm để viền không bị xám
      let r = 0, gg = 0, bb = 0, al = 0;
      for (let k = 0; k < 4; k++) {
        const sx = ix + (k & 1);
        const sy = iy + (k >> 1);
        if (sx < 0 || sy < 0 || sx >= w || sy >= H) continue;
        const q = (sy * w + sx) * 4;
        const c = (k & 1 ? tx : 1 - tx) * (k >> 1 ? ty : 1 - ty) * px[q + 3];
        r += px[q] * c; gg += px[q + 1] * c; bb += px[q + 2] * c; al += c;
      }
      if (al < 1) continue;
      const o = (y * cw + x) * 4;
      d[o] = r / al; d[o + 1] = gg / al; d[o + 2] = bb / al; d[o + 3] = al;
    }
  }
  b.g.putImageData(out, ox, oy);
}

// Dựng sẵn từng khung một, cách nhau một nhịp, để máy yếu không khựng
function warm(id) {
  for (const run of HAS_RUN.has(id) ? [false, true] : [false]) {
    const b = bookOf(id, run);
    if (!b) return;
    const i = b.done.indexOf(0);
    if (i < 0) continue;
    if (performance.now() - b.at > 40) bake(b, i);
    return;
  }
}

// Đám mây dưới chân rồng, làn sương dưới bụng rùa
const clouds = new Map();
function cloudOf(tint) {
  let c = clouds.get(tint);
  if (c) return c;
  c = makeCanvas(160, 64);
  const g = c.getContext('2d');
  // gộp các cụm tròn thành một khối trắng rìa mềm, rồi phủ màu đậm dần xuống dưới
  for (const [x, y, r] of [[40, 38, 20], [120, 38, 20], [62, 29, 25], [99, 30, 25], [80, 40, 24], [20, 45, 12], [141, 45, 12]]) {
    const gr = g.createRadialGradient(x, y, r * 0.55, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'source-atop';
  const down = g.createLinearGradient(0, 18, 0, 58);
  down.addColorStop(0, tint.replace('A', '0'));
  down.addColorStop(1, tint.replace('A', '1'));
  g.fillStyle = down;
  g.fillRect(0, 0, 160, 64);
  clouds.set(tint, c);
  return c;
}
const MOUNT = { cloud: { tint: 'rgba(186,160,246,A)', w: 1.25, y: -0.2, a: 0.95 }, swim: { tint: 'rgba(120,196,244,A)', w: 1.4, y: -0.16, a: 0.6 } };

// Hào quang sau lưng thú sử thi, thần thú
const halos = new Map();
function haloOf(el) {
  let c = halos.get(el);
  if (c) return c;
  c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  const col = PET_GLOW[el].replace(/[\d.]+\)$/, '');
  for (const [at, al] of [[0, 0.75], [0.35, 0.42], [0.7, 0.12], [1, 0]]) gr.addColorStop(at, `${col}${al})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  halos.set(el, c);
  return c;
}
// Vẽ một con cao `h`, chân giữa đặt ở gốc toạ độ; pose lấy từ petPose. Ảnh chưa nạp xong thì trả về false
export function drawPet(ctx, id, h, pose, facing = 1, t = 0) {
  const b = bookOf(id, pose.move && HAS_RUN.has(id));
  if (!b) return false;
  let i = ((Math.floor(pose.ph * FRAMES) % FRAMES) + FRAMES) % FRAMES;
  if (!b.done[i]) { if (performance.now() - b.at > 40) bake(b, i); else i = b.last; } // vừa dựng một khung xong thì dùng tạm khung đó
  const k = h / H;
  ctx.save();
  ctx.translate(0, -pose.y * h);
  const q = PETS[id].q;
  if (q >= 2) {
    const r = h * (q === 3 ? 0.98 : 0.78) * (1 + Math.sin(t * 2) * 0.05);
    const al = ctx.globalAlpha;
    ctx.globalAlpha = al * (q === 3 ? 0.62 : 0.4);
    ctx.drawImage(haloOf(PETS[id].el), -r, -h * 0.5 - r, r * 2, r * 2);
    ctx.globalAlpha = al;
  }
  const m = MOUNT[PETS[id].way];
  if (m) {
    const cw = h * m.w * (1 + Math.sin(t * 2.3) * 0.04);
    const al = ctx.globalAlpha;
    ctx.globalAlpha = al * m.a;
    ctx.drawImage(cloudOf(m.tint), -cw / 2 - facing * h * 0.04, h * m.y, cw, cw * 0.4);
    ctx.globalAlpha = al;
  }
  ctx.scale(facing * pose.sx, pose.sy);
  if (pose.rot) { ctx.translate(0, -h * 0.4); ctx.rotate(pose.rot); ctx.translate(0, h * 0.4); }
  ctx.drawImage(b.sheet, (i % COLS) * b.cw, Math.floor(i / COLS) * b.ch, b.cw, b.ch, (-b.w / 2 - PAD.x) * k, (-H - PAD.t) * k, b.cw * k, b.ch * k);
  ctx.restore();
  return true;
}

// Con thú đi theo trên bản đồ: bóng, thân, vệt sáng theo hệ
export function createPetSprite(id, f) {
  const P = PETS[id];
  const h = PET_H[id];
  const motes = [];
  let emit = 0;
  preloadPet(id);
  return {
    id, el: P.el, h,
    update(dt) {
      warm(id);
      emit += dt * (f.moving ? 11 : 2.2) * (1 + P.q * 0.4); // bậc càng cao vệt sáng càng dày
      const at = f.at();
      while (emit >= 1) {
        emit -= 1;
        if (motes.length >= 26 + P.q * 6) break;
        motes.push({
          x: at.x - f.facing * h * (0.25 + Math.random() * 0.3), y: at.y - h * (0.15 + Math.random() * 0.65), age: 0, life: 0.5 + Math.random() * 0.5,
          vx: -f.facing * (4 + Math.random() * 14), vy: P.el === 'hoa' ? -16 - Math.random() * 16 : P.el === 'thuy' ? 6 + Math.random() * 12 : (Math.random() - 0.5) * 30,
          r: 0.9 + Math.random() * 1.3, c: TRAIL[P.el][Math.floor(Math.random() * 3)], s: Math.random() * 6,
        });
      }
      for (const m of motes) { m.age += dt; m.x += (m.vx + (P.el === 'thuy' ? Math.sin(m.age * 6 + m.s) * 10 : 0)) * dt; m.y += m.vy * dt; }
      for (let i = motes.length - 1; i >= 0; i--) if (motes[i].age >= motes[i].life) motes.splice(i, 1);
    },
    // vẽ tại gốc toạ độ (đã dời tới f.at())
    draw(ctx) { drawPet(ctx, id, h, petPose(f.way, f), f.facing, f.t); },
    drawMotes(ctx) {
      if (!motes.length) return;
      ctx.save();
      for (const m of motes) {
        const a = 1 - m.age / m.life;
        ctx.globalAlpha = a * 0.9;
        if (P.el === 'loi') {
          // tia điện nhỏ gấp khúc
          const q = m.r * 2.2;
          ctx.beginPath();
          ctx.moveTo(m.x - q * 0.5, m.y - q); ctx.lineTo(m.x + q * 0.35, m.y - q * 0.15); ctx.lineTo(m.x - q * 0.3, m.y + q * 0.15); ctx.lineTo(m.x + q * 0.5, m.y + q);
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = m.c;
          ctx.stroke();
          continue;
        }
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * (P.el === 'hoa' ? 0.5 + a * 0.7 : 1), 0, TAU);
        ctx.fillStyle = m.c;
        ctx.fill();
      }
      ctx.restore();
    },
  };
}
