// Báo bản mới: hỏi version.json trên mạng (do tools/make-sw.mjs sinh ra), khác bản đang chạy thì hiện nút Cập nhật.
// Thấy bản mới là nhờ service worker (sw.js) tải sẵn trọn bộ tệp của bản mới ở nền; bản mới đứng chờ, game vẫn chạy bản cũ.
// Bấm nút: đợi tải xong (nếu chưa xong), bảo bản mới thay bản cũ, lưu game rồi tải lại trang ngay trong game.
// Không có service worker (máy chủ thử ở máy, http) thì chỉ lưu và tải lại trang.
import { BUILD } from './version.js';
import { h } from './ui.js';

const EVERY = 3 * 60 * 1000; // đang mở game: 3 phút hỏi một lần, quay lại game từ nền thì hỏi ngay
const WAIT_INSTALL = 90 * 1000; // chờ tải bản mới tối đa (mạng chậm, nhiều ảnh đổi)

const withTimeout = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(ok, ms))]);
// đợi một service worker tới trạng thái 'installed'/'activated' (true) hoặc hỏng (false), quá giờ thì null
function settle(w, ms) {
  return new Promise((ok) => {
    const done = (v) => { clearTimeout(tm); w.removeEventListener('statechange', on); ok(v); };
    const on = () => {
      if (w.state === 'installed' || w.state === 'activating' || w.state === 'activated') done(true);
      else if (w.state === 'redundant') done(false);
    };
    const tm = setTimeout(() => done(null), ms);
    w.addEventListener('statechange', on);
    on();
  });
}

export function startUpdateCheck({ beforeReload } = {}) {
  if (!/^https?:$/.test(location.protocol)) return;
  const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  let btn = null;
  let lastAsk = 0;
  let reloading = false;
  const reg = () => (sw ? sw.getRegistration().catch(() => null) : Promise.resolve(null));
  function reload() {
    if (reloading) return;
    reloading = true;
    try { beforeReload?.(); } catch { /* vẫn tải lại */ }
    location.reload();
  }
  async function check() {
    if (document.hidden || Date.now() - lastAsk < 30000) return;
    lastAsk = Date.now();
    try {
      const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const { v } = await r.json();
      if (v && v !== BUILD) {
        show(v);
        // tải sẵn bản mới ở nền, để lúc bấm nút là xong ngay
        const g = await reg();
        if (g && !g.waiting && !g.installing) g.update().catch(() => {});
      }
    } catch { /* không có mạng: thôi */ }
  }
  function label(text) { if (btn) btn.querySelector('b').textContent = text; }
  // Chỗ của nút: trên bản đồ thì nằm trong dòng chảy giao diện (dưới dải treo máy, trên lời nhắc) để không đè thứ gì;
  // màn khác thì nằm giữa mép dưới (CSS ẩn đi ở các màn túi đồ, chợ, trận…). Đổi màn thì đặt lại.
  function place() {
    if (!btn) return;
    const ex = document.querySelector('.explore');
    const at = ex && ex.querySelector('.ex-hint');
    if (ex) { if (btn.parentNode !== ex || btn.nextSibling !== at) ex.insertBefore(btn, at); } else if (btn.parentNode !== document.body) document.body.append(btn);
  }
  function show(v) {
    if (btn) { if (v) btn.querySelector('small').textContent = `v${v}`; return; }
    btn = h('button', { class: 'update-pill', onclick: go }, h('i', { class: 'update-spin' }), h('b', {}, 'Có bản mới · Cập nhật'), h('small', {}, v ? `v${v}` : ''));
    place();
    const app = document.getElementById('app');
    if (app && typeof MutationObserver === 'function') new MutationObserver(place).observe(app, { childList: true });
  }
  async function go() {
    if (!btn || btn.classList.contains('busy')) return;
    btn.classList.add('busy');
    label('Đang tải bản mới…');
    const g = await reg();
    if (!g || !sw.controller) { reload(); return; } // chưa có service worker: tải lại là được bản mới
    try {
      let w = g.waiting || g.installing;
      if (!w) { await withTimeout(g.update(), 15000); w = g.waiting || g.installing; }
      const ok = w ? await settle(w, WAIT_INSTALL) : null;
      if (!w || ok === false || ok === null) {
        // không thấy bản mới để thay (máy chủ chưa kịp cập nhật) hoặc tải hỏng/quá lâu: để người chơi bấm lại sau
        btn.classList.remove('busy');
        label(ok === null && w ? 'Mạng chậm · bấm thử lại' : 'Chưa tải được · bấm thử lại');
        return;
      }
      label('Đang cập nhật…');
      if (w.state === 'activated' || w.state === 'activating' || sw.controller === w) { reload(); return; }
      sw.addEventListener('controllerchange', reload, { once: true }); // bản mới đã nhận trang: tải lại
      w.postMessage('skip-waiting');
      setTimeout(reload, 4000); // phòng khi không nghe được tin đổi bản
    } catch {
      reload();
    }
  }
  // bản mới đã tải xong và đang chờ (mở game lúc lần trước chưa bấm, hoặc vừa tải xong ở nền): hiện nút ngay
  reg().then((g) => {
    if (!g || !sw.controller) return;
    if (g.waiting) show('');
    g.addEventListener('updatefound', () => {
      const w = g.installing;
      if (w) settle(w, 30 * 60 * 1000).then((ok) => { if (ok && sw.controller && w !== sw.controller) show(''); });
    });
  });
  document.addEventListener('visibilitychange', check);
  setInterval(check, EVERY);
  setTimeout(check, 4000);
}
