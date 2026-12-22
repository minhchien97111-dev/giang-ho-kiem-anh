// Màn hình hành quân dạng đi ngang: chạy trái/phải, nhảy lên các bậc, quân địch đi tuần. Tới gần quân địch thì hiện nút Đánh,
// bấm mới vào trận. Quân bị hạ hiện lại ngay (hồi sinh liên tục) để luyện công.
import { generateLevel, canJump, PHYS, GATE_X, GATE_W, GATE_H, LEVEL_W } from './level.js';
import { MOODS, paintSky, paintFar, paintMid, paintGround, drawTree, treeBox, drawProp, propBox, drawPlatform, drawGate, drawRiverCut, drawBridge, sprite, blit } from './art/scenery.js';
import { drawFigure, ELEMENT_CLOTH } from './art/chars.js';
import { heroLook } from './wear.js';
import { iconImg } from './art/icons.js';
import { drawProp2, drawPropRow, drawPlatform2, preloadProps, platParts } from './art/props.js';
import { loadImg, imgReady, bgSrc, soilOf, topColor, edgeColor, drawPanorama, panoramaFor, drawSoil, skyFade, preloadTheme } from './art/backdrops.js';
import { INK, alpha, roundRectPath, makeCanvas, clamp } from './art/draw.js';
import { territoryRoster, ZONES, HARD_FROM, isHard, baseZone, LORE, ELEMENTS, ITEMS, itemName, xpToNext, CHAMP_CHANCE, MONS, lookSize, wideLook, foeGlow, glowTier } from './data.js';
import { mapState, isConquered, isTerritoryUnlocked, openChest, totalStones } from './state.js';
import { MAP_IMG, WORLD_NODES } from './art/worldmap.js';
import { h, modal, toast, sleep, fmt, fmtShort } from './ui.js';
import { haptic } from './device.js';
import { farmCfg, farmWants, setWake } from './farm.js';
import { createBots } from './exploreBots.js';
import { createExtras } from './exploreExtras.js';
import { PETS, petUnlocked } from './pets.js';
import { createFollower } from './petWalk.js';
import { createPetSprite, PET_H, PET_W } from './art/pets.js';

const STEP = 1 / 120;
const HALF = PHYS.heroW / 2;
const BANNER_COLOR = { hoa: '#c8402c', thuy: '#2f78c4', loi: '#6a45c8' };

// Tạo phiên hành quân mới (quân thường hồi sinh mỗi lần vào vùng)
export function newSession(S, tIndex) {
  const level = generateLevel(tIndex);
  const roster = territoryRoster(tIndex);
  const ms = mapState(S, tIndex);
  const mk = (id, enemy, sp, extra) => ({
    id, enemy, x: sp.x, y: sp.y, home: { x: sp.x, y: sp.y }, minX: sp.minX ?? sp.x, maxX: sp.maxX ?? sp.x,
    facing: -1, alive: true, stun: 0, timer: 400 + Math.random() * 1500, phase: Math.random() * 6, moving: 0, guard: false, ...extra,
  });
  const monsters = level.spawns.map((sp, i) => mk(`n${i}`, roster.normals[i], sp, { guard: sp.guard, k: i }));
  monsters.push(mk('elite', roster.elite, level.elite, { fixed: true, rank: 'elite' }));
  monsters.push(mk('boss', roster.boss, level.boss, { fixed: true, rank: 'boss' }));
  for (const m of monsters) rollChamp(roster, monsters, m);
  return {
    tIndex, level, roster, monsters,
    hero: { x: level.entranceX, y: level.G, facing: 1 },
    npcs: level.npcs.map((n, i) => ({ ...n, id: `p${i}`, facing: i ? -1 : 1, look: (i * 3 + tIndex) % 8 })),
  };
}

// Quân thường vừa xuất hiện có thể hoá tinh anh (mạnh hơn, rơi đồ quý); mỗi vùng tối đa 1 con cùng lúc
export function rollChamp(roster, monsters, m, rnd = Math.random) {
  if (m.k == null) return;
  const champ = !monsters.some((o) => o !== m && o.alive && o.champ) && rnd() < CHAMP_CHANCE;
  m.champ = champ;
  m.enemy = champ ? roster.champs[m.k] : roster.normals[m.k];
}

let iconsClosed = false; // hàng nút chức năng đang thu gọn (nhớ qua các lần vào map)
// Lớp cảnh vẽ bằng code (chỉ dùng khi ảnh nền vẽ tay chưa nạp xong): giữ lại cho lần sau vào cùng vùng, cùng cỡ màn,
// khỏi dựng lại ~20 MB mỗi lần đánh xong quay về map; đổi vùng, đổi cỡ thì bỏ hẳn bộ cũ
const keptLayers = { key: '', back: null, ground: null };
const freeCanvas = (c) => { if (c && c.width) { c.width = 0; c.height = 0; } };

// menu: các nút chức năng gọn ở góc trên ({ label, icon, tint, badge, go }); face: ảnh chân dung; onMe: bấm chân dung;
// onWorld: mở bản đồ giang hồ (đi quá mép trái cũng hỏi)
// canQuick(m), quickLeft(), onQuick(m, farm): hạ nhanh quân yếu ngay trên bản đồ, khỏi vào trận
// onFarm: mở bảng Tự động (treo máy); session.farm = { on, wins, losses, lossRow, xp, coins } giữ qua các trận
// Treo máy: cộng phần thưởng một trận thắng vào phiên đang treo (đá theo cấp, số nguyên liệu, số món đồ rơi).
// main.js gọi sau mỗi trận thắng lúc treo máy; dải "Đang treo máy" trên bản đồ hiện lại bằng farmLoot.
export function tallyFarm(f, r) {
  if (!f || !r) return f;
  if (r.stones && r.stones.n > 0) {
    f.stones ||= {};
    f.stones[r.stones.grade] = (f.stones[r.stones.grade] || 0) + r.stones.n;
  }
  const nm = (r.mats || []).reduce((a, m) => a + (m.n || 0), 0);
  if (nm) f.mats = (f.mats || 0) + nm;
  if (r.gear || r.gearDrop) f.gear = (f.gear || 0) + 1;
  if (r.pet) {
    const eggs = r.pet.egg.linh + r.pet.egg.than;
    if (eggs) f.egg = (f.egg || 0) + eggs;
    if (r.pet.dan) f.dan = (f.dan || 0) + r.pet.dan;
    if (r.pet.hon) f.hon = (f.hon || 0) + r.pet.hon;
  }
  return f;
}
// "Đá: 3×cấp 5, 1×cấp 6 · Nguyên liệu 4 · Đồ 1" (đá cấp thấp trước); chưa được gì thì chuỗi rỗng
export function farmLoot(f) {
  if (!f) return '';
  const out = [];
  const st = f.stones ? Object.keys(f.stones).map(Number).filter((g) => f.stones[g] > 0).sort((a, b) => a - b) : [];
  if (st.length) out.push(`Đá: ${st.map((g) => `${fmt(f.stones[g])}×cấp ${g}`).join(', ')}`);
  if (f.mats) out.push(`Nguyên liệu ${fmt(f.mats)}`);
  if (f.gear) out.push(`Đồ ${fmt(f.gear)}`);
  if (f.potions) out.push(`Mua ${fmt(f.potions)} thuốc (−${fmt(f.spent)} tiền)`);
  if (f.egg) out.push(`Trứng ${fmt(f.egg)}`);
  if (f.dan) out.push(`Linh Đan ${fmt(f.dan)}`);
  if (f.hon) out.push(`Thú Hồn ${fmt(f.hon)}`);
  return out.join(' · ');
}

