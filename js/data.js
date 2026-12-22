// Dữ liệu game "Giang Hồ Kiếm Ảnh" — game kiếm hiệp gốc, thế giới và nhân vật hư cấu.
// Mọi tên gọi, chỉ số, cốt truyện trong file này là thiết kế riêng của dự án.

export const GAME_TITLE = 'Giang Hồ Kiếm Ảnh';
export const HOME_NAME = 'Vọng Hải Trấn';
export const SAVE_VERSION = 4;

export const ROWS = 8;
export const COLS = 8;
// Linh khí: thanh 3 vạch, mỗi vạch ENERGY_SEG điểm. Tuyệt chiêu tốn 1, 2 hoặc 3 vạch.
export const ENERGY_SEG = 12;
export const ENERGY_BARS = 3;
export const MAX_ENERGY = ENERGY_SEG * ENERGY_BARS;
// Ăn ô linh phù (0.16, trận dài hơn nên linh khí dồi dào hơn để chiêu 2, 3 vạch dùng được vài lần mỗi trận):
// 3 ô = 2/3 vạch, 4 ô = 1 vạch, 5 ô = 1⅓, 6 ô = 1⅔, 7 ô = 2 vạch, mỗi ô thêm từ ô thứ 8 được 1/3 vạch.
// Liên hoàn cũng chỉ tính như một lần ăn. Hệ Thủy được thêm đúng 50% (giữ phần lẻ).
export const ENERGY_BY_SIZE = [0, 0, 0, 8, 12, 16, 20, 24];
export function energyGain(n) { return n <= 7 ? ENERGY_BY_SIZE[n] : 24 + 4 * (n - 7); }
// Số vạch linh khí viết gọn, làm tròn tới phân số gần nhất: 3 -> "¼", 18 -> "1½", 5 -> "⅓"
const FRACS = [[0, ''], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '']];
export function energyText(points) {
  const v = points / ENERGY_SEG;
  let whole = Math.floor(v);
  const [f, txt] = FRACS.reduce((b, x) => (Math.abs(v - whole - x[0]) < Math.abs(v - whole - b[0]) ? x : b));
  if (f === 1) whole++;
  return `${whole || !txt ? whole : ''}${txt}`;
}
export const skillBars = (sk) => Math.round(sk.cost / ENERGY_SEG);
export const MAX_MORALE = 12; // hào khí, tích bằng ô hồ lô rượu

// ---- Ô xếp trên bàn cờ ----
export const TILES = {
  dao:   { name: 'Kiếm',      desc: 'Chém đối phương' },
  khien: { name: 'Kim chung', desc: 'Tăng giáp chắn sát thương' },
  sam:   { name: 'Nhân sâm',  desc: 'Hồi sinh lực' },
  tien:  { name: 'Cổ tiền',   desc: 'Nhặt tiền đồng' },
  ngoc:  { name: 'Linh ngọc', desc: 'Tăng kinh nghiệm' },
  phu:   { name: 'Linh phù',  desc: 'Tích linh khí để dùng chiêu' },
  trong: { name: 'Hồ lô rượu', desc: 'Tích hào khí, đầy thì đòn kế tiếp (bộ kiếm hoặc tuyệt chiêu) mạnh gấp đôi' },
};
export const TILE_TYPES = Object.keys(TILES);

// ---- Ba hệ khắc chế vòng tròn: Thủy khắc Hỏa, Hỏa khắc Lôi, Lôi khắc Thủy ----
export const ELEMENTS = {
  hoa:  { name: 'Hỏa', color: '#e2552d', beats: 'loi' },
  thuy: { name: 'Thủy', color: '#2f8fd8', beats: 'hoa' },
  loi:  { name: 'Lôi', color: '#8a5cf0', beats: 'thuy' },
};
export const ELEMENT_RULE = 'Thủy khắc Hỏa, Hỏa khắc Lôi, Lôi khắc Thủy. Bên khắc được thêm 10% tấn công, bên bị khắc giảm 10% tấn công.';
// Khắc hệ chỉ nhân vào sức đánh (đòn kiếm, tuyệt chiêu, thiêu đốt) của bên ra đòn: khắc +10%, bị khắc -10%
export const ELEMENT_ADV = 1.1;
export const ELEMENT_DIS = 0.9;

export function elementMult(att, def) {
  if (!att || !def) return 1;
  if (ELEMENTS[att].beats === def) return ELEMENT_ADV;
  if (ELEMENTS[def].beats === att) return ELEMENT_DIS;
  return 1;
}

// ---- Lớp nhân vật theo hệ ----
// main: thuộc tính chính của hệ. attr0: thuộc tính lúc mới tạo. base/grow: chỉ số theo cấp (chưa tính thuộc tính).
// per: mỗi điểm thuộc tính cộng gì. Thuộc tính không có trong per thì không cộng gì cho hệ đó
// (Cường Lực chỉ có tác dụng với Hỏa, Nội Lực chỉ với Thủy; Thân Pháp với Lôi tăng cả công thủ, hai hệ kia chỉ tăng chút ít chính xác, né, chí mạng).
export const CLASSES = {
  hoa: {
    name: 'Hỏa Đao Khách', element: 'hoa', main: 'cl',
    desc: 'Chơi Cường Lực. Công mạnh, máu khá. Ô kiếm chém thêm 10%, ăn hào khí được thêm 50%.',
    attr0: { cl: 10, nl: 5, tp: 5, tl: 10 },
    base: { hp: 70, atk: 9.5, def: 2.5 }, grow: { hp: 6, atk: 1, def: 0.4 },
    per: { cl: { atk: 0.45, def: 0.15 }, tp: { acc: 0.3, eva: 0.3, crit: 0.0002 }, tl: { hp: 3 } },
    passive: { daoBonus: 0.10, moraleBonus: 0.5 },
    skills: ['liet_hoa', 'thieu_thanh', 'hoa_long'],
  },
  thuy: {
    name: 'Thủy Y Sư', element: 'thuy', main: 'nl',
    desc: 'Chơi Nội Lực. Nội công mạnh, có chiêu hồi máu, dựng giáp. Ăn linh khí được thêm 50%, nhân sâm hồi thêm 10%.',
    attr0: { cl: 5, nl: 10, tp: 5, tl: 12 },
    base: { hp: 77, atk: 7.4, def: 3.8 }, grow: { hp: 7, atk: 0.8, def: 0.55 },
    per: { nl: { atk: 0.36, def: 0.22 }, tp: { acc: 0.3, eva: 0.3, crit: 0.0002 }, tl: { hp: 4 } },
    passive: { healBonus: 0.1, energyBonus: 0.5 },
    // nhân chung lên chỉ số cuối (state.js totalStats): Thủy nhiều linh khí, nhiều chiêu hồi, giáp nên công cao mà máu, thủ mỏng hơn,
    // không thì trận dài (quái mạnh) Thủy gần như không thua còn hai hệ kia thua nửa số trận
    mult: { hp: 0.82, def: 0.7, atk: 1.42 },
    skills: ['hoi_xuan', 'thuy_thuan', 'bang_phong'],
  },
  loi: {
    name: 'Lôi Kiếm Khách', element: 'loi', main: 'tp',
    desc: 'Chơi Thân Pháp. Né giỏi, chí mạng gấp đôi người thường.',
    attr0: { cl: 5, nl: 5, tp: 12, tl: 10 },
    base: { hp: 80, atk: 9.4, def: 3.56 }, grow: { hp: 6.5, atk: 1, def: 0.42 },
    per: { tp: { atk: 0.3, def: 0.12, acc: 1.2, eva: 1.2, crit: 0.001 }, tl: { hp: 2.8 } },
    passive: { crit: 0.10 },
    skills: ['loi_kich', 'loi_an', 'van_loi'],
  },
};
export const BASE_CRIT = 0.1; // tỷ lệ chí mạng của người chơi
export const CRIT_CAP = 0.6;  // chí mạng tối đa
// Thuộc tính và điểm tiềm năng
export const ATTRS = { cl: 'Cường Lực', nl: 'Nội Lực', tp: 'Thân Pháp', tl: 'Thể Lực' };
export const POINTS_PER_LEVEL = 5;
// Né tránh: chỉ đòn kiếm (ô kiếm) bị né được, tuyệt chiêu luôn trúng. Ngang nhau thì né 6%, tối đa 30%.
export const DODGE_CAP = 0.3;
export function dodgeChance(acc, eva) {
  if (!(eva > 0)) return 0;
  const a = Math.max(1, acc || 0);
  return (DODGE_CAP * eva * eva) / (eva * eva + 4 * a * a);
}
export const SKILL_UNLOCK_LEVELS = [1, 4, 8];

// ---- Tuyệt chiêu ----
// dmg: hệ số theo công; pierce: xuyên giáp & phòng thủ; dot: sát thương mỗi lượt
// Mọi chiêu 2 vạch có thêm "Phá cương" (pha): đánh vỡ Hộ thể cương khí của quái mạnh, địch lộ sơ hở chịu thêm 50% sát thương;
// cũng cắt ngang được quái đang vận công. Mọi chiêu 3 vạch có thêm "Đoạn mạch" (doan): cắt ngang vận công, xuyên qua cương khí.
// Cắt ngang thì địch mất lượt kế. Chiêu 2, 3 vạch không bị né. push: trận chủ tướng đẩy lùi thanh hành động của địch. (Luật ở battle.js)
export const SKILLS = {
  // cost: điểm linh khí, 12 = 1 vạch
  liet_hoa:    { name: 'Liệt Hỏa Trảm', cost: 12,  desc: 'Chém 300% công. Đánh chủ tướng thì đẩy lùi thanh hành động của địch 20%.', dmg: 3, push: 0.2 },
  thieu_thanh: { name: 'Thiêu Thành',   cost: 24,  desc: 'Phá cương và cắt ngang vận công: đánh vỡ cương khí của quái mạnh, địch chịu thêm 50% sát thương. Chém 130% công, thiêu đốt 90% công/lượt trong 3 lượt.', dmg: 1.3, dot: { kind: 'burn', mult: 0.9, turns: 3 } },
  hoa_long:    { name: 'Hỏa Long Phá',  cost: 36, desc: 'Đoạn mạch: cắt ngang quái đang vận công (mất lượt), xuyên cả cương khí. Đòn 500% công, xuyên giáp.', dmg: 5, pierce: true },
  hoi_xuan:    { name: 'Hồi Xuân',      cost: 12,  desc: 'Hồi 10% sinh lực.', heal: 0.1 },
  thuy_thuan:  { name: 'Thủy Thuẫn',    cost: 12,  desc: 'Nhận giáp 12% sinh lực (đỡ được cả tuyệt kỹ), giải mọi hiệu ứng xấu.', armor: 0.12, cleanse: true },
  bang_phong:  { name: 'Băng Phong',    cost: 24,  desc: 'Phá cương và cắt ngang vận công. Chém 180% công, đóng băng địch 1 lượt (quái mạnh vừa bị khống chế thì kháng lần kế).', dmg: 1.8, freeze: true },
  // stun: cùng luật với đóng băng (mất lượt), chỉ khác hình và chữ
  loi_kich:    { name: 'Lôi Kích',      cost: 12,  desc: 'Lao chém 280% công, sét nổ theo nhát kiếm.', dmg: 2.8 },
  loi_an:      { name: 'Thiên Lôi Ấn',  cost: 24,  desc: 'Phá cương và cắt ngang vận công. Sét giáng 220% công, địch tê liệt 1 lượt (quái mạnh vừa bị khống chế thì kháng lần kế).', dmg: 2.2, freeze: true, stun: true },
  van_loi:     { name: 'Vạn Lôi Phá',   cost: 36, desc: 'Đoạn mạch: cắt ngang quái đang vận công (mất lượt), xuyên cả cương khí. Mưa sét 480% công, xuyên giáp.', dmg: 4.8, pierce: true },
  // chỉ địch hệ Thủy dùng (quân thường, phó tướng, hiệp khách): ba chiêu của Thủy Y Sư thì hai chiêu đầu chỉ hồi máu, dựng giáp,
  // địch lấy nguyên hai chiêu đó thì không có đòn nào, hệ khắc Hỏa lại hoá ra dễ nhất
  thuy_tien:   { name: 'Thủy Tiễn',     cost: 12,  desc: 'Bắn mũi tên nước 260% công.', dmg: 2.6, foe: true },
};
// Gắn Phá cương / Đoạn mạch theo số vạch, để chiêu thêm sau này tự có luật
for (const sk of Object.values(SKILLS)) {
  const bars = skillBars(sk);
  sk.pha = bars === 2 && !!(sk.dmg || sk.dot || sk.freeze);
  sk.doan = bars >= 3;
  sk.cut = sk.pha || sk.doan || !!sk.freeze; // cắt ngang được quái đang vận công
}

