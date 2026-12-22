// Thời tiết theo vùng và ngày đêm theo đồng hồ của máy, vẽ đè lên cảnh bản đồ đi ngang (giao diện là HTML nên không bị phủ màu).
// Nhẹ cho iPhone: mỗi loại hạt vẽ sẵn vài hình nhỏ một lần rồi chỉ dán (drawImage), số hạt có trần,
// không tạo gradient trong lúc chạy; ngày đêm là một lớp tô phủ cả màn, ban ngày không tô gì.
import { makeCanvas, clamp } from './draw.js';

// ---------- Thời tiết từng vùng (theo id cảnh trong level.js) ----------
// k: loại hạt, n: số hạt. Không có trong bảng thì trời quang.
export const ZONE_WEATHER = {
  lang: [{ k: 'petals', n: 10 }],                           // Thanh Khê Thôn: lác đác cánh đào
  uminh: [{ k: 'mist', n: 3, tint: 'purple' }, { k: 'fireflies', n: 20 }], // U Minh Lâm: sương tím, đom đóm
  hongthach: [{ k: 'dust', n: 16 }],                        // Hồng Thạch Hạp: bụi đỏ bay trong nắng
  thanh: [{ k: 'fluff', n: 14 }],                           // Lạc Thủy Thành: bông liễu bay
  ho: [{ k: 'mist', n: 3 }],                                // Kinh Lôi Hồ: sương trên mặt hồ
  dao: [{ k: 'petals', n: 28 }],                            // Đào Hoa Cốc: hoa đào rơi
  thac: [{ k: 'mist', n: 3 }],                              // Phi Tuyền Cốc: hơi nước thác
  truc: [{ k: 'leaves', n: 18 }],                           // Tử Trúc Lâm: lá trúc rơi
  thienthe: [{ k: 'maple', n: 14 }],                        // Thiên Thê: lá phong
  bang: [{ k: 'snow', n: 70 }],                             // Hàn Băng Kiều: tuyết dày
  loiam: [{ k: 'snow', n: 44 }],                            // Lôi Âm Tháp: tuyết
  thienma: [{ k: 'embers', n: 26 }, { k: 'snow', n: 14 }],  // Thiên Ma Điện: tro lửa bay lên, tuyết lác đác
};
// Ban đêm ở vùng có cỏ thì thêm đom đóm
export const NIGHT_FIREFLY_ZONES = ['lang', 'ho', 'dao', 'thac', 'truc'];
export const weatherOf = (themeId) => ZONE_WEATHER[themeId] || [];

// ---------- Ngày đêm ----------
// Chỉ một lớp tô kiểu "nhân màu" (multiply) phủ cả khung: giữ nét, giữ độ tương phản, tốn đúng một lần tô.
// Mốc giờ: [giờ, nhân màu r, g, b (0..1, 1 là giữ nguyên), độ đêm 0..1 (đèn sáng, đom đóm)]
const NIGHT = [[0.46, 0.54, 0.84], 1];
const KEYS = [
  [0, ...NIGHT],
  [4.6, ...NIGHT],
  [5.6, [0.88, 0.72, 0.82], 0.45], // rạng đông: hồng
  [6.6, [1, 0.92, 0.8], 0.1],      // nắng sớm: vàng
  [8, [1, 1, 1], 0],               // ban ngày: giữ nguyên
  [16.3, [1, 1, 1], 0],
  [17.4, [1, 0.88, 0.7], 0],       // chiều: vàng cam
  [18.4, [0.9, 0.62, 0.55], 0.35], // hoàng hôn: cam đỏ
  [19.5, ...NIGHT],
  [24, ...NIGHT],
];
const lerp = (a, b, t) => a + (b - a) * t;
// Màu phủ theo giờ (0..24, có phần lẻ): { mul: [r, g, b], night }
export function dayGrade(hour) {
  const hh = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hh) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = clamp((hh - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1);
  return { mul: a[1].map((v, k) => lerp(v, b[1][k], t)), night: lerp(a[2], b[2], t) };
}
export const localHour = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;

