// Trống Hội Nhịp Điệu – nốt bay từ chiếc chiêng giữa ra 4 mặt trống; gõ đúng lúc nốt chạm vành trống.
// Bài hát tự sinh theo hạt giống (giai điệu ngũ cung, hợp âm, bass, trống nền); nốt giai điệu chỉ vang khi bạn gõ trúng.
import { Hub, T, app, snd, store, particles, rr, txt, wrap, pill, IC, star, clamp, lerp, easeOut, easeBack, shade } from './kit.js';
import { makeSong, judge, WIN, grade, starsFor, FESTS } from './song.js';
import { Net2P } from './net2p.js';

const LANE_COL = ['#ff5d73', '#ffc94a', '#4fd1c5', '#8f7dff'];
const LANE_ANG = [Math.PI, -Math.PI / 2, 0, Math.PI / 2]; // trái, trên, phải, dưới
const SKINS = [
  { id: 'do', vi: 'Trống Đỏ', en: 'Crimson', rim: '#8a2b1a', skin: '#f3dfb8', band: '#c8402a', need: 0 },
  { id: 'go', vi: 'Gỗ Mộc', en: 'Oakwood', rim: '#6b4423', skin: '#efe2c4', band: '#a8743f', need: 8 },
  { id: 'ngoc', vi: 'Ngọc Bích', en: 'Jade', rim: '#1f5d4c', skin: '#e2f3e6', band: '#2f9a78', need: 20 },
  { id: 'dem', vi: 'Đêm Sao', en: 'Starlit', rim: '#25205a', skin: '#dcd8ff', band: '#5a4fd0', need: 36 },
  { id: 'vang', vi: 'Hoàng Kim', en: 'Golden', rim: '#7a5200', skin: '#fff1c4', band: '#e0a800', need: 54 }
];
const DIFF = [['Dễ', 'Easy'], ['Vừa', 'Normal'], ['Khó', 'Hard']];

const P = store('v1', { stars: {}, best: {}, diff: 1, skin: 'do', offset: 0, speed: 1, plays: 0, fc: 0 });
const fx = particles();
let scene = 'title', fest = 0, sel = 0, cur = null, res = null, tab = 0;
const lantern = Array.from({ length: 14 }, (_, i) => ({ x: i / 13, ph: Math.random() * 6, c: ['#ff6a5c', '#ffb84a', '#ff8a5c', '#ffd86a'][i % 4] }));
const starsBg = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random() * 0.7, r: Math.random() * 1.4 + 0.3, p: Math.random() * 6 }));
const fireworks = [];

function totalStars() { let n = 0; for (const k in P.stars) n += P.stars[k]; return n; }
function songKey(f, i, d) { return f + '-' + i + '-' + d; }
function unlockedSong(f, i) { if (f === 0 && i === 0) return true; if (i > 0) return (P.stars[songKey(f, i - 1, 0)] || P.stars[songKey(f, i - 1, 1)] || P.stars[songKey(f, i - 1, 2)]) > 0; return festOpen(f); }
function festOpen(f) { return f === 0 || totalStars() >= FESTS[f].need; }
function skin() { return SKINS.find((s) => s.id === P.skin) || SKINS[0]; }

