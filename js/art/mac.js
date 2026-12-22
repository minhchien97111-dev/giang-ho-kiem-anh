// Mặc trang bị lên người: mỗi món (mũ, áo, giày, vũ khí) là một lớp vẽ sẵn cho đủ các dáng của từng hệ.
// Món nào đang mặc thì mới nạp ảnh món đó, rồi ghép một lần thành một tờ hình riêng: dải tóc sau, thân, giày, đầu mũ, vũ khí, nắm tay.
// Ô trống thì dùng đồ gốc của nhân vật ('goc'). Số đo từng mảnh nằm trong macData.js (tự sinh).
import { MAC, VK } from './macData.js';
import { setWeaponMask, dropWeaponMask } from './glow.js';

export const WEAPON_KIND = { hoa: 'dao', loi: 'kiem', thuy: 'truong' };
const base = new URL('../../img/mac/', import.meta.url).href;
const imgs = new Map(); // tên ảnh -> { img, ok, wait }
function get(name) {
  let e = imgs.get(name);
  if (!e) {
    const img = new Image();
    e = { img, ok: false, bad: false, wait: null };
    imgs.set(name, e);
    img.src = `${base}${name}.webp`;
    e.wait = img.decode().then(() => { e.ok = true; }, () => { e.bad = true; setTimeout(() => imgs.delete(name), 8000); }); // hỏng (mất mạng): lát sau thử lại
  }
  return e;
}
// w: { hat, armor, shoes, weapon }: khoá món đồ ('0'..'12' hoặc tên bộ) hay null
export const wearKey = (w) => (w ? `${w.hat || ''}|${w.armor || ''}|${w.shoes || ''}|${w.weapon || ''}` : '');
const need = (n, w) => ({
  mu: `mu_${n}_${w.hat || 'goc'}`, ao: `ao_${n}_${w.armor || 'goc'}`, giay: `ao_${n}_${w.shoes || 'goc'}`, vk: `vk_${WEAPON_KIND[n]}_${w.weapon || '0'}`,
});
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const sheets = new Map(); // khoá -> tờ đã ghép (lâu không dùng ở đầu)
const KEEP = 2; // bộ đang mặc và bộ vừa thay

export const canWear = (n) => !!MAC[n] && typeof document !== 'undefined';
// Nạp sẵn ảnh các món (mở bảng, vào trận khỏi thấy đổi hình giữa chừng)
export function loadWear(n, w) {
  if (!canWear(n) || !w) return Promise.resolve(false);
  return Promise.all(Object.values(need(n, w)).map((k) => get(k).wait)).then(() => true);
}

// Vẽ vũ khí nằm ngang lên đúng tay cầm và hướng của dáng
function putWeapon(g, m, V, img) {
  const [x, y, a, len, frac] = m;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  if (Math.cos(a) < -0.05) g.scale(1, -1); // chĩa ra sau: lật cho sống đao, tua vẫn đúng chiều
  const k = frac === undefined ? len / V.r : len / V.w;
  const gx = frac === undefined ? V.g : V.w * (1 - frac);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, -gx * k, -V.y * k, V.w * k, V.h * k);
  g.restore();
}

// Trả về { s, P, n } (tờ hình, khung từng dáng, tên mặt nạ) hoặc null khi ảnh chưa nạp xong
export function wearSheet(n, w) {
  if (!canWear(n) || !w) return null;
  const key = `${n}|${wearKey(w)}`;
  const hit = sheets.get(key);
  if (hit) { sheets.delete(key); sheets.set(key, hit); return hit; }
  const N = need(n, w);
  const E = {};
  let ok = true;
  for (const k in N) { E[k] = get(N[k]); ok = ok && E[k].ok; }
  if (!ok) return null;
  const D = MAC[n];
  const V = VK[N.vk.slice(3)];
  const c = canvas(D.W, D.H);
  const g = c.getContext('2d');
  const src = (l, p) => (l === 'mu' ? E.mu : /^giay/.test(p) ? E.giay : E.ao).img;
  const put = (q, L, im, ax, ay) => q.drawImage(im, L[1], L[2], L[3], L[4], ax + L[5], ay + L[6], L[3], L[4]);
  const P = {};
  for (const pose in D.P) {
    const p = D.P[pose];
    const [ax, ay, pw, ph, px, py] = p.r;
    g.save();
    g.beginPath(); g.rect(ax, ay, pw, ph); g.clip();
    for (const L of p.L) put(g, L, src(L[0], L[7]), ax, ay);
    P[pose] = { s: null, ax, ay, w: pw, h: ph, x: px, y: py, k: D.k };
    if (p.vk) {
      const m = [ax + p.vk[0], ay + p.vk[1], ...p.vk.slice(2)];
      putWeapon(g, m, V, E.vk.img);
      put(g, p.tay, E.ao.img, ax, ay);
      const [x, y, a, len, frac] = p.vk;
      const up = frac === undefined ? len : len * frac;
      const dn = frac === undefined ? (len / V.r) * V.g : len * (1 - frac);
      P[pose].vk = { pc: pose, axis: [x + Math.cos(a) * up, y + Math.sin(a) * up, x - Math.cos(a) * dn, y - Math.sin(a) * dn] };
    }
    g.restore();
  }
  const sheet = { lv: [c] };
  const mask = `mac|${key}`;
  for (const pose in P) { P[pose].s = sheet; if (P[pose].vk) P[pose].vk.n = mask; }
  // mặt nạ cho lớp phát sáng: vũ khí (trắng, bỏ phần nắm tay che) và nắm tay; chỉ dựng khi vũ khí đã cường hoá
  setWeaponMask(mask, () => {
    const wm = canvas(D.W, D.H);
    const mg = wm.getContext('2d');
    const km = canvas(D.W, D.H);
    const kg = km.getContext('2d');
    for (const pose in D.P) {
      const p = D.P[pose];
      if (!p.vk) continue;
      const [ax, ay, pw, ph] = p.r;
      mg.save(); mg.beginPath(); mg.rect(ax, ay, pw, ph); mg.clip();
      putWeapon(mg, [ax + p.vk[0], ay + p.vk[1], ...p.vk.slice(2)], V, E.vk.img);
      mg.restore();
      put(kg, p.tay, E.ao.img, ax, ay);
    }
    mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, D.W, D.H);
    mg.globalCompositeOperation = 'destination-out'; mg.drawImage(km, 0, 0);
    return { w: wm, k: km };
  });
  const out = { s: sheet, P, n: mask };
  sheets.set(key, out);
  for (const k of sheets.keys()) {
    if (sheets.size <= KEEP) break;
    const o = sheets.get(k);
    sheets.delete(k);
    dropWeaponMask(o.n);
    for (const l of o.s.lv) { l.width = 0; l.height = 0; }
    o.dead = true;
  }
  // ảnh từng món chỉ cần cho các tờ còn giữ
  const used = new Set();
  out.need = Object.values(N);
  for (const o of sheets.values()) for (const k of o.need) used.add(k);
  for (const [k, e] of imgs) if (e.ok && !used.has(k)) { imgs.delete(k); e.img.src = ''; }
  return out;
}
