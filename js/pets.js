// Linh thú đồng hành: mang một con, cứ vài nước đi của ta nó ra đòn một lần, tính khắc hệ theo hệ của nó. Không đụng DOM.
// Bốn bậc: thú thường tự theo khi dẹp yên đủ vùng; thú hiếm, sử thi, thần thú chỉ nở từ trứng.
// Nâng cấp bằng Linh Đan (hoặc đánh thắng nhiều trận), tăng sao bằng Thú Hồn. Nở trùng con đã có thì đổi thành Thú Hồn.
import { TERRITORIES } from './data.js';

export const PET_RANKS = ['Thú thường', 'Thú hiếm', 'Thú sử thi', 'Thần thú']; // q: 0..3, màu như phẩm trang bị
// way: cách đi theo nhân vật (petWalk.js); need: số vùng đã dẹp yên để nhận (thú thường); every: mấy nước đi thì ra đòn; dmg: hệ số theo công của ta.
// rush: lao tới đánh (không thì bắn từ xa). burn: thiêu đốt [hệ số, số lượt]; heal, armor: phần sinh lực tối đa; energy: linh khí cho ta; crit: tỉ lệ chí mạng riêng;
// cleanse: giải bỏng, độc; stun: tỉ lệ đóng băng địch; revive: mỗi trận một lần đỡ ta dậy với chừng này sinh lực.
// aura: hộ chủ, cộng thẳng vào chỉ số của ta khi mang theo (atk, hp: phần trăm; crit: tỉ lệ chí mạng; luck: thêm bạc và kinh nghiệm)
export const PETS = {
  hoa_ly: { q: 0, name: 'Hỏa Ly', el: 'hoa', way: 'run', need: 2, every: 3, dmg: 0.45, burn: [0.12, 2], act: 'Phun lửa', desc: 'Cáo ba đuôi. Phun lửa làm địch bị bỏng.' },
  bang_tho: { q: 0, name: 'Băng Thỏ', el: 'thuy', way: 'hop', need: 3, every: 3, dmg: 0.35, heal: 0.02, act: 'Băng châm', desc: 'Thỏ tuyết. Phóng băng và hồi máu cho bạn.' },
  loi_ung: { q: 0, name: 'Lôi Ưng', el: 'loi', way: 'fly', rush: true, need: 4, every: 3, dmg: 0.45, energy: 2, act: 'Lôi kích', desc: 'Chim ưng sấm. Bổ xuống một đòn, tích thêm linh khí cho bạn.' },
  xich_ho: { q: 0, name: 'Xích Hổ', el: 'hoa', way: 'run', rush: true, need: 6, every: 5, dmg: 1.4, act: 'Hổ vồ', desc: 'Hổ con đuôi lửa. Chậm mà nặng, vồ một đòn thật đau.' },
  huyen_quy: { q: 0, name: 'Huyền Quy', el: 'thuy', way: 'swim', rush: true, need: 8, every: 3, dmg: 0.25, armor: 0.03, act: 'Thủy giáp', desc: 'Rùa đen. Húc nhẹ một cái và dựng giáp cho bạn.' },
  tu_long: { q: 0, name: 'Tử Điện Long', el: 'loi', way: 'cloud', need: 10, every: 3, dmg: 0.62, crit: 0.35, act: 'Tử lôi', desc: 'Rồng con sấm tím. Phóng sét, rất hay chí mạng.' },

  diem_cau: { q: 1, name: 'Xích Diễm Câu', el: 'hoa', way: 'run', rush: true, every: 3, dmg: 0.65, burn: [0.16, 2], aura: { atk: 0.03 }, act: 'Hỏa đề', desc: 'Ngựa lửa. Tung vó lửa, địch bị bỏng.' },
  tuyet_lang: { q: 1, name: 'Tuyết Lang', el: 'thuy', way: 'run', rush: true, every: 3, dmg: 0.42, heal: 0.008, armor: 0.012, aura: { hp: 0.04 }, act: 'Tuyết nha', desc: 'Sói tuyết. Cắn một nhát băng, vừa hồi máu vừa dựng giáp cho bạn.' },
  kim_hau: { q: 1, name: 'Kim Hầu', el: 'loi', way: 'hop', rush: true, every: 3, dmg: 0.7, crit: 0.3, energy: 1, aura: { crit: 0.015 }, act: 'Kim côn', desc: 'Khỉ vàng. Giáng gậy sấm, hay chí mạng, thêm chút linh khí cho bạn.' },

  kim_o: { q: 2, name: 'Kim Ô', el: 'hoa', way: 'fly', every: 3, dmg: 0.95, burn: [0.22, 3], aura: { atk: 0.05 }, act: 'Nhật viêm', desc: 'Quạ vàng ba chân của mặt trời. Lửa cháy rất lâu mới tắt.' },
  bach_loc: { q: 2, name: 'Bạch Lộc', el: 'thuy', way: 'run', every: 3, dmg: 0.45, heal: 0.012, armor: 0.012, cleanse: true, aura: { hp: 0.07 }, act: 'Linh tuyền', desc: 'Hươu trắng sừng băng. Hồi máu, dựng giáp và giải sạch bỏng, độc cho bạn.' },
  dien_bao: { q: 2, name: 'Ảnh Điện Báo', el: 'loi', way: 'run', rush: true, every: 2, dmg: 0.58, crit: 0.3, energy: 1, aura: { crit: 0.025 }, act: 'Thiểm điện', desc: 'Báo sấm. Nhanh như chớp, ra đòn dày hơn mọi con khác.' },

  phuong_hoang: { q: 3, name: 'Phượng Hoàng', el: 'hoa', way: 'fly', rush: true, every: 3, dmg: 1, burn: [0.26, 3], revive: 0.2, aura: { atk: 0.08 }, act: 'Phượng vũ', gift: ['Niết Bàn', 'mỗi trận một lần, bạn bị đánh gục thì Phượng Hoàng đỡ dậy với 20% sinh lực'], desc: 'Chúa muôn chim, sống lại từ tro tàn.' },
  cuu_vi: { q: 3, name: 'Cửu Vĩ Hồ', el: 'thuy', way: 'run', every: 3, dmg: 0.85, heal: 0.015, armor: 0.012, stun: 0.2, aura: { hp: 0.1 }, act: 'Băng mị', gift: ['Băng Hồn', 'mỗi lần ra đòn có 20% đóng băng địch'], desc: 'Hồ ly chín đuôi. Hồi máu, dựng giáp cho bạn và làm địch đóng băng.' },
  ky_lan: { q: 3, name: 'Kỳ Lân', el: 'loi', way: 'cloud', every: 3, dmg: 1.45, crit: 0.4, energy: 2, aura: { crit: 0.03, luck: 0.2 }, act: 'Lân lôi', gift: ['Cát Tường', 'thêm 20% bạc và kinh nghiệm sau mỗi trận'], desc: 'Thú lành mang điềm may, giẫm mây mà đi.' },
};
export const PET_IDS = Object.keys(PETS);
export const petsOfRank = (q) => PET_IDS.filter((id) => PETS[id].q === q);

