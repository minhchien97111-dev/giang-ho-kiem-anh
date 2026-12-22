// Điểm vào: điều hướng giữa các màn hình.
import { keepRunning } from './bgclock.js'; // phải nạp đầu tiên: chạy nền khi cửa sổ bị che (treo máy, Tự đánh)
import { startPace } from './pace.js';
import { boltFrame } from './boltFrame.js';
import { markRun, clearRun, takeRun } from './resume.js';
import {
  GAME_TITLE, itemName, CLASSES, ELEMENTS, ELEMENT_RULE, SKILLS, ITEMS, TERRITORIES, TITLES, SKILL_UNLOCK_LEVELS, MAX_CONSUMABLE,
  MAX_ENERGY, skillBars, ARENA_NAMES, arenaStakes, ARENA_FOES, arenaFoe, ARENA_KINDS, elementMult, ZONES, HARD_FROM, isHard, baseZone, MA_TINH, TOP_TIER, xpToNext, makeEnemy, battleMode, titleFor,
  towerFoe, towerReward, towerLevel, isTowerLord, ladderFoe, LADDER_SIZE, LADDER_REACH, LADDER_MILESTONES, territoryRoster, ladderLevel, foePower,
  MAX_ENH, MAX_STONE, ENH_SLOTS, ENH_RATE, stoneWorth, CHARMS, MERGE_N, MERGE_RATE, glowTier, stoneGrade, mergeCoins, transferTier,
  TILES, TILE_TYPES, MAX_LEVEL, HERO_MAX_LEVEL, SLOTS, SLOT_NAMES, GEAR_LEVELS, ATTRS, POINTS_PER_LEVEL, isGear, qualityOf,
  RARITY, SETS, SET_KEYS, setLineText, gearName, lineRange, MATS, MAT_KEYS, MAT_GRADES, RECIPES, CRAFT_ODDS, SET_ODDS, dismantleGain, territoryBand, matGrade,
} from './data.js';
import {
  newGame, conqueredCount, isTerritoryUnlocked, totalStats, playerSpec, applyBattleResult, placeArenaStake,
  buyItem, sellItem, sellPrice, equipItem, unlockedSkills, mapState, isConquered,
  totalStones, mergeStones, buyCharm, bestCharm, enhanceCheck, enhance, transferCheck, transferEnh, fitPick, stonesToFull, planWorth,
  allGear, findGear, gearStats, gearLines, pointsLeft, pointsTotal, addPoints, autoPoints, resetPoints,
  setCounts, setBonus, craftCheck, craft, dismantle, totalMats, powerOf as heroPower, ladderTargets,
  xpProgress, foeTier, removeGear, undoRemove, buyBack, toggleLock, junkGear, powerIfEquipped, setLossIfEquipped,
  stonePlan, usableCharms, charmOf, BEAST_MILESTONES, SOLD_KEEP, rerollCheck, reroll, rerollTake, powerWithLines,
  matsUpTo, matsWorth, oldMatGrade, removeMats, undoMats,
} from './state.js';
import { TALENTS, TALENT_LEVELS, talentAt, talentsOpen, talentCost, pickTalent, skillTable, talentsOf } from './talents.js';
import { PETS, PET_IDS, EGGS, EGG_KEYS, petUnlocked, setPet, canHatch, eggCount } from './pets.js';
import { petPanel } from './petView.js';
import { moveOf } from './moves.js';
import { quickLeft, canQuick, quickFight, idleReward, claimIdle, IDLE_MIN } from './idle.js';
import { farmCfg, saveFarmCfg, setWake, onWakeFail, autoPotion, FARM_LOSS_STOP, BUY_KEEP } from './farm.js';
import {
  ACHIEVEMENTS, ACH_GROUPS, achProgress, checkAchievements, achClaimable, claimAchievement,
  bestiaryCatalog, beastProgress, beastPending, claimBeast, bestiaryClaimable, claimAll,
} from './achieve.js';
import { loadGame, saveGame, deleteSave, exportCode, importCode, watchSave, claimSave } from './save.js';
import { haptic, setHaptics, onViewChange } from './device.js';
import { h, modal, toast, fmt, fmtShort, floatUp } from './ui.js';
import { iconImg, installOrnaments, preloadTiles } from './art/icons.js';
import { createActor, createPetActor, portrait } from './art/actor.js';
import { loadSprites, hasSprite, loadLook } from './art/chars.js';
import { heroLook as wornLook } from './wear.js';
import { startBattle } from './battleView.js';
import { BUILD } from './version.js';
import { startUpdateCheck } from './update.js';
import { redeemCode } from './giftcode.js';
import { newSession, startExplore, tallyFarm, farmLoot } from './explore.js';
import { THEMES, LEVEL_W } from './level.js';
import { preloadTheme } from './art/backdrops.js';
import { paintTitle } from './art/scenery.js';
import { paintTitleArt, preloadTitleArt, titleArtReady } from './art/screens.js';
import { preloadFx } from './art/fxkit.js';
import { MAP_IMG, WORLD_NODES } from './art/worldmap.js';
import { makeCanvas } from './art/draw.js';
import { makeRng, pick } from './rng.js';

installOrnaments();
preloadTiles();
setTimeout(() => S && preloadFx(S.classId), 2500); // hình tuyệt chiêu của hệ đang chơi: nạp sau khi màn chào đã hiện (hệ của địch nạp lúc vào trận)

const app = document.getElementById('app');
const rng = makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
let S = null;
const ELEM_ICON = { hoa: 'fire', thuy: 'water', loi: 'bolt' };
// Hình đồ: vũ khí theo hệ (Hỏa đao, Lôi kiếm, Thủy trượng), 5 bậc theo thứ tự trong ITEMS
const ITEM_ICON = { thuoc: 'binh_thuoc', ruou: 'jar', tay_tuy: 'linh_dan' };
// Hình trang bị (vẽ bằng Flow): mỗi bậc một dòng đồ có màu, hoạ tiết riêng (GEAR_SERIES: Sơ Nhập .. Càn Khôn),
// đủ 8 loại (vũ khí theo hệ: đao, kiếm, trượng). Đồ bộ có hình riêng theo bộ (bo_<bộ>_<loại>).
const WEAPON_ART = { hoa: 'dao', loi: 'kiem', thuy: 'truong' };
const SLOT_ART = { armor: 'giap', hat: 'non', shoes: 'giay', ring: 'nhan', necklace: 'day' };
const LOW_ART = { // ba bậc đầu dùng lại hình cũ; từ bậc 3 là tb_<loại>_<bậc>
  dao: ['dao1', 'dao3', 'dao2'], kiem: ['kiem1', 'tb_kiem_1', 'kiem2'], truong: ['truong1', 'tb_truong_1', 'truong3'],
  giap: ['giap1', 'tb_giap_1', 'giap3'], non: ['non1', 'non3', 'non4'], giay: ['giay1', 'tb_giay_1', 'giay4'],
  nhan: ['tb_nhan_0', 'tb_nhan_1', 'tb_nhan_2'], day: ['tb_day_0', 'tb_day_1', 'tb_day_2'],
};
function itemIcon(id, set = null) {
  const it = ITEMS[id];
  if (it && isGear(id)) {
    const kind = it.slot === 'weapon' ? WEAPON_ART[S?.classId] || 'dao' : SLOT_ART[it.slot];
    if (set && SETS[set]) return `bo_${set}_${kind}`;
    return it.t < 3 ? LOW_ART[kind][it.t] : `tb_${kind}_${it.t}`;
  }
  return ITEM_ICON[id] || 'star';
}
const iname = (id) => itemName(id, S?.classId);

// Chiều cao màn hình
function syncViewport() {
  document.documentElement.style.setProperty('--vh', `${window.innerHeight}px`);
}
onViewChange(syncViewport);
syncViewport();

// ---------- Khung màn hình ----------
function walletEl() {
  return h('div', { class: 'wallet' }, iconImg('coin', 16), fmtShort(S.coins), iconImg('da1', 16), fmtShort(totalStones(S)));
}
// Đang xem đúng màn này: vẽ lại sau một lần bấm chứ không phải mở màn mới
const onScreen = (title) => app.querySelector('.screen > .topbar h1')?.textContent === title;
// Các dải trượt ngang: vẽ lại thì giữ nguyên chỗ đang trượt; ô đang chọn mà khuất thì đưa vào giữa
const SLIDERS = '.enh-strip, .cp-list, .st-list, .beast-zones';
const placeNow = () => ({ y: window.scrollY, old: [...app.querySelectorAll(SLIDERS)].map((el) => ({ c: el.className, x: el.scrollLeft })) });
let place = null; // ghi sẵn trước khi các ô cũ được nhấc sang bản vẽ mới (pickStrip dùng lại ô), vì nhấc ra rồi thì đo không còn đúng
function keepSliders(old) {
  app.querySelectorAll(SLIDERS).forEach((el, i) => {
    if (old[i]?.c === el.className) el.scrollLeft = old[i].x;
    const on = el.querySelector(':scope > .on');
    if (!on) return;
    const a = el.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    // vừa mở màn: phải thấy trọn ô; đang bấm dở: còn thấy một phần thì để yên, khuất hẳn mới kéo vào
    const cut = old[i]?.c === el.className ? Math.min(b.width, 24) : b.width;
    if (b.right < a.left + cut || b.left > a.right - cut) el.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
  });
}
function screen(title, back, ...content) {
  dropUndo(title);
  // vẽ lại cùng một màn thì đứng yên chỗ đang cuộn, nút không chạy khỏi ngón tay
  const { y, old } = onScreen(title) ? place || placeNow() : { y: 0, old: [] };
  place = null;
  const top = h('div', { class: 'topbar' },
    back ? h('button', { class: 'btn tiny ghost back', onclick: back }, '‹ Về') : h('span', { class: 'back-space' }),
    h('h1', {}, title),
    S ? walletEl() : h('span'));
  app.classList.toggle('wide', title === 'Nhân vật'); // khung rộng (màn ngang) phải có trước khi đo, không thì thẻ bị cao thừa
  app.replaceChildren(h('div', { class: 'screen' }, top, h('div', { class: 'screen-body' }, ...content)));
  keepSliders(old);
  stayAt(y);
}
// Cuộn về đúng chỗ y. Nội dung mới ngắn hơn (lọc túi đồ còn vài món) thì chừa trống bên dưới, để trang không bị kéo lên
function stayAt(y) {
  const el = app.firstElementChild;
  el.style.minHeight = '';
  const lack = y ? y + window.innerHeight - document.documentElement.scrollHeight : 0;
  if (lack > 0) el.style.minHeight = `${Math.ceil(el.offsetHeight + lack)}px`;
  window.scrollTo(0, y);
}
// Thanh nút ghim ở đáy màn: bấm bao nhiêu lần nút vẫn nằm một chỗ, chữ phía trên dài ngắn thế nào cũng không đẩy nút đi
const actBar = (cls, ...kids) => h('div', { class: `act-bar ${cls}` }, h('div', { class: 'ab-in' }, ...kids));
// Vừa đổi việc của nút ghim (hoặc vừa ra dòng tốt hơn) thì bỏ qua cú chạm liền sau, khỏi bấm lỡ tay
let barHold = 0;
const holdBar = () => { barHold = performance.now() + 500; };
const barHeld = () => performance.now() < barHold;

// Dải báo máy không lưu được tiến trình (đầy bộ nhớ, trình duyệt chặn): hiện tới khi lưu lại được, kèm nút chép mã sao lưu
function saveBar(ok) {
  document.getElementById('save-bar')?.remove();
  if (ok) return toast('Đã lưu lại được tiến trình');
  document.body.append(h('div', { id: 'save-bar', role: 'alert' },
    h('span', {}, h('b', {}, 'Chưa lưu được tiến trình. '), 'Bộ nhớ trình duyệt đầy hoặc bị chặn. Đừng đóng game trước khi chép mã sao lưu.'),
    h('button', { class: 'btn tiny primary', onclick: async () => {
      const code = exportCode(S);
      try { await navigator.clipboard.writeText(code); toast('Đã chép mã sao lưu'); } catch {
        const box = h('textarea', { class: 'input code', rows: 5, readonly: true }, code);
        modal({ title: 'Mã sao lưu', body: h('div', {}, h('p', {}, 'Chọn hết rồi chép mã này, cất vào ghi chú.'), box), buttons: [{ label: 'Đóng', value: null }] });
        box.select();
      }
    } }, 'Chép mã')));
}
// Game vừa được mở ở cửa sổ khác: cửa sổ này thôi lưu, che lại để không đánh uổng công
function lostTab() {
  if (session && session.farm) session.farm.on = false;
  if (climb) climb.on = false;
  setWake(false);
  modal({
    title: 'Game đang mở ở cửa sổ khác',
    body: h('p', {}, 'Tiến trình chỉ lưu từ một cửa sổ để không ghi đè lên nhau. Cửa sổ này đã dừng.'),
    buttons: [{ label: 'Chơi ở đây', kind: 'primary', value: true }],
  }).then(() => location.reload());
}

// Hỏi lại trước việc làm mất nhân vật (chỉ dùng cho xóa nhân vật, nạp mã sao lưu), bằng hộp thoại của game
const askSure = (title, text, yes) => modal({ title, body: h('p', {}, text), buttons: [{ label: 'Thôi', value: false }, { label: yes, kind: 'danger', value: true }] });

// Lưu game; tiện thể ghi nhận thành tựu vừa đạt và báo một dòng
function persist() {
  const fresh = S ? checkAchievements(S) : [];
  saveGame(S);
  if (fresh.length) setTimeout(() => toast(fresh.length > 1 ? `Đạt ${fresh.length} thành tựu mới! Vào Thành tựu nhận thưởng` : `Đạt thành tựu "${fresh[0].name}"! Vào Thành tựu nhận thưởng`), 350);
}

// Dải báo có nút "Hoàn tác" (thay cho hộp hỏi lại khi bán, phân rã, dọn túi): hiện khoảng 8 giây.
// undo: hàm làm lại như cũ, trả về { ok, reason }; after: vẽ lại màn hình sau khi hoàn tác.
let undoTimer = null;
// Thanh Hoàn tác chỉ sống trên màn đã tạo ra nó: sang màn khác thì bỏ
function dropUndo(title = null) {
  const bar = document.getElementById('undo-bar');
  if (bar && bar.dataset.at !== title) { clearTimeout(undoTimer); bar.remove(); }
}
function undoToast(msg, undo, after, ms = 8000) {
  document.getElementById('undo-bar')?.remove();
  clearTimeout(undoTimer);
  const close = () => { clearTimeout(undoTimer); bar.classList.remove('show'); setTimeout(() => bar.remove(), 250); };
  const bar = h('div', { id: 'undo-bar', role: 'status', 'data-at': document.querySelector('#app .topbar h1')?.textContent || '' },
    h('span', {}, msg),
    h('button', { class: 'btn tiny', onclick: () => {
      close();
      const r = undo();
      if (!r.ok) return toast(r.reason);
      persist(); haptic('success'); toast('Đã hoàn tác');
      if (after) after();
    } }, 'Hoàn tác'));
  document.body.append(bar);
  requestAnimationFrame(() => bar.classList.add('show'));
  undoTimer = setTimeout(close, ms);
}

// ---------- Lực chiến ----------
// Ghi thẳng Lực chiến của ta và của đối thủ (foePower trong data.js, cùng một thang): ngang nhau thì thắng khoảng một nửa.
// Số của ta xanh khi bằng hoặc hơn đối thủ, vàng khi kém dưới 15%, đỏ khi kém hơn nữa.
const powerCls = (p, foe) => (p >= foe ? 'ok' : p >= foe * 0.85 ? 'warn' : 'danger');
function powerLine(foe, who = 'Đối thủ') {
  const p = heroPower(S);
  return h('div', { class: `power-line ${powerCls(p, foe)}` },
    iconImg('luc_chien', 16), h('span', {}, 'Bạn '), h('b', {}, fmt(p)),
    h('span', { class: 'pl-vs' }, ` · ${who} `), h('b', { class: 'foe' }, fmt(foe)));
}
const powerHTML = (foe, who = 'Đối thủ') => {
  const p = heroPower(S);
  return `<p class="power-line ${powerCls(p, foe)}">Lực chiến: bạn <b>${fmt(p)}</b> · ${who} <b class="foe">${fmt(foe)}</b></p>`;
};

// Chiêu riêng của chủ tướng: tên, tác dụng, cách đối phó
function moveNote(enemy) {
  const m = moveOf(enemy);
  return m ? h('div', { class: 'move-note' }, iconImg('chieu_boss', 28), h('div', {}, h('b', {}, m.name), h('small', {}, `${m.desc}.`), h('small', { class: 'tip' }, m.tip))) : null;
}

const STAT_NAMES = { ...ATTRS, atk: 'Tấn Công', def: 'P.Thủ', acc: 'Chính Xác', eva: 'Né Tránh', hp: 'Sinh Lực', crit: 'Chí Mạng' };
const STAT_ORDER = ['atk', 'def', 'hp', 'cl', 'nl', 'tp', 'tl', 'crit'];
const pct = (v) => `${+(v * 100).toFixed(1)}%`;
const statVal = (k, v) => (k === 'crit' ? pct(v) : fmt(v));
function statsText(st) {
  return STAT_ORDER.filter((k) => st[k]).map((k) => `${STAT_NAMES[k]} +${statVal(k, st[k])}`).join(' · ');
}

function elemTag(el) {
  return h('span', { class: `elem-tag e-${el}` }, iconImg(ELEM_ICON[el], 13), ELEMENTS[el].name);
}
// Nền ô: trang bị theo phẩm (r0 trắng, r1 xanh, r2 tím, r3 đỏ); vật phẩm khác theo màu riêng
const icoClass = (id, q) => (isGear(id) ? `item-ico r${q || 0}` : `item-ico q${qualityOf(id)}`);
// Ô vật phẩm có viền sét theo cấp cường hoá
const itemIco = (id, plus = 0, size = 44, q = 0, set = null) => {
  const g = glowTier(plus);
  return h('div', { class: `${icoClass(id, q)} glow${g}` }, iconImg(itemIcon(id, set), size), g ? boltFrame(g) : null);
};
const gIco = (g, size = 44) => itemIco(g.id, g.plus, size, g.q, g.set);
const gname = (g) => gearName(g, S.classId);
const gstats = (g, plus = g.plus) => gearStats(g, S.classId, plus);
const lineName = (raw) => STAT_NAMES[raw === 'main' ? CLASSES[S.classId].main : raw];
const rangeText = (k, lo, hi) => (lo === hi ? statVal(k, lo) : `${statVal(k, lo)}–${statVal(k, hi)}`);
// Khoảng dòng chính của một món theo từng phẩm, tô màu phẩm (chợ, lò rèn)
function rangeLine(id, onlyQ = null) {
  const k = ITEMS[id].main;
  const qs = onlyQ === null ? RARITY.map((_, q) => q) : [onlyQ];
  const parts = [];
  qs.forEach((q, i) => { const [lo, hi] = lineRange(id, k, q); if (i) parts.push(' · '); parts.push(h('span', { class: `qn r${q}` }, rangeText(k, lo, hi))); });
  const extra = ITEMS[id].lines - 1;
  return h('small', { class: 'muted range-line' }, `${lineName(k)} `, ...parts, extra ? ` + ${extra} dòng ngẫu nhiên` : '');
}
// Từng dòng chỉ số của một món: dòng chính tô vàng, dòng thuộc tính không hợp hệ thì mờ
function gearLineRows(g, plus = g.plus) {
  const per = CLASSES[S.classId].per;
  return h('div', { class: 'gl-lines' }, gearLines(g, S.classId, plus).map((l) => {
    const dead = l.key in ATTRS && !per[l.key];
    const note = plus && l.v !== l.base ? `gốc ${statVal(l.key, l.base)} · ${rangeText(l.key, l.lo, l.hi)}` : rangeText(l.key, l.lo, l.hi);
    return h('div', { class: `${l.main ? 'main' : ''} ${dead ? 'dead' : ''}` },
      h('span', {}, STAT_NAMES[l.key], l.main ? h('i', {}, 'chính') : null),
      h('b', {}, `+${statVal(l.key, l.v)}`),
      h('small', {}, dead ? 'không hợp hệ' : `(${note})`));
  }));
}
const rarityTag = (q) => h('span', { class: `rtag r${q || 0}` }, RARITY[q || 0].name);
const matName = (k, grade) => `${MATS[k]} cấp ${grade}`;
const matIco = (k, size = 34) => h('div', { class: 'item-ico mat' }, iconImg(`mat_${k}`, size));
// Nhãn +n tô màu theo cấp
const plusTag = (plus) => (plus ? h('span', { class: `plus g${glowTier(plus)}` }, `+${plus}`) : null);
const heroLook = () => wornLook(S); // kèm đồ đang mặc
const weaponPlus = () => S.equip.weapon?.plus || 0;
// Hình nhân vật trong bảng: vẽ to để thấy rõ đồ đang mặc, chân đứng giữa khung; phần khung thừa hai bên tràn ra ngoài
function heroDoll(element) {
  const a = createActor(heroLook(), element, { unit: 2.05, state: 'idle', enh: weaponPlus(), aura: armorGlow(), cls: 'actor-cv doll' });
  a.el.style.left = `calc(50% - ${Math.round(a.originX)}px)`;
  a.el.style.bottom = `${Math.round(12 - (parseFloat(a.el.style.height) - a.originY))}px`;
  return a.el;
}
// Đội mũ thì che mất tóc: nút ẩn, hiện mũ trên hình (chỉ số của mũ vẫn tính như thường)
const hatButton = () => (S.equip.hat ? h('button', {
  class: 'hat-btn', 'aria-pressed': String(!!S.settings.hideHat),
  onclick: () => { S.settings.hideHat = !S.settings.hideHat; haptic('select'); persist(); character(true); },
}, S.settings.hideHat ? 'Hiện mũ' : 'Ẩn mũ') : null);
// linh thú đang mang, đứng (bay) cạnh hình nhân vật; không mang con nào thì null
const petBeside = (size, cheer = false) => (S.pet.on && petUnlocked(S, S.pet.on) ? createPetActor(S.pet.on, { size, cheer, cls: 'pet-side' }).el : null);
const armorGlow = () => glowTier(S.equip.armor?.plus || 0); // người sáng toàn thân theo cấp cường hoá áo