// Tô lớp ngày đêm lên cả khung canvas (gọi trước khi vẽ tên, dấu chỉ để chữ vẫn rõ). Ban ngày không tô gì.
export function paintGrade(ctx, gr) {
  const [r, g, b] = gr.mul;
  if (r > 0.995 && g > 0.995 && b > 0.995) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

// ---------- Hình vẽ sẵn ----------
const cache = new Map();
function made(key, w, h, draw) {
  let c = cache.get(key);
  if (!c) {
    c = makeCanvas(w, h);
    draw(c.getContext('2d'), c.width, c.height);
    cache.set(key, c);
  }
  return c;
}
// Quầng sáng tròn: tâm sáng, mép tan (dùng cho đèn, lửa, đom đóm, tro lửa)
export function glowSprite(color, core = 0.35) {
  return made(`glow:${color}:${core}`, 64, 64, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, color);
    gr.addColorStop(core, color.replace(/[\d.]+\)$/, (m) => `${parseFloat(m) * 0.55})`));
    gr.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
  });
}
const PETAL = ['#ffc6d8', '#ffadc8', '#ffe0ea'];
const BAMBOO = ['#7fb04a', '#5f9a3c', '#a8c860'];
const MAPLE = ['#e8502c', '#f08a2a', '#d23a2a'];
function petal(c) {
  return made(`petal:${c}`, 24, 16, (g) => {
    g.beginPath();
    g.moveTo(2, 8);
    g.bezierCurveTo(6, 0, 18, 0, 22, 6);
    g.lineTo(19, 8);
    g.lineTo(22, 10);
    g.bezierCurveTo(18, 16, 6, 16, 2, 8);
    g.fillStyle = c;
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.ellipse(9, 6, 5, 2, -0.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(190,80,120,0.35)';
    g.lineWidth = 1;
    g.stroke();
  });
}
function bambooLeaf(c) {
  return made(`leaf:${c}`, 40, 12, (g) => {
    g.beginPath();
    g.moveTo(1, 6);
    g.quadraticCurveTo(14, -1, 39, 6);
    g.quadraticCurveTo(14, 13, 1, 6);
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = 'rgba(30,60,20,0.45)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(3, 6);
    g.lineTo(36, 6);
    g.stroke();
  });
}
function mapleLeaf(c) {
  return made(`maple:${c}`, 32, 32, (g) => {
    g.translate(16, 17);
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + ((i - 2) * Math.PI) / 3.2;
      const r = i === 2 ? 14 : i === 0 || i === 4 ? 9 : 12;
      const a1 = a - 0.32;
      const a2 = a + 0.32;
      if (i === 0) g.moveTo(Math.cos(a1) * 4, Math.sin(a1) * 4);
      g.lineTo(Math.cos(a1) * r * 0.7, Math.sin(a1) * r * 0.7);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      g.lineTo(Math.cos(a2) * r * 0.7, Math.sin(a2) * r * 0.7);
      g.lineTo(Math.cos(a2) * 4, Math.sin(a2) * 4);
    }
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = 'rgba(90,20,10,0.5)';
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.moveTo(0, 2);
    g.lineTo(0, 13);
    g.stroke();
  });
}
const dot = (key, inner, outer) => made(key, 32, 32, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.45, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
});
function fluff() {
  return made('fluff', 32, 32, (g) => {
    g.translate(16, 16);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.arc(0, 0, 3, 0, Math.PI * 2);
    g.fill();
  });
}
function mistSprite(tint) {
  const col = tint === 'purple' ? [200, 170, 255] : [240, 246, 255];
  return made(`mist:${tint || ''}`, 128, 40, (g, w, h) => {
    g.scale(1, h / w);
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, `rgba(${col},0.9)`);
    gr.addColorStop(0.5, `rgba(${col},0.45)`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
  });
}