// ---- Cấp: thắng trận khi mang theo thì được chút kinh nghiệm, cho ăn Linh Đan được nhiều hơn. PET_XP[n]: điểm để lên cấp n + 1 ----
export const PET_BASE_MAX = 10;    // cấp tối đa khi chưa có sao
export const PET_STAR_MAX = 5;
export const PET_STAR_LEVELS = 4;  // mỗi sao mở thêm chừng này cấp
export const PET_XP = [0, 10, 30, 65, 120, 200, 310, 450, 630, 850];
while (PET_XP.length < PET_BASE_MAX + PET_STAR_MAX * PET_STAR_LEVELS) PET_XP.push(PET_XP[PET_XP.length - 1] + 200 + 50 * (PET_XP.length - 9));
export const PET_MAX = PET_XP.length;
export const PET_STEP = 0.07;      // cấp 2 đến 10: mỗi cấp mọi tác dụng mạnh thêm 7%
export const PET_STEP2 = 0.02;     // từ cấp 11: mỗi cấp thêm 2%
export const PET_STAR_STEP = 0.06; // mỗi sao đòn mạnh thêm 6%, hộ chủ mạnh thêm 20%
export const DAN_XP = 10;          // một viên Linh Đan
export const STAR_COST = [[10, 25, 50, 90, 150], [15, 40, 75, 135, 225], [25, 60, 125, 225, 375], [40, 100, 200, 360, 600]]; // Thú Hồn để lên sao 1..5, theo bậc
export const DUP_HON = [5, 25, 100, 500]; // nở trùng con đã có: đổi thành Thú Hồn

