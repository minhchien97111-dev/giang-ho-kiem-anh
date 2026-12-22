// Phần thêm cho màn đi đường: thời tiết theo vùng, ngày đêm theo giờ trên máy (đèn đá, lửa trại sáng lên ban đêm),
// rương vàng hiện 60 giây, người buôn đi rong. Luật hẹn giờ, phần thưởng, hàng bán ở mapEvents.js.
// explore.js chỉ gọi vài cái móc: update, drawBack (trước nhân vật), drawGrade (sau nhân vật, trước tên), drawOver (cuối),
// cands / hit / interact (nút tương tác, chạm màn hình), mini (bản đồ nhỏ), farmGoal (treo máy ghé mở rương vàng).
import { GOLD_LIFE, newEvents, tickEvents, goldTaken, goldReward, grantGold, merchantStock, merchantBuy } from './mapEvents.js';
import { createWeather, dayGrade, localHour, paintGrade, glowSprite } from './art/weather.js';
import { drawProp2, preloadProps } from './art/props.js';
import { loadImg } from './art/backdrops.js';
import { drawFigure } from './art/chars.js';
import { PET_GLOW } from './art/pets.js';
import { EGGS } from './pets.js';
import { sprite, blit } from './art/scenery.js';
import { iconImg } from './art/icons.js';
import { INK, makeCanvas, clamp, roundRectPath } from './art/draw.js';
import { ZONES, MATS, MAX_CONSUMABLE } from './data.js';
import { h, modal, toast, fmt, floatUp } from './ui.js';
import { haptic } from './device.js';

const rr = (a, b) => a + Math.random() * (b - a);
const LAMP_GLOW = 'rgba(255,186,96,0.9)';
const FIRE_GLOW = 'rgba(255,150,60,0.85)';
const HERO_GLOW = 'rgba(200,220,255,0.8)';
const GOLD_GLOW = 'rgba(255,220,110,0.9)';
const MERCH_LINES = [
  'Hàng tốt giá mềm, thiếu hiệp xem thử!',
  'Đường xa gánh nặng, bán rẻ cho nhẹ vai.',
  'Thuốc thang, đá cường hoá, nguyên liệu… có đủ cả!',
  'Gặp nhau là duyên, bớt cho chút đỉnh.',
  'Bán nốt rồi còn sang vùng khác, mua nhanh kẻo hết!',
];
// Giờ thử: ?gio=21 trên địa chỉ, hoặc __explore.setHour(21) khi chạy trên máy
let hourOverride = null;
try {
  const q = new URLSearchParams(location.search).get('gio');
  if (q != null && q !== '' && Number.isFinite(+q)) hourOverride = +q;
} catch { /* không có location (chạy test) */ }

// Rương vàng: tô vàng lại ảnh rương vẽ tay một lần (giữ nét, bóng), chưa nạp ảnh thì vẽ bằng code
let goldCanvas = null;
function goldChestImg() {
  if (goldCanvas) return goldCanvas;
  const e = loadImg('img/vat/ruong.webp');
  if (!e.ok) return null;
  const im = e.img;
  const w = 160;
  const hh = Math.round((w * im.height) / im.width);
  const c = makeCanvas(w, hh);
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0, w, hh);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#ffd25a';
  g.fillRect(0, 0, w, hh);
  g.globalCompositeOperation = 'screen';
  g.fillStyle = 'rgba(255,190,60,0.42)';
  g.fillRect(0, 0, w, hh);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(im, 0, 0, w, hh);
  goldCanvas = c;
  return c;
}

