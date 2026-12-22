// Cảnh riêng của 12 tuyệt chiêu: lửa, rồng lửa, thiên thạch, sen hồi xuân, khiên nước, băng trụ, tên độc, lốc gió, dây leo, kiếm sét, ấn sét, mưa sét.
// Vẽ trên hai lớp hạt: `back` nằm sau nhân vật, `front` nằm trước, nên chiêu quấn được quanh người.
import { alpha, mix, makeCanvas } from './draw.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const c01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (k) => 1 - (1 - k) ** 3;
const outBack = (k) => { const q = k - 1; return 1 + 2.7 * q ** 3 + 1.7 * q ** 2; };
// lên đến đỉnh ở a, giữ, rồi tắt dần từ b
const hold = (k, a, b) => c01(k / a) * (k > b ? c01((1 - k) / (1 - b)) : 1);

const FIRE = [['#a3140f', 1, 1], ['#ff5413', 0.82, 0.86], ['#ffae27', 0.58, 0.66], ['#fff2b0', 0.3, 0.4]];

// ---------- Hình cơ bản ----------
function tongue(g, x, y, w, hh, sway) {
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x - w * 1.2, y - hh * 0.04, x - w * 0.8, y - hh * 0.5, x + sway, y - hh);
  g.bezierCurveTo(x + w * 0.3 + sway * 0.4, y - hh * 0.62, x + w * 1.25, y - hh * 0.14, x, y);
  g.closePath();
}
function flame(g, x, y, w, hh, sway = 0, pal = FIRE) {
  for (const [c, kw, kh] of pal) { g.fillStyle = c; tongue(g, x, y - hh * 0.02, w * kw, hh * kh, sway * kh); g.fill(); }
}
// Dải cong thon đầu: pts = [x, y, bề rộng]
function ribbon(g, pts, color, grow = 0) {
  const n = pts.length;
  if (n < 2) return;
  const L = [];
  const R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]; const b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0]; const dy = b[1] - a[1];
    const q = Math.hypot(dx, dy) || 1;
    const w = pts[i][2] / 2 + grow;
    L.push([pts[i][0] - (dy / q) * w, pts[i][1] + (dx / q) * w]);
    R.push([pts[i][0] + (dy / q) * w, pts[i][1] - (dx / q) * w]);
  }
  g.beginPath();
  L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}
function leaf(g, x, y, r, rot, fill, line) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(r * 0.5, -r * 0.62, r * 1.5, 0);
  g.quadraticCurveTo(r * 0.5, r * 0.62, 0, 0);
  g.fillStyle = fill;
  g.fill();
  if (line) { g.lineWidth = Math.max(1, r * 0.16); g.strokeStyle = line; g.stroke(); g.beginPath(); g.moveTo(r * 0.1, 0); g.lineTo(r * 1.1, 0); g.lineWidth *= 0.7; g.stroke(); }
  g.restore();
}
// Trụ băng ba mặt, chân ở (x, y)
function crystal(g, x, y, w, hh, lean) {
  const P = [[x - w * 0.62, y], [x - w + lean * 0.66, y - hh * 0.66], [x + lean, y - hh], [x + w * 0.86 + lean * 0.6, y - hh * 0.58], [x + w * 0.66, y]];
  const m = [x + w * 0.02 + lean * 0.62, y - hh * 0.6];
  const face = (pts, c) => { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fillStyle = c; g.fill(); };
  face(P, '#8fdcff');
  face([P[0], P[1], P[2], m, [x - w * 0.1, y]], '#c9f3ff');
  face([P[1], P[2], m], '#ffffff');
  face([P[3], P[4], [x + w * 0.2, y], m], '#4aa6e8');
  g.beginPath();
  P.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
  g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = '#1c4f9a';
  g.stroke();
  g.beginPath();
  g.moveTo(x - w * 0.42 + lean * 0.3, y - hh * 0.24);
  g.lineTo(x - w * 0.6 + lean * 0.6, y - hh * 0.58);
  g.lineWidth = Math.max(1.4, w * 0.16); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.95)';
  g.stroke();
}
// Cụm khói tròn kiểu hoạt hình
function puff(g, x, y, r, dark, light) {
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = dark; g.fill();
  g.beginPath(); g.arc(x - r * 0.2, y - r * 0.24, r * 0.7, 0, TAU); g.fillStyle = light; g.fill();
}
// Quả cầu nước bán kính R, tâm ở gốc toạ độ
function waterOrb(g, R, k) {
  const gr = g.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.2, 0, 0, R);
  gr.addColorStop(0, 'rgba(190,238,255,.05)'); gr.addColorStop(0.68, 'rgba(90,186,255,.2)'); gr.addColorStop(0.9, 'rgba(64,160,250,.62)'); gr.addColorStop(1, 'rgba(210,244,255,.95)');
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fillStyle = gr; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#1a5cc0'; g.stroke();
  g.beginPath(); g.arc(0, 0, R - 3, 0, TAU); g.lineWidth = 2.4; g.strokeStyle = '#e2f9ff'; g.stroke();
  // sóng chạy trong khiên
  g.save(); g.clip();
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    for (let x = -R; x <= R; x += 8) g.lineTo(x, R * (0.35 + i * 0.22) + Math.sin(x * 0.06 + k * 18 + i * 2) * 5);
    g.lineWidth = 3.5 - i; g.strokeStyle = `rgba(226,249,255,${0.8 - i * 0.2})`; g.stroke();
  }
  g.restore();
  g.lineCap = 'round'; g.strokeStyle = '#ffffff';
  g.beginPath(); g.arc(0, 0, R * 0.8, Math.PI * 1.08, Math.PI * 1.36); g.lineWidth = R * 0.1; g.stroke();
  g.beginPath(); g.arc(0, 0, R * 0.8, Math.PI * 1.43, Math.PI * 1.47); g.stroke();
  // tia lóe quét ngang
  const q = c01((k - 0.2) / 0.35);
  if (q > 0 && q < 1) { g.beginPath(); g.arc(0, 0, R - 2, 0, TAU); g.clip(); g.globalAlpha *= 0.55; g.rotate(0.5); g.fillStyle = '#ffffff'; g.fillRect(-R * 1.4 + q * R * 2.8, -R * 1.2, R * 0.24, R * 2.4); g.fillRect(-R * 1.05 + q * R * 2.8, -R * 1.2, R * 0.07, R * 2.4); }
}
function lotusPetal(g, bx, by, tx, ty, w, c1, c2) {
  const px = -(ty - by); const py = tx - bx; const L = Math.hypot(px, py) || 1;
  const mx = bx + (tx - bx) * 0.6; const my = by + (ty - by) * 0.6;
  g.beginPath(); g.moveTo(bx, by);
  g.quadraticCurveTo(mx + (px / L) * w * 1.7, my + (py / L) * w * 1.7, tx, ty);
  g.quadraticCurveTo(mx - (px / L) * w * 1.7, my - (py / L) * w * 1.7, bx, by);
  const gr = g.createLinearGradient(bx, by, tx, ty); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.fill(); g.lineWidth = 1.6; g.strokeStyle = '#b23c7c'; g.lineJoin = 'round'; g.stroke();
}
function skull(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, Math.PI * 0.86, Math.PI * 2.14);
  g.lineTo(x + r * 0.52, y + r * 0.62); g.lineTo(x + r * 0.48, y + r * 1.12);
  g.lineTo(x - r * 0.48, y + r * 1.12); g.lineTo(x - r * 0.52, y + r * 0.62);
  g.closePath();
  g.fillStyle = '#efffc8'; g.fill();
  g.lineWidth = r * 0.16; g.lineJoin = 'round'; g.strokeStyle = '#1d4a14'; g.stroke();
  g.fillStyle = '#1d4a14';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * r * 0.42, y + r * 0.1, r * 0.27, r * 0.33, s * 0.3, 0, TAU); g.fill(); }
  g.beginPath(); g.moveTo(x, y + r * 0.38); g.lineTo(x - r * 0.13, y + r * 0.62); g.lineTo(x + r * 0.13, y + r * 0.62); g.fill();
  g.lineWidth = r * 0.09;
  for (const s of [-0.2, 0.06, 0.3]) { g.beginPath(); g.moveTo(x + s * r - r * 0.04, y + r * 0.82); g.lineTo(x + s * r - r * 0.04, y + r * 1.1); g.stroke(); }
}

