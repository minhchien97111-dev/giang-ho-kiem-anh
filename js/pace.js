// Nhịp vẽ: khi nào vẽ 60 hình mỗi giây, khi nào 30 cho đỡ nóng máy.
// Điện thoại nóng thì tự hạ tốc độ, cả máy lag theo chứ không riêng game; vẽ 30 hình thì máy đồ hoạ chỉ phải làm một nửa.
// Vẽ 30 khi: bật "Đỡ nóng máy" trong Cài đặt; đang treo máy, tự leo tháp (không ai chạm); hoặc máy đang đuối.
import { setGap, watchFrames } from './bgclock.js';

export const GAP30 = 1000 / 30 - 4; // ms tối thiểu giữa hai hình (trừ 4 ms cho khung trình duyệt tới sớm)
const SPAN = 5000;    // xét máy có đuối không trên từng quãng 5 giây
const SLOW_MS = 21;   // trung bình mỗi khung trên 21 ms (dưới 48 hình/giây) là đuối
const REST = 180000;  // đã đuối thì vẽ 30 trong 3 phút rồi mới thử lại 60

// Bộ xét nhịp, tách riêng để kiểm thử. eco(), auto(): trả về true/false
export function makePace({ eco = () => false, auto = () => false } = {}) {
  let last = 0;
  let sum = 0;
  let n = 0;
  let restUntil = 0;
  let gap = 0;
  // gọi mỗi khung thật của trình duyệt, trả về khoảng cách tối thiểu giữa hai lần vẽ
  return (t) => {
    const dt = t - last;
    last = t;
    if (dt > 250 || dt <= 0) { sum = 0; n = 0; } // vừa mở lại game, đang đứng ở màn không vẽ gì: không tính
    else { sum += dt; n++; }
    if (sum >= SPAN) {
      if (!gap && sum / n > SLOW_MS) restUntil = t + REST;
      sum = 0; n = 0;
    }
    gap = eco() || auto() || t < restUntil ? GAP30 : 0;
    return gap;
  };
}
export function startPace(opts) {
  const step = makePace(opts);
  watchFrames((t) => setGap(step(t)));
}
