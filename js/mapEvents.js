// Chuyện bất ngờ trên bản đồ đi ngang: rương vàng hiện một lúc rồi biến, người buôn đi rong ghé bán hàng.
// Chỉ là luật (hẹn giờ, phần thưởng, hàng bán, giá), không đụng DOM nên test được trong Node. Phần vẽ, đi lại ở exploreExtras.js.
// Không bao giờ thưởng hay bán bùa (bùa chỉ bán ở Chợ), người buôn không bán trang bị.
import { ITEMS, MATS, MAT_KEYS, MAX_CONSUMABLE, MAX_STONE, MAT_GRADES, stoneGrade, matGrade, territoryBand } from './data.js';
import { addStones, addMats } from './state.js';
import { EGGS, GOLD_EGG, addEgg } from './pets.js';

export const GOLD_LIFE = 60;            // rương vàng hiện chừng này giây rồi tan
export const GOLD_FIRST = [150, 330];   // vào vùng chơi chừng này giây thì rương vàng đầu tiên hiện
export const GOLD_EVERY = [240, 480];   // rồi cứ 4–8 phút chơi trên bản đồ lại hiện một lần
export const MERCH_CHANCE = 0.35;       // mỗi lần vào vùng có 35% gặp người buôn ngay
export const MERCH_SOON = [15, 60];
export const MERCH_EVERY = [480, 720];  // không gặp thì 8–12 phút sau mới ghé
export const MERCH_STAY = [180, 240];   // ở lại 3–4 phút

const between = ([a, b], rnd) => a + rnd() * (b - a);
const r10 = (v) => Math.max(10, Math.round(v / 10) * 10);
// Giá sau khi bớt: số tròn cho dễ nhìn (dưới 100 tròn tới 1, trên thì tới 5 / 10), luôn rẻ hơn giá niêm yết
const niceDown = (v, list) => {
  const step = v >= 300 ? 10 : v >= 100 ? 5 : 1;
  return Math.max(1, Math.min(list - 1, Math.round(v / step) * step));
};

// Hẹn giờ của một lần vào vùng (giữ trong session, chỉ chạy khi đang ở màn đi đường, không chạy trong trận)
export function newEvents(rnd = Math.random) {
  return {
    goldIn: between(GOLD_FIRST, rnd), gold: null,
    merchIn: rnd() < MERCH_CHANCE ? between(MERCH_SOON, rnd) : between(MERCH_EVERY, rnd), merch: null,
  };
}

// Cho thời gian trôi dt giây. Trả về các việc cần làm: 'gold' (đặt rương vàng), 'goldGone', 'merch' (cho người buôn ra), 'merchGone'.
// Đặt rương, người buôn xong thì gán ev.gold / ev.merch = { ttl, ... }; đặt không được thì gán lại goldIn / merchIn để thử sau.
export function tickEvents(ev, dt, rnd = Math.random) {
  const out = [];
  if (ev.gold) {
    ev.gold.ttl -= dt;
    if (ev.gold.ttl <= 0) { ev.gold = null; ev.goldIn = between(GOLD_EVERY, rnd); out.push('goldGone'); }
  } else {
    ev.goldIn -= dt;
    if (ev.goldIn <= 0) { ev.goldIn = between(GOLD_EVERY, rnd); out.push('gold'); }
  }
  if (ev.merch) {
    ev.merch.ttl -= dt;
    if (ev.merch.ttl <= 0) { ev.merch = null; ev.merchIn = between(MERCH_EVERY, rnd); out.push('merchGone'); }
  } else {
    ev.merchIn -= dt;
    if (ev.merchIn <= 0) { ev.merchIn = between(MERCH_EVERY, rnd); out.push('merch'); }
  }
  return out;
}
// Mở xong rương vàng: hẹn lần sau
export function goldTaken(ev, rnd = Math.random) {
  ev.gold = null;
  ev.goldIn = between(GOLD_EVERY, rnd);
}

// Cấp nguyên liệu rơi ở vùng (theo dải cấp quân thường)
export function zoneMatGrades(tIndex) {
  const [lo, hi] = territoryBand(tIndex);
  return [matGrade(lo), matGrade(hi)];
}

// Phần thưởng rương vàng: bạc, đá đúng cấp vùng, có khi thêm nguyên liệu, trứng linh thú (không bao giờ có bùa)
export function goldReward(tIndex, rnd = Math.random) {
  const t = Math.max(0, tIndex | 0);
  const coins = r10((150 + 90 * t) * (0.85 + rnd() * 0.4));
  const stones = { grade: stoneGrade(t), n: 2 + Math.floor(t / 4) + (rnd() < 0.3 ? 1 : 0) };
  let mats = null;
  if (rnd() < 0.55) {
    const [g1, g2] = zoneMatGrades(t);
    const grade = g1 + Math.floor(rnd() * (g2 - g1 + 1));
    const a = MAT_KEYS[Math.floor(rnd() * MAT_KEYS.length)];
    let b = MAT_KEYS[Math.floor(rnd() * MAT_KEYS.length)];
    if (b === a) b = MAT_KEYS[(MAT_KEYS.indexOf(a) + 1) % MAT_KEYS.length];
    const n = 1 + Math.floor(t / 4) + (rnd() < 0.5 ? 1 : 0);
    mats = [{ k: a, grade, n }, { k: b, grade, n }];
  }
  return { coins, stones, mats, egg: rnd() < GOLD_EGG ? 'linh' : null };
}
export function grantGold(s, rw) {
  s.coins += rw.coins;
  addStones(s, rw.stones.grade, rw.stones.n);
  for (const m of rw.mats || []) addMats(s, m.k, m.grade, m.n);
  if (rw.egg) addEgg(s, rw.egg);
  s.updated = Date.now();
}

