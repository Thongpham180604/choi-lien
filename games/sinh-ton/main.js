// Bông Sinh Tồn – di chuyển né bầy quái, Bông tự bắn. Nhặt ngọc kinh nghiệm để lên cấp, chọn vũ khí/sức mạnh mới. Trụ đủ 5 phút để thắng – rồi ở lại vô tận để kiếm thêm xu!
import { arcade, Hub, T, text, panel, rand, pick, clamp, bong } from './arcade.js';
import { baked, vignette, icon } from './kit.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
var VIG = null; // viền tối + ánh nắng giữa sân, vẽ sẵn
function relay() { VIG = null; } // [w20] sân co giãn
let W = 360, H = 600; const WIN_T = 300, MAXE = 150;
// [id, biểu tượng, tên vi, tên en, mô tả vi, mô tả en, cấp tối đa, loại: 'w' vũ khí / 's' chỉ số]
const UPS = [
  ['rate', '⚡', 'Bắn nhanh', 'Rapid fire', 'Tốc độ bắn +25%', 'Fire rate +25%', 6, 's'],
  ['dmg', '💥', 'Đạn mạnh', 'Heavy shot', 'Sát thương mọi vũ khí +30%', 'All damage +30%', 6, 's'],
  ['multi', '🔱', 'Đạn chùm', 'Spread', 'Thêm 1 viên mỗi loạt', '+1 bullet per volley', 5, 's'],
  ['speed', '👟', 'Chân nhanh', 'Swift feet', 'Tốc độ chạy +12%', 'Move speed +12%', 4, 's'],
  ['magnet', '🧲', 'Nam châm', 'Magnet', 'Hút ngọc xa hơn', 'Pick up gems from further', 4, 's'],
  ['pierce', '🎯', 'Xuyên thấu', 'Pierce', 'Đạn xuyên thêm 1 quái', 'Bullets pierce 1 more', 4, 's'],
  ['heal', '💖', 'Hồi sức', 'Recover', '+1 tim tối đa và hồi đầy', '+1 max heart and full heal', 4, 's'],
  ['orbit', '🍃', 'Lá xoay', 'Leaf orbit', 'Thêm 1 lá bảo vệ xoay quanh', '+1 guardian leaf', 5, 'w'],
  ['zap', '🌩️', 'Sét xích', 'Chain bolt', 'Sét đánh quái gần rồi lan sang con khác', 'Lightning that jumps between foes', 5, 'w'],
  ['aura', '🌀', 'Vòng gai', 'Thorn ring', 'Gây sát thương liên tục quanh Bông', 'Constantly hurts foes nearby', 5, 'w'],
  ['bomb', '🌰', 'Hạt nổ', 'Seed bomb', 'Ném hạt nổ tung vào bầy quái', 'Lob seeds that burst in crowds', 5, 'w'],
];
const UP = Object.fromEntries(UPS.map((u) => [u[0], u]));
// quái: slime, dơi, bọ giáp, gã khổng lồ, kẻ phun độc
const KINDS = [{ r: 11, hp: 3, sp: 52, c: '#a17be8', d: '#7d58c9', xp: 1 }, { r: 9, hp: 2, sp: 88, c: '#f29c3c', d: '#d1761c', xp: 1 }, { r: 16, hp: 14, sp: 36, c: '#4a8fe0', d: '#2f6dbd', xp: 4 }, { r: 25, hp: 70, sp: 30, c: '#e8536f', d: '#c23655', xp: 15 }, { r: 12, hp: 8, sp: 40, c: '#56b870', d: '#38904f', xp: 3 }];
const lvOf = (g, id) => g.lv2[id] || 0;
function addEnemy(g, k, x, y, o = {}) { const K = KINDS[k], t = g.t, hpM = (1 + t / 70) * (t > WIN_T ? 1 + (t - WIN_T) / 60 : 1) * (o.elite ? 7 : 1);
  g.en.push({ x, y, k, r: K.r * (o.elite ? 1.35 : 1), hp: K.hp * hpM * (g.k > 1 ? 1 + (g.k - 1) * 0.6 : g.k), max: K.hp * hpM * (g.k > 1 ? 1 + (g.k - 1) * 0.6 : g.k), sp: K.sp * (1 + Math.min(t, 480) / 600) * (o.elite ? 0.85 : 1), hit: 0, ph: Math.random() * 6, elite: !!o.elite, cd: rand(1, 3) }); }
function spawn(g) { const a = rand(0, 6.283), d = Math.max(380, Math.hypot(W, H) / 2 + 30), t = g.t, r = Math.random();
  const k = t > 200 && r < 0.03 ? 3 : t > 90 && r < 0.11 ? 4 : t > 60 && r < 0.24 ? 2 : t > 25 && r < 0.5 ? 1 : 0;
  addEnemy(g, k, g.px + Math.cos(a) * d, g.py + Math.sin(a) * d, { elite: t > 40 && Math.random() < 0.006 + t / 60000 }); }
