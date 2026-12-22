// Trạng thái người chơi: tạo nhân vật, chỉ số, trang bị, phần thưởng. Không đụng DOM.
import {
  SAVE_VERSION, CLASSES, BASE_CRIT, ITEMS, SKILL_UNLOCK_LEVELS, MAX_LEVEL, HERO_MAX_LEVEL, MAX_CONSUMABLE, TERRITORIES, ZONES, stoneGrade,
  MAX_ENH, MAX_STONE, ENH_SLOTS, ENH_STONES, CHARMS, MERGE_N, MERGE_RATE, SLOTS, ATTRS, POINTS_PER_LEVEL, CRIT_CAP, GEAR_LEVELS, isGear,
  RARITY, CRAFT_ODDS, DROP_ODDS, CHAMP_DROP_ODDS, SET_ODDS, SETS, SET_KEYS, MAT_KEYS, MAT_GRADES, craftCost, dismantleGain, rollRarity,
  xpToNext, statsForLevel, titleFor, enhStats, enhCoins, enhChance, stoneWorth, enhFloor, protectTier, transferTier, stoneFor, mergeCoins, chestReward,
  GEAR_MAIN, SUB_KEYS, rollGear, midGear, lineRange, enhLine, refGear, combatPower,
  LADDER_SIZE, LADDER_REACH, ladderReward, towerReward, dropTier, rerollCost, rollSub, isHard,
} from './data.js';
import { skillTable, passiveOf, cleanTalents, talentAt, TALENT_LEVELS } from './talents.js';
import { petSpec, petGain, petAura, petPower, petLoot, givePetLoot, towerEgg, ladderEggs, cleanPet, newPets, oldBossGift } from './pets.js';
import { makeRng } from './rng.js';

const NO_ATTR = () => ({ cl: 0, nl: 0, tp: 0, tl: 0 });
const NO_MATS = () => Object.fromEntries(MAT_KEYS.map((k) => [k, new Array(MAT_GRADES + 1).fill(0)]));
const emptyEquip = () => Object.fromEntries(SLOTS.map((k) => [k, null]));

export const QUICK_MAX = 100; // số lượt Hạ nhanh tối đa (hồi 1 lượt mỗi phút, xem idle.js)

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
    arena: { wins: 0, losses: 0, seed: 1, free: true }, // seed: bộ đối thủ đấu cược đang hiện; free: còn lượt đổi đối thủ miễn phí
    ladder: { rank: LADDER_SIZE + 1, best: LADDER_SIZE + 1 }, // hạng trên bảng Lôi đài (101: chưa vào bảng)
    tower: { best: 0 },               // tầng cao nhất đã vượt ở Thông Thiên Tháp
    ach: { done: [], got: [] },       // thành tựu đã đạt / đã nhận thưởng
    bots: {},                         // nhân vật máy trên bản đồ: id -> { lv, xp, p: cấp cường hoá 6 món } (bots.js)
    bestiary: {},                     // Yêu thú phổ: tên quái -> { n: số con đã hạ, c: số con tinh anh, claimed: số mốc đã nhận, grade: cấp đá thưởng }
    codes: [],                        // mã quà tặng đã dùng (giftcode.js)
    sold: [],                         // 5 món bán gần nhất để mua lại ở Chợ: [{ g: món, p: giá đã bán }], mới nhất trước
    // champs: quái tinh anh đã hạ; crits: đòn chí mạng; maxCombo: liên hoàn dài nhất (số đợt ăn); bigGroup: bộ to nhất; bestQ: phẩm đồ chế tốt nhất
    stats: { battles: 0, wins: 0, champs: 0, crits: 0, maxCombo: 0, bigGroup: 0, bestQ: -1 },
    talents: {},                      // nhánh kỹ năng đã chọn: { 15: 'a'|'b', 30…, 50…, 75… } (talents.js)
    pet: newPets(),                   // linh thú: con đang mang, kinh nghiệm, sao, trứng, Linh Đan, Thú Hồn (pets.js)
    tinh: 0,                          // Ma Tinh (rơi ở Ác mộng): chế và tẩy luyện đồ cấp 110, 120
    quick: { n: QUICK_MAX, at: 0 },   // lượt Hạ nhanh còn lại lúc `at` (idle.js)
    settings: { haptics: true, fast2: false, hint: false, hideHat: false, eco: false }, // hint: đã biết cách đi trên bản đồ, khỏi nhắc nữa
  };
}

export function conqueredCount(s) {
  return TERRITORIES.filter((t) => (s.progress[t.id] || 0) >= 3).length;
}
// Số vùng Ác mộng đã dẹp yên
export const hardCount = (s) => ZONES.filter((t) => t.hard && (s.progress[t.id] || 0) >= 3).length;

