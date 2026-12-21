// Logic trận đấu. Thuần logic: UI gọi hàm, nhận về danh sách sự kiện để vẽ hoạt ảnh.
// Hai chế độ:
//  - 'gauge' (chiến dịch): ta đi liên tục, địch có thanh hành động đầy dần theo giây và theo số nước ta đi, đầy thì ra đòn.
//    UI gọi tick(dt).
//  - 'turn'  (lôi đài): hai bên thay phiên nhau đi trên cùng một bàn.
import {
  createGrid, findGroups, findMoves, clearAndCollapse, shuffleGrid, isAdjacent, swapCells, previewMove,
} from './board.js';
import { TILE_TYPES, ROWS, COLS, MAX_ENERGY, MAX_MORALE, SKILLS, ITEMS, elementMult, dodgeChance, defK, energyGain } from './data.js';

// Hằng số cân bằng
const HEAL_PER_TILE = 0.025;   // mỗi ô sâm hồi 2.5% máu tối đa
const ARMOR_PER_TILE = 0.02;   // mỗi ô khiên cho giáp 2% máu tối đa
const ARMOR_CAP = 0.25;        // giáp từ khiên tối đa 25% máu
const DAO_MULT = 1.2;          // hệ số sát thương của ô đao
export const FATIGUE_TURN = 50; // từ lượt này trở đi cả hai bên bị "kiệt sức" để trận không kéo dài vô tận

export const CRIT_MULT = 1.5;  // chí mạng
export const MORALE_MULT = 2;  // hào khí đầy: đòn kế tiếp (bộ kiếm hoặc tuyệt chiêu có sát thương) mạnh gấp đôi
// Chế độ thanh hành động
export const GAUGE_STEP = 0.22;     // mỗi nước đi của ta cộng 22% thanh địch (để đi nhanh hay chậm đều công bằng)
export const GAUGE_PUSH = 0.15;     // xếp từ 4 ô: không cộng mà đẩy lùi 15%
export const STRIKE_MULT = 2.6;     // đòn của địch mỗi khi thanh đầy (nhân với công)
const ENEMY_ENERGY = 3;             // linh khí địch tự tích sau mỗi lần ra tay (1/4 vạch, bằng người chơi ăn 3 ô)
export const DOT_SECONDS = 3;       // bỏng/độc: 3 giây tính một "lượt"
const FREEZE_SECONDS = { p: 2.5, e: 5 }; // đóng băng: ta khựng tay / thanh của địch đứng yên
const RAGE_ACT = 16;                // từ lần ra tay này địch mạnh dần để trận không kéo dài mãi
const RAGE_STEP = 0.15;

