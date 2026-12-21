// Lớp bọc Telegram Mini App. Mọi hàm đều chạy được cả khi mở bằng trình duyệt thường.
const WA = (typeof window !== 'undefined' && window.Telegram && window.Telegram.WebApp) || null;

export const inTelegram = !!(WA && WA.initData);
let hapticsOn = true;

export function initTelegram() {
  if (!WA) return;
  try {
    WA.ready();
    WA.expand();
    if (WA.isVersionAtLeast && WA.isVersionAtLeast('6.1')) {
      WA.setHeaderColor('#1b1411');
      WA.setBackgroundColor('#1b1411');
    }
    // Vuốt trên bàn cờ không được làm đóng Mini App
    if (WA.isVersionAtLeast && WA.isVersionAtLeast('7.7') && WA.disableVerticalSwipes) WA.disableVerticalSwipes();
    if (WA.isVersionAtLeast && WA.isVersionAtLeast('6.2')) WA.enableClosingConfirmation?.();
    // Telegram 8.0+ trên điện thoại: chơi toàn màn hình, xoay ngang máy là ra giao diện đánh ngang
    if (WA.isVersionAtLeast && WA.isVersionAtLeast('8.0') && ['android', 'ios'].includes(WA.platform) && !WA.isFullscreen) {
      WA.requestFullscreen?.();
    }
  } catch (e) {
    console.warn('Telegram init', e);
  }
}

// Gọi fn khi khung hiển thị đổi: xoay máy, vào/ra toàn màn hình, vùng an toàn thay đổi. Trả về hàm hủy.
const VIEW_EVENTS = ['viewportChanged', 'fullscreenChanged', 'safeAreaChanged', 'contentSafeAreaChanged'];
export function onViewChange(fn) {
  window.addEventListener('resize', fn);
  if (WA && WA.onEvent) for (const ev of VIEW_EVENTS) WA.onEvent(ev, fn);
  return () => {
    window.removeEventListener('resize', fn);
    if (WA && WA.offEvent) for (const ev of VIEW_EVENTS) WA.offEvent(ev, fn);
  };
}

export function telegramUserName() {
  const u = WA && WA.initDataUnsafe && WA.initDataUnsafe.user;
  return u ? (u.first_name || u.username || '') : '';
}

export function setHaptics(on) { hapticsOn = on; }

export function haptic(kind = 'light') {
  if (!hapticsOn) return;
  try {
    const H = WA && WA.HapticFeedback;
    const tgOk = H && WA.isVersionAtLeast('6.1');
    if (kind === 'crit') { // chí mạng: rung hai nhịp mạnh (iPhone Safari không cho trang web rung)
      if (tgOk) { H.impactOccurred('heavy'); setTimeout(() => H.impactOccurred('heavy'), 110); } else if (navigator.vibrate) navigator.vibrate([70, 40, 110]);
      return;
    }
    if (tgOk) {
      if (kind === 'success' || kind === 'error' || kind === 'warning') H.notificationOccurred(kind);
      else if (kind === 'select') H.selectionChanged();
      else H.impactOccurred(kind); // light | medium | heavy | rigid | soft
      return;
    }
    if (navigator.vibrate) navigator.vibrate(kind === 'heavy' ? 30 : 10);
  } catch { /* bỏ qua */ }
}

// Nút Back của Telegram
let backHandler = null;
export function setBack(fn) {
  if (!WA || !WA.BackButton || !WA.isVersionAtLeast('6.1')) { backHandler = fn; return; }
  if (backHandler) WA.BackButton.offClick(backHandler);
  backHandler = fn;
  if (fn) { WA.BackButton.onClick(fn); WA.BackButton.show(); }
  else WA.BackButton.hide();
}
export function hasNativeBack() {
  return !!(WA && WA.BackButton && WA.isVersionAtLeast && WA.isVersionAtLeast('6.1') && inTelegram);
}

// CloudStorage của Telegram (lưu theo tài khoản, đồng bộ giữa các máy)
export function cloudAvailable() {
  return !!(inTelegram && WA.CloudStorage && WA.isVersionAtLeast('6.9'));
}
export function cloudGet(key) {
  return new Promise((resolve) => {
    if (!cloudAvailable()) return resolve(null);
    try { WA.CloudStorage.getItem(key, (err, val) => resolve(err ? null : val || null)); } catch { resolve(null); }
  });
}
export function cloudSet(key, value) {
  return new Promise((resolve) => {
    if (!cloudAvailable()) return resolve(false);
    try { WA.CloudStorage.setItem(key, value, (err, ok) => resolve(!err && ok)); } catch { resolve(false); }
  });
}
export function cloudRemove(key) {
  return new Promise((resolve) => {
    if (!cloudAvailable()) return resolve(false);
    try { WA.CloudStorage.removeItem(key, (err, ok) => resolve(!err && ok)); } catch { resolve(false); }
  });
}

export function confirmDialog(message) {
  return new Promise((resolve) => {
    if (inTelegram && WA.showConfirm && WA.isVersionAtLeast('6.2')) WA.showConfirm(message, (ok) => resolve(!!ok));
    else resolve(window.confirm(message));
  });
}