// Canvas vẽ theo kích thước thật trên màn hình. back: vẽ một lần; front: vẽ mỗi khung hình (nếu có)
function liveCanvas(cls, back, front, fps = 30) {
  const c = h('canvas', { class: cls });
  requestAnimationFrame(() => {
    const r = c.getBoundingClientRect();
    const w = Math.max(50, r.width);
    const hh = Math.max(50, r.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr);
    c.height = Math.round(hh * dpr);
    const g = c.getContext('2d');
    const base = makeCanvas(c.width, c.height);
    const bg = base.getContext('2d');
    bg.scale(dpr, dpr);
    back(bg, w, hh);
    g.drawImage(base, 0, 0);
    if (!front) { base.width = 0; return; }
    let lastT = 0;
    const loop = (now) => {
      if (!c.isConnected) { c.width = base.width = 0; return; } // rời màn: trả bộ nhớ ngay
      if (now - lastT >= 1000 / fps - 2) {
        lastT = now;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(base, 0, 0);
        g.scale(dpr, dpr);
        front(g, w, hh, now / 1000);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  return c;
}
// Cảnh vẽ tay (ảnh Flow): ảnh đã nạp thì vẽ ngay; chưa thì chờ tối đa 1,5 giây, quá thì dùng cảnh vẽ bằng code
function artCanvas(cls, ready, preload, art, code) {
  const make = (useArt) => liveCanvas(cls, (g, w, hh) => (useArt ? art(g, w, hh, 0, 'back') : code(g, w, hh, 0, 'back')),
    (g, w, hh, t) => (useArt ? art(g, w, hh, t, 'front') : code(g, w, hh, t, 'front')));
  if (ready()) return make(true);
  const ph = h('canvas', { class: cls });
  Promise.race([preload(), new Promise((r) => setTimeout(r, 1500))]).then(() => { if (ph.isConnected) ph.replaceWith(make(ready())); });
  return ph;
}

// ---------- Màn hình chào ----------
function home() {
  playing = false;
  clearRun();
  const canvas = h('canvas', { class: 'title-canvas' });
  const wrap = h('div', { class: 'title-screen' },
    canvas,
    h('div', { class: 'title-ui' },
      h('div', { class: 'logo-wrap' },
        h('div', { class: 'logo-sub' }, 'Ma giáo trỗi dậy · Giang hồ dậy sóng'),
        h('h1', { class: 'logo' }, 'Giang Hồ', h('br'), 'Kiếm Ảnh', h('span', { class: 'logo-face', 'aria-hidden': 'true' }, 'Giang Hồ', h('br'), 'Kiếm Ảnh')),
        h('p', { class: 'tagline' }, 'Xếp hình nhập vai · Hành hiệp giang hồ')),
      h('div', { class: 'title-buttons' },
        S ? h('button', { class: 'btn primary big', onclick: hub }, `Chơi tiếp · ${S.name} (cấp ${S.level})`) : null,
        h('button', { class: `btn ${S ? '' : 'primary'} big`, onclick: startNew }, S ? 'Chơi lại từ đầu' : 'Bắt đầu'),
        h('p', { class: 'fineprint' }, 'Chơi offline một mình. Tiến trình được lưu trên máy.'))));
  app.replaceChildren(wrap);
  const land = () => window.innerWidth > window.innerHeight;
  const btnTop = () => { const b = document.querySelector('.title-screen button'); return b ? b.getBoundingClientRect().top : null; };
  canvas.replaceWith(artCanvas('title-canvas', () => titleArtReady(land()), () => preloadTitleArt(land()),
    (g, w, hh, t, part) => paintTitleArt(g, w, hh, t, part, part === 'back' ? btnTop() : null), paintTitle));
}

async function startNew() {
  if (S) {
    const ok = await askSure('Xóa nhân vật?', 'Xóa nhân vật hiện tại và chơi lại từ đầu? Mất hết cấp, đồ, tiền.', 'Xóa');
    if (!ok) return;
    deleteSave();
    S = null;
  }
  create();
}

// ---------- Tạo nhân vật ----------
function create() {
  let classId = 'hoa';
  let look = 0;
  const nameInput = h('input', { class: 'input', maxlength: 16, placeholder: 'Tên nhân vật' });
  const preview = h('div', { class: 'create-preview' });
  const classBox = h('div', { class: 'class-cards' });
  const lookBox = h('div', { class: 'looks' });
  const lookLabel = h('label', { class: 'label' }, 'Diện mạo');
  const order = ['hoa', 'loi', 'thuy'];
  // Nhân vật xem trước: đứng thở, thỉnh thoảng múa vũ khí
  function stageActor(lk, el) {
    const a = createActor(lk, el, { size: 208, facing: 1 });
    const demo = () => {
      if (!a.el.isConnected) return;
      a.play('attack', 700).then(() => setTimeout(demo, 2600));
    };
    setTimeout(demo, 500);
    return a.el;
  }
  function draw() {
    const c = CLASSES[classId];
    preview.replaceChildren(
      h('div', { class: `create-stage e-${c.element}` }, stageActor({ kind: `hero_${classId}`, look }, c.element)),
      h('div', { class: 'create-info' },
        h('b', {}, c.name), elemTag(c.element),
        h('p', {}, c.desc),
        h('div', { class: 'mini-stats' },
          h('span', {}, iconImg('heart', 14), c.base.hp), h('span', {}, iconImg('dao', 14), c.base.atk), h('span', {}, iconImg('shield', 14), c.base.def))));
    // nhân vật vẽ bằng ảnh chỉ có một diện mạo
    const fixed = hasSprite({ kind: `hero_${classId}` }, c.element);
    lookBox.hidden = lookLabel.hidden = fixed;
    classBox.replaceChildren(...order.map((id) => [id, CLASSES[id]]).map(([id, cl]) => h('button', {
      class: `class-card e-${cl.element} ${id === classId ? 'on' : ''}`,
      onclick: () => { classId = id; haptic('select'); draw(); },
    }, iconImg(ELEM_ICON[cl.element], 28), h('b', {}, cl.name.split(' ').slice(1).join(' ')), h('small', {}, `Hệ ${ELEMENTS[cl.element].name}`))));
    if (!fixed) lookBox.replaceChildren(...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const img = portrait({ kind: `hero_${classId}`, look: i }, CLASSES[classId].element, 40, { crop: 'head' });
      return h('button', { class: `look ${i === look ? 'on' : ''}`, onclick: () => { look = i; haptic('select'); draw(); } }, img);
    }));
  }
  draw();
  screen('Tạo nhân vật', home,
    preview,
    h('label', { class: 'label' }, 'Chọn hệ'),
    classBox,
    h('p', { class: 'muted small' }, ELEMENT_RULE),
    lookLabel, lookBox,
    h('label', { class: 'label' }, 'Tên'), nameInput,
    h('button', {
      class: 'btn primary big',
      onclick: async () => {
        const name = nameInput.value.trim() || 'Tráng sĩ';
        S = newGame(name, classId, look);
        persist();
        await modal({
          title: 'Thiên Ma tái xuất',
          body: '<p class="story">Hai mươi năm trước, Thiên Ma giáo bị các đại môn phái liên thủ đánh lui về đỉnh Tuyết Sơn. Nay giáo chủ mới đã luyện thành ma công, thu nạp sơn tặc, tà phái khắp nơi. Giang hồ chia thành mười hai vùng hỗn loạn.</p><p class="story">Ở Thanh Khê Thôn, ngôi làng nhỏ ven suối, có một thiếu niên vừa học xong những đường võ đầu tiên.</p><p>Người đó là bạn. Hãy hành tẩu giang hồ, qua từng vùng đất, hạ bọn tà đồ, phá cổng sơn trại và lên tới Thiên Ma Điện đánh bại giáo chủ.</p>',
          buttons: [{ label: 'Lên đường', kind: 'primary', value: true }],
        });
        hub();
      },
    }, 'Bắt đầu hành trình'));
}

// ---------- Màn chính ----------
function nextTarget() {
  for (let i = 0; i < ZONES.length; i++) if (!isConquered(S, i)) return isTerritoryUnlocked(S, i) ? i : null;
  return null;
}
// Màn chính là màn đi đường ở vùng nhân vật đang đứng (người mới bắt đầu ở làng tân thủ Thanh Khê Thôn).
// Mọi nút "Về" của các màn khác đều quay lại đây.
function currentMap() {
  const i = S.at | 0;
  return i >= 0 && i < ZONES.length && isTerritoryUnlocked(S, i) ? i : 0;
}
function hub() {
  dropUndo(); // ra bản đồ thì thôi hoàn tác của màn trước
  goExplore(currentMap());
}

// ---------- Bản đồ chinh phạt ----------
function worldMap(selected = null) {
  if (selected == null) selected = nextTarget() ?? 0;
  // Dẹp xong Thiên Ma Điện thì có thêm tấm bản đồ Ác mộng: cũng 12 vùng đó, số hiệu cộng thêm HARD_FROM
  const hard = isHard(selected);
  const from = hard ? HARD_FROM : 0;
  const zones = ZONES.slice(from, from + HARD_FROM);
  const modeTabs = isTerritoryUnlocked(S, HARD_FROM) ? h('div', { class: 'tabs world-tabs' },
    [[false, 'Giang hồ', 'flag'], [true, 'Ác mộng', 'ma_mon']].map(([v, label, ico]) => h('button', {
      class: `tab ${v === hard ? 'on' : ''}`,
      onclick: () => { if (v === hard) return; haptic('select'); const t = nextTarget(); worldMap(v ? (t != null && isHard(t) ? t : HARD_FROM) : 0); },
    }, iconImg(ico, 18), ` ${label}`))) : null;
  const mapBox = h('div', { class: `world ${hard ? 'hard' : ''}` });
  mapBox.append(h('img', { class: 'world-canvas', src: MAP_IMG, alt: '', draggable: 'false' }));
  const pos = (p) => ({ left: `${p.x * 100}%`, top: `${p.y * 100}%` });
  // Đường hành quân đã đi qua
  const svgNS = 'http://www.w3.org/2000/svg';
  const route = document.createElementNS(svgNS, 'svg');
  route.setAttribute('viewBox', '0 0 100 100');
  route.setAttribute('preserveAspectRatio', 'none');
  route.classList.add('route');
  let prev = null;
  zones.forEach((tt, k) => {
    const i = from + k;
    if (!isTerritoryUnlocked(S, i)) return;
    const n = WORLD_NODES[k];
    if (!prev) { prev = n; return; }
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', prev.x * 100); line.setAttribute('y1', prev.y * 100); line.setAttribute('x2', n.x * 100); line.setAttribute('y2', n.y * 100);
    line.setAttribute('class', isConquered(S, i) ? 'done' : 'next');
    route.append(line);
    prev = n;
  });
  mapBox.append(route);
  const card = h('div', { class: 'world-card' });
  const nodes = zones.map((tt, k) => {
    const i = from + k;
    const conq = isConquered(S, i);
    const open = isTerritoryUnlocked(S, i);
    const el = h('button', {
      class: `node ${conq ? 'conq' : open ? 'open' : 'locked'} ${i === selected ? 'sel' : ''}`,
      style: pos(WORLD_NODES[k]),
      onclick: () => { haptic('select'); select(i); },
    }, iconImg(conq ? 'flag' : open ? 'swords' : 'lock', 20), h('span', { class: 'node-label' }, TERRITORIES[k].place));
    mapBox.append(el);
    return el;
  });
  // Dải cấp của vùng, cấp nguyên liệu và đá rơi; tô đỏ khi người chơi còn thấp hơn quân yếu nhất
  function bandLine(i) {
    const [lo, hi] = territoryBand(i);
    const g1 = matGrade(lo);
    const g2 = matGrade(hi + 1);
    return h('div', { class: 'wc-band' },
      h('span', { class: S.level < lo ? 'danger' : S.level < hi + 1 ? 'warn' : 'ok' }, `Quân cấp ${lo}–${hi} · Chủ tướng cấp ${hi + 1}`),
      h('small', { class: 'muted' }, `Rơi nguyên liệu cấp ${g1 === g2 ? g1 : `${g1}–${g2}`}, đá ${stoneGrade(i)}${hard ? `, ${MA_TINH}` : ''}`));
  }
  function select(i) {
    selected = i;
    nodes.forEach((n, k) => n.classList.toggle('sel', from + k === i));
    const tt = ZONES[i];
    const conq = isConquered(S, i);
    const open = isTerritoryUnlocked(S, i);
    const ms = S.maps[tt.id];
    const boss = open ? territoryRoster(i).boss : null;
    const status = conq ? 'Đã dẹp yên' : ms?.gate ? 'Đã phá cổng trại' : open ? 'Chưa giao chiến' : 'Chưa tới được';
    card.replaceChildren(
      h('div', { class: 'wc-head' },
        h('div', {}, h('b', {}, `${i - from + 1}. ${tt.place}`), h('small', {}, `${tt.lord} · ${tt.title}`)),
        elemTag(tt.element)),
      h('div', { class: 'wc-status' }, h('span', { class: conq ? 'gold' : '' }, status), ms ? h('span', { class: 'muted' }, ` · Rương ${ms.chests.length}/3`) : null),
      bandLine(i),
      open ? powerLine(foePower(boss), 'Chủ tướng') : null,
      open ? moveNote(boss) : null,
      open
        ? h('button', { class: 'btn primary big', onclick: () => goExplore(i, true) }, conq ? 'Vào luyện công' : 'Lên đường')
        : h('p', { class: 'muted small' }, `Hãy dẹp yên ${ZONES[i - 1].place} trước.`));
  }
  select(selected);
  screen(hard ? 'Ác mộng' : 'Giang hồ', hub, modeTabs, mapBox, card);
}

// ---------- Hành quân ----------
let session = null;
// Dấu "đang chơi": trang bị tải lại giữa chừng thì boot() đưa thẳng về đúng chỗ (resume.js)
let playing = false;
let climb = null; // phiên tự leo tháp: { on, from: tầng cao nhất lúc bắt đầu, wins, losses, lossRow, xp, coins, đồ nhặt được }
let noTouch = false; // vừa tự vào lại để treo máy tiếp, chưa có cú chạm nào (iPhone chỉ cho giữ màn hình sáng sau một cú chạm)
function markPlaying() {
  if (!playing || !S || !session) return;
  const { hero, farm, tIndex } = session;
  markRun({ z: tIndex, x: hero.x, y: hero.y, f: hero.facing, farm: farm && farm.on ? farm : null, climb: climb && climb.on ? climb : null });
}
// Đang tự chạy: treo máy trên bản đồ hoặc tự leo tháp
const autoOn = () => !!((session && session.farm && session.farm.on) || (climb && climb.on));
startPace({ eco: () => !!(S && S.settings.eco), auto: autoOn });
setInterval(() => { if (document.visibilityState !== 'hidden' || autoOn()) markPlaying(); }, 3000);
document.addEventListener('visibilitychange', markPlaying);
function resume(run) {
  const i = currentMap();
  session = newSession(S, i);
  if (run.z === i && run.x != null && run.y != null) {
    session.hero = { x: Math.max(session.level.entranceX, Math.min(LEVEL_W - 60, run.x)), y: run.y, facing: run.f };
    for (const m of session.monsters) if (Math.abs(m.x - session.hero.x) < 200) m.stun = 3500; // vừa vào lại: quân ở gần đứng yên một lúc
    if (run.farm) {
      session.farm = run.farm;
      noTouch = true;
      document.addEventListener('pointerdown', () => { noTouch = false; }, { once: true, capture: true });
    }
  }
  if (run.climb) {
    climb = run.climb;
    noTouch = true;
    document.addEventListener('pointerdown', () => { noTouch = false; }, { once: true, capture: true });
    setWake(farmCfg(S).wake);
    playing = true;
    return climbNext(2500);
  }
  goExplore(i);
}
// Tờ hình cần có sẵn khi vào vùng i: nhân vật chính và quân trong vùng
const zoneLooks = (i) => {
  const r = territoryRoster(i);
  return [[heroLook(), S.classId], ...[...r.normals, r.elite, r.boss].map((e) => [e.look, e.element])];
};
// Đang treo máy thì cửa sổ bị che, thu nhỏ vẫn chạy tiếp (bgclock.js)
keepRunning(autoOn);
function goExplore(i, fresh = false) {
  if (fresh || !session || session.tIndex !== i) {
    if (session && session.farm && session.farm.on) setWake(false); // đổi vùng là thôi treo máy
    session = newSession(S, i);
  }
  if (S.at !== i) { S.at = i; persist(); } // vào lại game thì ở đúng vùng này
  playing = true;
  markPlaying();
  for (const [l, el] of zoneLooks(i)) loadLook(l, el);
  const gift = takeIdle(); // vừa mở lại game: nhận thưởng luyện công lúc tắt
  const c = CLASSES[S.classId];
  const openWorld = () => worldMap(isConquered(S, i) ? null : i);
  startExplore(app, {
    S, session, persist,
    onEncounter: (m) => fightMonster(m),
    face: portrait(heroLook(), c.element, 52, { crop: 'face' }),
    onMe: () => character(),
    onWorld: openWorld,
    onFarm: () => farmScreen(i),
    menu: [
      { label: 'Nhân vật', icon: 'bag', tint: '#2a7ad8', badge: pointsLeft(S) > 0 || talentsOpen(S) > 0 || (canHatch(S) && eggCount(S) > 0), go: () => character() },
      { label: 'Lò rèn', icon: 'anvil', tint: '#d87a1e', go: () => enhanceScreen() },
      { label: 'Chợ', icon: 'coin', tint: '#1f9a6a', go: () => shop() },
      { label: 'Lôi đài', icon: 'loi_dai', tint: '#8a4ae0', go: () => arena() },
      { label: 'Tháp', icon: 'thap', tint: '#c0503a', go: () => towerScreen() },
      { label: 'Thành tựu', icon: 'huy_vang', tint: '#c88a12', badge: achClaimable(S) + bestiaryClaimable(S) > 0, go: () => achScreen() },
      { label: 'Cài đặt', icon: 'banh_rang', tint: '#6a6ea8', go: () => settings() },
    ],
    // Lực chiến của ta và của đối thủ khi gặp quân địch trên bản đồ; chủ tướng thì thêm chiêu riêng
    powerNote: (m) => powerHTML(foePower(m.enemy)) + (moveNote(m.enemy)?.outerHTML || ''),
    canQuick: (m) => canQuick(S, m.enemy),
    quickLeft: () => quickLeft(S),
    onQuick: (m, farm) => {
      const q = quickFight(S, m.enemy, i, rng);
      if (!q.ok) { if (!farm) toast(q.reason); return false; }
      persist();
      if (farm) { farm.wins++; farm.lossRow = 0; farm.xp += q.r.xp || 0; farm.coins += q.r.coins || 0; tallyFarm(farm, q.r); }
      floatUp(rewardLines(q.r, { kind: 'campaign' }, 'div'), { gap: 90, life: 1500 });
      return true;
    },
  });
  (gift ? showIdle(gift) : Promise.resolve()).then(showEggGift);
}
// Bản lưu từ trước khi có trứng: báo một lần số trứng bù cho các chủ tướng, tháp chủ đã hạ (trứng đã cộng sẵn, pets.js)
async function showEggGift() {
  const g = S && S.pet.gift;
  if (!g || !app.querySelector('.explore')) return;
  delete S.pet.gift;
  persist();
  const v = await modal({
    title: 'Trứng linh thú!',
    body: h('div', { class: 'idle-box' },
      h('img', { src: `img/trung/${g.than ? 'than' : 'linh'}.webp`, alt: '', class: 'gift-egg' }),
      h('p', {}, 'Các chủ tướng và tháp chủ bạn từng hạ đều để lại trứng:'),
      h('ul', { class: 'rewards' }, EGG_KEYS.filter((k) => g[k]).map((k) => h('li', { class: `loot qn r${k === 'than' ? 3 : 1}` }, iconImg(EGGS[k].icon, 22), ` +${fmt(g[k])} ${EGGS[k].name}`))),
      h('small', { class: 'muted' }, 'Ấp ở Nhân vật › Linh thú để có thú hiếm, sử thi, thần thú.')),
    buttons: [{ label: 'Để sau', value: false }, { label: canHatch(S) ? 'Đi ấp' : 'Xem', kind: 'primary', value: true }],
  });
  if (v) { charTab = 'pet'; character(); }
}

// ---------- Luyện công khi tắt game ----------
// Tắt game (hoặc để nền mà không treo máy) từ 10 phút trở lên: lúc mở lại nhận thưởng, tính tối đa 8 giờ (idle.js)
let idleFrom = 0;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { hiddenAt = S && !autoOn() ? Date.now() : 0; return; }
  if (!hiddenAt || !S || Date.now() - hiddenAt < IDLE_MIN) return;
  idleFrom ||= hiddenAt;
  hiddenAt = 0;
  if (app.querySelector('.explore') && !document.querySelector('.modal-wrap')) goExplore(currentMap()); // đang ở bản đồ thì nhận luôn
});
function takeIdle() {
  const p = idleFrom ? idleReward(S, idleFrom) : null;
  idleFrom = 0;
  if (!p) return null;
  const r = claimIdle(S, p, rng); // cộng ngay rồi mới báo, lỡ tắt game lúc đang đọc cũng không mất
  persist();
  return r;
}
function showIdle(r) {
  const min = Math.floor(r.ms / 60000);
  const time = min >= 60 ? `${Math.floor(min / 60)} giờ${min % 60 ? ` ${min % 60} phút` : ''}` : `${min} phút`;
  return modal({
    title: 'Bạn đã về!',
    body: h('div', { class: 'idle-box' },
      iconImg('tui_dem', 84),
      h('p', {}, `Trong ${time} vắng mặt, nhân vật luyện công ở ${ZONES[r.tIndex].place} và được:`),
      h('ul', { class: 'rewards' }, rewardLines({ coins: r.coins, xp: r.xp, stones: r.stones && r.stones.n ? r.stones : null, mats: r.mats, tinh: r.tinh, pet: r.dan ? { egg: {}, hon: 0, dan: r.dan } : null, levelUps: r.levelUps, newSkills: [] }, { kind: 'campaign' })),
      h('small', { class: 'muted' }, 'Tắt game từ 10 phút trở lên là có, tính tối đa 8 giờ mỗi lần.')),
    buttons: [{ label: 'Nhận', kind: 'primary', value: true }],
  });
}

