// Nhân vật máy trên bản đồ: đi lại, khinh công nhảy giữa các bậc, tự đánh quái thường, cường hoá đồ, nói vài câu.
// Họ chỉ đánh quái thường (không đụng tinh anh, phó tướng, chủ tướng), không giành quái người chơi đang nhắm hay đứng gần,
// và nhường ngay khi người chơi vào trận với con quái họ đang đánh. Quái họ hạ cũng hiện lại ngay ở chỗ cũ như thường.
// Luật (danh sách, cấp, cường hoá, lời nói) ở bots.js; tệp này lo chuyển động, hiệu ứng và vẽ.
import { botRoster, botState, botKill, botEnhance, botLine, BOT_ENH_EVERY } from './bots.js';
import { drawFigure } from './art/chars.js';
import { loadHK } from './art/sprites.js';
import { weaponColor } from './art/glow.js';
import { glowTier } from './data.js';
import { roundRectPath, clamp } from './art/draw.js';

const MAX_FIGHTS = 2;         // cùng lúc tối đa chừng này người đánh quái
const WALK = 56;              // tốc độ đi dạo
const RUN = 82;               // tốc độ chạy tới quái
const VIEW = 230;              // chừng nửa màn hình quanh nhân vật: hay lảng vảng, đánh quái trong tầm này cho bạn thấy
const NEAR_HERO = 120;        // quái cùng tầng đứng gần người chơi chừng này thì để dành cho người chơi (khác tầng: một nửa)
const TRAIL = { hoa: '#ffae4a', loi: '#d2a8ff', thuy: '#8fe0ff' };
const GAP = 26;                // chọn chỗ đứng / chỗ đi tới: cách người máy khác (cùng tầng) ít nhất chừng này, khỏi chồng lên nhau
const GREET_GAP = 5000;        // chào người chơi: cả bản đồ tối đa một câu mỗi 5 giây
const BUBBLE_NEAR = 100;       // đã có người máy khác đang nói trong khoảng này thì thôi không nói (bóng chữ không đè nhau)
let lastGreet = -1e9;          // lần chào gần nhất (giữ qua các lần vào trận rồi quay lại bản đồ)
const rand = (a, b) => a + Math.random() * (b - a);
// Chỗ của người máy o: đang nhảy thì chỗ đáp, đang đi thì chỗ sẽ tới, không thì chỗ đang đứng
const spotOf = (o) => (o.jump ? [o.jump.si, o.jump.x1] : [o.si, o.mode === 'walk' && o.walkTo != null ? o.walkTo : o.x]);
// Dời x (trên tầng si, trong khoảng [a, z]) tới chỗ trống gần nhất, cách mọi người máy khác trong list ít nhất GAP
export function spaced(list, b, si, x, a, z) {
  const taken = [];
  for (const o of list) { if (o === b) continue; const [os, ox] = spotOf(o); if (os === si) taken.push(ox); }
  const free = (p) => taken.every((t) => Math.abs(t - p) >= GAP);
  if (free(x)) return x;
  for (let k = 1; k <= 16; k++) {
    for (const sg of [1, -1]) {
      const p = x + sg * k * (GAP / 2);
      if (p >= a && p <= z && free(p)) return p;
    }
  }
  return x; // tầng chật quá: đành đứng gần
}
const lerp = (a, b, k) => a + (b - a) * k;

