// Trạng thái người chơi: tạo nhân vật, chỉ số, trang bị, phần thưởng. Không đụng DOM.
import {
  SAVE_VERSION, CLASSES, BASE_CRIT, ITEMS, SKILL_UNLOCK_LEVELS, MAX_LEVEL, MAX_CONSUMABLE, TERRITORIES,
  MAX_ENH, MAX_STONE, ENH_SLOTS, ENH_STONES, CHARMS, MERGE_N, MERGE_RATE, SLOTS, ATTRS, POINTS_PER_LEVEL, CRIT_CAP, GEAR_LEVELS, isGear,
  RARITY, CRAFT_ODDS, DROP_ODDS, CHAMP_DROP_ODDS, SET_ODDS, SETS, SET_KEYS, MAT_KEYS, MAT_GRADES, craftCost, dismantleGain, rollRarity,
  xpToNext, statsForLevel, titleFor, enhStats, enhCoins, enhChance, enhFloor, protectTier, transferTier, stoneFor, mergeCoins, chestReward,
  GEAR_MAIN, SUB_KEYS, rollGear, midGear, lineRange, enhLine, refGear, combatPower,
  LADDER_SIZE, LADDER_REACH, ladderReward, towerReward, dropTier,
} from './data.js';
import { makeRng } from './rng.js';

const NO_ATTR = () => ({ cl: 0, nl: 0, tp: 0, tl: 0 });
const NO_MATS = () => Object.fromEntries(MAT_KEYS.map((k) => [k, new Array(MAT_GRADES + 1).fill(0)]));
const emptyEquip = () => Object.fromEntries(SLOTS.map((k) => [k, null]));

export function newGame(name, classId, look = 0) {
  const equip = emptyEquip();
  equip.armor = { u: 1, id: 'armor_0', plus: 0, q: 0, st: midGear('armor_0') };
  return {
    v: SAVE_VERSION,
    updated: Date.now(),
    name: (name || 'Tráng sĩ').slice(0, 16),
    classId,
    look,
    level: 1,
    xp: 0,
    at: 0,                            // vùng đang đứng (0: làng tân thủ Thanh Khê Thôn); vào lại game thì ở vùng này
    coins: 50,
    stones: new Array(MAX_STONE + 1).fill(0), // stones[g]: số đá cấp g (1..10)
    charms: {},                       // charmId -> số lá
    gear: [],                         // trang bị trong túi: [{ u: số hiệu, id, plus: cấp cường hoá, q: phẩm 0..3, st: chỉ số đã quay, set?: bộ }]
    equip,                            // 6 ô đang mặc: slot -> { u, id, plus, q, st, set? } hoặc null
    mats: NO_MATS(),                  // nguyên liệu: mats[loại][cấp]
    nextU: 2,                         // số hiệu cho món kế tiếp
    attr: NO_ATTR(),                  // điểm tiềm năng đã cộng vào từng thuộc tính
    items: { tay_tuy: 1 },            // vật phẩm khác (Tẩy Tủy Đan)
    consumables: { thuoc: 2, ruou: 0 },
    progress: {},                     // territoryId -> 0 chưa đánh, 1 đã mở cổng trại, 3 đã bình định
    maps: {},                         // territoryId -> { gate: bool, chests: [id...] }
    arena: { wins: 0, losses: 0 },
    ladder: { rank: LADDER_SIZE + 1, best: LADDER_SIZE + 1 }, // hạng trên bảng Lôi đài (101: chưa vào bảng)
    tower: { best: 0 },               // tầng cao nhất đã vượt ở Thông Thiên Tháp
    ach: { done: [], got: [] },       // thành tựu đã đạt / đã nhận thưởng
    bots: {},                         // nhân vật máy trên bản đồ: id -> { lv, xp, p: cấp cường hoá 6 món } (bots.js)
    // champs: quái tinh anh đã hạ; crits: đòn chí mạng; maxCombo: liên hoàn dài nhất (số đợt ăn); bigGroup: bộ to nhất; bestQ: phẩm đồ chế tốt nhất
    stats: { battles: 0, wins: 0, champs: 0, crits: 0, maxCombo: 0, bigGroup: 0, bestQ: -1 },
    settings: { haptics: true, fast2: false },
  };
}

export function conqueredCount(s) {
  return TERRITORIES.filter((t) => (s.progress[t.id] || 0) >= 3).length;
}

export function isTerritoryUnlocked(s, index) {
  if (index === 0) return true;
  return (s.progress[TERRITORIES[index - 1].id] || 0) >= 3;
}

export function unlockedSkills(s) {
  const c = CLASSES[s.classId];
  return c.skills.filter((_, i) => s.level >= SKILL_UNLOCK_LEVELS[i]);
}

