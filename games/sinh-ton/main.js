// Bông Sinh Tồn – di chuyển né bầy quái, Bông tự bắn. Nhặt ngọc kinh nghiệm để lên cấp và chọn sức mạnh mới. Trụ đủ 5 phút để thắng!
import { arcade, Hub, T, text, panel, rand, pick, clamp, bong } from './arcade.js';
const W = 360, H = 600, WIN_T = 300, MAXE = 140;
const UPS = [
  ['rate', '⚡', 'Bắn nhanh', 'Rapid fire', 'Tốc độ bắn +25%', 'Fire rate +25%'],
  ['dmg', '💥', 'Đạn mạnh', 'Heavy shot', 'Sát thương +35%', 'Damage +35%'],
  ['multi', '🔱', 'Đạn chùm', 'Spread', 'Thêm 1 viên mỗi loạt', '+1 bullet per volley'],
  ['speed', '👟', 'Chân nhanh', 'Swift feet', 'Tốc độ chạy +15%', 'Move speed +15%'],
  ['magnet', '🧲', 'Nam châm', 'Magnet', 'Hút ngọc xa hơn', 'Pick up gems from further'],
  ['orbit', '🍃', 'Lá xoay', 'Leaf orbit', 'Thêm 1 chiếc lá bảo vệ xoay quanh', '+1 guardian leaf'],
  ['heal', '💖', 'Hồi sức', 'Recover', '+1 máu tối đa và hồi đầy', '+1 max HP and full heal'],
  ['pierce', '🎯', 'Xuyên thấu', 'Pierce', 'Đạn xuyên thêm 1 quái', 'Bullets pierce 1 more'],
];
const KINDS = [{ r: 11, hp: 3, sp: 52, c: '#a17be8', xp: 1 }, { r: 9, hp: 2, sp: 86, c: '#f29c3c', xp: 1 }, { r: 17, hp: 14, sp: 34, c: '#4a8fe0', xp: 4 }, { r: 26, hp: 70, sp: 30, c: '#e8536f', xp: 15 }];
function spawn(g) { const a = rand(0, 6.283), d = 380, t = g.t, k = t > 200 && Math.random() < 0.02 ? 3 : t > 60 && Math.random() < 0.15 ? 2 : t > 25 && Math.random() < 0.35 ? 1 : 0, K = KINDS[k], hpM = 1 + t / 70;
  g.en.push({ x: g.px + Math.cos(a) * d, y: g.py + Math.sin(a) * d, k, r: K.r, hp: K.hp * hpM, max: K.hp * hpM, sp: K.sp * (1 + t / 600), hit: 0 }); }
function choices(g) { const pool = UPS.filter((u) => !(u[0] === 'orbit' && g.st.orbit >= 5) && !(u[0] === 'multi' && g.st.multi >= 6)); const out = []; while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); return out; }
function take(g, u, api) { const s = g.st; if (u === 'rate') s.rate *= 1.25; if (u === 'dmg') s.dmg *= 1.35; if (u === 'multi') s.multi++; if (u === 'speed') s.speed *= 1.15; if (u === 'magnet') s.mag += 40; if (u === 'orbit') s.orbit++; if (u === 'heal') { s.maxHp++; g.hp = s.maxHp; } if (u === 'pierce') s.pierce++;
  g.pick = null; Hub.sound.play('bonus'); api.P.burst(W / 2, H / 2, '#f2c14e', 16, 160, 100); }
