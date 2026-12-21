// Nhân vật chibi: đổ bóng hai tông kiểu hoạt hình, nét viền theo màu, tóc & lụa bay theo gió.
// Gốc toạ độ: giữa hai bàn chân, trục y hướng xuống, mặt quay sang phải (+x). Cao ~64 đơn vị (chưa tính mũ).
import { shade, mix, alpha, lerp, ease, radialGlow } from './draw.js';

export const SKINS = ['#ffe3cc', '#fbd0ac', '#eab486', '#cf9468'];
export const HAIRS = ['#33283f', '#6b3a2a', '#28456b', '#a8482c', '#4a4a58', '#8a6238', '#5a2f52', '#d9d3dd'];
export const ELEMENT_CLOTH = {
  hoa: { main: '#e2432f', trim: '#ffcf5c', dark: '#8c1f22', under: '#402436', glow: '#ff8a3a', iris: '#d8562a' },
  thuy: { main: '#2f84de', trim: '#e4f5ff', dark: '#1a3f86', under: '#e9f2fc', glow: '#5ac8ff', iris: '#2f8fe0' },
  loi: { main: '#6a45c8', trim: '#ffd84a', dark: '#34208a', under: '#2c2a44', glow: '#b28cff', iris: '#d8c020' },
};
const FIXED_CLOTH = {
  brown: { main: '#b07a4a', trim: '#f2dfb4', dark: '#6a4228', under: '#efe2c8', glow: '#ffd27a', iris: '#7a4a2a' },
  white: { main: '#f3ecdc', trim: '#c9a45c', dark: '#9a8a74', under: '#fffaf0', glow: '#fff3c0', iris: '#6a5a4a' },
  saffron: { main: '#f0962e', trim: '#a8431e', dark: '#a85a1a', under: '#ffe2a8', glow: '#ffd27a', iris: '#7a4a2a' },
};

// gear: đồ đội đầu · weapon: vũ khí · outfit: kiểu áo · style: kiểu tóc · mood: nét mặt
export const PEOPLE = {
  hero_hoa: { gear: 'band', weapon: 'saber', outfit: 'fighter', cloth: 'element', hero: true },
  hero_thuy: { gear: 'bun', weapon: 'staff', outfit: 'robe', cloth: 'element', hero: true, style: 'long' },
  hero_loi: { gear: 'band', weapon: 'saber', outfit: 'fighter', cloth: 'element', hero: true },
  soldier: { gear: 'helmet', weapon: 'spear', outfit: 'armor', cloth: 'element', mood: 'stern', metal: '#9c7448' },
  archer: { gear: 'band', weapon: 'bow', outfit: 'ranger', cloth: 'element', mood: 'stern' },
  officer: { gear: 'plume', weapon: 'saber', outfit: 'armor', cloth: 'element', mood: 'angry', metal: '#a9bbcd', cape: 'short' },
  lord: { gear: 'crown', weapon: 'glaive', outfit: 'armor', cloth: 'element', mood: 'angry', metal: '#e2ab3c', cape: 'long', beard: 'short' },
  villager: { gear: 'hat', weapon: null, outfit: 'tunic', cloth: 'brown' },
  elder: { gear: 'elder', weapon: 'staff', outfit: 'robe', cloth: 'white', beard: 'long', hairColor: '#f0ecf2', style: 'long' },
  monk: { gear: 'bald', weapon: null, outfit: 'robe', cloth: 'saffron' },
};

const HIP = -15;
const SHOULDER = -30.5;
const HX = 1.5;
const HY = -45.5;
const LEG = 12.6;
const ARM = 11.5;
const DEG = Math.PI / 180;
const GOLD = '#f6bd3f';

const WEAPON_BASE = {
  saber: { arm: 0.8, w: 1.12 },
  spear: { arm: 0.55, w: 0.06 },
  glaive: { arm: 0.6, w: 0.05 },
  staff: { arm: 0.55, w: 0.05 },
  bow: { arm: 1, w: 0.42 },
  none: { arm: 0.16, w: 0 },
};

export function personColors(kind, element = 'hoa', look = 0) {
  const spec = PEOPLE[kind] || PEOPLE.soldier;
  const cloth = spec.cloth === 'element' ? ELEMENT_CLOTH[element] || ELEMENT_CLOTH.hoa : FIXED_CLOTH[spec.cloth];
  const L = ((Math.floor(look) % 8) + 8) % 8;
  return {
    skin: SKINS[[0, 1, 0, 2, 1, 0, 3, 1][L]],
    hair: spec.hairColor || HAIRS[L],
    style: spec.style || ['spiky', 'swept', 'tail', 'spiky', 'swept', 'tail', 'spiky', 'tail'][L],
    cloth,
    pants: mix(cloth.under, '#2a2038', spec.hero ? 0.35 : 0.5),
    boot: spec.outfit === 'armor' ? '#4a3038' : '#5c3830',
    metal: spec.metal || GOLD,
  };
}

// ---------------- Bút vẽ ----------------
const lineOf = (c) => mix(c, '#1d0f26', 0.78);
const shadeOf = (c) => mix(c, '#3b1c63', 0.36);

// Tô một hình: màu nền, bóng đổ sắc cạnh ở phía dưới–sau, viền sáng phía trên–trước, nét viền cùng tông.
// trace(ctx) chỉ vẽ đường (bắt đầu bằng moveTo), không gọi beginPath.
export function cel(ctx, trace, color, { sh = 1.8, hi = 0, line = 0.85, y0 = null, y1 = null, dark = null } = {}) {
  ctx.beginPath();
  trace(ctx);
  if (y0 !== null) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, shade(color, 0.16));
    g.addColorStop(1, mix(color, '#4a2060', 0.14));
    ctx.fillStyle = g;
  } else ctx.fillStyle = color;
  ctx.fill();
  if (sh || hi) {
    ctx.save();
    ctx.clip();
    if (sh) {
      ctx.beginPath();
      ctx.rect(-150, -170, 300, 300);
      ctx.translate(sh * 0.85, -sh);
      trace(ctx);
      ctx.fillStyle = dark || shadeOf(color);
      ctx.fill('evenodd');
      ctx.translate(-sh * 0.85, sh);
    }
    if (hi) {
      ctx.beginPath();
      ctx.rect(-150, -170, 300, 300);
      ctx.translate(-hi * 0.8, hi);
      trace(ctx);
      ctx.fillStyle = alpha(shade(color, 0.7), 0.75);
      ctx.fill('evenodd');
    }
    ctx.restore();
  }
  if (line) {
    ctx.beginPath();
    trace(ctx);
    ctx.lineWidth = line;
    ctx.strokeStyle = lineOf(color);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}
export const ell = (x, y, rx, ry, rot = 0) => (c) => {
  c.moveTo(x + Math.cos(rot) * rx, y + Math.sin(rot) * rx);
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
};
// Viên nang thuôn: bán kính r1 ở đầu, r2 ở cuối
export const limb = (x1, y1, x2, y2, r1, r2 = r1) => (c) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  c.moveTo(x1 + Math.cos(a + Math.PI / 2) * r1, y1 + Math.sin(a + Math.PI / 2) * r1);
  c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2);
  c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
  c.closePath();
};
// Một điểm: [x,y] (đường thẳng), [cx,cy,x,y] (cong bậc 2) hoặc [a,b,c,d,x,y] (cong bậc 3)
function seg(c, p, i) {
  if (i === 0) c.moveTo(p[0], p[1]);
  else if (p.length === 2) c.lineTo(p[0], p[1]);
  else if (p.length === 4) c.quadraticCurveTo(p[0], p[1], p[2], p[3]);
  else c.bezierCurveTo(p[0], p[1], p[2], p[3], p[4], p[5]);
}
export const poly = (pts) => (c) => {
  pts.forEach((p, i) => seg(c, p, i));
  c.closePath();
};
export function stroke(ctx, pts, color, w) {
  ctx.beginPath();
  pts.forEach((p, i) => seg(ctx, p, i));
  ctx.lineWidth = w;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}
// Dải lụa / lọn tóc bay: gốc (x,y), hướng ang, dài len, rộng w0 → w1, gợn sóng theo thời gian
export function ribbonPath(x, y, ang, len, w0, w1, t, seed = 0, amp = 2.4, curl = 0) {
  const n = 7;
  const L = [];
  const R = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = ang + curl * k;
    const off = Math.sin(t * 4.2 - i * 0.85 + seed) * amp * k;
    const px = x + Math.cos(a) * len * k - Math.sin(a) * off;
    const py = y + Math.sin(a) * len * k + Math.cos(a) * off;
    const w = lerp(w0, w1, k) / 2;
    L.push([px - Math.sin(a) * w, py + Math.cos(a) * w]);
    R.push([px + Math.sin(a) * w, py - Math.cos(a) * w]);
  }
  const back = R.slice().reverse();
  const side = (c, p) => {
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    c.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
  };
  return (c) => {
    c.moveTo(L[0][0], L[0][1]);
    side(c, L);
    c.lineTo(back[0][0], back[0][1]);
    side(c, back);
    c.closePath();
  };
}
const ribbon = (ctx, color, args, o = {}) => cel(ctx, ribbonPath(...args), color, { sh: 1.1, line: 0.75, ...o });
function gem(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, shade(color, 0.35));
  g.addColorStop(1, shade(color, -0.35));
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = lineOf(color);
  ctx.stroke();
}