// ---- Cấp độ ----
// MAX_LEVEL: cấp trần của nội dung (bậc đồ, quái, tháp, hiệp khách, nhân vật máy). Không đổi.
// HERO_MAX_LEVEL: cấp trần của nhân vật người chơi. Qua cấp 100 vẫn lên cấp, chỉ số vẫn tăng đều mỗi cấp như cũ,
// nhưng kinh nghiệm cần tăng vọt (xem xpToNext); trần 300 để số không phình quá lớn (cấp 299 cần khoảng 100 tỉ).
export const MAX_LEVEL = 100;
export const HERO_MAX_LEVEL = 300;
// Kinh nghiệm lên cấp ≈ (3 + 0,06·cấp) trận quân thường cùng cấp (một trận được khoảng 30 + 4,8·cấp kể cả ô kinh nghiệm):
// cấp 10 khoảng 4 trận, cấp 50 khoảng 6 trận, cấp 99 khoảng 9 trận.
// Từ cấp 100 trở đi: lên 101 cần gấp 5 lần mức 99→100 (khoảng 45 trận), mỗi cấp sau cần thêm 8% (nhân dồn):
// cấp 110 cần gấp 11 lần, cấp 130 gấp 50 lần, cấp 150 gấp 234 lần mức 99→100.
export const XP_OVER_MULT = 5;
export const XP_OVER_GROW = 1.08;
export function xpToNext(level) {
  if (level < MAX_LEVEL) return Math.round((3 + 0.06 * level) * (30 + 4.8 * level));
  return Math.round(xpToNext(MAX_LEVEL - 1) * XP_OVER_MULT * XP_OVER_GROW ** (level - MAX_LEVEL));
}

export function statsForLevel(classId, level) {
  const c = CLASSES[classId];
  const l = level - 1;
  return {
    hp: c.base.hp + c.grow.hp * l,
    atk: c.base.atk + c.grow.atk * l,
    def: c.base.def + c.grow.def * l,
    acc: 8 + 2 * level, // chính xác & né tránh gốc, ngang với quái cùng cấp
    eva: 8 + 2 * level,
  };
}

// ---- Danh hiệu giang hồ (theo số vùng đã dẹp yên) ----
export const TITLES = [
  { need: 0,  name: 'Vô danh tiểu tốt', bonus: {} },
  { need: 1,  name: 'Giang hồ tân thủ', bonus: { hp: 5 } },
  { need: 3,  name: 'Thiếu hiệp',       bonus: { hp: 15 } },
  { need: 5,  name: 'Hiệp khách',       bonus: { hp: 25, atk: 1 } },
  { need: 7,  name: 'Đại hiệp',         bonus: { hp: 40, atk: 2, def: 1 } },
  { need: 9,  name: 'Võ lâm cao thủ',   bonus: { hp: 55, atk: 3, def: 2 } },
  { need: 12, name: 'Võ lâm minh chủ',  bonus: { hp: 80, atk: 5, def: 3 } },
];

export function titleFor(conquered) {
  let t = TITLES[0];
  for (const x of TITLES) if (conquered >= x.need) t = x;
  return t;
}

// ---- Vật phẩm ----
// Trang bị: 6 món, 13 bậc (1, 10, 20 ... 100 theo cấp vùng; 110, 120 chỉ chế được bằng Ma Tinh ở Ác mộng). Mặc được khi nhân vật đủ cấp.
// Chỉ số: atk tấn công, def phòng thủ, hp sinh lực, crit chí mạng, cl/nl/tp/tl thuộc tính;
// main = thuộc tính chính của hệ người mặc (Hỏa Cường Lực, Thủy Nội Lực, Lôi Thân Pháp).
export const SLOTS = ['weapon', 'ring', 'necklace', 'hat', 'armor', 'shoes'];
export const SLOT_NAMES = { weapon: 'Vũ khí', ring: 'Nhẫn', necklace: 'Dây chuyền', hat: 'Nón', armor: 'Áo', shoes: 'Giày' };
export const GEAR_LEVELS = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
export const GEAR_SERIES = ['Sơ Nhập', 'Thanh Đồng', 'Bạch Ngân', 'Hắc Thiết', 'Tử Kim', 'Lưu Ly', 'Xích Viêm', 'Bích Hải', 'Thiên Tinh', 'Long Lân', 'Càn Khôn', 'U Minh', 'Cửu Thiên'];
const WEAPON_NOUN = { hoa: 'Đao', loi: 'Kiếm', thuy: 'Trượng' };
const r0 = Math.round;
// Chỉ số trang bị ngẫu nhiên: mỗi món có 1 dòng chính cố định theo ô, giá trị ngẫu nhiên trong khoảng của phẩm.
// Khoảng các phẩm nối tiếp nhau, không chồng: vũ khí cấp 10 Thường 7–12, Hiếm 13–18, Sử thi 19–24, Thần 25–30.
// Số dòng theo cấp đồ: cấp 1–20 một dòng (chỉ dòng chính), 30–50 hai, 60–80 ba, 90–100 bốn.
// Dòng phụ là chỉ số ngẫu nhiên, được trùng nhau và trùng dòng chính (vũ khí có thể ra 4 dòng tấn công), nhưng dùng khoảng của dòng phụ.
// Chỉ số một món lưu dạng danh sách dòng [[khoá, giá trị], ...], dòng đầu là dòng chính.
// main = thuộc tính chính của hệ người mặc. Chí mạng tính theo phần nghìn rồi đổi ra tỉ lệ.
export const GEAR_MAIN = { weapon: 'atk', ring: 'crit', necklace: 'main', hat: 'hp', armor: 'def', shoes: 'tl' };
const MAIN_BASE = {
  weapon:   (L) => 3 + 0.75 * L,  // tấn công
  ring:     (L) => 12 + 0.5 * L,  // chí mạng (phần nghìn)
  necklace: (L) => 3 + 0.6 * L,   // thuộc tính chính
  hat:      (L) => 12 + 5 * L,    // sinh lực
  armor:    (L) => 2 + 0.5 * L,   // phòng thủ
  shoes:    (L) => 4 + 1.2 * L,   // thể lực
};
// dòng phụ (yếu hơn dòng chính)
const LINE_BASE = {
  atk: (L) => 1 + 0.3 * L, def: (L) => 1 + 0.25 * L, hp: (L) => 10 + 3 * L, crit: (L) => 5 + 0.3 * L,
  cl: (L) => 1 + 0.2 * L, nl: (L) => 1 + 0.2 * L, tp: (L) => 1 + 0.2 * L, tl: (L) => 1 + 0.2 * L,
};
export const SUB_KEYS = Object.keys(LINE_BASE);
export const lineCount = (t) => (t <= 2 ? 1 : t <= 5 ? 2 : t <= 8 ? 3 : t <= 10 ? 4 : 5);
// khoảng [thấp, cao] của phẩm q: bề rộng W = 60% giá trị chuẩn; Thường W+1..2W, Hiếm 2W+1..3W, Sử thi 3W+1..4W, Thần 4W+1..5W
function band(base, q) {
  const W = Math.max(1, Math.round(base * 0.6));
  return [(q + 1) * W + 1, (q + 2) * W];
}
const toVal = (k, n) => (k === 'crit' ? n / 1000 : n);
const baseOf = (it, key, sub) => (sub ? LINE_BASE[key] : MAIN_BASE[it.slot])(it.level);
// khoảng của một dòng trên món id phẩm q; sub: dòng phụ (mặc định dòng chính khi key là khoá dòng chính)
export function lineRange(id, key, q = 0, sub = key !== GEAR_MAIN[ITEMS[id].slot]) {
  return band(baseOf(ITEMS[id], key, sub), q).map((n) => toVal(key, n));
}
// Quay chỉ số một món: dòng chính + (số dòng - 1) dòng phụ, mỗi dòng phụ chọn ngẫu nhiên trong 8 loại (được trùng)
export function rollGear(id, q = 0, rng = Math.random) {
  const it = ITEMS[id];
  const roll = (key, sub) => { const [lo, hi] = band(baseOf(it, key, sub), q); return toVal(key, lo + Math.floor(rng() * (hi - lo + 1))); };
  const lines = [[GEAR_MAIN[it.slot], roll(GEAR_MAIN[it.slot], false)]];
  for (let i = 1; i < lineCount(it.t); i++) { const k = SUB_KEYS[Math.floor(rng() * SUB_KEYS.length)]; lines.push([k, roll(k, true)]); }
  return lines;
}
// Quay lại một dòng phụ (tẩy luyện): loại nào cũng có thể ra
export function rollSub(id, q = 0, rng = Math.random) {
  const k = SUB_KEYS[Math.floor(rng() * SUB_KEYS.length)];
  const [lo, hi] = band(baseOf(ITEMS[id], k, true), q);
  return [k, toVal(k, lo + Math.floor(rng() * (hi - lo + 1)))];
}
// Món mẫu (để tính Lực chiến đề nghị): mọi dòng lấy giữa khoảng của phẩm q, dòng phụ lần lượt tấn công, sinh lực, phòng thủ
const REF_SUBS = ['atk', 'hp', 'def'];
export function refGear(id, q = 1) {
  const it = ITEMS[id];
  const mid = (key, sub) => { const [lo, hi] = band(baseOf(it, key, sub), q); return toVal(key, Math.round((lo + hi) / 2)); };
  const lines = [[GEAR_MAIN[it.slot], mid(GEAR_MAIN[it.slot], false)]];
  for (let i = 1; i < lineCount(it.t); i++) lines.push([REF_SUBS[(i - 1) % 3], mid(REF_SUBS[(i - 1) % 3], true)]);
  return lines;
}
// Dòng chính lấy giữa khoảng (dùng cho đồ cũ khi chuyển save)
export function midGear(id, q = 0) {
  const it = ITEMS[id];
  const [lo, hi] = band(MAIN_BASE[it.slot](it.level), q);
  return [[GEAR_MAIN[it.slot], toVal(GEAR_MAIN[it.slot], Math.round((lo + hi) / 2))]];
}
const GEAR_PRICE = [50, 300, 700, 1200, 1800, 2500, 3300, 4200, 5200, 6300, 7500, 11000, 16000];
const SLOT_PRICE = { weapon: 1.2, armor: 1, ring: 0.8, necklace: 0.8, hat: 0.7, shoes: 0.7 };