// ---------- Sét ----------
const VOLT = [['#34108a', 1, 3.2], ['#8a55ff', 1, 0], ['#ffe45c', 0.6, 0], ['#ffffff', 0.28, 0]];
// Đường gấp khúc từ A tới B, to dần về phía B rồi nhọn lại
function zigzag(x0, y0, x1, y1, w, rough = 0.1) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1;
  const n = Math.max(4, Math.round(L / 26));
  const nx = -(y1 - y0) / L; const ny = (x1 - x0) / L;
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const d = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * L * rough * rnd(0.25, 1);
    return [x0 + (x1 - x0) * u + nx * d, y0 + (y1 - y0) * u + ny * d, w * (i === n ? 0.12 : 0.55 + 0.45 * u)];
  });
}
function drawZig(g, pts, k = 1) {
  for (const [c, kw, grow] of VOLT) ribbon(g, pts.map(([x, y, w]) => [x, y, w * kw * k]), c, grow * k);
}
// Chữ ấn hình tia chớp trong vòng tròn
function seal(g, r, spin) {
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const [R, w, c] of [[1, 0.09, '#34108a'], [1, 0.05, '#ffe45c'], [0.8, 0.07, '#34108a'], [0.8, 0.035, '#c9a8ff']]) { g.beginPath(); g.arc(0, 0, r * R, 0, TAU); g.lineWidth = r * w; g.strokeStyle = c; g.stroke(); }
  g.save();
  g.rotate(spin);
  for (let i = 0; i < 8; i++) {
    g.rotate(TAU / 8);
    g.beginPath(); g.moveTo(0, -r * 0.97); g.lineTo(r * 0.07, -r * 0.9); g.lineTo(0, -r * 0.83); g.lineTo(-r * 0.07, -r * 0.9); g.closePath();
    g.fillStyle = '#ffe45c'; g.fill(); g.lineWidth = r * 0.02; g.strokeStyle = '#34108a'; g.stroke();
  }
  g.restore();
  const B = [[0.12, -0.62], [-0.34, 0.1], [-0.04, 0.1], [-0.16, 0.64], [0.36, -0.14], [0.05, -0.14], [0.3, -0.62]];
  g.beginPath(); B.forEach(([a, b], i) => (i ? g.lineTo(a * r, b * r) : g.moveTo(a * r, b * r))); g.closePath();
  g.lineWidth = r * 0.12; g.strokeStyle = '#34108a'; g.stroke(); g.fillStyle = '#ffe45c'; g.fill();
}

// ---------- Rồng lửa ----------
const D_LINE = '#5a0b0b';
function dragonHead(g, s, t) {
  g.save();
  g.scale(s, s);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  // bờm lửa phía sau đầu
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(-9, -8 + i * 4.2);
    g.rotate(-Math.PI / 2 + 0.75 - i * 0.3 + Math.sin(t * 16 + i) * 0.12);
    flame(g, 0, 0, 5.4, 27 - Math.abs(i - 2) * 3, Math.sin(t * 20 + i * 2) * 4);
    g.restore();
  }
  // sừng
  for (const [dy, c] of [[2.5, '#d98a1e'], [0, '#ffe08a']]) {
    const H = [[-2, -11 + dy, 5.2], [-12, -19 + dy, 4.2], [-23, -21 + dy, 2.8], [-33, -28 + dy, 0.6]];
    ribbon(g, H, D_LINE, 1.5); ribbon(g, H, c);
    const B = [[-13, -19 + dy, 3], [-17, -27 + dy, 1.8], [-16, -33 + dy, 0.5]];
    ribbon(g, B, D_LINE, 1.4); ribbon(g, B, c);
  }
  const path = (pts, c, lw = 2) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) (pts[i].length === 4 ? g.quadraticCurveTo(...pts[i]) : g.lineTo(...pts[i]));
    g.closePath();
    if (c) { g.fillStyle = c; g.fill(); }
    if (lw) { g.lineWidth = lw; g.strokeStyle = D_LINE; g.stroke(); }
  };
  // hàm dưới, lưỡi, hàm trên
  path([[-8, 4], [6, 10, 22, 17], [29, 16, 27, 11], [14, 6, 4, 0]], '#e8480f');
  path([[4, 4], [14, 5, 25, 11], [17, 12, 5, 8]], '#c4123a', 1);
  path([[-13, 3], [-15, -9, -4, -14], [4, -17, 10, -11], [16, -8, 22, -11], [30, -15, 36, -8], [39, -2, 33, 1], [20, 3, 12, 2], [4, 6, -6, 8]], '#ff6d17');
  path([[-9, -8], [-3, -13, 6, -10], [13, -6, 22, -8], [29, -11, 33, -7], [20, -4, 8, -4]], '#ffb83a', 0);
  // răng nanh
  for (const [x, y, d] of [[30, 1, 6], [23, 2, 4.5], [16, 2.4, 4], [10, 2.6, 3.4]]) path([[x - 1.8, y - 0.8], [x - 0.2, y + d], [x + 1.8, y - 0.8]], '#fffbe8', 0.8);
  path([[22, 14], [23.4, 8.5], [25, 13]], '#fffbe8', 0.8);
  // mắt
  path([[1, -5], [5, -10, 12, -6], [7, -3, 1, -5]], '#fffbd0', 1.4);
  g.beginPath(); g.ellipse(7.2, -6, 1.5, 2.4, 0.2, 0, TAU); g.fillStyle = D_LINE; g.fill();
  g.beginPath(); g.moveTo(-1, -9.5); g.quadraticCurveTo(6, -13, 14, -7.4); g.lineWidth = 2.6; g.strokeStyle = D_LINE; g.stroke();
  g.beginPath(); g.arc(32, -7, 1.4, 0, TAU); g.fillStyle = D_LINE; g.fill();
  // râu dài uốn theo gió
  for (const s of [0, 1]) {
    const W = Array.from({ length: 9 }, (_, i) => [31 - i * 7, -3 + s * 5 - i * 1.6 + Math.sin(t * 14 - i * 0.8 + s * 2) * i * 0.9, 2.8 - i * 0.28]);
    ribbon(g, W, D_LINE, 0.9); ribbon(g, W, '#ffd85a');
  }
  g.restore();
}
// Lấy mẫu đường Catmull-Rom rồi chia đều theo độ dài để rồng bay đều
function makePath(P) {
  const pts = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)]; const b = P[i]; const c = P[i + 1]; const d = P[Math.min(P.length - 1, i + 2)];
    for (let j = 0; j < 16; j++) {
      const t = j / 16; const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      pts.push([f(0), f(1)]);
    }
  }
  pts.push(P[P.length - 1]);
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  function at(s) {
    const v = Math.max(0, Math.min(total, s));
    let i = 1;
    while (i < len.length - 1 && len[i] < v) i++;
    const q = (v - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q];
  }
  return { at, total };
}