// ---------------- Tư thế ----------------
// o.state: idle|walk|jump|fall|attack|cast|hit|cheer|down
function poseFor(spec, o) {
  const t = o.t || 0;
  const wb = WEAPON_BASE[spec.weapon || 'none'];
  const p = {
    bob: 0, lean: 0, legF: 0.13, legB: -0.16, armF: wb.arm, armB: -0.14, w: wb.w, head: 0, squash: 0,
    eyes: 'open', mouth: 'calm', glow: 0, string: 0, handDX: 0, wind: 0, trail: 0,
  };
  const st = o.state || 'idle';
  if (st === 'idle') {
    const b = Math.sin(t * 2.3);
    p.squash = b * 0.012;
    p.bob = b * 0.25;
    p.armF += b * 0.05;
    p.armB -= b * 0.05;
    p.w += Math.sin(t * 2.3 - 0.6) * 0.03;
    p.head = Math.sin(t * 2.3 - 0.8) * 0.022;
    if ((t * 0.31) % 1 > 0.965) p.eyes = 'blink';
  } else if (st === 'walk') {
    const ph = o.phase || 0;
    const s = Math.sin(ph);
    p.legF = s * 0.72;
    p.legB = -s * 0.72;
    p.armB = -s * 0.6;
    p.armF += s * (spec.weapon ? 0.16 : 0.5);
    p.w += s * 0.06;
    p.bob = -Math.abs(Math.cos(ph)) * 2 + 1;
    p.squash = Math.cos(ph * 2) * 0.015;
    p.lean = 0.09;
    p.head = -0.03;
    p.wind = 1;
  } else if (st === 'jump') {
    p.legF = 1; p.legB = -0.3; p.armB = -0.9; p.armF += 0.5; p.lean = 0.05; p.squash = 0.04; p.wind = 0.8;
  } else if (st === 'fall') {
    p.legF = 0.4; p.legB = -0.5; p.armB = 1.9; p.armF += 0.8; p.w -= 0.2; p.squash = 0.02; p.wind = -0.8;
  } else if (st === 'attack') {
    const k = o.p || 0;
    const wpn = spec.weapon || 'none';
    p.wind = 0.7;
    if (wpn === 'saber' || wpn === 'glaive') {
      if (k < 0.32) {
        const e = ease(k / 0.32);
        p.armF = lerp(wb.arm, 2.95, e); p.w = lerp(wb.w, -1, e); p.lean = -0.16 * e; p.squash = -0.03 * e;
      } else if (k < 0.5) {
        const e = ease((k - 0.32) / 0.18);
        p.armF = lerp(2.95, 0.7, e); p.w = lerp(-1, 2.5, e); p.lean = lerp(-0.16, 0.3, e); p.squash = 0.03;
      } else {
        const e = ease((k - 0.5) / 0.5);
        p.armF = lerp(0.7, wb.arm, e); p.w = lerp(2.5, wb.w, e); p.lean = lerp(0.3, 0, e);
      }
      p.legF = 0.5; p.legB = -0.55; p.armB = -0.6;
      p.mouth = 'shout';
      if (k > 0.34 && k < 0.8) p.trail = 1 - Math.max(0, (k - 0.5) / 0.3);
    } else if (wpn === 'spear') {
      if (k < 0.35) {
        const e = ease(k / 0.35);
        p.armF = lerp(wb.arm, 0.95, e); p.w = lerp(wb.w, 1.57, e); p.handDX = -6 * e; p.lean = -0.1 * e;
      } else if (k < 0.48) {
        const e = ease((k - 0.35) / 0.13);
        p.armF = lerp(0.95, 1.62, e); p.w = 1.57; p.handDX = lerp(-6, 5, e); p.lean = lerp(-0.1, 0.26, e);
      } else {
        const e = ease((k - 0.48) / 0.52);
        p.armF = lerp(1.62, wb.arm, e); p.w = lerp(1.57, wb.w, e); p.handDX = lerp(5, 0, e); p.lean = lerp(0.26, 0, e);
      }
      p.legF = 0.5; p.legB = -0.5; p.armB = 1.1;
      p.mouth = 'shout';
    } else if (wpn === 'staff') {
      const e = k < 0.4 ? ease(k / 0.4) : k < 0.7 ? 1 : ease(1 - (k - 0.7) / 0.3);
      p.armF = lerp(wb.arm, 2.3, e); p.w = lerp(wb.w, 0.5, e); p.armB = lerp(-0.14, 1.5, e); p.glow = e; p.lean = 0.1 * e;
      p.mouth = 'shout';
    } else if (wpn === 'bow') {
      const e = k < 0.5 ? ease(k / 0.5) : ease(1 - (k - 0.5) / 0.5);
      p.armF = lerp(wb.arm, 1.57, e); p.w = lerp(wb.w, 0, e); p.armB = lerp(-0.14, 1.2, e); p.string = k < 0.5 ? e : 0; p.lean = -0.07 * e; p.legF = 0.35; p.legB = -0.4;
    } else {
      const e = k < 0.5 ? ease(k / 0.5) : ease(1 - (k - 0.5) / 0.5);
      p.armF = lerp(0.16, 1.6, e); p.armB = lerp(-0.14, 1.2, e); p.lean = 0.18 * e;
    }
  } else if (st === 'cast') {
    p.armF = 2.45 + Math.sin(t * 9) * 0.07; p.armB = 2.15; p.w = 0.12; p.glow = 0.75 + Math.sin(t * 12) * 0.25; p.mouth = 'shout';
    p.bob = -2.5 - Math.abs(Math.sin(t * 4)) * 1.5; p.legF = 0.25; p.legB = -0.35; p.wind = 0.5;
  } else if (st === 'hit') {
    p.lean = -0.3; p.armF -= 0.6; p.armB = -0.9; p.head = -0.16; p.eyes = 'shut'; p.mouth = 'ouch'; p.w -= 0.35; p.legF = 0.45; p.legB = -0.15; p.wind = -0.6;
  } else if (st === 'cheer') {
    p.armF = 2.85; p.armB = 2.7; p.w = 0.1; p.bob = -Math.abs(Math.sin(t * 6)) * 5; p.mouth = 'open'; p.eyes = 'happy'; p.squash = Math.sin(t * 12) * 0.02;
  } else if (st === 'down') {
    p.lean = 0.42; p.armF = 0.15; p.armB = 0.25; p.head = 0.26; p.eyes = 'shut'; p.mouth = 'ouch'; p.bob = 2.6; p.legF = 0.5; p.legB = -0.5;
  }
  return p;
}
const handPos = (sx, sy, a, len = ARM) => [sx + Math.sin(a) * len, sy + Math.cos(a) * len];

// ---------------- Chân, tay ----------------
function drawLeg(ctx, hx, ang, c, spec, front) {
  const ax = hx + Math.sin(ang) * LEG;
  const ay = HIP + Math.cos(ang) * LEG;
  const tint = (col) => (front ? col : mix(col, '#2a1440', 0.3));
  cel(ctx, limb(hx, HIP, lerp(hx, ax, 0.75), lerp(HIP, ay, 0.75), 4, 3.3), tint(c.pants), { sh: 1.4 });
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(-ang * 0.75);
  cel(ctx, poly([[-3.2, -5.6], [0, -6.4, 3.2, -5.6], [3.4, -2.2], [7.4, -1.8, 7.4, 1.2], [7.2, 2.6, 5.6, 2.6], [-2.6, 2.6], [-4.2, 2.4, -3.8, 0], [-3.4, -3, -3.2, -5.6]]), tint(c.boot), { sh: 1.2, hi: 0.5 });
  stroke(ctx, [[-3.6, 1.7], [1, 2.2, 7.1, 1.6]], alpha('#1d0f26', 0.45), 0.8);
  cel(ctx, poly([[-3.9, -7], [0, -8, 3.9, -7], [3.8, -4.6], [0, -5.4, -3.8, -4.6]]), tint(spec.outfit === 'armor' ? c.metal : c.cloth.trim), { sh: 0.8, line: 0.7 });
  ctx.restore();
}

