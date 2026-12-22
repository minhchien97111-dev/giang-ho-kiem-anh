// Chạy nền khi cửa sổ game bị che hoặc thu nhỏ (máy tính).
// Lúc đó trình duyệt ngừng gọi requestAnimationFrame và hãm setTimeout (ít nhất 1 giây một lần, quá 5 phút còn 1 phút
// một lần), nên treo máy, Tự đánh đứng lại. Khi đang treo máy hoặc trận đang Tự đánh (keepRunning), một luồng phụ
// (Worker, trình duyệt không hãm) gõ nhịp khoảng 30 lần mỗi giây: chạy các khung hình và hẹn giờ của game thay trình duyệt.
// Đánh tay thì vẫn dừng như cũ khi cửa sổ bị che (trận chủ tướng có thanh hành động: không để địch đánh lúc không nhìn).
// Phải được nạp trước mọi tệp khác (dòng import đầu của main.js) để mọi requestAnimationFrame, setTimeout đi qua đây.
// iPhone, Android: trình duyệt dừng hẳn trang chạy nền, ở đây không làm gì được.

const nativeRAF = window.requestAnimationFrame.bind(window);
const nativeST = window.setTimeout.bind(window);
const nativeCT = window.clearTimeout.bind(window);
const TICK_MS = 33;

// Điều kiện được chạy nền: mỗi hàm trả về true (cần chạy), false, hoặc 'drop' (bỏ hẳn hàm này)
const keep = new Set();
// Trả về hàm hủy: màn chơi xong thì gọi ngay. Không gọi thì cả trận cũ (tấm vẽ ~25 MB) bị giữ lại tới lần ẩn game kế tiếp.
export function keepRunning(fn) { keep.add(fn); return () => keep.delete(fn); } // xét lại ở lần đổi trạng thái hiện/ẩn kế tiếp
function wanted() {
  let on = false;
  for (const fn of keep) {
    let v = false;
    try { v = fn(); } catch { v = 'drop'; }
    if (v === 'drop') keep.delete(fn);
    else if (v) on = true;
  }
  return on;
}
let bg = false; // đang chạy nền thay trình duyệt
export const runningInBackground = () => bg;

// requestAnimationFrame: gom vào hàng đợi; khung thật của trình duyệt hoặc nhịp nền đều xả hàng đợi
let rq = new Map();
let rid = 0;
let nativePending = false;
function flush(ts) {
  const q = rq;
  rq = new Map();
  for (const cb of q.values()) {
    try { cb(ts); } catch (e) { console.error(e); }
  }
}
// Nhịp vẽ (pace.js): gap > 0 thì bỏ qua các khung tới sớm hơn gap ms, mọi vòng vẽ của game cùng chậm lại một nhịp
let gap = 0;
let lastFlush = 0;
let watch = null;
export const setGap = (ms) => { gap = ms; };
export const watchFrames = (fn) => { watch = fn; };
function onNative(t) {
  if (watch) watch(t);
  if (gap && t > lastFlush && t - lastFlush < gap) { nativeRAF(onNative); return; }
  nativePending = false;
  lastFlush = t;
  flush(t);
}
window.requestAnimationFrame = (cb) => {
  const id = ++rid;
  rq.set(id, cb);
  if (!nativePending) {
    nativePending = true;
    nativeRAF(onNative);
  }
  return id;
};
window.cancelAnimationFrame = (id) => { rq.delete(id); };

// setTimeout: đang chạy nền thì hẹn giờ theo nhịp của luồng phụ (số hiệu từ 2^30 trở lên để phân biệt)
const tq = new Map();
let tid = 1 << 30;
window.setTimeout = (fn, ms = 0, ...args) => {
  if (!bg || typeof fn !== 'function') return nativeST(fn, ms, ...args);
  const id = ++tid;
  tq.set(id, { at: performance.now() + (+ms || 0), fn, args });
  return id;
};
window.clearTimeout = (id) => { if (!tq.delete(id)) nativeCT(id); };

// Luồng phụ: chỉ gõ nhịp khi cần (đang chạy nền, hoặc còn hẹn giờ chờ)
const SRC = 'let h=0;onmessage=(e)=>{clearInterval(h);h=e.data?setInterval(()=>postMessage(0),e.data):0;};';
let worker = null;
let ticking = false;
function setTicking(on) {
  if (on === ticking) return;
  try {
    if (!worker) {
      worker = new Worker(URL.createObjectURL(new Blob([SRC], { type: 'text/javascript' })));
      worker.onmessage = tick;
    }
    worker.postMessage(on ? TICK_MS : 0);
    ticking = on;
  } catch { worker = null; ticking = false; } // không tạo được luồng phụ: thôi, như trước
}
function refresh() {
  bg = document.visibilityState === 'hidden' && keep.size > 0 && wanted();
  setTicking(bg || tq.size > 0);
}
function tick() {
  const now = performance.now();
  if (tq.size) {
    for (const [id, t] of [...tq]) {
      if (t.at > now) continue;
      tq.delete(id);
      try { t.fn(...t.args); } catch (e) { console.error(e); }
    }
  }
  if (bg && rq.size) flush(now);
  refresh();
}
document.addEventListener('visibilitychange', refresh);
