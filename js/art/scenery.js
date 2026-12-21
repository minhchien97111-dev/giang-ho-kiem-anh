// Cảnh vật vẽ vector mượt: bầu trời, núi xa, cảnh giữa, mặt đất, cây cối, nhà cửa, trại giặc, bản đồ thế giới.
// Đơn vị: "đơn vị thế giới" (nhân vật cao ~60). Các lớp xa vẽ tuần hoàn để cuộn thị sai (parallax).
import { INK, shade, mix, alpha, paint, fillFlat, ellipsePath, roundRectPath, capsulePath, radialGlow, makeCanvas } from './draw.js';
import { makeRng } from '../rng.js';
import { drawFigure } from './chars.js';

const TAU = Math.PI * 2;

export const MOODS = {
  day: { sky: ['#2f86e0', '#7cc8f6', '#e8f8ea'], sun: '#fff0b4', far: '#6fa0d0', mid: '#45965a', haze: '#dcf2f0', water: '#3aa4dc', light: 1 },
  dawn: { sky: ['#5a6cd0', '#f09cb4', '#ffe0a4'], sun: '#ffe6a0', far: '#8e84cc', mid: '#4c8c6a', haze: '#ffd8c8', water: '#6aa4e0', light: 0.95 },
  dusk: { sky: ['#2a2c80', '#c4528a', '#ffac58'], sun: '#ffc05a', far: '#6c4a98', mid: '#3a5c58', haze: '#f29a7c', water: '#7c66b8', light: 0.8 },
  night: { sky: ['#0d1430', '#22386a', '#3f5e8a'], sun: '#f4f0d8', far: '#2b3860', mid: '#1f3036', haze: '#3f5a80', water: '#2a4a78', light: 0.55 },
};

// ---------- tiện ích ----------
function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), c));
  return g;
}
function fillV(ctx, color, y0, y1, l = 0.15, d = -0.2) {
  ctx.fillStyle = vgrad(ctx, y0, y1, [shade(color, l), shade(color, d)]);
  ctx.fill();
}
function rim(ctx, color, w = 1.6) {
  ctx.lineWidth = w;
  ctx.strokeStyle = shade(color, -0.5);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}
// Nhiều hình tròn hợp lại, viền ngoài liền (cây, bụi, mây)
function blobs(ctx, list, color, y0, y1, line = 1.8, outline) {
  ctx.beginPath();
  for (const [x, y, r] of list) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  if (line > 0) {
    ctx.lineWidth = line * 2;
    ctx.strokeStyle = outline || shade(color, -0.5);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  fillV(ctx, color, y0, y1, 0.2, -0.22);
}
function highlights(ctx, list, color, a = 0.35) {
  ctx.beginPath();
  for (const [x, y, r] of list) {
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, TAU);
  }
  ctx.fillStyle = alpha(shade(color, 0.45), a);
  ctx.fill();
}
// Vẽ hình lặp tuần hoàn theo chu kỳ P
function wrapX(P, x, half, fn) {
  fn(x);
  if (x - half < 0) fn(x + P);
  if (x + half > P) fn(x - P);
}

// ---------- bộ nhớ đệm hình (sprite) ----------
const spriteMap = new Map();
export function sprite(key, box, scale, draw) {
  const k = `${key}@${scale.toFixed(3)}`;
  let sp = spriteMap.get(k);
  if (!sp) {
    const [x0, y0, x1, y1] = box;
    const c = makeCanvas(Math.ceil((x1 - x0) * scale), Math.ceil((y1 - y0) * scale));
    const g = c.getContext('2d');
    g.scale(scale, scale);
    g.translate(-x0, -y0);
    draw(g);
    sp = { c, x0, y0, w: x1 - x0, h: y1 - y0 };
    spriteMap.set(k, sp);
    if (spriteMap.size > 500) spriteMap.delete(spriteMap.keys().next().value);
  }
  return sp;
}
export function blit(ctx, sp, x, y) {
  ctx.drawImage(sp.c, x + sp.x0, y + sp.y0, sp.w, sp.h);
}
export function clearSprites() {
  spriteMap.clear();
}

// ---------- bầu trời ----------
// Mây tích vẽ ba lớp: bóng dưới ngả màu trời, thân sáng, mép hứng nắng
function cloud(ctx, x, y, s, m) {
  const list = [[0, 0, 16], [-19, 4, 11], [19, 3, 12], [-8, -9, 12], [9, -8, 11], [-31, 8, 7], [32, 8, 7]];
  const blob = (dx, dy, g, c) => {
    ctx.beginPath();
    for (const [a, b, r] of list) {
      const rr = r * s * g;
      ctx.moveTo(x + (a + dx) * s + rr, y + (b + dy) * s);
      ctx.arc(x + (a + dx) * s, y + (b + dy) * s, rr, 0, TAU);
    }
    ctx.fillStyle = c;
    ctx.fill();
  };
  const warm = mix('#ffffff', m.sun, 0.45);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 60 * s, y - 40 * s, 120 * s, 51 * s); // đáy mây phẳng
  ctx.clip();
  blob(0, 0, 1, vgrad(ctx, y - 22 * s, y + 12 * s, [mix(warm, m.sky[1], 0.35), mix(warm, m.sky[1], 0.75)]));
  blob(1.6, -1.6, 0.86, vgrad(ctx, y - 24 * s, y + 10 * s, [warm, mix(warm, m.sky[1], 0.5)]));
  blob(3, -3.4, 0.6, alpha('#ffffff', 0.6));
  ctx.restore();
}
// Dải mây mỏng vắt ngang trời
function streak(ctx, x, y, w, hh, color) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, alpha(color, 0));
  g.addColorStop(0.4, alpha(color, 0.5));
  g.addColorStop(1, alpha(color, 0));
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, hh, 0, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
}
// Tia nắng toả từ mặt trời
function sunRays(ctx, sx, sy, R, color, a, t = 0) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.02);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * TAU;
    const w = 0.07 + (i % 3) * 0.035;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0 - w) * R, Math.sin(a0 - w) * R);
    ctx.lineTo(Math.cos(a0 + w) * R, Math.sin(a0 + w) * R);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}
export function paintSky(ctx, w, h, mood = 'day', { t = 0, seed = 1, sunX = 0.8, sunY = 0.2, clouds = 5, sun = true } = {}) {
  const m = MOODS[mood] || MOODS.day;
  ctx.fillStyle = vgrad(ctx, 0, h, m.sky);
  ctx.fillRect(0, 0, w, h);
  const rng = makeRng(seed * 31 + 7);
  if (mood === 'night' || mood === 'dusk') {
    const n = mood === 'night' ? 60 : 18;
    for (let i = 0; i < n; i++) {
      const sx = rng() * w;
      const sy = rng() * h * (mood === 'night' ? 0.7 : 0.3);
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.fillStyle = alpha('#ffffff', (mood === 'night' ? 0.5 : 0.3) * (0.5 + tw * 0.5));
      ctx.fillRect(sx, sy, 1.3, 1.3);
    }
  }
  if (sun) {
    const sx = w * sunX;
    const sy = h * sunY;
    const r = Math.max(10, Math.min(w, h) * (mood === 'dusk' ? 0.085 : 0.06));
    radialGlow(ctx, sx, sy, r * 9, m.sun, mood === 'day' ? 0.5 : 0.65);
    if (mood !== 'night') sunRays(ctx, sx, sy, Math.max(w, h) * 0.75, m.sun, mood === 'day' ? 0.3 : 0.26, t);
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fillStyle = vgrad(ctx, sy - r, sy + r, ['#ffffff', m.sun]);
    ctx.fill();
  }
  if (mood !== 'night') {
    for (let i = 0; i < 4; i++) streak(ctx, w * (0.1 + rng() * 0.8), h * (0.1 + i * 0.13), w * (0.5 + rng() * 0.5), h * 0.012 + 1, mix('#ffffff', m.sun, 0.4));
  }
  for (let i = 0; i < clouds; i++) {
    const s = (0.6 + rng() * 0.9) * Math.max(0.6, w / 500);
    const span = w + 140 * s;
    const x = (((rng() * span + t * (4 + rng() * 5)) % span) + span) % span - 70 * s;
    const y = h * (0.08 + rng() * 0.32);
    cloud(ctx, x, y, s, m);
  }
}

