// Nhân vật máy: các hiệp khách khác cùng luyện công trên bản đồ, mỗi vùng BOTS_PER_MAP người.
// Họ không đánh người chơi: chỉ đi lại, tự đánh quái, lên cấp, cường hoá đồ, nói vài câu cho bản đồ sinh động.
// Tệp này chỉ có luật (không vẽ, không đụng DOM): danh sách cố định theo vùng, tiến độ lưu trong S.bots,
// luật lên cấp và cường hoá (dùng đúng tỉ lệ cường hoá của người chơi). Đi lại, đánh quái, vẽ nằm ở exploreBots.js.
import { territoryBand, isHard, xpToNext, ENH_RATE, enhFloor, MAX_ENH, MAX_LEVEL, SLOTS, SLOT_NAMES } from './data.js';
import { HK } from './art/hk.js';

export const BOTS_PER_MAP = 5;
// Cứ khoảng chừng này giây một người thử cường hoá một lần (mỗi người tự đếm, lệch nhau ngẫu nhiên)
export const BOT_ENH_EVERY = [70, 160];
// Mỗi con quái hạ được cho chừng này phần kinh nghiệm cần để lên cấp (khoảng 10 con một cấp)
const KILL_XP = [0.08, 0.13];
// Cấp cường hoá cao nhất người máy dám đập ở cấp lv (không đập mãi lên +20)
export const botPlusCap = (lv) => Math.min(MAX_ENH, Math.floor(lv / 8) + 6);
// Không luyện quá cấp cao nhất của vùng mình đứng chừng này cấp
const OVER_BAND = 3;

// 60 tên, mỗi vùng 5 người không trùng
const NAMES = [
  'Tiểu Long', 'Mộng Dao', 'Thiết Ngưu', 'Lãng Tử', 'Tuyết Lan',
  'Phong Vân', 'Hàn Băng', 'Bạch Vân', 'Cuồng Đao', 'Nguyệt Ảnh',
  'Tiêu Dao', 'Hồng Ngọc', 'Hắc Phong', 'Thanh Trúc', 'Kim Bảo',
  'Vô Danh', 'Lam Nhi', 'Thạch Đầu', 'Lưu Vân', 'Hoa Mai',
  'Đại Hùng', 'Tiểu Muội', 'Lôi Chấn', 'Ngọc Lan', 'Phi Yến',
  'Lão Tửu', 'Thu Thủy', 'Ngân Hà', 'Hổ Tử', 'Song Nhi',
  'Kiếm Si', 'Bích Ngọc', 'Hỏa Nhi', 'Thần Toán', 'Linh Lung',
  'Mặc Khách', 'Vân Anh', 'Thiết Thủ', 'Tử Yên', 'Lạc Hà',
  'Đao Cuồng', 'Thanh Phong', 'Mai Hoa', 'Hàn Sơn', 'Tiểu Hổ',
  'Lăng Ba', 'Bạch Thố', 'Quỷ Cốc', 'Hải Đường', 'Vũ Điệp',
  'Kim Ưng', 'Trúc Nhi', 'Thiên Cơ', 'Lục Y', 'Băng Tâm',
  'Long Ngâm', 'Tú Tú', 'Mãnh Hổ', 'Tịch Dương', 'Thu Nguyệt',
];

// Số ngẫu nhiên cố định theo một chuỗi (để mỗi người máy luôn ra cùng một kiểu)
function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// Danh sách người máy của vùng tIndex: { id, name, art, el, base: { lv, p } }
export function botRoster(tIndex) {
  const arts = Object.keys(HK);
  if (!arts.length) return [];
  const [lo, hi] = territoryBand(tIndex);
  const out = [];
  for (let i = 0; i < BOTS_PER_MAP; i++) {
    const id = `b${tIndex}_${i}`;
    const r = seeded(id);
    const art = arts[(tIndex * 7 + i * 5) % arts.length]; // 5 người một vùng luôn khác hình
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.round(lo + ((hi - lo) * i) / (BOTS_PER_MAP - 1) + (r() * 4 - 1.5))));
    const ref = Math.floor(lv / 8) + 1;
    const p = SLOTS.map(() => Math.max(0, Math.min(botPlusCap(lv), ref + Math.floor(r() * 4) - 1)));
    out.push({ id, name: NAMES[(tIndex * BOTS_PER_MAP + i) % NAMES.length], art, el: HK[art][0], base: { lv, p } });
  }
  return out;
}
export const botLevelCap = (tIndex) => Math.min(isHard(tIndex) ? Infinity : MAX_LEVEL, territoryBand(tIndex)[1] + OVER_BAND);

