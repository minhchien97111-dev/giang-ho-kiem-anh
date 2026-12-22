// Engine bàn cờ xếp hình (match-3). Thuần logic, không đụng DOM.
// grid[r][c] = { id, type, sp?, lock?, bomb? } | null
//   sp: ô thần do bộ từ 5 ô để lại; ăn trúng thì nổ thêm ô chung quanh ('no': nổ 3×3, 'quet': quét cả hàng và cột)
//   lock: bị chủ tướng giăng lưới, đóng băng, còn chừng này nước đi nữa mới đổi chỗ được (vẫn ăn được nếu ô khác ghép vào)
//   bomb: phán hỏa của chủ tướng, còn chừng này nước đi nữa thì nổ; ăn được ô đó thì tắt

let nextId = 1;
export function newTile(type) {
  return { id: nextId++, type };
}

export function cloneGrid(grid) {
  return grid.map((row) => row.map((t) => (t ? { ...t } : null)));
}

function randomType(rng, types) {
  return types[Math.floor(rng() * types.length)];
}

// Tạo bàn không có sẵn bộ 3 và có ít nhất một nước đi
export function createGrid(rows, cols, rng, types) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        let type;
        let guard = 0;
        do {
          type = randomType(rng, types);
          guard++;
        } while (
          guard < 50 &&
          ((c >= 2 && row[c - 1].type === type && row[c - 2].type === type) ||
            (r >= 2 && grid[r - 1][c].type === type && grid[r - 2][c].type === type))
        );
        row.push(newTile(type));
      }
      grid.push(row);
    }
    if (findGroups(grid).length === 0 && findMoves(grid).length > 0) return grid;
  }
  throw new Error('Không tạo được bàn cờ hợp lệ');
}

// Tìm các nhóm >= 3 ô cùng loại. Hàng ngang & dọc giao nhau (chữ L/T) cùng loại thì gộp làm một nhóm.
export function findGroups(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const runs = [];
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const t = grid[r][c];
      if (!t) { c++; continue; }
      let e = c + 1;
      while (e < cols && grid[r][e] && grid[r][e].type === t.type) e++;
      if (e - c >= 3) {
        const cells = [];
        for (let k = c; k < e; k++) cells.push([r, k]);
        runs.push({ type: t.type, cells });
      }
      c = e;
    }
  }
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const t = grid[r][c];
      if (!t) { r++; continue; }
      let e = r + 1;
      while (e < rows && grid[e][c] && grid[e][c].type === t.type) e++;
      if (e - r >= 3) {
        const cells = [];
        for (let k = r; k < e; k++) cells.push([k, c]);
        runs.push({ type: t.type, cells });
      }
      r = e;
    }
  }
  // Gộp các run cùng loại có chung ô (union-find)
  const parent = runs.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map();
  runs.forEach((run, i) => {
    for (const [r, c] of run.cells) {
      const key = r * 100 + c;
      if (owner.has(key)) {
        const j = owner.get(key);
        if (runs[j].type === run.type) parent[find(i)] = find(j);
      } else owner.set(key, i);
    }
  });
  const merged = new Map();
  runs.forEach((run, i) => {
    const root = find(i);
    if (!merged.has(root)) merged.set(root, { type: run.type, keys: new Set() });
    const g = merged.get(root);
    for (const [r, c] of run.cells) g.keys.add(r * 100 + c);
  });
  return [...merged.values()].map((g) => {
    const cells = [...g.keys].map((k) => [Math.floor(k / 100), k % 100]);
    return { type: g.type, cells, size: cells.length };
  });
}