export function makeFighter(spec, isPlayer) {
  return {
    name: spec.name,
    element: spec.element,
    level: spec.level || 1,
    maxHp: spec.hp,
    hp: spec.hp,
    atk: spec.atk,
    def: spec.def,
    armor: 0,
    energy: Math.min(MAX_ENERGY, spec.energy || 0),
    maxEnergy: MAX_ENERGY,
    morale: 0,
    crit: spec.crit || 0,
    acc: spec.acc || 0, // chính xác & né tránh: chỉ tính cho đòn kiếm
    eva: spec.eva || 0,
    skills: spec.skills || [],
    passive: spec.passive || {},
    status: { burn: null, poison: null, frozen: false, dodge: 0 },
    isPlayer,
    // AI: smart 0 chỉ nhìn nước trước mắt, 1 tính cả ô rơi liên hoàn, 2 tính thêm nước đáp của đối thủ (phá bộ 4, giữ máu)
    smart: spec.smart ?? 1,
    style: spec.style || null, // lối đánh: hệ số nhân trọng số từng loại ô (cung thủ ham kiếm, hổ ham hào khí…)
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
    this.gauge = 0;                              // 0..1, thanh hành động của địch
    this.gaugeTime = enemy.gaugeTime || 40;      // số giây để đầy nếu ta đứng yên
    this.enemyActs = 0;
    this.dotClock = 0;
    this.freezeLeft = { p: 0, e: 0 };
    this.turn = 'p';
    this.turnCount = 1;
    this.flags = { skill: false, item: false };
    this.over = false;
    this.winner = null;
    this.earned = { coins: 0, xp: 0 };
    this.stats = { damageDealt: 0, maxCombo: 0, crits: 0, bigGroup: 0 }; // của người chơi, để tính thành tựu
  }

  fighter(who) { return who === 'p' ? this.p : this.e; }
  other(who) { return who === 'p' ? 'e' : 'p'; }

  isFrozen(who) { return this.mode === 'gauge' ? this.freezeLeft[who] > 0 : this.fighter(who).status.frozen; }

  snap() {
    const s = (f, who) => ({
      hp: f.hp, maxHp: f.maxHp, armor: f.armor, energy: f.energy, morale: f.morale,
      status: { burn: f.status.burn ? f.status.burn.turns : 0, poison: f.status.poison ? f.status.poison.turns : 0, frozen: this.isFrozen(who), dodge: f.status.dodge },
    });
    return { p: s(this.p, 'p'), e: s(this.e, 'e') };
  }

  checkOver(events) {
    if (this.over) return true;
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

  damage(attWho, raw, { source = 'tile', pierce = false, noDodge = false } = {}) {
    const att = this.fighter(attWho);
    const def = this.fighter(this.other(attWho));
    if (def.hp <= 0) return { amount: 0, absorbed: 0 };
    if ((source === 'tile' || source === 'skill') && !noDodge && this.tryDodge(attWho)) return { amount: 0, absorbed: 0, dodged: true };
    const em = elementMult(att.element, def.element);
    const crit = att.crit > 0 && this.rng() < att.crit;
    let dmg = raw * em * (crit ? CRIT_MULT : 1);
    if (!pierce) { const K = defK(att.level); dmg = (dmg * K) / (K + def.def); }
    dmg = Math.max(1, Math.round(dmg));
    let absorbed = 0;
    if (!pierce && def.armor > 0) {
      absorbed = Math.min(def.armor, dmg);
      def.armor -= absorbed;
      dmg -= absorbed;
    }
    def.hp = Math.max(0, def.hp - dmg);
    if (attWho === 'p') { this.stats.damageDealt += dmg + absorbed; if (crit) this.stats.crits++; }
    return { amount: dmg, absorbed, elem: em, crit };
  }

  // ---- Hiệu ứng của một nhóm ô ----
  applyGroup(who, group) {
    const a = this.fighter(who);
    const n = group.size;
    // Ăn bộ nào tính bộ đó: ô rơi tạo bộ mới (liên hoàn) cũng chỉ tính đúng như một lần ăn, không nhân thêm
    const fx = { kind: group.type, who, size: n };
    switch (group.type) {
      case 'dao': {
        const rally = a.morale >= MAX_MORALE; // xung trận: dùng hết hào khí
        if (rally) a.morale = 0;
        const raw = a.atk * DAO_MULT * (n / 3) * (1 + (a.passive.daoBonus || 0)) * (rally ? MORALE_MULT : 1);
        Object.assign(fx, this.damage(who, raw, { source: 'tile' }), { rally });
        break;
      }
      case 'khien': {
        const cap = Math.round(a.maxHp * ARMOR_CAP);
        const before = a.armor;
        a.armor = Math.max(a.armor, Math.min(cap, a.armor + Math.round(a.maxHp * ARMOR_PER_TILE * n)));
        fx.amount = a.armor - before;
        break;
      }
      case 'sam': {
        const heal = Math.round(a.maxHp * HEAL_PER_TILE * n * (1 + (a.passive.healBonus || 0)));
        const real = Math.min(a.maxHp - a.hp, heal);
        a.hp += real;
        fx.amount = real;
        break;
      }
      case 'phu': {
        const gain = Math.round(energyGain(n) * (1 + (a.passive.energyBonus || 0))); // theo số ô, hệ Thủy được thêm
        const real = Math.min(a.maxEnergy - a.energy, gain);
        a.energy += real;
        fx.amount = real;
        break;
      }
      case 'trong': {
        const real = Math.min(MAX_MORALE - a.morale, Math.round(n * (1 + (a.passive.moraleBonus || 0)))); // hệ Hỏa ăn được nhiều hơn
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
    swapCells(this.grid, a, b);
    const groups = findGroups(this.grid);
    if (!groups.length) {
      swapCells(this.grid, a, b);
      return { valid: false, reason: 'nomatch' };
    }
    const who = this.turn;
    const events = [{ type: 'swap', who, a, b }];
    let combo = 0;
    let extra = false;
    let current = groups;
    while (current.length) {
      const fx = current.map((g) => this.applyGroup(who, g));
      if (who === 'p') for (const g of current) this.stats.bigGroup = Math.max(this.stats.bigGroup, g.size);
      if (current.some((g) => g.size >= 4)) extra = true;
      const res = clearAndCollapse(this.grid, current, this.rng, TILE_TYPES);
      events.push({ type: 'cascade', who, combo, groups: current, fx, ...res, snap: this.snap() });
      combo++;
      current = findGroups(this.grid);
    }
    if (who === 'p') this.stats.maxCombo = Math.max(this.stats.maxCombo, combo);
    if (this.checkOver(events)) return { valid: true, events };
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
    } else {
      this.endTurn(events);
    }
    return { valid: true, events };
  }

  endTurn(events) {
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
    if (f.status.frozen && depth < 2) {
      f.status.frozen = false;
      events.push({ type: 'skip', who, snap: this.snap() });
      this.turn = this.other(who);
      this.turnCount++;
      this.beginTurn(events, depth + 1);
      return;
    }
    events.push({ type: 'turn', who });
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

  // Địch ra tay: dùng chiêu nếu đủ linh khí, rồi đánh một đòn. Không đụng vào bàn cờ của người chơi.
  enemyAct(events) {
    const e = this.e;
    this.enemyActs++;
    this.turnCount++;
    this.flags = { skill: false, item: false };
    e.energy = Math.min(e.maxEnergy, e.energy + ENEMY_ENERGY);
    this.turn = 'e';
    const sk = this.aiChooseSkill();
    if (sk) events.push(...this.useSkill(sk).events);
    if (!this.over) {
      const rage = 1 + RAGE_STEP * Math.max(0, this.enemyActs - RAGE_ACT + 1);
      const fx = this.damage('e', e.atk * STRIKE_MULT * rage, { source: 'tile' });
      events.push({ type: 'strike', who: 'e', ...fx, snap: this.snap() });
      this.checkOver(events);
    }
    this.turn = 'p';
  }

  // ---- Tuyệt chiêu ----
  canUseSkill(skillId) {
    const f = this.fighter(this.turn);
    const sk = SKILLS[skillId];
    if (this.over || !sk || !f.skills.includes(skillId) || f.energy < sk.cost) return false;
    // Thanh hành động: ta dùng chiêu lúc nào cũng được, miễn đủ linh khí và không bị đóng băng
    return this.mode === 'gauge' ? !this.isFrozen(this.turn) : !this.flags.skill;
  }

  useSkill(skillId) {
    if (!this.canUseSkill(skillId)) return { ok: false, events: [] };
    const who = this.turn;
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const sk = SKILLS[skillId];
    a.energy -= sk.cost;
    this.flags.skill = true;
    const fx = { who, skillId };
    // hào khí đầy: tuyệt chiêu có sát thương cũng mạnh gấp đôi (cả thiêu đốt kèm theo), dùng hết hào khí
    const rally = !!sk.dmg && a.morale >= MAX_MORALE;
    if (rally) { a.morale = 0; fx.rally = true; }
    const rm = rally ? MORALE_MULT : 1;
    // tuyệt chiêu nhắm vào địch có thể bị né: né rồi thì không trúng sát thương lẫn hiệu ứng
    const offensive = !!(sk.dmg || sk.dot || sk.freeze || sk.drain);
    const missed = offensive && t.hp > 0 && this.tryDodge(who);
    if (missed) fx.dodged = true;
    if (sk.dmg && !missed) Object.assign(fx, this.damage(who, a.atk * sk.dmg * rm, { source: 'skill', pierce: !!sk.pierce, noDodge: true }));
    if (missed) { /* trượt: bỏ qua hiệu ứng lên địch */ } else if (sk.dot) t.status[sk.dot.kind] = { dmg: Math.max(1, Math.round(a.atk * sk.dot.mult * rm)), turns: sk.dot.turns };
    if (sk.freeze && !missed) {
      if (this.mode === 'gauge') this.freezeLeft[this.other(who)] = FREEZE_SECONDS[this.other(who)];
      else t.status.frozen = true;
    }
    if (sk.drain && !missed) {
      const d = Math.min(t.energy, sk.drain);
      t.energy -= d;
      a.energy = Math.min(a.maxEnergy, a.energy + d);
      fx.drained = d;
    }
    if (sk.heal) {
      const real = Math.min(a.maxHp - a.hp, Math.round(a.maxHp * sk.heal));
      a.hp += real;
      fx.healed = real;
    }
    if (sk.armor) {
      const before = a.armor;
      a.armor = Math.min(Math.round(a.maxHp * 0.6), a.armor + Math.round(a.maxHp * sk.armor));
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
  aiChooseSkill() {
    const who = this.turn;
    const a = this.fighter(who);
    const t = this.fighter(this.other(who));
    const usable = a.skills.filter((id) => this.canUseSkill(id));
    if (!usable.length) return null;
    const hpRatio = a.hp / a.maxHp;
    const defensive = usable.filter((id) => SKILLS[id].heal || SKILLS[id].armor);
    if (defensive.length && (hpRatio < 0.45 || ((a.status.burn || a.status.poison) && usable.some((id) => SKILLS[id].cleanse)))) {
      return defensive.sort((x, y) => SKILLS[y].cost - SKILLS[x].cost)[0];
    }
    if (a.smart >= 2) {
      // Đối thủ đầy hào khí (đòn tới mạnh gấp đôi): dựng giáp trước nếu có chiêu giáp
      const rallyNext = t.morale >= MAX_MORALE;
      const guard = usable.find((id) => SKILLS[id].armor);
      if (guard && rallyNext && a.armor < a.maxHp * 0.15) return guard;
      // Đối thủ sắp xung trận hoặc đủ linh khí ra chiêu lớn: đóng băng / làm tê liệt để cắt lượt
      const tMax = t.skills.length ? Math.max(...t.skills.map((id) => SKILLS[id].cost)) : 999;
      const lock = usable.find((id) => SKILLS[id].freeze);
      if (lock && !this.isFrozen(this.other(who)) && (t.morale >= MAX_MORALE - 1 || t.energy >= tMax)) return lock;
    }
    const offensive = usable.filter((id) => !SKILLS[id].heal && !SKILLS[id].armor && !(SKILLS[id].dodge && a.status.dodge > 0)
      && !(a.smart >= 2 && SKILLS[id].dot && !SKILLS[id].dmg && t.status[SKILLS[id].dot.kind])); // đang bỏng thì khỏi đốt thêm
    if (!offensive.length) return null;
    const best = offensive.sort((x, y) => SKILLS[y].cost - SKILLS[x].cost)[0];
    const maxCost = Math.max(...a.skills.map((id) => SKILLS[id].cost));
    const killShot = SKILLS[best].dmg && a.atk * SKILLS[best].dmg * 0.7 >= t.hp + t.armor;
    if (killShot || a.energy >= maxCost || this.rng() < 0.55) return best;
    // khôn: đang đầy hào khí thì tung chiêu luôn (gấp đôi), còn lại để dành linh khí cho chiêu lớn
    if (a.smart >= 2 && SKILLS[best].dmg && a.morale >= MAX_MORALE) return best;
    return null;
  }

  // Trọng số từng loại ô theo tình thế của một bên, nhân theo lối đánh
  aiWeights(who) {
    const a = this.fighter(who);
    const maxCost = a.skills.length ? Math.max(...a.skills.map((id) => SKILLS[id].cost)) : 99;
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
    for (const groups of steps) {
      for (const g of groups) {
        if (g.size >= 4) { extra = true; score += this.extraBonus(who); }
        if (g.type === 'trong') morale = Math.min(MAX_MORALE, morale + Math.round(g.size * (1 + (a.passive.moraleBonus || 0))));
        if (g.type === 'dao') {
          const rally = morale >= MAX_MORALE;
          if (rally) morale = 0;
          dmg += a.atk * DAO_MULT * (g.size / 3) * (1 + (a.passive.daoBonus || 0)) * (rally ? MORALE_MULT : 1);
          score += (rally ? 6 : 3) * (w.dao / (a.morale >= MAX_MORALE ? 6 : 3)) * g.size;
        } else score += (w[g.type] || 0) * g.size;
      }
    }
    if (dmg > 0) {
      const K = defK(a.level);
      const est = (dmg * elementMult(a.element, t.element) * K) / (K + t.def);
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
        score = r.score;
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
export function runAuto(b, moveSec = 3.5, maxSteps = 3000) {
  let steps = 0;
  let seconds = 0;
  while (!b.over && steps++ < maxSteps) {
    if (b.mode === 'gauge') {
      for (let t = 0; t < moveSec && !b.over; t += 0.5) { b.tick(0.5); seconds += 0.5; }
      b.aiAct('p');
    } else b.aiAct(b.turn);
  }
  return { steps, seconds };
}