export const ITEMS = {
  thuoc:   { name: 'Kim sang dược', slot: 'use', price: 30, use: { heal: 0.35 }, desc: 'Hồi 35% sinh lực trong trận' },
  ruou:    { name: 'Rượu Túy Tiên', slot: 'use', price: 40, use: { energy: 12 }, desc: '+1 vạch linh khí trong trận' },
  tay_tuy: { name: 'Tẩy Tủy Đan',   slot: 'misc', price: 2000, desc: 'Trả lại toàn bộ điểm tiềm năng đã cộng để cộng lại từ đầu' },
};
for (const slot of SLOTS) {
  GEAR_LEVELS.forEach((L, t) => {
    ITEMS[`${slot}_${t}`] = { slot, t, level: L, price: r0((GEAR_PRICE[t] * SLOT_PRICE[slot]) / 10) * 10, main: GEAR_MAIN[slot], lines: lineCount(t) };
  });
}
export const isGear = (id) => !!ITEMS[id] && SLOTS.includes(ITEMS[id].slot);
export function itemName(id, classId) {
  const it = ITEMS[id];
  if (!it) return '';
  if (isGear(id)) return `${it.slot === 'weapon' ? WEAPON_NOUN[classId] || 'Đao' : SLOT_NAMES[it.slot]} ${GEAR_SERIES[it.t]}`;
  return it.name;
}
// Màu khung vật phẩm không phải trang bị (thuốc, Tẩy Tủy Đan)
export function qualityOf(id) {
  const t = ITEMS[id]?.t;
  if (t == null) return 1;
  return t < 1 ? 1 : t < 3 ? 2 : t < 5 ? 3 : t < 8 ? 4 : 5;
}

// ---- Phẩm trang bị: Thường (trắng), Hiếm (xanh), Sử thi (tím), Thần (đỏ). Phẩm quyết định khoảng chỉ số (xem band). ----
export const RARITY = [
  { name: 'Thường', sell: 1 },
  { name: 'Hiếm', sell: 1.6 },
  { name: 'Sử thi', sell: 2.6 },
  { name: 'Thần', sell: 4 },
];
export const CRAFT_ODDS = [45, 33, 17, 5];   // % ra từng phẩm khi chế tạo
export const DROP_ODDS = [62, 30, 7, 1];     // % phẩm của đồ quái rơi (đồ rơi không bao giờ thuộc bộ)
export const CHAMP_DROP_ODDS = [30, 45, 20, 5]; // đồ quái tinh anh rơi: phẩm cao hơn hẳn
export const SET_ODDS = [0, 0, 0.45, 0.65];  // đồ chế tạo phẩm Sử thi, Thần có tỉ lệ thuộc một bộ
export function rollRarity(odds, rng) {
  let x = rng() * 100;
  for (let q = 0; q < odds.length; q++) if ((x -= odds[q]) < 0) return q;
  return 0;
}

// ---- Bộ trang bị: chỉ ra khi chế tạo, chỉ ở phẩm Sử thi và Thần. Mặc đủ 4 món cùng bộ mở dòng ẩn thứ nhất,
// đủ 6 món mở thêm dòng thứ hai mạnh hơn. Món khác cấp vẫn tính chung bộ.
// atkP, defP, hpP: % tấn công, phòng thủ, sinh lực; mainP: % thuộc tính chính của hệ; crit: chí mạng cộng thẳng.
export const SETS = {
  ac_ma:     { name: 'Ác Ma',     four: { atkP: 0.08 },  six: { atkP: 0.15 } },
  huyen_vu:  { name: 'Huyền Vũ',  four: { defP: 0.12 },  six: { hpP: 0.18 } },
  phong_anh: { name: 'Phong Ảnh', four: { crit: 0.04 },  six: { crit: 0.07 } },
  thai_cuc:  { name: 'Thái Cực',  four: { mainP: 0.08 }, six: { mainP: 0.15 } },
};
export const SET_KEYS = Object.keys(SETS);
export const SET_STAT_NAMES = { atkP: 'tấn công', defP: 'phòng thủ', hpP: 'sinh lực', mainP: 'thuộc tính chính', crit: 'chí mạng' };
export function setLineText(line) {
  return Object.entries(line).map(([k, v]) => `+${+(v * 100).toFixed(1)}% ${SET_STAT_NAMES[k]}`).join(', ');
}
// Tên một món trang bị cụ thể: món thuộc bộ mang tên bộ (Đao Ác Ma), món thường mang tên bậc (Đao Thanh Đồng)
export function gearName(g, classId) {
  const it = ITEMS[g.id];
  if (!it) return '';
  const noun = it.slot === 'weapon' ? WEAPON_NOUN[classId] || 'Đao' : SLOT_NAMES[it.slot];
  return `${noun} ${g.set && SETS[g.set] ? SETS[g.set].name : GEAR_SERIES[it.t]}`;
}

// ---- Nguyên liệu chế tạo: 4 loại, mỗi loại cấp 1..10. Đồ cấp 10·g chế bằng nguyên liệu cấp g. Đồ cấp 1 chỉ bán ở chợ. ----
export const MATS = { ht: 'Huyền Thiết', tb: 'Thú Bì', tt: 'Thiên Tằm Ti', hn: 'Hàn Ngọc' };
export const MAT_KEYS = Object.keys(MATS);
export const MAT_GRADES = 10;
// mỗi ô đồ một công thức riêng từ hai loại nguyên liệu
export const RECIPES = { weapon: ['ht', 'tb'], ring: ['ht', 'hn'], hat: ['ht', 'tt'], armor: ['tb', 'tt'], shoes: ['tb', 'hn'], necklace: ['tt', 'hn'] };
// Ma Tinh: chỉ rơi ở Ác mộng, để chế hai bậc đồ cao nhất và tẩy luyện chúng
export const MA_TINH = 'Ma Tinh';
export const TOP_TIER = MAT_GRADES; // bậc đồ cao nhất chế bằng nguyên liệu thường (cấp 100)
// chế đồ bậc t (1..10): n viên mỗi loại nguyên liệu cấp t, cộng bạc công thợ. Bậc 11, 12: nguyên liệu cấp 10 và thêm Ma Tinh (tinh)
export function craftCost(slot, t) {
  const over = Math.max(0, t - TOP_TIER);
  return {
    mats: RECIPES[slot], grade: Math.min(t, MAT_GRADES), n: over ? 6 + 2 * over : t <= 4 ? 3 : t <= 7 ? 4 : 5, tinh: over ? 1 + 2 * over : 0,
    coins: r0((ITEMS[`${slot}_${t}`].price * 0.35) / 10) * 10,
  };
}
// phân rã đồ chế tạo: trả lại khoảng nửa nguyên liệu, phẩm Sử thi trở lên trả thêm
export function dismantleGain(g) {
  const it = ITEMS[g.id];
  if (!it || it.t < 1) return null;
  const c = craftCost(it.slot, it.t);
  const n = Math.max(1, Math.floor(c.n / 2)) + ((g.q || 0) >= 2 ? 1 : 0);
  return { mats: c.mats, grade: c.grade, n, tinh: Math.floor(c.tinh / 2) };
}
// Nguyên liệu cấp g rơi từ quân cấp 10g-9 đến 10g (cấp 1: quân cấp 1–10 … cấp 10: quân cấp 91–100), luyện ở vùng trước để chuẩn bị đồ cho vùng sau
export const matGrade = (level) => Math.max(1, Math.min(MAT_GRADES, Math.ceil(level / 10)));
// Đồ rơi: bậc theo cấp địch (cấp 1–9 đồ cấp 1, 10–19 đồ cấp 10 …), tối đa đồ cấp 100
export const dropTier = (level) => Math.max(0, Math.min(TOP_TIER, Math.floor(level / 10)));
// ---- Tẩy luyện: quay lại các dòng phụ của một món. Khoá n dòng thì đắt hơn; phẩm cao, bậc cao thì đắt hơn. ----
export function rerollCost(g, locks = 0) {
  const it = ITEMS[g.id];
  const k = 1 + locks;
  return {
    coins: r0((it.price * (0.12 + 0.06 * (g.q || 0)) * k) / 10) * 10,
    grade: Math.min(MAX_STONE, Math.max(1, it.t)), stones: 2 * k,
    tinh: it.t > TOP_TIER ? k : 0,
  };
}
export const MAX_CONSUMABLE = 5;
// ---- Cường hoá ----
// Lên +n dùng đá cấp n (từ +10 trở lên dùng đá 10). Đặt đủ số đá thì đạt tỉ lệ tối đa, đặt thêm không tăng nữa.
// Mỗi lần quay độc lập. Xịt: +1..+3 giữ cấp; từ +4 lùi về mốc gần nhất (4, 8, 12, 14, 16, 18), trừ khi có bùa bảo hộ.
export const MAX_ENH = 20;
export const MAX_STONE = 10;
export const ENH_SLOTS = 10;                       // ô đá trong bảng cường hoá (thêm 1 ô bùa)
export const ENH_SAFE = [4, 8, 12, 14, 16, 18, 20];
export const ENH_RATE = [0, 95, 90, 85, 75, 65, 60, 55, 50, 45, 40, 35, 30, 20, 17, 14, 12, 10, 9, 7, 6];   // % tối đa khi lên +n
export const ENH_STONES = [0, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 10, 10, 10, 10];        // số đá để đạt mức tối đa
export const stoneFor = (n) => Math.min(n, MAX_STONE);
// Một viên đá cấp g khi lên +n đáng bao nhiêu viên đá đúng cấp: cao hơn 1 cấp gấp đôi (đúng tỉ giá hợp đá 2 → 1)
export const stoneWorth = (g, n) => 2 ** Math.max(0, g - stoneFor(n));
// Bạc mỗi lần cường hoá lên +n: tăng 1,38 lần mỗi cấp
export const enhCoins = (n) => Math.round((100 * 1.38 ** (n - 1)) / 10) * 10;
// Tỉ lệ thành công (%) khi lên +n với đá trị giá k viên đúng cấp (stoneWorth)
export const enhChance = (n, k) => (ENH_RATE[n] * Math.min(k, ENH_STONES[n])) / ENH_STONES[n];
// Cấp còn lại khi xịt mà không có bùa
export function enhFloor(plus) {
  if (plus < 4) return plus;
  let f = 4;
  for (const m of ENH_SAFE) if (m <= plus) f = m;
  return f;
}
// Bậc bùa bảo hộ cần khi đồ đang +plus (0: đang ở mốc hoặc dưới +4, xịt không tụt nên không cần bùa)
export function protectTier(plus) {
  if (plus < 4 || ENH_SAFE.includes(plus)) return 0;
  return plus < 8 ? 1 : plus < 12 ? 2 : plus < 14 ? 3 : plus < 16 ? 4 : plus < 18 ? 5 : 6;
}
// Bậc bùa chuyển cấp cần để chuyển một món đang +plus
export const transferTier = (plus) => (plus <= 8 ? 1 : plus <= 14 ? 2 : 3);
// Bùa chỉ bán ở chợ, không bao giờ là phần thưởng. Lò rèn chỉ tự dùng bùa đúng bậc; bùa bậc cao hơn dùng thay được nhưng phải do người chơi chọn. Dùng xong là mất.
export const CHARMS = {
  bh_lam:    { name: 'Bùa bảo hộ Lam',      kind: 'protect', tier: 1, price: 5000,    color: '#4a9cff', desc: 'Xịt không tụt cấp. Dùng cho đồ đang +5 đến +7' },
  bh_tim:    { name: 'Bùa bảo hộ Tím',      kind: 'protect', tier: 2, price: 20000,   color: '#b06aff', desc: 'Xịt không tụt cấp. Dùng cho đồ đang +9 đến +11' },
  bh_vang:   { name: 'Bùa bảo hộ Vàng',     kind: 'protect', tier: 3, price: 40000,   color: '#ffcc3a', desc: 'Xịt không tụt cấp. Dùng cho đồ đang +13' },
  bh_do:     { name: 'Bùa bảo hộ Đỏ',       kind: 'protect', tier: 4, price: 70000,   color: '#ff4a3a', desc: 'Xịt không tụt cấp. Dùng cho đồ đang +15' },
  bh_bach:   { name: 'Bùa bảo hộ Bạch kim', kind: 'protect', tier: 5, price: 110000,  color: '#c8f0ff', desc: 'Xịt không tụt cấp. Dùng cho đồ đang +17' },
  bh_ngu:    { name: 'Bùa bảo hộ Ngũ sắc',  kind: 'protect', tier: 6, price: 150000,  color: '#ff8af0', desc: 'Xịt không tụt cấp. Dùng cho đồ đang +19' },
  cc_so:     { name: 'Bùa chuyển cấp Sơ',   kind: 'transfer', tier: 1, price: 20000,   color: '#9be0a0', desc: 'Chuyển cấp cường hoá (tới +8) sang món cùng loại' },
  cc_trung:  { name: 'Bùa chuyển cấp Trung', kind: 'transfer', tier: 2, price: 300000, color: '#7ab8ff', desc: 'Chuyển cấp cường hoá (tới +14) sang món cùng loại' },
  cc_thuong: { name: 'Bùa chuyển cấp Thượng', kind: 'transfer', tier: 3, price: 2000000, color: '#ffd36a', desc: 'Chuyển cấp cường hoá (tới +20) sang món cùng loại' },
};
// Hợp đá: 2 viên cùng cấp + bạc = 1 viên cấp trên, có tỉ lệ xịt (xịt thì mất cả 2 viên và bạc).
// MERGE_RATE[g]: % thành công khi hợp đá g lên g+1, giảm 4% mỗi cấp (người chơi muốn tỉ lệ thấp, hợp đá phải là canh bạc).
// Trung bình một viên đá 10 tốn khoảng 600 viên đá 5, hay 16 viên đá 8.
export const MERGE_N = 2;
export const MERGE_RATE = [0, 80, 76, 72, 68, 64, 60, 56, 52, 48];
export const mergeCoins = (g) => 100 * g;
// Đá rơi theo vùng (tạm thời cho 12 vùng rơi đá 1 đến 10; sau này theo cấp map)
export const stoneGrade = (tIndex) => Math.min(MAX_STONE, 1 + Math.floor((Math.max(0, tIndex) * 9) / 11));
// Màu sáng theo cấp: 0 không sáng, 1 lục (+1..+3), 2 lam (+4..+7), 3 tím (+8..+11), 4 vàng (+12, 13), 5 đỏ (+14, 15), 6 bạch kim (+16, 17), 7 ngũ sắc (+18, 19), 8 thần binh (+20)
export function glowTier(plus) {
  if (plus <= 0) return 0;
  return plus < 4 ? 1 : plus < 8 ? 2 : plus < 12 ? 3 : plus < 14 ? 4 : plus < 16 ? 5 : plus < 18 ? 6 : plus < 20 ? 7 : 8;
}
export const GLOW_NAMES = ['', 'Lục', 'Lam', 'Tím', 'Vàng', 'Đỏ', 'Bạch kim', 'Ngũ sắc', 'Thần binh'];
// Quái mạnh sáng toàn thân theo bậc màu như vũ khí: quái tinh anh tím, phó tướng giữ cổng vàng,
// chủ tướng, tháp chủ đỏ (cấp 50 trở lên bạch kim, 80 trở lên ngũ sắc, cấp 100 thần binh). Quân thường không sáng.
export function foeGlow(e) {
  if (!e) return 0;
  if (e.rank === 'champ' || e.champ) return 3;
  if (e.rank === 'elite') return 4;
  if (e.rank === 'boss') return e.level < 50 ? 5 : e.level < 80 ? 6 : e.level < 100 ? 7 : 8;
  return 0;
}

