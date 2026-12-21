// Báo bản mới: hỏi version.json trên mạng (do tools/make-sw.mjs sinh ra), khác bản đang chạy thì hiện nút Cập nhật.
// Bấm nút: lưu game rồi tải lại trang ngay trong game, khỏi phải thoát ra vào lại.
import { BUILD } from './version.js';
import { h } from './ui.js';

const EVERY = 3 * 60 * 1000; // đang mở game: 3 phút hỏi một lần, quay lại game từ nền thì hỏi ngay

export function startUpdateCheck({ beforeReload } = {}) {
  if (!/^https?:$/.test(location.protocol)) return;
  let btn = null;
  let lastAsk = 0;
  async function check() {
    if (document.hidden || Date.now() - lastAsk < 30000) return;
    lastAsk = Date.now();
    try {
      const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const { v } = await r.json();
      if (v && v !== BUILD) show(v);
    } catch { /* không có mạng: thôi */ }
  }
  function show(v) {
    if (btn) { btn.querySelector('small').textContent = `v${v}`; return; }
    btn = h('button', { class: 'update-pill', onclick: go }, h('i', { class: 'update-spin' }), h('b', {}, 'Có bản mới · Cập nhật'), h('small', {}, `v${v}`));
    document.body.append(btn);
  }
  async function go() {
    if (btn.classList.contains('busy')) return;
    btn.classList.add('busy');
    btn.querySelector('b').textContent = 'Đang cập nhật…';
    try { beforeReload?.(); } catch { /* vẫn tải lại */ }
    // nhờ service worker tải trước phần đã đổi (tối đa 5 giây), rồi tải lại trang
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await Promise.race([reg.update(), new Promise((ok) => setTimeout(ok, 5000))]);
    } catch { /* vẫn tải lại */ }
    location.reload();
  }
  document.addEventListener('visibilitychange', check);
  setInterval(check, EVERY);
  setTimeout(check, 4000);
}
