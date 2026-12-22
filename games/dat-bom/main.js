// Đặt Bom – đấu trường 4 người: bạn và 3 máy, ai trụ lại cuối cùng thắng hiệp, 3 hiệp giành cúp.
import { GW, GH, EMPTY, SOLID, CRATE, FUSE, FLAME, SPAWN, DIRS, DNAME, idx, gen, blast, danger, bfs, escape, safeToBomb, spiral, rng, walkable } from './logic.js';
import { makePad } from './pad.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const TS = 32, HUD = 36, W = GW * TS, H = GH * TS + HUD, ROUND_TIME = 100, WINS = 3;
const cv = $('cv');
const view = Hub.fitCanvas(cv, W, H);
const SKILL = { easy: { think: 0.34, wander: 0.35, hunt: false }, normal: { think: 0.17, wander: 0.12, hunt: true }, hard: { think: 0.07, wander: 0.02, hunt: true } };
const PEOPLE = [
  { name: 'Bông', name_en: 'Bông', c: '#ffffff', ink: '#7b68c8' }, { name: 'Đào', name_en: 'Peach', c: '#f29cb8', ink: '#a8436a' },
  { name: 'Biển', name_en: 'Sky', c: '#7cc4f0', ink: '#2f6f99' }, { name: 'Nắng', name_en: 'Sunny', c: '#f2c14e', ink: '#8a6410' }
];
const THEMES = [{ floor: ['#bfe8cf', '#b2e0c4'], solid: '#8a7fc4', crate: '#d9a46a' }, { floor: ['#fde3c8', '#f8d8b8'], solid: '#b77a6a', crate: '#c99b6a' }, { floor: ['#d7e6fb', '#cadcf6'], solid: '#6f7fb8', crate: '#b9a1d9' }, { floor: ['#f6d8e6', '#efcade'], solid: '#9a6fa8', crate: '#e8b06a' }];
let mode = Hub.get('mode', 'normal');
let g, items, bombs, flames, debris, players, round, state, stateT, timeLeft, sd, sdT, theme, tg = 0, kills, crates, held = [], started = false;
const pad = Hub.isTouch ? makePad($('play'), { buttons: [{ id: 'bomb', label: '💣', aria: T('Đặt bom', 'Drop bomb') }], onButton: () => dropBomb(players[0]) }) : null;

function newMatch() {
  round = 0; kills = 0; crates = 0;
  players = PEOPLE.map((p, i) => ({ i, ...p, wins: 0, ai: i > 0 }));
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  newRound();
}
function newRound() {
  round++;
  const r = gen(rng(((Math.random() * 4294967296) ^ (round * 7919)) >>> 0)); g = r.g; items = r.items; // [w25] Math.random (đua online: cùng bản đồ)
  bombs = []; flames = []; debris = []; timeLeft = ROUND_TIME; sd = spiral(); sdT = 0; theme = THEMES[(round - 1) % THEMES.length];
  players.forEach((p, i) => Object.assign(p, { x: SPAWN[i].x, y: SPAWN[i].y, alive: true, dead: 0, max: 1, range: 1, speed: 0, placed: 0, pass: new Set(), dir: 'down', walk: 0, tx: null, ty: null, think: Math.random() * 0.3, idle: 0 }));
  state = 'ready'; stateT = 1.8; Hub.music.stop();
}
const spd = (p) => 3.1 + p.speed * 0.45;
const cellOf = (p) => ({ x: Math.round(p.x), y: Math.round(p.y) });
function bombSet(except) { const s = new Set(); for (const b of bombs) { const k = idx(b.x, b.y); if (!except || !except.has(k)) s.add(k); } return s; }

