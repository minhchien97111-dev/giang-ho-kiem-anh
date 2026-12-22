// Linh thú đi theo nhân vật trên bản đồ: con chạy, con nhảy chân sáo, con bay, con cưỡi mây, con bơi lơ lửng.
// Chỉ tính vị trí và dáng, không vẽ (vẽ ở art/pets.js), nên test được trong Node.
import { clamp } from './art/draw.js';

// h: chiều cao trên bản đồ (người cao ~62); alt: chân cách mặt đất bao nhiêu khi bay; gap: cách người bao xa
export const WAYS = {
  run: { gap: 38 },                 // cáo, hổ: chạy theo dưới đất, nhảy lên bậc theo chủ
  hop: { gap: 35 },                 // thỏ: nhảy từng nhịp
  fly: { gap: 39, alt: 29, air: true },   // chim ưng: vỗ cánh ngang vai
  cloud: { gap: 44, alt: 18, air: true }, // rồng: cưỡi mây
  swim: { gap: 42, alt: 8, air: true },   // rùa: bơi lơ lửng sát đất
};
const RUN = 215;        // chạy nhanh hơn người (150) để đuổi kịp
const STRIKE = 0.42;    // giây lao tới đánh rồi về khi hạ nhanh
const TAU = Math.PI * 2;

// hero: { x, y, vx, facing, ground, surf }; surfaces: [{ x, y, w }]; maxX(): mép phải còn đi được
// room: con to thì đứng xa chủ thêm chừng này
export function createFollower({ way, hero, surfaces, maxX = () => Infinity, rnd = Math.random, room = 0 }) {
  const W = { ...(WAYS[way] || WAYS.run) };
  W.gap += room;
  const p = { way, x: 0, y: 0, vx: 0, vy: 0, facing: hero.facing || 1, surf: 0, phase: 0, t: rnd() * 5, moving: false, leap: null, strike: null, orbit: null, front: false, side: -(hero.facing || 1) };
  let calm = 0;                   // chủ đứng yên được bao lâu
  let nextOrbit = 4 + rnd() * 3;  // đứng yên chừng này thì lượn quanh chủ một vòng
  let late = 0;                   // chủ đã sang bậc khác được bao lâu
  let away = false;               // đang đứng đè lên chủ, phải dịch ra

  const inside = (s, x) => clamp(x, s.x + 7, Math.max(s.x + 7, Math.min(s.x + s.w - 7, maxX())));
  // đứng cạnh chủ: ưu tiên phía đang đứng, hết chỗ (mép bậc) thì sang phía kia
  function beside(s, side) {
    const a = inside(s, hero.x + side * W.gap);
    if (Math.abs(a - hero.x) >= W.gap * 0.6) return a;
    const b = inside(s, hero.x - side * W.gap);
    return Math.abs(b - hero.x) > Math.abs(a - hero.x) ? b : a;
  }
  function reset() {
    p.surf = hero.surf || 0;
    p.side = -(hero.facing || 1);
    p.vx = p.vy = 0;
    p.leap = p.orbit = null;
    p.x = W.air ? Math.min(hero.x + p.side * W.gap, maxX()) : beside(surfaces[p.surf], p.side);
    p.y = W.air ? hero.y - W.alt : surfaces[p.surf].y;
  }
  reset();

  function leapTo(si) {
    const s = surfaces[si];
    const x1 = beside(s, Math.sign(p.x - hero.x) || -hero.facing);
    const rise = Math.max(0, p.y - s.y);
    const dist = Math.hypot(x1 - p.x, s.y - p.y);
    p.leap = { x0: p.x, y0: p.y, x1, y1: s.y, si, k: 0, d: clamp(0.26 + dist / 560, 0.3, 0.75), h: 14 + rise * 0.3 + Math.abs(x1 - p.x) * 0.06 };
    if (Math.abs(x1 - p.x) > 2) p.facing = Math.sign(x1 - p.x);
  }
  function walk(dt) {
    if (p.leap) {
      const L = p.leap;
      L.k = Math.min(1, L.k + dt / L.d);
      p.x = L.x0 + (L.x1 - L.x0) * L.k;
      p.y = L.y0 + (L.y1 - L.y0) * L.k - 4 * L.h * L.k * (1 - L.k);
      p.phase += dt * 1.6;
      p.moving = true;
      if (L.k >= 1) { p.surf = L.si; p.y = L.y1; p.leap = null; p.vx = 0; }
      return;
    }
    const s = surfaces[p.surf];
    // chủ đã đứng vững trên bậc khác: nhảy theo sau một nhịp
    late = hero.ground && hero.surf !== p.surf ? late + dt : 0;
    if (late > 0.07) { late = 0; leapTo(hero.surf); return; }
    const dx = hero.x - p.x;
    const dist = Math.abs(dx);
    let want = 0;
    if (dist > W.gap) { want = Math.sign(dx) * Math.min(RUN, (dist - W.gap) * 7); away = false; }
    else if (calm > 0.25) {
      if (dist < W.gap * 0.55) away = true;
      if (away) {
        const to = beside(s, Math.sign(-dx) || -hero.facing);
        want = clamp((to - p.x) * 7, -80, 80);
        if (Math.abs(to - p.x) < 2) { away = false; want = 0; }
      }
    }
    const acc = 900 * dt;
    p.vx += clamp(want - p.vx, -acc, acc);
    if (Math.abs(want) < 1 && Math.abs(p.vx) < 6) p.vx = 0;
    const x = inside(s, p.x + p.vx * dt);
    p.phase += Math.abs(x - p.x) * (way === 'hop' ? 0.026 : 0.032);
    p.moving = Math.abs(x - p.x) > 7 * dt;
    if (p.moving) p.facing = Math.sign(x - p.x);
    else { p.vx = 0; if (way === 'hop') p.phase = 0; if (calm > 0.3 && dist > 4) p.facing = Math.sign(dx); }
    p.x = x;
    p.y = s.y;
  }
  function fly(dt) {
    if (Math.abs(hero.vx) > 20) p.side = -Math.sign(hero.vx);
    let ax = hero.x + p.side * W.gap + Math.sin(p.t * 0.9) * 6;
    let ay = hero.y - W.alt + Math.sin(p.t * 1.7) * 3;
    // chủ đứng yên một lúc thì lượn quanh chủ một vòng: nửa vòng trước mặt, nửa vòng sau lưng
    if (calm > nextOrbit && !p.orbit) p.orbit = { a: 0, from: p.side > 0 ? 0 : Math.PI };
    if (p.orbit) {
      p.orbit.a += dt * 2.1;
      const a = p.orbit.from + p.orbit.a;
      ax = hero.x + Math.cos(a) * (W.gap + 6);
      ay = hero.y - W.alt - 12 * Math.sin(p.orbit.a / 2) + Math.sin(a) * 8; // nhấc cao dần cho khỏi che mặt chủ
      if (p.orbit.a >= TAU || calm === 0) { p.orbit = null; nextOrbit = calm + 6 + rnd() * 5; }
    }
    p.front = !!p.orbit && Math.sin(p.orbit.from + p.orbit.a) > 0.1;
    ax = Math.min(ax, maxX());
    // lò xo tắt dần: bám mềm, hơi trễ sau chủ
    const w = 8;
    p.vx += ((ax - p.x) * w * w - 2 * w * (p.vx - hero.vx * 0.45)) * dt;
    p.vy += ((ay - p.y) * w * w - 2 * w * p.vy) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.moving = Math.abs(p.vx) > 30;
    if (Math.abs(p.vx) > 22) p.facing = Math.sign(p.vx);
    else if (!p.orbit && Math.abs(hero.x - p.x) > 8) p.facing = Math.sign(hero.x - p.x);
  }

  p.update = (dt) => {
    p.t += dt;
    calm = Math.abs(hero.vx) < 6 && hero.ground ? calm + dt : 0;
    if (!calm) nextOrbit = Math.min(nextOrbit, 6);
    // lạc quá xa (máy đứng hình lâu…): hiện lại ngay cạnh chủ
    if (Math.abs(p.x - hero.x) > 420 || Math.abs(p.y - hero.y) > 420) reset();
    // chia bước nhỏ cho lò xo khỏi rung khi máy yếu
    for (let left = dt; left > 1e-6; left -= 1 / 60) (W.air ? fly : walk)(Math.min(left, 1 / 60));
    if (p.strike && (p.strike.k += dt / STRIKE) >= 1) p.strike = null;
  };
  // Hạ nhanh: lao tới quân địch rồi về
  p.hit = (x, y) => { p.strike = { x, y, k: 0 }; if (Math.abs(x - p.x) > 4) p.facing = Math.sign(x - p.x); };
  // Chỗ vẽ thật (tính cả cú lao)
  p.at = () => {
    if (!p.strike) return { x: p.x, y: p.y };
    const b = Math.sin(Math.PI * p.strike.k) * 0.85;
    return { x: p.x + (p.strike.x - p.x) * b, y: p.y + (p.strike.y - p.y) * b };
  };
  return p;
}

