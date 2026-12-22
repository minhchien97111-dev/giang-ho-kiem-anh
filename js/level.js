// Bản đồ đi ngang (side-scroll) cho 12 vùng giang hồ: mặt đất, bậc đá/gỗ để nhảy lên, quân địch, rương, sơn trại.
// Chỉ là dữ liệu (không vẽ), cố định theo vùng nên test được trong Node.
import { makeRng, pick } from './rng.js';

// Tạm bỏ dân làng: lời chỉ đường và chuyện xưa của họ nằm trên bảng gỗ ở lối vào. Đổi thành true để hiện lại.
export const SHOW_NPCS = false;
export const LEVEL_W = 2600;
export const LEVEL_H = 720;
export const GROUND_Y = 560;
export const TIERS = [455, 350, 245];
export const PHYS = { gravity: 1500, jump: 620, walk: 150, run: 150, heroW: 20, heroH: 56 };
export const JUMP_HEIGHT = (PHYS.jump * PHYS.jump) / (2 * PHYS.gravity);
export const ENTRANCE_X = 70;
export const GATE_X = 1940;
export const GATE_W = 56;
export const GATE_H = 200;
export const ELITE_X = 1870;
export const BOSS_X = 2430;

// Mỗi vùng một cảnh. bg: ảnh toàn cảnh vẽ tay (img/canh/<bg>.webp), soil: dải đất vẽ tay (xem art/backdrops.js).
// far/mid/ground, trees, decor: cảnh và đồ vẽ bằng code, chỉ dùng khi ảnh chưa nạp xong.
// ptrees, pdecor: cây và đồ vẽ tay (xem art/props.js). plat: kiểu bậc nhảy (wood, stone, bamboo).
// river: có sông cắt ngang đường, qua bằng cầu gỗ (mặt cầu ngang mặt đất nên ai cũng đi qua được).
export const THEMES = [
  { id: 'lang', bg: 'nen_lang', soil: 'co', mood: 'day', far: 'hills', mid: 'paddy', ground: 'grass', plat: 'wood', trees: ['round', 'bamboo'], decor: ['hay', 'house', 'bush'], ptrees: ['cay', 'tre', 'lieu', 'dao'], pdecor: ['rom', 'bui', 'gieng', 'vo_ruou', 'bui_hoa'] },
  { id: 'uminh', bg: 'nen_uminh', soil: 'reu', mood: 'dusk', far: 'mountains', mid: 'forest', ground: 'mud', plat: 'stone', trees: ['banyan', 'pine'], decor: ['rock', 'stele', 'bush'], ptrees: ['quy', 'quy', 'tung'], pdecor: ['da_reu', 'bia', 'den', 'da'] },
  { id: 'hongthach', bg: 'nen_hongthach', soil: 'dado', mood: 'day', far: 'karst', mid: 'treeline', ground: 'laterite', plat: 'wood', trees: ['pine'], decor: ['rock', 'rock', 'bush'], ptrees: ['tung', 'phong'], pdecor: ['da', 'da_reu', 'bui'] },
  { id: 'thanh', bg: 'nen_thanh', soil: 'da', mood: 'dusk', far: 'hills', mid: 'rampart', ground: 'stone', plat: 'stone', trees: ['round', 'pine'], decor: ['stele', 'rock', 'well'], ptrees: ['lieu', 'cay', 'dao'], pdecor: ['den', 'gieng', 'vo_ruou', 'bia'] },
  { id: 'ho', bg: 'nen_ho', soil: 'co', mood: 'dawn', river: true, far: 'karst', mid: 'lake', ground: 'grass', plat: 'wood', trees: ['round', 'bamboo'], decor: ['reeds', 'rock', 'boat'], ptrees: ['lieu', 'tre', 'cay'], pdecor: ['lau', 'da', 'bui', 'den'] },
  { id: 'dao', bg: 'nen_dao', soil: 'co', mood: 'day', far: 'mountains', mid: 'treeline', ground: 'grass', plat: 'stone', trees: ['round'], decor: ['rock', 'bush', 'bush'], ptrees: ['dao', 'dao', 'cay'], pdecor: ['bui_hoa', 'da', 'den'] },
  { id: 'thac', bg: 'nen_thac', soil: 'co', mood: 'day', river: true, far: 'mountains', mid: 'forest', ground: 'grass', plat: 'stone', trees: ['pine', 'round'], decor: ['rock', 'bush'], ptrees: ['tung', 'cay', 'tre'], pdecor: ['da_reu', 'bui', 'mieu'] },
  { id: 'truc', bg: 'nen_truc', soil: 'co', mood: 'day', far: 'hills', mid: 'treeline', ground: 'grass', plat: 'bamboo', trees: ['bamboo', 'bamboo', 'round'], decor: ['rock', 'bush'], ptrees: ['tre', 'tre', 'tung'], pdecor: ['den', 'mieu', 'da_reu'] },
  { id: 'thienthe', bg: 'nen_thienthe', soil: 'da', mood: 'dawn', far: 'mountains', mid: 'forest', ground: 'stone', plat: 'stone', trees: ['pine'], decor: ['rock', 'stele'], ptrees: ['tung', 'phong'], pdecor: ['den', 'bia', 'da'] },
  { id: 'bang', bg: 'nen_bang', soil: 'tuyet', mood: 'day', far: 'mountains', mid: 'forest', ground: 'stone', plat: 'stone', trees: ['pine'], decor: ['rock'], ptrees: ['tuyet_tung'], pdecor: ['da', 'bia'] },
  { id: 'loiam', bg: 'nen_loiam', soil: 'tuyet', mood: 'dusk', far: 'mountains', mid: 'forest', ground: 'stone', plat: 'stone', trees: ['pine'], decor: ['rock', 'stele'], ptrees: ['tuyet_tung', 'quy'], pdecor: ['bia', 'den', 'da'] },
  { id: 'thienma', bg: 'nen_thienma', soil: 'da', mood: 'dusk', far: 'mountains', mid: 'rampart', ground: 'stone', plat: 'stone', trees: ['pine'], decor: ['rock', 'stele'], ptrees: ['quy', 'tuyet_tung'], pdecor: ['bia', 'da', 'den'] },
];

