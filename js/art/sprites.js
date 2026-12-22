// Nhân vật ghép từ ảnh vẽ sẵn từng dáng: người (ba hệ, lính, cung thủ, phó tướng) và chủ tướng rời hai chân ở dáng đứng để thở, bước; thú gồm 4 dáng.
// Toạ độ tính theo tờ vẽ gốc, gốc ở giữa chỗ hai chân chạm đất, mặt quay sang phải.
// Ảnh chưa nạp xong hoặc nạp lỗi thì drawSprite trả về false, nơi gọi tự vẽ kiểu cũ.
import { ATLAS, BODY } from './atlas.js';
import { WEAPON_AXIS } from './weapons.js';
import { HK_AXIS } from './hkWeapons.js';
import { drawWeaponGlow, drawDivine, warmGlow, glowScale, weaponColor, rainbowColor } from './glow.js';
import { DANG } from './dang.js';
import { imageAura, auraUnder, auraOver, auraMotes, auraBoxOf } from './aura.js';
import { glowTier, MONS, lookSize } from '../data.js';
import { HK } from './hk.js';
import { wearSheet, loadWear, canWear, wearKey } from './mac.js';

const lerp = (a, b, t) => a + (b - a) * t;
const c01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => { const k = c01(t); return k * k * (3 - 2 * k); };
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) ** 3;

// ---------- Nạp ảnh ----------
const VARIANTS = ['hoa', 'thuy', 'loi'];
const sheets = new Map(); // tên tệp -> { lv: [gốc, 1/2, 1/4] }
const urlOf = (name) => new URL(`../../img/${name}.webp`, import.meta.url).href;

// Tờ hình người và thú (24 tờ, mỗi tờ ~6 MB khi giải nén): chỉ nạp tờ đang cần, lâu không vẽ thì bỏ.
// Nạp hết một lượt là ~150 MB, iPhone thiếu bộ nhớ sẽ tự tải lại trang giữa chừng.
const atlas = new Map(); // tên tệp -> { name, lv, ok, fail, wait, at, retry }
const KEEP_SHEETS = 8; // một vùng dùng nhiều nhất 7 tờ, thêm nhân vật chính
const IDLE_DROP = 120000; // không vẽ tới trong 2 phút thì bỏ
const GRACE = 4000; // vừa dùng xong thì chưa bỏ (nhân vật động vẽ tới mỗi khung hình; chân dung chỉ vẽ một lần rồi thôi)
let sweeping = 0;
function sheetOf(name) {
  let s = atlas.get(name);
  if (!s) atlas.set(name, (s = { name, lv: [], ok: false, fail: false, wait: null, at: 0, retry: 0 }));
  return s;
}
function loadSheet(s) {
  if (s.ok) return Promise.resolve(true);
  if (s.wait) return s.wait;
  const img = new Image();
  img.src = urlOf(s.name);
  s.wait = img.decode().then(() => {
    s.lv = [img]; s.ok = true; s.fail = false; s.wait = null; s.at = performance.now();
    dropIdle();
    if (!sweeping) sweeping = setInterval(dropIdle, 5000);
    return true;
  }, () => { s.fail = true; s.wait = null; s.retry = performance.now() + 8000; return false; }); // hỏng (mất mạng): vẽ tạm kiểu cũ, lát sau thử lại
  return s.wait;
}
// Đang vẽ tới tờ này: đã có thì đánh dấu vừa dùng, chưa có thì nạp
function ready(s) {
  const now = performance.now();
  s.at = now;
  if (s.ok) return true;
  if (!s.wait && now >= s.retry) loadSheet(s);
  return false;
}
function dropIdle() {
  const now = performance.now();
  const on = [...atlas.values()].filter((s) => s.ok).sort((a, b) => a.at - b.at);
  let n = on.length;
  for (const s of on) {
    const idle = now - s.at;
    if (idle < GRACE || (n <= KEEP_SHEETS && idle < IDLE_DROP)) break;
    const [img, ...small] = s.lv;
    s.ok = false;
    s.lv = [];
    img.src = '';
    for (const c of small) if (c) { c.width = 0; c.height = 0; }
    n--;
  }
}

// Nạp trước khi vào game: mọi yêu thú (nhỏ, cả bộ ~16 MB) và tờ hình của những nhân vật sắp thấy. looks: [[look, hệ]]
export function loadSprites({ looks = [], timeout = 12000, onProgress = null } = {}) {
  if (typeof Image === 'undefined') return Promise.resolve(false);
  const mons = Object.keys(MONS).map((n) => `yeu/${n}`).filter((n) => !sheets.has(n));
  const need = [...new Set(looks.map(([look, el]) => fileOf(look, el)).filter(Boolean))];
  let done = 0;
  const step = () => onProgress && onProgress(++done / (mons.length + need.length));
  const mon = async (name) => {
    const img = new Image();
    img.src = urlOf(name);
    try { await img.decode(); sheets.set(name, { lv: [img] }); } catch { /* thiếu ảnh thì dùng kiểu vẽ cũ */ }
    step();
  };
  const all = [...mons.map(mon), ...need.map((n) => loadSheet(sheetOf(n)).then(step))];
  return Promise.race([Promise.all(all).then(() => true), new Promise((r) => { setTimeout(() => r(false), timeout); })]);
}
// Hiệp khách vẽ một ảnh (nhân vật máy): chỉ nạp khi bản đồ cần, chưa nạp xong thì nơi gọi vẽ tạm kiểu cũ
const hkWait = new Map();
export function loadHK(keys) {
  if (typeof Image === 'undefined') return Promise.resolve(false);
  return Promise.all(keys.filter((k) => HK[k]).map((k) => {
    const name = `hk/${k}`;
    if (sheets.has(name)) return true;
    if (!hkWait.has(name)) {
      const img = new Image();
      img.src = urlOf(name);
      hkWait.set(name, img.decode().then(() => { sheets.set(name, { lv: [img] }); return true; }, () => false));
    }
    return hkWait.get(name);
  }));
}
// Bản thu nhỏ sẵn để hình không bị răng cưa khi vẽ nhỏ
function level(sheet, n) {
  if (!sheet.lv[n]) {
    const src = level(sheet, n - 1);
    const c = document.createElement('canvas');
    c.width = Math.ceil((src.naturalWidth || src.width) / 2);
    c.height = Math.ceil((src.naturalHeight || src.height) / 2);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, 0, 0, c.width, c.height);
    sheet.lv[n] = c;
  }
  return sheet.lv[n];
}