function fightMonster(m) {
  const i = session.tIndex;
  const t = ZONES[i];
  const label = m.rank === 'boss' ? 'Đại chiến' : m.rank === 'elite' ? 'Giữ cổng trại' : m.champ ? 'Tinh anh' : 'Giao tranh';
  const farm = session.farm && session.farm.on ? session.farm : null;
  if (farm && autoPotion(S, farm)) persist();
  fight(m.enemy, { kind: 'campaign', tIndex: i, rank: m.rank || 'normal', title: `${t.place} · ${label}`, theme: THEMES[i % THEMES.length].id, farm: !!farm,
    // đang treo máy mà tắt Tự đánh trong trận thì tắt luôn treo máy (đánh nốt trận này bằng tay); bật lại thì treo máy chạy tiếp
    onAuto: farm ? (on) => { farm.on = on; setWake(on ? farmCfg(S).wake : false); toast(on ? 'Treo máy chạy tiếp' : 'Đã tắt treo máy'); } : null,
  }, (r, battle) => {
    if (farm) {
      // treo máy: đếm trận, thua liền mấy trận hoặc tự rút lui thì dừng
      if (battle.surrendered) { farm.on = false; setWake(false); } else if (r.win) {
        farm.wins++; farm.lossRow = 0; farm.xp += r.xp || 0; farm.coins += r.coins || 0;
        tallyFarm(farm, r); // đá, nguyên liệu, đồ rơi của phiên treo máy (hiện trên dải treo máy)
      } else {
        farm.losses++; farm.lossRow++;
        if (farm.lossRow >= FARM_LOSS_STOP) { farm.on = false; setWake(false); setTimeout(() => toast(`Thua ${FARM_LOSS_STOP} trận liền nên đã dừng treo máy. Hãy chọn quái yếu hơn hoặc luyện thêm.`), 900); }
      }
    }
    if (r.win) {
      if (m.rank !== 'boss') { m.alive = false; m.deadAt = Date.now(); } // về map là hiện lại ngay
      else session.hero = { x: m.x - 64, y: m.y, facing: 1 }; // đứng lùi lại trước mặt chủ tướng
      m.stun = 1500;
    } else {
      // Thua trận: nhân vật hồi sinh ngay tại chỗ, quân địch đứng yên một lúc cho kịp lấy hơi
      m.stun = 3500;
      if (!battle.surrendered && !(session.farm && session.farm.on)) toast('Nhân vật hồi sinh tại chỗ');
    }
    goExplore(i);
  });
}

// ---------- Tự động (treo máy) ----------
// Nhân vật tự đi đánh quái đã chọn ở vùng đang đứng, tự đánh trận theo cách đặt ở đây (cách này dùng cho cả nút Tự đánh trong mọi trận)
const ORDER_HINT = ['dao', 'trong', 'phu', 'sam', 'khien', 'ngoc', 'tien']; // thứ tự gợi ý khi bắt đầu tự sắp
let farmSel = 0;
function farmScreen(i) {
  const c = farmCfg(S);
  const save = () => { saveFarmCfg(S, c); persist(); };
  const redraw = () => { save(); const y = window.scrollY; farmScreen(i); window.scrollTo(0, y); };
  if (!session || session.tIndex !== i) session = newSession(S, i);
  const roster = session.roster;
  const t = ZONES[i];
  const on = !!(session.farm && session.farm.on);
  // các loại quân thường của vùng, gộp theo tên
  const kinds = new Map();
  for (const e of roster.normals) {
    const k = kinds.get(e.name) || { name: e.name, lo: e.level, hi: e.level, e };
    k.lo = Math.min(k.lo, e.level); k.hi = Math.max(k.hi, e.level);
    kinds.set(e.name, k);
  }
  const all = [...kinds.keys()];
  const picked = () => c.pick[i] || all;
  const check = (label, val, set, sub = null, extra = null) => h('label', { class: 'fm-check' },
    h('input', { type: 'checkbox', checked: val, onchange: (ev) => { set(ev.target.checked); save(); } }),
    extra, h('span', { class: 'fm-lb' }, h('b', {}, label), sub ? h('small', {}, sub) : null));
  const face = (e) => h('span', { class: `fm-face stage-sprite e-${e.element}` }, portrait(e.look, e.element, 30, { facing: -1, crop: 'face' }));
  const monRows = [...kinds.values()].map((k) => check(k.name, picked().includes(k.name), (v) => {
    const set = new Set(picked());
    if (v) set.add(k.name); else set.delete(k.name);
    c.pick[i] = all.filter((n) => set.has(n));
  }, `Cấp ${k.lo === k.hi ? k.lo : `${k.lo}–${k.hi}`} · ${ELEMENTS[k.e.element].name}`, face(k.e)));
  // tuyệt chiêu
  const learned = unlockedSkills(S);
  const table = skillTable(S);
  const skBtn = (id, label, ico, sub) => h('button', { class: `fm-skill ${c.skill === id ? 'on' : ''}`, onclick: () => { c.skill = id; redraw(); } },
    h('span', { class: 'fm-sk-ico' }, ico), h('b', {}, label), h('small', {}, sub));
  const skills = h('div', { class: 'fm-skills' },
    skBtn('', 'Máy tự chọn', iconImg('tu_dong', 30), 'theo tình thế'),
    learned.map((id) => skBtn(id, table[id].name, iconImg(id, 30), `${skillBars(table[id])} vạch`)));
  // thứ tự ưu tiên ăn ô
  const order = c.order || ORDER_HINT;
  farmSel = Math.max(0, Math.min(order.length - 1, farmSel));
  const move = (d) => {
    const o = [...order];
    const j = farmSel + d;
    if (j < 0 || j >= o.length) return;
    [o[farmSel], o[j]] = [o[j], o[farmSel]];
    c.order = o;
    farmSel = j;
    redraw();
  };
  const tiles = h('div', { class: 'fm-order' }, order.map((k, j) => h('button', {
    class: `fm-tile ${j === farmSel ? 'sel' : ''}`, title: TILES[k].name, onclick: () => { farmSel = j; redraw(); },
  }, iconImg(k, 34), h('b', {}, String(j + 1)), h('small', {}, TILES[k].name))));
  const potions = S.consumables.thuoc || 0;
  const potion = h('label', { class: 'fm-check' },
    h('input', { type: 'checkbox', checked: c.potionOn, onchange: (ev) => { c.potionOn = ev.target.checked; save(); } }),
    h('span', { class: 'fm-lb' },
      h('b', {}, 'Uống thuốc khi sinh lực dưới ',
        h('input', { type: 'number', class: 'fm-num', min: 5, max: 95, step: 5, value: c.potion, onchange: (ev) => { c.potion = ev.target.value; save(); ev.target.value = farmCfg(S).potion; } }), ' %'),
      h('small', { class: potions || c.buy ? '' : 'warn' }, potions ? `Còn ${potions} bình thuốc` : c.buy ? 'Hết thuốc, vào trận tới sẽ tự mua' : 'Hết thuốc rồi, mua thêm ở Chợ')));
  const buy = check('Tự mua thuốc trước mỗi trận', c.buy, (v) => { c.buy = v; }, `Mua cho đủ ${MAX_CONSUMABLE} bình, mỗi bình ${ITEMS.thuoc.price} tiền, luôn chừa lại ${BUY_KEEP} tiền. Dùng cho cả tự leo tháp.`, iconImg(itemIcon('thuoc'), 30));
  const start = () => {
    if (!picked().length && !c.champ && !c.elite && !(c.boss && isConquered(S, i))) return toast('Hãy chọn ít nhất một loại quái');
    if (climb) climb.on = false;
    session.farm = { on: true, wins: 0, losses: 0, lossRow: 0, xp: 0, coins: 0 };
    setWake(c.wake);
    haptic('success');
    goExplore(i);
  };
  const stopIt = () => { session.farm.on = false; setWake(false); toast('Đã dừng treo máy'); goExplore(i); };
  screen('Tự động', () => goExplore(i),
    h('div', { class: 'fm-head' }, iconImg('tu_dong', 46), h('p', {}, `Nhân vật tự đi đánh quái đã chọn ở ${t.place}, tự đánh trận, nhận tiền, kinh nghiệm, đồ rơi như thường. Chạm nút di chuyển hoặc bấm Dừng là thôi; thua ${FARM_LOSS_STOP} trận liền cũng tự dừng.`)),
    h('h3', {}, 'Quái đánh'),
    h('div', { class: 'fm-box' },
      monRows,
      check('Hạ nhanh quân yếu', c.quick, (v) => { c.quick = v; }, `Quân thường yếu hơn bạn hẳn thì khỏi vào trận. Còn ${quickLeft(S)} lượt, mỗi phút hồi 1 lượt`, iconImg('don_nhanh', 30)),
      check('Quái tinh anh', c.champ, (v) => { c.champ = v; }, 'Mạnh hơn nhiều, rơi đồ quý, dễ thua'),
      check(`Phó tướng: ${roster.elite.name}`, c.elite, (v) => { c.elite = v; }, `Cấp ${roster.elite.level} · giữ cổng trại`, face(roster.elite)),
      isConquered(S, i)
        ? check(`Tỉ thí chủ tướng: ${roster.boss.name}`, c.boss, (v) => { c.boss = v; }, `Cấp ${roster.boss.level} · vùng đã dẹp yên, đánh mãi để kiếm đá`, face(roster.boss))
        : h('p', { class: 'muted small' }, 'Chủ tướng chỉ tự tỉ thí khi vùng đã dẹp yên.')),
    h('h3', {}, 'Tuyệt chiêu và thuốc'),
    h('p', { class: 'muted small' }, 'Tuyệt chiêu tự dùng khi đủ linh khí, chọn 1.'),
    skills,
    potion,
    buy,
    h('h3', {}, 'Thứ tự ưu tiên ăn ô'),
    h('p', { class: 'muted small' }, 'Ô xếp trước được ưu tiên ăn trước. Chạm một ô rồi bấm "‹ Trước" / "Sau ›" để dời.'),
    tiles,
    h('p', { class: `small ${c.order ? 'gold' : 'muted'}` }, c.order ? 'Đang dùng thứ tự tự đặt.' : 'Đang dùng cách mặc định: máy tự tính theo tình thế (thiếu máu ăn sâm, thiếu linh khí ăn phù…).'),
    h('div', { class: 'fm-row' },
      h('button', { class: 'btn', disabled: farmSel === 0, onclick: () => move(-1) }, '‹ Trước'),
      h('button', { class: 'btn', disabled: farmSel === order.length - 1, onclick: () => move(1) }, 'Sau ›'),
      h('button', { class: 'btn', disabled: !c.order, onclick: () => { c.order = null; redraw(); } }, 'Mặc định')),
    check('Ưu tiên ăn hàng 4, 5 (được thêm lượt)', c.prefer45, (v) => { c.prefer45 = v; }, 'Bỏ tích: ăn đúng theo thứ tự trên, hàng 4, 5 chỉ dùng khi hai nước bằng điểm.'),
    check('Sinh lực thấp thì ưu tiên ăn nhân sâm', c.lowHpSam, (v) => { c.lowHpSam = v; }, 'Dưới 40% sinh lực.'),
    check('Ăn hàng 4, 5 trước khi dùng tuyệt chiêu', c.extraFirst, (v) => { c.extraFirst = v; }, 'Đủ linh khí mà có nước được thêm lượt thì đi nước đó trước, dùng chiêu ở lượt thêm.'),
    check('Tăng tốc ×2 khi tự đánh', !!S.settings.fast2, (v) => { S.settings.fast2 = v; }),
    check('Giữ màn hình luôn sáng khi treo máy', c.wake, (v) => { c.wake = v; }, 'Khoá máy hoặc thoát app thì nhân vật đứng yên.'),
    h('div', { class: 'fm-go' }, on
      ? h('button', { class: 'btn danger big', onclick: stopIt }, 'Dừng treo máy')
      : h('button', { class: 'btn primary big', onclick: start }, iconImg('tu_dong', 24), ' Bắt đầu')));
}

// ---------- Trận đấu & kết quả ----------
function fight(enemy, ctx, back) {
  const t = totalStats(S);
  startBattle(app, {
    S, playerSpec: playerSpec(S), enemy, rng,
    ctx: { ...ctx, coinMult: t.coinMult, xpMult: t.xpMult },
    mode: battleMode(enemy, ctx),
    onAuto: ctx.onAuto,
    onEnd: (battle) => showResult(battle, enemy, ctx, back),
  });
}

// Các dòng phần thưởng sau trận. tag: 'li' cho bảng kết quả, 'div' cho chữ bay
function rewardLines(r, ctx, tag = 'li') {
  const icon = (name) => iconImg(name, tag === 'li' ? 18 : 24);
  const lines = [];
  if (r.coins) lines.push(h(tag, {}, icon('coin'), ` +${fmt(r.coins)} tiền${ctx.kind === 'arena' && r.win ? ` (cược ${fmt(ctx.stake)}, lãi ${fmt(ctx.prize)})` : ''}`));
  if (r.xp) lines.push(h(tag, {}, icon('ngoc'), ` +${fmt(r.xp)} kinh nghiệm`));
  if (r.stones) lines.push(h(tag, { class: 'gold' }, icon(`da${r.stones.grade}`), ` +${r.stones.n} đá cấp ${r.stones.grade}`));
  for (const m of r.mats || []) lines.push(h(tag, { class: 'loot' }, icon(`mat_${m.k}`), ` +${m.n} ${matName(m.k, m.grade)}`));
  if (r.tinh) lines.push(h(tag, { class: 'loot qn r3' }, icon('ma_tinh'), ` +${r.tinh} ${MA_TINH}`));
  if (r.gear) lines.push(h(tag, { class: `loot qn r${r.gear.q}` }, icon(itemIcon(r.gear.id, r.gear.set)), ` +1 ${gname(r.gear)} (${RARITY[r.gear.q].name})`));
  if (ctx.kind === 'arena' && !r.win) lines.push(h(tag, {}, `Mất ${fmt(ctx.stake)} tiền cược`));
  if (r.levelUps) lines.push(h(tag, { class: 'gold big' }, icon('star'), ` Lên cấp ${S.level}!`));
  for (const id of r.newSkills) lines.push(h(tag, { class: 'gold' }, icon('phu'), ` Học được tuyệt chiêu: ${SKILLS[id].name}`));
  if (r.levelUps && TALENT_LEVELS.some((lv) => S.level >= lv && S.level - r.levelUps < lv)) lines.push(h(tag, { class: 'gold' }, icon('nhanh_chieu'), ' Chọn được nhánh kỹ năng mới!'));
  if (r.pet) {
    for (const k of EGG_KEYS) if (r.pet.egg[k]) lines.push(h(tag, { class: `loot qn r${k === 'than' ? 3 : 1}` }, icon(EGGS[k].icon), ` +${r.pet.egg[k]} ${EGGS[k].name}`));
    if (r.pet.hon) lines.push(h(tag, { class: 'loot' }, icon('thu_hon'), ` +${r.pet.hon} Thú Hồn`));
    if (r.pet.dan) lines.push(h(tag, { class: 'loot' }, icon('dan_thu'), ` +${r.pet.dan} Linh Đan`));
  }
  if (r.petUp) lines.push(h(tag, { class: 'gold' }, icon('tim_thu'), ` ${PETS[S.pet.on].name} lên cấp ${r.petUp}`));
  if (r.newTitle) lines.push(h(tag, { class: 'gold' }, icon('flag'), ` Danh hiệu mới: ${r.newTitle}`));
  if (r.gateOpened) lines.push(h(tag, { class: 'gold' }, icon('swords'), ' Cổng trại đã mở!'));
  if (r.floor) lines.unshift(h(tag, { class: 'gold big' }, icon('thap'), ` Vượt tầng ${r.floor}!`));
  if (r.rankTo) lines.unshift(h(tag, { class: 'gold big' }, icon('kim_bai'), ` Lên hạng ${r.rankTo}!${r.ladderCoins ? ` (thưởng ${fmt(r.ladderCoins)} tiền)` : ''}`));
  return lines;
}

// Lời khuyên khi thua: việc nào làm được ngay thì nhắc việc đó
function loseTip(enemy) {
  const m = moveOf(enemy);
  if (m) return `Chiêu ${m.name}: ${m.tip}`;
  if (talentsOpen(S)) return 'Bạn còn nhánh kỹ năng chưa chọn, vào Nhân vật › Kỹ năng.';
  if (pointsLeft(S)) return 'Bạn còn điểm tiềm năng chưa cộng, vào Nhân vật › Chỉ số.';
  const pet = PET_IDS.filter((id) => petUnlocked(S, id) && elementMult(PETS[id].el, enemy.element) > 1).pop(); // con bậc cao nhất khắc hệ địch
  if (pet && PETS[pet].q >= (S.pet.on ? PETS[S.pet.on].q : 0) && elementMult(PETS[S.pet.on || pet].el, enemy.element) <= (S.pet.on ? 1 : 2)) return `Thử mang ${PETS[pet].name}: hệ ${ELEMENTS[PETS[pet].el].name} khắc hệ ${ELEMENTS[enemy.element].name}.`;
  return 'Hãy luyện thêm cấp, chế đồ tốt hơn hoặc cường hoá ở Lò rèn.';
}
function petMet(id) {
  return modal({
    title: 'Linh thú theo bạn!',
    body: h('div', { class: 'idle-box' }, createPetActor(id, { size: 104, cheer: true }).el, h('b', { class: 'gold' }, PETS[id].name), h('p', {}, PETS[id].desc),
      eggCount(S) ? h('p', { class: 'gold' }, `Từ giờ bạn ấp được trứng: đang có ${eggCount(S)} quả ở Nhân vật › Linh thú.`) : null),
    buttons: [{ label: 'Để sau', value: false }, { label: 'Mang theo', kind: 'primary', value: true }],
  }).then((v) => { if (!v) return; setPet(S, id); persist(); haptic('success'); toast(`${PETS[id].name} đi cùng bạn`); });
}

async function showResult(battle, enemy, ctx, back) {
  const r = applyBattleResult(S, battle, { ...ctx, enemy }, rng);
  persist();
  if (r.win && ctx.kind === 'campaign') {
    // Thắng quái trên map (kể cả chủ tướng): không hiện bảng, quay lại map ngay, phần thưởng bay lên một thoáng rồi tan.
    // Chỉ lúc dẹp yên vùng cuối (hết game) mới hiện lời kết.
    const lines = rewardLines(r, ctx, 'div');
    if (r.conquered) lines.unshift(h('div', { class: 'gold big' }, iconImg('flag', 24), ` Dẹp yên ${ZONES[ctx.tIndex].place}!`));
    const met = r.conquered && !isHard(ctx.tIndex) && PET_IDS.find((id) => !PETS[id].q && PETS[id].need === conqueredCount(S)); // vừa đủ số vùng để nhận một linh thú
    const end = r.conquered && (ctx.tIndex === HARD_FROM - 1 || ctx.tIndex === ZONES.length - 1);
    if (end) {
      await modal(ctx.tIndex === HARD_FROM - 1 ? {
        title: 'Thiên hạ thái bình',
        body: '<p class="story">Độc Cô Ma Quân gục ngã, Thiên Ma Điện sụp đổ giữa trời tuyết. Các môn phái kéo nhau về Thanh Khê Thôn bái tạ vị thiếu hiệp năm nào.</p><p>Bạn được tôn làm Võ lâm minh chủ. Nhưng oán khí của ma giáo chưa tan: <b>Ác mộng</b> đã mở trên bản đồ giang hồ, quái mạnh hơn hẳn và rơi Ma Tinh để chế đồ cấp 110, 120.</p>',
        buttons: [{ label: 'Tiếp tục', kind: 'primary', value: true }],
      } : {
        title: 'Ác mộng tan biến',
        body: '<p class="story">Bóng ma cuối cùng của Độc Cô Ma Quân tan vào gió tuyết. Trời Tuyết Sơn hửng sáng, giang hồ từ nay ngủ yên.</p><p>Bạn đã đi hết mọi vùng đất. Vẫn còn Thông Thiên Tháp không có tầng cuối chờ bạn.</p>',
        buttons: [{ label: 'Tiếp tục', kind: 'primary', value: true }],
      });
      session = null;
      hub();
    } else back(r, battle);
    if (met) await petMet(met); // xem linh thú mới xong thì phần thưởng mới bay lên, khỏi đè chữ lên bảng
    floatUp(lines);
    return;
  }
  if (!r.win && ctx.farm && session?.farm?.on && !battle.surrendered) { back(r, battle); return; } // treo máy thua: không hiện bảng, về map đánh tiếp (đã tắt treo máy trong trận thì hiện như thường)
  if (ctx.climb && climb && climb.on && climbTally(r, battle, ctx)) return;
  const lines = rewardLines(r, ctx);
  const body = h('div', {},
    h('div', { class: `result-hero ${r.win ? 'win' : ''}` }, createActor(heroLook(), CLASSES[S.classId].element, { size: 156, state: r.win ? 'cheer' : 'down', enh: weaponPlus(), aura: armorGlow() }).el, petBeside(50, r.win)),
    h('p', {}, r.win ? `Bạn đã đánh bại ${enemy.name}.` : battle.surrendered ? 'Bạn đã rút lui khỏi trận.' : `${enemy.name} quá mạnh. ${loseTip(enemy)}`),
    h('ul', { class: 'rewards' }, lines));
  const buttons = r.win
    ? [{ label: 'Tiếp tục', kind: 'primary', value: 'back' }]
    : [{ label: 'Về', value: 'back' }, { label: 'Đánh lại', kind: 'primary', value: 'retry' }];
  if ((ctx.kind === 'arena' && !r.win) || battle.surrendered) buttons.splice(1, 1);
  if (ctx.kind === 'tower' && r.win) buttons.splice(0, 1, { label: 'Về tháp', value: 'back' }, { label: `Lên tầng ${ctx.floor + 1}`, kind: 'primary', value: 'next' });
  const v = await modal({ title: r.win ? 'Chiến thắng!' : 'Thất bại', body, buttons });
  if (v === 'retry') return fight(enemy, ctx.climb ? { ...ctx, climb: false, onAuto: null } : ctx, back); // đã thôi tự leo thì trận đánh lại là đánh tay
  if (v === 'next') return towerFight(ctx.floor + 1);
  back(r, battle);
}

