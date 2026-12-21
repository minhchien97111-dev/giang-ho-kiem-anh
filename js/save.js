// Lưu game: localStorage (máy hiện tại) + Telegram CloudStorage (theo tài khoản Telegram).
import { cloudGet, cloudSet, cloudRemove } from './tg.js';
import { sanitize } from './state.js';

const KEY = 'colau_save_v1';
const CLOUD_MAX = 4000; // giới hạn 4096 ký tự / khóa của CloudStorage

function parse(json) {
  if (!json) return null;
  try { return sanitize(JSON.parse(json)); } catch { return null; }
}

export async function loadGame() {
  let local = null;
  try { local = parse(localStorage.getItem(KEY)); } catch { /* chế độ riêng tư */ }
  const cloud = parse(await cloudGet(KEY));
  if (local && cloud) return (cloud.updated || 0) > (local.updated || 0) ? cloud : local;
  return local || cloud;
}

let timer = null;
export function saveGame(s) {
  s.updated = Date.now();
  const json = JSON.stringify(s);
  try { localStorage.setItem(KEY, json); } catch { /* đầy bộ nhớ */ }
  clearTimeout(timer);
  timer = setTimeout(() => { if (json.length <= CLOUD_MAX) cloudSet(KEY, json); }, 800);
}

export async function deleteSave() {
  try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
  await cloudRemove(KEY);
}

// Mã sao lưu để chuyển máy thủ công
export function exportCode(s) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(s))));
}
export function importCode(code) {
  try { return sanitize(JSON.parse(decodeURIComponent(escape(atob(code.trim()))))); } catch { return null; }
}