// ---- Trang bị ----
export const equippedList = (s) => SLOTS.map((k) => s.equip[k]).filter(Boolean);
export const allGear = (s) => [...equippedList(s), ...s.gear];
// Tìm món theo số hiệu: { it, slot } nếu đang mặc, { it, index } nếu trong túi
export function findGear(s, u) {
  for (const k of SLOTS) if (s.equip[k] && s.equip[k].u === u) return { it: s.equip[k], slot: k };
  const i = s.gear.findIndex((g) => g.u === u);
  return i >= 0 ? { it: s.gear[i], index: i } : null;
}
// Thêm một món vào túi, chỉ số quay ngẫu nhiên theo phẩm
export function gainGear(s, id, plus = 0, q = 0, set = null, rng = Math.random) {
  const g = { u: s.nextU++, id, plus, q, st: rollGear(id, q, rng) };
  if (set) g.set = set;
  s.gear.push(g);
  return g;
}
// Chỉ số một món đã cường hoá; "main" đổi thành thuộc tính chính của hệ người mặc
export function gearStats(g, classId, plus = g.plus) {
  const st = enhStats(g.st, plus);
  if (st.main) { const k = CLASSES[classId].main; st[k] = (st[k] || 0) + st.main; delete st.main; }
  return st;
}
// Từng dòng của một món để hiển thị: dòng chính trước; base: giá trị quay được, lo..hi: khoảng của phẩm
export function gearLines(g, classId, plus = g.plus) {
  return (g.st || []).map(([raw, base], i) => {
    const [lo, hi] = lineRange(g.id, raw, g.q || 0, i > 0);
    return { raw, key: raw === 'main' ? CLASSES[classId].main : raw, main: i === 0, v: enhLine(raw, base, plus), base, lo, hi };
  });
}
export function equipBonus(s) {
  const out = { hp: 0, atk: 0, def: 0, crit: 0, cl: 0, nl: 0, tp: 0, tl: 0 };
  for (const g of equippedList(s)) for (const [k, v] of Object.entries(gearStats(g, s.classId))) out[k] = (out[k] || 0) + v;
  return out;
}
// Số món đang mặc của từng bộ
export function setCounts(s) {
  const out = {};
  for (const g of equippedList(s)) if (g.set) out[g.set] = (out[g.set] || 0) + 1;
  return out;
}
// Dòng ẩn của bộ đang mở: 4 món mở dòng thứ nhất, 6 món mở thêm dòng thứ hai
export function setBonus(s) {
  const out = { atkP: 0, defP: 0, hpP: 0, mainP: 0, crit: 0 };
  for (const [k, n] of Object.entries(setCounts(s))) {
    const lines = n >= 6 ? [SETS[k].four, SETS[k].six] : n >= 4 ? [SETS[k].four] : [];
    for (const line of lines) for (const [stat, v] of Object.entries(line)) out[stat] += v;
  }
  return out;
}
// Thuộc tính = gốc của hệ + điểm đã cộng + trang bị
export function attrTotals(s, eq = equipBonus(s)) {
  const c = CLASSES[s.classId];
  const out = {};
  for (const k of Object.keys(ATTRS)) out[k] = c.attr0[k] + (s.attr[k] || 0) + (eq[k] || 0);
  return out;
}
export function totalStats(s) {
  const c = CLASSES[s.classId];
  const base = statsForLevel(s.classId, s.level);
  const eq = equipBonus(s);
  const title = titleFor(conqueredCount(s)).bonus;
  const attr = attrTotals(s, eq);
  const sb = setBonus(s);
  if (sb.mainP) attr[c.main] = Math.round(attr[c.main] * (1 + sb.mainP));
  const st = {
    hp: base.hp + eq.hp + (title.hp || 0),
    atk: base.atk + eq.atk + (title.atk || 0),
    def: base.def + eq.def + (title.def || 0),
    acc: base.acc, eva: base.eva,
    crit: BASE_CRIT + (c.passive.crit || 0) + eq.crit + sb.crit,
  };
  for (const [k, fx] of Object.entries(c.per)) for (const [stat, v] of Object.entries(fx)) st[stat] += attr[k] * v;
  st.atk *= 1 + sb.atkP;
  st.def *= 1 + sb.defP;
  st.hp *= 1 + sb.hpP;
  for (const k of ['hp', 'atk', 'def', 'acc', 'eva']) st[k] = Math.round(st[k]);
  st.crit = Math.min(CRIT_CAP, Math.round(st.crit * 1000) / 1000);
  return { ...st, attr, coinMult: 1, xpMult: 1 };
}

// Lực chiến của nhân vật (xem combatPower)
export const powerOf = (s) => combatPower(totalStats(s), s.level);
// Mức cường hoá của nhân vật mẫu theo cấp (người chơi chăm cường hoá vừa phải)
export const refPlus = (level) => Math.min(MAX_ENH, Math.floor(level / 8) + 1);
// Nhân vật mẫu cùng hệ để tính Lực chiến đề nghị: đúng cấp, cộng điểm nhanh, đủ 6 món bậc cao nhất mặc được,
// phẩm Hiếm, chỉ số giữa khoảng, cường hoá refPlus; đã dẹp yên `conquered` vùng (danh hiệu)
export function refPlayer(classId, level, conquered = 0, { q = 1, plus = refPlus(level) } = {}) {
  const s = newGame('Mẫu', classId);
  s.level = Math.max(1, Math.min(MAX_LEVEL, level));
  autoPoints(s);
  const t = GEAR_LEVELS.filter((L) => L <= s.level).length - 1;
  SLOTS.forEach((slot, i) => { const id = `${slot}_${t}`; s.equip[slot] = { u: i + 1, id, plus: t ? plus : Math.min(plus, 3), q, st: refGear(id, q) }; });
  TERRITORIES.slice(0, conquered).forEach((tt) => { s.progress[tt.id] = 3; });
  return s;
}