const conquered = (s) => TERRITORIES.filter((t) => (s.progress[t.id] || 0) >= 3).length;
const has = (s, id) => Array.isArray(s.pet && s.pet.own) && s.pet.own.includes(id);
export const petUnlocked = (s, id) => (PETS[id].q ? has(s, id) : conquered(s) >= PETS[id].need);
export const petStar = (s, id) => Math.max(0, Math.min(PET_STAR_MAX, (s.pet && s.pet.star && s.pet.star[id]) || 0));
export const petCap = (s, id) => PET_BASE_MAX + PET_STAR_LEVELS * petStar(s, id);
export function petLevel(s, id) {
  const xp = (s.pet && s.pet.xp && s.pet.xp[id]) || 0;
  const cap = petCap(s, id);
  let n = 1;
  while (n < cap && xp >= PET_XP[n]) n++;
  return n;
}
export function petProgress(s, id) {
  const n = petLevel(s, id);
  const cap = petCap(s, id);
  const xp = (s.pet && s.pet.xp && s.pet.xp[id]) || 0;
  if (n >= cap) return { n, cap, max: true, pct: 100, left: 0 };
  return { n, cap, max: false, pct: ((xp - PET_XP[n - 1]) / (PET_XP[n] - PET_XP[n - 1])) * 100, left: PET_XP[n] - xp };
}
export function setPet(s, id) {
  if (id && (!PETS[id] || !petUnlocked(s, id))) return { ok: false, reason: 'Chưa có linh thú này' };
  s.pet.on = id || null;
  s.updated = Date.now();
  return { ok: true };
}
// Số liệu một con ở cấp n, sao st: đưa vào Battle, và để hiện ở bảng linh thú
export function petStats(id, n = 1, st = 0) {
  const p = PETS[id];
  const base = 1 + PET_STEP * Math.min(n - 1, PET_BASE_MAX - 1);
  const k = (base + PET_STEP2 * Math.max(0, n - PET_BASE_MAX)) * (1 + PET_STAR_STEP * st);
  const soft = 1 + (k - 1) * 0.6; // hồi máu, giáp lên chậm hơn để không thành bất tử
  const w = 1 + 0.2 * st;
  const aura = {};
  for (const [a, v] of Object.entries(p.aura || {})) aura[a] = a === 'luck' ? v : v * w;
  return {
    id, name: p.name, act: p.act, element: p.el, q: p.q, every: Math.max(1, p.every - (st >= PET_STAR_MAX ? 1 : 0)), dmg: p.dmg * k, crit: p.crit || 0,
    burn: p.burn ? [p.burn[0] * k, p.burn[1]] : null, heal: (p.heal || 0) * soft, armor: (p.armor || 0) * soft, energy: (p.energy || 0) * base,
    cleanse: !!p.cleanse, stun: p.stun || 0, revive: p.revive || 0, aura,
  };
}
// Con đang mang; không mang con nào thì null
export function petSpec(s) {
  const id = s.pet && s.pet.on;
  if (!id || !PETS[id] || !petUnlocked(s, id)) return null;
  return petStats(id, petLevel(s, id), petStar(s, id));
}
const NO_AURA = Object.freeze({});
export function petAura(s) {
  const p = petSpec(s);
  return p ? p.aura : NO_AURA;
}
// Đòn của linh thú không nằm trong chỉ số nên Lực chiến nhân thêm phần đo được bằng máy đánh: ba hệ đánh chủ tướng vùng 12,
// so sức nhân vật cần có để thắng một nửa số trận khi mang và khi không mang. Đo được (cấp 10 chưa sao → cấp 30 đủ 5 sao):
// thú thường 15% → 29%, hiếm 20% → 39%, sử thi 27% → 56%, thần thú 42% → 70%. Hộ chủ đã tính sẵn trong chỉ số.
const PET_SHARE = [0.1, 0.14, 0.185, 0.28];
export function petShare(id, n, st) {
  const p = PETS[id];
  const now = petStats(id, n, st);
  return PET_SHARE[p.q] * ((now.dmg / p.dmg) * Math.min(1.5, p.every / now.every)) ** 0.7;
}
export function petPower(s) {
  const id = s.pet && s.pet.on;
  return id && PETS[id] && petUnlocked(s, id) ? 1 + petShare(id, petLevel(s, id), petStar(s, id)) : 1;
}
function addPetXp(s, id, n) {
  const before = petLevel(s, id);
  s.pet.xp[id] = Math.min(PET_XP[petCap(s, id) - 1], (s.pet.xp[id] || 0) + n);
  const after = petLevel(s, id);
  return after > before ? after : 0;
}
// Thắng trận: con đang mang được thêm kinh nghiệm. Trả về cấp mới nếu vừa lên cấp
export function petGain(s, n = 1) {
  const id = s.pet && s.pet.on;
  if (!id || !PETS[id]) return 0;
  return addPetXp(s, id, n);
}

