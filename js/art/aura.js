// Sáng toàn thân theo bậc như vũ khí cường hoá (quái mạnh theo bậc quái; nhân vật chính, nhân vật máy theo cấp cường hoá áo):
// quầng sáng quanh người, viền màu, phủ màu nhẹ, vệt sáng quét qua người, hạt sáng bay lên; bậc 8 thêm trận bát quái và kiếm khí.
// Hai cách vẽ cho cùng một vẻ, để máy đỡ nặng:
// - Hình một ảnh (hiệp khách, yêu thú): mọi lớp sáng dựng MỘT LẦN cho mỗi ảnh và mỗi bậc (imageAura), mỗi khung chỉ vẽ chồng
//   theo đúng phép biến đổi của ảnh: sprites.js gọi auraUnder (trước ảnh), auraOver (sau ảnh), auraMotes (hạt sáng).
// - Hình ghép nhiều mảnh (nhân vật chính, người, thú): vẽ người vào tấm phụ độ phân giải thấp để lấy bóng hình (drawAura).
//   Mỗi nhân vật giữ tấm riêng; dáng đứng yên, nhảy thì bóng hình làm mới 10 lần/giây, đi bộ ~30 lần/giây, ra đòn thì mỗi khung.
import { GLOW_TIERS, drawDivine, rainbowColor, RAINBOW_RGB } from './glow.js';

const KREF = 2.4;   // điểm ảnh bóng hình cho 1 đơn vị nhân vật (vẻ chuẩn trên điện thoại)
const KLOW = 1.2;   // hình ghép nhiều mảnh: bóng hình dựng thưa hơn, viền và màu phủ đã mềm nên khó thấy khác
const P = 12;       // chừa mép tấm quầng sáng cho bóng nhoè