// Thông số để đưa vào Battle
export function playerSpec(s) {
  const t = totalStats(s);
  const c = CLASSES[s.classId];
  return {
    name: s.name, element: c.element, level: s.level,
    hp: t.hp, atk: t.atk, def: t.def, acc: t.acc, eva: t.eva, crit: t.crit, energy: 0,
    skills: unlockedSkills(s), passive: c.passive, smart: 2, // nút Tự đánh của ta cũng tính trước như quân khôn
  };
}

// ---- Điểm tiềm năng: mỗi cấp 5 điểm ----
export const pointsTotal = (s) => POINTS_PER_LEVEL * (s.level - 1);
export const pointsLeft = (s) => pointsTotal(s) - Object.values(s.attr).reduce((a, b) => a + b, 0);
export function addPoints(s, key, n = 1) {
  if (!(key in ATTRS)) return 0;
  const k = Math.max(0, Math.min(n, pointsLeft(s)));
  if (k) { s.attr[key] += k; s.updated = Date.now(); }
  return k;
}
// Cộng nhanh: 3 phần vào thuộc tính chính của hệ, 2 phần vào Thể Lực
export function autoPoints(s) {
  const left = pointsLeft(s);
  if (left <= 0) return 0;
  const m = Math.ceil(left * 0.6);
  s.attr[CLASSES[s.classId].main] += m;
  s.attr.tl += left - m;
  s.updated = Date.now();
  return left;
}
// Tẩy điểm: tốn 1 Tẩy Tủy Đan, trả lại toàn bộ điểm đã cộng
export function resetPoints(s) {
  const spent = pointsTotal(s) - pointsLeft(s);
  if (!spent) return { ok: false, reason: 'Chưa cộng điểm nào' };
  if (!((s.items.tay_tuy || 0) > 0)) return { ok: false, reason: 'Cần Tẩy Tủy Đan (bán ở chợ)' };
  s.items.tay_tuy--;
  s.attr = NO_ATTR();
  s.updated = Date.now();
  return { ok: true, back: spent };
}

// Cộng kinh nghiệm, trả về số cấp vừa lên
export function addXp(s, amount) {
  if (s.level >= MAX_LEVEL) return 0;
  s.xp += amount;
  let ups = 0;
  while (s.level < MAX_LEVEL && s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    ups++;
  }
  if (s.level >= MAX_LEVEL) s.xp = 0;
  return ups;
}

export function mapState(s, tIndex) {
  const id = TERRITORIES[tIndex].id;
  if (!s.maps[id]) s.maps[id] = { gate: false, chests: [] };
  return s.maps[id];
}
export function isConquered(s, tIndex) {
  return (s.progress[TERRITORIES[tIndex].id] || 0) >= 3;
}

// Mở rương trên bản đồ, trả về phần thưởng đã nhận (null nếu đã mở)
export function openChest(s, tIndex, chestId) {
  const ms = mapState(s, tIndex);
  if (ms.chests.includes(chestId)) return null;
  ms.chests.push(chestId);
  const rw = chestReward(tIndex, chestId);
  const got = { coins: rw.coins || 0, stones: rw.stones ? { ...rw.stones } : null, item: null };
  if (rw.item) {
    if ((s.consumables[rw.item] || 0) < MAX_CONSUMABLE) { s.consumables[rw.item] = (s.consumables[rw.item] || 0) + 1; got.item = rw.item; }
    else got.coins += ITEMS[rw.item].price;
  }
  s.coins += got.coins;
  if (got.stones) addStones(s, got.stones.grade, got.stones.n);
  s.updated = Date.now();
  return got;
}

