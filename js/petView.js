// Màn Linh thú ở bảng Nhân vật: ổ trứng, bộ sưu tập, nuôi (Linh Đan), tăng sao (Thú Hồn) và cảnh ấp trứng.
// o: { s: bản lưu, rng, persist(), refresh(): vẽ lại bảng Nhân vật, elemTag(el) }
import { h, modal, toast, fmt, sleep } from './ui.js';
import { iconImg } from './art/icons.js';
import { createPetActor } from './art/actor.js';
import { haptic } from './device.js';
import {
  PETS, PET_IDS, PET_RANKS, PET_STAR_MAX, PET_STAR_LEVELS, DUP_HON, EGGS, EGG_KEYS, LUCK_MAX,
  petUnlocked, petLevel, petStar, petCap, petProgress, petStats, petsOfRank, setPet, danNeed, feedPet, starCost, starUp, hatch, canHatch,
} from './pets.js';

const pct = (v) => `${(+(v * 100).toFixed(1)).toLocaleString('vi-VN')}%`;
const rate = (v) => `${v.toLocaleString('vi-VN')}%`;
const conquered = (s) => petsOfRank(0).filter((id) => petUnlocked(s, id)).length;
const rankTag = (q) => h('span', { class: `rtag r${q}` }, PET_RANKS[q]);
const stars = (n, size = 14) => h('span', { class: 'pet-stars' }, Array.from({ length: PET_STAR_MAX }, (_, i) => iconImg('sao_thu', size, i < n ? 'ic' : 'ic off')));

// Các dòng tác dụng của một con ở cấp n, sao st
function effectRows(id, n, st) {
  const p = petStats(id, n, st);
  const rows = [['Ra đòn', p.every === 1 ? 'mỗi nước đi' : `cứ ${p.every} nước đi một lần`], ['Sát thương', `${Math.round(p.dmg * 100)}% công của bạn`]];
  if (p.crit) rows.push(['Chí mạng', pct(p.crit)]);
  if (p.burn) rows.push(['Bỏng', `${Math.round(p.burn[0] * 100)}% công mỗi lượt, ${p.burn[1]} lượt`]);
  if (p.heal) rows.push(['Hồi máu', `${pct(p.heal)} sinh lực`]);
  if (p.armor) rows.push(['Dựng giáp', `${pct(p.armor)} sinh lực`]);
  if (p.energy) rows.push(['Linh khí', `+${(+p.energy.toFixed(1)).toLocaleString('vi-VN')}`]);
  if (p.cleanse) rows.push(['Giải', 'bỏng và độc']);
  const a = p.aura;
  const guard = [a.atk ? `+${pct(a.atk)} công` : null, a.hp ? `+${pct(a.hp)} máu` : null, a.crit ? `+${pct(a.crit)} chí mạng` : null].filter(Boolean).join(', ');
  if (guard) rows.push(['Hộ chủ', guard]);
  return rows;
}

// ---------- Bảng chính ----------
export function petPanel(o) {
  const { s } = o;
  const ready = canHatch(s);
  const eggs = EGG_KEYS.map((k) => {
    const n = s.pet.egg[k];
    const many = Math.min(10, n);
    return h('div', { class: `egg-card k-${k} ${n ? '' : 'none'}` },
      h('img', { src: `img/trung/${k}.webp`, alt: '', draggable: 'false' }),
      h('b', {}, EGGS[k].name),
      h('small', { class: 'gold' }, `Có ${fmt(n)}`),
      h('div', { class: 'egg-btns' },
        h('button', { class: 'btn tiny primary', disabled: !n || !ready, onclick: () => hatchScene(o, k, 1) }, 'Ấp 1'),
        many > 1 ? h('button', { class: 'btn tiny', disabled: !ready, onclick: () => hatchScene(o, k, many) }, `Ấp ${many}`) : null));
  });
  const order = PET_IDS.filter((id) => petUnlocked(s, id)).sort((a, b) => (b === s.pet.on) - (a === s.pet.on) || PETS[b].q - PETS[a].q || petStar(s, b) - petStar(s, a) || petLevel(s, b) - petLevel(s, a));
  const rest = PET_IDS.filter((id) => !petUnlocked(s, id)).sort((a, b) => PETS[a].q - PETS[b].q);
  const tile = (id) => {
    const p = PETS[id];
    const own = petUnlocked(s, id);
    const st = petStar(s, id);
    const up = s.pet.on === id && own && st < PET_STAR_MAX && s.pet.hon >= starCost(id, st); // chỉ nhắc con đang mang, khỏi rối
    return h('button', { class: `pet-tile q${p.q} ${own ? '' : 'locked'} ${s.pet.on === id ? 'on' : ''}`, onclick: () => { haptic('select'); petDialog(o, id); } },
      h('img', { src: `img/linh/${id}.webp`, alt: '', loading: 'lazy', draggable: 'false' }),
      s.pet.on === id ? h('span', { class: 'pt-on' }, 'Đang mang') : null,
      up ? h('span', { class: 'pt-up', title: 'Đủ Thú Hồn để tăng sao' }, '▲') : null,
      h('b', { class: `qn r${p.q}` }, p.name),
      own ? h('small', {}, `Cấp ${petLevel(s, id)}`) : h('small', { class: 'muted' }, p.q ? PET_RANKS[p.q] : `Dẹp ${p.need} vùng`),
      own ? stars(st, 11) : null);
  };
  return h('div', { class: 'pets' },
    h('div', { class: 'egg-row' }, eggs),
    h('div', { class: 'luck' },
      h('div', { class: 'ach-bar' }, h('i', { style: { width: `${(s.pet.luck / LUCK_MAX) * 100}%` } }), h('span', {}, `Cơ duyên ${s.pet.luck}/${LUCK_MAX}`)),
      h('small', { class: 'muted' }, ready ? `Đầy thì quả kế tiếp chắc chắn nở ra Thần thú` : `Dẹp yên ${PETS.hoa_ly.need} vùng, có linh thú đầu tiên rồi mới ấp được trứng`)),
    h('div', { class: 'pet-stock' },
      h('span', {}, iconImg('dan_thu', 22), h('b', {}, fmt(s.pet.dan)), h('small', {}, 'Linh Đan')),
      h('span', {}, iconImg('thu_hon', 22), h('b', {}, fmt(s.pet.hon)), h('small', {}, 'Thú Hồn')),
      h('button', { class: 'btn tiny', onclick: () => { haptic('select'); ratesDialog(); } }, 'Tỉ lệ, cách kiếm')),
    h('div', { class: 'pet-grid' }, [...order, ...rest].map(tile)));
}

