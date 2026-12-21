// Thú dữ chibi: đầu to, mắt dữ, đổ bóng hai tông cùng kiểu với nhân vật.
// Gốc toạ độ giữa các bàn chân, đầu quay sang phải (+x).
import { shade, mix, alpha } from './draw.js';
import { cel, ell, limb, poly, stroke, ribbonPath } from './people.js';

export const BEAST_KINDS = ['boar', 'tiger', 'snake'];
const BEAST_COLORS = {
  boar: { hoa: '#b0583a', thuy: '#6d7a9c', loi: '#7a5a9c' },
  tiger: { hoa: '#ff8a2e', thuy: '#dfe8f6', loi: '#c8a8f0' },
  snake: { hoa: '#e2503a', thuy: '#3a8ee0', loi: '#8a5ce0' },
};
const EYES = { hoa: '#ffc42a', thuy: '#4ad0ff', loi: '#ffe14a' };
const INKY = '#2b1526';
const CREAM = '#fff4de';

// Mắt thú: tròng sáng, con ngươi dọc, mày xếch
function eye(ctx, x, y, r, iris, st, look = 0.25) {
  if (st === 'hit') {
    stroke(ctx, [[x - r, y - r * 0.7], [x + r * 0.5, y], [x - r, y + r * 0.7]], INKY, 1.5);
    return;
  }
  if (st === 'down') {
    stroke(ctx, [[x - r, y], [x, y + r * 0.9, x + r, y]], INKY, 1.5);
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, mix(iris, '#7a2a10', 0.45));
  g.addColorStop(0.55, iris);
  g.addColorStop(1, shade(iris, 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
  ctx.beginPath();
  ctx.ellipse(x + r * look, y, r * 0.26, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fillStyle = INKY;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.4, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = INKY;
  ctx.stroke();
  stroke(ctx, [[x - r * 1.35, y - r * 1.5], [x + r * 1.25, y - r * 0.62]], INKY, r * 0.62);
}

function leg(ctx, x, y, len, ang, color, w, paw) {
  const ex = x + Math.sin(ang) * len;
  const ey = y + Math.cos(ang) * len;
  cel(ctx, limb(x, y, ex, ey - 1, w * 1.15, w), color, { sh: 1.1 });
  cel(ctx, ell(ex + 1.2, ey - 0.8, w * 1.35, w * 0.85), paw, { sh: 0.8 });
}

function boar(ctx, c, iris, st, { t, ph, moving, breathe }) {
  const swing = moving ? Math.sin(ph) * 0.6 : 0;
  const by = -17 + (moving ? -Math.abs(Math.cos(ph)) * 1.6 : breathe * 0.4);
  const dark = mix(c, '#2a1030', 0.45);
  const hoof = '#4a2c34';
  leg(ctx, -13, by + 6, 11, -swing, mix(c, '#2a1030', 0.25), 3.6, hoof);
  leg(ctx, 9, by + 6, 11, swing, mix(c, '#2a1030', 0.25), 3.6, hoof);
  stroke(ctx, [[-21, by - 3], [-29, by - 5, -26, by - 12 + Math.sin(t * 6) * 1.5]], dark, 2.6);
  // bờm gai dựng ngược dọc sống lưng
  const spikes = [[-22, by - 1]];
  for (let i = 0; i < 6; i++) {
    const x = -20 + i * 6;
    const hgt = 7 + Math.sin((i / 5) * Math.PI) * 5 + Math.sin(t * 5 + i) * 0.6;
    spikes.push([x - 3.5, by - 10 - hgt], [x + 4, by - 9]);
  }
  spikes.push([14, by]);
  cel(ctx, poly(spikes), dark, { sh: 1.4 });
  cel(ctx, ell(-3, by, 20, 13), c, { sh: 3, hi: 0.8, y0: by - 13, y1: by + 13 });
  leg(ctx, -9, by + 7, 11, swing, c, 3.9, hoof);
  leg(ctx, 13, by + 7, 10.5, -swing, c, 3.9, hoof);
  ctx.save();
  ctx.translate(17, by - 3);
  ctx.rotate(st === 'attack' ? 0.22 : st === 'hit' ? -0.2 : 0);
  cel(ctx, poly([[-9, -7], [-14, -20, -5, -19], [-1, -14, 0, -9]]), mix(c, '#2a1030', 0.2), { sh: 1 });
  cel(ctx, ell(0, 0, 14, 12.5), c, { sh: 2.4, hi: 0.8, y0: -13, y1: 13 });
  cel(ctx, poly([[-2, -10], [-3, -23, 6, -20], [10, -14, 8, -7]]), c, { sh: 1 });
  ctx.beginPath();
  poly([[0.5, -11], [0.5, -18, 5, -17], [7, -13, 6, -9]])(ctx);
  ctx.fillStyle = '#f0a090';
  ctx.fill();
  // mõm & nanh
  if (st === 'attack') cel(ctx, poly([[4, 6], [10, 14, 17, 7]]), '#8a1c34', { sh: 0 });
  cel(ctx, limb(7, 2.5, 15, 2.5, 6.4, 5.6), '#f2ac94', { sh: 1.4, hi: 0.5 });
  for (const nx of [13.4, 17.2]) { ctx.beginPath(); ctx.ellipse(nx, 1.6, 0.9, 1.6, 0, 0, Math.PI * 2); ctx.fillStyle = '#7a2a38'; ctx.fill(); }
  cel(ctx, poly([[4.5, 8], [4, -3, 11.5, -7.5], [8.5, 0, 10.5, 7.5]]), '#fffaf0', { sh: 1, line: 0.9 });
  eye(ctx, 2.6, -3.6, 3, iris, st);
  ctx.restore();
}

function tiger(ctx, c, iris, st, { t, ph, moving, breathe }) {
  const swing = moving ? Math.sin(ph) * 0.6 : 0;
  const by = -19 + (moving ? -Math.abs(Math.cos(ph)) * 1.8 : breathe * 0.4);
  const dark = c === BEAST_COLORS.tiger.thuy ? '#3a4668' : '#4a1c28';
  const far = mix(c, '#3b1c63', 0.22);
  leg(ctx, -15, by + 5, 13.5, -swing, far, 4, CREAM);
  leg(ctx, 10, by + 5, 13.5, swing, far, 4, CREAM);
  // đuôi vằn
  const tw = Math.sin(t * 3) * 3;
  const tail = [[-20, by - 2], [-38, by + 3, -35, by - 12 + tw], [-33, by - 22 + tw, -26, by - 21 + tw]];
  stroke(ctx, tail, INKY, 7);
  stroke(ctx, tail, c, 5);
  ctx.setLineDash([2.4, 4]);
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(-20, by - 2);
  ctx.quadraticCurveTo(-38, by + 3, -35, by - 12 + tw);
  ctx.quadraticCurveTo(-33, by - 22 + tw, -26, by - 21 + tw);
  ctx.lineWidth = 5;
  ctx.strokeStyle = dark;
  ctx.stroke();
  ctx.setLineDash([]);
  const body = poly([[-24, by + 1], [-26, by - 14, -8, by - 13, 6, by - 12], [18, by - 11, 20, by + 2, 15, by + 8], [2, by + 12, -14, by + 10], [-23, by + 9, -24, by + 1]]);
  cel(ctx, body, c, { sh: 2.6, hi: 0.8, y0: by - 13, y1: by + 11 });
  ctx.save();
  ctx.beginPath();
  body(ctx);
  ctx.clip();
  ctx.beginPath();
  ctx.ellipse(-2, by + 12, 20, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = CREAM;
  ctx.fill();
  ctx.fillStyle = dark;
  for (let i = 0; i < 5; i++) {
    const x = -19 + i * 7;
    ctx.beginPath();
    poly([[x - 2, by - 15], [x + 3.4, by - 6, x + 0.5, by + 2 - (i % 2) * 3], [x - 1.5, by - 6, x + 2.5, by - 15]])(ctx);
    ctx.fill();
  }
  ctx.restore();
  leg(ctx, -11, by + 6, 13, swing, c, 4.4, CREAM);
  leg(ctx, 14, by + 6, 13, -swing, c, 4.4, CREAM);
  ctx.save();
  ctx.translate(22, by - 8);
  ctx.rotate(st === 'attack' ? 0.12 : st === 'hit' ? -0.2 : 0);
  for (const ex of [-9, 7]) {
    cel(ctx, ell(ex, -11, 4.6, 4.8), c, { sh: 1 });
    ctx.beginPath();
    ctx.arc(ex + 0.4, -10.4, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffb4a4';
    ctx.fill();
  }
  // má xù
  cel(ctx, poly([[-12, 2], [-17, 6], [-12, 7], [-14, 12], [-6, 11], [10, 12], [15, 8], [13, 2]]), CREAM, { sh: 1.2 });
  cel(ctx, ell(0, 0, 15, 13), c, { sh: 2.2, hi: 0.9, y0: -13, y1: 13 });
  ctx.fillStyle = dark;
  for (const p of [[[-1, -13], [1.5, -8, 2, -5], [3.6, -8, 4, -13]], [[-8, -11], [-3.5, -8, -2.5, -5], [-4, -9, -4.5, -12.4]], [[8, -11], [6.5, -8, 6, -5.5], [9, -8, 10.5, -9.5]], [[-15, -2], [-9, -1, -8, 1], [-11, 2, -14.6, 2.2]], [[-13.5, 5], [-9, 4, -7, 5], [-9, 7, -11.6, 8]]]) {
    ctx.beginPath();
    poly(p)(ctx);
    ctx.fill();
  }
  if (st === 'attack') {
    cel(ctx, poly([[-1, 5], [4, 17, 13, 5]]), '#8a1c34', { sh: 0 });
    for (const fx of [2, 9.6]) cel(ctx, poly([[fx - 1.4, 6], [fx, 10.5], [fx + 1.4, 6]]), '#ffffff', { sh: 0, line: 0.6 });
  }
  cel(ctx, ell(2.4, 5, 5.4, 4.2), CREAM, { sh: 0.8, line: 0.6 });
  cel(ctx, ell(9, 5, 5, 4.2), CREAM, { sh: 0.8, line: 0.6 });
  if (st !== 'attack') for (const fx of [2.6, 9]) cel(ctx, poly([[fx - 1.1, 8.4], [fx, 12], [fx + 1.1, 8.4]]), '#ffffff', { sh: 0, line: 0.6 });
  cel(ctx, poly([[3.2, 0.6], [6, -0.8, 9.2, 0.6], [8.4, 3.6, 6.2, 4], [4, 3.6, 3.2, 0.6]]), '#e8506e', { sh: 0.5, hi: 0.4 });
  for (const s of [-1, 0, 1]) stroke(ctx, [[12, 5 + s], [18 + s, 4 + s * 2.6]], alpha('#ffffff', 0.85), 0.6);
  eye(ctx, -2.4, -2.6, 2.9, iris, st);
  eye(ctx, 9.4, -2.6, 2.5, iris, st, -0.1);
  ctx.restore();
}

function snake(ctx, c, iris, st, { t, ph, moving }) {
  const wave = moving ? ph : t * 2;
  const rise = st === 'attack' ? 5 : Math.sin(t * 2.2) * 1.2;
  const lean = st === 'attack' ? 5 : st === 'hit' ? -5 : Math.sin(t * 1.6) * 1.2;
  const belly = mix(c, '#fff0c0', 0.72);
  const dark = mix(c, '#24103a', 0.45);
  cel(ctx, ribbonPath(-14, -4, Math.PI, 18, 7, 1.4, wave * 0.5, 0, 4), c, { sh: 1.2 });
  // ba vòng thân cuộn, vòng dưới to hơn
  for (const [x, y, rx, ry] of [[-3, -6, 20, 6.4], [-1, -13.5, 15.5, 5.8], [1, -20, 11, 5]]) {
    const sx = x + Math.sin(wave + y) * 0.8;
    cel(ctx, ell(sx, y, rx, ry), c, { sh: 2, hi: 0.8, y0: y - ry, y1: y + ry });
    ctx.save();
    ctx.beginPath();
    ell(sx, y, rx, ry)(ctx);
    ctx.clip();
    ctx.fillStyle = dark;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      poly([[sx + i * rx * 0.42 - 3, y - ry], [sx + i * rx * 0.42, y - ry * 0.1], [sx + i * rx * 0.42 + 3, y - ry]])(ctx);
      ctx.fill();
    }
    ctx.restore();
  }
  const hx = 14 + lean;
  const hy = -33 - rise;
  // cổ bạnh như hổ mang
  cel(ctx, poly([[0, -20], [0, -32, hx - 13, hy - 5], [hx - 6, hy - 14, hx + 4, hy - 8], [hx + 8, hy + 10, 10, -18]]), c, { sh: 2, hi: 0.7 });
  ctx.save();
  ctx.beginPath();
  poly([[5, -20], [6, -28, hx - 5, hy], [hx + 3, hy - 4, hx + 4, hy], [hx + 4, hy + 10, 10, -18]])(ctx);
  ctx.fillStyle = belly;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 6; i++) stroke(ctx, [[0, -18 - i * 3], [10, -15 - i * 3, 22, -19 - i * 3]], alpha(dark, 0.4), 0.7);
  ctx.restore();
  ctx.save();
  ctx.translate(hx + 2, hy);
  ctx.rotate(st === 'hit' ? -0.3 : 0.08);
  if (st === 'attack' || Math.sin(t * 5) > 0.2) {
    stroke(ctx, [[9, 3], [14, 3 + Math.sin(t * 20)], [18, 0.5]], '#e8304a', 1.3);
    stroke(ctx, [[14, 3 + Math.sin(t * 20)], [18, 5.5]], '#e8304a', 1.3);
  }
  if (st === 'attack') {
    cel(ctx, poly([[0, 3], [5, 13, 12, 4]]), '#8a1c34', { sh: 0 });
    for (const fx of [7, 10]) cel(ctx, poly([[fx - 1, 2.5], [fx, 8], [fx + 1, 2.5]]), '#ffffff', { sh: 0, line: 0.6 });
  }
  cel(ctx, poly([[-9, -1], [-8, -10, 1, -9.5], [11, -8, 13, -1], [13, 4, 6, 5.4], [-6, 6.5, -9, -1]]), c, { sh: 1.8, hi: 0.9, y0: -10, y1: 6 });
  cel(ctx, poly([[-5, -8], [0, -13, 4, -8.6], [0, -6, -5, -8]]), '#ffd24a', { sh: 0.8, hi: 0.4 });
  ctx.beginPath();
  ctx.ellipse(10.6, -2, 0.6, 1, 0.4, 0, Math.PI * 2);
  ctx.fillStyle = INKY;
  ctx.fill();
  if (st !== 'attack') stroke(ctx, [[3, 3.4], [8, 4.4, 12.4, 1.4]], INKY, 0.9);
  eye(ctx, 3.4, -2.2, 2.8, iris, st);
  ctx.restore();
}

export function drawBeast(ctx, kind, o = {}) {
  const element = o.element || 'loi';
  const c = (BEAST_COLORS[kind] || BEAST_COLORS.boar)[element];
  const t = o.t || 0;
  const st = o.state || 'idle';
  const moving = st === 'walk' || st === 'attack';
  const ph = st === 'walk' ? (o.phase || 0) : st === 'attack' ? (o.p || 0) * Math.PI * 2 : 0;
  ctx.save();
  if (o.facing === -1) ctx.scale(-1, 1);
  if (st === 'hit') ctx.rotate(-0.08);
  if (st === 'down') { ctx.translate(0, -3); ctx.rotate(-0.12); ctx.scale(1, 0.78); }
  const pose = { t, ph, moving, breathe: Math.sin(t * 2.5) };
  (kind === 'tiger' ? tiger : kind === 'snake' ? snake : boar)(ctx, c, EYES[element], st, pose);
  ctx.restore();
}
