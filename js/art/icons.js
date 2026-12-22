// Biểu tượng: mọi hình đều vẽ tay (Flow), nằm ở img/do; ở đây chỉ còn hoạ tiết viền khung vẽ bằng SVG.
// chuyển màu nhiều nấc: lg('id', ['#a','#b',...], hướng)
const lg = (id, cs, x2 = 0, y2 = 1, x1 = 0, y1 = 0) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${cs.map((c, i) => `<stop offset="${(i / (cs.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const rg = (id, cs, cx = 0.35, cy = 0.28, r = 0.85) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${cs.map((c, i) => `<stop offset="${(i / (cs.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</radialGradient>`;
const P = (n) => n.toFixed(1);
const star = (cx, cy, R, r, n, off = -Math.PI / 2) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = off + (i * Math.PI) / n; const k = i % 2 ? r : R; return `${P(cx + Math.cos(a) * k)} ${P(cy + Math.sin(a) * k)}`; }).join('L')}Z`;

// Tranh tuyệt chiêu: hình tròn phủ kín mặt nút
const SKILL_ART = ['liet_hoa', 'thieu_thanh', 'hoa_long', 'hoi_xuan', 'thuy_thuan', 'bang_phong', 'loi_kich', 'loi_an', 'van_loi'];
// Tên biểu tượng, mỗi tên một tệp img/do/<tên>.webp
const PAINTED = new Set([
  ...SKILL_ART,
  'fire', 'water', 'bolt', 'heart', 'shield', 'star', 'lock', 'cc_so', 'cc_trung', 'cc_thuong', // hệ, máu, giáp, sao, khoá, bùa chuyển cấp
  ...[1, 2, 3, 4, 5].flatMap((n) => [`dao${n}`, `kiem${n}`, `truong${n}`, `giap${n}`, `non${n}`, `giay${n}`]),
  // trang bị theo dòng (bậc 3..12), vài hình bậc thấp, đồ bộ
  ...['dao', 'kiem', 'truong', 'giap', 'non', 'giay', 'nhan', 'day'].flatMap((k) => [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((t) => `tb_${k}_${t}`)),
  'tb_nhan_0', 'tb_nhan_1', 'tb_nhan_2', 'tb_day_0', 'tb_day_1', 'tb_day_2', 'tb_truong_1', 'tb_giap_1', 'tb_giay_1', 'tb_kiem_1',
  ...['ac_ma', 'huyen_vu', 'phong_anh', 'thai_cuc'].flatMap((b) => ['dao', 'kiem', 'truong', 'giap', 'non', 'giay', 'nhan', 'day'].map((k) => `bo_${b}_${k}`)),
  'nhan5', 'ngoc_boi5', 'mat_ht', 'mat_tb', 'mat_tt', 'mat_hn',
  ...Array.from({ length: 10 }, (_, i) => `da${i + 1}`),
  'bh_lam', 'bh_tim', 'bh_vang', 'bh_do', 'bh_bach', 'bh_ngu',
  'bua_ho', 'nhan', 'ngoc_boi', 'tui_gam', 'vong_ngoc', 'gourd', 'jar', 'anvil', 'bag', 'scroll', 'flag', 'coin',
  'dao', 'khien', 'sam', 'tien', 'ngoc', 'phu', 'trong', 'swords', 'binh_thuoc',
  // menu Tháp, Lôi đài, Thành tựu, Cài đặt; lực chiến, kim bài xếp hạng, linh đan, huy chương thành tựu
  'thap', 'loi_dai', 'kim_bai', 'banh_rang', 'linh_dan', 'luc_chien', 'huy_vang', 'huy_bac', 'huy_dong',
  'tu_dong', 'dong_ho', 'tam_dung', 'co_rong', // treo máy
  'ma_tinh', 'thuy_tien', 'dong_hanh', 'don_nhanh', 'den_dem', 'tay_luyen', 'ma_mon', 'nhanh_chieu', 'luoi', 'bang_khoa', 'phan_hoa', 'chieu_boss', 'o_no', 'o_quet', 'tim_thu', 'tui_dem',
  'dan_thu', 'thu_hon', 'sao_thu', 'to_trung', 'thu_pho', 'trung_linh', 'trung_than',
]);
export const isPainted = (name) => PAINTED.has(name);
export function addPainted(...names) { for (const n of names) PAINTED.add(n); }

const urlCache = new Map();
function cached(key, make) {
  let u = urlCache.get(key);
  if (!u) { u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(make())}`; urlCache.set(key, u); }
  return u;
}
export const iconURL = (name) => `img/do/${PAINTED.has(name) ? name : 'star'}.webp`;
// Ô xếp hình: kiếm, kim chung, nhân sâm, cổ tiền, linh ngọc, linh phù, hồ lô rượu — vẽ tay (Flow),
// quầng màu và bóng đổ vẽ sẵn trong ảnh img/o/<loại>.webp, khỏi dùng bộ lọc CSS cho 64 ô.
export const TILE_COLOR = { dao: '#ff6a52', khien: '#4aa4ff', sam: '#7be04a', tien: '#ffd24a', ngoc: '#3ff0d0', phu: '#c478ff', trong: '#ff8a3a' };
// Nạp sẵn 7 ảnh ô để lần vào trận đầu không bị chớp ô trống
export function preloadTiles() {
  if (typeof Image === 'undefined') return;
  for (const t of Object.keys(TILE_COLOR)) { const i = new Image(); i.src = `img/o/${t}.webp`; }
}
export const tileURL = (name) => `img/o/${name}.webp`;
export function iconImg(name, size = 20, cls = 'ic') {
  const img = document.createElement('img');
  img.src = iconURL(name);
  img.className = SKILL_ART.includes(name) ? `${cls} sk` : cls;
  img.alt = '';
  img.draggable = false;
  img.style.width = `${size}px`;
  img.style.height = `${size}px`;
  return img;
}
export const ICON_NAMES = [...PAINTED];

