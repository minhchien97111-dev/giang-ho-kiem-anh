// Bản đồ giang hồ vẽ bằng Flow (img/canh/bando.webp, 768x1376). Toạ độ chuẩn hoá 0..1 theo ảnh.
export const MAP_IMG = 'img/canh/bando.webp';
export const MAP_ASPECT = 768 / 1376;
const P = (x, y) => ({ x: x / 768, y: y / 1376 });
// Vọng Hải Trấn: làng chài bến cảng góc dưới bên phải
export const HOME_NODE = P(662, 1066);
// 12 vùng theo thứ tự trong TERRITORIES
export const WORLD_NODES = [
  P(372, 936),  // Thanh Khê Thôn: làng ruộng bậc thang
  P(125, 1088), // U Minh Lâm: rừng tím, tháp cổ
  P(104, 726),  // Hồng Thạch Hạp: hẻm đá đỏ, cầu treo
  P(380, 748),  // Lạc Thủy Thành: thành có tường bao
  P(650, 692),  // Kinh Lôi Hồ: hồ và thủy đình
  P(640, 472),  // Đào Hoa Cốc
  P(396, 560),  // Phi Tuyền Cốc: thác nước, cầu đá
  P(130, 452),  // Tử Trúc Lâm
  P(468, 322),  // Thiên Thê: bậc đá, cổng núi
  P(440, 250),  // Hàn Băng Kiều: cầu băng
  P(262, 214),  // Lôi Âm Tháp
  P(340, 152),  // Thiên Ma Điện: đỉnh Tuyết Sơn
];