const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const breathAt = (t) => 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 1.6);
const colorOf = (T, u, t) => (T.c ? T.css || (T.css = rgb(T.c)) : rainbowColor(u + t * 0.25));
// độ đậm từng lớp theo bậc
const haloA = (T, b) => Math.min(1, (0.42 + 0.5 * T.k) * (0.7 + 0.4 * b));
const rimA = (T) => 0.45 + 0.4 * T.k;            // bậc thấp viền nhạt, bậc cao viền đậm
const rimB = (b) => 0.85 + 0.15 * b;
const tintA = (T) => 0.1 + 0.14 * T.k;
const sheenA = (T) => 0.22 + 0.18 * T.k;
const rimR = (T) => 0.9 + 0.35 * T.w;            // bề dày viền (đơn vị nhân vật)

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
// bỏ hẳn một tấm (iPhone giữ bộ nhớ tấm vẽ rất lâu nếu chỉ bỏ tham chiếu)
const free = (c) => { if (c) { c.width = 0; c.height = 0; } };
// tấm phụ dùng chung, chỉ nở ra khi cần to hơn
const pool = {};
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
// tấm riêng (giữ qua các khung): dựng lại khi đổi cỡ, xoá sạch trước khi vẽ
function own(c, w, h) {
  if (!c) c = document.createElement('canvas');
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.shadowColor = 'transparent';
  g.clearRect(0, 0, w, h);
  return [c, g];
}
// dải ngũ sắc chéo tấm (như bản gốc: từ góc trên trái xuống, nghiêng 0.4)
function rainbowFill(g, W, H, t) {
  const gr = g.createLinearGradient(0, 0, W * 0.4, H);
  for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, rainbowColor(i / 6 + t * 0.25));
  return gr;
}
// tô màu bóng hình src (W×H) vào tấm g đã xoá
function tintInto(g, src, W, H, T, t) {
  g.drawImage(src, 0, 0, W, H, 0, 0, W, H);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = T.c ? colorOf(T, 0, t) : rainbowFill(g, W, H, t);
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
}
// quầng sáng: thu nhỏ f lần rồi làm nhoè bằng bóng đổ (chạy được cả trên iPhone), phóng lại thành quầng mềm
function blurInto(g, src, W, H, f, T, color) {
  g.shadowColor = color;
  g.shadowBlur = 3 + 4 * T.k;
  g.shadowOffsetX = 4000;
  g.drawImage(src, 0, 0, W, H, P - 4000, P, W / f, H / f);
  g.shadowBlur = 1.5 + 2 * T.k;
  g.drawImage(src, 0, 0, W, H, P - 4000, P, W / f, H / f);
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetX = 0;
}
// viền: 8 bản bóng hình lệch quanh người (r: điểm ảnh tấm), chồng sẵn vào một tấm
function rimInto(g, src, W, H, r, a) {
  g.globalAlpha = a;
  for (let i = 0; i < 8; i++) {
    const an = (i / 8) * Math.PI * 2;
    g.drawImage(src, 0, 0, W, H, Math.cos(an) * r, Math.sin(an) * r, W, H);
  }
  g.globalAlpha = 1;
}
// vệt sáng quét chéo qua người, 2 giây một lượt: dải sáng cắt theo bóng hình mask, vào tấm phụ dùng chung
function sheenSheet(mask, W, H, t) {
  const [tmp, tg] = sheet('sheen', W, H);
  const ph = ((t / 2) % 1) * 1.6 - 0.3;
  if (ph + 0.05 <= 0 || ph - 0.05 >= 1) return null; // dải sáng đang ở ngoài người
  const at = (x) => Math.max(0, Math.min(1, x));
  const gr = tg.createLinearGradient(0, 0, W, H);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(at(ph - 0.05), 'rgba(255,255,255,0)');
  gr.addColorStop(at(ph), 'rgba(255,255,255,0.85)');
  gr.addColorStop(at(ph + 0.05), 'rgba(255,255,255,0)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  tg.fillStyle = gr;
  tg.fillRect(0, 0, W, H);
  tg.globalCompositeOperation = 'destination-in';
  tg.drawImage(mask, 0, 0, W, H, 0, 0, W, H);
  tg.globalCompositeOperation = 'source-over';
  return tmp;
}

// ---------- Hạt sáng bay lên quanh người (hệ toạ độ nhân vật, gốc giữa hai bàn chân) ----------
export function auraMotes(g, tier, t, box, A0 = 1) {
  const T = GLOW_TIERS[tier];
  if (!T) return;
  const [l, tp, r, b] = box;
  const n = 5 + Math.round(T.pn * 0.6);
  const cx = (l + r) / 2;
  const half = (r - l) * 0.28;
  const top = tp + (b - tp) * 0.15;
  const rad = 0.8 + 0.3 * T.k;
  g.save();
  for (let i = 0; i < n; i++) {
    const sd = (i * 0.618034) % 1;
    const sp = 0.35 + ((i * 7) % 5) * 0.08;
    const f = (t * sp + sd) % 1;
    const x = cx + (((i * 0.3819) % 1) * 2 - 1) * half + Math.sin(t * 2 + i) * 3;
    const y = b - 6 - f * (b - top);
    g.globalAlpha = A0 * Math.sin(f * Math.PI) * 0.9;
    g.fillStyle = i % 3 ? colorOf(T, i / n, t) : '#ffffff';
    g.beginPath();
    g.arc(x, y, (i % 3 ? 1.3 : 1.8) * rad, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
// Khung chứa người đang cử động (vung đòn, lùi khi trúng đòn) cộng quầng sáng: [trái, trên, phải, dưới]
export function auraBoxOf(h, w) {
  const x = w * 0.6 + 46;
  return [-x, -h * 1.22 - 26, x, 16];
}

// ---------- Hình một ảnh: lớp sáng dựng sẵn ----------
const built = new Map(); // ảnh|bậc|cỡ -> lớp
let builtPx = 0;
const BUILT_CAP = 5e6; // tổng điểm ảnh tối đa giữ lại (~20 MB), quá thì bỏ lớp lâu không dùng
function dropBuilt(key) {
  const L = built.get(key);
  if (!L) return;
  built.delete(key);
  builtPx -= L.px;
  for (const c of L.cvs) free(c);
}
// img: ảnh đã nạp; u: đơn vị nhân vật cho 1 điểm ảnh của ảnh. Trả về lớp dựng sẵn (null nếu chưa dựng được)
export function imageAura(img, tier, u) {
  const T = GLOW_TIERS[tier];
  if (!T || typeof document === 'undefined') return null;
  const key = `${img.src}|${tier}|${u.toFixed(4)}`;
  let L = built.get(key);
  if (L) { built.delete(key); built.set(key, L); return L; } // đưa về cuối hàng: vừa dùng
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;
  const c = KREF * u; // điểm ảnh lớp sáng cho 1 điểm ảnh của ảnh
  const pad = Math.ceil(22 * KREF); // chừa quanh hình (22 đơn vị nhân vật) cho viền và quầng sáng
  const W = Math.ceil(w * c) + pad * 2;
  const H = Math.ceil(h * c) + pad * 2;
  if (W * H > 1.5e6) return null;
  const rainbow = !T.c;
  // bóng hình trắng (lấy độ trong của ảnh)
  const mask = canvas(W, H);
  let g = mask.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, pad, pad, w * c, h * c);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  // bóng hình nửa cỡ cho vệt sáng quét (vệt mềm, không cần nét)
  const W2 = Math.ceil(W / 2);
  const H2 = Math.ceil(H / 2);
  const mask2 = canvas(W2, H2);
  mask2.getContext('2d').drawImage(mask, 0, 0, W2, H2);
  // bóng hình tô màu (ngũ sắc: tô lại mỗi khung vì màu trôi)
  let sil = null;
  if (!rainbow) { sil = canvas(W, H); tintInto(sil.getContext('2d'), mask, W, H, T, 0); }
  // viền: chồng 8 bản lệch (ngũ sắc: viền trắng, tô màu mỗi khung)
  const rim = canvas(W, H);
  rimInto(rim.getContext('2d'), sil || mask, W, H, rimR(T) * KREF, rimA(T));
  // quầng sáng một phần tư cỡ; ngũ sắc: dựng sẵn 5 quầng theo 5 màu gốc rồi pha theo thời gian
  const hw = Math.ceil(W / 4) + P * 2;
  const hh = Math.ceil(H / 4) + P * 2;
  const halos = (rainbow ? RAINBOW_RGB : [T.c]).map((col) => {
    const hc = canvas(hw, hh);
    blurInto(hc.getContext('2d'), mask, W, H, 4, T, rgb(col));
    return hc;
  });
  const cvs = [mask, mask2, sil, rim, ...halos].filter(Boolean);
  const px = cvs.reduce((s, cv) => s + cv.width * cv.height, 0);
  L = { T, tier, c, pad, W, H, W2, H2, hw, hh, mask, mask2, sil, rim, halos, rainbow, cvs, px };
  built.set(key, L);
  builtPx += px;
  for (const k of built.keys()) { if (builtPx <= BUILT_CAP || built.size <= 1) break; if (k !== key) dropBuilt(k); }
  return L;
}
// Quầng sáng và viền (vẽ TRƯỚC ảnh). g đang ở hệ toạ độ ảnh, ảnh nằm ở (x, y) theo điểm ảnh của ảnh
export function auraUnder(g, L, x, y, A0, t) {
  const { T } = L;
  const b = breathAt(t);
  const s = 1 / L.c; // điểm ảnh ảnh cho 1 điểm ảnh lớp sáng
  const ox = x - L.pad * s;
  const oy = y - L.pad * s;
  const A1 = g.globalAlpha;
  const op = g.globalCompositeOperation;
  // quầng sáng cộng màu
  g.globalCompositeOperation = 'lighter';
  const ha = A0 * haloA(T, b);
  const hs = 4 * s;
  const hx = ox - P * hs;
  const hy = oy - P * hs;
  if (L.rainbow) {
    const u = ((((t * 0.25) % 1) + 1) % 1) * L.halos.length;
    const i = Math.floor(u);
    const f = u - i;
    g.globalAlpha = ha * (1 - f);
    g.drawImage(L.halos[i % L.halos.length], hx, hy, L.hw * hs, L.hh * hs);
    g.globalAlpha = ha * f;
    g.drawImage(L.halos[(i + 1) % L.halos.length], hx, hy, L.hw * hs, L.hh * hs);
  } else {
    g.globalAlpha = ha;
    g.drawImage(L.halos[0], hx, hy, L.hw * hs, L.hh * hs);
  }
  // viền màu sát người, thở nhẹ
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = A0 * rimB(b);
  let rim = L.rim;
  if (L.rainbow) { const [c2, g2] = sheet('rimT', L.W, L.H); tintInto(g2, L.rim, L.W, L.H, T, t); rim = c2; }
  g.drawImage(rim, 0, 0, L.W, L.H, ox, oy, L.W * s, L.H * s);
  g.globalAlpha = A1;
  g.globalCompositeOperation = op;
}
// Phủ màu nhẹ và vệt sáng quét (vẽ SAU ảnh), cùng hệ toạ độ với auraUnder
export function auraOver(g, L, x, y, A0, t) {
  const { T } = L;
  const s = 1 / L.c;
  const ox = x - L.pad * s;
  const oy = y - L.pad * s;
  const A1 = g.globalAlpha;
  const op = g.globalCompositeOperation;
  // phủ màu nhẹ lên người, vẫn giữ màu vẽ gốc
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = A0 * tintA(T);
  let sil = L.sil;
  if (L.rainbow) { const [c2, g2] = sheet('silT', L.W, L.H); tintInto(g2, L.mask, L.W, L.H, T, t); sil = c2; }
  g.drawImage(sil, 0, 0, L.W, L.H, ox, oy, L.W * s, L.H * s);
  // vệt sáng quét chéo qua người
  const sh = sheenSheet(L.mask2, L.W2, L.H2, t);
  if (sh) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = A0 * sheenA(T);
    g.drawImage(sh, 0, 0, L.W2, L.H2, ox, oy, L.W * s, L.H * s);
  }
  g.globalAlpha = A1;
  g.globalCompositeOperation = op;
}

// ---------- Hình ghép nhiều mảnh ----------
const figs = new WeakMap(); // key (đối tượng look) -> tấm riêng của nhân vật đó
const loose = {}; // không có key: dùng chung, dựng lại mỗi khung
// Dáng đổi nhanh thì làm mới bóng hình mỗi khung; dáng chậm thì dùng lại một lúc (mili giây)
const KEEP = { idle: 100, jump: 100, fall: 100, walk: 30 };

// g: ngữ cảnh đang ở hệ toạ độ nhân vật (gốc giữa hai bàn chân); box [trái, trên, phải, dưới] chứa cả người lẫn quầng sáng
// draw(g2): vẽ người vào g2 (cùng hệ toạ độ nhân vật); mask: vẽ người để lấy bóng hình (không kèm vũ khí sáng)
// divine: bậc 8 có vẽ trận bát quái không (vũ khí +20 đã vẽ rồi thì thôi)
// key: đối tượng cố định của nhân vật (để giữ tấm riêng qua các khung); pose: { state, facing } để biết khi nào phải làm mới
export function drawAura(g, tier, t, box, draw, { mask = draw, divine = true, key = null, pose = null } = {}) {
  const T = GLOW_TIERS[tier];
  if (!T || typeof document === 'undefined') { draw(g); return; }
  const m = g.getTransform();
  const ds = Math.hypot(m.a, m.b) || 1;
  const k = Math.min(ds, KLOW); // điểm ảnh tấm phụ cho 1 đơn vị nhân vật
  const kh = Math.min(ds, KREF) / 4; // quầng sáng giữ độ phân giải như bản gốc
  const [l, tp, r, b] = box;
  const W = Math.ceil((r - l) * k);
  const H = Math.ceil((b - tp) * k);
  if (W < 4 || H < 4 || W * H > 2.5e6) { draw(g); return; }
  const breath = breathAt(t);
  const A0 = g.globalAlpha; // người đang mờ (choáng, gục) thì quầng sáng mờ theo
  let F = key && typeof key === 'object' ? figs.get(key) : loose;
  if (!F) figs.set(key, (F = {}));
  const state = (pose && pose.state) || 'idle';
  const sig = `${tier}|${W}|${H}|${kh.toFixed(3)}|${state}|${pose ? pose.facing : 1}|${pose ? pose.enh || 0 : 0}`;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  const hw = Math.ceil(W * (kh / k)) + P * 2;
  const hh = Math.ceil(H * (kh / k)) + P * 2;
  if (F === loose || F.sig !== sig || !(now - F.at < (KEEP[state] || 0))) {
    F.sig = sig;
    F.at = now;
    // 1) bóng hình người
    let o;
    [F.off, o] = own(F.off, W, H);
    o.setTransform(k, 0, 0, k, -l * k, -tp * k);
    mask(o);
    o.setTransform(1, 0, 0, 1, 0, 0);
    // 2) bóng hình tô màu
    let s;
    [F.sil, s] = own(F.sil, W, H);
    tintInto(s, F.off, W, H, T, t);
    // 3) quầng sáng
    let bg;
    [F.blur, bg] = own(F.blur, hw, hh);
    blurInto(bg, F.sil, W, H, k / kh, T, colorOf(T, 0, t));
    // 4) viền màu sát người: chồng sẵn 8 bản lệch
    let rg;
    [F.rim, rg] = own(F.rim, W, H);
    rimInto(rg, F.sil, W, H, rimR(T) * k, rimA(T));
  }
  const u = 1 / k; // đơn vị nhân vật cho 1 điểm ảnh tấm phụ
  const uh = 1 / kh;
  if (tier >= 8 && divine) drawDivine(g, t, false);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = A0 * haloA(T, breath);
  g.drawImage(F.blur, 0, 0, hw, hh, l - P * uh, tp - P * uh, hw * uh, hh * uh);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = A0 * rimB(breath);
  g.drawImage(F.rim, 0, 0, W, H, l, tp, W * u, H * u);
  g.restore();
  // 5) người
  draw(g);
  g.save();
  // 6) phủ màu nhẹ lên người, vẫn giữ màu vẽ gốc
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = A0 * tintA(T);
  g.drawImage(F.sil, 0, 0, W, H, l, tp, W * u, H * u);
  // 7) vệt sáng quét chéo qua người
  const sh = sheenSheet(F.off, W, H, t);
  if (sh) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = A0 * sheenA(T);
    g.drawImage(sh, 0, 0, W, H, l, tp, W * u, H * u);
  }
  g.restore();
  // 8) hạt sáng bay lên quanh người
  auraMotes(g, tier, t, box, A0);
  if (tier >= 8 && divine) drawDivine(g, t, true);
}