// ---------- Hoạ tiết trang trí cho khung, nạp thành biến CSS ----------
const CORNER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><defs>${lg('g', ['#fff3b4', '#f6bd3f', '#a8621a'], 1, 1)}${lg('j', ['#8ff5d8', '#12917c'], 1, 1)}</defs>
  <path d="M4 56 C0 40 1 22 9 11 C20 1 40 0 56 4 C52 11 44 12 37 11 C43 16 42 24 35 25 C30 26 26 22 28 18 C22 18 18 22 18 28 C22 26 26 30 25 35 C24 42 16 43 11 37 C12 44 11 52 4 56 Z" fill="url(#g)" stroke="#3a1a0c" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M8 46 C5 32 7 21 13 14 C21 7 33 5 46 8" fill="none" stroke="#fff8d4" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
  <circle cx="15" cy="15" r="6.2" fill="url(#j)" stroke="#3a1a0c" stroke-width="2"/><circle cx="13" cy="13" r="1.9" fill="#fff" opacity=".9"/></svg>`;
const CREST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><defs>${lg('g', ['#fff3b4', '#f6bd3f', '#a8621a'])}${rg('r', ['#ff9a7a', '#e8352c', '#8a1020'])}</defs>
  <path d="M60 4 C70 4 74 10 84 12 C94 14 104 10 118 20 C106 22 98 30 88 29 C80 28 74 34 60 36 C46 34 40 28 32 29 C22 30 14 22 2 20 C16 10 26 14 36 12 C46 10 50 4 60 4 Z" fill="url(#g)" stroke="#3a1a0c" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M14 19 C24 15 32 18 40 16 M106 19 C96 15 88 18 80 16" fill="none" stroke="#fff8d4" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="60" cy="20" r="11.5" fill="url(#r)" stroke="#3a1a0c" stroke-width="2"/><path d="${star(60, 20, 9, 3.8, 8)}" fill="#ffe27a"/></svg>`;
// hai ô cờ sáng–tối như bàn cờ đá: ô sáng ánh ngà, ô tối chìm xuống
const CELLS = (() => {
  const cell = (x, y, a, b, l) => `<rect x="${x + 1.5}" y="${y + 1.5}" width="47" height="47" rx="7" fill="${a}" fill-opacity="${b}" stroke="#f0dcb0" stroke-opacity="${l}" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${cell(0, 0, '#ecdcb4', 0.075, 0.1)}${cell(50, 50, '#ecdcb4', 0.075, 0.1)}${cell(50, 0, '#000', 0.24, 0.03)}${cell(0, 50, '#000', 0.24, 0.03)}</svg>`;
})();
// Vân mây chìm cho nền bảng
const CLOUDS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><g fill="none" stroke="#ffd98a" stroke-width="1.5" stroke-linecap="round" opacity=".10"><path d="M8 30 C8 18 24 16 28 26 C32 14 52 16 52 30 C62 24 72 36 62 42 H14 C4 42 2 32 8 30 Z M28 30 a5 5 0 1 1 -5 -5 M50 33 a5 5 0 1 1 -5 -5"/><path d="M72 66 C72 56 86 54 90 62 C94 52 110 56 110 66 C118 66 118 76 110 76 H76 C66 76 66 66 72 66 Z M90 67 a4 4 0 1 1 -4 -4"/></g></svg>`;

export function installOrnaments(root = document.documentElement) {
  const put = (k, svg) => root.style.setProperty(k, `url("${cached(k, () => svg)}")`);
  put('--orn-corner', CORNER);
  put('--orn-crest', CREST);
  put('--orn-cells', CELLS);
  put('--orn-clouds', CLOUDS);
}
