// Thành tựu: mục tiêu dài hạn, đạt rồi bấm nhận thưởng (bạc, đá). Không đụng DOM.
// Mỗi thành tựu: id, nhóm, tên, mô tả, need (mốc), val(s) (tiến độ hiện tại), reward { coins, stone: [cấp, số viên] }.
// Đạt một lần là giữ luôn (ghi vào s.ach.done), dù sau đó tiến độ có giảm (bán đồ, tiêu đá).
import { TERRITORIES, HARD_FROM, LADDER_SIZE, MAX_STONE, territoryRoster, towerFoe, towerReward, stoneGrade } from './data.js';
import { PETS, PET_IDS, PET_STAR_MAX, petUnlocked, petStar } from './pets.js';
import { conqueredCount, hardCount, allGear, setCounts, addStones, BEAST_MILESTONES } from './state.js';

const maxPlus = (s) => Math.max(0, ...allGear(s).map((g) => g.plus || 0));
const maxSet = (s) => Math.max(0, ...Object.values(setCounts(s)));
const topStone = (s) => { for (let g = MAX_STONE; g >= 1; g--) if ((s.stones[g] || 0) > 0) return g; return 0; };
const petRank = (q) => (s) => PET_IDS.filter((id) => PETS[id].q === q && petUnlocked(s, id)).length; // số linh thú bậc q đã có
const maxStar = (s) => Math.max(0, ...PET_IDS.filter((id) => petUnlocked(s, id)).map((id) => petStar(s, id)));
const ladderClimb = (s) => LADDER_SIZE + 1 - s.ladder.best; // số hạng đã leo (hạng 1 = 100)

