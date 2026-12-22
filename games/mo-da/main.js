// Mỏ Sâu Bông – đào xuống lòng đất: gõ vỡ từng khối đá, nhặt quặng, nâng cấp cuốc, lắp máy khoan tự đào (cả khi vắng mặt), mua bom, đổi độ sâu lấy Đá Sao vĩnh viễn.
import { idle, big, dur, Hub, T, text, panel, bong, clamp } from './idle.js';
const W = 360, H = 600, COLS = 7, BS = 48, X0 = (W - COLS * BS) / 2, Y0 = 112, VIEW = 8;
// quặng: [vi, en, màu, giá gốc, độ sâu tối thiểu, trọng số]
const ORE = [['Đồng', 'Copper', '#d9834a', 2, 0, 30], ['Sắt', 'Iron', '#b9c0cc', 6, 15, 24], ['Bạc', 'Silver', '#e8eef7', 18, 45, 18], ['Vàng', 'Gold', '#f2c14e', 55, 90, 13], ['Hồng ngọc', 'Ruby', '#e8536f', 160, 160, 9], ['Lục bảo', 'Emerald', '#3fb47a', 480, 260, 6], ['Kim cương', 'Diamond', '#7fe3ff', 1500, 400, 4], ['Pha lê sao', 'Star crystal', '#c89bff', 5000, 650, 2.5]];
const LAYER = [['Đất mềm', 'Soft soil', '#b48a62', '#9b744f'], ['Đá xám', 'Grey stone', '#8e8aa0', '#77738a'], ['Đá đỏ', 'Red rock', '#b0685a', '#985548'], ['Đá xanh', 'Blue rock', '#5f7fa8', '#4f6c93'], ['Hang pha lê', 'Crystal cave', '#7d6bb0', '#69589c'], ['Dung nham', 'Magma', '#8a4a3a', '#a33b2b'], ['Lõi tối', 'Dark core', '#3d3558', '#2e2845']];
const LC = {}; const layerOf = (d) => { const i = Math.floor(d / 100); if (i < LAYER.length) return LAYER[i]; if (!LC[i]) { const h = (i * 47) % 360; LC[i] = ['Vực thẳm ' + (i - 5), 'Abyss ' + (i - 5), 'hsl(' + h + ',28%,38%)', 'hsl(' + h + ',30%,30%)']; } return LC[i]; };
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const baseHp = (d) => Math.round(3 * Math.pow(1.026, d) + d * 0.6);
function genRow(st, d) { const r = rng(st.seed * 7919 + d * 104729), row = [];
  for (let c = 0; c < COLS; c++) { let o = -1; if (d > 0 && r() < 0.16 + st.luck * 0.012) { const av = ORE.map((x, i) => i).filter((i) => d >= ORE[i][4]); let tw = av.reduce((a, i) => a + ORE[i][5] * (1 + i * st.luck * 0.03), 0), q = r() * tw; for (const i of av) { q -= ORE[i][5] * (1 + i * st.luck * 0.03); if (q <= 0) { o = i; break; } } }
    const hard = d > 0 && r() < 0.08 ? 3 : 1; const hp = Math.round(baseHp(d) * hard * (o >= 0 ? 1.4 : 1)); row.push({ o, hp, max: hp, hard: hard > 1 }); }
  return row; }
