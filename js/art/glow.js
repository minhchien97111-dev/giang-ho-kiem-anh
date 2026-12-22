// Vũ khí phát sáng theo cấp cường hoá: tô màu cả vũ khí, viền màu, quầng sáng thở, vệt sáng chạy dọc,
// đốm sáng chạy quanh viền, hạt sáng bay lên. Mặt nạ vũ khí từng dáng nằm trong img/vk_<hệ>.png (R: vũ khí, G: da).
// Mọi lớp tĩnh dựng một lần cho mỗi dáng và mỗi bậc rồi giữ lại, mỗi khung hình chỉ vẽ chồng.
import { WEAPON_AXIS } from './weapons.js';
import { HK_AXIS } from './hkWeapons.js';

const PAD = 44; // chừa quanh hình cho quầng sáng
// c: màu thân, k: độ mạnh, w: bề dày viền, rc: màu viền, n: số đốm chạy quanh viền, pn: số hạt sáng
export const GLOW_TIERS = [
  null,
  { c: [90, 230, 110], k: 0.35, w: 2.4, rc: [40, 225, 80], n: 1, pn: 0 },
  { c: [70, 150, 255], k: 0.55, w: 2.8, rc: [40, 135, 255], n: 1, pn: 0 },
  { c: [185, 100, 255], k: 0.7, w: 3.2, rc: [175, 70, 255], n: 2, pn: 6 },
  { c: [255, 205, 60], k: 0.8, w: 3.6, rc: [255, 200, 30], n: 2, pn: 10 },
  { c: [255, 70, 50], k: 0.88, w: 3.8, rc: [255, 45, 35], n: 2, pn: 14 },
  { c: [200, 240, 255], k: 0.94, w: 4.2, rc: [175, 232, 255], n: 3, pn: 18 },
  { c: null, k: 1, w: 4.4, rc: null, n: 3, pn: 24 },           // ngũ sắc
  { c: [255, 214, 90], k: 1.15, w: 5.2, rc: [255, 205, 60], n: 4, pn: 34 }, // thần binh
];
const RAINBOW = [[255, 80, 80], [255, 210, 60], [90, 220, 90], [70, 160, 255], [190, 90, 255]];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mixc = (c, d, t) => [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t];
const rainbowAt = (u) => { const x = (((u % 1) + 1) % 1) * RAINBOW.length; const i = Math.floor(x); return mixc(RAINBOW[i], RAINBOW[(i + 1) % RAINBOW.length], x - i); };
export const RAINBOW_RGB = RAINBOW; // năm màu gốc của dải ngũ sắc (aura.js dựng sẵn quầng sáng theo từng màu)

// ---------- Mặt nạ ----------
const masks = new Map(); // tên atlas -> { w: canvas vũ khí, k: canvas da } | 'loading' | 'none'
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
// Mặt nạ dựng lúc chạy (trang bị mặc lên người, xem mac.js). m: hàm trả về { w, k }, chỉ gọi khi vũ khí thật sự phát sáng
export const setWeaponMask = (n, m) => { masks.set(n, m); };
export function dropWeaponMask(n) {
  const m = masks.get(n);
  if (m && m.w) { free(m.w); free(m.k); }
  masks.delete(n);
  for (const k of [...built.keys()]) if (k.startsWith(`${n}|`)) dropBuilt(k);
}
export const hasWeaponGlow = (n) => !!(WEAPON_AXIS[n] || HK_AXIS[n]);
function mask(n) {
  let m = masks.get(n);
  if (typeof m === 'function') masks.set(n, (m = m()));
  if (m) return typeof m === 'object' ? m : null;
  if (typeof Image === 'undefined' || typeof document === 'undefined' || !hasWeaponGlow(n)) { masks.set(n, 'none'); return null; }
  masks.set(n, 'loading');
  const img = new Image();
  img.src = new URL(HK_AXIS[n] ? `../../img/hk/vk_${n}.png` : `../../img/vk_${n}.png`, import.meta.url).href; // hiệp khách: mỗi ảnh một mặt nạ
  img.decode().then(() => {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    const src = canvas(W, H);
    const q = src.getContext('2d', { willReadFrequently: true });
    q.drawImage(img, 0, 0);
    const d = q.getImageData(0, 0, W, H);
    free(src); // tấm tạm để đọc điểm ảnh: bỏ hẳn ngay
    const wd = new ImageData(W, H);
    const kd = new ImageData(W, H);
    for (let i = 0; i < d.data.length; i += 4) {
      wd.data[i] = wd.data[i + 1] = wd.data[i + 2] = 255; wd.data[i + 3] = d.data[i];
      kd.data[i] = kd.data[i + 1] = kd.data[i + 2] = 255; kd.data[i + 3] = d.data[i + 1];
    }
    const wc = canvas(W, H); wc.getContext('2d').putImageData(wd, 0, 0);
    const kc = canvas(W, H); kc.getContext('2d').putImageData(kd, 0, 0);
    masks.set(n, { w: wc, k: kc });
  }).catch(() => masks.set(n, 'none'));
  return null;
}

