// Tiện ích DOM nhỏ gọn
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function fmt(n) {
  return Math.round(n).toLocaleString('vi-VN');
}

// Số tiền ở góc màn hình: từ một triệu trở lên thì rút gọn (1,23tr; 4,5tỉ), luôn làm tròn xuống để không tưởng mình đủ tiền
export function fmtShort(n) {
  if (n < 1e6) return fmt(n);
  const [d, u] = n >= 1e9 ? [1e9, 'tỉ'] : [1e6, 'tr'];
  const v = n / d;
  const k = v >= 100 ? 1 : v >= 10 ? 10 : 100;
  return `${(Math.floor(v * k) / k).toLocaleString('vi-VN')}${u}`;
}

export function icon(svgString, cls = 'ico') {
  return h('span', { class: cls, html: svgString });
}

let toastTimer = null;
export function toast(msg, kind = '') {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast' }); document.body.append(t); }
  t.textContent = msg;
  t.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, 1800);
}

// Các dòng chữ bay lên một thoáng rồi tan (phần thưởng sau trận), không chặn thao tác.
// lines: mảng phần tử (mỗi phần tử một dòng)
export function floatUp(lines, { gap = 170, life = 2300 } = {}) {
  if (!lines.length) return;
  const box = h('div', { class: 'float-up' });
  lines.forEach((el, i) => { el.style.animationDelay = `${i * gap}ms`; el.style.animationDuration = `${life}ms`; box.append(el); });
  document.body.append(box);
  setTimeout(() => box.remove(), (lines.length - 1) * gap + life + 100);
}

// Hộp thoại. buttons: [{label, kind, value}] → Promise trả về value. body là hàm thì nhận được cách tự đóng: body(close)
export function modal({ title, body, buttons = [{ label: 'OK', value: true, kind: 'primary' }], dismissable = false, cls = '' }) {
  return new Promise((resolve) => {
    const close = (v) => { wrap.classList.add('closing'); setTimeout(() => wrap.remove(), 180); resolve(v); };
    if (typeof body === 'function') body = body((v) => close(v));
    const content = typeof body === 'string' ? h('div', { class: 'modal-body', html: body }) : h('div', { class: 'modal-body' }, body);
    const wrap = h('div', { class: 'modal-wrap', onclick: (e) => { if (dismissable && e.target === wrap) close(null); } },
      h('div', { class: `modal ${cls}` },
        title ? h('h2', {}, title) : null,
        content,
        h('div', { class: 'modal-actions' }, buttons.map((b) => h('button', { class: `btn ${b.kind || ''}`, disabled: b.disabled, onclick: () => close(b.value) }, b.label))),
      ));
    document.body.append(wrap);
  });
}
