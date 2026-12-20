import { run, T, rr, shade, rgba, txt, ball } from './duo.js';
import { WW, WH, BR, FT, PIV, ARENAS, newRound, step, result, ai, setLang, walls, tip, gatesPos } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#3de0ff', '#ff4fa3'];
const TAU = Math.PI * 2;
const WALLS = walls();
document.documentElement.style.setProperty('--dm-acc', '#ff4fa3'); document.documentElement.style.setProperty('--dm-acc2', '#59e6ff');

function neon(c, draw, col, w) { c.strokeStyle = rgba(col, 0.18); c.lineWidth = w * 4; draw(); c.stroke(); c.strokeStyle = rgba(col, 0.45); c.lineWidth = w * 2; draw(); c.stroke(); c.strokeStyle = shade(col, 0.6); c.lineWidth = w; draw(); c.stroke(); }
const THEME = { classic: ['#1d1450', '#0b0828', '#8a7dff'], spin: ['#132a4a', '#07142a', '#59e6ff'], portal: ['#2a1050', '#0f0628', '#c77dff'], multi: ['#3a1638', '#170818', '#ff9f5a'], gates: ['#10372e', '#04150f', '#5affb4'], hole: ['#0d0d1e', '#000004', '#ffd166'] };

function drawTable(c, S, a, t, goals, view) {
  const th = THEME[a.id];
  const g = c.createRadialGradient(800, 450, 100, 800, 450, 900); g.addColorStop(0, th[0]); g.addColorStop(1, th[1]);
  c.fillStyle = g; rr(c, 40, 40, WW - 80, WH - 80, 26); c.fill();
  // nửa sân mờ màu người chơi
  for (const i of [0, 1]) { const gr = c.createLinearGradient(i ? WW : 0, 0, 800, 0); gr.addColorStop(0, rgba(COL[i], 0.16)); gr.addColorStop(1, rgba(COL[i], 0)); c.fillStyle = gr; c.fillRect(i ? 800 : 40, 40, 760, WH - 80); }
  // lưới
  c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 2; c.beginPath(); for (let x = 100; x < WW; x += 60) { c.moveTo(x, 44); c.lineTo(x, WH - 44); } for (let y = 90; y < WH; y += 60) { c.moveTo(44, y); c.lineTo(WW - 44, y); } c.stroke();
  // số bàn thắng lớn
  if (goals) for (const i of [0, 1]) { c.save(); c.translate(i ? WW * 0.66 : WW * 0.34, 450); c.rotate(-(view ? view.rot : 0)); txt(c, String(goals[i]), 0, 0, 240, rgba(COL[i], 0.1), 'center', 900); c.restore(); }
  // vạch giữa
  c.setLineDash([18, 16]); neon(c, () => { c.beginPath(); c.moveTo(800, 50); c.lineTo(800, WH - 50); }, th[2], 2); c.setLineDash([]);
  neon(c, () => { c.beginPath(); c.arc(800, 450, 110, 0, TAU); }, th[2], 2);
  // mũi tên làn
  for (const i of [0, 1]) for (let k = 0; k < 3; k++) { const x = i ? WW - 430 - k * 46 : 430 + k * 46, on = (Math.floor(t * 3) - k + 3) % 3 === 0; c.fillStyle = on ? rgba(COL[i], 0.85) : rgba(COL[i], 0.2); c.beginPath(); const s = i ? -1 : 1; c.moveTo(x + s * 18, 450); c.lineTo(x - s * 6, 430); c.lineTo(x - s * 6, 470); c.fill(); }
  // tường
  for (const w of WALLS) neon(c, () => { c.beginPath(); c.moveTo(w.x1, w.y1); c.lineTo(w.x2, w.y2); }, th[2], 4);
  // khung thành
  for (const i of [0, 1]) { // vùng khung thành sau rãnh dẫn
    const x = i ? WW - 40 : 40, s = i ? -1 : 1, x0 = i ? WW : 0;
    const gl = c.createLinearGradient(x, 0, x0 + s * 300, 0); gl.addColorStop(0, rgba(COL[i], 0.42)); gl.addColorStop(1, rgba(COL[i], 0.04)); c.fillStyle = gl;
    c.beginPath(); c.moveTo(x, 40); c.lineTo(x0 + s * 310, 40); c.lineTo(x0 + s * 150, PIV); c.lineTo(x0 + s * 82, 450); c.lineTo(x0 + s * 150, WH - PIV); c.lineTo(x0 + s * 310, WH - 40); c.lineTo(x, WH - 40); c.closePath(); c.fill();
    c.fillStyle = shade(COL[i], 0.4); c.fillRect(i ? x - 5 : x, 40, 5, WH - 80);
    c.strokeStyle = rgba(COL[i], 0.35); c.lineWidth = 2; c.setLineDash([6, 10]); c.beginPath(); c.moveTo(x0 + s * 82, 384); c.lineTo(x0 + s * 82, 516); c.stroke(); c.setLineDash([]);
  }
}
function drawBumper(c, q, t, col) {
  const [x, y, r] = q, hit = q.hit || 0;
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x + 6, y + 8, r + 4, 0, TAU); c.fill();
  c.fillStyle = shade(col, -0.35); c.beginPath(); c.arc(x, y, r + 6, 0, TAU); c.fill();
  ball(c, x, y, r, hit > 0 ? '#ffffff' : col, 0.5);
  c.fillStyle = hit > 0 ? col : '#fff'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + t * 0.6, rr2 = i % 2 ? r * 0.22 : r * 0.5; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.fill();
  if (hit > 0) { c.strokeStyle = rgba('#ffffff', hit * 3); c.lineWidth = 6; c.beginPath(); c.arc(x, y, r + 14 + (0.25 - hit) * 80, 0, TAU); c.stroke(); }
}
function drawFlipper(c, f, col, on) {
  const t2 = tip(f);
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = FT * 2 + 4; c.beginPath(); c.moveTo(f.px + 5, f.py + 7); c.lineTo(t2.x + 5, t2.y + 7); c.stroke();
  // thân cánh thuôn
  const ang = f.ang, nx = -Math.sin(ang), ny = Math.cos(ang);
  c.fillStyle = col; c.beginPath(); c.arc(f.px, f.py, FT + 4, ang + Math.PI / 2, ang - Math.PI / 2); c.lineTo(t2.x - nx * (FT - 5), t2.y - ny * (FT - 5)); c.arc(t2.x, t2.y, FT - 5, ang - Math.PI / 2, ang + Math.PI / 2); c.closePath(); c.fill();
  c.strokeStyle = shade(col, 0.6); c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(f.px + nx * 6, f.py + ny * 6); c.lineTo(t2.x + nx * 3, t2.y + ny * 3); c.stroke();
  if (on) { c.strokeStyle = rgba(col, 0.35); c.lineWidth = FT * 3.2; c.beginPath(); c.moveTo(f.px, f.py); c.lineTo(t2.x, t2.y); c.stroke(); }
  ball(c, f.px, f.py, 9, '#d9dde8', 0.6);
  c.restore();
}
function icon(c, k, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round';
  if (k === 'big') { c.beginPath(); c.moveTo(-14, 10); c.lineTo(14, -10); c.stroke(); c.beginPath(); c.arc(-14, 10, 6, 0, TAU); c.fill(); }
  else if (k === 'shield') { c.beginPath(); c.moveTo(0, -15); c.lineTo(13, -8); c.lineTo(10, 8); c.lineTo(0, 15); c.lineTo(-10, 8); c.lineTo(-13, -8); c.closePath(); c.fill(); }
  else if (k === 'multi') { c.beginPath(); c.arc(-7, 4, 8, 0, TAU); c.arc(8, -5, 8, 0, TAU); c.fill(); }
  else { c.beginPath(); c.moveTo(0, -16); c.quadraticCurveTo(14, 0, 8, 12); c.quadraticCurveTo(0, 18, -8, 12); c.quadraticCurveTo(-12, 0, 0, -16); c.fill(); }
  c.restore();
}
let lastT = 0, idleS = null;
function drawWorld(c, S, t, view) {
  const a = S.a, dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
  drawTable(c, S, a, t, S.goals, view);
  if (a.well) { for (let k = 0; k < 4; k++) { c.strokeStyle = rgba('#ffd166', 0.12 + k * 0.05); c.lineWidth = 3; c.beginPath(); for (let s = 0; s < 60; s++) { const an = t * 2 + k * Math.PI / 2 + s * 0.12, r = 150 - s * 2.3; c.lineTo(a.well[0] + Math.cos(an) * r, a.well[1] + Math.sin(an) * r); } c.stroke(); } const g = c.createRadialGradient(800, 450, 4, 800, 450, 60); g.addColorStop(0, '#000'); g.addColorStop(0.7, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(255,209,102,.25)'); c.fillStyle = g; c.beginPath(); c.arc(800, 450, 60, 0, TAU); c.fill(); }
  if (a.portals) for (const [x, y] of a.portals) { for (let k = 0; k < 3; k++) { c.strokeStyle = rgba('#c77dff', 0.8 - k * 0.22); c.lineWidth = 5; c.beginPath(); c.arc(x, y, 30 + k * 8, t * (3 + k) + k, t * (3 + k) + k + Math.PI * 1.3); c.stroke(); } const g = c.createRadialGradient(x, y, 2, x, y, 30); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#c77dff'); g.addColorStop(1, 'rgba(199,125,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 30, 0, TAU); c.fill(); }
  for (const q of a.bump) { q.hit = Math.max(0, (q.hit || 0) - dt); drawBumper(c, q, t, THEME[a.id][2]); }
  if (a.spinner) { const cs = Math.cos(S.spin), sn = Math.sin(S.spin); c.lineCap = 'round'; c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 30; c.beginPath(); c.moveTo(806 - cs * 170, 458 - sn * 170); c.lineTo(806 + cs * 170, 458 + sn * 170); c.stroke(); const g = c.createLinearGradient(800 - sn * 12, 450 + cs * 12, 800 + sn * 12, 450 - cs * 12); g.addColorStop(0, '#9aa3b8'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#6b748a'); c.strokeStyle = g; c.lineWidth = 24; c.beginPath(); c.moveTo(800 - cs * 170, 450 - sn * 170); c.lineTo(800 + cs * 170, 450 + sn * 170); c.stroke(); ball(c, 800, 450, 18, '#59e6ff'); c.lineCap = 'butt'; }
  if (a.gates) for (const g of gatesPos(S)) neon(c, () => { c.beginPath(); c.moveTo(g.x, g.y1); c.lineTo(g.x, g.y2); }, '#5affb4', 10);
  for (let i = 0; i < 2; i++) if (S.pw[i].shield > 0) { const x = i ? WW - 46 : 46; neon(c, () => { c.beginPath(); c.moveTo(x, 280); c.lineTo(x, 620); }, COL[i], 6 + Math.sin(t * 20) * 2); }
  if (S.tgt) { const g = S.tgt, p = 1 + Math.sin(t * 6) * 0.08; c.save(); c.translate(g.x, g.y); c.rotate(Math.PI / 4); c.scale(p, p); c.fillStyle = 'rgba(255,209,102,.25)'; rr(c, -36, -36, 72, 72, 12); c.fill(); c.fillStyle = '#ffd166'; rr(c, -26, -26, 52, 52, 10); c.fill(); c.restore(); icon(c, g.k, g.x, g.y, 0.9); c.fillStyle = '#5a3b00'; }
  for (let i = 0; i < 2; i++) S.fl[i].forEach((f) => drawFlipper(c, f, COL[i], f.on));
  for (const b of S.balls) {
    const tr = b.trail, col = b.fire > 0 ? '#ff8a3d' : b.owner >= 0 ? COL[b.owner] : '#ffffff';
    for (let k = 0; k < tr.length; k += 2) { const a2 = k / tr.length; c.fillStyle = rgba(col, a2 * 0.45); c.beginPath(); c.arc(tr[k], tr[k + 1], BR * (0.4 + a2 * 0.6), 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(b.x + 5, b.y + 7, BR, 0, TAU); c.fill();
    const g = c.createRadialGradient(b.x - 6, b.y - 7, 1, b.x, b.y, BR); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, b.fire > 0 ? '#ffd0a0' : '#e8ecf5'); g.addColorStop(0.75, b.fire > 0 ? '#ff6a2a' : '#8d95a8'); g.addColorStop(1, b.fire > 0 ? '#a32a00' : '#4a5064'); c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y, BR, 0, TAU); c.fill();
    c.strokeStyle = rgba(col, 0.9); c.lineWidth = 2.5; c.beginPath(); c.arc(b.x, b.y, BR + 2, 0, TAU); c.stroke();
  }
  if (!S.balls.length && S.result === -1) { const k = Math.max(0, S.serveT); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; c.beginPath(); c.arc(800, 450, 26, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k / 1.1)); c.stroke(); }
}
function thumb(c, w, h, i) { c.save(); c.scale(w / WW, h / WH); c.fillStyle = '#0b0828'; c.fillRect(0, 0, WW, WH); const S = newRound({ cfg: { arena: i, opt: {} }, round: 1, seed: 1 }); drawWorld(c, S, 0); c.restore(); }

run({
  world: { w: WW, h: WH }, orient: 'rotate', p1Side: 'left', colors: COL, bg: '#070514',
  drawBack: (c, W, Hh) => { const g = c.createRadialGradient(W / 2, Hh / 2, 50, W / 2, Hh / 2, Math.max(W, Hh)); g.addColorStop(0, '#1b1240'); g.addColorStop(1, '#05030f'); c.fillStyle = g; c.fillRect(0, 0, W, Hh); },
  tag: ['Bàn bi lật đối mặt: giữ khung thành của bạn, đánh bi vào khung đối thủ!', 'Face-to-face pinball: guard your goal, flip the ball into theirs!'],
  hintKeys: ['P1: W/A cánh trên · S/D cánh dưới  |  P2: ↑/← · ↓/→', 'P1: W/A upper flipper · S/D lower  |  P2: ↑/← · ↓/→'],
  hintTouch: ['Chạm nửa màn hình phía cánh lật để lật cánh đó', 'Tap the half of the screen next to a flipper to flip it'],
  hintDuo: ['Đặt máy giữa hai người – mỗi người chạm nửa màn hình phía mình', 'Lay the device between you – each player taps their own half'],
  controls: { stick: false, split: [{ id: 'a', at: (S, p) => S.fl[p][0] && { x: S.fl[p][0].px, y: S.fl[p][0].py } }, { id: 'b', at: (S, p) => ({ x: S.fl[p][1].px, y: S.fl[p][1].py }) }] },
  keyDirAsButtons: [['u', 'l'], ['d', 'r']],
  arenas: ARENAS, firstOpts: [2, 3, 4],
  options: [
    { id: 'goals', vi: 'Bàn thắng mỗi hiệp', en: 'Goals per round', def: 3, choices: [{ v: 3, vi: '3 bàn', en: '3 goals' }, { v: 5, vi: '5 bàn', en: '5 goals' }] },
    { id: 'items', vi: 'Ô năng lượng', en: 'Power targets', def: 1, choices: [{ v: 1, vi: 'Bật', en: 'On' }, { v: 0, vi: 'Tắt', en: 'Off' }] }
  ],
  newRound: (m) => { m.seed = m.seed || Math.floor(Math.random() * 1e9); return newRound(m); },
  step, result, ai,
  roundHint: (m) => T('Thắng ', 'First to ') + m.cfg.first + T(' hiệp · mỗi hiệp ', ' rounds · ') + (m.cfg.opt.goals || 3) + T(' bàn', ' goals each'),
  roundMsg: (S) => S.goals.join(' – '),
  onMatchEnd: (m, r) => { const s = m.stats; if ((s.pw0 || 0) >= 3) r.ach('power'); if (r.youWon && m.cfg.arena === 5) r.ach('hole'); if ((s.rally || 0) >= 10) r.ach('rally'); },
  draw: (c, S, t, m, v) => drawWorld(c, S, t, v),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) idleS = newRound({ cfg: { arena: cfg.arena, opt: {} }, round: 1, seed: 1 }); drawWorld(c, idleS, t); },
  thumb
});