// ---------- Lôi đài ----------
// Ba hiệp khách đấu cược quay từ S.arena.seed nên vào lại game vẫn gặp đúng ba người đó. Sức của họ chỉnh theo Lực chiến
// của ta (ARENA_FOES: dễ, vừa, khó), ăn ít hay nhiều theo sức. Bậc tiền, kinh nghiệm mỗi ô như bảng xếp hạng (foeTier).
// Đổi đối thủ: miễn phí một lần sau mỗi trận đấu cược (S.arena.free).
function arenaFoes() {
  const r = makeRng(S.arena.seed || 1);
  const names = [...ARENA_NAMES].sort(() => r() - 0.5);
  const power = heroPower(S);
  return [-1, 0, 2].map((off, i) => {
    const level = Math.max(1, Math.min(MAX_LEVEL, S.level + off));
    const element = pick(r, ['hoa', 'thuy', 'loi']);
    const look = { kind: pick(r, ARENA_KINDS), look: Math.floor(r() * 8) };
    return arenaFoe({ name: names[i], level, element, tier: foeTier(level), look }, power, i);
  });
}
const newArenaSeed = () => { S.arena.seed = 1 + Math.floor(rng() * 1e9); };
function arena(drill = false) { // drill: quay lại ngay phần sân tập ở cuối trang
  const here = onScreen('Lôi đài');
  const stakes = arenaStakes(Math.min(MAX_LEVEL, S.level));
  const prizeOf = (st, i) => Math.max(1, Math.round((st * ARENA_FOES[i].pay) / 10) * 10);
  const cards = arenaFoes().map((e, i) => h('div', { class: 'stage arena-card' },
    h('div', { class: `stage-sprite e-${e.element}` }, portrait(e.look, e.element, 76, { facing: -1, crop: 'bust' })),
    h('div', { class: 'stage-info' },
      h('b', {}, `Hiệp khách ${e.name}`, h('span', { class: `ar-tag a${i}` }, ARENA_FOES[i].name)),
      h('div', { class: 'small' }, `Cấp ${e.level} · `, elemTag(e.element)),
      powerLine(foePower(e)),
      h('div', { class: 'stakes' }, stakes.map((st) => h('button', {
        class: 'btn tiny', disabled: S.coins < st,
        onclick: () => {
          if (!placeArenaStake(S, st)) return toast('Không đủ tiền cược');
          newArenaSeed(); S.arena.free = true; // vào trận là có bộ đối thủ mới và lại được đổi miễn phí một lần
          persist();
          fight(e, { kind: 'arena', stake: st, prize: prizeOf(st, i), title: `Lôi đài · cược ${fmt(st)} tiền`, theme: 'thanh', mood: 'dawn' }, () => arena());
        },
      }, h('span', {}, iconImg('coin', 12), ` ${fmt(st)}`), h('small', {}, `lãi ${fmt(prizeOf(st, i))}`)))))));
  const reroll = h('button', {
    class: 'btn arena-reroll', disabled: !S.arena.free,
    onclick: () => { if (!S.arena.free) return; newArenaSeed(); S.arena.free = false; persist(); haptic('select'); arena(); },
  }, S.arena.free ? 'Đổi đối thủ (miễn phí 1 lần)' : 'Đã đổi · đấu 1 trận để đổi tiếp');
  screen('Lôi đài', hub,
    ladderPanel(),
    h('h3', {}, 'Đấu cược'),
    h('p', { class: 'muted small' }, 'Thách đấu hiệp khách giang hồ. Thắng lấy lại tiền cược cộng tiền lãi ghi trên nút và kinh nghiệm, thua mất tiền cược. Đối thủ càng khó tiền lãi càng cao.'),
    h('div', { class: 'notice' }, `Thành tích: ${S.arena.wins} thắng · ${S.arena.losses} thua`),
    h('div', { class: 'stages' }, cards),
    reroll,
    h('h3', {}, 'Sân tập'),
    h('p', { class: 'muted small' }, 'Chọn hệ muốn thử rồi chọn địch. Vào trận có đủ ba tuyệt chiêu và đầy linh khí. Thắng thua không tính, nhân vật của bạn không đổi.'),
    h('div', { class: 'drill-hero' }, ['hoa', 'loi', 'thuy'].map((id) => h('button', {
      class: `btn small ${id === (drillClass || S.classId) ? 'primary' : ''}`,
      onclick: () => { haptic('select'); drillClass = id; arena(true); },
    }, iconImg(ELEM_ICON[CLASSES[id].element], 16), ` ${ELEMENTS[CLASSES[id].element].name}`))),
    h('div', { class: 'foes' }, FOES.map((f) => h('button', { class: `foe e-${f.element}`, onclick: () => { haptic('light'); practice(f); } },
      h('span', { class: `stage-sprite e-${f.element}` }, portrait(f.look, f.element, 76, { facing: -1, crop: 'bust' })),
      h('b', {}, f.name)))));
  if (drill && !here) app.querySelector('.drill-hero').scrollIntoView({ block: 'center' });
}

// ---------- Bảng xếp hạng (phần đầu trang Lôi đài) ----------
// 100 hiệp khách cố định; thách đấu người xếp trên mình tối đa LADDER_REACH hạng. Thắng thì lấy hạng của họ.
// Lần đầu lên một hạng mới nhận thưởng tiền, qua các mốc top 50, 20, 10, 3, 1 thưởng lớn. Thua không mất gì.
function ladderPanel() {
  const rank = S.ladder.rank;
  const out = rank > LADDER_SIZE;
  const next = Object.keys(LADDER_MILESTONES).map(Number).sort((a, b) => b - a).find((m) => m < S.ladder.best);
  const rows = ladderTargets(S).map((r) => {
    const e = ladderFoe(r);
    const need = foePower(e);
    return h('button', { class: `lad-row e-${e.element} ${r <= 10 ? 'top' : ''}`, onclick: () => ladderChallenge(r) },
      h('span', { class: 'lad-rank' }, String(r)),
      h('span', { class: `lad-face stage-sprite e-${e.element}` }, portrait(e.look, e.element, 44, { facing: -1, crop: 'face' })),
      h('span', { class: 'lad-info' }, h('b', {}, e.name), h('small', {}, `Cấp ${e.level} · ${ELEMENTS[e.element].name}`)),
      h('span', { class: `lad-pow ${powerCls(heroPower(S), need)}` }, iconImg('luc_chien', 13), ` ${fmt(need)}`));
  });
  return h('div', { class: 'ladder' },
    h('div', { class: 'lad-head' },
      h('div', { class: 'lad-me' }, h('small', {}, 'Hạng của bạn'), h('b', {}, out ? 'Chưa có hạng' : `${rank}`)),
      h('div', { class: 'lad-me' }, h('small', {}, 'Lực chiến'), h('b', {}, fmt(heroPower(S)))),
      h('div', { class: 'lad-me' }, h('small', {}, next ? `Thưởng top ${next}` : 'Thiên hạ đệ nhất'), h('b', {}, next ? `${fmt(LADDER_MILESTONES[next])}` : '—'))),
    rows.length
      ? h('div', { class: 'lad-list' }, rows)
      : h('p', { class: 'notice' }, 'Bạn đã đứng đầu bảng xếp hạng. Thiên hạ không còn ai là đối thủ!'),
    h('p', { class: 'muted small' }, `Được thách đấu ${LADDER_REACH} hạng trên mình. Thắng đổi hạng với đối thủ, lần đầu lên hạng mới nhận thưởng tiền; thua không mất gì. Số bên phải là Lực chiến của đối thủ: ngang nhau thì thắng khoảng một nửa, xanh là bạn mạnh hơn.`));
}
async function ladderChallenge(r) {
  const e = ladderFoe(r);
  const need = foePower(e);
  const ok = await modal({
    title: `Hạng ${r} · ${e.name}`,
    body: `<p class="story">${r <= 10 ? 'Một trong thập đại cao thủ. Ra tay không chút nương tình.' : 'Hiệp khách có tên trên bảng, sẵn sàng tiếp chiêu.'}</p><p>Cấp ${e.level} · hệ ${ELEMENTS[e.element].name}</p>${powerHTML(need)}`,
    buttons: [{ label: 'Thôi', value: false }, { label: 'Thách đấu', kind: 'primary', value: true }],
  });
  if (!ok) return;
  fight(e, { kind: 'ladder', ladder: r, title: `Xếp hạng · hạng ${r}`, theme: 'thanh', mood: 'dawn' }, () => arena());
}

// ---------- Thông Thiên Tháp ----------
// Không có tầng cuối: mỗi tầng một quân giữ tháp, tầng sau mạnh hơn tầng trước; 10 tầng một Tháp chủ (đánh liên tục như chủ tướng).
// Chỉ đánh được tầng kế tiếp; thua thì đánh lại, không mất gì. Thưởng nhận một lần khi vượt tầng.
function towerScreen() {
  const n = S.tower.best + 1;
  const e = towerFoe(n);
  const need = foePower(e);
  const tw = towerReward(n);
  const lord = isTowerLord(n);
  const rw = [
    h('li', {}, iconImg('coin', 18), ` ${fmt(tw.coins)} tiền`),
    h('li', { class: 'gold' }, iconImg(`da${tw.stones.grade}`, 18), ` ${tw.stones.n} đá cấp ${tw.stones.grade}`),
    tw.mats ? h('li', { class: 'loot' }, iconImg('mat_ht', 18), ` ${tw.mats.n}×2 nguyên liệu cấp ${tw.mats.grade}`) : null,
    tw.gear ? h('li', { class: 'loot qn r3' }, iconImg('bag', 18), ' 1 món trang bị (có thể ra đồ quý)') : null,
  ];
  // Năm tầng kế tiếp, tầng Tháp chủ tô đỏ
  const ladder = h('div', { class: 'tw-floors' }, Array.from({ length: 5 }, (_, k) => n + 4 - k).map((f) =>
    h('div', { class: `tw-floor ${f === n ? 'cur' : ''} ${isTowerLord(f) ? 'lord' : ''}` }, h('b', {}, `Tầng ${f}`), h('small', {}, isTowerLord(f) ? 'Tháp chủ' : `Cấp ${towerLevel(f)}`))),
  h('div', { class: 'tw-floor done' }, h('b', {}, S.tower.best ? `Đã vượt ${S.tower.best} tầng` : 'Chân tháp')));
  const run = climb && climb.on ? climb : null;
  screen('Thông Thiên Tháp', () => { if (climb && climb.on) climbStop(); else hub(); },
    h('div', { class: 'tw-hero' },
      h('div', { class: 'tw-art' }),
      h('div', { class: 'tw-title' }, h('small', {}, 'Tầng'), h('b', {}, String(n)), h('small', {}, `Cao nhất: ${S.tower.best}`))),
    h('div', { class: 'tw-main' },
      ladder,
      h('div', { class: `tw-foe ${lord ? 'lord' : ''}` },
        h('div', { class: `stage-sprite e-${e.element}` }, portrait(e.look, e.element, 92, { facing: -1, crop: 'bust' })),
        h('b', {}, lord ? `Tháp chủ ${e.name}` : e.name),
        h('div', { class: 'small' }, `Cấp ${e.level} · `, elemTag(e.element)),
        lord ? h('div', { class: 'small warn' }, 'Đánh liên tục như chủ tướng') : null,
        powerLine(need))),
    h('h3', {}, `Thưởng vượt tầng ${n}`),
    h('ul', { class: 'rewards' }, rw),
    run ? climbBar(run) : [
      h('button', { class: 'btn primary big', onclick: () => towerFight(n) }, `Khiêu chiến tầng ${n}`),
      h('button', { class: 'btn big tw-auto', onclick: climbStart }, iconImg('tu_dong', 24), ' Tự leo tháp'),
      h('p', { class: 'muted small' }, `Tự leo: nhân vật tự đánh, thắng thì lên tầng tiếp, thua ${FARM_LOSS_STOP} trận liền thì dừng. Cách đánh và mua thuốc theo bảng Tự động.`)],
    h('p', { class: 'muted small' }, 'Tháp không có tầng cuối, tầng sau mạnh hơn tầng trước. Mỗi 10 tầng có một Tháp chủ. Thua thì đánh lại, không mất gì; thưởng chỉ nhận lần đầu vượt tầng.'));
}
function towerFight(n) {
  if (n !== S.tower.best + 1) return towerScreen();
  const e = towerFoe(n);
  const run = climb && climb.on ? climb : null;
  if (run && autoPotion(S, run)) persist();
  fight(e, { kind: 'tower', floor: n, title: `Tháp · tầng ${n}`, theme: 'loiam', mood: 'dusk', climb: !!run,
    // đang tự leo mà tắt Tự đánh trong trận thì thôi tự leo, đánh nốt trận này bằng tay; bật lại thì leo tiếp
    onAuto: run ? (on) => { run.on = on; setWake(on ? farmCfg(S).wake : false); toast(on ? 'Tự leo tháp tiếp' : 'Đã tắt tự leo tháp'); } : null,
  }, () => towerScreen());
}
// Tự leo tháp: tự đánh từng tầng, nghỉ một nhịp ở màn tháp giữa hai trận cho kịp nhìn thưởng và bấm Dừng
const CLIMB_REST = 1700;
function climbStart() {
  if (session && session.farm) session.farm.on = false; // không chạy cùng lúc với treo máy trên bản đồ
  climb = { on: true, from: S.tower.best, wins: 0, losses: 0, lossRow: 0, xp: 0, coins: 0 };
  setWake(farmCfg(S).wake);
  haptic('success');
  towerFight(S.tower.best + 1);
}
function climbNext(wait = CLIMB_REST) {
  const run = climb;
  towerScreen();
  const bar = app.querySelector('.tw-climb');
  setTimeout(() => { if (run === climb && run.on && bar && document.body.contains(bar)) towerFight(S.tower.best + 1); }, wait);
}
function climbBar(run) {
  const loot = farmLoot(run);
  return h('div', { class: 'farm-pill tw-climb' },
    h('span', { class: 'fp-dot' }),
    h('span', { class: 'fp-text' }, h('b', {}, `Đang tự leo · từ tầng ${run.from + 1}`),
      h('small', {}, `Vượt ${S.tower.best - run.from} tầng${run.losses ? ` · thua ${run.losses}` : ''} · +${fmt(run.xp)} KN · +${fmt(run.coins)} tiền`),
      loot ? h('small', { class: 'fp-loot' }, loot) : null),
    h('button', { class: 'btn tiny danger', onclick: () => climbStop() }, 'Dừng'));
}
// Cộng kết quả một trận đang tự leo; trả về true nếu đã lo xong màn sau trận
function climbTally(r, battle, ctx) {
  if (battle.surrendered) { climbStop('Bạn đã rút lui khỏi trận.'); return true; }
  if (r.win) {
    climb.wins++; climb.lossRow = 0; climb.xp += r.xp || 0; climb.coins += r.coins || 0;
    tallyFarm(climb, r);
    climbNext();
    floatUp(rewardLines(r, ctx, 'div'), { gap: 90, life: 1500 });
  } else {
    climb.losses++; climb.lossRow++;
    if (climb.lossRow >= FARM_LOSS_STOP) climbStop(`Thua ${FARM_LOSS_STOP} trận liền ở tầng ${ctx.floor}. ${loseTip(towerFoe(ctx.floor))}`);
    else { climbNext(); toast(`Thua tầng ${ctx.floor}, đánh lại (${climb.lossRow}/${FARM_LOSS_STOP})`); }
  }
  return true;
}
function climbStop(why = '') {
  const run = climb;
  climb = null;
  setWake(false);
  document.querySelectorAll('.float-up').forEach((e) => e.remove()); // thưởng tầng vừa rồi còn đang bay thì thôi, bảng tổng kết đã ghi đủ
  towerScreen();
  const up = S.tower.best - run.from;
  if (!run.wins && !run.losses) return toast('Đã dừng tự leo tháp');
  modal({
    title: up ? `Đã leo ${up} tầng` : 'Đã dừng leo tháp',
    body: h('div', { class: 'idle-box' }, iconImg('thap', 72),
      h('p', {}, up ? `Từ tầng ${run.from} lên tầng ${S.tower.best}.` : `Vẫn ở tầng ${S.tower.best}.`),
      why ? h('p', {}, why) : null,
      up ? h('ul', { class: 'rewards' },
        h('li', {}, iconImg('coin', 18), ` +${fmt(run.coins)} tiền`),
        h('li', {}, iconImg('ngoc', 18), ` +${fmt(run.xp)} kinh nghiệm`),
        farmLoot(run).split(' · ').filter(Boolean).map((x) => h('li', { class: 'loot' }, x))) : null),
    buttons: [{ label: 'Được', kind: 'primary', value: true }],
  });
}

// ---------- Thành tựu ----------
let achGroup = 'fight';
// Huy chương theo độ khó trong nhóm: phần thưởng nhỏ đồng, vừa bạc, lớn vàng
function achMedal(a) {
  const list = ACHIEVEMENTS.filter((x) => x.group === a.group).map((x) => x.reward.coins).sort((x, y) => x - y);
  const i = list.indexOf(a.reward.coins) / Math.max(1, list.length - 1);
  return i < 0.34 ? 'huy_dong' : i < 0.67 ? 'huy_bac' : 'huy_vang';
}
let achView = 'ach'; // 'ach': thành tựu, 'beast': Yêu thú phổ
function achScreen() {
  checkAchievements(S);
  const nAch = achClaimable(S);
  const nBeast = bestiaryClaimable(S);
  const viewTabs = h('div', { class: 'tabs ach-view' }, [['ach', 'Thành tựu', nAch], ['beast', 'Yêu thú phổ', nBeast]].map(([k, label, n]) => h('button', {
    class: `tab ${k === achView ? 'on' : ''}`, onclick: () => { achView = k; haptic('select'); achScreen(); },
  }, label, n ? h('span', { class: 'tab-badge' }, String(n)) : null)));
  // Nhận tất cả: mọi thành tựu đã đạt và mọi mốc Yêu thú phổ, báo gộp một dòng
  const claimAllBtn = h('button', {
    class: `btn small claim-all ${nAch + nBeast ? 'primary' : ''}`, disabled: !(nAch + nBeast),
    onclick: () => {
      const r = claimAll(S);
      if (!r.ach && !r.beasts) return toast('Chưa có gì để nhận');
      haptic('success'); persist();
      const parts = [];
      if (r.coins) parts.push(`${fmt(r.coins)} bạc`);
      for (const g of Object.keys(r.stones).map(Number).sort((a, b) => b - a)) parts.push(`${r.stones[g]} đá ${g}`);
      toast(`Nhận ${parts.join(', ')}`);
      achScreen();
    },
  }, nAch + nBeast ? `Nhận tất cả (${nAch + nBeast})` : 'Nhận tất cả');
  if (achView === 'beast') return beastScreen(viewTabs, claimAllBtn);
  const list = ACHIEVEMENTS.filter((a) => a.group === achGroup).map((a) => achProgress(S, a));
  // Đã đạt mà chưa nhận lên đầu, đã nhận xuống cuối
  list.sort((x, y) => (x.done && !x.got ? 0 : x.got ? 2 : 1) - (y.done && !y.got ? 0 : y.got ? 2 : 1));
  const count = (g) => ACHIEVEMENTS.filter((a) => a.group === g && S.ach.done.includes(a.id) && !S.ach.got.includes(a.id)).length;
  const done = S.ach.done.length;
  const rows = list.map(({ a, v, done: ok, got }) => h('div', { class: `ach ${ok ? 'ok' : ''} ${got ? 'got' : ''}` },
    h('span', { class: 'ach-ico' }, iconImg(achMedal(a), 42, `ic ${ok || got ? '' : 'dim'}`)),
    h('div', { class: 'ach-info' },
      h('b', {}, a.name),
      h('small', {}, a.desc),
      h('div', { class: 'ach-bar' }, h('i', { style: { width: `${(v / a.need) * 100}%` } }), h('span', {}, `${fmt(v)}/${fmt(a.need)}`)),
      h('div', { class: 'ach-rw' }, iconImg('coin', 14), ` ${fmt(a.reward.coins)}`, a.reward.stone ? [' · ', iconImg(`da${a.reward.stone[0]}`, 14), ` ${a.reward.stone[1]} đá ${a.reward.stone[0]}`] : null)),
    got ? h('span', { class: 'ach-tag' }, 'Đã nhận')
      : h('button', { class: `btn tiny ${ok ? 'primary' : ''}`, disabled: !ok, onclick: () => {
        const res = claimAchievement(S, a.id);
        if (!res.ok) return toast(res.reason);
        haptic('success');
        persist();
        toast(`Nhận ${fmt(a.reward.coins)} tiền${a.reward.stone ? `, ${a.reward.stone[1]} đá cấp ${a.reward.stone[0]}` : ''}`);
        achScreen();
      } }, ok ? 'Nhận' : 'Chưa đạt')));
  screen('Thành tựu', hub,
    viewTabs,
    h('div', { class: 'ach-top' }, h('div', { class: 'notice' }, `Đã đạt ${done}/${ACHIEVEMENTS.length} thành tựu`), claimAllBtn),
    h('div', { class: 'tabs ach-tabs' }, ACH_GROUPS.map(([g, label]) => h('button', {
      class: `tab ${g === achGroup ? 'on' : ''}`, onclick: () => { achGroup = g; haptic('select'); achScreen(); },
    }, label, count(g) ? h('span', { class: 'tab-badge' }, String(count(g))) : null))),
    h('div', { class: 'ach-list' }, rows));
}
// Yêu thú phổ: đếm số quái từng loại đã hạ; đạt mốc 10, 100, 500, 1000 con nhận đá (cấp đá theo vùng của loài)
let beastGroup = null; // nhóm đang xem (vùng 0..11, 12 là Thông Thiên Tháp)
const BEAST_RANK = { elite: 'Phó tướng', boss: 'Chủ tướng' };
function beastScreen(viewTabs, claimAllBtn) {
  const groups = bestiaryCatalog();
  const pending = (g) => g.list.filter((e) => beastProgress(S, e.name).can > 0).length;
  if (beastGroup == null || !groups[beastGroup]) {
    const k = groups.findIndex((g) => pending(g));
    beastGroup = k >= 0 ? k : Math.min(groups.length - 2, currentMap());
  }
  const all = groups.flatMap((g) => g.list);
  const met = all.filter((e) => beastProgress(S, e.name).n > 0).length;
  const kills = Object.values(S.bestiary || {}).reduce((a, b) => a + (b.n || 0), 0);
  const chips = h('div', { class: 'beast-zones' }, groups.map((g, i) => h('button', {
    class: `bz ${i === beastGroup ? 'on' : ''} ${g.tower || isTerritoryUnlocked(S, i) ? '' : 'far'}`,
    onclick: () => { beastGroup = i; haptic('select'); achScreen(); },
  }, g.tower ? 'Tháp' : String(i + 1), pending(g) ? h('i', { class: 'bz-dot' }) : null)));
  const grp = groups[beastGroup];
  const rows = grp.list.map((e) => {
    const p = beastProgress(S, e.name, e.grade);
    const seen = p.n > 0;
    const next = p.next;
    const lo = p.claimed ? BEAST_MILESTONES[p.claimed - 1][0] : 0;
    const width = next ? Math.min(100, ((p.n - lo) / (next[0] - lo)) * 100) : 100;
    const rank = grp.tower ? (e.rank === 'boss' ? 'Tháp chủ' : `Tầng ${e.floor}`) : BEAST_RANK[e.rank];
    const pend = beastPending(S, e.name);
    return h('div', { class: `ach beast ${p.can ? 'ok' : ''} ${seen ? '' : 'unseen'}` },
      h('span', { class: `beast-face stage-sprite e-${e.element}` }, portrait(e.look, e.element, 44, { facing: -1, crop: 'face' })),
      h('div', { class: 'ach-info' },
        h('b', {}, e.name, rank ? h('small', { class: 'beast-rank' }, ` · ${rank}`) : null),
        h('small', {}, seen ? `Đã hạ ${fmt(p.n)}${p.c ? ` · tinh anh ${fmt(p.c)}` : ''}` : 'Chưa hạ con nào'),
        h('div', { class: 'ach-bar' }, h('i', { style: { width: `${width}%` } }), h('span', {}, next ? `${fmt(p.n)}/${fmt(next[0])}` : `${fmt(p.n)} · đã đủ mốc`)),
        h('div', { class: 'ach-rw' }, p.can
          ? [iconImg(`da${p.grade}`, 14), ` Chờ nhận ${pend} đá ${p.grade}`]
          : next ? [`Mốc ${fmt(next[0])} con: `, iconImg(`da${p.grade}`, 14), ` ${next[1]} đá ${p.grade}`] : 'Đã nhận đủ thưởng')),
      p.can
        ? h('button', { class: 'btn tiny primary', onclick: () => {
          const r = claimBeast(S, e.name);
          if (!r.ok) return toast(r.reason);
          haptic('success'); persist(); toast(`Nhận ${r.n} đá cấp ${r.grade}`); achScreen();
        } }, 'Nhận')
        : h('span', { class: 'ach-tag muted' }, next ? 'Chưa đạt' : 'Đủ'));
  });
  screen('Thành tựu', hub,
    viewTabs,
    h('div', { class: 'ach-top' }, h('div', { class: 'notice' }, `Đã gặp ${met}/${all.length} loài · hạ ${fmt(kills)} con`), claimAllBtn),
    h('p', { class: 'muted small' }, 'Hạ đủ 10, 100, 500, 1000 con mỗi loài thì nhận đá. Đá theo cấp vùng cao nhất bạn đã hạ loài đó (tháp: theo tầng). Quái tinh anh tính chung tên.'),
    chips,
    h('h3', { class: 'beast-title' }, grp.title, grp.tower || isTerritoryUnlocked(S, beastGroup) ? null : h('small', { class: 'muted' }, ' · chưa tới')),
    h('div', { class: 'ach-list' }, rows));
}

