// Thành tựu: mục tiêu dài hạn, đạt rồi bấm nhận thưởng (bạc, đá). Không đụng DOM.
// Mỗi thành tựu: id, nhóm, tên, mô tả, need (mốc), val(s) (tiến độ hiện tại), reward { coins, stone: [cấp, số viên] }.
// Đạt một lần là giữ luôn (ghi vào s.ach.done), dù sau đó tiến độ có giảm (bán đồ, tiêu đá).
import { TERRITORIES, LADDER_SIZE, MAX_STONE } from './data.js';
import { conqueredCount, allGear, setCounts, addStones } from './state.js';

const maxPlus = (s) => Math.max(0, ...allGear(s).map((g) => g.plus || 0));
const maxSet = (s) => Math.max(0, ...Object.values(setCounts(s)));
const topStone = (s) => { for (let g = MAX_STONE; g >= 1; g--) if ((s.stones[g] || 0) > 0) return g; return 0; };
const ladderClimb = (s) => LADDER_SIZE + 1 - s.ladder.best; // số hạng đã leo (hạng 1 = 100)

export const ACH_GROUPS = [
  ['fight', 'Chiến đấu'],
  ['road', 'Hành tẩu'],
  ['forge', 'Rèn đúc'],
  ['tower', 'Tháp'],
  ['arena', 'Lôi đài'],
];

const A = (group, id, name, desc, need, val, coins, stone = null) => ({ group, id, name, desc, need, val, reward: { coins, stone } });
export const ACHIEVEMENTS = [
  A('fight', 'win10', 'Ra tay nghĩa hiệp', 'Thắng 10 trận', 10, (s) => s.stats.wins, 300),
  A('fight', 'win100', 'Bách chiến', 'Thắng 100 trận', 100, (s) => s.stats.wins, 2000, [2, 3]),
  A('fight', 'win500', 'Thân kinh bách chiến', 'Thắng 500 trận', 500, (s) => s.stats.wins, 10000, [5, 4]),
  A('fight', 'win2000', 'Chiến thần', 'Thắng 2000 trận', 2000, (s) => s.stats.wins, 50000, [10, 3]),
  A('fight', 'champ1', 'Săn tinh anh', 'Hạ 1 quái tinh anh', 1, (s) => s.stats.champs, 500),
  A('fight', 'champ10', 'Thợ săn tinh anh', 'Hạ 10 quái tinh anh', 10, (s) => s.stats.champs, 5000, [4, 3]),
  A('fight', 'champ50', 'Khắc tinh tinh anh', 'Hạ 50 quái tinh anh', 50, (s) => s.stats.champs, 30000, [8, 3]),
  A('fight', 'crit100', 'Một kiếm phong hầu', 'Đánh 100 đòn chí mạng', 100, (s) => s.stats.crits, 1500),
  A('fight', 'crit1000', 'Kiếm nào cũng hiểm', 'Đánh 1000 đòn chí mạng', 1000, (s) => s.stats.crits, 15000, [6, 3]),
  A('fight', 'combo4', 'Nước chảy mây trôi', 'Liên hoàn x4 trong một nước đi', 4, (s) => s.stats.maxCombo, 1000),
  A('fight', 'combo6', 'Thiên y vô phùng', 'Liên hoàn x6 trong một nước đi', 6, (s) => s.stats.maxCombo, 6000, [5, 2]),
  A('fight', 'match6', 'Tuyệt đỉnh', 'Ăn một bộ từ 6 ô trở lên', 6, (s) => s.stats.bigGroup, 1500),

  A('road', 'conq1', 'Bước chân giang hồ', 'Dẹp yên 1 vùng', 1, conqueredCount, 500),
  A('road', 'conq3', 'Tiếng lành đồn xa', 'Dẹp yên 3 vùng', 3, conqueredCount, 2000, [2, 3]),
  A('road', 'conq6', 'Hiệp danh vang dội', 'Dẹp yên 6 vùng', 6, conqueredCount, 8000, [5, 3]),
  A('road', 'conq9', 'Trấn áp quần ma', 'Dẹp yên 9 vùng', 9, conqueredCount, 20000, [7, 3]),
  A('road', 'conq12', 'Võ lâm minh chủ', `Dẹp yên cả ${TERRITORIES.length} vùng`, TERRITORIES.length, conqueredCount, 60000, [10, 3]),
  A('road', 'lv10', 'Sơ nhập giang hồ', 'Đạt cấp 10', 10, (s) => s.level, 500),
  A('road', 'lv30', 'Tiểu hữu danh khí', 'Đạt cấp 30', 30, (s) => s.level, 3000, [3, 3]),
  A('road', 'lv50', 'Nhất phương cao thủ', 'Đạt cấp 50', 50, (s) => s.level, 8000, [5, 3]),
  A('road', 'lv80', 'Tông sư', 'Đạt cấp 80', 80, (s) => s.level, 20000, [8, 3]),
  A('road', 'lv100', 'Đăng phong tạo cực', 'Đạt cấp 100', 100, (s) => s.level, 50000, [10, 3]),
  A('road', 'rich', 'Phú giáp nhất phương', 'Có trong túi 100.000 bạc', 100000, (s) => s.coins, 5000),

  A('forge', 'plus5', 'Lửa lò đầu tiên', 'Cường hoá một món lên +5', 5, maxPlus, 1000, [3, 2]),
  A('forge', 'plus10', 'Thợ rèn lành nghề', 'Cường hoá một món lên +10', 10, maxPlus, 8000, [8, 2]),
  A('forge', 'plus15', 'Thần binh thành hình', 'Cường hoá một món lên +15', 15, maxPlus, 40000, [10, 3]),
  A('forge', 'plus20', 'Thần binh tuyệt thế', 'Cường hoá một món lên +20', 20, maxPlus, 150000, [10, 6]),
  A('forge', 'epic', 'Đồ quý', 'Chế được một món phẩm Sử thi', 2, (s) => s.stats.bestQ, 2000),
  A('forge', 'god', 'Thần khí xuất thế', 'Chế được một món phẩm Thần', 3, (s) => s.stats.bestQ, 10000, [5, 3]),
  A('forge', 'set4', 'Nửa bộ thần trang', 'Mặc 4 món cùng một bộ', 4, maxSet, 10000, [6, 3]),
  A('forge', 'set6', 'Trọn bộ thần trang', 'Mặc đủ 6 món cùng một bộ', 6, maxSet, 40000, [9, 3]),
  A('forge', 'stone10', 'Đá thần', 'Có một viên đá 10', 10, topStone, 10000),

  A('tower', 'tower10', 'Lên tháp', 'Vượt tầng 10 Thông Thiên Tháp', 10, (s) => s.tower.best, 1500, [2, 3]),
  A('tower', 'tower25', 'Nửa đường mây', 'Vượt tầng 25', 25, (s) => s.tower.best, 5000, [3, 3]),
  A('tower', 'tower50', 'Tầng mây thứ năm mươi', 'Vượt tầng 50', 50, (s) => s.tower.best, 15000, [6, 3]),
  A('tower', 'tower100', 'Bách tầng', 'Vượt tầng 100', 100, (s) => s.tower.best, 60000, [10, 4]),
  A('tower', 'tower150', 'Thông thiên', 'Vượt tầng 150', 150, (s) => s.tower.best, 150000, [10, 8]),

  A('arena', 'arena10', 'Lên đài', 'Thắng 10 trận ở Lôi đài', 10, (s) => s.arena.wins, 1000),
  A('arena', 'arena100', 'Lôi đài bá chủ', 'Thắng 100 trận ở Lôi đài', 100, (s) => s.arena.wins, 15000, [6, 2]),
  A('arena', 'ladder50', 'Có tên trên bảng', 'Lọt vào top 50 bảng xếp hạng', 51, ladderClimb, 3000),
  A('arena', 'ladder10', 'Thập đại cao thủ', 'Lọt vào top 10', 91, ladderClimb, 20000, [8, 2]),
  A('arena', 'ladder1', 'Thiên hạ đệ nhất', 'Đứng hạng 1 bảng xếp hạng', 100, ladderClimb, 80000, [10, 4]),
];
export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