// Mỗi cấp cộng 15% chỉ số gốc (tối thiểu +1); đạt mốc +8, +12, +14, +16, +18, +20 thưởng thêm 10% (tối thiểu +1).
// Chí mạng: mỗi cấp +0,2%, mỗi mốc thêm 0,3%.
// Một dòng sau cường hoá: mỗi cấp +15% (ít nhất +1), thêm thưởng ở các mốc; chí mạng +0,2% mỗi cấp
export function enhLine(k, v, plus) {
  const marks = ENH_SAFE.filter((m) => m >= 8 && m <= plus).length;
  if (k === 'crit') return Math.round((v + plus * 0.002 + marks * 0.003) * 1000) / 1000;
  return v + plus * Math.max(1, Math.round(v * 0.15)) + marks * Math.max(1, Math.round(v * 0.1));
}
// Tổng chỉ số các dòng sau cường hoá; st: danh sách dòng [[k, v], ...] (hoặc đối tượng {k: v})
export function enhStats(st, plus) {
  const out = {};
  for (const [k, v] of Array.isArray(st) ? st : Object.entries(st || {})) {
    out[k] = (out[k] || 0) + enhLine(k, v, plus);
    if (k === 'crit') out[k] = Math.round(out[k] * 1000) / 1000;
  }
  return out;
}

// ---- 12 vùng giang hồ, xếp theo đường đi trên bản đồ (từ Thanh Khê Thôn lên đỉnh Tuyết Sơn) ----
// id giữ như bản cũ để save cũ vẫn chạy. minion/archer/elite: tên quân thường, cung thủ, đầu lĩnh giữ cổng.
export const TERRITORIES = [
  {
    id: 'bo_hai', place: 'Thanh Khê Thôn', lord: 'Bạch Mi Lão Nhân', mon: 'bach_mi', title: 'Ẩn sĩ Thanh Khê', element: 'thuy', ally: true,
    minion: 'Đệ tử luyện võ', archer: 'Cung thủ tập', elite: 'Đại sư huynh',
    intro: 'Bạch Mi Lão Nhân ẩn cư ở Thanh Khê Thôn, từng là cao thủ một thời. Muốn ông chỉ điểm võ công thì phải thắng được các đệ tử của ông trước.',
    win: 'Bạch Mi Lão Nhân vuốt râu cười: "Hậu sinh khả úy! Thiên Ma giáo đã trở lại, ngươi hãy thay ta hành hiệp giang hồ."',
  },
  {
    id: 'te_giang', place: 'U Minh Lâm', lord: 'Quỷ Ảnh Lão Tổ', mon: 'quy_anh', title: 'Lâm chủ U Minh', element: 'loi',
    minion: 'Tà đồ U Minh', archer: 'Cung thủ U Minh', elite: 'Hộ pháp U Minh',
    intro: 'Rừng U Minh quanh năm sương tím. Đám tà đồ của Quỷ Ảnh Lão Tổ dùng sấm sét dọa dân, bắt người qua đường.',
    win: 'Quỷ Ảnh Lão Tổ tan vào sương mù, không dám quay lại. Lối mòn qua rừng U Minh lại có người qua.',
  },
  {
    id: 'tay_phu_liet', place: 'Hồng Thạch Hạp', lord: 'Xích Diện Hổ', mon: 'xich_dien', title: 'Trại chủ Hồng Thạch', element: 'hoa',
    minion: 'Sơn tặc Hồng Thạch', archer: 'Cung thủ sơn trại', elite: 'Đầu lĩnh Hồng Thạch',
    intro: 'Hẻm núi đá đỏ chỉ có hai cây cầu treo. Bọn sơn tặc của Xích Diện Hổ chặn cầu thu tiền mãi lộ.',
    win: 'Xích Diện Hổ quỳ xin tha mạng. Cầu treo Hồng Thạch từ nay không còn ai chặn đường.',
  },
  {
    id: 'sieu_loai', place: 'Lạc Thủy Thành', lord: 'Tào Thiên Bá', mon: 'tao_ba', title: 'Thành chủ Lạc Thủy', element: 'thuy',
    minion: 'Gia đinh Tào phủ', archer: 'Cung thủ Tào phủ', elite: 'Tổng quản Tào phủ',
    intro: 'Thành chủ Tào Thiên Bá đã ngầm theo Thiên Ma giáo. Gia đinh của hắn canh kín mọi ngả đường vào thành.',
    win: 'Tào Thiên Bá bị trói giải đi. Dân Lạc Thủy mở tiệc khao đãi vị thiếu hiệp.',
  },
  {
    id: 'tien_du', place: 'Kinh Lôi Hồ', lord: 'Thiết Ngư Vương', mon: 'thiet_ngu', title: 'Trại chủ thủy trại', element: 'loi',
    minion: 'Thủy khấu Kinh Lôi', archer: 'Cung thủ thủy trại', elite: 'Phó trại chủ',
    intro: 'Mặt hồ Kinh Lôi đêm nào cũng có sét đánh. Thủy trại của Thiết Ngư Vương cướp thuyền buôn qua lại.',
    win: 'Thủy trại tan rã. Thuyền buôn lại xuôi ngược trên hồ Kinh Lôi.',
  },
  {
    id: 'tam_dai', place: 'Đào Hoa Cốc', lord: 'Hoa Diện Công Tử', mon: 'hoa_dien', title: 'Cốc chủ Đào Hoa', element: 'hoa',
    minion: 'Đệ tử Đào Hoa', archer: 'Cung thủ Đào Hoa', elite: 'Đại đệ tử Đào Hoa',
    intro: 'Đào Hoa Cốc đẹp như tranh, nhưng cốc chủ mới dùng hỏa độc luyện công. Hoa rụng đầy lối mà không ai dám vào.',
    win: 'Hoa Diện Công Tử bỏ chạy. Đào Hoa Cốc lại yên bình, hoa nở khắp lối.',
  },
  {
    id: 'hoi_ho', place: 'Phi Tuyền Cốc', lord: 'Hàn Thủy Tiên Cô', mon: 'han_thuy', title: 'Chưởng môn Phi Tuyền', element: 'thuy',
    minion: 'Đệ tử Phi Tuyền', archer: 'Cung thủ Phi Tuyền', elite: 'Trưởng lão Phi Tuyền',
    intro: 'Phái Phi Tuyền luyện võ dưới thác nước. Chưởng môn bị tà thuật mê hoặc, đệ tử chặn mọi lối lên núi.',
    win: 'Hàn Thủy Tiên Cô tỉnh lại, cảm tạ ân cứu giúp và mở đường lên núi.',
  },
  {
    id: 'phong_chau', place: 'Tử Trúc Lâm', lord: 'Thanh Y Kiếm Ma', mon: 'thanh_y', title: 'Kiếm ma Tử Trúc', element: 'loi',
    minion: 'Kiếm đồng Tử Trúc', archer: 'Cung thủ Tử Trúc', elite: 'Kiếm thị Tử Trúc',
    intro: 'Trong rừng trúc tím có một kiếm khách áo xanh, ai đi qua cũng phải tỉ kiếm. Kẻ thua không bao giờ trở ra.',
    win: 'Thanh Y Kiếm Ma gãy kiếm, thở dài: "Giang hồ quả có người tài."',
  },
  {
    id: 'duong_lam', place: 'Thiên Thê', lord: 'Hỏa Phán Quan', mon: 'phan_quan', title: 'Hữu hộ pháp Thiên Ma giáo', element: 'hoa',
    minion: 'Giáo đồ Thiên Ma', archer: 'Cung thủ Thiên Ma', elite: 'Kỳ chủ Hỏa Kỳ',
    intro: 'Ngàn bậc đá Thiên Thê dẫn lên Tuyết Sơn. Hỏa Phán Quan dẫn giáo đồ trấn giữ cổng núi.',
    win: 'Cổng núi Thiên Thê đã mở. Phía trên là băng tuyết ngập trời.',
  },
  {
    id: 'dang_chau', place: 'Hàn Băng Kiều', lord: 'Băng Phách Tiên Tử', mon: 'bang_phach', title: 'Tả hộ pháp Thiên Ma giáo', element: 'thuy',
    minion: 'Giáo đồ Thiên Ma', archer: 'Cung thủ Thiên Ma', elite: 'Kỳ chủ Băng Kỳ',
    intro: 'Cây cầu đá phủ băng là đường duy nhất qua vực. Gió tuyết cắt da, giáo đồ canh giữ ngày đêm.',
    win: 'Băng Phách Tiên Tử ngã xuống, băng trên cầu tan dần.',
  },
  {
    id: 'binh_kieu', place: 'Lôi Âm Tháp', lord: 'Lôi Đình Tôn Giả', mon: 'loi_dinh', title: 'Phó giáo chủ Thiên Ma giáo', element: 'loi',
    minion: 'Giáo đồ Thiên Ma', archer: 'Cung thủ Thiên Ma', elite: 'Kỳ chủ Lôi Kỳ',
    intro: 'Tháp Lôi Âm chín tầng, sấm rền không dứt. Phó giáo chủ luyện lôi công trên đỉnh tháp.',
    win: 'Tháp Lôi Âm im tiếng sấm. Chỉ còn Thiên Ma Điện phía trước.',
  },
  {
    id: 'do_dong', place: 'Thiên Ma Điện', lord: 'Độc Cô Ma Quân', mon: 'doc_co', title: 'Giáo chủ Thiên Ma giáo', element: 'hoa',
    minion: 'Giáo đồ Thiên Ma', archer: 'Cung thủ Thiên Ma', elite: 'Thị vệ Thiên Ma Điện',
    intro: 'Thiên Ma Điện nằm trên đỉnh Tuyết Sơn. Giáo chủ đã luyện thành ma công. Trận quyết chiến đã đến!',
    win: 'Độc Cô Ma Quân gục ngã, Thiên Ma Điện sụp đổ. Giang hồ từ đây thái bình!',
  },
];

