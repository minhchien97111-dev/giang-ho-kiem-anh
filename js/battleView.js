// Màn hình trận đấu: cảnh chiến trường + bàn cờ. Phát hoạt ảnh theo sự kiện từ Battle.
import { Battle, CHARGE_LEN, BREAK_VULN } from './battle.js';
import { keepRunning } from './bgclock.js';
import { autoDecide, battlePref } from './farm.js';
import { isAdjacent } from './board.js';
import { h, sleep as rawSleep, modal, toast } from './ui.js';
import { SKILLS, ITEMS, ELEMENTS, ROWS, COLS, CLASSES, SKILL_UNLOCK_LEVELS, MAX_ENERGY, MAX_MORALE, ENERGY_SEG, ENERGY_BARS, energyText, skillBars, elementMult, glowTier, foeGlow, MONS, lookSize, wideLook } from './data.js';
import { weaponColor } from './art/glow.js';
import { haptic, onViewChange } from './tg.js';
import { THEMES } from './level.js';
import { paintBattleBackdrop } from './art/scenery.js';
import { paintPaintedBattle, preloadTheme } from './art/backdrops.js';
import { createActor, portrait } from './art/actor.js';
import { hasSprite, strikeGap } from './art/chars.js';
import { iconImg, tileURL, TILE_COLOR } from './art/icons.js';
import { createFx, createAmbient } from './art/fx.js';
import { createSkillFx, tintedCopy } from './art/skillfx.js';

const FX_TEXT = {
  khien: (a) => `+${a} giáp`,
  sam: (a) => `+${a}`,
  phu: (a) => `+${energyText(a)} vạch linh khí`,
  tien: (a) => `+${a} tiền`,
  ngoc: (a) => `+${a} KN`,
  trong: (a) => `+${num(a)} hào khí`,
};
// số lẻ kiểu Việt: 4,5
const num = (a) => String(Math.round(a * 10) / 10).replace('.', ',');
// guard: còn Hộ thể cương khí; vuln: vỡ cương, đang lộ sơ hở (số lần ra tay); charge: đang vận công (số nhịp còn lại)
const STATUS_LABEL = { burn: 'Bỏng', poison: 'Độc', frozen: 'Băng', dodge: 'Né', stun: 'Tê liệt', guard: 'Cương khí', vuln: 'Sơ hở', charge: 'Vận công' };
const ELEM_ICON = { hoa: 'fire', thuy: 'water', loi: 'bolt' };
const ELEM_COLOR = { hoa: '#ff7a2a', thuy: '#4ab8ff', loi: '#a07aff' };
const HEAL = '#7bff8a';
const IMPACT = 290; // ms từ lúc ra đòn tới lúc trúng
let warmed = false; // đã diễn thử hiệu ứng trong lần mở game này chưa
// Tốc độ diễn trận: ×2 chỉ bật được khi đang Tự đánh. Mọi chờ đợi, hẹn giờ, hoạt ảnh và thời gian trận đều nhân theo.
let spd = 1;
const sleep = (ms) => rawSleep(ms / spd);
const tmo = (fn, ms) => setTimeout(fn, ms / spd);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

const SAY = {
  start: ['Dám bén mảng tới đây sao?', 'Đỡ đòn của ta!', 'Hạng vô danh cũng đòi hành hiệp?', 'Muốn qua phải bước qua ta!'],
  boss: ['Đất này có ta trấn giữ!', 'Để ta dạy ngươi phép dùng binh!', 'Ngươi chọn nhầm đối thủ rồi!'],
  hurt: ['Hự… khá lắm!', 'Chưa xong đâu!', 'Đau đấy!'],
  low: ['Không thể nào…', 'Ta chưa chịu thua!', 'Quân đâu, tiếp ứng!'],
  hit: ['Nếm thử đi!', 'Ha ha ha!', 'Thấm chưa?'],
  boar: ['Ụt… ụt…!', 'Khịt! Khịt!'],
  tiger: ['Grừ… grừ…!', 'Gàoooo!'],
  snake: ['Khè…!', 'Xì… xì…!'],
  ape: ['Khẹc khẹc!', 'Gràoo!'],
  ghost: ['Hu… hu… hu…', 'Lạnh lắm… ở lại với ta…', 'Hì hì hì…'],
  demon: ['Khà khà khà! Phàm nhân!', 'Máu… thêm máu…!', 'Quỳ xuống!'],
  tree: ['Kẽo… kẹt…', 'Kẻ nào phá rừng của ta?'],
};

const LAND_RATIO = 1.15; // rộng hơn cao 15% thì dùng bố cục ngang
const px = (v) => `${Math.round(v)}px`;
function place(el, o) {
  for (const [k, v] of Object.entries(o)) el.style[k] = typeof v === 'number' ? px(v) : v;
}
const moraleColor = (i) => `hsl(${Math.round(120 - (i / (MAX_MORALE - 1)) * 115)} 90% 56%)`;
const pips = (n, color) => Array.from({ length: n }, (_, i) => h('i', { style: `--c:${color(i)}` }));

// Bảng tên: chân dung trong vòng vàng, cấp, máu, linh khí, hào khí.
// gauge: bên địch ở trận chủ tướng hiện thanh hành động thay cho hào khí.
function plate(f, side, look, boss, gauge) {
  const hpLag = h('div', { class: 'bar-lag' });
  const hpFill = h('div', { class: 'bar-fill hp' });
  const hpText = h('span', { class: 'bar-text' });
  const armorEl = h('span', { class: 'armor' });
  const enEl = h('div', { class: 'pipbar en', title: 'Linh khí' }, pips(ENERGY_BARS, () => '#ffd24a'));
  const statusEl = h('div', { class: 'statuses' });
  const moEl = gauge ? null : h('div', { class: 'pipbar mo', title: 'Hào khí' }, pips(MAX_MORALE, moraleColor));
  const gaFill = gauge ? h('div', { class: 'bar-fill ga' }) : null;
  const gaEl = gauge ? h('div', { class: 'bar gabar', title: 'Đầy thì địch ra đòn' }, gaFill) : null;
  const hpBar = h('div', { class: 'bar hpbar' }, hpLag, hpFill, hpText);
  const ava = h('div', { class: `pl-ava e-${f.element}` },
    h('span', { class: 'pl-face' }, portrait(look, f.element, 58, { crop: 'face', facing: side === 'player' ? 1 : -1 })),
    h('span', { class: 'pl-lv' }, String(f.level)));
  const el = h('div', { class: `plate ${side} ${boss ? 'boss' : ''}` }, ava,
    h('div', { class: 'pl-body' },
      h('div', { class: 'plate-name' }, iconImg(ELEM_ICON[f.element], 15), h('b', {}, f.name), armorEl),
      hpBar, enEl, moEl || gaEl),
    statusEl);
  let lastHp = null;
  function update(s, stun = false) { // stun: đang tê liệt vì sét chứ không phải đóng băng
    const pct = `${(s.hp / s.maxHp) * 100}%`;
    hpFill.style.width = pct;
    hpLag.style.width = pct;
    el.classList.toggle('low', s.hp > 0 && s.hp / s.maxHp < 0.3);
    hpText.textContent = `${s.hp}/${s.maxHp}`;
    [...enEl.children].forEach((x, i) => x.style.setProperty('--on', clamp(s.energy / ENERGY_SEG - i, 0, 1)));
    enEl.classList.toggle('full', s.energy >= MAX_ENERGY);
    if (moEl) {
      [...moEl.children].forEach((x, i) => x.style.setProperty('--on', clamp(s.morale - i, 0, 1))); // hào khí có phần lẻ
      moEl.classList.toggle('full', s.morale >= MAX_MORALE);
    }
    armorEl.replaceChildren(...(s.armor > 0 ? [iconImg('shield', 14), String(s.armor)] : []));
    // vận công đã có dấu riêng cạnh người địch, không cần chip
    statusEl.replaceChildren(...Object.entries(s.status).filter(([k, v]) => v && k !== 'charge').map(([k, v]) => [k === 'frozen' && stun ? 'stun' : k, v]).map(([k, v]) =>
      h('span', { class: `chip st-${k}` }, STATUS_LABEL[k] + (typeof v === 'number' ? ` ${v}` : ''))));
    if (lastHp != null && s.hp < lastHp) { el.classList.remove('dmg'); void el.offsetWidth; el.classList.add('dmg'); }
    lastHp = s.hp;
  }
  function setGauge(v, ice) {
    if (!gaEl) return;
    gaFill.style.width = `${Math.min(100, v * 100)}%`;
    gaEl.classList.toggle('soon', v > 0.8);
    gaEl.classList.toggle('ice', ice);
  }
  return { el, ava, hpBar, enEl, moEl: moEl || gaEl, update, setGauge };
}

