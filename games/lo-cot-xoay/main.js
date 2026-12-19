// Lô Cốt Xoay – tháp pháo xoay 360° giữa màn hình, quái kéo tới từng đợt. Hết đợt chọn 1 trong 3 nâng cấp, mỗi 5 đợt có trùm.
import { arcade, Hub, T, text, panel, rand, irand, clamp, pick, shuffle } from './arcade.js';
const W = 360, H = 600, CX = 180, CY = 330, R0 = 26;
const UP = [
  ['dmg', '💥', 'Đạn mạnh', 'Heavy rounds', '+30% sát thương', '+30% damage'],
  ['rate', '⚡', 'Bắn nhanh', 'Rapid fire', '+22% tốc bắn', '+22% fire rate'],
  ['multi', '🔱', 'Đạn chùm', 'Spread shot', '+1 tia đạn', '+1 projectile'],
  ['pierce', '🗡️', 'Xuyên thấu', 'Piercing', 'Đạn xuyên thêm 1 quái', 'Shots pierce 1 more'],
  ['heal', '💖', 'Sửa chữa', 'Repair', 'Hồi đầy máu', 'Restore full HP'],
  ['maxhp', '🛡️', 'Gia cố', 'Reinforce', '+3 máu tối đa', '+3 max HP'],
  ['slow', '❄️', 'Vòng băng', 'Frost ring', 'Quái gần chậm lại', 'Nearby enemies slow down'],
  ['drone', '🛰️', 'Vệ tinh', 'Drone', 'Thêm vệ tinh quay quanh', 'Add an orbiting drone'],
  ['crit', '🎯', 'Chí mạng', 'Critical', '+12% tỉ lệ đòn ×3', '+12% chance of ×3 hit'],
];
const KIND = { n: { hp: 2, sp: 38, r: 11, c: '#e8536f', pts: 10 }, fast: { hp: 1.5, sp: 78, r: 8, c: '#f29c3c', pts: 12 }, tank: { hp: 9, sp: 20, r: 17, c: '#7b68c8', pts: 30 }, split: { hp: 4, sp: 32, r: 13, c: '#3fb47a', pts: 18 }, boss: { hp: 90, sp: 14, r: 30, c: '#4a4170', pts: 300 } };
function waveList(g) { const w = g.wave, n = 6 + w * 3 + (g.mode === 'swarm' ? w * 2 : 0), L = [];
  for (let i = 0; i < n; i++) { const r = Math.random(); let k = 'n'; if (g.mode === 'swarm' ? r < 0.55 : r < 0.12 + w * 0.025) k = 'fast'; else if (w >= 3 && r < 0.72 && Math.random() < 0.2 + w * 0.015) k = 'tank'; else if (w >= 2 && Math.random() < 0.18) k = 'split'; L.push(k); }
  if (w % 5 === 0) L.push('boss'); return L; }
