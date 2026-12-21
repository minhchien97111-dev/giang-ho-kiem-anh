// Nhân vật động trên canvas (dùng ở màn trận đấu, tạo nhân vật, doanh trại) và ảnh chân dung tĩnh.
import { drawFigure, spriteBox } from './chars.js';
import { makeCanvas } from './draw.js';
import { lookSize } from '../data.js';

// Khung bao rộng rãi để vung vũ khí không bị cắt: [trái, trên, phải, dưới] theo đơn vị nhân vật
function boxFor(look, crop, element) {
  const sb = spriteBox(look, element, crop);
  if (sb) return sb;
  if (crop === 'head' || crop === 'face') {
    if (look && look.beast) return look.beast === 'tiger' ? [2, -47, 42, -7] : look.beast === 'boar' ? [-2, -42, 38, -2] : [-4, -52, 36, -12];
    return [-20, -70, 24, -26];
  }
  if (crop === 'bust') return look && look.beast ? [-30, -46, 42, 6] : [-26, -76, 30, -14];
  if (look && look.beast) return [-44, -58, 48, 5];
  if (look && (look.kind === 'lord' || look.kind === 'soldier' || look.kind === 'officer')) return [-46, -106, 56, 5];
  return [-40, -92, 54, 5];
}

const shadowOf = (look) => (look && look.mon ? Math.max(14, Math.min(27, lookSize(look)[1] * 0.33)) : look && look.beast ? 27 : look && look.kind === 'lord' ? 21 : 15);

const live = new Set();
let ticking = false;
function tick(now) {
  for (const a of live) {
    if (!a.el.isConnected) {
      if (a.seen || now - a.born > 3000) live.delete(a);
      continue;
    }
    a.seen = true;
    a.draw(now);
  }
  if (live.size) requestAnimationFrame(tick);
  else ticking = false;
}

// size: chiều cao hiển thị (px CSS). Trả về { el, play(state, ms), setBase(state), setFacing(f), destroy() }
export function createActor(look, element, { size = 120, unit = 0, facing = 1, state = 'idle', crop = null, cls = 'actor-cv', walkSpeed = 0, enh = 0 } = {}) {
  let [l, t, r, b] = boxFor(look, crop, element);
  if (facing < 0 && !crop) [l, r] = [-r, -l]; // quay trái thì khung cũng lật theo
  if (unit) size = Math.round(unit * (b - t));
  let u = size / (b - t);
  let cssW = Math.round((r - l) * u);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const el = makeCanvas(cssW * dpr, size * dpr);
  el.className = cls;
  el.style.width = `${cssW}px`;
  el.style.height = `${size}px`;
  const g = el.getContext('2d');
  const a = {
    el, born: performance.now(), seen: false, base: state, cur: null, facing, phase: 0, last: 0,
    // vị trí bàn chân trong canvas (px CSS), để đặt nhân vật đứng đúng mặt đất
    originX: -l * u, originY: -t * u, unit: u,
    // đổi cỡ khi xoay màn hình (u = px CSS cho 1 đơn vị nhân vật)
    resize(nu) {
      u = nu;
      size = Math.round(u * (b - t));
      cssW = Math.round((r - l) * u);
      el.width = cssW * dpr;
      el.height = size * dpr;
      el.style.width = `${cssW}px`;
      el.style.height = `${size}px`;
      a.originX = -l * u;
      a.originY = -t * u;
      a.unit = u;
      a.draw(performance.now());
    },
    draw(now) {
      const T = now / 1000;
      let st = a.base;
      let p = 0;
      if (a.cur) {
        p = (now - a.cur.t0) / a.cur.ms;
        if (p >= 1) { const done = a.cur.done; a.cur = null; done && done(); } else st = a.cur.state;
      }
      const dt = a.last ? Math.min(0.1, (now - a.last) / 1000) : 0;
      a.last = now;
      if (st === 'walk') a.phase += dt * (walkSpeed || 7);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, el.width, el.height);
      g.setTransform(u * dpr, 0, 0, u * dpr, -l * u * dpr, -t * u * dpr);
      if (!crop) {
        g.beginPath();
        g.ellipse(0, 1, shadowOf(look), 3.6, 0, 0, Math.PI * 2);
        g.fillStyle = 'rgba(20,12,16,0.28)';
        g.fill();
      }
      drawFigure(g, look, element, { facing: a.facing, t: T, state: st, p, phase: a.phase, enh });
    },
    play(state2, ms = 450) {
      return new Promise((res) => {
        if (a.cur && a.cur.done) a.cur.done();
        a.cur = { state: state2, ms, t0: performance.now(), done: res };
      });
    },
    setBase(s) { a.base = s; },
    setFacing(f) { a.facing = f; },
    destroy() { live.delete(a); },
  };
  a.draw(performance.now());
  live.add(a);
  if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  return a;
}

// Ảnh tĩnh (không chạy vòng lặp): dùng cho danh sách, nút chọn diện mạo
export function portrait(look, element, size = 64, { facing = 1, state = 'idle', p = 0, crop = null, cls = 'portrait' } = {}) {
  let [l, t, r, b] = boxFor(look, crop, element);
  if (facing < 0) [l, r] = [-r, -l];
  const u = size / (b - t);
  const cssW = Math.round((r - l) * u);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const el = makeCanvas(cssW * dpr, size * dpr);
  el.className = cls;
  el.style.width = `${cssW}px`;
  el.style.height = `${size}px`;
  const g = el.getContext('2d');
  g.setTransform(u * dpr, 0, 0, u * dpr, -l * u * dpr, -t * u * dpr);
  if (!crop) {
    g.beginPath();
    g.ellipse(0, 1, shadowOf(look), 3.6, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(20,12,16,0.28)';
    g.fill();
  }
  drawFigure(g, look, element, { facing, t: 0.4, state, p });
  return el;
}