// Gùi hàng của người buôn: giá gỗ đeo lưng chất bọc vải, hòm gỗ, chiếu cuộn, hồ lô, cờ nhỏ (vẽ bằng code, nét mực như tranh)
function drawPack(g) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const ink = (w = 1.3) => { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };
  // cờ nhỏ
  g.beginPath(); g.moveTo(-14, -40); g.lineTo(-14, -78); ink(1.6);
  g.beginPath(); g.moveTo(-14, -78); g.lineTo(-1, -73); g.lineTo(-14, -67); g.closePath();
  g.fillStyle = '#d6402c'; g.fill(); ink(1);
  // hai cọc giá gỗ
  for (const x of [-20, -6]) {
    roundRectPath(g, x - 2, -62, 4, 50, 2);
    g.fillStyle = '#8a5a32'; g.fill(); ink(1);
  }
  // hòm gỗ dưới cùng
  roundRectPath(g, -24, -34, 22, 16, 2);
  g.fillStyle = '#a8703c'; g.fill(); ink();
  g.beginPath(); g.moveTo(-24, -27); g.lineTo(-2, -27); g.strokeStyle = 'rgba(60,30,10,0.6)'; g.lineWidth = 1; g.stroke();
  roundRectPath(g, -15, -30, 4, 5, 1); g.fillStyle = '#e8c060'; g.fill();
  // bọc vải xanh buộc nút
  g.beginPath(); g.ellipse(-13, -45, 13, 11, 0, 0, Math.PI * 2);
  g.fillStyle = '#3f78b8'; g.fill(); ink();
  g.fillStyle = 'rgba(255,255,255,0.25)';
  g.beginPath(); g.ellipse(-17, -49, 5, 3, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(-13, -56); g.lineTo(-9, -61); g.lineTo(-17, -60); g.closePath();
  g.fillStyle = '#3f78b8'; g.fill(); ink(1);
  // chiếu cuộn nằm ngang trên đỉnh
  roundRectPath(g, -27, -64, 28, 7, 3.5);
  g.fillStyle = '#e2c27a'; g.fill(); ink();
  // hồ lô treo bên hông
  g.beginPath(); g.arc(-25, -22, 4.5, 0, Math.PI * 2); g.arc(-25, -29, 3, 0, Math.PI * 2);
  g.fillStyle = '#d8a040'; g.fill(); ink(1);
}