// ---- Ô thần ----
export const spOf = (size) => (size >= 6 ? 'quet' : size >= 5 ? 'no' : null);
export const hasSpecial = (grid) => grid.some((row) => row.some((t) => t && t.sp));
function blastCells(grid, r, c, sp) {
  const out = [];
  const rows = grid.length;
  const cols = grid[0].length;
  if (sp === 'quet') {
    for (let k = 0; k < cols; k++) if (k !== c) out.push([r, k]);
    for (let k = 0; k < rows; k++) if (k !== r) out.push([k, c]);
  } else {
    for (let y = Math.max(0, r - 1); y <= Math.min(rows - 1, r + 1); y++) {
      for (let x = Math.max(0, c - 1); x <= Math.min(cols - 1, c + 1); x++) if (y !== r || x !== c) out.push([y, x]);
    }
  }
  return out;
}
// Các bộ vừa ăn có ô thần thì nổ thêm. Trả về { bursts, blasts }:
// bursts: các ô bị nổ gộp theo loại, dạng như một nhóm [{ type, cells, size, burst: true }] (có thể chỉ 1, 2 ô); blasts: chỗ nổ [{ r, c, sp }].
// Ô thần nằm trong vùng nổ thì nổ dây chuyền.
export function expandBlasts(grid, groups) {
  const seen = new Set();
  const queue = [];
  for (const g of groups) for (const [r, c] of g.cells) { seen.add(r * 100 + c); if (grid[r][c] && grid[r][c].sp) queue.push([r, c]); }
  const byType = new Map();
  const blasts = [];
  while (queue.length) {
    const [r, c] = queue.shift();
    const { sp } = grid[r][c];
    blasts.push({ r, c, sp });
    for (const [y, x] of blastCells(grid, r, c, sp)) {
      const t = grid[y][x];
      if (!t || seen.has(y * 100 + x)) continue;
      seen.add(y * 100 + x);
      if (!byType.has(t.type)) byType.set(t.type, []);
      byType.get(t.type).push([y, x]);
      if (t.sp) queue.push([y, x]);
    }
  }
  return { bursts: [...byType].map(([type, cells]) => ({ type, cells, size: cells.length, burst: true })), blasts };
}
// Chỗ để lại ô thần cho mỗi bộ từ 5 ô: ngay ô vừa đổi chỗ (prefer), không thì ô ở giữa bộ
export function specialsFrom(groups, prefer = []) {
  const out = [];
  for (const g of groups) {
    const sp = !g.burst && spOf(g.size);
    if (!sp) continue;
    const at = g.cells.find(([r, c]) => prefer.some((p) => p[0] === r && p[1] === c)) || g.cells[Math.floor(g.cells.length / 2)];
    out.push({ r: at[0], c: at[1], type: g.type, sp });
  }
  return out;
}

export function isAdjacent(a, b) {
  return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
}

export function swapCells(grid, a, b) {
  const t = grid[a[0]][a[1]];
  grid[a[0]][a[1]] = grid[b[0]][b[1]];
  grid[b[0]][b[1]] = t;
}

// Liệt kê mọi nước đi tạo được ít nhất một nhóm (ô bị khoá thì không đổi chỗ được).
// groups gồm cả các ô nổ thêm nếu bộ đó có ô thần.
export function findMoves(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const moves = [];
  const magic = hasSpecial(grid);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 >= rows || c2 >= cols) continue;
        if (!grid[r][c] || !grid[r2][c2] || grid[r][c].type === grid[r2][c2].type) continue;
        if (grid[r][c].lock || grid[r2][c2].lock) continue;
        swapCells(grid, [r, c], [r2, c2]);
        const groups = findGroups(grid);
        if (magic && groups.length) groups.push(...expandBlasts(grid, groups).bursts);
        swapCells(grid, [r, c], [r2, c2]);
        if (groups.length) moves.push({ a: [r, c], b: [r2, c2], groups });
      }
    }
  }
  return moves;
}