const SB = (st) => 1 + st.stars * 0.15;
const pickDmg = (st) => Math.round((1 + st.pick * 0.5) * Math.pow(1.16, st.pick) * SB(st) * 10) / 10;
const drillDps = (st) => (st.drill ? 0.5 * st.drill * Math.pow(1.16, st.drill) * SB(st) : 0);
const value = (st, o, d) => Math.round(ORE[o][3] * Math.pow(1.021, d) * SB(st));
const cost = { pick: (lv) => Math.round(15 * Math.pow(1.5, lv)), drill: (lv) => Math.round(120 * Math.pow(1.52, lv)), luck: (lv) => Math.round(400 * Math.pow(2.1, lv)) };
const MAXLUCK = 20, bombCost = (st) => Math.round(30 + st.depth * 4);
const starsFor = (st) => Math.floor(Math.pow(Math.max(0, st.best - 40) / 40, 1.5));
function row(st, d) { if (!st.rows[d]) st.rows[d] = genRow(st, d); return st.rows[d]; }
function open(st, d, c) { if (d < 0) return true; const b = row(st, d)[c]; return b.hp <= 0; }
function reach(st, d, c) { if (open(st, d, c)) return false; if (d === 0) return true; return open(st, d - 1, c) || (c > 0 && open(st, d, c - 1)) || (c < COLS - 1 && open(st, d, c + 1)) || (st.rows[d + 1] && open(st, d + 1, c)); }
function target(st) { let best = null; for (let d = Math.max(0, st.depth - 3); d <= st.depth + 1; d++) for (let c = 0; c < COLS; c++) if (reach(st, d, c)) { const b = row(st, d)[c]; const sc = d * 1e6 - b.hp; if (!best || sc > best.sc) best = { d, c, sc }; } return best; }
function breakBlock(st, d, c, api, auto) { const b = row(st, d)[c]; b.hp = 0; st.blocks++; if (d > st.depth) { st.depth = d; if (d > st.best) st.best = d; for (const m of [100, 500, 1000]) if (d >= m) Hub.unlock('d' + m); }
  if (b.o >= 0) { const v = value(st, b.o, d); st.coins += v; st.life += v; st.found[b.o] = (st.found[b.o] || 0) + 1; if (b.o === 6) Hub.unlock('diamond');
    if (!auto && api.ui) { const x = X0 + c * BS + BS / 2, y = Y0 + (d - api.ui.cam) * BS + BS / 2; api.P.burst(x, y, ORE[b.o][2], 14, 120); api.P.text(x, y - 10, '+' + big(v), ORE[b.o][2]); Hub.sound.play('coin'); } }
  for (const k of Object.keys(st.rows)) if (+k < st.depth - 14) delete st.rows[k]; }