// ---------- Dựng các lớp tĩnh của một dáng ở một bậc ----------
// sc: độ phân giải lớp so với ảnh gốc. Trên bản đồ vũ khí vẽ chừng nửa cỡ ảnh gốc nên dựng nửa cỡ (ít hơn 4 lần điểm ảnh),
// trong trận (vẽ to hơn) mới dựng đủ cỡ. Quầng sáng vốn nhoè nên dựng thêm nửa nữa. Toạ độ lưu lại (viền, hạt) vẫn theo ảnh gốc.
const built = new Map(); // dáng|bậc|độ phân giải -> lớp (thứ tự: lâu không dùng ở đầu)
let builtPx = 0;
const BUILT_CAP = 8e6; // tổng điểm ảnh tối đa (~32 MB); quá thì bỏ lớp lâu không dùng
const free = (c) => { if (c) { c.width = 0; c.height = 0; } };
function dropBuilt(key) {
  const L = built.get(key);
  if (!L) return;
  built.delete(key);
  builtPx -= L.px;
  free(L.tint); free(L.ring); free(L.halo);
}
function layers(p, img, tier, sc = 1) {
  const key = `${p.vk.n}|${p.vk.pc}|${tier}|${sc}`;
  let L = built.get(key);
  if (L) { if (L !== lastUsed) { built.delete(key); built.set(key, L); lastUsed = L; } return L; }
  const M = mask(p.vk.n);
  if (!M) return null;
  const T = GLOW_TIERS[tier];
  const WS = p.w + PAD * 2; // cỡ theo điểm ảnh ảnh gốc
  const HS = p.h + PAD * 2;
  const W = Math.ceil(WS * sc); // cỡ tấm
  const H = Math.ceil(HS * sc);
  const [ax0, ay0, ax1, ay1] = p.vk.axis;
  const X0 = ax0 + PAD; const Y0 = ay0 + PAD; const X1 = ax1 + PAD; const Y1 = ay1 + PAD;
  const grad = (g, f, k = sc) => { const gr = g.createLinearGradient(X0 * k, Y0 * k, X1 * k, Y1 * k); for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, f(i / 10)); return gr; };
  const body = T.c ? () => rgb(T.c) : grad;
  const at = (c, src, sx, sy, sw, sh) => c.getContext('2d').drawImage(src, sx, sy, sw, sh, PAD * sc, PAD * sc, sw * sc, sh * sc);
  const tmp = []; // tấm tạm: dựng xong thì bỏ hẳn
  const mk = (w, h) => { const c = canvas(w, h); tmp.push(c); return c; };
  // mặt nạ vũ khí của dáng (đặt lệch PAD)
  const wm = mk(W, H);
  at(wm, M.w, p.ax, p.ay, p.w, p.h);
  // 1) thân vũ khí đổi màu, giữ sáng tối của nét vẽ
  const tint = canvas(W, H);
  let g = tint.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, p.ax, p.ay, p.w, p.h, PAD * sc, PAD * sc, p.w * sc, p.h * sc);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(wm, 0, 0);
  g.globalCompositeOperation = 'color';
  g.fillStyle = T.c ? rgb(T.c) : grad(g, (u) => rgb(rainbowAt(u)));
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'soft-light';
  g.fillStyle = T.c ? rgb(mixc(T.c, [255, 255, 255], 0.35)) : '#ffffff';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(wm, 0, 0);
  // 2) viền: nở mặt nạ ra T.w điểm ảnh (ảnh gốc), bỏ phần vũ khí và phần da (ngón tay cầm)
  const grow = (r, keep = false) => {
    const c = keep ? canvas(W, H) : mk(W, H);
    const q = c.getContext('2d');
    const steps = 16;
    for (const rr of [r * sc, r * sc * 0.55]) for (let i = 0; i < steps; i++) { const a = (i / steps) * Math.PI * 2; q.drawImage(wm, Math.cos(a) * rr, Math.sin(a) * rr); }
    q.drawImage(wm, 0, 0);
    return c;
  };
  const ring = grow(T.w, true);
  g = ring.getContext('2d');
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(wm, 0, 0);
  g.drawImage(M.k, p.ax, p.ay, p.w, p.h, PAD * sc, PAD * sc, p.w * sc, p.h * sc);
  // đường vị trí quanh viền để đốm sáng chạy theo (thứ tự: dọc một bên rồi vòng về bên kia)
  const path = ringPath(ring, X0 * sc, Y0 * sc, X1 * sc, Y1 * sc).map(([x, y]) => [x / sc, y / sc]);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = T.rc ? rgb(T.rc.map((v) => v * 0.78)) : grad(g, (u) => rgb(rainbowAt(u + 0.5).map((v) => v * 0.85)));
  g.fillRect(0, 0, W, H);
  // lõi sáng mảnh sát mép vũ khí
  const core = grow(1.3);
  const cg = core.getContext('2d');
  cg.globalCompositeOperation = 'destination-out';
  cg.drawImage(wm, 0, 0);
  cg.drawImage(M.k, p.ax, p.ay, p.w, p.h, PAD * sc, PAD * sc, p.w * sc, p.h * sc);
  cg.globalCompositeOperation = 'source-in';
  cg.fillStyle = T.rc ? rgb(mixc(T.rc, [255, 255, 255], 0.55)) : '#ffffff';
  cg.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  g.drawImage(core, 0, 0);
  // 3) quầng sáng: bóng mờ của mặt nạ (dùng shadowBlur cho chạy được cả trên iPhone), dựng ở nửa độ phân giải
  const hs = sc / 2;
  const HW = Math.ceil(WS * hs);
  const HH = Math.ceil(HS * hs);
  const halo = canvas(HW, HH);
  g = halo.getContext('2d');
  const blur = (7 + 11 * T.k) * hs;
  const colorMask = grow(T.w);
  const q = colorMask.getContext('2d');
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = body(q, (u) => rgb(rainbowAt(u)));
  q.fillRect(0, 0, W, H);
  g.shadowColor = T.c ? rgb(T.c) : '#ffffff';
  g.shadowBlur = blur;
  g.shadowOffsetX = 4000;
  g.drawImage(colorMask, -4000, 0, HW, HH);
  g.shadowBlur = blur * 0.45;
  g.drawImage(colorMask, -4000, 0, HW, HH);
  if (!T.c) { g.shadowColor = 'transparent'; g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.85; g.fillStyle = grad(g, (u) => rgb(rainbowAt(u)), hs); g.fillRect(0, 0, HW, HH); }
  // điểm sinh hạt sáng: lấy ngẫu nhiên trong mặt nạ (toạ độ theo ảnh gốc)
  const seeds = [];
  if (T.pn) {
    const d = wm.getContext('2d').getImageData(0, 0, W, H).data;
    const pts = [];
    const st = Math.max(1, Math.round(3 * sc));
    for (let y = 0; y < H; y += st) for (let x = 0; x < W; x += st) if (d[(y * W + x) * 4 + 3] > 140) pts.push([x / sc, y / sc]);
    let s = 9301;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < T.pn && pts.length; i++) seeds.push({ p: pts[Math.floor(rnd() * pts.length)], ph: rnd(), sp: 0.7 + rnd() * 0.8, dx: (rnd() - 0.5) * 16, c: T.c ? null : RAINBOW[i % RAINBOW.length] });
  }
  for (const c of tmp) free(c);
  const px = W * H * 2 + HW * HH;
  L = { tint, ring, halo, path, seeds, W, H, WS, HS, X0, Y0, X1, Y1, T, sc, px };
  built.set(key, L);
  lastUsed = L;
  builtPx += px;
  for (const k of built.keys()) { if (builtPx <= BUILT_CAP || built.size <= 1) break; if (k !== key) dropBuilt(k); }
  return L;
}
let lastUsed = null;
// Lấy điểm ảnh của viền, xếp theo vòng: tham số u dọc trục, bên này 0..0.5, bên kia 0.5..1
function ringPath(ring, X0, Y0, X1, Y1) {
  const W = ring.width;
  const H = ring.height;
  const d = ring.getContext('2d').getImageData(0, 0, W, H).data;
  const dx = X1 - X0; const dy = Y1 - Y0; const L2 = dx * dx + dy * dy || 1;
  const pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    if (d[(y * W + x) * 4 + 3] < 120) continue;
    const u = Math.max(0, Math.min(1, ((x - X0) * dx + (y - Y0) * dy) / L2));
    const side = (x - X0) * dy - (y - Y0) * dx;
    pts.push([side > 0 ? u / 2 : 1 - u / 2, x, y]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  const N = 160;
  const out = [];
  for (let i = 0; i < N && pts.length; i++) { const t = i / N; let lo = 0; let hi = pts.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pts[m][0] < t) lo = m + 1; else hi = m; } out.push([pts[lo][1], pts[lo][2]]); }
  return out;
}