// ---------- Sân tập: thử từng loại địch, không mất tiền, không tính thắng thua ----------
const FOES = [
  { name: 'Lâu la', element: 'thuy', look: { kind: 'soldier' } },
  { name: 'Cung thủ', element: 'loi', look: { kind: 'archer' } },
  { name: 'Đầu lĩnh', element: 'hoa', look: { kind: 'officer' }, rank: 'elite' },
  { name: 'Trại chủ', element: 'hoa', look: { kind: 'lord' }, rank: 'boss' },
  { name: 'Heo rừng', element: 'hoa', look: { beast: 'boar' } },
  { name: 'Hổ dữ', element: 'hoa', look: { beast: 'tiger' } },
  { name: 'Bạch hổ', element: 'thuy', look: { beast: 'tiger' } },
  { name: 'Rắn độc', element: 'loi', look: { beast: 'snake' } },
];
let drillClass = null; // hệ đang chọn ở sân tập; null: theo nhân vật của mình
function practice(f) {
  const me = { ...S, classId: drillClass || S.classId };
  const el = CLASSES[me.classId].element;
  const meLook = wornLook(me);
  const enemy = makeEnemy({ name: f.name, level: Math.max(2, Math.min(MAX_LEVEL, S.level)), element: f.element, rank: f.rank || 'normal', look: f.look });
  startBattle(app, {
    S: me, playerSpec: { ...playerSpec(me), skills: CLASSES[me.classId].skills, energy: MAX_ENERGY }, enemy, rng,
    ctx: { kind: 'practice', title: `Sân tập · ${f.name}`, theme: f.look.beast || f.look.mon ? 'truc' : 'thanh', mood: f.rank === 'boss' ? 'dusk' : 'day' },
    mode: battleMode(enemy, { kind: 'practice' }),
    onEnd: async (battle) => {
      const win = battle.winner === 'p';
      const v = await modal({
        title: win ? 'Chiến thắng!' : battle.surrendered ? 'Đã dừng tập' : 'Thất bại',
        body: h('div', {}, h('div', { class: `result-hero ${win ? 'win' : ''}` }, createActor(meLook, el, { size: 156, state: win ? 'cheer' : 'down', enh: weaponPlus(), aura: armorGlow() }).el), h('p', {}, 'Trận tập không tính thưởng phạt.')),
        buttons: [{ label: 'Về sân tập', value: 'back' }, { label: 'Đánh lại', kind: 'primary', value: 'retry' }],
      });
      if (v === 'retry') practice(f); else arena(true);
    },
  });
}

// ---------- Chợ ----------
let shopTab = 'gear';
function shop() {
  const tabs = [['gear', 'Trang bị'], ['use', 'Tiêu hao'], ['charm', 'Bùa']];
  if (shopTab === 'charm') return charmShop(tabs);
  if (shopTab === 'use') return useShop(tabs);
  const have = (id) => allGear(S).filter((g) => g.id === id).length;
  // Chợ chỉ bán đồ cấp 1 phẩm Thường. Đồ cấp cao phải tự chế ở Lò rèn hoặc nhặt khi đánh quái.
  const rows = SLOTS.map((slot) => {
    const id = `${slot}_0`;
    const it = ITEMS[id];
    const n = have(id);
    return h('div', { class: 'shop-row' },
      itemIco(id, 0),
      h('div', { class: 'shop-info' },
        h('b', {}, iname(id), h('small', { class: 'muted' }, ` · ${SLOT_NAMES[slot]} · cấp 1`)),
        rangeLine(id, 0),
        h('small', { class: n ? 'gold' : 'muted' }, n ? `Đang có ${n}` : 'Chưa có')),
      h('div', { class: 'shop-actions' }, h('button', { class: 'btn primary', disabled: S.coins < it.price, onclick: () => doBuy(id) },
        iconImg('coin', 12), ` ${fmt(it.price)}`)));
  });
  // Mua lại: 5 món bán gần nhất, đúng giá đã bán (lỡ tay bán nhầm thì chuộc lại được)
  const sold = (S.sold || []).map((e, i) => h('div', { class: 'shop-row' },
    gIco(e.g, 44),
    h('div', { class: 'shop-info' },
      h('b', { class: `qn r${e.g.q || 0}` }, gname(e.g), ' ', plusTag(e.g.plus)),
      h('small', { class: 'muted' }, `${RARITY[e.g.q || 0].name} · ${SLOT_NAMES[ITEMS[e.g.id].slot]} · cấp ${ITEMS[e.g.id].level}`)),
    h('div', { class: 'shop-actions' }, h('button', {
      class: 'btn', disabled: S.coins < e.p,
      onclick: () => {
        const r = buyBack(S, i);
        if (!r.ok) return toast(r.reason);
        persist(); haptic('success'); toast(`Đã mua lại ${gname(r.gear)}`); shop();
      },
    }, iconImg('coin', 12), ` ${fmt(e.p)}`))));
  screen('Chợ', hub, shopTabs(tabs), h('div', { class: 'shop-list' }, rows),
    h('p', { class: 'muted small' }, 'Chợ chỉ bán đồ cấp 1. Đồ cấp 10 trở lên phải chế ở Lò rèn bằng nguyên liệu rơi khi đánh quái. Đồ mua về nằm trong túi ở mục Nhân vật.'),
    sold.length ? [
      h('h3', {}, 'Mua lại'),
      h('p', { class: 'muted small' }, `${SOLD_KEEP} món bán gần nhất, mua lại đúng giá đã bán.`),
      h('div', { class: 'shop-list' }, sold)] : null);
}
function useShop(tabs) {
  const rows = ['thuoc', 'ruou', 'tay_tuy'].map((id) => {
    const it = ITEMS[id];
    const n = it.slot === 'use' ? S.consumables[id] || 0 : S.items[id] || 0;
    const full = it.slot === 'use' && n >= MAX_CONSUMABLE;
    return h('div', { class: 'shop-row' }, itemIco(id, 0),
      h('div', { class: 'shop-info' }, h('b', {}, it.name), h('small', { class: 'muted' }, it.desc)),
      h('div', { class: 'shop-actions' },
        h('span', { class: 'muted small' }, it.slot === 'use' ? `${n}/${MAX_CONSUMABLE}` : `có ${n}`),
        h('button', { class: 'btn primary', disabled: S.coins < it.price || full, onclick: () => doBuy(id) }, iconImg('coin', 12), ` ${fmt(it.price)}`)));
  });
  screen('Chợ', hub, shopTabs(tabs), h('div', { class: 'shop-list' }, rows));
}
function shopTabs(tabs) {
  return h('div', { class: 'tabs' }, tabs.map(([k, label]) => h('button', { class: `tab ${k === shopTab ? 'on' : ''}`, onclick: () => { shopTab = k; shop(); } }, label)));
}
// Bùa bảo hộ và bùa chuyển cấp: chỉ bán ở chợ, rất đắt
function charmShop(tabs) {
  const row = (id) => {
    const c = CHARMS[id];
    const n = S.charms[id] || 0;
    return h('div', { class: 'shop-row' },
      h('div', { class: 'item-ico charm' }, iconImg(id, 44)),
      h('div', { class: 'shop-info' }, h('b', {}, c.name), h('small', { class: 'muted' }, c.desc), h('small', { class: n ? 'gold' : 'muted' }, n ? `Đang có ${n} lá` : 'Chưa có')),
      h('div', { class: 'shop-actions' }, h('button', {
        class: 'btn primary', disabled: S.coins < c.price,
        onclick: async () => {
          const r = buyCharm(S, id);
          if (!r.ok) return toast(r.reason);
          persist(); haptic('success'); toast(`Đã mua ${c.name}`); shop();
        },
      }, iconImg('coin', 12), ` ${fmt(c.price)}`)));
  };
  const ids = (kind) => Object.keys(CHARMS).filter((id) => CHARMS[id].kind === kind);
  screen('Chợ', hub, shopTabs(tabs),
    h('p', { class: 'muted small' }, 'Bùa bảo hộ giữ nguyên cấp khi cường hoá xịt. Chỉ cần khi đồ đang ở giữa hai mốc (mốc: +4, +8, +12, +14, +16, +18). Lò rèn tự dùng bùa đúng bậc; bùa bậc cao hơn cũng dùng được nhưng chỉ khi bạn tự chọn. Dùng xong là mất.'),
    h('div', { class: 'shop-list' }, ids('protect').map(row)),
    h('h3', {}, 'Bùa chuyển cấp'),
    h('p', { class: 'muted small' }, 'Chuyển cấp cường hoá sang món cùng loại có cấp thấp hơn. Món cũ về +0.'),
    h('div', { class: 'shop-list' }, ids('transfer').map(row)));
}
function doBuy(id) {
  const r = buyItem(S, id);
  if (!r.ok) return toast(r.reason);
  if (r.gear && !S.equip[ITEMS[id].slot] && S.level >= ITEMS[id].level) equipItem(S, r.gear.u); // ô đang trống thì mặc luôn
  persist();
  haptic('success');
  toast(`Đã mua ${iname(id)}`);
  shop();
}

// ---------- Cường hoá ----------
let enhTab = 'craft';
let craftSlot = 'weapon';
let enhSel = null;   // món đang chọn
// Các viên đá đang đặt trong lò (mảng cấp đá). null: tự đặt đá đúng cấp, đủ cho tỉ lệ tối đa.
// Đá cấp cao hơn không bao giờ tự đặt: người chơi bấm viên nào ở khay đá thì cho đúng một viên đó vào lò.
let enhPick = null;
// Bùa bảo hộ: 'auto' tự dùng bùa đúng bậc nếu có; null không dùng; id: bùa người chơi tự chọn (được chọn bùa bậc cao hơn).
// Sau mỗi lần quay về lại 'auto', để bùa đắt không bị dùng tiếp mà không hay.
let enhCharmPick = 'auto';
let moveFrom = null;
let moveTo = null;
let movePick = null; // bùa chuyển cấp người chơi tự chọn (bậc cao hơn bậc cần)
const gearList = () => allGear(S); // đồ đang mặc trước, rồi đồ trong túi
// Ô của món không đổi thì dùng lại, chỉ dựng ô của món vừa đổi: túi vài trăm món mà mỗi lần bấm dựng lại hết là khựng tay
// Vẽ lại đúng thẻ đang xem mà danh sách món vẫn vậy thì cả dải nằm yên tại chỗ (stripLive), trả về một nút giữ chỗ (stripHole).
const strips = {};
let stripLive = null;
let stripHole = null;
function pickStrip(name, list, cur, set) {
  const old = strips[name]?.cells;
  const stay = stripLive && strips[name]?.el === stripLive && old.size === list.length && [...old.keys()].every((u, i) => u === list[i].u);
  const st = strips[name] = { set, cells: new Map() };
  const cells = list.map((o) => {
    const sig = `${o.id}|${o.plus}|${o.q}|${o.set || ''}`;
    let c = old?.get(o.u);
    if (!c || c.sig !== sig || !c.el.isConnected) {
      c = { sig, el: h('button', { class: 'enh-pick', onclick: () => { strips[name].set(o.u); haptic('select'); enhanceScreen(); } }, gIco(o, 38), h('small', {}, `+${o.plus}`)) };
    }
    c.el.classList.toggle('on', o.u === cur);
    if (stay && old.get(o.u) !== c) old.get(o.u).el.replaceWith(c.el);
    st.cells.set(o.u, c);
    return c.el;
  });
  st.el = stay ? stripLive : h('div', { class: 'enh-strip' }, cells);
  return stay ? (stripHole = h('i')) : st.el;
}
// Vẽ lại Lò rèn quanh dải chọn món đang nằm yên: chỉ thay phần trên, phần dưới dải, thanh nút và số tiền
function patchForge([box, bar]) {
  const { y, old } = place;
  place = null;
  const kids = [...box.childNodes];
  const k = kids.indexOf(stripHole);
  for (const c of [...stripLive.parentNode.childNodes]) if (c !== stripLive) c.remove();
  stripLive.before(...kids.slice(0, k));
  stripLive.after(...kids.slice(k + 1));
  app.querySelector('.act-bar').replaceWith(bar);
  app.querySelector('.topbar .wallet').replaceWith(walletEl());
  keepSliders(old);
  stayAt(y);
}
// Chọn món để cường hoá (từ túi đồ hoặc thanh chọn): đá về tự đặt (đúng cấp), bùa về tự chọn
function pickEnh(u) { enhSel = u; enhPick = null; enhCharmPick = 'auto'; }
// Nơi rơi đá cấp g: các vùng giang hồ và các tầng tháp
function stoneWhere(g) {
  const zones = TERRITORIES.filter((_, i) => stoneGrade(i) === g).map((t) => t.place);
  if (g === MAX_STONE && isTerritoryUnlocked(S, HARD_FROM)) zones.push('Ác mộng');
  const f0 = 10 * (g - 1) + 1;
  return `${zones.join(', ')} · Tháp tầng ${g < MAX_STONE ? `${f0}–${f0 + 9}` : `${f0} trở lên`}`;
}
// "3 đá 5" hoặc "2 đá 6 + 1 đá 7"
function stoneUseText(plan) {
  const cnt = {};
  for (const g of plan) cnt[g] = (cnt[g] || 0) + 1;
  return Object.keys(cnt).map(Number).sort((a, b) => a - b).map((g) => `${cnt[g]} đá ${g}`).join(' + ');
}
const charmShort = (id) => CHARMS[id].name.replace(/^Bùa (bảo hộ|chuyển cấp) /, '');
let enhShown = null;  // thẻ vẽ lần trước: đổi thẻ thì về đầu trang
let enhFresh = null;  // ô đá vừa đặt vào ('all': cả lò), chỉ ô đó có hiệu ứng rơi vào
function enhanceScreen(fx = null) {
  const tabs = [['craft', 'Chế tạo'], ['up', 'Cường hoá'], ['reroll', 'Tẩy luyện'], ['stone', 'Túi đá'], ['move', 'Chuyển cấp']];
  const here = onScreen('Lò rèn');
  place = here ? placeNow() : null;
  stripLive = here && enhShown === enhTab && (enhTab === 'up' || enhTab === 'reroll') ? app.querySelector('.enh-strip') : null;
  stripHole = null;
  const body = enhTab === 'craft' ? craftTab() : enhTab === 'stone' ? stoneBag() : enhTab === 'move' ? moveTab() : enhTab === 'reroll' ? rerollTab() : enhanceTab();
  if (stripHole) patchForge(body);
  else screen('Lò rèn', hub,
    h('div', { class: 'tabs forge-tabs' }, tabs.map(([k, label]) => h('button', { class: `tab ${k === enhTab ? 'on' : ''}`, onclick: () => { enhTab = k; enhanceScreen(); } }, label))),
    body);
  if (enhShown !== enhTab) stayAt(0);
  enhShown = enhTab;
  enhFresh = null;
  if (fx) playEnhFx(fx);
}
// Chỉ số trước và sau khi lên một cấp: mỗi chỉ số một ô, số dài ra cũng không xuống dòng
function enhStats(g, up) {
  const a = gstats(g);
  const b = up ? gstats(g, g.plus + 1) : a;
  return h('div', { class: 'enh-stats' }, STAT_ORDER.filter((k) => a[k] || b[k]).map((k) => h('div', {},
    h('span', {}, STAT_NAMES[k]), h('b', {}, statVal(k, a[k] || 0)), up ? h('b', { class: 'to' }, ` → ${statVal(k, b[k] || 0)}`) : null)));
}