function choices(g) { const own = UPS.filter((u) => u[7] === 'w' && lvOf(g, u[0]) > 0).length;
  const pool = UPS.filter((u) => lvOf(g, u[0]) < u[6] && !(u[7] === 'w' && !lvOf(g, u[0]) && own >= 3)); const out = [];
  // luôn ưu tiên có ít nhất 1 vũ khí trong lựa chọn để mỗi lần lên cấp đều có cảm giác mới
  const wp = pool.filter((u) => u[7] === 'w'); if (wp.length && Math.random() < 0.7) out.push(wp.splice(Math.floor(Math.random() * wp.length), 1)[0]);
  const rest = pool.filter((u) => !out.includes(u)); while (out.length < 3 && rest.length) out.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
  if (!out.length) out.push(['coin', '🪙', 'Túi xu', 'Coin pouch', '+5 điểm thưởng', '+5 bonus points', 99, 's']);
  return out; }
function take(g, u, api) { if (u === 'finish') { g.pick = null; return end(g, api); } if (u === 'endless') { g.pick = null; Hub.sound.play('bonus'); return; } const s = g.st; g.lv2[u] = (g.lv2[u] || 0) + 1;
  if (u === 'rate') s.rate *= 1.25; if (u === 'dmg') s.dmg *= 1.3; if (u === 'multi') s.multi++; if (u === 'speed') s.speed *= 1.12; if (u === 'magnet') s.mag += 40; if (u === 'orbit') s.orbit++; if (u === 'heal') { s.maxHp++; g.hp = s.maxHp; } if (u === 'pierce') s.pierce++; if (u === 'coin') g.bonus += 5;
  g.pick = null; g.pickT = 0; Hub.sound.play('bonus'); api.P.burst(W / 2, H / 2, '#f2c14e', 16, 160, 100); }