// ---------- Các loại hạt ----------
// motion: fall (rơi, lắc lư, xoay), rise (bay lên), wander (lượn chậm, nhấp nháy), drift (trôi ngang), mist (mảng sương sát đất)
const KINDS = {
  petals: { motion: 'fall', vy: [16, 30], vx: [10, 26], sway: 16, spin: 2.2, size: [5, 8], ar: 16 / 24, alpha: [0.8, 1], sprites: () => PETAL.map(petal), flip: true },
  leaves: { motion: 'fall', vy: [26, 44], vx: [-4, 14], sway: 26, spin: 3, size: [10, 14], ar: 12 / 40, alpha: [0.85, 1], sprites: () => BAMBOO.map(bambooLeaf), flip: true },
  maple: { motion: 'fall', vy: [20, 36], vx: [6, 20], sway: 22, spin: 2.4, size: [7, 10], ar: 1, alpha: [0.85, 1], sprites: () => MAPLE.map(mapleLeaf), flip: true },
  snow: { motion: 'fall', vy: [24, 58], vx: [-8, 14], sway: 9, spin: 0, size: [1.8, 4.4], ar: 1, alpha: [0.7, 1], sprites: () => [dot('snow', 'rgba(255,255,255,1)', 'rgba(255,255,255,0)')] },
  embers: { motion: 'rise', vy: [-38, -16], vx: [-6, 12], sway: 12, spin: 0, size: [4, 8], ar: 1, alpha: [0.8, 1], sprites: () => [dot('ember', 'rgba(255,190,90,1)', 'rgba(255,80,20,0)')] },
  fireflies: { motion: 'wander', vy: [-6, 6], vx: [-8, 8], sway: 0, spin: 0, size: [7, 11], ar: 1, alpha: [0.5, 1], sprites: () => [dot('firefly', 'rgba(240,255,150,1)', 'rgba(170,255,90,0)')] },
  dust: { motion: 'drift', vy: [-3, 3], vx: [6, 16], sway: 6, spin: 0, size: [1.6, 3.2], ar: 1, alpha: [0.35, 0.7], sprites: () => [dot('dust', 'rgba(255,220,170,1)', 'rgba(255,190,130,0)')] },
  fluff: { motion: 'drift', vy: [-2, 6], vx: [10, 22], sway: 10, spin: 0.6, size: [6, 10], ar: 1, alpha: [0.6, 0.95], sprites: () => [fluff()] },
  mist: { motion: 'mist', vy: [0, 0], vx: [-7, 7], sway: 0, spin: 0, size: [220, 320], ar: 0.3, alpha: [0.3, 0.45], sprites: (o) => [mistSprite(o.tint)] },
};
export const WEATHER_KINDS = Object.keys(KINDS);

const rr = (a, b) => a + Math.random() * (b - a);