// Có nhảy từ mặt A lên mặt B được không (B cao hơn A)
export function canJump(a, b) {
  const rise = a.y - b.y;
  if (rise <= 0) return true;
  if (rise > JUMP_HEIGHT - 12) return false;
  const gap = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  return gap <= 55;
}

// Kiểu cụm bậc nhảy theo loại bậc của vùng (trọng số): tre dựng giàn cao, đá hay xây vòm, gỗ hay làm bậc thang
const CLUSTER_MIX = {
  wood: { stairs: 3, ledge: 2, arch: 1, double: 2, tower: 1 },
  stone: { stairs: 2, ledge: 1, arch: 3, double: 1, tower: 1 },
  bamboo: { stairs: 2, ledge: 1, arch: 1, double: 1, tower: 3 },
};
const TREE_KINDS = ['round', 'pine', 'bamboo', 'palm', 'banyan'];
function pickW(rng, mix) {
  const ks = Object.keys(mix);
  let r = rng() * ks.reduce((a, k) => a + mix[k], 0);
  for (const k of ks) { r -= mix[k]; if (r < 0) return k; }
  return ks[0];
}

// Mỗi vùng một bố cục riêng (lấy từ hạt giống của vùng): sông, cụm bậc, chỗ lính gác, quân tuần, trại giặc.
// Luật giữ nguyên ở mọi vùng: lính gác và quân tuần đứng trước cổng, phó tướng giữ cổng (ELITE_X), chủ tướng sau cổng (BOSS_X).
// Save chỉ lưu cổng đã mở và số hiệu rương (0..2) nên đổi bố cục không làm hỏng save.
export function generateLevel(tIndex) {
  const theme = THEMES[tIndex % THEMES.length];
  const rng = makeRng(70001 + tIndex * 7919);
  const G = GROUND_Y;
  const ground = { x: 0, y: G, w: LEVEL_W, ground: true };
  const platforms = [];
  const tops = []; // chỗ đặt rương: [platform, độ cao]

  // ---- Sông & cầu gỗ (vùng có sông): chọn chỗ trước để bậc nhảy tránh ra ----
  let bridge = null;
  if (theme.river) {
    const bx = 720 + Math.floor(rng() * 520);
    bridge = { x0: bx, x1: bx + 200 + Math.floor(rng() * 50) };
  }
  const onRiver = (a, b, pad = 30) => bridge && b > bridge.x0 - pad && a < bridge.x1 + pad;

  // ---- Cụm bậc nhảy trong vùng đồng (x 260..1780) ----
  const mix = CLUSTER_MIX[theme.plat] || CLUSTER_MIX.wood;
  const gapLo = 120 + Math.floor(rng() * 70);
  const gapHi = gapLo + 70 + Math.floor(rng() * 90);
  let x = 260 + Math.floor(rng() * 110);
  let n = 0;
  while (x < 1600) {
    const type = n === 0 ? 'stairs' : pickW(rng, mix);
    let end;
    const before = platforms.length;
    const beforeTops = tops.length;
    if (type === 'stairs') {
      const p1 = { x, y: TIERS[0], w: 120 + Math.floor(rng() * 30) };
      const p2 = { x: x + 92 + Math.floor(rng() * 20), y: TIERS[1], w: 110 };
      platforms.push(p1, p2);
      end = p2.x + p2.w;
      if (rng() < 0.65 && p2.x + 200 < 1760) {
        const p3 = { x: p2.x + 86 + Math.floor(rng() * 16), y: TIERS[2], w: 100 };
        platforms.push(p3);
        tops.push(p3);
        end = p3.x + p3.w;
      } else tops.push(p2);
    } else if (type === 'arch') {
      const p1 = { x, y: TIERS[0], w: 100 };
      const p2 = { x: x + 78, y: TIERS[1], w: 140 };
      const p3 = { x: x + 196, y: TIERS[0], w: 100 };
      platforms.push(p1, p2, p3);
      tops.push(p2);
      end = p3.x + p3.w;
    } else if (type === 'double') {
      // hai bậc thấp cách một khe nhỏ, bậc trên bắc ngang qua khe
      const w1 = 100 + Math.floor(rng() * 30);
      const p1 = { x, y: TIERS[0], w: w1 };
      const p3 = { x: x + w1 + 40 + Math.floor(rng() * 14), y: TIERS[0], w: 100 + Math.floor(rng() * 30) };
      const p2 = { x: x + w1 - 34, y: TIERS[1], w: 112 };
      platforms.push(p1, p2, p3);
      tops.push(p2);
      end = p3.x + p3.w;
    } else if (type === 'tower') {
      // giàn cao: ba tầng chồng zíc zắc
      const p1 = { x, y: TIERS[0], w: 104 };
      const p2 = { x: x + 64 + Math.floor(rng() * 16), y: TIERS[1], w: 100 };
      const p3 = { x: x + 6 + Math.floor(rng() * 12), y: TIERS[2], w: 96 };
      platforms.push(p1, p2, p3);
      tops.push(p3);
      end = p2.x + p2.w;
    } else {
      const p1 = { x, y: TIERS[0], w: 190 + Math.floor(rng() * 50) };
      platforms.push(p1);
      tops.push(p1);
      end = p1.x + p1.w;
    }
    const start = Math.min(...platforms.slice(before).map((p) => p.x));
    if (end > 1780 || onRiver(start, end)) {
      // cụm bậc này lấn vào chỗ phó tướng giữ cổng hoặc đè lên sông: bỏ đi
      platforms.length = before;
      tops.length = beforeTops;
      if (end > 1780) break;
      x = bridge.x1 + 50 + Math.floor(rng() * 60); // nhảy qua bên kia sông rồi xếp tiếp
      continue;
    }
    x = end + gapLo + Math.floor(rng() * (gapHi - gapLo));
    n++;
  }
  // ---- Rương báu: ưu tiên chỗ cao nhất ----
  tops.sort((a, b) => a.y - b.y || a.x - b.x);
  const chestSpots = tops.slice(0, 3);
  // thiếu chỗ cao thì đặt lên bậc khác chưa có rương (cao trước), hết bậc mới đặt dưới đất
  for (const p of [...platforms].sort((a, b) => a.y - b.y || a.x - b.x)) if (chestSpots.length < 3 && !chestSpots.includes(p)) chestSpots.push(p);
  while (chestSpots.length < 3) chestSpots.push(ground);
  const groundX = (k) => { const gx = 600 + k * 300; return onRiver(gx, gx) ? bridge.x1 + 60 : gx; };
  const chests = chestSpots
    .map((p, k) => (p.ground ? { x: groundX(k), y: G } : { x: Math.round(p.x + p.w * 0.62), y: p.y }))
    .sort((a, b) => a.x - b.x)
    .map((c, id) => ({ ...c, id }));

  // ---- Quân địch: ba lính gác chia đường làm bốn khúc, chỗ đứng khác nhau theo vùng ----
  const spawns = [];
  const g1 = 440 + Math.floor(rng() * 200);
  const g2 = g1 + 380 + Math.floor(rng() * 180);
  const g3 = Math.min(1720, g2 + 380 + Math.floor(rng() * 180));
  const guardXs = [g1, g2, g3];
  for (const gx of guardXs) spawns.push({ x: gx, y: G, minX: gx - 55, maxX: gx + 55, guard: true, surface: -1 });
  // quân tuần đi giữa hai lính gác; khúc cuối hẹp quá thì ra trước lính gác đầu
  const wanderXs = [(g1 + g2) / 2, (g2 + g3) / 2, g3 < 1580 ? (g3 + 1790) / 2 : (360 + g1) / 2]
    .map((v) => Math.round(v + (rng() - 0.5) * 80));
  wanderXs.forEach((wx, k) => {
    // Quân tuần có thể đứng trên bậc thấp gần đó
    const plat = platforms.find((p) => p.y === TIERS[0] && p.w >= 110 && Math.abs(p.x + p.w / 2 - wx) < 160 && !chests.some((c) => c.y === p.y && c.x >= p.x && c.x <= p.x + p.w));
    if (plat && k !== 1) {
      spawns.push({ x: plat.x + plat.w / 2, y: plat.y, minX: plat.x + 14, maxX: plat.x + plat.w - 14, guard: false, surface: platforms.indexOf(plat) });
    } else {
      spawns.push({ x: wx, y: G, minX: Math.max(260, wx - 130), maxX: Math.min(1800, wx + 130), guard: false, surface: -1 });
    }
  });

  // ---- Người dân (đang tắt, xem SHOW_NPCS) ----
  const npcs = SHOW_NPCS ? [{ x: 132, y: G, kind: 'villager', role: 'hint' }, { x: 320, y: G, kind: tIndex % 2 ? 'elder' : 'monk', role: 'lore' }] : [];

  // ---- Đồ trang trí phía sau & phía trước ----
  const back = [];
  let bxPos = 40 + rng() * 80;
  while (bxPos < 1880) {
    const k = rng() < 0.62 ? 'tree' : 'decor';
    const kind = k === 'tree' ? pick(rng, theme.trees) : pick(rng, theme.decor);
    const inRiver = bridge && bxPos > bridge.x0 - 40 && bxPos < bridge.x1 + 40;
    if (!inRiver && !(kind === 'boat' && !theme.river && theme.id !== 'coast')) {
      back.push({ k: kind, x: Math.round(bxPos), s: 0.85 + rng() * 0.35, seed: Math.floor(rng() * 1000), flip: rng() < 0.5 });
    }
    bxPos += 90 + rng() * 150;
  }
  const front = [];
  for (let fx = 20 + rng() * 40; fx < LEVEL_W - 20; fx += 50 + rng() * 90) {
    if (bridge && fx > bridge.x0 - 10 && fx < bridge.x1 + 10) continue;
    front.push({ k: rng() < 0.25 && theme.decor.includes('reeds') ? 'reeds' : rng() < 0.3 ? 'flowers' : 'tuft', x: Math.round(fx), seed: Math.floor(rng() * 1000) });
  }

  // ---- Đèn đá (ban đêm thắp sáng): đèn có sẵn trong đồ trang trí phía sau, thiếu thì dựng thêm dọc đường ----
  const lamps = [];
  for (const d of back) {
    if (TREE_KINDS.includes(d.k) || !theme.pdecor) continue;
    if (theme.pdecor[d.seed % theme.pdecor.length] === 'den') lamps.push({ x: d.x, s: d.s, own: false });
  }
  const busy = [...spawns.map((sp) => sp.x), ...chests.filter((c) => c.y === G).map((c) => c.x), 205];
  for (let lx = 290 + Math.floor(rng() * 120); lx < 1800 && lamps.length < 4; lx += 30) {
    if (lamps.some((l) => Math.abs(l.x - lx) < 240) || busy.some((v) => Math.abs(v - lx) < 45) || onRiver(lx - 20, lx + 20, 20)) continue;
    lamps.push({ x: lx, s: 0.9 + rng() * 0.15, own: true });
    lx += 240 + Math.floor(rng() * 160);
  }
  lamps.sort((a, b) => a.x - b.x);

  // ---- Trại giặc sau cổng: lều, cờ, lửa, giá binh khí xê dịch theo vùng; lều lớn luôn sau lưng chủ tướng ----
  const j = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const camp = {
    tents: [{ x: j(2050, 2100), s: 0.85 + rng() * 0.12 }, { x: j(2200, 2290), s: 0.9 + rng() * 0.12 }, { x: j(2490, 2530), s: 1.2 + rng() * 0.1, main: true }],
    banners: [j(1995, 2025), j(2140, 2180), j(2320, 2360), j(2570, 2590)],
    fires: rng() < 0.5 ? [j(2130, 2170), j(2320, 2350)] : [j(2140, 2180)],
    racks: rng() < 0.6 ? [j(2105, 2125), j(2280, 2300)] : [j(2290, 2320)],
  };
  if (rng() < 0.5) camp.banners.splice(1, 1); // trại nhỏ ít cờ hơn

  return {
    tIndex, theme, W: LEVEL_W, H: LEVEL_H, G, ground, platforms, chests, bridge, spawns, npcs, back, front, lamps, camp,
    entranceX: ENTRANCE_X,
    sign: { x: 205, y: G },
    gate: { x: GATE_X, w: GATE_W, h: GATE_H },
    elite: { x: ELITE_X, y: G },
    boss: { x: BOSS_X, y: G },
  };
}

// Kiểm tra mọi rương đều tới được bằng cách nhảy (dùng cho test)
export function reachableSurfaces(level) {
  const surfaces = [level.ground, ...level.platforms];
  const seen = new Set([0]);
  const q = [0];
  while (q.length) {
    const i = q.shift();
    surfaces.forEach((s, j) => {
      if (!seen.has(j) && canJump(surfaces[i], s)) { seen.add(j); q.push(j); }
    });
  }
  return surfaces.filter((_, i) => seen.has(i));
}