function ratesDialog() {
  const row = (a, b, c, cls = '') => h('div', { class: `rate-row ${cls}` }, h('span', {}, a), h('b', {}, b), h('b', {}, c));
  const src = (icon, name, text) => h('div', { class: 'src-row' }, iconImg(icon, 26), h('div', {}, h('b', {}, name), h('small', {}, text)));
  return modal({
    title: 'Trứng linh thú',
    body: h('div', { class: 'rates' },
      row('Nở ra', 'Linh Thú', 'Thần Thú', 'head'),
      [3, 2, 1, 0].map((q) => row(h('span', { class: `qn r${q}` }, PET_RANKS[q]), rate(EGGS.linh.odds[q]), rate(EGGS.than.odds[q]))),
      row('Cơ duyên mỗi quả', `+${EGGS.linh.luck}`, `+${EGGS.than.luck}`),
      h('p', { class: 'muted small' }, `Đủ ${LUCK_MAX} cơ duyên mà chưa gặp Thần thú thì chắc chắn gặp. Quả đầu tiên bạn ấp ít nhất là Thú hiếm. Nở trùng con đã có thì thành Thú Hồn: ${DUP_HON.map((n, q) => `${PET_RANKS[q].toLowerCase()} ${n}`).join(', ')}.`),
      src('trung_linh', EGGS.linh.name, 'Lần đầu dẹp yên một vùng chắc chắn có; tỉ thí lại chủ tướng 25%. Tháp chủ mỗi 10 tầng, rương vàng, người buôn, top 50 Lôi đài.'),
      src('trung_than', EGGS.than.name, 'Lần đầu dẹp yên một vùng Ác mộng chắc chắn có; đánh lại chủ tướng Ác mộng 6%. Tháp chủ mỗi 50 tầng, top 10 và hạng 1 Lôi đài.'),
      src('dan_thu', 'Linh Đan', 'Nuôi linh thú lên cấp. Tinh anh, phó tướng, chủ tướng đều rơi, quân thường thỉnh thoảng; luyện từ nguyên liệu thừa trong túi cũng được.'),
      src('thu_hon', 'Thú Hồn', 'Tăng sao. Chủ tướng rơi, tinh anh thỉnh thoảng; nở trùng linh thú được nhiều nhất.')),
    buttons: [{ label: 'Đã hiểu', kind: 'primary', value: null }], dismissable: true,
  });
}