// ---- Ác mộng: 12 vùng cũ mở lại sau khi dẹp yên Thiên Ma Điện, quái cấp trên 100 và mạnh hơn hẳn ----
// ZONES nối tiếp TERRITORIES: số hiệu 0..11 là vùng thường, 12..23 là cùng vùng đó ở Ác mộng. Vùng sau mở khi dẹp xong vùng trước.
export const HARD_FROM = TERRITORIES.length;
export const isHard = (tIndex) => tIndex >= HARD_FROM;
export const baseZone = (tIndex) => tIndex % HARD_FROM;
export const ZONES = [...TERRITORIES, ...TERRITORIES.map((t) => ({
  ...t, id: `${t.id}_am`, hard: true, place: `${t.place} · Ác mộng`, ally: false,
  intro: `Oán khí của Thiên Ma giáo chưa tan. ${t.lord} trở lại trong Ác mộng, mạnh hơn xưa nhiều lần.`,
  win: `${t.lord} tan thành khói tím. Ác mộng ở ${t.place} đã lui.`,
}))];

// Yêu thú vẽ một ảnh (img/yeu/<tên>.webp, mặt quay phải), cử động bằng code. look: { mon: tên }.
// h: cao (đơn vị nhân vật, người ~70); ar: rộng / cao của ảnh; style: lối đánh (STYLES); say: tiếng kêu khi vào trận;
// face: tâm mặt [x, y] theo tỉ lệ ảnh và cỡ khung mặt theo chiều cao (ảnh chân dung); el: hệ cố định; fly: lơ lửng trên đất; magic: đánh phép từ xa
export const MONS = {
  soi_yeu: { name: 'Sói yêu', h: 48, ar: 1.164, style: 'tiger', say: 'tiger', face: [0.83, 0.34, 0.34] },
  huyet_lang: { name: 'Huyết lang', h: 52, ar: 1.195, style: 'tiger', say: 'tiger', face: [0.85, 0.4, 0.32] },
  lang_vuong: { name: 'Thiên Lang Vương', h: 68, ar: 1.117, style: 'tiger', say: 'tiger', face: [0.86, 0.42, 0.3] }, // vẽ lại bằng Flow: ảnh cũ mất nửa thân sau
  hau_yeu: { name: 'Hầu yêu', h: 52, ar: 1.031, style: 'boar', say: 'ape', face: [0.6, 0.22, 0.34] },
  ma_vien: { name: 'Ma viên', h: 62, ar: 1.022, style: 'boar', say: 'ape', face: [0.53, 0.28, 0.32] },
  hon_don_thu: { name: 'Kim giác ngưu', h: 54, ar: 1.003, style: 'boar', say: 'boar', face: [0.76, 0.36, 0.34] },
  xa_yeu: { name: 'Xà yêu', h: 50, ar: 0.989, style: 'snake', say: 'snake', face: [0.69, 0.22, 0.32] },
  hu_xa: { name: 'Lôi văn xà', h: 52, ar: 0.989, style: 'snake', say: 'snake', face: [0.68, 0.23, 0.34], el: 'loi' },
  bang_xa: { name: 'Băng giao', h: 54, ar: 0.941, style: 'snake', say: 'snake', face: [0.73, 0.29, 0.34], el: 'thuy' },
  u_hon: { name: 'U hồn', h: 60, ar: 0.673, style: 'thuy', say: 'ghost', face: [0.61, 0.34, 0.46], fly: true, magic: true },
  hu_anh: { name: 'Quỷ bức', h: 46, ar: 1.037, style: 'snake', say: 'ghost', face: [0.53, 0.44, 0.4], fly: true },
  hac_thi: { name: 'Cương thi', h: 66, ar: 0.659, style: 'soldier', say: 'ghost', face: [0.43, 0.33, 0.38] },
  ma_thi: { name: 'Ma thi', h: 64, ar: 0.597, style: 'soldier', say: 'demon', face: [0.6, 0.23, 0.42] },
  xuong_giap: { name: 'Bạch cốt binh', h: 64, ar: 0.622, style: 'soldier', say: 'demon', face: [0.6, 0.24, 0.42] },
  moc_yeu: { name: 'Thụ yêu', h: 72, ar: 0.933, style: 'officer', say: 'tree', face: [0.5, 0.52, 0.34] },
  moc_linh: { name: 'Lão thụ tinh', h: 74, ar: 0.988, style: 'officer', say: 'tree', face: [0.5, 0.5, 0.34] },
  bang_yeu: { name: 'Băng yêu', h: 56, ar: 0.621, style: 'thuy', say: 'ghost', face: [0.6, 0.31, 0.42], el: 'thuy', magic: true },
  hon_don_linh: { name: 'Hỏa linh', h: 56, ar: 0.613, style: 'hoa', say: 'demon', face: [0.55, 0.36, 0.42], el: 'hoa', magic: true },
  huyet_ma: { name: 'Huyết ma', h: 80, ar: 0.651, style: 'lord', say: 'demon', face: [0.39, 0.24, 0.22] },
  hoang_tuyen_quy: { name: 'Hoàng Tuyền Quỷ Vương', h: 82, ar: 0.818, style: 'lord', say: 'ghost', face: [0.6, 0.32, 0.32], magic: true },
  bang_hoang: { name: 'Băng hoàng', h: 84, ar: 0.794, style: 'lord', say: 'ghost', face: [0.69, 0.38, 0.26], el: 'thuy', fly: true, magic: true },
  hu_khong_thu: { name: 'Hư Không Thần Long', h: 90, ar: 0.676, style: 'lord', say: 'demon', face: [0.79, 0.22, 0.26] },
  thai_co_ma_than: { name: 'Thái Cổ Ma Thần', h: 90, ar: 0.662, style: 'lord', say: 'demon', face: [0.5, 0.17, 0.22] },
  hon_don_de_quan: { name: 'Hỗn Độn Đế Quân', h: 90, ar: 0.890, style: 'lord', say: 'demon', face: [0.65, 0.29, 0.26] },
  // chủ tướng 12 vùng (man: người, đứng gọn như người chứ không bè ngang như thú)
  bach_mi: { name: 'Bạch Mi Lão Nhân', h: 84, ar: 0.823, style: 'lord', say: 'elder', face: [0.56, 0.24, 0.26], man: true, magic: true },
  quy_anh: { name: 'Quỷ Ảnh Lão Tổ', h: 84, ar: 0.805, style: 'lord', say: 'ghost', face: [0.56, 0.24, 0.26], man: true, magic: true },
  xich_dien: { name: 'Xích Diện Hổ', h: 86, ar: 0.765, style: 'lord', say: 'lord', face: [0.5, 0.24, 0.28], man: true },
  tao_ba: { name: 'Tào Thiên Bá', h: 84, ar: 0.823, style: 'lord', say: 'lord', face: [0.42, 0.24, 0.28], man: true },
  thiet_ngu: { name: 'Thiết Ngư Vương', h: 86, ar: 0.984, style: 'lord', say: 'lord', face: [0.5, 0.24, 0.26], man: true },
  hoa_dien: { name: 'Hoa Diện Công Tử', h: 84, ar: 0.716, style: 'lord', say: 'dandy', face: [0.52, 0.22, 0.24], man: true, magic: true },
  han_thuy: { name: 'Hàn Thủy Tiên Cô', h: 84, ar: 0.812, style: 'lord', say: 'lady', face: [0.5, 0.24, 0.24], man: true, magic: true },
  thanh_y: { name: 'Thanh Y Kiếm Ma', h: 84, ar: 0.842, style: 'lord', say: 'blade', face: [0.54, 0.22, 0.26], man: true },
  phan_quan: { name: 'Hỏa Phán Quan', h: 88, ar: 0.828, style: 'lord', say: 'lord', face: [0.52, 0.26, 0.28], man: true, magic: true },
  bang_phach: { name: 'Băng Phách Tiên Tử', h: 86, ar: 0.891, style: 'lord', say: 'lady', face: [0.5, 0.26, 0.24], man: true, magic: true },
  loi_dinh: { name: 'Lôi Đình Tôn Giả', h: 88, ar: 0.721, style: 'lord', say: 'lord', face: [0.5, 0.26, 0.26], man: true },
  doc_co: { name: 'Độc Cô Ma Quân', h: 90, ar: 0.84, style: 'lord', say: 'demon', face: [0.52, 0.2, 0.24], man: true },
};
// Cỡ thân [cao, rộng] theo đơn vị nhân vật, dùng để đặt tên, vùng chạm, bóng
export function lookSize(look) {
  const m = look && look.mon && MONS[look.mon];
  if (m) return [m.h, Math.round(m.h * m.ar)];
  if (look && look.beast) return look.beast === 'tiger' ? [46, 80] : [46, 70];
  return look && look.kind === 'lord' ? [86, 44] : [72, 40];
}
// Thân to ngang (thú, yêu thú bốn chân) thì đặt, chạm như thú
export const wideLook = (look) => !!(look && (look.beast || (look.mon && MONS[look.mon] && !MONS[look.mon].man && MONS[look.mon].ar > 0.9)));

const ELEM_ROTATION = ['hoa', 'thuy', 'loi'];
// Thú dữ, yêu thú xuất hiện theo cảnh từng vùng (tên trong BEAST_NAMES là thú vẽ nhiều dáng, tên trong MONS là yêu thú một ảnh)
const TERRITORY_BEASTS = [
  ['boar', 'snake'], ['soi_yeu', 'tiger', 'u_hon'], ['hau_yeu', 'tiger'], [], ['hu_xa', 'snake'], ['boar', 'moc_yeu'],
  ['tiger', 'ma_vien'], ['tiger', 'snake', 'moc_linh'], ['hon_don_linh', 'huyet_lang'], ['bang_yeu', 'hu_anh'], ['hac_thi', 'xuong_giap', 'hu_anh'], ['ma_thi', 'huyet_ma'],
];
// (yêu thú có hệ cố định đặt ở ô thứ nhất của vùng 2 loài: rơi đúng chỗ quân thứ 5 vốn cùng hệ đó, nên hệ quân trong vùng không đổi)
const BEAST_NAMES = { boar: 'Heo rừng', tiger: 'Hổ dữ', snake: 'Rắn độc' };

