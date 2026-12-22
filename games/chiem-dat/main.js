// Chiếm Đất – rời vùng đất của mình vẽ một vòng rồi quay về để chiếm trọn phần bên trong. Cắt đuôi đối thủ để hạ gục, nhưng giữ đuôi mình cẩn thận!
import { arcade, Hub, T, text, panel, rand, pick } from './arcade.js';
let W = 360, H = 600; const N = 50, CS = 16, STEP = 0.115, WIN = 0.5;
const COLS = [['#7b68c8', '#c9bff0', '#a99be0'], ['#e8536f', '#f8c1cc', '#f08ea0'], ['#3fb47a', '#bfe8d1', '#86d1a8'], ['#f29c3c', '#fbd9b0', '#f6bb76'], ['#3a8fd6', '#bcdcf5', '#7db8e8'], ['#c2549e', '#f1c3e2', '#de8cc3']];
const NAMES = [['Bạn', 'You'], ['Hồng', 'Rose'], ['Lá', 'Leaf'], ['Cam', 'Amber'], ['Biển', 'Sea'], ['Mận', 'Plum']];
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
function home(g, u) { for (let tries = 0; tries < 200; tries++) { const x = 3 + Math.floor(Math.random() * (N - 6)), y = 3 + Math.floor(Math.random() * (N - 6)); let ok = true; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (g.own[(y + dy) * N + x + dx]) ok = false; if (!ok && tries < 150) continue;
  const rr = u.rad || 1; for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < N && Y < N) g.own[Y * N + X] = u.id + 1; } Object.assign(u, { x, y, px: x, py: y, alive: true, dir: Math.floor(Math.random() * 4), next: null, out: 0, plan: 0 }); return; } }
function kill(g, u, api, by) { if (!u.alive) return;
  if (u.id === 0 && g.shield > 0 && by != null) { g.shield--; for (let i = 0; i < N * N; i++) if (g.tr[i] === 1) g.tr[i] = 0; let best = null, bd = 1e9; for (let i = 0; i < N * N; i++) if (g.own[i] === 1) { const d = Math.abs(i % N - u.x) + Math.abs(((i / N) | 0) - u.y); if (d < bd) { bd = d; best = i; } } if (best != null) { u.x = u.px = best % N; u.y = u.py = (best / N) | 0; } Hub.toast(T('🛡️ Khiên đã cứu bạn!', '🛡️ Your shield saved you!')); Hub.sound.play('bonus'); return; } u.alive = false; u.respawn = 3; for (let i = 0; i < N * N; i++) { if (g.tr[i] === u.id + 1) g.tr[i] = 0; if (g.own[i] === u.id + 1 && u.id !== 0) g.own[i] = 0; }
  api.P.burst((u.x - g.cx) * CS + CS / 2, (u.y - g.cy) * CS + CS / 2, COLS[u.id][0], 20, 160, 0); if (by === 0 && u.id !== 0) { g.kos++; Hub.sound.play('boom'); if (g.kos >= 3) Hub.unlock('hunter'); } }
function capture(g, u) { const id = u.id + 1; for (let i = 0; i < N * N; i++) if (g.tr[i] === id) { g.tr[i] = 0; g.own[i] = id; }
  const seen = new Uint8Array(N * N), st = []; for (let i = 0; i < N; i++) for (const c of [i, (N - 1) * N + i, i * N, i * N + N - 1]) if (g.own[c] !== id && !seen[c]) { seen[c] = 1; st.push(c); }
  while (st.length) { const c = st.pop(), x = c % N, y = (c / N) | 0; for (let d = 0; d < 4; d++) { const X = x + DX[d], Y = y + DY[d]; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const k = Y * N + X; if (!seen[k] && g.own[k] !== id) { seen[k] = 1; st.push(k); } } }
  let got = 0; for (let i = 0; i < N * N; i++) if (!seen[i] && g.own[i] !== id) { if (g.tr[i]) { const v = g.units[g.tr[i] - 1]; g.tr[i] = 0; if (v && v.alive) g.pendingKill.push([v, u.id]); } g.own[i] = id; got++; }
  return got; }