// ---- Cho ăn Linh Đan ----
// Số viên cần để lên thêm `levels` cấp (không vượt cấp tối đa của số sao hiện có)
export function danNeed(s, id, levels = 1) {
  const to = Math.min(petCap(s, id), petLevel(s, id) + levels);
  return Math.max(0, Math.ceil((PET_XP[to - 1] - (s.pet.xp[id] || 0)) / DAN_XP));
}
export function feedPet(s, id, n) {
  if (!PETS[id] || !petUnlocked(s, id)) return { ok: false, reason: 'Chưa có linh thú này' };
  if (petLevel(s, id) >= petCap(s, id)) return { ok: false, reason: petStar(s, id) < PET_STAR_MAX ? 'Đã kịch cấp, tăng sao để nuôi tiếp' : 'Đã đạt cấp tối đa' };
  const use = Math.min(n | 0, s.pet.dan, danNeed(s, id, PET_MAX));
  if (use < 1) return { ok: false, reason: 'Hết Linh Đan' };
  s.pet.dan -= use;
  const up = addPetXp(s, id, use * DAN_XP);
  s.updated = Date.now();
  return { ok: true, used: use, up };
}
// ---- Tăng sao bằng Thú Hồn ----
export const starCost = (id, st) => (st >= PET_STAR_MAX ? 0 : STAR_COST[PETS[id].q][st]);
export function starUp(s, id) {
  if (!PETS[id] || !petUnlocked(s, id)) return { ok: false, reason: 'Chưa có linh thú này' };
  const st = petStar(s, id);
  if (st >= PET_STAR_MAX) return { ok: false, reason: `Đã đủ ${PET_STAR_MAX} sao` };
  const cost = starCost(id, st);
  if (s.pet.hon < cost) return { ok: false, reason: `Thiếu ${cost - s.pet.hon} Thú Hồn` };
  s.pet.hon -= cost;
  s.pet.star[id] = st + 1;
  s.updated = Date.now();
  return { ok: true, star: st + 1, cost };
}