// Áp dụng kết quả trận vào save. ctx: { kind:'campaign'|'arena', enemy, tIndex, rank, stake }
export function applyBattleResult(s, battle, ctx, rng) {
  const win = battle.winner === 'p';
  const t = totalStats(s);
  const r = { win, coins: 0, xp: 0, stones: null, levelUps: 0, newSkills: [], conquered: false, firstClear: false };
  const skillsBefore = unlockedSkills(s);
  const titleBefore = titleFor(conqueredCount(s)).name;
  if (win) {
    r.coins = battle.earned.coins + Math.round(ctx.enemy.reward.coins * t.coinMult);
    r.xp = battle.earned.xp + Math.round(ctx.enemy.reward.xp * t.xpMult);
    const sd = ctx.kind === 'campaign' ? ctx.enemy.reward.stone : null;
    if (sd && rng() < sd.chance) r.stones = { grade: sd.grade, n: sd.min + Math.floor(rng() * (sd.max - sd.min + 1)) };
    // tự nhặt nguyên liệu và trang bị (đồ rơi không bao giờ thuộc bộ)
    const md = ctx.kind === 'campaign' ? ctx.enemy.reward.mat : null;
    if (md && rng() < md.chance) {
      const n = md.min + Math.floor(rng() * (md.max - md.min + 1));
      const got = {};
      for (let i = 0; i < n; i++) { const k = MAT_KEYS[Math.floor(rng() * MAT_KEYS.length)]; got[k] = (got[k] || 0) + 1; }
      r.mats = MAT_KEYS.filter((k) => got[k]).map((k) => ({ k, grade: md.grade, n: got[k] }));
    }
    const gd = ctx.kind === 'campaign' ? ctx.enemy.reward.gear : null;
    if (gd && rng() < gd.chance) r.gearDrop = { id: `${SLOTS[Math.floor(rng() * SLOTS.length)]}_${gd.tier}`, q: rollRarity(ctx.enemy.champ ? CHAMP_DROP_ODDS : DROP_ODDS, rng) };
  }
  // Thua hay rút lui đều không nhận gì: tiền và kinh nghiệm nhặt trong trận cũng mất
  if (ctx.kind === 'arena') {
    if (win) { r.coins += ctx.stake * 2; s.arena.wins++; }
    else s.arena.losses++;
  }
  // Thông Thiên Tháp: lần đầu vượt tầng nhận thưởng của tầng (bạc, đá, nguyên liệu, Tháp chủ rơi một món đồ)
  if (ctx.kind === 'tower' && win && ctx.floor > s.tower.best) {
    const tw = towerReward(ctx.floor);
    s.tower.best = ctx.floor;
    r.floor = ctx.floor;
    r.coins += tw.coins;
    r.stones = { ...tw.stones };
    if (tw.mats) {
      const keys = [...MAT_KEYS].sort(() => rng() - 0.5).slice(0, 2);
      r.mats = keys.map((k) => ({ k, grade: tw.mats.grade, n: tw.mats.n }));
    }
    if (tw.gear) r.gearDrop = { id: `${SLOTS[Math.floor(rng() * SLOTS.length)]}_${tw.gear.tier}`, q: rollRarity(CHAMP_DROP_ODDS, rng) };
  }
  // Bảng xếp hạng: thắng hiệp khách xếp trên thì lấy hạng của họ; lần đầu lên hạng mới nhận bạc thưởng
  if (ctx.kind === 'ladder') {
    if (win && ctx.ladder < s.ladder.rank) {
      r.rankFrom = s.ladder.rank;
      r.rankTo = ctx.ladder;
      if (ctx.ladder < s.ladder.best) { r.ladderCoins = ladderReward(s.ladder.best, ctx.ladder); r.coins += r.ladderCoins; s.ladder.best = ctx.ladder; }
      s.ladder.rank = ctx.ladder;
    }
    if (win) s.arena.wins++; else s.arena.losses++;
  }
  // Lại quả: tiền cược đã trừ lúc vào trận (xem placeArenaStake)
  s.coins += r.coins;
  if (r.stones) addStones(s, r.stones.grade, r.stones.n);
  for (const m of r.mats || []) addMats(s, m.k, m.grade, m.n);
  if (r.gearDrop) r.gear = gainGear(s, r.gearDrop.id, 0, r.gearDrop.q, null, rng);
  r.levelUps = addXp(s, r.xp);
  if (ctx.kind === 'campaign' && win) {
    const terr = TERRITORIES[ctx.tIndex];
    const done = s.progress[terr.id] || 0;
    const rank = ctx.rank || ctx.enemy.rank;
    if (rank === 'elite') {
      const ms = mapState(s, ctx.tIndex);
      if (!ms.gate) { ms.gate = true; r.gateOpened = true; r.firstClear = true; }
      s.progress[terr.id] = Math.max(done, 1);
    } else if (rank === 'boss' && done < 3) {
      s.progress[terr.id] = 3;
      mapState(s, ctx.tIndex).gate = true;
      r.firstClear = true;
      r.conquered = true;
    }
  }
  s.stats.battles++;
  if (win) s.stats.wins++;
  if (win && ctx.enemy.champ) s.stats.champs = (s.stats.champs || 0) + 1;
  s.stats.crits = (s.stats.crits || 0) + (battle.stats?.crits || 0);
  s.stats.maxCombo = Math.max(s.stats.maxCombo || 0, battle.stats?.maxCombo || 0);
  s.stats.bigGroup = Math.max(s.stats.bigGroup || 0, battle.stats?.bigGroup || 0);
  r.consumablesLeft = { ...battle.items };
  s.consumables = { ...s.consumables, ...battle.items };
  r.newSkills = unlockedSkills(s).filter((id) => !skillsBefore.includes(id));
  const titleAfter = titleFor(conqueredCount(s)).name;
  r.newTitle = titleAfter !== titleBefore ? titleAfter : null;
  s.updated = Date.now();
  return r;
}