// ---------- lớp núi xa (tuần hoàn, đáy ở y = H) ----------
function karst(ctx, x, base, w, hgt, color, seed) {
  const r = makeRng(seed);
  const lean = (r() - 0.5) * w * 0.3;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, base);
  ctx.bezierCurveTo(x - w * 0.55, base - hgt * 0.4, x - w * 0.52 + lean, base - hgt * 0.85, x - w * 0.25 + lean, base - hgt);
  ctx.bezierCurveTo(x + lean, base - hgt * 1.07, x + w * 0.35 + lean, base - hgt * 0.98, x + w * 0.48 + lean, base - hgt * 0.75);
  ctx.bezierCurveTo(x + w * 0.56, base - hgt * 0.45, x + w * 0.58, base - hgt * 0.2, x + w * 0.66, base);
  ctx.closePath();
}
export function paintFar(ctx, kind, mood, P, H, seed = 1) {
  const m = MOODS[mood] || MOODS.day;
  const rng = makeRng(seed * 97 + 13);
  const layers = [
    { c: mix(m.far, m.haze, 0.55), k: 0.75 },
    { c: m.far, k: 1 },
  ];
  if (kind === 'sea') {
    // biển và đảo xa
    const hz = H * 0.62;
    for (let i = 0; i < 5; i++) {
      const x = rng() * P;
      const w = 22 + rng() * 34;
      const hg = 18 + rng() * 40;
      wrapX(P, x, w, (xx) => {
        karst(ctx, xx, hz + 2, w, hg, 0, i + 50);
        ctx.fillStyle = vgrad(ctx, hz - hg, hz, [mix(m.far, m.haze, 0.45), mix(m.far, m.haze, 0.75)]);
        ctx.fill();
      });
    }
    ctx.fillStyle = vgrad(ctx, hz, H, [mix(m.water, m.haze, 0.5), m.water, shade(m.water, -0.2)]);
    ctx.fillRect(0, hz, P, H - hz);
    ctx.strokeStyle = alpha('#ffffff', 0.45);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 40; i++) {
      const x = rng() * P;
      const y = hz + 6 + rng() * (H - hz - 8);
      const l = 6 + rng() * 16 * ((y - hz) / (H - hz) + 0.3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + l, y);
      ctx.stroke();
    }
    // cánh buồm xa
    for (let i = 0; i < 3; i++) {
      const x = rng() * P;
      const y = hz + 10 + rng() * 30;
      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.quadraticCurveTo(x, y + 5, x + 9, y);
      ctx.closePath();
      ctx.fillStyle = shade(m.far, -0.3);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y - 1);
      ctx.lineTo(x, y - 18);
      ctx.quadraticCurveTo(x + 9, y - 10, x + 1, y - 2);
      ctx.fillStyle = mix('#f4e8d0', m.haze, 0.3);
      ctx.fill();
    }
    return;
  }
  layers.forEach((L, li) => {
    const base = H;
    if (kind === 'karst') {
      const n = Math.max(li ? 7 : 9, Math.round(P / (li ? 84 : 66))); // cảnh rộng thì thêm núi cho khỏi thưa
      for (let i = 0; i < n; i++) {
        const x = (i + rng() * 0.6) * (P / n);
        const w = (li ? 55 : 45) + rng() * 40;
        const hg = H * (li ? 0.45 : 0.6) + rng() * H * 0.3;
        const sd = Math.floor(rng() * 1e5);
        wrapX(P, x, w * 0.7, (xx) => {
          karst(ctx, xx, base, w, hg, 0, sd);
          ctx.fillStyle = vgrad(ctx, base - hg, base, [shade(L.c, 0.12), mix(L.c, m.haze, 0.6)]);
          ctx.fill();
          if (li) {
            // mặt khuất nắng tối hơn một chút
            ctx.save();
            karst(ctx, xx, base, w, hg, 0, sd);
            ctx.clip();
            const r3 = makeRng(sd + 5);
            const dk = mix(L.c, '#2a1a66', 0.4);
            // sườn khuất nắng lượn theo khối đá
            ctx.beginPath();
            ctx.moveTo(xx + w * 0.8, base - hg * 1.1);
            ctx.lineTo(xx + w * 0.1, base - hg * 1.1);
            ctx.bezierCurveTo(xx + w * 0.3, base - hg * 0.8, xx - w * 0.02, base - hg * 0.55, xx + w * 0.22, base - hg * 0.3);
            ctx.quadraticCurveTo(xx + w * 0.3, base - hg * 0.1, xx + w * 0.16, base);
            ctx.lineTo(xx + w * 0.8, base);
            ctx.fillStyle = vgrad(ctx, base - hg, base, [alpha(dk, 0.5), alpha(dk, 0)]);
            ctx.fill();
            // khe đá dọc
            ctx.lineCap = 'round';
            for (let q = 0; q < 6; q++) {
              const fx = xx + (r3() - 0.5) * w * 0.8;
              const fy = base - hg * (0.35 + r3() * 0.5);
              ctx.beginPath();
              ctx.moveTo(fx, fy);
              ctx.quadraticCurveTo(fx + 2, fy + hg * 0.1, fx - 1, fy + hg * (0.14 + r3() * 0.12));
              ctx.lineWidth = 1 + r3() * 1.6;
              ctx.strokeStyle = q % 2 ? alpha(dk, 0.35) : alpha(shade(L.c, 0.6), 0.35);
              ctx.stroke();
            }
            // cây bám trên đỉnh
            const gr = mix(m.mid, L.c, 0.45);
            for (const [dark, up] of [[true, 0], [false, 3]]) {
              ctx.beginPath();
              const r4 = makeRng(sd + 9);
              for (let q = 0; q < 12; q++) {
                const a = q / 11 - 0.5;
                const rr = w * (0.07 + r4() * 0.07);
                const cx2 = xx + a * w * 1.05;
                const cy2 = base - hg * (1.0 - Math.abs(a) ** 2.2 * 1.5) + (r4() - 0.2) * 7 - up;
                ctx.moveTo(cx2 + rr, cy2);
                ctx.arc(cx2, cy2, rr * (dark ? 1.15 : 0.8), 0, TAU);
              }
              ctx.fillStyle = dark ? alpha(mix(gr, '#1a1a50', 0.3), 0.85) : alpha(shade(gr, 0.2), 0.9);
              ctx.fill();
            }
            ctx.restore();
          }
        });
      }
    } else if (kind === 'hills' || kind === 'mountains') {
      const f = [1 + Math.floor(rng() * 2), 3 + Math.floor(rng() * 2), 7 + Math.floor(rng() * 3)];
      const ph = [rng() * TAU, rng() * TAU, rng() * TAU];
      const amp = kind === 'mountains' ? [0.28, 0.2, 0.1] : [0.18, 0.1, 0.04];
      const top = H * (li ? 0.42 : 0.12);
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (let x = 0; x <= P; x += 4) {
        let y = 0;
        for (let k = 0; k < 3; k++) {
          const s = Math.sin((x / P) * TAU * f[k] + ph[k]);
          y += amp[k] * (kind === 'mountains' ? 1 - Math.abs(s) * 1.6 + 0.6 : s);
        }
        ctx.lineTo(x, top + H * (0.35 + y) * (li ? 0.7 : 1));
      }
      ctx.lineTo(P, base);
      ctx.closePath();
      ctx.fillStyle = vgrad(ctx, top, base, [shade(L.c, 0.12), mix(L.c, m.haze, 0.7)]);
      ctx.fill();
      // nếp núi: mảng sáng/tối chéo theo sườn
      ctx.save();
      ctx.clip();
      for (let i = 0; i < 9; i++) {
        const x = ((i + rng() * 0.7) / 9) * P;
        const y0 = top + H * 0.1;
        const w = 12 + rng() * 22;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.quadraticCurveTo(x + w * 0.3, y0 + H * 0.3, x + w * 1.6, base);
        ctx.lineTo(x - w * 0.2, base);
        ctx.quadraticCurveTo(x + w * 0.1, y0 + H * 0.3, x, y0);
        ctx.fillStyle = i % 2 ? alpha(shade(L.c, 0.35), 0.28) : alpha(mix(L.c, '#2a1a60', 0.5), 0.2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = vgrad(ctx, H * 0.55, H, [alpha(m.haze, 0), alpha(m.haze, li ? 0.55 : 0.35)]);
    ctx.fillRect(0, H * 0.55, P, H * 0.45);
  });
}

// ---------- cây cối & đồ vật (gốc ở chân, đơn vị thế giới) ----------
const TREE_GREEN = ['#4f9a4a', '#5aa64e', '#3f8a48', '#69a84a'];
function tint(color, m, k = 0.15) {
  return m ? mix(color, m.haze, m.k ?? k) : color;
}
export function drawTree(ctx, kind, { s = 1, seed = 1, m = null, line = 1.8 } = {}) {
  const r = makeRng(seed + 101);
  const green = tint(TREE_GREEN[Math.floor(r() * TREE_GREEN.length)], m, m ? 0.25 : 0);
  const bark = tint('#7a5236', m, m ? 0.25 : 0);
  ctx.save();
  ctx.scale(s, s);
  if (kind === 'round' || kind === 'banyan') {
    const big = kind === 'banyan';
    const th = big ? 70 : 62;
    // thân
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.quadraticCurveTo(-3, -th * 0.5, -4, -th);
    ctx.lineTo(5, -th);
    ctx.quadraticCurveTo(3, -th * 0.5, 7, 0);
    ctx.closePath();
    fillV(ctx, bark, -th, 0, 0.1, -0.25);
    if (line) rim(ctx, bark, line);
    if (big) {
      for (const dx of [-26, -14, 18, 30]) {
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.quadraticCurveTo(dx * 0.9, -30, dx * 0.6, -th + 4);
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = shade(bark, -0.1);
        ctx.stroke();
      }
    }
    const cy = -th - (big ? 22 : 18);
    const W = big ? 46 : 30;
    const list = [[0, cy - 14, 22], [-W * 0.7, cy + 4, 18], [W * 0.7, cy + 4, 18], [-W * 0.35, cy - 6, 20], [W * 0.38, cy - 8, 19], [0, cy + 10, 18]];
    if (big) list.push([-W, cy + 12, 14], [W, cy + 12, 14], [0, cy - 26, 18]);
    blobs(ctx, list, green, cy - 36, cy + 26, line);
    highlights(ctx, [[-6, cy - 20, 9], [W * 0.3, cy - 14, 7], [-W * 0.6, cy - 2, 6]], green, 0.45);
  } else if (kind === 'pine') {
    ctx.beginPath();
    ctx.rect(-4.5, -30, 9, 30);
    fillV(ctx, bark, -30, 0);
    if (line) rim(ctx, bark, line);
    const dark = shade(green, -0.15);
    const tiers = [[-22, 34, 30], [-50, 28, 30], [-76, 21, 28], [-98, 13, 24]];
    for (const [y, hw, hh] of tiers) {
      ctx.beginPath();
      ctx.moveTo(-hw, y);
      ctx.quadraticCurveTo(-hw * 0.4, y - hh * 0.4, 0, y - hh - 6);
      ctx.quadraticCurveTo(hw * 0.4, y - hh * 0.4, hw, y);
      ctx.quadraticCurveTo(0, y + 6, -hw, y);
      ctx.closePath();
      fillV(ctx, dark, y - hh, y + 4, 0.2, -0.2);
      if (line) rim(ctx, dark, line);
    }
  } else if (kind === 'bamboo') {
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 7 + (r() - 0.5) * 4;
      const hgt = 120 + r() * 60;
      const bend = (r() - 0.5) * 30 + (x > 0 ? 10 : -10);
      const col = tint(i % 2 ? '#7fb24a' : '#6aa040', m, m ? 0.25 : 0);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x, -hgt * 0.6, x + bend, -hgt);
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = shade(col, -0.45);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = col;
      ctx.stroke();
      // đốt tre
      for (let k = 1; k < 7; k++) {
        const tt = k / 7;
        const px = x + bend * tt * tt;
        const py = -hgt * tt;
        ctx.fillStyle = shade(col, -0.4);
        ctx.fillRect(px - 2.6, py, 5.2, 1.2);
      }
      // lá
      for (let k = 0; k < 5; k++) {
        const tt = 0.55 + k * 0.1;
        const px = x + bend * tt * tt;
        const py = -hgt * tt;
        const dir = k % 2 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + dir * 10, py - 6, px + dir * 20, py + 3);
        ctx.quadraticCurveTo(px + dir * 9, py + 1, px, py);
        ctx.fillStyle = shade(green, 0.05);
        ctx.fill();
        if (line) rim(ctx, green, 1);
      }
    }
  } else if (kind === 'palm') {
    const hgt = 100 + r() * 30;
    const bend = 18 + r() * 16;
    const tx = bend;
    const ty = -hgt;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-4 + bend * 0.1, -hgt * 0.55, tx - 3, ty);
    ctx.lineTo(tx + 3, ty + 1);
    ctx.quadraticCurveTo(4 + bend * 0.2, -hgt * 0.5, 6, 0);
    ctx.closePath();
    fillV(ctx, '#9a7046', ty, 0, 0.1, -0.2);
    if (line) rim(ctx, '#9a7046', line);
    ctx.strokeStyle = alpha('#5a3a22', 0.5);
    ctx.lineWidth = 1;
    for (let k = 1; k < 12; k++) {
      const tt = k / 12;
      const px = bend * tt * tt;
      ctx.beginPath();
      ctx.moveTo(px - 4.5, -hgt * tt);
      ctx.lineTo(px + 4.5, -hgt * tt + 1.5);
      ctx.stroke();
    }
    const fronds = [[-2.7, 44], [-2.1, 40], [-1.4, 36], [-0.6, 40], [0.1, 44], [-3.3, 34], [0.6, 32]];
    for (const [a, len] of fronds) {
      const ex = tx + Math.cos(a) * len;
      const ey = ty + Math.sin(a) * len * 0.6 + 14;
      const mx = tx + Math.cos(a) * len * 0.5;
      const my = ty + Math.sin(a) * len * 0.5 - 12;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(mx, my - 6, ex, ey);
      ctx.quadraticCurveTo(mx, my + 6, tx, ty);
      fillV(ctx, green, ty - 20, ty + 20, 0.2, -0.15);
      if (line) rim(ctx, green, 1.4);
    }
    for (const [dx, dy] of [[-3, 4], [3, 5], [0, 7]]) {
      ctx.beginPath();
      ctx.arc(tx + dx, ty + dy, 3.6, 0, TAU);
      fillV(ctx, '#8a6a2a', ty, ty + 10);
      if (line) rim(ctx, '#8a6a2a', 1);
    }
  }
  ctx.restore();
}
export function treeBox(kind, s = 1) {
  if (kind === 'bamboo') return [-60 * s, -200 * s, 60 * s, 4];
  if (kind === 'palm') return [-50 * s, -170 * s, 90 * s, 4];
  if (kind === 'pine') return [-40 * s, -130 * s, 40 * s, 4];
  if (kind === 'banyan') return [-80 * s, -160 * s, 80 * s, 4];
  return [-56 * s, -150 * s, 56 * s, 4];
}