// ---------- Xem và nuôi một con ----------
export async function petDialog(o, id) {
  const { s } = o;
  const p = PETS[id];
  const own = petUnlocked(s, id);
  const box = h('div', { class: `pet-dlg q${p.q}` });
  const actor = own ? createPetActor(id, { size: 96, cheer: true }).el : h('img', { class: 'pd-shadow', src: `img/linh/${id}.webp`, alt: '' });
  const did = (ev) => { o.persist(); haptic(ev); draw(true); };
  function draw(pop = false) {
    const n = petLevel(s, id);
    const st = petStar(s, id);
    const g = petProgress(s, id);
    const rows = effectRows(id, own ? n : 1, own ? st : 0);
    const head = h('div', { class: `pd-head ${pop ? 'pop' : ''}` },
      h('div', { class: 'pd-stage' }, actor),
      h('b', { class: `qn r${p.q}` }, p.name),
      h('div', { class: 'pd-tags' }, rankTag(p.q), o.elemTag(p.el), own ? h('span', { class: 'pd-lv' }, `Cấp ${n}`) : null),
      own ? stars(st, 20) : null,
      h('p', { class: 'muted small' }, p.desc));
    const fx = h('div', { class: 'pd-fx' }, rows.map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b))),
      p.gift ? h('div', { class: 'pd-gift' }, h('b', { class: 'gold' }, p.gift[0]), h('span', {}, `: ${p.gift[1]}`)) : null);
    const parts = [head, fx];
    if (!own) parts.push(h('p', { class: 'gold small center' }, p.q ? 'Nở ra từ trứng linh thú.' : `Tự theo bạn khi dẹp yên ${p.need} vùng.`));
    else {
      // cho ăn: lên một cấp, hoặc ăn tới hết đan / hết cấp
      const one = danNeed(s, id, 1);
      const all = Math.min(s.pet.dan, danNeed(s, id, 99));
      parts.push(h('div', { class: 'pd-act' },
        h('div', { class: 'ach-bar' }, h('i', { style: { width: `${g.pct}%` } }), h('span', {}, g.max ? `Cấp ${g.n} (tối đa${st < PET_STAR_MAX ? ', tăng sao để mở thêm' : ''})` : `Còn ${fmt(g.left)} điểm lên cấp ${g.n + 1} / ${g.cap}`)),
        // hết cấp của sao này thì nút mờ đi chứ không biến mất: bảng giữ nguyên chiều cao, nút Tăng sao không chạy chỗ khác
        h('div', { class: 'pd-btns' },
          h('button', { class: 'btn small', disabled: g.max || s.pet.dan < one, onclick: () => { const r = feedPet(s, id, one); if (!r.ok) return toast(r.reason); did('medium'); } }, iconImg('dan_thu', 18), g.max ? ' Đủ cấp' : ` Lên 1 cấp (${fmt(one)})`),
          h('button', { class: 'btn small', disabled: g.max || !all, onclick: () => { const r = feedPet(s, id, all); if (!r.ok) return toast(r.reason); did(r.up ? 'success' : 'medium'); if (r.up) toast(`${p.name} lên cấp ${r.up}`); } }, all ? `Cho ăn ${fmt(all)}` : 'Cho ăn')),
        h('small', { class: 'muted' }, `Bạn có ${fmt(s.pet.dan)} Linh Đan`)));
      if (st < PET_STAR_MAX) {
        const cost = starCost(id, st);
        const last = st + 1 === PET_STAR_MAX;
        parts.push(h('div', { class: 'pd-act' },
          h('div', { class: 'pd-star' }, h('span', {}, `Lên ${st + 1} sao: đòn và hộ chủ mạnh hơn, cấp tối đa ${petCap(s, id) + PET_STAR_LEVELS}${last ? ', ra đòn sớm hơn 1 nước' : ''}`)),
          h('button', { class: `btn small ${s.pet.hon >= cost ? 'primary' : ''}`, disabled: s.pet.hon < cost, onclick: () => { const r = starUp(s, id); if (!r.ok) return toast(r.reason); did('success'); toast(`${p.name} đạt ${r.star} sao!`); } },
            iconImg('thu_hon', 18), ` Tăng sao (${fmt(s.pet.hon)}/${fmt(cost)})`)));
      } else {
        parts.push(h('div', { class: 'pd-act' }, h('div', { class: 'pd-star gold' }, `Đủ ${PET_STAR_MAX} sao: ra đòn sớm hơn 1 nước.`),
          h('button', { class: 'btn small', disabled: true }, iconImg('thu_hon', 18), ` Đã đủ sao (${fmt(s.pet.hon)})`)));
      }
    }
    box.replaceChildren(...parts);
  }
  draw();
  const on = s.pet.on === id;
  const v = await modal({
    body: box, dismissable: true,
    buttons: [{ label: 'Đóng', value: null }, ...(own ? [{ label: on ? 'Cho nghỉ' : 'Mang theo', kind: on ? '' : 'primary', value: 'pet' }] : [])],
  });
  if (v === 'pet') {
    const r = setPet(s, on ? null : id);
    if (!r.ok) return toast(r.reason);
    o.persist(); haptic('select');
    toast(on ? `${p.name} ở nhà nghỉ` : `${p.name} đi cùng bạn`);
  }
  if (own) o.refresh();
}