// ---------- Di chuyển ----------
function move(p, dir, dt) {
  const [dx, dy] = DIRS[DNAME.indexOf(dir)];
  let step = spd(p) * dt; p.dir = dir; p.walk += dt;
  const bs = bombSet(p.pass);
  const free = (x, y) => walkable(g, bs, x, y);
  if (dx) {
    const cy = Math.round(p.y), off = p.y - cy;
    if (Math.abs(off) > 1e-3) { const m = Math.min(Math.abs(off), step); p.y -= Math.sign(off) * m; step -= m; if (step <= 0) return; }
    const cx = Math.round(p.x); let nx = p.x + dx * step;
    if (!free(cx + dx, cy) && dx * (nx - cx) > 0) nx = cx;
    p.x = nx;
  } else {
    const cx = Math.round(p.x), off = p.x - cx;
    if (Math.abs(off) > 1e-3) { const m = Math.min(Math.abs(off), step); p.x -= Math.sign(off) * m; step -= m; if (step <= 0) return; }
    const cy = Math.round(p.y); let ny = p.y + dy * step;
    if (!free(cx, cy + dy) && dy * (ny - cy) > 0) ny = cy;
    p.y = ny;
  }
}
function dropBomb(p) {
  if (!p || !p.alive || state !== 'play' || p.placed >= p.max) return;
  const c = cellOf(p), k = idx(c.x, c.y);
  if (bombs.some((b) => b.x === c.x && b.y === c.y) || g[k] !== EMPTY) return;
  bombs.push({ x: c.x, y: c.y, t: FUSE, range: p.range, owner: p }); p.placed++; p.pass.add(k);
  Hub.sound.tone(200, 0.06, 'triangle', 0.05);
}
function explode(b, chain) {
  bombs.splice(bombs.indexOf(b), 1); b.owner.placed--;
  let n = 1;
  for (const c of blast(g, b)) {
    const k = idx(c.x, c.y);
    flames.push({ x: c.x, y: c.y, t: FLAME, owner: b.owner, kind: c.dir ? (c.dir[0] ? 'h' : 'v') : 'c' });
    if (c.crate) { g[k] = EMPTY; debris.push({ x: c.x, y: c.y, t: 0.4 }); if (b.owner.i === 0) crates++; }
    else if (items.has(k) && g[k] === EMPTY && !c.crate) items.delete(k);
    const o = bombs.find((q) => q.x === c.x && q.y === c.y); if (o) n += explode(o, true);
  }
  if (!chain) { Hub.sound.play('boom'); Hub.vibrate(25); if (n >= 3 && b.owner.i === 0) Hub.unlock('chain'); }
  return n;
}

// ---------- Trí khôn máy ----------
function aiThink(p) {
  const S = SKILL[mode] || SKILL.normal, c = cellOf(p), spt = 1 / spd(p);
  const d = danger(g, bombs, flames);
  const bs = bombSet(null);
  const stepTo = (dir) => { if (dir === undefined || dir === null || dir < 0) { p.tx = null; return; } p.tx = c.x + DIRS[dir][0]; p.ty = c.y + DIRS[dir][1]; };
  if (d.has(idx(c.x, c.y))) { const e = escape(g, bombs, flames, c.x, c.y, spt); stepTo(e ? e.dir : -1); return; }
  const others = players.filter((o) => o !== p && o.alive);
  const lineHits = (x, y, range) => blast(g, { x, y, range }).filter((k) => k.crate || others.some((o) => { const oc = cellOf(o); return oc.x === k.x && oc.y === k.y; })).length;
  if (p.placed < p.max && Math.random() > S.wander * 0.5) {
    const hits = lineHits(c.x, c.y, p.range);
    if (hits && safeToBomb(g, bombs, flames, c.x, c.y, p.range, spt)) { dropBomb(p); const e = escape(g, bombs, flames, c.x, c.y, spt); stepTo(e ? e.dir : -1); return; }
  }
  if (Math.random() < S.wander) { const opts = [0, 1, 2, 3].filter((k) => walkable(g, bs, c.x + DIRS[k][0], c.y + DIRS[k][1]) && !d.has(idx(c.x + DIRS[k][0], c.y + DIRS[k][1]))); stepTo(opts.length ? opts[Math.floor(Math.random() * opts.length)] : -1); return; }
  const r = bfs(g, bs, c.x, c.y, (x, y) => d.has(idx(x, y)));
  let goal = null, gd = Infinity;
  for (const [k, dist] of r.dist) {
    if (dist === 0) continue;
    const x = k % GW, y = Math.floor(k / GW);
    let score = dist;
    if (items.has(k)) score -= 6;
    else if (S.hunt && others.some((o) => { const oc = cellOf(o); return (oc.x === x || oc.y === y) && Math.abs(oc.x - x) + Math.abs(oc.y - y) <= p.range; })) score -= 3;
    else if (lineHits(x, y, p.range)) score -= 1; else score += 8;
    if (score < gd) { gd = score; goal = k; }
  }
  if (goal !== null && r.dist.get(goal) > 0) stepTo(r.first.get(goal)); else stepTo(-1);
}
function aiUpdate(p, dt) {
  const S = SKILL[mode] || SKILL.normal;
  const c = cellOf(p), centered = Math.abs(p.x - c.x) < 0.06 && Math.abs(p.y - c.y) < 0.06;
  p.think -= dt;
  if (p.tx === null || (centered && p.x === p.tx && p.y === p.ty) || (centered && p.think <= 0)) {
    if (p.tx !== null && Math.abs(p.x - p.tx) < 0.06 && Math.abs(p.y - p.ty) < 0.06) { p.x = p.tx; p.y = p.ty; }
    if (p.think <= 0 || p.tx === null || (p.x === p.tx && p.y === p.ty)) { aiThink(p); p.think = S.think * (0.7 + Math.random() * 0.6); if (p.tx === null) return; }
  }
  if (p.tx === null) return;
  const dx = p.tx - p.x, dy = p.ty - p.y;
  if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) { p.tx = null; return; }
  // không bước vào lửa đang cháy
  if (flames.some((f) => f.x === p.tx && f.y === p.ty)) { p.tx = null; return; }
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  const before = [p.x, p.y];
  move(p, dir, Math.min(dt, (Math.abs(dx) + Math.abs(dy)) / spd(p)));
  if (p.x === before[0] && p.y === before[1]) { p.idle += dt; if (p.idle > 0.4) { p.tx = null; p.idle = 0; } } else p.idle = 0;
}