// Xóa các ô trong nhóm, cho ô rơi xuống, sinh ô mới phía trên.
// keep: ô thần để lại (specialsFrom), đặt vào chỗ vừa xoá rồi rơi như các ô khác.
// Trả về thông tin để vẽ hoạt ảnh.
export function clearAndCollapse(grid, groups, rng, types, keep = []) {
  const rows = grid.length;
  const cols = grid[0].length;
  const removed = [];
  for (const g of groups) {
    for (const [r, c] of g.cells) {
      if (grid[r][c]) {
        removed.push({ id: grid[r][c].id, type: grid[r][c].type, r, c, ...(grid[r][c].sp ? { sp: grid[r][c].sp } : {}) });
        grid[r][c] = null;
      }
    }
  }
  const born = [];
  for (const k of keep) {
    if (grid[k.r][k.c]) continue;
    const t = { ...newTile(k.type), sp: k.sp };
    grid[k.r][k.c] = t;
    born.push({ id: t.id, type: t.type, sp: t.sp, r: k.r, c: k.c });
  }
  const moves = [];
  const spawns = [];
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const t = grid[r][c];
      if (t) {
        if (write !== r) {
          grid[write][c] = t;
          grid[r][c] = null;
          moves.push({ id: t.id, fromR: r, toR: write, c });
        }
        write--;
      }
    }
    const empty = write + 1;
    for (let r = write; r >= 0; r--) {
      const t = newTile(randomType(rng, types));
      grid[r][c] = t;
      spawns.push({ id: t.id, type: t.type, fromR: r - empty, toR: r, c });
    }
  }
  return { removed, born, moves, spawns };
}

// Thử một nước đi trên bản sao bàn cờ (cho AI tính trước): xoá các bộ, cho ô rơi, lặp đến hết liên hoàn.
// Ô mới rơi từ trên xuống chưa biết là gì nên để trống (null), vì vậy chỉ đếm những bộ chắc chắn xảy ra.
// Trả về { steps: [[nhóm của lần ăn 1], [nhóm liên hoàn 2], ...], grid: bàn sau nước đi }.
export function previewMove(grid, a, b) {
  const g = grid.map((row) => row.slice());
  swapCells(g, a, b);
  const magic = hasSpecial(g);
  const steps = [];
  let groups = findGroups(g);
  while (groups.length && steps.length < 12) {
    const keep = specialsFrom(groups, steps.length ? [] : [a, b]);
    if (magic) groups.push(...expandBlasts(g, groups).bursts);
    steps.push(groups);
    for (const gr of groups) for (const [r, c] of gr.cells) g[r][c] = null;
    for (const k of keep) g[k.r][k.c] = { id: 0, type: k.type, sp: k.sp };
    for (let c = 0; c < g[0].length; c++) {
      let w = g.length - 1;
      for (let r = g.length - 1; r >= 0; r--) if (g[r][c]) { const t = g[r][c]; g[r][c] = null; g[w--][c] = t; }
    }
    groups = findGroups(g);
  }
  return { steps, grid: g };
}

// Xáo trộn loại ô (giữ id) đến khi không có bộ 3 sẵn và có nước đi
export function shuffleGrid(grid, rng, types) {
  const rows = grid.length;
  const cols = grid[0].length;
  const pool = [];
  for (const row of grid) for (const t of row) pool.push(t.type);
  for (let attempt = 0; attempt < 500; attempt++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let k = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) grid[r][c].type = pool[k++];
    if (findGroups(grid).length === 0 && findMoves(grid).length > 0) return true;
  }
  // Bất đắc dĩ: tạo loại mới hoàn toàn
  const fresh = createGrid(rows, cols, rng, types);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) grid[r][c].type = fresh[r][c].type;
  return true;
}

// Đổi loại các ô đã cho sang loại khác mà không tạo ra bộ 3 sẵn (chiêu hút ô kiếm). Trả về các ô đã đổi [{ id, type }]
export function retype(grid, cells, rng, types) {
  const out = [];
  for (const [r, c] of cells) {
    const t = grid[r][c];
    const old = t.type;
    const pool = types.filter((x) => x !== old).sort(() => rng() - 0.5);
    let ok = false;
    for (const x of pool) {
      t.type = x;
      if (!findGroups(grid).length) { ok = true; break; }
    }
    if (ok) out.push({ id: t.id, type: t.type }); else t.type = old;
  }
  return out;
}

export function gridIsFull(grid) {
  return grid.every((row) => row.every((t) => t && typeof t.type === 'string'));
}
