// Cổng chung cho nhân vật & thú dữ: các màn chơi chỉ cần gọi drawFigure.
import { drawPerson } from './people.js';
import { drawBeast } from './beasts.js';
import { drawSprite } from './sprites.js';
import { drawAura, auraBoxOf } from './aura.js';
import { lookSize, glowTier } from '../data.js';

export { SKINS, HAIRS, ELEMENT_CLOTH, PEOPLE, personColors, drawPerson } from './people.js';
export { BEAST_KINDS, drawBeast } from './beasts.js';
export { loadSprites, hasSprite, spriteBox, strikeGap, wearReady, loadLook, hasDang, loadDang, dangReach } from './sprites.js';

// Vẽ bất kỳ nhân vật nào theo look: { kind, look } hoặc { beast }
// o.aura: bậc sáng toàn thân, 0 là không sáng (quái mạnh: foeGlow; người: theo cấp cường hoá áo)
export function drawFigure(ctx, look, element, o = {}) {
  if (o.aura > 0) {
    // hình một ảnh (hiệp khách, yêu thú): lớp sáng dựng sẵn theo ảnh, drawSprite vẽ luôn (rẻ hơn nhiều)
    if (look && (look.mon || look.hk) && drawSprite(ctx, look, element, o)) return;
    const mask = o.enh ? (g) => drawPlain(g, look, element, { ...o, enh: 0 }) : undefined; // bóng hình không kèm quầng sáng vũ khí
    // key: giữ tấm bóng hình riêng của nhân vật này qua các khung (đối tượng look không đổi suốt màn)
    drawAura(ctx, o.aura, o.t || 0, auraBox(look), (g) => drawPlain(g, look, element, o), { mask, divine: glowTier(o.enh || 0) < 8, key: look, pose: o });
    return;
  }
  drawPlain(ctx, look, element, o);
}
// Khung chứa người đang cử động (vung đòn, lùi khi trúng đòn) cộng quầng sáng
export function auraBox(look) {
  const [h, w] = lookSize(look);
  return auraBoxOf(h, w);
}
function drawPlain(ctx, look, element, o) {
  if (drawSprite(ctx, look, element, o)) return; // đã có ảnh thì dùng ảnh, chưa có thì vẽ bằng nét
  if (look && look.beast) drawBeast(ctx, look.beast, { ...o, element });
  else drawPerson(ctx, (look && look.kind) || 'soldier', { ...o, element, look: (look && look.look) || 0 });
}
// Khung bao gần đúng (để căn giữa ảnh chân dung): [trái, trên, phải, dưới]
export function figureBounds(look) {
  if (look && look.mon) { const [hh, w] = lookSize(look); return [-Math.round(w / 2), -hh, Math.round(w / 2), 2]; }
  if (look && look.beast) return look.beast === 'tiger' ? [-38, -44, 42, 2] : look.beast === 'boar' ? [-30, -44, 40, 2] : [-34, -50, 36, 2];
  const k = look && look.kind;
  if (k === 'lord') return [-20, -84, 24, 2];
  if (k === 'soldier') return [-16, -82, 22, 2];
  return [-18, -70, 22, 2];
}