// Dải cấp quân thường của từng vùng [thấp, cao]; phó tướng giữ cổng ở cấp cao nhất, chủ tướng cao hơn 1 cấp.
// Chủ tướng các vùng: 3, 10, 18, 26, 34, 42, 50, 59, 68, 78, 89, 100 (theo các bậc đồ 10, 20 … 100).
export const TERRITORY_BANDS = [[1, 2], [3, 9], [10, 17], [18, 25], [26, 33], [34, 41], [42, 49], [50, 58], [59, 67], [68, 77], [78, 88], [89, 99]];
export const territoryBand = (tIndex) => (isHard(tIndex) ? [MAX_LEVEL + baseZone(tIndex), MAX_LEVEL + 1 + baseZone(tIndex)] : TERRITORY_BANDS[Math.max(0, Math.min(TERRITORY_BANDS.length - 1, tIndex))]);
// Cấp nền của một vùng (cấp quân yếu nhất)
export function territoryLevel(tIndex) { return territoryBand(tIndex)[0]; }
// Quái cấp thấp được làm dễ hơn để người mới làm quen: hệ số tăng đều theo cấp (cấp 1: 0,45 … cấp 21 trở lên: 1), không nhảy bậc giữa các vùng
export function easeFor(level) { return Math.min(1, 0.45 + (0.55 * Math.max(0, level - 1)) / 20); }

// Đội hình một vùng: 6 quân thường (3 lính gác + 3 quân tuần/thú dữ), 1 phó tướng giữ cổng, 1 chủ tướng
// Cùng chỉ số nhưng hệ và chiêu riêng làm mỗi chủ tướng khó một khác (hệ Hỏa khó hơn, hệ Thủy dễ hơn). Số đo bằng mô phỏng ở bản 0.17:
// Lực chiến ta cần để thắng một nửa ÷ số tính từ máu, công. Bù phần lớn vào máu, công cho 12 vùng khó đều; phần còn lại cộng vào Lực chiến hiện ra (foePower).
const BOSS_TOUGH = { bach_mi: 0.77, quy_anh: 0.94, xich_dien: 1.24, tao_ba: 0.79, thiet_ngu: 0.94, hoa_dien: 1.22, han_thuy: 0.82, thanh_y: 1.12, phan_quan: 1.25, bang_phach: 0.85, loi_dinh: 1.15, doc_co: 1.08 };
function tuneBoss(e) {
  e.tough = BOSS_TOUGH[e.look.mon] || 1;
  const m = 1.07 * e.tough ** -0.7;
  e.hp = Math.round(e.hp * m);
  e.atk = Math.round(e.atk * m);
  e.vit = Math.round(e.vit * m);
  return e;
}
// Từ vùng thứ ba trở đi ta có thêm linh thú và nhánh kỹ năng, nên quân địch cũng mạnh thêm (vùng 12: +24%). Số đo bằng tools/simp.mjs.
export const zoneGrow = (tIndex) => 1 + 0.024 * Math.max(0, tIndex - 1);
export function territoryRoster(tIndex) {
  if (isHard(tIndex)) return hardRoster(tIndex);
  const t = TERRITORIES[tIndex];
  const [lo, hi] = territoryBand(tIndex);
  const ease = (L) => easeFor(L) * zoneGrow(tIndex); // theo cấp từng quân, vùng xa thì thêm phần bù cho nhánh kỹ năng và linh thú
  const beasts = TERRITORY_BEASTS[tIndex] || [];
  // 6 quân thường rải đều trong dải cấp, càng vào sâu càng mạnh
  const normals = [0, 1, 2, 3, 4, 5].map((k) => {
    const level = Math.round(lo + ((hi - lo) * k * 0.9) / 5);
    const element = ELEM_ROTATION[(tIndex + k) % 3];
    if (k >= 3 && beasts.length) {
      const b = beasts[k % beasts.length];
      const mon = MONS[b];
      return makeEnemy({ name: mon ? mon.name : BEAST_NAMES[b], level, element: (mon && mon.el) || element, tier: tIndex, ease: ease(level), rank: 'normal', look: mon ? { mon: b } : { beast: b } });
    }
    const archer = k % 2 === 1;
    const name = archer ? t.archer : t.minion;
    return makeEnemy({ name, level, element, tier: tIndex, ease: ease(level), rank: 'normal', look: { kind: archer ? 'archer' : 'soldier', look: (k * 3 + tIndex) % 8 } });
  });
  const elite = makeEnemy({
    name: t.elite,
    level: hi, element: ELEM_ROTATION[(tIndex + 1) % 3], tier: tIndex, ease: ease(hi), rank: 'elite',
    look: { kind: 'officer', look: (tIndex * 5 + 2) % 8 },
  });
  const boss = tuneBoss(makeEnemy({
    name: t.lord, level: hi + 1, element: t.element, tier: tIndex, ease: ease(hi + 1), rank: 'boss',
    look: { mon: t.mon },
  }));
  // Bản tinh anh của từng quân thường: cao hơn 2 cấp, máu dày, đánh đau, khôn hơn, rơi đồ quý
  const champs = normals.map((n) => makeEnemy({ name: n.name, level: n.level + 2, element: n.element, tier: tIndex, ease: ease(n.level + 2), rank: 'champ', look: n.look }));
  return { normals, elite, boss, champs };
}
// Ác mộng vùng thứ i (0..11): máu, công nhân thêm hardMult(i). Quân thường là quân giữ tháp và yêu thú (loài chỉ gặp ở tháp cũng có),
// phó tướng là các Tháp chủ, chủ tướng là chủ tướng cũ của vùng. Thưởng nhiều hơn vùng thường, rơi thêm Ma Tinh.
export const hardMult = (i) => 1.22 * 1.125 ** i;
const HARD_TINH = { normal: [0.06, 1, 1], champ: [0.7, 1, 2], elite: [1, 1, 2], boss: [1, 2, 4] }; // [tỉ lệ, ít nhất, nhiều nhất]
function hardFoe(o, i) {
  const e = makeEnemy({ ...o, tier: HARD_FROM - 1 });
  const m = hardMult(i);
  e.hp = Math.round(e.hp * m);
  e.atk = Math.round(e.atk * m);
  e.vit = Math.round(e.vit * m);
  e.def = Math.round(e.def * Math.sqrt(m));
  e.hard = i + 1;
  const pay = 2 + 0.25 * i;
  e.reward.coins = Math.round(e.reward.coins * pay);
  e.reward.xp = Math.round(e.reward.xp * pay);
  e.coinTile = Math.round(e.coinTile * pay);
  e.xpTile = Math.round(e.xpTile * pay);
  if (e.reward.mat) { e.reward.mat.min += 1; e.reward.mat.max += 2; }
  if (e.reward.stone) { e.reward.stone.min += 1; e.reward.stone.max += 1; }
  if (e.reward.gear && i >= 6 && o.rank !== 'normal') e.reward.gear.tier = TOP_TIER + 1;
  const [chance, min, max] = HARD_TINH[o.rank];
  e.reward.tinh = { chance, min, max };
  return e;
}
function hardRoster(tIndex) {
  const i = baseZone(tIndex);
  const [lo, hi] = territoryBand(tIndex);
  const guards = Object.entries(TOWER_GUARDS).flatMap(([kind, names]) => names.map((name) => ({ name, kind })));
  const beasts = Object.keys(MONS).filter((k) => MONS[k].style !== 'lord' && k !== 'lang_vuong').concat('huyet_ma');
  const normals = [0, 1, 2, 3, 4, 5].map((k) => {
    const level = Math.round(lo + ((hi - lo) * k * 0.9) / 5);
    const element = ELEM_ROTATION[(i + k) % 3];
    if (k % 2) {
      const mon = beasts[(i * 3 + (k - 1) / 2) % beasts.length];
      return hardFoe({ name: MONS[mon].name, level, element: MONS[mon].el || element, rank: 'normal', look: { mon } }, i);
    }
    const g = guards[(i * 3 + k / 2) % guards.length];
    return hardFoe({ name: g.name, level, element, rank: 'normal', look: BEAST_NAMES[g.kind] ? { beast: g.kind } : { kind: g.kind, look: (k * 3 + i) % 8 } }, i);
  });
  const tl = TOWER_LORDS[i % TOWER_LORDS.length];
  const elite = hardFoe({
    name: tl.name, level: hi, element: (tl.mon && MONS[tl.mon].el) || ELEM_ROTATION[(i + 1) % 3], rank: 'elite',
    look: tl.mon ? { mon: tl.mon } : { kind: 'lord', look: (i * 5 + 2) % 8 },
  }, i);
  const t = ZONES[tIndex];
  const boss = tuneBoss(hardFoe({ name: t.lord, level: hi + 1, element: t.element, rank: 'boss', look: { mon: t.mon } }, i));
  const champs = normals.map((n) => hardFoe({ name: n.name, level: n.level + 1, element: n.element, rank: 'champ', look: n.look }, i));
  return { normals, elite, boss, champs };
}
// Quái tinh anh: mỗi lần quân thường xuất hiện (vào vùng, hồi sinh) có CHAMP_CHANCE hoá tinh anh; mỗi vùng tối đa 1 con cùng lúc
export const CHAMP_CHANCE = 0.12;

// Giữ lại cho công cụ cũ: 3 trận đại diện của một vùng
export function stagesFor(tIndex) {
  const r = territoryRoster(tIndex);
  return [r.normals[2], r.elite, r.boss];
}

const RANK = {
  // hp, atk: hệ số máu, công so với sức quái chuẩn cùng cấp (enemyBase). Quân thường máu ×0,9 làm mốc;
  // quái mạnh (strong: có Hộ thể cương khí, biết Vận công) máu gấp 5 (tinh anh, phó tướng), 6 (chủ tướng, Tháp chủ) lần quân thường cùng cấp
  // (gấp 9–10 lần thì trận chủ tướng quá 100 nước). Mỗi lần ra tay đánh đau hơn quân thường (tinh anh ~1,3, phó tướng ~1,45 lần)
  // nhưng ra tay chậm (battle.js STRONG.pace: ta đi 2 nước địch mới đi 1); chủ tướng đánh theo thanh hành động, mỗi đòn rất nặng.
  // ult: tuyệt kỹ sau vận công, tính theo sinh lực tối đa của ta.
  // gauge: số giây để thanh hành động của địch đầy khi ta đứng yên (trận chủ tướng)
  // stone, mat: [tỉ lệ rơi, ít nhất, nhiều nhất] viên đá / nguyên liệu; gear: tỉ lệ rơi trang bị (cực thấp)
  normal: { hp: 0.9, atk: 0.33, reward: 0.45, stone: [0.35, 1, 2], mat: [0.8, 1, 3], gear: 0.003, gauge: 40, smart: 1 },
  elite: { hp: 4.6, atk: 0.42, reward: 1, stone: [0.7, 1, 3], mat: [1, 3, 5], gear: 0.01, gauge: 60, smart: 2, strong: true, ult: 0.55 },
  boss: { hp: 5.4, atk: 0.2, reward: 1.5, stone: [1, 3, 5], mat: [1, 5, 8], gear: 0.03, gauge: 60, smart: 2, strong: true, ult: 0.55 },
  champ: { hp: 4.5, atk: 0.37, reward: 2.5, stone: [1, 2, 4], mat: [1, 4, 7], gear: 0.15, gauge: 60, smart: 2, strong: true, ult: 0.45 }, // quái tinh anh
  tower: { hp: 1, atk: 0.8, reward: 0.6, stone: null, mat: null, gear: 0, gauge: 40, smart: 2 }, // quân giữ Thông Thiên Tháp (Tháp chủ dùng hạng boss)
  ladder: { hp: 1, atk: 0.8, reward: 0.6, stone: null, mat: null, gear: 0, gauge: 40, smart: 2 },   // hiệp khách bảng xếp hạng
  arena: { hp: 1, atk: 0.8, reward: 1, stone: null, mat: null, gear: 0, gauge: 40, smart: 2 },
};

