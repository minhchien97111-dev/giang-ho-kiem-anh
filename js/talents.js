// Nhánh kỹ năng: cấp 15, 30, 50, 75 mỗi mốc chọn một trong hai hướng. Không đụng DOM.
// Mỗi nhánh: sk: chỉnh một chiêu ({ id: { trường: giá trị mới } }, trường như SKILLS trong data.js), passive: nội tại cộng thêm.
import { CLASSES, SKILLS } from './data.js';

export const TALENT_LEVELS = [15, 30, 50, 75];
export const TALENTS = {
  hoa: {
    15: {
      a: { name: 'Bạo Viêm', desc: 'Liệt Hỏa Trảm chém 400% công (thay vì 300%).', sk: { liet_hoa: { dmg: 4 } } },
      b: { name: 'Huyết Đao', desc: 'Liệt Hỏa Trảm hút lại 20% sát thương gây ra thành sinh lực.', sk: { liet_hoa: { leech: 0.2 } } },
    },
    30: {
      a: { name: 'Liệu Nguyên', desc: 'Thiêu Thành thiêu đốt 150% công mỗi lượt (thay vì 90%).', sk: { thieu_thanh: { dot: { kind: 'burn', mult: 1.5, turns: 3 } } } },
      b: { name: 'Phá Giáp', desc: 'Thiêu Thành chém 200% công (thay vì 130%), địch lộ sơ hở thêm 1 lần ra tay.', sk: { thieu_thanh: { dmg: 2, vulnPlus: 1 } } },
    },
    50: {
      a: { name: 'Long Nộ', desc: 'Hỏa Long Phá đánh 640% công (thay vì 500%).', sk: { hoa_long: { dmg: 6.4 } } },
      b: { name: 'Long Tức', desc: 'Hỏa Long Phá đánh trúng thì hoàn lại 1 vạch linh khí.', sk: { hoa_long: { refund: 12 } } },
    },
    75: {
      a: { name: 'Đao Ý', desc: 'Ô kiếm chém mạnh thêm 18%.', passive: { daoBonus: 0.18 } },
      b: { name: 'Bất Khuất', desc: 'Mỗi trận một lần: bị đánh gục thì đứng dậy với 20% sinh lực.', passive: { revive: 0.2 } },
    },
  },
  thuy: {
    15: {
      a: { name: 'Cam Lộ', desc: 'Hồi Xuân hồi 17% sinh lực (thay vì 10%).', sk: { hoi_xuan: { heal: 0.17 } } },
      b: { name: 'Thủy Kiếm', desc: 'Hồi Xuân bắn thêm một mũi nước 140% công.', sk: { hoi_xuan: { dmg: 1.4 } } },
    },
    30: {
      a: { name: 'Hậu Thủy', desc: 'Thủy Thuẫn cho giáp 20% sinh lực (thay vì 12%).', sk: { thuy_thuan: { armor: 0.2 } } },
      b: { name: 'Phản Lãng', desc: 'Giáp của Thủy Thuẫn đỡ được bao nhiêu thì dội lại địch 45% bấy nhiêu.', sk: { thuy_thuan: { thorn: 0.45 } } },
    },
    50: {
      a: { name: 'Hàn Sương', desc: 'Băng Phong chém 280% công (thay vì 180%).', sk: { bang_phong: { dmg: 2.8 } } },
      b: { name: 'Băng Giáp', desc: 'Băng Phong cho thêm giáp 8% sinh lực.', sk: { bang_phong: { armor: 0.08 } } },
    },
    75: {
      a: { name: 'Tụ Linh', desc: 'Ăn ô linh phù được thêm 25% linh khí.', passive: { energyBonus: 0.25 } },
      b: { name: 'Trường Lưu', desc: 'Mỗi nước đi hồi 0,7% sinh lực.', passive: { regen: 0.007 } },
    },
  },
  loi: {
    15: {
      a: { name: 'Lôi Động', desc: 'Lôi Kích chém 360% công (thay vì 280%).', sk: { loi_kich: { dmg: 3.6 } } },
      b: { name: 'Lôi Nhãn', desc: 'Lôi Kích thêm 25% tỉ lệ chí mạng.', sk: { loi_kich: { critPlus: 0.25 } } },
    },
    30: {
      a: { name: 'Cuồng Lôi', desc: 'Thiên Lôi Ấn đánh 300% công (thay vì 220%).', sk: { loi_an: { dmg: 3 } } },
      b: { name: 'Đoạt Khí', desc: 'Thiên Lôi Ấn hút 1 vạch linh khí của địch.', sk: { loi_an: { drain: 12 } } },
    },
    50: {
      a: { name: 'Lôi Phạt', desc: 'Vạn Lôi Phá đánh 570% công (thay vì 480%).', sk: { van_loi: { dmg: 5.7 } } },
      b: { name: 'Lôi Hồn', desc: 'Vạn Lôi Phá xong được 6 điểm hào khí.', sk: { van_loi: { gainMorale: 6 } } },
    },
    75: {
      a: { name: 'Kinh Lôi', desc: 'Đòn chí mạng mạnh thêm 25%.', passive: { critDmg: 0.25 } },
      b: { name: 'Phong Ảnh', desc: 'Thêm 8% né tránh (đòn kiếm và chiêu 1 vạch).', passive: { evade: 0.08 } },
    },
  },
};

