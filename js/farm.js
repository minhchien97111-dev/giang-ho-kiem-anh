// Treo máy (Tự động): nhân vật tự đi đánh quái ở vùng đang đứng, tự đánh trận theo cách người chơi đặt.
// Cấu hình lưu ở S.settings.farm; cũng là cách bấm "Tự đánh" trong mọi trận khi người chơi đã chỉnh.
import { TILE_TYPES, SKILLS } from './data.js';

export const FARM_LOSS_STOP = 3; // thua liền chừng này trận thì tự dừng (quái quá mạnh, đánh tiếp chỉ phí thời gian)
export const FARM_DEFAULT = {
  order: null,       // thứ tự ưu tiên ăn ô; null: máy tự tính theo tình thế
  prefer45: true,    // ưu tiên bộ 4-5 ô (được thêm lượt)
  lowHpSam: false,   // máu dưới 40% thì ưu tiên ăn nhân sâm
  extraFirst: true,  // có nước được thêm lượt thì đi trước rồi mới dùng chiêu
  skill: '',         // tuyệt chiêu tự dùng khi đủ linh khí; '' là máy tự chọn
  potionOn: true,
  potion: 35,        // uống thuốc khi sinh lực dưới chừng này %
  champ: false,      // đánh cả quái tinh anh
  elite: false,      // đánh cả phó tướng giữ cổng
  pick: {},          // theo vùng: tên các loại quân được đánh; chưa có là đánh hết quân thường
  wake: true,        // giữ màn hình sáng khi treo máy
};

// Đọc cấu hình đã lưu, sửa chỗ hỏng
export function farmCfg(s) {
  const raw = (s.settings && s.settings.farm) || {};
  const c = { ...FARM_DEFAULT, ...raw };
  const ord = Array.isArray(c.order) ? c.order.filter((k, i, a) => TILE_TYPES.includes(k) && a.indexOf(k) === i) : null;
  c.order = ord && ord.length === TILE_TYPES.length ? ord : null;
  for (const k of ['prefer45', 'lowHpSam', 'extraFirst', 'potionOn', 'champ', 'elite', 'wake']) c[k] = !!c[k];
  c.skill = typeof c.skill === 'string' && SKILLS[c.skill] ? c.skill : '';
  c.potion = Math.max(5, Math.min(95, Math.round(Number(c.potion) || FARM_DEFAULT.potion)));
  const pick = {};
  if (c.pick && typeof c.pick === 'object') {
    for (const [k, v] of Object.entries(c.pick)) if (Array.isArray(v)) pick[k] = v.filter((x) => typeof x === 'string');
  }
  c.pick = pick;
  return c;
}
export function saveFarmCfg(s, c) {
  s.settings = s.settings || {};
  s.settings.farm = farmCfg({ settings: { farm: c } });
}

// Cách tự đánh trong trận (truyền vào Battle.pref): chỉ khi người chơi đã mở bảng Tự động chỉnh
export function battlePref(s) {
  if (!s.settings || !s.settings.farm) return null;
  const c = farmCfg(s);
  return { order: c.order, prefer45: c.prefer45, lowHpSam: c.lowHpSam, extraFirst: c.extraFirst, skill: c.skill, potionOn: c.potionOn, potion: c.potion };
}

// Quân này có được tự đánh không: còn sống, không phải chủ tướng, đúng loại đã chọn
export function farmWants(c, tIndex, m) {
  if (!m.alive || m.rank === 'boss') return false;
  if (m.rank === 'elite') return c.elite;
  if (m.champ && !c.champ) return false;
  const pick = c.pick[tIndex];
  return !pick || pick.includes(m.enemy.name);
}

// Một bước tự đánh trong trận: trả về { item } | { skill } | { move } | null
// b: Battle. Máu thấp thì uống thuốc; đủ linh khí thì dùng chiêu đã chọn (có nước thêm lượt thì đi trước nếu bật);
// còn lại đi nước tốt nhất theo thứ tự ưu tiên.
export function autoDecide(b) {
  const pf = b.pref;
  const p = b.p;
  const potAt = pf ? (pf.potionOn ? pf.potion / 100 : -1) : 0.35;
  if (p.hp < p.maxHp * potAt && b.canUseItem('thuoc')) return { item: 'thuoc' };
  let sk = null;
  if (pf && pf.skill) {
    const S = SKILLS[pf.skill];
    const onlyHeal = S && S.heal && !S.dmg && !S.armor;
    if (b.canUseSkill(pf.skill) && !(onlyHeal && p.hp >= p.maxHp * 0.9)) sk = pf.skill;
  } else sk = b.aiChooseSkill();
  if (sk && pf && pf.extraFirst && b.mode === 'turn') {
    const m = b.aiExtraMove();
    if (m) return { move: m };
  }
  if (sk) return { skill: sk };
  const m = b.aiChooseMove();
  return m ? { move: m } : null;
}

// Giữ màn hình sáng khi treo máy (Screen Wake Lock; máy không hỗ trợ thì thôi). Mở lại app thì xin lại.
let wantWake = false;
let lock = null;
export async function setWake(on) {
  wantWake = !!on;
  try {
    if (on && !lock && typeof navigator !== 'undefined' && navigator.wakeLock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    }
    if (!on && lock) { const l = lock; lock = null; await l.release(); }
  } catch { lock = null; }
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (wantWake && document.visibilityState === 'visible') setWake(true); });
}

