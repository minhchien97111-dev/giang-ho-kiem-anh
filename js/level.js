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
export const THEMES = [
  { id: 'lang', bg: 'nen_lang', soil: 'co', mood: 'day', far: 'hills', mid: 'paddy', ground: 'grass', plat: 'wood', trees: ['round', 'bamboo'], decor: ['hay', 'house', 'bush'], ptrees: ['cay', 'tre', 'lieu', 'dao'], pdecor: ['rom', 'bui', 'gieng', 'vo_ruou', 'bui_hoa'] },
  { id: 'uminh', bg: 'nen_uminh', soil: 'reu', mood: 'dusk', far: 'mountains', mid: 'forest', ground: 'mud', plat: 'stone', trees: ['banyan', 'pine'], decor: ['rock', 'stele', 'bush'], ptrees: ['quy', 'quy', 'tung'], pdecor: ['da_reu', 'bia', 'den', 'da'] },
  { id: 'hongthach', bg: 'nen_hongthach', soil: 'dado', mood: 'day', far: 'karst', mid: 'treeline', ground: 'laterite', plat: 'wood', trees: ['pine'], decor: ['rock', 'rock', 'bush'], ptrees: ['tung', 'phong'], pdecor: ['da', 'da_reu', 'bui'] },
  { id: 'thanh', bg: 'nen_thanh', soil: 'da', mood: 'dusk', far: 'hills', mid: 'rampart', ground: 'stone', plat: 'stone', trees: ['round', 'pine'], decor: ['stele', 'rock', 'well'], ptrees: ['lieu', 'cay', 'dao'], pdecor: ['den', 'gieng', 'vo_ruou', 'bia'] },
  { id: 'ho', bg: 'nen_ho', soil: 'co', mood: 'dawn', far: 'karst', mid: 'lake', ground: 'grass', plat: 'wood', trees: ['round', 'bamboo'], decor: ['reeds', 'rock', 'boat'], ptrees: ['lieu', 'tre', 'cay'], pdecor: ['lau', 'da', 'bui', 'den'] },
  { id: 'dao', bg: 'nen_dao', soil: 'co', mood: 'day', far: 'mountains', mid: 'treeline', ground: 'grass', plat: 'stone', trees: ['round'], decor: ['rock', 'bush', 'bush'], ptrees: ['dao', 'dao', 'cay'], pdecor: ['bui_hoa', 'da', 'den'] },
  { id: 'thac', bg: 'nen_thac', soil: 'co', mood: 'day', far: 'mountains', mid: 'forest', ground: 'grass', plat: 'stone', trees: ['pine', 'round'], decor: ['rock', 'bush'], ptrees: ['tung', 'cay', 'tre'], pdecor: ['da_reu', 'bui', 'mieu'] },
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

export function generateLevel(tIndex) {
  const theme = THEMES[tIndex % THEMES.length];
  const rng = makeRng(70001 + tIndex * 7919);
  const G = GROUND_Y;
  const ground = { x: 0, y: G, w: LEVEL_W, ground: true };
  const platforms = [];
  const tops = []; // chỗ đặt rương: [platform, độ cao]
  // ---- Cụm bậc nhảy trong vùng đồng (x 280..1760) ----
  let x = 290 + Math.floor(rng() * 60);
  let n = 0;
  while (x < 1600) {
    const type = n === 0 ? 'stairs' : pick(rng, ['stairs', 'stairs', 'arch', 'ledge']);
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
    } else {
      const p1 = { x, y: TIERS[0], w: 190 + Math.floor(rng() * 50) };
      platforms.push(p1);
      tops.push(p1);
      end = p1.x + p1.w;
    }
    if (end > 1780) {
      // cụm bậc này lấn vào chỗ phó tướng giữ cổng: bỏ đi
      platforms.length = before;
      tops.length = beforeTops;
      break;
    }
    x = end + 150 + Math.floor(rng() * 110);
    n++;
  }
  // ---- Rương báu: ưu tiên chỗ cao nhất ----
  tops.sort((a, b) => a.y - b.y || a.x - b.x);
  const chestSpots = tops.slice(0, 3);
  while (chestSpots.length < 3) chestSpots.push(platforms[chestSpots.length] || ground);
  const chests = chestSpots
    .map((p) => (p.ground ? { x: 600 + chestSpots.indexOf(p) * 300, y: G } : { x: Math.round(p.x + p.w * 0.62), y: p.y }))
    .sort((a, b) => a.x - b.x)
    .map((c, id) => ({ ...c, id }));

  // ---- Sông & cầu gỗ (vùng có sông) ----
  let bridge = null;
  if (theme.river) {
    const bx = 760 + Math.floor(rng() * 500);
    bridge = { x0: bx, x1: bx + 230 };
  }

  // ---- Quân địch ----
  const spawns = [];
  const guardXs = [500, 990, 1470].map((v) => v + Math.floor((rng() - 0.5) * 90));
  for (const gx of guardXs) spawns.push({ x: gx, y: G, minX: gx - 55, maxX: gx + 55, guard: true, surface: -1 });
  const wanderXs = [740, 1230, 1660].map((v) => v + Math.floor((rng() - 0.5) * 80));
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

  // ---- Trại giặc sau cổng ----
  const camp = {
    tents: [{ x: 2075, s: 0.9 }, { x: 2245, s: 0.95 }, { x: 2500, s: 1.25, main: true }],
    banners: [2010, 2160, 2340, 2585],
    fires: [2150, 2330],
    racks: [2120, 2290],
  };

  return {
    tIndex, theme, W: LEVEL_W, H: LEVEL_H, G, ground, platforms, chests, bridge, spawns, npcs, back, front, camp,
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