// Dựng sẵn lớp sáng cho mọi dáng lúc máy rảnh, để nhát chém đầu tiên không bị khựng
const queue = [];
let pumping = false;
const idle = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 30));
function pump() {
  const job = queue.shift();
  if (!job) { pumping = false; return; }
  const [p, img, tier, sc, tries] = job;
  if (!layers(p, img, tier, sc) && tries < 40) queue.push([p, img, tier, sc, tries + 1]); // mặt nạ chưa tải xong thì đợi lượt sau
  idle(pump);
}
// sc: độ phân giải sẽ dùng (xem glowScale)
export function warmGlow(parts, tier, sc = 1) {
  for (const p of parts) if (p && p.vk) queue.push([p, p.s.lv[0], tier, sc, 0]);
  if (!pumping && queue.length) { pumping = true; idle(pump); }
}
// Độ phân giải lớp sáng theo cỡ vẽ trên màn (e: điểm ảnh màn hình cho 1 điểm ảnh ảnh gốc)
export const glowScale = (e) => (e > 0.6 ? 1 : 0.5);

// ---------- Vẽ mỗi khung hình ----------
// tấm phụ dùng chung cho vệt sáng chạy dọc vũ khí (chỉ nở ra, không tạo mới mỗi khung)
let sheenC = null;
function sheenSheet(w, h) {
  if (!sheenC) sheenC = canvas(w, h);
  if (sheenC.width < w || sheenC.height < h) { sheenC.width = Math.max(sheenC.width, w); sheenC.height = Math.max(sheenC.height, h); }
  const q = sheenC.getContext('2d');
  q.globalCompositeOperation = 'source-over';
  q.globalAlpha = 1;
  q.clearRect(0, 0, w, h);
  return q;
}
// g đang ở hệ toạ độ của bộ phận: góc trái trên của hình nằm tại (ox, oy). G: { tier, t }
export function drawWeaponGlow(g, p, img, ox, oy, G) {
  const m0 = g.getTransform();
  const L = layers(p, img, G.tier, glowScale(Math.hypot(m0.a, m0.b)));
  if (!L) return;
  const { T } = L;
  const t = G.t;
  const breath = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.6);
  const x = ox - PAD;
  const y = oy - PAD;
  g.save();
  // quầng sáng cộng màu
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, (0.32 + 0.42 * T.k) * (0.75 + 0.35 * breath));
  g.drawImage(L.halo, x, y, L.WS, L.HS);
  if (G.tier >= 8) {
    // hào quang lửa vàng: quầng sáng bốc lên theo chiều thẳng đứng của thế giới, dù vũ khí đang nghiêng
    const m = g.getTransform().inverse();
    const o = m.transformPoint({ x: 0, y: 0 });
    const up = m.transformPoint({ x: 0, y: -1 });
    let ux = up.x - o.x; let uy = up.y - o.y;
    const n = Math.hypot(ux, uy) || 1;
    const step = Math.min(22, 7 / n); // khoảng 7 điểm ảnh màn hình mỗi lớp, tối đa 22 đơn vị ảnh
    ux = (ux / n) * step; uy = (uy / n) * step;
    for (let k = 1; k <= 5; k++) {
      const fl = 0.75 + 0.25 * Math.sin(t * 9 + k * 1.7);
      const sw = Math.sin(t * 5.3 + k * 2.1) * k * 0.6;
      g.globalAlpha = 0.34 * (1 - k / 6) * fl;
      g.drawImage(L.halo, x + ux * k + uy * sw * 0.3, y + uy * k - ux * sw * 0.3, L.WS, L.HS);
    }
  }
  // thân đổi màu
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = Math.min(1, 0.6 + 0.38 * T.k);
  g.drawImage(L.tint, x, y, L.WS, L.HS);
  // vệt sáng chạy dọc vũ khí, 1,6 giây một lượt (cắt theo hình thân vũ khí, trên tấm phụ dùng chung)
  const u = ((t / 1.6) % 1) * 1.6 - 0.3;
  const a = Math.max(0, u - 0.12); const b = Math.min(1, u + 0.12);
  if (b > 0 && a < 1) {
    const q = sheenSheet(L.W, L.H);
    q.drawImage(L.tint, 0, 0);
    q.globalCompositeOperation = 'source-in';
    const k = L.sc;
    const gr = q.createLinearGradient(L.X0 * k, L.Y0 * k, L.X1 * k, L.Y1 * k);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(Math.max(0, Math.min(1, a)), 'rgba(255,255,255,0)'); gr.addColorStop(Math.max(0, Math.min(1, u)), 'rgba(255,255,255,0.95)'); gr.addColorStop(Math.max(0, Math.min(1, b)), 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    q.fillStyle = gr;
    q.fillRect(0, 0, L.W, L.H);
    q.globalCompositeOperation = 'source-over';
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.45 + 0.35 * Math.min(1, T.k);
    g.drawImage(q.canvas, 0, 0, L.W, L.H, x, y, L.WS, L.HS);
  }
  // viền màu, thở nhẹ
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.8 + 0.2 * breath;
  g.drawImage(L.ring, x, y, L.WS, L.HS);
  // đốm sáng chạy vòng quanh viền
  g.globalCompositeOperation = 'lighter';
  const P = L.path;
  if (P.length) {
    for (let i = 0; i < T.n; i++) {
      const head = (t * 0.55 + i / T.n) % 1;
      for (let j = 0; j < 9; j++) {
        const k = Math.floor(((head - j * 0.012 + 1) % 1) * P.length);
        const [px, py] = P[k];
        const c = T.rc || rainbowAt(head * 2 + i * 0.3);
        const r = (j ? 2.6 : 4.2) * (1 - j / 11) * (0.8 + 0.2 * T.k);
        g.globalAlpha = (1 - j / 9) * 0.9;
        g.fillStyle = j ? rgb(c) : '#ffffff';
        g.beginPath(); g.arc(x + px, y + py, r, 0, Math.PI * 2); g.fill();
        if (!j) { g.globalAlpha = 0.5; g.fillStyle = rgb(c, 0.6); g.beginPath(); g.arc(x + px, y + py, r * 2.4, 0, Math.PI * 2); g.fill(); }
      }
    }
  }
  // hạt sáng bay lên từ vũ khí
  for (const s of L.seeds) {
    const life = (t * s.sp * 0.6 + s.ph) % 1;
    const px = x + s.p[0] + s.dx * life;
    const py = y + s.p[1] - life * 34;
    const c = s.c || (G.tier >= 8 ? [255, 220, 120] : mixc(T.c, [255, 255, 255], 0.45));
    g.globalAlpha = Math.sin(life * Math.PI) * 0.95;
    g.fillStyle = rgb(c);
    const r = 1.4 + 1.8 * Math.sin(life * Math.PI);
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    g.globalAlpha *= 0.35;
    g.beginPath(); g.arc(px, py, r * 2.6, 0, Math.PI * 2); g.fill();
  }
  // thần binh: tia loé hình sao lướt theo vệt sáng trên lưỡi
  if (G.tier >= 8 && u > 0 && u < 1) {
    const fx = x + L.X0 + (L.X1 - L.X0) * u;
    const fy = y + L.Y0 + (L.Y1 - L.Y0) * u;
    const k = Math.sin(u * Math.PI);
    const m = g.getTransform();
    const sc = 1 / Math.max(1e-3, Math.hypot(m.a, m.b)); // đổi điểm ảnh màn hình ra đơn vị ảnh
    const R = 16 * sc * (0.6 + 0.6 * k);
    g.globalAlpha = 0.95 * k;
    for (const [rx, ry, c] of [[R * 2.4, R * 0.16, '#fffbe8'], [R * 0.16, R * 1.5, '#fffbe8'], [R * 0.7, R * 0.7, 'rgba(255,214,110,0.55)']]) {
      const gr = g.createRadialGradient(fx, fy, 0, fx, fy, 1);
      g.save(); g.translate(fx, fy); g.scale(rx, ry); g.translate(-fx, -fy);
      gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(255,214,110,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(fx, fy, 1, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  g.restore();
}
// Màu vệt chém / tia đánh theo bậc sáng của vũ khí; u: vị trí dọc dải ngũ sắc
export function weaponColor(tier, u = 0) {
  const T = GLOW_TIERS[tier];
  if (!T) return null;
  const c = T.c ? mixc(T.c, [255, 255, 255], tier >= 8 ? 0.25 : 0.12) : rainbowAt(u);
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); // dạng #rrggbb: các hiệu ứng trận đấu cần mã hex
}
export const rainbowColor = (u) => rgb(rainbowAt(u));

// ---------- Thần binh (+20): trận bát quái dưới chân, cột sáng, kiếm khí bay vòng quanh người ----------
// Vẽ theo đơn vị nhân vật, gốc giữa hai bàn chân. back: lớp sau lưng (trước khi vẽ người), front: lớp trước mặt.
const GOLD = [255, 205, 70];
const TRIGRAMS = [7, 6, 5, 4, 3, 2, 1, 0]; // càn, đoài, ly, chấn, tốn, khảm, cấn, khôn (vạch liền = 1)
const SWORDS = 3;
const ORBIT = { rx: 31, ry: 9, y: -33, speed: 1.25 };
const MOTES = Array.from({ length: 16 }, (_, i) => ({ a: (i * 2.39996) % (Math.PI * 2), r: 8 + ((i * 37) % 23), ph: (i * 0.618) % 1, sp: 0.35 + ((i * 13) % 7) * 0.05 }));
function soft(g, x, y, rx, ry, c, a) {
  g.save(); g.translate(x, y); g.scale(rx, ry);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, rgb(c, a)); gr.addColorStop(1, rgb(c, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
}
function bagua(g, t, b) {
  g.save();
  g.scale(1, 0.23);
  // nền sáng
  const gr = g.createRadialGradient(0, 0, 2, 0, 0, 40);
  gr.addColorStop(0, `rgba(255,226,140,${0.5 + 0.2 * b})`);
  gr.addColorStop(0.45, `rgba(255,184,60,${0.26 + 0.1 * b})`);
  gr.addColorStop(1, 'rgba(255,160,40,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 40, 0, Math.PI * 2); g.fill();
  g.strokeStyle = `rgba(255,230,150,${0.75 + 0.25 * b})`;
  g.lineCap = 'round';
  // hai vòng ngoài, vòng vạch chia độ quay chậm
  g.lineWidth = 1.3; g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 0.7; g.beginPath(); g.arc(0, 0, 32.5, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, 15, 0, Math.PI * 2); g.stroke();
  g.save(); g.rotate(t * 0.35);
  g.lineWidth = 0.9;
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; const r0 = i % 6 ? 33.6 : 32.8; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * 35.2, Math.sin(a) * 35.2); g.stroke(); }
  g.restore();
  // tám quẻ quay ngược chiều
  g.save(); g.rotate(-t * 0.22);
  g.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    g.save(); g.rotate((i / 8) * Math.PI * 2); g.translate(0, -23.5);
    for (let k = 0; k < 3; k++) {
      const yy = -3 + k * 3; const solid = (TRIGRAMS[i] >> (2 - k)) & 1;
      g.beginPath();
      if (solid) { g.moveTo(-4.2, yy); g.lineTo(4.2, yy); } else { g.moveTo(-4.2, yy); g.lineTo(-1.1, yy); g.moveTo(1.1, yy); g.lineTo(4.2, yy); }
      g.stroke();
    }
    g.restore();
  }
  g.restore();
  // âm dương ở giữa
  g.save(); g.rotate(t * 0.6);
  g.fillStyle = `rgba(255,236,170,${0.55 + 0.2 * b})`;
  g.beginPath(); g.arc(0, 0, 9, -Math.PI / 2, Math.PI / 2); g.arc(0, 4.5, 4.5, Math.PI / 2, -Math.PI / 2, true); g.arc(0, -4.5, 4.5, Math.PI / 2, -Math.PI / 2); g.fill();
  g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, -4.5, 1.2, 0, Math.PI * 2); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(0, 4.5, 1.2, 0, Math.PI * 2); g.fill();
  g.restore();
  // sóng sáng lan ra mỗi 2,4 giây
  const w = (t / 2.4) % 1;
  g.globalAlpha = (1 - w) * 0.8; g.lineWidth = 2.2 * (1 - w) + 0.4;
  g.beginPath(); g.arc(0, 0, 12 + w * 34, 0, Math.PI * 2); g.stroke();
  g.restore();
}
function jian(g, L, alpha) { // thanh kiếm ánh vàng, mũi hướng lên, tâm ở giữa thân
  g.globalCompositeOperation = 'lighter';
  soft(g, 0, -L * 0.08, 5.5, L * 0.62, [255, 200, 70], 0.55 * alpha);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = alpha;
  const gr = g.createLinearGradient(-1.3, 0, 1.3, 0);
  gr.addColorStop(0, '#ffcf4a'); gr.addColorStop(0.5, '#fffdf0'); gr.addColorStop(1, '#ffc23a');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(-1.25, L * 0.16); g.lineTo(-1.25, -L * 0.36); g.lineTo(0, -L * 0.52); g.lineTo(1.25, -L * 0.36); g.lineTo(1.25, L * 0.16); g.closePath(); g.fill();
  g.fillStyle = '#c8861e';
  g.beginPath(); g.moveTo(-3.6, L * 0.15); g.quadraticCurveTo(0, L * 0.11, 3.6, L * 0.15); g.lineTo(3.2, L * 0.21); g.quadraticCurveTo(0, L * 0.18, -3.2, L * 0.21); g.closePath(); g.fill();
  g.fillStyle = '#8a2a1e'; g.fillRect(-0.75, L * 0.21, 1.5, L * 0.21);
  g.fillStyle = '#ffd25a'; g.beginPath(); g.arc(0, L * 0.45, 1.15, 0, Math.PI * 2); g.fill();
}
function swords(g, t, front) {
  for (let i = 0; i < SWORDS; i++) {
    const a = t * ORBIT.speed + (i / SWORDS) * Math.PI * 2;
    // vệt kiếm khí theo quỹ đạo
    for (let k = 1; k <= 12; k++) {
      const aa = a - k * 0.07;
      if ((Math.sin(aa) >= 0) !== front) continue;
      const px = Math.cos(aa) * ORBIT.rx; const py = ORBIT.y + Math.sin(aa) * ORBIT.ry + Math.sin(t * 2.2 + i * 2.1) * 2.2;
      soft(g, px, py, 2.6 * (1 - k / 14), 2.6 * (1 - k / 14), GOLD, 0.42 * (1 - k / 13) * (front ? 1 : 0.6));
    }
    const z = Math.sin(a);
    if ((z >= 0) !== front) continue;
    const x = Math.cos(a) * ORBIT.rx;
    const y = ORBIT.y + z * ORBIT.ry + Math.sin(t * 2.2 + i * 2.1) * 2.2;
    const s = 0.82 + 0.18 * (z + 1) / 2;
    g.save();
    g.translate(x, y); g.rotate(-Math.cos(a) * 0.32 + Math.sin(t * 3 + i) * 0.06); g.scale(s, s);
    jian(g, 21, front ? 1 : 0.62);
    g.restore();
  }
}
function motes(g, t, front) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const m of MOTES) {
    const life = (t * m.sp + m.ph) % 1;
    const a = m.a + t * 0.4;
    if ((Math.sin(a) >= 0) !== front) continue;
    const x = Math.cos(a) * m.r;
    const y = Math.sin(a) * m.r * 0.23 - life * 88;
    const al = Math.sin(life * Math.PI);
    soft(g, x, y, 2.4, 2.4, [255, 214, 110], 0.5 * al);
    g.globalAlpha = al; g.fillStyle = '#fff4cc'; g.beginPath(); g.arc(x, y, 0.55, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
export function drawDivine(g, t, front) {
  const b = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.6);
  g.save();
  if (!front) {
    g.globalCompositeOperation = 'lighter';
    bagua(g, t, b);
    // cột sáng mờ bốc lên từ trận pháp: ba lớp hẹp dần, mờ dần lên trên
    for (const [w0, w1, al] of [[22, 13, 0.1], [13, 7, 0.12], [5, 2.5, 0.16]]) {
      const gr = g.createLinearGradient(0, 0, 0, -104);
      gr.addColorStop(0, `rgba(255,214,120,${al + 0.06 * b})`); gr.addColorStop(0.6, `rgba(255,214,120,${(al + 0.06 * b) * 0.35})`); gr.addColorStop(1, 'rgba(255,214,120,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-w0, 0); g.lineTo(-w1, -104); g.lineTo(w1, -104); g.lineTo(w0, 0); g.closePath(); g.fill();
    }
  }
  motes(g, t, front);
  g.globalCompositeOperation = 'lighter';
  swords(g, t, front);
  g.restore();
}
