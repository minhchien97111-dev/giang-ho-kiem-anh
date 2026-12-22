// Việc của máy: rung khi xếp hình, và báo khi khung hiển thị đổi cỡ.
let hapticsOn = true;
export function setHaptics(on) { hapticsOn = on; }

// iPhone Safari không cho trang web rung
export function haptic(kind = 'light') {
  if (!hapticsOn) return;
  try {
    if (!navigator.vibrate) return;
    if (kind === 'crit') navigator.vibrate([70, 40, 110]); // chí mạng: rung hai nhịp mạnh
    else navigator.vibrate(kind === 'heavy' ? 30 : 10);
  } catch { /* bỏ qua */ }
}

// Gọi fn khi khung hiển thị đổi (xoay máy, đổi cỡ cửa sổ). Trả về hàm hủy.
export function onViewChange(fn) {
  window.addEventListener('resize', fn);
  return () => window.removeEventListener('resize', fn);
}
