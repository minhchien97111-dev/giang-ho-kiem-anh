// Ba tuyệt chiêu hệ Hỏa bằng hình vẽ tay (Flow): vệt chém lửa, thiên thạch, cột lửa xoáy và rồng lửa.
import { cell, createKit, c01, easeOut, fxImg, hold, rnd } from './fxkit.js';

// Đường cong Catmull-Rom chia đều theo độ dài để rồng bay đều; knots[i] = quãng đường tới điểm thứ i
export function makePath(P) {
  const STEP = 16;
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)]; const b = P[i]; const c = P[i + 1]; const d = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < STEP; j++) {
      const t = j / STEP; const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      pts.push([f(0), f(1)]);
    }
  }
  pts.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  function at(s) {
    const v = Math.max(0, Math.min(total, s));
    let lo = 1; let hi = len.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (len[m] < v) lo = m + 1; else hi = m; }
    const q = (v - len[lo - 1]) / (len[lo] - len[lo - 1] || 1);
    return [pts[lo - 1][0] + (pts[lo][0] - pts[lo - 1][0]) * q, pts[lo - 1][1] + (pts[lo][1] - pts[lo - 1][1]) * q];
  }
  return { at, total, knots: P.map((_, i) => len[Math.min(len.length - 1, i * STEP)]) };
}

