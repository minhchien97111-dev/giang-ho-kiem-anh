// Các chiêu hệ Thủy bằng hình vẽ tay (Flow): đài sen Hồi Xuân, khiên sóng, phượng hoàng băng, mũi tên nước.
import { TAU, cell, createKit, c01, easeOut, hold, outBack, rnd } from './fxkit.js';

export function createWaterFx({ front, back, both, sizeOf, later, shake }) {
  const { blast, shock, blaze, pillar, circle, motes, warm } = createKit('thuy', { front, back });
  const ICE = { n: 'bang_no', glow: '#8adfff' };
  const FROST = ['#ffffff', '#a8e8ff'];

  // Nước tóe một lần: dâng lên thành ngọn sóng rồi vỡ
  function splash(L, x, y, w, hh, { life = 0.6, delay = 0 } = {}) {
    const flip = Math.random() < 0.5 ? -1 : 1;
    L.paint({
      life, delay,
      draw(g, k) {
        const f = Math.min(3.99, k * 4.4); const i = Math.floor(f); const q = c01((f - i - 0.45) / 0.55); const a = 1 - c01((k - 0.78) / 0.22);
        g.translate(x, y); g.scale(flip, 1);
        const W = w * 1.2 * (0.85 + 0.15 * easeOut(k)); const H = hh * 1.06 * (0.8 + 0.2 * easeOut(c01(k * 4)));
        g.globalAlpha = a * (1 - q * 0.6); cell(g, 'thuy_dat', i, W, H, 0.5, 0.945);
        if (i < 3 && q > 0) { g.globalAlpha = a * q; cell(g, 'thuy_dat', i + 1, W, H, 0.5, 0.945); }
      },
    });
  }
  // Vòng nước bay lên quanh người: nửa xa vẽ sau lưng, nửa gần vẽ trước mặt
  function halo(f, R, y0, y1, { life = 0.8, delay = 0, spin = 3 } = {}) {
    const rot = rnd(0, TAU);
    both({
      life, delay,
      draw(g, k, isFront) {
        const e = easeOut(k); const w = R * 2.4 * (0.75 + 0.25 * outBack(c01(k / 0.3))) * (1 - 0.2 * k);
        g.globalAlpha = hold(k, 0.12, 0.6);
        g.translate(f.x, y0 + (y1 - y0) * e);
        g.beginPath(); g.rect(-w, isFront ? 0 : -w, w * 2, w); g.clip();
        g.scale(1, 0.3); g.rotate(rot + k * life * spin);
        cell(g, 'thuy_no', 6, w, w);
      },
    });
  }
  // Mũi tên nước xoáy bay từ A tới B, trả về giây tới lúc chạm
  function arrow(x0, y0, x1, y1, len, { delay = 0, fly = 0.24 } = {}) {
    const a = Math.atan2(y1 - y0, x1 - x0); const up = Math.cos(a) < 0 ? -1 : 1;
    front.paint({
      life: fly, delay,
      draw(g, k) {
        const at = (q) => { const e = q * q * 0.4 + q * 0.6; return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e]; };
        const L = len * (0.45 + 0.55 * easeOut(c01(k / 0.35)));
        for (const [lag, al] of [[0.16, 0.25], [0.08, 0.45], [0, 1]]) {
          const [x, y] = at(Math.max(0, k - lag));
          g.save();
          if (lag) g.globalCompositeOperation = 'lighter'; else front.sprite('#3aa0ff', x, y, len * 0.4, len * 0.3, 0.7);
          g.globalAlpha = al * c01(k * 8);
          g.translate(x, y); g.rotate(a); g.scale(1, up * (1 + 0.16 * Math.sin(k * 30)));
          cell(g, 'thuy_ten', 0, L, L * (136 / 638) * 1.15, 0.9, 0.522);
          g.restore();
        }
      },
    });
    for (let i = 0; i < 6; i++) later((delay + (i / 6) * fly) * 1000, () => { const u = i / 6; front.sparks(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, '#9fe4ff', 3, { speed: 90, size: 3.6, g: 160 }); });
    return delay + fly;
  }
  function soak(T, s, y) {
    shake(7);
    blast(T.x, y, s * 0.5, { life: 0.56, L: back });
    blast(T.x, y + s * 0.06, s * 0.3, { life: 0.42, from: 2.2 });
    front.sparks(T.x, y, '#8fdcff', 18, { speed: s * 2.8, size: 5, g: 300 });
    shock(T.x, T.y, s * 1.1);
    splash(back, T.x, T.y - 1, s * 1.2, s * 0.8, { life: 0.62 });
    splash(front, T.x, T.y + 7, s * 0.9, s * 0.36, { life: 0.6, delay: 0.05 });
    motes(T.x, T.y, s * 0.45, s, 10, { life: 0.8 });
  }
  // Phượng hoàng băng vỗ cánh bay theo đường cong từ A qua B tới D
  const FLAP = [0, 1, 2, 1];
  function phoenix(A, B, D, size, dir, fly) {
    const at = (u) => [0, 1].map((i) => (1 - u) ** 2 * A[i] + 2 * u * (1 - u) * B[i] + u * u * D[i]);
    front.paint({
      life: fly + 0.1,
      draw(g, k) {
        const t = k * (fly + 0.1); const q = c01(t / fly); const u = q * 0.55 + q * q * 0.45; const out = c01((t - fly) / 0.1);
        const w = size * (0.35 + 0.65 * easeOut(c01(q / 0.45))) * (1 + out * 0.5);
        for (const [lag, al] of [[0.13, 0.22], [0.065, 0.36], [0, 1]]) {
          const v = Math.max(0, u - lag); const [x, y] = at(v); const [nx, ny] = at(Math.min(1, v + 0.03));
          g.save();
          if (lag) g.globalCompositeOperation = 'lighter'; else { g.save(); g.globalCompositeOperation = 'lighter'; front.sprite('#4ab8ff', x, y, w * 0.55, w * 0.45, 0.6 * (1 - out)); g.restore(); }
          g.globalAlpha = al * c01(q * 7) * (1 - out);
          g.translate(x, y); g.scale(dir, 1); g.rotate(Math.atan2(ny - y, Math.abs(nx - x) + 1e-6) * 0.75);
          cell(g, 'bang_phung', FLAP[Math.floor((t - lag * 0.4) * 15 + 4) % 4], w, w * (396 / 416), 0.68, 0.52);
          g.restore();
        }
      },
    });
    for (let i = 1; i < 13; i++) later((i / 13) * fly * 1000, () => { const q = i / 13; const [x, y] = at(q * 0.55 + q * q * 0.45); front.sparks(x - dir * size * 0.25, y + size * 0.08, '#c8f3ff', 3, { speed: 80, size: 3.8, g: 90, life: 0.7 }); });
  }
  // Cụm trụ băng mọc lên từ chân (x, y), rung rồi vỡ
  function spikes(L, x, y, w, { n = 'bang_tru', delay = 0, life = 1.1, flip = 1 } = {}) {
    const ratio = n === 'bang_tru' ? 517 / 524 : 353 / 387;
    L.paint({
      life, delay,
      draw(g, k) {
        const t = k * life; const e = outBack(c01(t / 0.17)); const left = life - t; const q = left < 0.2 ? Math.sin(t * 210) * 2 : 0;
        g.translate(x + q, y); g.scale(flip, 1);
        const W = w * (0.55 + 0.45 * Math.min(1, e)); const H = w * ratio * e;
        cell(g, n, 0, W, H, 0.5, 0.975);
        const lum = t < 0.16 ? 1 - t / 0.16 : left < 0.12 ? 1 - left / 0.12 : 0;
        if (lum > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = lum * 0.8; cell(g, n, 0, W, H, 0.5, 0.975); }
      },
      done() { front.shards(x, y - w * 0.4, '#c8f3ff', n === 'bang_tru' ? 12 : 6, { speed: w * 1.9, size: w * 0.06 }); },
    });
  }

  const scenes = {
    // Hồi Xuân: đài sen nở dưới chân, vòng nước lành bay lên, cánh hoa xoáy quanh người
    hoi_xuan({ C, edge = 90 }) {
      const W = Math.min(edge * 2.2, Math.max(C.h * 1.28, C.w * 3.2)); const LIFE = 1.35;
      circle(C.x, C.y + 3, W * 0.5, { life: 1.3, spin: 1.2 });
      const lotus = (L, n, top, hh) => L.paint({
        life: LIFE,
        draw(g, k) {
          const t = k * LIFE; const e = outBack(c01(t / 0.32)); const out = c01((k - 0.78) / 0.22);
          const w = W * (0.3 + 0.7 * e) * (1 + 0.012 * Math.sin(t * 9)); const H = W * 0.45 * (0.25 + 0.75 * e);
          g.globalAlpha = c01(t / 0.08) * (1 - out);
          g.translate(C.x, C.y + out * 5);
          // chân người ở 80% chiều cao đài sen: đứng lọt trong lòng hoa, cánh trước che mũi giày, đài không tràn xuống dòng chữ lượt đánh
          const foot = (0.8 - top) / hh;
          cell(g, n, 0, w, H * hh, 0.5, foot);
          if (t < 0.4) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = (0.4 - t) * 1.2; cell(g, n, 0, w, H * hh, 0.5, foot); }
        },
      });
      lotus(back, 'thuy_sen', 0, 1);
      lotus(front, 'thuy_sen2', 247 / 413, 166 / 413);
      back.paint({ life: 1.25, add: true, draw(g, k) { const a = hold(k, 0.25, 0.6); back.sprite('#6affc0', C.x, C.y - C.h * 0.6, W * 0.5, C.h * 0.95, a * 0.55); back.sprite('#fff0b0', C.x, C.y - C.h * 0.45, W * 0.26, C.h * 0.85, a * 0.5); } });
      pillar(back, C.x, C.y - 3, C.h * 1.3, { life: 1.15, delay: 0.1, a: 0.8, wide: 0.72 });
      for (let i = 0; i < 2; i++) halo(C, W * (0.42 - i * 0.03), C.y - 4, C.y - C.h * (i ? 0.5 : 1.05), { life: 0.8, delay: 0.16 + i * 0.3, spin: 3.4 });
      // cánh sen nhỏ xoáy lên
      for (let i = 0; i < 18; i++) {
        const a0 = rnd(0, TAU); const r = W * rnd(0.3, 0.5); const up = C.h * rnd(0.7, 1.3); const s = rnd(4, 7); const c = Math.random() < 0.5 ? '#ffd0e4' : '#ff8fc0'; const v = rnd(4.2, 6.2);
        both({ life: rnd(0.8, 1.15), delay: 0.15 + rnd(0, 0.35), draw(g, k, isFront) {
          const a = a0 + k * v; if ((Math.sin(a) > 0) !== isFront) return;
          g.globalAlpha = hold(k, 0.12, 0.7); g.translate(C.x + Math.cos(a) * r * (1 - k * 0.35), C.y - up * k + Math.sin(a) * r * 0.25); g.rotate(a * 1.7); g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(a * 1.3)));
          g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.6, -s * 0.8, s * 2, 0); g.quadraticCurveTo(s * 0.6, s * 0.8, 0, 0); g.fillStyle = c; g.fill();
        } });
      }
      motes(C.x, C.y, W * 0.4, C.h * 1.25, 20, { life: 1.1, delay: 0.15, cols: ['#fff0b0', '#8affc4'], size: 1.15 });
      return 430;
    },
    // Thủy Tiễn (quân hệ Thủy): nước tụ thành mũi tên xoáy, bay tới vỡ thành sóng
    thuy_tien({ C, T, dir }) {
      const s = sizeOf(T); const x0 = C.x + dir * C.w * 1.5; const y0 = C.y - C.h * 0.6; const y1 = T.y - T.h * 0.52;
      blast(x0, y0, s * 0.2, { life: 0.34 });
      splash(front, C.x, C.y + 6, C.h * 0.75, C.h * 0.26, { life: 0.5 });
      const hit = arrow(x0, y0, T.x, y1, s * 1.05, { delay: 0.18, fly: 0.25 }) * 1000;
      later(hit, () => soak(T, s, y1));
      return hit + 10;
    },
    // Thủy Thuẫn: vòi nước cuộn quanh người rồi khép lại thành khiên sóng
    thuy_thuan({ C, edge = 90 }) {
      const R = Math.min(edge, Math.max(C.h * 0.62, C.w * 1.7)); const cy = C.y - C.h * 0.5;
      circle(C.x, C.y + 2, R * 1.05, { life: 1.4, spin: 1.6 });
      pillar(back, C.x, C.y + 2, C.h * 1.3, { life: 0.55, wide: 0.62 });
      pillar(front, C.x, C.y + 8, C.h * 1.22, { life: 0.46, a: 0.72, wide: 0.6 });
      splash(back, C.x, C.y - 1, R * 1.9, C.h * 0.55, { life: 0.6 });
      splash(front, C.x, C.y + 8, R * 1.6, C.h * 0.3, { life: 0.6, delay: 0.04 });
      const LIFE = 1.15;
      back.paint({ life: LIFE, delay: 0.3, draw(g, k) { back.sprite('#2a7cf0', C.x, cy, R * 1.25, R * 1.25, hold(k, 0.15, 0.72) * 0.75); } });
      front.paint({
        life: LIFE, delay: 0.3,
        draw(g, k) {
          const t = k * LIFE; const e = outBack(c01(t / 0.24)); const wob = Math.sin(t * 22) * 0.05 * c01(1 - t / 0.55); const out = c01((k - 0.8) / 0.2);
          const w = (R / 0.42) * (0.35 + 0.65 * e) * (1 + out * 0.14);
          g.globalAlpha = c01(t / 0.07) * (1 - out);
          g.translate(C.x, cy); g.scale(1 + wob, 1 - wob); g.rotate(-0.25 + t * 1.15);
          cell(g, 'thuy_khien', 0, w, w);
          const lum = t < 0.3 ? 0.9 - t * 3 : 0.16 + 0.16 * Math.sin(t * 13);
          if (lum > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = lum * (1 - out); cell(g, 'thuy_khien', 0, w, w); }
        },
      });
      later(360, () => { shock(C.x, C.y, R * 1.5); front.sparks(C.x, cy, '#bfeeff', 18, { speed: R * 3.4, size: 4.4, g: 220 }); });
      later(1300, () => { front.sparks(C.x, cy, '#9fe4ff', 16, { speed: 220, size: 4 }); shock(C.x, C.y, R * 1.2, { life: 0.4 }); });
      motes(C.x, C.y, R * 0.9, C.h * 1.1, 14, { life: 1.2 });
      return 480;
    },
    // Băng Phong: phượng hoàng băng sà xuống, trụ băng mọc kín quanh địch rồi vỡ tan
    bang_phong({ C, T, dir }) {
      const s = sizeOf(T); const FLY = 0.5; const HOLD = 1.15;
      const top = Math.min(C.y - C.h * 1.15, T.y - T.h * 1.2);
      blast(C.x, C.y - C.h * 0.62, C.h * 0.32, { ...ICE, life: 0.36, L: back });
      phoenix([C.x - dir * C.w * 0.6, C.y - C.h * 0.55], [C.x + (T.x - C.x) * 0.42, top - s * 0.12], [T.x, T.y - T.h * 0.5], Math.max(s, C.h) * 1.35, dir, FLY);
      circle(T.x, T.y + 2, s * 0.9, { n: 'bang_tran', life: FLY + HOLD + 0.2, delay: 0.12, spin: 0.9 * dir, glow: '#4ab8ff' });
      later(FLY * 1000, () => {
        const y = T.y - T.h * 0.45;
        shake(10);
        front.flash(T.x, y, s * 0.6, '#a8e8ff', { life: 0.24 });
        blast(T.x, y, s * 0.62, { ...ICE, life: 0.6, L: back });
        front.sparks(T.x, y, '#d8f6ff', 22, { speed: s * 2.8, size: 5, g: 220 });
        shock(T.x, T.y, s * 1.5, { n: 'bang_no', life: 0.6 });
        spikes(back, T.x, T.y - 1, s * 1.3, { life: HOLD });
        spikes(front, T.x - s * 0.36, T.y + 7, s * 0.58, { n: 'bang_tru2', delay: 0.05, life: HOLD - 0.05 });
        spikes(front, T.x + s * 0.37, T.y + 8, s * 0.54, { n: 'bang_tru2', delay: 0.09, life: HOLD - 0.09, flip: -1 });
        motes(T.x, T.y, s * 0.7, s * 1.4, 22, { life: 1.4, drop: true, cols: FROST });
      });
      later((FLY + HOLD) * 1000, () => {
        const y = T.y - T.h * 0.42;
        shake(5);
        blast(T.x, y, s * 0.72, { ...ICE, life: 0.5, from: 4.6 });
        front.sparks(T.x, y, '#e4f8ff', 18, { speed: s * 2.2, size: 4.4, g: 260 });
        shock(T.x, T.y, s * 1.3, { n: 'bang_no', life: 0.45 });
      });
      return FLY * 1000 + 10;
    },
  };

  // Tụ nước trước khi ra chiêu
  function aura(f, life) {
    const r = Math.max(f.h * 0.5, f.w * 1.6);
    circle(f.x, f.y + 1, r, { life, spin: 2.4 });
    back.paint({ life, add: true, draw(g, k) { back.sprite('#2a8cf0', f.x, f.y - f.h * 0.5, r * 1.1, f.h * 0.85, hold(k, 0.18, 0.55) * 0.7); } });
    splash(back, f.x, f.y - 2, r * 1.9, f.h * 0.5, { life: life * 0.85, delay: 0.04 });
    splash(front, f.x, f.y + 7, r * 1.4, f.h * 0.2, { life: life * 0.8, delay: 0.08 });
    halo(f, r * 0.85, f.y - 2, f.y - f.h * 0.95, { life: life * 0.85, delay: 0.1, spin: 4 });
    motes(f.x, f.y, r * 0.8, f.h * 1.2, 12, { life: life * 0.8 });
  }
  // Nhánh Thủy Kiếm: Hồi Xuân bắn thêm một mũi nước; trả về ms tới lúc chạm
  function dart(C, T, dir) {
    const s = sizeOf(T); const y = T.y - T.h * 0.5;
    const hit = arrow(C.x + dir * C.w * 1.3, C.y - C.h * 0.6, T.x, y, s * 0.9, { fly: 0.22 }) * 1000;
    later(hit, () => soak(T, s * 0.9, y));
    return hit;
  }
  return { scenes, aura, dart, warm };
}
