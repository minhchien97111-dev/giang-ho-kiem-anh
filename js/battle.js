// Logic trận đấu. Thuần logic: UI gọi hàm, nhận về danh sách sự kiện để vẽ hoạt ảnh.
// Hai chế độ:
//  - 'gauge' (chiến dịch): ta đi liên tục, địch có thanh hành động đầy dần theo giây và theo số nước ta đi, đầy thì ra đòn.
//    UI gọi tick(dt).
//  - 'turn'  (lôi đài): hai bên thay phiên nhau đi trên cùng một bàn.
// Quái mạnh (tinh anh, phó tướng, chủ tướng, Tháp chủ) có thêm hai môn:
//  - Hộ thể cương khí (khi ta đã học chiêu 2 vạch): lúc vào trận đã có, đòn kiếm trúng chỉ còn 40% sức, tuyệt chiêu còn 70%.
//    Chiêu 2 vạch (Phá cương) đánh vỡ ngay, địch lộ sơ hở chịu thêm 50% sát thương vài lần ra tay; một lúc sau cương khí hồi lại.
//  - Vận công (quái từ cấp 8): cứ vài lần ra tay lại đứng vận công (theo lượt 2 lần, chủ tướng 1 nhịp thanh) rồi tung tuyệt kỹ mất cỡ nửa sinh lực của ta.
//    Chiêu 2 vạch hoặc 3 vạch (Đoạn mạch: xuyên cả cương khí) cắt ngang được, địch còn mất lượt kế tiếp. Giáp đỡ được tuyệt kỹ.
//  - Đánh theo lượt: ra đòn chậm mà nặng (STRONG.pace), vừa bị đóng băng, tê liệt thì kháng lần kế (STRONG.resist).
import {
  createGrid, findGroups, findMoves, clearAndCollapse, shuffleGrid, isAdjacent, swapCells, previewMove,
  hasSpecial, expandBlasts, specialsFrom, retype,
} from './board.js';
import { TILE_TYPES, ROWS, COLS, MAX_ENERGY, MAX_MORALE, SKILLS, ITEMS, elementMult, dodgeChance, defK, energyGain } from './data.js';
import { moveOf, BOSS_MOVES, DEMON_MOVES } from './moves.js';

// Hằng số cân bằng
// heal: mỗi ô sâm hồi chừng này phần máu tối đa; armor: mỗi ô khiên cho giáp; cap: giáp từ khiên tối đa
export const TILE_FX = { heal: 0.015, armor: 0.012, cap: 0.25 }; // ít đi (từ 2,5% / 2%) để trận dài không thành cuộc thi hồi máu
const DAO_MULT = 1.2;          // hệ số sát thương của ô đao
export const FATIGUE_TURN = 110; // từ lượt này trở đi (đếm cả hai bên) cả hai bị "kiệt sức" để trận không kéo dài vô tận

export const CRIT_MULT = 1.5;  // chí mạng (cộng thêm critDmg: phần chí mạng vượt trần đổi ra sát thương chí mạng)
export const MORALE_MULT = 2;  // hào khí đầy: đòn kế tiếp (bộ kiếm hoặc tuyệt chiêu có sát thương) mạnh gấp đôi
// Chế độ thanh hành động
export const GAUGE_STEP = 0.24;     // mỗi nước đi của ta cộng 24% thanh địch (để đi nhanh hay chậm đều công bằng)
export const GAUGE_PUSH = 0.15;     // xếp từ 4 ô: không cộng mà đẩy lùi 15%
export const STRIKE_MULT = 2.6;     // đòn của địch mỗi khi thanh đầy (nhân với công)
export const ENEMY_ENERGY = 9;      // linh khí địch tự tích sau mỗi lần ra tay ở trận thanh hành động (3/4 vạch)
export const DOT_SECONDS = 3;       // bỏng/độc: 3 giây tính một "lượt"
const FREEZE_SECONDS = { p: 2.5, e: 5 }; // đóng băng: ta khựng tay / thanh của địch đứng yên
export const RAGE = { act: 9, step: 0.15 }; // chủ tướng: từ lần ra tay thứ act mỗi đòn mạnh thêm step để trận không kéo dài mãi
// Hộ thể cương khí và Vận công của quái mạnh. Số lần tính theo lần ra tay của địch ở từng chế độ (theo lượt / thanh hành động).
export const GUARD_CUT = { tile: 0.6, skill: 0.3, pet: 0.3 };  // cương khí còn: đòn kiếm mất 60%, tuyệt chiêu mất 30% sát thương
export const BREAK_VULN = 0.5;                       // vỡ cương khí: lộ sơ hở, chịu thêm 50% sát thương
export const GUARD_BACK = { turn: 4, gauge: 4 };     // vỡ rồi thì sau chừng này lần ra tay cương khí hồi lại
export const VULN_ACTS = { turn: 2, gauge: 2 };      // sơ hở kéo dài chừng này lần ra tay
export const CHARGE_LEN = { turn: 2, gauge: 1 };     // vận công chừng này lần ra tay rồi tung tuyệt kỹ (trận chủ tướng: vận công một nhịp thanh, nhịp sau tung)
export const CHARGE_FIRST = { turn: 5, gauge: 3 };   // lần ra tay thứ mấy thì bắt đầu vận công lần đầu
export const CHARGE_EVERY = { turn: 8, gauge: 6 };   // tung tuyệt kỹ hoặc bị cắt ngang xong, chừng này lần ra tay sau lại vận công
export const CHARGE_LEVEL = 8;                       // quái từ cấp này mới biết vận công (bằng cấp học chiêu 3 vạch)
// Quái mạnh (tinh anh, phó tướng, chủ tướng, Tháp chủ):
export const STRONG = {
  pace: 2,       // đánh theo lượt: ra đòn chậm mà nặng, ta đi chừng này nước (không tính lượt thêm của bộ 4 ô) thì địch mới tới lượt
  resist: 2,     // đánh theo lượt: vừa bị chiêu đóng băng, tê liệt làm mất lượt thì chừng này lần ra tay sau kháng khống chế (cắt ngang vận công thì luôn mất lượt)
  turnEnergy: 0, // đánh theo lượt: mỗi lượt tự tích thêm chừng này linh khí (ngoài ô linh phù)
  freeze: 0.5,   // trận thanh hành động: bị đóng băng chỉ đứng yên chừng này phần thời gian
};
const CUT_SAVE = { turn: 3, gauge: 3 };               // AI: còn chừng này lần ra tay nữa địch vận công thì để dành linh khí cắt ngang