// o: { S, session, level, surfaces, hero, monsters, view, cam, persist, refreshHud, gateLimit, halfOf, pet, petArt }
export function createExtras(o) {
  const { S, session, level, surfaces, hero, monsters, view, cam } = o;
  const tIndex = level.tIndex;
  const G = level.G;
  const ev = session.ev || (session.ev = newEvents());
  const weather = createWeather(level.theme.id);
  preloadProps(['den', 'ruong']);
  let grade = dayGrade(hourOverride ?? localHour());
  let gradeT = 0;
  const sparks = [];

  // ---------- Rương vàng ----------
  function placeGold() {
    const hi = o.gateLimit() - 30;
    const lo = 150;
    const cands = [];
    const busy = (x, y) => monsters.some((m) => m.k != null && Math.abs(m.home.x - x) < 60 && Math.abs(m.home.y - y) < 5)
      || level.chests.some((c) => Math.abs(c.x - x) < 40 && c.y === y) || Math.abs(level.sign.x - x) < 30;
    for (const [near, far] of [[110, 380], [60, 700]]) {
      surfaces.forEach((s, si) => {
        for (let x = s.x + 22; x <= s.x + s.w - 22; x += 18) {
          const d = Math.abs(x - hero.x);
          if (x < lo || x > hi || d < near || d > far || busy(x, s.y)) continue;
          cands.push({ x, y: s.y, si, w: si ? 1.6 : 1 }); // bậc cao được ưu tiên hơn một chút
        }
      });
      if (cands.length) break;
    }
    if (!cands.length) { ev.goldIn = 10; return; }
    let r = Math.random() * cands.reduce((a, c) => a + c.w, 0);
    let c = cands[0];
    for (const q of cands) { r -= q.w; if (r < 0) { c = q; break; } }
    ev.gold = { x: c.x, y: c.y, si: c.si, ttl: GOLD_LIFE, born: performance.now() };
    sparkle(c.x, c.y - 14, 12);
    haptic('light');
    toast('Rương vàng xuất hiện gần đây! Mở trong 60 giây kẻo biến mất.');
  }
  function openGold() {
    const g = ev.gold;
    if (!g) return;
    const rw = goldReward(tIndex);
    grantGold(S, rw);
    goldTaken(ev);
    o.persist();
    haptic('success');
    sparkle(g.x, g.y - 16, 22);
    o.refreshHud();
    const line = (ico, text) => h('div', { class: 'loot' }, iconImg(ico, 18), ` ${text}`);
    floatUp([
      h('div', { class: 'loot gold' }, 'Rương vàng'),
      line('coin', `+${fmt(rw.coins)} bạc`),
      line(`da${rw.stones.grade}`, `+${rw.stones.n} đá ${rw.stones.grade}`),
      ...(rw.mats || []).map((m) => line(`mat_${m.k}`, `+${m.n} ${MATS[m.k]} cấp ${m.grade}`)),
      ...(rw.egg ? [line(EGGS[rw.egg].icon, `+1 ${EGGS[rw.egg].name}`)] : []),
    ]);
  }

  // ---------- Người buôn đi rong ----------
  function placeMerchant() {
    const hi = Math.min(o.gateLimit() - 60, 1820);
    const lo = 250;
    if (hi - lo < 300) { ev.merchIn = 20; return; }
    const mid = clamp(hero.x + rr(-120, 120), lo + 200, hi - 200);
    const a = clamp(mid - 230, lo, hi);
    const b = clamp(mid + 230, lo, hi);
    // đi vào từ phía xa nhân vật
    const x = Math.abs(a - hero.x) > Math.abs(b - hero.x) ? a : b;
    ev.merch = {
      ttl: rr(180, 240), x, a, b, facing: x === a ? 1 : -1, walkTo: null, wait: rr(1, 3), phase: 0, moving: 0, talk: false,
      line: MERCH_LINES[Math.floor(Math.random() * MERCH_LINES.length)], stock: merchantStock(tIndex),
    };
    sparkle(x, G - 30, 8);
    toast('Người buôn đi rong ghé qua. Lại gần bấm Mua bán.');
  }
  function moveMerchant(dt) {
    const m = ev.merch;
    if (!m) return;
    m.moving = 0;
    const near = Math.abs(hero.x - m.x) < 90 && Math.abs(hero.y - G) < 10;
    if (m.talk || near) { m.facing = Math.sign(hero.x - m.x) || m.facing; return; } // có khách thì đứng lại
    if (m.wait > 0) { m.wait -= dt; return; }
    if (m.walkTo == null) m.walkTo = rr(m.a, m.b);
    const d = m.walkTo - m.x;
    if (Math.abs(d) < 2) { m.walkTo = null; m.wait = rr(2, 5); return; }
    const step = Math.min(Math.abs(d), 30 * dt);
    m.x += Math.sign(d) * step;
    m.phase += step * 0.075;
    m.moving = 30;
    m.facing = Math.sign(d);
  }
  async function openShop() {
    const m = ev.merch;
    if (!m) return;
    if (Math.abs(m.x - hero.x) > 110) { toast('Lại gần người buôn hơn chút'); return; }
    m.talk = true;
    haptic('light');
    const t = ZONES[tIndex];
    const wallet = h('div', { class: 'wallet mc-wallet' });
    const list = h('div', { class: 'shop-list' });
    const have = (e) => (e.kind === 'use' ? `${S.consumables[e.id] || 0}/${MAX_CONSUMABLE}`
      : e.kind === 'stone' ? `có ${fmt(S.stones[e.grade] || 0)}` : e.kind === 'egg' ? `có ${fmt(S.pet.egg[e.id] || 0)}` : `có ${fmt(S.mats[e.mat]?.[e.grade] || 0)}`);
    const row = (e) => {
      const full = e.kind === 'use' && (S.consumables[e.id] || 0) >= MAX_CONSUMABLE;
      return h('div', { class: `shop-row ${e.left ? '' : 'locked'}` },
        h('div', { class: 'item-ico' }, iconImg(e.icon, 40)),
        h('div', { class: 'shop-info' },
          h('b', {}, e.name, h('small', { class: 'muted' }, ` · ${have(e)}`)),
          h('small', { class: 'muted' }, e.desc),
          h('small', { class: e.left ? 'gold' : 'muted' }, e.left ? `Còn ${e.left} · bớt ${e.off}%` : 'Đã bán hết')),
        h('div', { class: 'shop-actions col' },
          h('small', { class: 'muted', style: { textDecoration: 'line-through' } }, fmt(e.list)),
          h('button', { class: 'btn primary', disabled: !e.left || S.coins < e.price || full, onclick: () => buy(e) }, iconImg('coin', 12), ` ${fmt(e.price)}`)));
    };
    const render = () => {
      wallet.replaceChildren(iconImg('coin', 16), fmt(S.coins));
      list.replaceChildren(...m.stock.map(row));
    };
    const buy = (e) => {
      const r = merchantBuy(S, e);
      if (!r.ok) { toast(r.reason); haptic('warning'); return; }
      o.persist();
      haptic('success');
      toast(`Đã mua ${e.name}`);
      o.refreshHud();
      render();
    };
    render();
    const mins = Math.max(1, Math.round(m.ttl / 60));
    await modal({
      title: 'Người buôn đi rong',
      body: h('div', {},
        h('p', { class: 'story' }, `"${m.line}"`),
        h('p', { class: 'muted small' }, `Hàng ít, giá mềm hơn chợ. Còn ở ${t.place} chừng ${mins} phút nữa.`),
        wallet, list),
      buttons: [{ label: 'Đóng', value: null }],
      dismissable: true,
    });
    m.talk = false;
  }

  // ---------- Cập nhật ----------
  function update(dt) {
    if (ev.merch && ev.merch.talk) ev.merch.ttl += dt; // đang mua bán thì người buôn chưa đi
    for (const what of tickEvents(ev, dt)) {
      if (what === 'gold') placeGold();
      else if (what === 'merch') placeMerchant();
    }
    moveMerchant(dt);
    gradeT -= dt;
    if (gradeT <= 0) { grade = dayGrade(hourOverride ?? localHour()); gradeT = 5; }
    weather.update(dt, cam, view.vw, view.vh, grade.night);
    for (const p of sparks) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt; }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age >= sparks[i].life) sparks.splice(i, 1);
  }
  function sparkle(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      sparks.push({ x, y, vx: Math.cos(a) * rr(40, 80), vy: Math.sin(a) * rr(40, 80) - 40, age: 0, life: rr(0.6, 1) });
    }
  }

  // ---------- Vẽ ----------
  const setWorld = (ctx) => ctx.setTransform(view.K, 0, 0, view.K, -Math.round(cam.x * view.K), -Math.round(cam.y * view.K));
  const lampY = (l) => G + 2 - 48 * l.s * 0.5; // ô đèn của đèn đá vẽ tay nằm giữa thân

  // Trước lớp nhân vật: đèn đá dựng thêm, rương vàng, người buôn
  function drawBack(ctx, T, vis) {
    for (const l of level.lamps || []) if (l.own && vis(l.x, 20, 20)) drawProp2(ctx, 'den', l.x, G, { s: l.s });
    const g = ev.gold;
    if (g && vis(g.x)) {
      const age = (performance.now() - g.born) / 1000;
      const pop = age < 0.45 ? 0.6 + 0.4 * Math.sin((age / 0.45) * Math.PI * 0.5) : 1;
      const fade = g.ttl < 6 ? (Math.floor(g.ttl * 4) % 2 ? 0.55 : 1) : 1; // sắp biến thì nhấp nháy
      const glow = glowSprite(GOLD_GLOW);
      const pulse = 0.55 + Math.sin(T * 4) * 0.15;
      ctx.globalAlpha = pulse * fade;
      ctx.drawImage(glow, g.x - 34, g.y - 46, 68, 68);
      ctx.globalAlpha = fade;
      const img = goldChestImg();
      const hh = 30 * pop;
      if (img) {
        const w = (hh * img.width) / img.height;
        ctx.drawImage(img, g.x - w / 2, g.y + 1 - hh, w, hh);
      } else {
        roundRectPath(ctx, g.x - 17 * pop, g.y - hh, 34 * pop, hh, 4);
        ctx.fillStyle = '#e8b030';
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      // tia lấp lánh
      const tw = (T * 1.7) % 1;
      ctx.globalAlpha = fade * Math.sin(tw * Math.PI);
      ctx.fillStyle = '#fffbe0';
      const sx = g.x - 10 + ((Math.floor(T * 1.7) * 37) % 22);
      const sy = g.y - 18 - ((Math.floor(T * 1.7) * 13) % 10);
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5); ctx.lineTo(sx + 1.2, sy - 1.2); ctx.lineTo(sx + 5, sy); ctx.lineTo(sx + 1.2, sy + 1.2);
      ctx.lineTo(sx, sy + 5); ctx.lineTo(sx - 1.2, sy + 1.2); ctx.lineTo(sx - 5, sy); ctx.lineTo(sx - 1.2, sy - 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const m = ev.merch;
    if (m && vis(m.x)) {
      const a = clamp(m.ttl / 2, 0, 1); // sắp đi thì mờ dần
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(m.x, G);
      ctx.beginPath();
      ctx.ellipse(0, 1, 15, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(20,12,16,0.25)';
      ctx.fill();
      const pack = sprite('merch-pack', [-32, -82, 4, -10], view.K, drawPack);
      ctx.save();
      ctx.scale(m.facing, 1);
      blit(ctx, pack, 2, Math.sin(m.phase * 2) * (m.moving ? 0.8 : 0));
      ctx.restore();
      drawFigure(ctx, { kind: 'villager', look: 4 }, 'thuy', { facing: m.facing, t: T + 3, state: m.moving ? 'walk' : 'idle', phase: m.phase });
      ctx.restore();
    }
  }

  // Sau lớp nhân vật, trước tên: phủ màu ngày đêm rồi thắp đèn
  function drawGrade(ctx, T) {
    paintGrade(ctx, grade);
    const n = grade.night;
    if (n < 0.04) return;
    setWorld(ctx);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const x0 = cam.x - 120;
    const x1 = cam.x + view.vw + 120;
    const lamp = glowSprite(LAMP_GLOW);
    for (const l of level.lamps || []) {
      if (l.x < x0 || l.x > x1) continue;
      const f = 0.85 + Math.sin(T * 7 + l.x) * 0.08 + Math.sin(T * 17 + l.x * 0.3) * 0.05;
      const y = lampY(l);
      ctx.globalAlpha = 0.55 * n * f;
      ctx.drawImage(lamp, l.x - 46, y - 46, 92, 92);
      ctx.globalAlpha = 0.9 * n;
      ctx.drawImage(lamp, l.x - 7, y - 7, 14, 14); // ô đèn rực lên
    }
    if (level.camp) {
      const fire = glowSprite(FIRE_GLOW);
      for (const fx of level.camp.fires) {
        if (fx < x0 || fx > x1) continue;
        const f = 0.85 + Math.sin(T * 9 + fx) * 0.1 + Math.sin(T * 23 + fx * 2) * 0.06;
        ctx.globalAlpha = 0.6 * n * f;
        ctx.drawImage(fire, fx - 80 * f, G - 20 - 80 * f, 160 * f, 160 * f);
      }
    }
    if (ev.gold) {
      ctx.globalAlpha = 0.5 * n;
      ctx.drawImage(glowSprite(GOLD_GLOW), ev.gold.x - 40, ev.gold.y - 54, 80, 80);
    }
    // quầng sáng nhẹ quanh nhân vật cho dễ nhìn trong đêm
    ctx.globalAlpha = 0.2 * n;
    ctx.drawImage(glowSprite(HERO_GLOW), hero.x - 70, hero.y - 100, 140, 140);
    if (o.pet) {
      // linh thú toả sáng theo hệ của nó
      const at = o.pet.at();
      const r = o.petArt.h * (1.25 + Math.sin(T * 3) * 0.08);
      ctx.globalAlpha = 0.42 * n;
      ctx.drawImage(glowSprite(PET_GLOW[o.petArt.el]), at.x - r, at.y - o.petArt.h * 0.5 - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  // Cuối cùng: vòng đếm ngược của rương vàng, tên người buôn, lấp lánh, thời tiết
  function drawOver(ctx, T, nameTag) {
    setWorld(ctx);
    const g = ev.gold;
    if (g) {
      const k = clamp(g.ttl / GOLD_LIFE, 0, 1);
      const late = g.ttl < 10;
      const cy = g.y - 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(g.x, cy, 24, 0, Math.PI * 2);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(30,16,10,0.45)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(g.x, cy, 24, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = late ? (Math.floor(T * 4) % 2 ? '#ff6a4a' : '#ffd0a0') : '#ffd76a';
      ctx.stroke();
      ctx.font = '800 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(20,14,20,0.8)';
      const txt = `${Math.ceil(g.ttl)}s`;
      ctx.strokeText(txt, g.x, cy - 28);
      ctx.fillStyle = late ? '#ffb0a0' : '#fff2b0';
      ctx.fillText(txt, g.x, cy - 28);
    }
    const m = ev.merch;
    if (m && nameTag && m.x > cam.x - 40 && m.x < cam.x + view.vw + 40) nameTag(m.x, G - 86, 'Người buôn', '#ffe39a', 'Hàng rong');
    for (const p of sparks) {
      const a = 1 - p.age / p.life;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffe9a0';
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
    weather.draw(ctx, view.K, G - cam.y, grade.night);
    setWorld(ctx);
  }

  // ---------- Tương tác ----------
  function cands() {
    const out = [];
    const g = ev.gold;
    if (g) out.push({ kind: 'gold', ref: g, x: g.x, y: g.y, reach: 34, dy: 8 });
    const m = ev.merch;
    if (m && m.ttl > 1.5) out.push({ kind: 'merchant', ref: m, x: m.x, y: G, reach: 42, dy: 8 });
    return out;
  }
  // chạm vào rương vàng / người buôn trên màn hình
  function hit(wx, wy) {
    const g = ev.gold;
    if (g && Math.abs(wx - g.x) < 24 && wy < g.y + 10 && wy > g.y - 40) return { kind: 'gold', ref: g, x: g.x, y: g.y };
    const m = ev.merch;
    if (m && Math.abs(wx - m.x) < 22 && wy < G + 8 && wy > G - 80) return { kind: 'merchant', ref: m, x: m.x, y: G };
    return null;
  }
  // true nếu là việc của phần này
  async function interact(it) {
    if (it.kind === 'gold') { if (ev.gold && it.ref === ev.gold) openGold(); return true; }
    if (it.kind === 'merchant') { await openShop(); return true; }
    return false;
  }
  // Bản đồ nhỏ: rương vàng là hình thoi nhấp nháy, người buôn là ô vuông xanh lá
  function mini(mctx, X, cy) {
    const g = ev.gold;
    if (g && Math.floor(performance.now() / 300) % 2) {
      const x = X(g.x);
      mctx.beginPath();
      mctx.moveTo(x, cy - 5); mctx.lineTo(x + 4, cy); mctx.lineTo(x, cy + 5); mctx.lineTo(x - 4, cy); mctx.closePath();
      mctx.fillStyle = '#fff1a8';
      mctx.fill();
      mctx.lineWidth = 1.2;
      mctx.strokeStyle = '#a8620a';
      mctx.stroke();
    }
    const m = ev.merch;
    if (m) {
      mctx.fillStyle = '#7dff9a';
      mctx.fillRect(X(m.x) - 2.5, cy - 2.5, 5, 5);
      mctx.lineWidth = 1;
      mctx.strokeStyle = '#1d4a2a';
      mctx.strokeRect(X(m.x) - 2.5, cy - 2.5, 5, 5);
    }
  }
  // Treo máy: rương vàng ở gần (cùng phía cổng) thì ghé mở trước. Trả về true nếu đang lo việc này.
  function farmGoal(auto, planTo) {
    const g = ev.gold;
    if (!g || g.skip || Math.abs(g.x - hero.x) > 450 || g.x > o.gateLimit()) return false;
    if (auto && auto.pending && auto.pending.ref === g) return true;
    const s = surfaces[g.si];
    const tx = clamp(g.x + (hero.x < g.x ? -14 : 14), s.x + 8, s.x + s.w - 8);
    if (!planTo(g.si, tx, { kind: 'gold', ref: g, x: g.x, y: g.y }, true)) { g.skip = true; return false; }
    return true;
  }

  const debug = {
    setHour(hh) { hourOverride = hh == null ? null : +hh; grade = dayGrade(hourOverride ?? localHour()); gradeT = 5; return grade; },
    grade: () => grade,
    spawnGold() { placeGold(); return ev.gold; },
    spawnMerchant() { placeMerchant(); return ev.merch; },
    weather(kind) { weather.set(kind); },
    particles: () => weather.count(),
    peek: () => weather.peek(),
    events: ev,
  };
  return { update, drawBack, drawGrade, drawOver, cands, hit, interact, mini, farmGoal, debug };
}