export function isTerritoryUnlocked(s, index) {
  if (index === 0) return true;
  return (s.progress[ZONES[index - 1].id] || 0) >= 3; // vùng Ác mộng đầu tiên mở khi dẹp xong Thiên Ma Điện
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
  const ps = passiveOf(s); // nội tại của hệ và nhánh kỹ năng
  const pa = petAura(s); // hộ chủ của linh thú đang mang
  if (sb.mainP) attr[c.main] = Math.round(attr[c.main] * (1 + sb.mainP));
  const st = {
    hp: base.hp + eq.hp + (title.hp || 0),
    atk: base.atk + eq.atk + (title.atk || 0),
    def: base.def + eq.def + (title.def || 0),
    acc: base.acc, eva: base.eva,
    crit: BASE_CRIT + (ps.crit || 0) + eq.crit + sb.crit + (pa.crit || 0),
  };
  for (const [k, fx] of Object.entries(c.per)) for (const [stat, v] of Object.entries(fx)) st[stat] += attr[k] * v;
  st.atk *= (1 + sb.atkP) * (1 + (pa.atk || 0));
  st.def *= 1 + sb.defP;
  st.hp *= (1 + sb.hpP) * (1 + (pa.hp || 0));
  for (const [k, m] of Object.entries(c.mult || {})) st[k] *= m; // hệ số riêng của hệ (data.js CLASSES.mult)
  for (const k of ['hp', 'atk', 'def', 'acc', 'eva']) st[k] = Math.round(st[k]);
  // chí mạng vượt trần không phí: mỗi 1% dư thành 1% sát thương chí mạng (Lôi về cuối game)
  st.critDmg = Math.max(0, Math.round((st.crit - CRIT_CAP) * 1000) / 1000) + (ps.critDmg || 0);
  st.crit = Math.min(CRIT_CAP, Math.round(st.crit * 1000) / 1000);
  return { ...st, attr, coinMult: 1 + (pa.luck || 0), xpMult: 1 + (pa.luck || 0) };
}

// Lực chiến của nhân vật (xem combatPower). Qua cấp 100 vẫn so với quân địch cấp 100 (nội dung dừng ở 100),
// nên hằng số giảm sát thương tính theo cấp 100: lên cấp luôn làm Lực chiến tăng.
// Nhánh kỹ năng và đòn của linh thú không nằm trong chỉ số nên nhân thêm phần đo được: mỗi nhánh đã chọn 3,5%, linh thú theo bậc, cấp, sao (petPower).
const growPower = (s) => (1 + 0.035 * TALENT_LEVELS.filter((lv) => talentAt(s, lv)).length) * petPower(s);
export const powerOf = (s) => Math.round(combatPower(totalStats(s), Math.min(s.level, MAX_LEVEL)) * growPower(s));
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
    hp: t.hp, atk: t.atk, def: t.def, acc: t.acc, eva: t.eva, crit: t.crit, critDmg: t.critDmg, energy: 0,
    skills: unlockedSkills(s), table: skillTable(s), passive: passiveOf(s), pet: petSpec(s), smart: 2, // nút Tự đánh của ta cũng tính trước như quân khôn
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

// Cộng kinh nghiệm, trả về số cấp vừa lên. Qua cấp 100 vẫn lên tiếp (kinh nghiệm cần tăng vọt, xem xpToNext),
// chỉ dừng ở trần HERO_MAX_LEVEL.
export function addXp(s, amount) {
  if (!(Number.isFinite(s.xp) && s.xp >= 0)) s.xp = 0;
  if (s.level >= HERO_MAX_LEVEL) { s.xp = 0; return 0; }
  s.xp += Math.max(0, Math.floor(+amount || 0));
  let ups = 0;
  while (s.level < HERO_MAX_LEVEL && s.xp >= xpToNext(s.level)) {
    s.xp -= xpToNext(s.level);
    s.level++;
    ups++;
  }
  if (s.level >= HERO_MAX_LEVEL) s.xp = 0;
  return ups;
}
// Tiến độ kinh nghiệm để hiện thanh: { need, pct (0..100), max: đã tới trần }
export function xpProgress(s) {
  if (s.level >= HERO_MAX_LEVEL) return { need: 0, pct: 100, max: true };
  const need = xpToNext(s.level);
  return { need, pct: Math.max(0, Math.min(100, ((s.xp || 0) / need) * 100)), max: false };
}

// ---- Yêu thú phổ: đếm số quái từng loại đã hạ (theo tên; bản tinh anh tính chung tên, đếm riêng thêm) ----
// Mốc thưởng: [số con đã hạ, số viên đá]. Chỉ thưởng đá (không bao giờ có bùa), cấp đá theo vùng loài đó sống.
// Cả 4 mốc của một loài được 37 viên, cỡ 7% số đá chính loài đó rơi ra trong 1000 trận: thưởng thêm cho vui, không lấn át đá rơi.
export const BEAST_MILESTONES = [[10, 2], [100, 5], [500, 10], [1000, 20]];
// grade: cấp đá thưởng mốc = cấp đá của vùng cao nhất đã hạ loài này (tháp: cấp đá của tầng)
export function recordKill(s, enemy, grade) {
  const name = enemy && typeof enemy.name === 'string' ? enemy.name.slice(0, 40) : '';
  if (!name) return null;
  if (!s.bestiary || typeof s.bestiary !== 'object') s.bestiary = {};
  const b = s.bestiary[name] || (s.bestiary[name] = { n: 0, c: 0, claimed: 0, grade: 1 });
  b.n++;
  if (enemy.champ) b.c++;
  b.grade = Math.max(b.grade || 1, Math.max(1, Math.min(MAX_STONE, grade | 0)));
  return b;
}