export function drawProp(ctx, kind, o = {}) {
  const t = o.t || 0;
  const s = o.s || 1;
  const r = makeRng((o.seed || 1) + 7);
  ctx.save();
  ctx.scale(s, s);
  if (o.flip) ctx.scale(-1, 1);
  if (kind === 'rock') {
    const parts = [[-10, -10, 16, 12], [8, -8, 12, 9], [-2, -18, 10, 8]];
    for (const [x, y, rx, ry] of parts) {
      ellipsePath(ctx, x, y + ry * 0.3, rx, ry);
      fillV(ctx, '#9a9488', y - ry, y + ry, 0.25, -0.25);
      rim(ctx, '#8a8478', 1.6);
      ellipsePath(ctx, x - rx * 0.3, y - ry * 0.35, rx * 0.4, ry * 0.25);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    ctx.fillStyle = alpha('#5a9a40', 0.8);
    ellipsePath(ctx, -14, -2, 8, 3);
    ctx.fill();
  } else if (kind === 'bush') {
    const col = TREE_GREEN[Math.floor(r() * 4)];
    blobs(ctx, [[-14, -10, 11], [0, -16, 14], [14, -10, 11], [-6, -6, 9], [8, -6, 9]], col, -30, 0, 1.6);
    highlights(ctx, [[-4, -22, 5], [10, -15, 4]], col, 0.45);
    if (r() < 0.6) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(-14 + r() * 28, -20 + r() * 14, 2, 0, TAU);
        ctx.fillStyle = r() < 0.5 ? '#f2c24a' : '#f07a8a';
        ctx.fill();
      }
    }
  } else if (kind === 'reeds' || kind === 'tuft' || kind === 'flowers') {
    const n = kind === 'reeds' ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const x = (i - n / 2) * (kind === 'reeds' ? 4 : 3);
      const hgt = kind === 'reeds' ? 38 + r() * 26 : 8 + r() * 8;
      const sway = Math.sin(t * 1.8 + i * 0.7 + (o.seed || 0)) * (kind === 'reeds' ? 4 : 1.5);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + sway * 0.3, -hgt * 0.6, x + sway + (i - n / 2) * 1.5, -hgt);
      ctx.lineWidth = kind === 'reeds' ? 1.8 : 2;
      ctx.strokeStyle = kind === 'reeds' ? '#8aa04a' : '#4f9a3a';
      ctx.lineCap = 'round';
      ctx.stroke();
      if (kind === 'reeds') {
        // bông lau
        const px = x + sway + (i - n / 2) * 1.5;
        ctx.beginPath();
        ctx.moveTo(px, -hgt);
        ctx.quadraticCurveTo(px + 5 + sway * 0.5, -hgt - 6, px + 3 + sway, -hgt - 16);
        ctx.quadraticCurveTo(px - 1, -hgt - 8, px, -hgt);
        ctx.fillStyle = '#f4ecd8';
        ctx.fill();
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = '#b8a888';
        ctx.stroke();
      } else if (kind === 'flowers' && i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x + sway, -hgt, 2.2, 0, TAU);
        ctx.fillStyle = ['#f2c24a', '#f07a8a', '#ffffff', '#c08af0'][(i + (o.seed || 0)) % 4];
        ctx.fill();
        ctx.lineWidth = 0.7;
        ctx.strokeStyle = alpha(INK, 0.5);
        ctx.stroke();
      }
    }
    if (kind === 'reeds') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const x = -14 + i * 5.5;
        ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + 3, -10, x + 8, -18 - (i % 3) * 3);
      }
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#6a8a3a';
      ctx.stroke();
    }
  } else if (kind === 'house') {
    // nhà tranh vách đất
    ctx.beginPath();
    ctx.rect(-40, -44, 80, 44);
    fillV(ctx, '#e2c89a', -44, 0, 0.1, -0.15);
    rim(ctx, '#c2a070', 1.6);
    for (const x of [-40, -12, 12, 40]) {
      ctx.fillStyle = '#7a5236';
      ctx.fillRect(x - 2.5, -46, 5, 46);
    }
    roundRectPath(ctx, -8, -30, 16, 30, 2);
    fillV(ctx, '#5a3a26', -30, 0, 0.1, -0.2);
    ctx.beginPath();
    ctx.rect(18, -32, 14, 12);
    ctx.fillStyle = '#4a3222';
    ctx.fill();
    ctx.strokeStyle = '#a07a4a';
    ctx.lineWidth = 1.2;
    for (let x = 21; x < 32; x += 3.5) {
      ctx.beginPath();
      ctx.moveTo(x, -32);
      ctx.lineTo(x, -20);
      ctx.stroke();
    }
    // mái tranh
    ctx.beginPath();
    ctx.moveTo(-56, -36);
    ctx.quadraticCurveTo(-30, -48, -24, -80);
    ctx.lineTo(24, -80);
    ctx.quadraticCurveTo(30, -48, 56, -36);
    ctx.quadraticCurveTo(0, -42, -56, -36);
    ctx.closePath();
    fillV(ctx, '#c89a4a', -80, -36, 0.25, -0.2);
    rim(ctx, '#c89a4a', 1.8);
    ctx.strokeStyle = alpha('#8a6428', 0.6);
    ctx.lineWidth = 1;
    for (let k = 0; k < 9; k++) {
      const x = -44 + k * 11;
      ctx.beginPath();
      ctx.moveTo(x * 0.5, -78);
      ctx.lineTo(x, -40);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-26, -80);
    ctx.lineTo(26, -80);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#7a5a2a';
    ctx.stroke();
  } else if (kind === 'hay') {
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, -40);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#7a5236';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.bezierCurveTo(-28, -30, -14, -48, 0, -48);
    ctx.bezierCurveTo(14, -48, 28, -30, 26, 0);
    ctx.closePath();
    fillV(ctx, '#e0b850', -48, 0, 0.25, -0.2);
    rim(ctx, '#d0a840', 1.6);
    ctx.strokeStyle = alpha('#a07a28', 0.6);
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(-22 + k * 2, -8 - k * 8);
      ctx.quadraticCurveTo(0, -4 - k * 8, 22 - k * 2, -8 - k * 8);
      ctx.stroke();
    }
  } else if (kind === 'well') {
    for (const x of [-20, 20]) {
      ctx.fillStyle = '#7a5236';
      ctx.fillRect(x - 2, -48, 4, 40);
    }
    ctx.beginPath();
    ctx.moveTo(-26, -48);
    ctx.lineTo(0, -60);
    ctx.lineTo(26, -48);
    ctx.closePath();
    fillV(ctx, '#b0502a', -60, -48);
    rim(ctx, '#b0502a', 1.4);
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(0, -30);
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#5a3a22';
    ctx.stroke();
    roundRectPath(ctx, -4, -32, 8, 7, 1.5);
    fillV(ctx, '#8a5a32', -32, -25);
    roundRectPath(ctx, -22, -20, 44, 20, 4);
    fillV(ctx, '#a09a8e', -20, 0, 0.25, -0.2);
    rim(ctx, '#a09a8e', 1.6);
    ctx.strokeStyle = alpha('#5a5448', 0.5);
    ctx.lineWidth = 1;
    for (const y of [-13, -6]) {
      ctx.beginPath();
      ctx.moveTo(-22, y);
      ctx.lineTo(22, y);
      ctx.stroke();
    }
  } else if (kind === 'stele') {
    roundRectPath(ctx, -18, -10, 36, 10, 2);
    fillV(ctx, '#8a8a80', -10, 0);
    rim(ctx, '#8a8a80', 1.4);
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-12, -48);
    ctx.quadraticCurveTo(0, -60, 12, -48);
    ctx.lineTo(12, -10);
    ctx.closePath();
    fillV(ctx, '#a8a89c', -58, -10, 0.25, -0.2);
    rim(ctx, '#a8a89c', 1.6);
    ctx.strokeStyle = alpha('#4a4a40', 0.55);
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(-6 + k * 4, -44);
      ctx.lineTo(-6 + k * 4, -16);
      ctx.stroke();
    }
  } else if (kind === 'boat') {
    ctx.beginPath();
    ctx.moveTo(-40, -16);
    ctx.quadraticCurveTo(-30, 0, 0, 0);
    ctx.quadraticCurveTo(30, 0, 42, -18);
    ctx.quadraticCurveTo(0, -10, -40, -16);
    ctx.closePath();
    fillV(ctx, '#8a5a32', -18, 0, 0.2, -0.25);
    rim(ctx, '#8a5a32', 1.6);
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.quadraticCurveTo(0, -34, 16, -12);
    ctx.closePath();
    fillV(ctx, '#c8a060', -32, -12, 0.2, -0.2);
    rim(ctx, '#c8a060', 1.4);
  } else if (kind === 'tent') {
    const main = o.main;
    const cloth = o.color || '#c8402c';
    const W = main ? 70 : 52;
    const Hh = main ? 74 : 56;
    ctx.beginPath();
    ctx.moveTo(-W, 0);
    ctx.quadraticCurveTo(-W * 0.6, -Hh * 0.5, 0, -Hh);
    ctx.quadraticCurveTo(W * 0.6, -Hh * 0.5, W, 0);
    ctx.closePath();
    fillV(ctx, '#e8dcc0', -Hh, 0, 0.15, -0.2);
    rim(ctx, '#d8c8a0', 1.8);
    // vạch màu
    ctx.save();
    ctx.clip();
    ctx.fillStyle = alpha(cloth, 0.85);
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(k * W * 0.3 - 4, 0);
      ctx.lineTo(0 - 2, -Hh);
      ctx.lineTo(0 + 2, -Hh);
      ctx.lineTo(k * W * 0.3 + 4, 0);
      ctx.closePath();
      if (k % 2 === 0) ctx.fill();
    }
    ctx.restore();
    // cửa lều
    ctx.beginPath();
    ctx.moveTo(-W * 0.28, 0);
    ctx.quadraticCurveTo(-4, -Hh * 0.4, 0, -Hh * 0.62);
    ctx.quadraticCurveTo(4, -Hh * 0.4, W * 0.28, 0);
    ctx.closePath();
    fillV(ctx, '#3a2a26', -Hh * 0.6, 0, 0.1, -0.1);
    ctx.beginPath();
    ctx.moveTo(0, -Hh);
    ctx.lineTo(0, -Hh - 14);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#6a4a2a';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -Hh - 14);
    ctx.lineTo(12, -Hh - 10);
    ctx.lineTo(0, -Hh - 6);
    ctx.fillStyle = cloth;
    ctx.fill();
  } else if (kind === 'banner') {
    const color = o.color || '#c8402c';
    const hgt = o.h || 86;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -hgt);
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#a8743a';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -hgt - 2, 2.6, 0, TAU);
    fillFlat(ctx, '#f2c24a', 1, INK);
    // lá cờ bay
    const L = 34;
    ctx.beginPath();
    ctx.moveTo(1, -hgt + 2);
    for (let i = 0; i <= 10; i++) {
      const x = (i / 10) * L;
      ctx.lineTo(1 + x, -hgt + 2 + Math.sin(t * 5 - i * 0.6) * (i / 10) * 4);
    }
    for (let i = 10; i >= 0; i--) {
      const x = (i / 10) * (L - 4);
      ctx.lineTo(1 + x, -hgt + 24 + Math.sin(t * 5 - i * 0.6) * (i / 10) * 4 + (i === 10 ? -4 : 0));
    }
    ctx.closePath();
    paint(ctx, color, { y0: -hgt, y1: -hgt + 26, line: 1.3 });
    const pale = color === '#ffffff' || color === '#f6f0e0';
    const ey = -hgt + 13 + Math.sin(t * 5 - 2.4) * 1.6;
    if (pale) {
      // cờ lau: bông lau vẽ nét
      ctx.beginPath();
      ctx.moveTo(9, ey + 7);
      ctx.quadraticCurveTo(13, ey, 20, ey - 6);
      ctx.moveTo(13, ey + 1);
      ctx.quadraticCurveTo(17, ey - 1, 21, ey + 1);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#b8a070';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(14, ey - 6);
      ctx.lineTo(19, ey);
      ctx.lineTo(14, ey + 6);
      ctx.lineTo(9, ey);
      ctx.closePath();
      ctx.fillStyle = '#f2c24a';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = alpha(INK, 0.6);
      ctx.stroke();
    }
  } else if (kind === 'fire') {
    for (const a of [-0.5, 0.5]) {
      ctx.save();
      ctx.rotate(a);
      roundRectPath(ctx, -14, -4, 28, 7, 3);
      fillV(ctx, '#7a5236', -4, 3);
      rim(ctx, '#7a5236', 1.2);
      ctx.restore();
    }
    radialGlow(ctx, 0, -14, 46, '#ffae4a', 0.32 + Math.sin(t * 9) * 0.05);
    for (let k = 0; k < 3; k++) {
      const fl = Math.sin(t * 11 + k * 2) * 2.5;
      const hh = [30, 22, 16][k] + fl;
      const w = [12, 8, 5][k];
      ctx.beginPath();
      ctx.moveTo(-w, -2);
      ctx.quadraticCurveTo(-w * 1.1, -hh * 0.5, fl * 0.6, -hh);
      ctx.quadraticCurveTo(w * 1.1, -hh * 0.5, w, -2);
      ctx.closePath();
      ctx.fillStyle = ['#e8501e', '#ffa62e', '#fff2a0'][k];
      ctx.fill();
    }
    // tàn lửa
    for (let k = 0; k < 4; k++) {
      const ph = (t * 0.8 + k * 0.25) % 1;
      ctx.fillStyle = alpha('#ffd27a', 1 - ph);
      ctx.fillRect(Math.sin(k * 3 + t * 2) * 8, -20 - ph * 40, 2, 2);
    }
  } else if (kind === 'rack') {
    ctx.fillStyle = '#7a5236';
    ctx.fillRect(-20, -34, 40, 4);
    ctx.fillRect(-20, -14, 40, 4);
    for (const x of [-18, 18]) ctx.fillRect(x - 2, -38, 4, 38);
    for (let k = 0; k < 4; k++) {
      const x = -12 + k * 8;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 2, -60);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#8a5a32';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 2, -70);
      ctx.lineTo(x + 4.5, -60);
      ctx.lineTo(x - 0.5, -60);
      ctx.closePath();
      fillFlat(ctx, '#dfe8f0', 0.9, INK);
    }
  } else if (kind === 'sign') {
    ctx.fillStyle = '#7a5236';
    roundRectPath(ctx, -2.5, -46, 5, 46, 1.5);
    paint(ctx, '#8a5a32', { y0: -46, y1: 0, line: 1.2 });
    ctx.beginPath();
    ctx.moveTo(-20, -46);
    ctx.lineTo(16, -46);
    ctx.lineTo(26, -37);
    ctx.lineTo(16, -28);
    ctx.lineTo(-20, -28);
    ctx.closePath();
    paint(ctx, '#c8945a', { y0: -46, y1: -28, line: 1.4 });
    ctx.beginPath();
    ctx.moveTo(-12, -37);
    ctx.lineTo(10, -37);
    ctx.moveTo(5, -41);
    ctx.lineTo(10, -37);
    ctx.lineTo(5, -33);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5a3a22';
    ctx.stroke();
  } else if (kind === 'chest') {
    const open = o.open;
    if (!open) radialGlow(ctx, 0, -12, 34, '#ffe08a', 0.3 + Math.sin(t * 3) * 0.1);
    roundRectPath(ctx, -15, -16, 30, 16, 2.5);
    paint(ctx, '#a0602e', { y0: -16, y1: 0, line: 1.4 });
    if (open) {
      ctx.beginPath();
      ctx.moveTo(-15, -16);
      ctx.lineTo(-12, -30);
      ctx.lineTo(18, -30);
      ctx.lineTo(15, -16);
      ctx.closePath();
      paint(ctx, '#7a4420', { y0: -30, y1: -16, line: 1.3 });
      ctx.fillStyle = '#3a2216';
      ctx.fillRect(-13, -17, 26, 3);
    } else {
      ctx.beginPath();
      ctx.moveTo(-15, -15);
      ctx.quadraticCurveTo(-15, -26, 0, -26);
      ctx.quadraticCurveTo(15, -26, 15, -15);
      ctx.closePath();
      paint(ctx, '#b8703a', { y0: -26, y1: -15, line: 1.4 });
    }
    ctx.fillStyle = '#f2c24a';
    for (const x of [-10, 7]) {
      ctx.fillRect(x, open ? -16 : -25, 3.4, open ? 16 : 25);
    }
    if (!open) {
      roundRectPath(ctx, -3.5, -18, 7, 7, 1.5);
      paint(ctx, '#f2c24a', { y0: -18, y1: -11, line: 1 });
      // lấp lánh
      const sp = (t * 1.3) % 1;
      ctx.fillStyle = alpha('#ffffff', 1 - sp);
      ctx.beginPath();
      ctx.moveTo(10, -30 - sp * 6);
      ctx.lineTo(11.5, -27 - sp * 6);
      ctx.lineTo(10, -24 - sp * 6);
      ctx.lineTo(8.5, -27 - sp * 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'fence') {
    const w = o.w || 120;
    ctx.fillStyle = '#7a5236';
    ctx.fillRect(0, -26, w, 3);
    ctx.fillRect(0, -12, w, 3);
    for (let x = 4; x < w; x += 9) {
      ctx.beginPath();
      ctx.moveTo(x - 3, 0);
      ctx.lineTo(x - 3, -34);
      ctx.lineTo(x, -40);
      ctx.lineTo(x + 3, -34);
      ctx.lineTo(x + 3, 0);
      ctx.closePath();
      fillV(ctx, '#9a6a42', -40, 0);
      rim(ctx, '#9a6a42', 1);
    }
  }
  ctx.restore();
}
export function propBox(kind, s = 1, o = {}) {
  const B = {
    rock: [-30, -30, 26, 4], bush: [-30, -34, 30, 4], reeds: [-24, -90, 26, 4], tuft: [-14, -24, 14, 4], flowers: [-14, -24, 14, 4],
    house: [-60, -86, 60, 4], hay: [-30, -62, 30, 4], well: [-28, -64, 28, 4], stele: [-20, -62, 20, 4], boat: [-44, -36, 46, 4],
    tent: o.main ? [-74, -96, 74, 4] : [-56, -76, 56, 4], banner: [-6, -(o.h || 86) - 8, 42, 4], fire: [-48, -62, 48, 6], rack: [-24, -74, 24, 4],
    sign: [-24, -50, 30, 4], chest: [-36, -50, 36, 6], fence: [-2, -44, (o.w || 120) + 2, 4],
  }[kind] || [-30, -60, 30, 4];
  return B.map((v) => v * s);
}

// ---------- mặt đất (dải tuần hoàn, mép trên ở y = 0) ----------
const GROUND = {
  grass: { lip: '#6cb04a', body: '#8a6440', deep: '#5a3e2a' },
  sand: { lip: '#e8d49a', body: '#d8b87a', deep: '#b08a58' },
  laterite: { lip: '#6aa848', body: '#b0582e', deep: '#7a3a22' },
  mud: { lip: '#5f9848', body: '#6e5236', deep: '#4a3626' },
  stone: { lip: '#a8a49a', body: '#8a8478', deep: '#5e5a52' },
};
export function paintGround(ctx, type, P, depth, seed = 1, m = MOODS.day) {
  const g = GROUND[type] || GROUND.grass;
  const rng = makeRng(seed * 13 + 5);
  const lip = mix(g.lip, m.haze, 0.08);
  ctx.fillStyle = vgrad(ctx, 0, depth, [g.body, g.deep]);
  ctx.fillRect(0, 0, P, depth);
  if (type === 'stone') {
    ctx.strokeStyle = alpha('#3a3630', 0.4);
    ctx.lineWidth = 1.4;
    for (let row = 0; row * 18 < depth; row++) {
      const y = 8 + row * 18;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(P, y);
      ctx.stroke();
      for (let x = (row % 2) * 22; x < P; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 18);
        ctx.stroke();
      }
    }
  } else {
    // vân đất
    ctx.strokeStyle = alpha(shade(g.body, -0.35), 0.35);
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) {
      const y = 22 + k * (depth / 4);
      ctx.beginPath();
      for (let x = 0; x <= P; x += 10) ctx.lineTo(x, y + Math.sin((x / P) * TAU * (2 + k) + k) * 4);
      ctx.stroke();
    }
    // sỏi đá
    for (let i = 0; i < P / 18; i++) {
      const x = rng() * P;
      const y = 16 + rng() * (depth - 20);
      const rr = 1.5 + rng() * 3.5;
      wrapX(P, x, rr, (xx) => {
        ellipsePath(ctx, xx, y, rr * 1.3, rr);
        ctx.fillStyle = alpha(shade(g.body, rng() < 0.5 ? 0.25 : -0.3), 0.7);
        ctx.fill();
      });
    }
  }
  // mép trên (cỏ / cát)
  const lipH = type === 'sand' ? 7 : 9;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  for (let x = 0; x <= P; x += 6) ctx.lineTo(x, -2 + Math.sin((x / P) * TAU * 9) * 1.2);
  for (let x = P; x >= 0; x -= 8) ctx.lineTo(x, lipH + Math.sin((x / P) * TAU * 14) * 2.5 + (Math.sin((x / P) * TAU * 31) > 0.6 ? 3 : 0));
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, -2, lipH + 4, [shade(lip, 0.2), shade(lip, -0.1)]);
  ctx.fill();
  ctx.strokeStyle = shade(lip, -0.4);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (type !== 'sand' && type !== 'stone') {
    ctx.strokeStyle = shade(lip, -0.15);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < P / 7; i++) {
      const x = rng() * P;
      const hh = 3 + rng() * 5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (rng() - 0.5) * 3, -hh);
      ctx.stroke();
    }
  }
  if (type === 'mud') {
    for (let i = 0; i < 3; i++) {
      const x = (i + 0.3 + rng() * 0.4) * (P / 3);
      ellipsePath(ctx, x, 4, 22, 3);
      ctx.fillStyle = alpha('#4a7a9a', 0.55);
      ctx.fill();
    }
  }
}