// Nhánh đang chọn ở một mốc ('a' | 'b' | null); chưa đủ cấp thì coi như chưa chọn
export const talentAt = (s, lv) => (s.level >= lv && s.talents && (s.talents[lv] === 'a' || s.talents[lv] === 'b') ? s.talents[lv] : null);
const chosen = (s) => TALENT_LEVELS.map((lv) => { const k = talentAt(s, lv); return k && TALENTS[s.classId][lv][k]; }).filter(Boolean);
// Số mốc đã đủ cấp mà chưa chọn
export const talentsOpen = (s) => TALENT_LEVELS.filter((lv) => s.level >= lv && !talentAt(s, lv)).length;
// Chọn lần đầu miễn phí, đổi sang nhánh kia tốn bạc theo cấp
export const talentCost = (s) => 100 * s.level;
export function pickTalent(s, lv, k) {
  if (!TALENT_LEVELS.includes(lv) || (k !== 'a' && k !== 'b')) return { ok: false, reason: 'Không có nhánh này' };
  if (s.level < lv) return { ok: false, reason: `Cần cấp ${lv}` };
  const cur = talentAt(s, lv);
  if (cur === k) return { ok: false, reason: 'Đang dùng nhánh này' };
  const cost = cur ? talentCost(s) : 0;
  if (s.coins < cost) return { ok: false, reason: 'Không đủ bạc' };
  s.coins -= cost;
  s.talents = { ...s.talents, [lv]: k };
  s.updated = Date.now();
  return { ok: true, cost };
}

// Bảng chiêu của nhân vật sau khi tính nhánh: { id: chiêu }
export function skillTable(s) {
  const out = {};
  for (const id of CLASSES[s.classId].skills) out[id] = { ...SKILLS[id] };
  for (const t of chosen(s)) for (const [id, o] of Object.entries(t.sk || {})) Object.assign(out[id], o);
  return out;
}
// Nội tại của hệ cộng nội tại từ nhánh
export function passiveOf(s) {
  const out = { ...CLASSES[s.classId].passive };
  for (const t of chosen(s)) for (const [k, v] of Object.entries(t.passive || {})) out[k] = (out[k] || 0) + v;
  return out;
}
// Các nhánh đang ảnh hưởng tới một chiêu (để ghi chú trong bảng tuyệt chiêu)
export const talentsOf = (s, id) => chosen(s).filter((t) => t.sk && t.sk[id]);
export function cleanTalents(raw) {
  const out = {};
  for (const lv of TALENT_LEVELS) if (raw && (raw[lv] === 'a' || raw[lv] === 'b')) out[lv] = raw[lv];
  return out;
}