// Luật trận: theo lượt là chính. Chỉ chủ tướng các vùng mới đánh liên tục theo thanh hành động.
export function battleMode(enemy, ctx = {}) {
  return ctx.kind !== 'arena' && enemy.rank === 'boss' ? 'gauge' : 'turn';
}

// Sức quái theo cấp: phần bậc hai bám theo người chơi chuẩn cùng cấp, nên quái hơn mình vài cấp là rất khó.
// Độ khó (người chơi muốn quái khó, "có ván thắng ván thua"): trận ngắn mà quyết liệt, khoảng 12–20 lượt, để bàn cờ
// (combo, chí mạng, ô rơi) quyết định nhiều hơn. Trận dài 35–60 lượt thì may rủi bị san bằng, mạnh hơn chút là thắng chắc.
// Nên quái ít máu (HP_K) mà đánh rất đau (ATK_K). Về cuối game nhẹ dần một chút vì cấp 100 là trần, không cày vượt cấp được.
// Mô phỏng 0.15 (tools/simp.mjs, 3 hệ × 4 lượt, người chơi máy đánh khôn, có chế đồ, cường hoá):
// đi hết 12 vùng trong 1000–1150 trận, thua 22–24% số trận, thắng quân thường cùng cấp 67–71%,
// đánh chủ tướng ngay khi đủ cấp thì thua 58–68% (chủ tướng máu ×1,15, công ×1,05); cấp 100 đúng lúc tới Thiên Ma Điện.
// 0.16: máu mọi quái gấp đôi (HP_K 1,1 → 2,2) để trận dài, nhiều diễn biến; quân thường đánh nhẹ tay hơn (RANK.normal.atk),
// quái mạnh máu trâu gấp nhiều lần, có cương khí và tuyệt kỹ buộc phải dùng chiêu 2, 3 vạch (xem battle.js).
const HP_K = (L) => 2.2 * (1 - 0.0022 * L);
const ATK_K = (L) => 5.7 * (1 - 0.0022 * L);
export function enemyBase(level) {
  const L = level;
  return { hp: (80 + 14 * L + 0.2 * L * L) * HP_K(L), atk: (9 + 1.9 * L + 0.037 * L * L) * ATK_K(L), def: 3 + 0.85 * L + 0.01 * L * L };
}
// Hằng số giảm sát thương theo cấp người ra đòn: sát thương × K / (K + phòng thủ).
// Cấp 1–10 là 50 như cũ; cao hơn thì lớn dần theo phòng thủ chuẩn của cấp đó để trận không dài ra ở cấp cao.
export const defK = (level) => 50 * Math.max(1, (15 + 0.02 * level * level) / 22);

// Lực chiến: một con số gộp sức đánh (công, chí mạng) và sức chịu đòn (máu, thủ, né) để so sức với quân địch cùng cấp.
// Lấy căn của (sức đánh × máu hiệu dụng) nên tăng đều cả công lẫn thủ mới lên nhanh.
export function combatPower(st, level) {
  const K = defK(level);
  const off = st.atk * (1 + Math.min(CRIT_CAP, st.crit || 0) * (0.5 + (st.critDmg || 0))); // critDmg: chí mạng dư quá trần
  const dodge = dodgeChance(10 + 2 * level, st.eva || 0);
  const ehp = (st.hp * (K + st.def)) / K / (1 - dodge * 0.6);
  return Math.round(Math.sqrt(Math.max(0, off * ehp)) * 10);
}
// Lực chiến chuẩn của chủ tướng theo cấp (thang chung cho mọi quân địch, xem foePower). Đo bằng mô phỏng ở bản 0.16.1:
// Lực chiến ta bằng số này thì đánh chủ tướng cùng cấp thắng khoảng một nửa số trận, hơn 30% thì gần như chắc thắng,
// kém 30% thì rất khó thắng. Ba hệ trộn đều. Giữa các mốc nội suy thẳng; quá cấp 100 kéo dài theo đoạn cuối.
// k: hệ số theo loại địch (FOE_K, foePower bên dưới).
const NEED_AT = [[1, 330], [2, 400], [4, 650], [6, 950], [8, 1150], [15, 2700], [25, 5500], [35, 8600], [50, 13400], [70, 18900], [85, 24400], [100, 29900]];
export function powerNeed(level, k = 1) {
  const L = Math.max(1, +level || 1);
  let i = 1;
  while (i < NEED_AT.length - 1 && NEED_AT[i][0] < L) i++;
  const [L0, v0] = NEED_AT[i - 1];
  const [L1, v1] = NEED_AT[i];
  return Math.round((v0 + ((v1 - v0) * (L - L0)) / (L1 - L0)) * k / 10) * 10;
}

// Lực chiến của quân địch, cùng thang với Lực chiến người chơi: hai bên ngang nhau thì thắng khoảng một nửa số trận
// (đo bằng mô phỏng ở bản 0.16.1, ba hệ trộn đều, người chơi tự đánh). Bằng mức chuẩn theo cấp (powerNeed) × hệ số theo
// loại địch (FOE_K) × sức thực của con này so với quân chuẩn cùng loại, cùng cấp trên bản đồ (máu, công): nên tầng tháp đầu
// nhẹ tay, hiệp khách Lôi đài không giảm sức ở cấp thấp, thập đại cao thủ, tháp trên tầng 100 đều tự tính đúng.
export const FOE_K = { normal: 0.6, champ: 0.84, elite: 0.9, boss: 1, tower: 1.07, ladder: 1.07, arena: 1.07 };
export function foePower(e) {
  if (!e) return 0;
  const kind = e.champ ? 'champ' : e.rank;
  const rk = RANK[kind] || RANK.arena;
  const b = enemyBase(e.level);
  const ez = easeFor(e.level);
  const f = Math.sqrt(Math.max(0.01, e.hp / (b.hp * rk.hp * ez)) * Math.max(0.01, e.atk / (b.atk * rk.atk * ez)));
  return powerNeed(e.level, (FOE_K[kind] ?? 1) * f * (e.tough || 1));
}

// Lối đánh của từng loại quân: hệ số nhân vào trọng số chọn ô của AI (xem Battle.aiWeights)
export const STYLES = {
  soldier: { dao: 1.15 },                                  // lính: đánh đều tay
  archer:  { dao: 1.5, sam: 0.5, khien: 0.5 },             // cung thủ: chỉ lo bắn
  officer: { khien: 1.7, sam: 1.4, trong: 1.4 },           // đầu lĩnh: thủ chắc, tích hào khí rồi chém một đòn gấp đôi
  lord:    { trong: 1.5, phu: 1.4, dao: 1.1 },             // chủ tướng: gom hào khí, linh khí cho chiêu lớn
  boar:    { dao: 1.6, trong: 1.2, phu: 0.4, khien: 0.5 }, // heo rừng: lao thẳng vào cắn
  tiger:   { trong: 2.2, dao: 1.3, sam: 0.6 },             // hổ: rình đầy hào khí rồi vồ
  snake:   { phu: 1.9, dao: 1.1, khien: 0.6 },             // rắn: tích linh khí ra chiêu
  hoa:     { dao: 1.3, trong: 1.6 },                       // hiệp khách theo hệ (Lôi đài, Thông Thiên Tháp)
  thuy:    { phu: 1.5, sam: 1.5, khien: 1.2 },
  loi:     { phu: 1.4, dao: 1.3 },
};
export function styleOf(look, element) {
  if (look && look.beast) return STYLES[look.beast];
  if (look && look.mon) return (MONS[look.mon] && STYLES[MONS[look.mon].style]) || null;
  return STYLES[look && look.kind] || STYLES[element] || null;
}

// Địch hệ Thủy không phải tinh anh, chủ tướng: có đòn đánh trước, chiêu hồi máu sau
const FOE_THUY = ['thuy_tien', 'hoi_xuan'];
export function makeEnemy({ name, level, element, boss = false, tier = 0, ease = 1, rank = null, look = null, smart = null }) {
  const rk = RANK[rank || (boss ? 'boss' : 'arena')];
  const b = enemyBase(level);
  const hp = Math.round(b.hp * rk.hp * ease);
  const atk = Math.round(b.atk * rk.atk * ease);
  const def = Math.round(b.def * ease);
  const isBoss = rank === 'boss' || boss;
  const pool = CLASSES[element].skills;
  const big = isBoss || rank === 'champ';
  const skills = (element === 'thuy' && !big ? FOE_THUY : pool).slice(0, big ? (level >= 8 ? 3 : 2) : level >= 5 ? 2 : 1);
  return {
    name, level, element, boss: isBoss, rank: rank || (boss ? 'boss' : 'arena'), hp, atk, def, skills, champ: rank === 'champ',
    strong: !!rk.strong, ult: rk.ult || 0, // quái mạnh: Hộ thể cương khí, Vận công rồi tung tuyệt kỹ
    // hồi máu, giáp từ ô và chiêu (battle.js) tính theo sức quân thường trước khi gấp đôi máu: máu dày hơn nhưng hồi không nhiều hơn
    vit: Math.round(b.hp * Math.min(rk.hp, 1) * ease * 0.5),
    crit: 0.05, gaugeTime: rk.gauge, acc: 10 + 2 * level, eva: 8 + 2 * level,
    look: look || { kind: isBoss ? 'lord' : 'soldier', look: level % 8 },
    // quân thường tính được ô rơi; đầu lĩnh, chủ tướng, hiệp khách tính thêm nước đáp của ta
    smart: smart ?? (rk.smart || 1),
    style: styleOf(look || { kind: isBoss ? 'lord' : 'soldier' }, element),
    reward: {
      xp: Math.round((15 + 8 * level) * rk.reward),
      coins: Math.round((15 + 6 * level) * rk.reward),
      stone: rk.stone ? { grade: stoneGrade(tier), chance: rk.stone[0], min: rk.stone[1], max: rk.stone[2] } : null,
      mat: rk.mat ? { grade: matGrade(level), chance: rk.mat[0], min: rk.mat[1], max: rk.mat[2] } : null,
      gear: rk.gear ? { tier: dropTier(level), chance: rk.gear } : null,
    },
    coinTile: 2 + tier,
    xpTile: 1 + Math.floor(tier / 2),
  };
}

// Rương báu trên bản đồ: id 0..2
export function chestReward(tIndex, id) {
  if (id === 0) return { coins: 40 + 25 * tIndex };
  if (id === 1) return { stones: { grade: stoneGrade(tIndex), n: 1 + Math.floor(tIndex / 4) } };
  return { item: tIndex % 2 ? 'ruou' : 'thuoc', coins: 20 + 10 * tIndex };
}

// Lời trên bảng gỗ ở lối vào từng vùng
export const LORE = [
  'Thanh Khê Thôn yên bình lắm, chỉ có tiếng gà gáy và tiếng đệ tử của lão nhân luyện quyền mỗi sáng.',
  'Rừng U Minh sương tím quanh năm. Ai đi lạc sẽ nghe tiếng cười rợn người trong sương.',
  'Hẻm Hồng Thạch có hai cây cầu treo. Ai không nộp tiền mãi lộ thì bị ném xuống vực.',
  'Thành Lạc Thủy giàu nhất vùng. Từ ngày thành chủ theo tà giáo, chợ búa vắng tanh.',
  'Hồ Kinh Lôi rộng mênh mông. Đêm mưa giông, sét đánh xuống mặt hồ sáng như ban ngày.',
  'Đào Hoa Cốc nở hoa bốn mùa. Đừng hít hương hoa quá lâu, nghe nói có độc.',
  'Phái Phi Tuyền luyện kiếm dưới thác. Tiếng thác lớn đến mức không nghe tiếng binh khí.',
  'Rừng trúc này đầy kiếm khí. Lá trúc rơi xuống đều bị chém làm đôi.',
  'Ngàn bậc Thiên Thê, bậc nào cũng có trạm gác. Đi chậm thôi kẻo hụt hơi.',
  'Gió trên cầu băng lạnh thấu xương. Uống ngụm rượu cho ấm người rồi hãy qua.',
  'Tháp Lôi Âm chín tầng, mỗi lần sấm nổ là cả tháp rung lên.',
  'Thiên Ma Điện xây bằng đá đen trên đỉnh tuyết. Người vào đó chưa ai trở ra.',
];