// ---------- bậc nhảy (góc trên-trái ở (0,0), rộng w, cao tới mặt đất drop) ----------
export function drawPlatform(ctx, style, w, drop, seed = 1) {
  const rng = makeRng(seed + 3);
  if (style === 'earth') {
    const inset = 5;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(w, 4);
    ctx.quadraticCurveTo(w - inset * 0.5, drop * 0.5, w - inset, drop + 4);
    ctx.lineTo(inset, drop + 4);
    ctx.quadraticCurveTo(inset * 0.5, drop * 0.5, 0, 4);
    ctx.closePath();
    fillV(ctx, '#9a7650', 0, drop, 0.1, -0.3);
    rim(ctx, '#9a7650', 1.6);
    ctx.strokeStyle = alpha('#4a3222', 0.35);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < w / 22; i++) {
      const x = 8 + rng() * (w - 16);
      const y = 16 + rng() * Math.max(10, drop - 30);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 4, y + 7);
      ctx.lineTo(x + 2, y + 13);
      ctx.stroke();
    }
    // dây leo
    for (let i = 0; i < 2; i++) {
      const x = 10 + rng() * (w - 20);
      const len = 14 + rng() * Math.min(40, drop * 0.4);
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.quadraticCurveTo(x + 4, len * 0.5, x - 2, len);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#4f8a3a';
      ctx.stroke();
      for (let k = 1; k < 4; k++) {
        ellipsePath(ctx, x + (k % 2 ? 2.5 : -1.5), (len * k) / 4, 2.6, 1.6, 0.5);
        ctx.fillStyle = '#5aa04a';
        ctx.fill();
      }
    }
    // mép cỏ
    roundRectPath(ctx, -3, -2, w + 6, 10, 5);
    fillV(ctx, '#72b44c', -2, 8, 0.2, -0.15);
    rim(ctx, '#72b44c', 1.4);
    ctx.strokeStyle = '#4f8a3a';
    ctx.lineWidth = 1.1;
    for (let x = 3; x < w; x += 5 + rng() * 5) {
      ctx.beginPath();
      ctx.moveTo(x, -1);
      ctx.lineTo(x + 1, -4 - rng() * 3);
      ctx.stroke();
    }
  } else if (style === 'stone') {
    // trụ gạch đá
    ctx.beginPath();
    ctx.rect(8, 10, w - 16, drop - 6);
    fillV(ctx, '#9a948a', 10, drop, 0.05, -0.3);
    rim(ctx, '#9a948a', 1.4);
    ctx.strokeStyle = alpha('#3a3630', 0.35);
    ctx.lineWidth = 1;
    for (let row = 0; 14 + row * 14 < drop; row++) {
      const y = 14 + row * 14;
      ctx.beginPath();
      ctx.moveTo(8, y);
      ctx.lineTo(w - 8, y);
      ctx.stroke();
      for (let x = 8 + (row % 2) * 14; x < w - 8; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 14);
        ctx.stroke();
      }
    }
    roundRectPath(ctx, -2, -1, w + 4, 13, 3);
    fillV(ctx, '#bcb6aa', -1, 12, 0.25, -0.2);
    rim(ctx, '#bcb6aa', 1.5);
    ctx.fillStyle = alpha('#ffffff', 0.25);
    ctx.fillRect(2, 1, w - 4, 2);
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 1);
      ctx.lineTo(x, 11);
      ctx.strokeStyle = alpha('#3a3630', 0.4);
      ctx.stroke();
    }
  } else {
    // gỗ / tre: sàn + cột chống
    const bamboo = style === 'bamboo';
    const posts = [6, w - 6];
    for (let x = 70; x < w - 40; x += 70) posts.push(x);
    for (const x of posts) {
      ctx.beginPath();
      ctx.rect(x - 3, 6, 6, drop);
      fillV(ctx, bamboo ? '#9ab04a' : '#7a5236', 6, drop, 0.15, -0.25);
      rim(ctx, bamboo ? '#9ab04a' : '#7a5236', 1.2);
      if (bamboo) {
        for (let y = 20; y < drop; y += 18) {
          ctx.fillStyle = '#5a7a2a';
          ctx.fillRect(x - 3, y, 6, 1.5);
        }
      }
    }
    // giằng chéo
    ctx.strokeStyle = bamboo ? '#7a9a3a' : '#6a4a2e';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < posts.length - 1; i++) {
      const a = Math.min(posts[i], posts[i + 1]);
      const b = Math.max(posts[i], posts[i + 1]);
      if (b - a < 20) continue;
      ctx.beginPath();
      ctx.moveTo(a, 12);
      ctx.lineTo(b, Math.min(drop, 12 + (b - a) * 0.8));
      ctx.stroke();
    }
    if (bamboo) {
      for (let k = 0; k < 2; k++) {
        capsulePath(ctx, -4, 2 + k * 6, w + 4, 2 + k * 6, 3.2);
        fillV(ctx, '#b4c85a', k * 6 - 1, k * 6 + 5, 0.25, -0.2);
        rim(ctx, '#b4c85a', 1.1);
      }
      for (const x of posts) {
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x - 4, 0);
        ctx.lineTo(x + 4, 10);
        ctx.moveTo(x + 4, 0);
        ctx.lineTo(x - 4, 10);
        ctx.stroke();
      }
    } else {
      roundRectPath(ctx, -4, -1, w + 8, 11, 2);
      fillV(ctx, '#b07a48', -1, 10, 0.2, -0.2);
      rim(ctx, '#b07a48', 1.4);
      ctx.strokeStyle = alpha('#5a3a22', 0.5);
      ctx.lineWidth = 1;
      for (let x = 14 + rng() * 10; x < w; x += 22 + rng() * 10) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 9);
        ctx.stroke();
      }
      ctx.fillStyle = alpha('#ffffff', 0.2);
      ctx.fillRect(0, 1, w, 2);
    }
  }
}

