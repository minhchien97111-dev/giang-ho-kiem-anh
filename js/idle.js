// Hạ nhanh quân yếu (khỏi vào trận) và phần thưởng khi tắt game. Không đụng DOM.
import { territoryRoster, foePower, ZONES, MAT_KEYS } from './data.js';
import { PET_DROPS } from './pets.js';
import { powerOf, isConquered, applyBattleResult, addXp, addStones, addMats, QUICK_MAX } from './state.js';

// ---- Hạ nhanh ----
export const QUICK_MS = 60000;  // hồi 1 lượt mỗi phút
export const QUICK_K = 1.6;     // Lực chiến ta phải gấp chừng này lần quân đó
const TILES = 10;               // số ô bạc, ô ngọc coi như ăn được trong một trận quân thường (đo bằng máy đánh)

// Lượt còn lại lúc này (tính cả phần đã hồi)
export function quickLeft(s, now = Date.now()) {
  const q = s.quick || { n: QUICK_MAX, at: 0 };
  if (q.n >= QUICK_MAX) return QUICK_MAX;
  return Math.min(QUICK_MAX, q.n + Math.max(0, Math.floor((now - q.at) / QUICK_MS)));
}
// Quân thường (không phải tinh anh) yếu hơn ta hẳn mới hạ nhanh được
export const canQuick = (s, enemy) => !!enemy && enemy.rank === 'normal' && !enemy.champ && powerOf(s) >= foePower(enemy) * QUICK_K;
// Hạ nhanh một con: tốn 1 lượt, nhận thưởng như thắng trận thường. Trả về { ok, r } (r như applyBattleResult)
export function quickFight(s, enemy, tIndex, rng, now = Date.now()) {
  if (!canQuick(s, enemy)) return { ok: false, reason: 'Quân này chưa yếu hơn bạn hẳn' };
  const left = quickLeft(s, now);
  if (left < 1) return { ok: false, reason: 'Hết lượt hạ nhanh, mỗi phút hồi 1 lượt' };
  // giữ phần phút lẻ đang hồi dở
  const q = s.quick || { n: QUICK_MAX, at: 0 };
  const at = left >= QUICK_MAX ? now : q.at + Math.floor(Math.max(0, now - q.at) / QUICK_MS) * QUICK_MS;
  s.quick = { n: left - 1, at };
  const battle = { winner: 'p', earned: { coins: TILES * enemy.coinTile, xp: TILES * enemy.xpTile }, stats: {}, items: {} };
  return { ok: true, left: left - 1, r: applyBattleResult(s, battle, { kind: 'campaign', enemy, tIndex, rank: 'normal', quick: true }, rng) };
}

// ---- Thưởng khi tắt game ----
export const IDLE_MIN = 10 * 60000;    // tắt ít nhất 10 phút mới có
export const IDLE_MAX = 8 * 3600000;   // tính tối đa 8 giờ
export const IDLE_KILLS = 6;           // mỗi giờ bằng chừng này trận quân thường
// Vùng luyện công: vùng đã dẹp yên cao nhất mà ta đủ sức; chưa dẹp vùng nào thì làng tân thủ
export function idleZone(s) {
  const p = powerOf(s);
  for (let i = ZONES.length - 1; i > 0; i--) if (isConquered(s, i) && foePower(territoryRoster(i).normals[3]) <= p) return i;
  return 0;
}
// from: lúc bắt đầu tắt game. Không đủ lâu thì null
export function idleReward(s, from, now = Date.now()) {
  const ms = Math.min(IDLE_MAX, now - from);
  if (!(ms >= IDLE_MIN)) return null;
  const tIndex = idleZone(s);
  const kills = (ms / 3600000) * IDLE_KILLS;
  const list = territoryRoster(tIndex).normals;
  const avg = (f) => list.reduce((a, e) => a + f(e), 0) / list.length;
  const { stone, mat, tinh } = list[3].reward;
  const drop = (d) => Math.round((kills * d.chance * (d.min + d.max)) / 2);
  return {
    ms, tIndex, kills: Math.round(kills),
    coins: Math.round(kills * avg((e) => e.reward.coins + TILES * e.coinTile)),
    xp: Math.round(kills * 0.5 * avg((e) => e.reward.xp + TILES * e.xpTile)), // kinh nghiệm chỉ tính một nửa
    stones: stone ? { grade: stone.grade, n: drop(stone) } : null,
    mats: mat ? { grade: mat.grade, n: drop(mat) } : null,
    tinh: tinh ? drop(tinh) : 0,
    dan: isConquered(s, tIndex) ? drop({ chance: PET_DROPS.normal.dan[0], min: 1, max: 1 }) : 0, // Linh Đan
  };
}
// Nhận thưởng. Trả về { ...p, levelUps, mats: [{ k, grade, n }] }
export function claimIdle(s, p, rng) {
  s.coins += p.coins;
  if (p.stones && p.stones.n) addStones(s, p.stones.grade, p.stones.n);
  const got = {};
  for (let i = 0; i < ((p.mats && p.mats.n) || 0); i++) { const k = MAT_KEYS[Math.floor(rng() * MAT_KEYS.length)]; got[k] = (got[k] || 0) + 1; }
  const mats = MAT_KEYS.filter((k) => got[k]).map((k) => ({ k, grade: p.mats.grade, n: got[k] }));
  for (const m of mats) addMats(s, m.k, m.grade, m.n);
  s.tinh = (s.tinh || 0) + (p.tinh || 0);
  s.pet.dan += p.dan || 0;
  const levelUps = addXp(s, p.xp);
  s.updated = Date.now();
  return { ...p, mats, levelUps };
}