// ---- Trứng ----
// odds: % ra từng bậc; luck: điểm cơ duyên mỗi quả. Đủ LUCK_MAX điểm mà chưa gặp thần thú thì quả kế tiếp chắc chắn ra thần thú.
export const EGGS = {
  linh: { name: 'Trứng Linh Thú', icon: 'trung_linh', odds: [88.9, 10, 1, 0.1], luck: 1 },
  than: { name: 'Trứng Thần Thú', icon: 'trung_than', odds: [50, 39, 10, 1], luck: 10 },
};
export const EGG_KEYS = Object.keys(EGGS);
export const LUCK_MAX = 500;
export const canHatch = (s) => petsOfRank(0).some((id) => petUnlocked(s, id)); // có linh thú đầu tiên rồi mới biết ấp trứng
export const eggCount = (s) => EGG_KEYS.reduce((a, k) => a + (s.pet.egg[k] || 0), 0);
// Ấp một quả. Trả về { ok, id, q, fresh: con mới, hon: Thú Hồn nhận khi trùng, sure: nhờ đầy cơ duyên }
export function hatch(s, kind, rng) {
  const e = EGGS[kind];
  if (!e || !(s.pet.egg[kind] > 0)) return { ok: false, reason: 'Không còn trứng này' };
  if (!canHatch(s)) return { ok: false, reason: `Dẹp yên ${PETS.hoa_ly.need} vùng, có linh thú đầu tiên rồi mới ấp được trứng` };
  s.pet.egg[kind]--;
  s.pet.luck += e.luck;
  let q = 0;
  let x = rng() * 100;
  for (let i = 3; i > 0; i--) { if (x < e.odds[i]) { q = i; break; } x -= e.odds[i]; }
  const sure = s.pet.luck >= LUCK_MAX && q < 3;
  if (sure) q = 3;
  if (!s.pet.hatched) q = Math.max(1, q); // quả đầu tiên trong đời luôn ra ít nhất thú hiếm
  s.pet.hatched++;
  if (q === 3) s.pet.luck = 0;
  const pool = petsOfRank(q).filter((id) => q > 0 || petUnlocked(s, id)); // thú thường: chỉ con đã theo mình
  const id = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  const fresh = !petUnlocked(s, id);
  const hon = fresh ? 0 : DUP_HON[q];
  if (fresh) s.pet.own.push(id);
  s.pet.hon += hon;
  s.updated = Date.now();
  return { ok: true, id, q, fresh, hon, sure };
}

