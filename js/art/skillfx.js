// Cảnh riêng của các tuyệt chiêu, mỗi hệ một tệp: firefx.js (Hỏa), thunderfx.js (Lôi), waterfx.js (Thủy); đồ nghề chung ở fxkit.js.
// Vẽ trên hai lớp hạt: `back` nằm sau nhân vật, `front` nằm trước, nên chiêu quấn được quanh người.
import { createFireFx } from './firefx.js';
import { createThunderFx } from './thunderfx.js';
import { createWaterFx } from './waterfx.js';

export function createSkillFx(front, back, { later, shake }) {
  const both = (o) => { front.paint({ ...o, draw: (g, k, dt) => o.draw(g, k, true, dt) }); back.paint({ ...o, draw: (g, k, dt) => o.draw(g, k, false, dt) }); };
  // cỡ mục tiêu: thú dữ thấp nhưng dài nên lấy theo bề ngang
  const sizeOf = (f) => Math.max(f.h, f.w * 2.1);
  const env = { front, back, both, sizeOf, later, shake };
  const by = { hoa: createFireFx(env), loi: createThunderFx(env), thuy: createWaterFx(env) };
  return {
    scenes: { ...by.hoa.scenes, ...by.loi.scenes, ...by.thuy.scenes },
    aura: (f, elem, life = 0.85) => by[elem].aura(f, life), // tụ khí theo hệ của người ra chiêu
    burn: by.hoa.burn,
    dart: by.thuy.dart,
    // Vẽ thử đúng cỡ thật (bên gọi để hai lớp vẽ gần như trong suốt): card đồ họa nhận ảnh sẵn nên chiêu đầu tiên không khựng
    warm(x, y, r, elems) { for (const e of elems) { by[e].aura({ x, y, h: r * 1.6, w: r * 0.4 }, 0.3); by[e].warm(x, y, r); } },
  };
}