// Hiệp khách được thách đấu: tối đa LADDER_REACH hạng trên mình (đang ở hạng 1 thì không còn ai)
export function ladderTargets(s) {
  const out = [];
  for (let r = s.ladder.rank - 1; r >= Math.max(1, s.ladder.rank - LADDER_REACH); r--) out.push(r);
  return out;
}

export function placeArenaStake(s, stake) {
  if (s.coins < stake) return false;
  s.coins -= stake;
  return true;
}

// ---- Chợ ----
export function buyItem(s, itemId, rng = Math.random) {
  const it = ITEMS[itemId];
  if (!it) return { ok: false, reason: 'Không có món này' };
  if (isGear(itemId) && it.t > 0) return { ok: false, reason: 'Chợ chỉ bán đồ cấp 1, đồ cao hơn phải chế tạo' };
  if (s.coins < it.price) return { ok: false, reason: 'Không đủ tiền' };
  let gear = null;
  if (it.slot === 'use') {
    if ((s.consumables[itemId] || 0) >= MAX_CONSUMABLE) return { ok: false, reason: `Chỉ mang tối đa ${MAX_CONSUMABLE}` };
    s.consumables[itemId] = (s.consumables[itemId] || 0) + 1;
  } else if (it.slot === 'misc') {
    s.items[itemId] = (s.items[itemId] || 0) + 1;
  } else {
    gear = gainGear(s, itemId, 0, 0, null, rng);
  }
  s.coins -= it.price;
  s.updated = Date.now();
  return { ok: true, gear };
}

export function sellPrice(g) {
  let spent = ITEMS[g.id].price * (RARITY[g.q || 0] || RARITY[0]).sell * (g.set ? 1.3 : 1);
  for (let n = 1; n <= g.plus; n++) spent += enhCoins(n);
  return Math.floor(spent * 0.4);
}

export function sellItem(s, u) {
  const f = findGear(s, u);
  if (!f) return { ok: false, reason: 'Không có món này' };
  if (f.slot) return { ok: false, reason: 'Hãy tháo ra trước khi bán' };
  s.coins += sellPrice(f.it);
  s.gear.splice(f.index, 1);
  s.updated = Date.now();
  return { ok: true };
}

// Mặc món trong túi (món cũ cùng ô về túi), hoặc tháo món đang mặc
export function equipItem(s, u) {
  const f = findGear(s, u);
  if (!f) return { ok: false, reason: 'Không có món này' };
  if (f.slot) {
    s.equip[f.slot] = null;
    s.gear.push(f.it);
    s.updated = Date.now();
    return { ok: true, off: true };
  }
  const it = ITEMS[f.it.id];
  if (s.level < it.level) return { ok: false, reason: `Cần cấp ${it.level}` };
  s.gear.splice(f.index, 1);
  if (s.equip[it.slot]) s.gear.push(s.equip[it.slot]);
  s.equip[it.slot] = f.it;
  s.updated = Date.now();
  return { ok: true };
}

// ---- Nguyên liệu & chế tạo ----
export function addMats(s, k, grade, n) {
  const g = Math.max(1, Math.min(MAT_GRADES, grade | 0));
  s.mats[k][g] = (s.mats[k][g] || 0) + n;
}
export const totalMats = (s) => MAT_KEYS.reduce((a, k) => a + s.mats[k].reduce((x, y) => x + (y || 0), 0), 0);
export function craftCheck(s, slot, t) {
  if (!SLOTS.includes(slot) || !(t >= 1 && t < GEAR_LEVELS.length)) return { ok: false, reason: 'Không chế được món này' };
  const c = craftCost(slot, t);
  const out = { ...c, ok: true, have: c.mats.map((k) => s.mats[k][t] || 0) };
  if (out.have.some((n) => n < c.n)) return { ...out, ok: false, reason: 'Thiếu nguyên liệu' };
  if (s.coins < c.coins) return { ...out, ok: false, reason: 'Không đủ bạc' };
  return out;
}
// Chế một món: phẩm ngẫu nhiên theo CRAFT_ODDS; phẩm Sử thi, Thần có tỉ lệ thuộc một bộ ngẫu nhiên
export function craft(s, slot, t, rng) {
  const c = craftCheck(s, slot, t);
  if (!c.ok) return c;
  for (const k of c.mats) s.mats[k][t] -= c.n;
  s.coins -= c.coins;
  const q = rollRarity(CRAFT_ODDS, rng);
  const set = rng() < SET_ODDS[q] ? SET_KEYS[Math.floor(rng() * SET_KEYS.length)] : null;
  const gear = gainGear(s, `${slot}_${t}`, 0, q, set, rng);
  s.stats.bestQ = Math.max(s.stats.bestQ ?? -1, q);
  s.updated = Date.now();
  return { ok: true, gear };
}
export function dismantle(s, u) {
  const f = findGear(s, u);
  if (!f) return { ok: false, reason: 'Không có món này' };
  if (f.slot) return { ok: false, reason: 'Hãy tháo ra trước khi phân rã' };
  const gain = dismantleGain(f.it);
  if (!gain) return { ok: false, reason: 'Đồ cấp 1 không phân rã được, hãy bán' };
  for (const k of gain.mats) addMats(s, k, gain.grade, gain.n);
  s.gear.splice(f.index, 1);
  s.updated = Date.now();
  return { ok: true, gain };
}

