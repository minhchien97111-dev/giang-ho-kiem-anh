// Ba tuyệt chiêu hệ Lôi bằng hình vẽ tay (Flow): vệt chém sấm, tia sét, ấn Thiên Lôi, mây giông và cự kiếm từ trời.
import { TAU, cell, createKit, c01, easeOut, hold, rnd } from './fxkit.js';

export function createThunderFx({ front, back, sizeOf, later, shake }) {
  const { blast, shock, blaze, circle, crescent, motes, warm } = createKit('loi', { front, back });

  // Tia sét từ A đánh tới B: xé xuống thật nhanh, đổi hình liên tục rồi tắt. wide: bề ngang so với chiều dài, không vượt quá max điểm ảnh
  function bolt(L, x0, y0, x1, y1, { life = 0.3, delay = 0, n = 'loi_set', wide = 1, max = 170, done = null } = {}) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1; const rot = Math.atan2(-(x1 - x0), y1 - y0);
    const H = len / 0.89; const W = Math.min(max, H * (n === 'loi_to' ? 0.475 : 0.448) * wide); const ax = n === 'loi_to' ? 0.492 : 0.499;
    const looks = Array.from({ length: 16 }, () => [Math.floor(rnd(0, 4)), Math.random() < 0.5 ? -1 : 1, rnd(0.78, 1)]);
    L.flash(x1, y1, W * 0.55, '#b48aff', { life: life * 0.7, delay: delay + 0.03 });
    L.paint({
      life, delay, done,
      draw(g, k) {
        const t = k * life; const [f, flip, lum] = looks[Math.floor(t / 0.055) % 16]; const out = c01((k - 0.45) / 0.55);
        g.translate(x1, y1); g.rotate(rot); g.scale(flip * (1 - out * 0.45), 1);
        if (t < 0.05) { g.beginPath(); g.rect(-W, -H, W * 2, H * (0.3 + (t / 0.05) * 0.9)); g.clip(); }
        g.globalAlpha = lum * (1 - out ** 1.5); cell(g, n, f, W, H, ax, 0.89);
        if (k < 0.5) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = (0.5 - k) * 1.1; cell(g, n, f, W * 1.12, H, ax, 0.89); }
      },
    });
  }
  // Lồng điện lách tách quanh người
  function cage(f, r, { life = 0.6, delay = 0 } = {}) {
    const looks = Array.from({ length: 32 }, () => [5 + Math.floor(rnd(0, 3)), rnd(0, TAU), rnd(0.35, 1), rnd(0.88, 1.08)]);
    front.paint({
      life, delay,
      draw(g, k) {
        const [i, rot, a, z] = looks[Math.floor((k * life) / 0.065) % 32];
        g.globalAlpha = a * (1 - k ** 3) * c01(k * 12);
        g.translate(f.x, f.y - f.h * 0.48); g.scale(0.92, 1.04); g.rotate(rot);
        cell(g, 'loi_no', i, r * 2.4 * z, r * 2.4 * z);
      },
    });
  }
  // Mây giông kéo tới, chớp trong lòng mây
  function storm(x, y, w, life) {
    front.paint({
      life,
      draw(g, k) {
        const e = easeOut(c01((k * life) / 0.26)); const out = c01((k - 0.8) / 0.2); const t = k * life;
        g.translate(x + Math.sin(t * 5) * 3, y - (1 - e) * w * 0.12 - out * w * 0.06);
        const W = w * (0.55 + 0.45 * e) * (1 + out * 0.1); const H = W * 0.341 * (1 + 0.03 * Math.sin(t * 9));
        g.globalAlpha = e * (1 - out); cell(g, 'loi_may', 0, W, H);
        const f = Math.sin(t * 47) * Math.sin(t * 29);
        if (f > 0.1) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = f * e * (1 - out); cell(g, 'loi_may', 0, W, H); }
      },
    });
  }
  // Cự kiếm từ lòng mây (cao cy) cắm xuống (x, y), đứng rung một nhịp rồi tan thành điện
  function sword(x, y, len, cy, dir, { delay = 0, fall = 0.16, stay = 0.5 } = {}) {
    const life = fall + stay; const H = len * (229 / 754);
    front.paint({
      life, delay,
      draw(g, k) {
        const t = k * life; const q = c01(t / fall); const out = c01((t - fall - stay * 0.55) / (stay * 0.45));
        const tip = cy + (y - cy) * q ** 1.7;
        if (q < 1) { g.beginPath(); g.rect(x - len, cy, len * 2, len * 3); g.clip(); }
        g.save(); g.globalCompositeOperation = 'lighter';
        front.sprite('#8a4aff', x, tip - len * 0.45, len * 0.32, len * 0.62, 0.8 * (1 - out));
        if (q < 1) front.sprite('#e2d0ff', x, tip - len * 0.6, len * 0.07, len * 0.9, 0.9);
        g.restore();
        const shiver = q < 1 ? 0 : Math.sin(t * 95) * 3 * (1 - c01((t - fall) / 0.22));
        g.translate(x + shiver, tip); g.rotate(Math.PI / 2); g.scale(1, dir * (1 + out * 0.25));
        g.globalAlpha = 1 - out; cell(g, 'loi_kiem', 0, len, H, 0.985, 0.312);
        const glow = q < 1 ? 0.5 : Math.max(0.1, 0.55 - (t - fall) * 2) + out * 0.6;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = c01(glow) * (1 - out); cell(g, 'loi_kiem', 0, len, H, 0.985, 0.312);
      },
    });
  }

  const scenes = {
    // Lôi Kích: lao tới kéo theo sét, hai nhát chém sấm, thiên lôi bổ xuống đúng nhát kiếm
    loi_kich({ C, T, dir, melee }) {
      const s = sizeOf(T); const y = T.y - T.h * 0.5;
      const t0 = melee({ bare: true });
      blaze(front, C.x, C.y + 5, s * 0.8, s * 0.3, { life: 0.4 });
      for (let i = 0; i < 3; i++) bolt(back, C.x - dir * C.w * 0.4, C.y - C.h * (0.2 + i * 0.26), T.x - dir * s * 0.12, T.y - T.h * (0.24 + i * 0.2), { delay: 0.08 + i * 0.045, life: 0.26, wide: 0.75, max: s * 0.4 });
      later(t0 - 110, () => {
        crescent(T.x, y - s * 0.04, s * 0.72, dir, { n: 'loi_chem1', tilt: 0.1 });
        crescent(T.x, y + s * 0.02, s * 0.66, dir, { n: 'loi_chem2', delay: 0.14, tilt: 0.45, flip: -1 });
      });
      later(t0 - 20, () => bolt(front, T.x - dir * s * 0.12, Math.min(-16, T.y - T.h - s * 0.75), T.x, T.y + 2, { life: 0.4, max: s * 0.9 }));
      later(t0 + 20, () => {
        shake(9);
        blast(T.x + dir * s * 0.05, y, s * 0.44, { life: 0.52, L: back });
        front.flash(T.x, y, s * 0.5, '#c49aff', { life: 0.2 });
        front.sparks(T.x, y, '#ffe9a0', 26, { speed: s * 3.2, size: 5, dir: dir > 0 ? 0 : Math.PI, spread: 3.6 });
        shock(T.x, T.y, s * 1.05);
        cage(T, s * 0.5, { life: 0.5, delay: 0.06 });
      });
      later(t0 + 90, () => {
        blaze(back, T.x, T.y - 2, s * 1.15, s * 0.6, { life: 0.6, fps: 17 });
        blaze(front, T.x, T.y + 6, s * 0.95, s * 0.3, { life: 0.65, fps: 17 });
        motes(T.x, T.y, s * 0.45, s * 1.1, 12, { life: 0.8 });
      });
      return t0;
    },
    // Thiên Lôi Ấn: ấn sấm mở trên trời và dưới chân, hai tia dò đường rồi thiên lôi giáng thẳng, địch bị nhốt trong lồng điện
    loi_an({ T, dir }) {
      const s = sizeOf(T); const top = Math.max(34, T.y - T.h - s * 0.25); // ngay trên đầu, không che thanh máu
      circle(T.x, T.y + 2, s * 0.84, { life: 1.6, spin: -1.6 * dir });
      circle(T.x, top, s * 0.56, { life: 1.05, spin: 2.6 * dir, L: front, flat: 0.3 });
      front.paint({ life: 0.5, delay: 0.12, add: true, draw(g, k) { front.sprite('#a87aff', T.x, (top + T.y) / 2, s * 0.34, (T.y - top) * 0.62, hold(k, 0.4, 0.6) * 0.6); } });
      motes(T.x, T.y, s * 0.5, T.y - top, 12, { life: 0.5 });
      [[-0.34, 0.2], [0.32, 0.29]].forEach(([q, d], i) => bolt(i ? front : back, T.x + q * s * 0.7, top, T.x + q * s, T.y + (i ? 6 : -3), { delay: d, life: 0.26, wide: 0.7, done: () => blaze(front, T.x + q * s, T.y + 5, s * 0.5, s * 0.24, { life: 0.4, fps: 18 }) }));
      later(410, () => bolt(front, T.x, top - s * 0.06, T.x, T.y + 3, { n: 'loi_to', life: 0.52, wide: 1.1 }));
      later(440, () => {
        shake(11);
        blast(T.x, T.y - T.h * 0.42, s * 0.52, { life: 0.56, L: back });
        front.flash(T.x, T.y - T.h * 0.3, s * 0.62, '#c49aff', { life: 0.24 });
        front.sparks(T.x, T.y - T.h * 0.15, '#ffe9a0', 24, { speed: s * 2.8, size: 5, dir: -Math.PI / 2, spread: 3 });
        shock(T.x, T.y, s * 1.35, { life: 0.55 });
        cage(T, s * 0.54, { life: 1.1, delay: 0.1 });
        blaze(back, T.x, T.y - 2, s * 1.35, s * 0.66, { life: 1.05, fps: 16 });
        blaze(front, T.x, T.y + 7, s * 1.1, s * 0.34, { life: 1.1, fps: 16, delay: 0.04 });
        motes(T.x, T.y, s * 0.55, s * 1.2, 18, { life: 1.1 });
      });
      return 450;
    },
    // Vạn Lôi Phá: mây giông kéo tới, mưa sét, rồi cự kiếm từ lòng mây cắm xuống
    van_loi({ C, T, dir, edge = 90 }) {
      const s = Math.max(sizeOf(T), 96);
      const cy = Math.max(44, T.y - T.h - s * 0.2);
      cage(C, Math.min(edge, C.h * 0.5), { life: 0.4 });
      bolt(front, C.x, C.y - C.h * 0.95, T.x - dir * s * 0.55, cy + s * 0.02, { life: 0.3, delay: 0.03, wide: 1.5, max: s * 0.6 }); // kiếm khí gọi mây
      storm(T.x, cy, s * 1.62, 1.12);
      circle(T.x, T.y + 2, s * 0.92, { life: 1.6, spin: 1.8 * dir });
      [-0.58, 0.46, -0.24, 0.66, 0.12, -0.44, 0.32].forEach((q, i) => {
        const x = T.x + q * s; const y = T.y + (i % 2 ? 6 : -4);
        bolt(i % 2 ? front : back, x * 0.75 + T.x * 0.25, cy + s * 0.08, x, y, {
          delay: 0.16 + i * 0.062, life: 0.25, wide: 0.82,
          done: () => { blaze(i % 2 ? front : back, x, y + 2, s * 0.46, s * 0.26, { life: 0.4, fps: 18 }); },
        });
        later(200 + i * 62, () => { front.sparks(x, y, '#ffe9a0', 5, { speed: 200, size: 4, dir: -Math.PI / 2, spread: 2.2 }); if (i % 3 === 0) shake(4); });
      });
      const hit = 740;
      sword(T.x, T.y + 3, s * 1.5, cy, dir, { delay: (hit - 160) / 1000, fall: 0.16, stay: 0.6 });
      later(hit, () => {
        const y = T.y - T.h * 0.36;
        shake(14);
        back.flash(T.x, y, s * 1.1, '#b48aff', { life: 0.3 });
        blast(T.x, y, s * 0.8, { life: 0.7, L: back });
        blast(T.x - s * 0.42, y + s * 0.2, s * 0.34, { life: 0.46, delay: 0.1 });
        blast(T.x + s * 0.4, y - s * 0.14, s * 0.36, { life: 0.48, delay: 0.17 });
        shock(T.x, T.y, s * 1.7, { life: 0.6 });
        shock(T.x, T.y, s * 1.2, { delay: 0.14, life: 0.5 });
        blaze(back, T.x, T.y - 3, s * 1.65, s * 0.85, { life: 1.1, fps: 16 });
        blaze(front, T.x - s * 0.32, T.y + 7, s * 0.8, s * 0.4, { life: 1, fps: 16, delay: 0.06 });
        blaze(front, T.x + s * 0.34, T.y + 7, s * 0.76, s * 0.36, { life: 0.95, fps: 16, delay: 0.1 });
        cage(T, s * 0.58, { life: 0.9, delay: 0.25 });
        front.sparks(T.x, y + s * 0.2, '#ffe9a0', 22, { speed: s * 3.6, size: 5, life: 0.7 });
        front.shards(T.x, T.y - 6, '#4a3a6a', 10, { speed: 300, size: 7 });
        motes(T.x, T.y, s * 0.75, s * 1.4, 22, { life: 1.1, delay: 0.1 });
      });
      return hit;
    },
  };

  // Tụ sét trước khi ra chiêu
  function aura(f, life) {
    const r = Math.max(f.h * 0.5, f.w * 1.6);
    circle(f.x, f.y + 1, r, { life, spin: 2.4 });
    back.paint({ life, add: true, draw(g, k) { back.sprite('#8a4aff', f.x, f.y - f.h * 0.5, r * 1.1, f.h * 0.85, hold(k, 0.18, 0.55) * 0.75); } });
    blaze(back, f.x, f.y - 2, r * 1.9, f.h * 0.4, { life: life * 0.95, delay: 0.04, fps: 17 });
    blaze(front, f.x, f.y + 7, r * 1.4, f.h * 0.17, { life: life * 0.85, delay: 0.08, fps: 17 });
    cage(f, r * 0.92, { life: life * 0.55, delay: 0.1 });
    motes(f.x, f.y, r * 0.8, f.h * 1.2, 12, { life: life * 0.8 });
  }
  return { scenes, aura, warm };
}