// xRange(): [trái, phải] vùng được đi (trước cổng trại khi cổng chưa mở, tránh chỗ chủ tướng)
// isHeroTarget(m): người chơi (hoặc treo máy) đang nhắm con này; persist(): lưu game
export function createBots({ S, session, surfaces, monsters, hero, halfOf, tagH, xRange, surfOf, isHeroTarget, persist }) {
  const roster = botRoster(session.tIndex);
  loadHK(roster.map((r) => r.art));
  const byId = new Map(roster.map((r) => [r.id, r]));
  // trạng thái chạy (vị trí, việc đang làm) giữ trong session để đánh trận xong quay lại vẫn còn; cấp và đồ lưu ở S.bots
  if (!Array.isArray(session.bots) || session.bots.length !== roster.length || session.bots.some((b) => !byId.has(b.id))) {
    const made = [];
    roster.forEach((r, i) => made.push(spawn(r, i, made)));
    session.bots = made;
  }
  const bots = session.bots;
  for (const m of monsters) { m.bot = null; m.anim = null; m.dying = 0; }
  for (const b of bots) {
    b.r = byId.get(b.id);
    b.st = botState(S, b.r);
    b.look = { hk: b.r.art, kind: 'soldier', look: b.id.length % 8 };
    if (b.jump) { b.jump = null; b.y = surfaces[b.si].y; }
    if (b.mode !== 'walk') { b.mode = 'idle'; b.wait = rand(0.3, 2); }
    b.m = null; b.fight = null; b.enh = null; b.anim = null;
  }
  const fx = [];     // tia lửa, bụi
  const texts = [];  // số sát thương bay lên
  const slashes = [];
  let dirty = false;
  let savedAt = performance.now();

  // ---------- Khởi tạo ----------
  function usable() {
    const [lo, hi] = xRange();
    const out = [];
    surfaces.forEach((s, i) => {
      const a = Math.max(s.x + 14, lo);
      const z = Math.min(s.x + s.w - 14, hi);
      if (z - a >= 30) out.push({ i, a, z });
    });
    return out;
  }
  function spawn(r, i, made) {
    const list = usable();
    const plats = list.filter((u) => u.i !== 0);
    const u = (i % 3 === 2 && plats.length ? plats[Math.floor(Math.random() * plats.length)] : list.find((q) => q.i === 0)) || list[0] || { i: 0, a: 80, z: 400 };
    let x = rand(u.a, u.z);
    if (Math.abs(x - hero.x) < 90) x = clamp(x + (x < hero.x ? -110 : 110), u.a, u.z);
    x = spaced(made, null, u.i, x, u.a, u.z);
    return { id: r.id, x, y: surfaces[u.i].y, si: u.i, facing: Math.random() < 0.5 ? -1 : 1, phase: 0, mode: 'idle', wait: rand(0.5, 3), walkTo: null, jump: null, sayIn: rand(6, 30), greetAt: 0, enhIn: rand(...BOT_ENH_EVERY) * Math.random() + 20 };
  }
  const bounds = (si) => {
    const [lo, hi] = xRange();
    const s = surfaces[si];
    return [Math.max(s.x + 12, lo), Math.min(s.x + s.w - 12, hi)];
  };
  const play = (o, s, d, now) => { o.anim = { s, t0: now, d }; };
  // nói một câu (bóng chữ trên đầu); người máy khác gần đó đang nói hay đang cường hoá thì thôi, trả false
  const say = (b, text, now, dur = 3400) => {
    if (!text) return false;
    for (const o of bots) {
      if (o === b || Math.abs(o.x - b.x) >= BUBBLE_NEAR || Math.abs(o.y - b.y) >= 60) continue;
      if (o.mode === 'enh' || (o.say && now < o.say.until)) return false;
    }
    b.say = { text, t0: now, until: now + dur };
    return true;
  };
  function dust(x, y, n = 6) {
    for (let i = 0; i < n; i++) fx.push({ k: 'dust', x: x + rand(-8, 8), y: y - 2, vx: rand(-30, 30), vy: rand(-40, -15), g: 60, life: 0.5, age: 0 });
  }
  function burst(x, y, color, n = 14, speed = 90) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      fx.push({ k: 'spark', x, y, vx: Math.cos(a) * speed * rand(0.5, 1), vy: Math.sin(a) * speed * rand(0.5, 1) - 40, g: 120, life: rand(0.5, 0.9), age: 0, c: color });
    }
  }
  function number(x, y, text, color, big = false) {
    texts.push({ x: x + rand(-6, 6), y, text, color, big, age: 0, life: 1 });
  }
  function leap(b, si, x) {
    const y1 = surfaces[si].y;
    const dist = Math.hypot(x - b.x, y1 - b.y);
    b.jump = { x0: b.x, y0: b.y, x1: x, y1, si, t: 0, d: clamp(0.42 + dist / 650, 0.5, 1), h: Math.max(34, Math.max(0, b.y - y1) * 0.8 + 28) };
    b.facing = Math.sign(x - b.x) || b.facing;
    dust(b.x, b.y, 5);
  }
  function walkTo(b, x, speed, dt) {
    const d = x - b.x;
    if (Math.abs(d) < 2) return true;
    const step = Math.min(Math.abs(d), speed * dt);
    b.x += Math.sign(d) * step;
    b.phase += step * 0.075;
    b.facing = Math.sign(d);
    b.moving = true;
    return false;
  }
  const fighting = () => bots.filter((b) => b.mode === 'hunt' || b.mode === 'fight').length;
  const sameLevel = (a, y) => Math.abs(a - y) < 30;

  // ---------- Chọn việc ----------
  function pickTarget(b) {
    const [lo, hi] = xRange();
    let best = null;
    let bestD = Infinity;
    for (const m of monsters) {
      if (!m.alive || m.k == null || m.fixed || m.champ || m.bot || m.dying || m.stun > 0) continue;
      if (m.x < lo || m.x > hi || isHeroTarget(m)) continue;
      if (Math.abs(m.x - hero.x) < (Math.abs(m.y - hero.y) < 30 ? NEAR_HERO : NEAR_HERO / 2)) continue;
      const d = Math.abs(m.x - b.x) + Math.abs(m.y - b.y) * 1.5 - (Math.abs(m.x - hero.x) < VIEW ? 160 : 0);
      if (d < bestD && d < 700) { bestD = d; best = m; }
    }
    return best;
  }
  function roam(b) {
    const list = usable();
    // hay đi về phía bạn đang đứng (nhưng không đứng đè lên), cho bản đồ quanh bạn đông vui
    if (Math.random() < 0.4) {
      const near = list.map((u) => ({ ...u, a: Math.max(u.a, hero.x - VIEW), z: Math.min(u.z, hero.x + VIEW) })).filter((u) => u.z - u.a > 40);
      const u = near.find((q) => q.i === b.si) || (near.length && Math.random() < 0.5 ? near[Math.floor(Math.random() * near.length)] : null);
      if (u) {
        let x = rand(u.a, u.z);
        if (Math.abs(x - hero.x) < 60) x = clamp(hero.x + (x < hero.x ? -70 : 70), u.a, u.z);
        x = spaced(bots, b, u.i, x, u.a, u.z);
        if (u.i === b.si) { b.walkTo = x; b.mode = 'walk'; return; }
        if (Math.abs(x - b.x) < 320) { leap(b, u.i, x); b.mode = 'walk'; b.walkTo = null; return; }
      }
    }
    const others = list.filter((u) => u.i !== b.si && Math.abs((u.a + u.z) / 2 - b.x) < 300);
    if (others.length && Math.random() < 0.28) {
      const u = others[Math.floor(Math.random() * others.length)];
      leap(b, u.i, spaced(bots, b, u.i, rand(u.a, u.z), u.a, u.z));
      b.mode = 'walk';
      b.walkTo = null;
      return;
    }
    const [a, z] = bounds(b.si);
    let x = clamp(b.x + rand(-170, 170), a, z);
    // không dừng chân đè lên nhân vật của người chơi
    if (sameLevel(hero.y, b.y) && Math.abs(x - hero.x) < 50) x = clamp(hero.x + (x < hero.x ? -60 : 60), a, z);
    b.walkTo = spaced(bots, b, b.si, x, a, z);
    b.mode = 'walk';
  }
  function standX(b, m) {
    const si = surfOf(m.x, m.y);
    const [a, z] = bounds(si);
    const gap = halfOf(m) + 30;
    let side = b.x <= m.x ? -1 : 1;
    let x = m.x + side * gap;
    if (x < a || x > z) { side = -side; x = m.x + side * gap; }
    // người máy khác đang đứng đúng chỗ đó (đánh con quái bên cạnh): sang phía kia của con quái nếu trống
    x = clamp(x, a, z);
    const busy = (p) => bots.some((o) => o !== b && spotOf(o)[0] === si && Math.abs(spotOf(o)[1] - p) < GAP);
    if (busy(x)) { const x2 = clamp(m.x - side * gap, a, z); if (!busy(x2)) x = x2; }
    return { si, x };
  }
  function giveUp(b, wait = rand(1, 2.5)) {
    if (b.m && b.m.bot === b) { b.m.bot = null; b.m.anim = null; }
    b.m = null;
    b.fight = null;
    b.mode = 'idle';
    b.wait = wait;
  }

  // ---------- Đánh quái ----------
  function startFight(b, m, now) {
    b.mode = 'fight';
    b.facing = Math.sign(m.x - b.x) || b.facing;
    m.facing = -b.facing;
    m.walkTo = null;
    b.fight = { t: 0, next: 0.25, land: 0, ctr: 0, ctrLand: 0, end: 0, hits: 0, need: 3 + Math.floor(Math.random() * 3) };
    m.hpK = 1;
  }
  function fightStep(b, dt, now) {
    const m = b.m;
    const f = b.fight;
    if (!m || !m.alive || m.bot !== b) { giveUp(b); return; }
    f.t += dt;
    if (!f.end && f.t >= f.next && !f.land) {
      play(b, 'attack', 560, now);
      f.land = f.t + 0.3;
      f.next = f.t + rand(0.95, 1.3);
    }
    if (f.land && f.t >= f.land) {
      f.land = 0;
      f.hits++;
      m.hpK = Math.max(0, 1 - f.hits / f.need);
      play(m, 'hit', 520, now);
      const crit = Math.random() < 0.18;
      const dmg = Math.round((14 + b.st.lv * 9) * rand(0.85, 1.15) * (crit ? 1.6 : 1));
      const hy = m.y - Math.min(52, tagH(m) * 0.5);
      number(m.x, hy, crit ? `${dmg}!` : `${dmg}`, crit ? '#ffd24a' : '#ffffff', crit);
      const wt = glowTier(b.st.p[0]); // vũ khí đã cường hoá: vệt chém theo màu sáng của vũ khí như nhân vật chính
      const sc = (wt && weaponColor(wt, Math.random())) || TRAIL[b.r.el] || '#ffffff';
      slashes.push({ x: m.x - b.facing * 4, y: hy + 6, dir: b.facing, c: sc, age: 0, life: 0.28 });
      burst(m.x, hy + 6, sc, crit ? 12 : 6, crit ? 120 : 80);
      if (f.hits >= f.need) { f.end = f.t + 0.85; m.dying = now; }
      else if (Math.random() < 0.45) f.ctr = f.t + 0.45;
    }
    if (f.ctr && f.t >= f.ctr && !f.end) {
      f.ctr = 0;
      play(m, 'attack', 560, now);
      f.ctrLand = f.t + 0.3;
    }
    if (f.ctrLand && f.t >= f.ctrLand) {
      f.ctrLand = 0;
      if (!f.end) {
        play(b, 'hit', 480, now);
        number(b.x, b.y - 52, `${Math.round((6 + b.st.lv * 4) * rand(0.8, 1.2))}`, '#ff7a6a');
      }
    }
    if (f.end && f.t >= f.end) {
      // quái gục hẳn: giấu đi, vòng lặp map cho hiện lại ngay ở chỗ cũ như quái người chơi hạ
      dust(m.x, m.y, 10);
      m.alive = false;
      m.deadAt = Date.now();
      m.dying = 0;
      m.bot = null;
      m.anim = null;
      b.m = null;
      b.fight = null;
      const up = botKill(b.st, session.tIndex);
      dirty = true;
      b.mode = 'cheer';
      b.wait = 1;
      play(b, 'cheer', 1000, now);
      if (up) {
        say(b, botLine('level', { lv: b.st.lv }), now);
        burst(b.x, b.y - 40, '#ffe27a', 22, 120);
      } else if (Math.random() < 0.25) say(b, botLine('win'), now, 2400);
    }
  }

  // ---------- Cường hoá ----------
  function enhStep(b, dt, now) {
    const e = b.enh;
    e.t += dt;
    // tia lửa toé ra từ tay cầm vũ khí như đang luyện đồ
    e.spark -= dt;
    if (e.spark <= 0) {
      e.spark = 0.06;
      const hx = b.x + b.facing * 16;
      const hy = b.y - 30;
      fx.push({ k: 'spark', x: hx, y: hy, vx: rand(-70, 70), vy: rand(-110, -40), g: 220, life: rand(0.4, 0.7), age: 0, c: Math.random() < 0.5 ? '#ffd27a' : '#ffffff' });
    }
    if (e.t < 2.4) return;
    const r = botEnhance(b.st);
    b.enh = null;
    b.enhIn = rand(...BOT_ENH_EVERY);
    b.mode = 'idle';
    b.wait = rand(1.2, 2.5);
    if (!r) return;
    dirty = true;
    say(b, botLine('enh', { r }), now);
    if (r.success) {
      play(b, 'cheer', 1200, now);
      burst(b.x + b.facing * 14, b.y - 34, r.to >= 8 ? weaponColor(glowTier(r.to)) || '#ffe27a' : '#ffe27a', r.to >= 10 ? 26 : 16, 110);
    } else {
      play(b, 'hit', 520, now);
      for (let i = 0; i < 8; i++) fx.push({ k: 'dust', x: b.x + b.facing * 14 + rand(-6, 6), y: b.y - 30, vx: rand(-20, 20), vy: rand(-40, -10), g: 30, life: 0.8, age: 0 });
    }
  }

  // ---------- Mỗi khung ----------
  function update(dt, now) {
    for (const b of bots) {
      b.moving = false;
      if (b.jump) {
        const j = b.jump;
        j.t += dt;
        const k = Math.min(1, j.t / j.d);
        b.x = lerp(j.x0, j.x1, k);
        b.y = lerp(j.y0, j.y1, k) - 4 * j.h * k * (1 - k);
        b.phase += dt * 6;
        if (k >= 1) { b.si = j.si; b.x = j.x1; b.y = j.y1; b.jump = null; dust(b.x, b.y, 5); }
        continue;
      }
      if (b.mode !== 'fight' && b.mode !== 'enh') b.enhIn -= dt;
      b.sayIn -= dt;
      const heroNear = hero.ground && sameLevel(hero.y, b.y) && Math.abs(hero.x - b.x) < 70;
      if (heroNear && (b.mode === 'idle' || b.mode === 'walk') && now - b.greetAt > 60000 && now - lastGreet > GREET_GAP) {
        if (say(b, botLine('greet', { name: S.name }), now)) {
          b.greetAt = now;
          lastGreet = now;
          b.facing = Math.sign(hero.x - b.x) || b.facing;
          b.mode = 'idle';
          b.wait = 2.2;
          continue;
        }
        b.greetAt = now - 57000; // người bên cạnh đang nói: 3 giây nữa thử chào lại
      }
      if (b.sayIn <= 0) {
        b.sayIn = rand(30, 80);
        if ((b.mode === 'idle' || b.mode === 'walk') && Math.random() < 0.45) say(b, botLine('idle'), now);
      }
      if (b.mode === 'idle' || b.mode === 'cheer') {
        b.wait -= dt;
        if (b.wait > 0) continue;
        if (b.enhIn <= 0 && b.mode === 'idle') {
          b.mode = 'enh';
          b.enh = { t: 0, spark: 0 };
          continue;
        }
        const m = fighting() < MAX_FIGHTS && Math.random() < 0.6 ? pickTarget(b) : null;
        if (m) { b.m = m; m.bot = b; b.mode = 'hunt'; b.huntT = 0; continue; }
        roam(b);
      } else if (b.mode === 'walk') {
        if (b.walkTo == null || walkTo(b, b.walkTo, WALK, dt)) { b.mode = 'idle'; b.walkTo = null; b.wait = rand(1.5, 4.5); }
      } else if (b.mode === 'hunt') {
        const m = b.m;
        b.huntT += dt;
        const heroOn = m && Math.abs(m.x - hero.x) < NEAR_HERO / 2 && Math.abs(m.y - hero.y) < 30; // bạn tới sát con đó trước
        if (!m || !m.alive || m.bot !== b || m.champ || heroOn || isHeroTarget(m) || b.huntT > 10) { giveUp(b); continue; }
        const g = standX(b, m);
        if (g.si !== b.si) { leap(b, g.si, g.x); continue; }
        if (walkTo(b, g.x, RUN, dt) || (Math.abs(b.x - g.x) < 6 && Math.abs(b.x - m.x) < halfOf(m) + 38)) startFight(b, m, now);
      } else if (b.mode === 'fight') fightStep(b, dt, now);
      else if (b.mode === 'enh') enhStep(b, dt, now);
    }
    for (const p of fx) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt; }
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].age >= fx[i].life) fx.splice(i, 1);
    for (const p of texts) { p.age += dt; p.y -= dt * 34; }
    for (let i = texts.length - 1; i >= 0; i--) if (texts[i].age >= texts[i].life) texts.splice(i, 1);
    for (const s of slashes) s.age += dt;
    for (let i = slashes.length - 1; i >= 0; i--) if (slashes[i].age >= slashes[i].life) slashes.splice(i, 1);
    if (dirty && now - savedAt > 8000) { dirty = false; savedAt = now; persist(); }
  }

  // Người chơi vào trận với con quái đang bị đánh: người máy nhường
  function release(m) {
    const b = m && m.bot;
    if (!b) return;
    if (b.mode === 'fight' && Math.random() < 0.6) say(b, botLine('yield'), performance.now(), 2400);
    m.dying = 0;
    m.hpK = 1;
    giveUp(b, rand(1.5, 3));
  }

  // Dáng của quái đang bị người máy đánh (null: để map vẽ như thường)
  function monPose(m, now) {
    if (m.dying) {
      const k = (now - m.dying) / 850;
      return { state: 'down', p: 1, alpha: k < 0.45 ? 1 : Math.max(0, 1 - (k - 0.45) / 0.55) };
    }
    const a = m.anim;
    if (a && now - a.t0 < a.d) return { state: a.s, p: (now - a.t0) / a.d, alpha: 1 };
    return null;
  }

  // ---------- Vẽ ----------
  function pushActors(actors, ctx, T, now, vis) {
    for (const b of bots) {
      if (!vis(b.x)) continue;
      actors.push({
        x: b.x, y: b.y, z: 1.5, air: !!b.jump,
        d: () => {
          let state = b.jump ? 'cheer' : b.mode === 'enh' ? 'cast' : b.moving ? 'walk' : 'idle';
          let p = 0;
          const a = b.anim;
          if (a && now - a.t0 < a.d) { state = a.s; p = (now - a.t0) / a.d; }
          if (b.mode === 'enh') {
            // vòng phù văn dưới chân khi đang luyện đồ
            const c = TRAIL[b.r.el] || '#ffe27a';
            ctx.save();
            ctx.globalAlpha = 0.6 + 0.3 * Math.sin(T * 8);
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = c;
            ctx.setLineDash([4, 3]);
            ctx.lineDashOffset = -T * 30;
            ctx.beginPath();
            ctx.ellipse(0, 1, 22, 5.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          drawFigure(ctx, b.look, b.r.el, { facing: b.facing, t: T + b.x * 0.013, state, p, phase: b.phase, enh: b.st.p[0], aura: glowTier(b.st.p[4]) }); // p[4]: áo
        },
      });
    }
  }
  function bubble(ctx, x, y, text, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 8px system-ui, sans-serif';
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > 104 && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12;
    const hh = lines.length * 10 + 7;
    const top = y - hh - 5;
    roundRectPath(ctx, x - w / 2, top, w, hh, 6);
    ctx.fillStyle = 'rgba(255,252,240,0.95)';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(60,40,30,0.7)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 4, top + hh - 0.5);
    ctx.lineTo(x, top + hh + 5);
    ctx.lineTo(x + 4, top + hh - 0.5);
    ctx.fillStyle = 'rgba(255,252,240,0.95)';
    ctx.fill();
    ctx.fillStyle = '#3a2418';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    lines.forEach((l, i) => ctx.fillText(l, x, top + 11 + i * 10));
    ctx.restore();
  }
  function drawOver(ctx, T, now, vis, nameTag) {
    // vệt chém
    for (const s of slashes) {
      const k = s.age / s.life;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = s.c;
      ctx.lineWidth = 3.5 * (1 - k) + 1;
      ctx.lineCap = 'round';
      ctx.shadowColor = s.c;
      ctx.shadowBlur = 8;
      // nhát chém vạt chéo từ trên xuống, quay theo hướng người chém
      ctx.translate(s.x, s.y);
      ctx.scale(s.dir, 1);
      ctx.beginPath();
      ctx.arc(-6, 0, 17 + k * 6, -2.3, -2.3 + 2.7 * Math.min(1, 0.35 + k * 1.6));
      ctx.stroke();
      ctx.restore();
    }
    // hạt lửa, bụi
    for (const p of fx) {
      const a = 1 - p.age / p.life;
      ctx.beginPath();
      if (p.k === 'dust') {
        ctx.arc(p.x, p.y, 2.5 + (1 - a) * 4, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235,225,205,${a * 0.55})`;
      } else {
        ctx.arc(p.x, p.y, 1.6 + a * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = p.c || '#ffe27a';
        ctx.globalAlpha = a;
      }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // thanh máu của quái đang bị đánh
    for (const m of monsters) {
      if (!m.alive || !m.bot || m.bot.mode !== 'fight' || !vis(m.x)) continue;
      const top = m.y - tagH(m) * (m.champ ? 1.15 : 1);
      const w = 30;
      roundRectPath(ctx, m.x - w / 2, top + 6, w, 4, 2);
      ctx.fillStyle = 'rgba(20,14,20,0.7)';
      ctx.fill();
      const k = m.hpK ?? 1;
      if (k > 0) {
        roundRectPath(ctx, m.x - w / 2 + 0.5, top + 6.5, (w - 1) * k, 3, 1.5);
        ctx.fillStyle = k > 0.5 ? '#7fdc6a' : k > 0.25 ? '#f2c94c' : '#ff6a5a';
        ctx.fill();
      }
    }
    // tên, cấp, vũ khí +, lời nói. Tên chỉ hiện khi không chồng lên tên khác: đứng sát bạn, sát quái hay sát người máy khác,
    // hoặc đang đánh (nhường chỗ cho tên và thanh máu của quái) thì giấu
    // w: nửa bề ngang tên; tên người máy có thêm dòng cấp, vũ khí nên rộng hơn
    const tags = [{ x: hero.x, y: hero.y, w: 6 }];
    for (const m of monsters) if (m.alive) tags.push({ x: m.x, y: m.y, w: 6 });
    for (const b of bots) {
      if (!vis(b.x)) continue;
      const top = b.y - 78;
      const crowd = tags.some((q) => Math.abs(q.x - b.x) < q.w + 50 && Math.abs(q.y - b.y) < 40);
      if (!crowd) tags.push({ x: b.x, y: b.y, w: 50 });
      if (b.mode !== 'fight' && !crowd) nameTag(b.x, top, b.r.name, '#9fe8ff', `Cấp ${b.st.lv} · Vũ khí +${b.st.p[0]}`);
      if (b.mode === 'enh') bubble(ctx, b.x, top - 18, `Cường hoá${'.'.repeat(1 + (Math.floor(T * 3) % 3))}`, 0.92);
      else if (b.say && now < b.say.until) {
        const k = Math.min(1, (now - b.say.t0) / 160, (b.say.until - now) / 300);
        bubble(ctx, b.x, top - 18, b.say.text, k);
      } else if (b.say) b.say = null;
    }
    // số sát thương
    for (const p of texts) {
      const a = p.age < 0.7 ? 1 : 1 - (p.age - 0.7) / 0.3;
      const s = p.age < 0.12 ? 0.6 + p.age * 3.4 : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.scale(s, s);
      ctx.font = `900 ${p.big ? 13 : 10}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(30,14,10,0.85)';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }
  function mini(dot) {
    for (const b of bots) dot(b.x, '#7fe6ff', 1.9);
  }
  return { update, release, monPose, pushActors, drawOver, mini, list: bots };
}