export function createSkillFx(front, back, { later, shake }) {
  const both = (o) => { front.paint({ ...o, draw: (g, k, dt) => o.draw(g, k, true, dt) }); back.paint({ ...o, draw: (g, k, dt) => o.draw(g, k, false, dt) }); };
  // cỡ mục tiêu: thú dữ thấp nhưng dài nên lấy theo bề ngang
  const sizeOf = (f) => Math.max(f.h, f.w * 2.1);

  // Dải xoắn quanh người, nửa sau vẽ ở lớp sau
  function helix({ x, y, hh, r0, r1, turns, a0 = 0, spin = 0, width, cols, life, delay = 0, grow = 0.4, fade = 0.7, squash = 0.28, squeeze = 0, extra = null, n = 44 }) {
    both({
      life, delay,
      draw(g, k, isFront) {
        const u1 = easeOut(c01(k / grow));
        const sq = 1 - squeeze * Math.max(0, Math.sin(c01((k - grow) / 0.3) * Math.PI));
        const P = [];
        const m = Math.max(2, Math.round(n * u1));
        for (let i = 0; i <= m; i++) {
          const u = (i / m) * u1;
          const a = a0 + u * turns * TAU + spin * k * life;
          const r = (r0 + (r1 - r0) * u) * sq;
          P.push([x + Math.cos(a) * r, y - u * hh + Math.sin(a) * r * squash, width * (1 - u * 0.55) * Math.min(1, (m - i + 0.4) / 4, (i + 0.3) / 5), Math.sin(a), u, a]);
        }
        g.globalAlpha = k > fade ? c01((1 - k) / (1 - fade)) : 1;
        let run = [];
        const flush = () => { if (run.length > 1) for (const [c, gr] of cols) ribbon(g, run, c, gr); run = []; };
        for (let i = 0; i < P.length; i++) {
          const mine = (P[i][3] > 0) === isFront;
          if (mine) { if (!run.length && i) run.push(P[i - 1]); run.push(P[i]); } else flush();
        }
        flush();
        if (extra) for (const p of P) if ((p[3] > 0) === isFront) extra(g, p, k, u1);
      },
    });
  }
  function fireWall(L, x, y, w, hh, n, { life = 0.8, delay = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n - 0.5;
      const ox = x + q * w + rnd(-4, 4);
      const H = hh * (1 - Math.abs(q) * 0.8) * rnd(0.72, 1.15);
      const ph = rnd(0, TAU);
      const ww = Math.max(6, (w / n) * rnd(0.75, 1.05));
      const lf = life * rnd(0.85, 1.05);
      L.paint({
        life: lf, delay: delay + rnd(0, 0.09),
        draw(g, k) {
          const e = outBack(c01(k / 0.2)) * (k > 0.6 ? 1 - ((k - 0.6) / 0.4) ** 1.5 : 1);
          flame(g, ox, y + 3, ww * (0.6 + 0.4 * e), H * e * (1 + 0.14 * Math.sin(k * lf * 34 + ph)), Math.sin(k * lf * 19 + ph) * ww * 0.55);
        },
      });
    }
    L.flash(x, y - hh * 0.35, w * 0.8, '#ff6a1a', { life: life * 0.9, delay });
  }
  // Nổ kiểu hoạt hình: chớp, cầu lửa co dần, sóng xung kích trên mặt đất
  function boom(x, y, r, { pal = ['#fff4c0', '#ffb52e', '#ff5413'], ground = null } = {}) {
    front.flash(x, y, r * 1.5, pal[1], { life: 0.3 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rnd(-0.3, 0.3);
      const d = r * rnd(0.35, 0.75);
      const s = r * rnd(0.3, 0.48);
      front.paint({
        life: rnd(0.32, 0.46), delay: rnd(0, 0.05),
        draw(g, k) {
          const e = easeOut(k);
          const px = x + Math.cos(a) * d * e; const py = y + Math.sin(a) * d * e * 0.85 - k * r * 0.25;
          const q = s * (0.5 + 0.7 * e) * (1 - c01((k - 0.35) / 0.65));
          puff(g, px, py, q * 1.12, pal[2], k < 0.3 ? pal[0] : pal[1]);
        },
      });
    }
    if (ground !== null) wave(x, ground, r * 1.7, pal[1]);
    front.sparks(x, y, pal[1], 22, { speed: r * 4.6, size: 5, life: 0.6 });
  }
  function wave(x, y, r, color, { life = 0.45, delay = 0, width = 9 } = {}) {
    both({
      life, delay,
      draw(g, k, isFront) {
        const e = easeOut(k);
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.ellipse(x, y, r * (0.2 + 0.8 * e), r * 0.28 * (0.2 + 0.8 * e), 0, isFront ? 0 : Math.PI, isFront ? Math.PI : TAU);
        g.lineWidth = width * (1 - k * 0.8); g.strokeStyle = color; g.stroke();
        g.lineWidth *= 0.35; g.strokeStyle = '#ffffff'; g.stroke();
      },
    });
  }
  function bubbles(x, y, w, hh, n, color, { life = 0.8, delay = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const ox = x + rnd(-w, w); const r = rnd(3, 8.5); const oy = y - rnd(0, hh * 0.3); const up = hh * rnd(0.5, 1);
      front.paint({
        life: life * rnd(0.6, 1.1), delay: delay + rnd(0, 0.3),
        draw(g, k) {
          const px = ox + Math.sin(k * 8 + i) * 5; const py = oy - up * k;
          const s = r * Math.min(1, k * 4) * (k > 0.88 ? 1.5 : 1);
          g.globalAlpha = k > 0.88 ? (1 - k) / 0.12 : 0.95;
          g.beginPath(); g.arc(px, py, s, 0, TAU); g.fillStyle = alpha(color, 0.45); g.fill();
          g.lineWidth = 1.8; g.strokeStyle = mix(color, '#ffffff', 0.45); g.stroke();
          g.beginPath(); g.arc(px - s * 0.3, py - s * 0.35, s * 0.26, 0, TAU); g.fillStyle = '#fff'; g.fill();
        },
      });
    }
  }

  // ---------- Tụ khí trước khi ra chiêu ----------
  function aura(f, color, life = 0.85) {
    const r = Math.max(f.h * 0.5, f.w * 1.6);
    const pale = mix(color, '#ffffff', 0.5);
    back.paint({
      life, add: true,
      draw(g, k) {
        const a = hold(k, 0.18, 0.55);
        back.sprite(color, f.x, f.y - f.h * 0.55, r * 1.15, f.h * 0.95, a * 0.75);
        back.sprite('#ffffff', f.x, f.y - f.h * 0.45, r * 0.5, f.h * 0.75, a * 0.35);
        g.globalAlpha = a;
        g.translate(f.x, f.y);
        g.scale(1, 0.3);
        const R = r * (0.55 + 0.45 * easeOut(c01(k * 3)));
        g.strokeStyle = pale;
        for (const [q, w] of [[1, 4], [0.9, 1.5], [0.6, 2.5]]) { g.beginPath(); g.arc(0, 0, R * q, 0, TAU); g.lineWidth = w; g.stroke(); }
        g.rotate(k * 2.6);
        g.lineWidth = 2.5;
        for (let s = 0; s < 2; s++) {
          g.beginPath();
          for (let i = 0; i < 4; i++) g.lineTo(Math.cos((i * Math.PI) / 2 + s * 0.785) * R * 0.9, Math.sin((i * Math.PI) / 2 + s * 0.785) * R * 0.9);
          g.closePath(); g.stroke();
        }
        for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; g.beginPath(); g.arc(Math.cos(q) * R * 0.95, Math.sin(q) * R * 0.95, i % 3 ? 2.5 : 5.5, 0, TAU); g.fillStyle = pale; g.fill(); }
      },
    });
    // vệt sáng hút lên quanh người
    for (let i = 0; i < 16; i++) {
      const a = rnd(0, TAU); const ox = f.x + Math.cos(a) * r * 0.85; const L = Math.sin(a) > 0 ? front : back;
      const oy = f.y + Math.sin(a) * r * 0.25; const len = f.h * rnd(0.14, 0.32); const up = f.h * rnd(0.6, 1.2);
      L.paint({
        life: rnd(0.35, 0.6), delay: rnd(0, 0.3), add: true,
        draw(g, k) { L.sprite(color, ox, oy - up * easeOut(k), 3.4, len * (1 - k * 0.5), 1 - k); },
      });
    }
  }

  // ---------- Hệ Hỏa ----------
  // Nhát chém lửa hình lưỡi liềm
  function fireArc(x, y, r, dir, { delay = 0, tilt = 0, flip = 1 } = {}) {
    const tongues = Array.from({ length: 13 }, (_, i) => ({ u: (i + 0.5) / 13, s: rnd(0.7, 1.25), p: rnd(0, TAU) }));
    front.paint({
      life: 0.46, delay,
      draw(g, k) {
        const sweep = easeOut(c01(k / 0.4));
        const out = c01((k - 0.45) / 0.55);
        g.globalAlpha = 1 - out ** 2;
        g.translate(x, y);
        g.scale(dir, flip);
        g.rotate(tilt);
        const a0 = -1.9; const a1 = a0 + 3.3 * sweep;
        const R = r * (1 + 0.14 * k);
        const tail = a0 + 3.3 * 0.75 * out;
        const at = (u) => tail + (a1 - tail) * u;
        for (const o of tongues) {
          const a = at(o.u);
          g.save();
          g.translate(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98);
          g.rotate(a + Math.PI / 2 - 0.75);
          flame(g, 0, 4, r * 0.1 * o.s, r * 0.42 * o.s * Math.sin(o.u * Math.PI) * (1 - out * 0.6), Math.sin(k * 22 + o.p) * 5);
          g.restore();
        }
        for (const [c, w] of [['#a3140f', 0.36], ['#ff5413', 0.29], ['#ffc23a', 0.2], ['#fffbe0', 0.1]]) {
          g.beginPath();
          const N = 22;
          for (let i = 0; i <= N; i++) { const a = at(i / N); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
          for (let i = N; i >= 0; i--) { const u = i / N; const a = at(u); const q = R - r * w * Math.sin(u * Math.PI * 0.94 + 0.12) * (1 - out * 0.5); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
          g.closePath();
          g.fillStyle = c; g.fill();
        }
      },
    });
  }
  function meteor(x, y, r, dir, delay) {
    const fx = x - dir * r * 9; const fy = y - r * 15;
    const ang = Math.atan2(y - fy, x - fx);
    const rock = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * TAU) * rnd(0.82, 1.08), Math.sin((i / 8) * TAU) * rnd(0.82, 1.08)]);
    front.paint({
      life: 0.3, delay,
      draw(g, k) {
        const q = k ** 1.5;
        const px = fx + (x - fx) * q; const py = fy + (y - fy) * q;
        front.sprite('#ff6a1a', px, py, r * 3, r * 3, 0.8);
        g.translate(px, py);
        g.save();
        g.rotate(ang - Math.PI / 2);
        for (const [ox, s] of [[-0.45, 0.72], [0.45, 0.78], [0, 1]]) flame(g, ox * r, r * 1.05, r * 1.15 * s, r * 6.4 * s, Math.sin(k * 30 + ox * 9) * r * 0.5);
        g.restore();
        g.rotate(k * 7);
        g.beginPath(); rock.forEach(([a, b], i) => (i ? g.lineTo(a * r, b * r) : g.moveTo(a * r, b * r))); g.closePath();
        g.fillStyle = '#6b2a24'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2c0c10'; g.stroke();
        g.beginPath(); g.moveTo(-r * 0.6, -r * 0.1); g.lineTo(-r * 0.1, r * 0.2); g.lineTo(r * 0.1, -r * 0.4); g.lineTo(r * 0.6, 0); g.lineWidth = r * 0.17; g.strokeStyle = '#ffc23a'; g.stroke();
      },
      done() {
        front.flash(x, y - r, r * 3.6, '#ff8a2a', { life: 0.26 });
        wave(x, y, r * 3.6, '#ffb52e', { width: 6, life: 0.34 });
        front.sparks(x, y - 4, '#ffb04a', 9, { speed: 230, size: 4, dir: -Math.PI / 2, spread: 2.4 });
        fireWall(front, x, y, r * 2.6, r * 3.6, 3, { life: 0.42 });
      },
    });
  }

  // ---------- Hệ Lôi ----------
  // Một tia sét: lóe, đổi hình vài lần cho rung, rồi mảnh dần. L: lớp vẽ (trước/sau nhân vật)
  function bolt(L, x0, y0, x1, y1, w, { life = 0.34, delay = 0, rough = 0.09, forks = 2, done = null } = {}) {
    const shape = () => {
      const main = zigzag(x0, y0, x1, y1, w, rough);
      const F = [];
      for (let i = 0; i < forks; i++) {
        const p = main[Math.floor(main.length * rnd(0.25, 0.75))];
        const a = Math.atan2(y1 - y0, x1 - x0) + rnd(0.45, 0.95) * (i % 2 ? 1 : -1);
        const q = Math.hypot(x1 - x0, y1 - y0) * rnd(0.16, 0.3);
        F.push(zigzag(p[0], p[1], p[0] + Math.cos(a) * q, p[1] + Math.sin(a) * q, w * 0.42, 0.14));
      }
      return [main, ...F];
    };
    const looks = [shape(), shape(), shape()];
    L.paint({
      life, delay, done,
      draw(g, k) {
        const S = looks[Math.floor(k * life * 22) % 3];
        const thin = k < 0.14 ? 0.5 + k * 5 : k < 0.45 ? 1.2 - (k - 0.14) * 0.6 : c01((1 - k) / 0.55);
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < S[0].length; i += 2) L.sprite('#7a4aff', S[0][i][0], S[0][i][1], w * 3.4, w * 3.4, 0.34 * thin);
        g.restore();
        for (let i = S.length - 1; i >= 0; i--) drawZig(g, S[i], thin);
      },
    });
  }
  // Tia điện ngắn lách tách quanh người
  function crackle(f, r, n, { life = 0.9, delay = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU); const b = a + rnd(0.7, 1.5) * (i % 2 ? 1 : -1); const cy = f.y - f.h * 0.46;
      const R = r * rnd(0.75, 1.05);
      bolt(i % 3 ? front : back, f.x + Math.cos(a) * R, cy + Math.sin(a) * R * 0.95, f.x + Math.cos(b) * R, cy + Math.sin(b) * R * 0.95, r * 0.07, { life: rnd(0.1, 0.2), delay: delay + rnd(0, life), rough: 0.2, forks: 0 });
    }
  }
  function stormCloud(x, y, w, life) {
    const P = Array.from({ length: 15 }, (_, i) => ({ q: i / 14 - 0.5, r: w * rnd(0.13, 0.2), dy: rnd(-0.06, 0.05) * w, p: rnd(0, TAU) }));
    front.paint({
      life,
      draw(g, k) {
        const e = easeOut(c01(k / 0.22)) * (k > 0.82 ? c01((1 - k) / 0.18) : 1);
        g.globalAlpha = e;
        const at = (o) => [x + o.q * w * (0.5 + 0.5 * e) + Math.sin(k * 9 + o.p) * 3, y + o.dy - (1 - Math.abs(o.q) * 2) * w * 0.07, o.r * (0.55 + 0.45 * e)];
        for (const o of P) { const [a, b, r] = at(o); g.beginPath(); g.arc(a, b, r + 2.5, 0, TAU); g.fillStyle = '#1c0f3a'; g.fill(); }
        for (const o of P) { const [a, b, r] = at(o); puff(g, a, b, r, '#38246e', '#6a4cb4'); }
        if (Math.sin(k * life * 60) > 0.55) { g.globalAlpha = e * 0.55; front.sprite('#d9c4ff', x + Math.sin(k * 40) * w * 0.25, y, w * 0.36, w * 0.2, 0.9); }
      },
    });
  }
  // Vết nứt sáng trên mặt đất
  function cracks(x, y, r, life = 0.8) {
    const A = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + rnd(-0.2, 0.2); const q = r * rnd(0.6, 1.1); return zigzag(x, y, x + Math.cos(a) * q, y + Math.sin(a) * q * 0.3, r * 0.05, 0.1).map(([u, v, w], j, all) => [u, v, w * (1 - j / all.length) * 2]); });
    back.paint({ life, draw(g, k) { g.globalAlpha = k > 0.5 ? (1 - k) / 0.5 : 1; for (const a of A) { const m = a.slice(0, Math.max(2, Math.ceil(a.length * c01(k / 0.12)))); ribbon(g, m, '#34108a', 2.4); ribbon(g, m, '#ffe45c'); } } });
  }

  const scenes = {
    liet_hoa({ T, dir, melee }) {
      const s = sizeOf(T); const y = T.y - T.h * 0.5;
      const t0 = melee(); // ms tới lúc chạm
      later(t0 - 70, () => {
        fireArc(T.x - dir * s * 0.12, y, s * 0.62, dir, { tilt: 0.15 });
        fireArc(T.x - dir * s * 0.1, y + s * 0.04, s * 0.55, dir, { delay: 0.15, tilt: 0.3, flip: -1 });
      });
      later(t0 + 20, () => { front.flash(T.x, y, s * 0.9, '#ff7a1a', { life: 0.35 }); front.sparks(T.x, y, '#ffb04a', 26, { speed: s * 3, size: 5 }); shake(8); });
      later(t0 + 130, () => { fireWall(back, T.x, T.y - 2, s * 0.95, s * 0.75, 7, { life: 0.7 }); fireWall(front, T.x, T.y + 3, s * 0.8, s * 0.3, 6, { life: 0.6 }); wave(T.x, T.y, s * 0.85, '#ffb52e'); });
      return t0;
    },
    loi_kich({ C, T, dir, melee }) {
      const s = sizeOf(T); const y = T.y - T.h * 0.5;
      const t0 = melee();
      crackle(C, C.h * 0.5, 6, { life: 0.12 });
      // vệt điện chạy theo bước lao
      for (let i = 0; i < 3; i++) bolt(back, C.x, C.y - C.h * (0.18 + i * 0.22), T.x - dir * s * 0.3, T.y - T.h * (0.2 + i * 0.2), s * 0.05, { delay: 0.1 + i * 0.04, life: 0.24, rough: 0.05, forks: 1 });
      later(t0 - 50, () => {
        const q = s * 0.82;
        bolt(front, T.x - dir * q, y - q * 0.75, T.x + dir * q, y + q * 0.6, s * 0.16, { life: 0.42, rough: 0.07, forks: 4 });
        bolt(front, T.x + dir * q * 0.9, y - q * 0.8, T.x - dir * q * 0.8, y + q * 0.62, s * 0.13, { life: 0.4, delay: 0.1, rough: 0.07, forks: 3 });
        front.slash(T.x, y, s * 0.62, dir, '#a07aff', { strong: true });
      });
      later(t0 + 20, () => {
        shake(9);
        front.flash(T.x, y, s, '#9a6aff', { life: 0.34 });
        front.sparks(T.x, y, '#ffe45c', 24, { speed: s * 3.2, size: 5 });
        wave(T.x, T.y, s * 0.95, '#b890ff');
        cracks(T.x, T.y, s * 0.7, 0.6);
        crackle(T, s * 0.52, 12, { life: 0.45 });
      });
      return t0;
    },
    loi_an({ T }) {
      const s = sizeOf(T); const top = Math.max(26, T.y - T.h - s * 0.62); const R = s * 0.42;
      // ấn hiện trên đầu và dưới chân
      front.paint({ life: 0.95, draw(g, k) { const e = outBack(c01(k / 0.2)); g.globalAlpha = hold(k, 0.1, 0.75); front.sprite('#8a5aff', T.x, top, R * 2, R, 0.8); g.translate(T.x, top); g.scale(e, e * 0.52); seal(g, R, k * 5); } });
      back.paint({ life: 1.5, draw(g, k) { const e = outBack(c01(k / 0.14)); g.globalAlpha = hold(k, 0.08, 0.7); g.translate(T.x, T.y + 2); g.scale(e, e * 0.3); seal(g, s * 0.72, -k * 5); } });
      [[-0.2, 0.26, 0.09], [0.2, 0.32, 0.09], [0, 0.4, 0.2]].forEach(([q, d, w], i) => bolt(front, T.x + q * s * 0.8, top + R * 0.2, T.x + q * s, T.y - (i === 2 ? 0 : T.h * 0.1), s * w, { delay: d, life: i === 2 ? 0.5 : 0.26, forks: i === 2 ? 4 : 1 }));
      later(430, () => {
        shake(9);
        front.flash(T.x, T.y - T.h * 0.45, s * 1.1, '#a07aff', { life: 0.32 });
        front.sparks(T.x, T.y - T.h * 0.2, '#ffe45c', 22, { speed: s * 2.6, size: 5, dir: -Math.PI / 2, spread: 3 });
        wave(T.x, T.y, s * 1.15, '#c9a8ff', { width: 11 });
        cracks(T.x, T.y, s * 0.85, 1);
        crackle(T, s * 0.55, 26, { life: 1.05 });
      });
      return 440;
    },
    van_loi({ C, T, dir, edge }) {
      const s = Math.max(sizeOf(T), 96);
      const cy = Math.max(34, T.y - T.h - s * 0.62); const W = s * 1.4;
      crackle(C, Math.min(edge, C.h * 0.55), 12, { life: 0.45 });
      bolt(front, C.x + dir * C.w * 1.6, C.y - C.h * 1.05, T.x - dir * s * 0.3, cy, s * 0.07, { life: 0.3, delay: 0.04, rough: 0.07 });
      stormCloud(T.x, cy, W, 1.5);
      [-0.62, 0.5, -0.25, 0.72, 0.14, -0.48, 0.34].forEach((q, i) => {
        const x = T.x + q * s; const d = 0.2 + i * 0.065; const L = i % 2 ? front : back;
        bolt(L, x * 0.7 + T.x * 0.3, cy + s * 0.1, x, T.y + (i % 2 ? 5 : -4), s * 0.09, { delay: d, life: 0.24, forks: 1, done: () => cracks(x, T.y + (i % 2 ? 5 : -4), s * 0.22, 0.4) });
        later(d * 1000 + 40, () => { front.sparks(x, T.y, '#ffe45c', 6, { speed: 190, size: 4, dir: -Math.PI / 2, spread: 2.2 }); if (i % 3 === 0) shake(4); });
      });
      later(690, () => {
        bolt(front, T.x + dir * s * 0.1, cy, T.x, T.y + 2, s * 0.42, { life: 0.62, rough: 0.05, forks: 6 });
        back.paint({ life: 0.6, add: true, draw(g, k) { back.sprite('#8a5aff', T.x, (cy + T.y) / 2, s * 0.9, (T.y - cy) * 0.75, (1 - k) * 0.9); } });
      });
      later(720, () => {
        shake(13);
        front.flash(T.x, T.y - T.h * 0.4, s * 1.7, '#c9a8ff', { life: 0.3 });
        boom(T.x, T.y - T.h * 0.25, s * 0.5, { pal: ['#fffbe0', '#ffe45c', '#7a3cf0'], ground: T.y });
        wave(T.x, T.y, s * 1.6, '#b890ff', { delay: 0.07, life: 0.5, width: 12 });
        cracks(T.x, T.y, s * 1.25, 1.1);
        crackle(T, s * 0.62, 20, { life: 0.8 });
        front.shards(T.x, T.y - 6, '#4a3a6a', 12, { speed: 300, size: 7 });
      });
      return 730;
    },
    thieu_thanh({ T, dir }) {
      const s = sizeOf(T);
      [[-0.42, 0.06], [0.4, 0.13], [-0.12, 0.2], [0.22, 0.27], [0, 0.35]].forEach(([q, d], i) => meteor(T.x + q * s * 0.95, T.y + (i % 2 ? 4 : -2), s * (i === 4 ? 0.13 : 0.085), dir, d));
      later(380, () => shake(4));
      later(650, () => {
        shake(9);
        boom(T.x, T.y - T.h * 0.35, s * 0.42, { ground: T.y });
        fireWall(back, T.x, T.y - 3, s * 1.3, s * 1.05, 9, { life: 1 });
        fireWall(front, T.x, T.y + 4, s * 1.15, s * 0.36, 9, { life: 0.95, delay: 0.05 });
      });
      return 650;
    },
    hoa_long({ C, T, dir }) {
      const s = Math.max(C.h, 110);
      const mx = (C.x + T.x) / 2;
      const top = Math.min(C.y - C.h * 1.12, T.y - T.h * 1.2);
      const end = [T.x + dir * T.w * 0.2, T.y - T.h * 0.42];
      const P = makePath([[C.x - dir * C.w * 1.4, C.y + 4], [C.x - dir * C.w * 2.1, C.y - C.h * 0.55], [C.x + dir * C.w * 0.2, top + 8], [mx, top + s * 0.28], [T.x - dir * T.w * 0.5, top], end]);
      const body = P.total * 0.66;
      const FLY = 0.62;
      const N = 34;
      front.paint({
        life: FLY * 1.42,
        draw(g, k) {
          const t = k * FLY * 1.42;
          const lead = c01(t / FLY);
          const head = P.total * (lead * lead * 0.45 + lead * 0.55) + (t > FLY ? ((t - FLY) / (FLY * 0.42)) * body : 0);
          const w0 = s * 0.17;
          const pts = [];
          for (let i = 0; i <= N; i++) {
            const at = head - (i / N) * body;
            if (at < 0) break;
            if (at > P.total) continue; // phần đã lao vào địch
            const [x, y] = P.at(at); const [x2, y2] = P.at(at + 3);
            const q = Math.hypot(x2 - x, y2 - y) || 1;
            const wob = Math.sin(i * 0.62 - t * 17) * s * 0.05 * Math.min(1, i / 8);
            const nx = ((y2 - y) / q) * dir; const ny = (-(x2 - x) / q) * dir; // hướng sống lưng
            const u = i / N;
            pts.push([x + nx * wob, y + ny * wob, w0 * (0.72 + 0.4 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5)) * (1 - u ** 2.2 * 0.9), nx, ny, u, i]);
          }
          if (pts.length < 2) return;
          g.save();
          g.globalCompositeOperation = 'lighter';
          for (let i = 0; i < pts.length; i += 2) front.sprite('#ff5a14', pts[i][0], pts[i][1], pts[i][2] * 1.9, pts[i][2] * 1.9, 0.42);
          g.restore();
          // vây lửa trên lưng
          for (const p of pts) {
            if (p[6] % 2 || p[6] < 2) continue;
            g.save();
            g.translate(p[0] + p[3] * p[2] * 0.36, p[1] + p[4] * p[2] * 0.36);
            g.rotate(Math.atan2(p[4], p[3]) + Math.PI / 2 - dir * 0.55);
            flame(g, 0, 2, p[2] * 0.3, p[2] * 0.95, Math.sin(t * 24 + p[6]) * 3);
            g.restore();
          }
          ribbon(g, pts, D_LINE, 2.6);
          ribbon(g, pts, '#ff5a12');
          ribbon(g, pts.map((p) => [p[0] - p[3] * p[2] * 0.26, p[1] - p[4] * p[2] * 0.26, p[2] * 0.4]), '#ffe28a');
          ribbon(g, pts.map((p) => [p[0] + p[3] * p[2] * 0.24, p[1] + p[4] * p[2] * 0.24, p[2] * 0.2]), '#ff9a34');
          // vảy
          g.strokeStyle = 'rgba(120,16,10,.75)'; g.lineWidth = 1.6; g.lineCap = 'round';
          for (const p of pts) {
            const r = p[2] * 0.34; const a = Math.atan2(p[4], p[3]);
            g.beginPath(); g.arc(p[0] + p[3] * p[2] * 0.06, p[1] + p[4] * p[2] * 0.06, r, a + 0.9 * dir, a + 2.2 * dir, dir < 0); g.stroke();
          }
          if (head <= P.total) {
            const [x, y] = [pts[0][0], pts[0][1]];
            const [bx, by] = P.at(head - 14); const [fx2, fy2] = P.at(Math.min(P.total, head + 4));
            g.translate(x, y);
            g.rotate(Math.atan2(fy2 - by, fx2 - bx));
            g.scale(1, dir);
            dragonHead(g, s / 92, t);
          }
        },
      });
      for (let i = 0; i < 12; i++) later(60 + i * 45, () => { const p = P.at(P.total * (i / 12)); front.sparks(p[0], p[1], '#ffb04a', 3, { speed: 90, size: 4, g: 60 }); });
      later(60, () => wave(C.x - dir * C.w * 1.4, C.y, s * 0.5, '#ff7a1a'));
      const hit = FLY * 1000 + 20;
      later(hit, () => {
        const q = sizeOf(T);
        shake(12);
        boom(T.x, T.y - T.h * 0.45, q * 0.62, { ground: T.y });
        wave(T.x, T.y, q * 1.5, '#ffd24a', { delay: 0.08, life: 0.5, width: 12 });
        fireWall(back, T.x, T.y - 3, q * 1.1, q * 1.35, 8, { life: 0.95 });
        fireWall(front, T.x, T.y + 4, q * 1.1, q * 0.42, 8, { life: 0.85, delay: 0.05 });
      });
      return hit;
    },

    // ---------- Hệ Thủy ----------
    hoi_xuan({ C, edge }) {
      const R = Math.min(edge, Math.max(C.h * 0.46, C.w * 1.7));
      // đài sen nở dưới chân
      both({
        life: 1.25,
        draw(g, k, isFront) {
          const e = outBack(c01(k / 0.28)); const a = k > 0.75 ? (1 - k) / 0.25 : 1;
          g.globalAlpha = a;
          const ring = (n, r, lift, off, c1, c2) => {
            for (let i = 0; i < n; i++) {
              const q = off + (i / n) * TAU + 0.2;
              const s = Math.sin(q);
              if ((s > 0) !== isFront) continue;
              const tx = C.x + Math.cos(q) * r * e; const ty = C.y + s * r * 0.3 * e - lift * e;
              const bx = C.x + Math.cos(q) * r * 0.2; const by = C.y + s * r * 0.07;
              const w = r * 0.25 * e * (0.55 + 0.45 * Math.abs(s));
              lotusPetal(g, bx, by, tx, ty, w, c1, c2);
            }
          };
          ring(12, R * 1.12, R * 0.06, 0, '#fff0f8', '#ff8cc0');
          ring(9, R * 0.8, R * 0.24, 0.3, '#fffdf4', '#ffb4d8');
        },
      });
      back.paint({ life: 1.2, add: true, draw(g, k) { const a = hold(k, 0.25, 0.6); back.sprite('#8dffb0', C.x, C.y - C.h * 0.6, R * 1.3, C.h * 1.05, a * 0.8); back.sprite('#fff6c0', C.x, C.y - C.h * 0.5, R * 0.6, C.h * 0.95, a * 0.5); } });
      // cánh hoa đào xoáy lên
      for (let i = 0; i < 26; i++) {
        const a0 = rnd(0, TAU); const r = R * rnd(0.7, 1.15); const up = C.h * rnd(0.7, 1.35); const sz = rnd(5, 9); const c = Math.random() < 0.5 ? '#ffb4d8' : '#ff86bc'; const v = rnd(4.5, 6.5);
        both({ life: rnd(0.75, 1.1), delay: 0.1 + rnd(0, 0.35), draw(g, k, isFront) { const a = a0 + k * v; if ((Math.sin(a) > 0) !== isFront) return; g.globalAlpha = hold(k, 0.12, 0.7); leaf(g, C.x + Math.cos(a) * r * (1 - k * 0.35), C.y - up * k + Math.sin(a) * r * 0.25, sz * 0.8, a * 1.7, c, '#c04a88'); } });
      }
      // dấu cộng hồi máu
      for (let i = 0; i < 9; i++) {
        const ox = C.x + rnd(-R, R) * 0.9; const s = rnd(5, 9); const up = C.h * rnd(0.5, 0.9); const oy = C.y - C.h * rnd(0.05, 0.4);
        front.paint({ life: rnd(0.6, 0.85), delay: 0.25 + rnd(0, 0.4), draw(g, k) { g.globalAlpha = hold(k, 0.2, 0.6); g.translate(ox, oy - up * easeOut(k)); g.beginPath(); const w = s * 0.36; g.rect(-w, -s, w * 2, s * 2); g.rect(-s, -w, s * 2, w * 2); g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#146a34'; g.stroke(); g.fillStyle = '#9dff8a'; g.fill(); } });
      }
      wave(C.x, C.y, R * 1.6, '#8dffb0', { delay: 0.1 });
      return 430;
    },
    // Chiêu của quân hệ Thủy: mũi tên nước xoáy bay thẳng tới rồi vỡ tung
    thuy_tien({ C, T, dir }) {
      const s = sizeOf(T);
      const x0 = C.x + dir * C.w * 1.4; const y0 = C.y - C.h * 0.62;
      const x1 = T.x; const y1 = T.y - T.h * 0.52;
      const a = Math.atan2(y1 - y0, x1 - x0); const L = Math.max(44, s * 0.62);
      // nước tụ lại thành mũi tên trước tay
      for (let i = 0; i < 10; i++) {
        const q = rnd(0, TAU); const r = rnd(18, 34);
        front.paint({ life: 0.22, delay: i * 0.012, draw(g, k) { g.globalAlpha = k; g.beginPath(); g.arc(x0 + Math.cos(q) * r * (1 - k), y0 + Math.sin(q) * r * (1 - k), 3.4 * (0.5 + k), 0, TAU); g.fillStyle = '#8fdcff'; g.fill(); } });
      }
      front.paint({
        life: 0.24, delay: 0.2,
        draw(g, k) {
          const e = k * k * 0.4 + k * 0.6;
          const x = x0 + (x1 - x0) * e; const y = y0 + (y1 - y0) * e;
          front.sprite('#3aa0ff', x, y, L * 1.1, L * 0.55, 0.85);
          g.translate(x, y); g.rotate(a);
          const body = (w, c) => { g.beginPath(); g.moveTo(L * 0.55, 0); g.quadraticCurveTo(L * 0.1, -w, -L * 0.85, -w * 0.25); g.quadraticCurveTo(-L * 0.5, 0, -L * 0.85, w * 0.25); g.quadraticCurveTo(L * 0.1, w, L * 0.55, 0); g.closePath(); g.fillStyle = c; g.fill(); };
          body(L * 0.27, '#0f4fae'); body(L * 0.19, '#38a6f5'); body(L * 0.09, '#e4f8ff');
          g.lineWidth = 2.4; g.strokeStyle = '#c8f1ff';
          for (const f of [0, Math.PI]) { g.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14; const px = L * 0.4 - u * L * 1.2; const py = Math.sin(u * 9 + k * 16 + f) * L * 0.2 * (0.35 + u * 0.65); if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
        },
      });
      later(430, () => {
        shake(7);
        wave(T.x, T.y, s, '#8fdcff', { width: 10 });
        front.flash(T.x, y1, s * 0.85, '#4ab8ff', { life: 0.3 });
        front.sparks(T.x, y1, '#bfeeff', 24, { speed: s * 2.8, size: 5, g: 260 });
        bubbles(T.x, T.y, s * 0.5, T.h * 0.9, 10, '#9fe4ff');
      });
      return 440;
    },
    thuy_thuan({ C, edge }) {
      const R = Math.min(edge, Math.max(C.h * 0.6, C.w * 1.7)); const cy = C.y - C.h * 0.5;
      const water = [['#0f4fae', 2], ['#38a6f5', 0], ['#c8f1ff', -2.6]];
      for (let i = 0; i < 3; i++) helix({ x: C.x, y: C.y + 4, hh: C.h * 1.08, r0: R * 1.05, r1: R * 0.5, turns: 1.35, a0: (i / 3) * TAU, spin: 7, width: R * 0.2, cols: water, life: 0.85, grow: 0.42, fade: 0.62 });
      front.sparks(C.x, C.y - 6, '#7ad0ff', 18, { speed: 260, size: 5, dir: -Math.PI / 2, spread: 2.2 });
      wave(C.x, C.y, R * 1.5, '#8fdcff', { width: 10 });
      back.paint({ life: 1.1, delay: 0.3, draw(g, k) { g.globalAlpha = hold(k, 0.15, 0.7) * 0.55; g.beginPath(); g.arc(C.x, cy, R * outBack(c01(k / 0.2)), 0, TAU); g.fillStyle = '#1c62c8'; g.fill(); } });
      front.paint({
        life: 1.1, delay: 0.3,
        draw(g, k) {
          const e = outBack(c01(k / 0.2)); const wob = Math.sin(k * 26) * 0.035 * (1 - k);
          g.globalAlpha = hold(k, 0.1, 0.7);
          g.translate(C.x, cy);
          g.scale(e * (1 + wob), e * (1 - wob));
          waterOrb(g, R, k);
        },
      });
      later(1330, () => front.sparks(C.x, cy, '#8fdcff', 16, { speed: 200, size: 4 }));
      return 480;
    },
    bang_phong({ C, T, dir }) {
      const s = sizeOf(T);
      // mũi băng bay tới
      for (let i = 0; i < 6; i++) {
        const y0 = C.y - C.h * (0.35 + i * 0.12); const x0 = C.x + dir * C.w * 1.2; const x1 = T.x + rnd(-0.2, 0.2) * s; const y1 = T.y - T.h * rnd(0.2, 0.8);
        const a = Math.atan2(y1 - y0, x1 - x0); const L = s * rnd(0.2, 0.28);
        front.paint({
          life: 0.22, delay: i * 0.04,
          draw(g, k) {
            const x = x0 + (x1 - x0) * k; const y = y0 + (y1 - y0) * k;
            front.sprite('#6ad0ff', x, y, L * 0.9, L * 0.5, 0.8);
            g.translate(x, y); g.rotate(a + Math.PI / 2);
            crystal(g, 0, L * 0.5, L * 0.17, L, 0);
          },
          done() { front.shards(x1, y1, '#bff0ff', 4, { speed: 200, size: 5 }); },
        });
      }
      for (let i = 0; i < 18; i++) {
        const y = T.y - rnd(0, s * 1.1); const d = rnd(0, 0.3); const len = s * rnd(0.3, 0.6);
        front.paint({ life: 0.28, delay: d, add: true, draw(g, k) { front.sprite('#bfeeff', C.x + (T.x - C.x) * (k * 1.5), y, len, 2.6, 1 - k); } });
      }
      // trụ băng mọc lên quanh địch, rồi vỡ
      const HOLD = 1.15;
      const grow = (L, x, y, w, hh, lean, d) => L.paint({
        life: HOLD - d, delay: 0.3 + d,
        draw(g, k) { const e = outBack(c01((k * (HOLD - d)) / 0.15)); const shiver = k > 0.82 ? Math.sin(k * 260) * 2 : 0; crystal(g, x + shiver, y, w * Math.min(1, 0.4 + 0.6 * e), hh * e, lean * e); },
        done() { front.shards(x, y - hh * 0.5, '#bff0ff', 6, { speed: 260, size: w * 0.5 }); },
      });
      const W = s * 0.15;
      [[-0.36, 0.78, -0.14], [0.36, 0.84, 0.14], [-0.14, 1.12, -0.04], [0.16, 1.2, 0.06]].forEach(([q, hh, l], i) => grow(back, T.x + q * s, T.y - 3, W * 1.15, s * hh, l * s, i * 0.03));
      [[-0.5, 0.42, -0.16], [0.52, 0.46, 0.16], [-0.27, 0.34, -0.05], [0.29, 0.38, 0.06], [0.02, 0.25, 0]].forEach(([q, hh, l], i) => grow(front, T.x + q * s, T.y + 6 + (i > 1 ? 4 : 0), W * 0.85, s * hh, l * s, 0.05 + i * 0.03));
      later(330, () => {
        shake(8);
        wave(T.x, T.y, s * 1.1, '#bfefff', { width: 12, life: 0.55 });
        front.flash(T.x, T.y - T.h * 0.45, s * 0.9, '#8adfff', { life: 0.32 });
        for (let i = 0; i < 9; i++) { const ox = T.x + rnd(-0.7, 0.7) * s; const r = s * rnd(0.1, 0.19); const v = rnd(-14, 14); front.paint({ life: rnd(0.7, 1.1), draw(g, k) { g.globalAlpha = 0.5 * (1 - k); g.beginPath(); g.arc(ox + v * k, T.y - k * 8, r * (0.6 + k), 0, TAU); g.fillStyle = '#e4f8ff'; g.fill(); } }); }
      });
      later(300 + HOLD * 1000, () => { front.flash(T.x, T.y - T.h * 0.4, s * 0.6, '#bfefff', { life: 0.25 }); front.sparks(T.x, T.y - T.h * 0.4, '#e4f8ff', 14, { speed: 240, size: 4 }); });
      return 400;
    },
  };
  // Vẽ thử đúng cỡ thật (bên gọi để hai lớp vẽ gần như trong suốt): card đồ họa biên dịch sẵn nên chiêu đầu tiên không khựng
  function warm(x, y, r) {
    const f = { x, y, h: r * 1.6, w: r * 0.4 };
    aura(f, '#ff7a2a', 0.3);
    fireArc(x, y - r * 0.6, r, 1);
    fireWall(back, x, y, r, r, 3, { life: 0.3 });
    boom(x, y - r * 0.5, r * 0.6, { ground: y });
    bubbles(x, y, r, r, 4, '#8ed62e', { life: 0.3 });
    helix({ x, y, hh: r, r0: r, r1: r, turns: 1.5, width: r * 0.16, cols: [['#0f4fae', 2], ['#c8f1ff', 0]], life: 0.3 });
    front.shards(x, y, '#bff0ff', 3);
    front.slash(x, y, r * 0.6, 1, '#ff7a2a', { strong: true });
    bolt(front, x, y - r * 2, x, y, r * 0.2, { life: 0.3 });
    stormCloud(x, y - r, r * 1.6, 0.3);
    for (const L of [back, front]) L.paint({
      life: 0.3,
      draw(g) {
        g.translate(x, y - r * 0.5);
        crystal(g, 0, r * 0.5, r * 0.25, r, 4);
        skull(g, 0, 0, r * 0.25);
        leaf(g, 0, 0, 9, 1, '#9be04a', '#1c5a2a');
        puff(g, 0, 0, r * 0.2, '#2f7a1e', '#86cf34');
        seal(g, r * 0.5, 0);
        ribbon(g, Array.from({ length: 30 }, (_, i) => [i * r * 0.06 - r, Math.sin(i * 0.5) * r * 0.2, r * 0.2]), '#ff5a12');
        // cùng một hình nhưng đang mờ dần là một kiểu vẽ khác với card đồ họa, nên vẽ cả hai
        for (const a of [1, 0.6]) {
          g.save();
          g.globalAlpha = a;
          for (let i = 0; i < 6; i++) lotusPetal(g, 0, 0, Math.cos(i) * r, Math.sin(i) * r * 0.3, r * 0.2, '#fff0f8', '#ff8cc0');
          g.scale(1.02, 0.98);
          waterOrb(g, r, 0.35);
          g.restore();
        }
        dragonHead(g, r / 60, 0);
      },
    });
  }
  return { aura, scenes, warm };
}

// Ảnh bóng một màu của nhân vật, dùng cho phân thân
export function tintedCopy(cv, color) {
  const c = makeCanvas(cv.width, cv.height);
  const g = c.getContext('2d');
  g.drawImage(cv, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.6;
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