// Điểm thấp nhất (đơn vị tờ gốc) của nửa trên một hình (đầu, vai; bỏ vũ khí thõng phía dưới) khi xoay rot quanh gốc chân: để đặt dáng nằm có đầu sát đất. k: cỡ hình trong atlas so với tờ gốc
function lowest(p, k, rot) {
  if (p.low && p.low[0] === rot) return p.low[1];
  let m = 0;
  try {
    const c = document.createElement('canvas');
    c.width = p.w;
    c.height = p.h;
    const q = c.getContext('2d', { willReadFrequently: true });
    q.drawImage(p.s.lv[0], p.ax, p.ay, p.w, p.h, 0, 0, p.w, p.h);
    const d = q.getImageData(0, 0, p.w, p.h).data;
    const sn = Math.sin(rot);
    const cs = Math.cos(rot);
    m = -1e9;
    for (let y = 0; y < p.h * 0.45; y += 2) for (let x = 0; x < p.w; x += 2) if (d[(y * p.w + x) * 4 + 3] > 120) m = Math.max(m, ((p.x + x) * sn + (p.y + y) * cs) / k);
  } catch { m = 0; }
  p.low = [rot, m];
  return m;
}
// Dáng nằm ngửa còn thở: xoay hình trúng đòn quanh gốc chân, nhấc lên cho chạm đất. dx: dịch ra sau lưng (đơn vị tờ gốc)
function lie(g, p, k, b, dx, rot, draw) {
  const r = rot + b * 0.006;
  g.translate(dx, -lowest(p, k, rot) + 10);
  g.rotate(r);
  g.scale(1 + b * 0.008, 1);
  draw();
}

// ---------- Vẽ một bộ phận ----------
let Q = 1; // số điểm ảnh màn hình ứng với 1 đơn vị của bộ khung
let GLOW = null; // { tier, t }: vũ khí đang sáng theo cấp cường hoá (chỉ nhân vật chính vẽ nguyên dáng)
let AURA = null; // { tier, t, A0 }: hình một ảnh đang sáng toàn thân (lớp sáng dựng sẵn theo ảnh, xem aura.js)
function pick(p, s) {
  const e = Q * s;
  const n = e > 0.5 ? 0 : e > 0.25 ? 1 : 2;
  return [level(p.s, n), 1 << n];
}
// vẽ lát [y0, y1) (toạ độ tờ ảnh gốc) của bộ phận, gốc toạ độ hiện tại nằm ở (ox, oy)
function cut(g, p, img, d, y0, y1, ox, oy) {
  const a = Math.max(0, y0 - p.y);
  const hh = Math.min(p.h, y1 - p.y) - a;
  if (hh > 0) g.drawImage(img, p.ax / d, (p.ay + a) / d, p.w / d, hh / d, p.x - ox, p.y + a - oy, p.w, hh);
}
function rigid(g, p, px, py, X, Y, rot, sx, sy = sx) {
  const [img, d] = pick(p, Math.abs(sx));
  g.save();
  g.translate(X, Y);
  g.rotate(rot);
  g.scale(sx, sy);
  cut(g, p, img, d, -1e4, 1e4, px, py);
  if (GLOW && p.vk) drawWeaponGlow(g, p, p.s.lv[0], p.x - px, p.y - py, GLOW);
  g.restore();
}

