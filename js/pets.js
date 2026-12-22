// Linh thú đồng hành: mang một con, cứ vài nước đi của ta nó ra đòn một lần, tính khắc hệ theo hệ của nó. Không đụng DOM.
import { TERRITORIES } from './data.js';

// need: số vùng đã dẹp yên để nhận; every: mấy nước đi thì ra đòn; dmg: hệ số theo công của ta.
// burn: thiêu đốt [hệ số, số lượt]; heal, armor: phần sinh lực tối đa; energy: linh khí cho ta; crit: tỉ lệ chí mạng riêng
export const PETS = {
  hoa_ly: { name: 'Hỏa Ly', el: 'hoa', need: 2, every: 3, dmg: 0.45, burn: [0.12, 2], act: 'Phun lửa', desc: 'Cáo ba đuôi. Cứ 3 nước đi phun lửa một lần, địch bị bỏng.' },
  bang_tho: { name: 'Băng Thỏ', el: 'thuy', need: 3, every: 3, dmg: 0.35, heal: 0.02, act: 'Băng châm', desc: 'Thỏ tuyết. Cứ 3 nước đi phóng băng một lần, hồi máu cho bạn.' },
  loi_ung: { name: 'Lôi Ưng', el: 'loi', need: 4, every: 3, dmg: 0.45, energy: 2, act: 'Lôi kích', desc: 'Chim ưng sấm. Cứ 3 nước đi bổ xuống một lần, tích thêm linh khí cho bạn.' },
  xich_ho: { name: 'Xích Hổ', el: 'hoa', need: 6, every: 5, dmg: 1.25, act: 'Hổ vồ', desc: 'Hổ con đuôi lửa. Chậm mà nặng: cứ 5 nước đi vồ một đòn thật đau.' },
  huyen_quy: { name: 'Huyền Quy', el: 'thuy', need: 8, every: 3, dmg: 0.25, armor: 0.03, act: 'Thủy giáp', desc: 'Rùa đen. Cứ 3 nước đi húc nhẹ một cái và dựng giáp cho bạn.' },
  tu_long: { name: 'Tử Điện Long', el: 'loi', need: 10, every: 3, dmg: 0.5, crit: 0.35, act: 'Tử lôi', desc: 'Rồng con sấm tím. Cứ 3 nước đi phóng sét một lần, rất hay chí mạng.' },
};
export const PET_IDS = Object.keys(PETS);
// Thân mật: thắng trận khi mang theo thì tăng. PET_XP[n]: điểm để lên cấp n + 1
export const PET_XP = [0, 10, 30, 65, 120, 200, 310, 450, 630, 850];
export const PET_MAX = PET_XP.length;
export const PET_STEP = 0.07; // mỗi cấp thân mật mọi tác dụng mạnh thêm 7%
const conquered = (s) => TERRITORIES.filter((t) => (s.progress[t.id] || 0) >= 3).length;
export const petUnlocked = (s, id) => conquered(s) >= PETS[id].need;
export function petLevel(s, id) {
  const xp = (s.pet && s.pet.xp && s.pet.xp[id]) || 0;
  let n = 1;
  while (n < PET_MAX && xp >= PET_XP[n]) n++;
  return n;
}
export function petProgress(s, id) {
  const n = petLevel(s, id);
  const xp = (s.pet && s.pet.xp && s.pet.xp[id]) || 0;
  if (n >= PET_MAX) return { n, max: true, pct: 100, left: 0 };
  return { n, max: false, pct: ((xp - PET_XP[n - 1]) / (PET_XP[n] - PET_XP[n - 1])) * 100, left: PET_XP[n] - xp };
}
export function setPet(s, id) {
  if (id && (!PETS[id] || !petUnlocked(s, id))) return { ok: false, reason: 'Chưa nhận được linh thú này' };
  s.pet = { on: id || null, xp: (s.pet && s.pet.xp) || {} };
  s.updated = Date.now();
  return { ok: true };
}
// Số liệu đưa vào Battle; không mang con nào thì null
export function petSpec(s) {
  const id = s.pet && s.pet.on;
  if (!id || !PETS[id] || !petUnlocked(s, id)) return null;
  const p = PETS[id];
  const k = 1 + PET_STEP * (petLevel(s, id) - 1);
  return {
    id, name: p.name, act: p.act, element: p.el, every: p.every, dmg: p.dmg * k, crit: p.crit || 0,
    burn: p.burn ? [p.burn[0] * k, p.burn[1]] : null, heal: (p.heal || 0) * k, armor: (p.armor || 0) * k, energy: (p.energy || 0) * k,
  };
}
// Thắng trận: con đang mang thân thêm. Trả về cấp mới nếu vừa lên cấp
export function petGain(s, n = 1) {
  const id = s.pet && s.pet.on;
  if (!id || !PETS[id]) return 0;
  const before = petLevel(s, id);
  s.pet.xp[id] = Math.min(PET_XP[PET_MAX - 1], (s.pet.xp[id] || 0) + n);
  const after = petLevel(s, id);
  return after > before ? after : 0;
}
export function cleanPet(raw) {
  const xp = {};
  for (const id of PET_IDS) { const v = Math.floor(+(raw && raw.xp && raw.xp[id])); if (v > 0) xp[id] = Math.min(PET_XP[PET_MAX - 1], v); }
  return { on: raw && PETS[raw.on] ? raw.on : null, xp };
}
