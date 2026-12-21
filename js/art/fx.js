// Hiệu ứng hạt trên canvas: nổ ô, hạt sáng bay về thanh, vệt chém, đạn, bụi lau bay.
// Mọi toạ độ là px CSS trong khung trận. Gọi frame(dt) mỗi khung hình.
import { alpha, mix, makeCanvas } from './draw.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const easeOut = (k) => 1 - (1 - k) ** 3;

// Đốm sáng vẽ sẵn theo màu: drawImage nhanh hơn tạo gradient mỗi khung hình
const glowCache = new Map();
function glow(color) {
  let c = glowCache.get(color);
  if (!c) {
    c = makeCanvas(64, 64);
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.22, alpha(mix(color, '#ffffff', 0.45), 0.95));
    r.addColorStop(0.5, alpha(color, 0.5));
    r.addColorStop(1, alpha(color, 0));
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
  }
  return c;
}
function starPath(g, r, inner = 0.28) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const k = i % 2 ? r * inner : r;
    g.lineTo(Math.cos((i * Math.PI) / 4) * k, Math.sin((i * Math.PI) / 4) * k);
  }
  g.closePath();
}

export function createFx(canvas) {
  const g = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W = 0;
  let H = 0;
  let parts = [];
  const incoming = []; // hạt mới, kể cả hạt sinh trong lúc đang vẽ, được nhập vào ở khung hình kế tiếp
  let dirty = false;

  // Mỗi hạt: { t: tuổi, life, delay, add: cộng sáng, draw(k, dt) } với k chạy 0 → 1
  const add = (p) => { if (parts.length + incoming.length < 900) incoming.push({ t: 0, delay: 0, add: true, ...p }); };

  function resize(w, h) {
    W = w; H = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  function frame(dt) {
    if (incoming.length) parts.push(...incoming.splice(0));
    if (!parts.length && !dirty) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    dirty = parts.length > 0;
    const keep = [];
    for (const p of parts) {
      if (p.delay > 0) { p.delay -= dt; keep.push(p); continue; }
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { if (p.done) p.done(); continue; }
      keep.push(p);
      g.save();
      if (p.add) g.globalCompositeOperation = 'lighter';
      p.draw(k, dt);
      g.restore();
    }
    parts = keep;
  }
  const dot = (x, y, r, color, a = 1) => {
    if (a <= 0 || r <= 0) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(glow(color), x - r, y - r, r * 2, r * 2);
  };

  // Đốm sáng kéo dãn (cột sáng, vệt sáng): không có mép cứng
  function sprite(color, x, y, rx, ry, a = 1) {
    if (a <= 0) return;
    const old = g.globalAlpha;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(glow(color), x - rx, y - ry, rx * 2, ry * 2);
    g.globalAlpha = old;
  }
  // Hạt tự vẽ, dùng cho cảnh tuyệt chiêu (art/skillfx.js)
  const paint = (o) => add({ add: false, ...o, draw: (k, dt) => o.draw(g, k, dt) });

  function ring(x, y, r, color, { life = 0.42, width = 5, delay = 0 } = {}) {
    add({
      life, delay,
      draw(k) {
        const e = easeOut(k);
        g.globalAlpha = 1 - k;
        g.beginPath();
        g.arc(x, y, r * (0.25 + 0.75 * e), 0, TAU);
        g.lineWidth = width * (1 - k) + 0.5;
        g.strokeStyle = color;
        g.stroke();
      },
    });
  }
  function flash(x, y, r, color, { life = 0.3, delay = 0 } = {}) {
    add({ life, delay, draw(k) { dot(x, y, r * (0.6 + 0.6 * easeOut(k)), color, (1 - k) * 0.95); } });
  }
  function sparks(x, y, color, n = 10, { speed = 190, size = 4, g: grav = 320, life = 0.55, delay = 0, dir = null, spread = TAU } = {}) {
    for (let i = 0; i < n; i++) {
      const a = dir === null ? Math.random() * TAU : dir + rnd(-spread / 2, spread / 2);
      const v = speed * rnd(0.35, 1.1);
      let px = x; let py = y;
      const vx = Math.cos(a) * v;
      let vy = Math.sin(a) * v;
      const s = size * rnd(0.6, 1.3);
      const star = Math.random() < 0.35;
      const rot = Math.random() * TAU;
      add({
        life: life * rnd(0.7, 1.2), delay,
        draw(k, dt) {
          px += vx * dt * (1 - k * 0.5); py += vy * dt; vy += grav * dt;
          if (star) {
            g.globalAlpha = 1 - k * k;
            g.translate(px, py);
            g.rotate(rot + k * 3);
            starPath(g, s * 1.7 * (1 - k * 0.5));
            g.fillStyle = mix(color, '#ffffff', 0.55);
            g.fill();
          } else dot(px, py, s * 1.9 * (1 - k * 0.6), color, 1 - k * k);
        },
      });
    }
  }
  // Mảnh vỡ đục, rơi xuống
  function shards(x, y, color, n = 5, { speed = 150, size = 5 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      let px = x; let py = y;
      const vx = Math.cos(a) * speed * rnd(0.4, 1);
      let vy = Math.sin(a) * speed * rnd(0.4, 1) - 70;
      const s = size * rnd(0.6, 1.2);
      const rot = Math.random() * TAU;
      const vr = rnd(-9, 9);
      const c = Math.random() < 0.4 ? mix(color, '#ffffff', 0.5) : color;
      add({
        life: rnd(0.42, 0.7), add: false,
        draw(k, dt) {
          px += vx * dt; py += vy * dt; vy += 620 * dt;
          g.globalAlpha = 1 - k * k;
          g.translate(px, py);
          g.rotate(rot + vr * k);
          g.beginPath();
          g.moveTo(-s, s * 0.5); g.lineTo(0, -s); g.lineTo(s, s * 0.7);
          g.closePath();
          g.fillStyle = c;
          g.fill();
        },
      });
    }
  }
  // Nổ một ô xếp hình
  function popTile(x, y, color, cell, delay = 0) {
    flash(x, y, cell * 0.85, color, { life: 0.28, delay });
    ring(x, y, cell * 0.72, mix(color, '#ffffff', 0.35), { life: 0.34, width: cell * 0.11, delay });
    sparks(x, y, color, 5, { speed: cell * 4, size: cell * 0.07, delay });
    shards(x, y, color, 3, { speed: cell * 3.4, size: cell * 0.11 });
  }
  // Hạt sáng bay cong về đích (thanh máu, thanh khí, nhân vật)
  function orbs(from, to, color, n = 5, { life = 0.5, size = 8, delay = 0, done = null } = {}) {
    for (let i = 0; i < n; i++) {
      const sx = from.x + rnd(-10, 10);
      const sy = from.y + rnd(-10, 10);
      const dx = to.x - sx; const dy = to.y - sy;
      const L = Math.hypot(dx, dy) || 1;
      const side = (i % 2 ? 1 : -1) * rnd(0.12, 0.42) * L;
      const cx = sx + dx * 0.35 - (dy / L) * side;
      const cy = sy + dy * 0.35 + (dx / L) * side;
      const s = size * rnd(0.75, 1.2);
      add({
        life: life * rnd(0.9, 1.25), delay: delay + i * 0.028,
        draw(k) {
          const e = k * k * (3 - 2 * k);
          const u = 1 - e;
          const x = u * u * sx + 2 * u * e * cx + e * e * to.x;
          const y = u * u * sy + 2 * u * e * cy + e * e * to.y;
          dot(x, y, s * (1.15 - k * 0.35), color, 1);
          add({ life: 0.26, draw(q) { dot(x, y, s * 0.75 * (1 - q), color, 0.55 * (1 - q)); } });
        },
        done: i === n - 1 || i === 0 ? () => { flash(to.x, to.y, size * 2.6, color, { life: 0.25 }); if (i === n - 1 && done) done(); } : null,
      });
    }
  }
  // Vệt chém lưỡi liềm
  function slash(x, y, r, dir, color, { strong = false, delay = 0, angle = null } = {}) {
    const a = angle ?? (dir > 0 ? rnd(0.5, 0.9) : Math.PI - rnd(0.5, 0.9));
    add({
      life: strong ? 0.36 : 0.28, delay,
      draw(k) {
        const grow = easeOut(Math.min(1, k * 2.2));
        const fade = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
        g.translate(x, y);
        g.rotate(a);
        g.globalAlpha = fade;
        for (const [w, c] of [[1, color], [0.55, '#ffffff']]) {
          const L = r * 1.35 * grow;
          const t = r * (strong ? 0.34 : 0.24) * w * (1 - k * 0.6);
          g.beginPath();
          g.moveTo(-L, 0);
          g.quadraticCurveTo(0, -t * 2.1, L, 0);
          g.quadraticCurveTo(0, -t * 0.5, -L, 0);
          g.fillStyle = c;
          g.fill();
        }
      },
    });
    flash(x, y, r * (strong ? 1.2 : 0.8), color, { life: 0.24, delay });
    sparks(x, y, color, strong ? 20 : 11, { speed: r * 5, size: 4.2, delay, dir: a, spread: 2.2 });
    if (strong) ring(x, y, r * 0.95, mix(color, '#ffffff', 0.6), { life: 0.3, width: 5, delay });
  }
  // Đạn bay: mũi tên hoặc cầu phép
  function shot(from, to, color, { arrow = false, life = 0.26, size = 15, delay = 0, done = null } = {}) {
    const a = Math.atan2(to.y - from.y, to.x - from.x);
    add({
      life, delay, done,
      draw(k) {
        const x = from.x + (to.x - from.x) * k;
        const y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * (arrow ? 10 : 24);
        dot(x, y, size * (arrow ? 1.1 : 1.8), color, 1);
        for (let i = 0; i < 2; i++) {
          const ox = x + rnd(-4, 4); const oy = y + rnd(-5, 5);
          add({ life: rnd(0.2, 0.4), draw(q) { dot(ox, oy, size * 0.8 * (1 - q), color, 0.7 * (1 - q)); } });
        }
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;
        g.translate(x, y);
        g.rotate(a);
        if (arrow) {
          g.lineCap = 'round';
          g.lineWidth = 5; g.strokeStyle = '#2a1233';
          g.beginPath(); g.moveTo(-size * 2.2, 0); g.lineTo(size * 0.6, 0); g.stroke();
          g.lineWidth = 2.6; g.strokeStyle = '#ffe0a0'; g.stroke();
          g.beginPath(); g.moveTo(size * 1.3, 0); g.lineTo(0, -6); g.lineTo(size * 0.25, 0); g.lineTo(0, 6); g.closePath();
          g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2a1233'; g.stroke();
        } else dot(0, 0, size, '#ffffff', 0.9);
      },
    });
  }
  // Dải sáng quét ngang/dọc khi xếp được từ 4 ô
  function beam(x1, y1, x2, y2, color, w = 30) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const L = Math.hypot(x2 - x1, y2 - y1);
    add({
      life: 0.38,
      draw(k) {
        g.translate((x1 + x2) / 2, (y1 + y2) / 2);
        g.rotate(a);
        g.globalAlpha = 1 - k;
        const len = L * (0.6 + 0.6 * easeOut(k));
        g.drawImage(glow(color), -len / 2, (-w / 2) * (1 - k * 0.6), len, w * (1 - k * 0.6));
        g.drawImage(glow('#ffffff'), -len / 2, (-w / 6) * (1 - k * 0.6), len, (w / 3) * (1 - k * 0.6));
      },
    });
  }
  // Đốm hồi máu nổi lên quanh người
  function rise(x, y, r, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const ox = x + rnd(-r, r);
      const oy = y - rnd(0, r);
      const s = rnd(3, 6.5);
      add({ life: rnd(0.6, 1), delay: rnd(0, 0.25), draw(k) { dot(ox + Math.sin(k * 7 + i) * 5, oy - k * r * 1.5, s, color, Math.sin(k * Math.PI)); } });
    }
  }
  const clear = () => { parts = []; incoming.length = 0; dirty = true; };
  return { resize, frame, ring, flash, sparks, shards, popTile, orbs, slash, shot, beam, rise, sprite, paint, clear, get count() { return parts.length; } };
}