// ---------- cổng trại (gốc ở chân giữa, rộng w, cao h) ----------
export function drawGate(ctx, { w = 56, h = 200, open = false, color = '#c8402c', t = 0 } = {}) {
  const tw = 22;
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 + tw / 2 - 4);
    // tháp gỗ
    ctx.beginPath();
    ctx.rect(x - tw / 2, -h + 30, tw, h - 30);
    fillV(ctx, '#8a5a32', -h, 0, 0.15, -0.3);
    rim(ctx, '#8a5a32', 1.6);
    ctx.strokeStyle = alpha('#3a2216', 0.45);
    ctx.lineWidth = 1;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x - tw / 2 + (tw / 3) * k, -h + 30);
      ctx.lineTo(x - tw / 2 + (tw / 3) * k, 0);
      ctx.stroke();
    }
    // mái nhỏ
    ctx.beginPath();
    ctx.moveTo(x - tw / 2 - 8, -h + 32);
    ctx.quadraticCurveTo(x - 4, -h + 26, x, -h + 8);
    ctx.quadraticCurveTo(x + 4, -h + 26, x + tw / 2 + 8, -h + 32);
    ctx.closePath();
    fillV(ctx, '#6a3a2a', -h + 8, -h + 32, 0.2, -0.2);
    rim(ctx, '#6a3a2a', 1.4);
  }
  // xà ngang
  roundRectPath(ctx, -w / 2 - 10, -h + 44, w + 20, 12, 2);
  paint(ctx, '#7a4a2a', { y0: -h + 44, y1: -h + 56, line: 1.4 });
  roundRectPath(ctx, -14, -h + 58, 28, 16, 2);
  paint(ctx, color, { y0: -h + 58, y1: -h + 74, line: 1.2 });
  // cánh cổng
  const dh = h - 60;
  if (!open) {
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.rect(sx < 0 ? -w / 2 : 0, -dh, w / 2, dh);
      fillV(ctx, '#a0683a', -dh, 0, 0.15, -0.25);
      rim(ctx, '#a0683a', 1.4);
      ctx.fillStyle = '#5a3a22';
      for (const y of [-dh + 20, -dh / 2, -24]) ctx.fillRect(sx < 0 ? -w / 2 : 0, y, w / 2, 5);
      ctx.fillStyle = '#d8b04a';
      for (const y of [-dh + 22.5, -dh / 2 + 2.5, -21.5]) {
        for (const x of [6, 18]) {
          ctx.beginPath();
          ctx.arc(sx < 0 ? -w / 2 + x : x + 4, y, 1.5, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.beginPath();
    ctx.arc(-4, -dh / 2 + 18, 3, 0, TAU);
    ctx.arc(4, -dh / 2 + 18, 3, 0, TAU);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#d8b04a';
    ctx.stroke();
  } else {
    // cổng mở: cánh xoay vào trong (hình thang hẹp hai bên)
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      const x0 = sx * w / 2;
      ctx.moveTo(x0, 0);
      ctx.lineTo(x0, -dh);
      ctx.lineTo(x0 - sx * 10, -dh - 6);
      ctx.lineTo(x0 - sx * 10, 6);
      ctx.closePath();
      fillV(ctx, '#8a5a32', -dh, 0, 0.1, -0.3);
      rim(ctx, '#8a5a32', 1.2);
    }
  }
}

// ---------- nước & cầu (sông cắt ngang mặt đất) ----------
export function drawRiverCut(ctx, x0, x1, depth, m, t = 0) {
  ctx.beginPath();
  ctx.moveTo(x0 - 16, 0);
  ctx.quadraticCurveTo(x0 + 6, 2, x0 + 16, depth * 0.35);
  ctx.lineTo(x1 - 16, depth * 0.35);
  ctx.quadraticCurveTo(x1 - 6, 2, x1 + 16, 0);
  ctx.lineTo(x1 + 16, depth);
  ctx.lineTo(x0 - 16, depth);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, 0, depth, [mix(m.water, '#ffffff', 0.15), shade(m.water, -0.35)]);
  ctx.fill();
  ctx.strokeStyle = alpha('#ffffff', 0.55);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const y = 18 + (i % 4) * 12;
    const x = x0 + 20 + ((i * 53 + t * 18) % Math.max(20, x1 - x0 - 50));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 6, y - 2, x + 14, y);
    ctx.stroke();
  }
}
export function drawBridge(ctx, x0, x1) {
  // cầu gỗ: sàn ở y=0
  const w = x1 - x0;
  for (let x = x0 + 10; x < x1; x += 52) {
    ctx.beginPath();
    ctx.rect(x - 3, 4, 6, 60);
    fillV(ctx, '#6a4a2e', 4, 64);
    rim(ctx, '#6a4a2e', 1.2);
  }
  roundRectPath(ctx, x0 - 10, -2, w + 20, 10, 2);
  fillV(ctx, '#b07a48', -2, 8, 0.2, -0.2);
  rim(ctx, '#b07a48', 1.4);
  ctx.strokeStyle = '#7a5236';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(x0 - 6, -22);
  ctx.quadraticCurveTo((x0 + x1) / 2, -18, x1 + 6, -22);
  ctx.stroke();
  for (let x = x0; x <= x1; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, -22);
    ctx.stroke();
  }
}