// Biệt hiệu hiệp khách cho Lôi đài
export const ARENA_NAMES = [
  'Hắc Hổ', 'Bạch Hạc', 'Thiết Quyền', 'Độc Nhãn', 'Kim Kê', 'Lão Ngư', 'Thanh Xà',
  'Hồng Liên', 'Phi Ưng', 'Mãng Xà', 'Song Đao', 'Trúc Lâm', 'Cuồng Phong', 'Tiểu Long',
];
// Tiền cược Lôi đài tăng theo cấp: ba mức gấp 1, 2, 5 lần mức nền (cấp 1: 10/20/50 … cấp 100: 310/620/1550)
export const ARENA_MULT = [1, 2, 5];
export const arenaStakes = (level) => ARENA_MULT.map((m) => Math.max(1, Math.round((7.5 + 3 * level) / 10)) * 10 * m);
// Ba đối thủ đấu cược chỉnh theo Lực chiến của ta: yếu hơn thì dễ thắng mà ăn ít, mạnh hơn thì khó thắng mà ăn nhiều.
// k: Lực chiến đối thủ so với ta; pay: tiền lời so với tiền cược khi thắng (tính theo tỉ lệ thắng đo bằng tools/arena.mjs: 64%, 50%, 35%, trung bình lãi dưới 10% tiền cược)
export const ARENA_FOES = [
  { k: 0.85, pay: 0.65, name: 'Dễ' },
  { k: 1, pay: 1.15, name: 'Vừa' },
  { k: 1.18, pay: 2.1, name: 'Khó' },
];
export function arenaFoe({ name, level, element, look, tier }, power, i) {
  const e = makeEnemy({ name, level, element, tier, look });
  const f = Math.max(0.2, Math.min(30, (power * ARENA_FOES[i].k) / foePower(e)));
  e.hp = Math.max(1, Math.round(e.hp * f));
  e.atk = Math.max(1, Math.round(e.atk * f));
  e.vit = Math.max(1, Math.round(e.vit * f));
  e.arena = i;
  return e;
}
export const ARENA_KINDS = ['soldier', 'archer', 'officer'];

// ---- Bảng xếp hạng Lôi đài: 100 hiệp khách cố định, hạng 1 mạnh nhất. Người chơi bắt đầu ngoài bảng (hạng 101). ----
// Hạng r có cấp 2 + (100 - r) (hạng 100 cấp 2, hạng 1 cấp 101 → tính như cấp 100 và mạnh thêm); top 10 mạnh thêm 4% mỗi hạng.
// Được thách đấu hiệp khách xếp trên mình tối đa LADDER_REACH hạng. Thắng thì đổi hạng với họ; thua không mất gì.
export const LADDER_SIZE = 100;
export const LADDER_REACH = 10;
const LADDER_EPITHETS = ['Thiết Thủ', 'Phi Đao', 'Bạch Y', 'Huyết Kiếm', 'Cuồng Sa', 'Lãnh Diện', 'Vô Ảnh', 'Truy Phong', 'Hàn Sương', 'Liệt Dương', 'Bát Tý', 'Song Kiếm', 'Thần Quyền', 'Ngọc Diện', 'Độc Thủ', 'Kim Đao', 'Thanh Y', 'Ma Kiếm', 'Lôi Chưởng', 'Phong Lôi'];
const LADDER_NAMES = ['Hắc Hổ', 'Bạch Hạc', 'Thiết Quyền', 'Độc Nhãn', 'Kim Kê', 'Lão Ngư', 'Thanh Xà', 'Hồng Liên', 'Phi Ưng', 'Mãng Xà', 'Song Đao', 'Trúc Lâm', 'Cuồng Phong', 'Tiểu Long', 'Tuyết Nhạn', 'Hỏa Phượng', 'Lãnh Nguyệt', 'Thạch Sơn', 'Hàn Giang', 'Vân Hạc'];
const LADDER_LOOKS = ['soldier', 'archer', 'officer', 'lord'];
export function ladderLevel(rank) { return 2 + (LADDER_SIZE - rank); }
export function ladderFoe(rank) {
  const r = Math.max(1, Math.min(LADDER_SIZE, rank | 0));
  const level = Math.min(MAX_LEVEL, ladderLevel(r));
  const element = ELEM_ROTATION[(r * 7) % 3];
  const name = `${LADDER_EPITHETS[r % 20]} ${LADDER_NAMES[(Math.floor(r / 20) * 7 + r * 3) % 20]}`; // 100 tên không trùng
  const look = { kind: LADDER_LOOKS[r <= 10 ? 3 : (r * 5) % 3], look: (r * 3) % 8 };
  const e = makeEnemy({ name, level, element, tier: Math.min(11, Math.floor(level / 9)), look, rank: 'ladder' });
  const boost = (r <= 10 ? 1 + 0.04 * (11 - r) : 1) * (ladderLevel(r) > MAX_LEVEL ? 1.05 : 1);
  e.hp = Math.round(e.hp * boost);
  e.atk = Math.round(e.atk * boost);
  e.ladder = r;
  return e;
}
// Thưởng khi lần đầu leo lên một hạng mới: bạc theo cấp đối thủ; các mốc top 50, 20, 10, 3, 1 thưởng thêm
export const LADDER_MILESTONES = { 50: 3000, 20: 10000, 10: 25000, 3: 60000, 1: 150000 };
export function ladderReward(fromRank, toRank) {
  let coins = 0;
  for (let r = Math.min(fromRank, LADDER_SIZE + 1) - 1; r >= toRank; r--) coins += 10 * (15 + 2 * ladderLevel(r));
  for (const [m, v] of Object.entries(LADDER_MILESTONES)) if (toRank <= +m && fromRank > +m) coins += v;
  return coins;
}

// ---- Thông Thiên Tháp: tháp không có đỉnh, mỗi tầng một quân giữ tháp, tầng sau mạnh hơn tầng trước ----
// Tầng n: cấp n + 1 (tới cấp 100). Mỗi 10 tầng có Tháp chủ đánh liên tục như chủ tướng. Từ tầng 100 trở đi cấp dừng ở 100
// nhưng máu, công mỗi tầng tăng thêm 4% (nhân dồn), thủ tăng 2%: không có tầng cuối.
// Phần thưởng chỉ nhận lần đầu vượt tầng: bạc, đá; tầng chia hết cho 5 thêm nguyên liệu; Tháp chủ thêm một món đồ (phẩm như quái tinh anh).
// Tên quân giữ tháp theo hình dạng (người hay thú), đổi luân phiên theo tầng
const TOWER_GUARDS = {
  soldier: ['Hắc Y Vệ', 'Kim Cương Vệ', 'Ngân Thương Vệ', 'Thiết Giáp Vệ'],
  archer: ['Truy Hồn Tiễn', 'Xuyên Vân Tiễn', 'Lạc Nhạn Cung'],
  officer: ['Thanh Phong Khách', 'Âm Phong Khách', 'Bạch Cốt Tán Nhân', 'Huyết Thủ Đao'],
  tiger: ['Huyết Văn Hổ', 'Bạch Ngạch Hổ', 'Hắc Sơn Hổ'],
  snake: ['Độc Mãng', 'Xích Luyện Xà', 'Thanh Lân Xà'],
  boar: ['Thiết Bối Trư', 'Cuồng Sơn Trư'],
};
// Tháp chủ mỗi 10 tầng: người và yêu vương xen nhau, tầng 100 là Hỗn Độn Đế Quân, sau đó lặp lại
const TOWER_LORDS = [
  { name: 'Thủ Tháp Lão Quái' }, { name: 'Thiên Lang Vương', mon: 'lang_vuong' }, { name: 'Vô Diện Tôn Giả' },
  { name: 'Hoàng Tuyền Quỷ Vương', mon: 'hoang_tuyen_quy' }, { name: 'Cửu U Ma Quân' }, { name: 'Băng Hoàng', mon: 'bang_hoang' },
  { name: 'Bắc Minh Kiếm Thánh' }, { name: 'Hư Không Thần Long', mon: 'hu_khong_thu' }, { name: 'Thái Cổ Ma Thần', mon: 'thai_co_ma_than' },
  { name: 'Hỗn Độn Đế Quân', mon: 'hon_don_de_quan' },
];
const TOWER_LOOKS = [
  { kind: 'soldier' }, { mon: 'soi_yeu' }, { kind: 'archer' }, { mon: 'u_hon' }, { beast: 'tiger' }, { mon: 'xuong_giap' }, { kind: 'officer' },
  { mon: 'hau_yeu' }, { mon: 'hac_thi' }, { beast: 'snake' }, { mon: 'bang_yeu' }, { mon: 'hu_anh' }, { kind: 'soldier' }, { mon: 'hon_don_linh' },
  { mon: 'ma_vien' }, { kind: 'archer' }, { mon: 'huyet_lang' }, { mon: 'ma_thi' }, { kind: 'officer' }, { mon: 'moc_yeu' }, { mon: 'hon_don_thu' },
  { beast: 'boar' }, { mon: 'xa_yeu' }, { mon: 'bang_xa' }, { mon: 'hu_xa' }, { mon: 'moc_linh' }, { mon: 'huyet_ma' },
];
export const towerLevel = (floor) => Math.min(MAX_LEVEL, floor + 1);
export const isTowerLord = (floor) => floor % 10 === 0;
// Sức quân giữ tháp so với quân chuẩn: vài tầng đầu nhẹ tay như làng tân thủ
export const towerEase = (n) => (n < 9 ? 0.55 + 0.05 * n : 1);
export function towerFoe(floor) {
  const n = Math.max(1, floor | 0);
  const level = towerLevel(n);
  const lord = isTowerLord(n);
  const tl = lord && TOWER_LORDS[(n / 10 - 1) % TOWER_LORDS.length];
  const base = lord ? (tl.mon ? { mon: tl.mon } : { kind: 'lord', look: (n / 10) % 8 }) : { ...TOWER_LOOKS[n % TOWER_LOOKS.length] };
  if (base.kind && !lord) base.look = (n * 5) % 8;
  const mon = base.mon && MONS[base.mon];
  const element = (mon && mon.el) || ELEM_ROTATION[(n * 2) % 3];
  const names = mon ? [mon.name] : TOWER_GUARDS[base.beast || base.kind];
  const name = lord ? tl.name : names[Math.floor(n / TOWER_LOOKS.length) % names.length];
  const ease = towerEase(n);
  const e = makeEnemy({ name, level, element, tier: Math.min(11, Math.floor(level / 9)), look: base, rank: lord ? 'boss' : 'tower', ease });
  const over = Math.max(0, n - 99);
  if (over) {
    e.hp = Math.round(e.hp * 1.04 ** over);
    e.atk = Math.round(e.atk * 1.04 ** over);
    e.def = Math.round(e.def * 1.02 ** over);
  }
  e.floor = n;
  return e;
}
export function towerReward(floor) {
  const n = Math.max(1, floor | 0);
  const level = towerLevel(n);
  const lord = isTowerLord(n);
  const grade = Math.min(MAX_STONE, 1 + Math.floor((n - 1) / 10));
  return {
    coins: Math.round((40 + 12 * level + 4 * Math.max(0, n - 99)) * (lord ? 4 : 1)),
    stones: { grade, n: (lord ? 4 : 1) + Math.floor(Math.max(0, n - 100) / 20) },
    mats: n % 5 === 0 ? { grade: matGrade(level), n: lord ? 6 : 3 } : null,
    gear: lord ? { tier: dropTier(level) } : null,
  };
}