function enhanceTab() {
  const owned = gearList();
  if (!owned.length) return h('p', {}, 'Bạn chưa có món đồ nào để cường hoá.');
  if (!owned.some((g) => g.u === enhSel)) pickEnh((S.equip.weapon || owned[0]).u);
  const sel = findGear(S, enhSel).it;
  const { plus } = sel;
  const strip = pickStrip('up', owned, enhSel, (u) => { if (u !== enhSel) pickEnh(u); });
  const head = h('div', { class: 'enh-head' },
    h('div', { class: 'enh-big' }, gIco(sel, 66)),
    h('div', { class: 'shop-info' },
      h('b', { class: `qn r${sel.q || 0}` }, gname(sel), ' ', plusTag(plus)),
      plus < MAX_ENH ? h('small', { class: 'muted' }, 'Lên ', plusTag(plus + 1), ' được:') : h('small', { class: 'gold' }, 'Đã cường hoá tối đa')));
  const stats = enhStats(sel, plus < MAX_ENH);
  if (plus >= MAX_ENH) {
    return [h('div', {}, strip, h('div', { class: 'enh-panel' }, head, stats)),
      actBar('', h('div', { class: 'ab-line' }, h('span', { class: 'gold' }, 'Món này đã lên hết cấp, chọn món khác ở hàng trên')),
        h('button', { class: 'btn big enh-go', disabled: true }, iconImg('anvil', 20), ` Đã đạt +${MAX_ENH}`))];
  }

  const probe = enhanceCheck(S, enhSel, 1, null, true);
  const grade = probe.grade;
  const full = probe.full;
  const autoPick = () => Array(Math.min(ENH_SLOTS, probe.exact, stonesToFull(S, probe.n) || ENH_SLOTS)).fill(grade);
  if (!enhPick) enhPick = autoPick();
  enhPick = fitPick(S, probe.n, enhPick);
  // Bùa bảo hộ: tự dùng bùa đúng bậc; bùa bậc cao hơn chỉ khi người chơi chạm chọn
  const need = probe.need;
  const exactId = need ? charmOf('protect', need) : null;
  const ownedCharms = need ? usableCharms(S, 'protect', need) : [];
  let charmId = null;
  if (need && enhCharmPick === 'auto') charmId = (S.charms[exactId] || 0) > 0 ? exactId : null;
  else if (need && enhCharmPick && ownedCharms.includes(enhCharmPick)) charmId = enhCharmPick;
  const useCharm = !!charmId;
  const chk = enhanceCheck(S, enhSel, enhPick, charmId);
  const plan = chk.plan || enhPick;
  const worth = planWorth(plan, probe.n);
  const maxed = worth >= full;
  const slots = h('div', { class: 'enh-slots' },
    ...Array.from({ length: ENH_SLOTS }, (_, i) => h('button', {
      class: `enh-slot ${plan[i] ? 'full' : ''} ${plan[i] && plan[i] !== grade ? 'hi' : ''} ${plan[i] && (enhFresh === 'all' || enhFresh === i) ? 'new' : ''}`,
      onclick: () => {
        if (!plan[i]) return toast('Bấm viên đá ở khay bên dưới để cho vào lò');
        enhPick = plan.filter((_, j) => j !== i); haptic('select'); enhanceScreen();
      },
    }, plan[i] ? iconImg(`da${plan[i]}`, 30) : null, plan[i] ? h('small', { class: 'enh-worth' }, `đá ${plan[i]}`) : null)),
    h('button', {
      class: `enh-slot charm ${useCharm ? 'full' : ''} ${need ? '' : 'off'}`,
      onclick: () => {
        if (!need) return toast('Đang ở mốc, xịt không tụt cấp nên không cần bùa');
        if (useCharm) { enhCharmPick = null; haptic('select'); return enhanceScreen(); }
        if ((S.charms[exactId] || 0) > 0) { enhCharmPick = 'auto'; haptic('select'); return enhanceScreen(); }
        if (ownedCharms.length) return toast('Chạm chọn bùa ở hàng bên dưới');
        shopTab = 'charm'; shop();
      },
    }, useCharm
      ? [iconImg(charmId, 30), h('b', {}, charmShort(charmId)), h('small', {}, fmt(CHARMS[charmId].price))]
      : h('small', {}, need ? (ownedCharms.length ? 'Không dùng bùa' : 'Mua bùa') : 'Không cần bùa')));
  // Hàng chọn bùa: không dùng, bùa đúng bậc (có hoặc mua), các bùa bậc cao hơn đang có.
  // Ở mốc không cần bùa thì hàng này vẫn giữ chỗ, để lên cấp qua mốc không làm các phần dưới nhảy.
  const charmRow = need ? h('div', { class: 'charm-pick' },
    h('small', { class: 'muted' }, `Bùa bảo hộ (cần bậc ${CHARMS[exactId].name.replace('Bùa bảo hộ ', '')}):`),
    h('div', { class: 'cp-list' },
      h('button', { class: `cp ${useCharm ? '' : 'on'}`, onclick: () => { enhCharmPick = null; haptic('select'); enhanceScreen(); } }, h('b', {}, 'Không dùng')),
      [exactId, ...ownedCharms.filter((id) => id !== exactId)].map((id) => {
        const n = S.charms[id] || 0;
        return h('button', {
          class: `cp ${id === charmId ? 'on' : ''} ${n ? '' : 'none'} ${id === exactId ? '' : 'hi'}`,
          onclick: () => {
            if (!n) { shopTab = 'charm'; return shop(); }
            enhCharmPick = id === exactId ? 'auto' : id; haptic('select'); enhanceScreen();
          },
        }, iconImg(id, 24), h('span', {}, h('b', {}, charmShort(id)), h('small', {}, n ? `còn ${n} · giá ${fmt(CHARMS[id].price)}` : `Mua ${fmt(CHARMS[id].price)}`)));
      }))) : h('div', { class: 'charm-pick' },
    h('small', { class: 'muted' }, 'Bùa bảo hộ:'),
    h('div', { class: 'cp-list' }, h('div', { class: 'cp-note' }, `Đang ở mốc +${plus}, xịt không tụt cấp nên không cần bùa`)));
  // Khay đá: mọi loại đá dùng được (đúng cấp trở lên) đang có. Bấm một lần là cho đúng một viên vào lò.
  const kinds = Array.from({ length: MAX_STONE - grade + 1 }, (_, i) => grade + i).filter((g) => (S.stones[g] || 0) > 0);
  const tray = kinds.length ? h('div', { class: 'stone-tray' },
    h('small', { class: 'muted' }, 'Bấm viên đá để cho vào lò · bấm viên trong lò để lấy ra'),
    h('div', { class: 'st-list' }, kinds.map((g) => {
      const left = (S.stones[g] || 0) - plan.filter((x) => x === g).length;
      return h('button', {
        class: `st ${g === grade ? '' : 'hi'} ${left > 0 && !maxed && plan.length < ENH_SLOTS ? '' : 'off'}`,
        onclick: () => {
          if (maxed) return toast(`Đã đủ tỉ lệ tối đa ${ENH_RATE[probe.n]}%`);
          if (plan.length >= ENH_SLOTS) return toast(`Lò chỉ chứa ${ENH_SLOTS} viên`);
          if (left <= 0) return toast(`Hết đá ${g}`);
          enhFresh = plan.length; enhPick = [...plan, g]; haptic('select'); enhanceScreen();
        },
      }, iconImg(`da${g}`, 26), h('span', {}, h('b', {}, `Đá ${g}`), h('small', {}, `còn ${fmt(left)}`)));
    }))) : null;
  const empty = !probe.have;
  const higher = plan.some((g) => g !== grade);
  const stoneOut = empty ? h('div', { class: 'stone-out' },
    h('b', { class: 'warn' }, `Hết đá ${grade}`),
    h('small', {}, `Đá ${grade} rơi ở ${stoneWhere(grade)}${grade > 1 ? `, hoặc hợp từ đá ${grade - 1}` : ''}.`),
    h('button', { class: 'btn small', onclick: () => { enhTab = 'stone'; enhanceScreen(); } }, iconImg(`da${grade}`, 18), ' Túi đá')) : null;
  const auto = autoPick();
  const ctrl = h('div', { class: 'enh-ctrl' },
    h('button', { class: 'btn tiny', disabled: !auto.length || auto.join() === plan.join(), onclick: () => { enhFresh = 'all'; enhPick = auto; haptic('select'); enhanceScreen(); } }, `Đặt đủ đá ${grade}`),
    h('button', { class: 'btn tiny', disabled: !plan.length, onclick: () => { enhPick = []; haptic('select'); enhanceScreen(); } }, 'Bỏ hết'));
  // Phần chữ dài ngắn thất thường để cuối cùng, dưới mọi nút bấm
  const info = h('div', { class: 'enh-info' },
    h('div', {}, h('span', { class: 'muted' }, 'Sẽ dùng'), h('b', { class: higher ? 'warn' : '' }, plan.length ? stoneUseText(plan) + (higher ? ` (bằng ${worth} đá ${grade})` : '') : 'chưa đặt đá')),
    h('div', {}, h('span', { class: 'muted' }, 'Bùa'), h('b', {}, useCharm ? `1 ${CHARMS[charmId].name}` : 'không dùng')),
    h('small', { class: 'muted' }, `Tối đa ${ENH_RATE[probe.n]}% khi đủ ${full} viên đá ${grade}.${grade < MAX_STONE ? ` Đá cao hơn tính gấp đôi mỗi cấp: 1 đá ${grade + 1} bằng 2 đá ${grade}${grade + 2 <= MAX_STONE ? `, 1 đá ${grade + 2} bằng 4 đá ${grade}` : ''}…` : ''}`));
  const failText = need ? (useCharm ? `Xịt: bùa giữ +${plus}` : `Xịt: tụt về +${probe.fall}`) : `Xịt: vẫn giữ +${plus}`;
  const go = h('button', {
    class: 'btn primary big enh-go', disabled: !chk.ok,
    onclick: () => {
      if (barHeld()) return;
      const r = enhance(S, enhSel, plan, charmId, rng);
      if (!r.ok) return toast(r.reason);
      persist();
      haptic(r.success ? 'success' : 'error');
      enhPick = null; // lần sau lại tự đặt đá đúng cấp; đá cấp cao phải bấm chọn lại
      enhCharmPick = 'auto';
      enhanceScreen(r);
    },
  }, iconImg('anvil', 20), ` Cường hoá lên +${probe.n}`);
  return [
    h('div', {}, strip, h('div', { class: 'enh-panel' }, head, stats, slots, ctrl, stoneOut || tray, charmRow, info)),
    actBar('', h('div', { class: 'ab-line' },
      h('span', {}, 'Tỉ lệ ', h('b', { class: 'enh-rate' }, `${+chk.chance.toFixed(1)}%`)),
      h('span', {}, iconImg('coin', 14), ` ${fmt(probe.coins)}`),
      h('small', { class: !chk.ok || (need && !useCharm) ? 'warn' : 'muted' }, chk.ok ? failText : chk.reason)), go),
  ];
}
// Hiệu ứng sau khi quay: thành công thì loé sáng theo màu cấp mới, xịt thì khói xám
function playEnhFx(r) {
  const panel = app.querySelector('.enh-panel');
  if (!panel) return;
  const tier = glowTier(r.success ? r.to : r.from);
  const text = r.success ? `Thành công! +${r.to}` : r.kept ? `Xịt! Bùa giữ +${r.to}` : r.to < r.from ? `Xịt! Về +${r.to}` : `Xịt! Vẫn +${r.to}`;
  const fx = h('div', { class: `enh-fx ${r.success ? 'win' : 'lose'} g${tier}` },
    h('div', { class: 'enh-burst' }),
    ...Array.from({ length: r.success ? 14 : 8 }, (_, i) => h('i', { style: `--a:${(i / (r.success ? 14 : 8)) * 360}deg;--d:${0.6 + (i % 3) * 0.15}s` })),
    h('b', {}, text));
  // chỉ phủ phần khung đang nhìn thấy (giữa thanh trên và nút ghim), để dòng chữ kết quả không bị khuất
  const r0 = panel.getBoundingClientRect();
  const top = Math.max(r0.top, app.querySelector('.topbar').getBoundingClientRect().bottom);
  const bot = Math.min(r0.bottom, app.querySelector('.act-bar').getBoundingClientRect().top);
  if (bot - top > 60) { fx.style.top = `${top - r0.top}px`; fx.style.bottom = `${r0.bottom - bot}px`; }
  panel.appendChild(fx);
  setTimeout(() => fx.remove(), 1700);
}

// ---------- Tẩy luyện ----------
// Quay lại các dòng phụ của một món. Trả giá trước, xem dòng mới rồi mới chọn lấy hay giữ dòng cũ.
let rrSel = null;
let rrLocks = new Set(); // vị trí các dòng giữ nguyên
let rrNew = null;        // { u, lines }: dòng vừa quay ra, chờ chọn
function rerollTab() {
  const owned = gearList().filter((g) => g.st.length > 1);
  if (!owned.length) return h('p', { class: 'muted' }, 'Tẩy luyện quay lại các dòng phụ của trang bị. Bạn chưa có món nào có dòng phụ (đồ từ cấp 30 trở lên).');
  if (!owned.some((g) => g.u === rrSel)) { rrSel = (owned.find((g) => findGear(S, g.u).slot) || owned[0]).u; rrLocks = new Set(); }
  if (rrNew && rrNew.u !== rrSel) rrNew = null;
  const g = findGear(S, rrSel).it;
  const c = rerollCheck(S, rrSel, [...rrLocks]);
  const lineTxt = (gear, i) => { const l = gearLines(gear, S.classId, 0)[i]; return { name: STAT_NAMES[l.key], v: `+${statVal(l.key, l.v)}`, max: l.v >= l.hi, dead: l.key in ATTRS && !CLASSES[S.classId].per[l.key] }; };
  const cell = (x) => [h('span', {}, x.name), h('b', { class: x.max ? 'gold' : '' }, x.v)];
  const fresh = rrNew ? { ...g, st: rrNew.lines } : null;
  const rows = g.st.map((_, i) => {
    const a = lineTxt(g, i);
    const b = fresh ? lineTxt(fresh, i) : null;
    const on = rrLocks.has(i);
    return h('div', { class: `rr-row ${i ? '' : 'main'} ${on ? 'locked' : ''}` },
      i ? h('button', { class: `rr-lock ${on ? 'on' : ''}`, 'aria-label': on ? 'Bỏ khoá dòng này' : 'Khoá dòng này', disabled: !!fresh, onclick: () => {
        if (on) rrLocks.delete(i); else rrLocks.add(i);
        haptic('select'); enhanceScreen();
      } }, on ? '🔒' : '🔓') : h('span', { class: 'rr-lock' }, '★'),
      h('div', { class: `rr-cell ${a.dead ? 'dead' : ''}` }, cell(a)),
      b ? h('div', { class: `rr-cell new ${b.dead ? 'dead' : ''} ${i && !on ? '' : 'same'}` }, cell(b))
        : h('div', { class: 'rr-cell new wait' }, i && !on ? '?' : 'giữ nguyên'));
  });
  const p0 = powerWithLines(S, rrSel, g.st);
  const p1 = fresh ? powerWithLines(S, rrSel, fresh.st) : p0;
  const need = (ico, have, n) => h('span', { class: `need ${have >= n ? '' : 'short'}` }, iconImg(ico, 18), ` ${fmt(have)}/${fmt(n)}`);
  const cost = h('div', { class: 'rr-cost' }, need('coin', S.coins, c.coins), need(`da${c.grade}`, c.have, c.stones), c.tinh ? need('ma_tinh', c.haveTinh, c.tinh) : null);
  const roll = () => {
    if (barHeld()) return;
    const r = reroll(S, rrSel, [...rrLocks], rng);
    if (!r.ok) return toast(r.reason);
    rrNew = { u: rrSel, lines: r.lines };
    if (powerWithLines(S, rrSel, r.lines) > p0) holdBar(); // ra dòng mạnh hơn: chạm liền tay không làm mất
    persist(); haptic('medium'); enhanceScreen();
  };
  const take = () => { rerollTake(S, rrSel, rrNew.lines); rrNew = null; persist(); haptic('success'); toast('Đã lấy dòng mới'); enhanceScreen(); };
  return [h('div', {},
    h('p', { class: 'muted small' }, 'Quay lại các dòng phụ. Khoá dòng nào thì giữ dòng đó, khoá càng nhiều càng đắt. Dòng chính không đổi.'),
    pickStrip('reroll', owned, rrSel, (u) => { rrSel = u; rrLocks = new Set(); rrNew = null; }),
    h('div', { class: 'enh-panel' },
      h('div', { class: 'enh-head' }, h('div', { class: 'enh-big' }, gIco(g, 66)),
        h('div', { class: 'shop-info' }, h('b', { class: `qn r${g.q || 0}` }, gname(g), ' ', plusTag(g.plus)),
          h('small', { class: 'muted' }, `${SLOT_NAMES[ITEMS[g.id].slot]} · cấp ${ITEMS[g.id].level}${findGear(S, rrSel).slot ? ' · đang mặc' : ''}`))),
      h('div', { class: 'rr-row head' }, h('span'), h('small', {}, 'Dòng đang có'), h('small', {}, 'Dòng mới')),
      rows,
      h('div', { class: `gi-power ${p1 > p0 ? 'up' : p1 < p0 ? 'down' : ''}` }, iconImg('luc_chien', 16), ` Lực chiến khi mặc ${fmt(p0)}`, fresh ? [' → ', h('b', {}, fmt(p1))] : null))),
  actBar('two',
    h('div', { class: 'ab-line' }, cost, c.ok ? null : h('small', { class: 'warn' }, c.reason)),
    h('div', { class: 'rr-btns' },
      h('button', { class: 'btn', disabled: !fresh, onclick: () => { rrNew = null; haptic('select'); enhanceScreen(); } }, 'Giữ dòng cũ'),
      h('button', { class: `btn ${fresh && p1 > p0 ? 'primary' : ''}`, disabled: !fresh, onclick: take }, 'Lấy dòng mới')),
    h('button', { class: `btn big ${fresh && p1 > p0 ? '' : 'primary'} enh-go`, disabled: !c.ok, onclick: roll }, iconImg('tay_luyen', 22), fresh ? ' Bỏ dòng mới, tẩy lại' : ' Tẩy luyện'))];
}

// ---------- Chế tạo ----------
// Chọn ô đồ, chọn bậc; mỗi ô một công thức hai nguyên liệu. Phẩm ngẫu nhiên, Sử thi và Thần có thể thuộc bộ.
const pctTxt = (x) => `${+x.toFixed(1)}%`;
function craftTab() {
  const wearT = GEAR_LEVELS.filter((L) => L <= S.level).length - 1;
  const maxT = Math.min(isTerritoryUnlocked(S, HARD_FROM) || S.tinh ? GEAR_LEVELS.length - 1 : TOP_TIER, Math.max(1, wearT + 1)); // hai bậc cuối chỉ hiện khi đã tới Ác mộng
  const strip = h('div', { class: 'slot-strip' }, SLOTS.map((k) => h('button', {
    class: `slot-pick ${k === craftSlot ? 'on' : ''}`, onclick: () => { craftSlot = k; haptic('select'); enhanceScreen(); },
  }, iconImg(itemIcon(`${k}_1`), 26), h('small', {}, SLOT_NAMES[k]))));
  const [a, b] = RECIPES[craftSlot];
  const rows = [];
  for (let t = 1; t <= maxT; t++) {
    const id = `${craftSlot}_${t}`;
    const it = ITEMS[id];
    const c = craftCheck(S, craftSlot, t);
    const need = (k, i) => h('span', { class: `need ${c.have[i] >= c.n ? '' : 'short'}` }, iconImg(`mat_${k}`, 16), ` ${c.have[i]}/${c.n}`);
    rows.push(h('div', { class: `shop-row craft-row ${S.level < it.level ? 'locked' : ''}` },
      itemIco(id, 0, 44, 0),
      h('div', { class: 'shop-info' },
        h('b', {}, `${SLOT_NAMES[craftSlot]} cấp ${it.level}`, S.level < it.level ? h('small', { class: 'warn' }, ` · cần cấp ${it.level} mới mặc`) : null),
        rangeLine(id),
        h('small', { class: 'needs' }, need(a, 0), need(b, 1), c.tinh ? h('span', { class: `need ${c.haveTinh >= c.tinh ? '' : 'short'}` }, iconImg('ma_tinh', 16), ` ${c.haveTinh}/${c.tinh}`) : null, h('span', { class: `need ${S.coins >= c.coins ? '' : 'short'}` }, iconImg('coin', 14), ` ${fmt(c.coins)}`))),
      h('div', { class: 'shop-actions' }, h('button', { class: 'btn primary', disabled: !c.ok, onclick: () => doCraft(craftSlot, t) }, 'Chế tạo'))));
  }
  const odds = RARITY.map((r, q) => h('span', { class: `rtag r${q}` }, `${r.name} ${CRAFT_ODDS[q]}%`));
  return h('div', {},
    h('div', { class: 'craft-odds' }, h('small', { class: 'muted' }, 'Tỉ lệ phẩm:'), odds),
    h('small', { class: 'muted craft-note' }, `Đồ Sử thi có ${pctTxt(SET_ODDS[2] * 100)}, đồ Thần có ${pctTxt(SET_ODDS[3] * 100)} cơ hội thuộc một bộ trang bị. Bộ chỉ có khi chế tạo, quái không rơi.`,
      ' ', h('button', { class: 'btn tiny ghost', onclick: setsModal }, 'Xem các bộ')),
    strip,
    h('p', { class: 'muted small' }, `Công thức ${SLOT_NAMES[craftSlot]}: ${MATS[a]} + ${MATS[b]}. Đồ cấp 10 dùng nguyên liệu cấp 1, cấp 20 dùng cấp 2… Nguyên liệu rơi khi đánh quái ở Giang hồ.${maxT > TOP_TIER ? ` Đồ cấp 110, 120 cần thêm ${MA_TINH}, chỉ rơi ở Ác mộng.` : ''}`),
    h('div', { class: 'shop-list' }, rows));
}
function setsModal() {
  const cnt = setCounts(S);
  modal({
    title: 'Bộ trang bị',
    body: h('div', { class: 'sets-list' },
      h('p', { class: 'muted small' }, 'Mặc đủ 4 món cùng bộ mở dòng ẩn thứ nhất, đủ 6 món mở thêm dòng thứ hai. Món khác cấp vẫn tính chung bộ.'),
      SET_KEYS.map((k) => setBlock(k, cnt[k] || 0))),
    buttons: [{ label: 'Đóng', value: null }], dismissable: true,
  });
}
function setBlock(k, n) {
  const st = SETS[k];
  return h('div', { class: 'set-block' },
    h('b', { class: 'set-name' }, `Bộ ${st.name}`, h('small', { class: 'muted' }, ` (${n}/6)`)),
    h('div', { class: `set-line ${n >= 4 ? 'on' : ''}` }, h('span', {}, '4 món'), setLineText(st.four)),
    h('div', { class: `set-line ${n >= 6 ? 'on' : ''}` }, h('span', {}, '6 món'), setLineText(st.six)));
}
// again: bấm "Chế tiếp" ngay trong bảng kết quả, bảng mới hiện đúng chỗ bảng cũ nên chạm một điểm là chế liên tục được
async function doCraft(slot, t, again = false) {
  const r = craft(S, slot, t, rng);
  if (!r.ok) return toast(r.reason);
  persist();
  const g = r.gear;
  haptic(g.q >= 2 ? 'success' : 'medium');
  enhanceScreen();
  const it = ITEMS[g.id];
  const better = S.level >= it.level && powerIfEquipped(S, g.u) > heroPower(S); // mặc vào thì Lực chiến tăng
  const body = h('div', { class: `craft-reveal r${g.q}` },
    h('div', { class: 'cr-burst' }), ...Array.from({ length: 12 }, (_, i) => h('i', { style: `--a:${i * 30}deg` })),
    h('div', { class: 'cr-ico' }, gIco(g, 64)),
    h('b', { class: `qn r${g.q}` }, gname(g)),
    h('div', {}, rarityTag(g.q), ' ', h('small', { class: 'muted' }, `${SLOT_NAMES[it.slot]} · cấp ${it.level}`)),
    h('div', { class: `cr-set ${g.set ? '' : 'none'}` }, g.set ? `Thuộc bộ ${SETS[g.set].name}!` : 'Không thuộc bộ nào'), // luôn có dòng này để bảng không cao thấp thất thường
    gearLineRows(g));
  const buttons = [{ label: 'Đóng', value: null }];
  if (S.level >= it.level) buttons.push({ label: 'Mặc', kind: better ? 'primary' : '', value: 'on' });
  buttons.push({ label: 'Chế tiếp', kind: better ? '' : 'primary', value: 'more', disabled: !craftCheck(S, slot, t).ok });
  const v = await modal({ cls: `craft-modal ${again ? 'again' : ''}`, title: g.q >= 2 ? (g.set ? 'Ra đồ bộ!' : 'Đồ quý!') : 'Chế tạo xong', body, buttons, dismissable: true });
  if (v === 'more') return doCraft(slot, t, true);
  if (v === 'on') { const e = equipItem(S, g.u); if (!e.ok) return toast(e.reason); persist(); toast(`Đã mặc ${gname(g)}`); enhanceScreen(); }
}
function stoneBag() {
  const rows = [];
  for (let g = 1; g <= MAX_STONE; g++) {
    const n = S.stones[g] || 0;
    const where = stoneWhere(g);
    const can = Math.min(Math.floor(n / MERGE_N), Math.floor(S.coins / mergeCoins(g)));
    const doMerge = (times) => {
      const r = mergeStones(S, g, times, rng);
      if (!r.ok) return toast(r.reason);
      persist();
      haptic(r.made ? 'success' : 'error');
      toast(r.tries === 1 ? (r.made ? `Thành công! +1 đá ${g + 1}` : `Xịt! Mất ${MERGE_N} viên đá ${g}`)
        : `Hợp ${r.tries} lần: được ${r.made} viên đá ${g + 1}${r.failed ? `, xịt ${r.failed} lần` : ''}`);
      enhanceScreen();
    };
    rows.push(h('div', { class: `shop-row ${n ? '' : 'locked'}` },
      h('div', { class: 'item-ico' }, iconImg(`da${g}`, 42)),
      h('div', { class: 'shop-info' },
        h('b', {}, `Đá ${g}`, h('small', { class: 'muted' }, ` · có ${fmt(n)} viên`)),
        h('small', { class: 'muted' }, g < MAX_STONE ? `Dùng để lên +${g}. Rơi ở ${where}` : `Dùng để lên +10 đến +20. Rơi ở ${where}`)),
      g < MAX_STONE ? h('div', { class: 'shop-actions col' },
        h('small', { class: 'muted cost' }, `${MERGE_N} viên + `, iconImg('coin', 12), mergeCoins(g), ` · ${MERGE_RATE[g]}%`),
        h('div', { class: 'shop-actions' },
          h('button', { class: 'btn tiny mg1', disabled: can < 1, onclick: () => doMerge(1) }, `Hợp 1`),
          h('button', { class: 'btn tiny primary mgn', disabled: can < 2, onclick: () => doMerge(can) }, `Hợp ${can > 1 ? can : ''}`.trim()))) : null));
  }
  return h('div', {},
    h('div', { class: 'banner-art' }, iconImg('da10', 34), h('p', {}, `Đá rơi khi hạ địch: lâu la ít, đầu lĩnh khá, trùm mỗi vùng nhiều nhất. Vùng càng xa đá càng cao, tối đa đá 10. Hợp ${MERGE_N} viên cùng cấp được 1 viên cấp trên, có tỉ lệ xịt (xịt thì mất cả ${MERGE_N} viên).`)),
    h('div', { class: 'shop-list' }, rows));
}