// ---------- cảnh giữa (tuần hoàn, đáy ở y = H) ----------
export function paintMid(ctx, kind, mood, P, H, seed = 1) {
  const m = MOODS[mood] || MOODS.day;
  const rng = makeRng(seed * 71 + 3);
  const base = H;
  const green = mix(m.mid, m.haze, 0.25);
  const hill = (top, amp, f, ph, color) => {
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= P; x += 6) ctx.lineTo(x, top + Math.sin((x / P) * TAU * f + ph) * amp + Math.sin((x / P) * TAU * (f * 3 + 1) + ph * 2) * amp * 0.3);
    ctx.lineTo(P, base);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, top - amp, base, [shade(color, 0.08), shade(color, -0.12)]);
    ctx.fill();
  };
  const water = (y, hgt) => {
    ctx.fillStyle = vgrad(ctx, y, y + hgt, [mix(m.water, m.haze, 0.35), m.water]);
    ctx.fillRect(0, y, P, hgt);
    ctx.strokeStyle = alpha('#ffffff', 0.4);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < P / 30; i++) {
      const x = rng() * P;
      const yy = y + 4 + rng() * (hgt - 6);
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + 8 + rng() * 14, yy);
      ctx.stroke();
    }
  };
  const treeRow = (y, n, s, kinds, haze) => {
    for (let i = 0; i < n; i++) {
      const x = (i + rng() * 0.8) * (P / n);
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const sd = Math.floor(rng() * 999);
      const sc = s * (0.8 + rng() * 0.4);
      wrapX(P, x, 60 * sc, (xx) => {
        ctx.save();
        ctx.translate(xx, y);
        drawTree(ctx, kind, { s: sc, seed: sd, m: { haze: m.haze, k: 0.2 + (haze || 0) * 1.4 }, line: 0 });
        ctx.restore();
      });
    }
  };
  if (kind === 'treeline' || kind === 'forest' || kind === 'palms') {
    hill(base - H * 0.28, 10, 2, rng() * TAU, mix(green, m.far, 0.4));
    treeRow(base - H * 0.18, kind === 'forest' ? 14 : 9, 0.6, kind === 'forest' ? ['pine', 'round', 'pine'] : kind === 'palms' ? ['palm', 'round', 'palm'] : ['round', 'round', 'bamboo'], 0.28);
    hill(base - H * 0.12, 6, 3, rng() * TAU, green);
    if (kind === 'forest') treeRow(base - 6, 10, 0.75, ['pine', 'round'], 0.12);
  } else if (kind === 'rampart') {
    hill(base - H * 0.22, 8, 2, rng() * TAU, mix(green, m.far, 0.4));
    // tường thành đất & gạch
    const wy = base - H * 0.34;
    ctx.fillStyle = vgrad(ctx, wy, base, [mix('#a8987a', m.haze, 0.35), mix('#7a6a52', m.haze, 0.3)]);
    ctx.fillRect(0, wy, P, base - wy);
    ctx.fillStyle = mix('#8a7a60', m.haze, 0.35);
    for (let x = 0; x < P; x += 22) ctx.fillRect(x, wy - 9, 13, 10);
    ctx.strokeStyle = alpha('#4a4030', 0.25);
    ctx.lineWidth = 1;
    for (let y = wy + 12; y < base; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(P, y);
      ctx.stroke();
    }
    // vọng lâu
    for (let i = 0; i < 2; i++) {
      const x = (i + 0.3 + rng() * 0.4) * (P / 2);
      wrapX(P, x, 50, (xx) => {
        ctx.fillStyle = mix('#8a7a60', m.haze, 0.3);
        ctx.fillRect(xx - 22, wy - 40, 44, 40);
        ctx.beginPath();
        ctx.moveTo(xx - 36, wy - 36);
        ctx.quadraticCurveTo(xx - 16, wy - 44, xx - 10, wy - 62);
        ctx.lineTo(xx + 10, wy - 62);
        ctx.quadraticCurveTo(xx + 16, wy - 44, xx + 36, wy - 36);
        ctx.closePath();
        ctx.fillStyle = mix('#6a3a2a', m.haze, 0.3);
        ctx.fill();
        ctx.fillStyle = mix('#3a2a22', m.haze, 0.3);
        ctx.fillRect(xx - 7, wy - 30, 14, 14);
      });
    }
    treeRow(base - 2, 7, 0.55, ['round', 'pine'], 0.15);
  } else if (kind === 'paddy') {
    // ruộng bậc thang
    const rows = 5;
    for (let k = 0; k < rows; k++) {
      const y = base - H * 0.42 + k * (H * 0.42 / rows);
      const col = mix(k % 2 ? '#9ac85a' : '#b8d46a', m.haze, 0.35 - k * 0.05);
      ctx.beginPath();
      ctx.moveTo(0, base);
      for (let x = 0; x <= P; x += 8) ctx.lineTo(x, y + Math.sin((x / P) * TAU * (1 + k) + k) * 5);
      ctx.lineTo(P, base);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = alpha(shade(col, -0.35), 0.6);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const x = rng() * P;
      wrapX(P, x, 50, (xx) => {
        ctx.save();
        ctx.translate(xx, base - H * 0.3);
        ctx.scale(0.5, 0.5);
        drawProp(ctx, 'house', { seed: i });
        ctx.restore();
      });
    }
    treeRow(base - H * 0.36, 4, 0.5, ['palm', 'round'], 0.2);
  } else if (kind === 'river' || kind === 'lake' || kind === 'marsh') {
    hill(base - H * 0.3, 8, 2, rng() * TAU, mix(green, m.far, 0.45));
    treeRow(base - H * 0.26, 8, 0.5, ['round', 'bamboo', 'palm'], 0.3);
    const wy = base - H * 0.22;
    water(wy, H * 0.22);
    if (kind === 'lake') {
      for (let i = 0; i < 14; i++) {
        const x = rng() * P;
        const y = wy + 8 + rng() * (H * 0.22 - 12);
        ellipsePath(ctx, x, y, 7, 2.4);
        ctx.fillStyle = mix('#4f9a4a', m.haze, 0.2);
        ctx.fill();
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.moveTo(x - 3, y - 1);
          ctx.quadraticCurveTo(x, y - 9, x + 3, y - 1);
          ctx.fillStyle = '#f08aa8';
          ctx.fill();
        }
      }
    } else if (kind === 'marsh') {
      for (let i = 0; i < 10; i++) {
        const x = rng() * P;
        ctx.save();
        ctx.translate(x, wy + 6 + rng() * 20);
        ctx.scale(0.6, 0.6);
        drawProp(ctx, 'reeds', { seed: i });
        ctx.restore();
      }
    } else {
      for (let i = 0; i < 2; i++) {
        const x = rng() * P;
        ctx.save();
        ctx.translate(x, wy + H * 0.12);
        ctx.scale(0.55, 0.55);
        drawProp(ctx, 'boat', { seed: i });
        ctx.restore();
      }
    }
  } else if (kind === 'village') {
    hill(base - H * 0.26, 8, 2, rng() * TAU, mix(green, m.far, 0.4));
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.2 + rng() * 0.5) * (P / 4);
      wrapX(P, x, 40, (xx) => {
        ctx.save();
        ctx.translate(xx, base - H * 0.12);
        ctx.scale(0.6, 0.6);
        drawProp(ctx, 'house', { seed: i });
        ctx.restore();
      });
    }
    treeRow(base - 4, 8, 0.55, ['bamboo', 'round', 'bamboo'], 0.22);
  }
}

