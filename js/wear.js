// Đồ đang mặc hiện lên người nhân vật: mũ, áo, giày, vũ khí (nhẫn, dây chuyền nhỏ quá nên không vẽ).
import { ITEMS, SETS } from './data.js';

// Khoá hình của một món: đồ bộ theo tên bộ, đồ thường theo bậc 0..12
export const wearId = (it) => (it && ITEMS[it.id] ? (it.set && SETS[it.set] ? it.set : String(ITEMS[it.id].t)) : null);
export function wearOf(S) {
  const e = S.equip || {};
  return { hat: S.settings && S.settings.hideHat ? null : wearId(e.hat), armor: wearId(e.armor), shoes: wearId(e.shoes), weapon: wearId(e.weapon) };
}
// Diện mạo nhân vật chính. Đồ chưa đổi thì trả về đúng đối tượng cũ (lớp sáng toàn thân giữ tấm hình theo đối tượng này)
const last = new Map(); // hệ -> { key, look }
export function heroLook(S) {
  const w = wearOf(S);
  const key = `${S.look}|${w.hat}|${w.armor}|${w.shoes}|${w.weapon}`;
  const kind = `hero_${S.classId}`;
  const l = last.get(kind);
  if (l && l.key === key) return l.look;
  const look = { kind, look: S.look, wear: w };
  last.set(kind, { key, look });
  return look;
}
