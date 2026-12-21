// Biểu tượng vector (SVG): khối bóng, màu rực, viền mực tím. Dùng cho ô xếp hình, tuyệt chiêu, vật phẩm, menu.
const INK = '#2a1233';
const o = (w = 3) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const S = o();
// chuyển màu nhiều nấc: lg('id', ['#a','#b',...], hướng)
const lg = (id, cs, x2 = 0, y2 = 1, x1 = 0, y1 = 0) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${cs.map((c, i) => `<stop offset="${(i / (cs.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const rg = (id, cs, cx = 0.35, cy = 0.28, r = 0.85) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${cs.map((c, i) => `<stop offset="${(i / (cs.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('')}</radialGradient>`;
// vệt bóng trắng
const shine = (d, w = 3, a = 0.85) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="${a}"/>`;
// nét hai lớp: viền mực bên ngoài, màu bên trong
const rod = (d, c, w, b = 3) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + b}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const P = (n) => n.toFixed(1);
const around = (n, fn, off = 0) => Array.from({ length: n }, (_, i) => fn((i / n) * Math.PI * 2 + off, i)).join('');
const star = (cx, cy, R, r, n, off = -Math.PI / 2) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = off + (i * Math.PI) / n; const k = i % 2 ? r : R; return `${P(cx + Math.cos(a) * k)} ${P(cy + Math.sin(a) * k)}`; }).join('L')}Z`;

const GOLD = ['#fff6bd', '#ffcf4a', '#d98a18'];
const FIRE = '<path d="M32 60 C17 60 10 48 14 37 C17 29 25 27 23 13 C33 18 37 26 35 33 C39 29 40 21 38 12 C50 21 56 35 53 46 C50 56 42 60 32 60 Z"';
const DROP = '<path d="M32 4 C41 19 53 29 53 42 C53 54 43 61 32 61 C21 61 11 54 11 42 C11 29 23 19 32 4 Z"';

const RAW = {
  // ---- 7 ô xếp hình ----
  dao: `<defs>${lg('b', ['#ffffff', '#cfe2fb', '#6f93cc'], 1, 1)}${lg('g', GOLD)}${lg('h', ['#ff6a52', '#b01c2c'], 1, 1)}</defs>
    <path d="M20 46 C13 50 10 57 3 58 C7 61 15 61 19 56 C21 60 27 60 29 57 C25 56 24 51 24 49 Z" fill="url(#h)" ${o(2.4)}/>
    <path d="M18 37 C26 23 39 9 62 1 C64 18 53 35 30 50 Z" fill="url(#b)" ${S}/>
    <path d="M20.5 37.5 C29 24 41 12 59 4 C49 15 39 27 26.5 43 Z" fill="#fff" opacity=".8"/>
    <path d="M33 45 C47 35 57 24 60.5 8 C61 20 52 33 33 45 Z" fill="#3f62a4" opacity=".35"/>
    ${rod('M19 46 L8 57', '#c22a30', 5.5)}
    <path d="M17.5 45 L21 48.5 M13.5 49 L17 52.5" stroke="#ffd76a" stroke-width="2"/>
    <path d="M12 34 C18 32 22 36 26 40 C31 44 35 47 34 54 C27 54 24 50 21 46 C17 43 13 41 12 34 Z" fill="url(#g)" ${S}/>
    <circle cx="23" cy="43.5" r="3.4" fill="#ff4a3a" ${o(2)}/><circle cx="22" cy="42.5" r="1.1" fill="#fff"/>`,
  khien: `<defs>${rg('r', GOLD)}${rg('c', ['#8fdcff', '#2f84ea', '#153a9a'])}</defs>
    <circle cx="32" cy="32.5" r="29" fill="url(#r)" ${S}/>
    <circle cx="32" cy="32.5" r="21.5" fill="url(#c)" ${o(2.4)}/>
    ${around(12, (a) => `<circle cx="${P(32 + Math.cos(a) * 25.2)}" cy="${P(32.5 + Math.sin(a) * 25.2)}" r="1.9" fill="#fff8cf" stroke="#a8660e" stroke-width="1"/>`)}
    <circle cx="32" cy="32.5" r="17.5" fill="none" stroke="#bfeaff" stroke-width="1.4" opacity=".6" stroke-dasharray="3 3"/>
    <path d="${star(32, 32.5, 16, 6.6, 8)}" fill="url(#r)" ${o(2)}/>
    <circle cx="32" cy="32.5" r="5" fill="#fff3b0" stroke="#a8660e" stroke-width="1.6"/>
    ${shine('M14.5 24 A20 20 0 0 1 25 14')}${shine('M8.5 24 A25 25 0 0 1 16 14', 2, 0.9)}`,
  sam: `<defs>${lg('r', ['#fff6dc', '#ffd9a0', '#d98f52'], 1, 0.6)}${lg('l', ['#d6ff8a', '#4cc04a', '#147a3c'])}</defs>
    <path d="M31 25 C20 28 6 24 4 12 C16 8 28 12 31 25 Z" fill="url(#l)" ${S}/>
    <path d="M33 25 C44 28 58 24 60 12 C48 8 36 12 33 25 Z" fill="url(#l)" ${S}/>
    <path d="M32 27 C22 20 22 7 32 1 C42 7 42 20 32 27 Z" fill="url(#l)" ${S}/>
    <path d="M9 14 C17 15 24 18 29 23 M55 14 C47 15 40 18 35 23 M32 6 L32 21" fill="none" stroke="#0f6a34" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
    <path d="M24 26 C13 30 13 42 20 47 C18 53 14 56 9 58 C17 61 25 59 28 54 C29 58 30 61 33 63 C36 61 36 57 37 54 C41 59 48 60 55 57 C50 55 46 52 45 47 C52 41 51 30 40 26 C35 24 29 24 24 26 Z" fill="url(#r)" ${S}/>
    <path d="M21 36 L27 37.5 M42 33 L37 34.5 M25 46 L31 47 M44 42 L39 43" stroke="#c07a3c" stroke-width="2" stroke-linecap="round"/>
    ${shine('M20 33 C21 30.5 23 29.5 25.5 29')}
    <circle cx="27" cy="22" r="4.4" fill="#ff3b3b" ${o(2.2)}/><circle cx="37" cy="22.5" r="4.4" fill="#ff3b3b" ${o(2.2)}/><circle cx="32" cy="17.5" r="4.4" fill="#ff5a4a" ${o(2.2)}/>
    <circle cx="25.6" cy="20.6" r="1.2" fill="#fff"/><circle cx="35.6" cy="21" r="1.2" fill="#fff"/><circle cx="30.6" cy="16" r="1.2" fill="#fff"/>`,
  tien: `<defs>${rg('g', ['#fffbd0', '#ffd84e', '#e89a1c'])}${lg('e', ['#f0a92a', '#a85c08'])}${lg('i', ['#ffe88a', '#f2b02e'], 1, 1)}</defs>
    <circle cx="32" cy="35" r="28" fill="url(#e)" ${S}/>
    <circle cx="32" cy="30.5" r="28" fill="url(#g)" ${S}/>
    <circle cx="32" cy="30.5" r="21.5" fill="url(#i)" stroke="#b8700e" stroke-width="2.2"/>
    <rect x="23.5" y="22" width="17" height="17" rx="2.5" fill="#7a3d0a" ${S}/>
    <path d="M25 37 V23.8 H39" fill="none" stroke="#4a2206" stroke-width="2"/>
    <path d="M32 11.5 v6 M28 13 h8 M28 47 h8 M32 44 v5.5 M14.5 27 v7 M18 30.5 h-6 M49.5 27 v7 M46 30.5 h6" stroke="#b8700e" stroke-width="3" stroke-linecap="round"/>
    ${shine('M9.5 23 A23.5 23.5 0 0 1 22 9', 3.4, 0.95)}${shine('M52 43 A23.5 23.5 0 0 1 47 48.5', 2.4, 0.7)}`,
  ngoc: `<defs>${lg('a', ['#b6fff0', '#1fd3b4', '#067a78'], 1, 1)}${lg('t', ['#f2fffb', '#7df5de'], 0.6, 1)}</defs>
    <path d="M18 5 H46 L62 23 L32 62 L2 23 Z" fill="url(#a)" ${S}/>
    <path d="M18 5 L21 22 L2 23 Z" fill="#e2fff8" opacity=".75"/><path d="M46 5 L43 22 L62 23 Z" fill="#18a596"/>
    <path d="M18 5 H46 L43 22 H21 Z" fill="url(#t)"/>
    <path d="M2 23 L21 22 L32 62 Z" fill="#2fd8bd"/><path d="M62 23 L43 22 L32 62 Z" fill="#08776f"/>
    <path d="M21 22 H43 L32 62 Z" fill="#14b39f"/><path d="M21 22 L32 62 L29 22 Z" fill="#8ff7e2" opacity=".7"/>
    <path d="M18 5 L21 22 L2 23 M46 5 L43 22 L62 23 M21 22 H43 M21 22 L32 62 L43 22" fill="none" stroke="#045a58" stroke-width="1.5" stroke-linejoin="round" opacity=".75"/>
    <path d="M18 5 H46 L62 23 L32 62 L2 23 Z" fill="none" ${S}/>
    <path d="${star(18, 17, 8.5, 2.1, 4)}" fill="#fff"/><path d="${star(47, 33, 5, 1.3, 4)}" fill="#fff" opacity=".9"/>`,
  phu: `<defs>${lg('p', ['#f0b8ff', '#a450f0', '#5a1cb8'], 0.6, 1)}${lg('g', GOLD)}</defs>
    <g transform="rotate(-9 32 32)">
      <path d="M14 8 H50 V50 L44 56 L38 50 L32 56 L26 50 L20 56 L14 50 Z" fill="url(#p)" ${S}/>
      <path d="M18.5 13 H45.5 V45" fill="none" stroke="#e9c4ff" stroke-width="1.6" opacity=".8"/><path d="M18.5 13 V45" stroke="#e9c4ff" stroke-width="1.6" opacity=".8"/>
      <rect x="9" y="3" width="46" height="9" rx="4.5" fill="url(#g)" ${S}/>
      <path d="M32 16 V44 M23 21 H41 M25 28 C28 25 36 25 39 28 M22 35 H42 M26 41 L32 37 L38 41" fill="none" stroke="#4a0f8a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M32 16 V44 M23 21 H41 M25 28 C28 25 36 25 39 28 M22 35 H42 M26 41 L32 37 L38 41" fill="none" stroke="#ffe27a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${shine('M13.5 6.6 H26', 2)}
    </g>`,
  trong: `<defs>${lg('t', ['#ff9a5a', '#f0402e', '#93122a'], 1, 0.3)}${rg('m', ['#fffef2', '#ffe9b4', '#e0a860'], 0.4, 0.35)}${lg('g', GOLD)}</defs>
    <path d="M9 26 C3 37 4 48 12 54 C23 62 41 62 52 54 C60 48 61 37 55 26 Z" fill="url(#t)" ${S}/>
    <path d="M8 46 C20 57 44 57 56 46 L53.5 52 C42 61 22 61 10.5 52 Z" fill="url(#g)" ${o(2)}/>
    <path d="${star(32, 42, 8, 3.6, 8)}" fill="url(#g)" ${o(1.8)}/>
    ${shine('M10.5 33 C8.5 38 9 42 11 45', 3, 0.6)}
    <ellipse cx="32" cy="24" rx="26" ry="12" fill="url(#g)" ${S}/>
    <ellipse cx="32" cy="23" rx="21" ry="8.6" fill="url(#m)" ${o(2.2)}/>
    <ellipse cx="32" cy="23" rx="9" ry="3.6" fill="none" stroke="#d8783a" stroke-width="2.2"/>
    ${rod('M5 4 L25 19', '#e0a060', 3.6)}${rod('M59 4 L39 19', '#e0a060', 3.6)}
    <circle cx="25.5" cy="19.5" r="5.2" fill="#ff4a3a" ${o(2.4)}/><circle cx="38.5" cy="19.5" r="5.2" fill="#ff4a3a" ${o(2.4)}/>
    <circle cx="24" cy="18" r="1.5" fill="#fff"/><circle cx="37" cy="18" r="1.5" fill="#fff"/>`,

  // ---- hệ ----
  fire: `<defs>${lg('o', ['#ffc24a', '#ff6a2a', '#c81e28'])}${lg('i', ['#fffbd0', '#ffc03a'])}</defs>
    ${FIRE} fill="url(#o)" ${S}/>
    <path d="M32 57 C23 57 19 50 22 43 C24 38 31 38 29 30 C37 35 43 42 42 49 C41 55 37 57 32 57 Z" fill="url(#i)"/>${shine('M18 42 C19 37 22 35 24 32', 2.6, 0.6)}`,
  water: `<defs>${lg('w', ['#d4f6ff', '#4ab8ff', '#1450b8'])}</defs>
    ${DROP} fill="url(#w)" ${S}/>${shine('M19 42 C19 35 24 29 27 25', 3.6)}
    <path d="M40 53 C45 51 47 47 47 42" fill="none" stroke="#bff0ff" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>`,
  leaf: `<defs>${lg('l', ['#e2ff8a', '#58c84a', '#12743a'], 1, 1)}</defs>
    ${rod('M13 51 L5 59', '#5fa83a', 3)}
    <path d="M12 53 C7 26 29 6 60 4 C62 34 40 57 12 53 Z" fill="url(#l)" ${S}/>
    <path d="M14 51 C27 39 39 26 54 11 M26 39 L23 26 M35 30 L48 32 M41 24 L39 14" stroke="#0f6a34" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".75"/>${shine('M17 37 C20 26 28 18 38 14', 2.8, 0.65)}`,

  bolt: `<defs>${lg('b', ['#fffbd0', '#ffd83a', '#f09a1a'], 0.6, 1)}${rg('c', ['#c9a2ff', '#7a3cf0', '#3a1292'], 0.5, 0.35, 0.7)}</defs>
    <circle cx="32" cy="32" r="28" fill="url(#c)" ${S}/>
    <path d="M38 3 L13 36 H28 L22 62 L52 25 H36 L44 3 Z" fill="url(#b)" ${S}/>${shine('M36 9 L22 29', 3, 0.9)}${shine('M9 27 C11 18 16 12 22 9', 2.6, 0.55)}`,

  // ---- tuyệt chiêu ----
  loi_kich: `<defs>${lg('b', ['#ffffff', '#dcd4ff', '#8a6ae0'], 1, 1)}${lg('y', ['#fff9c0', '#ffd22e', '#f08a14'], 0.6, 1)}${lg('g', GOLD)}</defs>
    <path d="M4 22 L18 18 L14 8 L30 16 L38 4 L40 18 L58 12 L48 26 L62 34 L46 37 L50 52 L36 43 L26 58 L25 42 L6 44 L17 33 Z" fill="#7a3cf0" ${S}/>
    <path d="M62 2 L58 14 L25 47 L17 39 L50 6 Z" fill="url(#b)" ${o(2.8)}/><path d="M58 6 L22 42" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    ${rod('M12 34 L30 52', '#ffcf4a', 4.4)}${rod('M19 45 L8 56', '#5a2a9a', 5)}<circle cx="6.500" cy="57.500" r="3.6" fill="url(#g)" ${o(2)}/>
    <path d="M47 30 L36 44 H44 L38 59 L59 39 H50 L57 30 Z" fill="url(#y)" ${o(2.6)}/>`,
  loi_an: `<defs>${rg('c', ['#d9bcff', '#8a4af4', '#3a1292'], 0.5, 0.35, 0.75)}${lg('y', ['#fff9c0', '#ffd22e', '#f08a14'], 0.6, 1)}${lg('g', GOLD)}</defs>
    ${around(8, (a) => `<path d="M${P(32 + Math.cos(a - 0.16) * 25)} ${P(32 + Math.sin(a - 0.16) * 25)} L${P(32 + Math.cos(a) * 33)} ${P(32 + Math.sin(a) * 33)} L${P(32 + Math.cos(a + 0.16) * 25)} ${P(32 + Math.sin(a + 0.16) * 25)} Z" fill="url(#g)" ${o(2.2)}/>`, 0.39)}
    <circle cx="32" cy="32" r="25" fill="url(#g)" ${S}/><circle cx="32" cy="32" r="19.5" fill="url(#c)" ${o(2.2)}/>
    <path d="M36 13 L20 34 H30 L26 51 L45 28 H34 L40 13 Z" fill="url(#y)" ${o(2.6)}/>${shine('M34 18 L26 29', 2.4, 0.9)}${shine('M11 24 C14 17 19 13 25 11', 2.6, 0.8)}`,
  van_loi: `<defs>${lg('c', ['#b49aff', '#6a45d0', '#2c1470'])}${lg('y', ['#fff9c0', '#ffd22e', '#f08a14'], 0.6, 1)}</defs>
    <path d="M17 27 L6 43 H13 L8 58 L24 38 H16 L24 27 Z" fill="url(#y)" ${o(2.6)}/><path d="M49 27 L41 40 H47 L43 54 L59 37 H51 L57 27 Z" fill="url(#y)" ${o(2.6)}/>
    <path d="M35 24 L20 44 H30 L24 63 L46 38 H35 L43 24 Z" fill="url(#y)" ${S}/>
    <path d="M14 31 C4 31 0 22 6 16 C8 9 17 8 21 11 C25 1 41 0 45 9 C54 6 63 13 60 21 C61 28 55 31 50 31 Z" fill="url(#c)" ${S}/>${shine('M11 18 C13 14 17 13 20 14', 2.6, 0.75)}${shine('M28 9 C31 6 35 6 38 7', 2.6, 0.75)}`,
  liet_hoa: `<defs>${lg('o', ['#ffd24a', '#ff6a1e', '#d01c24'], 1, 0, 0, 1)}${lg('b', ['#ffffff', '#ffe9b0', '#ff9a3a'], 1, 1)}${lg('g', GOLD)}</defs>
    <path d="M13 47 C5 37 8 26 16 22 C16 27 18 29 21 29 C19 17 28 8 38 7 C36 12 37 15 40 16 C45 10 52 6 62 3 C60 18 59 33 48 44 C40 53 24 57 13 47 Z" fill="url(#o)" ${S}/>
    <path d="M18 42 C26 28 38 16 57 8 C54 24 45 38 26 49 Z" fill="url(#b)" ${o(2.2)}/>
    ${rod('M19 47 L9 57', '#8c1c2c', 4.6)}<path d="M13 37 C20 38 27 45 28 53" fill="none" stroke="${INK}" stroke-width="7.5" stroke-linecap="round"/><path d="M13 37 C20 38 27 45 28 53" fill="none" stroke="#ffcf4a" stroke-width="4" stroke-linecap="round"/>`,
  thieu_thanh: `<defs>${lg('o', ['#ffe06a', '#ff7a1e', '#d01c24'])}${lg('w', ['#b8684a', '#5e2430'])}</defs>
    <path d="M32 2 C33 10 41 13 43 21 C46 19 47 15 46 11 C56 20 60 31 56 42 H8 C4 31 9 21 18 14 C17 19 19 22 22 23 C22 14 28 9 32 2 Z" fill="url(#o)" ${S}/>
    <path d="M32 15 C34 23 42 26 41 36 H23 C22 28 30 25 32 15 Z" fill="#fff3a0" opacity=".9"/>
    <path d="M8 60 V34 H16 V39 H22 V34 H28 V39 H36 V34 H42 V39 H48 V34 H56 V60 Z" fill="url(#w)" ${S}/>
    <path d="M26 60 V52 C26 45 38 45 38 52 V60 Z" fill="#ffb03a" ${o(2.4)}/><path d="M12 46 H20 M44 46 H52 M12 53 H19 M45 53 H52" stroke="#3a1424" stroke-width="2" stroke-linecap="round" opacity=".6"/>`,
  hoa_long: `<defs>${lg('o', ['#ffe06a', '#ff6a1e', '#b8142a'])}${lg('g', GOLD)}</defs>
    <path d="M50 61 C28 64 8 56 8 40 C8 27 20 22 30 26 C24 28 21 33 24 38 C28 45 42 46 48 38 C44 38 41 37 39 34 L30 33 L36 28 C30 24 24 18 14 18 C20 12 30 11 37 14 C37 9 35 6 31 3 C40 3 46 7 49 13 C53 12 56 10 58 6 C60 13 58 19 55 23 C61 28 62 34 60 39 L52 34 C58 48 44 58 30 53 C35 59 43 61 50 61 Z" fill="url(#o)" ${S}/>
    <path d="M40 21 L49 24 L42 27 Z" fill="#fff8c8" ${o(1.8)}/><circle cx="45" cy="24" r="1.5" fill="${INK}"/>
    <path d="M14 44 C18 53 30 58 42 58" fill="none" stroke="url(#g)" stroke-width="3" stroke-linecap="round"/>${shine('M14 34 C16 30 19 28.5 22 28', 2.6, 0.7)}`,
  hoi_xuan: `<defs>${lg('p', ['#fff2fb', '#ff9ad0', '#e0408e'])}${lg('l', ['#d4ff8a', '#2fae52'])}${lg('w', ['#bff2ff', '#2a7ae0'])}</defs>
    <path d="M4 47 C14 40 50 40 60 47 C54 60 10 60 4 47 Z" fill="url(#w)" ${S}/>
    <path d="M32 50 C14 50 5 40 5 30 C16 29 26 36 32 50 Z" fill="url(#p)" ${S}/><path d="M32 50 C50 50 59 40 59 30 C48 29 38 36 32 50 Z" fill="url(#p)" ${S}/>
    <path d="M32 50 C18 44 14 31 18 19 C28 23 33 35 32 50 Z" fill="url(#p)" ${S}/><path d="M32 50 C46 44 50 31 46 19 C36 23 31 35 32 50 Z" fill="url(#p)" ${S}/>
    <path d="M32 51 C22 42 22 22 32 10 C42 22 42 42 32 51 Z" fill="url(#p)" ${S}/>
    <path d="M32 1 V9 M28 5 H36" stroke="#eaffc0" stroke-width="3" stroke-linecap="round"/>${shine('M28 26 C28 31 29 35 30 38', 2.4, 0.8)}`,
  thuy_thuan: `<defs>${lg('s', ['#d4f8ff', '#3aa4f4', '#123f9e'], 0.7, 1)}${lg('g', GOLD)}</defs>
    <path d="M32 2 L57 10 V30 C57 46 46 57 32 62 C18 57 7 46 7 30 V10 Z" fill="url(#g)" ${S}/>
    <path d="M32 9 L50.5 15 V30 C50.5 42 42 51 32 55 C22 51 13.5 42 13.5 30 V15 Z" fill="url(#s)" ${o(2.2)}/>
    <path d="M14 33 C20 26 26 28 29 32 C33 37 39 36 41 31 C37 32 35 29 37 26 C42 22 49 26 50 33 C49 42 42 50 32 55 C22 50 15 42 14 33 Z" fill="#fff" opacity=".85"/>
    <path d="M18 40 C24 35 29 39 33 42 C38 45 43 43 46 39" fill="none" stroke="#2a7ae0" stroke-width="2.6" stroke-linecap="round"/>${shine('M18.5 27 V18.5 L27 15.5', 2.8, 0.85)}`,
  bang_phong: `<defs>${lg('i', ['#ffffff', '#a4ecff', '#3a8cf0'], 0.8, 1)}</defs>
    <path d="M32 0 L41 22 L32 46 L23 22 Z" fill="url(#i)" ${S}/>
    <path d="M9 14 L26 30 L27 50 L11 36 Z" fill="url(#i)" ${S}/><path d="M55 14 L38 30 L37 50 L53 36 Z" fill="url(#i)" ${S}/>
    <path d="M3 47 C10 38 20 46 26 44 C30 42 34 42 38 44 C44 46 54 38 61 47 C58 60 46 62 32 62 C18 62 6 60 3 47 Z" fill="url(#i)" ${S}/>
    <path d="M32 5 L32 38 M12 18 L25 33 M52 18 L39 33" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/><path d="M10 50 C18 46 24 52 32 50 C40 48 48 46 54 50" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,

  // ---- chỉ số, vật phẩm, menu ----
  heart: `<defs>${rg('h', ['#ffb0a0', '#ff4a4a', '#b4102e'])}</defs>
    <path d="M32 59 C14 46 4 36 4 22 C4 12 12 5 21 5 C27 5 30.5 8.5 32 13 C33.5 8.5 37 5 43 5 C52 5 60 12 60 22 C60 36 50 46 32 59 Z" fill="url(#h)" ${S}/>${shine('M11 22 C11 16 15 12 20 11.5', 4)}`,
  shield: `<defs>${lg('s', ['#ffffff', '#a8c4e4', '#4a6a9a'], 0.8, 1)}${lg('c', ['#6ac0ff', '#1a4cb0'])}${lg('g', GOLD)}</defs>
    <path d="M32 3 L56 11 V30 C56 46 45 56 32 61 C19 56 8 46 8 30 V11 Z" fill="url(#s)" ${S}/>
    <path d="M32 11 L48 16.5 V30 C48 41 41 48 32 52 C23 48 16 41 16 30 V16.5 Z" fill="url(#c)" ${o(2)}/>
    <path d="${star(32, 31, 13, 5.4, 4)}" fill="url(#g)" ${o(2)}/>${shine('M13 28 V15.5 L24 11.5', 2.6, 0.9)}`,
  star: `<defs>${lg('s', GOLD)}</defs><path d="${star(32, 34, 31, 13.5, 5)}" fill="url(#s)" ${S}/><path d="${star(32, 34, 17, 7.6, 5)}" fill="#fff6c0" opacity=".7"/>${shine('M27 20 L31 11', 2.8, 0.9)}`,
  scroll: `<defs>${lg('p', ['#fffbe8', '#f6dfa8'])}${lg('w', ['#ffcf6a', '#b8601c'], 1, 0)}</defs>
    <rect x="11" y="13" width="42" height="38" fill="url(#p)" ${S}/>
    <path d="M19 23 h26 M19 31 h20 M19 39 h26" stroke="#b08a50" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="5" y="7" width="10" height="50" rx="5" fill="url(#w)" ${S}/><rect x="49" y="7" width="10" height="50" rx="5" fill="url(#w)" ${S}/>
    <circle cx="42" cy="44" r="6" fill="#e8352c" ${o(2)}/><path d="M39.5 44 h5 M42 41.5 v5" stroke="#ffe6b0" stroke-width="1.8" stroke-linecap="round"/>`,
  swords: `<defs>${lg('b', ['#ffffff', '#cfe2fb', '#6f93cc'], 1, 1)}${lg('c', ['#ffffff', '#cfe2fb', '#6f93cc'], 0, 1, 1, 0)}</defs>
    <path d="M6 4 C15 5 23 9 28 16 L48 41 L41 47 L17 26 C10 20 6 13 6 4 Z" fill="url(#b)" ${S}/>${rod('M45 45 L56 56', '#c22a30', 5)}
    <path d="M58 4 C49 5 41 9 36 16 L16 41 L23 47 L47 26 C54 20 58 13 58 4 Z" fill="url(#c)" ${S}/>${rod('M19 45 L8 56', '#c22a30', 5)}
    ${rod('M12 38 L27 51', '#ffcf4a', 4)}${rod('M52 38 L37 51', '#ffcf4a', 4)}${shine('M54 9 C47 12 42 16 38 21', 2.2, 0.9)}${shine('M10 9 C17 12 22 16 25 20', 2.2, 0.9)}`,
  bag: `<defs>${lg('b', ['#f0b070', '#b8683a', '#6a3224'])}${lg('g', GOLD)}</defs>
    <path d="M22 17 C13 27 5 37 7 48 C9 58 20 61 32 61 C44 61 55 58 57 48 C59 37 51 27 42 17 Z" fill="url(#b)" ${S}/>
    <path d="M18 8 C24 11 27 6 32 9 C37 6 40 11 46 8 C47 13 45 18 41 20 C35 23 29 23 23 20 C19 18 17 13 18 8 Z" fill="#d88a50" ${S}/>${rod('M21 19 C28 23 36 23 43 19', '#e8352c', 3)}
    <circle cx="32" cy="42" r="10.5" fill="url(#g)" ${o(2.4)}/><rect x="28" y="38" width="8" height="8" rx="1.4" fill="#7a3d0a"/>${shine('M14 44 C14 39 17 34 20 31', 3, 0.6)}`,
  anvil: `<defs>${lg('a', ['#d4e0f2', '#6a7a9c', '#2c3450'])}${lg('h', ['#ffd08a', '#a8602c'])}</defs>
    <path d="M3 28 H48 C55 28 60 31 62 36 C54 36 49 38 47 43 H40 L44 51 H52 V61 H12 V51 H20 L24 43 H18 C10 43 4 36 3 28 Z" fill="url(#a)" ${S}/>${shine('M8 32 H44', 2.4, 0.7)}
    ${rod('M30 22 L53 8', '#c87a3c', 4.4)}<path d="M17 14 L31 6 L38 18 L24 26 Z" fill="url(#a)" ${S}/>
    <path d="${star(12, 18, 8, 2.6, 4)}" fill="#ffe06a" stroke="#f08a1e" stroke-width="1.4"/><path d="${star(43, 24, 5, 1.6, 4)}" fill="#fff2a0"/>`,
  // Thông Thiên Tháp: tháp ba tầng mái cong, đỉnh nhọn, cửa sáng
  tower: `<defs>${lg('w', ['#ffe9c0', '#e0a868', '#8a4a2a'], 1, 0.4)}${lg('r', ['#ff8a6a', '#d0302c', '#7a1020'])}${lg('g', GOLD)}</defs>
    ${rod('M32 1 L32 9', '#ffcf4a', 2.6)}<circle cx="32" cy="2.5" r="2.6" fill="url(#g)" ${o(1.6)}/>
    <path d="M24 22 H40 V31 H24 Z M21 38 H43 V47 H21 Z M18 53 H46 V62 H18 Z" fill="url(#w)" ${S}/>
    <path d="M32 7 C27 13 20 17 12 18 C16 22 22 22 25 22 H39 C42 22 48 22 52 18 C44 17 37 13 32 7 Z" fill="url(#r)" ${S}/>
    <path d="M32 26 C25 31 15 33 7 34 C11 38 18 38 21 38 H43 C46 38 53 38 57 34 C49 33 39 31 32 26 Z" fill="url(#r)" ${S}/>
    <path d="M32 42 C24 47 12 49 3 50 C8 54 15 54 18 54 H46 C49 54 56 54 61 50 C52 49 40 47 32 42 Z" fill="url(#r)" ${S}/>
    <path d="M28 62 V56 C28 53 36 53 36 56 V62 Z" fill="#ffd76a" ${o(2)}/><circle cx="32" cy="42.5" r="2.4" fill="#ffd76a" ${o(1.6)}/><circle cx="32" cy="26.5" r="2" fill="#ffd76a" ${o(1.4)}/>
    ${shine('M16 33.5 C22 32.5 27 30.5 31 28', 2.2, 0.75)}${shine('M12 49.5 C20 48.5 26 46.5 31 44', 2.2, 0.75)}`,
  // Thành tựu: cúp vàng hai quai, chân đế đỏ, ngôi sao giữa thân
  trophy: `<defs>${lg('g', GOLD, 1, 1)}${lg('b', ['#ff8a6a', '#c8202c', '#6a0c1c'])}</defs>
    <path d="M17 12 C6 12 3 20 6 27 C9 33 16 35 21 35" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M17 12 C6 12 3 20 6 27 C9 33 16 35 21 35" fill="none" stroke="#ffcf4a" stroke-width="4" stroke-linecap="round"/>
    <path d="M47 12 C58 12 61 20 58 27 C55 33 48 35 43 35" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M47 12 C58 12 61 20 58 27 C55 33 48 35 43 35" fill="none" stroke="#ffcf4a" stroke-width="4" stroke-linecap="round"/>
    <path d="M14 5 H50 C50 26 44 38 32 40 C20 38 14 26 14 5 Z" fill="url(#g)" ${S}/>
    <path d="M28 40 H36 V48 H28 Z" fill="url(#g)" ${o(2.4)}/><path d="M19 48 H45 L48 61 H16 Z" fill="url(#b)" ${S}/>
    <path d="${star(32, 20, 9, 3.8, 5)}" fill="#fff6c0" stroke="#d98a18" stroke-width="1.6"/>${shine('M20 10 C20 19 22 26 26 31', 2.8, 0.85)}`,
  gear: `<defs>${rg('g', ['#ffffff', '#b4c4de', '#54648c'])}</defs>
    <path d="M${around(8, (a, i) => { const p = (d, r) => `${P(32 + Math.cos(a + d) * r)} ${P(32 + Math.sin(a + d) * r)}`; return `${i ? 'L' : ''}${p(-0.3, 22)} L${p(-0.2, 30)} L${p(0.2, 30)} L${p(0.3, 22)} `; })}Z" fill="url(#g)" ${S}/>
    <circle cx="32" cy="32" r="14" fill="#7c8cb4" ${o(2)}/><circle cx="32" cy="32" r="8" fill="#ffcf4a" ${o(2.6)}/>${shine('M15 25 A18 18 0 0 1 24 16', 2.6, 0.9)}`,
  gourd: `<defs>${rg('g', ['#ffd0a0', '#ff6a3a', '#a8142c'])}${lg('l', ['#d6ff8a', '#2f9a4a'])}</defs>
    ${rod('M32 3 L32 12', '#7aa83a', 3)}<path d="M34 7 C41 0 52 2 55 9 C48 15 39 14 34 7 Z" fill="url(#l)" ${o(2.4)}/>
    <path d="M32 10 C22 10 18 17 20 23 C21 27 24 29 24 31 C13 34 7 41 7 48 C7 57 18 62 32 62 C46 62 57 57 57 48 C57 41 51 34 40 31 C40 29 43 27 44 23 C46 17 42 10 32 10 Z" fill="url(#g)" ${S}/>
    ${rod('M23 31.5 C29 34.5 35 34.5 41 31.5', '#ffcf4a', 3.4)}${shine('M15 46 C15 42 19 38 23 37', 3.6)}${shine('M25.5 20 C25.5 17 27 15.5 29 15', 2.8)}`,
  jar: `<defs>${lg('j', ['#e8a868', '#a85a34', '#5a2424'], 1, 0.3)}${lg('r', ['#ff7a5a', '#c01c2c'])}</defs>
    <path d="M19 21 C6 28 4 41 9 51 C13 59 22 62 32 62 C42 62 51 59 55 51 C60 41 58 28 45 21 Z" fill="url(#j)" ${S}/>
    <path d="M18 9 C25 3 39 3 46 9 L48 21 C40 26 24 26 16 21 Z" fill="url(#r)" ${S}/>${rod('M17 20.5 C26 25.5 38 25.5 47 20.5', '#ffcf4a', 3)}
    <path d="M32 31 L46 43 L32 56 L18 43 Z" fill="#ffe9b4" ${o(2.4)}/><path d="M27 39 h10 M25 43.5 h14 M27 48 h10 M32 37 v13" stroke="#b01c2c" stroke-width="2.4" stroke-linecap="round"/>${shine('M12 42 C12 36 14 32 17 29', 3, 0.6)}`,
  ore: `<defs>${lg('o', ['#a8a0c4', '#5a5078', '#2c2444'], 1, 1)}${lg('m', ['#ffffff', '#8ad0ff', '#3a6ee0'], 1, 1)}</defs>
    <path d="M4 47 L11 24 L26 10 L47 13 L61 32 L55 54 L30 62 Z" fill="url(#o)" ${S}/>
    <path d="M26 10 L31 29 L11 24 M31 29 L61 32 M31 29 L30 62" stroke="${INK}" stroke-width="1.8" opacity=".5" fill="none"/>
    <path d="M35 2 L46 14 L40 28 L29 18 Z" fill="url(#m)" ${o(2.4)}/><path d="M14 31 L25 34 L22 49 L11 43 Z" fill="url(#m)" ${o(2.4)}/><path d="M42 36 L54 38 L47 53 L37 47 Z" fill="url(#m)" ${o(2.4)}/>
    <path d="${star(36, 12, 6, 1.5, 4)}" fill="#fff"/>`,
  reedflag: `<defs>${lg('f', ['#ffffff', '#f2e8d4', '#c8b89c'], 1, 0.4)}${lg('r', ['#fffdf2', '#f2d8a4'])}</defs>
    ${rod('M14 61 L14 12', '#c88a44', 3.6)}
    <path d="M15 14 C26 8 34 19 45 13 C51 10 56 11 61 12 L60 38 C52 36 47 42 37 41 C28 40 23 34 15 38 Z" fill="url(#f)" ${S}/>
    <path d="M38 17 L47 28 L36 37 L29 26 Z" fill="#e8352c" ${o(2)}/><path d="M37.6 22 L42 27.6 L36.6 32 L33.4 26.4 Z" fill="#ffcf4a"/>
    <path d="M14 16 C4 12 1 4 4 -1 C8 1 9 3 10 5 C10 1 12 -1 15 -2 C18 1 18 3 18 5 C20 3 22 2 25 2 C26 8 21 14 14 16 Z" fill="url(#r)" ${o(2.2)}/>${shine('M20 18 C22 24 21.500 28 20 33', 2.6, 0.9)}`,
  // nón lá (tạm, chờ vẽ bằng Flow)
  non: `<defs>${lg('n', ['#fff4c8', '#e8c27a', '#a8752e'], 1, 1)}</defs>
    <path d="M32 7 L61 43 C49 51 15 51 3 43 Z" fill="url(#n)" ${S}/>
    <path d="M32 9 L21 47 M32 9 L43 47 M32 9 L11 45 M32 9 L53 45" stroke="#8a5a1e" stroke-width="1.6" opacity=".5" fill="none"/>
    <path d="M14 47 C24 59 40 59 50 47" fill="none" stroke="#b8202c" stroke-width="3.2" stroke-linecap="round"/>${shine('M27 17 L15 37', 2.8, 0.8)}`,
  // giày vải đế dày (tạm, chờ vẽ bằng Flow)
  giay: `<defs>${lg('b', ['#7a8ad8', '#3a3e9a', '#1e1a5a'], 1, 1)}${lg('g', GOLD)}</defs>
    <path d="M21 5 H39 V35 L54 42 C61 45 61 56 54 57 H13 C10 57 9 54 9.5 51 L14 37 Z" fill="url(#b)" ${S}/>
    ${rod('M20 13 H40', '#ffcf4a', 3.4)}<path d="M9.5 51.5 H59.5" stroke="#f4e4c0" stroke-width="4"/><path d="M9 56.5 H59" stroke="${INK}" stroke-width="2.4"/>${shine('M24 11 V31', 2.6, 0.8)}`,
  // nguyên liệu chế tạo (tạm, chờ vẽ bằng Flow): Huyền Thiết, Thú Bì, Thiên Tằm Ti, Hàn Ngọc
  mat_ht: `<defs>${lg('i', ['#a4b0d2', '#4a5478', '#1e2238'], 1, 1)}${lg('t', ['#d8e0f6', '#7a84a8'])}</defs>
    <path d="M5 46 L14 26 H50 L59 46 Z" fill="url(#i)" ${S}/>
    <path d="M14 26 L21 15 H43 L50 26 Z" fill="url(#t)" ${S}/>
    <path d="M5 46 H59 V54 H5 Z" fill="#262a44" ${S}/>
    <path d="M24 34 L28 30 L32 36 L37 31 L40 36" fill="none" stroke="#8ad0ff" stroke-width="2" opacity=".8"/>
    ${shine('M23 19 H40', 2.6, 0.85)}${shine('M13 42 L19 30', 2.2, 0.5)}`,
  mat_tb: `<defs>${lg('h', ['#f4cf98', '#b8783a', '#6a3a1a'], 1, 1)}</defs>
    <path d="M14 7 C20 12 26 8 32 10 C38 8 44 12 50 7 C55 15 50 22 57 28 C52 36 58 44 52 53 C46 50 40 58 32 56 C24 58 18 50 12 53 C6 44 12 36 7 28 C14 22 9 15 14 7 Z" fill="url(#h)" ${S}/>
    <ellipse cx="24" cy="27" rx="4.5" ry="3" fill="#5a2e12" opacity=".55"/><ellipse cx="39" cy="34" rx="5" ry="3.5" fill="#5a2e12" opacity=".55"/><ellipse cx="27" cy="43" rx="3.5" ry="2.5" fill="#5a2e12" opacity=".55"/><ellipse cx="42" cy="21" rx="3" ry="2" fill="#5a2e12" opacity=".5"/>
    ${shine('M20 16 C26 15 30 16 36 15', 2.6, 0.75)}`,
  mat_tt: `<defs>${lg('w', ['#ffffff', '#ece6fa', '#a89cd0'], 1, 0)}${lg('d', ['#f0b468', '#8a4a1e'])}</defs>
    <path d="M48 38 C57 42 59 52 51 61" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M48 38 C57 42 59 52 51 61" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="16" y="16" width="32" height="32" fill="url(#w)" ${S}/>
    <path d="M16 22 H48 M16 28 H48 M16 34 H48 M16 40 H48" stroke="#b4a8d6" stroke-width="1.6"/>
    <rect x="9" y="7" width="46" height="10" rx="3" fill="url(#d)" ${S}/><rect x="9" y="47" width="46" height="10" rx="3" fill="url(#d)" ${S}/>
    ${shine('M21 20 V44', 2.6, 0.9)}`,
  mat_hn: `<defs>${lg('j', ['#ecffff', '#7ae0f0', '#2a8ab8'], 1, 1)}${lg('k', ['#c6f8ff', '#4ab0d8'])}</defs>
    <path d="M32 3 L51 16 L51 46 L32 61 L13 46 L13 16 Z" fill="url(#j)" ${S}/>
    <path d="M32 28 L51 16 L51 46 L32 61 Z" fill="url(#k)" opacity=".5"/>
    <path d="M32 3 L32 28 L32 61 M13 16 L32 28 L51 16" stroke="#1e6a94" stroke-width="1.6" opacity=".5" fill="none"/>
    <path d="${star(22, 14, 6, 1.4, 4)}" fill="#fff"/>${shine('M19 22 L19 42', 2.6, 0.85)}`,
  lock: `<defs>${lg('l', GOLD)}</defs>
    ${rod('M19 30 V21 C19 12 25 7 32 7 C39 7 45 12 45 21 V30', '#b8c8e4', 5.4)}
    <rect x="9" y="27" width="46" height="34" rx="8" fill="url(#l)" ${S}/>${shine('M15 35 V33 H30', 2.6, 0.9)}
    <circle cx="32" cy="41" r="5" fill="#5a2a08"/><path d="M32 43 v9" stroke="#5a2a08" stroke-width="4.400" stroke-linecap="round"/>`,
};

// ---- Đá cường hoá 1..10: viên ngọc giác cạnh, màu theo cấp ----
const STONE_COLORS = [
  ['#ffffff', '#c8ccdc', '#6a6f8c'], ['#e4ffd0', '#6ad05a', '#1f7a3a'], ['#d6fff6', '#3ad8c0', '#0f7a78'], ['#dcefff', '#4aa4ff', '#1a4cb0'],
  ['#e4e0ff', '#7a6aff', '#2e1c9a'], ['#f4dcff', '#b45aff', '#5a1a9e'], ['#ffdcf4', '#ff5ac8', '#9a1470'], ['#ffe0d8', '#ff4a3a', '#9a101e'],
  ['#fff0d0', '#ff9a2a', '#a8480c'], ['#fffbd0', '#ffd23a', '#c07a0a'],
];
STONE_COLORS.forEach((cs, i) => {
  RAW[`da${i + 1}`] = `<defs>${lg('g', cs, 0.8, 1)}</defs>
    <path d="M32 4 L54 18 L58 40 L32 61 L6 40 L10 18 Z" fill="url(#g)" ${S}/>
    <path d="M32 4 L54 18 L32 27 L10 18 Z" fill="#fff" opacity=".42"/>
    <path d="M10 18 L32 27 L54 18 M32 27 L32 61 M6 40 L32 27 L58 40" fill="none" stroke="${INK}" stroke-width="1.6" opacity=".45"/>
    <path d="M32 27 L58 40 L32 61 Z" fill="${INK}" opacity=".16"/>
    <path d="${star(22, 15, 6, 1.6, 4)}" fill="#fff"/>${i >= 6 ? `<path d="${star(46, 44, 4.5, 1.2, 4)}" fill="#fff" opacity=".9"/>` : ''}`;
});
// ---- Bùa: lá giấy vàng, dải màu theo bậc; bùa chuyển cấp có mũi tên ----
const CHARM_ICON = { bh_lam: '#4a9cff', bh_tim: '#b06aff', bh_vang: '#ffcc3a', bh_do: '#ff4a3a', bh_bach: '#c8f0ff', bh_ngu: 'ngu', cc_so: '#6ad07a', cc_trung: '#4a9cff', cc_thuong: '#ffcc3a' };
for (const [id, c] of Object.entries(CHARM_ICON)) {
  const band = c === 'ngu' ? lg('b', ['#ff5a5a', '#ffd23a', '#5ad05a', '#4aa4ff', '#c05aff']) : lg('b', ['#ffffff', c, c]);
  const glyph = id.startsWith('cc')
    ? `${rod('M22 30 H40', '#c01c2c', 3.4)}<path d="M37 24 L45 30 L37 36 Z" fill="#c01c2c" ${o(1.6)}/>${rod('M42 44 H24', '#c01c2c', 3.4)}<path d="M27 38 L19 44 L27 50 Z" fill="#c01c2c" ${o(1.6)}/>`
    : `<circle cx="32" cy="36" r="9.5" fill="none" stroke="#c01c2c" stroke-width="3"/><path d="M32 27 V45 M24 36 H40" stroke="#c01c2c" stroke-width="2.6"/>`;
  RAW[id] = `<defs>${lg('p', ['#fffbe0', '#f6dc96', '#d8a850'], 1, 1)}${band}</defs>
    <path d="M14 4 H50 V56 L41 61 L32 56 L23 61 L14 56 Z" fill="url(#p)" ${S}/>
    <rect x="14" y="4" width="36" height="12" fill="url(#b)" ${o(2.4)}/>${glyph}${shine('M19 22 V48', 2.4, 0.6)}`;
}

// Biểu tượng vẽ tay (Flow), cắt sẵn thành img/do/<tên>.webp: đồ, đá, bùa, vài biểu tượng menu.
// Có tên ở đây thì dùng ảnh vẽ, không thì dùng SVG ở trên.
const PAINTED = new Set([
  ...[1, 2, 3, 4, 5].flatMap((n) => [`dao${n}`, `kiem${n}`, `truong${n}`, `giap${n}`, `non${n}`, `giay${n}`]),
  'nhan5', 'ngoc_boi5', 'mat_ht', 'mat_tb', 'mat_tt', 'mat_hn',
  ...Array.from({ length: 10 }, (_, i) => `da${i + 1}`),
  'bh_lam', 'bh_tim', 'bh_vang', 'bh_do', 'bh_bach', 'bh_ngu',
  'bua_ho', 'nhan', 'ngoc_boi', 'tui_gam', 'vong_ngoc', 'gourd', 'jar', 'anvil', 'bag', 'scroll', 'flag', 'coin',
  'dao', 'khien', 'sam', 'tien', 'ngoc', 'phu', 'trong', 'swords', 'binh_thuoc',
]);
export const isPainted = (name) => PAINTED.has(name);
export function addPainted(...names) { for (const n of names) PAINTED.add(n); }

const urlCache = new Map();
function scoped(name) {
  // Đặt tiền tố riêng cho id gradient để nhiều biểu tượng cùng trang không lẫn nhau
  const pre = `i${name}`;
  return (RAW[name] || RAW.star).replace(/id="(\w+)"/g, `id="${pre}$1"`).replace(/url\(#(\w+)\)/g, `url(#${pre}$1)`);
}
export function iconSVG(name) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -4 68 69">${scoped(name)}</svg>`;
}
function cached(key, make) {
  let u = urlCache.get(key);
  if (!u) { u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(make())}`; urlCache.set(key, u); }
  return u;
}
export function iconURL(name) { return PAINTED.has(name) ? `img/do/${name}.webp` : cached(name, () => iconSVG(name)); }
// Ô xếp hình: kiếm, kim chung, nhân sâm, cổ tiền, linh ngọc, linh phù, hồ lô rượu — vẽ tay (Flow),
// quầng màu và bóng đổ vẽ sẵn trong ảnh img/o/<loại>.webp, khỏi dùng bộ lọc CSS cho 64 ô.
export const TILE_COLOR = { dao: '#ff6a52', khien: '#4aa4ff', sam: '#7be04a', tien: '#ffd24a', ngoc: '#3ff0d0', phu: '#c478ff', trong: '#ff8a3a' };
const tilePainted = (name) => name in TILE_COLOR;
// Nạp sẵn 7 ảnh ô để lần vào trận đầu không bị chớp ô trống
export function preloadTiles() {
  if (typeof Image === 'undefined') return;
  for (const t of Object.keys(TILE_COLOR)) { const i = new Image(); i.src = `img/o/${t}.webp`; }
}
export function tileURL(name) {
  if (tilePainted(name)) return `img/o/${name}.webp`;
  const c = TILE_COLOR[name] || '#ffffff';
  return cached(`tile-${name}`, () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -6 74 74"><defs><radialGradient id="halo"><stop offset="0.45" stop-color="${c}" stop-opacity=".5"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2.6" stdDeviation="1.5" flood-color="#05020f" flood-opacity=".7"/></filter></defs><circle cx="32" cy="31" r="36" fill="url(#halo)"/><g filter="url(#sh)">${scoped(name)}</g></svg>`);
}
export function iconImg(name, size = 20, cls = 'ic') {
  const img = document.createElement('img');
  img.src = iconURL(name);
  img.className = cls;
  img.alt = '';
  img.draggable = false;
  img.style.width = `${size}px`;
  img.style.height = `${size}px`;
  return img;
}
export const ICON_NAMES = Object.keys(RAW);

// ---------- Hoạ tiết trang trí cho khung, nạp thành biến CSS ----------
const CORNER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><defs>${lg('g', ['#fff3b4', '#f6bd3f', '#a8621a'], 1, 1)}${lg('j', ['#8ff5d8', '#12917c'], 1, 1)}</defs>
  <path d="M4 56 C0 40 1 22 9 11 C20 1 40 0 56 4 C52 11 44 12 37 11 C43 16 42 24 35 25 C30 26 26 22 28 18 C22 18 18 22 18 28 C22 26 26 30 25 35 C24 42 16 43 11 37 C12 44 11 52 4 56 Z" fill="url(#g)" stroke="#3a1a0c" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M8 46 C5 32 7 21 13 14 C21 7 33 5 46 8" fill="none" stroke="#fff8d4" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
  <circle cx="15" cy="15" r="6.2" fill="url(#j)" stroke="#3a1a0c" stroke-width="2"/><circle cx="13" cy="13" r="1.9" fill="#fff" opacity=".9"/></svg>`;
const CREST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><defs>${lg('g', ['#fff3b4', '#f6bd3f', '#a8621a'])}${rg('r', ['#ff9a7a', '#e8352c', '#8a1020'])}</defs>
  <path d="M60 4 C70 4 74 10 84 12 C94 14 104 10 118 20 C106 22 98 30 88 29 C80 28 74 34 60 36 C46 34 40 28 32 29 C22 30 14 22 2 20 C16 10 26 14 36 12 C46 10 50 4 60 4 Z" fill="url(#g)" stroke="#3a1a0c" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M14 19 C24 15 32 18 40 16 M106 19 C96 15 88 18 80 16" fill="none" stroke="#fff8d4" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="60" cy="20" r="11.5" fill="url(#r)" stroke="#3a1a0c" stroke-width="2"/><path d="${star(60, 20, 9, 3.8, 8)}" fill="#ffe27a"/></svg>`;
// hai ô cờ sáng–tối như bàn cờ đá: ô sáng ánh ngà, ô tối chìm xuống
const CELLS = (() => {
  const cell = (x, y, a, b, l) => `<rect x="${x + 1.5}" y="${y + 1.5}" width="47" height="47" rx="7" fill="${a}" fill-opacity="${b}" stroke="#f0dcb0" stroke-opacity="${l}" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${cell(0, 0, '#ecdcb4', 0.075, 0.1)}${cell(50, 50, '#ecdcb4', 0.075, 0.1)}${cell(50, 0, '#000', 0.24, 0.03)}${cell(0, 50, '#000', 0.24, 0.03)}</svg>`;
})();
// Vân mây chìm cho nền bảng
const CLOUDS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><g fill="none" stroke="#ffd98a" stroke-width="1.5" stroke-linecap="round" opacity=".10"><path d="M8 30 C8 18 24 16 28 26 C32 14 52 16 52 30 C62 24 72 36 62 42 H14 C4 42 2 32 8 30 Z M28 30 a5 5 0 1 1 -5 -5 M50 33 a5 5 0 1 1 -5 -5"/><path d="M72 66 C72 56 86 54 90 62 C94 52 110 56 110 66 C118 66 118 76 110 76 H76 C66 76 66 66 72 66 Z M90 67 a4 4 0 1 1 -4 -4"/></g></svg>`;

export function installOrnaments(root = document.documentElement) {
  const put = (k, svg) => root.style.setProperty(k, `url("${cached(k, () => svg)}")`);
  put('--orn-corner', CORNER);
  put('--orn-crest', CREST);
  put('--orn-cells', CELLS);
  put('--orn-clouds', CLOUDS);
}
