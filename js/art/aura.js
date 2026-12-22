// Quái mạnh sáng toàn thân theo bậc như vũ khí cường hoá: quầng sáng quanh người, viền màu, phủ màu nhẹ,
// vệt sáng quét qua người, hạt sáng bay lên; bậc 8 thêm trận bát quái và kiếm khí như Thần binh.
// Vẽ người vào một tấm phụ (độ phân giải vừa phải) để lấy bóng hình, mỗi khung hình dựng lại vì người đang cử động.
import { GLOW_TIERS, drawDivine, rainbowColor } from './glow.js';

const pool = {};
// tấm phụ dùng chung, chỉ nở ra khi cần to hơn
function sheet(name, w, h) {
  let c = pool[name];
  if (!c) c = pool[name] = document.createElement('canvas');
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.shadowColor = 'transparent';
  g.clearRect(0, 0, w, h);
  return [c, g];
}
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// g: ngữ cảnh đang ở hệ toạ độ nhân vật (gốc giữa hai bàn chân); box [trái, trên, phải, dưới] chứa cả người lẫn quầng sáng
// draw(g2): vẽ người vào g2 (cùng hệ toạ độ nhân vật); mask: vẽ người để lấy bóng hình (không kèm vũ khí sáng)
// divine: bậc 8 có vẽ trận bát quái không (vũ khí +20 đã vẽ rồi thì thôi)
export function drawAura(g, tier, t, box, draw, { mask = draw, divine = true } = {}) {
  const T = GLOW_TIERS[tier];
  if (!T || typeof document === 'undefined') { draw(g); return; }
  const m = g.getTransform();
  const ds = Math.hypot(m.a, m.b) || 1;
  const k = Math.min(ds, 2.4); // điểm ảnh tấm phụ cho 1 đơn vị nhân vật
  const [l, tp, r, b] = box;
  const W = Math.ceil((r - l) * k);
  const H = Math.ceil((b - tp) * k);
  if (W < 4 || H < 4 || W * H > 2.5e6) { draw(g); return; }
  const breath = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.6);
  const A0 = g.globalAlpha; // người đang mờ (choáng, gục) thì quầng sáng mờ theo
  const rainbow = !T.c;
  const colorAt = (u) => (rainbow ? rainbowColor(u + t * 0.25) : rgb(T.c));
  // 1) bóng hình người
  const [off, o] = sheet('off', W, H);
  o.setTransform(k, 0, 0, k, -l * k, -tp * k);
  mask(o);
  o.setTransform(1, 0, 0, 1, 0, 0);
  // 2) bóng hình tô màu
  const [sil, s] = sheet('sil', W, H);
  s.drawImage(off, 0, 0, W, H, 0, 0, W, H);
  s.globalCompositeOperation = 'source-in';
  if (rainbow) {
    const gr = s.createLinearGradient(0, 0, W * 0.4, H);
    for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, colorAt(i / 6));
    s.fillStyle = gr;
  } else s.fillStyle = rgb(T.c);
  s.fillRect(0, 0, W, H);
  s.globalCompositeOperation = 'source-over';
  // 3) quầng sáng: thu nhỏ 4 lần rồi làm nhoè bằng bóng đổ (chạy được cả trên iPhone), phóng lại thành quầng mềm
  const q = 4;
  const P = 12; // chừa mép tấm nhỏ cho bóng nhoè
  const sw = Math.ceil(W / q) + P * 2;
  const sh = Math.ceil(H / q) + P * 2;
  const [blur, bg] = sheet('blur', sw, sh);
  bg.shadowColor = rainbow ? colorAt(0) : rgb(T.c);
  bg.shadowBlur = 3 + 4 * T.k;
  bg.shadowOffsetX = 4000;
  bg.drawImage(sil, 0, 0, W, H, P - 4000, P, W / q, H / q);
  bg.shadowBlur = 1.5 + 2 * T.k;
  bg.drawImage(sil, 0, 0, W, H, P - 4000, P, W / q, H / q);
  const u = 1 / k; // đơn vị nhân vật cho 1 điểm ảnh tấm phụ
  if (tier >= 8 && divine) drawDivine(g, t, false);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = A0 * Math.min(1, (0.42 + 0.5 * T.k) * (0.7 + 0.4 * breath));
  g.drawImage(blur, 0, 0, sw, sh, l - P * q * u, tp - P * q * u, sw * q * u, sh * q * u);
  // 4) viền màu sát người
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = A0 * (0.45 + 0.4 * T.k) * (0.85 + 0.15 * breath); // bậc thấp viền nhạt, bậc cao viền đậm
  const rr = 0.9 + 0.35 * T.w; // bề dày viền (đơn vị nhân vật)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.drawImage(sil, 0, 0, W, H, l + Math.cos(a) * rr, tp + Math.sin(a) * rr, W * u, H * u);
  }
  g.restore();
  // 5) người
  draw(g);
  g.save();
  // 6) phủ màu nhẹ lên người, vẫn giữ màu vẽ gốc
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = A0 * (0.1 + 0.14 * T.k);
  g.drawImage(sil, 0, 0, W, H, l, tp, W * u, H * u);
  // 7) vệt sáng quét chéo qua người, 2 giây một lượt
  const [tmp, tg] = sheet('tmp', W, H);
  const ph = ((t / 2) % 1) * 1.6 - 0.3;
  const gr = tg.createLinearGradient(0, 0, W, H);
  const at = (x) => Math.max(0, Math.min(1, x));
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  if (ph + 0.05 > 0 && ph - 0.05 < 1) {
    gr.addColorStop(at(ph - 0.05), 'rgba(255,255,255,0)');
    gr.addColorStop(at(ph), 'rgba(255,255,255,0.85)');
    gr.addColorStop(at(ph + 0.05), 'rgba(255,255,255,0)');
  }
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  tg.fillStyle = gr;
  tg.fillRect(0, 0, W, H);
  tg.globalCompositeOperation = 'destination-in';
  tg.drawImage(off, 0, 0, W, H, 0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = A0 * (0.22 + 0.18 * T.k);
  g.drawImage(tmp, 0, 0, W, H, l, tp, W * u, H * u);
  // 8) hạt sáng bay lên quanh người
  const n = 5 + Math.round(T.pn * 0.6);
  const cx = (l + r) / 2;
  const half = (r - l) * 0.28;
  const top = tp + (b - tp) * 0.15;
  for (let i = 0; i < n; i++) {
    const sd = (i * 0.618034) % 1;
    const sp = 0.35 + ((i * 7) % 5) * 0.08;
    const f = (t * sp + sd) % 1;
    const x = cx + (((i * 0.3819) % 1) * 2 - 1) * half + Math.sin(t * 2 + i) * 3;
    const y = b - 6 - f * (b - top);
    g.globalAlpha = A0 * Math.sin(f * Math.PI) * 0.9;
    g.fillStyle = i % 3 ? colorAt(i / n) : '#ffffff';
    g.beginPath();
    g.arc(x, y, (i % 3 ? 1.3 : 1.8) * (0.8 + 0.3 * T.k), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  if (tier >= 8 && divine) drawDivine(g, t, true);
}