export const ACH_GROUPS = [
  ['fight', 'Chiến đấu'],
  ['road', 'Hành tẩu'],
  ['forge', 'Rèn đúc'],
  ['pet', 'Linh thú'],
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
  A('road', 'mong1', 'Bước vào ác mộng', 'Dẹp yên 1 vùng Ác mộng', 1, hardCount, 80000, [10, 4]),
  A('road', 'mong6', 'Trấn ma', 'Dẹp yên 6 vùng Ác mộng', 6, hardCount, 200000, [10, 8]),
  A('road', 'mong12', 'Tan ác mộng', `Dẹp yên cả ${HARD_FROM} vùng Ác mộng`, HARD_FROM, hardCount, 500000, [10, 15]),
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

  A('pet', 'egg1', 'Mầm sống', 'Ấp nở 1 quả trứng', 1, (s) => s.pet.hatched, 500),
  A('pet', 'egg10', 'Bà đỡ linh thú', 'Ấp nở 10 quả trứng', 10, (s) => s.pet.hatched, 5000, [4, 3]),
  A('pet', 'egg50', 'Vườn thú giang hồ', 'Ấp nở 50 quả trứng', 50, (s) => s.pet.hatched, 25000, [7, 3]),
  A('pet', 'egg200', 'Vạn thú quy tông', 'Ấp nở 200 quả trứng', 200, (s) => s.pet.hatched, 120000, [10, 5]),
  A('pet', 'petq1', 'Của hiếm', 'Có một Thú hiếm', 1, petRank(1), 2000, [3, 3]),
  A('pet', 'petq2', 'Thú trong truyền thuyết', 'Có một Thú sử thi', 1, petRank(2), 20000, [7, 3]),
  A('pet', 'petq3', 'Thần thú nhận chủ', 'Có một Thần thú', 1, petRank(3), 100000, [10, 5]),
  A('pet', 'star1', 'Khai linh', 'Nâng một linh thú lên 1 sao', 1, maxStar, 2000, [3, 2]),
  A('pet', 'star5', 'Ngũ tinh hộ chủ', `Nâng một linh thú lên ${PET_STAR_MAX} sao`, PET_STAR_MAX, maxStar, 60000, [10, 3]),
  A('pet', 'petall', 'Bách thú chi vương', `Có đủ ${PET_IDS.length} linh thú`, PET_IDS.length, (s) => PET_IDS.filter((id) => petUnlocked(s, id)).length, 300000, [10, 10]),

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

// ---- Yêu thú phổ ----
// Danh mục để hiện: quái trên bản đồ theo vùng (quân thường, cung thủ, yêu thú, phó tướng, chủ tướng), rồi quân giữ tháp.
// Mỗi loài chỉ hiện một lần ở vùng đầu tiên có nó; grade là cấp đá của vùng đó (thưởng thật lấy cấp vùng cao nhất đã hạ).
let catalog = null;
export function bestiaryCatalog() {
  if (catalog) return catalog;
  const seen = new Set();
  const entry = (e, grade, extra = {}) => ({ name: e.name, look: e.look, element: e.element, rank: e.rank, grade, ...extra });
  const groups = TERRITORIES.map((t, i) => {
    const r = territoryRoster(i);
    const list = [];
    for (const e of [...(r.normals || []), r.elite, r.boss]) {
      if (!e || seen.has(e.name)) continue;
      seen.add(e.name);
      list.push(entry(e, stoneGrade(i), { zone: i }));
    }
    return { id: t.id, title: `${i + 1}. ${t.place}`, list };
  });
  // Quân giữ tháp đổi luân phiên theo tầng: 300 tầng đầu là đủ mọi tên
  const tower = [];
  for (let n = 1; n <= 300; n++) {
    const e = towerFoe(n);
    if (seen.has(e.name)) continue;
    seen.add(e.name);
    tower.push(entry(e, towerReward(n).stones.grade, { floor: n }));
  }
  groups.push({ id: 'tower', title: 'Thông Thiên Tháp và Ác mộng', list: tower, tower: true });
  return (catalog = groups);
}
// Tiến độ một loài: n đã hạ, c tinh anh, reached số mốc đã đạt, claimed đã nhận, can số mốc chờ nhận,
// next mốc kế tiếp [số con, số đá] (null: đã nhận hết), grade cấp đá thưởng
export function beastProgress(s, name, gradeHint = 1) {
  const b = s.bestiary && s.bestiary[name];
  const n = (b && b.n) || 0;
  const reached = BEAST_MILESTONES.filter((m) => n >= m[0]).length;
  const claimed = Math.min((b && b.claimed) || 0, reached);
  return { n, c: (b && b.c) || 0, reached, claimed, can: reached - claimed, next: BEAST_MILESTONES[claimed] || null, grade: (b && b.grade) || gradeHint };
}
// Số đá của các mốc đã đạt mà chưa nhận
export function beastPending(s, name) {
  const p = beastProgress(s, name);
  return BEAST_MILESTONES.slice(p.claimed, p.reached).reduce((a, m) => a + m[1], 0);
}
// Nhận thưởng mọi mốc đã đạt của một loài: chỉ đá
export function claimBeast(s, name) {
  const b = s.bestiary && s.bestiary[name];
  if (!b) return { ok: false, reason: 'Chưa hạ con nào' };
  const n = beastPending(s, name);
  if (!n) return { ok: false, reason: 'Chưa đạt mốc mới' };
  b.claimed = beastProgress(s, name).reached;
  addStones(s, b.grade, n);
  s.updated = Date.now();
  return { ok: true, grade: b.grade, n };
}
export const bestiaryClaimable = (s) => Object.keys(s.bestiary || {}).filter((name) => beastProgress(s, name).can > 0).length;
// Nhận tất cả: mọi thành tựu đã đạt và mọi mốc Yêu thú phổ. Trả về tổng để báo một dòng.
export function claimAll(s) {
  const out = { coins: 0, stones: {}, ach: 0, beasts: 0 };
  const addSt = (g, n) => { out.stones[g] = (out.stones[g] || 0) + n; };
  for (const id of s.ach.done.filter((x) => !s.ach.got.includes(x) && ACH_BY_ID[x])) {
    const r = claimAchievement(s, id);
    if (!r.ok) continue;
    out.ach++;
    out.coins += r.reward.coins;
    if (r.reward.stone) addSt(r.reward.stone[0], r.reward.stone[1]);
  }
  for (const name of Object.keys(s.bestiary || {})) {
    const r = claimBeast(s, name);
    if (!r.ok) continue;
    out.beasts++;
    addSt(r.grade, r.n);
  }
  return out;
}