// ---- Rơi ra từ đâu ----
// rank: quân thường, tinh anh, phó tướng, chủ tướng. dan, hon: [tỉ lệ, ít nhất, nhiều nhất]; linh, than: tỉ lệ rơi trứng.
export const PET_DROPS = {
  normal: { dan: [0.1, 1, 1] },
  champ: { dan: [1, 1, 2], hon: [0.3, 1, 1] },
  elite: { dan: [1, 1, 2] },
  boss: { dan: [1, 2, 4], hon: [1, 1, 2], linh: 0.25 },
};
export const PET_DROPS_HARD = {
  normal: { dan: [0.15, 1, 2] },
  champ: { dan: [1, 2, 3], hon: [0.6, 1, 2] },
  elite: { dan: [1, 2, 3], hon: [0.3, 1, 1] },
  boss: { dan: [1, 4, 6], hon: [1, 3, 5], linh: 0.4, than: 0.06 },
};
export const GOLD_EGG = 0.2;       // rương vàng có 20% kèm một Trứng Linh Thú
// Tháp chủ (mỗi 10 tầng, lần đầu vượt): một Trứng Linh Thú; mỗi 50 tầng thì là Trứng Thần Thú
export const towerEgg = (floor) => (floor % 50 === 0 ? 'than' : floor % 10 === 0 ? 'linh' : null);
// Bảng xếp hạng: lần đầu lọt vào các mốc này thì được trứng
export const LADDER_EGGS = { 50: 'linh', 10: 'than', 1: 'than' };
export function ladderEggs(from, to) {
  const out = { linh: 0, than: 0 };
  for (const [m, k] of Object.entries(LADDER_EGGS)) if (to <= +m && from > +m) out[k]++;
  return out;
}
export function addEgg(s, kind, n = 1) { s.pet.egg[kind] = (s.pet.egg[kind] || 0) + n; }
// Thưởng linh thú của một trận thắng trên bản đồ. first: lần đầu dẹp yên vùng (chắc chắn một trứng). Trả về { dan, hon, egg: { linh, than } } hoặc null
export function petLoot(s, rank, hard, first, rng) {
  const t = (hard ? PET_DROPS_HARD : PET_DROPS)[rank];
  if (!t) return null;
  const roll = (d) => (d && rng() < d[0] ? d[1] + Math.floor(rng() * (d[2] - d[1] + 1)) : 0);
  const out = { dan: roll(t.dan), hon: roll(t.hon), egg: { linh: t.linh && rng() < t.linh ? 1 : 0, than: t.than && rng() < t.than ? 1 : 0 } };
  if (first) out.egg[hard ? 'than' : 'linh']++;
  if (!out.dan && !out.hon && !out.egg.linh && !out.egg.than) return null;
  givePetLoot(s, out);
  return out;
}
export function givePetLoot(s, o) {
  s.pet.dan += o.dan || 0;
  s.pet.hon += o.hon || 0;
  for (const k of EGG_KEYS) if (o.egg && o.egg[k]) addEgg(s, k, o.egg[k]);
}

// ---- Bản lưu ----
export const newPets = () => ({
  on: null, xp: {},               // con đang mang; kinh nghiệm từng con
  own: [], star: {},              // thú hiếm trở lên đã nở; số sao từng con
  egg: { linh: 0, than: 0 }, dan: 0, hon: 0, // trứng, Linh Đan, Thú Hồn
  luck: 0, hatched: 0,            // điểm cơ duyên; số trứng đã ấp
});
export function cleanPet(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const cnt = (v) => Math.max(0, Math.floor(+v) || 0);
  const out = newPets();
  if (Array.isArray(r.own)) out.own = PET_IDS.filter((id) => PETS[id].q > 0 && r.own.includes(id));
  for (const id of PET_IDS) {
    if (PETS[id].q && !out.own.includes(id)) continue;
    const st = Math.min(PET_STAR_MAX, cnt(r.star && r.star[id]));
    if (st) out.star[id] = st;
    const v = Math.min(PET_XP[PET_BASE_MAX + PET_STAR_LEVELS * st - 1], cnt(r.xp && r.xp[id]));
    if (v) out.xp[id] = v;
  }
  if (typeof r.on === 'string' && PETS[r.on] && (!PETS[r.on].q || out.own.includes(r.on))) out.on = r.on;
  for (const k of EGG_KEYS) out.egg[k] = cnt(r.egg && r.egg[k]);
  out.dan = cnt(r.dan);
  out.hon = cnt(r.hon);
  out.luck = Math.min(LUCK_MAX, cnt(r.luck));
  out.hatched = cnt(r.hatched);
  if (r.gift && typeof r.gift === 'object') out.gift = { linh: cnt(r.gift.linh), than: cnt(r.gift.than) };
  return out;
}
// Bản lưu từ trước khi có trứng: bù trứng cho các chủ tướng, tháp chủ đã hạ. gift giữ lại để báo một lần lúc vào game.
export function oldBossGift(zones, hards, floors, rank) {
  const than = Math.floor(floors / 50);
  const lad = ladderEggs(Infinity, rank);
  return { linh: zones + Math.floor(floors / 10) - than + lad.linh, than: hards + than + lad.than };
}