export function makeFighter(spec, isPlayer) {
  return {
    name: spec.name,
    element: spec.element,
    level: spec.level || 1,
    maxHp: spec.hp,
    hp: spec.hp,
    // vit: mốc sinh lực để tính hồi máu, giáp từ ô và chiêu. Quái mạnh máu dày gấp nhiều lần nhưng hồi, giáp
    // chỉ theo sức quân thường cùng cấp, không thì ăn một bộ sâm đã hồi cả nghìn máu.
    vit: spec.vit || spec.hp,
    atk: spec.atk,
    def: spec.def,
    armor: 0,
    energy: Math.min(MAX_ENERGY, spec.energy || 0),
    maxEnergy: MAX_ENERGY,
    morale: 0,
    crit: spec.crit || 0,
    critDmg: spec.critDmg || 0, // sát thương chí mạng cộng thêm (Lôi dư chí mạng quá trần)
    acc: spec.acc || 0, // chính xác & né tránh: chỉ tính cho đòn kiếm
    eva: spec.eva || 0,
    skills: spec.skills || [],
    table: spec.table || null, // chiêu đã chỉnh theo nhánh kỹ năng (talents.js): { id: chiêu }; không có thì dùng SKILLS
    passive: spec.passive || {},
    status: { burn: null, poison: null, frozen: false, dodge: 0 },
    thorn: 0,       // giáp phản: phần sát thương giáp đỡ được dội lại kẻ đánh (tới khi hết giáp)
    mirror: 0,      // gương nước: số lần ra tay còn dội lại sát thương; reflect: phần dội lại
    reflect: 0,
    rage: 0,        // nổi giận: đòn mạnh thêm chừng này
    revived: false, // đã dùng lượt đứng dậy (nhánh Bất Khuất)
    isPlayer,
    // AI: smart 0 chỉ nhìn nước trước mắt, 1 tính cả ô rơi liên hoàn, 2 tính thêm nước đáp của đối thủ (phá bộ 4, giữ máu)
    smart: spec.smart ?? 1,
    style: spec.style || null, // lối đánh: hệ số nhân trọng số từng loại ô (cung thủ ham kiếm, hổ ham hào khí…)
    strong: !!spec.strong,     // quái mạnh: có cương khí, biết vận công
    ult: spec.ult || 0,        // tuyệt kỹ sau vận công: phần sinh lực tối đa của đối thủ
    // Hộ thể cương khí: guardOn có môn này; guardUp đang còn; guardBack số lần ra tay nữa thì hồi; vuln số lần ra tay còn sơ hở
    guardOn: false, guardUp: false, guardBack: 0, vuln: 0,
    // Vận công: chargeOn biết vận công; charging số lần ra tay còn lại trước khi tung tuyệt kỹ (0: không vận công); chargeNext số lần ra tay nữa thì vận công
    chargeOn: false, charging: 0, chargeNext: 0,
    resist: 0, // quái mạnh: số lần ra tay còn kháng đóng băng, tê liệt
  };
}

export class Battle {
  // pref: cách tự đánh người chơi đặt trong bảng Tự động (thứ tự ưu tiên ăn ô, hàng 4-5, ăn sâm khi máu thấp); null là cách mặc định
  constructor({ player, enemy, rng, coinTile = 2, xpTile = 1, coinMult = 1, xpMult = 1, items = {}, aiNoise = 2, mode = 'turn', pref = null }) {
    this.rng = rng;
    this.grid = createGrid(ROWS, COLS, rng, TILE_TYPES);
    this.p = makeFighter(player, true);
    this.e = makeFighter(enemy, false);
    this.coinTile = coinTile;
    this.xpTile = xpTile;
    this.coinMult = coinMult;
    this.xpMult = xpMult;
    this.items = { ...items };
    this.aiNoise = aiNoise;
    this.mode = mode;
    this.pref = pref;
    this.pet = player.pet ? { ...player.pet, wait: player.pet.every } : null; // linh thú đi cùng ta
    this.move = mode === 'gauge' ? moveOf(enemy) : null; // chiêu riêng của chủ tướng (moves.js)
    this.moveWait = this.move ? this.move.first || 0 : 0;
    this.phase = false; // Độc Cô Ma Quân đã nhập ma, Xích Diện Hổ đã nổi giận
    this.gauge = 0;                              // 0..1, thanh hành động của địch
    this.gaugeTime = enemy.gaugeTime || 40;      // số giây để đầy nếu ta đứng yên
    this.enemyActs = 0;
    this.dotClock = 0;
    this.freezeLeft = { p: 0, e: 0 };
    this.turn = 'p';
    this.turnCount = 1;
    // số nước ta được đi mỗi lượt (quái mạnh đánh theo lượt: STRONG_PACE.n) và số nước đã đi trong lượt này
    this.pace = mode === 'turn' && enemy.strong ? STRONG.pace : 1;
    this.paced = 0;
    this.flags = { skill: false, item: false };
    this.over = false;
    this.winner = null;
    this.earned = { coins: 0, xp: 0 };
    // của người chơi, để tính thành tựu; moves, skills, breaks, cuts, ults: số liệu để cân bằng (tools/autoplay.mjs)
    this.stats = { damageDealt: 0, maxCombo: 0, crits: 0, bigGroup: 0, moves: 0, skills: 0, eSkills: 0, breaks: 0, cuts: 0, ults: 0 };
    this.armPowers();
  }

  // Quái mạnh: cương khí chỉ bật khi ta đã học chiêu Phá cương (2 vạch); vận công khi quái từ cấp CHARGE_LEVEL và ta có chiêu cắt ngang
  armPowers() {
    const e = this.e;
    if (!e.strong) return;
    const knows = (f) => this.p.skills.some((id) => SKILLS[id] && f(this.sk(this.p, id)));
    if (knows((s) => s.pha)) { e.guardOn = true; e.guardUp = true; }
    if (e.ult > 0 && e.level >= CHARGE_LEVEL && knows((s) => s.cut)) {
      e.chargeOn = true;
      e.chargeNext = CHARGE_FIRST[this.mode] || CHARGE_FIRST.turn;
    }
  }

  fighter(who) { return who === 'p' ? this.p : this.e; }
  other(who) { return who === 'p' ? 'e' : 'p'; }
  // Chiêu của một bên: người chơi có thể đã chỉnh theo nhánh kỹ năng
  sk(f, id) { return (f.table && f.table[id]) || SKILLS[id]; }

  isFrozen(who) { return this.mode === 'gauge' ? this.freezeLeft[who] > 0 : this.fighter(who).status.frozen; }

  snap() {
    const s = (f, who) => ({
      hp: f.hp, maxHp: f.maxHp, armor: f.armor, energy: f.energy, morale: f.morale,
      status: {
        burn: f.status.burn ? f.status.burn.turns : 0, poison: f.status.poison ? f.status.poison.turns : 0, frozen: this.isFrozen(who), dodge: f.status.dodge,
        guard: f.guardOn && f.guardUp, vuln: f.guardOn && !f.guardUp ? f.vuln : 0, charge: f.charging,
        mirror: f.mirror, rage: f.rage > 0,
      },
    });
    return { p: s(this.p, 'p'), e: s(this.e, 'e') };
  }

  checkOver(events) {
    if (this.over) return true;
    if (this.p.hp <= 0 && this.e.hp > 0 && this.p.passive.revive && !this.p.revived) { // Bất Khuất: gục một lần thì đứng dậy
      this.p.revived = true;
      this.p.hp = Math.max(1, Math.round(this.p.maxHp * this.p.passive.revive));
      events.push({ type: 'revive', who: 'p', amount: this.p.hp, snap: this.snap() });
      return false;
    }
    if (this.p.hp <= 0 && this.e.hp > 0 && this.pet && this.pet.revive && !this.pet.used) { // Niết Bàn: Phượng Hoàng đỡ dậy một lần
      this.pet.used = true;
      this.p.hp = Math.max(1, Math.round(this.p.maxHp * this.pet.revive));
      events.push({ type: 'revive', who: 'p', by: 'pet', amount: this.p.hp, snap: this.snap() });
      return false;
    }
    if (this.e.hp <= 0) { this.over = true; this.winner = 'p'; }
    else if (this.p.hp <= 0) { this.over = true; this.winner = 'e'; }
    if (this.over) events.push({ type: 'end', winner: this.winner });
    return this.over;
  }

  // ---- Sát thương ----
  // Né đòn: áp cho đòn kiếm và tuyệt chiêu nhắm vào địch (bỏng, độc thì không né được)
  tryDodge(attWho) {
    const att = this.fighter(attWho);
    const def = this.fighter(this.other(attWho));
    if (def.status.dodge > 0) { def.status.dodge--; return true; }
    if (def.passive.evade && this.rng() < def.passive.evade) return true;
    return def.eva > 0 && this.rng() < dodgeChance(att.acc, def.eva);
  }