// Giá niêm yết (bạc) của đá và nguyên liệu: người buôn bán rẻ hơn giá này một chút
// đá cấp cao đắt vọt (đá 10 ~ 2,6 vạn) để người buôn không thay được việc tỉ thí chủ tướng
export const stonePrice = (g) => r10(70 * 1.9 ** (Math.max(1, Math.min(MAX_STONE, g)) - 1));
export const matPrice = (g) => r10(50 * 1.65 ** (Math.max(1, Math.min(MAT_GRADES, g)) - 1));

export const EGG_CHANCE = 0.4; // người buôn có 40% mang theo một Trứng Linh Thú
export const eggPrice = (tIndex) => r10(1500 + 700 * Math.max(0, tIndex));
// Hàng của người buôn (mỗi lần ghé một khác): thuốc, rượu, đá cấp vùng và cấp kề bên, hai loại nguyên liệu cấp vùng, có khi thêm trứng.
// Mỗi món: { key, kind: 'use'|'stone'|'mat'|'egg', id?, grade?, mat?, name, icon, desc, list (giá niêm yết), price (giá bán), off (% bớt), left }
export function merchantStock(tIndex, rnd = Math.random) {
  const out = [];
  const off = () => [10, 12, 15][Math.floor(rnd() * 3)];
  const put = (o, list) => { const pct = off(); out.push({ ...o, list, price: niceDown((list * (100 - pct)) / 100, list), off: pct }); };
  put({ key: 'thuoc', kind: 'use', id: 'thuoc', name: ITEMS.thuoc.name, icon: 'binh_thuoc', desc: ITEMS.thuoc.desc, left: 3 }, ITEMS.thuoc.price);
  if (rnd() < 0.75) put({ key: 'ruou', kind: 'use', id: 'ruou', name: ITEMS.ruou.name, icon: 'jar', desc: ITEMS.ruou.desc, left: 2 }, ITEMS.ruou.price);
  const g = stoneGrade(tIndex);
  const stone = (gr, left) => put({ key: `da${gr}`, kind: 'stone', grade: gr, name: `Đá ${gr}`, icon: `da${gr}`, desc: gr < MAX_STONE ? `Dùng để lên +${gr}` : 'Dùng để lên +10 đến +20', left }, stonePrice(gr));
  if (g > 1 && rnd() < 0.7) stone(g - 1, 4);
  stone(g, g >= 8 ? 2 : 3);
  if (g < 9 && rnd() < 0.4) stone(g + 1, 1);
  const [g1, g2] = zoneMatGrades(tIndex);
  const keys = [...MAT_KEYS];
  for (let i = 0; i < 2; i++) {
    const k = keys.splice(Math.floor(rnd() * keys.length), 1)[0];
    const gr = g1 + Math.floor(rnd() * (g2 - g1 + 1));
    put({ key: `mat_${k}_${gr}`, kind: 'mat', mat: k, grade: gr, name: `${MATS[k]} cấp ${gr}`, icon: `mat_${k}`, desc: 'Nguyên liệu chế đồ ở Lò rèn', left: 3 }, matPrice(gr));
  }
  if (rnd() < EGG_CHANCE) put({ key: 'trung', kind: 'egg', id: 'linh', name: EGGS.linh.name, icon: EGGS.linh.icon, desc: 'Ấp ở Nhân vật › Linh thú', left: 1 }, eggPrice(tIndex));
  return out;
}

// Mua một món của người buôn. Trả về { ok, reason }
export function merchantBuy(s, e) {
  if (!e || !(e.left > 0)) return { ok: false, reason: 'Món này bán hết rồi' };
  if (s.coins < e.price) return { ok: false, reason: 'Không đủ bạc' };
  if (e.kind === 'use') {
    if ((s.consumables[e.id] || 0) >= MAX_CONSUMABLE) return { ok: false, reason: `Chỉ mang tối đa ${MAX_CONSUMABLE}` };
    s.consumables[e.id] = (s.consumables[e.id] || 0) + 1;
  } else if (e.kind === 'stone') addStones(s, e.grade, 1);
  else if (e.kind === 'mat') addMats(s, e.mat, e.grade, 1);
  else if (e.kind === 'egg') addEgg(s, e.id);
  else return { ok: false, reason: 'Không bán món này' };
  s.coins -= e.price;
  e.left--;
  s.updated = Date.now();
  return { ok: true };
}