// Tiến độ đã lưu của một người máy (lần đầu thì lấy từ danh sách); sửa lại nếu save hỏng
export function botState(S, b) {
  if (!S.bots || typeof S.bots !== 'object') S.bots = {};
  let st = S.bots[b.id];
  const ok = st && Number.isFinite(st.lv) && Number.isFinite(st.xp) && Array.isArray(st.p) && st.p.length === SLOTS.length;
  if (!ok) st = S.bots[b.id] = { lv: b.base.lv, xp: 0, p: [...b.base.p] };
  st.lv = Math.max(1, Math.min(MAX_LEVEL, st.lv | 0));
  st.xp = Math.max(0, st.xp | 0);
  st.p = st.p.map((v) => Math.max(0, Math.min(MAX_ENH, v | 0)));
  return st;
}

// Hạ một con quái: cộng kinh nghiệm, trả về số cấp vừa lên (0 nếu chưa lên hoặc đã chạm trần của vùng)
export function botKill(st, tIndex, rnd = Math.random) {
  const cap = botLevelCap(tIndex);
  if (st.lv >= cap) { st.xp = 0; return 0; }
  st.xp += Math.round(xpToNext(st.lv) * (KILL_XP[0] + (KILL_XP[1] - KILL_XP[0]) * rnd()));
  let up = 0;
  while (st.lv < cap && st.xp >= xpToNext(st.lv)) { st.xp -= xpToNext(st.lv); st.lv++; up++; }
  if (st.lv >= cap) st.xp = 0;
  return up;
}

// Thử cường hoá một món: vũ khí hay được chọn hơn. Luật như người chơi khi đặt đủ đá, không dùng bùa:
// thành công thì +1, xịt thì tụt về mốc (+4, +8, +12…). Đã chạm trần thì thôi (trả về null).
export function botEnhance(st, rnd = Math.random) {
  const cap = botPlusCap(st.lv);
  const open = SLOTS.map((_, i) => i).filter((i) => st.p[i] < cap);
  if (!open.length) return null;
  const i = open.includes(0) && rnd() < 0.4 ? 0 : open[Math.floor(rnd() * open.length)];
  const from = st.p[i];
  const n = from + 1;
  const chance = ENH_RATE[n];
  const success = rnd() * 100 < chance;
  const to = success ? n : enhFloor(from);
  st.p[i] = to;
  return { slot: SLOTS[i], name: SLOT_NAMES[SLOTS[i]], from, to, success, chance };
}

// Lời nói. kind: idle (nói vu vơ), greet (chào người chơi), win (vừa hạ quái), level, enh (kết quả cường hoá), yield (nhường quái)
const IDLE = [
  'Quái ở đây dai thật.', 'Có ai lập tổ đội không?', 'Rơi toàn đồ thường…', 'Đá cường hoá đắt quá.',
  'Có ai thấy rương báu đâu không?', 'Luyện thêm chút rồi đi đánh phó tướng.', 'Hôm nay trời đẹp, luyện công thôi.',
  'Mỏi tay quá.', 'Các huynh leo tháp tới tầng mấy rồi?', 'Thiếu mỗi cái nhẫn là đủ bộ.', 'Lôi đài có ai đánh không?',
  'Phải kiếm thêm bạc mua thuốc.', 'Quái tinh anh rơi đồ ngon lắm.', 'Ăn hàng 5 được thêm lượt đấy.',
  'Mai đi vùng sau thử xem.', 'Sắp lên cấp rồi!',
];
const GREET = ['Chào huynh đài!', 'Đạo hữu cũng luyện ở đây à?', 'Huynh đài trông mạnh quá!', 'Cùng luyện nhé!', 'Ồ, cao thủ tới!', 'Chào {name}!'];
const WIN = ['Hạ rồi!', 'Dễ ợt!', 'Thêm một con.', 'Kinh nghiệm về tay!', 'Đỡ được chiêu này không?'];
const YIELD = ['Nhường huynh đấy!', 'Huynh đánh đi.', 'Con này của huynh.'];
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
export function botLine(kind, info = {}, rnd = Math.random) {
  if (kind === 'idle') return pick(IDLE, rnd);
  if (kind === 'greet') return pick(GREET, rnd).replace('{name}', info.name || 'huynh đài');
  if (kind === 'win') return pick(WIN, rnd);
  if (kind === 'yield') return pick(YIELD, rnd);
  if (kind === 'level') return `Lên cấp ${info.lv} rồi!`;
  if (kind === 'enh') {
    const r = info.r;
    if (r.success) return r.to >= 10 ? `${r.name} +${r.to}! Quá đỉnh!` : `Cường hoá ${r.name} +${r.to} thành công!`;
    return r.to < r.from ? `Xịt rồi… ${r.name} tụt về +${r.to}.` : `Xịt mất, may mà không tụt.`;
  }
  return '';
}