  // ignoreGuard: chiêu 3 vạch xuyên qua cương khí
  // element, crit: hệ và tỉ lệ chí mạng riêng (linh thú); critPlus: chí mạng cộng thêm của chiêu
  damage(attWho, raw, { source = 'tile', pierce = false, noDodge = false, ignoreGuard = false, element = null, crit: ownCrit = null, critPlus = 0 } = {}) {
    const att = this.fighter(attWho);
    const def = this.fighter(this.other(attWho));
    if (def.hp <= 0) return { amount: 0, absorbed: 0 };
    if ((source === 'tile' || source === 'skill') && !noDodge && this.tryDodge(attWho)) return { amount: 0, absorbed: 0, dodged: true };
    const em = elementMult(element || att.element, def.element); // khắc hệ: +10% công, bị khắc: -10%
    const chance = (ownCrit ?? att.crit) + critPlus;
    const crit = chance > 0 && this.rng() < chance;
    let dmg = raw * em * (1 + att.rage) * (crit ? CRIT_MULT + (ownCrit === null ? att.critDmg : 0) : 1);
    if (!pierce) { const K = defK(att.level); dmg = (dmg * K) / (K + def.def); }
    let guarded = false;
    if (def.guardOn) {
      if (def.guardUp && !ignoreGuard && GUARD_CUT[source]) { dmg *= 1 - GUARD_CUT[source]; guarded = true; }
      if (!def.guardUp && def.vuln > 0) dmg *= 1 + BREAK_VULN;
    }
    dmg = Math.max(1, Math.round(dmg));
    let absorbed = 0;
    if (!pierce && def.armor > 0) {
      absorbed = Math.min(def.armor, dmg);
      def.armor -= absorbed;
      dmg -= absorbed;
    }
    def.hp = Math.max(0, def.hp - dmg);
    if (attWho === 'p') { this.stats.damageDealt += dmg + absorbed; if (crit) this.stats.crits++; }
    const out = { amount: dmg, absorbed, elem: em, crit, guarded, vuln: def.guardOn && !def.guardUp && def.vuln > 0 };
    // dội lại kẻ đánh: gương nước của chủ tướng (không giết được người), giáp phản của Thủy Thuẫn
    let back = def.mirror > 0 && source !== 'pet' ? Math.min(att.hp - 1, Math.round((dmg + absorbed) * def.reflect)) : 0;
    if (def.thorn > 0 && absorbed > 0) back += Math.round(absorbed * def.thorn);
    if (def.armor <= 0) def.thorn = 0;
    if (back > 0) { att.hp = Math.max(0, att.hp - back); out.back = back; }
    return out;
  }

  // ---- Hiệu ứng của một nhóm ô ----
  // combo: đợt thứ mấy trong nước đi (0 là bộ do chính tay người đi xếp, từ 1 là ô rơi liên hoàn)
  applyGroup(who, group, combo = 0) {
    const a = this.fighter(who);
    const n = group.size;
    // Ăn bộ nào tính bộ đó: ô rơi tạo bộ mới (liên hoàn) cũng chỉ tính đúng như một lần ăn, không nhân thêm
    const fx = { kind: group.type, who, size: n };
    switch (group.type) {
      case 'dao': {
        // xung trận (hào khí đầy, kiếm gấp đôi) chỉ dùng cho bộ kiếm tự tay xếp; ô rơi liên hoàn không đụng tới hào khí; bị né thì giữ nguyên hào khí
        const rally = combo === 0 && a.morale >= MAX_MORALE;
        const raw = a.atk * DAO_MULT * (n / 3) * (1 + (a.passive.daoBonus || 0)) * (rally ? MORALE_MULT : 1);
        const d = this.damage(who, raw, { source: 'tile' });
        const used = rally && !d.dodged;
        if (used) a.morale = 0;
        Object.assign(fx, d, { rally: used });
        break;
      }
      case 'khien': {
        const cap = Math.round(a.vit * TILE_FX.cap);
        const before = a.armor;
        a.armor = Math.max(a.armor, Math.min(cap, a.armor + Math.round(a.vit * TILE_FX.armor * n)));
        fx.amount = a.armor - before;
        break;
      }
      case 'sam': {
        const heal = Math.round(a.vit * TILE_FX.heal * n * (1 + (a.passive.healBonus || 0)));
        const real = Math.min(a.maxHp - a.hp, heal);
        a.hp += real;
        fx.amount = real;
        break;
      }
      case 'phu': {
        // theo số ô; hệ Thủy được thêm đúng 50% (giữ phần lẻ: 3 ô được 4,5 điểm)
        const gain = (n < 3 ? (energyGain(3) * n) / 3 : energyGain(n)) * (1 + (a.passive.energyBonus || 0)); // ô thần nổ trúng 1, 2 ô phù: tính theo phần
        const real = Math.min(a.maxEnergy - a.energy, gain);
        a.energy += real;
        fx.amount = real;
        break;
      }
      case 'trong': {
        const real = Math.min(MAX_MORALE - a.morale, n * (1 + (a.passive.moraleBonus || 0))); // hệ Hỏa ăn được thêm đúng 50%
        a.morale += real;
        fx.amount = real;
        break;
      }
      case 'tien': {
        if (a.isPlayer) {
          const v = Math.round(n * this.coinTile * this.coinMult);
          this.earned.coins += v;
          fx.amount = v;
        } else fx.amount = 0;
        break;
      }
      case 'ngoc': {
        if (a.isPlayer) {
          const v = Math.round(n * this.xpTile * this.xpMult);
          this.earned.xp += v;
          fx.amount = v;
        } else fx.amount = 0;
        break;
      }
      default:
        fx.amount = 0;
    }
    return fx;
  }

  // ---- Người chơi / AI đổi chỗ 2 ô ----
  trySwap(a, b) {
    if (this.over) return { valid: false, reason: 'over' };
    if (this.mode === 'gauge' && this.isFrozen(this.turn)) return { valid: false, reason: 'frozen' };
    if (!isAdjacent(a, b)) return { valid: false, reason: 'adjacent' };
    if (this.grid[a[0]][a[1]].lock || this.grid[b[0]][b[1]].lock) return { valid: false, reason: 'locked' };
    swapCells(this.grid, a, b);
    const groups = findGroups(this.grid);
    if (!groups.length) {
      swapCells(this.grid, a, b);
      return { valid: false, reason: 'nomatch' };
    }
    const who = this.turn;
    if (who === 'p') this.stats.moves++;
    const events = [{ type: 'swap', who, a, b }];
    let combo = 0;
    let extra = false;
    let current = groups;
    while (current.length) {
      // bộ từ 5 ô để lại một ô thần; ăn trúng ô thần thì các ô chung quanh nổ theo, mỗi loại tính như ăn chừng đó ô
      const keep = specialsFrom(current, combo ? [] : [a, b]);
      const { bursts, blasts } = hasSpecial(this.grid) ? expandBlasts(this.grid, current) : { bursts: [], blasts: [] };
      const all = bursts.length ? [...current, ...bursts] : current;
      const fx = all.map((g) => this.applyGroup(who, g, g.burst ? combo + 1 : combo));
      if (who === 'p') for (const g of current) this.stats.bigGroup = Math.max(this.stats.bigGroup, g.size);
      if (current.some((g) => g.size >= 4)) extra = true;
      const defused = all.some((g) => g.cells.some(([r, c]) => this.grid[r][c].bomb));
      const freed = this.freeNear(all);
      const res = clearAndCollapse(this.grid, all, this.rng, TILE_TYPES, keep);
      events.push({ type: 'cascade', who, combo, groups: all, fx, blasts, defused, freed, ...res, snap: this.snap() });
      combo++;
      current = findGroups(this.grid);
    }
    if (who === 'p') this.stats.maxCombo = Math.max(this.stats.maxCombo, combo);
    if (this.checkOver(events)) return { valid: true, events };
    if (who === 'p') {
      this.afterMove(events);
      if (this.over) return { valid: true, events };
    }
    if (findMoves(this.grid).length === 0 && this.clearLocks()) events.push({ type: 'marks', marks: this.marks() });
    if (findMoves(this.grid).length === 0) {
      shuffleGrid(this.grid, this.rng, TILE_TYPES);
      events.push({ type: 'shuffle', grid: this.grid.map((row) => row.map((t) => ({ ...t }))) });
    }
    if (this.mode === 'gauge') {
      if (extra) {
        this.gauge = Math.max(0, this.gauge - GAUGE_PUSH);
        events.push({ type: 'extra', who, push: true });
      } else if (!this.isFrozen('e')) this.gauge = Math.min(1, this.gauge + GAUGE_STEP); // đầy thì tick() kế tiếp địch ra đòn
    } else if (extra) {
      this.flags = { skill: false, item: false };
      events.push({ type: 'extra', who });
    } else if (who === 'p' && ++this.paced < this.pace) {
      // quái mạnh chậm tay: ta đi tiếp nước kế trong cùng lượt
      this.flags = { skill: false, item: false };
      events.push({ type: 'pace', who, left: this.pace - this.paced });
    } else {
      this.endTurn(events);
    }
    return { valid: true, events };
  }