function share(g, id) { let n = 0; for (let i = 0; i < N * N; i++) if (g.own[i] === id) n++; return n / (N * N); }
function botTurn(g, u) { // AI đơn giản: ra ngoài vài bước, rẽ, rồi quay về
  const id = u.id + 1, inside = g.own[u.y * N + u.x] === id, safe = (d) => { const X = u.x + DX[d], Y = u.y + DY[d]; return X >= 0 && Y >= 0 && X < N && Y < N && g.tr[Y * N + X] !== id && d !== (u.dir + 2) % 4; };
  if (inside) { u.out = 0; u.plan = 4 + Math.floor(Math.random() * 7); if (Math.random() < 0.2 || !safe(u.dir)) { const ds = [0, 1, 2, 3].filter(safe); if (ds.length) u.dir = pick(ds); } return; }
  u.out++; let want = u.dir;
  if (g.smart) for (const v of g.units) if (v !== u && v.alive && Math.abs(v.x - u.x) + Math.abs(v.y - u.y) < 7 && u.out > 2) u.out = Math.max(u.out, u.plan * 2 + 1); // máy khó: thấy địch gần là rút về
  if (u.out === u.plan || u.out === u.plan * 2) want = (u.dir + (Math.random() < 0.5 ? 1 : 3)) % 4;
  if (u.out > u.plan * 2) { let bx = u.x, by = u.y, bd = 1e9; for (let i = 0; i < N * N; i += 3) if (g.own[i] === id) { const d = Math.abs(i % N - u.x) + Math.abs(((i / N) | 0) - u.y); if (d < bd) { bd = d; bx = i % N; by = (i / N) | 0; } } const opts = [0, 1, 2, 3].filter(safe).sort((a, b) => (Math.abs(u.x + DX[a] - bx) + Math.abs(u.y + DY[a] - by)) - (Math.abs(u.x + DX[b] - bx) + Math.abs(u.y + DY[b] - by))); if (opts.length) want = opts[0]; }
  // [w21] Siêu khó: máy săn đuôi người chơi khi bạn đi xa đất nhà (trong bán kính 10 ô)
  if (g.hunt && u.id) { const me = g.units[0]; if (me.alive && Math.abs(me.x - u.x) + Math.abs(me.y - u.y) < 14) { let tx = -1, ty = -1, td = 11; for (let i = 0; i < N * N; i++) if (g.tr[i] === 1) { const d = Math.abs(i % N - u.x) + Math.abs(((i / N) | 0) - u.y); if (d < td) { td = d; tx = i % N; ty = (i / N) | 0; } } if (tx >= 0) { const opts = [0, 1, 2, 3].filter(safe).sort((a, b) => (Math.abs(u.x + DX[a] - tx) + Math.abs(u.y + DY[a] - ty)) - (Math.abs(u.x + DX[b] - tx) + Math.abs(u.y + DY[b] - ty))); if (opts.length) want = opts[0]; } } }
  // né đuôi người chơi thì không, nhưng thích cắt đuôi nếu ngay cạnh
  for (let d = 0; d < 4; d++) { const X = u.x + DX[d], Y = u.y + DY[d]; if (X >= 0 && Y >= 0 && X < N && Y < N && g.tr[Y * N + X] && g.tr[Y * N + X] !== id && d !== (u.dir + 2) % 4 && Math.random() < 0.7) want = d; }
  if (!safe(want)) { const ds = [0, 1, 2, 3].filter(safe); want = ds.length ? pick(ds) : want; } u.dir = want; }