// Dáng vẽ lúc này. y, sx, sy: nhấc lên (theo chiều cao con vật), bẹp dẹt; rot > 0: chúi mũi; ph: nhịp khung hình 0..1; move: bộ khung chạy
export function petPose(way, { t = 0, phase = 0, moving = false, vx = 0, leap = null, cheer = false } = {}) {
  const o = { y: 0, rot: 0, sx: 1, sy: 1, ph: 0, move: false };
  const speed = Math.min(1, Math.abs(vx) / 160);
  if (way === 'fly') {
    o.ph = t * (moving ? 2.6 : 1.9);
    o.y = -Math.sin(o.ph * TAU) * 0.035; // cánh vỗ xuống thì thân nhấc lên
    o.rot = speed * 0.2;
  } else if (way === 'cloud') {
    o.ph = t * (moving ? 1.25 : 0.7);
    o.y = Math.sin(t * 2.1) * 0.03;
    o.rot = speed * 0.1 + Math.sin(t * 2.1 + 1) * 0.03;
  } else if (way === 'swim') {
    o.ph = t * (moving ? 1.4 : 0.6);
    o.y = Math.sin(t * 1.8) * 0.04;
    o.rot = Math.sin(t * 1.8 + 1.2) * 0.05 - speed * 0.05;
  } else if (leap) {
    // đang nhảy lên bậc: ngóc đầu lúc lên, chúi đầu lúc xuống
    o.move = true;
    o.ph = 0.25;
    o.rot = (leap.k - 0.45) * 0.7;
    o.sy = 1 + Math.sin(Math.PI * leap.k) * 0.07;
    o.sx = 2 - o.sy;
  } else if (moving) {
    o.move = true;
    o.ph = phase;
    const k = ((phase % 1) + 1) % 1;
    if (way === 'hop') {
      const up = 4 * k * (1 - k);
      o.y = up * 0.34;
      o.rot = (k - 0.5) * 0.36;
      o.sy = 0.88 + up * 0.18;
      o.sx = 2 - o.sy;
    } else {
      o.y = Math.abs(Math.sin(k * TAU)) * 0.07;
      o.rot = Math.sin(k * TAU * 2) * 0.045;
    }
  } else {
    o.ph = t * 0.55;
    o.sy = 1 + Math.sin(t * 2.4) * 0.014;
  }
  if (cheer) o.y += Math.abs(Math.sin(t * 4.6)) * 0.16;
  return o;
}