// ---------- Số đo từng nhân vật ----------
// Người vẽ nguyên dáng: n tên atlas, one: chỉ một màu; u: đơn vị game cho 1 đơn vị tờ 4 dáng (người cao ~820); act: kiểu ra đòn
const WHOLE = {
  hero_hoa: { n: 'hoa', one: true, u: 0.081, act: 'slash' },
  hero_loi: { n: 'loi', one: true, u: 0.081, act: 'slash' },
  hero_thuy: { n: 'thuy', one: true, u: 0.079, act: 'spell' },
  soldier: { n: 'linh', u: 0.08, act: 'slash' },
  archer: { n: 'cung', u: 0.08, act: 'bow' },
  officer: { n: 'pho', u: 0.078, act: 'slash' },
};
const POSES = { slash: ['wind', 'cut1', 'cut2'], spell: ['wind', 'cut1'], bow: ['wind'] };
const WK = (n) => (n === 'than' || n === 'chanN' || n === 'chanF' || n === 'mi' ? 0.57 : 0.5); // cỡ hình trong atlas so với tờ 4 dáng
// Chủ tướng: mỗi dáng một hình vẽ liền, riêng dáng đứng rời chân và tua đao để thở, bước. Số là cỡ hình trong atlas so với tờ gốc (tướng cao ~850).
const LORD = { than: 0.85, chanN: 0.85, chanF: 0.85, tua: 0.85, mi: 0.85, wind: 0.85, cut1: 0.66, cut2: 0.66, hurt: 0.66 };
const LORD_U = 0.09; // 1 đơn vị tờ gốc = 0.09 đơn vị game
const BEASTS = { // u: đơn vị game cho 1 điểm ảnh
  boar: { name: 'heo', u: 0.122 }, tiger: { name: 'ho', u: 0.142 }, snake: { name: 'ran', u: 0.126 },
};
// Tên tờ hình của một nhân vật; null: không dùng tờ ghép (yêu thú, hiệp khách, dân làng)
function fileOf(look, element) {
  if (!look || look.mon || look.hk) return null;
  const el = VARIANTS.includes(element) ? element : 'hoa';
  if (look.beast) return BEASTS[look.beast] ? `${BEASTS[look.beast].name}_${el}` : null;
  if (look.kind === 'lord') return `tuong_${el}`;
  const W = WHOLE[look.kind || 'soldier'];
  return W ? (W.one ? W.n : `${W.n}_${el}`) : null;
}
const cache = new Map();
function partOf(file, name) {
  if (typeof Image === 'undefined') return null;
  const s = sheetOf(file);
  const b = ATLAS[file.split('_')[0]][name];
  return b ? { s, ax: b[0], ay: b[1], w: b[2], h: b[3], x: b[4], y: b[5] } : null;
}
// Nhân vật chính đang mặc đồ: hình ghép từ các món (mac.js). Ảnh món mới chưa nạp xong thì giữ hình đang có để khỏi chớp
const worn = new Map(); // hệ -> hình mặc đồ gần nhất
const wearsOf = (look) => { const W = look && look.wear && WHOLE[look.kind]; return W && W.one && canWear(W.n) ? W : null; };
function wearFigure(W, look, element) {
  const st = wearSheet(W.n, look.wear);
  if (!st) { const o = worn.get(W.n); return o && !o.st.dead ? o : null; }
  if (!st.F) {
    const base = figure({ kind: look.kind }, element);
    if (!base) return null;
    st.F = { ...base, st, glow: true, warm: null, P: { ...base.P, ...st.P } }; // mí mắt lấy từ tờ gốc
  }
  worn.set(W.n, st.F);
  return st.F;
}
// Hình của nhân vật này đã đủ để vẽ chưa (tờ hình của hệ và ảnh các món đang mặc)
export const wearReady = (look, element) => {
  const W = wearsOf(look);
  if (W && !wearSheet(W.n, look.wear)) return false;
  const file = typeof Image === 'undefined' ? null : fileOf(look, element);
  return !file || sheetOf(file).ok;
};
export const loadLook = (look, element) => {
  const W = wearsOf(look);
  const file = typeof Image === 'undefined' ? null : fileOf(look, element);
  return Promise.all([W ? loadWear(W.n, look.wear) : true, file ? loadSheet(sheetOf(file)) : true]);
};
function figure(look, element) {
  const wear = wearsOf(look);
  if (wear) { const f = wearFigure(wear, look, element); if (f) return f; }
  if (look && look.mon) return monFigure(look.mon);
  if (look && look.hk) return hkFigure(look.hk);
  const beast = look && look.beast;
  const kind = beast || (look && look.kind) || 'soldier';
  const key = `${kind}|${element}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const el = VARIANTS.includes(element) ? element : 'hoa';
  let F = null;
  if (beast) {
    const B = BEASTS[beast];
    if (!B) return null;
    F = { beast, u: B.u, P: {} };
    for (const n of ['idle', 'attack', 'hurt', 'down']) F.P[n] = partOf(`${B.name}_${el}`, n);
  } else if (kind === 'lord') {
    F = { lord: true, u: LORD_U, P: {} };
    for (const n in LORD) F.P[n] = partOf(`tuong_${el}`, n);
  } else {
    const W = WHOLE[kind];
    if (!W) return null;
    const file = W.one ? W.n : `${W.n}_${el}`;
    F = { whole: true, u: W.u, act: W.act, B: BODY[W.n], P: {} };
    for (const n of ['than', 'chanN', 'chanF', 'mi', 'hurt', 'cheer', ...POSES[W.act]]) F.P[n] = partOf(file, n);
    const ax = W.one && WEAPON_AXIS[W.n];
    if (ax) { F.glow = true; for (const n in F.P) if (ax[n] && F.P[n]) F.P[n].vk = { n: W.n, pc: n, axis: ax[n] }; }
  }
  if (Object.values(F.P).some((p) => !p)) return null;
  F.sh = Object.values(F.P)[0].s;
  F.seed = [...key].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 997, 7) / 997; // lệch nhịp chớp mắt giữa các nhân vật
  cache.set(key, F);
  return F;
}
export const hasSprite = (look, element) => { const F = figure(look, element); return !!F && !(F.sh && F.sh.fail); };

// ---------- Thú dữ: đổi dáng kèm co giãn ----------
function drawBeast(g, F, state, t, p, phase) {
  let n = 'idle';
  let x = 0;
  let y = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let skew = 0;
  const snake = F.beast === 'snake';
  const b = Math.sin(t * (snake ? 2 : 2.6));
  if (state === 'walk') {
    const s = Math.sin(phase);
    y = -Math.abs(s) * (snake ? 0.8 : 3.2);
    rot = Math.cos(phase) * (snake ? 0.015 : 0.055);
    sx = 1 + Math.cos(phase * 2) * (snake ? 0.05 : 0.025);
    sy = 2 - sx;
    skew = snake ? s * 0.07 : -0.03;
  } else if (state === 'attack') {
    if (p < 0.4) { const e = ease(p / 0.3); sy = 1 - 0.13 * e; sx = 1 + 0.08 * e; x = -6 * e; rot = -0.05 * e; } else if (p < 0.8) {
      const e = easeOut(c01((p - 0.4) / 0.14));
      const back = ease(c01((p - 0.66) / 0.14));
      n = 'attack'; x = lerp(-6, 9, e) - back * 5; y = -5 * Math.sin(c01((p - 0.4) / 0.4) * Math.PI) * (snake ? 0.2 : 1); sx = lerp(0.9, 1.04, e); sy = lerp(1.06, 0.99, e); rot = lerp(-0.1, 0.03, e);
    } else { const e = (p - 0.8) / 0.2; sy = 1 - 0.06 * Math.cos(e * Math.PI * 1.5) * (1 - e); sx = 2 - sy; x = 4 * (1 - e); }
  } else if (state === 'cast') {
    n = 'attack'; x = Math.sin(t * 46) * 0.7; sy = 1 + Math.sin(t * 9) * 0.02; sx = 1.02; rot = -0.06;
  } else if (state === 'hit') {
    if (p < 0.75) { const e = easeOut(c01(p / 0.16)) * (1 - ease(c01((p - 0.5) / 0.25))); n = 'hurt'; x = -8 * e + Math.sin(p * 60) * 1.2 * (1 - p); rot = -0.1 * e; sy = 1 + 0.04 * e; sx = 1 - 0.04 * e; } else { const e = (p - 0.75) / 0.25; sy = 1 - 0.06 * Math.cos(e * Math.PI * 1.5) * (1 - e); sx = 2 - sy; }
  } else if (state === 'down') {
    n = 'down'; sy = 1 + b * 0.015;
  } else if (state === 'cheer') {
    const j = Math.abs(Math.sin(t * 5.2)); y = -j * 5; sy = 0.95 + j * 0.08; sx = 2 - sy;
  } else { sy = 1 + b * 0.018; sx = 1 - b * 0.01; skew = snake ? Math.sin(t * 1.5) * 0.055 : 0; }
  const q = F.P[n];
  g.save();
  g.translate(x, y + 1);
  g.rotate(rot);
  g.transform(1, 0, skew, 1, 0, 0);
  g.scale(F.u, F.u);
  rigid(g, q, q.x + q.w / 2, q.y + q.h, 0, 0, 0, sx, sy);
  g.restore();
}

// ---------- Yêu thú một ảnh: co giãn, lao tới, giật lùi, chớp trắng khi trúng đòn ----------
// Ảnh img/yeu/<tên>.webp đã cắt sát và quay mặt sang phải; gốc ở giữa mép dưới ảnh
function monFigure(name) {
  const key = `mon|${name}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const M = MONS[name];
  const s = M && sheets.get(`yeu/${name}`);
  if (!s) return null;
  const img = s.lv[0];
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const F = {
    mon: name, M, u: M.h / h, w: M.h * (w / h), h: M.h, fly: !!M.fly, wide: M.ar > 0.9,
    P: { mon: { s, ax: 0, ay: 0, w, h, x: -w / 2, y: -h } },
    seed: [...name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 997, 7) / 997,
  };
  cache.set(key, F);
  return F;
}
// Hiệp khách: đầu ở cao HK_H đơn vị như nhân vật chính, gốc đặt ở giữa hai bàn chân (vũ khí giơ sang phải nên ảnh lệch)
export const HK_H = 70;
function hkFigure(name) {
  const key = `hk|${name}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const D = HK[name];
  const s = D && sheets.get(`hk/${name}`);
  if (!s) return null;
  const [, ar, cx, top] = D;
  const img = s.lv[0];
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const H = HK_H / (1 - top);
  const M = { h: H, ar, face: [cx, top + 0.2, 0.36] };
  const F = {
    mon: name, M, u: H / h, w: H * (w / h), h: H, fly: false, wide: false, glow: !!HK_AXIS[name],
    P: { mon: { s, ax: 0, ay: 0, w, h, x: -w * cx, y: -h } },
    seed: [...name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 997, 7) / 997,
  };
  if (F.glow) F.P.mon.vk = { n: name, pc: 'mon', axis: HK_AXIS[name] };
  cache.set(key, F);
  return F;
}
// ---------- Dáng đánh của chủ tướng (chỉ dùng trong trận) ----------
// Mỗi người một tờ 5 dáng (img/dang, số liệu ở dang.js), vào trận mới nạp; cắt rời từng dáng rồi bỏ tờ gốc. Giữ một người, lâu không vẽ thì bỏ.
const dang = new Map(); // tên -> { P, at, wait, retry }
const DANG_IDLE = 45000;
let dangTimer = 0;
export const hasDang = (look) => !!(look && look.mon && DANG[look.mon]);
function freeDang(name) {
  const D = dang.get(name);
  if (!D || !D.P) return;
  for (const q of Object.values(D.P)) for (const c of [q.s.lv[0], ...Object.values(q.tint || {})]) { c.width = 0; c.height = 0; }
  dang.delete(name);
}
function sweepDang() {
  const now = performance.now();
  for (const [n, D] of dang) if (D.P && now - D.at > DANG_IDLE) freeDang(n);
  if (!dang.size) { clearInterval(dangTimer); dangTimer = 0; }
}
export function loadDang(name, tier = 0) {
  if (typeof Image === 'undefined' || !DANG[name]) return Promise.resolve(false);
  let D = dang.get(name);
  if (!D) dang.set(name, (D = { P: null, at: 0, wait: null, retry: 0 }));
  if (D.P) return Promise.resolve(true);
  if (D.wait) return D.wait;
  if (performance.now() < D.retry) return Promise.resolve(false);
  const img = new Image();
  img.src = urlOf(`dang/${name}`);
  D.wait = img.decode().then(() => {
    const P = {};
    for (const [k, [sx, sy, w, h, x, y]] of Object.entries(DANG[name])) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d').drawImage(img, sx, sy, w, h, 0, 0, w, h);
      c.src = `dang|${name}|${k}`; // khoá cho lớp sáng dựng sẵn (aura.js nhận ảnh theo src)
      P[k] = { s: { lv: [c] }, ax: 0, ay: 0, w, h, x, y };
    }
    img.src = '';
    const now = performance.now();
    for (const [n, o] of dang) if (n !== name && o.P && now - o.at > GRACE) freeDang(n); // người của trận trước
    D.P = P; D.wait = null; D.at = now;
    if (!dangTimer) dangTimer = setInterval(sweepDang, 15000);
    // dựng sẵn lớp sáng từng dáng, mỗi nhịp một dáng cho khỏi khựng
    const F = tier && monFigure(name);
    if (F) Object.values(P).forEach((q, i) => setTimeout(() => { if (D.P === P) imageAura(q.s.lv[0], tier, F.u); }, 120 + i * 90));
    return true;
  }, () => { D.wait = null; D.retry = performance.now() + 8000; return false; });
  return D.wait;
}
function dangOf(name) {
  const D = dang.get(name);
  if (!D || !D.P) { loadDang(name); return null; }
  D.at = performance.now();
  return D.P;
}
// Khung bao đủ rộng cho mọi dáng, theo đơn vị nhân vật
function dangBox(F) {
  const B = monBox(F, null);
  for (const [, , w, h, x, y] of Object.values(DANG[F.mon])) {
    B[0] = Math.min(B[0], Math.floor(x * F.u) - 12);
    B[1] = Math.min(B[1], Math.floor(y * F.u) - 7);
    B[2] = Math.max(B[2], Math.ceil((x + w) * F.u) + 12);
  }
  return B;
}
// Đầu vũ khí lúc ra đòn cách gốc bao xa (đơn vị nhân vật)
export const dangReach = (look) => { const F = hasDang(look) && monFigure(look.mon); if (!F) return 0; const [, , w, , x] = DANG[look.mon].chem; return (x + w) * F.u; };
// since: đã ở trạng thái này bao lâu (giây), để ngã rồi mới gục
function drawDang(g, F, P, state, t, p, since) {
  const b = Math.sin(t * 2.4 + F.seed * 6);
  let q = null;
  let x = 0;
  let y = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let flash = 0;
  let dark = 0;
  if (state === 'attack') {
    const k = F.M.magic ? 0.2 : 0.36; // người dùng phép ra tay sớm hơn: tia phép rời tay ở khoảng 1/5 nhịp
    if (p < k) {
      const e = easeOut(c01(p / k / 0.6));
      q = P.vung; x = lerp(2, -5, e); rot = lerp(0.03, -0.05, e); sy = lerp(0.95, 1.02, e); sx = 2 - sy;
    } else if (p < 0.88) {
      const e = easeOut(c01((p - k) / 0.13));
      const back = ease(c01((p - 0.7) / 0.18));
      q = P.chem; x = lerp(-9, 5, e) - back * 3; rot = lerp(-0.07, 0.03, e) * (1 - back); sx = lerp(1.09, 1, e); sy = lerp(0.94, 1, e);
    } else { const e = (p - 0.88) / 0.12; q = F.P.mon; sy = 1 - 0.05 * (1 - e); sx = 2 - sy; x = 3 * (1 - e); }
  } else if (state === 'cast') {
    const e = easeOut(c01(p / 0.18));
    q = P.chieu; sy = lerp(0.9, 1, e) + Math.sin(t * 9) * 0.012; sx = lerp(1.08, 1, e); x = Math.sin(t * 46) * 0.6; flash = 0.5 * (1 - c01(p / 0.22)) + 0.06 + 0.05 * Math.sin(t * 14);
  } else if (state === 'hit') {
    if (p < 0.8) {
      const e = easeOut(c01(p / 0.16)) * (1 - ease(c01((p - 0.55) / 0.25)));
      q = P.dau; x = -7 * e + Math.sin(p * 60) * 1.2 * (1 - p); rot = -0.05 * e; flash = 0.75 * (1 - c01(p / 0.3));
    } else { const e = (p - 0.8) / 0.2; q = F.P.mon; sy = 1 - 0.06 * Math.cos(e * Math.PI * 1.5) * (1 - e); sx = 2 - sy; }
  } else if (state === 'down') {
    if (since < 0.24) { const e = easeOut(since / 0.24); q = P.dau; x = -8 * e; y = -3 * Math.sin(e * Math.PI); rot = -0.12 * e; flash = 0.5 * (1 - e); } else {
      const e = easeOut(c01((since - 0.24) / 0.22));
      q = P.guc; sy = lerp(1.06, 1, e) + b * 0.008; sx = lerp(0.96, 1, e); dark = 0.14 * e;
    }
  } else return false;
  g.save();
  g.translate(x, y + 1);
  g.rotate(rot);
  g.scale(F.u * sx, F.u * sy);
  const L = AURA && imageAura(q.s.lv[0], AURA.tier, F.u);
  if (L) auraUnder(g, L, q.x, q.y, AURA.A0, AURA.t);
  g.drawImage(q.s.lv[0], q.x, q.y, q.w, q.h);
  if (flash > 0 || dark > 0) {
    g.globalAlpha = Math.min(1, flash || dark);
    g.drawImage(tinted(F, flash > 0 ? '#ffffff' : '#1a1426', q), q.x, q.y, q.w, q.h);
  }
  if (L) auraOver(g, L, q.x, q.y, AURA.A0, AURA.t);
  g.restore();
  return true;
}
// Bản tô một màu của ảnh (trắng: chớp khi trúng đòn; tối: nằm gục), tạo một lần
function tinted(F, color, part = F.P.mon) {
  const T = part.tint ||= {};
  if (!T[color]) {
    const src = part.s.lv[0];
    const c = document.createElement('canvas');
    c.width = part.w;
    c.height = part.h;
    const q = c.getContext('2d');
    q.drawImage(src, 0, 0);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = color;
    q.fillRect(0, 0, c.width, c.height);
    T[color] = c;
  }
  return T[color];
}
// Điểm thấp nhất (đơn vị ảnh) của cả hình khi xoay rot quanh gốc: để nằm gục mà không lún xuống đất
function monLowest(F, rot) {
  const q = F.P.mon;
  if (q.low && q.low[0] === rot) return q.low[1];
  let m = 0;
  try {
    const c = document.createElement('canvas');
    c.width = q.w;
    c.height = q.h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(q.s.lv[0], 0, 0);
    const d = g.getImageData(0, 0, q.w, q.h).data;
    const sn = Math.sin(rot);
    const cs = Math.cos(rot);
    m = -1e9;
    for (let y = 0; y < q.h; y += 2) for (let x = 0; x < q.w; x += 2) if (d[(y * q.w + x) * 4 + 3] > 120) m = Math.max(m, (q.x + x) * sn + (q.y + y) * cs);
  } catch { m = 0; }
  q.low = [rot, m];
  return m;
}
function drawMon(g, F, state, t, p, phase) {
  const q = F.P.mon;
  let x = 0;
  let y = 0;
  let sx = 1;
  let sy = 1;
  let rot = 0;
  let flash = 0;
  const b = Math.sin(t * 2.4 + F.seed * 6);
  // bay lơ lửng: nhấp nhô trên đất
  const hover = F.fly ? -7 - Math.sin(t * 2.1 + F.seed * 6) * 3 : 0;
  if (state === 'walk') {
    const s = Math.sin(phase);
    if (F.fly) { y = Math.sin(phase * 0.5) * 2; rot = Math.cos(phase * 0.5) * 0.05; } else {
      y = -Math.abs(s) * (F.wide ? 3.2 : 2.4);
      rot = Math.cos(phase) * (F.wide ? 0.055 : 0.045);
      sx = 1 + Math.cos(phase * 2) * 0.025;
      sy = 2 - sx;
    }
  } else if (state === 'attack') {
    if (p < 0.4) { const e = ease(p / 0.3); sy = 1 - 0.11 * e; sx = 1 + 0.07 * e; x = -7 * e; rot = -0.07 * e; } else if (p < 0.8) {
      const e = easeOut(c01((p - 0.4) / 0.14));
      const back = ease(c01((p - 0.66) / 0.14));
      x = lerp(-7, 12, e) - back * 6; y = -6 * Math.sin(c01((p - 0.4) / 0.4) * Math.PI); sx = lerp(0.92, 1.06, e); sy = lerp(1.07, 0.98, e); rot = lerp(-0.1, 0.07, e);
    } else { const e = (p - 0.8) / 0.2; sy = 1 - 0.06 * Math.cos(e * Math.PI * 1.5) * (1 - e); sx = 2 - sy; x = 6 * (1 - e); }
  } else if (state === 'cast') {
    x = Math.sin(t * 46) * 0.8; sy = 1 + Math.sin(t * 9) * 0.03; sx = 1.02; rot = -0.05; flash = 0.12 + 0.08 * Math.sin(t * 14);
  } else if (state === 'hit') {
    if (p < 0.75) {
      const e = easeOut(c01(p / 0.16)) * (1 - ease(c01((p - 0.5) / 0.25)));
      x = -9 * e + Math.sin(p * 60) * 1.4 * (1 - p); rot = -0.12 * e; sy = 1 + 0.04 * e; sx = 1 - 0.05 * e; flash = 0.8 * (1 - c01(p / 0.3));
    } else { const e = (p - 0.75) / 0.25; sy = 1 - 0.06 * Math.cos(e * Math.PI * 1.5) * (1 - e); sx = 2 - sy; }
  } else if (state === 'cheer') {
    const j = Math.abs(Math.sin(t * 5.2)); y = -j * 6; sy = 0.95 + j * 0.08; sx = 2 - sy;
  } else if (state !== 'down') { sy = 1 + b * 0.02; sx = 1 - b * 0.012; }
  g.save();
  if (state === 'down') {
    // thân cao ngã ngửa ra sau; thân ngang, rắn, vật bay thì gục bẹp xuống đất
    const tall = !F.wide && !F.fly;
    g.scale(F.u, F.u);
    if (tall) {
      const r = -1.42;
      g.translate(q.h * 0.42, -monLowest(F, r) + 2);
      g.rotate(r + b * 0.004);
      g.scale(1 + b * 0.01, 1);
    } else {
      g.translate(0, 2);
      g.rotate(-0.05);
      g.scale(1.1, 0.6 + b * 0.012);
    }
    const LD = AURA && imageAura(q.s.lv[0], AURA.tier, F.u);
    if (LD) auraUnder(g, LD, q.x, q.y, AURA.A0, AURA.t);
    g.drawImage(pick(q, 1)[0], q.x, q.y, q.w, q.h);
    g.globalAlpha = 0.32;
    g.drawImage(tinted(F, '#1a1426'), q.x, q.y, q.w, q.h);
    if (LD) auraOver(g, LD, q.x, q.y, AURA.A0, AURA.t);
    g.restore();
    return;
  }
  g.translate(x, y + hover + 1);
  g.rotate(rot);
  g.scale(F.u * sx, F.u * sy);
  const [img] = pick(q, Math.max(sx, sy));
  const L = AURA && imageAura(q.s.lv[0], AURA.tier, F.u); // sáng toàn thân: quầng, viền dựng sẵn theo ảnh
  if (L) auraUnder(g, L, q.x, q.y, AURA.A0, AURA.t);
  g.drawImage(img, q.x, q.y, q.w, q.h);
  if (GLOW && q.vk) drawWeaponGlow(g, q, q.s.lv[0], q.x, q.y, GLOW); // vũ khí hiệp khách đã cường hoá
  if (flash > 0) {
    g.globalAlpha = Math.min(1, flash);
    g.drawImage(tinted(F, '#ffffff'), q.x, q.y, q.w, q.h);
  }
  if (L) auraOver(g, L, q.x, q.y, AURA.A0, AURA.t);
  g.restore();
}
// Khung bao theo đơn vị nhân vật: mặt lấy từ MONS.face, cả người lấy cỡ ảnh
function monBox(F, crop) {
  const [fx, fy, fs] = F.M.face;
  const top = -F.h + (F.fly ? -10 : 0);
  const cx = (fx - 0.5) * F.w;
  const cy = top + fy * F.h;
  const S = fs * F.h;
  const r = (v) => Math.round(v);
  if (crop === 'face') return [r(cx - S / 2), r(cy - S / 2), r(cx + S / 2), r(cy + S / 2)];
  if (crop === 'head') return [r(cx - S * 0.6), r(cy - S * 0.6), r(cx + S * 0.6), r(cy + S * 0.6)];
  if (crop === 'bust') return [r(cx - S), r(cy - S * 0.8), r(cx + S), r(cy + S * 1.2)];
  return [r(-F.w / 2 - 14), r(top - 8), r(F.w / 2 + 16), 6];
}

// ---------- Chủ tướng: đổi dáng vẽ sẵn ----------
// vẽ mảnh n, điểm (px, py) của hình đặt vào (X, Y); toạ độ theo tờ gốc, tính từ giữa hai bàn chân
function piece(g, F, n, px = 0, py = 0, X = px, Y = py, rot = 0, sx = 1, sy = sx) {
  const k = LORD[n];
  rigid(g, F.P[n], px * k, py * k, X, Y, rot, sx / k, sy / k);
}
// o: breath, lean, y: thân; aN, aF, upN, upF: góc và độ nhấc từng chân; tail: góc tua đao; shut: nhắm mắt
function stand(g, F, { breath = 0, lean = 0, y = 0, aN = 0, aF = 0, upN = 0, upF = 0, tail = 0, shut = false }) {
  piece(g, F, 'chanF', 90, -165, 90, -165 + y * 0.5 - upF, aF);
  piece(g, F, 'chanN', -100, -165, -100, -165 + y * 0.5 - upN, aN);
  g.save();
  g.translate(0, -150 + y);
  g.rotate(lean);
  g.scale(1 - breath * 0.5, 1 + breath);
  g.translate(0, 150);
  piece(g, F, 'tua', -273, -188, -273, -188, tail);
  piece(g, F, 'than');
  if (shut) piece(g, F, 'mi');
  g.restore();
}
// Vệt đao: từ sau gáy, vòng qua đầu, bổ xuống trước mặt
const ARC = { cx: 60, cy: -480, rl: 640, rr: 806, ry: 610, a0: Math.PI + 0.05, a1: Math.PI * 2 - 0.1, a2: Math.PI * 2 + 0.3 };
const arcAt = (p) => (p < 0.45 ? lerp(ARC.a0, ARC.a1, easeIn(c01((p - 0.36) / 0.065))) : lerp(ARC.a1, ARC.a2, easeOut(c01((p - 0.45) / 0.07))));
let BARE = false; // đang diễn chiêu có vệt chém riêng: khỏi vẽ vệt vung vũ khí
function sweep(g, p, trail) {
  if (BARE) return;
  const f = p < 0.56 ? 1 : 1 - (p - 0.56) / 0.2;
  if (p < 0.37 || f <= 0) return;
  const head = arcAt(p);
  const tail = Math.max(ARC.a0, lerp(ARC.a0, ARC.a2, ease(c01((p - 0.45) / 0.3))));
  if (head - tail < 0.02) return;
  const { tier = 0 } = typeof trail === 'string' ? {} : trail;
  let color = typeof trail === 'string' ? trail : trail.color;
  // ngũ sắc: dải cầu vồng chạy dọc vệt chém
  if (tier === 7 && g.createConicGradient) {
    const cg = g.createConicGradient(ARC.a0, ARC.cx, ARC.cy);
    for (let i = 0; i <= 10; i++) cg.addColorStop(((ARC.a2 - ARC.a0) * i) / 10 / (Math.PI * 2), rainbowColor(i / 10));
    cg.addColorStop(1, rainbowColor(1));
    color = cg;
  }
  const at = (a, r) => { const c = Math.cos(a); return [ARC.cx + (c < 0 ? ARC.rl : ARC.rr) * c * r, ARC.cy + ARC.ry * Math.sin(a) * r]; };
  const band = (wide, outer = 1) => {
    g.beginPath();
    for (let i = 0; i <= N; i++) g.lineTo(...at(lerp(tail, head, i / N), outer));
    for (let i = N; i >= 0; i--) g.lineTo(...at(lerp(tail, head, i / N), outer - wide * easeOut(i / N)));
    g.fill();
  };
  g.save();
  g.globalCompositeOperation = 'lighter';
  const N = 26;
  // bậc cao: thêm một dải sáng mờ rộng bao ngoài
  if (tier >= 5) { g.globalAlpha = (tier >= 8 ? 0.32 : 0.2) * f; g.fillStyle = color; band(tier >= 8 ? 0.46 : 0.38, 1.06); }
  for (const [c, al, wide] of [[color, tier ? 0.62 : 0.5, 0.26], ['#ffffff', 0.7, 0.09]]) {
    g.globalAlpha = al * f;
    g.fillStyle = c;
    band(wide);
  }
  // thần binh: sao vàng lấp lánh rắc theo vệt
  if (tier >= 8) {
    for (let i = 0; i < 16; i++) {
      const u = ((i * 0.618) % 1);
      const a = lerp(tail, head, u);
      const [x, y] = at(a, 1 - 0.3 * (((i * 0.37) % 1)));
      const tw = 0.5 + 0.5 * Math.sin(p * 90 + i * 2.3);
      const r = 16 + 14 * tw;
      g.globalAlpha = f * (0.5 + 0.5 * tw) * easeOut(u);
      g.fillStyle = '#fff6d0';
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x, y - r * 0.18); g.lineTo(x + r, y); g.lineTo(x, y + r * 0.18); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.18, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.18, y); g.closePath(); g.fill();
    }
  }
  g.restore();
}
function drawLord(g, F, state, t, p, phase, color) {
  const b = Math.sin(t * 2.5);
  // đặt một dáng: dịch, nghiêng và co giãn quanh bàn chân
  const put = (n, { x = 0, y = 0, rot = 0, sx = 1, sy = 1 } = {}) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(sx, sy); piece(g, F, n); g.restore(); };
  const squat = (e, more) => { g.save(); g.scale(1 + 0.05 * e, 1 - 0.07 * e); stand(g, F, { tail: 0.1 * e, ...more }); g.restore(); };
  const settle = (k) => squat(Math.cos(k * Math.PI * 1.5) * (1 - k), { tail: -0.35 * Math.cos(k * 7) * (1 - k) });
  g.save();
  g.scale(F.u, F.u);
  if (state === 'walk') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    stand(g, F, { aN: -s * 0.34, aF: s * 0.34, upN: Math.max(0, c) * 34, upF: Math.max(0, -c) * 34, y: -Math.abs(c) * 16, lean: 0.035 + s * 0.012, tail: 0.28 + Math.sin(phase * 2) * 0.12 });
  } else if (state === 'jump') {
    stand(g, F, { aN: 0.3, aF: -0.42, upN: 26, upF: 44, lean: 0.06, breath: 0.03, tail: 0.5 });
  } else if (state === 'fall') {
    put('wind', { sy: 1.02, sx: 0.99, rot: -0.03 });
  } else if (state === 'attack') {
    if (p < 0.08) squat(easeOut(p / 0.08));
    else if (p < 0.4) {
      const e = c01((p - 0.08) / 0.16);
      const o = 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2; // vọt quá rồi về
      const hold = c01((p - 0.24) / 0.16);
      put('wind', { x: -34 * o - 14 * hold, rot: 0.05 * (1 - o) - 0.035 * o - 0.03 * hold, sy: 0.93 + 0.07 * o, sx: 1.05 - 0.05 * o });
    } else if (p < 0.8) {
      sweep(g, p, color);
      if (p < 0.465) { const e = (p - 0.4) / 0.065; put('cut1', { x: lerp(-20, 30, e), rot: lerp(-0.2, 0, e), sx: 1.03, sy: 0.99 }); } else {
        const e = easeOut(c01((p - 0.465) / 0.08));
        const k = ease(c01((p - 0.6) / 0.2));
        put('cut2', { x: lerp(30, 74, e) - k * 26, rot: lerp(-0.07, 0.03, e) - k * 0.03, sx: lerp(1.06, 1, e), sy: lerp(0.95, 1, e) });
      }
    } else settle((p - 0.8) / 0.2);
  } else if (state === 'cast') {
    const e = ease(Math.min(1, p / 0.3 + (p ? 0 : 1)));
    put('wind', { x: Math.sin(t * 46) * 4 * e, y: -10 * e + Math.sin(t * 9) * 5, sy: 1 + Math.sin(t * 9) * 0.012 });
  } else if (state === 'hit') {
    if (p < 0.72) {
      const e = easeOut(c01(p / 0.14)) * (1 - ease(c01((p - 0.46) / 0.26)));
      put('hurt', { x: -80 * e + Math.sin(p * 60) * 10 * (1 - p), y: -18 * e, rot: -0.09 * e, sx: 1 - 0.03 * e, sy: 1 + 0.03 * e });
    } else settle((p - 0.72) / 0.28);
  } else if (state === 'cheer') {
    const j = Math.abs(Math.sin(t * 5.2));
    put('wind', { y: -j * 70, sy: 0.96 + j * 0.06, sx: 1.03 - j * 0.04 });
  } else if (state === 'down') lie(g, F.P.hurt, LORD.hurt, b, 330, -1.2, () => piece(g, F, 'hurt'));
  else {
    stand(g, F, { breath: b * 0.011, lean: Math.sin(t * 1.25) * 0.006, tail: Math.sin(t * 2.1) * 0.09 + Math.sin(t * 3.7) * 0.03, shut: (t * 0.37 + F.seed) % 1 > 0.955 });
  }
  g.restore();
}


// ---------- Người: đổi dáng vẽ sẵn, dáng đứng rời hai chân ----------
function wpiece(g, F, n, px = 0, py = 0, X = px, Y = py, rot = 0, sx = 1, sy = sx) {
  const k = F.P[n].k || WK(n);
  rigid(g, F.P[n], px * k, py * k, X, Y, rot, sx / k, sy / k);
}
// o: breath, lean, y: thân; aN, aF, upN, upF: góc và độ nhấc từng chân; shut: nhắm mắt
function wstand(g, F, { breath = 0, lean = 0, y = 0, aN = 0, aF = 0, upN = 0, upF = 0, shut = false }) {
  const { hip, legN, legF } = F.B;
  wpiece(g, F, 'chanF', legF[0], legF[1], legF[0], legF[1] + y * 0.5 - upF, aF);
  wpiece(g, F, 'chanN', legN[0], legN[1], legN[0], legN[1] + y * 0.5 - upN, aN);
  g.save();
  g.translate(0, hip + y);
  g.rotate(lean);
  g.scale(1 - breath * 0.5, 1 + breath);
  g.translate(0, -hip);
  wpiece(g, F, 'than');
  if (shut) wpiece(g, F, 'mi');
  g.restore();
}
function drawWhole(g, F, state, t, p, phase, color) {
  const b = Math.sin(t * 2.5);
  const put = (n, { x = 0, y = 0, rot = 0, sx = 1, sy = 1 } = {}) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(sx, sy); wpiece(g, F, n); g.restore(); };
  const squat = (e, more) => { g.save(); g.scale(1 + 0.05 * e, 1 - 0.07 * e); wstand(g, F, more || {}); g.restore(); };
  const settle = (k) => squat(Math.cos(k * Math.PI * 1.5) * (1 - k));
  const idle = () => wstand(g, F, { breath: b * 0.012, lean: Math.sin(t * 1.25) * 0.006, shut: (t * 0.37 + F.seed) % 1 > 0.955 });
  g.save();
  g.scale(F.u, F.u);
  if (state === 'walk') {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    wstand(g, F, { aN: -s * 0.32, aF: s * 0.32, upN: Math.max(0, c) * 30, upF: Math.max(0, -c) * 30, y: -Math.abs(c) * 16, lean: 0.035 + s * 0.012 });
  } else if (state === 'jump') {
    wstand(g, F, { aN: 0.3, aF: -0.42, upN: 24, upF: 40, lean: 0.06, breath: 0.03 });
  } else if (state === 'fall') {
    if (F.act === 'bow') wstand(g, F, { aN: -0.25, aF: 0.3, upN: 10, upF: 16, lean: -0.03 });
    else put('wind', { sy: 1.02, sx: 0.99, rot: -0.03 });
  } else if (state === 'attack' && F.act === 'slash') {
    if (p < 0.08) squat(easeOut(p / 0.08));
    else if (p < 0.4) {
      const e = c01((p - 0.08) / 0.16);
      const o = 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2; // vọt quá rồi về
      const hold = c01((p - 0.24) / 0.16);
      put('wind', { x: -34 * o - 14 * hold, rot: 0.05 * (1 - o) - 0.035 * o - 0.03 * hold, sy: 0.93 + 0.07 * o, sx: 1.05 - 0.05 * o });
    } else if (p < 0.8) {
      sweep(g, p, color);
      if (p < 0.465) { const e = (p - 0.4) / 0.065; put('cut1', { x: lerp(-20, 30, e), rot: lerp(-0.12, 0, e), sx: 1.03, sy: 0.99 }); } else {
        const e = easeOut(c01((p - 0.465) / 0.08));
        const k = ease(c01((p - 0.6) / 0.2));
        put('cut2', { x: lerp(30, 74, e) - k * 26, rot: lerp(-0.05, 0.02, e) - k * 0.02, sx: lerp(1.06, 1, e), sy: lerp(0.95, 1, e) });
      }
    } else settle((p - 0.8) / 0.2);
  } else if (state === 'attack' && F.act === 'spell') { // vung trượng ra sau rồi chỉ thẳng tới trước, phép rời trượng ở khoảng p = 0.21
    if (p < 0.05) squat(easeOut(p / 0.05));
    else if (p < 0.19) { const e = easeOut(c01((p - 0.05) / 0.09)); put('wind', { x: -22 * e, rot: -0.04 * e, sy: 0.95 + 0.05 * e, sx: 1.04 - 0.04 * e }); } else if (p < 0.62) {
      const e = easeOut(c01((p - 0.19) / 0.06));
      const k = ease(c01((p - 0.42) / 0.2));
      put('cut1', { x: lerp(-24, 30, e) - 18 * k, rot: lerp(-0.06, 0, e), sx: lerp(1.06, 1, e), sy: lerp(0.95, 1, e) });
    } else settle((p - 0.62) / 0.38);
  } else if (state === 'attack') { // cung thủ: giương cung ngắm, buông tên ở khoảng p = 0.21 (lúc mũi tên bay ra) rồi giật lùi
    if (p < 0.03) squat(easeOut(p / 0.03));
    else if (p < 0.21) { const e = easeOut(c01((p - 0.03) / 0.07)); put('wind', { x: -10 * e + Math.sin(t * 60) * 1.2 * e, rot: -0.025 * e, sy: 0.97 + 0.03 * e }); } else if (p < 0.7) {
      const e = easeOut(c01((p - 0.21) / 0.05));
      const k = ease(c01((p - 0.26) / 0.44));
      g.save(); g.translate(-10 - 22 * e * (1 - k), 0); wstand(g, F, { lean: -0.07 * e * (1 - k), aN: 0.06 * (1 - k), aF: -0.08 * (1 - k) }); g.restore();
    } else settle((p - 0.7) / 0.3);
  } else if (state === 'cast') {
    const e = ease(Math.min(1, p / 0.3 + (p ? 0 : 1)));
    put('wind', { x: Math.sin(t * 46) * 4 * e, y: -10 * e + Math.sin(t * 9) * 5, sy: 1 + Math.sin(t * 9) * 0.012 });
  } else if (state === 'hit') {
    if (p < 0.72) {
      const e = easeOut(c01(p / 0.14)) * (1 - ease(c01((p - 0.46) / 0.26)));
      put('hurt', { x: -70 * e + Math.sin(p * 60) * 9 * (1 - p), y: -16 * e, rot: -0.08 * e, sx: 1 - 0.03 * e, sy: 1 + 0.03 * e });
    } else settle((p - 0.72) / 0.28);
  } else if (state === 'cheer') {
    const j = Math.abs(Math.sin(t * 5.2));
    put('cheer', { y: -j * 66, sy: 0.96 + j * 0.06, sx: 1.03 - j * 0.04 });
  } else if (state === 'down') lie(g, F.P.hurt, F.P.hurt.k || WK('hurt'), b, 300, -1.3, () => wpiece(g, F, 'hurt'));
  else idle();
  g.restore();
}

const TRAIL = { hoa: '#ff9a3c', thuy: '#5ab8ff', loi: '#b28cff' }; // màu vệt chém theo hệ (vũ khí chưa cường hoá)
// Cỡ điểm ảnh thật của ngữ cảnh vẽ hiện tại
function deviceScale(g) {
  const m = g.getTransform();
  return Math.hypot(m.a, m.b);
}
// o: { facing, t, state, p, phase } giống drawPerson / drawBeast
export function drawSprite(g, look, element, o = {}) {
  const F = figure(look, element);
  if (!F) return false;
  if (F.sh && !ready(F.sh)) return !F.sh.fail; // tờ hình đang nạp (một thoáng): chưa vẽ gì; nạp hỏng thì vẽ kiểu cũ
  const { t = 0, state = 'idle', p = 0, phase = 0, facing = 1, enh = 0, aura = 0, since = 9 } = o;
  const wTier = enh > 0 && F.glow ? glowTier(enh) : 0;
  // sáng toàn thân của hình một ảnh (hiệp khách, yêu thú): trận bát quái, hạt sáng vẽ theo hệ toạ độ nhân vật như hình ghép
  const au = aura > 0 && F.mon ? aura : 0;
  const auDivine = au >= 8 && wTier < 8; // vũ khí +20 đã có trận bát quái thì thôi
  const A0 = g.globalAlpha;
  if (auDivine) drawDivine(g, t, false);
  g.save();
  if (facing < 0) g.scale(-1, 1);
  Q = deviceScale(g) * F.u;
  BARE = !!o.bare;
  GLOW = wTier ? { tier: wTier, t } : null;
  AURA = au ? { tier: au, t, A0 } : null;
  if (GLOW) {
    // dựng sẵn lớp sáng mọi dáng lúc máy rảnh, đúng độ phân giải sẽ vẽ (người vẽ nguyên dáng: mảnh trong atlas bằng nửa tờ gốc)
    const sc = glowScale(F.mon ? Q : Q / 0.5);
    const wk = `${GLOW.tier}|${sc}`;
    if (!(F.warm ||= {})[wk]) { F.warm[wk] = true; warmGlow(Object.values(F.P), GLOW.tier, sc); }
    if (GLOW.tier >= 8) drawDivine(g, t, false);
  }
  const P = o.dang && F.mon && DANG[F.mon] && dangOf(F.mon); // trong trận: chủ tướng đổi dáng vẽ sẵn (chưa nạp xong thì co giãn ảnh đứng như cũ)
  if (P && drawDang(g, F, P, state, t, p, since)) { /* đã vẽ */ } else if (F.mon) drawMon(g, F, state, t, p, phase);
  else if (F.beast) drawBeast(g, F, state, t, p, phase);
  else if (F.lord) drawLord(g, F, state, t, p, phase, TRAIL[element] || '#ffffff');
  else drawWhole(g, F, state, t, p, phase, GLOW ? { tier: GLOW.tier, color: weaponColor(GLOW.tier) } : { tier: 0, color: TRAIL[element] || '#ffffff' });
  if (GLOW && GLOW.tier >= 8) drawDivine(g, t, true);
  GLOW = null;
  AURA = null;
  g.restore();
  if (au) {
    const [hh, ww] = lookSize(look);
    auraMotes(g, au, t, auraBoxOf(hh, ww), A0);
    if (auDivine) drawDivine(g, t, true);
  }
  return true;
}

// Khung bao [trái, trên, phải, dưới] theo đơn vị nhân vật; null nếu nhân vật này chưa có ảnh
const CROPS = { lord: [-12, -76, 26, -38], boar: [-9, -49, 27, -13], tiger: [0, -54, 37, -17], snake: [-14, -53, 18, -21] };
// Ảnh đại diện trong khung tròn: mặt nằm giữa, chừa phần dưới cho nhãn cấp
const FACES = { lord: [-20, -72, 20, -32], boar: [-9, -47, 29, -9], tiger: [-1, -53, 38, -14], snake: [-14, -51, 20, -17] };
// người vẽ nguyên dáng: tính khung từ đỉnh đầu, cằm, giữa mặt trên dáng đứng
function wholeBox(kind, crop) {
  const W = WHOLE[kind];
  const B = BODY[W.n];
  const T = B.top * W.u;
  const cx = B.cx * W.u;
  const S = (B.chin - B.top) * W.u * 1.12;
  const r = (v) => Math.round(v);
  if (crop === 'head') return [r(cx - S / 2), r(T), r(cx + S / 2), r(T + S)];
  if (crop === 'face') { const S2 = S * 1.05; const y = T + S * 0.13; return [r(cx - S2 / 2), r(y), r(cx + S2 / 2), r(y + S2)]; }
  if (crop === 'bust') return [r(cx - 29), r(T - 5), r(cx + 29), r(T + 56)];
  return [-60, -100, 82, 8];
}
// Khoảng cách đứng khi chém giáp lá cà, theo bề ngang người ra đòn: đao vẽ nguyên dáng vươn xa hơn nên đứng xa hơn
// Chủ tướng có dáng ra đòn vẽ sẵn: đứng sao cho đầu vũ khí tới giữa người đối thủ
export const strikeGap = (look, element) => { const F = look && figure(look, element); return hasDang(look) && F ? (dangReach(look) - 10) / Math.max(14, lookSize(look)[1] * 0.4) : F && F.lord ? 2.4 : F && F.whole ? 3.1 : F && F.mon && !F.wide ? 2 : 1.6; };
export function spriteBox(look, element, crop, battle = false) {
  const F = figure(look, element);
  if (!F) return null;
  if (battle && !crop && F.mon && DANG[F.mon]) return dangBox(F);
  if (F.mon) return monBox(F, crop);
  const k = look.beast || look.kind;
  if (WHOLE[k]) return wholeBox(k, crop);
  if (crop === 'head') return CROPS[k];
  if (crop === 'face') return FACES[k];
  if (crop === 'bust') return look.beast ? [-34, -58, 38, 4] : [-27, -81, 29, -25];
  if (look.beast) return [-50, -66, 54, 6];
  return [-63, -99, 89, 15];
}