// Tiến độ một thành tựu: { a, v (tiến độ, không vượt mốc), done (đã đạt), got (đã nhận thưởng) }
export function achProgress(s, a) {
  const done = s.ach.done.includes(a.id);
  const v = done ? a.need : Math.max(0, Math.min(a.need, a.val(s) || 0));
  return { a, v, done, got: s.ach.got.includes(a.id) };
}
// Ghi nhận các thành tựu vừa đạt; trả về danh sách mới đạt (để báo)
export function checkAchievements(s) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (s.ach.done.includes(a.id)) continue;
    if ((a.val(s) || 0) >= a.need) { s.ach.done.push(a.id); fresh.push(a); }
  }
  return fresh;
}
// Số thành tựu đã đạt mà chưa nhận thưởng
export const achClaimable = (s) => s.ach.done.filter((id) => !s.ach.got.includes(id) && ACH_BY_ID[id]).length;
export function claimAchievement(s, id) {
  const a = ACH_BY_ID[id];
  if (!a) return { ok: false, reason: 'Không có thành tựu này' };
  if (!s.ach.done.includes(id)) return { ok: false, reason: 'Chưa đạt' };
  if (s.ach.got.includes(id)) return { ok: false, reason: 'Đã nhận rồi' };
  s.ach.got.push(id);
  s.coins += a.reward.coins;
  if (a.reward.stone) addStones(s, a.reward.stone[0], a.reward.stone[1]);
  s.updated = Date.now();
  return { ok: true, reward: a.reward };
}