const hurt = (g, e, dmg, api, num) => { e.hp -= dmg; e.hit = 0.08; if (num) api.P.text(e.x - g.px + W / 2, e.y - g.py + H / 2 - e.r, String(Math.max(1, Math.round(dmg))), '#c23655'); };
arcade({
  modes: DIFF, defMode: 'default',
  fluid: { minH: 460, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H,
  perks: [['hp', '❤️', 'Thêm tim', 'Extra heart', '+1 tim khi bắt đầu', '+1 starting heart', 3, 60], ['dmg', '💥', 'Sức mạnh', 'Power', '+10% sát thương', '+10% damage', 5, 40], ['xp', '📘', 'Học nhanh', 'Fast learner', '+10% kinh nghiệm', '+10% XP', 5, 50], ['mag', '🧲', 'Hút ngọc', 'Gem pull', 'Hút ngọc xa hơn', 'Wider gem pickup', 3, 30], ['leaf', '🍃', 'Lá hộ mệnh', 'Guardian leaf', 'Bắt đầu với 1 lá xoay', 'Start with a guardian leaf', 1, 300]],
  coins: (score, g) => score / 4 + (g && g.t > WIN_T ? 40 : 0),
  bestFmt: (v) => v + T(' quái', ' kills'),
  sub: () => T('Kéo để di chuyển (hoặc W A S D) · Bông tự bắn · trụ 5 phút rồi ở lại vô tận', 'Drag to move (or W A S D) · Bông fires by itself · survive 5 min, then go endless'),
  init: (mode, api) => ({ k: DK[mode] || 1, dk: mode, px: 0, py: 0, t: 0, en: [], bu: [], gems: [], spit: [], fx: [], hp: 5 + api.perk('hp') + (mode === 'easy' ? 2 : mode === 'expert' ? -2 : 0), xpm: 1 + api.perk('xp') * 0.1, inv: 0, xp: 0, need: 5, lv: 1, kills: 0, fire: 0, spawnT: 0, bonus: 0, hurtT: 0,
    st: { rate: 2.2, dmg: 1 + api.perk('dmg') * 0.1, multi: 1, speed: 120, mag: 50 + api.perk('mag') * 15, orbit: api.perk('leaf'), pierce: 0, maxHp: 5 + api.perk('hp') + (mode === 'easy' ? 2 : mode === 'expert' ? -2 : 0) }, lv2: { orbit: api.perk('leaf') }, cd: { zap: 0, aura: 0, bomb: 0 },
    pick: null, pickT: 0, joy: null, face: 1, boss: false, won: false, waves: [90, 180, 270] }),
  down(x, y, g, api) { if (g.pick) { if (g.pickT < 0.25) return; const i = Math.floor((y - 200) / 92); if (x > 30 && x < W - 30 && i >= 0 && i < g.pick.length && y - 200 - i * 92 < 80) take(g, g.pick[i][0], api); return; } g.joy = { x0: x, y0: y, x, y }; },
  move(x, y, d, g) { if (d && g.joy) { g.joy.x = x; g.joy.y = y; } },
  up(x, y, g) { g.joy = null; },
  key(c, g, api) { if (g.pick) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (i >= 0 && g.pick[i]) take(g, g.pick[i][0], api); } },
  update(dt, g, api) {
    for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < f.life);
    if (g.pick) { g.pickT += dt; return; } g.t += dt; g.hurtT = Math.max(0, g.hurtT - dt); const s = g.st, held = api.held, dm = s.dmg;
    // di chuyển
    let mx = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0), my = (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) - (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0);
    if (g.joy) { const dx = g.joy.x - g.joy.x0, dy = g.joy.y - g.joy.y0, l = Math.hypot(dx, dy); if (l > 6) { mx = dx / Math.max(l, 40); my = dy / Math.max(l, 40); } }
    const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; } g.px += mx * s.speed * dt; g.py += my * s.speed * dt; if (mx) g.face = Math.sign(mx); g.moving = ml > 0.1;
    // sinh quái + đợt vây
    g.spawnT -= dt; const rate = (0.9 + Math.min(g.t, 420) / 22) * g.k; while (g.spawnT <= 0) { g.spawnT += 1 / rate; if (g.en.length < MAXE) spawn(g); }
    if (g.waves.length && g.t >= g.waves[0]) { g.waves.shift(); const n = 26; for (let k = 0; k < n; k++) { const a = k / n * 6.283; addEnemy(g, g.t > 200 ? 1 : 0, g.px + Math.cos(a) * 330, g.py + Math.sin(a) * 330); } Hub.toast(T('⚠️ Bầy quái bao vây!', '⚠️ Surrounded!')); Hub.sound.play('error'); }
    if (!g.boss && g.t > 240 / Math.sqrt(g.k)) { g.boss = true; const a = rand(0, 6.28); g.en.push({ x: g.px + Math.cos(a) * 360, y: g.py + Math.sin(a) * 360, k: 3, r: 40, hp: 900, max: 900, sp: 40, hit: 0, ph: 0, boss: true, cd: 3 }); Hub.toast(T('👑 Vua Quái xuất hiện!', '👑 The Monster King appears!')); api.shake(8); }
    // bắn
    g.fire -= dt; if (g.fire <= 0 && g.en.length) { g.fire = 1 / s.rate; let best = null, bd = 1e9; for (const e of g.en) { const d = (e.x - g.px) ** 2 + (e.y - g.py) ** 2; if (d < bd) { bd = d; best = e; } }
      if (bd < 330 * 330) { const a0 = Math.atan2(best.y - g.py, best.x - g.px); for (let k = 0; k < s.multi; k++) { const a = a0 + (k - (s.multi - 1) / 2) * 0.16; g.bu.push({ x: g.px, y: g.py, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, life: 0.9, pierce: s.pierce, hitSet: [] }); } Hub.sound.tone(720, 0.025, 'square', 0.025); } }
    for (const b of g.bu) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
    // sét xích
    const zl = lvOf(g, 'zap'); if (zl && (g.cd.zap -= dt) <= 0 && g.en.length) { g.cd.zap = 2.2 - zl * 0.25; let cur = { x: g.px, y: g.py }; const hitL = [], pts = [[W / 2, H / 2]];
      for (let j = 0; j < 2 + zl; j++) { let nb = null, nd = (j ? 130 : 260) ** 2; for (const e of g.en) { if (hitL.includes(e)) continue; const d = (e.x - cur.x) ** 2 + (e.y - cur.y) ** 2; if (d < nd) { nd = d; nb = e; } } if (!nb) break; hitL.push(nb); hurt(g, nb, 4 * dm, api, true); pts.push([nb.x - g.px + W / 2, nb.y - g.py + H / 2]); cur = nb; }
      if (hitL.length) { g.fx.push({ k: 'zap', pts, t: 0, life: 0.18 }); Hub.sound.tone(1400, 0.06, 'sawtooth', 0.03); } }
    // vòng gai
    const al = lvOf(g, 'aura'), ar = 44 + al * 9; if (al && (g.cd.aura -= dt) <= 0) { g.cd.aura = 0.4; for (const e of g.en) if ((e.x - g.px) ** 2 + (e.y - g.py) ** 2 < (ar + e.r) ** 2) hurt(g, e, (0.5 + al * 0.35) * dm); }
    // hạt nổ
    const bl = lvOf(g, 'bomb'); if (bl && (g.cd.bomb -= dt) <= 0 && g.en.length) { g.cd.bomb = 2.8 - bl * 0.3; for (let j = 0; j < 1 + Math.floor(bl / 2); j++) { const e = pick(g.en); if ((e.x - g.px) ** 2 + (e.y - g.py) ** 2 < 300 * 300) g.fx.push({ k: 'seed', x0: g.px, y0: g.py, x: e.x, y: e.y, t: 0, life: 0.55, done: false, r: 46 + bl * 6 }); } }
    for (const f of g.fx) if (f.k === 'seed' && !f.done && f.t >= 0.5) { f.done = true; for (const e of g.en) if ((e.x - f.x) ** 2 + (e.y - f.y) ** 2 < (f.r + e.r) ** 2) hurt(g, e, (5 + bl * 2) * dm, api, true); api.P.burst(f.x - g.px + W / 2, f.y - g.py + H / 2, '#f29c3c', 14, 150, 60); g.fx.push({ k: 'boom', x: f.x, y: f.y, r: f.r, t: 0, life: 0.3 }); Hub.sound.play('boom'); api.shake(2); }
    // lá xoay
    const orbs = []; for (let k = 0; k < s.orbit; k++) { const a = g.t * 3 + k * 6.283 / s.orbit; orbs.push([g.px + Math.cos(a) * 52, g.py + Math.sin(a) * 52]); }
    // quái
    for (const e of g.en) { const dx = g.px - e.x, dy = g.py - e.y, l = Math.hypot(dx, dy) || 1; const keep = e.k === 4 && l < 170 ? -0.4 : 1; e.x += dx / l * e.sp * dt * keep; e.y += dy / l * e.sp * dt * keep; e.hit = Math.max(0, e.hit - dt); e.ph += dt * 8;
      if ((e.k === 4 || e.boss) && (e.cd -= dt) <= 0 && l < 260) { e.cd = e.boss ? 1.6 : 2.8; const n = e.boss ? 8 : 1; for (let j = 0; j < n; j++) { const a = Math.atan2(dy, dx) + (e.boss ? j * 6.283 / n : 0); g.spit.push({ x: e.x, y: e.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 3 }); } }
      for (const b of g.bu) { if (b.life <= 0 || b.hitSet.includes(e)) continue; if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < (e.r + 5) ** 2) { hurt(g, e, dm); b.hitSet.push(e); const k = 5 / l; e.x -= dx * k; e.y -= dy * k; if (b.pierce-- <= 0) b.life = 0; } }
      for (const [ox, oy] of orbs) if ((ox - e.x) ** 2 + (oy - e.y) ** 2 < (e.r + 10) ** 2 && e.hit <= 0) { hurt(g, e, dm * 1.5); e.hit = 0.25; const k = 14 / l; e.x -= dx * k; e.y -= dy * k; }
      if (l < e.r + 14) hit(g, api); }
    for (const p of g.spit) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if ((p.x - g.px) ** 2 + (p.y - g.py) ** 2 < 15 * 15) { p.life = 0; hit(g, api); } }
    g.spit = g.spit.filter((p) => p.life > 0);
    if (g.hp <= 0) return end(g, api);
    g.inv = Math.max(0, g.inv - dt);
    // tách quái chồng nhau (nhẹ)
    for (let i = 0; i < g.en.length; i++) { const a = g.en[i], b = g.en[(i + 7) % g.en.length]; if (a === b) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d > 0 && d < m) { const k = (m - d) / d * 0.5; a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k; } }
    const alive = []; for (const e of g.en) { if (e.hp > 0) { alive.push(e); continue; } g.kills++; const sx = e.x - g.px + W / 2, sy = e.y - g.py + H / 2; api.P.burst(sx, sy, KINDS[e.k].c, e.boss ? 30 : e.elite ? 16 : 5, 100, 0);
      if (e.elite || e.boss) { g.gems.push({ x: e.x, y: e.y, v: 0, chest: true }); api.shake(4); }
      g.gems.push({ x: e.x + rand(-4, 4), y: e.y + rand(-4, 4), v: e.boss ? 40 : KINDS[e.k].xp * (e.elite ? 5 : 1) });
      if (e.boss) { Hub.unlock('king'); Hub.sound.play('win'); } }
    g.en = alive; g.bu = g.bu.filter((b) => b.life > 0);
    // ngọc + rương
    for (const m of g.gems) { const dx = g.px - m.x, dy = g.py - m.y, d = Math.hypot(dx, dy) || 1; if (d < s.mag || m.pull) { m.x += dx / d * 330 * dt; m.y += dy / d * 330 * dt; } if (d < 14) { m.got = true;
      if (m.chest) { g.pick = choices(g); g.pickT = 0; g.chestPick = true; Hub.sound.play('record'); api.P.burst(W / 2, H / 2, '#f2c14e', 26, 200, 80); }
      else { g.xp += m.v * g.xpm; Hub.sound.tone(900 + Math.min(600, g.xp * 20), 0.03, 'sine', 0.04); } } }
    g.gems = g.gems.filter((m) => !m.got && Math.abs(m.x - g.px) < 900 && Math.abs(m.y - g.py) < 900);
    if (g.gems.length > 260) { const extra = g.gems.splice(0, g.gems.length - 200).filter((m) => !m.chest); g.xp += extra.reduce((a, m) => a + m.v, 0) * g.xpm * 0.5; }
    if (!g.pick && g.xp >= g.need) { g.xp -= g.need; g.lv++; g.need = Math.round(5 + g.lv * 3.4 + Math.max(0, g.lv - 20) * 4); g.pick = choices(g); g.pickT = 0; g.chestPick = false; Hub.sound.play('unlock'); if (g.lv >= 15) Hub.unlock('lv15'); }
    if (!g.won && g.t >= WIN_T) { g.won = true; Hub.unlock('survive'); Hub.sound.play('record'); api.P.burst(W / 2, H / 3, '#f2c14e', 40, 220, 120); for (const m of g.gems) m.pull = true; g.pick = [['finish', '🏁', 'Về đích', 'Finish', 'Kết thúc ván, nhận xu và kỷ lục', 'End the run and bank your coins', 1, 'x'], ['endless', '♾️', 'Vô tận', 'Endless', 'Ở lại: quái mạnh dần, thêm xu', 'Stay: tougher foes, bonus coins', 1, 'x']]; g.pickT = 0; g.chestPick = 'win'; }
  },
  draw(ctx, g, api) {
    const cx = g.px - W / 2, cy = g.py - H / 2, T0 = g.t;
    ctx.fillStyle = g.won ? '#e5eed6' : '#e8f4df'; ctx.fillRect(0, 0, W, H);
    // nền: cỏ, hoa, sỏi – sinh theo ô cố định để không nhấp nháy
    const gs = 48; for (let x = -((cx % gs) + gs) % gs - gs; x < W + gs; x += gs) for (let y = -((cy % gs) + gs) % gs - gs; y < H + gs; y += gs) { const ix = Math.round((x + cx) / gs), iy = Math.round((y + cy) / gs), h = ((ix * 73856093) ^ (iy * 19349663)) >>> 0, k = h % 11;
      if (k < 3) { ctx.strokeStyle = '#b9dca5'; ctx.lineWidth = 2; ctx.beginPath(); const bx = x + (h >> 4) % 30, by = y + (h >> 9) % 30; ctx.moveTo(bx, by); ctx.lineTo(bx - 3, by - 7); ctx.moveTo(bx + 3, by); ctx.lineTo(bx + 3, by - 9); ctx.moveTo(bx + 6, by); ctx.lineTo(bx + 9, by - 6); ctx.stroke(); }
      else if (k === 3) { const bx = x + (h >> 5) % 30, by = y + (h >> 10) % 30; ctx.fillStyle = ['#f6a6c5', '#fff', '#f2c14e'][h % 3]; for (let p = 0; p < 5; p++) { ctx.beginPath(); ctx.arc(bx + Math.cos(p * 1.256) * 3, by + Math.sin(p * 1.256) * 3, 2.2, 0, 7); ctx.fill(); } ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.arc(bx, by, 1.6, 0, 7); ctx.fill(); }
      else if (k === 4) { ctx.fillStyle = '#cfe3c0'; ctx.beginPath(); ctx.ellipse(x + (h >> 6) % 30, y + (h >> 11) % 30, 6, 4, 0, 0, 7); ctx.fill(); } }
    if (!VIG) VIG = baked(W, H, (c) => { const g2 = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, H * 0.6); g2.addColorStop(0, 'rgba(255,250,210,.25)'); g2.addColorStop(1, 'rgba(255,250,210,0)'); c.fillStyle = g2; c.fillRect(0, 0, W, H); vignette(c, W, H, 0.28, '30,50,20'); }); VIG(ctx);
    // vòng gai
    const al = lvOf(g, 'aura'); if (al) { const ar = 44 + al * 9; ctx.fillStyle = 'rgba(108,88,191,.10)'; ctx.beginPath(); ctx.arc(W / 2, H / 2, ar, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(108,88,191,.45)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -T0 * 30; ctx.beginPath(); ctx.arc(W / 2, H / 2, ar, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    for (const m of g.gems) { const x = m.x - cx, y = m.y - cy; if (x < -10 || y < -10 || x > W + 10 || y > H + 10) continue;
      if (m.chest) { const b = Math.sin(T0 * 5) * 2; ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 9, 11, 4, 0, 0, 7); ctx.fill(); panel(ctx, x - 11, y - 9 + b, 22, 16, 4, '#b8722c'); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x - 11, y - 3 + b, 22, 3); ctx.fillRect(x - 2, y - 5 + b, 4, 7); continue; }
      ctx.fillStyle = m.v > 10 ? '#e8536f' : m.v > 3 ? '#f2c14e' : '#5ad8d0'; const s = m.v > 10 ? 1.5 : m.v > 3 ? 1.2 : 1; ctx.beginPath(); ctx.moveTo(x, y - 6 * s); ctx.lineTo(x + 5 * s, y); ctx.lineTo(x, y + 6 * s); ctx.lineTo(x - 5 * s, y); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(x, y - 6 * s); ctx.lineTo(x + 2 * s, y - 1); ctx.lineTo(x - 2 * s, y - 1); ctx.fill(); }
    // bóng đổ rồi tới thân quái
    ctx.fillStyle = 'rgba(53,45,92,.14)'; for (const e of g.en) { const x = e.x - cx, y = e.y - cy; if (x < -50 || y < -50 || x > W + 50 || y > H + 50) continue; ctx.beginPath(); ctx.ellipse(x, y + e.r * 0.85, e.r * 0.9, e.r * 0.3, 0, 0, 7); ctx.fill(); }
    for (const e of g.en) { const x = e.x - cx, y0 = e.y - cy; if (x < -50 || y0 < -50 || x > W + 50 || y0 > H + 50) continue; const K = KINDS[e.k], sq = Math.sin(e.ph) * 0.08, y = y0 - Math.abs(Math.sin(e.ph)) * (e.k === 1 ? 5 : 2), fl = e.hit > 0;
      if (e.elite || e.boss) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, e.r + 4 + Math.sin(T0 * 6) * 1.5, 0, 7); ctx.stroke(); }
      if (e.k === 1) { ctx.fillStyle = fl ? '#fff' : K.d; const wf = Math.sin(e.ph * 2) * 0.6; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sd * e.r * 0.6, y); ctx.quadraticCurveTo(x + sd * e.r * 2.2, y - e.r * (0.8 + wf), x + sd * e.r * 1.9, y + e.r * 0.4); ctx.fill(); } }
      ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq, 1 - sq);
      ctx.fillStyle = fl ? '#fff' : K.d; ctx.beginPath(); ctx.arc(0, e.r * 0.08, e.r, 0, 7); ctx.fill(); ctx.fillStyle = fl ? '#fff' : K.c; ctx.beginPath(); ctx.arc(0, -e.r * 0.04, e.r * 0.94, 0, 7); ctx.fill();
      if (e.k === 2) { ctx.strokeStyle = K.d; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -e.r * 0.9); ctx.lineTo(0, e.r * 0.2); ctx.stroke(); }
      if (e.k === 3 || e.boss) { ctx.fillStyle = '#fff'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * e.r * 0.5, -e.r * 0.8); ctx.lineTo(sd * e.r * 0.75, -e.r * 1.25); ctx.lineTo(sd * e.r * 0.25, -e.r * 0.9); ctx.fill(); } }
      if (e.k === 4) { ctx.fillStyle = K.d; ctx.beginPath(); ctx.arc(0, e.r * 0.45, e.r * 0.25, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-e.r * 0.35, -e.r * 0.45, e.r * 0.28, e.r * 0.18, -0.5, 0, 7); ctx.fill();
      const lk = clamp((g.px - e.x) / 200, -1, 1) * e.r * 0.08; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-e.r * 0.3, -e.r * 0.1, e.r * 0.22, 0, 7); ctx.arc(e.r * 0.3, -e.r * 0.1, e.r * 0.22, 0, 7); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(-e.r * 0.3 + lk, -e.r * 0.08, e.r * 0.12, 0, 7); ctx.arc(e.r * 0.3 + lk, -e.r * 0.08, e.r * 0.12, 0, 7); ctx.fill(); ctx.restore();
      if (e.boss) icon(ctx, 'crown', x, y - e.r - 12, 12);
      if ((e.boss || e.elite || e.k === 3) && e.hp < e.max) { const bw = e.boss ? 60 : 34; ctx.fillStyle = 'rgba(53,45,92,.7)'; ctx.fillRect(x - bw / 2, y + e.r + 6, bw, 4); ctx.fillStyle = '#e8536f'; ctx.fillRect(x - bw / 2, y + e.r + 6, bw * Math.max(0, e.hp / e.max), 4); } }
    ctx.fillStyle = '#56b870'; for (const p of g.spit) { ctx.beginPath(); ctx.arc(p.x - cx, p.y - cy, 5, 0, 7); ctx.fill(); } ctx.fillStyle = '#d9f5dd'; for (const p of g.spit) { ctx.beginPath(); ctx.arc(p.x - cx - 1.5, p.y - cy - 1.5, 2, 0, 7); ctx.fill(); }
    for (const b of g.bu) { const x = b.x - cx, y = b.y - cy; ctx.strokeStyle = 'rgba(108,88,191,.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - b.vx * 0.025, y - b.vy * 0.025); ctx.stroke(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); }
    for (const f of g.fx) { const a = 1 - f.t / f.life;
      if (f.k === 'zap') { ctx.strokeStyle = `rgba(120,200,255,${a})`; ctx.lineWidth = 3; ctx.beginPath(); f.pts.forEach(([x, y], i) => { if (!i) ctx.moveTo(x, y); else { const [px, py] = f.pts[i - 1]; ctx.lineTo((px + x) / 2 + rand(-8, 8), (py + y) / 2 + rand(-8, 8)); ctx.lineTo(x, y); } }); ctx.stroke(); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.2; ctx.stroke(); }
      else if (f.k === 'seed' && !f.done) { const k = f.t / 0.5, x = f.x0 + (f.x - f.x0) * k - cx, y = f.y0 + (f.y - f.y0) * k - cy - Math.sin(k * Math.PI) * 50; ctx.fillStyle = '#8a5a2e'; ctx.beginPath(); ctx.ellipse(x, y, 5, 6.5, k * 6, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(232,83,111,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.x - cx, f.y - cy, f.r * (0.6 + k * 0.4), 0, 7); ctx.stroke(); }
      else if (f.k === 'boom') { ctx.fillStyle = `rgba(242,156,60,${a * 0.5})`; ctx.beginPath(); ctx.arc(f.x - cx, f.y - cy, f.r * (0.6 + f.t / f.life * 0.5), 0, 7); ctx.fill(); } }
    for (let k = 0; k < g.st.orbit; k++) { const a = g.t * 3 + k * 6.283 / g.st.orbit; ctx.save(); ctx.translate(W / 2 + Math.cos(a) * 52, H / 2 + Math.sin(a) * 52); ctx.rotate(a); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 6, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#2b8a5a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = 'rgba(53,45,92,.16)'; ctx.beginPath(); ctx.ellipse(W / 2, H / 2 + 14, 13, 4.5, 0, 0, 7); ctx.fill();
    const bob = g.moving ? Math.abs(Math.sin(g.t * 14)) * 3 : 0;
    if (!(g.inv > 0 && Math.floor(g.inv * 12) % 2)) bong(ctx, W / 2, H / 2 - bob, 15, { look: g.face, sq: g.moving ? Math.sin(g.t * 28) * 0.04 : 0 });
    if (g.joy) { const q = Math.max(0.2, (ctx.canvas.clientWidth || W) / W), jr = Math.max(40, 64 * Math.min(1.4, Math.max(1, (Math.min(innerWidth, innerHeight) * 0.07 + 20) / 46)) / q); /* [w27] cần điều khiển nổi to ≈128px thật, hiện đúng chỗ ngón cái đặt xuống */ ctx.fillStyle = 'rgba(108,88,191,.12)'; ctx.beginPath(); ctx.arc(g.joy.x0, g.joy.y0, jr, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(108,88,191,.4)'; ctx.lineWidth = 3 / q; ctx.stroke(); ctx.fillStyle = 'rgba(108,88,191,.5)'; const dx = g.joy.x - g.joy.x0, dy = g.joy.y - g.joy.y0, l = Math.hypot(dx, dy), k = l > jr ? jr / l : 1; ctx.beginPath(); ctx.arc(g.joy.x0 + dx * k, g.joy.y0 + dy * k, jr * 0.42, 0, 7); ctx.fill(); }
    // viền đỏ khi bị thương / máu thấp
    const low = g.hp <= 1 && api.state === 'run' ? 0.25 + Math.sin(g.t * 6) * 0.1 : 0, hv = Math.max(low, g.hurtT * 1.2); if (hv > 0) { const rg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.62); rg.addColorStop(0, 'rgba(232,83,111,0)'); rg.addColorStop(1, `rgba(232,83,111,${Math.min(0.6, hv)})`); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H); }
    // HUD
    ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.fillRect(0, 0, W, 7); const xg = ctx.createLinearGradient(0, 0, W, 0); xg.addColorStop(0, '#5ad8d0'); xg.addColorStop(1, '#4a8fe0'); ctx.fillStyle = xg; ctx.fillRect(0, 0, W * Math.min(1, g.xp / g.need), 7);
    if (g.st.maxHp <= 8) text(ctx, '❤'.repeat(Math.max(0, g.hp)) + '♡'.repeat(Math.max(0, g.st.maxHp - g.hp)), 10, 28, 15, '#e8536f', 'left', 400); else text(ctx, '❤ ' + g.hp + '/' + g.st.maxHp, 10, 28, 15, '#e8536f', 'left', 900);
    if (g.won) { text(ctx, T('VÔ TẬN ', 'ENDLESS ') + Math.floor((g.t - WIN_T) / 60) + ':' + String(Math.floor((g.t - WIN_T) % 60)).padStart(2, '0'), W / 2, 29, 16, '#c23655', 'center', 900); }
    else { const left = Math.max(0, WIN_T - g.t); text(ctx, Math.floor(left / 60) + ':' + String(Math.floor(left % 60)).padStart(2, '0'), W / 2, 30, 19, '#352d5c', 'center', 900); }
    text(ctx, T('Cấp ', 'Lv ') + g.lv + ' · ☠ ' + g.kills, W - 10, 28, 13, '#352d5c', 'right', 800);
    // vũ khí đang có
    let wx = 10; for (const u of UPS) { const l = lvOf(g, u[0]); if (u[7] !== 'w' || !l) continue; panel(ctx, wx, H - 36, 40, 26, 9, 'rgba(255,255,255,.8)'); text(ctx, u[1], wx + 13, H - 17, 14, '#000', 'center', 400); text(ctx, String(l), wx + 31, H - 18, 11, '#6c58bf', 'center', 900); wx += 44; }
    if (g.pick) { ctx.fillStyle = 'rgba(36,28,72,.62)'; ctx.fillRect(0, 0, W, H); const ttl = g.chestPick === 'win' ? T('Sống sót 5 phút! 🎉', 'You survived 5 minutes! 🎉') : g.chestPick ? T('Rương báu! Chọn phần thưởng', 'Treasure chest! Pick a reward') : T('Lên cấp ', 'Level ') + g.lv + T('! Chọn một sức mạnh', '! Choose a power');
      text(ctx, ttl, W / 2, 172, 18, g.chestPick ? '#f2c14e' : '#fff', 'center', 900);
      g.pick.forEach((u, i) => { const y = 200 + i * 92, l = lvOf(g, u[0]), sl = g.pickT < 0.25 ? (1 - g.pickT / 0.25) * 40 * (i + 1) : 0; ctx.globalAlpha = Math.min(1, g.pickT * 5); panel(ctx, 30 + sl, y, W - 60, 80, 16, '#fff'); if (u[7] === 'w') { ctx.strokeStyle = '#6c58bf'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(31 + sl, y + 1, W - 62, 78, 15); ctx.stroke(); }
        text(ctx, u[1], 66 + sl, y + 50, 30, '#000', 'center', 400); text(ctx, T(u[2], u[3]), 100 + sl, y + 32, 16, '#352d5c', 'left', 900);
        const tag = l ? T('Cấp ', 'Lv ') + l + ' → ' + (l + 1) : u[0] === 'coin' || u[7] === 'x' ? '' : T('MỚI', 'NEW'); if (tag) { ctx.font = '900 10px sans-serif'; const tw = ctx.measureText(tag).width + 12; panel(ctx, W - 42 - tw + sl, y + 12, tw, 17, 8, l ? '#efe9fb' : '#e8536f'); text(ctx, tag, W - 42 - tw / 2 + sl, y + 24, 10, l ? '#6c58bf' : '#fff', 'center', 900); }
        text(ctx, T(u[4], u[5]), 100 + sl, y + 56, 11.5, '#655e85', 'left', 700); ctx.globalAlpha = 1; }); }
  }
});
function hit(g, api) { if (g.inv > 0) return; g.hp--; g.inv = 1; g.hurtT = 0.35; api.shake(6); Hub.vibrate(50); Hub.sound.play('error'); }
function end(g, api) { const won = g.won; if (g.kills >= 500) Hub.unlock('k500'); api.end(g.kills + g.bonus, { won, title: won ? T('Bạn đã sống sót! 🎉', 'You survived! 🎉') : T('Bông đã gục ngã', 'Bông is down'), lines: [T('Trụ được ', 'Survived ') + Math.floor(g.t / 60) + ':' + String(Math.floor(g.t % 60)).padStart(2, '0') + T(' · cấp ', ' · level ') + g.lv + (won ? T(' · vô tận +', ' · endless +') + Math.floor(g.t - WIN_T) + 's' : '')], format: (v) => v + T(' quái', ' kills') }); }