function hit(st, d, c, dmg, api, auto) { const b = row(st, d)[c]; b.hp -= dmg; if (b.hp <= 0) { breakBlock(st, d, c, api, auto); return true; } return false; }
// Khối đá có khối: mặt sáng trên-trái, bóng dưới-phải, lốm đốm cố định theo vị trí
function block(ctx, x, y, c, h) { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, BS - 3, BS - 3, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, BS - 3, 9, [7, 7, 2, 2]); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + BS - 9.5, BS - 3, 8, [2, 2, 7, 7]); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.13)'; for (let k = 0; k < 4; k++) { const q = (h * (k + 3) * 2654435761) >>> 0, px = 7 + (q % 34), py = 12 + ((q >>> 8) % 26); ctx.beginPath(); ctx.arc(x + px, y + py, 1.4 + (q >>> 16) % 2, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.12)'; const q = (h * 40503) >>> 0; ctx.beginPath(); ctx.arc(x + 8 + q % 30, y + 14 + (q >>> 6) % 22, 1.3, 0, 7); ctx.fill(); }
function gem(ctx, x, y, r, c) { ctx.fillStyle = 'rgba(20,14,35,.35)'; ctx.beginPath(); ctx.moveTo(x, y - r - 1.2); ctx.lineTo(x + r + 1.2, y); ctx.lineTo(x, y + r + 1.2); ctx.lineTo(x - r - 1.2, y); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x - r, y); ctx.lineTo(x, y); ctx.fill(); }
idle({
  W, H, wide: { top: 110, bot: 98, bg: 'top' }, version: 1,
  init: () => ({ seed: Math.floor(Math.random() * 1e9), rows: {}, depth: 0, best: 0, coins: 0, life: 0, pick: 0, drill: 0, luck: 0, bombs: 1, stars: 0, resets: 0, blocks: 0, found: {}, acc: 0 }),
  tick(st, dt, api) { const dps = drillDps(st); if (!dps) return; st.acc += dps * dt; let guard = 0;
    while (st.acc > 0 && guard++ < 400) { const t = target(st); if (!t) break; const b = row(st, t.d)[t.c]; const use = Math.min(st.acc, b.hp); st.acc -= use; if (hit(st, t.d, t.c, use, api, true)) continue; break; } if (guard >= 400) st.acc = 0; },
  frame(dt, st, ui) { const want = Math.max(-1, st.depth - 4); ui.cam = ui.cam == null ? want : ui.cam + (want - ui.cam) * Math.min(1, dt * 6); ui.shake = Math.max(0, (ui.shake || 0) - dt * 30); },
  score: (st) => st.best,
  offlineMsg: (st, secs, b) => (st.coins - b.coins > 0 || st.depth > b.depth ? T('Trong ', 'In ') + dur(secs) + T(' máy khoan đã đào thêm ', ' your drills dug ') + (st.depth - b.depth) + ' m\n' + T('và nhặt được ', 'and found ') + '🪙 ' + big(Math.max(0, st.coins - b.coins)) : ''),
  click(id, st, ui, api, x, y) {
    if (id.startsWith('tab')) { ui.tab = +id.slice(3); ui.bomb = false; Hub.sound.play('click'); return; }
    if (id === 'mine') { const d = Math.floor((y - Y0) / BS + ui.cam), c = Math.floor((x - X0) / BS); if (c < 0 || c >= COLS || d < 0) return;
      if (ui.bomb) { if (st.bombs < 1) return; st.bombs--; ui.bomb = false; ui.shake = 8; Hub.sound.play('explode'); for (let dd = -1; dd <= 1; dd++) for (let cc = -1; cc <= 1; cc++) { const r = d + dd, k = c + cc; if (r >= 0 && k >= 0 && k < COLS && !open(st, r, k)) breakBlock(st, r, k, api, false); } return; }
      if (!reach(st, d, c)) { if (!open(st, d, c)) { Hub.sound.tone(180, 0.04, 'square', 0.03); ui.no = { d, c, t: 0.3 }; } return; }
      const b = row(st, d)[c]; const dmg = pickDmg(st); const broke = hit(st, d, c, dmg, api, false);
      if (!broke) { Hub.sound.tone(260 + Math.random() * 80, 0.03, 'square', 0.04); api.P.burst(x, y, layerOf(d)[2], 3, 80); } else { Hub.sound.play(b.o >= 0 ? 'coin' : 'pop'); api.P.burst(x, y, layerOf(d)[2], 8, 110); }
      ui.hitAt = { d, c, t: 0.12 }; return; }
    if (id === 'bomb') { if (st.bombs < 1) return; ui.bomb = !ui.bomb; Hub.sound.play('click'); return; }
    if (id === 'buybomb') { const c = bombCost(st); if (st.coins < c) return; st.coins -= c; st.bombs++; Hub.sound.play('bonus'); return; }
    if (cost[id]) { const lv = st[id]; if (id === 'luck' && lv >= MAXLUCK) return; const c = cost[id](lv); if (st.coins < c) return; st.coins -= c; st[id]++; Hub.sound.play('unlock'); if (st.drill >= 25) Hub.unlock('drills'); return; }
    if (id === 'prestige') { if (starsFor(st) <= st.stars) return; ui.confirm = true; return; }
    if (id === 'no') { ui.confirm = false; return; }
    if (id === 'yes') { const s = starsFor(st); Object.assign(st, { seed: Math.floor(Math.random() * 1e9), rows: {}, depth: 0, coins: 0, pick: 0, drill: 0, luck: 0, bombs: 1, acc: 0, stars: s, resets: st.resets + 1 }); ui.confirm = false; ui.tab = 0; ui.cam = 0; Hub.sound.play('win'); Hub.unlock('star'); api.save(); }
  },
  key(c, st, ui, api) { if (c === 'Space' && ui.tab === 0) { const t = target(st); if (t) this.click('mine', st, ui, api, X0 + t.c * BS + BS / 2, Y0 + (t.d - ui.cam) * BS + BS / 2); } if (c === 'KeyB') this.click('bomb', st, ui, api); const t = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (t >= 0) this.click('tab' + t, st, ui, api); },
  draw(ctx, st, ui, api) {
    if (ui.cam == null) ui.cam = Math.max(-1, st.depth - 4);
    const L = layerOf(st.depth); ctx.fillStyle = '#2a2340'; ctx.fillRect(0, 0, W, H);
    // khu mỏ
    if (ui.tab === 0) {
      ctx.save(); if (ui.shake) ctx.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
      ctx.beginPath(); ctx.rect(0, Y0, W, VIEW * BS + 8); ctx.clip();
      const top = Math.floor(ui.cam);
      if (ui.cam < 1) { const sy = Y0 - ui.cam * BS - BS, sky = ctx.createLinearGradient(0, sy, 0, sy + BS); sky.addColorStop(0, '#9fd6ff'); sky.addColorStop(1, '#e9f7e1'); ctx.fillStyle = sky; ctx.fillRect(0, sy - BS * 2, W, BS * 3);
        ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 3; k++) { const cx = ((k * 137 + ui.t * 8) % (W + 80)) - 40, cy = sy + 12 + k * 7; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.arc(cx + 10, cy - 3, 10, 0, 7); ctx.arc(cx + 21, cy, 7, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#5fbf6a'; ctx.fillRect(0, sy + BS - 6, W, 6); ctx.fillStyle = '#7bd383'; for (let x = 4; x < W; x += 9) { ctx.beginPath(); ctx.moveTo(x, sy + BS - 5); ctx.lineTo(x + 3, sy + BS - 11 - (x % 4)); ctx.lineTo(x + 6, sy + BS - 5); ctx.fill(); } }
      for (let d = Math.max(0, top); d <= top + VIEW + 1; d++) { const y = Y0 + (d - ui.cam) * BS, lay = layerOf(d); ctx.fillStyle = lay[3]; ctx.fillRect(0, y, W, BS);
        if (d % 100 === 0 && d > 0) { text(ctx, '— ' + T(lay[0], lay[1]) + ' · ' + d + ' m —', W / 2, y + 4, 9.5, 'rgba(255,255,255,.7)', 'center', 800); }
        const r = row(st, d); for (let c = 0; c < COLS; c++) { const x = X0 + c * BS, b = r[c];
          if (b.hp <= 0) { ctx.fillStyle = 'rgba(20,14,35,.78)'; ctx.fillRect(x, y, BS, BS); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y, BS, 6); continue; }
          const seen = reach(st, d, c) || d <= st.depth + 1; block(ctx, x, y, b.hard ? '#5a5470' : lay[2], d * 31 + c * 17);
          if (b.o >= 0 && seen) { const oc = ORE[b.o][2]; for (let k = 0; k < 3; k++) { const a = k * 2.1 + d, rr = 5 + (k % 2) * 2, gx = x + BS / 2 + Math.cos(a) * 11, gy = y + BS / 2 + Math.sin(a) * 11; gem(ctx, gx, gy, rr, oc); }
            if (b.o >= 3) { ctx.globalAlpha = 0.35 + 0.3 * Math.sin(ui.t * 4 + c); ctx.fillStyle = '#fff'; ctx.beginPath(); const sx = x + BS / 2 + Math.cos(d) * 11, sy2 = y + BS / 2 + Math.sin(d) * 11 - 3; ctx.moveTo(sx, sy2 - 5); ctx.lineTo(sx + 1.4, sy2 - 1.4); ctx.lineTo(sx + 5, sy2); ctx.lineTo(sx + 1.4, sy2 + 1.4); ctx.lineTo(sx, sy2 + 5); ctx.lineTo(sx - 1.4, sy2 + 1.4); ctx.lineTo(sx - 5, sy2); ctx.lineTo(sx - 1.4, sy2 - 1.4); ctx.fill(); ctx.globalAlpha = 1; } }
          if (b.hard) { ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 7, y + 7, BS - 14, BS - 14, 4); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.35)'; for (const [qx, qy] of [[10, 10], [BS - 10, 10], [10, BS - 10], [BS - 10, BS - 10]]) { ctx.beginPath(); ctx.arc(x + qx, y + qy, 1.6, 0, 7); ctx.fill(); } }
          if (b.hp < b.max) { const f = 1 - b.hp / b.max; ctx.strokeStyle = 'rgba(20,14,35,.65)'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x + 10, y + 12); ctx.lineTo(x + 22, y + 22); ctx.lineTo(x + 18, y + 34); if (f > 0.4) { ctx.moveTo(x + 22, y + 22); ctx.lineTo(x + 38, y + 18); } if (f > 0.7) { ctx.moveTo(x + 22, y + 22); ctx.lineTo(x + 34, y + 40); ctx.moveTo(x + 18, y + 34); ctx.lineTo(x + 9, y + 40); } ctx.stroke(); }
          if (ui.no && ui.no.d === d && ui.no.c === c && ui.no.t > 0) { ctx.fillStyle = 'rgba(232,83,111,' + (ui.no.t * 1.5) + ')'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, BS - 3, BS - 3, 7); ctx.fill(); }
          if (ui.hitAt && ui.hitAt.d === d && ui.hitAt.c === c && ui.hitAt.t > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (ui.hitAt.t * 2.5) + ')'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, BS - 3, BS - 3, 7); ctx.fill(); } } }
      // ô có thể gõ: viền sáng nhấp nháy nhẹ để người mới biết chạm vào đâu
      if (st.depth < 6) { ctx.strokeStyle = 'rgba(255,241,180,' + (0.35 + 0.25 * Math.sin(ui.t * 5)) + ')'; ctx.lineWidth = 2; for (let d = Math.max(0, top); d <= top + VIEW; d++) for (let c = 0; c < COLS; c++) if (reach(st, d, c)) { ctx.beginPath(); ctx.roundRect(X0 + c * BS + 3, Y0 + (d - ui.cam) * BS + 3, BS - 6, BS - 6, 6); ctx.stroke(); } }
      // Bông thợ mỏ ở ô sâu nhất vừa đào
      const t = target(st); if (t) { const bx = X0 + t.c * BS + BS / 2, by = Y0 + (t.d - ui.cam) * BS - BS / 2 + 6; const hitk = ui.hitAt && ui.hitAt.t > 0 ? 0.2 : 0; bong(ctx, bx, by + 8, 13, { sq: hitk }); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(bx, by - 2, 10, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(bx, by - 6, 2.5, 0, 7); ctx.fill(); }
      if (ui.bomb) { ctx.fillStyle = 'rgba(232,83,111,.12)'; ctx.fillRect(0, Y0, W, VIEW * BS); }
      ctx.restore();
      api.btn('mine', 0, Y0, W, VIEW * BS, '', { hidden: true });
      if (ui.hitAt) ui.hitAt.t -= 1 / 60; if (ui.no) ui.no.t -= 1 / 60;
      // thanh dưới
      const yb = Y0 + VIEW * BS + 10;
      api.btn('bomb', 8, yb, 110, 44, '💣 ' + st.bombs + (ui.bomb ? T('\nchọn ô…', '\npick a block…') : T('\nBom (B)', '\nBomb (B)')), { bg: ui.bomb ? '#e8536f' : '#4a3d70', size: 13, disabled: st.bombs < 1 && !ui.bomb });
      api.btn('buybomb', 124, yb, 98, 44, T('+1 bom\n', '+1 bomb\n') + '🪙' + big(bombCost(st)), { bg: st.coins >= bombCost(st) ? '#6c58bf' : '#4a4560', size: 12 });
      text(ctx, T('⛏️ ', '⛏️ ') + big(pickDmg(st)) + T('/nhát', '/hit'), 232, yb + 18, 11.5, '#e6def5', 'left', 800); text(ctx, '⚙️ ' + (drillDps(st) ? big(drillDps(st) * 10) / 10 + '/s' : '—'), 232, yb + 36, 11.5, '#e6def5', 'left', 800);
      text(ctx, Hub.isTouch ? T('Chạm khối đá cạnh ô đã đào để gõ', 'Tap a block next to the tunnel to hit it') : T('Bấm khối đá cạnh ô đã đào · Space gõ ô sâu nhất', 'Click a block next to the tunnel · Space hits the deepest one'), W / 2, H - 10, 10.5, '#a99be0', 'center', 700);
    }
    // đầu trang
    panel(ctx, 8, 8, W - 16, 58, 16, '#fff'); bong(ctx, 36, 39, 15); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(36, 30, 11, Math.PI, 0); ctx.fill();
    text(ctx, '🪙 ' + big(st.coins), 60, 34, 19, '#352d5c', 'left', 900); text(ctx, T(L[0], L[1]) + (st.stars ? '  ·  ⭐ ' + st.stars : ''), 60, 54, 11.5, '#8a83a8', 'left', 800);
    text(ctx, st.depth + ' m', W - 20, 34, 19, '#6c58bf', 'right', 900); text(ctx, T('Sâu nhất ', 'Best ') + st.best + ' m', W - 20, 54, 10.5, '#8a83a8', 'right', 800);
    [T('⛏️ Mỏ', '⛏️ Mine'), T('🛠️ Nâng cấp', '🛠️ Upgrades'), T('⭐ Đá sao', '⭐ Stars')].forEach((l, i) => api.btn('tab' + i, 8 + i * 116, 72, 112, 34, l, { bg: ui.tab === i ? '#7b68c8' : '#3d3558', fg: '#fff', size: 12.5 }));
    if (ui.tab === 1) {
      const rows = [['pick', '⛏️', T('Cuốc', 'Pickaxe'), T('Sát thương mỗi nhát: ', 'Damage per hit: ') + big(pickDmg(st)), null], ['drill', '⚙️', T('Máy khoan', 'Drills'), T('Tự đào ', 'Auto-digs ') + (Math.round(drillDps(st) * 10) / 10) + T('/giây, cả khi vắng mặt', '/s, even while away'), null], ['luck', '🍀', T('Đèn dò quặng', 'Ore lamp'), T('Quặng xuất hiện nhiều và quý hơn', 'More and rarer ore'), MAXLUCK]];
      rows.forEach(([k, ic, n, d, max], j) => { const y = 116 + j * 74, lv = st[k], mx = max && lv >= max, c = cost[k](lv); panel(ctx, 8, y, W - 16, 66, 14, '#3d3558'); text(ctx, ic, 34, y + 42, 24, '#000', 'center', 400);
        text(ctx, n + '  · ' + T('cấp ', 'lv ') + lv + (max ? '/' + max : ''), 60, y + 27, 13.5, '#fff', 'left', 900); text(ctx, d, 60, y + 48, 10.5, '#b8afd8', 'left', 700);
        api.btn(k, W - 104, y + 14, 90, 38, mx ? T('Tối đa', 'Max') : '🪙' + big(c), { bg: !mx && st.coins >= c ? '#3fb47a' : '#5a5274', size: 12.5, disabled: mx }); });
      const y = 116 + 3 * 74; panel(ctx, 8, y, W - 16, 196, 14, '#3d3558'); text(ctx, T('Bộ sưu tập quặng', 'Ore collection'), 20, y + 26, 13, '#fff', 'left', 900);
      ORE.forEach((o, i) => { const x = 20 + (i % 4) * 82, yy = y + 46 + Math.floor(i / 4) * 70, n = st.found[i] || 0; gem(ctx, x + 14, yy + 12, 12, n ? o[2] : '#5a5274');
        text(ctx, n ? T(o[0], o[1]) : '???', x + 34, yy + 10, 11, n ? '#fff' : '#8a83a8', 'left', 800); text(ctx, n ? '×' + big(n) : o[4] + ' m+', x + 34, yy + 26, 10, '#b8afd8', 'left', 700); });
      text(ctx, T('Khối đã phá: ', 'Blocks broken: ') + big(st.blocks), 20, y + 184, 11, '#b8afd8', 'left', 700);
    }
    if (ui.tab === 2) { const s = starsFor(st), gain = s - st.stars; panel(ctx, 20, 130, W - 40, 300, 18, '#3d3558');
      text(ctx, '⭐', W / 2, 190, 44, '#000', 'center', 400); text(ctx, T('Đá sao: ', 'Star stones: ') + st.stars, W / 2, 232, 17, '#fff', 'center', 900);
      text(ctx, T('Mỗi viên: +15% sát thương, khoan và giá quặng', 'Each: +15% damage, drilling and ore value'), W / 2, 256, 11.5, '#b8afd8', 'center', 700);
      text(ctx, T('Độ sâu kỷ lục ', 'Record depth ') + st.best + ' m → ' + s + ' ⭐', W / 2, 288, 13, '#e6def5', 'center', 800);
      text(ctx, gain > 0 ? T('Lên mặt đất ngay để nhận +', 'Return to the surface for +') + gain + ' ⭐' : T('Đào sâu hơn kỷ lục để có thêm đá sao', 'Dig past your record for more stars'), W / 2, 320, 13, gain > 0 ? '#8fe07a' : '#8a83a8', 'center', 900);
      text(ctx, T('(Mỏ mới, xu và nâng cấp trở về ban đầu)', '(New mine; coins and upgrades reset)'), W / 2, 342, 10.5, '#8a83a8', 'center', 700);
      api.btn('prestige', W / 2 - 100, 366, 200, 44, T('Lên mặt đất ⭐', 'Back to surface ⭐'), { bg: gain > 0 ? '#f2c14e' : '#5a5274', fg: '#352d5c', disabled: gain < 1 });
      if (ui.confirm) { ctx.fillStyle = 'rgba(20,14,35,.6)'; ctx.fillRect(0, 0, W, H); panel(ctx, 30, 220, W - 60, 160, 18, '#fff'); text(ctx, T('Nhận +', 'Take +') + gain + ' ⭐?', W / 2, 266, 18, '#352d5c', 'center', 900); text(ctx, T('Bạn sẽ bắt đầu một mỏ mới.', 'You will start a new mine.'), W / 2, 292, 12, '#655e85', 'center', 700);
        api.btn('no', 50, 318, 120, 42, T('Thôi', 'Cancel'), { bg: '#ece6fb', fg: '#6c58bf' }); api.btn('yes', W - 170, 318, 120, 42, T('Đồng ý', 'Confirm'), { bg: '#3fb47a' }); } }
  }
});