export function startExplore(root, { S, session, onEncounter, persist, menu = [], face = null, onMe = null, onWorld = null, onFarm = null, powerNote = () => '', canQuick = () => false, quickLeft = () => 0, onQuick = () => false }) {
  const tIndex = session.tIndex;
  const t = ZONES[tIndex];
  const hard = isHard(tIndex);
  const level = session.level;
  const theme = level.theme;
  const mood = MOODS[theme.mood] || MOODS.day;
  // nền vẽ tay: ảnh toàn cảnh + dải đất; chưa nạp xong thì vẽ cảnh bằng code
  const BG = bgSrc(theme);
  const SOIL = soilOf(theme);
  const SOIL_H = 165; // chiều cao dải đất (đơn vị thế giới)
  const PAN0 = (tIndex * 173) % 400;
  preloadTheme(theme);
  // đồ vẽ tay của vùng này (cây, đồ nhỏ, sơn trại, bậc nhảy, rương, bảng gỗ)
  const pTree = (d) => (theme.ptrees ? theme.ptrees[d.seed % theme.ptrees.length] : null);
  const pDecor = (d) => (theme.pdecor ? theme.pdecor[d.seed % theme.pdecor.length] : null);
  preloadProps([...(theme.ptrees || []), ...(theme.pdecor || []), ...platParts(theme.plat), 'cong_dong', 'cong_mo', 'rao', 'leu', 'gia_vk', 'co', 'lua', 'ruong', 'ruong_mo', 'bien', 'lau']);
  const ms = mapState(S, tIndex);
  const weaponPlus = S.equip.weapon?.plus || 0; // vũ khí sáng theo cấp cường hoá
  const armorGlow = glowTier(S.equip.armor?.plus || 0); // người sáng toàn thân theo cấp cường hoá áo
  const heroEl = S.classId;
  const G = level.G;
  let running = true;
  let locked = false;

  // ---------- Giao diện ----------
  const canvas = h('canvas', { class: 'explore-canvas' });
  const mini = h('canvas', { class: 'ex-mini' });
  const goal = h('div', { class: 'ex-goal' });
  const walletEl = h('div', { class: 'wallet' });
  // Góc trái: chân dung, cấp, tên, thanh kinh nghiệm, tiền. Góc phải: hàng nút chức năng và tên vùng.
  const lvEl = h('span', { class: 'ex-lv' });
  const xpFill = h('i');
  const xpText = h('span');
  const meBtn = h('button', { class: 'ex-me', onclick: () => go(onMe) },
    h('span', { class: 'ex-face' }, h('span', { class: 'ex-face-in' }, face), lvEl),
    h('span', { class: 'ex-me-info' },
      h('b', {}, S.name),
      h('span', { class: 'ex-xp' }, xpFill, xpText),
      walletEl));
  const icons = h('div', { class: `ex-icons ${iconsClosed ? 'closed' : ''}` }, menu.map((m) =>
    h('button', { class: 'ex-ico', onclick: () => go(m.go) },
      h('span', { class: 'ex-orb', style: `--tint:${m.tint}` }, h('span', {}, iconImg(m.icon, 30)), m.badge ? h('i', { class: 'ex-dot' }) : null),
      h('small', {}, m.label))));
  // Bản đồ nhỏ góc phải: một góc tranh giang hồ quanh vùng đang đứng, chạm vào mở bản đồ thế giới
  function miniMap() {
    const MW = 340, MH = Math.round(MW * 1376 / 768); // tranh bando.webp thu nhỏ còn rộng 340px
    const here = WORLD_NODES[baseZone(tIndex)];
    const from = tIndex - baseZone(tIndex); // Ác mộng dùng chung tranh với vùng thường
    const inner = h('div', { class: 'mm-inner', style: {
      width: `${MW}px`, height: `${MH}px`, backgroundImage: `url(${MAP_IMG})`,
      left: `clamp(calc(100% - ${MW}px), calc(50% - ${Math.round(here.x * MW)}px), 0px)`,
      top: `clamp(calc(100% - ${MH}px), calc(50% - ${Math.round(here.y * MH)}px), 0px)`,
    } }, WORLD_NODES.map((n, i) => (from + i === tIndex || !isTerritoryUnlocked(S, from + i) ? null
      : h('i', { class: `mm-dot ${isConquered(S, from + i) ? 'done' : ''}`, style: { left: `${n.x * MW}px`, top: `${n.y * MH}px` } }))),
    h('i', { class: 'mm-here', style: { left: `${here.x * MW}px`, top: `${here.y * MH}px` } }));
    return h('button', { class: 'ex-map', 'aria-label': 'Mở bản đồ giang hồ', onclick: () => go(onWorld) },
      inner,
      h('span', { class: 'mm-tag' }, tIndex === 0 ? 'Làng tân thủ' : `${hard ? 'Ác mộng' : 'Vùng'} ${baseZone(tIndex) + 1}/${HARD_FROM}`),
      h('span', { class: 'mm-name' }, ZONES[baseZone(tIndex)].place));
  }
  const fold = h('button', { class: `ex-fold ${iconsClosed ? 'closed' : ''}`, 'aria-label': 'Thu gọn', onclick: () => {
    iconsClosed = !iconsClosed;
    icons.classList.toggle('closed', iconsClosed);
    fold.classList.toggle('closed', iconsClosed);
    haptic('select');
  } });
  const btnL = h('button', { class: 'cbtn c-left', 'aria-label': 'Sang trái' });
  const btnR = h('button', { class: 'cbtn c-right', 'aria-label': 'Sang phải' });
  const btnJ = h('button', { class: 'cbtn c-jump', 'aria-label': 'Nhảy' });
  const btnA = h('button', { class: 'act-btn hide' });
  const btnQ = h('button', { class: 'act-btn quick hide', onclick: () => { if (actTarget) quickHit(actTarget.it.ref); } });
  // Treo máy: nút mở bảng Tự động, và dải trạng thái khi đang treo
  const farmOn = () => !!(session.farm && session.farm.on);
  const btnAuto = onFarm ? h('button', { class: `ex-auto ${farmOn() ? 'on' : ''}`, 'aria-label': 'Tự động', onclick: () => go(onFarm) },
    h('span', { class: 'ex-auto-orb' }, iconImg('tu_dong', 40)), h('small', {}, 'Tự động')) : null;
  const farmPill = h('div', { class: 'farm-pill hide' });
  function farmHud(text) {
    const on = farmOn();
    btnAuto && btnAuto.classList.toggle('on', on);
    farmPill.classList.toggle('hide', !on);
    if (!on) return;
    const f = session.farm;
    const loot = farmLoot(f);
    farmPill.replaceChildren(
      h('span', { class: 'fp-dot' }),
      h('span', { class: 'fp-text' }, h('b', {}, text || 'Đang treo máy'), h('small', {}, `Thắng ${f.wins}${f.losses ? ` · thua ${f.losses}` : ''} · +${fmt(f.xp)} KN · +${fmt(f.coins)} tiền`),
        loot ? h('small', { class: 'fp-loot' }, loot) : null),
      h('button', { class: 'btn tiny danger', onclick: () => stopFarm('Đã dừng treo máy') }, 'Dừng'));
  }
  const hint = h('div', { class: `ex-hint ${S.settings.hint ? 'hide' : ''}` }, 'Giữ ◀ ▶ để đi, ▲ để nhảy · tới gần quân địch thì bấm Đánh');
  // Đi được một lần là biết cách rồi: nhớ vào save, từ sau khỏi nhắc
  const hideHint = () => { hint.classList.add('hide'); if (!S.settings.hint) { S.settings.hint = true; persist(); } };
  const wrap = h('div', { class: `explore mood-${theme.mood} ${hard ? 'hard' : ''}` },
    canvas,
    h('div', { class: 'ex-top' },
      meBtn,
      h('div', { class: 'ex-right' },
        miniMap(),
        h('div', { class: 'ex-bar' }, fold, icons))),
    h('div', { class: 'ex-sub' }, goal, mini),
    h('div', { class: 'ctl ctl-left' }, btnL, btnR),
    h('div', { class: 'ctl ctl-right' }, btnQ, btnA, btnJ),
    btnAuto,
    farmPill,
    hint,
    h('div', { class: 'ex-flash' }));
  root.replaceChildren(wrap);
  // Rời màn đi đường sang màn khác (nhân vật, chợ, bản đồ…): dừng vòng lặp, nhớ chỗ đứng
  function go(fn) {
    if (locked || !fn) return;
    haptic('light');
    auto = null;
    input.left = input.right = false;
    stop();
    session.hero = { x: hero.x, y: hero.ground ? hero.y : surfaces[hero.surf].y, facing: hero.facing };
    fn();
  }

  function refreshHud() {
    const conq = isConquered(S, tIndex);
    const elite = session.monsters.find((m) => m.id === 'elite');
    let text;
    const nxt = ZONES[tIndex + 1];
    if (conq && nxt && !isConquered(S, tIndex + 1)) text = `Đã dẹp yên · mở Giang hồ để tới ${nxt.place}`;
    else if (conq) text = 'Đã dẹp yên. Luyện công, tìm rương báu.';
    else if (!ms.gate) text = `Hạ ${elite.enemy.name} giữ cổng trại`;
    else text = `Vào trại, đánh bại ${t.lord}`;
    goal.replaceChildren(h('span', { class: 'goal-text' }, text), h('span', { class: 'chest-count' }, iconImg('star', 14), ` ${ms.chests.length}/${level.chests.length}`));
    walletEl.replaceChildren(iconImg('coin', 16), fmtShort(S.coins), iconImg('da1', 16), fmtShort(totalStones(S)));
    const k = Math.max(0, Math.min(1, S.xp / xpToNext(S.level))) * 100; // hạ nhanh, mở rương ngay trên bản đồ cũng lên cấp được
    lvEl.textContent = String(S.level);
    xpFill.style.width = `${k}%`;
    xpText.textContent = `${k.toFixed(1).replace('.', ',')}%`;
  }
  refreshHud();

  // ---------- Bề mặt đứng ----------
  const surfaces = [level.ground, ...level.platforms];
  const surfAt = (x, y) => {
    // bề mặt mà chân đang chạm (y trùng)
    for (let i = surfaces.length - 1; i >= 0; i--) {
      const s = surfaces[i];
      if (Math.abs(s.y - y) < 1 && x >= s.x - 4 && x <= s.x + s.w + 4) return i;
    }
    return 0;
  };
  const gateLimit = () => (ms.gate ? LEVEL_W - 20 : GATE_X - GATE_W / 2 - HALF - 4);

  // ---------- Thực thể ----------
  const hero = {
    x: session.hero.x, y: session.hero.y, vx: 0, vy: 0, facing: session.hero.facing || 1,
    ground: true, surf: 0, phase: 0, drop: 0, coyote: 0, jumpBuf: 0, land: 0,
  };
  hero.surf = surfAt(hero.x, hero.y);
  const monsters = session.monsters;
  const npcs = session.npcs;
  const halfOf = (m) => (m.enemy.look.mon ? Math.max(11, Math.min(26, lookSize(m.enemy.look)[1] * 0.32)) : m.enemy.look.beast ? (m.enemy.look.beast === 'tiger' ? 24 : 20) : 11);
  // chiều cao tới chỗ đặt tên (yêu thú bay thì cao thêm)
  const tagH = (m) => { const k = m.enemy.look.mon && MONS[m.enemy.look.mon]; return k ? k.h + (k.fly ? 20 : 12) : m.enemy.look.beast ? 62 : m.rank === 'boss' ? 90 : 74; };

  // ---------- Điều khiển ----------
  const input = { left: false, right: false };
  let auto = null; // lái tự động khi chạm màn hình
  let leaveAsked = false;

  function jump() {
    if (locked) return;
    hero.jumpBuf = 0.15;
  }
  function doJump() {
    hero.vy = -PHYS.jump;
    hero.ground = false;
    hero.coyote = 0;
    hero.jumpBuf = 0;
    puff(hero.x, hero.y, 4);
    haptic('select');
  }
  function dropDown() {
    if (hero.ground && hero.surf > 0) {
      hero.drop = 0.25;
      hero.ground = false;
    }
  }

  // Lập đường đi qua các bậc: BFS trên đồ thị bề mặt
  const gapOf = (a, b) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  // quiet: treo máy tự lập đường, không báo lỗi, không đánh dấu chỗ chạm. Trả về true nếu tới được
  function planTo(targetSurf, targetX, pending = null, quiet = false) {
    const marker = quiet ? null : { x: targetX, y: surfaces[targetSurf].y, t: performance.now() };
    if (!hero.ground) { auto = { steps: [], targetSurf, targetX, pending, wait: 0, replan: true, quiet, marker }; return true; }
    const from = hero.surf;
    const prev = new Map([[from, -1]]);
    const q = [from];
    while (q.length) {
      const i = q.shift();
      if (i === targetSurf) break;
      const a = surfaces[i];
      surfaces.forEach((s2, j) => {
        if (prev.has(j)) return;
        const ok = s2.y < a.y ? canJump(a, s2) : s2.y > a.y || gapOf(a, s2) <= 80;
        if (ok) { prev.set(j, i); q.push(j); }
      });
    }
    if (!prev.has(targetSurf)) { if (!quiet) { haptic('warning'); toast('Không tới được chỗ đó'); } auto = null; return false; }
    const steps = [];
    for (let i = targetSurf; i !== from; i = prev.get(i)) steps.unshift(i);
    auto = { steps, from, targetSurf, targetX, pending, wait: 0, quiet, marker };
    return true;
  }

  // Tính hướng đi của chế độ lái tự động
  function autopilot(dt) {
    if (!auto) return 0;
    auto.wait += dt;
    if (auto.wait > 8) { auto = null; return 0; }
    if (!hero.ground) {
      const next = surfaces[auto.steps.length ? auto.steps[0] : auto.targetSurf];
      const tx = auto.landX ?? clamp(auto.targetX, next.x + 10, next.x + next.w - 10);
      return Math.abs(tx - hero.x) < 4 ? 0 : Math.sign(tx - hero.x);
    }
    if (auto.steps.length && hero.surf === auto.steps[0]) {
      auto.steps.shift();
      auto.from = hero.surf;
      auto.landX = null;
    } else if (auto.replan || hero.surf !== auto.from) {
      // rơi xuống chỗ khác dự tính: tính lại đường
      const old = auto;
      if ((old.tries || 0) >= 4) { auto = null; return 0; }
      planTo(old.targetSurf, old.targetX, old.pending, old.quiet);
      if (auto) { auto.tries = (old.tries || 0) + 1; auto.marker = old.marker; auto.wait = old.wait; }
      return 0;
    }
    if (!auto.steps.length) {
      if (hero.surf !== auto.targetSurf) { auto = null; return 0; }
      const tx = auto.targetX;
      if (Math.abs(tx - hero.x) < 5) {
        const p = auto.pending;
        auto = null;
        if (p) interact(p);
        return 0;
      }
      return Math.sign(tx - hero.x);
    }
    const a = surfaces[hero.surf];
    const b = surfaces[auto.steps[0]];
    const finalX = auto.steps.length === 1 ? auto.targetX : b.x + b.w / 2;
    const land = clamp(finalX, b.x + 14, b.x + b.w - 14);
    if (b.y < a.y) {
      // nhảy lên: đứng ngay dưới bậc trên (nếu chồng nhau) hoặc ở mép gần nhất
      const lo = Math.max(a.x + 6, b.x + 14);
      const hi = Math.min(a.x + a.w - 6, b.x + b.w - 14);
      const take = lo <= hi ? clamp(finalX, lo, hi) : b.x > a.x ? a.x + a.w - 8 : a.x + 8;
      auto.landX = lo <= hi ? take : land;
      if (Math.abs(take - hero.x) < 7) {
        if (hero.jumpBuf <= 0) hero.jumpBuf = 0.1;
        return Math.abs(auto.landX - hero.x) < 4 ? 0 : Math.sign(auto.landX - hero.x);
      }
      return Math.sign(take - hero.x);
    }
    auto.landX = land;
    if (b.y === a.y) {
      // cùng độ cao: nhảy qua khe
      const dir = Math.sign(land - hero.x) || 1;
      const edge = dir > 0 ? a.x + a.w - 8 : a.x + 8;
      if ((dir > 0 && hero.x >= edge) || (dir < 0 && hero.x <= edge)) { if (hero.jumpBuf <= 0) hero.jumpBuf = 0.1; }
      return dir;
    }
    // đi xuống: thả người nếu bậc dưới nằm ngay dưới chân, nếu không thì đi ra mép
    if (hero.surf > 0 && hero.x >= b.x + 6 && hero.x <= b.x + b.w - 6) {
      dropDown();
      return 0;
    }
    return Math.sign(land - hero.x) || 1;
  }

  // ---------- Vật lý ----------
  function physics(dt) {
    let dir = 0;
    if (!locked) {
      const manual = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (manual) { auto = null; dir = manual; } else dir = autopilot(dt);
    }
    const target = dir * PHYS.walk;
    const acc = hero.ground ? 1400 : 900;
    if (hero.vx < target) hero.vx = Math.min(target, hero.vx + acc * dt);
    else if (hero.vx > target) hero.vx = Math.max(target, hero.vx - acc * dt);
    if (dir) hero.facing = dir;
    // nhảy (có đệm & khoảng "coyote" sau khi rời mép)
    if (hero.jumpBuf > 0) hero.jumpBuf -= dt;
    if (hero.coyote > 0) hero.coyote -= dt;
    if (hero.drop > 0) hero.drop -= dt;
    if (!locked && hero.jumpBuf > 0 && (hero.ground || hero.coyote > 0)) doJump();
    // ngang
    const px = hero.x;
    hero.x += hero.vx * dt;
    const right = gateLimit();
    if (hero.x > right) { hero.x = right; hero.vx = 0; if (!ms.gate && dir > 0 && !auto) bumpGate(); }
    if (hero.x < 14) {
      hero.x = 14;
      hero.vx = 0;
      if (dir < 0 && !leaveAsked && !auto) { leaveAsked = true; askLeave(); }
    }
    if (hero.x > 40) leaveAsked = false;
    // rời mép bậc
    if (hero.ground) {
      const s = surfaces[hero.surf];
      if (hero.surf > 0 && (hero.x < s.x - 4 || hero.x > s.x + s.w + 4)) {
        hero.ground = false;
        hero.coyote = 0.08;
      } else if (hero.drop <= 0) {
        hero.y = s.y;
        hero.vy = 0;
        return px;
      }
    }
    // dọc
    const py = hero.y;
    hero.vy = Math.min(hero.vy + PHYS.gravity * dt, 900);
    hero.y += hero.vy * dt;
    if (hero.vy >= 0) {
      for (let i = surfaces.length - 1; i >= 0; i--) {
        const s = surfaces[i];
        if (hero.drop > 0 && i === hero.surf) continue;
        if (py <= s.y + 0.5 && hero.y >= s.y && hero.x >= s.x - 4 && hero.x <= s.x + s.w + 4) {
          const fall = hero.vy;
          hero.y = s.y;
          hero.vy = 0;
          hero.ground = true;
          hero.surf = i;
          hero.drop = 0;
          if (fall > 380) { puff(hero.x, hero.y, 5); hero.land = 0.12; }
          break;
        }
      }
    }
    return px;
  }

  // ---------- Hiệu ứng ----------
  const fx = [];
  const slashes = []; // vệt chém khi hạ nhanh
  function puff(x, y, n) {
    for (let i = 0; i < n; i++) fx.push({ k: 'dust', x: x + (Math.random() - 0.5) * 14, y: y - 2, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, life: 0.45, age: 0 });
  }
  function sparkle(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      fx.push({ k: 'spark', x, y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70 - 40, life: 0.8, age: 0 });
    }
  }

  // ---------- Tương tác ----------
  const sign = { kind: 'sign', x: level.sign.x, y: G };
  function nearbyInteractable() {
    const cands = [];
    for (const n of npcs) cands.push({ kind: 'npc', ref: n, x: n.x, y: n.y });
    cands.push(sign);
    const conq = isConquered(S, tIndex);
    for (const m of monsters) {
      if (!m.alive) continue;
      const reach = halfOf(m) + HALF + 34;
      // chủ tướng đã hàng thì là tỉ thí; còn lại là đánh
      cands.push({ kind: m.rank === 'boss' && conq ? 'duel' : 'monster', ref: m, x: m.x, y: m.y, reach, dy: 30 });
    }
    if (!ms.gate && hero.x > gateLimit() - 30) cands.push({ kind: 'gate', x: gateLimit(), y: G });
    for (const c of extras.cands()) cands.push(c); // rương vàng, người buôn
    let best = null;
    for (const c of cands) {
      const d = Math.abs(c.x - hero.x);
      // ưu tiên quân địch hơn bảng gỗ, người làng đứng gần
      const score = d - (c.kind === 'monster' || c.kind === 'duel' ? 30 : 0);
      if (d < (c.reach || 38) && Math.abs(c.y - hero.y) < (c.dy || 6) && (!best || score < best.score)) best = { ...c, d, score };
    }
    return best;
  }
  const ACT_LABEL = { npc: 'Trò chuyện', sign: 'Đọc bảng', duel: 'Tỉ thí', gate: 'Cổng trại', monster: 'Đánh', gold: 'Mở rương', merchant: 'Mua bán' };
  let actTarget = null;
  function updateActionButton() {
    const it = locked ? null : nearbyInteractable();
    const key = it ? `${it.kind}:${it.ref?.id || ''}` : '';
    if (key === (actTarget?.key || '')) { if (it) actTarget.it = it; return; }
    actTarget = it ? { key, it } : null;
    btnA.classList.toggle('hide', !it);
    btnA.classList.toggle('fight', !!it && (it.kind === 'monster' || it.kind === 'duel'));
    const q = !!it && it.kind === 'monster' && canQuick(it.ref);
    btnQ.classList.toggle('hide', !q);
    if (q) { const n = quickLeft(); btnQ.classList.toggle('empty', !n); btnQ.replaceChildren(iconImg('don_nhanh', 20), h('b', {}, 'Hạ nhanh'), h('small', {}, `còn ${n}`)); }
    if (!it) return;
    if (it.kind === 'monster' || it.kind === 'duel') {
      const e = it.ref.enemy;
      const gap = e.level - S.level;
      btnA.replaceChildren(h('b', {}, ACT_LABEL[it.kind]), h('small', { class: gap >= 3 ? 'danger' : gap > 0 ? 'warn' : '' }, `${e.name} · Cấp ${e.level}`));
    } else btnA.replaceChildren(h('b', {}, ACT_LABEL[it.kind]));
  }

  async function interact(it) {
    if (locked || !it) return;
    if (it.kind === 'npc') return talk(it.ref);
    if (it.kind === 'gold' || it.kind === 'merchant') { locked = true; try { await extras.interact(it); } finally { locked = false; } return; }
    if (it.kind === 'sign') {
      locked = true;
      const more = npcs.length ? '' : `<p>${hintText()}</p><p class="muted small">${LORE[tIndex % LORE.length]}</p>`;
      await modal({ title: t.place, body: `<p class="story">${t.ally ? `${t.lord} (${t.title}) ẩn cư ở đây.` : `${t.place} do ${t.title} ${t.lord} chiếm giữ.`}</p><p>${t.intro}</p>${more}`, dismissable: true });
      locked = false;
      return;
    }
    if (it.kind === 'duel' || it.kind === 'monster') return encounter(it.ref, true);
    if (it.kind === 'chest') return;
    if (it.kind === 'gate') bumpGate(true);
  }
  let gateBumpT = 0;
  function bumpGate(force = false) {
    const now = performance.now();
    if (!force && now - gateBumpT < 2500) return;
    gateBumpT = now;
    const elite = monsters.find((mm) => mm.id === 'elite');
    toast(`Cổng trại đóng chặt. Hạ ${elite.enemy.name} để mở cổng.`);
    haptic('warning');
  }

  function hintText() {
    if (isConquered(S, tIndex)) return `Nhờ thiếu hiệp mà ${t.place} đã yên. Bà con đội ơn lắm!`;
    if (ms.gate) return `Cổng trại mở rồi! ${t.lord} đang ở trong lều chỉ huy. Cẩn thận, hắn dùng hệ ${ELEMENTS[t.element].name}.`;
    return `Lính gác đứng dọc đường, có đứa còn trèo lên mấy bậc cao. Cuối đường, ${monsters.find((m) => m.id === 'elite').enemy.name} giữ cổng trại của ${t.lord}. Hạ được hắn thì cổng mở.`;
  }
  async function talk(n) {
    locked = true;
    haptic('light');
    n.facing = hero.x < n.x ? -1 : 1;
    const text = n.role === 'hint' ? hintText() : LORE[tIndex % LORE.length];
    await modal({ title: n.kind === 'villager' ? 'Dân làng' : n.kind === 'monk' ? 'Nhà sư' : 'Cụ đồ', body: `<p class="story">${text}</p>`, dismissable: true });
    locked = false;
  }

  function takeChest(c) {
    if (ms.chests.includes(c.id)) return;
    const got = openChest(S, tIndex, c.id);
    if (!got) return;
    persist();
    haptic('success');
    sparkle(c.x, c.y - 14);
    const parts = [];
    if (got.coins) parts.push(`+${got.coins} tiền`);
    if (got.stones) parts.push(`+${got.stones.n} đá ${got.stones.grade}`);
    if (got.item) parts.push(`+1 ${itemName(got.item, S.classId)}`);
    toast(`Mở rương: ${parts.join(', ')}`);
    refreshHud();
  }

  // ---------- Gặp địch ----------
  function checkContacts() {
    if (locked) return false;
    for (const c of level.chests) {
      if (!ms.chests.includes(c.id) && Math.abs(c.x - hero.x) < 20 && Math.abs(c.y - hero.y) < 20) takeChest(c);
    }
    return false;
  }
  // ---------- Treo máy ----------
  // Chọn quân gần nhất trong số được chọn, tự lập đường tới trước mặt nó rồi vào trận (tinh anh, phó tướng không hỏi).
  // Hết quân thì đứng chờ cách chỗ hồi sinh một quãng (đứng sát quá quân không hồi sinh).
  const fcfg = farmCfg(S);
  let farmT = 1.2; // về map nghỉ một nhịp cho dòng thưởng bay lên rồi mới đánh tiếp
  let farmTarget = null;
  let farmNote = '';
  const skipUntil = new Map(); // quân không tới được: tạm bỏ qua một lúc
  const surfOf = (x, y) => {
    for (let i = surfaces.length - 1; i >= 0; i--) { const s = surfaces[i]; if (Math.abs(s.y - y) < 3 && x >= s.x - 6 && x <= s.x + s.w + 6) return i; }
    return 0;
  };
  function stopFarm(msg) {
    if (!session.farm) return;
    session.farm.on = false;
    auto = null;
    farmTarget = null;
    farmHud();
    setWake(false);
    if (msg) toast(msg);
  }
  function manualStop() { if (farmOn()) stopFarm('Đã dừng treo máy (bạn tự điều khiển)'); }
  function farmPick() {
    const now = performance.now();
    let best = null;
    let bestD = Infinity;
    for (const m of monsters) {
      if (!farmWants(fcfg, tIndex, m, isConquered(S, tIndex)) || (skipUntil.get(m) || 0) > now) continue;
      const stand = m.x - (halfOf(m) + HALF + 6);
      if (stand > gateLimit() && m.x + halfOf(m) + HALF + 6 > gateLimit()) continue; // bên kia cổng trại chưa mở
      const d = Math.abs(m.x - hero.x) + Math.abs(m.y - hero.y) * 1.6 + (m.bot ? 400 : 0); // con đang bị người máy đánh thì để sau
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  }
  function farmGo(m) {
    const si = surfOf(m.x, m.y);
    const s = surfaces[si];
    const side = hero.x < m.x || m.x + halfOf(m) + HALF + 6 > gateLimit() ? -1 : 1;
    const tx = clamp(m.x + side * (halfOf(m) + HALF + 6), Math.max(16, s.x + 8), Math.min(gateLimit(), s.x + s.w - 8));
    if (auto && auto.targetSurf === si && Math.abs(auto.targetX - tx) < 26) return true;
    return planTo(si, tx, null, true);
  }
  function farmTick(dt) {
    const m = farmTarget;
    if (m && farmWants(fcfg, tIndex, m, isConquered(S, tIndex))) {
      // tới sát trước mặt (cùng tầng) thì vào trận
      if (hero.ground && Math.abs(m.y - hero.y) < 30 && Math.abs(m.x - hero.x) < halfOf(m) + HALF + 30) {
        farmTarget = null;
        auto = null;
        if (fcfg.quick && quickLeft() > 0 && canQuick(m) && quickHit(m, session.farm)) { farmT = 0.6; farmHud(); return; }
        encounter(m, true, true);
        return;
      }
    } else farmTarget = null;
    farmT -= dt;
    if (farmT > 0) return;
    farmT = 0.5;
    if (extras.farmGoal(auto, planTo)) { farmTarget = null; return; } // rương vàng ở gần thì ghé mở trước
    if (!farmTarget) farmTarget = farmPick();
    if (farmTarget) {
      if (!farmGo(farmTarget)) { skipUntil.set(farmTarget, performance.now() + 15000); farmTarget = null; }
      if (farmNote) { farmNote = ''; farmHud(); }
      return;
    }
    // không có quân nào tới được trong số đã chọn
    if (farmNote !== 'wait') { farmNote = 'wait'; farmHud('Chưa thấy quái đã chọn…'); }
  }
  if (farmOn()) { setWake(fcfg.wake); hint.classList.add('hide'); }
  farmHud();

  // ---------- Nhân vật máy ----------
  // 5 hiệp khách khác cùng luyện ở vùng này: đi trước cổng trại (cổng mở thì tới trước chỗ chủ tướng), không giành quái của bạn
  const bots = createBots({
    S, session, surfaces, monsters, hero, halfOf, tagH, surfOf, persist,
    xRange: () => [level.entranceX + 80, ms.gate ? level.boss.x - 110 : Math.min(gateLimit(), level.elite.x - 50)],
    isHeroTarget: (m) => m === farmTarget || !!(auto && Math.abs(auto.targetX - m.x) < halfOf(m) + HALF + 40 && Math.abs(surfaces[auto.targetSurf].y - m.y) < 30),
  });

  // ---------- Linh thú đi theo ----------
  // Xem lại mỗi nhịp: vừa nhận linh thú ngay trên bản đồ (bấm Mang theo) thì nó hiện ra liền
  let petId = null;
  let pet = null;
  let petArt = null;
  function syncPet() {
    const id = S.pet && S.pet.on && PETS[S.pet.on] && petUnlocked(S, S.pet.on) ? S.pet.on : null;
    if (id === petId) return;
    petId = id;
    pet = id ? createFollower({ way: PETS[id].way, hero, surfaces, room: Math.max(0, (PET_H[id] * PET_W[id]) / 2 - 18), maxX: () => gateLimit() + HALF }) : null;
    petArt = pet ? createPetSprite(id, pet) : null;
  }
  syncPet();

  // Quân bị hạ hiện lại ngay ở chỗ cũ. Nhân vật đang đứng đè lên chỗ đó thì hiện sát trước mặt (không mọc chồng lên người)
  function spawnX(m) {
    const gap = halfOf(m) + HALF + 8;
    if (Math.abs(hero.y - m.home.y) >= 60 || Math.abs(hero.x - m.home.x) >= gap) return m.home.x;
    const s = surfaces[surfOf(m.home.x, m.home.y)];
    let lo = s.x + 20;
    let hi = s.x + s.w - 20;
    if (m.home.x < GATE_X) hi = Math.min(hi, GATE_X - GATE_W / 2 - 30); else lo = Math.max(lo, GATE_X + GATE_W / 2 + 30);
    const side = hero.x <= m.home.x ? 1 : -1;
    for (const d of [side, -side]) {
      const x = hero.x + d * gap;
      if (x >= lo && x <= hi) return x;
    }
    return m.home.x;
  }
  function respawn() {
    for (const m of monsters) {
      if (m.alive || m.rank === 'boss' || !m.deadAt || Date.now() < m.deadAt) continue;
      const x = spawnX(m);
      if (x == null) continue;
      m.alive = true;
      m.deadAt = 0;
      m.x = x; m.y = m.home.y; m.walkTo = null;
      m.stun = 800;
      rollChamp(session.roster, monsters, m);
      puff(m.x, m.y, m.champ ? 18 : 10);
      if (m.champ) toast(`Quái tinh anh xuất hiện: ${m.enemy.name}!`);
    }
  }

  // Hạ nhanh quân yếu: một nhát chém ngay trên bản đồ, nhận thưởng luôn; quân hiện lại sau một nhịp
  function quickHit(m, farm = null) {
    if (locked || !m || !m.alive || !onQuick(m, farm)) return false;
    bots.release(m);
    hero.facing = m.x >= hero.x ? 1 : -1;
    m.alive = false;
    m.deadAt = Date.now() + 700;
    slashes.push({ x: m.x, y: m.y - tagH(m) * 0.45, dir: hero.facing, age: 0 });
    puff(m.x, m.y, 12);
    sparkle(m.x, m.y - 24);
    if (pet) pet.hit(m.x, m.y - 8);
    haptic('medium');
    actTarget = null;
    btnA.classList.add('hide');
    btnQ.classList.add('hide');
    refreshHud();
    return true;
  }

  async function encounter(m, asked = false, quiet = false) {
    if (locked) return;
    locked = true;
    bots.release(m); // người máy đang đánh con này thì nhường
    auto = null;
    input.left = input.right = false;
    hero.vx = 0;
    hero.facing = m.x >= hero.x ? 1 : -1;
    if (!m.fixed) m.facing = -hero.facing;
    m.alert = performance.now();
    haptic('heavy');
    await sleep(450);
    if (m.rank === 'boss' && !(quiet && isConquered(S, tIndex))) { // treo máy tỉ thí chủ tướng đã hàng thì khỏi hỏi
      const conq = isConquered(S, tIndex);
      const ok = await modal(conq
        ? { title: t.lord, body: `<p class="story">${t.win}</p><p>Tỉ thí lại với ${t.lord} để luyện công?</p>${powerNote(m)}`, buttons: [{ label: 'Thôi', value: false }, { label: 'Tỉ thí', kind: 'primary', value: true }] }
        : { title: `${t.lord} xuất trận`, body: `<p class="story">${t.intro}</p>${powerNote(m)}`, buttons: [{ label: 'Lui lại', value: false }, { label: 'Nghênh chiến', kind: 'primary', value: true }] });
      if (!ok) { retreatFrom(m, false); locked = false; return; }
    } else if (m.champ && !quiet) {
      const ok = await modal({ title: `Tinh anh · ${m.enemy.name}`, body: `<p class="story">Một ${m.enemy.name.toLowerCase()} tinh anh, khí thế hơn hẳn đồng bọn. Hạ được hắn sẽ rơi nhiều đá, nguyên liệu, có khi rơi cả đồ quý.</p><p>Cấp ${m.enemy.level} · hệ ${ELEMENTS[m.enemy.element].name}</p>${powerNote(m)}`, buttons: [{ label: 'Lui lại', value: false }, { label: 'Giao chiến', kind: 'primary', value: true }] });
      if (!ok) { retreatFrom(m, false); locked = false; return; }
    } else if (m.rank === 'elite' && !quiet) {
      const line = ms.gate ? 'Lại là ngươi! Lần này ta quyết không để thua nữa!'
        : t.ally ? `Muốn diện kiến ${t.title}, hãy thắng ta trước đã!` : `Muốn vào trại ${t.lord}, phải bước qua xác ta!`;
      const ok = await modal({ title: m.enemy.name, body: `<p class="story">"${line}"</p><p>Cấp ${m.enemy.level} · hệ ${ELEMENTS[m.enemy.element].name}</p>${powerNote(m)}`, buttons: [{ label: 'Lui lại', value: false }, { label: 'Giao chiến', kind: 'primary', value: true }] });
      if (!ok) { retreatFrom(m, false); locked = false; return; }
    }
    wrap.classList.add('flash');
    await sleep(420);
    stop();
    session.hero = { x: hero.x, y: hero.y, facing: hero.facing };
    onEncounter(m);
  }

  // Bật lùi ra xa quân địch
  function retreatFrom(m, knock = true) {
    m.stun = 2500;
    if (!knock) return;
    const away = hero.x <= m.x ? -1 : 1;
    hero.vx = away * 190;
    hero.vy = -330;
    hero.ground = false;
    hero.facing = -away;
  }

  async function askLeave() {
    if (locked || !onWorld) return;
    locked = true;
    auto = null;
    input.left = input.right = false;
    const ok = await modal({ title: 'Rời vùng này?', body: 'Mở bản đồ giang hồ để tới vùng khác. Quân địch sẽ tụ lại đủ khi bạn quay lại.', buttons: [{ label: 'Ở lại', value: false }, { label: 'Mở bản đồ', kind: 'primary', value: true }] });
    locked = false;
    if (ok) go(onWorld);
  }


  // ---------- Quân địch ----------
  function updateMonster(m, dt) {
    if (!m.alive) return;
    if (m.stun > 0) m.stun -= dt * 1000;
    m.moving = 0;
    if (m.fixed) {
      m.facing = hero.x < m.x ? -1 : 1;
      return;
    }
    // đang đỡ đòn người máy (hoặc đang gục) thì đứng yên quay mặt về phía người máy
    if (m.dying || (m.bot && m.bot.mode === 'fight')) {
      if (m.bot) m.facing = Math.sign(m.bot.x - m.x) || m.facing;
      return;
    }
    if (locked) return;
    const beast = wideLook(m.enemy.look);
    const sameLevel = hero.ground && Math.abs(hero.y - m.y) < 4;
    const dist = Math.abs(hero.x - m.x);
    let lo = m.minX;
    let hi = m.maxX;
    if (!m.guard && sameLevel && dist < 150 && m.stun <= 0 && hero.x > 120) {
      // đuổi theo (trong giới hạn khu tuần tra nới rộng)
      if (m.y === G) { lo = Math.max(150, m.minX - 70); hi = Math.min(1820, m.maxX + 70); }
      const dir = Math.sign(hero.x - m.x);
      m.facing = dir || m.facing;
      if (dist < halfOf(m) + HALF + 8) return; // đứng chắn trước mặt, chờ người chơi bấm Đánh
      const nx = clamp(m.x + dir * (beast ? 95 : 75) * dt, lo, hi);
      m.moving = Math.abs(nx - m.x) / dt;
      m.phase += Math.abs(nx - m.x) * 0.075;
      m.x = nx;
      m.facing = dir || m.facing;
      return;
    }
    if (m.guard) {
      m.timer -= dt * 1000;
      if (dist < 120 && sameLevel) m.facing = Math.sign(hero.x - m.x) || m.facing;
      else if (m.timer <= 0) { m.facing = -m.facing; m.timer = 1800 + Math.random() * 2400; }
      return;
    }
    // đi tuần qua lại
    m.timer -= dt * 1000;
    if (m.timer > 0 && m.walkTo == null) return;
    if (m.walkTo == null) {
      m.walkTo = lo + Math.random() * (hi - lo);
      m.timer = 0;
    }
    const d = m.walkTo - m.x;
    if (Math.abs(d) < 2) { m.walkTo = null; m.timer = 700 + Math.random() * 1800; return; }
    const sp = beast ? 55 : 40;
    const step = Math.min(Math.abs(d), sp * dt);
    m.x += Math.sign(d) * step;
    m.phase += step * 0.075;
    m.moving = sp;
    m.facing = Math.sign(d);
  }

  // ---------- Nhập liệu ----------
  const hold = (btn, on, off) => {
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { /* bỏ qua */ } btn.classList.add('on'); hideHint(); on(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, () => { btn.classList.remove('on'); off && off(); });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  hold(btnL, () => { input.left = true; auto = null; manualStop(); haptic('select'); }, () => { input.left = false; });
  hold(btnR, () => { input.right = true; auto = null; manualStop(); haptic('select'); }, () => { input.right = false; });
  hold(btnJ, () => { manualStop(); jump(); });
  btnA.addEventListener('click', () => { if (actTarget) interact(actTarget.it); });

  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 16 || locked) return;
    manualStop();
    const r = canvas.getBoundingClientRect();
    tapWorld(cam.x + (e.clientX - r.left) / view.k, cam.y + (e.clientY - r.top) / view.k);
    hideHint();
  });
  // Chạm vào thế giới: đi tới đó (nhảy qua các bậc nếu cần) và tương tác với thứ được chạm
  function tapWorld(wx, wy) {
    if (locked) return;
    let pending = null;
    let tx = wx;
    let ty = wy;
    const hit = (x, y, w, hh) => Math.abs(wx - x) < w && wy < y + 8 && wy > y - hh;
    for (const n of npcs) if (hit(n.x, n.y, 18, 64)) { pending = { kind: 'npc', ref: n, x: n.x, y: n.y }; }
    if (hit(sign.x, sign.y, 22, 52)) pending = sign;
    for (const m of monsters) {
      if (!m.alive) continue;
      if (hit(m.x, m.y, halfOf(m) + 8, m.enemy.look.mon ? lookSize(m.enemy.look)[0] : m.enemy.look.beast ? 44 : 70)) {
        pending = null;
        tx = m.x + (hero.x < m.x ? -1 : 1) * (halfOf(m) + HALF + 10); ty = m.y - 4;
      }
    }
    const ex = extras.hit(wx, wy); // rương vàng, người buôn
    if (ex) pending = ex;
    if (pending) {
      tx = pending.x + (hero.x < pending.x ? -24 : 24);
      ty = pending.y - 4;
      if (Math.abs(pending.x - hero.x) < 38 && Math.abs(pending.y - hero.y) < 6) { interact(pending); return; }
    }
    // tìm bề mặt ngay dưới điểm chạm
    let best = 0;
    for (let i = 1; i < surfaces.length; i++) {
      const s = surfaces[i];
      if (tx >= s.x - 6 && tx <= s.x + s.w + 6 && s.y >= ty - 12 && s.y < surfaces[best].y) best = i;
    }
    const s = surfaces[best];
    tx = clamp(tx, Math.max(16, s.x + 8), Math.min(gateLimit(), s.x + s.w - 8));
    planTo(best, tx, pending);
    haptic('select');
  }
  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  const onKey = (e) => {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    const k = KEYS[e.key];
    const isDown = e.type === 'keydown';
    if (k) { e.preventDefault(); input[k] = isDown; if (isDown) { auto = null; manualStop(); } hideHint(); return; }
    if (!isDown || e.repeat) return;
    if (['ArrowUp', 'w', 'W', ' '].includes(e.key)) { e.preventDefault(); jump(); }
    else if (['ArrowDown', 's', 'S'].includes(e.key)) { e.preventDefault(); dropDown(); }
    else if (['e', 'E', 'Enter'].includes(e.key) && actTarget) { e.preventDefault(); interact(actTarget.it); }
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  // ---------- Khung nhìn & lớp nền ----------
  const view = { cssW: 1, cssH: 1, dpr: 1, k: 1, K: 1, vw: 1, vh: 1, padB: 120 };
  const cam = { x: 0, y: 0, init: false };
  const ctx = canvas.getContext('2d');
  function resize() {
    const r = canvas.getBoundingClientRect();
    view.cssW = Math.max(200, r.width || window.innerWidth);
    view.cssH = Math.max(240, r.height || window.innerHeight);
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    const land = view.cssW > view.cssH * 1.15;
    // màn dọc: nhìn rộng ~270 đơn vị; màn ngang: nhìn cao ~350 đơn vị (thấy xa hơn hai bên)
    view.k = clamp(land ? view.cssH / 350 : Math.min(view.cssW / 270, view.cssH / 540), 0.8, 2.6);
    view.K = view.k * view.dpr;
    view.vw = view.cssW / view.k;
    view.vh = view.cssH / view.k;
    view.padB = (land ? Math.max(64, view.cssH * 0.17) : Math.max(120, view.cssH * 0.16)) / view.k;
    canvas.width = Math.round(view.cssW * view.dpr);
    canvas.height = Math.round(view.cssH * view.dpr);
    buildLayers();
    cam.init = false;
  }
  const FAR = { P: 900, H: 300 };
  const MID = { P: 820, H: 230 };
  const GROUND_STRIP = { P: 640, D: 200 };
  // Không dựng gì ngay: lớp cảnh vẽ bằng code chỉ dựng khi thật sự phải vẽ (backLayers, groundLayer)
  function buildLayers() {
    // màn hình dọc cao: cho núi xa cao lên để đỡ trống trời
    FAR.H = Math.round(clamp(view.vh * 0.56, 300, 460));
    const key = `${tIndex}|${theme.mood}|${canvas.width}x${canvas.height}|${view.K}|${FAR.H}`;
    if (keptLayers.key !== key) {
      for (const c of Object.values(keptLayers.back || {})) freeCanvas(c);
      freeCanvas(keptLayers.ground);
      Object.assign(keptLayers, { key, back: null, ground: null });
    }
  }
  // Ảnh vẽ tay đã có thì lớp cảnh vẽ bằng code (~27 MB) hết việc: trả bộ nhớ ngay
  function dropLayers(which) {
    const L = keptLayers[which];
    if (!L) return;
    for (const c of which === 'back' ? Object.values(L) : [L]) freeCanvas(c);
    keptLayers[which] = null;
  }
  const waitArt = performance.now() + 1500; // mới vào vùng: ảnh nền thường nạp xong trong chớp mắt, tô tạm màu trời, khỏi dựng lớp cảnh
  const strip = (P, Hh, fn) => {
    const K = view.K;
    const c = makeCanvas(P * K, Hh * K);
    const g = c.getContext('2d');
    g.scale(K, K);
    fn(g);
    return c;
  };
  // trời, núi xa, cảnh giữa (khi ảnh toàn cảnh vẽ tay chưa nạp xong)
  function backLayers() {
    if (keptLayers.back) return keptLayers.back;
    const sky = makeCanvas(canvas.width, canvas.height);
    const sg = sky.getContext('2d');
    sg.scale(view.dpr, view.dpr);
    paintSky(sg, view.cssW, view.cssH, theme.mood, { seed: tIndex + 2, sunX: 0.78, sunY: 0.16, clouds: 4 });
    const bottomColor = (c) => {
      try {
        const d = c.getContext('2d').getImageData(Math.floor(c.width / 3), c.height - 2, 1, 1).data;
        return `rgb(${d[0]},${d[1]},${d[2]})`;
      } catch { return null; }
    };
    const L = {
      sky,
      far: strip(FAR.P, FAR.H, (g) => paintFar(g, theme.far, theme.mood, FAR.P, FAR.H, tIndex + 1)),
      mid: strip(MID.P, MID.H, (g) => paintMid(g, theme.mid, theme.mood, MID.P, MID.H, tIndex + 3)),
    };
    L.farFill = bottomColor(L.far);
    L.midFill = bottomColor(L.mid);
    return (keptLayers.back = L);
  }
  // dải đất vẽ bằng code (khi dải đất vẽ tay chưa nạp xong)
  const groundLayer = () => keptLayers.ground || (keptLayers.ground = strip(GROUND_STRIP.P, GROUND_STRIP.D, (g) => paintGround(g, theme.ground, GROUND_STRIP.P, GROUND_STRIP.D, tIndex + 5, mood)));
  const onResize = () => { resize(); miniW = 0; }; // miniW: cỡ bản đồ nhỏ (đo lại)
  window.addEventListener('resize', onResize);
  resize();

  function camBaseY() { return G - (view.vh - view.padB); }
  function updateCamera(dt) {
    const look = hero.facing * view.vw * 0.08;
    let tx = clamp(hero.x - view.vw * 0.45 + look, 0, Math.max(0, LEVEL_W - view.vw));
    const base = camBaseY();
    let ty = Math.min(base, hero.y - 80 - view.vh * 0.2);
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; return; }
    const a = 1 - Math.exp(-dt * 5);
    cam.x += (tx - cam.x) * a;
    cam.y += (ty - cam.y) * (1 - Math.exp(-dt * 3.5));
  }

  // ---------- Vẽ ----------
  const hazeM = { haze: mood.haze, k: 0.1 };
  function drawLayer(c, P, factor, baseScreenY, Hh, fill) {
    const K = view.K;
    const off = ((cam.x * factor) % P + P) % P;
    const y = Math.round((baseScreenY - Hh) * K);
    for (let x = -off; x < view.vw; x += P) ctx.drawImage(c, Math.round(x * K), y);
    // phủ màu xuống dưới để không hở trời khi camera nâng lên
    const yb = y + Math.round(Hh * K) - 1;
    if (fill && yb < canvas.height) {
      ctx.fillStyle = fill;
      ctx.fillRect(0, yb, canvas.width, canvas.height - yb);
    }
  }
  // Ảnh toàn cảnh: đáy ảnh nằm dưới mặt đất (bị dải đất che), thị sai ngang 0.3, dọc 0.35
  function drawBackdrop(base) {
    const K = view.K;
    const im = loadImg(BG);
    const img = im.img;
    const hb = clamp(view.vh * 0.7, 300, 500);
    const bot = (G + 70 - base) - (cam.y - base) * 0.35;
    // chỉ tô trời phần trên ảnh toàn cảnh (ảnh không có chỗ trong suốt), khỏi tô hai lần cả màn mỗi khung
    ctx.fillStyle = topColor(BG);
    ctx.fillRect(0, 0, canvas.width, im.ok ? Math.min(canvas.height, Math.max(0, Math.ceil((bot - hb) * K) + 2)) : canvas.height);
    ctx.setTransform(K, 0, 0, K, 0, 0);
    // ảnh đã thu sẵn về cỡ trên màn (nếu phải thu nhỏ), dán với chế độ mịn mặc định. Không bật chế độ mịn cao ở đây:
    // phóng to thì nhìn như nhau mà chậm hẳn (đo trên WebKit: ~25 ms mỗi khung), lại dính sang mọi hình vẽ sau
    drawPanorama(ctx, panoramaFor(BG, img, hb * K), cam.x * 0.3 + PAN0, bot - hb, hb, view.vw);
    skyFade(ctx, BG, bot - hb, hb * 0.2, view.vw);
    if (bot < view.vh) {
      ctx.fillStyle = edgeColor(BG, true);
      ctx.fillRect(0, bot - 1, view.vw, view.vh - bot + 1);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function nameTag(x, y, text, color, sub) {
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const w = ctx.measureText(text).width + 10;
    roundRectPath(ctx, x - w / 2, y - 10, w, 13, 6);
    ctx.fillStyle = 'rgba(20,14,20,0.55)';
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    if (sub) {
      // viền tối cho chữ nhỏ đọc được cả trên nền sáng (hoa đào, tuyết)
      ctx.font = '700 7px system-ui, sans-serif';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(20,14,20,0.75)';
      ctx.strokeText(sub, x, y - 13);
      ctx.fillStyle = color === '#ffffff' ? 'rgba(255,255,255,0.92)' : color;
      ctx.fillText(sub, x, y - 13);
    }
  }
  function shadow(x, y, w) {
    ctx.beginPath();
    ctx.ellipse(x, y + 1, w, 3, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,12,16,0.25)';
    ctx.fill();
  }

  // mặt đứng ngay dưới một điểm (để vẽ bóng khi đang ở trên không)
  function floorUnder(x, y) {
    let sy = G;
    for (const s of surfaces) if (x >= s.x && x <= s.x + s.w && s.y >= y && s.y < sy) sy = s.y;
    return sy;
  }
  function petShadow() {
    const at = pet.at();
    const sy = floorUnder(at.x, at.y - 1);
    const k = clamp(1 - (sy - at.y) / 160, 0.25, 1);
    ctx.save();
    ctx.globalAlpha = k;
    shadow(at.x, sy, petArt.h * 0.4 * k);
    ctx.restore();
  }

  let platOrder = null;
  function draw(now) {
    const T = now / 1000;
    const K = view.K;
    const base = camBaseY();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (imgReady(BG)) { drawBackdrop(base); dropLayers('back'); } else if (now < waitArt) {
      const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
      mood.sky.forEach((c, i) => sky.addColorStop(i / (mood.sky.length - 1), c));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      const L = backLayers();
      ctx.drawImage(L.sky, 0, 0);
      // lớp xa & giữa (thị sai)
      drawLayer(L.far, FAR.P, 0.15, G - 70 - base - (cam.y - base) * 0.3, FAR.H, L.farFill);
      drawLayer(L.mid, MID.P, 0.42, G - 4 - base - (cam.y - base) * 0.6, MID.H, L.midFill);
    }
    // thế giới
    const ox = Math.round(cam.x * K);
    const oy = Math.round(cam.y * K);
    ctx.setTransform(K, 0, 0, K, -ox, -oy);
    const x0 = cam.x - 80;
    const x1 = cam.x + view.vw + 80;
    const vis = (x, a = 60, b = 60) => x + b > x0 && x - a < x1;
    // cây & nhà phía sau
    for (const d of level.back) {
      if (!vis(d.x, 90, 90)) continue;
      const isTree = ['round', 'pine', 'bamboo', 'palm', 'banyan'].includes(d.k);
      const pn = isTree ? pTree(d) : pDecor(d);
      if (pn && drawProp2(ctx, pn, d.x, G, { s: d.s, flip: d.flip })) continue;
      const sp = isTree
        ? sprite(`t:${d.k}:${d.seed}:${d.s.toFixed(2)}:${theme.mood}`, treeBox(d.k, d.s), K, (g) => drawTree(g, d.k, { s: d.s, seed: d.seed, m: hazeM }))
        : sprite(`p:${d.k}:${d.seed}:${d.s.toFixed(2)}:${d.flip}`, propBox(d.k, d.s), K, (g) => drawProp(g, d.k, { s: d.s, seed: d.seed, flip: d.flip }));
      blit(ctx, sp, d.x, G + 2);
    }
    // trại giặc (sau cổng)
    const camp = level.camp;
    if (vis(2300, 400, 400)) {
      if (!drawPropRow(ctx, 'rao', GATE_X + 40, GATE_X + 630, G, 0.9)) {
        const fence = sprite('fence:600', propBox('fence', 1, { w: 600 }), K, (g) => drawProp(g, 'fence', { w: 600 }));
        blit(ctx, fence, GATE_X + 30, G + 1);
      }
      const lordColor = BANNER_COLOR[t.element] || '#c8402c';
      for (const tt of camp.tents) {
        if (drawProp2(ctx, 'leu', tt.x, G, { s: tt.s * (tt.main ? 1.15 : 1), flip: tt.x % 2 === 1 })) continue;
        const sp = sprite(`tent:${tt.main ? 1 : 0}:${t.element}`, propBox('tent', tt.s, { main: tt.main }), K, (g) => drawProp(g, 'tent', { s: tt.s, main: tt.main, color: lordColor }));
        blit(ctx, sp, tt.x, G + 2);
      }
      for (const rx of camp.racks) {
        if (!drawProp2(ctx, 'gia_vk', rx, G)) blit(ctx, sprite('rack', propBox('rack'), K, (g) => drawProp(g, 'rack', {})), rx, G + 2);
      }
      const conq = isConquered(S, tIndex);
      for (const bx of camp.banners) {
        // cờ vẽ tay khẽ đung đưa; đã dẹp yên thì cờ bạc màu
        ctx.save();
        ctx.translate(bx, G);
        ctx.transform(1, 0, Math.sin(T * 1.6 + bx) * 0.025, 1, 0, 0);
        if (conq) ctx.filter = 'grayscale(1) brightness(1.7)';
        const ok = drawProp2(ctx, 'co', 0, 0, { flip: bx % 2 === 0 });
        ctx.filter = 'none';
        ctx.restore();
        if (ok) continue;
        ctx.save();
        ctx.translate(bx, G + 2);
        drawProp(ctx, 'banner', { t: T + bx * 0.01, color: conq ? '#f6f0e0' : lordColor, h: 96 });
        ctx.restore();
      }
      for (const fxp of camp.fires) {
        if (drawProp2(ctx, 'lua', fxp, G)) {
          // ánh lửa bập bùng
          const fl = 0.75 + Math.sin(T * 9 + fxp) * 0.12 + Math.sin(T * 23 + fxp * 2) * 0.08;
          const gr = ctx.createRadialGradient(fxp, G - 16, 2, fxp, G - 16, 46 * fl);
          gr.addColorStop(0, 'rgba(255,190,90,0.35)');
          gr.addColorStop(1, 'rgba(255,140,40,0)');
          ctx.fillStyle = gr;
          ctx.fillRect(fxp - 50, G - 66, 100, 100);
          continue;
        }
        ctx.save();
        ctx.translate(fxp, G + 2);
        drawProp(ctx, 'fire', { t: T + fxp });
        ctx.restore();
      }
    }
    // mặt đất
    const bottom = cam.y + view.vh + 10;
    if (drawSoil(ctx, SOIL, x0, x1, G, SOIL_H, bottom)) dropLayers('ground');
    else if (now < waitArt) {
      ctx.fillStyle = SOIL.deep;
      ctx.fillRect(x0, G, x1 - x0, bottom - G);
    } else {
      const GD = GROUND_STRIP.D;
      const gs = Math.floor(x0 / GROUND_STRIP.P) * GROUND_STRIP.P;
      const gl = groundLayer();
      for (let x = gs; x < x1; x += GROUND_STRIP.P) ctx.drawImage(gl, x, G, GROUND_STRIP.P, GD);
      if (bottom > G + GD) {
        ctx.fillStyle = '#3a2a1e';
        ctx.fillRect(x0, G + GD - 1, x1 - x0, bottom - G - GD + 1);
      }
    }
    if (level.bridge && vis(level.bridge.x0, 40, level.bridge.x1 - level.bridge.x0 + 40)) {
      ctx.save();
      ctx.translate(0, G);
      drawRiverCut(ctx, level.bridge.x0, level.bridge.x1, 90, mood, T);
      drawBridge(ctx, level.bridge.x0, level.bridge.x1);
      ctx.restore();
    }
    // bậc nhảy (cao vẽ trước, thấp đè lên); thứ tự xếp một lần cho cả màn
    const plats = platOrder || (platOrder = level.platforms.map((p, i) => ({ p, i })).sort((a, b) => a.p.y - b.p.y));
    for (const { p, i } of plats) {
      if (!vis(p.x, 10, p.w + 10)) continue;
      const drop = G - p.y + 6;
      if (drawPlatform2(ctx, theme.plat, p.x, p.y, p.w, drop)) continue;
      const sp = sprite(`pl:${theme.plat}:${p.w}:${drop}:${i}:${tIndex}`, [-8, -8, p.w + 8, drop + 4], K, (g) => drawPlatform(g, theme.plat, p.w, drop, i + tIndex * 31));
      blit(ctx, sp, p.x, p.y);
    }
    // cổng
    if (vis(GATE_X, 90, 90) && !drawProp2(ctx, ms.gate ? 'cong_mo' : 'cong_dong', GATE_X, G)) {
      const sp = sprite(`gate:${ms.gate}:${t.element}`, [-64, -GATE_H - 12, 64, 8], K, (g) => drawGate(g, { w: GATE_W, h: GATE_H, open: ms.gate, color: BANNER_COLOR[t.element] }));
      blit(ctx, sp, GATE_X, G + 2);
    }
    // bảng gỗ, rương
    if (!drawProp2(ctx, 'bien', sign.x, G)) blit(ctx, sprite('sign', propBox('sign'), K, (g) => drawProp(g, 'sign', {})), sign.x, G + 2);
    for (const c of level.chests) {
      if (!vis(c.x)) continue;
      const opened = ms.chests.includes(c.id);
      if (!opened) {
        // rương chưa mở: ánh vàng nhấp nháy cho dễ thấy
        const a = 0.22 + Math.sin(T * 3 + c.id) * 0.1;
        const gr = ctx.createRadialGradient(c.x, c.y - 12, 2, c.x, c.y - 12, 30);
        gr.addColorStop(0, `rgba(255,226,120,${a})`);
        gr.addColorStop(1, 'rgba(255,210,90,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(c.x - 32, c.y - 44, 64, 64);
      }
      if (drawProp2(ctx, opened ? 'ruong_mo' : 'ruong', c.x, c.y + 1, { s: 1 + (opened ? 0 : Math.sin(T * 3 + c.id) * 0.02) })) continue;
      ctx.save();
      ctx.translate(c.x, c.y + 1);
      drawProp(ctx, 'chest', { t: T + c.id, open: ms.chests.includes(c.id) });
      ctx.restore();
    }
    extras.drawBack(ctx, T, vis); // đèn đá dựng thêm, rương vàng, người buôn
    // nhân vật
    const actors = [];
    for (const n of npcs) if (vis(n.x)) actors.push({ x: n.x, y: n.y, z: 0, d: () => drawFigure(ctx, { kind: n.kind, look: n.look }, 'thuy', { facing: n.facing, t: T + n.x, state: 'idle' }) });
    for (const m of monsters) {
      if (!m.alive || !vis(m.x)) continue;
      actors.push({
        x: m.x, y: m.y, z: 1, m,
        d: () => {
          const pose = bots.monPose(m, now); // đang đánh với người máy: trúng đòn, ra đòn, gục
          const st = pose ? pose.state : m.moving > 0 ? 'walk' : 'idle';
          if (m.champ) { ctx.save(); ctx.scale(1.15, 1.15); } // tinh anh to hơn quân thường một chút
          if (m.stun > 0 && Math.floor(now / 120) % 2) ctx.globalAlpha = 0.55;
          if (pose) ctx.globalAlpha = pose.alpha;
          drawFigure(ctx, m.enemy.look, m.enemy.element, { facing: m.facing, t: T + m.x * 0.01, state: st, p: pose ? pose.p : 0, phase: m.phase, aura: foeGlow(m.enemy) });
          ctx.globalAlpha = 1;
          if (m.champ) ctx.restore();
        },
      });
    }
    bots.pushActors(actors, ctx, T, now, vis);
    const hst = !hero.ground ? (hero.vy < 0 ? 'jump' : 'fall') : Math.abs(hero.vx) > 8 ? 'walk' : 'idle';
    actors.push({ x: hero.x, y: hero.y, z: 2, me: true, d: () => drawFigure(ctx, heroLook(S), heroEl, { facing: hero.facing, t: T, state: hst, phase: hero.phase, enh: weaponPlus, aura: armorGlow }) });
    if (pet) { const at = pet.at(); actors.push({ x: at.x, y: at.y, z: pet.front || pet.strike ? 2.1 : 1.9, air: true, d: () => petArt.draw(ctx) }); }
    actors.sort((a, b) => a.z - b.z);
    if (pet) petShadow();
    for (const a of actors) {
      const onSurf = a.air || (a.me && !hero.ground) ? null : a.y;
      ctx.save();
      ctx.translate(a.x, a.y);
      if (onSurf != null) shadow(0, 0, a.m && a.m.enemy.look.mon ? Math.max(12, Math.min(26, lookSize(a.m.enemy.look)[1] * 0.32)) : a.m && a.m.enemy.look.beast ? 25 : a.m && a.m.rank === 'boss' ? 20 : 14);
      if (a.me && hero.land > 0) ctx.scale(1 + hero.land, 1 - hero.land);
      a.d();
      ctx.restore();
    }
    if (!hero.ground) {
      // bóng dưới chân khi đang nhảy
      const sy = floorUnder(hero.x, hero.y);
      const k = clamp(1 - (sy - hero.y) / 200, 0.3, 1);
      ctx.save();
      ctx.globalAlpha = k;
      shadow(hero.x, sy, 12 * k);
      ctx.restore();
    }
    if (petArt) petArt.drawMotes(ctx);
    extras.drawGrade(ctx, T); // ngày đêm theo giờ trên máy, đèn sáng ban đêm (tên, dấu chỉ vẽ sau nên không bị tối)
    // tên & dấu chỉ
    const conq = isConquered(S, tIndex);
    for (const m of monsters) {
      if (!m.alive || !vis(m.x)) continue;
      const top = m.y - tagH(m) * (m.champ ? 1.15 : 1);
      if (m.alert && now - m.alert < 900) {
        const b = Math.sin((now - m.alert) / 70) * 2;
        ctx.save();
        ctx.translate(m.x, top - 8 + b);
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#fff4d0';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = '#d63a2e';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', 0, 5);
        ctx.restore();
      } else {
        const col = m.rank === 'boss' ? '#ff9a8a' : m.rank === 'elite' ? '#ffd76a' : m.champ ? '#ffb347' : '#ffffff';
        nameTag(m.x, top, m.enemy.name, col, m.champ ? `Tinh anh · Cấp ${m.enemy.level}` : `Cấp ${m.enemy.level}`);
        if (m.fixed && !(m.rank === 'boss' && conq)) {
          const yy = top - 24 + Math.sin(T * 5) * 2.5;
          ctx.beginPath();
          ctx.moveTo(m.x - 5, yy - 5);
          ctx.lineTo(m.x + 5, yy - 5);
          ctx.lineTo(m.x, yy + 1);
          ctx.closePath();
          ctx.fillStyle = m.rank === 'boss' ? '#d63a2e' : '#f6c94c';
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
    }
    for (const n of npcs) if (vis(n.x)) nameTag(n.x, n.y - 76, n.kind === 'villager' ? 'Dân làng' : n.kind === 'monk' ? 'Nhà sư' : 'Cụ đồ', '#c8f0b0');
    bots.drawOver(ctx, T, now, vis, nameTag); // nhân vật máy: tên, lời nói, vệt chém, số sát thương
    // đứng sát quân địch thì giấu tên mình cho khỏi đè lên tên địch
    const facingFoe = actTarget && (actTarget.it.kind === 'monster' || actTarget.it.kind === 'duel');
    if (!facingFoe) nameTag(hero.x, hero.y - (S.classId === 'hoa' ? 74 : 76), S.name || 'Bạn', '#9ee0ff');
    // gợi ý tương tác
    if (actTarget) {
      const it = actTarget.it;
      const foe = it.kind === 'monster' || it.kind === 'duel';
      // quân địch: dấu nằm trên tên và cấp của nó
      const ftop = foe ? it.y - tagH(it.ref) - 30 : 0;
      const yy = (foe ? ftop : it.y - (it.kind === 'sign' ? 60 : 96)) + Math.sin(T * 6) * 2;
      ctx.beginPath();
      ctx.arc(it.x, yy, 7, 0, Math.PI * 2);
      ctx.fillStyle = foe ? '#ffd0b8' : '#fff4d0';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = foe ? '#8a1020' : INK;
      ctx.stroke();
      ctx.fillStyle = foe ? '#a01020' : INK;
      ctx.font = '900 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(it.kind === 'npc' ? '…' : foe ? '⚔' : '?', it.x, yy + 3.5);
    }
    // dấu chạm
    if (auto && auto.marker) {
      const a = (now - auto.marker.t) / 600;
      if (a < 1) {
        ctx.beginPath();
        ctx.ellipse(auto.marker.x, auto.marker.y, 6 + a * 10, 2 + a * 3, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = `rgba(255,244,200,${1 - a})`;
        ctx.stroke();
      }
    }
    // cỏ phía trước
    for (const f of level.front) {
      if (!vis(f.x, 20, 20)) continue;
      if (level.bridge && f.x > level.bridge.x0 - 20 && f.x < level.bridge.x1 + 20) continue;
      if (imgReady(SOIL.src)) {
        // dải đất vẽ tay đã có cỏ hoa; chỉ thêm khóm lau phía trước
        if (f.k === 'reeds') drawProp2(ctx, 'lau', f.x, G + 6, { s: 0.7, flip: f.seed % 2 === 0 });
        continue;
      }
      blit(ctx, sprite(`f:${f.k}:${f.seed % 5}`, propBox(f.k), K, (g) => drawProp(g, f.k, { seed: f.seed % 5 })), f.x, G + 4);
    }
    // hạt bụi, lấp lánh
    for (const p of fx) {
      const a = 1 - p.age / p.life;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.k === 'dust' ? 3 + (1 - a) * 4 : 2, 0, Math.PI * 2);
      ctx.fillStyle = p.k === 'dust' ? `rgba(240,230,210,${a * 0.6})` : `rgba(255,236,150,${a})`;
      ctx.fill();
    }
    for (const s of slashes) {
      const k = s.age / 0.28;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.dir, 1);
      ctx.rotate(-0.5);
      ctx.globalAlpha = 1 - k * k;
      ctx.beginPath();
      ctx.arc(-26, 0, 44, -1.1 + k * 0.5, -1.1 + Math.min(2.2, k * 5));
      ctx.lineCap = 'round';
      ctx.lineWidth = 9 * (1 - k * 0.6);
      ctx.strokeStyle = 'rgba(255, 214, 110, 0.75)';
      ctx.stroke();
      ctx.lineWidth = 4 * (1 - k * 0.6);
      ctx.strokeStyle = '#fffbe8';
      ctx.stroke();
      ctx.restore();
    }
    extras.drawOver(ctx, T, nameTag); // vòng đếm rương vàng, tên người buôn, thời tiết
    drawMini();
  }

  // Bản đồ nhỏ: vị trí trên đường hành quân. Vẽ ~15 lần/giây là đủ; cỡ dải chỉ đo lại khi đổi cỡ (đo mỗi khung buộc trình duyệt tính lại bố cục)
  const mctx = mini.getContext('2d');
  let miniW = 0;
  let miniH = 0;
  let miniT = -1e9;
  const miniRO = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { miniW = 0; }) : null;
  if (miniRO) miniRO.observe(mini);
  function drawMini() {
    const now = performance.now();
    if (now - miniT < 66 && now >= miniT) return;
    miniT = now;
    if (!miniW) { const r = mini.getBoundingClientRect(); miniW = r.width || 1; miniH = r.height || 1; }
    const d = view.dpr;
    const w = Math.max(60, miniW);
    const hh = Math.max(10, miniH);
    if (mini.width !== Math.round(w * d) || mini.height !== Math.round(hh * d)) { mini.width = Math.round(w * d); mini.height = Math.round(hh * d); }
    mctx.setTransform(d, 0, 0, d, 0, 0);
    mctx.clearRect(0, 0, w, hh);
    const X = (x) => 4 + (x / LEVEL_W) * (w - 8);
    const cy = hh / 2;
    roundRectPath(mctx, 1, cy - 2, w - 2, 4, 2);
    mctx.fillStyle = 'rgba(255,255,255,0.25)';
    mctx.fill();
    mctx.fillStyle = ms.gate ? '#9ad06a' : '#c8945a';
    mctx.fillRect(X(GATE_X) - 1.5, cy - 5, 3, 10);
    const dot = (x, c, rr, edge) => {
      mctx.beginPath(); mctx.arc(X(x), cy, rr, 0, Math.PI * 2); mctx.fillStyle = c; mctx.fill();
      if (edge) { mctx.lineWidth = 1; mctx.strokeStyle = edge; mctx.stroke(); }
    };
    // Rương thường: hộp gỗ nâu viền vàng (khác hẳn chấm quái). Quái: màu theo bậc như ánh sáng trên người,
    // to dần theo bậc: thường chấm hồng nhỏ, tinh anh tím, phó tướng giữ cổng vàng, chủ tướng đỏ viền trắng
    for (const c of level.chests) {
      if (ms.chests.includes(c.id)) continue;
      const x = Math.round(X(c.x));
      mctx.fillStyle = '#9a5a22';
      mctx.fillRect(x - 3, cy - 2.5, 6, 5);
      mctx.lineWidth = 1;
      mctx.strokeStyle = '#ffd76a';
      mctx.strokeRect(x - 3, cy - 2.5, 6, 5);
    }
    const RANK = [['normal', '#f4a3a3', 1.8, null], ['champ', '#c27aff', 2.8, '#2a0f40'], ['elite', '#ffc93a', 3.2, '#3a2208'], ['boss', '#ff2e2e', 3.6, '#ffffff']];
    for (const [r, c, rr, edge] of RANK) {
      for (const m of monsters) if (m.alive && (m.rank === 'boss' ? 'boss' : m.rank === 'elite' ? 'elite' : m.champ ? 'champ' : 'normal') === r) dot(m.x, c, rr, edge);
    }
    bots.mini(dot);
    extras.mini(mctx, X, cy);
    dot(hero.x, '#ffffff', 3.2, '#2b1d1a');
  }

  // ---------- Thời tiết, ngày đêm, rương vàng, người buôn (exploreExtras.js) ----------
  const extras = createExtras({ S, session, level, surfaces, hero, monsters, view, cam, persist, refreshHud, gateLimit, halfOf, get pet() { return pet; }, get petArt() { return petArt; } });

  // ---------- Vòng lặp ----------
  // Nhịp vẽ cho đỡ tốn pin: đang chơi thì đủ khung; treo máy, hoặc ~10 giây không chạm thì ~30 khung/giây (chạm là đủ khung lại);
  // bản đồ bị khoá (hộp thoại đang mở, sắp vào trận) quá 1 giây thì giữ nguyên khung cuối và nghỉ hẳn, mở khoá là chạy lại ngay
  let last = performance.now();
  let acc = 0;
  let hudT = 0;
  let lastDraw = -1e9;
  let lastInput = performance.now();
  let lockedAt = 0;
  const poke = () => { lastInput = performance.now(); };
  wrap.addEventListener('pointerdown', poke, { capture: true, passive: true });
  window.addEventListener('keydown', poke);
  function wantFrame(now) {
    if (locked) {
      if (!lockedAt) lockedAt = now;
      if (now - lockedAt > 1000) return false;
    } else lockedAt = 0;
    const calm = farmOn() || (now - lastInput > 10000 && !input.left && !input.right);
    return !calm || now - lastDraw >= 1000 / 30 - 4;
  }
  function frame(now) {
    if (!running) return;
    if (!canvas.isConnected) { stop(); return; }
    if (wantFrame(now)) {
      lastDraw = now;
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      simulate(dt, now);
    } else if (lockedAt) last = now; // đang nghỉ: mở khoá thì không dồn cả quãng nghỉ vào một bước
    requestAnimationFrame(frame);
  }
  function simulate(dt, now) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 40) {
      acc -= STEP;
      n++;
      const px = physics(STEP);
      hero.phase += Math.abs(hero.x - px) * 0.075;
      if (hero.land > 0) hero.land = Math.max(0, hero.land - STEP * 0.8);
      for (const m of monsters) updateMonster(m, STEP);
      if (!locked) checkContacts();
    }
    if (!locked) respawn();
    if (!locked && farmOn()) farmTick(dt);
    if (!locked) bots.update(dt, now);
    syncPet();
    if (pet) { pet.update(dt); petArt.update(dt); }
    for (const p of fx) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].age >= fx[i].life) fx.splice(i, 1);
    for (const s of slashes) s.age += dt;
    while (slashes.length && slashes[0].age >= 0.28) slashes.shift();
    session.hero = { x: hero.x, y: hero.ground ? hero.y : surfaces[hero.surf].y, facing: hero.facing };
    hudT -= dt;
    if (hudT <= 0) { updateActionButton(); hudT = 0.1; }
    extras.update(dt);
    updateCamera(dt);
    if (document.visibilityState !== 'hidden') draw(now); // cửa sổ bị che mà vẫn treo máy (bgclock.js): chỉ chạy, khỏi vẽ
  }
  function stop() {
    running = false;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    window.removeEventListener('keydown', poke);
    if (miniRO) miniRO.disconnect();
    // tấm vẽ bản đồ bỏ đi: trả bộ nhớ ngay khi màn đã rời trang (iPhone giữ bộ nhớ tấm vẽ rất lâu nếu chỉ bỏ tham chiếu)
    let tries = 0;
    const drop = () => {
      if (!canvas.isConnected) { freeCanvas(canvas); freeCanvas(mini); } else if (++tries < 60) setTimeout(drop, 1000);
    };
    setTimeout(drop, 300);
  }
  requestAnimationFrame((t0) => { last = t0; frame(t0); });

  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    // advance(giây): chạy mô phỏng ngay lập tức (để thử khi tab chạy nền không có requestAnimationFrame)
    const advance = (sec) => { let t = performance.now(); for (let k = 0; k < sec * 30 && running; k++) { t += 1000 / 30; simulate(1 / 30, t); } return { x: hero.x, y: hero.y, locked }; };
    window.__explore = { hero, get pet() { return pet; }, monsters, bots: bots.list, session, input, tapWorld, jump, isLocked: () => locked, cam, view, surfaces, advance, auto: () => auto };
    window.__explore.quickHit = quickHit;
    Object.assign(window.__explore, extras.debug); // setHour, spawnGold, spawnMerchant, weather
  }
  return { stop };
}
