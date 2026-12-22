// Rượt Đuổi – mô phỏng thuần: một người đuổi, một người chạy; đổi vai mỗi hiệp. Lưới 32×18 ô (50px) cho chướng ngại & AI tìm đường.
export const WW = 1600, WH = 900, CS = 50, GW = 32, GH = 18, PR = 26;
export const SURVIVE = 18, STARS = 5;
// trạng thái hạt giống nằm ở f.s để chế độ online gửi/khôi phục được (cùng dãy số như trước)
export function rng(seed) { const f = () => { const a = f.s = (f.s + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.s = seed >>> 0; return f; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// bản đồ: # tường/hàng rào, T cây (tròn), W nước, ~ băng chuyền (hướng theo hàng), o cột, P cổng dịch chuyển (theo cặp a/b)
export const ARENAS = [
  { id: 'park', vi: 'Công Viên', en: 'Park', need: 0, tip: ['Cây và bụi rậm', 'Trees and hedges'], map: [
    '................................', '................................', '...T.......##.......##......T...', '..........................T.....', '.....T.........WWW..............', '..............WWWWW.......#.....', '..##..........WWWWW.......#.....', '...............WWW..............', '.........T...........T..........', '..........T.........T...........', '................................', '.....#......................T...', '.....#.....##........##.........', '..T.................T...........', '..........T...........T.........', '...........................##...', '.....T.......T..................', '................................'] },
  { id: 'maze', vi: 'Mê Cung Rào', en: 'Hedge Maze', need: 2, tip: ['Lối đi ngoằn ngoèo', 'Twisting paths'], map: [
    '................................', '.####..######....######..####...', '.#..............................', '.#..#####..##.####.##..#####..#.', '....#...........#.........#...#.', '.##.#..####.....#.....##..#.....', '....#.....#..####.....#...####..', '.#........#...........#.........', '.#..####..#..#####.####..####.#.', '.#.......................#....#.', '...####.#####..##..####..#......', '.#.....................#....##..', '.#.###..####..####..##.#........', '.......................#..####..', '.####.#####.###..####......#....', '...........................#..#.', '.####..######...######..####..#.', '................................'] },
  { id: 'ice', vi: 'Sân Băng', en: 'Ice Rink', need: 5, ice: true, tip: ['Trơn trượt khó phanh', 'Slippery – hard to stop'], map: [
    '................................', '................................', '.....o..............o...........', '................................', '..........o.....o.........o.....', '................................', '...o........................o...', '...............oo...............', '........o......oo......o........', '................................', '...o........................o...', '................................', '.....o...........o.....o........', '................................', '..........o..........o..........', '...o............................', '................................', '................................'] },
  { id: 'warp', vi: 'Sảnh Dịch Chuyển', en: 'Warp Hall', need: 9, tip: ['Bước vào cổng để dịch chuyển', 'Step on a pad to teleport'], warps: [[[3, 2], [28, 15]], [[28, 2], [3, 15]]], map: [
    '................................', '................................', '.......#................#.......', '.......#.....######.....#.......', '.......#................#.......', '................................', '...####.....o......o.....####...', '................................', '..........##########............', '................................', '...####.....o......o.....####...', '................................', '.......#................#.......', '.......#.....######.....#.......', '.......#................#.......', '................................', '................................', '................................'] },
  { id: 'night', vi: 'Vườn Đêm', en: 'Night Garden', need: 14, dark: true, tip: ['Chỉ thấy quanh đèn lồng', 'Only lanterns light the way'], map: [
    '................................', '....T........T.......T..........', '..........##.....##........T....', '..T..............................'.slice(0, 32), '.......####.........####........', '.............T..T...............', '...T.........................T..', '.......T..............T.........', '...........##########...........', '.......T..............T.........', '...T.........................T..', '.............T..T...............', '.......####.........####........', '..T.............................', '..........##.....##........T....', '....T........T.......T..........', '................................', '................................'], lamps: [[400, 250], [1200, 250], [800, 450], [400, 650], [1200, 650]] },
  { id: 'factory', vi: 'Nhà Máy', en: 'Factory', need: 20, tip: ['Băng chuyền kéo bạn đi', 'Conveyor belts drag you along'], belts: [[2, 3, 28, 1, 1], [2, 14, 28, 1, -1], [9, 6, 1, 6, 1], [22, 6, 1, 6, -1]], map: [
    '................................', '................................', '................................', '................................', '.....#....................#.....', '.....#.......####.........#.....', '.....#....................#.....', '............o......o............', '................................', '................................', '............o......o............', '.....#....................#.....', '.....#.......####.........#.....', '.....#....................#.....', '................................', '................................', '................................', '................................'] }
];

export function grid(a) { const g = new Uint8Array(GW * GH); a.map.forEach((row, y) => { for (let x = 0; x < GW; x++) { const ch = row[x] || '.'; g[y * GW + x] = ch === '#' ? 1 : ch === 'T' ? 2 : ch === 'W' ? 3 : ch === 'o' ? 4 : 0; } }); return g; }
export function solid(g, cx, cy) { return cx < 0 || cy < 0 || cx >= GW || cy >= GH || g[cy * GW + cx] > 0; }
export const ITEMS = ['shoe', 'ice', 'ghost', 'magnet'];

export function newRound(match) {
  const a = ARENAS[match.cfg.arena] || ARENAS[0], rnd = rng((match.seed || 5) + match.round * 53), g = grid(a);
  const chaser = (match.round + (match.seed || 0)) % 2; // đổi vai mỗi hiệp
  const S = { a, g, t: 0, rnd, chaser, time: SURVIVE, stars: [], got: 0, items: [], itemT: 4, result: -1, tagged: false, starT: 0,
    p: [mk(0, 150, 450), mk(1, WW - 150, 450)], items_on: !(match.cfg.opt && match.cfg.opt.items === 0), close: 0 };
  for (let k = 0; k < 2; k++) spawnStar(S);
  return S;
}
function mk(i, x, y) { return { i, x, y, vx: 0, vy: 0, dash: 0, cd: 0, face: 0, shoe: 0, frozen: 0, ghost: 0, magnet: 0, warpCd: 0, walk: 0 }; }
function freeSpot(S, far) {
  for (let k = 0; k < 200; k++) {
    const cx = 1 + Math.floor(S.rnd() * (GW - 2)), cy = 1 + Math.floor(S.rnd() * (GH - 2));
    if (solid(S.g, cx, cy) || solid(S.g, cx + 1, cy) || solid(S.g, cx - 1, cy) || solid(S.g, cx, cy + 1) || solid(S.g, cx, cy - 1)) continue;
    const x = cx * CS + CS / 2, y = cy * CS + CS / 2;
    if (far && S.p.some((p) => Math.hypot(p.x - x, p.y - y) < far)) continue;
    return { x, y };
  }
  return { x: 800, y: 450 };
}
function spawnStar(S) { const s = freeSpot(S, 220); S.stars.push({ x: s.x, y: s.y, t: 0 }); }

function collide(S, p) {
  const r = PR;
  if (p.ghost > 0) { p.x = clamp(p.x, r, WW - r); p.y = clamp(p.y, r, WH - r); return; }
  const cx0 = Math.floor((p.x - r) / CS), cx1 = Math.floor((p.x + r) / CS), cy0 = Math.floor((p.y - r) / CS), cy1 = Math.floor((p.y + r) / CS);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue;
    const v = S.g[cy * GW + cx]; if (!v) continue;
    if (v === 2 || v === 4) { // tròn
      const ox = cx * CS + CS / 2, oy = cy * CS + CS / 2, rr = v === 2 ? 22 : 18, dx = p.x - ox, dy = p.y - oy, d = Math.hypot(dx, dy) || 1;
      if (d < r + rr) { p.x = ox + dx / d * (r + rr); p.y = oy + dy / d * (r + rr); const vn = p.vx * dx / d + p.vy * dy / d; if (vn < 0) { p.vx -= vn * dx / d * (S.a.ice ? 1.6 : 1); p.vy -= vn * dy / d * (S.a.ice ? 1.6 : 1); } }
    } else { // hình vuông
      const x0 = cx * CS, y0 = cy * CS, qx = clamp(p.x, x0, x0 + CS), qy = clamp(p.y, y0, y0 + CS), dx = p.x - qx, dy = p.y - qy, d = Math.hypot(dx, dy);
      if (d < r && d > 0) { p.x = qx + dx / d * r; p.y = qy + dy / d * r; const vn = p.vx * dx / d + p.vy * dy / d; if (vn < 0) { p.vx -= vn * dx / d * (S.a.ice ? 1.6 : 1); p.vy -= vn * dy / d * (S.a.ice ? 1.6 : 1); } }
      else if (d === 0) { p.x += (p.x < x0 + CS / 2 ? -1 : 1) * 2; }
    }
  }
  if (p.x < r) { p.x = r; p.vx = Math.abs(p.vx) * 0.3; } if (p.x > WW - r) { p.x = WW - r; p.vx = -Math.abs(p.vx) * 0.3; }
  if (p.y < r) { p.y = r; p.vy = Math.abs(p.vy) * 0.3; } if (p.y > WH - r) { p.y = WH - r; p.vy = -Math.abs(p.vy) * 0.3; }
}

export function step(S, inp, dt, fx) {
  S.t += dt; const live = S.result === -1, A = S.a;
  if (live) S.time = Math.max(0, S.time - dt);
  for (const p of S.p) {
    const I = inp[p.i] || {}, ch = p.i === S.chaser;
    for (const k of ['dash', 'cd', 'shoe', 'frozen', 'ghost', 'magnet', 'warpCd']) p[k] = Math.max(0, p[k] - dt);
    let ix = I.x || 0, iy = I.y || 0; const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
    if (p.frozen > 0 || !live) { ix = 0; iy = 0; }
    if (I.ap && p.cd <= 0 && p.frozen <= 0 && live) { p.dash = ch ? 0.16 : 0.2; p.cd = ch ? 2.8 : 2.2; fx.sound('whoosh'); const d = Math.hypot(ix, iy) > 0.2 ? [ix, iy] : [Math.cos(p.face), Math.sin(p.face)]; const n = Math.hypot(d[0], d[1]) || 1; p.vx = d[0] / n * 820; p.vy = d[1] / n * 820; fx.burst(p.x, p.y, 'rgba(255,255,255,.7)', 8, 200, { size: 6, life: 0.4 }); }
    const sp = (ch ? 326 : 326) * (p.shoe > 0 ? 1.3 : 1) * (ch && p.dash <= 0 && p.cd > 2.2 ? 0.7 : 1);
    if (p.dash <= 0) {
      const k = A.ice ? 2.2 : 14;
      p.vx += (ix * sp - p.vx) * Math.min(1, k * dt); p.vy += (iy * sp - p.vy) * Math.min(1, k * dt);
    }
    // băng chuyền
    if (A.belts) for (const b of A.belts) { const [bx, by, bw, bh, d] = b; if (p.x > bx * CS && p.x < (bx + bw) * CS && p.y > by * CS && p.y < (by + bh) * CS) { if (bh === 1) p.x += d * 230 * dt; else p.y += d * 230 * dt; } }
    if (Math.hypot(p.vx, p.vy) > 30) { p.face = Math.atan2(p.vy, p.vx); p.walk += dt * Math.hypot(p.vx, p.vy) / 40; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    collide(S, p);
    // cổng dịch chuyển
    if (A.warps && p.warpCd <= 0) for (const [u, v] of A.warps) for (const [s, d] of [[u, v], [v, u]]) { const sx = s[0] * CS + CS / 2, sy = s[1] * CS + CS / 2; if (Math.hypot(p.x - sx, p.y - sy) < 30) { fx.ring(sx, sy, '#b388ff', 70, 0.4, 6); p.x = d[0] * CS + CS / 2; p.y = d[1] * CS + CS / 2; p.warpCd = 1.2; fx.sound('zap'); fx.ring(p.x, p.y, '#b388ff', 70, 0.4, 6); fx.stat('warp' + p.i); } }
  }
  if (!live) return;
  const C = S.p[S.chaser], R = S.p[1 - S.chaser];
  // sao (người chạy nhặt)
  S.starT += dt;
  for (let k = S.stars.length - 1; k >= 0; k--) {
    const s = S.stars[k]; s.t += dt;
    if (R.magnet > 0) { const dx = R.x - s.x, dy = R.y - s.y, d = Math.hypot(dx, dy); if (d < 380) { s.x += dx / d * 420 * dt; s.y += dy / d * 420 * dt; } }
    if (Math.hypot(R.x - s.x, R.y - s.y) < PR + 22) { S.stars.splice(k, 1); S.got++; fx.sound('coin'); fx.burst(s.x, s.y, ['#ffd166', '#fff'], 14, 300, { shape: 'star', size: 9 }); fx.text(s.x, s.y - 30, '★ ' + S.got + '/' + STARS, '#ffd166', 32); fx.stat('stars' + R.i); if (S.got < STARS) spawnStar(S); }
  }
  // vật phẩm (ai chạm trước dùng ngay)
  if (S.items_on) {
    S.itemT -= dt;
    if (S.itemT <= 0 && S.items.length < 2) { S.itemT = 5 + S.rnd() * 3; const s = freeSpot(S, 200); S.items.push({ x: s.x, y: s.y, k: ITEMS[Math.floor(S.rnd() * ITEMS.length)], t: 0 }); }
    for (let k = S.items.length - 1; k >= 0; k--) {
      const it = S.items[k]; it.t += dt;
      for (const p of S.p) if (Math.hypot(p.x - it.x, p.y - it.y) < PR + 24) {
        S.items.splice(k, 1); fx.sound('power'); fx.ring(it.x, it.y, '#fff', 70, 0.4, 6); fx.stat('items' + p.i);
        const o = S.p[1 - p.i];
        if (it.k === 'shoe') p.shoe = 5; else if (it.k === 'ghost') p.ghost = 4; else if (it.k === 'magnet') p.magnet = 6;
        else { o.frozen = 1.4; o.vx = o.vy = 0; fx.burst(o.x, o.y, ['#bfefff', '#fff'], 16, 260, { size: 6 }); fx.stat('freeze' + p.i); }
        fx.text(it.x, it.y - 30, lbl(it.k), '#fff', 30);
        break;
      }
    }
  }
  // chạm = bắt được
  const d = Math.hypot(C.x - R.x, C.y - R.y);
  S.close = d;
  if (d < PR * 2 - 2 && C.frozen <= 0) {
    S.result = S.chaser; S.tagged = true; fx.sound('big'); fx.shake(18); fx.flash('#ffffff', 0.4); fx.vib(80); fx.slow(0.25, 1);
    fx.burst((C.x + R.x) / 2, (C.y + R.y) / 2, ['#ffd166', '#ff6b6b', '#fff'], 30, 500, { shape: 'star', size: 10, life: 0.8 });
    fx.text(R.x, R.y - 50, LANG === 'en' ? 'CAUGHT!' : 'BẮT ĐƯỢC!', '#ffd166', 46);
    if (S.time > SURVIVE - 6) fx.stat('fast' + S.chaser);
  } else if (S.got >= STARS) { S.result = 1 - S.chaser; fx.stat('allstars' + R.i); }
  else if (S.time <= 0) S.result = 1 - S.chaser;
}
let LANG = 'vi'; export function setLang(l) { LANG = l; }
const L = { shoe: ['Giày gió!', 'Wind shoes!'], ice: ['Đóng băng đối thủ!', 'Freeze rival!'], ghost: ['Xuyên tường!', 'Ghost walk!'], magnet: ['Nam châm sao!', 'Star magnet!'] };
const lbl = (k) => L[k][LANG === 'en' ? 1 : 0];
export function result(S) { return S.result; }

// ---------- AI: trường khoảng cách BFS trên lưới ----------
function bfs(S, sx, sy) {
  const D = new Int16Array(GW * GH).fill(-1), q = new Int16Array(GW * GH * 2); let h = 0, t = 0;
  const cx = clamp(Math.floor(sx / CS), 0, GW - 1), cy = clamp(Math.floor(sy / CS), 0, GH - 1);
  D[cy * GW + cx] = 0; q[t++] = cx; q[t++] = cy;
  while (h < t) { const x = q[h++], y = q[h++], dd = D[y * GW + x]; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH || D[ny * GW + nx] >= 0 || S.g[ny * GW + nx]) continue; D[ny * GW + nx] = dd + 1; q[t++] = nx; q[t++] = ny; } }
  return D;
}
export { bfs };
const DIRS = []; for (let k = 0; k < 8; k++) DIRS.push([Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
const RE = [0.4, 0.26, 0.15, 0.08], SPD = [0.78, 0.88, 0.97, 1.0], DASH = [0.3, 0.6, 0.85, 1];
function fieldAt(S, D, x, y) { const cx = Math.floor(x / CS), cy = Math.floor(y / CS); if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) return -1; return D[cy * GW + cx]; }
function clearLine(S, a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 25); for (let k = 1; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n; if (solid(S.g, Math.floor(x / CS), Math.floor(y / CS))) return false; } return true; }
export function ai(S, i, diff, dt) {
  const me = S.p[i], op = S.p[1 - i], ch = i === S.chaser;
  const M = me.mem || (me.mem = { t: 0, dx: 0, dy: 0, Dt: null, Ds: null, ft: 0 });
  M.t -= dt;
  let a = false;
  if (M.t <= 0) {
    M.t = RE[diff] * (0.7 + S.rnd() * 0.6);
    if (ch) {
      const lead = diff >= 2 ? 0.35 : 0.1;
      const tx = clamp(op.x + op.vx * lead, 1, WW - 1), ty = clamp(op.y + op.vy * lead, 1, WH - 1);
      const D = bfs(S, tx, ty);
      let best = null, bv = 1e9;
      if (clearLine(S, me, op)) { const dx = tx - me.x, dy = ty - me.y, n = Math.hypot(dx, dy) || 1; best = [dx / n, dy / n]; }
      else for (const d of DIRS) { const v = fieldAt(S, D, me.x + d[0] * 45, me.y + d[1] * 45); if (v >= 0 && v < bv) { bv = v; best = d; } }
      if (best) { M.dx = best[0]; M.dy = best[1]; }
      const dist = Math.hypot(op.x - me.x, op.y - me.y);
      if (dist < 230 && me.cd <= 0 && clearLine(S, me, op) && S.rnd() < DASH[diff]) a = true;
    } else {
      // chọn ô đích mà mình tới trước người đuổi, càng xa người đuổi càng tốt (ưu tiên sao an toàn)
      const Dc = bfs(S, op.x, op.y), Dm = bfs(S, me.x, me.y);
      let tk = -1, tv = -1e9;
      for (let k = 0; k < GW * GH; k++) {
        if (Dm[k] < 0 || Dc[k] < 0 || Dc[k] <= Dm[k] + 1) continue;
        const x = k % GW, y = (k / GW) | 0; let open = 0; for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid(S.g, x + ox, y + oy)) open++;
        const v = Dc[k] * 1.0 - Dm[k] * 0.35 + open * 0.8 + (S.rnd() - 0.5) * (3 - diff) * 2;
        if (v > tv) { tv = v; tk = k; }
      }
      if (diff >= 1) for (const st of S.stars) { const k = Math.floor(st.y / CS) * GW + Math.floor(st.x / CS); if (Dm[k] >= 0 && Dc[k] > Dm[k] + 3) { tk = k; break; } }
      if (tk >= 0) {
        const tx = (tk % GW) * CS + CS / 2, ty = ((tk / GW) | 0) * CS + CS / 2;
        const Dt = bfs(S, tx, ty);
        let best = null, bv = 1e9;
        for (const d of DIRS) { const v = fieldAt(S, Dt, me.x + d[0] * 45, me.y + d[1] * 45); if (v >= 0 && v < bv) { bv = v; best = d; } }
        if (best) { M.dx = best[0]; M.dy = best[1]; }
      } else { const dx = me.x - op.x, dy = me.y - op.y, n = Math.hypot(dx, dy) || 1; M.dx = dx / n; M.dy = dy / n; }
      const dOp = Math.hypot(op.x - me.x, op.y - me.y);
      if (dOp < 170 && me.cd <= 0 && S.rnd() < DASH[diff]) a = true;
    }
  }
  return { x: M.dx * SPD[diff], y: M.dy * SPD[diff], a };
}