// ---- Đá & bùa ----
export function addStones(s, grade, n) {
  const g = Math.max(1, Math.min(MAX_STONE, grade | 0));
  s.stones[g] = (s.stones[g] || 0) + n;
}
export const totalStones = (s) => s.stones.reduce((a, b) => a + (b || 0), 0);
// Số đá dùng được khi lên +n: đá đúng cấp hoặc cấp cao hơn
export function stonesFor(s, n) {
  let k = 0;
  for (let g = stoneFor(n); g <= MAX_STONE; g++) k += s.stones[g] || 0;
  return k;
}
// Hợp đá: times lần, mỗi lần 2 viên cấp g (và bạc) thành 1 viên cấp g+1 với tỉ lệ MERGE_RATE[g]; xịt thì mất cả 2 viên
export function mergeStones(s, g, times = 1, rng = Math.random) {
  if (g < 1 || g >= MAX_STONE) return { ok: false, reason: 'Đá 10 là cấp cao nhất' };
  const can = Math.min(times, Math.floor((s.stones[g] || 0) / MERGE_N), Math.floor(s.coins / mergeCoins(g)));
  if (can < 1) return { ok: false, reason: (s.stones[g] || 0) < MERGE_N ? `Cần ${MERGE_N} viên đá ${g}` : 'Không đủ bạc' };
  let made = 0;
  for (let i = 0; i < can; i++) if (rng() * 100 < MERGE_RATE[g]) made++;
  s.stones[g] -= can * MERGE_N;
  s.stones[g + 1] = (s.stones[g + 1] || 0) + made;
  s.coins -= can * mergeCoins(g);
  s.updated = Date.now();
  return { ok: true, tries: can, made, failed: can - made };
}
export function buyCharm(s, id, qty = 1) {
  const c = CHARMS[id];
  if (!c) return { ok: false, reason: 'Không có bùa này' };
  if (s.coins < c.price * qty) return { ok: false, reason: 'Không đủ bạc' };
  s.coins -= c.price * qty;
  s.charms[id] = (s.charms[id] || 0) + qty;
  s.updated = Date.now();
  return { ok: true };
}
// Bùa rẻ nhất trong túi dùng được (kind: protect | transfer) cho bậc cần
export function bestCharm(s, kind, tier) {
  let best = null;
  for (const [id, c] of Object.entries(CHARMS)) if (c.kind === kind && c.tier >= tier && (s.charms[id] || 0) > 0 && (!best || c.tier < CHARMS[best].tier)) best = id;
  return best;
}

// ---- Cường hoá ----
// Kiểm tra một lần cường hoá: k viên đá, charm: id bùa bảo hộ hoặc null
export function enhanceCheck(s, u, k, charm = null) {
  const f = findGear(s, u);
  if (!f) return { ok: false, reason: 'Không có món này' };
  const plus = f.it.plus;
  if (plus >= MAX_ENH) return { ok: false, reason: 'Đã cường hoá tối đa', plus };
  const n = plus + 1;
  const out = { ok: true, plus, n, grade: stoneFor(n), k, full: ENH_STONES[n], have: stonesFor(s, n), coins: enhCoins(n), chance: enhChance(n, k), need: protectTier(plus), fall: enhFloor(plus), charm };
  if (k < 1) return { ...out, ok: false, reason: 'Hãy đặt đá vào' };
  if (k > ENH_SLOTS) return { ...out, ok: false, reason: `Tối đa ${ENH_SLOTS} viên` };
  if (k > out.have) return { ...out, ok: false, reason: `Không đủ đá ${out.grade}` };
  if (s.coins < out.coins) return { ...out, ok: false, reason: 'Không đủ bạc' };
  if (charm) {
    const c = CHARMS[charm];
    if (!c || c.kind !== 'protect' || !(s.charms[charm] > 0)) return { ...out, ok: false, reason: 'Không có bùa này' };
    if (!out.need) return { ...out, ok: false, reason: 'Đang ở mốc, xịt không tụt cấp' };
    if (c.tier < out.need) return { ...out, ok: false, reason: 'Bùa này không đủ bậc' };
  }
  return out;
}
// Cường hoá một lần. Trả về { ok, success, from, to, kept (bùa giữ cấp), chance }
export function enhance(s, u, k, charm, rng) {
  const c = enhanceCheck(s, u, k, charm);
  if (!c.ok) return c;
  let left = k; // trừ đá cấp thấp nhất dùng được trước
  for (let g = c.grade; g <= MAX_STONE && left > 0; g++) { const use = Math.min(left, s.stones[g] || 0); s.stones[g] -= use; left -= use; }
  s.coins -= c.coins;
  if (charm) s.charms[charm]--;
  const success = rng() * 100 < c.chance;
  const to = success ? c.n : charm ? c.plus : c.fall;
  findGear(s, u).it.plus = to;
  s.updated = Date.now();
  return { ok: true, success, from: c.plus, to, kept: !success && !!charm, chance: c.chance };
}
// Chuyển cấp: món from về +0, món to nhận cấp của from. Cần cùng loại và bùa chuyển cấp đủ bậc.
export function transferCheck(s, fromU, toU) {
  const a = findGear(s, fromU);
  const b = findGear(s, toU);
  if (!a || !b || fromU === toU) return { ok: false, reason: 'Chọn hai món khác nhau' };
  if (ITEMS[a.it.id].slot !== ITEMS[b.it.id].slot) return { ok: false, reason: 'Chỉ chuyển giữa hai món cùng loại' };
  const plus = a.it.plus;
  if (plus <= b.it.plus) return { ok: false, reason: 'Món nhận phải có cấp thấp hơn' };
  const tier = transferTier(plus);
  const charm = bestCharm(s, 'transfer', tier);
  if (!charm) return { ok: false, reason: `Cần ${Object.values(CHARMS).find((c) => c.kind === 'transfer' && c.tier === tier).name}`, tier };
  return { ok: true, plus, charm, tier };
}
export function transferEnh(s, fromU, toU) {
  const c = transferCheck(s, fromU, toU);
  if (!c.ok) return c;
  s.charms[c.charm]--;
  findGear(s, toU).it.plus = c.plus;
  findGear(s, fromU).it.plus = 0;
  s.updated = Date.now();
  return { ok: true, plus: c.plus, charm: c.charm };
}