// ---------- Vòng lặp ----------
function update(dt) { step(dt); if (state === 'play' && players && !players[0].alive) { step(dt); step(dt); } }
function step(dt) {
  tg += dt;
  for (const d of debris) d.t -= dt; debris = debris.filter((d) => d.t > 0);
  if (!g) return;
  for (const p of players) if (!p.alive && p.dead > 0) p.dead -= dt;
  if (state === 'ready') { stateT -= dt; if (stateT <= 0) { state = 'play'; if (!started) { started = true; Hub.started(); } Hub.music.start(136); } return; }
  if (state === 'roundEnd') { stateT -= dt; if (stateT <= 0) afterRound(); return; }
  if (state !== 'play') return;
  timeLeft -= dt;
  if (timeLeft <= 0 && sd.length) { sdT -= dt; while (sdT <= 0 && sd.length) { sdT += 0.2; const [x, y] = sd.shift(); const k = idx(x, y); g[k] = SOLID; items.delete(k); const b = bombs.find((q) => q.x === x && q.y === y); if (b) { bombs.splice(bombs.indexOf(b), 1); b.owner.placed--; } for (const p of players) if (p.alive && cellOf(p).x === x && cellOf(p).y === y) kill(p, null); Hub.sound.tone(120, 0.05, 'square', 0.04); } }
  // người chơi
  const me = players[0];
  if (me.alive) {
    const dir = (pad && pad.dir) || held[held.length - 1] || gpDir();
    if (dir) move(me, dir, dt); else me.walk = 0;
  }
  for (const p of players) if (p.ai && p.alive) aiUpdate(p, dt);
  for (const p of players) { if (!p.alive) continue; for (const k of [...p.pass]) { const bx = k % GW, by = Math.floor(k / GW); if (Math.abs(p.x - bx) >= 0.9 || Math.abs(p.y - by) >= 0.9 || !bombs.some((b) => b.x === bx && b.y === by)) p.pass.delete(k); } }
  // bom & lửa
  for (const b of bombs) b.t -= dt;
  let b; while ((b = bombs.find((q) => q.t <= 0))) explode(b, false);
  for (const f of flames) f.t -= dt; flames = flames.filter((f) => f.t > 0);
  for (const p of players) {
    if (!p.alive) continue;
    const c = cellOf(p), k = idx(c.x, c.y);
    const f = flames.find((q) => q.x === c.x && q.y === c.y);
    if (f) { kill(p, f.owner); continue; }
    if (items.has(k) && g[k] === EMPTY) { const it = items.get(k); items.delete(k); if (it === 'bomb') p.max = Math.min(8, p.max + 1); else if (it === 'fire') p.range = Math.min(8, p.range + 1); else p.speed = Math.min(4, p.speed + 1); if (p.i === 0) { Hub.sound.play('unlock'); if (p.range >= 5) Hub.unlock('maxfire'); } }
  }
  const alive = players.filter((p) => p.alive);
  if (alive.length <= 1) { state = 'roundEnd'; stateT = 1.6; Hub.music.stop(); }
}
function gpDir() { try { const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!gp) return null; const bt = (n) => gp.buttons[n] && gp.buttons[n].pressed; if (bt(0) || bt(2)) dropBomb(players[0]); const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0; return bt(12) || ay < -0.5 ? 'up' : bt(13) || ay > 0.5 ? 'down' : bt(14) || ax < -0.5 ? 'left' : bt(15) || ax > 0.5 ? 'right' : null; } catch (e) { return null; } }
function kill(p, by) {
  p.alive = false; p.dead = 0.9;
  if (p.i === 0) { Hub.sound.play('lose'); Hub.vibrate([60, 30, 60]); } else Hub.sound.tone(300, 0.15, 'sawtooth', 0.04);
  if (by && by.i === 0 && p.i !== 0) { kills++; Hub.unlock('kill1'); }
}
function afterRound() {
  const alive = players.filter((p) => p.alive);
  const winner = alive.length === 1 ? alive[0] : null;
  if (winner) { winner.wins++; if (winner.i === 0) { Hub.unlock('round1'); Hub.sound.play('win'); } }
  const champ = players.find((p) => p.wins >= WINS);
  if (champ) return endMatch(champ);
  newRound();
  if (winner) Hub.toast((winner.i === 0 ? '🎉 ' : '') + T(winner.name, winner.name_en) + T(' thắng hiệp ', ' wins round ') + (round - 1), 1600);
  else Hub.toast(T('Hòa hiệp ', 'Round ') + (round - 1) + T('', ' is a draw'), 1600);
}
function endMatch(champ) {
  state = 'over'; Hub.music.stop();
  const won = champ.i === 0, me = players[0];
  if (won) { Hub.unlock('cup'); if (mode === 'hard') Hub.unlock('hardcup'); }
  const score = (won ? 3000 : me.wins * 800) + kills * 200 + crates * 10;
  Hub.gameOver({ score, mode, won, title: won ? '🏆 ' + T('Bạn giành cúp đấu trường!', 'You won the arena cup!') : T(champ.name, champ.name_en) + T(' giành cúp rồi!', ' takes the cup!'), lines: [players.map((p) => T(p.name, p.name_en) + ' ' + p.wins).join(' · '), T('Hạ', 'Knockouts') + ' ' + kills + ' · ' + T('Phá thùng', 'Crates') + ' ' + crates], delay: 400 });
}