function drawArm(ctx, sx, sy, ang, c, spec, front, pose) {
  const [hx, hy] = handPos(sx + (front ? pose.handDX : 0), sy, ang);
  const tint = (col) => (front ? col : mix(col, '#2a1440', 0.28));
  const at = (k) => [lerp(sx, hx, k), lerp(sy, hy, k)];
  const a = Math.atan2(hy - sy, hx - sx);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  if (spec.outfit === 'robe') {
    // tay áo thụng, vạt rủ xuống
    const [ex, ey] = at(0.86);
    const drop = 4.5;
    cel(ctx, poly([[sx - nx * 3.4, sy - ny * 3.4], [ex - nx * 4, ey - ny * 4], [ex + Math.cos(a) * 1.5, ey + Math.sin(a) * 1.5 + drop * 0.5, ex + nx * 5, ey + ny * 5 + drop], [lerp(sx, ex, 0.55) + nx * 5, lerp(sy, ey, 0.55) + ny * 5 + 1.5, sx + nx * 3.2, sy + ny * 3.2]]), tint(c.cloth.main), { sh: 1.6, hi: front ? 0.5 : 0 });
    stroke(ctx, [[ex - nx * 3.6, ey - ny * 3.6], [ex + Math.cos(a) * 1.6, ey + Math.sin(a) * 1.6 + drop * 0.5, ex + nx * 4.6, ey + ny * 4.6 + drop]], tint(c.cloth.trim), 1.7);
  } else {
    const sleeve = spec.outfit === 'fighter' ? c.skin : spec.outfit === 'armor' ? c.cloth.main : c.cloth.under;
    const [mx, my] = at(0.62);
    cel(ctx, limb(sx, sy, mx, my, 3, 2.6), tint(sleeve), { sh: 1.2 });
    if (spec.outfit === 'fighter' || spec.outfit === 'tunic') cel(ctx, limb(sx, sy, ...at(0.22), 3.5, 3.6), tint(c.cloth.main), { sh: 1.2, line: 0.75 });
    // bao cổ tay
    const [b1x, b1y] = at(0.48);
    const [b2x, b2y] = at(0.82);
    cel(ctx, limb(b1x, b1y, b2x, b2y, 3.1, 2.8), tint(spec.outfit === 'armor' ? c.metal : c.cloth.dark), { sh: 1, hi: front ? 0.45 : 0, line: 0.75 });
    const [r1x, r1y] = at(0.55);
    stroke(ctx, [[r1x - nx * 2.8, r1y - ny * 2.8], [r1x + nx * 2.8, r1y + ny * 2.8]], tint(c.cloth.trim), 1);
  }
  return [hx, hy];
}
function drawHand(ctx, hx, hy, c, front) {
  cel(ctx, ell(hx, hy, 2.75, 2.65), front ? c.skin : mix(c.skin, '#2a1440', 0.2), { sh: 0.9, line: 0.75 });
}

// ---------------- Thân ----------------
function belt(ctx, color, buckle) {
  cel(ctx, poly([[-6.6, -20.8], [0.5, -19.2, 7.4, -20.8], [7.8, -16.8], [0.5, -15, -7, -16.8]]), color, { sh: 0.9, hi: 0.4, line: 0.75 });
  if (buckle) cel(ctx, poly([[1, -19.9], [4.8, -20.2], [5.2, -16.1], [1.2, -15.8]]), GOLD, { sh: 0.7, hi: 0.5, line: 0.7 });
}
function drawSkirt(ctx, spec, c, pose, t) {
  const sway = Math.sin(t * 2.3) * 0.4 - pose.wind * 1.6;
  const main = c.cloth.main;
  if (spec.outfit === 'robe') {
    cel(ctx, poly([[-6.4, -19], [0, -18, 7.2, -19], [10.5, -10, 11.6 + sway * 0.4, -2.6], [4, -0.6, 0, -2.4], [-6, -0.4, -11.6 + sway, -2.8], [-10.4, -10, -6.4, -19]]), main, { sh: 2.4, hi: 0.5, y0: -20, y1: 0 });
    // vạt trong sáng màu ở phía trước
    cel(ctx, poly([[1.4, -18.4], [5.8, -18.8], [7.8, -10, 8.2 + sway * 0.4, -2], [4.6, -1, 2.2, -1.8], [2.6, -10, 1.4, -18.4]]), c.cloth.under, { sh: 1, line: 0.7 });
    stroke(ctx, [[-11.2 + sway, -3.9], [-6, -1.6, 0, -3.6], [1.4, -3.2, 2, -3]], c.cloth.trim, 1.5);
    stroke(ctx, [[8.6 + sway * 0.4, -3], [11.2 + sway * 0.4, -3.8]], c.cloth.trim, 1.5);
    // nếp gấp
    stroke(ctx, [[-4.5, -15], [-6.8, -9, -7.4 + sway, -4]], alpha(lineOf(main), 0.35), 0.7);
    stroke(ctx, [[-1.2, -15], [-2.2, -9, -2.2, -4]], alpha(lineOf(main), 0.35), 0.7);
    return;
  }
  // vạt sau, vạt trước
  cel(ctx, poly([[-6.6, -18], [-1, -17], [-1.8, -10, -3.4 + sway, -7.4], [-7, -6.4, -10.4 + sway, -8.2], [-9, -13, -6.6, -18]]), mix(main, '#2a1440', 0.18), { sh: 1.4 });
  cel(ctx, poly([[7.4, -18], [3.4, -17], [4.6, -11, 6 + sway * 0.6, -8.6], [8.6, -8.4, 10.6 + sway * 0.4, -10], [9.4, -14, 7.4, -18]]), mix(main, '#2a1440', 0.08), { sh: 1.2 });
  if (spec.outfit === 'armor') {
    for (const [x, w, d] of [[-7.2, 4.6, 0.6], [-2.6, 4.8, 1.6], [2.2, 4.8, 1.6], [6.6, 3.2, 0.4]]) {
      cel(ctx, poly([[x, -18.4], [x + w, -18.4], [x + w + 0.5, -11.4 + d], [x + w / 2, -9.4 + d, x - 0.3, -11.4 + d]]), c.metal, { sh: 1.1, hi: 0.5, line: 0.7 });
      stroke(ctx, [[x + 0.4, -14.6 + d * 0.5], [x + w / 2, -13.8 + d * 0.5, x + w, -14.6 + d * 0.5]], alpha(lineOf(c.metal), 0.6), 0.6);
    }
  } else {
    // vạt giữa có viền
    cel(ctx, poly([[-2.6, -17.6], [4.4, -17.6], [5.4 + sway * 0.5, -8], [1.4, -5.4, -3.2 + sway * 0.7, -7.6]]), main, { sh: 1.3, hi: 0.4 });
    stroke(ctx, [[-2.4 + sway * 0.6, -9], [1.4, -7, 4.6 + sway * 0.4, -9.4]], c.cloth.trim, 1.2);
  }
}
function drawTorso(ctx, spec, c, pose, t) {
  drawSkirt(ctx, spec, c, pose, t);
  const body = poly([[-6.4, -32.6], [0.6, -35, 7.8, -32.4], [9, -28, 7.8, -22], [7.4, -18.5], [0.5, -16.8, -6.6, -18.5], [-7.8, -25, -6.4, -32.6]]);
  cel(ctx, body, spec.outfit === 'fighter' ? c.cloth.under : c.cloth.main, { sh: 1.9, hi: 0.5 });
  if (spec.outfit === 'fighter') {
    // áo gi-lê hở ngực, viền vàng
    cel(ctx, poly([[-6.4, -32.6], [-2, -34.2], [-0.6, -27, 0.4, -18], [-6.6, -18.5], [-7.8, -25, -6.4, -32.6]]), c.cloth.main, { sh: 1.6, hi: 0.4 });
    cel(ctx, poly([[5, -33.8], [7.8, -32.4], [9, -28, 7.8, -22], [7.4, -18.5], [4.2, -17.6], [5.6, -26, 5, -33.8]]), c.cloth.main, { sh: 1.1, hi: 0.5 });
    stroke(ctx, [[-2, -34], [-0.6, -27, 0.3, -18.4]], c.cloth.trim, 1.5);
    stroke(ctx, [[5, -33.6], [5.6, -26, 4.3, -18]], c.cloth.trim, 1.4);
    stroke(ctx, [[0.6, -29.5], [2.8, -28.6, 5, -29.6]], alpha('#ffffff', 0.22), 0.9);
  } else if (spec.outfit === 'ranger') {
    // dây da chéo ngực
    stroke(ctx, [[-6, -31], [1, -26, 7.4, -19.6]], lineOf('#7a4a2c'), 3);
    stroke(ctx, [[-6, -31], [1, -26, 7.4, -19.6]], '#96603a', 2);
    gem(ctx, 1.6, -25.6, 1.5, GOLD);
  } else if (spec.outfit !== 'armor') {
    // cổ áo giao lĩnh
    cel(ctx, poly([[-0.6, -34.2], [5.4, -33.8], [4.2, -30, 3, -26.8]]), c.cloth.under, { sh: 0, line: 0.6 });
    stroke(ctx, [[5.8, -33.6], [4, -28, -0.8, -21]], c.cloth.trim, 2.2);
    stroke(ctx, [[-1.6, -34.4], [0.4, -29.6, 3, -26.4]], c.cloth.trim, 2.2);
  } else {
    // giáp vảy + hộ tâm
    const chest = poly([[-6.6, -32], [0.6, -34, 8, -31.8], [9, -27, 7.8, -21.4], [0.5, -19.4, -6.8, -21.4], [-7.8, -27, -6.6, -32]]);
    cel(ctx, chest, c.metal, { sh: 2, hi: 0.7, y0: -34, y1: -19 });
    ctx.save();
    ctx.beginPath();
    chest(ctx);
    ctx.clip();
    ctx.beginPath();
    for (let r = 0; r < 5; r++) {
      for (let i = -1; i < 7; i++) {
        const x = -8 + i * 3 + (r % 2) * 1.5;
        const y = -32 + r * 2.8;
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 1.5, y + 2.4, x + 3, y);
      }
    }
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = alpha(lineOf(c.metal), 0.42);
    ctx.stroke();
    ctx.restore();
    cel(ctx, ell(2.8, -26.8, 3.6, 3.7), GOLD, { sh: 1, hi: 0.5, line: 0.8 });
    gem(ctx, 2.8, -26.8, 1.8, c.cloth.main);
    cel(ctx, poly([[-5.4, -33.4], [0.8, -31, 7, -33.2], [7.4, -31], [0.8, -28.6, -5.8, -31.2]]), c.cloth.main, { sh: 0.8, line: 0.7 });
  }
  if (spec.outfit === 'armor') belt(ctx, '#6a3a2c', true);
  else {
    belt(ctx, c.cloth.dark, spec.hero);
    // dải thắt lưng bay
    const wd = pose.wind;
    ribbon(ctx, c.cloth.trim, [-5.2, -17.6, (112 + wd * 42) * DEG, 13, 2.6, 3.2, t, 1, 1.5]);
    ribbon(ctx, c.cloth.dark, [-4.4, -17.6, (98 + wd * 42) * DEG, 10, 2.4, 2.8, t, 2.2, 1.3]);
  }
}
function drawPauldron(ctx, spec, c, sx, sy) {
  if (spec.outfit === 'armor') {
    for (let i = 2; i >= 0; i--) {
      const y = sy + i * 2.1;
      cel(ctx, poly([[sx - 4.8, y - 2], [sx, y - 6.4, sx + 5, y - 2], [sx + 5.4, y + 1], [sx, y + 3, sx - 5.2, y + 1]]), i ? shade(c.metal, -0.06 * i) : c.metal, { sh: 1.1, hi: 0.6, line: 0.75 });
    }
    gem(ctx, sx + 0.4, sy - 1.4, 1.3, c.cloth.main);
  } else if (spec.outfit === 'fighter' && spec.hero) {
    cel(ctx, poly([[sx - 4.6, sy + 1.6], [sx - 4.4, sy - 5.4, sx + 1, sy - 5], [sx + 5.6, sy - 4, sx + 5, sy + 1.8], [sx, sy + 3.8, sx - 4.6, sy + 1.6]]), '#5a6478', { sh: 1.3, hi: 0.7 });
    stroke(ctx, [[sx - 4.4, sy + 1.2], [sx, sy + 3.2, sx + 4.8, sy + 1.4]], GOLD, 1.5);
    gem(ctx, sx + 0.6, sy - 1.4, 1.4, '#ff6a3a');
  }
}
function drawCape(ctx, spec, c, pose, t) {
  const long = spec.cape === 'long';
  const L = long ? -3 : -13;
  const w1 = Math.sin(t * 2.6) * 1.8;
  const w2 = Math.sin(t * 2.6 - 1.1) * 1.8;
  const back = pose.wind * 7;
  const col = spec.gear === 'crown' ? '#b3202c' : c.cloth.dark;
  cel(ctx, poly([[-6, -33.4], [3, -34.6], [2, -20, 1 - back * 0.2, L + 1], [-4 - back * 0.5, L - 2.4 + w2, -8 - back * 0.8, L + 1.4 + w1 * 0.5], [-13 - back, L - 2 + w1, -17 - back + w2 * 0.6, L - 0.6], [-15 - back * 0.4, -20, -6, -33.4]]), col, { sh: 2.6, y0: -34, y1: L });
  stroke(ctx, [[-7, -29], [-9 - back * 0.4, -18, -9.6 - back * 0.8, L]], alpha(lineOf(col), 0.5), 0.8);
  stroke(ctx, [[-4, -29], [-4.6 - back * 0.3, -18, -4 - back * 0.5, L - 1]], alpha(lineOf(col), 0.4), 0.8);
  if (long) stroke(ctx, [[-16.2 - back + w2 * 0.6, L - 1.8], [-13 - back, L - 3.2 + w1, -8 - back * 0.8, L + 0.2 + w1 * 0.5], [-4 - back * 0.5, L - 3.6 + w2, 0.8 - back * 0.2, L - 0.2]], GOLD, 1.3);
}