// Save bản 2 trở về trước: 3 ô (vũ khí, giáp, trang sức), mỗi món một chiếc. Đổi sang món mới cùng loại, giữ cấp cường hoá.
const OLD_GEAR = {
  dao_sat: ['weapon', 0], ma_tau: ['weapon', 1], dai_dao: ['weapon', 1], long_dao: ['weapon', 2], than_dao: ['weapon', 3],
  ao_vai: ['armor', 0], giap_da: ['armor', 1], giap_dong: ['armor', 1], giap_sat: ['armor', 2], kim_giap: ['armor', 3],
  nhan_dong: ['ring', 1], bua_ho: ['necklace', 1], ngoc_boi: ['necklace', 1],
};
const OLD_REFUND = { tui_gam: 350, vong_ngoc: 350 }; // không còn ô cho túi gấm, vòng ngọc: trả lại bạc
const clampPlus = (p) => Math.max(0, Math.min(MAX_ENH, p | 0));
function migrateOldGear(out, s) {
  const maxT = GEAR_LEVELS.filter((L) => L <= out.level).length - 1; // đổi sang bậc nhân vật mặc được
  const oldEquip = Object.values(s.equip || {});
  out.gear = [];
  out.equip = emptyEquip();
  out.nextU = 1;
  for (const [id, p] of Object.entries(s.inventory || {})) {
    const plus = clampPlus(p);
    if (OLD_REFUND[id]) {
      let v = OLD_REFUND[id];
      for (let n = 1; n <= plus; n++) v += enhCoins(n) * 0.4;
      out.coins += Math.floor(v);
      continue;
    }
    const m = OLD_GEAR[id];
    if (!m) continue;
    const id2 = `${m[0]}_${Math.min(m[1], maxT)}`;
    const g = { u: out.nextU++, id: id2, plus, q: 0, st: midGear(id2) };
    if (oldEquip.includes(id) && !out.equip[m[0]]) out.equip[m[0]] = g;
    else out.gear.push(g);
  }
}
// Chỉ số đã quay [[k, v], ...]: giữ nếu hợp lệ (bản 0.12.0 lưu dạng {k: v} thì đổi sang danh sách);
// đồ cũ chưa có thì dòng chính lấy giữa khoảng, dòng phụ quay theo số hiệu món
function cleanStats(id, q, st, u) {
  const it = ITEMS[id];
  const main = GEAR_MAIN[it.slot];
  const lines = Array.isArray(st) ? st : st && typeof st === 'object' ? Object.entries(st) : null;
  const ok = lines && lines.length === it.lines && lines.every((l, i) => Array.isArray(l) && (i === 0 ? l[0] === main : SUB_KEYS.includes(l[0])) && Number.isFinite(+l[1]) && +l[1] > 0);
  if (ok) return lines.map(([k, v]) => [k, +v]);
  return [...midGear(id, q), ...rollGear(id, q, makeRng((u || 1) * 7919 + 11)).slice(1)];
}
function cleanGear(out, s) {
  const seen = new Set();
  const fix = (g) => {
    if (!g || typeof g !== 'object' || !isGear(g.id)) return null;
    let u = g.u | 0;
    if (u < 1 || seen.has(u)) u = 0;
    if (u) seen.add(u);
    const out = { u, id: g.id, plus: clampPlus(g.plus), q: Math.max(0, Math.min(RARITY.length - 1, g.q | 0)) };
    out.st = cleanStats(g.id, out.q, g.st, u);
    if (g.set && SETS[g.set] && out.q >= 2) out.set = g.set;
    return out;
  };
  out.equip = emptyEquip();
  out.gear = [];
  for (const k of SLOTS) {
    const g = fix(s.equip?.[k]);
    if (!g) continue;
    if (ITEMS[g.id].slot === k) out.equip[k] = g; else out.gear.push(g);
  }
  for (const x of Array.isArray(s.gear) ? s.gear : []) { const g = fix(x); if (g) out.gear.push(g); }
  let next = Math.max(0, ...seen) + 1;
  for (const g of allGear(out)) if (!g.u) g.u = next++;
  out.nextU = Math.max(next, s.nextU | 0);
}