// ---------- Ấp trứng ----------
let hatching = false;
async function hatchScene(o, kind, count) {
  if (hatching) return;
  const { s } = o;
  // ấp xong ghi lại ngay rồi mới diễn, tắt game giữa chừng cũng không mất
  const got = [];
  for (let i = 0; i < count; i++) { const r = hatch(s, kind, o.rng); if (!r.ok) { if (!i) return toast(r.reason); break; } got.push(r); }
  hatching = true;
  o.persist();
  const best = Math.max(...got.map((r) => r.q));
  let skip = null;
  const tap = (ms) => new Promise((res) => { const t = setTimeout(res, ms); skip = () => { clearTimeout(t); res(); }; });
  const stage = h('div', { class: 'ht-stage' });
  const foot = h('div', { class: 'ht-foot' });
  const wrap = h('div', { class: `hatch r${best}`, onclick: () => skip && skip() }, stage, foot);
  document.body.append(wrap);
  const egg = (name, cls) => h('img', { src: `img/trung/${kind}${name}.webp`, class: cls, alt: '', draggable: 'false' });
  const whole = egg('', 'ht-egg');
  const crack = egg('_nut', 'ht-egg crack');
  const nest = h('div', { class: 'ht-nest' }, h('div', { class: 'ht-glow' }), whole, crack, count > 1 ? h('b', { class: 'ht-x' }, `×${got.length}`) : null);
  stage.append(nest);
  haptic('light');
  await tap(900);
  nest.classList.add('s2'); // rung mạnh, vết nứt sáng dần theo màu bậc
  haptic('medium');
  await tap(best >= 2 ? 1500 : 1000);
  nest.classList.add('s3'); // vỡ
  haptic(best >= 2 ? 'success' : 'heavy');
  await sleep(360);
  // con mới (hoặc ấp một quả) thì hiện lớn từng con
  const big = got.length === 1 ? got : got.filter((r) => r.fresh);
  for (const [i, r] of big.entries()) {
    stage.replaceChildren(reveal(r));
    haptic(r.q >= 2 ? 'success' : 'medium');
    if (got.length === 1) break;
    foot.replaceChildren(h('small', { class: 'muted' }, 'Chạm để tiếp tục'));
    await tap(i === big.length - 1 ? 3500 : 2600);
  }
  if (got.length > 1) {
    const hon = got.reduce((a, r) => a + r.hon, 0);
    stage.replaceChildren(h('div', { class: 'ht-list' }, got.map((r, i) => h('div', { class: `ht-cell r${r.q}`, style: { animationDelay: `${i * 60}ms` } },
      h('img', { src: `img/linh/${r.id}.webp`, alt: '' }), h('b', { class: `qn r${r.q}` }, PETS[r.id].name),
      r.fresh ? h('small', { class: 'gold' }, 'Mới!') : h('small', {}, iconImg('thu_hon', 13), ` +${r.hon}`)))),
    hon ? h('p', { class: 'ht-sum' }, iconImg('thu_hon', 20), ` +${fmt(hon)} Thú Hồn`) : null);
  }
  const end = (next) => {
    hatching = false;
    wrap.remove();
    if (next) hatchScene(o, kind, next); else o.refresh();
  };
  const left = s.pet.egg[kind];
  const again = Math.min(count, left);
  const fresh = got.length === 1 && got[0].fresh ? got[0].id : null;
  foot.replaceChildren(...[
    h('button', { class: 'btn', onclick: () => end(0) }, 'Xong'),
    fresh && s.pet.on !== fresh ? h('button', { class: `btn ${again ? '' : 'primary'}`, onclick: () => { setPet(s, fresh); o.persist(); toast(`${PETS[fresh].name} đi cùng bạn`); end(0); } }, 'Mang theo') : null,
    again ? h('button', { class: 'btn primary', onclick: () => end(again) }, again > 1 ? `Ấp ${again} nữa` : `Ấp tiếp (${fmt(left)})`) : null,
  ].filter(Boolean));
}
function reveal(r) {
  const p = PETS[r.id];
  return h('div', { class: `ht-reveal r${r.q}` },
    h('div', { class: 'ht-rays' }), Array.from({ length: 12 }, (_, i) => h('i', { style: `--a:${i * 30}deg` })),
    h('div', { class: 'ht-pet' }, createPetActor(r.id, { size: 120, cheer: true }).el),
    h('b', { class: `qn r${r.q}` }, p.name),
    rankTag(r.q),
    r.sure ? h('small', { class: 'gold' }, 'Cơ duyên đã đủ!') : null,
    r.fresh ? h('p', {}, p.desc) : h('p', {}, 'Đã có con này: ', iconImg('thu_hon', 18), h('b', { class: 'gold' }, ` +${r.hon} Thú Hồn`)));
}
