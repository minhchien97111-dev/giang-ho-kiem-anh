// Đồ nghề chung cho cảnh tuyệt chiêu ba hệ, vẽ bằng hình tay (Flow) ở img/fx: nổ, sóng đất, lửa/điện/nước bám đất, cột, trận đồ, vệt chém.
// Ảnh chưa nạp xong thì phần hình bỏ qua, chiêu vẫn còn chớp sáng và tia bắn.
import { loadImg, dropImg } from './backdrops.js';

export const TAU = Math.PI * 2;
export const rnd = (a, b) => a + Math.random() * (b - a);
export const c01 = (v) => Math.max(0, Math.min(1, v));
export const easeOut = (k) => 1 - (1 - k) ** 3;
export const outBack = (k) => { const q = k - 1; return 1 + 2.7 * q ** 3 + 1.7 * q ** 2; };
// lên đến đỉnh ở a, giữ, rồi tắt dần từ b
export const hold = (k, a, b) => c01(k / a) * (k > b ? c01((1 - k) / (1 - b)) : 1);

// tên ảnh: [bề ngang ô, bề cao ô, số ô mỗi hàng, tổng số khung]
export const SHEET = {
  hoa: { no: [320, 320, 4, 8], cot: [288, 576, 4, 4], dat: [420, 270, 4, 4], chem1: [576, 576, 1, 1], chem2: [576, 576, 1, 1], tran: [560, 560, 1, 1], tt: [160, 480, 1, 1], dau: [467, 370, 1, 1], than: [484, 185, 1, 1] },
  loi: { loi_no: [320, 320, 4, 8], loi_set: [258, 576, 4, 4], loi_to: [304, 640, 1, 1], loi_dat: [320, 203, 4, 4], loi_chem1: [576, 576, 1, 1], loi_chem2: [576, 576, 1, 1], loi_tran: [500, 500, 1, 1], loi_may: [675, 230, 1, 1], loi_kiem: [754, 229, 1, 1] },
  thuy: { thuy_no: [320, 320, 4, 8], thuy_cot: [264, 526, 4, 4], thuy_dat: [320, 264, 4, 4], thuy_tran: [500, 500, 1, 1], thuy_khien: [640, 640, 1, 1], thuy_ten: [638, 136, 1, 1], thuy_sen: [584, 413, 1, 1], thuy_sen2: [584, 166, 1, 1], bang_no: [320, 320, 4, 8], bang_tran: [500, 500, 1, 1], bang_tru: [524, 517, 1, 1], bang_tru2: [387, 353, 1, 1], bang_phung: [416, 396, 3, 3] },
};
const CELL = Object.assign({}, ...Object.values(SHEET));
export const fxSrc = (n) => `img/fx/${n}.webp`;
export const fxImg = (n) => { const e = loadImg(fxSrc(n)); return e.ok ? e.img : null; };
// Nạp và giải nén sẵn hình của các hệ, để chiêu đầu tiên không khựng
export function preloadFx(...els) {
  if (typeof Image === 'undefined') return Promise.resolve();
  const names = [...new Set(els)].flatMap((e) => Object.keys(SHEET[e] || {}));
  return Promise.all(names.map((n) => loadImg(fxSrc(n)).p.then((i) => i?.decode?.().catch(() => {}))));
}
// Chỉ giữ hình chiêu của các hệ này (mỗi hệ ~13 MB khi giải nén)
export function onlyFx(...els) {
  for (const e in SHEET) if (!els.includes(e)) for (const n in SHEET[e]) dropImg(fxSrc(n));
}
// Vẽ khung thứ i vào hộp w × h, điểm neo (ax, ay) đặt ở gốc toạ độ hiện tại
export function cell(g, n, i, w, h, ax = 0.5, ay = 0.5) {
  const im = fxImg(n);
  if (!im) return;
  const [cw, ch, cols, total] = CELL[n];
  const f = ((Math.floor(i) % total) + total) % total;
  g.drawImage(im, (f % cols) * cw, Math.floor(f / cols) * ch, cw, ch, -w * ax, -h * ay, w, h);
}
// Hình bám đất: [phóng ngang, phóng cao, vị trí chân] để w, hh truyền vào đúng bằng phần nhìn thấy
const GROUND = { dat: [1.2, 1.28, 0.955], loi_dat: [1.28, 1.08, 0.94], thuy_dat: [1.2, 1.06, 0.945] };

