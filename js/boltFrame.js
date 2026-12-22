// Viền sét quanh ô đồ đã cường hoá (vẽ bằng canvas).
// Khung sáng nhịp nhàng theo màu cấp; tia điện mảnh, gấp khúc ngẫu nhiên, ôm sát viền, lóe rồi tắt;
// tia lửa nhỏ bắn ra; cấp cao có vệt sáng chạy quanh khung. Một vòng lặp chung vẽ mọi ô đang hiện.
// tier = glowTier(plus): 1..8 (Lục, Lam, Tím, Vàng, Đỏ, Bạch kim, Ngũ sắc, Thần binh)
const PAD = 6; // canvas tràn ra ngoài ô mỗi bên 6px để tia điện có chỗ
const COLORS = [null, '#5ad06a', '#4aa8ff', '#b46aff', '#ffcc3a', '#ff5a3a', '#bfeeff', null, '#ffd24a'];
// arcs: số tia tối đa cùng lúc; rate: số tia sinh mỗi giây; len: độ dài tia (phần chu vi); amp: độ gấp khúc (px); comet: vệt sáng chạy quanh
const LOOK = [
  null,
  { arcs: 1, rate: 2, len: [0.12, 0.2], amp: 2.2, comet: 0 },
  { arcs: 2, rate: 3, len: [0.13, 0.22], amp: 2.6, comet: 0 },
  { arcs: 2, rate: 3.6, len: [0.14, 0.24], amp: 3, comet: 1 },
  { arcs: 3, rate: 4.4, len: [0.15, 0.26], amp: 3.2, comet: 1 },
  { arcs: 3, rate: 5, len: [0.16, 0.28], amp: 3.5, comet: 1 },
  { arcs: 4, rate: 6, len: [0.17, 0.3], amp: 3.8, comet: 2 },
  { arcs: 4, rate: 7, len: [0.18, 0.32], amp: 4, comet: 2 },
  { arcs: 5, rate: 8, len: [0.2, 0.34], amp: 4.2, comet: 2 },
];
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a, b) => a + Math.random() * (b - a);

// ---- hình học: hình chữ nhật bo góc ----
function shape(x, y, w, h, r) {
  const sw = w - 2 * r, sh = h - 2 * r, arc = (Math.PI * r) / 2;
  return { x, y, w, h, r, sw, sh, arc, len: 2 * sw + 2 * sh + 4 * arc };
}
// điểm trên chu vi ở quãng d, kèm pháp tuyến hướng ra ngoài
function at(S, d) {
  const { x, y, w, h, r, sw, sh, arc } = S;
  d = ((d % S.len) + S.len) % S.len;
  const corner = (cx, cy, a0, t) => { const a = a0 + (t / arc) * (Math.PI / 2); const nx = Math.cos(a), ny = Math.sin(a); return [cx + nx * r, cy + ny * r, nx, ny]; };
  if (d < sw) return [x + r + d, y, 0, -1]; d -= sw;
  if (d < arc) return corner(x + w - r, y + r, -Math.PI / 2, d); d -= arc;
  if (d < sh) return [x + w, y + r + d, 1, 0]; d -= sh;
  if (d < arc) return corner(x + w - r, y + h - r, 0, d); d -= arc;
  if (d < sw) return [x + w - r - d, y + h, 0, 1]; d -= sw;
  if (d < arc) return corner(x + r, y + h - r, Math.PI / 2, d); d -= arc;
  if (d < sh) return [x, y + h - r - d, -1, 0]; d -= sh;
  return corner(x + r, y + r, Math.PI, Math.min(d, arc));
}
function roundRect(g, S) {
  const { x, y, w, h, r } = S;
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// độ lệch kiểu chia đôi trung điểm: gãy khúc tự nhiên như tia sét, hai đầu dính vào viền
function fractal(n, amp) {
  const o = new Float32Array(n + 1);
  const sub = (a, b, s) => {
    if (b - a < 2) return;
    const m = (a + b) >> 1;
    o[m] = (o[a] + o[b]) / 2 + rand(-s, s);
    sub(a, m, s * 0.58); sub(m, b, s * 0.58);
  };
  sub(0, n, amp);
  return o;
}

// ---- một ô ----
function newArc(f) {
  const L = f.L;
  const len = f.S.len * rand(L.len[0], L.len[1]);
  const arc = { start: rand(0, f.S.len), len, age: 0, life: rand(0.22, 0.45), pts: null, branch: null, tick: 0 };
  shapeArc(f, arc);
  // tia lửa bắn ra ở hai đầu tia
  for (const d of [arc.start, arc.start + len]) {
    const [px, py, nx, ny] = at(f.S, d);
    for (let i = 0; i < 2 + (f.tier >> 2); i++) {
      const sp = rand(22, 55) * f.k;
      f.sparks.push({ x: px, y: py, vx: nx * sp + rand(-14, 14), vy: ny * sp + rand(-14, 14), age: 0, life: rand(0.25, 0.45) });
    }
  }
  f.arcs.push(arc);
}
function shapeArc(f, arc) {
  const n = 16;
  const amp = f.L.amp * f.k;
  const o = fractal(n, amp * 1.5);
  arc.pts = [];
  for (let i = 0; i <= n; i++) {
    const [x, y, nx, ny] = at(f.S, arc.start + (arc.len * i) / n);
    const off = o[i] + amp * 0.8 * Math.sin((Math.PI * i) / n); // phồng ra ngoài viền
    arc.pts.push([x + nx * off, y + ny * off]);
  }
  arc.branch = null;
  if (Math.random() < 0.55) {
    const i = 4 + ((Math.random() * 9) | 0);
    const [bx, by] = arc.pts[i];
    const [, , nx, ny] = at(f.S, arc.start + (arc.len * i) / n);
    const out = (rand(3, 5.5) + f.L.amp) * f.k;
    const side = rand(-0.9, 0.9);
    arc.branch = [[bx, by], [bx + (nx + ny * side) * out * 0.55 + rand(-1, 1), by + (ny - nx * side) * out * 0.55 + rand(-1, 1)], [bx + (nx + ny * side * 1.4) * out, by + (ny - nx * side * 1.4) * out]];
  }
}
function strokePts(g, pts) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.stroke();
}
function colorOf(f, t) {
  return f.tier === 7 ? `hsl(${((t * 110) % 360) | 0} 100% 66%)` : COLORS[f.tier];
}