// ---------- ghép cảnh tĩnh: phông nền trận đấu ----------
// groundY: độ cao mặt đất (chỗ hai bên đứng). sides: hai vị trí (tỉ lệ bề ngang) đặt nhà cửa, đồ vật phía sau.
export function paintBattleBackdrop(ctx, w, h, theme, { t = 0, groundY = null, sides = [0.12, 0.88] } = {}) {
  const th = theme || { mood: 'day', far: 'hills', mid: 'treeline', ground: 'grass', trees: ['round'] };
  const m = MOODS[th.mood] || MOODS.day;
  const gy = groundY ?? h * 0.8;
  const k = Math.min(w / 360, gy / 170);
  paintSky(ctx, w, gy, th.mood, { t, seed: 3, sunX: 0.78, sunY: 0.18, clouds: 3 });
  const draw = (fn, sy, layerH) => {
    ctx.save();
    ctx.translate(0, sy);
    ctx.scale(k, k);
    fn(layerH);
    ctx.restore();
  };
  const farH = (gy * 0.62) / k;
  draw((H) => paintFar(ctx, th.far, th.mood, w / k, H, 2), gy - farH * k - gy * 0.05, farH);
  const midH = (gy * 0.45) / k;
  draw((H) => paintMid(ctx, th.mid, th.mood, w / k, H, 4), gy - midH * k, midH);
  // mặt đất
  draw(() => paintGround(ctx, th.ground, w / k + 20, (h - gy) / k + 4, 5, m), gy, 0);
  // nhà cửa, lều trại phía sau hai bên (theo vùng đất)
  const BATTLE_PROPS = {
    coast: ['house', 'hay'], river: ['house', 'hay'], citadel: ['tent', 'stele'], paddy: ['house', 'hay'], forest: ['tent', 'rack'],
    delta: ['house', 'hay'], lake: ['house', 'well'], highland: ['tent', 'rack'], village: ['house', 'well'], marsh: ['hay', 'house'],
    bridge: ['house', 'rack'], fortress: ['tent', 'rack'],
  };
  const bigs = BATTLE_PROPS[th.id] || (th.decor || []).filter((d) => ['house', 'tent', 'well', 'stele', 'hay', 'rack'].includes(d));
  if (bigs.length) {
    const r0 = makeRng(29);
    sides.forEach((sx, i) => {
      const kind = bigs[(i + Math.floor(r0() * 2)) % bigs.length];
      ctx.save();
      ctx.translate(w * sx + (i ? -1 : 1) * 18 * k, gy - 6 * k);
      ctx.scale(k * 0.9, k * 0.9);
      drawProp(ctx, kind, { s: 1, seed: 7 + i, flip: i === 1, color: '#3a78c8' });
      ctx.restore();
    });
  }
  // cây hai bên
  const rng = makeRng(17);
  for (const [x, s] of [[-0.02, 1.05], [1.02, 0.95]]) {
    ctx.save();
    ctx.translate(w * x, gy + 4);
    ctx.scale(k * s, k * s);
    drawTree(ctx, th.trees[Math.floor(rng() * th.trees.length)], { seed: Math.floor(rng() * 99) });
    ctx.restore();
  }
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.translate(w * (0.05 + rng() * 0.9), gy + 4 + rng() * (h - gy) * 0.6);
    ctx.scale(k, k);
    drawProp(ctx, i % 3 ? 'tuft' : 'flowers', { seed: i });
    ctx.restore();
  }
  // nắng xiên phủ lên cảnh, sương mỏng sát đất
  if (th.mood !== 'night') {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const lg = ctx.createRadialGradient(w * 0.78, gy * 0.18, 0, w * 0.78, gy * 0.18, Math.max(w, gy) * 1.05);
    lg.addColorStop(0, alpha(m.sun, 0.85));
    lg.addColorStop(0.55, alpha(m.sun, 0.2));
    lg.addColorStop(1, alpha('#2a1a6a', 0.5));
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  ctx.fillStyle = vgrad(ctx, gy - 46 * k, gy + 6 * k, [alpha(m.haze, 0), alpha(m.haze, 0.34), alpha(m.haze, 0)]);
  ctx.fillRect(0, gy - 46 * k, w, 52 * k);
  // cỏ lau cận cảnh, che mép hai bên cho có chiều sâu
  const r2 = makeRng(91);
  for (let i = 0; i < 14; i++) {
    const side = i % 2;
    const x = side ? w * (1 - r2() * 0.13) : w * r2() * 0.13;
    ctx.save();
    ctx.translate(x, gy + (14 + r2() * 12) * k);
    ctx.scale(k * (0.6 + r2() * 0.35) * (side ? -1 : 1), k * (0.6 + r2() * 0.35));
    drawProp(ctx, 'reeds', { seed: i, t: i });
    ctx.restore();
  }
  // viền tối ngả chàm để bàn cờ nổi lên
  ctx.fillStyle = vgrad(ctx, gy, h, [alpha('#1a1040', 0), alpha('#1a1040', 0.6), alpha('#120a30', 0.85)]);
  ctx.fillRect(0, gy, w, h - gy);
  const v = ctx.createRadialGradient(w / 2, gy * 0.6, Math.min(w, gy) * 0.45, w / 2, gy * 0.6, Math.max(w, gy) * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(24,10,56,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

// ---------- màn hình tựa: hoàng hôn trên sông, bông lau bay ----------
export function paintTitle(ctx, w, h, t = 0, part = 'all') {
  const hz = h * 0.6;
  const k = Math.min(w / 360, h / 600); // màn ngang: không phóng to theo bề ngang
  if (part !== 'front') {
    paintSky(ctx, w, hz, 'dusk', { t, seed: 9, sunX: 0.5, sunY: 0.7, clouds: 4 });
    const sr = 52 * k;
    radialGlow(ctx, w / 2, hz * 0.7, sr * 3, '#ffd88a', 0.8);
    ctx.beginPath();
    ctx.arc(w / 2, hz * 0.7, sr, 0, TAU);
    ctx.fillStyle = vgrad(ctx, hz * 0.7 - sr, hz * 0.7 + sr, ['#fffbe0', '#ffd46a', '#ff9a4a']);
    ctx.fill();
    ctx.save();
    ctx.translate(0, hz - h * 0.27);
    ctx.scale(k, k);
    paintFar(ctx, 'karst', 'dusk', w / k, (h * 0.27) / k, 6);
    ctx.restore();
    // mặt nước
    ctx.fillStyle = vgrad(ctx, hz, h, ['#f09a7a', '#a8548a', '#3a2c78']);
    ctx.fillRect(0, hz, w, h - hz);
    // núi soi bóng nước
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, hz, w, h - hz);
    ctx.clip();
    ctx.globalAlpha = 0.28;
    ctx.translate(0, hz + h * 0.16);
    ctx.scale(k, -k * 0.6);
    paintFar(ctx, 'karst', 'dusk', w / k, (h * 0.27) / k, 6);
    ctx.restore();
    if (part === 'back') return;
  }
  // phản chiếu mặt trời
  for (let i = 0; i < 14; i++) {
    const y = hz + 4 + i * i * 1.3 * k;
    if (y > h) break;
    const ww = (40 - i * 2) * k * (0.8 + 0.2 * Math.sin(t * 2 + i));
    ctx.fillStyle = alpha('#ffd08a', 0.55 - i * 0.035);
    roundRectPath(ctx, w / 2 - ww / 2 + Math.sin(t * 1.5 + i) * 6 * k, y, ww, 2.2 * k, 1.1 * k);
    ctx.fill();
  }
  // thuyền nhỏ
  ctx.save();
  ctx.translate(w * 0.28 + Math.sin(t * 0.3) * 8 * k, hz + 26 * k);
  ctx.scale(k * 0.7, k * 0.7);
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(-40, -10);
  ctx.quadraticCurveTo(0, 6, 42, -12);
  ctx.quadraticCurveTo(0, -4, -40, -10);
  ctx.fillStyle = '#2a1e2e';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4, -8);
  ctx.lineTo(6, -38);
  ctx.moveTo(-6, -10);
  ctx.quadraticCurveTo(-12, -30, -2, -46);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#2a1e2e';
  ctx.stroke();
  ctx.restore();
  // chim bay
  ctx.strokeStyle = 'rgba(40,24,40,0.75)';
  ctx.lineWidth = 1.6 * k;
  for (let i = 0; i < 5; i++) {
    const x = ((t * 14 + i * 47) % (w / k + 80)) * k - 40 * k;
    const y = h * 0.16 + Math.sin(i * 2.3) * 30 * k + Math.sin(t + i) * 4 * k;
    const f = Math.sin(t * 6 + i) * 3 * k;
    ctx.beginPath();
    ctx.moveTo(x - 7 * k, y - f);
    ctx.quadraticCurveTo(x - 3 * k, y - 4 * k, x, y);
    ctx.quadraticCurveTo(x + 3 * k, y - 4 * k, x + 7 * k, y - f);
    ctx.stroke();
  }
  // bãi lau phía trước
  const bank = h * (w > h ? 0.86 : 0.745); // màn dọc: chừa chỗ cho hai nút bên dưới
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, bank);
  for (let x = 0; x <= w; x += 10) ctx.lineTo(x, bank + Math.sin(x / w * 7) * 8 * k);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = vgrad(ctx, bank, h, ['#4a3a6a', '#1e1640']);
  ctx.fill();
  // ba tráng sĩ: màn dọc đứng thành nhóm, màn ngang dạt sang hai bên cho khỏi che tên game
  const land = w > h;
  const hs = (land ? 2.5 : 2.35) * k;
  const squad = land
    ? [['hero_thuy', 'thuy', 2, 0.085, -8, 1], ['hero_hoa', 'hoa', 0, 0.2, 6, 1], ['hero_loi', 'loi', 3, 0.83, 0, -1]]
    : [['hero_thuy', 'thuy', 2, 0.18, -22, 1], ['hero_loi', 'loi', 3, 0.8, -12, -1], ['hero_hoa', 'hoa', 0, 0.5, 8, 1]];
  const footY = land ? h * 0.93 : bank - 6 * k;
  ctx.save();
  ctx.translate(w * (land ? 0.135 : 0.335), footY);
  ctx.scale(k * 1.5, k * 1.5);
  drawProp(ctx, 'banner', { t, color: '#f6f0e0', h: 124 });
  ctx.restore();
  squad.forEach(([kind, el, look, px, dy, f], i) => {
    ctx.save();
    ctx.translate(w * px, footY + dy * k);
    ctx.scale(hs, hs);
    drawFigure(ctx, { kind, look }, el, { t: t + i * 1.3, state: 'idle', facing: f });
    ctx.restore();
  });
  const rng = makeRng(42);
  const nReeds = Math.min(60, Math.round((20 * w) / (360 * k)));
  for (let i = 0; i < nReeds; i++) {
    const x = rng() * w;
    const s = (0.55 + rng() * 0.5) * k;
    ctx.save();
    ctx.translate(x, Math.max(bank, footY) + 12 * k + rng() * 12 * k);
    ctx.scale(s, s);
    ctx.globalAlpha = 0.95;
    drawProp(ctx, 'reeds', { seed: i, t: t + i * 0.2 });
    ctx.restore();
  }
  // bông lau bay lơ lửng
  for (let i = 0; i < 12; i++) {
    const ph = (t * 0.07 + i / 12) % 1;
    const x = ((i * 97) % w) + ph * w * 0.4 - w * 0.1;
    const y = h * 0.9 - ph * h * 0.6 + Math.sin(t + i) * 10 * k;
    ctx.fillStyle = alpha('#fff4e0', 0.7 * Math.sin(ph * Math.PI));
    ctx.beginPath();
    ctx.arc(x, y, 1.6 * k, 0, TAU);
    ctx.fill();
  }
}

// ---------- doanh trại của người chơi (màn hình chính) ----------
// part: 'back' (vẽ một lần), 'front' (lửa, cờ, nhân vật: vẽ mỗi khung hình) hoặc 'all'
export function paintCamp(ctx, w, h, { t = 0, hero = null, element = 'hoa', part = 'all' } = {}) {
  const m = MOODS.dawn;
  const k = h / 200;
  const gy = h * 0.8;
  const cx = w / 2;
  const at = (x, fn) => {
    ctx.save();
    ctx.translate(x, gy + 2 * k);
    ctx.scale(k, k);
    fn();
    ctx.restore();
  };
  if (part !== 'front') {
    paintSky(ctx, w, gy, 'dawn', { t, seed: 5, sunX: 0.22, sunY: 0.3, clouds: 3 });
    const L = (fn, top) => {
      ctx.save();
      ctx.translate(0, top);
      ctx.scale(k, k);
      fn();
      ctx.restore();
    };
    L(() => paintFar(ctx, 'karst', 'dawn', w / k, (gy * 0.55) / k, 11), gy - gy * 0.55);
    L(() => paintMid(ctx, 'treeline', 'dawn', w / k, (gy * 0.3) / k, 12), gy - gy * 0.3);
    L(() => paintGround(ctx, 'grass', w / k + 10, (h - gy) / k + 4, 3, m), gy);
    at(cx + 120 * k, () => drawProp(ctx, 'tent', { main: true, color: '#c8402c' }));
    at(cx - 150 * k, () => drawProp(ctx, 'tent', { color: '#3f8a48' }));
    at(cx + 55 * k, () => drawProp(ctx, 'rack', {}));
    at(cx - 200 * k, () => drawTree(ctx, 'bamboo', { seed: 3, s: 0.9 }));
    at(cx + 220 * k, () => drawTree(ctx, 'round', { seed: 5 }));
    for (let i = 0; i < 5; i++) at(cx + (-180 + i * 90) * k, () => drawProp(ctx, i % 2 ? 'flowers' : 'tuft', { seed: i }));
  }
  if (part !== 'back') {
    at(cx - 105 * k, () => drawProp(ctx, 'banner', { t, color: '#f6f0e0', h: 110 }));
    at(cx + 5 * k, () => drawProp(ctx, 'fire', { t }));
    if (hero) at(cx - 46 * k, () => { ctx.scale(1.55, 1.55); drawFigure(ctx, { kind: hero.kind, look: hero.look }, hero.element || element, { t, state: 'idle', enh: hero.enh || 0 }); });
  }
}