// Kiểm tra & vá save cũ / hỏng
export function sanitize(s) {
  if (s && typeof s === 'object' && s.classId === 'moc') s = { ...s, classId: 'loi', look: 0 }; // hệ Mộc đã bỏ: nhân vật cũ chuyển sang hệ Lôi
  if (!s || typeof s !== 'object' || !CLASSES[s.classId]) return null;
  const fresh = newGame(s.name, s.classId, s.look);
  const out = { ...fresh, ...s };
  out.level = Math.min(MAX_LEVEL, Math.max(1, out.level | 0));
  out.coins = Math.max(0, Math.floor(+out.coins || 0));
  if (s.inventory && !Array.isArray(s.gear)) migrateOldGear(out, s);
  else cleanGear(out, s);
  delete out.inventory;
  // Điểm tiềm năng: save cũ chưa có thì để trống cho người chơi tự cộng, tặng 1 Tẩy Tủy Đan
  out.attr = NO_ATTR();
  for (const k of Object.keys(ATTRS)) out.attr[k] = Math.max(0, Math.floor(+s.attr?.[k] || 0));
  if (pointsLeft(out) < 0) out.attr = NO_ATTR();
  out.items = { tay_tuy: s.attr ? Math.max(0, Math.floor(+s.items?.tay_tuy || 0)) : 1 };
  out.consumables = { ...fresh.consumables, ...s.consumables };
  out.progress = { ...s.progress };
  out.maps = {};
  for (const [id, m] of Object.entries(s.maps || {})) {
    out.maps[id] = { gate: !!m?.gate, chests: Array.isArray(m?.chests) ? m.chests.filter((n) => Number.isInteger(n)) : [] };
  }
  // Save bản cũ (3 trận mỗi vùng): đã thắng trận 2 thì coi như cổng trại đã mở
  for (const t of TERRITORIES) {
    const p = out.progress[t.id] || 0;
    if (p >= 2 && !out.maps[t.id]) out.maps[t.id] = { gate: true, chests: [] };
    if (p === 2) out.progress[t.id] = 1;
  }
  out.at = Number.isInteger(s.at) && s.at >= 0 && s.at < TERRITORIES.length ? s.at : 0;
  out.arena = { ...fresh.arena, ...s.arena };
  out.stats = { ...fresh.stats, ...s.stats };
  for (const k of Object.keys(fresh.stats)) out.stats[k] = Number.isFinite(+out.stats[k]) ? Math.floor(+out.stats[k]) : fresh.stats[k];
  out.settings = { ...fresh.settings, ...s.settings };
  const rank = (v) => Math.max(1, Math.min(LADDER_SIZE + 1, Math.floor(+v) || LADDER_SIZE + 1));
  out.ladder = { rank: rank(s.ladder?.rank), best: rank(s.ladder?.best) };
  out.ladder.best = Math.min(out.ladder.best, out.ladder.rank);
  out.tower = { best: Math.max(0, Math.floor(+s.tower?.best || 0)) };
  const ids = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  out.ach = { done: ids(s.ach?.done), got: ids(s.ach?.got) };
  out.bots = {};
  for (const [id, b] of Object.entries(s.bots && typeof s.bots === 'object' ? s.bots : {})) {
    if (!/^b\d+_\d$/.test(id) || !b || !Array.isArray(b.p)) continue;
    out.bots[id] = { lv: Math.max(1, Math.min(MAX_LEVEL, Math.floor(+b.lv) || 1)), xp: Math.max(0, Math.floor(+b.xp) || 0), p: b.p.slice(0, 6).map((v) => Math.max(0, Math.min(20, Math.floor(+v) || 0))) };
  }
  // Đá: mảng 11 ô; save cũ đổi quặng sắt thành đá 1 (1 đổi 1)
  out.stones = fresh.stones.map((_, g) => (g && Number.isFinite(+s.stones?.[g]) ? Math.max(0, Math.floor(+s.stones[g])) : 0));
  if (Number.isFinite(+s.ore) && s.ore > 0) out.stones[1] += Math.floor(s.ore);
  delete out.ore;
  out.mats = NO_MATS();
  for (const k of MAT_KEYS) for (let g = 1; g <= MAT_GRADES; g++) out.mats[k][g] = Math.max(0, Math.floor(+s.mats?.[k]?.[g] || 0));
  out.charms = {};
  for (const [id, n] of Object.entries(s.charms || {})) if (CHARMS[id] && n > 0) out.charms[id] = Math.floor(n);
  out.v = SAVE_VERSION;
  return out;
}