// ---------------- chơi ----------------
// một "người chơi": vòng trống, điểm, combo...
function mkPlayer(notes, cx, cy, R, rot, keys) {
  return { notes: notes.map((n) => ({ ...n })), cx, cy, R, rot, keys, ni: 0, score: 0, combo: 0, maxCombo: 0, hp: 100, fever: 0, feverT: 0, cnt: [0, 0, 0, 0], hold: [null, null, null, null], down: [false, false, false, false], pulse: [0, 0, 0, 0], judge: null, judgeT: 0, hits: 0 };
}
function start(spec) {
  const song = makeSong(spec.seed, spec.tier, spec.diff, Hub.lang());
  if (spec.camp) song.name = T(...FESTS[spec.fest].songs[spec.idx]); else if (spec.daily) song.name = T('Bài hôm nay · ', "Today's song · ") + song.name;
  cur = { spec, song, t: -2.2, t0: 0, started: false, ev: 0, players: [], end: song.length + 1.5, over: false, approach: [1.55, 1.25, 1.0][spec.diff] / P.speed };
  const n = spec.duel ? 2 : 1;
  for (let i = 0; i < n; i++) cur.players.push(mkPlayer(song.notes, 0, 0, 100, 0, i));
  if (spec.online) { cur.online = true; cur.players[1].mirror = true; cur.players.forEach((p) => { p.netJ = []; p.netP = []; }); } else if (net.active) net.leave(true);
  layout();
  if (snd.init()) cur.t0 = snd.now() + 2.2;
  scene = 'play'; res = null; Hub.started(); P.plays++; P.$save();
}
function layout() {
  if (!cur) return; const W = S.W, H = S.H, sa = Hub.safe;
  if (cur.players.length === 1) { const p = cur.players[0]; p.cx = W / 2; p.cy = H / 2 + 14; p.R = Math.min(W, H - 80) * 0.36; p.rot = 0; return; }
  const [a, b] = cur.players;
  if (cur.online) { // mỗi người một máy: trống của mình ở trái/dưới, của đối thủ ở phải/trên – không xoay
    if (W >= H * 1.05) { a.cx = W * 0.27; b.cx = W * 0.76; a.cy = H / 2 + 10; b.cy = H / 2 + 16; a.R = Math.min(W / 2, H - 60) * 0.36; b.R = a.R * 0.78; }
    else { a.cx = b.cx = W / 2; a.cy = H * 0.66; b.cy = H * 0.22 + 6; a.R = Math.min(W * 0.42, H * 0.25); b.R = Math.min(W * 0.3, H * 0.15); }
    a.rot = b.rot = 0; return;
  }
  if (W >= H * 1.05) { a.cx = W * 0.25; b.cx = W * 0.75; a.cy = b.cy = H / 2 + 10; a.R = b.R = Math.min(W / 2, H - 60) * 0.34; a.rot = b.rot = 0; }
  else { a.cx = b.cx = W / 2; b.cy = H * 0.75 - 6; a.cy = H * 0.25 + 6 + sa.t * 0; a.R = b.R = Math.min(W, H / 2 - 40) * 0.36; a.rot = Math.PI; b.rot = 0; }
}
function songTime() { // thời gian bài (giây) theo đồng hồ âm thanh nếu có
  if (!cur) return 0;
  const AC = snd.ctx;
  if (AC && cur.t0) return AC.currentTime - cur.t0 - (AC.outputLatency || AC.baseLatency || 0) - P.offset / 1000;
  return cur.t;
}
function schedule() {
  const AC = snd.ctx; if (!AC || !cur.t0) return; const ev = cur.song.events;
  const now = AC.currentTime - cur.t0;
  while (cur.ev < ev.length && ev[cur.ev].t < now + 0.25) { const e = ev[cur.ev++]; if (e.t >= now - 0.05) playEv(e, cur.t0 + e.t); }
}
function playEv(e, at) {
  const AC = snd.ctx; if (!snd.on) return; const d = Math.max(0, at - AC.currentTime); const M = snd.music;
  const f = 440 * Math.pow(2, (e.n - 69) / 12);
  if (e.k === 'bass') snd.tone(f, e.d, { type: 'triangle', vol: 0.32, at: d, dest: M, filter: 700 });
  else if (e.k === 'pad') { snd.tone(f, e.d, { type: 'sawtooth', vol: 0.045, at: d, dest: M, attack: 0.25, filter: 1400 }); snd.tone(f * 1.003, e.d, { type: 'triangle', vol: 0.06, at: d, dest: M, attack: 0.2 }); }
  else if (e.k === 'kick') { snd.tone(140, 0.22, { type: 'sine', vol: 0.5, slide: 45, at: d, dest: M }); }
  else if (e.k === 'hat') snd.noise(0.05, { vol: e.v || 0.07, freq: 7000, ftype: 'highpass', at: d, dest: M });
  else if (e.k === 'clap') { snd.noise(0.12, { vol: 0.13, freq: 1800, ftype: 'bandpass', q: 1.2, at: d, dest: M }); }
  else if (e.k === 'bell') snd.tone(f, 0.6, { type: 'sine', vol: 0.06, at: d, dest: M });
}
function drumHit(lane, n, pl) {
  // tiếng trống theo mặt + nốt giai điệu của nốt vừa trúng
  const v = cur && cur.players.length > 1 ? 0.6 : 1;
  if (lane === 0) { snd.tone(110, 0.32, { type: 'sine', vol: 0.55 * v, slide: 52 }); snd.noise(0.08, { vol: 0.12 * v, freq: 600 }); }
  else if (lane === 1) { snd.tone(820, 0.07, { type: 'triangle', vol: 0.2 * v }); snd.noise(0.05, { vol: 0.14 * v, freq: 4000, ftype: 'highpass' }); }
  else if (lane === 2) { snd.tone(240, 0.2, { type: 'sine', vol: 0.4 * v, slide: 120 }); snd.noise(0.06, { vol: 0.1 * v, freq: 1500 }); }
  else { snd.tone(170, 0.25, { type: 'sine', vol: 0.45 * v, slide: 80 }); snd.noise(0.07, { vol: 0.1 * v, freq: 900 }); }
  if (n) { const f = 440 * Math.pow(2, (n.m - 69) / 12); snd.tone(f, 0.32, { type: 'triangle', vol: 0.16 * v }); snd.tone(f * 2, 0.18, { type: 'sine', vol: 0.05 * v }); }
}
function press(pi, lane) {
  if (!cur || scene !== 'play' || cur.over) return;
  const p = cur.players[pi]; if (!p || p.mirror) return;
  if (p.down[lane]) return; p.down[lane] = true; p.pulse[lane] = 1; if (p.netP) p.netP.push(lane);
  const t = songTime();
  // nốt gần nhất chưa xử lý trên làn này
  let best = null, bd = 1e9;
  for (let i = p.ni; i < p.notes.length; i++) { const n = p.notes[i]; if (n.t - t > WIN[3]) break; if (n.done || n.lane !== lane) continue; const d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n; } }
  if (best && bd <= WIN[3]) {
    const j = judge(t - best.t); best.done = true; best.j = j;
    if (j === 3) { registerMiss(p, best, true); drumHit(lane, null, p); return; }
    hit(p, best, j);
    drumHit(lane, best, p);
    if (best.hold) p.hold[lane] = best;
  } else drumHit(lane, null, p);
}
function release(pi, lane) {
  if (!cur) return; const p = cur.players[pi]; if (!p) return; p.down[lane] = false; if (p.netP) p.netP.push(-1 - lane);
  const h = p.hold[lane]; if (!h) return; p.hold[lane] = null;
  const t = songTime(); if (t < h.t + h.hold - 0.12) { h.broke = true; p.combo = 0; showJudge(p, 'break'); if (p.netJ) p.netJ.push([p.notes.indexOf(h), 'b']); }
}
const JNAME = [['Tuyệt!', 'Perfect'], ['Tốt!', 'Great'], ['Được', 'Good'], ['Trượt', 'Miss']];
const JCOL = ['#ffe066', '#7cf0c4', '#9ad0ff', '#ff6b7d'];
function showJudge(p, j) { p.judge = j; p.judgeT = 0; }
function hit(p, n, j) {
  p.cnt[j]++; p.combo++; p.hits++; p.maxCombo = Math.max(p.maxCombo, p.combo); if (p.netJ) p.netJ.push([p.notes.indexOf(n), j]);
  const mult = Math.min(2, 1 + Math.floor(p.combo / 25) * 0.1) * (p.feverT > 0 ? 2 : 1);
  p.score += Math.round([300, 200, 100][j] * mult);
  p.hp = Math.min(100, p.hp + [3, 2, 1][j]);
  if (p.feverT <= 0) { p.fever = Math.min(100, p.fever + [4, 2, 0][j]); if (p.fever >= 100) { p.feverT = 8; p.fever = 0; snd.fanfare(); fx.text(p.cx, p.cy - p.R * 0.5, T('LỄ HỘI!', 'FESTIVAL!'), '#ffe066', 30); Hub.vibrate && Hub.vibrate([20, 30, 20]); } }
  showJudge(p, j);
  const [x, y] = lanePos(p, n.lane, p.R);
  fx.ring(x, y, JCOL[j], p.R * 0.3); fx.burst(x, y, [LANE_COL[n.lane], '#fff', JCOL[j]], j === 0 ? 16 : 9, 200, { g: 120, r: 3 });
  if (p.combo > 0 && p.combo % 50 === 0) { fx.text(p.cx, p.cy + p.R * 0.62, p.combo + ' combo!', '#fff', 22); snd.coin(); }
  if (j === 0 && n.dbl) S.shake = 3;
}
function registerMiss(p, n, early) {
  p.cnt[3]++; p.combo = 0; showJudge(p, 3); if (p.netJ) p.netJ.push([p.notes.indexOf(n), 3]);
  if (cur.players.length === 1) { p.hp -= [5, 8, 10][cur.spec.diff]; if (p.hp <= 0 && !cur.over) fail(); }
  Hub.vibrate && Hub.vibrate(12);
}
function lanePos(p, lane, d) { const a = LANE_ANG[lane] + p.rot; return [p.cx + Math.cos(a) * d, p.cy + Math.sin(a) * d]; }
function laneAt(p, x, y) { let a = Math.atan2(y - p.cy, x - p.cx) - p.rot; let best = 0, bd = 9; for (let i = 0; i < 4; i++) { let d = Math.abs(((a - LANE_ANG[i]) % 6.2832 + 9.4248) % 6.2832 - 3.1416); if (d < bd) { bd = d; best = i; } } return best; }
function playerAt(x, y) { if (!cur || cur.players.length === 1 || cur.online) return 0; const W = S.W, H = S.H; return W >= H * 1.05 ? (x < W / 2 ? 0 : 1) : (y < H / 2 ? 0 : 1); }