// Tạo thời tiết cho một vùng. Hạt nằm trong toạ độ khung nhìn (đơn vị thế giới), trôi theo camera có thị sai.
// opts.ground(): độ cao mặt đất trong khung nhìn (để sương nằm sát đất, đom đóm bay thấp)
export function createWeather(themeId, opts = {}) {
  let layers = [];
  let nightFlies = null;
  let lastCam = null;
  let slow = false; // máy chậm thì bớt hạt
  let avgDt = 1 / 60;
  function build(list) {
    layers = list.filter((l) => KINDS[l.k]).map((l) => ({ ...l, K: KINDS[l.k], ps: [], sp: null }));
  }
  build(weatherOf(themeId));
  if (NIGHT_FIREFLY_ZONES.includes(themeId)) nightFlies = { k: 'fireflies', n: 10, K: KINDS.fireflies, ps: [], sp: null, night: true };

  function spawn(L, vw, vh, fresh) {
    const K = L.K;
    const z = rr(0.7, 1.3);
    const p = {
      z, x: rr(-20, vw + 20), y: fresh ? rr(-20, vh + 20) : (K.motion === 'rise' ? vh + rr(0, 30) : K.motion === 'fall' ? -rr(5, 30) : rr(0, vh)),
      vx: rr(...K.vx) * z, vy: rr(...K.vy) * z, s: rr(...K.size) * (K.motion === 'mist' ? 1 : z),
      a: rr(...K.alpha), rot: rr(0, Math.PI * 2), vr: (Math.random() - 0.5) * 2 * K.spin, ph: rr(0, 6.28), i: Math.floor(Math.random() * 3),
    };
    if (K.motion === 'mist') { p.gy = rr(-80, -5); p.x = rr(-150, vw + 150); }
    if (K.motion === 'wander') p.y = rr(vh * 0.35, vh * 0.95);
    return p;
  }
  function fill(L, vw, vh) {
    const want = slow ? Math.max(Math.min(L.n, 3), Math.round(L.n * 0.6)) : L.n;
    while (L.ps.length < want) L.ps.push(spawn(L, vw, vh, true));
    if (L.ps.length > want) L.ps.length = want;
  }
  // dt: giây; cam: { x, y } (đơn vị thế giới); vw, vh: cỡ khung nhìn
  function update(dt, cam, vw, vh, night = 0) {
    // máy chậm (trung bình trên 45 ms một khung) thì bớt hạt, nhanh lại (dưới 30 ms) thì trả đủ
    avgDt = avgDt * 0.97 + Math.min(dt, 0.2) * 0.03;
    if (avgDt > 0.045) slow = true; else if (avgDt < 0.03) slow = false;
    const dcx = lastCam ? cam.x - lastCam.x : 0;
    const dcy = lastCam ? cam.y - lastCam.y : 0;
    lastCam = { x: cam.x, y: cam.y };
    const all = nightFlies && night > 0.3 ? [...layers, nightFlies] : layers;
    for (const L of all) {
      fill(L, vw, vh);
      const K = L.K;
      const m = K.motion === 'mist' ? 170 : 24;
      for (const p of L.ps) {
        p.ph += dt;
        p.rot += p.vr * dt;
        if (K.motion === 'wander') {
          p.vx += (Math.random() - 0.5) * 30 * dt;
          p.vy += (Math.random() - 0.5) * 30 * dt;
          p.vx = clamp(p.vx, -14, 14);
          p.vy = clamp(p.vy, -10, 10);
          if (p.y < vh * 0.3) p.vy += 8 * dt;
          if (p.y > vh * 0.97) p.vy -= 8 * dt;
        }
        p.x += (p.vx + (K.sway ? Math.sin(p.ph * 1.3) * K.sway * 0.4 : 0)) * dt - dcx * p.z;
        p.y += p.vy * dt - (K.motion === 'mist' ? 0 : dcy * p.z);
        if (p.x < -m) p.x += vw + 2 * m;
        else if (p.x > vw + m) p.x -= vw + 2 * m;
        if (K.motion === 'fall' && p.y > vh + 20) { p.y = -rr(5, 25); p.x = rr(-20, vw + 20); }
        else if (K.motion === 'rise' && p.y < -20) { p.y = vh + rr(0, 25); p.x = rr(-20, vw + 20); }
        else if (p.y > vh + 30) p.y -= vh + 50;
        else if (p.y < -30) p.y += vh + 50;
      }
    }
  }
  // Vẽ trong toạ độ khung nhìn: k là số điểm ảnh mỗi đơn vị thế giới. groundY: mặt đất trong khung nhìn (cho sương)
  function draw(ctx, k, groundY, night = 0) {
    const all = nightFlies && night > 0.3 ? [...layers, nightFlies] : layers;
    if (!all.length) return;
    ctx.save();
    for (const L of all) {
      const K = L.K;
      if (!L.sp) L.sp = K.sprites(L);
      const glowK = K.motion === 'wander' ? 0.65 + night * 0.35 : K.motion === 'rise' ? 0.85 + night * 0.15 : 1;
      const lA = L.night ? clamp((night - 0.3) / 0.4, 0, 1) : 1;
      for (const p of L.ps) {
        const sp = L.sp[p.i % L.sp.length];
        const w = p.s;
        const h = p.s * K.ar;
        let a = p.a * lA;
        if (K.motion === 'wander') a *= 0.45 + 0.55 * Math.max(0, Math.sin(p.ph * 2.1));
        else if (K.motion === 'rise') a *= 0.6 + 0.4 * Math.sin(p.ph * 9);
        a *= glowK;
        if (a <= 0.02) continue;
        ctx.globalAlpha = Math.min(1, a);
        if (K.motion === 'mist') {
          ctx.setTransform(k, 0, 0, k, 0, 0);
          ctx.drawImage(sp, p.x - w / 2, groundY + p.gy - h / 2, w, h);
        } else if (K.spin) {
          const c = Math.cos(p.rot) * k;
          const s = Math.sin(p.rot) * k;
          const f = K.flip ? Math.cos(p.ph * 2.4) : 1; // lật cánh hoa, lá cho có chiều sâu
          ctx.setTransform(c * f, s * f, -s, c, p.x * k, p.y * k);
          ctx.drawImage(sp, -w / 2, -h / 2, w, h);
        } else {
          ctx.setTransform(k, 0, 0, k, 0, 0);
          ctx.drawImage(sp, p.x - w / 2, p.y - h / 2, w, h);
        }
      }
    }
    ctx.restore();
  }
  return {
    update, draw,
    // thử xem: đổi sang thời tiết khác (null: trả về như cũ)
    set(kind) { build(kind ? [{ k: kind, n: { snow: 60, mist: 4, fireflies: 18 }[kind] || 22 }] : weatherOf(themeId)); },
    count: () => layers.reduce((a, L) => a + L.ps.length, 0),
    peek: () => layers.map((L) => ({ k: L.k, ps: L.ps.map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.gy || 0), Math.round(p.s)]) })),
  };
}