function moveTab() {
  const owned = gearList();
  const sources = owned.filter((g) => g.plus > 0);
  if (!sources.length) return h('p', { class: 'muted' }, 'Chưa có món nào đã cường hoá để chuyển cấp.');
  if (!sources.some((g) => g.u === moveFrom)) moveFrom = sources[0].u;
  const from = findGear(S, moveFrom).it;
  const targets = owned.filter((g) => g.u !== moveFrom && ITEMS[g.id].slot === ITEMS[from.id].slot && g.plus < from.plus);
  if (!targets.some((g) => g.u === moveTo)) moveTo = targets[0] ? targets[0].u : null;
  const to = moveTo != null ? findGear(S, moveTo).it : null;
  const chk = to ? transferCheck(S, moveFrom, moveTo, movePick) : { ok: false, reason: 'Chưa có món cùng loại cấp thấp hơn để nhận' };
  // Bùa chuyển cấp: tự dùng bùa đúng bậc; bùa bậc cao hơn (rất đắt) chỉ dùng khi chạm chọn
  const tier = transferTier(from.plus);
  const exactId = charmOf('transfer', tier);
  const higher = usableCharms(S, 'transfer', tier).filter((id) => id !== exactId);
  const pickRow = to ? h('div', { class: 'charm-pick' },
    h('small', { class: 'muted' }, higher.length ? `Bùa cần: ${CHARMS[exactId].name}. Bùa bậc cao hơn chỉ dùng khi bạn chọn:` : `Bùa cần: ${CHARMS[exactId].name}${S.charms[exactId] ? '' : ' (chạm để mua ở chợ)'}`),
    h('div', { class: 'cp-list' }, [exactId, ...higher].map((id) => {
      const n = S.charms[id] || 0;
      return h('button', {
        class: `cp ${chk.ok && chk.charm === id ? 'on' : ''} ${n ? '' : 'none'} ${id === exactId ? '' : 'hi'}`,
        onclick: () => { if (!n) { shopTab = 'charm'; return shop(); } movePick = id === exactId ? null : id; haptic('select'); enhanceScreen(); },
      }, iconImg(id, 24), h('span', {}, h('b', {}, charmShort(id)), h('small', {}, n ? `còn ${n} · giá ${fmt(CHARMS[id].price)}` : `Mua ${fmt(CHARMS[id].price)}`)));
    }))) : null;
  return [h('div', {},
    h('p', { class: 'muted small' }, 'Chuyển toàn bộ cấp cường hoá sang món cùng loại có cấp thấp hơn. Món cũ về +0. Cần bùa chuyển cấp mua ở chợ: Sơ (tới +8), Trung (tới +14), Thượng (tới +20).'),
    h('div', { class: 'label' }, 'Chuyển từ'), pickStrip('from', sources, moveFrom, (u) => { moveFrom = u; moveTo = null; movePick = null; }),
    h('div', { class: 'label' }, 'Sang'), targets.length ? pickStrip('to', targets, moveTo, (u) => { moveTo = u; }) : h('p', { class: 'muted small' }, 'Không có món cùng loại cấp thấp hơn.'),
    to ? h('div', { class: 'enh-panel' },
      h('p', {}, gname(from), ' ', plusTag(from.plus), ' → ', gname(to), ' ', plusTag(from.plus)),
      pickRow) : null),
  actBar('',
      h('div', { class: 'ab-line' }, chk.ok ? h('small', { class: 'muted' }, `Dùng 1 ${CHARMS[chk.charm].name} (giá ${fmt(CHARMS[chk.charm].price)} bạc · đang có ${S.charms[chk.charm]})`) : h('small', { class: 'warn' }, chk.reason)),
      h('button', {
        class: 'btn primary big enh-go', disabled: !chk.ok,
        onclick: async () => {
          const r = transferEnh(S, moveFrom, moveTo, movePick);
          if (!r.ok) return toast(r.reason);
          movePick = null;
          persist(); haptic('success'); toast(`${gname(to)} đã lên +${r.plus}`);
          pickEnh(moveTo); enhTab = 'up'; holdBar(); enhanceScreen();
        },
      }, 'Chuyển cấp'))];
}

// ---------- Nhân vật ----------
// Khung "Bản thân": trái là nhân vật với 6 ô đồ, phải là túi đồ / chỉ số / kỹ năng
let charTab = 'bag';
const LEFT_SLOTS = ['hat', 'armor', 'shoes'];
const RIGHT_SLOTS = ['weapon', 'ring', 'necklace'];
const FX_WORD = { atk: 'công', def: 'thủ', hp: 'sinh lực', acc: 'chính xác', eva: 'né', crit: 'chí mạng' };
const plusMark = (plus) => (plus ? h('span', { class: `cell-plus g${glowTier(plus)}` }, `+${plus}`) : null);

function character(keep = false) {
  const y = window.scrollY;
  const c = CLASSES[S.classId];
  const t = totalStats(S);
  const slotCell = (slot) => {
    const g = S.equip[slot];
    return h('button', {
      class: `eq-slot ${g ? '' : 'empty'}`,
      onclick: () => { haptic('select'); if (g) gearInfo(g.u); else toast(`${SLOT_NAMES[slot]}: chưa mặc. Chọn đồ trong túi để mặc.`); },
    }, h('span', { class: 'eq-box' }, g ? gIco(g, 38) : h('div', { class: 'item-ico' }, iconImg(itemIcon(`${slot}_0`), 32, 'ic dim')), g ? plusMark(g.plus) : null, g?.set ? h('span', { class: 'cell-set' }, SETS[g.set].name) : null),
    h('small', {}, SLOT_NAMES[slot]));
  };
  // Thanh kinh nghiệm: qua cấp 100 vẫn lên tiếp (cần nhiều kinh nghiệm hơn hẳn), chỉ dừng ở cấp HERO_MAX_LEVEL
  const xpp = xpProgress(S);
  const xpPct = xpp.pct;
  const bar = (cls, ico, text, p) => h('div', { class: `cv-bar ${cls}` }, iconImg(ico, 16), h('div', { class: 'cv-track' }, h('i', { style: `width:${p}%` }), h('span', {}, text)));
  const left = h('div', { class: 'cv-panel cv-hero' },
    h('div', { class: 'cv-name' }, elemTag(c.element), h('b', {}, S.name), h('span', { class: 'cv-lv' }, `Cấp ${S.level}`)),
    h('div', { class: 'cv-power' }, iconImg('luc_chien', 18), h('span', {}, 'Lực chiến'), h('b', {}, fmt(heroPower(S)))),
    h('div', { class: 'cv-doll' },
      h('div', { class: 'cv-col' }, LEFT_SLOTS.map(slotCell)),
      h('div', { class: `cv-figure e-${c.element}` }, heroDoll(c.element), petBeside(46), hatButton()),
      h('div', { class: 'cv-col' }, RIGHT_SLOTS.map(slotCell))),
    bar('hp', 'heart', fmt(t.hp), 100),
    bar('xp', 'star', xpp.max ? 'Cấp tối đa' : S.level >= MAX_LEVEL ? `${fmt(S.xp)}/${fmt(xpp.need)}` : `${xpPct.toFixed(1)}%`, xpPct),
    h('div', { class: 'cv-money' }, iconImg('coin', 16), h('b', {}, fmt(S.coins)), iconImg('da1', 16), h('b', {}, fmt(totalStones(S)))));
  const pts = pointsLeft(S);
  const dots = { stats: pts, skill: talentsOpen(S), pet: canHatch(S) ? eggCount(S) || (S.pet.on ? 0 : 1) : 0 };
  const tabs = [['bag', 'Trang bị'], ['stats', 'Chỉ số'], ['skill', 'Kỹ năng'], ['pet', 'Linh thú']];
  const body = charTab === 'stats' ? statsPanel() : charTab === 'skill' ? skillPanel() : charTab === 'pet' ? petPanel(petCtx()) : bagPanel();
  const right = h('div', { class: 'cv-panel cv-side' },
    h('div', { class: 'tabs' }, tabs.map(([k, label]) => h('button', {
      class: `tab ${k === charTab ? 'on' : ''}`, onclick: () => { charTab = k; haptic('select'); character(true); },
    }, label, dots[k] ? h('span', { class: 'tab-badge' }, String(dots[k])) : null))),
    body);
  screen('Nhân vật', hub, h('div', { class: 'cv' }, left, right));
  stayAt(keep ? y : 0);
}

