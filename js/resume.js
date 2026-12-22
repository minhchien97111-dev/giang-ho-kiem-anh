// Đang chơi mà trang bị tải lại (iPhone thiếu bộ nhớ, để game chạy nền một lúc, vừa cập nhật bản mới) thì vào thẳng
// chỗ đang đứng, khỏi hiện màn chào. Trong lúc chơi cứ vài giây ghi một dấu nhỏ; về màn chào thì xoá dấu.
const KEY = 'colau_run_v1';
export const RESUME_MS = 30 * 60 * 1000; // rời game chưa quá 30 phút thì vào thẳng bản đồ
export const FARM_MS = 3 * 60 * 1000; // đang treo máy mà bị ngắt chưa quá 3 phút thì treo máy tiếp
const LOOP_MS = 90 * 1000; // vào lại 3 lần trong 90 giây: có gì đó hỏng, thôi hiện màn chào
const LOOP_N = 3;
let tries = [];

const num = (v) => (Number.isFinite(v) ? Math.round(v) : null);
const FARM = ['wins', 'losses', 'lossRow', 'xp', 'coins'];
const CLIMB = [...FARM, 'from'];

// run: { z: vùng, x, y, f: hướng mặt, farm: { wins, ... } | null, climb: { from, wins, ... } đang tự leo tháp }
export function markRun(run, now = Date.now()) {
  try { localStorage.setItem(KEY, JSON.stringify({ t: now, z: run.z, x: num(run.x), y: num(run.y), f: run.f < 0 ? -1 : 1, farm: run.farm || null, climb: run.climb || undefined, tries })); } catch { /* đầy bộ nhớ, bị chặn */ }
}
export function clearRun() {
  tries = [];
  try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
}
// Lúc mở game: trả về dấu lần chơi trước nếu nên vào thẳng, không thì null
export function takeRun(now = Date.now()) {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(KEY)); } catch { /* hỏng thì thôi */ }
  if (!r || typeof r !== 'object' || !Number.isInteger(r.z)) return null;
  const away = now - r.t;
  if (!(away >= 0 && away <= RESUME_MS)) { clearRun(); return null; }
  tries = (Array.isArray(r.tries) ? r.tries : []).filter((t) => Number.isFinite(t) && now - t < LOOP_MS && t <= now);
  if (tries.length >= LOOP_N) { clearRun(); return null; }
  tries.push(now);
  const again = (v, keys) => (v && typeof v === 'object' && away <= FARM_MS ? Object.fromEntries([['on', true], ...keys.map((k) => [k, Math.max(0, num(v[k]) || 0)])]) : null);
  const farm = again(r.farm, FARM);
  const climb = again(r.climb, CLIMB);
  const run = { z: r.z, x: num(r.x), y: num(r.y), f: r.f < 0 ? -1 : 1, farm };
  if (climb) run.climb = climb;
  markRun({ ...run }, r.t); // ghi lại số lần vào ngay, lỡ trang hỏng trước khi kịp chơi
  return run;
}