// onAuto(bật): người chơi tự bấm nút Tự đánh (đang treo máy thì tắt Tự đánh là tắt luôn treo máy)
export function startBattle(root, { S, playerSpec, enemy, ctx, rng, onEnd, setLeave, onAuto, mode = 'turn' }) {
  const battle = new Battle({
    player: playerSpec, enemy, rng,
    coinTile: enemy.coinTile, xpTile: enemy.xpTile,
    coinMult: ctx.coinMult || 1, xpMult: ctx.xpMult || 1,
    items: { thuoc: S.consumables.thuoc || 0, ruou: S.consumables.ruou || 0 },
    aiNoise: ctx.aiNoise ?? 2,
    mode,
    pref: battlePref(S),
  });
  const live = mode === 'gauge'; // trận chủ tướng: đánh liên tục, địch ra đòn theo thanh hành động
  spd = 1;

  if (['localhost', '127.0.0.1'].includes(location.hostname)) { // chỉ để gỡ lỗi khi chạy thử trên máy
    window.__battle = battle;
    window.__locked = () => locked || enemyBusy > 0;
  }
  let cell = 40;
  const viewGrid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  const tileEls = new Map();
  let locked = false;    // đang diễn nước đi của ta
  let enemyBusy = 0;     // số loạt hoạt ảnh của địch đang chờ/diễn
  let pending = null;    // nước đi người chơi kéo trong lúc địch đang ra đòn
  let paused = false;
  let auto = false;
  let selected = null;
  let finished = false;
  // Đang Tự đánh thì cửa sổ bị che, thu nhỏ trận vẫn đánh tiếp (bgclock.js); đánh tay thì dừng như cũ
  let shown = false;
  keepRunning(() => {
    if (!document.body.contains(boardEl)) return shown ? 'drop' : false;
    shown = true;
    return auto && !finished;
  });

  // ---- Cảnh chiến trường: nền phủ toàn màn hình, hai bên đứng hai phía bàn cờ ----
  const heroLook = { kind: `hero_${S.classId}`, look: S.look };
  const eLook = enemy.look || { kind: 'soldier' };
  const eMon = eLook.mon && MONS[eLook.mon];
  const eScale = (eLook.beast ? 1.4 : eMon ? Math.max(1, Math.min(1.35, 66 / eMon.h)) : 1) * (enemy.boss ? 1.08 : 1);
  const wPlus = S.equip.weapon?.plus || 0;
  const wTier = glowTier(wPlus); // vũ khí đã cường hoá: vệt chém, tia đánh theo màu sáng của vũ khí
  const pA = createActor(heroLook, battle.p.element, { unit: 2, facing: 1, enh: wPlus, aura: glowTier(S.equip.armor?.plus || 0) }); // áo cường hoá: sáng toàn thân
  const strikeColor = (who) => (who === 'p' && wTier ? weaponColor(wTier, Math.random()) : ELEM_COLOR[elemOf(who)]);
  const eA = createActor(eLook, battle.e.element, { unit: 2, facing: -1, aura: foeGlow(enemy) }); // quái mạnh sáng toàn thân
  for (const A of [pA, eA]) { const raw = A.play; A.play = (st, ms = 450) => raw(st, ms / spd); } // múa nhanh theo tốc độ trận
  const pActor = h('div', { class: 'actor player' }, pA.el);
  // Hộ thể cương khí: vỏ sáng vàng quanh người (CSS .actor.guarded::after); vận công: dấu đỏ trên đầu đếm nhịp
  const chargeMark = h('div', { class: 'charge-mark' }, h('b', {}, 'Vận công'), h('span', { class: 'cm-pips' }));
  const eActor = h('div', { class: `actor enemy ${enemy.boss ? 'boss' : ''}` }, eA.el, chargeMark);
  const animOf = (who) => (who === 'p' ? pA : eA);
  const actorOf = (who) => (who === 'p' ? pActor : eActor);
  const plateOf = (who) => (who === 'p' ? pPlate : ePlate);
  const elemOf = (who) => battle.fighter(who).element;
  // cung và trượng đánh xa, còn lại lao vào cận chiến
  const reachOf = { p: { hoa: 'melee', thuy: 'magic', loi: 'melee' }[S.classId], e: eLook.kind === 'archer' ? 'arrow' : eMon && eMon.magic ? 'magic' : 'melee' };
  const foot = { p: { x: 0, y: 0, h: 100 }, e: { x: 0, y: 0, h: 100 } }; // chỗ đứng & chiều cao từng bên (px)
  const pPlate = plate(battle.p, 'player', heroLook, false, false);
  const ePlate = plate(battle.e, 'enemy', eLook, enemy.boss, live);
  const backdrop = h('canvas', { class: 'backdrop' });
  const ambientCv = h('canvas', { class: 'backdrop ambient' });
  const fxCv = h('canvas', { class: 'fx-canvas' });
  const backCv = h('canvas', { class: 'fx-canvas back' }); // hiệu ứng nằm sau lưng nhân vật
  const dimmer = h('div', { class: 'dimmer' });
  const probe = h('div', { class: 'safe-probe' });
  const boardEl = h('div', { class: 'board' });
  const frameEl = h('div', { class: 'board-frame' }, boardEl,
    ['tl', 'tr', 'bl', 'br'].map((c) => h('i', { class: `orn ${c}` })), h('i', { class: 'orn crest' }));
  const boardWrap = h('div', { class: 'board-wrap' }, frameEl);
  const fxLayer = h('div', { class: 'fx-layer' });
  const banner = h('div', { class: 'banner' });
  const skillsEl = h('div', { class: 'skills' });
  const itemsEl = h('div', { class: 'items' });
  const autoBtn = h('button', { class: 'btn tiny ghost auto', 'aria-pressed': 'false', onclick: () => toggleAuto(true) }, h('i', { class: 'auto-dot' }), 'Tự đánh');
  // ×2: chỉ hiện khi đang Tự đánh; nhớ lựa chọn cho các trận sau
  const fastBtn = h('button', { class: 'btn tiny ghost fast', hidden: true, 'aria-pressed': 'false', onclick: () => toggleFast() }, '×2');
  const topEl = h('div', { class: 'battle-top' },
    h('span', { class: 'battle-title' }, ctx.title || 'Trận đấu'),
    h('div', { class: 'battle-btns' },
      fastBtn,
      autoBtn,
      h('button', { class: 'btn tiny ghost', onclick: () => surrender() }, 'Rút lui')));
  const stage = h('div', { class: 'stage-layer' }, backdrop, ambientCv);
  const wrap = h('div', { class: `battle ${live ? 'live' : ''}` },
    stage, dimmer, backCv, probe, pActor, eActor, pPlate.el, ePlate.el, banner, boardWrap, skillsEl, itemsEl, topEl, fxCv, fxLayer);
  root.replaceChildren(wrap);
  const theme = THEMES.find((x) => x.id === ctx.theme) || THEMES[(ctx.tIndex ?? 1) % THEMES.length];
  const mood = ctx.mood || (enemy.boss && theme.mood === 'day' ? 'dusk' : theme.mood);
  // khúc ảnh toàn cảnh dùng làm nền: chủ tướng ở khúc cuối (gần sơn trại), quân thường ở khúc giữa
  const bgPan = enemy.rank === 'boss' ? 0.85 : enemy.rank === 'elite' ? 0.6 : 0.3;
  const fx = createFx(fxCv);
  const fxBack = createFx(backCv);
  const ambient = createAmbient(ambientCv, mood);

  let boardAt = { x: 0, y: 0 }; // góc trên trái bàn cờ trong khung trận
  function layoutBoard() {
    boardEl.style.width = px(cell * COLS);
    boardEl.style.height = px(cell * ROWS);
    boardEl.style.setProperty('--cell', px(cell));
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const el = tileEls.get(viewGrid[r][c]);
      if (el) { el.style.width = el.style.height = px(cell); setPos(el, r, c); }
    }
    const a = boardEl.getBoundingClientRect();
    const b = wrap.getBoundingClientRect();
    boardAt = { x: a.left - b.left, y: a.top - b.top };
  }
  // Đặt nhân vật: chân ở (x, y), người cao figH px; thú dữ to hơn nhưng không rộng quá maxW
  function stand(who, x, y, figH, maxW) {
    const A = animOf(who);
    const el = actorOf(who);
    const beast = who === 'e' && eLook.beast;
    const mon = who === 'e' && eMon;
    let u = (figH / 60) * (who === 'e' ? eScale : 1);
    const [mh, mw] = mon ? lookSize(eLook) : [0, 0];
    if (beast) u = Math.min(u, maxW / 86);
    if (mon) u = Math.min(u, maxW / (mw + 22));
    A.resize(u);
    place(el, { left: x - A.originX, top: y - A.originY });
    el.style.setProperty('--fx', px(A.originX));
    el.style.setProperty('--fy', px(A.originY));
    el.style.setProperty('--fw', px(u * (beast ? 62 : mon ? Math.max(36, Math.min(70, mw * 0.75)) : 42)));
    foot[who] = mon ? { x, y, h: u * (mh * 0.9 + (eMon.fly ? 8 : 0)), w: u * Math.max(14, mw * 0.4) } : { x, y, h: beast ? u * 44 : u * 62, w: u * (beast ? 34 : 16) };
    el.style.setProperty('--fh', px(foot[who].h)); // chiều cao người: vỏ cương khí, dấu vận công
  }

  let lastLayout = '';
  function layout() {
    const W = wrap.clientWidth || window.innerWidth;
    const H = wrap.clientHeight || window.innerHeight;
    const sT = probe.offsetTop;
    const sL = probe.offsetLeft;
    const sR = Math.max(0, W - sL - probe.offsetWidth);
    const sB = Math.max(0, H - sT - probe.offsetHeight);
    const key = [W, H, sT, sL, sR, sB].join(',');
    if (key === lastLayout) return;
    lastLayout = key;
    const land = W > H * LAND_RATIO;
    wrap.classList.toggle('land', land);
    wrap.classList.toggle('port', !land);
    const pad = 8;
    const edge = 12; // bề dày khung bàn cờ (border trong battle.css)
    let groundY;
    let sides;
    if (land) {
      // Ngang: bàn cờ giữa, ta bên trái, địch bên phải, chiêu dọc mép trái, vật phẩm dọc mép phải
      const top = sT + pad;
      const bottom = H - sB - pad;
      const bannerH = 30;
      cell = Math.max(26, Math.floor(Math.min((bottom - top - bannerH - edge * 2) / ROWS, ((W - sL - sR) * 0.5 - edge * 2) / COLS, 72)));
      const bw = cell * COLS + edge * 2;
      const bx = Math.round((W - bw) / 2);
      place(boardWrap, { left: bx, top: top + bannerH, right: 'auto', bottom: 'auto' });
      place(banner, { left: bx + 20, width: bw - 40, top: top - 2, height: bannerH - 5, right: 'auto', bottom: 'auto' });
      const leftX = sL + pad;
      const rightX = W - sR - pad;
      const sideW = bx - leftX - pad;
      const plateW = Math.min(sideW, 260);
      place(pPlate.el, { left: leftX, top, width: plateW, right: 'auto' });
      place(ePlate.el, { left: rightX - plateW, top, width: plateW, right: 'auto' });
      const orb = clamp(Math.floor((bottom - top - 84) / 3.2) - 22, 38, 62);
      const colW = Math.max(orb + 18, 72);
      place(skillsEl, { left: leftX, top: top + 82, width: colW, right: 'auto', bottom: 'auto' });
      place(itemsEl, { left: rightX - orb - 10, top: top + 82, width: orb + 10, right: 'auto', bottom: 'auto' });
      wrap.style.setProperty('--orb', px(orb));
      place(topEl, { left: 'auto', right: W - rightX, top: 'auto', bottom: H - bottom, width: 'auto' });
      groundY = bottom - 44; // chừa chỗ cho hai nút ở góc dưới
      const figH = clamp(Math.min((bottom - top) * 0.48, sideW * 0.74), 70, 300);
      stand('p', leftX + sideW * 0.56, groundY, figH, sideW * 0.8);
      stand('e', rightX - sideW * (wideLook(eLook) ? 0.5 : 0.54), groundY, figH, sideW * 1.02);
      sides = [Math.max(0.06, (bx * 0.35) / W), Math.min(0.94, 1 - (bx * 0.35) / W)];
    } else {
      // Dọc: thanh trên, cảnh với hai bên, dòng lượt, bàn cờ, hàng chiêu
      const top = sT + 4;
      const topH = 34;
      const actH = 74;
      const actTop = H - sB - 4 - actH;
      const bannerH = 30;
      const avail = actTop - 6 - (top + topH);
      cell = Math.max(28, Math.floor(Math.min((W - sL - sR - 10 - edge * 2) / COLS, (avail - 160 - bannerH - edge * 2) / ROWS, 64)));
      const bw = cell * COLS + edge * 2;
      const bh = cell * ROWS + edge * 2;
      const boardTop = actTop - 6 - bh;
      const bx = Math.round((W - bw) / 2);
      place(boardWrap, { left: bx, top: boardTop, right: 'auto', bottom: 'auto' });
      place(banner, { left: bx + 22, width: bw - 44, top: boardTop - bannerH + 1, height: bannerH - 5, right: 'auto', bottom: 'auto' });
      place(topEl, { left: sL + pad, right: sR + pad, top, bottom: 'auto', width: 'auto' });
      const sceneTop = top + topH;
      const sceneBot = boardTop - bannerH - 2;
      const plateW = Math.min((W - sL - sR - 2 * pad - 6) / 2, 260);
      place(pPlate.el, { left: sL + pad, top: sceneTop, width: plateW, right: 'auto' });
      place(ePlate.el, { left: W - sR - pad - plateW, top: sceneTop, width: plateW, right: 'auto' });
      const itemW = Math.round(bw * 0.36);
      place(skillsEl, { left: bx, top: actTop, width: bw - itemW, right: 'auto', bottom: 'auto' });
      place(itemsEl, { left: bx + bw - itemW, top: actTop, width: itemW, right: 'auto', bottom: 'auto' });
      wrap.style.setProperty('--orb', px(Math.min(54, bw / 6.6)));
      groundY = sceneBot - 8;
      const figH = clamp(Math.min((sceneBot - sceneTop - 62) * 0.98, W * 0.42), 60, 240);
      stand('p', W * 0.24, groundY, figH, W * 0.44);
      stand('e', W * 0.76, groundY, figH, W * 0.44);
      sides = [0.14, 0.86];
    }
    layoutBoard();
    fx.resize(W, H);
    fxBack.resize(W, H);
    ambient.resize(W, H, groundY);
    paintBackdrop(W, H, groundY, sides);
  }
  function paintBackdrop(W, H, groundY, sides) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    backdrop.width = Math.round(W * dpr);
    backdrop.height = Math.round(H * dpr);
    const g = backdrop.getContext('2d');
    g.scale(dpr, dpr);
    if (!paintPaintedBattle(g, W, H, theme, groundY, bgPan)) {
      paintBattleBackdrop(g, W, H, { ...theme, mood }, { groundY, sides });
      // ảnh nền vẽ tay nạp xong thì vẽ lại
      preloadTheme(theme).then(() => { if (backdrop.isConnected) paintBackdrop(W, H, groundY, sides); });
    }
  }

  // ---- Ô xếp hình ----
  const at = (r, c, dy = 0) => `translate(${c * cell}px, ${r * cell + dy}px)`;
  function setPos(el, r, c) { el.style.transform = at(r, c); }
  const tileAt = (r, c) => tileEls.get(viewGrid[r][c]);
  const cellXY = (r, c) => ({ x: boardAt.x + (c + 0.5) * cell, y: boardAt.y + (r + 0.5) * cell });
  function makeTile(t, r, c) {
    const img = document.createElement('img');
    img.src = tileURL(t.type);
    img.className = 'ti';
    img.alt = '';
    img.draggable = false;
    const el = h('div', { class: 'tile' }, img);
    el.style.width = el.style.height = px(cell);
    el.dataset.type = t.type;
    setPos(el, r, c);
    tileEls.set(t.id, el);
    return el;
  }
  function renderAll(grid) {
    boardEl.replaceChildren();
    tileEls.clear();
    grid.forEach((row, r) => row.forEach((t, c) => {
      boardEl.append(makeTile(t, r, c));
      viewGrid[r][c] = t.id;
    }));
  }
  // Trượt một ô tới chỗ mới
  function slide(el, r0, c0, r1, c1, ms = 170) {
    setPos(el, r1, c1);
    el.animate([{ transform: at(r0, c0) }, { transform: at(r1, c1) }], { duration: ms, easing: 'cubic-bezier(.3,.1,.25,1)' });
  }
  // Rơi theo trọng lực rồi nảy nhẹ, trả về số ms
  function drop(el, r0, r1, c) {
    const fall = 60 + 128 * Math.sqrt(Math.max(1, r1 - r0));
    const total = fall + 130;
    setPos(el, r1, c);
    el.animate([
      { transform: at(r0, c), easing: 'cubic-bezier(.5,.05,.85,.7)' },
      { transform: at(r1, c), offset: fall / total, easing: 'cubic-bezier(.2,.7,.5,1)' },
      { transform: at(r1, c, -cell * 0.09), offset: (fall + 60) / total, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { transform: at(r1, c) },
    ], { duration: total });
    return total;
  }

  layout();
  renderAll(battle.grid);
  // mở màn: các ô rơi xuống theo từng cột
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    tileAt(r, c).animate([
      { transform: at(r - ROWS - 1, c), easing: 'cubic-bezier(.4,.1,.7,.8)' },
      { transform: at(r, c), offset: 0.8 }, { transform: at(r, c, -cell * 0.08), offset: 0.9 }, { transform: at(r, c) },
    ], { duration: 480, delay: c * 28 + (ROWS - r) * 22, fill: 'backwards' });
  }
  requestAnimationFrame(() => { lastLayout = ''; layout(); });

  let resizeQueued = false;
  const offView = onViewChange(() => {
    if (!document.body.contains(boardEl)) { offView(); return; }
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; layout(); });
  });

  // ---- Hiệu ứng ----
  const later = (ms, fn) => tmo(() => { if (document.body.contains(wrap)) fn(); }, ms);
  const otherOf = (who) => (who === 'p' ? 'e' : 'p');
  // tâm thân nhân vật (k = 0 ở chân, 1 ở đỉnh đầu)
  function bodyAt(who, k = 0.5) {
    const f = foot[who];
    return { x: f.x, y: f.y - f.h * k };
  }
  function centerOf(el) {
    const a = el.getBoundingClientRect();
    const b = wrap.getBoundingClientRect();
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
  }
  // nơi hạt sáng của từng loại ô bay về
  function goalOf(kind, who) {
    const p = plateOf(who);
    if (kind === 'sam') return centerOf(p.hpBar);
    if (kind === 'phu') return centerOf(p.enEl);
    if (kind === 'trong' && p.moEl) return centerOf(p.moEl);
    if (kind === 'dao' || kind === 'khien') return bodyAt(who, 0.5);
    return centerOf(p.ava);
  }
  function floatText(x, y, text, cls) {
    const el = h('div', { class: `float ${cls}` }, text);
    el.style.left = `${clamp(x, 34, wrap.clientWidth - 34)}px`;
    el.style.top = `${Math.max(30, y)}px`;
    fxLayer.append(el);
    tmo(() => el.remove(), 1200);
  }
  function floatOn(who, text, cls) {
    const p = bodyAt(who, 0.95);
    floatText(p.x + (Math.random() * 30 - 15), p.y, text, cls);
  }
  // Chữ lớn giữa bàn cờ
  function announce(text, cls = '', ms = 900) {
    const p = { x: boardAt.x + (cell * COLS) / 2, y: boardAt.y + (cell * ROWS) * 0.4 };
    const el = h('div', { class: `announce ${cls}` }, text);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    el.style.animationDuration = `${ms}ms`;
    fxLayer.append(el);
    tmo(() => el.remove(), ms);
  }
  function pulse(el, cls, ms = 450) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    tmo(() => el.classList.remove(cls), ms);
  }
  function shake(power = 6) {
    const k = (a, b) => ({ transform: `translate(${a * power}px, ${b * power}px)` });
    for (const el of [stage, boardWrap]) el.animate([k(0, 0), k(-1, 0.5), k(0.9, -0.6), k(-0.6, -0.3), k(0.4, 0.3), k(0, 0)], { duration: 260 });
  }
  // Rung cả màn hình (nhân vật, bảng tên, bàn cờ cùng rung), phóng nhẹ để mép không lộ nền
  function quake(power = 11, ms = 440) {
    const z = 1 + (power + 2) / Math.min(wrap.clientWidth, wrap.clientHeight);
    const k = (a, b, s = z) => ({ transform: `translate(${a * power}px, ${b * power}px) scale(${s})` });
    wrap.animate([k(0, 0, 1), k(-1, 0.6, z * 1.012), k(0.95, -0.7), k(-0.8, -0.45), k(0.6, 0.55), k(-0.4, 0.25), k(0.22, -0.18), k(0, 0, 1)], { duration: ms, easing: 'ease-out' });
  }
  // Chí mạng: cú hất thật mạnh theo hướng đòn đánh (kèm nghiêng và phóng to) rồi dư chấn tắt dần
  function critQuake(dir, power = 24) {
    const z = 1 + (power * 1.5 + 6) / Math.min(wrap.clientWidth, wrap.clientHeight); // phóng vừa đủ che mép, không thành cú zoom
    const k = (x, y, r, offset, s = z) => ({ offset, transform: `translate(${x * dir * power}px, ${y * power}px) rotate(${r * dir}deg) scale(${s})` });
    wrap.animate([
      k(0, 0, 0, 0, 1),
      k(1, 0.4, 1.6, 0.05, z * 1.02),
      k(-0.85, -0.65, -1.2, 0.17),
      k(0.7, 0.55, 0.9, 0.3),
      k(-0.52, -0.42, -0.6, 0.44),
      k(0.36, 0.32, 0.35, 0.58),
      k(-0.22, -0.18, -0.15, 0.72),
      k(0.1, 0.08, 0, 0.86),
      k(0, 0, 0, 1, 1),
    ], { duration: 680, easing: 'ease-out' });
  }
  function screenFlash(cls, at) {
    const el = h('div', { class: `screen-flash ${cls}` });
    if (at) { el.style.setProperty('--x', `${at.x}px`); el.style.setProperty('--y', `${at.y}px`); }
    wrap.insertBefore(el, fxCv);
    tmo(() => el.remove(), 420);
  }
  // Chí mạng: rung mạnh cả màn, chớp sáng tại chỗ trúng, vòng nổ và tia sáng
  function critBurst(target, attacker) {
    const p = bodyAt(target, 0.5);
    const s = Math.max(60, foot[target].h);
    critQuake(attacker === 'p' ? 1 : -1, attacker === 'p' ? 24 : 20);
    screenFlash('crit', p);
    fx.flash(p.x, p.y, s * 1.05, '#f4ffd8', { life: 0.3 });
    fx.ring(p.x, p.y, s * 0.95, '#9dff7a', { life: 0.5, width: 8 });
    fx.ring(p.x, p.y, s * 0.6, '#ffffff', { life: 0.36, width: 4, delay: 0.06 });
    fx.sparks(p.x, p.y, '#d8ff9a', 28, { speed: 400, size: 5, g: 120, life: 0.62 });
    haptic('crit');
  }
  // Lời thoại trong bong bóng
  let lastSay = -9999;
  function say(who, lines, force = false, greet = false) {
    if (battle.over) return; // đã gục thì không nói nữa
    const now = performance.now();
    if (!force && now - lastSay < 6000) return;
    lastSay = now;
    // Lời chào và màn ngang: trên đầu (tướng cao quá thì cạnh đầu). Đang đánh ở màn dọc: bên hông, dưới cằm đối thủ, để không che mặt và số sát thương.
    const port = wrap.classList.contains('port');
    const dir = who === 'p' ? 1 : -1;
    const me = foot[who];
    const other = foot[otherOf(who)];
    const topOf = (w) => foot[w].y - foot[w].h * (w === 'e' && eLook.beast ? 1.24 : 1.12);
    const plateEnd = wrap.querySelector('.plate.enemy').getBoundingClientRect().bottom - wrap.getBoundingClientRect().top;
    const above = !port || (greet && topOf(who) - plateEnd > 62); // đủ chỗ cho bong bóng hai dòng
    const el = h('div', { class: `bubble ${above ? 'up' : who === 'p' ? 'left' : 'right'}` }, pickOne(who === 'e' && (eLook.beast || eMon) ? SAY[eLook.beast || eMon.say] || SAY.tiger : lines));
    fxLayer.append(el);
    const half = el.offsetWidth / 2 + 8;
    el.style.left = `${above ? Math.max(half, Math.min(wrap.clientWidth - half, me.x)) : me.x + dir * me.w * 1.3}px`;
    el.style.top = `${!port ? bodyAt(who, 1.22).y : above ? topOf(who) - 6 : greet ? topOf(otherOf(who)) : me.y - Math.max(6, Math.min(me.h * 0.3, other.h * 0.42 - el.offsetHeight))}px`;
    tmo(() => el.remove(), 2200);
  }

  // Ra đòn: cận chiến thì lao tới sát đối thủ rồi lùi về, đánh xa thì bắn. Trúng sau IMPACT ms.
  const dash = { p: null, e: null };
  function attackMove(who) {
    const tgt = otherOf(who);
    const color = strikeColor(who);
    const reach = reachOf[who];
    animOf(who).play('attack', reach === 'melee' ? 560 : 480);
    if (reach !== 'melee') {
      // nhân vật bằng ảnh: phép rời đầu trượng đâm thẳng ra trước, tên rời dây cung ngang vai; kiểu vẽ cũ giơ trượng lên cao
      const img = hasSprite(who === 'p' ? heroLook : eLook, elemOf(who));
      const at = reach === 'arrow' ? (img ? [0.63, 1.95] : [0.48, 1.6]) : who === 'e' && eMon ? [0.6, 0.6] : img ? [0.59, 4.2] : [0.95, 1.6];
      const from = bodyAt(who, at[0]);
      from.x += (who === 'p' ? 1 : -1) * foot[who].w * at[1];
      later(IMPACT - 190, () => fx.shot(from, bodyAt(tgt, 0.5), color, { arrow: reach === 'arrow', life: 0.19, size: reach === 'arrow' ? 12 : 14 }));
      return;
    }
    const el = actorOf(who);
    const dir = who === 'p' ? 1 : -1;
    const dx = Math.round(foot[tgt].x - foot[who].x - dir * (foot[tgt].w + foot[who].w * strikeGap(who === 'p' ? heroLook : eLook, elemOf(who))));
    const go = (x, y = 0) => ({ transform: `translate(${x}px, ${y}px)` });
    const old = dash[who];
    const near = old && old.playState === 'running' && old.currentTime < 560;
    if (old) old.cancel();
    el.classList.add('front');
    // đang đứng sát địch thì đánh tiếp luôn, khỏi chạy lại
    const keys = near
      ? [go(dx), { ...go(dx - dir * 10), offset: 0.18 }, { ...go(dx), offset: 0.36 }, { ...go(dx), offset: 0.66 }, go(0)]
      : [{ ...go(0), easing: 'cubic-bezier(.5,0,.3,1)' }, { ...go(dx), offset: 0.24 }, { ...go(dx), offset: 0.68, easing: 'cubic-bezier(.5,0,.4,1)' }, go(0)];
    const a = el.animate(keys, { duration: 760 });
    dash[who] = a;
    a.onfinish = () => { if (dash[who] === a) el.classList.remove('front'); };
    if (!near) fx.sparks(foot[who].x, foot[who].y - 4, '#e8d8b8', 8, { speed: 120, size: 5, g: -40, life: 0.45, dir: dir > 0 ? Math.PI : 0, spread: 1.4 });
  }

  function showBanner(text, cls = '') {
    if (banner.textContent === text && banner.className === `banner ${cls}`) return;
    banner.textContent = text;
    banner.className = `banner ${cls}`;
    banner.animate([{ transform: 'scale(.9)', opacity: 0.4 }, { transform: 'scale(1.04)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 260 });
  }
  function turnBanner() {
    if (battle.over) return;
    if (live) {
      showBanner('Thanh cam đầy là địch ra đòn!', 'mine');
      pActor.classList.add('active');
      return;
    }
    const mine = battle.turn === 'p';
    // quái mạnh ra đòn chậm: ta đi battle.pace nước địch mới đi một lần
    const left = battle.pace - battle.paced;
    showBanner(mine ? (battle.pace > 1 ? `Lượt của bạn · còn ${left} nước` : 'Lượt của bạn') : `Lượt của ${battle.e.name}`, mine ? 'mine' : 'theirs');
    pActor.classList.toggle('active', mine);
    eActor.classList.toggle('active', !mine);
    pPlate.el.classList.toggle('turn', mine);
    ePlate.el.classList.toggle('turn', !mine);
    boardWrap.classList.toggle('theirs', !mine);
  }
  function updatePanels(snap) {
    pPlate.update(snap.p, pActor.classList.contains('stun'));
    ePlate.update(snap.e, eActor.classList.contains('stun'));
    const st = snap.e.status;
    eActor.classList.toggle('guarded', !!st.guard);
    eActor.classList.toggle('charging', st.charge > 0);
    if (st.charge > 0) chargeMark.lastChild.replaceChildren(...Array.from({ length: CHARGE_LEN[battle.mode] || CHARGE_LEN.turn }, (_, i) => h('i', { class: i < st.charge ? 'on' : '' })));
  }

  let toldLow = false;
  // Cảnh trúng đòn, gọi đúng lúc vũ khí chạm người
  function hitScene(d, attacker, skill = false) {
    const target = otherOf(attacker);
    const p = bodyAt(target, 0.5);
    const color = strikeColor(attacker);
    const tinted = attacker === 'p' && wTier > 0;
    if (d.dodged) {
      floatOn(target, 'Né!', 'miss');
      fx.sparks(p.x, p.y, '#d8ffe0', 10, { speed: 160, size: 4, g: 0 });
      return;
    }
    const big = d.crit || d.rally || d.elem > 1;
    if (!skill) fx.slash(p.x, p.y, foot[target].h * 0.5, attacker === 'p' ? 1 : -1, d.crit && !tinted ? '#9dff7a' : color, { strong: big || wTier >= 8 });
    if (!skill && attacker === 'p' && wTier >= 8) fx.sparks(p.x, p.y, '#ffe08a', 14, { speed: 220, size: 5, g: 60, life: 0.5 });
    if (d.rally) {
      fx.slash(p.x, p.y, foot[target].h * 0.55, attacker === 'p' ? -1 : 1, '#ffd24a', { strong: true, delay: 0.07 });
      fx.ring(p.x, p.y, foot[target].h * 0.8, '#ffd24a', { life: 0.45, width: 7 });
      fx.sparks(p.x, p.y, '#ffd86a', 20, { speed: 320, size: 5, g: 160, life: 0.55 });
    }
    animOf(target).play('hit', 480);
    pulse(actorOf(target), 'hit', 380);
    if (d.crit) critBurst(target, attacker);
    else if (d.rally) quake(7, 360);
    else if (!skill && (big || attacker === 'e')) shake(big ? 7 : 4);
    // thú dữ thấp người: đẩy số lên cao để không dính vào chữ bên dưới
    if (d.amount > 0 || !d.absorbed) floatText(p.x + Math.random() * 24 - 12, foot[target].y - Math.max(foot[target].h * 0.95, cell * 3.1), `-${d.amount}`, d.crit ? 'dmg crit' : d.elem > 1 || d.rally ? 'dmg strong' : d.elem < 1 ? 'dmg weak' : 'dmg');
    if (d.absorbed) floatText(p.x, p.y + 22, `giáp đỡ ${d.absorbed}`, 'fx-khien small');
    if (d.guarded) { fx.ring(p.x, p.y, foot[target].h * 0.55, '#ffd27a', { life: 0.32, width: 4 }); floatText(p.x, p.y + 44, 'cương khí đỡ', 'fx-guard small'); }
    if (d.crit) floatText(p.x, p.y - foot[target].h * 0.1, 'Chí mạng!', 'tag crit');
    const tag = d.rally ? 'Xung trận x2!' : !d.crit && d.elem > 1 ? 'Khắc hệ!' : !d.crit && d.vuln ? 'Sơ hở!' : '';
    if (tag) floatText(p.x, p.y - foot[target].h * (d.crit ? 0.36 : 0.1), tag, 'tag');
    if (attacker === 'e') { haptic('heavy'); if (Math.random() < 0.35) say('e', SAY.hit); } else {
      if (!toldLow && battle.e.hp > 0 && battle.e.hp < battle.e.maxHp * 0.3) { toldLow = true; say('e', SAY.low, true); } else if (big) say('e', SAY.hurt);
    }
  }
  // Phá cương: vỏ cương khí vỡ tan, địch lộ sơ hở
  function shatter(who) {
    const p = bodyAt(who, 0.5);
    later(60, () => {
      actorOf(who).classList.remove('guarded'); // vỏ cương khí vỡ ngay lúc trúng, không chờ hết hoạt ảnh
      fx.shards(p.x, p.y, '#ffd27a', 9, { speed: 260, size: 7 });
      fx.ring(p.x, p.y, foot[who].h * 0.75, '#ffe6a0', { life: 0.5, width: 8 });
      floatText(p.x, p.y - foot[who].h * 0.5, 'Phá cương!', 'tag');
      quake(8, 380);
    });
    showBanner(`Phá cương! Địch chịu thêm ${Math.round(BREAK_VULN * 100)}% đòn`, 'extra');
  }
  // Cắt ngang vận công: luồng khí đỏ tan đi, địch mất lượt
  function interrupt(who, sk) {
    const p = bodyAt(who, 0.6);
    later(120, () => {
      fx.flash(p.x, p.y, foot[who].h * 0.55, '#ffffff', { life: 0.3 });
      fx.sparks(p.x, p.y, '#ff6a4a', 16, { speed: 260, size: 5, g: 80, life: 0.5 });
      floatText(p.x, p.y - foot[who].h * 0.3, sk.doan ? 'Đoạn mạch!' : 'Cắt ngang!', 'tag crit');
    });
    showBanner('Cắt ngang vận công! Địch mất lượt', 'extra');
  }
  function showDamage(d, attacker) {
    attackMove(attacker);
    later(IMPACT, () => hitScene(d, attacker));
  }

  // ---- Phát sự kiện ----
  async function animateSwap(a, b) {
    const idA = viewGrid[a[0]][a[1]];
    const idB = viewGrid[b[0]][b[1]];
    const A = tileEls.get(idA);
    A.classList.add('lift');
    slide(A, ...a, ...b);
    slide(tileEls.get(idB), ...b, ...a);
    viewGrid[a[0]][a[1]] = idB;
    viewGrid[b[0]][b[1]] = idA;
    await sleep(170);
    A.classList.remove('lift');
  }
  async function animateInvalid(a, b) {
    await animateSwap(a, b);
    await animateSwap(a, b);
    haptic('warning');
  }
  function highlight(cells, on) {
    for (const [r, c] of cells) tileAt(r, c)?.classList.toggle('hint', on);
  }

  async function playCascade(ev) {
    let hits = false;
    ev.groups.forEach((g, i) => {
      const f = ev.fx[i];
      const cx = g.cells.reduce((s, [, c]) => s + c, 0) / g.cells.length;
      const cy = g.cells.reduce((s, [r]) => s + r, 0) / g.cells.length;
      const p = cellXY(cy, cx);
      const color = TILE_COLOR[f.kind] || '#ffffff';
      if (f.kind === 'dao') { hits = true; showDamage(f, ev.who); } else if (f.amount > 0 && FX_TEXT[f.kind]) {
        const goal = goalOf(f.kind, ev.who);
        later(120, () => fx.orbs(p, goal, color, Math.min(9, g.size + 2), { life: 0.42, size: cell * 0.2 }));
        floatText(p.x, p.y, FX_TEXT[f.kind](f.amount), `fx-${f.kind}`);
        if (f.kind === 'khien') later(520, () => { pulse(actorOf(ev.who), 'guard', 500); fx.ring(goal.x, goal.y, foot[ev.who].h * 0.6, '#9fd8ff', { width: 6 }); });
        if (f.kind === 'sam') later(500, () => fx.rise(foot[ev.who].x, foot[ev.who].y, foot[ev.who].h * 0.5, HEAL, 7));
      }
      if (g.size >= 4) {
        const rs = g.cells.map(([r]) => r); const cs = g.cells.map(([, c]) => c);
        const rowOf = rs.find((r) => rs.filter((x) => x === r).length >= 3);
        const colOf = cs.find((c) => cs.filter((x) => x === c).length >= 3);
        if (rowOf !== undefined) fx.beam(boardAt.x, cellXY(rowOf, 0).y, boardAt.x + cell * COLS, cellXY(rowOf, 0).y, color, cell * 1.3);
        if (colOf !== undefined) fx.beam(cellXY(0, colOf).x, boardAt.y, cellXY(0, colOf).x, boardAt.y + cell * ROWS, color, cell * 1.3);
        floatText(p.x, p.y - cell * 0.7, g.size >= 5 ? 'Tuyệt đỉnh!' : 'Hay lắm!', 'tag');
      }
    });
    if (ev.combo > 0) announce(`Liên hoàn x${ev.combo + 1}`, 'combo', 800);
    if (ev.who === 'p') haptic(ev.combo > 0 ? 'medium' : 'light');
    // ô sáng lên, phồng ra rồi vỡ
    for (const t of ev.removed) {
      const el = tileEls.get(t.id);
      if (!el) continue;
      el.classList.add('pop');
      el.firstChild.animate([
        { transform: 'scale(1)' }, { transform: 'scale(1.2)', offset: 0.45, easing: 'cubic-bezier(.6,0,.9,.4)' }, { transform: 'scale(.1)', opacity: 0.2 },
      ], { duration: 190, fill: 'forwards' });
      const q = cellXY(t.r, t.c);
      fx.popTile(q.x, q.y, TILE_COLOR[el.dataset.type] || '#ffffff', cell, 0.1);
    }
    later(hits ? IMPACT : 340, () => updatePanels(ev.snap));
    await sleep(185);
    for (const t of ev.removed) {
      tileEls.get(t.id)?.remove();
      tileEls.delete(t.id);
      viewGrid[t.r][t.c] = null;
    }
    for (const m of ev.moves) if (viewGrid[m.fromR][m.c] === m.id) viewGrid[m.fromR][m.c] = null;
    let wait = 0;
    for (const m of ev.moves) {
      wait = Math.max(wait, drop(tileEls.get(m.id), m.fromR, m.toR, m.c));
      viewGrid[m.toR][m.c] = m.id;
    }
    for (const s of ev.spawns) {
      const el = makeTile({ id: s.id, type: s.type }, s.toR, s.c);
      boardEl.append(el);
      viewGrid[s.toR][s.c] = s.id;
      wait = Math.max(wait, drop(el, s.fromR, s.toR, s.c));
    }
    await sleep(Math.max(250, wait - 60));
  }

  // ---- Tuyệt chiêu: mỗi chiêu một cảnh trong art/skillfx.js, trả về ms chờ tới lúc có tác dụng ----
  const skillFx = createSkillFx(fx, fxBack, { later, shake });
  function playScene(id, who) {
    const A = animOf(who);
    return skillFx.scenes[id]({
      C: foot[who], T: foot[otherOf(who)], dir: who === 'p' ? 1 : -1,
      edge: Math.min(foot[who].x, wrap.clientWidth - foot[who].x) - 3, // khoảng cách tới mép màn hình
      play: (st, ms) => A.play(st, ms),
      melee: () => { attackMove(who); return IMPACT; },
      ghost: (color) => ({ cv: tintedCopy(A.el, color), x: foot[who].x - A.originX, y: foot[who].y - A.originY, w: parseFloat(A.el.style.width), h: parseFloat(A.el.style.height) }),
    });
  }
  // Dải tên chiêu lướt ngang có mặt nhân vật. Chân dung vẽ sẵn để lúc ra chiêu không bị khựng.
  const cutFace = {
    p: portrait(heroLook, battle.p.element, 150, { crop: 'head', state: 'cast' }),
    e: portrait(eLook, battle.e.element, 150, { crop: 'head', facing: -1, state: 'cast' }),
  };
  function cutin(who, name, warm = false) {
    const dir = who === 'p' ? 1 : -1;
    const port = wrap.classList.contains('port');
    const face = h('span', { class: 'ci-face' }, cutFace[who]);
    const label = h('b', {}, name);
    const el = h('div', { class: `cutin e-${elemOf(who)} ${who === 'p' ? '' : 'flip'}` }, h('div', { class: 'ci-band' }, h('i', { class: 'ci-lines' })), face, label);
    const hh = clamp(cell * 2.5, 84, 150);
    place(el, { left: port ? 0 : boardAt.x - 24, width: port ? wrap.clientWidth : cell * COLS + 48, top: boardAt.y + cell * (port ? 2.4 : 1.3) - hh / 2, height: hh });
    el.style.setProperty('--h', px(hh));
    if (warm) el.style.opacity = 0.012; // vẽ sẵn lúc vào trận, mắt không thấy
    fxLayer.append(el);
    const ms = live ? 800 : 1050;
    const x = (v, o = 1) => ({ transform: `translateX(${v * dir}px)`, opacity: o });
    el.firstChild.animate([[0, 0], [1.08, 0.1], [1, 0.16], [1, 0.86], [0, 1]].map(([v, offset]) => ({ transform: `skewY(${-1.8 * dir}deg) scaleY(${v})`, offset })), { duration: ms, fill: 'both' });
    face.animate([{ ...x(-260, 0), easing: 'cubic-bezier(.1,.8,.3,1)' }, { ...x(0), offset: 0.2 }, { ...x(14), offset: 0.82, easing: 'ease-in' }, x(240, 0)], { duration: ms, fill: 'both' });
    label.animate([{ ...x(280, 0), easing: 'cubic-bezier(.1,.8,.3,1)' }, { ...x(0), offset: 0.22 }, { ...x(-10), offset: 0.82, easing: 'ease-in' }, x(160, 0)], { duration: ms, fill: 'both' });
    tmo(() => el.remove(), ms);
  }
  // Trận đầu tiên: diễn thử hiệu ứng gần như trong suốt lúc các ô đang rơi xuống
  if (!warmed) {
    warmed = true;
    cutin('p', SKILLS[battle.p.skills[0]]?.name || '', true);
    const ghosts = h('div', { class: 'warmup' },
      ['dmg', 'dmg strong', 'dmg crit', 'fx-sam big', 'tag'].map((c) => h('div', { class: `float ${c}`, style: 'left:50%;top:30%' }, '-0123456789')),
      ['hit', 'guard', 'frozen'].map((c) => h('div', { class: `actor ${c}` }, portrait(heroLook, battle.p.element, pA.el.offsetHeight))),
      // các dáng vung vũ khí và tụ phép của hai bên
      [['attack', 0.15], ['attack', 0.35], ['attack', 0.55], ['attack', 0.75], ['cast', 0.5], ['hit', 0.3]].flatMap(([state, p]) => [
        h('div', { class: 'actor' }, portrait(heroLook, battle.p.element, pA.el.offsetHeight, { state, p })),
        h('div', { class: 'actor' }, portrait(eLook, battle.e.element, eA.el.offsetHeight, { state, p, facing: -1 }))]));
    fxLayer.append(ghosts);
    fxCv.style.opacity = backCv.style.opacity = 0.012;
    skillFx.warm(wrap.clientWidth / 2, foot.p.y, Math.max(60, foot.p.h * 0.6));
    tmo(() => { ghosts.remove(); fx.clear(); fxBack.clear(); fxCv.style.opacity = backCv.style.opacity = ''; }, 520);
  }

  async function playEvent(ev) {
    switch (ev.type) {
      case 'swap':
        if (ev.who === 'e') { highlight([ev.a, ev.b], true); await sleep(340); highlight([ev.a, ev.b], false); }
        await animateSwap(ev.a, ev.b);
        break;
      case 'cascade':
        await playCascade(ev);
        break;
      case 'skill': {
        const sk = SKILLS[ev.skillId];
        const who = ev.who;
        const tgt = otherOf(who);
        showBanner(`${who === 'p' ? 'Bạn' : battle.e.name} dùng ${sk.name}!`, 'skill');
        cutin(who, sk.name);
        animOf(who).play('cast', 440);
        skillFx.aura(foot[who], ELEM_COLOR[elemOf(who)]);
        dimmer.className = `dimmer on e-${elemOf(who)}`;
        await sleep(400);
        const wait = playScene(ev.skillId, who);
        later(wait + 420, () => dimmer.classList.remove('on'));
        await sleep(wait);
        if (sk.dmg || ev.dodged) hitScene(ev, who, true);
        if (ev.healed) floatOn(who, `+${ev.healed}`, 'fx-sam big');
        if (ev.armorGain) { floatOn(who, `+${ev.armorGain} giáp`, 'fx-khien big'); pulse(actorOf(who), 'guard', 600); }
        // trạng thái hiện sau và thấp hơn, để không che số sát thương
        const note = (text, cls) => later(240, () => { const p = bodyAt(tgt, 0.26); floatText(p.x, p.y, text, cls); });
        if (ev.dodged) { /* né rồi: không hiện hiệu ứng lên địch */ } else if (ev.drained) { note(`-${energyText(ev.drained)} vạch linh khí`, 'fx-phu'); fx.orbs(bodyAt(tgt, 0.5), centerOf(plateOf(who).enEl), '#c478ff', 9); }
        // quái mạnh vừa bị khống chế thì kháng lần kế (chỉ cắt ngang vận công mới làm mất lượt)
        if (sk.freeze && !ev.dodged && ev.resisted) note(sk.stun ? 'Kháng tê liệt' : 'Kháng băng', 'fx-guard');
        else if (sk.freeze && !ev.dodged) { note(sk.stun ? 'Tê liệt!' : 'Đóng băng!', sk.stun ? 'fx-loi' : 'fx-thuy'); actorOf(tgt).classList.add('frozen'); actorOf(tgt).classList.toggle('stun', !!sk.stun); }
        if (ev.push) note('Đẩy lùi!', 'fx-dot');
        if (sk.dot && !ev.dodged) note(sk.dot.kind === 'burn' ? 'Thiêu đốt!' : 'Trúng độc!', sk.dot.kind === 'burn' ? 'fx-dot' : 'fx-sam');
        if (sk.cleanse) actorOf(who).classList.remove('frozen');
        if (ev.broke) shatter(tgt);
        if (ev.interrupted) interrupt(tgt, sk);
        haptic('medium');
        updatePanels(ev.snap);
        await sleep(520);
        break;
      }
      case 'item': {
        const C = foot.p;
        if (ev.healed) { floatOn('p', `+${ev.healed}`, 'fx-sam big'); fx.rise(C.x, C.y, C.h * 0.6, HEAL, 14); }
        if (ev.energy) { floatOn('p', `+${energyText(ev.energy)} vạch linh khí`, 'fx-phu big'); fx.orbs(bodyAt('p', 0.5), centerOf(pPlate.enEl), '#ffd24a', 7); }
        updatePanels(ev.snap);
        await sleep(450);
        break;
      }
      case 'dot': {
        const label = { burn: 'bỏng', poison: 'độc', fatigue: 'kiệt sức' }[ev.kind];
        const p = bodyAt(ev.who, 0.4);
        floatOn(ev.who, `-${ev.amount} ${label}`, 'fx-dot');
        pulse(actorOf(ev.who), 'hit', 380);
        animOf(ev.who).play('hit', 380);
        if (ev.kind !== 'fatigue') fx.sparks(p.x, p.y, ev.kind === 'burn' ? '#ff8a2a' : '#9be83a', 14, { speed: 130, g: -160, size: 5, life: 0.7 });
        updatePanels(ev.snap);
        await sleep(450);
        break;
      }
      case 'guard': { // cương khí hồi lại
        const c = bodyAt(ev.who, 0.5);
        fx.ring(c.x, c.y, foot[ev.who].h * 0.7, '#ffd27a', { life: 0.5, width: 6 });
        pulse(actorOf(ev.who), 'guard', 500);
        updatePanels(ev.snap);
        showBanner('Địch vận lại cương khí hộ thể', 'theirs');
        await sleep(420);
        break;
      }
      case 'charge': { // vận công: báo trước 2 nhịp rồi tung tuyệt kỹ
        const c = bodyAt(ev.who, 0.5);
        animOf(ev.who).play('cast', 520);
        fx.ring(c.x, c.y, foot[ev.who].h * 0.75, '#ff5a3a', { life: 0.55, width: 6 });
        fx.rise(foot[ev.who].x, foot[ev.who].y, foot[ev.who].h * 0.45, '#ff7a4a', 8);
        updatePanels(ev.snap);
        if (ev.start) {
          showBanner('Địch vận công! Chiêu 2–3 vạch cắt được', 'theirs');
          announce('Vận công!', 'lose', 900);
          haptic('warning');
        } else showBanner(`${battle.e.name} sắp tung tuyệt kỹ!`, 'theirs');
        await sleep(ev.start ? 700 : 480);
        break;
      }
      case 'ult': { // tuyệt kỹ sau khi vận công đủ
        const who = ev.who;
        const tgt = otherOf(who);
        showBanner(`${who === 'p' ? 'Bạn' : battle.e.name} tung tuyệt kỹ!`, 'theirs');
        cutin(who, 'Tuyệt kỹ');
        animOf(who).play('cast', 480);
        dimmer.className = `dimmer on e-${elemOf(who)}`;
        const c = bodyAt(who, 0.5);
        fx.ring(c.x, c.y, foot[who].h * 0.9, '#ff5a3a', { life: 0.5, width: 9 });
        await sleep(480);
        const p = bodyAt(tgt, 0.5);
        fx.shot(c, p, ELEM_COLOR[elemOf(who)], { size: 26, life: 0.3 });
        await sleep(300);
        fx.flash(p.x, p.y, foot[tgt].h * 0.9, '#ff6a4a', { life: 0.4 });
        fx.sparks(p.x, p.y, '#ffb36a', 22, { speed: 340, size: 6, life: 0.6 });
        animOf(tgt).play('hit', 520);
        pulse(actorOf(tgt), 'hit', 380);
        quake(14, 520);
        haptic('heavy');
        floatText(p.x, foot[tgt].y - Math.max(foot[tgt].h * 0.95, cell * 3.1), `-${ev.amount}`, 'dmg crit');
        if (ev.absorbed) floatText(p.x, p.y + 22, `giáp đỡ ${ev.absorbed}`, 'fx-khien small');
        updatePanels(ev.snap);
        later(420, () => dimmer.classList.remove('on'));
        await sleep(560);
        break;
      }
      case 'strike':
        showDamage(ev, ev.who);
        later(IMPACT, () => updatePanels(ev.snap));
        await sleep(520);
        break;
      case 'skip':
        showBanner(`${ev.who === 'p' ? 'Bạn' : battle.e.name} ${actorOf(ev.who).classList.contains('stun') ? 'bị tê liệt' : 'bị đóng băng'}, mất lượt!`, 'skill');
        updatePanels(ev.snap);
        await sleep(800);
        actorOf(ev.who).classList.remove('frozen');
        break;
      case 'shuffle':
        showBanner('Hết nước đi, xáo lại bàn cờ', 'skill');
        boardEl.classList.add('fade');
        await sleep(250);
        renderAll(ev.grid);
        boardEl.classList.remove('fade');
        await sleep(300);
        break;
      case 'extra':
        showBanner(ev.push ? 'Xếp từ 4 ô: địch bị đẩy lùi!' : 'Xếp từ 4 ô: thêm lượt!', 'extra');
        if (!ev.push) announce('Thêm lượt!', 'extra', 800);
        await sleep(ev.push ? 120 : 420);
        break;
      case 'turn':
      case 'pace':
        turnBanner();
        break;
      default:
        break;
    }
  }

  async function play(events) {
    for (const ev of events) await playEvent(ev);
  }

  // ---- Chế độ thanh hành động (trận chủ tướng) ----
  // Luật tính ngay khi xảy ra, còn hoạt ảnh diễn nối đuôi nhau qua một hàng đợi để máu không nhảy ngược.
  let queue = Promise.resolve();
  function enqueue(events) {
    queue = queue.then(() => play(events));
    return queue;
  }
  async function enemyMoves(events) {
    enemyBusy++;
    refreshActions();
    striking = events.some((e) => e.who === 'e' && (e.type === 'strike' || e.type === 'skill'));
    await enqueue(events);
    striking = false;
    enemyBusy--;
    if (finished || locked || enemyBusy) return; // còn loạt khác đang diễn, loạt đó sẽ kết thúc trận nếu cần
    if (battle.over) { finish(); return; }
    turnBanner();
    refreshActions();
    if (pending) { const [a, b] = pending; pending = null; doSwap(a, b); }
  }
  let striking = false; // địch đang ra đòn: giữ thanh đầy tới khi diễn xong
  let lastT = 0;
  let grace = 1.6;      // vài giây đầu để người chơi nhìn bàn
  let wasFrozen = false;
  let autoWait = 0;
  function frame(t) {
    if (!document.body.contains(boardEl)) return;
    const real = lastT ? Math.min(0.1, (t - lastT) / 1000) : 0; // rời tab thì trận đứng yên
    const dt = real * spd;
    lastT = t;
    fx.frame(dt);
    fxBack.frame(dt);
    ambient.frame(real, t / 1000);
    if (spd !== 1) for (const a of wrap.getAnimations({ subtree: true })) if (a.playbackRate !== spd) a.playbackRate = spd;
    if (!finished && !paused && !battle.over) {
      if (live) {
        if (grace > 0) grace -= dt;
        else if (!enemyBusy && !locked) { // ta đang diễn nước đi / tuyệt chiêu thì thanh của địch đứng yên
          const evs = battle.tick(dt);
          if (evs.length) enemyMoves(evs);
        }
        ePlate.setGauge(striking ? 1 : battle.gauge, battle.isFrozen('e'));
        const fz = battle.isFrozen('p');
        if (fz !== wasFrozen) {
          wasFrozen = fz;
          boardEl.classList.toggle('ice', fz);
          if (!fz) { pActor.classList.remove('frozen'); updatePanels(battle.snap()); refreshActions(); }
        }
        if (!battle.isFrozen('e') && !enemyBusy) eActor.classList.remove('frozen');
      }
      autoWait = canAct() ? autoWait + dt : 0;
      if (auto && autoWait > 0.35) { autoWait = 0; autoStep(); }
    }
    requestAnimationFrame(frame);
  }
  const canAct = () => !locked && !enemyBusy && !battle.over && battle.turn === 'p' && !(live && battle.isFrozen('p'));

  // Tự đánh: máu thấp thì uống thuốc, đủ linh khí thì dùng chiêu, còn lại đi nước tốt nhất (theo cách đặt ở bảng Tự động)
  function autoStep() {
    const d = autoDecide(battle);
    if (!d) return;
    if (d.item) onItem(d.item, true);
    else if (d.skill) onSkill(d.skill, true, true);
    else doSwap(d.move.a, d.move.b);
  }
  // mine: người chơi tự bấm thì nhớ lại (S.settings.auto): đã bật thì các trận sau tự đánh luôn, tới khi bấm tắt
  function toggleAuto(mine = false) {
    auto = !auto;
    if (mine && S.settings) S.settings.auto = auto;
    if (mine) onAuto?.(auto);
    autoBtn.classList.toggle('on', auto);
    autoBtn.setAttribute('aria-pressed', String(auto)); // đang bật thì nút sáng vàng, chữ giữ nguyên cho khỏi xuống dòng
    fastBtn.hidden = !auto;
    setSpeed(auto && S.settings?.fast2 ? 2 : 1);
    select(null);
  }
  function setSpeed(v) {
    spd = v;
    fastBtn.classList.toggle('on', v > 1);
    fastBtn.setAttribute('aria-pressed', String(v > 1));
    if (v === 1) for (const a of wrap.getAnimations({ subtree: true })) a.playbackRate = 1;
  }
  function toggleFast() {
    if (S.settings) S.settings.fast2 = spd === 1;
    setSpeed(spd === 1 ? 2 : 1);
    haptic('select');
  }

  // ---- Nút chiêu & vật phẩm: dựng một lần rồi chỉ đổi trạng thái cho mượt ----
  const classSkills = CLASSES[S.classId].skills;
  const skillBtns = classSkills.map((id, i) => {
    const sk = SKILLS[id];
    const learned = battle.p.skills.includes(id);
    const cost = h('i', { class: 'cost-tag bars', title: `${skillBars(sk)} vạch linh khí` }, ...Array.from({ length: skillBars(sk) }, () => h('b')));
    const btn = h('button', {
      class: `orb-btn e-${battle.p.element} ${learned ? '' : 'locked'}`, 'data-skill': id,
      onclick: () => onSkill(id, learned, canAct() && learned && battle.canUseSkill(id)),
    },
    h('span', { class: 'orb' }, h('span', { class: 'orb-in' }, iconImg(learned ? id : 'lock', 34)), learned ? cost : null),
    h('b', {}, learned ? sk.name : `Cấp ${SKILL_UNLOCK_LEVELS[i]}`));
    return { id, sk, learned, btn };
  });
  const itemBtns = ['thuoc', 'ruou'].map((id) => {
    const count = h('i', { class: 'cost-tag' });
    const btn = h('button', { class: 'orb-btn item', 'data-item': id, onclick: () => onItem(id, canAct() && battle.canUseItem(id)) },
      h('span', { class: 'orb' }, h('span', { class: 'orb-in' }, iconImg(id === 'thuoc' ? 'binh_thuoc' : 'jar', 34)), count),
      h('b', {}, id === 'thuoc' ? 'Thuốc' : 'Rượu'));
    return { id, btn, count };
  });
  skillsEl.append(...skillBtns.map((x) => x.btn));
  itemsEl.append(...itemBtns.map((x) => x.btn));
  function refreshActions() {
    const can = canAct();
    for (const { id, sk, learned, btn } of skillBtns) {
      btn.style.setProperty('--fill', `${learned ? clamp((battle.p.energy / sk.cost) * 100, 0, 100) : 0}%`);
      btn.classList.toggle('charged', learned && battle.p.energy >= sk.cost);
      btn.classList.toggle('ready', can && learned && battle.canUseSkill(id));
    }
    for (const { id, btn, count } of itemBtns) {
      const n = battle.items[id] || 0;
      count.textContent = `x${n}`;
      btn.classList.toggle('empty', n <= 0);
      btn.classList.toggle('ready', can && battle.canUseItem(id));
    }
  }

  async function onSkill(id, learned, usable) {
    const sk = SKILLS[id];
    if (!learned) { toast(`${sk.name}: học ở cấp ${SKILL_UNLOCK_LEVELS[classSkills.indexOf(id)]}`); return; }
    if (!usable) {
      if (!live && battle.flags.skill && battle.turn === 'p') toast('Mỗi lượt chỉ dùng 1 tuyệt chiêu');
      else toast(`${sk.name} (${skillBars(sk)} vạch linh khí): ${sk.desc}`);
      return;
    }
    locked = true;
    const r = battle.useSkill(id);
    refreshActions();
    await enqueue(r.events);
    await afterPlayerAction();
  }

  async function onItem(id, usable) {
    if (!usable) { toast(`${ITEMS[id].name}: ${ITEMS[id].desc}. Mua ở Chợ.`); return; }
    locked = true;
    const r = battle.useItem(id);
    refreshActions();
    await enqueue(r.events);
    await afterPlayerAction();
  }

  // ---- Thao tác trên bàn cờ ----
  let drag = null;
  function cellAt(e) {
    const r = boardEl.getBoundingClientRect();
    const c = Math.floor((e.clientX - r.left) / cell);
    const rr = Math.floor((e.clientY - r.top) / cell);
    if (rr < 0 || rr >= ROWS || c < 0 || c >= COLS) return null;
    return [rr, c];
  }
  function select(c) {
    if (selected) tileAt(...selected)?.classList.remove('sel');
    selected = c;
    if (c) { tileAt(...c)?.classList.add('sel'); haptic('select'); }
  }
  // ô đang kéo nhích theo ngón tay
  function nudge(dx, dy) {
    if (!drag || !drag.el) return;
    drag.el.style.translate = dx || dy ? `${dx}px ${dy}px` : '';
    drag.el.classList.toggle('lift', !!(dx || dy));
  }
  function endDrag() { nudge(0, 0); drag = null; }
  boardEl.addEventListener('pointerdown', (e) => {
    if (locked || battle.turn !== 'p' || battle.over || (live && battle.isFrozen('p'))) return;
    const c = cellAt(e);
    if (!c) return;
    drag = { c, x: e.clientX, y: e.clientY, moved: false, el: tileAt(...c) };
    boardEl.setPointerCapture?.(e.pointerId);
  });
  boardEl.addEventListener('pointermove', (e) => {
    if (!drag || drag.moved) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const horiz = Math.abs(dx) > Math.abs(dy);
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * 0.35) { nudge(horiz ? dx : 0, horiz ? 0 : dy); return; }
    nudge(0, 0);
    drag.moved = true;
    const [r, c] = drag.c;
    const t = horiz ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
    if (t[0] < 0 || t[0] >= ROWS || t[1] < 0 || t[1] >= COLS) return;
    select(null);
    doSwap(drag.c, t);
  });
  boardEl.addEventListener('pointerup', () => {
    if (drag && !drag.moved) {
      const c = drag.c;
      if (selected && isAdjacent(selected, c)) { const a = selected; select(null); doSwap(a, c); }
      else if (selected && selected[0] === c[0] && selected[1] === c[1]) select(null);
      else select(c);
    }
    endDrag();
  });
  boardEl.addEventListener('pointercancel', endDrag);

  async function doSwap(a, b) {
    if (locked || battle.turn !== 'p' || battle.over || (live && battle.isFrozen('p'))) return;
    if (enemyBusy) { pending = [a, b]; return; } // địch đang ra đòn: giữ nước đi, diễn xong thì đi luôn
    locked = true;
    const res = battle.trySwap(a, b);
    if (!res.valid) {
      await animateInvalid(a, b);
      locked = false;
      refreshActions();
      return;
    }
    refreshActions();
    await enqueue(res.events);
    await afterPlayerAction();
  }

  async function afterPlayerAction() {
    if (live) {
      locked = false;
      if (enemyBusy) return; // enemyMoves lo phần còn lại (kể cả kết thúc trận)
      if (battle.over) return finish();
      turnBanner();
      refreshActions();
      return;
    }
    if (battle.over) return finish();
    while (!battle.over && battle.turn === 'e') {
      refreshActions();
      await sleep(420);
      if (finished) return;
      const evs = battle.aiAct('e');
      if (!evs.length) break;
      await play(evs);
    }
    if (battle.over) return finish();
    locked = false;
    turnBanner();
    refreshActions();
  }

  async function finish() {
    if (finished) return;
    finished = true;
    locked = true;
    refreshActions();
    const win = battle.winner === 'p';
    await sleep(IMPACT); // chờ đòn cuối chạm người
    showBanner(win ? 'Chiến thắng!' : 'Thất bại...', win ? 'extra' : 'theirs');
    announce(win ? 'Chiến thắng!' : 'Thất bại', win ? 'win' : 'lose', 1500);
    (win ? eActor : pActor).classList.add('fall');
    (win ? eA : pA).setBase('down');
    if (win) {
      pA.setBase('cheer');
      for (let i = 0; i < 6; i++) {
        later(i * 130, () => fx.sparks(boardAt.x + Math.random() * cell * COLS, boardAt.y + Math.random() * cell * 3, pickOne(Object.values(TILE_COLOR)), 18, { speed: 300, size: 6, life: 0.9 }));
      }
    }
    haptic(win ? 'success' : 'error');
    await sleep(1250);
    onEnd(battle);
  }

  async function surrender() {
    if (finished || paused) return;
    paused = true;
    const ok = await modal({
      title: 'Rút lui?',
      body: 'Rút lui sẽ tính là thua trận, không nhận được tiền hay kinh nghiệm.',
      buttons: [{ label: 'Ở lại', value: false }, { label: 'Rút lui', value: true, kind: 'danger' }],
    });
    paused = false;
    if (!ok || finished) return;
    battle.over = true;
    battle.winner = 'e';
    battle.surrendered = true;
    finish();
  }
  setLeave?.(surrender);

  // ---- Bắt đầu ----
  updatePanels(battle.snap());
  refreshActions();
  turnBanner();
  const em = elementMult(battle.p.element, battle.e.element);
  const pct = Math.round(Math.abs(em - 1) * 100);
  if (em > 1) showBanner(`Hệ ${ELEMENTS[battle.p.element].name} khắc ${ELEMENTS[battle.e.element].name}: bạn mạnh thêm ${pct}%`, 'extra');
  else if (em < 1) showBanner(`Hệ ${ELEMENTS[battle.e.element].name} khắc ${ELEMENTS[battle.p.element].name}: bạn yếu đi ${pct}%`, 'theirs');
  if (battle.e.guardUp) later(em !== 1 ? 1500 : 0, () => showBanner('Địch có cương khí: chiêu 2 vạch phá được', 'theirs'));
  later(560, () => announce(enemy.boss ? 'Quyết chiến!' : 'Khai chiến!', enemy.boss ? 'lose' : 'extra', 1000));
  later(1300, () => say('e', enemy.boss ? SAY.boss : SAY.start, true, true));
  later(2400, () => { if (!locked && !battle.over) turnBanner(); });
  if (ctx.farm || S.settings?.auto) later(900, () => { if (!auto && !battle.over) toggleAuto(); }); // treo máy, hoặc lần trước đã bật Tự đánh: tự đánh luôn
  requestAnimationFrame(frame);

  return battle;
}
