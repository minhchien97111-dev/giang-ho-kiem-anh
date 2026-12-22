// Lưu game trong trình duyệt (localStorage). Đổi máy thì dùng mã sao lưu.
import { sanitize } from './state.js';

const KEY = 'colau_save_v1';
// Cửa sổ đang giữ quyền ghi. Mở game ở hai cửa sổ thì cửa sổ mở sau giữ quyền, cửa sổ trước thôi ghi:
// không thì bên nào ghi sau sẽ đè mất tiến trình của bên kia.
const TAB_KEY = 'colau_tab_v1';
const TAB = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

let holds = false;    // cửa sổ này đang giữ quyền ghi
let failed = false;   // lần ghi gần nhất có lỗi
let onLost = null;    // mất quyền ghi vào tay cửa sổ khác
let onState = null;   // đổi giữa ghi được và không ghi được

export function watchSave({ lost = null, state = null } = {}) {
  onLost = lost;
  onState = state;
  if (typeof window === 'undefined' || !window.addEventListener) return;
  window.addEventListener('storage', (e) => { if (e.key === TAB_KEY && e.newValue && e.newValue !== TAB) lose(); });
}
function lose() {
  if (!holds) return;
  holds = false;
  if (onLost) onLost();
}
function setFailed(v) {
  if (failed === v) return;
  failed = v;
  if (onState) onState(!v);
}

// Nhận quyền ghi về cửa sổ này (lúc mở game)
export function claimSave() {
  holds = true;
  try { localStorage.setItem(TAB_KEY, TAB); } catch { /* đầy bộ nhớ, chế độ riêng tư */ }
}

function parse(json) {
  if (!json) return null;
  try { return sanitize(JSON.parse(json)); } catch { return null; }
}

export function loadGame() {
  try { return parse(localStorage.getItem(KEY)); } catch { return null; } // chế độ riêng tư
}

// Trả về true khi đã ghi được. Cửa sổ khác đang giữ quyền ghi thì không ghi đè lên.
export function saveGame(s) {
  try {
    const own = localStorage.getItem(TAB_KEY);
    if (own && own !== TAB) {
      if (holds) lose();
      return false;
    }
    const at = s.updated;
    s.updated = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (e) {
      s.updated = at;
      throw e;
    }
    setFailed(false);
    return true;
  } catch { // đầy bộ nhớ, trình duyệt chặn lưu
    setFailed(true);
    return false;
  }
}

export function deleteSave() {
  try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
}

// Mã sao lưu để chuyển máy thủ công
export function exportCode(s) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(s))));
}
export function importCode(code) {
  try { return sanitize(JSON.parse(decodeURIComponent(escape(atob(code.trim()))))); } catch { return null; }
}