// Màu và ảnh mặc định theo hệ
const THEME = {
  hoa: { no: 'no', cot: 'cot', dat: 'dat', tran: 'tran', glow: '#ff7a1a', deep: '#ff6a1a', motes: ['#ffd86a', '#ff7a2a'] },
  loi: { no: 'loi_no', cot: 'loi_set', dat: 'loi_dat', tran: 'loi_tran', glow: '#a86aff', deep: '#7a3cff', motes: ['#ffe9a0', '#b48aff'] },
  thuy: { no: 'thuy_no', cot: 'thuy_cot', dat: 'thuy_dat', tran: 'thuy_tran', glow: '#4ab8ff', deep: '#2a8cf0', motes: ['#e2f9ff', '#6ac8ff'] },
};

export function createKit(elem, { front, back }) {
  const Q = THEME[elem];
  // Vụ nổ: lật 8 khung, khung sau hiện dần đè lên khung trước. from: bắt đầu từ khung nào
  function blast(x, y, r, { life = 0.6, delay = 0, L = front, n = Q.no, glow = Q.glow, from = 0.9, turn = true } = {}) {
    const rot = turn ? rnd(0, TAU) : 0; const flip = Math.random() < 0.5 ? -1 : 1;
    L.flash(x, y, r * 1.35, glow, { life: life * 0.5, delay });
    L.paint({
      life, delay,
      draw(g, k) {
        const f = Math.min(7.99, from + (8 - from) * k ** 0.82); const i = Math.floor(f); const q = f - i;
        const w = r * 2.5 * (0.86 + 0.24 * easeOut(k));
        g.translate(x, y - r * 0.18 * k); g.rotate(rot); g.scale(flip, 1);
        const a = 1 - c01((k - 0.82) / 0.18);
        g.globalAlpha = a * (q < 0.4 ? 1 : 1 - ((q - 0.4) / 0.6) * 0.75); cell(g, n, i, w, w);
        if (i < 7) { g.globalAlpha = a * q; cell(g, n, i + 1, w, w); }
      },
    });
  }
  // Vòng sóng lan trên mặt đất
  function shock(x, y, R, { life = 0.5, delay = 0, n = Q.no } = {}) {
    const rot = rnd(0, TAU);
    back.paint({
      life, delay,
      draw(g, k) {
        const w = R * 2.4 * (0.25 + 0.75 * easeOut(k)); const q = c01((k - 0.35) / 0.65);
        g.translate(x, y); g.scale(1, 0.32); g.rotate(rot);
        g.globalAlpha = 1 - q; cell(g, n, 6, w, w);
        g.globalAlpha = q * (1 - k) * 2; cell(g, n, 7, w, w);
      },
    });
  }
  // Lửa, điện bám đất: bùng lên rồi tàn. w: bề ngang, hh: chiều cao
  function blaze(L, x, y, w, hh, { life = 0.9, delay = 0, fps = 13, n = Q.dat } = {}) {
    const ph = rnd(0, 4); const flip = Math.random() < 0.5 ? -1 : 1; const [kw, kh, ay] = GROUND[n];
    L.paint({
      life, delay,
      draw(g, k) {
        const e = outBack(c01((k * life) / 0.2)); const out = c01((k - 0.62) / 0.38);
        g.globalAlpha = 1 - out ** 2;
        g.translate(x, y); g.scale(flip, 1);
        cell(g, n, ph + k * life * fps, w * kw * (0.7 + 0.3 * e) * (1 - out * 0.2), hh * kh * e * (1 - out * 0.55), 0.5, ay);
      },
    });
  }
  // Cột xoáy phụt từ đất
  function pillar(L, x, y, hh, { life = 0.9, delay = 0, a = 1, wide = 0.5 } = {}) {
    const ph = rnd(0, 4); const flip = Math.random() < 0.5 ? -1 : 1;
    L.flash(x, y - hh * 0.4, hh * 0.62, Q.deep, { life: life * 0.8, delay });
    L.paint({
      life, delay,
      draw(g, k) {
        const t = k * life; const up = easeOut(c01(t / 0.16)); const out = c01((k - 0.68) / 0.32);
        g.globalAlpha = a * (1 - out ** 1.6);
        g.translate(x, y); g.scale(flip, 1);
        const w = hh * wide * (1.25 - 0.25 * c01(t / 0.24)) * (1 - out * 0.6) * (1 + 0.03 * Math.sin(t * 40));
        cell(g, Q.cot, ph + t * 15, w, hh * (0.15 + 0.85 * up) * (1 + out * 0.12), 0.5, 0.975);
      },
    });
  }
  // Trận đồ trải trên mặt đất (hoặc lơ lửng: L = front, flat lớn hơn)
  function circle(x, y, R, { life = 0.9, delay = 0, spin = 1.1, a = 1, n = Q.tran, L = back, flat = 0.3, glow = Q.deep } = {}) {
    L.paint({
      life, delay,
      draw(g, k) {
        const e = outBack(c01((k * life) / 0.24)); const q = a * hold(k, 0.12, 0.62);
        g.save(); g.globalCompositeOperation = 'lighter'; L.sprite(glow, x, y, R * 1.25, R * flat * 1.5, q * 0.75); g.restore();
        g.globalAlpha = q;
        g.translate(x, y); g.scale(1, flat); g.rotate(k * life * spin);
        cell(g, n, 0, R * 2.2 * e, R * 2.2 * e);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = q * 0.6; cell(g, n, 0, R * 2.2 * e, R * 2.2 * e);
      },
    });
  }
  // Vệt chém lưỡi liềm: quét theo góc, kéo theo hai bóng mờ
  function crescent(x, y, r, dir, { n, delay = 0, tilt = 0, flip = 1, life = 0.44 } = {}) {
    front.paint({
      life, delay,
      draw(g, k) {
        const e = easeOut(c01(k / 0.42)); const out = c01((k - 0.45) / 0.55);
        const w = r * 2.35 * (0.82 + 0.18 * e + 0.12 * out);
        g.translate(x + dir * r * (0.22 * e + 0.12 * out - 0.2), y); g.scale(dir, flip);
        for (const [lag, a] of [[0.34, 0.28], [0.17, 0.5], [0, 1]]) {
          g.save();
          g.globalAlpha = a * (1 - out ** 1.4);
          if (lag) g.globalCompositeOperation = 'lighter';
          g.rotate(tilt - (1 - e) * 1.15 - lag * (1 - e * 0.55));
          if (k < 0.24) { g.beginPath(); g.moveTo(-w * 0.08, 0); g.arc(-w * 0.08, 0, w, -2.6, -2.6 + 5.3 * easeOut(k / 0.24)); g.closePath(); g.clip(); }
          cell(g, n, 0, w, w, 0.46, 0.5);
          g.restore();
        }
      },
    });
  }
  // Đốm sáng bay lên (tàn lửa, tia điện, bụi nước). drop: rơi xuống
  function motes(x, y, w, hh, n, { life = 1, delay = 0, drop = false, cols = Q.motes, size = 1 } = {}) {
    for (let i = 0; i < n; i++) {
      const ox = x + rnd(-w, w); const go = hh * rnd(0.5, 1.1) * (drop ? -0.6 : 1); const oy = drop ? y - hh * rnd(0.6, 1.1) : y; const s = rnd(2, 4.6) * size; const c = Math.random() < 0.4 ? cols[0] : cols[1]; const p = rnd(0, TAU);
      front.paint({ life: life * rnd(0.6, 1.1), delay: delay + rnd(0, 0.35), add: true, draw(g, k) { front.sprite(c, ox + Math.sin(k * 5 + p) * 9, oy - go * easeOut(k), s, s, Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.05))); } });
    }
  }
  // Vẽ thử mọi ảnh của hệ đúng cỡ thật, để card đồ họa nhận ảnh trước khi ra chiêu
  function warm(x, y, r) {
    for (const L of [front, back]) L.paint({ life: 0.3, draw(g) { g.translate(x, y - r); for (const n of Object.keys(SHEET[elem])) cell(g, n, 1, r, r); } });
  }
  return { blast, shock, blaze, pillar, circle, crescent, motes, warm };
}
