// Chạy trước mã của game, chỉ có trong ứng dụng iPhone. Bù những việc iPhone không cho trang web làm:
// rung khi chạm, giữ màn hình sáng lúc treo máy (khỏi phát phim câm cho đỡ nóng), và cất thêm một bản lưu trong ứng dụng.
(() => {
  const may = window.webkit?.messageHandlers?.may;
  if (!may) return;
  const gui = (m) => { try { may.postMessage(m); } catch { /* bỏ qua */ } };
  const dat = (k, v) => { try { Object.defineProperty(navigator, k, { configurable: true, value: v }); } catch { /* bỏ qua */ } };

  dat('standalone', true); // game khỏi nhắc "Thêm vào MH chính"
  dat('vibrate', (p) => { gui({ k: 'rung', p: [].concat(p).map(Number) }); return true; });

  const giu = new Set();
  class Khoa extends EventTarget {
    type = 'screen';
    released = false;
    release() {
      if (!this.released) {
        this.released = true;
        giu.delete(this);
        gui({ k: 'sang', on: giu.size > 0 });
        this.dispatchEvent(new Event('release'));
      }
      return Promise.resolve();
    }
  }
  dat('wakeLock', { request: () => { const l = new Khoa(); giu.add(l); gui({ k: 'sang', on: true }); return Promise.resolve(l); } });
  gui({ k: 'sang', on: false }); // trang vừa tải lại: chưa ai xin giữ sáng

  // Bản lưu: mỗi lần game lưu thì ứng dụng cất một bản; bộ nhớ trang bị iPhone dọn mất thì lấy bản đó trả lại
  const KEY = 'colau_save_v1';
  const S = Storage.prototype;
  const ghi = S.setItem;
  const xoa = S.removeItem;
  const saoLuu = null/*SAO_LUU*/;
  try { if (saoLuu && !localStorage.getItem(KEY)) ghi.call(localStorage, KEY, saoLuu); } catch { /* bỏ qua */ }
  try { const dang = localStorage.getItem(KEY); if (dang) gui({ k: 'luu', v: dang }); } catch { /* bỏ qua */ } // cất ngay lúc mở, khỏi đợi lần lưu sau
  S.setItem = function (k, v) { ghi.call(this, k, v); if (k === KEY && this === localStorage) gui({ k: 'luu', v: String(v) }); };
  S.removeItem = function (k) { xoa.call(this, k); if (k === KEY && this === localStorage) gui({ k: 'xoa' }); };
})();