function mob(g, k, x, y) { const K = KIND[k], s = 1 + (g.wave - 1) * 0.12 + Math.max(0, g.wave - 8) ** 2 * 0.03 + Math.max(0, g.wave - 18) ** 2.4 * 0.08, a = Math.atan2(y - CY, x - CX); g.es.push({ k, x, y, hp: K.hp * s * (k === 'boss' ? 1 + g.wave * 0.12 : 1), max: K.hp * s * (k === 'boss' ? 1 + g.wave * 0.12 : 1), sp: K.sp * (1 + Math.min(0.6, g.wave * 0.03)), r: K.r, a, wob: rand(0, 6), hit: 0 }); }
function edge() { const a = rand(0, Math.PI * 2), d = 360; return [CX + Math.cos(a) * d, CY + Math.sin(a) * d]; }
function startWave(g) { g.queue = waveList(g); g.spawnT = 0.6; g.shieldLeft = g.shieldMax; g.banner = 1.6; }
function offer(g) { const pool = shuffle(UP.filter((u) => !(u[0] === 'heal' && g.hp >= g.maxhp) && !(u[0] === 'multi' && g.multi >= 5) && !(u[0] === 'drone' && g.drones >= 4))); g.cards = pool.slice(0, 3); g.pickT = 0; }
function apply(g, id) { if (id === 'dmg') g.dmg *= 1.3; if (id === 'rate') g.rate *= 1.22; if (id === 'multi') g.multi++; if (id === 'pierce') g.pierce++; if (id === 'heal') g.hp = g.maxhp; if (id === 'maxhp') { g.maxhp += 3; g.hp += 3; } if (id === 'slow') g.slowR += 45; if (id === 'drone') g.drones++; if (id === 'crit') g.crit += 0.12; g.taken.push(id); }
arcade({
  perks: [['dmg', '💥', 'Nòng thép', 'Steel barrel', '+12% sát thương gốc', '+12% base damage', 5, 40], ['rate', '⚡', 'Cơ cấu nạp', 'Autoloader', '+8% tốc bắn gốc', '+8% base fire rate', 5, 45], ['hp', '❤️', 'Vỏ dày', 'Thick hull', '+2 máu khởi đầu', '+2 starting HP', 4, 50], ['shield', '🔰', 'Khiên đợt', 'Wave shield', 'Chặn 1 đòn mỗi đợt', 'Blocks 1 hit per wave', 3, 80]],
  coins: (s, g) => s / 30 + (g ? g.wave * 2 : 0),
  goal: 300, W, H, modes: [['normal', 'Phòng thủ', 'Defense'], ['swarm', 'Bầy đàn', 'Swarm']],
  sub: (m) => (m === 'swarm' ? T('Quái đông và nhanh · điểm ×1.5', 'More, faster enemies · score ×1.5') : T('Kéo/di chuột để ngắm · tháp tự bắn', 'Drag or move to aim · turret fires itself')),
  startOnTap: false,
  init: (mode, api) => { const g = { mode, es: [], bs: [], fx: [], wave: 1, ang: -Math.PI / 2, aimA: -Math.PI / 2, cd: 0, dmg: 1 + api.perk('dmg') * 0.12, rate: 3.6 * (1 + api.perk('rate') * 0.08), multi: 1, pierce: 0, crit: 0, slowR: 0, drones: 0, droneA: 0, droneCd: 0, hp: 6 + api.perk('hp') * 2, maxhp: 6 + api.perk('hp') * 2, shieldMax: api.perk('shield'), shieldLeft: 0, kills: 0, score: 0, cards: null, taken: [], banner: 0, flash: 0, t: 0 }; startWave(g); return g; },
  down(x, y, g, api) { if (g.cards) { pickAt(g, x, y, api); return; } g.aimA = Math.atan2(y - CY, x - CX); },
  move(x, y, isDown, g) { if (!g.cards) g.aimA = Math.atan2(y - CY, x - CX); },
  key(c, g, api) { if (g.cards) { const i = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[c]; if (i != null) choose(g, i, api); if (c === 'ArrowLeft' || c === 'KeyA') g.sel = ((g.sel || 0) + 2) % 3; if (c === 'ArrowRight' || c === 'KeyD') g.sel = ((g.sel || 0) + 1) % 3; if (c === 'Space' || c === 'Enter') choose(g, g.sel || 0, api); } },
  update(dt, g, api) { g.t += dt; for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 0.8); g.flash = Math.max(0, g.flash - dt); g.banner = Math.max(0, g.banner - dt);
    if (g.cards) { g.pickT += dt; return; }
    const k = api.held, rot = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); if (rot) g.aimA += rot * 3.6 * dt;
    let d = g.aimA - g.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); g.ang += clamp(d, -9 * dt, 9 * dt);
    g.cd -= dt; if (g.cd <= 0) { g.cd = 1 / g.rate; const n = g.multi, spread = 0.13; for (let i = 0; i < n; i++) { const a = g.ang + (i - (n - 1) / 2) * spread; g.bs.push({ x: CX + Math.cos(a) * 30, y: CY + Math.sin(a) * 30, vx: Math.cos(a) * 470, vy: Math.sin(a) * 470, p: g.pierce, hit: new Set(), t: 0 }); } Hub.sound.tone(720, 0.025, 'square', 0.02); }
    if (g.drones) { g.droneA += dt * 2.4; g.droneCd -= dt; if (g.droneCd <= 0) { g.droneCd = 0.7; for (let i = 0; i < g.drones; i++) { const a = g.droneA + i * Math.PI * 2 / g.drones, dx = CX + Math.cos(a) * 52, dy = CY + Math.sin(a) * 52; let best = null, bd = 200; for (const e of g.es) { const dd = Math.hypot(e.x - dx, e.y - dy); if (dd < bd) { bd = dd; best = e; } } if (best) { const aa = Math.atan2(best.y - dy, best.x - dx); g.bs.push({ x: dx, y: dy, vx: Math.cos(aa) * 420, vy: Math.sin(aa) * 420, p: 0, hit: new Set(), t: 0, dr: 1 }); } } } }
    g.spawnT -= dt; if (g.queue.length && g.spawnT <= 0) { const kk = g.queue.shift(); const [x, y] = edge(); mob(g, kk, x, y); g.spawnT = Math.max(0.18, 1.25 - g.wave * 0.05) * (g.mode === 'swarm' ? 0.6 : 1) * rand(0.6, 1.3); }
    for (const b of g.bs) { b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
      for (const e of g.es) { if (e.dead || b.hit.has(e)) continue; if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 4) { b.hit.add(e); let dm = g.dmg * (b.dr ? 0.6 : 1); if (Math.random() < g.crit) { dm *= 3; g.fx.push({ x: e.x, y: e.y - 10, s: '×3', t: 0, c: '#e8536f' }); } e.hp -= dm; e.hit = 0.08; if (e.hp <= 0) kill(g, e, api); if (b.p-- <= 0) { b.gone = true; break; } } } }
    g.bs = g.bs.filter((b) => !b.gone && b.t < 1.2);
    for (const e of g.es) { if (e.dead) continue; const dx = CX - e.x, dy = CY - e.y, dd = Math.hypot(dx, dy); e.wob += dt * 4; let sp = e.sp * (g.slowR && dd < 60 + g.slowR ? 0.55 : 1); if (e.k === 'fast') { const px = -dy / dd, py = dx / dd; e.x += px * Math.sin(e.wob) * 30 * dt; e.y += py * Math.sin(e.wob) * 30 * dt; } e.x += dx / dd * sp * dt; e.y += dy / dd * sp * dt; e.hit = Math.max(0, e.hit - dt);
      if (dd < R0 + e.r) { e.dead = true; if (g.shieldLeft > 0) { g.shieldLeft--; g.fx.push({ x: CX, y: CY - 40, s: T('Khiên!', 'Shield!'), t: 0, c: '#4a8fe0' }); Hub.sound.tone(880, 0.1, 'sine', 0.06); } else { const dmg = e.k === 'boss' ? 4 : e.k === 'tank' ? 2 : 1; g.hp -= dmg; g.flash = 0.3; api.shake(6); Hub.vibrate(40); Hub.sound.tone(110, 0.2, 'sawtooth', 0.08); } api.P.burst(e.x, e.y, KIND[e.k].c, 10, 120, 200); } }
    g.es = g.es.filter((e) => !e.dead);
    const mult = g.mode === 'swarm' ? 1.5 : 1; g.total = Math.floor(g.score * mult);
    if (g.hp <= 0) { api.end(g.total, { title: T('Lô cốt thất thủ!', 'Fort has fallen!'), lines: [T('Đợt: ', 'Wave: ') + g.wave, T('Hạ: ', 'Kills: ') + g.kills] }); return; }
    if (!g.queue.length && !g.es.length) { g.score += g.wave * 50; if (g.wave >= 10) Hub.unlock('w10'); if (g.wave >= 25) Hub.unlock('w25'); g.wave++; g.bs = []; offer(g); Hub.sound.tone(660, 0.12, 'triangle', 0.08); } },
  idle(dt, g) { g.t += dt; g.ang += dt * 0.6; },
  draw(ctx, g, api) { const bg = ctx.createRadialGradient(CX, CY, 20, CX, CY, 420); bg.addColorStop(0, '#f4f0ff'); bg.addColorStop(1, '#d9d0f5'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(123,104,200,.15)'; ctx.lineWidth = 1; for (let r = 60; r < 400; r += 60) { ctx.beginPath(); ctx.arc(CX, CY, r, 0, 7); ctx.stroke(); }
    if (g.slowR) { ctx.fillStyle = 'rgba(159,199,240,.18)'; ctx.beginPath(); ctx.arc(CX, CY, 60 + g.slowR, 0, 7); ctx.fill(); }
    for (const e of g.es) { const K = KIND[e.k]; ctx.fillStyle = e.hit > 0 ? '#fff' : K.c; ctx.beginPath(); if (e.k === 'tank' || e.k === 'boss') { ctx.roundRect(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2, e.r * 0.35); } else if (e.k === 'fast') { const a = Math.atan2(CY - e.y, CX - e.x); ctx.moveTo(e.x + Math.cos(a) * e.r * 1.4, e.y + Math.sin(a) * e.r * 1.4); ctx.lineTo(e.x + Math.cos(a + 2.4) * e.r, e.y + Math.sin(a + 2.4) * e.r); ctx.lineTo(e.x + Math.cos(a - 2.4) * e.r, e.y + Math.sin(a - 2.4) * e.r); } else ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(e.x - e.r * 0.3, e.y - e.r * 0.15, e.r * 0.22, 0, 7); ctx.arc(e.x + e.r * 0.3, e.y - e.r * 0.15, e.r * 0.22, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(e.x - e.r * 0.3, e.y - e.r * 0.1, e.r * 0.1, 0, 7); ctx.arc(e.x + e.r * 0.3, e.y - e.r * 0.1, e.r * 0.1, 0, 7); ctx.fill();
      if (e.hp < e.max && (e.k === 'tank' || e.k === 'boss' || e.k === 'split')) { panel(ctx, e.x - e.r, e.y - e.r - 8, e.r * 2, 4, 2, 'rgba(0,0,0,.2)'); panel(ctx, e.x - e.r, e.y - e.r - 8, e.r * 2 * Math.max(0, e.hp / e.max), 4, 2, '#3fb47a'); } }
    ctx.fillStyle = '#f2c14e'; for (const b of g.bs) { ctx.beginPath(); ctx.arc(b.x, b.y, b.dr ? 3 : 4, 0, 7); ctx.fill(); }
    for (let i = 0; i < g.drones; i++) { const a = g.droneA + i * Math.PI * 2 / g.drones; ctx.fillStyle = '#4a8fe0'; ctx.beginPath(); ctx.arc(CX + Math.cos(a) * 52, CY + Math.sin(a) * 52, 6, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#8a7fc0'; ctx.beginPath(); ctx.arc(CX, CY, R0 + 4, 0, 7); ctx.fill(); ctx.fillStyle = g.flash > 0 ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.arc(CX, CY, R0, 0, 7); ctx.fill();
    if (g.shieldLeft > 0) { ctx.strokeStyle = 'rgba(74,143,224,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(CX, CY, R0 + 10, 0, 7); ctx.stroke(); }
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(g.ang); panel(ctx, 0, -6, 36, 12, 5, '#352d5c'); ctx.restore(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(CX, CY, 9, 0, 7); ctx.fill();
    for (const f of g.fx) text(ctx, f.s, f.x, f.y - f.t * 40, 15, f.c, 'center', 900);
    for (let i = 0; i < g.maxhp; i++) heartIc(ctx, 18 + i * 17 - (g.maxhp > 18 ? i * 6 : 0), 86, 6.5, i < g.hp ? '#e8536f' : 'rgba(232,83,111,.22)'); if (0) text(ctx, '', 0, 92, 15, '#e8536f', 'left', 900);
    text(ctx, String(g.total || 0), 18, 64, 22, '#352d5c', 'left', 900); text(ctx, T('Đợt ', 'Wave ') + g.wave, W - 18, 64, 18, '#352d5c', 'right', 900);
    if (g.banner > 0 && !g.cards) { ctx.globalAlpha = Math.min(1, g.banner); text(ctx, (g.wave % 5 === 0 ? T('TRÙM · ', 'BOSS · ') : '') + T('Đợt ', 'Wave ') + g.wave, CX, 170, 30, g.wave % 5 === 0 ? '#e8536f' : '#7b68c8', 'center', 900); ctx.globalAlpha = 1; }
    if (g.cards) { ctx.fillStyle = 'rgba(53,45,92,.55)'; ctx.fillRect(0, 0, W, H); text(ctx, T('Chọn nâng cấp', 'Pick an upgrade'), CX, 150, 24, '#fff', 'center', 900);
      g.cards.forEach((u, i) => { const y = 180 + i * 110, sel = (g.sel || 0) === i; panel(ctx, 30, y, W - 60, 96, 16, sel ? '#fff7d6' : '#fff'); if (sel) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(30, y, W - 60, 96, 16); ctx.stroke(); }
        text(ctx, u[1], 66, y + 58, 30, '#000', 'center', 900); text(ctx, T(u[2], u[3]), 100, y + 42, 18, '#352d5c', 'left', 900); text(ctx, T(u[4], u[5]), 100, y + 68, 13, '#6b6490', 'left', 700); text(ctx, String(i + 1), W - 48, y + 30, 13, '#9aa0b5', 'right', 900); }); } }
});
function kill(g, e, api) { if (e.dead) return; e.dead = true; g.kills++; g.score += KIND[e.k].pts; api.P.burst(e.x, e.y, KIND[e.k].c, e.k === 'boss' ? 40 : 10, 160, 260); Hub.sound.tone(e.k === 'boss' ? 160 : 420, e.k === 'boss' ? 0.4 : 0.05, 'triangle', 0.06);
  if (e.k === 'split') for (let i = 0; i < 2; i++) { mob(g, 'fast', e.x + rand(-8, 8), e.y + rand(-8, 8)); }
  if (e.k === 'boss') { api.shake(10); g.fx.push({ x: e.x, y: e.y, s: T('Hạ trùm!', 'Boss down!'), t: 0, c: '#e8536f' }); }
  if (g.kills >= 500) Hub.unlock('kill500'); }
function pickAt(g, x, y, api) { if (g.pickT < 0.35) return; for (let i = 0; i < g.cards.length; i++) { const yy = 180 + i * 110; if (x > 30 && x < W - 30 && y > yy && y < yy + 96) { choose(g, i, api); return; } } }
function choose(g, i, api) { if (!g.cards || !g.cards[i] || g.pickT < 0.35) return; apply(g, g.cards[i][0]); g.cards = null; g.sel = 0; startWave(g); Hub.sound.tone(990, 0.1, 'triangle', 0.08); }

function heartIc(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.7, y - s * 0.95, x, y - s * 0.3); ctx.bezierCurveTo(x + s * 0.7, y - s * 0.95, x + s * 1.3, y, x, y + s * 0.9); ctx.fill(); }