  // ---- Ô bị lưới, băng, bùa của chủ tướng ----
  // Dấu trên các ô để màn hình vẽ: { số hiệu ô: { lock, ice, bomb } }
  marks() {
    const out = {};
    for (const row of this.grid) for (const t of row) if (t.lock || t.bomb) out[t.id] = { lock: t.lock || 0, ice: !!t.ice, bomb: t.bomb || 0 };
    return out;
  }
  clearLocks() {
    let n = 0;
    for (const row of this.grid) for (const t of row) if (t.lock) { delete t.lock; delete t.ice; n++; }
    return n;
  }
  // Ăn bộ sát bên ô bị khoá thì gỡ khoá. Trả về số hiệu các ô vừa gỡ
  freeNear(groups) {
    const out = [];
    for (const g of groups) for (const [r, c] of g.cells) for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      const t = this.grid[y] && this.grid[y][x];
      if (t && t.lock) { delete t.lock; delete t.ice; out.push(t.id); }
    }
    return out;
  }
  // Sau mỗi nước đi của ta: hồi máu (nhánh Trường Lưu), linh thú ra đòn, lưới và băng tan dần, bùa đếm ngược
  afterMove(events) {
    const p = this.p;
    if (p.passive.regen && p.hp < p.maxHp) {
      const real = Math.min(p.maxHp - p.hp, Math.max(1, Math.round(p.maxHp * p.passive.regen)));
      p.hp += real;
      events.push({ type: 'regen', who: 'p', amount: real, snap: this.snap() });
    }
    if (this.pet && --this.pet.wait <= 0) {
      this.pet.wait = this.pet.every;
      this.petAct(events);
      if (this.over) return;
    }
    let changed = false;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const t = this.grid[r][c];
      if (t.lock) { changed = true; if (--t.lock <= 0) { delete t.lock; delete t.ice; } }
      if (!t.bomb) continue;
      changed = true;
      if (--t.bomb > 0) continue;
      delete t.bomb;
      let amount = Math.max(1, Math.round(p.maxHp * BOSS_MOVES.phan_quan.blast));
      const absorbed = Math.min(p.armor, amount);
      p.armor -= absorbed;
      amount -= absorbed;
      p.hp = Math.max(0, p.hp - amount);
      events.push({ type: 'boom', who: 'e', r, c, amount, absorbed, snap: this.snap() });
      if (this.checkOver(events)) return;
    }
    if (changed) events.push({ type: 'marks', marks: this.marks() });
  }
  // Làm đối thủ của `who` đứng yên (đóng băng, tê liệt)
  hold(who, fx) {
    const foe = this.other(who);
    const t = this.fighter(foe);
    const tough = t.strong && !t.isPlayer;
    if (this.mode === 'gauge') this.freezeLeft[foe] = FREEZE_SECONDS[foe] * (tough ? STRONG.freeze : 1);
    else if (tough && t.resist > 0 && !t.status.frozen) { fx.resisted = true; return; }
    else {
      t.status.frozen = true;
      if (tough) t.resist = STRONG.resist;
    }
    fx.held = true;
  }
  petAct(events) {
    const { pet, p, e } = this;
    const fx = { ...this.damage('p', p.atk * pet.dmg, { source: 'pet', noDodge: true, element: pet.element, crit: pet.crit }) };
    if (pet.burn) {
      const dmg = Math.max(1, Math.round(p.atk * pet.burn[0] * elementMult(pet.element, e.element)));
      const old = e.status.burn;
      if (!old || old.dmg * old.turns < dmg * pet.burn[1]) { e.status.burn = { dmg, turns: pet.burn[1] }; fx.burn = true; }
    }
    if (pet.heal) { const real = Math.min(p.maxHp - p.hp, Math.round(p.vit * pet.heal)); p.hp += real; fx.healed = real; }
    if (pet.armor) { const before = p.armor; p.armor = Math.max(before, Math.min(Math.round(p.vit * TILE_FX.cap), before + Math.round(p.vit * pet.armor))); fx.armorGain = p.armor - before; }
    if (pet.energy) { const real = Math.min(p.maxEnergy - p.energy, pet.energy); p.energy += real; fx.energy = real; }
    if (pet.cleanse && (p.status.burn || p.status.poison)) { p.status.burn = null; p.status.poison = null; fx.cleansed = true; }
    if (pet.stun && e.hp > 0 && this.rng() < pet.stun) this.hold('p', fx);
    events.push({ type: 'pet', who: 'p', id: pet.id, name: pet.name, act: pet.act, ...fx, snap: this.snap() });
    this.checkOver(events);
  }

  endTurn(events) {
    this.paced = 0;
    this.turn = this.other(this.turn);
    this.turnCount++;
    this.beginTurn(events, 0);
  }

  // Bỏng/độc tính một nhịp. Trả về true nếu trận kết thúc.
  tickDots(who, events) {
    const f = this.fighter(who);
    for (const kind of ['burn', 'poison']) {
      const st = f.status[kind];
      if (!st) continue;
      const amount = Math.min(f.hp, st.dmg);
      f.hp -= amount;
      st.turns--;
      if (st.turns <= 0) f.status[kind] = null;
      events.push({ type: 'dot', who, kind, amount, snap: this.snap() });
      if (this.checkOver(events)) return true;
    }
    return false;
  }

  beginTurn(events, depth) {
    const who = this.turn;
    const f = this.fighter(who);
    this.flags = { skill: false, item: false };
    if (this.turnCount >= FATIGUE_TURN) {
      const amount = Math.min(f.hp, Math.max(1, Math.round(f.maxHp * 0.01 * (this.turnCount - FATIGUE_TURN + 2))));
      f.hp -= amount;
      events.push({ type: 'dot', who, kind: 'fatigue', amount, snap: this.snap() });
      if (this.checkOver(events)) return;
    }
    if (this.tickDots(who, events)) return;
    if (f.resist > 0 && !f.status.frozen) f.resist--;
    if (f.status.frozen && depth < 2) {
      f.status.frozen = false;
      events.push({ type: 'skip', who, snap: this.snap() });
      this.turn = this.other(who);
      this.turnCount++;
      this.beginTurn(events, depth + 1);
      return;
    }
    // quái mạnh: cương khí hồi, vận công; lần ra tay này dùng để vận công hay tung tuyệt kỹ thì nhường lượt luôn
    if (depth < 6 && this.powerTick(who, events)) {
      if (this.over) return;
      this.turn = this.other(who);
      this.turnCount++;
      this.beginTurn(events, depth + 1);
      return;
    }
    if (f.strong && !f.isPlayer) f.energy = Math.min(f.maxEnergy, f.energy + STRONG.turnEnergy);
    events.push({ type: 'turn', who });
  }

  // Đầu mỗi lần ra tay của quái mạnh: sơ hở hết dần, cương khí hồi lại, vận công và tung tuyệt kỹ.
  // Trả về true nếu lần ra tay này đã dùng để vận công / tung tuyệt kỹ (không đánh thường nữa).
  powerTick(who, events) {
    const f = this.fighter(who);
    if (f.guardOn && !f.guardUp) {
      if (f.vuln > 0) f.vuln--;
      if (--f.guardBack <= 0) {
        f.guardUp = true;
        f.vuln = 0;
        events.push({ type: 'guard', who, up: true, snap: this.snap() });
      }
    }
    if (!f.chargeOn) return false;
    if (f.charging > 0) {
      f.charging--;
      if (f.charging > 0) {
        events.push({ type: 'charge', who, left: f.charging, snap: this.snap() });
        return true;
      }
      f.chargeNext = CHARGE_EVERY[this.mode] || CHARGE_EVERY.turn;
      this.ultimate(who, events);
      return true;
    }
    if (--f.chargeNext <= 0) {
      f.charging = CHARGE_LEN[this.mode] || CHARGE_LEN.turn;
      events.push({ type: 'charge', who, left: f.charging, start: true, snap: this.snap() });
      return true;
    }
    return false;
  }

  // Tuyệt kỹ sau khi vận công đủ: mất một phần lớn sinh lực tối đa, không né được, giáp đỡ được.
  // Quái thấp cấp hơn ta thì yếu đi, cao cấp hơn thì mạnh thêm.
  ultimate(who, events) {
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const lv = Math.max(0.5, Math.min(1.3, 1 + 0.04 * (a.level - t.level)));
    let dmg = Math.max(1, Math.round(t.maxHp * a.ult * lv));
    const absorbed = Math.min(t.armor, dmg);
    t.armor -= absorbed;
    dmg -= absorbed;
    t.hp = Math.max(0, t.hp - dmg);
    if (who === 'e') this.stats.ults++;
    events.push({ type: 'ult', who, amount: dmg, absorbed, snap: this.snap() });
    this.checkOver(events);
  }

  // ---- Chế độ thanh hành động ----
  // Trôi dt giây: bỏng/độc, đóng băng, thanh của địch. Trả về sự kiện phát sinh (thường là rỗng).
  tick(dt) {
    const events = [];
    if (this.over || this.mode !== 'gauge' || !(dt > 0)) return events;
    this.dotClock += dt;
    while (this.dotClock >= DOT_SECONDS) {
      this.dotClock -= DOT_SECONDS;
      for (const who of ['e', 'p']) if (this.tickDots(who, events)) return events;
    }
    const froze = Math.min(this.freezeLeft.e, dt);
    this.freezeLeft.e -= froze;
    this.freezeLeft.p = Math.max(0, this.freezeLeft.p - dt);
    this.gauge += (dt - froze) / this.gaugeTime;
    if (this.gauge >= 1) {
      this.gauge = 0;
      this.enemyAct(events);
    }
    return events;
  }

  // Địch ra tay: vận công (quái mạnh), hoặc dùng chiêu nếu đủ linh khí rồi đánh một đòn. Không đụng vào bàn cờ của người chơi.
  enemyAct(events) {
    const e = this.e;
    this.enemyActs++;
    this.turnCount++;
    this.flags = { skill: false, item: false };
    e.energy = Math.min(e.maxEnergy, e.energy + ENEMY_ENERGY);
    this.turn = 'e';
    if (e.mirror > 0) e.mirror--;
    if (this.powerTick('e', events) || this.bossMove(events)) { this.turn = 'p'; return; }
    const sk = this.aiChooseSkill();
    if (sk) events.push(...this.useSkill(sk).events);
    if (!this.over) {
      const rage = 1 + RAGE.step * Math.max(0, this.enemyActs - RAGE.act + 1);
      const fx = this.damage('e', e.atk * STRIKE_MULT * rage, { source: 'tile' });
      events.push({ type: 'strike', who: 'e', ...fx, snap: this.snap() });
      this.checkOver(events);
    }
    this.turn = 'p';
  }

  // Chiêu riêng của chủ tướng (moves.js). Trả về true nếu lần ra tay này đã dùng để tung chiêu (không đánh thường nữa).
  bossMove(events) {
    const mv = this.move;
    if (!mv || this.over) return false;
    const { e } = this;
    const key = this.moveKey || (this.moveKey = Object.keys(BOSS_MOVES).find((k) => BOSS_MOVES[k] === mv));
    if (mv.once && !this.phase) {
      if (e.hp > e.maxHp * mv.once) return false;
      this.phase = true;
      if (mv.rage) e.rage = mv.rage;
      if (mv.phase) {
        e.status.burn = null; e.status.poison = null;
        this.freezeLeft.e = 0;
        if (e.guardOn) { e.guardUp = true; e.vuln = 0; }
        this.moveWait = mv.every;
      }
      events.push({ type: 'move', who: 'e', key, snap: this.snap() });
      return !!mv.phase; // nổi giận thì đánh luôn, nhập ma thì mất một lần ra tay
    }
    if (mv.once && !mv.phase) return false;
    if (--this.moveWait > 0) return false;
    this.moveWait = mv.every;
    const id = mv.phase ? DEMON_MOVES[Math.floor(this.rng() * DEMON_MOVES.length)] : key;
    const m = BOSS_MOVES[id];
    const p = this.p;
    const ev = { type: 'move', who: 'e', key: id };
    if (m.heal) {
      const real = Math.min(e.maxHp - e.hp, Math.round(e.maxHp * m.heal * (e.status.burn ? 0.5 : 1)));
      e.hp += real;
      ev.healed = real;
    }
    if (m.dodge) e.status.dodge = m.dodge;
    if (m.armor) { ev.armorGain = Math.round(e.maxHp * m.armor); e.armor = Math.max(e.armor, ev.armorGain); }
    if (m.poison) p.status.poison = { dmg: Math.max(1, Math.round(e.atk * m.poison[0] * elementMult(e.element, p.element))), turns: m.poison[1] };
    if (m.mirror) { e.mirror = m.mirror; e.reflect = m.reflect; }
    if (m.drain) {
      const d = Math.min(p.energy, m.drain);
      p.energy -= d;
      e.energy = Math.min(e.maxEnergy, e.energy + d);
      ev.drained = d;
    }
    if (m.shatter) { ev.shattered = p.armor; p.armor = 0; p.thorn = 0; }
    const free = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const t = this.grid[r][c]; if (!t.lock && !t.bomb && !t.sp) free.push([r, c]); }
    for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
    if (m.lock) {
      const picked = free.slice(0, m.lock).map(([r, c]) => this.grid[r][c]);
      for (const t of picked) { t.lock = m.turns; if (m.ice) t.ice = true; }
      // luôn chừa lại vài nước đi được
      while (picked.length && findMoves(this.grid).length < 3) { const t = picked.pop(); delete t.lock; delete t.ice; }
    }
    if (m.bomb && free.length) { const [r, c] = free[0]; this.grid[r][c].bomb = m.bomb; ev.cell = [r, c]; }
    if (m.steal) {
      const cells = free.filter(([r, c]) => this.grid[r][c].type === 'dao').slice(0, m.steal);
      ev.from = cells;
      ev.retyped = retype(this.grid, cells, this.rng, TILE_TYPES);
      if (findMoves(this.grid).length === 0) shuffleGrid(this.grid, this.rng, TILE_TYPES);
      ev.types = Object.fromEntries(this.grid.flat().map((t) => [t.id, t.type]));
      Object.assign(ev, this.damage('e', e.atk * STRIKE_MULT * m.stealDmg * Math.max(1, cells.length), { source: 'skill', noDodge: true }));
    }
    ev.marks = this.marks();
    ev.snap = this.snap();
    events.push(ev);
    this.checkOver(events);
    return true;
  }

  // ---- Tuyệt chiêu ----
  canUseSkill(skillId) {
    const f = this.fighter(this.turn);
    const sk = this.sk(f, skillId);
    if (this.over || !sk || !f.skills.includes(skillId) || f.energy < sk.cost) return false;
    // Thanh hành động: ta dùng chiêu lúc nào cũng được, miễn đủ linh khí và không bị đóng băng
    return this.mode === 'gauge' ? !this.isFrozen(this.turn) : !this.flags.skill;
  }

  useSkill(skillId) {
    if (!this.canUseSkill(skillId)) return { ok: false, events: [] };
    const who = this.turn;
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const sk = this.sk(a, skillId);
    a.energy -= sk.cost;
    this.flags.skill = true;
    if (who === 'p') this.stats.skills++; else this.stats.eSkills++;
    const fx = { who, skillId };
    // tuyệt chiêu nhắm vào địch có thể bị né: né rồi thì không trúng sát thương lẫn hiệu ứng (chiêu 2, 3 vạch thì không né được)
    const offensive = !!(sk.dmg || sk.dot || sk.freeze || sk.drain);
    const missed = offensive && t.hp > 0 && !sk.pha && !sk.doan && this.tryDodge(who);
    if (missed) fx.dodged = true;
    // hào khí đầy: tuyệt chiêu có sát thương cũng mạnh gấp đôi (cả thiêu đốt kèm theo), dùng hết hào khí; bị né thì giữ hào khí
    const rally = !!sk.dmg && !missed && a.morale >= MAX_MORALE;
    if (rally) { a.morale = 0; fx.rally = true; }
    const rm = rally ? MORALE_MULT : 1;
    // Phá cương: vỡ cương khí trước rồi mới chém, nên chính chiêu này đã ăn trọn sát thương và sơ hở
    if (sk.pha && !missed && t.guardOn) {
      if (t.guardUp) { fx.broke = true; if (who === 'p') this.stats.breaks++; }
      t.guardUp = false;
      t.guardBack = GUARD_BACK[this.mode] || GUARD_BACK.turn;
      t.vuln = (VULN_ACTS[this.mode] || VULN_ACTS.turn) + (sk.vulnPlus || 0);
    }
    if (sk.dmg && !missed) Object.assign(fx, this.damage(who, a.atk * sk.dmg * rm, { source: 'skill', pierce: !!sk.pierce, noDodge: true, ignoreGuard: !!sk.doan, critPlus: sk.critPlus || 0 }));
    if (missed) { /* trượt: bỏ qua hiệu ứng lên địch */ } else if (sk.dot) {
      t.status[sk.dot.kind] = { dmg: Math.max(1, Math.round(a.atk * sk.dot.mult * rm * elementMult(a.element, t.element))), turns: sk.dot.turns };
    }
    // Chiêu 2 vạch (Phá cương) và 3 vạch (Đoạn mạch) cắt ngang vận công; địch mất luôn lần ra tay kế tiếp
    if (!missed && t.charging > 0 && sk.cut) {
      t.charging = 0;
      t.chargeNext = CHARGE_EVERY[this.mode] || CHARGE_EVERY.turn;
      fx.interrupted = true;
      if (who === 'p') this.stats.cuts++;
      if (this.mode === 'gauge') this.gauge = 0;
      else t.status.frozen = true;
    }
    // Quái mạnh vững hơn: đóng băng, tê liệt chỉ giữ chân nửa thời gian ở trận thanh hành động
    if (sk.freeze && !missed) this.hold(who, fx);
    // đòn chém nặng: trận thanh hành động thì thanh của địch bị đẩy lùi
    if (sk.push && !missed && this.mode === 'gauge' && who === 'p') { this.gauge = Math.max(0, this.gauge - sk.push); fx.push = sk.push; }
    if (sk.drain && !missed) {
      const d = Math.min(t.energy, sk.drain);
      t.energy -= d;
      a.energy = Math.min(a.maxEnergy, a.energy + d);
      fx.drained = d;
    }
    // hồi máu: chiêu hồi máu, hoặc hút lại một phần sát thương vừa gây ra (nhánh Huyết Đao)
    const heal = (sk.heal ? Math.round(a.vit * sk.heal) : 0) + (sk.leech && !missed ? Math.round((fx.amount || 0) * sk.leech) : 0);
    if (heal > 0) {
      const real = Math.min(a.maxHp - a.hp, heal);
      a.hp += real;
      fx.healed = real;
    }
    if (sk.refund && !missed) a.energy = Math.min(a.maxEnergy, a.energy + sk.refund);
    if (sk.gainMorale) a.morale = Math.min(MAX_MORALE, a.morale + sk.gainMorale);
    if (sk.thorn) a.thorn = sk.thorn;
    if (sk.armor) {
      const before = a.armor;
      a.armor = Math.min(Math.round(a.vit * 0.6), a.armor + Math.round(a.vit * sk.armor));
      fx.armorGain = a.armor - before;
    }
    if (sk.cleanse) { a.status.burn = null; a.status.poison = null; a.status.frozen = false; this.freezeLeft[who] = 0; }
    if (sk.dodge) a.status.dodge = sk.dodge;
    const events = [{ type: 'skill', ...fx, snap: this.snap() }];
    this.checkOver(events);
    return { ok: true, events };
  }

  // ---- Vật phẩm tiêu hao (chỉ người chơi) ----
  canUseItem(itemId) {
    return !this.over && this.turn === 'p' && !this.flags.item && (this.items[itemId] || 0) > 0 && ITEMS[itemId]?.use;
  }

  useItem(itemId) {
    if (!this.canUseItem(itemId)) return { ok: false, events: [] };
    const u = ITEMS[itemId].use;
    const p = this.p;
    this.items[itemId]--;
    this.flags.item = true;
    const fx = { who: 'p', itemId };
    if (u.heal) {
      const real = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * u.heal));
      p.hp += real;
      fx.healed = real;
    }
    if (u.energy) {
      const real = Math.min(p.maxEnergy - p.energy, u.energy);
      p.energy += real;
      fx.energy = real;
    }
    return { ok: true, events: [{ type: 'item', ...fx, snap: this.snap() }] };
  }

  // ---- AI ----
  // Linh khí cần giữ để cắt ngang vận công: đang vận công, hoặc sắp vận công (còn ≤ 2 lần ra tay)
  cutReserve(a, t) {
    // để dành từ sớm (CUT_SAVE lần ra tay trước khi địch vận công) thì mới kịp gom đủ linh khí
    if (!t.chargeOn || !(t.charging > 0 || t.chargeNext <= CUT_SAVE[this.mode])) return 0;
    const cuts = a.skills.filter((id) => this.sk(a, id).cut);
    return cuts.length ? Math.min(...cuts.map((id) => this.sk(a, id).cost)) : 0;
  }

  // Chiêu cấp bách: cắt ngang vận công, giải bỏng/độc, cứu máu. Không có thì null.
  aiUrgentSkill() {
    const who = this.turn;
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const usable = a.skills.filter((id) => this.canUseSkill(id));
    if (!usable.length) return null;
    const S = (id) => this.sk(a, id);
    // địch đang vận công: cắt ngang. Chiêu vừa cắt vừa phá được cương khí thì ưu tiên, rồi tới chiêu mạnh nhất
    if (t.charging > 0) {
      const cuts = usable.filter((id) => S(id).cut);
      if (cuts.length) {
        const val = (id) => (S(id).pha && t.guardUp ? 100 : 0) + (S(id).dmg || 0);
        return cuts.sort((x, y) => val(y) - val(x))[0];
      }
      // không cắt được mà tuyệt kỹ sắp tới: dựng giáp đỡ
      const shield = usable.find((id) => S(id).armor);
      if (shield && t.charging === 1 && a.armor < a.maxHp * 0.2) return shield;
    }
    // bỏng, độc đang ăn máu: dùng đúng chiêu giải được (chiêu có cleanse), không phải chiêu hồi máu
    const cleanse = usable.find((id) => S(id).cleanse);
    if (cleanse && (a.status.burn || a.status.poison)) {
      const left = ['burn', 'poison'].reduce((s, k) => s + (a.status[k] ? a.status[k].dmg * a.status[k].turns : 0), 0);
      if (left >= a.hp * 0.25 || a.hp < a.maxHp * 0.6) return cleanse;
    }
    const hpRatio = a.hp / a.maxHp;
    if (hpRatio < 0.45) {
      const heal = usable.find((id) => S(id).heal);
      const guard = usable.find((id) => S(id).armor);
      if (heal) return heal;
      if (guard && a.armor < a.maxHp * 0.2) return guard;
    }
    return null;
  }

  // save: linh khí muốn để dành (cho chiêu người chơi chọn ở bảng Tự động)
  aiChooseSkill({ save = 0 } = {}) {
    const who = this.turn;
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const usable = a.skills.filter((id) => this.canUseSkill(id));
    if (!usable.length) return null;
    const S = (id) => this.sk(a, id);
    const urgent = this.aiUrgentSkill();
    if (urgent) return urgent;
    if (a.smart >= 2) {
      // Đối thủ đầy hào khí (đòn tới mạnh gấp đôi): dựng giáp trước nếu có chiêu giáp
      const rallyNext = t.morale >= MAX_MORALE;
      const guard = usable.find((id) => S(id).armor);
      if (guard && rallyNext && a.armor < a.maxHp * 0.15 && a.energy - S(guard).cost >= save) return guard;
    }
    // linh khí phải giữ lại: để cắt vận công sắp tới, hoặc cho chiêu người chơi đã chọn
    const keep = Math.max(save, this.cutReserve(a, t));
    const can = (id) => a.energy - S(id).cost >= keep - 1e-9;
    // Hộ thể cương khí còn: chỉ phá bằng chiêu 2 vạch, còn lại để dành linh khí (đánh vào cương khí rất phí)
    if (t.guardOn && t.guardUp) {
      const brk = usable.filter((id) => S(id).pha && can(id)).sort((x, y) => (S(y).dmg || 0) - (S(x).dmg || 0));
      if (brk.length) return brk[0];
      // không phá được (chưa đủ vạch): chỉ tung chiêu xuyên cương khí, hoặc chiêu thường khi linh khí đã đầy, kẻo phí
      const pierce = usable.filter((id) => S(id).doan && can(id));
      if (pierce.length && a.energy >= a.maxEnergy - 1e-9) return pierce[0];
      if (a.energy < a.maxEnergy - 1e-9) return null;
    }
    if (a.smart >= 2) {
      // Đối thủ sắp xung trận hoặc đủ linh khí ra chiêu lớn: đóng băng / làm tê liệt để cắt lượt
      const tMax = t.skills.length ? Math.max(...t.skills.map((id) => this.sk(t, id).cost)) : 999;
      const lock = usable.find((id) => S(id).freeze && can(id));
      if (lock && !t.chargeOn && !this.isFrozen(this.other(who)) && (t.morale >= MAX_MORALE - 1 || t.energy >= tMax)) return lock;
    }
    // chiêu hồi máu, dựng giáp không tính là đòn đánh; Hồi Xuân nhánh Thủy Kiếm chỉ dùng để đánh khi máu cũng đã hụt
    const help = (k) => (k.heal && (!k.dmg || a.hp > a.maxHp * 0.85)) || (k.armor && !k.dmg);
    const offensive = usable.filter((id) => !help(S(id)) && !(S(id).dodge && a.status.dodge > 0) && can(id)
      && !(a.smart >= 2 && S(id).dot && !S(id).dmg && t.status[S(id).dot.kind])); // đang bỏng thì khỏi đốt thêm
    if (!offensive.length) {
      // chỉ có chiêu hồi máu, dựng giáp (Thủy): linh khí đầy mà máu đã hụt thì dùng cho khỏi phí
      const heal = usable.find((id) => (S(id).heal || S(id).armor) && can(id));
      if (heal && a.energy >= a.maxEnergy - 1e-9 && (a.hp < a.maxHp * 0.8 || (S(heal).armor && a.armor < a.maxHp * 0.1))) return heal;
      return null;
    }
    const best = offensive.sort((x, y) => S(y).cost - S(x).cost)[0];
    const maxCost = Math.max(...a.skills.map((id) => S(id).cost));
    const killShot = S(best).dmg && a.atk * S(best).dmg * 0.7 >= t.hp + t.armor;
    if (t.mirror > 0 && !killShot) return null; // đang có gương nước: đợi tan rồi hãy đánh
    // trận sắp ngã ngũ (một bên còn ít máu) thì chiêu lớn không kịp tích: dùng ngay chiêu đang có
    const hurry = t.hp < t.maxHp * 0.3 || a.hp < a.maxHp * 0.3;
    const full = a.energy >= a.maxEnergy - 1e-9;
    if (killShot || full || hurry || a.energy >= maxCost) return best;
    // đối thủ đang lộ sơ hở (vừa vỡ cương khí): dồn chiêu
    if (t.guardOn && !t.guardUp && t.vuln > 0) return best;
    // khôn: đang đầy hào khí thì tung chiêu luôn (gấp đôi)
    if (a.smart >= 2 && S(best).dmg && a.morale >= MAX_MORALE) return best;
    return this.rng() < 0.55 ? best : null;
  }

  // Trọng số từng loại ô theo tình thế của một bên, nhân theo lối đánh
  aiWeights(who) {
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const maxCost = a.skills.length ? Math.max(...a.skills.map((id) => this.sk(a, id).cost)) : 99;
    const w = {
      dao: a.morale >= MAX_MORALE ? 6 : 3,
      trong: a.morale < MAX_MORALE ? 1.5 : 0.1,
      sam: ((a.maxHp - a.hp) / a.maxHp) * 4,
      khien: a.armor < a.maxHp * 0.2 ? 1.2 : 0.2,
      phu: a.energy < maxCost ? 2.1 : 0.4,
      tien: a.isPlayer ? 0.6 : 0.15, // quân địch ăn tiền, ngọc không được gì
      ngoc: a.isPlayer ? 0.6 : 0.15,
    };
    if (a.style) for (const k of Object.keys(a.style)) if (k in w) w[k] *= a.style[k];
    // đối thủ còn cương khí: kiếm chém vào gần như vô ích, gom linh khí để phá; đang vận công mà chưa đủ linh khí cắt ngang thì gom gấp
    if (t.guardOn && t.guardUp) { w.dao *= 0.45; if (a.energy < a.maxEnergy) w.phu *= 1.6; }
    if (a.energy < this.cutReserve(a, t)) w.phu *= t.charging > 0 ? 1.8 : 1.4;
    if (t.guardOn && !t.guardUp && t.vuln > 0) w.dao *= 1.3;
    if (t.mirror > 0) w.dao *= 0.5;
    const pf = who === 'p' && this.pref;
    if (pf && pf.order) {
      // thứ tự tự đặt: ô đứng đầu nặng nhất. Vẫn giữ vài phản xạ: hào khí đầy thì thôi ăn rượu, linh khí đầy thì thôi ăn phù, đầy máu thì thôi ăn sâm
      const n = pf.order.length;
      pf.order.forEach((k, i) => { w[k] = 1 + ((n - 1 - i) * 7) / Math.max(1, n - 1); });
      if (a.morale >= MAX_MORALE) w.trong *= 0.15;
      if (a.energy >= a.maxEnergy) w.phu *= 0.15;
      if (a.hp >= a.maxHp) w.sam *= 0.15;
    }
    if (pf && pf.lowHpSam && a.hp < a.maxHp * 0.4) w.sam = Math.max(...Object.values(w)) + 2;
    return w;
  }
  // Điểm cộng cho bộ từ 4 ô (được thêm lượt): người chơi có thể bật ưu tiên hẳn, hoặc tắt để ăn đúng thứ tự (chỉ còn phân định khi bằng điểm)
  extraBonus(who) {
    const pf = who === 'p' && this.pref;
    return pf ? (pf.prefer45 ? 16 : 0.05) : 6;
  }
  // Nước tốt nhất trong các nước được thêm lượt; không có thì null
  aiExtraMove() {
    const who = this.turn;
    let best = null;
    let bestScore = -Infinity;
    for (const m of findMoves(this.grid)) {
      const pv = previewMove(this.grid, m.a, m.b);
      if (!pv.steps.some((gs) => gs.some((g) => g.size >= 4))) continue;
      const sc = this.aiScore(who, pv.steps).score;
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    return best;
  }

  // Điểm của các bộ ăn được trong một nước (steps: từng đợt liên hoàn). Tính cả hào khí đầy làm kiếm gấp đôi và đòn kết liễu.
  aiScore(who, steps) {
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const w = this.aiWeights(who);
    let score = 0;
    let dmg = 0;
    let morale = a.morale;
    let extra = false;
    steps.forEach((groups, step) => {
      for (const g of groups) {
        if (g.size >= 4) { extra = true; score += this.extraBonus(who); }
        if (g.type === 'trong') morale = Math.min(MAX_MORALE, morale + g.size * (1 + (a.passive.moraleBonus || 0)));
        if (g.type === 'dao') {
          const rally = step === 0 && morale >= MAX_MORALE; // chỉ bộ tự tay xếp mới xung trận
          if (rally) morale = 0;
          dmg += a.atk * DAO_MULT * (g.size / 3) * (1 + (a.passive.daoBonus || 0)) * (rally ? MORALE_MULT : 1);
          score += (rally ? 6 : 3) * (w.dao / (a.morale >= MAX_MORALE ? 6 : 3)) * g.size;
        } else score += (w[g.type] || 0) * g.size;
      }
    });
    if (dmg > 0) {
      const K = defK(a.level);
      let est = (dmg * elementMult(a.element, t.element) * K) / (K + t.def);
      if (t.guardOn && t.guardUp) est *= 1 - GUARD_CUT.tile;
      else if (t.guardOn && t.vuln > 0) est *= 1 + BREAK_VULN;
      if (est * 0.85 >= t.hp + t.armor) score += 30;
    }
    return { score, extra };
  }

  // Mối nguy lớn nhất đối thủ có được trên bàn sau nước đi của ta (chỉ tính nước trước mắt)
  aiThreat(who, grid) {
    const o = this.other(who);
    let worst = 0;
    for (const m of findMoves(grid)) worst = Math.max(worst, this.aiScore(o, [m.groups]).score);
    return worst;
  }

  // Trận chủ tướng: gỡ bùa sắp nổ là việc gấp nhất, gỡ lưới, băng cũng có ích
  markScore(m, groups) {
    let score = 0;
    const at = (r, c) => { // ô nằm ở (r, c) sau khi đổi chỗ
      const [y, x] = r === m.a[0] && c === m.a[1] ? m.b : r === m.b[0] && c === m.b[1] ? m.a : [r, c];
      return this.grid[y] && this.grid[y][x];
    };
    for (const g of groups || []) for (const [r, c] of g.cells) {
      const t = at(r, c);
      if (t && t.bomb) score += t.bomb <= 2 ? 80 : 14;
      for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) { const q = at(y, x); if (q && q.lock) score += 0.5; }
    }
    return score;
  }
  // Nước ăn được ô có bùa sắp nổ; không có thì null (nút Tự đánh ưu tiên nước này)
  aiDefuse() {
    if (!this.move || !this.grid.some((row) => row.some((t) => t.bomb && t.bomb <= 2))) return null;
    let best = null;
    let bestScore = 60;
    for (const m of findMoves(this.grid)) { const sc = this.markScore(m, m.groups); if (sc > bestScore) { bestScore = sc; best = m; } }
    return best;
  }

  aiChooseMove() {
    const who = this.turn;
    const a = this.fighter(who);
    const moves = findMoves(this.grid);
    if (!moves.length) return null;
    const smart = a.smart ?? 1;
    const noise = smart >= 2 ? Math.min(this.aiNoise, 0.6) : smart === 1 ? Math.min(this.aiNoise, 1.2) : this.aiNoise;
    let best = null;
    let bestScore = -Infinity;
    for (const m of moves) {
      let score;
      if (smart <= 0) score = this.aiScore(who, [m.groups]).score;
      else {
        const pv = previewMove(this.grid, m.a, m.b);
        const r = this.aiScore(who, pv.steps);
        score = r.score + (this.move && who === 'p' ? this.markScore(m, pv.steps[0]) : 0);
        // nhìn thêm nước đáp: ta được thêm lượt thì cộng nước kế của ta, không thì trừ mối nguy của đối thủ
        if (smart >= 2 && this.mode === 'turn') {
          if (r.extra) {
            let next = 0;
            for (const m2 of findMoves(pv.grid)) next = Math.max(next, this.aiScore(who, [m2.groups]).score);
            score += 0.5 * next;
          } else score -= 0.55 * this.aiThreat(who, pv.grid);
        }
      }
      score += this.rng() * noise;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    return best;
  }

  // Một lượt hành động của AI (dùng chiêu nếu hợp lý rồi đi một nước)
  aiAct(side = 'e') {
    const events = [];
    if (this.over || this.turn !== side || (this.mode === 'gauge' && this.isFrozen(side))) return events;
    const sk = this.aiChooseSkill();
    if (sk) {
      const r = this.useSkill(sk);
      events.push(...r.events);
      if (this.over) return events;
    }
    const m = this.aiChooseMove();
    if (m) {
      const r = this.trySwap(m.a, m.b);
      events.push(...r.events);
    }
    return events;
  }
}

