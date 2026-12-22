// Treo máy (Tự động): nhân vật tự đi đánh quái ở vùng đang đứng, tự đánh trận theo cách người chơi đặt.
// Cấu hình lưu ở S.settings.farm; cũng là cách bấm "Tự đánh" trong mọi trận khi người chơi đã chỉnh.
import { TILE_TYPES, SKILLS, ITEMS, MAX_CONSUMABLE } from './data.js';
import { buyItem } from './state.js';

export const FARM_LOSS_STOP = 3; // thua liền chừng này trận thì tự dừng (quái quá mạnh, đánh tiếp chỉ phí thời gian)
export const FARM_DEFAULT = {
  order: null,       // thứ tự ưu tiên ăn ô; null: máy tự tính theo tình thế
  prefer45: true,    // ưu tiên bộ 4-5 ô (được thêm lượt)
  lowHpSam: false,   // máu dưới 40% thì ưu tiên ăn nhân sâm
  extraFirst: true,  // có nước được thêm lượt thì đi trước rồi mới dùng chiêu
  skill: '',         // tuyệt chiêu tự dùng khi đủ linh khí; '' là máy tự chọn
  potionOn: true,
  potion: 35,        // uống thuốc khi sinh lực dưới chừng này %
  buy: true,         // trước mỗi trận tự mua thuốc cho đủ túi
  champ: false,      // đánh cả quái tinh anh
  elite: false,      // đánh cả phó tướng giữ cổng
  quick: false,      // quân yếu hơn hẳn thì hạ nhanh, khỏi vào trận (idle.js)
  boss: false,       // tỉ thí chủ tướng (chỉ ở vùng đã dẹp yên)
  pick: {},          // theo vùng: tên các loại quân được đánh; chưa có là đánh hết quân thường
  wake: true,        // giữ màn hình sáng khi treo máy
};

// Đọc cấu hình đã lưu, sửa chỗ hỏng
export function farmCfg(s) {
  const raw = (s.settings && s.settings.farm) || {};
  const c = { ...FARM_DEFAULT, ...raw };
  const ord = Array.isArray(c.order) ? c.order.filter((k, i, a) => TILE_TYPES.includes(k) && a.indexOf(k) === i) : null;
  c.order = ord && ord.length === TILE_TYPES.length ? ord : null;
  for (const k of ['prefer45', 'lowHpSam', 'extraFirst', 'potionOn', 'buy', 'champ', 'elite', 'boss', 'quick', 'wake']) c[k] = !!c[k];
  c.skill = typeof c.skill === 'string' && SKILLS[c.skill] ? c.skill : '';
  c.potion = Math.max(5, Math.min(95, Math.round(Number(c.potion) || FARM_DEFAULT.potion)));
  const pick = {};
  if (c.pick && typeof c.pick === 'object') {
    for (const [k, v] of Object.entries(c.pick)) if (Array.isArray(v)) pick[k] = v.filter((x) => typeof x === 'string');
  }
  c.pick = pick;
  return c;
}
export function saveFarmCfg(s, c) {
  s.settings = s.settings || {};
  s.settings.farm = farmCfg({ settings: { farm: c } });
}

// Cách tự đánh trong trận (truyền vào Battle.pref): chỉ khi người chơi đã mở bảng Tự động chỉnh
export function battlePref(s) {
  if (!s.settings || !s.settings.farm) return null;
  const c = farmCfg(s);
  return { order: c.order, prefer45: c.prefer45, lowHpSam: c.lowHpSam, extraFirst: c.extraFirst, skill: c.skill, potionOn: c.potionOn, potion: c.potion };
}

// Tự mua thuốc trước mỗi trận lúc treo máy, tự leo tháp: mua cho đủ túi, luôn chừa lại BUY_KEEP tiền.
// Chỉ mua khi đang bật uống thuốc. run: phiên treo máy, cộng dồn số bình và tiền đã mua. Trả về số bình vừa mua.
export const BUY_KEEP = 500;
export function autoPotion(s, run = null) {
  const c = farmCfg(s);
  if (!c.potionOn || !c.buy) return 0;
  let n = 0;
  while ((s.consumables.thuoc || 0) < MAX_CONSUMABLE && s.coins - ITEMS.thuoc.price >= BUY_KEEP && buyItem(s, 'thuoc').ok) n++;
  if (n && run) { run.potions = (run.potions || 0) + n; run.spent = (run.spent || 0) + n * ITEMS.thuoc.price; }
  return n;
}

// Quân này có được tự đánh không: còn sống, đúng loại đã chọn.
// Chủ tướng chỉ tự tỉ thí khi đã bật và vùng đã dẹp yên (conquered); chủ tướng chưa hàng thì không bao giờ tự đánh.
export function farmWants(c, tIndex, m, conquered = false) {
  if (!m.alive) return false;
  if (m.rank === 'boss') return !!(c.boss && conquered);
  if (m.rank === 'elite') return c.elite;
  if (m.champ && !c.champ) return false;
  const pick = c.pick[tIndex];
  return !pick || pick.includes(m.enemy.name);
}