function updatePlay(dt) {
  if (!cur || cur.over) return;
  cur.t += dt; schedule();
  const t = songTime();
  for (const p of cur.players) {
    if (p.feverT > 0) p.feverT -= dt;
    for (let i = 0; i < 4; i++) p.pulse[i] = Math.max(0, p.pulse[i] - dt * 5);
    p.judgeT += dt;
    if (p.mirror) continue;
    while (p.ni < p.notes.length && (p.notes[p.ni].done || p.notes[p.ni].t < t - WIN[3])) { const n = p.notes[p.ni]; if (!n.done) { n.done = true; n.j = 3; registerMiss(p, n); } p.ni++; }
    for (let l = 0; l < 4; l++) { const h = p.hold[l]; if (h && t >= h.t + h.hold) { p.hold[l] = null; h.held = true; p.score += 150; p.combo++; fx.text(...lanePos(p, l, p.R * 0.78), '+150', '#ffe066', 15); snd.tone(1046, 0.12, { type: 'triangle', vol: 0.1 }); } else if (h && Math.random() < dt * 30) { const [x, y] = lanePos(p, l, p.R); fx.burst(x, y, LANE_COL[l], 1, 90, { g: 0, life: 0.4 }); } }
  }
  if (cur.online) onlineTick();
  if (t > cur.end && !cur.over) finish();
  if (cur.players.some((p) => p.feverT > 0) && Math.random() < dt * 2.5) firework();
}
function firework() { const x = Math.random() * S.W, y = Math.random() * S.H * 0.4 + 20; fx.burst(x, y, ['#ffd166', '#ff6b9d', '#7cf0c4', '#9ad0ff', '#fff'], 26, 160, { g: 60, life: 1.2, r: 2.2, drag: 1.5 }); }
function acc(p) { const n = p.notes.length || 1; return (p.cnt[0] * 1 + p.cnt[1] * 0.7 + p.cnt[2] * 0.4) / n; }
function fail() { cur.over = true; snd.bad(); setTimeout(() => { res = { fail: true }; scene = 'result'; }, 900); }
function finish() {
  cur.over = true; const sp = cur.spec;
  if (sp.online) { const st = myStats(); cur.fin = st; onlineTick(true); if (net.host) tryOver(); else net.send({ k: 'fin', st }); return; }
  if (sp.duel) { const [a, b] = cur.players; res = { duel: true, a, b }; scene = 'result'; Hub.unlock('duel'); snd.fanfare(); return; }
  const p = cur.players[0], a = acc(p), g = grade(a), st = starsFor(a), fc = p.cnt[3] === 0 && p.notes.every((n) => !n.broke);
  let rec = false;
  if (sp.camp) { const k = songKey(sp.fest, sp.idx, sp.diff); if (st > (P.stars[k] || 0)) P.stars[k] = st; if (p.score > (P.best[k] || 0)) { P.best[k] = p.score; rec = true; } }
  const mode = sp.daily ? 'daily' : sp.camp ? 'd' + sp.diff : 'quick';
  const r = Hub.saveScore(p.score, { mode }); if (r && r.best) rec = true;
  if (fc) { P.fc++; Hub.unlock('fullcombo'); }
  P.$save();
  Hub.unlock('first'); if (p.maxCombo >= 100) Hub.unlock('combo100'); if (g === 'S') Hub.unlock('rank_s'); if (sp.diff === 2) Hub.unlock('hard');
  if (totalStars() >= 30) Hub.unlock('stars30');
  if (FESTS.every((f, fi) => [0, 1, 2, 3, 4, 5].every((i) => [0, 1, 2].some((d) => P.stars[songKey(fi, i, d)])))) Hub.unlock('allfest');
  if (sp.daily) Hub.daily.complete({ score: p.score });
  res = { p, acc: a, g, st, fc, rec, t0: S.t }; scene = 'result'; snd.fanfare();
  for (let i = 0; i < 6; i++) setTimeout(firework, i * 220);
}