// Lớp không khí phía sau nhân vật: bông lau bay, đom đóm khi trời tối, vạt nắng
export function createAmbient(canvas, mood = 'day') {
  const g = canvas.getContext('2d');
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  let W = 0;
  let H = 0;
  let floor = 0;
  const dark = mood === 'night' || mood === 'dusk';
  const fluff = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(0.6, 1.5), v: rnd(0.02, 0.055), a: rnd(0, TAU), w: rnd(0.6, 1.6) }));
  const motes = Array.from({ length: dark ? 16 : 9 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(2.5, 6), a: rnd(0, TAU), v: rnd(0.4, 1.1) }));
  const moteColor = mood === 'night' ? '#b8ff7a' : mood === 'dusk' ? '#ffc46a' : '#fff0b0';
  function resize(w, h, floorY) {
    W = w; H = h; floor = floorY;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  function frame(dt, t) {
    if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    for (const m of motes) {
      const x = (m.x + Math.sin(t * 0.2 * m.v + m.a) * 0.06) * W;
      const y = (0.2 + m.y * 0.8 + Math.sin(t * 0.35 * m.v + m.a * 2) * 0.05) * floor;
      g.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 * m.v + m.a));
      g.drawImage(glow(moteColor), x - m.s, y - m.s, m.s * 2, m.s * 2);
    }
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(255,252,240,0.9)';
    g.lineCap = 'round';
    for (const f of fluff) {
      f.x += f.v * dt;
      f.y += (0.008 + Math.sin(t * f.w + f.a) * 0.02) * dt;
      if (f.x > 1.05) { f.x = -0.05; f.y = Math.random() * 0.9; }
      if (f.y > 1.02) f.y = -0.02;
      const x = f.x * W;
      const y = f.y * floor;
      g.globalAlpha = dark ? 0.5 : 0.8;
      g.save();
      g.translate(x, y);
      g.rotate(Math.sin(t * f.w + f.a) * 0.8 + 0.4);
      g.scale(f.s, f.s);
      g.lineWidth = 0.9;
      g.beginPath();
      for (let i = -2; i <= 2; i++) { g.moveTo(0, 3); g.lineTo(i * 1.7, -3 + Math.abs(i) * 0.7); }
      g.moveTo(0, 3); g.lineTo(0, 5.4);
      g.stroke();
      g.restore();
    }
    g.globalAlpha = 1;
  }
  return { resize, frame };
}