arcade({
  W, H,
  perks: [['hp', '❤️', 'Thêm tim', 'Extra heart', '+1 tim khi bắt đầu', '+1 starting heart', 3, 60], ['dmg', '💥', 'Sức mạnh', 'Power', '+10% sát thương', '+10% damage', 5, 40], ['xp', '📘', 'Học nhanh', 'Fast learner', '+10% kinh nghiệm', '+10% XP', 5, 50], ['mag', '🧲', 'Hút ngọc', 'Gem pull', 'Hút ngọc xa hơn', 'Wider gem pickup', 3, 30], ['leaf', '🍃', 'Lá hộ mệnh', 'Guardian leaf', 'Bắt đầu với 1 lá xoay', 'Start with a guardian leaf', 1, 300]],
  coins: (score) => score / 4,
  sub: () => T('Kéo để di chuyển (hoặc W A S D) · Bông tự bắn', 'Drag to move (or W A S D) · Bông fires by itself'),
  init: (mode, api) => ({ px: 0, py: 0, t: 0, en: [], bu: [], gems: [], hp: 5 + api.perk('hp'), xpm: 1 + api.perk('xp') * 0.1, inv: 0, xp: 0, need: 5, lv: 1, kills: 0, fire: 0, spawnT: 0, st: { rate: 2.2, dmg: 1 + api.perk('dmg') * 0.1, multi: 1, speed: 120, mag: 50 + api.perk('mag') * 15, orbit: api.perk('leaf'), pierce: 0, maxHp: 5 + api.perk('hp') }, pick: null, joy: null, face: 1, boss: false }),
  down(x, y, g, api) { if (g.pick) { const i = Math.floor((y - 200) / 92); if (x > 30 && x < W - 30 && i >= 0 && i < g.pick.length) take(g, g.pick[i][0], api); return; } g.joy = { x0: x, y0: y, x, y }; },
  move(x, y, d, g) { if (d && g.joy) { g.joy.x = x; g.joy.y = y; } },
  up(x, y, g) { g.joy = null; },
  key(c, g, api) { if (g.pick) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (i >= 0 && g.pick[i]) take(g, g.pick[i][0], api); } },
  update(dt, g, api) {
    if (g.pick) return; g.t += dt; const s = g.st, held = api.held;
    // di chuyển
    let mx = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0), my = (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) - (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0);
    if (g.joy) { const dx = g.joy.x - g.joy.x0, dy = g.joy.y - g.joy.y0, l = Math.hypot(dx, dy); if (l > 6) { mx = dx / Math.max(l, 40); my = dy / Math.max(l, 40); } }
    const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; } g.px += mx * s.speed * dt; g.py += my * s.speed * dt; if (mx) g.face = Math.sign(mx);
    // sinh quái
    g.spawnT -= dt; const rate = 0.9 + g.t / 22; while (g.spawnT <= 0) { g.spawnT += 1 / rate; if (g.en.length < MAXE) spawn(g); }
    if (!g.boss && g.t > 240) { g.boss = true; const a = rand(0, 6.28); g.en.push({ x: g.px + Math.cos(a) * 360, y: g.py + Math.sin(a) * 360, k: 3, r: 40, hp: 900, max: 900, sp: 40, hit: 0, boss: true }); Hub.toast(T('👑 Vua Quái xuất hiện!', '👑 The Monster King appears!')); }
    // bắn
    g.fire -= dt; if (g.fire <= 0 && g.en.length) { g.fire = 1 / s.rate; let best = null, bd = 1e9; for (const e of g.en) { const d = (e.x - g.px) ** 2 + (e.y - g.py) ** 2; if (d < bd) { bd = d; best = e; } }
      if (bd < 330 * 330) { const a0 = Math.atan2(best.y - g.py, best.x - g.px); for (let k = 0; k < s.multi; k++) { const a = a0 + (k - (s.multi - 1) / 2) * 0.16; g.bu.push({ x: g.px, y: g.py, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, life: 0.9, pierce: s.pierce, hitSet: [] }); } Hub.sound.tone(720, 0.025, 'square', 0.025); } }
    for (const b of g.bu) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
    // lá xoay
    const orbs = []; for (let k = 0; k < s.orbit; k++) { const a = g.t * 3 + k * 6.283 / s.orbit; orbs.push([g.px + Math.cos(a) * 52, g.py + Math.sin(a) * 52]); }
    // quái
    for (const e of g.en) { const dx = g.px - e.x, dy = g.py - e.y, l = Math.hypot(dx, dy) || 1; e.x += dx / l * e.sp * dt; e.y += dy / l * e.sp * dt; e.hit = Math.max(0, e.hit - dt);
      for (const b of g.bu) { if (b.life <= 0 || b.hitSet.includes(e)) continue; if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < (e.r + 5) ** 2) { e.hp -= s.dmg; e.hit = 0.08; b.hitSet.push(e); if (b.pierce-- <= 0) b.life = 0; } }
      for (const [ox, oy] of orbs) if ((ox - e.x) ** 2 + (oy - e.y) ** 2 < (e.r + 10) ** 2 && e.hit <= 0) { e.hp -= s.dmg * 1.5; e.hit = 0.25; const k = 14 / l; e.x -= dx * k; e.y -= dy * k; }
      if (l < e.r + 14 && g.inv <= 0) { g.hp--; g.inv = 1; api.shake(6); Hub.vibrate(50); Hub.sound.play('error'); if (g.hp <= 0) return end(g, api, false); } }
    g.inv = Math.max(0, g.inv - dt);
    // tách quái chồng nhau (nhẹ)
    for (let i = 0; i < g.en.length; i += 2) { const a = g.en[i], b = g.en[(i + 7) % g.en.length]; if (a === b) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d > 0 && d < m) { const k = (m - d) / d * 0.5; a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k; } }
    const alive = []; for (const e of g.en) { if (e.hp > 0) { alive.push(e); continue; } g.kills++; api.P.burst(e.x - g.px + W / 2, e.y - g.py + H / 2, KINDS[e.k].c, e.boss ? 30 : 5, 100, 0); g.gems.push({ x: e.x, y: e.y, v: e.boss ? 40 : KINDS[e.k].xp }); if (e.boss) { Hub.unlock('king'); Hub.sound.play('win'); } }
    g.en = alive; g.bu = g.bu.filter((b) => b.life > 0);
    // ngọc
    for (const m of g.gems) { const dx = g.px - m.x, dy = g.py - m.y, d = Math.hypot(dx, dy); if (d < s.mag) { m.x += dx / d * 300 * dt; m.y += dy / d * 300 * dt; } if (d < 14) { m.got = true; g.xp += m.v * g.xpm; Hub.sound.tone(900 + Math.random() * 200, 0.03, 'sine', 0.04); } }
    g.gems = g.gems.filter((m) => !m.got && Math.abs(m.x - g.px) < 900 && Math.abs(m.y - g.py) < 900);
    if (g.xp >= g.need) { g.xp -= g.need; g.lv++; g.need = Math.round(5 + g.lv * 3.2); g.pick = choices(g); Hub.sound.play('unlock'); if (g.lv >= 15) Hub.unlock('lv15'); }
    if (g.t >= WIN_T) end(g, api, true);
  },
  draw(ctx, g, api) {
    const cx = g.px - W / 2, cy = g.py - H / 2;
    ctx.fillStyle = '#e8f4df'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d6ebc8'; const gs = 60; for (let x = -((cx % gs) + gs) % gs; x < W; x += gs) for (let y = -((cy % gs) + gs) % gs; y < H; y += gs) { const k = Math.floor((x + cx) / gs) * 7 + Math.floor((y + cy) / gs) * 13; if (((k % 5) + 5) % 5 === 0) { ctx.beginPath(); ctx.arc(x + 20, y + 30, 4, 0, 7); ctx.fill(); } }
    for (const m of g.gems) { const x = m.x - cx, y = m.y - cy; if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue; ctx.fillStyle = m.v > 3 ? '#f2c14e' : '#5ad8d0'; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 5, y); ctx.fill(); }
    for (const e of g.en) { const x = e.x - cx, y = e.y - cy; if (x < -50 || y < -50 || x > W + 50 || y > H + 50) continue;
      ctx.fillStyle = e.hit > 0 ? '#fff' : KINDS[e.k].c; ctx.beginPath(); ctx.arc(x, y, e.r, 0, 7); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - e.r * 0.3, y - e.r * 0.15, e.r * 0.14, 0, 7); ctx.arc(x + e.r * 0.3, y - e.r * 0.15, e.r * 0.14, 0, 7); ctx.fill();
      if (e.boss) { text(ctx, '👑', x, y - e.r - 4, 22, '#000', 'center', 400); ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 30, y + e.r + 6, 60, 5); ctx.fillStyle = '#e8536f'; ctx.fillRect(x - 30, y + e.r + 6, 60 * e.hp / e.max, 5); } }
    ctx.fillStyle = '#6c58bf'; for (const b of g.bu) { ctx.beginPath(); ctx.arc(b.x - cx, b.y - cy, 4, 0, 7); ctx.fill(); }
    for (let k = 0; k < g.st.orbit; k++) { const a = g.t * 3 + k * 6.283 / g.st.orbit; ctx.save(); ctx.translate(W / 2 + Math.cos(a) * 52, H / 2 + Math.sin(a) * 52); ctx.rotate(a); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 6, 0, 0, 7); ctx.fill(); ctx.restore(); }
    if (!(g.inv > 0 && Math.floor(g.inv * 12) % 2)) bong(ctx, W / 2, H / 2, 15, { look: g.face });
    if (g.joy) { ctx.strokeStyle = 'rgba(108,88,191,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(g.joy.x0, g.joy.y0, 40, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(108,88,191,.35)'; const dx = g.joy.x - g.joy.x0, dy = g.joy.y - g.joy.y0, l = Math.hypot(dx, dy), k = l > 40 ? 40 / l : 1; ctx.beginPath(); ctx.arc(g.joy.x0 + dx * k, g.joy.y0 + dy * k, 16, 0, 7); ctx.fill(); }
    // HUD
    ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.fillRect(0, 0, W, 6); ctx.fillStyle = '#5ad8d0'; ctx.fillRect(0, 0, W * g.xp / g.need, 6);
    text(ctx, '❤'.repeat(Math.min(12, Math.max(0, g.hp))) + '♡'.repeat(Math.min(12, Math.max(0, g.st.maxHp - g.hp))), 10, 26, 15, '#e8536f', 'left', 400);
    const left = Math.max(0, WIN_T - g.t); text(ctx, Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), W / 2, 28, 18, '#352d5c', 'center', 900);
    text(ctx, T('Cấp ', 'Lv ') + g.lv + ' · ☠ ' + g.kills, W - 10, 26, 13, '#352d5c', 'right', 800);
    if (g.pick) { ctx.fillStyle = 'rgba(53,45,92,.55)'; ctx.fillRect(0, 0, W, H); text(ctx, T('Lên cấp! Chọn một sức mạnh', 'Level up! Choose a power'), W / 2, 170, 19, '#fff', 'center', 900);
      g.pick.forEach((u, i) => { const y = 200 + i * 92; panel(ctx, 30, y, W - 60, 80, 16, '#fff'); text(ctx, u[1], 70, y + 50, 30, '#000', 'center', 400); text(ctx, T(u[2], u[3]), 105, y + 34, 17, '#352d5c', 'left', 900); text(ctx, T(u[4], u[5]), 105, y + 58, 12.5, '#655e85', 'left', 700); text(ctx, String(i + 1), W - 48, y + 46, 13, '#b5aed0', 'center', 900); }); }
  }
});
function end(g, api, won) { if (won) Hub.unlock('survive'); if (g.kills >= 500) Hub.unlock('k500'); api.end(g.kills, { won, title: won ? T('Bạn đã sống sót 5 phút! 🎉', 'You survived 5 minutes! 🎉') : T('Bông đã gục ngã', 'Bông is down'), lines: [T('Trụ được ', 'Survived ') + Math.floor(g.t) + T(' giây · cấp ', ' s · level ') + g.lv], format: (v) => v + T(' quái', ' kills') }); }
