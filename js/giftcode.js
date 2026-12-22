// Mã quà tặng: nhập ở Cài đặt › Mã quà tặng. Mỗi nhân vật dùng một mã một lần (lưu trong S.codes).
// Mã không ghi thẳng ra đây mà ghi theo mã băm (băm chữ in hoa, bỏ dấu cách), để đọc mã nguồn không thấy ngay.
// Thêm mã mới: node -e "import('./game/js/giftcode.js').then(m=>console.log(m.codeHash('MÃ MỚI')))" rồi thêm một dòng vào CODES.
import { MAX_STONE } from './data.js';

// Chuẩn hoá mã người chơi gõ: bỏ dấu cách, gạch, chữ in hoa
export const normCode = (raw) => String(raw || '').toUpperCase().replace(/[\s\-_.]/g, '');
// Băm FNV-1a 32 bit, ra chuỗi hex 8 chữ
export function codeHash(raw) {
  const s = normCode(raw);
  let x = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i);
    x = Math.imul(x, 0x01000193) >>> 0;
  }
  return x.toString(16).padStart(8, '0');
}

// mã băm -> { id: tên lưu trong save, gift: phần quà }
// gift: { coins, stones: { cấp: số } }
export const CODES = {
  'd2794e9b': { id: 'da10_test', name: 'Thử cường hoá', gift: { stones: { 10: 9999 } } },
  '103615f9': { id: 'vang_1ty', name: 'Thử tiền', gift: { coins: 1e9 } },
};

const fmtN = (n) => n.toLocaleString('vi-VN');
export function giftText(gift) {
  const out = [];
  if (gift.coins) out.push(`${fmtN(gift.coins)} bạc`);
  for (const [g, n] of Object.entries(gift.stones || {})) out.push(`${fmtN(n)} đá ${g}`);
  return out.join(', ');
}

// Nhập mã: trả { ok, text } hoặc { ok: false, reason }
export function redeemCode(s, raw) {
  if (!normCode(raw)) return { ok: false, reason: 'Hãy nhập mã' };
  const c = CODES[codeHash(raw)];
  if (!c) return { ok: false, reason: 'Mã không đúng' };
  if (!Array.isArray(s.codes)) s.codes = [];
  if (s.codes.includes(c.id)) return { ok: false, reason: 'Nhân vật này đã dùng mã này rồi' };
  const g = c.gift;
  if (g.coins) s.coins += g.coins;
  for (const [k, n] of Object.entries(g.stones || {})) {
    const grade = Math.max(1, Math.min(MAX_STONE, Number(k) | 0));
    s.stones[grade] = (s.stones[grade] || 0) + n;
  }
  s.codes.push(c.id);
  s.updated = Date.now();
  return { ok: true, text: giftText(g) };
}