// ---------------- Đầu ----------------
// Toạ độ tương đối so với tâm đầu
const h = (x, y) => [HX + x, HY + y];
const q = (a, b, x, y) => [HX + a, HY + b, HX + x, HY + y];
const b3 = (a, b, c, d, x, y) => [HX + a, HY + b, HX + c, HY + d, HX + x, HY + y];

const face = poly([h(-11.6, -2), b3(-12.4, -12.6, -4, -14.6, 2, -14.4), b3(10.4, -14.2, 14.2, -8, 13.8, -0.6), b3(13.6, 3.6, 12.8, 6, 11, 8.4), b3(8.8, 11.2, 6.6, 12.6, 4.8, 12.4), b3(0.6, 12, -4.4, 10, -7.6, 6.8), b3(-10.2, 4, -11.4, 1.4, -11.6, -2)]);

function drawEye(ctx, x, y, rx, ry, iris, mood, pose, skin, near) {
  const INKY = '#2b1526';
  if (pose.eyes === 'shut' || pose.eyes === 'blink') {
    stroke(ctx, [[x - rx, y + 0.4], [x, y + (pose.eyes === 'shut' ? -1.4 : 1.8), x + rx, y + 0.4]], INKY, 1.35);
    if (pose.eyes === 'shut') stroke(ctx, [[x - rx * 0.8, y + 2.4], [x, y + 1.2, x + rx * 0.8, y + 2.4]], alpha(INKY, 0.5), 0.6);
    return;
  }
  if (pose.eyes === 'happy') {
    stroke(ctx, [[x - rx, y + 1.2], [x, y - 3.2, x + rx, y + 1.2]], INKY, 1.5);
    return;
  }
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.clip();
  const ix = x + rx * 0.16;
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  g.addColorStop(0, mix(iris, '#1a0a20', 0.72));
  g.addColorStop(0.5, iris);
  g.addColorStop(1, shade(iris, 0.55));
  ctx.beginPath();
  ctx.ellipse(ix, y + 0.3, rx * 0.82, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ix, y + 0.1, rx * 0.36, ry * 0.44, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1c0a1e';
  ctx.fill();
  // bóng mí trên lên lòng trắng
  ctx.fillStyle = 'rgba(60,30,80,0.28)';
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 0.55);
  // mí sụp khi nghiêm/giận, hai mí cùng dốc vào giữa
  const lid = mood === 'angry' ? 0.62 : mood === 'stern' ? 0.42 : 0;
  const dir = near ? 1 : -1;
  if (lid) {
    ctx.beginPath();
    ctx.moveTo(x - rx - 1, y - ry - 2);
    ctx.lineTo(x + rx + 1, y - ry - 2);
    ctx.lineTo(x + rx + 1, y - ry + ry * lid + dir * 0.9);
    ctx.lineTo(x - rx - 1, y - ry + ry * lid - dir * 0.9);
    ctx.closePath();
    ctx.fillStyle = mix(skin, '#c2506a', 0.34);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(ix - rx * 0.3, y - ry * 0.28 + (lid ? ry * 0.3 : 0), rx * 0.34, ry * 0.27, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(ix + rx * 0.34, y + ry * 0.48, rx * 0.18, ry * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // mi trên dày, vểnh đuôi
  const ly = y - ry + ry * lid;
  if (lid) stroke(ctx, [[x - rx - 0.5, ly - dir * 0.8 + 0.3], [x, ly - 0.35, x + rx + 0.5, ly + dir * 0.8 + 0.3]], INKY, 1.5);
  else {
    ctx.beginPath();
    ctx.moveTo(x - rx - 0.9, y - 0.4);
    ctx.quadraticCurveTo(x - rx * 0.5, y - ry - 1.5, x + rx * 0.5, y - ry - 0.5);
    ctx.quadraticCurveTo(x + rx + 0.3, y - ry + 0.6, x + rx + 0.5, y - ry * 0.25);
    ctx.quadraticCurveTo(x + rx * 0.6, y - ry + 0.7, x, y - ry + 0.5);
    ctx.quadraticCurveTo(x - rx * 0.6, y - ry + 0.6, x - rx - 0.9, y - 0.4);
    ctx.closePath();
    ctx.fillStyle = INKY;
    ctx.fill();
  }
  stroke(ctx, [[x - rx * 0.6, y + ry * 0.92], [x, y + ry + 0.25, x + rx * 0.6, y + ry * 0.92]], alpha(INKY, 0.45), 0.55);
}

function drawFace(ctx, spec, c, pose) {
  const iris = c.cloth.iris;
  const mood = spec.mood || 'calm';
  const y = HY + 2.2;
  drawEye(ctx, HX + 2.4, y, 2.75, 3.9, iris, mood, pose, c.skin, true);
  drawEye(ctx, HX + 10, y, 2.05, 3.65, iris, mood, pose, c.skin, false);
  // lông mày
  const thick = spec.gear === 'elder' ? 2 : mood === 'angry' ? 1.9 : 1.35;
  const col = spec.gear === 'elder' ? '#ffffff' : mix(c.hair, '#1d0f26', 0.45);
  const tl = pose.mouth === 'shout' ? 1.3 : mood === 'angry' ? 1.6 : mood === 'stern' ? 0.9 : -0.35;
  stroke(ctx, [[HX - 0.6, y - 5.4 - tl * 0.5], [HX + 2.4, y - 6.3, HX + 5.2, y - 5.2 + tl * 0.7]], col, thick);
  stroke(ctx, [[HX + 8, y - 5.2 + tl * 0.7], [HX + 10.2, y - 6.2, HX + 12.2, y - 5.3 - tl * 0.5]], col, thick * 0.9);
  // má hồng, mũi
  for (const [x, rx] of [[HX - 0.4, 2.3], [HX + 11.4, 1.5]]) {
    const g = ctx.createRadialGradient(x, HY + 7, 0.2, x, HY + 7, rx * 1.25);
    g.addColorStop(0, 'rgba(255,110,110,0.5)');
    g.addColorStop(1, 'rgba(255,110,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 3.4, HY + 3.6, 6.8, 6.8);
  }
  stroke(ctx, [h(7.4, 5.6), q(8, 5.9, 7.8, 6.4)], alpha(lineOf(c.skin), 0.55), 0.6);
  // miệng
  const mx = HX + 6.6;
  const my = HY + 8.8;
  const ml = '#5a2030';
  if (pose.mouth === 'shout' || pose.mouth === 'open') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(mx - 2.2, my - 1);
    ctx.quadraticCurveTo(mx, my - 1.7, mx + 1.9, my - 1);
    ctx.quadraticCurveTo(mx + 1.8, my + 2.4, mx - 0.2, my + 2.4);
    ctx.quadraticCurveTo(mx - 2.2, my + 2.2, mx - 2.2, my - 1);
    ctx.closePath();
    ctx.fillStyle = '#7c2236';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = ml;
    ctx.stroke();
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(mx - 2.4, my - 2, 5, 1.5);
    ctx.beginPath();
    ctx.ellipse(mx, my + 2.3, 1.5, 1.1, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8a90';
    ctx.fill();
    ctx.restore();
  } else if (pose.mouth === 'ouch') stroke(ctx, [[mx - 2, my + 0.5], [mx - 0.8, my - 0.6], [mx + 0.4, my + 0.5], [mx + 1.7, my - 0.5]], ml, 1);
  else if (mood === 'calm') stroke(ctx, [[mx - 1.9, my - 0.4], [mx - 0.1, my + 1.2, mx + 1.7, my - 0.7]], ml, 0.95);
  else stroke(ctx, [[mx - 1.8, my + 0.3], [mx, my - 0.5, mx + 1.6, my + 0.2]], ml, 1);
}

// Tóc phía sau đầu (vẽ trước thân)
function hairBack(ctx, spec, c, pose, t) {
  if (spec.gear === 'bald' || spec.gear === 'hood') return;
  const wd = pose.wind;
  const sway = Math.sin(t * 2.2) * 0.8;
  if (c.style === 'long') {
    cel(ctx, poly([h(2, -13), q(-12, -15, -14.6, -2), q(-17, 9, -15.6 - wd * 5 + sway, 20), q(-13.4 - wd * 5 + sway, 26, -10.8 - wd * 4 + sway, 28.6), q(-10.4 - wd * 3, 24, -8.4 - wd * 2, 22), q(-7 - wd * 2, 26, -4.6 - wd * 2 + sway, 26.4), q(-3, 16, 4, 8)]), c.hair, { sh: 2.4 });
    stroke(ctx, [h(-11.4, 4), q(-13, 13, -11.8 - wd * 4 + sway, 22)], alpha(shade(c.hair, 0.4), 0.5), 0.9);
    return;
  }
  if (c.style === 'tail') {
    // đuôi tóc cao buộc sau gáy
    const ang = (158 - wd * 14) * DEG;
    ribbon(ctx, c.hair, [HX - 9, HY - 9, ang, 21, 8, 1.2, t, 0.6, 2.6, -0.95], { sh: 1.8 });
    ribbon(ctx, mix(c.hair, '#ffffff', 0.08), [HX - 9, HY - 9, ang - 0.3, 17, 6, 1, t, 1.7, 2.2, -0.8], { sh: 1.4 });
    cel(ctx, ell(HX - 10.4, HY - 8.6, 2.4, 3.2, 0.5), c.cloth.main, { sh: 0.8 });
  }
  // khối tóc gáy xoè nhọn
  const tips = c.style === 'spiky'
    ? [[214, 17.5], [192, 21.5], [170, 23.5], [148, 24.2], [127, 23.8], [106, 22.6], [84, 20.6], [60, 18.4], [36, 16.4]]
    : [[212, 16], [188, 17.4], [164, 18], [140, 18], [116, 18.2], [92, 18], [66, 17.2], [40, 15.8]];
  const P = (a, r) => [HX + 0.4 + Math.cos(a * DEG) * r, HY - 1 - Math.sin(a * DEG) * r];
  const pts = [P(228, 12)];
  tips.forEach(([a, r], i) => {
    const s = Math.sin(t * 2.4 + i * 0.8) * 0.5;
    pts.push([...P(a + 13, r * 0.84), ...P(a + 5 + s * 1.6 + wd * 3, r)], [...P(a - 5, r * 0.8), ...P(a - 10, 14.6)]);
  });
  pts.push(P(10, 11));
  cel(ctx, poly(pts), c.hair, { sh: 2.2 });
}
// Tóc mái (vẽ sau mặt)
function hairFront(ctx, spec, c, pose, t) {
  const s = Math.sin(t * 2.2 + 0.5) * 0.35 - pose.wind * 0.5;
  let path;
  if (c.style === 'swept' || c.style === 'tail') {
    // mái rẽ lệch, chải sang trước
    path = poly([h(-13, 0), b3(-14.8, -12.4, -6, -17.6, 2.6, -16.8), b3(11.6, -16.2, 16.2, -9.4, 14.6, -0.6), q(14.8, 1.8, 13.4 + s, 4), q(13.6, -1.6, 11.4, -5.6), q(11.2, -2, 9.2 + s, 0.4), q(9, -4.4, 5.4, -8.4), q(2.6, -4, -3.6 + s, -0.4), q(-2.6, -4.2, -3.2, -7), q(-6, -3, -6.4, 2), q(-6.8, 5.4, -8.4 + s, 8), q(-10.6, 5, -11, 2.4), q(-12.2, 2, -13, 0)]);
  } else if (c.style === 'long') {
    path = poly([h(-13, 0), b3(-14.6, -12, -6, -17, 2.6, -16.2), b3(11.4, -15.8, 15.8, -9, 14.4, -0.6), q(15.4, 5, 13.4 + s, 10.5), q(12.6, 2, 11.8, -4), q(8.6, -5, 6.2, -9), q(3, -4.6, -3.4, -3.4), q(-5, 2, -5.2, 7), q(-5.4, 12, -7.6 + s, 15.5), q(-10.8, 9, -11, 3), q(-12.4, 2, -13, 0)]);
  } else {
    path = poly([h(-13, 0.6), b3(-15, -12.6, -6, -18, 2.6, -17.2), b3(11.8, -16.6, 16.4, -9.6, 14.8, -0.6), q(15, 2.4, 13.2 + s, 4.8), q(13.2, -1, 11, -5.8), q(10.8, -1.6, 8 + s, 0.8), q(8.2, -4, 5.8, -7.4), q(4.6, -2, 0.4 + s, 0.8), q(1.4, -4, -0.4, -7.2), q(-2.4, -2, -6.2 + s, 1.4), q(-5.6, -1.6, -6.2, -3.4), q(-7.2, 2, -7, 5), q(-7.2, 7, -8.8 + s, 9.4), q(-11, 5.6, -11, 2.8), q(-12.4, 2.4, -13, 0.6)]);
  }
  // bóng tóc mái đổ lên trán
  ctx.save();
  ctx.beginPath();
  face(ctx);
  ctx.clip();
  ctx.translate(0.4, 1.7);
  ctx.beginPath();
  path(ctx);
  ctx.fillStyle = alpha(mix(c.skin, '#8a3a6a', 0.42), 0.6);
  ctx.fill();
  ctx.restore();
  cel(ctx, path, c.hair, { sh: 1.7 });
  // vệt bóng răng cưa vòng theo đỉnh đầu
  ctx.save();
  ctx.beginPath();
  path(ctx);
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(...h(-10.5, -7.5));
  ctx.quadraticCurveTo(...h(0, -15.4), ...h(13.4, -8.6));
  for (const [x, y] of [[11.4, -9], [10.6, -6.4], [8.4, -10], [7, -7.2], [4.6, -10.8], [2.6, -7.8], [0.4, -10.6], [-2, -7.4], [-4.2, -9.4], [-6.6, -6], [-8, -7.4]]) ctx.lineTo(...h(x, y));
  ctx.closePath();
  ctx.fillStyle = alpha(mix(shade(c.hair, 0.5), '#ffe9d0', 0.35), 0.62);
  ctx.fill();
  ctx.restore();
}

function drawHead(ctx, spec, c, pose, t) {
  ctx.save();
  ctx.translate(HX, HY + 11);
  ctx.rotate(pose.head);
  ctx.translate(-HX, -HY - 11);
  const gear = spec.gear;
  const ruddy = mix(c.skin, '#c2506a', 0.34);
  if (gear === 'hood') {
    cel(ctx, poly([h(-4, 13.6), q(-17.5, 11, -17, -3), q(-16.4, -17, -2, -19.6), q(-9, -24, -12.6, -23), q(-2, -27, 6, -18.6), q(16.8, -14, 16.6, -1), q(15, 8, 6, 13)]), c.cloth.dark, { sh: 2 });
  }
  cel(ctx, face, c.skin, { sh: 1.5, dark: ruddy });
  if (gear !== 'hood') {
    cel(ctx, ell(HX - 6.6, HY + 3.2, 2.3, 3.2, -0.1), c.skin, { sh: 0.9, dark: ruddy, line: 0.75 });
    stroke(ctx, [h(-7.2, 2), q(-5.6, 2.6, -6.6, 4.6)], alpha(lineOf(c.skin), 0.6), 0.6);
  }
  drawFace(ctx, spec, c, pose);
  if (spec.beard === 'long') {
    cel(ctx, poly([h(0, 9.6), q(3, 11, 5, 10.8), q(8, 11.2, 11.6, 8.6), q(13.4, 17, 9.4 + Math.sin(t * 2) * 0.7, 27), q(3, 20, 0, 9.6)]), '#f7f3fa', { sh: 1.6 });
    stroke(ctx, [h(6, 14), q(8, 19, 8.8, 24)], 'rgba(120,100,150,0.35)', 0.7);
  } else if (spec.beard === 'short') {
    cel(ctx, poly([h(1.4, 9.4), q(4, 11.4, 6.4, 10.8), q(9, 11.2, 11, 8.8), q(10, 14, 6.4, 18), q(2.6, 14, 1.4, 9.4)]), c.hair, { sh: 1.1 });
    stroke(ctx, [h(2.8, 8), q(5, 6.4, 6.6, 7.2), q(8.4, 6.4, 10.2, 7.6)], mix(c.hair, '#1d0f26', 0.3), 1.3);
  }
  if (gear !== 'bald') hairFront(ctx, spec, c, pose, t);
  else {
    ctx.beginPath();
    ctx.ellipse(HX + 5, HY - 9, 4.6, 2.2, 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
    ctx.fillStyle = alpha(lineOf(c.skin), 0.6);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(HX + 6.4 + i * 2, HY - 6.6, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (GEAR[gear]) GEAR[gear](ctx, spec, c, pose.wind, t);
  ctx.restore();
}

const GEAR = {
  band(ctx, spec, c, wd, t) {
    const col = spec.hero ? '#e8352c' : c.cloth.main;
    const a = (172 - wd * 4) * DEG;
    ribbon(ctx, mix(col, '#2a1440', 0.2), [HX - 12, HY - 5, a - 0.24, 20, 3.6, 4.4, t, 0.9, 3, -0.35]);
    ribbon(ctx, col, [HX - 12, HY - 5, a - 0.5, 16, 3.4, 4.2, t, 2.1, 3, -0.3]);
    cel(ctx, poly([h(-12.6, -7.4), q(1, -13.4, 14.8, -6.6), h(14.8, -2.8), q(1, -9.2, -12.9, -3.2)]), col, { sh: 0.9, hi: 0.5 });
    if (spec.hero) {
      cel(ctx, poly([h(4.4, -11.2), h(11.4, -9.4), h(11.2, -4.8), h(4.2, -6.4)]), '#dfe6f2', { sh: 0.9, hi: 0.5, line: 0.75 });
      // hoạ tiết ngọn lửa
      stroke(ctx, [h(7.4, -6.6), q(5.6, -8.2, 7.6, -10), q(8, -8.6, 9, -8.4), q(9.4, -7, 8.2, -6.4)], '#e8352c', 0.95);
    }
    cel(ctx, ell(HX - 12.4, HY - 5.2, 1.9, 2.3), col, { sh: 0.6, line: 0.7 });
  },
  bun(ctx, spec, c, wd, t) {
    cel(ctx, poly([h(-7.4, -13.4), q(-12, -20, -6.4, -24.4), q(-1, -27, 1.4, -21.8), q(2.4, -17.4, -0.6, -14.8)]), c.hair, { sh: 1.4 });
    ribbon(ctx, c.cloth.main, [HX - 5, HY - 15, (164 - wd * 5) * DEG, 19, 2.6, 3.2, t, 0.4, 2.6, -0.5]);
    ribbon(ctx, c.cloth.trim, [HX - 5, HY - 15, (150 - wd * 5) * DEG, 16, 2.4, 2.8, t, 1.6, 2.4, -0.5]);
    cel(ctx, poly([h(-8.6, -13.6), q(-3.4, -17.4, 2.2, -15.4), h(2, -12.6), q(-3.4, -14.2, -8, -10.8)]), GOLD, { sh: 0.8, hi: 0.5, line: 0.75 });
    stroke(ctx, [h(-12, -19.4), h(7, -15.8)], lineOf(GOLD), 2.1);
    stroke(ctx, [h(-12, -19.4), h(7, -15.8)], GOLD, 1.2);
    gem(ctx, HX + 7.6, HY - 15.6, 1.9, '#4ad0c0');
  },
  elder(ctx, spec, c) {
    cel(ctx, ell(HX - 3, HY - 18, 5, 4.8), c.hair, { sh: 1.4 });
    stroke(ctx, [h(-11, -20.4), h(5, -15.6)], '#5a3a22', 2.2);
    stroke(ctx, [h(-11, -20.4), h(5, -15.6)], '#b98a4a', 1.2);
  },
  hood(ctx, spec, c, wd, t) {
    // vành mũ trùm ôm quanh mặt, viền vàng
    cel(ctx, poly([h(-8, 10.4), q(-16.4, 4, -14.6, -6), q(-12.4, -18.4, 1.4, -19.2), q(14.4, -19, 17, -7), q(17.4, -1, 15.6, 4), q(15.4, -4.6, 11.6, -9.2), q(5, -13.6, -2.6, -11.2), q(-10, -8, -10, 0), q(-10, 6, -8, 10.4)]), c.cloth.main, { sh: 1.9, hi: 0.6 });
    stroke(ctx, [h(-8.4, 9), q(-10.8, 4, -10, -1), q(-9, -8.6, -2.2, -11.4), q(5, -13.8, 11.8, -9), q(15, -5, 15.6, 2)], c.cloth.trim, 1.4);
    // lông vũ cài mũ
    cel(ctx, poly([h(-9, -11), q(-18, -17, -21 + Math.sin(t * 2.6) * 0.8, -27), q(-11, -23, -7.4, -13)]), '#fdfdf6', { sh: 1.2 });
    stroke(ctx, [h(-8.6, -12), q(-14, -18, -19, -24.6)], 'rgba(90,120,90,0.6)', 0.7);
    gem(ctx, HX - 8.2, HY - 11.6, 1.8, '#f0b83a');
  },
  helmet(ctx, spec, c, wd, t) {
    // nón dấu của lính: chóp tre, vành vải màu, tua đỏ
    ribbon(ctx, '#e23a30', [HX + 1, HY - 25, (176 - wd * 6) * DEG, 13, 2.6, 4, t, 0.3, 2.2, -0.9]);
    cel(ctx, poly([h(-17.4, -5.4), q(0, -1.2, 19.4, -6), q(10, -13.6, 2.6, -24), q(1.2, -25, -0.4, -24), q(-7, -13, -17.4, -5.4)]), '#d9a55c', { sh: 2.4, hi: 0.6 });
    for (const k of [0.36, 0.62, 0.84]) stroke(ctx, [h(-17.4 * k + (1 - k), -24 + 18.6 * k), q(1, -24 + 23 * k, 19.4 * k + (1 - k), -24 + 18 * k)], alpha('#7a4a1e', 0.5), 0.7);
    stroke(ctx, [h(-17.2, -5.6), q(0, -1.4, 19.2, -6.2)], lineOf(c.cloth.main), 3);
    stroke(ctx, [h(-17.2, -5.6), q(0, -1.4, 19.2, -6.2)], c.cloth.main, 1.8);
    cel(ctx, poly([h(-2, -21.6), q(1, -20.6, 4.2, -21.6), q(2.4, -24.6, 1.4, -28), q(0, -24.6, -2, -21.6)]), GOLD, { sh: 0.7, hi: 0.4, line: 0.75 });
    stroke(ctx, [h(-7, -3), q(-6, 8, 3.4, 12.6)], alpha('#7a2a22', 0.85), 0.9);
  },
  plume(ctx, spec, c, wd, t) {
    ribbon(ctx, '#e8352c', [HX + 1, HY - 21, (196 - wd * 8) * DEG, 22, 5, 1.6, t, 0.2, 2.6, -1.35], { sh: 1.6 });
    ribbon(ctx, '#ff6a4a', [HX + 1, HY - 21, (204 - wd * 8) * DEG, 17, 3.6, 1.2, t, 1.1, 2.4, -1.3], { sh: 1 });
    cel(ctx, poly([h(-13.8, -2), b3(-15.4, -14, -6.4, -19.6, 2, -19.4), b3(12, -19, 17, -11, 15.4, -2.6), q(9, -8, 1, -7.6), q(-7, -7.4, -13.8, -2)]), c.metal, { sh: 2, hi: 0.8, y0: HY - 20, y1: HY - 2 });
    cel(ctx, poly([h(-13.6, -3), q(-9.4, -1, -7.6, 1), q(-6.4, 6, -8.6, 10.4), q(-13, 8, -13.6, -3)]), c.metal, { sh: 1.4, hi: 0.5 });
    cel(ctx, poly([h(-14, -4.6), q(1, -11.6, 15.8, -5.2), h(15.6, -1.6), q(1, -7.6, -13.8, -1)]), GOLD, { sh: 0.9, hi: 0.5 });
    cel(ctx, poly([h(5, -14.4), h(8.6, -9.2), h(5.4, -5), h(2, -9)]), GOLD, { sh: 0.9, hi: 0.5 });
    gem(ctx, HX + 5.2, HY - 9.3, 1.6, c.cloth.main);
    cel(ctx, ell(HX + 1.4, HY - 20.4, 2.4, 2.1), GOLD, { sh: 0.7, line: 0.75 });
  },
  crown(ctx, spec, c, wd, t) {
    // mũ trụ chủ tướng: sừng vàng, phù điêu trán nạm ngọc, tua đỏ
    const DARK = '#3a2c48';
    ribbon(ctx, '#c3202c', [HX - 2, HY - 24, (190 - wd * 8) * DEG, 26, 6, 2, t, 0.2, 3, -1.3], { sh: 1.8 });
    cel(ctx, poly([h(-4, -16), q(-12, -20, -13.6, -31), q(-5.6, -27, 2, -17.6)]), mix(GOLD, '#5a2a10', 0.28), { sh: 1.4 });
    cel(ctx, poly([h(-13.8, -1.6), b3(-15.4, -14, -7, -20.4, 2, -20), b3(12, -19.8, 17.2, -11.6, 15.4, -2.4), q(9, -8.4, 1, -7.8), q(-7, -7.4, -13.8, -1.6)]), DARK, { sh: 2, hi: 0.9 });
    cel(ctx, poly([h(-13.6, -3), q(-9, -1, -7.4, 1.6), q(-6.4, 7, -9.4, 12), q(-14, 8, -13.6, -3)]), DARK, { sh: 1.3, hi: 0.6 });
    stroke(ctx, [h(-13, -1.4), q(-8.8, 0.6, -7.8, 2.6), q(-6.8, 7, -9.2, 11)], GOLD, 1.1);
    cel(ctx, poly([h(-14.2, -4.8), q(1, -12, 16, -5.4), h(15.8, -1.4), q(1, -7.8, -14, -0.8)]), GOLD, { sh: 1, hi: 0.6 });
    cel(ctx, poly([h(5.4, -24), q(7.2, -19, 11.6, -17.6), q(11, -12, 9.8, -9), h(5.8, -4.4), q(2, -8, 1.2, -11.6), q(0, -16, 0.4, -18), q(4.4, -19.4, 5.4, -24)]), GOLD, { sh: 1.3, hi: 0.7 });
    gem(ctx, HX + 5.8, HY - 12.4, 2.5, '#ff3a3a');
    cel(ctx, poly([h(10, -15), q(18, -17, 21.6, -27), q(13, -25, 6.6, -18.6)]), GOLD, { sh: 1.3, hi: 0.5 });
  },
  hat(ctx) {
    // nón lá
    stroke(ctx, [h(-7, -4), q(-5, 9, 4, 13)], alpha('#b0554a', 0.9), 0.9);
    cel(ctx, poly([h(-20, -3.4), q(0, 2, 22, -4), q(12, -12, 2, -24), q(-8, -12, -20, -3.4)]), '#f0d896', { sh: 2.8, hi: 0.7 });
    for (const k of [0.28, 0.46, 0.64, 0.82]) stroke(ctx, [h(-20 * k + 2 * (1 - k), -24 + 20.6 * k), q(1.5, -24 + 25.4 * k, 22 * k + 2 * (1 - k), -24 + 20 * k)], alpha('#a8823e', 0.55), 0.65);
    for (const x of [-11, -4, 5, 13]) stroke(ctx, [h(2, -23.4), q(2 + x * 0.6, -13, x * 1.02, -1.8 - Math.abs(x) * 0.08)], alpha('#a8823e', 0.35), 0.55);
  },
};

// ---------------- Vũ khí (gốc toạ độ ở chỗ cầm, mũi hướng -y) ----------------
function blade(ctx, trace, x0, x1, edge = '#e6f0fb') {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, '#8fa6c4');
  g.addColorStop(0.42, '#c9d8ea');
  g.addColorStop(0.5, '#ffffff');
  g.addColorStop(1, edge);
  ctx.beginPath();
  trace(ctx);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = '#34405e';
  ctx.lineJoin = 'round';
  ctx.stroke();
}
function drawWeapon(ctx, kind, pose, c, spec) {
  const t = pose.t;
  const cloth = c.cloth;
  if (kind === 'saber') {
    const big = spec.hero ? 1.14 : 1;
    ctx.save();
    ctx.scale(big, big);
    ribbon(ctx, '#e8352c', [0, 8.6, 95 * DEG, 8, 1.8, 3, t, 0.5, 1.8]);
    cel(ctx, limb(0, 7.4, 0, -2, 1.5), '#7a2a2c', { sh: 0.7, line: 0.7 });
    for (const y of [5.4, 2.8, 0.2]) stroke(ctx, [[-1.4, y], [1.4, y - 1.2]], alpha(GOLD, 0.8), 0.7);
    cel(ctx, ell(0, 8.4, 2, 1.8), GOLD, { sh: 0.6, line: 0.7 });
    blade(ctx, poly([[-2, -4], [-2.6, -17, -1.8, -25], [-0.6, -33.4, 5.4, -38.6], [6.4, -31, 5.2, -24], [4.4, -14, 2.8, -4]]), -2.6, 6, shade(cloth.glow, 0.72));
    stroke(ctx, [[-0.4, -6], [-0.8, -18, 0.4, -27]], 'rgba(90,110,150,0.6)', 0.8);
    cel(ctx, poly([[-5.4, -3.2], [-3, -5.8, 0.4, -5.4], [3.6, -5.8, 6, -3], [3, -1, 0.4, -1.6], [-3, -1, -5.4, -3.2]]), GOLD, { sh: 0.9, hi: 0.5, line: 0.75 });
    gem(ctx, 0.4, -3.5, 1.2, cloth.main);
    ctx.restore();
  } else if (kind === 'spear' || kind === 'glaive') {
    cel(ctx, limb(0, 26, 0, -36, 1.3), kind === 'glaive' ? '#8c2430' : '#9a6438', { sh: 0.7, line: 0.75 });
    cel(ctx, limb(0, 26, 0, 23, 1.7), GOLD, { sh: 0.5, line: 0.7 });
    ribbon(ctx, '#e8352c', [0, -34.6, 118 * DEG, 10, 3, 4.6, t, 0.7, 2]);
    ribbon(ctx, '#ff6a4a', [0, -34.6, 100 * DEG, 8, 2.4, 3.6, t, 1.9, 1.7]);
    if (kind === 'spear') {
      blade(ctx, poly([[0, -53], [4.6, -45, 2, -37], [-2, -37], [-4.6, -45, 0, -53]]), -4, 4);
      stroke(ctx, [[0, -50], [0, -38.6]], 'rgba(80,100,140,0.55)', 0.7);
    } else {
      blade(ctx, poly([[-1.8, -36], [-2.4, -50], [-1, -58, 4, -63], [14.6, -62, 13.4, -50], [12, -42, 5, -38.4], [3, -37, 1.8, -36]]), -3, 14, shade(cloth.glow, 0.7));
      stroke(ctx, [[1, -39], [1.4, -50, 5.6, -58]], 'rgba(90,110,150,0.6)', 0.9);
      cel(ctx, poly([[-2.4, -46], [-8, -47, -9.4, -53], [-5.6, -51, -2.4, -51.6]]), GOLD, { sh: 0.7, line: 0.75 });
    }
    cel(ctx, poly([[-3.4, -34.6], [0, -33, 3.4, -34.6], [2.6, -38.4], [0, -37.4, -2.6, -38.4]]), GOLD, { sh: 0.7, hi: 0.4, line: 0.75 });
  } else if (kind === 'staff') {
    cel(ctx, limb(0, 24, 0, -28, 1.35), spec.hero ? '#5a7cc0' : '#8a5a34', { sh: 0.7, line: 0.75 });
    for (const y of [20, -6, -24]) cel(ctx, limb(-1, y, 1, y, 1.3), GOLD, { sh: 0.4, line: 0.6 });
    // vành trăng ôm ngọc
    cel(ctx, (k) => {
      k.moveTo(Math.cos(0.75 * Math.PI) * 8.4, -37 - Math.sin(0.75 * Math.PI) * 8.4);
      k.arc(0, -37, 8.4, 1.25 * Math.PI, 1.75 * Math.PI, true);
      k.arc(0, -38.8, 6.4, 1.8 * Math.PI, 1.2 * Math.PI);
      k.closePath();
    }, GOLD, { sh: 1, hi: 0.5, line: 0.8 });
    cel(ctx, poly([[-2.6, -27.4], [2.6, -27.4], [1.8, -31, 0, -32], [-1.8, -31, -2.6, -27.4]]), GOLD, { sh: 0.6, line: 0.7 });
    radialGlow(ctx, 0, -38, 10 + pose.glow * 10 + Math.sin(t * 3), cloth.glow, 0.42 + pose.glow * 0.4);
    gem(ctx, 0, -38 + Math.sin(t * 2.4) * 0.6, 4, cloth.glow);
    ribbon(ctx, cloth.trim, [-6.6, -31, 100 * DEG, 10, 1.8, 2.4, t, 0.8, 1.8]);
    ribbon(ctx, cloth.main, [6.6, -31, 84 * DEG, 8, 1.8, 2.4, t, 2, 1.6]);
  } else if (kind === 'bow') {
    const pull = pose.string * 9;
    stroke(ctx, [[-3, -20.5], [-3 - pull, 0], [-3, 20.5]], 'rgba(255,255,255,0.95)', 0.7);
    if (pose.string > 0.05) {
      stroke(ctx, [[-3 - pull, 0], [15, 0]], '#7a4a2a', 1.3);
      blade(ctx, poly([[19.5, 0], [14, -2.6], [15.2, 0], [14, 2.6]]), 13, 20);
      radialGlow(ctx, 17, 0, 7 * pose.string, cloth.glow, 0.65);
    }
    cel(ctx, poly([[-3, -22], [5.4, -19.4, 6.8, -7], [7.8, 0, 6.8, 7], [5.4, 19.4, -3, 22], [3, 17, 4, 7], [4.6, 0, 4, -7], [3, -17, -3, -22]]), spec.hero ? '#3f8a4e' : '#a86c3c', { sh: 1, hi: 0.5 });
    cel(ctx, ell(-3, -21.6, 1.6, 2, 0.5), GOLD, { sh: 0.4, line: 0.7 });
    cel(ctx, ell(-3, 21.6, 1.6, 2, -0.5), GOLD, { sh: 0.4, line: 0.7 });
    cel(ctx, poly([[3.2, -4.4], [8, -4], [8, 4], [3.2, 4.4]]), '#8c2f2a', { sh: 0.8, line: 0.75 });
    if (spec.hero) for (const y of [-9, 9]) gem(ctx, 6.2, y, 1.3, cloth.glow);
  }
}
// Vệt chém hình trăng khuyết
function drawTrail(ctx, sx, sy, spec, c, k) {
  const R = spec.weapon === 'glaive' ? 66 : spec.hero ? 54 : 48;
  const a0 = -108 * DEG;
  const a1 = 52 * DEG;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.globalAlpha = Math.max(0, Math.min(1, k));
  ctx.beginPath();
  ctx.arc(0, 0, R, a0, a1);
  ctx.quadraticCurveTo(R * 0.7, -R * 0.1, Math.cos(a0) * R, Math.sin(a0) * R);
  ctx.closePath();
  const g = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R);
  g.addColorStop(0, alpha(c.cloth.glow, 0));
  g.addColorStop(0.7, alpha(c.cloth.glow, 0.55));
  g.addColorStop(0.94, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, alpha(c.cloth.glow, 0.3));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}
function drawQuiver(ctx, c) {
  ctx.save();
  ctx.translate(-6, -27);
  ctx.rotate(-0.5);
  for (const x of [-2, 0.2, 2.2]) {
    stroke(ctx, [[x, -8], [x, -15]], '#8a5a34', 0.9);
    cel(ctx, poly([[x, -13], [x - 1.5, -15.6], [x - 1.2, -18.6], [x, -17.4], [x + 1.2, -18.6], [x + 1.5, -15.6]]), '#fdf6e4', { sh: 0, line: 0.6 });
  }
  cel(ctx, poly([[-3.6, -9], [3.8, -9], [3, 8], [0, 9.4, -2.8, 8]]), '#8c5432', { sh: 1.4, hi: 0.4 });
  stroke(ctx, [[-3.4, -6.6], [3.6, -6.6]], c.cloth.trim, 1.3);
  ctx.restore();
}
function drawScarf(ctx, c, pose, t) {
  ribbon(ctx, c.cloth.trim, [-5, -31.6, (160 - pose.wind * 8) * DEG, 17, 4, 5, t, 0.2, 2.4, -0.3], { sh: 1.2 });
  cel(ctx, poly([[-7, -33.6], [0, -36, 9, -33.4], [10, -30.6, 7.4, -29.4], [1, -27.2, -5.4, -29.2], [-8.6, -30.6, -7, -33.6]]), c.cloth.trim, { sh: 1.2, hi: 0.4 });
}

// ---------------- Vẽ một người ----------------
// o: { element, look, facing: 1|-1, state, t, phase, p }
export function drawPerson(ctx, kind, o = {}) {
  const spec = PEOPLE[kind] || PEOPLE.soldier;
  const c = personColors(kind, o.element, o.look || 0);
  const pose = poseFor(spec, o);
  const t = o.t || 0;
  pose.t = t;
  ctx.save();
  if (o.facing === -1) ctx.scale(-1, 1);
  ctx.translate(0, pose.bob);
  ctx.scale(1 - pose.squash, 1 + pose.squash);
  const upper = (fn) => {
    ctx.save();
    ctx.translate(0, HIP);
    ctx.rotate(pose.lean);
    ctx.translate(0, -HIP);
    fn();
    ctx.restore();
  };
  const sx = 4.6;
  const sy = SHOULDER;
  upper(() => {
    if (spec.cape) drawCape(ctx, spec, c, pose, t);
    if (spec.outfit === 'ranger') drawQuiver(ctx, c);
    ctx.save();
    ctx.translate(HX, HY + 11);
    ctx.rotate(pose.head);
    ctx.translate(-HX, -HY - 11);
    hairBack(ctx, spec, c, pose, t);
    ctx.restore();
    const [hx, hy] = drawArm(ctx, -4.6, sy, pose.armB, c, spec, false, pose);
    drawHand(ctx, hx, hy, c, false);
  });
  drawLeg(ctx, -3, pose.legB, c, spec, false);
  drawLeg(ctx, 3.2, pose.legF, c, spec, true);
  upper(() => {
    drawTorso(ctx, spec, c, pose, t);
    const wpn = spec.weapon;
    const [hx, hy] = handPos(sx + pose.handDX, sy, pose.armF);
    const longWeapon = wpn === 'spear' || wpn === 'glaive' || wpn === 'staff';
    const drawW = () => {
      if (!wpn) return;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(pose.w);
      drawWeapon(ctx, wpn, pose, c, spec);
      ctx.restore();
    };
    const armFront = () => {
      drawArm(ctx, sx, sy, pose.armF, c, spec, true, pose);
      drawPauldron(ctx, spec, c, sx, sy);
    };
    const raised = pose.armF > 2; // tay giơ cao thì vẽ sau đầu cho khỏi che mặt
    const thrust = longWeapon && o.state === 'attack';
    if (longWeapon && !thrust) drawW();
    if (raised) {
      armFront();
      if (!longWeapon) drawW();
      drawHand(ctx, hx, hy, c, true);
    }
    drawHead(ctx, spec, c, pose, t);
    if (spec.outfit === 'ranger') drawScarf(ctx, c, pose, t);
    if (thrust) drawW();
    if (!raised) {
      if (wpn === 'bow') drawW();
      armFront();
      if (wpn === 'saber') drawW();
      drawHand(ctx, hx, hy, c, true);
    }
    if (pose.trail > 0) drawTrail(ctx, sx, sy, spec, c, pose.trail);
    if (pose.glow > 0 && o.state === 'cast') radialGlow(ctx, hx, hy, 12 + pose.glow * 8, c.cloth.glow, 0.6 * pose.glow);
  });
  ctx.restore();
}