// ---------------- vẽ ----------------
function bg(ctx, W, H, t, fi = fest, noLant = false) {
  const f = FESTS[fi]; const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, f.sky[0]); g.addColorStop(0.65, f.sky[1]); g.addColorStop(1, f.sky[2]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const s of starsBg) { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.6 + s.p); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // trăng
  const mx = W * 0.84, my = H * 0.13, mr = Math.min(W, H) * 0.06; const mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3); mg.addColorStop(0, 'rgba(255,240,200,.35)'); mg.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = mg; ctx.fillRect(mx - mr * 3, my - mr * 3, mr * 6, mr * 6);
  ctx.fillStyle = f.moon; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
  // đồi + mái đình
  ctx.fillStyle = f.hill; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.82); for (let x = 0; x <= W; x += W / 12) ctx.lineTo(x, H * 0.82 - Math.sin(x / W * 5 + fi) * H * 0.03 - H * 0.02); ctx.lineTo(W, H); ctx.fill();
  roof(ctx, W * 0.12, H * 0.83, Math.min(W, H) * 0.22, f.roof); roof(ctx, W * 0.9, H * 0.85, Math.min(W, H) * 0.16, f.roof);
  if (noLant) return;
  // dây đèn lồng
  const ly = Math.max(26, H * 0.06) + Hub.safe.t;
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const x = i / 40 * W; ctx.lineTo(x, ly + Math.sin(i / 40 * Math.PI) * 18); } ctx.stroke();
  const lr = clamp(W / 60, 7, 13);
  lantern.forEach((L) => { const x = L.x * W, y = ly + Math.sin(L.x * Math.PI) * 18; const sw = Math.sin(t * 1.3 + L.ph) * 0.12; ctx.save(); ctx.translate(x, y); ctx.rotate(sw);
    const gl = ctx.createRadialGradient(0, lr * 1.4, 1, 0, lr * 1.4, lr * 3.2); gl.addColorStop(0, L.c + '88'); gl.addColorStop(1, L.c + '00'); ctx.fillStyle = gl; ctx.fillRect(-lr * 3.2, -lr * 2, lr * 6.4, lr * 7);
    ctx.fillStyle = '#3a2410'; ctx.fillRect(-lr * 0.4, 0, lr * 0.8, lr * 0.4); ctx.fillStyle = L.c; ctx.beginPath(); ctx.ellipse(0, lr * 1.4, lr * 0.85, lr, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(120,30,0,.35)'; ctx.lineWidth = 1; for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.ellipse(0, lr * 1.4, lr * 0.85 * Math.abs(k * 0.55 + (k ? 0 : 0.01)), lr, 0, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#ffd86a'; ctx.fillRect(-lr * 0.35, lr * 2.35, lr * 0.7, lr * 0.25); ctx.strokeStyle = '#ffd86a'; ctx.beginPath(); ctx.moveTo(0, lr * 2.6); ctx.lineTo(0, lr * 3.3); ctx.stroke(); ctx.restore(); });
}
function roof(ctx, x, y, w, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - w * 0.6, y - w * 0.25); ctx.quadraticCurveTo(x, y - w * 0.45, x + w * 0.6, y - w * 0.25); ctx.lineTo(x + w * 0.45, y - w * 0.12); ctx.lineTo(x - w * 0.45, y - w * 0.12); ctx.closePath(); ctx.fill(); ctx.fillRect(x - w * 0.36, y - w * 0.13, w * 0.72, w * 0.3); ctx.fillStyle = 'rgba(255,200,100,.55)'; for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * w * 0.22 - w * 0.05, y - w * 0.06, w * 0.1, w * 0.12); }
function drum(ctx, x, y, r, lane, pulse, down, sk) {
  const sq = 1 - pulse * 0.08;
  ctx.save(); ctx.translate(x, y); ctx.scale(sq, sq);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, r * 0.18, r * 1.05, r * 1.0, 0, 0, 7); ctx.fill();
  ctx.fillStyle = sk.rim; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.fillStyle = sk.band; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86, r * 0.045, 0, 7); ctx.fill(); }
  const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.05, 0, 0, r * 0.8); g.addColorStop(0, '#fff'); g.addColorStop(0.5, sk.skin); g.addColorStop(1, shade(sk.skin, -0.18)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, 7); ctx.fill();
  // ký hiệu mặt trống (tomoe) màu làn
  ctx.fillStyle = LANE_COL[lane]; ctx.globalAlpha = 0.85;
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + lane * 0.6; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, r * 0.13, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.22 + Math.cos(a + 1.57) * r * 0.13, Math.sin(a) * r * 0.22 + Math.sin(a + 1.57) * r * 0.13); ctx.quadraticCurveTo(Math.cos(a + 0.9) * r * 0.5, Math.sin(a + 0.9) * r * 0.5, Math.cos(a + 1.5) * r * 0.42, Math.sin(a + 1.5) * r * 0.42); ctx.lineTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (down || pulse > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 * Math.max(pulse, down ? 0.6 : 0)) + ')'; ctx.beginPath(); ctx.arc(0, 0, r * 0.76, 0, 7); ctx.fill(); }
  ctx.restore();
}
function drawPlayer(ctx, p, t, label) {
  const sk = skin(), R = p.R, dr = R * 0.2, r0 = R * 0.14;
  // nền vòng + tia làn
  ctx.save();
  const halo = ctx.createRadialGradient(p.cx, p.cy, r0, p.cx, p.cy, R * 1.25); halo.addColorStop(0, p.feverT > 0 ? 'rgba(255,210,90,.22)' : 'rgba(255,255,255,.08)'); halo.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(p.cx, p.cy, R * 1.25, 0, 7); ctx.fill();
  for (let l = 0; l < 4; l++) { const [x1, y1] = lanePos(p, l, r0), [x2, y2] = lanePos(p, l, R); const lg = ctx.createLinearGradient(x1, y1, x2, y2); lg.addColorStop(0, LANE_COL[l] + '00'); lg.addColorStop(1, LANE_COL[l] + '55'); ctx.strokeStyle = lg; ctx.lineWidth = dr * 1.25; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.arc(p.cx, p.cy, R, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  // chiêng giữa
  const gr = r0 * 1.25; const gg = ctx.createRadialGradient(p.cx - gr * 0.3, p.cy - gr * 0.3, 1, p.cx, p.cy, gr); gg.addColorStop(0, '#fff4c2'); gg.addColorStop(0.5, '#e0b13a'); gg.addColorStop(1, '#8a5a00'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p.cx, p.cy, gr * (1 + 0.05 * Math.sin(t * 8)), 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,0,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.cx, p.cy, gr * 0.55, 0, 7); ctx.stroke();
  ctx.restore();
  for (let l = 0; l < 4; l++) { const [x, y] = lanePos(p, l, R); drum(ctx, x, y, dr, l, p.pulse[l], p.down[l], sk); }
  // nốt
  const now = songTime(), ap = cur.approach;
  for (let i = p.notes.length - 1; i >= p.ni - 8 && i >= 0; i--) {
    const n = p.notes[i]; const dtn = n.t - now; if (dtn > ap) continue;
    const holding = p.hold[n.lane] === n;
    if (n.done && !holding && !(n.hold && !n.broke && n.j < 3 && now < n.t + n.hold)) continue;
    if (n.done && n.j === 3) continue;
    const k = 1 - dtn / ap; const d = r0 + (R - r0) * Math.min(k, 1.15);
    if (d > R * 1.2) continue;
    const sc = 0.45 + 0.55 * Math.min(1, k);
    if (n.hold) { // thân nốt giữ
      const k2 = 1 - (n.t + n.hold - now) / ap; const d2 = r0 + (R - r0) * clamp(k2, 0, 1); const dStart = holding ? R : Math.min(d, R);
      const [x1, y1] = lanePos(p, n.lane, Math.max(d2, r0)), [x2, y2] = lanePos(p, n.lane, dStart);
      ctx.strokeStyle = LANE_COL[n.lane] + (n.broke ? '44' : 'bb'); ctx.lineWidth = dr * 0.55; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = dr * 0.16; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      if (holding) continue;
    }
    const [x, y] = lanePos(p, n.lane, d); const nr = dr * 0.62 * sc;
    const og = ctx.createRadialGradient(x, y, 1, x, y, nr * 2.1); og.addColorStop(0, LANE_COL[n.lane] + 'aa'); og.addColorStop(1, LANE_COL[n.lane] + '00'); ctx.fillStyle = og; ctx.beginPath(); ctx.arc(x, y, nr * 2.1, 0, 7); ctx.fill();
    const ng = ctx.createRadialGradient(x - nr * 0.35, y - nr * 0.35, 1, x, y, nr); ng.addColorStop(0, '#fff'); ng.addColorStop(0.45, LANE_COL[n.lane]); ng.addColorStop(1, shade(LANE_COL[n.lane], -0.35)); ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(x, y, nr, 0, 7); ctx.fill();
    if (n.dbl) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, nr * 1.25, 0, 7); ctx.stroke(); }
  }
  // giữa: combo + phán định
  ctx.save(); ctx.translate(p.cx, p.cy); ctx.rotate(p.rot === Math.PI ? Math.PI : 0);
  if (p.combo >= 3) { txt(ctx, p.combo, 0, -2, Math.max(16, R * 0.17), '#3a2200', 'center', 900); }
  if (p.judge != null && p.judgeT < 0.6) { const j = p.judge, s = 1 + 0.4 * (1 - easeBack(p.judgeT * 4)); ctx.save(); ctx.translate(0, -R * 0.42); ctx.scale(s, s); ctx.globalAlpha = 1 - clamp((p.judgeT - 0.35) / 0.25, 0, 1);
    const lab = j === 'break' ? T('Buông sớm', 'Released') : T(...JNAME[j]); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.font = '900 ' + Math.max(18, R * 0.16) + 'px ' + '"Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeText(lab, 0, 0); ctx.fillStyle = j === 'break' ? '#ff9a6b' : JCOL[j]; ctx.fillText(lab, 0, 0); ctx.restore(); }
  if (label) txt(ctx, label, 0, R * 1.22, 14, 'rgba(255,255,255,.8)', 'center', 800);
  ctx.restore();
}
function hud(ctx, W, H) {
  const sa = Hub.safe; const p = cur.players[0];
  if (cur.players.length === 1) {
    const y = 14 + sa.t;
    // điểm
    txt(ctx, p.score.toLocaleString(), W - 16 - sa.r, y + 14, 24, '#fff', 'right', 900);
    txt(ctx, T('Điểm', 'Score'), W - 16 - sa.r, y + 36, 11, 'rgba(255,255,255,.7)', 'right', 700);
    // thanh tinh thần
    const bw = Math.min(200, W * 0.38), bx = 16 + sa.l + 48, by = y + 6;
    rr(ctx, bx, by, bw, 12, 6); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    const hg = ctx.createLinearGradient(bx, 0, bx + bw, 0); hg.addColorStop(0, '#ff5d73'); hg.addColorStop(1, '#7cf0c4'); rr(ctx, bx, by, bw * clamp(p.hp / 100, 0, 1), 12, 6); ctx.fillStyle = hg; ctx.fill();
    rr(ctx, bx, by + 18, bw, 8, 4); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    rr(ctx, bx, by + 18, bw * (p.feverT > 0 ? p.feverT / 8 : p.fever / 100), 8, 4); ctx.fillStyle = p.feverT > 0 ? '#ffe066' : '#ffb84a'; ctx.fill();
    txt(ctx, p.feverT > 0 ? T('LỄ HỘI ×2', 'FESTIVAL ×2') : T('Hội', 'Fever'), bx + bw + 8, by + 22, 11, '#ffe9b0', 'left', 800);
    // tiến độ bài
    const prog = clamp(songTime() / cur.song.length, 0, 1); rr(ctx, 0, H - 5 - sa.b, W, 5, 0); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.fillRect(0, H - 5 - sa.b, W * prog, 5);
    txt(ctx, cur.song.name, W / 2, H - 18 - sa.b, 12, 'rgba(255,255,255,.75)', 'center', 700, W * 0.6);
  } else if (cur.online) {
    const [a, b] = cur.players, land = W >= H * 1.05;
    const sc = (pl, x, y, lab, col, sz) => txt(ctx, lab + '  ' + pl.score.toLocaleString(), x, y, sz, col, 'center', 900, land ? W * 0.44 : W * 0.7);
    sc(a, a.cx, land ? 22 + sa.t : a.cy - a.R - 34, T('Bạn', 'You'), '#ffe066', 20);
    sc(b, b.cx, land ? 22 + sa.t : b.cy + b.R + 30, net.peerName, '#b3fff0', 15);
    if (cur.over && !cur.done) txt(ctx, T('Chờ kết quả…', 'Waiting for result…'), W / 2, H - 22 - sa.b, 14, '#fff', 'center', 800);
    const prog = clamp(songTime() / cur.song.length, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(0, H - 5 - sa.b, W, 5); ctx.fillStyle = '#ffd166'; ctx.fillRect(0, H - 5 - sa.b, W * prog, 5);
  } else {
    const [a, b] = cur.players; const land = W >= H * 1.05;
    const sc = (pl, x, y, rot, lab, col) => { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); txt(ctx, lab + '  ' + pl.score.toLocaleString(), 0, 0, 18, col, 'center', 900); ctx.restore(); };
    if (land) { sc(a, W * 0.25, 22 + sa.t, 0, 'P1', '#ffb3be'); sc(b, W * 0.75, 22 + sa.t, 0, 'P2', '#b3fff0'); ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.moveTo(W / 2, 40); ctx.lineTo(W / 2, H - 20); ctx.stroke(); }
    else { sc(a, W / 2, H / 2 - 16, Math.PI, 'P1', '#ffb3be'); sc(b, W / 2, H / 2 + 16, 0, 'P2', '#b3fff0'); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(20, H / 2); ctx.lineTo(W - 20, H / 2); ctx.stroke(); }
  }
  // đếm ngược
  const st = songTime(); if (st < 0) { const n = Math.ceil(-st); const k = -st % 1; ctx.save(); ctx.globalAlpha = clamp(k * 2, 0, 1); txt(ctx, n > 2 ? T('Sẵn sàng…', 'Ready…') : String(n), W / 2, cur.players.length > 1 ? H / 2 : cur.players[0].cy, 40 + 20 * k, '#fff', 'center', 900); ctx.restore(); }
  // nút quay lại
  if (S.button('quit', 10 + sa.l + mbX(), 8 + sa.t, 40, 40, pill('', { color: '#ffffff', ink: '#2a1840', icon: IC.back, r: 20, flat: true }))) { goMenu(); }
}

// ---------------- màn hình ----------------
let S;
function goMenu() { if (net.active) net.leave(true); if (cur && !cur.over) cur.over = true; cur = null; scene = res && res.spec ? 'songs' : 'title'; res = null; }
function titleScreen(ctx, W, H, t) {
  bg(ctx, W, H, t, 0);
  const sa = Hub.safe, land = W > H * 1.2, tx = land ? W * 0.3 : W / 2, cy = land ? H * 0.36 : H * 0.3, ds = land ? H * 0.15 : Math.min(W, H) * 0.13;
  // trống lớn trang trí
  drum(ctx, tx, cy, ds, Math.floor(t) % 4, Math.max(0, Math.sin(t * 4.2)) * 0.6, false, skin());
  ctx.save(); ctx.shadowColor = 'rgba(255,120,60,.8)'; ctx.shadowBlur = 18; txt(ctx, T('Trống Hội', 'Festival Drums'), tx, cy + ds * 1.55, Math.min(52, (land ? W * 0.5 : W) * 0.11), '#fff4d6', 'center', 900); ctx.restore();
  txt(ctx, T('Nhịp điệu lễ hội · bài hát tự sinh', 'Festival rhythm · generated songs'), tx, cy + ds * 1.55 + 36, 14, '#ffd9a8', 'center', 700);
  const bw = Math.min(300, (land ? W * 0.42 : W) - 48), bx = (land ? W * 0.7 : W / 2) - bw / 2; let bh = 52, gap = 12, y = land ? 0 : Math.max(cy + ds * 1.55 + 64, H * 0.52);
  if (land) { bh = clamp((H - 110 - sa.t - sa.b) / 5 - 8, 38, 52); gap = 8; y = (H - (4 * (bh + gap) + 40)) / 2 + 10; }
  else if (y + 4 * (bh + gap) + 50 > H) { bh = 46; gap = 8; y = H - 4 * (bh + gap) - 56; }
  if (S.button('camp', bx, y, bw, bh, pill(T('Mùa lễ hội', 'Festival season'), { color: '#e2463a', size: 19 }))) { scene = 'songs'; }
  y += bh + gap; if (S.button('quick', bx, y, bw, bh, pill(T('Bài ngẫu nhiên', 'Random song'), { color: '#7a5cff' }))) start({ seed: (Math.random() * 1e9) | 0, tier: P.diff + 1, diff: P.diff, quick: true });
  y += bh + gap; if (S.button('daily', bx, y, bw, bh, pill(T('Bài hôm nay', "Today's song") + (Hub.daily.done() ? ' ✓' : ''), { color: '#16a085' }))) start({ seed: Hub.daily.seed, tier: 2, diff: P.diff, daily: true });
  const nOk = Hub.net && Hub.net.supported, dw = nOk ? (bw - 8) * 0.56 : bw;
  y += bh + gap; if (S.button('duel', bx, y, dw, bh, pill(nOk ? T('2 người cùng máy', '2 on one device') : T('Đấu trống 2 người', '2-player drum duel'), { color: '#d4870f', size: nOk ? 14 : undefined }))) start({ seed: (Math.random() * 1e9) | 0, tier: P.diff + 1, diff: P.diff, duel: true });
  if (nOk && S.button('online', bx + dw + 8, y, bw - dw - 8, bh, pill('🌐 Online', { color: '#1f8f84', size: 15 }))) net.open();
  y += bh + gap + 2;
  // độ khó + tủ trống
  const sw = Math.min(bw, 300), seg = sw / 3;
  for (let i = 0; i < 3; i++) if (S.button('d' + i, bx + i * seg + 2, y, seg - 4, 38, pill(T(...DIFF[i]), { color: P.diff === i ? '#ffd166' : '#3b2f63', ink: P.diff === i ? '#3a2200' : '#fff', size: 15 }))) { P.diff = i; P.$save(); }
  if (S.button('skins', W - 58 - sa.r, 10 + sa.t, 46, 46, pill('', { color: '#3b2f63', icon: (c, x, yy, s) => drumIcon(c, x, yy, s), r: 23 }))) scene = 'skins';
  if (S.button('set', 12 + sa.l + mbX(), 10 + sa.t, 46, 46, pill('', { color: '#3b2f63', icon: (c, x, yy, s, k) => gearIcon(c, x, yy, s, k), r: 23 }))) scene = 'settings';
  txt(ctx, '★ ' + totalStars(), W / 2, 30 + sa.t, 16, '#ffe066', 'center', 900);
}
function drumIcon(ctx, x, y, s) { ctx.fillStyle = '#c8402a'; ctx.beginPath(); ctx.arc(x, y, s * 1.1, 0, 7); ctx.fill(); ctx.fillStyle = '#f3dfb8'; ctx.beginPath(); ctx.arc(x, y, s * 0.8, 0, 7); ctx.fill(); }
function gearIcon(ctx, x, y, s, c) { ctx.strokeStyle = c; ctx.lineWidth = s * 0.3; ctx.beginPath(); ctx.arc(x, y, s * 0.5, 0, 7); ctx.stroke(); for (let i = 0; i < 8; i++) { const a = i * 0.785; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7); ctx.lineTo(x + Math.cos(a) * s * 1.05, y + Math.sin(a) * s * 1.05); ctx.stroke(); } }
// [w28] nút ☰ của Hub ở góc trên trái: dời các nút góc trái của game sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
function header(ctx, W, title) {
  const sa = Hub.safe; ctx.fillStyle = 'rgba(10,6,30,.5)'; ctx.fillRect(0, 0, W, 60 + sa.t);
  txt(ctx, title, W / 2, 32 + sa.t, 20, '#fff', 'center', 900, W - 140);
  if (S.button('back', 10 + sa.l + mbX(), 10 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#2a1840', icon: IC.back, r: 22, flat: true }))) { scene = 'title'; }
}
function songsScreen(ctx, W, H, t) {
  bg(ctx, W, H, t, fest); header(ctx, W, T('Mùa lễ hội', 'Festival season'));
  const sa = Hub.safe; let y = 70 + sa.t;
  const tw = Math.min(118, (W - 24) / 4);
  FESTS.forEach((f, i) => { const open = festOpen(i); if (S.button('f' + i, W / 2 - tw * 2 + i * tw + 2, y, tw - 4, 40, pill(open ? T(f.vi, f.en) : '🔒 ' + f.need + '★', { color: fest === i ? f.c : '#3b2f63', size: 13 }))) { if (open) { fest = i; snd.pop(); } else { snd.bad(); Hub.toast(T('Cần ', 'Need ') + f.need + T(' sao để mở', ' stars to unlock')); } } });
  y += 52;
  txt(ctx, T(FESTS[fest].dvi, FESTS[fest].den), W / 2, y, 13, '#ffe9c4', 'center', 700, W - 30); y += 18;
  const cols = W > 640 ? 3 : W > 420 ? 2 : 1; const cw = Math.min(260, (W - 24) / cols - 8), ch = cols === 1 ? 64 : 92;
  const total = Math.ceil(6 / cols) * (ch + 10); if (y + total > H - 60) y = Math.max(y, H - 60 - total);
  for (let i = 0; i < 6; i++) {
    const c = i % cols, r = Math.floor(i / cols); const x = W / 2 - (cols * (cw + 10) - 10) / 2 + c * (cw + 10), yy = y + r * (ch + 10);
    const open = festOpen(fest) && unlockedSong(fest, i); const name = FESTS[fest].songs[i];
    if (S.button('s' + i, x, yy, cw, ch, (cx, X, Y, w, h, st) => {
      cx.globalAlpha = open ? 1 : 0.5; rr(cx, X, Y, w, h, 16); cx.fillStyle = st.hot ? 'rgba(255,255,255,.2)' : 'rgba(255,255,255,.12)'; cx.fill(); cx.strokeStyle = sel === i ? '#ffd166' : 'rgba(255,255,255,.2)'; cx.lineWidth = 2; cx.stroke();
      txt(cx, (i + 1) + '. ' + T(name[0], name[1]), X + 14, Y + 22, 15, '#fff', 'left', 800, w - 28);
      for (let d = 0; d < 3; d++) { const s = P.stars[songKey(fest, i, d)] || 0; txt(cx, T(...DIFF[d]), X + 14 + d * ((w - 20) / 3), Y + h - 18, 10, 'rgba(255,255,255,.65)', 'left', 700); for (let k = 0; k < 3; k++) star(cx, X + 14 + d * ((w - 20) / 3) + (cols === 1 ? 34 : 0) + k * 12 + 6, Y + h - (cols === 1 ? 18 : 34), 5.5, k < s ? '#ffd166' : 'rgba(255,255,255,.2)'); }
      if (!open) IC.lock(cx, X + w - 20, Y + 20, 8, '#fff'); cx.globalAlpha = 1;
    })) { if (open) { sel = i; start({ seed: 1000 + fest * 97 + i * 13, tier: fest, diff: P.diff, camp: true, fest, idx: i }); } else { snd.bad(); Hub.toast(T('Qua bài trước để mở', 'Clear the previous song first')); } }
  }
  txt(ctx, T('Độ khó: ', 'Difficulty: ') + T(...DIFF[P.diff]) + T(' · đổi ở màn chính', ' · change on the title screen'), W / 2, H - 22 - sa.b, 12, 'rgba(255,255,255,.7)', 'center', 700);
}
function skinsScreen(ctx, W, H, t) {
  bg(ctx, W, H, t, 3); header(ctx, W, T('Tủ trống', 'Drum collection'));
  const sa = Hub.safe, n = SKINS.length, cols = W > 560 ? 5 : 3, cw = Math.min(140, (W - 20) / cols - 10); const tot = totalStars();
  SKINS.forEach((s, i) => { const c = i % cols, r = Math.floor(i / cols), x = W / 2 - (cols * (cw + 10) - 10) / 2 + c * (cw + 10), y = 80 + sa.t + r * (cw + 50); const open = tot >= s.need;
    if (S.button('k' + i, x, y, cw, cw + 36, (cx, X, Y, w, h) => { rr(cx, X, Y, w, h, 16); cx.fillStyle = P.skin === s.id ? 'rgba(255,209,102,.25)' : 'rgba(255,255,255,.1)'; cx.fill(); if (P.skin === s.id) { cx.strokeStyle = '#ffd166'; cx.lineWidth = 2.5; cx.stroke(); }
      cx.globalAlpha = open ? 1 : 0.35; drum(cx, X + w / 2, Y + w / 2, w * 0.34, i % 4, 0, false, s); cx.globalAlpha = 1; txt(cx, open ? T(s.vi, s.en) : '🔒 ' + s.need + '★', X + w / 2, Y + w + 14, 13, '#fff', 'center', 800, w - 8); })) { if (open) { P.skin = s.id; P.$save(); snd.pop(); } else snd.bad(); } });
  txt(ctx, T('Sao của bạn: ', 'Your stars: ') + tot, W / 2, H - 26 - sa.b, 14, '#ffe066', 'center', 800);
}
function settingsScreen(ctx, W, H, t) {
  bg(ctx, W, H, t, 1); header(ctx, W, T('Cài đặt nhịp', 'Timing settings'));
  const sa = Hub.safe, cx = W / 2; let y = 110 + sa.t;
  txt(ctx, T('Độ lệch âm thanh', 'Audio offset') + ': ' + (P.offset > 0 ? '+' : '') + P.offset + ' ms', cx, y, 17, '#fff', 'center', 800);
  if (S.button('om', cx - 130, y + 22, 60, 44, pill('−10', { color: '#3b2f63' }))) { P.offset = clamp(P.offset - 10, -200, 200); P.$save(); }
  if (S.button('op', cx + 70, y + 22, 60, 44, pill('+10', { color: '#3b2f63' }))) { P.offset = clamp(P.offset + 10, -200, 200); P.$save(); }
  if (S.button('o0', cx - 50, y + 22, 100, 44, pill(T('Mặc định', 'Reset'), { color: '#5a4a90', size: 14 }))) { P.offset = 0; P.$save(); }
  wrap(ctx, T('Nếu bạn luôn gõ "trễ" thì tăng độ lệch, luôn "sớm" thì giảm (tai nghe bluetooth thường cần +100…+200).', 'If you always hit late, raise the offset; if early, lower it (Bluetooth headphones often need +100…+200).'), cx, y + 92, 13, 'rgba(255,255,255,.75)', Math.min(380, W - 40));
  y += 170;
  txt(ctx, T('Tốc độ nốt', 'Note speed') + ': ×' + P.speed.toFixed(2), cx, y, 17, '#fff', 'center', 800);
  if (S.button('sm', cx - 130, y + 22, 60, 44, pill('−', { color: '#3b2f63', size: 22 }))) { P.speed = clamp(Math.round((P.speed - 0.1) * 10) / 10, 0.6, 2); P.$save(); }
  if (S.button('sp', cx + 70, y + 22, 60, 44, pill('+', { color: '#3b2f63', size: 22 }))) { P.speed = clamp(Math.round((P.speed + 0.1) * 10) / 10, 0.6, 2); P.$save(); }
  // thử nhịp
  y += 100; const beat = (t * 2) % 1; ctx.fillStyle = beat < 0.15 ? '#ffd166' : 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(cx, y, 16 + (beat < 0.15 ? 6 : 0), 0, 7); ctx.fill();
  if (beat < S._lb) snd.tone(880, 0.05, { type: 'square', vol: 0.06 }); S._lb = beat;
  txt(ctx, T('Nhịp mẫu 120 BPM', 'Reference click 120 BPM'), cx, y + 34, 12, 'rgba(255,255,255,.7)', 'center', 700);
}
function resultScreen(ctx, W, H, t) {
  const fi = cur ? cur.spec.fest ?? fest : fest; bg(ctx, W, H, t, fi || 0);
  S.fit(380, 420, (ctx, pw, ph) => {
  const px = 0, py = 0, cx = pw / 2;
  rr(ctx, px, py, pw, ph, 24); ctx.fillStyle = 'rgba(20,12,50,.88)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 2; ctx.stroke();
  let y = py + 36;
  if (res.fail) { txt(ctx, T('Hết hơi rồi!', 'Out of spirit!'), cx, y + 10, 26, '#ff8a8a', 'center', 900); wrap(ctx, T('Trượt nhiều quá làm cạn thanh tinh thần. Thử lại nhé – hoặc giảm độ khó / chỉnh tốc độ nốt.', 'Too many misses drained your spirit bar. Try again – or lower the difficulty / note speed.'), cx, y + 60, 14, '#fff', pw - 40); }
  else if (res.duel) {
    const { a, b } = res; const w = a.score === b.score ? 0 : a.score > b.score ? 1 : 2;
    txt(ctx, w ? (w === 1 ? T('P1 thắng!', 'P1 wins!') : T('P2 thắng!', 'P2 wins!')) : T('Hòa!', 'Draw!'), cx, y + 10, 30, '#ffe066', 'center', 900);
    [a, b].forEach((p, i) => { const yy = y + 70 + i * 90; txt(ctx, 'P' + (i + 1), px + 30, yy, 20, i ? '#b3fff0' : '#ffb3be', 'left', 900); txt(ctx, p.score.toLocaleString(), px + pw - 24, yy, 22, '#fff', 'right', 900); txt(ctx, T('Chính xác ', 'Accuracy ') + Math.round(acc(p) * 100) + '% · combo ' + p.maxCombo, px + 30, yy + 28, 13, 'rgba(255,255,255,.75)', 'left', 700); });
  } else {
    const { p, g, st, fc, rec } = res;
    txt(ctx, cur.song.name, cx, y, 15, '#ffd9a8', 'center', 700, pw - 30);
    y += 44; ctx.save(); ctx.shadowColor = '#ffb84a'; ctx.shadowBlur = 20; txt(ctx, g, cx - 60, y + 6, 64, g === 'S' ? '#ffe066' : '#fff', 'center', 900); ctx.restore();
    const at = t - res.t0;
    for (let k = 0; k < 3; k++) star(ctx, cx + 20 + k * 30, y + 6, 12 * (k < st ? Math.max(0.01, easeBack(clamp(at * 2.5 - k * 0.4, 0, 1))) : 1), k < st ? '#ffd166' : 'rgba(255,255,255,.2)');
    y += 54; txt(ctx, p.score.toLocaleString(), cx, y, 30, '#fff', 'center', 900); if (rec) txt(ctx, T('Kỷ lục mới!', 'New record!'), cx, y + 26, 13, '#ffe066', 'center', 900);
    y += 50; const items = [[T('Tuyệt', 'Perfect'), p.cnt[0], JCOL[0]], [T('Tốt', 'Great'), p.cnt[1], JCOL[1]], [T('Được', 'Good'), p.cnt[2], JCOL[2]], [T('Trượt', 'Miss'), p.cnt[3], JCOL[3]]];
    items.forEach((it, i) => { const x = px + 20 + (pw - 40) * (i + 0.5) / 4; txt(ctx, it[1], x, y, 20, it[2], 'center', 900); txt(ctx, it[0], x, y + 20, 11, 'rgba(255,255,255,.7)', 'center', 700); });
    y += 48; txt(ctx, T('Chính xác ', 'Accuracy ') + (res.acc * 100).toFixed(1) + '%  ·  ' + T('Combo cao nhất ', 'Max combo ') + p.maxCombo + (fc ? '  ·  FULL COMBO' : ''), cx, y, 13, '#fff', 'center', 700, pw - 24);
  }
  const by = py + ph - 64, bw = (pw - 48) / 2;
  if (S.button('again', px + 16, by, bw, 48, pill(T('Chơi lại', 'Retry'), { color: '#e2463a', icon: IC.redo }))) start(cur.spec);
  const nextOk = cur && cur.spec.camp && !res.fail && cur.spec.idx < 5;
  if (S.button('next', px + 32 + bw, by, bw, 48, pill(nextOk ? T('Bài tiếp', 'Next song') : T('Danh sách', 'Menu'), { color: '#7a5cff', icon: nextOk ? IC.play : IC.menu }))) {
    if (nextOk) { const sp = cur.spec, i = sp.idx + 1; start({ seed: 1000 + sp.fest * 97 + i * 13, tier: sp.fest, diff: sp.diff, camp: true, fest: sp.fest, idx: i }); }
    else { const camp = cur && cur.spec.camp; cur = null; res = null; scene = camp ? 'songs' : 'title'; }
  }
  });
}

// ---------------- khởi động ----------------
const KEYMAP1 = { ArrowLeft: 0, KeyD: 0, ArrowUp: 1, KeyF: 1, ArrowRight: 2, KeyK: 2, ArrowDown: 3, KeyJ: 3 };
const KEYMAP_DUEL = { KeyA: [0, 0], KeyW: [0, 1], KeyD: [0, 2], KeyS: [0, 3], ArrowLeft: [1, 0], ArrowUp: [1, 1], ArrowRight: [1, 2], ArrowDown: [1, 3], KeyJ: [1, 0], KeyI: [1, 1], KeyL: [1, 2], KeyK: [1, 3] };
const touchLane = new Map();
S = app({
  resize() { layout(); },
  update(dt) { fx.update(dt); if (scene === 'play') updatePlay(dt); },
  render(ctx, W, H) {
    const t = S.t;
    if (scene === 'title') titleScreen(ctx, W, H, t);
    else if (scene === 'songs') songsScreen(ctx, W, H, t);
    else if (scene === 'skins') skinsScreen(ctx, W, H, t);
    else if (scene === 'settings') settingsScreen(ctx, W, H, t);
    else if (scene === 'play' && cur) { bg(ctx, W, H, t, cur.spec.fest ?? (cur.spec.daily ? 2 : 1), cur.players.length > 1 && H > W); if (cur.players.some((p) => p.feverT > 0)) { ctx.fillStyle = 'rgba(255,190,60,' + (0.06 + 0.04 * Math.sin(t * 10)) + ')'; ctx.fillRect(0, 0, W, H); } cur.players.forEach((p, i) => drawPlayer(ctx, p, t, cur.online ? (i ? net.peerName : '') : cur.players.length > 1 ? 'P' + (i + 1) : '')); hud(ctx, W, H); }
    else if (scene === 'result' && res) resultScreen(ctx, W, H, t);
    fx.draw(ctx);
  },
  down(x, y, e) { if (scene !== 'play' || !cur) return; const pi = playerAt(x, y), p = cur.players[pi]; const l = laneAt(p, x, y); touchLane.set(e.pointerId, [pi, l]); press(pi, l); },
  move(x, y, isDown, e) { if (scene !== 'play' || !cur || !isDown) return; const o = touchLane.get(e.pointerId); if (!o) return; const p = cur.players[o[0]]; const d = Math.hypot(x - p.cx, y - p.cy); if (d < p.R * 0.3) return; const l = laneAt(p, x, y); if (l !== o[1]) { release(o[0], o[1]); touchLane.set(e.pointerId, [o[0], l]); press(o[0], l); } },
  up(x, y, e) { const o = touchLane.get(e.pointerId); touchLane.delete(e.pointerId); if (o) release(o[0], o[1]); },
  key(code, e) {
    if (e.repeat) return;
    if (scene === 'play' && cur) {
      if (cur.players.length > 1 && !cur.online) { const m = KEYMAP_DUEL[code]; if (m) press(m[0], m[1]); }
      else { const l = KEYMAP1[code]; if (l != null) press(0, l); }
      if (code === 'Escape') Hub.pause();
    } else if (scene === 'title') { if (code === 'Enter' || code === 'Space') S.press('camp'); }
    else if (scene === 'result') { if (code === 'Enter' || code === 'Space') S.press('next'); if (code === 'KeyR') S.press('again'); }
    else if (scene === 'songs' && (code === 'Enter' || code === 'Space')) S.press('s' + sel);
  },
  keyup(code) { if (scene !== 'play' || !cur) return; if (cur.players.length > 1 && !cur.online) { const m = KEYMAP_DUEL[code]; if (m) release(m[0], m[1]); } else { const l = KEYMAP1[code]; if (l != null) release(0, l); } }
});
Hub.onBack(() => { if (scene === 'title') return undefined; if (scene === 'play') return undefined; scene = scene === 'result' && cur && cur.spec.camp ? 'songs' : 'title'; if (scene !== 'play') cur = scene === 'songs' || scene === 'title' ? null : cur; return true; });
Hub.on('restart', () => { if (net.again()) return; if (cur && cur.online) { goMenu(); return; } if (cur) start(cur.spec); });
Hub.on('pause', () => { if (cur) for (const p of cur.players) for (let l = 0; l < 4; l++) { p.down[l] = false; } });
// ---------- 🌐 Đấu trống online: cùng một bài (hạt giống chung), mỗi người gõ trên máy mình theo nhạc của máy mình (không trễ);
// ~20 lần/giây gửi điểm, chuỗi, các nốt vừa chấm và mặt trống vừa gõ để vẽ vòng trống của đối thủ. Hết bài: chủ phòng so điểm.
const net = new Net2P({
  title: T('Trống Hội · Đấu online', 'Festival Drums · Online duel'), hz: 20, pill: 'bl', pauseBanner: false,
  opt: () => ({ tier: P.diff + 1, diff: P.diff }),
  start(info) { const o = info.opt || {}; start({ seed: info.seed % 1e9, tier: clamp(o.tier | 0, 1, 3), diff: clamp(o.diff | 0, 0, 2), duel: true, online: true }); },
  recv: applyMirror,
  msg(m) { if (m.k === 'fin' && net.host && cur && cur.online) { cur.peerFin = m.st || {}; tryOver(); } },
  over(res) {
    if (!cur || !cur.online) return; cur.over = true; cur.done = true;
    const me = res.s[net.me] || {}, ot = res.s[1 - net.me] || {}, won = me.sc > ot.sc, draw = me.sc === ot.sc;
    Hub.unlock('duel'); snd.fanfare();
    Hub.gameOver({ won: won || draw, title: draw ? T('Hoà!', 'Draw!') : won ? T('Bạn thắng!', 'You win!') : net.peerName + T(' thắng!', ' wins!'), lines: [T('Điểm', 'Score') + ': ' + (me.sc | 0).toLocaleString() + ' – ' + (ot.sc | 0).toLocaleString(), T('Chính xác', 'Accuracy') + ': ' + Math.round((me.acc || 0) * 100) + '% – ' + Math.round((ot.acc || 0) * 100) + '%', T('Chuỗi dài nhất', 'Best combo') + ': ' + (me.mc | 0) + ' – ' + (ot.mc | 0)], againLabel: net.againLabel, delay: 900 });
  },
  end(why, wasPlay) {
    if (why === 'me') { if (cur && cur.online) { cur = null; scene = 'title'; } return; }
    if (wasPlay && cur && cur.online && scene === 'play') { cur.over = true; cur.done = true; Hub.gameOver({ won: true, title: T('Đối thủ bỏ cuộc – bạn thắng!', 'Your rival quit – you win!'), lines: [T('Điểm', 'Score') + ': ' + cur.players[0].score.toLocaleString()], againLabel: T('Về menu', 'Menu'), delay: 300 }); }
  }
});
function myStats() { const p = cur.players[0]; return { sc: p.score, acc: Math.round(acc(p) * 1000) / 1000, mc: p.maxCombo, cn: p.cnt.slice() }; }
function tryOver() { if (cur && cur.fin && cur.peerFin && !cur.done) net.over({ s: [cur.fin, cur.peerFin] }); }
function onlineTick(force) {
  const p = cur.players[0];
  if (net.push({ sc: p.score, cb: p.combo, mc: p.maxCombo, fv: Math.round(p.fever), ft: Math.round(p.feverT * 10) / 10, hp: Math.round(p.hp), ni: p.ni, j: p.netJ, pu: p.netP }, force || p.netJ.length > 0)) { p.netJ = []; p.netP = []; }
}
function applyMirror(s) {
  if (!cur || !cur.online || !s) return;
  const p = cur.players[1], N = p.notes.length;
  for (const [i, j] of Array.isArray(s.j) ? s.j : []) {
    const n = p.notes[i | 0]; if (!n || i < 0 || i >= N) continue;
    if (j === 'b') { n.broke = true; p.judge = 'break'; p.judgeT = 0; continue; }
    n.done = true; n.j = j | 0; p.judge = j | 0; p.judgeT = 0;
    if (j < 3) { const [x, y] = lanePos(p, n.lane, p.R); fx.ring(x, y, JCOL[j], p.R * 0.25); }
  }
  for (const l of Array.isArray(s.pu) ? s.pu : []) { if (l >= 0 && l < 4) { p.pulse[l] = 1; p.down[l] = true; } else if (l < 0 && l >= -4) p.down[-1 - l] = false; }
  p.ni = Math.max(p.ni, Math.min(N, s.ni | 0)); p.score = s.sc | 0; p.combo = s.cb | 0; p.maxCombo = s.mc | 0; p.fever = +s.fv || 0; p.feverT = +s.ft || 0; p.hp = s.hp | 0;
}

window.__t = { net, get S() { return S; }, get scene() { return scene; }, get cur() { return cur; }, get res() { return res; }, P, start, press, release, songTime, finish, setScene: (s) => { scene = s; } };