// ---------- bản đồ thế giới (toạ độ chuẩn hoá 0..1, bắc ở trên) ----------
export const HOA_LU = { x: 58 / 180, y: 256 / 280 };
export const WORLD_NODES = [
  [118, 220], [106, 152], [82, 160], [124, 112], [112, 86], [66, 76], [22, 40], [46, 56], [40, 108], [126, 186], [102, 180], [70, 194],
].map(([x, y]) => ({ x: x / 180, y: y / 280 }));
const coastX = (y) => 0.8 + Math.sin(y * 6.5 + 0.6) * 0.045 + Math.sin(y * 17) * 0.015 + (y > 0.85 ? (y - 0.85) * -1.4 : 0);
const RIVERS = [
  [[-0.02, 0.1], [0.12, 0.2], [0.3, 0.3], [0.44, 0.44], [0.52, 0.5], [0.6, 0.6], [0.66, 0.72], [0.74, 0.8], [0.86, 0.84]],
  [[0.4, -0.02], [0.43, 0.12], [0.5, 0.24], [0.56, 0.36], [0.52, 0.47]],
  [[0.44, 0.44], [0.4, 0.56], [0.34, 0.66], [0.3, 0.78], [0.42, 0.88], [0.6, 0.94], [0.7, 1.02]],
];
export function paintWorld(ctx, w, h, { t = 0 } = {}) {
  const X = (x) => x * w;
  const Y = (y) => y * h;
  const s = w / 360;
  // biển
  ctx.fillStyle = vgrad(ctx, 0, h, ['#5ab0d8', '#3a8ac4', '#2a6aa8']);
  ctx.fillRect(0, 0, w, h);
  // đất liền
  const land = () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(X(coastX(0)), 0);
    for (let y = 0; y <= 1.0001; y += 0.01) ctx.lineTo(X(coastX(y)), Y(y));
    ctx.lineTo(X(0.55), h);
    ctx.lineTo(0, h);
    ctx.closePath();
  };
  // sóng ven bờ
  ctx.save();
  land();
  ctx.lineWidth = 16 * s;
  ctx.strokeStyle = alpha('#bfe8f4', 0.5);
  ctx.stroke();
  ctx.lineWidth = 7 * s;
  ctx.strokeStyle = alpha('#ffffff', 0.5);
  ctx.stroke();
  ctx.restore();
  land();
  const lg = ctx.createLinearGradient(0, 0, w, h);
  lg.addColorStop(0, '#5cb86a');
  lg.addColorStop(0.5, '#8ed45e');
  lg.addColorStop(1, '#c4e070');
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.lineWidth = 2.4 * s;
  ctx.strokeStyle = '#d8c888';
  ctx.stroke();
  ctx.save();
  land();
  ctx.clip();
  const rng = makeRng(2024);
  // ruộng lúa (mảng màu nhạt)
  for (let i = 0; i < 26; i++) {
    const x = 0.25 + rng() * 0.55;
    const y = 0.35 + rng() * 0.55;
    ctx.save();
    ctx.translate(X(x), Y(y));
    ctx.rotate((rng() - 0.5) * 0.6);
    roundRectPath(ctx, -12 * s, -7 * s, 24 * s, 14 * s, 3 * s);
    ctx.fillStyle = alpha(rng() < 0.5 ? '#d8e08a' : '#b8d870', 0.55);
    ctx.fill();
    ctx.restore();
  }
  // sông
  for (const [ri, pts] of RIVERS.entries()) {
    ctx.beginPath();
    ctx.moveTo(X(pts[0][0]), Y(pts[0][1]));
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(X(pts[i][0]), Y(pts[i][1]), X(mx), Y(my));
    }
    ctx.lineTo(X(pts[pts.length - 1][0]), Y(pts[pts.length - 1][1]));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = (ri ? 7 : 11) * s;
    ctx.strokeStyle = '#3f7fb8';
    ctx.stroke();
    ctx.lineWidth = (ri ? 4.5 : 7.5) * s;
    ctx.strokeStyle = '#6ab8e0';
    ctx.stroke();
    ctx.setLineDash([6 * s, 14 * s]);
    ctx.lineDashOffset = -t * 12 * s;
    ctx.lineWidth = 1.4 * s;
    ctx.strokeStyle = alpha('#ffffff', 0.7);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const nearNode = (x, y, r) => WORLD_NODES.some((n) => Math.hypot(n.x - x, (n.y - y) * 1.4) < r) || Math.hypot(HOA_LU.x - x, (HOA_LU.y - y) * 1.4) < r;
  // núi phía tây bắc
  const mount = (x, y, sc) => {
    ctx.save();
    ctx.translate(X(x), Y(y));
    ctx.scale(s * sc, s * sc);
    ellipsePath(ctx, 2, 0, 27, 5);
    ctx.fillStyle = alpha('#2a5a4a', 0.28);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-23, 1);
    ctx.quadraticCurveTo(-13, -8, -8, -24);
    ctx.quadraticCurveTo(-5, -28, -1, -21);
    ctx.quadraticCurveTo(4, -40, 9, -33);
    ctx.quadraticCurveTo(14, -12, 27, 1);
    ctx.quadraticCurveTo(2, 5, -23, 1);
    ctx.closePath();
    ctx.fillStyle = vgrad(ctx, -38, 2, ['#7cb4d8', '#5f9ab8', '#6cb478']);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(6, -40);
    ctx.quadraticCurveTo(3, -22, 10, -12);
    ctx.quadraticCurveTo(6, -4, 12, 4);
    ctx.lineTo(30, 4);
    ctx.lineTo(16, -40);
    ctx.moveTo(-7, -30);
    ctx.quadraticCurveTo(-9, -14, -3, 3);
    ctx.lineTo(3, 3);
    ctx.lineTo(-1, -22);
    ctx.fillStyle = alpha('#2c3a86', 0.4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-1, -22);
    ctx.quadraticCurveTo(4, -42, 13, -26);
    ctx.lineTo(9, -27);
    ctx.lineTo(6, -22);
    ctx.lineTo(3, -27);
    ctx.closePath();
    ctx.fillStyle = '#f6fbff';
    ctx.fill();
    ctx.restore();
    rim(ctx, '#5f9ab8', 1.3);
    ctx.restore();
  };
  const mounts = [];
  for (let i = 0; i < 60 && mounts.length < 16; i++) {
    const x = rng() * 0.42;
    const y = rng() * 0.5;
    if (x + y > 0.62 || nearNode(x, y, 0.08)) continue;
    mounts.push([x, y, 0.8 + rng() * 0.5]);
  }
  mounts.push([0.52, 0.08, 1.2], [0.6, 0.12, 0.9]);
  mounts.sort((a, b) => a[1] - b[1]).forEach(([x, y, sc]) => mount(x, y, sc));
  // núi đá vôi quanh Hoa Lư
  const ks = [];
  for (let i = 0; i < 60 && ks.length < 16; i++) {
    const x = 0.08 + rng() * 0.42;
    const y = 0.74 + rng() * 0.24;
    if (nearNode(x, y, 0.07)) continue;
    ks.push([x, y, i]);
  }
  ks.sort((a, b) => a[1] - b[1]).forEach(([x, y, i]) => {
    ctx.save();
    ctx.translate(X(x), Y(y));
    ctx.scale(s * 0.8, s * 0.8);
    ellipsePath(ctx, 0, 0, 15, 4);
    ctx.fillStyle = alpha('#2a5a4a', 0.3);
    ctx.fill();
    for (const [dx, sc] of [[-7, 0.7], [5, 1]]) {
      karst(ctx, dx, 0, 13 * sc, (26 + (i % 5) * 4) * sc, 0, i + dx);
      ctx.fillStyle = vgrad(ctx, -38 * sc, 0, ['#8ee06a', '#4fae6a', '#3a8a78']);
      ctx.fill();
      rim(ctx, '#4fae6a', 1.3);
      ctx.beginPath();
      ctx.ellipse(dx - 2 * sc, -20 * sc, 2.2 * sc, 8 * sc, 0.1, 0, TAU);
      ctx.fillStyle = alpha('#e8ffc0', 0.45);
      ctx.fill();
    }
    ctx.restore();
  });
  // cây rải rác
  for (let i = 0; i < 70; i++) {
    const x = rng() * 0.8;
    const y = rng();
    if (x > coastX(y) - 0.04 || nearNode(x, y, 0.07)) continue;
    ctx.beginPath();
    ctx.arc(X(x), Y(y), 3.2 * s, 0, TAU);
    ctx.fillStyle = '#4f8a3a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(X(x) - 1 * s, Y(y) - 1 * s, 1.6 * s, 0, TAU);
    ctx.fillStyle = alpha('#9ad06a', 0.8);
    ctx.fill();
  }
  ctx.restore();
  // đảo nhỏ & sóng ngoài biển
  ctx.strokeStyle = alpha('#ffffff', 0.5);
  ctx.lineWidth = 1.4 * s;
  for (let i = 0; i < 18; i++) {
    const y = rng();
    const x = coastX(y) + 0.04 + rng() * (1 - coastX(y));
    const off = Math.sin(t * 1.5 + i) * 3 * s;
    ctx.beginPath();
    ctx.moveTo(X(x) - 6 * s + off, Y(y));
    ctx.quadraticCurveTo(X(x) + off, Y(y) - 3 * s, X(x) + 6 * s + off, Y(y));
    ctx.stroke();
  }
  // khung giấy cổ
  const fr = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  fr.addColorStop(0, 'rgba(60,30,10,0)');
  fr.addColorStop(1, 'rgba(60,30,10,0.35)');
  ctx.fillStyle = fr;
  ctx.fillRect(0, 0, w, h);
  // la bàn
  ctx.save();
  ctx.translate(X(0.88), Y(0.1));
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, TAU);
  fillFlat(ctx, alpha('#f6ecd0', 0.85), 1.6, '#8a6a3a');
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(4, 0);
    ctx.lineTo(-4, 0);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#c8402c' : '#6a5a3a';
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#3a2a1a';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('B', 0, -21);
  ctx.restore();
}