// Cho AI đánh thay người chơi đến hết trận (test, mô phỏng). moveSec: số giây người chơi cần cho mỗi nước đi.
// decide(b): cách chọn của người chơi (mặc định AI như nút Tự đánh không chỉnh gì); trả về { item } | { skill } | { move } | null
export function runAuto(b, moveSec = 2.5, maxSteps = 3000, decide = null) {
  let steps = 0;
  let seconds = 0;
  const playerStep = () => {
    if (!decide) return b.aiAct('p');
    // như nút Tự đánh: mỗi bước một việc (uống thuốc / dùng chiêu / đi một nước)
    for (let i = 0; i < 4 && !b.over && b.turn === 'p'; i++) {
      const d = decide(b);
      if (!d) return;
      if (d.item) b.useItem(d.item);
      else if (d.skill) { if (!b.useSkill(d.skill).ok) { const m = b.aiChooseMove(); if (m) b.trySwap(m.a, m.b); return; } } else { b.trySwap(d.move.a, d.move.b); return; }
    }
  };
  while (!b.over && steps++ < maxSteps) {
    if (b.mode === 'gauge') {
      for (let t = 0; t < moveSec && !b.over; t += 0.5) { b.tick(0.5); seconds += 0.5; }
      if (!b.over && !b.isFrozen('p')) playerStep();
    } else if (b.turn === 'p') playerStep();
    else b.aiAct(b.turn);
  }
  return { steps, seconds };
}