// Một bước tự đánh trong trận: trả về { item } | { skill } | { move } | null
// b: Battle. Máu thấp thì uống thuốc; việc gấp trước (cắt ngang địch vận công, giải bỏng độc, cứu máu);
// rồi tới chiêu người chơi đã chọn khi đủ linh khí và dùng có ích (có nước thêm lượt thì đi trước nếu bật);
// chưa dùng được thì máy tự chọn chiêu khác nhưng chừa đủ linh khí cho chiêu đã chọn; còn lại đi nước tốt nhất theo thứ tự ưu tiên.
export function autoDecide(b) {
  const pf = b.pref;
  const p = b.p;
  const potAt = pf ? (pf.potionOn ? pf.potion / 100 : -1) : 0.35;
  if (p.hp < p.maxHp * potAt && b.canUseItem('thuoc')) return { item: 'thuoc' };
  const df = b.aiDefuse(); // bùa của chủ tướng sắp nổ: gỡ trước đã
  if (df) return { move: df };
  let sk = null;
  const chosen = pf && pf.skill && p.skills.includes(pf.skill) ? pf.skill : '';
  if (chosen) {
    const S = b.sk(p, chosen);
    // chiêu đã chọn vô ích lúc này: hồi máu khi máu gần đầy, dựng giáp khi giáp còn dày mà không bị bỏng độc
    const pointless = (S.heal && !S.dmg && p.hp >= p.maxHp * 0.85)
      || (S.armor && !S.dmg && p.armor >= p.maxHp * 0.25 && !(p.status.burn || p.status.poison));
    sk = b.aiUrgentSkill();
    if (!sk && !pointless && b.canUseSkill(chosen)) sk = chosen;
    if (!sk) sk = b.aiChooseSkill({ save: pointless ? 0 : S.cost });
  } else sk = b.aiChooseSkill();
  if (sk && pf && pf.extraFirst && b.mode === 'turn') {
    const m = b.aiExtraMove();
    if (m) return { move: m };
  }
  if (sk) return { skill: sk };
  const m = b.aiChooseMove();
  return m ? { move: m } : null;
}

// Giữ màn hình sáng khi treo máy. Dùng hai cách cùng lúc cho chắc:
// 1. Screen Wake Lock (khoá giữ sáng của trình duyệt).
// 2. Trên iPhone, hoặc khi máy từ chối cách 1: phát lặp một đoạn phim 4 giây, nhỏ 2px, có tiếng câm (game/media/giu_sang.mp4).
//    iPhone đang phát phim có tiếng thì không tự tắt màn hình. Phim không được để loop (WebKit coi phim loop là ảnh nền, vẫn cho tắt), nên gần hết thì tua lại.
//    Lần phát đầu phải nằm trong một cú chạm (nút Bắt đầu); về sau phát lại không cần chạm nữa.
// Máy có thể nhả khoá bất cứ lúc nào (khoá máy, ra màn hình chính…), nên mở lại app, mỗi lần chạm vào game, và cứ 20 giây đều xin lại.
let wantWake = false;
let lock = null;
let asking = false;
let lockFail = '';
let vid = null;
let vidFail = '';
let warned = false;
let notice = null;
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
/** fn(lý do) được gọi một lần khi cả hai cách đều không giữ được màn hình sáng */
export function onWakeFail(fn) { notice = fn; }
/** Trạng thái hiện tại: 'off' | 'lock' | 'video' | 'fail' */
export function wakeState() {
  if (!wantWake) return 'off';
  if (lock) return 'lock';
  if (vid && !vid.paused) return 'video';
  return 'fail';
}
function askLock() {
  if (lock || asking || typeof navigator === 'undefined' || !navigator.wakeLock) return;
  asking = true;
  navigator.wakeLock.request('screen').then((l) => {
    asking = false;
    lockFail = '';
    if (!wantWake) { l.release().catch(() => {}); return; }
    lock = l;
    l.addEventListener('release', () => { if (lock === l) lock = null; });
  }, (e) => {
    asking = false;
    lockFail = (e && e.name) || 'lỗi';
    if (wantWake && !IOS) playVid(); // máy từ chối khoá: chuyển sang cách phát phim
    check();
  });
}
function playVid() {
  if (typeof document === 'undefined') return;
  if (!vid) {
    vid = document.createElement('video');
    vid.src = 'media/giu_sang.mp4';
    vid.setAttribute('playsinline', '');
    vid.setAttribute('aria-hidden', 'true');
    vid.preload = 'auto';
    vid.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
    vid.addEventListener('timeupdate', () => { if (vid.currentTime > 3) vid.currentTime = 0.2; });
    vid.addEventListener('ended', () => { if (wantWake) vid.play().catch(() => {}); });
    document.body.appendChild(vid);
  }
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* máy cũ không có */ } // không làm ngắt nhạc đang nghe
  if (!vid.paused) return;
  const p = vid.play();
  if (p && p.then) p.then(() => { vidFail = ''; }, (e) => { vidFail = (e && e.name) || 'lỗi'; check(); });
}
function check() {
  if (!wantWake || warned || !notice) return;
  const lockNo = !lock && (lockFail || typeof navigator === 'undefined' || !navigator.wakeLock);
  const vidNo = !vid || vidFail;
  if (lockNo && vidNo) { warned = true; notice(lockFail || vidFail || 'không hỗ trợ'); }
}
/** Gọi được ở bất cứ đâu; gọi trong một cú chạm thì chắc ăn nhất */
export function setWake(on) {
  wantWake = !!on;
  if (wantWake) {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    askLock();
    if (IOS || lockFail || typeof navigator === 'undefined' || !navigator.wakeLock) playVid();
    setTimeout(check, 1500);
    return;
  }
  warned = false;
  if (lock) { const l = lock; lock = null; l.release().catch(() => {}); }
  if (vid && !vid.paused) vid.pause();
}
if (typeof document !== 'undefined') {
  const again = () => { if (wantWake && document.visibilityState === 'visible') setWake(true); };
  document.addEventListener('visibilitychange', again);
  document.addEventListener('pointerdown', again, true); // mỗi cú chạm là một dịp xin lại (trình duyệt dễ cho hơn khi có chạm)
  setInterval(again, 20000);
}