export function createFireFx({ front, back, both, sizeOf, later, shake }) {
  const { blast, shock, blaze, pillar, circle, crescent, motes, warm } = createKit('hoa', { front, back });
  // Thiên thạch rơi chéo xuống (x, y), chạm đất thì nổ
  function meteor(x, y, r, dir, delay, big = false) {
    const x0 = x - dir * r * 6.5; const y0 = y - r * 13;
    const ang = Math.atan2(y - y0, x - x0) - Math.PI / 2;
    const s = r / 53;
    front.paint({
      life: 0.3, delay,
      draw(g, k) {
        const q = k ** 1.6; const px = x0 + (x - x0) * q; const py = y0 + (y - r - y0) * q;
        g.save(); g.globalCompositeOperation = 'lighter'; front.sprite('#ff6a1a', px, py, r * 3, r * 3, 0.75); g.restore();
        g.globalAlpha = c01(k * 6);
        g.translate(px, py); g.rotate(ang);
        cell(g, 'tt', 0, 160 * s * (1 + 0.06 * Math.sin(k * 40)), 480 * s * (0.9 + 0.25 * k), 0.5, 0.845);
      },
      done() {
        blast(x, y - r * 0.9, r * (big ? 2.6 : 2.1), { life: 0.42 });
        blaze(front, x, y + 3, r * 4.2, r * 2.6, { life: 0.75 });
        shock(x, y, r * 4, { life: 0.4 });
        front.sparks(x, y - 4, '#ffb04a', 9, { speed: 240, size: 4, dir: -Math.PI / 2, spread: 2.4 });
        front.shards(x, y - 4, '#5a2a22', 5, { speed: 230, size: r * 0.2 });
        shake(big ? 6 : 3);
      },
    });
  }

  // ---------- Rồng lửa ----------
  // Thân ghép từ nhiều lát của dải vảy lặp được, uốn theo đường bay; đoạn nào vòng ra sau lưng thì vẽ ở lớp sau.
  const TILE = 433; // chiều dài một vòng lặp của dải thân (ảnh có thêm một mẩu nối ở đuôi)
  const AXIS = 127; // trục thân tính từ mép trên ảnh dải thân (phía trên là bờm lửa)
  function dragon(P, { dir, thick: full, body, fly, behind }) {
    const N = Math.ceil(body / 6); const dl = body / N;
    const life = fly * 1.42;
    both({
      life,
      draw(g, k, isFront) {
        const im = fxImg('than');
        const L = isFront ? front : back;
        const t = k * life; const lead = c01(t / fly);
        const thick = full * (0.45 + 0.55 * easeOut(c01(lead / 0.55))); // mới trồi lên thì nhỏ, lớn dần
        const S = thick / 113; // vảy trong ảnh dày 113 px, cổ rồng cũng vậy
        const head = P.total * (lead * 0.5 + lead * lead * 0.5) + (t > fly ? ((t - fly) / (fly * 0.42)) * body : 0);
        const spot = (s) => {
          const [x, y] = P.at(s); const [a, b] = P.at(s - 5); const [c, d] = P.at(s + 5);
          const q = Math.hypot(c - a, d - b) || 1; const far = (head - s) / body;
          const wob = Math.sin((head - s) * 0.035 - t * 15) * thick * 0.24 * Math.min(1, far * 5) * Math.min(1, s / 60);
          return [x - ((d - b) / q) * wob, y + ((c - a) / q) * wob];
        };
        const hidden = (s) => s > behind[0] && s < behind[1];
        const pts = [];
        for (let i = N; i >= 0; i--) { const s = head - i * dl; if (s >= 0 && s <= P.total + dl) pts.push([i, s, ...spot(s)]); }
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let j = 0; j < pts.length; j += 6) if (hidden(pts[j][1]) !== isFront) L.sprite('#ff5a14', pts[j][2], pts[j][3], thick * 1.5, thick * 1.5, 0.34);
        g.restore();
        if (im) for (let j = 0; j < pts.length - 1; j++) {
          const [i, s, x, y] = pts[j];
          if (hidden(s) === isFront) continue;
          const [, , nx, ny] = pts[j + 1];
          const u = i / N; const w = (u > 0.35 ? 1 - ((u - 0.35) / 0.65) ** 1.5 * 0.9 : 1) * (1 + 0.06 * Math.sin(t * 20 + i));
          const step = dl / S; const sx = (((N - i) * step) % TILE + TILE) % TILE;
          g.save();
          g.translate(x, y); g.rotate(Math.atan2(ny - y, nx - x)); g.scale(1, dir * w);
          g.drawImage(im, sx, 0, Math.min(step * 1.9, 484 - sx), 185, -dl * 0.1, -AXIS * S, Math.min(step * 1.9, 484 - sx) * S, 185 * S);
          g.restore();
        }
        // đầu: cổ trong ảnh nằm ở mép trái, trục cổ ở 62% chiều cao
        if (head <= P.total && hidden(head) !== isFront && pts.length > 1) {
          const [x, y] = spot(head); const [bx, by] = P.at(head - thick * 0.7); const [ax, ay] = P.at(Math.min(P.total, head + thick * 0.5));
          const z = S * 1.14;
          g.globalAlpha = c01(t / 0.08);
          g.translate(x, y); g.rotate(Math.atan2(ay - by, ax - bx) + Math.sin(t * 17) * 0.05 * dir); g.scale(1, dir);
          cell(g, 'dau', 0, 467 * z, 370 * z, 0.1, 0.62);
        }
      },
    });
  }

  // ---------- Ba chiêu ----------
  const scenes = {
    // Liệt Hỏa Trảm: hai nhát chém lửa bắt chéo, bùng nổ, lửa bám dưới chân
    liet_hoa({ T, dir, melee }) {
      const s = sizeOf(T); const y = T.y - T.h * 0.5;
      const t0 = melee({ bare: true }); // ms tới lúc chạm; vệt vung vũ khí thường nhường chỗ cho vệt lửa
      later(t0 - 110, () => {
        crescent(T.x, y - s * 0.04, s * 0.72, dir, { n: 'chem1', tilt: 0.1 });
        crescent(T.x, y + s * 0.02, s * 0.66, dir, { n: 'chem2', delay: 0.15, tilt: 0.45, flip: -1 });
      });
      later(t0 + 20, () => {
        shake(9);
        blast(T.x + dir * s * 0.06, y, s * 0.4, { life: 0.5, L: back });
        front.flash(T.x, y, s * 0.5, '#ffa23a', { life: 0.2 });
        front.sparks(T.x, y, '#ffb04a', 26, { speed: s * 3, size: 5, dir: dir > 0 ? 0 : Math.PI, spread: 3.6 });
        shock(T.x, T.y, s * 1.05);
      });
      later(t0 + 110, () => {
        blaze(back, T.x, T.y - 2, s * 1.15, s * 0.8, { life: 0.95 });
        blaze(front, T.x - dir * s * 0.24, T.y + 6, s * 0.6, s * 0.3, { life: 0.85 });
        blaze(front, T.x + dir * s * 0.28, T.y + 5, s * 0.5, s * 0.26, { life: 0.8, delay: 0.05 });
        motes(T.x, T.y, s * 0.45, s * 1.1, 14, { life: 0.9 });
      });
      return t0;
    },
    // Thiêu Thành: trận đồ mở dưới chân địch, thiên thạch rơi, ba cột lửa phụt lên
    thieu_thanh({ T, dir }) {
      const s = sizeOf(T);
      circle(T.x, T.y + 2, s * 0.86, { life: 1.75, spin: 1.3 * dir });
      [[-0.46, 0.02, 0.085], [0.42, 0.12, 0.095], [-0.16, 0.22, 0.09], [0.04, 0.36, 0.15]].forEach(([q, d, r], i) => meteor(T.x + q * s * dir, T.y + (i % 2 ? 6 : -2), s * r, dir, d, i === 3));
      later(660, () => {
        shake(12);
        front.flash(T.x, T.y - T.h * 0.4, s * 0.7, '#ff8a2a', { life: 0.24 });
        pillar(back, T.x, T.y + 1, s * 1.72, { life: 1.05 });
        pillar(back, T.x - s * 0.5, T.y - 3, s * 1.05, { life: 0.85, delay: 0.08 });
        pillar(back, T.x + s * 0.5, T.y - 3, s * 1.12, { life: 0.85, delay: 0.14 });
        blaze(front, T.x - s * 0.34, T.y + 7, s * 0.74, s * 0.36, { life: 1.25 });
        blaze(front, T.x + s * 0.34, T.y + 7, s * 0.7, s * 0.34, { life: 1.2, delay: 0.05 });
        blaze(front, T.x, T.y + 11, s * 0.7, s * 0.24, { life: 1.15, delay: 0.1 });
        shock(T.x, T.y, s * 1.5, { life: 0.6 });
        front.sparks(T.x, T.y - 8, '#ffb04a', 24, { speed: s * 3, size: 5, dir: -Math.PI / 2, spread: 2.6 });
        motes(T.x, T.y, s * 0.7, s * 1.5, 22, { life: 1.2 });
      });
      return 660;
    },
    // Hỏa Long Phá: rồng lửa trồi lên từ trận đồ, quấn quanh người ra chiêu rồi lao xuống địch
    hoa_long({ C, T, dir, edge = 90 }) {
      const s = Math.max(C.h, 110);
      const thick = s * 0.2;
      const R = Math.max(40, Math.min(s * 0.44, edge - 28));
      const top = Math.min(C.y - C.h * 1.17, T.y - T.h * 1.22);
      // một vòng xoắn từ trận đồ dưới chân lên ngang đầu, rồi vọt qua đầu và bổ xuống
      const coil = Array.from({ length: 9 }, (_, i) => { const a = 2.7 - (i / 8) * 5.9; return [C.x + dir * Math.cos(a) * R, C.y + 4 - C.h * 0.8 * (i / 8) + Math.sin(a) * R * 0.32]; });
      const P = makePath([...coil, [C.x - dir * R * 0.42, C.y - C.h * 1.04], [C.x + dir * R * 0.7, top], [C.x + (T.x - C.x) * 0.62, top + s * 0.1], [T.x - dir * T.w * 0.55, T.y - T.h * 0.72]]);
      const FLY = 0.8;
      circle(C.x, C.y + 2, s * 0.62, { life: 0.95, spin: 2.2 * dir });
      blaze(back, C.x, C.y - 1, s * 0.9, s * 0.4, { life: 0.7 });
      dragon(P, { dir, thick, body: P.total * 0.56, fly: FLY, behind: [P.knots[3] + (P.knots[4] - P.knots[3]) * 0.66, P.knots[8]] });
      for (let i = 0; i < 14; i++) later(70 + i * 48, () => { const u = i / 14; const p = P.at(P.total * (u * 0.5 + u * u * 0.5)); front.sparks(p[0], p[1], '#ffb04a', 3, { speed: 100, size: 4, g: 60 }); });
      const hit = FLY * 1000 + 10;
      later(hit, () => {
        const q = sizeOf(T); const cy = T.y - T.h * 0.45;
        shake(14);
        front.flash(T.x, cy, q * 0.95, '#ff9a3a', { life: 0.24 });
        blast(T.x, cy, q * 0.72, { life: 0.72 });
        blast(T.x - q * 0.42, cy + q * 0.22, q * 0.34, { life: 0.5, delay: 0.12 });
        blast(T.x + q * 0.4, cy - q * 0.2, q * 0.36, { life: 0.5, delay: 0.18 });
        pillar(back, T.x, T.y + 1, q * 1.75, { life: 1, delay: 0.08 });
        shock(T.x, T.y, q * 1.7, { life: 0.6 });
        shock(T.x, T.y, q * 1.2, { delay: 0.14, life: 0.5 });
        blaze(back, T.x, T.y - 3, q * 1.6, q * 0.72, { life: 1.25, delay: 0.1 });
        blaze(front, T.x - q * 0.36, T.y + 7, q * 0.76, q * 0.36, { life: 1.15, delay: 0.2 });
        blaze(front, T.x + q * 0.36, T.y + 7, q * 0.72, q * 0.34, { life: 1.1, delay: 0.26 });
        front.sparks(T.x, cy, '#ffb04a', 30, { speed: q * 3.4, size: 5.5, life: 0.7 });
        motes(T.x, T.y, q * 0.75, q * 1.5, 24, { life: 1.2, delay: 0.15 });
      });
      return hit;
    },
  };

  // Tụ lửa trước khi ra chiêu
  function aura(f, life) {
    const r = Math.max(f.h * 0.5, f.w * 1.6);
    circle(f.x, f.y + 1, r, { life, spin: 2.4 });
    back.paint({ life, add: true, draw(g, k) { back.sprite('#ff6a1a', f.x, f.y - f.h * 0.5, r * 1.1, f.h * 0.85, hold(k, 0.18, 0.55) * 0.7); } });
    blaze(back, f.x, f.y - 2, r * 1.9, f.h * 0.42, { life: life * 0.95, delay: 0.04 });
    blaze(front, f.x, f.y + 7, r * 1.3, f.h * 0.15, { life: life * 0.85, delay: 0.08 });
    motes(f.x, f.y, r * 0.8, f.h * 1.2, 12, { life: life * 0.8 });
  }
  // Lửa bùng trên người đang bị thiêu đốt, mỗi lần mất máu vì bỏng
  function burn(f) {
    const s = sizeOf(f);
    blaze(back, f.x, f.y - 2, s * 0.95, s * 0.72, { life: 0.7 });
    blaze(front, f.x, f.y + 6, s * 0.8, s * 0.3, { life: 0.65, delay: 0.04 });
    motes(f.x, f.y, s * 0.35, s, 8, { life: 0.7 });
  }
  return { scenes, aura, burn, warm };
}
