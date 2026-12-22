// Chiêu riêng của 12 chủ tướng (MONS key). Luật chạy trong battle.js (bossMove); ở đây chỉ có tên, lời và số.
// first: lần ra tay thứ mấy thì tung lần đầu; every: mấy lần ra tay sau lại tung. tip: cách đối phó, hiện trước trận.
export const BOSS_MOVES = {
  bach_mi: { name: 'Dưỡng Khí Quyết', first: 3, every: 4, heal: 0.05, desc: 'Vận khí hồi 5% sinh lực', tip: 'Đang bị bỏng thì hồi được một nửa.' },
  quy_anh: { name: 'Phân Thân', first: 2, every: 4, dodge: 2, desc: 'Hoá bóng, né 2 đòn kiếm kế tiếp', tip: 'Tuyệt chiêu 2, 3 vạch vẫn đánh trúng.' },
  xich_dien: { name: 'Hổ Nộ', once: 0.5, rage: 0.3, desc: 'Còn nửa máu thì nổi giận, đánh đau thêm 30%', tip: 'Để dành chiêu lớn, dồn đòn lúc hắn còn nửa máu.' },
  tao_ba: { name: 'Gọi Gia Đinh', first: 2, every: 4, armor: 0.06, desc: 'Gia đinh che chắn, thêm giáp', tip: 'Chiêu 3 vạch xuyên giáp.' },
  thiet_ngu: { name: 'Giăng Lưới', first: 2, every: 3, lock: 6, turns: 3, desc: 'Lưới phủ 6 ô, không đổi chỗ được trong 3 nước', tip: 'Ăn bộ sát bên thì rách lưới.' },
  hoa_dien: { name: 'Hoa Độc', first: 2, every: 4, poison: [0.7, 3], desc: 'Rắc phấn độc, mất máu 3 lượt', tip: 'Giữ máu trên một nửa trước khi hắn rắc phấn.' },
  han_thuy: { name: 'Thủy Kính', first: 2, every: 4, mirror: 1, reflect: 0.3, desc: 'Gương nước dội lại 30% sát thương', tip: 'Lúc có gương thì gom linh khí, hồi máu, đừng tung chiêu lớn.' },
  thanh_y: { name: 'Vạn Kiếm Quy Tông', first: 3, every: 4, steal: 7, stealDmg: 0.22, desc: 'Hút tối đa 7 ô kiếm trên bàn rồi phóng trả', tip: 'Ăn bớt ô kiếm trước, ít ô kiếm thì đòn nhẹ.' },
  phan_quan: { name: 'Phán Tử Ấn', first: 2, every: 4, bomb: 4, blast: 0.22, desc: 'Yểm bùa lên một ô, 4 nước sau thì nổ', tip: 'Ăn mất ô có bùa là thoát.' },
  bang_phach: { name: 'Băng Phong Trận', first: 2, every: 4, lock: 9, turns: 3, ice: true, desc: 'Đóng băng 9 ô trong 3 nước', tip: 'Ăn bộ sát bên thì vỡ băng.' },
  loi_dinh: { name: 'Đoạt Linh Lôi', first: 2, every: 4, drain: 12, shatter: true, desc: 'Cướp 1 vạch linh khí và đánh tan giáp', tip: 'Đừng ôm linh khí lâu, có là dùng.' },
  doc_co: { name: 'Ma Công Đại Thành', once: 0.5, phase: true, every: 3, desc: 'Còn nửa máu thì nhập ma: giải mọi trạng thái, từ đó mượn chiêu của các chủ tướng khác', tip: 'Giữ một chiêu 3 vạch cho lúc hắn nhập ma.' },
};
export const DEMON_MOVES = ['han_thuy', 'phan_quan', 'thanh_y', 'bang_phach', 'loi_dinh']; // Độc Cô Ma Quân mượn sau khi nhập ma
export const moveOf = (enemy) => (enemy && enemy.rank === 'boss' && !enemy.floor && enemy.look && BOSS_MOVES[enemy.look.mon]) || null;