arcade({
  fluid: { minH: 460, maxW: 640, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  perks: [['home', '🏡', 'Đất tổ', 'Homestead', 'Vùng đất khởi đầu rộng hơn', 'Bigger starting land', 2, 80], ['shield', '🛡️', 'Khiên đuôi', 'Trail shield', 'Thoát chết 1 lần khi bị cắt đuôi', 'Survive one trail cut', 2, 200], ['fast', '👟', 'Lướt nhanh', 'Quick feet', 'Di chuyển nhanh hơn 6%', 'Move 6% faster', 2, 120]],
  coins: (score) => score / 20,
  W, H, modes: [['easy', 'Dễ (2 máy)', 'Easy (2 bots)'], ['hard', 'Khó (3 máy)', 'Hard (3 bots)'], ['expert', 'Siêu khó (5 máy săn)', 'Expert (5 hunters)']],
  sub: () => T('Vuốt hoặc dùng mũi tên để đổi hướng', 'Swipe or use the arrow keys to turn'),
  init(mode, api) { const g = { smart: mode !== 'easy', hunt: mode === 'expert', shield: api.perk('shield'), fast: 1 - api.perk('fast') * 0.06, own: new Uint8Array(N * N), tr: new Uint8Array(N * N), units: [], acc: 0, cx: 0, cy: 0, t: 0, kos: 0, pendingKill: [], best: 0, sw: null };
    const n = mode === 'expert' ? 6 : mode === 'hard' ? 4 : 3; for (let i = 0; i < n; i++) { const u = { id: i, rad: i ? 1 : 1 + api.perk('home') }; g.units.push(u); home(g, u); } const me = g.units[0], dx = N / 2 - me.x, dy = N / 2 - me.y; me.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3); g.cx = g.units[0].x - W / CS / 2; g.cy = g.units[0].y - H / CS / 2; return g; },
  down(x, y, g) { g.sw = [x, y]; },
  move(x, y, d, g) { if (!d || !g.sw) return; const dx = x - g.sw[0], dy = y - g.sw[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return; const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3); g.units[0].next = dir; g.sw = [x, y]; },
  up(x, y, g) { g.sw = null; },
  key(c, g) { const d = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 }[c]; if (d != null) g.units[0].next = d; },
  update(dt, g, api) {
    g.t += dt; g.acc += dt; g.bump = Math.max(0, (g.bump || 0) - dt); const me = g.units[0];
    const step = STEP * g.fast; while (g.acc >= step) { g.acc -= step;
      for (const u of g.units) { if (!u.alive) { if (u.id && (u.respawn -= STEP) <= 0) home(g, u); continue; }
        if (u.id === 0) { if (u.next != null && u.next !== (u.dir + 2) % 4) u.dir = u.next; u.next = null; } else botTurn(g, u);
        u.px = u.x; u.py = u.y; const X = u.x + DX[u.dir], Y = u.y + DY[u.dir];
        if (X < 0 || Y < 0 || X >= N || Y >= N) { if (u.id === 0) { const opts = [(u.dir + 1) % 4, (u.dir + 3) % 4].filter((d) => { const a = u.x + DX[d], b = u.y + DY[d]; return a >= 0 && b >= 0 && a < N && b < N && g.tr[b * N + a] !== 1; }).sort((a, b) => (Math.abs(u.x + DX[a] - N / 2) + Math.abs(u.y + DY[a] - N / 2)) - (Math.abs(u.x + DX[b] - N / 2) + Math.abs(u.y + DY[b] - N / 2))); if (!opts.length) { kill(g, u, api); return finish(g, api, T('Bạn bị kẹt ở mép bản đồ!', 'You got stuck at the edge!')); } u.dir = opts[0]; g.bump = 0.3; Hub.sound.tone(220, 0.05, 'square', 0.05); continue; } u.dir = (u.dir + 1) % 4; continue; }
        const k = Y * N + X, t = g.tr[k];
        if (t === u.id + 1) { kill(g, u, api); if (u.id === 0) return finish(g, api, T('Bạn cắt phải đuôi của chính mình!', 'You crossed your own trail!')); continue; }
        if (t) { const v = g.units[t - 1]; kill(g, v, api, u.id); if (v.id === 0 && !v.alive) return finish(g, api, T('Đuôi của bạn bị cắt!', 'Your trail was cut!')); }
        u.x = X; u.y = Y;
        if (g.own[k] === u.id + 1) { if (g.units.length && g.tr.some((v) => v === u.id + 1)) { const got = capture(g, u); if (u.id === 0 && got) { Hub.sound.play('merge'); api.P.text(W / 2, H / 2 - 30, '+' + got, '#6c58bf', 20); api.P.ring((u.x - g.cx) * CS + CS / 2, (u.y - g.cy) * CS + CS / 2, '#7b68c8', 60 + Math.min(120, got)); api.shake(Math.min(6, 2 + got / 40)); Hub.vibrate(20); if (got >= 150) Hub.unlock('big'); } } }
        else g.tr[k] = u.id + 1; }
      for (const [v, by] of g.pendingKill) { kill(g, v, api, by); if (v.id === 0 && !v.alive) return finish(g, api, T('Bạn bị vây trọn!', 'You were enclosed!')); } g.pendingKill = [];
    }
    const sh = share(g, 1); g.best = Math.max(g.best, sh); if (sh >= 0.25) Hub.unlock('quarter'); if (sh >= WIN) { Hub.unlock(api.mode === 'hard' ? 'winhard' : 'win'); return finish(g, api, T('Bạn chiếm được một nửa bản đồ! 🎉', 'You own half the map! 🎉'), true); }
    const tx = me.x - W / CS / 2 + 0.5, ty = me.y - H / CS / 2 + 0.5; g.cx += (tx - g.cx) * Math.min(1, dt * 6); g.cy += (ty - g.cy) * Math.min(1, dt * 6);
  },
  draw(ctx, g, api) {
    const ox = -g.cx * CS, oy = -g.cy * CS, f = Math.min(1, g.acc / (STEP * g.fast));
    ctx.fillStyle = '#c8c1dc'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f7f4fb'; ctx.fillRect(ox, oy, N * CS, N * CS);
    const x0 = Math.max(0, Math.floor(g.cx)), y0 = Math.max(0, Math.floor(g.cy)), x1 = Math.min(N, x0 + W / CS + 2), y1 = Math.min(N, y0 + H / CS + 2);
    ctx.strokeStyle = 'rgba(108,88,191,.07)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = x0; x <= x1; x++) { ctx.moveTo(ox + x * CS, oy + y0 * CS); ctx.lineTo(ox + x * CS, oy + y1 * CS); } for (let y = y0; y <= y1; y++) { ctx.moveTo(ox + x0 * CS, oy + y * CS); ctx.lineTo(ox + x1 * CS, oy + y * CS); } ctx.stroke();
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = y * N + x, o = g.own[k]; if (o) { ctx.fillStyle = COLS[o - 1][1]; ctx.fillRect(ox + x * CS, oy + y * CS, CS + 0.5, CS + 0.5); if (y + 1 >= N || g.own[k + N] !== o) { ctx.fillStyle = COLS[o - 1][2]; ctx.fillRect(ox + x * CS, oy + y * CS + CS - 4, CS + 0.5, 4); } } }
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const t = g.tr[y * N + x]; if (t) { ctx.fillStyle = COLS[t - 1][2]; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.roundRect(ox + x * CS + 2, oy + y * CS + 2, CS - 4, CS - 4, 4); ctx.fill(); ctx.globalAlpha = 1; } }
    if (g.bump > 0) { ctx.strokeStyle = `rgba(232,83,111,${g.bump * 2})`; ctx.lineWidth = 4; ctx.strokeRect(ox, oy, N * CS, N * CS); }
    for (const u of g.units) { if (!u.alive) continue; const x = ox + (u.px + (u.x - u.px) * f) * CS + CS / 2, y = oy + (u.py + (u.y - u.py) * f) * CS + CS / 2;
      ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.arc(x, y + 3, 9, 0, 7); ctx.fill(); ctx.fillStyle = COLS[u.id][0]; ctx.beginPath(); ctx.roundRect(x - 9, y - 9, 18, 18, 5); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 3 + DX[u.dir] * 2, y - 2 + DY[u.dir] * 2, 2.5, 0, 7); ctx.arc(x + 3 + DX[u.dir] * 2, y - 2 + DY[u.dir] * 2, 2.5, 0, 7); ctx.fill();
      if (u.id) text(ctx, T(NAMES[u.id][0], NAMES[u.id][1]), x, y - 14, 10, COLS[u.id][0], 'center', 900); }
    // bảng xếp hạng
    panel(ctx, 8, 8, 132, 18 + g.units.length * 17, 10, 'rgba(255,255,255,.88)');
    g.units.map((u) => [u, share(g, u.id + 1)]).sort((a, b) => b[1] - a[1]).forEach(([u, s], i) => { ctx.fillStyle = COLS[u.id][0]; ctx.fillRect(16, 19 + i * 17, 10, 10); text(ctx, T(NAMES[u.id][0], NAMES[u.id][1]) + (u.alive ? '' : ' 💤'), 32, 28 + i * 17, 11.5, '#352d5c', 'left', 800); text(ctx, (s * 100).toFixed(1) + '%', 132, 28 + i * 17, 11.5, '#352d5c', 'right', 900); });
    // bản đồ nhỏ toàn vùng (cập nhật 6 lần/giây)
    if (api.state !== 'ready') { mmT -= 1 / 60; if (mmT <= 0 || !mm) { mmT = 0.16; drawMini(g); } const ms = 84, mx = W - ms - 10, my = H - ms - 10; panel(ctx, mx - 4, my - 4, ms + 8, ms + 8, 10, 'rgba(255,255,255,.88)'); ctx.imageSmoothingEnabled = false; ctx.drawImage(mm, mx, my, ms, ms); ctx.imageSmoothingEnabled = true;
      ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 1.5; ctx.strokeRect(mx + g.cx / N * ms, my + g.cy / N * ms, W / CS / N * ms, H / CS / N * ms); }
    const sh = share(g, 1); panel(ctx, W - 118, 10, 108, 14, 7, 'rgba(255,255,255,.8)'); ctx.fillStyle = COLS[0][0]; ctx.fillRect(W - 116, 12, 104 * Math.min(1, sh / WIN), 10); text(ctx, T('Mục tiêu 50%', 'Goal 50%'), W - 64, 38, 10.5, '#352d5c', 'center', 800);
  }
});
let mm = null, mmT = 0, mmD = null;
const RGB = COLS.map((c) => [1, 0].map((k) => { const n = parseInt(c[k].slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }));
function drawMini(g) { if (!mm) { mm = document.createElement('canvas'); mm.width = mm.height = N; mmD = mm.getContext('2d').createImageData(N, N); } const d = mmD.data;
  for (let i = 0; i < N * N; i++) { const o = g.own[i], t = g.tr[i], c = t ? RGB[t - 1][0] : o ? RGB[o - 1][1] : [247, 244, 251]; d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }
  for (const u of g.units) if (u.alive && u.x >= 0 && u.y >= 0 && u.x < N && u.y < N) { const i = (u.y * N + u.x) * 4; d[i] = d[i + 1] = d[i + 2] = u.id ? 60 : 30; }
  mm.getContext('2d').putImageData(mmD, 0, 0); }
function finish(g, api, title, won) { const pct = Math.round(g.best * 1000) / 10; api.end(Math.round(g.best * 1000), { won, title, lines: [T('Diện tích lớn nhất: ', 'Best share: ') + pct + '%', T('Hạ gục: ', 'Knockouts: ') + g.kos], format: (v) => (v / 10).toFixed(1) + '%' }); }