function draw(f, t, dt) {
  const { g, S, L } = f;
  g.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
  g.clearRect(0, 0, f.w, f.h);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const col = colorOf(f, t);
  // khung sáng nhịp nhàng
  const pulse = 0.7 + 0.3 * Math.sin(t * 3.2 + f.phase);
  roundRect(g, S);
  g.strokeStyle = col;
  g.globalAlpha = 0.16 * pulse; g.lineWidth = 6; g.stroke();
  g.globalAlpha = 0.35 * pulse; g.lineWidth = 3; g.stroke();
  g.globalAlpha = 0.8; g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke();
  if (reduced) return;

  // vệt sáng chạy quanh khung
  for (const c of f.comets) {
    c.pos += c.speed * dt * S.len;
    const tail = S.len * 0.16;
    for (let i = 0; i < 12; i++) {
      const k = 1 - i / 12;
      const a = at(S, c.pos - (c.dir * tail * i) / 12);
      const b = at(S, c.pos - (c.dir * tail * (i + 1)) / 12);
      g.globalAlpha = 0.9 * k * k;
      g.strokeStyle = i < 3 ? '#fff' : col;
      g.lineWidth = (3.2 * k + 0.5) * f.k;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    const [hx, hy] = at(S, c.pos);
    g.fillStyle = col;
    g.globalAlpha = 0.18; g.beginPath(); g.arc(hx, hy, 8 * f.k, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 0.45; g.beginPath(); g.arc(hx, hy, 4.5 * f.k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.globalAlpha = 1;
    g.beginPath(); g.arc(hx, hy, 2 * f.k, 0, Math.PI * 2); g.fill();
  }

  // tia điện
  if (f.arcs.length < L.arcs && Math.random() < L.rate * dt) newArc(f);
  f.arcs = f.arcs.filter((a) => (a.age += dt) < a.life);
  for (const a of f.arcs) {
    if (++a.tick % 2 === 0) shapeArc(f, a); // nháy lại hình mỗi 2 khung cho cảm giác rẹt rẹt
    const life = a.age / a.life;
    const fade = (life < 0.12 ? 1 : 1 - (life - 0.12) / 0.88) * rand(0.7, 1);
    const k = f.k;
    g.strokeStyle = col;
    g.globalAlpha = 0.14 * fade; g.lineWidth = 8 * k; strokePts(g, a.pts);
    g.globalAlpha = 0.5 * fade; g.lineWidth = 3.2 * k; strokePts(g, a.pts);
    g.strokeStyle = '#fff';
    g.globalAlpha = fade; g.lineWidth = 1.4 * k; strokePts(g, a.pts);
    if (a.branch) {
      g.strokeStyle = col; g.globalAlpha = 0.55 * fade; g.lineWidth = 2.2 * k; strokePts(g, a.branch);
      g.strokeStyle = '#fff'; g.globalAlpha = 0.9 * fade; g.lineWidth = 0.9 * k; strokePts(g, a.branch);
    }
  }

  // tia lửa
  f.sparks = f.sparks.filter((p) => (p.age += dt) < p.life);
  for (const p of f.sparks) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
    const k = 1 - p.age / p.life;
    g.globalAlpha = k;
    g.fillStyle = k > 0.5 ? '#fff' : col;
    g.beginPath(); g.arc(p.x, p.y, (0.7 + 0.9 * k) * f.k, 0, Math.PI * 2); g.fill();
  }

  // +20: bốn ngôi sao lấp lánh ở góc
  if (f.tier >= 8) {
    const q = S.r * (1 - Math.SQRT1_2);
    const corners = [[S.x + q, S.y + q], [S.x + S.w - q, S.y + q], [S.x + S.w - q, S.y + S.h - q], [S.x + q, S.y + S.h - q]];
    for (let i = 0; i < 4; i++) {
      const [sx, sy] = corners[i];
      const k = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
      const r = (2 + 4.5 * k) * f.k;
      g.globalAlpha = 0.35 + 0.65 * k;
      g.fillStyle = '#fff6c8';
      g.beginPath();
      g.moveTo(sx, sy - r); g.lineTo(sx + r * 0.22, sy - r * 0.22); g.lineTo(sx + r, sy); g.lineTo(sx + r * 0.22, sy + r * 0.22);
      g.lineTo(sx, sy + r); g.lineTo(sx - r * 0.22, sy + r * 0.22); g.lineTo(sx - r, sy); g.lineTo(sx - r * 0.22, sy - r * 0.22);
      g.closePath(); g.fill();
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

// ---- vòng lặp chung ----
const live = new Set();
let running = false;
let last = 0;
function measure(f) {
  const r = f.el.getBoundingClientRect();
  if (r.width < 4) return false;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (r.width === f.w && r.height === f.h && dpr === f.dpr) return true;
  f.w = r.width; f.h = r.height; f.dpr = dpr;
  f.cv.width = Math.round(r.width * dpr); f.cv.height = Math.round(r.height * dpr);
  const iw = r.width - 2 * PAD, ih = r.height - 2 * PAD;
  f.S = shape(PAD, PAD, iw, ih, Math.min(12, iw * 0.24));
  f.k = Math.max(0.7, Math.min(1.4, iw / 48)); // ô nhỏ thì tia mảnh lại
  f.arcs = [];
  return true;
}
// Túi nhiều đồ có cả trăm khung sét: chỉ vẽ khung đang nằm trên màn, và mỗi nhịp vẽ tối đa BUDGET khung, xoay vòng.
// Khung khuất thì trả tấm vẽ lại cho máy.
const BUDGET = 10;
const eye = typeof IntersectionObserver === 'function' ? new IntersectionObserver((list) => {
  for (const e of list) {
    const f = e.target.bolt;
    if (!f) continue;
    f.vis = e.isIntersecting;
    if (!f.vis && f.w) { f.cv.width = 0; f.cv.height = 0; f.w = 0; f.seen = false; }
  }
}) : null;
function tick(now) {
  if (!live.size) { running = false; return; }
  requestAnimationFrame(tick);
  if (now - last < 31) return;
  last = now;
  const t = now / 1000;
  let left = BUDGET;
  const done = [];
  for (const f of live) {
    if (!f.el.isConnected) {
      if (f.shown || now - f.born > 3000) { live.delete(f); eye?.unobserve(f.el); f.cv.width = 0; f.cv.height = 0; }
      continue;
    }
    f.shown = true;
    if (!f.vis || !left) continue;
    if (!f.seen || ++f.frames % 45 === 0) { if (!measure(f)) continue; }
    f.seen = true;
    draw(f, t, Math.min(0.2, (now - (f.at || now - 33)) / 1000));
    f.at = now;
    left--;
    done.push(f);
  }
  // vừa vẽ xong thì xuống cuối hàng, nhịp sau tới lượt khung khác
  if (!left) for (const f of done) { live.delete(f); live.add(f); }
}

export function boltFrame(tier) {
  tier = Math.max(0, Math.min(8, tier | 0));
  const el = document.createElement('span');
  if (!tier) return el;
  el.className = `bolt-frame g${tier}`;
  const cv = document.createElement('canvas');
  el.appendChild(cv);
  const L = LOOK[tier];
  const f = {
    el, cv, g: cv.getContext('2d'), tier, L, w: 0, h: 0, dpr: 1, S: null, k: 1,
    arcs: [], sparks: [], frames: 0, seen: false, shown: false, vis: !eye, at: 0, born: performance.now(), phase: rand(0, 6),
    comets: Array.from({ length: L.comet }, (_, i) => ({ pos: rand(0, 1000), speed: rand(0.45, 0.6) * (i ? -1 : 1), dir: i ? -1 : 1 })),
  };
  live.add(f);
  if (eye) { el.bolt = f; eye.observe(el); }
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  return el;
}
