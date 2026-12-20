// Siêu Trộm Bóng Đêm – sinh toà nhà bằng chia đôi không gian (BSP): phòng, hành lang, cửa khoá, két, lính gác, camera, tia laser.
// Ô: 0 sàn · 1 tường · 2 cửa thường · 3 cửa khoá (cần thẻ) · 4 lối thoát
export const TS = 32;
export const FLOOR = 0, WALL = 1, DOOR = 2, LOCK = 3, EXIT = 4;
export const CITIES = 3, PER_CITY = 10;

function mulberry(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function levelParams(c, l) {
  const i = c * PER_CITY + l, d = i / (CITIES * PER_CITY - 1);
  return { seed: 9001 + i * 7919, d, w: 22 + Math.round(d * 12), h: 16 + Math.round(d * 8), guards: 1 + Math.round(d * 6) + (l > 6 ? 1 : 0), cams: Math.round(d * 4) + (l >= 2 ? 1 : 0), lasers: c >= 1 ? 1 + Math.round(d * 3) : (l >= 5 ? 1 : 0), dark: c === 2 ? 0.5 : 0.25 + d * 0.2, loot: 4 + Math.round(d * 5), city: c, level: l };
}

export function generate(o) {
  const r = mulberry(o.seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const W = o.w, H = o.h, g = new Uint8Array(W * H).fill(WALL);
  const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y * W + x] = v; };
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? WALL : g[y * W + x]);
  // BSP
  const leaves = [];
  (function split(x, y, w, h, depth) {
    const can = (w > 12 || h > 10) && depth < 6;
    if (!can || (depth > 2 && r() < 0.15)) { leaves.push({ x, y, w, h }); return; }
    const vert = w / h > 1.25 ? true : h / w > 1.25 ? false : r() < 0.5;
    if (vert && w > 12) { const s = ri(6, w - 6); split(x, y, s, h, depth + 1); split(x + s, y, w - s, h, depth + 1); }
    else if (!vert && h > 10) { const s = ri(5, h - 5); split(x, y, w, s, depth + 1); split(x, y + s, w, h - s, depth + 1); }
    else leaves.push({ x, y, w, h });
  })(1, 1, W - 2, H - 2, 0);
  const rooms = leaves.map((L, i) => { const rw = Math.max(4, L.w - ri(1, 2)), rh = Math.max(3, L.h - ri(1, 2)); const rx = L.x + Math.floor((L.w - rw) / 2), ry = L.y + Math.floor((L.h - rh) / 2); return { i, x: rx, y: ry, w: rw - 1, h: rh - 1, cx: rx + Math.floor((rw - 1) / 2), cy: ry + Math.floor((rh - 1) / 2), kind: 'room', dark: r() < o.dark, floor: ri(0, 2) }; });
  for (const R of rooms) for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) set(x, y, FLOOR);
  // nối phòng: cây khung nhỏ nhất theo khoảng cách + vài cạnh thêm để có đường vòng
  const edges = [];
  for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) edges.push([Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy), i, j]);
  edges.sort((a, b) => a[0] - b[0]);
  const par = rooms.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  const links = [];
  for (const [, i, j] of edges) { if (find(i) !== find(j)) { par[find(i)] = find(j); links.push([i, j]); } }
  for (const [dd, i, j] of edges) if (r() < 0.12 && dd < 18 && !links.some(([a, b]) => (a === i && b === j))) links.push([i, j]);
  const corr = new Set();
  const carve = (x, y) => { if (at(x, y) === WALL) { set(x, y, FLOOR); corr.add(y * W + x); } };
  for (const [i, j] of links) {
    const A = rooms[i], B = rooms[j];
    let x = A.cx, y = A.cy; const hFirst = r() < 0.5;
    const stepX = () => { while (x !== B.cx) { carve(x, y); carve(x, y + 1); x += Math.sign(B.cx - x); } };
    const stepY = () => { while (y !== B.cy) { carve(x, y); carve(x + 1, y); y += Math.sign(B.cy - y); } };
    if (hFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
    carve(x, y);
  }
  const roomAt = (x, y) => rooms.find((R) => x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h);
  // BFS khoảng cách từ phòng bắt đầu
  const deg = rooms.map(() => 0); for (const [i, j] of links) { deg[i]++; deg[j]++; }
  const leafs = rooms.filter((R) => deg[R.i] === 1).sort((a, b) => (a.cx + a.cy) - (b.cx + b.cy));
  const start = leafs[0] || rooms[0];
  const bfs = (sx, sy, pass) => { const dist = new Int32Array(W * H).fill(-1), q = [sy * W + sx]; dist[q[0]] = 0; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[n] >= 0) continue; const v = g[n]; if (v === WALL || (!pass && v === LOCK)) continue; dist[n] = dist[c] + 1; q.push(n); } } return dist; };
  let dist = bfs(start.cx, start.cy, true);
  const far = rooms.filter((R) => R !== start).sort((a, b) => dist[b.cy * W + b.cx] - dist[a.cy * W + a.cx]);
  const vault = far[0]; vault.kind = 'vault'; vault.dark = false;
  // khoá mọi ô hành lang đi vào phòng két (ô sàn ngay ngoài mép phòng)
  const locks = [];
  for (let x = vault.x - 1; x <= vault.x + vault.w; x++) for (let y = vault.y - 1; y <= vault.y + vault.h; y++) {
    const inside = x >= vault.x && x < vault.x + vault.w && y >= vault.y && y < vault.y + vault.h; if (inside) continue;
    if (at(x, y) === FLOOR && !roomAt(x, y)) { set(x, y, LOCK); locks.push([x, y]); }
  }
  // thẻ khoá: phòng ở khoảng giữa, đi tới được khi cửa két còn khoá
  dist = bfs(start.cx, start.cy, false);
  const mids = rooms.filter((R) => R !== start && R !== vault && dist[R.cy * W + R.cx] > 0).sort((a, b) => dist[b.cy * W + b.cx] - dist[a.cy * W + a.cx]);
  const keyRoom = mids.length ? mids[Math.floor(mids.length * 0.3)] : start;
  // cửa thường giữa phòng và hành lang (trang trí + chặn tầm nhìn khi đóng? – cửa mở tự động, chỉ để đẹp)
  const ents = [];
  ents.push({ t: 'start', x: start.cx, y: start.cy });
  // lối thoát: một ô tường cạnh phòng bắt đầu
  let ex = start.x - 1, ey = start.cy; if (ex <= 0) { ex = start.cx; ey = start.y - 1; }
  g[ey * W + ex] = EXIT; ents.push({ t: 'exit', x: ex, y: ey });
  ents.push({ t: 'diamond', x: vault.cx, y: vault.cy });
  ents.push({ t: 'key', x: keyRoom.x + ri(0, keyRoom.w - 1), y: keyRoom.y + ri(0, keyRoom.h - 1) });
  // tiền: trong các phòng (không phải phòng bắt đầu)
  const lootRooms = rooms.filter((R) => R !== start);
  for (let k = 0; k < o.loot; k++) { const R = lootRooms[k % lootRooms.length]; for (let tries = 0; tries < 10; tries++) { const x = R.x + ri(0, R.w - 1), y = R.y + ri(0, R.h - 1); if (!ents.some((e) => e.x === x && e.y === y)) { ents.push({ t: 'loot', x, y, v: R === vault ? 3 : 1 + (r() < 0.25 ? 1 : 0) }); break; } } }
  // lính gác: tuần tra vòng qua 2–4 điểm (tâm phòng), đi theo BFS
  const inStart = (x, y) => x >= start.x - 1 && x <= start.x + start.w && y >= start.y - 1 && y <= start.y + start.h;
  const bfsAvoid = (sx, sy) => { const dist = new Int32Array(W * H).fill(-1), q = [sy * W + sx]; dist[q[0]] = 0; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[n] >= 0 || g[n] === WALL || inStart(nx, ny)) continue; dist[n] = dist[c] + 1; q.push(n); } } return dist; };
  const path = (ax, ay, bx, by) => { let d2 = bfsAvoid(bx, by); if (d2[ay * W + ax] < 0) d2 = bfs(bx, by, true); const out = []; let x = ax, y = ay, guard = 0; while ((x !== bx || y !== by) && guard++ < 500) { out.push([x, y]); let best = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (y + dy) * W + x + dx; if (d2[n] >= 0 && d2[n] < d2[y * W + x] && (!best || d2[n] < best[2])) best = [x + dx, y + dy, d2[n]]; } if (!best) break; x = best[0]; y = best[1]; } out.push([bx, by]); return out; };
  const guardRooms = rooms.filter((R) => R !== start);
  for (let k = 0; k < o.guards; k++) {
    const n = ri(2, 3), pts = [];
    const first = guardRooms[(k * 3 + 1) % guardRooms.length];
    pts.push(first);
    while (pts.length < n) { const R = guardRooms[Math.floor(r() * guardRooms.length)]; if (!pts.includes(R)) pts.push(R); if (guardRooms.length < 3) break; }
    const route = [];
    for (let i = 0; i < pts.length; i++) { const A = pts[i], B = pts[(i + 1) % pts.length]; const seg = path(A.cx, A.cy, B.cx, B.cy); route.push(...(i ? seg.slice(1) : seg)); if (pts.length === 1) break; }
    // nếu chỉ có 1 điểm: đi quanh phòng
    if (route.length < 3) { const R = first; route.length = 0; route.push([R.x, R.y], [R.x + R.w - 1, R.y], [R.x + R.w - 1, R.y + R.h - 1], [R.x, R.y + R.h - 1]); }
    // rút gọn: chỉ giữ điểm rẽ
    const wp = [route[0]]; for (let i = 1; i < route.length - 1; i++) { const [px, py] = route[i - 1], [x, y] = route[i], [nx, ny] = route[i + 1]; if (Math.sign(x - px) !== Math.sign(nx - x) || Math.sign(y - py) !== Math.sign(ny - y)) wp.push([x, y]); } wp.push(route[route.length - 1]);
    // điểm dừng ở tâm phòng
    ents.push({ t: 'guard', x: route[0][0], y: route[0][1], wp, stops: pts.map((R) => [R.cx, R.cy]) });
  }
  // camera: gắn ở góc phòng (không phải phòng bắt đầu)
  const camRooms = rooms.filter((R) => R !== start && R.w >= 4);
  for (let k = 0; k < o.cams && camRooms.length; k++) {
    const R = camRooms[(k * 2 + 1) % camRooms.length]; const corner = ri(0, 3);
    const x = corner % 2 ? R.x + R.w - 1 : R.x, y = corner > 1 ? R.y + R.h - 1 : R.y;
    const base = Math.atan2(R.cy - y, R.cx - x);
    ents.push({ t: 'cam', x, y, base, sweep: 0.7, sp: 0.5 + r() * 0.4 });
  }
  // laser: chắn ngang hành lang (ô hành lang có tường hai bên)
  const cs = [...corr].filter((c) => { const x = c % W, y = (c / W) | 0; return g[c] === FLOOR && Math.hypot(x - start.cx, y - start.cy) > 5; });
  for (let k = 0; k < o.lasers && cs.length; k++) {
    const c = cs[Math.floor(r() * cs.length)], x = c % W, y = (c / W) | 0;
    // hướng chắn: nếu trái-phải là tường thì tia ngang (chặn đi dọc)
    let x0 = x, x1 = x, y0 = y, y1 = y;
    if (at(x - 1, y) !== WALL || at(x + 1, y) !== WALL) { while (at(x0 - 1, y) === FLOOR && x - x0 < 3) x0--; while (at(x1 + 1, y) === FLOOR && x1 - x < 3) x1++; if (x1 - x0 < 1 || at(x0 - 1, y) !== WALL || at(x1 + 1, y) !== WALL) continue; ents.push({ t: 'laser', x0, y0: y, x1, y1: y, per: 3.2 - o.d, ph: r() * 3 }); }
    else { while (at(x, y0 - 1) === FLOOR && y - y0 < 3) y0--; while (at(x, y1 + 1) === FLOOR && y1 - y < 3) y1++; if (y1 - y0 < 1 || at(x, y0 - 1) !== WALL || at(x, y1 + 1) !== WALL) continue; ents.push({ t: 'laser', x0: x, y0, x1: x, y1, per: 3.2 - o.d, ph: r() * 3 }); }
  }
  return { W, H, g, rooms, ents, vault: vault.i, start: start.i, keyRoom: keyRoom.i, locks };
}

// kiểm tra: từ điểm đầu tới thẻ khoá (khi két còn khoá) và tới viên kim cương (khi đã mở) đều đi được
export function solvable(lv) {
  const { W, H, g } = lv;
  const reach = (sx, sy, pass) => { const seen = new Uint8Array(W * H), q = [sy * W + sx]; seen[q[0]] = 1; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % W, y = (c / W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, n = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[n]) continue; const v = g[n]; if (v === WALL || v === EXIT || (!pass && v === LOCK)) continue; seen[n] = 1; q.push(n); } } return seen; };
  const st = lv.ents.find((e) => e.t === 'start'), key = lv.ents.find((e) => e.t === 'key'), dia = lv.ents.find((e) => e.t === 'diamond');
  const a = reach(st.x, st.y, false), b = reach(st.x, st.y, true);
  return !!(a[key.y * W + key.x] && b[dia.y * W + dia.x]);
}