// ---------- Vẽ ----------
function render() {
  const ctx = view.ctx;
  ctx.fillStyle = '#2b2640'; ctx.fillRect(0, 0, W, H);
  if (!g) return;
  // HUD
  ctx.textBaseline = 'middle'; ctx.font = '800 13px "Be Vietnam Pro",system-ui';
  players.forEach((p, i) => {
    const x = 10 + i * 92 + (i >= 2 ? 116 : 0);
    ctx.globalAlpha = p.alive ? 1 : 0.4; drawBlob(ctx, x + 10, HUD / 2, 9, p, 'down', 0); ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
    for (let k = 0; k < WINS; k++) { ctx.fillStyle = k < p.wins ? '#ffd166' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x + 28 + k * 12, HUD / 2, 4, 0, 7); ctx.fill(); }
  });
  ctx.fillStyle = timeLeft <= 0 ? '#e8536f' : '#fff'; ctx.textAlign = 'center';
  const tl = Math.max(0, Math.ceil(timeLeft));
  ctx.fillText(T('Hiệp ', 'R') + round + ' · ' + Math.floor(tl / 60) + ':' + String(tl % 60).padStart(2, '0'), W / 2, HUD / 2);
  ctx.save(); ctx.translate(0, HUD);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const c = g[idx(x, y)], px = x * TS, py = y * TS;
    ctx.fillStyle = theme.floor[(x + y) % 2]; ctx.fillRect(px, py, TS, TS);
    if (c === SOLID) { ctx.fillStyle = theme.solid; ctx.fillRect(px, py, TS, TS); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(px + 2, py + 2, TS - 4, 5); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(px + 2, py + TS - 6, TS - 4, 4); }
    else if (c === CRATE) { ctx.fillStyle = 'rgba(0,0,0,.22)'; rr(ctx, px + 3, py + 5, TS - 5, TS - 5, 5); ctx.fill(); ctx.fillStyle = theme.crate; rr(ctx, px + 2, py + 2, TS - 4, TS - 4, 5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(px + 4, py + 3, TS - 8, 3); ctx.fillStyle = 'rgba(60,35,10,.18)'; ctx.fillRect(px + 4, py + TS - 7, TS - 8, 4); ctx.strokeStyle = 'rgba(90,60,30,.4)'; ctx.lineWidth = 2; ctx.strokeRect(px + 6, py + 6, TS - 12, TS - 12); ctx.beginPath(); ctx.moveTo(px + 6, py + 6); ctx.lineTo(px + TS - 6, py + TS - 6); ctx.moveTo(px + 6, py + TS / 2); ctx.lineTo(px + TS - 6, py + TS / 2); ctx.stroke(); ctx.fillStyle = 'rgba(90,60,30,.5)'; for (const [nx, ny] of [[7, 7], [TS - 7, 7], [7, TS - 7], [TS - 7, TS - 7]]) { ctx.beginPath(); ctx.arc(px + nx, py + ny, 1.3, 0, 7); ctx.fill(); } }
    else if (items.has(idx(x, y))) { const it = items.get(idx(x, y)); ctx.fillStyle = '#fff'; rr(ctx, px + 4, py + 4, TS - 8, TS - 8, 7); ctx.fill(); ctx.font = '16px system-ui'; ctx.textAlign = 'center'; ctx.fillText(it === 'bomb' ? '💣' : it === 'fire' ? '🔥' : '👟', px + TS / 2, py + TS / 2 + 1); }
  }
  for (const d of debris) { ctx.globalAlpha = d.t / 0.4; ctx.fillStyle = theme.crate; for (let k = 0; k < 4; k++) ctx.fillRect(d.x * TS + 6 + (k % 2) * 14 + (k % 2 ? 1 : -1) * (0.4 - d.t) * 30, d.y * TS + 6 + Math.floor(k / 2) * 14 - (0.4 - d.t) * 20, 8, 8); ctx.globalAlpha = 1; }
  // bom
  for (const b of bombs) {
    const px = b.x * TS + TS / 2, py = b.y * TS + TS / 2, s = 1 + Math.sin(tg * (b.t < 0.8 ? 26 : 10)) * 0.07;
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(px, py + 12, 10 * s, 3.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = b.t < 0.8 && Math.floor(tg * 14) % 2 ? '#7a2a3e' : '#352d5c'; ctx.beginPath(); ctx.arc(px, py + 2, 11 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#5a4f86'; ctx.fillRect(px - 3.5, py - 10 * s, 7, 4);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(px - 4, py - 2, 3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 5, py - 7); ctx.quadraticCurveTo(px + 9, py - 13, px + 12, py - 11); ctx.stroke();
    ctx.fillStyle = Math.floor(tg * 12) % 2 ? '#ffd166' : '#f29c5c'; ctx.beginPath(); ctx.arc(px + 12, py - 11, 2.6, 0, 7); ctx.fill();
  }
  // lửa: quầng sáng cộng màu phía sau
  if (flames.length) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,140,60,.22)'; for (const f of flames) { ctx.beginPath(); ctx.arc(f.x * TS + TS / 2, f.y * TS + TS / 2, TS * 0.75, 0, 7); ctx.fill(); } ctx.restore(); }
  for (const f of flames) {
    const k = f.t / FLAME, px = f.x * TS, py = f.y * TS, w = TS * (0.45 + 0.4 * k);
    ctx.fillStyle = '#f29c5c'; if (f.kind === 'h') rr(ctx, px, py + (TS - w) / 2, TS, w, w / 2); else if (f.kind === 'v') rr(ctx, px + (TS - w) / 2, py, w, TS, w / 2); else rr(ctx, px + 2, py + 2, TS - 4, TS - 4, 12); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; const w2 = w * 0.5; if (f.kind === 'h') rr(ctx, px, py + (TS - w2) / 2, TS, w2, w2 / 2); else if (f.kind === 'v') rr(ctx, px + (TS - w2) / 2, py, w2, TS, w2 / 2); else rr(ctx, px + 8, py + 8, TS - 16, TS - 16, 7); ctx.fill();
  }
  // người chơi
  for (const p of [...players].sort((a, b) => a.y - b.y)) {
    if (!p.alive && p.dead <= 0) continue;
    const px = p.x * TS + TS / 2, py = p.y * TS + TS / 2;
    if (!p.alive) { ctx.globalAlpha = p.dead / 0.9; drawBlob(ctx, px, py - (0.9 - p.dead) * 20, 12, p, 'down', 0, true); ctx.globalAlpha = 1; continue; }
    drawBlob(ctx, px, py, 12, p, p.dir, p.walk);
  }
  // màn chắn
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (state === 'ready') { ctx.fillStyle = 'rgba(43,38,64,.8)'; rr(ctx, W / 2 - 150, GH * TS / 2 - 50, 300, 100, 16); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '800 24px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Hiệp ', 'Round ') + round, W / 2, GH * TS / 2 - 16); ctx.font = '600 13px "Be Vietnam Pro",system-ui'; ctx.fillText(Hub.isTouch ? T('Nút hướng để chạy · 💣 để đặt bom', 'D-pad to move · 💣 to drop a bomb') : T('Mũi tên / W A S D để chạy · Space đặt bom', 'Arrows / W A S D to move · Space drops a bomb'), W / 2, GH * TS / 2 + 18); }
  if (state === 'play' && timeLeft <= 0 && sd.length && Math.floor(tg * 2) % 2) { ctx.fillStyle = '#e8536f'; ctx.font = '800 16px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Đấu trường đang thu hẹp!', 'The arena is closing in!'), W / 2, 16); }
  if (state === 'play' && !players[0].alive) { ctx.fillStyle = 'rgba(43,38,64,.7)'; rr(ctx, W / 2 - 130, GH * TS - 44, 260, 34, 12); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 13px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Bạn bị loại – tua nhanh hết hiệp ⏩', 'You are out – fast-forwarding ⏩'), W / 2, GH * TS - 27); }
  ctx.restore();
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawBlob(ctx, x, y, r, p, dir, walk, dead) {
  const bob = walk ? Math.abs(Math.sin(walk * 12)) * 2 : 0;
  ctx.save(); ctx.translate(x, y - bob);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(0, r + bob, r * 0.8, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = p.c; ctx.strokeStyle = p.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
  if (p.i === 0) { ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 1.05, r * 0.3, r * 0.55, 0.6, 0, 7); ctx.fill(); }
  else { ctx.fillStyle = p.ink; ctx.beginPath(); ctx.arc(0, -r - 1, 2.5, 0, 7); ctx.fill(); }
  const [dx, dy] = DIRS[DNAME.indexOf(dir)] || [0, 1];
  ctx.fillStyle = '#352d5c';
  if (dead) { ctx.lineWidth = 1.5; ctx.strokeStyle = '#352d5c'; for (const sx of [-4, 4]) { ctx.beginPath(); ctx.moveTo(sx - 2, -3); ctx.lineTo(sx + 2, 1); ctx.moveTo(sx + 2, -3); ctx.lineTo(sx - 2, 1); ctx.stroke(); } }
  else if (dy < 0) { /* quay lưng */ } else { ctx.beginPath(); ctx.arc(-4 + dx * 3, -1, 1.8, 0, 7); ctx.arc(4 + dx * 3, -1, 1.8, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(-7 + dx * 2, 4, 2, 0, 7); ctx.arc(7 + dx * 2, 4, 2, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ---------- Điều khiển ----------
const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
window.addEventListener('keydown', (e) => {
  const d = KM[e.code];
  if (d) { e.preventDefault(); if (!e.repeat) { held = held.filter((x) => x !== d); held.push(d); } }
  if ((e.code === 'Space' || e.code === 'KeyX' || e.code === 'KeyJ' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); dropBomb(players[0]); }
});
window.addEventListener('keyup', (e) => { const d = KM[e.code]; if (d) held = held.filter((x) => x !== d); });
window.addEventListener('blur', () => { held = []; if (pad) pad.reset(); });
Hub.on('restart', () => { Hub.music.stop(); newMatch(); });
Hub.on('pause', () => { held = []; if (pad) pad.reset(); Hub.music.stop(); });
Hub.on('resume', () => { if (state === 'play') Hub.music.start(136); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { mode = b.dataset.mode; Hub.set('mode', mode); b.blur(); Hub.music.stop(); newMatch(); }; });
function labels() { const m = { easy: T('Dễ', 'Easy'), normal: T('Vừa', 'Normal'), hard: T('Khó', 'Hard') }; document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; }); }
Hub.on('settings', labels);
labels(); newMatch();
Hub.loop(update, render).start();
window.__db = { st: () => ({ state, round, timeLeft: Math.round(timeLeft), players: players.map((p) => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), alive: p.alive, wins: p.wins, placed: p.placed, max: p.max, range: p.range })), bombs: bombs.length, crates: [...g].filter((c) => c === CRATE).length }), god: () => { players[0].alive = true; }, killBots: () => { for (const p of players.slice(1)) if (p.alive) kill(p, players[0]); }, time: (t) => { timeLeft = t; } };