// Túi đồ: trang bị chưa mặc, thuốc, Tẩy Tủy Đan, trứng và đồ nuôi linh thú, nguyên liệu, đá, bùa
function bagEntries() {
  const out = S.gear.map((g) => ({ kind: 'gear', g }));
  for (const id of ['thuoc', 'ruou']) if (S.consumables[id] > 0) out.push({ kind: 'use', id, n: S.consumables[id] });
  for (const [id, n] of Object.entries(S.items)) if (n > 0) out.push({ kind: 'misc', id, n });
  if (S.tinh > 0) out.push({ kind: 'tinh', n: S.tinh });
  for (const k of EGG_KEYS) if (S.pet.egg[k] > 0) out.push({ kind: 'pet', id: `trung_${k}`, egg: k, n: S.pet.egg[k] });
  if (S.pet.dan > 0) out.push({ kind: 'pet', id: 'dan_thu', n: S.pet.dan });
  if (S.pet.hon > 0) out.push({ kind: 'pet', id: 'thu_hon', n: S.pet.hon });
  for (let gr = MAT_GRADES; gr >= 1; gr--) for (const k of MAT_KEYS) if (S.mats[k][gr] > 0) out.push({ kind: 'mat', k, grade: gr, n: S.mats[k][gr] });
  for (let gr = 1; gr <= MAX_STONE; gr++) if (S.stones[gr] > 0) out.push({ kind: 'stone', grade: gr, n: S.stones[gr] });
  for (const [id, n] of Object.entries(S.charms)) if (n > 0) out.push({ kind: 'charm', id, n });
  return out;
}
// Lọc túi: Tất cả / Trang bị / Nguyên liệu / Đá & Bùa
let bagFilter = 'all';
const BAG_FILTERS = [['all', 'Tất cả'], ['gear', 'Trang bị'], ['mat', 'Nguyên liệu'], ['stone', 'Đá & Bùa']];
const bagShow = (e) => bagFilter === 'all' || (bagFilter === 'gear' ? e.kind === 'gear' : bagFilter === 'mat' ? e.kind === 'mat' || e.kind === 'tinh' || e.kind === 'pet' : e.kind === 'stone' || e.kind === 'charm');
let bagCells = new Map(); // ô trang bị đã dựng (u → { sig, el }), dùng lại khi món không đổi
function bagPanel() {
  const kept = bagCells;
  bagCells = new Map();
  const p0 = heroPower(S);
  const cells = bagEntries().filter(bagShow).map((e) => {
    if (e.kind === 'gear') {
      const it = ITEMS[e.g.id];
      // ▲ xanh: mặc món này thì Lực chiến tăng
      const up = S.level >= it.level && powerIfEquipped(S, e.g.u) > p0;
      const sig = `${e.g.id}|${e.g.plus}|${e.g.q}|${e.g.set || ''}|${e.g.lock ? 1 : 0}|${up ? 1 : 0}|${S.level < it.level ? 1 : 0}`;
      const was = kept.get(e.g.u);
      if (was && was.sig === sig && was.el.isConnected) { bagCells.set(e.g.u, was); return was.el; }
      const el = h('button', { class: `bag-cell ${S.level < it.level ? 'locked' : ''}`, onclick: () => { haptic('select'); gearInfo(e.g.u); } },
        gIco(e.g, 34), plusMark(e.g.plus), h('span', { class: 'cell-lv' }, `Lv${it.level}`), e.g.set ? h('span', { class: `cell-setdot ${e.g.lock ? 'shift' : ''}` }) : null,
        up ? h('span', { class: 'cell-up', title: 'Mặc vào tăng Lực chiến' }, '▲') : null,
        e.g.lock ? h('span', { class: 'cell-lock', title: 'Đã khoá' }, '🔒') : null);
      bagCells.set(e.g.u, { sig, el });
      return el;
    }
    if (e.kind === 'mat') {
      return h('button', { class: 'bag-cell', onclick: () => { haptic('select'); stackInfo(e); } },
        matIco(e.k, 34), h('span', { class: 'cell-grade' }, `C${e.grade}`), h('span', { class: 'cell-n' }, fmt(e.n)));
    }
    const ico = e.kind === 'stone' ? h('div', { class: 'item-ico' }, iconImg(`da${e.grade}`, 34))
      : e.kind === 'tinh' ? h('div', { class: 'item-ico mat' }, iconImg('ma_tinh', 34))
      : e.kind === 'pet' ? h('div', { class: `item-ico ${e.egg === 'than' ? 'r3' : 'mat'}` }, iconImg(e.id, 34))
      : e.kind === 'charm' ? h('div', { class: 'item-ico charm' }, iconImg(e.id, 34)) : itemIco(e.id, 0, 34);
    return h('button', { class: 'bag-cell', onclick: () => { haptic('select'); stackInfo(e); } }, ico, h('span', { class: 'cell-n' }, fmt(e.n)));
  });
  const total = Math.max(bagFilter === 'all' ? 30 : 12, Math.ceil((cells.length + 1) / 6) * 6);
  while (cells.length < total) cells.push(h('div', { class: 'bag-cell empty' }));
  const chips = h('div', { class: 'bag-filter' }, BAG_FILTERS.map(([k, label]) => h('button', {
    class: `bf ${k === bagFilter ? 'on' : ''}`, onclick: () => { bagFilter = k; haptic('select'); character(true); },
  }, label)));
  // Dọn túi: đồ thừa (kém hơn đồ đang mặc cùng ô, +0, không thuộc bộ, chưa khoá); không hỏi lại, có nút Hoàn tác
  const junk = junkGear(S);
  const clean = (mode) => {
    const r = removeGear(S, junk.map((g) => g.u), mode);
    if (!r.ok) return toast(r.reason);
    persist(); haptic('success');
    const parts = [];
    if (r.dis.length) parts.push(`phân rã ${r.dis.length} món (+${r.mats.reduce((a, m) => a + m.n, 0)} nguyên liệu)`);
    if (r.sold.length) parts.push(`bán ${r.sold.length} món${mode === 'dis' ? ' cấp 1' : ''} (+${fmt(r.coins)} bạc)`);
    const msg = parts.join(', ');
    character(true);
    undoToast(msg.charAt(0).toUpperCase() + msg.slice(1), () => undoRemove(S, r.undo), () => character(true));
  };
  const cleanBox = bagFilter === 'all' || bagFilter === 'gear' ? h('div', { class: 'bag-clean' },
    h('div', { class: 'bc-txt' }, h('b', {}, 'Dọn túi'), h('small', { class: 'muted' }, junk.length
      ? `${junk.length} món thừa: kém hơn đồ đang mặc cùng ô, chưa cường hoá, không thuộc bộ, chưa khoá`
      : 'Không có đồ thừa. Đồ thừa là món kém hơn đồ đang mặc cùng ô, chưa cường hoá, không thuộc bộ, chưa khoá.')),
    h('div', { class: 'bc-btns' },
      h('button', { class: 'btn small', disabled: !junk.length, onclick: () => clean('sell') }, 'Bán đồ thừa'),
      h('button', { class: 'btn small', disabled: !junk.length, onclick: () => clean('dis') }, 'Phân rã đồ thừa'))) : null;
  // Nguyên liệu cấp thấp: chọn dọn tới cấp nào, rồi bán lấy bạc hoặc luyện Linh Đan; có nút Hoàn tác
  const matBox = bagFilter === 'all' || bagFilter === 'mat' ? matCleanBox() : null;
  return h('div', {},
    chips,
    h('div', { class: 'bag-blocks' }, Array.from({ length: Math.ceil(cells.length / 24) }, (_, i) => h('div', { class: 'bag-grid' }, cells.slice(i * 24, i * 24 + 24)))),
    h('div', { class: 'bag-foot' },
      h('small', { class: 'muted' }, `${S.gear.length} món đồ · ${fmt(totalMats(S))} nguyên liệu`),
      h('button', { class: 'btn tiny', onclick: () => { sortBag(); persist(); haptic('select'); character(true); } }, 'Sắp xếp')),
    cleanBox, matBox);
}
let matCut = 0; // dọn nguyên liệu từ cấp 1 tới cấp này; 0: theo cấp nhân vật
function dropMats(list, mode) {
  const r = removeMats(S, list, mode);
  if (!r.ok) { toast(r.reason); return false; }
  persist(); haptic('success');
  character(true);
  undoToast(mode === 'sell' ? `Bán ${fmt(r.n)} nguyên liệu (+${fmt(r.coins)} bạc)` : `Luyện ${fmt(r.n)} nguyên liệu (+${fmt(r.dan)} Linh Đan)`, () => undoMats(S, r.undo), () => character(true));
  return true;
}
function matCleanBox() {
  const old = oldMatGrade(S);
  const cut = matCut || Math.max(1, old);
  const list = matsUpTo(S, cut);
  const w = matsWorth(list);
  const step = (d) => h('button', { class: 'btn tiny', disabled: cut + d < 1 || cut + d > MAT_GRADES, 'aria-label': d < 0 ? 'Bớt một cấp' : 'Thêm một cấp', onclick: () => { matCut = cut + d; haptic('select'); character(true); } }, d < 0 ? '−' : '+');
  return h('div', { class: 'bag-clean' },
    h('div', { class: 'bc-txt' }, h('b', {}, 'Dọn nguyên liệu'),
      h('div', { class: 'bc-cut' }, h('span', {}, 'Từ cấp 1 đến cấp'), step(-1), h('b', {}, String(cut)), step(1)),
      h('small', { class: 'muted' }, w.n ? `${fmt(w.n)} viên. ` : 'Không có viên nào trong khoảng này. ',
        cut <= old ? 'Các cấp này không còn dùng cho đồ vừa cấp bạn.' : h('span', { class: 'warn-txt' }, `Cấp ${Math.max(1, old + 1)} trở lên vẫn dùng để chế đồ vừa cấp bạn.`))),
    h('div', { class: 'bc-btns' },
      h('button', { class: 'btn small', disabled: !w.n, onclick: () => dropMats(list, 'sell') }, 'Bán', w.n ? [' ', iconImg('coin', 14), ` ${fmt(w.coins)}`] : null),
      h('button', { class: 'btn small', disabled: !w.dan, onclick: () => dropMats(list, 'dan') }, 'Luyện', w.dan ? [' ', iconImg('dan_thu', 16), ` ${fmt(w.dan)}`] : ' Linh Đan')));
}
// Chọn số viên của một loại nguyên liệu để bán hoặc luyện
function matSeller(e, close) {
  let n = e.n;
  const out = h('div', { class: 'ms-out' });
  const one = () => [{ k: e.k, grade: e.grade, n }];
  const num = h('b', {}, '');
  const range = h('input', { type: 'range', min: 1, max: e.n, value: e.n, 'aria-label': 'Số viên', oninput: () => { n = +range.value; draw(); } });
  const go = (mode) => { if (dropMats(one(), mode)) close(null); };
  const draw = () => {
    const w = matsWorth(one());
    num.textContent = `${fmt(n)}/${fmt(e.n)} viên`;
    out.replaceChildren(
      h('button', { class: 'btn small', onclick: () => go('sell') }, 'Bán ', iconImg('coin', 14), ` ${fmt(w.coins)}`),
      h('button', { class: 'btn small', disabled: !w.dan, onclick: () => go('dan') }, 'Luyện ', iconImg('dan_thu', 16), ` ${fmt(w.dan)}`));
  };
  draw();
  return h('div', { class: 'mat-sell' }, h('div', { class: 'ms-head' }, h('span', {}, 'Không cần nữa?'), num), e.n > 1 ? range : null, out);
}
function sortBag() {
  const ord = (g) => SLOTS.indexOf(ITEMS[g.id].slot);
  S.gear.sort((a, b) => ord(a) - ord(b) || ITEMS[b.id].t - ITEMS[a.id].t || (b.q || 0) - (a.q || 0) || b.plus - a.plus || a.u - b.u);
}
function statLines(st) {
  const keys = STAT_ORDER.filter((k) => st[k]);
  return keys.length ? keys.map((k) => h('div', {}, h('span', {}, STAT_NAMES[k]), h('b', {}, `+${statVal(k, st[k])}`))) : [h('small', { class: 'muted' }, 'Không có chỉ số')];
}
function diffText(a, b) {
  const parts = [];
  for (const k of STAT_ORDER) {
    const d = (a[k] || 0) - (b[k] || 0);
    if (Math.abs(d) > 1e-9) parts.push(h('span', { class: d > 0 ? 'up' : 'down' }, `${STAT_NAMES[k]} ${d > 0 ? '+' : '−'}${statVal(k, Math.abs(d))}`));
  }
  return parts.length ? parts : [h('span', { class: 'muted' }, 'như đồ đang mặc')];
}
// Xem một món: mặc/tháo, cường hoá, bán, phân rã
async function gearInfo(u) {
  const f = findGear(S, u);
  if (!f) return;
  const g = f.it;
  const it = ITEMS[g.id];
  const can = S.level >= it.level;
  const st = gstats(g);
  const cur = f.slot ? null : S.equip[it.slot];
  const cnt = setCounts(S);
  const dg = dismantleGain(g);
  // Mặc vào thì Lực chiến đổi thế nào (tính trên bản sao), và có làm mất dòng ẩn của bộ đang mặc không
  const p0 = heroPower(S);
  const p1 = !f.slot && can ? powerIfEquipped(S, u) : null;
  const dp = p1 == null ? 0 : p1 - p0;
  const powerRow = p1 == null ? null : h('div', { class: `gi-power ${dp > 0 ? 'up' : dp < 0 ? 'down' : ''}` },
    iconImg('luc_chien', 16), ` Lực chiến ${fmt(p0)} → `, h('b', {}, fmt(p1)), ` (${dp > 0 ? '+' : dp < 0 ? '−' : '±'}${fmt(Math.abs(dp))})`);
  const setLoss = !f.slot && can ? setLossIfEquipped(S, u).flatMap((x) => x.lost.map((m) => h('div', { class: 'gi-setloss' },
    `Mặc món này sẽ mất dòng ${m} món của bộ ${SETS[x.set].name} (${setLineText(m === 6 ? SETS[x.set].six : SETS[x.set].four)})`))) : [];
  // Khoá: món khoá không bán, không phân rã, Dọn túi bỏ qua
  const lockFace = (on) => [h('span', {}, on ? '🔒' : '🔓'), h('span', { class: 'gl-t' }, on ? ' Đã khoá' : ' Khoá')];
  const lockBtn = h('button', { class: `btn tiny gi-lock ${g.lock ? 'on' : ''}`, 'aria-label': 'Khoá món này', onclick: () => {
    const on = toggleLock(S, u);
    persist(); haptic('select');
    lockBtn.classList.toggle('on', on);
    lockBtn.replaceChildren(...lockFace(on));
    lockBtn.closest('.modal')?.classList.toggle('gi-locked', on);
    if (charTab === 'bag' && app.querySelector('.cv')) character(true);
  } }, ...lockFace(g.lock));
  const body = h('div', { class: 'gear-info' },
    h('div', { class: 'gi-head' }, gIco(g, 54),
      h('div', {},
        h('b', { class: `qn r${g.q || 0}` }, gname(g), ' ', plusTag(g.plus)),
        h('div', {}, rarityTag(g.q), ' ', h('small', { class: 'muted' }, `${SLOT_NAMES[it.slot]} · cấp ${it.level}${f.slot ? ' · đang mặc' : ''}`)),
        can ? null : h('small', { class: 'warn' }, `Cần cấp ${it.level} mới mặc được`)),
      lockBtn),
    gearLineRows(g),
    g.set ? setBlock(g.set, cnt[g.set] || 0) : null,
    cur ? h('div', { class: 'gi-cur' }, h('small', { class: 'muted' }, 'So với ', gname(cur), cur.plus ? ` +${cur.plus}` : '', ': '), h('small', { class: 'gi-diff' }, diffText(st, gstats(cur)))) : null,
    powerRow, setLoss);
  // Nút bán, phân rã ghi rõ thứ sẽ mất (cấp cường hoá, đồ bộ); món khoá thì ẩn hai nút này
  const lost = [g.plus ? `+${g.plus}` : null, g.set ? 'đồ bộ' : null].filter(Boolean);
  const lostTxt = lost.length ? ` (mất ${lost.join(', ')})` : '';
  const buttons = [];
  if (f.slot) buttons.push({ label: 'Tháo', value: 'off' });
  else if (can) buttons.push({ label: 'Mặc', kind: 'primary', value: 'on' });
  buttons.push({ label: 'Cường hoá', value: 'enh' });
  if (g.st.length > 1) buttons.push({ label: 'Tẩy luyện', value: 'reroll' });
  if (!f.slot) buttons.push({ label: `Bán ${fmt(sellPrice(g))}${lostTxt}`, kind: 'act-sell', value: 'sell' });
  if (!f.slot && dg) buttons.push({ label: `Phân rã${lostTxt}`, kind: 'act-dis', value: 'dis' });
  const wait = modal({ body, buttons, dismissable: true });
  const box = body.closest('.modal');
  if (box) { box.classList.add('gi-modal'); box.classList.toggle('gi-locked', !!g.lock); }
  const v = await wait;
  if ((v === 'sell' || v === 'dis') && g.lock) return toast('Món này đang khoá');
  if (v === 'on' || v === 'off') {
    const r = equipItem(S, u);
    if (!r.ok) return toast(r.reason);
    persist(); haptic('success'); character(true);
  } else if (v === 'enh') {
    pickEnh(u); enhTab = 'up'; enhanceScreen();
  } else if (v === 'reroll') {
    if (rrSel !== u) { rrSel = u; rrLocks = new Set(); rrNew = null; }
    enhTab = 'reroll'; enhanceScreen();
  } else if (v === 'sell' || v === 'dis') {
    const r = removeGear(S, [u], v);
    if (!r.ok) return toast(r.reason);
    persist(); haptic('success'); character(true);
    const what = v === 'sell' ? `Đã bán ${gname(g)} (+${fmt(r.coins)} bạc)` : `Phân rã ${gname(g)}: +${[...r.mats.map((m) => `${m.n} ${matName(m.k, m.grade)}`), ...(r.tinh ? [`${r.tinh} ${MA_TINH}`] : [])].join(', ')}`;
    undoToast(what, () => undoRemove(S, r.undo), () => character(true));
  }
}
// Xem vật phẩm xếp chồng: thuốc, đá, bùa, Tẩy Tủy Đan
async function stackInfo(e) {
  let title;
  let desc;
  let ico;
  let seller = null;
  const buttons = [{ label: 'Đóng', value: null }];
  if (e.kind === 'mat') {
    title = matName(e.k, e.grade); ico = matIco(e.k, 46);
    const uses = SLOTS.filter((sl) => RECIPES[sl].includes(e.k)).map((sl) => SLOT_NAMES[sl]).join(', ');
    seller = (close) => matSeller(e, close);
    desc = `Dùng chế tạo đồ cấp ${GEAR_LEVELS[e.grade]}${e.grade === MAT_GRADES ? ' trở lên' : ''}: ${uses}. Rơi khi đánh quái ở Giang hồ.`;
    buttons.unshift({ label: 'Chế tạo', kind: 'primary', value: 'craft' });
  } else if (e.kind === 'tinh') {
    title = MA_TINH; ico = h('div', { class: 'item-ico mat' }, iconImg('ma_tinh', 46));
    desc = 'Oán khí ma giáo kết thành tinh thể, chỉ rơi ở Ác mộng. Dùng chế tạo đồ cấp 110, 120 và tẩy luyện chúng.';
    buttons.unshift({ label: 'Chế tạo', kind: 'primary', value: 'craft' });
  } else if (e.kind === 'pet') {
    title = e.egg ? EGGS[e.egg].name : e.id === 'dan_thu' ? 'Linh Đan' : 'Thú Hồn';
    ico = h('div', { class: `item-ico ${e.egg === 'than' ? 'r3' : 'mat'}` }, iconImg(e.id, 46));
    desc = e.egg ? 'Ấp để nở ra linh thú. Trứng càng quý càng dễ gặp thú hiếm, sử thi, thần thú.' : e.id === 'dan_thu' ? 'Cho linh thú ăn để lên cấp.' : 'Dùng để tăng sao cho linh thú.';
    buttons.unshift({ label: e.egg ? 'Đi ấp' : 'Linh thú', kind: 'primary', value: 'pet' });
  } else if (e.kind === 'stone') {
    title = `Đá ${e.grade}`; ico = h('div', { class: 'item-ico' }, iconImg(`da${e.grade}`, 46));
    desc = e.grade < MAX_STONE ? `Dùng để cường hoá lên +${e.grade}. Hợp ${MERGE_N} viên được 1 viên cấp trên (thành công ${MERGE_RATE[e.grade]}%).` : 'Dùng để cường hoá từ +10 đến +20.';
    buttons.unshift({ label: 'Túi đá', kind: 'primary', value: 'stone' });
  } else if (e.kind === 'charm') {
    title = CHARMS[e.id].name; desc = CHARMS[e.id].desc; ico = h('div', { class: 'item-ico charm' }, iconImg(e.id, 46));
  } else {
    const it = ITEMS[e.id];
    title = it.name; ico = itemIco(e.id, 0, 46);
    desc = e.kind === 'use' ? `${it.desc}. Mang theo tối đa ${MAX_CONSUMABLE}.` : it.desc;
    if (e.id === 'tay_tuy') buttons.unshift({ label: 'Dùng', kind: 'primary', value: 'reset' });
  }
  const v = await modal({
    body: (close) => h('div', { class: 'gear-info' }, h('div', { class: 'gi-head' }, ico, h('div', {}, h('b', {}, title), h('small', { class: 'muted' }, `Có ${fmt(e.n)}`))), h('p', {}, desc), seller && seller(close)),
    buttons, dismissable: true,
  });
  if (v === 'stone') { enhTab = 'stone'; enhanceScreen(); }
  if (v === 'craft') { enhTab = 'craft'; craftSlot = SLOTS.find((sl) => e.k && RECIPES[sl].includes(e.k)) || craftSlot; enhanceScreen(); }
  if (v === 'reset') doReset();
  if (v === 'pet') { charTab = 'pet'; character(); }
}
async function doReset() {
  const spent = pointsTotal(S) - pointsLeft(S);
  if (!spent) return toast('Chưa cộng điểm nào');
  if (!(S.items.tay_tuy > 0)) return toast('Cần Tẩy Tủy Đan, bán ở Chợ');
  const r = resetPoints(S);
  if (!r.ok) return toast(r.reason);
  persist(); haptic('success'); toast(`Đã lấy lại ${r.back} điểm`);
  charTab = 'stats'; character(true);
}
// Giữ nút "+" để cộng liên tục, càng giữ càng nhanh
function holdRepeat(btn, step, done) {
  let timer = null;
  let active = false;
  let delay = 360;
  const stop = () => { if (!active) return; active = false; clearTimeout(timer); done(); };
  const loop = () => { if (!active) return; if (!step()) return stop(); delay = Math.max(35, delay * 0.8); timer = setTimeout(loop, delay); };
  btn.addEventListener('pointerdown', (ev) => {
    if (btn.disabled || active) return;
    ev.preventDefault();
    active = true; delay = 360;
    if (!step()) return stop();
    timer = setTimeout(loop, delay);
  });
  for (const k of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(k, stop);
  btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
function statsPanel() {
  const c = CLASSES[S.classId];
  const keys = Object.keys(ATTRS);
  const ptsEl = h('span');
  const refs = {};
  function refresh() {
    const t = totalStats(S);
    const left = pointsLeft(S);
    ptsEl.textContent = String(left);
    ptsEl.className = left ? 'gold' : '';
    for (const k of keys) { refs[k].val.textContent = String(c.attr0[k] + S.attr[k]); refs[k].btn.disabled = !left; }
    for (const k of keys) refs[`s_${k}`].textContent = fmt(t.attr[k]);
    for (const k of ['atk', 'def', 'acc', 'eva', 'hp']) refs[`s_${k}`].textContent = fmt(t[k]);
    refs.s_crit.textContent = pct(t.crit);
  }
  const boxes = keys.map((k) => {
    const fx = c.per[k];
    const val = h('span', { class: 'ab-val' });
    const btn = h('button', { class: 'pt-plus', 'aria-label': `Cộng ${ATTRS[k]}` }, '+');
    holdRepeat(btn, () => { if (!addPoints(S, k, 1)) return false; haptic('light'); refresh(); return true; }, () => { persist(); character(true); });
    refs[k] = { val, btn };
    return h('div', { class: `attr-box ${k === c.main ? 'main' : ''} ${fx ? '' : 'off'}` },
      h('div', { class: 'ab-txt' }, h('b', {}, ATTRS[k]), h('small', {}, fx ? `+ ${Object.keys(fx).map((x) => FX_WORD[x]).join(', ')}` : 'không tác dụng với hệ này')),
      val, btn);
  });
  const statRows = ['cl', 'nl', 'tp', 'tl', 'atk', 'def', 'acc', 'eva', 'hp', 'crit'].map((k) => {
    const b = h('b');
    refs[`s_${k}`] = b;
    return h('div', { class: k === c.main ? 'main' : '' }, h('span', {}, STAT_NAMES[k]), b);
  });
  refresh();
  const left = pointsLeft(S);
  return h('div', { class: 'cv-stats' },
    h('div', { class: 'pt-head' }, h('b', {}, 'ĐIỂM TIỀM NĂNG'), ptsEl),
    h('div', { class: 'attr-grid' }, boxes),
    h('div', { class: 'pt-actions' },
      h('small', { class: 'muted' }, `Mỗi cấp được ${POINTS_PER_LEVEL} điểm. Giữ nút + để cộng liên tục.`),
      h('button', {
        class: 'btn tiny', disabled: !left,
        onclick: async () => {
          const m = Math.ceil(left * 0.6);
          autoPoints(S); persist(); haptic('success'); character(true);
        },
      }, 'Cộng nhanh'),
      h('button', { class: 'btn tiny ghost', onclick: doReset }, `Tẩy điểm (${S.items.tay_tuy || 0})`)),
    h('div', { class: 'pt-head' }, h('b', {}, 'CHỈ SỐ')),
    h('div', { class: 'stat-cols' }, statRows),
    setsSummary());
}
// Bộ đang mặc (từ 2 món trở lên) và dòng ẩn đã mở
function setsSummary() {
  const cnt = setCounts(S);
  const keys = SET_KEYS.filter((k) => (cnt[k] || 0) >= 2);
  return h('div', { class: 'sets-sum' },
    h('div', { class: 'pt-head' }, h('b', {}, 'BỘ TRANG BỊ'), h('button', { class: 'btn tiny ghost', onclick: setsModal }, 'Các bộ')),
    keys.length ? keys.map((k) => setBlock(k, cnt[k])) : h('small', { class: 'muted' }, 'Chưa mặc món đồ bộ nào. Đồ bộ có ở đồ chế tạo phẩm Sử thi và Thần.'));
}
// Một mốc nhánh kỹ năng: hai thẻ, chạm để chọn
function talentRow(lv, i) {
  const rowTop = () => app.querySelectorAll('.tal-row')[i]?.getBoundingClientRect().top || 0;
  const cur = talentAt(S, lv);
  const open = S.level >= lv;
  const choose = async (k) => {
    if (!open) return toast(`Mở ở cấp ${lv}`);
    if (k === cur) return;
    const t = TALENTS[S.classId][lv][k];
    if (cur) {
      const ok = await modal({ title: `Đổi sang ${t.name}?`, body: h('p', {}, `${t.desc} Tốn ${fmt(talentCost(S))} bạc.`), buttons: [{ label: 'Thôi', value: false }, { label: 'Đổi', kind: 'primary', value: true }] });
      if (!ok) return;
    }
    const r = pickTalent(S, lv, k);
    if (!r.ok) return toast(r.reason);
    persist(); haptic('success'); toast(`Đã chọn ${t.name}`);
    const top = rowTop();
    character(true);
    window.scrollBy(0, rowTop() - top); // phần mô tả chiêu phía trên dài thêm một dòng: giữ hàng vừa chạm ở nguyên chỗ
  };
  return h('div', { class: `tal-row ${open ? '' : 'locked'} ${open && !cur ? 'fresh' : ''}` },
    h('span', { class: 'tal-lv' }, h('small', {}, 'Cấp'), h('b', {}, String(lv))),
    ['a', 'b'].map((k) => {
      const t = TALENTS[S.classId][lv][k];
      const id = Object.keys(t.sk || {})[0];
      return h('button', { class: `tal ${cur === k ? 'on' : ''}`, onclick: () => choose(k) },
        h('b', {}, iconImg(id || 'nhanh_chieu', 20), ` ${t.name}`), h('small', {}, t.desc));
    }));
}
// Linh thú: vẽ ở petView.js
const petCtx = () => ({ s: S, rng, persist, elemTag, refresh: () => character(true) });
function skillPanel() {
  const c = CLASSES[S.classId];
  const conq = conqueredCount(S);
  const learned = unlockedSkills(S);
  const table = skillTable(S);
  return h('div', {},
    h('div', { class: 'shop-list' }, c.skills.map((id, i) => h('div', { class: `shop-row ${learned.includes(id) ? '' : 'locked'}` },
      h('div', { class: 'item-ico' }, iconImg(id, 36)),
      h('div', { class: 'shop-info' },
        h('b', {}, table[id].name, h('small', { class: 'muted' }, ` · ${skillBars(table[id])} vạch linh khí`)),
        h('small', {}, table[id].desc),
        talentsOf(S, id).map((t) => h('small', { class: 'gold' }, `${t.name}: ${t.desc}`)),
        learned.includes(id) ? null : h('small', { class: 'gold' }, `Học ở cấp ${SKILL_UNLOCK_LEVELS[i]}`))))),
    h('h3', {}, 'Nhánh kỹ năng'),
    h('p', { class: 'muted small' }, `Mỗi mốc chọn một trong hai. Chọn lần đầu miễn phí, đổi nhánh tốn ${fmt(talentCost(S))} bạc.`),
    TALENT_LEVELS.map(talentRow),
    h('h3', {}, 'Tước hiệu'),
    h('div', { class: 'titles' }, TITLES.map((ti) => h('div', { class: `title-row ${titleFor(conq).name === ti.name ? 'on' : ''} ${conq >= ti.need ? 'got' : ''}` },
      h('b', {}, ti.name), h('small', {}, `${ti.need} vùng · ${statsText(ti.bonus) || 'không cộng'}`)))),
    h('p', { class: 'muted small' }, `${c.name}: ${c.desc} Đã đánh ${S.stats.battles} trận, thắng ${S.stats.wins}. Lôi đài: ${S.arena.wins} thắng, ${S.arena.losses} thua.`));
}

// ---------- Cài đặt ----------
// Cài game như ứng dụng (Chrome trên Android báo được thì hiện nút cài ngay trong game)
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
const installed = () => window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
function installBlock() {
  if (installed()) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return [
    h('h3', {}, 'Cài vào điện thoại'),
    installEvt
      ? h('button', { class: 'btn primary', onclick: async () => { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; if (r.outcome === 'accepted') toast('Đã cài, mở game từ biểu tượng Kiếm Ảnh'); settings(); } }, 'Cài game như ứng dụng')
      : null,
    h('p', { class: 'muted small' }, ios
      ? 'Trên iPhone: mở bằng Safari, bấm nút Chia sẻ rồi chọn "Thêm vào MH chính". Sau đó luôn mở game từ biểu tượng đó, lượt chơi lưu riêng ở đó.'
      : installEvt ? 'Cài xong thì game có biểu tượng riêng, mở toàn màn hình, chơi được khi không có mạng.' : 'Trong trình duyệt, mở menu ⋮ rồi chọn "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".'),
  ];
}
function settings() {
  const code = h('textarea', { class: 'input code', rows: 3, readonly: true });
  const imp = h('textarea', { class: 'input code', rows: 3, placeholder: 'Dán mã sao lưu vào đây' });
  // Mã quà tặng (giftcode.js): đúng mã thì nhận quà ngay, mỗi nhân vật dùng một mã một lần
  const gift = h('input', { class: 'input gift-code', placeholder: 'Nhập mã quà tặng', autocapitalize: 'characters', autocomplete: 'off', spellcheck: false });
  const useGift = () => {
    const r = redeemCode(S, gift.value);
    if (!r.ok) return toast(r.reason);
    persist(); gift.value = '';
    app.querySelector('.topbar .wallet')?.replaceWith(walletEl()); // số tiền ở góc đổi ngay
    floatUp([h('div', { class: 'gold big' }, iconImg(/bạc/.test(r.text) ? 'coin' : 'da10', 24), ` Đã nhận ${r.text}`)]); // chữ bay, khỏi bị thông báo thành tựu đè mất
  };
  gift.addEventListener('keydown', (e) => { if (e.key === 'Enter') useGift(); });
  screen('Cài đặt', hub,
    h('label', { class: 'toggle' },
      h('input', { type: 'checkbox', checked: S.settings.haptics, onchange: (e) => { S.settings.haptics = e.target.checked; setHaptics(S.settings.haptics); persist(); } }),
      ' Rung khi xếp hình'),
    h('label', { class: 'toggle' },
      h('input', { type: 'checkbox', checked: !!S.settings.eco, onchange: (e) => { S.settings.eco = e.target.checked; persist(); toast(S.settings.eco ? 'Vẽ 30 hình mỗi giây, máy mát hơn' : 'Vẽ 60 hình mỗi giây khi máy còn khoẻ'); } }),
      h('span', {}, ' Đỡ nóng máy, đỡ hao pin', h('small', { class: 'muted', style: 'display:block' }, 'Hình chạy bớt mượt một chút. Bật khi điện thoại nóng hoặc cả máy bị lag.'))),
    h('h3', {}, 'Sao lưu'),
    h('p', { class: 'muted small' }, 'Tiến trình lưu trong trình duyệt này. Dùng mã sao lưu để chuyển máy.'),
    h('button', { class: 'btn', onclick: async () => { code.value = exportCode(S); code.select(); try { await navigator.clipboard.writeText(code.value); toast('Đã chép mã'); } catch { toast('Hãy tự chép mã bên dưới'); } } }, 'Tạo mã sao lưu'),
    code,
    imp,
    h('button', {
      class: 'btn', onclick: async () => {
        const s = importCode(imp.value);
        if (!s) return toast('Mã không hợp lệ');
        if (!(await askSure('Nạp mã sao lưu?', `Nạp nhân vật ${s.name} (cấp ${s.level})? Nhân vật hiện tại sẽ bị thay thế.`, 'Nạp'))) return;
        S = s; session = null; idleFrom = 0; persist(); toast('Đã nạp'); hub();
      },
    }, 'Nạp mã sao lưu'),
    h('h3', {}, 'Mã quà tặng'),
    h('div', { class: 'gift-row' }, gift, h('button', { class: 'btn primary', onclick: useGift }, 'Nhận')),
    installBlock(),
    h('h3', {}, 'Khác'),
    h('button', { class: 'btn', onclick: () => home() }, 'Về màn hình chào'),
    h('button', { class: 'btn danger', onclick: startNew }, 'Xóa nhân vật, chơi lại'),
    h('p', { class: 'muted small about' }, `${GAME_TITLE} v${BUILD}. Game kiếm hiệp gốc, thế giới và nhân vật hư cấu. Nhân vật, đồ, ô cờ, bản đồ và cảnh vật vẽ bằng Google Flow (Gemini).`));
}

// ---------- Khởi động ----------
async function boot() {
  watchSave({ lost: lostTab, state: saveBar });
  claimSave();
  S = loadGame();
  if (S) idleFrom = S.updated || 0; // tắt game từ lúc nào: vào bản đồ thì tính thưởng
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); // xin trình duyệt đừng tự dọn mất tiến trình
  if (S) setHaptics(S.settings.haptics);
  const tip = app.querySelector('.tagline');
  const run = S && takeRun(); // trang vừa bị tải lại lúc đang chơi: vào thẳng bản đồ
  const heroes = ['hoa', 'loi', 'thuy'].map((c) => [{ kind: `hero_${c}` }, c]); // ba người đứng ở màn chào
  await Promise.all([
    loadSprites({ looks: run ? zoneLooks(currentMap()) : heroes, onProgress: (k) => { if (tip) tip.textContent = `Đang tải hình… ${Math.round(k * 100)}%`; } }),
    S && Promise.race([Promise.all([loadLook(heroLook(), S.classId), preloadTheme(THEMES[currentMap() % THEMES.length])]), new Promise((r) => { setTimeout(r, 6000); })]), // đồ đang mặc, nền của vùng
  ]);
  if (run) resume(run);
  else {
    home();
    if (S) for (const [l, el] of zoneLooks(currentMap())) loadLook(l, el); // nạp sẵn quân của vùng để bấm Chơi tiếp là thấy ngay
  }
  startUpdateCheck({ beforeReload: () => { if (S) persist(); } });
  onWakeFail(() => toast(noTouch ? 'Game vừa tải lại, treo máy chạy tiếp. Chạm màn hình một cái để giữ máy sáng.' : 'Máy không cho giữ màn hình sáng. Hãy tắt Chế độ nguồn điện thấp, hoặc vào Cài đặt › Màn hình & Độ sáng › Tự động khóa › Không bao giờ.'));
}
boot();