export function mapState(s, tIndex) {
  const id = ZONES[tIndex].id;
  if (!s.maps[id]) s.maps[id] = { gate: false, chests: [] };
  return s.maps[id];
}
export function isConquered(s, tIndex) {
  return (s.progress[ZONES[tIndex].id] || 0) >= 3;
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

// Gộp phần thưởng linh thú vào kết quả trận (để bảng kết quả hiện)
function addPetLoot(r, o) {
  if (!o || !(o.dan || o.hon || (o.egg && (o.egg.linh || o.egg.than)))) return;
  const p = r.pet || (r.pet = { dan: 0, hon: 0, egg: { linh: 0, than: 0 } });
  p.dan += o.dan || 0;
  p.hon += o.hon || 0;
  for (const k of Object.keys(p.egg)) p.egg[k] += (o.egg && o.egg[k]) || 0;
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
    const mt = ctx.kind === 'campaign' ? ctx.enemy.reward.tinh : null; // Ma Tinh: chỉ ở Ác mộng
    if (mt && rng() < mt.chance) r.tinh = mt.min + Math.floor(rng() * (mt.max - mt.min + 1));
    const gd = ctx.kind === 'campaign' ? ctx.enemy.reward.gear : null;
    if (gd && rng() < gd.chance) r.gearDrop = { id: `${SLOTS[Math.floor(rng() * SLOTS.length)]}_${gd.tier}`, q: rollRarity(ctx.enemy.champ ? CHAMP_DROP_ODDS : DROP_ODDS, rng) };
  }
  // Thua hay rút lui đều không nhận gì: tiền và kinh nghiệm nhặt trong trận cũng mất
  if (ctx.kind === 'arena') {
    if (win) { r.coins += ctx.stake + (ctx.prize ?? ctx.stake); s.arena.wins++; } // trả lại tiền cược cộng tiền thắng (prize: theo sức đối thủ)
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
    const egg = towerEgg(ctx.floor);
    if (egg) addPetLoot(r, { egg: { [egg]: 1 } });
    if (tw.gear) r.gearDrop = { id: `${SLOTS[Math.floor(rng() * SLOTS.length)]}_${tw.gear.tier}`, q: rollRarity(CHAMP_DROP_ODDS, rng) };
  }
  // Bảng xếp hạng: thắng hiệp khách xếp trên thì lấy hạng của họ; lần đầu lên hạng mới nhận bạc thưởng
  if (ctx.kind === 'ladder') {
    if (win && ctx.ladder < s.ladder.rank) {
      r.rankFrom = s.ladder.rank;
      r.rankTo = ctx.ladder;
      if (ctx.ladder < s.ladder.best) { r.ladderCoins = ladderReward(s.ladder.best, ctx.ladder); r.coins += r.ladderCoins; addPetLoot(r, { egg: ladderEggs(s.ladder.best, ctx.ladder) }); s.ladder.best = ctx.ladder; }
      s.ladder.rank = ctx.ladder;
    }
    if (win) s.arena.wins++; else s.arena.losses++;
  }
  // Lại quả: tiền cược đã trừ lúc vào trận (xem placeArenaStake)
  s.coins += r.coins;
  if (r.stones) addStones(s, r.stones.grade, r.stones.n);
  for (const m of r.mats || []) addMats(s, m.k, m.grade, m.n);
  if (r.tinh) s.tinh = (s.tinh || 0) + r.tinh;
  if (r.gearDrop) r.gear = gainGear(s, r.gearDrop.id, 0, r.gearDrop.q, null, rng);
  r.levelUps = addXp(s, r.xp);
  if (ctx.kind === 'campaign' && win) {
    const terr = ZONES[ctx.tIndex];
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
  // Trứng, Linh Đan, Thú Hồn: rơi trên bản đồ, nhiều nhất ở chủ tướng; lần đầu dẹp yên một vùng chắc chắn có trứng
  if (r.pet) givePetLoot(s, r.pet);
  if (ctx.kind === 'campaign' && win) addPetLoot(r, petLoot(s, ctx.enemy.champ ? 'champ' : ctx.rank || ctx.enemy.rank, isHard(ctx.tIndex), r.conquered, rng));
  // Yêu thú phổ: quái trên bản đồ (mọi loại, kể cả phó tướng, chủ tướng) và quân giữ tháp
  if (win && ctx.kind === 'campaign') recordKill(s, ctx.enemy, stoneGrade(ctx.tIndex | 0));
  if (win && ctx.kind === 'tower' && ctx.floor) recordKill(s, ctx.enemy, towerReward(ctx.floor).stones.grade);
  // linh thú đi cùng thân thêm: trận thường 1, quái mạnh 3 (hạ nhanh thì không tính)
  if (win && !ctx.quick) { const n = petGain(s, ctx.enemy.strong ? 3 : 1); if (n) r.petUp = n; }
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

// Bậc của quân Lôi đài (tiền, kinh nghiệm mỗi ô): cùng công thức với bảng xếp hạng và tháp (cấp / 9)
export const foeTier = (level) => Math.min(11, Math.floor(Math.max(1, level) / 9));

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

export const SOLD_KEEP = 5; // số món bán gần nhất còn mua lại được ở Chợ
function rememberSold(s, g, p) {
  if (!Array.isArray(s.sold)) s.sold = [];
  s.sold.unshift({ g, p });
  s.sold.length = Math.min(s.sold.length, SOLD_KEEP);
}
export function sellItem(s, u) {
  const r = removeGear(s, [u], 'sell');
  return r.ok ? { ok: true, coins: r.coins, undo: r.undo } : r;
}
// Mua lại món đã bán (giá bằng giá đã bán)
export function buyBack(s, i) {
  const e = Array.isArray(s.sold) ? s.sold[i] : null;
  if (!e) return { ok: false, reason: 'Không có món này' };
  if (s.coins < e.p) return { ok: false, reason: 'Không đủ bạc' };
  s.coins -= e.p;
  s.sold.splice(i, 1);
  if (findGear(s, e.g.u)) e.g.u = s.nextU++;
  s.gear.push(e.g);
  s.updated = Date.now();
  return { ok: true, gear: e.g };
}
// Khoá / mở khoá một món: món khoá không bán, không phân rã được và không bị Dọn túi
export function toggleLock(s, u) {
  const f = findGear(s, u);
  if (!f) return false;
  if (f.it.lock) delete f.it.lock; else f.it.lock = true;
  s.updated = Date.now();
  return !!f.it.lock;
}

// Bán hoặc phân rã một loạt món trong túi. mode: 'sell' | 'dis' (đồ cấp 1 không phân rã được thì bán).
// Trả về { ok, sold: [món], dis: [món], coins, mats: [{ k, grade, n }], undo } — undo dùng cho undoRemove.
export function removeGear(s, us, mode = 'sell') {
  const picked = [];
  for (const u of us) {
    const f = findGear(s, u);
    if (!f) return { ok: false, reason: 'Không có món này' };
    if (f.slot) return { ok: false, reason: mode === 'sell' ? 'Hãy tháo ra trước khi bán' : 'Hãy tháo ra trước khi phân rã' };
    if (f.it.lock) return { ok: false, reason: 'Món này đang khoá' };
    picked.push(f.it);
  }
  if (mode === 'dis' && picked.length === 1 && !dismantleGain(picked[0])) return { ok: false, reason: 'Đồ cấp 1 không phân rã được, hãy bán' };
  if (!picked.length) return { ok: false, reason: 'Không có món nào' };
  const undo = { items: picked.map((g) => ({ g, index: s.gear.indexOf(g) })), coins: 0, mats: [], tinh: 0, soldBefore: (s.sold || []).slice() };
  const out = { ok: true, sold: [], dis: [], coins: 0, mats: [], tinh: 0, undo };
  const mats = {};
  for (const g of picked) {
    const gain = mode === 'dis' ? dismantleGain(g) : null;
    if (gain) {
      for (const k of gain.mats) { addMats(s, k, gain.grade, gain.n); const key = `${k}:${gain.grade}`; mats[key] = (mats[key] || 0) + gain.n; }
      if (gain.tinh) { s.tinh = (s.tinh || 0) + gain.tinh; out.tinh += gain.tinh; }
      out.dis.push(g);
    } else {
      const p = sellPrice(g);
      s.coins += p;
      out.coins += p;
      rememberSold(s, g, p);
      out.sold.push(g);
    }
    s.gear.splice(s.gear.indexOf(g), 1);
  }
  out.mats = Object.entries(mats).map(([key, n]) => { const [k, grade] = key.split(':'); return { k, grade: +grade, n }; });
  undo.coins = out.coins;
  undo.mats = out.mats;
  undo.tinh = out.tinh;
  s.updated = Date.now();
  return out;
}
// Hoàn tác removeGear: trả món về đúng chỗ cũ trong túi, trừ lại bạc và nguyên liệu đã nhận.
// Không được nếu bạc hoặc nguyên liệu đó đã tiêu mất.
export function undoRemove(s, undo) {
  if (!undo || !undo.items) return { ok: false, reason: 'Không còn gì để hoàn tác' };
  if (s.coins < undo.coins) return { ok: false, reason: 'Bạc nhận được đã tiêu mất, không hoàn tác được' };
  if (undo.mats.some((m) => (s.mats[m.k]?.[m.grade] || 0) < m.n) || (s.tinh || 0) < (undo.tinh || 0)) return { ok: false, reason: 'Nguyên liệu nhận được đã dùng mất, không hoàn tác được' };
  if (undo.items.some(({ g }) => findGear(s, g.u))) return { ok: false, reason: 'Đã hoàn tác rồi' };
  s.coins -= undo.coins;
  for (const m of undo.mats) s.mats[m.k][m.grade] -= m.n;
  s.tinh = (s.tinh || 0) - (undo.tinh || 0);
  for (const { g, index } of [...undo.items].sort((a, b) => a.index - b.index)) s.gear.splice(Math.min(Math.max(0, index), s.gear.length), 0, g);
  const back = new Set(undo.items.map(({ g }) => g));
  s.sold = (undo.soldBefore || []).filter((e) => !back.has(e.g)).slice(0, SOLD_KEEP);
  undo.items = null;
  s.updated = Date.now();
  return { ok: true };
}

// Lực chiến nếu mặc món u (món đang mặc cùng ô về túi). Tính trên bản sao, save không đổi.
export function powerIfEquipped(s, u) {
  const f = findGear(s, u);
  if (!f || f.slot) return powerOf(s);
  const t = { ...s, equip: { ...s.equip, [ITEMS[f.it.id].slot]: f.it } };
  return powerOf(t);
}
// Dòng ẩn của bộ sẽ mất nếu mặc món u: [{ set, n: số món còn lại, lost: [4|6] }]
export function setLossIfEquipped(s, u) {
  const f = findGear(s, u);
  if (!f || f.slot) return [];
  const cur = s.equip[ITEMS[f.it.id].slot];
  if (!cur || !cur.set || cur.set === f.it.set) return [];
  const n = setCounts(s)[cur.set] || 0;
  const lost = [6, 4].filter((m) => n >= m && n - 1 < m);
  return lost.length ? [{ set: cur.set, n: n - 1, lost }] : [];
}
// Đồ thừa để Dọn túi: món trong túi chưa khoá, +0, không thuộc bộ, mà kém hơn rõ món đang mặc cùng ô
// (bậc thấp hơn, hoặc cùng bậc mà phẩm thấp hơn) và mặc vào cũng không tăng Lực chiến.
export function junkGear(s) {
  const p0 = powerOf(s);
  return s.gear.filter((g) => {
    if (g.lock || g.plus > 0 || g.set) return false;
    const it = ITEMS[g.id];
    const cur = s.equip[it.slot];
    if (!cur) return false;
    const ct = ITEMS[cur.id].t;
    const worse = it.t < ct || (it.t === ct && (g.q || 0) < (cur.q || 0));
    return worse && powerIfEquipped(s, g.u) <= p0;
  });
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
// Nguyên liệu thừa: bán lấy bạc, hoặc luyện thành Linh Đan cho linh thú ăn
export const matSell = (grade) => 3 * grade;   // bạc mỗi viên
export const MAT_PER_DAN = 10;                 // mỗi viên cấp g được g điểm, đủ 10 điểm thành một Linh Đan
// Nguyên liệu từ cấp 1 đến cấp `top` đang có: [{ k, grade, n }]
export const matsUpTo = (s, top) => MAT_KEYS.flatMap((k) => s.mats[k].map((n, g) => ({ k, grade: g, n: n || 0 })).filter((m) => m.grade >= 1 && m.grade <= top && m.n > 0));
export const matsWorth = (list) => ({
  n: list.reduce((a, m) => a + m.n, 0),
  coins: list.reduce((a, m) => a + m.n * matSell(m.grade), 0),
  dan: Math.floor(list.reduce((a, m) => a + m.n * m.grade, 0) / MAT_PER_DAN),
});
// Cấp nguyên liệu không còn dùng cho đồ vừa cấp nhân vật (0: chưa có cấp nào thừa)
export const oldMatGrade = (s) => Math.max(0, Math.min(MAT_GRADES, GEAR_LEVELS.filter((L) => L <= s.level).length - 1) - 1);
// mode: 'sell' | 'dan'. Trả về { ok, n, coins, dan, undo } — undo dùng cho undoMats
export function removeMats(s, list, mode = 'sell') {
  const take = list.filter((m) => m.n > 0);
  if (!take.length) return { ok: false, reason: 'Không có nguyên liệu nào' };
  if (take.some((m) => (s.mats[m.k]?.[m.grade] || 0) < m.n)) return { ok: false, reason: 'Không đủ nguyên liệu' };
  const w = matsWorth(take);
  if (mode === 'dan' && !w.dan) return { ok: false, reason: 'Ít quá, chưa đủ luyện một Linh Đan' };
  const got = { coins: mode === 'sell' ? w.coins : 0, dan: mode === 'dan' ? w.dan : 0 };
  for (const m of take) s.mats[m.k][m.grade] -= m.n;
  s.coins += got.coins;
  s.pet.dan += got.dan;
  s.updated = Date.now();
  return { ok: true, n: w.n, ...got, undo: { mats: take.map((m) => ({ ...m })), ...got } };
}
export function undoMats(s, undo) {
  if (!undo || !undo.mats) return { ok: false, reason: 'Không còn gì để hoàn tác' };
  if (s.coins < undo.coins) return { ok: false, reason: 'Bạc nhận được đã tiêu mất, không hoàn tác được' };
  if (s.pet.dan < undo.dan) return { ok: false, reason: 'Linh Đan nhận được đã dùng mất, không hoàn tác được' };
  s.coins -= undo.coins;
  s.pet.dan -= undo.dan;
  for (const m of undo.mats) addMats(s, m.k, m.grade, m.n);
  undo.mats = null;
  s.updated = Date.now();
  return { ok: true };
}
export function craftCheck(s, slot, t) {
  if (!SLOTS.includes(slot) || !(t >= 1 && t < GEAR_LEVELS.length)) return { ok: false, reason: 'Không chế được món này' };
  const c = craftCost(slot, t);
  const out = { ...c, ok: true, have: c.mats.map((k) => s.mats[k][c.grade] || 0), haveTinh: s.tinh || 0 };
  if (out.have.some((n) => n < c.n)) return { ...out, ok: false, reason: 'Thiếu nguyên liệu' };
  if (out.haveTinh < c.tinh) return { ...out, ok: false, reason: 'Thiếu Ma Tinh (rơi ở Ác mộng)' };
  if (s.coins < c.coins) return { ...out, ok: false, reason: 'Không đủ bạc' };
  return out;
}
// Chế một món: phẩm ngẫu nhiên theo CRAFT_ODDS; phẩm Sử thi, Thần có tỉ lệ thuộc một bộ ngẫu nhiên
export function craft(s, slot, t, rng) {
  const c = craftCheck(s, slot, t);
  if (!c.ok) return c;
  for (const k of c.mats) s.mats[k][c.grade] -= c.n;
  s.tinh = (s.tinh || 0) - c.tinh;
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
  const gain = f ? dismantleGain(f.it) : null;
  const r = removeGear(s, [u], 'dis');
  return r.ok ? { ok: true, gain, undo: r.undo } : r;
}

// ---- Tẩy luyện: trả giá rồi quay lại các dòng phụ không khoá; xem xong mới chọn giữ dòng cũ hay lấy dòng mới ----
// locks: vị trí các dòng giữ nguyên (dòng 0 là dòng chính, luôn giữ). Phải chừa ít nhất một dòng để quay.
export function rerollCheck(s, u, locks = []) {
  const f = findGear(s, u);
  if (!f) return { ok: false, reason: 'Không có món này' };
  const n = f.it.st.length;
  if (n < 2) return { ok: false, reason: 'Món này chưa có dòng phụ (cần đồ từ cấp 30)' };
  const lock = [...new Set(locks)].filter((i) => Number.isInteger(i) && i > 0 && i < n);
  const c = rerollCost(f.it, lock.length);
  const out = { ...c, ok: true, lock, lines: n, have: s.stones[c.grade] || 0, haveTinh: s.tinh || 0 };
  if (lock.length >= n - 1) return { ...out, ok: false, reason: 'Hãy chừa ít nhất một dòng để tẩy' };
  if (out.have < c.stones) return { ...out, ok: false, reason: `Thiếu đá ${c.grade}` };
  if (out.haveTinh < c.tinh) return { ...out, ok: false, reason: 'Thiếu Ma Tinh (rơi ở Ác mộng)' };
  if (s.coins < c.coins) return { ...out, ok: false, reason: 'Không đủ bạc' };
  return out;
}
// Trả về { ok, lines: các dòng mới } — chưa thay vào món, gọi rerollTake nếu người chơi lấy
export function reroll(s, u, locks, rng) {
  const c = rerollCheck(s, u, locks);
  if (!c.ok) return c;
  s.stones[c.grade] -= c.stones;
  s.tinh = (s.tinh || 0) - c.tinh;
  s.coins -= c.coins;
  s.updated = Date.now();
  const g = findGear(s, u).it;
  return { ok: true, lines: g.st.map((l, i) => (i === 0 || c.lock.includes(i) ? [...l] : rollSub(g.id, g.q || 0, rng))) };
}
export function rerollTake(s, u, lines) {
  const f = findGear(s, u);
  if (!f || !Array.isArray(lines) || lines.length !== f.it.st.length) return { ok: false, reason: 'Không có món này' };
  f.it.st = lines.map((l) => [...l]);
  s.updated = Date.now();
  return { ok: true };
}
// Lực chiến nếu một món có các dòng khác (tính trên bản sao). Món trong túi thì tính như đang mặc
export function powerWithLines(s, u, lines) {
  const f = findGear(s, u);
  if (!f) return powerOf(s);
  return powerOf({ ...s, equip: { ...s.equip, [ITEMS[f.it.id].slot]: { ...f.it, st: lines } } });
}

// ---- Đá & bùa ----
export function addStones(s, grade, n) {
  const g = Math.max(1, Math.min(MAX_STONE, grade | 0));
  s.stones[g] = (s.stones[g] || 0) + n;
}
export const totalStones = (s) => s.stones.reduce((a, b) => a + (b || 0), 0);
// Số đá dùng được khi lên +n: chỉ đá đúng cấp; high: người chơi bật "Dùng cả đá cấp cao" thì tính cả đá cấp cao hơn
export function stonesFor(s, n, high = false) {
  const g0 = stoneFor(n);
  let k = 0;
  for (let g = g0; g <= (high ? MAX_STONE : g0); g++) k += s.stones[g] || 0;
  return k;
}
// Giá trị của các viên đá trong kế hoạch, tính bằng đá đúng cấp: đá cao hơn 1 cấp = 2 viên, 2 cấp = 4 viên…
// (đúng tỉ giá hợp đá 2 viên thành 1), nên đặt đá cấp cao lên cấp thấp thì tỉ lệ cao hơn, ít viên hơn.
export const planWorth = (plan, n) => plan.reduce((a, g) => a + stoneWorth(g, n), 0);
// Số viên ít nhất để đạt tỉ lệ tối đa khi lên +n với đá đang có (null: đá đang có không đủ để đạt mức tối đa)
export function stonesToFull(s, n, high = false) {
  const have = Math.min(ENH_SLOTS, stonesFor(s, n, high));
  const plan = stonePlan(s, n, have, high);
  let w = 0;
  for (let i = 0; i < plan.length; i++) {
    w += stoneWorth(plan[i], n);
    if (w >= ENH_STONES[n]) return i + 1;
  }
  return null;
}
// Các viên đá sẽ bị trừ khi đặt k viên lên +n: đá đúng cấp trước, (nếu được phép) thiếu thì lấy cấp cao hơn, thấp nhất trước.
// Trả về mảng cấp đá, mỗi phần tử một viên.
export function stonePlan(s, n, k, high = false) {
  const g0 = stoneFor(n);
  const out = [];
  for (let g = g0; g <= (high ? MAX_STONE : g0) && out.length < k; g++) for (let i = 0; i < (s.stones[g] || 0) && out.length < k; i++) out.push(g);
  return out;
}
// Các viên đá người chơi tự chọn cho lần lên +n (mảng cấp đá, theo thứ tự đặt), đã kiểm: chỉ đá từ đúng cấp trở lên,
// không quá số đang có, tối đa ENH_SLOTS viên; đủ giá trị cho tỉ lệ tối đa rồi thì bỏ các viên sau (không tiêu phí đá)
export function fitPick(s, n, pick) {
  const g0 = stoneFor(n);
  const used = {};
  const out = [];
  let w = 0;
  for (const raw of pick || []) {
    const g = raw | 0;
    if (g < g0 || g > MAX_STONE || out.length >= ENH_SLOTS || w >= ENH_STONES[n]) continue;
    if ((used[g] || 0) >= (s.stones[g] || 0)) continue;
    used[g] = (used[g] || 0) + 1;
    out.push(g);
    w += stoneWorth(g, n);
  }
  return out;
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
// Bùa đúng bậc cần (kind: protect | transfer). Chỉ tự dùng bùa đúng bậc; bùa bậc cao hơn phải do người chơi tự chọn
// (xem usableCharms). Trả về id nếu trong túi có, ngược lại null.
export function bestCharm(s, kind, tier) {
  const id = charmOf(kind, tier);
  return id && (s.charms[id] || 0) > 0 ? id : null;
}
// Id bùa đúng bậc (có hay không có trong túi)
export const charmOf = (kind, tier) => Object.keys(CHARMS).find((id) => CHARMS[id].kind === kind && CHARMS[id].tier === tier) || null;
// Các bùa trong túi dùng được cho bậc cần (đúng bậc trước, rồi bậc cao dần)
export const usableCharms = (s, kind, tier) => Object.keys(CHARMS)
  .filter((id) => CHARMS[id].kind === kind && CHARMS[id].tier >= tier && (s.charms[id] || 0) > 0)
  .sort((a, b) => CHARMS[a].tier - CHARMS[b].tier);

// ---- Cường hoá ----
// Kiểm tra một lần cường hoá: k viên đá (hoặc mảng cấp đá người chơi tự chọn, xem fitPick), charm: id bùa bảo hộ hoặc null;
// high: cho tự lấy cả đá cấp cao hơn (khi k là số)
// have: số đá dùng được (theo high), exact: số đá đúng cấp, higher: số đá cấp cao hơn đang có
export function enhanceCheck(s, u, k, charm = null, high = false) {
  const f = findGear(s, u);
  if (!f) return { ok: false, reason: 'Không có món này' };
  const plus = f.it.plus;
  if (plus >= MAX_ENH) return { ok: false, reason: 'Đã cường hoá tối đa', plus };
  const n = plus + 1;
  const exact = stonesFor(s, n);
  const picked = Array.isArray(k);
  if (picked) high = k.some((g) => g > stoneFor(n));
  else if (k > ENH_SLOTS) return { ok: false, reason: `Tối đa ${ENH_SLOTS} viên`, plus, n, k };
  // đá đủ cho tỉ lệ tối đa rồi thì viên thêm vô ích: chỉ lấy đủ số cần (fullK), không tiêu phí
  const fullK = stonesToFull(s, n, high);
  if (!picked && fullK && k > fullK) k = fullK;
  const plan = picked ? fitPick(s, n, k) : stonePlan(s, n, k, high);
  if (picked) k = plan.length;
  const worth = planWorth(plan, n);
  const out = {
    ok: true, plus, n, grade: stoneFor(n), k, full: ENH_STONES[n], fullK, worth, plan, have: stonesFor(s, n, high), exact, higher: stonesFor(s, n, true) - exact, high,
    coins: enhCoins(n), chance: enhChance(n, worth), need: protectTier(plus), fall: enhFloor(plus), charm,
  };
  if (!out.have) return { ...out, ok: false, empty: true, reason: `Hết đá ${out.grade}` };
  if (k < 1) return { ...out, ok: false, reason: 'Hãy đặt đá vào' };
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
// Cường hoá một lần. Trả về { ok, success, from, to, kept (bùa giữ cấp), chance, used: { cấp đá: số viên } }
export function enhance(s, u, k, charm, rng, high = false) {
  const c = enhanceCheck(s, u, k, charm, high);
  if (!c.ok) return c;
  const used = {};
  for (const g of c.plan) { s.stones[g]--; used[g] = (used[g] || 0) + 1; } // đúng cấp trước, thấp nhất trước; chỉ đủ số cần
  s.coins -= c.coins;
  if (charm) s.charms[charm]--;
  const success = rng() * 100 < c.chance;
  const to = success ? c.n : charm ? c.plus : c.fall;
  findGear(s, u).it.plus = to;
  s.updated = Date.now();
  return { ok: true, success, from: c.plus, to, kept: !success && !!charm, chance: c.chance, used };
}
// Chuyển cấp: món from về +0, món to nhận cấp của from. Cần cùng loại và bùa chuyển cấp đủ bậc.
// Tự dùng bùa đúng bậc; pick: bùa bậc cao hơn do người chơi tự chọn.
export function transferCheck(s, fromU, toU, pick = null) {
  const a = findGear(s, fromU);
  const b = findGear(s, toU);
  if (!a || !b || fromU === toU) return { ok: false, reason: 'Chọn hai món khác nhau' };
  if (ITEMS[a.it.id].slot !== ITEMS[b.it.id].slot) return { ok: false, reason: 'Chỉ chuyển giữa hai món cùng loại' };
  const plus = a.it.plus;
  if (plus <= b.it.plus) return { ok: false, reason: 'Món nhận phải có cấp thấp hơn' };
  const tier = transferTier(plus);
  const ok = (id) => id && CHARMS[id] && CHARMS[id].kind === 'transfer' && CHARMS[id].tier >= tier && (s.charms[id] || 0) > 0;
  const charm = ok(pick) ? pick : bestCharm(s, 'transfer', tier);
  if (!charm) return { ok: false, reason: `Cần ${CHARMS[charmOf('transfer', tier)].name}`, tier };
  return { ok: true, plus, charm, tier };
}
export function transferEnh(s, fromU, toU, pick = null) {
  const c = transferCheck(s, fromU, toU, pick);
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
    if (g.lock === true) out.lock = true;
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
  // Món đã bán (để mua lại): giữ số hiệu nếu không trùng, trùng thì cấp số mới
  out.sold = [];
  for (const e of Array.isArray(s.sold) ? s.sold.slice(0, SOLD_KEEP) : []) {
    const g = e && fix(e.g);
    if (!g || !(Number.isFinite(+e.p) && +e.p >= 0)) continue;
    if (!g.u) g.u = next++;
    out.sold.push({ g, p: Math.floor(+e.p) });
  }
  out.nextU = Math.max(next, s.nextU | 0);
}

// Kiểm tra & vá save cũ / hỏng
export function sanitize(s) {
  if (s && typeof s === 'object' && s.classId === 'moc') s = { ...s, classId: 'loi', look: 0 }; // hệ Mộc đã bỏ: nhân vật cũ chuyển sang hệ Lôi
  if (!s || typeof s !== 'object' || !CLASSES[s.classId]) return null;
  const fresh = newGame(s.name, s.classId, s.look);
  const out = { ...fresh, ...s };
  out.level = Math.min(HERO_MAX_LEVEL, Math.max(1, out.level | 0));
  // kinh nghiệm hỏng (chuỗi, NaN, âm) làm kẹt lên cấp mãi: ép về số nguyên không âm
  out.xp = out.level >= HERO_MAX_LEVEL ? 0 : Math.max(0, Math.floor(+s.xp) || 0);
  out.coins = Math.max(0, Math.floor(+out.coins || 0));
  if (s.inventory && !Array.isArray(s.gear)) migrateOldGear(out, s);
  else cleanGear(out, s);
  delete out.inventory;
  // Điểm tiềm năng: save cũ chưa có thì để trống cho người chơi tự cộng, tặng 1 Tẩy Tủy Đan
  out.attr = NO_ATTR();
  for (const k of Object.keys(ATTRS)) out.attr[k] = Math.max(0, Math.floor(+s.attr?.[k] || 0));
  if (pointsLeft(out) < 0) out.attr = NO_ATTR();
  out.items = { tay_tuy: s.attr ? Math.max(0, Math.floor(+s.items?.tay_tuy || 0)) : 1 };
  // Thuốc, rượu: số nguyên 0..MAX_CONSUMABLE
  out.consumables = {};
  for (const k of Object.keys(fresh.consumables)) {
    const v = s.consumables?.[k];
    out.consumables[k] = v == null ? fresh.consumables[k] : Math.max(0, Math.min(MAX_CONSUMABLE, Math.floor(+v) || 0));
  }
  out.progress = { ...s.progress };
  out.maps = {};
  for (const [id, m] of Object.entries(s.maps || {})) {
    out.maps[id] = { gate: !!m?.gate, chests: Array.isArray(m?.chests) ? m.chests.filter((n) => Number.isInteger(n)) : [] };
  }
  // Save bản cũ (3 trận mỗi vùng): đã thắng trận 2 thì coi như cổng trại đã mở
  for (const t of ZONES) {
    const p = out.progress[t.id] || 0;
    if (p >= 2 && !out.maps[t.id]) out.maps[t.id] = { gate: true, chests: [] };
    if (p === 2) out.progress[t.id] = 1;
  }
  out.at = Number.isInteger(s.at) && s.at >= 0 && s.at < ZONES.length ? s.at : 0;
  if (!isTerritoryUnlocked(out, out.at)) out.at = 0;
  const cnt = (v) => Math.max(0, Math.floor(+v) || 0);
  out.arena = { wins: cnt(s.arena?.wins), losses: cnt(s.arena?.losses), seed: cnt(s.arena?.seed) || 1, free: s.arena?.free !== false };
  out.stats = { ...fresh.stats, ...s.stats };
  for (const k of Object.keys(fresh.stats)) out.stats[k] = Number.isFinite(+out.stats[k]) ? Math.floor(+out.stats[k]) : fresh.stats[k];
  out.settings = { ...fresh.settings, ...s.settings };
  if (!s.settings || s.settings.hint === undefined) out.settings.hint = out.stats.battles > 5; // save cũ đã chơi quen thì khỏi nhắc cách đi
  out.talents = cleanTalents(s.talents);
  out.pet = cleanPet(s.pet);
  out.tinh = cnt(s.tinh);
  out.quick = s.quick && Number.isFinite(+s.quick.n) ? { n: Math.min(QUICK_MAX, cnt(s.quick.n)), at: cnt(s.quick.at) } : { ...fresh.quick };
  const rank = (v) => Math.max(1, Math.min(LADDER_SIZE + 1, Math.floor(+v) || LADDER_SIZE + 1));
  out.ladder = { rank: rank(s.ladder?.rank), best: rank(s.ladder?.best) };
  out.ladder.best = Math.min(out.ladder.best, out.ladder.rank);
  out.tower = { best: Math.max(0, Math.floor(+s.tower?.best || 0)) };
  // Bản lưu từ trước khi có trứng linh thú: bù trứng cho chủ tướng, tháp chủ, thứ hạng đã đạt
  if (!(s.pet && s.pet.egg)) {
    const g = oldBossGift(conqueredCount(out), hardCount(out), out.tower.best, out.ladder.best);
    if (g.linh || g.than) { givePetLoot(out, { egg: g }); out.pet.gift = g; }
  }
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
  out.codes = Array.isArray(s.codes) ? [...new Set(s.codes.filter((c) => typeof c === 'string' && c.length < 40))].slice(0, 200) : [];
  // Yêu thú phổ: { tên: { n, c, claimed, grade } }; số mốc đã nhận không vượt số mốc đã đạt
  out.bestiary = {};
  for (const [name, b] of Object.entries(s.bestiary && typeof s.bestiary === 'object' ? s.bestiary : {})) {
    if (!name || name.length > 40 || !b || typeof b !== 'object') continue;
    const n = cnt(b.n);
    if (!n) continue;
    out.bestiary[name] = {
      n, c: Math.min(n, cnt(b.c)),
      claimed: Math.min(cnt(b.claimed), BEAST_MILESTONES.filter((m) => n >= m[0]).length),
      grade: Math.max(1, Math.min(MAX_STONE, Math.floor(+b.grade) || 1)),
    };
  }
  out.v = SAVE_VERSION;
  return out;
}
